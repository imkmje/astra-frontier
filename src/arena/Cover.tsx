/** 전장의 문턱: 불러오는 동안 이번 전장의 풍경 앞에 여섯 영웅이 마주 선다. 이기는 법, 적마다 조심할 점, 조작 요령 하나 */
import { glue } from './glue';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import type { HeroKey } from './heroes';
import { FOE_TIPS } from './foetips';
import { MAPS, type MapId } from './map';
import { mouseAim } from './pc';
import { RULES, type RuleKey } from './modes';
import { land } from './pics';
import { GATES } from './gate';
import { planNow, type GateRun } from './gates';
import { Ranks } from './Ranks';
import { readArenaLogs } from './record';
import { aimNote, goalOf } from './words';

const vars = (o: Record<string, string>) => o as CSSProperties;

/** 다 불러온 뒤 저절로 들어가기까지(초) */
const WAIT = 5;
/** 「들어가기」. 급하면 바로 누르고, 가만히 두면 저절로 들어간다 */
function Enter({ onGo }: { onGo: () => void }) {
  const [left, set] = useState(WAIT), go = useRef(onGo), end = useRef(0); go.current = onGo; end.current ||= performance.now() + WAIT * 1000;
  // 남은 때는 시계로 잰다. 한 초씩 세면 기기가 느릴 때 늦어져, 지평선의 해가 먼저 끝에 닿아 멈춰 있다
  useEffect(() => { if (left <= 0) { go.current(); return; } const t = setTimeout(() => set(Math.min(left - 1, Math.ceil((end.current - performance.now()) / 1000 - 0.05))), Math.max(0, end.current - performance.now() - (left - 1) * 1000)); return () => clearTimeout(t); }, [left]);
  return <><p>{Math.max(1, left)}초 뒤 저절로 들어갑니다</p><button className="ar-btn main cv-go" autoFocus onClick={() => { sfx.ui('confirm'); go.current(); }}>들어가기</button></>;
}

const TOUCH = ['화면 왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다.', '스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 겨눕니다.', '스킬이나 내 정보 칸의 병과 힘 이름을 꾹 누르면 설명이 나옵니다.', '작은 지도를 누르고 있으면 그곳을 봅니다.'];
const KEYS = (): string[] => ['오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다.', `스킬은 Q, W, E, 궁극기는 R입니다. ${aimNote(mouseAim())}`, '귀환은 B, 상점은 P, 잠시 멈춤은 Esc입니다.'];
/** 조작 요령은 한 번에 하나. 판을 거듭할 때마다 다음 것으로 넘어간다. 전부는 멈춤 창의 도움말에 있다 */
const tipOf = (pc: boolean): string => { const l = pc ? KEYS() : TOUCH; return l[readArenaLogs().length % l.length]; };

export function Cover({ onEnter, gate, map, rule, team, practice, pc }: { /** 다 불러왔다. 부르면 전장으로 들어간다 */ onEnter?: () => void; gate?: GateRun; map: MapId; rule: RuleKey; team: Array<{ k: HeroKey; foe: boolean; me: boolean }>; practice: boolean; pc: boolean }) {
  const [tip] = useState(() => tipOf(pc)), plan = gate && planNow(gate), me = team.find((t) => t.me)?.k, of = (foe: boolean) => team.filter((t) => t.foe === foe).map((t) => t.k);
  return (
    <div className={onEnter ? 'ar-cover ready' : 'ar-cover'} style={vars({ '--wait': `${WAIT}s` })}>
      <img className="cv-land" src={land(map)} alt="" draggable={false} />
      <header>
        <h1>{MAPS[map].mission.name}</h1>
        <p className="ar-goal">{practice ? '허수아비를 상대로 스킬과 아이템을 마음껏 시험해 보세요.' : plan ? <>{gate.n}관문. {GATES[plan.kind].goal}<small>{GATES[plan.kind].note}</small></> : <>{goalOf(map, rule)}{rule !== 'std' && !RULES[rule].kills && <small>{RULES[rule].name}. {RULES[rule].note}.</small>}</>}</p>
      </header>
      {/* 내 영웅이 적과 가장 가까운 안쪽에 선다 */}
      {team.length > 0 && <div className="cv-face"><Ranks list={of(false).reverse()} me={me} /><Ranks foe list={of(true)} chief={plan?.kind === 'chief' ? plan.foes[plan.pick % 3] : null} under={(k) => glue(FOE_TIPS[k].watch)} /><i className="cv-sill" /><p className="cv-tip">{tip}</p></div>}
      <footer>{onEnter ? <Enter onGo={onEnter} /> : <p>불러오는 중</p>}</footer>
    </div>
  );
}
