/** 「판 기록 복사」 줄. 돌아보기의 맨 아래에 선다. 복사가 막힌 기기에서는 골라서 복사할 수 있는 글 칸을 보여 준다 (본편 BugReportModal 과 같은 방식) */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { ArenaLog } from '../engine/types';
import { sfx } from '../audio/sfx';
import { lastDiary } from './diarytext';
import { Panel } from './Panel';

export function DiaryCopy({ text, say, note, className = 'ar-btn', name = '판 기록' }: { /** 무엇을 복사하나: 단추와 창의 이름 */ name?: string; text: () => string; say: (msg: string) => void; /** 주면 단추 곁에 안내 글을 함께 둔 한 줄이 된다 (빈 글이면 처음 안내) */ note?: string; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const copy = async () => {
    const t = text(); sfx.ui('confirm');
    try { await navigator.clipboard.writeText(t); say('복사했습니다. 대화창에 붙여 넣어 보내 주세요.'); }
    catch { setOpen(t); }
  };
  const button = <button className={note === undefined ? className : 'ar-btn low'} onClick={() => { void copy(); }}>{name} 복사</button>;
  return (
    <>
      {note === undefined ? button : <div className="ar-last">{button}<small role="status">{note}</small></div>}
      {open !== null && createPortal(
        <Panel title={name} width={860} className="ar-diary" onClose={() => setOpen(null)}>
          <p>복사가 막혔습니다. 아래 글을 모두 골라 복사한 뒤 대화창에 붙여 넣어 보내 주세요.</p>
          <textarea readOnly value={open} aria-label={`${name} 글`} ref={(t) => { t?.focus({ preventScroll: true }); t?.setSelectionRange(0, open.length); }} />
        </Panel>, document.body)}
    </>
  );
}

/** 이 기기의 마지막 판 기록이 이 전적의 것이면 그 글. 아니면 null */
export function diaryOfLog(l: ArenaLog, name: string, map: string): string | null {
  const d = lastDiary(), t = `${Math.floor(l.t / 60)}:${String(Math.floor(l.t % 60)).padStart(2, '0')}`;
  return d && d.head === `${name}, ${map}, ${l.w ? '승리' : '패배'}, ${t}` ? d.text : null;
}
/** 돌아보기로 열 수 없는 마지막 판(끝내지 않은 판, 관문)의 기록. 전적 표 아래에 둔다 */
export function LastDiaryRow() {
  const [last] = useState(lastDiary), [msg, setMsg] = useState('');
  if (!last) return null;
  return <div className="ar-last"><span><b>마지막 판</b> {last.head}<small role="status">{msg || '이 판의 피해와 골드를 글로 복사해 보낼 수 있습니다.'}</small></span><DiaryCopy text={() => last.text} say={setMsg} className="ar-btn low" /></div>;
}
