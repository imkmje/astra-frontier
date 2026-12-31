/** 첫 화면: 영웅을 고르고 판을 시작한다. 설정·업데이트 기록·전적·판 고르기 창도 여기서 연다 */
import { glue } from './glue';
import type { ArenaLog } from '../engine/types';
import { HeroTasks } from './Honors';
import { Show } from './motion';
import { Records } from './Records';
import { masteryOf, type Mastery } from './mastery';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { josa } from '../engine/josa';
import { canUse3D } from '../store/gfx';
import { SkillIcon } from '../ui/SkillIcon';
import { CLASSES, CLASS_KEYS } from './classes';
import { prefetchBattle } from '../render3d/prefetch';
import { FIRSTS, FIRST_KEYS, isNew } from './firsts';
import { HEROES, HERO_KEYS, UNLOCK, type HeroKey } from './heroes';
import { AIM_WORD, Mark } from './HeroCard';
import { passiveOf } from './passive';
import { PassiveIcon } from './PassiveBits';
import { readFavs, recentHeroes, shownHeroes, toggleFav, writeFavs, type RosterView } from './roster';
import { MAPS, MAP_IDS, type MapId } from './map';
import { usePc } from './pc';
import { ARENA_VERSION } from './version';
import { News } from './News';
import { freshNews, goPlan, lastKind, noteKind, sawNews, type Kind } from './picker';
import { GATES } from './gate';
import { ORIGINAL_MARK, originalOf } from './originals';
import { LEVELS, levelNote, type Level } from './rules';
import { gradeNote } from './GradeBits';
import { growWords } from './gradeinfo';
import { RULES, type RuleKey } from './modes';
import { ANY, Mix, Setup, WAYS, todayWord, type MapPick, type Way } from './Setup';
import { arenaTally } from '../store/arenaRecords';
import { FACE_X } from './faces';
import { Sure } from './DrillPanel';
import { readArenaLogs, syncArena } from './record';
import { dropRun, findRun } from './resume';
import { Unfinished } from './ResumeCard';
import { bust, face, sceneWide } from './pics';
import { quitRun } from './gatekeep';
import { useToday } from './day';
import { bestOf, daySeed, loadRun, plansOf } from './gates';
import { goalOf } from './words';
import { fetchField, FIELD_FILES, OLD_MODELS } from './fetchfield';
import { Panel } from './Panel';
import { Settings } from './Settings';

const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;
/** 전장의 길을 말로 */
const ROADS = ['', '길 하나', '두 갈래 길', '세 갈래 길'], roadOf = (m: MapId): string => (MAPS[m].skyway ? '두 갈래 길과 별다리' : MAPS[m].mirrors ? '큰길과 뒷골목' : ROADS[MAPS[m].roads.length]);

/** 이 숙련 단계(명장)부터, 또는 과제를 모두 이루면 목록에서 이름이 금빛이다 */
const FINE = 7;

/** 「처음에 좋은 영웅」은 아직 몇 판 해 보지 않은 사람에게만 맨 앞에 선다 */
const EASY: [RosterView, string] = ['easy', '처음에 좋은 영웅'];
const VIEWS: Array<[RosterView, string]> = [['all', '전체'], ['recent', '최근'], ['fav', '즐겨찾기']];

export function Pick({ way, setWay, onGate, hero, setHero, level, setLevel, map, any, setMap, rule, setRule, onStart, onBack }: { way: Way; setWay: (w: Way) => void; /** 하던 관문 돌파를 잇는다 */ onGate: () => boolean; /** 하던 판을 연다. 되살리지 못했으면 false */ onBack: () => boolean; /** 이번에 할 전장. any 면 무작위로 뽑아 둔 것이라 화면에 알리지 않는다 */ map: MapId; any: boolean; setMap: (m: MapPick) => void; rule: RuleKey; setRule: (r: RuleKey) => void; hero: HeroKey; setHero: (k: HeroKey) => void; level: Level; setLevel: (l: Level) => void; onStart: (mode: 'real' | 'drill') => void }) {
  // 글쇠 안내 줄은 화면을 열 때 한 번만 정한다: 도중에 생기면 화면이 밀려 첫 누름이 빗나간다
  const h = HEROES[hero], live = usePc(), [pc] = useState(live), day = useToday();
  // 고르는 동안 전투에 쓸 파일을 미리 받아 둔다 (그림이 먼저 뜨도록 잠깐 기다린다)
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField(true).catch(() => { /* 전투에 들어갈 때 다시 받는다 */ }); }, 400); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => prefetchBattle(MAPS[map].mission, FIELD_FILES, OLD_MODELS), 1200); return () => clearTimeout(t); }, [map]);
  // 고른 영웅이 잠깐 그대로면 그 몸을 미리 짓는다. 화면 뒤의 일꾼이 하므로 목록을 넘겨도 버벅이지 않는다
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField().then((m) => m.prepare(HEROES[hero].unitId)).catch(() => { /* 전투에 들어갈 때 짓는다 */ }); }, 900); return () => clearTimeout(t); }, [hero]);
  const [logs, setLogs] = useState(readArenaLogs);
  const fresher = isNew(arenaTally(logs).get('')!.n), [tab, setView] = useState<RosterView>(() => (fresher && !logs.length && FIRST_KEYS.includes(hero) ? 'easy' : 'all')), view = tab === 'easy' && !fresher ? 'all' : tab, [favs, setFavs] = useState(() => readFavs(HERO_KEYS));
  const recent = recentHeroes(logs, HERO_KEYS), shown = view === 'easy' ? FIRST_KEYS : shownHeroes(view, HERO_KEYS, recent, favs);
  // 병과마다 한 줄. 칸 수는 식구가 가장 많은 병과에 맞추고, 칸이 44px 보다 좁아지면 그 병과만 두 줄로 접힌다 (pick.css)
  const rows = CLASS_KEYS.map((c) => [c, shown.filter((k) => HEROES[k].cls === c)] as const).filter(([, keys]) => keys.length);
  /** 보이는 영웅 가운데 아무나 (지금 고른 영웅은 빼고) */
  const lucky = () => { const pool = (shown.length ? shown : HERO_KEYS).filter((k) => k !== hero); if (!pool.length) return; sfx.ui('select'); setHero(pool[Math.floor(Math.random() * pool.length)]); };
  // 고른 영웅이 가려져 있으면 보이는 자리로 목록을 민다 (화면이 낮아 목록이 넘칠 때)
  const roll = useRef<HTMLDivElement>(null);
  useEffect(() => { const l = roll.current, c = l?.querySelector<HTMLElement>('.ar-card.on'); if (!l || !c) return; const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); if (b.top < a.top || b.bottom > a.bottom) l.scrollTop += b.top - a.top - (a.height - b.height) / 2; }, [hero, view]);
  const [list, setList] = useState(false);
  const [run, setRun] = useState(findRun), forget = () => { dropRun(); setRun(null); };
  const [climb, setClimb] = useState(loadRun), gated = way !== 'one', quit = () => { quitRun(); dropRun('.gate'); setClimb(null); setLogs(readArenaLogs()); };
  useEffect(() => { if (climb && (climb.stage === 'over' || climb.stage === 'clear')) quit(); }, []); // 결과를 다 보기 전에 닫은 도전
  const [want, setWant] = useState<Kind | null>(null), old = !!run?.old;
  const go = goPlan({ way, hero, name: h.name, run: run && !old ? run.head.hero : null, climb: climb?.hero ?? null, last: lastKind(), want });
  const start = () => { noteKind(gated ? 'gate' : 'one'); if (!gated) forget(); onStart('real'); };
  /** 하던 것을 잇는다. 되살리지 못하면 그 안내를 거둔다 */
  const resume = (k: Kind) => { noteKind(k); if (k === 'gate' ? onGate() : onBack()) sfx.ui('confirm'); else if (k === 'gate') setClimb(null); else setRun(null); };
  const begin = (cls: string, label: string) => (go.ask ? <Sure key="ask" className={cls} label={label} ask={go.ask} onYes={start} /> : <button className={cls} onClick={start}>{label}</button>);
  const [news, setNews] = useState(false);
  const [setup, setSetup] = useState(false);
  const [snd, setSnd] = useState(false), [know, setKnow] = useState(false);
  useEffect(() => { sfx.startMenuMusic(); return () => sfx.stopMenuMusic(); }, []);
  // 다른 기기에서 한 판도 보이게 들어올 때, 다른 기기나 앱에서 돌아올 때, 인터넷이 다시 이어질 때 맞춘다
  useEffect(() => {
    let on = true, last = 0;
    const go = () => { if (document.hidden || Date.now() - last < 15000) return; last = Date.now(); void syncArena().then((r) => { if (on && r === 'ok') setLogs(readArenaLogs()); }); };
    go(); document.addEventListener('visibilitychange', go); window.addEventListener('online', go);
    return () => { on = false; document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); };
  }, []);
  const tally = arenaTally(logs), all = tally.get('')!, one = tally.get(hero), [fresh, setFresh] = useState(() => freshNews(ARENA_VERSION, all.n > 0));
  const done = way === 'today' ? todayWord(bestOf(logs, day)) : '';
  const wide = Math.max(12, ...rows.map(([, keys]) => keys.length));
  const mine = <Mine hero={hero} own={one} mastery={masteryOf(logs, hero)} logs={logs} fav={favs.includes(hero)} onFav={() => { sfx.ui('select'); const next = toggleFav(favs, hero); setFavs(next); writeFavs(next); }} />;
  const intro = all.n ? <p className="ar-intro">{passiveOf(h).intro}</p> : <p className="ar-intro">3대3으로 겨룹니다. {gated ? '짧은 관문 다섯을 이어서 깹니다. 관문마다 축복을 하나 고르고, 두 번 지면 끝납니다.' : any && !RULES[rule].kills ? '포탑을 부수며 나아가 적의 본진 나이트폴을 무너뜨리면 이깁니다.' : goalOf(map, rule)}</p>;
  return (
    <main className="ar-pick" style={vars({ '--n': String(wide) })}>
      <Art hero={hero} />
      <header className="pk-head">
        <h1>포르타 아스트라: 아레나</h1>
        <button className="ar-btn low" onClick={() => { sfx.ui('open'); setList(true); }}>전적</button>
        <button className="ar-btn low" onClick={() => { sfx.ui('open'); setNews(true); setFresh(false); sawNews(ARENA_VERSION); }}>{fresh ? <b className="pk-new">새 업데이트</b> : '업데이트 기록'}</button>
        <button className="ar-btn low" onClick={() => { sfx.ui('open'); setSnd(true); }}>설정</button>
      </header>
      <section className="ar-info">
        <Podium h={h}>{mine}<button className="ar-btn low pk-deep" onClick={() => { sfx.ui('open'); setKnow(true); }}>스킬과 기록</button></Podium>
        {intro}
        <Kit key={hero} h={h} />
      </section>
      <section className="ar-roster" aria-label="영웅 목록">
        <div className="ar-sift">
          <div role="group" aria-label="골라 보기">{(fresher ? [EASY, ...VIEWS] : VIEWS).map(([v, word]) => <button key={v} className="one" aria-pressed={view === v} onClick={() => { sfx.ui('select'); setView(v); }}>{word}</button>)}</div>
          <button className="ar-btn low" aria-label="아무 영웅이나 고르기" onClick={lucky}>아무나</button>
        </div>
        <div className="ar-cards" ref={roll} role="radiogroup" aria-label="영웅 고르기">
          {rows.map(([c, keys]) => (
            <div key={c} className="ar-kind" role="group" aria-label={CLASSES[c].name}>
              <h3><Mark k={c} size={18} />{CLASSES[c].name}</h3>
              <div className={view === 'easy' ? 'ar-tiles easy' : 'ar-tiles'}>
                {keys.map((k) => { const m = masteryOf(logs, k), late = recent.includes(k), fav = favs.includes(k); return (
                  <button key={k} role="radio" aria-checked={k === hero} aria-label={`${HEROES[k].name}${m.points > 0 ? `, 숙련도 ${m.step}단계${m.crown ? ', 과제를 모두 이룸' : ''}` : ''}${late ? ', 최근에 함' : ''}${fav ? ', 즐겨찾기' : ''}`} className={`one ar-card${k === hero ? ' on' : ''}${m.step >= FINE || m.crown ? ' fine' : ''}`} onClick={() => { sfx.ui('select'); setHero(k); }}>
                    <img src={face(k)} alt="" draggable={false} /><b className={HEROES[k].name.length > 5 ? 'long' : undefined}><span>{HEROES[k].name}</span></b>{view === 'easy' && <small>{FIRSTS[c].why}</small>}
                  </button>
                ); })}
              </div>
            </div>
          ))}
          {!rows.length && <div className="ar-none"><p>{view === 'recent' ? '아직 끝까지 치른 판이 없습니다. 한 판을 마치면 그때 쓴 영웅이 여기에 모입니다.' : <>즐겨찾기한 영웅이 없습니다. <span className="pk-large">영웅 이름 아래의 「즐겨찾기에 넣기」를</span><span className="pk-small">「스킬과 기록」의 「즐겨찾기에 넣기」를</span> 누르면 여기에 모입니다.</>}</p><button className="ar-btn" onClick={() => { sfx.ui('select'); setView('all'); }}>전체 보기</button></div>}
        </div>
      </section>
      <section className="pk-set" aria-label="이번 판">
        {way === 'one' ? <Fields at={any ? 'any' : map} set={setMap} rule={RULES[rule].name} />
          : <div className="ar-fields gate">{way === 'today' ? <Mix maps={plansOf(daySeed(day)).map((p) => p.map)} /> : <img src={sceneWide('stellar')} alt="" draggable={false} />}<b>{WAYS[way].name}</b><small>{way === 'today' ? plansOf(daySeed(day)).map((p) => GATES[p.kind].name).join(', ') : '시작할 때마다 관문 다섯을 새로 뽑습니다'}{done && <em>{done}</em>}</small></div>}
        <div className="ar-lv" role="radiogroup" aria-label="난이도">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} className="one" role="radio" aria-checked={l === level} onClick={() => { sfx.ui('select'); setLevel(l); }}>{LEVELS[l].name}</button>)}</div>
        <small className="pk-lvnote">{levelNote(level, way !== 'one')}</small>
        {(run || climb) && <Unfinished run={run} climb={climb} back={go.back} onPick={setWant} onDropRun={forget} onDropClimb={quit} />}
        <div className="ar-go">{go.back ? <button className="ar-btn main ar-start" onClick={() => resume(go.back!)}>{go.back === 'gate' ? '관문 이어하기' : '하던 판 이어하기'}</button> : begin('ar-btn main ar-start', go.label)}</div>
        <div className="pk-more"><button className="ar-btn low ar-rules" onClick={() => { sfx.ui('open'); setSetup(true); }}>방식과 규칙</button><button className="ar-btn low" onClick={() => onStart('drill')}>연습 판</button>{go.back && begin('ar-btn low', go.label)}</div>
      </section>
      {pc && <footer>오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다. 스킬은 Q, W, E, 궁극기는 R, 귀환은 B, 상점은 P입니다.</footer>}
      <Show>{list && <Records onClose={() => { setList(false); setLogs(readArenaLogs()); }} />}</Show>
      <Show>{snd && <Panel title="설정" width={820} onClose={() => setSnd(false)}><Settings pc={live} onSync={() => setLogs(readArenaLogs())} /></Panel>}</Show>
      {/* 작은 가로 화면에서는 고른 영웅의 스킬과 기록이 이 창에 있다 (phoneout.css) */}
      <Show>{know && <Panel title={h.name} note={`${CLASSES[h.cls].name}, ${h.role}`} width={760} className="pk-know" onClose={() => setKnow(false)}><div className="ar-info">{mine}{intro}<Kit h={h} /></div></Panel>}</Show>
      <Show>{setup && <Setup way={way} setWay={setWay} rule={rule} setRule={setRule} map={any ? 'any' : map} start={begin('ar-btn main', '이대로 시작')} onClose={() => setSetup(false)} />}</Show>
      <Show>{news && <News onClose={() => setNews(false)} />}</Show>
    </main>
  );
}

/** 전장: 고른 풍경은 크게, 나머지는 그 아래에 작게. 작은 것을 누르면 큰 것과 자리를 맞바꾼다 (나머지는 움직이지 않는다) */
const FIELDS: MapPick[] = [...MAP_IDS, 'any'];
function Fields({ at, set, rule }: { at: MapPick; set: (m: MapPick) => void; rule: string }) {
  const [rest, setRest] = useState(() => FIELDS.filter((m) => m !== at)), out = FIELDS.find((m) => m !== at && !rest.includes(m)), row = out ? rest.map((m) => (m === at ? out : m)) : rest;
  const name = (m: MapPick) => (m === 'any' ? ANY.name : MAPS[m].mission.name);
  return (
    <div className="ar-fields" role="radiogroup" aria-label="전장">
      {[at, ...row].map((m) => { const on = m === at; return (
        <button key={m} className={`one${on ? ' big' : ''}`} role="radio" aria-checked={on} aria-label={name(m)} onClick={(e) => { if (on) return; sfx.ui('select'); e.currentTarget.parentElement!.scrollLeft = 0; /* 옆으로 밀리는 작은 화면에서 고른 것이 보이게 */ setRest(row.map((x) => (x === m ? at : x))); set(m); }}>
          {m === 'any' ? <Mix /> : <img src={sceneWide(m)} alt="" draggable={false} />}<b>{on ? name(m) : m === 'any' ? '무작위' : name(m).split(' ')[0]}</b>{on && <small>{rule}, {m === 'any' ? '판마다 새로 뽑음' : roadOf(m)}</small>}
        </button>); })}
    </div>
  );
}

/** 고른 영웅의 그림. wide: 가로 그림, tall: 가로 그림이 없어 오른쪽에 세우는 세로 초상, soon: 아직 오는 중이라 목록의 작은 얼굴을 흐리게 키운 것 */
type Shown = { k: HeroKey; how: 'wide' | 'tall' | 'soon' };
const got = new Map<HeroKey, 'wide' | 'tall'>(); // 한 번 받은 그림은 다시 기다리지 않는다
const fetchArt = (k: HeroKey, done: (how: 'wide' | 'tall') => void): void => {
  const know = got.get(k); if (know) { done(know); return; }
  const ask = (src: string, how: 'wide' | 'tall', fail?: () => void) => { const i = new Image(); i.fetchPriority = 'high'; i.onload = () => { got.set(k, how); done(how); }; i.onerror = () => fail?.(); i.src = src; };
  ask(`./portraits/wide/${k}.webp`, 'wide', () => ask(bust(k), 'tall'));
};
const SOON = 180;

/** 화면 전체에 깔리는 고른 영웅의 가로 그림. 왼쪽에 글이 놓이므로 얼굴을 늘 화면 오른쪽(왼쪽 끝에서 72%쯤)에 세운다.
 *  새 그림이 다 오면 먼저 그림 위로 떠올린다. 늦으면 흐린 얼굴이라도 먼저 바꿔, 누른 것이 안 먹은 것처럼 보이지 않게 한다.
 *  화면의 그림에 달린 onLoad 를 기다리지 않는다: 물러나던 그림을 다시 고르면 이미 불러온 것이라 onLoad 가 오지 않아 먼저 영웅에 멈춰 있었다 (1.31.3) */
function Art({ hero }: { hero: HeroKey }) {
  const [list, setList] = useState<Shown[]>([]); // 아래에서 위로. 맨 위가 지금 그림
  useEffect(() => {
    let live = true; const put = (how: Shown['how']) => { if (live) setList((l) => { const top = l[l.length - 1]; return top?.k === hero && top.how === how ? l : [...l.filter((x) => x.k !== hero || x.how !== how).slice(-1), { k: hero, how }]; }); };
    const t = setTimeout(() => put('soon'), SOON); fetchArt(hero, (how) => { clearTimeout(t); put(how); if (live && how === 'wide') new Image().src = bust(hero); /* 불러오기 화면의 큰 그림 */ });
    return () => { live = false; clearTimeout(t); };
  }, [hero]);
  useEffect(() => { if (list.length < 2) return; const t = setTimeout(() => setList((l) => l.slice(-1)), 420); return () => clearTimeout(t); }, [list]);
  return (
    <div className="pk-art" aria-hidden>
      {list.map(({ k, how }) => <img key={`${k} ${how}`} className={how} style={vars({ '--x': String(FACE_X[k]) })} src={how === 'wide' ? `./portraits/wide/${k}.webp` : how === 'tall' ? bust(k) : face(k)} alt="" draggable={false} decoding="sync" />)}
    </div>
  );
}

/** 고른 영웅의 이름과 맡은 일. children: 그 아래에 둘 것 */
const Podium = ({ h, children }: { h: (typeof HEROES)[HeroKey]; children: ReactNode }) => (
  <div className="ar-podium">
    <h2>{h.name}</h2>
    <p className="pk-role"><Mark k={h.cls} size={18} />{CLASSES[h.cls].name}, {h.role}{originalOf(h.key) && `, ${ORIGINAL_MARK}`}</p>
    {children}
  </div>
);

/** 고른 영웅으로 쌓은 내 기록, 영웅 과제, 즐겨찾기 */
const Mine = ({ hero, mastery, own, logs, fav, onFav }: { mastery: Mastery; own?: { n: number; w: number }; hero: HeroKey; logs: ArenaLog[]; fav: boolean; onFav: () => void }) => (
  <div className="ar-mine">{own && <p>{own.n}판 {own.w}승</p>}{mastery.points > 0 && <p className={mastery.step >= FINE ? 'fine' : ''}>{mastery.tier.name} {mastery.step}단계</p>}<HeroTasks logs={logs} hero={hero} /><button className="ar-btn low" aria-pressed={fav} onClick={onFav}>{fav ? '즐겨찾기에서 빼기' : '즐겨찾기에 넣기'}</button></div>
);

/** 고른 영웅의 힘 여섯: 고유 패시브, 스킬 셋, 궁극기, 병과의 힘. 그림을 누르면 그 설명이 아래에 뜬다 */
function Kit({ h }: { h: (typeof HEROES)[HeroKey] }) {
  const [at, setAt] = useState(0), [note, setNote] = useState(false), p = passiveOf(h), c = CLASSES[h.cls];
  const tabs: Array<{ id: string; label: string; icon: ReactNode; name: string; meta: string; desc: string; grow?: string }> = [
    { id: 'pas', label: '패시브', icon: <PassiveIcon k={h.key} size={ICON} />, name: p.name, meta: '고유 패시브', desc: p.text },
    ...h.skills.map((s, i) => ({ id: s.id, label: i === 3 ? '궁극기' : `스킬 ${i + 1}`, icon: <SkillIcon id={s.icon} size={ICON} />, name: s.name, meta: `${i === 3 ? '궁극기, ' : ''}레벨 ${UNLOCK[i]}부터, ${AIM_WORD[s.aim]}, 대기 ${s.cd}초`, desc: s.desc, grow: growWords(h, i) })),
    { id: 'cls', label: '병과', icon: <Mark k={h.cls} size={30} />, name: c.trait, meta: `${c.name}의 고유한 힘`, desc: c.desc },
  ];
  const t = tabs[at];
  return (
    <div className="ar-powers">
      <div className="ar-chips" role="tablist" aria-label={`${h.name}의 힘`}>{tabs.map((x, i) => <button key={x.id} role="tab" aria-selected={i === at} aria-label={`${x.label}, ${x.name}`} className={`one${i === 4 ? ' ult' : ''}${x.id === 'cls' ? ' cls' : ''}`} onClick={() => { if (i !== at) sfx.ui('select'); setAt(i); }}>{x.icon}</button>)}</div>
      <div className="ar-say" role="tabpanel" key={t.id}>
        <h3>{t.name}<small>{t.meta}</small>{t.grow !== undefined && <button className="ar-btn low ar-grow" aria-pressed={note} onClick={() => { sfx.ui('select'); setNote(!note); }}>{note ? '설명 보기' : '강화하면'}</button>}</h3>
        {note && t.grow !== undefined ? <p>{t.grow && `강화하면 ${josa(t.grow, '이/가')} 늘어납니다. `}{gradeNote(at === 4)}</p> : <p>{glue(t.desc)}</p>}
      </div>
    </div>
  );
}
