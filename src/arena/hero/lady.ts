/**
 * 보레아·이그나가 함께 쓰는 손질 도구: 여인의 얼굴 다듬기, 머리통을 따라 빗는 가닥, 겉면에 붙이는 무늬·못·가죽끈, 굽은 털.
 * 얼굴 원본 자료(faceData.ts)는 베껴 쓰고 건드리지 않는다.
 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sweep } from './bits';
import { faceOf, type FaceLook } from './face';
import { GRIDA_FACE } from './faceData';
import type { Face } from './mold';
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
/** 자리를 고치는 손: p 는 얼굴 자료의 점(오른쪽 절반), g 는 종 모양 봉우리, fr 는 얼굴 앞쪽일수록 1, lip 은 입술일수록 1, low 는 입술 사이 줄보다 아래면 1 */
type Carver = (p: { x: number; y: number; z: number }, g: (cx: number, cy: number, u: number, v: number) => number, fr: number, lip: number, low?: number) => void;
export function carve(fn: Carver, base: Face = GRIDA_FACE): Face {
  const bin = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), b = bin(base.pos), L = bin(base.lip), P = new Int16Array(b.buffer), st = base.step, p = { x: 0, y: 0, z: 0 };
  // 입술 사이에서는 위아래 점의 높이가 겹친다. 그물을 따라 윗입술과 아랫입술 가운데 어느 쪽에 더 가까운지로 가른다
  const Q = new Uint16Array(bin(base.quad).buffer), step = new Int16Array(P.length / 3).fill(-1), low = new Uint8Array(P.length / 3), near = new Map<number, number[]>(); for (let i = 0; i < Q.length; i += 4) for (let e = 0; e < 4; e++) { const u = Q[i + e], v = Q[i + (e + 1) % 4]; (near.get(u) ?? near.set(u, []).get(u)!).push(v); (near.get(v) ?? near.set(v, []).get(v)!).push(u); }
  let line: number[] = []; for (let i = 0; i < step.length; i++) { const y = P[i * 3 + 1] * st, z = P[i * 3 + 2] * st; if (z < 0.012) continue; if (y > -0.0592 || y < -0.0628) { step[i] = 0; low[i] = y < -0.061 ? 1 : 0; line.push(i); } }
  while (line.length) { const next: number[] = []; for (const i of line) for (const j of near.get(i) ?? []) if (step[j] < 0) { step[j] = step[i] + 1; low[j] = low[i]; next.push(j); } line = next; }
  for (let i = 0; i < P.length; i += 3) {
    const x = p.x = P[i] * st, y = p.y = P[i + 1] * st; p.z = P[i + 2] * st; const mid = Math.abs(P[i]) < 2;
    fn(p, (cx, cy, u, v) => Math.exp(-(((x - cx) / u) ** 2) - (((y - cy) / v) ** 2)), ramp(-0.05, 0, p.z), L[i / 3] / 255, low[i / 3]);
    P[i] = mid ? P[i] : Math.round(p.x / st); P[i + 1] = Math.round(p.y / st); P[i + 2] = Math.round(p.z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return { ...base, pos: btoa(out) };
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
/** 나이를 덜어 낸다: 꺼진 눈두덩과 볼을 채우고, 코를 짧고 작게, 눈을 크게, 뒤로 물러난 턱끝을 앞으로. 넓은 봉우리만 써서 주름이 지지 않는다 */
export const younger = (k: number): Carver => (p, g, fr) => {
  p.z += fr * k * (0.0034 * g(0.031, 0.0125, 0.016, 0.0065) - 0.0016 * g(0.02, 0.022, 0.026, 0.007) + 0.0034 * g(0.046, -0.046, 0.02, 0.02) + 0.0022 * g(0.028, -0.014, 0.016, 0.007) + 0.003 * g(0.028, -0.052, 0.011, 0.015) + 0.0014 * g(0.0145, -0.014, 0.008, 0.009) + 0.0036 * g(0.033, -0.076, 0.016, 0.014) + 0.0034 * g(0, -0.09, 0.02, 0.012) - 0.0012 * g(0, -0.03, 0.013, 0.012));
  p.y += fr * k * (0.0026 * g(0, -0.034, 0.02, 0.013) + 0.0013 * g(0.0288, 0.0042, 0.014, 0.0042) - 0.0004 * g(0.0288, -0.006, 0.013, 0.004)); p.x *= 1 + k * (0.05 * g(0.05, -0.052, 0.03, 0.022) - 0.06 * g(0, -0.033, 0.018, 0.012) * fr);
};
/** 다문 입을 연다: 아랫입술과 그 아래 살을 내린다. 다른 손질보다 먼저 부른다 */
export const parted = (k: number, half = 0.021): Carver => (p, _g, fr, _lip, low) => { const u = Math.abs(p.x) / half; if (u > 1 || p.z < 0.012) return; const w = k * (1 - u * u) ** 0.8 * fr; p.y += low ? -w * mix(0.82, 0.12, ramp(-0.07, -0.095, p.y)) : w * 0.18 * ramp(-0.05, -0.058, p.y); };
export interface Lady extends FaceLook { brow: Mat }
/** 얼굴을 세우고 눈썹을 가늘고 높게 옮긴다. 머리카락은 빼고 맨머리로 둔다. 돌려주는 것은 살갗 조각 */
export function headOf(f: Forge, D: Face, L: Lady, at: P3, k: number, o: { arch?: number; thin?: number; rise?: number; /** 눈썹 안쪽 끝을 들어 인상을 푸는 높이 */ calm?: number } = {}): THREE.BufferGeometry {
  const I = itemsOf(f), n = I.length; faceOf(f, D, { ...L, lock: L.brow }, at, k, [0, 0, -0.17]);
  if (!D.look) for (let i = n + 9; i < n + 39; i++) { const A = I[i].geo.attributes.position; I[i].mat = L.brow; for (let j = 0; j < A.count; j++) { const x = Math.abs(A.getX(j) - at[0]) / k, y = (A.getY(j) - at[1]) / k, m = 0.0172 + 0.0058 * Math.sin(Math.min(1, Math.max(0, (x - 0.0125) / 0.036)) * 2.2) - 0.0035 * (x - 0.0125) / 0.036, up = (o.rise ?? 0.0016) + (o.arch ?? 0.002) * bell(0.036, 0.013, x) + (o.calm ?? 0) * bell(0.012, 0.014, x) - 0.0006; A.setY(j, at[1] + (m + (y - m) * (o.thin ?? 0.72) + up) * k); A.setZ(j, A.getZ(j) - up * 0.12 * k); } }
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
/** 머리선: 둘레 a 마다의 높이 각. 이마는 높고 관자놀이에서 내려와 귀 위를 지나 목덜미로 */
const LINE: P2[] = [[0, 0.5], [0.45, 0.46], [0.8, 0.32], [1.15, 0.14], [1.4, -0.04], [1.62, 0.12], [1.86, -0.12], [2.15, -0.55], [PI, -0.74]];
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
/** 머리카락 한 가닥: 끝이 갈라지는 가는 올 여러 줄. 올마다 밝기와 길이가 조금씩 다르고, 많이 굽은 가닥일수록 잘게 나눈다. 법선은 한 덩이처럼 둥글게 눕혀 플라스틱처럼 번들거리지 않는다. hairs: 올의 수 */
export function lockGeo(p: P3[], w: number, o: { seg?: number; up?: P3; tip?: number; flat?: number; hairs?: number } = {}): THREE.BufferGeometry {
  const V = p.map((q) => new THREE.Vector3(...q)), C = new THREE.CatmullRomCurve3(V), h = w * (o.flat ?? 0.6), n = o.hairs ?? Math.min(10, Math.max(3, Math.round(w / 0.0013))), a = V[0], m = V[V.length >> 1], turn = V.slice(2).reduce((q, v, i) => q + v.clone().sub(V[i + 1]).angleTo(V[i + 1].clone().sub(V[i])), 0), seg = Math.min(12, Math.max(3, Math.ceil(turn / 0.24))), /* 따로 적지 않으면 머리 한가운데에서 바깥쪽을 본다 */ up = o.up ? new THREE.Vector3(...o.up) : new THREE.Vector3(m.x / 0.09, 0.45, (m.z - 0.01) / 0.1), pos: number[] = [], nor: number[] = [], col: number[] = [], t = new THREE.Vector3(), c = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), e = new THREE.Vector3(), s0 = (a.x * 7.3 + a.y * 3.1 + a.z * 5.7 + m.x * 2.3) * 977;
  const size = (u: number) => mix(0.5, 1, ramp(0, 0.28, u)) * mix(1, 0.42, ramp(0.55, 1, u));
  for (let j = 0; j < n; j++) {
    const r = rnd(j * 3.7 + s0), r2 = rnd(j * 5.3 + s0 + 9), k = (j + 0.5) / n * 2 - 1, end = 1 - 0.2 * r, tone = 0.74 + 0.46 * r2, row: P3[][] = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg * end; C.getPoint(u, c); C.getTangent(u, t); x.crossVectors(up, t).normalize(); y.crossVectors(t, x).normalize();
      const q = size(u), d = (k + 0.22 * Math.sin(u * 5 + r * 6) * u + 0.3 * (r - 0.5)) * w * q, g = ((1 - k * k) * 0.55 + 0.45 + 0.3 * (r2 - 0.5)) * h * q, hw = w * 1.5 / n * (0.75 + 0.5 * r2) * ramp(0, 0.2, u + 0.03) * (i === seg ? 0.04 : mix(1, 0.5, ramp(0.5, 1, i / seg)));
      c.addScaledVector(x, d).addScaledVector(y, g); e.copy(y).addScaledVector(x, k * 0.75 + 0.3 * (r - 0.5)).normalize(); row.push([[c.x + x.x * hw, c.y + x.y * hw, c.z + x.z * hw], [c.x - x.x * hw, c.y - x.y * hw, c.z - x.z * hw], e.toArray() as P3]);
    }
    for (let i = 0; i < seg; i++) { const A = row[i], B = row[i + 1], T = tone * mix(0.72, 1.12, i / seg); for (const [v, f] of [[A[0], A], [A[1], A], [B[0], B], [A[1], A], [B[1], B], [B[0], B]] as Array<[P3, P3[]]>) { pos.push(...v); nor.push(...f[2]); col.push(T, T, T); } }
  }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g;
}
/** 살갗에 가장 가까운 자리를 찾아 조금 띄운다 (흉터·그을음) */
export function hugOf(geo: THREE.BufferGeometry): (p: P3, lift: number) => P3 {
  const A = geo.attributes.position, N = geo.attributes.normal;
  return (p, lift) => { let w = 0; const s = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < A.count; i++) { const d = (A.getX(i) - p[0]) ** 2 + (A.getY(i) - p[1]) ** 2 + (A.getZ(i) - p[2]) ** 2; if (d > 0.0009) continue; const e = Math.exp(-d / 2e-5); w += e; for (let c = 0; c < 3; c++) { s[c] += A.getComponent(i, c) * e; s[c + 3] += N.getComponent(i, c) * e; } } if (w < 1e-7) return p; const l = Math.hypot(s[3], s[4], s[5]) || 1; return [0, 1, 2].map((c) => s[c] / w + s[c + 3] / l * lift) as P3; };
}

/** 주름 하나: 얼굴 자료의 크기로 적은 꺾은선 (x 는 왼쪽 +, both 면 좌우 같이) · 너비 · 깊이 */
export interface Crease { p: P2[]; w: number; d: number; both?: boolean }
/** 살갗에 주름을 판다: 줄 둘레의 면만 잘게 나누고, 골을 따라 면의 방향을 기울이고 골 바닥을 조금 짙게 한다. 줄의 두 끝은 옅어진다 */
export function crease(q: THREE.BufferGeometry, at: P3, k: number, list: Crease[], dark = 0.3): void {
  const L = list.flatMap((c) => (c.both ? [c, { ...c, p: c.p.map(([x, y]): P2 => [-x, y]) }] : [c])).map((c) => { const len = [0]; for (let i = 1; i < c.p.length; i++) len.push(len[i - 1] + Math.hypot(c.p[i][0] - c.p[i - 1][0], c.p[i][1] - c.p[i - 1][1])); return { ...c, len, x0: Math.min(...c.p.map((o) => o[0])), x1: Math.max(...c.p.map((o) => o[0])), y0: Math.min(...c.p.map((o) => o[1])), y1: Math.max(...c.p.map((o) => o[1])) }; });
  const to = (c: (typeof L)[number], x: number, y: number): [number, number] => { let d = 9, u = 0; for (let i = 1; i < c.p.length; i++) { const [ax, ay] = c.p[i - 1], bx = c.p[i][0] - ax, by = c.p[i][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by))), e = Math.hypot(x - ax - bx * t, y - ay - by * t); if (e < d) { d = e; u = (c.len[i - 1] + t * (c.len[i] - c.len[i - 1])) / c.len[c.len.length - 1]; } } return [d, u]; };
  const deep = (x: number, y: number): number => { let h = 0; for (const c of L) { const m = c.w * 3; if (x < c.x0 - m || x > c.x1 + m || y < c.y0 - m || y > c.y1 + m) continue; const [d, u] = to(c, x, y); h += c.d * Math.exp(-((d / c.w) ** 2)) * ramp(0, 0.25, u) * ramp(1, 0.75, u); } return h; };
  const near = (x: number, y: number, r: number): number => { let w = 0; for (const c of L) { const m = c.w * 1.5 + r; if (x < c.x0 - m || x > c.x1 + m || y < c.y0 - m || y > c.y1 + m) continue; if (to(c, x, y)[0] < m) w = Math.max(w, 1 / c.w); } return w; };
  const names = Object.keys(q.attributes), A = names.map((n) => q.attributes[n] as THREE.BufferAttribute), size = A.map((a) => a.itemSize), out: number[][] = names.map(() => []), ip = names.indexOf('position'), count = A[0].count; type V = number[][];
  const get = (i: number): V => A.map((a, j) => Array.from({ length: size[j] }, (_, c) => a.array[i * size[j] + c])), mid = (a: V, b: V): V => a.map((v, j) => (/skin/.test(names[j]) ? v : v.map((x, c) => (x + b[j][c]) / 2))), add = (t: V[]) => { for (const v of t) v.forEach((c, j) => out[j].push(...c)); };
  const cut = (t: V[], n: number): void => { const p = t.map((v) => v[ip]), x = (p[0][0] + p[1][0] + p[2][0]) / 3 / k, y = ((p[0][1] + p[1][1] + p[2][1]) / 3 - at[1]) / k, e = Math.max(...[0, 1, 2].map((i) => Math.hypot(p[i][0] - p[(i + 1) % 3][0], p[i][1] - p[(i + 1) % 3][1]))) / k, front = (p[0][2] + p[1][2] + p[2][2]) / 3 - at[2] > -0.05 * k, w = front ? near(x, y, e * 0.5) : 0; if (!n || !w || e * w < 1.7) { add(t); return; } const [a, b, c] = t, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); for (const s of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) cut(s, n - 1); };
  for (let i = 0; i < count; i += 3) cut([get(i), get(i + 1), get(i + 2)], 5);
  names.forEach((n, j) => q.setAttribute(n, new THREE.BufferAttribute(new (A[j].array.constructor as Float32ArrayConstructor)(out[j]), size[j], A[j].normalized)));
  const P = q.attributes.position, N = q.attributes.normal, C = q.attributes.color, v = new THREE.Vector3(), e = 2e-4; for (let i = 0; i < P.count; i++) { if (P.getZ(i) - at[2] < -0.05 * k) continue; const x = P.getX(i) / k, y = (P.getY(i) - at[1]) / k, h = deep(x, y), gx = (deep(x + e, y) - deep(x - e, y)) / (2 * e), gy = (deep(x, y + e) - deep(x, y - e)) / (2 * e); if (!h && !gx && !gy) continue; v.fromBufferAttribute(N, i); v.x += gx; v.y += gy; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); const c = 1 - dark * Math.min(1, h / 0.0009); C.setXYZ(i, C.getX(i) * (c * 0.7 + 0.3), C.getY(i) * c, C.getZ(i) * c); }
}
/** 눈썹 밑그림: 살갗에 눕힌 가는 띠. 털 사이로 맨살이 비쳐 엉성해 보이지 않게 한다 */
export function browBase(f: Forge, hug: (p: P3, lift: number) => P3, at: (x: number, y: number, z: number) => P3, mat: Mat, y: (u: number) => number, w: number, x0 = 0.012, x1 = 0.05): void {
  for (const s of [1, -1]) { const N = 22, pos: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { const u = i / N, h = w * ramp(-0.12, 0.16, u) * mix(1, 0.12, ramp(0.5, 1, u)); for (const e of [-1, 0, 1]) pos.push(...hug(at(s * mix(x0, x1, u), y(u) + e * h, 0.032 - 0.02 * u), e ? 0.0004 : 0.0011)); if (i < N) for (const j of [0, 1]) { const a = i * 3 + j; ix.push(...(s > 0 ? [a, a + 3, a + 1, a + 1, a + 3, a + 4] : [a, a + 1, a + 3, a + 1, a + 4, a + 3])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); f.part(g, mat, 'Head'); }
}
/** 살갗에 눕는 눈썹 털. y 는 눈썹 가운데 줄의 높이(안쪽 0 → 바깥 1), thick 은 위아래 너비의 반 */
export function browsOf(f: Forge, hug: (p: P3, lift: number) => P3, at: (x: number, y: number, z: number) => P3, mats: Mat[], o: { n?: number; x0?: number; x1?: number; y: (u: number) => number; thick?: number; len?: number; r?: number; wild?: number; /** 안쪽 털이 위로 서는 정도 */ fan?: number }): void {
  const n = o.n ?? 64, x0 = o.x0 ?? 0.011, x1 = o.x1 ?? 0.049, L = o.len ?? 0.0088, r = o.r ?? 0.00085;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const u = (i + rnd(i + 3)) / n, v = (rnd(i * 3 + (s > 0 ? 7 : 40)) * 2 - 1) * (o.thick ?? 0.0028) * (0.55 + 0.75 * ramp(0, 0.22, u)) * ramp(1.08, 0.62, u), x = mix(x0, x1 - L * 0.7, u), y = o.y(u) + v, w = (o.wild ?? 1) * (rnd(i + 90) - 0.5), up = mix(1.15 * (o.fan ?? 1), -0.1, ramp(0, 0.4, u)) - v * 120 * ramp(0.1, 0.5, u) + w * 0.5, l = L * (0.7 + 0.5 * rnd(i + 50)), dx = l / Math.hypot(1, up), dy = dx * up, z = 0.032 - 0.02 * u, q = (a: number, h: number) => hug(at(s * (x + dx * a), y + dy * a + (o.y(Math.min(1, u + a * l / (x1 - x0))) - o.y(u)) * 0.8, z), h);
    f.part(tiny24((b) => sweep([q(0, 0.0001), q(0.5, 0.0009 + 0.0005 * rnd(i + 20)), q(1, 0.0005)].map(b), [[r * 0.8 * 24, r * 0.6 * 24], [r * 24, r * 0.8 * 24], [r * 0.25 * 24, r * 0.25 * 24]], { seg: 3, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })), mats[i % mats.length], 'Head'); }
}
/** 가는 눈썹: 납작하고 끝이 뾰족한 털을 살갗의 면에 정확히 얹는다. 살 속에 묻혀 깨져 보이거나 한 덩이로 뭉치지 않는다. y 는 가운데 줄의 높이(안쪽 0 → 바깥 1), thick 은 위아래 너비의 반, r 은 털 너비의 반 */
export function fineBrows(f: Forge, skin: THREE.BufferGeometry, at: (x: number, y: number, z: number) => P3, k: number, mats: Mat[], o: { n?: number; x0?: number; x1?: number; y: (u: number) => number; thick?: number; len?: number; r?: number }): void {
  const A = skin.attributes.position, T: number[] = [], n = o.n ?? 130, x0 = o.x0 ?? 0.0115, x1 = o.x1 ?? 0.05, L = o.len ?? 0.0072, r = o.r ?? 0.0004, [, y0, z0] = at(0, 0, 0);
  for (let i = 0; i < A.count; i += 3) if ([0, 1, 2].some((c) => Math.abs(A.getY(i + c) - y0 - 0.018 * k) < 0.016 * k && A.getZ(i + c) > z0 - 0.02 * k)) for (const c of [0, 1, 2]) T.push(A.getX(i + c), A.getY(i + c), A.getZ(i + c));
  // 앞에서 본 (x, y) 자리의 살갗: 그 자리를 덮는 면 가운데 가장 앞
  const on = (x: number, y: number, h: number): P3 => { const [X, Y] = at(x, y, 0); let z = -9; for (let i = 0; i < T.length; i += 9) { const d = (T[i + 4] - T[i + 7]) * (T[i] - T[i + 6]) + (T[i + 6] - T[i + 3]) * (T[i + 1] - T[i + 7]); if (Math.abs(d) < 1e-12) continue; const u = ((T[i + 4] - T[i + 7]) * (X - T[i + 6]) + (T[i + 6] - T[i + 3]) * (Y - T[i + 7])) / d, v = ((T[i + 7] - T[i + 1]) * (X - T[i + 6]) + (T[i] - T[i + 6]) * (Y - T[i + 7])) / d; if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, u * T[i + 2] + v * T[i + 5] + (1 - u - v) * T[i + 8]); } return [X, Y, (z < -8 ? at(0, 0, 0.02)[2] : z) + h * k]; };
  mats.forEach((mat, m) => { const pos: number[] = [], nor: number[] = [], ix: number[] = [];
    for (const s of [1, -1]) for (let i = m; i < n; i += mats.length) {
      const u = (i + rnd(i + 3)) / n, v = (rnd(i * 3 + (s > 0 ? 7 : 40)) * 2 - 1) * (0.5 + 0.5 * ramp(0, 0.2, u)) * ramp(1.15, 0.45, u), x = mix(x0, x1 - L * 0.55, u), y = o.y(u) + v * (o.thick ?? 0.0021), l = L * (0.75 + 0.4 * rnd(i + 50)) * mix(0.8, 1, ramp(0, 0.2, u)), up = mix(0.95, 0.12, ramp(0, 0.35, u)) - 0.4 * v * ramp(0.05, 0.4, u) + 0.16 * (rnd(i + 90) - 0.5), dx = l / Math.hypot(1, up), dy = dx * up, b = pos.length / 3;
      for (const [t, w] of [[0, 0.75], [0.5, 1], [1, 0]]) { const cx = x + dx * t, cy = y + dy * t * (1 - 0.35 * t) + (o.y(Math.min(1, u + t * l / (x1 - x0))) - o.y(u)) * 0.85, e = r * w / l; for (const c of w ? [1, -1] : [0]) { pos.push(...on(s * (cx - dy * e * c), cy + dx * e * c, 0.00035 + 0.0005 * t * (1 - t) * 4)); const N = Math.hypot(cx * 9, 0.3, 1); nor.push(s * cx * 9 / N, 0.3 / N, 1 / N); } }
      ix.push(...(s > 0 ? [b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4] : [b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3])); // 겉이 앞을 보게 감는다 (뒤집히면 테두리 빛이 맺힌다)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); f.part(g, mat, 'Head'); });
}
/** 뾰족한 코끝을 둥글게: 코끝을 조금 낮추고 물리며, 그 양옆 살을 채워 콧방울까지 부드럽게 잇는다 */
export const softNose = (k: number): Carver => (p, g, fr) => {
  p.z += fr * k * (0.0024 * g(0.0085, -0.0305, 0.0048, 0.0085) - 0.0024 * g(0, -0.029, 0.0062, 0.0085) - 0.0012 * g(0, -0.02, 0.009, 0.012)); p.y -= fr * k * 0.0026 * g(0, -0.032, 0.013, 0.0095); p.x *= 1 + 0.1 * k * fr * g(0.004, -0.031, 0.008, 0.008);
};
const tiny24 = (make: (b: (p: P3) => P3) => THREE.BufferGeometry): THREE.BufferGeometry => make((p) => [p[0] * 24, p[1] * 24, p[2] * 24]).scale(1 / 24, 1 / 24, 1 / 24);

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
