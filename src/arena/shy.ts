/** 전장 위의 이름표가 화면에 뜬 카드(첫판 안내)를 피해 서게 한다 */
export interface Rect { x0: number; y0: number; x1: number; y1: number }
/**
 * 이름표를 얼마나 옮길까. 카드와 겹치면 카드 왼쪽이나 아래 가운데 덜 옮기는 쪽으로 비킨다 (카드는 오른쪽 위에 붙어 있어 위와 오른쪽에는 자리가 없다).
 * 휴대폰에서는 카드가 왼쪽 위에 선다. 왼쪽에 들 자리가 없으면 오른쪽으로 비킨다.
 * under: 이름표가 내려가도 되는 맨 아래 (화면 점). 넘으면 왼쪽으로만 간다
 */
export function shy(r: Rect, card: Rect | null, under: number, gap = 8): { dx: number; dy: number } {
  if (!card || r.x1 + gap <= card.x0 || r.x0 - gap >= card.x1 || r.y1 + gap <= card.y0 || r.y0 - gap >= card.y1) return { dx: 0, dy: 0 };
  const left = card.x0 - gap - r.x1, side = r.x0 + left < 0 ? card.x1 + gap - r.x0 : left, down = card.y1 + gap - r.y0;
  return r.y1 + down > under || Math.abs(side) <= down ? { dx: side, dy: 0 } : { dx: 0, dy: down };
}
/** 가로로 든 휴대폰의 화면 높이인가 (phoneplay.css 와 같은 560). 화면만 재는 셈이라 높이로 가린다 */
export const isLow = (H: number): boolean => H <= 560;
/** 화면 위쪽 가운데 점수 칸이 차지하는 네모 (hud.css .ar-score, 관문 돌파는 gate.css 의 더 높은 칸). 영웅 이름표가 그 밑에 깔리지 않게 한다 */
export const topBar = (W: number, gate = false, H = 1000): Rect => isLow(H) ? { x0: W / 2 - (gate ? 150 : 122), y0: 0, x1: W / 2 + (gate ? 150 : 122), y1: gate ? 66 : 46 } : ({ x0: W / 2 - 170, y0: 0, x1: W / 2 + 170, y1: gate ? 88 : 58 });
/** 오른쪽 아래 스킬 단추 묶음이 차지하는 크기 (hud.css .ar-pad) */
const PAD = { w: 250, h: 300 }, LOW_PAD = { w: 318, h: 284 };
const pad = (H: number) => (isLow(H) ? LOW_PAD : PAD);
/** 신호 단추(hud.css .ar-sign)가 오른쪽 끝에서 차지하는 너비와, 화면 아래에서 단추 위 끝까지의 높이 */
const HIGH_SIGN = { w: 116, top: 376 }, LOW_SIGN = { w: 124, top: 316 };
/**
 * 괴수 이름과 설명이 화면 옆에서 잘리거나 스킬 단추 밑에 깔리지 않게 옮길 만큼.
 */
export function inView(r: Rect, W: number, H: number, gap = 8): { dx: number; dy: number } {
  const PAD = pad(H), SIGN = isLow(H) ? LOW_SIGN : HIGH_SIGN, dx = r.x1 > W - gap ? W - gap - r.x1 : r.x0 < gap ? gap - r.x0 : 0;
  const up = H - PAD.h - 4 - r.y1; const dy = r.x1 + dx > W - PAD.w && up < 0 && up > -110 ? up : 0;
  // 스킬 단추 위에 홀로 선 신호 단추도 비켜 왼쪽에 세운다
  const side = W - SIGN.w - (r.x1 + dx); return { dx: side < 0 && r.y1 + dy > H - SIGN.top && r.y0 + dy < H - PAD.h ? dx + side : dx, dy };
}
/** 화면 아래 단추 묶음과 내 상태 판이 놓이는 네모 (hud.css .ar-pad, .ar-me). 레벨 글과 별다리 글이 그 밑에 깔리지 않게 한다 */
export const deck = (W: number, H: number): [Rect, Rect] => { if (isLow(H)) return [{ x0: W - LOW_PAD.w, y0: H - LOW_PAD.h, x1: W, y1: H }, { x0: W * 0.43 - 180, y0: H - 90, x1: Math.min(W * 0.43 + 180, W - LOW_PAD.w), y1: H }]; const c = W * (W <= 1100 ? 0.45 : 0.47), w = W <= 1100 ? 230 : 262; return [{ x0: W - PAD.w, y0: H - PAD.h, x1: W, y1: H }, { x0: c - w, y0: H - 140, x1: c + w, y1: H }]; };
