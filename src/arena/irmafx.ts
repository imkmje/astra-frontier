/**
 * 이르마의 그림. 규칙은 bolt.ts (a.bolts 와 몸에 적힌 벼락 기록을 읽기만 한다).
 * 다리 셋으로 선 구리 피뢰침과 번개가 모일 때마다 아래에서부터 하나씩 켜지는 고리 여섯, 좁아지는 예고 고리, 구름에서 내리꽂히는 벼락,
 * 피뢰침마다 터지는 방전, 궁극기 동안 전장에 내려앉는 먹구름 그늘, 벼락 기록이 남은 적의 발밑 표식.
 * 색으로만 알리지 않는다: 적의 것은 붉고 고리가 톱니이며, 우리 것은 푸르고 매끈하다. 빛(Light)은 켜지도 숨기지도 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { standRod } from './hero/irma';
import { dye as paintAll } from './hero/props';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { CALL, ROD, SKY, SURGE, type Bolt } from './bolt';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const FOE = 0xff5a44, VOLT = 0x5f8dff, PALE = 0x9ad8ff, HOT = 0xf2f6ff, DUST = 0x8d8678, CLOUD = 0x2c323e;
/** 서 있는 피뢰침의 키 (화면 단위) · 고리 여섯의 높이 (키의 몫) */
const TALL = 12.5, RUNG = (i: number) => 0.3 + 0.083 * i;

const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
const murk = (hard = 0.5, seg = 48, deep = 6) => dye(new THREE.RingGeometry(0.02, 1, seg, deep).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(hard, 1, Math.hypot(x, z))]);
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
/** 피뢰침에 끼운 고리 하나 (지름이 키의 0.16) */
const coil = () => paintAll([[0xffffff, new THREE.TorusGeometry(0.068, 0.021, 7, 22).rotateX(PI / 2)]]);

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
type P3 = [number, number, number];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class IrmaFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<IrmaFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'bolt'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const metal = (glow: number, q: number) => new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.55, vertexColors: true, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: q });
    const G = {
      murk: k(murk()), pall: k(murk(0.72, this.lite ? 72 : 112, this.lite ? 20 : 34)), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), line: k(hoop(0.022)), teeth: k(teeth()),
      mist: many(new THREE.PlaneGeometry(2, 2), spray(), 180, 9), glow: many(soot(), flat(true), 160, 11), flare: many(soot(), Object.assign(flat(true), { depthTest: false }), 40, 13), spark: many(streak(), flat(true), 900, 12), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 60, 0),
      rod: many(standRod(), metal(0x4a2c18, 0.7), 10, 0), coil: many(coil(), metal(0x3a2214, 0.6), 60, 0), lit: many(coil(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 60, 0),
    };
    G.rod.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private at(x: number, y: number, h: number): P3 { return [x * this.st.unit, this.y(x, y) + h, y * this.st.unit]; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 층: 0 어두운 바탕 · 1 바깥 테 · 2 우리는 안쪽 테, 적은 톱니 · 3 좁아지거나 퍼지는 고리 */
  private ring(side: Side, pos: { x: number; y: number }, r: number, c: number): Decal { const G = this.G, q = this.hue(side, c); return layDecal(this.root, this.st, pos, r, 0.16, [[G.murk, veil(0x0a0e1c)], [G.rim, light(q, 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(q, 0, 2.8)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.07) return; V1.set(bx - ax, by - ay, bz - az).normalize(); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, spin = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, spin, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 큰 빛덩이: 땅에 반듯하게 잘리지 않도록 깊이를 보지 않는다 */
  private flare(x: number, y: number, z: number, s: number, c: number): void { if (s > 0.05) this.G.flare.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 이어지는 마디: 줄의 끝이 옅어 사이가 뜨므로 앞뒤로 조금씩 겹친다 */
  private link(a: P3, b: P3, w: number, c: number): void { const k = 0.3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; this.seg(a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k, b[0] + d[0] * 0.1, b[1] + d[1] * 0.1, b[2] + d[2] * 0.1, w, c); }
  /** 꺾인 번개 한 줄. seed 가 바뀌면 모양이 바뀐다 */
  private volt(a: P3, b: P3, n: number, wild: number, w: number, c: number, seed: number): void {
    if (w < 0.09) return; let p = a; for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : wild * Math.sin(PI * t) ** 0.5, q: P3 = [mix(a[0], b[0], t) + (rnd(seed + i * 3) - 0.5) * 2 * j, mix(a[1], b[1], t) + (rnd(seed + i * 3 + 1) - 0.5) * 2 * j, mix(a[2], b[2], t) + (rnd(seed + i * 3 + 2) - 0.5) * 2 * j]; this.link(p, q, w * 2.4, c); this.link(p, q, w * 0.8, HOT); if (i % 3 === 1 && i < n) this.seg(...q, q[0] + (rnd(seed + i) - 0.5) * wild * 3, q[1] - rnd(seed + i + 9) * wild * 1.6, q[2] + (rnd(seed + i + 4) - 0.5) * wild * 3, w * 0.9, c); p = q; }
  }
  /** 먼지와 불티, 튀는 돌 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, stones = false): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.7 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 4 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.16 + 0.2 * e) * (0.7 + 0.6 * rnd(i)), 0.5 * (1 - S(0.12, 0.9, t)), DUST, i); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.55 * (1 - t / 0.5), i % 3 ? c : HOT); }
    if (stones) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed + 1, sp = R * (0.7 + 0.9 * rnd(i + 3)), Y = (16 + 18 * rnd(i + 9)) * t - 38 * t * t; if (Y < -1) continue; const s = (0.5 + 0.6 * rnd(i + 6)) * (1 - S(0.7, 1, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Y, z + Math.sin(w) * sp * t, s, s, s, t * 6 + i, t * 4, i, 0x7b766b); }
    const b = 1 - S(0, 0.24, t); if (b > 0) { this.flare(x, y + 2, z, R * 0.9 * b, c); this.flare(x, y + 2, z, R * 0.35 * b, HOT); }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.bolts.length && !a.heroes.some((h) => h.def.key === 'irma')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.bolts) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    for (const u of a.b.units) { const g = a.info.get(u.uid)?.logged; if (g && now < g.until && u.hp > 0 && seen(a, 'player', u)) this.noted(u, g.until - now, now - g.at, real, a.heroes[g.by].side); }
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  /** 보이는 곳의 것만. 궁극기의 하늘과 거기서 떨어질 벼락, 방전은 언제나 그린다 */
  private shown(p: Bolt): boolean { return p.kind === 'sky' || p.kind === 'surge' || p.from === 'sky' || inView(this.a, p as never); }
  private make(p: Bolt): Show { switch (p.kind) { case 'rod': return this.rod(p); case 'strike': return this.strike(p); case 'surge': return this.surge(p); case 'sky': return this.sky(p); } }

  /** 벼락 기록: 발밑에 도는 짧은 꺾은 금 셋. 사라지기 전에 깜박인다 */
  private noted(u: UnitState, left: number, t: number, real: number, side: Side): void {
    const U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y) + 0.5, c = this.hue(side, VOLT), k = S(0, 0.15, t) * (left < 1.2 ? 0.45 + 0.55 * Math.abs(Math.sin(real * 9)) : 1), R = u.radius * U * 1.25 + 0.9 + 2.5 * (1 - S(0, 0.3, t)), n = this.lite ? 2 : 3;
    for (let i = 0; i < n; i++) { const w = real * 1.3 + i / n * TAU; let q: P3 | null = null; for (let j = 0; j <= 4; j++) { const v = w + j * 0.27, r = R * (j % 2 ? 1.16 : 0.9), p: P3 = [x + Math.cos(v) * r, y, z + Math.sin(v) * r]; if (q) { this.link(q, p, 0.75 * k, c); this.link(q, p, 0.25 * k, HOT); } q = p; } }
  }

  /** 피뢰침: 손에서 날아와 꽂히고, 다리를 편다. 켜진 고리의 수가 모인 번개의 수다 */
  private rod(p: Bolt): Show {
    const own = p.side === 'player', c = own ? VOLT : FOE, lit = own ? 0xa8dcff : 0xffa08a, u = bodyOf(this.a, this.a.heroes[p.hero]), from = u ? this.at(u.pos.x, u.pos.y, 9) : this.at(p.pos.x, p.pos.y, 20), [x, y, z] = this.at(p.pos.x, p.pos.y, 0), d = this.ring(p.side, p.pos, 34, VOLT), q = this.hue(p.side, VOLT), far = layDecal(this.root, this.st, p.pos, p.r, 0.16, [[this.G.line, light(q, 0, 2)]]); let had = p.n;
    return { live: true, dispose: () => { d.dispose(); far.dispose(); }, draw: (now, real) => {
      const land = C01((now - p.born) / Math.max(0.01, p.at - p.born)), out = p.gone ? S(0, 0.55, now - p.gone) : 0, left = p.until - now, k = 1 - out; had = Math.max(p.n, 0);
      if (land < 1) { const X = mix(from[0], x, land), Z = mix(from[2], z, land), Y = mix(from[1], y, land) + 7 * Math.sin(PI * land); this.G.rod.put(X, Y, Z, TALL * 0.62, TALL * 0.8, TALL * 0.62, (1 - land) * 5, 0, (1 - land) * 1.2, own ? 0xffffff : 0xffb0a0); this.seg(mix(from[0], x, land - 0.16), Y + 1, mix(from[2], z, land - 0.16), X, Y, Z, 1.6, c); return; }
      const pop = 1 + 0.16 * Math.exp(-(now - p.at) * 9) * Math.cos((now - p.at) * 26), T = TALL * pop, sink = -TALL * 0.9 * out, tilt = 0.5 * out, blink = left < 3 ? 0.5 + 0.5 * Math.abs(Math.sin(now * (left < 1.2 ? 11 : 5.5))) : 1;
      d.on(0, 0.55 * k); d.on(1, 0.5 * k * blink); d.on(2, own ? 0 : 0.7 * k); far.on(0, (0.34 + 0.3 * (1 - S(0, 0.7, now - p.at))) * k * blink, 0.3 + 0.7 * S(0, 0.35, now - p.at));
      const hit = now - p.hitAt; d.on(3, p.hitAt > 0 ? 0.9 * (1 - S(0.05, 0.4, hit)) : 0, 0.35 + 0.75 * S(0, 0.35, hit));
      if (out < 1) this.G.rod.put(x, y + sink, z, T, T, T, tilt, p.id, 0, own ? 0xffffff : 0xffb0a0);
      for (let i = 0; i < ROD.full; i++) { const on = i < had, h = y + sink + T * RUNG(i), fresh = on && i >= had - 2 ? Math.max(0, 1 - hit / 0.3) : 0, s = T * (on ? 1.16 + 0.5 * fresh : 1); if (out >= 1) break; (on ? this.G.lit : this.G.coil).put(x, h, z + tilt * (h - y) * 0.9, s, T * (on ? 1.25 : 1), s, tilt, 0, 0, on ? (blink > 0.7 ? lit : c) : own ? 0xb87a4c : 0xb06a50); if (on) this.orb(x, h, z, 2.1 + 3.2 * fresh, c); }
      // 위에서 내려다보아도 세어지도록, 발치에도 여섯 눈금을 두른다
      for (let i = 0; i < ROD.full; i++) { const w = -PI / 2 + i / ROD.full * TAU, on = i < had, r0 = 3.1, r1 = on ? 5 : 4.1, C = Math.cos(w), N = Math.sin(w); this.seg(x + C * r0, y + 0.5, z + N * r0, x + C * r1, y + 0.5, z + N * r1, (on ? 1.5 : 0.5) * k, on ? c : own ? 0x3a5790 : 0x80392e); if (on) this.seg(x + C * r0, y + 0.55, z + N * r0, x + C * r1, y + 0.55, z + N * r1, 0.6 * k, HOT); }
      if (had && k > 0.3) { const s = Math.floor(real * 12) + p.id * 7, n = had >= ROD.full ? 3 : had >= 3 ? 1 : 0; for (let i = 0; i < n; i++) { const w = rnd(s + i * 5) * TAU, r = 1.6 + 1.6 * rnd(s + i + 2), h = T * mix(0.3, 0.95, rnd(s + i * 3)); this.volt([x, y + h, z], [x + Math.cos(w) * r, y + h - 1.5 + 2.5 * rnd(s + i), z + Math.sin(w) * r], 3, 0.6, 0.2, c, s + i * 11); } this.orb(x, y + T * 0.87, z, (1.2 + 0.42 * had) * (1 + 0.12 * Math.sin(real * 17)), c); if (had >= ROD.full) this.orb(x, y + T * 0.87, z, 1.9, HOT); }
      if (now - p.at < 0.9) this.burst(x, y, z, 3.6, now - p.at, this.lite ? 4 : 6, p.id, c, true);
      if (out > 0 && out < 1) for (let i = 0; i < 5; i++) { const w = i * 1.3 + p.id; this.puff(x + Math.cos(w) * 2, y + 1, z + Math.sin(w) * 2, 1.8 + 2 * out, 0.4 * (1 - out), DUST, i); }
    } };
  }

  /** 벼락: 예고 고리가 좁아지는 동안 하늘에서 가는 줄이 내려오고, 때가 되면 내리꽂힌다 */
  private strike(p: Bolt): Show {
    const own = p.side === 'player', c = own ? VOLT : FOE, [x, y, z] = this.at(p.pos.x, p.pos.y, 0), R = p.r * this.st.unit, d = this.ring(p.side, p.pos, p.r, VOLT), big = p.from === 'call' ? 1.35 : p.from === 'sky' ? 0.95 : 0.85, wait = p.at - p.born, tip = (): P3 | null => { const q = p.from === 'rod' ? this.a.bolts.find((o) => o.id === p.of) : undefined; return q ? this.at(q.pos.x, q.pos.y, TALL * 0.87) : null; }; void CALL;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, beat = Math.floor(real * 22) + p.id;
      if (!p.n && t < 0) {
        const w = C01((now - p.born) / wait), v = S(0, 0.18, w); d.on(0, (0.34 + 0.24 * w) * v); d.on(1, 0.95 * v); d.on(2, 0.8 * v, own ? 0.95 : 1); d.on(3, 0.5 + 0.5 * w, 1.06 - 0.94 * w);
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + w * 2.2, r = R * (1 - w) + 0.6; this.seg(x + Math.cos(a) * r, y + 0.7, z + Math.sin(a) * r, x + Math.cos(a + 0.5) * r, y + 0.7, z + Math.sin(a + 0.5) * r, 0.9 * v, HOT); } // 좁아지는 바늘 셋
        const s = Math.floor(real * 9) + p.id; if (w > 0.25) this.volt([x + (rnd(s) - 0.5) * 7, y + 42 * big, z - 6], [x + (rnd(s + 1) - 0.5) * 2, y + mix(36, 9, w) * big, z - 2 * (1 - w)], 5, 1.5, 0.1 + 0.22 * w * w, c, s); if (w > 0.5) this.orb(x, y + 1, z, R * 0.5 * w * (0.8 + 0.2 * Math.sin(real * 30)), c);
        const q = tip(); if (q) { this.volt(q, [x, y + 1, z], this.lite ? 5 : 8, 1.3, 0.28 * (0.4 + w), c, beat); this.orb(...q, 3.4 * v, c); } return;
      }
      if (!p.n) { d.on(0, 0); d.on(1, 0); d.on(2, 0); d.on(3, 0); return; } const k = 1 - S(0.1, 0.36, t); d.on(0, 0.72 * (1 - S(0.4, 1, t)), 0.86); d.on(1, 0.9 * (1 - S(0.05, 0.4, t))); d.on(2, 0); d.on(3, 1 - S(0.06, 0.42, t), 0.2 + 0.95 * S(0, 0.34, t));
      this.burst(x, y, z, Math.max(4, R * 0.75), t, this.lite ? 5 : p.from === 'call' ? 10 : 7, p.id, c, p.from !== 'sky');
      if (k > 0) { for (const j of this.lite ? [0] : p.from === 'call' ? [0, 1, 2] : [0, 1]) this.volt([x - 6 + 7 * j, y + 50, z - 9], [x + (j ? (rnd(p.id + j) - 0.5) * R : 0), y + 0.6, z + (j ? (rnd(p.id + j + 5) - 0.5) * R : 0)], 10, 2.5, (j ? 0.45 : 1.25) * k * big, c, beat + j * 31); this.flare(x, y + 50, z - 9, 9 * k * big, c); }
      if (t < 0.34) for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + p.id, r = R * (0.3 + 1.0 * S(0, 0.3, t)); this.volt([x + Math.cos(w) * r * 0.4, y + 0.7, z + Math.sin(w) * r * 0.4], [x + Math.cos(w + 0.25) * r, y + 0.7, z + Math.sin(w + 0.25) * r], 3, 0.8, 0.3 * (1 - t / 0.34), c, beat + i * 9); }
    } };
  }

  /** 방전: 피뢰침마다 번개가 안으로 빨려 들었다가 둘레로 터진다. 모인 번개가 많을수록 굵고 줄기가 많다 */
  private surge(p: Bolt): Show {
    const own = p.side === 'player', c = own ? VOLT : FOE, U = this.st.unit, L = p.spots!.map((s) => ({ s, q: this.at(s.x, s.y, 0), d: this.ring(p.side, s, SURGE.r, VOLT) })), R = SURGE.r * U;
    return { live: true, dispose: () => { for (const o of L) o.d.dispose(); }, draw: (now, real) => {
      const t = now - p.at, w = C01((now - p.born) / SURGE.late), beat = Math.floor(real * 24) + p.id; for (const { s, q: [x, y, z], d } of L) {
        const m = 0.7 + 0.6 * s.n / ROD.full, n = Math.round((this.lite ? 5 : 7) + s.n * (this.lite ? 0.5 : 1));
        if (t < 0) { d.on(0, 0.5 * w); d.on(1, 0.9 * w); d.on(2, 0.7 * w, own ? 0.96 : 1); d.on(3, w, 1 - 0.8 * w); this.flare(x, y + 9, z, (3 + 4 * w) * m, c); for (let i = 0; i < n; i++) { const a = i / n * TAU + p.id, r = R * (1 - 0.85 * w); this.seg(x + Math.cos(a) * (r + 4), y + 1, z + Math.sin(a) * (r + 4), x + Math.cos(a) * r, y + 1.5, z + Math.sin(a) * r, 0.9, c); } continue; }
        const k = 1 - S(0.1, 0.42, t), g = 1 - (1 - C01(t / 0.24)) ** 3; d.on(0, 0.6 * (1 - S(0.35, 0.95, t))); d.on(1, 1 - S(0.15, 0.6, t)); d.on(2, 0.7 * (1 - S(0.1, 0.45, t)), own ? 0.96 : 1); d.on(3, 1 - S(0.1, 0.5, t), Math.max(0.06, g));
        if (k > 0) { for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(i + p.id) * 0.6, r = R * g * (0.82 + 0.2 * rnd(i + 3)); this.volt([x, y + 8 * (1 - g) + 1.2, z], [x + Math.cos(a) * r, y + 1, z + Math.sin(a) * r], this.lite ? 4 : 6, 1.5, (0.5 + 0.12 * s.n) * k * (i % 2 ? 0.7 : 1), c, beat + i * 17); } this.volt([x, y + 2, z], [x, y + 26 * m, z - 3], 5, 1.4, 0.8 * k * m, c, beat + 5); this.flare(x, y + 4, z, 12 * m * k, c); this.flare(x, y + 4, z, 4.5 * m * k, HOT); }
        this.burst(x, y, z, 7.5 * m, t, this.lite ? 5 : 9, p.id + s.n, c, true);
      }
    } };
  }

  /** 하늘이 고른 자리: 둘레에 먹구름 그늘이 내려앉고 가장자리에서 번개가 번쩍인다. 이르마에게서 하늘로 한 줄기가 오른다 */
  private sky(p: Bolt): Show {
    const own = p.side === 'player', c = own ? VOLT : FOE, G = this.G, U = this.st.unit, d = layDecal(this.root, this.st, p.pos, SKY.r, 0.3, [[G.pall, veil(own ? 0x060a18 : 0x14060a)], [G.line, light(c, 0, 2.2)]]);
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const end = 1 - S(0, 0.7, now - (p.gone || p.until)), k = S(0, SKY.dark, now - p.born) * end, [x, y, z] = this.at(p.pos.x, p.pos.y, 0), R = SKY.r * U; d.move(p.pos); d.on(0, 0.64 * k); d.on(1, 0.6 * k, 0.4 + 0.6 * S(0, SKY.dark, now - p.born)); if (k < 0.02) return;
      const n = this.lite ? 18 : 40; for (let i = 0; i < n; i++) { const w = i / n * TAU + real * 0.05, r = R * (0.9 + 0.12 * rnd(i)), s = 9 + 6 * rnd(i + 4); this.puff(x + Math.cos(w) * r, y + 5 + 7 * rnd(i + 8), z + Math.sin(w) * r, s, 0.78 * k, own ? CLOUD : 0x3c2a2e, i + real * 0.1); } // 가장자리를 두른 구름. 가운데는 가리지 않는다
      const e = now - p.hitAt, beat = Math.floor(real * 6) + p.id; if (rnd(beat) > 0.45) { const w = rnd(beat + 1) * TAU, v = w + 0.25; this.volt([x + Math.cos(w) * R * 0.95, y + 12, z + Math.sin(w) * R * 0.95], [x + Math.cos(v) * R * 0.95, y + 3, z + Math.sin(v) * R * 0.95], 4, 1.8, 0.4 * k, c, beat); this.flare(x + Math.cos(w) * R * 0.95, y + 11, z + Math.sin(w) * R * 0.95, 6.5 * k, c); }
      const t = now - p.at, up = 1 - S(0.05, 0.5, t); if (t > -0.06 && up > 0) { this.volt([x - 2, y + 17, z], [x - 4, y + 58, z - 12], 9, 2.2, 1.1 * up, c, Math.floor(real * 24)); this.flare(x - 2, y + 17, z, 8 * up, c); } if (e < 0.2 && !p.gone) this.orb(x, y + 12, z, 5 * (1 - e / 0.2), PALE);
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
