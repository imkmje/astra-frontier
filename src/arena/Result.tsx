/** 판이 끝난 뒤의 결과 창 */
import type { ArenaLog } from '../engine/types';
import { Gain } from './Honors';
import { Count } from './motion';
import { LogMark } from './Records';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import type { HeroKey } from './heroes';
import { SkillIcon } from '../ui/SkillIcon';
import { ARENA_MISSION } from './map';
import { itemById } from './items';
import { type Level, LEVELS, type ArenaState, type HeroSt } from './rules';
import { RULES } from './modes';
import { useCalm } from './calm';
import { DiaryCopy } from './DiaryCopy';
import { diaryText } from './diarytext';
import { ReviewView } from './ReviewView';
import { syncArena } from './record';
import { Keeper } from './resume';
import { face } from './pics';
import { clock, goalMet } from './words';

const ICON = 86;

/** 다음 판에서 바꿀 것. 적지 않은 것은 방금 한 판과 같다 */
export interface Next { hero?: HeroKey; level?: Level }

export function Result({ a, keeper, onBook, onAgain, onLeave }: { a: ArenaState; keeper: Keeper | null; onBook: () => void; /** 한 판 더. 영웅이나 난이도를 바꾸려면 next 에 담는다 */ onAgain: (next?: Next) => void; onLeave: () => void }) {
  const win = a.winner === 'player';
  const [saved, setSaved] = useState(''), [told, tell] = useState(''), [won, setWon] = useState<{ before: ArenaLog[]; log: ArenaLog } | null>(null);
  const calm = useCalm(), done = useRef(false), look = a.tape?.out, [tab, setTab] = useState<'look' | 'score'>(look ? 'look' : 'score');
  useEffect(() => {
    if (done.current || a.heroes[0].ai || a.drill) return; // 컴퓨터가 대신 둔 시험판은 적지 않는다
    done.current = true;
    const end = keeper?.settle(); if (!end) return; // 전적은 승패가 갈린 순간 이미 적었다 (resume.ts)
    const { before, log } = end;
    if (!end.ok) { setSaved(end.again ? '다른 창에서 이어 한 판이라 전적에 적지 않았습니다.' : '전적을 저장하지 못했습니다.'); return; }
    setSaved('전적을 저장했습니다.'); setWon({ before, log });
    void syncArena().then((r) => { if (r === 'ok') setSaved('전적을 저장하고 다른 기기와 맞췄습니다.'); else if (r === 'error') setSaved('전적은 이 기기에 저장했습니다. 다른 기기와는 다음에 다시 맞춥니다.'); });
  }, [a, keeper]);
  const row = (h: HeroSt) => <tr key={h.id} className={h.me ? 'me' : ''}><td><div className="ar-who"><img src={face(h.def.key)} alt="" /><span>{h.def.name}{h.me ? ' (나)' : ''}</span><span className="ar-bag">{h.items.map((x, k) => <span key={k}><SkillIcon id={itemById.get(x)!.icon} size={ICON} /></span>)}</span></div></td><td><Count to={h.level} /></td><td><Count to={h.kills} /> / <Count to={h.deaths} /> / <Count to={h.assists} /></td><td><Count to={h.cs} /></td><td><Count to={Math.round(h.dealt)} /></td><td><Count to={Math.round(h.taken)} /></td></tr>;
  const head = (t: string) => <tr><th>{t}</th><th>레벨</th><th>처치 / 쓰러짐 / 도움</th><th>병사</th><th>영웅에게 준 피해</th><th>받은 피해</th></tr>;
  return (
    <div className="ar-modal"><div className="ar-result" role="dialog" aria-label="결과">
      <h2 className={win ? 'win' : 'lose'}>{win ? '승리' : '패배'}</h2>
      <p>{goalMet(a) ? `${win ? '우리 편' : '적'}이 먼저 ${goalMet(a)}번 쓰러뜨렸습니다.` : win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, {a.rule !== 'std' ? `${RULES[a.rule].name}, ` : ''}{LEVELS[a.level].name}, 걸린 시간 <Count to={won?.log.t ?? Math.floor(a.b.time)} say={clock} /></p>
      {won && <Gain before={won.before} log={won.log} />}
      {look && <div className="ar-tabs rv-tabs" role="tablist">{([['look', '돌아보기'], ['score', '점수']] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>}
      {look && tab === 'look' ? <ReviewView r={look} map={ARENA_MISSION.id} /> : <table><thead>{head('아군')}</thead><tbody>{a.heroes.filter((h) => h.side === 'player').map(row)}</tbody><thead>{head('적군')}</thead><tbody className="them">{a.heroes.filter((h) => h.side === 'enemy').map(row)}</tbody></table>}
      <div className={`ar-row ${calm}`}><span className="ar-saved" role="status">{told || saved}</span>{a.diary && <DiaryCopy text={() => diaryText(a)} say={tell} />}<button className="ar-btn" onClick={onBook}><LogMark size={20} />전적</button><button className="ar-btn main" onClick={() => onAgain()}>같은 영웅으로 다시</button><button className="ar-btn" onClick={onLeave}>영웅 고르기</button></div>
    </div></div>
  );
}
