import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import { sfx } from '../audio/sfx';
import { canUse3D } from '../store/gfx';
import { SkillIcon } from '../ui/SkillIcon';
import { HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK, type HeroKey } from './heroes';
import { ARENA_MISSION, MAP_H, MAP_W } from './map';
import { BUY_MAX, bodyOf, buy, buyCost, inSky, kindOf, skillOpen, stunned, xpNeed, type ArenaState, type HeroSt } from './rules';
import { createArena, towersLeft } from './sim';
import { ArenaView } from './view';
import { arenaTally } from '../store/arenaRecords';
import { logOf, readArenaLogs, recordArena, syncArena } from './record';

const face = (k: string) => `./portraits/${k}.webp`;
const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const AIM_WORD = { self: '제자리', point: '자리 고르기', dir: '방향 고르기' } as const;

export function ArenaApp() {
  const [hero, setHero] = useState<HeroKey>('velo');
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  return playing
    ? <Match key={round} hero={hero} onAgain={() => setRound((n) => n + 1)} onLeave={() => setPlaying(false)} />
    : <Pick hero={hero} setHero={setHero} onStart={() => { sfx.ui('confirm'); setPlaying(true); }} />;
}

/* ───────────── 영웅 고르기 ───────────── */

function Pick({ hero, setHero, onStart }: { hero: HeroKey; setHero: (k: HeroKey) => void; onStart: () => void }) {
  const h = HEROES[hero];
  const [logs, setLogs] = useState(readArenaLogs);
  const [list, setList] = useState(false);
  // 다른 기기에서 한 판도 보이게 들어올 때 한 번 맞춘다
  useEffect(() => { let on = true; void syncArena().then((r) => { if (on && r === 'ok') setLogs(readArenaLogs()); }); return () => { on = false; }; }, []);
  const tally = arenaTally(logs), all = tally.get('')!, one = tally.get(hero);
  return (
    <main className="ar-pick">
      <header>
        <h1>포르타 아스트라: 아레나</h1>
        <p>3대3으로 길 하나를 두고 겨룹니다. 포탑 둘을 차례로 부수고 적의 본진 나이트폴을 무너뜨리면 이깁니다.</p>
        <p className="ar-map"><b>{ARENA_MISSION.name}</b> {ARENA_MISSION.briefing}</p>
      </header>
      <div className="ar-pick-body">
        <div className="ar-cards" role="radiogroup" aria-label="영웅 고르기">
          {HERO_KEYS.map((k) => (
            <button key={k} role="radio" aria-checked={k === hero} className={`ar-card${k === hero ? ' on' : ''}`} style={vars({ '--hero': HEROES[k].color })} onClick={() => { sfx.ui('select'); setHero(k); }}>
              <img src={face(k)} alt="" draggable={false} />
              <span><b>{HEROES[k].name}</b><em>{HEROES[k].role}</em></span>
            </button>
          ))}
        </div>
        <section className="ar-info" style={vars({ '--hero': h.color })}>
          <p>{h.blurb}</p>
          <ul>
            {h.skills.map((s, i) => (
              <li key={s.id}>
                <SkillIcon id={s.icon} size={ICON} />
                <div><b>{s.name}</b><small>{i === 3 ? '궁극기, ' : ''}레벨 {UNLOCK[i]}부터, {AIM_WORD[s.aim]}, 대기 {s.cd}초</small><span>{s.desc}</span></div>
              </li>
            ))}
          </ul>
          <button className="ar-log" disabled={!all.n} onClick={() => { sfx.ui('open'); setList(true); }}>{all.n ? `전적 ${all.n}판 ${all.w}승${one ? `, ${h.name} ${one.n}판 ${one.w}승` : ''}` : '아직 전적이 없습니다'}</button>
          <button className="ar-start" onClick={onStart}>{h.name}로 시작</button>
        </section>
      </div>
      <footer>왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다. 스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 조준합니다.</footer>
      {list && (
        <div className="ar-modal" onClick={() => setList(false)}><div className="ar-result" role="dialog" aria-label="전적" onClick={(e) => e.stopPropagation()}>
          <h2>전적</h2>
          <div className="ar-scroll"><table>
            <thead><tr><th>영웅</th><th>결과</th><th>처치 / 쓰러짐 / 도움</th><th>레벨</th><th>시간</th><th>날짜</th></tr></thead>
            <tbody>{logs.map((l) => <tr key={l.at + l.c}><td><img src={face(l.c)} alt="" /><span>{HEROES[l.c as HeroKey]?.name ?? l.c}</span></td><td className={l.w ? 'win' : 'lose'}>{l.w ? '승리' : '패배'}</td><td>{l.k} / {l.d} / {l.s}</td><td>{l.l}</td><td>{clock(l.t)}</td><td>{new Date(l.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td></tr>)}</tbody>
          </table></div>
          <div className="ar-row"><button className="ar-btn main" onClick={() => setList(false)}>닫기</button></div>
        </div></div>
      )}
    </main>
  );
}

/* ───────────── 한 판 ───────────── */

function Match({ hero, onAgain, onLeave }: { hero: HeroKey; onAgain: () => void; onLeave: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ArenaView | null>(null);
  const [stage, setStage] = useState<'load' | 'play' | 'nogl' | 'fail'>('load');
  const [menu, setMenu] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!canUse3D()) { setStage('nogl'); return; }
    let live = true;
    const q = new URLSearchParams(location.search);
    const v = new ArenaView(createArena({ hero, seed: Math.floor(Math.random() * 1e9), auto: q.has('auto') }), cv.current!);
    if (q.has('debug')) Object.assign(window, { __arena: v });
    v.onLost = () => setStage('fail');
    v.start(() => live).then(() => { if (live) { setView(v); setStage('play'); sfx.startMusic(); } })
      .catch((e) => { console.error('[아레나] 준비 실패', e); if (live) setStage('fail'); });
    const off = v.subscribe(redraw);
    const ro = new ResizeObserver(() => v.resize());
    ro.observe(cv.current!);
    const hide = () => { if (document.hidden && !v.a.winner) { v.paused = true; setMenu(true); } };
    document.addEventListener('visibilitychange', hide);
    return () => { live = false; off(); ro.disconnect(); document.removeEventListener('visibilitychange', hide); v.stop(); sfx.stopMusic(); };
  }, [hero]);

  useKeys(view, menu);
  const pause = useCallback((on: boolean) => { if (view) view.paused = on; setMenu(on); sfx.ui(on ? 'open' : 'back'); }, [view]);
  const a = view?.a;

  return (
    <div className="ar-match">
      <canvas ref={cv} className="ar-top" />
      {stage === 'load' && <div className="ar-cover" style={vars({ '--hero': HEROES[hero].color })}><img src={face(hero)} alt="" /><div><h1>{HEROES[hero].name}</h1><p>{ARENA_MISSION.name} 불러오는 중</p><i /></div></div>}
      {(stage === 'nogl' || stage === 'fail') && (
        <div className="ar-cover plain"><div><h1>{stage === 'nogl' ? '이 기기에서는 입체 화면을 쓸 수 없습니다' : '전장을 그리다가 멈췄습니다'}</h1>
          <p>{stage === 'nogl' ? '사파리나 크롬을 최신 판으로 올린 뒤 다시 열어 주세요.' : '다시 시작하면 대개 풀립니다. 되풀이되면 어떤 상황이었는지 알려 주세요.'}</p>
          <div className="ar-row">{stage === 'fail' && <button className="ar-btn main" onClick={onAgain}>다시 시작</button>}<button className="ar-btn" onClick={onLeave}>영웅 고르기로</button></div></div></div>
      )}
      {view && a && stage === 'play' && (
        <>
          <Stick view={view} />
          <TopBar a={a} onMenu={() => pause(true)} />
          <Mini a={a} />
          <Allies a={a} />
          <Feed a={a} />
          <Me a={a} />
          <Pad view={view} />
          <Dead h={a.heroes[0]} a={a} />
          {menu && !a.winner && <Menu onResume={() => pause(false)} onAgain={onAgain} onLeave={onLeave} />}
          {view.endedFor > 2.2 && <Result a={a} onAgain={onAgain} onLeave={onLeave} />}
        </>
      )}
    </div>
  );
}

/** 글쇠 (컴퓨터에서 해 볼 때): WASD·화살표 걷기, 스페이스 공격, 1~4 스킬 */
function useKeys(view: ArenaView | null, menu: boolean): void {
  useEffect(() => {
    if (!view) return;
    const down = new Set<string>();
    const move = () => {
      const x = +(down.has('KeyD') || down.has('ArrowRight')) - +(down.has('KeyA') || down.has('ArrowLeft'));
      const y = +(down.has('KeyS') || down.has('ArrowDown')) - +(down.has('KeyW') || down.has('ArrowUp'));
      const l = Math.hypot(x, y) || 1; view.stick = { x: x / l, y: y / l };
    };
    const on = (e: KeyboardEvent) => {
      if (menu || e.repeat) return;
      if (e.code === 'Space') { e.preventDefault(); view.pressAttack(true); return; }
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (n >= 0) { view.quickCast(n); return; }
      down.add(e.code); move();
    };
    const off = (e: KeyboardEvent) => { if (e.code === 'Space') { view.pressAttack(false); return; } if (down.delete(e.code)) move(); };
    const blur = () => { down.clear(); view.stick = { x: 0, y: 0 }; view.pressAttack(false); };
    window.addEventListener('keydown', on); window.addEventListener('keyup', off); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', off); window.removeEventListener('blur', blur); };
  }, [view, menu]);
}

/** 왼손 조이스틱: 왼쪽 아무 데나 누른 자리가 중심이 된다 */
function Stick({ view }: { view: ArenaView }) {
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const id = useRef<number | null>(null);
  const R = 62;
  const start = (e: PE<HTMLDivElement>) => { if (id.current !== null) return; id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); setS({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); };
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

/** 오른손: 공격 단추와 스킬 넷 */
function Pad({ view }: { view: ArenaView }) {
  const a = view.a, h = a.heroes[0], u = bodyOf(a, h);
  const [aiming, setAiming] = useState<{ slot: number; id: number; x: number; y: number } | null>(null);
  const [bad, setBad] = useState(false);
  const open = (i: number) => skillOpen(h, i);
  const off = !u || stunned(a, u) || inSky(a, u);
  const drag = (e: PE<HTMLButtonElement>) => {
    if (!aiming || e.pointerId !== aiming.id || !view.aim) return;
    let dx = (e.clientX - aiming.x) / 85, dy = (e.clientY - aiming.y) / 85; const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    // 취소 자리: 스킬 단추 위쪽의 취소 칸으로 끌어 놓는다
    const box = document.querySelector('.ar-cancel')?.getBoundingClientRect();
    const cancel = !!box && e.clientX > box.left - 10 && e.clientX < box.right + 10 && e.clientY > box.top - 10 && e.clientY < box.bottom + 10;
    view.aim = { slot: aiming.slot, x: dx, y: dy, cancel }; setBad(cancel);
  };
  const drop = (e: PE<HTMLButtonElement>, keep: boolean) => {
    if (!aiming || e.pointerId !== aiming.id) return;
    if (keep) view.release(); else view.aim = null;
    setAiming(null); setBad(false);
  };
  return (
    <div className="ar-pad">
      <div className={`ar-cancel${aiming ? ' on' : ''}${bad ? ' hot' : ''}`} aria-hidden={!aiming}>여기로 끌면 취소</div>
      {h.def.skills.map((s, i) => {
        const cd = h.cds[i], ready = open(i) && cd <= 0 && !off;
        return (
          <button key={s.id} className={`ar-skill s${i}${ready ? ' ready' : ''}${aiming?.slot === i ? ' hold' : ''}`} aria-label={s.name}
            onPointerDown={(e) => { if (!open(i) || cd > 0.3 || off || aiming) return; e.currentTarget.setPointerCapture(e.pointerId); view.aim = { slot: i, x: 0, y: 0, cancel: false }; setAiming({ slot: i, id: e.pointerId, x: e.clientX, y: e.clientY }); }}
            onPointerMove={drag} onPointerUp={(e) => drop(e, true)} onPointerCancel={(e) => drop(e, false)}>
            <SkillIcon id={s.icon} size={ICON} />
            {open(i) && cd > 0 && <><i style={{ background: `conic-gradient(transparent ${(1 - cd / s.cd) * 360}deg, rgba(8,10,12,0.62) 0)` }} /><b>{cd > 1 ? Math.ceil(cd) : cd.toFixed(1)}</b></>}
            {!open(i) && <em>레벨 {UNLOCK[i]}</em>}
          </button>
        );
      })}
      <button className="ar-atk" aria-label="공격" disabled={!u}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); view.pressAttack(true); }}
        onPointerUp={() => view.pressAttack(false)} onPointerCancel={() => view.pressAttack(false)}>
        <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 10l20 20M38 10L18 30M10 10h6M10 10v6M38 10h-6M38 10v6M26 34l8-8M22 34l-8-8M32 32l6 6M16 32l-6 6" /></svg>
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
      <button className="ar-menu" onClick={onMenu} aria-label="잠시 멈춤"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg></button>
    </>
  );
}

function Mini({ a }: { a: ArenaState }) {
  const ref = useRef<HTMLCanvasElement>(null), W = 210, H = 52;
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return;
    const d = 2; if (c.width !== W * d) { c.width = W * d; c.height = H * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H;
    g.fillStyle = 'rgba(214,208,192,0.13)'; g.fillRect(x(250), y(500) - 7, x(MAP_W - 500), 14);
    for (const c2 of [a.cores.player, a.cores.enemy]) { g.fillStyle = c2.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillRect(x(c2.pos.x) - 6, y(c2.pos.y) - 6, 12, 12); }
    for (const u of a.b.units) {
      const k = kindOf(a, u), col = u.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillStyle = col;
      if (k === 'tower') { g.beginPath(); g.moveTo(x(u.pos.x), y(u.pos.y) - 7); g.lineTo(x(u.pos.x) + 6, y(u.pos.y) + 5); g.lineTo(x(u.pos.x) - 6, y(u.pos.y) + 5); g.fill(); }
      else if (k !== 'hero') g.fillRect(x(u.pos.x) - 1.2, y(u.pos.y) - 1.2, 2.4, 2.4);
    }
    for (const h of [...a.heroes].reverse()) {
      const u = bodyOf(a, h); if (!u) continue;
      g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), h.me ? 5.5 : 4.5, 0, 7); g.fillStyle = h.me ? '#7be08a' : h.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
    }
  });
  return <canvas ref={ref} className="ar-mini" style={{ width: W, height: H }} aria-label="전장 지도" />;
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

/** 내 영웅: 체력·경험치·골드·강화 */
function Me({ a }: { a: ArenaState }) {
  const h = a.heroes[0], u = bodyOf(a, h), max = h.level >= MAX_LEVEL;
  const hp = u ? Math.ceil(u.hp) : 0, full = u?.stats.maxHp ?? 1;
  return (
    <div className="ar-me" style={vars({ '--hero': h.def.color })}>
      <img src={face(h.def.key)} alt={h.def.name} draggable={false} />
      <div className="ar-bars">
        <p><b>레벨 {h.level}</b><span>{h.kills} / {h.deaths} / {h.assists}</span></p>
        <div className="hp"><i style={{ width: `${hp / full * 100}%` }} /><span>{hp} / {u ? full : 0}</span></div>
        <div className="xp"><i style={{ width: max ? '100%' : `${h.xp / xpNeed(h.level) * 100}%` }} /></div>
      </div>
      <div className="ar-buy">
        <p>골드 <b>{Math.floor(h.gold)}</b></p>
        <div>{(['atk', 'def'] as const).map((w) => {
          const n = w === 'atk' ? h.atkBuy : h.defBuy, done = n >= BUY_MAX, can = !done && h.gold >= buyCost(n);
          return <button key={w} className={can ? 'can' : ''} disabled={!can} onClick={() => { if (buy(a, h, w)) sfx.ui('buy'); }}>{w === 'atk' ? '공격' : '방어'} {n}<small>{done ? '최고' : buyCost(n)}</small></button>;
        })}</div>
      </div>
    </div>
  );
}

function Dead({ h, a }: { h: HeroSt; a: ArenaState }) {
  if (h.uid !== null || a.winner) return null;
  return <div className="ar-dead"><b>{Math.max(0, Math.ceil(h.respawnAt - a.b.time))}</b><span>초 뒤 기지에서 다시 나옵니다</span></div>;
}

function Menu({ onResume, onAgain, onLeave }: { onResume: () => void; onAgain: () => void; onLeave: () => void }) {
  const [mute, setMute] = useState(sfx.prefs.muted);
  return (
    <div className="ar-modal"><div role="dialog" aria-label="잠시 멈춤">
      <h2>잠시 멈춤</h2>
      <button className="ar-btn main" onClick={onResume}>계속하기</button>
      <button className="ar-btn" onClick={() => { sfx.setPrefs({ muted: !mute }); setMute(!mute); }}>소리 {mute ? '켜기' : '끄기'}</button>
      <button className="ar-btn" onClick={onAgain}>처음부터 다시</button>
      <button className="ar-btn" onClick={onLeave}>영웅 고르기로 나가기</button>
    </div></div>
  );
}

function Result({ a, onAgain, onLeave }: { a: ArenaState; onAgain: () => void; onLeave: () => void }) {
  const win = a.winner === 'player';
  const [saved, setSaved] = useState('');
  const done = useRef(false);
  useEffect(() => {
    if (done.current || a.heroes[0].ai) return; // 컴퓨터가 대신 둔 시험판은 적지 않는다
    done.current = true;
    if (!recordArena(logOf(a))) { setSaved('전적을 저장하지 못했습니다.'); return; }
    setSaved('전적을 저장했습니다.');
    void syncArena().then((r) => { if (r === 'ok') setSaved('전적을 저장하고 다른 기기와 맞췄습니다.'); else if (r === 'error') setSaved('전적은 이 기기에 저장했습니다. 다른 기기와는 다음에 다시 맞춥니다.'); });
  }, [a]);
  const row = (h: HeroSt) => <tr key={h.id} className={h.me ? 'me' : ''}><td><img src={face(h.def.key)} alt="" /><span>{h.def.name}{h.me ? ' (나)' : ''}</span></td><td>{h.level}</td><td>{h.kills} / {h.deaths} / {h.assists}</td><td>{h.cs}</td><td>{Math.round(h.dealt).toLocaleString()}</td><td>{Math.round(h.taken).toLocaleString()}</td></tr>;
  const head = (t: string) => <tr><th>{t}</th><th>레벨</th><th>처치 / 쓰러짐 / 도움</th><th>병사</th><th>영웅에게 준 피해</th><th>받은 피해</th></tr>;
  return (
    <div className="ar-modal"><div className="ar-result" role="dialog" aria-label="결과">
      <h2 className={win ? 'win' : 'lose'}>{win ? '승리' : '패배'}</h2>
      <p>{win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, 걸린 시간 {clock(a.b.time)}</p>
      <table><thead>{head('아군')}</thead><tbody>{a.heroes.filter((h) => h.side === 'player').map(row)}</tbody><thead>{head('적군')}</thead><tbody className="them">{a.heroes.filter((h) => h.side === 'enemy').map(row)}</tbody></table>
      <div className="ar-row"><span className="ar-saved" role="status">{saved}</span><button className="ar-btn main" onClick={onAgain}>같은 영웅으로 다시</button><button className="ar-btn" onClick={onLeave}>영웅 고르기</button></div>
    </div></div>
  );
}
