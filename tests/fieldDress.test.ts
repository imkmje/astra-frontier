/* 5.42 새 전장 꾸미기: 길·절벽·풀·자원지가 전투를 가리거나 깨진 값을 만들지 않는지 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { missions } from '../src/data/registry';
import { BIOMES } from '../src/render3d/biomes';
import { Heightfield, S } from '../src/render3d/terrain3d';
import { FieldDress } from '../src/render3d/field/dress';
import { buildAlloyNode, buildEtherNode } from '../src/render3d/field/nodes';

const dressed = missions.filter((m) => BIOMES[m.map.terrain.biome ?? 'dust'].dress);
const inside = (x: number, y: number, p: Array<{ x: number; y: number }>) => {
  let o = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) o = !o;
  return o;
};

describe('5.42 새 전장', () => {
  it('꾸민 지형을 쓰는 작전이 있다', () => { expect(dressed.length).toBeGreaterThan(0); });

  for (const m of dressed) {
    it(`${m.name}: 절벽은 막힌 곳에만 솟고 다니는 땅은 평평하다`, () => {
      const hf = new Heightfield(m, true);
      expect(hf.h.every(Number.isFinite) && hf.trail.every((v) => v >= 0 && v <= 1)).toBe(true);
      for (let y = 160; y < m.map.height - 160; y += 40) for (let x = 160; x < m.map.width - 160; x += 40) {
        const near = m.map.terrain.blockers.some((p) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => inside(x + Math.cos(i * 0.785) * 40, y + Math.sin(i * 0.785) * 40, p)) || inside(x, y, p));
        if (!near) expect(Math.abs(hf.at(x * S, y * S))).toBeLessThan(3.2);
      }
      for (const p of m.map.terrain.blockers) {
        const cx = p.reduce((s, v) => s + v.x, 0) / p.length, cy = p.reduce((s, v) => s + v.y, 0) / p.length;
        if (inside(cx, cy, p)) expect(hf.at(cx * S, cy * S)).toBeGreaterThan(3);
      }
    });

    it(`${m.name}: 풀은 거점과 길을 비켜 나고, 낮은 화질에는 없다`, () => {
      const hf = new Heightfield(m, true), def = BIOMES[m.map.terrain.biome!].dress!, tex = new THREE.Texture();
      const grass = (n: number) => {
        const d = new FieldDress(def, m, hf, tex, { grass: n, rock: 0.3, motes: 0 }), out: THREE.InstancedMesh[] = [];
        d.group.traverse((o) => { const im = o as THREE.InstancedMesh; if (im.isInstancedMesh && !im.castShadow && im.geometry.getAttribute('bladeH')) out.push(im); });
        return { d, out };
      };
      expect(grass(0).out.length).toBe(0);
      const { d, out } = grass(0.1), M = new THREE.Matrix4();
      expect(out.length).toBeGreaterThan(0);
      const nodes = m.map.points.filter((p) => p.kind === 'etherNode' || p.kind === 'alloyNode' || p.kind === 'playerBase');
      for (const im of out) for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, M); const x = M.elements[12], z = M.elements[14];
        for (const p of nodes) expect(Math.hypot(x - p.pos.x * S, z - p.pos.y * S)).toBeGreaterThan(p.radius * S * 0.9);
        expect(hf.trailAt(x, z)).toBeLessThanOrEqual(0.46);
      }
      d.thin(0); expect(out.every((im) => !im.visible)).toBe(true);
      d.thin(1); expect(out.every((im) => im.visible)).toBe(true);
    });
  }

  it('자원지 장비는 지점 원 안에 들어오고 모양 값이 온전하다', () => {
    const skin = new THREE.MeshStandardMaterial(), st = { cuts: 9, strata: 0.3, cracks: 0.5 };
    for (const f of [buildEtherNode, buildAlloyNode]) for (const seed of [3, 950, 2205]) {
      const k = f(seed, st, skin);
      for (const g of [k.wild, k.rig]) {
        const b = new THREE.Box3().setFromObject(g);
        expect([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite)).toBe(true);
        expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(1.15);
        expect(b.max.y).toBeLessThan(1.7);
      }
    }
  });
});
