/** 5.143 적이 나오는 자리 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { missions, unitById } from '../src/data/registry';
import { foeKind, spawnFoe, type FoeKind } from '../src/data/foeKind';
import { buildBreach } from '../src/render3d/field/breach';

const KINDS: Array<Exclude<FoeKind, 'sentinel'>> = ['wreck', 'union', 'hive', 'hunger', 'deep', 'cradle', 'coldsun', 'agwi', 'hollow'];
describe('적이 나오는 자리', () => {
  it('공세에 나오는 적은 거의 모두 세력을 알 수 있고, 아홉 가지가 모두 쓰인다', () => {
    const lost = new Set<string>(), used = new Set<string>();
    for (const m of missions) {
      for (const w of m.waves) if (!w.allied) for (const g of w.groups) { expect(unitById.has(g.unitId)).toBe(true); if (!foeKind(g.unitId)) lost.add(g.unitId); }
      for (const p of m.map.points) if (p.kind === 'spawn') { const k = spawnFoe(m, p.id); if (k) used.add(k); }
    }
    expect(lost.size).toBeLessThan(12);
    for (const k of [...KINDS, 'sentinel']) expect(used.has(k), k).toBe(true);
  });
  it('크기가 자리에 맞고 삼각형이 지나치게 많지 않으며 깨진 점이 없다', () => {
    for (const k of KINDS) {
      const b = buildBreach(k, 41); b.pose?.(2, 1); b.root.updateMatrixWorld(true);
      const q = new THREE.Box3().setFromObject(b.root), w = Math.max(q.max.x - q.min.x, q.max.z - q.min.z);
      expect(w, k).toBeGreaterThan(1.6); expect(w, k).toBeLessThan(3.6); expect(q.max.y, k).toBeGreaterThan(0.5); expect(q.max.y, k).toBeLessThan(2.7);
      let tri = 0; b.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const p = g.attributes.position; tri += (g.index?.count ?? p.count) / 3; for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) throw new Error(`${k} 깨진 점`); });
      expect(tri, k).toBeLessThan(6000);
    }
  });
});
