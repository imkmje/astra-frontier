/** 기기 연동: 지금 어떤지 알리는 한 줄(기록 창, 설정, 멈춤 창)과, 켜고 끄는 창 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { TOKEN_CREATE_URL } from '../store/cloudSync';
import { Sure } from './DrillPanel';
import { Show } from './motion';
import { syncArena } from './record';
import { linkSync, unlinkSync } from './synclink';
import { syncLook, whenWord, type SyncLook } from './syncnote';
import './sync.css';

type Busy = '' | '맞추는 중' | '연결하는 중';
function Line({ look, busy }: { look: SyncLook; busy: Busy }) {
  if (!look.on) return <p role="status"><b>기기 연동: {busy || '꺼짐'}</b> {!busy && '전적과 진행이 이 기기에만 남습니다.'}</p>;
  return <p role="status"><b>기기 연동: {busy || (look.fail ? '실패' : '켜짐')}</b> {!busy && look.fail ? `${look.fail} ` : ''}{look.at ? `마지막으로 맞춘 때: ${whenWord(look.at)}` : '아직 맞춘 적이 없습니다.'}</p>;
}
const tone = (look: SyncLook, busy: Busy) => (!look.on ? 'off' : look.fail && !busy ? 'bad' : 'on');

/** auto: 나타날 때 한 번 맞춘다. onDone: 맞추고 나서 (전적을 다시 읽게) */
export function SyncRow({ auto, onDone }: { auto?: boolean; onDone?: () => void }) {
  const [look, setLook] = useState(syncLook), [busy, setBusy] = useState<Busy>(''), [open, setOpen] = useState(false), live = useRef(false);
  const run = useCallback(async (word: Busy, job: () => Promise<string | null>): Promise<string | null> => {
    setBusy(word); const said = await job();
    if (live.current) { setBusy(''); setLook(syncLook()); onDone?.(); }
    return said;
  }, [onDone]);
  const match = useCallback(() => { void run('맞추는 중', () => syncArena().then(() => null)); }, [run]);
  useEffect(() => { live.current = true; if (auto && syncLook().on) match(); return () => { live.current = false; }; }, [auto, match]);
  return (
    <div className={`sy-row ${tone(look, busy)}`}>
      <Line look={look} busy={busy} />
      {look.on && <button className="ar-btn" disabled={!!busy} onClick={() => { sfx.ui('select'); match(); }}>지금 맞추기</button>}
      <button className="ar-btn" onClick={() => { sfx.ui('open'); setOpen(true); }}>{look.on ? '연동 관리' : '연동 켜기'}</button>
      {createPortal(<Show>{open && <SyncBox look={look} busy={busy} onMatch={match} onLink={(t) => run('연결하는 중', () => linkSync(t))} onOff={() => { unlinkSync(); setLook(syncLook()); }} onClose={() => { sfx.ui('back'); setOpen(false); }} />}</Show>, document.body)}
    </div>
  );
}

function SyncBox({ look, busy, onMatch, onLink, onOff, onClose }: { look: SyncLook; busy: Busy; onMatch: () => void; onLink: (token: string) => Promise<string | null>; onOff: () => void; onClose: () => void }) {
  const [token, setToken] = useState(''), [bad, setBad] = useState('');
  // Esc 는 이 창만 닫는다. 밑의 창과 멈춘 판에는 닿지 않는다
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) onClose(); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [onClose]);
  const link = async () => { if (busy || !token.trim()) return; sfx.ui('confirm'); setBad(''); const t = token; setToken(''); setBad(await onLink(t) ?? ''); };
  return (
    <div className="ar-modal sy" onClick={(e) => { e.stopPropagation(); onClose(); }}><div role="dialog" aria-label="기기 연동" onClick={(e) => e.stopPropagation()}>
      <h2>기기 연동</h2>
      <div className={`sy-row ${tone(look, busy)}`}><Line look={look} busy={busy} /></div>
      {look.on ? <>
        <p>첫 화면을 열거나 돌아올 때와 판이 끝날 때, 이 기기의 전적과 다른 기기의 전적을 합칩니다. 본편의 진행도 함께 합쳐집니다. 하던 판은 옮겨지지 않습니다.</p>
        <p>다른 기기에서도 같은 토큰을 한 번 넣으면 이어집니다.</p>
        <div className="ar-row"><Sure className="ar-btn" label="연결 해제" ask="정말 끊을까요? 전적은 남습니다" onYes={() => { sfx.ui('back'); onOff(); }} /><button className="ar-btn" disabled={!!busy} onClick={() => { sfx.ui('select'); onMatch(); }}>지금 맞추기</button><button className="ar-btn main" onClick={onClose}>닫기</button></div>
      </> : <>
        <ol>
          <li>「토큰 만들기」를 누르면 깃허브(GitHub)의 쪽이 열립니다. 로그인한 뒤 맨 아래 「Generate token」 단추를 누르고, 나온 긴 글자를 복사합니다. github_pat_ 으로 시작합니다. 토큰은 저장해 둔 곳을 여는 열쇠입니다.</li>
          <li>아래 칸에 붙여 넣고 「연결」을 누릅니다. 본편에서 이미 켠 기기는 다시 하지 않아도 됩니다.</li>
          <li>다른 기기에서도 같은 토큰을 넣으면 이어집니다. 토큰은 메모 앱에 적어 두고 남에게 보여 주지 마세요.</li>
        </ol>
        <form onSubmit={(e) => { e.preventDefault(); void link(); }}>
          {/* 길게 눌러 붙여 넣는 차림표가 뜨도록, 문서가 막아 둔 것을 여기서만 푼다 */}
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} onContextMenu={(e) => e.nativeEvent.stopPropagation()} placeholder="토큰 붙여 넣기" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="토큰" />
          <button className="ar-btn main" type="submit" disabled={!!busy || !token.trim()}>연결</button>
        </form>
        {bad && <p className="sy-bad" role="alert">{bad}</p>}
        <div className="ar-row"><a className="ar-btn" href={TOKEN_CREATE_URL} target="_blank" rel="noreferrer">토큰 만들기</a><button className="ar-btn" onClick={onClose}>닫기</button></div>
      </>}
    </div></div>
  );
}
