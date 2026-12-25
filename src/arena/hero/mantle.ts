/**
 * 어깨 망토: 목에서 어깨를 덮고 위팔까지 내려오는 천 한 장 (이온·그리다).
 * 팔을 내린 자세에서 모양을 짓고, 뼈에 나눠 매단 무게만큼 거꾸로 돌려 처음 자세(두 팔을 옆으로 편)의 자리를 얻는다.
 * 그래서 서 있을 때 지은 모양 그대로 흐르고, 팔을 들면 천이 팔을 따라 들린다.
 */
import * as THREE from 'three';
import { drape } from './echo';
import { ramp, type Forge } from './forge';
import type { P3 } from './lady';

export type Weigh = Array<[string, number]>;
/** 표의 줄 사이를 매끈하게 잇는다. 첫 칸이 자리 */
export function track(T: number[][], v: number): number[] { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const g = (j: number) => T[Math.min(T.length - 1, Math.max(0, j))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = c[0] - b[0], t = (v - b[0]) / h, t2 = t * t, t3 = t2 * t; return b.slice(1).map((_, k) => (2 * t3 - 3 * t2 + 1) * b[k + 1] + (t3 - 2 * t2 + t) * (c[k + 1] - a[k + 1]) / (c[0] - a[0] || 1) * h + (-2 * t3 + 3 * t2) * c[k + 1] + (t3 - t2) * (d[k + 1] - b[k + 1]) / (d[0] - b[0] || 1) * h); }
/** 무거운 뼈 넷만 남기고 합을 1 로 맞춘다 */
export const four = (l: Weigh): Weigh => { const q = l.filter((x) => x[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4), s = q.reduce((n, x) => n + x[1], 0); return q.map(([b, w]) => [b, w / s]); };

/** 모형에 담기는 정밀도(255 단계)로 미리 맞춘다. 여기서 어긋나면 처음 자세로 되돌린 자리가 몇 mm 씩 튀어 면이 울퉁불퉁해진다 */
const firm = (l: Weigh): Weigh => { const q = l.map(([b, w]): [string, number] => [b, Math.round(w * 255)]); q[0][1] += 255 - q.reduce((s, x) => s + x[1], 0); return q.filter((x) => x[1] > 0).map(([b, w]) => [b, w / 255]); };

export interface MantleCut {
  /** 단면: 자리(목 0 → 밑단 1) · 높이 · 옆 · 앞 · 뒤 반지름 · 가운데의 앞뒤 자리. 팔을 내린 자세에서 잰다 */
  rows: number[][];
  /** 주름: 둘레 a(앞 0, 왼쪽 +)와 자리 v 에서 겉으로 나온 정도(m) */
  fold?: (a: number, v: number) => number;
  /** 단면이 어깨에서 네모진 정도 (1 이면 타원, 작을수록 네모지다) */
  square?: number;
  /** 내린 팔이 몸에서 벌어진 각 (라디안) */
  apart?: number;
  /** 팔을 들 때 밑단이 팔을 덜 따라가는 정도 0~1: 팔꿈치 아래의 천이 팔에 매달려 처진다. 안 적으면 통째로 팔을 따라 들린다 */
  hang?: number;
}
/** 천 위에 그은 가는 띠: 둘레·자리로 적은 꺾은선을 천에 얹는다 */
export function band(f: Forge, M: Mantle, mat: THREE.Material, path: Array<[number, number]>, w: number, lift = 0.006, n = 72): void {
  const L = path.slice(1).map((p, i) => Math.hypot((p[0] - path[i][0]) * 0.26, (p[1] - path[i][1]) * 0.55)), all = L.reduce((x, y) => x + y, 0), go = (t: number): [number, number] => { let d = Math.min(1, Math.max(0, t)) * all, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const k = d / L[i], p = path[i], q = path[i + 1]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
  const spot = (u: number, v: number): [number, number] => { const [a, b] = go(u), p = go(u - 0.012), q = go(u + 0.012), x = (q[0] - p[0]) * 0.26, y = (q[1] - p[1]) * 0.55, l = Math.hypot(x, y) || 1, d = (v - 0.5) * w * ramp(0, 0.03, u) * ramp(1, 0.97, u); return [a + y / l * d / 0.26, b - x / l * d / 0.55]; };
  drape(f, mat, { u: n, v: 2, at: (u, v) => M.at(...spot(u, v), lift * (v === 0.5 ? 1 : 0.55)), out: (u, v) => M.out(...spot(u, v)), keep: () => 1, tone: () => 1, weigh: (_p, u, v) => M.on(...spot(u, v)) });
}
export interface Mantle { /** 둘레 a · 자리 v · 면에서 뜬 높이 → 처음 자세의 자리 */ at: (a: number, v: number, off?: number) => P3; /** 그 자리가 매달린 뼈 */ on: (a: number, v: number) => Weigh; /** 겉으로 1m 나간 만큼의 이동 (천의 결) */ out: (a: number, v: number) => P3; /** 팔을 내린 자세의 자리 */ still: (a: number, v: number, off?: number) => P3 }
export function mantle(f: Forge, c: MantleCut): Mantle {
  const sh = f.fig.at('upperarm_l'), V = (p: P3) => new THREE.Vector3(...p), pw = c.square ?? 0.86, down = Math.PI / 2 - (c.apart ?? 0.3), turnOf = (s: number) => new THREE.Matrix4().makeTranslation(s * sh.x, sh.y, sh.z).multiply(new THREE.Matrix4().makeRotationZ(-s * down)).multiply(new THREE.Matrix4().makeTranslation(-s * sh.x, -sh.y, -sh.z)), T = { l: turnOf(1), r: turnOf(-1) };
  const raw = (a: number, v: number): P3 => { const [y, rx, rf, rb, cz] = track(c.rows, v), S = Math.sin(a), C = Math.cos(a), w = c.fold?.(a, v) ?? 0, p = (q: number, r: number) => Math.sign(q) * Math.abs(q) ** pw * r + q * w; return [p(S, rx), y, cz + p(C, C > 0 ? rf : rb)]; };
  const still = (a: number, v: number, off = 0): P3 => { const p = raw(a, v); if (!off) return p; const e = 0.012, d1 = V(raw(a + e, v)).sub(V(raw(a - e, v))), d2 = V(raw(a, Math.min(1, v + e))).sub(V(raw(a, Math.max(0, v - e)))), n = d2.cross(d1).normalize(); return [p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off]; };
  const on = (a: number, v: number): Weigh => { const [x, y] = raw(a, v), bk = ramp(0.1, -0.6, Math.cos(a)), X = Math.abs(x), L = x > 0 ? 'l' : 'r', arm = (0.94 - 0.16 * bk) * ramp(sh.x - 0.067 - 0.05 * bk, sh.x + 0.058 + 0.07 * bk, X) * ramp(1.5, 1.39, y) * (1 - (c.hang ?? 0) * ramp(1.4, 1.12, y)), cl = 0.7 * ramp(0.05, 0.15, X) * ramp(1.34, 1.45, y) * (1 - arm), nk = 0.75 * ramp(0.17, 0.02, v) * (1 - arm - cl), rest = 1 - arm - cl - nk, s2 = 0.55 * ramp(1.3, 1.12, y); return firm(four([[`upperarm_${L}`, arm], [`clavicle_${L}`, cl], ['neck_01', nk], ['spine_03', rest * (1 - s2)], ['spine_02', rest * s2]])); };
  /** 그 자리의 섞인 뼈 움직임을 거꾸로 돌리는 행렬 */
  const back = (a: number, v: number): THREE.Matrix4 | null => { const w = on(a, v).find(([b]) => /upperarm/.test(b)); if (!w) return null; const e = T[w[0].endsWith('l') ? 'l' : 'r'].elements, m = new THREE.Matrix4(), I = [...m.elements]; m.fromArray(I.map((q, i) => e[i] * w[1] + q * (1 - w[1]))); return m.invert(); };
  const at = (a: number, v: number, off = 0): P3 => { const p = V(still(a, v, off)), m = back(a, v); return (m ? p.applyMatrix4(m) : p).toArray() as P3; };
  const out = (a: number, v: number): P3 => { const p = V(still(a, v)), n = V(still(a, v, 1)).sub(p), m = back(a, v); if (m) { m.setPosition(0, 0, 0); n.applyMatrix4(m); } return n.toArray() as P3; };
  return { at, on, still, out };
}
