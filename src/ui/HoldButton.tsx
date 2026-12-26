/**
 * 짧게 누르면 onTap, 0.4초 길게 누르면 onHold.
 * 누르는 동안 아래쪽 막대가 차올라 "길게 누르는 중"임을 보여 준다.
 * (손가락이 12px 이상 움직이면 취소 — 독 위를 쓸고 지나가는 터치를 무시)
 */
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { KeyHint } from './KeyHint';
import { KEY_ACTIONS, type KeyAction } from './keybinds';

const ACTION_IDS = new Set<string>(KEY_ACTIONS.map((a) => a.id));
/** 버튼 아래 줄 글자를 가리지 않게 왼쪽 위 구석에 작게 */
const CORNER: CSSProperties = { top: 2, left: 2, right: 'auto', bottom: 'auto', fontSize: 10, lineHeight: '13px', minWidth: 14 };

export const HOLD_MS = 400;
const SLOP = 12;

interface Props {
  onTap: () => void;
  onHold: () => void;
  style?: CSSProperties;
  className?: string;
  ariaLabel?: string;
  ariaPressed?: boolean;
  /** 4.6 전투 화면 상태 표시: on(켜짐·고름) / sel(부대 선택) / ready(쓸 수 있음) / aim(조준 중) / warn */
  state?: string;
  /** 4.46 키보드 단축키가 이 버튼을 찾을 때 쓰는 이름 (4.76: 단축키 동작이면 구석에 키 표시도 붙는다) */
  keyId?: string;
  /** 4.76 키 표시 위치 바꾸기 (둥근 버튼 등) */
  keyHintStyle?: CSSProperties;
  children: ReactNode;
}

export function HoldButton({ onTap, onHold, style, className, ariaLabel, ariaPressed, state, keyId, keyHintStyle, children }: Props) {
  const [holding, setHolding] = useState(false);
  const st = useRef<{ timer: number; x: number; y: number; fired: boolean; id: number; at: number } | null>(null);

  const clear = () => {
    if (st.current) clearTimeout(st.current.timer);
    st.current = null;
    setHolding(false);
  };

  return (
    <button
      className={className}
      style={{ ...style, position: 'relative', overflow: 'hidden' }}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      data-st={state}
      data-key={keyId}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        clear();
        const timer = window.setTimeout(() => {
          if (!st.current) return;
          st.current.fired = true;
          setHolding(false);
          navigator.vibrate?.(15);
          onHold();
        }, HOLD_MS);
        st.current = { timer, x: e.clientX, y: e.clientY, fired: false, id: e.pointerId, at: e.timeStamp };
        setHolding(true);
      }}
      onPointerMove={(e) => {
        const c = st.current;
        if (c && c.id === e.pointerId && Math.hypot(e.clientX - c.x, e.clientY - c.y) > SLOP) clear();
      }}
      onPointerUp={(e) => {
        const c = st.current;
        if (!c || c.id !== e.pointerId) return;
        // 5.136 화면이 버벅여 알람이 늦게 울려도, 손가락이 실제로 눌려 있던 시간으로 가른다
        const fired = c.fired, held = e.timeStamp - c.at >= HOLD_MS;
        clear();
        if (fired) return;
        if (held) onHold(); else onTap();
      }}
      onPointerCancel={clear}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') clear(); }}
      // 키보드(Enter/Space)로 누른 경우만 click 으로 처리 (포인터는 위에서 처리)
      onClick={(e) => { if (e.detail === 0) onTap(); }}
    >
      {children}
      {keyId && ACTION_IDS.has(keyId) && <KeyHint action={keyId as KeyAction} style={{ ...CORNER, ...keyHintStyle }} />}
      <span aria-hidden style={{
        position: 'absolute', left: 0, bottom: 0, height: 4, background: '#fff', opacity: 0.85, pointerEvents: 'none',
        width: holding ? '100%' : '0%', transition: holding ? `width ${HOLD_MS}ms linear` : 'none',
      }} />
    </button>
  );
}
