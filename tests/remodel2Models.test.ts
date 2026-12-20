/* 브란 병력 셋 · 레녹스 미사일 포대 · 아르케 산란충 새 모양: 자세마다 꼭짓점 수가 같고, 크기·삼각형 수가 예전 모양과 어울린다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as BRAN } from '../src/render3d/models/bran_units';
import { MODELS as LNX } from '../src/render3d/models/lennox_lancer';
import { MODELS as ARC } from '../src/render3d/models/arche_swarmling';
import { COMMANDER_MODELS as OLD } from '../src/render3d/commanderModels';
import { WALK_FRAMES } from '../src/render3d/frontierModels';
import { KNIGHT_STRIDE } from '../src/render3d/knightModel';

const MODELS = { ...BRAN, ...LNX, ...ARC };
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

describe('브란·레녹스·아르케 병력 새 모양', () => {
  for (const id of ['brn_rigger', 'brn_tinker', 'brn_scout', 'lnx_lancer', 'arc_swarmling']) {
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
  it('산란충은 떼로 나오므로 삼각형이 옛 모양의 2배를 넘지 않는다', () => {
    expect(stats(ARC.arc_swarmling(-1)).tris).toBeLessThanOrEqual(stats(OLD.arc_swarmling(-1)).tris * 2);
  });
  it('걷는 병력의 걸음 길이(KNIGHT_STRIDE)가 모델의 보폭 ÷ 딛는 비율과 같다', () => {
    expect(KNIGHT_STRIDE.brn_rigger).toBeCloseTo(0.5 / 0.62, 2);
    expect(KNIGHT_STRIDE.arc_swarmling).toBeCloseTo(0.44 / 0.6, 2);
  });
});
