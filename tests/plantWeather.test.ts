import { describe, expect, it } from 'vitest';
import { COLD_MAX, PlantCold, coldSpots, plantU } from '../src/render3d/field/plantWeather';
import type { ActiveEffectState, BattleState } from '../src/engine/types';

const zone = (id: number, skill: string, over: Partial<ActiveEffectState> = {}): ActiveEffectState => ({
  id, effect: { kind: 'zone', radius: 400, duration: 10, tickInterval: 0.5, damagePerTick: 1 }, side: 'player',
  pos: { x: 500 + id * 100, y: 300 }, dir: 0, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false, sourceSkillId: skill, ...over,
} as ActiveEffectState);
const state = (effects: ActiveEffectState[], time = 5) => ({ time, effects, mechanic: {}, units: [], loadout: { mainCommanderId: 'none' } } as unknown as BattleState);

describe('5.96 어는 풀', () => {
  it('얼음 지대만 풀을 얼린다 (불·포자 지대는 아니다)', () => {
    const c = coldSpots(state([zone(1, 'ult_borea'), zone(2, 'ult_selin')]), 0.1);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ x: 60, z: 30, r: 40 });
  });
  it('금세 얼고, 걷힌 뒤에는 천천히 녹아 사라진다', () => {
    const p = new PlantCold(), on = state([zone(1, 'ult_borea')]), off = state([]);
    for (let i = 0; i < 20; i++) p.update(on, 0.1, 0.05);
    expect(plantU.coldAt.value[0].w).toBeCloseTo(0.9, 1);
    for (let i = 0; i < 20; i++) p.update(off, 0.1, 0.05);
    expect(plantU.coldN.value).toBe(1); expect(plantU.coldAt.value[0].w).toBeGreaterThan(0.5);
    for (let i = 0; i < 100; i++) p.update(off, 0.1, 0.05);
    expect(plantU.coldN.value).toBe(0); expect(p.live.size).toBe(0);
  });
  it('추운 자리가 아무리 많아도 정한 수까지만 셰이더로 보낸다', () => {
    const p = new PlantCold();
    p.update(state(Array.from({ length: 12 }, (_, i) => zone(i, 'ult_borea'))), 0.1, 0.1);
    expect(plantU.coldN.value).toBe(COLD_MAX);
    p.dispose(); expect(plantU.coldN.value).toBe(0);
  });
});
