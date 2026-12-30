/**
 * 타래의 그림. 규칙은 tow.ts (a.tows 와 h.tow 를 읽기만 한다).
 * 날아가는 갈고리, 꼬인 줄(느슨하면 처지고 팽팽하면 굵고 곧다), 걸린 몸에 감긴 고리, 크게 도는 쇠뭉치, 줄을 맨 말뚝,
 * 땅을 기어 나간 줄이 똬리를 틀었다가 큰 갈고리들이 땅을 긁으며 한꺼번에 끌려오는 궁극기.
 * 색으로만 알리지 않는다: 우리 줄은 희고 세 가닥이 촘촘하며, 적의 줄은 붉고 두 가닥에 가시가 돋는다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import type { UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { M, spike, turn } from './hero/bits';
import { dye as paintAll } from './hero/props';
import { Cord, hookGeo, linkGeo } from './hero/tarae';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, unitOf, type ArenaState } from './rules';
import { Seats } from './seats';
import { spray } from './tidefx';
import { HAUL, STAKE, SWING, type Tow } from './tow';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff4a38, BRICK = 0xe0704c, PALE = 0xf6ecd4, HOT = 0xfff0d0, DUST = 0x8f7a64;
/** 타래의 1m 가 화면에서 얼마인가 · 줄의 굵기(반지름) */
const MAN = 5.1, THIN = 0.24, FAT = 0.36;

const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.92, 0, Math.sin(m) * 0.92); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 8).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 말뚝(키 1, 밑이 0): 끝이 뾰족한 철골에 쇠테 둘과 줄을 거는 고리 */
const post = () => paintAll([[0x4a4038, turn([[0.001, -0.35], [0.07, -0.1], [0.085, 0.02], [0.085, 0.9], [0.13, 0.92], [0.13, 1], [0.001, 1.01]], 8, 0.4)], [0xc08a2c, turn([[0.088, 0.66], [0.098, 0.67], [0.098, 0.75], [0.088, 0.76]], 8, 0.4)], [0x7a4428, turn([[0.088, 0.2], [0.1, 0.21], [0.1, 0.28], [0.088, 0.29]], 8, 0.4)], [0x2c2826, new THREE.TorusGeometry(0.1, 0.028, 6, 14), M([0.13, 0.56, 0], [PI / 2, 0, 0])], ...[0, 1, 2, 3].map((i): [number, THREE.BufferGeometry, THREE.Matrix4] => [0x5a5048, spike([[0, 0, 0], [0.12, 0.05, 0], [0.24, -0.06, 0]], 0.045, 1, 4), M([0, 0.03, 0], [0, i * PI / 2 + 0.4, 0])])]);
/** 남은 대수를 알리는 줄 한 바퀴 (말뚝의 키에 맞춘다) */
const wrapGeo = () => paintAll([[0xffffff, new THREE.TorusGeometry(0.115, 0.036, 6, 16).rotateX(PI / 2)]]);

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
type At = (u: number, o: THREE.Vector3) => THREE.Vector3;
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class TaraeFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<TaraeFx['build']> | null = null; private crowds: Crowd[] = []; private cords: Array<{ line: Cord; edge: Cord }> = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; /** 영웅마다 지금 몸의 모형 */ private dolls = new Seats<THREE.Object3D>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'tow'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const solid = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, ...o });
    // 줄: 꼬인 마디와, 그 둘레를 검게 감싸는 테. 눈밭에서도 용암 위에서도 줄이 배경에서 떨어져 보인다
    const dark = k(new THREE.MeshBasicMaterial({ color: 0x1c120c, side: THREE.BackSide, fog: false }));
    const cord = (barb: boolean, c: number, glow: number) => { const g = k(linkGeo(barb)), m = k(new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: 0.9, emissive: glow, emissiveIntensity: 0.45 })), n = this.lite ? 220 : 380, line = new Cord(m, n, g), edge = new Cord(dark, n, barb ? g : k(new THREE.CylinderGeometry(1.06, 1.06, 1.04, 7, 1, true).rotateX(PI / 2).translate(0, 0, 0.5))); for (const q of [line, edge]) { k(q.mesh); this.root.add(q.mesh); } this.cords.push({ line, edge }); return { line, edge }; };
    const G = {
      cord: [cord(false, 0xe2d6bc, 0x4a3e2c), cord(true, 0xe84630, 0x8a1408)], murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), teeth: k(teeth()),
      hook: many(hookGeo().clone(), solid({ emissive: 0x3a2c20, emissiveIntensity: 0.6 }), 24, 0), post: many(post(), solid({ emissive: 0x2a1c12, emissiveIntensity: 0.6 }), 8, 0), wrap: many(wrapGeo(), solid({ roughness: 0.9, metalness: 0 }), 32, 0), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 60, 0),
      gloom: many(soot(), flat(), 90, 4), mist: many(new THREE.PlaneGeometry(2, 2), spray(), 200, 9), glow: many(soot(), flat(true), 80, 11), spark: many(streak(), flat(true), 420, 12),
    };
    for (const c of [G.hook, G.post, G.rock]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  /** 화면 좌표의 땅 높이 */
  private yw(x: number, z: number): number { return this.st.heightAt(x, z) || 0; }
  private ring(pos: Vec2, r: number, own: boolean, c = BRICK, shade = 0x20140e): Decal { const G = this.G, q = own ? c : FOE; return layDecal(this.root, this.st, pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(own ? PALE : q, 0, own ? 1.3 : 2.2)], [own ? G.rim : G.teeth, light(q, 0, 2.2)], [G.hoop, light(q, 0, 1.7)]]); }
  private along(dx: number, dy: number, dz: number, up: THREE.Vector3): void { V1.set(dx, dy, dz).normalize(); V4.crossVectors(up, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, lay = false): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; this.along(bx - ax, by - ay, bz - az, lay ? UP : EYE); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  private puff(x: number, y: number, z: number, s: number, k: number, seed: number, c = DUST): void { this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, seed, c); }
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, foe: boolean, loud = 1): void {
    if (t < 0 || t > 1.1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), k = 0.55 * (1 - S(0.12, 0.95, t)), s = R * (0.18 + 0.22 * e) * (0.7 + 0.6 * rnd(i)); if (k > 0.02) this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, s, k, i); }
    if (t < 0.7) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.7 + 1.1 * rnd(i + seed)), u = 12 + 15 * rnd(i + 5), Y = y + 0.5 + u * t - 34 * t * t, s = (0.35 + 0.5 * rnd(i + 9)) * (1 - S(0.5, 0.7, t)); if (Y > y - 0.3) this.G.rock.put(x + Math.cos(w) * sp * t, Y, z + Math.sin(w) * sp * t, s, s, s, i + t * 9, i * 2 + t * 7, 0, 0x6a5848); }
    if (t < 0.45) for (let i = 0; i < n * 1.5; i++) { const w = i * 2.1 + seed, sp = R * (0.9 + 1.4 * rnd(i + seed + 3)), u = 12 + 16 * rnd(i + 6), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.6 * loud * (1 - t / 0.45), foe ? (i % 3 ? FOE : HOT) : i % 3 ? HOT : BRICK); }
    const b = (1 - S(0, 0.22, t)) * loud; if (b > 0) this.orb(x, y + 2, z, R * 0.55 * b, foe ? FOE : BRICK);
  }

  /* ───────────── 줄 ───────────── */
  /** 줄 한 가닥을 놓는다. len: 화면 길이, r: 굵기 */
  private rope(own: boolean, at: At, len: number, r: number, fine = 1): void { if (r < 0.03 || len < 0.2) return; const c = this.G.cord[own ? 0 : 1], k = Math.max(2, Math.round(len / (r * (this.lite ? 11 : r > 0.38 ? 9 : 7.5) * fine))); c.line.run(at, k, r); c.edge.run(at, k, r * 1.32); }
  /** 두 점 사이의 줄: taut 0 이면 처지고 1 이면 곧다. 처진 줄은 땅에 눕는다 */
  private span(own: boolean, A: THREE.Vector3, B: THREE.Vector3, taut: number, real: number, r = mix(THIN, FAT, taut)): void {
    const l = A.distanceTo(B), sag = (1 - taut) * l * 0.2, nx = -(B.z - A.z) / (l || 1), nz = (B.x - A.x) / (l || 1), hum = 0.13 * S(0.6, 1, taut), sway = (1 - taut) * l * 0.025 * Math.sin(real * 2.2);
    this.rope(own, (u, o) => { const q = 4 * u * (1 - u), s = hum * q * Math.sin(real * 75 + u * 11) + sway * q; o.lerpVectors(A, B, u); o.x += nx * s; o.z += nz * s; o.y = Math.max(o.y - sag * q, this.yw(o.x, o.z) + r + 0.1); return o; }, l + sag * 0.6, r);
    // 줄 밑의 그늘
    const n = Math.max(2, Math.round(l / 9)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = mix(A.x, B.x, u), z = mix(A.z, B.z, u); this.along(B.x - A.x, 0, B.z - A.z, UP); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.gloom.put(x, this.yw(x, z) + 0.25, z, l / n * 0.72, 0.75, 1, E1.x, E1.y, E1.z, 0x140c08); }
  }
  /** 갈고리 하나: up 은 줄이 뻗는 쪽 */
  private hook(x: number, y: number, z: number, ux: number, uy: number, uz: number, k: number, c = 0xffffff): void { V1.set(ux, uy, uz).normalize(); V4.crossVectors(V1, UP); if (V4.lengthSq() < 1e-3) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V4, V1); X1.makeBasis(V2.clone().negate(), V1, V4); E1.setFromRotationMatrix(X1); this.G.hook.put(x, y, z, k, k, k, E1.x, E1.y, E1.z, c); }
  /** 몸에 두른 고리 */
  private loop(own: boolean, x: number, y: number, z: number, R: number, r: number, real: number, turns = 1, rise = 0): void { this.rope(own, (u, o) => { const w = u * TAU * turns + real; return o.set(x + Math.cos(w) * R, y + rise * (u - 0.5) + 0.12 * Math.sin(w * 2), z + Math.sin(w) * R); }, TAU * R * turns, r, 0.42); }

  /** 타래의 몸에서 줄이 나오는 자리: 느슨하면 기중기 끝, 끌 때는 왼어깨 */
  private from(p: Tow, o: THREE.Vector3): THREE.Vector3 {
    const h = this.a.heroes[p.hero], d = h && h.uid !== null ? this.dolls.get(h.uid) : undefined, tip = d?.userData.tarTip as THREE.Object3D | undefined, sh = d?.userData.tarRope as THREE.Object3D | undefined;
    if (!tip || !sh || !d!.parent) return o.set(p.pos.x * this.st.unit, this.y(p.pos.x, p.pos.y) + 8, p.pos.y * this.st.unit);
    tip.updateWorldMatrix(true, false); sh.updateWorldMatrix(true, false); o.setFromMatrixPosition(tip.matrixWorld); return o.lerp(V1.setFromMatrixPosition(sh.matrixWorld), S(0.25, 0.7, Number(d!.userData.tarDrag) || 0));
  }
  /** 걸린 몸의 가슴 */
  private chest(p: Tow, o: THREE.Vector3): { r: number; ok: boolean } {
    const U = this.st.unit, u = p.uid !== null ? unitOf(this.a, p.uid) : null, d = u && this.dolls.get(u.uid), x = u && !p.gone ? u.pos.x : p.to.x, y = u && !p.gone ? u.pos.y : p.to.y, r = Math.max(1.5, (u?.radius ?? 12) * U * (p.troop ? 1.1 : 1.02));
    if (d?.parent && !p.gone) { o.setFromMatrixPosition(d.matrixWorld); o.y += 5; } else o.set(x * U, this.y(x, y) + (p.troop ? 2.6 : 5), y * U); return { r, ok: !!u };
  }

  /** 몸을 그릴 때마다: 모형을 적어 두고, 감개와 몸짓이 읽을 값을 넘긴다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (!h || (!a.tows.length && h.def.key !== 'tarae')) return; this.dolls.set(h.id, u.uid, root); if (h.def.key !== 'tarae') return; const D = root.userData, now = a.b.time; let lean = h.tow.lean, heave = 0;
    for (const p of a.tows) if (p.hero === h.id && p.kind === 'haul') { if (!p.gone && p.n) lean = Math.max(lean, S(0, 0.4, now - p.at)); if (p.end === 'reel') heave = S(0, 0.1, now - p.gone) * (1 - S(0.35, 0.8, now - p.gone)); }
    D.tarOut = h.tow.spin * this.st.unit / MAN; D.tarDrag = lean; D.tarHeave = heave;
  }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.tows.length && !a.heroes.some((h) => h.def.key === 'tarae')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin(); for (const c of this.cords) { c.line.begin(); c.edge.begin(); }
    for (const p of a.tows) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.shields(a, real); for (const c of this.crowds) c.end(); for (const c of this.cords) { c.line.end(); c.edge.end(); } for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Tow): boolean { if (inView(this.a, p as never) || inView(this.a, { side: p.side, pos: p.to, r: p.r } as never)) return true; const u = p.uid !== null ? unitOf(this.a, p.uid) : null, v = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u) || !!v && seen(this.a, 'player', v); }
  private make(p: Tow): Show { switch (p.kind) { case 'hook': return this.fly(p); case 'rope': return this.line(p); case 'swing': return this.swing(p); case 'stake': return this.stake(p); case 'haul': return this.haul(p); } }
  /** 궁극기 끝에 얻은 보호막: 몸을 두 바퀴 감은 줄이 풀려 간다 */
  private shields(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { const u = bodyOf(a, h), c = u && a.info.get(u.uid)?.cocoon; if (!u || !c?.tow || c.hp <= 0 || a.b.time >= c.until || !seen(a, 'player', u)) continue; const k = S(0, 0.25, a.b.time - c.at) * (1 - S(-0.3, 0, a.b.time - c.until)); this.loop(h.side === 'player', u.pos.x * U, this.y(u.pos.x, u.pos.y) + 4.4, u.pos.y * U, mix(5, u.radius * U * 1.25, k), 0.24 * k, real * 0.8, 1 + c.hp / c.max, 3.4); }
  }

  /** 날아가는 갈고리: 줄이 뒤에서 풀려 나간다. 빗나가면 땅에 박혔다가 끌려 들어온다 */
  private fly(p: Tow): Show {
    const U = this.st.unit, own = p.side === 'player', A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(); let lx = NaN, lz = 0, was = 0;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      if (now < p.at || p.end === 'catch' || p.end === 'cut' && now - p.gone > 0.3) return; const dt = Math.min(0.1, real - was); was = real; this.from(p, A); const l = Math.max(1, Math.hypot(p.aim.x - p.pos.x, p.aim.y - p.pos.y)), q = C01(Math.hypot(p.to.x - p.pos.x, p.to.y - p.pos.y) / l), tx = p.to.x * U, tz = p.to.y * U;
      if (Number.isNaN(lx)) { lx = A.x; lz = A.z; } const e = 1 - Math.exp(-dt * 34); lx += (tx - lx) * e; lz += (tz - lz) * e; const g = this.yw(lx, lz), t = p.gone ? now - p.gone : -1;
      if (t < 0) { B.set(lx, g + mix(7.5, 4.4, q) + 2.2 * Math.sin(PI * q), lz); P.subVectors(A, B); this.hook(B.x, B.y, B.z, P.x, P.y * 0.5, P.z, 8.2); this.span(own, A, B, 0.92, real, FAT); const w = Math.atan2(tz - A.z, tx - A.x), C = Math.cos(w), N = Math.sin(w); for (const s of [-1, 0, 1]) this.seg(B.x - C * (7 + 4 * (1 - Math.abs(s))) - N * s, B.y - 1.6 + s * 0.7, B.z - N * (7 + 4 * (1 - Math.abs(s))) + C * s, B.x + C * 1.5, B.y - 1.6 + s * 0.7, B.z + N * 1.5, s ? 0.7 : 1.3, own ? (s ? BRICK : HOT) : FOE); return; }
      const back = S(0.12, 0.6, t), o = 1 - S(0.55, 0.75, t); if (o <= 0) return; B.set(mix(lx, A.x, back), 0, mix(lz, A.z, back)); B.y = mix(this.yw(B.x, B.z) + 1.7, A.y, back ** 3); P.subVectors(A, B); this.hook(B.x, B.y, B.z, P.x, 1.4, P.z, 8.2 * o); this.span(own, A, B, 0.1 + 0.6 * back, real, THIN * o); if (p.end === 'miss') this.burst(lx, g, lz, 4.5, t, 7, p.id, !own, 0.5); if (back > 0.05 && back < 0.9) this.puff(B.x, B.y, B.z, 1.6, 0.4 * (1 - back), 3);
    } };
  }
  /** 이어진 줄: 걸린 몸에 고리가 감기고, 팽팽해지면 굵고 곧게 떨며 발밑에서 흙이 인다 */
  private line(p: Tow): Show {
    const own = p.side === 'player', A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), big = p.haul !== null ? 1.2 : 1; let seenA = false;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const peg = p.post !== null ? this.a.tows.find((q) => q.id === p.post) : null, t = p.gone ? now - p.gone : -1, born = now - p.born; if (p.gone && p.end === 'swap' && t > 0.35) return;
      if (!p.gone || !seenA) { if (peg) A.set(peg.pos.x * this.st.unit, this.y(peg.pos.x, peg.pos.y) + 4.7, peg.pos.y * this.st.unit); else this.from(p, A); seenA = true; } else if (!peg && p.post === null) this.from(p, A);
      const { r } = this.chest(p, B), dx = A.x - B.x, dz = A.z - B.z, l = Math.hypot(dx, dz) || 1, C = dx / l, N = dz / l; P.set(B.x + C * r, B.y, B.z + N * r);
      if (t < 0) {
        const tight = 1 - S(0, 0.16, born), k = C01(p.taut), pull = C01(p.v / 90); this.span(own, A, P, Math.max(k, p.haul !== null ? 0.8 : 0), real, mix(THIN, FAT, k) * big); this.loop(own, B.x, B.y, B.z, r * (1 + 1.6 * tight), 0.27 * big, 0.3, p.mate ? 2 : 1, p.mate ? 1.1 : 0); // 우리 편은 허리에 두 번, 적은 가시 줄이 한 번
        if (!p.troop) this.hook(P.x + C * 0.8, P.y + 0.5, P.z + N * 0.8, C, 0.25, N, 5.2 * big); if (born < 0.3) this.loop(own, B.x, B.y, B.z, r * (1 + 3 * S(0, 0.3, born)), 0.2 * (1 - born / 0.3), 0);
        if (pull > 0.15) { const y = this.yw(B.x, B.z); for (let i = 0; i < (this.lite ? 3 : 6); i++) { const v = fr(real * 1.7 + i / 6), s = (1 + 1.8 * v) * pull; this.puff(B.x - C * (1 + 5 * v) + N * (rnd(i) - 0.5) * 3, y + 0.7 + 1.4 * v, B.z - N * (1 + 5 * v) - C * (rnd(i) - 0.5) * 3, s, 0.42 * (1 - v), i); } for (let i = 0; i < 3; i++) { const v = fr(real * 1.4 + i / 3), u = 1 - v; this.seg(mix(A.x, P.x, u), mix(A.y, P.y, u) + 0.35, mix(A.z, P.z, u), mix(A.x, P.x, u - 0.07), mix(A.y, P.y, u - 0.07) + 0.35, mix(A.z, P.z, u - 0.07), 0.55 * pull * Math.sin(PI * v), own ? HOT : FOE); } } // 끄는 쪽으로 흐르는 빛
        return;
      }
      // 끝난 줄: 다한 줄은 감개로 감겨 들고, 끊긴 줄은 가운데서 튀어 땅에 떨어진다
      const y0 = this.yw(P.x, P.z);
      if (p.end === 'done' || p.end === 'reel' || p.end === 'swap' || p.end === 'cut') { const q = S(0, p.end === 'reel' ? 0.22 : 0.4, t), o = 1 - S(0.35, 0.5, t); if (o <= 0) return; Q.lerpVectors(P, A, q); Q.y += 2.4 * Math.sin(PI * q) * (p.end === 'cut' ? -1 : 1); Q.y = Math.max(Q.y, y0 + 0.5); this.span(own, A, Q, 0.5, real, THIN * o * big); this.hook(Q.x, Q.y, Q.z, C, 0.5, N, 5.2 * o * big); return; }
      const o = 1 - S(0.35, 0.75, t), fall = Math.min(1, t * 2.6) ** 2, M_ = 0.5, open = S(0, 0.3, t) * 0.36; if (o <= 0) return;
      for (const s of [0, 1]) { const a0 = s ? P : A, w = s ? 1 : -1; this.rope(own, (u, v) => { const k = mix(s, M_ + w * open, u); v.lerpVectors(A, P, k); const g = this.yw(v.x, v.z) + 0.4, c = Math.sin(u * 9 + t * 22) * u * 1.6 * (1 - fall); v.x += -N * c; v.z += C * c; v.y = Math.max(g, mix(v.y + c * 0.6, mix(a0.y, g, u ** 0.5), fall)); return v; }, l * (0.5 - open), THIN * o); }
      if (t < 0.3) for (let i = 0; i < 8; i++) { const w = i * 2.4, k = 4 * t * 4, X = (A.x + P.x) / 2, Y = (A.y + P.y) / 2, Z = (A.z + P.z) / 2; this.seg(X + Math.cos(w) * k * 0.4, Y + Math.sin(w * 1.7) * k * 0.4, Z + Math.sin(w) * k * 0.4, X + Math.cos(w) * k, Y + Math.sin(w * 1.7) * k, Z + Math.sin(w) * k, 0.6 * (1 - t / 0.3), own ? HOT : FOE); }
    } };
  }
  /** 쇠뭉치 돌리기: 뒤로 뺀 동안 닿을 자리가 드러나고, 줄이 길게 풀린 쇠뭉치가 한 바퀴를 훑는다 */
  private swing(p: Tow): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p.pos, p.r, own), A = new THREE.Vector3(), B = new THREE.Vector3(), n = this.lite ? 12 : 24;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.at; d.move(p.pos); if (p.end === 'cut') { for (let i = 0; i < 4; i++) d.on(i, 0); return; }
      if (t < 0) { const w = 1 + t / SWING.late; d.on(0, 0.34 * w); d.on(1, 0.8 * w); d.on(2, w, own ? 0.97 : 1); d.on(3, 0.5 * w, 0.3 + 0.7 * w); return; }
      const T = C01(t / 0.36), k = 1 - S(0.3, 0.62, t); d.on(0, 0.4 * k); d.on(1, 0.6 * k); d.on(2, 0.7 * k, own ? 0.97 : 1); d.on(3, 0.3 * k, 0.94);
      const h = this.a.heroes[p.hero], doll = h && h.uid !== null ? this.dolls.get(h.uid) : undefined, tip = doll?.userData.tarHook as THREE.Object3D | undefined; let w = p.dir + 2.2 - T * TAU; A.set(x + Math.cos(w) * 3, y + 5, z + Math.sin(w) * 3); if (tip && doll!.parent) { tip.updateWorldMatrix(true, false); B.setFromMatrixPosition(tip.matrixWorld); w = Math.atan2(B.z - z, B.x - x); A.set(x + Math.cos(w) * 4, y + 5.2, z + Math.sin(w) * 4); }
      const out = S(0, 0.07, t) * (1 - S(0.36, 0.46, t)), r = mix(6, R * 0.94, out); // 쇠뭉치가 지나온 자취
      if (t < 0.46) { B.set(x + Math.cos(w) * r, y + 3.4, z + Math.sin(w) * r); this.span(own, A, B, 1, real, FAT); this.hook(B.x, B.y, B.z, -Math.cos(w), 0.1, -Math.sin(w), 11.5); }
      const arc = Math.min(TAU * T, 3.4) * (1 - S(0.36, 0.6, t)); for (let i = 0; i < n; i++) { const q = i / n, a0 = w + arc * q, a1 = w + arc * (q + 1.15 / n), f = (1 - q) * k, C0 = Math.cos(a0), N0 = Math.sin(a0), C1_ = Math.cos(a1), N1 = Math.sin(a1); this.seg(x + C0 * r, y + 3, z + N0 * r, x + C1_ * r, y + 3, z + N1 * r, 3.4 * f, own ? BRICK : FOE, true); this.seg(x + C0 * r * 1.03, y + 3.1, z + N0 * r * 1.03, x + C1_ * r * 1.03, y + 3.1, z + N1 * r * 1.03, 1.1 * f, HOT, true); this.seg(x + C0 * r * 0.66, y + 3.4, z + N0 * r * 0.66, x + C1_ * r * 0.66, y + 3.4, z + N1 * r * 0.66, 1.5 * f, own ? PALE : FOE, true); if (i % 2 === 0) this.puff(x + C0 * r, y + 0.9 + 2 * q, z + N0 * r, 1.6 + 2.4 * q, 0.45 * f, i); }
      const e = now - p.hitAt; if (e >= 0 && e < 0.4) for (const u of this.a.b.units) { const s = this.a.info.get(u.uid)?.struck; if (!s || Math.abs(s.at - p.hitAt) > 0.02 || !seen(this.a, 'player', u)) continue; this.burst(u.pos.x * U, this.y(u.pos.x, u.pos.y) + 2, u.pos.y * U, 4.2, e, 5, u.uid, !own, 0.7); }
    } };
  }
  /** 말뚝: 내리꽂히고, 매인 줄이 감기고, 맞을 때마다 감긴 줄이 한 바퀴씩 풀리며 기운다. 다 풀리면 뽑혀 날아간다 */
  private stake(p: Tow): Show {
    const U = this.st.unit, own = p.side === 'player', d = this.ring(p.pos, p.r, own), far = this.ring(p.pos, STAKE.len, own), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), H = 8.4;
    return { live: true, dispose: () => { d.dispose(); far.dispose(); }, draw: (now, real) => {
      const t = now - p.at, G = this.G; if (t < 0 && p.end === 'cut' || p.end === 'cut' && !p.n) { for (let i = 0; i < 4; i++) d.on(i, 0); return; }
      if (t < 0) { const w = 1 + t / STAKE.late; d.on(0, 0.3 * w); d.on(1, 0.85 * w); d.on(2, w, own ? 0.97 : 1); d.on(3, 0.6 * w, 1.05 - 0.9 * w); G.post.put(x, y + 15 * (1 - w ** 3), z, H, H, H, 0.25 * (1 - w), 0, 0.2 * (1 - w), 0xffffff); for (const s of [-0.7, 0, 0.7]) this.seg(x + s, y + 15 * (1 - w ** 3) + 12, z, x + s, y + 15 * (1 - w ** 3) + 6, z, 0.8 * w, own ? HOT : FOE); return; }
      const k = 1 - S(0.2, 0.7, t), g = p.gone ? now - p.gone : -1, tied = this.a.tows.some((q) => q.kind === 'rope' && q.post === p.id && !q.gone), hit = now - p.hitAt, jolt = p.hp < STAKE.hits || g >= 0 ? 0.24 * (1 - S(0, 0.3, hit)) * Math.sin(hit * 48) : 0, loose = (STAKE.hits - p.hp) * 0.075;
      d.on(0, 0.45 * (1 - S(0.5, 1.4, t))); d.on(1, k); d.on(2, k, own ? 0.97 : 1); d.on(3, k, 0.3 + 0.7 * S(0, 0.25, t)); far.on(0, 0); far.on(1, 0); far.on(2, tied ? 0.5 + 0.1 * Math.sin(real * 3) : 0); far.on(3, 0);
      this.burst(x, y, z, p.r * U * 0.75, t, this.lite ? 7 : 12, p.id, !own); if (g > 0.6) return;
      const up = g < 0 ? 0 : p.end === 'post' ? 16 * g - 26 * g * g : -5 * S(0, 0.5, g), roll = g >= 0 && p.end === 'post' ? g * 9 : 0, s = g < 0 ? 1 : 1 - S(0.35, 0.6, g), tx = 0.05 + loose + jolt + roll, tz = 0.07 + loose * 0.6; G.post.put(x + (roll ? g * 7 : 0), y + up, z, H * s, H * s, H * s, tx, 0, tz, 0xffffff);
      E1.set(tx, 0, tz); if (g < 0) for (let i = 0; i < p.hp; i++) { V1.set(0, H * (0.36 + i * 0.066), 0).applyEuler(E1); G.wrap.put(x + V1.x, y + V1.y, z + V1.z, H * 0.95, H, H * 0.95, tx, 0, tz, own ? 0xb4a68c : 0xb8321e); }
      if (hit < 0.35 && p.hp < STAKE.hits) for (let i = 0; i < 7; i++) { const w = i * 2.4, q = 2 + hit * 14; this.seg(x + Math.cos(w) * q * 0.5, y + 3.5, z + Math.sin(w) * q * 0.5, x + Math.cos(w) * q, y + 3.5 + Math.sin(i) * 2, z + Math.sin(w) * q, 0.7 * (1 - hit / 0.35), i % 2 ? HOT : own ? BRICK : FOE); }
      if (p.end === 'post') this.burst(x, y, z, 6, g, 8, p.id + 5, !own, 0.7);
    } };
  }
  /**
   * 모두 끌어내기: 타래의 발밑에서 줄 다발이 땅을 기어 나가 고른 자리에 크게 똬리를 튼다(0.6초의 예고).
   * 똬리가 솟구치며 큰 갈고리 다섯이 땅에 박히고, 3초 동안 땅을 긁으며 타래 앞으로 끌려온다. 똬리는 그물처럼 좁아진다.
   * 끝나면 모든 줄이 한순간에 감개로 빨려 들며 모인 자리가 조여 터진다.
   */
  private haul(p: Tow): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, c = own ? BRICK : FOE, d = this.ring(p.pos, p.r, own, BRICK, own ? 0x2c1a10 : 0x34100a), A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3(), N5 = 5; let end: Decal | null = null, ex = 0, ez = 0;
    const cx = p.pos.x * U, cz = p.pos.y * U, foot = { x: 0, z: 0 };
    /** 땅에 놓인 줄 */
    const lay = (at: (u: number) => [number, number], len: number, r: number, lift = 0) => this.rope(own, (u, o) => { const [x, z] = at(u); return o.set(x, this.yw(x, z) + r + 0.12 + lift, z); }, len, r);
    const gate = (h: Vec2) => { foot.x = h.x * U; foot.z = h.y * U; };
    return { live: true, dispose: () => { d.dispose(); end?.dispose(); }, draw: (now, real) => {
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && !p.gone) gate(u.pos); else if (!foot.x && !foot.z) gate(u?.pos ?? p.pos);
      const w = C01((now - p.born) / HAUL.late), t = now - p.at, q = C01(t / HAUL.sec), g = p.gone ? now - p.gone : -1, dx = cx - foot.x, dz = cz - foot.z, l = Math.hypot(dx, dz) || 1, C = dx / l, N = dz / l, fade = g < 0 ? 1 : 1 - S(0, 0.45, g);
      const fx = foot.x + Math.cos(p.dir) * HAUL.front * U, fz = foot.z + Math.sin(p.dir) * HAUL.front * U;
      if (!p.n) { // 예고: 줄 다발이 기어 나가 똬리를 튼다
        const o = p.gone ? 1 - S(0, 0.3, g) : 1; d.on(0, 0.55 * S(0, 0.5, w) * o); d.on(1, S(0, 0.3, w) * o); d.on(2, o * (0.6 + 0.4 * Math.sin(real * 16)), own ? 0.965 : 1); d.on(3, 0.8 * w * o, 1.02 - 0.95 * w); if (o < 0.05) return;
        const go = S(0, 0.45, w), near = Math.max(0, l - R), th = 0.46 * o; if (near > 1) for (const s of [-1, 0, 1]) lay((k) => { const e = k * go, v = s * (2.2 + 5 * e) + Math.sin(e * 9 + s * 2) * 1.6 * (1 - e); return [foot.x + C * near * e - N * v, foot.z + N * near * e + C * v]; }, near * go, th);
        const run = S(0.25, 0.8, w), a0 = Math.atan2(-N, -C); if (run > 0) for (const s of [1, -1]) lay((k) => { const a = a0 + s * PI * k * run; return [cx + Math.cos(a) * R * 0.97, cz + Math.sin(a) * R * 0.97]; }, PI * R * run, th * 1.15);
        const coil = S(0.4, 1, w), turns = 1.75; if (coil > 0) lay((k) => { const e = k * coil, a = a0 + PI + e * TAU * turns, r = R * (0.84 - 0.66 * e); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }, TAU * turns * R * 0.55 * coil, th * 0.9);
        for (let i = 0; i < (this.lite ? 8 : 16); i++) { const v = fr(real * 2 + rnd(i)), a = a0 + (i % 2 ? 1 : -1) * PI * run * (1 - 0.25 * v), r = R * 0.97; this.puff(cx + Math.cos(a) * r, this.yw(cx + Math.cos(a) * r, cz + Math.sin(a) * r) + 0.8 + v, cz + Math.sin(a) * r, 1.2 + 1.6 * v, 0.4 * (1 - v) * run, i); } return;
      }
      // 끌려오는 동안: 좁아지는 똬리와 땅을 긁는 갈고리 다섯
      const cut = p.end === 'cut', slam = 1 - S(0, 0.3, t), e = q ** 0.85, mx = mix(cx, fx, e), mz = mix(cz, fz, e), r = mix(R, 9, e) * (g < 0 ? 1 : cut ? 1 : 1 - S(0, 0.16, g)); d.on(0, 0.5 * (1 - S(0.3, 2.2, t)) * fade); d.on(1, 0.9 * (1 - S(0.2, 1.1, t)) * fade); d.on(2, 0.6 * (1 - S(0.4, 1.6, t)) * fade, own ? 0.965 : 1); d.on(3, slam, 0.2 + 0.85 * S(0, 0.28, t));
      this.burst(cx, this.yw(cx, cz), cz, R * 0.8, t, this.lite ? 9 : 16, p.id, !own); this.from(p, A); const th = 0.42 * fade;
      if (fade > 0.03) { const leap = 9 * Math.sin(PI * C01(t / 0.4)); this.rope(own, (k, o) => { const a = k * TAU + real * 0.25, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r; return o.set(x, this.yw(x, z) + 0.6 + leap * (0.7 + 0.3 * Math.sin(a * 3)) + (g < 0 ? 0 : 3 * g), z); }, TAU * r, th * 1.2);
        for (let i = 0; i < N5; i++) { const a = p.dir + (i / (N5 - 1) - 0.5) * 2.5, x = mx + Math.cos(a) * r * 0.98, z = mz + Math.sin(a) * r * 0.98, back = g < 0 || cut ? 0 : S(0, 0.2, g), y = this.yw(x, z), drop = 20 * (1 - C01(t / 0.12)); B.set(mix(x, A.x, back), mix(y + 7.2 + drop, A.y, back), mix(z, A.z, back)); F.subVectors(A, B); const K = 21 * (1 - 0.35 * q) * fade; this.span(own, A, B, cut ? 0 : 1, real + i, th * (cut ? 0.7 : 1)); this.hook(B.x, B.y, B.z, F.x * 0.5, 14, F.z * 0.5, K);
          if (g < 0 && t > 0.1) { const wx = B.x - A.x, wz = B.z - A.z, wl = Math.hypot(wx, wz) || 1; for (let j = 0; j < (this.lite ? 2 : 4); j++) { const v = fr(real * 1.5 + j / 4 + i * 0.13); this.puff(B.x + wx / wl * 7 * v, y + 0.8 + 2.6 * v, B.z + wz / wl * 7 * v, 1.6 + 2.8 * v, 0.5 * (1 - v), i * 5 + j); } for (let j = 0; j < 2; j++) { const v = fr(real * 2.1 + j / 2 + i * 0.2); this.seg(B.x, y + 0.6, B.z, B.x + wx / wl * (2 + 5 * v), y + 0.8 + 5 * v, B.z + wz / wl * (2 + 5 * v), 0.6 * (1 - v), j ? HOT : c); } const v = fr(real * 1.2 + i * 0.3), a1 = 1 - v; this.seg(mix(A.x, B.x, a1), mix(A.y, B.y, a1) + 0.5, mix(A.z, B.z, a1), mix(A.x, B.x, a1 - 0.08), mix(A.y, B.y, a1 - 0.08) + 0.5, mix(A.z, B.z, a1 - 0.08), Math.sin(PI * v), own ? HOT : FOE); } } }
      // 긁힌 골: 처음 자리에서 지금 자리까지
      if (q > 0.05) for (let i = 0; i < N5; i++) { const a = p.dir + (i / (N5 - 1) - 0.5) * 2.5, x0 = cx + Math.cos(a) * R, z0 = cz + Math.sin(a) * R, x1 = mx + Math.cos(a) * r, z1 = mz + Math.sin(a) * r, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 9)); this.along(x1 - x0, 0, z1 - z0, UP); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); for (let j = 0; j < n; j++) { const k = (j + 0.5) / n, x = mix(x0, x1, k), z = mix(z0, z1, k); this.G.gloom.put(x, this.yw(x, z) + 0.22, z, L / n * 0.75, 1.1 * fade, 1, E1.x, E1.y, E1.z, 0x140a06); } }
      if (p.end !== 'reel') return;
      // 감기는 순간: 모인 자리로 줄이 조여들며 터지고, 타래의 발밑에서 고리가 번진다
      if (!end) { ex = fx; ez = fz; end = this.ring({ x: ex / U, y: ez / U }, 120, own); } const y = this.yw(ex, ez), k = 1 - S(0.1, 0.65, g), E = 120 * U; end.on(0, 0.5 * (1 - S(0.3, 0.95, g))); end.on(1, k, 1.05 - 0.75 * S(0, 0.16, g)); end.on(2, k); end.on(3, k, 0.1 + 0.95 * S(0.06, 0.4, g));
      this.burst(ex, y, ez, E * 0.75, g - 0.05, this.lite ? 10 : 18, p.id + 3, !own, 1.2); if (k > 0) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + rnd(i), r0 = E * mix(1.25, 0.1, S(0, 0.2, g)), r1 = r0 + E * 0.4; this.seg(ex + Math.cos(a) * r1, y + 1.5 + 3 * rnd(i + 3), ez + Math.sin(a) * r1, ex + Math.cos(a) * r0, y + 2.5, ez + Math.sin(a) * r0, 1.5 * k, i % 3 ? c : HOT, true); }
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); this.dolls.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.cords = []; this.kit = null; this.root.removeFromParent(); }
}
