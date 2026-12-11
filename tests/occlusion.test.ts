import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { occlude } from '../src/render3d/occlusion';

/** 면 방향(법선 y)으로 골라 평균 밝기 */
const avg = (m: THREE.Mesh, pick: (ny: number) => boolean) => {
  const c = m.geometry.attributes.color as THREE.BufferAttribute, p = m.geometry.attributes.normal as THREE.BufferAttribute;
  let s = 0, n = 0;
  for (let i = 0; i < c.count; i++) if (pick(p.getY(i))) { s += c.getX(i); n++; }
  return s / n;
};

describe('틈새 그늘 (4.36)', () => {
  it('위에 다른 부품이 얹힌 면·바닥에 닿은 면은 어둡고, 열린 윗면은 밝다', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const base = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), mat); base.position.y = 0.5; root.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 1.5), mat); top.position.y = 1.5; root.add(top);
    occlude(root);
    const baseTop = avg(base, (ny) => ny > 0.9), baseBottom = avg(base, (ny) => ny < -0.9), topTop = avg(top, (ny) => ny > 0.9);
    expect(topTop).toBeGreaterThan(0.9);
    expect(baseBottom).toBeLessThan(0.5);
    expect(baseTop).toBeLessThan(topTop);
    expect(mat.vertexColors).toBe(true);
  });
  it('빛나는 부품·투명 부품은 건드리지 않는다', () => {
    const root = new THREE.Group();
    const glow = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 3 }));
    root.add(glow);
    occlude(root);
    expect(glow.geometry.attributes.color).toBeUndefined();
  });
});
