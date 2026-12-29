/**
 * 세 벌판의 장식이 설 자리 (그림과 떼어 시험할 수 있게 셈만 한다).
 * 규칙: 몸이 막혀 보이는 것(나무·바위)은 막힌 바위섬 안이나 싸움터 바깥에만 선다.
 * 볕과 나비는 길·풀숲·건물·괴수 자리를 비켜 든다.
 */
import { inPolygon, solidOf } from '../engine/fieldWorks';
import type { Vec2 } from '../engine/types';
import { ARENA_MISSION, BUSHES, CAMPS, CORE_POS, HAVEN_POS, MAP_H, MAP_W, RUIN_GATE, TOWER_POS, laneY, roadOf } from './map';

type Rnd = () => number;
/** 바위섬 하나. i: 왼쪽 절반에서의 차례 (거울 자리의 섬도 같은 번호라 양쪽의 모습이 같다) */
export interface Isle { i: number; x: number; y: number; x0: number; x1: number; y0: number; y1: number; poly: Vec2[]; gate: boolean }
export function isles(): Isle[] {
  const all = solidOf(ARENA_MISSION), half = all.length / 2;
  return all.map((poly, n) => {
    const xs = poly.map((v) => v.x), ys = poly.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { i: n % half, x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, x1, y0, y1, poly, gate: x1 > MAP_W / 2 - 1 && x0 < MAP_W / 2 + 1 };
  }).filter((e, n) => !(e.gate && n >= half)); // 별문은 두 쪽이 겹치므로 한 번만
}
/** 별문 둘레인가 (북쪽 끝에 문이 선 전장) */
const byGate = (x: number, y: number): boolean => y < 120 && RUIN_GATE.y < 60 && Math.abs(x - RUIN_GATE.x) < 240;

/** 싸움터 바깥 둘레. 북쪽이 촘촘하고, 남쪽은 화면을 가리지 않게 멀리 선다. clump: 뭉쳐 서는 정도 */
export function rimSpots(r: Rnd, n: number, clump = 0): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0, tries = 0; out.length < n && tries < n * 8; i++, tries++) {
    const side = [0, 0, 0, 1, 2, 3, 0, 1][i % 8], t = r(), off = r() * r();
    const p = side === 0 ? { x: t * (MAP_W + 500) - 250, y: 22 - off * 420 } : side === 1 ? { x: t * (MAP_W + 500) - 250, y: MAP_H + 95 + off * 260 } : { x: side === 2 ? -30 - off * 330 : MAP_W + 30 + off * 330, y: t * (MAP_H + 300) - 150 };
    if (clump && Math.sin(p.x * 0.011 + 1.7) + Math.sin(p.x * 0.027 + p.y * 0.01) + Math.sin(p.y * 0.013 + 2) < clump - 0.6 && r() < 0.8) continue;
    if (!byGate(p.x, p.y)) out.push(p);
  }
  return out;
}
/** 남쪽 둘레에 서는 것의 크기: 화면에서 위(북쪽)로 솟아 싸움터를 가리지 않을 만큼만 (tall: 크기 1일 때의 키, m) */
export const fit = (p: Vec2, s: number, tall = 5.6): number => (p.y > MAP_H ? Math.min(s, (p.y - MAP_H) / (14 * tall)) : s);
/** 풀숲 앞의 언덕(outland.ts 의 shyHill)이 솟은 높이 (m). 그 위에 선 것은 이만큼 더 북쪽을 가린다 */
export const SHY_HILL = 2.6;
/** 바로 뒤(북쪽)에 풀숲이 있으면 가리지 않을 크기까지 줄인다: 숨는 자리는 한눈에 보여야 한다. 너무 작아지면 부르는 쪽이 덤불로 바꾼다 */
export function peek(p: Vec2, s: number, tall = 5.6): number {
  for (const b of BUSHES) if (Math.abs(p.x - b.x) < b.rx + 55 && b.y < p.y && p.y - b.y < 200) s = Math.min(s, Math.max(0, p.y - 14 * SHY_HILL - b.y - b.ry * 0.4) / (14 * tall));
  return s;
}
/** 이 자리에서 길·풀숲·건물·괴수·바위까지 넉넉히 떨어져 있는가 */
export function clear(p: Vec2, pad: number): boolean {
  if (p.x < 60 || p.y < 60 || p.x > MAP_W - 60 || p.y > MAP_H - 60) return false;
  if (Math.abs(p.y - laneY(roadOf(p), p.x)) < 95 + pad) return false;
  if (BUSHES.some((b) => ((p.x - b.x) / (b.rx + 40 + pad)) ** 2 + ((p.y - b.y) / (b.ry + 40 + pad)) ** 2 < 1)) return false;
  const near = (q: Vec2, d: number) => Math.hypot(p.x - q.x, p.y - q.y) < d + pad;
  if ([...TOWER_POS.player, ...TOWER_POS.enemy].some((t) => near(t, 60)) || CAMPS.some((c) => near(c.pos, 90)) || near(CORE_POS.player, 170) || near(CORE_POS.enemy, 170) || near(HAVEN_POS.player, 210) || near(HAVEN_POS.enemy, 210)) return false;
  return !isles().some((e) => inPolygon(p, e.poly) || (p.x > e.x0 - 25 - pad && p.x < e.x1 + 25 + pad && p.y > e.y0 - 25 - pad && p.y < e.y1 + 25 + pad));
}
export function clearSpots(r: Rnd, n: number, pad: number): Vec2[] {
  const out: Vec2[] = []; for (let i = 0; out.length < n && i < n * 40; i++) { const p = { x: r() * MAP_W, y: r() * MAP_H }; if (clear(p, pad * 0.3)) out.push(p); } return out;
}
export interface Plot extends Vec2 { s: number; bush?: boolean }
/** 숲: 바위섬 위와 둘레의 나무와 낮은 덤불. 다니는 들에는 숨는 풀숲과 헷갈리지 않게 아무것도 심지 않는다 */
export function groveSpots(r: Rnd, lite: boolean): Plot[] {
  const out: Plot[] = [];
  for (const e of isles()) {
    if (e.gate) continue;
    for (let x = e.x0 + 45; x < e.x1 - 30; x += 62) { const p = { x: x + (r() - 0.5) * 24, y: e.y + (r() - 0.5) * 34 }; const s = peek(p, 1.5 + r() * 0.8); if (s >= 1.3) out.push({ ...p, s }); else out.push({ x: p.x, y: p.y + 14, s: 1 + r() * 0.4, bush: true }); }
    for (let k = 0; k < 7; k++) { const a = r() * 6.283, q = 0.55 + r() * 0.25; const p = { x: e.x + Math.cos(a) * (e.x1 - e.x0) / 2 * q, y: e.y + Math.sin(a) * (e.y1 - e.y0) / 2 * q }, s = 1.1 + r() * 0.8; if (peek(p, s, 1.4) < s) p.y = Math.max(p.y, 2 * e.y - p.y); out.push({ ...p, s, bush: true }); }
  }
  for (const p of rimSpots(r, lite ? 90 : 330)) out.push({ ...p, s: fit(p, 1.25 + r() * 1.05) });
  for (const p of rimSpots(r, lite ? 30 : 130)) out.push({ ...p, s: 1.3 + r() * 1.2, bush: true });
  return out;
}
/** 볕이 드는 자리: 바위섬 기슭의 틈과 숲 가장자리. 길 한가운데와 풀숲에는 내리지 않는다 */
export function beamSpots(r: Rnd): Plot[] {
  const out: Plot[] = [];
  for (const e of isles()) for (const s of e.gate ? [-1, 1] : [r() < 0.5 ? -1 : 1]) { const p = { x: e.x + s * ((e.x1 - e.x0) / 2 + 45 + r() * 30), y: e.y + (r() - 0.5) * 60 }; out.push({ ...p, s: 0.85 + r() * 0.4 }); }
  for (const p of clearSpots(r, 6, 60)) out.push({ ...p, s: 0.8 + r() * 0.5 });
  for (let i = 0; i < 9; i++) out.push({ x: (i + 0.2 + r() * 0.6) / 9 * MAP_W, y: 45 + r() * 50, s: 0.9 + r() * 0.5 });
  return out.filter((p) => Math.abs(p.y - laneY(roadOf(p), p.x)) > 70 && !BUSHES.some((b) => ((p.x - b.x) / b.rx) ** 2 + ((p.y - b.y) / b.ry) ** 2 < 1.2));
}
