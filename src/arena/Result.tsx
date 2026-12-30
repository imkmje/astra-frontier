/** 판이 끝난 뒤의 결과 화면. 내 영웅의 그림이 화면을 채우고, 오른쪽에 지평선이 하나 있다: 이기면 거기서 해가 뜨고, 지면 해가 져서 그림의 빛이 꺼진다.
 *  왼쪽: 승패, 한 일, 숙련과 깬 과제, 돌아보기와 점수. 지평선 아래: 다음 판 */
import type { ArenaLog } from '../engine/types';
import { josa } from '../engine/josa';
import { Gain } from './Honors';
import { Count } from './motion';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { sfx } from '../audio/sfx';
import { FACE_X } from './faces';
import { HEROES, HERO_KEYS, type HeroKey } from './heroes';
import { ARENA_MISSION } from './map';
import { ItemPic } from './ItemPic';
import { type Level, LEVELS, type ArenaState, type HeroSt } from './rules';
import { RULES } from './modes';
import { useCalm } from './calm';
import { DiaryCopy, diaryOfLog } from './DiaryCopy';
import { diaryText } from './diarytext';
import { ReviewView } from './ReviewView';
import { readArenaLogs, syncArena } from './record';
import { Keeper } from './resume';
import { readFavs } from './roster';
import { nextHeroes } from './summary';
import { bust, face } from './pics';
import { clock, goalMet } from './words';

const ICON = 86;

/** 다음 판에서 바꿀 것. 적지 않은 것은 방금 한 판과 같다 */
export interface Next { hero?: HeroKey; level?: Level }

/** 화면 전체에 깔리는 내 영웅. 진 판은 빛 꺼진 그림 위에서 밝은 그림이 스러진다 */
function Scene({ hero, win }: { hero: HeroKey; win: boolean }) {
  const [tall, setTall] = useState(false), src = tall ? bust(hero) : `./portraits/wide/${hero}.webp`, pic = (c: string) => <img className={`${c}${tall ? ' tall' : ''}`} src={src} alt="" draggable={false} onError={() => setTall(true)} />;
  return <div className="rs-scene" aria-hidden style={{ '--x': String(FACE_X[hero]) } as CSSProperties}>{!win && pic('dark')}{pic('lit')}<i /></div>;
}

/** 막 뜬 결과 화면을 못 알아보고 누르는 손을 흘려보낸다. 「한 판 더」가 공격 단추 자리에 뜨므로, 싸우며 두드리던 손이 결과를 보기도 전에 새 판을 시작하곤 했다.
 *  wait(ms) 뒤부터 듣고, 그 안에 또 누르면 more 만큼 미루되 most 를 넘기지는 않는다 */
export const SETTLE = { wait: 900, more: 500, most: 2500 };
export const settle = (born: number, until: number, now: number, most: number = SETTLE.most): number => (now < until ? Math.min(born + most, Math.max(until, now + SETTLE.more)) : 0);
/** on 이 아니면 처음부터 듣는다. most 가 Infinity 면 손이 멎을 때까지 기다린다 */
export function useSettle(on = true, most: number = SETTLE.most) {
  const born = useRef(0), until = useRef(Infinity);
  useEffect(() => { let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => { born.current = performance.now(); until.current = born.current + SETTLE.wait; }); }); return () => cancelAnimationFrame(id); }, []); // 화면에 정말 그려진 때부터 센다 (뜨는 순간 잠깐 버벅여도 볼 틈이 있게)
  return (e: MouseEvent) => {
    if (!on || !e.detail) return; // 글쇠로 누른 것은 거르지 않는다
    const now = performance.now(), next = settle(born.current || now, until.current, now, most); if (!next) return;
    if (born.current) until.current = next; e.stopPropagation(); e.preventDefault();
  };
}

export function Result({ a, keeper, onBook, onAgain, onLeave }: { a: ArenaState; keeper: Keeper | null; onBook: () => void; /** 한 판 더. 영웅이나 난이도를 바꾸려면 next 에 담는다 */ onAgain: (next?: Next) => void; onLeave: () => void }) {
  const win = a.winner === 'player', me = a.heroes[0].def.key, hush = useSettle();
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
  const row = (h: HeroSt) => <tr key={h.id} className={h.me ? 'me' : ''}><td><div className="sc-who"><img src={face(h.def.key)} alt="" /><b>{h.def.name}{h.me ? ' (나)' : ''}</b><span>{h.items.map((x, k) => <ItemPic key={k} id={x} honed={h.honed} size={ICON} />)}</span></div></td><td><Count to={h.level} /></td><td><Count to={h.kills} /> / <Count to={h.deaths} /> / <Count to={h.assists} /></td><td><Count to={h.cs} /></td><td><Count to={Math.round(h.dealt)} /></td><td><Count to={Math.round(h.taken)} /></td></tr>;
  const team = (side: 'player' | 'enemy') => <><thead className={side === 'player' ? 'us' : 'them'}><tr><th>{side === 'player' ? '아군' : '적군'}</th><th>레벨</th><th>처치 / 쓰러짐 / 도움</th><th>병사</th><th>영웅에게 준 피해</th><th>받은 피해</th></tr></thead><tbody>{a.heroes.filter((h) => h.side === side).map(row)}</tbody></>;
  const goal = goalMet(a), again = josa(HEROES[hero].name, '으로/로'), my = a.heroes[0], out = (won && diaryOfLog(won.log, HEROES[me].name, ARENA_MISSION.name));
  return (
    <div className={`ar-modal rs ${win ? 'win' : 'lose'} ${calm}`} role="dialog" aria-modal="true" aria-label={win ? '승리' : '패배'} onClickCapture={hush}>
      <Scene hero={me} win={win} />
      <section className="rs-main">
        <h2>{win ? '승리' : '패배'}</h2>
        <p className="rs-line">{goal ? `${win ? '우리 편' : '적'}이 먼저 ${goal}번 쓰러뜨렸습니다.` : win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, {a.rule !== 'std' ? `${RULES[a.rule].name}, ` : ''}{LEVELS[a.level].name}, <Count to={won?.log.t ?? Math.floor(a.b.time)} say={clock} /></p>
        <p className="rs-did"><span>처치 <Count to={my.kills} /></span><span>쓰러짐 <Count to={my.deaths} /></span><span>도움 <Count to={my.assists} /></span></p>
        <p className="rs-hurt"><span>영웅에게 준 피해 <Count to={Math.round(my.dealt)} /></span><span>받은 피해 <Count to={Math.round(my.taken)} /></span><span>병사 <Count to={my.cs} /></span></p>
        {won && <Gain before={won.before} log={won.log} />}
        {look && <div className="ar-tabs" role="tablist">{([['look', '돌아보기'], ['score', '점수']] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className="one" onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>}
        <div className="rs-view" key={tab}>
          {look && tab === 'look' ? <ReviewView r={look} map={ARENA_MISSION.id} /> : <table className="sc">{team('player')}{team('enemy')}</table>}
          {a.diary && (tab === 'look' || !look) && <DiaryCopy text={() => out || diaryText(a)} note={told} say={tell} />}
        </div>
      </section>
      <nav className="rs-out"><button className="ar-btn low" onClick={onBook}>전적</button><button className="ar-btn low" onClick={onLeave}>영웅 고르기로</button></nav>
      <section className="rs-next" aria-label="다음 판">
        {faces.length > 1 && <div className="rs-faces" role="radiogroup" aria-label="다음 판의 영웅">{faces.map((k) => <button key={k} className="one" role="radio" aria-checked={hero === k} aria-label={HEROES[k].name} onClick={() => { sfx.ui('select'); setHero(k); }}><img src={face(k)} alt="" draggable={false} /><small>{HEROES[k].name}</small></button>)}</div>}
        <div className="ar-lv" role="radiogroup" aria-label="다음 판의 난이도">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} className="one" role="radio" aria-checked={level === l} onClick={() => { sfx.ui('select'); setLevel(l); }}>{LEVELS[l].name}</button>)}</div>
        <small className="pk-lvnote">{LEVELS[level].note}</small>
        <button className="ar-btn main" onClick={() => onAgain({ ...(hero !== me ? { hero } : {}), ...(level !== a.level ? { level } : {}) })}>{a.drill ? `${again} 다시 연습` : `${again} 한 판 더`}</button>
        <p role="status">{saved}</p>
      </section>
    </div>
  );
}
