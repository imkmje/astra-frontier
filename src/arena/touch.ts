/**
 * 두 손가락 쓰기: 한 손가락으로 걷거나 공격하는 동안에는 브라우저가 다른 손가락의 '톡'을 누름(click)으로 쳐 주지 않는다.
 * (크롬에서 확인했다. 사파리는 확인하지 못했다.) 그래서 걸으면서 상점·신호·귀환·잠시 멈춤을 눌러도 아무 일이 없었다. 그때만 단추를 대신 눌러 준다.
 */
import { useEffect, type RefObject } from 'react';

export function useTwoHands(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = box.current; if (!el) return;
    /** 손가락 → 누르고 있는 단추. many: 누르는 동안 다른 손가락도 화면에 있었다 */
    const held = new Map<number, { b: HTMLButtonElement; many: boolean }>();
    const down = (e: TouchEvent) => {
      if (e.touches.length > 1) for (const h of held.values()) h.many = true;
      for (const t of e.changedTouches) { const b = t.target instanceof Element ? t.target.closest('button') : null; if (b) held.set(t.identifier, { b, many: e.touches.length > 1 }); }
    };
    const up = (e: TouchEvent) => {
      for (const t of e.changedTouches) {
        const h = held.get(t.identifier); held.delete(t.identifier);
        if (!h?.many || h.b.disabled || !h.b.contains(document.elementFromPoint(t.clientX, t.clientY))) continue;
        if (e.cancelable) e.preventDefault(); // 브라우저가 뒤늦게 한 번 더 누르지 않게
        h.b.click();
      }
    };
    const cancel = (e: TouchEvent) => { for (const t of e.changedTouches) held.delete(t.identifier); };
    // 단추가 누르는 사이에 사라져도 '뗌'을 받도록 문서에서 듣는다
    el.addEventListener('touchstart', down, { passive: true }); document.addEventListener('touchend', up, { passive: false }); document.addEventListener('touchcancel', cancel, { passive: true });
    return () => { el.removeEventListener('touchstart', down); document.removeEventListener('touchend', up); document.removeEventListener('touchcancel', cancel); };
  }, [box]);
}
