import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { interceptSpot, stillSpot } from '../src/engine/interceptAI';
import { goalMarch } from '../src/engine/goalMarch';
import { missions } from '../src/data/registry';

const m = missions.find((x) => x.id === 'beyondGate')!;
const altar = m.map.points.find((p) => p.id === 'altar')!, base = m.map.points.find((p) => p.kind === 'playerBase')!;
const make = () => {
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
  for (const o of m.objectives.slice(0, -1)) s.objectiveCompletedAt[o.id] = s.time;
  s.objectiveIndex = m.objectives.length - 1;
  s.points.altar.owner = 'enemy';
  const b = spawnUnit(s, 'en_agwi', 'enemy', 'enemyAI', { ...altar.pos }, { type: 'advance', pointId: 'altar' }, 'g10')!;
  b.stats.attackDamage = 0;
  return { s, ctx, b };
};
const run = (s: ReturnType<typeof make>['s'], ctx: ReturnType<typeof make>['ctx'], sec: number) => { for (let i = 0; i < sec * 30 && s.outcome === 'running'; i++) step(s, ctx); };

describe('5.178 한자리에 머무는 보스', () => {
  it('아귀는 제단을 차지해도 우리 기지로 오지 않고, 내민 손도 곁을 지킨다', () => {
    const { s, ctx, b } = make();
    s.units = s.units.filter((u) => u === b);
    run(s, ctx, 60);
    const hands = s.units.filter((u) => u.parentUid === b.uid);
    expect(hands.length).toBeGreaterThan(0);
    for (const u of [b, ...hands]) expect(Math.hypot(u.pos.x - altar.pos.x, u.pos.y - altar.pos.y)).toBeLessThan(260);
  });
  it('전우 지휘관과 [병력 보내기]가 아귀를 찾아간다', () => {
    const { s, ctx, b } = make();
    expect(interceptSpot(s, ctx, base.pos)).toEqual({ pos: b.pos, kind: 'still' });
    const go = goalMarch(s, ctx)!;
    expect(go.spot.pos).toEqual(b.pos);
    expect(go.units.length).toBeGreaterThan(0);
  });
  it('전우 지휘관은 힘이 모자라면 앞에서 모이고, 넉넉하면 들어간다', () => {
    const { s, ctx, b } = make();
    const army = (n: number, x: number) => Array.from({ length: n }, () => spawnUnit(s, 'bor_rifle', 'player', 'player', { x, y: 900 })!).filter(Boolean);

    const rally = stillSpot(s, ctx, b.pos, army(5, base.pos.x));
    const far = Math.hypot(rally.x - b.pos.x, rally.y - b.pos.y);
    expect(far).toBeGreaterThan(b.stats.attackRange + 200);
    expect(stillSpot(s, ctx, b.pos, army(40, rally.x))).toEqual(b.pos);
  });
  it('나온 지 3분이 지나면 체력이 저절로 줄지만 그것만으로 쓰러지지는 않는다', () => {
    const { s, ctx, b } = make();
    s.units = s.units.filter((u) => u === b);
    b.spawnedAt = s.time - 170;
    run(s, ctx, 5); expect(b.hp).toBe(b.stats.maxHp);
    run(s, ctx, 25); expect(b.hp).toBeLessThan(b.stats.maxHp * 0.98);
    expect(s.radio.filter((r) => r.text.includes('봉인석이 아귀를')).length).toBe(1);
    b.hp = 3; run(s, ctx, 5); expect(b.hp).toBe(1);
  });
});
