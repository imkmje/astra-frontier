/**
 * 출격 브리핑: 작전 개요 · 주 목표 · 보너스 목표 · 보상을 보여 주고,
 * 그 자리에서 주력 사령관 · 부관 · 난이도를 고른 뒤 출격한다.
 * 왼쪽 = 무엇을 할지(작전), 오른쪽 = 누구로 어떻게(편성). 출격 버튼은 오른쪽 아래 고정.
 * 3.45: 작전 이름·지형·공세 수를 맨 위 표제로, 지도는 진격 순서를 잇는 전술판으로, 목표는 단계 줄로,
 *       편성은 이름표 대신 초상화 줄로 줄여 한 화면에 더 많이 보이게.
 */
import { originName } from '../data/origins';
import { Icon } from './Icon';
import type { CSSProperties } from 'react';
import { commanders, deputyOptions, progression } from '../data/registry';
import { groupByOrigin, groupDeputiesByOrigin } from '../data/origins';
import { DIFFICULTIES, difficultyOf } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';
import { expRecipients, levelFromExp, masteryFor } from '../store/saveManager';
import { areaLabel, areaMul } from '../engine/areaScale';
import { BIOME_NAME, MapPreview } from './MapPreview';
import { Portrait } from './Portrait';
import { Dialogue } from './Dialogue';
import { CHAPTERS } from '../data/chapters';
import { fmtTime } from './TopBar';

const DIFF_KEY = 'astra-frontier.difficulty';

export function loadDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(DIFF_KEY);
    return v === 'easy' || v === 'hard' ? v : 'normal';
  } catch { return 'normal'; }
}
export function saveDifficulty(d: Difficulty): void {
  try { localStorage.setItem(DIFF_KEY, d); } catch { /* 무시 */ }
}

interface Props {
  mission: MissionDef;
  save: SaveData;
  difficulty: Difficulty;
  unlockAll: boolean;
  onPick: (role: 'main' | 'deputy' | 'ally' | 'doctrine', id: string) => void;
  onDifficulty: (d: Difficulty) => void;
  onBack: () => void;
  onLaunch: () => void;
  /** 오늘의 작전으로 출격할 때: 특수 조건 */
  daily?: { name: string; description: string; done: boolean } | null;
  /** 3.19 무작위 전장 보상 가산 (예: 25 → +25%) */
  randomBonus?: number;
  randomCmdrBonus?: number;
  /** 3.48 작전 변수 */
  weekly?: { rules: Array<{ name: string; description: string; bonus: number }>; bonus: number; done: boolean } | null;
}

export function BriefingScreen({ mission: m, save, difficulty, unlockAll, onPick, onDifficulty, onBack, onLaunch, daily, weekly, randomBonus, randomCmdrBonus }: Props) {
  const diff = difficultyOf(difficulty);
  const endless = m.mode === 'endless';
  const rec = save.missions[m.id];
  const lo = save.loadout;
  const main = commanders.find((c) => c.id === lo.mainCommanderId);
  const accent = main?.themeColor ?? '#4fd1e8';
  const mul = (n: number) => Math.round(n * diff.rewardMul);
  const biome = m.map.terrain.biome ?? 'dust';
  const mainLv = main ? (unlockAll ? 99 : levelFromExp(save.commanders[main.id]?.exp ?? 0, progression)) : 1;
  const area = areaMul(mainLv, masteryFor(save, main?.id, progression));
  const allyCmdr = commanders.find((c) => c.id === lo.allyId);
  const dep = deputyOptions.find((o) => o.id === lo.deputyId);
  const bonuses = [
    daily && { tone: '#f0c03c', title: `오늘의 작전 · ${daily.name}`, text: `${daily.description} ${daily.done ? '(오늘 보상은 이미 받음)' : '오늘 처음 승리하면 보상 1.5배.'}` },
    !!randomBonus && { tone: '#7fd1ff', title: `무작위 전장 +${randomBonus}%`, text: '이기든 지든 이번 판 보상에 붙는다.' },
    !!weekly && { tone: '#ff8a5c', title: `작전 변수 · 규칙 ${weekly.rules.length}개`, text: weekly.done ? '이번 주 보상은 이미 받았다. 연습으로 다시 할 수 있다.' : `이번 주 처음 승리하면 보상 +${weekly.bonus}% (규칙 보상의 합).` },
    ...(weekly?.rules ?? []).map((r) => ({ tone: '#ff8a5c', title: `${r.name} · +${Math.round(r.bonus * 100)}%`, text: r.description })),
    !!randomCmdrBonus && { tone: '#7fd1ff', title: `무작위 사령관 +${randomCmdrBonus}%`, text: `주력을 바꾸면 사라진다.${randomBonus ? ' 무작위 전장과 곱해진다.' : ''}` },
  ].filter(Boolean) as Array<{ tone: string; title: string; text: string }>;
  const stats: Array<[string, string]> = [
    ['권장', `Lv.${m.recommendedLevel}`],
    ['지형', BIOME_NAME[biome] ?? ''],
    ...(endless ? [['최고 기록', `${rec?.bestWaves ?? 0}웨이브`] as [string, string]]
      : [['공세', `${m.waves.length}회`] as [string, string], ['기록', rec?.clears ? `${rec.clears}회 성공${rec.bestTimeSec ? ` · 최단 ${fmtTime(rec.bestTimeSec)}` : ''}` : '첫 도전'] as [string, string]]),
  ];
  /** 초상화 줄 (세력별 묶음) — 정비 화면과 같은 모양 */
  const strip = (list: typeof commanders, sel: string | undefined, role: 'main' | 'ally', label: string) => (
    <div className="hq-switch" role="radiogroup" aria-label={label}>
      {groupByOrigin(list).map((g) => (
        <div key={g.origin} className="hq-group" role="group" aria-label={originName(g.origin)}>
          <span>{originName(g.origin)}</span>
          <div>
            {g.items.map((c) => (
              <button key={c.id} role="radio" aria-checked={sel === c.id} className="cut" style={{ ['--cmdr' as string]: c.themeColor }}
                aria-label={`${c.name} — ${c.title} · Lv.${levelFromExp(save.commanders[c.id]?.exp ?? 0, progression)}`} onClick={() => onPick(role, c.id)}>
                <Portrait id={c.id} color={c.themeColor} size={44} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ ...S.root, ['--cmdr' as string]: accent }}>
      <header style={S.head}>
        <button className="cbtn cut" style={{ minWidth: 112 }} onClick={onBack}><Icon name="back" size={16} /> 정비로</button>
        <span style={{ ...S.dim, fontSize: 14 }}>출격 브리핑</span>
        <span style={{ ...S.dim, marginLeft: 'auto', whiteSpace: 'nowrap' }}>난이도 {diff.label} · 보상 {Math.round(diff.rewardMul * 100)}%</span>
      </header>

      <main style={S.main}>
        <section style={S.col}>
          <div className="cut" style={{ ...S.hero, ['--g' as string]: accent }}>
            <span style={S.kicker}>{endless ? '상시 작전 · 연습' : `${CHAPTERS[m.chapter ?? 1]?.name ?? ''} · 작전 ${m.order}`}</span>
            <h2 style={S.title}>{m.name}</h2>
            <p style={{ ...S.p, color: 'var(--ink)', maxWidth: '62ch' }}>{m.briefing}</p>
            <dl style={S.stats}>
              {stats.map(([k, v]) => (
                <div key={k} style={S.stat}><dt style={S.statK}>{k}</dt><dd style={S.statV} className="tnum">{v}</dd></div>
              ))}
            </dl>
          </div>

          {bonuses.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(2, bonuses.length)}, minmax(0, 1fr))`, gap: 8 }}>
              {bonuses.map((b) => (
                <div key={b.title} className="cut" style={{ ...S.flag, boxShadow: `inset 3px 0 0 ${b.tone}` }}>
                  <b style={{ color: b.tone }}>{b.title}</b><span style={S.dim}>{b.text}</span>
                </div>
              ))}
            </div>
          )}

          <div className="cut" style={S.panel}>
            <MapPreview mission={m} accent={accent} />
            {!endless && m.objectives.length > 0 && (
              <>
                <h3 style={S.h3}>주 목표</h3>
                <ol style={S.steps}>
                  {m.objectives.map((o, i) => (
                    <li key={o.id} style={S.stepRow}>
                      <span style={{ ...S.stepNum, background: accent }} className="tnum">{i + 1}</span>
                      {i < m.objectives.length - 1 && <span aria-hidden style={S.stepLine} />}
                      <span style={{ fontSize: 15, lineHeight: 1.45, paddingTop: 2 }}>{o.label}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {endless && (
              <>
                <h3 style={S.h3}>규칙</h3>
                <p style={S.p}>공세가 끝없이 옵니다. 기지가 무너지거나 직접 작전을 끝낼 때까지 막은 웨이브 수만큼 보상을 받습니다.</p>
              </>
            )}
            {(m.bonusObjectives?.length ?? 0) > 0 && (
              <>
                <h3 style={S.h3}>보너스 목표 <small style={S.dim}>승패와 상관없이 추가 보상</small></h3>
                <div style={{ display: 'grid', gap: 6 }}>
                  {m.bonusObjectives!.map((b) => (
                    <div key={b.id} style={S.bonusRow}>
                      <Icon name="goal" size={14} />
                      <span style={{ flex: 1 }}>{b.label}</span>
                      <span className="tnum" style={S.pill}>경험치 {b.reward.commanderExp}</span>
                      <span className="tnum" style={S.pill}>데이터 {b.reward.frontierData}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="cut" style={S.panel}>
            {!endless && (
              <div style={S.rewards}>
                <div style={S.reward}><span style={S.statK}>성공 경험치</span><b className="tnum" style={S.big}>{mul(m.rewards.commanderExp)}</b></div>
                <div style={S.reward}><span style={S.statK}>개척 데이터</span><b className="tnum" style={S.big}>{mul(m.rewards.frontierData)}</b></div>
                {!rec?.clears && m.rewards.firstClearBonus && (
                  <div style={S.reward}><span style={S.statK}>첫 성공 추가</span>
                    <b className="tnum" style={{ ...S.big, fontSize: 18 }}>+{m.rewards.firstClearBonus.commanderExp ?? 0} · +{m.rewards.firstClearBonus.frontierData ?? 0}</b></div>
                )}
              </div>
            )}
            {(() => {
              const who = expRecipients(lo, commanders.map((c) => c.id));
              const label = { main: '주력', deputy: '부관', ally: '협동' } as const;
              return (
                <p style={{ ...S.p, fontSize: 14 }} className="tnum" aria-label="경험치 받는 사령관">
                  <span style={S.dim}>경험치 나눔 </span>
                  {who.map((r, i) => {
                    const c = commanders.find((x) => x.id === r.id)!;
                    return (
                      <span key={r.id}>{i > 0 && <span style={S.dim}> · </span>}
                        <b style={{ color: c.themeColor }}>{c.name}</b> <span style={S.dim}>{label[r.role]} {Math.round(r.ratio * 100)}%</span>
                      </span>
                    );
                  })}
                </p>
              );
            })()}
            {unlockAll && <p style={{ ...S.p, color: 'var(--threat)' }}>테스트 옵션(전체 해금)이 켜져 있어 이번 출격은 보상이 없습니다.</p>}
          </div>

          {m.dialogue?.intro && m.dialogue.intro.length > 0 && (
            <div className="cut" style={S.panel}>
              <h3 style={{ ...S.h3, marginTop: 0 }}>출격 전 교신</h3>
              <Dialogue lines={m.dialogue.intro} />
            </div>
          )}
        </section>

        <section style={S.side}>
          <div className="cut" style={{ ...S.panel, overflowY: 'auto', touchAction: 'pan-y', minHeight: 0 }}>
            {main && (
              <div style={S.lead}>
                <Portrait id={main.id} color={main.themeColor} size={72} />
                <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                  <span style={S.statK}>주력 사령관 · {originName(main.origin)}</span>
                  <b style={{ fontSize: 22, color: main.themeColor, lineHeight: 1.15 }}>{main.name}</b>
                  <span style={S.dim}>{main.title} · Lv.{unlockAll ? '전체' : mainLv}{area > 1.001 ? ` · 범위 ${areaLabel(area)}` : ''}</span>
                </div>
              </div>
            )}
            {strip(commanders, lo.mainCommanderId, 'main', '주력 사령관')}
            {main && (main.doctrines?.length ?? 0) > 0 && (() => {
              const chosen = save.commanders[main.id]?.doctrine;
              const opts = [{ id: '', name: main.passive.name, description: main.passive.description, unlockLevel: 1 }, ...main.doctrines!];
              const active = opts.find((o) => o.id === (chosen ?? '') && mainLv >= o.unlockLevel) ?? opts[0];
              return (
                <>
                  <h3 style={S.h3}>교리 <small style={S.dim}>기본 패시브 대신 하나</small></h3>
                  <div style={{ ...S.chips, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="radiogroup" aria-label="교리">
                    {opts.map((o) => {
                      const locked = mainLv < o.unlockLevel;
                      const on = o.id === active.id;
                      return (
                        <button key={o.id || 'base'} className="cbtn cut" role="radio" aria-checked={on} disabled={locked}
                          onClick={() => onPick('doctrine', o.id)}
                          style={{ ...S.chip, minHeight: 52, opacity: locked ? 0.45 : 1, boxShadow: on ? `inset 0 0 0 2px ${main.themeColor}` : undefined }}>
                          <b style={{ fontSize: 14 }}>{o.name}</b>
                          <span style={S.dim}>{locked ? `Lv.${o.unlockLevel}에 해금` : o.id ? '교리' : '기본 패시브'}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p style={S.note}>{active.name} — {active.description}</p>
                </>
              );
            })()}
            {main && !(main.doctrines?.length) && <p style={S.note}>패시브 <b style={{ color: 'var(--ink)' }}>{main.passive.name}</b> — {main.passive.description}</p>}
            {main?.mechanic && <p style={S.note}>고유 장치 <b style={{ color: main.themeColor }}>{main.mechanic.name}</b> — {main.mechanic.description}</p>}

            <h3 style={S.h3}>지원 부관</h3>
            <div className="hq-switch" role="radiogroup" aria-label="지원 부관">
              {groupDeputiesByOrigin(deputyOptions).map((g) => (
                <div key={g.key} className="hq-group" role="group" aria-label={g.label}>
                  <span>{g.label}</span>
                  <div>
                    {g.items.map((d) => {
                      const blocked = lo.mainCommanderId === d.id;
                      return (
                        <button key={d.id} role="radio" aria-checked={lo.deputyId === d.id} disabled={blocked} className="cut" style={{ ['--cmdr' as string]: d.themeColor, opacity: blocked ? 0.25 : undefined }}
                          aria-label={`${d.name} — ${blocked ? '주력으로 편성됨' : d.skill.name}`} onClick={() => onPick('deputy', d.id)}>
                          <Portrait id={d.id} color={d.themeColor} size={44} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {dep && (
              <p style={S.note}>
                <b style={{ color: dep.themeColor }}>{dep.name}</b> · 패시브 <b style={{ color: 'var(--ink)' }}>{dep.passive.name}</b> — {dep.passive.description}
                <br />스킬 <b style={{ color: 'var(--ink)' }}>{dep.skill.name}</b> <span style={{ color: 'var(--ether)' }}>(에테르 {dep.skill.etherCost} · {dep.skill.cooldown}초)</span> — {dep.skill.description}
              </p>
            )}

            <h3 style={S.h3}>AI 아군 사령관 <small style={S.dim}>자기 자원으로 병력을 뽑아 함께 싸운다</small></h3>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="hq-switch">
                <div className="hq-group">
                  <span>없음</span>
                  <div>
                    <button role="radio" aria-checked={!lo.allyId} className="cut" aria-label="단독 출격" onClick={() => onPick('ally', '')}
                      style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>단독</button>
                  </div>
                </div>
              </div>
              {strip(commanders.filter((c) => c.id !== lo.mainCommanderId), lo.allyId, 'ally', 'AI 아군 사령관')}
            </div>
            <p style={S.note}>{allyCmdr
              ? <><b style={{ color: allyCmdr.themeColor }}>{allyCmdr.name}</b> · {allyCmdr.title} · Lv.{levelFromExp(save.commanders[allyCmdr.id]?.exp ?? 0, progression)}</>
              : '혼자 출격합니다.'}</p>

            <h3 style={S.h3}>난이도</h3>
            <div style={{ ...S.chips, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="radiogroup" aria-label="난이도">
              {DIFFICULTIES.map((d) => {
                const on = d.id === difficulty;
                return (
                  <button key={d.id} className="cbtn cut" role="radio" aria-checked={on} onClick={() => onDifficulty(d.id)}
                    style={{ ...S.chip, minHeight: 52, justifyItems: 'center', boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                    <b>{d.label}</b>
                    <span className="tnum" style={S.dim}>보상 {Math.round(d.rewardMul * 100)}%</span>
                  </button>
                );
              })}
            </div>
            <p style={S.note}>{diff.description}</p>
          </div>

          <button className="cbtn cut" style={S.launch} onClick={onLaunch}>출격</button>
        </section>
      </main>
    </div>
  );
}

const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' },
  head: { display: 'flex', alignItems: 'center', gap: 16, padding: '10px 18px', background: 'var(--panel)', borderBottom: '1px solid var(--line)' },
  main: { flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: 16, padding: 16 },
  col: { display: 'grid', alignContent: 'start', gap: 12, overflowY: 'auto', touchAction: 'pan-y', minHeight: 0, paddingRight: 2 },
  hero: {
    display: 'grid', gap: 8, padding: '18px 22px 16px', background: 'linear-gradient(115deg, color-mix(in srgb, var(--g) 22%, var(--panel)) 0%, var(--panel) 55%)',
    boxShadow: 'inset 4px 0 0 var(--g)',
  },
  kicker: { fontSize: 13, color: 'var(--ink-dim)' },
  title: { margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.01em' },
  stats: { display: 'flex', flexWrap: 'wrap', gap: '6px 22px', margin: '4px 0 0' },
  stat: { display: 'grid', gap: 0 },
  statK: { fontSize: 12, color: 'var(--ink-dim)' },
  statV: { margin: 0, fontSize: 16, fontWeight: 700 },
  flag: { display: 'grid', gap: 2, padding: '8px 12px', background: 'var(--panel)' },
  panel: { display: 'grid', alignContent: 'start', gap: 10, padding: '14px 18px', background: 'var(--panel)' },
  side: { display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 12, minHeight: 0 },
  h3: { margin: '6px 0 0', fontSize: 16 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.6 },
  note: { margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink-dim)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 },
  steps: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 },
  stepRow: { position: 'relative', display: 'grid', gridTemplateColumns: '28px 1fr', gap: 10, alignItems: 'start' },
  stepNum: { width: 26, height: 26, borderRadius: 13, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14, color: '#111210', zIndex: 1 },
  stepLine: { position: 'absolute', left: 12, top: 26, bottom: -10, width: 2, background: 'var(--line-strong)' },
  bonusRow: { display: 'flex', gap: 8, alignItems: 'center', padding: '8px 12px', background: 'var(--bg)', fontSize: 15, flexWrap: 'wrap' },
  pill: { fontSize: 12, padding: '2px 8px', borderRadius: 10, background: 'var(--panel-hi)', color: 'var(--ink-dim)', whiteSpace: 'nowrap' },
  rewards: { display: 'flex', flexWrap: 'wrap', gap: '8px 28px' },
  reward: { display: 'grid', gap: 0 },
  big: { fontSize: 26, fontWeight: 800, color: 'var(--accent)' },
  lead: { display: 'flex', gap: 14, alignItems: 'center' },
  groupHead: { fontSize: 13, color: 'var(--ink-dim)', paddingLeft: 2 },
  chips: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 },
  chip: { display: 'grid', justifyItems: 'start', alignContent: 'center', gap: 2, minHeight: 60, padding: '6px 12px', textAlign: 'left' },
  launch: { minHeight: 72, fontSize: 22, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: 'none' },
} satisfies Record<string, CSSProperties>;
