/** 판이 끝난 뒤의 결과 창: 승패, 숙련, 돌아보기와 점수, 다음 판 고르기 */
import type { ArenaLog } from '../engine/types';
import { josa } from '../engine/josa';
import { Gain } from './Honors';
import { Count } from './motion';
import { LogMark } from './Records';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { HEROES, HERO_KEYS, type HeroKey } from './heroes';
import { SkillIcon } from '../ui/SkillIcon';
import { ARENA_MISSION } from './map';
import { itemById } from './items';
import { type Level, LEVELS, type ArenaState, type HeroSt } from './rules';
import { RULES } from './modes';
import { useCalm } from './calm';
import { DiaryCopy, diaryOfLog } from './DiaryCopy';
import { diaryText } from './diarytext';
import { Panel } from './Panel';
import { ReviewView } from './ReviewView';
import { readArenaLogs, syncArena } from './record';
import { Keeper } from './resume';
import { readFavs } from './roster';
import { nextHeroes } from './summary';
import { face } from './pics';
import { clock, goalMet } from './words';

const ICON = 86;

/** 다음 판에서 바꿀 것. 적지 않은 것은 방금 한 판과 같다 */
export interface Next { hero?: HeroKey; level?: Level }

export function Result({ a, keeper, onBook, onAgain, onLeave }: { a: ArenaState; keeper: Keeper | null; onBook: () => void; /** 한 판 더. 영웅이나 난이도를 바꾸려면 next 에 담는다 */ onAgain: (next?: Next) => void; onLeave: () => void }) {
  const win = a.winner === 'player', me = a.heroes[0].def.key;
  const [saved, setSaved] = useState(''), [told, tell] = useState(''), [won, setWon] = useState<{ before: ArenaLog[]; log: ArenaLog } | null>(null);
  const calm = useCalm(), done = useRef(false), look = a.tape?.out, [tab, setTab] = useState<'look' | 'score'>(look ? 'look' : 'score');
  // 다음 판: 얼굴과 난이도를 고르면 아래 큰 단추가 그대로 시작한다. 얼굴의 첫 자리는 방금 쓴 영웅이라 되돌릴 수 있다
  const [hero, setHero] = useState<HeroKey>(me), [level, setLevel] = useState<Level>(a.level), [faces] = useState(() => [me, ...nextHeroes(readArenaLogs(), readFavs(HERO_KEYS), HERO_KEYS, me)]);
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
  const goal = goalMet(a), again = josa(HEROES[hero].name, '으로/로');
  return (
    <Panel still title={win ? '승리' : '패배'} width={860} className={`ar-result rs ${win ? 'win' : 'lose'} ${calm}`} onClose={onLeave}
      top={<>
        <p>{goal ? `${win ? '우리 편' : '적'}이 먼저 ${goal}번 쓰러뜨렸습니다.` : win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, {a.rule !== 'std' ? `${RULES[a.rule].name}, ` : ''}{LEVELS[a.level].name}, <Count to={won?.log.t ?? Math.floor(a.b.time)} say={clock} /></p>
        {won && <Gain before={won.before} log={won.log} />}
        {look && <div className="ar-tabs rv-tabs" role="tablist">{([['look', '돌아보기'], ['score', '점수']] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>}
      </>}
      side={<><button className="ar-btn" onClick={onLeave}>영웅 고르기로</button><button className="ar-btn" onClick={onBook}><LogMark size={20} />전적</button><span className="ar-saved" role="status">{saved}</span></>}
      main={<button className="ar-btn main" onClick={() => onAgain({ ...(hero !== me ? { hero } : {}), ...(level !== a.level ? { level } : {}) })}>{a.drill ? `${again} 다시 연습` : `${again} 한 판 더`}</button>}>
      <div className="rs-view" key={tab}>
        {look && tab === 'look' ? <ReviewView r={look} map={ARENA_MISSION.id} /> : <table><thead>{head('아군')}</thead><tbody>{a.heroes.filter((h) => h.side === 'player').map(row)}</tbody><thead>{head('적군')}</thead><tbody className="them">{a.heroes.filter((h) => h.side === 'enemy').map(row)}</tbody></table>}
        {a.diary && (tab === 'look' || !look) && <DiaryCopy text={() => (won && diaryOfLog(won.log, HEROES[me].name, ARENA_MISSION.name)) ?? diaryText(a)} note={told} say={tell} />}
      </div>
      <div className="rs-next" role="group" aria-label="다음 판">
        {faces.length > 1 && <div role="radiogroup" aria-label="다음 판의 영웅"><span>영웅</span>{faces.map((k) => <button key={k} role="radio" aria-checked={hero === k} aria-label={HEROES[k].name} onClick={() => { sfx.ui('select'); setHero(k); }}><img src={face(k)} alt="" draggable={false} /><small>{HEROES[k].name}</small></button>)}</div>}
        <div role="radiogroup" aria-label="다음 판의 난이도" className="lv"><span>난이도</span>{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} role="radio" aria-checked={level === l} onClick={() => { sfx.ui('select'); setLevel(l); }}>{LEVELS[l].name}</button>)}</div>
      </div>
    </Panel>
  );
}
