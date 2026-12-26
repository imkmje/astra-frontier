/** 5.133 외전 「별 줍는 밤」: 별똥별 · 별 조각 · 조각을 싣고 달아나는 수송차 */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { killUnit } from '../src/engine/combat';
import { pendingStrikes } from '../src/engine/dodge';
import { haulPlan } from '../src/engine/haulAI';
import { objectiveStatus } from '../src/engine/objectives';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { THIEF_LOAD } from '../src/engine/starfall';

const mission = missionById.get('starGather')!;
function battle(seed = 1) {
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'helia', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, seed,
  });
  step(s, ctx);
  return { s, ctx };
}
const run = (b: ReturnType<typeof battle>, sec: number) => { for (let i = 0; i < sec * 30; i++) step(b.s, b.ctx); };
const base = mission.map.points.find((p) => p.kind === 'playerBase')!;

describe('별 줍는 밤 (5.133)', () => {
  it('별은 예고 원을 먼저 띄우고, 떨어진 자리에 조각을 남긴다', () => {
    const b = battle(), f = mission.starfall!;
    run(b, f.start + 0.5);
    expect(pendingStrikes(b.s).length).toBe(1);
    expect(b.s.crates ?? []).toEqual([]);
    run(b, f.warn + 0.2);
    expect(b.s.crates!.length).toBeGreaterThan(0);
    run(b, 2);
    expect(b.s.falling!.length).toBe(0);
  });

  it('별은 기지에서 떨어진 곳, 바위가 없는 곳에만 떨어진다', () => {
    for (const seed of [1, 2, 3]) {
      const b = battle(seed), seen = new Set<object>();
      for (let i = 0; i < 30 * 120; i++) { step(b.s, b.ctx); for (const k of b.s.falling ?? []) seen.add(k.pos); }
      expect(seen.size).toBeGreaterThan(15);
      for (const p of seen as Set<{ x: number; y: number }>) expect(Math.hypot(p.x - base.pos.x, p.y - base.pos.y)).toBeGreaterThan(400);
    }
  });

  it('같은 씨앗이면 같은 자리에 떨어진다', () => {
    const at = () => { const b = battle(7); run(b, 15); return b.s.falling!.map((k) => k.pos); };
    expect(at()).toEqual(at());
  });

  it('별은 적도 다치게 한다', () => {
    const b = battle();
    run(b, mission.starfall!.start + 0.2);
    const k = b.s.falling![0];
    const foe = spawnUnit(b.s, 'en_crusher', 'enemy', 'enemyAI', { ...k.pos }, { type: 'idle' })!;
    const hp = foe.hp;
    run(b, mission.starfall!.warn + 0.3);
    expect(foe.hp).toBeLessThan(hp);
  });

  it('수송차는 조각을 싣고 달아나고, 부수면 도로 쏟아진다', () => {
    const b = battle(), { s, ctx } = b;
    const at = { x: 1900, y: 720 };
    s.crates = [{ id: 1, pos: { ...at }, amount: 60, until: 99 }, { id: 2, pos: { x: at.x + 60, y: at.y }, amount: 60, until: 99 }];
    const car = spawnUnit(s, 'en_raider', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, { type: 'idle' })!;
    for (let i = 0; i < 30 * 6 && (car.carry ?? 0) < THIEF_LOAD; i++) step(s, ctx);
    expect(car.carry).toBe(120);
    expect(s.crates!.length).toBe(0);
    expect(haulPlan(s, ctx, s.units.filter((u) => u.controller === 'player'))!.spot).toEqual(car.pos);
    step(s, ctx);
    expect(car.order.type === 'move' && car.order.pos.x).toBeGreaterThan(at.x + 300);
    killUnit(s, ctx, car);
    expect(s.crates!.reduce((t, c) => t + c.amount, 0)).toBe(120);
  });

  it('조각을 실은 수송차가 전장을 빠져나가면 그만큼 잃는다', () => {
    const { s, ctx } = battle();
    const car = spawnUnit(s, 'en_raider', 'enemy', 'enemyAI', { x: 2420, y: 720 }, { type: 'idle' })!;
    car.carry = 120;
    const kills = s.kills;
    step(s, ctx); step(s, ctx);
    expect(s.haulLost).toBe(120);
    expect(s.units.includes(car)).toBe(false);
    expect(s.kills).toBe(kills);
  });

  it('목표 안내에는 「별 조각」이라고 적힌다', () => {
    const { s, ctx } = battle();
    expect(objectiveStatus(s, ctx, mission.objectives[0]).detail).toContain('챙긴 별 조각 0/5600');
  });

  it('목표량은 떨어지는 조각보다 넉넉히 적고, 무전은 시간 순서다', () => {
    const f = mission.starfall!, n = Math.floor((mission.timeLimit! - f.start) / f.interval);
    const goal = mission.objectives[0];
    expect(goal.type === 'haul' && goal.amount).toBeLessThan((n * f.count * f.amount + f.big!.at.length * f.big!.amount) * 0.8);
    const at = mission.radioScript!.map((r) => (r.trigger.type === 'time' ? r.trigger.at : 0));
    expect(at).toEqual([...at].sort((a, c) => a - c));
    expect(Math.max(...at)).toBeLessThan(mission.timeLimit!);
  });
});
