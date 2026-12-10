/**
 * 출격 브리핑: 작전 개요 · 주 목표 · 보너스 목표 · 보상을 보여 주고,
 * 그 자리에서 주력 사령관 · 부관 · 난이도를 고른 뒤 출격한다.
 * 왼쪽 = 무엇을 할지(작전), 오른쪽 = 누구로 어떻게(편성). 출격 버튼은 오른쪽 아래 고정.
 */
import { originName } from '../data/origins';
import { Icon } from './Icon';
import type { CSSProperties } from 'react';
import { commanders, deputyOptions, progression } from '../data/registry';
import { groupByOrigin, groupDeputiesByOrigin } from '../data/origins';
import { DIFFICULTIES, difficultyOf } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';
import { expRecipients, levelFromExp } from '../store/saveManager';
import { MapPreview } from './MapPreview';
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
}

export function BriefingScreen({ mission: m, save, difficulty, unlockAll, onPick, onDifficulty, onBack, onLaunch, daily, randomBonus, randomCmdrBonus }: Props) {
  const diff = difficultyOf(difficulty);
  const endless = m.mode === 'endless';
  const rec = save.missions[m.id];
  const lo = save.loadout;
  const main = commanders.find((c) => c.id === lo.mainCommanderId);
  const accent = main?.themeColor ?? '#4fd1e8';
  const mul = (n: number) => Math.round(n * diff.rewardMul);
  return (
    <div style={{ ...S.root, ['--cmdr' as string]: accent }}>
      <header style={S.head}>
        <button className="cbtn cut" style={{ minWidth: 112 }} onClick={onBack}><Icon name="back" size={16} /> 정비로</button>
        <div style={{ display: 'grid', lineHeight: 1.2, minWidth: 0 }}>
          <span style={S.dim}>{endless ? '연습' : `${CHAPTERS[m.chapter ?? 1]?.name ?? ''} · 작전 ${m.order}`} · 권장 Lv.{m.recommendedLevel}</span>
          <strong style={{ fontSize: 24 }}>{m.name}</strong>
        </div>
        <span style={{ ...S.dim, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
          {endless ? `최고 기록 ${rec?.bestWaves ?? 0}웨이브` : `클리어 ${rec?.clears ?? 0}회${rec?.bestTimeSec ? ` · 최단 ${fmtTime(rec.bestTimeSec)}` : ''}`}
        </span>
      </header>

      <main style={S.main}>
        <section className="cut" style={S.panel}>
          {daily && (
            <div className="cut" style={{ padding: '10px 12px', boxShadow: 'inset 0 0 0 1px #f0c03c', display: 'grid', gap: 2 }}>
              <b style={{ color: '#f0c03c' }}>오늘의 작전 · {daily.name}</b>
              <span style={S.p}>{daily.description}</span>
              <span style={S.dim}>{daily.done ? '오늘 보상은 이미 받았습니다 (일반 보상만)' : '오늘 처음 승리하면 보상 1.5배'}</span>
            </div>
          )}
          {!!randomBonus && (
            <div className="cut" style={{ padding: '10px 12px', boxShadow: 'inset 0 0 0 1px #7fd1ff', display: 'grid', gap: 2 }}>
              <b style={{ color: '#7fd1ff' }}>무작위 전장 · 보상 +{randomBonus}%</b>
              <span style={S.dim}>이기든 지든 이번 판 보상에 붙습니다. 이 판을 치르면 새로 뽑을 수 있습니다.</span>
            </div>
          )}
          {!!randomCmdrBonus && (
            <div className="cut" style={{ padding: '10px 12px', boxShadow: 'inset 0 0 0 1px #7fd1ff', display: 'grid', gap: 2 }}>
              <b style={{ color: '#7fd1ff' }}>무작위 사령관 · 보상 +{randomCmdrBonus}%</b>
              <span style={S.dim}>주력 사령관을 다른 사람으로 바꾸면 이 보너스는 사라집니다.{randomBonus ? ' 무작위 전장 보너스와 곱해집니다.' : ''}</span>
            </div>
          )}
          {m.dialogue?.intro && m.dialogue.intro.length > 0 && (
            <>
              <h3 style={S.h3}>출격 전 교신</h3>
              <Dialogue lines={m.dialogue.intro} />
            </>
          )}
          <h3 style={S.h3}>작전 개요</h3>
          <p style={S.p}>{m.briefing}</p>
          <MapPreview mission={m} accent={accent} />

          {!endless && m.objectives.length > 0 && (
            <>
              <h3 style={S.h3}>주 목표 <small style={S.dim}>순서대로 진행</small></h3>
              <ol style={S.list}>
                {m.objectives.map((o) => <li key={o.id} style={S.li}>{o.label}</li>)}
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
              <h3 style={S.h3}>보너스 목표 <small style={S.dim}>달성하면 승패와 상관없이 추가 보상</small></h3>
              <div style={{ display: 'grid', gap: 6 }}>
                {m.bonusObjectives!.map((b) => (
                  <div key={b.id} style={S.bonusRow}>
                    <span style={{ flex: 1 }}><Icon name="goal" size={13} /> {b.label}</span>
                    <span className="tnum" style={S.dim}>경험치 {b.reward.commanderExp} · 데이터 {b.reward.frontierData}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {!endless && (
            <>
              <h3 style={S.h3}>성공 보상 <small style={S.dim}>난이도 {diff.label} 기준</small></h3>
              <p style={S.p} className="tnum">
                사령관 경험치 {mul(m.rewards.commanderExp)} · 개척 데이터 {mul(m.rewards.frontierData)}
                {!rec?.clears && m.rewards.firstClearBonus && (
                  <span style={S.dim}> + 첫 성공 추가 경험치 {m.rewards.firstClearBonus.commanderExp ?? 0} · 데이터 {m.rewards.firstClearBonus.frontierData ?? 0}</span>
                )}
              </p>
            </>
          )}
          {(() => {
            const who = expRecipients(lo, commanders.map((c) => c.id));
            const label = { main: '주력', deputy: '부관', ally: '협동' } as const;
            return (
              <p style={S.p} className="tnum" aria-label="경험치 받는 사령관">
                <span style={S.dim}>경험치 받는 사령관 </span>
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
        </section>

        <section style={S.side}>
          <div className="cut" style={S.panel}>
            <h3 style={S.h3}>주력 사령관 <small style={S.dim}>세력마다 병력 전체에 붙는 특성이 다르다</small></h3>
            <div style={S.groups}>
            {groupByOrigin(commanders).map((g) => (
              <div key={g.origin} style={{ ...S.group, flex: `${g.items.length} 1 ${g.items.length * 158}px` }}>
                <div style={S.groupHead}><b>{originName(g.origin)}</b>{g.def && <span> · {g.def.trait.name}</span>}</div>
                <div style={S.chips}>
                  {g.items.map((c) => {
                    const on = lo.mainCommanderId === c.id;
                    const lv = levelFromExp(save.commanders[c.id]?.exp ?? 0, progression);
                    return (
                      <button key={c.id} className="cbtn cut" aria-pressed={on} onClick={() => onPick('main', c.id)}
                        style={{ ...S.chip, boxShadow: on ? `inset 0 0 0 2px ${c.themeColor}` : undefined, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Portrait id={c.id} color={c.themeColor} size={36} />
                        <span style={{ display: 'grid', textAlign: 'left' }}>
                          <b style={{ color: c.themeColor }}>{c.name}</b>
                          <span style={S.dim}>Lv.{lv} · {c.title}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            </div>
            {main && (main.doctrines?.length ?? 0) > 0 && (() => {
              const lv = unlockAll ? 99 : levelFromExp(save.commanders[main.id]?.exp ?? 0, progression);
              const chosen = save.commanders[main.id]?.doctrine;
              const opts = [{ id: '', name: main.passive.name, description: main.passive.description, unlockLevel: 1 }, ...main.doctrines!];
              const active = opts.find((o) => o.id === (chosen ?? '') && lv >= o.unlockLevel) ?? opts[0];
              return (
                <>
                  <h3 style={S.h3}>교리 <small style={S.dim}>기본 패시브 대신 하나를 골라 끼운다</small></h3>
                  <div style={{ ...S.chips, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="radiogroup" aria-label="교리">
                    {opts.map((o) => {
                      const locked = lv < o.unlockLevel;
                      const on = o.id === active.id;
                      return (
                        <button key={o.id || 'base'} className="cbtn cut" role="radio" aria-checked={on} disabled={locked}
                          onClick={() => onPick('doctrine', o.id)}
                          style={{ ...S.chip, minHeight: 56, opacity: locked ? 0.45 : 1, boxShadow: on ? `inset 0 0 0 2px ${main.themeColor}` : undefined }}>
                          <b style={{ fontSize: 14 }}>{o.name}</b>
                          <span style={S.dim}>{locked ? `Lv.${o.unlockLevel}에 해금` : o.id ? '교리' : '기본 패시브'}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)' }}>{active.name} — {active.description}</p>
                </>
              );
            })()}
            {main && !(main.doctrines?.length) && <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)' }}>패시브 {main.passive.name} — {main.passive.description}</p>}
            {main?.mechanic && <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)' }}>고유 장치 <b style={{ color: main.themeColor }}>{main.mechanic.name}</b> — {main.mechanic.description}</p>}

            <h3 style={S.h3}>지원 부관</h3>
            <div style={S.groups}>
            {groupDeputiesByOrigin(deputyOptions).map((g) => (
              <div key={g.key} style={{ ...S.group, flex: `${g.items.length} 1 ${g.items.length * 158}px` }}>
                <div style={S.groupHead}><b>{g.label}</b></div>
                <div style={S.chips}>
                  {g.items.map((d) => {
                    const on = lo.deputyId === d.id;
                    const blocked = lo.mainCommanderId === d.id;
                    return (
                      <button key={d.id} className="cbtn cut" aria-pressed={on} disabled={blocked} onClick={() => onPick('deputy', d.id)}
                        style={{ ...S.chip, opacity: blocked ? 0.4 : 1, boxShadow: on ? `inset 0 0 0 2px ${d.themeColor}` : undefined, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Portrait id={d.id} color={d.themeColor} size={36} />
                        <span style={{ display: 'grid', textAlign: 'left', minWidth: 0 }}>
                          <b style={{ color: d.themeColor }}>{d.name}</b>
                          <span style={S.dim}>{blocked ? '주력으로 편성됨' : d.skill.name}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            </div>
            {(() => {
              const d = deputyOptions.find((o) => o.id === lo.deputyId);
              if (!d) return null;
              return (
                <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
                  <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)', margin: 0 }}>
                    <b style={{ color: d.themeColor }}>{d.name}</b> · {d.title}
                  </p>
                  <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)', margin: 0 }}>
                    패시브 <b style={{ color: 'var(--ink)' }}>{d.passive.name}</b> — {d.passive.description}
                  </p>
                  <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)', margin: 0 }}>
                    스킬 <b style={{ color: 'var(--ink)' }}>{d.skill.name}</b> <span style={{ color: 'var(--ether, #b48cff)' }}>(에테르 {d.skill.etherCost} · {d.skill.cooldown}초)</span> — {d.skill.description}
                  </p>
                </div>
              );
            })()}

            <h3 style={S.h3}>AI 아군 사령관 <small style={S.dim}>함께 싸우는 동료. 자기 자원으로 병력을 뽑는다</small></h3>
            <div style={S.chips}>
              <button className="cbtn cut" aria-pressed={!lo.allyId} onClick={() => onPick('ally', '')}
                style={{ ...S.chip, boxShadow: !lo.allyId ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                <b>단독 출격</b>
                <span style={S.dim}>아군 없음</span>
              </button>
            </div>
            <div style={S.groups}>
            {groupByOrigin(commanders.filter((c) => c.id !== lo.mainCommanderId)).map((g) => (
              <div key={g.origin} style={{ ...S.group, flex: `${g.items.length} 1 ${g.items.length * 158}px` }}>
                <div style={S.groupHead}><b>{originName(g.origin)}</b>{g.def && <span> · {g.def.trait.name}</span>}</div>
                <div style={S.chips}>
                  {g.items.map((c) => {
                    const on = lo.allyId === c.id;
                    const lv = levelFromExp(save.commanders[c.id]?.exp ?? 0, progression);
                    return (
                      <button key={c.id} className="cbtn cut" aria-pressed={on} onClick={() => onPick('ally', c.id)}
                        style={{ ...S.chip, boxShadow: on ? `inset 0 0 0 2px ${c.themeColor}` : undefined }}>
                        <b style={{ color: c.themeColor }}>{c.name}</b>
                        <span style={S.dim}>Lv.{lv} · {c.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            </div>

            <h3 style={S.h3}>난이도</h3>
            <div style={{ ...S.chips, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="radiogroup" aria-label="난이도">
              {DIFFICULTIES.map((d) => {
                const on = d.id === difficulty;
                return (
                  <button key={d.id} className="cbtn cut" role="radio" aria-checked={on} onClick={() => onDifficulty(d.id)}
                    style={{ ...S.chip, justifyItems: 'center', boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                    <b>{d.label}</b>
                    <span className="tnum" style={S.dim}>보상 {Math.round(d.rewardMul * 100)}%</span>
                  </button>
                );
              })}
            </div>
            <p style={{ ...S.p, fontSize: 14, color: 'var(--ink-dim)' }}>{diff.description}</p>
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
  panel: { display: 'grid', alignContent: 'start', gap: 10, padding: '16px 20px', background: 'var(--panel)', overflowY: 'auto', touchAction: 'pan-y', minHeight: 0 },
  side: { display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 12, minHeight: 0 },
  h3: { margin: '6px 0 0', fontSize: 17 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.6 },
  dim: { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 },
  list: { margin: 0, paddingLeft: 22, display: 'grid', gap: 4 },
  li: { fontSize: 15, lineHeight: 1.5 },
  bonusRow: { display: 'flex', gap: 10, alignItems: 'baseline', padding: '8px 12px', background: 'var(--bg)', fontSize: 15 },
  groups: { display: 'flex', flexWrap: 'wrap', gap: '6px 8px' },
  group: { display: 'grid', gap: 6, marginTop: 4, minWidth: 0, alignContent: 'start' },
  groupHead: { fontSize: 13, color: 'var(--ink-dim)', paddingLeft: 2 },
  chips: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 },
  chip: { display: 'grid', justifyItems: 'start', alignContent: 'center', gap: 2, minHeight: 60, padding: '6px 12px', textAlign: 'left' },
  launch: { minHeight: 72, fontSize: 22, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: 'none' },
} satisfies Record<string, CSSProperties>;
