import type { UnitState } from './types';

/**
 * 순간이동·도약·귀환으로 옮겨진 병력이 옮겨진 자리를 지키게 한다.
 * 대기 중인 병력은 지킬 자리(post)를 기억하는데, 이것을 그대로 두면 짧은 거리를 옮겼을 때 떠난 자리로 걸어 돌아간다.
 * 이동 명령을 수행하는 중이면 건드리지 않는다 (명령이 끝난 자리를 새로 기억한다).
 */
export function holdHere(u: UnitState): void {
  if (u.order.type !== 'idle') return;
  u.post = { x: u.pos.x, y: u.pos.y };
  u.chaseUid = null;
}
