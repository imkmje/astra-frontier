import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COMMANDER_MODELS } from '../src/render3d/commanderModels';

describe("거신 '무쇠 어미' 새 모양 (4.41)", () => {
  it('걸음 자세마다 부품이 충분하고, 키가 예전보다 크다', () => {
    for (const ph of [-1, 0, 0.25, 0.5]) {
      const g = COMMANDER_MODELS.brn_colossus(ph);
      let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; });
      expect(n).toBeGreaterThan(60);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.max.y).toBeGreaterThan(5);
      expect(box.min.y).toBeGreaterThan(-0.2);
    }
  });
});
