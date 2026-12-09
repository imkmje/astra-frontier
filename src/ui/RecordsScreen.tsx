/**
 * 기록 화면 (1.5.0): 누적 기록 · 미션별 최고 기록 · 도전 과제 · 부대 색.
 * 부대 색은 도전 과제를 이루면 풀린다. 고른 색은 다음 전투부터 내 병력에 쓰인다.
 */
import { Icon } from './Icon';
import type { CSSProperties } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { CHAPTERS, chapterOf } from '../data/chapters';
import { UNIT_COLORS } from '../data/cosmetics';
import { commanders, missions } from '../data/registry';
import type { SaveData } from '../engine/types';
import { emptyRecords, summarizeHistory } from '../store/records';
import { DIFFICULTIES } from '../engine/difficulty';
import { fmtTime } from './TopBar';

interface Props { save: SaveData; onCommit: (next: SaveData) => void; onBack: () => void }

const fmtHours = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)}시간 ${Math.floor((sec % 3600) / 60)}분` : `${Math.floor(sec / 60)}분`);

export function RecordsScreen({ save, onCommit, onBack }: Props) {
  const r = save.records ?? emptyRecords();
  const got = save.achievements ?? {};
  const doneCount = ACHIEVEMENTS.filter((a) => got[a.id]).length;
  const current = save.settings.unitColor;
  const pickColor = (id: string | undefined) => {
    const settings = { ...save.settings };
    if (id) settings.unitColor = id; else delete settings.unitColor;
    onCommit({ ...save, settings });
  };
  return (
    <div style={S.root}>
      <header style={S.head}>
        <button className="cbtn cut" style={{ minWidth: 112 }} onClick={onBack}><Icon name="back" size={16} /> 정비로</button>
        <strong style={{ fontSize: 24 }}>기록</strong>
        <span className="tnum" style={{ marginLeft: 'auto', fontSize: 16, color: 'var(--ink-dim)' }}>도전 과제 {doneCount} / {ACHIEVEMENTS.length}</span>
      </header>
      <div style={S.body}>
        <section style={S.stats}>
          {[
            ['출격', `${r.battles}회`], ['승리', `${r.wins}회`], ['처치한 적', `${r.kills}기`], ['전투한 시간', fmtHours(r.playSeconds)],
          ].map(([k, v]) => (
            <div key={k} className="cut" style={S.stat}><span style={S.dim}>{k}</span><b className="tnum" style={{ fontSize: 24 }}>{v}</b></div>
          ))}
        </section>

        <PlayHistory save={save} />

        <div style={S.cols}>
          <section className="cut" style={S.panel}>
            <h3 style={S.h3}>부대 색 <small style={S.dim}>전장에서 내 병력을 그리는 색. 다음 전투부터</small></h3>
            <div style={S.swatches} role="radiogroup" aria-label="부대 색">
              <button className="cbtn cut" role="radio" aria-checked={!current} onClick={() => pickColor(undefined)}
                style={{ ...S.swatch, boxShadow: !current ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                <span style={{ ...S.dot, background: 'conic-gradient(#4fd1e8, #f0a040, #9fe870, #c08bff, #ffd166, #4fd1e8)' }} />
                <span>사령관 색</span>
              </button>
              {UNIT_COLORS.map((c) => {
                const locked = !!c.achievement && !got[c.achievement];
                const need = ACHIEVEMENTS.find((a) => a.id === c.achievement);
                const on = current === c.id;
                return (
                  <button key={c.id} className="cbtn cut" role="radio" aria-checked={on} disabled={locked} onClick={() => pickColor(c.id)}
                    style={{ ...S.swatch, opacity: locked ? 0.5 : 1, boxShadow: on ? `inset 0 0 0 2px ${c.color}` : undefined }}>
                    <span style={{ ...S.dot, background: locked ? 'transparent' : c.color, boxShadow: `inset 0 0 0 2px ${c.color}` }} />
                    <span style={{ display: 'grid', textAlign: 'left' }}>
                      <span>{c.name}</span>
                      {locked && need && <span style={S.dim}>「{need.name}」 달성 시</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            <h3 style={S.h3}>도전 과제</h3>
            <div style={{ display: 'grid', gap: 6 }}>
              {ACHIEVEMENTS.map((a) => {
                const at = got[a.id];
                return (
                  <div key={a.id} style={{ ...S.ach, opacity: at ? 1 : 0.7 }}>
                    <span aria-hidden style={{ fontSize: 18, color: at ? '#ffd166' : 'var(--ink-dim)', width: 20 }}><Icon name={at ? 'star' : 'starOff'} size={18} /></span>
                    <span style={{ flex: 1, display: 'grid' }}>
                      <b style={{ color: at ? 'var(--ink)' : 'var(--ink-dim)' }}>{a.name}</b>
                      <span style={S.dim}>{a.description}</span>
                    </span>
                    {at && <span className="tnum" style={S.dim}>{at.slice(0, 10)}</span>}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="cut" style={S.panel}>
            <h3 style={S.h3}>미션별 기록</h3>
            {[...new Set(missions.map(chapterOf))].map((ch) => (
              <div key={ch} style={{ display: 'grid', gap: 4 }}>
                <span style={{ ...S.dim, marginTop: 6 }}>{ch === 0 ? '연습' : CHAPTERS[ch]?.name}</span>
                {missions.filter((m) => chapterOf(m) === ch).map((m) => {
                  const rec = save.missions[m.id];
                  return (
                    <div key={m.id} style={S.row}>
                      <span style={{ flex: 1 }}>{m.name}</span>
                      <span className="tnum" style={S.dim}>
                        {m.mode === 'endless'
                          ? `최고 ${rec?.bestWaves ?? 0}웨이브`
                          : rec?.clears ? `성공 ${rec.clears}회 · 최단 ${rec.bestTimeSec ? fmtTime(rec.bestTimeSec) : '-'}` : '아직 성공 못 함'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
            <h3 style={S.h3}>사령관별 승리</h3>
            {commanders.map((c) => (
              <div key={c.id} style={S.row}>
                <b style={{ flex: 1, color: c.themeColor }}>{c.name}</b>
                <span className="tnum" style={S.dim}>Lv.{save.commanders[c.id]?.level ?? 1} · 승리 {r.winsBy[c.id] ?? 0}회</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

const OUTCOME: Record<string, [string, string]> = { victory: ['승리', 'var(--good)'], defeat: ['패배', 'var(--threat)'], retreat: ['후퇴', 'var(--ink-dim)'] };

/** 내 플레이 기록 (3.18): 사령관 × 미션 승률 표, 어려웠던 곳, 최근 판 */
function PlayHistory({ save }: { save: SaveData }) {
  const h = save.records?.history ?? [];
  if (!h.length) {
    return (
      <section className="cut" style={S.panel}>
        <h3 style={S.h3}>내 플레이 기록</h3>
        <p style={{ ...S.dim, margin: 0 }}>아직 기록이 없습니다. 전투를 끝내면 판마다 여기에 쌓입니다.</p>
      </section>
    );
  }
  const grid = summarizeHistory(h, (l) => `${l.c}|${l.m}`);
  const byMission = summarizeHistory(h, (l) => l.m);
  const cmdIds = commanders.filter((c) => h.some((l) => l.c === c.id)).map((c) => c.id);
  const ms = missions.filter((m) => h.some((l) => l.m === m.id));
  const hard = ms.map((m) => ({ m, e: byMission.get(m.id)! })).filter((x) => x.e.n >= 2 && x.e.w / x.e.n < 0.5);
  const name = (id: string) => commanders.find((c) => c.id === id);
  const dname = (d: string) => DIFFICULTIES.find((x) => x.id === d)?.label ?? d;
  return (
    <section className="cut" style={S.panel}>
      <h3 style={S.h3}>내 플레이 기록 <small style={S.dim}>최근 {h.length}판 · 칸 = 승리 / 출격</small></h3>
      <div style={{ overflowX: 'auto', touchAction: 'pan-x pan-y' }}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={{ ...S.th, textAlign: 'left' }}>사령관</th>
              {ms.map((m) => <th key={m.id} style={S.th}>{m.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {cmdIds.map((cid) => (
              <tr key={cid}>
                <td style={{ ...S.td, textAlign: 'left', color: name(cid)?.themeColor, fontWeight: 700 }}>{name(cid)?.name}</td>
                {ms.map((m) => {
                  const e = grid.get(`${cid}|${m.id}`);
                  if (!e) return <td key={m.id} style={{ ...S.td, color: 'var(--faint)' }}>-</td>;
                  const rate = e.w / e.n;
                  return (
                    <td key={m.id} className="tnum" style={{ ...S.td, background: `color-mix(in srgb, ${rate >= 0.5 ? 'var(--good)' : 'var(--threat)'} ${Math.round(12 + Math.abs(rate - 0.5) * 30)}%, transparent)` }}>
                      {e.w}/{e.n}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hard.length > 0 && (
        <p style={{ margin: 0, fontSize: 14 }}>
          <b>어려웠던 곳</b> <span style={S.dim}>(2판 이상, 승률 50% 미만)</span>: {hard.map((x) => `${x.m.name} ${x.e.w}/${x.e.n}`).join(', ')}
        </p>
      )}
      <h3 style={S.h3}>최근 판</h3>
      <div style={{ display: 'grid', gap: 4 }}>
        {h.slice(0, 12).map((l, i) => {
          const c = name(l.c), m = missions.find((x) => x.id === l.m);
          const [ot, oc] = OUTCOME[l.o];
          return (
            <div key={i} style={S.row}>
              <b style={{ color: oc, width: 40, flex: 'none' }}>{ot}</b>
              <span style={{ flex: 1, minWidth: 0 }}>
                {m?.name ?? l.m} · <span style={{ color: c?.themeColor }}>{c?.name ?? l.c}</span>
                {l.a && <span style={S.dim}> + {name(l.a)?.name ?? l.a}</span>}
                {l.rnd && <span style={S.dim}> · 무작위</span>}{l.daily && <span style={S.dim}> · 오늘의 작전</span>}
              </span>
              <span className="tnum" style={S.dim}>{dname(l.d)} · {fmtTime(l.t)} · 기지 {Math.round(l.b * 100)}% · 장치 {l.u}회 · {l.at.slice(5, 10).replace('-', '/')}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' },
  head: { display: 'flex', alignItems: 'center', gap: 16, padding: '10px 18px', background: 'var(--panel)', borderBottom: '1px solid var(--line)' },
  body: { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', padding: 16, display: 'grid', gap: 16, alignContent: 'start' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 },
  stat: { display: 'grid', gap: 2, padding: '12px 16px', background: 'var(--panel)' },
  cols: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' },
  panel: { display: 'grid', gap: 10, padding: '14px 18px', background: 'var(--panel)', alignContent: 'start' },
  h3: { margin: '6px 0 0', fontSize: 17 },
  dim: { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 },
  swatches: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 },
  swatch: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 10px', fontSize: 14 },
  dot: { width: 24, height: 24, borderRadius: 4, flex: 'none' },
  ach: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 12px', background: 'var(--bg)' },
  table: { borderCollapse: 'separate', borderSpacing: 3, fontSize: 13, minWidth: '100%' },
  th: { fontWeight: 600, color: 'var(--ink-dim)', padding: '4px 6px', textAlign: 'center', minWidth: 64, lineHeight: 1.25 },
  td: { padding: '8px 6px', textAlign: 'center', background: 'var(--bg)', whiteSpace: 'nowrap' },
  row: { display: 'flex', gap: 10, alignItems: 'baseline', padding: '6px 10px', background: 'var(--bg)', fontSize: 15 },
} satisfies Record<string, CSSProperties>;
