/** 잠시 멈춤 창: 이 판(어디까지 왔는지와 여섯 영웅), 설정, 도움말(조작과 낱말 풀이) */
import { glue } from './glue';
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { CLASSES, CLASS_KEYS } from './classes';
import { HEROES } from './heroes';
import { lastFoe } from './mystate';
import { FoeTip, HeroPowers, Mark } from './HeroCard';
import { KEY_HELP } from './pc';
import { face } from './pics';
import { BEASTS, LEVELS, killsOf, type ArenaState, type HeroSt } from './rules';
import { towersLeft } from './sim';
import { ARENA_MISSION } from './map';
import { RULES } from './modes';
import { GATES } from './gate';
import { gateTally } from './gatewhy';
import { Panel } from './Panel';
import type { ArenaView } from './view';
import { Sure } from './DrillPanel';
import { splitWords } from './wordorder';
import { Boons } from './GateRoom';
import { cancelAt, clock, WORDS, TOUCH_HELP } from './words';
import { isPhone } from './phone';
import { Settings } from './Settings';
import { BUFF } from './Hud';

/** 컴퓨터 글쇠 안내 */
const Keys = () => <dl className="ar-keys">{KEY_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;
const Touches = () => <dl className="ar-keys">{TOUCH_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{n === '조준 취소' ? cancelAt(isPhone()) : k}</dd></div>)}</dl>;

/** 이 판이 어디까지 왔는지: 시간, 점수, 남은 포탑. 관문이면 할 일과 남은 시간, 채운 만큼 */
function Where({ a }: { a: ArenaState }) {
  const g = a.gate, done = g && gateTally(a), kills = RULES[a.rule].kills, duo = (us: number, them: number) => <><b className="us">{us}</b> 대 <b className="them">{them}</b></>;
  return (
    <dl className="pz-sum">
      {g ? <><div className="goal"><dt>{g.n}관문</dt><dd>{GATES[g.kind].goal}</dd></div><div><dt>남은 시간</dt><dd><b>{clock(Math.max(0, Math.ceil(g.limit - a.b.time)))}</b></dd></div></> : <div><dt>{a.drill ? '연습한 시간' : '걸린 시간'}</dt><dd><b>{clock(a.b.time)}</b></dd></div>}
      {done ? <div><dt>{done.name}</dt><dd><b className="us">{done.us}</b>{done.them && <> 대 <b className="them">{done.them}</b></>}</dd></div> : <>
        <div><dt>점수{kills ? ` (먼저 ${kills}번)` : ''}</dt><dd>{duo(killsOf(a, 'player'), killsOf(a, 'enemy'))}</dd></div>
        <div><dt>남은 포탑</dt><dd>{duo(towersLeft(a, 'player'), towersLeft(a, 'enemy'))}</dd></div></>}
      {!g && <div><dt>{ARENA_MISSION.name}</dt><dd>{a.rule !== 'std' ? `${RULES[a.rule].name}, ` : ''}{LEVELS[a.level].name}</dd></div>}
    </dl>
  );
}

/** 「이 판」: 지금 어디까지 왔는지와 여섯 영웅. 얼굴을 누르면 그 영웅의 힘이, 적이면 상대하는 법까지 나온다 */
function Now({ a }: { a: ArenaState }) {
  const me = a.heroes[0], [at, setAt] = useState<HeroSt>(() => (me.uid === null ? lastFoe(a, me) : null) ?? me), d = at.def;
  const faces = (side: 'player' | 'enemy') => a.heroes.filter((h) => h.side === side).map((h) => (
    <button key={h.id} aria-pressed={h === at} className={side === 'player' ? 'one us' : 'one them'} aria-label={`${side === 'player' ? '아군' : '적군'} ${h.def.name}, 레벨 ${h.level}, 처치 ${h.kills}, 쓰러짐 ${h.deaths}, 도움 ${h.assists}`} onClick={() => { if (h !== at) sfx.ui('select'); setAt(h); }}>
      <img src={face(h.def.key)} alt="" draggable={false} /><b>{h.def.name}</b><small>{h.uid === null ? '쓰러져 있음' : `${h.kills} / ${h.deaths} / ${h.assists}`}</small>
    </button>
  ));
  return <>
    <Where a={a} />
    <div className="pz-faces" role="group" aria-label="영웅을 누르면 힘이 나옵니다">{faces('player')}{faces('enemy')}</div>
    <div className="pz-hero" key={at.id}>
      <h3>{d.name}{at.me ? ' (나)' : ''}<small>{at.side === 'player' ? '아군' : '적군'}, {CLASSES[d.cls].name}, {d.role}, 레벨 {at.level}</small></h3>
      {at.side === 'enemy' && <FoeTip d={d} />}
      <HeroPowers d={d} mine={at.me ? at : undefined} />
      {at.me && a.gate && a.gate.boons.length > 0 && <><h3>지닌 축복</h3><Boons list={a.gate.boons} /></>}
    </div>
  </>;
}

/** 「도움말」: 조작과, 이 판에 나오는 낱말. 나머지 낱말은 「모두 보기」를 눌러야 나온다 */
function Help({ a, pc }: { a: ArenaState; pc: boolean }) {
  const [all, setAll] = useState(false), here = a.heroes.map((x) => x.def.name), cls = CLASS_KEYS.filter((k) => a.heroes.some((h) => h.def.cls === k));
  const [{ here: now, rest }] = useState(() => splitWords(WORDS.filter(([w]) => w !== '적장' || a.gate?.kind === 'chief'), Object.values(HEROES).map((x) => x.name), here));
  const words = (list: Array<[string, string]>) => <dl className="ar-words">{list.map(([w, t]) => <div key={w}><dt>{w}</dt><dd>{glue(t)}</dd></div>)}</dl>;
  const kinds = (list: typeof cls) => <dl className="ar-words">{list.map((k) => <div key={k}><dt><Mark k={k} size={15} />{CLASSES[k].trait}<small>{CLASSES[k].name}</small></dt><dd>{glue(CLASSES[k].desc)}</dd></div>)}</dl>;
  return <>
    <h3>조작</h3>
    {pc ? <Keys /> : <Touches />}
    <h3>이 판에 나오는 낱말<small>전장의 이름 옆에 뜨는 글자입니다</small></h3>
    {words(now)}
    <h3>이 판의 병과가 지닌 힘</h3>
    {kinds(cls)}
    <h3>괴수를 쓰러뜨리면 얻는 힘</h3>
    <dl className="ar-words three">{(Object.keys(BUFF) as Array<keyof typeof BUFF>).map((k) => <div key={k}><dt>{BUFF[k].word}<small>{BEASTS[k].name}, {BEASTS[k].lasts}초</small></dt><dd>{BEASTS[k].buff}</dd></div>)}</dl>
    {all ? <><h3>이 판에 없는 영웅의 낱말</h3>{words(rest)}{cls.length < CLASS_KEYS.length && <><h3>다른 병과가 지닌 힘</h3>{kinds(CLASS_KEYS.filter((k) => !cls.includes(k)))}</>}</>
      : <button className="ar-btn" onClick={() => { sfx.ui('open'); setAll(true); }}>모두 보기 (이 판에 없는 영웅의 낱말 {rest.length}개)</button>}
  </>;
}

const TABS = [['now', '이 판'], ['set', '설정'], ['help', '도움말']] as const;

export function Menu({ pc, view, back, onGuide, onBook, onResume, onAgain, onLeave }: { pc: boolean; /** 「첫판 안내」를 켜거나 껐다 */ onGuide: (on: boolean) => void; /** 전적 창을 연다 */ onBook: () => void; view: ArenaView; /** 되살린 판을 막 열었다 */ back: boolean; onResume: () => void; onAgain: () => void; onLeave: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('now'), a = view.a;
  return (
    <Panel still title="잠시 멈춤" note={back ? `하던 판을 ${clock(a.b.time)}부터 이어 합니다` : undefined} width={820} className="ar-pause" onClose={onResume}
      top={<div className="ar-tabs" role="tablist">{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={k === tab} className="one" onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>}
      side={<><Sure className="ar-btn low" label="영웅 고르기로" ask={a.drill ? '나갈까요? 이 판은 사라집니다' : '나갈까요? 이어할 수 있습니다'} onYes={onLeave} />{a.gate ? <Sure className="ar-btn low" label="이 관문 포기하기" ask="포기할까요? 진 것으로 칩니다" onYes={onAgain} /> : <Sure className="ar-btn low" label="처음부터 다시" ask="정말 처음부터 다시 할까요?" onYes={onAgain} />}<button className="ar-btn low" onClick={onBook}>전적</button></>}
      main={<button className="ar-btn main" onClick={onResume}>계속하기</button>}>
      <div className="ar-pane" role="tabpanel" key={tab}>{/* 갈래를 바꾸면 맨 위부터 보인다 */}
        {tab === 'now' && <Now a={a} />}
        {tab === 'set' && <Settings pc={pc} view={view} onGuide={onGuide} />}
        {tab === 'help' && <Help a={a} pc={pc} />}
      </div>
    </Panel>
  );
}
