import { describe, expect, it } from 'vitest';
import { blockedAt, navOf } from '../src/engine/nav';
import { ARENA_MISSION, MAP_H } from '../src/arena/map';
import { HERO_KEYS } from '../src/arena/heroes';
import { levelUp } from '../src/arena/practice';
import { bodyOf, cast, refreshHero } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

const make = () => { const a = createArena({ hero: 'velo', seed: 5, teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] } }); for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; } return a; };

describe('거친 상황', () => {
  it('여럿이 겹쳐 밀려도 바위 속이나 싸움터 밖으로 들어가지 않는다', () => {
    const nav = () => navOf(ARENA_MISSION)!;
    // 가운데 길 아래 바위의 윗변(y 700 언저리)과, 싸움터 맨 위 가장자리
    for (const spot of [{ x: 1390, y: 660 }, { x: 1950, y: 44 }]) {
      const a = make(), us = a.heroes.map((h) => bodyOf(a, h)!); expect(blockedAt(nav(), spot)).toBe(false);
      us.forEach((u, i) => { u.pos = { x: spot.x + (i % 3) * 3, y: spot.y + (i > 2 ? 2 : 0) }; });
      for (let n = 0; n < 60; n++) { stepArena(a); for (const u of us) { expect(blockedAt(nav(), u.pos), `${u.defId} ${u.pos.x | 0},${u.pos.y | 0}`).toBe(false); expect(u.pos.y).toBeGreaterThanOrEqual(40); expect(u.pos.y).toBeLessThanOrEqual(MAP_H - 40); } }
      // 그래도 겹친 몸은 서로 떨어진다
      expect(Math.max(...us.map((u) => u.pos.x)) - Math.min(...us.map((u) => u.pos.x))).toBeGreaterThan(20);
    }
  });
  it('연습 판에서 스킬을 기다리지 않고 이어 써도 몸집과 능력치가 겹겹이 불어나지 않는다', () => {
    for (const hero of HERO_KEYS) {
      const a = createArena({ hero, seed: 4, practice: true }), h = a.heroes[0]; for (let n = 0; n < 6; n++) stepArena(a); levelUp(a, 'max'); refreshHero(a, h);
      const u0 = bodyOf(a, h)!, was = { r: u0.radius, hp: u0.stats.maxHp, atk: u0.stats.attackDamage, v: u0.stats.moveSpeed, range: u0.stats.attackRange }; let most = 0;
      for (let n = 0; n < 600; n++) { if (n % 20 === 0) { h.cds = [0, 0, 0, 0]; const u = bodyOf(a, h); if (u) cast(a, h, n % 80 === 60 ? n / 20 % 3 : 3, { x: u.pos.x + 150, y: u.pos.y }); } stepArena(a); a.cues.length = 0; const u = bodyOf(a, h); if (u) most = Math.max(most, u.radius); }
      expect(most, `${hero} 가장 큰 몸집`).toBeLessThan(was.r * 2);
      for (let n = 0; n < 1800; n++) { stepArena(a); a.cues.length = 0; }
      const u = bodyOf(a, h)!; expect(u.radius, `${hero} 몸집`).toBeCloseTo(was.r, 3);
      for (const [k, x] of [['hp', u.stats.maxHp], ['atk', u.stats.attackDamage], ['v', u.stats.moveSpeed], ['range', u.stats.attackRange]] as const) if (Math.abs(x - was[k]) > was[k] * 0.35 + 1) throw new Error(`${hero} ${k} ${was[k]} → ${x}`);
    }
  }, 120000);
});
