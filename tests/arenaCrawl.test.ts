import { describe, expect, it } from 'vitest';
import { CRAWL, crawling, gateOpen } from '../src/arena/gatecrawl';
import { CAMPS, MAPS, RUIN_GATE, enterMap, type MapId } from '../src/arena/map';
import { BEASTS, bodyOf, guarded, hurt, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { dist } from '../src/arena/rules';

const run = (a: ArenaState, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) stepArena(a); };
describe('대턱 거수가 옛 별문에서 기어 나온다', () => {
  for (const map of Object.keys(MAPS) as MapId[]) it(`${map}: 문이 달아오르고, 문 안에서 나와 제자리에 서며, 다 나올 때까지는 다치지 않는다`, () => {
    const a = createArena({ hero: 'velo', seed: 2, map }); enterMap(map); const n = CAMPS.findIndex((c) => c.kind === 'giant'), home = CAMPS[n].pos, u = bodyOf(a, a.heroes[0])!;
    expect(dist(home, RUIN_GATE)).toBeLessThan(150); // 거수의 자리는 별문 앞이다
    run(a, 1); a.nextWave = 1e9; expect(gateOpen(a)).toBe(0); a.camps[n].at = a.b.time + CRAWL.warn + 0.5; run(a, 0.8); expect(a.feed.some((f) => f.text.includes('별문이 깨어납니다'))).toBe(true); run(a, CRAWL.warn - 0.6);
    expect(gateOpen(a)).toBeGreaterThan(0.9); run(a, 0.5); const g = a.b.units.find((q) => a.info.get(q.uid)?.camp === n)!, i = a.info.get(g.uid)!; expect(crawling(a, i)).toBe(true);
    expect(g.pos.y).toBeLessThan(RUIN_GATE.y); expect(guarded(a, g)).toBe(true); hurt(a, g, 500, { hero: 0, uid: u.uid }); expect(g.hp).toBe(g.stats.maxHp);
    let y = g.pos.y; for (let k = 0; k < CRAWL.sec * 30 + 3; k++) { stepArena(a); expect(g.pos.y).toBeGreaterThan(y - 3); y = g.pos.y; } // 뒤로 물러나지 않는다
    expect(crawling(a, i)).toBe(false); expect(dist(g.pos, home)).toBeLessThan(6); expect(gateOpen(a)).toBe(0); hurt(a, g, 500, { hero: 0, uid: u.uid }); expect(g.hp).toBeLessThan(g.stats.maxHp);
    expect(g.stats.maxHp).toBeGreaterThan(BEASTS.giant.hp);
  });
});
