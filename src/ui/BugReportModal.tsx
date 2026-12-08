/**
 * 문제 신고 창: 무슨 일이 있었는지 한 줄 적고 → 코드를 만들어 복사하거나 파일로 저장한다.
 * 코드에는 지금 전투 상태와 약 30초 전 상태, 편성, 화면 크기가 들어 있다 (세이브·토큰은 들어가지 않음).
 */
import { useState, type CSSProperties } from 'react';
import { encodeBugReport, type BugReport } from '../store/bugReport';

export function BugReportModal({ make, onClose }: { make: (note: string) => BugReport; onClose: () => void }) {
  const [note, setNote] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const build = async () => {
    setBusy(true);
    try { setCode(await encodeBugReport(make(note.trim()))); setMsg(null); }
    catch { setMsg('코드를 만들지 못했습니다.'); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!code) return;
    try { await navigator.clipboard.writeText(code); setMsg('복사했습니다. 대화창에 붙여 넣어 보내 주세요.'); }
    catch { setMsg('복사가 막혔습니다. [파일로 저장]을 써 주세요.'); }
  };
  const download = () => {
    if (!code) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    a.download = `astra-bug-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg('파일로 저장했습니다. 그 파일을 대화창에 첨부해 주세요.');
  };

  return (
    <div style={S.back} role="dialog" aria-modal aria-label="문제 신고">
      <div className="cut" style={S.box}>
        <h2 style={{ margin: 0, fontSize: 22 }}>문제 신고</h2>
        <p style={S.p}>무슨 일이 있었는지 짧게 적고 코드를 만드세요. 코드에는 지금 전투 상황(약 30초 전 포함)과 화면 크기가 들어갑니다. 세이브나 연동 토큰은 들어가지 않습니다.</p>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="예: 공성 전개한 보행기갑이 해제가 안 됨"
          style={S.ta} />
        {!code ? (
          <div style={S.row}>
            <button className="cbtn cut" style={S.btn} onClick={onClose}>닫기</button>
            <button className="cbtn cut" style={{ ...S.btn, boxShadow: 'inset 0 0 0 2px var(--accent)' }} disabled={busy} onClick={build}>
              {busy ? '만드는 중…' : '코드 만들기'}
            </button>
          </div>
        ) : (
          <>
            <p className="tnum" style={S.p}>코드 길이 {code.length.toLocaleString()}자</p>
            <div style={S.row}>
              <button className="cbtn cut" style={S.btn} onClick={copy}>코드 복사</button>
              <button className="cbtn cut" style={S.btn} onClick={download}>파일로 저장</button>
              <button className="cbtn cut" style={S.btn} onClick={onClose}>닫기</button>
            </div>
          </>
        )}
        {msg && <p role="status" style={{ ...S.p, color: 'var(--accent)' }}>{msg}</p>}
      </div>
    </div>
  );
}

const S = {
  back: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(12,12,10,0.7)', zIndex: 60 },
  box: { width: 'min(620px, 92vw)', display: 'grid', gap: 12, padding: '20px 24px', background: 'var(--panel)' },
  p: { margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--ink-dim)' },
  ta: { font: 'inherit', fontSize: 16, padding: 10, background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--line)', resize: 'vertical' },
  row: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  btn: { flex: 1, minWidth: 140, minHeight: 56 },
} satisfies Record<string, CSSProperties>;
