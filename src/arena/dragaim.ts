/**
 * 손가락으로 스킬을 끌어 겨눈 값 (Hud.tsx 가 부른다).
 * 누른 채 가만히 있으면 알아서 노린다. 한 번이라도 start 를 넘겨 끌면 그때부터는 손을 뗄 때까지 목표 원이 손가락만 따른다:
 * 가까운 자리를 겨누거나 손가락을 되돌려도 곁의 적이나 괴수에게 끌려가지 않는다.
 */
export const DRAG = { /** 끌기로 치는 거리(px). 이보다 짧으면 손이 밀린 것으로 본다 */ start: 14, /** 사거리 끝까지 끄는 거리 */ full: 85, /** 처음 자리에 이만큼 다가오면 쪽을 알 수 없으니 앞의 값을 그대로 둔다 */ still: 5 };
export interface Drag { x: number; y: number; free?: boolean }
export function dragAim(was: Drag | null, dx: number, dy: number): { x: number; y: number; free: boolean } {
  const l = Math.hypot(dx, dy), free = !!was?.free || l > DRAG.start; if (!free) return { x: 0, y: 0, free };
  if (l < DRAG.still) return { x: was?.x ?? 0, y: was?.y ?? 0, free };
  const k = 1 / Math.max(DRAG.full, l); return { x: dx * k, y: dy * k, free };
}
