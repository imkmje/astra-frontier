/**
 * 5.6 땅속 이동의 자리 계산 (엔진과 화면이 함께 쓴다. 다른 모듈을 불러오지 않는다).
 * 들어간 자리(fx, fy)에서 DIG_SEC 동안 파고든 뒤, 흙더미가 나올 자리(x, y)까지 땅 밑으로 옮겨 간다.
 */
import type { UnitState, Vec2 } from './types';

/** 파고드는 시간(초) */
export const DIG_SEC = 0.35;
/** 땅을 뚫고 솟아 나오는 시간(초) */
export const EMERGE_SEC = 0.4;

/** 땅속을 지나는 중이면 t 때 흙더미가 있는 자리 (파고드는 동안은 들어간 자리) */
export function tunnelPos(u: Pick<UnitState, 'tunnelTo'>, t: number): Vec2 | null {
  const tt = u.tunnelTo;
  if (!tt || tt.t0 === undefined || tt.fx === undefined || tt.fy === undefined) return null;
  const span = tt.at - tt.t0 - DIG_SEC;
  const k = span <= 0 ? 1 : Math.max(0, Math.min(1, (t - tt.t0 - DIG_SEC) / span));
  const e = k * k * (3 - 2 * k);
  return { x: tt.fx + (tt.x - tt.fx) * e, y: tt.fy + (tt.y - tt.fy) * e };
}

/** 땅속 이동 시간: 거리에 따라 (초당 speed, 최소 min) */
export function tunnelTime(from: Vec2, to: Vec2, speed = 650, min = 0.9): number {
  return Math.max(min, DIG_SEC + Math.hypot(to.x - from.x, to.y - from.y) / speed);
}
