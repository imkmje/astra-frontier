import { describe, expect, it } from 'vitest';
import { missions, commanders } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { BASE_GUARD, guardSpot } from '../src/engine/baseGuard';
import { spawnUnit } from '../src/engine/spawn';

/** 5.123 기지 엄호: 아스테르·아이언클레드의 본기지는 곁에 온 적에게 저절로 포탄을 떨어뜨린다 */
const mission = missions.find((m) => m.id === 'cradleWake')!;
const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
const run = (cmd: string, dx: number, bare = false) => {
  const { state: s, ctx } = createBattle({ mission: bare ? { ...mission, map: { ...mission.map, points: mission.map.points.map((p) => (p === base ? { ...p, bare: true } : p)) } } : mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
  s.units = [];
  spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', { x: base.pos.x + dx, y: base.pos.y }, { type: 'attackMove', pos: { ...base.pos } });
  let shells = 0;
  for (let t = 0; t < 3; t += 0.05) { const n = s.baseGuardNext; step(s, ctx, 0.05); if (s.baseGuardNext !== n) shells++; }
  return { s, shells };
};

describe('기지 엄호', () => {
  it('본기지 곁의 적에게만 포탄이 떨어진다', () => {
    for (const id of Object.keys(BASE_GUARD)) {
      expect(run(id, 200).shells).toBeGreaterThan(0);
      expect(run(id, 900).shells).toBe(0);
    }
    expect(run('volkova', 200).shells).toBe(0);
    expect(run('aster', 200, true).shells).toBe(0); // 외전 아레나의 본진
  });
  it('적이 가장 많이 모인 곳을 고른다', () => {
    const { s } = run('volkova', 900);
    s.units = [];
    for (const [x, y] of [[100, 0], [-200, 0], [-210, 10], [-195, 15]])
      spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', { x: base.pos.x + x, y: base.pos.y + y }, { type: 'attackMove', pos: { ...base.pos } });
    expect(guardSpot(s, base.pos, BASE_GUARD.aster)!.x).toBeLessThan(base.pos.x);
  });
  it('설명의 숫자가 실제 값과 같다', () => {
    for (const [id, g] of Object.entries(BASE_GUARD)) {
      const d = commanders.find((c) => c.id === id)!.mechanic!.description;
      expect(d).toContain(`본기지 주변(${g.reach})`);
      expect(d).toContain(`${g.every}초마다 포탄 한 발(반경 ${g.radius}, 피해 ${g.damage})`);
    }
  });
});
