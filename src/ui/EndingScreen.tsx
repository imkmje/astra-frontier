/**
 * 결말 화면 (4.65): 7장 마지막 작전을 깬 뒤, 또는 기록 보관소에서 다시 본다.
 * 화면을 누르거나 [다음]으로 한 장씩 넘긴다.
 * 순서: 문이 닫히는 제목 → 세상의 그 뒤 → 주력 사령관의 그 뒤 → 방위대 명부 → 끝.
 * phase 4 는 문 대신 해가 떠오른다: 한 장 넘길 때마다 지평선의 해가 조금씩 올라온다.
 * phase 2 면 12장 「갈림길」 뒤의 페이즈 2 결말을, phase 3 이면 16장 「뿌리 심장」 뒤의 페이즈 3 결말을 같은 틀로 보여 준다.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { commanders } from '../data/registry';
import {
  COMMANDER_EPILOGUE, DEFAULT_EPILOGUE, WORLD_EPILOGUE,
  PHASE2_COMMANDER_EPILOGUE, PHASE2_DEFAULT_EPILOGUE, PHASE2_LAST_LINE, PHASE2_WORLD_EPILOGUE,
  PHASE3_COMMANDER_EPILOGUE, PHASE3_DEFAULT_EPILOGUE, PHASE3_LAST_LINE, PHASE3_WORLD_EPILOGUE,
  PHASE4_COMMANDER_EPILOGUE, PHASE4_DEFAULT_EPILOGUE, PHASE4_LAST_LINE, PHASE4_WORLD_EPILOGUE,
} from '../data/lore/ending';
import { Portrait, WIDE } from './Portrait';

interface Props { commanderId: string; onClose: () => void; /** 1: 페이즈 1 「봉인」(기본), 2: 페이즈 2 「귀환선」, 3: 페이즈 3 「땅 밑」, 4: 페이즈 4 「돌려주는 날」 */ phase?: 1 | 2 | 3 | 4 }

export function EndingScreen({ commanderId, onClose, phase = 1 }: Props) {
  const cmd = commanders.find((c) => c.id === commanderId) ?? commanders[0];
  const p2 = phase === 2;
  const p3 = phase === 3;
  const p4 = phase === 4;
  const WORLD = p4 ? PHASE4_WORLD_EPILOGUE : p3 ? PHASE3_WORLD_EPILOGUE : p2 ? PHASE2_WORLD_EPILOGUE : WORLD_EPILOGUE;
  const cmdText = p4 ? (PHASE4_COMMANDER_EPILOGUE[cmd.id] ?? PHASE4_DEFAULT_EPILOGUE) : p3 ? (PHASE3_COMMANDER_EPILOGUE[cmd.id] ?? PHASE3_DEFAULT_EPILOGUE)
    : p2 ? (PHASE2_COMMANDER_EPILOGUE[cmd.id] ?? PHASE2_DEFAULT_EPILOGUE) : (COMMANDER_EPILOGUE[cmd.id] ?? DEFAULT_EPILOGUE);
  // 0: 제목, 1..N: 세상, N+1: 사령관, N+2: 명부
  const last = WORLD.length + 2;
  const [step, setStep] = useState(0);
  const next = () => { if (step >= last) { sfx.ui('back'); onClose(); return; } sfx.ui('select'); setStep(step + 1); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const world = step >= 1 && step <= WORLD.length ? WORLD[step - 1] : null;
  const isCmd = step === WORLD.length + 1;
  const isRoll = step === last;

  // 페이즈 4: 해가 뜨는 정도 0~1
  const dawn = p4 ? step / last : 0;

  return (
    <div className="ending" style={p4 ? { ...S.root, background: '#07080d' } : S.root} role="dialog" aria-label="결말" onClick={next}>
      {p4 && (
        <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <div style={{ ...S.dawn, opacity: 0.1 + dawn * 0.9 }} />
          <div style={{ ...S.sun, transform: `translate(-50%, ${isCmd ? 46 : (1 - dawn) * 62 + 6}%)`, opacity: 0.35 + dawn * 0.65 }} />
          <div style={S.ground} />
        </div>
      )}
      {/* 하늘문 고리: 첫 장에서 닫힌다 */}
      <svg aria-hidden viewBox="0 0 200 200" style={{ ...S.ring, opacity: p4 ? (step === 0 ? 0.5 : 0) : step === 0 ? 0.55 : 0.16 }}>
        <circle cx="100" cy="100" r="86" fill="none" stroke="#f2e3b3" strokeWidth="1.4" strokeLinecap="round"
          className="ending-ring" pathLength={100} />
      </svg>

      <div key={step} className="ending-page" style={{ ...S.page, maxWidth: isCmd ? 1040 : p4 && isRoll ? 940 : 760, ...(p4 && isRoll ? S.scrim : null) }}>
        {step === 0 && (
          <>
            <span style={S.kicker}>{p4 ? '20장 · 돌려주는 날' : p3 ? '16장 · 선주의 방' : p2 ? '12장 · 문을 여는 자' : '7장 · 마지막 봉인'}</span>
            <h1 style={S.title}>{p4 ? '해가 떴다' : p3 ? '땅이 조용해졌다' : p2 ? '문이 다시 닫혔다' : '문이 닫혔다'}</h1>
            <p style={S.lead}>{p4
              ? '빛은 주인에게 돌아갔고, 문은 천 년 만에 손을 놓았다. 그날 벌판에 섰던 이들의 그 뒤 이야기.'
              : p3
              ? '뿌리는 시들고, 아래를 붙잡던 손은 이제 혼자가 아니다. 그날 굴 맨 아래에 섰던 이들의 그 뒤 이야기.'
              : p2
              ? '본국 함대는 돌아가고, 남기로 한 사람들은 남았다. 그날 닻 앞에 섰던 이들의 그 뒤 이야기.'
              : '신호는 다시 들리지 않는다. 그날 문 앞에 섰던 이들의 그 뒤 이야기.'}</p>
          </>
        )}
        {world && (
          <>
            <span style={S.kicker}>그 뒤의 이야기</span>
            <h2 style={S.h2}>{world.title}</h2>
            <p style={{ ...S.p, whiteSpace: 'pre-line' }}>{world.text}</p>
          </>
        )}
        {isCmd && (
          <div style={S.cmdWrap}>
            {WIDE.has(cmd.id)
              ? <img src={`./portraits/wide/${cmd.id}.webp`} alt="" draggable={false} style={{ ...S.wide, boxShadow: `0 0 0 1.5px ${cmd.themeColor}88` }} />
              : <Portrait id={cmd.id} color={cmd.themeColor} size={168} />}
            <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
              <span style={S.kicker}>그리고, {cmd.name}</span>
              <h2 style={{ ...S.h2, color: cmd.themeColor }}>{cmd.title}</h2>
              <p style={S.p}>{cmdText}</p>
            </div>
          </div>
        )}
        {isRoll && (
          <>
            <span style={S.kicker}>{p4 ? '해 뜨는 쪽을 보며 적은 이름' : p3 ? '굴 입구 등불 아래 적은 이름' : p2 ? '일곱째 닻에 새긴 이름' : '새 개척민 명부'}</span>
            <h2 style={S.h2}>제7개척 방위대</h2>
            <ul style={S.roll}>
              {commanders.map((c) => (
                <li key={c.id} style={S.rollItem}>
                  <Portrait id={c.id} color={c.themeColor} size={44} />
                  <span style={{ fontWeight: c.id === cmd.id ? 700 : 500, color: c.id === cmd.id ? c.themeColor : 'var(--ink)' }}>{c.name}</span>
                </li>
              ))}
            </ul>
            {p4 ? (
              <>
                <p style={{ ...S.lead, marginTop: 4 }}>그리고 문이었던 모든 이들. 페이즈 4 「돌려주는 날」 끝.</p>
                <p style={{ ...S.p, marginTop: 2, textAlign: 'center' }}><b style={{ color: '#f2e3b3' }}>{PHASE4_LAST_LINE.who}</b> 「{PHASE4_LAST_LINE.text}」</p>
              </>
            ) : p3 ? (
              <>
                <p style={{ ...S.lead, marginTop: 4 }}>그리고 아래에서 함께 붙잡는 이웃들. 페이즈 3 「땅 밑」 끝.</p>
                <p style={{ ...S.p, marginTop: 2, textAlign: 'center' }}><b style={{ color: '#f2e3b3' }}>{PHASE3_LAST_LINE.who}</b> 「{PHASE3_LAST_LINE.text}」</p>
              </>
            ) : p2 ? (
              <>
                <p style={{ ...S.lead, marginTop: 4 }}>그리고 이 별에 남기로 한 연합 사람들. 페이즈 2 「귀환선」 끝.</p>
                <p style={{ ...S.p, marginTop: 2, textAlign: 'center' }}><b style={{ color: '#f2e3b3' }}>{PHASE2_LAST_LINE.who}</b> 「{PHASE2_LAST_LINE.text}」</p>
              </>
            ) : (
              <>
                <p style={{ ...S.lead, marginTop: 4 }}>그리고 이 행성의 모든 이웃. 페이즈 1 「봉인」 끝.</p>
                <p style={{ ...S.p, marginTop: 2 }}>몇 해 뒤, 하늘에 본국 함대가 뜬다. 작전 목록에 <b>페이즈 2 「귀환선」</b>이 열렸습니다.</p>
              </>
            )}
          </>
        )}
      </div>

      <footer style={S.foot} onClick={(e) => e.stopPropagation()}>
        <span style={S.count} className="tnum">{step + 1} / {last + 1}</span>
        <button className="cbtn cut" style={S.btn} onClick={() => { sfx.ui('back'); onClose(); }}>{isRoll ? '닫기' : '건너뛰기'}</button>
        {!isRoll && <button className="cta" style={S.btn} onClick={next}>다음</button>}
      </footer>
    </div>
  );
}

const S: Record<string, CSSProperties> = {
  root: {
    position: 'fixed', inset: 0, zIndex: 80, background: 'radial-gradient(ellipse at 50% 30%, #1c1a16 0%, #08090b 70%)',
    color: 'var(--ink)', display: 'grid', gridTemplateRows: '1fr auto', placeItems: 'center', overflow: 'hidden', cursor: 'pointer',
    padding: 'max(16px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
  },
  // 페이즈 4 해돋이: 하늘 번짐 · 해 · 지평선. 글자가 읽히도록 가운데는 어둡게 눌러 둔다
  dawn: { position: 'absolute', inset: 0, transition: 'opacity 1.6s', background: 'radial-gradient(ellipse 90% 70% at 50% 104%, #ffb45a 0%, #c4562c 26%, #4a2440 55%, transparent 82%)' },
  sun: { position: 'absolute', left: '50%', bottom: 0, width: 'min(46vh, 46vw)', aspectRatio: '1', borderRadius: '50%', transition: 'transform 1.8s cubic-bezier(.2,.7,.2,1), opacity 1.6s', background: 'radial-gradient(circle, #fff6dc 0%, #ffd890 46%, #ff9a40 68%, rgba(255,140,50,0.25) 70%, transparent 72%)', boxShadow: '0 0 140px 50px rgba(255,150,60,0.35)' },
  scrim: { background: 'rgba(8,7,12,0.74)', borderRadius: 14, padding: '14px 24px 16px', width: 'auto' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '15%', background: 'linear-gradient(#1a1016 0%, #0a080c 60%)', borderTop: '1px solid rgba(255,190,120,0.5)' },
  ring: { position: 'absolute', width: 'min(78vh, 78vw)', height: 'min(78vh, 78vw)', left: '50%', top: '46%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', transition: 'opacity .8s' },
  page: { position: 'relative', display: 'grid', gap: 14, justifyItems: 'center', textAlign: 'center', maxWidth: 760, width: '100%' },
  kicker: { fontSize: 15, color: '#f2e3b3', letterSpacing: '0.02em' },
  title: { margin: 0, fontSize: 'clamp(40px, 6vw, 64px)', fontWeight: 800, letterSpacing: '-0.01em' },
  lead: { margin: 0, fontSize: 18, color: 'var(--ink-dim)', lineHeight: 1.6 },
  h2: { margin: 0, fontSize: 30, fontWeight: 700 },
  p: { margin: 0, fontSize: 20, lineHeight: 1.75, maxWidth: '36em', wordBreak: 'keep-all', textAlign: 'left' },
  cmdWrap: { display: 'grid', gridTemplateColumns: 'auto minmax(300px, 1fr)', gap: 28, alignItems: 'center', textAlign: 'left', justifyItems: 'start', width: '100%', maxWidth: 980 },
  wide: { width: 'min(44vw, 500px)', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 6, display: 'block' },
  roll: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px 14px', width: 'min(92vw, 880px)' },
  rollItem: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, minWidth: 0, whiteSpace: 'nowrap' },
  foot: { position: 'relative', display: 'flex', gap: 10, alignItems: 'center', justifySelf: 'end', cursor: 'default' },
  count: { color: 'var(--faint)', fontSize: 14, marginRight: 6 },
  btn: { minHeight: 52, minWidth: 120 },
};
