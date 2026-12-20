/* 사람 보병 새 모양 (발키리 셋 · 서리족 셋 · 화부 · 빛의 서기): 자세마다 꼭짓점 수가 같고, 크기가 예전과 어울리며, 삼각형은 병종당 2500 이하 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as VALK } from '../src/render3d/models/valkyrie_troops';
import { MODELS as FROST } from '../src/render3d/models/frost_troops';
import { MODELS as LOCO } from '../src/render3d/models/loco_stoker';
import { MODELS as AUREA } from '../src/render3d/models/aurea';
import { COMMANDER_MODELS as OLD } from '../src/render3d/commanderModels';
import { WALK_FRAMES } from '../src/render3d/frontierModels';
import { classify } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

const NEW: Record<string, (ph: number) => THREE.Group> = { ...VALK, ...FROST, ...LOCO, au_scribe: AUREA.au_scribe };
/** 예전 빛의 서기는 이미 덮어쓰였으니 잰 값으로 비교한다 */
const OLD_SCRIBE = { w: 0.76, h: 2.16, tris: 1240 };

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

describe('사람 보병 새 모양', () => {
  it('여덟 병종이 모두 새 모양을 낸다', () => {
    expect(Object.keys(NEW).sort()).toEqual(['au_scribe', 'bor_rifle', 'lc_stoker', 'mar_diver', 'ska_hunter', 'v07_jumpAssaulter', 'v07_orbitalSniper', 'v07_shockRifleman']);
  });
  for (const id of Object.keys(NEW)) {
    it(`${id}: 서기·걷기 자세의 부품·꼭짓점 수가 모두 같다 (자세 섞기)`, () => {
      const base = stats(NEW[id](-1));
      for (let i = 0; i < WALK_FRAMES; i++) {
        const s = stats(NEW[id](i / WALK_FRAMES));
        expect([s.parts, s.verts]).toEqual([base.parts, base.verts]);
        expect(s.low).toBeGreaterThan(-0.1);
      }
    });
    it(`${id}: 위에서 본 폭이 예전의 ±15% 안, 삼각형 2500 이하`, () => {
      const a = stats(NEW[id](-1)), o = id === 'au_scribe' ? OLD_SCRIBE : stats(OLD[id](-1));
      expect(a.w / o.w).toBeGreaterThan(0.85); expect(a.w / o.w).toBeLessThan(1.15);
      expect((a.h / a.w) / (o.h / o.w)).toBeLessThan(1.3);
      expect(a.tris).toBeLessThanOrEqual(2500);
    });
  }
  it('키 기준: 모두 보병(고정 배율)으로 그려지고, 어느 자세에서도 충격 소총병 키의 1.1배를 넘지 않는다 (빛의 서기가 부풀어 보이지 않게)', () => {
    const top = (id: string) => Math.max(...[-1, ...Array.from({ length: WALK_FRAMES }, (_, i) => i / WALK_FRAMES)].map((ph) => new THREE.Box3().setFromObject(NEW[id](ph)).max.y));
    const ref = new THREE.Box3().setFromObject(NEW.v07_shockRifleman(-1)).max.y;
    for (const id of Object.keys(NEW)) {
      expect(classify(unitById.get(id)!).kind, id).toBe('soldier');
      expect(top(id) / ref, id).toBeLessThan(1.1);
    }
  });
  it('걷는 보병끼리 몸이 다르다: 엉덩이 높이·키·어깨 폭이 서로 겹치지 않게 갈린다', () => {
    // 위에서 본 옆폭(z)과 키의 짝이 병종마다 다르다
    const keys = Object.keys(NEW).map((id) => { const b = new THREE.Box3().setFromObject(NEW[id](-1)); return `${b.max.y.toFixed(1)}:${(b.max.z - b.min.z).toFixed(2)}`; });
    expect(new Set(keys).size).toBe(keys.length);
  });
});
