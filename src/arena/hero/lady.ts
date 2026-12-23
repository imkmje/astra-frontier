/**
 * 보레아·이그나가 함께 쓰는 손질 도구: 여인의 얼굴 다듬기, 머리통을 따라 빗는 가닥, 겉면에 붙이는 무늬·못·가죽끈, 굽은 털.
 * 얼굴 원본 자료(faceData.ts)는 베껴 쓰고 건드리지 않는다.
 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sweep } from './bits';
import { faceOf, type FaceLook } from './face';
import { GRIDA_FACE } from './faceData';
import { ramp, type Axis, type Forge, type P2 } from './forge';

export type P3 = [number, number, number];
type Mat = THREE.Material;
const PI = Math.PI;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const rnd = (i: number): number => { const z = Math.sin(i * 91.7 + 3.1) * 4375.5; return z - Math.floor(z); };
/** a 에서 b 까지 차오르고 c 에서 d 까지 빠진다 · 종 모양 봉우리 */
export const hump = (a: number, b: number, c: number, d: number, t: number): number => ramp(a, b, t) * ramp(d, c, t);
export const bell = (c: number, w: number, t: number): number => Math.exp(-(((t - c) / w) ** 2));
export const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: Mat }> }).items;

/* ───────────── 얼굴 ───────────── */
/** 자리를 고치는 손: p 는 얼굴 자료의 점(오른쪽 절반), g 는 종 모양 봉우리, fr 는 얼굴 앞쪽일수록 1, lip 은 입술일수록 1 */
type Carver = (p: { x: number; y: number; z: number }, g: (cx: number, cy: number, u: number, v: number) => number, fr: number, lip: number) => void;
export function carve(fn: Carver): typeof GRIDA_FACE {
  const bin = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), b = bin(GRIDA_FACE.pos), L = bin(GRIDA_FACE.lip), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, p = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < P.length; i += 3) {
    const x = p.x = P[i] * st, y = p.y = P[i + 1] * st; p.z = P[i + 2] * st; const mid = Math.abs(P[i]) < 2;
    fn(p, (cx, cy, u, v) => Math.exp(-(((x - cx) / u) ** 2) - (((y - cy) / v) ** 2)), ramp(-0.05, 0, p.z), L[i / 3] / 255);
    P[i] = mid ? P[i] : Math.round(p.x / st); P[i + 1] = Math.round(p.y / st); P[i + 2] = Math.round(p.z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return { ...GRIDA_FACE, pos: btoa(out) };
}
/** 두 얼굴에 함께 드는 손질: 턱과 턱끝을 갸름하게, 목은 가늘게, 광대는 부드럽게, 입술은 도톰하게, 눈은 조금 크게 */
export const womanly = (k = 1): Carver => (p, g, fr, lip) => {
  const { y, z } = p, jaw = ramp(-0.02, -0.075, y) * ramp(-0.125, -0.1, y) * ramp(-0.1, -0.03, z);
  p.x *= 1 - 0.13 * k * jaw; p.y += k * 0.0045 * ramp(-0.06, -0.088, y) * ramp(-0.11, -0.095, y) * fr;
  p.z += fr * k * (0.0022 * g(0.042, -0.028, 0.016, 0.014) + 0.0009 * lip - 0.0016 * g(0, -0.088, 0.016, 0.01) - 0.0012 * g(0.012, 0.02, 0.022, 0.007) - 0.001 * g(0, -0.028, 0.01, 0.01));
  p.x *= 1 - 0.04 * k * g(0, -0.034, 0.02, 0.011) * fr; // 콧방울
  p.y += fr * k * (0.0016 * g(0.0288, 0.0075, 0.015, 0.005) - 0.0006 * g(0.0288, -0.0085, 0.013, 0.004));
};
/** 입꼬리를 부드럽게 올린다. 자료의 입꼬리는 입술 가운데보다 낮아 그대로 두면 뚱해 보인다. 둘레 살을 넓게 함께 옮겨 주름이 지지 않는다 */
export const smile = (k: number): Carver => (p, _g, fr) => { const w = fr * k * ramp(0.006, 0.021, p.x) * (1 - ramp(0.023, 0.05, p.x)) * bell(-0.0635, 0.016, p.y); p.y += 0.0052 * w; p.x += 0.0016 * w; p.z -= 0.0006 * w; };
export interface Lady extends FaceLook { brow: Mat }
/** 얼굴을 세우고 눈썹을 가늘고 높게 옮긴다. 머리카락은 빼고 맨머리로 둔다. 돌려주는 것은 살갗 조각 */
export function headOf(f: Forge, D: typeof GRIDA_FACE, L: Lady, at: P3, k: number, o: { arch?: number; thin?: number; rise?: number; /** 눈썹 안쪽 끝을 들어 인상을 푸는 높이 */ calm?: number } = {}): THREE.BufferGeometry {
  const I = itemsOf(f), n = I.length; faceOf(f, D, { ...L, lock: L.brow }, at, k, [0, 0, -0.17]);
  for (let i = n + 9; i < n + 39; i++) { const A = I[i].geo.attributes.position; I[i].mat = L.brow; for (let j = 0; j < A.count; j++) { const x = Math.abs(A.getX(j) - at[0]) / k, y = (A.getY(j) - at[1]) / k, m = 0.0172 + 0.0058 * Math.sin(Math.min(1, Math.max(0, (x - 0.0125) / 0.036)) * 2.2) - 0.0035 * (x - 0.0125) / 0.036, up = (o.rise ?? 0.0016) + (o.arch ?? 0.002) * bell(0.036, 0.013, x) + (o.calm ?? 0) * bell(0.012, 0.014, x) - 0.0006; A.setY(j, at[1] + (m + (y - m) * (o.thin ?? 0.72) + up) * k); A.setZ(j, A.getZ(j) - up * 0.12 * k); } }
  I.splice(n + 39);
  // 두피에 덮여 보이지 않는 살갗은 던다
  { const q = I[n].geo, A = q.attributes.position, keep: number[] = [], up = (j: number) => { const x = A.getX(j) - at[0], y = (A.getY(j) - at[1]) / k - 0.02, z = (A.getZ(j) - at[2]) / k + 0.066; return Math.atan2(y, Math.hypot(x / k, z)) > hairline(Math.atan2(x / k, z)) + 0.3; }; for (let j = 0; j < A.count; j += 3) if (!(up(j) && up(j + 1) && up(j + 2))) keep.push(j, j + 1, j + 2);
    for (const key of Object.keys(q.attributes)) { const a = q.attributes[key] as THREE.BufferAttribute, c = a.itemSize, src = a.array, out = new (src.constructor as Float32ArrayConstructor)(keep.length * c); keep.forEach((j, i) => { for (let e = 0; e < c; e++) out[i * c + e] = src[j * c + e]; }); q.setAttribute(key, new THREE.BufferAttribute(out, c, a.normalized)); } }
  return I[n].geo;
}
/** 머리통을 닮은 둥근 틀 위의 자리: a 둘레(앞 0, 왼쪽 +) · e 높이 각 · lift 띄움 (얼굴 자료의 크기) */
export function skullOf(at: P3, k: number): (a: number, e: number, lift: number) => P3 {
  return (a, e, lift) => { const c = Math.cos(e); return [at[0] + Math.sin(a) * c * (0.0785 + lift) * k, at[1] + (0.02 + Math.sin(e) * (0.0935 + lift)) * k, at[2] + (-0.066 + Math.cos(a) * c * (0.1025 + lift)) * k]; };
}
const LOCK: P2[] = [[1, 0], [0.52, 0.85], [0, 0.55], [-0.52, 0.85], [-1, 0], [0, -0.7]];
/** 머리선: 둘레 a 마다의 높이 각. 이마는 높고 관자놀이에서 내려와 귀 위를 지나 목덜미로 */
const LINE: P2[] = [[0, 0.6], [0.45, 0.55], [0.8, 0.36], [1.15, 0.14], [1.4, -0.04], [1.62, 0.12], [1.86, -0.12], [2.15, -0.55], [PI, -0.74]];
export const hairline = (a: number): number => { const x = Math.min(PI, Math.abs(a)); let i = 0; while (i < LINE.length - 2 && x > LINE[i + 1][0]) i++; const [p, q] = [LINE[i], LINE[i + 1]]; return mix(p[1], q[1], ramp(p[0], q[0], x) * 0.5 + (x - p[0]) / (q[0] - p[0]) * 0.5); };
/** 두피: 머리선 위를 덮는 얇은 겉면 */
export function scalp(S: ReturnType<typeof skullOf>, lift = 0.0032): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [], U = 40, V = 10; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const a = i / U * PI * 2 - PI; pos.push(...S(a, mix(PI / 2, hairline(a), j / V), lift * ramp(1, 0.75, j / V) - 0.001)); if (i < U && j < V) { const b = i * (V + 1) + j; ix.push(b, b + 1, b + V + 1, b + 1, b + V + 2, b + V + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 머리통을 타고 빗은 길: 자리 (a0, e0) 에서 (a1, e1) 까지. puff: 가운데가 뜨는 높이, over: 정수리 쪽으로 넘기는 정도 */
export function comb(S: ReturnType<typeof skullOf>, a0: number, e0: number, a1: number, e1: number, puff: number, over = 1.2, n = 7, base = 0.004): P3[] {
  const U = (a: number, e: number) => new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), p = U(a0, e0), q = U(a1, e1), o = new THREE.Vector3(Math.sin(a0) * 0.6, 1, -0.05 - 0.35 * Math.abs(Math.sin(a0))).normalize(), v = new THREE.Vector3();
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); v.copy(p).multiplyScalar((1 - t) ** 2).addScaledVector(o, over * t * (1 - t)).addScaledVector(q, t * t).normalize(); return S(Math.atan2(v.x, v.z), Math.asin(v.y), base * ramp(0, 0.15, t) + puff * Math.sin(Math.min(1, t * 1.2) * PI * 0.8)); });
}
/** 머리카락 한 가닥 */
export const lockGeo = (p: P3[], w: number, o: { seg?: number; up?: P3; tip?: number; flat?: number } = {}): THREE.BufferGeometry => { const h = w * (o.flat ?? 0.6), t = o.tip ?? 0.06; return sweep(p, [[w * 0.45, h * 0.35], [w, h], [w * 0.95, h * 0.95], [w * 0.7, h * 0.7], [w * t, h * t]], { seg: o.seg ?? 14, sec: LOCK, up: o.up, crease: 0.9 }); };
/** 살갗에 가장 가까운 자리를 찾아 조금 띄운다 (흉터·그을음) */
export function hugOf(geo: THREE.BufferGeometry): (p: P3, lift: number) => P3 {
  const A = geo.attributes.position, N = geo.attributes.normal;
  return (p, lift) => { let w = 0; const s = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < A.count; i++) { const d = (A.getX(i) - p[0]) ** 2 + (A.getY(i) - p[1]) ** 2 + (A.getZ(i) - p[2]) ** 2; if (d > 0.0009) continue; const e = Math.exp(-d / 2e-5); w += e; for (let c = 0; c < 3; c++) { s[c] += A.getComponent(i, c) * e; s[c + 3] += N.getComponent(i, c) * e; } } if (w < 1e-7) return p; const l = Math.hypot(s[3], s[4], s[5]) || 1; return [0, 1, 2].map((c) => s[c] / w + s[c + 3] / l * lift) as P3; };
}

/* ───────────── 겉면에 붙이기 ───────────── */
export const spot = (A: Axis, th: number, l: number, h: number): THREE.Vector3 => { const r = A.rad(th, l) + h; return A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(th) * r).addScaledVector(A.z, Math.cos(th) * r); };
/** 겉면에 세운 틀: +z 가 밖, +y 가 축을 따라 */
export function stick(A: Axis, th: number, l: number, h: number, roll = 0): THREE.Matrix4 {
  const e = 0.012, y = spot(A, th, l + e, h).sub(spot(A, th, l - e, h)).normalize(), x = spot(A, th + e * 8, l, h).sub(spot(A, th - e * 8, l, h)), z = x.cross(y).normalize(), X = new THREE.Vector3().crossVectors(y, z); if (z.dot(spot(A, th, l, 1).sub(spot(A, th, l, 0))) < 0) { z.negate(); X.negate(); }
  const m = new THREE.Matrix4().makeBasis(X, y, z).setPosition(spot(A, th, l, h)); return roll ? m.multiply(new THREE.Matrix4().makeRotationZ(roll)) : m;
}
/** 겉면을 따라 놓는 가는 막대 무늬 (s 둘레 자리 m, l 축 자리 m) */
export function inlay(f: Forge, A: Axis, lines: Array<[P2, P2]>, w: number, h: number, mat: Mat, bone: string, th = 0.0024): void {
  const z = new THREE.Vector3(); for (const [p, q] of lines) { const a = spot(A, p[0] / A.mean, p[1], h), b = spot(A, q[0] / A.mean, q[1], h), y = b.clone().sub(a), L = y.length(); y.normalize(); const t = (p[0] + q[0]) / 2 / A.mean, l = (p[1] + q[1]) / 2; z.setFromMatrixColumn(stick(A, t, l, h), 2); const x = new THREE.Vector3().crossVectors(y, z).normalize(); z.crossVectors(x, y); f.part(new THREE.BoxGeometry(w, L + w * 0.4, th), mat, bone, new THREE.Matrix4().makeBasis(x, y, z).setPosition(spot(A, t, l, h))); }
}
/** 눈송이 무늬의 줄들: 여섯 가지에 곁가지 둘씩 */
export function flake(s: number, l: number, r: number, spin = 0, twig = 0.34): Array<[P2, P2]> {
  const at = (a: number, d: number, o: P2 = [s, l]): P2 => [o[0] + Math.sin(a) * d, o[1] + Math.cos(a) * d], out: Array<[P2, P2]> = [];
  for (let i = 0; i < 6; i++) { const a = spin + i * PI / 3, b = at(a, r * 0.56); out.push([[s, l], at(a, r)]); for (const k of [1, -1]) out.push([b, at(a + k * 0.95, r * twig, b)]); } return out;
}
/** 빛나는 갈매기표 둘 (아래를 가리킨다) */
export function chevron(f: Forge, m: THREE.Matrix4, k: number, mat: Mat, bone: string, back?: Mat): void {
  const V = (y: number, w: number, z: number, d: number, c: Mat): void => { for (const s of [1, -1]) { const g = new THREE.BoxGeometry(0.0185, w, d); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + s * P.getX(i) * 0.72); g.translate(s * 0.00915, y, z); g.computeVertexNormals(); f.part(g.scale(k, k, k), c, bone, m); } };
  if (back) for (const y of [0.0065, -0.0065]) V(y, 0.0115, 0, 0.0016, back); for (const y of [0.0065, -0.0065]) V(y, 0.0062, 0.001, 0.0026, mat);
}

/* ───────────── 털 ───────────── */
/** 굽은 털 뭉치: 뿌리는 짙고 끝은 서리가 앉아 희다. at: 뿌리 자리 · 뻗는 쪽 · 길이 · 굵기 · 밝기 */
export function pelt(n: number, at: (i: number, r: () => number) => { p: P3; d: P3; len: number; r: number; c?: number }, sag = 0.5, seed = 7): THREE.BufferGeometry {
  let s = seed; const roll = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pos: number[] = [], nor: number[] = [], col: number[] = [], V = () => new THREE.Vector3(), x = V(), y = V(), c0 = V(), c1 = V(), c2 = V(), d = V(), q = V();
  type Pt = readonly [THREE.Vector3, number, number, number, number]; const put = ([o, e, r, c, lean]: Pt): void => { const a = e / 3 * PI * 2; q.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); pos.push(o.x + q.x * r, o.y + q.y * r, o.z + q.z * r); q.addScaledVector(d, lean).normalize(); nor.push(q.x, q.y, q.z); col.push(c, c, c); };
  for (let i = 0; i < n; i++) {
    const t = at(i, roll), k = t.c ?? 1; d.set(...t.d).normalize(); x.crossVectors(d, Math.abs(d.y) > 0.9 ? q.set(1, 0, 0) : q.set(0, 1, 0)).normalize(); y.crossVectors(d, x); c0.set(...t.p); c1.copy(c0).addScaledVector(d, t.len * 0.42); c1.y -= t.len * 0.12 * sag; c2.copy(c0).addScaledVector(d, t.len * 0.92); c2.y -= t.len * 0.5 * sag;
    for (let e = 0; e < 3; e++) { const A = [c0, e, t.r * 0.42, 0.5 * k, 1.3] as const, B = [c0, e + 1, t.r * 0.42, 0.5 * k, 1.3] as const, C = [c1, e, t.r, 0.86 * k, 1.3] as const, D = [c1, e + 1, t.r, 0.86 * k, 1.3] as const, E = [c2, e, 0, 1.32 * k, 1.5] as const; for (const v of [A, B, C, B, D, C, C, D, E]) put(v); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

/* ───────────── 동작 ───────────── */
/** 무릎을 굽혀 낮춘다: 허벅지는 앞으로, 정강이는 뒤로, 발바닥은 땅에 (l·r 따로) */
export const squat = (l: number, r = l): Record<string, P3> => ({ thigh_l: [-l, 0, 0], thigh_r: [-r, 0, 0], calf_l: [2 * l, 0, 0], calf_r: [2 * r, 0, 0], foot_l: [-l, 0, 0], foot_r: [-r, 0, 0] });

/* ───────────── 가죽끈 ───────────── */
/** 납작한 끈: 자리마다 바깥쪽(n)을 정해 몸에 눕힌다. 너비 w · 두께 h. 닫힌 고리도 된다 */
export function strap(path: Array<{ p: P3; n: P3 }>, w: number, h: number, seg = 24, shut = false): THREE.BufferGeometry {
  const C = new THREE.CatmullRomCurve3(path.map((q) => new THREE.Vector3(...q.p)), shut), N = new THREE.CatmullRomCurve3(path.map((q) => new THREE.Vector3(...q.n)), shut), pos: number[] = [], ix: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(), SEC: P2[] = [[-1, 0], [-0.86, 1], [0, 1.12], [0.86, 1], [1, 0], [0, -0.4]], M = SEC.length;
  for (let i = 0; i <= seg; i++) { const u = i / seg; C.getPoint(u, p); C.getTangent(u, t); N.getPoint(u, n); s.crossVectors(t, n).normalize(); n.crossVectors(s, t).normalize(); for (const [a, b] of SEC) pos.push(p.x + s.x * a * w + n.x * b * h, p.y + s.y * a * w + n.y * b * h, p.z + s.z * a * w + n.z * b * h); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); }
  if (!shut) for (let j = 1; j < M - 1; j++) ix.push(0, j, j + 1, seg * M, seg * M + j + 1, seg * M + j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); return toCreasedNormals(g, 0.7);
}
