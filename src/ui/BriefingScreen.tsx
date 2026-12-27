/**
 * 출격 준비 (출격 흐름 3단계). 4.5부터 편성 전용: 작전 설명은 작전 고르기 화면으로 옮겼다.
 * 왼쪽 = 주력 사령관(교리·고유 장치)과 지원 부관, 오른쪽 = 고른 작전 요약, AI 아군, 난이도, 교신, 출격.
 * 3.45: 작전 이름·지형·공세 수를 맨 위 표제로, 지도는 진격 순서를 잇는 전술판으로, 목표는 단계 줄로,
 *       편성은 이름표 대신 초상화 줄로 줄여 한 화면에 더 많이 보이게.
 */
import { originName } from '../data/origins';
import { FieldPhoto } from './FieldPhoto';
import { ScreenHeader } from './ScreenHeader';
import { useState, type CSSProperties } from 'react';
import { Toast, toast, type ToastMsg } from './Toast';
import { commanderById, commanders, deputyOptions, progression } from '../data/registry';
import { type CommanderPair, pairOf, pairsWith } from '../data/pairs';
import { groupByOrigin, groupDeputiesByOrigin, originOf, originSynergy, synergyText } from '../data/origins';
import { DIFFICULTIES, difficultyOf, isDifficulty } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';
import { expRecipients, levelFromExp, masteryFor } from '../store/saveManager';
import { areaLabel, areaMul } from '../engine/areaScale';
import { OriginTag } from './OriginTag';
import { PHOTO, Portrait } from './Portrait';
import { SkillIcon, paintedIcon } from './SkillIcon';
import { passiveSummary, skillSummary } from './effectSummary';
import { introWithCommander } from '../data/lore/commanderLines';
import { Dialogue } from './Dialogue';
import { missionKicker, type MissionFlag } from './MissionDetail';
import { SORTIE_SUPPLY_MAX, sortieSupplyById, suppliesPrice } from '../data/sortieSupplies';
import { DEPUTY_PICKS } from '../data/deputyPicks';
import { MARKED_NAME, MARKED_REWARD_MUL } from '../data/marked';
import { MAX_PICKED_RULES, mutatorById, mutators, RULE_COUNT_BONUS, rulesBonus, type Mutator } from '../data/weekly';
import { SupplyPicker } from './SupplyPicker';
import { josa } from '../engine/josa';

const DIFF_KEY = 'astra-frontier.difficulty';
type Tab = 'doctrine' | 'deputy' | 'ally' | 'diff' | 'supply' | 'talk';

export function loadDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(DIFF_KEY);
    return isDifficulty(v) ? v : 'normal';
  } catch { return 'normal'; }
}
export function saveDifficulty(d: Difficulty): void {
  try { localStorage.setItem(DIFF_KEY, d); } catch { /* 무시 */ }
}

/** 5.131 「그만 권하기」를 누른 난이도 */
const SUGGEST_KEY = 'astra-frontier.noSuggest';
export const suggestOff = (d: Difficulty): boolean => { try { return (localStorage.getItem(SUGGEST_KEY) ?? '').split(',').includes(d); } catch { return false; } };
export function stopSuggest(d: Difficulty): void {
  try { localStorage.setItem(SUGGEST_KEY, [...new Set([...(localStorage.getItem(SUGGEST_KEY) ?? '').split(',').filter(Boolean), d])].join(',')); } catch { /* 무시 */ }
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
  /** 오늘의 작전·작전 변수·무작위 보상 (작전 고르기 화면과 같은 목록) */
  flags: MissionFlag[];
  /** (4.19) 고른 출격 보급품 (살 수 있는 것만) */
  supplies: string[];
  onSupplies: (ids: string[]) => void;
  /** (4.77) 표적 지휘관: 주력 20레벨일 때만 — 켬/끔 */
  marked?: { on: boolean; toggle: () => void };
  /** (4.84) 작전 변수 고르기 (최대 3개) */
  rules?: { picked: string[]; toggle: (id: string) => void; clear: () => void };
}

export function BriefingScreen({ mission: m, save, difficulty, unlockAll, onPick, onDifficulty, onBack, onLaunch, flags, supplies, onSupplies, marked, rules }: Props) {
  const diff = difficultyOf(difficulty);
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const endless = m.mode === 'endless';
  const lo = save.loadout;
  const main = commanders.find((c) => c.id === lo.mainCommanderId);
  const intro = introWithCommander(m, main);
  const accent = main?.themeColor ?? '#4fd1e8';
  const mul = (n: number) => Math.round(n * diff.rewardMul);
  const mainLv = main ? (unlockAll ? 99 : levelFromExp(save.commanders[main.id]?.exp ?? 0, progression)) : 1;
  const area = areaMul(mainLv, masteryFor(save, main?.id, progression));
  const allyCmdr = commanders.find((c) => c.id === lo.allyId);
  const dep = deputyOptions.find((o) => o.id === lo.deputyId);
  const [tab, setTab] = useState<Tab>('doctrine');
  // 5.13 부관 목록 거르기: '' = 전체(맨 위에 추천), 그 밖에는 묶음 key
  const [depFilter, setDepFilter] = useState('');
  const depPicks = (main ? DEPUTY_PICKS[main.id] ?? [] : []).map((id) => deputyOptions.find((o) => o.id === id)).filter((o): o is (typeof deputyOptions)[number] => !!o && o.id !== lo.mainCommanderId);
  const doctrineName = main ? ((): string => {
    const chosen = save.commanders[main.id]?.doctrine;
    const d = main.doctrines?.find((o) => o.id === chosen && mainLv >= o.unlockLevel);
    return d?.name ?? main.passive.name;
  })() : '';
  const tabs: Array<{ key: Tab; label: string; value: string }> = [
    { key: 'doctrine', label: '교리', value: doctrineName },
    { key: 'deputy', label: '부관', value: dep?.name ?? '없음' },
    { key: 'ally', label: 'AI 아군', value: allyCmdr?.name ?? '단독' },
    { key: 'diff', label: '난이도', value: diff.label + (rules?.picked.length ? ` · 변수 ${rules.picked.length}` : '') },
    // 5.13 보급품은 난이도 탭 맨 아래에 숨어 있어 찾기 어려웠다 → 따로 탭
    { key: 'supply', label: '보급품', value: supplies.length ? `${supplies.length}/${SORTIE_SUPPLY_MAX}, -${suppliesPrice(supplies)}` : '없음' },
    ...(intro.length ? [{ key: 'talk' as Tab, label: '교신', value: `${intro.length}마디` }] : []),
  ];
  return (
    <div className="screen-in" style={{ ...S.root, ['--cmdr' as string]: accent }}>
      <Toast msg={msg} onDone={() => setMsg(null)} ms={3000} />
      <ScreenHeader title="출격 준비" backLabel="작전으로" onBack={onBack} right={<span className="tnum">개척 데이터 <b>{save.account.frontierData - suppliesPrice(supplies)}</b>{supplies.length ? <small style={S.dim}> (보급 -{suppliesPrice(supplies)})</small> : null}</span>} />

      <main className="bf-main">
        {/* 5.0.1 왼쪽: 주력 사령관 사진을 크게 깔고, 아래에 작전과 편성 요약 */}
        <section className="bf-hero">
          {main && (PHOTO.has(main.id)
            ? <img className="bf-photo" src={`./portraits/${main.id}.webp`} alt="" draggable={false} />
            : <div className="bf-photo bf-photo-svg"><Portrait id={main.id} color={main.themeColor} size={420} /></div>)}
          <div className="bf-over">
            {main && (
              <div className="bf-who">
                <span style={S.statK}>주력 사령관 (정비 화면에서 고릅니다)</span>
                <b style={{ fontSize: 'clamp(24px, 2.6vw, 32px)', color: main.themeColor, lineHeight: 1.1 }}>{main.name}</b>
                <span style={S.dim}><OriginTag origin={main.origin} color={main.themeColor} />{main.title}, Lv.{unlockAll ? '전체' : mainLv}{area > 1.001 ? `, 범위 ${areaLabel(area)}` : ''}</span>
              </div>
            )}
            <div className="bf-mission">
              <FieldPhoto id={m.id} />
              <span style={S.statK}>{missionKicker(m)}</span>
              <b style={{ fontSize: 20, lineHeight: 1.2 }}>{m.name}</b>
              {!endless && <span className="tnum" style={S.dim}>성공하면 경험치 <b style={{ color: 'var(--ink)' }}>{mul(m.rewards.commanderExp)}</b>, 개척 데이터 <b style={{ color: 'var(--ink)' }}>{mul(m.rewards.frontierData)}</b></span>}
              {flags.map((f) => <span key={f.title} style={{ fontSize: 13, color: f.tone }}>{f.title}</span>)}
            </div>
            {/* 5.13 편성 요약: 출격 직전에 무엇을 챙겼는지 한 줄로 */}
            <div className="bf-sum" aria-label="편성 요약">
              {dep && <span title="부관"><SkillIcon id={dep.skill.id} glyph={dep.skill.glyph} size={20} /><em>부관</em><b style={{ color: dep.themeColor }}>{dep.name}</b></span>}
              <span title="AI 아군">{allyCmdr ? <Portrait id={allyCmdr.id} color={allyCmdr.themeColor} size={20} /> : null}<em>아군</em><b style={{ color: allyCmdr?.themeColor }}>{allyCmdr?.name ?? '단독'}</b></span>
              <span title="난이도"><em>난이도</em><b>{diff.label}</b>{rules?.picked.length ? <small>변수 {rules.picked.length}</small> : null}</span>
              <span title="출격 보급품"><em>보급</em><b>{supplies.length ? supplies.map((id) => sortieSupplyById(id)?.name ?? id).join(', ') : '없음'}</b></span>
            </div>
            {(() => {
              const who = expRecipients(lo, commanders.map((c) => c.id));
              const label = { main: '주력', deputy: '부관', ally: '협동' } as const;
              return (
                <p style={{ ...S.p, fontSize: 14 }} className="tnum" aria-label="경험치 받는 사령관">
                  <span style={S.dim}>경험치 나눔 </span>
                  {who.map((r, i) => {
                    const c = commanders.find((x) => x.id === r.id)!;
                    return (
                      <span key={r.id}>{i > 0 && <span style={S.dim}>, </span>}
                        <b style={{ color: c.themeColor }}>{c.name}</b> <span style={S.dim}>{label[r.role]} {Math.round(r.ratio * 100)}%</span>
                      </span>
                    );
                  })}
                </p>
              );
            })()}
            {unlockAll && <p style={{ ...S.p, fontSize: 14, color: 'var(--threat)' }}>테스트 옵션(전체 해금)이 켜져 있어 이번 출격은 보상이 없습니다.</p>}
          </div>
        </section>

        <section className="bf-side">
          <div className="bf-tabs" role="tablist" aria-label="편성">
            {tabs.map((x) => (
              <button key={x.key} role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}>
                <span>{x.label}</span><small>{x.value}</small>
              </button>
            ))}
          </div>
          <div className="bf-body" role="tabpanel" key={tab}>
            {tab === 'doctrine' && <>
            {main && (main.doctrines?.length ?? 0) > 0 && (() => {
              const chosen = save.commanders[main.id]?.doctrine;
              const opts = [{ id: '', name: main.passive.name, description: main.passive.description, unlockLevel: 1 }, ...main.doctrines!];
              const active = opts.find((o) => o.id === (chosen ?? '') && mainLv >= o.unlockLevel) ?? opts[0];
              return (
                <>
                  <h3 style={S.h3}>교리 <small style={S.dim}>기본 패시브 대신 하나</small></h3>
                  <div className="doc-cards" role="radiogroup" aria-label="교리">
                    {opts.map((o) => {
                      const locked = mainLv < o.unlockLevel;
                      const on = o.id === active.id;
                      return (
                        <button key={o.id || 'base'} className="doc-card" role="radio" aria-checked={on} disabled={locked}
                          onClick={() => onPick('doctrine', o.id)}>
                          <span className="doc-top"><b>{o.name}</b><small>{locked ? `Lv.${o.unlockLevel}에 해금` : on ? '사용 중' : o.id ? '교리' : '기본 패시브'}</small></span>
                          <span className="doc-txt">{o.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
            {main && !(main.doctrines?.length) && <p style={S.note}>패시브 <b style={{ color: 'var(--ink)' }}>{main.passive.name}</b>: {main.passive.description}</p>}
            {main?.mechanic && <div className="doc-mech">
              <h3 style={S.h3}>고유 장치 <span style={{ color: main.themeColor }}>{main.mechanic.name}</span></h3>
              <p style={S.note}>{main.mechanic.description}</p>
            </div>}

            </>}
            {tab === 'deputy' && <>
              <p style={S.note}>부관은 스킬 하나와 패시브 하나를 빌려 줍니다. <i className="syn-dot" style={{ position: 'static', display: 'inline-block', marginRight: 4, verticalAlign: 'middle' }} aria-hidden />노란 점 세력은 주력과 시너지가 붙습니다.</p>
            <div className="dep-filter" role="group" aria-label="부관 묶음 고르기">
              <button aria-pressed={depFilter === ''} onClick={() => setDepFilter('')}>전체</button>
              {groupDeputiesByOrigin(deputyOptions).map((g) => (
                <button key={g.key} aria-pressed={depFilter === g.key} onClick={() => setDepFilter(g.key)}>{g.label}</button>
              ))}
            </div>
            <div className="dep-board" role="radiogroup" aria-label="지원 부관">
              {[...(depFilter === '' && depPicks.length ? [{ key: 'picks', label: '추천 (자동 대전 성적 상위)', items: depPicks }] : []),
                ...groupDeputiesByOrigin(deputyOptions).filter((g) => depFilter === '' || g.key === depFilter)].map((g) => (
                <div key={g.key} className="dep-group" role="group" aria-label={g.label}>
                  <span className="dep-label">{g.label}{main && g.key !== 'dedicated' && g.key !== 'picks' && g.items[0]?.origin === originOf(main) && <i className="syn-dot" aria-hidden />}</span>
                  {g.items.map((d) => {
                    const blocked = lo.mainCommanderId === d.id;
                    return (
                      <button key={d.id} role="radio" aria-checked={lo.deputyId === d.id} aria-disabled={blocked || undefined} className={`dep-card${blocked ? ' is-main' : ''}`} style={{ ['--cmdr' as string]: d.themeColor }}
                        aria-label={`${d.name}, ${blocked ? '주력으로 편성됨' : d.skill.name}`} title={blocked ? `${josa(d.name, '은/는')} 이미 주력 사령관으로 나갑니다` : `${d.skill.description}\n패시브: ${d.passive.description}`}
                        onClick={() => blocked ? setMsg(toast(`${josa(d.name, '은/는')} 이미 주력 사령관으로 나갑니다. 같은 사람을 부관으로 함께 쓸 수는 없습니다.`, 'bad')) : onPick('deputy', d.id)}>
                        {blocked && <span className="dep-main-tag">주력 출전 중</span>}
                        <span className="dep-ico"><SkillIcon id={d.skill.id} glyph={d.skill.glyph} size={paintedIcon(d.skill.id) ? 34 : 24} /></span>
                        <span className="dep-txt">
                          <b>{d.skill.name}</b>
                          <span className="dep-fx">{skillSummary(d.skill)}</span>
                          <span className="dep-who"><em>{d.name}</em> {passiveSummary(d.passive)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            {dep && (
              <p style={S.note}>
                <b style={{ color: dep.themeColor }}>{dep.skill.name}</b> <span style={{ color: 'var(--ether)' }}>에테르 {dep.skill.etherCost}, {dep.skill.cooldown}초</span>. {dep.skill.description}
                {' '}패시브 <b style={{ color: 'var(--ink)' }}>{dep.passive.name}</b>: {dep.passive.description}
              </p>
            )}

            </>}
            {tab === 'ally' && <>
              <p style={S.note}>AI 아군 사령관은 자기 자원으로 병력을 뽑아 함께 싸웁니다. <i className="syn-dot" style={{ position: 'static', display: 'inline-block', marginRight: 4, verticalAlign: 'middle' }} aria-hidden />노란 점은 주력과 같은 세력(시너지).</p>
            <div className="ally-card" style={{ ['--cmdr' as string]: allyCmdr?.themeColor ?? '#5c6670' }}>
              {allyCmdr
                ? <Portrait id={allyCmdr.id} color={allyCmdr.themeColor} size={64} />
                : <span className="ally-solo" aria-hidden>—</span>}
              <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                <span style={S.statK}>{allyCmdr ? '협동 사령관' : '협동 사령관 없음'}</span>
                {allyCmdr
                  ? <><b style={{ fontSize: 20, color: allyCmdr.themeColor, lineHeight: 1.15 }}>{allyCmdr.name}</b>
                    <span style={S.dim}><OriginTag origin={allyCmdr.origin} color={allyCmdr.themeColor} />{allyCmdr.title}, Lv.{levelFromExp(save.commanders[allyCmdr.id]?.exp ?? 0, progression)}</span></>
                  : <span style={S.dim}>혼자 출격합니다. 아래에서 함께 싸울 사령관을 고르세요.</span>}
              </div>
            </div>
            <div className="ally-roster" role="radiogroup" aria-label="AI 아군 사령관">
              <button role="radio" aria-checked={!lo.allyId} className="ally-pick solo" aria-label="단독 출격" onClick={() => onPick('ally', '')}>단독</button>
              {groupByOrigin(commanders.filter((c) => c.id !== lo.mainCommanderId)).map((g) => (
                <div key={g.origin} className="ally-group" role="group" aria-label={originName(g.origin)}>
                  <span className="ally-glabel">{originName(g.origin)}</span>
                  {g.items.map((c) => (
                    <button key={c.id} role="radio" aria-checked={lo.allyId === c.id} className="ally-pick" style={{ ['--cmdr' as string]: c.themeColor }}
                      aria-label={`${c.name}, ${c.title}, ${levelFromExp(save.commanders[c.id]?.exp ?? 0, progression)}레벨`} onClick={() => onPick('ally', c.id)}>
                      <Portrait id={c.id} color={c.themeColor} size={44} />
                      <span className="ally-name">{c.name}</span>
                      {main && originOf(c) === originOf(main) && <i className="syn-dot" aria-hidden />}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            {main && (() => {
              const syn = originSynergy(main, allyCmdr, dep?.origin);
              const on = syn.count >= 2;
              return (
                <p style={{ ...S.note, borderLeft: `3px solid ${on ? main.themeColor : 'var(--line, #333)'}`, paddingLeft: 8 }} aria-label="기원 시너지">
                  <b style={{ color: on ? main.themeColor : 'var(--ink-dim)' }}>{originName(syn.origin)} 시너지 {syn.count}/3</b>
                  {' '}<span style={{ color: on ? 'var(--ink)' : 'var(--ink-dim)' }}>{synergyText(syn)}</span>
                  <br /><span style={S.dim}><i className="syn-dot" style={{ position: 'static', display: 'inline-block', marginRight: 5, verticalAlign: 'middle' }} aria-hidden />노란 점은 주력과 같은 세력이라 시너지가 붙는 부관·아군입니다.</span>
                </p>
              );
            })()}
            {main && (() => {
              const pr = pairOf(main.id, lo.deputyId);
              const list = pairsWith(main.id);
              if (!pr && !list.length) return null;
              const other = (p: CommanderPair) => commanderById.get(p.a === main.id ? p.b : p.a);
              return pr ? (
                <p style={{ ...S.note, borderLeft: `3px solid ${pr.kind === '숙적' ? '#ff8a6b' : '#8ee05a'}`, paddingLeft: 8 }} aria-label="전우·숙적 조합">
                  <b style={{ color: pr.kind === '숙적' ? '#ff8a6b' : '#8ee05a' }}>{pr.kind} 조합 · {pr.trait.name}</b>{' '}
                  <span>{pr.trait.description}</span><br /><span style={S.dim}>{pr.bond} 전투를 열 때 둘이 한마디씩 주고받습니다.</span>
                </p>
              ) : (
                <p style={{ ...S.note, paddingLeft: 8 }} aria-label="전우·숙적 조합 힌트">
                  <span style={S.dim}>부관으로 함께 출격하면 특별한 대사와 합동 특성이 열리는 사령관: {list.map((p) => `${other(p)?.name ?? ''}(${p.kind})`).join(', ')}</span>
                </p>
              );
            })()}

            </>}
            {tab === 'diff' && <>
            <div style={{ ...S.chips, gridTemplateColumns: `repeat(${DIFFICULTIES.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label="난이도">
              {DIFFICULTIES.map((d) => {
                const on = d.id === difficulty;
                return (
                  <button key={d.id} className="cbtn cut" role="radio" aria-checked={on} onClick={() => onDifficulty(d.id)}
                    style={{ ...S.chip, minHeight: 52, justifyItems: 'center', boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                    <b style={{ wordBreak: 'keep-all', textAlign: 'center', lineHeight: 1.2 }}>{d.label}</b>
                    <span className="tnum" style={S.dim}>보상 {Math.round(d.rewardMul * 100)}%</span>
                  </button>
                );
              })}
            </div>
            <p style={S.note}>{diff.description}{m.enemyBoost && (
              <>. 이 작전의 적은 난이도와 별도로 체력 +{Math.round((m.enemyBoost.hp ?? 0) * 100)}%, 공격력 +{Math.round((m.enemyBoost.damage ?? 0) * 100)}%입니다.</>
            )}</p>

            {marked && (
              <button className="cbtn" aria-pressed={marked.on} onClick={marked.toggle}
                style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 52, marginTop: 10, padding: '8px 12px', textAlign: 'left',
                  border: `1px solid ${marked.on ? '#ffb347' : 'rgba(255,255,255,0.18)'}`, background: marked.on ? 'rgba(255,179,71,0.12)' : 'transparent', color: 'var(--ink)' }}>
                <span aria-hidden style={{ fontSize: 18, color: marked.on ? '#ffb347' : 'var(--dim, #8a97a8)' }}>◆</span>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <b style={{ color: marked.on ? '#ffb347' : 'var(--ink)' }}>{MARKED_NAME} {marked.on ? '켬' : '끔'}</b>
                  <span style={{ fontSize: 13, opacity: 0.8 }}>{marked.on ? '공세가 커지고 정예가 따라옵니다. 보상 +' + Math.round((MARKED_REWARD_MUL - 1) * 100) + '%' : '20레벨 사령관의 어려운 전장이 꺼져 있습니다'}</span>
                </span>
              </button>
            )}

            {rules && (() => {
              const picked = rules.picked.map((id) => mutatorById.get(id)).filter((r): r is Mutator => !!r);
              const full = picked.length >= MAX_PICKED_RULES;
              return (
                <div aria-label="작전 변수">
                  <h3 style={{ ...S.h3, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    작전 변수
                    <span style={{ ...S.dim, fontWeight: 400, fontSize: 13 }}>
                      {picked.length ? `${picked.length}/${MAX_PICKED_RULES}개, 이기면 보상 +${Math.round(rulesBonus(picked) * 100)}%` : `최대 ${MAX_PICKED_RULES}개. 2개면 덤 +${Math.round(RULE_COUNT_BONUS[2] * 100)}%, 3개면 덤 +${Math.round(RULE_COUNT_BONUS[3] * 100)}%`}
                    </span>
                    {picked.length > 0 && <button className="cbtn" onClick={rules.clear} style={{ marginLeft: 'auto', minHeight: 36, padding: '4px 12px', fontSize: 13 }}>모두 빼기</button>}
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 6 }}>
                    {mutators.map((r) => {
                      const on = rules.picked.includes(r.id);
                      const off = !on && full;
                      return (
                        <button key={r.id} className="cbtn" aria-pressed={on} disabled={off} onClick={() => rules.toggle(r.id)}
                          style={{ minHeight: 48, padding: '7px 10px', textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: 3, opacity: off ? 0.4 : 1,
                            border: `1px solid ${on ? '#ff8a5c' : 'rgba(255,255,255,0.18)'}`, background: on ? 'rgba(255,138,92,0.14)' : 'transparent', color: 'var(--ink)' }}>
                          <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                            <b style={{ fontSize: 14, color: on ? '#ff8a5c' : 'var(--ink)', wordBreak: 'keep-all' }}>{on ? '✓ ' : ''}{r.name}</b>
                            <span className="tnum" style={{ marginLeft: 'auto', fontSize: 13, color: '#ffc58a', whiteSpace: 'nowrap' }}>보상 +{Math.round(r.bonus * 100)}%</span>
                          </span>
                          <span style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--ink-dim)', fontWeight: 400, wordBreak: 'keep-all', whiteSpace: 'normal' }}>{r.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            </>}
            {tab === 'supply' && <>
              
              <SupplyPicker supplies={supplies} onSupplies={onSupplies} data={save.account.frontierData} h3Style={S.h3}
                title="출격 보급품" sub="이번 한 판만, 이기든 지든 환불 없음" />
            </>}
            {tab === 'talk' && intro.length > 0 && <Dialogue lines={intro} />}
          </div>

          <button className="cbtn cut launch-btn" data-sfx="confirm" style={S.launch} onClick={onLaunch}>{supplies.length ? `출격 (데이터 -${suppliesPrice(supplies)})` : '출격'}</button>
        </section>
      </main>
    </div>
  );
}

const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' },
  head: { display: 'flex', alignItems: 'center', gap: 16, padding: '10px 18px', background: 'var(--panel)', borderBottom: '1px solid var(--line)' },
  main: { flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 28, padding: '14px 20px 16px' },
  col: { display: 'grid', alignContent: 'start', gap: 16, overflowY: 'auto', touchAction: 'pan-y', minHeight: 0, paddingRight: 10, scrollbarGutter: 'stable' },
  hero: { display: 'grid', gap: 4, padding: '2px 0 12px', borderBottom: '1px solid var(--line)' },
  kicker: { fontSize: 13, color: 'var(--ink-dim)' },
  title: { margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.01em' },
  stats: { display: 'flex', flexWrap: 'wrap', gap: '6px 22px', margin: '4px 0 0' },
  stat: { display: 'grid', gap: 0 },
  statK: { fontSize: 12, color: 'var(--ink-dim)' },
  statV: { margin: 0, fontSize: 16, fontWeight: 700 },
  flag: { display: 'grid', gap: 2, padding: '8px 12px', background: 'var(--panel)' },
  panel: { display: 'grid', alignContent: 'start', gap: 10, padding: 0 },
  side: { display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 12, minHeight: 0 },
  h3: { margin: '10px 0 0', paddingBottom: 6, fontSize: 16, borderBottom: '1px solid var(--line)' },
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
  big: { fontSize: 24, fontWeight: 800, color: 'var(--accent)' },
  lead: { display: 'flex', gap: 14, alignItems: 'center' },
  groupHead: { fontSize: 13, color: 'var(--ink-dim)', paddingLeft: 2 },
  chips: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 },
  chip: { display: 'grid', justifyItems: 'start', alignContent: 'center', gap: 2, minHeight: 60, padding: '6px 12px', textAlign: 'left' },
  launch: { minHeight: 72, fontSize: 22, fontWeight: 800, background: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: 'none', border: 0 },
} satisfies Record<string, CSSProperties>;
