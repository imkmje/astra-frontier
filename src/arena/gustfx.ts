/**
 * 타마르의 그림. 규칙은 gust.ts (a.gusts 와 몸에 적힌 정전기·돛 보호막을 읽기만 한다).
 * 땅 위를 흘러가는 화살 무늬와 긴 바람 줄로 방향을 보이는 바람길, 하늘에서 비스듬히 꽂히는 구리 작살, 감아 오르는 회오리,
 * 등 뒤에서 펼쳐지는 커다란 돛, 몸을 감는 정전기와 꺾여 튀는 번개, 전장을 훑는 구름 벽.
 * 색으로만 알리지 않는다: 적의 것은 붉고 옆선이 톱니이며, 우리 것은 푸르고 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { sweep } from './hero/bits';
import { harpoon } from './hero/tamar';
import { dye as paintAll } from './hero/props';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, dist, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { FRONT, RAIN, TWIST, captain, frontAt, harpoonAt, type Gust } from './gust';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, WINDY = 0x9fe0ff, VOLT = 0x4fb4ff, HOT = 0xf2fbff, DUST = 0x8d8678, CLOUD = 0x4a5361, LIFT = 0x7d8a9c;
/** 작살의 반 길이가 화면에서 얼마인가 */
const PIKE = 7.5;

const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.5, 1, Math.hypot(x, z))]);
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
/** 땅에 눕는 화살 무늬: +x 를 가리키고 꼬리로 갈수록 옅다 (옆 폭 2) */
const chevron = () => { const P: number[] = [], C: number[] = []; for (const s of [1, -1]) { const q = [[0.8, 0, 1], [-0.1, 0, 0.9], [-0.95, s, 0], [0.8, 0, 1], [-0.95, s, 0], [-0.2, s, 0.95]]; for (const [x, z, k] of q) { P.push(x, 0, z); C.push(1, 1, 1, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; };
/** 불룩한 돛천 한 폭 (폭 2, 키 1.5, +z 로 불룩). 가로 기움 자국이 있다 */
const canvas = (alpha: number) => { const g = new THREE.PlaneGeometry(2, 1.5, 14, 12), P = g.attributes.position; dye(g, (x, y) => { const v = (y + 0.75) / 1.5, seam = Math.min(...[0.25, 0.5, 0.75].map((q) => Math.abs(v - q))) < 0.012 ? 0.62 : 1, edge = Math.abs(x) > 0.93 || v < 0.05 || v > 0.95 ? 0.7 : 1, w = (0.86 + 0.14 * Math.sin(x * 9 + v * 3)) * seam * edge; return [w, w, w, alpha]; }); for (let i = 0; i < P.count; i++) { const x = P.getX(i), v = (P.getY(i) + 0.75) / 1.5; P.setZ(i, 0.42 * Math.cos(x * PI / 2 * 0.9) * Math.sin(PI * (0.12 + v * 0.8)) ** 0.8); P.setX(i, x * (0.72 + 0.28 * (1 - v))); P.setY(i, P.getY(i) - 0.1 * Math.cos(x * PI / 2) * (v < 0.1 ? -1 : 0)); } g.computeVertexNormals(); return g; };
/** 몸을 두르는 굽은 돛 조각: 반지름 1 의 통에서 잘라 낸 세모돛. 아랫단과 앞선이 밝다 (키 1, 밑이 y 0) */
const jib = () => { const g = new THREE.PlaneGeometry(1, 1, 14, 10), P = g.attributes.position; dye(g, (x, y) => { const u = x + 0.5, v = y + 0.5, e = Math.max(1 - S(0, 0.07, u), 1 - S(0, 0.05, v), S(0.94, 1, u)), seam = Math.min(Math.abs(v - 0.34), Math.abs(v - 0.67)) < 0.03 ? 0.72 : 1, w = (0.88 + 0.12 * e) * seam; return [w, w, w, 0.3 + 0.5 * e]; }); for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5, w = mix(-0.7, mix(0.75, -0.5, v ** 0.8), u), q = 1 + 0.12 * Math.sin(PI * u) * (1 - v); P.setXYZ(i, Math.cos(w) * q, v + 0.05 * Math.sin(u * PI) * (v < 0.05 ? -1 : 0), Math.sin(w) * q); } g.computeVertexNormals(); return g; };
/** 활대와 돛대: 구리 띠를 두른 나무 (돛천과 같은 자리에 맞춘다) */
const yard = () => { const rod = (a: [number, number, number], b: [number, number, number], r: number) => sweep([a, b], [[r, r], [r * 0.8, r * 0.8]], { seg: 2 }); return paintAll([[0x5b3b22, rod([0, -1.1, -0.05], [0, 1.1, -0.05], 0.045)], [0x6b4728, rod([-0.86, 0.76, 0], [0.86, 0.76, 0], 0.035)], [0x6b4728, rod([-1.08, -0.76, 0], [1.08, -0.76, 0], 0.035)], ...[-0.6, 0, 0.6].map((x): [number, THREE.BufferGeometry] => [0xb87340, rod([x - 0.03, 0.76, 0], [x + 0.03, 0.76, 0], 0.05)])]); };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
type P3 = [number, number, number];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class GustFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<GustFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'gust'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const solid = (rough: number, metal: number, glow = 0, q = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, vertexColors: true, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: q });
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()),
      mist: many(new THREE.PlaneGeometry(2, 2), spray(), 300, 9), glow: many(soot(), flat(true), 200, 11), spark: many(streak(), flat(true), 900, 12), arrow: many(chevron(), flat(), 90, 3),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 90, 0), pike: many(harpoon(), solid(0.4, 0.5, 0x4a2c18, 0.7), 24, 0),
      sail: many(canvas(1), solid(0.95, 0, 0x4a4436, 0.9), 6, 0), yard: many(yard(), solid(0.7, 0.1, 0x2a1a0e, 0.7), 6, 0), wrap: many(jib(), flat(), 30, 8),
    };
    for (const c of [G.pike, G.sail]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  private ring(p: Gust, r: number, c: number): Decal { const G = this.G, q = this.hue(p.side, c); return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(0x0c1420)], [G.rim, light(q, 0, 2.6)], [p.side === 'player' ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(q, 0, 2.8)]]); }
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
  /** 줄기의 옆선: 우리 것은 곧고, 적의 것은 톱니다. from~to 는 앞뒤 자리 (전장 단위) */
  private edges(p: Gust, from: number, to: number, w: number, c: number): void {
    const U = this.st.unit, C = Math.cos(p.dir), N = Math.sin(p.dir), foe = p.side !== 'player', step = foe ? 16 : 32, n = Math.floor((to - from) / step); if (w < 0.03) return;
    for (const s of [1, -1]) { let q: P3 | null = null; for (let i = 0; i <= n; i++) { const al = from + i * step, off = s * (p.r - (foe && i % 2 ? 9 : 0)), X = p.pos.x + C * al - N * off, Y = p.pos.y + N * al + C * off, r: P3 = [X * U, this.y(X, Y) + 0.5, Y * U]; if (q) this.link(q, r, w, c); q = r; } }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.gusts.length && !a.heroes.some((h) => h.def.key === 'tamar')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.gusts) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    for (const side of ['player', 'enemy'] as const) if (captain(a, side)) for (const h of a.heroes) { if (h.side !== side || h.gust.charge < 0.12) continue; const u = bodyOf(a, h); if (u && seen(a, 'player', u)) this.crackle(u, h.gust.charge, now - h.gust.fullAt, real); }
    this.wraps(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  /** 폭풍 벽은 하늘까지 솟아 어디서나 보인다. 나머지는 보이는 곳에 있거나 부른 이가 보일 때만 */
  private shown(p: Gust): boolean { if (p.kind === 'front' || inView(this.a, p as never) || inView(this.a, { side: p.side, pos: p.to, r: p.r } as never)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return p.kind === 'wind' && !!u && seen(this.a, 'player', u); }
  private make(p: Gust): Show {
    switch (p.kind) { case 'wind': return this.wind(p); case 'rain': return this.rain(p); case 'twister': return this.twister(p); case 'sail': return this.sail(p); case 'front': return this.front(p); case 'arc': return this.arc(p); case 'bolt': return this.bolt(p); }
  }

  /* ───────────── 몸 ───────────── */
  /** 정전기: 찬 만큼 발치에 불꽃이 일고, 가득 차면 번개가 몸을 감아 오른다 */
  private crackle(u: UnitState, k: number, full: number, real: number): void {
    const U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), c = this.hue(u.side, VOLT), beat = Math.floor(real * 11), n = Math.floor(k * (this.lite ? 3 : 5));
    for (let i = 0; i < n; i++) { const s = beat + i * 17 + u.uid, w = rnd(s) * TAU, r = 1.6 + 1.6 * rnd(s + 1), X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r; this.volt([X, y + 0.5, Z], [X + Math.cos(w + 1.4) * 1.5, y + 1 + 2.6 * k * rnd(s + 2), Z + Math.sin(w + 1.4) * 1.5], 2, 0.5, 0.14 + 0.1 * k, c, s); }
    if (k < 1) return; const pop = 1 - S(0, 0.5, full);
    for (let j = 0; j < (this.lite ? 1 : 2); j++) { const t0 = real * 1.7 + j * PI; let q: P3 | null = null; for (let i = 0; i <= 13; i++) { const v = i / 13, w = t0 * 2 + v * 6.6, s = beat + i * 5 + j * 40, r = 2.5 + 0.7 * (rnd(s) - 0.5) + pop * 3, p: P3 = [x + Math.cos(w) * r, y + 1 + v * 7.4 + 0.8 * (rnd(s + 1) - 0.5), z + Math.sin(w) * r]; if (q) { this.link(q, p, 0.5, c); this.link(q, p, 0.16, HOT); } q = p; } }
    this.orb(x, y + 5, z, 6 * pop, c);
  }
  /** 돛 보호막: 굽은 돛 조각 셋이 몸을 두르고 돈다 */
  private wraps(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { const u = bodyOf(a, h), c = u && a.info.get(u.uid)?.cocoon; if (!u || !c?.sail || c.hp <= 0 || a.b.time >= c.until || !seen(a, 'player', u)) continue;
      const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), k = S(0, 0.25, a.b.time - c.at) * S(0, 0.3, c.until - a.b.time), own = u.side === 'player', n = c.hp > c.max * 0.5 ? 3 : 2;
      for (let i = 0; i < n; i++) { const w = real * 0.9 + i / n * TAU; this.G.wrap.put(x, y + 1.1 + 0.25 * Math.sin(real * 3 + i), z, 3.1 * k, 6.6 * k, 3.1 * k, 0, -w, 0, own ? 0xf1e4c6 : 0xf0a896); for (let j = 0; j < 3; j++) { const q = w - 0.7 + j * 0.48, v = q + 0.48; this.seg(x + Math.cos(q) * 3.4, y + 1.1, z + Math.sin(q) * 3.4, x + Math.cos(v) * 3.4, y + 1.1, z + Math.sin(v) * 3.4, 0.45 * k, own ? WINDY : FOE); } } }
  }

  /* ───────────── 스킬 ───────────── */
  private wind(p: Gust): Show {
    const U = this.st.unit, L = dist(p.pos, p.to), C = Math.cos(p.dir), N = Math.sin(p.dir), own = p.side === 'player', c = own ? WINDY : FOE, at = (al: number, off: number, h: number): P3 => { const X = p.pos.x + C * al - N * off, Y = p.pos.y + N * al + C * off; return [X * U, this.y(X, Y) + h, Y * U]; };
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = now - p.at, end = 1 - S(0, 0.6, now - (p.gone || p.until)), open = S(-0.3, 0.2, t); if (end <= 0.02) return; const far = L * open; // 앞으로 밀고 나가며 열린다
      this.edges(p, 0, far, 0.95 * end, c);
      // 땅을 흐르는 화살 무늬: 셋이 한 줄로, 가운데 것이 앞선다
      const gap = 74, flow = fr(real * 1.5) * gap, rows = Math.ceil(L / gap); for (let i = -1; i < rows; i++) for (const s of [0, 1, -1]) { const al = i * gap + flow - Math.abs(s) * 20; if (al < 6 || al > far - 10) continue; const e = Math.min(1, al / 60, (L - al) / 60), q = at(al, s * p.r * 0.56, 0.42), k = (s ? 0.75 : 1) * end * Math.max(0, e); this.G.arrow.put(q[0], q[1], q[2], (s ? 2.7 : 3.4) * k, 1, (s ? 1.7 : 2.2) * k, 0, -p.dir, 0, s ? (own ? 0x74bfe6 : 0xd8503c) : own ? 0xc8efff : 0xff8a74); }
      // 높이마다 다른 빠르기로 흐르는 긴 바람 줄. 끝에서 살짝 말린다
      const n = this.lite ? 9 : 18; for (let i = 0; i < n; i++) { const v = fr(real * (0.75 + 0.55 * rnd(i)) + rnd(i + 7)), off = (rnd(i + 3) * 2 - 1) * p.r * 0.94, h = 1.5 + 9.5 * rnd(i + 11), len = 90 + 80 * rnd(i + 5), head = v * (L + len) - 10, k = end * Math.sin(PI * C01(v)) * (0.5 + 0.5 * rnd(i + 1)); let q: P3 | null = null; for (let j = 0; j <= 5; j++) { const al = head - len + j / 5 * len; if (al < 0 || al > far) { q = null; continue; } const r = at(al, off + 7 * Math.sin(al * 0.03 + i), h + 0.9 * Math.sin(al * 0.022 + i * 2)); if (q) this.link(q, r, (0.4 + 0.6 * j / 5) * k, i % 4 ? c : HOT); q = r; } }
      for (let i = 0; i < (this.lite ? 4 : 8); i++) { const v = fr(real * 0.9 + rnd(i + 20)), q = at(v * far, (rnd(i + 30) * 2 - 1) * p.r * 0.8, 1.2 + 2 * v); this.puff(q[0], q[1], q[2], 2.2 + 2.2 * v, 0.26 * Math.sin(PI * v) * end, 0xc3ccd2, i); }
      if (t < 0.4) { const q = at(far, 0, 4); this.orb(q[0], q[1], q[2], 9 * (1 - S(0, 0.4, t)), c); }
    } };
  }
  /** 작살 세례: 다섯 자루가 차례로 꽂히고, 꽂힐 때마다 번개 줄이 가운데로 당긴다 */
  private rain(p: Gust): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? VOLT : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r, VOLT), spot = Array.from({ length: RAIN.n }, (_, i) => { const q = harpoonAt(p, i); return [q.x * U, this.y(q.x, q.y), q.y * U] as P3; }), cut = () => p.gone || Infinity;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const w = C01((now - p.born) / RAIN.late), lastAt = p.at + RAIN.every * (RAIN.n - 1), out = 1 - S(0.5, 1.05, now - Math.min(lastAt, cut())), e = now - p.hitAt, on = w * out;
      d.on(0, 0.46 * on); d.on(1, 0.9 * on); d.on(2, 0.75 * on, 0.95); d.on(3, p.n ? (1 - S(0.02, 0.2, e)) * out : 0.8 * w, p.n ? 1.0 - 0.7 * S(0, 0.2, e) : 1.05 - 0.6 * w); // 고리가 안으로 좁아진다
      spot.forEach((q, i) => {
        const at = p.at + i * RAIN.every, t = now - at, big = i === RAIN.n - 1 ? 1.35 : 1, size = PIKE * big, a0 = p.dir + (i < 4 ? rnd(i + p.id) * 0.8 : 0), tx = -0.34 * Math.cos(a0), tz = -0.34 * Math.sin(a0); if (t < -0.3 || at > cut()) return; const fall = t < 0 ? (-t / 0.3) : 0, sink = S(0.55, 1.0, now - Math.min(lastAt, cut())), hY = size * 0.62 + fall * 62 - sink * size * 1.7, X = q[0] + tx * (size * 0.62 + fall * 62), Z = q[2] + tz * (size * 0.62 + fall * 62);
        if (sink < 1) this.point(this.G.pike, X, q[1] + hY, Z, -tx, -1, -tz, size, own ? 0xffffff : 0xffa898, 1.5); if (t < 0) { this.seg(X + tx * 26, q[1] + hY + 26, Z + tz * 26, X, q[1] + hY, Z, 2.4, c); this.seg(X + tx * 15, q[1] + hY + 15, Z + tz * 15, X, q[1] + hY, Z, 1, HOT); return; }
        this.burst(q[0], q[1], q[2], 5.2 * big, t, this.lite ? 4 : 7, p.id + i, c, i === RAIN.n - 1); if (sink < 0.4) { const s = Math.floor(real * 14) + i * 9; if (i < 4 && now < lastAt + 0.4) this.volt([q[0], q[1] + 2.4, q[2]], [x, y + 1.4, z], 5, 1.1, 0.22, c, s); this.orb(X - tx * -size * 0.6, q[1] + hY + size * 0.7, Z + tz * size * 0.6, 1.7 + 0.5 * Math.sin(real * 30 + i), c); }
      });
      if (p.n && e < 0.24) { const v = S(0, 0.24, e); for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, r0 = R * (1.0 - 0.75 * v), r1 = R * (1.12 - 0.62 * v); this.seg(x + Math.cos(q) * r1, y + 1.2, z + Math.sin(q) * r1, x + Math.cos(q) * r0, y + 1, z + Math.sin(q) * r0, 1 * (1 - v), i % 2 ? c : HOT); } }
    } };
  }
  /** 회오리: 위로 갈수록 넓어지는 바람 고리와 딸려 도는 돌 */
  private twister(p: Gust): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? WINDY : FOE, R = TWIST.r * U, d = this.ring(p, TWIST.r, WINDY);
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), k = S(0, 0.35, now - p.born) * (1 - S(0, 0.5, now - (p.gone || p.until))); d.move(p.pos); d.on(0, 0.42 * k); d.on(1, 0.8 * k); d.on(2, 0.65 * k, 0.94); d.on(3, 0); if (k < 0.02) return;
      const H = 17 * k, rows = this.lite ? 6 : 9, m = this.lite ? 7 : 10, wob = (v: number): [number, number] => [Math.sin(real * 2.6 + v * 3) * 1.3 * v, Math.cos(real * 2.1 + v * 3.4) * 1.1 * v];
      for (let i = 0; i < rows; i++) { const v = (i + 0.5) / rows, r = R * (0.2 + 0.7 * v ** 1.3), [ox, oz] = wob(v), sp = real * (9 - 4 * v) + i * 1.7; for (let j = 0; j < m; j++) { const q = sp + j / m * TAU, b = q + TAU / m * 0.8; this.seg(x + ox + Math.cos(b) * r, y + v * H + 0.5, z + oz + Math.sin(b) * r, x + ox + Math.cos(q) * r, y + v * H, z + oz + Math.sin(q) * r, (0.5 + 0.8 * v) * k, j % 4 ? c : HOT); } }
      for (let i = 0; i < (this.lite ? 7 : 13); i++) { const v = fr(real * 0.55 + i * 0.077), r = R * (0.22 + 0.62 * v), q = real * 7 + i * 2.4, [ox, oz] = wob(v); this.puff(x + ox + Math.cos(q) * r, y + 1 + v * H, z + oz + Math.sin(q) * r, 1.8 + 3 * v, 0.42 * Math.sin(PI * C01(v + 0.12)) * k, own ? 0xa9b8c2 : 0xb79890, i); if (i % 2) { const s = 0.45 + 0.4 * rnd(i); this.G.rock.put(x + ox + Math.cos(q + 1) * r * 1.2, y + 1 + v * H * 0.8, z + oz + Math.sin(q + 1) * r * 1.2, s * k, s * k, s * k, real * 7, i, real * 5, 0x7b766b); } }
    } };
  }
  /** 돛 펴기: 등 뒤에 커다란 돛이 펴지며 바람을 받고, 고리가 퍼진다 */
  private sail(p: Gust): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? WINDY : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r, WINDY), C = Math.cos(p.dir), N = Math.sin(p.dir);
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.born, up = S(0, 0.24, t), out = 1 - S(0.75, 1.35, t), q = S(0, 0.55, t); d.on(0, 0.2 * out); d.on(1, 0.8 * (1 - S(0.4, 1.1, t))); d.on(2, 0.6 * (1 - S(0.4, 1.1, t)), 0.97); d.on(3, 1 - S(0.2, 0.7, t), 0.08 + 0.92 * q);
      if (out > 0.02) { const s = 9.5, belly = 0.35 + 1.1 * S(0.1, 0.4, t) + 0.12 * Math.sin(real * 9), X = x - C * 5.5, Z = z - N * 5.5, Y = y + 11.5 + 3 * (1 - out), w = PI / 2 - p.dir, k = up * (0.3 + 0.7 * out); this.G.sail.put(X, Y + s * 0.75 * (1 - up), Z, s * out, s * k, s * belly * out, 0, w, 0, own ? 0xfff4dc : 0xffb9a6); this.G.yard.put(X, Y, Z, s * out, s * out, s * out, 0, w, 0); }
      for (let i = 0; i < (this.lite ? 14 : 26); i++) { const w = i / 26 * TAU * (this.lite ? 2 : 1), v = C01(t * 1.7 - 0.12 * rnd(i)), r = mix(4, R, v), h = 1.5 + 6 * rnd(i + 3); if (v > 0 && v < 1) this.seg(x + Math.cos(w) * r * 0.72, y + h, z + Math.sin(w) * r * 0.72, x + Math.cos(w) * r, y + h, z + Math.sin(w) * r, 0.9 * (1 - v), i % 3 ? c : HOT); }
    } };
  }
  private arc(p: Gust): Show {
    const U = this.st.unit, c = this.hue(p.side, VOLT); return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = now - p.born, k = 1 - S(0.08, 0.32, t); if (k <= 0) return; const a: P3 = [p.pos.x * U, this.y(p.pos.x, p.pos.y) + 5.5, p.pos.y * U], b: P3 = [p.to.x * U, this.y(p.to.x, p.to.y) + 5, p.to.y * U]; this.volt(a, b, this.lite ? 5 : 8, 1.7, 0.75 * k, c, Math.floor(real * 26) + p.id); this.orb(...a, 4.5 * k, c); this.orb(...b, 6.5 * k, c); this.orb(...b, 2.6 * k, HOT);
      for (let i = 0; i < 6; i++) { const w = i * 1.05 + p.id, r = 1 + 13 * t; this.seg(b[0] + Math.cos(w) * r, b[1] + 3 * t, b[2] + Math.sin(w) * r, b[0] + Math.cos(w) * (r + 1.6), b[1] + 4 * t, b[2] + Math.sin(w) * (r + 1.6), 0.6 * k, i % 2 ? c : HOT); }
    } };
  }
  /** 벼락: 구름에서 내리꽂힌다 */
  private bolt(p: Gust): Show {
    const U = this.st.unit, c = this.hue(p.side, VOLT), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), d = this.ring(p, 46, VOLT); return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.born, k = 1 - S(0.1, 0.34, t); d.on(0, 0.6 * (1 - S(0.3, 1.1, t)), 0.8); d.on(3, 1 - S(0.05, 0.4, t), 0.2 + 0.9 * S(0, 0.35, t)); this.burst(x, y, z, 5.5, t, this.lite ? 5 : 9, p.id, c); if (k > 0) for (const j of this.lite ? [0] : [0, 1]) this.volt([x - 6 + 9 * j, y + 46, z - 8], [x, y + 0.6, z], 9, 2.4, (j ? 0.5 : 1.15) * k, c, Math.floor(real * 24) + p.id + j * 31);
    } };
  }
  /** 폭풍 전선: 지나갈 길을 옆선과 화살 무늬로 미리 보이고, 구름 벽이 그 위를 천천히 훑는다 */
  private front(p: Gust): Show {
    const U = this.st.unit, L = dist(p.pos, p.to), C = Math.cos(p.dir), N = Math.sin(p.dir), own = p.side === 'player', c = own ? VOLT : FOE, at = (al: number, off: number, h: number): P3 => { const X = p.pos.x + C * al - N * off, Y = p.pos.y + N * al + C * off; return [X * U, this.y(X, Y) + h, Y * U]; }, W = p.r;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const w = C01((now - p.born) / FRONT.late), end = 1 - S(0, 0.7, now - (p.gone || p.until)), al = frontAt(this.a, p), k = w * end, moving = now >= p.at; if (k < 0.02) return;
      this.edges(p, Math.max(0, al - 20), L * (moving ? 1 : S(0, 0.7, w)), 0.95 * end, c);
      for (let i = 0; i < 7; i++) for (const s of [-0.62, 0, 0.62]) { const x = fr(i / 7 + real * 0.12) * L; if (x < al + 50 || x > L * S(0, 0.7, w) - 20) continue; const q = at(x, s * W, 0.42), z = end * Math.min(1, (L - x) / 80); this.G.arrow.put(...q, 4.2 * z, 1, 3.4 * z, 0, -p.dir, 0, own ? 0x5f9fd0 : 0xd8503c); }
      // 구름 벽: 아래는 짙고 위는 넓게 퍼진다. 벽은 두께의 절반만큼 뒤에 겹쳐 선다
      const cols = this.lite ? 11 : 15, grow = S(0, 1, w); for (let i = 0; i < cols; i++) for (let j = 0; j < 4; j++) { const v = j / 3, s = ((i + 0.5) / cols * 2 - 1) * W * (1 - 0.04 * j), sw = Math.sin(real * 1.3 + i * 1.9 + j), q = at(al - 10 - j * 6 + (i % 2 ? 22 : -18) + 9 * sw, s, (2.6 + 27 * v ** 0.9) * grow + 0.8 * sw), size = (6.4 + 2.4 * v + 1.6 * rnd(i * 5 + j)) * (0.4 + 0.6 * grow); this.puff(q[0], q[1], q[2], size, (0.98 - 0.12 * v) * k, own ? (j > 2 ? LIFT : i % 3 ? CLOUD : 0x39424f) : j > 2 ? 0x94807f : i % 3 ? 0x5a474a : 0x46363a, i * 1.3 + j + real * 0.25 * (i % 2 ? 1 : -1)); }
      // 벽의 앞면을 타고 비스듬히 감아 도는 바람과 비
      const n = this.lite ? 22 : 46; for (let i = 0; i < n; i++) { const v = fr(real * (0.7 + 0.6 * rnd(i)) + rnd(i + 5)), h = 1 + 28 * rnd(i + 9) * grow, off = (v * 2.3 - 1.15) * W, a = at(al + 16, off, h), b = at(al + 20, off + 34, h - 2.4); if (Math.abs(off) < W) this.seg(...a, ...b, (0.35 + 0.45 * rnd(i)) * k * Math.sin(PI * v), i % 3 ? (own ? WINDY : 0xff9a86) : HOT); }
      // 앞선: 벽이 닿는 자리를 밝게 긋는다
      const m = 14, e = now - p.hitAt; let q: P3 | null = null; for (let i = 0; i <= m; i++) { const r = at(al + FRONT.thick + (i % 2 && !own ? 9 : 0), (i / m * 2 - 1) * W, 0.7); if (q) { this.link(q, r, 1.6 * k, c); if (moving) this.link(q, r, 0.6 * k, HOT); } q = r; }
      for (let i = 0; i < (this.lite ? 5 : 9); i++) { const v = fr(real * 1.3 + rnd(i)), r = at(al + FRONT.thick * (0.3 + v), (rnd(i + 3) * 2 - 1) * W, 1.4); this.puff(r[0], r[1], r[2], 2.6 + 2 * v, 0.4 * (1 - v) * k, DUST, i); }
      // 구름 속 번쩍임: 자리를 바꾸어 가며 번개가 벽을 가로지른다
      const beat = Math.floor(real * 5), f = fr(real * 5); if (rnd(beat + p.id) > 0.35) { const s = (rnd(beat + 2) * 1.4 - 0.7) * W, a = at(al + 6, s, 21 * grow), b = at(al + 10, s + (rnd(beat + 4) - 0.5) * 150, 4); this.volt(a, b, this.lite ? 5 : 7, 2.2, 0.65 * (1 - f) * k, c, beat * 7); this.orb(...a, 15 * (1 - f) * k, c); } if (e < 0.25) { const a = at(al, 0, 15); this.orb(...a, 24 * (1 - e / 0.25), c); }
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
