/** 아이언클레드: 공성 포병 사령관. 짧게 깎은 희끗한 머리와 흉터, 겹쳐 두른 닳은 강철판, 푸른 빛줄기가 든 높은 목깃, 등에 접혀 있다 어깨 위로 서는 곡사포 */
import { mold } from './mold';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { ramp, sym, type Axis, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { faceOf } from './face';
import { GRIDA_FACE } from './faceData';
import { paint, type Look } from './paint';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> }).items;
/** 몸과 대포가 함께 쓰는 쇠붙이 */
const LOOK = {
  steel: { color: 0x8c9298, kind: 'steel', metal: 0.56, rough: 0.47, freq: 40, bump: 2 },
  dark: { color: 0x2d3136, kind: 'steel', metal: 0.7, rough: 0.5, freq: 56, bump: 1.5 },
  orange: { color: 0xc8701c, kind: 'stone', metal: 0.25, rough: 0.55, freq: 52, bump: 1.7, crack: { freq: 9, w: 0.012, color: 0x000000, glow: 0, spread: 0.3, dark: 0.35 } },
  brass: { color: 0xa8803e, kind: 'steel', metal: 1, rough: 0.42, freq: 60, bump: 1.4 },
  cyan: { color: 0x3fb4ff, kind: 'glow', glow: 4.2 },
  amber: { color: 0xffa03c, kind: 'glow', glow: 3.2 },
} satisfies Record<string, Look>;
type Key = keyof typeof LOOK;
/** 모서리를 친 네모 단면 */
export const OCT: P2[] = [[1, 0.62], [0.68, 1], [-0.68, 1], [-1, 0.62], [-1, -0.62], [-0.68, -1], [0.68, -1], [1, -0.62]];
/** 위아래 너비가 다르고 끝을 비스듬히 깎은 쇳덩이 (세로 +y) */
export const slab = (w: P2, h: number, d: P2, bev = 0.84): THREE.BufferGeometry => { const z = (u: number, k = 1): P2 => [(w[0] + (w[1] - w[0]) * u) / 2 * k, (d[0] + (d[1] - d[0]) * u) / 2 * k], e = Math.min(0.16, 0.02 / h); return sweep([[0, -h / 2, 0], [0, -h / 2 + h * e, 0], [0, 0, 0], [0, h / 2 - h * e, 0], [0, h / 2, 0]], [z(0, bev), z(e), z(0.5), z(1 - e), z(1, bev)], { seg: 4, up: [0, 0, 1], sec: OCT, crease: 0.4 }); };

/* ───────────── 얼굴 ───────────── */
/** 그리다의 얼굴 자료를 베껴 쉰 줄의 사내로 고친다: 넓은 턱과 턱끝, 낮은 눈두덩, 곧고 굵은 코, 여윈 볼, 팔자 주름 */
export function manFace(): typeof GRIDA_FACE {
  const b = Uint8Array.from(atob(GRIDA_FACE.pos), (c) => c.charCodeAt(0)), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, g = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i] * st, y = P[i + 1] * st, z = P[i + 2] * st; const front = ramp(-0.03, 0, z), ax = ramp(0, 0.006, x);
    const nose = g(x, y, z, 0, -0.028, 0.04, 0.02), brow = Math.exp(-(((y - 0.018) / 0.009) ** 2)) * ramp(0.003, 0.02, x) * ramp(0.072, 0.05, x) * front, bag = g(x, y, z, 0.03, -0.017, 0.02, 0.011), jaw = ramp(-0.035, -0.075, y) * ramp(-0.135, -0.1, y) * ramp(-0.085, -0.02, z), chin = g(x, y, z, 0.012, -0.093, 0.02, 0.024), hollow = g(x, y, z, 0.05, -0.045, 0.002, 0.02), bone = g(x, y, z, 0.054, -0.018, 0.008, 0.016);
    const fx = 0.013, fy = -0.034, u = Math.min(1, Math.max(0, ((x - 0.017) * fx + (y + 0.038) * fy) / (fx * fx + fy * fy))), fold = Math.exp(-((Math.hypot(x - 0.017 - fx * u, y + 0.038 - fy * u) / 0.0045) ** 2)) * ramp(0, 0.012, z);
    x = x * (1 + 0.26 * nose + 0.17 * jaw + 0.22 * chin) + (0.002 * bone - 0.0035 * hollow) * ax; y -= 0.0022 * brow + 0.002 * bag + 0.003 * chin; z += 0.0035 * nose + 0.0055 * brow + 0.0014 * bag - 0.0024 * fold + 0.004 * chin - 0.0025 * hollow;
    P[i] = Math.round(x / st); P[i + 1] = Math.round(y / st); P[i + 2] = Math.round(z / st);
  }
  const str = (q: Uint8Array) => { let o = ''; for (let i = 0; i < q.length; i += 4096) o += String.fromCharCode(...q.subarray(i, i + 4096)); return btoa(o); };
  // 입술의 붉은 기를 줄인다
  const lip = Uint8Array.from(atob(GRIDA_FACE.lip), (c) => c.charCodeAt(0) * 0.3); return { ...GRIDA_FACE, pos: str(b), lip: str(lip) };
}
/** 아이언클래드: 쉰 줄의 다부진 사내 */
const ironFace = () => mold({ male: 1, maleOld: 0.5, 'head-rectangular': 0.7, 'chin-width-incr': 0.4, 'chin-cleft-incr': 0.6, 'cheek-volume-decr': 0.4, 'nose-hump-incr': 0.5, 'nose-greek-incr': 0.3, 'eye-height2-decr': 0.3, 'x-mouth-corner-puller': 0.25 }, { brow: { y: 0.0125, arch: 0.003, th: 0.0031, n: 150 }, lipK: 0.4, lash: 0.5 }, { tall: 0.945, wide: 1.07, jaw: 1 });
/** 살갗에 세월을 칠한다: 이마와 미간의 주름, 눈밑 그늘, 볼의 붉은 기 */
export function weather(q: THREE.BufferGeometry, at: P3, k: number): void {
  const P = q.attributes.position, C = q.attributes.color, e = (a: number, b: number) => Math.exp(-(a * a) - b * b);
  for (let i = 0; i < P.count; i++) {
    const sx = P.getX(i) / k, x = Math.abs(sx), y = (P.getY(i) - at[1]) / k, z = (P.getZ(i) - at[2]) / k, front = ramp(-0.04, 0, z);
    const fx = 0.013, fy = -0.034, u = Math.min(1, Math.max(0, ((x - 0.017) * fx + (y + 0.038) * fy) / (fx * fx + fy * fy))), fold = Math.exp(-((Math.hypot(x - 0.017 - fx * u, y + 0.038 - fy * u) / 0.004) ** 2));
    let line = 0; for (const [ly, w] of [[0.036, 1], [0.046, 0.8], [0.056, 0.5]]) line = Math.max(line, w * Math.exp(-(((y - ly - 0.004 * Math.cos(x * 40)) / 0.0024) ** 2)) * ramp(0.058, 0.036, x));
    const sock = e((x - 0.03) / 0.022, (y - 0.004) / 0.014), bag = e((x - 0.03) / 0.017, (y + 0.021) / 0.005), frown = Math.exp(-(((x - 0.006) / 0.0024) ** 2)) * ramp(0.008, 0.016, y) * ramp(0.036, 0.027, y), crow = Math.exp(-(((y - 0.001 + (x - 0.055) * 0.5) / 0.003) ** 2)) * ramp(0.048, 0.056, x) * ramp(0.075, 0.064, x);
    const blotch = 0.92 + 0.08 * Math.sin(sx * 130 + y * 90) * Math.sin(z * 110 + y * 70), dk = front * Math.min(0.7, 0.42 * sock + 0.3 * bag + 0.32 * fold + 0.26 * line + 0.34 * frown + 0.24 * crow), red = front * (0.6 * e((x - 0.04) / 0.03, (y + 0.03) / 0.024) + 0.7 * e(x / 0.014, (y + 0.03) / 0.016));
    let c: P3 = [C.getX(i) * (1 - dk) * blotch, C.getY(i) * (1 - dk) * (1 - 0.12 * red) * blotch, C.getZ(i) * (1 - dk) * (1 - 0.16 * red) * blotch];
    C.setXYZ(i, ...c);
  }
}
/** 수염이 난 짙기 0~1: 구레나룻에서 턱선을 따라 콧수염까지 */
export const stubble = (sx: number, y: number, z: number): number => { const x = Math.abs(sx), e = (a: number, b: number) => Math.exp(-(a * a) - b * b), low = ramp(-0.041, -0.055, y - 0.55 * Math.max(0, x - 0.026)), side = ramp(0.052, 0.064, x) * ramp(0.03, 0.0, y) * ramp(-0.055, -0.04, z), lips = 1 - Math.min(1, 1.5 * e(x / 0.031, (y + 0.0625) / 0.0095)); return Math.min(1, Math.max(low * ramp(-0.07, -0.045, z), side)) * lips * ramp(-0.122, -0.106, y); };
/** 수염 난 자리의 살갗을 옅게 물들인다. 가장자리는 뺨으로 서서히 풀린다. tint: 살빛에 곱하는 빛깔, most: 가장 짙은 데의 짙기 */
export function beardTone(q: THREE.BufferGeometry, at: P3, k: number, tint: P3, most: number): void {
  const P = q.attributes.position, C = q.attributes.color; for (let i = 0; i < P.count; i++) { const e = most * ramp(0, 1, stubble(P.getX(i) / k, (P.getY(i) - at[1]) / k, (P.getZ(i) - at[2]) / k)); C.setXYZ(i, C.getX(i) * (1 - e + e * tint[0]), C.getY(i) * (1 - e + e * tint[1]), C.getZ(i) * (1 - e + e * tint[2])); }
}
/** 머리선의 높이: 이마 양 귀퉁이는 물러났고, 귀 앞으로 구레나룻이 내려온다 */
const hairline = (x: number, z: number): number => { const y = z > 0.02 ? 0.063 + (z - 0.02) * 0.3 : z > -0.008 ? 0.03 + (z + 0.008) * 1.18 : z > -0.024 ? 0.03 + (z + 0.008) * 3.1 : z > -0.046 ? -0.02 : -0.02 + 0.028 * ramp(-0.046, -0.054, z) - ramp(-0.08, -0.105, z) * 0.086; return y + 0.013 * Math.exp(-(((Math.abs(x) - 0.047) / 0.013) ** 2)) * ramp(-0.012, 0.004, z); };
/** 짧게 깎은 머리: 머리선 위쪽만 떠낸다. 옆은 희고 정수리는 짙다 */
function buzz(q: THREE.BufferGeometry, at: P3, k: number): THREE.BufferGeometry {
  return peel(q, at, k, (x, y, z) => y - hairline(x, z) + 0.0012 * Math.sin(x * 900) * Math.sin(z * 700 + y * 500), (h, _x, y) => ({ up: -0.0012 + 0.0042 * ramp(-0.001, 0.022, h) + 0.0035 * ramp(0.05, 0.1, y), tone: 0.85 + 0.8 * (1 - ramp(0.03, 0.08, y)), skin: ramp(0.018, 0.0005, h) }));
}
/** 살갗에서 높이가 0보다 큰 데만 떠내어 털 재질로 얹는다. 가장자리는 살빛으로 스며든다 */
export function peel(q: THREE.BufferGeometry, at: P3, k: number, high: (x: number, y: number, z: number) => number, look: (h: number, x: number, y: number) => { up: number; tone: number; skin: number }, /** 살빛을 털 빛깔로 나눈 값 */ bare: P3 = [3.9, 2.3, 1.5]): THREE.BufferGeometry {
  const P = q.attributes.position, N = q.attributes.normal, pos: number[] = [], nor: number[] = [], col: number[] = [], xyz = (i: number): P3 => [P.getX(i) / k, (P.getY(i) - at[1]) / k, (P.getZ(i) - at[2]) / k];
  for (let i = 0; i < P.count; i += 3) { const h = [0, 1, 2].map((c) => high(...xyz(i + c))); if (Math.max(...h) < 0) continue;
    for (let c = 0; c < 3; c++) { const o = i + c, [x, y, z] = xyz(o), L = look(h[c], x, y), up = L.up * k; pos.push(P.getX(o) + N.getX(o) * up, P.getY(o) + N.getY(o) * up, P.getZ(o) + N.getZ(o) * up); nor.push(N.getX(o), N.getY(o), N.getZ(o));
      const n = 0.88 + 0.16 * Math.sin(x * 520 + z * 300) * Math.sin(z * 610 - y * 450) + 0.08 * Math.sin(x * 90 + z * 70), a = L.tone * n, e = L.skin; col.push(a + (bare[0] - a) * e, a + (bare[1] - a) * e, a + (bare[2] - a) * e); } }
  const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return g;
}

const rnd = (i: number): number => { const z = Math.sin(i * 91.7 + 3.1) * 4375.5; return z - Math.floor(z); };
/** 짧은 털: 살갗의 넓이에 고르게, 짙기 dens(0~1) 만큼 심은 가는 세모 하나씩. 방향은 살갗을 따르므로 뭉쳐 보이지 않는다. look: 길이 · 눕는 쪽 · 굵기 · 밝기 */
export function bristles(q: THREE.BufferGeometry, at: P3, k: number, n: number, dens: (x: number, y: number, z: number) => number, look: (x: number, y: number, z: number, r: number) => { len: number; lay: P3; w: number; c: number }, seed = 1): THREE.BufferGeometry {
  const P = q.attributes.position, N = q.attributes.normal, sum: number[] = [], id: number[] = [], pos: number[] = [], nor: number[] = [], col: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), nn = new THREE.Vector3(), d = new THREE.Vector3(), x = new THREE.Vector3(); let total = 0;
  for (let i = 0; i < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); d.copy(A).add(B).add(C).multiplyScalar(1 / 3); const w = Math.max(0, dens(d.x / k, (d.y - at[1]) / k, (d.z - at[2]) / k)); if (w <= 0) continue; total += w * B.sub(A).cross(C.sub(A)).length(); sum.push(total); id.push(i); }
  for (let j = 0; j < n && total > 0; j++) { const t = rnd(j * 1.37 + seed) * total; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < t) a = m + 1; else b = m; } const i = id[a]; let u = rnd(j * 2.11 + seed + 5), v = rnd(j * 3.7 + seed + 9); if (u + v > 1) { u = 1 - u; v = 1 - v; } const mixv = (g: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, o: THREE.Vector3) => o.set(...([0, 1, 2].map((c) => g.getComponent(i, c) * (1 - u - v) + g.getComponent(i + 1, c) * u + g.getComponent(i + 2, c) * v) as P3));
    mixv(P, A); mixv(N, nn).normalize(); const r = rnd(j + seed * 3.3), L = look(A.x / k, (A.y - at[1]) / k, (A.z - at[2]) / k, r); { /* 코밑 털은 윗입술 위에서 멈춘다 */ const y = (A.y - at[1]) / k; if (y > -0.058 && y < -0.036 && Math.abs(A.x / k) < 0.03 && A.z > at[2]) L.len = Math.min(L.len, Math.max(0.002, y + 0.0565)); } d.set(...L.lay).addScaledVector(nn, 0.75).add(x.set(rnd(j + 0.3) - 0.5, rnd(j + 0.6) - 0.5, rnd(j + 0.9) - 0.5).multiplyScalar(0.7)); const up = d.dot(nn); if (up < 0.25) d.addScaledVector(nn, 0.25 - up); d.normalize(); x.crossVectors(d, nn).normalize().multiplyScalar(L.w * k / 2); A.addScaledVector(nn, -0.0003); C.copy(A).addScaledVector(d, L.len * k); pos.push(A.x - x.x, A.y - x.y, A.z - x.z, A.x + x.x, A.y + x.y, A.z + x.z, C.x, C.y, C.z); for (let e = 0; e < 3; e++) { nor.push(nn.x, nn.y, nn.z); const c = L.c * (e < 2 ? 0.8 : 1.15); col.push(c, c, c); } }
  const g = new THREE.BufferGeometry(); for (const [m, o] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(m, new THREE.Float32BufferAttribute(o, 3)); return g;
}

/* ───────────── 몸 ───────────── */
export function ironclad(f: Forge, m: Mats): void {
  const steel = m(LOOK.steel), dark = m(LOOK.dark), orange = m(LOOK.orange), brass = m(LOOK.brass), cyan = m(LOOK.cyan), amber = m(LOOK.amber);
  const cloth = m({ color: 0x17191c, kind: 'cloth', rough: 0.85, freq: 210, bump: 1.5 }), rib = m({ color: 0x101214, kind: 'hide', rough: 0.7, freq: 90, bump: 1.3 }), silver = m({ color: 0xb4bac0, kind: 'steel', metal: 0.9, rough: 0.34, freq: 60 });
  const skin = m({ color: 0xbd8c6c, kind: 'stone', rough: 0.58, freq: 190, bump: 0.35 }), hair = m({ color: 0x625b55, kind: 'stone', rough: 0.88, freq: 460, bump: 1.2 }), lock = m({ color: 0x4a423b, kind: 'steel', metal: 0, rough: 0.7, freq: 140, bump: 0.7 }), scar = m({ color: 0x5e2c22, kind: 'stone', rough: 0.7, freq: 90, bump: 0.6 }), eyeW = m({ color: 0xd6d3cc, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x5f7a82, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0d12, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  // 테두리와 판 사이의 빗면을 좁혀, 두 빛깔이 만나는 줄이 톱니로 보이지 않게 한다
  const plain = f.plate; f.plate = (o) => plain.call(f, { ...o, bev: Math.min(o.bev ?? 1, 0.0024) });
  f.suit(cloth, cloth, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, B = K.body, w = B.mean / 0.133, k0 = K.k, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * w, b * k0]);
  const T = { w: 0.007, h: 0.0055, mat: dark }, S = { mat: steel, trim: T, hard: true }, D = { mat: dark, trim: { w: 0.0055, h: 0.0045, mat: steel }, hard: true };
  /** 몸통 겉의 자리: s 둘레(왼쪽 +) · l 높이 (표준 치수) · off 띄움 */
  const on = (s: number, l: number, off = 0): P3 => { const t = s * w / B.mean, L = l * k0, r = B.rad(t, L) + off; return B.a.clone().addScaledVector(B.y, L).addScaledVector(B.x, Math.sin(t) * r).addScaledVector(B.z, Math.cos(t) * r).toArray() as P3; }, face = (s: number) => s * w / B.mean;
  const bolt = (b: string, at: P3, r = 0.0065, mat: THREE.Material = dark) => f.part(ball(r, r, r * 0.75, 7), mat, b, at);
  // 가슴: 속판 위에 여섯 모 가슴판 둘, 가운데 문장판, 명치판을 겹쳐 얹는다
  K.chest({ ...D, th: 0.016, gap: 0.01, pec: 0, ridge: 0, out: [[0, 0.585], [0.13, 0.6], [0.19, 0.5], [0.2, 0.42], [0.27, 0.36], [0.27, 0.26], [0.12, 0.2], [0, 0.19]] });
  const pec = (s: number, l: number) => { const a = Math.abs(s) / w; return 0.024 * Math.exp(-(((a - 0.105) / 0.07) ** 2) - ((l / k0 - 0.45) / 0.075) ** 2); };
  for (const s of [1, -1]) f.plate({ on: B, mat: steel, bone: 'spine_03', th: 0.022, gap: 0.028, cell: 0.017, trim: { w: 0.008, h: 0.006, mat: dark }, bulge: pec, grooves: [{ line: F([[s * 0.075, 0.515], [s * 0.1, 0.46], [s * 0.185, 0.445]]), w: 0.0028, d: 0.009 }, { line: F([[s * 0.1, 0.46], [s * 0.085, 0.365]]), w: 0.0028, d: 0.009 }], out: F([[s * 0.066, 0.545], [s * 0.128, 0.57], [s * 0.178, 0.5], [s * 0.196, 0.405], [s * 0.13, 0.345], [s * 0.044, 0.365], [s * 0.034, 0.45]]) });
  f.plate({ on: B, mat: dark, bone: 'spine_03', th: 0.022, gap: 0.04, cell: 0.015, trim: { w: 0.006, h: 0.006, mat: steel }, bulge: pec, out: F(sym([[0, 0.575], [0.082, 0.575], [0.09, 0.545], [0.052, 0.452], [0, 0.445]])) });
  f.plate({ on: B, mat: steel, bone: 'spine_03', th: 0.02, gap: 0.03, cell: 0.017, trim: { w: 0.007, h: 0.006, mat: dark }, bulge: pec, out: F(sym([[0, 0.43], [0.028, 0.425], [0.05, 0.348], [0.13, 0.326], [0.11, 0.262], [0.05, 0.235], [0, 0.232]])), grooves: [{ line: F([[-0.03, 0.29], [0.03, 0.29]]), w: 0.004, d: 0.004, mat: amber }] });
  // 날개 문장: 좌우 깃 셋씩
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const y = 0.505 - i * 0.017, L = 0.057 - i * 0.012, q = (a: number, l: number) => on(a, l, 0.064 + pec(a * w, l * k0)); f.part(sweep([q(s * 0.0035, y - 0.024), q(s * L * 0.32, y - 0.006), q(s * L * 0.68, y + 0.012), q(s * L, y + 0.031 - i * 0.004)], [[0.003, 0.003], [0.007, 0.004], [0.006, 0.004], [0.0008, 0.002]], { seg: 10, sec: OCT, up: [0, 0, 1], crease: 0.4 }), silver, 'spine_03'); }
  for (const s of [1, -1]) { for (const [a, l] of [[0.12, 0.547], [0.172, 0.41], [0.055, 0.385]]) bolt('spine_03', on(s * a, l, 0.05 + pec(a * w, l * k0)), 0.0065, brass);
    // 어깨끈 두 겹과 죔쇠
    const p1 = on(s * 0.115, 0.545, 0.045), p2: P3 = [s * 0.142, g.at('neck_01').y + 0.005, 0.045], p3: P3 = [s * 0.145, g.at('neck_01').y - 0.004, -0.07], p4 = on(s * 0.33, 0.52, 0.026); f.part(sweep([p1, p2, p3, p4], [[0.032, 0.01], [0.034, 0.012], [0.034, 0.012], [0.032, 0.01]], { seg: 18, sec: OCT, up: [0, 1, 0.3], crease: 0.4 }), dark, 'spine_03'); f.part(soft(0.056, 0.03, 0.018, 0.006), steel, 'spine_03', M([p1[0] + s * 0.004, p1[1] + 0.012, p1[2] - 0.0], [-0.5, face(s * 0.1), 0]));
    // 옆구리 판
    f.plate({ on: B, mat: steel, bone: 'spine_02', th: 0.016, gap: 0.022, cell: 0.022, trim: T, out: F([[s * 0.16, 0.315], [s * 0.26, 0.345], [s * 0.285, 0.27], [s * 0.24, 0.2], [s * 0.15, 0.225]]) }); }
  K.lames(3, { ...D, from: 0.205, step: 0.046, h: 0.066, w: 0.17, th: 0.015, gap: 0.028 }); K.spine({ ...D, th: 0.018 });
  K.belt({ mat: rib, l: 0.028, h: 0.06, gap: 0.03, th: 0.018, trim: { w: 0.007, h: 0.006, mat: dark } }); const bk = on(0, 0.058, 0.05); f.part(slab([0.1, 0.112], 0.075, [0.03, 0.03]), steel, 'pelvis', bk); f.part(soft(0.05, 0.03, 0.012, 0.004), orange, 'pelvis', [bk[0], bk[1], bk[2] + 0.017]);
  for (const s of [1, -1]) { const q = on(s * 0.15, 0.052, 0.062); f.part(slab([0.07, 0.066], 0.1, [0.045, 0.04]), rib, 'pelvis', M([q[0], q[1] - 0.012, q[2] - 0.012], [0, face(s * 0.15), 0])); f.part(soft(0.05, 0.022, 0.012, 0.004), dark, 'pelvis', M([q[0] + s * 0.012, q[1] + 0.012, q[2] + 0.008], [0, face(s * 0.15), 0])); }
  // 사타구니 판
  f.plate({ on: B, mat: steel, bone: 'pelvis', th: 0.016, gap: 0.026, cell: 0.018, trim: T, bulge: (_s, l) => 0.02 * ramp(0.04, -0.1, l), out: F(sym([[0, 0.03], [0.066, 0.03], [0.058, -0.045], [0.03, -0.1], [0, -0.108]])) });

  // 목: 골진 속깃과 얼굴 옆까지 솟은 갑옷 깃. 깃 앞쪽 양편에 푸른 빛줄기
  const n = g.at('neck_01'), H = g.at('Head'); K.gorget(4, cloth, cloth, 0.082, 0.032);
  const wall = (grow: number): Axis => f.shell([0, n.y - 0.05, n.z + 0.006], [0, n.y + 0.17, n.z + 0.006], 'spine_03', (t, l) => 0.122 + 0.026 * Math.sin(t) ** 2 + 0.018 * Math.max(0, Math.cos(t)) + 0.16 * l + grow, 0.14), up = wall(0), A = (p: P2[], s = 1): P2[] => p.map(([a, b]) => [a * 0.14 * s, b]);
  f.plate({ on: wall(-0.016), mat: cloth, th: 0.006, gap: 0, cell: 0.03, bone: 'spine_03', out: A([[0.5, 0], [0.62, 0.1], [1.0, 0.15], [1.6, 0.155], [2.3, 0.13], [PI, 0.125], [PI * 2 - 2.3, 0.13], [PI * 2 - 1.6, 0.155], [PI * 2 - 1, 0.15], [PI * 2 - 0.62, 0.1], [PI * 2 - 0.5, 0]]) });
  for (const s of [1, -1]) { f.plate({ on: up, mat: steel, bone: 'spine_03', th: 0.02, gap: 0.004, cell: 0.016, trim: { w: 0.007, h: 0.006, mat: dark }, out: A([[0.42, -0.005], [0.4, 0.045], [0.62, 0.118], [0.98, 0.172], [1.55, 0.178], [2.05, 0.15], [2.12, 0.0]], s), grooves: [{ line: A([[0.6, 0.036], [0.74, 0.118]], s), w: 0.0058, d: 0.006, mat: cyan }, { line: A([[1.02, 0.02], [1.08, 0.12], [1.7, 0.125]], s), w: 0.003, d: 0.009 }] }); f.part(soft(0.03, 0.014, 0.012, 0.004), dark, 'spine_03', M([s * 0.158, n.y + 0.02, n.z + 0.03], [0, s * 1.3, 0])); }
  f.plate({ on: up, mat: dark, bone: 'spine_03', th: 0.022, gap: -0.004, cell: 0.02, trim: { w: 0.006, h: 0.006, mat: steel }, out: A([[2.0, -0.01], [2.05, 0.13], [PI - 0.45, 0.145], [PI + 0.45, 0.145], [PI * 2 - 2.05, 0.13], [PI * 2 - 2.0, -0.01]]) });

  // 얼굴
  const fk = 1.13, fa: P3 = [0, H.y + 0.108, H.z + 0.082], fi = f.mark(); faceOf(f, ironFace(), { skin, hair, lock, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]);
  // 빗어 넘긴 머리 가닥·머리 가죽·눈썹은 떼고 짧은 머리와 낮은 일자 눈썹을 새로 얹는다
  const it = itemsOf(f); it.splice(it.length - 55, 55); const cut = buzz(it[fi].geo, fa, fk); beardTone(it[fi].geo, fa, fk, [0.42, 0.44, 0.48], 0.62); f.part(bristles(it[fi].geo, fa, fk, 4200, (x, y, z) => stubble(x, y, z) ** 1.3, (x, y, _z, r) => ({ len: 0.003 * (0.7 + 0.6 * r), lay: [x * 5, -1.1, 0.1], w: 0.0013, c: r < 0.3 + 0.4 * Math.exp(-((x / 0.026) ** 2) - ((y + 0.09) / 0.02) ** 2) ? 2.6 : 1 }), 8), hair, 'Head'); f.part(cut, hair, 'Head');
  // 뺨의 흉터 (초상화와 같은 쪽)
  const fp = it[fi].geo.attributes.position, skinAt = (x: number, y: number): P3 => { const X = x * fk, Y = fa[1] + y * fk; let z = -1; for (let i = 0; i < fp.count; i += 3) { const ax = fp.getX(i), ay = fp.getY(i); if (Math.abs(ax - X) > 0.02 || Math.abs(ay - Y) > 0.02) continue; const bx = fp.getX(i + 1), by = fp.getY(i + 1), cx = fp.getX(i + 2), cy = fp.getY(i + 2), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-14) continue; const u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d, v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d; if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) z = Math.max(z, u * fp.getZ(i) + v * fp.getZ(i + 1) + (1 - u - v) * fp.getZ(i + 2)); } return [X, Y, z + 0.0002]; };
  f.part(sweep([[-0.031, -0.021], [-0.036, -0.029], [-0.041, -0.036], [-0.045, -0.045], [-0.05, -0.055]].map(([x, y]) => skinAt(x, y)), [[0.0004, 0.0004], [0.0017, 0.0009], [0.0014, 0.0009], [0.0018, 0.0009], [0.0004, 0.0004]], { seg: 16, up: [0, 0, 1] }), scar, 'Head');

  // 등: 가운데 동력통, 왼쪽 포탄통, 오른쪽 대포 받침 (대포는 gear 가 단다)
  const s3 = g.at('spine_03').y, bz = -0.212; f.part(slab([0.11, 0.13], 0.36, [0.12, 0.13]), dark, 'spine_03', [0.005, s3 - 0.02, bz]); f.part(slab([0.07, 0.08], 0.2, [0.04, 0.04]), steel, 'spine_03', [0.005, s3 + 0.02, bz - 0.07]); for (let i = 0; i < 4; i++) f.part(soft(0.05, 0.009, 0.01, 0.003), i === 0 ? amber : dark, 'spine_03', [0.005, s3 + 0.075 - i * 0.032, bz - 0.094]);
  const dx = 0.145, dz = bz - 0.03, dy = s3 - 0.03; f.part(turn([[0, -0.16], [0.07, -0.158], [0.084, -0.145], [0.084, 0.115], [0.078, 0.128], [0, 0.13]], 28, 0.5), steel, 'spine_03', [dx, dy, dz]); for (const y of [-0.12, 0.09]) f.part(turn([[0.083, -0.014], [0.092, -0.01], [0.092, 0.01], [0.083, 0.014]], 28, 0.5), dark, 'spine_03', [dx, dy + y, dz]); f.part(turn([[0.084, -0.045], [0.0875, -0.043], [0.0875, 0.043], [0.084, 0.045]], 28, 0.5), orange, 'spine_03', [dx, dy - 0.015, dz]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.3, x = dx + Math.cos(a) * 0.05, z = dz + Math.sin(a) * 0.05; f.part(turn([[0.02, 0], [0.02, 0.02], [0.0175, 0.036], [0.01, 0.054], [0, 0.062]], 10, 0.8), i % 3 ? brass : orange, 'spine_03', [x, dy + 0.125, z]); } f.part(turn([[0.013, 0], [0.013, 0.05], [0, 0.055]], 8), dark, 'spine_03', [dx, dy + 0.125, dz]);
  f.part(slab([0.13, 0.12], 0.12, [0.09, 0.09]), dark, 'spine_03', [-0.12, s3 + 0.1, bz + 0.02]); f.part(turn([[0, -0.06], [0.034, -0.058], [0.04, -0.045], [0.04, 0.045], [0.034, 0.058], [0, 0.06]], 20, 0.5).rotateZ(PI / 2), steel, 'spine_03', [-0.13, s3 + 0.13, bz - 0.02]);
  f.part(sweep([[0.13, dy + 0.02, dz - 0.05], [0.07, dy - 0.13, dz - 0.05], [-0.03, dy - 0.15, dz - 0.03], [-0.1, dy - 0.06, dz + 0.04]], Array.from({ length: 41 }, (_, i): P2 => (i % 2 ? [0.022, 0.018] : [0.018, 0.014])), { seg: 80, sec: OCT }), rib, 'spine_02');

  const k = f.mark(), a = g.at('upperarm_l'), h = g.at('hand_l'), c = g.at('calf_l'), ft = g.at('foot_l');
  // 어깨: 빗장뼈와 위팔을 반씩 따라가는 큰 덮개 밑으로 두 겹 판이 차례로 접혀 들어간다
  const cl = g.id('clavicle_l'), ua = g.id('upperarm_l'), pad = (r: (l: number) => number, q: number): Axis => ({ ...f.shell([a.x - 0.07, a.y + 0.014, a.z], [a.x + 0.24, a.y + 0.004, a.z], 'upperarm_l', (t, l) => r(l) * (1 + 0.07 * Math.abs(Math.cos(t))), 0.14), weigh: () => (q > 0 ? [[cl, q], [ua, 1 - q]] : [[ua, 1]]) }), top = -PI / 2 * 0.14, mv = (p: P2[], x = 0): P2[] => p.map(([s, l]) => [s + top + x, l]);
  const cap = pad((l) => 0.146 - 4.4 * (l - 0.1) ** 2, 0.55), mid = pad((l) => 0.122 - 1.6 * Math.max(0, l - 0.13) ** 2, 0.25), low = pad((l) => 0.104 - 1.2 * Math.max(0, l - 0.19) ** 2, 0);
  f.plate({ on: low, mat: dark, th: 0.014, gap: 0.004, cell: 0.024, trim: { w: 0.006, h: 0.006, mat: steel }, out: mv(sym([[0, 0.285], [0.14, 0.28], [0.21, 0.25], [0.2, 0.18], [0, 0.175]])) });
  f.plate({ on: mid, mat: steel, th: 0.016, gap: 0.004, cell: 0.022, trim: T, out: mv(sym([[0, 0.232], [0.14, 0.226], [0.225, 0.19], [0.22, 0.12], [0, 0.11]])) });
  f.plate({ on: cap, mat: steel, th: 0.022, gap: 0.004, cell: 0.018, trim: { w: 0.009, h: 0.006, mat: dark }, out: mv(sym([[0, 0.192], [0.115, 0.188], [0.19, 0.16], [0.262, 0.112], [0.255, 0.05], [0.165, 0.008], [0, 0.0]])), grooves: [{ line: mv([[-0.115, 0.188], [-0.1, 0.004]]), w: 0.003, d: 0.01 }, { line: mv([[0.115, 0.188], [0.1, 0.004]]), w: 0.003, d: 0.01 }] });
  f.plate({ on: cap, mat: orange, th: 0.012, gap: 0.0265, cell: 0.018, trim: { w: 0.006, h: 0.006, mat: dark }, out: mv(sym([[0, 0.168], [0.074, 0.164], [0.084, 0.14], [0.08, 0.118], [0, 0.118]])) });
  f.plate({ on: cap, mat: steel, th: 0.012, gap: 0.0265, cell: 0.018, trim: { w: 0.005, h: 0.006, mat: dark }, out: mv(sym([[0, 0.1], [0.078, 0.1], [0.072, 0.03], [0, 0.024]])) });
  // 팔: 위팔 띠, 팔꿈치 덮개, 두꺼운 팔뚝 갑
  K.upperArm(D); K.elbow({ mat: steel, trim: { w: 0, mat: dark }, r: 0.062 }); K.forearm({ ...D, full: true, th: 0.016, flare: 0.012 }); const L = K.fore.len, um = -PI / 2 * K.fore.mean, fr = (p: P2[], x = 0): P2[] => p.map(([s, l]) => [s + um + x, l]);
  f.plate({ on: K.fore, mat: steel, bone: 'lowerarm_l', th: 0.026, gap: 0.02, cell: 0.017, trim: { w: 0.008, h: 0.006, mat: dark }, bulge: (_s, l) => 0.018 * ramp(0.14, 0.04, l), out: fr(sym([[0, 0.02], [0.075, 0.03], [0.108, 0.075], [0.098, L - 0.085], [0.06, L - 0.045], [0, L - 0.04]])), grooves: [{ line: fr([[-0.045, 0.045], [-0.045, L - 0.07]]), w: 0.003, d: 0.01 }, { line: fr([[0.045, 0.045], [0.045, L - 0.07]]), w: 0.003, d: 0.01 }, { line: fr([[-0.022, L - 0.085], [0.022, L - 0.085]]), w: 0.007, d: 0.003, mat: orange }] });
  f.part(turn([[0.046, -0.016], [0.058, -0.012], [0.058, 0.012], [0.046, 0.016]], 20, 0.5).rotateZ(PI / 2), dark, 'lowerarm_l', [h.x - 0.028, h.y, h.z]); K.hand({ mat: dark, knuckle: rib, k: 1.16 });
  // 다리: 겹친 허벅지 판, 두꺼운 무릎, 아래로 벌어지는 정강이 갑
  const th = (p: P2[], x: number): P2[] => p.map(([s, l]) => [s + x, l]), TL = K.thigh.len;
  for (const [x, wd, len, gap] of [[0.2, 0.066, 0.2, 0.024], [-0.005, 0.07, 0.23, 0.036]] as const) for (let i = 1; i >= 0; i--) f.plate({ on: K.thigh, mat: i ? dark : steel, bone: 'thigh_l', th: 0.018, gap: gap - i * 0.013, cell: 0.02, trim: i ? D.trim : T, bulge: (_s, l) => 0.02 * ramp(-0.04, 0.16, l), out: th(sym([[0, -0.055 + i * 0.12], [wd * 0.9, -0.05 + i * 0.12], [wd * 1.06, len * 0.45 + i * 0.07], [wd * 0.7, len * 0.92 + i * 0.05], [0, len + i * 0.055]]), x), grooves: i ? [] : [{ line: th([[-wd * 0.5, -0.03], [-wd * 0.5, len * 0.62], [0, len * 0.78], [wd * 0.5, len * 0.62], [wd * 0.5, -0.03]], x), w: 0.0028, d: 0.009 }] });
  K.cuisse({ ...S, th: 0.018, gap: 0.009 }); f.plate({ on: K.thigh, mat: dark, bone: 'thigh_l', th: 0.012, gap: 0.008, cell: 0.026, trim: D.trim, out: th(sym([[0, 0.12], [0.09, 0.14], [0.085, TL * 0.72], [0, TL * 0.78]]), PI * K.thigh.mean) });
  K.knee({ ...S, r: 0.07 }); f.plate({ on: K.shin, mat: dark, bone: 'calf_l', th: 0.012, gap: 0.05, cell: 0.014, trim: D.trim, bulge: (s, l) => 0.006 * Math.exp(-((s / 0.05) ** 2) - (((l - 0.004) / 0.06) ** 2)), out: sym([[0, -0.045], [0.026, -0.04], [0.036, 0], [0.024, 0.04], [0, 0.05]]) });
  K.greave({ ...S, th: 0.026, gap: 0.012, flare: 0.045, grooves: [{ line: [[0.05, 0.1], [0.056, 0.3], [0.1, 0.36]], w: 0.003, d: 0.01, both: true }, { line: [[-0.022, 0.33], [0.022, 0.33]], w: 0.007, d: 0.003, mat: orange }] });
  f.part(turn([[0.02, -0.13], [0.026, -0.12], [0.026, 0.07], [0.016, 0.08], [0.016, 0.13]], 12, 0.5), dark, 'calf_l', [c.x + 0.07, c.y - 0.17, -0.055]);
  K.boot({ mat: dark, second: steel, sole: rib, k: 1.26 });
  // 장화 덮개: 발등과 앞코를 덮는 각진 판, 뒤꿈치 굽
  f.part(sweep([[ft.x, 0.112, 0.005], [ft.x, 0.1, 0.07], [ft.x, 0.078, 0.13]], [[0.05, 0.02], [0.064, 0.022], [0.066, 0.018]], { seg: 6, sec: OCT, up: [0, 1, 0], crease: 0.4 }), steel, 'foot_l'); f.part(sweep([[ft.x, 0.052, 0.125], [ft.x, 0.05, 0.19], [ft.x, 0.036, 0.245], [ft.x, 0.026, 0.268]], [[0.072, 0.034], [0.073, 0.034], [0.062, 0.024], [0.046, 0.012]], { seg: 8, sec: OCT, up: [0, 1, 0], crease: 0.4 }), steel, 'ball_l'); f.part(slab([0.12, 0.1], 0.09, [0.06, 0.05]), dark, 'foot_l', [ft.x, 0.052, -0.1]);
  // 허리 뒤에 드리운 판
  f.plate({ on: B, mat: steel, bone: 'pelvis', th: 0.016, gap: 0.03, cell: 0.024, trim: T, bulge: (_s, l) => 0.03 * ramp(0.04, -0.12, l), out: F([[0.225, 0.035], [0.33, 0.035], [0.34, -0.06], [0.3, -0.1], [0.235, -0.09]]) });
  f.mirror(k); f.plate = plain;
}
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2)), shake = (t: number, f = 47) => Math.sin(t * f) * Math.sin(t * f * 0.37 + 1);
/** 쏜 순간 튀었다가 잦아드는 반동 */
const kick = (t: number, at: number, d = 7) => (t < at ? 0 : Math.exp(-(t - at) * d) * Math.min(1, (t - at) / 0.03));

/* ───────────── 대포: 등에 접혀 있다가 받침팔이 돌아 어깨 위로 올라서고, 포신이 앞으로 늘어난다 ───────────── */
/** 동작마다 대포에 내리는 지시: 세움(0~1) · 포신 올림(라디안) · 쏘는 때 · 수리 장 고리(0~1) */
interface Drill { up: (t: number) => number; el?: (t: number) => number; shots?: number[]; field?: (t: number) => number }
const DRILL = new WeakMap<Act, Drill>();
const drill = (a: Act, d: Drill): Act => { DRILL.set(a, d); return a; };
/** 지은 몸의 좌표: 받침팔 뿌리 · 접었을 때와 세웠을 때의 포이 · 포구까지의 거리 */
const GUN = { hinge: [-0.13, 1.428, -0.232] as P3, down: [-0.135, 1.225, -0.285] as P3, up: [-0.232, 1.668, -0.1] as P3, muzzle: 0.71, slide: 0.24 };
type Bit = [Key, THREE.BufferGeometry, THREE.Matrix4?];
/** 재질별로 묶은 부품 한 덩이 (한 번 지으면 나눠 쓴다) */
const packs = new Map<string, Array<[Key, THREE.BufferGeometry]>>();
function pack(name: string, make: () => Bit[]): Array<[Key, THREE.BufferGeometry]> {
  let p = packs.get(name); if (p) return p; const by = new Map<Key, THREE.BufferGeometry[]>();
  for (const [k, g0, m] of make()) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a); if (m) g.applyMatrix4(m); g.setAttribute('bindPos', g.attributes.position.clone()); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.95), 3)); by.set(k, [...(by.get(k) ?? []), g]); }
  p = [...by].map(([k, l]) => [k, mergeGeometries(l)!]); packs.set(name, p); return p;
}
const Z = (g: THREE.BufferGeometry) => g.rotateX(PI / 2);
/** 포탑 몸통 (포이가 원점, 포구는 +z) */
const bodyBits = (): Bit[] => {
  const o: Bit[] = [['dark', Z(slab([0.115, 0.13], 0.27, [0.125, 0.13])), M([0, 0, -0.085])], ['steel', Z(slab([0.13, 0.11], 0.12, [0.15, 0.14])), M([0, 0, -0.12])], ['orange', Z(slab([0.12, 0.104], 0.2, [0.13, 0.108])), M([0, 0, 0.145])], ['dark', Z(slab([0.112, 0.108], 0.035, [0.12, 0.112])), M([0, 0, 0.255])]];
  // 폐쇄기와 손잡이, 포이 굴대, 복좌 통 둘, 조준경
  o.push(['steel', turn([[0, -0.03], [0.04, -0.028], [0.05, -0.016], [0.05, 0.02], [0, 0.02]], 18, 0.5).rotateX(PI / 2), M([0, 0, -0.235])], ['brass', turn([[0, -0.012], [0.024, -0.01], [0.024, 0.01], [0, 0.012]], 14, 0.5).rotateX(PI / 2), M([0, 0, -0.268])], ['dark', soft(0.05, 0.014, 0.014, 0.004), M([0.045, 0.02, -0.262], [0, 0, 0.6])]);
  o.push(['steel', turn([[0, -0.088], [0.034, -0.086], [0.04, -0.074], [0.04, 0.074], [0.034, 0.086], [0, 0.088]], 20, 0.5).rotateZ(PI / 2)], ['brass', turn([[0, -0.094], [0.014, -0.092], [0.014, 0.092], [0, 0.094]], 10, 0.5).rotateZ(PI / 2)]);
  for (const s of [1, -1]) o.push(['steel', turn([[0, -0.17], [0.015, -0.165], [0.019, -0.15], [0.019, 0.13], [0.012, 0.14], [0.012, 0.19], [0, 0.19]], 12, 0.5).rotateX(PI / 2), M([s * 0.034, 0.082, 0.09])], ['dark', soft(0.012, 0.03, 0.05, 0.004), M([s * 0.034, 0.066, 0.0])], ['dark', soft(0.012, 0.03, 0.03, 0.004), M([s * 0.034, 0.066, 0.18])]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) o.push(['dark', soft(0.008, 0.05, 0.016, 0.003), M([s * 0.056, 0, 0.09 + i * 0.042], [0.35, 0, 0])]);
  o.push(['dark', Z(slab([0.036, 0.036], 0.11, [0.042, 0.042])), M([-0.088, 0.05, 0.04])], ['cyan', turn([[0, 0.004], [0.012, 0.003], [0.014, 0]], 14).rotateX(PI / 2), M([-0.088, 0.05, 0.096])], ['amber', soft(0.004, 0.012, 0.07, 0.002), M([0.066, 0.036, -0.1])]);
  return o;
};
/** 앞뒤로 미끄러지는 포신과 포구 제퇴기 */
const barrelBits = (): Bit[] => {
  const o: Bit[] = [['dark', Z(turn([[0.042, 0.05], [0.042, 0.36], [0.047, 0.366], [0.047, 0.39], [0.037, 0.398], [0.034, 0.56]], 22, 0.5))], ['steel', Z(turn([[0.034, 0.545], [0.05, 0.553], [0.058, 0.562], [0.058, 0.592], [0.044, 0.598], [0.044, 0.616], [0.06, 0.622], [0.062, 0.63], [0.062, 0.662], [0.046, 0.668], [0.046, 0.68], [0.056, 0.684], [0.056, 0.706], [0.05, 0.712], [0.03, 0.712], [0.028, 0.66], [0, 0.655]], 24, 0.45))]];
  for (const z of [0.42, 0.47]) o.push(['brass', Z(turn([[0.036, z - 0.006], [0.041, z - 0.004], [0.041, z + 0.004], [0.036, z + 0.006]], 18, 0.5))]); o.push(['orange', Z(turn([[0.0368, 0.496], [0.0385, 0.498], [0.0385, 0.528], [0.036, 0.53]], 18, 0.5))]); return o;
};
/** 받침팔: 뿌리 쪽 통과 포이 쪽 갈래 (둘 다 +z 로 뻗는다) */
const sleeveBits = (): Bit[] => [['dark', Z(slab([0.072, 0.06], 0.15, [0.06, 0.052])), M([0, 0, 0.075])], ['orange', soft(0.05, 0.008, 0.05, 0.003), M([0, 0.03, 0.08])]];
const forkBits = (): Bit[] => { const o: Bit[] = [['steel', Z(slab([0.042, 0.042], 0.17, [0.036, 0.036])), M([0, 0, 0.135])]]; for (const s of [1, -1]) o.push(['dark', slab([0.02, 0.02], 0.09, [0.062, 0.05]).rotateX(PI / 2), M([s * 0.078, 0, 0.03])]); o.push(['dark', soft(0.17, 0.034, 0.03, 0.008), M([0, 0, 0.075])]); return o; };
/** 종아리 뒤의 버팀 삽: 뿌리에서 +z 로 뻗고 끝이 땅에 박힌다 */
const spadeBits = (): Bit[] => [['dark', turn([[0, -0.034], [0.03, -0.032], [0.03, 0.032], [0, 0.034]], 14, 0.5).rotateZ(PI / 2)], ['steel', Z(slab([0.062, 0.052], 0.22, [0.044, 0.036])), M([0, 0, 0.11])], ['orange', soft(0.032, 0.008, 0.09, 0.002), M([0, 0.02, 0.11])]];
const bladeBits = (): Bit[] => [['steel', Z(slab([0.036, 0.036], 0.2, [0.026, 0.026])), M([0, 0, -0.1])], ['dark', sweep([[0, 0, -0.03], [0, 0, 0.02], [0, 0, 0.075]], [[0.034, 0.02], [0.088, 0.022], [0.062, 0.005]], { seg: 6, sec: OCT, up: [0, 1, 0], crease: 0.4 })]];
const FLASH = new THREE.PlaneGeometry(2, 2);

/** 공성 자세: 두 발을 놓을 자리 (키 1.83 기준, [옆, 앞, 바깥으로 튼 각]) 와 골반을 낮추는 깊이 */
const SIEGE = { l: [0.25, 0.17, 0.32], r: [-0.27, -0.19, -0.6], sink: 0.17 } as const;
/** 박는 순서: 오른발을 뒤로 디디고, 왼발을 앞으로 찍고, 버팀 삽을 박는다 */
const plant = { r: (t: number) => ramp(0.03, 0.27, t), l: (t: number) => ramp(0.24, 0.45, t), sink: (t: number) => 0.45 * ramp(0.08, 0.3, t) + 0.55 * ramp(0.38, 0.52, t) + 0.16 * bell(0.52, 0.04, t), spade: (t: number) => ramp(0.36, 0.56, t) };

/** 대포·버팀 삽·공성 자세 (doll.mood.post 를 읽는다). 포구는 doll.root.userData.muzzle (Object3D, +z 가 쏘는 쪽) 로 내놓는다 */
function siegeGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const V = (p?: P3) => new THREE.Vector3(...(p ?? [0, 0, 0])), Q = () => new THREE.Quaternion(), X = V([1, 0, 0]), Yv = V([0, 1, 0]), root = doll.root, bone = (n: string) => doll.bones[fig.id(n)], sp = bone('spine_03'), at0 = fig.at('spine_03'), shape = ironShape.spine_03!;
  // 지은 몸의 자리를 늘인 몸의 처음 자세로
  const L = (p: P3) => V([(p[0] - BASE[0]) * shape[1], (p[1] - BASE[1]) * shape[0], (p[2] - BASE[2]) * (shape[2] ?? shape[1])]).add(at0);
  const mats = new Map<Key, THREE.Material>(), mat = (k: Key) => { let m = mats.get(k); if (!m) mats.set(k, m = paint(LOOK[k], doll.live)); return m; };
  const put = (to: THREE.Object3D, name: string, bits: () => Bit[]) => { const g = new THREE.Group(); for (const [k, q] of pack(name, bits)) { const o = new THREE.Mesh(q, mat(k)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); } to.add(g); return g; };
  const rig = new THREE.Group(); rig.matrixAutoUpdate = false; rig.matrix.copy(fig.inv[fig.id('spine_03')]); sp.add(rig);
  const gun = new THREE.Group(); gun.scale.setScalar(1.12); rig.add(gun); put(gun, 'body', bodyBits); const barrel = put(gun, 'barrel', barrelBits), sleeve = put(rig, 'sleeve', sleeveBits), fork = put(rig, 'fork', forkBits); sleeve.scale.setScalar(1.12); fork.scale.setScalar(1.12);
  const muzzle = new THREE.Object3D(); muzzle.name = 'icl_muzzle'; muzzle.position.z = GUN.muzzle; barrel.add(muzzle); root.userData.muzzle = muzzle;
  // 포구 불꽃: 늘 화면을 보는 번짐
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 k; void main(){ k=position.xy; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*mv; }', fragmentShader: 'varying vec2 k; uniform float a,s; void main(){ float r=length(k), t=atan(k.y,k.x), q=.62+.38*sin(t*5.+s)*sin(t*3.-s*2.); float f=smoothstep(1.,0.,r/q); gl_FragColor=vec4(mix(vec3(1.,.42,.1),vec3(1.,.93,.72),f*f)*f*f*a*2.4,f*a); }' }), flash = new THREE.Mesh(FLASH, fm); flash.frustumCulled = false; flash.renderOrder = 6; flash.position.z = GUN.muzzle + 0.06; flash.visible = false; barrel.add(flash);
  // 버팀 삽 둘
  const cf = fig.at('calf_l'), spades = [1, -1].map((s) => { const n = s > 0 ? 'l' : 'r', b = bone(`calf_${n}`), g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(fig.inv[fig.id(`calf_${n}`)]); b.add(g); const a = new THREE.Group(); a.position.set(s * cf.x, 0.2, -0.125); g.add(a); put(a, 'spade', spadeBits); const tip = put(a, 'blade', bladeBits); return { s, g, a, tip }; });
  // 수리 장 고리
  const field = new THREE.Group(), fl = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6fd2ff).multiplyScalar(1.3), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), fw = new THREE.MeshBasicMaterial({ color: 0xffa03c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const rA = new THREE.Mesh(ring(0.3, 0.008, 48, PI * 2, 6).rotateX(PI / 2), fl), rB = new THREE.Group(), rC = new THREE.Group(); for (let i = 0; i < 6; i++) rB.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.245, 10, 1, i * PI / 3, 0.72).rotateX(-PI / 2), fw)); for (const r of [0, PI / 2]) rC.add(new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.05).rotateX(-PI / 2).rotateY(r), fl)); field.add(rA, rB, rC); field.visible = false; field.traverse((o) => { o.frustumCulled = false; o.renderOrder = 6; }); root.add(field);

  const s = { up: 0, el: 0, hold: 9, w: 0, on: false, p: 0, T: 0, arm: 1, droop: 0 };
  const wq = Q(), pq = Q(), d = Q(), a1 = V(), a2 = V(), a3 = V(), P = V(), Hq = L(GUN.hinge), Pd = L(GUN.down), Pu = L(GUN.up), qd = Q().setFromAxisAngle(X, -PI / 2 - 0.13), qu = Q(), inv = new THREE.Matrix4();
  const restQ = (n: string) => Q().setFromRotationMatrix(fig.world[fig.id(n)]), footQ = { l: restQ('foot_l'), r: restQ('foot_r') }, ankle = fig.at('foot_l').y;
  /** 뼈를 전체 좌표의 회전으로 맞춘다 */
  const turnTo = (b: THREE.Object3D, q: THREE.Quaternion) => { b.quaternion.copy(b.parent!.getWorldQuaternion(pq).invert().multiply(q)); b.updateMatrixWorld(true); };
  const swing = (b: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) => { d.setFromUnitVectors(from.normalize(), to.normalize()); turnTo(b, d.multiply(b.getWorldQuaternion(wq)).clone()); };
  const bend = (n: string, r: P3, w: number) => { const b = bone(n), R = root.quaternion; d.setFromEuler(new THREE.Euler(r[0] * w, r[1] * w, r[2] * w, 'YXZ')).premultiply(R).multiply(pq.copy(R).invert()); turnTo(b, d.multiply(b.getWorldQuaternion(wq)).clone()); };
  const kn = V(), hip = V(), an = V(), goal = V(), pole = V(), mid = V(), feet = { l: V(), r: V() }, solesQ = { l: Q(), r: Q() }, tip = V(), way = V(), pm = V();
  /** 발을 정한 자리에 놓고 엉덩이와 무릎을 맞춘다 */
  const leg = (c: 'l' | 'r', w: number, lift: number) => {
    const up = bone(`thigh_${c}`), lo = bone(`calf_${c}`), ft = bone(`foot_${c}`), k = root.scale.x, [x, z, out] = SIEGE[c]; hip.setFromMatrixPosition(up.matrixWorld); kn.setFromMatrixPosition(lo.matrixWorld); an.setFromMatrixPosition(ft.matrixWorld); const l1 = hip.distanceTo(kn), l2 = kn.distanceTo(an);
    // 쏠 때 몸이 밀리고 기울어도 발은 박힌 자리에 남는다
    a1.set(x, ankle, z).multiplyScalar(k).applyQuaternion(flat).add(base); goal.copy(feet[c]).lerp(a1, w); goal.y += lift * k; const fq = Q().copy(solesQ[c]).slerp(Q().copy(flat).multiply(d.setFromAxisAngle(Yv, out)).multiply(footQ[c]), w);
    const D = a2.subVectors(goal, hip), dist = Math.min(D.length(), (l1 + l2) * 0.998); D.normalize(); const cs = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
    pole.set(Math.sin(out) * 0.9 * w, 0, 1).applyQuaternion(flat); pole.addScaledVector(D, -pole.dot(D)).normalize(); mid.copy(hip).addScaledVector(D, l1 * cs).addScaledVector(pole, l1 * Math.sqrt(1 - cs * cs)); const end = hip.clone().addScaledVector(D, dist);
    swing(up, kn.clone().sub(hip), mid.clone().sub(hip)); an.setFromMatrixPosition(ft.matrixWorld); swing(lo, an.clone().sub(mid), end.sub(mid)); turnTo(ft, fq); const ba = bone(`ball_${c}`); ba.quaternion.slerp(fig.restQ[fig.id(`ball_${c}`)], w); ba.updateMatrixWorld(true);
  };
  const flat = Q(), base = V();
  return (act, t, dead, dt) => {
    const R = act ? DRILL.get(act) : undefined, post = doll.mood.post, home = act === ironcladHome; s.T += dt;
    // 1) 공성 모드: 값이 오르기 시작하면 박고, 내리기 시작하면 푼다
    if (post > s.p + 1e-4 || post > 0.97) s.on = true; else if (post < s.p - 1e-4 || post < 0.02) s.on = false; s.p = post; const on = s.on && dead < 0 && !home;
    s.w = Math.min(1, Math.max(0, s.w + (on ? dt / 0.62 : -dt / 0.45))); const pt = s.w * 0.6, wr = plant.r(pt), wl = plant.l(pt), sk = plant.sink(pt);
    // 뿌리의 기울기와 밀림을 뺀, 땅 위의 자리
    a1.set(0, 0, 1).applyQuaternion(root.quaternion); flat.setFromAxisAngle(Yv, Math.atan2(a1.x, a1.z)); const sw = act?.sway?.(t); base.copy(root.position).addScaledVector(a2.set(0, 0, 1).applyQuaternion(flat), -(sw?.fwd ?? 0) * root.scale.x); base.y -= (sw?.up ?? 0) * root.scale.x;
    // 2) 다리를 벌려 박고 골반을 낮춘다. 윗몸은 앞으로 조금 실린다
    if (s.w > 0.001) {
      for (const c of ['l', 'r'] as const) { const b = bone(`foot_${c}`); feet[c].setFromMatrixPosition(b.matrixWorld); b.getWorldQuaternion(solesQ[c]); }
      const pel = doll.bones[fig.id('pelvis')]; a3.setFromMatrixPosition(pel.matrixWorld).add(a1.set(-0.012 * sk, -SIEGE.sink * sk, -0.015 * sk).multiplyScalar(root.scale.x).applyQuaternion(flat)); pel.parent!.worldToLocal(a3); pel.position.copy(a3); pel.updateMatrixWorld(true);
      const lift = (x: number) => 0.11 * Math.sin(PI * x) * (on ? 1 : 0.6); leg('r', wr, lift(wr)); leg('l', wl, lift(wl)); s.arm += ((act ? 0 : 1) - s.arm) * (1 - Math.exp(-dt * 7)); const w = sk * s.arm;
      bend('spine_01', [0.09, 0, 0], sk); bend('spine_03', [0.05, 0.1, 0], sk); bend('Head', [-0.1, -0.1, 0], sk); for (const [c, k] of [['l', 1], ['r', -1]] as const) { bend(`upperarm_${c}`, [-0.32, 0, 0.16 * k], w); bend(`lowerarm_${c}`, [-0.72, -0.35 * k, 0], w); }
    }
    // 3) 대포 세우기: 싸우는 동안과 공성 모드에서는 서 있고, 한동안 조용하면 접는다
    if (R && R.up(t) > 0.5) s.hold = 0; else s.hold += dt; const want = dead >= 0 ? s.up : home ? 0 : on || s.hold < 2.6 ? 1 : 0;
    s.up += Math.max(-dt / 0.55, Math.min(dt / 0.17, want - s.up)); s.droop += ((dead >= 0 ? 1 : 0) - s.droop) * (1 - Math.exp(-dt * 2.4)); s.el += ((R?.el?.(t) ?? (on ? 0.16 : 0.05)) - s.el) * (1 - Math.exp(-dt * 16));
    const lift = ramp(0, 0.78, s.up), tilt = ramp(0.22, 1, s.up); let rec = 0, fire = 0; for (const q of R?.shots ?? []) { rec += kick(t, q, 5.5); if (t >= q) fire = Math.max(fire, 1 - (t - q) / 0.11); }
    // 받침팔은 등 뒤로 반원을 그리며 올라선다
    const r0 = a1.subVectors(Pd, Hq).length(), A0 = Math.atan2(-(Pd.z - Hq.z), -(Pd.y - Hq.y)), A1 = PI + Math.atan2(Pu.z - Hq.z, Pu.y - Hq.y), ang = A0 + (A1 - A0) * lift, rr = r0 + (Math.hypot(Pu.y - Hq.y, Pu.z - Hq.z) - r0) * lift;
    P.set(Pd.x + (Pu.x - Pd.x) * ramp(0.2, 1, lift), Hq.y - Math.cos(ang) * rr, Hq.z - Math.sin(ang) * rr); gun.position.copy(P); sleeve.position.copy(Hq); way.subVectors(P, Hq).normalize(); sleeve.quaternion.setFromUnitVectors(a3.set(0, 0, 1), way); fork.position.copy(P); fork.quaternion.setFromUnitVectors(a3.set(0, 0, 1), way.negate());
    // 서면 몸이 기울어도 포신은 앞을 본다
    rig.updateMatrixWorld(true); rig.getWorldQuaternion(wq).invert(); qu.copy(wq).multiply(flat).multiply(d.setFromAxisAngle(X, -(s.el + 0.09 * rec) + 0.75 * s.droop)); gun.quaternion.copy(qd).slerp(qu, tilt); barrel.position.z = -GUN.slide * (1 - ramp(0.55, 1, s.up)) - 0.13 * rec; gun.position.addScaledVector(a3.set(0, 0, 1).applyQuaternion(gun.quaternion), -0.035 * rec);
    fm.uniforms.a.value = Math.max(0, fire); fm.uniforms.s.value = Math.floor(s.T * 30) * 1.7; flash.visible = fire > 0; flash.scale.setScalar(0.3 + 0.2 * (1 - fire));
    // 4) 버팀 삽: 종아리에 붙어 있다가 뒤로 돌아 땅에 박힌다
    const sd = plant.spade(pt), k = root.scale.x; for (const q of spades) {
      q.g.updateMatrixWorld(true); q.a.getWorldPosition(tip); const out = SIEGE[q.s > 0 ? 'l' : 'r'][2], h = Math.max(0.02, (tip.y - base.y) / k), len = 0.22 + 0.24 * sd, dn = Math.asin(Math.min(0.95, (h + 0.005) / len)); way.set(Math.sin(out * 0.7) * Math.cos(dn), -Math.sin(dn), -Math.cos(out * 0.7) * Math.cos(dn)).applyQuaternion(flat);
      q.g.getWorldQuaternion(wq).invert(); way.applyQuaternion(wq); // 접었을 때는 종아리를 따라 위로
      a3.set(0, 0.995, -0.1 - 0.6 * Math.sin(sd * PI)).normalize().lerp(way, Math.sin(sd * PI / 2)).normalize(); pm.set(0, 0, -1).addScaledVector(a3, a3.z).normalize(); a2.crossVectors(pm, a3).normalize(); inv.makeBasis(a2, pm, a3); q.a.quaternion.setFromRotationMatrix(inv); q.tip.position.z = len - 0.06; q.tip.scale.set(0.55 + 0.45 * sd, 1, 0.6 + 0.4 * sd);
    }
    // 5) 수리 장: 왼손 위에서 고리가 펼쳐진다
    const fd = dead < 0 ? R?.field?.(t) ?? 0 : 0; field.visible = fd > 0.01; if (field.visible) { pm.setFromMatrixPosition(bone('hand_l').matrixWorld); root.worldToLocal(pm); field.position.copy(pm); field.position.y += 0.2 + 0.05 * fd; field.scale.setScalar(fd); rB.rotation.y = s.T * 1.6; rA.scale.setScalar(1 + 0.04 * Math.sin(s.T * 9)); }
  };
}

/* ───────────── 동작 ───────────── */
/** 겨누는 팔: 앞으로 뻗어 손끝으로 표적을 짚는다 (a 0~1) · 당긴 팔: 주먹을 허리에 붙인다 */
const pointL = (a: number, lift = 0): Record<string, P3> => ({ upperarm_l: [(-1.32 - lift) * a, 0, 0.1 * a], lowerarm_l: [(-0.12 - lift * 0.2) * a, 0, 0] }), fistR = (a: number): Record<string, P3> => ({ upperarm_r: [0.5 * a, 0, -0.22 * a], lowerarm_r: [-1.15 * a, 0, 0] }), fistL = (a: number): Record<string, P3> => ({ upperarm_l: [0.5 * a, 0, 0.22 * a], lowerarm_l: [-1.15 * a, 0, 0] });
/** 어깨 대포 쏘기에 맞춘 몸: 겨누며 몸을 싣고, 쏘는 순간 포를 진 어깨부터 뒤로 밀린다. 하나는 왼손으로 표적을 짚고, 하나는 두 주먹을 허리에 당긴다 */
const shot = (hit: number, g: number, tail: number, point: boolean): Act => drill({ keys: [[0, 'idle', 0], [tail, 'idle', tail]], hit, heat: (t) => 1 + 1.4 * kick(t, hit),
  sway: (t) => { const k = kick(t, hit), pre = hump(0.02, hit - 0.08, hit - 0.02, hit + 0.04, t); return { fwd: 0.05 * pre - 0.13 * g * k, pitch: 0.07 * pre - 0.1 * g * k, up: -0.03 * pre - 0.02 * k, yaw: -0.09 * g * k }; },
  bend: (t) => { const k = kick(t, hit), aim = hump(0, hit * 0.7, tail - 0.4, tail - 0.05, t), arm = point ? pointL(aim * (1 - 0.18 * k), 0.12 * k) : fistL(aim); return { spine_01: [0.06 * aim - 0.06 * k * g, 0, 0], spine_03: [-0.12 * k * g, (point ? -0.16 : 0.08) * aim - 0.16 * k * g, 0], Head: [-0.04 * aim + 0.12 * k * g, (point ? 0.16 : -0.08) * aim + 0.14 * k, 0], ...arm, ...fistR(aim) }; } }, { up: (t) => (t < tail - 0.1 ? 1 : 0), el: () => 0.04, shots: [hit] });
/** 일제 사격: 웅크려 포신을 치켜들고 → 0.3초에 쾅 → 온몸이 뒤로 밀려 버티다가 → 천천히 바로 선다 */
const volley: Act = drill({ whole: true, keys: [[0, 'idle', 0], [1.3, 'idle', 1.3]], heat: (t) => 1.2 + 2 * kick(t, 0.3, 4),
  sway: (t) => { const c = hump(0, 0.2, 0.27, 0.33, t), k = kick(t, 0.3, 4.2); return { fwd: 0.05 * c - 0.26 * k, up: -0.07 * c - 0.03 * k + shake(t, 60) * 0.008 * hump(0.3, 0.32, 0.36, 0.6, t), pitch: 0.12 * c - 0.17 * k }; },
  bend: (t) => { const c = hump(0, 0.2, 0.27, 0.33, t), k = kick(t, 0.3, 4.2), aim = hump(0, 0.18, 0.75, 1.2, t); return { spine_01: [0.12 * c - 0.08 * k, 0, 0], spine_03: [0.1 * c - 0.18 * k, -0.22 * k, 0], Head: [-0.16 * c + 0.2 * k, 0.16 * k, 0], upperarm_l: [0.35 * aim - 0.5 * k, 0, 0.34 * aim + 0.3 * k], lowerarm_l: [-1.2 * aim + 0.3 * k, 0, 0], upperarm_r: [0.35 * aim - 0.4 * k, 0, -0.34 * aim - 0.3 * k], lowerarm_r: [-1.2 * aim + 0.3 * k, 0, 0] }; } }, { up: (t) => (t < 1.1 ? 1 : 0), el: (t) => 0.62 * ramp(0.02, 0.2, t) * ramp(1.2, 0.8, t), shots: [0.3] });
/** 공성 모드: 두 팔을 벌려 중심을 잡으며 발을 옮겨 박고 주먹을 당겨 몸을 잠근다 (다리와 삽은 siegeGear 가 맡는다) */
const brace: Act = drill({ whole: true, keys: [[0, 'idle', 0], [0.45, 'idle', 0.3], [0.9, 'idle', 0.75]], heat: (t) => 1 + 1.6 * bell(0.5, 0.16, t),
  sway: (t) => ({ up: shake(t, 62) * 0.01 * hump(0.45, 0.48, 0.52, 0.72, t) }),
  bend: (t) => { const wide = hump(0.04, 0.24, 0.34, 0.5, t), lock = hump(0.36, 0.5, 0.6, 0.9, t); return { spine_01: [-0.06 * wide + 0.1 * lock, 0, 0], spine_03: [-0.1 * wide + 0.12 * lock, 0, 0], Head: [0.12 * wide - 0.12 * lock, 0, 0], upperarm_l: [-0.2 * wide - 0.12 * lock, 0, 0.6 * wide + 0.14 * lock], upperarm_r: [-0.2 * wide - 0.12 * lock, 0, -0.6 * wide - 0.14 * lock], lowerarm_l: [-0.7 * wide - 0.9 * lock, 0, 0], lowerarm_r: [-0.7 * wide - 0.9 * lock, 0, 0] }; } }, { up: () => 1, el: (t) => 0.5 * hump(0.1, 0.3, 0.4, 0.62, t) + 0.16 });
/** 긴급 수리 장: 왼팔을 가슴 앞으로 당겼다가 머리 위로 곧게 들어 손 위에 고리를 편 채 버틴다 */
const repair: Act = drill({ keys: [[0, 'idle', 0], [0.6, 'idle', 0.4], [1.25, 'idle', 1]], heat: (t) => 1 + 2 * hump(0.15, 0.4, 0.8, 1.2, t),
  sway: (t) => ({ up: -0.03 * bell(0.12, 0.08, t) + 0.015 * hump(0.2, 0.36, 0.8, 1.1, t), pitch: 0.05 * bell(0.12, 0.08, t) - 0.04 * hump(0.2, 0.36, 0.8, 1.1, t) }),
  bend: (t) => { const c = hump(0, 0.13, 0.16, 0.34, t), u = hump(0.15, 0.36, 0.84, 1.15, t); return { spine_03: [0.12 * c - 0.1 * u, -0.14 * c + 0.12 * u, -0.08 * u], Head: [0.1 * c - 0.24 * u, 0.14 * u, 0], clavicle_l: [0, 0, 0.28 * u], upperarm_l: [-0.5 * c - 2.55 * u, 0, 0.5 * u], lowerarm_l: [-1.3 * c - 0.25 * u, 0, 0], upperarm_r: [0.12 * u, 0, -0.14 * u], lowerarm_r: [-0.3 * u, 0, 0] }; } }, { up: () => 0, field: (t) => hump(0.24, 0.44, 0.9, 1.15, t) * (1 + 0.15 * bell(0.46, 0.06, t)) });
/** 전 포열 동시 사격: 왼팔을 하늘로 들어 좌표를 찍고(손끝을 두 번 까딱), 온몸을 실어 앞으로 내리그어 명령한다. 제 대포도 세 발을 보탠다 */
const barrage: Act = drill({ whole: true, keys: [[0, 'idle', 0], [2.5, 'idle', 2.45]], heat: (t) => 1.4 + 1.6 * ramp(0.2, 1.2, t) * ramp(2.4, 2, t),
  sway: (t) => { const up = hump(0.05, 0.4, 1.0, 1.2, t), dn = hump(1.08, 1.26, 1.9, 2.4, t), k = kick(t, 1.38) + kick(t, 1.6) + kick(t, 1.82); return { pitch: -0.07 * up + 0.1 * dn - 0.07 * k, fwd: -0.05 * up + 0.12 * dn - 0.08 * k, up: 0.015 * up - 0.05 * dn }; },
  bend: (t) => { const up = hump(0.06, 0.4, 1.02, 1.24, t), tap = bell(0.62, 0.05, t) + bell(0.86, 0.05, t), dn = hump(1.05, 1.24, 1.95, 2.35, t), over = bell(1.27, 0.07, t), k = kick(t, 1.38) + kick(t, 1.6) + kick(t, 1.82); return { spine_01: [-0.06 * up + 0.08 * dn, 0, 0], spine_03: [-0.12 * up + 0.06 * dn - 0.08 * k, 0.16 * up - 0.26 * dn, -0.06 * up], Head: [-0.3 * up - 0.14 * dn, 0.1 * up + 0.24 * dn, 0], clavicle_l: [0, 0, 0.28 * up], upperarm_l: [-2.65 * up - 1.42 * dn + 0.22 * over - 0.06 * k, 0, 0.32 * up + 0.06 * dn], lowerarm_l: [-0.2 * up - 0.45 * tap - 0.06 * dn, 0, 0], upperarm_r: [0.2 * up + 0.5 * dn, 0, -0.2 * up - 0.24 * dn], lowerarm_r: [-0.7 * up - 1.15 * dn, 0, 0] }; } }, { up: (t) => (t > 0.15 && t < 2.3 ? 1 : 0), el: (t) => 0.85 * ramp(0.2, 0.6, t) * ramp(2.4, 2.0, t), shots: [1.38, 1.6, 1.82] });
/** 쓰러짐: 가슴을 맞고 주춤 물러나 한쪽 무릎을 꿇고 버티다가, 고개와 어깨가 무너져 내리고 세워 둔 대포도 포신을 떨군다 */
const fall: Act = { keys: [[0, 'hit', 0.08], [0.2, 'hit', 0.3], [0.75, 'kneel', 0.55], [1.3, 'kneel', 0.7], [2.2, 'kneel', 0.75]], heat: (t) => 0.1 + ramp(1.2, 0.2, t), sway: (t) => ({ fwd: -0.12 * hump(0, 0.16, 0.3, 0.8, t) }),
  bend: (t) => { const hold = hump(0.6, 0.8, 0.9, 1.25, t), d = ramp(0.95, 1.4, t) + 0.12 * bell(1.45, 0.08, t); return { spine_01: [-0.12 * hold + 0.13 * d, 0, 0], spine_03: [-0.14 * hold + 0.1 * d, 0.06 * d, 0.1 * d], Head: [-0.3 * hold + 0.04 * d, 0, 0.12 * d], upperarm_l: [-0.2 * d, 0, 0], upperarm_r: [-0.2 * d, 0, 0] }; } };

const BASE: P3 = [0, 1.298, -0.005];
/** 체형: 떡 벌어진 어깨와 두꺼운 가슴 */
export const ironShape: Shape = { clavicle: [1.12, 1.08], spine_02: [1, 1.08], spine_03: [1.02, 1.16, 1.1], upperarm: [1, 1.12], thigh: [1, 1.1], calf: [1.02, 1.08] };
/** 귀환 자세 (home.ts): 대포를 접고 차려 자세로 서서 경례를 올린 채, 솟아오른 철벽 속에 갇힌다 */
export const ironcladHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 0.8 * ramp(1, 3, t),
  bend: (t) => { const u = ramp(0.7, 1.15, t), stiff = ramp(0.1, 0.6, t); return { spine_01: [-0.05 * stiff, 0, 0], spine_03: [-0.06 * stiff, 0, 0], upperarm_l: [0.05 * stiff, 0, 0.02 * stiff], upperarm_r: [-0.75 * u, 0, -1.3 * u], lowerarm_r: [-0.3 * u, 0, -1.95 * u] }; } };
export const ironcladMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.95, heft: 0.8, lean: 0.03, gear: siegeGear,
  // 걸음: 디딜 때마다 갑옷과 대포의 무게로 내려앉고 어깨가 디딘 발 쪽으로 실린다. 팔은 벌린 채 조금만 흔든다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.02 * d, bend: { spine_02: [0.05 * d, -0.08 * s, 0.045 * s], Head: [-0.04 * d, 0.06 * s, -0.04 * s], upperarm_l: [-0.1 * s, 0, 0.1], upperarm_r: [0.1 * s, 0, -0.1] } }; },
  attacks: [shot(0.3, 1, 1.05, true), shot(0.3, 1.1, 1.05, false)],
  casts: { icl_siegeVolley: volley, mech_ironclad: brace, icl_emergencyRepair: repair, ult: barrage },
  death: fall,
};
