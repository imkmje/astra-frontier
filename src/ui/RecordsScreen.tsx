/**
 * 기록 화면 (1.5.0): 누적 기록 · 미션별 최고 기록 · 도전 과제 · 부대 색.
 * 부대 색은 도전 과제를 이루면 풀린다. 고른 색은 다음 전투부터 내 병력에 쓰인다.
 */
import { arenaTally } from '../store/arenaRecords';
import { CHALLENGE_MEDAL, nextServiceMedal, serviceMedalsAt } from '../data/serviceMedals';
import { APEX_TITLE, isApex } from '../data/levelsBeyond';
import { medalOf } from '../data/medals';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';
import { FieldPhoto } from './FieldPhoto';
import { Portrait } from './Portrait';
import { useState, type CSSProperties } from 'react';
import { challengesOf, earnedTitle, COMMANDER_TITLE } from '../data/commanderChallenges';
import { ACHIEVEMENTS } from '../data/achievements';
import { CHAPTERS, chapterOf } from '../data/chapters';
import { UNIT_COLORS, colorUnlocked } from '../data/cosmetics';
import { commanders, missions, progression } from '../data/registry';
import type { SaveData } from '../engine/types';
import { emptyRecords, summarizeHistory } from '../store/records';
import { DIFFICULTIES, difficultyOf } from '../engine/difficulty';
import { fmtTime } from './TopBar';

interface Props { save: SaveData; onCommit: (next: SaveData) => void; onBack: () => void }

const fmtHours = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)}시간 ${Math.floor((sec % 3600) / 60)}분` : `${Math.floor(sec / 60)}분`);

export function RecordsScreen({ save, onCommit, onBack }: Props) {
  const r = save.records ?? emptyRecords();
  const got = save.achievements ?? {};
  const doneCount = ACHIEVEMENTS.filter((a) => got[a.id]).length;
  const current = save.settings.unitColor;
  const lockedColor = (c: (typeof UNIT_COLORS)[number]) => !colorUnlocked(c, got, save.account.ownedColors);
  const pickColor = (id: string | undefined) => {
    const settings = { ...save.settings };
    if (id) settings.unitColor = id; else delete settings.unitColor;
    onCommit({ ...save, settings });
  };
  return (
    <div className="screen-in" style={S.root}>
      <ScreenHeader title="기록" onBack={onBack} right={<>도전 과제 <b className="tnum">{doneCount}</b>/ {ACHIEVEMENTS.length}</>} />
      <div style={S.body}>
        <p className="rec-sum tnum">
          {r.battles === 0 ? '아직 출격한 적이 없습니다. 첫 작전을 끝내면 여기에 기록이 쌓입니다.'
            : <><b>{r.battles}</b>번 출격해 <b>{r.wins}</b>번 이겼습니다. 적 <b>{r.kills}</b>기를 처치했고, 모두 <b>{fmtHours(r.playSeconds)}</b> 싸웠습니다.</>}
        </p>

        <PlayHistory save={save} />

        <div style={S.cols}>
          <section className="cut" style={S.panel}>
            <h3 style={S.h3}>부대 색 <small style={S.dim}>전장에서 내 병력을 그리는 색. 다음 전투부터 씁니다.</small></h3>
            <div style={S.swatches} role="radiogroup" aria-label="부대 색">
              <button className="cbtn cut" role="radio" aria-checked={!current} onClick={() => pickColor(undefined)}
                style={{ ...S.swatch, boxShadow: !current ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                <span style={{ ...S.dot, background: 'conic-gradient(#4fd1e8, #f0a040, #9fe870, #c08bff, #ffd166, #4fd1e8)' }} />
                <span>사령관 색</span>
              </button>
              {UNIT_COLORS.filter((c) => !lockedColor(c)).map((c) => {
                const on = current === c.id;
                return (
                  <button key={c.id} className="cbtn cut" role="radio" aria-checked={on} onClick={() => pickColor(c.id)}
                    style={{ ...S.swatch, boxShadow: on ? `inset 0 0 0 2px ${c.color}` : undefined }}>
                    <span style={{ ...S.dot, background: c.color }} />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
            <LockedColors list={UNIT_COLORS.filter(lockedColor)} />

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
            <p style={{ ...S.dim, margin: 0 }}>{[...DIFFICULTIES].reverse().map((d) => [d, missions.filter((m) => save.missions[m.id]?.bestDifficulty === d.id).length] as const).filter(([, n]) => n > 0)
              .map(([d, n]) => `${d.label} ${n}곳`).join(', ') || '작전을 성공하면 가장 높은 난이도가 여기 남습니다'}</p>
            {[...new Set(missions.map(chapterOf))].map((ch) => (
              <div key={ch} style={{ display: 'grid', gap: 6 }}>
                <span style={{ ...S.dim, marginTop: 6 }}>{ch === 0 ? '연습' : CHAPTERS[ch]?.name.replace(' · ', ' ')}</span>
                <div className="rec-fields">
                  {missions.filter((m) => chapterOf(m) === ch).map((m) => {
                    const rec = save.missions[m.id], done = m.mode === 'endless' ? !!rec?.bestWaves : !!rec?.clears;
                    return (
                      <div key={m.id} className={`rec-field${done ? '' : ' yet'}`}>
                        <FieldPhoto id={m.id} />
                        <b>{m.name}</b>
                        <span className="tnum">
                          {m.mode === 'endless'
                            ? `최고 ${rec?.bestWaves ?? 0}웨이브`
                            : rec?.clears ? `성공 ${rec.clears}회${rec.bestTimeSec ? `, 최단 ${fmtTime(rec.bestTimeSec)}` : ''}` : '아직 성공 못 함'}
                        </span>
                        {m.mode !== 'endless' && rec?.bestDifficulty && <span className="rec-diff" data-top={rec.bestDifficulty === 'extreme' || undefined}>{difficultyOf(rec.bestDifficulty).label}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <CommanderChallenges save={save} />
            <ArenaSummary save={save} />
          </section>
        </div>
      </div>
    </div>
  );
}

/** 5.89 아직 못 연 부대 색: 색칸만 모아 두고, 누르면 여는 방법을 한 줄로 알려 준다 */
function LockedColors({ list }: { list: readonly (typeof UNIT_COLORS)[number][] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!list.length) return null;
  const c = list.find((x) => x.id === open);
  const need = c && ACHIEVEMENTS.find((a) => a.id === c.achievement);
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <p style={{ ...S.dim, margin: 0, minHeight: 20 }} aria-live="polite">
        {!c ? `아직 못 연 색 ${list.length}개. 누르면 여는 방법이 나옵니다.`
          : <><b style={{ color: 'var(--ink)' }}>{c.name}</b> {need ? `「${need.name}」 달성 시: ${need.description}` : '성장 › 부대 색에서 구매'}</>}
      </p>
      <div className="rec-locked">
        {list.map((x) => (
          <button key={x.id} aria-label={`${x.name}, 잠김`} aria-pressed={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
            <span style={{ background: x.color }} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** 외전 아레나 전적 한눈에 (한 판도 안 했으면 보이지 않는다) */
function ArenaSummary({ save }: { save: SaveData }) {
  const logs = save.records?.arena ?? [];
  if (!logs.length) return null;
  const t = arenaTally(logs), all = t.get('')!;
  if (!all.n) return null;
  return (
    <>
      <h3 style={S.h3}>외전 아레나 <small style={S.dim}>최근 {all.n}판, {all.w}승</small></h3>
      {commanders.filter((c) => t.has(c.id)).map((c) => (
        <div key={c.id} style={S.row}><span style={{ flex: 1 }}>{c.name}</span><span className="tnum" style={S.dim}>{t.get(c.id)!.n}판 {t.get(c.id)!.w}승</span></div>
      ))}
    </>
  );
}

/** (4.11) 사령관별 승리 + 도전 과제 4개 + 칭호. 줄을 누르면 과제가 펼쳐진다 */
function CommanderChallenges({ save }: { save: SaveData }) {
  const [open, setOpen] = useState<string | null>(null);
  const got = save.achievements ?? {};
  const wins = save.records?.winsBy ?? {};
  const marked = save.records?.markedWinsBy ?? {};
  return (
    <>
      <h3 style={S.h3}>사령관별 도전 과제 <small style={S.dim}>그 사령관을 주력으로 해서 깹니다. 넷을 다 이루면 칭호와 도전 훈장(+500). 10·30·60승마다 출격 훈장(+300·800·1500).</small></h3>
      <div style={{ display: 'grid' }}>
      {commanders.map((c) => {
        const list = challengesOf(c.id);
        const done = list.filter((x) => got[x.id]).length;
        const title = earnedTitle(c.id, got);
        const on = open === c.id;
        return (
          <div key={c.id} style={{ display: 'grid' }}>
            <button aria-expanded={on} onClick={() => setOpen(on ? null : c.id)}
              style={{ ...S.row, alignItems: 'center', minHeight: 48, width: '100%', font: 'inherit', fontSize: 15, background: on ? 'rgba(214,224,232,.04)' : 'transparent', border: 0, borderBottom: '1px solid rgba(214,224,232,.07)', borderRadius: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}>
              <Portrait id={c.id} color={c.themeColor} size={44} />
              <span style={{ flex: 1, display: 'grid' }}>
                <b style={{ color: c.themeColor }}>{c.name}</b>
                {(title || isApex(save.commanders[c.id]?.level ?? 1)) && (
                  <span style={{ fontSize: 13, color: '#ffd166' }}>{[isApex(save.commanders[c.id]?.level ?? 1) ? APEX_TITLE : '', title].filter(Boolean).map((t) => `「${t}」`).join(' ')}</span>
                )}
                {(() => { const md = medalOf(save.commanders[c.id]?.exp ?? 0, progression).tier; return md && <span style={{ fontSize: 13, color: md.color }}>{md.name}</span>; })()}
                {(() => {
                  const w = wins[c.id] ?? 0, got2 = serviceMedalsAt(w), nx = nextServiceMedal(w);
                  return (
                    <span style={{ fontSize: 13 }}>
                      {got2.map((m) => <span key={m.id} style={{ color: m.color, marginRight: 6 }}>{m.name}</span>)}
                      {title && <span style={{ color: CHALLENGE_MEDAL.color, marginRight: 6 }}>{CHALLENGE_MEDAL.name}</span>}
                      {nx && <span style={S.dim}>다음 {nx.name}까지 {nx.wins - w}승</span>}
                    </span>
                  );
                })()}
              </span>
              <span className="tnum" style={S.dim}>Lv.{save.commanders[c.id]?.level ?? 1}, 승리 {wins[c.id] ?? 0}회{marked[c.id] ? <span style={{ color: '#ffb347' }}>, 표적 승리 ◆{marked[c.id]}</span> : null}</span>
              {list.length > 0 && (
                <span aria-label={`도전 과제 ${done}/${list.length}`} style={{ display: 'flex', gap: 2, color: '#ffd166' }}>
                  {list.map((x) => <Icon key={x.id} name={got[x.id] ? 'star' : 'starOff'} size={15} />)}
                </span>
              )}
            </button>
            {on && (
              <div style={{ display: 'grid', gap: 4, padding: '6px 0 10px 12px' }}>
                {list.map((x) => {
                  const at = got[x.id];
                  return (
                    <div key={x.id} style={{ ...S.ach, opacity: at ? 1 : 0.75 }}>
                      <span aria-hidden style={{ color: at ? '#ffd166' : 'var(--ink-dim)', width: 20 }}><Icon name={at ? 'star' : 'starOff'} size={16} /></span>
                      <span style={{ flex: 1, display: 'grid' }}>
                        <b style={{ color: at ? 'var(--ink)' : 'var(--ink-dim)' }}>{x.name}</b>
                        <span style={S.dim}>{x.description}</span>
                      </span>
                      {at && <span className="tnum" style={S.dim}>{at.slice(0, 10)}</span>}
                    </div>
                  );
                })}
                {!title && COMMANDER_TITLE[c.id] && <span style={S.dim}>넷을 다 이루면 칭호 「{COMMANDER_TITLE[c.id]}」</span>}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </>
  );
}

const OUTCOME: Record<string, [string, string]> = { victory: ['승리', 'var(--good)'], defeat: ['패배', 'var(--threat)'], retreat: ['후퇴', 'var(--ink-dim)'] };

/** 내 플레이 기록 (3.18): 사령관 × 미션 승률 표, 어려웠던 곳, 최근 판 */
function PlayHistory({ save }: { save: SaveData }) {
  const h = save.records?.history ?? [];
  if (!h.length) return null; // 맨 위 문장이 이미 '아직 출격한 적이 없다'고 알린다
  const grid = summarizeHistory(h, (l) => `${l.c}|${l.m}`);
  const byMission = summarizeHistory(h, (l) => l.m);
  const cmdIds = commanders.filter((c) => h.some((l) => l.c === c.id)).map((c) => c.id);
  const ms = missions.filter((m) => h.some((l) => l.m === m.id));
  const hard = ms.map((m) => ({ m, e: byMission.get(m.id)! })).filter((x) => x.e.n >= 2 && x.e.w / x.e.n < 0.5);
  const name = (id: string) => commanders.find((c) => c.id === id);
  const dname = (d: string) => DIFFICULTIES.find((x) => x.id === d)?.label ?? d;
  return (
    <section className="cut" style={S.panel}>
      <h3 style={S.h3}>내 플레이 기록 <small style={S.dim}>최근 {h.length}판. 칸의 숫자는 승리/출격</small></h3>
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
                {m?.name ?? l.m}, <span style={{ color: c?.themeColor }}>{c?.name ?? l.c}</span>
                {l.a && <span style={S.dim}> + {name(l.a)?.name ?? l.a}</span>}
                {l.rnd && <span style={S.dim}>, 무작위</span>}{l.daily && <span style={S.dim}>, 오늘의 작전</span>}
              </span>
              <span className="tnum" style={S.dim}>{dname(l.d)}, {fmtTime(l.t)}, 기지 {Math.round(l.b * 100)}%, 장치 {l.u}회, {l.at.slice(5, 10).replace('-', '/')}</span>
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
  body: { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', padding: '16px 20px 24px', display: 'grid', gap: 18, alignContent: 'start' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 },
  stat: { display: 'grid', gap: 2, padding: '12px 16px', background: 'var(--panel)' },
  cols: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 32, alignItems: 'start' },
  panel: { display: 'grid', gap: 10, padding: '4px 0 0', alignContent: 'start' },
  h3: { margin: '10px 0 0', paddingBottom: 6, fontSize: 18, borderBottom: '1px solid var(--line)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 },
  swatches: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 },
  swatch: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 10px', fontSize: 14 },
  dot: { width: 24, height: 24, borderRadius: 3, flex: 'none' },
  ach: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '6px 2px' },
  table: { borderCollapse: 'separate', borderSpacing: 3, fontSize: 13, minWidth: '100%' },
  th: { fontWeight: 600, color: 'var(--ink-dim)', padding: '4px 6px', textAlign: 'center', minWidth: 64, lineHeight: 1.25 },
  td: { padding: '8px 6px', textAlign: 'center', background: 'var(--panel)', whiteSpace: 'nowrap' },
  row: { display: 'flex', gap: 10, alignItems: 'baseline', padding: '7px 2px', borderBottom: '1px solid rgba(214,224,232,.07)', fontSize: 15 },
} satisfies Record<string, CSSProperties>;
