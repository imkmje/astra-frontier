/**
 * 라훈의 그림. 규칙은 surge.ts (a.surges 와 영웅의 h.surge 를 읽기만 한다).
 * 발밑의 눈금 여덟 개로 읽는 기세, 번개를 끌고 날아가는 창, 발자국을 따라 땅에 남는 번개, 몸을 도는 번개 구슬과 벼락,
 * 고른 자리를 열두 번 꿰뚫는 번개 줄기. 몸은 번개로 흩어진 동안 보이지 않는다 (rahun.ts 의 창이 읽고 감춘다).
 * 색으로만 알리지 않는다: 적의 것은 붉고 고리에 톱니가 있으며, 우리 것은 푸르고 매끈하다. 빛(Light)은 켜지 않고 조각으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { pike, type SurgeMood } from './hero/rahun';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, dist, heroOf, seen, type ArenaState, type HeroSt } from './rules';
import { PACE, STRIDE, THUNDER, clapOf, runOf, scattered, spearAt, type Surge } from './surge';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, VOLT = 0x1c98ff, PALE = 0x5cc0ff, HOT = 0xf2fbff, DUST = 0x8d8678, SCAR = 0x0b1220;
/** 창 1미터가 화면에서 얼마인가 (라훈의 키 10.5 에 맞춘다) */
const PIKE = 5.6;

const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.5, 1, Math.hypot(x, z))]);
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
type P3 = [number, number, number];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class RahunFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<RahunFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'surge'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const solid = (rough: number, metal: number, glow = 0, q = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, vertexColors: true, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: q });
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()),
      mist: many(new THREE.PlaneGeometry(2, 2), spray(), 160, 9), glow: many(soot(), flat(true), 160, 11), spark: many(streak(), flat(true), 1500, 12),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 80, 0), pike: many(pike(), solid(0.42, 0.5, 0x2a1c14, 0.7), 8, 0),
    };
    G.pike.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  private ring(pos: Vec2, side: Side, r: number): Decal { const G = this.G, q = this.hue(side, VOLT); return layDecal(this.root, this.st, pos, r, 0.16, [[G.murk, veil(SCAR)], [G.rim, light(q, 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(q, 0, 2.8)]]); }
  private along(dx: number, dy: number, dz: number, up: THREE.Vector3): void { V1.set(dx, dy, dz).normalize(); V4.crossVectors(up, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; this.along(bx - ax, by - ay, bz - az, EYE); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  /** +z 를 앞으로 지은 것을 (dx,dy,dz) 쪽으로 놓는다 */
  private point(G: Crowd, x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number, c: number, fat = 1): void { this.along(dx, dy, dz, UP); X1.makeBasis(V4, V2, V1); E1.setFromRotationMatrix(X1); G.put(x, y, z, s * fat, s * fat, s, E1.x, E1.y, E1.z, c); }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 이어지는 마디: 줄의 끝이 옅어 사이가 뜨므로 앞뒤로 조금씩 겹친다 */
  private link(a: P3, b: P3, w: number, c: number): void { const k = 0.3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; this.seg(a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k, b[0] + d[0] * 0.1, b[1] + d[1] * 0.1, b[2] + d[2] * 0.1, w, c); }
  /** 꺾인 번개 한 줄. seed 가 바뀌면 모양이 바뀐다 */
  private volt(a: P3, b: P3, n: number, wild: number, w: number, c: number, seed: number): void {
    let p = a; for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : wild * Math.sin(PI * t) ** 0.5, q: P3 = [mix(a[0], b[0], t) + (rnd(seed + i * 3) - 0.5) * 2 * j, mix(a[1], b[1], t) + (rnd(seed + i * 3 + 1) - 0.5) * 2 * j, mix(a[2], b[2], t) + (rnd(seed + i * 3 + 2) - 0.5) * 2 * j]; this.link(p, q, w * 2.4, c); this.link(p, q, w * 0.8, HOT); if (i % 3 === 1 && i < n) this.seg(...q, q[0] + (rnd(seed + i) - 0.5) * wild * 3, q[1] - rnd(seed + i + 9) * wild * 1.6, q[2] + (rnd(seed + i + 4) - 0.5) * wild * 3, w * 0.9, c); p = q; }
  }
  /** 먼지와 불티, 튀는 돌 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, stones = false): void {
    if (t < 0 || t > 1.1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.18 + 0.22 * e) * (0.7 + 0.6 * rnd(i)), 0.55 * (1 - S(0.12, 0.95, t)), DUST, i); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.55 * (1 - t / 0.5), i % 3 ? c : HOT); }
    if (stones) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed + 1, sp = R * (0.7 + 0.9 * rnd(i + 3)), Y = (16 + 18 * rnd(i + 9)) * t - 38 * t * t; if (Y < -1) continue; const s = (0.5 + 0.7 * rnd(i + 6)) * (1 - S(0.8, 1.1, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Y, z + Math.sin(w) * sp * t, s, s, s, t * 6 + i, t * 4, i, 0x7b766b); }
    const b = 1 - S(0, 0.24, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.9 * b, c); this.orb(x, y + 2, z, R * 0.4 * b, HOT); }
  }
  /** 땅에서 h 만큼 뜬 자리 */
  private at(p: Vec2, h: number): P3 { return [p.x * this.st.unit, this.y(p.x, p.y) + h, p.y * this.st.unit]; }
  /** 하늘에서 내리꽂는 벼락 한 줄기: 굵게 번쩍이고 가늘게 스러진다 */
  private strike(x: number, y: number, z: number, high: number, t: number, w: number, c: number, seed: number): void {
    if (t < 0 || t > 0.42) return; const k = (1 - S(0.06, 0.42, t)) * (0.75 + 0.25 * Math.sin(t * 90)), s = seed + Math.floor(t * 18) * 31; this.volt([x + (rnd(seed) - 0.5) * high * 0.35, y + high, z - high * 0.1], [x, y, z], 8, 1.7, w * k, c, s);
  }
  /** 땅을 기어 나가는 번개 가닥 */
  private crawl(pos: Vec2, R: number, t: number, n: number, seed: number, c: number): void {
    const g = 1 - (1 - C01(t / 0.16)) ** 2, k = 1 - S(0.2, 0.75, t); if (k < 0.03 || t < 0) return; const s = seed + Math.floor(t * 16) * 17;
    for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(seed + i) * 0.6; let p = pos; for (let j = 1; j <= 4; j++) { const v = w + (rnd(s + i * 7 + j) - 0.5) * 0.5, l = R * g * j / 4, q = { x: pos.x + Math.cos(v) * l, y: pos.y + Math.sin(v) * l }; this.link(this.at(p, 0.6), this.at(q, 0.6), (1.5 - 0.25 * j) * k, c); this.link(this.at(p, 0.6), this.at(q, 0.6), (0.5 - 0.07 * j) * k, HOT); p = q; } }
  }

  /** 몸을 그릴 때마다: 질주와 기세, 흩어짐을 적어 둔다 (hero/rahun.ts 의 창이 읽는다) */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (h?.def.key !== 'rahun') return; const m = (root.userData.surge ??= { dash: 0, pace: 0, hide: 0 }) as SurgeMood, now = a.b.time; m.dash = runOf(a, h) ? 1 : 0; m.pace = h.surge.n / PACE.most;
    const p = scattered(a, h); m.hide = p && now > p.born + 0.12 && now < p.until - 0.03 ? 1 : 0;
  }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.surges.length && !a.heroes.some((h) => h.def.key === 'rahun')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.surges) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    for (const h of a.heroes) { if (h.def.key !== 'rahun' || !h.surge.n) continue; const u = bodyOf(a, h); if (u && u.hp > 0 && seen(a, 'player', u) && !scattered(a, h)) this.pace(h, u, now, real); }
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Surge): boolean { const r = Math.max(40, p.r); if (inView(this.a, { side: p.side, pos: p.pos, r } as never) || inView(this.a, { side: p.side, pos: p.to, r } as never)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return p.kind === 'run' && !!u && seen(this.a, 'player', u); }
  private make(p: Surge): Show { switch (p.kind) { case 'spear': return this.spear(p); case 'trail': return this.trail(p); case 'run': return this.run(p); case 'clap': return this.clap(p); case 'bolts': return this.bolts(p); case 'arc': return this.arc(p); } }

  /* ───────────── 기세 ───────────── */
  /** 발밑을 두른 눈금 여덟: 쌓인 만큼 밝다. 가득 차면 눈금이 이어져 돌고 다리에 번개가 감긴다 */
  private pace(h: HeroSt, u: UnitState, now: number, real: number): void {
    const x = u.pos.x, y = u.pos.y, c = this.hue(u.side, VOLT), n = h.surge.n, full = n >= PACE.most, r = u.radius + 11, pop = 1 - S(0, 0.3, now - h.surge.upAt), turn = full ? real * 2.4 : 0, at = (w: number, q: number): P3 => this.at({ x: x + Math.cos(w) * q, y: y + Math.sin(w) * q }, 0.55);
    for (let i = 0; i < n; i++) { const w = -PI / 2 + i / PACE.most * TAU + turn, e = 0.3, k = i === n - 1 ? 1 + pop : 1, m = at(w, r + 1.5); this.link(at(w - e, r), m, (full ? 0.95 : 0.75) * k, c); this.link(m, at(w + e, r), (full ? 0.95 : 0.75) * k, c); if (full) this.link(at(w - e * 0.6, r), m, 0.3, HOT); }
    const beat = Math.floor(real * 12), X = x * this.st.unit, Z = y * this.st.unit, Y = this.y(x, y), m = full ? (this.lite ? 2 : 4) : n >= 4 ? 1 : 0;
    for (let i = 0; i < m; i++) { const s = beat + i * 19 + u.uid, w = rnd(s) * TAU, q = 1.1 + 0.7 * rnd(s + 1); this.volt([X + Math.cos(w) * q, Y + 0.5, Z + Math.sin(w) * q], [X + Math.cos(w + 1.6) * q, Y + 2 + 3 * rnd(s + 2) * n / 8, Z + Math.sin(w + 1.6) * q], 2, 0.4, 0.16 + 0.08 * Number(full), c, s); }
  }

  /* ───────────── 스킬 ───────────── */
  /** 투창: 날아가는 창 뒤로 번개가 끌린다. 다 날아간 창은 번개로 풀려 손으로 되돌아온다 */
  private spear(p: Surge): Show {
    const c = this.hue(p.side, VOLT), C = Math.cos(p.dir), N = Math.sin(p.dir), L = dist(p.pos, p.to), foe = p.side !== 'player', spot = (l: number, off = 0): Vec2 => ({ x: p.pos.x + C * l - N * off, y: p.pos.y + N * l + C * off });
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = now - p.at, l = spearAt(this.a, p), e = p.gone ? now - p.gone : -1, k = 1 - S(0, 0.35, e), beat = Math.floor(real * 20); if (p.gone && p.gone < p.at) return;
      // 나아갈 길의 두 옆선: 어디까지 닿는지 보인다
      for (const s of [1, -1]) { const step = foe ? 22 : 44, n = Math.ceil(L / step); let q: P3 | null = null; for (let i = 0; i <= n; i++) { const r = this.at(spot(Math.min(L, i * step), s * (p.r - (foe && i % 2 ? 8 : 0))), 0.5); if (q) this.link(q, r, 0.42 * k * (i * step > l ? 1 : 0.5), c); q = r; } }
      if (t < 0) return; const H = 6.4, tip = this.at(spot(l), H);
      if (e < 0) { const q = this.at(spot(l - 9), H); this.point(this.G.pike, q[0], q[1], q[2], C, 0, N, PIKE, 0xffffff, 1.35); this.orb(tip[0], tip[1], tip[2], 3.2, c); this.orb(tip[0], tip[1], tip[2], 1.3, HOT); for (let i = 0; i < 2; i++) this.volt(this.at(spot(Math.max(0, l - 120 - 50 * i)), H), tip, 5, 1.1, 0.42, c, beat + i * 9); for (let i = 0; i < 5; i++) { const o = (rnd(beat + i) - 0.5) * p.r * 1.3; this.seg(...this.at(spot(Math.max(0, l - 110), o), 2 + 8 * rnd(i + beat)), ...this.at(spot(l - 20, o * 0.6), 4 + 4 * rnd(i + beat)), 0.45, PALE); } }
      else { this.burst(tip[0], tip[1] - 3, tip[2], 4.5, e, 6, p.id, c); const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && e < 0.22) this.volt(this.at(u.pos, 6), tip, 8, 1.8, 0.45 * (1 - e / 0.22), c, beat); }
      for (const [id, when] of p.hits) { const q = now - when; if (q < 0 || q > 0.4) continue; const u = this.a.b.units.find((v) => v.uid === id); if (u) { const o = this.at(u.pos, 4.5); this.burst(o[0], o[1], o[2], 3.6, q, 5, id, c); } }
    } };
  }
  /** 번개 걸음: 밟고 지나간 자리에 남는 번개. 칠 때마다 밝아진다 */
  private trail(p: Surge): Show {
    const c = this.hue(p.side, VOLT), L = dist(p.pos, p.to), C = Math.cos(p.dir), N = Math.sin(p.dir), foe = p.side !== 'player', spot = (l: number, off = 0): Vec2 => ({ x: p.pos.x + C * l - N * off, y: p.pos.y + N * l + C * off });
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = now - p.born, k = 1 - S(0, 0.35, now - (p.gone || p.until)), grow = C01(t / 0.1); if (k < 0.02) return; const ph = fr(t / STRIDE.every), hit = t > 0.2 ? 1 - S(0, 0.45, ph) : 1, beat = Math.floor(real * 13);
      const n = Math.max(2, Math.ceil(L / (foe ? 15 : 30))); for (const s of [1, -1]) { let q: P3 | null = null; for (let i = 0; i <= n; i++) { const r = this.at(spot(L * grow * i / n, s * (p.r - (foe && i % 2 ? 9 : 0))), 0.5); if (q) this.link(q, r, 0.6 * k, c); q = r; } }
      const m = Math.max(2, Math.round(L / 34)); for (let j = 0; j < 2; j++) { let q = spot(0); for (let i = 1; i <= m; i++) { const r = spot(L * grow * i / m, i === m ? 0 : (rnd(beat + i * 5 + j * 50) - 0.5) * p.r * 1.3); this.link(this.at(q, 0.8), this.at(r, 0.8), (0.55 + 0.9 * hit) * k, c); this.link(this.at(q, 0.8), this.at(r, 0.8), (0.18 + 0.3 * hit) * k, HOT); q = r; } }
      for (let i = 0; i < m; i++) { const s = beat + i * 23; if (rnd(s) > 0.3 + 0.6 * hit) continue; const v = spot(L * grow * (i + 0.5) / m, (rnd(s + 1) - 0.5) * p.r), a = this.at(v, 0.5); this.volt(a, [a[0] + (rnd(s + 2) - 0.5) * 3, a[1] + 2 + 3.5 * hit, a[2] + (rnd(s + 3) - 0.5) * 3], 3, 0.5, 0.28 * k, c, s); }
      // 떠난 자리에서 닿은 자리까지 한 번에 그어지는 굵은 줄기
      if (t < 0.3) { const q = 1 - S(0.04, 0.3, t); this.volt(this.at(p.pos, 5), this.at(spot(L * grow), 5), 6, 1.6, 0.95 * q, c, beat); for (const o of [-9, 0, 9]) this.seg(...this.at(spot(0, o), 3 + Math.abs(o) * 0.5), ...this.at(spot(L * grow, o * 0.5), 5), 1.2 * q, PALE); const e = this.at(p.pos, 1), f = this.at(p.to, 1); this.burst(e[0], e[1], e[2], 4, t, 6, p.id, c); this.burst(f[0], f[1], f[2], 4, t, 6, p.id + 3, c); }
    } };
  }
  /** 질주: 몸 둘레를 도는 번개 구슬이 모은 수를 보이고, 벼락이 칠 넓이가 따라다닌다 */
  private run(p: Surge): Show {
    const c = this.hue(p.side, VOLT), own = p.side === 'player', d = this.ring(p.pos, p.side, p.r), past: Array<{ x: number; y: number; t: number }> = [];
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      if (p.gone) { for (let i = 0; i < 4; i++) d.on(i, 0); return; } const U = this.st.unit, left = C01((p.until - now) / (p.until - p.born)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), beat = Math.floor(real * 16), last = left < 0.2 ? 0.5 + 0.5 * Math.sin(real * 26) : 0;
      d.move(p.pos); d.on(0, 0.1 + 0.035 * p.n); d.on(1, 0.3 + 0.06 * p.n + 0.3 * last); d.on(2, own ? 0.25 : 0.75, own ? 0.96 : 1); d.on(3, 0.34, Math.max(0.1, left)); // 안쪽 고리가 줄어드는 만큼 시간이 간다
      const was = past[past.length - 1]; if (!was || Math.hypot(was.x - p.pos.x, was.y - p.pos.y) > 7) past.push({ x: p.pos.x, y: p.pos.y, t: now }); while (past.length && now - past[0].t > 0.5) past.shift();
      for (const h of [1.2, 4.6, 7.4]) for (let i = 1; i < past.length; i++) { const k = 1 - (now - past[i].t) / 0.5, j = (rnd(beat + i * 3 + h) - 0.5) * 7; this.link(this.at({ x: past[i - 1].x + j, y: past[i - 1].y - j }, h), this.at({ x: past[i].x - j, y: past[i].y + j }, h), (h === 1.2 ? 1.2 : 0.7) * k, h === 4.6 ? PALE : c); }
      const R = 3.9; for (let i = 0; i < p.n; i++) { const w = real * 5 + i / Math.max(1, p.n) * TAU, q: P3 = [x + Math.cos(w) * R, y + 4.6 + 0.9 * Math.sin(w * 2 + i), z + Math.sin(w) * R]; this.orb(q[0], q[1], q[2], 1.7, c); this.orb(q[0], q[1], q[2], 0.75, HOT); this.link([x + Math.cos(w - 0.5) * R, q[1], z + Math.sin(w - 0.5) * R], q, 0.5, c); }
      const e = now - p.hitAt; if (e < 0.22) { const q = this.at(p.to, 4.5); this.volt([x, y + 5.5, z], q, 4, 0.9, 0.6 * (1 - e / 0.22), c, beat); this.burst(q[0], q[1], q[2], 2.8, e, 4, beat, c); }
    } };
  }
  /** 벼락: 모은 번개만큼 굵고 많은 줄기가 떨어지고, 땅으로 번개가 기어 나간다 */
  private clap(p: Surge): Show {
    const c = this.hue(p.side, VOLT), own = p.side === 'player', d = this.ring(p.pos, p.side, p.r), P = clapOf(p.n) / clapOf(8);
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      const t = now - p.born, U = this.st.unit, k = 1 - S(0.25, 1.0, t), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); d.on(0, 0.6 * k); d.on(1, 0.9 * k); d.on(2, 0.6 * k, own ? 0.96 : 1); d.on(3, 1 - S(0.05, 0.45, t), Math.max(0.05, 1 - (1 - C01(t / 0.22)) ** 3));
      this.strike(x, y, z, 34, t, 1.1 + 1.2 * P, c, p.id); for (let i = 0; i < p.n; i++) { const w = i / Math.max(1, p.n) * TAU + p.id, r = R * (0.45 + 0.3 * rnd(i + p.id)); this.strike(x + Math.cos(w) * r, this.y(p.pos.x, p.pos.y), z + Math.sin(w) * r, 24, t - 0.03 - 0.02 * i, 0.75, c, p.id + i * 13); }
      this.crawl(p.pos, p.r * 0.95, t, 6 + p.n, p.id, c); this.burst(x, y, z, R * (0.5 + 0.4 * P), t, 9 + p.n, p.id, c, true);
    } };
  }
  /** 벼락이 되어: 고른 자리를 둘러 열두 번 꿰뚫는 굵은 줄기. 지나온 줄은 잠시 남아 별 모양을 그리고, 끝에 한복판으로 내려꽂힌다 */
  private bolts(p: Surge): Show {
    const c = this.hue(p.side, VOLT), own = p.side === 'player', d = this.ring(p.pos, p.side, p.r), l = this.ring(p.pos, p.side, THUNDER.land);
    return { live: true, dispose: () => { d.dispose(); l.dispose(); }, draw: (now, real) => {
      const U = this.st.unit, t = now - p.born, e = p.gone ? now - p.gone : -1, down = p.gone > 0 && p.hitAt === p.gone, k = e < 0 ? S(0, 0.15, t) : 1 - S(0, 0.5, e), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), beat = Math.floor(real * 24);
      d.on(0, 0.42 * k); d.on(1, 0.9 * k); d.on(2, 0.7 * k, own ? 0.97 : 1); d.on(3, 0);
      const w = C01(t / (p.until - p.born)); l.on(0, e < 0 ? 0.35 * w : 0.5 * k); l.on(1, (0.25 + 0.6 * w) * k); l.on(2, own ? 0 : 0.5 * k); l.on(3, e < 0 ? 0.6 * w : down ? 1 - S(0.05, 0.45, e) : 0, e < 0 ? Math.max(0.05, 1 - w) : Math.max(0.05, 1 - (1 - C01(e / 0.2)) ** 3));
      // 떠난 자리: 몸이 번개로 풀려 솟는다
      if (t < 0.45) { const q = this.at(p.path[0], 0); this.strike(q[0], q[1], q[2], 30, t, 1.3, c, p.id); this.burst(q[0], q[1], q[2], 5, t, 8, p.id, c); }
      for (let i = 1; i < p.path.length; i++) {
        const q = now - (p.at + (i - 1) * THUNDER.every), f = 1 - S(0.06, 0.6, q); if (q < 0 || f < 0.02) continue; const a = p.path[i - 1], b = p.path[i], g = C01((q + 1 / 30) / 0.06), m = { x: mix(a.x, b.x, g), y: mix(a.y, b.y, g) }, h = 3.2 + 2.6 * rnd(i + p.id), big = 1 - S(0, 0.2, q);
        this.volt(this.at(a, h), this.at(m, h), 8, 2.2, 0.35 * f + 1.15 * big, c, i * 40 + (q < 0.25 ? beat : 0)); const C = Math.cos(Math.atan2(b.y - a.y, b.x - a.x)), N = Math.sin(Math.atan2(b.y - a.y, b.x - a.x));
        for (const s of [1, -1]) this.link(this.at({ x: a.x - N * s * THUNDER.half, y: a.y + C * s * THUNDER.half }, 0.5), this.at({ x: m.x - N * s * THUNDER.half, y: m.y + C * s * THUNDER.half }, 0.5), 0.75 * f, c); // 길의 너비
        if (q < 0.16) { const o = this.at(m, h); this.orb(o[0], o[1], o[2], 7 * big, c); this.orb(o[0], o[1], o[2], 3 * big, HOT); this.point(this.G.pike, o[0], o[1], o[2], C, 0, N, PIKE, 0xffffff, 1.35); } if (q < 0.3) { const o = this.at(b, 1); this.burst(o[0], o[1], o[2], 3.4, q, 4, i, c); }
      }
      if (down) { this.strike(x, y, z, 48, e, 3, c, p.id + 5); for (let i = 0; i < 3; i++) this.strike(x + Math.cos(i * 2.1) * 5, y, z + Math.sin(i * 2.1) * 5, 40, e - 0.03, 1.2, c, p.id + i * 7); this.crawl(p.pos, THUNDER.land * 0.98, e, 14, p.id, c); this.burst(x, y, z, THUNDER.land * U, e, 18, p.id, c, true); }
    } };
  }
  /** 가득 찬 기세가 곁의 적에게 튄다 */
  private arc(p: Surge): Show {
    const c = this.hue(p.side, VOLT); return { live: true, dispose: () => undefined, draw: (now, real) => { const t = now - p.born, k = 1 - S(0.06, 0.32, t); if (k < 0.03) return; const q = this.at(p.to, 4.5); this.volt(this.at(p.pos, 4.5), q, 5, 1.3, 0.7 * k, c, Math.floor(real * 22)); this.burst(q[0], q[1], q[2], 3, t, 5, p.id, c); } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); this.crowds = []; for (const o of this.own) o.dispose(); this.own = []; this.kit = null; this.root.removeFromParent(); }
}
