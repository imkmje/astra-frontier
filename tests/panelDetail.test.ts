import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { projectUV, wantsPanels } from '../src/render3d/panelDetail';

describe('장갑 무늬 (4.35)', () => {
  it('칠한 금속에만 입히고 빛·투명·전용 질감·갑각은 건드리지 않는다', () => {
    const grime = new THREE.Texture(); grime.userData.grime = true;
    expect(wantsPanels(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, map: grime, roughness: 0.5 }))).toBe(true);
    expect(wantsPanels(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }))).toBe(false);          // 우주선 등 제 그림
    expect(wantsPanels(new THREE.MeshStandardMaterial({ emissive: 0x7fd6e8, emissiveIntensity: 2.6 }))).toBe(false);
    expect(wantsPanels(new THREE.MeshStandardMaterial({ transparent: true }))).toBe(false);
    expect(wantsPanels(new THREE.MeshStandardMaterial({ roughness: 0.95 }))).toBe(false);                   // 고무
    const kit = new THREE.MeshStandardMaterial(); kit.userData.kit = true;
    expect(wantsPanels(kit)).toBe(false);
    const chitin = new THREE.MeshStandardMaterial(); chitin.userData.chitin = true;
    expect(wantsPanels(chitin)).toBe(false);
  });
  it('윗면은 x·z, 옆면은 높이 방향으로 무늬를 깐다', () => {
    const g = new THREE.BoxGeometry(4, 2, 2).toNonIndexed();
    projectUV(g, 2);
    const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      expect(Number.isFinite(uv.getX(i))).toBe(true);
      // 윗면(+y) 꼭짓점: u = x / 2
      if (i >= 12 && i < 18) expect(uv.getX(i)).toBeCloseTo(p.getX(i) / 2);
    }
  });
});
