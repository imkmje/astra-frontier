/* 오르 교리 — 시간 고리 · 앞당긴 시간 · 깨진 시간. 교리가 없으면 어긋난 시간(공격 속도 +8%)과 평범한 되감기 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { HASTE_LIFE, HASTE_RECHARGE, LOOP_LIFE, LOOP_MIN, LOOP_RECHARGE, SHATTER, orrDoctrine } from '../src/engine/orrDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'orr', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, id: string, x: number, y: number) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.phaseReadyAt = 1e9; // 위상 회피 끄기
  return u;
};
const alive = (s: BattleState, id: string) => s.units.filter((u) => u.hp > 0 && u.controller === 'player' && u.defId === id);
const hit = (s: BattleState, ctx: Ctx, u: UnitState, n: number) => damageUnit(s, ctx, u, n, null, 99);

describe('오르 교리', () => {
  it('교리 없음: 공격 속도 +8%, 되감기는 쓰러진 병력을 되살린다, 분열체만 파편 2개', () => {
    const { s, ctx, at } = setup();
    expect(orrDoctrine(s)).toBeNull();
    const a = mine(s, 'orr_anchor', at.x, at.y);
    const o = setup('orr_docStill');
    const a2 = mine(o.s, 'orr_anchor', o.at.x, o.at.y);
    expect(a2.stats.attackCooldown / a.stats.attackCooldown).toBeCloseTo(1 / 0.92, 2);
    const b = mine(s, 'orr_snare', at.x + 40, at.y);
    run(s, ctx, 6);
    hit(s, ctx, b, 99999);
    expect(alive(s, 'orr_shardling').length).toBe(0);
    run(s, ctx, 0.5);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(alive(s, 'orr_snare').length).toBe(1);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(orrDoctrine(setup('orr_docRewind', 14).s)).toBeNull();
  });

  it('시간 고리: 바로 되감지 않고 10초 고리. 안에서 쓰러질 병력은 5초 전 체력으로 한 번 되돌아간다. 충전이 느리다', () => {
    const { s, ctx, at } = setup('orr_docStill');
    expect(orrDoctrine(s)).toBe('loop');
    const a = mine(s, 'orr_anchor', at.x, at.y);
    run(s, ctx, 6);
    a.hp = 100;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(a.hp).toBe(100); // 바로 되감지 않는다
    expect(s.orrLoops?.length).toBe(1);
    hit(s, ctx, a, 5000);
    expect(a.hp).toBeGreaterThan(a.stats.maxHp * 0.9); // 5초 전엔 가득 차 있었다
    run(s, ctx, 0.5);
    hit(s, ctx, a, 99999);
    expect(a.hp).toBeLessThanOrEqual(0); // 같은 고리에서 두 번은 안 된다
    // 다른 병력: 5초 전에 거의 죽어 있었어도 최소 30%
    const b = mine(s, 'orr_snare', at.x + 30, at.y);
    b.hp = 10;
    run(s, ctx, 0.6);
    hit(s, ctx, b, 99999);
    expect(b.hp).toBeCloseTo(b.stats.maxHp * LOOP_MIN, 0);
    run(s, ctx, LOOP_LIFE);
    expect(s.orrLoops?.length ?? 0).toBe(0);
    s.mechanic.charge = 0;
    run(s, ctx, 10);
    expect(s.mechanic.charge).toBeCloseTo(10 / (45 * LOOP_RECHARGE), 1);
  });

  it('앞당긴 시간: 안의 병력이 6초 빨라졌다가 4초 느려진다. 되살리기 없음, 충전이 빠르다', () => {
    const { s, ctx, at } = setup('orr_docLattice');
    expect(orrDoctrine(s)).toBe('haste');
    const a = mine(s, 'orr_anchor', at.x, at.y);
    const b = mine(s, 'orr_snare', at.x + 40, at.y);
    run(s, ctx, 3);
    const cd0 = a.stats.attackCooldown;
    hit(s, ctx, b, 99999);
    a.cooldown = 1;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(a.cooldown).toBe(0);
    run(s, ctx, 0.2);
    expect(a.stats.attackCooldown).toBeCloseTo(cd0 / 1.5, 2);
    expect(alive(s, 'orr_snare').length).toBe(0);
    run(s, ctx, HASTE_LIFE);
    expect(a.stats.attackCooldown).toBeCloseTo(cd0 * 1.25, 2);
    run(s, ctx, 4.5);
    expect(a.stats.attackCooldown).toBeCloseTo(cd0, 2);
    s.mechanic.charge = 0;
    run(s, ctx, 10);
    expect(s.mechanic.charge).toBeCloseTo(10 / (45 * HASTE_RECHARGE), 1);
  });

  it('깨진 시간: 쓰러진 병력이 파편으로 갈라지고(분열체 3), 되감기는 쓰러진 병력을 되살리지 못한다', () => {
    const { s, ctx, at } = setup('orr_docRewind');
    expect(orrDoctrine(s)).toBe('shatter');
    const c = mine(s, 'orr_colossus', at.x, at.y);
    const sh = mine(s, 'orr_shard', at.x + 200, at.y);
    const keep = mine(s, 'orr_anchor', at.x - 60, at.y);
    run(s, ctx, 6);
    hit(s, ctx, c, 99999);
    expect(alive(s, 'orr_shardling').length).toBe(SHATTER.orr_colossus);
    hit(s, ctx, sh, 99999);
    expect(alive(s, 'orr_shardling').length).toBe(SHATTER.orr_colossus + 3);
    keep.hp = 50;
    run(s, ctx, 0.5);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(alive(s, 'orr_colossus').length).toBe(0);
    expect(keep.hp).toBeGreaterThan(50);
    expect(mstate(s, 'player').charge).toBe(0);
  });
});
