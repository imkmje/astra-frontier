/** 솔리스 스퀘어: 거울탑 켜기, 빛의 길, 둘 다 켰을 때, 골목 길 찾기 */
import { describe, expect, it } from 'vitest';
import { blockedAt, clearLine, findPath, navOf } from '../src/engine/nav';
import type { Side, Vec2 } from '../src/engine/types';
import { sightAt, sightOf } from '../src/arena/fog';
import { ARENA_MISSION, BUSHES, CAMPS, CORE_POS, HAVEN_POS, MAP, MAPS, MAP_H, MAP_W, POSTS, TOWER_POS, drillMap, enterMap, laneY } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { MIRRORS, bothLit, litSees, onLight } from '../src/arena/mirrors';
import { DEED } from '../src/arena/review';
import { bodyOf, dist, guarded, hurt, kindOf, look, seen, towersOf, type ArenaState } from '../src/arena/rules';
import { sieged } from '../src/arena/phase';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';

/** 린네아의 얼음 성채: 병사가 걸어서 못 들어가는 성벽이라, 그 앞에 선 것은 끼인 것이 아니다 */
const walled = (a: ArenaState, u: ArenaState['b']['units'][number]): boolean => a.tides.some((p) => p.kind === 'rampart' && p.side !== u.side && dist(p.pos, u.pos) < p.r + 60);
/** 아이언클레드의 공성 모드: 스스로 자리를 박고 선 것이라 끼인 것이 아니다 */
const planted = (a: ArenaState, u: ArenaState['b']['units'][number]): boolean => { const h = kindOf(a, u) === 'hero' ? a.heroes[a.info.get(u.uid)!.hero!] : undefined; return !!h && sieged(a, h); };
const D = MAPS.solis.mirrors!, run = (a: ArenaState, sec: number) => { for (let i = 0; i < sec * 30 && !a.winner; i++) stepArena(a); };
const make = (seed = 3, more: Partial<Parameters<typeof createArena>[0]> = {}) => createArena({ hero: 'velo', seed, map: 'solis', teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] }, ...more });
const still = (a: ArenaState) => { for (const h of a.heroes) h.ai = false; };
const home = (h: ArenaState['heroes'][number]): Vec2 => ({ x: CORE_POS[h.side].x + 60 * (h.side === 'player' ? 1 : -1), y: MAP.mid });
/** 고른 영웅은 그 자리에, 나머지는 제 본진에 세워 둔다 */
const hold = (a: ArenaState, at: Record<number, Vec2>, sec: number, until?: () => boolean) => { for (let i = 0; i < sec * 30 && !until?.(); i++) { a.heroes.forEach((h, n) => { const u = bodyOf(a, h); if (u) { u.hp = u.stats.maxHp; const p = at[n] ?? home(h); u.pos.x = p.x; u.pos.y = p.y; } }); stepArena(a); } };
const by = (n: 0 | 1, side: 1 | -1): Vec2 => ({ x: D.at[n].x + side * 60, y: D.at[n].y });
const awake = (seed = 3, more = {}) => { const a = make(seed, more); still(a); hold(a, {}, MIRRORS.wake + 0.2); expect(a.mirrors!.m.map((s) => s.phase)).toEqual(['awake', 'awake']); return a; };
/** 병사를 모두 치워 영웅과 건물만 남긴다 */
const clear = (a: ArenaState) => { a.nextWave = 1e9; a.b.units = a.b.units.filter((u) => ['tower', 'core', 'hero'].includes(kindOf(a, u))); };

describe('솔리스 스퀘어', () => {
  it('좌우와 위아래가 거울처럼 같다', () => {
    enterMap('solis'); const near = (l: Vec2[], x: number, y: number) => l.some((p) => Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1), n = navOf(ARENA_MISSION)!; let bad = 0;
    for (const p of TOWER_POS.player) expect(near(TOWER_POS.enemy, MAP_W - p.x, p.y)).toBe(true);
    for (const l of [BUSHES as Vec2[], CAMPS.filter((c) => c.kind !== 'giant').map((c) => c.pos), POSTS as Vec2[]]) for (const p of l) expect(near(l, MAP_W - p.x, p.y), `${p.x},${p.y}`).toBe(true);
    for (const l of [BUSHES as Vec2[], [...D.at]]) for (const p of l) expect(near(l, p.x, MAP_H - p.y), `${p.x},${p.y}`).toBe(true);
    for (const i of [0, 1] as const) expect(D.ways.player[i].map((p) => [MAP_W - p.x, p.y])).toEqual(D.ways.enemy[i].map((p) => [p.x, p.y]));
    for (let x = 60; x < MAP_W - 60; x += 24) for (let y = 40; y < MAP_H - 40; y += 24) if (blockedAt(n, { x, y }) !== blockedAt(n, { x: MAP_W - x, y })) bad++;
    expect(bad).toBeLessThan(120); // 길판의 칸이 가운데에서 어긋난 만큼
  });
  it('포탑·괴수·차양·거울탑·큰길이 집에 막히지 않는다', () => {
    enterMap('solis'); const n = navOf(ARENA_MISSION)!;
    for (const p of [...TOWER_POS.player, ...TOWER_POS.enemy, ...CAMPS.map((c) => c.pos), ...BUSHES, CORE_POS.player, CORE_POS.enemy, HAVEN_POS.player, HAVEN_POS.enemy, ...D.at]) expect(blockedAt(n, p), `${p.x},${p.y}`).toBe(false);
    for (let x = 320; x < MAP_W - 320; x += 20) for (const o of [-60, 0, 60]) expect(blockedAt(n, { x, y: laneY(0, x) + o }), `${x}`).toBe(false);
    const g = CAMPS.find((c) => c.kind === 'giant')!.pos; for (const x of [-180, 180]) for (const y of [-10, 60, 130]) expect(blockedAt(n, { x: g.x + x, y: g.y + y }), '거수 관문에서 서는 자리').toBe(false);
    for (const s of ['player', 'enemy'] as const) for (const w of D.ways[s]) for (let i = 1; i < w.length; i++) for (let k = 0; k <= 10; k++) expect(blockedAt(n, { x: w[i - 1].x + (w[i].x - w[i - 1].x) * k / 10, y: w[i - 1].y + (w[i].y - w[i - 1].y) * k / 10 })).toBe(false);
  });
  it('서 있을 수 있는 자리는 어느 골목이든 본진에서 걸어 닿는다', () => {
    enterMap('solis'); const n = navOf(ARENA_MISSION)!, from = { x: 500, y: MAP.mid }; let seen = 0;
    for (let x = 80; x < MAP_W - 60; x += 95) for (let y = 60; y < MAP_H - 40; y += 64) { const p = { x, y }; if (blockedAt(n, p)) continue; seen++; const w = findPath(n, from, p); expect(w?.length || clearLine(n, from, p), `${x},${y}`).toBeTruthy(); const end = w?.[w.length - 1]; if (end) expect(dist(end, p), `${x},${y}`).toBeLessThan(40); }
    expect(seen).toBeGreaterThan(400);
    // 큰길에서 거울탑까지, 안쪽 구역을 돌아가는 길이 양 끝에 있다
    for (const m of D.at) for (const x of [1020, MAP_W - 1020]) { const w = findPath(n, { x, y: MAP.mid }, m)!; expect(w.length, `${x}`).toBeGreaterThan(0); }
  });
  it('함께 깨어나고, 혼자 서 있으면 켜지고, 두 편이 서면 멈추고, 떠나면 빛이 준다. 둘은 따로 돈다', () => {
    const a = awake(), [s, o] = a.mirrors!.m; hold(a, { 0: by(0, -1) }, 2); expect(s.side).toBe('player'); expect(s.k).toBeGreaterThan(0.25); expect(o.k).toBe(0); const k = s.k;
    hold(a, { 0: by(0, -1), 3: by(0, 1) }, 1); expect(s.clash).toBe(true); expect(s.k).toBeCloseTo(k, 1);
    hold(a, {}, 0.5); expect(s.k).toBeLessThan(k); hold(a, { 3: by(0, 1) }, 2); expect(s.side).toBe('enemy');
    hold(a, { 3: by(0, 1) }, 10, () => s.phase === 'lit'); expect(s.phase).toBe('lit'); expect(s.side).toBe('enemy'); expect(a.mirrors!.laid).toEqual([0, 1]); expect(o.phase).toBe('awake'); expect(bothLit(a.mirrors!)).toBe(null);
    expect(s.at - a.b.time).toBeGreaterThan(MIRRORS.lasts - 0.2); hold(a, {}, MIRRORS.lasts + 0.1); expect(s.phase).toBe('sleep'); expect(s.side).toBe(null); hold(a, {}, MIRRORS.again); expect(s.phase).toBe('awake');
  });
  it('빛의 길에서 우리 편은 낫고 적은 느려진다. 길 밖과 꺼진 뒤에는 아무 일도 없다', () => {
    const a = awake(); hold(a, { 0: by(0, -1) }, 10, () => a.mirrors!.m[0].phase === 'lit'); clear(a); const on = { x: 1620, y: MAP.mid }, off = { x: 1300, y: MAP.mid };
    expect([onLight(a, 'player', on), onLight(a, 'enemy', on), onLight(a, 'player', off)]).toEqual([true, false, false]);
    a.b.units = a.b.units.filter((x) => kindOf(a, x) !== 'tower'); a.mirrors!.m[0].at += 40;
    /** 한 명만 그 자리에 sec 초 세워 두고, 되찾은 체력의 몫과 느려졌는지 본다 */
    const spend = (who: number, p: Vec2, sec: number) => { const u = bodyOf(a, a.heroes[who])!; a.heroes.forEach((h) => { const x = bodyOf(a, h); if (x && h.id !== who) Object.assign(x.pos, home(h)); }); a.b.time += 6; u.hp = u.stats.maxHp * 0.5; u.slowUntil = 0; const h0 = u.hp; for (let i = 0; i < sec * 30; i++) { Object.assign(u.pos, p); stepArena(a); } return { up: (u.hp - h0) / u.stats.maxHp, slowed: u.slowUntil > a.b.time ? u.slowFactor : 1 }; };
    const more = spend(0, on, 4).up - spend(0, off, 4).up; expect(more).toBeGreaterThan(MIRRORS.heal * 3); expect(more).toBeLessThan(MIRRORS.heal * 5);
    expect(spend(0, on, 1).slowed).toBe(1); expect(spend(3, on, 1).slowed).toBeCloseTo(1 - MIRRORS.slow, 5); expect(spend(3, off, 1).slowed).toBe(1);
    a.mirrors!.m[0].at = a.b.time; run(a, 0.2); expect(a.mirrors!.m[0].phase).toBe('sleep'); expect(spend(3, on, 1).slowed).toBe(1);
  });
  it('탑과 길의 둘레는 안개가 걷히고, 차양에 숨은 적도 드러난다', () => {
    const a = awake(); clear(a); const b = BUSHES.find((x) => Math.abs(x.x - D.at[0].x) < 5 && x.y < MAP.mid)!, spot = { x: b.x, y: b.y }; expect(litSees(a, 'player', spot)).toBe(false);
    a.b.units = a.b.units.filter((u) => !(u.side === 'player' && kindOf(a, u) === 'tower')); hold(a, { 3: spot }, 0.3); const foe = bodyOf(a, a.heroes[3])!; const far = { x: D.at[0].x, y: D.at[0].y + 10 }; look(a); expect(seen(a, 'player', foe)).toBe(false); expect(sightAt(sightOf(a, 'player'), far)).toBeLessThan(0.5);
    Object.assign(a.mirrors!.m[0], { phase: 'lit', side: 'player', k: 1, at: a.b.time + 30 }); hold(a, { 3: spot }, 0.3); look(a); expect(litSees(a, 'player', spot)).toBe(true); expect(seen(a, 'player', foe)).toBe(true); expect(sightAt(sightOf(a, 'player'), far)).toBe(1); expect(sightAt(sightOf(a, 'player'), { x: D.at[1].x, y: D.at[1].y })).toBeLessThan(0.5); expect(seen(a, 'enemy', bodyOf(a, a.heroes[0])!)).toBe(false);
  });
  it('둘을 함께 켜면 적의 맨 앞 포탑만, 둘 가운데 하나가 꺼질 때까지만 더 아프게 맞는다', () => {
    const a = awake(), M = a.mirrors!; hold(a, { 0: by(0, -1) }, 10, () => M.m[0].phase === 'lit'); expect(M.shone).toBe(null); hold(a, { 0: by(1, -1) }, 10, () => M.m[1].phase === 'lit'); clear(a); run(a, 0.1);
    const T = towersOf(a, 'enemy'), front = T.filter((t) => !guarded(a, t))[0], ours = towersOf(a, 'player').filter((t) => !guarded(a, t))[0], me = bodyOf(a, a.heroes[0])!, foe = bodyOf(a, a.heroes[3])!; expect(M.shone).toEqual({ side: 'player', uid: front.uid });
    const loss = (t: typeof front, side: Side) => { const h = t.hp; hurt(a, t, 100, { hero: side === 'player' ? 0 : 3, uid: (side === 'player' ? me : foe).uid }); const d = h - t.hp; t.hp = h; return d; }; const lit = loss(front, 'player'), plain = loss(ours, 'enemy'); expect(lit).toBeGreaterThan(0);
    const until = Math.min(M.m[0].at, M.m[1].at); expect(bothLit(M)!.until).toBe(until); hold(a, {}, until - a.b.time + 0.1); expect(M.shone).toBe(null); expect(lit / loss(front, 'player')).toBeCloseTo(1 + MIRRORS.tower, 1); expect(plain).toBeCloseTo(loss(ours, 'enemy'), 0);
    // 비치던 포탑이 무너지면 다음 포탑으로 옮긴다
    for (const s of M.m) Object.assign(s, { phase: 'lit', side: 'player', k: 1, at: a.b.time + 30 }); run(a, 0.1); front.hp = 0; run(a, 0.2); expect(M.shone && M.shone.uid !== front.uid).toBe(true);
  });
  /** 새 영웅이 늘어도 같은 판을 보도록 나올 영웅을 정해 둔다 */
  const CAST = [{ player: ['velo', 'marta', 'rien'], enemy: ['grit', 'charon', 'janu'] }, { player: ['velo', 'lennox', 'aurea'], enemy: ['zarkan', 'valkyrie07', 'echo'] }, { player: ['velo', 'logan', 'lennox'], enemy: ['miro', 'aster', 'grida'] }, { player: ['velo', 'logan', 'aster'], enemy: ['zarkan', 'vespa', 'bran'] }];
  it('컴퓨터끼리 붙어도 거울탑을 다투고, 아무도 집에 끼지 않는다 (규칙마다)', () => {
    const lit = [0, 0]; for (const [n, rule] of RULE_KEYS.entries()) {
      const a = createArena({ hero: 'velo', seed: 31 + n, auto: true, map: 'solis', rule, teams: CAST[n % CAST.length] as never }), at = new Map<number, { x: number; y: number; t: number }>(), stuck: string[] = [], nav = navOf(ARENA_MISSION)!; let k = 0, inWall = new Map<number, number>();
      while (!a.winner && a.b.time < 420) {
        stepArena(a); if (++k % 5) continue; const now = new Map<number, number>();
        for (const u of a.b.units) { const K = kindOf(a, u); if (!['melee', 'ranged', 'siege', 'hero'].includes(K)) continue; if (blockedAt(nav, u.pos)) now.set(u.uid, (inWall.get(u.uid) ?? 0) + 1);
          const w = at.get(u.uid); if (!w || planted(a, u) || walled(a, u) || K !== 'hero' && u.targetUid || dist(w, u.pos) > 12 || K === 'hero' && !Math.hypot(...Object.values(a.heroes[a.info.get(u.uid)!.hero!].move))) at.set(u.uid, { ...u.pos, t: a.b.time }); else if (a.b.time - w.t > (K === 'hero' ? 3 : 4)) stuck.push(`${rule} ${K} ${u.uid}번 ${Math.round(w.x)},${Math.round(w.y)}`); }
        for (const v of now.values()) expect(v).toBeLessThan(12); inWall = now;
      }
      lit[0] += a.mirrors!.laid[0]; lit[1] += a.mirrors!.laid[1]; expect(new Set(stuck).size, [...new Set(stuck)].join(' ')).toBeLessThan(3);
      expect(a.tape!.acts.filter((x) => x.k === DEED.mirror).length).toBeGreaterThanOrEqual(a.mirrors!.laid[0] + a.mirrors!.laid[1] - 1);
    }
    expect(lit[0]).toBeGreaterThan(2); expect(lit[1]).toBeGreaterThan(2);
  }, 120000);
  it('켜진 채로 적어 두었다 되살려도 끝까지 같은 판이다', () => {
    const a = make(9, { auto: true }); while (!a.mirrors!.m.some((s) => s.phase === 'lit')) stepArena(a); run(a, 3); const text = toText(a); run(a, 60); createArena({ hero: 'velo', seed: 1, map: 'horizon' });
    const b = fromText(text); expect(MAP.id).toBe('solis'); expect(b.mirrors!.m.some((s) => s.phase === 'lit')).toBe(true); run(b, 60); expect(b.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])).toEqual(a.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])); expect(b.mirrors).toEqual(a.mirrors);
  }, 60000);
  it('연습 판에서도 되고, 다른 전장에는 거울탑이 없다', () => {
    expect(drillMap('solis')).toBe('solis'); const a = createArena({ hero: 'velo', seed: 1, map: 'solis', practice: true }), n = navOf(ARENA_MISSION)!; expect(MAP.id).toBe('solis');
    for (const h of a.heroes) { const u = bodyOf(a, h); if (u) expect(blockedAt(n, u.pos)).toBe(false); } hold(a, { 0: by(1, -1) }, MIRRORS.drill + MIRRORS.hold + 2, () => a.mirrors!.m[1].phase === 'lit'); expect(a.mirrors!.m[1].side).toBe('player');
    for (const map of ['horizon', 'sylvan', 'glacia', 'stellar'] as const) expect(createArena({ hero: 'velo', seed: 1, map }).mirrors).toBeUndefined();
  });
});
