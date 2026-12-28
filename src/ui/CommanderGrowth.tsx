/**
 * 4.76 성장 화면 · 사령관 페이지: 왼쪽에서 사령관을 한 번 고르면, 오른쪽 한 화면에
 *  ① 초상·레벨·경험치·훈련 ② 1~20 레벨 길(누르면 그 레벨 보상) ③ 지휘 숙련·훈장 이 모두 나온다.
 * 사령관 색(--cmdr)으로 물든다. 궤도 연구·부대 색은 계정 공용이라 다른 탭에 둔다.
 */
import { useState, type CSSProperties } from 'react';
import { commanders, progression, skillById, unitById } from '../data/registry';
import type { CommanderDef, CommanderLevelDef, SaveData } from '../engine/types';
import { ULT_UNLOCK } from '../engine/types';
import { APEX_LEVEL, APEX_TITLE, isApex } from '../data/levelsBeyond';
import { levelFromExp, trainCommander, trainCost, TRAIN_EXP } from '../store/saveManager';
import { masteryPoints, masteryUsed } from '../data/mastery';
import { ASC_EXP_PER, ascends, ascensionOf, ascensionTitle, expToNextAscension } from '../data/ascension';
import { medalOf } from '../data/medals';
import { originName, originOf } from '../data/origins';
import { areaLabel, areaMul } from '../engine/areaScale';
import { clampMastery, EMPTY_MASTERY } from '../data/mastery';
import { Portrait } from './Portrait';
import { SkillIcon } from './SkillIcon';
import { UnitThumb } from './CommandDock';
import { MasteryPanel } from './MasteryTab';
import type { ToastMsg } from './Toast';

interface Props {
  save: SaveData;
  cmdId: string;
  setCmdId: (id: string) => void;
  onCommit: (next: SaveData) => void;
  setMsg: (m: string, tone?: ToastMsg['tone']) => void;
}

/** 레벨 하나에 붙는 보상 줄 (아이콘 + 글) */
type Row = { key: string; icon: 'unit' | 'skill' | 'ult' | 'doctrine' | 'apex' | 'stat'; id?: string; text: string; big: boolean };
function rowsOf(c: CommanderDef, l: CommanderLevelDef): Row[] {
  const out: Row[] = l.perks.map((p, i): Row => {
    if (p.type === 'unlockUnit') return { key: `u${i}`, icon: 'unit', id: p.unitId, text: `병종 해금 · ${unitById.get(p.unitId)?.name ?? p.unitId}`, big: true };
    if (p.type === 'unlockSkill') return { key: `s${i}`, icon: 'skill', id: p.skillId, text: `스킬 해금 · ${skillById.get(p.skillId)?.name ?? p.skillId}`, big: true };
    return { key: `m${i}`, icon: 'stat', text: p.label, big: false };
  });
  for (const d of c.doctrines ?? []) if (d.unlockLevel === l.level) out.push({ key: d.id, icon: 'doctrine', text: `교리 해금 · ${d.name}`, big: true });
  if (l.level === ULT_UNLOCK && c.ultimate) out.push({ key: 'ult', icon: 'ult', text: `궁극기 해금 · ${c.ultimate.name}`, big: true });
  if (l.level === APEX_LEVEL) out.push({ key: 'apex', icon: 'apex', text: `초상 금테 · 칭호 「${APEX_TITLE}」`, big: true });
  return out;
}

function RowIcon({ r, color, size }: { r: Row; color: string; size: number }) {
  if (r.icon === 'unit' && r.id) return <span className="cg-unit" style={{ width: size, height: size }}><UnitThumb id={r.id} shape={unitById.get(r.id)?.visual.hull ?? 'circle'} size={size} /></span>;
  if (r.icon === 'skill' && r.id) return <SkillIcon id={r.id} glyph={skillById.get(r.id)?.glyph} size={size} />;
  const ch = r.icon === 'ult' ? '✦' : r.icon === 'doctrine' ? '◆' : r.icon === 'apex' ? '♛' : '+';
  return <span className="cg-glyph" style={{ width: size, height: size, fontSize: size * 0.5, color: r.icon === 'stat' ? 'var(--ink-dim)' : r.icon === 'ult' || r.icon === 'apex' ? '#ffd36b' : color }} aria-hidden>{ch}</span>;
}

export function CommanderGrowth({ save, cmdId, setCmdId, onCommit, setMsg }: Props) {
  const c = commanders.find((x) => x.id === cmdId) ?? commanders[0];
  const exp = save.commanders[c.id]?.exp ?? 0;
  const lv = levelFromExp(exp, progression);
  const max = progression.maxCommanderLevel;
  const full = lv >= max;
  const lo = progression.expToReachLevel[lv] ?? 0, hi = progression.expToReachLevel[lv + 1] ?? lo;
  const pct = full ? 100 : Math.max(0, Math.min(100, ((exp - lo) / Math.max(1, hi - lo)) * 100));
  const levels = c.levels.slice().sort((a, b) => a.level - b.level);
  const [picked, setPicked] = useState<{ id: string; level: number } | null>(null);
  const sel = picked?.id === c.id ? picked.level : Math.min(max, full ? lv : lv + 1);
  const selDef = levels.find((l) => l.level === sel);
  const medal = medalOf(exp, progression);
  const alloc = clampMastery(save.commanders[c.id]?.mastery ?? EMPTY_MASTERY, masteryPoints(exp, progression));
  const cost = trainCost(lv);
  const data = save.account.frontierData;
  const [pops, setPops] = useState<{ n: number; up: boolean; id: string }>({ n: 0, up: false, id: '' });

  const train = () => {
    const r = trainCommander(save, c.id, progression);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    const nl = levelFromExp(r.save.commanders[c.id].exp, progression);
    setPops((p) => ({ n: p.n + 1, up: nl > lv, id: c.id }));
    setMsg(nl > lv ? `${c.name} 훈련 완료 — Lv.${nl} 달성` : `${c.name} 훈련 완료 — 경험치 +${r.gained}`);
  };

  // 기원별로 묶은 왼쪽 목록
  const groups: Array<{ name: string; list: CommanderDef[] }> = [];
  for (const x of commanders) {
    const n = originName(originOf(x));
    const g = groups.find((y) => y.name === n);
    if (g) g.list.push(x); else groups.push({ name: n, list: [x] });
  }

  return (
    <main className="tab-body cg" style={{ ['--cmdr' as string]: c.themeColor } as CSSProperties}>
      <nav className="cg-rail" aria-label="사령관">
        {groups.map((g) => (
          <section key={g.name}>
            <h4>{g.name}</h4>
            {g.list.map((x) => {
              const e = save.commanders[x.id]?.exp ?? 0;
              const l = levelFromExp(e, progression);
              const free = masteryPoints(e, progression) - Math.min(masteryUsed(save.commanders[x.id]?.mastery), masteryPoints(e, progression));
              return (
                <button key={x.id} className="gr-cmdr" aria-pressed={x.id === c.id} onClick={() => setCmdId(x.id)} style={{ ['--cmdr' as string]: x.themeColor } as CSSProperties}>
                  <Portrait id={x.id} color={x.themeColor} size={40} apex={isApex(l)} />
                  <b>{x.name}</b>
                  <span className="tnum">Lv.{l}{ascends(x.id) && ascensionOf(x.id, e, progression) > 0 && <> · 승천 {ascensionOf(x.id, e, progression)}</>}{free > 0 && <i className="mastery-badge inline" aria-label={`숙련 점수 ${free}점 남음`}>+{free}</i>}</span>
                </button>
              );
            })}
          </section>
        ))}
      </nav>

      <div className="cg-page" key={c.id}>
        {/* ① 사령관 띠 */}
        <header className="cg-hero cut">
          <Portrait id={c.id} color={c.themeColor} size={112} apex={isApex(lv)} />
          <div className="cg-id">
            <span className="cg-origin">{originName(originOf(c))}</span>
            <h2>{c.name}</h2>
            <p>{ascends(c.id) ? ascensionTitle(c.id, ascensionOf(c.id, exp, progression)) : c.title}</p>
            <div className="cg-lv">
              <b className="tnum">Lv.{lv}</b>
              <i className="exp-bar" aria-hidden><i style={{ width: `${pct}%` }} /></i>
              <span className="tnum">{full ? '최대 레벨' : `다음 레벨까지 ${(hi - exp).toLocaleString()}`}</span>
            </div>
            {ascends(c.id) && full && (
              <div className="cg-lv cg-asc" title="20레벨 뒤 경험치 1000마다 승천 1. 승천마다 엑스마키나 체력·공격력 +2%">
                <b className="tnum">승천 {ascensionOf(c.id, exp, progression)}</b>
                <i className="exp-bar" aria-hidden><i style={{ width: `${100 - expToNextAscension(exp, progression) / ASC_EXP_PER * 100}%` }} /></i>
                <span className="tnum">체력·공격력 +{ascensionOf(c.id, exp, progression) * 2}% · 다음 승천까지 {expToNextAscension(exp, progression).toLocaleString()}</span>
              </div>
            )}
            <span className="cg-meta tnum">
              범위 {areaLabel(areaMul(lv, alloc))}
              {medal.tier && <> · 훈장 <b style={{ color: medal.tier.color }}>{medal.tier.name}</b></>}
              {' · '}레벨 보상은 이 사령관이 주력일 때 적용
            </span>
          </div>
          <div className="cg-train">
            <button className={`cbtn cut${!full && data >= cost ? ' can' : ''}`} data-sfx="buy" disabled={full || data < cost} onClick={train}
              aria-label={full ? `${c.name} 최대 레벨` : `${c.name} 훈련, 개척 데이터 ${cost}`}>
              {full ? '최대 레벨' : <><span>훈련 +{TRAIN_EXP}</span><b className="tnum">{cost}</b></>}
              {pops.id === c.id && pops.n > 0 && <span key={pops.n} className={`float-up${pops.up ? ' big' : ''}`} aria-hidden>{pops.up ? 'LEVEL UP' : `+${TRAIN_EXP}`}</span>}
            </button>
            <small>개척 데이터로 경험치를 삽니다</small>
          </div>
        </header>

        {/* ② 레벨 길 */}
        <section className="cg-road cut" aria-label="레벨 보상">
          <h3>레벨 길 <small>칸을 누르면 그 레벨의 보상</small></h3>
          <ol className="cg-track" style={{ ['--done' as string]: String(Math.max(0, (Math.min(lv, max) - 1) / (max - 1))) } as CSSProperties}>
            {levels.map((l) => {
              const rows = rowsOf(c, l);
              const hero = rows.find((r) => r.big);
              const state = l.level <= lv ? 'got' : l.level === lv + 1 ? 'next' : 'lock';
              return (
                <li key={l.level}>
                  <button className={`cg-node ${state}${hero ? ' big' : ''}`} aria-pressed={l.level === sel} onClick={() => setPicked({ id: c.id, level: l.level })}
                    aria-label={`Lv.${l.level} ${rows.map((r) => r.text).join(', ')}`}>
                    {hero ? <RowIcon r={hero} color={c.themeColor} size={30} /> : <i aria-hidden />}
                  </button>
                  <span className="tnum">{l.level}</span>
                </li>
              );
            })}
          </ol>
          {selDef && (
            <div className="cg-detail">
              <div className="cg-detail-head">
                <b className="tnum">Lv.{sel}</b>
                <span className="tnum">{sel <= lv ? '달성' : `경험치 ${((progression.expToReachLevel[sel] ?? 0) - exp).toLocaleString()} 남음`}</span>
              </div>
              <ul>
                {rowsOf(c, selDef).map((r) => (
                  <li key={r.key} className={r.big ? 'big' : undefined}>
                    <RowIcon r={r} color={c.themeColor} size={36} />
                    <span>{r.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ③ 지휘 숙련 */}
        <MasteryPanel save={save} c={c} onCommit={onCommit} />
      </div>
    </main>
  );
}
