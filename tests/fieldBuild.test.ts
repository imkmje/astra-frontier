/* 5.6: 모르간 고유 장치 「야전 축조」 — 공병이 걸어가 비계를 짓고, 다 지으면 영구 포대 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { buildSeconds, fieldBatteries, fieldSite } from '../src/engine/field';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'morgan', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.auto.mechanic = false;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('야전 축조 (5.6)', () => {
  it('모르간의 고유 장치다', () => {
    expect(mechanicOf(setup().s)?.type).toBe('fieldBuild');
  });

  it('공병이 없으면 세울 수 없다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mrg_sentry', 'player', 'player', { ...at }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, { x: at.x + 100, y: at.y })).toBe(false);
  });

  it('공병이 걸어가 짓고, 다 지으면 포대가 남는다. 짓는 동안은 충전되지 않는다', () => {
    const { s, ctx, at } = setup();
    const eng = spawnUnit(s, 'mrg_engineer', 'player', 'player', { ...at }, { type: 'idle' })!;
    s.mechanic.charge = 1;
    const spot = { x: at.x + 250, y: at.y + 40 };
    expect(useMechanicAt(s, ctx, spot).ok).toBe(true);
    expect(fieldSite(s)).not.toBeNull();
    run(s, ctx, 3);
    expect(Math.hypot(eng.pos.x - spot.x, eng.pos.y - spot.y)).toBeLessThan(90); // 걸어갔다
    expect(s.mechanic.charge).toBe(0);
    run(s, ctx, 14);
    expect(fieldSite(s)).toBeNull();
    const guns = fieldBatteries(s);
    expect(guns.length).toBe(1);
    expect(guns[0].defId).toBe('mrg_battery');
    expect(Math.hypot(guns[0].pos.x - spot.x, guns[0].pos.y - spot.y)).toBeLessThan(5);
    expect(s.mechanic.charge).toBeGreaterThan(0); // 다 지은 뒤 다시 찬다
  });

  it('공병이 많을수록 빨리 짓는다 (1기 12초, 3기 약 5초)', () => {
    const m = mechanicOf(setup().s)!;
    if (m.type !== 'fieldBuild') throw new Error('type');
    expect(buildSeconds(m, 1)).toBeCloseTo(12, 5);
    expect(buildSeconds(m, 3)).toBeGreaterThan(4.5);
    expect(buildSeconds(m, 3)).toBeLessThan(5.5);
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) spawnUnit(s, 'mrg_engineer', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x + 120, y: at.y });
    run(s, ctx, 9);
    expect(fieldBatteries(s).length).toBe(1);
  });

  it('포대는 2개까지: 셋째를 지으면 가장 오래된 것이 해체된다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) spawnUnit(s, 'mrg_engineer', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    const built: number[] = [];
    for (let k = 0; k < 3; k++) {
      s.mechanic.charge = 1;
      expect(useMechanicAt(s, ctx, { x: at.x + 100 + k * 90, y: at.y - 60 }).ok).toBe(true);
      run(s, ctx, 10);
      built.push(fieldBatteries(s).at(-1)!.uid);
    }
    run(s, ctx, 0.2);
    const now = fieldBatteries(s).map((u) => u.uid);
    expect(now.length).toBe(2);
    expect(now).not.toContain(built[0]);
  });

  it('비계가 부서지면 짓던 것은 사라진다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mrg_engineer', 'player', 'player', { ...at }, { type: 'idle' });
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, { x: at.x + 300, y: at.y });
    fieldSite(s)!.frame.hp = 0;
    run(s, ctx, 0.5);
    expect(fieldSite(s)).toBeNull();
    expect(fieldBatteries(s).length).toBe(0);
  });
});
