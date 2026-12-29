import { afterEach, describe, expect, it } from 'vitest';
import { pickRoad, think } from '../src/arena/ai';
import { MAP_W, enterMap, laneY, type MapId } from '../src/arena/map';
import { bodyOf, look, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 컴퓨터 셋씩. roads: 앞의 셋이 선 길. 적은 멀리 본진 앞에 있다 */
const field = (map: MapId, team: string[], roads: number[], auto = true): ArenaState => {
  const a = createArena({ hero: team[0], seed: 3, map, auto, teams: { player: team, enemy: ['teres', 'vespa', 'morgan'] } } as never) as ArenaState; enterMap(map); stepArena(a); a.nextWave = 1e9;
  roads.forEach((r, i) => { bodyOf(a, a.heroes[i])!.pos = { x: 1200, y: laneY(r, 1200) }; a.heroes[i].brain.road = r; });
  for (const i of [3, 4, 5]) bodyOf(a, a.heroes[i])!.pos = { x: MAP_W - 300, y: laneY(0, MAP_W - 300) };
  look(a); return a;
};
/** 차례로 두 바퀴 고르게 한 뒤의 길 */
const settle = (a: ArenaState): number[] => { for (let n = 0; n < 2; n++) for (const h of a.heroes.slice(0, 3)) if (h.ai) h.brain.road = pickRoad(a, h); return a.heroes.slice(0, 3).map((h) => h.brain.road); };
afterEach(() => enterMap('horizon'));

describe('지원 영웅은 홀로 길을 맡지 않는다', () => {
  it('세 길에 하나씩 서 있으면 지원 영웅이 동료 하나의 길로 간다. 나머지 둘은 제 길에 남는다', () => {
    const r = settle(field('glacia', ['grit', 'orr', 'igna'], [0, 1, 2])); expect([r[0], r[2]]).toEqual([0, 2]); expect([0, 2]).toContain(r[1]); // 따라온 지원 영웅을 두고 빈 가운뎃길로 떠나지도 않는다
  });
  it('두 길에서 지원 영웅만 홀로면 둘 가운데 하나만 건너온다', () => {
    for (const map of ['sylvan', 'stellar'] as const) { const r = settle(field(map, ['grit', 'orr', 'igna'], [0, 1, 0])); expect(r[1], map).toBe(1); expect([r[0], r[2]].filter((x) => x === 1), map).toHaveLength(1); }
  });
  it('짝은 빈 길에 적 영웅이 보이면 한 명이 지키러 가고, 지원 영웅이 뒤따른다', () => {
    const a = field('glacia', ['grit', 'orr', 'igna'], [0, 0, 2]); expect(pickRoad(a, a.heroes[0])).toBe(0);
    bodyOf(a, a.heroes[3])!.pos = { x: 1450, y: laneY(1, 1450) }; look(a); a.heroes[0].brain.road = pickRoad(a, a.heroes[0]); expect(a.heroes[0].brain.road).toBe(1); expect(pickRoad(a, a.heroes[1])).toBe(1);
  });
  it('사람이 있으면 지원 영웅이 사람 곁을 맡고, 먼저 와 있던 동료는 다른 길로 간다', () => {
    const r = settle(field('stellar', ['grit', 'igna', 'orr'], [0, 0, 1], false)); expect([r[1], r[2]]).toEqual([1, 0]);
  });
  it('지원 영웅이 없는 편은 전처럼 흩어진다', () => { expect(settle(field('glacia', ['grit', 'nox', 'igna'], [0, 1, 2]))).toEqual([0, 1, 2]); });
  it('셋이 한 길에 몰리지 않는다', () => { for (const team of [['orr', 'marta', 'grit'], ['orr', 'marta', 'nubi']]) for (const map of ['sylvan', 'glacia'] as const) expect(new Set(settle(field(map, team, [0, 0, 0]))).size).toBeGreaterThan(1); });
  it('한 판에서도 동료 곁에 서는 때가 는다', () => {
    const a = createArena({ hero: 'grit', seed: 11, map: 'glacia', auto: true, teams: { player: ['grit', 'orr', 'igna'], enemy: ['teres', 'vespa', 'morgan'] } } as never) as ArenaState; let near = 0, up = 0;
    for (let n = 0; n < 30 * 420 && !a.winner; n++) { stepArena(a); if (n % 15 || a.b.time < 40) continue; const [p, q, r] = a.heroes.slice(0, 3).map((h) => bodyOf(a, h)); if (!q) continue; up++; if ([p, r].some((v) => v && Math.hypot(v.pos.x - q.pos.x, v.pos.y - q.pos.y) < 300)) near++; }
    expect(near / up).toBeGreaterThan(0.25);
  }, 60000);
});

describe('홀로 있는 지원 영웅은 무리해서 맞붙지 않는다', () => {
  /** 0번이 체력이 비슷한 적 하나와 마주 선 때 덤비나 */
  const bold = (hero: string, mate: boolean): boolean => {
    const a = field('glacia', [hero, 'velo', 'igna'], [1, 0, 2]), h = a.heroes[0], u = bodyOf(a, h)!, f = bodyOf(a, a.heroes[3])!; u.pos = { x: 1800, y: laneY(1, 1800) }; f.pos = { x: 2000, y: laneY(1, 2000) };
    if (mate) bodyOf(a, a.heroes[1])!.pos = { x: 1750, y: laneY(1, 1750) + 60 }; f.hp = u.hp; look(a); h.brain.think = 0; h.cds.fill(9); think(a, h);
    return h.focus === f.uid && h.move.x * 200 >= -1;
  };
  it('혼자면 물러서며 쏘고, 곁에 동료가 있으면 함께 싸운다', () => { expect(bold('orr', false)).toBe(false); expect(bold('orr', true)).toBe(true); });
  it('다른 병과는 혼자서도 전처럼 맞선다', () => { expect(bold('igna', false)).toBe(true); });
});
