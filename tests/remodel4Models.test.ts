/* 항성 기원(헬리아·아스테르·녹스) · 그리트 병력 새 모양: 자세마다 부품·꼭짓점 수가 같고, 크기·삼각형 수가 예전 모양과 어울린다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as STELLAR } from '../src/render3d/models/stellar_units';
import { MODELS as GRIT } from '../src/render3d/models/grit_units';
import { COMMANDER_MODELS as OLD } from '../src/render3d/commanderModels';
import { buildOriginModel } from '../src/render3d/originModels';
import * as F from '../src/render3d/frontierModels';
import { KNIGHT_STRIDE } from '../src/render3d/knightModel';

(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const MODELS = { ...STELLAR, ...GRIT };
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
const origin = (kit: 'stellar' | 'scrap', kind: string) => () => { const o = buildOriginModel(kit, kind, -1, 0xffd75e)!; return 'group' in o ? o.group : o.vehicle.root; };
/** 예전에 화면에 나오던 모양 (기원 공용 모델 · 공용 드론/자주포 · 사령관 모델) */
const BEFORE: Record<string, () => THREE.Object3D> = {
  hel_ray: origin('stellar', 'soldier'), hel_skiff: origin('stellar', 'apc'), ast_warden: origin('stellar', 'apc'),
  ast_spotter: () => F.buildDrone(), ast_mortar: () => F.buildArtillery().root,
  grt_scrapper: origin('scrap', 'soldier'), grt_hulk: origin('scrap', 'walker'), nox_corona: () => OLD.nox_corona(-1),
};
/** 옛 드론은 땅에 붙여 짓고 게임이 띄웠다 → 새 모양은 스스로 떠 있어 키 비율을 견주지 않는다 */
const NO_RATIO = new Set(['ast_spotter']);

describe('항성·그리트 병력 새 모양', () => {
  for (const id of Object.keys(BEFORE)) {
    it(`${id}: 서기·걷기 자세의 부품·꼭짓점 수가 모두 같고 땅 아래로 꺼지지 않는다 (자세 섞기)`, () => {
      const base = stats(MODELS[id](-1));
      for (let i = 0; i < F.WALK_FRAMES; i++) {
        const s = stats(MODELS[id](i / F.WALK_FRAMES));
        expect([s.parts, s.verts]).toEqual([base.parts, base.verts]);
        expect(s.low).toBeGreaterThan(-0.1);
      }
    });
    it(`${id}: 위에서 본 폭이 예전 ±15% 안, 키 비율이 어울리고, 삼각형은 예전의 2배 이내 또는 3000 이하`, () => {
      const a = stats(MODELS[id](-1)), o = stats(BEFORE[id]());
      expect(a.w / o.w).toBeGreaterThan(0.85); expect(a.w / o.w).toBeLessThan(1.15);
      if (!NO_RATIO.has(id)) {
        expect((a.h / a.w) / (o.h / o.w)).toBeLessThan(1.3);
        expect((a.h / a.w) / (o.h / o.w)).toBeGreaterThan(0.7);
      }
      expect(a.tris <= o.tris * 2 || a.tris <= 3000).toBe(true);
    });
  }
  it('같은 모델을 쓰던 태양 범선과 갑판 방패병이 이제 서로 다르다', () => {
    expect(stats(MODELS.hel_skiff(-1)).verts).not.toBe(stats(MODELS.ast_warden(-1)).verts);
  });
  it('고철 거인의 걸음 길이(KNIGHT_STRIDE)가 모델의 보폭 ÷ 딛는 비율과 같다', () => {
    expect(KNIGHT_STRIDE.grt_hulk).toBeCloseTo(1.3 / 0.62, 1);
  });
});
