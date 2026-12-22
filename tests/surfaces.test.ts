/** 5.73 병력 표면: 재질마다 알맞은 결을 고르고, 두 번 입혀 밝아지지 않는다 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dressSurface, surfaceOf, surfaceTexture, type Surface } from '../src/render3d/surfaces';

const mat = (o: THREE.MeshStandardMaterialParameters, u: object = {}) => Object.assign(new THREE.MeshStandardMaterial({ flatShading: true, ...o }), { userData: { kit: true, ...u } });
describe('병력 표면', () => {
  it('재료에 맞는 결을 고른다', () => {
    expect(surfaceOf(mat({ metalness: 0.7, roughness: 0.4 }))).toBe('plate');
    expect(surfaceOf(mat({ metalness: 0.9, roughness: 0.2 }))).toBe('steel');
    expect(surfaceOf(mat({ metalness: 0, roughness: 0.9 }))).toBe('cloth');
    expect(surfaceOf(mat({ metalness: 0.9, roughness: 0.2, side: THREE.DoubleSide }))).toBe('cloth');
    expect(surfaceOf(mat({ metalness: 0, roughness: 0.6 }, { surface: 'hide' }))).toBe('hide');
  });
  it('빛나거나 비치거나 빼기로 한 재질은 건드리지 않는다', () => {
    expect(surfaceOf(mat({ emissive: 0xffffff, emissiveIntensity: 2 }))).toBeNull();
    expect(surfaceOf(mat({ transparent: true }))).toBeNull();
    expect(surfaceOf(mat({}, { noPanels: true }))).toBeNull();
  });
  it('복사한 재질에 다시 입혀도 색이 더 밝아지지 않고 무늬 좌표는 새로 깐다', () => {
    const m = mat({ color: 0x808080, metalness: 0, roughness: 0.9 }), g = () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    dressSurface(m, [g()], 2);
    const c = m.clone(), before = c.color.r, geo = g(), uv = geo.attributes.uv;
    dressSurface(c, [geo], 2);
    expect(c.color.r).toBe(before);
    expect(geo.attributes.uv).not.toBe(uv);
  });
  it('무늬를 입혀도 평균 밝기가 ±12% 안에서 유지된다', () => {
    for (const k of ['plate', 'steel', 'cloth', 'hide', 'gem'] as Surface[]) {
      const d = surfaceTexture(k).image.data as Uint8Array; let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] / 255;
      const m = mat({ color: 0xffffff }, { surface: k }); dressSurface(m, [], 1);
      expect(Math.abs((s / (d.length / 4)) * m.color.r - 1), k).toBeLessThan(0.12);
    }
  });
});
