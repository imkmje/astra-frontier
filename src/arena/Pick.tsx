/** 첫 화면: 영웅을 고르고 판을 시작한다. 설정·업데이트 기록·전적·판 고르기 창도 여기서 연다 */
import type { ArenaLog } from '../engine/types';
import { Badge, HeroTasks, MasteryBar } from './Honors';
import { Show } from './motion';
import { LogMark, Records } from './Records';
import { masteryOf, type Mastery } from './mastery';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { canUse3D } from '../store/gfx';
import { SkillIcon } from '../ui/SkillIcon';
import { CLASSES, CLASS_KEYS } from './classes';
import { prefetchBattle } from '../render3d/prefetch';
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
import { Roads } from './Roads';
import { GATES } from './gate';
import { ORIGINAL_MARK, originalOf } from './originals';
import { LEVELS, type Level } from './rules';
import { GRADE_NOTE } from './GradeBits';
import { growWords } from './gradeinfo';
import { RULES, type RuleKey } from './modes';
import { ANY, Setup, WAYS, type MapPick, type Way } from './Setup';
import { arenaTally } from '../store/arenaRecords';
import { FACE_X } from './faces';
import { Sure } from './DrillPanel';
import { readArenaLogs, syncArena } from './record';
import { dropRun, findRun } from './resume';
import { Unfinished } from './ResumeCard';
import { bust, face } from './pics';
import { quitRun } from './gatekeep';
import { daySeed, loadRun, plansOf, today } from './gates';
import { goalOf } from './words';
import { fetchField, FIELD_FILES, OLD_MODELS } from './fetchfield';
import { Panel } from './Panel';
import { Settings } from './Settings';

const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;

const VIEWS: Array<[RosterView, string]> = [['all', '전체'], ['recent', '최근'], ['fav', '즐겨찾기']];

export function Pick({ way, setWay, onGate, hero, setHero, level, setLevel, map, any, setMap, rule, setRule, onStart, onBack }: { way: Way; setWay: (w: Way) => void; /** 하던 관문 돌파를 잇는다 */ onGate: () => boolean; /** 하던 판을 연다. 되살리지 못했으면 false */ onBack: () => boolean; /** 이번에 할 전장. any 면 무작위로 뽑아 둔 것이라 화면에 알리지 않는다 */ map: MapId; any: boolean; setMap: (m: MapPick) => void; rule: RuleKey; setRule: (r: RuleKey) => void; hero: HeroKey; setHero: (k: HeroKey) => void; level: Level; setLevel: (l: Level) => void; onStart: (mode: 'real' | 'drill') => void }) {
  // 글쇠 안내 줄은 화면을 열 때 한 번만 정한다: 도중에 생기면 화면이 밀려 첫 누름이 빗나간다
  const h = HEROES[hero], live = usePc(), [pc] = useState(live);
  // 고르는 동안 전투에 쓸 파일을 미리 받아 둔다 (그림이 먼저 뜨도록 잠깐 기다린다)
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField(true).catch(() => { /* 전투에 들어갈 때 다시 받는다 */ }); }, 400); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => prefetchBattle(MAPS[map].mission, FIELD_FILES, OLD_MODELS), 1200); return () => clearTimeout(t); }, [map]);
  // 고른 영웅이 잠깐 그대로면 그 몸을 미리 짓는다. 화면 뒤의 일꾼이 하므로 목록을 넘겨도 버벅이지 않는다
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField().then((m) => m.prepare(HEROES[hero].unitId)).catch(() => { /* 전투에 들어갈 때 짓는다 */ }); }, 900); return () => clearTimeout(t); }, [hero]);
  const [logs, setLogs] = useState(readArenaLogs);
  const [view, setView] = useState<RosterView>('all'), [favs, setFavs] = useState(() => readFavs(HERO_KEYS));
  const recent = recentHeroes(logs, HERO_KEYS), shown = shownHeroes(view, HERO_KEYS, recent, favs);
  // 병과마다 한 줄. 칸이 44px 보다 좁아지거나 열둘을 넘으면 그 병과만 두 줄로 접힌다 (pick.css)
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
  const [snd, setSnd] = useState(false);
  useEffect(() => { sfx.startMenuMusic(); return () => sfx.stopMenuMusic(); }, []);
  // 다른 기기에서 한 판도 보이게 들어올 때, 다른 기기나 앱에서 돌아올 때, 인터넷이 다시 이어질 때 맞춘다
  useEffect(() => {
    let on = true, last = 0;
    const go = () => { if (document.hidden || Date.now() - last < 15000) return; last = Date.now(); void syncArena().then((r) => { if (on && r === 'ok') setLogs(readArenaLogs()); }); };
    go(); document.addEventListener('visibilitychange', go); window.addEventListener('online', go);
    return () => { on = false; document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); };
  }, []);
  const tally = arenaTally(logs), all = tally.get('')!, one = tally.get(hero), [fresh, setFresh] = useState(() => freshNews(ARENA_VERSION, all.n > 0));
  return (
    <main className="ar-pick">
      <header className="ar-head">
        <h1>포르타 아스트라: 아레나</h1>
        <button className="ar-tool" onClick={() => { sfx.ui('open'); setList(true); }}><LogMark size={20} /><b>전적</b>{all.n > 0 && <small>{all.n}판 {all.w}승</small>}</button>
        <button className="ar-tool" aria-label={fresh ? '업데이트 기록, 새 판이 나왔습니다' : undefined} onClick={() => { sfx.ui('open'); setNews(true); setFresh(false); sawNews(ARENA_VERSION); }}><b>업데이트 기록</b><small>{ARENA_VERSION}</small>{fresh && <i className="ar-dot" aria-hidden />}</button>
        <button className="ar-tool" onClick={() => { sfx.ui('open'); setSnd(true); }}><b>설정</b></button>
        {!all.n && <p>3대3으로 겨룹니다. {gated ? '짧은 관문 다섯을 이어서 깹니다. 관문을 깰 때마다 축복을 하나 고르고, 두 번 지면 끝납니다.' : any && !RULES[rule].kills ? '포탑을 부수며 나아가 적의 본진 나이트폴을 무너뜨리면 이깁니다.' : goalOf(map, rule)}</p>}
      </header>
      <div className="ar-pick-body">
        <section className="ar-roster" aria-label="영웅 목록">
          <div className="ar-sift">
            <div role="group" aria-label="골라 보기">{VIEWS.map(([v, word]) => (
              <button key={v} aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => { sfx.ui('select'); setView(v); }}>{v === 'recent' && <i className="ar-dot" aria-hidden />}{v === 'fav' && <span className="ar-fav-mark" aria-hidden>★</span>}{word}{v !== 'all' && <small>{(v === 'recent' ? recent : favs).length}</small>}</button>
            ))}</div>
            <button className="ar-lucky" aria-label="아무 영웅이나 고르기" onClick={lucky}>아무나</button>
          </div>
          <div className="ar-cards" ref={roll} role="radiogroup" aria-label="영웅 고르기">
            {rows.map(([c, keys]) => (
              <div key={c} className="ar-kind" role="group" aria-label={CLASSES[c].name}>
                <h3><Mark k={c} size={18} /><b style={{ color: CLASSES[c].color }}>{CLASSES[c].name}</b><small>{CLASSES[c].note}</small></h3>
                <div className="ar-tiles">
                  {keys.map((k) => { const m = masteryOf(logs, k), late = recent.includes(k), fav = favs.includes(k); return (
                    <button key={k} role="radio" aria-checked={k === hero} aria-label={`${HEROES[k].name}${m.points > 0 ? `, 숙련도 ${m.step}단계` : ''}${late ? ', 최근에 함' : ''}${fav ? ', 즐겨찾기' : ''}`} className={`ar-card${k === hero ? ' on' : ''}`} style={vars({ '--hero': HEROES[k].color })} onClick={() => { sfx.ui('select'); setHero(k); }}>
                      <span className="ar-face"><img src={face(k)} alt="" draggable={false} />{m.points > 0 && <Badge m={m} />}{fav && <span className="ar-fav-mark" aria-hidden>★</span>}{late && <i className="ar-dot" aria-hidden />}</span>
                      <b>{HEROES[k].name}</b>
                    </button>
                  ); })}
                </div>
              </div>
            ))}
            {!rows.length && <div className="ar-none"><p>{view === 'recent' ? '아직 끝까지 치른 판이 없습니다. 한 판을 마치면 그때 쓴 영웅이 여기에 모입니다.' : '즐겨찾기한 영웅이 없습니다. 오른쪽 영웅 이름 곁의 별을 누르면 여기에 모입니다.'}</p><button className="ar-lucky" onClick={() => { sfx.ui('select'); setView('all'); }}>전체 보기</button></div>}
          </div>
        </section>
        <section className="ar-info" style={vars({ '--hero': h.color })}>
          <Podium hero={hero} own={one} mastery={masteryOf(logs, hero)} logs={logs} fav={favs.includes(hero)} onFav={() => { sfx.ui('select'); const next = toggleFav(favs, hero); setFavs(next); writeFavs(next); }} />
          <p className="ar-intro" key={`intro-${hero}`}>{passiveOf(h).intro}</p>
          <Kit key={hero} h={h} />
          <div className="ar-lv"><div role="radiogroup" aria-label="난이도">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} role="radio" aria-checked={l === level} onClick={() => { sfx.ui('select'); setLevel(l); }}>{LEVELS[l].name}</button>)}</div><small>{LEVELS[level].note}</small></div>
          {way === 'one' ? <div className="ar-fields" role="radiogroup" aria-label="전장">{MAP_IDS.map((m) => <button key={m} role="radio" aria-checked={!any && m === map} aria-label={MAPS[m].mission.name} onClick={() => { sfx.ui('select'); setMap(m); }}><Roads m={MAPS[m]} /></button>)}<button role="radio" aria-checked={any} aria-label={ANY.name} className="any" onClick={() => { sfx.ui('select'); setMap('any'); }}>?</button></div>
            : way === 'today' ? <ol className="ar-five" aria-label="오늘의 관문 다섯">{plansOf(daySeed(today())).map((p, i) => <li key={i}>{GATES[p.kind].name}</li>)}</ol> : <p className="ar-five none">시작할 때마다 관문을 새로 뽑습니다</p>}
          <div className="ar-what"><p><b>{gated ? '관문 다섯' : any ? ANY.name : MAPS[map].mission.name}</b><small>{gated ? (way === 'today' ? '하루 동안 같은 관문이 나옵니다' : '관문을 깰 때마다 축복을 하나 고릅니다') : any ? '판마다 다섯 가운데 하나를 뽑습니다' : MAPS[map].mission.briefing}</small></p>
            <button className="ar-rules" onClick={() => { sfx.ui('open'); setSetup(true); }}><b>{gated ? WAYS[way].name : `${WAYS.one.name}, ${RULES[rule].name}`}</b><small>방식과 규칙 바꾸기</small></button></div>
          {(run || climb) && <Unfinished run={run} climb={climb} back={go.back} onPick={setWant} onDropRun={forget} onDropClimb={quit} />}
          <div className="ar-go"><button className="ar-train" onClick={() => onStart('drill')}>연습 판</button>{go.back ? <>{begin('ar-train', go.label)}<button className="ar-start" onClick={() => resume(go.back!)}>{go.back === 'gate' ? '관문 이어하기' : '하던 판 이어하기'}</button></> : begin('ar-start', go.label)}</div>
        </section>
      </div>
      {pc && <footer>오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다. 스킬은 Q, W, E, 궁극기는 R, 귀환은 B, 상점은 P입니다.</footer>}
      <Show>{list && <Records onClose={() => { setList(false); setLogs(readArenaLogs()); }} />}</Show>
      <Show>{snd && <Panel title="설정" width={820} onClose={() => setSnd(false)}><Settings pc={live} onSync={() => setLogs(readArenaLogs())} /></Panel>}</Show>
      <Show>{setup && <Setup way={way} setWay={setWay} rule={rule} setRule={setRule} start={begin('ar-btn main', '이대로 시작')} onClose={() => setSetup(false)} />}</Show>
      <Show>{news && <News onClose={() => setNews(false)} />}</Show>
    </main>
  );
}

/** 고른 영웅의 가로 초상. 얼굴이 칸 안에서도 그림에서와 같은 자리에 오게 맞춘다. 이름과 즐겨찾기, 내 기록과 숙련도, 영웅 과제가 함께 선다 */
function Podium({ hero, mastery, own, logs, fav, onFav }: { mastery: Mastery; own?: { n: number; w: number }; hero: HeroKey; logs: ArenaLog[]; fav: boolean; onFav: () => void }) {
  const h = HEROES[hero], [up, setUp] = useState<HeroKey | null>(null), [tall, setTall] = useState<HeroKey | null>(null); // tall: 가로 초상이 아직 없어 세로 초상을 오른쪽에 세운 영웅
  return (
    <div className="ar-podium" style={vars({ '--x': `${100 * FACE_X[hero]}%` })}>
      <div className="ar-art"><img key={hero} className={`${up === hero ? 'up' : ''}${tall === hero ? ' tall' : ''}`} src={`./portraits/wide/${hero}.webp`} alt={`${h.name} 초상화`} draggable={false} {...{ fetchpriority: 'high' }} onLoad={() => { setUp(hero); new Image().src = bust(hero); /* 불러오기 화면의 큰 그림 */ }} onError={(e) => { const i = e.currentTarget; if (!i.src.includes('/wide/')) return; setTall(hero); i.src = bust(hero); }} /></div>
      <div className="ar-title" key={hero}><h2>{h.name}</h2><button className="ar-fav" aria-pressed={fav} aria-label={fav ? `${h.name} 즐겨찾기에서 빼기` : `${h.name} 즐겨찾기에 넣기`} onClick={onFav}>{fav ? '★' : '☆'}</button><p>{CLASSES[h.cls].name}, {h.role}{originalOf(hero) && <em className="ar-orig">{ORIGINAL_MARK}</em>}</p></div>
      <div className="ar-mine">{mastery.points > 0 ? <MasteryBar m={mastery} /> : <span className="ar-fresh">아직 해 보지 않은 영웅입니다</span>}{own && <p className="rc-own">이 영웅으로 {own.n}판 {own.w}승</p>}<HeroTasks logs={logs} hero={hero} /></div>
    </div>
  );
}

/** 고른 영웅의 힘 여섯: 고유 패시브, 스킬 셋, 궁극기, 병과의 힘. 그림을 누르면 그 설명이 아래에 뜬다 */
function Kit({ h }: { h: (typeof HEROES)[HeroKey] }) {
  const [at, setAt] = useState(0), [note, setNote] = useState(false), p = passiveOf(h), c = CLASSES[h.cls];
  const tabs: Array<{ id: string; label: string; icon: ReactNode; name: string; meta: string; desc: string; grow?: string }> = [
    { id: 'pas', label: '패시브', icon: <PassiveIcon k={h.key} size={ICON} />, name: p.name, meta: '고유 패시브', desc: p.text },
    ...h.skills.map((s, i) => ({ id: s.id, label: i === 3 ? '궁극기' : `스킬 ${i + 1}`, icon: <SkillIcon id={s.icon} size={ICON} />, name: s.name, meta: `${i === 3 ? '궁극기, ' : ''}레벨 ${UNLOCK[i]}부터, ${AIM_WORD[s.aim]}, 대기 ${s.cd}초`, desc: s.desc, grow: growWords(h, i) })),
    { id: 'cls', label: '병과', icon: <Mark k={h.cls} size={30} />, name: c.trait, meta: `${c.name}의 고유한 힘. ${c.note}`, desc: c.desc },
  ];
  const t = tabs[at];
  return (
    <div className="ar-powers">
      <div className="ar-chips" role="tablist" aria-label={`${h.name}의 힘`}>{tabs.map((x, i) => <button key={x.id} role="tab" aria-selected={i === at} aria-label={`${x.label}, ${x.name}`} className={`${i === at ? 'on' : ''}${x.id === 'cls' ? ' cls' : ''}`} onClick={() => { if (i !== at) sfx.ui('select'); setAt(i); }}><span>{x.icon}</span><small>{x.label}</small></button>)}</div>
      <div className="ar-say" role="tabpanel" key={t.id}>
        <h3>{t.name}</h3><small>{t.meta}</small>
        <p>{t.desc}</p>
        {t.grow !== undefined && <button className="ar-grow" aria-expanded={note} onClick={() => { sfx.ui('select'); setNote(!note); }}><small>강화하면 느는 것: {t.grow}</small><u>{note ? '접기' : '강화 설명'}</u></button>}
        {t.grow !== undefined && note && <p className="ar-grade-note" ref={(e) => e?.scrollIntoView({ block: 'nearest' })}>{GRADE_NOTE}</p>}
      </div>
    </div>
  );
}
