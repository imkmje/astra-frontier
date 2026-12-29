/* 5.42 새 전장 꾸미기: 길·절벽·풀·자원지가 전투를 가리거나 깨진 값을 만들지 않는지 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { missions } from '../src/data/registry';
import { BIOMES } from '../src/render3d/biomes';
import { Heightfield, roadFar, S } from '../src/render3d/terrain3d';
import { FieldDress } from '../src/render3d/field/dress';
import { buildExtractor, buildRadar, buildRelay, buildTurretControl, buildMirror, buildBridgeControl, buildRecord, buildHandhold, buildHearth } from '../src/render3d/field/towers';
import { bareTreeGeo, capGeo, pineGeo, spireGeo } from '../src/render3d/field/growth';
import { carveRock } from '../src/render3d/field/rocks';
import { buildAlloyNode, buildEtherNode } from '../src/render3d/field/nodes';

const dressed = missions.filter((m) => BIOMES[m.map.terrain.biome ?? 'dust'].dress);
const inside = (x: number, y: number, p: Array<{ x: number; y: number }>) => {
  let o = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) o = !o;
  return o;
};

describe('5.42 새 전장', () => {
  it('모든 작전이 꾸민 지형을 쓴다', () => { expect(dressed.length).toBe(missions.length); });

  for (const m of dressed) {
    it(`${m.name}: 절벽은 막힌 곳에만 솟고 다니는 땅은 평평하다`, () => {
      const hf = new Heightfield(m, true);
      expect(hf.h.every(Number.isFinite) && hf.trail.every((v) => v >= 0 && v <= 1)).toBe(true);
      for (let y = 160; y < m.map.height - 160; y += 40) for (let x = 160; x < m.map.width - 160; x += 40) {
        const near = m.map.terrain.blockers.some((p) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => inside(x + Math.cos(i * 0.785) * 40, y + Math.sin(i * 0.785) * 40, p)) || inside(x, y, p));
        if (!near) expect(Math.abs(hf.surfaceAt(x * S, y * S))).toBeLessThan(3.2); // 골짜기는 메운 높이로 본다
      }
      for (const p of m.map.terrain.blockers) {
        const cx = p.reduce((s, v) => s + v.x, 0) / p.length, cy = p.reduce((s, v) => s + v.y, 0) / p.length;
        if (inside(cx, cy, p) && !hf.city && !hf.hall && !hf.plain) expect(hf.at(cx * S, cy * S)).toBeGreaterThan(3);
      }
      if (hf.city || hf.hall || hf.plain) { // 거울 도시는 언덕 대신 막힌 곳마다 집이 선다: 위에서 내려다본 높이로 잰다
        const g = new FieldDress(BIOMES[m.map.terrain.biome!].dress!, m, hf, new THREE.Texture(), { grass: 0, rock: 0, motes: 0 }).group; g.updateMatrixWorld(true);
        for (const p of m.map.terrain.blockers) {
          const cx = p.reduce((s, v) => s + v.x, 0) / p.length, cy = p.reduce((s, v) => s + v.y, 0) / p.length; let top = -9;
          for (const dx of [-25, 0, 25]) for (let dy = -25; dy <= 25; dy += hf.hall ? 4 : hf.plain ? 6 : 25) if (inside(cx + dx, cy + dy, p)) top = Math.max(top, new THREE.Raycaster(new THREE.Vector3((cx + dx) * S, 60, (cy + dy) * S), new THREE.Vector3(0, -1, 0)).intersectObject(g, true)[0]?.point.y ?? -9);
          expect(top).toBeGreaterThan(3);
        }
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
      if (!def.grass) { expect(out.length).toBe(0); return; } // 풀이 없는 지형 (눈밭·화산·재·결정)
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

  it('신호탑·점령 시설: 차지하면 솟고, 접힌 모습과 펼친 모습이 뚜렷이 다르며 터를 벗어나지 않는다', () => {
    for (const f of [buildRelay, buildExtractor, buildTurretControl, buildRadar, () => buildMirror(1), buildBridgeControl, buildRecord, buildHandhold, buildHearth]) {
      const k = f(), box = (o: number) => { k.pose(o, 3, o); k.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(k.root); };
      const shut = box(0), open = box(1);
      for (const b of [shut, open]) {
        expect([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite)).toBe(true);
        expect(b.min.y).toBeGreaterThan(-0.45); // 추출기 결정은 구덩이에 반쯤 묻혀 있다
        expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(2);
      }
      // 부품 하나 이상이 눈에 띄게 움직인다
      const spots = (o: number) => { k.pose(o, 3, 0); k.root.updateMatrixWorld(true); const l: THREE.Vector3[] = []; k.root.traverse((m) => { if ((m as THREE.Mesh).isMesh) l.push(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())); }); return l; };
      const A = spots(0), B = spots(1);
      expect(Math.max(...A.map((v, i) => v.distanceTo(B[i])))).toBeGreaterThan(0.25);
    }
  });

  it('바위·결정·나무·버섯: 방향값이 비어 있지 않다 (비면 화면이 하얗게 번진다)', () => {
    const st = { cuts: 12, strata: 0.5, cracks: 1 }, gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      gs.push(carveRock(i * 5 + 2, st, 4, 'cliff'), carveRock(i * 5 + 31, st, 3, 'boulder'), carveRock(i * 5 + 61, { cuts: 6, strata: 0, cracks: 0 }, 1, 'boulder'));
      const c = capGeo(i), p = pineGeo(i); gs.push(spireGeo(i), bareTreeGeo(i), c.body, c.glow, p.trunk, p.crown);
    }
    for (const g of gs) {
      const n = g.getAttribute('normal'), p = g.getAttribute('position');
      let bad = 0;
      for (let i = 0; i < n.count; i++) { const L = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); if (!(L > 0.2 && L < 1.6) || !Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++; }
      expect(bad).toBe(0);
    }
  });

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

  it('골짜기: 다리 밑까지 이어서 꺼지고, 양쪽 둑은 다리와 높이가 맞는다', () => {
    for (const m of missions) for (const g of m.map.terrain.gates ?? []) {
      if (g.kind !== 'bridge') continue;
      const hf = new Heightfield(m, true), cx = (g.a.x + g.b.x) / 2 * S, cz = (g.a.y + g.b.y) / 2 * S;
      for (let z = -20; z <= 20; z += 2) expect(hf.pitAt(cx, cz + z)).toBeGreaterThan(5);
      for (const e of [g.a, g.b]) expect(Math.abs(hf.surfaceAt(e.x * S, e.y * S) - hf.surfaceAt(cx, cz))).toBeLessThan(0.3);
    }
  });

  it('5.196.3 길에서 떨어진 거리는 이웃 격자점 사이에서 완만하게만 바뀐다 (비스듬한 길이 계단처럼 꺾이지 않게)', () => {
    const m = missions.find((q) => q.id === 'homeGuard')!, hf = new Heightfield(m, true);
    expect(roadFar(2)).toBeCloseTo(0.5); expect(roadFar(-99)).toBe(1); expect(roadFar(99)).toBe(0);
    let on = 0, worst = 0;
    for (let iz = 40; iz < hf.nz - 40; iz++) for (let ix = 40; ix < hf.nx - 40; ix++) {
      const i = iz * hf.nx + ix; if (hf.rock[i] > 0.01 || hf.rock[i + 1] > 0.01) continue;
      if (hf.trailFar[i] > 0.5) on++;
      worst = Math.max(worst, Math.abs(hf.trailFar[i] - hf.trailFar[i + 1]));
    }
    expect(on).toBeGreaterThan(50); expect(worst).toBeLessThan(0.45);
  });
});
