import { describe, expect, it } from 'vitest';
import { swapWell, think } from '../src/arena/ai';
import { HEROES, HERO_KEYS, frontline, type HeroKey } from '../src/arena/heroes';
import { cocoonOf } from '../src/arena/links';
import { CAMPS, MAP_H, MAP_IDS, MAP_W, dirOf, type MapId } from '../src/arena/map';
import { TROOP_SHOT, addUnit, bodyOf, flood, give, hurt, kindOf, strike, towersOf, type ArenaState } from '../src/arena/rules';
import { useMove } from '../src/arena/moves';
import { createArena } from './calmArena';
import { CLASS_RULE } from '../src/arena/classes';
import { TROOPS, backward, stepArena } from '../src/arena/sim';

/** 양쪽 진영이 고른가, 컴퓨터가 야누와 실라를 제대로 다루나 (1.0.0) */
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
/** 병사도 괴수도 없는 판. 적힌 영웅만 남긴다 */
const quiet = (team: HeroKey[], keep: number[], map: MapId = 'horizon', seed = 5) => {
  const a = createArena({ hero: team[0], seed, auto: true, map, teams: { player: team, enemy: team } }); a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9;
  for (const h of a.heroes) if (!keep.includes(h.id)) { const u = bodyOf(a, h); a.b.units = a.b.units.filter((v) => v !== u); h.uid = null; h.respawnAt = 1e9; }
  return a;
};

describe('양쪽 진영', () => {
  it('어느 편 사냥꾼이든 바위 곁에서 멈추지 않고 제 쪽 괴수 둘을 잡는다', () => {
    for (const map of MAP_IDS) for (const key of ['bran', 'tonica', 'velo'] as const) {
      const took = [2, 5].map((id) => {
        const a = quiet(['ion', 'teres', key], [id], map), h = a.heroes[id]; while (h.level < 5) give(a, h, 50, 0); for (const c of a.camps) c.at = 0;
        const mine = CAMPS.flatMap((c, n) => (c.side === h.side ? [n] : [])); run(a, 0.2); while (a.b.time < 90 && mine.some((n) => a.camps[n].left > 0)) stepArena(a); return a.b.time;
      });
      expect(Math.max(...took), `${map} ${key}`).toBeLessThan(map === 'horizon' ? 45 : 90); expect(Math.abs(took[0] - took[1]), `${map} ${key}`).toBeLessThan(12);
    }
  });
  it('길을 돌아갈 때 꺾이는 점이 코앞이어도 걸음을 멈추지 않는다', () => {
    // 전에 하염없이 서 있던 자리 (바위 모서리 바로 곁)
    for (const id of [2, 5]) {
      const a = quiet(['ion', 'teres', 'bran'], [id]), h = a.heroes[id], u = bodyOf(a, h)!; a.camps[id === 2 ? 0 : 2].at = 0; run(a, 0.1);
      for (const x of [1124, 1142, 1158, 1160]) { u.pos = { x: id === 2 ? x : MAP_W - x, y: 819 }; h.brain.hunt = id === 2 ? 0 : 2; h.brain.think = 0; think(a, h); expect(Math.hypot(h.move.x, h.move.y), `${id} ${x}`).toBeGreaterThan(0.9); }
    }
  });
  it('걸음마다 차례가 뒤바뀌어, 같은 때에 서로 쓰러뜨릴 맞대결에서 어느 편도 앞서지 않는다', () => {
    let win = 0, n = 0;
    for (let k = 0; k < 40; k++) {
      const a = quiet(['velo', 'ion', 'teres'], [0, 3], 'horizon', 5 + k); run(a, 0.1 + k / 30);
      for (const id of [0, 3]) { const h = a.heroes[id], u = bodyOf(a, h)!; h.ai = false; h.attack = true; h.focus = a.heroes[3 - id].uid; u.pos = { x: MAP_W / 2 - dirOf(h.side) * 25, y: 500 }; u.hp = 1; u.cooldown = 0; }
      run(a, 0.5); if (a.heroes[0].uid === null !== (a.heroes[3].uid === null)) { n++; if (a.heroes[3].uid === null) win++; }
    }
    expect(n).toBeGreaterThan(20); expect(win / n).toBeGreaterThan(0.3); expect(win / n).toBeLessThan(0.7);
    const a = quiet(['velo', 'ion', 'teres'], []); let back = 0; for (let k = 0; k < 3000; k++) { stepArena(a); if (backward(a)) back++; } expect(back / 3000).toBeCloseTo(0.5, 1);
  });
  it('병사는 모습이 달라도 탄이 똑같이 난다', () => {
    for (const k of ['melee', 'ranged', 'siege'] as const) for (const side of ['player', 'enemy'] as const) {
      const a = quiet(['velo', 'ion', 'teres'], []), T = TROOPS[k], put = (s: typeof side, x: number) => addUnit(a, T.def[s], s, 'allyAI', { x, y: MAP_H / 2 }, { kind: k, hero: null, armor: 0, xp: 0, gold: 0, splash: 0 }, { ...T });
      const u = put(side, 1950), t = put(side === 'player' ? 'enemy' : 'player', 1980); a.vis[side].add(t.uid); expect(strike(a, u, t)).toBe(true); expect(a.b.projectiles.at(-1)!.def.speed).toBe(TROOP_SHOT);
    }
  });
  it('두 본진이 같은 때에 다 타면 덜 남은 쪽이 진다', () => {
    for (const low of ['player', 'enemy'] as const) {
      const a = quiet(['velo', 'ion', 'teres'], []); for (const s of ['player', 'enemy'] as const) { for (const t of towersOf(a, s)) t.hp = 0; a.cores[s].hp = s === low ? 5 : 9; } a.b.units = a.b.units.filter((u) => u.hp > 0);
      a.b.time = 60 * 30; flood(a); expect(a.winner).toBe(low === 'player' ? 'enemy' : 'player');
    }
  });
});

describe('컴퓨터의 야누와 실라', () => {
  const face = (key: 'janu' | 'silla', d: number) => {
    const a = quiet([key, 'halvar', 'teres'], [0, 4]), h = a.heroes[0], f = a.heroes[4], u = bodyOf(a, h)!, v = bodyOf(a, f)!; while (h.level < 5) { give(a, h, 100, 0); give(a, f, 100, 0); }
    f.ai = false; f.move = { x: 0, y: 0 }; u.pos = { x: 1750, y: 500 }; v.pos = { x: 1750 + d, y: 500 }; v.cooldown = 999; h.cds = [99, 0, 99, 99]; run(a, 0.15); h.brain.think = 0; h.brain.castAt = 0; return { a, h, u, f, v };
  };
  it('야누는 떨어진 적에게는 그늘의 층으로 쏘고, 붙으면 빛의 층으로 바꾼다', () => {
    const { a, h, u, v } = face('janu', 230); v.hp = v.stats.maxHp * 0.7; expect(h.shade).toBe(false); think(a, h); expect(h.shade).toBe(true);
    v.pos = { x: u.pos.x + 70, y: 500 }; h.cds[1] = 0; h.brain.think = 0; h.brain.castAt = 0; think(a, h); expect(h.shade).toBe(false);
  });
  it('야누는 다친 채 붙어 있거나 쫓기면 바꾸며 체력을 되찾고, 멀쩡하면 층을 지킨다', () => {
    const { a, h, u } = face('janu', 70); expect(swapWell(a, h, u, 70, 0.9, false)).toBe(false); expect(swapWell(a, h, u, 140, 0.9, false)).toBe(false);
    u.hp = u.stats.maxHp * 0.5; expect(swapWell(a, h, u, 70, 0.9, false)).toBe(true); expect(swapWell(a, h, u, 300, 0.9, true)).toBe(true);
    h.shade = true; expect(swapWell(a, h, u, 200, 0.9, false)).toBe(false); u.hp = u.stats.maxHp * 0.2; expect(swapWell(a, h, u, 70, 0.9, false)).toBe(false);
  });
  it('실라는 방금 맞아 다친 편이 있을 때만 고치를 두른다', () => {
    const { a, h, u } = face('silla', 150); h.cds = [99, 99, 0, 99]; u.hp = u.stats.maxHp * 0.5; u.hurtAt = -99; think(a, h); expect(cocoonOf(a, u)).toBeNull();
    u.hurtAt = a.b.time; h.brain.think = 0; h.brain.castAt = 0; think(a, h); expect(cocoonOf(a, u)).not.toBeNull();
  });
  it('실라는 실에 번개가 흐르는 동안 적에게 다가서고, 식으면 거리를 둔다', () => {
    const { a, h, u, v } = face('silla', 85); h.cds = [99, 99, 99, 99]; v.hp = v.stats.maxHp * 0.4; expect(kindOf(a, v)).toBe('hero'); think(a, h); expect(h.move.x).toBeLessThan(0);
    v.pos = { x: u.pos.x + 150, y: 500 }; h.wire = { knot: { x: u.pos.x, y: u.pos.y, at: a.b.time, until: a.b.time + 5, dmg: 1 }, sync: null, next: 1e9, at: 0 }; h.brain.think = 0; think(a, h); expect(h.move.x).toBeGreaterThan(0.9);
  });
});
describe('앞줄에 서는 영웅', () => {
  it('체력 수치가 아니라 이름으로 정한다: 지원가는 앞줄이 아니다', () => {
    const line = HERO_KEYS.filter((k) => !HEROES[k].melee && frontline(k)).sort();
    expect(line).toEqual(['bran', 'evan', 'janu', 'maren', 'oyeon']);
    expect(HERO_KEYS.filter((k) => HEROES[k].cls === 'support' && !HEROES[k].melee).some(frontline)).toBe(false);
  });
});

describe('이온의 위상 돌진: 둘러싸일수록 덜 다친다', () => {
  const taken = (foes: number, far = false) => {
    const a = quiet(['ion', 'halvar', 'teres'], [0, 3, 4, 5].slice(0, 1 + foes)), h = a.heroes[0], u = bodyOf(a, h)!; a.b.time = 1; h.ai = false; u.pos = { x: 1500, y: 500 };
    for (let i = 0; i < foes; i++) { const v = bodyOf(a, a.heroes[3 + i])!; v.pos = { x: 1700 + (far ? 500 : 0), y: 440 + i * 60 }; }
    useMove(a, h, u, h.def.skills.find((s) => s.id === 'phase')!, { x: 1700, y: 500 }, 0, 10); return h.boosts.find((x) => x.id === 'phase')!.taken!;
  };
  it('아무도 없거나 한 명이면 15%, 둘이면 30%, 셋이면 45%. 멀리 있는 적은 세지 않는다', () => {
    expect(taken(0)).toBeCloseTo(0.15); expect(taken(1)).toBeCloseTo(0.15); expect(taken(2)).toBeCloseTo(0.3); expect(taken(3)).toBeCloseTo(0.45); expect(taken(3, true)).toBeCloseTo(0.15);
  });
  it('때린 적 영웅이 쓰러지면 위상 돌진이 바로 돌아온다. 때린 적이 없으면 그대로다', () => {
    for (const mine of [true, false]) {
      const a = quiet(['ion', 'halvar', 'teres'], [0, 1, 3]), h = a.heroes[0], u = bodyOf(a, h)!, w = bodyOf(a, a.heroes[1])!, v = bodyOf(a, a.heroes[3])!; h.cds = [5, 9, 9, 9];
      if (mine) hurt(a, v, 5, { hero: 0, uid: u.uid }); hurt(a, v, 1e6, { hero: 1, uid: w.uid }); expect(h.cds[1] === 0).toBe(mine); expect(h.cds[0]).toBeCloseTo(mine ? 5 * (1 - CLASS_RULE.hunter.refund) : 5); // 추격의 힘도 함께 일어난다
    }
  });
});
