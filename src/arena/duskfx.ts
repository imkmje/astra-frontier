/**
 * 베스페르의 그림. 규칙은 dusk.ts (a.dusks 와 몸에 두른 빛을 읽기만 한다).
 * 거울 방패로 들이받는 돌진과 쏟아지는 저녁빛, 땅을 낮게 훑는 초승달, 몸을 감싸고 도는 거울 조각과 그 폭발,
 * 둘레가 지평선처럼 물들고 커다란 해가 내려앉으며 몸마다 긴 그림자를 끄는 일몰.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import { CHARGE, GLOW, SUNSET, SWEEP, lasting, ripe, type Dusk } from './dusk';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, unitOf, type ArenaState } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, EMBER = 0xff8a34, ROSE = 0xff5570, VIOLET = 0x9a5cf0, HOT = 0xffe4bc, DUST = 0x8a6a62, GLASS = 0xffc9a0;
const C1 = new THREE.Color(), C2 = new THREE.Color();
/** 주황에서 분홍을 거쳐 보라로 (0~1) */
const LADDER = Array.from({ length: 33 }, (_, i) => { const k = i / 32; return k < 0.5 ? C1.set(EMBER).lerp(C2.set(ROSE), k * 2).getHex() : C1.set(ROSE).lerp(C2.set(VIOLET), k * 2 - 1).getHex(); });
export const duskHue = (k: number): number => LADDER[Math.round(C01(k) * 32)];

const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.92, 0, Math.sin(m) * 0.92); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 8).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
/** 앞(+x)으로 펼친 부채꼴 빛: 갈래진 줄무늬가 바깥으로 갈수록 옅다 */
const fan = (half: number) => dye(new THREE.RingGeometry(0.06, 1, 48, 6, -half, half * 2).rotateX(-PI / 2), (x, _y, z) => { const r = Math.hypot(x, z), w = Math.atan2(z, x), q = (1 - S(0.55, 1, r)) * (1 - S(half * 0.75, half, Math.abs(w))) * (0.55 + 0.45 * Math.cos(w * 22)); return [q, q, q, 1]; });
/** 둘러선 빛의 띠: 밑은 주황, 위로 갈수록 보랏빛으로 옅어진다 (반지름 1, 키 1) */
const band = (foe: boolean) => dye(new THREE.CylinderGeometry(1, 1, 1, 64, 6, true).translate(0, 0.5, 0), (_x, y) => { const c = foe ? C1.set(0xff4a38).lerp(C2.set(0x7a2a78), y) : C1.set(LADDER[Math.round(C01(y * 1.1) * 32)]); return [c.r, c.g, c.b, (1 - y) ** 1.4]; });
/** 지는 해: 꼭대기는 밝은 살구, 가운데는 주황, 밑은 붉은 보라 */
const orbOf = (foe: boolean) => dye(new THREE.SphereGeometry(1, 40, 28), (_x, y) => { const k = (1 - y) / 2; const c = k < 0.45 ? C1.set(foe ? 0xffa070 : 0xffcf86).lerp(C2.set(foe ? 0xff4a2c : 0xff7a28), k / 0.45) : C1.set(foe ? 0xff4a2c : 0xff7a28).lerp(C2.set(foe ? 0x8a1840 : 0xb8306e), (k - 0.45) / 0.55); return [c.r, c.g, c.b, 1]; });
/** 거울 조각: 위가 둥근 길쭉한 판. 앞뒤로 얇다 (키 1, 가운데가 원점) */
const pane = () => { const s = new THREE.Shape(); s.moveTo(-0.24, -0.5); s.lineTo(0.24, -0.5); s.lineTo(0.27, 0.24); s.quadraticCurveTo(0.2, 0.5, 0, 0.5); s.quadraticCurveTo(-0.2, 0.5, -0.27, 0.24); s.closePath(); return dye(new THREE.ShapeGeometry(s, 8), (x, y) => { const e = Math.max(Math.abs(x) / 0.27, Math.abs(y) / 0.5), q = 0.14 + 0.7 * S(0.66, 0.98, e) + 0.16 * S(0.1, 0, Math.abs(x + y * 0.4 - 0.05)); return [q, q, q, 0.9]; }); };
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class DuskFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<DuskFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'dusk'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2);
    return {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), teeth: k(teeth()), fan: k(fan(CHARGE.half * PI / 180)), band: [k(band(false)), k(band(true))], sun: [k(orbOf(false)), k(orbOf(true))],
      gloom: many(soot(), flat(), 60, 4), mist: many(sheet(), spray(), 200, 9), glow: many(soot(), flat(true), 260, 11), spark: many(streak(), flat(true), 620, 12), pane: many(pane(), flat(true), 90, 10), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 60, 0),
    };
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private ring(p: Dusk, r: number, c: number, shade = 0x1c0c26): Decal { const G = this.G, own = p.side === 'player', q = own ? c : FOE; return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(q, 0, 2.6)], [own ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(own ? HOT : q, 0, 2.6)]]); }
  /** 둥글게 선 빛의 띠나 해처럼 홀로 놓는 것 */
  private solo(g: THREE.BufferGeometry, add = false, order = 7): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; this.root.add(m); return m; }
  private along(dx: number, dy: number, dz: number, up: THREE.Vector3): void { V1.set(dx, dy, dz).normalize(); V4.crossVectors(up, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, lay = false): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; this.along(bx - ax, by - ay, bz - az, lay ? UP : EYE); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  /** 땅에 길게 눕는 그림자 */
  private long(x: number, y: number, z: number, w: number, l: number, fat: number, c: number): void { const C = Math.cos(w), N = Math.sin(w); this.along(C, 0, N, UP); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.gloom.put(x + C * l * 0.5, y + 0.3, z + N * l * 0.5, l * 0.62, fat, 1, E1.x, E1.y, E1.z, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 거울 조각 하나: w 쪽을 보고 선다 */
  private pane(x: number, y: number, z: number, h: number, w: number, tilt: number, c: number, fat = 1): void { this.G.pane.put(x, y, z, h * fat, h, 1, tilt, PI / 2 - w, 0, c); }
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, foe: boolean): void {
    if (t < 0 || t > 1.1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), k = 0.5 * (1 - S(0.12, 0.95, t)); if (k > 0.02) { const s = R * (0.18 + 0.22 * e) * (0.7 + 0.6 * rnd(i)); this.G.mist.put(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, s, s * 0.88, k, LEAN, 0, i, DUST); } }
    if (t < 0.55) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.6 * (1 - t / 0.55), foe ? (i % 3 ? FOE : HOT) : duskHue(rnd(i + 7))); }
    const b = 1 - S(0, 0.26, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.8 * b, foe ? FOE : EMBER); this.orb(x, y + 2, z, R * 0.36 * b, HOT); }
  }

  /** 몸을 그릴 때마다: 모형이 읽을 노을의 크기를 적는다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void { const h = heroOf(a, u); if (h?.def.key === 'vesper') root.userData.dusk = h.dusk.glow / GLOW.full; }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.dusks.length && !a.heroes.some((h) => h.def.key === 'vesper')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.dusks) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.aura(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Dusk): boolean { if (inView(this.a, p as never) || inView(this.a, { side: p.side, pos: p.to, r: p.r } as never)) return true; const u = p.kind === 'wrap' && p.uid !== null ? unitOf(this.a, p.uid) : bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Dusk): Show {
    switch (p.kind) { case 'charge': return this.charge(p); case 'flash': return this.flash(p); case 'sweep': return this.sweep(p); case 'wrap': return this.wrap(p); case 'burst': return this.pop(p); case 'sunset': return this.sunset(p); }
  }
  /** 노을이 차오르는 몸: 불씨가 오르고, 가득 차면 발밑에 노을빛 고리가 돈다 */
  private aura(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { if (h.def.key !== 'vesper' || h.dusk.glow < 25) continue; const u = bodyOf(a, h); if (!u || u.hp <= 0 || !seen(a, 'player', u)) continue; const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), g = h.dusk.glow / GLOW.full, full = ripe(h), n = Math.round((full ? 13 : 6 * g) * (this.lite ? 0.6 : 1));
      for (let i = 0; i < n; i++) { const v = fr(real * (0.5 + 0.35 * rnd(i)) + rnd(i + 3)), w = rnd(i + 8) * TAU + real * 0.5, r = 2.2 + 1.5 * rnd(i + 2), X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, Y = y + 1 + 11 * v, k = Math.sin(PI * v); this.seg(X, Y, Z, X, Y + (full ? 1.7 : 1), Z, (full ? 0.42 : 0.3) * k, duskHue(v * g)); }
      if (full) for (let j = 0; j < 2; j++) for (let i = 0; i < 10; i++) { const w0 = real * 1.3 + j * PI + i * 0.23, w1 = w0 + 0.26, r = 4.6; this.seg(x + Math.cos(w0) * r, y + 0.5, z + Math.sin(w0) * r, x + Math.cos(w1) * r, y + 0.5, z + Math.sin(w1) * r, 1.1 * i / 10, duskHue(1 - i / 10), true); } }
  }

  /* ───────────── 스킬 ───────────── */
  /** 거울 돌진: 방패 앞에 커다란 거울이 서고, 지나온 자리에 저녁빛 줄과 거울의 잔상이 남는다 */
  private charge(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', C = Math.cos(p.dir), N = Math.sin(p.dir), W = CHARGE.wide * U, c0 = own ? EMBER : FOE;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const ax = p.pos.x * U, az = p.pos.y * U, bx = p.to.x * U, bz = p.to.y * U, y = this.y(p.to.x, p.to.y), on = lasting(this.a, p), k = on ? 1 : 1 - S(0, 0.45, now - (p.gone || p.until)), l = Math.hypot(bx - ax, bz - az); if (k <= 0) return; const big = p.up ? 1.45 : 1;
      if (l > 0.5) { for (const s of [-1, -0.5, 0, 0.5, 1]) { const o = W * s * big, c = own ? duskHue(Math.abs(s) * (p.up ? 1 : 0.6)) : s ? FOE : HOT; this.seg(ax - N * o, y + 1.2 + 3.5 * (1 - Math.abs(s)), az + C * o, bx - N * o, y + 1.2 + 3.5 * (1 - Math.abs(s)), bz + C * o, (s ? 1.3 : 2.2) * big * k, c); }
        for (let i = 0; i < (p.up ? 5 : 3); i++) { const q = 1 - (i + 1) * 0.2; if (q < 0) break; this.pane(mix(ax, bx, q), y + 5.2, mix(az, bz, q), 8.5 * big * (0.8 + 0.2 * q), p.dir, 0, own ? duskHue(1 - q) : FOE, 0.45 * k); } }
      if (on) { const X = bx + C * 3.4, Z = bz + N * 3.4; this.pane(X, y + 5.4, Z, 10.5 * big, p.dir, 0, own ? GLASS : FOE, 0.7); this.orb(X, y + 5, Z, 5.5 * big, c0); for (const s of [1, -1]) for (let j = 0; j < 3; j++) this.seg(X - C * (4 + j * 3) - N * (W + 1 + j) * s * big, y + 2.5 + j * 2, Z - N * (4 + j * 3) + C * (W + 1 + j) * s * big, X + C * 1.5, y + 3 + j * 2, Z + N * 1.5, 1.3, j % 2 ? HOT : c0);
        for (let i = 0; i < 5; i++) { const v = fr(real * 3 + i / 5), w = (rnd(i) - 0.5) * W * 2, s = (1.6 + 2.4 * v) * (1 - v); this.G.mist.put(bx - C * (2 + 9 * v) - N * w, y + 1 + 2 * v, bz - N * (2 + 9 * v) + C * w, s * 1.5, s * 1.3, 0.55 * (1 - v), LEAN, 0, i, DUST); } }
      const e = now - p.hitAt; if (p.met.length && e < 0.9) this.burst(bx + C * 4, y + 2, bz + N * 4, p.up ? 10 : 7, e, p.up ? 10 : 7, p.id, !own); if (p.met.length && e < 0.35) { const q = 1 - e / 0.35, r = 9 * (1 - q) + 2; for (let i = 0; i < 12; i++) { const w = i / 12 * TAU, X = bx + C * 4, Z = bz + N * 4; this.seg(X - N * Math.cos(w) * r * 0.4, y + 5 + Math.sin(w) * r * 0.4, Z + C * Math.cos(w) * r * 0.4, X - N * Math.cos(w) * r, y + 5 + Math.sin(w) * r, Z + C * Math.cos(w) * r, 1.4 * q, i % 2 ? HOT : c0); } }
    } };
  }
  /** 거울 방패에 모인 노을이 부채꼴로 쏟아진다 */
  private flash(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = layDecal(this.root, this.st, p.pos, p.r, 0.2, [[this.G.fan, light(own ? EMBER : FOE, 0, 3.4)], [this.G.fan, light(own ? VIOLET : 0xff8a70, 0, 3)]]);
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      const t = now - p.born, g = 1 - (1 - C01(t / 0.14)) ** 2, k = 1 - S(0.18, 0.75, t); d.on(0, k, 0.25 + 0.75 * g, p.dir); d.on(1, 0.9 * (1 - S(0.35, 1.1, t)), 0.4 + 0.6 * S(0, 0.4, t), p.dir); if (k <= 0) return; const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), H = CHARGE.half * PI / 180, X = x + Math.cos(p.dir) * 3.5, Z = z + Math.sin(p.dir) * 3.5, n = this.lite ? 9 : 17;
      for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, w = p.dir + q * H, l = R * g * (0.75 + 0.3 * rnd(i + p.id)); this.seg(X, y + 5.5, Z, x + Math.cos(w) * l, y + 1.4 + 4 * rnd(i), z + Math.sin(w) * l, (i % 3 ? 1.5 : 2.8) * k, own ? (i % 4 ? duskHue(Math.abs(q)) : HOT) : i % 3 ? FOE : HOT); }
      this.pane(X, y + 5.2, Z, 9 + 2.5 * g, p.dir, 0, own ? EMBER : 0xff7058, 0.55 * k); this.orb(X, y + 5.5, Z, 10 * (1 - S(0, 0.4, t)), own ? EMBER : FOE); this.orb(X, y + 5.5, Z, 6 * (1 - S(0, 0.3, t)), HOT);
    } };
  }
  /** 저녁 훑기: 무릎 높이로 낮게 지나는 초승달. 노을이면 한 바퀴를 돌고 저녁빛 물결이 번진다 */
  private sweep(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, G = this.G, d = this.ring(p, p.up ? SWEEP.wave : p.r, EMBER), wall = p.up ? this.solo(G.band[own ? 0 : 1]) : null, half = p.up ? PI : 78 * PI / 180, n = this.lite ? 16 : 30;
    return { live: true, dispose: () => { d.dispose(); if (wall) { wall.removeFromParent(); wall.material.dispose(); } }, draw: (now) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.at; d.move(p.pos); if (p.gone && !p.n) { for (let i = 0; i < 4; i++) d.on(i, 0); if (wall) wall.visible = false; return; }
      // 날은 닿기 조금 앞서 돌기 시작한다
      const T = t + 0.12, g = C01(T / (p.up ? 0.3 : 0.2)), k = 1 - S(p.up ? 0.3 : 0.18, p.up ? 0.62 : 0.5, T); if (T < 0) { const w = 1 + t / SWEEP.late; if (p.up || !own) { d.on(2, 0.6 * w, p.up ? p.r / SWEEP.wave : 1); } this.seg(x + Math.cos(p.dir - half) * R * 0.2, y + 2, z + Math.sin(p.dir - half) * R * 0.2, x + Math.cos(p.dir - half) * R * 0.75, y + 2, z + Math.sin(p.dir - half) * R * 0.75, 2 * w, own ? EMBER : FOE); return; }
      if (k > 0) for (let i = 0; i < n; i++) { const q = i / n, tail = 1 - (g - q) * 1.15; if (q > g || tail < 0) continue; const w0 = p.dir - half + q * half * 2, w1 = w0 + half * 2.3 / n, f = Math.sin(PI * C01(0.12 + 0.88 * (p.up ? 0.5 : q))) * k * tail, r = R * 0.9; const X0 = Math.cos(w0), Z0 = Math.sin(w0), X1_ = Math.cos(w1), Z1 = Math.sin(w1);
        this.seg(x + X0 * r, y + 2.2, z + Z0 * r, x + X1_ * r, y + 2.2, z + Z1 * r, 4.6 * f, own ? duskHue(1 - tail) : FOE, true); this.seg(x + X0 * r * 1.06, y + 2.4, z + Z0 * r * 1.06, x + X1_ * r * 1.06, y + 2.4, z + Z1 * r * 1.06, 1.5 * f, HOT, true); this.seg(x + X0 * r * 0.72, y + 1.8, z + Z0 * r * 0.72, x + X1_ * r * 0.72, y + 1.8, z + Z1 * r * 0.72, 4 * f, own ? duskHue(1.3 - tail) : 0xc03050, true);
        if (i % 3 === 0) { const s = 1.1 * f; this.seg(x + X0 * r, y + 2, z + Z0 * r, x + X0 * r * (1.1 + 0.3 * T), y + 2 + 7 * T, z + Z0 * r * (1.1 + 0.3 * T), s, own ? EMBER : FOE); } }
      if (g < 1) { const w = p.dir - half + g * half * 2; this.orb(x + Math.cos(w) * R * 0.92, y + 2.4, z + Math.sin(w) * R * 0.92, 4.6, HOT); this.seg(x + Math.cos(w) * R * 0.15, y + 3, z + Math.sin(w) * R * 0.15, x + Math.cos(w) * R, y + 2.3, z + Math.sin(w) * R, 2.6, own ? EMBER : FOE); }
      if (!p.up) { d.on(3, 0.55 * k, 0.98); d.on(2, 0); return; }
      const q = C01(t / SWEEP.roll), o = 1 - S(SWEEP.roll, SWEEP.roll + 0.45, t), s = (40 + (SWEEP.wave - 40) * q) / SWEEP.wave; d.on(0, 0.4 * o * (t > 0 ? 1 : 0), s); d.on(1, 0.9 * o, s); d.on(2, 0.5 * o, 1); d.on(3, o, s); wall!.visible = t > 0 && o > 0.01; wall!.position.set(x, y + 0.2, z); wall!.scale.set(SWEEP.wave * U * s, 5.5 * (1 - 0.35 * q), SWEEP.wave * U * s); wall!.material.opacity = 0.85 * o;
      if (t > 0 && o > 0.3) for (let i = 0; i < (this.lite ? 12 : 26); i++) { const w = i / 26 * TAU + rnd(i), r = SWEEP.wave * U * s; this.seg(x + Math.cos(w) * r * 0.86, y + 0.8, z + Math.sin(w) * r * 0.86, x + Math.cos(w) * r, y + 1.5 + 2.5 * rnd(i + 3), z + Math.sin(w) * r, 1.3 * o, own ? duskHue(rnd(i)) : i % 2 ? FOE : HOT); }
    } };
  }
  /** 마지막 빛: 거울 조각 여섯이 몸을 돌며 감싼다. 빛이 깎이면 조각이 하나씩 꺼지고, 터지기 직전에 바닥 고리가 밝아진다 */
  private wrap(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? EMBER : FOE, d = this.ring(p, p.r, EMBER), n = p.up ? 8 : 6;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      if (p.gone) { for (let i = 0; i < 4; i++) d.on(i, 0); return; } d.move(p.pos); const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.born, left = p.until - now, k = S(0, 0.25, t), warn = 1 - S(0.15, 0.8, left), T = p.until - p.born;
      d.on(0, 0.2 * k * (0.4 + warn)); d.on(1, k * (0.16 + 0.8 * warn)); d.on(2, own ? 0 : k * (0.25 + 0.7 * warn), 0.97); d.on(3, 0.7 * warn, 1 - 0.75 * C01(left / 0.8));
      const r = mix(11, 4.6, S(0, 0.32, t)) - 0.7 * warn, lit = Math.ceil(n * (p.n || 1)), turn = real * (1.1 + 1.6 * warn);
      for (let i = 0; i < n; i++) { const w = turn + i / n * TAU, X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, on = i < lit, Y = y + 3.7 + 0.4 * Math.sin(real * 2 + i * 1.7), H = (p.up ? 5.6 : 4.7) * k; this.pane(X, Y, Z, H, w, 0.1, on ? (own ? duskHue(C01(left / T < 0.3 ? 0.9 : 0.12 + 0.5 * (i % 3) / 2)) : FOE) : 0x3a2630, 0.55); if (on) this.seg(X, Y - H * 0.46, Z, X, Y + H * 0.5, Z, 0.3 * k, own ? EMBER : FOE); }
      // 거울에서 거울로 건너는 빛
      const j = Math.floor(real * 5) % n, w0 = turn + j / n * TAU, w1 = w0 + TAU / n, Y = y + 5.4; this.seg(x + Math.cos(w0) * r, Y, z + Math.sin(w0) * r, x + Math.cos(w1) * r, Y + 0.4, z + Math.sin(w1) * r, 1 * k, HOT); this.orb(x, y + 4.5, z, 5.4 * k * (0.6 + 0.4 * (p.n || 1)), own ? 0x7a3418 : 0x7a2018);
      if (t < 0.45) { const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && u.uid !== p.uid) { const q = S(0, 0.25, t), o = 1 - S(0.25, 0.45, t), X = u.pos.x * U, Z = u.pos.y * U, Y2 = this.y(u.pos.x, u.pos.y); for (const s of [-0.8, 0, 0.8]) this.seg(X, Y2 + 7, Z, mix(X, x, q), mix(Y2 + 7, y + 5 + s, q), mix(Z, z, q), (s ? 1 : 2.2) * o, s ? c : HOT); } } // 가슴의 해에서 동료에게 건너가는 빛
    } };
  }
  /** 두른 빛이 터진다. 남은 빛이 있으면 불씨가 몸으로 스민다 */
  private pop(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, G = this.G, d = this.ring(p, p.r, EMBER), wall = this.solo(G.band[own ? 0 : 1]);
    return { live: true, dispose: () => { d.dispose(); wall.removeFromParent(); wall.material.dispose(); }, draw: (now) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.born, g = 1 - (1 - C01(t / 0.32)) ** 3, k = 1 - S(0.15, 0.7, t); d.on(0, 0.45 * (1 - S(0.4, 1.3, t))); d.on(1, k, g); d.on(2, 0.7 * k, 1); d.on(3, k, Math.max(0.05, g)); wall.visible = k > 0.01; wall.position.set(x, y + 0.2, z); wall.scale.set(R * g + 0.1, 7 * (1 - 0.6 * g) + 0.1, R * g + 0.1); wall.material.opacity = 0.9 * k;
      this.burst(x, y + 1, z, R * 0.75, t, this.lite ? 7 : 12, p.id, !own); const n = p.up ? 10 : 7, o = 1 - S(0.1, 0.6, t); if (o > 0) for (let i = 0; i < n; i++) { const w = i / n * TAU + p.id, r = 3 + (R - 3) * g; this.pane(x + Math.cos(w) * r, y + 4.6 + 7 * t - 16 * t * t, z + Math.sin(w) * r, 4.8 * o, w + t * 7, t * 6, own ? duskHue(i / n) : FOE); this.seg(x + Math.cos(w) * r * 0.45, y + 4, z + Math.sin(w) * r * 0.45, x + Math.cos(w) * r, y + 4, z + Math.sin(w) * r, 1.6 * o, i % 2 ? HOT : own ? EMBER : FOE); }
      if (p.n && t < 1.2) { const u = p.uid !== null ? unitOf(this.a, p.uid) : null, X = (u?.pos.x ?? p.pos.x) * U, Z = (u?.pos.y ?? p.pos.y) * U; for (let i = 0; i < 9; i++) { const q = C01(t * 1.15 - 0.03 * i), w = i / 9 * TAU + q * 3, r = 6.5 * (1 - q); this.orb(X + Math.cos(w) * r, y + 2 + 5 * q + rnd(i), Z + Math.sin(w) * r, 1.3 * Math.sin(PI * q), own ? 0xffb060 : FOE); } }
    } };
  }
  /**
   * 일몰: 둘레가 지평선처럼 물들어 어둑해지고, 한가운데 하늘에 걸린 커다란 해가 천천히 내려앉는다.
   * 해가 낮아질수록 몸마다 바깥으로 긴 그림자를 끌고, 땅의 빛줄기는 해 쪽으로 빨려든다. 다 지면 지평선을 따라 한 줄기 빛이 가로로 번쩍이고 꺼진다.
   */
  private sunset(p: Dusk): Show {
    const U = this.st.unit, own = p.side === 'player', f = own ? 0 : 1, R = p.r * U, G = this.G, d = this.ring(p, p.r, EMBER, own ? 0x2c1042 : 0x340a1c), hot = layDecal(this.root, this.st, p.pos, SUNSET.heart, 0.3, [[G.murk, light(own ? 0xff6a24 : FOE, 0, 1.5)], [G.rim, light(own ? HOT : FOE, 0, 2.2)]]), sky = this.solo(G.band[f], false, 6), sun = this.solo(G.sun[f], false, 8), wave = this.solo(G.band[f], true, 9), rs = R * 0.32, c = own ? EMBER : FOE;
    const bits = [sky, sun, wave];
    return { live: true, dispose: () => { d.dispose(); hot.dispose(); for (const m of bits) { m.removeFromParent(); m.material.dispose(); } }, draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), w = C01((now - p.born) / SUNSET.late), q = C01((now - p.at) / SUNSET.sec), t = p.gone ? now - p.gone : -1, out = t < 0 ? 1 : 1 - S(0.25, 1.4, t), pulse = 1 - S(0, 0.35, now - p.hitAt);
      d.on(0, (0.42 + 0.34 * q) * S(0, 1, w) * out, 0.3 + 0.7 * S(0, 0.8, w)); d.on(1, 0.95 * w * out); d.on(2, 0.7 * w * out, own ? 0.965 : 1); if (t < 0) d.on(3, 0.8 * w, now < p.at ? 1 : 1 - fr((now - p.at) / SUNSET.every) * 0.75); else d.on(3, 1 - S(0.1, 0.6, t), 0.1 + 0.92 * S(0, 0.4, t));
      hot.on(0, (0.28 + 0.3 * q + 0.2 * pulse) * w * out); hot.on(1, (0.35 + 0.5 * q) * w * out);
      // 지평선 띠
      sky.visible = out > 0.01; sky.position.set(x, y + 0.1, z); sky.scale.set(R, 15 * S(0, 0.9, w) * (t < 0 ? 1 : 1 - 0.7 * S(0, 0.7, t)) + 0.01, R); sky.material.opacity = 0.62 * w * out;
      // 해: 높이 걸렸다가 땅으로 잠긴다
      const top = y + 26, low = y + rs * 0.12, Y = mix(top, low, q * q * 0.45 + q * 0.55) - (t < 0 ? 0 : rs * 1.3 * S(0, 0.28, t)), grow = S(0.1, 1, w) * (0.86 + 0.14 * q); sun.visible = grow > 0.01 && t < 0.3; sun.position.set(x, Y, z); sun.scale.setScalar(rs * grow + 0.001); sun.material.opacity = mix(0.96, 0.5, S(0.25, 0.75, q)); // 낮아지면 비쳐서 안에 든 몸이 가려지지 않는다
      const halo = (t < 0 ? 1 : 1 - S(0, 0.35, t)) * grow;
      if (halo > 0.01) { this.orb(x, Math.max(y + 1.5, Y), z, rs * (2.3 + 0.12 * Math.sin(real * 5)) * halo, own ? 0xb04a18 : 0xa02818); this.orb(x, Math.max(y + 1.5, Y), z, rs * 1.5 * halo, own ? 0x8a3050 : 0x902030);
        for (let i = 0; i < 4; i++) { const h = Y - rs * (0.62 - 0.36 * i), l = rs * (1.5 - 0.18 * i) * halo, s = Math.sin(real * 0.8 + i * 2) * 1.4; if (h < y + 0.4) continue; this.seg(x - l + s, h, z + rs * 0.95, x + l + s, h, z + rs * 0.95, 0.85 * halo, own ? (i % 2 ? VIOLET : ROSE) : ROSE); } } // 해에 걸린 가는 구름
      // 땅의 빛줄기가 해 밑으로 빨려든다
      const pull = t < 0 ? S(0.4, 1, w) : 0, n = this.lite ? 16 : 34; if (pull > 0) for (let i = 0; i < n; i++) { const v = fr(real * (0.75 + 0.35 * rnd(i)) + rnd(i + 5)), a0 = i / n * TAU + 0.3 * rnd(i + 2) + v * 0.35, r0 = R * 0.98 * (1 - v), r1 = Math.min(R, r0 + R * 0.2), h = 0.6 + 1.6 * rnd(i + 8); this.seg(x + Math.cos(a0 - 0.05) * r1, y + h, z + Math.sin(a0 - 0.05) * r1, x + Math.cos(a0) * r0, y + h, z + Math.sin(a0) * r0, 1.5 * Math.sin(PI * v) * pull, own ? duskHue(1 - v) : i % 3 ? FOE : ROSE, true); }
      // 해가 낮을수록 길어지는 그림자
      if (w > 0.5 && out > 0.05) { const l = mix(5, 19, q); for (const u of this.a.b.units) { if (u.hp <= 0) continue; const dx = u.pos.x - p.pos.x, dz = u.pos.y - p.pos.y, r = Math.hypot(dx, dz); if (r > p.r || r < 14 || !seen(this.a, 'player', u)) continue; this.long(u.pos.x * U, this.y(u.pos.x, u.pos.y), u.pos.y * U, Math.atan2(dz, dx), l, Math.min(2.6, 1 + u.radius * U * 0.9), 0x12061e); } }
      // 불티가 둘레에서 떠오른다
      if (t < 0) for (let i = 0; i < (this.lite ? 8 : 18); i++) { const v = fr(real * 0.45 + rnd(i + 30)), a0 = rnd(i + 40) * TAU, r = R * (0.45 + 0.5 * rnd(i + 50)); this.orb(x + Math.cos(a0) * r, y + 1 + 9 * v, z + Math.sin(a0) * r, 0.8 * Math.sin(PI * v) * w, own ? duskHue(v) : FOE); }
      if (t < 0) { wave.visible = false; return; }
      // 다 졌다: 지평선을 따라 가로로 번쩍이고, 낮은 빛의 물결이 둘레까지 번진다
      const g = 1 - (1 - C01(t / 0.38)) ** 3, k = 1 - S(0.2, 0.75, t); wave.visible = k > 0.01; wave.position.set(x, y + 0.2, z); wave.scale.set(R * g + 0.1, 9 * (1 - 0.55 * g), R * g + 0.1); wave.material.opacity = k; const b = 1 - S(0.02, 0.42, t); if (b > 0) { for (const [h, o] of [[2.2, HOT], [3.4, c], [1.2, own ? ROSE : FOE]] as const) this.seg(x - R * 1.25, y + h, z, x + R * 1.35, y + h, z, (o === HOT ? 2.4 : 4.4) * b, o); this.orb(x, y + 2.5, z, R * 0.7 * b, c); this.orb(x, y + 2.5, z, R * 0.3 * b, HOT); }
      this.burst(x, y, z, R * 0.9, t, this.lite ? 11 : 20, p.id, !own); if (k > 0) for (let i = 0; i < 20; i++) { const a0 = i / 20 * TAU + rnd(i), r = R * g; this.seg(x + Math.cos(a0) * r * 0.55, y + 1.2, z + Math.sin(a0) * r * 0.55, x + Math.cos(a0) * r, y + 1.2, z + Math.sin(a0) * r, 2 * k, own ? duskHue(i / 20) : i % 2 ? FOE : HOT, true); }
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
