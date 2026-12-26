import { afterEach, describe, expect, it } from 'vitest';
import { pickRoad, troubled } from '../src/arena/ai';
import { MAP_W, enterMap, laneY } from '../src/arena/map';
import { bodyOf, hurt, look, type ArenaState } from '../src/arena/rules';
import { SENTRY, plantSentry } from '../src/arena/outpost';
import { createArena, stepArena } from '../src/arena/sim';

const field = () => { const a = createArena({ hero: 'grit', seed: 3, map: 'stellar', teams: { player: ['grit', 'orr', 'igna'], enemy: ['teres', 'vespa', 'morgan'] } } as never) as ArenaState; enterMap('stellar'); stepArena(a); a.nextWave = 1e9; return a; };
const put = (a: ArenaState, i: number, x: number, road: number) => { const u = bodyOf(a, a.heroes[i])!; u.pos = { x, y: laneY(road, x) }; return u; };
afterEach(() => enterMap('horizon'));
describe('밀리는 사람을 돕는다', () => {
  it('사람 곁에 적이 둘이면 동료가 그 길을 고르고 다가간다. 혼자가 아니거나 적이 하나면 부르지 않는다', () => {
    const a = field(), X = 1500, me = put(a, 0, X, 0); put(a, 1, X - 800, 1); put(a, 2, X - 1500, 1); put(a, 3, X + 200, 0); put(a, 4, MAP_W - 300, 1); put(a, 5, MAP_W - 300, 1); look(a);
    expect(troubled(a, a.heroes[1])).toBeNull(); put(a, 4, X + 220, 0); look(a); expect(troubled(a, a.heroes[1])?.h.id).toBe(0); expect(pickRoad(a, a.heroes[1])).toBe(0);
    expect(troubled(a, a.heroes[4])).toBeNull(); // 적에게는 사람이 없다
    put(a, 4, MAP_W - 300, 1); look(a); me.hp = me.stats.maxHp * 0.4; expect(troubled(a, a.heroes[1])).not.toBeNull(); put(a, 2, X - 60, 0); expect(troubled(a, a.heroes[1])).toBeNull();
  });
});
describe('자동 포탑', () => {
  it('영웅에게는 덜 아프다', () => {
    const a = field(), m = a.heroes[5], me = put(a, 0, 1500, 0), pal = m, s = plantSentry(a, pal, { x: 1600, y: me.pos.y }, 50, 18, false), from = { hero: m.id, uid: s.uid, basic: true as const };
    const by = hurt(a, me, 50, from); me.hp = me.stats.maxHp; const raw = hurt(a, me, 50, { hero: m.id, uid: bodyOf(a, m)!.uid, basic: true }); expect(by / raw).toBeCloseTo(SENTRY.hero, 2);
  });
});
