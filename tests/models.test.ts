/** 2.14.0: 걷는 유닛의 걸음 자세 (보병·진드기·분쇄종) */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import * as F from '../src/render3d/frontierModels';

// 시험 환경엔 캔버스가 없다: 금속 얼룩 무늬 대신 맨 재질
vi.mock('../src/mockup/models', async (orig) => ({
  ...(await orig<typeof import('../src/mockup/models')>()),
  paint: (hex: number) => new THREE.MeshStandardMaterial({ color: hex }),
}));

const boxOf = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };
/** 한쪽(+z) 다리 끝이 앞쪽(+x)으로 얼마나 나갔나 — 걸음마다 달라져야 한다 (양쪽을 합치면 번갈아 나가서 늘 같다) */
function frontReach(o: THREE.Object3D): number {
  o.updateMatrixWorld(true);
  let best = -Infinity;
  const v = new THREE.Vector3();
  o.traverse((m) => {
    const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g) return;
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < 0.25 && v.z > 0) best = Math.max(best, v.x); }
  });
  return best;
}

describe('걸음 자세', () => {
  for (const [name, build] of [['보병', F.buildSoldier], ['진드기', F.buildMite], ['분쇄종', F.buildCrusher], ['보행기', (ph?: number) => F.buildWalker(ph).root]] as const) {
    it(`${name}: 자세마다 다리가 움직이고, 발은 땅에 닿는다`, () => {
      const reach = Array.from({ length: F.WALK_FRAMES }, (_, i) => frontReach(build(i / F.WALK_FRAMES)));
      expect(Math.max(...reach) - Math.min(...reach), reach.map((r) => r.toFixed(2)).join(' ')).toBeGreaterThan(0.1);
      for (let i = 0; i < F.WALK_FRAMES; i++) expect(Math.abs(boxOf(build(i / F.WALK_FRAMES)).min.y)).toBeLessThan(0.2);
      expect(Math.abs(boxOf(build()).min.y)).toBeLessThan(0.1);
    });
  }
});

describe('2.15.0 전장 소품', () => {
  it('각진 바위는 바닥이 땅(y=0)에 붙고, 지층 색을 가진다', async () => {
    const P = await import('../src/render3d/props3d');
    for (const seed of [1, 7, 42]) {
      const g = P.rockGeo(seed);
      g.computeBoundingBox();
      expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.01);
      expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
    }
  });
  it('에테르 군락·합금 광맥이 만들어진다', async () => {
    const P = await import('../src/render3d/props3d');
    expect(P.buildEtherCluster(3).children.length).toBeGreaterThan(7);
    expect(P.buildAlloyNode(3).children.length).toBeGreaterThan(8);
  });
});
