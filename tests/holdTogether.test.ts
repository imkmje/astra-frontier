import { describe, expect, it } from 'vitest';
import { createBattle } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { commandGoal, goalMarch } from '../src/engine/goalMarch';
import { escapeSpot } from '../src/engine/interceptAI';
import { missions } from '../src/data/registry';

const make = (id: string) => {
  const m = missions.find((x) => x.id === id)!;
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  const pack = (n: number, at: { x: number; y: number }) => Array.from({ length: n }, (_, i) => spawnUnit(s, 'bor_rifle', 'player', 'player', { x: at.x + (i % 5) * 12, y: at.y + Math.floor(i / 5) * 12 })!);
  return { m, s, ctx, pack };
};

describe('5.180 자리를 비우지 않는다', () => {
  it('「우리는 문이다」: [병력 보내기]가 붙든 자리를 지키는 병력은 남긴다', () => {
    const { m, s, ctx, pack } = make('weAreGate');
    const sw = m.map.points.find((p) => p.id === 'gripSW')!;
    s.units = s.units.filter((u) => u.side !== 'player');
    for (const o of m.objectives.slice(0, 2)) s.objectiveCompletedAt[o.id] = s.time;
    s.objectiveIndex = 2;
    s.points.gripSW.owner = 'player';
    s.fw = { ...(s.fw ?? { open: {}, closing: {}, next: {}, winds: [], beamAt: 0 }), hold: 50, held: 1, need: 2 };
    pack(20, sw.pos);
    const go = goalMarch(s, ctx)!;
    expect(go.units.length).toBe(16);
    expect(commandGoal(s, ctx)).toBe(16);
    expect(s.units.filter((u) => u.controller === 'player' && u.order.type === 'idle').length).toBe(4);
  });
  it('전우 지휘관은 적이 몰린 철수 지점 앞에서 모이고, 시간이 모자라면 바로 간다', () => {
    const { m, s, ctx, pack } = make('otelsChoice');
    const ob = m.objectives.find((o) => o.type === 'escape')!, zone = (ob as { zone: { pos: { x: number; y: number } } }).zone.pos;
    s.units = [];
    const few = pack(4, { x: 1200, y: 900 });
    expect(escapeSpot(s, ctx, zone, 170, few)).toEqual(zone);
    for (let i = 0; i < 14; i++) spawnUnit(s, 'un_rifle', 'enemy', 'enemyAI', { x: zone.x + i * 8, y: zone.y }, { type: 'idle' });
    const rally = escapeSpot(s, ctx, zone, 170, few);
    expect(Math.hypot(rally.x - zone.x, rally.y - zone.y)).toBeGreaterThan(500);
    expect(escapeSpot(s, ctx, zone, 40, few)).toEqual(zone);
    expect(escapeSpot(s, ctx, zone, 170, [...few, ...pack(20, rally)])).toEqual(zone);
  });
});
