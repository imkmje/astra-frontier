/* 헬리아 교리 — 한낮 진지 · 타오르는 초점 · 행군하는 빛. 교리가 없으면 광휘(보호막 +15)와 평범한 집광 렌즈 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicAimRadius, mechanicOf, mechanicTargetValid, mstate, useMechanicAt } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { BURN_DPS, BURN_R, CAMP_EVERY, CAMP_MIN, CAMP_STEP, MARCH_R, helDoctrine } from '../src/engine/heliaDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'helia', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const ray = (s: BattleState, x: number, y: number) => still(s, spawnUnit(s, 'hel_ray', 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lensed = (u: UnitState) => u.buffs.some((b) => b.key === 'lens');
const baseR = (s: BattleState) => { const m = mechanicOf(s)!; return m.type === 'solarLens' ? m.radius : 0; };

describe('헬리아 교리', () => {
  it('교리 없음: 보호막 +15, 원 안의 내 병력이 강해지고 적은 다치지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(helDoctrine(s)).toBeNull();
    const u = ray(s, at.x, at.y);
    const o = setup('hel_docHalo');
    const u2 = ray(o.s, o.at.x, o.at.y);
    expect(u.stats.maxShield - u2.stats.maxShield).toBeCloseTo(15, 3);
    const e = foe(s, at.x + 30, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 1);
    expect(lensed(u)).toBe(true);
    expect(e.hp).toBe(e.stats.maxHp);
    expect(mechanicAimRadius(s)).toBeCloseTo(baseR(s), 3);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(helDoctrine(setup('hel_docZenith', 14).s)).toBeNull();
    expect(helDoctrine(setup('hel_docZenith', 15).s)).toBe('march');
  });

  it('한낮 진지: 옮긴 직후에는 좁고, 머물수록 넓어지며, 다시 옮기면 좁아진다', () => {
    const { s, ctx, at } = setup('hel_docBurn');
    const B = baseR(s);
    const u = ray(s, at.x + B * 0.8, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 1);
    expect(s.mechanic.lensR).toBeCloseTo(B * CAMP_MIN, 3);
    expect(lensed(u)).toBe(false);
    run(s, ctx, CAMP_EVERY * 3);
    expect(s.mechanic.lensR).toBeCloseTo(B * (CAMP_MIN + CAMP_STEP * 3), 3);
    expect(lensed(u)).toBe(true);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x, y: at.y + 10 }).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(s.mechanic.lensR).toBeCloseTo(B * CAMP_MIN, 3);
  });

  it('타오르는 초점: 원 안의 적이 타고, 내 병력은 강해지지 않는다. 충전이 빠르다', () => {
    const { s, ctx, at } = setup('hel_docHalo');
    const u = ray(s, at.x, at.y);
    const e = foe(s, at.x + 40, at.y), out = foe(s, at.x + baseR(s) * BURN_R + 60, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 4);
    expect(lensed(u)).toBe(false);
    expect(e.stats.maxHp - e.hp).toBeGreaterThan(BURN_DPS * 3.4);
    expect(out.hp).toBe(out.stats.maxHp);
    run(s, ctx, 4.2); // 18초가 아니라 8초면 다 찬다
    expect(s.mechanic.charge).toBe(1);
  });

  it('행군하는 빛: 손으로 옮길 수 없고, 빛의 원이 내 병력 무리를 따라간다', () => {
    const { s, ctx, at } = setup('hel_docZenith');
    const B = baseR(s);
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
    const a = ray(s, at.x + 200, at.y + 50), b = ray(s, at.x + 260, at.y + 50);
    run(s, ctx, 8);
    const L = mstate(s).lens!;
    expect(Math.hypot(L.x - (at.x + 230), L.y - (at.y + 50))).toBeLessThan(5);
    expect(s.mechanic.lensR).toBeCloseTo(B * MARCH_R, 3);
    expect(lensed(a) && lensed(b)).toBe(true);
  });
});
