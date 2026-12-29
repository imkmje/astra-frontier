import { useCallback, useEffect, useRef, useState, type PointerEvent as PE } from 'react';

/** 설명 띄우기. 손가락: 누르고 있는 동안 보이고, 짧게 톡 누르면 다른 곳을 누를 때까지 남는다. 마우스: 올려 둔 동안 */
export function useHint<K extends string>() {
  const [tip, setTip] = useState<{ k: K; pin: boolean } | null>(null);
  const at = useRef(0);
  useEffect(() => {
    if (!tip?.pin) return;
    const f = (e: PointerEvent) => { if (!(e.target instanceof Element && e.target.closest('[data-hint]'))) setTip(null); };
    window.addEventListener('pointerdown', f, true); return () => window.removeEventListener('pointerdown', f, true);
  }, [tip]);
  const on = (k: K) => ({
    'data-hint': k,
    onPointerDown: (e: PE<HTMLButtonElement>) => { if (e.pointerType === 'mouse') return; e.currentTarget.setPointerCapture(e.pointerId); if (tip?.pin && tip.k === k) { at.current = -1; setTip(null); } else { at.current = e.timeStamp; setTip({ k, pin: false }); } },
    onPointerUp: (e: PE<HTMLButtonElement>) => { if (e.pointerType === 'mouse' || at.current < 0) return; setTip(e.timeStamp - at.current < 400 ? { k, pin: true } : null); },
    onPointerCancel: () => setTip(null),
    onPointerEnter: (e: PE<HTMLButtonElement>) => { if (e.pointerType === 'mouse') setTip({ k, pin: false }); },
    onPointerLeave: (e: PE<HTMLButtonElement>) => { if (e.pointerType === 'mouse') setTip(null); },
    onFocus: (e: { currentTarget: HTMLElement }) => { if (e.currentTarget.matches(':focus-visible')) setTip({ k, pin: false }); },
    onBlur: () => setTip((t) => (t?.pin ? t : null)),
  });
  /** 설명을 거둔다. 아직 누르고 있던 손가락을 떼어도 다시 뜨지 않는다 */
  const off = useCallback(() => { at.current = -1; setTip(null); }, []);
  return [tip, on, off] as const;
}
