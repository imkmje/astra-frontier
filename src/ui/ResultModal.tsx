/** 작전 종료 확인 · 결과 화면 */
import { Icon } from './Icon';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { partialRewardRatio } from '../store/saveManager';
import { commanderById } from '../data/registry';
import { gainedBetween } from './levelRows';
import { difficultyOf } from '../engine/difficulty';
import type { BonusStatus, DialogueLine, Difficulty, TimelineSample } from '../engine/types';
import type { BattleNote } from '../engine/afterAction';
import { Dialogue } from './Dialogue';
import { BattleGraph } from './BattleGraph';
import { ContestGraph } from './ContestGraph';
import { fmtTime } from './TopBar';
import { Portrait } from './Portrait';

export interface BattleSummary {
  outcome: 'victory' | 'defeat' | 'retreat';
  endless: boolean;
  time: number;
  kills: number;
  wavesCleared: number;
  reward: { commanderExp: number; frontierData: number };
  noReward: boolean;
  /** 패배 이유 */
  reason?: string | null;
  /** (5.125) 진 전투에서 바꿔 볼 만한 점 */
  notes?: BattleNote[];
  /** 일반 미션 진행도 0~1 (목표 몇 개를 끝냈는지 + 지금 목표 진행 정도) */
  progress?: number;
  difficulty?: Difficulty;
  /** 보너스 목표 결과 */
  bonus?: Array<{ label: string; status: BonusStatus; reward: { commanderExp: number; frontierData: number } }>;
  /** 달성한 보너스 목표 보상 합 (이미 reward 에 포함) */
  bonusReward?: { commanderExp: number; frontierData: number };
  /** 10초 간격 전투 기록 (그래프) */
  timeline?: TimelineSample[];
  /** 5.148 깃발 싸움의 목표 점수 (승부 그래프의 꼭대기) */
  contestGoal?: number;
  /** (1.3) 승리 후 대화 */
  outro?: DialogueLine[];
  /** 새 소식: 도전 과제·칭호·훈장·일일 목표·원정 */
  news?: ResultNews[];
  /** (3.18) 고유 장치 사용 횟수 */
  mechanicUses?: number;
  /** (4.53) 궁극기 쓴 횟수 · 궁극기 직후 처치 최고 기록 */
  ultUses?: number;
  ultBestBurst?: number;
  /** (3.36.4) 끝없는 전선: 이번 판 전까지의 최고 기록 */
  prevBestWaves?: number;
  /** (4.15) 원정: 살아남은 병력·기지 내구 (다음 작전으로 이어진다) */
  carry?: { baseHp: number; units: Array<{ defId: string; hp: number }> };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

const TITLE = { victory: '작전 성공', defeat: '작전 실패', retreat: '작전 종료' } as const;

export function ConfirmExit({ summary, onConfirm, onCancel, onReport }: { summary: BattleSummary; onConfirm: () => void; onCancel: () => void; onReport?: () => void }) {
  return (
    <Shell>
      <h2 style={S.h2}>작전을 종료할까요?</h2>
      <p style={S.p}>
        {summary.endless
          ? '지금 종료해도 막은 웨이브만큼 보상을 받습니다. 진행 중인 웨이브는 포함되지 않습니다.'
          : summary.noReward
            ? '테스트 옵션(전체 해금)이 켜져 있어 보상이 없습니다.'
            : `지금 종료하면 승리했을 때의 ${pct(partialRewardRatio('retreat', summary.progress ?? 0))}를 받습니다. (패배하면 ${pct(partialRewardRatio('defeat', summary.progress ?? 0))})`}
      </p>
      {summary.endless && <Stats summary={summary} />}
      <div style={S.row}>
        <button className="cbtn cut" style={S.btn} onClick={onCancel}>계속 싸우기</button>
        <button className="cbtn cut" style={{ ...S.btn, boxShadow: 'inset 0 0 0 2px var(--threat)' }} onClick={onConfirm}>작전 종료</button>
      </div>
      {onReport && (
        <button className="cbtn text-btn" style={{ minHeight: 48, background: 'transparent', boxShadow: 'none', color: 'var(--ink-dim)', textDecoration: 'underline' }} onClick={onReport}>
          문제가 있었나요? 문제 신고 코드 만들기
        </button>
      )}
    </Shell>
  );
}

export interface ResultContext {
  missionName: string;
  /** 제목 위 작은 줄 (장·작전 번호) */
  kicker: string;
  commander: { id: string; name: string; color: string };
}

/** 3.47: 작전 개요와 같은 결 — 결과 띠 + 두 칸(성과·보상 / 전투 흐름) + 큰 버튼 */
/** 심연 등반 층 결과: 이겼으면 「n층 돌파」와 계속/끝내기 단추 */
/** 5.20 개척 지도 지역 전투 결과 */
export interface FrontierResult {
  /** 한 줄 알림 (점령·신호 잃음·정복·끝) */
  text: string;
  /** 지도가 끝났는가 */
  ended: boolean;
  good: boolean;
  /** 지도로 돌아가기 */
  onBack?: () => void;
}

/** 5.131 난이도 권하기 */
export interface DifficultySuggest {
  up: boolean;
  label: string;
  rewardPct: number;
  /** 올리기: 다음 출격부터 / 낮추기: 바로 다시 출격 */
  onAccept: () => void;
  /** 더 권하지 않기 (올리기에서만) */
  onNever?: () => void;
}

export interface AbyssResult {
  /** 돌파한 층 수 */
  cleared: number;
  /** 등반이 끝났는가 (졌거나 물러났다) */
  ended: boolean;
  /** 끝났을 때 받은, 또는 지금 끝내면 받을 개척 데이터 */
  bonus: number;
  onContinue?: () => void;
  onEnd?: () => void;
}

export interface ResultNews { tag: string; text: string; data?: number }
export interface LevelUp { id: string; name: string; from: number; to: number }

/** 6.0.4 레벨이 올라 새로 열린 것. 열린 것이 없으면 오른 능력치를 적는다 */
function LevelGains({ up }: { up: LevelUp }) {
  const c = commanderById.get(up.id);
  const rows = c ? gainedBetween(c, up.from, up.to) : [];
  const open = rows.filter((r) => r.big);
  if (rows.length === 0) return null;
  return <span className="rs-gains">{(open.length ? open : rows.slice(0, 2)).map((r) => <span key={r.kind + r.name}>{r.kind ? `새 ${r.kind} ` : ''}<b>{r.name}</b></span>)}</span>;
}

export function ResultScreen({ summary, levelUps, mastery = [], ctx, onRetry, onRegroup, onNext, onDone, onEnding, abyss, frontier, suggest }: {
  summary: BattleSummary; levelUps: LevelUp[]; ctx?: ResultContext; onRetry?: () => void; /** 5.198.14 같은 작전의 출격 준비로 (졌을 때 편성을 바꿔 다시) */ onRegroup?: () => void; onDone: () => void;
  /** 5.196 이긴 뒤 다음 이야기 작전의 출격 준비로 바로 간다 */
  onNext?: { name: string; go: () => void };
  abyss?: AbyssResult;
  frontier?: FrontierResult;
  suggest?: DifficultySuggest;
  /** 4.65 마지막 작전을 이겼을 때만: 결말 보기 */
  onEnding?: () => void;
  /** 4.46 숙련 점수 (만렙 사령관만) */
  mastery?: Array<{ name: string; gained: number; total: number; max: number; toNext: number; medal?: { name?: string; next?: string; toNext: number; gained: string[] } }>;
}) {
  const diff = difficultyOf(summary.difficulty);
  // 3.36.4: 끝없는 전선은 성공·실패가 없다 — 막은 웨이브 수가 곧 결과
  const best = summary.prevBestWaves ?? 0;
  const newBest = summary.endless && summary.wavesCleared > best;
  const color = summary.endless ? 'var(--accent)' : summary.outcome === 'victory' ? 'var(--accent)' : summary.outcome === 'defeat' ? 'var(--threat)' : 'var(--ink)';
  const climbing = !!abyss && !abyss.ended && summary.outcome === 'victory';
  const title = summary.endless ? `${summary.wavesCleared}웨이브 방어` : climbing ? `${abyss!.cleared}층 돌파` : TITLE[summary.outcome];
  const lost = summary.outcome === 'defeat' && !summary.endless; // 졌을 때는 다시 도전이 큰 단추
  const partial = summary.outcome !== 'victory' && !summary.endless && !summary.noReward;
  const notes = summary.notes ?? [];
  const hasRight = (summary.timeline?.length ?? 0) >= 2 || (summary.outcome === 'victory' && (summary.outro?.length ?? 0) > 0) || notes.length > 0;
  const timeText = (() => { const t = Math.round(summary.time); return t >= 60 ? `${Math.floor(t / 60)}분 ${t % 60}초` : `${t}초`; })();
  return (
    <div style={R.backdrop} className="rs-back">
      <div style={R.sheet} role="dialog" aria-label={`작전 결과: ${title}`}>
        <header className="rs-hero" style={{ ['--g' as string]: color }}>
          <Scene outcome={summary.endless ? (newBest ? 'victory' : 'retreat') : summary.outcome} color={color} />
          <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: 1 }}>
            <span style={R.kicker}>{ctx ? `${ctx.kicker.replace(/ · /g, ' ')}, ${ctx.missionName}` : '작전 결과'}</span>
            <h2 style={{ ...R.title, color }}>{title}</h2>
            {summary.endless && (
              <span style={{ fontWeight: 600, color: newBest ? '#ffd166' : 'var(--ink-dim)' }}>
                {newBest ? (best > 0 ? `새 최고 기록 (이전 ${best}웨이브)` : '첫 기록') : `최고 기록 ${best}웨이브`}
              </span>
            )}
            {summary.reason && <span style={{ ...R.p, color: summary.endless ? 'var(--ink-dim)' : 'var(--threat)' }}>{summary.reason}</span>}
            {frontier && (
              <span style={{ fontWeight: 600, color: frontier.good ? '#9fc4e8' : 'var(--ink-dim)' }}>{frontier.text}</span>
            )}
            {abyss && (
              <span style={{ fontWeight: 600, color: abyss.ended ? 'var(--ink-dim)' : '#c9a8ff' }}>
                {abyss.ended ? `심연 등반 끝, ${abyss.cleared}층 돌파. 등반 보상 개척 데이터 +${abyss.bonus}` : `다음은 ${abyss.cleared + 1}층. 유물을 하나 고르고 올라갑니다`}
              </span>
            )}
          </div>
          {ctx && (
            <div style={R.lead}>
              <Portrait id={ctx.commander.id} color={ctx.commander.color} size={64} />
              <div style={{ display: 'grid', gap: 2 }}>
                <b style={{ fontSize: 16, color: ctx.commander.color }}>{ctx.commander.name}</b>
                <span style={R.dim}>난이도 {diff.label}{diff.rewardMul !== 1 ? `, 보상 ${pct(diff.rewardMul)}` : ''}</span>
              </div>
            </div>
          )}
        </header>

        <div style={{ ...R.body, gridTemplateColumns: hasRight ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
          <section style={R.col} className="rs-col">
            <p className="rs-sum tnum">
              {summary.endless ? <><span className="rs-nb"><b>{summary.wavesCleared}</b>웨이브를</span> 막는 동안 </> : <><b>{timeText}</b> 동안 </>}
              적 <span className="rs-nb"><b>{summary.kills}</b>기를</span> 처치했습니다.
              {!!summary.mechanicUses && <> 고유 장치는 <span className="rs-nb"><b>{summary.mechanicUses}</b>번</span> 썼습니다.</>}
              {!!summary.ultUses && <> 궁극기는 <span className="rs-nb"><b>{summary.ultUses}</b>번</span> 썼고, 직후 5초 최고 <span className="rs-nb"><b>{summary.ultBestBurst ?? 0}</b>기를</span> 쓰러뜨렸습니다.</>}
              {!summary.endless && summary.outcome !== 'victory' && summary.progress !== undefined && <> 작전 진행도는 <span className="rs-nb"><b>{pct(summary.progress)}</b>였습니다.</span></>}
            </p>

            <h3 style={R.h3}>받은 보상</h3>
            {summary.noReward
              ? <p style={{ ...R.p, color: 'var(--threat)' }}>테스트 옵션(전체 해금)을 켜서 보상이 없습니다.</p>
              : <p className="rs-reward tnum">경험치 <b><CountUp to={summary.reward.commanderExp} /></b> 개척 데이터 <b><CountUp to={summary.reward.frontierData} /></b></p>}
            {partial && (
              <p style={R.note}>승리했을 때의 {pct(partialRewardRatio(summary.outcome === 'defeat' ? 'defeat' : 'retreat', summary.progress ?? 0))}를 받았습니다. 작전을 많이 진행할수록 늘어납니다.</p>
            )}
            {summary.bonus && summary.bonus.length > 0 && (
              <ul className="rs-list" aria-label="보너스 목표. 이루면 승패와 상관없이 보상을 다 받습니다">
                {summary.bonus.map((b) => {
                  const done = b.status === 'done';
                  return (
                    <li key={b.label} className={done ? 'done' : undefined}>
                      <span aria-hidden className="mark"><Icon name={done ? 'check' : 'close'} size={14} /></span>
                      <span className="what">{b.label}</span>
                      <span className="tnum gain">경험치 {b.reward.commanderExp}, 데이터 {b.reward.frontierData}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {suggest && <Suggest s={suggest} />}

            {mastery.length > 0 && (
              <ul className="rs-list" aria-label="숙련 점수">
                {mastery.map((m) => m.medal && m.gained <= 0 ? (
                  <li key={m.name} className={m.medal.gained.length > 0 ? 'done' : undefined}>
                    <span aria-hidden className="mark"><Icon name={m.medal.gained.length > 0 ? 'star' : 'check'} size={14} /></span>
                    <span className="what"><b>{m.name}</b> {m.medal.gained.length > 0 ? <><b>{m.medal.gained.join(', ')}</b>을 받았습니다</> : <>{m.medal.name ?? '훈장 없음'}</>}</span>
                    <span className="tnum gain">{m.medal.next ? `${m.medal.next}까지 경험치 ${m.medal.toNext.toLocaleString()}` : '마지막 훈장'}</span>
                  </li>
                ) : (
                  <li key={m.name} className={m.gained > 0 ? 'done' : undefined}>
                    <span aria-hidden className="mark"><Icon name={m.gained > 0 ? 'star' : 'check'} size={14} /></span>
                    <span className="what"><b>{m.name}</b> 숙련 점수 {m.gained > 0 ? <b>+{m.gained}</b> : '그대로'} (지금 {m.total}/{m.max}점)</span>
                    <span className="tnum gain">{m.total >= m.max ? '최대 · 이제부터 훈장 경험치' : `다음 점수까지 경험치 ${m.toNext}`}</span>
                  </li>
                ))}
              </ul>
            )}
            {(levelUps.length > 0 || (summary.news ?? []).length > 0) && (
              <ul className="rs-list rs-news">
                {levelUps.map((l) => (
                  <li key={l.name} className="done">
                    <span aria-hidden className="mark"><Icon name="check" size={14} /></span>
                    <span className="what"><b>{l.name}</b> 레벨이 올랐습니다.<LevelGains up={l} /></span>
                    <span className="tnum gain">Lv.{l.from} → Lv.{l.to}</span>
                  </li>
                ))}
                {(summary.news ?? []).map((n) => (
                  <li key={n.tag + n.text} className="star">
                    <span aria-hidden className="mark"><Icon name="star" size={14} /></span>
                    <span className="what">{n.tag ? <>{n.tag} <b>{n.text}</b></> : n.text}</span>
                    {n.data ? <span className="tnum gain">데이터 {n.data}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {hasRight && (
            <section style={R.col} className="rs-col">
              {notes.length > 0 && (
                <>
                  <h3 style={{ ...R.h3, marginTop: 0 }}>다음에 바꿔 볼 점</h3>
                  <ul className="rs-list">
                    {notes.map((n) => (
                      <li key={n.id}>
                        <span className="what" style={{ display: 'grid', gap: 2 }}>
                          <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{n.fact}</b>
                          <span>{n.tip}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {summary.timeline && summary.timeline.length >= 2 && (
                <>
                  <h3 style={{ ...R.h3, marginTop: notes.length ? 8 : 0 }}>전투 흐름</h3>
                  <BattleGraph data={summary.timeline} />
                  <ContestGraph data={summary.timeline} goal={summary.contestGoal} />
                </>
              )}
              {summary.outcome === 'victory' && summary.outro && summary.outro.length > 0 && (
                <Dialogue lines={summary.outro} compact />
              )}
            </section>
          )}
        </div>

        <footer style={R.foot}>
          {climbing && abyss?.onEnd ? <>
            <button className="rs-retry" onClick={() => { sfx.ui('back'); abyss.onEnd!(); }}>등반 끝내기 (데이터 +{abyss.bonus})</button>
            <button className="cta rs-done" onClick={() => { sfx.ui('confirm'); (abyss.onContinue ?? onDone)(); }}>다음 층으로</button>
          </> : frontier && !frontier.ended && frontier.onBack ? <>
            <button className="rs-retry" onClick={() => { sfx.ui('back'); onDone(); }}>정비로 돌아가기</button>
            <button className="cta rs-done" onClick={() => { sfx.ui('confirm'); frontier.onBack!(); }}>개척 지도로</button>
          </> : lost && onRetry ? <>
            <button className="rs-retry rs-min" onClick={() => { sfx.ui('back'); onDone(); }}>정비로</button>
            {onRegroup && <button className="rs-retry" onClick={() => { sfx.ui('confirm'); onRegroup(); }}>출격 준비로</button>}
            <button className="cta rs-done" onClick={() => { sfx.ui('confirm'); onRetry(); }}>다시 도전</button>
          </> : <>
            {onNext && !onEnding && <button className="rs-retry" onClick={() => { sfx.ui('back'); onDone(); }}>정비로</button>}
            {onRetry && <button className="rs-retry" onClick={() => { sfx.ui('confirm'); onRetry(); }}>같은 편성으로 재도전</button>}
            {onEnding && <button className="cta rs-done" onClick={() => { sfx.ui('confirm'); onEnding(); }}>결말 보기</button>}
            {onNext && !onEnding
              ? <button className="cta rs-done rs-next" onClick={() => { sfx.ui('confirm'); onNext.go(); }}><span>다음 작전</span><small>{onNext.name}</small></button>
              : <button className={onEnding ? 'rs-retry' : 'cta rs-done'} onClick={() => { sfx.ui('back'); onDone(); }}>정비로 돌아가기</button>}
          </>}
        </footer>
      </div>
    </div>
  );
}

/** 5.131 난이도 권하기: 너무 쉽게 이겼거나 졌을 때 한 줄 */
function Suggest({ s }: { s: DifficultySuggest }) {
  const [done, setDone] = useState<'yes' | 'never' | null>(null);
  const name = `「${s.label}」`;
  return (
    <div className="rs-suggest" role="status">
      <span className="what">
        {done === 'yes' ? <b>다음 출격부터 {name} 난이도로 싸웁니다.</b>
          : done === 'never' ? '이 난이도에서는 더 권하지 않습니다. 난이도는 출격 준비 화면에서 언제든 바꿀 수 있습니다.'
            : s.up ? <><b>기지가 거의 다치지 않았습니다.</b> {name}에 도전하면 보상이 {s.rewardPct}%입니다.</>
              : <><b>한 단계 낮춰 볼 수 있습니다.</b> {name}의 보상은 {s.rewardPct}%입니다.</>}
      </span>
      {!done && <span className="acts">
        {s.onNever && <button className="cbtn ghost" onClick={() => { sfx.ui('back'); s.onNever!(); setDone('never'); }}>그만 권하기</button>}
        <button className="cbtn go" onClick={() => { sfx.ui('confirm'); s.onAccept(); if (s.up) setDone('yes'); }}>{s.up ? '난이도 올리기' : `${name}으로 재도전`}</button>
      </span>}
    </div>
  );
}

/** 보상 숫자가 0에서 차오른다 (한 번). 동작 줄이기면 바로 끝값 */
function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || to <= 0) { setV(to); return; }
    let raf = 0; const t0 = performance.now() + 250, dur = 900;
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / dur));
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>+{v}</>;
}

/** 결과 상징: 승리 = 퍼지는 고리 위로 솟는 쐐기 셋 / 패배 = 금 간 기지 / 종료 = 접힌 깃발 */
function Scene({ outcome, color }: { outcome: BattleSummary['outcome']; color: string }) {
  return (
    <svg width={72} height={72} viewBox="-36 -36 72 72" aria-hidden style={{ flex: 'none' }}>
      {outcome === 'victory' && <>
        <circle className="scene-ring" r={6} fill="none" stroke={color} strokeWidth={2} />
        <path d="M-26 6 L26 6 L22 14 L-22 14 Z" fill={color} opacity={0.35} />
        {[-14, 0, 14].map((x, i) => (
          <path key={x} className="scene-rise" style={{ animationDelay: `${0.15 * i}s` }}
            d={`M${x - 7} ${2 - (i === 1 ? 10 : 0)} L${x} ${-10 - (i === 1 ? 10 : 0)} L${x + 7} ${2 - (i === 1 ? 10 : 0)} L${x} ${-3 - (i === 1 ? 10 : 0)} Z`} fill={color} />
        ))}
      </>}
      {outcome === 'defeat' && <>
        <path d="M0 -26 L22 -13 L22 13 L0 26 L-22 13 L-22 -13 Z" fill="#2a1a1c" stroke={color} strokeWidth={2} />
        <path className="scene-crack" d="M-4 -26 L2 -10 L-6 0 L4 10 L-2 26" fill="none" stroke={color} strokeWidth={2.5} />
        <path className="scene-crack" d="M2 -10 L16 -6 M-6 0 L-18 6" fill="none" stroke={color} strokeWidth={1.8} style={{ animationDelay: '0.5s' }} />
      </>}
      {outcome === 'retreat' && <>
        <path d="M-12 26 L-12 -24" stroke={color} strokeWidth={2.5} />
        <path className="scene-rise" d="M-12 -24 L16 -16 L-12 -6 Z" fill={color} opacity={0.6} />
      </>}
    </svg>
  );
}

function Stats({ summary: s }: { summary: BattleSummary }) {
  const rows: Array<[string, string]> = [
    ['작전 시간', fmtTime(s.time)],
    ['처치한 적', `${s.kills}`],
  ];
  if (s.endless) rows.unshift(['막은 웨이브', `${s.wavesCleared}`]);
  return (
    <div style={S.stats}>
      {rows.map(([k, v]) => (
        <div key={k} style={S.stat}><span style={{ color: 'var(--ink-dim)' }}>{k}</span><b className="tnum" style={{ fontSize: 22 }}>{v}</b></div>
      ))}
      <div style={{ ...S.stat, gridColumn: '1 / -1' }}>
        <span style={{ color: 'var(--ink-dim)' }}>보상</span>
        {s.noReward
          ? <span style={{ color: 'var(--threat)' }}>테스트 옵션(전체 해금)을 켜서 보상이 없습니다</span>
          : <b className="tnum" style={{ fontSize: 18 }}>사령관 경험치 {s.reward.commanderExp}, 개척 데이터 {s.reward.frontierData}</b>}
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div style={S.backdrop}>
      <div className="cut" style={S.panel} role="dialog">{children}</div>
    </div>
  );
}

const S = {
  backdrop: { position: 'absolute', inset: 0, background: 'rgba(8,12,19,0.72)', display: 'grid', placeItems: 'center', zIndex: 20 },
  panel: { width: 'min(560px, 90vw)', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', padding: '22px 26px', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--line)', display: 'grid', gap: 14 },
  h2: { margin: 0, fontSize: 24 },
  p: { margin: 0, fontSize: 16, lineHeight: 1.5, color: 'var(--ink)' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 },
  stat: { display: 'grid', gap: 2, padding: '10px 12px', background: 'var(--bg)' },
  bonus: { display: 'grid', gap: 4, padding: '10px 12px', background: 'var(--bg)' },
  row: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  btn: { minHeight: 60, minWidth: 140, fontSize: 16 },
} satisfies Record<string, CSSProperties>;

/** 결과 화면(3.47) — 작전 개요 화면과 같은 치수 */
const R = {
  backdrop: { position: 'absolute', inset: 0, background: 'rgba(8,12,19,0.95)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', display: 'grid', placeItems: 'center', zIndex: 20, padding: '16px 24px' },
  sheet: { width: 'min(1120px, 100%)', maxHeight: '100%', display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', gap: 16, minHeight: 0 },
  hero: {
    display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', padding: '16px 22px',
    background: 'linear-gradient(115deg, color-mix(in srgb, var(--g) 24%, var(--panel)) 0%, var(--panel) 60%)', boxShadow: 'inset 4px 0 0 var(--g)',
  },
  kicker: { fontSize: 13, color: 'var(--ink-dim)' },
  title: { margin: 0, fontSize: 32, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.01em' },
  lead: { display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' },
  body: { display: 'grid', gap: 36, minHeight: 0 },
  col: { display: 'grid', alignContent: 'start', gap: 10, overflowY: 'auto', touchAction: 'pan-y', minHeight: 0 },
  panel: { display: 'grid', alignContent: 'start', gap: 10, padding: '14px 18px', background: 'var(--panel)' },
  h3: { margin: '8px 0 0', paddingBottom: 6, fontSize: 16, borderBottom: '1px solid var(--line)' },
  p: { margin: 0, fontSize: 15, lineHeight: 1.5 },
  note: { margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--ink-dim)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13 },
  stats: { display: 'flex', flexWrap: 'wrap', gap: '8px 30px', margin: 0 },
  stat: { display: 'grid', gap: 0 },
  statK: { fontSize: 12, color: 'var(--ink-dim)' },
  statV: { margin: 0, fontSize: 24, fontWeight: 800 },
  rewards: { display: 'flex', flexWrap: 'wrap', gap: '8px 34px' },
  reward: { display: 'grid', gap: 0 },
  big: { fontSize: 30, fontWeight: 800, color: 'var(--accent)' },
  bonusRow: { display: 'flex', gap: 8, alignItems: 'center', padding: '8px 12px', background: 'var(--bg)', fontSize: 15, flexWrap: 'wrap' },
  pill: { fontSize: 12, padding: '2px 8px', borderRadius: 10, background: 'var(--panel-hi)', color: 'var(--ink-dim)', whiteSpace: 'nowrap' },
  flag: { display: 'grid', gap: 2, padding: '8px 12px', background: 'var(--bg)' },
  foot: { display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' },
  retry: { minHeight: 64, minWidth: 200, fontSize: 16 },
  done: { minHeight: 64, minWidth: 240, fontSize: 20, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: 'none' },
} satisfies Record<string, CSSProperties>;
