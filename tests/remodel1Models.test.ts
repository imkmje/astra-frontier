/* 모르간·케일 병력 새 모양: 자세마다 꼭짓점 수가 같고, 몸집 비율·삼각형 수가 예전 모양과 어울린다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as MRG } from '../src/render3d/models/morgan_units';
import { MODELS as HLV } from '../src/render3d/models/halvar_units';
import { frostBody, FROST_BOREA, FROST_SKADI } from '../src/render3d/frostKit';
import { WALK_FRAMES } from '../src/render3d/frontierModels';

const MODELS = { ...MRG, ...HLV };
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
/**
 * 예전 모양(게임에서 쓰던 공용 모델)의 잰 값: 보행기 = 공용 보행 기계(키 8, 폭 5.15, 삼각형 8818),
 * 공병 = 공용 보병 로봇(키 1.7, 삼각형 2400), 전차 = 공용 전차(폭 13.44, 키 5.62, 삼각형 4334),
 * 서리족 보병 = 공용 보병 + 얼음 장식(키 2.04, 삼각형 약 600)
 */
const OLD: Record<string, { h: number; w: number; tris: number }> = {
  mrg_sentry: { h: 8, w: 5.15, tris: 8818 }, mrg_bastion: { h: 8, w: 5.15, tris: 8818 }, mrg_flameTank: { h: 5.62, w: 13.44, tris: 4334 },
  mrg_engineer: { h: 1.7, w: 0.96, tris: 2400 }, hlv_spear: { h: 2.04, w: 1.62, tris: 600 }, hlv_javelin: { h: 2.04, w: 1.62, tris: 600 }, hlv_shield: { h: 2.04, w: 1.62, tris: 600 },
};
const SOLDIER = new Set(['mrg_engineer', 'hlv_spear', 'hlv_javelin', 'hlv_shield']);

describe('모르간·케일 병력 새 모양', () => {
  for (const id of Object.keys(OLD)) {
    it(`${id}: 서기·걷기 자세의 꼭짓점 수가 모두 같다 (자세 섞기)`, () => {
      const base = stats(MODELS[id](-1));
      for (let i = 0; i < WALK_FRAMES; i++) {
        const s = stats(MODELS[id](i / WALK_FRAMES));
        expect([s.parts, s.verts]).toEqual([base.parts, base.verts]);
        expect(s.low).toBeGreaterThan(-0.1);
      }
    });
    it(`${id}: 몸집 비율이 예전과 어울리고, 삼각형은 예전의 2배 이내 또는 3000 이하`, () => {
      const a = stats(MODELS[id](-1)), o = OLD[id];
      // 보병은 실제 크기로 그리므로 키가 예전과 비슷해야 하고, 기계는 위에서 본 폭으로 맞추므로 키/폭 비율을 본다
      if (SOLDIER.has(id)) { expect(a.h / o.h).toBeGreaterThan(0.85); expect(a.h / o.h).toBeLessThan(1.2); }
      else { const r = (a.h / a.w) / (o.h / o.w); expect(r).toBeGreaterThan(0.55); expect(r).toBeLessThan(1.3); }
      expect(a.tris <= o.tris * 2 || a.tris <= 3000).toBe(true);
    });
  }
  it('서리족 공용 몸은 다른 옷 색(보레아·스카디)으로도 지을 수 있다', () => {
    for (const look of [FROST_BOREA, FROST_SKADI]) {
      const g = new THREE.Group(); const b = frostBody(g, 0.25, { head: 'hood' }, look);
      b.arm(1, new THREE.Vector3(0.35, 1.2, 0.15)); b.arm(-1, new THREE.Vector3(0.5, 1.25, -0.05));
      const s = stats(g); expect(s.h).toBeGreaterThan(1.7); expect(s.h).toBeLessThan(2.2);
    }
  });
});
