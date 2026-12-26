/** 4.46 버튼 구석의 작은 단축키 표시. 키보드를 쓴 적이 있을 때만 보인다 */
import { useSyncExternalStore } from 'react';
import { keyboardSeen, keyShort, keys, subscribeKeyboard, type KeyAction } from './keybinds';

export function KeyHint({ action, style }: { action: KeyAction; style?: React.CSSProperties }) {
  const seen = useSyncExternalStore(subscribeKeyboard, keyboardSeen);
  const code = keys()[action];
  if (!seen || !code) return null;
  return (
    <span aria-hidden className="tnum keyhint" style={{
      position: 'absolute', right: 3, bottom: 5, minWidth: 16, padding: '0 3px', borderRadius: 3, fontSize: 11, fontWeight: 700,
      lineHeight: '15px', textAlign: 'center', color: '#d9d4c6', background: 'rgba(10,12,12,0.78)', boxShadow: 'inset 0 0 0 1px rgba(214,224,232,.25)',
      pointerEvents: 'none', zIndex: 3, ...style,
    }}>{keyShort(code)}</span>
  );
}
