/* 5.191: 이르마 (벼락 관측사) — 피뢰침 · 벼락 기록 · 교리 셋 · 스킬 셋 · 하늘이 고른 자리 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { castIdle } from '../src/engine/castReady';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { voltArc } from '../src/engine/storm';
import { CARRY, fences, LOGGED, plantRod, planRod, rodsOf } from '../src/engine/rod';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'irma', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 300, y: base.pos.y } };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'ir_gunner') => { const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!; keyedBuff(s, u, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const foe = (s: BattleState, x: number, y: number) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -0.99 }]);
  u.hp = u.stats.maxHp; return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const plant = (s: BattleState, ctx: Ctx, x: number, y: number) => { s.mechanic.charge = 1; return plantRod(s, ctx, { x, y }); };

describe('이르마 (5.191)', () => {
  it('데이터: 폭풍 기원, 병력 셋, 피뢰침, 하늘이 고른 자리, 관계 셋', () => {
    const c = commanderById.get('irma')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['이르마', '벼락 관측사', '폭풍', 65]);
    expect(c.units.map((u) => u.id)).toEqual(['ir_warder', 'ir_gunner', 'ir_cannon']);
    expect([c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['boltRod', 'skyPick']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('irma', 'tamar')?.kind).toBe('전우'); expect(pairOf('irma', 'canon')?.kind).toBe('숙적'); expect(pairOf('irma', 'rael')?.kind).toBe('전우');
  });

  it('피뢰침: 가득 차야 세우고, 둘까지 두며, 셋째를 세우면 가장 오래된 것이 걷힌다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); s.mechanic.charge = 0.5;
    expect(plantRod(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    expect(plant(s, ctx, at.x, at.y + 5000).ok).toBe(false);
    for (const d of [0, 80, 160]) expect(plant(s, ctx, at.x + d, at.y).ok).toBe(true);
    expect(rodsOf(s).map((r) => r.x)).toEqual([at.x + 80, at.x + 160]); expect(s.mechanic.charge).toBe(0);
  });

  it('둘레에서 옮겨붙은 번개만 모으고, 가득 차면 가장 뭉친 적에게 벼락이 떨어진다. 맞은 적은 받는 피해가 늘어난다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); plant(s, ctx, at.x, at.y);
    const lone = foe(s, at.x + 120, at.y - 200), pack = [0, 1, 2].map((i) => foe(s, at.x + 250 + i * 20, at.y));
    voltArc(s, ctx, u, 'player', { x: at.x + 250, y: at.y }, new Set(), 1); expect(rodsOf(s)[0].charge).toBe(2);
    voltArc(s, ctx, u, 'player', { x: at.x + 900, y: at.y }, new Set(), 1); expect(rodsOf(s)[0].charge).toBe(2);
    rodsOf(s)[0].charge = 12; const h0 = pack.map(lost), l0 = lost(lone), taken = pack[0].stats.damageTaken; step(s, ctx); step(s, ctx);
    pack.forEach((e, i) => expect(lost(e) - h0[i]).toBeGreaterThan(290)); expect(lost(lone)).toBe(l0);
    expect(rodsOf(s)[0].charge).toBe(0); expect(pack[0].stats.damageTaken / taken).toBeCloseTo(1 + LOGGED.taken, 2); expect(pack[0].slowFactor).toBe(0);
  });

  it('닿는 적이 없으면 가득 찬 채 기다린다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); plant(s, ctx, at.x, at.y); rodsOf(s)[0].charge = 12; run(s, ctx, 1); expect(rodsOf(s)[0].charge).toBe(12);
  });

  it('교리: 두 기둥 사이 번개 줄 · 셋으로 갈라진 벼락 · 등에 멘 피뢰침', () => {
    const a = setup(15, 'ir_docFence'); mine(a.s, a.at.x, a.at.y); plant(a.s, a.ctx, a.at.x + 100, a.at.y - 200); plant(a.s, a.ctx, a.at.x + 100, a.at.y + 200);
    const on = foe(a.s, a.at.x + 100, a.at.y), off = foe(a.s, a.at.x + 260, a.at.y); expect(fences(a.s)).toHaveLength(1); run(a.s, a.ctx, 2); expect(lost(on)).toBeGreaterThan(60); expect(on.slowFactor).toBeCloseTo(0.75, 2); expect(lost(off)).toBe(0);
    const b = setup(15, 'ir_docFork'); mine(b.s, b.at.x, b.at.y); plant(b.s, b.ctx, b.at.x, b.at.y); const apart = [-250, 0, 250].map((d) => foe(b.s, b.at.x + 150, b.at.y + d)); rodsOf(b.s)[0].charge = 12; step(b.s, b.ctx); step(b.s, b.ctx);
    for (const e of apart) { expect(lost(e)).toBeGreaterThan(140); expect(lost(e)).toBeLessThan(170); }
    const c = setup(15, 'ir_docCarry'), thin = mine(c.s, c.at.x, c.at.y), big = mine(c.s, c.at.x + 40, c.at.y, 'ir_warder'), t0 = big.stats.damageTaken; plant(c.s, c.ctx, c.at.x, c.at.y);
    expect(rodsOf(c.s)[0].on).toBe(big.uid); expect(thin.hp).toBeGreaterThan(0); big.order = { type: 'move', pos: { x: c.at.x + 300, y: c.at.y } }; run(c.s, c.ctx, 2); expect(rodsOf(c.s)[0].x).toBeGreaterThan(c.at.x + 60); expect(big.stats.damageTaken / t0).toBeCloseTo(1 - CARRY.guard, 2);
    big.hp = 0; run(c.s, c.ctx, 0.2); expect(rodsOf(c.s)[0].on).toBeUndefined();
  });

  it('벼락 예고: 1초 뒤에 떨어지고 피뢰침에 번개를 채운다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); plant(s, ctx, at.x, at.y); const e = foe(s, at.x + 150, at.y); s.resources.ether = 200;
    expect(castSkill(s, ctx, 0, e.pos, 0).ok).toBe(true); run(s, ctx, 0.7); expect(lost(e)).toBe(0); run(s, ctx, 0.5); expect(lost(e)).toBeGreaterThan(150); expect(rodsOf(s)[0].charge).toBe(2); expect(s.boltCalls).toBeUndefined();
  });

  it('전기 방벽: 받는 피해가 줄고 붙은 적만 지진다. 여럿이 겹쳐도 한 번만', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); mine(s, at.x, at.y + 20); const t0 = u.stats.damageTaken, near = foe(s, at.x + 50, at.y), away = foe(s, at.x + 220, at.y); s.resources.ether = 200;
    castSkill(s, ctx, 1, at, 0); run(s, ctx, 4.1); expect(u.stats.damageTaken / t0).toBeCloseTo(0.8, 2); expect(lost(near)).toBeGreaterThan(70); expect(lost(near)).toBeLessThan(150); expect(lost(away)).toBe(0);
  });

  it('방전: 모은 만큼 세게 터진다. 피뢰침이 없으면 쓸 수 없다', () => {
    const go = (n: number) => { const { s, ctx, at } = setup(); mine(s, at.x, at.y); plant(s, ctx, at.x, at.y); const e = foe(s, at.x + 120, at.y); rodsOf(s)[0].charge = n; s.resources.ether = 200; expect(castSkill(s, ctx, 2, at, 0).ok).toBe(true); step(s, ctx); step(s, ctx); expect(rodsOf(s)[0].charge).toBe(0); return lost(e); };
    const few = go(0), many = go(8); expect(few).toBeGreaterThan(60); expect(many / few).toBeCloseTo(3, 0);
    const { s } = setup(); expect(castIdle(s, commanderById.get('irma')!.skills[2])).toContain('피뢰침');
  });

  it('하늘이 고른 자리: 가장 튼튼한 적부터 벼락 열여섯 번', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); mine(s, at.x, at.y); const big = foe(s, at.x + 300, at.y), small = foe(s, at.x + 300, at.y + 400); small.hp = 9000; s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true); run(s, ctx, 0.6); expect(lost(big)).toBeGreaterThan(190); expect(small.hp).toBe(9000); run(s, ctx, 6);
    expect(s.ultRuns?.some((r) => r.kind === 'skyPick') ?? false).toBe(false); expect(lost(big)).toBeGreaterThan(1200); expect(small.hp).toBeLessThan(9000);
  });

  it('컴퓨터는 싸움이 붙은 자리에 세우고, 안내는 찬 뒤에 권한다', () => {
    const { s, ctx, at } = setup(); s.mechanic.charge = 0; expect(mechanicHint(s, ctx)?.now).toBe(false); s.mechanic.charge = 1; expect(mechanicHint(s, ctx)?.now).toBe(true);
    for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 25); expect(planRod(s, ctx, 'player')).toBe(false); foe(s, at.x + 200, at.y); expect(planRod(s, ctx, 'player')).toBe(true); expect(rodsOf(s)).toHaveLength(1);
  });
});
