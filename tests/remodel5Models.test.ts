/* 묶음 5: 로건 포격차 · 로코 장갑 객차 · 마그나 견인차 · 아이언클레드 수리 드론 · 린네아 쇄빙 전차 · 이온 결 수호체 · 실라 거미 넷 새 모양 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as LGN } from '../src/render3d/models/logan_howitzer';
import { MODELS as LC } from '../src/render3d/models/loco_railcar';
import { MODELS as MAG } from '../src/render3d/models/magna_tow';
import { MODELS as ICL } from '../src/render3d/models/ironclad_drone';
import { MODELS as LIN } from '../src/render3d/models/linnea_breaker';
import { MODELS as ION } from '../src/render3d/models/ion_warden';
import { MODELS as SL, SILLA_STRIDE } from '../src/render3d/models/silla_units';
import { COMMANDER_MODELS as OLD } from '../src/render3d/commanderModels';
import { WALK_FRAMES } from '../src/render3d/frontierModels';
import { KNIGHT_STRIDE } from '../src/render3d/knightModel';

const MODELS = { ...LGN, ...LC, ...MAG, ...ICL, ...LIN, ...ION, ...SL };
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

describe('묶음 5 병력 새 모양', () => {
  const ids = ['lgn_ironHowitzer', 'lc_railcar', 'mag_tow', 'icl_repairDrone', 'lin_breaker', 'ion_warden', 'sl_spinner', 'sl_webber', 'sl_cocoon', 'sl_weaver'];
  it('열 병력 모두 새 모양이 있다', () => { expect(Object.keys(MODELS).sort()).toEqual(ids.slice().sort()); });
  for (const id of ids) {
    it(`${id}: 서기·걷기 자세의 부품·꼭짓점 수가 모두 같고 땅 아래로 꺼지지 않는다 (자세 섞기)`, () => {
      const base = stats(MODELS[id](-1));
      for (let i = 0; i < WALK_FRAMES; i++) {
        const s = stats(MODELS[id](i / WALK_FRAMES));
        expect([s.parts, s.verts]).toEqual([base.parts, base.verts]);
        expect(s.low).toBeGreaterThan(-0.1);
      }
    });
    it(`${id}: 위에서 본 폭이 예전 ±15% 안, 키 비율이 어울리고, 삼각형은 예전의 2배 이내 또는 3000 이하`, () => {
      const a = stats(MODELS[id](-1)), o = stats(OLD[id](-1));
      expect(a.w / o.w).toBeGreaterThan(0.85); expect(a.w / o.w).toBeLessThan(1.15);
      expect((a.h / a.w) / (o.h / o.w)).toBeLessThan(1.3);
      expect((a.h / a.w) / (o.h / o.w)).toBeGreaterThan(0.7);
      expect(a.tris <= o.tris * 2 || a.tris <= 3000).toBe(true);
    });
  }
  it('실라 거미의 걸음 길이(KNIGHT_STRIDE)가 모델의 보폭 × 크기 ÷ 딛는 비율과 같다', () => {
    for (const [id, v] of Object.entries(SILLA_STRIDE)) expect(KNIGHT_STRIDE[id]).toBeCloseTo(v, 1);
  });
});
