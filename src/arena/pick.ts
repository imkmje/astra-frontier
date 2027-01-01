/** 마우스로 적 누르기: 화면에 그려진 몸(발끝에서 머리까지) 어디를 눌러도 그 적이 눌린다. 자리는 모두 화면의 점이다 */
import type { Vec2 } from '../engine/types';

/** 몸 너비의 몇 배까지 눌리나 · 영웅과 나머지의 가장 작은 반너비(점) · 둥지의 반너비와 꽃잎 높이 */
export const PICK = { wide: 1.35, hero: 34, rest: 24, nest: [44, 30], giant: [76, 64] } as const;
/** 누른 점이 몸의 가운데 줄에서 얼마나 떨어졌나. 1 을 넘으면 몸 밖이다 */
export function bodyDist(m: Vec2, foot: Vec2, head: Vec2, half: number): number {
  const dx = head.x - foot.x, dy = head.y - foot.y, k = Math.max(0, Math.min(1, ((m.x - foot.x) * dx + (m.y - foot.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(m.x - foot.x - dx * k, m.y - foot.y - dy * k) / half;
}
