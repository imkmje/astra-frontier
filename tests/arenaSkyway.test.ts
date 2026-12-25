import { describe, expect, it } from 'vitest';
import { solidOf } from '../src/engine/fieldWorks';
import { blockedAt, findPath, navOf } from '../src/engine/nav';
import type { Side, Vec2 } from '../src/engine/types';
import { ARENA_MISSION, BUSHES, CAMPS, CORE_POS, MAP, MAPS, MAP_H, MAP_W, POSTS, TOWER_POS, drillMap, enterMap, laneY, openSkyway } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { bodyOf, dist, kindOf, unitOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { SKYWAY, onSpan, spanEnd } from '../src/arena/skyway';
import { fromText, toText } from '../src/arena/snapshot';
import { review } from '../src/arena/tape';

const D = MAPS.stellar.skyway!, run = (a: ArenaState, sec: number) => { for (let i = 0; i < sec * 30 && !a.winner; i++) stepArena(a); };
const make = (seed = 3, more: Partial<Parameters<typeof createArena>[0]> = {}) => createArena({ hero: 'velo', seed, map: 'stellar', teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] }, ...more });
/** 컴퓨터를 모두 쉬게 하고, 고른 영웅만 그 자리에 세워 둔다 */
const still = (a: ArenaState) => { for (const h of a.heroes) h.ai = false; };
const hold = (a: ArenaState, who: number[], sec: number, until?: () => boolean) => { for (let i = 0; i < sec * 30 && !until?.(); i++) { a.heroes.forEach((h, n) => { const u = bodyOf(a, h); if (u && !who.includes(n)) { u.hp = u.stats.maxHp; u.pos.x = CORE_POS[h.side].x + 60 * (h.side === 'player' ? 1 : -1); } }); for (const n of who) { const u = bodyOf(a, a.heroes[n]); if (u) { u.hp = u.stats.maxHp; u.pos.x = D.at.x + (n < 3 ? -70 : 70); u.pos.y = D.at.y; } } stepArena(a); } };
const awake = (seed = 3) => { const a = make(seed); still(a); run(a, SKYWAY.wake + 0.2); expect(a.skyway!.phase).toBe('awake'); return a; };

describe('스텔라 브리지', () => {
  it('좌우와 위아래가 거울처럼 같다', () => {
    enterMap('stellar'); const m = { x: MAP_W }, near = (l: Vec2[], x: number, y: number) => l.some((p) => Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
    for (const p of TOWER_POS.player) expect(near(TOWER_POS.enemy, m.x - p.x, p.y)).toBe(true);
    for (const l of [BUSHES as Vec2[], CAMPS.map((c) => c.pos), POSTS as Vec2[]]) for (const p of l) expect(near(l, m.x - p.x, p.y), `${p.x},${p.y}`).toBe(true);
    for (const e of [null, 'player', 'enemy'] as const) for (const mir of [null, 'player', 'enemy'] as const) {
      if ((e === null) !== (mir === null) || e && e === mir) continue;
      openSkyway(e); const A = navOf(ARENA_MISSION)!; openSkyway(mir); const B = navOf(ARENA_MISSION)!; let bad = 0;
      for (let x = 60; x < MAP_W - 60; x += 24) for (let y = 40; y < MAP_H - 40; y += 24) if (blockedAt(A, { x, y }) !== blockedAt(B, { x: MAP_W - x, y })) bad++;
      expect(bad).toBeLessThan(90); // 길판의 칸(32)이 가운데에서 4 어긋난 만큼
    }
    openSkyway(null); expect(solidOf(ARENA_MISSION).length).toBeGreaterThan(0);
  });
  it('포탑·괴수·풀숲·길이 허공이나 바위에 막히지 않는다', () => {
    enterMap('stellar'); const n = navOf(ARENA_MISSION)!;
    for (const p of [...TOWER_POS.player, ...TOWER_POS.enemy, ...CAMPS.map((c) => c.pos), ...BUSHES, CORE_POS.player, CORE_POS.enemy, D.at]) expect(blockedAt(n, p), `${p.x},${p.y}`).toBe(false);
    for (let r = 0; r < MAP.roads.length; r++) for (let x = 320; x < MAP_W - 320; x += 20) for (const o of [-60, 0, 60]) expect(blockedAt(n, { x, y: laneY(r, x) + o }), `${r}:${x}`).toBe(false);
  });
  it('다리는 놓인 쪽만 건널 수 있고, 다른 전장에 갔다 와도 접힌 채로 연다', () => {
    enterMap('stellar'); const on = (e: Side): Vec2 => ({ x: (D.spans[e].x0 + D.spans[e].x1) / 2, y: D.mid }), shut = (e: Side) => blockedAt(navOf(ARENA_MISSION)!, on(e));
    expect([shut('player'), shut('enemy')]).toEqual([true, true]); openSkyway('enemy'); expect([shut('player'), shut('enemy')]).toEqual([true, false]);
    const way = findPath(navOf(ARENA_MISSION)!, D.at, { x: D.spans.enemy.x1 + 80, y: D.mid })!; expect(way.length).toBeGreaterThan(0); expect(Math.max(...way.map((p) => Math.abs(p.y - D.mid)))).toBeLessThan(140);
    enterMap('sylvan'); enterMap('stellar'); expect(shut('enemy')).toBe(true);
  });
  it('혼자 서 있으면 차지하고, 두 편이 함께 서면 멈추고, 떠나면 빛이 준다', () => {
    const a = awake(), s = a.skyway!; hold(a, [0], 2); expect(s.side).toBe('player'); expect(s.k).toBeGreaterThan(0.25); const k = s.k;
    hold(a, [0, 3], 1); expect(s.clash).toBe(true); expect(s.k).toBeCloseTo(k, 1);
    hold(a, [3], 0.5); expect(s.k).toBeLessThan(k); hold(a, [3], 1.5); expect(s.side).toBe('enemy');
    hold(a, [3], 10, () => s.phase === 'open'); expect(s.phase).toBe('open'); expect(s.side).toBe('enemy'); expect(spanEnd(s)).toBe('player'); expect(s.laid).toEqual([0, 1]);
  });
  it('다리가 놓이면 병사가 건너가 적의 포탑을 뒤에서 친다', () => {
    const a = awake(); hold(a, [0], 10, () => a.skyway!.phase === 'open'); const pack = a.b.units.filter((u) => a.info.get(u.uid)?.march); expect(pack.length).toBeGreaterThanOrEqual(4);
    const foe = a.b.units.filter((u) => u.side === 'enemy' && kindOf(a, u) === 'tower'), hp = new Map(foe.map((u) => [u.uid, u.hp])); let over = false, hit = false;
    for (let i = 0; i < 30 * 40 && !hit; i++) { stepArena(a); if (pack.some((u) => u.hp > 0 && onSpan(D, 'enemy', u.pos))) over = true; hit = pack.some((u) => u.hp > 0 && u.pos.x > D.spans.enemy.x1 && foe.some((t) => t.uid === u.targetUid || dist(t.pos, u.pos) < 260)); }
    expect(over).toBe(true); expect(hit).toBe(true); expect(hp.size).toBe(5);
  });
  it('다리가 접힐 때 위에 있던 영웅은 다치지 않고 가까운 땅으로 옮겨진다', () => {
    for (const x of [D.spans.enemy.x0 + 60, D.spans.enemy.x1 - 60]) {
      const a = awake(), s = a.skyway!; hold(a, [0], 10, () => s.phase === 'open'); a.b.units = a.b.units.filter((u) => ['tower', 'core', 'hero'].includes(kindOf(a, u))); const u = bodyOf(a, a.heroes[0])!, end = s.at;
      while (a.b.time < end - 0.05) { u.pos.x = x; u.pos.y = D.mid; u.hp = u.stats.maxHp; stepArena(a); } const hp = u.hp; run(a, 0.2);
      expect(s.phase).toBe('sleep'); expect(onSpan(D, 'enemy', u.pos)).toBe(false); expect(blockedAt(navOf(ARENA_MISSION)!, u.pos)).toBe(false); expect(Math.sign(u.pos.x - x)).toBe(x < (D.spans.enemy.x0 + D.spans.enemy.x1) / 2 ? -1 : 1); expect(u.hp).toBeGreaterThanOrEqual(hp);
      expect(s.at - a.b.time).toBeGreaterThan(SKYWAY.again - 1); expect(unitOf(a, u.uid)).toBeTruthy();
    }
  });
  it('컴퓨터끼리 붙어도 장치를 다투고, 아무도 허공과 바위에 끼지 않는다 (규칙 넷)', () => {
    let laid = 0; for (const [n, rule] of RULE_KEYS.entries()) {
      const a = createArena({ hero: 'velo', seed: 21 + n, auto: true, map: 'stellar', rule }), at = new Map<number, { x: number; y: number; t: number }>(), stuck: string[] = [], run = { n: 0 }; let inPit = new Map<number, number>();
      while (!a.winner && a.b.time < 420) {
        stepArena(a); if (++run.n % 5) continue; const nav = navOf(ARENA_MISSION)!, now = new Map<number, number>();
        for (const u of a.b.units) { const k = kindOf(a, u); if (!['melee', 'ranged', 'siege', 'hero'].includes(k)) continue; if (blockedAt(nav, u.pos)) now.set(u.uid, (inPit.get(u.uid) ?? 0) + 1);
          if (k !== 'hero') { const w = at.get(u.uid); if (!w || u.targetUid || dist(w, u.pos) > 12) at.set(u.uid, { ...u.pos, t: a.b.time }); else if (a.b.time - w.t > 4) stuck.push(`${rule} ${k} ${u.uid}번 ${Math.round(w.x)},${Math.round(w.y)}`); } }
        for (const v of now.values()) expect(v).toBeLessThan(12); inPit = now;
      }
      laid += a.skyway!.laid[0] + a.skyway!.laid[1]; expect(new Set(stuck).size, [...new Set(stuck)].join(' ')).toBeLessThan(3); expect(review(a, a.tape!, a.b.time).t).toBeGreaterThan(60);
    }
    expect(laid).toBeGreaterThan(5);
  }, 120000);
  it('다리가 놓인 채로 적어 두었다 되살려도 끝까지 같은 판이다', () => {
    const a = make(9, { auto: true }); while (a.skyway!.phase !== 'open') stepArena(a); run(a, 5); const text = toText(a); run(a, 60); createArena({ hero: 'velo', seed: 1, map: 'horizon' });
    const b = fromText(text); expect(MAP.id).toBe('stellar'); expect(b.skyway!.phase).toBe('open'); run(b, 60); expect(b.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])).toEqual(a.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])); expect(b.skyway).toEqual(a.skyway);
  }, 60000);
  it('연습 판에서도 되고, 다른 전장에는 장치가 없다', () => {
    expect([drillMap('sylvan'), drillMap('stellar')]).toEqual(['horizon', 'stellar']); const a = createArena({ hero: 'velo', seed: 1, map: 'stellar', practice: true }); expect(MAP.id).toBe('stellar'); const n = navOf(ARENA_MISSION)!;
    for (const h of a.heroes) { const u = bodyOf(a, h); if (u) expect(blockedAt(n, u.pos)).toBe(false); } hold(a, [0], SKYWAY.drill + SKYWAY.hold + 2, () => a.skyway!.phase === 'open'); expect(a.skyway!.phase).toBe('open');
    expect(createArena({ hero: 'velo', seed: 1, map: 'glacia' }).skyway).toBeUndefined();
  });
});
