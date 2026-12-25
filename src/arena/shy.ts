/** 전장 위의 이름표가 화면에 뜬 카드(첫판 안내)를 피해 서게 한다 */
export interface Rect { x0: number; y0: number; x1: number; y1: number }
/**
 * 이름표를 얼마나 옮길까. 카드와 겹치면 카드 왼쪽이나 아래 가운데 덜 옮기는 쪽으로 비킨다 (카드는 오른쪽 위에 붙어 있어 위와 오른쪽에는 자리가 없다).
 * under: 이름표가 내려가도 되는 맨 아래 (화면 점). 넘으면 왼쪽으로만 간다
 */
export function shy(r: Rect, card: Rect | null, under: number, gap = 8): { dx: number; dy: number } {
  if (!card || r.x1 + gap <= card.x0 || r.x0 - gap >= card.x1 || r.y1 + gap <= card.y0 || r.y0 - gap >= card.y1) return { dx: 0, dy: 0 };
  const left = card.x0 - gap - r.x1, down = card.y1 + gap - r.y0;
  return r.y1 + down > under || -left <= down ? { dx: left, dy: 0 } : { dx: 0, dy: down };
}
/** 화면 위쪽 가운데 점수 칸이 차지하는 네모 (arena.css .ar-score, 관문 돌파는 gate.css 의 더 높은 칸). 영웅 이름표가 그 밑에 깔리지 않게 한다 */
export const topBar = (W: number, gate = false): Rect => ({ x0: W / 2 - 170, y0: 0, x1: W / 2 + 170, y1: gate ? 88 : 58 });
/** 오른쪽 아래 스킬 단추 묶음이 차지하는 크기 (arena.css .ar-pad) */
const PAD = { w: 250, h: 300 };
/**
 * 괴수 이름과 설명이 화면 옆에서 잘리거나 스킬 단추 밑에 깔리지 않게 옮길 만큼.
 */
export function inView(r: Rect, W: number, H: number, gap = 8): { dx: number; dy: number } {
  const dx = r.x1 > W - gap ? W - gap - r.x1 : r.x0 < gap ? gap - r.x0 : 0;
  const up = H - PAD.h - 4 - r.y1; return { dx, dy: r.x1 + dx > W - PAD.w && up < 0 && up > -110 ? up : 0 };
}
/** 영웅 이름표가 카드와 겹칠 때 옮겨 볼 자리들. 여럿이 한꺼번에 밀려나도 포개지지 않게 한 칸씩 띄운 자리도 함께 낸다 */
export function besides(r: Rect, card: Rect | null, under: number): Array<readonly [number, number]> {
  const o = shy(r, card, under); if (!o.dx && !o.dy) return [];
  const w = r.x1 - r.x0 + 4, h = r.y1 - r.y0 + 2;
  return o.dx ? [0, h, -h, h * 2].map((d) => [o.dx, d] as const) : [[0, o.dy], [0, o.dy + h], [-w, o.dy], [w, o.dy], [0, o.dy + h * 2]];
}
