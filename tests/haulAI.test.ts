/** 5.128: 「보급품 챙기기」 목표에서 AI 아군이 상자를 줍고 열차를 친다 */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { allyUnits } from '../src/engine/allyAI';
import { haulPlan } from '../src/engine/haulAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

function setup(squad = 9) {
  const mission = missionById.get('trainHeist')!;
  const a = createBattle({
    mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'logan' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 8, allyLevel: 8, seed: 7,
  });
  const s = a.state, base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
  s.units = s.units.filter((u) => u.side === 'player' && u.stats.moveSpeed === 0);
  for (let i = 0; i < squad; i++) spawnUnit(s, s.ally!.buildable[0], 'player', 'allyAI', { x: base.x + 120 + i * 12, y: base.y });
  s.ally!.thinkTimer = 0;
  return { s, ctx: a.ctx, base };
}
const drop = (s: ReturnType<typeof setup>['s'], x: number, y: number, left = 35) =>
  (s.crates ??= []).push({ id: (s.crateSeq = (s.crateSeq ?? 0) + 1), pos: { x, y }, amount: 60, until: s.time + left });

describe('보급품 챙기기 (5.128)', () => {
  it('부대의 3분의 1까지만 상자를 주우러 가고, 상자마다 다른 병력이 간다', () => {
    const { s, ctx } = setup();
    for (let i = 0; i < 6; i++) drop(s, 800, 300 + i * 200);
    const p = haulPlan(s, ctx, allyUnits(s))!;
    expect(p.pickers.length).toBe(3);
    expect(new Set(p.pickers.map((x) => x.unit.uid)).size).toBe(3);
  });

  it('닿기 전에 사라질 상자와 저절로 끌려올 상자에는 보내지 않는다', () => {
    const { s, ctx, base } = setup();
    drop(s, 2200, 430, 2);
    drop(s, base.x + 150, base.y + 60);
    expect(haulPlan(s, ctx, allyUnits(s))!.pickers).toEqual([]);
  });

  it('나머지는 가장 가까운 열차로 가고, 열차가 없으면 기지와 가장 가까운 선로에서 기다린다', () => {
    const { s, ctx } = setup();
    expect(haulPlan(s, ctx, allyUnits(s))!.spot).toEqual({ x: 760, y: 760 });
    const car = spawnUnit(s, 'en_cargoCar', 'enemy', 'enemyAI', { x: 1500, y: 1290 }, { type: 'followPath', pathId: 'loop', index: 6 })!;
    expect(haulPlan(s, ctx, allyUnits(s))!.spot).toEqual(car.pos);
  });

  it('실제로 AI 아군이 먼 상자를 주워 온다', () => {
    const { s, ctx } = setup();
    drop(s, 900, 500, 38);
    for (let i = 0; i < 30 * 36 && !s.haul; i++) step(s, ctx);
    expect(s.haul).toBe(60);
  });

  it('다른 목표에서는 아무 일도 하지 않는다', () => {
    const a = createBattle({ mission: missionById.get('canyonBreach')!, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5 });
    expect(haulPlan(a.state, a.ctx, a.state.units)).toBeNull();
  });
});
