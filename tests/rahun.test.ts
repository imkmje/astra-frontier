/* 5.192: 라훈 (폭풍 영웅) — 질주 · 달리는 기세 · 교리 셋 · 스킬 셋 · 벼락이 되어 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { castUlt } from '../src/engine/ultimate';
import { heroUnit } from '../src/engine/hero';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanderById } from '../src/data/registry';
import { dashOf, LAND, LONG, PACE, planDash, stopDamage, useDash, type DashMech } from '../src/engine/dash';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';

function setup(doctrineId?: string, level = 10, main = 'rahun') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never, theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!, at = { x: base.pos.x + 300, y: base.pos.y };
  step(s, ctx);
  const h = heroUnit(s)!; s.units = h ? [h] : [];
  if (h) { h.pos = { ...at }; h.order = { type: 'idle' }; h.path = undefined; keyedBuff(s, h, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); }
  return { s, ctx, at, h };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -0.99 }]);
  u.hp = u.stats.maxHp; return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const mech = commanderById.get('rahun')!.mechanic as DashMech;
const slot = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);
const cast = (s: BattleState, ctx: Ctx, id: string, pos: Vec2, dir = 0) => { const i = slot(s, id); s.resources.ether = 500; s.skills[i].cooldownLeft = 0; castSkill(s, ctx, i, pos, dir); step(s, ctx); };
const near = (s: BattleState, at: Vec2, n = 5) => Array.from({ length: n }, (_, i) => foe(s, at.x + 90 + (i % 3) * 70, at.y - 50 + Math.floor(i / 3) * 90));

describe('라훈 (5.192)', () => {
  it('데이터: 폭풍 영웅, 병력 셋, 질주, 벼락이 되어', () => {
    const c = commanderById.get('rahun')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['라훈', '멈추지 않는 창', '폭풍', 66]);
    expect(c.units.map((u) => u.id)).toEqual(['rh_runner', 'rh_thrower', 'rh_kite']);
    expect([c.hero?.unit.id, c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['rh_hero', 'boltDash', 'twelveCross']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
  });

  it('질주가 끝나면 떠난 자리로 걸어 돌아가지 않고 멈춘 자리를 지킨다', () => {
    const { s, ctx, at, h } = setup(); step(s, ctx); foe(s, at.x + 200, at.y); foe(s, at.x + 260, at.y + 90); h.post = { ...at };
    s.mechanic.charge = 1; useDash(s, ctx); run(s, ctx, 8.4); expect(h.dashing).toBeFalsy(); expect(h.post).not.toEqual(at); expect(Math.hypot(h.post!.x - h.pos.x, h.post!.y - h.pos.y)).toBeLessThan(120);
  });

  it('질주: 적 사이를 저절로 내달리며 스친 적마다 피해를 주고, 8초 뒤 멈춘다', () => {
    const { s, ctx, at, h } = setup(); const es = near(s, at);
    expect(useDash(s, ctx)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1; expect(useDash(s, ctx)).toEqual({ ok: true, did: 'run' }); expect(s.mechanic.charge).toBe(0);
    run(s, ctx, 4); const d = dashOf(s)!;
    expect(h.dashing).toBe(true); expect(d.n).toBeGreaterThanOrEqual(8); expect(es.every((e) => lost(e) > 0)).toBe(true);
    expect(h.stats.damageTaken ?? 1).toBeLessThan(1);
    run(s, ctx, mech.duration - 3.9); expect(dashOf(s)).toBeUndefined(); expect(h.dashing).toBeFalsy();
  });

  it('멈추면 스친 횟수만큼 큰 벼락이 떨어진다 (스무 번까지)', () => {
    const { s, ctx, at } = setup(); near(s, at); s.mechanic.charge = 1; useDash(s, ctx); const d = dashOf(s)!;
    const base = stopDamage(s, mech, d); d.n = 10; const ten = stopDamage(s, mech, d); d.n = 40; const many = stopDamage(s, mech, d); d.n = 20;
    expect(base).toBe(mech.stopBase); expect(ten).toBe(mech.stopBase + 10 * mech.stopPer); expect(many).toBe(stopDamage(s, mech, d));
    const e = foe(s, d.home.x + 60, d.home.y), before = lost(e);
    expect(useDash(s, ctx)).toEqual({ ok: true, did: 'stop' }); expect(lost(e) - before).toBeGreaterThan(200); expect(e.slowUntil).toBeGreaterThan(s.time);
  });

  it('바위 곁에서도 질주가 막히지 않는다', () => {
    const m = missions.find((x) => x.id === 'siegeRing')!;
    const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'rahun' } as never, theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5 });
    s.auto.produceSet = []; s.auto.skillSet = []; step(s, ctx); const h = heroUnit(s)!; s.units = [h]; h.pos = { x: 500, y: 1180 }; h.order = { type: 'idle' };
    for (let j = 0; j < 9; j++) foe(s, 680 + (j % 3) * 70, 1100 + Math.floor(j / 3) * 80);
    s.mechanic.charge = 1; useDash(s, ctx); let still = 0, worst = 0, last = { ...h.pos };
    for (let i = 0; i < 230; i++) { step(s, ctx); const go = Math.hypot(h.pos.x - last.x, h.pos.y - last.y); still = go < 4 ? still + 1 : 0; worst = Math.max(worst, still); last = { ...h.pos }; }
    expect(worst).toBeLessThan(6); expect(dashOf(s)!.n).toBeGreaterThan(14);
  });

  it('둘레에 적이 없으면 하던 대로 움직이고, 멀리까지 쫓아가지 않는다', () => {
    const { s, ctx, at, h } = setup(); foe(s, at.x + 700, at.y); s.mechanic.charge = 1; useDash(s, ctx); run(s, ctx, 2);
    expect(Math.hypot(h.pos.x - at.x, h.pos.y - at.y)).toBeLessThan(300); expect(dashOf(s)!.n).toBe(0);
  });

  it('달리는 기세: 움직이면 쌓이고, 오래 서 있으면 식는다. 교리를 고르면 없다', () => {
    const { s, ctx, at, h } = setup(); h.order = { type: 'move', pos: { x: at.x + 600, y: at.y } }; run(s, ctx, 4);
    const n = s.mechanic.pace ?? 0; expect(n).toBeGreaterThanOrEqual(2); h.order = { type: 'idle' }; h.path = undefined; h.vel = { x: 0, y: 0 };
    run(s, ctx, PACE.still + PACE.step + 0.6); expect(s.mechanic.pace ?? 0).toBeLessThan(n);
    const b = setup('rh_docLong'); b.h.order = { type: 'move', pos: { x: b.at.x + 600, y: b.at.y } }; run(b.s, b.ctx, 4); expect(b.s.mechanic.pace ?? 0).toBe(0);
  });

  it('교리: 긴 질주는 더 오래, 벼락 착지는 짧고 세게, 함께 달리기는 곁의 아군을 빠르게 한다', () => {
    const time = (doc?: string) => { const { s, ctx, at } = setup(doc, 15); near(s, at); s.mechanic.charge = 1; useDash(s, ctx); return dashOf(s)!.until - s.time; };
    expect(time('rh_docLong')).toBeCloseTo(mech.duration + LONG.extra, 1); expect(time('rh_docLand')).toBeCloseTo(mech.duration - LAND.cut, 1);
    const a = setup('rh_docLand', 15); a.s.mechanic.charge = 1; useDash(a.s, a.ctx); expect(stopDamage(a.s, mech, dashOf(a.s)!)).toBe(Math.round(mech.stopBase * LAND.damage));
    const p = setup('rh_docPack', 15), u = spawnUnit(p.s, 'rh_runner', 'player', 'player', { x: p.at.x + 60, y: p.at.y + 40 }, { type: 'idle' })!, v = u.stats.moveSpeed;
    near(p.s, p.at); p.s.mechanic.charge = 1; useDash(p.s, p.ctx); run(p.s, p.ctx, 1); expect(u.stats.moveSpeed).toBeGreaterThan(v * 1.2);
  });

  it('투창은 줄지어 선 적을 꿰뚫고, 번개 걸음은 길에 번개를 남기고, 소식이요!는 아군을 재촉한다', () => {
    const { s, ctx, at, h } = setup(); const a = foe(s, at.x + 120, at.y), b = foe(s, at.x + 400, at.y), off = foe(s, at.x + 200, at.y + 150);
    cast(s, ctx, 'rh_javelin', { x: at.x + 200, y: at.y }); expect(lost(a)).toBeGreaterThan(100); expect(lost(b)).toBeGreaterThan(100); expect(lost(off)).toBe(0); expect(h.volt).toBe(1);
    const la = lost(a); cast(s, ctx, 'rh_step', { x: at.x + 300, y: at.y }); expect(Math.hypot(h.pos.x - at.x - 300, h.pos.y - at.y)).toBeLessThan(70);
    const l1 = lost(a); expect(l1).toBeGreaterThan(la); run(s, ctx, 2); expect(lost(a)).toBeGreaterThan(l1 + 20); run(s, ctx, 3); expect(s.boltTrails).toBeUndefined();
    const u = spawnUnit(s, 'rh_runner', 'player', 'player', { x: h.pos.x + 60, y: h.pos.y + 40 }, { type: 'idle' })!, v = u.stats.moveSpeed; s.mechanic.charge = 0;
    cast(s, ctx, 'rh_news', h.pos); step(s, ctx); expect(u.stats.moveSpeed).toBeGreaterThan(v * 1.2); expect(u.volt).toBe(1); expect(s.mechanic.charge).toBeGreaterThanOrEqual(0.25);
  });

  it('벼락이 되어: 열두 번 가로지르고, 그동안 다치지 않으며, 누른 곳에 내려선다', () => {
    const { s, ctx, at, h } = setup(undefined, 14); const es = near(s, at, 6); s.ult!.player!.charge = 1; const hp = h.hp;
    const spot = { x: at.x + 150, y: at.y }; expect(castUlt(s, ctx, 'player', spot)).toBeTruthy(); run(s, ctx, 1);
    const r = s.ultRuns!.find((q) => q.kind === 'twelveCross')! as { n: number }; expect(r.n).toBeGreaterThan(2); for (let i = 0; i < 120 && s.ultRuns?.length; i++) step(s, ctx);
    expect(r.n).toBe(12); expect(s.ultRuns?.some((q) => q.kind === 'twelveCross') ?? false).toBe(false); expect(es.every((e) => lost(e) > 200)).toBe(true);
    expect(h.hp).toBeGreaterThanOrEqual(hp - 1); expect(Math.hypot(h.pos.x - spot.x, h.pos.y - spot.y)).toBeLessThan(90);
  });

  it('컴퓨터: 적이 셋 넘게 모이면 달리기 시작한다', () => {
    const { s, ctx, at } = setup(); s.mechanic.charge = 1; foe(s, at.x + 100, at.y); expect(planDash(s, ctx, 'player')).toBe(false); near(s, at); expect(planDash(s, ctx, 'player')).toBe(true);
  });
});
