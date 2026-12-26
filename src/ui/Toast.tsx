/**
 * 4.40 떠 있는 알림: 화면 위쪽에 잠깐 떴다가 저절로 사라진다.
 * 문서 흐름 밖(position: fixed)이라 알림이 떠도 아래 버튼이 밀려 내려가지 않는다 → 같은 버튼을 연타할 수 있다.
 */
import { useEffect, useState } from 'react';
import { endDot } from './endDot';

export interface ToastMsg { text: string; id: number; tone?: 'ok' | 'bad' }

let seq = 0;
/** 같은 글이 다시 와도 새로 떠오르게 매번 다른 번호를 붙인다 */
export function toast(text: string, tone: ToastMsg['tone'] = 'ok'): ToastMsg { return { text, id: ++seq, tone }; }

export function Toast({ msg, onDone, ms = 2400 }: { msg: ToastMsg | null; onDone: () => void; ms?: number }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!msg) return;
    setLeaving(false);
    const a = setTimeout(() => setLeaving(true), ms);
    const b = setTimeout(onDone, ms + 220);
    return () => { clearTimeout(a); clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg?.id]);
  if (!msg) return null;
  return (
    <div className="toast-wrap" aria-live="polite">
      <button key={msg.id} type="button" role="status" className={`toast ${msg.tone ?? 'ok'}${leaving ? ' out' : ''}`} onClick={onDone}>
        {endDot(msg.text)}
      </button>
    </div>
  );
}
