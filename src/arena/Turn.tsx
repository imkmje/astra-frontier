/** 휴대폰을 세로로 들었을 때 화면을 덮는 안내. 싸움 화면은 useTurned 를 보고 판을 멈춘다. 태블릿을 세로로 든 때의 안내는 main.tsx 에 따로 있다 */
import { useSyncExternalStore } from 'react';
import { TURNED, fits } from './phone';

const watch = (f: () => void) => { const m = matchMedia(TURNED); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
export const useTurned = (): boolean => useSyncExternalStore(watch, () => fits(TURNED), () => false);

export function Turn() {
  if (!useTurned()) return null;
  return (
    <div className="ar-turn" role="alert">
      <svg viewBox="0 0 120 96" width="180" height="144" fill="none" aria-hidden>
        <path d="M14 8h36v72H14z" stroke="var(--bone-3)" strokeWidth="2" strokeDasharray="5 5" />
        <path d="M34 50h72v36H34z" fill="var(--night-2)" stroke="var(--bone)" strokeWidth="3" />
        <path d="M58 86a12 12 0 0124 0z" fill="var(--dawn)" />
        <path d="M66 14c16 1 26 9 28 24m-8-7l8 9 7-10" stroke="var(--dawn)" strokeWidth="3" />
      </svg>
      <p>휴대폰을 가로로 돌려 주세요</p>
    </div>
  );
}
