/** 3.3.0 길찾기: 바위를 돌아가는 길 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { blockedAt, clearLine, findPath, navOf } from '../src/engine/nav';
import type { MissionDef, Vec2 } from '../src/engine/types';

/** 'ㄷ'자 바위 (입구가 왼쪽): 안쪽에서 오른쪽으로 곧장 가면 벽에 막힌다 */
const CUP: Vec2[][] = [
  [{ x: 900, y: 400 }, { x: 1300, y: 400 }, { x: 1300, y: 460 }, { x: 900, y: 460 }],   // 위 벽
  [{ x: 1240, y: 460 }, { x: 1300, y: 460 }, { x: 1300, y: 940 }, { x: 1240, y: 940 }], // 오른 벽
  [{ x: 900, y: 940 }, { x: 1300, y: 940 }, { x: 1300, y: 1000 }, { x: 900, y: 1000 }], // 아래 벽
];

function cupMission(): MissionDef {
  const m = missions.find((x) => x.mode !== 'endless')!;
  return { ...m, waves: [], map: { ...m.map, terrain: { ...m.map.terrain, blockers: CUP } } };
}

describe('3.3.0 길찾기', () => {
  it('찾은 길은 막힌 칸을 지나지 않고, 꺾이는 점끼리는 서로 보인다', () => {
    const nav = navOf(cupMission())!;
    const a = { x: 1100, y: 700 }, b = { x: 1500, y: 700 };
    expect(clearLine(nav, a, b)).toBe(false);
    const pts = findPath(nav, a, b)!;
    expect(pts).not.toBeNull();
    expect(pts[pts.length - 1]).toEqual(b);
    let prev = a;
    for (const p of pts) {
      expect(blockedAt(nav, p)).toBe(false);
      expect(clearLine(nav, prev, p, prev === a ? 22 : 4)).toBe(true);
      prev = p;
    }
    expect(pts.length).toBeGreaterThanOrEqual(2); // 입구로 나갔다가 돌아 들어가야 한다
  });

  it("'ㄷ'자 바위 안의 유닛이 바위 너머로 빠져나간다", () => {
    const mission = cupMission();
    const { state, ctx } = createBattle({
      mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
      commanderLevel: 1, allyLevel: 1, difficulty: 'normal',
    });
    state.units = state.units.filter((u) => u.side !== 'player' || u.controller === 'defense');
    const def = commanders[0].units[0];
    const u = spawnUnit(state, def.id, 'player', 'player', { x: 1100, y: 700 })!;
    const goal = { x: 1500, y: 700 };
    commandMove(state, [u.uid], goal, false);
    for (let i = 0; i < 30 * 60 && u.order.type !== 'idle'; i++) step(state, ctx);
    expect(Math.hypot(u.pos.x - goal.x, u.pos.y - goal.y)).toBeLessThan(40);
  });

  it('바위가 없는 지도는 길찾기를 하지 않는다', () => {
    const m = missions[0];
    expect(navOf({ ...m, map: { ...m.map, terrain: { ...m.map.terrain, blockers: [] } } })).toBeNull();
  });
});
