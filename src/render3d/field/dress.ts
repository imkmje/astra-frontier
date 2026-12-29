/**
 * 전장 꾸미기 (5.42.0): 지형 정보(biomes.ts 의 dress)를 받아 절벽·바위·풀·나무·떠다니는 먼지를 놓는다.
 */
import { spawnFoe } from '../../data/foeKind';
import * as THREE from 'three';
import { InstanceCull } from './cull';
import { fbm } from '../../mockup/terrain';
import { inPolygon, solidOf } from '../../engine/fieldWorks';
import { shyHill } from './outland';
import type { MissionDef, Vec2 } from '../../engine/types';
import { S, type Heightfield, pitPolys } from '../terrain3d';
import { fieldRng, fieldTime, instanced, trs } from './shared';
import { carveRock, rockSkin, type RockStyle } from './rocks';
import { City } from './city';
import { Plain } from './plain';
import { Plaza } from './plaza';
import { Hall } from './hall';
import { columnGeo, voidSky } from './voidSky';
import { deepSky, skyEdge } from './skyEdge';
import { bareTreeGeo, capGeo, pineGeo, spireGeo, spireMat } from './growth';
import { buildGrass, bushGeo, leafMat, placeLeaves, treeGeo, type GrassSpec } from './plants';

export interface DressDef {
  rock: RockStyle;
  rockTint: [number, number, number];
  cap: [number, number, number]; capK: number;
  grass?: GrassSpec;
  leaves?: { root: number; tints: number[]; bushes: number; trees: number; pine?: boolean; /** 들판의 덤불 무리 수 */ thicket?: number };
  /** 잎이 진 나무: 색과 수 */
  bare?: { color: number; count: number };
  /** 솟은 결정 무리: 색·빛 세기·들판의 수·크기 */
  spires?: { color: number; glow: number; count: number; size: number };
  /** 빛나는 갓버섯: 갓 색·빛 색·들판의 수 */
  caps?: { color: number; glow: number; count: number; size: number };
  /** 거점 사이 길: 색 곱과 쓰는 재질 (2 = 셋째, 3 = 넷째) */
  trail?: { tint: [number, number, number]; slot?: 2 | 3 };
  /** 땅 사진의 얼룩이 바둑판처럼 되풀이되는 지형 */
  detile?: boolean;
  /** 땅 사진의 잔무늬를 누르는 정도 (0~1): 되풀이가 눈에 띄는 눈밭 */
  soft?: number;
  /** 떠다니는 알갱이: 꽃가루·먼지·눈·재 */
  motes?: { color: number; count: number; size: number; fall: number; drift: number };
}

/** 화질별 양: 풀 · 바위 조밀도 · 알갱이 */
export interface DressAmount { grass: number; rock: number; motes: number }

export class FieldDress {
  readonly group = new THREE.Group();
  readonly skin: THREE.MeshStandardMaterial;
  /** 5.46 거울 도시 */
  private city: City | Hall | Plain | Plaza | null = null;
  private motes: THREE.Points | null = null;
  private readonly cull = new InstanceCull();
  private grass: Array<{ im: THREE.InstancedMesh; n: number }> = [];

  constructor(private readonly def: DressDef, mission: MissionDef, private readonly hf: Heightfield, private readonly photo: THREE.Texture, amount: DressAmount, private readonly photoMean?: number) {
    this.skin = rockSkin(photo, def.rockTint, def.cap, def.capK, photoMean);
    this.group.userData.noShadow = true; // 그림자 여부는 여기서 하나씩 정한다
    this.build(mission, amount);
  }

  private build(mission: MissionDef, amount: DressAmount): void {
    const { hf, def } = this, m = mission.map;
    const r = fieldRng((m.terrain.contourSeed % 997) + 41);
    const w = hf.w, d = hf.d;
    const cliffs: THREE.Matrix4[][] = [[], [], []], rocks: THREE.Matrix4[][] = [[], [], []], stones: THREE.Matrix4[][] = [[], []];
    const bushes: THREE.Matrix4[][] = [[], []], trees: THREE.Matrix4[][] = [[], []];
    const spires: THREE.Matrix4[][] = [[], [], []], caps: THREE.Matrix4[][] = [[], []], bare: THREE.Matrix4[][] = [[], []], gate: THREE.Matrix4[] = [], ember: THREE.Matrix4[] = [];
    const spire = (x: number, z: number, s: number) => pick(spires).push(trs(x, hf.at(x, z) - 0.1, z, r() * 6.28, s, s * (0.8 + r() * 0.5), s, (r() - 0.5) * 0.25));
    const cap = (x: number, z: number, s: number) => pick(caps).push(trs(x, hf.at(x, z) - 0.08, z, r() * 6.28, s));
    const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
    const boulder = (x: number, z: number, s: number) => pick(rocks).push(trs(x, hf.at(x, z) - 0.12 * s, z, r() * 6.28, s, s * (0.75 + r() * 0.6), s, (r() - 0.5) * 0.3));
    const free = (x: number, z: number, pad: number) => hf.pitAt(x, z) < 0.05 && m.points.every((p) => p.kind === 'waypoint' || p.kind === 'defenseLine' || Math.hypot(p.pos.x * S - x, p.pos.y * S - z) > p.radius * S + pad);

    // 1) 지나갈 수 없는 언덕: 둘레를 절벽 판으로 두르고, 발치에 떨어진 바위, 위에는 덤불
    if (hf.city) this.group.add((this.city = m.terrain.biome === 'plaza' ? new Plaza(mission, hf, amount.rock < 0.5) : new City(mission, hf, this.skin)).group);
    if (hf.hall) this.group.add((this.city = new Hall(mission, hf)).group);
    if (hf.plain) this.group.add((this.city = new Plain(mission, hf, this.skin)).group);
    for (const poly of hf.city || hf.hall || hf.plain ? [] : solidOf(mission)) {
      const shy = shyHill(m.terrain, poly); // 풀숲 바로 앞의 언덕에는 키 큰 나무를 심지 않는다
      const P = poly.map((v) => ({ x: v.x * S, z: v.y * S }));
      const cx = P.reduce((s, v) => s + v.x, 0) / P.length, cz = P.reduce((s, v) => s + v.z, 0) / P.length;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b.x - a.x, b.z - a.z);
        let nx = (b.z - a.z) / len, nz = -(b.x - a.x) / len;
        if ((a.x + b.x - cx * 2) * nx + (a.z + b.z - cz * 2) * nz < 0) { nx = -nx; nz = -nz; }
        const n = Math.max(1, Math.round(len / 2.7));
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5 + (r() - 0.5) * 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          const ix = x - nx * 6, iz = z - nz * 6, foot = hf.at(x + nx * 2, z + nz * 2), H = Math.max(2.5, hf.at(ix, iz) - foot);
          const back = 1.5 + (j % 2) * 1.5 + r() * 0.7, px = x - nx * back, pz = z - nz * back;
          pick(cliffs).push(trs(px, foot - 0.5, pz, Math.atan2(nx, nz) + (r() - 0.5) * 0.5, 2.9 + r() * 1.7, H * ((j % 2 ? 0.95 : 0.6) + r() * 0.22) * (0.72 + 0.56 * fbm(x * 0.11 + 4, z * 0.11, 2)) + 0.5, 2.3 + r() * 1.1, -0.05));
          if (r() < 0.65) { const o = 1 + r() * 1.6; boulder(x + nx * o + (r() - 0.5) * 2, z + nz * o + (r() - 0.5) * 2, 0.6 + r() * 1.1); }
          for (let q = 0; q < 3; q++) { const o = 1 + r() * 4; pick(stones).push(this.stone(x + nx * o + (r() - 0.5) * 3, z + nz * o + (r() - 0.5) * 3, 0.14 + r() * 0.3, r)); }
          if (def.spires && r() < 0.3) { const o = r() < 0.5 ? 1.2 + r() * 2 : -(4 + r() * 4); spire(x + nx * o, z + nz * o, def.spires.size * (0.7 + r() * 0.9)); }
          if (def.caps && r() < 0.35) { const o = 0.8 + r() * 2; cap(x + nx * o, z + nz * o, def.caps.size * (0.6 + r() * 0.8)); }
          if (r() < (def.leaves?.bushes ? 0.12 : 0.4)) { const o = 6 + r() * 6; boulder(x - nx * o, z - nz * o, 0.7 + r() * 1.1); } // 언덕 위
          if (def.leaves?.thicket && r() < 0.22) { const o = 5 + r() * 5; const l = pick(trees), t = trs(x - nx * o, hf.at(x - nx * o, z - nz * o) - 0.2, z - nz * o, r() * 6.28, 0.55 + r() * 0.35); if (!shy) l.push(t); }
          if (def.bare && r() < 0.12) { const o = 5 + r() * 3; pick(bare).push(trs(x - nx * o, hf.at(x - nx * o, z - nz * o) - 0.1, z - nz * o, r() * 6.28, 0.5 + r() * 0.35)); }
          if (def.leaves && def.leaves.bushes > 0 && r() < 0.5) { const o = 5 + r() * 4; const bx = x - nx * o, bz = z - nz * o; pick(bushes).push(trs(bx, hf.at(bx, bz) - 0.1, bz, r() * 6.28, 0.8 + r() * 0.9)); }
        }
      }
    }
    // 5.44 골짜기: 안쪽을 보는 절벽 판으로 벽을 두른다 (다리 밑을 가로지르는 변은 비운다)
    const pits = hf.over ? [] : pitPolys(mission); // 외전 아레나의 허공 다리는 skyEdge.ts 가 돌벽을 쌓는다
    pits.forEach((poly, self) => {
      const P = poly.map((v) => ({ x: v.x * S, z: v.y * S })), cx = P.reduce((s, v) => s + v.x, 0) / P.length, cz = P.reduce((s, v) => s + v.z, 0) / P.length;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b.x - a.x, b.z - a.z);
        let nx = (b.z - a.z) / len, nz = -(b.x - a.x) / len;
        if ((a.x + b.x - cx * 2) * nx + (a.z + b.z - cz * 2) * nz > 0) { nx = -nx; nz = -nz; }
        const n = Math.max(1, Math.round(len / 2));
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          if (pits.some((q, k) => k !== self && inPolygon({ x: (x - nx) / S, y: (z - nz) / S }, q))) continue;
          const top = hf.surfaceAt(x - nx * 2, z - nz * 2), back = 0.5 + r() * 0.5, tall = hf.airy ? 14.4 + r() * 5 : 9.2 + r() * 0.6;
          pick(cliffs).push(trs(x - nx * back, top - (hf.airy ? tall - 0.1 : 9.6), z - nz * back, Math.atan2(nx, nz) + (r() - 0.5) * 0.4, 2.2 + r() * 0.8, tall, 1.5 + r() * 0.5));
          if (r() < 0.45) { const o = 1 + r() * 1.4, s = 0.3 + r() * 0.45; pick(rocks).push(trs(x - nx * o, hf.surfaceAt(x - nx * o, z - nz * o) - 0.1, z - nz * o, r() * 6.28, s)); }
        }
      }
    });
    // 2) 맵 바깥 산자락: 바위와 나무 (아래쪽은 화면을 가리지 않게 멀리)
    if (hf.airy) this.brink(w, d, r, pick, cliffs, rocks, amount.rock < 0.5, solidOf(mission), m.terrain.doors ?? []);
    const nOut = hf.airy || hf.city || hf.hall || hf.plain ? 0 : Math.round(90 * (0.5 + amount.rock * 0.5));
    for (let i = 0; i < nOut; i++) {
      const side = i % 4, t = r(), off = (side === 1 ? 9 : 4) + r() * 26;
      const x = side < 2 ? t * (w + 40) - 20 : side === 2 ? -off : w + off, z = side === 0 ? -off : side === 1 ? d + off : t * (d + 30) - 15;
      if (r() < 0.5) pick(cliffs).push(trs(x, hf.at(x, z) - 1, z, r() * 6.28, 2.5 + r() * 3, 3 + r() * 4, 2.2 + r() * 2));
      else boulder(x, z, 1.2 + r() * 2.4);
    }
    if (def.leaves) for (let i = 0; i < def.leaves.trees; i++) {
      const side = i % 4, t = r(), off = (side === 1 ? 16 : 5) + r() * r() * 34;
      const x = side < 2 ? t * (w + 50) - 25 : side === 2 ? -off : w + off, z = side === 0 ? -off : side === 1 ? d + off : t * (d + 30) - 15;
      if (fbm(x * 0.05 + 3, z * 0.05, 2) < 0.38) continue;
      pick(trees).push(trs(x, hf.at(x, z) - 0.2, z, r() * 6.28, 0.9 + r() * 0.8));
      if (def.leaves.bushes > 0 && r() < 0.6) { const bx = x + (r() - 0.5) * 6, bz = z + (r() - 0.5) * 6; pick(bushes).push(trs(bx, hf.at(bx, bz) - 0.1, bz, r() * 6.28, 0.9 + r())); }
    }
    if (def.bare) for (let i = 0; i < def.bare.count; i++) {
      const side = i % 4, t = r(), off = (side === 1 ? 16 : 4) + r() * r() * 30;
      const x = side < 2 ? t * (w + 40) - 20 : side === 2 ? -off : w + off, z = side === 0 ? -off : side === 1 ? d + off : t * (d + 30) - 15;
      pick(bare).push(trs(x, hf.at(x, z) - 0.2, z, r() * 6.28, 0.8 + r() * 0.7));
    }
    // 무리 지어 자라는 것: 한 곳에 큰 것 하나와 작은 것 두셋. 다니는 길은 비운다
    const clump = (n: number, put: (x: number, z: number, s: number) => void, size: number) => {
      for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
        const x = r() * w, z = r() * d;
        if (!free(x, z, 6) || hf.trailAt(x, z) > 0.1) continue;
        i++; put(x, z, size * (0.8 + r() * 0.6));
        for (let j = 0, m2 = 1 + Math.floor(r() * 3); j < m2; j++) put(x + (r() - 0.5) * size * 2.6, z + (r() - 0.5) * size * 2.6, size * (0.3 + r() * 0.35));
      }
    };
    if (def.spires) clump(def.spires.count, spire, def.spires.size);
    if (def.leaves?.thicket) clump(def.leaves.thicket, (x, z, s) => pick(bushes).push(trs(x, hf.at(x, z) - 0.1, z, r() * 6.28, s)), 0.95);
    if (def.caps) clump(def.caps.count, cap, def.caps.size);
    // 적이 나오는 자리: 검게 탄 선돌이 바깥으로 벌어져 서고, 발치에 붉은 불씨가 박혀 있다
    for (const p of m.points) {
      if (p.kind !== 'spawn' || (spawnFoe(mission, p.id) ?? 'sentinel') !== 'sentinel') continue; // 5.143 다른 세력은 breach.ts
      const x = p.pos.x * S, z = p.pos.y * S, n = 6;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.3 * r()) / n) * 6.28, R = p.radius * S + 2.5 + r() * 2.5, gx = x + Math.cos(a) * R, gz = z + Math.sin(a) * R, s = 1 + r() * 0.9;
        gate.push(trs(gx, hf.at(gx, gz) - 0.4, gz, Math.PI / 2 - a, s, 2.2 + r() * 2.6, s * 0.75, 0.16 + r() * 0.22));
        for (let j = 0; j < 2; j++) { const q = a + (r() - 0.5) * 0.5, R2 = R + (r() - 0.3) * 2.4, s2 = 0.5 + r() * 0.5; gate.push(trs(x + Math.cos(q) * R2, hf.at(x + Math.cos(q) * R2, z + Math.sin(q) * R2) - 0.3, z + Math.sin(q) * R2, r() * 6.28, s2, 0.8 + r() * 1.3, s2, 0.3 * r())); }
        for (let j = 0; j < 2; j++) { const ex = gx + (r() - 0.5) * 2.4, ez = gz + (r() - 0.5) * 2.4; ember.push(trs(ex, hf.at(ex, ez) - 0.08, ez, r() * 6.28, 0.6 + r() * 0.6)); }
      }
    }
    // 3) 들판: 홀로 선 바위 조금, 무리 지은 잔돌
    for (let i = 0; i < Math.round((w * d) / 420); i++) {
      const x = r() * w, z = r() * d;
      if (!free(x, z, 5)) continue;
      const k = r();
      if (k < 0.14 && hf.trailAt(x, z) < 0.2) boulder(x, z, 0.5 + r() * 0.7);
      const n = 2 + Math.floor(r() * 5);
      for (let j = 0; j < n; j++) pick(stones).push(this.stone(x + (r() - 0.5) * 4, z + (r() - 0.5) * 4, 0.1 + r() * 0.22, r));
      if (def.leaves && k > 1 - def.leaves.bushes && hf.trailAt(x, z) < 0.15) pick(bushes).push(trs(x, hf.at(x, z) - 0.1, z, r() * 6.28, 0.45 + r() * 0.35));
    }
    const G = this.group, st = def.rock;
    cliffs.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 2, { ...st, cuts: st.cuts + 2 }, 4, 'cliff'), this.skin, l)));
    rocks.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 31, st, 3, 'boulder'), this.skin, l)));
    stones.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 61, { cuts: 6, strata: 0, cracks: 0 }, 1, 'boulder'), this.skin, l, false)));
    if (def.leaves) {
      const mat = leafMat(def.leaves.root), bark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
      bushes.forEach((l, i) => l.length && G.add(placeLeaves(bushGeo(i), mat, l, def.leaves!.tints, i + 3)));
      trees.forEach((l, i) => { if (!l.length) return; const t = def.leaves!.pine ? pineGeo(i) : treeGeo(i); G.add(instanced(t.trunk, bark, l), placeLeaves(t.crown, mat, l, def.leaves!.tints, i + 9)); });
    }
    if (def.bare) { const mat = new THREE.MeshStandardMaterial({ color: def.bare.color, vertexColors: true, roughness: 1 }); bare.forEach((l, i) => l.length && G.add(instanced(bareTreeGeo(i), mat, l))); }
    if (def.spires) { const mat = spireMat(def.spires.color, def.spires.glow); spires.forEach((l, i) => l.length && G.add(instanced(spireGeo(i), mat, l))); }
    if (def.caps) {
      const body = new THREE.MeshStandardMaterial({ color: def.caps.color, vertexColors: true, roughness: 0.6 });
      const lit = new THREE.MeshStandardMaterial({ color: def.caps.glow, emissive: def.caps.glow, emissiveIntensity: 1.1, roughness: 0.5, side: THREE.DoubleSide });
      caps.forEach((l, i) => { if (!l.length) return; const c = capGeo(i); G.add(instanced(c.body, body, l), instanced(c.glow, lit, l, false)); });
    }
    if (gate.length) {
      const burnt = rockSkin(this.photo, [0.2, 0.16, 0.16], [0.02, 0.015, 0.015], 0.5, this.photoMean);
      G.add(instanced(carveRock(77, { cuts: 9, strata: 0, cracks: 0.6 }, 4, 'cliff'), burnt, gate), instanced(spireGeo(5), spireMat(0xff4a20, 1.5), ember, false));
    }
    for (const o of G.children) { const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) this.cull.add(im); } // 5.76 화면 밖 바위·나무는 그리지 않는다
    if (def.grass && amount.grass > 0) {
      const rails = this.railSegs(mission);
      const want = (x: number, z: number) => {
        if (hf.rockAt(x, z) > 0.35 || hf.pitAt(x, z) > 0.05) return 0;
        const tr = hf.trailAt(x, z); if (tr > 0.45) return 0;
        for (const p of m.points) {
          if (p.kind === 'waypoint' || p.kind === 'defenseLine') continue;
          const rr = p.radius * S * (p.kind === 'playerBase' ? 1.25 : p.kind === 'spawn' ? 1.6 : 0.95);
          if (Math.hypot(p.pos.x * S - x, p.pos.y * S - z) < rr) return 0;
        }
        for (const [ax, az, bx, bz] of rails) { const L = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L)); if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < 2.4) return 0; }
        const n = fbm(x * 0.045 + 7, z * 0.045 - 3, 3) * 0.75 + fbm(x * 0.2, z * 0.2 + 5, 2) * 0.25;
        return Math.max(0, Math.min(1, (n - 0.22) * 3.6)) * (1 - tr * 1.6);
      };
      const field = buildGrass(def.grass, w, d, (x, z) => hf.at(x, z), want, amount.grass, 77);
      field.children.forEach((o) => { const im = o as THREE.InstancedMesh; this.grass.push({ im, n: im.count }); });
      G.add(field);
    }
    if (def.motes && amount.motes > 0) this.addMotes(Math.round(def.motes.count * amount.motes));
  }

  /** 5.45 허공 가장자리: 돌길 둘레를 깎아지른 벽으로 두르고, 부서져 나간 돌섬을 띄운다 */
  private brink(w: number, d: number, r: () => number, pick: <T>(a: T[]) => T, cliffs: THREE.Matrix4[][], rocks: THREE.Matrix4[][], lean: boolean, hills: Vec2[][], doors: Vec2[][]): void {
    const { hf } = this;
    if (!hf.over) for (const [ax, az, bx, bz, nx, nz] of [[0, 0, w, 0, 0, -1], [0, d, w, d, 0, 1], [0, 0, 0, d, -1, 0], [w, 0, w, d, 1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2.6);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n; let x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        for (let q = 0; q < 14 && hf.at(x + nx, z + nz) > -2.5; q++) { x += nx * 0.8; z += nz * 0.8; } // 실제 가장자리까지
        const H = 10 + r() * 9, top = hf.at(x - nx * 3, z - nz * 3);
        pick(cliffs).push(trs(x - nx * 0.8, top - H + 0.3 + r() * 0.5, z - nz * 0.8, Math.atan2(nx, nz) + (r() - 0.5) * 0.5, 2.6 + r() * 1.5, H, 1.8 + r(), 0.05));
        if (r() < 0.3) { const o = 1.5 + r() * 2, s = 0.4 + r() * 0.7; pick(rocks).push(trs(x - nx * o, hf.at(x - nx * o, z - nz * o) - 0.1, z - nz * o, r() * 6.28, s)); }
      }
    }
    // 길가의 기둥: 북쪽은 높게, 남쪽은 시야를 가리지 않게 밑동만
    const cols: THREE.Matrix4[][] = [[], [], []], ok = (x: number, z: number) => hf.pitAt(x, z) < 0.05 && hf.at(x, z) > -1 && hf.rockAt(x, z) < 0.3;
    for (let x = 7; x < w; x += 13) for (const z of [3.2, d - 3.2]) {
      const k = z < 5 ? (r() < 0.45 ? 0 : 1) : 2, px = x + (r() - 0.5) * 2;
      if (!ok(px, z) || !ok(px + 1.4, z) || !ok(px - 1.4, z) || r() < 0.12) continue;
      cols[k].push(trs(px, hf.at(px, z) - 0.1, z, r() * 6.28, 1, 0.9 + r() * 0.25, 1, (r() - 0.5) * 0.06));
      if (k === 1 && r() < 0.6) cols[2].push(trs(px + 2.4, hf.at(px + 2.4, z + 1.6) + 0.5, z + 1.6, r() * 6.28, 0.9, 1.3, 0.9, 1.5)); // 쓰러진 토막
    }
    const stone = new THREE.MeshStandardMaterial({ color: 0x8f93a8, roughness: 0.85, vertexColors: true });
    cols.forEach((l, i) => l.length && this.group.add(instanced(columnGeo(i), stone, l)));
    if (hf.over) { this.group.add(...skyEdge(hf, this.photo, this.photoMean, lean, hills, doors), deepSky(w, d, lean)); return; }
    for (let i = 0; i < 46; i++) {
      const side = i % 4, t = r(), off = 12 + r() * 46, x = side < 2 ? t * (w + 60) - 30 : side === 2 ? -off : w + off, z = side === 0 ? -off : side === 1 ? d + off : t * (d + 40) - 20;
      const s = 1.6 + r() * r() * 7, y = (side === 1 ? -14 : -7) - r() * 16;
      pick(rocks).push(trs(x, y, z, r() * 6.28, s, s * (0.5 + r() * 0.4), s * (0.7 + r() * 0.5), (r() - 0.5) * 0.4));
    }
    this.group.add(voidSky(w, d));
  }

  private stone(x: number, z: number, s: number, r: () => number): THREE.Matrix4 { return trs(x, this.hf.at(x, z) - 0.05, z, r() * 6.28, s, s * (0.6 + r() * 0.6), s * (0.7 + r() * 0.5)); }

  private railSegs(mission: MissionDef): Array<[number, number, number, number]> {
    const ids = new Set(mission.waves.flatMap((q) => (q.pathId ? [q.pathId] : []))), at = new Map(mission.map.points.map((q) => [q.id, q.pos]));
    const out: Array<[number, number, number, number]> = [];
    for (const p of mission.map.paths) if (ids.has(p.id)) for (let i = 0; i + 1 < p.points.length; i++) { const a = at.get(p.points[i]), b = at.get(p.points[i + 1]); if (a && b) out.push([a.x * S, a.y * S, b.x * S, b.y * S]); }
    return out;
  }

  /** 카메라가 보는 곳 둘레 상자 안을 돌고 도는 알갱이 */
  private addMotes(n: number): void {
    const mo = this.def.motes!, r = fieldRng(5), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([r(), r(), r()], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { fieldTime, eye: { value: new THREE.Vector3() }, px: { value: 1 }, col: { value: new THREE.Color(mo.color) } },
      vertexShader: /* glsl */ `uniform float fieldTime; uniform vec3 eye; uniform float px; varying float vA;
        void main() {
          vec3 box = vec3(110.0, 22.0, 80.0), q = position * box;
          q.x += fieldTime * ${mo.drift.toFixed(2)} + sin(fieldTime * 0.6 + position.z * 40.0) * 1.2; q.y -= fieldTime * ${mo.fall.toFixed(2)}; q.z += sin(fieldTime * 0.4 + position.x * 40.0) * 1.2;
          vec3 o = vec3(eye.x - 55.0, 0.0, eye.z - 40.0);
          vec3 p = o + mod(q - o, box);
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(px * ${mo.size.toFixed(2)} / -mv.z, 1.0, 9.0) ;
          vA = (0.35 + 0.65 * abs(sin(fieldTime * 0.9 + position.y * 60.0))) * smoothstep(0.0, 3.0, p.y) * smoothstep(22.0, 16.0, p.y);
        }`,
      fragmentShader: /* glsl */ `uniform vec3 col; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(col, smoothstep(0.5, 0.1, d) * vA * 0.7); }`,
    });
    this.motes = new THREE.Points(g, mat); this.motes.frustumCulled = false; this.motes.renderOrder = 3;
    this.group.add(this.motes);
  }

  /** 기기가 버거워하면 풀을 솎는다 (1 = 모두, 0 = 없음). 놓인 차례가 뒤섞여 있어 고르게 성겨진다 */
  thin(k: number): void { for (const g of this.grass) { g.im.count = Math.floor(g.n * k); g.im.visible = g.im.count > 0; } }

  /** 화면에 드는 바위·나무만 남긴다 */
  see(cam: THREE.PerspectiveCamera): void { this.cull.update(cam); }
  /** 땅이 꺼진 자리의 잔돌·덤불을 치운다 */
  swallow(x: number, z: number, r: number): void { this.cull.swallow(x, z, r); }

  update(time: number, focus: THREE.Vector3, pxPerUnit: number, day = 0): void {
    fieldTime.value = time;
    this.city?.update(time, day);
    if (this.motes) { const u = (this.motes.material as THREE.ShaderMaterial).uniforms; (u.eye.value as THREE.Vector3).copy(focus); u.px.value = pxPerUnit; }
  }
}
