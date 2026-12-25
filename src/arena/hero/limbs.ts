/** 맨손 동작에 함께 쓰는 셈: 손의 길, 몸통을 두른 옷감 (무영·시구르) */
import * as THREE from 'three';
import { ramp, type Forge } from './forge';
import type { P3 } from './lady';
import type { Act } from './actor';
import type { Pose } from './evan';
import type { Mantle } from './mantle';
import type { Arms } from './props';

/** 손의 길 한 마디: [초, 손목 자리, 손가락이 뻗는 쪽, 손바닥이 보는 쪽] */
export type Beat = [number, P3, P3, P3];
const spl = (a: number, b: number, c: number, d: number, k: number): number => { const m0 = (c - a) / 2, m1 = (d - b) / 2, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * b + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * c + (k3 - k2) * m1; };
/** 손 i 를 마디들을 지나는 매끈한 길로 이끈다. 처음 grow 초 동안 들어가고 끝 fade 초 동안 풀린다 */
export function swing(A: Arms, i: 0 | 1, t: number, L: Beat[], grow = 0.1, fade = 0.2, most = 1): void {
  const s = L[0][0], e = L[L.length - 1][0], w = Math.min(ramp(s, s + grow, t), ramp(e, e - fade, t)) * most; if (w <= 0) return;
  let n = 0; while (n < L.length - 2 && t >= L[n + 1][0]) n++; const k0 = Math.min(1, Math.max(0, (t - L[n][0]) / (L[n + 1][0] - L[n][0]))), g = (j: number) => L[Math.min(L.length - 1, Math.max(0, j))], v = (c: 1 | 2 | 3): P3 => [0, 1, 2].map((q) => spl(g(n - 1)[c][q], g(n)[c][q], g(n + 1)[c][q], g(n + 2)[c][q], k0)) as P3;
  A.put(i, v(1), v(2), v(3), w);
}
/** 왼쪽 길을 오른쪽으로 비춘다 */
export const other = (L: Beat[]): Beat[] => L.map(([s, p, f, n]) => [s, [-p[0], p[1], p[2]], [-f[0], f[1], f[2]], [-n[0], n[1], n[2]]]);

/** 몸통을 두른 통: rows 는 [자리 v, 높이, 옆, 앞, 뒤 반지름, 가운데 z]. band·drape 가 그대로 쓴다 */
export function trunk(f: Forge, rows: Array<[number, number, number, number, number, number]>, fold?: (a: number, v: number) => number, square = 0.86): Mantle {
  const V = (p: P3) => new THREE.Vector3(...p), row = (v: number): number[] => { let i = 0; while (i < rows.length - 2 && v > rows[i + 1][0]) i++; const g = (j: number) => rows[Math.min(rows.length - 1, Math.max(0, j))], k = Math.min(1, Math.max(0, (v - g(i)[0]) / (g(i + 1)[0] - g(i)[0]))); return [1, 2, 3, 4, 5].map((c) => spl(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], k)); };
  const raw = (a: number, v: number): P3 => { const [y, rx, rf, rb, cz] = row(v), S = Math.sin(a), C = Math.cos(a), w = fold?.(a, v) ?? 0, p = (q: number, r: number) => Math.sign(q) * Math.abs(q) ** square * (r + w); return [p(S, rx), y, cz + p(C, C > 0 ? rf : rb)]; };
  const out = (a: number, v: number): P3 => { const e = 0.012, d1 = V(raw(a + e, v)).sub(V(raw(a - e, v))), d2 = V(raw(a, Math.min(1, v + e))).sub(V(raw(a, Math.max(0, v - e)))); return d2.cross(d1).normalize().toArray() as P3; }, at = (a: number, v: number, off = 0): P3 => { const p = raw(a, v); if (!off) return p; const n = out(a, v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off]; };
  const Y = (['pelvis', 'spine_01', 'spine_02', 'spine_03'] as const).map((b) => [b, f.fig.at(b).y] as const), on = (a: number, v: number): Array<[string, number]> => { const y = raw(a, v)[1], x = Math.abs(raw(a, v)[0]), s = raw(a, v)[0] > 0 ? 'l' : 'r', cl = 0.55 * ramp(0.07, 0.17, x) * ramp(1.33, 1.46, y); let i = 0; while (i < Y.length - 2 && y > (Y[i + 1][1] + Y[i + 2][1]) / 2) i++; const k = ramp(Y[i][1] + 0.02, Y[i + 1][1] + 0.05, y); return ([[Y[i][0], (1 - k) * (1 - cl)], [Y[i + 1][0], k * (1 - cl)], [`clavicle_${s}`, cl]] as Array<[string, number]>).filter(([, w]) => w > 0.01); };
  return { at, on, out, still: at };
}

/** 긴 무기의 길 한 마디: [초, 쥔 자리, 자루가 뻗는 쪽, 날이 보는 쪽, 왼손, 오른손, 왼손이 미끄러진 거리] */
export type Turn = [number, P3, P3, P3, number?, number?, number?];
/** 무기를 마디들을 지나는 매끈한 길로 이끈다. 끝의 fade 초 동안 평소 자세로 돌아간다 */
export function lead(t: number, G: Pose, L: Turn[], grow = 0.08, fade = 0.3): void {
  const s = L[0][0], e = L[L.length - 1][0], w = Math.min(grow ? ramp(s, s + grow, t) : 1, ramp(e, e - fade, t)); if (w <= 0) return;
  let n = 0; while (n < L.length - 2 && t >= L[n + 1][0]) n++; const k = Math.min(1, Math.max(0, (t - L[n][0]) / (L[n + 1][0] - L[n][0]))), g = (j: number) => L[Math.min(L.length - 1, Math.max(0, j))], v = (c: 1 | 2 | 3): P3 => [0, 1, 2].map((q) => spl(g(n - 1)[c][q], g(n)[c][q], g(n + 1)[c][q], g(n + 2)[c][q], k)) as P3, o = (c: 4 | 5 | 6, z: number) => { const a = g(n)[c] ?? z, b = g(n + 1)[c] ?? z; return a + (b - a) * k * k * (3 - 2 * k); };
  G.to(v(1), v(2), w, v(3), o(4, 1), o(5, 1), o(6, 0));
}
/** 지어 둔 동작의 앞부분을 규칙의 때에 맞춰 당긴다: 처음 to 초에 지어 둔 from 초가 온다. 그 뒤는 제 빠르기로 흐른다 */
export function pace(from: number, to: number, rest = 1): { q: (t: number) => number; act: (a: Act) => Act; f: <X, R>(g: (t: number, x: X) => R) => (t: number, x: X) => R; back: (t: number) => number } {
  const q = (t: number) => (t < to ? t * from / to : from + (t - to) * rest), back = (u: number) => (u < from ? u * to / from : to + (u - from) / rest), one = <R>(g?: (t: number) => R) => g && ((t: number) => g(q(t)));
  return { q, back, f: (g) => (t, x) => g(q(t), x), act: (a) => ({ ...a, keys: a.keys.map(([t, c, s]) => [back(t), c, s] as [number, string, number]), sway: one(a.sway), bend: one(a.bend), heat: one(a.heat), firm: one(a.firm) }) };
}
