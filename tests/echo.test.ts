/* 3.35: 에코 · 망령 일으키기 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { raisedUnits } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'echo', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const kill = (s: ReturnType<typeof setup>['s'], ctx: ReturnType<typeof setup>['ctx'], x: number, y: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, e, 99999, null, 99);
  return e;
};

describe('에코 (3.35)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'echo')!;
    expect(c.origin).toBe('잔향');
    expect(c.mechanic?.type).toBe('raiseDead');
    expect(c.units).toHaveLength(4);
  });

  it('3.36.2 패시브: 내 병력 곁에서 쓰러진 적은 잠시 뒤 저절로 내 편으로 일어선다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ech_mourner', 'player', 'player', { ...at }, { type: 'idle' });
    for (let k = 0; k < 3; k++) kill(s, ctx, at.x + 60, at.y + k * 20);
    expect(s.mechanic.remnants).toHaveLength(3);
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    const raised = raisedUnits(s, 'player');
    expect(raised).toHaveLength(3);
    expect(raised.every((u) => u.echo && u.controller === 'player' && u.side === 'player')).toBe(true);
    for (let i = 0; i < 30 * 22; i++) step(s, ctx);
    expect(raisedUnits(s, 'player')).toHaveLength(0);
  });

  it('내 병력이 멀리 있으면 넋이 남지 않는다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ech_mourner', 'player', 'player', { ...at }, { type: 'idle' });
    kill(s, ctx, at.x + 1200, at.y);
    expect(s.mechanic.remnants ?? []).toHaveLength(0);
  });

  it('동시에 서 있는 망령은 최대치를 넘지 않는다', () => {
    const { s, ctx, at } = setup();
    const m = commanders.find((x) => x.id === 'echo')!.mechanic as { maxUnits: number };
    spawnUnit(s, 'ech_mourner', 'player', 'player', { ...at }, { type: 'idle' });
    for (let k = 0; k < m.maxUnits + 3; k++) kill(s, ctx, at.x + 60, at.y + k * 12);
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    expect(raisedUnits(s, 'player')).toHaveLength(m.maxUnits);
  });

  it('AI 는 따로 쓰지 않는다 (패시브)', () => {
    const { s, ctx } = setup();
    expect(planMechanic(s, ctx, 'player')).toBe(false);
  });
});
