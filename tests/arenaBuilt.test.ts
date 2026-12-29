/* 아레나 1.16 전장의 구조물: 허공 다리의 잘린 단면과 거울 도시의 집들이 규칙의 막힌 자리와 맞는지 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MAPS, MAP_W } from '../src/arena/map';
import { inPolygon, solidOf } from '../src/engine/fieldWorks';
import { cutMesh, gridIndex } from '../src/render3d/field/clip';
import { Mason, Plaza, house, plotsOf, roofCap } from '../src/render3d/field/plaza';
import { rimsOf, skyEdge } from '../src/render3d/field/skyEdge';
import { fieldRng } from '../src/render3d/field/shared';
import { Heightfield, S } from '../src/render3d/terrain3d';

const stellar = MAPS.stellar, solis = MAPS.solis;
const finite = (o: THREE.Object3D) => o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) for (const k of ['position', 'normal', 'color']) expect((m.geometry.attributes[k].array as Float32Array).every(Number.isFinite)).toBe(true); });

describe('스텔라 브리지의 땅 끝', () => {
  const hf = new Heightfield(stellar.mission, true), rims = rimsOf(hf);
  it('땅 끝의 줄은 모두 닫힌 고리이고, 허공 쪽을 바르게 본다', () => {
    const c = cutMesh(gridIndex(hf.nx, hf.nz), hf.brim!); expect(c.loops.reduce((n, l) => n + l.length, 0)).toBe(c.added.length); expect(rims.length).toBe(5); // 바깥 둘레 + 큰 허공 둘 + 작은 틈 둘
    const brim = (x: number, z: number) => hf.brim![Math.round((z - hf.z0) / 2) * hf.nx + Math.round((x - hf.x0) / 2)];
    for (const r of rims) for (let s = 0; s < r.len; s += 5) { const p = r.at(s); expect(brim(p.x + p.nx * 4, p.z + p.nz * 4)).toBeGreaterThan(brim(p.x - p.nx * 4, p.z - p.nz * 4)); }
  });
  it('걸을 수 있는 자리에는 땅이 있고, 허공으로 정한 자리에는 땅이 없다', () => {
    const wet = (x: number, y: number) => hf.brim![Math.round((y * S - hf.z0) / 2) * hf.nx + Math.round((x * S - hf.x0) / 2)] > 0, solid = stellar.mission.map.terrain.blockers!;
    for (let y = 40; y < stellar.h - 30; y += 20) for (let x = 40; x < MAP_W - 30; x += 20) {
      const near = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: x + Math.cos(i * 0.7854) * 22, y: y + Math.sin(i * 0.7854) * 22 })), hit = (p: { x: number; y: number }) => stellar.skyway!.voids.some((v) => inPolygon(p, v)) || solid.some((v) => inPolygon(p, v));
      if (!near.some(hit) && !hit({ x, y })) expect(wet(x, y), `${x},${y}`).toBe(false);
      if (stellar.skyway!.voids.some((v) => inPolygon({ x, y }, v) && near.every((p) => inPolygon(p, v)))) expect(wet(x, y), `${x},${y}`).toBe(true);
    }
  });
  it('벽과 돌은 깨진 값이 없고, 다니는 땅 위로는 낮은 난간만 올라온다. 절전 화질은 더 가볍다', () => {
    const full = skyEdge(hf, new THREE.Texture(), 0.15, false), lean = skyEdge(hf, new THREE.Texture(), 0.15, true), n = (l: THREE.Object3D[]) => l.reduce((s, o) => s + ((o as THREE.InstancedMesh).count ?? 1), 0); full.forEach(finite); expect(n(lean)).toBeLessThan(n(full)); expect(full.length).toBeLessThanOrEqual(6);
    const deck = (x: number, z: number) => hf.crust![Math.round((z - hf.z0) / 2) * hf.nx + Math.round((x - hf.x0) / 2)], M = new THREE.Matrix4(), b = new THREE.Box3(); for (const o of full.slice(0, 3) as THREE.InstancedMesh[]) { o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); b.copy(o.geometry.boundingBox!).applyMatrix4(M); expect(b.max.y - deck(M.elements[12], M.elements[14])).toBeLessThan(1.6); } }
  });
});

describe('솔리스 스퀘어의 집', () => {
  it('집은 터를 벗어나지 않고, 뒷골목을 가리지 않는 높이를 넘지 않는다', () => {
    for (let k = 0; k < 160; k++) { const r = fieldRng(k + 1), e = (k % 8) * 1.7, cap = roofCap(e), m = new Mason(); house(m, { x0: 0, z0: 0, x1: 4.6 + (k % 5), z1: 4.6 + (k % 4) }, 0, cap, r, true);
      for (let i = 0; i < m.pos.length; i += 3) { expect(Number.isFinite(m.pos[i] + m.nor[i])).toBe(true); expect(m.pos[i]).toBeGreaterThan(-0.5); expect(m.pos[i]).toBeLessThan(5.1 + (k % 5)); expect(m.pos[i + 2]).toBeGreaterThan(-0.5); expect(m.pos[i + 2]).toBeLessThan(5.1 + (k % 4)); expect(m.pos[i + 1]).toBeLessThan(cap + 0.75); } }
  });
  it('막힌 구역은 집터로 빈틈없이 찬다', () => {
    const r = fieldRng(3); for (const p of solidOf(solis.mission)) { const xs = p.map((v) => v.x * S), ys = p.map((v) => v.y * S), L = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...ys), z1: Math.max(...ys) }, l = plotsOf(L, r), area = l.reduce((s, q) => s + (q.x1 - q.x0) * (q.z1 - q.z0), 0); expect(area / ((L.x1 - L.x0) * (L.z1 - L.z0))).toBeGreaterThan(0.78); for (const q of l) expect(Math.min(q.x1 - q.x0, q.z1 - q.z0)).toBeGreaterThan(3); }
  });
  it('다니는 땅 위에는 아무것도 세우지 않는다', () => {
    const hf = new Heightfield(solis.mission, true), g = new Plaza(solis.mission, hf, false).group, solid = solidOf(solis.mission).map((p) => { const xs = p.map((v) => v.x * S), ys = p.map((v) => v.y * S); return [Math.min(...xs) - 0.6, Math.max(...xs) + 0.6, Math.min(...ys) - 0.6, Math.max(...ys) + 0.6]; }); finite(g);
    const E = 2.2; // 몸은 가장자리에서 3m 안에서 멈춘다. 그 바깥에는 난간이 선다 (edgeRails)
    let bad = 0; for (const o of g.children as THREE.Mesh[]) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > E && x < hf.w - E && z > E && z < hf.d - E && !solid.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)) bad++; } } expect(bad).toBe(0);
  });
});
