/**
 * 판이 끝나는 순간의 전장 연출: 무너지는 본진의 연쇄 폭발·빛기둥·충격파·파편, 그리고 이긴 쪽엔 새벽빛, 진 쪽엔 재.
 * 규칙은 건드리지 않고 그림만 그린다. 시간은 본진이 무너진 뒤 흐른 실제 초(t)다.
 */
import * as THREE from 'three';
import type { Vec2 } from '../engine/types';
import { chunk } from './hero/bits';

const PI = Math.PI, TAU = PI * 2;
const S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fr = (x: number): number => x - Math.floor(x), rnd = (i: number): number => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);

/** 멈칫하는 시간 · 큰 글자가 물러나고 결과 창이 뜨는 때 */
export const FIN = { stop: 0.13, result: 2.2 } as const;
/** 연쇄 폭발: 때 · 세기 · 본진 가운데에서 벗어난 쪽(각도)과 거리(장면 길이) · 높이. 소리(audio.ts coreFall)와 때를 맞춘다 */
export const BLASTS: ReadonlyArray<{ at: number; k: number; a: number; d: number; y: number }> = [
  { at: 0, k: 1, a: 0, d: 0, y: 5 }, { at: 0.3, k: 0.55, a: 0.9, d: 5.5, y: 3 }, { at: 0.55, k: 0.6, a: 3.6, d: 6.5, y: 6 },
  { at: 0.85, k: 0.5, a: 5.2, d: 4.5, y: 2.5 }, { at: 1.15, k: 0.65, a: 2.2, d: 7, y: 4 }, { at: 1.5, k: 1, a: 0, d: 0, y: 3 },
];
/** 충격파 고리가 떠나는 때 */
export const RINGS: readonly number[] = [0, 0.16, 1.5];

/** 무너진 뒤 t초의 게임 빠르기: 잠깐 멈췄다가 느린 화면으로 풀린다 */
export function paceOf(t: number): number { return !(t >= 0) ? 1 : t < FIN.stop ? 0 : 0.2 + 0.3 * S(FIN.stop, 1.9, t); }
/** 화면 흔들림 0~0.75: 폭발마다 튀었다가 가라앉는다 */
export function shakeOf(t: number): number {
  if (!(t >= 0)) return 0;
  let s = 0; for (const b of BLASTS) if (t >= b.at) s += 0.55 * b.k * Math.exp(-(t - b.at) * 5.5);
  return Math.min(0.75, s);
}
/** 충격파 고리 하나의 넓이(0~1)와 짙기(0~1). age: 떠난 뒤 흐른 초 */
export function ringOf(age: number): { r: number; a: number } {
  if (!(age > 0)) return { r: 0, a: 0 };
  const e = Math.min(1, age / 1.25);
  return { r: 1 - Math.pow(Math.max(0, 1 - e), 2.6), a: Math.pow(Math.max(0, 1 - e), 1.5) * S(0, 0.06, age) };
}
/** 파편 하나의 자리 (본진 가운데 기준, 장면 길이). 땅에 닿으면 한 번 튀고 멈춘다 */
export function shardAt(i: number, t: number): { x: number; y: number; z: number; live: boolean } {
  const from = i % 3 === 0 ? 1.5 : 0, e = t - from - rnd(i + 40) * 0.12;
  if (!(e > 0)) return { x: 0, y: 0, z: 0, live: false };
  const a = rnd(i) * TAU, out = 6 + 17 * rnd(i + 9), up = 13 + 17 * rnd(i + 21), G = 30, y0 = 2 + 5 * rnd(i + 33);
  const land = (up + Math.sqrt(up * up + 2 * G * y0)) / G;
  let y: number, run: number;
  if (e < land) { y = y0 + up * e - 0.5 * G * e * e; run = e; } else {
    const e2 = e - land, up2 = up * 0.28, land2 = 2 * up2 / G;
    y = e2 < land2 ? up2 * e2 - 0.5 * G * e2 * e2 : 0; run = land + Math.min(e2, land2) * 0.5;
  }
  const d = 2.5 + out * run;
  return { x: Math.cos(a) * d, y: Math.max(0, y), z: Math.sin(a) * d, live: true };
}

/** 그림을 올릴 무대: 원작 입체 화면(Battle3D)이 그대로 맞는다 */
export interface FinaleStage {
  readonly world: THREE.Scene; readonly unit: number;
  heightAt(x: number, z: number): number;
  puff(kind: 'smoke' | 'fire' | 'spark', x: number, y: number, z: number, k: number): void;
}

/** 더해지는 빛. 밝은 땅 위에서 하얗게 타지 않게 빛깔을 어둡고 진하게 잡는다 */
export const light = (c: number, op: number, k = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).offsetHSL(0, 0.1, -0.1).multiplyScalar(k * 0.5), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, fog: false });
/** 꼭짓점마다 밝기를 정한다 (더해지는 빛에서는 어두운 곳이 곧 비치는 곳) */
export function shade(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const v = Math.min(1, Math.max(0, f(P.getX(i), P.getY(i), P.getZ(i)))); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/** 가장자리로 갈수록 옅어지는 둥근 바닥 빛 */
export const pond = (r: number): THREE.BufferGeometry => shade(new THREE.RingGeometry(0.001, r, 48, 8).rotateX(-PI / 2), (x, _y, z) => Math.pow(1 - S(0, 1, Math.hypot(x, z) / r), 1.4));
/** 안팎이 부드럽게 풀리는 고리 (반지름 1) */
export const hoop = (w: number): THREE.BufferGeometry => shade(new THREE.RingGeometry(1 - w, 1, 96, 6).rotateX(-PI / 2), (x, _y, z) => { const q = (Math.hypot(x, z) - (1 - w)) / w; return Math.pow(Math.max(0, Math.sin(Math.min(1, Math.max(0, q)) * PI)), 1.5) * (0.35 + 0.65 * q); });
/** 위로 갈수록 옅어지는 빛기둥: 여러 겹을 겹쳐 가운데가 밝다 */
export function beam(r: number, h: number, n: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = [];
  for (let s = 0; s < n; s++) {
    const q = 1 - 0.88 * s / Math.max(1, n - 1), g = new THREE.CylinderGeometry(r * q * 1.25, r * q, h, 28, 6, true).translate(0, h / 2, 0), P = g.attributes.position, at = pos.length / 3, w = 2.4 / n;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); const v = w * Math.pow(Math.max(0, 1 - P.getY(i) / h), 1.6); col.push(v, v, v); }
    const I = g.index!; for (let i = 0; i < I.count; i++) ix.push(I.getX(i) + at); g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
/** 땅에 갈라진 줄: 가운데에서 바깥으로 꺾이며 가늘어진다 */
function cracks(n: number, r: number, w: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < n; i++) {
    let a = i / n * TAU + rnd(i + 5) * 0.5, x = Math.cos(a) * r * 0.16, z = Math.sin(a) * r * 0.16; const L = r * (0.6 + 0.4 * rnd(i * 3 + 5)), N = 8;
    for (let j = 0; j < N; j++) {
      const d = L / N, b = a + (rnd(i * 11 + j + 5) - 0.5) * 1.2, X = x + Math.cos(b) * d, Z = z + Math.sin(b) * d, p = w * (1 - j / N), q = w * (1 - (j + 1) / N), nx = -Math.sin(b), nz = Math.cos(b), c0 = 1 - j / N, c1 = 1 - (j + 1) / N;
      pos.push(x + nx * p, 0, z + nz * p, X + nx * q, 0, Z + nz * q, x - nx * p, 0, z - nz * p, x - nx * p, 0, z - nz * p, X + nx * q, 0, Z + nz * q, X - nx * q, 0, Z - nz * q);
      for (const v of [c0, c1, c0, c0, c1, c1]) col.push(v, v, v);
      x = X; z = Z; a = a * 0.7 + b * 0.3;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** 둥근 점 그림 (화면 없이도 만들 수 있게 숫자로 굽는다) */
export function dot(): THREE.DataTexture {
  const N = 32, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2), o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255 * Math.pow(Math.max(0, 1 - r), 1.5); }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** 빛깔: 이기면 따뜻한 금빛·새벽빛, 지면 차갑고 어두운 붉은빛 */
const TONE = { win: { beam: 0xffb347, core: 0xffe2a8, ring: 0xffa838, crack: 0xff9a2a, pool: 0xff8a26, mote: 0xffc866 }, lose: { beam: 0xff2a1a, core: 0xff6a48, ring: 0xf02c1c, crack: 0xff3a20, pool: 0xd82014, mote: 0x55504c } } as const;

export class Finale {
  private root = new THREE.Group();
  /** 영웅 머리 위로 내리는 빛 (이긴 판) */
  private rays = new THREE.Group();
  private own: Array<{ dispose(): void }> = [];
  private was = -1;
  private at: THREE.Vector3;
  private pool: THREE.Mesh; private col: THREE.Mesh; private heart: THREE.Mesh; private crack: THREE.Mesh;
  private rings: THREE.Mesh[] = []; private flashes: THREE.Mesh[] = [];
  private shards: THREE.InstancedMesh; private motes: THREE.Points; private seeds: Float32Array;
  private halos: Array<{ g: THREE.Group; col: THREE.Mesh; pad: THREE.Mesh }> = [];
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private sc = new THREE.Vector3();

  /** pos: 무너진 본진(지도 px) · lite: 절약 화질 · heroes: 살아 있는 우리 영웅의 자리(지도 px) */
  constructor(private st: FinaleStage, readonly win: boolean, pos: Vec2, private lite: boolean, private heroes: () => Vec2[]) {
    const U = st.unit, x = pos.x * U, z = pos.y * U, C = TONE[win ? 'win' : 'lose'], keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; };
    this.at = new THREE.Vector3(x, st.heightAt(x, z), z); this.root.position.copy(this.at);
    const mesh = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y = 0): THREE.Mesh => { const o = new THREE.Mesh(keep(g), keep(m)); o.position.y = y; o.frustumCulled = false; o.visible = false; to.add(o); return o; };
    this.pool = mesh(this.root, pond(34), light(C.pool, 0.5), 0.12);
    this.crack = mesh(this.root, cracks(lite ? 9 : 14, 26, 0.5), light(C.crack, 0.9, 1.7), 0.16);
    this.col = mesh(this.root, beam(win ? 5.2 : 4.6, 80, lite ? 7 : 12), light(C.beam, 0.75, 1.5));
    this.heart = mesh(this.root, beam(win ? 1.9 : 1.7, 80, lite ? 4 : 6), light(C.core, 0.7, 1.6));
    for (let i = 0; i < RINGS.length; i++) this.rings.push(mesh(this.root, hoop(0.22), light(i === 1 ? C.core : C.ring, 0.9, 1.5), 0.2 + i * 0.04));
    const ball = keep(shade(new THREE.SphereGeometry(1, 20, 14), () => 1));
    for (let i = 0; i < BLASTS.length; i++) { const b = BLASTS[i], o = new THREE.Mesh(ball, keep(light(i % 2 ? C.core : C.ring, 0.8, 1.2))); o.position.set(Math.cos(b.a) * b.d, b.y, Math.sin(b.a) * b.d); o.visible = false; o.frustumCulled = false; this.root.add(o); this.flashes.push(o); }
    // 파편: 달아오른 돌 조각
    const n = lite ? 14 : 38;
    this.shards = new THREE.InstancedMesh(keep(chunk(0.5, 3)), keep(new THREE.MeshStandardMaterial({ color: 0x2b2624, roughness: 0.85, emissive: win ? 0x7a3208 : 0x5a1208, emissiveIntensity: 0.5 })), n);
    this.shards.frustumCulled = false; this.shards.castShadow = !lite; this.shards.count = 0; this.root.add(this.shards);
    // 하늘에서 내리는 것: 이기면 빛 조각, 지면 재
    const N = lite ? 70 : 220, P = new Float32Array(N * 3); this.seeds = new Float32Array(N); for (let i = 0; i < N; i++) this.seeds[i] = rnd(i * 7 + 2);
    const pg = keep(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const pm = keep(new THREE.PointsMaterial({ map: keep(dot()), color: new THREE.Color(C.mote).multiplyScalar(win ? 0.8 : 1), size: win ? 3 : 3.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: win ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
    this.motes = new THREE.Points(pg, pm); this.motes.frustumCulled = false; this.root.add(this.motes);
    if (win) {
      const cg = keep(beam(2.3, 40, lite ? 4 : 7)), pd = keep(pond(5));
      for (let i = 0; i < 3; i++) { const g = new THREE.Group(), col = new THREE.Mesh(cg, keep(light(0xffd48a, 0.85, 1.7))), pad = new THREE.Mesh(pd, keep(light(0xffb040, 0.7, 1.5))); pad.position.y = 0.14; col.frustumCulled = pad.frustumCulled = false; g.add(col, pad); g.visible = false; this.rays.add(g); this.halos.push({ g, col, pad }); }
    }
    st.world.add(this.root, this.rays);
  }

  private burst(i: number): void {
    const b = BLASTS[i], p = this.at, x = p.x + Math.cos(b.a) * b.d, z = p.z + Math.sin(b.a) * b.d, big = b.k >= 1, cut = this.lite ? 0.45 : 1, r = (n: number) => (Math.random() - 0.5) * n;
    const n = Math.round((big ? 16 : 8) * cut);
    for (let k = 0; k < n; k++) { this.st.puff('fire', x + r(6), p.y + b.y + r(4), z + r(6), (big ? 3.2 : 2.2) * (0.7 + Math.random() * 0.6)); this.st.puff('spark', x + r(3), p.y + b.y, z + r(3), big ? 1.6 : 1.1); }
    for (let k = 0; k < Math.round((big ? 7 : 3) * cut); k++) this.st.puff('smoke', x + r(8), p.y + b.y + 2 + r(3), z + r(8), (big ? 3 : 2) * (this.win ? 0.8 : 1.15));
  }

  /** t: 무너진 뒤 흐른 실제 초 */
  update(t: number, dt: number): void {
    if (!(t >= 0)) return;
    const op = (o: THREE.Mesh, v: number): void => { (o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, v); o.visible = v > 0.004; };
    BLASTS.forEach((b, i) => {
      if (this.was < b.at && t >= b.at) this.burst(i);
      const e = (t - b.at) / (b.k >= 1 ? 0.55 : 0.4), o = this.flashes[i];
      if (e > 0 && e < 1) { o.scale.setScalar((b.k >= 1 ? 13 : 7) * (0.25 + 0.75 * (1 - Math.pow(Math.max(0, 1 - e), 3)))); op(o, 0.8 * Math.pow(Math.max(0, 1 - e), 2)); } else o.visible = false;
    });
    // 피어오르는 연기: 진 판은 더 짙고 오래
    if (t < 6 && Math.floor(t * (this.win ? 3 : 6) * (this.lite ? 0.5 : 1)) !== Math.floor(this.was * (this.win ? 3 : 6) * (this.lite ? 0.5 : 1))) { const a = Math.random() * TAU, d = Math.random() * 7; this.st.puff('smoke', this.at.x + Math.cos(a) * d, this.at.y + 2 + Math.random() * 5, this.at.z + Math.sin(a) * d, this.win ? 2 : 3.2); if (!this.win || t < 2.5) this.st.puff('fire', this.at.x + Math.cos(a) * d, this.at.y + 1.5, this.at.z + Math.sin(a) * d, 1.8); }
    // 빛기둥: 터지며 솟았다가 가늘게 남는다
    const rise = S(0, 0.35, t), again = S(1.5, 1.65, t) * (1 - S(1.7, 2.6, t)), hold = this.win ? 0.42 + 0.06 * Math.sin(t * 2.3) : 0.4 + 0.07 * Math.sin(t * 5.1), w = rise * (1 - (1 - hold) * S(0.5, 1.4, t)) + again * 0.5;
    this.col.scale.set(Math.max(1e-3, 0.5 + 0.9 * w), Math.max(1e-3, rise), Math.max(1e-3, 0.5 + 0.9 * w)); op(this.col, 0.75 * Math.min(1, w + 0.15) * rise);
    this.heart.scale.set(Math.max(1e-3, 0.6 + w), Math.max(1e-3, rise), Math.max(1e-3, 0.6 + w)); op(this.heart, 0.7 * Math.min(1, w * 1.2) * rise); this.heart.rotation.y = t * 0.7;
    op(this.pool, (this.win ? 0.5 : 0.62) * rise * (0.75 + 0.25 * Math.sin(t * (this.win ? 1.7 : 4.3)))); this.pool.scale.setScalar(0.35 + 0.65 * S(0, 0.9, t));
    op(this.crack, 0.9 * S(0.02, 0.2, t) * (0.72 + 0.28 * Math.sin(t * 6.1)) * (1 - 0.55 * S(3, 7, t))); this.crack.scale.setScalar(0.3 + 0.7 * S(0, 0.5, t));
    this.rings.forEach((o, i) => { const q = ringOf(t - RINGS[i]); o.scale.setScalar(Math.max(1e-3, (i === 1 ? 30 : 52) * q.r)); op(o, (i === 1 ? 0.6 : 0.9) * q.a); });
    // 파편
    const n = this.shards.instanceMatrix.count; let any = false;
    for (let i = 0; i < n; i++) { const p = shardAt(i, t), s = p.live ? 0.6 + 1.2 * rnd(i + 60) : 0, spin = p.y > 0.01 ? t * (2 + 4 * rnd(i + 70)) : 3 * rnd(i + 70); any ||= p.live; this.m4.compose(this.v.set(p.x, p.y + 0.25 * s, p.z), this.q.setFromEuler(this.e.set(spin, spin * 0.7 + i, i)), this.sc.setScalar(Math.max(1e-4, s))); this.shards.setMatrixAt(i, this.m4); }
    this.shards.count = any ? n : 0; this.shards.instanceMatrix.needsUpdate = true;
    (this.shards.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 * (1 - 0.85 * S(1.5, 5, t));
    // 빛 조각·재: 넓게 흩어져 천천히 내린다
    const P = this.motes.geometry.attributes.position as THREE.BufferAttribute, fall = this.win ? 2.6 : 4.2, top = 46;
    for (let i = 0; i < P.count; i++) { const s = this.seeds[i], y = top * (1 - fr(s * 3.1 + t * fall * (0.6 + 0.8 * rnd(i + 3)) / top)), sway = Math.sin(t * (0.7 + s) + i) * (this.win ? 1.6 : 2.6); P.setXYZ(i, (rnd(i + 11) - 0.5) * 150 + sway, y, (rnd(i + 17) - 0.5) * 84 + Math.cos(t * 0.6 + i) * 1.2 + (this.win ? 0 : t * 0.8 * (rnd(i + 5) - 0.3))); }
    P.needsUpdate = true; (this.motes.material as THREE.PointsMaterial).opacity = (this.win ? 0.85 : 0.6) * S(0.5, 1.8, t);
    // 살아 있는 우리 영웅 머리 위로 내리는 빛
    if (this.halos.length) {
      const at = this.heroes(), U = this.st.unit, on = S(0.7, 1.5, t);
      this.halos.forEach((h, i) => { const p = at[i]; h.g.visible = !!p && on > 0.01; if (!p) return; const x = p.x * U, z = p.y * U, k = 0.85 + 0.15 * Math.sin(t * 2.4 + i * 2); h.g.position.set(x, this.st.heightAt(x, z), z); h.col.scale.set(on * k, 1, on * k); (h.col.material as THREE.MeshBasicMaterial).opacity = 0.42 * on; h.pad.scale.setScalar(Math.max(1e-3, on * (1 + 0.08 * Math.sin(t * 3 + i)))); (h.pad.material as THREE.MeshBasicMaterial).opacity = 0.5 * on * k; });
    }
    this.was = t; void dt;
  }

  dispose(): void { this.root.removeFromParent(); this.rays.removeFromParent(); this.shards.dispose(); for (const o of this.own) o.dispose(); this.own = []; }
}
