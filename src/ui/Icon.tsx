/**
 * (3.28) 작은 UI 아이콘. 유니코드 기호(▸ ★ ⚙ ✕ 등)는 기기마다 글꼴이 달라 모양·크기가 들쭉날쭉하므로 직접 그린다.
 * 선 색은 글자색(currentColor)을 따른다.
 */
import type { CSSProperties } from 'react';

export type IconName = 'play' | 'gear' | 'star' | 'starOff' | 'back' | 'close' | 'check' | 'goal' | 'ether' | 'down' | 'lock';

const P: Record<IconName, JSX.Element> = {
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  play: <path d="M8 5l9 7-9 7z" fill="currentColor" stroke="none" />,
  gear: <>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9" />
    <circle cx="12" cy="12" r="6.6" />
  </>,
  star: <path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z" fill="currentColor" />,
  starOff: <path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z" />,
  back: <path d="M15 5l-7 7 7 7M8 12h12" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  goal: <path d="M12 4l8 8-8 8-8-8z" />,
  ether: <path d="M12 3l7 9-7 9-7-9z" fill="currentColor" stroke="none" />,
  down: <path d="M6 9l6 6 6-6" />,
};

export function Icon({ name, size = 16, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={2.2}
      strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', verticalAlign: '-0.15em', ...style }}>
      {P[name]}
    </svg>
  );
}
