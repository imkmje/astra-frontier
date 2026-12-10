/* 3.37: 고유 장치 '놓을 수 있는 곳' 표시 */
import { describe, it, expect } from 'vitest';
import { createBattle } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicPlaceZones, mechanicTargetValid } from '../src/engine/mechanics';
import { missions, commanders } from '../src/data/registry';

function setup(id: string) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: id } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = [];
  return { s, ctx, mission };
}

describe('고유 장치 놓을 수 있는 곳 (3.37)', () => {
  it('거리 제한 장치는 아군 둘레 maxDistance 원을 돌려주고, 그 원 안이 곧 놓을 수 있는 곳이다', () => {
    const { s, ctx, mission } = setup('helia');
    const m = commanders.find((c) => c.id === 'helia')!.mechanic as { maxDistance: number };
    const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
    const at = { x: base.pos.x + 900, y: base.pos.y };
    spawnUnit(s, commanders.find((c) => c.id === 'helia')!.units[0].id, 'player', 'player', at);
    s.mechanic.charge = 1;
    const zones = mechanicPlaceZones(s, ctx)!;
    expect(zones.length).toBeGreaterThan(0);
    expect(zones.every((z) => z.r === m.maxDistance)).toBe(true);
    expect(mechanicTargetValid(s, ctx, { x: at.x + m.maxDistance - 10, y: at.y })).toBe(true);
  });
  it('구역 안 대상을 고르는 장치(되감기)는 거리 제한 표시가 없다', () => {
    const { s, ctx } = setup('orr');
    expect(mechanicPlaceZones(s, ctx)).toBeNull();
  });
});
