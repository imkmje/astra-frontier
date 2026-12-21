/* 에코 교리 — 넋 거두기 · 망자의 돌격 · 넋 모으기. 교리가 없으면 끝나지 않는 장송(공격력 +6%)과 평범한 망령 일으키기 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { raisedUnits } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { BIG_LIFE, BIG_MAX, BURST_PCT, CHARGE_LIFE, CHARGE_MAX, GATHER_N, HARVEST_CAP, bigGhosts, echDoctrine } from '../src/engine/echoDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'echo', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const kill = (s: BattleState, ctx: Ctx, id: string, x: number, y: number) => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, e, 99999, null, 99);
  return e;
};
const foe = (s: BattleState, id: string, x: number, y: number) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const mourner = (s: BattleState, at: { x: number; y: number }) => spawnUnit(s, 'ech_mourner', 'player', 'player', { ...at }, { type: 'idle' })!;

describe('에코 교리', () => {
  it('교리 없음: 공격력 +6%, 넋은 1.5초 뒤 일어나 20초 싸운다', () => {
    const { s, ctx, at } = setup();
    expect(echDoctrine(s)).toBeNull();
    const m = mourner(s, at);
    const other = setup('ech_docHaunt');
    const m2 = mourner(other.s, other.at);
    expect(m.stats.attackDamage / m2.stats.attackDamage).toBeCloseTo(1.06, 2);
    kill(s, ctx, 'en_infantry', at.x + 60, at.y);
    expect(s.mechanic.remnants).toHaveLength(1);
    run(s, ctx, 1);
    expect(raisedUnits(s)).toHaveLength(0);
    run(s, ctx, 1);
    expect(raisedUnits(s)).toHaveLength(1);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(echDoctrine(setup('ech_docLament', 14).s)).toBeNull();
  });

  it('넋 거두기: 망령이 일어나지 않고, 넋이 곁의 가장 다친 에코 병력을 채운다', () => {
    const { s, ctx, at } = setup('ech_docHaunt');
    expect(echDoctrine(s)).toBe('harvest');
    const a = mourner(s, at);
    const b = mourner(s, { x: at.x + 30, y: at.y });
    a.hp = a.stats.maxHp * 0.8;
    b.hp = b.stats.maxHp * 0.3;
    kill(s, ctx, 'en_crusher', at.x + 60, at.y);
    expect(s.mechanic.remnants ?? []).toHaveLength(0);
    expect(b.hp / b.stats.maxHp).toBeCloseTo(0.3 + HARVEST_CAP, 2);
    expect(a.hp / a.stats.maxHp).toBeCloseTo(0.8, 2);
    run(s, ctx, 3);
    expect(raisedUnits(s)).toHaveLength(0);
  });

  it('망자의 돌격: 곧바로 8기까지 일어나 8초 뒤 터진다', () => {
    const { s, ctx, at } = setup('ech_docVigil');
    expect(echDoctrine(s)).toBe('charge');
    mourner(s, { x: at.x - 200, y: at.y });
    for (let k = 0; k < CHARGE_MAX + 2; k++) kill(s, ctx, 'en_infantry', at.x - 140, at.y + k * 14);
    run(s, ctx, 0.5);
    const up = raisedUnits(s);
    expect(up).toHaveLength(CHARGE_MAX);
    const target = foe(s, 'en_infantry', up[0].pos.x + 20, up[0].pos.y);
    const ghostHp = up[0].stats.maxHp;
    run(s, ctx, CHARGE_LIFE);
    expect(raisedUnits(s).length).toBeLessThanOrEqual(2);
    expect(5000 - target.hp).toBeGreaterThanOrEqual(ghostHp * BURST_PCT - 1);
    expect(s.docTally?.burst ?? 0).toBeGreaterThanOrEqual(CHARGE_MAX);
  });

  it('넋 모으기: 넋 4개마다 가장 강했던 적이 큰 망령으로 일어난다(동시에 2기, 30초)', () => {
    const { s, ctx, at } = setup('ech_docLament');
    expect(echDoctrine(s)).toBe('gather');
    mourner(s, at);
    for (let k = 0; k < GATHER_N - 1; k++) kill(s, ctx, 'en_infantry', at.x + 60, at.y + k * 14);
    run(s, ctx, 3);
    expect(raisedUnits(s)).toHaveLength(0);
    expect(bigGhosts(s)).toHaveLength(0);
    kill(s, ctx, 'en_crusher', at.x + 60, at.y + 70);
    run(s, ctx, 0.2);
    const big = bigGhosts(s);
    expect(big).toHaveLength(1);
    expect(big[0].defId).toBe('en_crusher');
    expect(big[0].hp).toBeCloseTo(big[0].stats.maxHp, 0);
    for (let k = 0; k < GATHER_N * 2; k++) kill(s, ctx, 'en_infantry', at.x + 60, at.y + k * 10);
    run(s, ctx, 0.2);
    expect(bigGhosts(s)).toHaveLength(BIG_MAX);
    expect(s.mechanic.remnants).toHaveLength(GATHER_N);
    // 큰 망령이 시간이 다해 사라지면, 기다리던 넋 4개가 곧바로 다음 큰 망령으로 일어난다
    run(s, ctx, BIG_LIFE + 1);
    expect(s.mechanic.remnants ?? []).toHaveLength(0);
    expect(s.docTally?.big).toBe(3);
  });
});
