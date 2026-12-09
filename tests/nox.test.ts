/* 3.34: 녹스 · 일식, 은신 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeEclipse, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { findNearestEnemy } from '../src/engine/combat';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'nox', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('녹스 (3.34)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'nox')!;
    expect(c.origin).toBe('항성');
    expect(c.mechanic?.type).toBe('eclipse');
    expect(c.units).toHaveLength(4);
  });

  it('일식 속 적은 사거리가 줄고, 내 병력은 가까이 와야 보인다. 끝나면 풀린다', () => {
    const { s, ctx, at } = setup();
    const w = spawnUnit(s, 'nox_wall', 'player', 'player', { ...at }, { type: 'idle' })!;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' })!;
    const range = e.stats.attackRange;
    e.hp = e.stats.maxHp = 1e6;
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(e.stats.attackRange).toBeLessThan(range * 0.7);
    expect(findNearestEnemy(s, e, 400)?.uid).not.toBe(w.uid);
    e.pos = { x: at.x + 50, y: at.y };
    expect(findNearestEnemy(s, e, 400)?.uid).toBe(w.uid);
    e.pos = { x: at.x + 150, y: at.y };
    s.units = s.units.filter((u) => u.uid !== w.uid); // 벽이 적을 쓰러뜨리지 않게 치운다
    expect(s.mechanic.charge).toBe(0);
    run(s, ctx, 3);
    expect(s.mechanic.charge).toBe(0); // 일식 중에는 충전하지 않는다
    run(s, ctx, 12);
    expect(activeEclipse(s)).toBeNull();
    expect(e.stats.attackRange).toBeCloseTo(range, 3);
    const w2 = spawnUnit(s, 'nox_wall', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(findNearestEnemy(s, e, 400)?.uid).toBe(w2.uid);
  });

  it('그림자 구슬은 늘 숨어 있다 (120 안에서만 보인다)', () => {
    const { s, at } = setup();
    const o = spawnUnit(s, 'nox_orb', 'player', 'player', { ...at }, { type: 'idle' })!;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, { type: 'idle' })!;
    expect(findNearestEnemy(s, e, 400)).toBeNull();
    e.pos = { x: at.x + 100, y: at.y };
    expect(findNearestEnemy(s, e, 400)?.uid).toBe(o.uid);
  });

  it('AI 규칙: 싸우는 병력이 모이면 일식을 드리운다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 4; k++) spawnUnit(s, 'nox_wall', 'player', 'player', { x: at.x, y: at.y + k * 25 }, { type: 'idle' });
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(activeEclipse(s)).not.toBeNull();
  });
});
