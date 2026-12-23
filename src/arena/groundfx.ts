/**
 * 땅에 남는 자리의 입체 그림: 녹스의 어둠(그늘·별빛·금빛 코로나, 개기 일식은 검은 해), 루엔의 꽃가루 폭풍(소용돌이치는 알갱이·꽃잎), 로코의 선로(자갈·침목·레일·흐르는 빛).
 * 규칙(ground.ts 의 a.fields)은 읽기만 한다. 범위는 규칙의 반지름·폭과 똑같이 그리고, 적의 자리는 가장자리가 붉다.
 * 바닥 그림은 꼭짓점마다 땅 높이에 맞춰 깔아 비탈에서도 묻히지 않는다.
 */
import * as THREE from 'three';
import { dot, light, type FinaleStage } from './finale';
import type { Field } from './ground';
import { SIGHT, kindOf, living, type ArenaState } from './rules';

const PI = Math.PI, TAU = PI * 2;
const C01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0); // NaN 도 0
const S = (a: number, b: number, x: number): number => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fr = (x: number): number => x - Math.floor(x), rnd = (i: number): number => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);

/** cap 한꺼번에 그리는 자리 수 · in 나타나는 시간 · out 스러지는 시간 · lay 선로가 다 놓이는 시간 · ties 침목 수의 상한 · gauge 레일 사이 반폭(장면 길이) */
export const GFX = { cap: 10, in: 0.35, out: 0.6, lay: 0.5, ties: 64, gauge: 1.9 } as const;

/** 자리의 짙기 0~1: 깔릴 때 떠오르고 끝날 무렵 옅어진다 (now·at·until 은 판의 시간) */
export function fadeOf(now: number, at: number, until: number): number { return C01(Math.min((now - at) / GFX.in, (until - now) / GFX.out)); }
/** 선로의 i번째 조각(모두 n개)이 놓인 정도 0~1: 발밑에서 끝 쪽으로 차례로 떨어져 놓인다 (age: 깔린 뒤 흐른 초) */
export function layOf(i: number, n: number, age: number): number { return !(n > 0) ? 0 : S(0, 0.12, age - GFX.lay * C01(i / n)); }
/** 선로 길이(장면 길이)에 놓을 침목 수 */
export function tiesOf(len: number, lite: boolean): number { return Math.max(2, Math.min(GFX.ties, Math.ceil((len > 0 ? len : 0) / (lite ? 2.6 : 1.9)) + 1)); }
/** 알갱이 수: stars 어둠의 별빛 · mist 안개 · grain 꽃가루 · petal 꽃잎 · flow 선로 위 빛 */
export const grainsOf = (lite: boolean): { stars: number; mist: number; grain: number; petal: number; flow: number } => (lite ? { stars: 30, mist: 4, grain: 90, petal: 26, flow: 5 } : { stars: 70, mist: 8, grain: 220, petal: 60, flow: 8 });
/** 소용돌이치는 알갱이 하나의 자리 (가운데 기준, 반지름 1). 둘레 쪽이 촘촘하고 안쪽으로 조금씩 빨려든다. y 는 땅 위 높이 0~1 */
export function swirlAt(i: number, t: number): { x: number; y: number; z: number; a: number } {
  if (!Number.isFinite(t)) t = 0;
  const life = fr(rnd(i + 5) + t * (0.07 + 0.06 * rnd(i + 9))), d = Math.min(0.98, (0.42 + 0.56 * Math.sqrt(rnd(i))) * (1 - 0.22 * life));
  const w = rnd(i + 2) * TAU + t * (0.5 + 0.5 * rnd(i + 3)) / Math.max(0.3, d);
  return { x: Math.cos(w) * d, y: C01(0.12 + 0.75 * rnd(i + 7) * (0.4 + 0.6 * Math.sin(life * PI)) + 0.08 * Math.sin(t * 2 + i)), z: Math.sin(w) * d, a: Math.sin(life * PI) };
}

type Kind = Field['kind'];
/** 땅에 맞춰 깔 바닥 그림 하나 */
interface Sheet { mesh: THREE.Mesh; base: Float32Array; lift: number; polar?: boolean }
interface Slot {
  kind: Kind; g: THREE.Group; own: Array<{ dispose(): void }>; sheets: Sheet[]; key: string;
  id: number; live: boolean; gone: number; k: number; /** 시야에 든 정도 */ eye: number; foe: boolean; at: number; total: boolean;
  /** 원(어둠·꽃가루) */ shade?: THREE.Mesh; rim?: THREE.Mesh; rim2?: THREE.Mesh; rays?: THREE.Mesh[]; pts?: THREE.Points; fog?: THREE.Points; petals?: THREE.InstancedMesh; sun?: THREE.Group; halo?: THREE.Sprite; flare?: THREE.Sprite;
  /** 선로 */ bed?: THREE.Mesh; edge?: THREE.Mesh; ties?: THREE.InstancedMesh; bars?: THREE.InstancedMesh; flow?: THREE.InstancedMesh; n?: number; len?: number; laid?: boolean;
  cx: number; cz: number; r: number; dx: number; dz: number;
}

/** 가운데가 차고 가장자리가 부드럽게 스러지는 원판 (반지름 1 이 규칙의 범위). f: 반지름 0~1.06 → 짙기 */
function disc(seg: number, f: (q: number) => number): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, 1.06, seg, 10).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 4).fill(1);
  for (let i = 0; i < P.count; i++) c[i * 4 + 3] = C01(f(Math.hypot(P.getX(i), P.getZ(i))));
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
/** 고리 (r0~r1). 더해지는 빛이라 밝기를 꼭짓점 빛깔에 담는다: 안팎이 풀린다 */
function band(r0: number, r1: number, seg: number, peak = 0.5): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(r0, r1, seg, 4).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const q = (Math.hypot(P.getX(i), P.getZ(i)) - r0) / (r1 - r0), v = q < peak ? S(0, peak, q) : 1 - S(peak, 1, q); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/** 가장자리에서 안팎으로 뻗는 가는 빛살 (seed 로 모양을 달리한다). 자리는 (각도, 반지름 쪽, 옆 쪽)으로 적어 두었다가 놓을 때 펼친다: 큰 어둠에서도 빛살이 굵어지지 않는다 */
function spikes(n: number, seed: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i + rnd(i + seed)) / n * TAU, out = 0.03 + 0.11 * rnd(i * 3 + seed), inn = 0.04 + 0.13 * rnd(i * 7 + seed), w = 0.007 + 0.009 * rnd(i * 5 + seed), c = Math.cos(a), s = Math.sin(a);
    const P = [[-inn, 0, 0], [0, w, 1], [0, -w, 1], [out, 0, 0]]; void c; void s;
    for (const j of [0, 1, 2, 1, 3, 2]) { pos.push(a, P[j][0], P[j][1]); col.push(P[j][2], P[j][2], P[j][2]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** 선로의 자갈 바닥과 가장자리 줄: 길이 1(z 0~1), 반폭 1(x -1~1). 바닥은 가장자리로 스러진다 */
function strip(seg: number, edge: boolean): THREE.BufferGeometry {
  const X = edge ? [-1.03, -0.98, -0.92, 0.92, 0.98, 1.03] : [-1, -0.8, -0.45, 0, 0.45, 0.8, 1], V = edge ? [0, 1, 0, 0, 1, 0] : [0, 0.8, 1, 0.92, 1, 0.8, 0];
  const pos: number[] = [], col: number[] = [], ix: number[] = [], W = X.length;
  for (let j = 0; j <= seg; j++) for (let i = 0; i < W; i++) { const end = S(0, 0.04, j / seg) * (1 - S(0.96, 1, j / seg)), v = V[i] * (edge ? 0.35 + 0.65 * end : end); pos.push(X[i], 0, j / seg); if (edge) col.push(v, v, v); else col.push(1, 1, 1, v); }
  for (let j = 0; j < seg; j++) for (let i = 0; i < W - 1; i++) { if (edge && i === 2) continue; const p = j * W + i; ix.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, edge ? 3 : 4)); g.setIndex(ix); return g;
}
/** 앞을 가리키는 꺾쇠 (선로 위로 흐르는 빛). z 가 나아가는 쪽 */
function chevron(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], w = 0.28;
  for (const sx of [-1, 1]) { const P = [[0, 0, 0.9], [0, 0, 0.9 - w], [sx, 0, 0], [sx, 0, -w]]; for (const j of [0, 1, 2, 2, 1, 3]) { pos.push(P[j][0], 0, P[j][2]); const v = j < 2 ? 1 : 0.25; col.push(v, v, v); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** 검은 해(가운데가 검고 둘레에 금빛 코로나)와 그 빛살 그림 */
function sunTex(rays: boolean): THREE.DataTexture {
  const N = 96, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5) / N * 2 - 1, py = (y + 0.5) / N * 2 - 1, r = Math.hypot(px, py), w = Math.atan2(py, px), o = (y * N + x) * 4;
    if (rays) { const k = Math.pow(Math.abs(Math.sin(w * 6 + 0.4)), 14) * 0.7 + Math.pow(Math.abs(Math.sin(w * 13 + 1.3)), 10) * 0.35, v = k * S(0.3, 0.38, r) * Math.pow(C01(1 - r), 1.6); d[o] = 255; d[o + 1] = 190; d[o + 2] = 90; d[o + 3] = 255 * C01(v); }
    else { const core = 1 - S(0.36, 0.4, r), glow = S(0.33, 0.4, r) * Math.pow(C01(1 - (r - 0.4) / 0.6), 2.6), a = Math.max(core * 0.96, glow); d[o] = 255 * glow * (1 - core); d[o + 1] = 176 * glow * (1 - core); d[o + 2] = 80 * glow * (1 - core) + 10 * core; d[o + 3] = 255 * C01(a); }
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/** 빛깔. 우리 편은 금빛, 적은 붉은빛 가장자리 */
const TONE = { gold: 0xffb347, red: 0xff3a22, night: 0x0b0722, star: 0xb8a8ff, mist: 0x4a3a9a, amber: 0xffb52e, bed: 0x756a5c, flow: 0xffc070 } as const;

/** 우리 눈에 드는 자리인가: 우리 것은 늘, 적의 것은 우리 편 누군가의 시야가 자리에 닿을 때만 (안개 속 적의 위치를 알려 주지 않게) */
export function inView(a: ArenaState, f: Pick<Field, 'side' | 'pos' | 'to' | 'r'>): boolean {
  if (f.side === 'player') return true;
  const dx = f.to ? f.to.x - f.pos.x : 0, dy = f.to ? f.to.y - f.pos.y : 0, l2 = dx * dx + dy * dy;
  for (const u of living(a, 'player')) {
    const px = u.pos.x - f.pos.x, py = u.pos.y - f.pos.y, k = l2 ? Math.min(1, Math.max(0, (px * dx + py * dy) / l2)) : 0;
    if (Math.hypot(px - dx * k, py - dy * k) < (SIGHT[kindOf(a, u)] ?? 300) + (f.to ? 0 : f.r)) return true;
  }
  return false;
}

export class GroundFx {
  private root = new THREE.Group();
  private slots: Slot[] = [];
  private shared: Array<{ dispose(): void }> = [];
  private tex: THREE.DataTexture | null = null; private sunA: THREE.DataTexture | null = null; private sunB: THREE.DataTexture | null = null;
  private was = -1;
  private o = new THREE.Object3D();

  constructor(private st: FinaleStage, private lite: boolean) { st.world.add(this.root); }

  /** 지금 그리는 자리 수 */
  get count(): number { return this.slots.filter((s) => s.live).length; }

  private H(x: number, z: number): number { return this.st.heightAt(x, z) || 0; }
  private keep<T extends { dispose(): void }>(o: T, to: Array<{ dispose(): void }>): T { to.push(o); return o; }

  /** 바닥 그림을 땅 높이에 맞춰 깐다 (꼭짓점의 x·z 는 가운데 기준으로 이미 놓여 있다) */
  private drape(s: Slot, y0: number): void {
    for (const q of s.sheets) {
      const P = q.mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) P.setY(i, this.H(s.cx + P.getX(i), s.cz + P.getZ(i)) - y0 + q.lift);
      P.needsUpdate = true;
    }
  }
  /** 땅에 깔리는 그림 하나를 만든다 (꼭짓점 높이를 바꾸므로 자리마다 제 것을 갖는다) */
  private sheet(s: Slot, geo: THREE.BufferGeometry, m: THREE.Material, lift: number, order: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.keep(geo, s.own), this.keep(m, s.own)); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -30;
    mesh.frustumCulled = false; mesh.renderOrder = order; s.g.add(mesh); s.sheets.push({ mesh, base: Float32Array.from(geo.attributes.position.array as ArrayLike<number>), lift }); return mesh;
  }
  private veil(c: number): THREE.MeshBasicMaterial { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, fog: false, side: THREE.DoubleSide }); }

  private make(kind: Kind): Slot {
    const g = new THREE.Group(); g.visible = false; this.root.add(g);
    const s: Slot = { kind, g, own: [], sheets: [], key: '', id: -1, live: false, gone: 0, k: 0, eye: 1, foe: false, at: 0, total: false, cx: 0, cz: 0, r: 1, dx: 0, dz: 1 };
    const N = grainsOf(this.lite), seg = this.lite ? 40 : 64; this.tex ??= this.keep(dot(), this.shared);
    const points = (n: number, size: number, c: number, add: boolean): THREE.Points => {
      const pg = this.keep(new THREE.BufferGeometry(), s.own); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(pg, this.keep(new THREE.PointsMaterial({ map: this.tex, color: c, size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }), s.own));
      p.frustumCulled = false; p.renderOrder = 7; g.add(p); return p;
    };
    if (kind === 'dark') {
      // 그늘: 범위 끝(1)에서 반쯤 풀리고 조금 밖에서 사라진다. 가운데는 살짝 옅어 안의 영웅이 또렷하다
      s.shade = this.sheet(s, disc(seg, (q) => (0.8 + 0.2 * S(0.25, 0.8, q)) * (1 - S(0.93, 1.05, q))), this.veil(TONE.night), 0.1, 3);
      s.rim = this.sheet(s, band(0.97, 1.008, seg * 1.5, 0.7), light(TONE.gold, 0, 2.2), 0.16, 5);
      s.rim2 = this.sheet(s, band(0.86, 1.0, seg, 0.85), light(TONE.gold, 0, 0.4), 0.14, 4);
      s.rays = [this.sheet(s, spikes(this.lite ? 26 : 44, 3), light(TONE.gold, 0, 2.2), 0.18, 5), this.sheet(s, spikes(this.lite ? 20 : 36, 91), light(TONE.gold, 0, 2), 0.18, 5)]; for (const q of s.sheets.slice(-2)) q.polar = true;
      s.pts = points(N.stars, 3, new THREE.Color(TONE.star).multiplyScalar(0.8).getHex(), true);
      s.fog = points(N.mist, 45, new THREE.Color(TONE.mist).multiplyScalar(0.5).getHex(), true);
      // 개기 일식의 검은 해: 늘 화면을 바라본다
      this.sunA ??= this.keep(sunTex(false), this.shared); this.sunB ??= this.keep(sunTex(true), this.shared);
      s.sun = new THREE.Group();
      s.flare = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.sunB, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }), s.own));
      s.halo = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.sunA, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }), s.own));
      s.flare.renderOrder = 9; s.halo.renderOrder = 10; s.sun.add(s.flare, s.halo); s.sun.visible = false; g.add(s.sun);
    } else if (kind === 'pollen') {
      s.rim = this.sheet(s, band(0.976, 1.006, seg * 1.5, 0.7), light(TONE.gold, 0, 1.7), 0.16, 5);
      s.rim2 = this.sheet(s, band(0.78, 1.0, seg, 0.9), light(TONE.amber, 0, 0.4), 0.14, 4);
      s.pts = points(N.grain, 3.6, 0xffd76a, false); // 화각이 좁아 점은 적힌 크기의 1/4 쯤으로 보인다
      const pg = this.keep(new THREE.CircleGeometry(1.35, 7).scale(1, 0.55, 1), s.own);
      s.petals = new THREE.InstancedMesh(pg, this.keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }), s.own), N.petal);
      const c = new THREE.Color(); for (let i = 0; i < N.petal; i++) s.petals.setColorAt(i, c.set([0xffe9c2, 0xffc9d6, 0xffd27a, 0xfff3dc][i % 4]));
      s.petals.frustumCulled = false; s.petals.renderOrder = 7; g.add(s.petals);
    } else {
      const sg = this.lite ? 18 : 30;
      s.bed = this.sheet(s, strip(sg, false), this.veil(TONE.bed), 0.06, 3); { const bm = s.bed.material as THREE.Material; bm.polygonOffsetFactor = -1; bm.polygonOffsetUnits = -4; } // 침목을 덮지 않게 조금만 민다
      s.edge = this.sheet(s, strip(sg, true), light(TONE.gold, 0, 1.5), 0.14, 5);
      const wood = this.keep(new THREE.MeshStandardMaterial({ color: 0x6e4e32, roughness: 0.9, emissive: 0x21160c, emissiveIntensity: 0.5 }), s.own), steel = this.keep(new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.28, metalness: 0.8, emissive: 0x59626e, emissiveIntensity: 1 }), s.own);
      s.ties = new THREE.InstancedMesh(this.keep(new THREE.BoxGeometry(1, 0.42, 0.9), s.own), wood, GFX.ties);
      s.bars = new THREE.InstancedMesh(this.keep(new THREE.BoxGeometry(0.42, 0.36, 1), s.own), steel, GFX.ties * 2);
      s.flow = new THREE.InstancedMesh(this.keep(chevron(), s.own), this.keep(light(TONE.flow, 0, 1.6), s.own), N.flow);
      for (const m of [s.ties, s.bars, s.flow]) { m.frustumCulled = false; m.count = 0; g.add(m); }
      s.ties.receiveShadow = true; s.bars.castShadow = s.ties.castShadow = !this.lite; s.flow.renderOrder = 6;
    }
    return s;
  }

  private tint(s: Slot): void {
    const edge = s.foe ? TONE.red : TONE.gold, set = (m: THREE.Mesh | undefined, c: number, k: number): void => { if (m) (m.material as THREE.MeshBasicMaterial).color.copy(light(c, 0, k).color); };
    if (s.kind === 'dark') { set(s.rim, edge, s.foe ? 2.6 : 2.2); set(s.rim2, s.foe ? 0xc0301c : 0x5a3fd0, s.foe ? 0.4 : 0.32); for (const r of s.rays ?? []) set(r, s.foe ? 0xff5a2a : TONE.gold, 2.1); }
    else if (s.kind === 'pollen') { set(s.rim, edge, s.foe ? 2.2 : 1.7); set(s.rim2, s.foe ? 0xff5a2a : TONE.amber, 0.4); }
    else { set(s.edge, edge, s.foe ? 2 : 1.4); if (s.flow) (s.flow.material as THREE.MeshBasicMaterial).color.copy(light(s.foe ? TONE.red : TONE.flow, 0, 1.6).color); }
  }

  /** 선로 조각을 놓는다. age: 깔린 뒤 흐른 초 · sink: 걷히며 가라앉는 정도 0~1 */
  private rails(s: Slot, age: number, sink: number): void {
    const o = this.o, n = s.n ?? 0, L = s.len ?? 0, yaw = Math.atan2(s.dx, s.dz), nx = s.dz, nz = -s.dx, T = s.ties!, B = s.bars!;
    const y0 = s.g.position.y, hw = Math.min(GFX.gauge, s.r * 0.36), tie = Math.min(hw * 1.7, s.r * 0.72);
    for (let i = 0; i < n; i++) {
      const q = n > 1 ? i / (n - 1) : 0, d = q * L, x = s.cx + s.dx * d, z = s.cz + s.dz * d, k = layOf(i, n, age) * (1 - sink), drop = (1 - layOf(i, n, age)) * 2.4;
      o.position.set(s.dx * d, this.H(x, z) - y0 + 0.3 + drop - 0.3 * sink, s.dz * d); o.rotation.set(0, yaw + (rnd(i + s.id) - 0.5) * 0.05, 0); o.scale.set(Math.max(1e-3, tie * 2 * k), Math.max(1e-3, k), Math.max(1e-3, k)); o.updateMatrix(); T.setMatrixAt(i, o.matrix);
      if (i === n - 1) break;
      // 레일 한 토막: 이 침목에서 다음 침목까지, 땅의 기울기를 따라 눕힌다
      const d2 = (i + 1) / (n - 1) * L, seg = d2 - d, mx = s.cx + s.dx * (d + seg / 2), mz = s.cz + s.dz * (d + seg / 2);
      for (const side of [-1, 1]) {
        const ax = x + nx * hw * side, az = z + nz * hw * side, bx = ax + s.dx * seg, bz = az + s.dz * seg, ha = this.H(ax, az), hb = this.H(bx, bz);
        o.position.set(mx - s.cx + nx * hw * side, (ha + hb) / 2 - y0 + 0.66 + drop - 0.3 * sink, mz - s.cz + nz * hw * side); o.rotation.set(-Math.atan2(hb - ha, seg || 1), yaw, 0, 'YXZ'); o.scale.set(Math.max(1e-3, k), Math.max(1e-3, k), Math.max(1e-3, (seg + 0.04) * k)); o.updateMatrix(); B.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), o.matrix);
      }
    }
    T.count = n; B.count = Math.max(0, (n - 1) * 2); T.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true;
  }

  private place(s: Slot, f: Field): void {
    const U = this.st.unit, cx = f.pos.x * U, cz = f.pos.y * U, r = Math.max(0.1, f.r * U);
    let key: string;
    if (f.to) {
      const ex = f.to.x * U - cx, ez = f.to.y * U - cz, L = Math.hypot(ex, ez) || 0.1; key = `${cx.toFixed(2)},${cz.toFixed(2)},${ex.toFixed(2)},${ez.toFixed(2)},${r}`;
      if (key !== s.key) {
        s.cx = cx; s.cz = cz; s.r = r; s.dx = ex / L; s.dz = ez / L; s.len = L; s.n = tiesOf(L, this.lite); s.laid = false;
        const y0 = this.H(cx, cz); s.g.position.set(cx, y0, cz);
        // 바닥 띠: x 는 폭, z 는 길이
        for (const q of s.sheets) { const P = q.mesh.geometry.attributes.position as THREE.BufferAttribute, b = q.base; for (let i = 0; i < P.count; i++) P.setXYZ(i, s.dz * b[i * 3] * r + s.dx * b[i * 3 + 2] * L, 0, -s.dx * b[i * 3] * r + s.dz * b[i * 3 + 2] * L); }
        this.drape(s, y0);
      }
    } else {
      key = `${cx.toFixed(2)},${cz.toFixed(2)},${r}`;
      if (key !== s.key) {
        s.cx = cx; s.cz = cz; s.r = r; const y0 = this.H(cx, cz); s.g.position.set(cx, y0, cz);
        const ref = Math.min(r, 20);
        for (const q of s.sheets) {
          const P = q.mesh.geometry.attributes.position as THREE.BufferAttribute, b = q.base;
          for (let i = 0; i < P.count; i++) {
            if (q.polar) { const c = Math.cos(b[i * 3]), w = Math.sin(b[i * 3]), R = r + b[i * 3 + 1] * ref, t = b[i * 3 + 2] * ref; P.setX(i, c * R - w * t); P.setZ(i, w * R + c * t); }
            else { P.setX(i, b[i * 3] * r); P.setZ(i, b[i * 3 + 2] * r); }
          }
        }
        this.drape(s, y0);
      }
    }
    s.key = key;
  }

  /** 그리기 직전에 한 번: 자리마다 그림을 맞추고 움직인다. real: 실제 초 (일렁임에 쓴다) */
  draw(a: ArenaState, real: number): void {
    const dt = this.was < 0 ? 0 : C01((real - this.was) / 0.25) * 0.25; this.was = real;
    const now = a.b.time, t = Number.isFinite(real) ? real : 0;
    for (const s of this.slots) if (s.live) s.gone += dt + 1e-6; // 이번에 다시 보이면 0 으로 돌아간다
    for (const f of a.fields) {
      let s = this.slots.find((q) => q.live && q.id === f.id);
      if (!s) {
        if (this.count >= GFX.cap) continue;
        s = this.slots.find((q) => !q.live && q.kind === f.kind); if (!s) this.slots.push(s = this.make(f.kind));
        s.live = true; s.id = f.id; s.key = ''; s.foe = f.side !== 'player'; s.total = f.kind === 'dark' && f.follow !== undefined; s.at = f.at; this.tint(s);
      }
      s.gone = 0; const eye = inView(a, f) ? 1 : 0; s.eye = s.key ? s.eye + (eye - s.eye) * Math.min(1, dt * 6) : eye; s.k = fadeOf(now, f.at, f.until) * s.eye; this.place(s, f);
    }
    const op = (o: THREE.Object3D | undefined, v: number): void => { if (!o) return; ((o as THREE.Mesh).material as THREE.Material).opacity = C01(v); o.visible = v > 0.004; };
    for (const s of this.slots) {
      if (!s.live) continue;
      // 규칙에서 갑자기 걷힌 자리는 잠깐 사이에 스러진다
      const k = s.k * (1 - C01(s.gone / 0.3));
      if (s.gone >= 0.3 || a.winner && k <= 0) { s.live = false; s.g.visible = false; continue; }
      s.g.visible = k > 0.004; if (!s.g.visible) continue;
      const r = s.r, y0 = s.g.position.y, ph = s.id * 1.7;
      if (s.kind === 'dark') {
        op(s.shade, 0.68 * k);
        op(s.rim, k * (0.78 + 0.22 * Math.sin(t * 3.1 + ph))); op(s.rim2, k * (0.5 + 0.12 * Math.sin(t * 1.3 + ph)));
        s.rays!.forEach((m, i) => op(m, k * (0.5 + 0.5 * Math.sin(t * (2.1 + i * 1.3) + ph + i * 2)) * 0.9));
        const P = s.pts!.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < P.count; i++) { const d = Math.sqrt(rnd(i + 1)) * 0.9, w = rnd(i + 4) * TAU + t * 0.09 / Math.max(0.25, d), x = Math.cos(w) * d * r, z = Math.sin(w) * d * r; P.setXYZ(i, x, this.H(s.cx + x, s.cz + z) - y0 + 0.5 + 3.2 * rnd(i + 8) + 0.3 * Math.sin(t * 1.4 + i), z); }
        P.needsUpdate = true; (s.pts!.material as THREE.PointsMaterial).opacity = C01(0.75 * k * (0.8 + 0.2 * Math.sin(t * 2.3 + ph))); s.pts!.visible = true;
        const F = s.fog!.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < F.count; i++) { const d = 0.25 + 0.5 * rnd(i + 21), w = i / F.count * TAU - t * 0.13 + ph, x = Math.cos(w) * d * r, z = Math.sin(w) * d * r; F.setXYZ(i, x, this.H(s.cx + x, s.cz + z) - y0 + 3.4, z); }
        F.needsUpdate = true; const fm = s.fog!.material as THREE.PointsMaterial; fm.size = Math.min(70, 1.6 * r); fm.opacity = C01(0.42 * k);
        // 개기 일식: 검은 해가 가운데 위에 떠서 천천히 숨쉰다
        s.sun!.visible = s.total;
        if (s.total) { const up = S(0, 0.7, now - s.at), sz = Math.min(15, 6 + r * 0.18); s.sun!.position.set(0, 18 + 6 * up, -r * 0.2); s.halo!.scale.setScalar(sz * (0.6 + 0.4 * up)); s.flare!.scale.setScalar(sz * 1.9 * (0.9 + 0.1 * Math.sin(t * 1.7))); s.flare!.material.rotation = t * 0.12; s.halo!.material.opacity = C01(0.95 * k * up); s.flare!.material.opacity = C01(0.7 * k * up * (0.8 + 0.2 * Math.sin(t * 2.9))); }
      } else if (s.kind === 'pollen') {
        op(s.rim, k * (0.62 + 0.14 * Math.sin(t * 2.4 + ph))); op(s.rim2, k * 0.5);
        const P = s.pts!.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < P.count; i++) { const q = swirlAt(i, t + ph), x = q.x * r, z = q.z * r; P.setXYZ(i, x, this.H(s.cx + x, s.cz + z) - y0 + 0.4 + 5.5 * q.y, z); }
        P.needsUpdate = true; (s.pts!.material as THREE.PointsMaterial).opacity = C01(0.9 * k);
        const M = s.petals!, o = this.o;
        for (let i = 0; i < M.count; i++) { const q = swirlAt(i + 500, t * 1.25 + ph), x = q.x * r, z = q.z * r, sc = Math.max(1e-3, k * q.a * (0.8 + 0.7 * rnd(i + 31))); o.position.set(x, this.H(s.cx + x, s.cz + z) - y0 + 0.5 + 6 * q.y, z); o.rotation.set(t * (1.5 + rnd(i)) + i, t * (1.1 + rnd(i + 3)) + i * 2, i); o.scale.setScalar(sc); o.updateMatrix(); M.setMatrixAt(i, o.matrix); }
        M.instanceMatrix.needsUpdate = true; (M.material as THREE.MeshBasicMaterial).opacity = C01(0.9 * k);
      } else {
        const age = now - s.at, sink = age > 1 ? 1 - k : 0, moving = age < GFX.lay + 0.3 || sink > 0;
        op(s.bed, 0.78 * k * S(0, GFX.lay, age)); op(s.edge, k * (0.55 + 0.12 * Math.sin(t * 2.2 + ph)));
        if (moving || !s.laid) { this.rails(s, age, sink); s.laid = !moving; }
        // 흐르는 빛: 발밑에서 끝 쪽으로, 양 끝에서 스러진다
        const M = s.flow!, o = this.o, L = s.len ?? 0, hw = Math.min(GFX.gauge, r * 0.36) * 0.8, yaw = Math.atan2(s.dx, s.dz);
        for (let i = 0; i < M.instanceMatrix.count; i++) { const q = fr(t * 0.42 + i / M.instanceMatrix.count), d = q * L, x = s.cx + s.dx * d, z = s.cz + s.dz * d, sc = Math.max(1e-3, Math.sin(q * PI) * S(GFX.lay, GFX.lay + 0.4, age)); o.position.set(s.dx * d, this.H(x, z) - y0 + 0.9, s.dz * d); o.rotation.set(0, yaw, 0); o.scale.set(hw * sc, 1, 2.2 * sc); o.updateMatrix(); M.setMatrixAt(i, o.matrix); }
        M.count = M.instanceMatrix.count; M.instanceMatrix.needsUpdate = true; op(M, k * 0.9);
      }
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const s of this.slots) { for (const o of s.own) o.dispose(); s.petals?.dispose(); s.ties?.dispose(); s.bars?.dispose(); s.flow?.dispose(); }
    for (const o of this.shared) o.dispose();
    this.slots = []; this.shared = []; this.tex = this.sunA = this.sunB = null;
  }
}
