import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { shadeModel } from '../src/render3d/frontierModels';
import { COMMANDER_MODELS } from '../src/render3d/commanderModels';

describe('기원·사령관 모델 명암 (3.42)', () => {
  it('바탕 재질엔 아래 어둡고 위 밝은 정점 색을 넣고, 빛나는 부품은 건드리지 않는다', () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ color: 0x8080a0, flatShading: true }));
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 2.5 }));
    g.add(body, glow);
    shadeModel(g);
    expect((body.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    expect(glow.geometry.attributes.color).toBeUndefined();
    const pos = body.geometry.attributes.position, col = body.geometry.attributes.color;
    let lo = 0, hi = 0, nLo = 0, nHi = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0) { lo += col.getX(i); nLo++; } else { hi += col.getX(i); nHi++; }
    }
    expect(hi / nHi).toBeGreaterThan(lo / nLo);
  });
  it('사령관 전용 모델 전부에 써도 깨지지 않는다', () => {
    for (const [id, build] of Object.entries(COMMANDER_MODELS)) {
      const g = build(0);
      expect(() => shadeModel(g), id).not.toThrow();
    }
  });
});
