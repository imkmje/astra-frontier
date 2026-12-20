/* 아르케 교리 — 알 낳기 · 점막 전진 · 여왕 개체. 교리가 없으면 왕성한 번식(비용·생산 시간)과 기본 점막 그대로 */
import { describe, it, expect } from 'vitest';
import { armyCap, armyCount, createBattle, step, unitCostOf } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { killUnit } from '../src/engine/combat';
import { mechanicOf, nestCreepRadius, useMechanicAt } from '../src/engine/mechanics';
import {
  CREEP_ATK, CREEP_MAX, CREEP_MORE, EGG_BROOD, EGG_HATCH, EGG_MAX, EGG_PARENT, EGG_UNIT, HATCH_MAX, QUEEN_CAP, QUEEN_SIZE, arcDoctrine,
} from '../src/engine/archeDoc';
import { ARMY_CAP } from '../src/engine/types';
import { commanders, missions, unitById } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'arche', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const hatchlings = (s: BattleState) => s.units.filter((u) => u.hp > 0 && u.parentUid === EGG_PARENT);
const mech = () => commanders.find((c) => c.id === 'arche')!.mechanic as Parameters<typeof nestCreepRadius>[0];

describe('아르케 교리', () => {
  it('교리 없음: 왕성한 번식(비용 -8%), 알·점막 전진·여왕 없음', () => {
    const { s, ctx, at } = setup();
    expect(arcDoctrine(s)).toBeNull();
    expect(unitCostOf(s, 'arc_hornbug').alloy / unitCostOf(setup('arc_docTide').s, 'arc_hornbug').alloy).toBeCloseTo(0.92, 1);
    const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', at)!;
    expect(u.radius).toBe(unitById.get('arc_hornbug')!.visual.size);
    killUnit(s, ctx, u);
    run(s, ctx, EGG_HATCH + 1);
    expect(s.arcEggs ?? []).toHaveLength(0);
    expect(hatchlings(s)).toHaveLength(0);
    expect(armyCap(s)).toBe(ARMY_CAP);
    expect(nestCreepRadius(mech(), { spawnedAt: 0 }, 1000)).toBe(mech().creepRadius);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('arc_docBloom', 14);
    expect(arcDoctrine(s)).toBeNull();
    expect(armyCap(s)).toBe(ARMY_CAP);
  });

  it('알 낳기: 쓰러진 생산 병력이 알을 남기고 8초 뒤 새끼 2마리가 깬다', () => {
    const { s, ctx, at } = setup('arc_docTide');
    expect(arcDoctrine(s)).toBe('egg');
    expect(unitCostOf(s, 'arc_hornbug').alloy).toBeGreaterThan(unitCostOf(setup().s, 'arc_hornbug').alloy); // 왕성한 번식 꺼짐
    const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', at)!;
    killUnit(s, ctx, u);
    expect(s.arcEggs).toHaveLength(1);
    run(s, ctx, EGG_HATCH - 0.5);
    expect(hatchlings(s)).toHaveLength(0);
    run(s, ctx, 1);
    const h = hatchlings(s);
    expect(h).toHaveLength(EGG_BROOD);
    expect(h.every((x) => x.defId === EGG_UNIT && x.controller === 'player')).toBe(true);
    expect(Math.hypot(h[0].pos.x - at.x, h[0].pos.y - at.y)).toBeLessThan(40);
    expect(s.arcEggs).toHaveLength(0);
    // 알에서 깬 새끼·소환물은 다시 알을 낳지 않는다
    killUnit(s, ctx, h[0]);
    const brood = spawnUnit(s, 'arc_spawnling', 'player', 'player', at)!;
    killUnit(s, ctx, brood);
    expect(s.arcEggs).toHaveLength(0);
  });

  it('알 낳기: 알은 한 번에 6개, 알에서 깬 새끼는 10마리까지', () => {
    const { s, ctx, at } = setup('arc_docTide');
    for (let i = 0; i < EGG_MAX + 3; i++) killUnit(s, ctx, spawnUnit(s, 'arc_swarmling', 'player', 'player', { x: at.x + i * 30, y: at.y })!);
    expect(s.arcEggs).toHaveLength(EGG_MAX);
    run(s, ctx, EGG_HATCH + 0.5);
    expect(hatchlings(s)).toHaveLength(Math.min(HATCH_MAX, EGG_MAX * EGG_BROOD));
  });

  it('점막 전진: 다 넓어진 뒤에도 1.5배까지 더 번지고, 점막 위 공격 속도 +15%', () => {
    const { s, ctx, at } = setup('arc_docCarapace');
    expect(arcDoctrine(s)).toBe('creep');
    const m = mechanicOf(s) as ReturnType<typeof mech>;
    expect(nestCreepRadius(m, { spawnedAt: 0 }, m.creepGrow, true)).toBeCloseTo(m.creepRadius, 5);
    expect(nestCreepRadius(m, { spawnedAt: 0 }, m.creepGrow + CREEP_MORE / 2, true)).toBeCloseTo(m.creepRadius * (1 + (CREEP_MAX - 1) / 2), 5);
    expect(nestCreepRadius(m, { spawnedAt: 0 }, 1000, true)).toBeCloseTo(m.creepRadius * CREEP_MAX, 5);
    const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', at)!;
    const far = spawnUnit(s, 'arc_hornbug', 'player', 'player', { x: at.x + m.creepRadius + 90, y: at.y })!;
    const cd = u.stats.attackCooldown;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x - 20, y: at.y }).ok).toBe(true);
    run(s, ctx, 1);
    expect(u.stats.attackCooldown).toBeCloseTo(cd * (1 - CREEP_ATK), 5);
    // 기본 점막이 다 넓어진 뒤에도 더 번져 바깥 병력까지 덮는다
    run(s, ctx, m.creepGrow + 5);
    expect(far.buffs.some((b) => b.key === 'creep')).toBe(false);
    run(s, ctx, CREEP_MORE);
    expect(far.buffs.some((b) => b.key === 'creep')).toBe(true);
  });

  it('교리 없음: 점막 위 공격 속도는 그대로', () => {
    const { s, ctx, at } = setup();
    const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', at)!;
    const cd = u.stats.attackCooldown;
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x - 20, y: at.y });
    run(s, ctx, 1);
    expect(u.buffs.some((b) => b.key === 'creep')).toBe(true);
    expect(u.stats.attackCooldown).toBeCloseTo(cd, 5);
  });

  it('여왕 개체: 병력 상한 30% 줄고, 생체 병력이 1.5배 크며 체력·공격력 +35%', () => {
    const { s, at } = setup('arc_docBloom');
    expect(arcDoctrine(s)).toBe('queen');
    expect(armyCap(s)).toBe(Math.round(ARMY_CAP * QUEEN_CAP));
    const d = unitById.get('arc_hornbug')!;
    const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', at)!;
    expect(u.radius).toBeCloseTo(d.visual.size * QUEEN_SIZE, 5);
    expect(u.stats.maxHp).toBeGreaterThan(d.stats.maxHp * 1.34);
    const b = setup();
    const v = spawnUnit(b.s, 'arc_hornbug', 'player', 'player', at)!;
    expect(u.stats.maxHp / v.stats.maxHp).toBeCloseTo(1.35, 2);
    expect(u.stats.attackDamage / v.stats.attackDamage).toBeCloseTo(1.35, 2);
    // 생산한 산란충 떼도 상한에 든다 (기본은 세지 않는다)
    const n0 = armyCount(s);
    spawnUnit(s, 'arc_swarmling', 'player', 'player', at);
    expect(armyCount(s)).toBe(n0 + 1);
    spawnUnit(b.s, 'arc_swarmling', 'player', 'player', at);
    expect(armyCount(b.s)).toBe(1);
    // 적은 커지지 않는다
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', at)!;
    expect(e.radius).toBe(unitById.get('en_infantry')!.visual.size);
  });

  it('여왕 개체: 둥지마다 새끼는 2마리까지', () => {
    const { s, ctx, at } = setup('arc_docBloom');
    spawnUnit(s, 'arc_hornbug', 'player', 'player', at);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x - 40, y: at.y });
    run(s, ctx, 40);
    const nest = s.units.find((x) => x.defId === 'arc_nest')!;
    expect(s.units.filter((x) => x.hp > 0 && x.parentUid === nest.uid)).toHaveLength(2);
    const brood = s.units.find((x) => x.parentUid === nest.uid)!;
    expect(brood.radius).toBeCloseTo(unitById.get('arc_spawnling')!.visual.size * QUEEN_SIZE, 5);
  });
});
