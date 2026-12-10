/** 작전 종료 확인 · 결과 화면 */
import { Icon } from './Icon';
import type { CSSProperties, ReactNode } from 'react';
import { partialRewardRatio } from '../store/saveManager';
import { difficultyOf } from '../engine/difficulty';
import type { BonusStatus, DialogueLine, Difficulty, TimelineSample } from '../engine/types';
import { Dialogue } from './Dialogue';
import { BattleGraph } from './BattleGraph';
import { fmtTime } from './TopBar';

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
  /** 일반 미션 진행도 0~1 (목표 몇 개를 끝냈는지 + 지금 목표 진행 정도) */
  progress?: number;
  difficulty?: Difficulty;
  /** 보너스 목표 결과 */
  bonus?: Array<{ label: string; status: BonusStatus; reward: { commanderExp: number; frontierData: number } }>;
  /** 달성한 보너스 목표 보상 합 (이미 reward 에 포함) */
  bonusReward?: { commanderExp: number; frontierData: number };
  /** 10초 간격 전투 기록 (그래프) */
  timeline?: TimelineSample[];
  /** (1.3) 승리 후 대화 */
  outro?: DialogueLine[];
  /** (1.5) 새로 이룬 도전 과제 */
  achievements?: string[];
  /** (3.18) 고유 장치 사용 횟수 */
  mechanicUses?: number;
  /** (3.36.4) 끝없는 전선: 이번 판 전까지의 최고 기록 */
  prevBestWaves?: number;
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
            : `지금까지 진행도 ${pct(summary.progress ?? 0)}만큼, 보상의 ${pct(partialRewardRatio('retreat', summary.progress ?? 0))}를 받습니다. (패배하면 ${pct(partialRewardRatio('defeat', summary.progress ?? 0))})`}
      </p>
      {summary.endless && <Stats summary={summary} />}
      <div style={S.row}>
        <button className="cbtn cut" style={S.btn} onClick={onCancel}>계속 싸우기</button>
        <button className="cbtn cut" style={{ ...S.btn, boxShadow: 'inset 0 0 0 2px var(--threat)' }} onClick={onConfirm}>작전 종료</button>
      </div>
      {onReport && (
        <button className="cbtn" style={{ minHeight: 48, background: 'transparent', boxShadow: 'none', color: 'var(--ink-dim)', textDecoration: 'underline' }} onClick={onReport}>
          문제가 있었나요? 문제 신고 코드 만들기
        </button>
      )}
    </Shell>
  );
}

export function ResultScreen({ summary, levelUps, onRetry, onDone }: {
  summary: BattleSummary; levelUps: Array<{ name: string; from: number; to: number }>; onRetry: () => void; onDone: () => void;
}) {
  const diff = difficultyOf(summary.difficulty);
  // 3.36.4: 끝없는 전선은 성공·실패가 없다 — 막은 웨이브 수가 곧 결과
  const best = summary.prevBestWaves ?? 0;
  const newBest = summary.endless && summary.wavesCleared > best;
  const color = summary.endless ? 'var(--accent)' : summary.outcome === 'victory' ? 'var(--accent)' : summary.outcome === 'defeat' ? 'var(--threat)' : 'var(--ink)';
  const title = summary.endless ? `${summary.wavesCleared}웨이브 방어` : TITLE[summary.outcome];
  return (
    <Shell>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <Scene outcome={summary.endless ? (newBest ? 'victory' : 'retreat') : summary.outcome} color={color} />
        <h2 style={{ ...S.h2, fontSize: 32, color }}>{title}</h2>
        <span style={{ color: 'var(--ink-dim)' }}>난이도 {diff.label}{diff.rewardMul !== 1 ? ` · 보상 ${pct(diff.rewardMul)}` : ''}</span>
      </div>
      {summary.endless && (
        <p style={{ ...S.p, fontWeight: 600, color: newBest ? '#ffd166' : 'var(--ink-dim)' }}>
          {newBest ? (best > 0 ? `새 최고 기록! (이전 ${best}웨이브)` : '첫 기록!') : `최고 기록 ${best}웨이브`}
        </p>
      )}
      {summary.reason && <p style={{ ...S.p, color: summary.endless ? 'var(--ink-dim)' : 'var(--threat)' }}>{summary.reason}</p>}
      {summary.outcome === 'victory' && summary.outro && summary.outro.length > 0 && <Dialogue lines={summary.outro} compact />}
      {summary.outcome !== 'victory' && !summary.endless && !summary.noReward && (
        <p style={S.p}>진행도 {pct(summary.progress ?? 0)} → 보상의 {pct(partialRewardRatio(summary.outcome === 'defeat' ? 'defeat' : 'retreat', summary.progress ?? 0))}를 받았습니다.</p>
      )}
      <Stats summary={summary} />
      {summary.timeline && <BattleGraph data={summary.timeline} />}
      {summary.bonus && summary.bonus.length > 0 && (
        <div style={S.bonus}>
          <span style={{ color: 'var(--ink-dim)', fontSize: 14 }}>보너스 목표 (달성하면 승패와 상관없이 보상 전액)</span>
          {summary.bonus.map((b) => (
            <div key={b.label} style={{ display: 'flex', gap: 10, fontSize: 15, color: b.status === 'done' ? 'var(--accent)' : 'var(--ink-dim)' }}>
              <span aria-hidden style={{ width: 14 }}><Icon name={b.status === 'done' ? 'check' : 'close'} size={14} /></span>
              <span style={{ flex: 1 }}>{b.label}</span>
              <span className="tnum">경험치 {b.reward.commanderExp} · 데이터 {b.reward.frontierData}</span>
            </div>
          ))}
        </div>
      )}
      {(summary.achievements ?? []).map((a) => (
        <p key={a} style={{ ...S.p, color: '#ffd166', fontWeight: 600 }}><Icon name="star" size={14} /> 도전 과제 달성 — {a}</p>
      ))}
      {levelUps.map((l) => (
        <p key={l.name} style={{ ...S.p, color: 'var(--accent)', fontWeight: 600 }}>{l.name} 레벨 {l.from} → {l.to}</p>
      ))}
      <div style={S.row}>
        <button className="cbtn cut" style={S.btn} onClick={onRetry}>같은 편성으로 재도전</button>
        <button className="cbtn cut" style={{ ...S.btn, boxShadow: 'inset 0 0 0 2px var(--accent)' }} onClick={onDone}>정비로 돌아가기</button>
      </div>
    </Shell>
  );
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
  backdrop: { position: 'absolute', inset: 0, background: 'rgba(11,11,9,0.72)', display: 'grid', placeItems: 'center', zIndex: 20 },
  panel: { width: 'min(560px, 90vw)', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', padding: '22px 26px', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--line)', display: 'grid', gap: 14 },
  h2: { margin: 0, fontSize: 24 },
  p: { margin: 0, fontSize: 16, lineHeight: 1.5, color: 'var(--ink)' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 },
  stat: { display: 'grid', gap: 2, padding: '10px 12px', background: 'var(--bg)' },
  bonus: { display: 'grid', gap: 4, padding: '10px 12px', background: 'var(--bg)' },
  row: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  btn: { minHeight: 60, minWidth: 140, fontSize: 17 },
} satisfies Record<string, CSSProperties>;
