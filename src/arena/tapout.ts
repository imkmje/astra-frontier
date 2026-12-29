/**
 * 싸우는 중에 여는 창(점수판, 영웅 카드, 신호)을 창 밖을 '톡' 눌러 닫는다.
 * 화면을 막는 판을 깔지 않고 문서에서 지켜보기만 한다. 그래서 같은 손가락이 조이스틱에도 그대로 닿고, 창이 사라져도 '손 뗌'을 놓치지 않는다.
 * 누른 채 끄는 것(걷기)과 단추를 누르는 것(스킬, 공격)으로는 닫히지 않는다: 읽으면서 달아나거나 싸울 수 있다.
 * 마우스는 거르지 않는다: 왼쪽 클릭은 공격, 오른쪽 클릭은 걷기라서다. 컴퓨터에서는 Esc 로 닫는다.
 */
import { useEffect, useRef, type RefObject } from 'react';

/** still 이보다 적게 움직이고(px) · sec 이보다 빨리 떼면(ms) 톡 누른 것으로 친다 */
export const TAP = { still: 12, ms: 500 };
interface Spot { x: number; y: number; t: number }
/** 톡 누른 것인가 */
export const isTap = (from: Spot, to: Spot): boolean => Math.hypot(to.x - from.x, to.y - from.y) <= TAP.still && to.t - from.t <= TAP.ms;
/** 제 일이 따로 있는 자리. 여기를 눌러서는 창이 닫히지 않는다 */
const OWN = 'button, .ar-mini, .ar-modal, .ar-point';

export function useTapOut(box: RefObject<HTMLElement | null>, close: () => void, on = true): void {
  const shut = useRef(close); shut.current = close;
  useEffect(() => {
    if (!on) return;
    const held = new Map<number, Spot>(), spot = (e: PointerEvent): Spot => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    const down = (e: PointerEvent) => { const q = e.target; if (e.pointerType !== 'mouse' && q instanceof Element && !box.current?.contains(q) && !q.closest(OWN)) held.set(e.pointerId, spot(e)); };
    const move = (e: PointerEvent) => { const s = held.get(e.pointerId); if (s && !isTap(s, { ...spot(e), t: s.t })) held.delete(e.pointerId); };
    const up = (e: PointerEvent) => { const s = held.get(e.pointerId); held.delete(e.pointerId); if (s && isTap(s, spot(e))) shut.current(); };
    const lost = (e: PointerEvent) => { held.delete(e.pointerId); };
    const all = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', lost]] as const;
    for (const [k, f] of all) document.addEventListener(k, f, { capture: true, passive: true });
    return () => { for (const [k, f] of all) document.removeEventListener(k, f, { capture: true }); };
  }, [box, on]);
}
