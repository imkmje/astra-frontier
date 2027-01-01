import { afterEach, describe, expect, it } from 'vitest';
import { pickRoad, troubled } from '../src/arena/ai';
import { MAP_W, enterMap, laneY } from '../src/arena/map';
import { LEVELS, PAL, bodyOf, cast, foeSkill, hurt, look, respawnSec, type ArenaState } from '../src/arena/rules';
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

describe('보통 난이도', () => {
  it('사람과 겨룰 때만 적이 동료보다 서툴고, 컴퓨터끼리의 모의전은 양쪽이 같다', () => {
    const a = field(); expect(foeSkill(a)).toBe(LEVELS.normal); expect(LEVELS.normal.think).toBeGreaterThan(PAL.think); expect(LEVELS.normal.income).toBeLessThan(PAL.income); expect(LEVELS.easy.think).toBeGreaterThan(LEVELS.normal.think); expect(LEVELS.hard.think).toBeLessThan(PAL.think);
    a.heroes[0].ai = true; expect(foeSkill(a)).toBe(PAL); a.level = 'easy'; expect(foeSkill(a)).toBe(LEVELS.easy);
  });
  it('되살아나는 시간은 레벨과 시간에 따라 늘되 30초를 넘지 않는다', () => { expect(respawnSec(1, 0)).toBeLessThan(8); expect(respawnSec(10, 600)).toBeGreaterThan(respawnSec(5, 300)); expect(respawnSec(10, 3000)).toBeLessThan(30); });
  it('길이 여럿이면 동료 하나만 사람과 같은 길을 맡는다', () => {
    const a = field(); put(a, 0, 1500, 0); put(a, 1, 1200, 1); put(a, 2, 1200, 1); a.heroes[1].brain.road = 1; a.heroes[2].brain.road = 1; look(a);
    a.heroes[1].brain.road = pickRoad(a, a.heroes[1]); a.heroes[2].brain.road = pickRoad(a, a.heroes[2]);
    expect([a.heroes[1].brain.road, a.heroes[2].brain.road].filter((r) => r === 0).length).toBe(1);
  });
});

describe('흩뿌리는 스킬', () => {
  it('겨눈 자리에 가만히 선 적은 반드시 맞는다', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const a = createArena({ hero: 'nox', seed, teams: { player: ['nox', 'orr', 'igna'], enemy: ['logan', 'ion', 'canon'] } } as never) as ArenaState; for (let i = 0; i < 10; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, t = bodyOf(a, a.heroes[3])!, i = h.def.skills.findIndex((s) => s.id === 'lightrain'); h.level = 9; u.pos.x = MAP_W / 2; const at = { x: u.pos.x + 80, y: u.pos.y };
      t.pos = { ...at }; h.cds.fill(0); expect(cast(a, h, i, { ...at })).toBe(true); for (let n = 0; n < 60; n++) { t.pos = { ...at }; t.hp = t.stats.maxHp; stepArena(a); }
      expect(a.diary!.dmg[i + 1].reduce((x, y) => x + y, 0), `씨앗 ${seed}`).toBeGreaterThan(0);
    }
  });
});
