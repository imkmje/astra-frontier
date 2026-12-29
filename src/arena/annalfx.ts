/**
 * 칼릭스의 그림. 규칙은 annal.ts (a.annals 와 영웅의 기록을 읽기만 한다).
 * 판째로 떨어져 땅에 글을 찍는 돌판, 날아가 몸을 감는 금빛 글줄, 둘레를 도는 돌판 여섯, 하늘에 펼친 돌책과 책장을 덮을 때의 빛기둥,
 * 다 익힌 적의 발밑에 놓이는 네 귀 꺾쇠. 색으로만 알리지 않는다: 적의 것은 테에 톱니가 있고 꺾쇠가 겹이다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import { SHELF, SLAB, TOME, learned, type Annal } from './annal';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import type { P2 } from './hero/forge';
import { line } from './hero/rune';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, unitOf, type ArenaState } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, GOLD = 0xffc25a, HOT = 0xfff0c8, DUST = 0x9a9182, STONE = 0xffffff, FOESTONE = 0xe0aba0;

/** 금들을 면 z 에 눕힌 가는 띠로. 앞뒤에서 다 보인다 */
const strokes = (L: Array<[P2, P2]>, w: number, z: number[]): THREE.BufferGeometry => { const P: number[] = []; for (const d of z) for (const [a, b] of L) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; P.push(a[0] + nx, a[1] + ny, d, a[0] - nx, a[1] - ny, d, b[0] - nx, b[1] - ny, d, a[0] + nx, a[1] + ny, d, b[0] - nx, b[1] - ny, d, b[0] + nx, b[1] + ny, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return dye(g, () => [1, 1, 1, 1]); };
/** 위가 둥근 돌판: 키 1, 너비 0.62, 가운데가 원점 */
const tablet = (): THREE.BufferGeometry => { const s = new THREE.Shape(); s.moveTo(-0.3, -0.49); s.lineTo(0.3, -0.49); s.lineTo(0.31, 0.24); s.quadraticCurveTo(0.27, 0.49, 0, 0.49); s.quadraticCurveTo(-0.27, 0.49, -0.31, 0.24); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -0.04).toNonIndexed(); g.computeVertexNormals(); return dye(g, (x, y) => { const k = 0.86 + 0.14 * Math.sin(x * 23 + y * 17) * Math.sin(y * 31); return [0.25 * k, 0.225 * k, 0.185 * k, 1]; }); };
const text = (): Array<[P2, P2]> => { const L: Array<[P2, P2]> = [[[-0.22, 0.27], [0.22, 0.27]]]; for (let i = 0; i < 6; i++) L.push(...line(-0.225, i === 5 ? 0.02 : 0.235, 0.165 - i * 0.107, 0.068, i + 7)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; L.push([[Math.cos(a) * 0.05, 0.37 + Math.sin(a) * 0.05], [Math.cos(b) * 0.05, 0.37 + Math.sin(b) * 0.05]]); } return L; };
/** 글자 넷으로 된 한 마디: 너비 1, 높이 0.3 */
const word = (): THREE.BufferGeometry => strokes(line(-0.5, 0.52, -0.15, 0.3, 4, 1.16), 0.042, [0]);
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.92, 0, Math.sin(m) * 0.92); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 40, 5).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
/** 위로 갈수록 옅은 빛기둥 (반지름 1, 키 1) */
const shaft = () => dye(new THREE.CylinderGeometry(1, 1, 1, 24, 5, true).translate(0, 0.5, 0), (_x, y) => [1, 1, 1, 0.6 * (1 - y) ** 1.1]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class AnnalFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<AnnalFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'annal'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const L = this.lite ? 0.6 : 1, n = (q: number) => Math.ceil(q * L);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), teeth: k(teeth()),
      slab: many(tablet(), new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true }), 40, 0), text: many(strokes(text(), 0.012, [0.056, -0.056]), flat(true), 40, 8), word: many(word(), flat(true), n(180), 10), mist: many(new THREE.PlaneGeometry(2, 2), spray(), n(110), 9), glow: many(soot(), flat(true), n(110), 11), spark: many(streak(), flat(true), n(320), 12), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), n(70), 0), shaft: many(shaft(), flat(true), 8, 7),
    };
    G.slab.mesh.castShadow = true; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private ring(p: Annal, r: number, shade = 0x2a2010): Decal { const G = this.G, own = p.side === 'player', q = own ? GOLD : FOE; return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(q, 0, 2.6)], [own ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(own ? HOT : q, 0, 2.4)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, lay = false): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; V1.set(bx - ax, by - ay, bz - az).normalize(); V4.crossVectors(lay ? UP : EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 돌판 하나 (키 h). lit 은 글자의 밝기 */
  private slab(x: number, y: number, z: number, h: number, rx: number, ry: number, rz: number, own: boolean, lit = 1): void { if (h < 0.05) return; this.G.slab.put(x, y, z, h, h, h, rx, ry, rz, own ? STONE : FOESTONE); if (lit > 0.02) this.G.text.put(x, y, z, h, h, h, rx, ry, rz, dim(own ? GOLD : FOE, lit)); }
  /** 둘레를 감고 도는 글줄: 밖에서 읽히게 선다 */
  private belt(x: number, y: number, z: number, r: number, n: number, turn: number, h: number, tilt: number, c: number): void { const w = TAU * r / n; for (let i = 0; i < n; i++) { const a = i / n * TAU + turn; this.G.word.put(x + Math.sin(a) * r, y + Math.sin(a) * tilt, z + Math.cos(a) * r, w * 0.86, h / 0.3, 1, 0, a, 0, c); } }
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, own: boolean): void {
    if (t < 0 || t > 1.1) return; if (this.lite) n = Math.ceil(n * 0.6); const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.25 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), k = 0.55 * (1 - S(0.12, 0.95, t)); if (k > 0.02) { const s = R * (0.18 + 0.2 * e) * (0.7 + 0.6 * rnd(i)); this.G.mist.put(x + Math.cos(w) * d, y + 1 + 4 * t * rnd(i + 4), z + Math.sin(w) * d, s, s * 0.88, k, LEAN, 0, i, DUST); } }
    if (t < 0.6) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.7 + 1.1 * rnd(i + seed)), u = 13 + 16 * rnd(i + 5), q = (0.35 + 0.45 * rnd(i + 9)) * (1 - S(0.4, 0.6, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, 0.6 + u * t - 36 * t * t), z + Math.sin(w) * sp * t, q, q, q, t * 7 + i, t * 5, i, 0x8d8779); if (i % 2) this.seg(x + Math.cos(w) * sp * t, y + 1 + u * t - 34 * t * t, z + Math.sin(w) * sp * t, x + Math.cos(w) * sp * (t + 0.06), y + 1 + u * (t + 0.06) - 34 * (t + 0.06) ** 2, z + Math.sin(w) * sp * (t + 0.06), 0.6 * (1 - t / 0.6), own ? GOLD : FOE); }
    const b = 1 - S(0, 0.24, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.75 * b, own ? GOLD : FOE); this.orb(x, y + 2, z, R * 0.32 * b, HOT); }
  }

  /** 몸을 그릴 때마다: 다 익힌 적의 수를 모형에 적는다 (비석의 글이 밝아진다) */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void { const h = heroOf(a, u); if (h?.def.key === 'calix') root.userData.annal = a.heroes.reduce((n, o) => n + (learned(h, o) ? 1 : 0), 0); }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.annals.length && !a.heroes.some((h) => h.def.key === 'calix')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.annals) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.marks(a, now, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Annal): boolean { if (inView(this.a, p as never) || inView(this.a, { side: p.side, pos: p.to, r: 40 } as never)) return true; const u = p.kind === 'band' && p.uid !== null ? unitOf(this.a, p.uid) : p.kind === 'shelf' || p.kind === 'tome' ? bodyOf(this.a, this.a.heroes[p.hero]) : null; return !!u && seen(this.a, 'player', u); }
  private make(p: Annal): Show { switch (p.kind) { case 'slab': return this.rub(p); case 'memo': return this.memo(p); case 'band': return this.band(p); case 'shelf': return this.shelf(p); case 'tome': return this.tome(p); case 'ray': return this.ray(p); } }

  /** 익힌 적의 발밑: 천천히 도는 네 귀 꺾쇠. 적 칼릭스가 우리를 익혔으면 붉은 겹꺾쇠. 한 줄 적을 때마다 글자 한 마디가 칼릭스에게 날아간다 */
  private marks(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { if (h.def.key !== 'calix') continue; const c = bodyOf(a, h), own = h.side === 'player';
      for (const o of a.heroes) { if (o.side === h.side) continue; const u = bodyOf(a, o); if (!u || u.hp <= 0 || !seen(a, 'player', u)) continue; const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y) + 0.45;
        if (learned(h, o)) { const pop = 1 - S(0, 0.5, now - h.annal.full[o.id]), rs = own ? [1] : [1, 1.24]; for (const e of rs) { const r = (u.radius * U + 2.7) * e * (1 + 1.6 * pop), l = r * 0.42, w = 0.62 + 0.5 * pop; for (let i = 0; i < 4; i++) { const q = i * PI / 2 + PI / 4 + real * 0.25, X = x + Math.cos(q) * r * 1.25, Z = z + Math.sin(q) * r * 1.25; for (const s of [1, -1]) { const d = q + PI + s * PI / 4; this.seg(X + Math.cos(d) * l, y, Z + Math.sin(d) * l, X, y, Z, w, own ? GOLD : FOE, true); } } } }
        const t = now - h.annal.at[o.id]; if (c && t >= 0 && t < 0.62 && seen(a, 'player', c)) { const q = S(0, 0.6, t), k = Math.sin(PI * Math.min(1, t / 0.62)), Y = mix(y + 9, this.y(c.pos.x, c.pos.y) + 10, q) + 5 * Math.sin(PI * q); this.G.word.put(mix(x, c.pos.x * U, q), Y, mix(z, c.pos.y * U, q), 5 * k, 6 * k, 1, LEAN, 0, 0, own ? GOLD : FOE); } } }
  }

  /* ───────────── 스킬 ───────────── */
  /** 탁본: 커다란 돌판이 판째로 떨어진다. 부서지고 나면 땅에 금빛 글이 찍혀 있다가 스러진다 */
  private rub(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p, p.r), H = R * 1.75;
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), w = C01((now - p.born) / SLAB.late), t = p.gone ? now - p.gone : -1, ok = !!p.n;
      if (t < 0) { d.on(0, 0.5 * w); d.on(1, 0.9 * S(0, 0.3, w)); d.on(2, 0.8, own ? 0.96 : 1); d.on(3, 0.75 * w, Math.max(0.05, w)); const q = w ** 2.6, k = S(0, 0.25, w); this.slab(x, y + 34 * (1 - q) + 1.2, z, H * k, -PI / 2 + 0.9 * (1 - q), 0, 0.5 * (1 - q), own, 1.3); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = R * 0.45, Y = y + 34 * (1 - q) + 3; this.seg(x + Math.cos(a) * r, Y + 13 * w, z + Math.sin(a) * r, x + Math.cos(a) * r, Y, z + Math.sin(a) * r, 0.7 * w, own ? GOLD : FOE); } return; }
      const k = ok ? 1 - S(0.35, 1.1, t) : 0, g = 1 - (1 - C01(t / 0.3)) ** 3; d.on(0, 0.6 * k); d.on(1, k); d.on(2, 0.7 * k, own ? 0.96 : 1); d.on(3, ok ? 1 - S(0.05, 0.5, t) : 0, Math.max(0.05, g)); if (!ok) return;
      this.burst(x, y, z, R * 0.95, t, 13, p.id, own); const sink = S(0.1, 0.5, t); if (sink < 1) this.slab(x, y + 0.9 - 2.2 * sink, z, H * (1 - 0.1 * sink), -PI / 2, 0, 0, own, 1.6 * (1 - sink));
      if (k > 0.02) { this.G.text.put(x, y + 0.5, z, H, H, 0.01, -PI / 2, 0, 0, dim(own ? GOLD : FOE, 1.2 * k)); }
    } };
  }
  /** 주석: 물결치며 날아가는 글줄. 앞머리에 붓끝 같은 빛이 있다 */
  private memo(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, C = Math.cos(p.dir), N = Math.sin(p.dir), ry = -p.dir;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const k = p.gone ? 1 - S(0, 0.3, now - p.gone) : S(p.born, p.at, now); if (k <= 0) return; const l = Math.hypot(p.to.x - p.pos.x, p.to.y - p.pos.y) * U, n = 7;
      for (let i = 0; i < n; i++) { const b = l - i * 3.1 - 1.4; if (b < 0.5 && i) break; const s = Math.max(b, 0), wave = Math.sin(real * 9 - i * 0.9) * 0.9 * Math.min(1, i / 2), X = p.pos.x * U + C * s - N * wave, Z = p.pos.y * U + N * s + C * wave, Y = this.y(p.pos.x + C * s / U, p.pos.y + N * s / U) + 5; this.G.word.put(X, Y, Z, 3, 7.5 * k * (1 - i * 0.09), 1, -PI / 2, 0, ry, dim(c, 1.2 - i * 0.1)); for (const e of [1, -1]) this.seg(X - C * 1.7 - N * e * 1.45, Y, Z - N * 1.7 + C * e * 1.45, X + C * 1.7 - N * e * 1.45, Y, Z + N * 1.7 + C * e * 1.45, 0.42 * k * (1 - i * 0.11), c, true); }
      const hx = p.to.x * U, hz = p.to.y * U, hy = this.y(p.to.x, p.to.y) + 5; this.orb(hx, hy, hz, 3.4 * k, c); this.orb(hx, hy, hz, 1.3 * k, HOT); if (p.gone && p.hitAt === p.gone) this.burst(hx, hy - 3, hz, 5, now - p.gone, 6, p.id, own);
    } };
  }
  /** 몸에 감긴 글줄 두 겹. 스킬을 쓰면 확 죄어 들며 번쩍인다. 끝나 갈수록 한 겹이 풀린다 */
  private band(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), r = Math.max(3.6, p.r * U + 0.8), t = p.gone ? now - p.gone : -1, inn = S(0, 0.3, now - p.born), left = C01((p.until - now) / (p.until - p.at));
      if (t < 0) { const e = r * (2.2 - 1.2 * inn); this.belt(x, y + 5.4, z, e, 7, real * 1.4, 1.5 * inn, 0.9, c); if (left > 0.4) this.belt(x, y + 8.4, z, e * 0.94, 7, -real * 1.1, 1.3 * inn * S(0.4, 0.5, left), -0.9, c); return; }
      if (p.n) { const q = S(0, 0.16, t), k = 1 - S(0.2, 0.55, t); this.belt(x, y + 5.4, z, r * (1 - 0.45 * q), 7, real * 6, 2.2 * k, 0, HOT); this.belt(x, y + 8, z, r * (1 - 0.45 * q), 7, -real * 6, 2 * k, 0, c); this.burst(x, y + 2, z, 6.5, t, 8, p.id, own); } else { const k = 1 - S(0, 0.45, t); this.belt(x, y + 5.4 + 4 * t, z, r * (1 + t), 7, real, 1.5 * k, 0.9, c); }
    } };
  }
  /** 옛 기록: 돌판 여섯이 둘레를 돈다. 하나씩 깨지고 남은 것이 자리를 지킨다 */
  private shelf(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p, p.r), c = own ? GOLD : FOE; let was = p.n; const gone: Array<[number, number]> = [];
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, t = p.gone ? now - p.gone : -1, inn = S(0, 0.45, now - p.born), out = t < 0 ? 1 : 1 - S(0, 0.45, t), spin = real * 0.75, hot = 1 - S(0, 0.3, now - p.hitAt); d.move(p.pos); d.on(0, 0.2 * inn * out); d.on(1, 0.85 * inn * out); d.on(2, 0.6 * inn * out, own ? 0.96 : 1); d.on(3, 0.7 * hot * out);
      while (was < p.n) gone.push([was++, now]); const r = R * 0.9;
      for (let i = 0; i < SHELF.n; i++) { const a0 = i / SHELF.n * TAU + spin, X = x + Math.sin(a0) * r, Z = z + Math.cos(a0) * r, y = this.y(X / U, Z / U), b = gone.find(([k]) => k === i); if (i < p.n) { if (b) this.burst(x + Math.sin(i / SHELF.n * TAU + spin) * r, y + 4, z + Math.cos(i / SHELF.n * TAU + spin) * r, 4, now - b[1], 6, i, own); continue; }
        this.slab(X, y + mix(-4, 4 + 0.5 * Math.sin(real * 2 + i), inn) - 3 * (1 - out), Z, 6 * out, 0, a0, 0, own, 1.1 + hot); if (inn < 1) this.orb(X, y + 0.6, Z, 3 * Math.sin(PI * inn), c); }
      if (out >= 1) for (let i = 0; i < 18; i++) { const a0 = i / 18 * TAU + spin * 1.6; this.seg(x + Math.sin(a0) * r, this.y(p.pos.x, p.pos.y) + 1, z + Math.cos(a0) * r, x + Math.sin(a0 + 0.24) * r, this.y(p.pos.x, p.pos.y) + 1, z + Math.cos(a0 + 0.24) * r, 0.5 * inn, c, true); }
    } };
  }
  /** 천 년의 기록: 하늘에 돌책이 펼쳐진다. 돌장이 한 장씩 넘어가고, 마지막에 탁 덮이며 빛기둥이 떨어진다 */
  private tome(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, R = p.r * U, d = this.ring(p, p.r), H = 21;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), w = S(0, 1, (now - p.born) / TOME.late), t = p.gone ? now - p.gone : -1, on = now - p.at, shut = S(p.until - 0.3, p.until, now), out = t < 0 ? 1 : 1 - S(0.0, 0.35, t); d.move(p.pos);
      const g = on < 0 ? 0 : 1 - (1 - C01(on / 0.55)) ** 3; d.on(0, 0.28 * (on < 0 ? w : 1 - S(0.3, 1.2, on))); d.on(1, 0.9 * (on < 0 ? w : 1 - S(0.5, 1.4, on))); d.on(2, 0.7 * (on < 0 ? w : 1 - S(0.5, 1.4, on)), own ? 0.985 : 1); d.on(3, on < 0 ? 0 : 1 - S(0.3, 0.9, on), Math.max(0.05, g));
      const Y = y + mix(12, 30, w) + 0.8 * Math.sin(real * 1.6), Z = z - 9, open = S(0.35, 1, w) * (1 - shut), h = H * w * out, half = 0.31 * h, tilt = -0.72; if (h < 0.1) return;
      // 양쪽 표지: 가운데 등을 축으로 벌어진다
      const leaf = (a: number, lit: number, k = 1) => { for (const s of a > PI / 2 ? [-1] : [1]) { const q = s > 0 ? a : PI - a, X = s * Math.cos(q) * half * k, D = Math.sin(q) * half * k; this.slab(x + X, Y + D * Math.sin(-tilt), Z + D * Math.cos(tilt), h * k, tilt, -s * q, 0, own, lit); } };
      leaf(mix(1.45, 0.16, open), 1.3 + shut); leaf(mix(PI - 1.45, PI - 0.16, open), 1.3 + shut); if (open > 0.95 && t < 0) { const q = fr(on * 0.9); leaf(mix(0.3, PI - 0.3, S(0, 1, q)), 1, 0.93); }
      this.orb(x, Y - 1, Z, h * 0.8, own ? 0x7a5420 : 0x7a2418); const n = this.lite ? 8 : 16; if (t < 0) for (let i = 0; i < n; i++) { const v = fr(real * (0.3 + 0.2 * rnd(i)) + rnd(i + 3)), a0 = rnd(i + 8) * TAU + real * 0.3, r = mix(R * 0.32, 4, v); this.G.word.put(x + Math.cos(a0) * r, mix(y + 2, Y, v), z + Math.sin(a0) * r - 9 * v, 3.4 * Math.sin(PI * v) * w, 4 * Math.sin(PI * v) * w, 1, LEAN, 0, 0, dim(c, 0.9)); }
      if (on >= 0 && on < 0.7) for (let i = 0; i < 28; i++) { const a0 = i / 28 * TAU, r = R * g; this.G.word.put(x + Math.sin(a0) * r, y + 1.5, z + Math.cos(a0) * r, 7 * (1 - S(0.4, 0.7, on)), 10 * (1 - S(0.4, 0.7, on)), 1, -PI / 2, 0, a0, c); }
    } };
  }
  /** 빛기둥: 자리가 정해지면 테가 조여들고, 책이 덮이는 순간 금빛 글이 쏟아진다 */
  private ray(p: Annal): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, R = p.r * U, d = this.ring(p, p.r);
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), w = C01((now - p.born) / TOME.aim), t = p.gone ? now - p.gone : -1;
      if (t < 0) { d.on(0, 0.5 * w); d.on(1, 1); d.on(2, 0.8, own ? 0.96 : 1); d.on(3, 0.9 * w, 1.05 - w); this.G.shaft.put(x, y, z, R * 0.16 * w + 0.05, 46, R * 0.16 * w + 0.05, 0, 0, 0, dim(c, 0.7)); return; }
      const k = 1 - S(0.12, 0.6, t), g = 1 - (1 - C01(t / 0.3)) ** 3; d.on(0, 0.6 * (1 - S(0.4, 1.1, t))); d.on(1, 1 - S(0.3, 1, t)); d.on(2, 0.8 * k, own ? 0.96 : 1); d.on(3, 1 - S(0.05, 0.6, t), Math.max(0.05, g)); if (k > 0.01) { this.G.shaft.put(x, y, z, R * 0.7 * k, 52, R * 0.7 * k, 0, 0, 0, dim(c, 0.6)); this.G.shaft.put(x, y, z, R * 0.3 * k, 56, R * 0.3 * k, 0, 0, 0, dim(HOT, 0.55)); for (let i = 0; i < 9; i++) { const a0 = i * 2.4, r = R * 0.55 * rnd(i + 2); this.G.word.put(x + Math.cos(a0) * r, y + 40 * fr(rnd(i) - t * 2.2 + 3), z + Math.sin(a0) * r, 4 * k, 6 * k, 1, LEAN, 0, 0, HOT); } }
      this.burst(x, y, z, R * 0.95, t, 12, p.id, own);
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
const D1 = new THREE.Color();
/** 더해지는 빛은 색을 낮추어 옅게 한다 */
function dim(c: number, k: number): number { D1.set(c); const m = Math.min(1, Math.max(0, k)); D1.multiplyScalar(m); return D1.getHex(); }

