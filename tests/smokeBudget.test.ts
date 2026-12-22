/** 5.78 연기·불꽃: 모양은 좋아져도 칠하는 넓이(기기 부담)는 5.77 보다 늘지 않는다 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FX } from '../src/mockup/fx';
import { CELL, puffAtlas } from '../src/render3d/puffs';

/** 5.77 을 같은 순서로 쟀을 때 7775. 휴대 기기에서 여유를 남기려고 그 4분의 3 을 한도로 삼는다 */
const LIMIT_AREA = 5800;
/** 같은 순서로 큰 폭발·대포·잔해 불을 내고 평균 넓이를 잰다 */
function meanArea(fx: Pick<FX, 'explosion' | 'muzzle' | 'fire' | 'update'>, area: () => number): number {
  const real = Math.random; let n = 4242, sum = 0;
  Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const p = new THREE.Vector3(0, 0.5, 0), d = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < 600; i++) {
    if (i % 90 === 0) fx.explosion(p, 1.2);
    if (i % 30 === 0) fx.muzzle(p, d, true);
    fx.fire(p, 1 / 60, 1); fx.update(1 / 60); sum += area();
  }
  Math.random = real; return sum / 600;
}

describe('5.78 연기와 불', () => {
  it('평균 넓이가 한도 안', () => {
    const fx = new FX(() => 0, 4), a = meanArea(fx, () => fx.smoke.area + fx.glow.area);
    expect(a).toBeLessThanOrEqual(LIMIT_AREA);
  });
  it('여덟 칸 모두 그림이 있고, 칸 가장자리는 비어 이웃 칸이 새지 않는다', () => {
    const t = puffAtlas().image as { data: Uint8Array; width: number; height: number };
    for (let c = 0; c < 8; c++) {
      const ox = (c % 4) * 128, oy = (c >> 2) * 128, at = (x: number, y: number) => t.data[((oy + y) * t.width + ox + x) * 4 + 3];
      let max = 0; for (let i = 0; i < 128 * 128; i++) max = Math.max(max, at(i % 128, i >> 7));
      expect(max, `칸 ${c}`).toBeGreaterThan(c === CELL.soft ? 60 : 150);
      for (let i = 0; i < 128; i++) for (const v of [at(i, 0), at(i, 127), at(0, i), at(127, i)]) expect(v).toBeLessThan(6);
    }
  });
});
