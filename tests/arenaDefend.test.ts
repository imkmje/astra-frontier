import { describe, expect, it } from 'vitest';
import { think } from '../src/arena/ai';
import { DEFEND, defend, siegeOf } from '../src/arena/defend';
import { CAMPS } from '../src/arena/map';
import { LEVELS, PAL, bodyOf, kindOf, towersOf, type ArenaState } from '../src/arena/rules';
import { signal } from '../src/arena/signals';
import { createArena, stepArena } from '../src/arena/sim';
import type { UnitState, Vec2 } from '../src/engine/types';

const P = (x: number, y = 500): Vec2 => ({ x, y }), at = (a: ArenaState, i: number): UnitState => bodyOf(a, a.heroes[i])!;
const all = (a: ArenaState): ArenaState => { a.vis.player = a.vis.enemy = new Set(a.b.units.map((u) => u.uid)); a.visAt = 1e9; return a; };
/**
 * 여섯 영웅과 병사를 세운 판 (호라이즌 로드, 기본 10분). 자리는 [우리 셋, 적 셋], null 이면 쓰러져 60초 뒤에 나온다.
 * left 우리 편에 남길 포탑 수 (0 본진이 드러남 · 1 본진 포탑만). mob 쳐들어온 병사의 자리
 */
function set(pos: Array<Vec2 | null>, { left = 1, foe = 3, mob = [] as Vec2[], min = 10, auto = true, side = 'enemy' as 'player' | 'enemy' } = {}): ArenaState {
  const a = createArena({ hero: 'velo', seed: 4, auto, map: 'horizon', level: 'firm', teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] } });
  while (a.b.time < 12) stepArena(a); a.nextWave = 1e9; const l = a.b.units.filter((u) => u.side === side && kindOf(a, u) === 'melee');
  while (l.length < mob.length) { a.nextWave = a.b.time; const was = new Set(a.b.units); stepArena(a); a.nextWave = 1e9; l.push(...a.b.units.filter((u) => !was.has(u) && u.side === side && kindOf(a, u) === 'melee')); }
  const keep = l.slice(0, mob.length); keep.forEach((m, i) => { m.pos = { ...mob[i] }; }); a.b.time = min * 60; for (const c of a.camps) { c.left = 0; c.at = 1e9; }
  const out = new Set<UnitState>(); for (const [s, n] of [['player', left], ['enemy', foe]] as const) towersOf(a, s).sort((p, q) => a.info.get(p.uid)!.tier! - a.info.get(q.uid)!.tier!).slice(0, 3 - n).forEach((t) => out.add(t));
  a.b.units = a.b.units.filter((u) => keep.includes(u) || !out.has(u) && ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  a.heroes.forEach((h, i) => { const p = pos[i]; h.level = 8; h.gold = 0; h.cds = [9, 9, 9, 9]; h.lastHurt = h.lastHit = -99; if (!p) { a.b.units = a.b.units.filter((u) => u.uid !== h.uid); h.uid = null; h.respawnAt = a.b.time + 60; return; } const u = at(a, i); u.pos = { ...p }; u.stats = { ...u.stats, maxHp: 1500 }; u.hp = 1500; h.brain.think = 0; h.recallAt = 0; });
  return all(a);
}
const wave = (n: number, x = 480): Vec2[] => Array.from({ length: n }, (_, i) => P(x, 400 + i * 200 / n));
/** 지키러 나서는 우리 영웅의 번호 */
const who = (a: ArenaState, team = PAL.team): number[] => [0, 1, 2].filter((i) => at(a, i) && defend(a, a.heroes[i], at(a, i), team));
/** 한 번 생각하고, 우리 본진 쪽으로 가는가 (걷거나 귀환하거나) */
const home = (a: ArenaState, i: number): boolean => { const h = a.heroes[i]; h.brain.think = 0; think(a, h); return h.recallAt > 0 || h.move.x < -0.5; };

describe('본진 지키기', () => {
  it('병사 한 무리가 드러난 본진에 닿으면, 멀리서 병사를 잡거나 괴수를 쫓던 영웅 가운데 가까운 하나가 돌아간다', () => {
    const a = set([P(1500), P(1900), P(1950, 560), null, null, null], { left: 0, mob: wave(5) }); expect(who(a)).toEqual([0]); expect(home(a, 0)).toBe(true); home(a, 1); expect(a.heroes[1].brain.post ?? -99).toBeLessThan(a.b.time); // 포탑 앞에서 물러설 수는 있어도 본진을 지키러 가지는 않는다
    const c = CAMPS.findIndex((x) => x.kind === 'shell' && x.side === 'player'), h = a.heroes[0]; h.recallAt = 0; a.camps[c].left = 1; h.brain.hunt = c; expect(home(a, 0)).toBe(true); expect(h.brain.hunt).toBeNull();
  });
  it('병사 한둘이 포탑이 선 본진에 왔을 뿐이면 아무도 돌아가지 않는다. 시간이 갈수록 건물이 물러, 같은 무리에도 서둘러 간다', () => {
    const go = (n: number, min: number) => who(set([P(1500), P(1900), P(1950, 560), null, null, null], { mob: wave(n, 800), min })).length;
    expect(go(1, 6)).toBe(0); expect(go(2, 6)).toBe(0); expect(go(8, 13)).toBe(1);
    const fall = (min: number) => siegeOf(set([P(1500), null, null, null, null, null], { mob: wave(8, 800), min }), 'player')!.fall; expect(fall(13)).toBeLessThan(fall(8));
  });
  it('쳐들어온 영웅의 수만큼 돌아가고, 포탑까지 무너졌으면 하나 더 간다', () => {
    const go = (left: number, n: number) => who(set([P(1500), P(1700), P(1900), ...[0, 1, 2].map((i) => (i < n ? P(700, 440 + i * 60) : null))], { left, mob: wave(4, 760) })).length;
    expect(go(1, 1)).toBe(1); expect(go(1, 2)).toBe(2); expect(go(1, 3)).toBe(3); expect(go(0, 1)).toBe(2); expect(go(0, 2)).toBe(3);
  });
  it('앞 포탑이 남아 칠 수 없는 본진은 걱정하지 않는다', () => { const a = set([P(1500), null, null, P(700), null, null], { left: 2, mob: wave(5) }); expect(siegeOf(a, 'player')).toBeNull(); expect(who(a)).toEqual([]); });
  it('적의 본진을 먼저 무너뜨릴 수 있으면 마저 치고, 그럴 수 없으면 돌아간다', () => {
    const a = (core: number) => { const a = set([P(3300), P(3300, 560), P(3300, 440), null, null, null], { left: 0, foe: 0, mob: wave(5) }); a.cores.enemy.hp = core; return a; }; expect(who(a(600))).toEqual([]); expect(who(a(6900)).length).toBeGreaterThan(0);
  });
  it('걷는 것보다 빠르면 귀환하고, 가까우면 걷는다. 크게 다친 몸으로는 나서지 않지만 곧 무너질 때는 나선다', () => {
    const go = (x: number) => { const a = set([P(x), null, null, null, null, null], { left: 0, mob: wave(5) }); home(a, 0); return a.heroes[0].recallAt > 0; }; expect(go(2000)).toBe(true); expect(go(1200)).toBe(false);
    const hurt = (min: number, n: number, hp: number) => { const a = set([P(1500), null, null, null, null, null], { left: 1, mob: wave(n, 760), min }); at(a, 0).hp = 1500 * hp; return who(a).length; }; expect(hurt(8, 5, 0.3)).toBe(0); expect(hurt(8, 5, 0.9)).toBe(1); expect(hurt(16, 9, 0.3)).toBe(1);
  });
  it('와서는 건물을 치는 병사를 걷어 낸다', () => {
    const a = set([P(1100), null, null, null, null, null], { left: 0, mob: wave(3) }); a.heroes[0].brain.think = 0; const was = a.heroes[0].cs; for (let n = 0; n < 30 * 14 && !a.winner; n++) { all(a); stepArena(a); } expect(a.heroes[0].cs).toBeGreaterThan(was); expect(a.b.units.filter((u) => u.side === 'enemy' && kindOf(a, u) === 'melee').length).toBeLessThan(3); expect(a.cores.player.hp).toBeGreaterThan(0);
  });
  it('지키러 와서 병사를 걷어 내다가도, 곁의 우리 영웅이 맞붙으면 함께 싸운다. 건물에서 먼 싸움까지 따라나서지는 않는다', () => {
    const go = (x: number) => { const a = set([P(560, 300), P(x, 700), null, P(x + 80, 740), P(3600), null], { left: 1, mob: wave(5, 760) }); a.heroes[1].lastHurt = a.b.time; const h = a.heroes[0]; expect(defend(a, h, at(a, 0), PAL.team)).not.toBeNull(); h.brain.think = 0; think(a, h); const l = Math.hypot(x + 80 - 560, 440) || 1; return h.attack ? 'mob' : (h.move.x * (x + 80 - 560) + h.move.y * 440) / l > 0.9 ? 'aid' : 'else'; };
    expect(go(700)).toBe('aid'); expect(go(1280)).toBe('mob');
  });
  it('사람이 이미 와서 막고 있으면 그만큼 덜 간다. 멀리 있는 사람은 세지 않는다', () => {
    const go = (me: Vec2) => { const a = set([me, P(1500), P(1900), null, null, null], { left: 0, mob: wave(5), auto: false }); return [1, 2].filter((i) => defend(a, a.heroes[i], at(a, i), PAL.team)); }; expect(go(P(500))).toEqual([]); expect(go(P(1300))).toEqual([1]);
  });
  it('내가 보낸 신호가 먼저다', () => { const a = set([P(1800), P(1500), P(1900), null, null, null], { left: 0, mob: wave(5), auto: false }); expect(home(a, 1)).toBe(true); a.heroes[1].recallAt = 0; expect(signal(a, 'gather')).toBe(true); expect(home(a, 1)).toBe(false); });
  it('물러나 쉬던 영웅도 본진이 곧 무너지면 다 차기 전에 나선다', () => {
    const a = set([P(175, 165), null, null, null, null, null], { left: 0, mob: wave(6), min: 13 }), h = a.heroes[0]; h.brain.mode = 'retreat'; at(a, 0).hp = 1500 * 0.7; think(a, h); expect(h.brain.mode).toBe('lane'); expect(h.attack || Math.hypot(h.move.x, h.move.y) > 0.5).toBe(true);
    const b = set([P(175, 165), null, null, null, null, null], { left: 0 }), k = b.heroes[0]; k.brain.mode = 'retreat'; at(b, 0).hp = 1500 * 0.7; think(b, k); expect(k.brain.mode).toBe('retreat');
  });
  it('쉬움과 보통의 적은 이렇게까지 헤아리지 않고, 조금 어려움부터 지킨다', () => {
    const a = set([P(1500), null, null, null, null, null], { left: 0, mob: wave(5) }); for (const l of ['easy', 'normal'] as const) expect(who(a, LEVELS[l].team), l).toEqual([]); for (const l of ['firm', 'hard'] as const) expect(who(a, LEVELS[l].team), l).toEqual([0]); expect(DEFEND.race).toBeLessThan(1);
  });
});
