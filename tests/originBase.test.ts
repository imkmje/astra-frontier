/** 5.139 기원마다 다른 본기지 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { commanders } from '../src/data/registry';
import { BASE_ORIGINS, buildOriginBase } from '../src/render3d/field/bases';

const tris = (o: THREE.Object3D) => { let n = 0; o.traverse((x) => { const g = (x as THREE.Mesh).geometry; if (g) n += (g.index?.count ?? g.attributes.position.count) / 3; }); return Math.round(n); };
describe('기원마다 다른 본기지', () => {
  it('강철 말고 모든 기원에 제 기지가 있다', () => {
    const all = new Set(commanders.map((c) => c.origin ?? '강철'));
    for (const o of all) expect(!!buildOriginBase(o), o).toBe(o !== '강철');
    expect(buildOriginBase(undefined)).toBeNull();
  });
  it('전부터 쓰던 기지와 자리가 같고, 깨진 점이 없으며, 지나치게 무겁지 않다', () => {
    const old = new THREE.Box3(new THREE.Vector3(-22.75, 0, -18.75), new THREE.Vector3(22.75, 14, 18.75)); // 강철 기지의 바닥판
    for (const o of BASE_ORIGINS) {
      const k = buildOriginBase(o)!; k.pose?.(2.5);
      const b = new THREE.Box3().setFromObject(k.root), n = tris(k.root) + (k.live ? tris(k.live) : 0);
      for (const a of ['x', 'z'] as const) { expect(Math.abs(b.max[a] - old.max[a]), `${o} ${a}`).toBeLessThan(2.5); expect(Math.abs(b.min[a] - old.min[a]), `${o} ${a}`).toBeLessThan(2.5); }
      expect(b.max.y, o).toBeGreaterThan(9); expect(b.max.y, o).toBeLessThan(20);
      for (const root of [k.root, k.live]) root?.traverse((x) => { const p = (x as THREE.Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i])) throw new Error(`${o} 깨진 점`); });
      expect(n, o).toBeLessThan(14000);
      if (k.live) { let meshes = 0; k.live.traverse((x) => { if ((x as THREE.Mesh).isMesh) meshes++; }); expect(meshes, o).toBeLessThan(26); }
    }
  });
});
