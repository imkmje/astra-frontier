import { describe, expect, it } from 'vitest';
import { REST } from '../src/arena/diary';
import { levelSpot } from '../src/arena/gradefx';
import type { HeroKey } from '../src/arena/heroes';
import { FOUNTAIN_R, HAVEN_BLOCKS, HAVEN_POS, MAPS, MAP_W, enterMap, type MapId } from '../src/arena/map';
import { bodyOf, cast, dist, give, hurt, kindOf, recall, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';

const run = (a: ArenaState, sec: number) => { for (let i = 0; i < sec * 30 && !a.winner; i++) stepArena(a); };
const from = (hero: number | null, uid: number | null) => ({ hero, uid });
/** 영웅만 남겨 서로 떨어뜨려 두고 아무도 스스로 움직이지 않는다 */
const field = (me: HeroKey, foe: HeroKey = 'halvar', mates: HeroKey[] = ['velo', 'lennox']) => {
  const a = createArena({ hero: me, seed: 9, map: 'horizon', teams: { player: [me, ...mates], enemy: [foe, 'bran', 'ion'] } }); run(a, 0.2); a.nextWave = 1e9;
  for (const h of a.heroes) { h.ai = false; give(a, h, 1e4, 0); } a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)!));
  a.heroes.forEach((h, i) => { const u = bodyOf(a, h)!; u.pos = { x: MAP_W / 2 + (i < 3 ? -1200 : i === 3 ? 60 : 900), y: 420 + (i % 3) * 60 }; u.hp = u.stats.maxHp; }); run(a, 0.05); return a;
};
const freeze = (a: ArenaState) => { const f = bodyOf(a, a.heroes[3])!, u = bodyOf(a, a.heroes[0])!, x = u.pos.x; u.pos.x = f.pos.x - 180; expect(cast(a, a.heroes[0], 3, f.pos)).toBe(true); const s = a.info.get(f.uid)!.still!; expect(s).toBeTruthy();
  u.pos.x = x; /* 곁에 두면 저절로 평타를 친다 */ return { f, s }; };

describe('오르의 멈춘 시간: 쌓인 피해의 몫', () => {
  it('저마다 때린 만큼 제 몫이 되고, 전체 피해는 그대로다', () => {
    const a = field('orr'), [me, m1, m2] = a.heroes, { f, s } = freeze(a), hp = f.hp, was = a.heroes.map((h) => h.dealt), orr = s.bank[0].dmg;
    hurt(a, f, 90, from(1, m1.uid)); hurt(a, f, 40, { ...from(2, m2.uid), basic: true }); expect(s.bank).toHaveLength(3); expect(f.hp).toBe(hp); expect(s.bank[0]).toMatchObject({ hero: 0, dmg: orr });
    const got = s.bank.map((p) => p.dmg); run(a, 1.6); const d = [me, m1, m2].map((h, i) => h.dealt - was[i]); expect(d.every((x) => x > 0)).toBe(true);
    expect(d[1] / d[2]).toBeCloseTo(got[1] / got[2], 1); expect(d[0]).toBeGreaterThan(0); expect(Math.abs(d[0] + d[1] + d[2] - (hp - f.hp))).toBeLessThan(hp * 0.02 + 1);
  });
  it('때린 차례대로 들어가 체력을 다 깎은 영웅의 처치가 되고, 함께 때린 영웅은 도움을 받는다', () => {
    for (const [more, kills] of [[0, [1, 0, 0]], [60, [0, 0, 1]]] as const) {
    const a = field('orr'), { f, s } = freeze(a), [me, m1, m2] = a.heroes; f.hp = more ? s.bank[0].dmg * 1.2 + more : 30; hurt(a, f, 20, from(1, m1.uid)); hurt(a, f, 500, from(2, m2.uid)); hurt(a, f, 5, from(null, null)); run(a, 1.6);
    expect(a.heroes[3].deaths).toBe(1); expect([me.kills, m1.kills, m2.kills]).toEqual(kills); expect(me.assists + m1.assists + m2.assists).toBe(2);
    }
  });
  it('판 기록에는 내 평타와 스킬이 따로 남고, 남의 몫은 섞이지 않는다', () => {
    const a = field('orr'), me = a.heroes[0], { f } = freeze(a), D = a.diary!, was = D.dmg.map((l) => l[0]), hits = [...D.hits];
    hurt(a, f, 70, { ...from(0, me.uid), basic: true }); hurt(a, f, 300, from(1, a.heroes[1].uid)); expect(D.dmg.map((l) => l[0])).toEqual(was); expect(D.hits[0]).toBe(hits[0] + 1);
    const dealt = me.dealt; run(a, 1.6); const add = D.dmg.map((l, i) => l[0] - was[i]); expect(add[0]).toBeGreaterThan(0); expect(add[4]).toBeGreaterThan(0); expect(add[REST]).toBeCloseTo(0); expect(add[0] + add[4]).toBeCloseTo(me.dealt - dealt); expect(D.hits[0]).toBe(hits[0] + 1);
  });
  it('미로는 쌓인 피해를 한 번에 흘리고, 멈춘 채로 저장했다 되살려도 같다', () => {
    const z = field('orr', 'miro'), q = freeze(z), hp = q.f.hp; hurt(z, q.f, 200, from(1, z.heroes[1].uid)); z.heroes[3].slipAt = 0; expect(q.s.bank.length).toBeGreaterThan(0); run(z, 1.6); expect(q.f.hp).toBeGreaterThanOrEqual(hp - 1);
    const a = field('orr'), { f } = freeze(a); hurt(a, f, 90, from(1, a.heroes[1].uid)); const b = fromText(toText(a)); run(a, 1.6); run(b, 1.6); expect(b.heroes.map((h) => h.dealt)).toEqual(a.heroes.map((h) => h.dealt));
  });
});

describe('쉼터의 상점과 샘', () => {
  const ids = Object.keys(MAPS) as MapId[];
  it('좌우 어디서나 서는 자리를 막지 않고, 둘 사이로 몸집 큰 영웅도 지나간다', () => {
    for (const id of ids) {
      enterMap(id); expect(HAVEN_BLOCKS).toHaveLength(4);
      for (const [n, side] of (['player', 'enemy'] as const).entries()) {
        const c = HAVEN_POS[side], d = side === 'player' ? 1 : -1, [shop, spring] = HAVEN_BLOCKS.slice(n * 2, n * 2 + 2);
        const spots = [{ x: 0, y: 0 }, ...[-70, 0, 70].map((y) => ({ x: 35 * d, y })), ...[-55, 55].map((y) => ({ x: 0, y })), ...[-90, 90].map((y) => ({ x: 35 * d, y }))]; // 한가운데, 되살아나는 자리, 컴퓨터가 쉬는 자리, 연습 판의 짝
        for (const p of spots) for (const b of [shop, spring]) expect(dist({ x: c.x + p.x, y: c.y + p.y }, b.pos), `${id} ${side} ${p.x},${p.y}`).toBeGreaterThan(b.radius + 13 + 4);
        expect(dist(shop.pos, spring.pos) - shop.radius - spring.radius, `${id} ${side}`).toBeGreaterThanOrEqual(2 * (20 + 4)); for (const b of [shop, spring]) expect(dist(b.pos, c)).toBeLessThan(FOUNTAIN_R * 1.2);
      }
    }
  });
  it('영웅은 모형 속에 들어가지 못하고, 어느 쪽에서 걸어와도 쉼터 한가운데에 닿는다', () => {
    for (const id of ids) {
      const a = createArena({ hero: 'velo', seed: 3, map: id }); a.nextWave = 1e9; for (const h of a.heroes) h.ai = false; const h = a.heroes[0], c = HAVEN_POS.player; run(a, 0.1);
      for (let k = 0; k < 16; k++) {
        const w = k / 16 * Math.PI * 2, u = bodyOf(a, h)!, p = { x: c.x + Math.cos(w) * 290, y: c.y + Math.sin(w) * 290 }; if (p.x < 60 || p.y < 60) continue; u.pos = p; let near = 1e9, deep = 0;
        for (let i = 0; i < 30 * 5; i++) { const l = dist(u.pos, c); near = Math.min(near, l); if (l < 15) break; h.move = { x: (c.x - u.pos.x) / l, y: (c.y - u.pos.y) / l }; stepArena(a); for (const b of HAVEN_BLOCKS) deep = Math.max(deep, b.radius + u.radius - dist(u.pos, b.pos)); }
        expect(near, `${id} ${k}`).toBeLessThan(20); expect(deep, `${id} ${k}`).toBeLessThan(2); h.move = { x: 0, y: 0 };
      }
    }
  });
  it('귀환하면 되살아나는 자리에 그대로 서고, 컴퓨터 영웅은 쉼터를 나와 싸우러 간다', () => {
    for (const id of ids) {
      const a = createArena({ hero: 'velo', seed: 3, map: id }); a.heroes[0].ai = false; run(a, 40);
      for (const h of a.heroes.slice(1)) { const u = bodyOf(a, h); if (u) expect(dist(u.pos, HAVEN_POS[h.side]), `${id} ${h.def.key}`).toBeGreaterThan(FOUNTAIN_R); }
      const u = bodyOf(a, a.heroes[0])!; u.pos = { x: HAVEN_POS.player.x + 700, y: HAVEN_POS.player.y + 330 }; u.hp = u.stats.maxHp; expect(recall(a, a.heroes[0])).toBe(true); run(a, 5.4); const at = { ...bodyOf(a, a.heroes[0])!.pos }; expect(dist(at, HAVEN_POS.player)).toBeLessThan(90); run(a, 0.5); expect(dist(at, bodyOf(a, a.heroes[0])!.pos)).toBeLessThan(3);
    }
  }, 60000);
});

describe('레벨 글의 자리', () => {
  const foot = { x: 300, y: 300 };
  it('비어 있으면 발밑, 본진 이름과 겹치면 비켜 서고, 화면 밖으로 나가지 않는다', () => {
    expect(levelSpot(foot, 160, 48, [], 1180)).toEqual({ x: 300, y: 306 }); const core = { x0: 220, x1: 400, y0: 300, y1: 350 }, q = levelSpot(foot, 160, 48, [core], 1180); expect(q.x - 84).toBeGreaterThan(300); expect(q.y + 48).toBeLessThan(300);
    const r = levelSpot({ x: 1100, y: 300 }, 160, 48, [{ x0: 1020, x1: 1180, y0: 300, y1: 350 }], 1180); expect(r.x).toBeLessThan(1100);
  });
});
