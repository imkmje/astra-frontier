/** 싸우던 엄지가 연타하던 자리에 창이 뜨면 그 창의 단추가 눌려 버린다. 창이 뜬 뒤 손이 잠깐 쉴 때까지 단추를 받지 않는다 */
import { useEffect, useState } from 'react';

/** first 창이 뜬 뒤 무조건 기다리는 시간 · gap 그사이에도 두드리고 있으면 마지막 두드림 뒤로 더 기다리는 시간 · most 아무리 두드려도 이만큼 지나면 받는다 (모두 ms) */
export const CALM = { first: 800, gap: 400, most: 2200 };
/** 창이 뜬 때를 0 으로, 마지막으로 두드린 때가 last 일 때 단추를 받기 시작하는 때 */
export const calmUntil = (last: number): number => Math.min(CALM.most, Math.max(CALM.first, last + CALM.gap));

/** 아직 받지 않는 동안 'calm', 그 뒤로는 빈 글. 단추 줄의 class 에 붙인다 (thumb.css) */
export function useCalm(): string {
  const [on, set] = useState(true);
  useEffect(() => {
    if (!on) return;
    const from = performance.now(); let t = window.setTimeout(() => set(false), CALM.first);
    const more = () => { const now = performance.now() - from; clearTimeout(t); t = window.setTimeout(() => set(false), Math.max(0, calmUntil(now) - now)); };
    document.addEventListener('pointerdown', more, true);
    return () => { clearTimeout(t); document.removeEventListener('pointerdown', more, true); };
  }, [on]);
  return on ? 'calm' : '';
}
