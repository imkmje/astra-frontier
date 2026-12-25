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
