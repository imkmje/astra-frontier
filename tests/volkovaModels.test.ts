/* 볼코바 병력 새 모양 (떠 있는 마디형): 자세마다 꼭짓점 수가 같고, 크기·삼각형 수가 예전 모양과 어울린다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS } from '../src/render3d/models/volkova_units';
import { COMMANDER_MODELS as OLD } from '../src/render3d/commanderModels';
import { WALK_FRAMES } from '../src/render3d/frontierModels';

function stats(g: THREE.Object3D) {
  let verts = 0, tris = 0, parts = 0;
  g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const p = m.geometry.attributes.position; parts++; verts += p.count;
    tris += (m.geometry.index ? m.geometry.index.count : p.count) / 3;
  });
  const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3());
  return { verts, tris, parts, w: Math.max(s.x, s.z), h: b.max.y, low: b.min.y };
}

describe('볼코바 병력 새 모양', () => {
  for (const id of ['vk_warden', 'vk_frame', 'vk_beam']) {
    it(`${id}: 서기·걷기 자세의 꼭짓점 수가 모두 같다 (자세 섞기)`, () => {
      const base = stats(MODELS[id](-1));
      for (let i = 0; i < WALK_FRAMES; i++) {
        const s = stats(MODELS[id](i / WALK_FRAMES));
        expect([s.parts, s.verts]).toEqual([base.parts, base.verts]);
        expect(s.low).toBeGreaterThan(-0.1);
      }
    });
    it(`${id}: 위에서 본 폭·키가 예전과 비슷하고, 삼각형은 예전의 2배 이내`, () => {
      const a = stats(MODELS[id](-1)), o = stats(OLD[id](-1));
      expect(a.w / o.w).toBeGreaterThan(0.8); expect(a.w / o.w).toBeLessThan(1.2);
      expect((a.h / a.w) / (o.h / o.w)).toBeLessThan(1.3);
      expect(a.tris).toBeLessThanOrEqual(o.tris * 2);
    });
  }
});
