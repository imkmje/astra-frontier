import { describe, expect, it } from 'vitest';
import { CORE_POS, CORE_RADIUS, FOUNTAIN_R, HAVEN_POS, MAP_IDS, ARENA_MISSION, enterMap, laneY } from '../src/arena/map';
import { RECALL, REST_HOME, atFountain, bodyOf, canShop, hurt, recall, resting, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { blockedAt, findPath, navOf } from '../src/engine/nav';
import type { Vec2 } from '../src/engine/types';

/** 되살아나고 회복하고 사는 자리(쉼터)는 본진 건물과 떨어져 있다. 본진에서 싸우는 영웅이 맞는 족족 되차면 본진을 밀 수 없다 (1.3.4) */
const run = (a: ArenaState, sec: number, at?: [ReturnType<typeof bodyOf>, Vec2]) => { const end = a.b.time + sec; while (a.b.time < end - 1e-6) { if (at?.[0]) at[0].pos = { ...at[1] }; stepArena(a); } };

describe('쉼터', () => {
  it.each(MAP_IDS)('%s: 본진과 겹치지 않고, 바위 없이 길로 이어진다', (id) => {
    enterMap(id); const nav = navOf(ARENA_MISSION)!;
    for (const s of ['player', 'enemy'] as const) {
      const c = HAVEN_POS[s], k = CORE_POS[s], far = s === 'player' ? 670 : 3230;
      expect(Math.hypot(c.x - k.x, c.y - k.y)).toBeGreaterThan(FOUNTAIN_R + CORE_RADIUS + 90);
      for (let i = 0; i < 8; i++) expect(blockedAt(nav, { x: c.x + Math.cos(i * 0.785) * 100, y: c.y + Math.sin(i * 0.785) * 100 })).toBe(false);
      expect(findPath(nav, c, { x: far, y: laneY(0, far) })).toBeTruthy();
    }
    enterMap('horizon');
  });
  it.each([0, 3])('영웅 %i: 쉼터에서 나오고, 본진 곁에서는 차지도 사지도 못한다', (id) => {
    const a = createArena({ hero: 'volkova', seed: 3, auto: false }), h = a.heroes[id], u = bodyOf(a, h)!, max = u.stats.maxHp, core = CORE_POS[h.side];
    expect(atFountain(a, h)).toBe(true); expect(canShop(a, h)).toBe(true);
    u.hp = max * 0.3; run(a, 5, [u, { x: core.x, y: core.y + 90 }]); expect(canShop(a, h)).toBe(false); expect(u.hp).toBeLessThan(max * 0.4);
  });
  it('귀환하면 쉼터에 선다', () => {
    const a = createArena({ hero: 'volkova', seed: 3, auto: false }), h = a.heroes[0], u = bodyOf(a, h)!; u.pos = { x: 700, y: 420 };
    expect(recall(a, h)).toBe(true); run(a, RECALL + 0.2); expect(atFountain(a, h)).toBe(true);
  });
  it.each([0, 3])('영웅 %i: 맞는 동안에는 쉼터에서도 거의 차지 않고, 잠시 안 싸우면 다시 빨리 찬다', (id) => {
    const a = createArena({ hero: 'volkova', seed: 3, auto: false, teams: { player: ['volkova', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } }); run(a, 1);
    const h = a.heroes[id], foe = a.heroes[id ? 0 : 3], u = bodyOf(a, h)!, max = u.stats.maxHp, at = { ...HAVEN_POS[h.side] };
    u.pos = { ...at }; u.hp = max * 0.3; hurt(a, u, 20, { hero: foe.id, uid: foe.uid }); const low = u.hp;
    expect(resting(a, h)).toBe(false); run(a, REST_HOME.calm - 0.3, [u, at]); expect(u.hp - low).toBeLessThan(max * 0.03);
    run(a, 2.5, [u, at]); expect(resting(a, h)).toBe(true); expect(u.hp).toBeGreaterThan(max * 0.5);
  });
  it('남의 쉼터에 서 있으면 빠르게 다친다', () => {
    const a = createArena({ hero: 'volkova', seed: 3, auto: false }); run(a, 1); const u = bodyOf(a, a.heroes[0])!, was = u.hp;
    run(a, 2, [u, { ...HAVEN_POS.enemy }]); expect(u.hp).toBeLessThan(was * 0.75);
  });
});
