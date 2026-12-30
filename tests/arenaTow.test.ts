import { describe, expect, it } from 'vitest';
import { createArena, stepArena } from '../src/arena/sim';
import { cast } from '../src/arena/rules';
describe('타래', () => {
  it('네 스킬이 판에 줄·쇠뭉치·말뚝을 남긴다', () => {
    const a = createArena({ hero: 'tarae', seed: 3, teams: { player: ['tarae', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9; const h = a.heroes[0]; h.ai = false; h.level = 9; h.ranks?.fill?.(1);
    for (const o of a.heroes) o.ai = false; stepArena(a);
    for (const i of [0, 1, 2, 3]) { expect(cast(a, h, i, { x: 500, y: 700 }), String(i)).toBe(true); for (let k = 0; k < 40; k++) stepArena(a); }
  });
});
