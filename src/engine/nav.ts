/**
 * 길찾기 (3.3.0): 지상 유닛이 바위(통행 불가 지형)를 돌아가는 길을 스스로 찾는다.
 *
 * 맵을 NAV_CELL 크기의 칸으로 나누고, 바위 안이거나 바위 가장자리에서 NAV_MARGIN 안인 칸을 막힌 칸으로 둔다.
 *  - 목표가 곧장 보이면(가는 선 위에 막힌 칸이 없으면) 그냥 간다.
 *  - 가려 있으면 A* 로 칸 경로를 찾고, 서로 보이는 점은 건너뛰어(줄 당기기) 꺾이는 점만 남긴다.
 * 지도(미션)마다 한 번만 만들어 둔다. 게임 상태가 아니라 지도에서만 나오므로 저장·복원·결정론과 무관하다.
 */
import type { MissionDef, Vec2 } from './types';

export const NAV_CELL = 32;
/** 바위에서 이만큼 떨어진 곳까지 막힌 것으로 본다 (유닛 몸집 여유) */
export const NAV_MARGIN = 18;

export interface Nav {
  cols: number;
  rows: number;
  /** 1 = 막힘 */
  blocked: Uint8Array;
  /** (5.12) 무너진 구멍을 더한 길판이면 그 구멍들의 표지. 길을 이 표지와 함께 기억해, 구멍이 열리고 닫힐 때 다시 찾는다 */
  key?: string;
}

const cache = new WeakMap<MissionDef, Nav | null>();

export function navOf(m: MissionDef): Nav | null {
  let n = cache.get(m);
  if (n === undefined) { n = build(m); cache.set(m, n); }
  return n;
}

function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function distToPolygon(p: Vec2, poly: Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    const vx = b.x - a.x, vy = b.y - a.y;
    const l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
    best = Math.min(best, Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t)));
  }
  return best;
}

function build(m: MissionDef): Nav | null {
  const polys = m.map.terrain?.blockers ?? [];
  if (!polys.length) return null;
  const cols = Math.ceil(m.map.width / NAV_CELL), rows = Math.ceil(m.map.height / NAV_CELL);
  const blocked = new Uint8Array(cols * rows);
  const boxes = polys.map((poly) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    return { x0: x0 - NAV_MARGIN, y0: y0 - NAV_MARGIN, x1: x1 + NAV_MARGIN, y1: y1 + NAV_MARGIN, poly };
  });
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { x: (c + 0.5) * NAV_CELL, y: (r + 0.5) * NAV_CELL };
      for (const b of boxes) {
        if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) continue;
        if (pointInPolygon(p, b.poly) || distToPolygon(p, b.poly) < NAV_MARGIN) { blocked[r * cols + c] = 1; break; }
      }
    }
  }
  return { cols, rows, blocked, key: m.map.terrain.navKey };
}

/** (5.12) 무너진 구멍 가장자리에서 이만큼 더 막는다 (몸집 여유. 바위만큼 넓히면 구멍 둘레 싸움터가 너무 좁아진다) */
export const HOLE_MARGIN = 12;
const holeCache = new WeakMap<MissionDef, { key: string; nav: Nav }>();

/**
 * (5.12) 바위 길판에 지금 열린 구멍(원)들을 막힌 칸으로 더한 길판.
 * 구멍이 없으면 바위 길판 그대로(바위도 없으면 null). 같은 구멍 묶음이면 만들어 둔 것을 다시 쓴다.
 * 구멍 자리에서만 나오므로 게임 상태에 넣지 않아도 결정론이 깨지지 않는다.
 */
export function navWithHoles(m: MissionDef, holes: ReadonlyArray<{ pos: Vec2; radius: number }>): Nav | null {
  const base = navOf(m);
  if (!holes.length) return base;
  const key = (base?.key ?? '') + holes.map((h) => `${Math.round(h.pos.x)},${Math.round(h.pos.y)},${Math.round(h.radius)}`).join(';');
  const hit = holeCache.get(m);
  if (hit && hit.key === key) return hit.nav;
  const cols = base?.cols ?? Math.ceil(m.map.width / NAV_CELL), rows = base?.rows ?? Math.ceil(m.map.height / NAV_CELL);
  const blocked = base ? base.blocked.slice() : new Uint8Array(cols * rows);
  for (const h of holes) {
    const r = h.radius + HOLE_MARGIN;
    const c0 = Math.max(0, Math.floor((h.pos.x - r) / NAV_CELL)), c1 = Math.min(cols - 1, Math.floor((h.pos.x + r) / NAV_CELL));
    const r0 = Math.max(0, Math.floor((h.pos.y - r) / NAV_CELL)), r1 = Math.min(rows - 1, Math.floor((h.pos.y + r) / NAV_CELL));
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const x = (cc + 0.5) * NAV_CELL - h.pos.x, y = (rr + 0.5) * NAV_CELL - h.pos.y;
        if (x * x + y * y < r * r) blocked[rr * cols + cc] = 1;
      }
    }
  }
  const nav: Nav = { cols, rows, blocked, key };
  holeCache.set(m, { key, nav });
  return nav;
}

const cellOf = (n: Nav, x: number, y: number): number => {
  const c = Math.min(n.cols - 1, Math.max(0, Math.floor(x / NAV_CELL)));
  const r = Math.min(n.rows - 1, Math.max(0, Math.floor(y / NAV_CELL)));
  return r * n.cols + c;
};
const centerOf = (n: Nav, i: number): Vec2 => ({ x: ((i % n.cols) + 0.5) * NAV_CELL, y: (Math.floor(i / n.cols) + 0.5) * NAV_CELL });

export function blockedAt(n: Nav, p: Vec2): boolean { return n.blocked[cellOf(n, p.x, p.y)] === 1; }

/**
 * a 에서 b 가 곧장 보이는가 (가는 선 위에 막힌 칸이 없는가).
 * 양 끝 가까이는 보지 않는다: 바위에 붙어 선 유닛·바위 옆 목표도 '보이는' 것으로 친다.
 */
export function clearLine(n: Nav, a: Vec2, b: Vec2, skip = 22): boolean {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d <= skip * 2) return true;
  const stepLen = NAV_CELL * 0.45;
  const steps = Math.ceil((d - skip * 2) / stepLen);
  for (let i = 0; i <= steps; i++) {
    const t = (skip + ((d - skip * 2) * i) / steps) / d;
    if (n.blocked[cellOf(n, a.x + dx * t, a.y + dy * t)]) return false;
  }
  return true;
}

/** p 에서 가장 가까운 뚫린 칸 (넓혀 가며 찾는다) */
function nearestFree(n: Nav, p: Vec2): number {
  const i0 = cellOf(n, p.x, p.y);
  if (!n.blocked[i0]) return i0;
  const c0 = i0 % n.cols, r0 = Math.floor(i0 / n.cols);
  for (let k = 1; k < 40; k++) {
    let best = -1, bd = Infinity;
    for (let dr = -k; dr <= k; dr++) {
      for (let dc = -k; dc <= k; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== k) continue;
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= n.rows || c >= n.cols) continue;
        const i = r * n.cols + c;
        if (n.blocked[i]) continue;
        const q = centerOf(n, i), d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/* 작은 최소 힙 (A* 열린 목록) */
class Heap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size(): number { return this.ids.length; }
  push(id: number, k: number): void {
    const ids = this.ids, keys = this.keys;
    let i = ids.length; ids.push(id); keys.push(k);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= k) break;
      ids[i] = ids[p]; keys[i] = keys[p]; i = p;
    }
    ids[i] = id; keys[i] = k;
  }
  pop(): number {
    const ids = this.ids, keys = this.keys;
    const top = ids[0];
    const lastId = ids.pop()!, lastK = keys.pop()!;
    if (ids.length) {
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        if (l >= ids.length) break;
        const c = r < ids.length && keys[r] < keys[l] ? r : l;
        if (keys[c] >= lastK) break;
        ids[i] = ids[c]; keys[i] = keys[c]; i = c;
      }
      ids[i] = lastId; keys[i] = lastK;
    }
    return top;
  }
}

let gScore = new Float32Array(0), came = new Int32Array(0), stamp = new Uint32Array(0), closed = new Uint32Array(0);
let run = 0;
const SQ2 = Math.SQRT2;
const DIRS: ReadonlyArray<readonly [number, number, number]> = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2]];

/**
 * a → b 경로의 꺾이는 점들 (a 는 빼고, 마지막은 b 또는 b 에서 가장 가까운 뚫린 곳). 길이 없으면 null.
 * 대각선으로 갈 때 모서리를 깎아 지나가지 않는다.
 */
export function findPath(n: Nav, a: Vec2, b: Vec2): Vec2[] | null {
  const s = nearestFree(n, a), g = nearestFree(n, b);
  if (s < 0 || g < 0) return null;
  const N = n.cols * n.rows;
  if (gScore.length < N) { gScore = new Float32Array(N); came = new Int32Array(N); stamp = new Uint32Array(N); closed = new Uint32Array(N); }
  run++;
  const gc = g % n.cols, gr = Math.floor(g / n.cols);
  const h = (i: number) => {
    const dc = Math.abs((i % n.cols) - gc), dr = Math.abs(Math.floor(i / n.cols) - gr);
    return Math.max(dc, dr) + (SQ2 - 1) * Math.min(dc, dr);
  };
  const open = new Heap();
  stamp[s] = run; gScore[s] = 0; came[s] = -1; open.push(s, h(s));
  let found = false, guard = 0;
  while (open.size && guard++ < N * 2) {
    const cur = open.pop();
    if (closed[cur] === run) continue;
    closed[cur] = run;
    if (cur === g) { found = true; break; }
    const cc = cur % n.cols, cr = Math.floor(cur / n.cols);
    for (const [dc, dr, w] of DIRS) {
      const c = cc + dc, r = cr + dr;
      if (c < 0 || r < 0 || c >= n.cols || r >= n.rows) continue;
      const i = r * n.cols + c;
      if (n.blocked[i] || closed[i] === run) continue;
      if (dc && dr && (n.blocked[cr * n.cols + c] || n.blocked[r * n.cols + cc])) continue; // 모서리 깎기 금지
      const ng = gScore[cur] + w;
      if (stamp[i] === run && ng >= gScore[i]) continue;
      stamp[i] = run; gScore[i] = ng; came[i] = cur;
      open.push(i, ng + h(i));
    }
  }
  if (!found) return null;
  const cells: Vec2[] = [];
  for (let i = g; i !== -1; i = came[i]) cells.push(centerOf(n, i));
  cells.reverse();
  const end = blockedAt(n, b) ? cells[cells.length - 1] : b;
  cells[cells.length - 1] = end;
  // 줄 당기기: 지금 점에서 보이는 가장 먼 점으로 건너뛴다
  const out: Vec2[] = [];
  let anchor = a, k = 0;
  while (k < cells.length - 1) {
    let far = k + 1;
    for (let j = cells.length - 1; j > k + 1; j--) if (clearLine(n, anchor, cells[j], anchor === a ? 22 : 4)) { far = j; break; }
    out.push(cells[far]); anchor = cells[far]; k = far;
  }
  if (!out.length) out.push(end);
  return out;
}
