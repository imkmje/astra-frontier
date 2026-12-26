import { describe, expect, it } from 'vitest';
import { newRun, readRun } from '../src/arena/gates';
import { pointsOf } from '../src/arena/mastery';
import { LEVELS, isLevel, type Level } from '../src/arena/rules';
import { sanitizeArenaLog } from '../src/store/arenaRecords';
import type { ArenaLog } from '../src/engine/types';

const ALL = Object.keys(LEVELS) as Level[], log = (g: Level): ArenaLog => ({ at: `2026-01-0${ALL.indexOf(g) + 1}T00:00:00.000Z`, m: 'arena_horizonRoad', c: 'velo', w: true, t: 600, k: 3, d: 1, s: 2, l: 9, g });
describe('난이도', () => {
  it('뒤로 갈수록 적이 빨라지고, 잘 맞히고, 아프다', () => {
    expect(ALL).toEqual(['easy', 'normal', 'firm', 'hard']);
    for (let i = 1; i < ALL.length; i++) { const p = LEVELS[ALL[i - 1]], q = LEVELS[ALL[i]]; expect(q.think).toBeLessThan(p.think); expect(q.wait).toBeLessThan(p.wait); expect(q.miss).toBeLessThan(p.miss); expect(q.dodge).toBeGreaterThan(p.dodge); expect(q.income).toBeGreaterThan(p.income); expect(q.dmg).toBeGreaterThan(p.dmg); expect(q.team).toBeGreaterThan(p.team); expect(pointsOf(log(ALL[i]))).toBeGreaterThan(pointsOf(log(ALL[i - 1]))); }
  });
  it('어느 난이도의 판도 전적과 하던 관문에서 버려지지 않는다', () => {
    expect(sanitizeArenaLog(ALL.map(log))).toHaveLength(ALL.length); for (const g of ALL) expect(readRun(JSON.stringify(newRun('velo', g, 5)))?.level).toBe(g);
    expect(isLevel('constructor')).toBe(false); expect(isLevel(null)).toBe(false);
  });
});
