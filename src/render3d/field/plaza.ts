/**
 * 외전 아레나의 거울 도시(솔리스 스퀘어): 큰길과 뒷골목을 낀 돌집들과, 멀리 가라앉은 도시.
 * 막힌 구역 하나를 필지로 쪼개 집을 저마다 다르게 짓고, 가까운 것끼리 한 덩이로 합쳐 그린다. 재질은 하나다: 벽·거울·등불 켜진 창을 점마다 적은 값으로 가른다.
 * 집의 높이는 북쪽 골목을 가리지 않는 만큼만 (roofCap). 뒷벽은 보이지 않으므로 그림자용 한 장만 둔다.
 */
import * as THREE from 'three';
import { solidOf } from '../../engine/fieldWorks';
import type { MissionDef } from '../../engine/types';
import { S, type Heightfield } from '../terrain3d';
import { fieldRng } from './shared';

/** 북쪽 골목에서 e(m) 만큼 물러난 집이 넘지 못하는 높이. 내려다보는 각도에서 골목을 3.6m 넘게 가리지 않는다 */
export const roofCap = (e: number): number => Math.min(6, 2.6 + Math.max(0, e) * 0.7);

type V3 = [number, number, number];
type RGB = THREE.Color;
const hex = (h: number): RGB => new THREE.Color(h);
/** 벽 빛깔: 바랜 상아·모래·장밋빛 흙·푸른 회벽 */
const WALLS = [0xdccaa8, 0xcaa870, 0xb98a70, 0xb2aca2, 0xd4b88c, 0xb89c7c, 0xe4d8c0, 0xa09c98].map(hex), TRIM = [0xe6dccb, 0xa89478, 0x9c9084].map(hex), CLOTH = [0x96604a, 0x6c6e78, 0xb0935c, 0xc4b496, 0x86705c].map(hex);
const PANE = hex(0x1b2438), WOOD = hex(0x4a3428), LEAF = hex(0x4c6e54), TILE = [0xa49a94, 0x9a928e, 0xb09c86].map(hex), PAVE = hex(0x9c8e80), JAR = hex(0x8c5038), MIRROR = hex(0x2c3444), GOLD = hex(0xc09a54), WHITE = hex(0xffffff);

/** 세모를 모으는 손. mt = (거울, 등불) */
export class Mason {
  pos: number[] = []; nor: number[] = []; col: number[] = []; mt: number[] = [];
  private n = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(private ox = 0, private oy = 0, private oz = 0) {}
  move(x: number, y: number, z: number): void { this.ox = x; this.oy = y; this.oz = z; }
  tri(p: [V3, V3, V3], c: RGB, k: [number, number, number] = [1, 1, 1], mirror = 0, glow = 0, tilt?: V3): void {
    this.a.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]); this.b.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]); this.n.crossVectors(this.a, this.b).normalize(); if (tilt) this.n.add(this.a.set(...tilt)).normalize();
    for (let i = 0; i < 3; i++) { this.pos.push(p[i][0] + this.ox, p[i][1] + this.oy, p[i][2] + this.oz); this.nor.push(this.n.x, this.n.y, this.n.z); this.col.push(c.r * k[i], c.g * k[i], c.b * k[i]); this.mt.push(mirror, glow); }
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, k: [number, number, number, number] = [1, 1, 1, 1], mirror = 0, glow = 0, tilt?: V3): void { this.tri([a, b, c], col, [k[0], k[1], k[2]], mirror, glow, tilt); this.tri([a, c, d], col, [k[0], k[2], k[3]], mirror, glow, tilt); }
  /** 네모 덩이 (밑면 없음) */
  slab(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: RGB, k = 1): void {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, [k * 0.8, k * 0.8, k, k]); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, [k * 0.7, k * 0.7, k * 0.9, k * 0.9]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, [k * 0.7, k * 0.7, k * 0.9, k * 0.9]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, [k * 1.08, k * 1.08, k * 1.08, k * 1.08]);
  }
  /** 벽 셋(남·동·서)과 뒷벽: 밑동은 흙먼지, 처마 밑은 그늘 */
  walls(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: RGB, fine = true): void {
    const H = y1 - y0, B = fine ? [[0, 0.6], [Math.min(0.8, H * 0.3), 0.98], [Math.max(H - 0.85, H * 0.55), 1], [H, 0.5]] : [[0, 0.7], [H, 0.85]];
    for (let i = 0; i + 1 < B.length; i++) { const [a, ka] = B[i], [b, kb] = B[i + 1], k: [number, number, number, number] = [ka, ka, kb, kb], ya = y0 + a, yb = y0 + b;
      this.quad([x0, ya, z1], [x1, ya, z1], [x1, yb, z1], [x0, yb, z1], c, k); this.quad([x1, ya, z1], [x1, ya, z0], [x1, yb, z0], [x1, yb, z1], c, k); this.quad([x0, ya, z0], [x0, ya, z1], [x0, yb, z1], [x0, yb, z0], c, k); }
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c);
  }
  /** 벽에 붙는 아치 (창·문). face: s 남 e 동 w 서. u 는 벽을 따라간 자리, o 는 벽에서 나온 만큼 */
  arch(face: 's' | 'e' | 'w', wall: number, u: number, y: number, w: number, h: number, o: number, c: RGB, k = 1, glow = 0): void {
    const P = (a: number, v: number): V3 => (face === 's' ? [u + a, v, wall + o] : face === 'e' ? [wall + o, v, u - a] : [wall - o, v, u + a]), t = y + h - w / 2, q = w / 2;
    this.quad(P(-q, y), P(q, y), P(q, t), P(-q, t), c, [k, k, k * 0.75, k * 0.75], 0, glow);
    const R: V3[] = [P(q, t), P(q * 0.72, t + q * 0.7), P(0, t + q), P(-q * 0.72, t + q * 0.7), P(-q, t)]; for (let i = 0; i < 4; i++) this.tri([P(0, t), R[i], R[i + 1]], c, [k * 0.75, k * 0.5, k * 0.5], 0, glow);
  }
  /** 물레 모양: 옆모습 [반지름, 높이]. faceted 면 조각마다 방향이 다르다 */
  turn(x: number, z: number, y: number, prof: number[][], seg: number, c: RGB, o: { mirror?: number; band?: number; jag?: () => number; half?: boolean } = {}): void {
    for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832; if (o.half && Math.sin((a + b) / 2) < -0.55) continue;
      const P = (t: number, v: number[]): V3 => [x + Math.cos(t) * v[0], y + v[1], z + Math.sin(t) * v[0]], k = o.band && i % 2 ? o.band : 1, g = o.jag, tilt: V3 | undefined = g ? [(g() - 0.5) * 0.3, (g() - 0.5) * 0.3, (g() - 0.5) * 0.3] : undefined;
      const A = P(b, prof[j]), B = P(a, prof[j]), C = P(a, prof[j + 1]), D = P(b, prof[j + 1]), s = prof[j + 1][0] < 0.02;
      if (s) this.tri([A, B, C], c, [k, k, k], o.mirror ?? 0, 0, tilt); else this.quad(A, B, C, D, c, [k, k, k, k], o.mirror ?? 0, 0, tilt);
    }
  }
  /** 북쪽이 들린 거울판: 조각 넷이 조금씩 다르게 기울어 노을과 하늘을 나누어 비춘다. lean 은 동서로 기운 정도 */
  mirror(x0: number, z0: number, x1: number, z1: number, y: number, rise: number, lean: number, r: () => number, fine = true): void {
    const Y = (x: number, z: number) => y + rise * (z1 - z) / (z1 - z0) + lean * (x - (x0 + x1) / 2), N = 1, M = fine ? 2 : 1, g = 0.025;
    this.quad([x0 - 0.1, Y(x0, z1) - 0.05, z1 + 0.1], [x1 + 0.1, Y(x1, z1) - 0.05, z1 + 0.1], [x1 + 0.1, Y(x1, z0) - 0.05, z0 - 0.1], [x0 - 0.1, Y(x0, z0) - 0.05, z0 - 0.1], GOLD, [0.7, 0.7, 0.8, 0.8]);
    this.quad([x0 - 0.1, y - 0.3, z1 + 0.1], [x1 + 0.1, y - 0.3, z1 + 0.1], [x1 + 0.1, Y(x1, z1) - 0.05, z1 + 0.1], [x0 - 0.1, Y(x0, z1) - 0.05, z1 + 0.1], TRIM[1], [0.4, 0.4, 0.7, 0.7]);
    for (const [x, s] of [[x0 - 0.1, -1], [x1 + 0.1, 1]]) { const a: V3 = [x, y - 0.3, z1 + 0.1], b: V3 = [x, y - 0.3, z0 - 0.1], c: V3 = [x, Y(x, z0) - 0.05, z0 - 0.1], d: V3 = [x, Y(x, z1) - 0.05, z1 + 0.1]; if (s > 0) this.quad(a, b, c, d, TRIM[1], [0.4, 0.4, 0.6, 0.6]); else this.quad(b, a, d, c, TRIM[1], [0.4, 0.4, 0.6, 0.6]); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = x0 + (x1 - x0) * i / N + g, b = x0 + (x1 - x0) * (i + 1) / N - g, c = z0 + (z1 - z0) * j / M + g, d = z0 + (z1 - z0) * (j + 1) / M - g; this.quad([a, Y(a, d), d], [b, Y(b, d), d], [b, Y(b, c), c], [a, Y(a, c), c], MIRROR, undefined, 1, 0, [(r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.2]); }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), byte = (l: number[]) => Uint8Array.from(l, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(Int8Array.from(this.nor, (v) => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(byte(this.col), 3, true)); g.setAttribute('mt', new THREE.BufferAttribute(byte(this.mt), 2, true)); return g;
  }
}

export interface Plot { x0: number; z0: number; x1: number; z1: number }
/** 막힌 구역을 집터로 쪼갠다: 한 변 9m 안팎, 사이에 좁은 틈이 나기도 한다 */
export function plotsOf(p: Plot, r: () => number, out: Plot[] = []): Plot[] {
  const w = p.x1 - p.x0, d = p.z1 - p.z0, big = 8.6;
  if (w <= big && d <= big) { out.push(p); return out; }
  const x = w / big > d / big, L = x ? w : d, n = L > big * 2 ? Math.round(L / 7.2) : 2, cut = (Math.max(1, Math.floor(n / 2)) / n + (r() - 0.5) * 0.14) * L, g = r() < 0.55 ? 0.12 : 0.5;
  if (x) { plotsOf({ ...p, x1: p.x0 + cut - g }, r, out); plotsOf({ ...p, x0: p.x0 + cut + g }, r, out); } else { plotsOf({ ...p, z1: p.z0 + cut - g }, r, out); plotsOf({ ...p, z0: p.z0 + cut + g }, r, out); }
  return out;
}

const pick = <T,>(l: T[], r: () => number): T => l[Math.floor(r() * l.length)];
/** 벽 하나에 창을 늘어놓는다. 넷에 하나쯤은 등불이 켜져 있다 */
function openings(m: Mason, p: Plot, y: number, H: number, r: () => number, trim: RGB, faces: Array<'s' | 'e' | 'w'>, door: boolean): void {
  if (H < 1.5) return; const h = Math.min(1.35, H - 0.95), w = 0.66;
  for (const f of faces) {
    const s = f === 's', a = s ? p.x0 : p.z0, b = s ? p.x1 : p.z1, wall = s ? p.z1 : f === 'e' ? p.x1 : p.x0, n = Math.floor((b - a - 0.7) / 1.75), at = s && door && n > 1 ? Math.floor(r() * n) : -1;
    for (let i = 0; i < n; i++) {
      const u = (a + b) / 2 + (i - (n - 1) / 2) * 1.75, lit = r() < 0.26;
      if (i === at) { const H2 = Math.min(1.95, H - 0.35); m.arch(f, wall, u, y, 1.34, H2 + 0.18, 0.03, trim); m.arch(f, wall, u, y, 0.98, H2, 0.06, WOOD, 1.1); m.slab(u - 0.8, wall, u + 0.8, wall + 0.42, y - 0.4, y + 0.14, PAVE, 1.1); continue; }
      if (r() < 0.14) continue; const v = y + (H - h) * 0.55 - 0.1;
      m.arch(f, wall, u, v - 0.12, w + 0.34, h + 0.3, 0.03, trim, 0.95); m.arch(f, wall, u, v, w, h, 0.06, lit ? hex(0x6a4420) : PANE, 1, lit ? 0.55 + r() * 0.45 : 0);
      if (s) m.slab(u - 0.56, wall, u + 0.56, wall + 0.2, v - 0.24, v - 0.1, trim); else { const x = f === 'e' ? wall : wall - 0.2; m.slab(x, u - 0.56, x + 0.2, u + 0.56, v - 0.24, v - 0.1, trim); }
    }
  }
}
/** 처마 띠와 옥상 난간 */
function cornice(m: Mason, p: Plot, y: number, trim: RGB, rail: number, fine: boolean): void {
  m.slab(p.x0 - 0.22, p.z0 - 0.1, p.x1 + 0.22, p.z1 + 0.22, y, y + 0.2, trim); if (!rail) return; const t = 0.26, a = y + 0.2, b = a + rail;
  m.slab(p.x0, p.z1 - t, p.x1, p.z1, a, b, trim, 0.94); m.slab(p.x0, p.z0, p.x1, p.z0 + t, a, b, trim, 0.94); m.slab(p.x0, p.z0 + t, p.x0 + t, p.z1 - t, a, b, trim, 0.94); m.slab(p.x1 - t, p.z0 + t, p.x1, p.z1 - t, a, b, trim, 0.94);
  if (fine) for (const x of [p.x0, p.x1 - 0.42]) for (const z of [p.z0, p.z1 - 0.42]) m.slab(x - 0.04, z - 0.04, x + 0.46, z + 0.46, a, b + 0.22, trim, 1.05);
}
function dome(m: Mason, x: number, z: number, y: number, R: number, k: number, r: () => number, trim: RGB, fine: boolean): void {
  const seg = fine ? 16 : 8, n = fine ? 5 : 3, kind = r(), glass = kind < 0.42, c = glass ? MIRROR : kind < 0.72 ? hex(0x7e9a9c) : hex(0xded0b4);
  m.turn(x, z, y, [[R * 1.1, 0], [R * 1.1, 0.28], [R * 1.02, 0.32]], seg, trim); const prof: number[][] = [[R, 0.3]]; for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; prof.push([i === n ? 0 : R * Math.cos(a), 0.3 + R * k * Math.sin(a) * (1 + 0.1 * (i / n) ** 4)]); }
  m.turn(x, z, y, prof, seg, c, { mirror: glass ? 1 : 0, band: glass ? 0 : 0.84, jag: glass ? r : undefined }); if (fine) m.turn(x, z, y + 0.3 + R * k * 1.06, [[0.13, 0], [0.16, 0.16], [0.05, 0.26], [0, 0.72]], 6, GOLD);
}
/** 옥상 마당: 천막 한 장, 깔개, 화분과 항아리. 천은 숨는 자리의 줄무늬 차양과 헷갈리지 않게 무늬가 없다 */
function yard(m: Mason, p: Plot, y: number, r: () => number): void {
  const w = p.x1 - p.x0, d = p.z1 - p.z0, side = r() < 0.5, c = pick(CLOTH, r), a = side ? p.x0 + 0.5 : p.x1 - 0.5 - w * 0.45, b = a + w * 0.45, e = p.z0 + 0.5, f = p.z0 + d * 0.58, H = 1.25;
  for (const [x, z] of [[a, f], [b, f], [a, e], [b, e]]) m.slab(x - 0.05, z - 0.05, x + 0.05, z + 0.05, y, y + H, WOOD);
  const M = (e + f) / 2, k: [number, number, number, number] = [1, 1, 0.82, 0.82]; m.quad([a - 0.1, y + H, f + 0.15], [b + 0.1, y + H, f + 0.15], [b, y + H - 0.16, M], [a, y + H - 0.16, M], c, k); m.quad([a, y + H - 0.16, M], [b, y + H - 0.16, M], [b + 0.1, y + H + 0.12, e], [a - 0.1, y + H + 0.12, e], c, [0.82, 0.82, 1.05, 1.05]); m.quad([a - 0.1, y + H - 0.24, f + 0.16], [b + 0.1, y + H - 0.24, f + 0.16], [b + 0.1, y + H, f + 0.15], [a - 0.1, y + H, f + 0.15], c, [0.6, 0.6, 0.8, 0.8]);
  const q = side ? p.x1 - w * 0.42 : p.x0 + 0.6; m.quad([q, y + 0.03, p.z1 - 0.7], [q + w * 0.3, y + 0.03, p.z1 - 0.7], [q + w * 0.3, y + 0.03, p.z1 - d * 0.5], [q, y + 0.03, p.z1 - d * 0.5], pick(CLOTH, r), [0.9, 0.9, 0.9, 0.9]);
  for (let i = 0; i < 3; i++) { const x = side ? p.x1 - 0.7 : p.x0 + 0.7, z = p.z0 + 0.8 + i * (d - 1.6) / 2.4; if (r() < 0.6) { m.slab(x - 0.28, z - 0.28, x + 0.28, z + 0.28, y, y + 0.36, JAR, 0.9); m.turn(x, z, y + 0.3, [[0.3, 0], [0.42, 0.3], [0.22, 0.66], [0, 0.8]], 6, LEAF, { band: 0.72 }); } else m.turn(x, z, y, [[0.18, 0], [0.32, 0.25], [0.2, 0.55], [0.24, 0.64], [0, 0.64]], 7, JAR); }
}
/** 거울 지붕: 남쪽을 보는 거울판이 톱니처럼 줄지어 선다 */
function mirrors(m: Mason, p: Plot, y: number, r: () => number, fine: boolean): void {
  const w = p.x1 - p.x0 - 0.9, d = p.z1 - p.z0 - 0.9, nx = fine ? Math.max(1, Math.round(w / 3.6)) : 1, nz = fine ? Math.max(1, Math.round(d / 3.4)) : 1, lean = pick([-0.22, 0, 0.18], r) * Math.min(1, 2.4 * nx / w);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (fine && nx * nz > 3 && r() < 0.1) continue; const a = p.x0 + 0.45 + w * i / nx, c = p.z0 + 0.45 + d * j / nz; m.mirror(a + 0.14, c + 0.16, a + w / nx - 0.14, c + d / nz - 0.16, y + 0.32 + Math.abs(lean) * w / nx / 2, Math.min(0.9, d / nz * 0.3), lean, r, fine); }
}
/** 네모 뿔 거울 지붕: 네 면이 저마다 다른 하늘을 비춘다 */
function pyramid(m: Mason, p: Plot, y: number, H: number, r: () => number): void {
  const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2, a = p.x0 + 0.35, b = p.x1 - 0.35, c = p.z0 + 0.35, d = p.z1 - 0.35, q = 0.3, T = (k: number, l: number, u: number): V3 => [x + (k - x) * (1 - u * (1 - q)), y + H * u, z + (l - z) * (1 - u * (1 - q))], C: Array<[number, number]> = [[a, d], [b, d], [b, c], [a, c]];
  for (let i = 0; i < 4; i++) { const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4]; if (i === 2) { m.quad(T(ax, az, 0), T(bx, bz, 0), T(bx, bz, 1), T(ax, az, 1), MIRROR, undefined, 1); continue; } for (const [u, v] of [[0, 0.48], [0.52, 1]]) m.quad(T(ax, az, u), T(bx, bz, u), T(bx, bz, v), T(ax, az, v), MIRROR, undefined, 1, 0, [(r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12]); m.quad(T(ax, az, 0.47), T(bx, bz, 0.47), T(bx, bz, 0.53), T(ax, az, 0.53), GOLD, [0.8, 0.8, 0.8, 0.8]); }
  const [A, B, D, E] = C.map(([k, l]) => T(k, l, 1)); m.quad(A, B, D, E, GOLD); const s = 0.32; m.slab(x - s, z - s, x + s, z + s, y + H, y + H + 0.3, TRIM[0]);
}
/** 무너진 집: 들쭉날쭉한 벽과 돌무더기, 떨어진 거울판 */
function ruin(m: Mason, p: Plot, y: number, H: number, r: () => number, c: RGB): void {
  const run = (x: boolean, w: number) => { const a = x ? p.x0 : p.z0, b = x ? p.x1 : p.z1, n = Math.round((b - a) / 0.85); for (let i = 0; i < n; i++) { const h = Math.max(0.35, H * (0.95 - Math.abs(i / n - (w === p.z1 || w === p.x1 ? 0.1 : 0.85)) * 0.8) * (0.7 + r() * 0.4)), u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n; if (x) m.slab(u, w - 0.25, v, w + 0.25, y, y + h, c, 0.8 + r() * 0.2); else m.slab(w - 0.25, u, w + 0.25, v, y, y + h, c, 0.8 + r() * 0.2); } };
  run(true, p.z0 + 0.25); run(false, p.x0 + 0.25); run(false, p.x1 - 0.25); run(true, p.z1 - 0.25);
  for (let i = 0; i < 14; i++) { const s = 0.25 + r() * 0.45, x = p.x0 + 0.9 + r() * (p.x1 - p.x0 - 1.8), z = p.z0 + 0.9 + r() * (p.z1 - p.z0 - 1.8); m.slab(x - s, z - s * 0.7, x + s, z + s * 0.7, y, y + s * (0.6 + r() * 0.9), i % 3 ? c : TRIM[1], 0.7 + r() * 0.3); }
  m.mirror((p.x0 + p.x1) / 2 - 1.1, (p.z0 + p.z1) / 2 - 0.9, (p.x0 + p.x1) / 2 + 1, (p.z0 + p.z1) / 2 + 0.8, y + 0.7, 0.5, 0.3, r);
}

/** 집 한 채. cap: 넘지 못하는 높이 (거울판·둥근 지붕까지 모두) */
export function house(m: Mason, p: Plot, y: number, cap: number, r: () => number, front: boolean, fine = true): void {
  const c = pick(WALLS, r).clone().multiplyScalar(0.9 + r() * 0.16), trim = pick(TRIM, r), w = p.x1 - p.x0, d = p.z1 - p.z0, k = r(), faces: Array<'s' | 'e' | 'w'> = ['s', 'e', 'w'], R = Math.min(w, d) * 0.36;
  if (fine && k < 0.09) { ruin(m, p, y, Math.min(3, cap - 0.4), r, c); return; }
  const flat = y + 0.05;
  const body = (q: Plot, a: number, H: number, door: boolean, tint = c) => { m.walls(q.x0, q.z0, q.x1, q.z1, a, a + H, tint, fine); if (fine) openings(m, q, a, H, r, trim, faces, door); else if (r() < 0.8) for (let i = 0, n = Math.floor((q.x1 - q.x0) / 2.1); i < n; i++) if (r() < 0.7) { const lit = r() < 0.2, u = q.x0 + (q.x1 - q.x0) * (i + 0.5) / n, v = a + H * 0.42; m.quad([u - 0.36, v, q.z1 + 0.05], [u + 0.36, v, q.z1 + 0.05], [u + 0.36, v + 1.1, q.z1 + 0.05], [u - 0.36, v + 1.1, q.z1 + 0.05], lit ? hex(0x6a4420) : PANE, undefined, 0, lit ? 0.8 : 0); } };
  if (k < 0.4) { // 거울 지붕
    const H = Math.min(cap - 1.5, 2 + r() * 1.6); body(p, flat, H, front); cornice(m, p, flat + H, trim, 0.22, false); if (r() < 0.45) pyramid(m, p, flat + H + 0.2, 0.95, r); else mirrors(m, p, flat + H + 0.2, r, fine);
  } else if (k < 0.66 && cap - R * 0.8 - 1 > 1.7) { // 둥근 지붕
    const H = Math.min(cap - R * 0.8 - 1, 2 + r() * 1.4); body(p, flat, H, front); cornice(m, p, flat + H, trim, 0.3, fine); const T = pick(TILE, r); m.quad([p.x0, flat + H + 0.23, p.z1], [p.x1, flat + H + 0.23, p.z1], [p.x1, flat + H + 0.23, p.z0], [p.x0, flat + H + 0.23, p.z0], T);
    dome(m, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, flat + H + 0.2, R, 0.8, r, trim, fine); if (fine && w > d * 1.25) for (const s of [-1, 1]) dome(m, (p.x0 + p.x1) / 2 + s * (w / 2 - 0.85), p.z1 - 0.85, flat + H + 0.2, 0.5, 0.8, r, trim, false);
  } else if (k < 0.82 || cap < 3.9) { // 옥상 마당
    const H = Math.min(cap - 1.75, 1.9 + r() * 1.7); body(p, flat, H, front); cornice(m, p, flat + H, trim, 0.42, fine); const T = pick(TILE, r), a = flat + H + 0.23; m.quad([p.x0, a, p.z1], [p.x1, a, p.z1], [p.x1, a, p.z0], [p.x0, a, p.z0], T, [1, 1, 0.8, 0.8]); if (fine) yard(m, p, a, r); else m.slab(p.x0 + 0.6, p.z0 + 0.5, p.x0 + w * 0.45, p.z0 + d * 0.5, a, a + 1.1, c, 0.95);
  } else { // 층진 집: 아래층 테라스 위에 물러난 위층
    const H = Math.min((cap - 0.9) * 0.55, 2.2 + r() * 0.5), left = r() < 0.5, q: Plot = { x0: left ? p.x0 + 0.1 : p.x0 + w * 0.36, x1: left ? p.x1 - w * 0.36 : p.x1 - 0.1, z0: p.z0 + 0.1, z1: p.z1 - d * 0.32 }, h = Math.min(cap - H - 1.7, 1.8 + r() * 1.4), a = flat + H + 0.23;
    body(p, flat, H, front); cornice(m, p, flat + H, trim, 0.4, fine); m.quad([p.x0, a, p.z1], [p.x1, a, p.z1], [p.x1, a, p.z0], [p.x0, a, p.z0], pick(TILE, r)); body(q, a, h, false, r() < 0.5 ? pick(WALLS, r) : c); cornice(m, q, a + h, trim, 0.2, false); mirrors(m, q, a + h + 0.16, r, false);
    if (fine) { const x = left ? p.x1 - 0.8 : p.x0 + 0.8; m.slab(x - 0.35, p.z1 - 1.6, x + 0.35, p.z1 - 0.6, a, a + 0.4, JAR, 0.9); for (let i = 0; i < 3; i++) m.turn(x, p.z1 - 1.45 + i * 0.36, a + 0.34, [[0.24, 0], [0.32, 0.22], [0, 0.55]], 5, LEAF, { band: 0.72 }); }
  }
}
/** 먼 곳의 가는 탑: 거울 접시를 이고 있다 */
function spire(m: Mason, x: number, z: number, y: number, H: number, r: () => number): void {
  const c = pick(WALLS, r), w = 1.15; m.walls(x - w, z - w, x + w, z + w, y, y + H, c, false); m.slab(x - w - 0.3, z - w - 0.3, x + w + 0.3, z + w + 0.3, y + H, y + H + 0.35, TRIM[0]); m.quad([x - 0.3, y + H * 0.72, z + w + 0.05], [x + 0.3, y + H * 0.72, z + w + 0.05], [x + 0.3, y + H * 0.72 + 1.4, z + w + 0.05], [x - 0.3, y + H * 0.72 + 1.4, z + w + 0.05], hex(0x6a4420), undefined, 0, 1); dome(m, x, z, y + H + 0.3, 1.1, 1.25, r, TRIM[0], false);
}

/** 벽의 얼룩과 돌 이음매, 거울에 비친 노을과 하늘, 등불, 멀어질수록 푸르게 가라앉는 공기. 모두 한 재질이 한다 */
function stoneMat(w: number, d: number, sun: [number, number, number], day: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: WHITE, vertexColors: true, roughness: 0.9, metalness: 0 }), l = Math.hypot(sun[0], sun[2]);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.day = day;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mt; varying vec2 vMt; varying vec3 vW; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt = mt; vW = position; vWn = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vMt; varying vec3 vW; varying vec3 vWn; uniform float day;
        float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float up = abs(vWn.y), plain = (1.0 - vMt.x) * step(vMt.y, 0.01); vec2 q = up > 0.5 ? vW.xz : vec2(abs(vWn.x) > 0.5 ? vW.z + 37.0 : vW.x, vW.y);
        float spot = n2(q * 0.8 + 11.0), grain = n2(q * 3.7), run = n2(vec2(q.x * 2.3, q.y * 0.22 + 5.0));
        float k = 0.8 + 0.26 * spot + 0.16 * grain; k *= up > 0.5 ? 1.0 : 1.0 - 0.34 * smoothstep(0.52, 0.9, run);
        float bare = up > 0.5 ? 0.0 : smoothstep(0.62, 0.68, n2(q * vec2(0.42, 0.75) + 3.0)), row = floor(q.y / 0.42), line = max(smoothstep(0.42, 0.5, abs(fract(q.y / 0.42) - 0.5)), smoothstep(0.45, 0.5, abs(fract(q.x / 0.9 + row * 0.5) - 0.5)));
        diffuseColor.rgb *= mix(1.0, k * (1.0 - 0.3 * line * max(bare, 0.25) * step(up, 0.5)), plain); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.6, 0.52), bare * plain * 0.8); // 회칠이 떨어져 벽돌이 드러난 곳`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.3, vMt.x);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.5, 0.17) * vMt.y * (0.55 + 0.9 * day);
        if (vMt.x > 0.5) { vec3 ray = reflect(normalize(vW - cameraPosition), normalize(vWn)); float drift = n2(vW.xz * 0.085 + ray.xz * 1.5), west = smoothstep(0.32, 0.72, 0.5 + dot(ray.xz, vec2(${(sun[0] / l).toFixed(3)}, ${(sun[2] / l).toFixed(3)})) * 0.55 + (drift - 0.5) * 0.9 - ray.y * 0.12);
          vec3 sky = mix(vec3(0.27, 0.29, 0.34), vec3(0.12, 0.15, 0.21), smoothstep(0.3, 0.95, ray.y)) * (0.8 + 0.5 * n2(vW.xz * 0.35 + ray.xz * 4.0)); sky = mix(sky, mix(vec3(0.5, 0.24, 0.2), vec3(0.94, 0.47, 0.2), west), west); // 서쪽 노을과 머리 위 하늘
          totalEmissiveRadiance += sky * (0.5 + 0.5 * day) * (0.8 + 0.4 * n2(vW.xz * 0.5)); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        vec2 far = max(max(-vW.xz, vW.xz - vec2(${w.toFixed(1)}, ${d.toFixed(1)})), 0.0); float air = smoothstep(2.0, 62.0, max(far.x, far.y)); // 전장 밖 도시는 멀수록 푸른 공기에 잠긴다
        gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(0.8, 0.92, 1.25), air * 0.7), vec3(0.05, 0.066, 0.135), air * 0.72);`);
  };
  m.customProgramCacheKey = () => 'plaza'; return m;
}

/** 난간이 설 자리 (장면 길이). 막힌 구역이 가장자리까지 메운 곳과 옛 별문 앞은 비운다. shut: 막힌 구역이 북쪽(n)·남쪽(s) 끝에 닿는 너비 */
export function edgeRails(w: number, d: number, gate: number, shut: ReadonlyArray<{ a: number; b: number; n: boolean; s: boolean }>): Plot[] {
  const out: Plot[] = [], T = 0.42, IN = 1.6, piece = 4.6; // 몸은 가장자리에서 3~4m 안에서 멈춘다
  const run = (a: number, b: number, at: (p: number, q: number) => Plot) => { const n = Math.max(1, Math.round((b - a) / piece)); for (let i = 0; i < n; i++) out.push(at(a + (b - a) * i / n, a + (b - a) * (i + 1) / n)); };
  for (const north of [true, false]) {
    const z = north ? IN : d - IN, full = shut.filter((q) => (north ? q.n : q.s)).map((q) => [q.a, q.b]); if (north) full.push([gate - 9, gate + 9]);
    let x = IN; for (const [a, b] of [...full.sort((p, q) => p[0] - q[0]), [w - IN, w]]) { if (a - x > 0.5) run(x, a, (p, q) => ({ x0: p, x1: q, z0: z - T / 2, z1: z + T / 2 })); x = Math.max(x, b); }
  }
  for (const x of [IN, w - IN]) run(IN, d - IN, (p, q) => ({ x0: x - T / 2, x1: x + T / 2, z0: p, z1: q }));
  return out;
}

export class Plaza {
  readonly group = new THREE.Group();
  private readonly day = { value: 0 };

  constructor(mission: MissionDef, hf: Heightfield, lean: boolean, sun: [number, number, number] = [-130, 60, 58]) {
    const r = fieldRng((mission.map.terrain.contourSeed % 997) + 71), w = hf.w, d = hf.d, mat = stoneMat(w, d, sun, this.day), wide = 65, cols = Math.ceil((w + 80) / wide);
    /** 가까운 것끼리 한 덩이: [안, 북쪽 밖, 남쪽 밖] × 가로 토막 */
    const lumps = Array.from({ length: cols * 3 }, () => new Mason()), of = (x: number, row: number) => lumps[row * cols + Math.max(0, Math.min(cols - 1, Math.floor((x + 40) / wide)))];
    for (const poly of solidOf(mission)) {
      const xs = poly.map((v) => v.x * S), zs = poly.map((v) => v.y * S), L: Plot = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, m = of((L.x0 + L.x1) / 2, 0);
      let y = -9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) y = Math.max(y, hf.at(L.x0 + (L.x1 - L.x0) * i / 6, L.z0 + (L.z1 - L.z0) * j / 6)); y += 0.22; m.move(0, 0, 0);
      m.slab(L.x0, L.z0, L.x1, L.z1, y - 1.9, y, PAVE, 0.82); m.slab(L.x0 + 0.25, L.z0 + 0.25, L.x1 - 0.25, L.z1 - 0.25, y, y + 0.12, PAVE, 0.95); // 석단: 막힌 자리와 꼭 같은 크기
      const back = L.z0 <= 0.5; // 뒤가 전장 밖이면 가릴 골목이 없다
      for (const p of plotsOf({ x0: L.x0 + 0.55, z0: L.z0 + 0.55, x1: L.x1 - 0.55, z1: L.z1 - 0.55 }, r)) house(m, p, y + 0.1, back ? 5.4 + r() * 1.6 : roofCap(p.z0 - L.z0), r, p.z1 > L.z1 - 1, !lean);
    }
    const step = 9.4, gate = mission.map.width * S / 2;
    for (let gx = -34; gx < w + 36; gx += step) for (let gz = -76; gz < d + 32; gz += step) {
      const x = gx + (r() - 0.5) * 1.6, z = gz + (r() - 0.5) * 1.6, out = Math.max(-x, x - w, -z, z - d), south = z > d - 6, a = 3.1 + r() * 1.2, b = 3 + r() * 1.1;
      if (out < (z > d ? 7.6 : 5) || r() < 0.07 || (z < 0 && z > -13 && Math.abs(x - gate) < 9)) continue;
      const m = of(x, z < 0 ? 1 : south ? 2 : 0), y = hf.at(x, z) - 0.3; m.move(x, 0, z);
      if (!south && out > 16 && r() < 0.07) spire(m, 0, 0, y, 9 + r() * 7, r); else house(m, { x0: -a, x1: a, z0: -b, z1: b }, y, z > d ? 3.9 : 4.4 + r() * (2 + Math.min(4, out * 0.08)), r, false, !lean && z > d && z < d + 22);
    }
    // 전장 가장자리의 낮은 돌난간: 막힌 구역과 바깥 집들 사이의 골목은 전장 밖이라 걸을 수 없는데 트여 보였다. 몸이 멈추는 줄 바로 바깥에 세워 막힌 것을 보인다
    const shut = solidOf(mission).map((poly) => ({ a: Math.min(...poly.map((v) => v.x)) * S, b: Math.max(...poly.map((v) => v.x)) * S, n: Math.min(...poly.map((v) => v.y)) <= 0, s: Math.max(...poly.map((v) => v.y)) >= mission.map.height }));
    for (const e of edgeRails(w, d, gate, shut)) this.rail(of((e.x0 + e.x1) / 2, 0), e, hf);
    lumps.forEach((m, i) => { if (!m.pos.length) return; const o = new THREE.Mesh(m.geometry(), mat); o.castShadow = i < cols; o.receiveShadow = true; this.group.add(o); });
  }

  /** 난간 한 토막: 낮은 벽에 갓돌을 얹고 양 끝에 기둥을 세운다 */
  private rail(m: Mason, e: Plot, hf: Heightfield): void {
    const y = hf.at((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2) - 0.2, wide = e.x1 - e.x0 > e.z1 - e.z0, c = WALLS[1], t = 0.22; m.move(0, 0, 0);
    m.slab(e.x0, e.z0, e.x1, e.z1, y, y + 0.72, c, 0.92); m.slab(wide ? e.x0 : e.x0 - 0.1, wide ? e.z0 - 0.1 : e.z0, wide ? e.x1 : e.x1 + 0.1, wide ? e.z1 + 0.1 : e.z1, y + 0.72, y + 0.88, TRIM[0]);
    const x = wide ? e.x0 : (e.x0 + e.x1) / 2, z = wide ? (e.z0 + e.z1) / 2 : e.z0; m.slab(x - 0.22 - t, z - 0.22 - t, x + 0.22 + t, z + 0.22 + t, y, y + 1.12, TRIM[0], 0.96);
  }

  /** k: 0.42(어스름) ~ 1(거울탑을 켰을 때) */
  update(_time: number, k: number): void { this.day.value = k; }
}
