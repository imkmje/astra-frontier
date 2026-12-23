import { josa } from '../engine/josa';
import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import { sfx } from '../audio/sfx';
import { canUse3D } from '../store/gfx';
import { SkillIcon } from '../ui/SkillIcon';
import { CLASSES, CLASS_KEYS } from './classes';
import { HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK, type ClassKey, type HeroKey } from './heroes';
import { ARENA_MISSION, BUSHES, CAMPS, MAP_H, MAP_W } from './map';
import { ITEMS, SLOTS, TRAIT_TEXT, itemById, nextBuy, priceOf, SELL, statText, type Item } from './items';
import { KEY_HELP, SKILL_KEYS, usePc, usePcPlay } from './pc';
import { ARENA_CHANGELOG, ARENA_VERSION } from './version';
import { deathReport, BEASTS, LEVELS, atFountain, bodyOf, buy, canShop, classOn, inSky, kindOf, seen, sell, skillMul, skillOpen, stunned, xpNeed, type ArenaState, type HeroSt, type Level } from './rules';
import { createArena, towersLeft } from './sim';
import { ArenaView, SIGHTS, savedSight, type Sight } from './view';
import { arenaTally } from '../store/arenaRecords';
import { Showcase } from './hero/showcase';
import { DrillPanel, Sure } from './DrillPanel';
import { logOf, readArenaLogs, recordArena, syncArena } from './record';

const face = (k: string) => `./portraits/${k}.webp`;
const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const AIM_WORD = { self: '제자리', point: '자리 고르기', dir: '방향 고르기' } as const;

const LEVEL_KEY = 'astra-arena.level';
const savedLevel = (): Level => { try { const v = localStorage.getItem(LEVEL_KEY); return v === 'easy' || v === 'hard' ? v : 'normal'; } catch { return 'normal'; } };

export function ArenaApp() {
  const [level, pickLevel] = useState<Level>(savedLevel);
  const setLevel = (v: Level) => { pickLevel(v); try { localStorage.setItem(LEVEL_KEY, v); } catch { /* 이번만 */ } };
  const [hero, setHero] = useState<HeroKey>('velo');
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState<false | 'real' | 'drill'>(false);
  // 사파리는 터치 듣는 곳이 있어야 손가락으로 누른 단추에 눌림 모양(:active)을 보여 준다
  useEffect(() => { const f = () => {}; document.addEventListener('touchstart', f, { passive: true }); return () => document.removeEventListener('touchstart', f); }, []);
  return playing
    ? <Match key={round} hero={hero} level={level} practice={playing === 'drill'} onAgain={() => setRound((n) => n + 1)} onLeave={() => setPlaying(false)} />
    : <Pick hero={hero} setHero={setHero} level={level} setLevel={setLevel} onStart={(m) => { sfx.ui('confirm'); setPlaying(m); }} />;
}

/** 병과 문양 */
const Mark = ({ k, size = 20 }: { k: ClassKey; size?: number }) => <svg className="ar-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ color: CLASSES[k].color }}><path d={CLASSES[k].glyph} /></svg>;

/* ───────────── 영웅 고르기 ───────────── */

function Pick({ hero, setHero, level, setLevel, onStart }: { hero: HeroKey; setHero: (k: HeroKey) => void; level: Level; setLevel: (l: Level) => void; onStart: (mode: 'real' | 'drill') => void }) {
  const h = HEROES[hero], pc = usePc();
  const stage = useRef<Showcase | null>(null);
  const [logs, setLogs] = useState(readArenaLogs);
  const [cls, setCls] = useState<ClassKey | null>(null);
  const [list, setList] = useState(false);
  const [news, setNews] = useState(false);
  const [snd, setSnd] = useState(false);
  useEffect(() => { sfx.startMenuMusic(); return () => sfx.stopMenuMusic(); }, []);
  // 다른 기기에서 한 판도 보이게 들어올 때 한 번 맞춘다
  useEffect(() => { let on = true; void syncArena().then((r) => { if (on && r === 'ok') setLogs(readArenaLogs()); }); return () => { on = false; }; }, []);
  const tally = arenaTally(logs), all = tally.get('')!, one = tally.get(hero);
  return (
    <main className="ar-pick">
      <header>
        <h1>포르타 아스트라: 아레나 <button className="ar-ver" onClick={() => { sfx.ui('open'); setNews(true); }}>{ARENA_VERSION} 업데이트 기록</button><button className="ar-ver" onClick={() => { sfx.ui('open'); setSnd(true); }}>소리 조절</button></h1>
        <p>3대3으로 길 하나를 두고 겨룹니다. 포탑 셋을 차례로 부수고 적의 본진 나이트폴을 무너뜨리면 이깁니다.</p>
        <p className="ar-map"><b>{ARENA_MISSION.name}</b> {ARENA_MISSION.briefing}</p>
      </header>
      <div className="ar-pick-body">
        <div className="ar-roster">
        <div className="ar-kinds" role="group" aria-label="병과로 골라 보기">{CLASS_KEYS.map((k) => <button key={k} aria-label={CLASSES[k].name} aria-pressed={cls === k} className={cls === k ? 'on' : ''} onClick={() => { sfx.ui('select'); setCls(cls === k ? null : k); }}><Mark k={k} /><span>{CLASSES[k].name}</span></button>)}</div>
        <div className="ar-cards" role="radiogroup" aria-label="영웅 고르기">
          {HERO_KEYS.map((k) => (
            <button key={k} role="radio" aria-checked={k === hero} className={`ar-card${k === hero ? ' on' : ''}${cls && HEROES[k].cls !== cls ? ' off' : ''}`} style={vars({ '--hero': HEROES[k].color })} onClick={() => { sfx.ui('select'); setHero(k); }}>
              <img src={face(k)} alt="" draggable={false} />
              <Mark k={HEROES[k].cls} />
              <span><b>{HEROES[k].name}</b></span>
            </button>
          ))}
        </div>
        </div>
        <Podium hero={hero} stage={stage} />
        <section className="ar-info" style={vars({ '--hero': h.color })}>
          <div className="ar-info-scroll" key={hero}>
          <p>{h.blurb}</p>
          <div className="ar-class"><Mark k={h.cls} size={30} /><span><b>{CLASSES[h.cls].trait}</b><small>{CLASSES[h.cls].name}의 고유한 힘. {CLASSES[h.cls].note}</small><span>{CLASSES[h.cls].desc}</span></span></div>
          <ul>
            {h.skills.map((s, i) => (
              <li key={s.id}><button aria-label={`${s.name} 시범 보기`} onClick={() => { sfx.ui('select'); stage.current?.play(i === 3 ? 'ult' : s.icon); }}>
                <SkillIcon id={s.icon} size={ICON} />
                <span className="ar-sk"><b>{s.name}</b><small>{i === 3 ? '궁극기, ' : ''}레벨 {UNLOCK[i]}부터, {AIM_WORD[s.aim]}, 대기 {s.cd}초</small><span>{s.desc}</span></span>
              </button></li>
            ))}
          </ul>
          </div>
          <div className="ar-level" role="radiogroup" aria-label="난이도">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} role="radio" aria-checked={l === level} className={l === level ? 'on' : ''} onClick={() => { sfx.ui('select'); setLevel(l); }}>{LEVELS[l].name}</button>)}<span>{LEVELS[level].note}</span></div>
          <button className="ar-log" disabled={!all.n} onClick={() => { sfx.ui('open'); setList(true); }}>{all.n ? `전적 ${all.n}판 ${all.w}승${one ? `, ${h.name} ${one.n}판 ${one.w}승` : ''}` : '아직 전적이 없습니다'}</button>
          <div className="ar-go"><button className="ar-start" onClick={() => onStart('real')}>{josa(h.name, '으로/로')} 시작</button><button className="ar-train" onClick={() => onStart('drill')}>연습 판</button></div>
        </section>
      </div>
      <footer>{pc ? '오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다. 스킬은 Q, W, E, 궁극기는 R입니다. 짧게 톡 누르면 알아서 적 영웅부터 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다. 귀환은 B, 상점은 P입니다.' : '왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다. 스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 조준합니다. 꾹 누르고 있으면 설명이 나옵니다.'}</footer>
      {list && (
        <div className="ar-modal" onClick={() => setList(false)}><div className="ar-result" role="dialog" aria-label="전적" onClick={(e) => e.stopPropagation()}>
          <h2>전적</h2>
          <div className="ar-scroll"><table>
            <thead><tr><th>영웅</th><th>난이도</th><th>결과</th><th>처치 / 쓰러짐 / 도움</th><th>레벨</th><th>시간</th><th>날짜</th></tr></thead>
            <tbody>{logs.map((l) => <tr key={l.at + l.c}><td><img src={face(l.c)} alt="" /><span>{HEROES[l.c as HeroKey]?.name ?? l.c}</span></td><td>{LEVELS[l.g ?? 'normal'].name}</td><td className={l.w ? 'win' : 'lose'}>{l.w ? '승리' : '패배'}</td><td>{l.k} / {l.d} / {l.s}</td><td>{l.l}</td><td>{clock(l.t)}</td><td>{new Date(l.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td></tr>)}</tbody>
          </table></div>
          <div className="ar-row"><button className="ar-btn main" onClick={() => setList(false)}>닫기</button></div>
        </div></div>
      )}
      {snd && (
        <div className="ar-modal" onClick={() => setSnd(false)}><div role="dialog" aria-label="소리 조절" onClick={(e) => e.stopPropagation()}>
          <h2>소리 조절</h2><Volume />
          <button className="ar-btn main" onClick={() => setSnd(false)}>닫기</button>
        </div></div>
      )}
      {news && (
        <div className="ar-modal" onClick={() => setNews(false)}><div className="ar-result ar-news" role="dialog" aria-label="업데이트 기록" onClick={(e) => e.stopPropagation()}>
          <h2>업데이트 기록</h2>
          <div className="ar-scroll">{ARENA_CHANGELOG.map((v) => <section key={v.version}><h3>{v.version} {v.title} <small>{v.date}</small></h3><ul>{v.changes.map((c) => <li key={c.text}><b>{c.category}</b> {c.text}</li>)}</ul></section>)}</div>
          <div className="ar-row"><button className="ar-btn main" onClick={() => setNews(false)}>닫기</button></div>
        </div></div>
      )}
    </main>
  );
}

/** 가운데 입체 무대. 입체 화면을 못 쓰면 초상화를 보여 준다 */
function Podium({ hero, stage }: { hero: HeroKey; stage: { current: Showcase | null } }) {
  const cv = useRef<HTMLCanvasElement>(null), [up, setUp] = useState(false), x = useRef<number | null>(null), h = HEROES[hero];
  useEffect(() => { if (!canUse3D() || !cv.current) return; let s: Showcase; try { s = new Showcase(cv.current); } catch { return; } s.onReady = () => setUp(true); stage.current = s; return () => { stage.current = null; s.dispose(); }; }, [stage]);
  useEffect(() => { stage.current?.show(h.unitId, h.color); }, [h, stage]);
  const end = () => { x.current = null; stage.current?.grab(false); };
  return (
    <div className="ar-podium" style={vars({ '--hero': h.color })}>
      {!up && <img src={face(hero)} alt="" draggable={false} />}
      <canvas ref={cv} aria-label={`${h.name} 입체 모습. 끌면 돌아갑니다`} onPointerDown={(e) => { x.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); stage.current?.grab(true); }} onPointerMove={(e) => { if (x.current === null) return; stage.current?.drag(e.clientX - x.current); x.current = e.clientX; }} onPointerUp={end} onPointerCancel={end} />
      <div><h2>{h.name}</h2><p>{CLASSES[h.cls].name}, {h.role}</p></div>
    </div>
  );
}

/* ───────────── 한 판 ───────────── */

function Match({ hero, level, practice, onAgain, onLeave }: { hero: HeroKey; level: Level; practice: boolean; onAgain: () => void; onLeave: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ArenaView | null>(null);
  const [stage, setStage] = useState<'load' | 'play' | 'nogl' | 'fail'>('load');
  const [menu, setMenu] = useState(false);
  const [team, setTeam] = useState<Array<{ k: HeroKey; foe: boolean; me: boolean }>>([]);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!canUse3D()) { setStage('nogl'); return; }
    let live = true;
    const q = new URLSearchParams(location.search);
    const v = new ArenaView(createArena({ hero, seed: Math.floor(Math.random() * 1e9), auto: q.has('auto'), level, practice }), cv.current!);
    if (q.has('debug')) Object.assign(window, { __arena: v });
    setTeam(v.a.heroes.map((h) => ({ k: h.def.key, foe: h.side !== 'player', me: h.me })));
    v.onLost = () => setStage('fail');
    v.start(() => live).then(() => { if (live) { setView(v); setStage('play'); sfx.startMusic(); } })
      .catch((e) => { console.error('[아레나] 준비 실패', e); if (live) setStage('fail'); });
    const off = v.subscribe(redraw);
    const ro = new ResizeObserver(() => v.resize());
    ro.observe(cv.current!);
    const hide = () => { if (document.hidden && !v.a.winner) { v.paused = true; setMenu(true); } };
    document.addEventListener('visibilitychange', hide);
    return () => { live = false; off(); ro.disconnect(); document.removeEventListener('visibilitychange', hide); v.stop(); sfx.stopMusic(); };
  }, [hero, level, practice]);

  const [shop, setShop] = useState(false);
  const pause = useCallback((on: boolean) => { if (view) view.paused = on; setMenu(on); sfx.ui(on ? 'open' : 'back'); }, [view]);
  const a = view?.a, pc = usePc();
  const flip = useCallback(() => setShop((s) => { sfx.ui(s ? 'back' : 'open'); return !s; }), []), home = useCallback(() => { if (view?.goHome()) sfx.ui('confirm'); }, [view]);
  usePcPlay(view, { shop: flip, shopOpen: shop, pause, menu, home });

  return (
    <div className={`ar-match${pc ? ' pc' : ''}`}>
      <canvas ref={cv} className="ar-top" />
      {stage === 'load' && <Cover hero={hero} team={team} practice={practice} pc={pc} />}
      {(stage === 'nogl' || stage === 'fail') && (
        <div className="ar-cover plain"><div><h1>{stage === 'nogl' ? '이 기기에서는 입체 화면을 쓸 수 없습니다' : '전장을 그리다가 멈췄습니다'}</h1>
          <p>{stage === 'nogl' ? '사파리나 크롬을 최신 판으로 올린 뒤 다시 열어 주세요.' : '다시 시작하면 대개 풀립니다. 되풀이되면 어떤 상황이었는지 알려 주세요.'}</p>
          <div className="ar-row">{stage === 'fail' && <button className="ar-btn main" onClick={onAgain}>다시 시작</button>}<button className="ar-btn" onClick={onLeave}>영웅 고르기로</button></div></div></div>
      )}
      {view && a && stage === 'play' && (
        <>
          <Stick view={view} />
          <TopBar a={a} onMenu={() => pause(true)} />
          <Mini a={a} view={view} />
          <Allies a={a} />
          {a.drill && !shop && <DrillPanel a={a} onAgain={onAgain} />}
          <Low a={a} />
          <Me a={a} onShop={flip} onHome={home} />
          <Pad view={view} pc={pc} />
          <div className="ar-notes"><Feed a={a} /><Calls a={a} /></div>
          <Dead h={a.heroes[0]} a={a} pc={pc} />
          {shop && !menu && !a.winner && <Shop a={a} onClose={() => { sfx.ui('back'); setShop(false); }} />}
          {menu && !a.winner && <Menu pc={pc} view={view} onResume={() => pause(false)} onAgain={onAgain} onLeave={onLeave} />}
          {view.endedFor > 2.2 && <Result a={a} onAgain={onAgain} onLeave={onLeave} />}
        </>
      )}
    </div>
  );
}

/** 불러오는 동안: 이번 판의 여섯 영웅, 이기는 법, 조작 요령 */
function Cover({ hero, team, practice, pc }: { hero: HeroKey; team: Array<{ k: HeroKey; foe: boolean; me: boolean }>; practice: boolean; pc: boolean }) {
  const tips = pc
    ? ['오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다.', '스킬은 Q, W, E, 궁극기는 R입니다. 짧게 톡 누르면 알아서 적 영웅부터 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.', '귀환은 B, 상점은 P, 잠시 멈춤은 Esc입니다.']
    : ['화면 왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다.', '스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 겨눕니다.', '스킬을 꾹 누르면 설명이 나오고, 작은 지도를 누르면 그곳을 봅니다.'];
  const side = (foe: boolean) => <li className={foe ? 'them' : 'us'}><b>{foe ? '적군' : '아군'}</b>{team.filter((t) => t.foe === foe).map((t) => <span key={t.k} className={t.me ? 'me' : ''}><img src={face(t.k)} alt="" draggable={false} /><strong>{HEROES[t.k].name}{t.me ? ' (나)' : ''}</strong><small><Mark k={HEROES[t.k].cls} size={15} />{CLASSES[HEROES[t.k].cls].name}</small></span>)}</li>;
  return (
    <div className="ar-cover" style={vars({ '--hero': HEROES[hero].color })}>
      <img src={face(hero)} alt="" />
      <section>
        <p className="ar-goal">{practice ? '연습 판입니다. 허수아비를 상대로 스킬과 아이템을 마음껏 시험해 보세요.' : '포탑 셋을 차례로 부수고 적의 본진 나이트폴을 무너뜨리면 이깁니다.'}</p>
        {team.length > 0 && <ul className="ar-sides">{side(false)}{side(true)}</ul>}
        <ol>{tips.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <div><h1>{HEROES[hero].name}</h1><p>{ARENA_MISSION.name} 불러오는 중</p><i /></div>
    </div>
  );
}

/** 왼손 조이스틱: 왼쪽 아무 데나 누른 자리가 중심이 된다 */
function Stick({ view }: { view: ArenaView }) {
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const id = useRef<number | null>(null);
  const R = 62;
  const start = (e: PE<HTMLDivElement>) => { if (id.current !== null || e.pointerType === 'mouse') return; // 마우스는 pc.ts 가 맡는다
    id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); setS({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); };
  const move = (e: PE<HTMLDivElement>) => {
    if (e.pointerId !== id.current || !s) return;
    let { x, y } = s, dx = e.clientX - x, dy = e.clientY - y; const l = Math.hypot(dx, dy);
    // 손가락이 멀어지면 중심도 따라온다 (방향을 바로 뒤집을 수 있게)
    if (l > R * 1.5) { const k = (l - R * 1.5) / l; x += dx * k; y += dy * k; dx = e.clientX - x; dy = e.clientY - y; }
    const m = Math.hypot(dx, dy), k = m > R ? R / m : 1;
    view.stick = m < 9 ? { x: 0, y: 0 } : { x: dx / m, y: dy / m };
    setS({ x, y, dx: dx * k, dy: dy * k });
  };
  const end = (e: PE<HTMLDivElement>) => { if (e.pointerId !== id.current) return; id.current = null; view.stick = { x: 0, y: 0 }; setS(null); };
  return (
    <div className="ar-stick" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className={`ar-ring${s ? ' on' : ''}`} style={s ? { left: s.x, top: s.y, bottom: 'auto' } : undefined}><i style={{ transform: `translate(${s?.dx ?? 0}px, ${s?.dy ?? 0}px)` }} /></div>
    </div>
  );
}

/** 꾹 누른 스킬의 설명. 피해는 지금 레벨과 아이템까지 셈한 값이다 */
function Tip({ h, slot, touch }: { h: HeroSt; slot: number; touch: boolean }) {
  const s = h.def.skills[slot], d = Math.round(s.dmg * skillMul(h)), cd = s.cd * (1 - h.gear.haste);
  return (
    <div className="ar-tip" role="tooltip" style={vars({ '--hero': h.def.color })}>
      <h3>{s.name}{slot === 3 && <small>궁극기</small>}{!skillOpen(h, slot) && <small>레벨 {UNLOCK[slot]}에 열림</small>}</h3>
      <p>{s.desc}</p>
      <dl>
        {d > 0 && <div><dt>피해</dt><dd>{d}{s.hits ? `, 최대 ${s.hits}번` : ''}</dd></div>}
        <div><dt>쓰는 법</dt><dd>{AIM_WORD[s.aim]}</dd></div>
        {s.aim !== 'self' && <div><dt>거리</dt><dd>{s.range}</dd></div>}
        <div><dt>대기</dt><dd>{Number(cd.toFixed(1))}초</dd></div>
      </dl>
      {touch && <p className="ar-tip-end">손을 떼면 닫힙니다. 이때 스킬은 나가지 않습니다.</p>}
    </div>
  );
}

/** 오른손: 공격 단추와 스킬 넷 */
function Pad({ view, pc }: { view: ArenaView; pc: boolean }) {
  const a = view.a, h = a.heroes[0], u = bodyOf(a, h);
  const [aiming, setAiming] = useState<{ slot: number; id: number; x: number; y: number } | null>(null);
  const [tip, setTip] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  // 손가락 하나가 누르고 있는 스킬. ready 면 떼는 순간 나간다
  const hold = useRef<{ slot: number; id: number; x: number; y: number; ready: boolean; told: boolean; timer: number; t: number } | null>(null);
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current.timer); }, []);
  const open = (i: number) => skillOpen(h, i);
  const off = !u || stunned(a, u) || inSky(a, u);
  const press = (e: PE<HTMLButtonElement>, slot: number, ready: boolean) => {
    if (hold.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { slot, id: e.pointerId, x: e.clientX, y: e.clientY, ready, told: false, timer: 0, t: e.timeStamp };
    // 움직이지 않고 꾹 누르면 설명을 띄운다. 이때 떼면 스킬은 나가지 않는다
    p.timer = window.setTimeout(() => { p.told = true; setTip(slot); setAiming(null); view.aim = ready ? { slot, x: 0, y: 0, cancel: true } : null; }, 400);
    hold.current = p;
    if (ready) { view.aim = { slot, x: 0, y: 0, cancel: false }; setAiming(p); }
  };
  const drag = (e: PE<HTMLButtonElement>) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    let dx = (e.clientX - p.x) / 85, dy = (e.clientY - p.y) / 85; const l = Math.hypot(dx, dy);
    if (l * 85 > 14) { clearTimeout(p.timer); if (p.told) { p.told = false; setTip(null); if (p.ready) setAiming(p); } } else if (p.told) return;
    if (!p.ready) return;
    if (l > 1) { dx /= l; dy /= l; }
    // 취소 자리: 화면 위쪽 가운데의 취소 칸으로 끌어 놓는다 (스킬을 겨누는 손길이 닿지 않는 먼 자리)
    const box = document.querySelector('.ar-cancel')?.getBoundingClientRect();
    const cancel = !!box && e.clientX > box.left - 16 && e.clientX < box.right + 16 && e.clientY > box.top - 16 && e.clientY < box.bottom + 16;
    view.aim = { slot: p.slot, x: dx, y: dy, cancel }; setBad(cancel);
  };
  const drop = (e: PE<HTMLButtonElement>, keep: boolean) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    clearTimeout(p.timer); hold.current = null;
    // 화면이 버벅여 설명이 늦게 뜬 경우: 실제로 짧게 눌렀으면 스킬을 쓴다
    if (p.told && e.timeStamp - p.t < 380) { p.told = false; if (view.aim) view.aim.cancel = false; }
    if (keep && p.ready && !p.told) view.release(); else view.aim = null;
    setAiming(null); setTip(null); setBad(false);
  };
  return (
    <div className="ar-pad">
      <div className={`ar-cancel${aiming ? ' on' : ''}${bad ? ' hot' : ''}`} aria-hidden={!aiming}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>여기로 끌면 취소</div>
      {tip !== null && <Tip h={h} slot={tip} touch={!pc} />}
      {h.def.skills.map((s, i) => {
        const cd = h.cds[i], ready = open(i) && cd <= 0 && !off;
        return (
          <button key={s.id} className={`ar-skill s${i}${ready ? ' ready' : ''}${aiming?.slot === i ? ' hold' : ''}${open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 ? ' new' : ''}`} aria-label={s.name}
            onPointerDown={(e) => press(e, i, open(i) && cd <= 0.3 && !off)}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !e.buttons) setTip(i); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !hold.current) setTip(null); }}
            onPointerMove={drag} onPointerUp={(e) => drop(e, true)} onPointerCancel={(e) => drop(e, false)}>
            <SkillIcon id={s.icon} size={ICON} />
            <kbd>{SKILL_KEYS[i]}</kbd>
            {view.clock - view.readyAt[i] < 0.7 && open(i) && <u key={view.readyAt[i]} />}
            {open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 && cd <= 0 && <strong>새 스킬</strong>}
            {open(i) && cd > 0 && <><i style={{ background: `conic-gradient(transparent ${(1 - cd / s.cd) * 360}deg, rgba(8,10,12,0.62) 0)` }} /><b>{cd > 1 ? Math.ceil(cd) : cd.toFixed(1)}</b></>}
            {!open(i) && <em>레벨 {UNLOCK[i]}</em>}
          </button>
        );
      })}
      <button className="ar-atk" aria-label="공격" disabled={!u}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); view.pressAttack(true); }}
        onPointerUp={() => view.pressAttack(false)} onPointerCancel={() => view.pressAttack(false)}>
        <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 10l20 20M38 10L18 30M10 10h6M10 10v6M38 10h-6M38 10v6M26 34l8-8M22 34l-8-8M32 32l6 6M16 32l-6 6" /></svg>
        <kbd>스페이스</kbd>
      </button>
    </div>
  );
}

function TopBar({ a, onMenu }: { a: ArenaState; onMenu: () => void }) {
  const k = (s: string) => a.heroes.filter((h) => h.side === s).reduce((n, h) => n + h.kills, 0);
  return (
    <>
      <div className="ar-score">
        <span className="us">아군 <b>{k('player')}</b><small>포탑 {towersLeft(a, 'player')}</small></span>
        <time>{clock(a.b.time)}</time>
        <span className="them"><small>포탑 {towersLeft(a, 'enemy')}</small><b>{k('enemy')}</b> 적군</span>
      </div>
      <button className="ar-menu" onClick={onMenu} aria-label="잠시 멈춤"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg><kbd>Esc</kbd></button>
    </>
  );
}

function Mini({ a, view }: { a: ArenaState; view: ArenaView }) {
  // 누르고 있는 동안 그 자리를 본다
  const look = (e: PE<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); view.glance = { x: (e.clientX - r.left) / r.width * MAP_W, y: (e.clientY - r.top) / r.height * MAP_H }; };
  const ref = useRef<HTMLCanvasElement>(null), W = 210, H = 52; // 그리는 자리의 기준 크기. 실제 크기는 화면 너비를 따라 커진다 (arena.css --mini-w)
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return;
    const d = 2 * (c.clientWidth || W) / W, cw = Math.round(W * d), ch = Math.round(H * d); if (c.width !== cw) { c.width = cw; c.height = ch; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H;
    g.fillStyle = 'rgba(214,208,192,0.13)'; g.fillRect(x(250), y(500) - 7, x(MAP_W - 500), 14);
    for (const q of BUSHES) { g.fillStyle = 'rgba(120,170,80,0.4)'; g.beginPath(); g.ellipse(x(q.x), y(q.y), x(q.rx), y(q.ry), 0, 0, 7); g.fill(); }
    g.imageSmoothingEnabled = true; g.drawImage(view.fog.mini, 0, 0, W, H);
    CAMPS.forEach((q, i) => { if (a.camps[i].left <= 0) return; g.fillStyle = '#e6c15a'; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.y), q.kind === 'giant' ? 4.5 : 2.8, 0, 7); g.fill(); });
    for (const c2 of [a.cores.player, a.cores.enemy]) { g.fillStyle = c2.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillRect(x(c2.pos.x) - 6, y(c2.pos.y) - 6, 12, 12); }
    for (const u of a.b.units) {
      const k = kindOf(a, u), col = u.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillStyle = col;
      if (k === 'beast' || !seen(a, 'player', u)) continue;
      if (k === 'tower') { g.beginPath(); g.moveTo(x(u.pos.x), y(u.pos.y) - 7); g.lineTo(x(u.pos.x) + 6, y(u.pos.y) + 5); g.lineTo(x(u.pos.x) - 6, y(u.pos.y) + 5); g.fill(); }
      else if (k !== 'hero') g.fillRect(x(u.pos.x) - 1.2, y(u.pos.y) - 1.2, 2.4, 2.4);
    }
    // 공격받는 우리 건물은 깜빡인다
    for (const u of [...a.b.units, a.cores.player]) { const k = kindOf(a, u); if (u.side !== 'player' || u.hp <= 0 || (k !== 'tower' && k !== 'core') || a.b.time - (u.hurtAt ?? -9) > 1.5) continue; const w = (a.b.time * 2.2) % 1; g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 6 + w * 7, 0, 7); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,96,70,${1 - w})`; g.stroke(); }
    for (const h of [...a.heroes].reverse()) {
      const u = bodyOf(a, h); if (!u || !seen(a, 'player', u)) continue;
      g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), h.me ? 5.5 : 4.5, 0, 7); g.fillStyle = h.me ? '#7be08a' : h.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
    }
  });
  return <canvas ref={ref} className="ar-mini" aria-label="전장 지도" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); look(e); }} onPointerMove={(e) => { if (view.glance) look(e); }} onPointerUp={() => { view.glance = null; }} onPointerCancel={() => { view.glance = null; }} />;
}

function Allies({ a }: { a: ArenaState }) {
  return (
    <ul className="ar-allies">
      {a.heroes.filter((h) => h.side === 'player' && !h.me).map((h) => {
        const u = bodyOf(a, h), left = Math.ceil(h.respawnAt - a.b.time);
        return <li key={h.id} className={u ? '' : 'down'}><img src={face(h.def.key)} alt={h.def.name} draggable={false} /><b>{h.level}</b>{u ? <i><u style={{ width: `${u.hp / u.stats.maxHp * 100}%` }} /></i> : <em>{Math.max(0, left)}</em>}</li>;
      })}
    </ul>
  );
}

function Feed({ a }: { a: ArenaState }) {
  return <ul className="ar-feed" aria-live="polite">{a.feed.slice(-3).map((f) => <li key={f.key} className={f.side ?? ''}>{f.text}</li>)}</ul>;
}

const BUFF = { shell: { icon: 'ar_carapace', word: '방어 강화' }, acid: { icon: 'urs_acidBog', word: '공격 강화' }, giant: { icon: 'ksh_rend', word: '거수의 힘' } } as const;

/** 내 영웅: 체력·경험치·얻은 힘·골드·가진 아이템·상점·귀환 */
function Me({ a, onShop, onHome }: { a: ArenaState; onShop: () => void; onHome: () => void }) {
  const h = a.heroes[0], u = bodyOf(a, h), max = h.level >= MAX_LEVEL, now = a.b.time;
  const last = useRef(0); if (u) last.current = u.stats.maxHp; // 쓰러져 있는 동안에도 최대 체력은 보인다
  const hp = u ? Math.ceil(u.hp) : 0, full = u?.stats.maxHp ?? (last.current || 1);
  const next = nextBuy(h.def.key, h.items, h.gold), rich = !!next && h.gold >= priceOf(h.items, next).cost && h.items.length - priceOf(h.items, next).uses.length < SLOTS, open = canShop(a, h);
  const buffs = (Object.keys(BUFF) as Array<keyof typeof BUFF>).filter((k) => h.buffs[k] > now);
  return (
    <div className="ar-me" style={vars({ '--hero': h.def.color })}>
      {buffs.length > 0 && <ul className="ar-buffs">{buffs.map((k) => <li key={k} aria-label={BEASTS[k].buff}><SkillIcon id={BUFF[k].icon} size={30} /><span>{BUFF[k].word} <b>{Math.ceil(h.buffs[k] - now)}초</b></span></li>)}</ul>}
      <img src={face(h.def.key)} alt={h.def.name} draggable={false} />
      <div className="ar-bars">
        <p><b>레벨 {h.level} <i className={classOn(a, h) ? 'ar-trait on' : 'ar-trait'} style={vars({ '--k': CLASSES[h.def.cls].color })}><Mark k={h.def.cls} size={15} />{CLASSES[h.def.cls].trait}</i></b><span className="ar-kda" aria-label={`처치 ${h.kills}, 쓰러짐 ${h.deaths}, 도움 ${h.assists}`}><small>처치</small>{h.kills}<small>쓰러짐</small>{h.deaths}<small>도움</small>{h.assists}</span></p>
        <div className={now - (u?.hurtAt ?? -9) < 0.35 ? 'hp hit' : 'hp'}><s style={{ width: `${hp / full * 100}%` }} /><i style={{ width: `${hp / full * 100}%` }} /><span>{hp} / {Math.round(full)}</span></div>
        <div className="xp"><i style={{ width: max ? '100%' : `${h.xp / xpNeed(h.level) * 100}%` }} /></div>
        <div className="ar-bag">{Array.from({ length: SLOTS }, (_, k) => <span key={k}>{h.items[k] && <SkillIcon id={itemById.get(h.items[k])!.icon} size={ICON} />}</span>)}</div>
      </div>
      <div className="ar-act">
        <button className={rich ? (open ? 'can' : 'want') : ''} onClick={onShop}><span>상점 <kbd>P</kbd></span><small>{Math.floor(h.gold)} 골드</small></button>
        <button disabled={!u || atFountain(a, h)} onClick={onHome}><span>귀환 <kbd>B</kbd></span><small>{h.recallAt ? `${Math.ceil(h.recallAt - now)}초` : rich && !open ? '돌아가서 사기' : '5초'}</small></button>
      </div>
    </div>
  );
}

/** 체력이 얼마 안 남으면 가장자리가 붉어진다 */
function Low({ a }: { a: ArenaState }) {
  const u = bodyOf(a, a.heroes[0]), r = u ? u.hp / u.stats.maxHp : 1;
  return <div className="ar-low" style={{ opacity: r < 0.35 ? (0.35 - r) * 2.6 : 0 }} />;
}

/** 상점. 판은 멈추지 않는다. 본진 밖에서는 구경만 할 수 있다 */
function Shop({ a, onClose }: { a: ArenaState; onClose: () => void }) {
  const h = a.heroes[0], open = canShop(a, h), rec = nextBuy(h.def.key, h.items, h.gold);
  const [pick, setPick] = useState<string | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const it: Item | null = mine !== null ? itemById.get(h.items[mine] ?? '') ?? null : itemById.get(pick ?? '') ?? rec ?? ITEMS[0];
  const { cost, uses } = it ? priceOf(h.items, it) : { cost: 0, uses: [] as string[] };
  const dup = !!it?.from && h.items.includes(it.id), fullBag = h.items.length - uses.length >= SLOTS;
  const why = !open ? '본진으로 돌아가면 살 수 있습니다' : dup ? '이미 가진 완성품입니다' : fullBag ? '가방이 찼습니다' : h.gold < cost ? `${Math.ceil(cost - h.gold)} 골드가 모자랍니다` : '';
  const take = (x: Item | null) => { if (x && buy(a, h, x)) { sfx.ui('buy'); setPick(null); setMine(null); } };
  const tile = (x: Item) => (
    <button key={x.id} className={`ar-tile${it === x && mine === null ? ' on' : ''}${h.gold >= priceOf(h.items, x).cost ? ' can' : ''}`} onClick={() => { sfx.ui('select'); setMine(null); setPick(x.id); }}>
      <SkillIcon id={x.icon} size={ICON} /><b>{x.name}</b><small>{priceOf(h.items, x).cost}</small>{x === rec && <em>추천</em>}
    </button>
  );
  const recCost = rec ? priceOf(h.items, rec).cost : 0;
  return (
    <div className="ar-modal ar-shopbg" onClick={onClose}><div className="ar-shop" role="dialog" aria-label="상점" onClick={(e) => e.stopPropagation()}>
      <header><h2>상점</h2><span className="gold">{Math.floor(h.gold)} 골드</span>{!open && <p className="ar-shop-note" role="note">본진에 있거나 쓰러져 있을 때만 살 수 있습니다. 지금은 구경만 됩니다.</p>}<button className="ar-btn" onClick={onClose}>닫기</button></header>
      <div className="ar-goods">
        <h3>재료</h3><div>{ITEMS.filter((x) => !x.from).map(tile)}</div>
        <h3>완성품</h3><div>{ITEMS.filter((x) => x.from).map(tile)}</div>
      </div>
      <aside>
        {it && <>
          <div className="ar-one"><SkillIcon id={it.icon} size={ICON} /><h3>{it.name}</h3></div>
          <p>{statText(it.stats)}</p>
          {it.trait && <p className="trait">{TRAIT_TEXT[it.trait]}</p>}
          {it.from && <p className="dim">재료: {it.from.map((f) => itemById.get(f)!.name).join(' + ')}</p>}
          {mine !== null
            ? <button className="ar-btn" disabled={!open} onClick={() => { if (sell(a, h, mine)) { sfx.ui('buy'); setMine(null); } }}>{Math.round(it.cost * SELL)} 골드에 팔기</button>
            : <><button className="ar-btn main" disabled={!!why} onClick={() => take(it)}>{cost} 골드에 사기</button>{why && <p className="dim">{why}</p>}</>}
        </>}
        <div className="ar-mybag"><h3>가방</h3><div className="ar-bag big">{Array.from({ length: SLOTS }, (_, k) => <button key={k} disabled={!h.items[k]} className={mine === k ? 'on' : ''} aria-label={h.items[k] ? itemById.get(h.items[k])!.name : '빈 칸'} onClick={() => setMine(k)}>{h.items[k] && <SkillIcon id={itemById.get(h.items[k])!.icon} size={ICON} />}</button>)}</div></div>
        <button className="ar-btn" disabled={!open || !rec || h.gold < recCost} onClick={() => take(rec)}>{rec ? `추천: ${rec.name} (${recCost})` : '추천 아이템을 다 갖췄습니다'}</button>
      </aside>
    </div></div>
  );
}

/** 화면 위쪽에 크게 띄우는 알림: 눈앞의 궁극기와 처치. 한 번에 둘까지 */
function Calls({ a }: { a: ArenaState }) {
  const F = ({ h }: { h: HeroSt }) => <img className={h.side === 'player' ? 'us' : 'them'} src={face(h.def.key)} alt={h.def.name} />;
  return <div className="ar-calls" aria-live="polite">{a.calls.slice(-2).map((c) => { const h = a.heroes[c.hero], o = c.other === undefined ? null : a.heroes[c.other]; return (
    <div key={c.key} className={`${c.kind} ${h.side === 'player' ? 'us' : 'them'}`} style={vars({ '--hero': h.def.color })}><F h={h} /><p><small>{c.kind === 'ult' ? `${h.def.name} 궁극기` : `${h.def.name} → ${o!.def.name}`}</small><b>{c.text}</b></p>{o && <F h={o} />}</div>); })}</div>;
}

function Dead({ h, a, pc }: { h: HeroSt; a: ArenaState; pc: boolean }) {
  if (h.uid !== null || a.winner) return null;
  const list = deathReport(h).slice(0, 4), all = list.reduce((n, x) => n + x.dmg, 0) || 1;
  return <div className="ar-dead"><p><b>{Math.max(0, Math.ceil(h.respawnAt - a.b.time))}</b><span>초 뒤 {a.drill ? '허수아비 앞에서' : '본진에서'} 다시 나옵니다. {pc ? '화살표나 마우스로 끌면' : '왼쪽을 끌면'} 전장을 둘러봅니다</span></p>
    {list.length > 0 && <ul aria-label="쓰러지기 전 10초 동안 받은 피해">{list.map((x) => <li key={x.name}>{x.who === null ? <i /> : <img src={face(a.heroes[x.who].def.key)} alt="" />}<span>{x.who === null ? x.name : a.heroes[x.who].def.name}<small>{x.parts}</small></span><em><u style={{ width: `${x.dmg / all * 100}%` }} /></em><b>{x.dmg}</b></li>)}</ul>}</div>;
}

/** 효과음과 음악 크기, 모두 끄기 */
function Volume() {
  const [p, set] = useState(sfx.prefs);
  const put = (v: Partial<typeof p>) => { sfx.setPrefs(v); set({ ...sfx.prefs }); };
  const bar = (k: 'sfx' | 'music', name: string) => (
    <label className="ar-vol"><span>{name}</span><input type="range" min="0" max="1" step="0.05" value={p[k]} disabled={p.muted} onChange={(e) => put({ [k]: Number(e.target.value) })} onPointerUp={() => { if (k === 'sfx') sfx.ui('select'); }} /><b>{Math.round(p[k] * 100)}</b></label>
  );
  return <>{bar('sfx', '효과음')}{bar('music', '음악')}<button className="ar-btn" onClick={() => put({ muted: !p.muted })}>소리 {p.muted ? '켜기' : '모두 끄기'}</button></>;
}

/** 컴퓨터 글쇠 안내 */
const Keys = () => <dl className="ar-keys">{KEY_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;
/** 손가락 조작 안내 */
const TOUCH_HELP: Array<[string, string]> = [['걷기', '화면 왼쪽 끌기'], ['공격', '오른쪽 큰 단추'], ['스킬', '짧게 누르기, 끌어서 겨누기'], ['조준 취소', '위쪽 취소 칸으로 끌기'], ['스킬 설명', '스킬 꾹 누르기'], ['지도 보기', '작은 지도 누르기']];
const Touches = () => <dl className="ar-keys">{TOUCH_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;

function Menu({ pc, view, onResume, onAgain, onLeave }: { pc: boolean; view: ArenaView; onResume: () => void; onAgain: () => void; onLeave: () => void }) {
  const [sight, setSight] = useState<Sight>(savedSight);
  return (
    <div className="ar-modal"><div role="dialog" aria-label="잠시 멈춤">
      <h2>잠시 멈춤</h2>
      <button className="ar-btn main" onClick={onResume}>계속하기</button>
      <div className="ar-sight" role="radiogroup" aria-label="시야"><span>시야</span>{(Object.keys(SIGHTS) as Sight[]).map((s) => <button key={s} role="radio" aria-checked={s === sight} className={s === sight ? 'on' : ''} onClick={() => { sfx.ui('select'); setSight(s); view.setSight(s); }}>{SIGHTS[s].name}</button>)}</div>
      <Volume />
      {pc ? <><Keys /><p className="ar-keys-note">스킬 글쇠는 짧게 톡 누르면 알아서 적 영웅부터 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.</p></> : <Touches />}
      <Sure className="ar-btn" label="처음부터 다시" ask="정말 처음부터 다시 할까요?" onYes={onAgain} />
      <Sure className="ar-btn" label="영웅 고르기로 나가기" ask="정말 나갈까요? 이 판은 사라집니다" onYes={onLeave} />
    </div></div>
  );
}

function Result({ a, onAgain, onLeave }: { a: ArenaState; onAgain: () => void; onLeave: () => void }) {
  const win = a.winner === 'player';
  const [saved, setSaved] = useState('');
  const done = useRef(false);
  useEffect(() => {
    if (done.current || a.heroes[0].ai || a.drill) return; // 컴퓨터가 대신 둔 시험판은 적지 않는다
    done.current = true;
    if (!recordArena(logOf(a))) { setSaved('전적을 저장하지 못했습니다.'); return; }
    setSaved('전적을 저장했습니다.');
    void syncArena().then((r) => { if (r === 'ok') setSaved('전적을 저장하고 다른 기기와 맞췄습니다.'); else if (r === 'error') setSaved('전적은 이 기기에 저장했습니다. 다른 기기와는 다음에 다시 맞춥니다.'); });
  }, [a]);
  const row = (h: HeroSt) => <tr key={h.id} className={h.me ? 'me' : ''}><td><img src={face(h.def.key)} alt="" /><span>{h.def.name}{h.me ? ' (나)' : ''}</span><span className="ar-bag">{h.items.map((x, k) => <span key={k}><SkillIcon id={itemById.get(x)!.icon} size={ICON} /></span>)}</span></td><td>{h.level}</td><td>{h.kills} / {h.deaths} / {h.assists}</td><td>{h.cs}</td><td>{Math.round(h.dealt).toLocaleString()}</td><td>{Math.round(h.taken).toLocaleString()}</td></tr>;
  const head = (t: string) => <tr><th>{t}</th><th>레벨</th><th>처치 / 쓰러짐 / 도움</th><th>병사</th><th>영웅에게 준 피해</th><th>받은 피해</th></tr>;
  return (
    <div className="ar-modal"><div className="ar-result" role="dialog" aria-label="결과">
      <h2 className={win ? 'win' : 'lose'}>{win ? '승리' : '패배'}</h2>
      <p>{win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, {LEVELS[a.level].name}, 걸린 시간 {clock(a.b.time)}</p>
      <table><thead>{head('아군')}</thead><tbody>{a.heroes.filter((h) => h.side === 'player').map(row)}</tbody><thead>{head('적군')}</thead><tbody className="them">{a.heroes.filter((h) => h.side === 'enemy').map(row)}</tbody></table>
      <div className="ar-row"><span className="ar-saved" role="status">{saved}</span><button className="ar-btn main" onClick={onAgain}>같은 영웅으로 다시</button><button className="ar-btn" onClick={onLeave}>영웅 고르기</button></div>
    </div></div>
  );
}
