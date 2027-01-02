/**
 * 도르의 그림. 규칙은 row.ts (a.rows 와 h.row 를 읽기만 한다).
 * 줄에 선 이의 발밑 두 줄 눈금과 도르에게 이어진 선, 함께 구르는 발과 갈라진 땅, 나아가는 줄의 앞벽, 길게 솟아 무가 돋는 이랑, 두 기둥으로 걷는 돌 성문.
 * 색으로만 알리지 않는다: 적의 것은 테에 톱니가 있고 앞벽과 이랑의 선이 톱니로 꺾인다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { radishGeo } from './hero/dor';
import { layDecal, rubble, type Decal } from './outpostfx';
import { FURROW, STOMP, WALKGATE, beside, marchOf, type Row } from './row';
import { bodyOf, heroOf, seen, unitOf, type ArenaState } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const FOE = 0xff5a44, GOLD = 0xffc25a, HOT = 0xfff0c8, DUST = 0x9a8a70, ROCK = 0x9b9789, CLOD = 0x8a6a48, TONES = [0xffffff, 0xded9ca, 0xbdb7a6], rosy = 0xffc4b4;
/** 성문 (장면 단위): 너비의 절반 · 돌다리의 두께(앞뒤)와 너비 · 아치가 시작되는 높이 · 아치의 안쪽과 바깥 반지름 · 벽의 두께 · 온 높이 · 걸음 하나의 시간 · 들어 올리는 높이 */
const GATE = { wide: 10.5, thick: 5, leg: 4.7, spring: 10.4, ri: 5.8, ro: 8, deep: 4.3, tall: 25, step: 0.43, lift: 2.7 };

const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.92, 0, Math.sin(m) * 0.92); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 40, 5).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/* ───────────── 오래된 성문의 몸 ─────────────
 * 돌 하나하나의 크기와 모서리를 달리해 엇갈려 쌓고, 다리·벽·문짝마다 한 덩이로 합친다. 얼룩과 이끼와 그늘은 꼭짓점 색이다 */
type RGB = [number, number, number];
const noise = (x: number, y: number, z: number) => Math.sin(x * 1.7 + z * 2.3 + 1.1) * Math.sin(y * 1.9 + z * 0.7) * 0.6 + Math.sin(x * 4.1 - y * 3.3 + z * 5.2) * 0.4;
const tint = (g: THREE.BufferGeometry, f: (i: number, x: number, y: number, z: number) => RGB) => { const P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) C.set(f(i, P.getX(i), P.getY(i), P.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g; };
/** 깎은 돌 하나 (앞뒤 dx · 높이 dy · 너비 dz). 모서리가 닳았고, 더러 귀가 깨져 나갔다. bend 는 아치의 쐐기돌처럼 휘는 자리 */
const hewn = (dx: number, dy: number, dz: number, x: number, y: number, z: number, seed: number, moss = 0.3, bend?: (v: THREE.Vector3) => void): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), P = g.attributes.position, c = Math.min(0.17, dx / 5, dy / 5, dz / 5), D = [dx / 2, dy / 2, dz / 2], v = new THREE.Vector3(), rim: number[] = [], hi: number[] = [], tone = 0.66 + 0.62 * rnd(seed * 3.3), warm = rnd(seed * 7.7) - 0.5;
  for (let i = 0; i < P.count; i++) {
    const q = [P.getX(i), P.getY(i), P.getZ(i)], out = q.map((a) => Math.abs(a) > 0.4), n = out.filter(Boolean).length, key = q.reduce((a, b, k) => a + Math.round(b * 6 + 3) * 8 ** k, seed * 61), chip = n === 3 && rnd(key) < 0.3 ? 2 + 2.6 * rnd(key + 5) : n === 2 && rnd(key) < 0.1 ? 1.8 : 0.5;
    v.fromArray(q.map((a, k) => Math.sign(a) * (out[k] ? D[k] - (n > 1 ? c * chip : 0) : D[k] - c * 1.15) + (rnd(key + k * 17) - 0.5) * c * (n > 1 ? 0.5 : 0.6))); hi.push(q[1]); rim.push(n > 1 ? 1 : 0); if (bend) bend(v); P.setXYZ(i, v.x + x, v.y + y, v.z + z);
  }
  tint(g, (i, a, b, e) => { const w = noise(a, b, e), k = tone * (rim[i] ? 1.22 : 0.96) * (0.84 + 0.3 * (hi[i] + 0.5)) * (1 + 0.24 * w) * (1 - 0.3 * S(0.35, 0.9, Math.sin(e * 3.1 + a * 1.3 + seed))), m = C01((hi[i] > 0.4 ? 1 : rim[i] ? 0.55 : 0) * S(0.78 - moss * 0.6, 1.06 - moss * 0.6, 0.5 + 0.55 * w)) * 0.8; return [mix((0.225 + 0.03 * warm) * k, 0.085, m), mix(0.213 * k, 0.13, m), mix((0.185 - 0.03 * warm) * k, 0.03, m)]; });
  const o = g.toNonIndexed(); g.dispose(); return o;
};
/** 작은 네모 (띠쇠·못·받침돌·널) */
const slab = (dx: number, dy: number, dz: number, x: number, y: number, z: number, c: RGB, worn = 0.3): THREE.BufferGeometry => { const g = new THREE.BoxGeometry(dx, dy, dz).translate(x, y, z), o = tint(g, (_i, a, b, e) => { const k = 1 + worn * noise(a * 2, b * 1.3, e * 2) + (b > y ? 0.16 : -0.16); return [c[0] * k, c[1] * k, c[2] * k]; }).toNonIndexed(); g.dispose(); return o; };
/** 돌 겉에 간 금: 앞뒤 면(x)에 붙은 어두운 가는 틈. 점은 [너비 자리, 높이] */
const rift = (x: number, L: ReadonlyArray<readonly [number, number]>, w: number): THREE.BufferGeometry => { const P: number[] = []; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i], k = w * (1 - (i - 1) / L.length), l = w * (1 - i / L.length), A = [x, b, a - k], B = [x, b + k * 0.3, a + k], E = [x, d, c - l], F = [x, d + l * 0.3, c + l]; P.push(...A, ...B, ...E, ...B, ...F, ...E, ...B, ...A, ...E, ...F, ...B, ...E); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return tint(g, () => [0.022, 0.019, 0.016]); };
const whole = (L: THREE.BufferGeometry[]): THREE.BufferGeometry => { const g = mergeGeometries(L)!; for (const o of L) o.dispose(); g.computeVertexNormals(); g.computeBoundingBox(); return g; };
const DARK: RGB = [0.045, 0.04, 0.034];
/** 돌다리 하나: 발가락처럼 벌어진 굵은 밑돌, 그 위에 한 층씩 엇갈려 쌓은 벽돌, 아치를 받는 머릿돌. 밑면 가운데가 원점 */
const legGeo = (): THREE.BufferGeometry => {
  const { thick: T, leg: B, spring: Y } = GATE, L = [slab(T * 0.86, Y, B * 0.86, 0, Y / 2, 0, DARK)];
  for (const [i, z] of [-0.36, 0.02, 0.38].entries()) L.push(hewn(T * (1.36 - 0.1 * (i % 2)), 2.5 - 0.35 * (i % 2), B * 0.44, 0.2, 1.2, z * B, 11 + i, 0.16)); L.push(hewn(T * 1.13, 1.1, B * 1.1, 0, 2.75, 0, 17, 0.4));
  let y = 3.25; for (const [i, h] of [1.75, 1.45, 1.9, 1.35].entries()) { const cut = [0.56, 0.34, 0.66, 0.45][i]; if (i % 2) for (const e of [1, -1]) { const b = B * (e > 0 ? cut : 1 - cut); L.push(hewn(T, h, b - 0.1, 0.05 * e, y + h / 2, e > 0 ? (B - b) / 2 : (b - B) / 2, 20 + i * 5 + e, 0.2)); } else for (const e of [1, -1]) for (const f of [1, -1]) { const b = B * (f > 0 ? cut : 1 - cut); L.push(hewn(T / 2 - 0.06, h, b - 0.1, e * T / 4, y + h / 2, f > 0 ? (B - b) / 2 : (b - B) / 2, 31 + i * 7 + e * 2 + f, 0.2)); } y += h; }
  L.push(hewn(T * 1.16, 0.95, B * 1.12, 0, Y - 0.35, 0, 53, 0.5)); for (const e of [1, -1]) L.push(rift(e * (T / 2 + 0.05), [[-0.9 * e, 8.9], [-0.3 * e, 7.7], [-0.8 * e, 6.6], [0.2 * e, 5.2], [0, 4]], 0.15)); return whole(L);
};
/** 아치와 그 위의 벽, 처마돌, 성가퀴. 아치가 시작되는 높이의 가운데가 원점이라, 다리가 들리는 쪽으로 기운다 */
const wallGeo = (): THREE.BufferGeometry => {
  const { wide: W, ri, ro, deep: D } = GATE, L: THREE.BufferGeometry[] = [], s = new THREE.Shape(); s.moveTo(-W + 0.35, 0); s.lineTo(-W + 0.35, 8.9); s.lineTo(W - 0.35, 8.9); s.lineTo(W - 0.35, 0); s.lineTo(ri + 0.4, 0); s.absarc(0, 0, ri + 0.4, 0, PI, false); s.closePath(); L.push(tint(new THREE.ExtrudeGeometry(s, { depth: D - 0.7, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -(D - 0.7) / 2).rotateY(-PI / 2), () => DARK));
  // 아치: 쐐기 모양 돌 아홉. 가운데 쐐기돌은 크고 앞뒤로 나왔다
  for (let i = 0; i < 9; i++) { const key = i === 4, a0 = (i + 0.5) / 9 * PI, r0 = ri + (key ? -0.5 : 0.1 * (rnd(i) - 0.5)), r1 = ro + (key ? 1.1 : 0.5 * (rnd(i + 4) - 0.4)), rm = (r0 + r1) / 2; L.push(hewn(D + (key ? 1.5 : 0.7), r1 - r0, rm * PI / 9 * (key ? 1.06 : 0.96), 0, 0, 0, 60 + i, key ? 0.05 : 0.2, (v) => { const r = rm + v.y, a = a0 - v.z / rm; v.set(v.x, Math.sin(a) * r, Math.cos(a) * r); })); }
  // 벽: 층마다 높이와 나누는 자리가 다르다
  let y = 0.35; for (const [i, h] of [1.9, 1.55, 1.95, 1.5, 1.75].entries()) { const m = y + h / 2, z0 = m < ro ? Math.sqrt(ro * ro - m * m) - 0.45 : 0; if (z0) for (const e of [1, -1]) { const w = W - z0, n = w > 4.4 ? 3 : w > 2.9 ? 2 : 1, cut = n === 1 ? [0, 1] : n === 2 ? [0, 0.36 + 0.28 * rnd(i * 3 + e), 1] : [0, 0.3 + 0.08 * rnd(i + e), 0.68, 1]; for (let j = 0; j < n; j++) L.push(hewn(D + 0.3 * (rnd(i * 9 + j + e) - 0.3), h - 0.07, w * (cut[j + 1] - cut[j]) - 0.09, 0, m, e * (z0 + w * (cut[j] + cut[j + 1]) / 2), 80 + i * 13 + j * 3 + e, 0.18)); } else { const C = [-1, -0.68, -0.43, -0.13, 0.19, 0.47, 0.74, 1]; for (let j = 0; j < 7; j++) L.push(hewn(D + 0.25 * (rnd(j + 40) - 0.3), h - 0.07, W * (C[j + 1] - C[j]) - 0.09, 0, m, W * (C[j] + C[j + 1]) / 2, 150 + j, 0.24)); } y += h; }
  for (let j = 0; j < 8; j++) for (const e of [1, -1]) L.push(slab(0.75, 0.75, 0.8, e * (D / 2 + 0.25), y - 0.25, (j - 3.5) * W * 0.262, [0.16, 0.15, 0.125]));
  for (const [j, [a, b]] of ([[-1.04, -0.42], [-0.42, 0.12], [0.12, 0.55], [0.55, 1.04]] as const).entries()) L.push(hewn(D + 1.5, 0.95, W * (b - a) - 0.09, 0, y + 0.5, W * (a + b) / 2, 170 + j, 0.42)); y += 0.95;
  // 성가퀴: 다섯 가운데 하나는 무너져 낮다
  for (const [j, [z, w, h]] of ([[-0.85, 3, 3.1], [-0.43, 2.7, 2.8], [0.01, 2.9, 3.3], [0.44, 2.6, 1.35], [0.85, 3, 3]] as const).entries()) { L.push(hewn(D + 0.5, h * 0.55, w, 0, y + h * 0.275, W * z, 181 + j, 0.24)); if (h > 2) L.push(hewn(D + 0.25, h * 0.46, w * (j % 2 ? 0.8 : 0.95), 0.06, y + h * 0.77, W * z + 0.12 * (j % 2 ? 1 : -1), 190 + j, 0.5)); else L.push(hewn(D * 0.5, 0.7, w * 0.45, 0.7, y + h * 0.7, W * z - 0.6, 199, 0.4)); }
  for (const e of [1, -1]) L.push(rift(e * (D / 2 + 0.16), [[7.9 * e, 8.4], [8.6 * e, 7], [7.9 * e, 5.9], [8.8 * e, 4.4], [8.4 * e, 2.6], [9.1 * e, 1.2]], 0.2), rift(e * (D / 2 + 0.14), [[-4.2 * e, 8.6], [-5 * e, 7.7], [-4.7 * e, 6.6]], 0.15)); return whole(L);
};
/** 문짝: 널빤지 넷에 쇠띠 셋과 못, 고리. 경첩이 원점이고 +z 로 뻗으며, 윗머리는 아치를 따라 둥글다 */
const leafGeo = (): THREE.BufferGeometry => {
  const { spring: Y, ri } = GATE, L: THREE.BufferGeometry[] = [], w = ri - 0.08, IRON: RGB = [0.062, 0.064, 0.07], top = (z: number) => Y + Math.sqrt(Math.max(0, ri * ri - (ri - z) ** 2)) - 0.25;
  for (let i = 0; i < 4; i++) { const a = w * i / 4, b = w * (i + 1) / 4, g = new THREE.BoxGeometry(0.75, 1, b - a - 0.06, 1, 5, 2), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const z = P.getZ(j) + (a + b) / 2; P.setXYZ(j, P.getX(j) + 0.06 * (rnd(i * 5 + 2) - 0.5), mix(0.35 + 0.3 * rnd(i + 3), top(Math.max(0.15, z)), P.getY(j) + 0.5), z); } const o = tint(g, (_j, x, y, z) => { const k = (0.75 + 0.5 * rnd(i * 3 + 1)) * (1 + 0.5 * Math.sin(z * 9 + Math.sin(y * 0.8) * 1.6) * 0.5 + 0.2 * noise(x, y, z)) * (0.6 + 0.4 * S(0, 4, y)); return [0.125 * k, 0.072 * k, 0.036 * k]; }).toNonIndexed(); g.dispose(); L.push(o); }
  for (const y of [1.9, 6, 10.2]) { L.push(slab(1.06, 0.95, w * 0.97, 0, y, w * 0.49, IRON)); for (let i = 0; i < 4; i++) for (const e of [1, -1]) { const g = new THREE.ConeGeometry(0.32, 0.34, 4).rotateZ(-e * PI / 2).translate(e * 0.68, y, w * (i + 0.5) / 4), o = tint(g, (_j, x) => (Math.abs(x) > 0.7 ? [0.3, 0.29, 0.27] : [0.07, 0.07, 0.075])).toNonIndexed(); g.dispose(); L.push(o); } }
  L.push(slab(1, top(w * 0.9) - 1, 0.5, 0, top(w * 0.9) / 2, w - 0.27, [0.05, 0.05, 0.055])); for (const e of [1, -1]) { const g = new THREE.TorusGeometry(0.62, 0.13, 4, 8).rotateY(PI / 2).translate(e * 0.72, 7.9, w - 1.3), o = tint(g, () => [0.2, 0.17, 0.11]).toNonIndexed(); g.dispose(); L.push(o); } return whole(L);
};
/** 위로 갈수록 옅은 벽 한 칸 (너비 z 1, 높이 1) */
const pane = () => dye(new THREE.PlaneGeometry(1, 1, 1, 6).rotateY(PI / 2).translate(0, 0.5, 0), (_x, y) => [1, 1, 1, (1 - y) ** 1.6]);
/** 솟은 흙덩이 */
const clod = () => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.8 + 0.34 * rnd(Math.round(P.getX(i) * 31 + P.getY(i) * 57 + P.getZ(i) * 91)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals(); return dye(g, (x, y, z) => { const t = S(0.1, 0.75, y), n = 0.9 + 0.2 * Math.sin(x * 9 + z * 7); return [mix(0.17, 0.15, t) * n, mix(0.105, 0.125, t) * n, mix(0.055, 0.05, t) * n, 1]; }); };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), X2 = new THREE.Matrix4(), E1 = new THREE.Euler();
const dim = (c: number, k: number): number => { const f = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * Math.max(0, k))) << s; return f(16) | f(8) | f(0); };

export class RowFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<RowFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'row'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const L = this.lite ? 0.6 : 1, n = (q: number) => Math.ceil(q * L), rough = (r: number, color = true) => new THREE.MeshStandardMaterial({ roughness: r, vertexColors: color });
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), teeth: k(teeth()),
      leg: many(legGeo(), rough(0.94), 4, 0), wall: many(wallGeo(), rough(0.94), 2, 0), leaf: many(leafGeo(), rough(0.8), 4, 0), clod: many(clod(), rough(1), n(150), 0), crop: many(radishGeo(), rough(0.7), 40, 0), rock: many(rubble(), rough(0.95, false), n(90), 0),
      pane: many(pane(), flat(true), 90, 8), mist: many(new THREE.PlaneGeometry(2, 2), spray(), n(130), 9), glow: many(soot(), flat(true), n(90), 11), shade: many(soot(), flat(), n(70), 2), spark: many(streak(), flat(true), n(460), 12),
    };
    G.leg.mesh.castShadow = G.wall.mesh.castShadow = G.leaf.mesh.castShadow = G.clod.mesh.castShadow = true; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private ring(pos: Vec2, own: boolean, r: number, shade = 0x2a2010): Decal { const G = this.G, q = own ? GOLD : FOE; return layDecal(this.root, this.st, pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(q, 0, 2.6)], [own ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(own ? HOT : q, 0, 2.4)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, lay = false): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; V1.set(bx - ax, by - ay, bz - az).normalize(); V4.crossVectors(lay ? UP : EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  /** 땅에 눕힌 금 (규칙의 자리로 적는다) */
  private line(a: Vec2, b: Vec2, w: number, c: number, up = 0.5): void { const U = this.st.unit; this.seg(a.x * U, this.y(a.x, a.y) + up, a.y * U, b.x * U, this.y(b.x, b.y) + up, b.y * U, w, c, true); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 흙먼지 한 바퀴와 튀는 돌 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, own: boolean, hot = true): void {
    if (t < 0 || t > 1.1) return; if (this.lite) n = Math.ceil(n * 0.6); const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.25 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), k = 0.5 * (1 - S(0.12, 0.95, t)); if (k > 0.02) { const s = R * (0.18 + 0.2 * e) * (0.7 + 0.6 * rnd(i)); this.G.mist.put(x + Math.cos(w) * d, y + 1 + 4 * t * rnd(i + 4), z + Math.sin(w) * d, s, s * 0.88, k, LEAN, 0, i, DUST); } }
    if (t < 0.6) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.7 + 1.1 * rnd(i + seed)), u = 11 + 15 * rnd(i + 5), q = (0.3 + 0.45 * rnd(i + 9)) * (1 - S(0.4, 0.6, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, 0.6 + u * t - 36 * t * t), z + Math.sin(w) * sp * t, q, q, q, t * 7 + i, t * 5, i, i % 3 ? CLOD : ROCK); }
    const b = hot ? 1 - S(0, 0.22, t) : 0; if (b > 0) { this.orb(x, y + 1.5, z, R * 0.6 * b, own ? GOLD : FOE); this.orb(x, y + 1.5, z, R * 0.24 * b, HOT); }
  }
  /** 밟은 데서 갈라져 나가는 금 */
  private cracks(pos: Vec2, R: number, t: number, own: boolean, n: number, seed: number): void {
    const k = 1 - S(0.3, 1.1, t), g = 1 - (1 - C01(t / 0.18)) ** 2; if (k < 0.02) return;
    for (let i = 0; i < n; i++) { let w = i / n * TAU + rnd(i + seed) * 0.5, p = { x: pos.x + Math.cos(w) * R * 0.12, y: pos.y + Math.sin(w) * R * 0.12 }; for (let j = 0; j < 4; j++) { const l = R * 0.21 * (0.8 + 0.5 * rnd(i * 5 + j)) * g, q = { x: p.x + Math.cos(w) * l, y: p.y + Math.sin(w) * l }; this.line(p, q, (1.1 - j * 0.2) * k, dim(own ? GOLD : FOE, 1 - 0.14 * j), 0.45); p = q; w += (rnd(i * 7 + j * 3 + seed) - 0.5) * 1.1; } }
  }

  /** 몸을 그릴 때마다: 줄지어 나아가는 동안 두 팔뚝을 세운다 (dor.ts 의 gear 가 읽는다) */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void { const h = heroOf(a, u); if (h?.def.key === 'dor') root.userData.dorMarch = marchOf(a, h) ? 1 : 0; }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.rows.length && !a.heroes.some((h) => h.def.key === 'dor')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.rows) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.marks(a, now, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Row): boolean { const l = p.kind === 'furrow' ? p.r : p.kind === 'gate' ? 60 : 0, r = Math.max(40, p.kind === 'furrow' ? p.half : p.r); for (const d of [0, l / 2, l]) if (inView(this.a, { side: p.side, pos: { x: p.pos.x + Math.cos(p.dir) * d, y: p.pos.y + Math.sin(p.dir) * d }, r } as never)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u) && p.kind !== 'gate'; }
  private make(p: Row): Show { switch (p.kind) { case 'stomp': return this.stomp(p); case 'march': return this.march(p); case 'furrow': return this.furrow(p); case 'gate': return this.gate(p); } }

  /** 줄에 선 이의 발밑에 나란한 두 줄을 긋고 도르에게 잇는다. 둘이 넘어 체력이 차는 동안에는 그 선을 따라 빛이 흘러든다 */
  private marks(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { if (h.def.key !== 'dor' || !h.row.n) continue; const c = bodyOf(a, h); if (!c || c.hp <= 0 || !seen(a, 'player', c)) continue; const q = h.side === 'player' ? GOLD : FOE, pop = 1 - S(0, 0.35, now - h.row.at), busy = !!marchOf(a, h), fed = now - h.row.fed;
      for (const [i, u] of beside(a, h, c).slice(0, 5).entries()) { if (!seen(a, 'player', u)) continue; const w = Math.atan2(c.pos.y - u.pos.y, c.pos.x - u.pos.x), r = u.radius + 9, C = Math.cos(w), N = Math.sin(w), at = (f: number, s: number): Vec2 => ({ x: u.pos.x + C * f - N * s, y: u.pos.y + N * f + C * s }), k = 0.85 + 0.15 * pop; if (busy) continue;
        for (const f of [r, r + 7]) for (let j = 0; j < 2; j++) this.line(at(f, -r * 1.3), at(f, r * 1.3), (f === r ? 0.7 : 0.45) * (1 + 0.6 * pop), dim(q, k));
        const l = Math.hypot(c.pos.x - u.pos.x, c.pos.y - u.pos.y) - c.radius - r - 10; if (l > 8 && h.row.n >= 2) { const s = (real * 0.9 + i * 0.37) % 1, f = r + 8 + l * s; this.line(at(f, 0), at(Math.min(r + 8 + l, f + 26), 0), 0.7, dim(q, 0.95 * Math.sin(PI * s))); } }
      if (fed >= 0 && fed < 0.7) for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + h.row.fed * 3, x = c.pos.x * U + Math.cos(w) * 2.9, z = c.pos.y * U + Math.sin(w) * 2.9, y = this.y(c.pos.x, c.pos.y) + 1 + 9 * fed * (0.8 + 0.5 * rnd(i)), k = Math.sin(PI * C01(fed / 0.7)); this.seg(x, y, z, x, y + 1.7, z, 0.55 * k, i % 2 ? 0xa8e070 : q); } }
  }

  /* ───────────── 스킬 ───────────── */
  /** 발 구르기: 도르의 발밑이 갈라지고, 줄에 선 이마다 제 발밑에서 작은 고리가 함께 터진다 */
  private stomp(p: Row): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p.pos, own, p.r);
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      d.move(p.pos); const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), w = C01((now - p.born) / STOMP.late), t = p.gone ? now - p.gone : -1, ok = p.hitAt > 0;
      if (t < 0) { d.on(0, 0.4 * w); d.on(1, 0.85 * S(0, 0.3, w)); d.on(2, 0.7, own ? 0.96 : 1); d.on(3, 0.5 * w, 1.05 - 0.9 * w); return; }
      const k = ok ? 1 - S(0.3, 1.0, t) : 0, g = 1 - (1 - C01(t / 0.28)) ** 3; d.on(0, 0.5 * k); d.on(1, 0.8 * k); d.on(2, 0.6 * k, own ? 0.96 : 1); d.on(3, ok ? 1 - S(0.06, 0.5, t) : 0, Math.max(0.05, g)); if (!ok) return;
      this.burst(x, y, z, R * 0.85, t, 14, p.id, own); this.cracks(p.pos, p.r, t, own, 7 + Math.min(5, p.n), p.id);
      for (const [i, id] of p.uids.slice(0, 8).entries()) { const u = unitOf(this.a, id); if (!u) continue; const e = t - 0.03, q = 1 - S(0.05, 0.5, e); if (e < 0 || q <= 0) continue; const r = (u.radius + 12) * (0.4 + 1.5 * (1 - (1 - C01(e / 0.3)) ** 2)), v = (a: number): Vec2 => ({ x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r }); for (let j = 0; j < 10; j++) this.line(v(j / 10 * TAU), v((j + 1.15) / 10 * TAU), 0.95 * q, own ? GOLD : FOE); this.burst(u.pos.x * U, this.y(u.pos.x, u.pos.y), u.pos.y * U, 3.4, e, 5, i + p.id, own, false); }
    } };
  }
  /** 어깨 맞대기: 줄의 앞에 낮은 빛벽이 서고, 어깨와 어깨가 한 줄로 이어진다. 발밑에서 흙먼지가 인다 */
  private march(p: Row): Show {
    const U = this.st.unit, own = p.side === 'player', q = own ? GOLD : FOE, C = Math.cos(p.dir), N = Math.sin(p.dir);
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = p.gone ? now - p.gone : -1, k = (t < 0 ? S(p.born, p.at, now) : 1 - S(0, 0.4, t)) * (t < 0 ? 1 : 0.8); if (k < 0.02) return; const f = 30 + (t > 0 ? t * 40 : 0), at = (fw: number, sd: number): Vec2 => ({ x: p.pos.x + C * fw - N * sd, y: p.pos.y + N * fw + C * sd }), n = Math.max(4, Math.round(p.half / 11)), push = S(0.35, 0, now - p.hitAt);
      /** 화면에서 옆으로 가는 정도: 벽이 모서리로만 보이므로 그만큼 땅의 띠를 길고 밝게 깐다 */ const flat = Math.abs(C);
      // 쓸고 지나가는 길의 두 가장자리: 지나온 쪽은 이어진 금, 나아갈 쪽은 앞으로 흐르는 토막
      for (const e of [1, -1]) { const b = Math.min(p.run, 150); if (b > 4) this.line(at(f - 8 - b, e * p.half), at(f - 9, e * p.half), 0.85 * k, dim(q, 0.85)); if (t < 0) for (let i = 0; i < 4; i++) { const s = (real * 1.1 + i / 4) % 1, g = f + 96 * s; this.line(at(g, e * p.half), at(g + 15, e * p.half), 0.95 * Math.sin(PI * s) * k, q); } }
      const bow = (s: number) => f - 9 * (s / p.half) ** 2 + (own ? 0 : (Math.round((s / p.half + 1) * n / 2) % 2 ? 5 : -3)); let was: Vec2 | null = null;
      for (let i = 0; i <= n; i++) { const s = mix(-p.half, p.half, i / n), v = at(bow(s), s); if (was) { this.line(was, v, 1.5 * k, q); const m = { x: (was.x + v.x) / 2, y: (was.y + v.y) / 2 }, w = Math.hypot(v.x - was.x, v.y - was.y) * U, yaw = -Math.atan2(v.y - was.y, v.x - was.x) + PI / 2; this.G.pane.put(m.x * U, this.y(m.x, m.y) + 0.2, m.y * U, 1, (6.4 + 3 * push + 0.6 * Math.sin(real * 7 + i)) * k, w, 0, yaw, 0, dim(q, 0.8 * k + 0.2 * push)); this.lay(m, yaw, 4.4 + 4 * flat + 2 * push, w, dim(q, (0.62 + 0.3 * flat) * k)); this.lay(m, yaw, -3 - Math.min(13, p.run * U) * flat, w, dim(q, (0.34 + 0.26 * flat) * k)); } was = v; }
      this.plough(p, at, bow, k, real);
      // 앞으로 흐르는 꺾쇠 두 겹
      if (t < 0) for (let i = 0; i < 2; i++) { const s = (real * 1.3 + i / 2) % 1, b = Math.sin(PI * s) * k, g0 = f + 12 + 62 * s; for (const o of p.half > 75 ? [-0.55, 0, 0.55] : [0]) for (const e of [1, -1]) this.line(at(g0 - 15, o * p.half + e * 20), at(g0, o * p.half), 1.25 * b, q); }
      const men: UnitState[] = []; for (const id of p.uids) if (id > 0) { const u = unitOf(this.a, id); if (u && u.hp > 0) men.push(u); } const me = bodyOf(this.a, this.a.heroes[p.hero]); if (me) men.push(me); const sd = (u: UnitState) => (u.pos.y - p.pos.y) * C - (u.pos.x - p.pos.x) * N; men.sort((a, b) => sd(a) - sd(b));
      for (let i = 1; i < men.length; i++) { const a = men[i - 1].pos, b = men[i].pos; if (Math.hypot(a.x - b.x, a.y - b.y) > 90) continue; this.seg(a.x * U, this.y(a.x, a.y) + 5.2, a.y * U, b.x * U, this.y(b.x, b.y) + 5.2, b.y * U, 0.9 * k, q); }
      if (now > p.at && t < 0) for (const [i, u] of men.entries()) for (let j = 0; j < 2; j++) { const s = (real * 1.6 + j / 2 + i * 0.31) % 1, r = 1.1 + 1.9 * s; this.G.mist.put((u.pos.x - C * (12 + 26 * s)) * U, this.y(u.pos.x, u.pos.y) + 0.7 + 1.4 * s, (u.pos.y - N * (12 + 26 * s)) * U, r, r * 0.8, 0.34 * (1 - s) * k, LEAN, 0, i + j, DUST); }
    } };
  }
  /** 땅에 눕힌 빛띠 한 칸: 금에서 앞(음수면 뒤)으로 갈수록 옅다 */
  private lay(m: Vec2, yaw: number, l: number, w: number, c: number): void { const U = this.st.unit; this.G.pane.put(m.x * U, this.y(m.x, m.y) + 0.45, m.y * U, 1, Math.abs(l), w, 0, yaw, l > 0 ? -PI / 2 : PI / 2, c); }
  /** 줄 앞에 밀려 쌓이며 구르는 흙과 돌, 지나온 땅에 남는 긁힌 자국. 어느 쪽으로 가든 땅 위에서 읽힌다 */
  private plough(p: Row, at: (f: number, s: number) => Vec2, bow: (s: number) => number, k: number, real: number): void {
    const U = this.st.unit, n = Math.round(p.half * 2 / (this.lite ? 15 : 10)), heap = S(4, 90, p.run), roll = p.run * U, slow = p.gone ? 0 : 1;
    for (let i = 0; i < n; i++) { const s = mix(-p.half, p.half, (i + 0.5) / n) + 5 * (rnd(i + 3) - 0.5), z = (0.6 + 0.85 * rnd(i * 3 + p.id)) * (0.35 + 0.65 * heap) * k, v = at(Math.min(46, bow(s)) + 4 + 13 * rnd(i * 5), s), y = this.y(v.x, v.y); if (i % 2) this.G.rock.put(v.x * U, y + z * 0.4, v.y * U, z * 0.95, z * 0.85, z, 0, -p.dir, -roll / Math.max(0.5, z) * 0.5 + i, i % 4 === 1 ? 0xa98a66 : 0xa39c8c); else this.G.clod.put(v.x * U, y + z * 0.45, v.y * U, z * 1.15, z, z * 1.3, 0, -p.dir, -roll / Math.max(0.5, z) * 0.5 + i, TONES[i % 3]);
      if (!slow || p.run < 3) continue; const c = (real * (1.5 + 0.7 * rnd(i)) + rnd(i * 7)) % 1, g = at(bow(s) + 8 + 20 * c, s + 7 * (rnd(i + 21) - 0.5)), b = (0.24 + 0.34 * rnd(i + 8)) * (1 - 0.4 * c) * heap; this.G.rock.put(g.x * U, this.y(g.x, g.y) + 0.3 + (2 + 2.4 * rnd(i + 2)) * 4 * c * (1 - c), g.y * U, b, b, b, c * 9 + i, i, c * 5, i % 3 ? CLOD : ROCK);
      if (i % 2) { const o = at(bow(s) + 3 + 16 * c, s), r = 1.3 + 2 * c; this.G.mist.put(o.x * U, this.y(o.x, o.y) + 0.9 + 1.1 * c, o.y * U, r, r * 0.75, 0.4 * (1 - c) * heap * k, LEAN, 0, i, DUST); } }
    const lanes = Math.max(3, Math.round(p.half / 17)), from = Math.max(0, Math.floor((p.run - 190) / 17)); for (let i = from; i * 17 < p.run; i++) for (let j = 0; j < lanes; j++) { const back = p.run - i * 17, g = k * (1 - S(80, 190, back)), s = mix(-p.half, p.half, (j + 0.5) / lanes) + 6 * (rnd(j * 3 + p.id) - 0.5), v = at(6 - back, s); if (g < 0.04) continue; this.G.shade.put(v.x * U, this.y(v.x, v.y) + 0.28, v.y * U, 1.5, 0.62 * g, 1, -PI / 2, 0, -p.dir, 0x1e140b); if (!((i + j) % 3)) { const o = at(6 - back, s + 6), z = 0.42 * g * (0.7 + 0.6 * rnd(i * 5 + j)); this.G.clod.put(o.x * U, this.y(o.x, o.y) + 0.1, o.y * U, z, z * 0.8, z, 0, i + j, 0, TONES[i % 3]); } }
  }
  /** 이랑 갈기: 땅이 앞에서부터 차례로 뒤집혀 두 줄 이랑이 서고, 그 위에 무가 줄 맞춰 돋는다 */
  private furrow(p: Row): Show {
    const U = this.st.unit, own = p.side === 'player', q = own ? GOLD : FOE, C = Math.cos(p.dir), N = Math.sin(p.dir), at = (f: number, s: number): Vec2 => ({ x: p.pos.x + C * f - N * s, y: p.pos.y + N * f + C * s }), n = Math.round(p.r / 13);
    return { live: true, dispose: () => undefined, draw: (now) => {
      const t = now - p.at, off = p.gone ? now - p.gone : now - p.until + 0.5, out = 1 - S(0, 0.9, off); if (p.gone && !p.hitAt || p.gone && p.hitAt < 0) { return; }
      if (t < 0) { const w = C01((now - p.born) / FURROW.late); for (const e of [1, -1]) for (let i = 0; i < 8; i++) this.line(at(p.r * i / 8, e * p.half), at(p.r * (i + (own ? 1 : 0.55)) / 8, e * (p.half - (own ? 0 : 9))), 0.75 * w, q); this.line(at(p.r, -p.half), at(p.r, p.half), 0.75 * w, q); return; }
      for (let i = 0; i < n; i++) { const f = mix(26, p.r, (i + 0.5) / n), u = t - f / FURROW.fly; if (u < 0) continue; const rise = S(0, 0.12, u) * (1 + 0.55 * Math.sin(PI * S(0.06, 0.42, u))) * out, c = at(f, 0); if (rise < 0.02) continue;
        this.G.shade.put(c.x * U, this.y(c.x, c.y) + 0.3, c.y * U, 2.1, 1.6, 1, -PI / 2, 0, -p.dir, 0x1c130b);
        for (const e of [1, -1]) { const s = e * p.half * (0.52 + 0.12 * (rnd(i * 2 + e) - 0.5)), v = at(f + 5 * (rnd(i + e * 9) - 0.5), s), z = 1.5 + 0.55 * rnd(i * 3 + e); this.G.clod.put(v.x * U, this.y(v.x, v.y) + 0.9 * rise - 0.75, v.y * U, z, z * 0.95 * rise, z * 1.15, 0, i * 1.7 + e, 0, TONES[(i * 2 + (e > 0 ? 1 : 0)) % 3]); if (!this.lite) { const g = at(f + 6, e * p.half * 0.86), y = 0.9 * (0.7 + 0.5 * rnd(i + 31)); this.G.clod.put(g.x * U, this.y(g.x, g.y) + 0.35 * rise - 0.4, g.y * U, y, y * rise, y, 0, i * 2.3, 0, 0xffffff); } }
        if (u < 0.55) { const k = 1 - S(0.05, 0.55, u); for (const e of [1, -1]) { const b = at(f + 30 * u, e * p.half * (0.4 + 0.5 * u)), r = 1.5 + 3 * u; this.G.mist.put(b.x * U, this.y(b.x, b.y) + 1.4 + 8 * u - 7 * u * u, b.y * U, r, r, 0.5 * k, LEAN, 0, i + e, DUST); const w = (0.35 + 0.35 * rnd(i + e + 4)) * k; this.G.rock.put(b.x * U, this.y(b.x, b.y) + 0.6 + 19 * u - 40 * u * u, b.y * U, w, w, w, u * 9 + i, u * 6, 0, CLOD); } this.orb(c.x * U, this.y(c.x, c.y) + 1, c.y * U, 2.6 * (1 - S(0, 0.2, u)), q); }
        if (i % 3 === 1) for (const e of [1, -1]) { const g = S(0.35 + 0.1 * rnd(i + e), 0.62 + 0.1 * rnd(i + e), u) * out; if (g < 0.03) continue; const v = at(f, e * p.half * 0.5), z = 1.15 * g * (1 + 0.3 * Math.sin(PI * S(0.4, 0.95, u))); this.G.crop.put(v.x * U, this.y(v.x, v.y) + 1.5 * g - 0.1, v.y * U, z, z, z, 0.12 * Math.sin(now * 2.1 + i), i * 2.1 + e, 0, 0xffffff); } }
      // 가장자리: 안에 있으면 느려지는 곳
      const len = Math.min(p.r, t * FURROW.fly), k = (0.45 + 0.1 * Math.sin(now * 4)) * out; for (const e of [1, -1]) for (let i = 0; i < 10 && i / 10 * p.r < len; i++) this.line(at(p.r * i / 10, e * (p.half - (own ? 0 : 8))), at(Math.min(len, p.r * (i + 0.94) / 10), e * p.half), 0.7 * out, dim(q, k));
    } };
  }
  /** 성문이 걷는다: 두 기둥이 번갈아 들렸다 내려앉으며 걷는다. 지나온 자리마다 발자국이 남고, 끝에서 두 문짝이 닫힌다 */
  private gate(p: Row): Show {
    const U = this.st.unit, own = p.side === 'player', q = own ? GOLD : FOE, C = Math.cos(p.dir), N = Math.sin(p.dir), /** 옆으로 걸을 때도 문의 얼굴이 보이게 화면 쪽으로 조금 틀어 세운다 */ show = -0.42 * C, Cg = Math.cos(p.dir - show), Ng = Math.sin(p.dir - show), ry = -p.dir + show, W = p.half * U, T = GATE.thick, H = GATE.tall, zp = W - GATE.leg / 2, end: Vec2 = { x: p.from.x + C * (p.far + WALKGATE.front), y: p.from.y + N * (p.far + WALKGATE.front) }, d = this.ring(end, own, p.r), v = WALKGATE.far / WALKGATE.sec, walk = p.far / v, steps = Math.floor(walk / GATE.step), at = (f: number, s: number): Vec2 => ({ x: p.from.x + C * f - N * s, y: p.from.y + N * f + C * s });
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, w = C01((now - p.born) / WALKGATE.late), over = p.gone ? now - p.gone : -1, hit = over >= 0 && p.hitAt === p.gone, hue = own ? 0xffffff : rosy; if (over >= 0 && !hit) { d.on(0, 0); d.on(1, 0); d.on(2, 0); d.on(3, 0); return; }
      // 갈 길과 닫힐 자리
      const road = over < 0 ? S(0, 0.5, w) * 0.75 : 1 - S(0, 0.25, over), from = Math.max(0, p.run), m = 14; for (const e of [1, -1]) for (let i = 0; i < m; i++) { const f0 = p.far * i / m, f1 = p.far * (i + (own ? 0.96 : 0.6)) / m; if (f1 < from) continue; this.line(at(Math.max(from, f0), e * (p.half - (own ? 0 : 10))), at(f1, e * p.half), 0.95 * road, dim(q, 0.8)); } if (over < 0) for (let i = 0; i < 4; i++) { const s = (real * 0.45 + i / 4) % 1, f = from + (p.far - from) * s, b = Math.sin(PI * s) * road; if (p.far - from > 60) for (const e of [1, -1]) this.line(at(f - 24, e * 34), at(f, 0), 1.3 * b, q); }
      if (over < 0) { d.on(0, 0.35 * w); d.on(1, 0.7 * S(0, 0.4, w)); d.on(2, 0.55, own ? 0.96 : 1); d.on(3, 0.5 * S(walk - 0.8, walk, t), 1.02 - 0.9 * S(walk - 0.8, walk + 0.1, t)); } else { const k = 1 - S(0.4, 1.15, over), g = 1 - (1 - C01(over / 0.32)) ** 3; d.on(0, 0.6 * k); d.on(1, k); d.on(2, 0.8 * k, own ? 0.96 : 1); d.on(3, 1 - S(0.08, 0.6, over), Math.max(0.05, g)); }
      // 몸: 땅에서 솟고, 걷고, 닫힌 뒤 가라앉는다
      const up = S(0.1, 0.92, w), sink = hit ? S(0.55, 1.2, over) : 0, base = -(H + 7) * (1 - up) - (H + 7) * sink, going = t >= 0 && over < 0 && t < walk, ph = t / GATE.step, side = Math.floor(ph) % 2 ? 1 : -1, s01 = going ? ph % 1 : 0, lift = going ? Math.sin(PI * s01) * GATE.lift : 0, slam = t >= walk ? S(walk, walk + WALKGATE.shut, t) : 0, shake = hit ? 0.35 * Math.sin(real * 70) * (1 - S(0, 0.3, over)) : w < 1 ? 0.2 * Math.sin(real * 60) * S(0, 0.2, w) : 0;
      const gx = p.pos.x * U, gz = p.pos.y * U, gy = this.y(p.pos.x, p.pos.y), rise = (z: number) => lift * C01(0.5 + 0.5 * side * z / zp), ahead = (z: number) => (going ? (s01 - 0.5) * 2.6 * side * z / W : 0), lean = -side * Math.atan2(lift, zp * 2);
      /** 문의 앞뒤(x)·위(y)·옆(z) 자리를 장면 자리로 */
      const spot = (x: number, y: number, z: number): [number, number, number] => { const X = x + shake; return [gx + Cg * X - Ng * z, gy + base + y, gz + Ng * X + Cg * z]; };
      const put = (crowd: Crowd, x: number, y: number, z: number, yaw: number, c: number, sx = 1, sy = 1, sz = 1) => { const a = spot(x, y, z); crowd.put(a[0], a[1], a[2], sx, sy, sz, 0, ry + yaw, 0, c); };
      if (up > 0.01 && sink < 0.99) {
        for (const e of [1, -1]) put(this.G.leg, ahead(e * zp), rise(e * zp), e * zp, e > 0 ? 0 : PI, hue);
        E1.setFromRotationMatrix(X1.makeRotationY(ry).multiply(X2.makeRotationX(lean))); { const a = spot(0, GATE.spring + lift / 2, 0); this.G.wall.put(a[0], a[1], a[2], 1, 1, 1, E1.x, E1.y, E1.z, hue); }
        // 문짝: 걷는 동안 뒤로 젖혀 덜컹거리다가 끝에서 쾅 닫힌다. 경첩은 돌다리의 안쪽
        const open = mix(1.2 + 0.09 * Math.sin(ph * PI), 0, slam ** 2); for (const e of [1, -1]) put(this.G.leaf, ahead(e * zp), rise(e * zp), e * GATE.ri, e > 0 ? PI + open : -open, hue);
        // 빛나는 것은 쐐기돌의 새김과 닫힌 문틈뿐이다
        const lit = (0.75 + 0.25 * Math.sin(real * 5)) * S(0.6, 1, up) * (1 - sink) + (hit ? 0.9 * (1 - S(0, 0.5, over)) : 0), cl = Math.cos(lean), sl = Math.sin(lean), face = (x: number, y: number, z: number) => spot(x, GATE.spring + lift / 2 + y * cl - z * sl, z * cl + y * sl);
        for (const e of [1, -1]) { const x = e * (GATE.deep / 2 + 0.86), mark = (L: Array<[number, number]>) => { for (let i = 1; i < L.length; i++) { const a = face(x, L[i - 1][1], L[i - 1][0]), b = face(x, L[i][1], L[i][0]); this.seg(...a, ...b, 0.62 * lit, q); this.seg(...a, ...b, 0.24 * lit, HOT); } }; mark([[0, 5.9], [0, 8.5]]); mark([[-0.75, 7.3], [0, 8.1], [0.75, 7.3]]); mark([[-0.6, 6.3], [0.6, 6.3]]); }
        if (slam > 0.5) for (const e of [1, -1]) { const k = S(0.5, 1, slam) * (1 - sink); put(this.G.pane, e * 0.62, 0.3, 0, 0, dim(q, k), 1, GATE.spring + GATE.ri, 0.9 + 1.6 * (hit ? 1 - S(0, 0.5, over) : 0)); put(this.G.pane, e * 0.64, 0.3, 0, 0, dim(HOT, k), 1, GATE.spring + GATE.ri - 1, 0.3); }
        // 들린 발밑에서 흙이 부서져 떨어진다
        if (lift > 0.25) { const a = spot(ahead(side * zp), 0, side * zp); for (let i = 0; i < 9; i++) { const s = (s01 * 1.7 + rnd(i * 3 + Math.floor(ph))) % 1, w = i * 2.4, r = 0.6 + 2 * rnd(i + 7), z = (0.3 + 0.42 * rnd(i + 12)) * (1 - 0.5 * s); this.G.rock.put(a[0] + Math.cos(w) * r, gy + 0.2 + lift * (1 - s * s), a[2] + Math.sin(w) * r, z, z, z, s * 6 + i, i, 0, i % 3 ? CLOD : ROCK); if (i < 3) this.G.mist.put(a[0] + Math.cos(w) * 2, gy + 0.9, a[2] + Math.sin(w) * 2, 1.9, 1.5, 0.34 * Math.sin(PI * s01), LEAN, 0, i, DUST); } }
        // 뒤따르는 금빛 그림자와 떨어지는 흙
        if (going) for (let i = 0; i < 5; i++) { const s = (real * 1.4 + i / 5) % 1, z = mix(-W, W, rnd(i * 3 + Math.floor(real * 1.4 + i / 5))); const wx = gx - C * (2 + 9 * s) - N * z, wz = gz - N * (2 + 9 * s) + C * z, r = 2 + 3.4 * s; this.G.mist.put(wx, this.y(wx / U, wz / U) + 1.2 + 2 * s, wz, r, r * 0.85, 0.42 * (1 - s), LEAN, 0, i, DUST); const f = 0.5 * (1 - s); this.G.rock.put(gx - N * z, this.y(p.pos.x, p.pos.y) + H * 0.78 * (1 - s * s), gz + C * z, f, f, f, s * 8, i, 0, i % 2 ? CLOD : ROCK); } }
      // 솟을 때 둘레의 흙
      if (t < 0.5) { const e = now - p.born - 0.06; for (let i = 0; i < 8; i++) { const z = mix(-W, W, (i + 0.5) / 8), g = Math.max(0, Math.sin(PI * C01((e - 0.05 * (i % 3)) / 1.0))); if (g < 0.03) continue; for (const s of [1, -1]) { const wx = gx + C * s * T * 0.95 - N * z, wz = gz + N * s * T * 0.95 + C * z, r = 1.7 * g * (0.8 + 0.5 * rnd(i + s)); if (!this.lite || i % 2) this.G.clod.put(wx, this.y(wx / U, wz / U) + 0.1, wz, r, r * 0.8, r, 0, i * 2 + s, 0, 0xffffff); this.G.mist.put(wx, this.y(wx / U, wz / U) + 1 + 3.4 * g, wz, 2.6 * g, 2.3 * g, 0.5 * g, LEAN, 0, i + s, DUST); } } for (const e2 of [1, -1]) this.burst(gx - N * e2 * W * 0.7, this.y(p.pos.x, p.pos.y), gz + C * e2 * W * 0.7, 6, e - 0.1, 7, p.id + e2, own); }
      // 걸음마다 내려앉은 발자국
      for (let i = Math.max(0, Math.floor(t / GATE.step) - 4); i < steps && (i + 1) * GATE.step <= t; i++) { const u = t - (i + 1) * GATE.step; if (u > 1.7) continue; const e = i % 2 ? 1 : -1, f = v * (i + 1) * GATE.step, o = at(f, 0), c = { x: o.x + (Cg * 1.1 - Ng * e * zp) / U, y: o.y + (Ng * 1.1 + Cg * e * zp) / U }, k = 1 - S(0.7, 1.7, u); this.G.shade.put(c.x * U, this.y(c.x, c.y) + 0.35, c.y * U, T * 0.95 * k, T * 0.85 * k, 1, -PI / 2, 0, ry, 0x1c150c); for (let j = 0; j < (this.lite ? 4 : 7); j++) { const a = j / (this.lite ? 4 : 7) * TAU + rnd(i), r = T * (0.72 + 0.16 * rnd(i + j)), z = (0.55 + 0.5 * rnd(i * 3 + j)) * k * S(0, 0.08, u); this.G.clod.put(c.x * U + Math.cos(a) * r, this.y(c.x, c.y) + 0.1, c.y * U + Math.sin(a) * r, z * 1.3, z, z, j, a, i, TONES[j % 3]); } if (u < 0.5) this.cracks(c, 40, u * 1.9, own, 4, i * 7 + p.id); this.burst(c.x * U, this.y(c.x, c.y), c.y * U, 6.4, u, 10, i * 3, own, false); }
      if (hit) { const x = end.x * U, z = end.y * U, y = this.y(end.x, end.y), R = p.r * U; this.burst(x, y, z, R, over, 18, p.id, own); this.cracks(end, p.r, over, own, 11, p.id); const b = 1 - S(0, 0.5, over); if (b > 0) { const r = 1 - (1 - C01(over / 0.35)) ** 3; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, e = R * (0.25 + 0.8 * r); this.G.pane.put(x + Math.cos(a) * e, y, z + Math.sin(a) * e, 1, 8 * b, TAU * e / 16 * 1.05, 0, -a, 0, dim(q, 0.45 * b)); } this.orb(gx, y + H * 0.42, gz, 7.5 * b, q); this.orb(gx, y + H * 0.42, gz, 3 * b, HOT); this.seg(gx, y + 1, gz, gx, y + H * 0.75, gz, 2.2 * b, HOT); } if (over > 0.5) for (let i = 0; i < 7; i++) { const z0 = mix(-W, W, (i + 0.5) / 7), g = Math.sin(PI * C01((over - 0.5) / 0.8)); if (g > 0.03) this.G.mist.put(gx - N * z0, y + 1.3, gz + C * z0, 3 * g, 2.5 * g, 0.5 * g, LEAN, 0, i, DUST); } }
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.root.removeFromParent(); this.kit = null; }
}
