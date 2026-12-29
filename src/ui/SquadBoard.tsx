/**
 * 5.193.1 부관·AI 아군 고르는 판. 출격 준비와 원정·심연 등반·개척 지도가 같은 것을 쓴다.
 * 맨 위 = 지금 고른 사람의 자세한 정보(늘 보임), 가운데 = 거르기, 아래 = 목록(여기만 굴러간다).
 * 부관은 무엇을 빌려 오는지 읽어야 하므로 얼굴 + 글 카드, AI 아군은 사령관 고르기와 같은 얼굴 카드.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { CommanderDef, SaveData } from '../engine/types';
import { commanderById, commanders, deputyOptions, progression } from '../data/registry';
import { groupByOrigin, groupDeputiesByOrigin, originName, originOf, originSynergy, synergyText } from '../data/origins';
import { pairOf } from '../data/pairs';
import { DEPUTY_PICKS } from '../data/deputyPicks';
import { levelFromExp } from '../store/saveManager';
import { isApex } from '../data/levelsBeyond';
import { josa } from '../engine/josa';
import { passiveSummary, skillSummary } from './effectSummary';
import { DEPUTY_ROLES, deputyRoles, type DeputyRole } from './deputyRole';
import { OriginTag } from './OriginTag';
import { Portrait } from './Portrait';
import { SkillIcon } from './SkillIcon';
import { UnitThumb } from './CommandDock';

type Deputy = (typeof deputyOptions)[number];
type AllyView = '' | 'same' | 'hero' | 'raised';

interface Props {
  role: 'deputy' | 'ally';
  save: SaveData;
  main: CommanderDef | undefined;
  deputyId: string;
  allyId: string | undefined;
  onPick: (id: string) => void;
  /** 고를 수 없는 카드를 눌렀을 때 까닭을 알린다 */
  onBlocked?: (text: string) => void;
}

const SYN_NOTE = '주력과 같은 세력이라 시너지가 붙습니다';
const tint = (color: string): CSSProperties => ({ ['--cmdr' as string]: color });
/** 주력과 같은 세력을 맨 앞으로 */
const mineFirst = <T,>(list: T[], isMine: (g: T) => boolean): T[] => [...list.filter(isMine), ...list.filter((g) => !isMine(g))];

export function SquadBoard({ role, save, main, deputyId, allyId, onPick, onBlocked }: Props) {
  const [need, setNeed] = useState<DeputyRole | ''>('');
  const [view, setView] = useState<AllyView>('');
  const [origin, setOrigin] = useState('');
  const mine = main ? originOf(main) : undefined;
  const dep = deputyOptions.find((o) => o.id === deputyId);
  const ally = allyId ? commanderById.get(allyId) : undefined;
  const levelOf = (id: string) => levelFromExp(save.commanders[id]?.exp ?? 0, progression);
  const list = useRef<HTMLDivElement>(null);
  // 낮은 화면에서는 판 전체가 밀린다. 거르기를 바꾸면 거르기 줄이 맨 위에 붙은 자리까지만 되돌린다.
  useEffect(() => {
    const l = list.current, board = l?.parentElement, info = board?.firstElementChild as HTMLElement | null;
    if (!l || !board || !info) return;
    l.scrollTop = 0;
    board.scrollTop = Math.min(board.scrollTop, info.offsetHeight + 10);
  }, [need, view, origin]);

  const deputyCard = (d: Deputy, inPicks = false) => {
    const blocked = main?.id === d.id;
    const pair = pairOf(main?.id, d.id);
    return (
      <button key={d.id} type="button" role="radio" aria-checked={d.id === deputyId} aria-disabled={blocked || undefined} className={`sq-dep${blocked ? ' is-main' : ''}`} style={tint(d.themeColor)}
        aria-label={`${d.name}, ${blocked ? '주력으로 편성됨' : d.skill.name}`}
        onClick={() => blocked ? onBlocked?.(`${josa(d.name, '은/는')} 이미 주력 사령관으로 나갑니다. 같은 사람을 부관으로 함께 쓸 수는 없습니다.`) : onPick(d.id)}>
        <Portrait id={d.id} color={d.themeColor} size={60} />
        <span className="sq-dep-txt">
          <span className="sq-top"><b>{d.name}</b>
            {blocked ? <i className="sq-tag main">주력</i> : <>
              {pair && <i className={`sq-tag ${pair.kind === '숙적' ? 'rival' : 'friend'}`}>{pair.kind}</i>}
              {inPicks && mine && d.origin === mine && <i className="sq-tag syn">시너지</i>}
            </>}
          </span>
          <span className="sq-skill"><SkillIcon id={d.skill.id} glyph={d.skill.glyph} size={20} /><span>{d.skill.name}</span></span>
          <span className="sq-fx">{skillSummary(d.skill)}</span>
          <span className="sq-pas">{passiveSummary(d.passive)}</span>
        </span>
      </button>
    );
  };

  const allyCard = (c: CommanderDef) => {
    const lv = levelOf(c.id);
    return (
      <button key={c.id} type="button" role="radio" aria-checked={c.id === allyId} className="sq-ally" style={tint(c.themeColor)}
        aria-label={`${c.name}, ${c.title}, ${lv}레벨`} onClick={() => onPick(c.id)}>
        <Portrait id={c.id} color={c.themeColor} size={112} apex={isApex(lv)} />
        <span className="sq-ally-txt"><b>{c.name}</b><small className="tnum">Lv.{lv}{c.hero ? ' 영웅형' : ''}</small></span>
      </button>
    );
  };

  /* ── 목록 ── */
  let groups: Array<{ key: string; label: string; note?: string; body: ReactNode[] }>;
  let options: Array<{ key: string; label: string }>;
  if (role === 'deputy') {
    const all = groupDeputiesByOrigin(deputyOptions);
    options = all.map((g) => ({ key: g.key, label: g.label }));
    const fits = (d: Deputy) => !need || deputyRoles(d.skill).includes(need);
    const picks = need || origin ? [] : (main ? DEPUTY_PICKS[main.id] ?? [] : []).map((id) => deputyOptions.find((o) => o.id === id)).filter((o): o is Deputy => !!o && o.id !== main?.id);
    groups = [
      ...(picks.length ? [{ key: 'picks', label: '추천', note: `${josa(main!.name, '와/과')} 함께 자동 대전에서 성적이 좋았던 부관`, body: picks.map((d) => deputyCard(d, true)) }] : []),
      ...mineFirst(all, (g) => g.key === mine).filter((g) => !origin || g.key === origin)
        .map((g) => ({ key: g.key, label: g.label, note: g.key === mine ? SYN_NOTE : undefined, body: g.items.filter(fits).map((d) => deputyCard(d)) })),
    ].filter((g) => g.body.length);
  } else {
    const all = groupByOrigin(commanders.filter((c) => c.id !== main?.id));
    options = all.map((g) => ({ key: g.origin, label: originName(g.origin) }));
    const fits = (c: CommanderDef) => view === 'same' ? originOf(c) === mine : view === 'hero' ? !!c.hero : view === 'raised' ? (save.commanders[c.id]?.exp ?? 0) > 0 : true;
    groups = mineFirst(all, (g) => g.origin === mine).filter((g) => !origin || g.origin === origin)
      .map((g) => ({ key: g.origin as string, label: originName(g.origin), note: g.origin === mine ? SYN_NOTE : undefined, body: g.items.filter(fits).map(allyCard) })).filter((g) => g.body.length);
  }

  const chips: Array<{ on: boolean; label: string; set: () => void }> = role === 'deputy'
    ? [{ on: !need, label: '전체', set: () => setNeed('') }, ...DEPUTY_ROLES.map((r) => ({ on: need === r.id, label: r.label, set: () => setNeed(r.id) }))]
    : ([['', '전체'], ['same', '같은 세력'], ['hero', '영웅형'], ['raised', '키운 사령관']] as Array<[AllyView, string]>).map(([id, label]) => ({ on: view === id, label, set: () => setView(id) }));

  /* ── 고른 사람 ── */
  const syn = main ? originSynergy(main, ally, dep?.origin) : undefined;
  const synOn = !!syn && (role === 'deputy' ? syn.deputy : syn.ally);
  const synLine = syn && synOn && <p className="sq-line syn"><b>{originName(syn.origin)} 시너지 {syn.count}/3</b> {synergyText(syn)}</p>;
  const pair = role === 'deputy' ? pairOf(main?.id, deputyId) : undefined;
  const depHome = dep ? commanderById.get(dep.id) : undefined;

  return (
    <div className={`sq sq-role-${role}`}>
      {role === 'deputy'
        ? dep && (
          <div className="sq-now" style={tint(dep.themeColor)} aria-label={`고른 부관 ${dep.name}`}>
            <Portrait id={dep.id} color={dep.themeColor} size={112} />
            <div className="sq-now-txt">
              <div className="sq-now-name"><b>{dep.name}</b>{dep.origin && <OriginTag origin={dep.origin} color={dep.themeColor} />}<span>{depHome?.title ?? '전속 부관'}</span></div>
              <div className="sq-now-skill"><SkillIcon key={dep.skill.id} id={dep.skill.id} glyph={dep.skill.glyph} size={40} /><p><b>{dep.skill.name}</b> <span className="sq-cost tnum">에테르 {dep.skill.etherCost}, {dep.skill.cooldown}초</span> {dep.skill.description}</p></div>
              <p><b>{dep.passive.name}</b> <span className="sq-always">늘 걸리는 효과</span> {dep.passive.description}</p>
              {pair && <p className={`sq-line ${pair.kind === '숙적' ? 'rival' : 'friend'}`}><b>{pair.kind} 조합, {pair.trait.name}</b> {pair.trait.description}</p>}
              {synLine}
            </div>
          </div>
        )
        : (
          <div className="sq-now" style={tint(ally?.themeColor ?? '#5c6670')} aria-label={ally ? `고른 AI 아군 ${ally.name}` : '단독 출격'}>
            {ally ? <Portrait id={ally.id} color={ally.themeColor} size={112} /> : <span className="sq-solo" aria-hidden>1인</span>}
            <div className="sq-now-txt">
              {ally ? <>
                <div className="sq-now-name"><b>{ally.name}</b><OriginTag origin={ally.origin} color={ally.themeColor} /><span>{ally.title}, Lv.{levelOf(ally.id)}</span></div>
                <div className="sq-units" aria-label="뽑는 병력">
                  {ally.hero && <span><UnitThumb id={ally.hero.unit.id} shape={ally.hero.unit.visual.hull} size={44} />{ally.name}</span>}
                  {ally.units.map((u) => <span key={u.id}><UnitThumb id={u.id} shape={u.visual.hull} size={44} />{u.name}</span>)}
                </div>
                <p><b>{ally.passive.name}</b> {ally.passive.description}</p>
                {synLine}
              </> : <>
                <div className="sq-now-name"><b>단독 출격</b></div>
                <p>AI 아군 없이 혼자 싸웁니다. 아래에서 사령관을 고르면 그 사령관이 자기 자원으로 병력을 뽑아 함께 싸웁니다.</p>
                <p>주력과 같은 세력을 고르면 시너지가 붙습니다.</p>
              </>}
            </div>
          </div>
        )}

      <div className="sq-filter">
        <div role="group" aria-label="쓰임새로 거르기">
          {chips.map((c) => <button key={c.label} type="button" aria-pressed={c.on} onClick={c.set}>{c.label}</button>)}
        </div>
        <select aria-label="세력으로 거르기" value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="">모든 세력</option>
          {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
      </div>

      <div ref={list} className="sq-list" role="radiogroup" aria-label={role === 'deputy' ? '지원 부관' : 'AI 아군 사령관'}>
        {role === 'ally' && (
          <button type="button" role="radio" aria-checked={!ally} className="sq-alone" onClick={() => onPick('')}><b>단독 출격</b><span>AI 아군 없이 혼자 싸웁니다</span></button>
        )}
        {groups.map((g) => (
          <section key={g.key} aria-label={g.label}>
            <h4>{g.label}{g.note && <small>{g.note}</small>}</h4>
            <div className="sq-grid">{g.body}</div>
          </section>
        ))}
        {!groups.length && <p className="sq-none">여기에 맞는 사람이 없습니다. 위에서 「전체」나 「모든 세력」을 고르세요.</p>}
      </div>
    </div>
  );
}
