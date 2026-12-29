/* 5.195: 모스 (파수 영웅) — 자리 바꾸기 · 앞에 선 이 · 교리 셋 · 스킬 셋 · 모두의 앞에 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { damageUnit } from '../src/engine/combat';
import { spawnUnit } from '../src/engine/spawn';
import { castUlt } from '../src/engine/ultimate';
import { heroUnit } from '../src/engine/hero';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanderById } from '../src/data/registry';
import { BACK, frontRun, planSwap, STAND, swapsLeft, swapTarget, useSwap, type SwapMech } from '../src/engine/swap';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';

function setup(doctrineId?: string, level = 10, main = 'mos') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: main, deputyId: main === 'mos' ? undefined : 'mos', allyId: undefined, doctrineId } as never, theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!, at = { x: base.pos.x + 500, y: base.pos.y };
  step(s, ctx);
  const h = heroUnit(s)!; s.units = h ? [h] : [];
  if (h) { h.pos = { ...at }; h.post = { ...at }; h.order = { type: 'idle' }; h.path = undefined; keyedBuff(s, h, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -9 }, { stat: 'armor', op: 'add', value: -h.stats.armor }]); }
  return { s, ctx, at, h };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -0.99 }]);
  u.hp = u.stats.maxHp; return u;
};
const pal = (s: BattleState, x: number, y: number, id = 'ms_small') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'attackDamage', op: 'mul', value: -1 }]); u.hp = u.stats.maxHp; return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const mech = commanderById.get('mos')!.mechanic as SwapMech;
const slot = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);
const cast = (s: BattleState, ctx: Ctx, id: string, pos: Vec2) => { const i = slot(s, id); s.resources.ether = 500; s.skills[i].cooldownLeft = 0; const r = castSkill(s, ctx, i, pos, 0); step(s, ctx); return r; };
const near = (a: Vec2, b: Vec2, d = 12) => Math.hypot(a.x - b.x, a.y - b.y) <= d;

describe('모스 (5.195)', () => {
  it('데이터: 파수 영웅, 병력 셋, 자리 바꾸기, 모두의 앞에', () => {
    const c = commanderById.get('mos')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['모스', '자리를 바꾸는 방패', '파수', 69]);
    expect(c.units.map((u) => u.id)).toEqual(['ms_small', 'ms_slinger', 'ms_lamp']);
    expect([c.hero?.unit.id, c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['ms_hero', 'placeSwap', 'beforeAll']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
  });

  it('자리 바꾸기: 두 자리가 맞바뀌고, 도착한 둘레의 적은 다치고 기절하며, 아군은 회복한다', () => {
    const { s, ctx, at, h } = setup(), u = pal(s, at.x + 420, at.y), e = foe(s, at.x + 480, at.y), far = foe(s, at.x + 800, at.y); u.hp = 2000; step(s, ctx);
    s.mechanic.charge = 0; expect(useSwap(s, ctx, u.pos)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1; expect(useSwap(s, ctx, { x: at.x + 200, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    const a = { ...h.pos }, b = { ...u.pos }; e.targetUid = u.uid;
    expect(useSwap(s, ctx, b)).toEqual({ ok: true, uid: u.uid });
    expect(near(h.pos, b) && near(u.pos, a)).toBe(true); expect(u.hp).toBeCloseTo(2000 + u.stats.maxHp * mech.heal, 0);
    expect(lost(e)).toBeGreaterThanOrEqual(mech.damage); expect(e.slowFactor).toBe(0); expect(e.targetUid).toBe(h.uid);
    expect(lost(far)).toBe(0); expect(s.mechanic.charge).toBe(0); expect(h.stats.damageTaken ?? 1).toBeLessThan(1.01);
    run(s, ctx, mech.recharge * 0.5); expect(near(u.pos, a, 30) && near(h.pos, b, 90)).toBe(true); /* 옛 자리로 걸어 돌아가지 않는다 */ expect(swapsLeft(s)).toBe(0); run(s, ctx, mech.recharge * 0.6); expect(swapsLeft(s)).toBe(1);
  });

  it('건물이나 모스 자신은 고를 수 없다', () => {
    const { s, at, h } = setup(); expect(swapTarget(s, h.pos)).toBeNull(); expect(swapTarget(s, { x: at.x - 500, y: at.y })).toBeNull();
  });

  it('앞에 선 이: 둘레의 아군이 받는 피해 일부를 모스가 줄여서 대신 받는다', () => {
    const { s, ctx, at, h } = setup(), u = pal(s, at.x + 60, at.y), v = pal(s, at.x + STAND.radius + 120, at.y);
    const part = (x: UnitState) => { const a = x.hp, b = h.hp; damageUnit(s, ctx, x, 200, null, 999); return [a - x.hp, b - h.hp]; };
    const [near1, took] = part(u), [far1, none] = part(v);
    expect(near1).toBeCloseTo(far1 * (1 - STAND.share), 0); expect(took).toBeGreaterThan(200 * STAND.share * STAND.take * 0.5); expect(took).toBeLessThanOrEqual(200 * STAND.share * STAND.take + 0.1); expect(none).toBe(0);
    h.hp = h.stats.maxHp * 0.1; expect(part(u)[1]).toBe(0);
  });

  it('교리가 있으면 앞에 선 이는 없다', () => {
    const { s, ctx, at, h } = setup('ms_docTwo'), u = pal(s, at.x + 60, at.y), b = h.hp; damageUnit(s, ctx, u, 200, null, 999); expect(h.hp).toBe(b);
  });

  it('돌아오는 걸음 교리: 4초 뒤 제자리로 돌아오며 그 둘레의 적도 기절시킨다', () => {
    const { s, ctx, at, h } = setup('ms_docBack'), u = pal(s, at.x + 420, at.y), e = foe(s, at.x + 50, at.y); step(s, ctx);
    const a = { ...h.pos }; s.mechanic.charge = 1; expect(useSwap(s, ctx, u.pos).ok).toBe(true); expect(near(h.pos, a, 200)).toBe(false); const was = lost(e);
    run(s, ctx, BACK.after + 0.1); expect(near(h.pos, a, 60)).toBe(true); expect(lost(e)).toBeGreaterThan(was + mech.damage * 0.9); expect(e.slowFactor).toBe(0);
  });

  it('두 번 바꾸기 교리: 두 번까지 모아 두고 잇달아 쓴다', () => {
    const { s, ctx, at } = setup('ms_docTwo'), u = pal(s, at.x + 300, at.y), v = pal(s, at.x, at.y + 300);
    s.mechanic.charge = 1; run(s, ctx, mech.recharge + 0.5); expect(swapsLeft(s)).toBe(2);
    expect(useSwap(s, ctx, u.pos).ok).toBe(true); expect(useSwap(s, ctx, v.pos).ok).toBe(true); expect(swapsLeft(s)).toBe(0);
  });

  it('무거운 발 교리: 더 넓고 세게, 맞은 적은 모스를 노린다', () => {
    const hit = (d?: string) => { const { s, ctx, at, h } = setup(d, 15), u = pal(s, at.x + 420, at.y), e = foe(s, at.x + 480, at.y); step(s, ctx); s.mechanic.charge = 1; useSwap(s, ctx, u.pos); return [lost(e), e.tauntUid === h.uid] as const; };
    const [a, t0] = hit(), [b, t1] = hit('ms_docHeavy'); expect(b).toBeGreaterThan(a * 2.5); expect([t0, t1]).toEqual([false, true]);
  });

  it('이리 와: 둘레의 적이 모스를 노리고 모스는 덜 맞는다', () => {
    const { s, ctx, at, h } = setup(), e = foe(s, at.x + 150, at.y), far = foe(s, at.x + 600, at.y);
    expect(cast(s, ctx, 'ms_come', at).ok).toBe(true); expect(e.tauntUid).toBe(h.uid); expect(far.tauntUid).not.toBe(h.uid); expect(h.buffs.some((b) => b.key === 'msCome')).toBe(true);
  });

  it('돌 던지기: 피해를 주고, 남은 바위가 아군을 가려 주다 사라진다', () => {
    const { s, ctx, at } = setup(), p = { x: at.x + 300, y: at.y }, e = foe(s, p.x + 40, p.y), u = pal(s, p.x - 60, p.y);
    expect(cast(s, ctx, 'ms_boulder', p).ok).toBe(true); expect(lost(e)).toBeGreaterThanOrEqual(160); run(s, ctx, 0.3);
    expect(s.boulders?.length).toBe(1); expect(u.buffs.some((b) => b.key === 'msCover' && b.until > s.time)).toBe(true);
    run(s, ctx, 8.5); expect(s.boulders).toBeUndefined(); expect(u.buffs.some((b) => b.key === 'msCover' && b.until > s.time)).toBe(false);
  });

  it('불러들이기: 멀리 있는 아군이 모스 곁으로 오며 회복한다', () => {
    const { s, ctx, at, h } = setup(), p = { x: at.x + 500, y: at.y }, us = [pal(s, p.x, p.y), pal(s, p.x + 40, p.y), pal(s, p.x, p.y + 50)], other = pal(s, p.x + 400, p.y); us.forEach((u) => { u.hp = 1000; });
    expect(cast(s, ctx, 'ms_gather', p).ok).toBe(true); for (const u of us) { expect(Math.hypot(u.pos.x - h.pos.x, u.pos.y - h.pos.y)).toBeLessThan(110); expect(u.hp).toBeGreaterThanOrEqual(1999); } expect(near(other.pos, h.pos, 300)).toBe(false);
  });

  it('모두의 앞에: 먼 아군의 피해도 대신 받고, 모스는 쓰러지지 않으며, 끝날 때 돌려준다', () => {
    const { s, ctx, at, h } = setup(undefined, 15), u = pal(s, at.x + 900, at.y), e = foe(s, at.x + 120, at.y); h.hp = 500; s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true); step(s, ctx); expect(h.hp).toBeGreaterThan(500); expect(frontRun(s)).toBeTruthy();
    const b = u.hp; damageUnit(s, ctx, u, 1000, null, 999); expect(u.hp).toBe(b); expect(frontRun(s)!.bank).toBeCloseTo(1000, 0);
    damageUnit(s, ctx, h, 1e6, null, 999); expect(h.hp).toBeGreaterThanOrEqual(1);
    const was = lost(e); run(s, ctx, 10.1); expect(frontRun(s)).toBeUndefined(); expect(lost(e) - was).toBeGreaterThanOrEqual(500); expect(lost(e) - was).toBeLessThanOrEqual(700 + e.stats.maxHp * 0.08 + 20) /* 궁극기 공통: 최대 체력 비례 피해가 더해진다 */;
    damageUnit(s, ctx, h, 1e6, null, 999); expect(h.hp).toBeLessThanOrEqual(0);
  });

  it('컴퓨터는 크게 다친 아군과 자리를 바꾼다', () => {
    const { s, ctx, at } = setup(), u = pal(s, at.x + 420, at.y); foe(s, at.x + 470, at.y); step(s, ctx); s.mechanic.charge = 1; expect(planSwap(s, ctx, 'player')).toBe(false);
    u.hp = u.stats.maxHp * 0.2; damageUnit(s, ctx, u, 5, null, 999); expect(planSwap(s, ctx, 'player')).toBe(true);
  });

  it('부관 돌 던지기: 모스가 없어도 바위가 떨어져 남는다', () => {
    const { s, ctx, at } = setup(undefined, 10, 'dor'), p = { x: at.x + 100, y: at.y }, e = foe(s, p.x, p.y);
    expect(cast(s, ctx, 'ms_deputyBoulder', p).ok).toBe(true); expect(lost(e)).toBeGreaterThanOrEqual(140); expect(s.boulders?.length).toBe(1);
  });
});
