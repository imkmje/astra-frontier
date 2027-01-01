/**
 * 영웅의 체력 띠가 앉을 높이. 띠는 언제나 주인의 머리 바로 위, 가로로 한가운데에 있다. 옆으로는 절대로 비키지 않는다: 옆으로 밀고 선으로 이었더니 누구의 체력인지 헷갈렸다.
 *  · 다른 띠와 겹치면 겹친 만큼만 위로 올라앉는다. LIFT 를 넘어야 하면 올리지 않고 겹친 채 둔다 (나중에 그리는 것이 위)
 *  · 점수 칸이나 알림 밑에 깔리면 그 아래로 내려 몸 위에 걸친다. SINK 를 넘어야 하면 내리지 않는다
 */
import type { Rect } from './shy';

export const PERCH = { lift: 44, sink: 64, gap: 2, /** 겹침이 풀린 뒤에도 이만큼 더 벌어져야 내려온다 (오르내리며 떨지 않게) */ slack: 10, /** 1초에 다가가는 빠르기 */ pull: 16 };
const hit = (r: Rect, dy: number, q: Rect, wide = 0): boolean => r.x1 + wide > q.x0 && r.x0 - wide < q.x1 && r.y1 + dy > q.y0 && r.y0 + dy < q.y1;

/** r 은 제자리의 띠, lids 는 점수 칸과 알림, bars 는 먼저 앉은 다른 띠, was 는 지난 장면의 높이. 돌려주는 값은 위가 음수 */
export function perch(r: Rect, lids: readonly Rect[], bars: readonly Rect[], was = 0): number {
  let dy = 0;
  for (const q of lids) if (hit(r, dy, q)) { const d = q.y1 + PERCH.gap - r.y0; if (d <= PERCH.sink) dy = Math.max(dy, d); }
  if (dy) return dy;
  const wide = was < -1 ? PERCH.slack : 0;
  for (let n = 0; n <= bars.length; n++) {
    const q = bars.find((b) => hit(r, dy, b, wide)); if (!q) return dy;
    dy = q.y0 - PERCH.gap - r.y1; if (dy < -PERCH.lift || lids.some((l) => hit(r, dy, l))) return 0;
  }
  return 0;
}

/** 영웅마다 지금 높이와 이름의 짙기 */
export class Perches {
  private at = new Map<number, { dy: number; to: number; name: number; seen: number }>(); private now = 0; private k = 1; private dt = 0;
  begin(real: number): number { this.dt = Math.min(0.1, Math.max(0, real - this.now)); this.now = real; this.k = 1 - Math.exp(-PERCH.pull * this.dt); return this.dt; }
  put(uid: number, r: Rect, lids: readonly Rect[], bars: readonly Rect[]): { dy: number; to: number } {
    let s = this.at.get(uid); const born = !s; if (!s) this.at.set(uid, s = { dy: 0, to: 0, name: 1, seen: 0 });
    s.to = perch(r, lids, bars, s.to); s.dy = born ? s.to : s.dy + (s.to - s.dy) * this.k; s.seen = this.now; return s;
  }
  /** 이름이 다른 띠나 이름에 가리면 이름만 옅어진다. 띠는 그대로 남는다 */
  name(uid: number, clear: boolean): void { const s = this.at.get(uid); if (s) s.name = Math.max(0, Math.min(1, s.name + (clear ? 6 : -8) * this.dt)); }
  get(uid: number): { dy: number; name: number } | undefined { return this.at.get(uid); }
  end(): void { for (const [k, s] of this.at) if (s.seen !== this.now) this.at.delete(k); }
}
