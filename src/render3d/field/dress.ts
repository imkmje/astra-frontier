/**
 * 전장 꾸미기 (5.42.0): 지형 정보(biomes.ts 의 dress)를 받아 절벽·바위·풀·나무·떠다니는 먼지를 놓는다.
 */
import * as THREE from 'three';
import { fbm } from '../../mockup/terrain';
import type { MissionDef } from '../../engine/types';
import { S, type Heightfield } from '../terrain3d';
import { fieldRng, fieldTime, instanced, trs } from './shared';
import { carveRock, rockSkin, type RockStyle } from './rocks';
import { buildGrass, bushGeo, leafMat, placeLeaves, treeGeo, type GrassSpec } from './plants';

export interface DressDef {
  rock: RockStyle;
  rockTint: [number, number, number];
  cap: [number, number, number]; capK: number;
  grass?: GrassSpec;
  leaves?: { root: number; tints: number[]; bushes: number; trees: number };
  /** 떠다니는 알갱이: 꽃가루·먼지·눈·재 */
  motes?: { color: number; count: number; size: number; fall: number; drift: number };
}

/** 화질별 양: 풀 · 바위 조밀도 · 알갱이 */
export interface DressAmount { grass: number; rock: number; motes: number }

export class FieldDress {
  readonly group = new THREE.Group();
  readonly skin: THREE.MeshStandardMaterial;
  private motes: THREE.Points | null = null;
  private grass: Array<{ im: THREE.InstancedMesh; n: number }> = [];

  constructor(private readonly def: DressDef, mission: MissionDef, private readonly hf: Heightfield, photo: THREE.Texture, amount: DressAmount) {
    this.skin = rockSkin(photo, def.rockTint, def.cap, def.capK);
    this.group.userData.noShadow = true; // 그림자 여부는 여기서 하나씩 정한다
    this.build(mission, amount);
  }

  private build(mission: MissionDef, amount: DressAmount): void {
    const { hf, def } = this, m = mission.map;
    const r = fieldRng((m.terrain.contourSeed % 997) + 41);
    const w = hf.w, d = hf.d;
    const cliffs: THREE.Matrix4[][] = [[], [], []], rocks: THREE.Matrix4[][] = [[], [], []], stones: THREE.Matrix4[][] = [[], []];
    const bushes: THREE.Matrix4[][] = [[], []], trees: THREE.Matrix4[][] = [[], []];
    const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
    const boulder = (x: number, z: number, s: number) => pick(rocks).push(trs(x, hf.at(x, z) - 0.12 * s, z, r() * 6.28, s, s * (0.75 + r() * 0.6), s, (r() - 0.5) * 0.3));
    const free = (x: number, z: number, pad: number) => m.points.every((p) => p.kind === 'waypoint' || p.kind === 'defenseLine' || Math.hypot(p.pos.x * S - x, p.pos.y * S - z) > p.radius * S + pad);

    // 1) 지나갈 수 없는 언덕: 둘레를 절벽 판으로 두르고, 발치에 떨어진 바위, 위에는 덤불
    for (const poly of m.terrain.blockers) {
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
          pick(cliffs).push(trs(px, foot - 0.5, pz, Math.atan2(nx, nz) + (r() - 0.5) * 0.5, 2.6 + r() * 1.3, H * ((j % 2 ? 0.95 : 0.66) + r() * 0.26) + 0.5, 2.3 + r() * 0.8, -0.05));
          if (r() < 0.65) { const o = 1 + r() * 1.6; boulder(x + nx * o + (r() - 0.5) * 2, z + nz * o + (r() - 0.5) * 2, 0.6 + r() * 1.1); }
          for (let q = 0; q < 3; q++) { const o = 1 + r() * 4; pick(stones).push(this.stone(x + nx * o + (r() - 0.5) * 3, z + nz * o + (r() - 0.5) * 3, 0.14 + r() * 0.3, r)); }
          if (def.leaves && r() < 0.5) { const o = 5 + r() * 4; const bx = x - nx * o, bz = z - nz * o; pick(bushes).push(trs(bx, hf.at(bx, bz) - 0.1, bz, r() * 6.28, 0.8 + r() * 0.9)); }
        }
      }
    }
    // 2) 맵 바깥 산자락: 바위와 나무 (아래쪽은 화면을 가리지 않게 멀리)
    const nOut = Math.round(90 * (0.5 + amount.rock * 0.5));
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
      if (r() < 0.6) { const bx = x + (r() - 0.5) * 6, bz = z + (r() - 0.5) * 6; pick(bushes).push(trs(bx, hf.at(bx, bz) - 0.1, bz, r() * 6.28, 0.9 + r())); }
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
    cliffs.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 2, { ...st, cuts: st.cuts + 2 }, 5, 'cliff'), this.skin, l)));
    rocks.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 31, st, 4, 'boulder'), this.skin, l)));
    stones.forEach((l, i) => l.length && G.add(instanced(carveRock(i * 5 + 61, { cuts: 6, strata: 0, cracks: 0 }, 1, 'boulder'), this.skin, l, false)));
    if (def.leaves) {
      const mat = leafMat(def.leaves.root), bark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
      bushes.forEach((l, i) => l.length && G.add(placeLeaves(bushGeo(i), mat, l, def.leaves!.tints, i + 3)));
      trees.forEach((l, i) => { if (!l.length) return; const t = treeGeo(i); G.add(instanced(t.trunk, bark, l), placeLeaves(t.crown, mat, l, def.leaves!.tints, i + 9)); });
    }
    if (def.grass && amount.grass > 0) {
      const rails = this.railSegs(mission);
      const want = (x: number, z: number) => {
        if (hf.rockAt(x, z) > 0.35) return 0;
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

  update(time: number, focus: THREE.Vector3, pxPerUnit: number): void {
    fieldTime.value = time;
    if (this.motes) { const u = (this.motes.material as THREE.ShaderMaterial).uniforms; (u.eye.value as THREE.Vector3).copy(focus); u.px.value = pxPerUnit; }
  }
}
