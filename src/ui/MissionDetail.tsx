/**
 * 4.5: 작전 고르기 화면 오른쪽의 작전 설명.
 * 표제(장·번호, 이름, 개요, 권장·지형·공세·기록) → 특수 조건 → 전술판 지도 → 주 목표 → 보너스 목표 → 보상.
 * (4.4까지는 출격 준비 화면 왼쪽에 있던 내용)
 */
import type { CSSProperties } from 'react';
import { Icon } from './Icon';
import { CHAPTERS, SIDE_CHAPTER, chapterOf, isSideOp } from '../data/chapters';
import { missions } from '../data/registry';
import { difficultyOf } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';
import { BIOME_NAME, MapPreview } from './MapPreview';
import { fmtTime } from './TopBar';

export interface MissionFlag { tone: string; title: string; text: string }

/** 오늘의 작전·작전 변수·무작위 보상을 한 줄 설명 목록으로 */
export function missionFlags(o: {
  daily?: { name: string; description: string; done: boolean } | null;
  weekly?: { rules: Array<{ name: string; description: string; bonus: number }>; bonus: number; done: boolean } | null;
  /** (4.84) 출격 준비에서 직접 고른 작전 변수 */
  picked?: { rules: Array<{ name: string; description: string; bonus: number }>; bonus: number } | null;
  randomBonus?: number;
  randomCmdrBonus?: number;
  marked?: { name: string; bonus: number; text: string };
}): MissionFlag[] {
  const { daily, weekly, picked, randomBonus, randomCmdrBonus, marked } = o;
  return [
    daily && { tone: '#f0c03c', title: `오늘의 작전: ${daily.name}`, text: `${daily.description} ${daily.done ? '(오늘 보상은 이미 받음)' : '오늘 처음 승리하면 보상 1.5배.'}` },
    !!randomBonus && { tone: '#7fd1ff', title: `무작위 전장 +${randomBonus}%`, text: '이기든 지든 이번 판 보상에 붙습니다.' },
    !!weekly && { tone: '#ff8a5c', title: `작전 변수: 규칙 ${weekly.rules.length}개`, text: weekly.done ? '이번 주 보상은 이미 받았습니다. 연습으로 다시 할 수 있습니다.' : `이번 주 처음 승리하면 보상 +${weekly.bonus}% (규칙 보상의 합).` },
    ...(weekly?.rules ?? []).map((r) => ({ tone: '#ff8a5c', title: `${r.name} +${Math.round(r.bonus * 100)}%`, text: r.description })),
    !!picked && { tone: '#ff8a5c', title: `작전 변수 ${picked.rules.length}개: 보상 +${picked.bonus}%`, text: `이기면 매번 붙습니다. 고른 규칙: ${picked.rules.map((r) => r.name).join(', ')}.` },
    !!marked && { tone: '#ffb347', title: `${marked.name} +${marked.bonus}%`, text: marked.text },
    !!randomCmdrBonus && { tone: '#7fd1ff', title: `무작위 사령관 +${randomCmdrBonus}%`, text: `주력을 바꾸면 사라집니다.${randomBonus ? ' 무작위 전장과 곱해집니다.' : ''}` },
  ].filter(Boolean) as MissionFlag[];
}

/** 5.198.10 그 장에서 몇째 작전인가. 통째로 센 번호는 외전과 9·10장이 겹치고 중간이 비어 쓰지 않는다 */
export const missionNo = (m: MissionDef): number => missions.filter((x) => chapterOf(x) === chapterOf(m)).findIndex((x) => x.id === m.id) + 1;

export function missionKicker(m: MissionDef): string {
  if (m.mode === 'endless') return '상시 작전, 연습';
  if (isSideOp(m)) return (CHAPTERS[SIDE_CHAPTER].name.split(' · ')[1] ?? ''); // 외전은 작전 이름에 이미 「외전」이 있다
  return `${(CHAPTERS[m.chapter ?? 1]?.name ?? '').replace(' · ', ' ')}, 작전 ${missionNo(m)}`;
}

export function MissionDetail({ mission: m, save, difficulty, accent, flags }: {
  mission: MissionDef; save: SaveData; difficulty: Difficulty; accent: string; flags: MissionFlag[];
}) {
  const diff = difficultyOf(difficulty);
  const endless = m.mode === 'endless';
  const rec = save.missions[m.id];
  const mul = (n: number) => Math.round(n * diff.rewardMul);
  const biome = m.map.terrain.biome ?? 'dust';
  const stats: Array<[string, string]> = [
    ['권장', `Lv.${m.recommendedLevel}`],
    ['지형', BIOME_NAME[biome] ?? ''],
    ...(endless ? [['최고 기록', `${rec?.bestWaves ?? 0}웨이브`] as [string, string]]
      : [['공세', `${m.waves.filter((w) => !w.allied).length}회`] as [string, string], ['기록', rec?.clears ? `${rec.clears}회 성공${rec.bestTimeSec ? `, 최단 ${fmtTime(rec.bestTimeSec)}` : ''}${rec.bestDifficulty ? `, 최고 ${difficultyOf(rec.bestDifficulty).label}` : ''}` : '첫 도전'] as [string, string]]),
  ];
  return (
    <div style={S.wrap}>
      {/* 5.0.1 지도를 크게 깔고 그 위 왼쪽 위에 장·작전 이름을 얹는다 */}
      <div className="md-hero">
        <MapPreview mission={m} accent={accent} titled />
        <div className="md-hero-t">
          <span>{missionKicker(m)}</span>
          <h2>{m.name}</h2>
        </div>
      </div>
      <p style={{ ...S.p, maxWidth: '62ch' }}>{m.briefing}</p>
      {!!m.notes?.length && (
        <section className="md-notes" aria-label="알아 둘 것">
          <b>알아 둘 것</b>
          <ul>{m.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      )}
      <dl style={S.stats}>
        {stats.map(([k, v]) => (
          <div key={k} style={S.stat}><dt style={S.statK}>{k}</dt><dd style={S.statV} className="tnum">{v}</dd></div>
        ))}
      </dl>

      {flags.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(2, flags.length)}, minmax(0, 1fr))`, gap: '8px 16px' }}>
          {flags.map((b) => (
            <div key={b.title} className="md-flag" style={{ ['--tone' as string]: b.tone }}><b style={{ color: b.tone }}>{b.title}</b><span style={S.dim}>{b.text}</span></div>
          ))}
        </div>
      )}

      {!endless && m.objectives.length > 0 && (
        <div style={{ display: 'grid', gap: 8 }}>
          <h3 style={S.h3}>주 목표</h3>
          <ol className="md-steps">
            {m.objectives.map((o, i) => (
              <li key={o.id}><span style={{ background: accent }} className="tnum">{i + 1}</span>{o.label}</li>
            ))}
          </ol>
        </div>
      )}
      {endless && (
        <div style={{ display: 'grid', gap: 8 }}>
          <h3 style={S.h3}>규칙</h3>
          <p style={S.p}>공세가 끝없이 옵니다. 기지가 무너지거나 직접 작전을 끝낼 때까지 막은 웨이브 수만큼 보상을 받습니다.</p>
        </div>
      )}

      {(m.bonusObjectives?.length ?? 0) > 0 && (
        <div style={{ display: 'grid', gap: 6 }}>
          <h3 style={S.h3}>보너스 목표 <small style={S.dim}>승패와 상관없이 추가 보상</small></h3>
          {m.bonusObjectives!.map((b) => (
            <div key={b.id} style={S.bonusRow}>
              <Icon name="goal" size={14} />
              <span style={{ flex: 1 }}>{b.label}</span>
              <span className="tnum" style={S.pill}>경험치 {b.reward.commanderExp}</span>
              <span className="tnum" style={S.pill}>데이터 {b.reward.frontierData}</span>
            </div>
          ))}
        </div>
      )}

      {!endless && (
        <div style={{ display: 'grid', gap: 6 }}>
          <h3 style={S.h3}>성공 보상 <small style={S.dim}>난이도 {diff.label} 기준</small></h3>
          <div style={S.rewards}>
            <div style={S.reward}><span style={S.statK}>경험치</span><b className="tnum" style={S.big}>{mul(m.rewards.commanderExp)}</b></div>
            <div style={S.reward}><span style={S.statK}>개척 데이터</span><b className="tnum" style={S.big}>{mul(m.rewards.frontierData)}</b></div>
            {!rec?.clears && m.rewards.firstClearBonus && (
              <div style={S.reward}><span style={S.statK}>첫 성공 추가</span>
                <b className="tnum" style={{ ...S.big, fontSize: 18 }}>경험치 +{m.rewards.firstClearBonus.commanderExp ?? 0}, 데이터 +{m.rewards.firstClearBonus.frontierData ?? 0}</b></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  wrap: { display: 'grid', alignContent: 'start', gap: 14 },
  hero: { display: 'grid', gap: 8, paddingBottom: 14, borderBottom: '1px solid var(--line)' },
  kicker: { fontSize: 13, color: 'var(--ink-dim)' },
  title: { margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.01em' },
  stats: { display: 'flex', flexWrap: 'wrap', gap: '6px 22px', margin: '4px 0 0' },
  stat: { display: 'grid', gap: 0 },
  statK: { fontSize: 12, color: 'var(--ink-dim)' },
  statV: { margin: 0, fontSize: 16, fontWeight: 700 },
  flag: { display: 'grid', gap: 2, padding: '8px 12px', background: 'var(--panel)' },
  split: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)', gap: 18, alignItems: 'start' },
  h3: { margin: '6px 0 0', paddingBottom: 6, fontSize: 16, borderBottom: '1px solid var(--line)' },
  p: { margin: 0, fontSize: 15, lineHeight: 1.6 },
  dim: { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 },
  steps: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 },
  stepRow: { position: 'relative', display: 'grid', gridTemplateColumns: '28px 1fr', gap: 10, alignItems: 'start' },
  stepNum: { width: 26, height: 26, borderRadius: 13, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14, color: '#0a0e15', zIndex: 1 },
  stepLine: { position: 'absolute', left: 12, top: 26, bottom: -10, width: 2, background: 'var(--line-strong)' },
  bonusRow: { display: 'flex', gap: 8, alignItems: 'center', padding: '8px 2px', borderBottom: '1px solid var(--line)', fontSize: 15, flexWrap: 'wrap' },
  pill: { fontSize: 12, padding: '2px 8px', borderRadius: 10, background: 'var(--panel-hi)', color: 'var(--ink-dim)', whiteSpace: 'nowrap' },
  rewards: { display: 'flex', flexWrap: 'wrap', gap: '8px 28px' },
  reward: { display: 'grid', gap: 0 },
  big: { fontSize: 24, fontWeight: 800, color: 'var(--accent)' },
} satisfies Record<string, CSSProperties>;
