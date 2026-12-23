/** 아레나 화면: 원작 입체 그림 층(Battle3D)에 아레나 상태를 넘기고, 그 위에 체력 막대·조준선·피해 숫자를 덧그린다 */
import { sfx } from '../audio/sfx';
import { clampCamera } from '../engine/camera';
import { groundRingStyle } from '../engine/renderer';
import { spawnUnit } from '../engine/spawn';
import type { Camera, RenderOverlay, UnitState, Vec2, Viewport } from '../engine/types';
import type { Battle3D } from '../render3d/battle3d';
import { loadGfx } from '../store/gfx';
import { Citadel } from './citadel';
import { Props } from './props';
import { Scenery } from './scenery';
import { Grass } from './grass';
import { ARENA_MISSION, BASE_BREAKS, BUSHES, bushAt, BASE_NAME, MAP_H, MAP_W, baseStage } from './map';
import { armMotions } from './motions';
import { loadRig } from './hero/rig';
import { Den } from './hero/beasts';
import { loadTroops, Troops } from './hero/troops';
import { Troupe } from './hero/troupe';
import { cue, playCues } from './audio';
import { STEP, THEME, stepArena, towersLeft } from './sim';
import { autoAim, bodyOf, canCast, forgeOf, inReach, preyOf, PROOF, cast, dist, guarded, heroOf, inSky, kindOf, RECALL, recall, seen, stunned, unitOf, type ArenaState } from './rules';

/** 화면 가로에 담을 전장 폭(지도 px). 너무 좁으면 적이 안 보이고 너무 넓으면 손가락보다 작다. 멈춤 창에서 고른다 */
export const SIGHTS = { near: { name: '가까이', w: 1060 }, mid: { name: '보통', w: 1430 }, far: { name: '멀리', w: 1700 } } as const;
export type Sight = keyof typeof SIGHTS;
const SIGHT_KEY = 'astra-arena.sight';
export const savedSight = (): Sight => { try { const v = localStorage.getItem(SIGHT_KEY); return v === 'near' || v === 'far' ? v : 'mid'; } catch { return 'mid'; } };
/** 카논이 적은 증거와 다가오는 판결 */
const proofWord = (a: ArenaState, u: UnitState): string => { const p = a.info.get(u.uid)?.proof; return !p ? '' : p.due ? '판결' : a.b.time - p.at < PROOF.keep ? `증거 ${p.n}` : ''; };
const WILD = '#e6c15a', BLUE = '#58b7ff', RED = '#ff6a4d', MINE = '#7be08a';

/** exact: 마우스로 겨눈 자리 (가까워도 자동으로 노리지 않는다) */
export interface AimInput { slot: number; x: number; y: number; cancel: boolean; exact?: boolean }

export class ArenaView {
  cam: Camera = { x: 300, y: MAP_H / 2, zoom: 0.8 };
  vp: Viewport = { width: 1, height: 1, dpr: 1 };
  overlay: RenderOverlay = { selected: new Set(), dragBox: null, aim: null, markers: [] };
  paused = false;
  private sight: Sight = savedSight();
  private span: number = SIGHTS[this.sight].w;
  setSight(s: Sight): void { this.sight = s; try { localStorage.setItem(SIGHT_KEY, s); } catch { /* 이번만 */ } }
  aim: AimInput | null = null;
  /** 조이스틱·글쇠 (길이 0~1) */
  stick: Vec2 = { x: 0, y: 0 };
  attackHeld = false;
  /** 마우스가 있는 화면 자리, 오른쪽 클릭으로 가는 곳, 오른쪽 클릭으로 고른 적 (컴퓨터 조작, pc.ts) */
  mouse: Vec2 | null = null; walkTo: Vec2 | null = null; prey: number | null = null; private ping = { x: 0, y: 0, at: -9 };
  /** 짧게 눌러도 한 번은 치게 */
  private attackUntil = 0;
  onLost: (() => void) | null = null;
  private b3d: Battle3D | null = null;
  private raf = 0; private last = 0; private acc = 0; private real = 0; private fails = 0; private shook = 0;
  private top: CanvasRenderingContext2D;
  private subs = new Set<() => void>();
  /** 본진과 포탑 모형. uid 로 찾고, 무너진 뒤에도 잔해로 남는다 */
  private works: Array<{ uid: number; model: Citadel; max: number; cd?: number }> = [];
  private grass: Grass[] = [];
  private scene: Scenery | null = null;
  private troupe: Troupe | null = null;
  private props: Props | null = null;
  private hud = 0;
  private endAt = -1;

  constructor(public a: ArenaState, private canvas: HTMLCanvasElement) {
    this.top = canvas.getContext('2d')!;
  }

  async start(alive: () => boolean): Promise<void> {
    const gfx = loadGfx();
    const { Battle3D } = await import('../render3d/battle3d');
    // 뼈대를 못 읽으면 예전 모형으로 그린다
    try { const [rig, troops] = await Promise.all([loadRig(), loadTroops()]), fine = gfx === 'high' ? 1 : gfx === 'saver' ? 0.4 : 0.65, t = new Troupe(rig, fine, [new Troops(rig, troops), new Den(fine)]); t.stunned = (u) => stunned(this.a, u); t.moodOf = (u) => { const h = heroOf(this.a, u); return !h ? { size: 1, heat: 1, sink: 0 } : { size: 1 + 0.022 * forgeOf(h), heat: 1 + 0.12 * forgeOf(h), sink: h.hideUntil > this.a.b.time ? 1 : 0 }; }; t.tintOf = (u) => (u.side === 'player' ? 0x58b7ff : 0xff5a3c); await t.ready(this.a.heroes.map((h) => h.def.unitId)); this.troupe = t; } catch (e) { console.warn('[아레나] 새 영웅 모형을 못 읽음', e); }
    armMotions(this.troupe?.hooks);
    const b3 = await Battle3D.create(ARENA_MISSION, gfx === 'high' ? 'high' : gfx === 'saver' ? 'low' : 'normal');
    if (!alive()) { b3.dispose(); return; }
    this.b3d = b3;
    for (const u of [...this.a.b.units.filter((x) => kindOf(this.a, x) === 'tower'), this.a.cores.player, this.a.cores.enemy]) {
      const model = new Citadel(u.side, kindOf(this.a, u) === 'core' ? 'base' : 'tower', this.a.info.get(u.uid)?.tier === 2);
      this.works.push({ uid: u.uid, model, max: u.stats.maxHp }); b3.stand(model.root, u.pos.x, u.pos.y);
    }
    this.troupe?.enter(b3.world, this.a.heroes.map((h) => bodyOf(this.a, h)).filter((u): u is UnitState => !!u));
    b3.mood(1.16, 1.12, 1.25, 0.6); b3.capGlow(2.2, 0.36);
    this.props = new Props(b3); this.scene = new Scenery(b3); b3.stand(this.scene.root, 0, 0); this.scene.root.position.set(0, 0, 0);
    for (const g of BUSHES) { const m = new Grass(g, b3.unit); this.grass.push(m); b3.stand(m.root, g.x, g.y); }
    groundRingStyle.ally = BLUE;
    groundRingStyle.tint = (u) => (this.a.info.get(u.uid)?.kind === 'beast' ? WILD : null);
    Object.assign(b3.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    this.canvas.parentElement!.insertBefore(b3.canvas, this.canvas);
    this.resize();
    this.follow(1);
    // 처음 나오는 병사·망령을 미리 그려 두어 첫 공세 때 멈칫하지 않게 한다
    const warm = structuredClone(this.a.b);
    for (const [id, side, ctl] of [
      ['lgn_bulwarkGuard', 'player', 'allyAI'], ['v07_shockRifleman', 'player', 'allyAI'], ['icl_siegeWalker', 'player', 'allyAI'], ['cha_wraith', 'player', 'allyAI'],
      ['ug_shield', 'enemy', 'enemyAI'], ['ug_guard', 'enemy', 'enemyAI'], ['ug_lancer', 'enemy', 'enemyAI'], ['cha_wraith', 'enemy', 'enemyAI'],
      ['en_carapace', 'enemy', 'enemyAI'], ['en_spitter', 'enemy', 'enemyAI'], ['cd_maw', 'enemy', 'enemyAI'],
    ] as const) spawnUnit(warm, id, side, ctl, { x: 600, y: 500 });
    try { await b3.prewarm(warm, this.cam, this.vp, this.overlay, THEME); } catch (e) { console.warn('[아레나] 예열 실패', e); }
    b3.settle();
    if (!alive()) return;
    this.last = performance.now();
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      if (now - this.last < 1000 / 70) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void { cancelAnimationFrame(this.raf); this.troupe?.dispose(); for (const w of this.works) w.model.dispose(); for (const g of this.grass) g.dispose(); this.scene?.dispose(); this.props?.dispose(); groundRingStyle.tint = null; this.b3d?.dispose(); this.b3d?.canvas.remove(); this.b3d = null; }
  subscribe(fn: () => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(loadGfx() === 'saver' ? 1.5 : 2, window.devicePixelRatio || 1);
    this.vp = { width: r.width, height: r.height, dpr };
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.b3d?.resize(r.width, r.height, dpr);
  }

  /** 작은 지도를 누르고 있으면 보는 자리 */
  glance: Vec2 | null = null;
  private get mag(): number { return this.b3d?.viewMag ?? 1; }
  private follow(k: number, dt = 0): void {
    const me = bodyOf(this.a, this.a.heroes[0]);
    let to = me?.pos ?? { x: this.cam.x, y: this.cam.y };
    // 쓰러져 기다리는 동안에는 조이스틱으로 전장을 둘러본다
    if (!me && dt) to = { x: this.cam.x + this.stick.x * 950 * dt / k, y: this.cam.y + this.stick.y * 950 * dt / k };
    if (this.glance) to = this.glance;
    // 끝난 뒤에는 무너진 핵을 비춘다
    if (this.a.winner) to = this.a.cores[this.a.winner === 'player' ? 'enemy' : 'player'].pos;
    this.span += (SIGHTS[this.sight].w - this.span) * k;
    const zoom = Math.max(this.vp.width / this.span, this.vp.height / (this.span * 0.81)) / this.mag;
    this.cam = clampCamera({ x: this.cam.x + (to.x + (me && !this.glance && !this.a.winner ? 50 : 0) - this.cam.x) * k, y: this.cam.y + (to.y - this.cam.y) * k, zoom }, MAP_W, MAP_H, this.vp, this.b3d?.maxZoom ?? 2.4, this.mag);
  }

  goHome(): boolean { this.walkTo = null; this.prey = null; return recall(this.a, this.a.heroes[0]); }
  pressAttack(on: boolean): void { this.attackHeld = on; if (on) this.attackUntil = this.a.b.time + 0.35; }

  /** 짧게 누르면 알아서 적을 노린다 */
  quickCast(i: number): boolean {
    const h = this.a.heroes[0];
    return !!bodyOf(this.a, h) && cast(this.a, h, i, autoAim(this.a, h, i));
  }
  /** 이만큼(약 24px)보다 덜 끌었으면 손이 살짝 밀린 것으로 보고 자동 조준한다 */
  private loose(m: AimInput): boolean { return !m.exact && Math.hypot(m.x, m.y) < 0.28; }
  /** 화면 자리 → 싸움터 자리. 그리기 셈을 거꾸로 좁혀 간다 */
  worldAt(s: Vec2): Vec2 | null {
    const p = { x: this.cam.x, y: this.cam.y }, e = 20;
    for (let i = 0; i < 10; i++) {
      const c = this.at(p), x = this.at({ x: p.x + e, y: p.y }), y = this.at({ x: p.x, y: p.y + e }); if (!c || !x || !y) return null;
      const a = (x.x - c.x) / e, b = (y.x - c.x) / e, d = (x.y - c.y) / e, f = (y.y - c.y) / e, det = a * f - b * d, dx = s.x - c.x, dy = s.y - c.y; if (Math.abs(det) < 1e-9) return null;
      const lim = (v: number) => Math.max(-600, Math.min(600, v)); p.x += lim((dx * f - b * dy) / det); p.y += lim((a * dy - d * dx) / det);
      if (Math.abs(dx) + Math.abs(dy) < 0.5) break;
    }
    return { x: Math.max(0, Math.min(MAP_W, p.x)), y: Math.max(0, Math.min(MAP_H, p.y)) };
  }
  /** 마우스 밑의 적 */
  private under(): UnitState | null {
    if (!this.mouse) return null;
    let best: UnitState | null = null, near = 1;
    for (const u of preyOf(this.a, 'player')) {
      if (guarded(this.a, u) || !seen(this.a, 'player', u)) continue;
      const s = this.at(u.pos, kindOf(this.a, u) === 'hero' ? 0.9 : 0.6); if (!s) continue;
      const d = Math.hypot(s.x - this.mouse.x, (s.y - this.mouse.y) * 0.7) / (heroOf(this.a, u) ? 46 : 26 + u.radius * 0.5); if (d < near) { near = d; best = u; }
    }
    return best;
  }
  /** 오른쪽 클릭: 적이면 다가가 치고, 땅이면 그리로 걷는다. drag: 누른 채 끄는 중 */
  order(drag = false): void {
    if (!bodyOf(this.a, this.a.heroes[0]) || !this.mouse) return;
    if (drag && this.prey !== null) return;
    const t = drag ? null : this.under(); this.prey = t?.uid ?? null; this.walkTo = t ? null : this.worldAt(this.mouse);
    if (this.walkTo && !drag) this.ping = { ...this.walkTo, at: this.real };
  }
  /** 왼쪽 클릭: 가리킨 적이 있으면 그 적을 친다 */
  strikeAt(): void { this.walkTo = null; this.prey = this.under()?.uid ?? null; }
  /** 글쇠로 스킬 겨누기 시작 */
  aimAt(slot: number): boolean {
    const h = this.a.heroes[0]; if (!canCast(this.a, h, slot)) return false;
    this.aim = { slot, x: 0, y: 0, cancel: false, exact: true }; this.track(); return true;
  }
  private track(): void {
    const m = this.aim, u = bodyOf(this.a, this.a.heroes[0]); if (!m?.exact || !u || !this.mouse) return;
    const p = this.worldAt(this.mouse); if (!p) return;
    const r = Math.max(1, this.a.heroes[0].def.skills[m.slot].range), dx = (p.x - u.pos.x) / r, dy = (p.y - u.pos.y) / r, l = Math.max(1, Math.hypot(dx, dy)); m.x = dx / l; m.y = dy / l;
  }
  /** 컴퓨터 조작을 조이스틱 값으로 바꾼다 */
  private steer(): { move: Vec2; attack: boolean } {
    const a = this.a, me = a.heroes[0], u = bodyOf(a, me), attack = this.attackHeld || a.b.time < this.attackUntil, move = { ...this.stick };
    me.focus = null;
    if (!u) { this.walkTo = null; this.prey = null; return { move, attack }; }
    if (move.x || move.y) { this.walkTo = null; if (!attack) this.prey = null; }
    if (this.prey !== null) {
      const t = unitOf(a, this.prey); if (!t || guarded(a, t) || !seen(a, 'player', t)) { this.prey = null; return { move, attack }; }
      if (inReach(u, t)) { me.focus = t.uid; return { move, attack: true }; }
      if (move.x || move.y) return { move, attack };
      const d = dist(t.pos, u.pos) || 1; return { move: { x: (t.pos.x - u.pos.x) / d, y: (t.pos.y - u.pos.y) / d }, attack: false };
    }
    if (this.walkTo) { const d = dist(this.walkTo, u.pos); if (d < 10) this.walkTo = null; else return { move: { x: (this.walkTo.x - u.pos.x) / d, y: (this.walkTo.y - u.pos.y) / d }, attack }; }
    return { move, attack };
  }

  /** 끌어서 놓으면 조준한 곳으로 */
  aimPoint(): Vec2 | null {
    const u = bodyOf(this.a, this.a.heroes[0]);
    if (!u || !this.aim) return null;
    const r = this.a.heroes[0].def.skills[this.aim.slot].range;
    if (this.loose(this.aim)) { // 아직 안 끌었으면 자동으로 노릴 자리를 미리 보여 준다
      const p = autoAim(this.a, this.a.heroes[0], this.aim.slot), l = dist(p, u.pos), k = Math.min(1, r / Math.max(1, l));
      return { x: u.pos.x + (p.x - u.pos.x) * k, y: u.pos.y + (p.y - u.pos.y) * k };
    }
    return { x: u.pos.x + this.aim.x * r, y: u.pos.y + this.aim.y * r };
  }

  /** 규칙은 1초에 30번만 셈하므로, 바로 앞 자리를 적어 두고 그 사이를 이어 그린다. 그냥 그리면 걸을 때 두두둑 끊긴다 */
  private was = new Map<object, { x: number; y: number; f: number }>();
  private keep(): void {
    const b = this.a.b; this.was.clear();
    for (const u of b.units) this.was.set(u, { x: u.pos.x, y: u.pos.y, f: u.facing });
    for (const p of b.projectiles) this.was.set(p, { x: p.pos.x, y: p.pos.y, f: 0 });
    for (const e of b.effects) this.was.set(e, { x: e.pos.x, y: e.pos.y, f: 0 });
  }
  /** 이어 그릴 자리로 잠깐 옮긴다. 돌려준 함수를 부르면 되돌린다 (규칙이 보는 값은 바뀌지 않는다) */
  private glide(): () => void {
    const b = this.a.b, k = Math.min(1, this.acc / STEP), back: Array<() => void> = [], time = b.time;
    const slip = (o: { pos: Vec2 }) => {
      const w = this.was.get(o), p = o.pos; if (!w) return;
      const dx = p.x - w.x, dy = p.y - w.y;
      if ((!dx && !dy) || dx * dx + dy * dy > 60 * 60) return; // 건너뛴 자리는 잇지 않는다
      o.pos = { x: w.x + dx * k, y: w.y + dy * k }; back.push(() => { o.pos = p; });
    };
    for (const u of b.units) {
      slip(u);
      const w = this.was.get(u), f = u.facing; if (!w || w.f === f) continue;
      u.facing = w.f + Math.atan2(Math.sin(f - w.f), Math.cos(f - w.f)) * k; back.push(() => { u.facing = f; });
    }
    b.projectiles.forEach(slip); b.effects.forEach(slip);
    b.time += Math.min(this.acc, STEP); back.push(() => { b.time = time; });
    return () => { for (const r of back) r(); };
  }

  private tick(dt: number): void {
    const a = this.a, b = a.b, me = a.heroes[0];
    this.real += dt;
    if (!this.paused) {
      if (!me.ai) { const s = this.steer(); me.move = s.move; me.attack = s.attack; } this.track();
      this.acc += dt * (a.winner ? 0.5 : 1);
      let n = 0;
      while (this.acc >= STEP && n < 4) { this.keep(); stepArena(a); this.acc -= STEP; n++; }
      if (n === 4) this.acc = 0;
      if (a.winner && this.endAt < 0) { this.endAt = this.real; sfx.stopMusic(); sfx.jingle(a.winner === 'player'); }
      const back = this.glide(); this.follow(1 - Math.exp(-dt * 7), dt); back();
    }
    if (b.sounds.length) { const ev = b.sounds; b.sounds = []; sfx.playEvents(ev, { x: this.cam.x, y: this.cam.y, halfWidth: this.vp.width / 2 / (this.cam.zoom * this.mag) }); }
    const mine = bodyOf(a, me);
    if (!this.paused && mine && !a.winner && mine.hp < mine.stats.maxHp * 0.25 && b.time - me.lastHurt < 5) cue(a, 'lowHp', undefined, true);
    if (a.cues.length) { const c = a.cues; a.cues = []; playCues(c, { x: this.cam.x, y: this.cam.y, halfWidth: this.vp.width / 2 / (this.cam.zoom * this.mag) }, this.real); }
    // 어느 편이든 안쪽 포탑이 무너지면 음악을 조금 당긴다
    sfx.setTempo(towersLeft(a, 'player') === 0 || towersLeft(a, 'enemy') === 0 ? 1.08 : 1);
    // 여럿이 한꺼번에 터뜨리는 판이라 원작보다 화면 흔들림을 줄인다
    this.shook = b.shake; b.shake *= 0.35;
    if (!this.paused) this.moveWorks(dt);
    const back = this.glide();
    try {
      // 포탑은 따로 세운 모형이 대신하므로 병력 그림에서는 뺀다. 우리 편이 못 보는 적도 그리지 않는다
      const all = b.units, hid = this.b3d?.hidden; hid?.clear();
      b.units = all.filter((u) => { if (kindOf(a, u) === 'tower') return false; if (seen(a, 'player', u)) return true; hid?.add(u.uid); return false; });
      try { this.b3d?.render(b, this.cam, this.vp, this.overlay, THEME, this.real, null); this.troupe?.sweep(this.real); } finally { b.units = all; }
      this.draw();
      this.fails = 0;
    } catch (e) {
      if (++this.fails === 1) console.error('[아레나] 그리기 실패', e);
      if (this.fails > 30) { cancelAnimationFrame(this.raf); this.onLost?.(); }
    }
    back(); b.shake = this.shook;
    this.hud += dt;
    if (this.hud >= 0.1) { this.hud = 0; for (const f of this.subs) f(); }
  }

  private moveWorks(dt: number): void {
    const b3 = this.b3d; if (!b3) return;
    const me = bodyOf(this.a, this.a.heroes[0]), at = me ? bushAt(me.pos) : -1;
    this.grass.forEach((g, i) => g.update(this.real, i === at, dt)); this.scene?.update(this.real); this.props?.update(this.a.props, this.a.b.time, this.real);
    for (const w of this.works) {
      const c = w.model, u = unitOf(this.a, w.uid), o = c.root.position;
      if (u && u.hitFlash > 0.1) c.hit();
      if (u && u.cooldown > (w.cd ?? 0) + 0.3) c.fire();
      w.cd = u?.cooldown;
      c.update(u ? baseStage(u.hp, w.max) : 4, dt, this.real, (kind, x, y, z, k) => b3.puff(kind, o.x + x, o.y + y, o.z + z, k));
    }
  }

  /** 끝나고 몇 초 지났나 (결과 창을 띄울 때) */
  get endedFor(): number { return this.endAt < 0 ? -1 : this.real - this.endAt; }

  /* ───────────── 덧그림 ───────────── */

  private at(p: Vec2, h = 0): Vec2 | null { return this.b3d?.project(p.x, p.y, h) ?? null; }

  private poly(pts: Vec2[]): boolean {
    const g = this.top; let ok = false;
    g.beginPath();
    for (const p of pts) { const s = this.at(p); if (!s) return false; if (ok) g.lineTo(s.x, s.y); else { g.moveTo(s.x, s.y); ok = true; } }
    g.closePath();
    return ok;
  }
  private circle(c: Vec2, r: number): boolean {
    return this.poly(Array.from({ length: 40 }, (_, i) => ({ x: c.x + Math.cos(i / 40 * Math.PI * 2) * r, y: c.y + Math.sin(i / 40 * Math.PI * 2) * r })));
  }

  private draw(): void {
    const g = this.top, { width: W, height: H, dpr } = this.vp, a = this.a, me = a.heroes[0], mine = bodyOf(a, me);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.textBaseline = 'middle';

    // 적 포탑 사거리: 가까이 가면 붉은 고리. 나를 노리면 진해진다
    if (mine) for (const t of [...a.b.units, a.cores.enemy]) {
      if (t.side !== 'enemy' || t.hp <= 0) continue;
      const k = kindOf(a, t); if (k !== 'tower' && k !== 'core') continue;
      const R = t.stats.attackRange + t.radius + mine.radius, d = dist(t.pos, mine.pos);
      if (d > R + 190) continue;
      const hot = t.targetUid === mine.uid;
      if (this.circle(t.pos, R)) { g.strokeStyle = hot ? 'rgba(255,70,50,0.95)' : 'rgba(255,120,90,0.45)'; g.lineWidth = hot ? 3 : 1.6; g.stroke(); if (hot) { g.fillStyle = 'rgba(255,60,40,0.07)'; g.fill(); } }
      if (hot) { const p = this.at(t.pos, 5), q = this.at(mine.pos, 2); if (p && q) { g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.strokeStyle = 'rgba(255,80,60,0.6)'; g.lineWidth = 2; g.stroke(); } }
    }
    this.drawAim(mine);
    // 내가 노리는 적: 발밑 고리
    const mark = mine && unitOf(a, mine.targetUid);
    if (mine && mark && mark.side !== mine.side && seen(a, 'player', mark) && dist(mark.pos, mine.pos) < mine.stats.attackRange + mark.radius + 200 && this.circle(mark.pos, mark.radius + 9)) { g.strokeStyle = '#ffe08a'; g.lineWidth = 2.5; g.stroke(); }

    // 체력 막대: 병사 → 건물 → 영웅 순으로 (영웅이 맨 위)
    const list = [...a.b.units, a.cores.player, a.cores.enemy].filter((u) => u.hp > 0 && seen(a, 'player', u));
    const rank = (u: UnitState) => { const k = kindOf(a, u); return k === 'hero' ? 2 : k === 'tower' || k === 'core' ? 1 : 0; };
    list.sort((p, q) => rank(p) - rank(q) || p.pos.y - q.pos.y);
    for (const u of list) this.bar(u, W, H);

    g.textAlign = 'center';
    for (const p of a.popups) {
      const age = a.b.time - p.at, s = this.at(p.pos, 4);
      if (!s) continue;
      g.globalAlpha = Math.min(1, (1 - age) * 2.2);
      g.font = `700 ${p.big ? 20 : 15}px 'Pretendard Variable', Pretendard, sans-serif`;
      g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,12,14,0.8)';
      g.fillStyle = p.tone === 'deal' ? '#fff3d0' : p.tone === 'take' ? '#ff8a70' : p.tone === 'gold' ? '#ffd15c' : '#9df0a4';
      const y = s.y - 14 - age * 34, x = s.x + (p.tone === 'gold' ? 26 : 0);
      g.strokeText(p.text, x, y); g.fillText(p.text, x, y);
    }
    g.globalAlpha = 1;
    // 귀환: 발밑에 차오르는 고리
    if (mine && me.recallAt) { const s = this.at(mine.pos), k = 1 - (me.recallAt - a.b.time) / RECALL; if (s) { g.beginPath(); g.ellipse(s.x, s.y, 46, 26, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.strokeStyle = '#9adfff'; g.lineWidth = 5; g.stroke(); } }
  }

  private drawAim(u: UnitState | null): void {
    const age = (this.real - this.ping.at) / 0.45; if (age < 1 && this.circle(this.ping, 26 * (1 - age * 0.7))) { this.top.strokeStyle = `rgba(123,224,138,${1 - age})`; this.top.lineWidth = 3; this.top.stroke(); }
    const eye = this.prey !== null ? unitOf(this.a, this.prey) : null; if (eye && this.circle(eye.pos, eye.radius + 14)) { this.top.strokeStyle = 'rgba(255,106,77,0.9)'; this.top.lineWidth = 2.5; this.top.stroke(); }
    if (!this.aim || !u) return;
    const g = this.top, h = this.a.heroes[0], s = h.def.skills[this.aim.slot], ok = canCast(this.a, h, this.aim.slot) && !this.aim.cancel;
    const line = ok ? 'rgba(255,226,150,0.95)' : 'rgba(200,200,200,0.5)', fill = ok ? 'rgba(255,200,90,0.2)' : 'rgba(160,160,160,0.12)';
    if (this.circle(u.pos, s.range)) { g.strokeStyle = 'rgba(235,229,213,0.35)'; g.lineWidth = 1.5; g.stroke(); }
    if (s.aim === 'self') { if (this.circle(u.pos, s.size)) { g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 2.5; g.stroke(); } return; }
    const to = this.aimPoint()!;
    if (s.aim === 'point') { if (this.circle(to, s.size)) { g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 2.5; g.stroke(); } return; }
    const w = Math.atan2(to.y - u.pos.y, to.x - u.pos.x), c = Math.cos(w), n = Math.sin(w), k = s.size / 2, r = s.range;
    if (s.cone) {
      const half = s.size * Math.PI / 180, fan = Array.from({ length: 9 }, (_, i) => w - half + half * i / 4).map((q) => ({ x: u.pos.x + Math.cos(q) * r, y: u.pos.y + Math.sin(q) * r }));
      if (this.poly([{ ...u.pos }, ...fan])) { g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 2.5; g.stroke(); }
      return;
    }
    if (this.poly([{ x: u.pos.x - n * k, y: u.pos.y + c * k }, { x: u.pos.x - n * k + c * r, y: u.pos.y + c * k + n * r }, { x: u.pos.x + n * k + c * r, y: u.pos.y - c * k + n * r }, { x: u.pos.x + n * k, y: u.pos.y - c * k }])) {
      g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 2.5; g.stroke();
    }
  }

  private bar(u: UnitState, W: number, H: number): void {
    const g = this.top, a = this.a, k = kindOf(a, u), h = heroOf(a, u);
    const foot = this.at(u.pos); if (!foot || foot.x < -90 || foot.x > W + 90 || foot.y < -60 || foot.y > H + 160) return;
    const mid = this.b3d!.anchorOf(u), topY = foot.y - (foot.y - mid.y) * 2;
    const r = Math.max(0, u.hp / u.stats.maxHp), color = k === 'beast' ? WILD : h?.me ? MINE : u.side === 'player' ? BLUE : RED;
    if (k === 'hero' && h) {
      const w = 92, x = foot.x - w / 2, y = Math.max(8, topY - 20), sky = inSky(a, u);
      g.globalAlpha = sky ? 0.5 : 1;
      g.fillStyle = 'rgba(10,12,14,0.88)'; g.beginPath(); g.roundRect(x - 22, y - 3, w + 25, 17, 3); g.fill();
      if (h.me) { g.strokeStyle = '#ffe08a'; g.lineWidth = 1.5; g.stroke(); }
      g.fillStyle = color; g.fillRect(x, y, w * r, 11);
      // 체력 300마다 눈금
      g.fillStyle = 'rgba(8,10,12,0.65)';
      for (let v = 300; v < u.stats.maxHp; v += 300) g.fillRect(x + w * v / u.stats.maxHp, y, 1, 7);
      g.font = "700 13px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.fillStyle = '#fff';
      g.fillText(String(h.level), x - 11, y + 6);
      const word = stunned(a, u) ? '묶임' : a.b.time < u.slowUntil ? '느려짐' : h.recallAt ? '귀환 중' : h.hideUntil > a.b.time ? '매복' : h.side === 'player' && bushAt(u.pos) >= 0 && !a.vis.enemy.has(u.uid) ? '숨음' : proofWord(a, u) || (h.forge || h.nova ? `벼림 ${forgeOf(h)}` : '');
      g.font = "600 13px 'Pretendard Variable', Pretendard, sans-serif"; g.lineWidth = 3; g.strokeStyle = 'rgba(10,12,14,0.85)';
      const name = word ? `${h.def.name} · ${word}` : h.def.name;
      g.fillStyle = word ? '#ffd15c' : '#f3eee0'; g.strokeText(name, foot.x - 9, y - 12); g.fillText(name, foot.x - 9, y - 12);
      g.globalAlpha = 1;
      return;
    }
    if (k === 'tower' || k === 'core') {
      const core = k === 'core', w = core ? 190 : 96, lock = guarded(a, u);
      const y = Math.max(40, (this.at(u.pos, this.works.find((q) => q.uid === u.uid)?.model.top ?? 8)?.y ?? topY) - 14);
      g.fillStyle = 'rgba(10,12,14,0.85)'; g.beginPath(); g.roundRect(foot.x - w / 2 - 3, y - 3, w + 6, 14, 3); g.fill();
      g.fillStyle = lock ? '#8a8577' : color; g.fillRect(foot.x - w / 2, y, w * r, 8);
      g.fillStyle = 'rgba(8,10,12,0.8)'; for (const v of BASE_BREAKS) g.fillRect(foot.x - w / 2 + w * v - 1, y, 2, 8); // 무너지는 단계 눈금
      if (core) {
        g.font = "700 18px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.fillStyle = u.side === 'player' ? '#cfe9ff' : '#ffd2c4'; g.strokeStyle = 'rgba(10,12,14,0.85)'; g.lineWidth = 4;
        g.strokeText(BASE_NAME[u.side], foot.x, y - 16); g.fillText(BASE_NAME[u.side], foot.x, y - 16);
      }
      if (lock && !(core && u.side === 'player')) { const ty = core ? y + 22 : y - 12; g.font = "600 12px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.fillStyle = '#d6d0c0'; g.strokeStyle = 'rgba(10,12,14,0.85)'; g.lineWidth = 3; const t = u.side === 'enemy' ? '앞 포탑부터 부수세요' : '앞 포탑이 지키는 중'; g.strokeText(t, foot.x, ty); g.fillText(t, foot.x, ty); }
      return;
    }
    const w = k === 'beast' ? (u.radius > 30 ? 130 : 56) : k === 'siege' ? 44 : 32;
    g.fillStyle = 'rgba(10,12,14,0.75)'; g.fillRect(foot.x - w / 2 - 1, topY - 7, w + 2, 6);
    g.fillStyle = color; g.fillRect(foot.x - w / 2, topY - 6, w * r, 4);
  }

  /** 조준 놓기: 거의 안 끌었으면 알아서, 끌었으면 그 자리로 */
  release(): void {
    const m = this.aim; this.aim = null;
    if (!m || m.cancel) return;
    const h = this.a.heroes[0];
    if (this.loose(m)) { this.quickCast(m.slot); return; }
    const u = bodyOf(this.a, h); if (!u) return;
    const r = h.def.skills[m.slot].range;
    cast(this.a, h, m.slot, { x: u.pos.x + m.x * r, y: u.pos.y + m.y * r });
  }
}
