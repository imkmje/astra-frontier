/** 「판 기록 복사」 단추. 복사가 막힌 기기에서는 골라서 복사할 수 있는 글 칸을 보여 준다 (본편 BugReportModal 과 같은 방식) */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { lastDiary } from './diarytext';

export function DiaryCopy({ text, say, className = 'ar-btn' }: { text: () => string; say: (msg: string) => void; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const copy = async () => {
    const t = text(); sfx.ui('confirm');
    try { await navigator.clipboard.writeText(t); say('복사했습니다. 대화창에 붙여 넣어 보내 주세요.'); }
    catch { setOpen(t); }
  };
  return (
    <>
      <button className={className} onClick={() => { void copy(); }}>판 기록 복사</button>
      {open !== null && createPortal(
        <div className="ar-modal ar-diary" onClick={(e) => { e.stopPropagation(); setOpen(null); }}><div className="ar-result" role="dialog" aria-label="판 기록" onClick={(e) => e.stopPropagation()}>
          <h2>판 기록</h2>
          <p>복사가 막혔습니다. 아래 글을 모두 골라 복사한 뒤 대화창에 붙여 넣어 보내 주세요.</p>
          <textarea readOnly value={open} aria-label="판 기록 글" ref={(t) => { t?.focus({ preventScroll: true }); t?.setSelectionRange(0, open.length); }} />
          <div className="ar-row"><button className="ar-btn main" onClick={() => setOpen(null)}>닫기</button></div>
        </div></div>, document.body)}
    </>
  );
}

/** 전적 위에 두는 한 줄: 이 기기에서 한 마지막 판 */
export function LastDiaryRow() {
  const [last] = useState(lastDiary), [msg, setMsg] = useState('');
  if (!last) return null;
  return <div className="ar-last"><span><b>마지막 판</b> {last.head}<small role="status">{msg || '한 판의 피해와 골드를 글로 복사해 보낼 수 있습니다.'}</small></span><DiaryCopy text={() => last.text} say={setMsg} /></div>;
}
