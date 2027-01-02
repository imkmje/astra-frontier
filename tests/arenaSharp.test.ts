/** 작은 화면의 선명도 (sharp.ts): 휴대폰은 더 촘촘히 그리고, 한 번 낮춘 선명도가 그대로 굳지 않는다 */
import { describe, expect, it } from 'vitest';
import { SHARP, grainOf, tuneOf } from '../src/arena/sharp';
import { PACE, Pacer } from '../src/render3d/pacer';

const play = (p: Pacer, fps: number, sec: number): void => { for (let t = 0; t < sec; t += 1 / fps) p.tick(1 / fps); };
describe('작은 화면의 선명도', () => {
  it('아이패드와 탭은 그대로이고, 휴대폰은 더 촘촘히 그린다. 가장 낮춰도 점 하나가 화면 점 1.3분의 1보다 굵지 않다', () => {
    expect(grainOf(1376, 1032)).toBe(1); expect(grainOf(1480, 924)).toBe(1); expect(grainOf(1180, 820)).toBe(1); expect(grainOf(956, 440)).toBe(SHARP.most); expect(grainOf(0, 0)).toBe(SHARP.most);
    const least = Math.min(2, 1.5 * grainOf(956, 440)) * tuneOf(956, 440).floor; expect(least).toBeGreaterThanOrEqual(1.3); expect(1.5 * PACE.floor).toBeLessThan(1);
    expect(956 * 440 * 2 * 2).toBeLessThan(1376 * 1032 * 1.5 * 1.5); // 가장 촘촘할 때도 아이패드보다 칠할 점이 적다
  });
  it('초당 56장면 안팎이면 낮췄던 선명도를 되돌린다. 예전 문턱은 그대로 굳는다', () => {
    const old = new Pacer(0.63); play(old, 56, 90); expect(old.scale).toBeCloseTo(0.63);
    const now = new Pacer(0.65); now.pace = tuneOf(956, 440); play(now, 56, 90); expect(now.scale).toBe(1);
  });
  it('정말 느리면 여전히 낮추되 새 바닥에서 멈춘다', () => {
    const p = new Pacer(1); p.pace = tuneOf(956, 440); let t = 0; for (let i = 0; i < 4000; i++) { const f = 30 + 12 * (1 - p.scale) / 0.35; t += 1 / f; p.tick(1 / f); } expect(t).toBeGreaterThan(60); expect(p.scale).toBeGreaterThanOrEqual(0.65 - 1e-9); expect(p.scale).toBeLessThan(0.75);
  });
});
