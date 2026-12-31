/** 기기 연동(GitHub 토큰) 패널 + 세이브 코드(복사·붙여넣기) 백업 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import { progression, researchNodes } from '../data/registry';
import type { SaveData } from '../engine/types';
import {
  connect as ghConnect, loadSyncConfig, saveSyncConfig, SyncError, syncOnce, TOKEN_CREATE_URL, type SyncConfig,
} from '../store/cloudSync';
import { keepDeviceChoices, mergeSaves, sameProgress } from '../store/mergeSave';
import { exportSaveJson } from '../store/saveManager';

type Status = { kind: 'off' | 'busy' | 'ok' | 'error'; message?: string };

export interface CloudSync {
  config: SyncConfig | null;
  status: Status;
  schedule: () => void;
  runNow: () => void;
  connect: (token: string) => Promise<void>;
  disconnect: () => void;
}

export function useCloudSync(
  saveRef: MutableRefObject<SaveData>,
  onMerged: (s: SaveData) => void,
  reconcile: (s: SaveData) => SaveData,
): CloudSync {
  const [config, setConfig] = useState<SyncConfig | null>(() => loadSyncConfig());
  const [status, setStatus] = useState<Status>({ kind: config ? 'busy' : 'off' });
  const cfgRef = useRef(config);
  const busy = useRef(false);
  const again = useRef(false);
  /** 이번에 앱을 연 뒤 한 번이라도 동기화했는가 */
  const synced = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const cb = useRef({ onMerged, reconcile });
  cb.current = { onMerged, reconcile };

  const run = useCallback(async () => {
    const c = cfgRef.current;
    if (!c) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    setStatus({ kind: 'busy' });
    const first = !synced.current;
    try {
      const merge = (a: SaveData, b: SaveData) => cb.current.reconcile(mergeSaves(a, b, researchNodes));
      const base = saveRef.current;
      // 편성(사령관·부관·아군)과 교리(4.27.1)는 지금 손에 든 기기의 선택을 따른다. 기기 시계가 어긋나 다른 기기의 예전 선택이
      // '더 최신'으로 판정되면 고를 때마다 되돌아가 버린다. 다른 기기의 편성은 앱을 처음 열 때만 받아 온다.
      const keepLoadout = (x: SaveData, from: SaveData) => (first ? x : cb.current.reconcile(keepDeviceChoices(x, from)));
      const r = await syncOnce(c, base, {
        maxLevel: progression.maxCommanderLevel,
        merge: (a, b) => keepLoadout(merge(a, b), a),
        same: sameProgress,
      });
      if (cfgRef.current) { // 도중에 연결 해제했으면 반영하지 않음
        synced.current = true;
        let next = r.save;
        // 내려받는 동안 이 기기에서 바뀐 것(사령관을 또 골랐다 등)이 있으면 덮어쓰지 않고 한 번 더 합친다
        const cur = saveRef.current;
        if (cur !== base) { next = cb.current.reconcile(keepDeviceChoices(merge(cur, next), cur)); again.current = true; } // 내려받는 사이 고른 것은 처음 동기화여도 지킨다
        if (!sameProgress(next, cur) || next.loadout.mainCommanderId !== cur.loadout.mainCommanderId || next.loadout.deputyId !== cur.loadout.deputyId || next.loadout.allyId !== cur.loadout.allyId) cb.current.onMerged(next);
        cfgRef.current = r.config;
        saveSyncConfig(r.config);
        setConfig(r.config);
        setStatus({ kind: 'ok' });
      }
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof SyncError ? e.message : '알 수 없는 오류로 동기화하지 못했습니다.' });
    } finally {
      busy.current = false;
      if (again.current) { again.current = false; void run(); }
    }
  }, [saveRef]);

  const schedule = useCallback(() => {
    if (!cfgRef.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void run(), 1500);
  }, [run]);

  useEffect(() => {
    void run(); // 시작할 때 한 번
    const onVis = () => { if (!document.hidden) void run(); }; // 다른 기기에서 하다가 돌아왔을 때
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onVis);
      window.clearTimeout(timer.current);
    };
  }, [run]);

  const connect = async (token: string) => {
    setStatus({ kind: 'busy' });
    try {
      const c = await ghConnect(token, saveRef.current);
      cfgRef.current = c;
      saveSyncConfig(c);
      setConfig(c);
      await run();
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof SyncError ? e.message : '연결하지 못했습니다.' });
    }
  };

  const disconnect = () => {
    cfgRef.current = null;
    saveSyncConfig(null);
    setConfig(null);
    setStatus({ kind: 'off' });
  };

  return { config, status, schedule, runNow: () => void run(), connect, disconnect };
}

const hhmm = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function SyncPanel({ sync }: { sync: CloudSync }) {
  const [token, setToken] = useState('');
  const { config, status } = sync;
  const statusText = status.kind === 'busy' ? '동기화 중…'
    : status.kind === 'error' ? status.message
    : config ? `연결됨 · 마지막 동기화 ${hhmm(config.lastSyncAt)}` : '연결 안 됨 (이 기기에만 저장)';
  const color = status.kind === 'error' ? '#ff6b6b' : config && status.kind === 'ok' ? '#7ddc8c' : '#a5afbe';

  return (
    <div style={S.box}>
      <h3 style={S.h3}>기기 연동</h3>
      <div style={{ color, fontSize: 14 }} role="status">{statusText}</div>
      {config ? (
        <>
          <p style={S.p}>게임을 열 때, 전투가 끝날 때, 다른 앱에 갔다 돌아올 때 자동으로 맞춥니다. 두 기기의 진행은 합쳐지고 사라지지 않습니다.</p>
          <div style={S.row}>
            <button style={S.btn} onClick={sync.runNow} disabled={status.kind === 'busy'}>지금 동기화</button>
            <button style={S.btn} onClick={() => { if (confirm('이 기기의 연동을 끊을까요? 진행은 이 기기에 그대로 남습니다.')) sync.disconnect(); }}>연결 해제</button>
          </div>
        </>
      ) : (
        <>
          <ol style={S.ol}>
            <li>「토큰 만들기」를 누르면 GitHub 페이지가 열립니다(로그인 필요). 이름과 권한이 이미 채워져 있으니 맨 아래 <b>Generate token</b> 을 누르고, 나온 글자(github_pat_로 시작)를 복사하세요.</li>
            <li>아래 칸에 붙여 넣고 「연결」.</li>
            <li>다른 기기에서도 같은 토큰을 붙여 넣으면 진행이 이어집니다. 토큰은 메모 앱에 보관하고 남에게 보여 주지 마세요.</li>
          </ol>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…"
            autoComplete="off" autoCapitalize="off" spellCheck={false} style={S.input} aria-label="GitHub 토큰" />
          <div style={S.row}>
            <a href={TOKEN_CREATE_URL} target="_blank" rel="noreferrer" style={{ ...S.btn, display: 'inline-grid', placeItems: 'center', textDecoration: 'none' }}>토큰 만들기</a>
            <button style={{ ...S.btn, borderColor: 'var(--accent)' }} disabled={!token.trim() || status.kind === 'busy'}
              onClick={() => void sync.connect(token).then(() => setToken(''))}>연결</button>
          </div>
        </>
      )}
    </div>
  );
}

/* ───── 백업 코드: 연동 없이 손으로 옮기거나 백업 ───── */

const PREFIX = 'AF1:';
const toCode = (s: SaveData) => PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(JSON.parse(exportSaveJson(s))))));
function fromCode(text: string): string {
  const t = text.trim();
  if (t.startsWith('{')) return t; // JSON 그대로도 받는다
  const body = t.startsWith(PREFIX) ? t.slice(PREFIX.length) : t;
  try {
    return decodeURIComponent(escape(atob(body.replace(/\s+/g, ''))));
  } catch {
    return '';
  }
}

export function BackupCode({ save, onRestore }: { save: SaveData; onRestore: (json: string) => string | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [open, setOpen] = useState(false);
  const copy = async () => {
    const code = toCode(save);
    try {
      await navigator.clipboard.writeText(code);
      setMsg('백업 코드를 복사했습니다. 메모 앱 등에 붙여 두세요.');
    } catch {
      setPaste(code);
      setMsg('자동 복사가 막혀 아래 칸에 코드를 넣었습니다. 길게 눌러 전체 선택 후 복사하세요.');
    }
  };
  const restore = () => {
    const json = fromCode(paste);
    if (!json) return setMsg('코드를 읽지 못했습니다. 처음부터 끝까지 모두 붙여 넣었는지 확인하세요.');
    if (!confirm('지금 진행을 이 코드의 진행으로 바꿀까요? 지금 진행은 되돌리기 지점에 남겨 둡니다.')) return;
    const err = onRestore(json);
    setMsg(err ?? null);
    if (!err) setPaste('');
  };
  return (
    <div style={S.box}>
      <button style={{ ...S.btn, justifySelf: 'start' }} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? '백업 코드 접기' : '백업 코드 펼치기'}</button>
      {open && <>
      <p style={S.p}>진행을 글자 코드 하나로 복사합니다. 메모 앱에 붙여 두었다가, 되살릴 때 아래 칸에 붙여 넣으세요.</p>
      <div style={S.row}>
        <button style={S.btn} onClick={() => void copy()}>코드 복사</button>
        <button style={S.btn} onClick={restore} disabled={!paste.trim()}>코드로 되살리기</button>
      </div>
      <textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="여기에 백업 코드를 붙여 넣기"
        style={{ ...S.input, minHeight: 72, resize: 'vertical', userSelect: 'text', WebkitUserSelect: 'text' }} spellCheck={false} />
      {msg && <div style={{ fontSize: 14, color: '#f0c03c' }}>{msg}</div>}
      </>}
    </div>
  );
}

const S = {
  box: { display: 'grid', gap: 8, padding: '6px 0 4px', flexShrink: 0, minWidth: 0 },
  h3: { margin: '10px 0 0', fontSize: 18, fontWeight: 800 },
  p: { margin: 0, fontSize: 14, lineHeight: 1.5, color: '#c3ccd8' },
  ol: { margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.5, color: '#c3ccd8', display: 'grid', gap: 4 },
  row: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  btn: { minHeight: 52, padding: '0 16px', fontSize: 16, background: 'transparent', color: '#f3f5f8', border: '1px solid rgba(214, 224, 232, 0.3)', borderRadius: 3, font: 'inherit' },
  input: { width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 52, padding: '0 12px', fontSize: 16, background: '#0b1019', color: '#f3f5f8', border: '1px solid #2c3848', borderRadius: 3, font: 'inherit', userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'manipulation' },
} satisfies Record<string, CSSProperties>;
