/* 3.32: 아르케 · 산란 둥지 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { homeRaided, liveNests, mechanicTargetValid, mstate, nestCreepRadius, tryDropProduced, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { missions, commanders, unitById } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'arche', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  const u = spawnUnit(s, 'arc_hornbug', 'player', 'player', { ...at })!;
  return { s, ctx, u, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('아르케 산란 둥지 (3.32)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'arche')!;
    expect(c.origin).toBe('공생');
    expect(c.mechanic?.type).toBe('spawnNest');
    expect(c.units).toHaveLength(4);
    for (const id of ['arc_nest', 'arc_spawnling']) expect(unitById.get(id)).toBeTruthy();
  });

  it('충전이 차야 심을 수 있고, 둥지는 적이 부술 수 있는 시설로 선다', () => {
    const { s, ctx, at } = setup();
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x - 60, y: at.y }).ok).toBe(true);
    const nest = s.units.find((u) => u.defId === 'arc_nest')!;
    expect(nest.controller).toBe('defense');
    expect(s.mechanic.charge).toBe(0);
    expect(liveNests(s)).toEqual([nest.uid]);
  });

  it('둥지는 새끼를 낳고(상한까지), 점막 위 병력은 빨라진다', () => {
    const { s, ctx, u, at } = setup();
    const base = u.stats.moveSpeed;
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x - 40, y: at.y });
    run(s, ctx, 30);
    const nest = s.units.find((x) => x.defId === 'arc_nest')!;
    const brood = s.units.filter((x) => x.hp > 0 && x.parentUid === nest.uid);
    expect(brood.length).toBeGreaterThan(0);
    expect(brood.length).toBeLessThanOrEqual(3);
    expect(brood.every((b) => b.controller === 'player')).toBe(true);
    expect(u.stats.moveSpeed).toBeGreaterThan(base * 1.15);
  });

  it('3.36.3: 점막은 처음엔 좁고 시간이 지나며 넓어진다', () => {
    const { s, ctx, u, at } = setup();
    const m = commanders.find((c) => c.id === 'arche')!.mechanic as Parameters<typeof nestCreepRadius>[0];
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x, y: at.y });
    const nest = s.units.find((x) => x.defId === 'arc_nest')!;
    // 첫 크기와 최대 크기 사이에 서 있는 병력
    u.pos = { x: nest.pos.x + (m.creepStart + m.creepRadius) / 2, y: nest.pos.y }; u.order = { type: 'idle' } as never;
    const r0 = nestCreepRadius(m, nest, s.time);
    expect(r0).toBeCloseTo(m.creepStart, 0);
    run(s, ctx, 2);
    expect(u.buffs.some((b) => b.key === 'creep')).toBe(false);
    run(s, ctx, m.creepGrow);
    expect(nestCreepRadius(m, nest, s.time)).toBeCloseTo(m.creepRadius, 0);
    u.pos = { x: nest.pos.x + (m.creepStart + m.creepRadius) / 2, y: nest.pos.y };
    run(s, ctx, 1);
    expect(u.buffs.some((b) => b.key === 'creep')).toBe(true);
  });

  it('둥지가 셋이 되면 가장 오래된 둥지가 시든다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 3; k++) { s.mechanic.charge = 1; expect(useMechanicAt(s, ctx, { x: at.x - 60, y: at.y - 80 + k * 80 }).ok).toBe(true); }
    run(s, ctx, 0.2);
    expect(liveNests(s)).toHaveLength(2);
  });

  it('새로 뽑은 생체 병력은 가장 새 둥지에서 태어난다', () => {
    const { s, ctx, at } = setup();
    s.mechanic.charge = 1;
    const spot = { x: at.x - 50, y: at.y + 60 };
    useMechanicAt(s, ctx, spot);
    const before = s.units.length;
    expect(tryDropProduced(s, 'arc_hornbug')).toBe(true);
    const born = s.units[before];
    expect(Math.hypot(born.pos.x - spot.x, born.pos.y - spot.y)).toBeLessThan(60);
  });

  it('5.197.2 기지가 습격받는 동안 새 병력은 앞쪽 둥지가 아니라 기지에서 태어난다', () => {
    const { s, ctx, at } = setup();
    const home = { x: at.x - 420, y: at.y };
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x + 60, y: at.y });
    expect(liveNests(s)).toHaveLength(1);
    for (let i = 0; i < 2; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: home.x + 80, y: home.y + i * 20 });
    expect(homeRaided(s, home)).toBe(false);
    expect(tryDropProduced(s, 'arc_hornbug', 'player', home)).toBe(true); // 둘까지는 평소대로 둥지에서
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: home.x + 80, y: home.y + 60 });
    expect(homeRaided(s, home)).toBe(true);
    expect(tryDropProduced(s, 'arc_hornbug', 'player', home)).toBe(false); // false = 기지에서 나온다
  });

  it('운반수가 쓰러지면 새끼 산란충 4마리가 쏟아진다', () => {
    const { s, ctx, at } = setup();
    const c = spawnUnit(s, 'arc_carrier', 'player', 'player', { x: at.x, y: at.y + 100 })!;
    damageUnit(s, ctx, c, 99999, null, 99);
    expect(s.units.filter((x) => x.defId === 'arc_spawnling' && x.hp > 0)).toHaveLength(4);
  });

  it('AI 규칙도 충전이 차면 둥지를 심는다', () => {
    const { s, ctx } = setup();
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(mstate(s).nests).toHaveLength(1);
  });
});
