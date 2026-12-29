/** 불러오는 동안: 이번 판의 여섯 영웅, 이기는 법, 조작 요령 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { CLASSES } from './classes';
import { HEROES, type HeroKey } from './heroes';
import { FOE_TIPS } from './foetips';
import { Mark } from './HeroCard';
import { MAPS, type MapId } from './map';
import { mouseAim } from './pc';
import { RULES, type RuleKey } from './modes';
import { bust, face } from './pics';
import { GATES } from './gate';
import { planNow, type GateRun } from './gates';
import { aimNote, goalOf } from './words';

const vars = (o: Record<string, string>) => o as CSSProperties;

/** 다 불러온 뒤 저절로 들어가기까지(초) */
const WAIT = 5;
/** 「들어가기」. 급하면 바로 누르고, 가만히 두면 저절로 들어간다 */
function Enter({ onGo }: { onGo: () => void }) {
  const [left, set] = useState(WAIT), go = useRef(onGo); go.current = onGo;
  useEffect(() => { if (left <= 0) { go.current(); return; } const t = setTimeout(() => set(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  return <><p>준비가 끝났습니다. {Math.max(1, left)}초 뒤 저절로 들어갑니다</p><i style={vars({ '--wait': `${WAIT}s` })} /><button className="ar-btn main cv-go" autoFocus onClick={() => { sfx.ui('confirm'); go.current(); }}>들어가기</button></>;
}

export function Cover({ onEnter, gate, map, rule, hero, team, practice, pc }: { /** 다 불러왔다. 부르면 전장으로 들어간다 */ onEnter?: () => void; gate?: GateRun; map: MapId; rule: RuleKey; hero: HeroKey; team: Array<{ k: HeroKey; foe: boolean; me: boolean }>; practice: boolean; pc: boolean }) {
  const tips = pc
    ? ['오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다.', `스킬은 Q, W, E, 궁극기는 R입니다. ${aimNote(mouseAim())}`, '귀환은 B, 상점은 P, 잠시 멈춤은 Esc입니다.']
    : ['화면 왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다.', '스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 겨눕니다.', '스킬이나 내 정보 칸의 병과 힘 이름을 꾹 누르면 설명이 나오고, 작은 지도를 누르면 그곳을 봅니다.'];
  const side = (foe: boolean) => <li className={foe ? 'them' : 'us'}><b>{foe ? '적군' : '아군'}</b>{team.filter((t) => t.foe === foe).map((t) => <span key={t.k} className={t.me ? 'me' : ''}><img src={face(t.k)} alt="" draggable={false} /><strong>{HEROES[t.k].name}{t.me ? ' (나)' : ''}</strong><small><Mark k={HEROES[t.k].cls} size={15} />{CLASSES[HEROES[t.k].cls].name}</small></span>)}</li>;
  return (
    <div className={onEnter ? 'ar-cover ready' : 'ar-cover'} style={vars({ '--hero': HEROES[hero].color })}>
      <img src={bust(hero)} alt="" />
      <section>
        <p className="ar-goal">{practice ? '연습 판입니다. 허수아비를 상대로 스킬과 아이템을 마음껏 시험해 보세요.' : gate ? <>{gate.n}관문. {GATES[planNow(gate).kind].goal}<small>{GATES[planNow(gate).kind].note}</small></> : <>{goalOf(map, rule)}{rule !== 'std' && !RULES[rule].kills && <small>{RULES[rule].name}. {RULES[rule].note}.</small>}</>}</p>
        {team.length > 0 && <ul className="ar-sides">{side(false)}{side(true)}</ul>}
        {team.some((t) => t.foe) && <dl className="ar-beware">{team.filter((t) => t.foe).map((t) => <div key={t.k}><dt>{HEROES[t.k].name}</dt><dd>{FOE_TIPS[t.k].watch}</dd></div>)}</dl>}
        <ol>{tips.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <div><h1>{HEROES[hero].name}</h1>{onEnter ? <Enter onGo={onEnter} /> : <><p>{MAPS[map].mission.name} 불러오는 중</p><i /></>}</div>
    </div>
  );
}
