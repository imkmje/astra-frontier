/**
 * 난전에서 이름표와 숫자가 서로 비켜 서게 한다. 먼저 놓인 것은 그 자리를 지키고, 뒤에 놓이는 것이 가장 조금만 움직여 빈 곳을 찾는다.
 *  · 비킬 자리는 이미 놓인 네모의 바로 옆·위·아래뿐이다. 그래서 겹치기 시작할 때는 겹친 만큼만 스르르 밀린다
 *  · 지난 장면에 고른 자리를 조금 더 좋게 쳐서, 두 자리 사이를 오가며 떨지 않는다
 *  · 옮겨 갈 때는 용수철처럼 천천히 떠나 천천히 멎는다 (장면 수와 상관없이 같은 빠르기)
 */
import type { Rect } from './shy';

/** gap 네모 사이 틈 · stay 지난 자리에 얹어 주는 점수 · near 이 안이면 지난 자리로 친다 · leap 한 장면에 이보다 멀리 바뀌면 옮겨 가는 것으로 보고 용수철로 잇는다. 그보다 작으면 이웃에 붙어 그대로 따라간다 · pull 용수철의 세기(1초에) */
export const NUDGE = { gap: 3, stay: 70, near: 30, leap: 9, pull: 28 };

/** dx·dy 지금 그리는 자리, tx·ty 가려는 자리 (제자리에서 밀려난 만큼) · free 겹치지 않는 자리를 찾았는가 */
export interface Slot { dx: number; dy: number; tx: number; ty: number; vx: number; vy: number; free: boolean; at: number }

export interface Room { W: number; H: number; /** 이보다 멀리 비키지 않는다 */ reach: number; /** 겹치면 더 나쁜 것 (안내 카드, 점수 칸) */ hard?: ReadonlyArray<Rect | null> }

const XS = new Float64Array(96), YS = new Float64Array(96);
const over = (ax0: number, ay0: number, ax1: number, ay1: number, q: Rect): number => { const w = Math.min(ax1, q.x1) - Math.max(ax0, q.x0), h = Math.min(ay1, q.y1) - Math.max(ay0, q.y0); return w > 0 && h > 0 ? w * h : 0; };
/** 밀려난 만큼의 값. 아래로 가면 제 몸을 가리므로 비싸다 */
const toll = (dx: number, dy: number): number => Math.hypot(dx, dy > 0 ? dy * 1.5 : dy);

/** 네모 r 이 blocks 와 겹치지 않게 비킬 곳을 골라 s.tx·ty 에 적는다 */
export function aimSlot(s: Slot, r: Rect, blocks: readonly Rect[], room: Room): void {
  const { W, H, reach, hard } = room, g = NUDGE.gap; let nx = 1, ny = 1; XS[0] = 0; YS[0] = 0;
  for (const b of blocks) {
    if (b.x0 > r.x1 + reach || b.x1 < r.x0 - reach || b.y0 > r.y1 + reach || b.y1 < r.y0 - reach || nx > 92) continue;
    const l = Math.min(0, b.x0 - g - r.x1), t = Math.max(0, b.x1 + g - r.x0), u = Math.min(0, b.y0 - g - r.y1), d = Math.max(0, b.y1 + g - r.y0);
    if (l && l > -reach) XS[nx++] = l; if (t && t < reach) XS[nx++] = t; if (u && u > -reach) YS[ny++] = u; if (d && d < reach) YS[ny++] = d;
  }
  let best = Infinity, bx = 0, by = 0, free = false;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const dx = XS[i], dy = YS[j]; let c = toll(dx, dy); if (c > reach) continue;
    if (Math.abs(dx - s.tx) < NUDGE.near && Math.abs(dy - s.ty) < NUDGE.near) c -= NUDGE.stay; if (c >= best) continue;
    const x0 = r.x0 + dx, x1 = r.x1 + dx, y0 = r.y0 + dy, y1 = r.y1 + dy; if ((dx || dy) && (x0 < 4 || x1 > W - 4 || y0 < 4 || y1 > H - 4)) continue;
    let ok = true;
    for (const q of blocks) { const o = over(x0, y0, x1, y1, q); if (o > 0) { ok = false; c += (hard?.includes(q) ? 600 : 200) + o / 3; if (c >= best) break; } }
    if (c < best) { best = c; bx = dx; by = dy; free = ok; }
  }
  if (Math.hypot(bx - s.tx, by - s.ty) < NUDGE.leap) { s.dx += bx - s.tx; s.dy += by - s.ty; }
  s.tx = bx; s.ty = by; s.free = free;
}
/** 가려는 자리로 부드럽게 다가간다 (넘치지 않는 용수철) */
export function easeSlot(s: Slot, dt: number): void {
  const w = NUDGE.pull, t = Math.min(0.1, Math.max(0, dt)), e = Math.exp(-w * t), ax = s.dx - s.tx, ay = s.dy - s.ty, bx = s.vx + w * ax, by = s.vy + w * ay;
  s.dx = s.tx + (ax + bx * t) * e; s.vx = (s.vx - w * bx * t) * e; s.dy = s.ty + (ay + by * t) * e; s.vy = (s.vy - w * by * t) * e;
}

/** 이름마다 자리를 기억하는 묶음. key 는 병력 번호이거나 따로 정한 이름 */
export class Nudge<K> {
  private slots = new Map<K, Slot>(); private now = 0; private dt = 0;
  /** 장면마다 먼저 한 번: 흐른 시간을 알린다. 지난 장면과의 사이(초)를 돌려준다 */
  begin(real: number): number { this.dt = Math.min(0.1, Math.max(0, real - this.now)); this.now = real; return this.dt; }
  /** 처음 놓이는 것은 곧바로 제 자리에서 나타나고, 그 뒤로는 부드럽게 움직인다 */
  put(key: K, r: Rect, blocks: readonly Rect[], room: Room): Slot {
    let s = this.slots.get(key); const born = !s; if (!s) this.slots.set(key, s = { dx: 0, dy: 0, tx: 0, ty: 0, vx: 0, vy: 0, free: true, at: 0 });
    s.at = this.now; aimSlot(s, r, blocks, room); if (born) { s.dx = s.tx; s.dy = s.ty; } else easeSlot(s, this.dt); return s;
  }
  get(key: K): Slot | undefined { return this.slots.get(key); }
  /** 이번 장면에 놓지 않은 것은 잊는다 */
  end(): void { for (const [k, s] of this.slots) if (s.at !== this.now) this.slots.delete(k); }
}
