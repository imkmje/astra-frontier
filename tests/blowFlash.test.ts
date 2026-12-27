/** 5.150.1 몸으로 내리친 자리는 폭탄처럼 하얗게 번쩍이지 않는다 */
import { expect, it } from 'vitest';
import { explosionFx } from '../src/engine/fx';
import type { BattleState } from '../src/engine/types';

const state = () => ({ particles: [], sounds: [], shake: 0, rng: 7, rngState: 7, seed: 7, time: 0 }) as unknown as BattleState;
it('내리친 번쩍임에만 표시가 붙고, 전투의 우연(난수)은 그대로다', () => {
  const a = state(), b = state();
  explosionFx(a, { x: 0, y: 0 }, 40, '#fff', false, false); explosionFx(b, { x: 0, y: 0 }, 40, '#fff', false, true);
  expect(a.particles.some((p) => p.blow)).toBe(false);
  expect(b.particles.filter((p) => p.blow).map((p) => p.kind)).toEqual(['flash']);
  const c = state(); explosionFx(c, { x: 0, y: 0 }, 40, '#fff', false, 'soft');
  expect(new Set(c.particles.filter((p) => p.blow).map((p) => p.kind))).toEqual(new Set(['flash', 'smoke']));
  expect(c.rngState).toBe(a.rngState); expect(c.particles.map((p) => p.pos)).toEqual(a.particles.map((p) => p.pos));
  expect(b.particles.map(({ blow: _, color: __, ...p }) => p)).toEqual(a.particles.map(({ color: _, ...p }) => p));
});
