/**
 * 아레의 그림. 규칙은 bound.ts (a.bounds 와 몸에 적힌 「넘은 자」를 읽기만 한다).
 * 양끝에 돌을 세운 곧은 빛의 선, 떨어져 박히는 돌기둥, 미끄러져 나가는 돌벽, 땅에서 솟아 둘러서는 열두 기둥과 그 사이의 빛 장막.
 * 넘은 자에게는 아레의 얼굴에 있는 것과 같은 곧은 빛줄기가 몸을 가로지르고, 발밑 고리가 남은 시간만큼 줄어든다.
 * 색으로만 알리지 않는다: 적의 것은 붉고 톱니가 있으며, 우리 것은 푸르고 매끈하다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { LINE, PUSH, RING, STONE, crossedBy, endsOf, frontOf, type Bound } from './bound';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { soft } from './hero/bits';
import { dye as paintAll } from './hero/props';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, stunned, type ArenaState } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 113.7 + 5.3) * 43758.5453; return v - Math.floor(v); };
const CYAN = 0x2ab6ee, HOT = 0xc4f1ff, FOE = 0xff5a44, WARM = 0xffd2c2, DUST = 0x8f969c, ROCK = 0xc4c6c4, FOEROCK = 0xc9a49a;
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
const strip = (P: number[], C: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; };
/** 땅에 까는 곧은 띠: 길이의 절반이 1. half 는 폭의 절반, edge 는 가장자리만 짙게 */
const band = (half: number, edge = false, n = 36) => { const P: number[] = [], C: number[] = [], V = edge ? [-1, -0.86, -0.7, 0.7, 0.86, 1] : [-1, -0.45, 0, 0.45, 1], A = edge ? [0, 1, 0.22, 0.22, 1, 0] : [0, 0.5, 1, 0.5, 0]; for (let i = 0; i < n; i++) for (let j = 0; j < V.length - 1; j++) { const x0 = -1 + 2 * i / n, x1 = -1 + 2 * (i + 1) / n, z0 = V[j] * half, z1 = V[j + 1] * half; for (const [x, z, a] of [[x0, z0, A[j]], [x1, z0, A[j]], [x1, z1, A[j + 1]], [x0, z0, A[j]], [x1, z1, A[j + 1]], [x0, z1, A[j + 1]]]) { P.push(x, 0, z); C.push(1, 1, 1, a * S(1, 0.96, Math.abs(x))); } } return strip(P, C); };
/** 적의 선에 붙는 톱니 */
const saw = (half: number, n = 26) => { const P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const x = -1 + 2 * (i + 0.5) / n; P.push(x - 0.8 / n, 0, s * half * 0.22, x + 0.8 / n, 0, s * half * 0.22, x, 0, s * half); for (let k = 0; k < 3; k++) C.push(1, 1, 1, k === 2 ? 0.9 : 1); } return strip(P, C); };
const teeth = () => { const n = 30, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) for (const [q, r, k] of [[-0.42, 0.93, 1], [0.42, 0.93, 1], [0, 0.84, 0.75]]) { const w = (i + q) / n * TAU; P.push(Math.cos(w) * r, 0, Math.sin(w) * r); C.push(1, 1, 1, k); } return strip(P, C); };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
const cracks = () => { const P: number[] = [], C: number[] = []; for (let i = 0; i < 12; i++) { let w = i / 12 * TAU + 0.3 * rnd(i), x = 0, z = 0, h = 0.024; for (let j = 0; j < 6; j++) { const L = 0.17 * (0.7 + 0.5 * rnd(i * 7 + j)), X = x + Math.cos(w) * L, Z = z + Math.sin(w) * L, H = 0.024 * (1 - (j + 1) / 6), nx = -Math.sin(w), nz = Math.cos(w); P.push(x - nx * h, 0, z - nz * h, x + nx * h, 0, z + nz * h, X - nx * H, 0, Z - nz * H, x + nx * h, 0, z + nz * h, X + nx * H, 0, Z + nz * H, X - nx * H, 0, Z - nz * H); for (let k = 0; k < 6; k++) C.push(1, 1, 1, 1 - j * 0.1); x = X; z = Z; h = H; w += (rnd(i * 13 + j) > 0.5 ? 1 : -1) * 0.75; } } return strip(P, C); };
/** 돌기둥: 키 1, 밑동이 원점. 모서리가 닳았고 앞뒤에 꺾인 홈이 있다 */
const post = () => { const L: Array<[number, THREE.BufferGeometry]> = [[0xffffff, soft(0.3, 0.9, 0.22, 0.02).translate(0, 0.47, 0)], [0xb0b2b4, soft(0.38, 0.09, 0.3, 0.015).translate(0, 0.03, 0)], [0xd6d6d2, soft(0.35, 0.08, 0.27, 0.015).translate(0, 0.94, 0)]]; for (const s of [1, -1]) for (const [x, y, w, h] of [[-0.09, 0.5, 0.012, 0.6], [0.09, 0.5, 0.012, 0.6], [0, 0.8, 0.19, 0.012], [-0.045, 0.44, 0.01, 0.48], [0.045, 0.44, 0.01, 0.48]]) L.push([0x3c4148, new THREE.BoxGeometry(w, h, 0.006).translate(x, y, s * 0.112)]); return paintAll(L); };
/** 세로 빛 장막: 폭 1, 높이 1. 위로 갈수록 옅다 */
const curtain = () => { const g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), q = g.toNonIndexed(), p = q.attributes.position, c: number[] = []; for (let i = 0; i < p.count; i++) { const k = (1 - p.getY(i)) ** 1.5 * 0.85; c.push(k, k, k, 1); } q.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return q; };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class BoundFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<BoundFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'bound'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.12)), rim: k(hoop(0.035)), teeth: k(teeth()), crack: k(cracks()), wide: k(band(LINE.wide / LINE.half, true)), core: k(band(0.07)), thin: k(band(0.024)), saw: k(saw(0.075)), lane: k(band(PUSH.half / ((PUSH.far + 40) / 2), true)),
      mist: many(sheet(), spray(), 240, 9), glow: many(soot(), flat(), 160, 11), spark: many(streak(), flat(), 700, 12), wall: many(curtain(), flat(), 160, 10),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 160, 0), post: many(post(), new THREE.MeshStandardMaterial({ roughness: 0.86, vertexColors: true, emissive: 0x1c2a34, emissiveIntensity: 0.7 }), 90, 0),
    };
    for (const c of [G.rock, G.post]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side): number { return side === 'player' ? CYAN : FOE; }
  private hot(side: Side): number { return side === 'player' ? HOT : WARM; }
  private ring(p: Bound, r: number): Decal { const G = this.G, own = p.side === 'player', c = this.hue(p.side); return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(0x0a1420)], [own ? G.rim : G.teeth, light(c, 0, 2.6)], [G.hoop, light(c, 0, 2.6)], [G.crack, light(c, 0, 2.6)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; V1.set(bx - ax, by - ay, bz - az).normalize(); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 돌먼지 · 튀는 돌 · 불티 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, hot: number, stones = false): void {
    if (t < 0 || t > 1.1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.25 + 0.7 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 4 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.16 + 0.2 * e) * (0.7 + 0.6 * rnd(i)), 0.55 * (1 - S(0.12, 0.95, t)), DUST, i); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.4 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.5 * (1 - t / 0.5), i % 3 ? c : hot); }
    if (stones) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed + 1, sp = R * (0.7 + 0.9 * rnd(i + 3)), u = 18 + 20 * rnd(i + 9), Y = u * t - 38 * t * t; if (Y < -1) continue; const s = (0.6 + 0.8 * rnd(i + 6)) * (1 - S(0.8, 1.1, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Y, z + Math.sin(w) * sp * t, s, s, s, t * 6 + i, t * 4, i, 0xa9adb0); }
    const b = 1 - S(0, 0.24, t); if (b > 0) this.orb(x, y + 2, z, R * 0.6 * b, c);
  }

  /** 몸을 그릴 때마다 부른다 (아레의 모형에는 따로 적을 것이 없다) */
  seat(_a: ArenaState, _u: UnitState, _root: THREE.Object3D): void { /* 없음 */ }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.bounds.length && !a.heroes.some((h) => h.def.key === 'arae')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.bounds) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.marked(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Bound): boolean { if (inView(this.a, p as never)) return true; if (p.kind === 'line') { const [A, B] = endsOf(p); if ([A, B].some((q) => inView(this.a, { side: p.side, pos: q, r: 20 } as never))) return true; } const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Bound): Show { switch (p.kind) { case 'line': return this.line(p); case 'stone': return this.stone(p); case 'push': return this.push(p); case 'ring': return this.duel(p); } }

  /** 넘은 자: 몸을 가로지르는 곧은 빛과, 남은 시간만큼 줄어드는 발밑 고리. 돌에 묶이면 네 기둥 빛이 둘러선다 */
  private marked(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const t of a.b.units) {
      if (t.hp <= 0) continue; const i = a.info.get(t.uid); if (!i?.crossed || !crossedBy(a, i) || !seen(a, 'player', t)) continue; const own = t.side === 'enemy', c = own ? CYAN : FOE, hot = own ? HOT : WARM, big = i.kind === 'hero', left = i.crossed.until - a.b.time, age = a.b.time - i.crossed.at;
      const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), H = big ? 7.4 : 3.6, k = S(0, 0.25, left), L = (big ? 6.2 : 3.2) * (1 + 1.6 * (1 - S(0, 0.25, age))), n = big ? 22 : 10, r = big ? 4.2 : 2.3, go = left / LINE.mark;
      this.seg(x - L, y + H, z + 1.5, x + L, y + H, z + 1.5, (big ? 1.5 : 0.8) * k, c); this.seg(x - L * 0.9, y + H, z + 1.6, x + L * 0.9, y + H, z + 1.6, (big ? 0.55 : 0.3) * k, hot); // 얼굴의 빛줄기와 같은 곧은 줄
      for (let j = 0; j < n; j++) { if (j / n > go) break; const w = -PI / 2 + j / n * TAU, v = -PI / 2 + (j + 0.82) / n * TAU; this.seg(x + Math.cos(w) * r, y + 0.5, z + Math.sin(w) * r, x + Math.cos(v) * r, y + 0.5, z + Math.sin(v) * r, 0.55 * k, own || j % 2 ? c : hot); }
      if (big && stunned(a, t)) for (let j = 0; j < 4; j++) { const w = PI / 4 + j * PI / 2, X = x + Math.cos(w) * 3.4, Z = z + Math.sin(w) * 2.8; this.G.post.put(X, y - 0.3, Z, 3.4, 5.4 + 0.2 * Math.sin(real * 30 + j), 3.4, 0, -w + PI / 2, 0, own ? ROCK : FOEROCK); this.seg(X, y + 3.4, Z, x + Math.cos(w + PI / 2) * 3.4, y + 3.4, z + Math.sin(w + PI / 2) * 2.8, 0.6, c); }
    }
  }

  /* ───────────── 스킬 ───────────── */
  private line(p: Bound): Show {
    const U = this.st.unit, own = p.side === 'player', c = this.hue(p.side), hot = this.hot(p.side), [A, B] = endsOf(p), w = p.dir + PI / 2, G = this.G, ax = A.x * U, az = A.y * U, bx = B.x * U, bz = B.y * U, n = this.lite ? 8 : 14, L = p.r * 2 * U;
    const d = layDecal(this.root, this.st, p.pos, p.r, 0.16, [[G.wide, veil(own ? 0x0f4a66 : 0x5a1410)], [G.core, light(c, 0, 2.4)], [G.thin, light(hot, 0, 2.6)], ...(own ? [] : [[G.saw, light(c, 0, 2.2)] as [THREE.BufferGeometry, THREE.Material]])]);
    const at = (t: number): [number, number, number] => { const x = mix(A.x, B.x, t), y = mix(A.y, B.y, t); return [x * U, this.y(x, y), y * U]; };
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, g = C01((now - p.born) / LINE.late), end = p.gone || p.until, out = 1 - S(0, 0.45, now - end), left = C01((p.until - now) / LINE.stay);
      if (t < 0) { d.on(0, 0.75 * g, 1, w); const q = S(0, 1, g), [x, y, z] = at(q); this.seg(ax, this.y(A.x, A.y) + 0.8, az, x, y + 0.8, z, 1.1, c); this.seg(ax, this.y(A.x, A.y) + 0.8, az, x, y + 0.8, z, 0.45, hot); this.orb(x, y + 1.2, z, 5, c); for (let i = 0; i < 5; i++) { const s = rnd(i + Math.floor(real * 20)); this.seg(x, y + 0.8, z, x - (bx - ax) / L * 6 * s, y + 5 * rnd(i + 3), z - (bz - az) / L * 6 * s + (s - 0.5) * 4, 0.4, hot); } return; }
      const f = 1 - S(0, 0.3, t), pulse = 0.88 + 0.12 * Math.sin(real * 5); d.on(0, (0.9 * f + 0.2) * out, 1, w); d.on(1, 0.85 * out * pulse, 1, w); d.on(2, out, Math.max(0.04, left), w); if (!own) d.on(3, 0.75 * out, 1, w); // 가운데 흰 줄이 남은 시간만큼 줄어든다
      const h = (2.6 + 9 * f + 0.25 * Math.sin(real * 4)) * out; for (let i = 0; i < n; i++) { const [x0, y0, z0] = at(i / n), [x1, y1, z1] = at((i + 1) / n); this.G.wall.put((x0 + x1) / 2, Math.min(y0, y1) + 0.1, (z0 + z1) / 2, L / n * 1.02, h, 1, 0, -Math.atan2(z1 - z0, x1 - x0), 0, c); }
      // 양끝의 돌
      const up = S(0, 0.22, t) * out; for (const [q, s] of [[A, 0], [B, 1]] as const) { const y = this.y(q.x, q.y), H = 6.2; this.G.post.put(q.x * U, y - H * (1 - up) - 0.1, q.y * U, 6, H, 6, 0, -p.dir + PI / 2, 0, own ? ROCK : FOEROCK); if (up > 0.5) this.orb(q.x * U, y + H + 0.6, q.y * U, 1.5 * out, c); if (t < 0.5) this.burst(q.x * U, y, q.y * U, 3.4, t, 4, p.id + s, c, hot); }
      if (f > 0) for (let i = 0; i < (this.lite ? 10 : 20); i++) { const [x, y, z] = at(rnd(i + p.id)), o = (rnd(i + 9) - 0.5) * 2 * LINE.wide * U * S(0, 0.2, t); this.seg(x + Math.cos(p.dir) * o, y + 0.5, z + Math.sin(p.dir) * o, x + Math.cos(p.dir) * o * 1.3, y + 3 + 7 * rnd(i + 4) * (1 - f + 0.3), z + Math.sin(p.dir) * o * 1.3, 0.6 * f, i % 2 ? c : hot); }
      // 누가 넘은 자리: 빛이 튀어 오르고 몸을 따라 줄이 끊어졌다 이어진다
      const e = now - p.hitAt; if (t > 0.05 && e >= 0 && e < 0.45 && p.hit) { const k = 1 - e / 0.45, x = p.hit.x * U, z = p.hit.y * U, y = this.y(p.hit.x, p.hit.y); this.G.wall.put(x, y, z, 9 * k + 3, 16 * k, 1, 0, -w, 0, hot); this.orb(x, y + 2, z, 7 * k, c); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU, r = 3 + 6 * (1 - k); this.seg(x + Math.cos(q) * r * 0.6, y + 1, z + Math.sin(q) * r * 0.6, x + Math.cos(q) * r, y + 1.4, z + Math.sin(q) * r, 0.7 * k, i % 2 ? c : hot); } }
    } };
  }
  private stone(p: Bound): Show {
    const U = this.st.unit, own = p.side === 'player', c = this.hue(p.side), hot = this.hot(p.side), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r), turn = -p.dir + PI / 2;
    return { live: true, dispose: () => d.dispose(), draw: (now) => {
      const t = now - p.at, w = C01((now - p.born) / STONE.late), out = 1 - S(0.7, 1.2, t), H = 26;
      if (t < 0) { d.on(0, 0.55 * w); d.on(1, 0.95 * S(0, 0.2, w)); d.on(2, 0.8, 1.05 - 0.95 * w); } else { d.on(0, 0.6 * out); d.on(1, 0.7 * (1 - S(0.1, 0.6, t))); d.on(2, 1 - S(0.12, 0.55, t), 0.15 + 0.85 * S(0, 0.35, t)); d.on(3, out, 1, p.dir); }
      const fall = t < 0 ? (1 - w) ** 1.5 * 74 : 0, k = t < 0 ? S(0.1, 0.35, w) : 1, sink = H * 1.05 * S(0.65, 1.15, t), jolt = 0.4 * (1 - S(0, 0.25, t)) * Math.sin(t * 70); if (sink < H) this.G.post.put(x + (t > 0 ? jolt : 0), y + fall - 1 - sink, z, 19 * k, H * k, 19 * k, 0, turn, 0, own ? ROCK : FOEROCK);
      const Y = y + fall - 1 - sink; if (out > 0) for (const s of [-1, 1]) this.seg(x + s * 2.9, Y + H * 0.2, z + 2.6, x + s * 2.9, Y + H * 0.86, z + 2.6, 0.75 * k * out, c); if (t < 0.1) { this.seg(x, Y + H, z, x, Y + H + 34, z, 5 * k, c); this.seg(x, Y + H, z, x, Y + H + 26, z, 1.8 * k, hot); }
      this.burst(x, y, z, R * 0.95, t, this.lite ? 9 : 15, p.id, c, hot, true);
      const n = 1 - S(0, 0.32, t); if (t >= 0 && n > 0) { this.seg(x - R * 1.5, y + 7.5, z + 3, x + R * 1.5, y + 7.5, z + 3, 2.6 * n, c); this.seg(x - R * 1.3, y + 7.5, z + 3, x + R * 1.3, y + 7.5, z + 3, 1 * n, hot); }
    } };
  }
  private push(p: Bound): Show {
    const U = this.st.unit, own = p.side === 'player', c = this.hue(p.side), hot = this.hot(p.side), C = Math.cos(p.dir), N = Math.sin(p.dir), half = (PUSH.far + 40) / 2, mid = { x: p.pos.x + C * (24 + half - 20), y: p.pos.y + N * (24 + half - 20) }, d = layDecal(this.root, this.st, mid, half, 0.16, [[this.G.lane, veil(own ? 0x1b6f92 : 0x8a2018)]]), n = 6;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, e = t - PUSH.sec, end = p.gone && p.gone < p.at + PUSH.sec ? now - p.gone : e, out = 1 - S(0.12, 0.6, end); d.on(0, (t < 0 ? 0.7 * S(-PUSH.late, 0, t) : 0.7 * out), 1, p.dir); if (out <= 0) return;
      const l = frontOf(p, Math.min(now, p.gone || now)), rise = S(-PUSH.late, -0.02, t), H = 11, go = t > 0 && e < 0; for (let i = 0; i < n; i++) {
        const o = ((i + 0.5) / n * 2 - 1) * PUSH.half, X = p.pos.x + C * l - N * o, Z = p.pos.y + N * l + C * o, y = this.y(X, Z), h = H * (0.86 + 0.2 * rnd(i + p.id) + (i === 2 || i === 3 ? 0.16 : 0)), lean = go ? -0.14 : 0.1 * S(0, 0.2, end); this.G.post.put(X * U, y - h * (1 - rise * (1 - S(0.15, 0.6, end))) - 0.2, Z * U, PUSH.half * 2 / n * U / 0.31, h, 11, lean, -p.dir + PI / 2, go ? 0.03 * Math.sin(real * 50 + i * 2) : 0, own ? ROCK : FOEROCK);
        if (go) { this.puff(X * U - C * 3, y + 1.4, Z * U - N * 3, 4.4, 0.55, DUST, i + real); this.G.rock.put(X * U + C * 3, y + 0.8 + 1.6 * Math.abs(Math.sin(real * 22 + i)), Z * U + N * 3, 0.7, 0.7, 0.7, real * 9 + i, i, 0, 0xa9adb0); }
      }
      const X = (p.pos.x + C * (l + 12)) * U, Z = (p.pos.y + N * (l + 12)) * U, y = this.y(p.pos.x + C * l, p.pos.y + N * l), W = PUSH.half * U * 1.08; for (const [q, w] of [[7, 1.7], [7, 0.6]]) this.seg(X + N * W, y + q, Z - C * W, X - N * W, y + q, Z + C * W, w * rise * out, w > 1 ? c : hot); // 벽을 가로지르는 곧은 빛
      if (go) for (let i = 0; i < 6; i++) { const o = (rnd(i + Math.floor(real * 16)) * 2 - 1) * PUSH.half * U, Q = 10 + 9 * rnd(i + 3); this.seg(X - N * o - C * Q, y + 1.5 + 7 * rnd(i), Z + C * o - N * Q, X - N * o, y + 1.5 + 7 * rnd(i), Z + C * o, 0.5, c); }
      const q = now - p.hitAt; if (p.met.length && q < 0.5) this.burst(p.hit.x * U, this.y(p.hit.x, p.hit.y) + 3, p.hit.y * U, 6, q, 6, p.id, c, hot, true);
    } };
  }
  /** 결투장: 열두 기둥이 차례로 솟고, 사이에 빛 장막이 걸린다. 깨지면 기둥이 바깥으로 무너지고, 끝까지 가면 하늘에서 판결의 빛이 꽂힌다 */
  private duel(p: Bound): Show {
    const U = this.st.unit, own = p.side === 'player', c = this.hue(p.side), hot = this.hot(p.side), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r), M = RING.posts;
    const seat = Array.from({ length: M }, (_, i) => { const w = p.dir + (i + 0.5) / M * TAU, px = p.pos.x + Math.cos(w) * p.r, py = p.pos.y + Math.sin(w) * p.r; return { w, x: px * U, z: py * U, y: this.y(px, py) }; });
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, g = C01((now - p.born) / RING.late), missed = p.gone > 0 && p.foe === null, end = p.gone ? now - p.gone : -1, out = p.gone ? 1 - S(0, 0.5, end) : 1, H = 13;
      if (missed) { d.on(0, 0.4 * out); d.on(1, 0.6 * out); d.on(2, 0); for (const q of seat) this.G.post.put(q.x, q.y - H * (0.45 + 0.55 * S(0, 0.4, end)), q.z, 8, H, 8, 0, -q.w + PI / 2, 0, own ? ROCK : FOEROCK); return; }
      d.on(0, (t < 0 ? 0.42 * g : 0.36) * out); d.on(1, 0.95 * out * S(0, 0.2, g)); d.on(2, t < 0 ? 0.8 : 0.75 * (1 - S(0, 0.4, t)), t < 0 ? 1.02 - 0.6 * g : 1); d.on(3, p.broke ? 0 : t < 0 ? 0 : 0.5 * (1 - S(0.3, 1, t)), 0.98, p.dir);
      // 두 사람 사이를 가르는 곧은 줄
      const wx = -Math.sin(p.dir) * R * S(0.1, 0.8, g) * 0.97, wz = Math.cos(p.dir) * R * S(0.1, 0.8, g) * 0.97; this.seg(x - wx, y + 0.8, z - wz, x + wx, y + 0.8, z + wz, 1.1 * out, c); this.seg(x - wx, y + 0.8, z - wz, x + wx, y + 0.8, z + wz, 0.4 * out, hot);
      seat.forEach((q, i) => {
        const rise = S(0.12 + 0.045 * i, 0.4 + 0.045 * i, g), body = p.posts[i] !== undefined ? this.a.b.units.find((u) => u.uid === p.posts[i]) : null, hp = p.foe === null || p.gone ? 3 : body?.hp ?? 0, hurtAge = body ? now - (body.hurtAt ?? -9) : 9, sh = hurtAge < 0.25 ? (1 - hurtAge / 0.25) * 0.5 * Math.sin(real * 90) : 0;
        if (p.gone && p.broke) { const e = end, s = 1 - S(0.5, 1.1, e), v = 16 + 10 * rnd(i); if (s > 0) this.G.post.put(q.x + Math.cos(q.w) * v * e, q.y + 5 * Math.sin(Math.min(1, e / 0.7) * PI), q.z + Math.sin(q.w) * v * e, 8 * s, H * s, 8 * s, 1.5 * S(0, 0.6, e), -q.w + PI / 2, 0.6 * (rnd(i + 4) - 0.5) * e, own ? ROCK : FOEROCK); }
        else { const h = H * (0.94 + 0.12 * rnd(i + p.id)), down = p.gone ? S(0, 0.55, end) : 0; this.G.post.put(q.x + sh, q.y - h * (1 - rise * (1 - down)) - 0.2, q.z, 8, h, 8, 0, -q.w + PI / 2, (3 - hp) * 0.05 * (i % 2 ? 1 : -1), hp < 3 ? (hp < 2 ? 0x7d7470 : 0xa19b96) : own ? ROCK : FOEROCK); if (rise > 0 && rise < 1) this.puff(q.x, q.y + 1, q.z, 4, 0.5 * (1 - rise), DUST, i); }
        if (p.gone) return; if (rise > 0.9) this.orb(q.x, q.y + H * 1.06, q.z, 1.7 + (hurtAge < 0.25 ? 3 : 0), c);
        // 금 간 기둥: 맞은 만큼 빛의 금이 늘어난다
        for (let k = 0; k < 3 - hp; k++) { let ux = -1.1 + 1.4 * k, uy = H * 0.9; for (let j = 1; j <= 4; j++) { const nx = ux + (j % 2 ? 1.2 : -1) * (0.6 + 0.4 * rnd(j + i + k)), ny = uy - H * 0.19; this.seg(q.x + ux, q.y + uy, q.z + 1.6, q.x + nx, q.y + ny, q.z + 1.6, 0.7, hot); ux = nx; uy = ny; } }
        // 기둥 사이의 빛 장막. 셋째 기둥 자리마다 곧은 줄
        const o = seat[(i + 1) % M], X = (q.x + o.x) / 2, Z = (q.z + o.z) / 2, l = Math.hypot(o.x - q.x, o.z - q.z); if (t >= 0) { const f = 1 - S(0, 0.5, t); this.G.wall.put(X, Math.min(q.y, o.y), Z, l, H * (0.62 + 1.6 * f + 0.04 * Math.sin(real * 3 + i)), 1, 0, -Math.atan2(o.z - q.z, o.x - q.x), 0, c); for (const b of [0.36, 0.7]) this.seg(q.x, q.y + H * b, q.z, o.x, o.y + H * b, o.z, b < 0.5 ? 0.5 : 0.75, b < 0.5 ? c : hot); if (f > 0) this.seg(q.x, q.y, q.z, q.x, q.y + 46 * (1.1 - f), q.z, 2.6 * f, i % 2 ? c : hot); }
      });
      if (t >= 0 && !p.gone) { const left = C01((p.until - now) / RING.sec), n = this.lite ? 30 : 48; for (let i = 0; i < n * left; i++) { const a = -PI / 2 + i / n * TAU, b = -PI / 2 + (i + 0.7) / n * TAU, r = R * 0.9; this.seg(x + Math.cos(a) * r, y + 0.9, z + Math.sin(a) * r, x + Math.cos(b) * r, y + 0.9, z + Math.sin(b) * r, 0.9, hot); } }
      if (t >= 0 && t < 0.6) for (let i = 0; i < M; i += this.lite ? 3 : 2) this.burst(seat[i].x, seat[i].y, seat[i].z, 6, t, 4, p.id + i, c, hot, true);
      if (p.gone && !p.broke && p.gone >= p.until - 0.1) { const e = end, k = 1 - S(0.05, 0.55, e), X = p.hit.x * U, Z = p.hit.y * U, Y = this.y(p.hit.x, p.hit.y); if (k > 0) { this.seg(X, Y, Z, X, Y + 80, Z, 11 * k, c); this.seg(X, Y, Z, X, Y + 80, Z, 4 * k, hot); this.seg(X - 26, Y + 7.5, Z + 2, X + 26, Y + 7.5, Z + 2, 3 * k, hot); this.orb(X, Y + 5, Z, 16 * k, c); } this.burst(X, Y, Z, 15, e, this.lite ? 8 : 14, p.id + 5, c, hot, true); }
      if (p.gone && p.broke) this.burst(p.hit.x * U, this.y(p.hit.x, p.hit.y) + 3, p.hit.y * U, 14, end, 12, p.id + 7, c, hot, true);
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
