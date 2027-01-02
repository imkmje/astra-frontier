import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import type { HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { REACHING, pickTarget } from '../src/arena/ai';
import { bodyOf, kindOf } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 가만히 서서 공격을 누른 사람: 곁에 적 병사 셋, 사거리 끝에서 gap 만큼 더 떨어진 곳에 적 영웅 하나 */
const scene = (me: HeroKey, gap: number, mobs = true) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'orr', 'bran'] } } as never); while (a.b.time < 35) stepArena(a);
  const fixed = ['hero', 'tower', 'core'], keep = mobs ? a.b.units.filter((u) => u.side === 'enemy' && ![...fixed, 'beast'].includes(kindOf(a, u))).slice(0, 3) : [];
  a.b.units = a.b.units.filter((u) => fixed.includes(kindOf(a, u)) || keep.includes(u)); for (const o of a.heroes) { o.ai = false; grown(a, o); const w = bodyOf(a, o); if (w) w.vel = { x: 0, y: 0 }; } // 옮겨 세운 영웅은 서 있다 (35초까지 걷던 속도가 남으면 달아나는 적으로 읽힌다)
  const h = a.heroes[0], u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos), v = bodyOf(a, a.heroes[3])!; u.pos = { ...s }; u.targetUid = null;
  for (const o of a.heroes.slice(1)) { const w = bodyOf(a, o)!; w.pos = { x: s.x - 900, y: s.y }; w.hp = w.stats.maxHp; } v.pos = { x: s.x + u.stats.attackRange + u.radius + v.radius + gap, y: s.y };
  keep.forEach((m, i) => { m.pos = { x: s.x + 60, y: s.y - 30 + i * 30 }; m.hp = m.stats.maxHp = 5000; }); h.attack = true; h.move = { x: 0, y: 0 }; h.focus = null;
  for (const o of a.b.units) (o as { seenAt?: number }).seenAt = a.b.time; return { u, v, keep, pick: () => pickTarget(a, h, u, 170) };
};

describe('공격을 누르고 서 있을 때', () => {
  for (const k of ['arae', 'velo'] as const) {
    it(`${k}: 영웅이 한참 떨어져 있으면 곁의 병사를 친다`, () => { const s = scene(k, 160); expect(s.keep.length).toBe(3); expect(s.keep).toContain(s.pick()); });
    it(`${k}: 한 걸음이면 닿을 영웅은 여전히 먼저다`, () => { const s = scene(k, REACHING.step - 25); expect(s.pick()).toBe(s.v); });
    it(`${k}: 곧 쓰러질 영웅에게는 조금 더 다가간다`, () => { const s = scene(k, REACHING.keen - 25); s.v.hp = s.u.stats.attackDamage; expect(s.pick()).toBe(s.v); });
    it(`${k}: 칠 것이 없으면 멀리 있는 영웅에게 다가간다`, () => { const s = scene(k, 160, false); expect(s.pick()).toBe(s.v); });
  }
});
