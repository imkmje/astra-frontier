/* 세실리아 교리 — 거울 성벽 · 거울 파편 · 빛 울타리. 교리가 없으면 곧은 빛과 30초·금 다섯 번 거울판 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { mirrorBoost, mirrorIntercept, platesOf, useMirror } from '../src/engine/mirror';
import { FENCE_DPS, SHARD_CRACKS, SHARD_DAMAGE, SHARD_LIFE, WALL_CRACKS, WALL_GUARD, ccDoctrine, fencePairs } from '../src/engine/ceciliaDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'cecilia', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#cfe6ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'cc_shield') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const plate = (s: BattleState, ctx: Ctx, at: { x: number; y: number }): UnitState => {
  mstate(s).mirrorCharges = Math.max(1, mstate(s).mirrorCharges ?? 0);
  const r = useMirror(s, ctx, at, 'player');
  if (!r.ok) throw new Error('mirror ' + r.reason);
  return r.plate;
};
const shooterAt = (s: BattleState, x: number, y: number) => spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;

describe('세실리아 교리', () => {
  it('교리 없음: 궁수 사거리 +6%, 거울판은 30초 · 금 다섯 번, 대신 받고 세게 한다', () => {
    const { s, ctx, at } = setup();
    expect(ccDoctrine(s)).toBeNull();
    const archer = mine(s, at.x - 100, at.y, 'cc_archer');
    const other = setup('cc_docShield');
    const archer2 = mine(other.s, other.at.x, other.at.y, 'cc_archer');
    expect(archer.stats.attackRange / archer2.stats.attackRange).toBeCloseTo(1.06, 2);
    const ally = mine(s, at.x, at.y);
    const p = plate(s, ctx, { x: at.x + 30, y: at.y });
    expect(p.mirror!.max).toBe(5);
    expect(mirrorIntercept(s, shooterAt(s, at.x + 300, at.y), ally)).toBe(p);
    expect(mirrorBoost(s, archer, foe(s, at.x + 60, at.y))?.mul).toBeCloseTo(1.3, 5);
    expect(fencePairs(s).length).toBe(0);
    run(s, ctx, 31);
    expect(platesOf(s).length).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('cc_docStatue', 14);
    expect(ccDoctrine(s)).toBeNull();
  });

  it('거울 성벽: 사라지지 않고 금 여덟 번, 넓게 지키지만 아군 공격을 세게 하지 않는다', () => {
    const { s, ctx, at } = setup('cc_docShield');
    expect(ccDoctrine(s)).toBe('wall');
    const ally = mine(s, at.x + WALL_GUARD - 10, at.y);
    const archer = mine(s, at.x - 100, at.y, 'cc_archer');
    const p = plate(s, ctx, at);
    expect(p.mirror!.max).toBe(WALL_CRACKS);
    expect(mirrorIntercept(s, shooterAt(s, at.x + 500, at.y), ally)).toBe(p);
    expect(mirrorBoost(s, archer, foe(s, at.x + 40, at.y))).toBeNull();
    run(s, ctx, 45);
    expect(platesOf(s).length).toBe(1);
  });

  it('거울 파편: 금 두 번에 깨지며 터지고, 10초가 지나도 터진다. 충전이 빠르다', () => {
    const { s, ctx, at } = setup('cc_docArcher');
    expect(ccDoctrine(s)).toBe('shard');
    mine(s, at.x - 200, at.y + 150);
    const p = plate(s, ctx, at);
    expect(p.mirror!.max).toBe(SHARD_CRACKS);
    const e = foe(s, at.x + 80, at.y);
    const hitter = foe(s, at.x - 40, at.y);
    for (let i = 0; i < SHARD_CRACKS; i++) damageUnit(s, ctx, p, 10, hitter.uid);
    expect(p.hp).toBeLessThanOrEqual(0);
    expect(e.stats.maxHp - e.hp).toBeCloseTo(SHARD_DAMAGE, 0);
    const p2 = plate(s, ctx, { x: at.x, y: at.y + 300 });
    const e2 = foe(s, at.x, at.y + 360);
    run(s, ctx, SHARD_LIFE + 0.2);
    expect(p2.hp).toBeLessThanOrEqual(0);
    expect(e2.stats.maxHp - e2.hp).toBeGreaterThan(SHARD_DAMAGE * 0.9);
    // 충전: 10초면 하나 (기본 15초)
    mstate(s).mirrorCharges = 0; s.mechanic.charge = 0;
    run(s, ctx, 10.2);
    expect(mstate(s).mirrorCharges ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('빛 울타리: 두 거울판 사이 빛줄기에 닿은 적이 다치고, 거울판은 적 원거리 공격을 대신 받지 않는다', () => {
    const { s, ctx, at } = setup('cc_docStatue');
    expect(ccDoctrine(s)).toBe('fence');
    const ally = mine(s, at.x, at.y + 30);
    const a = plate(s, ctx, at);
    const b = plate(s, ctx, { x: at.x + 300, y: at.y });
    expect(fencePairs(s).length).toBe(1);
    expect(mirrorIntercept(s, shooterAt(s, at.x + 500, at.y + 200), ally)).toBeNull();
    const on = foe(s, at.x + 150, at.y + 5);
    const off = foe(s, at.x + 150, at.y + 200);
    run(s, ctx, 2);
    expect(on.stats.maxHp - on.hp).toBeGreaterThan(FENCE_DPS * 1.5);
    expect(off.hp).toBe(off.stats.maxHp);
    expect(a.hp).toBeGreaterThan(0); expect(b.hp).toBeGreaterThan(0);
  });
});
