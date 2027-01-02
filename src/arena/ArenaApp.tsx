import { Show } from './motion';
import { Records } from './Records';
import { BoardTap, ScoreBoard } from './ScoreBoard';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { paintedIcon } from '../ui/SkillIcon';
import { ITEMS } from './items';
import { canUse3D } from '../store/gfx';
import { FIRST, heroFor } from './firsts';
import { HERO_KEYS, type HeroKey } from './heroes';
import { HeroCard } from './HeroCard';
import { MAPS, MAP_IDS, drillMap, MAP_W, type MapId } from './map';
import { usePc, usePcPlay } from './pc';
import { isLevel, type ArenaState, type HeroSt, type Level } from './rules';
import { buyAuto, gradeAuto } from './GradeBits';
import { RULE_KEYS, type RuleKey } from './modes';
import { drawMap, type MapPick, type Way } from './Setup';
import { createArena } from './sim';
import type { ArenaView } from './view';
import { DrillPanel } from './DrillPanel';
import { Finale } from './Finale';
import { UltCut } from './UltCut';
import { useTwoHands } from './touch';
import { useAwake } from './awake';
import { Shop } from './Shop';
import { Guide, guideOn, setGuide } from './guide';
import { GuideCard } from './GuideCard';
import { readArenaLogs, syncArena } from './record';
import { Keeper, dropRun, openRun } from './resume';
import { quitRun } from './gatekeep';
import { daySeed, enter, loadRun, mineIs, newRun, planNow, reopen, saveRun, startOf, today, type GateRun } from './gates';
import { GateBar, GateEnd, GateRoom } from './GateRoom';
import { goalMet } from './words';
import { fetchField } from './fetchfield';
import { Pick } from './Pick';
import { Cover } from './Cover';
import { land } from './pics';
import { Stick, Pad, TopBar, Mini, Allies, Signals, Errand, Siege, Me, Low, Notes, Dead } from './Hud';
import { Turn, useTurned } from './Turn';
import { Menu } from './PauseMenu';
import { Result, type Next } from './Result';
import { offStart } from './offline';
import { syncLook } from './syncnote';
import { noteField, notePlace, noteStop, stopText } from './crash';
import { DiaryCopy } from './DiaryCopy';

const vars = (o: Record<string, string>) => o as CSSProperties;

const LEVEL_KEY = 'astra-arena.level';
const MAP_KEY = 'astra-arena.map';
const LAST_KEY = 'astra-arena.lastMap';
const isMap = (v: string | null): MapId | null => MAP_IDS.find((m) => m === v) ?? null;
const savedMap = (): MapPick => { try { const v = localStorage.getItem(MAP_KEY); return v === 'any' ? 'any' : isMap(v) ?? 'horizon'; } catch { return 'horizon'; } };
const lastMap = (): MapId | null => { try { return isMap(localStorage.getItem(LAST_KEY)); } catch { return null; } };
const RULE_KEY = 'astra-arena.rule';
const savedRule = (): RuleKey => { try { const v = localStorage.getItem(RULE_KEY); return RULE_KEYS.find((k) => k === v) ?? 'std'; } catch { return 'std'; } };
const HERO_KEY = 'astra-arena.hero';
const savedHero = (): HeroKey => { try { const v = localStorage.getItem(HERO_KEY); return HERO_KEYS.find((k) => k === v) ?? heroFor(readArenaLogs(), HERO_KEYS); } catch { return FIRST; } };
const WAY_KEY = 'astra-arena.way';
const savedWay = (): Way => { try { const v = localStorage.getItem(WAY_KEY); return v === 'gate' || v === 'today' ? v : 'one'; } catch { return 'one'; } };
const savedLevel = (): Level => { try { const v = localStorage.getItem(LEVEL_KEY); return isLevel(v) ? v : 'normal'; } catch { return 'normal'; } };

/** 지금 하는 판. run: 적어 두었다가 되살린 판 */
interface Game { hero: HeroKey; level: Level; map: MapId; rule: RuleKey; practice: boolean; /** 무작위로 뽑은 전장. 다시 하면 새로 뽑는다 */ any?: boolean; run?: { a: ArenaState; id: string }; /** 관문 돌파의 관문 */ gate?: GateRun }

/** 맨 바깥: 휴대폰을 세로로 들면 어느 화면에서나 돌려 달라는 안내가 덮는다 */
export const ArenaApp = () => <><Arena /><Turn /></>;

function Arena() {
  const [level, pickLevel] = useState<Level>(savedLevel);
  const setLevel = (v: Level) => { pickLevel(v); try { localStorage.setItem(LEVEL_KEY, v); } catch { /* 이번만 */ } };
  const [pickedMap, pickMap] = useState<MapPick>(savedMap);
  // 무작위면 다음 전장을 미리 뽑아 둔다. 전장 파일을 앞서 받아 두려는 것이고, 화면에는 이름을 알리지 않는다
  const [draw, setDraw] = useState<MapId>(() => drawMap(lastMap())), map = pickedMap === 'any' ? draw : pickedMap;
  /** 이 전장으로 시작한다: 적어 두고 다음 것을 뽑는다 */
  const spend = (m: MapId): MapId => { try { localStorage.setItem(LAST_KEY, m); } catch { /* 이번만 */ } setDraw(drawMap(m)); return m; };
  useEffect(() => { new Image().src = land(map); }, [map]); // 불러오기 화면의 풍경이 늦게 뜨지 않게
  const setMap = (v: MapPick) => { pickMap(v); try { localStorage.setItem(MAP_KEY, v); } catch { /* 이번만 */ } };
  const [rule, pickRule] = useState<RuleKey>(savedRule);
  const setRule = (v: RuleKey) => { pickRule(v); try { localStorage.setItem(RULE_KEY, v); } catch { /* 이번만 */ } };
  const [way, pickWay] = useState<Way>(savedWay);
  const setWay = (v: Way) => { pickWay(v); try { localStorage.setItem(WAY_KEY, v); } catch { /* 이번만 */ } };
  const [room, setRoom] = useState(false), [hot, setHot] = useState(false), [gone, setGone] = useState(false); // 관문 사이 화면 · 방금 싸움이 끝나 넘어왔나 · 싸우던 판이 남아 있지 않아 문 앞에 세웠나
  const [hero, pickHero] = useState<HeroKey>(savedHero);
  const setHero = (k: HeroKey) => { pickHero(k); try { localStorage.setItem(HERO_KEY, k); } catch { /* 이번만 */ } };
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<Game | null>(null);
  // 사파리는 터치 듣는 곳이 있어야 손가락으로 누른 단추에 눌림 모양(:active)을 보여 준다
  useEffect(() => { const f = () => {}; document.addEventListener('touchstart', f, { passive: true }); return () => document.removeEventListener('touchstart', f); }, []);
  // 오프라인으로 받아 둔 것이 있으면 새 판인지 보고, 인터넷이 돌아오면 밀린 전적을 맞춘다
  useEffect(() => { void offStart(); const f = () => { void offStart(); if (syncLook().fail) void syncArena(); }; window.addEventListener('online', f); return () => window.removeEventListener('online', f); }, []);
  // 하던 판은 적어 둔 영웅·전장·규칙으로 연다. 고르기 화면에서 골라 둔 것은 그대로 둔다
  const back = (): boolean => { const r = openRun(); if (!r) return false; const { hero, level, map, rule } = r.head; setHero(hero); setGame({ hero, level, map, rule, practice: false, run: { a: r.a, id: r.head.id } }); setRound((n) => n + 1); return true; };
  // 관문 돌파: 관문에 들어가고, 하던 관문을 잇고, 새 도전을 시작한다
  const fight = (r: GateRun, run?: Game['run']) => { const g = run ? r : enter(r); saveRun(g); setGame({ hero: g.hero, level: g.level, map: planNow(g).map, rule: 'gate', practice: false, gate: g, run }); setRoom(false); setRound((n) => n + 1); };
  const goOn = (): boolean => {
    const r = loadRun(); if (!r) return false; setHero(r.hero); const o = r.stage === 'play' ? openRun('.gate') : null; if (o && mineIs(r, o.a)) { fight(r, { a: o.a, id: o.head.id }); return true; }
    if (r.stage === 'play') saveRun(reopen(r)); setGone(r.stage === 'play'); setHot(false); setGame(null); setRoom(true); return true;
  };
  const climb = (h: HeroKey, l: Level, day?: string) => { quitRun(); dropRun('.gate'); saveRun(newRun(h, l, day ? daySeed(day) : Math.floor(Math.random() * 1e9), day)); setGone(false); setHot(false); setGame(null); setRoom(false); setTimeout(() => setRoom(true)); };
  const toRoom = useCallback(() => { setGone(false); setHot(true); setGame(null); setRoom(true); }, []), toPick = useCallback(() => setRoom(false), []);
  /** 한 판 더. next 로 영웅과 난이도를 바꿀 수 있고, 바꾼 것은 첫 화면에도 남는다. 관문은 도전 하나에 묶여 있어 바꾸지 않는다 */
  const again = (g: Game, next: Next = {}) => {
    const to = g.gate ? g : { ...g, ...next }; if (to.hero !== g.hero) setHero(to.hero); if (to.level !== g.level) setLevel(to.level);
    setGame({ ...to, run: undefined, map: g.practice || g.gate ? g.map : spend(g.any ? draw : g.map) }); setRound((n) => n + 1);
  };
  // 화면을 그리다 멈춰도 어디였는지 알 수 있게 그리기 전에 적는다 (crash.ts)
  notePlace(game ? { screen: '판', hero: game.hero, map: game.practice ? drillMap(game.map) : game.map, rule: game.rule, level: game.level, practice: game.practice, gate: game.gate?.n } : { screen: room ? '관문 사이' : '영웅 고르기', hero, map, rule, level });
  if (room && !game) return <GateRoom gone={gone} hot={hot} onFight={fight} onAgain={(r) => climb(r.hero, r.level, r.day)} onLeave={toPick} />;
  return game
    ? <Match key={round} {...game} onGate={toRoom} onAgain={(next) => again(game, next)} onBack={game.gate ? goOn : back} onLeave={() => setGame(null)} />
    : <Pick way={way} setWay={setWay} onGate={goOn} hero={hero} setHero={setHero} level={level} setLevel={setLevel} map={map} any={pickedMap === 'any'} setMap={setMap} rule={rule} setRule={setRule} onBack={back} onStart={(m) => { sfx.ui('confirm'); if (m === 'real' && way !== 'one') climb(hero, level, way === 'today' ? today() : undefined); else setGame({ hero, level, map: m === 'drill' ? map : spend(map), rule, practice: m === 'drill', any: m !== 'drill' && pickedMap === 'any' }); }} />;
}

/* ───────────── 한 판 ───────────── */

function Match({ hero, level, map, rule, practice, run, gate, onGate, onAgain, onBack, onLeave }: Game & { /** 관문이 끝났다 */ onGate: () => void; onAgain: (next?: Next) => void; /** 적어 둔 판을 다시 연다 */ onBack: () => boolean; onLeave: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null); useTwoHands(box);
  const [view, setView] = useState<ArenaView | null>(null);
  const [stage, setStage] = useState<'load' | 'ready' | 'play' | 'nogl' | 'fail'>('load'); // ready: 다 불러왔고, 판은 멈춘 채 「들어가기」를 기다린다
  const [menu, setMenu] = useState(false), [grip, letGo] = useReducer((n: number) => n + 1, 0); // grip: 쥐고 있던 손을 모두 놓은 횟수
  const keep = useRef<Keeper | null>(null), [from] = useState(run?.a.b.time);
  const [team, setTeam] = useState<Array<{ k: HeroKey; foe: boolean; me: boolean }>>([]);
  const [shop, setShop] = useState(false), [board, setBoard] = useState(false), [book, setBook] = useState(false), [card, setCard] = useState<HeroSt | null>(null);
  const [told, tell] = useState(''); // 「오류 내용 복사」를 누른 뒤의 안내
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [guide, setGuideNow] = useState<Guide | null>(() => (!practice && !gate && !(run && run.a.b.time > 120) && guideOn(readArenaLogs().length) ? new Guide() : null)), tick = useRef(guide); tick.current = guide;

  // 다 불러온 뒤 전장으로 들어간다. 판의 시계는 이때부터 흐른다. 기다리는 사이에 다른 앱에 다녀와 멈춤 창이 떠 있으면 멈춘 채로 연다
  const ready = useRef(false), held = useRef(false), turned = useTurned(); held.current = menu || turned;
  const enter = useCallback((v: ArenaView) => { if (!ready.current) return; ready.current = false; v.paused = held.current; setStage('play'); sfx.startMusic(); }, []);

  // 휴대폰을 세로로 돌리면 멈춘다. 도로 돌려도 멈춤 창에서 이어 간다. 불러오는 중이었으면 들어서는 순간 멈춘다
  useEffect(() => { if (!turned) return; letGo(); if (stage !== 'play' || !view || view.a.winner) return; view.paused = true; setMenu(true); setShop(false); setBoard(false); setCard(null); keep.current?.save(); }, [turned, stage, view]);

  useEffect(() => {
    if (!canUse3D()) { setStage('nogl'); return; }
    let live = true;
    const q = new URLSearchParams(location.search);
    const field = run?.a ?? createArena({ hero, seed: Math.floor(Math.random() * 1e9), auto: q.has('auto'), level, practice, map, rule, ...(gate ? { seed: startOf(gate).plan.seed, gate: startOf(gate), teams: { player: [gate.hero, ...gate.mates], enemy: planNow(gate).foes } } : {}) });
    noteField(field); field.heroes[0].auto = gradeAuto(); field.heroes[0].shopAuto = buyAuto();
    setTeam(field.heroes.map((h) => ({ k: h.def.key, foe: h.side !== 'player', me: h.me })));
    let undo = () => { /* 화면 코드를 받기 전에 나가면 치울 것이 없다 */ };
    const fail = (e: unknown) => { console.error('[아레나] 준비 실패', e); if (live) { noteStop(e); setStage('fail'); } };
    fetchField().then(({ ArenaView }) => {
      if (!live || !cv.current) return;
      const v = new ArenaView(field, cv.current);
      if (q.has('debug')) Object.assign(window, { __arena: v });
      v.onLost = (why, torn) => { noteStop(why); ready.current = false; setStage('fail'); if (torn) keep.current?.hold(); else setTimeout(() => keep.current?.save()); }; // 그리던 손을 다 놓은 뒤에 적는다
      const off = v.subscribe(() => { const g = tick.current; if (g && !v.a.winner) { const was = g.over; g.tick(v.a); if (g.over && !was) setGuide(false); } keep.current?.watch(v.fps); redraw(); });
      const ro = new ResizeObserver(() => v.resize());
      ro.observe(cv.current);
      const hide = () => { if (document.hidden) letGo(); /* 다른 앱으로 가면 '손 뗌'이 오지 않을 때가 있다 */ if (document.hidden && !v.a.winner) { v.paused = true; setMenu(true); keep.current?.save(); } }, gone = () => { keep.current?.save(); };
      document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', gone);
      undo = () => { off(); ro.disconnect(); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', gone); v.stop(); };
      return v.start(() => live).then(() => { if (!live) return; if (!practice) keep.current = new Keeper(field, run?.id); v.paused = true; ready.current = true; setView(v);
        // 이어서 하는 판은 멈춤 창을 띄운 채로 연다. 연습 판과 컴퓨터가 대신 두는 시험판은 기다리지 않는다. 나머지는 「들어가기」를 기다린다 (Cover 가 5초 뒤 저절로 누른다)
        if (run) { held.current = true; setMenu(true); } if (run || practice || q.has('auto')) enter(v); else setStage('ready');
      });
    }).catch(fail);
    return () => { live = false; undo(); sfx.stopMusic(); };
  }, [hero, level, practice, map, rule, run, gate, enter]);

  const again = () => { if (keep.current) keep.current.drop(); else if (!practice) dropRun(); onAgain(); }, leave = () => { keep.current?.save(); onLeave(); }; // 나가면 남기고, 처음부터 다시 하면 버린다
  // 상점을 처음 열 때 물건 그림이 빈 칸으로 보였다 뜨지 않게, 문턱에 서 있는 동안 받아 둔다
  useEffect(() => { if (stage === 'ready') for (const x of ITEMS) { const src = paintedIcon(x.icon); if (src) new Image().src = src; } }, [stage]);
  const giveUp = () => { const f = view?.a; if (!f || f.winner) return; f.winner = 'enemy'; f.b.outcome = 'defeat'; keep.current?.settle(); onGate(); }; // 포기한 관문은 진 것으로 친다
  const flipBoard = () => { sfx.ui(board ? 'back' : 'open'); setBoard(!board); setCard(null); };
  const pause = useCallback((on: boolean) => { if (view) view.paused = on; if (on) keep.current?.save(); setMenu(on); setBoard(false); setCard(null); sfx.ui(on ? 'open' : 'back'); }, [view]);
  const a = view?.a, pc = usePc();
  useAwake(stage === 'play' && !menu && !a?.winner);
  const flip = useCallback(() => { setCard(null); setShop((s) => { sfx.ui(s ? 'back' : 'open'); return !s; }); }, []), home = useCallback(() => { if (view?.goHome()) sfx.ui('confirm'); }, [view]);
  const open = useCallback((h: HeroSt) => { sfx.ui('open'); setBoard(false); setCard(h); }, []), shut = useCallback(() => { sfx.ui('back'); setCard(null); }, []);
  // 상점이 화면을 거의 덮은 동안에는 그 옆에 남는 틈만 그린다. 다 열린 뒤에 좁히고, 닫히기 시작하면 곧바로 되돌린다
  const selling = stage === 'play' && shop && !menu && !a?.winner;
  useLayoutEffect(() => {
    if (!view || !selling) return; let t = 0;
    const look = () => { const e = box.current?.querySelector<HTMLElement>('.ar-shop'); if (!e) return; const { left } = e.getBoundingClientRect(); if (Math.abs(left - e.offsetLeft) > 1) t = window.setTimeout(look, 120); /* 아직 미끄러져 들어오는 중 */ else view.cover(left, parseFloat(getComputedStyle(e).getPropertyValue('--lean')) || 30); };
    t = window.setTimeout(look, 300); return () => { clearTimeout(t); view.cover(null); };
  }, [view, selling]);
  usePcPlay(stage === 'play' ? view : null, { shop: flip, shopOpen: shop, pause, menu, home, board: setBoard, card: card ? shut : null });

  return (
    <div ref={box} className={`ar-match${gate ? ' gated' : ''}${pc ? ' pc' : ''}${a?.winner && view && view.endedFor >= 0 ? ' over' : ''}${guide?.now?.spot && !shop && !menu ? ` g-${guide.now.spot}` : ''}`} style={vars({ '--mini-h': `calc(var(--mini-w) * ${MAPS[practice ? drillMap(map) : map].h / MAP_W})` })}>
      <canvas ref={cv} className="ar-top" />
      <Show ms={300}>{(stage === 'load' || stage === 'ready') && <Cover onEnter={stage === 'ready' && view ? () => enter(view) : undefined} gate={gate} rule={rule} map={practice ? drillMap(map) : map} team={team} practice={practice} pc={pc} />}</Show>
      {(stage === 'nogl' || stage === 'fail') && (
        <div className="ar-cover plain"><div><h1>{stage === 'nogl' ? '이 기기에서는 입체 화면을 쓸 수 없습니다' : '전장을 그리다가 멈췄습니다'}</h1>
          <p>{stage === 'nogl' ? '사파리나 크롬을 최신 판으로 올린 뒤 다시 열어 주세요.' : '다시 열면 대개 풀립니다. 되풀이되면 「오류 내용 복사」로 알려 주세요.'}</p>
          {told && <p role="status">{told}</p>}
          <div className="ar-row">{stage === 'fail' && !practice && (run || keep.current) && <button className="ar-btn main" onClick={() => { if (!onBack()) onAgain(); }}>하던 판 이어하기</button>}{stage === 'fail' && !gate && <button className={`ar-btn${practice || !(run || keep.current) ? ' main' : ''}`} onClick={again}>처음부터 다시</button>}<button className="ar-btn" onClick={onLeave}>영웅 고르기로</button>{stage === 'fail' && <DiaryCopy name="오류 내용" text={stopText} say={tell} />}</div></div></div>
      )}
      {view && a && stage === 'play' && (
        <>
          <UltCut view={view} />
          <Stick key={`s${grip}`} view={view} />
          <TopBar a={a} onMenu={() => pause(true)} board={board} onBoard={flipBoard} />
          {a.gate && !a.winner && <GateBar a={a} tap={<BoardTap on={board} flip={flipBoard} mark />} />}
          <Show>{board && !shop && !menu && !a.winner && <ScoreBoard a={a} onHero={open} onClose={flipBoard} />}</Show>
          <Show>{card && !shop && !menu && !board && !a.winner && <HeroCard a={a} h={card} pick={setCard} onClose={shut} />}</Show>
          <Mini a={a} view={view} />
          <Allies a={a} view={view} />
          {!shop && !menu && !a.winner && (!a.drill || a.drill.mates) && <Signals a={a} pc={pc} view={view} />}
          {a.drill && !shop && <DrillPanel a={a} onAgain={() => onAgain()} />}
          {guide && !shop && !menu && !board && !card && !a.winner && <GuideCard g={guide} pc={pc} view={view} onOff={() => setGuideNow(null)} />}
          <Low a={a} />
          <Me a={a} pc={pc} onShop={flip} onHome={home} />
          <Pad key={`p${grip}`} view={view} pc={pc} />
          {!pc && !shop && !menu && !a.winner && <Errand a={a} onShop={flip} onHome={home} />}
          {!shop && !menu && <Siege a={a} view={view} />}
          <Notes a={a} view={view} />
          {!card && <Dead h={a.heroes[0]} a={a} pc={pc} onFoe={open} />}
          <Show>{shop && !menu && !a.winner && <Shop a={a} pc={pc} onClose={() => setShop(false)} />}</Show>
          <Show>{menu && !a.winner && <Menu pc={pc} view={view} onGuide={(on) => setGuideNow(on && !practice && !gate ? new Guide() : null)} onBook={() => { sfx.ui('open'); setBook(true); }} back={a.b.time === from} onResume={() => pause(false)} onAgain={a.gate ? giveUp : again} onLeave={leave} />}</Show>
          {a.gate && a.winner && view.endedFor >= 0 && <GateEnd a={a} late={view.endedFor > 2.2} onDone={onGate} />}
          {!a.gate && a.winner && view.endedFor >= 0 && <Finale win={a.winner === 'player'} goal={goalMet(a)} />}
          {!a.gate && view.endedFor > 2.2 && <Result a={a} keeper={keep.current} onBook={() => { sfx.ui('open'); setBook(true); }} onAgain={onAgain} onLeave={onLeave} />}
          <Show>{book && <Records onClose={() => setBook(false)} />}</Show>
        </>
      )}
    </div>
  );
}
