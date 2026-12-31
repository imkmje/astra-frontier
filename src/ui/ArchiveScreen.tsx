/**
 * 기록 보관소 (4.59): 세계관·인물·옛 기록. 작전을 처음 깰 때마다 항목이 열린다.
 * 왼쪽: 종류별 목록(잠긴 항목은 어느 작전에서 열리는지만 보인다). 오른쪽: 고른 항목 본문.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { FieldPhoto } from './FieldPhoto';
import { ScreenHeader } from './ScreenHeader';
import { CODEX, CODEX_KINDS, codexUnlocked, type CodexKind } from '../data/lore/codex';
import { missions } from '../data/registry';
import { PHASES } from '../data/chapters';
import type { SaveData } from '../engine/types';
import { endingUnlocked, phase2EndingUnlocked, phase3EndingUnlocked, phase4EndingUnlocked } from '../data/lore/ending';
import { EndingScreen } from './EndingScreen';

interface Props { save: SaveData; onBack: () => void }

/** 이야기 네 부분의 이름 (봉인 · 귀환선 · 땅 밑 · 문 너머) */
const sagaPart = (n: number) => PHASES[n - 1].name.split(' · ')[1];
const missionName = (id: string) => missions.find((m) => m.id === id)?.name ?? id;

export function ArchiveScreen({ save, onBack }: Props) {
  const [kind, setKind] = useState<CodexKind>('세력');
  // 0: 닫힘, 1: 페이즈 1 결말, 2: 페이즈 2 결말
  const [ending, setEnding] = useState<0 | 1 | 2 | 3 | 4>(0);
  const canEnding = endingUnlocked(save.missions);
  const canEnding2 = phase2EndingUnlocked(save.missions);
  const canEnding3 = phase3EndingUnlocked(save.missions);
  const canEnding4 = phase4EndingUnlocked(save.missions);
  const open = useMemo(() => new Set(CODEX.filter((e) => codexUnlocked(e, save.missions)).map((e) => e.id)), [save.missions]);
  const list = CODEX.filter((e) => e.kind === kind);
  const firstOpen = list.find((e) => open.has(e.id))?.id;
  const [pick, setPick] = useState<string | undefined>(firstOpen);
  const cur = CODEX.find((e) => e.id === pick && e.kind === kind && open.has(e.id)) ?? CODEX.find((e) => e.id === firstOpen);

  const changeKind = (k: CodexKind) => {
    setKind(k);
    setPick(CODEX.find((e) => e.kind === k && open.has(e.id))?.id);
  };

  return (
    <div className="screen-in" style={S.root}>
      <ScreenHeader title="기록 보관소" onBack={onBack}
        tabs={CODEX_KINDS.map((k) => [k, k] as [CodexKind, string])} tab={kind} onTab={changeKind}
        right={<>
          {canEnding && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 14 }}>
            <span style={{ marginRight: 4 }}>결말</span>
            {([1, 2, 3, 4] as const).filter((n) => [canEnding, canEnding2, canEnding3, canEnding4][n - 1]).map((n) => (
              <button key={n} className="cbtn cut" style={S.endBtn} aria-label={`「${sagaPart(n)}」 결말 다시 보기`} onClick={() => setEnding(n)}>{canEnding2 ? sagaPart(n) : '다시 보기'}</button>
            ))}
          </span>}
          열린 기록 <b className="tnum">{open.size}</b>/ {CODEX.length}
        </>} />
      {ending !== 0 && <EndingScreen commanderId={save.loadout.mainCommanderId} phase={ending} onClose={() => setEnding(0)} />}
      <div style={S.body}>
        <ul style={S.list} aria-label={`${kind} 목록`}>
          {list.map((e) => {
            const on = open.has(e.id);
            const sel = cur?.id === e.id;
            return (
              <li key={e.id}>
                <button className={`cbtn cut${on ? '' : ' locked-row'}`} disabled={!on} aria-pressed={sel} onClick={() => setPick(e.id)}
                  style={{ ...S.item, boxShadow: sel ? 'inset 3px 0 0 var(--accent)' : undefined, opacity: on ? 1 : 0.76 }}>
                  <span style={S.itemTitle}>{on ? e.title : '잠긴 기록'}</span>
                  {!on && <span style={S.dim}>「{missionName(e.unlock)}」 작전을 깨면 열림</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <article className="cut" style={S.page} aria-live="polite">
          {cur && open.has(cur.id)
            ? <>
                <header className={`cx-head${cur.faces ? ' faced' : ''}`}>
                  <FieldPhoto id={cur.art ?? (cur.unlock === 'start' ? missions[0].id : cur.unlock)} />
                  {cur.faces && <span className={`cx-faces${cur.faces.length === 1 ? ' one' : ''}`} aria-hidden>{cur.faces.map((f) => <img key={f} src={`./portraits/${f}.webp`} alt="" draggable={false} />)}</span>}
                  <div><span style={S.kind}>{cur.kind}</span><h2 style={S.h2}>{cur.title}</h2></div>
                  {cur.unlock !== 'start' && <small>「{missionName(cur.unlock)}」에서 얻은 기록</small>}
                </header>
                <div className="cx-body">{cur.body.split('\n\n').map((p, i) => <p key={i} style={S.p}>{p}</p>)}</div>
              </>
            : <p style={{ ...S.p, padding: 28, color: 'var(--ink-dim)' }}>아직 열린 기록이 없습니다. 이야기 작전을 깨면 이곳에 기록이 하나씩 쌓입니다.</p>}
        </article>
      </div>
    </div>
  );
}

const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' },
  endBtn: { minHeight: 44, minWidth: 44, padding: '0 10px', fontWeight: 600 },
  body: { flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(240px, 0.8fr) minmax(0, 2fr)', gap: 20, padding: '16px 20px 20px' },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6, alignContent: 'start', overflowY: 'auto', touchAction: 'pan-y', minHeight: 0 },
  item: { width: '100%', display: 'grid', gap: 2, justifyItems: 'start', alignContent: 'center', textAlign: 'left', minHeight: 52, padding: '8px 14px' },
  itemTitle: { fontSize: 15, fontWeight: 600 },
  dim: { color: 'var(--ink-dim)', fontSize: 12 },
  page: { minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', background: 'var(--panel)', padding: 0 },
  kind: { fontSize: 13, color: 'var(--ink-dim)' },
  h2: { margin: '2px 0 0', fontSize: 30, lineHeight: 1.2 },
  p: { margin: '0 0 14px', fontSize: 16, lineHeight: 1.8, color: '#ddd6c4', whiteSpace: 'pre-line', wordBreak: 'keep-all' },
} satisfies Record<string, CSSProperties>;
