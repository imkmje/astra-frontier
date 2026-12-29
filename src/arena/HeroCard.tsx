/** 영웅 하나의 힘을 읽는 자리: 병과·패시브·스킬 넷, 적이면 「상대할 때」. 점수판에서 여는 카드와 멈춤 창이 함께 쓴다 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SkillIcon } from '../ui/SkillIcon';
import { sfx } from '../audio/sfx';
import { CLASSES } from './classes';
import { FOE_TIPS } from './foetips';
import { rankOf } from './grade';
import { UNLOCK, type ArenaHero, type ClassKey } from './heroes';
import { passiveOf } from './passive';
import { PassiveIcon } from './PassiveBits';
import { SKILL_KEYS } from './pc';
import { useEsc } from './Panel';
import { face } from './pics';
import type { ArenaState, HeroSt } from './rules';
import { useTapOut } from './tapout';
import './herocard.css';

export const AIM_WORD = { self: '제자리', point: '자리 고르기', dir: '방향 고르기' } as const;
const vars = (o: Record<string, string>) => o as CSSProperties;

/** 병과 문양 */
export const Mark = ({ k, size = 20 }: { k: ClassKey; size?: number }) => <svg className="ar-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ color: CLASSES[k].color }}><path d={CLASSES[k].glyph} /></svg>;

/** 「상대할 때」: 조심할 것과 대처 */
export const FoeTip = ({ d }: { d: ArenaHero }) => <div className="hc-tip"><b>상대할 때</b><p><strong>{FOE_TIPS[d.key].watch}</strong> {FOE_TIPS[d.key].counter}</p></div>;

/** 병과와 패시브, 스킬 넷. mine: 내 영웅이면 글쇠와 강화 단계도 적는다 */
export function HeroPowers({ d, mine }: { d: ArenaHero; mine?: HeroSt }) {
  const c = CLASSES[d.cls], own = passiveOf(d);
  return <>
    <div className="ar-own">
      <div className="ar-class"><Mark k={d.cls} size={30} /><span><b>{c.trait}</b><small>{c.name}의 고유한 힘. {c.note}</small><span>{c.desc}</span></span></div>
      <div className="ar-class"><PassiveIcon k={d.key} size={44} /><span><b>{own.name}</b><small>{d.name}의 고유 패시브</small><span>{own.text}</span></span></div>
    </div>
    <ul className="ar-kit">{d.skills.map((s, i) => { const r = mine ? rankOf(mine, i) : 0; return <li key={s.id}><SkillIcon id={s.icon} size={44} /><span className="ar-sk"><b>{s.name}{mine && <kbd>{SKILL_KEYS[i]}</kbd>}</b><small>{i === 3 ? '궁극기, ' : ''}레벨 {UNLOCK[i]}부터, {AIM_WORD[s.aim]}, 대기 {s.cd}초{r ? `, 지금 ${r}단계` : ''}</small><span>{s.desc}</span></span></li>; })}</ul>
  </>;
}

/** 초상을 눌러 영웅을 바꾼다 */
const Faces = ({ list, now, pick, names }: { list: HeroSt[]; now: HeroSt; pick: (h: HeroSt) => void; /** 이름도 함께 적는다 */ names?: boolean }) => (
  <div className={names ? 'hc-faces wide' : 'hc-faces'} role="group" aria-label="영웅 바꿔 보기">{list.map((h) => <button key={h.id} aria-pressed={h === now} aria-label={`${h.side === 'player' ? '아군' : '적군'} ${h.def.name}`} className={`${h.side === 'player' ? 'us' : 'them'}${h === now ? ' on' : ''}`} onClick={() => { if (h !== now) sfx.ui('select'); pick(h); }}><img src={face(h.def.key)} alt="" draggable={false} />{names && <span><b>{h.def.name}</b><small><Mark k={h.def.cls} size={15} />{h.def.role}</small></span>}</button>)}</div>
);

/** 멈춤 창의 「적 알기」: 적 영웅을 바꿔 가며 본다 */
export function FoeBook({ a, first }: { a: ArenaState; /** 먼저 보일 적 */ first: HeroSt | null }) {
  const foes = a.heroes.filter((h) => h.side === 'enemy'), [at, setAt] = useState(first ?? foes[0]);
  return <><Faces list={foes} now={at} pick={setAt} names /><div className="hc-book" key={at.id}><FoeTip d={at.def} /><HeroPowers d={at.def} /></div></>;
}

/** 카드에서 골라 읽는 것 하나 */
interface Part { id: string; /** 그림 밑의 이름 */ name: string; pic: ReactNode; /** 이름 곁의 작은 글 */ note?: string; text: ReactNode }
const partsOf = (h: HeroSt): Part[] => {
  const d = h.def, c = CLASSES[d.cls], own = passiveOf(d), tip = FOE_TIPS[d.key];
  return [
    ...(h.side === 'enemy' ? [{ id: 'tip', name: '상대할 때', pic: <svg className="hc-eye" viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4l7 2.5v5c0 4.2-2.8 7-7 8.5-4.2-1.5-7-4.3-7-8.5v-5zM12 8.5v4M12 15.5v.01" /></svg>, text: <><strong>{tip.watch}</strong> {tip.counter}</> }] : []),
    { id: 'own', name: own.name, pic: <PassiveIcon k={d.key} size={44} />, note: '고유 패시브', text: own.text },
    { id: 'trait', name: c.trait, pic: <span className="hc-trait"><Mark k={d.cls} size={30} /></span>, note: `${c.name}의 고유한 힘`, text: c.desc },
    ...d.skills.map((s, i) => { const r = h.me ? rankOf(h, i) : 0; return { id: s.id, name: s.name, pic: <SkillIcon id={s.icon} size={44} />, note: `${i === 3 ? '궁극기, ' : ''}레벨 ${UNLOCK[i]}부터, ${AIM_WORD[s.aim]}, 대기 ${s.cd}초${r ? `, 지금 ${r}단계` : ''}`, text: s.desc }; }),
  ];
};

/** 점수판이나 쓰러진 자리에서 여는 카드. 판은 멈추지 않으므로 얇게: 적이면 「상대할 때」가 먼저 보이고, 그림을 누르면 그 설명 하나로 바뀐다. 한꺼번에 읽는 자리는 멈춤 창이다 */
export function HeroCard({ a, h, pick, onClose }: { a: ArenaState; h: HeroSt; pick: (h: HeroSt) => void; onClose: () => void }) {
  const d = h.def, me = a.heroes[0], back = me.uid === null ? Math.max(0, Math.ceil(me.respawnAt - a.b.time)) : -1, pane = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null);
  const parts = partsOf(h), [sel, setSel] = useState(''), now = parts.find((p) => p.id === sel) ?? parts[0];
  useEffect(() => { pane.current?.scrollTo(0, 0); }, [now.id, h]);
  useTapOut(box, onClose); useEsc(onClose);
  return (
    <section ref={box} className="hc" role="dialog" aria-label={`${d.name} 알아보기`} style={vars({ '--hero': d.color })}>
      <header>
        <img src={face(d.key)} alt="" draggable={false} /><div><h2>{d.name}{h.me ? ' (나)' : ''}</h2><small>{h.side === 'player' ? '아군' : '적군'}, {CLASSES[d.cls].name}, {d.role}</small></div>
        {back >= 0 && Number.isFinite(back) && <p className="hc-back"><b>{back}</b>초 뒤 나옴</p>}
        <Faces list={a.heroes} now={h} pick={pick} />
      </header>
      <div className="hc-parts" role="group" aria-label="골라 읽기">{parts.map((p) => <button key={p.id} aria-pressed={p === now} onClick={() => { sfx.ui('select'); setSel(p.id); }}>{p.pic}<small>{p.name}</small></button>)}</div>
      <footer>
        <div className="hc-pane" ref={pane}>{now.id !== 'tip' && <h3>{now.name}{now.note && <small>{now.note}</small>}</h3>}<p className={now.id === 'tip' ? 'tip' : undefined}>{now.text}</p></div>
        <button className="ar-btn" onClick={onClose}>닫기</button>
      </footer>
    </section>
  );
}
