/* 포르낙스 병력 새 모양 · 벼림 겉모습 세 단계 · 그리다 거인(혼자 크게)·투석병 구분 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FORGE_STAGE_SCALE, forgeScale, forgeStage } from '../src/engine/forge';
import { FORGED, MODELS as FX } from '../src/render3d/models/fornax';
import { MODELS as GD } from '../src/render3d/models/grida';
import { KNIGHT_STRIDE, SOLO_UNITS } from '../src/render3d/knightModel';

const isDecor = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.decor) return true; return false; };
function stats(g: THREE.Object3D) {
  g.updateMatrixWorld(true);
  let parts = 0, verts = 0, decor = 0;
  const body = new THREE.Box3();
  g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    parts++; verts += m.geometry.attributes.position.count;
    if (isDecor(m)) decor++; else body.expandByObject(m);
  });
  const s = body.getSize(new THREE.Vector3());
  return { parts, verts, decor, foot: Math.max(s.x, s.z), low: body.min.y, h: body.max.y };
}

describe('벼림 겉모습 단계 (순수 함수)', () => {
  it('0 없음 · 1~3 → 1 · 4~6 → 2 · 7 이상 → 3', () => {
    expect([undefined, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 15].map((n) => forgeStage(n))).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3]);
  });
  it('몸집은 3단계(7단계 이상)에서만 +10%', () => {
    expect(FORGE_STAGE_SCALE).toEqual([1, 1, 1, 1.1]);
    expect(forgeScale({ forgeEff: 0 })).toBe(1);
    expect(forgeScale({ forgeEff: 6 })).toBe(1);
    expect(forgeScale({ forgeEff: 7 })).toBeCloseTo(1.1);
    expect(forgeScale({ forgeEff: 30 })).toBeCloseTo(1.1);
  });
});

describe('포르낙스 병력 새 모양', () => {
  const ids = ['fx_apprentice', 'fx_ember', 'fx_anvil'];
  it('셋 모두 모양과 벼림 단계 모양이 있다', () => {
    expect(Object.keys(FX).sort()).toEqual(ids.slice().sort());
    expect(Object.keys(FORGED).sort()).toEqual(ids.slice().sort());
  });
  for (const id of ids) {
    it(`${id}: 바닥에 붙어 있고(불꽃 꼬리가 땅에 닿는다) 손으로 지은 만큼 부품이 많다`, () => {
      const s = stats(FX[id](-1));
      expect(s.low).toBeLessThan(0.03);
      expect(s.parts).toBeGreaterThan(40);
    });
    it(`${id}: 단계가 오를수록 붙는 부품이 늘고, 몸집 기준(위에서 본 폭)은 그대로`, () => {
      const base = stats(FORGED[id](-1, 0));
      expect(base.decor).toBe(0);
      let prev = 0;
      for (const st of [1, 2, 3]) {
        const s = stats(FORGED[id](-1, st));
        expect(s.decor).toBeGreaterThan(prev); prev = s.decor;
        expect(s.foot).toBeCloseTo(base.foot, 5);
      }
    });
    it(`${id}: 자세가 바뀌어도 부품·꼭짓점 수가 같다 (단계마다)`, () => {
      for (const st of [0, 1, 2, 3]) {
        const a = stats(FORGED[id](-1, st)), b = stats(FORGED[id](0.25, st)), c = stats(FORGED[id](0.7, st));
        expect([b.parts, b.verts]).toEqual([a.parts, a.verts]);
        expect([c.parts, c.verts]).toEqual([a.parts, a.verts]);
      }
    });
  }
  it('위에서 본 윤곽이 갈린다: 모루 수호자가 가장 넓고, 불씨 사수가 가장 가늘고 길다', () => {
    const ap = stats(FX.fx_apprentice(-1)), em = stats(FX.fx_ember(-1)), an = stats(FX.fx_anvil(-1));
    expect(an.foot).toBeGreaterThan(ap.foot);
    expect(an.h).toBeLessThan(em.h);
  });
});

describe('그리다: 거인은 혼자 크게 · 투석병은 보병과 다른 모양', () => {
  it('설산 거인은 한 명을 크게 그리고, 걸음 보폭 값이 있다', () => {
    expect(SOLO_UNITS.has('gd_giant')).toBe(true);
    expect(KNIGHT_STRIDE.gd_giant).toBeGreaterThan(0);
  });
  it('투석병: 머리 위로 크게 돌리는 끈이 보병보다 높이 · 옆으로 넓게 뻗는다 (위에서 보면 머리 위 고리)', () => {
    const top = (g: THREE.Group) => { g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const bb = new THREE.Box3().setFromObject(m); if (bb.min.y > 1.8) b.union(bb); }); return b.isEmpty() ? 0 : Math.max(b.max.x - b.min.x, b.max.z - b.min.z); };
    const inf = stats(GD.gd_infantry(-1)), sl = stats(GD.gd_slinger(-1));
    expect(sl.h).toBeGreaterThan(inf.h + 0.1);
    expect(top(GD.gd_slinger(-1))).toBeGreaterThan(1.0);
    expect(top(GD.gd_infantry(-1))).toBeLessThan(0.3);
  });
  it('투석병도 자세가 바뀌어도 부품·꼭짓점 수가 같다', () => {
    const a = stats(GD.gd_slinger(-1)), b = stats(GD.gd_slinger(0.3)), c = stats(GD.gd_slinger(0.8));
    expect([b.parts, b.verts]).toEqual([a.parts, a.verts]);
    expect([c.parts, c.verts]).toEqual([a.parts, a.verts]);
  });
});
