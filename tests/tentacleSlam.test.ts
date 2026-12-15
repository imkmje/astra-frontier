/** 5.9 심연 촉수 내리치기: 피해는 땅에 닿는 순간 · 여러 방향으로 · 충격 연출 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { refreshUnitStats } from '../src/engine/stats';
import type { UnitState } from '../src/engine/types';

function setup() {
  const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: 'ursha', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' } });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx };
}
const dummy = (s: ReturnType<typeof setup>['s'], x: number, y: number): UnitState => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get('en_infantry')!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [{ stat: 'maxHp', op: 'add', value: 1e5 - base.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }] });
  refreshUnitStats(e, unitById.get('en_infantry')!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};

describe('5.9 심연 촉수 내리치기', () => {
  it('촉수의 휩쓸기는 늦게 닿는 내리치기다', () => {
    const c = unitById.get('urs_tentacle')!.projectile.cleave!;
    expect(c.delay).toBeGreaterThan(0.15);
    expect(c.delay).toBeLessThan(0.35);
    expect(c.slam).toBe(true);
  });

  it('휘두르기 시작에는 피해가 없고, 땅에 닿을 때 들어간다', () => {
    const { s, ctx } = setup();
    const t = spawnUnit(s, 'urs_tentacle', 'player', 'player', { x: 600, y: 600 })!;
    const e = dummy(s, 680, 600);
    let started = -1;
    for (let i = 0; i < 200 && started < 0; i++) { step(s, ctx); if (t.pendingCleave) started = s.time; }
    expect(started).toBeGreaterThan(0);
    expect(e.hp).toBe(e.stats.maxHp);
    const delay = unitById.get('urs_tentacle')!.projectile.cleave!.delay!;
    while (s.time < started + delay + 0.1) step(s, ctx);
    expect(t.pendingCleave).toBeUndefined();
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    // 충격 연출: 고리·흙더미가 생기고 화면이 흔들린다
    expect(s.particles.some((p) => p.kind === 'ring')).toBe(true);
    expect(s.particles.some((p) => p.kind === 'debris')).toBe(true);
  });

  it('양쪽에 적이 있으면 번갈아 다른 쪽을 내리친다', () => {
    const { s, ctx } = setup();
    const t = spawnUnit(s, 'urs_tentacle', 'player', 'player', { x: 600, y: 600 })!;
    const a = dummy(s, 690, 600), b = dummy(s, 510, 600);
    const dirs: number[] = [];
    let last: number | undefined;
    for (let i = 0; i < 60 * 8 && dirs.length < 4; i++) {
      step(s, ctx);
      const d = t.pendingCleave?.dir;
      if (d !== undefined && d !== last) { dirs.push(Math.cos(d)); last = d; }
    }
    expect(dirs.length).toBe(4);
    for (let i = 1; i < dirs.length; i++) expect(Math.sign(dirs[i])).not.toBe(Math.sign(dirs[i - 1]));
    expect(a.hp).toBeLessThan(a.stats.maxHp);
    expect(b.hp).toBeLessThan(b.stats.maxHp);
  });
});
