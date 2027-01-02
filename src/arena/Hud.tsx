/** 싸우는 동안 화면에 늘 떠 있는 것: 조이스틱, 스킬과 공격 단추, 점수, 작은 지도, 동료, 신호, 내 정보, 알림, 쓰러짐 창 */
import { DRAG, dragAim } from './dragaim';
import { coin, glue } from './glue';
import { josa } from '../engine/josa';
import { Pop } from './motion';
import { BoardHint, BoardTap } from './ScoreBoard';
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import { sfx } from '../audio/sfx';
import { SkillIcon as Painted } from '../ui/SkillIcon';
import { CLASSES, CLASS_RULE } from './classes';
import { UNLOCK, type ClassKey } from './heroes';
import { useHint } from './hint';
import { FoePic } from './FoePic';
import { LOW, buyable, deadTip, lastBlow, lastFoe, lowGlow } from './mystate';
import { FOE_TIPS } from './foetips';
import { AIM_WORD, Mark as Crest } from './HeroCard';
import { passiveOf } from './passive';
import { PassiveSlot as Slot } from './PassiveBits';
import { skywayMark, skywayMini } from './skywayui';
import { mirrorsMark, mirrorsMini } from './mirrorsui';
import { BUSHES, CAMPS, HAVEN_POS, MAP, MAP_H, MAP_W, laneY } from './map';
import { ItemPic } from './ItemPic';
import { SLOTS } from './items';
import { SKILL_KEYS } from './pc';
import { skillNow } from './dread';
import { gateOpen } from './outpost';
import { canSwap, doubleOf } from './orbit';
import { FACES, canRecall, nextFace, planted } from './rove';
import { Spoils } from './Spoils';
import { AnnalBar } from './AnnalBar';
import { RowBar } from './RowBar';
import { SurgeBar } from './SurgeBar';
import { runOf } from './surge';
import { DuskBar } from './DuskBar';
import { Crossing } from './Crossing';
import { canPoint, dialOf } from './errand';
import { STAR, starsOf } from './fate';
import { HandStrip } from './HandStrip';
import { blowNext, canBlow } from './vigil';
import { canThrow, liftOf } from './trek';
import { useTapOut } from './tapout';
import { cdOf, deathReport, heroHp, honeReady, BEASTS, atFountain, bodyOf, canShop, classOn, kindOf, seen, skillOpen, xpNeed, type ArenaState, type HeroSt } from './rules';
import { sieged } from './phase';
import { coachOn, homeWise } from './coach';
import { waitOf } from './gear';
import { GradeMarks, GrowTable, Pips } from './GradeBits';
import { RULES } from './modes';
import { towersLeft } from './sim';
import { SIGNALS, SIGNAL_CD, SIGNAL_KEYS, signal } from './signals';
import type { ArenaView } from './view';
import { isPhone } from './phone';
import { useCalmTouch } from './touch';
import { SOON, castBlock, overNix, tellMe } from './castwhy';
import { CRAWL } from './gatecrawl';
import { isRisen } from './risen';
import { topLevel } from './rules';
import { ultCut } from './ultcut';
import { face } from './pics';
import { ZONE_R } from './gate';
import { clock } from './words';

const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;
/** 이 화면은 1초에 열 번 다시 그린다. 넘겨받은 값만으로 모양이 정해지는 것은 값이 바뀔 때만 다시 그린다 (판의 상태를 직접 읽는 것은 넣으면 안 된다) */
const SkillIcon = memo(Painted), Mark = memo(Crest), PassiveSlot = memo(Slot);

/** 왼손 조이스틱: 왼쪽 아무 데나 누른 자리가 중심이 된다 */
export const Stick = memo(function Stick({ view }: { view: ArenaView }) {
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const id = useRef<number | null>(null);
  const R = 62;
  useEffect(() => () => { view.stick = { x: 0, y: 0 }; }, [view]);
  // isPrimary: 화면에 다른 손가락이 없다. 그런데도 쥔 것으로 남아 있으면 '손 뗌'을 놓친 것이므로 새 손가락을 받는다
  const start = (e: PE<HTMLDivElement>) => { if ((id.current !== null && !e.isPrimary) || e.pointerType === 'mouse') return; // 마우스는 pc.ts 가 맡는다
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
  const el = useRef<HTMLDivElement>(null); useCalmTouch(el);
  const end = (e: PE<HTMLDivElement>) => { if (e.pointerId !== id.current) return; id.current = null; view.stick = { x: 0, y: 0 }; setS(null); };
  return (
    <div ref={el} className="ar-stick" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className={`ar-ring${s ? ' on' : ''}`} style={s ? { left: s.x, top: s.y, bottom: 'auto' } : undefined}><i style={{ transform: `translate(${s?.dx ?? 0}px, ${s?.dy ?? 0}px)` }} /></div>
    </div>
  );
});

/** 꾹 누른 스킬의 설명. 피해는 지금 레벨과 아이템까지 셈한 값이다 */
function Tip({ a, h, slot, touch }: { a: ArenaState; h: HeroSt; slot: number; touch: boolean }) {
  const s = skillNow(a, h, slot);
  return (
    <div className="ar-tip" role="tooltip" style={vars({ '--hero': h.def.color })}>
      <h3>{s.name}{slot === 3 && <small>궁극기</small>}{!skillOpen(h, slot) && <small>레벨 {UNLOCK[slot]}에 열림</small>}</h3>
      <p>{glue(s.desc)}</p>
      <GrowTable a={a} h={h} i={slot} />
      <dl>
        <div><dt>쓰는 법</dt><dd>{AIM_WORD[s.aim]}</dd></div>
        {s.aim !== 'self' && <div><dt>거리</dt><dd>{s.range}</dd></div>}
      </dl>
      {touch && <p className="ar-tip-end">손을 떼면 닫힙니다. 이때 스킬은 나가지 않습니다.</p>}
    </div>
  );
}

/** 오른손: 공격 단추와 스킬 넷 */
/** 꾹 누르면 설명이 뜨기까지(ms). 쓸 수 있는 스킬은 겨누며 잠깐 망설이는 사이에 설명으로 바뀌어 안 나가는 일이 없게 더 기다린다 */
const TIP_WAIT = 400, TIP_READY = 650;
export function Pad({ view, pc }: { view: ArenaView; pc: boolean }) {
  const a = view.a, h = a.heroes[0], u = bodyOf(a, h);
  const [aiming, setAiming] = useState<{ slot: number; id: number; x: number; y: number } | null>(null);
  const [tip, setTip] = useState<number | null>(null);
  const [bad, setBad] = useState(false), nix = useRef<HTMLDivElement>(null);
  // 손가락 하나가 누르고 있는 스킬. ready 면 떼는 순간 나간다
  const hold = useRef<{ slot: number; id: number; x: number; y: number; ready: boolean; told: boolean; timer: number; t: number } | null>(null);
  useEffect(() => () => { if (hold.current) { clearTimeout(hold.current.timer); view.aim = null; } view.pressAttack(false); }, [view]);
  const open = (i: number) => skillOpen(h, i);
  /** 지금 누르면 나가는가. 화면은 0.1초마다 그리므로 누르는 순간에 다시 본다 */
  const usable = (i: number) => !!bodyOf(a, h) && open(i) && h.cds[i] <= SOON && !castBlock(a, h, i);
  const press = (e: PE<HTMLButtonElement>, slot: number, ready: boolean) => {
    if (hold.current) { if (!e.isPrimary) return; clearTimeout(hold.current.timer); setTip(null); } // 앞의 '손 뗌'을 놓쳤으면 새로 쥔다
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { slot, id: e.pointerId, x: e.clientX, y: e.clientY, ready, told: false, timer: 0, t: e.timeStamp };
    // 움직이지 않고 꾹 누르면 설명을 띄운다. 이때 떼면 스킬은 나가지 않는다
    p.timer = window.setTimeout(() => { p.told = true; setTip(slot); setAiming(null); view.aim = ready ? { slot, x: 0, y: 0, cancel: true } : null; }, ready ? TIP_READY : TIP_WAIT);
    hold.current = p;
    if (ready) { view.aim = { slot, x: 0, y: 0, cancel: false }; setAiming(p); }
  };
  const drag = (e: PE<HTMLButtonElement>) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    const px = e.clientX - p.x, py = e.clientY - p.y, l = Math.hypot(px, py);
    if (l > DRAG.start) { clearTimeout(p.timer); if (p.told) { p.told = false; setTip(null); if (p.ready) setAiming(p); } } else if (p.told) return;
    if (!p.ready) return;
    // 취소 자리: 스킬 단추들 바로 위. 겨누는 거리(DRAG.full)를 넘겨 끌었을 때만 듣는다
    const box = nix.current?.getBoundingClientRect();
    const cancel = !!box && overNix(box, e.clientX, e.clientY, l);
    view.aim = { slot: p.slot, ...dragAim(view.aim, px, py), cancel }; setBad(cancel);
  };
  const drop = (e: PE<HTMLButtonElement>, keep: boolean) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    clearTimeout(p.timer); hold.current = null;
    // 화면이 버벅여 설명이 늦게 뜬 경우: 실제로 짧게 눌렀으면 스킬을 쓴다
    if (p.told && e.timeStamp - p.t < (p.ready ? TIP_READY : TIP_WAIT) - 20) { p.told = false; if (view.aim) view.aim.cancel = false; }
    if (keep && p.ready && !p.told) view.release(); else { view.aim = null; if (keep && !p.ready && !p.told && open(p.slot) && h.cds[p.slot] <= SOON) view.tell(p.slot); else if (keep && !p.told && !open(p.slot)) tellMe(a, `레벨 ${UNLOCK[p.slot]}에 열리는 스킬입니다`); } // 묶여 있을 때 눌렀으면 까닭을 띄운다
    setAiming(null); setTip(null); setBad(false);
  };
  return (
    <div className="ar-pad">
      <div ref={nix} className={`ar-iron ar-cancel${aiming ? ' on' : ''}${bad ? ' hot' : ''}`} aria-hidden={!aiming}>취소</div>
      <PassiveSlot h={h.def} pc={pc} />
      {h.def.key === 'riko' && h.uid !== null && <HandStrip a={a} h={h} />}
      {tip !== null && <Tip a={a} h={h} slot={tip} touch={!pc} />}
      {h.def.skills.map((s, i) => {
        const cd = h.cds[i], ready = usable(i) && cd <= 0;
        return (
          <button key={s.id} className={`ar-iron ar-skill s${i}${ready ? ' ready' : ''}${aiming?.slot === i ? ' hold' : ''}${open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 ? ' new' : ''}`} aria-label={s.name}
            onPointerDown={(e) => press(e, i, usable(i))}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !e.buttons) setTip(i); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !hold.current) setTip(null); }}
            onPointerMove={drag} onPointerUp={(e) => drop(e, true)} onPointerCancel={(e) => drop(e, false)}>
            <SkillIcon id={s.icon} size={ICON} />
            <kbd>{SKILL_KEYS[i]}</kbd><Pips h={h} i={i} />
            {view.clock - view.readyAt[i] < 0.7 && open(i) && <u key={view.readyAt[i]} />}
            {i === 1 && sieged(a, h) && cd <= 0 && <strong>풀기</strong>}
            {i === 2 && h.fold && a.b.time < h.fold.until && <strong>돌아가기</strong>}
            {i === 2 && gateOpen(a, h) && <strong>돌아가기 {Math.ceil(h.post.gate!.until - a.b.time)}</strong>}
            {i === 2 && canSwap(a, h) && <strong>바꾸기 {Math.ceil(doubleOf(a, h)!.until - a.b.time)}</strong>}
            {i === 0 && cd <= 0 && canRecall(a, h) && <strong>부르기 {Math.ceil(planted(a, h)!.until - a.b.time)}</strong>}
            {i === 0 && cd <= 0 && canThrow(a, h) && <strong>던지기 {Math.max(0, liftOf(a, h)!.until - a.b.time).toFixed(1)}</strong>}
            {i === 2 && cd <= 0 && runOf(a, h) && <strong>벼락 {runOf(a, h)!.n} · {Math.max(0, runOf(a, h)!.until - a.b.time).toFixed(1)}</strong>}
            {i === 0 && cd <= 0 && canBlow(a, h) && <strong>터뜨리기 {Math.floor(blowNext(a, h) * 100 + 1e-6)}%</strong>}
            {i === 0 && cd <= 0 && canPoint(a, h) && <strong>세우기 {Math.ceil(dialOf(a, h)!.until - a.b.time)}</strong>}
            {s.id === 'sendflock' && open(i) && cd <= 0 && <strong>꽃 {Math.floor((h.errand.flock?.pollen ?? 0) * 100 + 1e-6)}%</strong>}
            {s.id === 'awardmedal' && open(i) && cd <= 0 && <strong>{h.muster.medals ? `훈장 ${h.muster.medals}` : `공 ${Math.floor(h.muster.merit * 100)}%`}</strong>}
            {s.id === 'starhang' && open(i) && cd <= 0 && <strong>별 {starsOf(a, h).length}/{STAR.max}</strong>}
            {s.id === 'toss' && open(i) && cd <= 0 && <strong>{FACES[h.rove.mask]}</strong>}
            {open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 && cd <= 0 && !sieged(a, h) && !h.fold && !h.post.gate && !h.orbit.twin && !h.rove.axe && !h.surge.run && s.id !== 'mask' && s.id !== 'awardmedal' && s.id !== 'sendflock' && s.id !== 'starhang' && <strong>새 스킬</strong>}
            {open(i) && cd > 0 && <><i style={{ background: `conic-gradient(transparent ${Math.round((1 - Math.min(1, cd / cdOf(a, h, i))) * 240) * 1.5}deg, rgba(8,10,12,0.62) 0)` }} /><b className={s.id === 'mask' ? 'up' : undefined}>{cd > 1 ? Math.ceil(cd) : Math.max(0.1, cd).toFixed(1)}</b></>}
            {s.id === 'mask' && open(i) && <strong>{FACES[nextFace(h)]}로</strong>}
            {!open(i) && <em>레벨 {UNLOCK[i]}</em>}
          </button>
        );
      })}
      <GradeMarks a={a} h={h} hide={!!aiming} pc={pc} />
      {/* disabled 를 쓰지 않는다: 누른 채 쓰러졌을 때 '손 뗌'을 놓칠 여지를 없앤다 (브라우저마다 꺼진 단추를 다르게 다룬다) */}
      <button className="ar-iron lit ar-atk" aria-label="공격" aria-disabled={!u}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); view.pressAttack(true); }}
        onPointerUp={() => view.pressAttack(false)} onPointerCancel={() => view.pressAttack(false)} onLostPointerCapture={() => view.pressAttack(false)}>
        <svg viewBox="0 0 48 48" width="56" height="56" fill="currentColor" aria-hidden><path d="M43 5l-3 13-17 17-10-10L30 8zM9 24l15 15-3 3L6 27zM11 34l3 3-7 7-3-3z" /><path d="M37 11L20 28" stroke="#1a2338" strokeWidth="2" /></svg>
        <kbd>스페이스</kbd>
      </button>
    </div>
  );
}

export function TopBar({ a, onMenu, board, onBoard }: { a: ArenaState; onMenu: () => void; board: boolean; onBoard: () => void }) {
  // 판이 끝난 뒤에도 장면은 흐르지만, 시계는 끝난 그때에 멈춘다
  const end = useRef<number | null>(null); if (!a.winner) end.current = null; else end.current ??= a.b.time;
  const k = (s: string) => a.heroes.filter((h) => h.side === s).reduce((n, h) => n + h.kills, 0), goal = RULES[a.rule].kills ? ` / ${RULES[a.rule].kills}` : '';
  return (
    <>
      {!a.gate && <div className="ar-score">
        <BoardTap on={board} flip={onBoard} />
        <span className="us">아군 <b><Pop v={k('player')} up={0}>{k('player')}</Pop>{goal}</b><small>남은 포탑 {towersLeft(a, 'player')}</small></span>
        <span className={board ? 'sb-mid on' : 'sb-mid'}><time>{clock(end.current ?? a.b.time)}</time><BoardHint /></span>
        <span className="them"><small>남은 포탑 {towersLeft(a, 'enemy')}</small><b><Pop v={k('enemy')} up={0}>{k('enemy')}</Pop>{goal}</b> 적군</span>
      </div>}
      <button className="ar-menu" onClick={onMenu} aria-label="잠시 멈춤"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden><path d="M6 5h4l1 14H5zM14 5h4l1 14h-6z" /></svg><kbd>Esc</kbd></button>
    </>
  );
}

export function Mini({ a, view }: { a: ArenaState; view: ArenaView }) {
  // 누르고 있는 동안 그 자리를 본다
  const look = (e: PE<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); view.glance = { x: (e.clientX - r.left) / r.width * MAP_W, y: (e.clientY - r.top) / r.height * MAP_H }; };
  const ref = useRef<HTMLCanvasElement>(null), W = 210, H = W * MAP_H / MAP_W; // 그리는 자리의 기준 크기. 실제 크기는 화면 너비를 따라 커진다 (hud.css --mini-w)
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return;
    const d = 2 * (c.clientWidth || W) / W, cw = Math.round(W * d), ch = Math.round(H * d); if (c.width !== cw) { c.width = cw; c.height = ch; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H;
    g.strokeStyle = 'rgba(214,208,192,0.16)'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath();
    MAP.roads.forEach((_, r) => { for (let q = 250; q <= MAP_W - 250; q += 50) { const v = y(laneY(r, q)); if (q === 250) g.moveTo(x(q), v); else g.lineTo(x(q), v); } }); g.stroke();
    skywayMini(g, a, W, H); mirrorsMini(g, a, W, H);
    for (const q of BUSHES) { g.fillStyle = 'rgba(120,170,80,0.4)'; g.beginPath(); g.ellipse(x(q.x), y(q.y), x(q.rx), y(q.ry), 0, 0, 7); g.fill(); }
    g.imageSmoothingEnabled = true; g.drawImage(view.fog.mini, 0, 0, W, H); skywayMark(g, a, W, H); mirrorsMark(g, a, W, H);
    CAMPS.forEach((q, i) => { if (a.camps[i].left <= 0) return; g.fillStyle = '#e6c15a'; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.y), q.kind === 'giant' ? 4.5 : 2.8, 0, 7); g.fill(); });
    for (const s of ['player', 'enemy'] as const) { g.beginPath(); g.arc(x(HAVEN_POS[s].x), y(HAVEN_POS[s].y), 4.5, 0, 7); g.lineWidth = 2; g.strokeStyle = s === 'player' ? '#9fe0c0' : '#ff9a7d'; g.stroke(); }
    for (const c2 of [a.cores.player, a.cores.enemy]) { g.fillStyle = c2.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillRect(x(c2.pos.x) - 6, y(c2.pos.y) - 6, 12, 12); }
    for (const u of a.b.units) {
      const k = kindOf(a, u), col = u.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillStyle = col;
      if (k === 'beast' || !seen(a, 'player', u)) continue;
      if (k === 'tower') { g.beginPath(); g.moveTo(x(u.pos.x), y(u.pos.y) - 7); g.lineTo(x(u.pos.x) + 6, y(u.pos.y) + 5); g.lineTo(x(u.pos.x) - 6, y(u.pos.y) + 5); g.fill(); }
      else if (isRisen(a.info.get(u.uid))) { g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 4.5, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#e6c15a'; g.stroke(); }
      else if (k !== 'hero') g.fillRect(x(u.pos.x) - 1.2, y(u.pos.y) - 1.2, 2.4, 2.4);
    }
    // 관문: 차지할 자리와 적장
    if (a.gate?.pos) { g.beginPath(); g.arc(x(a.gate.pos.x), y(a.gate.pos.y), x(ZONE_R), 0, 7); g.lineWidth = 2; g.strokeStyle = a.gate.held === 'player' ? '#58b7ff' : a.gate.held === 'enemy' ? '#ff6a4d' : '#ffe08a'; g.stroke(); }
    if (a.gate?.chief !== undefined) { const u = bodyOf(a, a.heroes[a.gate.chief]); if (u && seen(a, 'player', u)) { g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 8, 0, 7); g.lineWidth = 2; g.strokeStyle = '#ffe08a'; g.stroke(); } }
    // 신호를 보낸 자리
    if (a.order && a.b.time - a.order.at < (a.order.kind === 'here' && a.order.who.length ? SIGNALS.here.sec : 3) && a.order.until > a.order.at) { const w = (a.b.time * 1.4) % 1; g.beginPath(); g.arc(x(a.order.pos.x), y(a.order.pos.y), 4 + w * 12, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(255,224,138,${1 - w})`; g.stroke(); }
    // 대턱 거수가 나오기 직전과 막 나왔을 때 그 자리를 알린다
    CAMPS.forEach((q, i) => { if (q.kind !== 'giant') return; const c = a.camps[i], left = c.at - a.b.time; if (!(c.left <= 0 && left <= CRAWL.warn && left > -1) && !a.b.units.some((u) => { const n = a.info.get(u.uid); return n?.camp === i && a.b.time - (n.crawl ?? -99) < 6; })) return; const w = (a.b.time * 1.6) % 1; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.y), 5 + w * 12, 0, 7); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,150,210,${1 - w})`; g.stroke(); });
    // 공격받는 우리 건물은 깜빡인다
    for (const u of [...a.b.units, a.cores.player]) { const k = kindOf(a, u); if (u.side !== 'player' || u.hp <= 0 || (k !== 'tower' && k !== 'core') || a.b.time - (u.hurtAt ?? -9) > 1.5) continue; const w = (a.b.time * 2.2) % 1; g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 6 + w * 7, 0, 7); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,96,70,${1 - w})`; g.stroke(); }
    for (const h of [...a.heroes].reverse()) {
      const u = bodyOf(a, h); if (!u || !seen(a, 'player', u)) continue;
      const px = x(u.pos.x), py = y(u.pos.y);
      // 나: 빛깔만으로 가리지 않게 테를 두껍게 하고 위에 꼭지를 단다. 지도 위쪽 끝에서는 꼭지가 잘리므로 아래에 단다
      if (h.me) { const s = py < 14 ? -1 : 1; g.beginPath(); g.moveTo(px, py - s * 13); g.lineTo(px + 5, py - s * 6); g.lineTo(px - 5, py - s * 6); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = 'rgba(8,10,12,0.9)'; g.stroke(); g.beginPath(); g.arc(px, py, 8, 0, 7); g.fillStyle = 'rgba(8,10,12,0.9)'; g.fill(); g.beginPath(); g.moveTo(px, py - s * 13); g.lineTo(px + 5, py - s * 6); g.lineTo(px - 5, py - s * 6); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); g.beginPath(); g.arc(px, py, 4, 0, 7); g.fillStyle = '#7be08a'; g.fill(); continue; }
      g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fillStyle = h.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
    }
  });
  return <canvas ref={ref} className="ar-mini" aria-label="전장 지도" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); look(e); }} onPointerMove={(e) => { if (view.glance) look(e); }} onPointerUp={() => { view.glance = null; }} onPointerCancel={() => { view.glance = null; }} />;
}

/** 이름표가 비켜 설 칸과 단추 */
const PANES = '.ar-mini, .ar-allies, .ar-me, .ar-band, .ar-dead, .ar-pas, .ar-skill, .ar-atk, .ar-errand, .ar-sign > button, .ar-siege, .sb, .hc';
export function Allies({ a, view }: { a: ArenaState; view: ArenaView }) {
  const el = useRef<HTMLUListElement>(null);
  // 화면에 놓인 칸과 단추의 자리를 전장에 알려, 이름표와 괴수 글이 그 밑에 깔리지 않게 한다. 단추는 손과 설정에 따라 자리가 바뀌므로 1초마다 다시 잰다
  useEffect(() => {
    const l = el.current!, home = l.closest('.ar-match') ?? l.parentElement!;
    const look = () => { const o = l.offsetParent?.getBoundingClientRect(), ox = o?.left ?? 0, oy = o?.top ?? 0; view.corner = [...home.querySelectorAll(isPhone() ? `${PANES}, .ar-menu` : PANES)].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4).map((r) => ({ x0: r.left - ox, y0: r.top - oy, x1: r.right - ox, y1: r.bottom - oy })); };
    look(); const t = setInterval(look, 1000), eye = new ResizeObserver(look); eye.observe(home); eye.observe(l); return () => { clearInterval(t); eye.disconnect(); view.corner = []; };
  }, [view]);
  return (
    <ul className="ar-allies" ref={el}>
      {a.heroes.filter((h) => h.side === 'player' && !h.me).map((h) => {
        const u = bodyOf(a, h), left = Math.ceil(h.respawnAt - a.b.time);
        return <li key={h.id} className={u ? '' : 'down'}><img src={face(h.def.key)} alt={h.def.name} draggable={false} /><b>{h.level}</b>{u ? <i><u style={{ transform: `scaleX(${Math.round(u.hp / u.stats.maxHp * 200) / 200})` }} /></i> : <em>{Math.max(0, left)}</em>}</li>;
      })}
    </ul>
  );
}

/** 우리 편 신호: 단추(손으로 할 때는 스킬 위, 자판으로 할 때는 초상 옆)를 누르면 다섯 가지가 펼쳐진다. 「여기로」는 지도나 땅에서 자리를 한 번 더 누른다 */
export function Signals({ a, pc, view }: { a: ArenaState; pc: boolean; view: ArenaView }) {
  const [open, setOpen] = useState(false), wait = a.order && a.b.time - a.order.at < SIGNAL_CD;
  const box = useRef<HTMLDivElement>(null); useTapOut(box, () => { sfx.ui('back'); setOpen(false); }, open);
  useEffect(() => { if (!open) return; const id = setTimeout(() => setOpen(false), 8000); return () => clearTimeout(id); }, [open]);
  const pointing = view.pointing; useEffect(() => { if (!pointing) return; const id = setTimeout(() => { view.pointing = false; }, 10000); return () => clearTimeout(id); }, [pointing, view]);
  useEffect(() => () => { view.pointing = false; }, [view]);
  const send = (e: PE<HTMLDivElement>) => {
    view.pointing = false; if (e.button === 2) return;
    const r = e.currentTarget.parentElement?.querySelector('.ar-mini')?.getBoundingClientRect(), on = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const p = on ? { x: (e.clientX - r.left) / r.width * MAP_W, y: (e.clientY - r.top) / r.height * MAP_H } : view.worldAt({ x: e.clientX, y: e.clientY }); if (p) signal(a, 'here', p);
  };
  return (
    <>
    {pointing && <div className="ar-point" onPointerDown={send} onContextMenu={(e) => e.preventDefault()}><p>동료를 보낼 자리를 누르세요. 왼쪽 위 지도를 눌러도 됩니다. <button onPointerDown={(e) => e.stopPropagation()} onClick={() => { sfx.ui('back'); view.pointing = false; }}>그만두기</button></p></div>}
    <div className="ar-sign" ref={box}>
      <button className={open ? 'ar-iron on' : 'ar-iron'} aria-expanded={open} disabled={!!wait} onClick={() => { sfx.ui(open ? 'back' : 'open'); setOpen(!open); }}>신호</button>
      {open && <div role="group" aria-label="우리 편에게 보낼 신호">{SIGNAL_KEYS.map((k) => <button key={k} onClick={() => { if (k === 'here') { sfx.ui('select'); view.pointing = true; } else signal(a, k); setOpen(false); }}><b>{SIGNALS[k].name}</b>{pc && <kbd>{SIGNALS[k].key}</kbd>}<small>{SIGNALS[k].note}</small></button>)}</div>}
    </div>
    </>
  );
}

/** 손으로 할 때 엄지 곁에 두는 단추 하나. 싸움터에서는 귀환, 살 수 있는 곳(쉼터)이나 쓰러져 있을 때는 상점이 된다 */
export function Errand({ a, onShop, onHome }: { a: ArenaState; onShop: () => void; onHome: () => void }) {
  const h = a.heroes[0], u = bodyOf(a, h), open = canShop(a, h) && (!u || atFountain(a, h)), rich = !!buyable(a, h);
  if (!open && !u) return null;
  return (
    <button className={`ar-iron ar-errand${open ? ' shop' : ''}${rich ? ' rich' : ''}${h.recallAt ? ' go' : ''}${!open && coachOn() && homeWise(a, h) ? ' need' : ''}`} aria-label={open ? '상점' : '귀환'} onClick={open ? onShop : onHome}>
      {!open && <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden><path d="M2 3h20v3.5H2zM4.5 8h3L9 21H3zM16.5 8h3L21 21h-6zM9.8 21a2.2 2.2 0 014.4 0z" /></svg>}
      {h.recallAt ? `${Math.ceil(h.recallAt - a.b.time)}초` : open ? '상점' : '귀환'}
    </button>
  );
}

/** 적 포탑이나 본진이 내 사거리에 들어오면 뜨는 단추 (siege.ts). 누르면 손을 떼도 그 건물만 친다 */
export function Siege({ a, view }: { a: ArenaState; view: ArenaView }) {
  const t = view.work; if (!t || a.winner || !bodyOf(a, a.heroes[0])) return null;
  const name = kindOf(a, t) === 'core' ? '본진' : '포탑';
  return (
    <button className={`ar-iron ar-siege${view.siege ? ' on' : ''}`} aria-pressed={view.siege} aria-label={`${name}부터 치기`} onPointerDown={() => { sfx.ui('select'); view.pressSiege(); }}>
      <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden><path d="M5 3h3.4v2h2V3h3.2v2h2V3H19v6l-2.5 2L18 21h-4v-4h-4v4H6l1.5-10L5 9z" /></svg>
      {view.siege ? '치는 중' : name}<kbd>T</kbd>
    </button>
  );
}

function Feed({ a }: { a: ArenaState }) {
  return <ul className="ar-feed" aria-live="polite">{a.feed.slice(-3).map((f) => <li key={f.key} className={`${f.side ?? ''}${f.big ? ' big' : ''}`}>{f.text}</li>)}</ul>;
}

export const BUFF = { shell: { icon: 'ar_carapace', word: '방어 강화' }, acid: { icon: 'urs_acidBog', word: '공격 강화' }, giant: { icon: 'ksh_rend', word: '거수의 힘' } } as const;

/** 사격의 눈금 수 */ const NOTCHES = CLASS_RULE.marksman.hits;
/** 내 영웅: 체력·경험치·얻은 힘·골드·가진 아이템. 상점과 귀환 단추는 자판·마우스로 할 때만 둔다. 손으로 할 때는 엄지 곁의 단추(Errand)가 맡고, 가방 줄을 누르면 상점을 구경한다 */
export function Me({ a, pc, onShop, onHome }: { a: ArenaState; pc: boolean; onShop: () => void; onHome: () => void }) {
  const h = a.heroes[0], u = bodyOf(a, h), max = h.level >= topLevel(a), now = a.b.time;
  const last = useRef(0); if (u) last.current = u.stats.maxHp; // 쓰러져 있는 동안에도 최대 체력은 보인다
  const hp = u ? Math.ceil(u.hp) : 0, full = u?.stats.maxHp ?? (last.current || heroHp(h));
  const rich = !!buyable(a, h), open = canShop(a, h);
  const buffs = (Object.keys(BUFF) as Array<keyof typeof BUFF>).filter((k) => h.buffs[k] > now);
  const [hint, hintOn, hintOff] = useHint<'own' | keyof typeof BUFF>(), on = classOn(a, h), pips = h.def.cls === 'marksman' ? h.trait.pips : undefined, trait = CLASSES[h.def.cls].trait;
  const down = !u; useEffect(() => { if (down) hintOff(); }, [down, hintOff]); // 쓰러지면 설명을 거둔다. 쓰러짐 창과 겹치지 않고, 되살아났을 때 다시 뜨지도 않게
  const shown = u && hint && (hint.k === 'own' || buffs.includes(hint.k)) ? hint : null;
  return (
    <div className="ar-me" style={vars({ '--hero': h.def.color })}>
      {shown && <Lore h={h} what={shown.k} on={on} left={shown.k === 'own' ? 0 : Math.ceil(h.buffs[shown.k] - now)} up={buffs.length > 0} end={pc ? '' : shown.pin ? '다른 곳을 누르면 닫힙니다.' : '손을 떼면 닫힙니다.'} />}
      {buffs.length > 0 && <ul className="ar-buffs">{buffs.map((k) => <li key={k}><button aria-label={`${BUFF[k].word}, ${BEASTS[k].buff}`} {...hintOn(k)}><SkillIcon id={BUFF[k].icon} size={30} /><span>{BUFF[k].word} <b>{Math.ceil(h.buffs[k] - now)}초</b></span></button></li>)}</ul>}
      <Spoils a={a} />
      <Crossing a={a} />
      <DuskBar a={a} />
      <AnnalBar a={a} />
      <RowBar a={a} />
      <SurgeBar a={a} />
      {h.level > 1 && now - h.levelAt < 0.6 && <u key={h.level} className="ar-lvup" />}
      <img src={face(h.def.key)} alt={h.def.name} draggable={false} />
      <div className="ar-bars">
        <p><b><Pop v={h.level} up={0}>레벨 {h.level}</Pop><button className={on ? 'ar-trait on' : 'ar-trait'} aria-label={`${trait} 설명 보기. ${pips === undefined ? '' : `눈금 ${NOTCHES}개 가운데 ${pips}개. `}지금 ${on ? '켜짐' : '꺼짐'}`} style={vars({ '--k': CLASSES[h.def.cls].color })} {...hintOn('own')}><span><Mark k={h.def.cls} size={15} />{trait}{pips !== undefined && <i className="ar-notch" aria-hidden="true">{Array.from({ length: NOTCHES }, (_, k) => <s key={k} className={k < pips ? 'on' : undefined} />)}</i>}</span></button></b><span className="ar-kda" aria-label={`처치 ${h.kills}, 쓰러짐 ${h.deaths}, 도움 ${h.assists}`}><small>처치</small><Pop v={h.kills} up={0}>{h.kills}</Pop><small>쓰러짐</small>{h.deaths}<small>도움</small><Pop v={h.assists} up={0}>{h.assists}</Pop></span></p>
        <div className={now - (u?.hurtAt ?? -9) < 0.35 ? 'hp hit' : 'hp'} data-low={u && hp < full * LOW ? '' : undefined}><s style={{ transform: `scaleX(${hp / full})` }} /><i style={{ transform: `scaleX(${hp / full})` }} /><span><Pop v={hp} down={full * 0.05}>{hp} / {Math.round(full)}</Pop></span></div>
        <div className="xp"><i style={{ transform: `scaleX(${max ? 1 : h.xp / xpNeed(h.level)})` }} /></div>
        <button className="ar-packs" aria-label={`가방, ${Math.floor(h.gold)} 골드. 누르면 상점을 ${open ? '엽니다' : '구경합니다'}`} onClick={onShop}><span className="ar-bag">{Array.from({ length: SLOTS }, (_, k) => <span key={k}>{h.items[k] && <ItemPic key={h.items[k]} id={h.items[k]} honed={h.honed} size={ICON} />}{waitOf(a, h, h.items[k]) > 0 && <i>{waitOf(a, h, h.items[k])}</i>}</span>)}</span>{!pc && <b className={rich ? 'rich' : undefined}><Pop v={h.gold} up={24}>{coin(h.gold)} 골드</Pop></b>}</button>
      </div>
      {pc && <div className="ar-act">
        <button className={rich ? (open ? 'can' : 'want') : ''} onClick={onShop}><span>상점 <kbd>P</kbd></span><small><Pop v={h.gold} up={24}>{coin(h.gold)} 골드</Pop></small></button>
        <button className={coachOn() && homeWise(a, h) ? 'need' : undefined} disabled={!u || atFountain(a, h)} onClick={onHome}><span>귀환 <kbd>B</kbd></span><small>{h.recallAt ? `${Math.ceil(h.recallAt - now)}초` : rich && !open ? `돌아가서 ${honeReady(a, h) ? '벼리기' : '사기'}` : '5초'}</small></button>
      </div>}
    </div>
  );
}

/** 병과의 힘 이름이 밝아지는 때 (trait.ts 의 traitNow 와 짝이 맞아야 한다) */
const LIT: Record<ClassKey, string> = {
  vanguard: '보호막을 두를 준비가 되었거나 두르고 있으면', bulwark: `반경 ${CLASS_RULE.bulwark.r} 안에 우리 영웅이 있으면`, hunter: '쫓을 적이 있으면',
  marksman: `눈금 ${NOTCHES}개가 다 차면`, controller: '표식이 남은 적이 있으면', support: '나나 가까운 우리 영웅의 체력이 줄어 있으면',
};
/** 내 영웅이 늘 지닌 힘(병과의 힘과 영웅의 힘), 또는 괴수를 쓰러뜨려 얻은 힘의 설명. 글은 영웅 고르기 화면과 같다 */
function Lore({ h, what, on, left, up, end }: { h: HeroSt; what: 'own' | keyof typeof BUFF; on: boolean; left: number; up: boolean; end: string }) {
  const c = CLASSES[h.def.cls], own = passiveOf(h.def);
  return (
    <div className={`ar-tip ar-lore${up ? ' up' : ''}`} role="tooltip" style={vars({ '--hero': h.def.color, '--k': c.color })}>
      {what === 'own' ? <>
        <h3><Mark k={h.def.cls} size={20} />{c.trait}<small>{c.name}의 고유한 힘</small><em className={on ? 'on' : ''}>{on ? '지금 켜짐' : '지금 꺼짐'}</em></h3>
        <p>{glue(c.desc)} {LIT[h.def.cls]} 이름이 병과 색으로 밝아집니다.</p>
        <h3>{own.name}<small>{own.named ? `${h.def.name}의 고유한 힘` : '영웅 소개'}</small></h3>
        <p>{glue(own.text)}</p>
      </> : <>
        <h3>{BUFF[what].word}<small>{left}초 남음</small></h3>
        <p>{josa(BEASTS[what].name, '을/를')} 쓰러뜨려 얻은 힘입니다. {BEASTS[what].buff}.</p>
      </>}
      {end && <p className="ar-tip-end">{end}</p>}
    </div>
  );
}

/** 체력이 얼마 안 남으면 가장자리가 붉어진다 */
export function Low({ a }: { a: ArenaState }) {
  const u = bodyOf(a, a.heroes[0]), r = u ? u.hp / u.stats.maxHp : 1;
  const k = lowGlow(r); // 붉은 동안에만 층을 붙들어 둔다. 체력이 바뀔 때마다 화면만 한 층이 생겼다 없어지면 그 위의 칸과 단추까지 모두 다시 칠해진다
  return <div className="ar-low" style={{ opacity: k, willChange: k > 0 ? 'opacity' : undefined }} />;
}

/** 화면 위쪽에 크게 띄우는 알림: 눈앞의 궁극기와 처치. 한 번에 둘까지. 궁극기 컷신을 켜 두면 궁극기는 컷신이, 꺼 두면 내 것은 큰 글자가 대신 알린다 */
function Calls({ a }: { a: ArenaState }) {
  const F = ({ h }: { h: HeroSt }) => <img className={h.side === 'player' ? 'us' : 'them'} src={face(h.def.key)} alt={h.def.name} />;
  return <div className="ar-calls" aria-live="polite">{a.calls.filter((c) => c.kind !== 'ult' || (!ultCut() && !a.heroes[c.hero].me)).slice(-2).map((c) => { const h = a.heroes[c.hero], o = c.other === undefined ? null : a.heroes[c.other]; return (
    <div key={c.key} className={`${c.kind} ${h.side === 'player' ? 'us' : 'them'}`} style={vars({ '--hero': h.def.color })}><F h={h} /><p><small>{c.kind === 'ult' ? `${h.def.name} 궁극기` : `${josa(h.def.name, '이/가')} ${josa(o!.def.name, '을/를')} 쓰러뜨림`}</small><b>{c.text}</b></p>{o && <F h={o} />}</div>); })}</div>;
}

/** 위쪽 가운데 알림들. 크기나 자리가 바뀔 때마다 놓인 자리를 화면에 알려 영웅 이름표가 밑에 깔리지 않게 한다 */
export function Notes({ a, view }: { a: ArenaState; view: ArenaView }) {
  const el = useRef<HTMLDivElement>(null), look = useRef(() => { /* 화면에 놓인 뒤에 정해진다 */ });
  useLayoutEffect(() => {
    const d = el.current!; look.current = () => { const w = d.offsetWidth / 2, x = d.offsetLeft, y = d.offsetTop, h = d.offsetHeight; view.note = h > 4 ? { x0: x - w, x1: x + w, y0: y, y1: y + h } : null; };
    const eye = new ResizeObserver(() => look.current()); eye.observe(d); return () => { eye.disconnect(); view.note = null; };
  }, [view]);
  // 안내를 펴거나 접고, 점수판을 여닫으면 크기는 그대로인 채 자리만 옮겨 가 위의 눈이 알아채지 못한다. 알림이 떠 있는 동안에는 화면을 다시 그릴 때마다 잰다
  useLayoutEffect(() => { if (a.feed.length || a.calls.length) look.current(); });
  return <div className="ar-notes" ref={el}><Feed a={a} /><Calls a={a} /></div>;
}

export function Dead({ h, a, pc, onFoe }: { h: HeroSt; a: ArenaState; pc: boolean; /** 나를 쓰러뜨린 영웅의 카드를 연다 */ onFoe: (h: HeroSt) => void }) {
  if (h.uid !== null || a.winner) return null;
  const list = deathReport(h).slice(0, 4), all = list.reduce((n, x) => n + x.dmg, 0) || 1, tip = deadTip(list), blow = lastBlow(a, h), foe = lastFoe(a, h);
  return <div className="ar-dead">{blow && <h3>{blow}</h3>}<p><b>{Math.max(0, Math.ceil(h.respawnAt - a.b.time))}</b><span>초 뒤 {a.drill ? '허수아비 앞에서' : '본진 쉼터에서'} 다시 나옵니다. {pc ? '화살표나 마우스로 끌면' : '왼쪽을 끌면'} 전장을 둘러봅니다</span></p>
    {list.length > 0 && <small>쓰러지기 전 10초 동안 받은 피해</small>}{list.length > 0 && <ul>{list.map((x) => <li key={x.name}>{x.who === null ? <FoePic name={x.name} /> : <img src={face(a.heroes[x.who].def.key)} alt="" />}<span>{x.who === null ? x.name : a.heroes[x.who].def.name}<small>{x.parts}</small></span><em><u style={{ width: `${x.dmg / all * 100}%` }} /></em><b>{x.dmg}</b></li>)}</ul>}
    {tip && <p className="dead-tip">{tip}</p>}
    {foe && <button className="hc-ask" onClick={() => onFoe(foe)}><span>{glue(FOE_TIPS[foe.def.key].watch)}</span><u>상대하는 법</u></button>}</div>;
}
