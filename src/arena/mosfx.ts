/**
 * 모스의 그림. 규칙은 front.ts (a.fronts 와 영웅의 front 를 읽기만 한다).
 * 손에서 날아가 땅에 박혀 남는 이끼 바위, 자리를 바꾼 두 사람 사이를 엇갈려 지나는 돌바람, 가슴을 친 울림과 안으로 모이는 쐐기,
 * 등 뒤에 솟는 석문과 우리 영웅마다 그 앞에 서는 빛의 문, 대신 받을 때 이어지는 줄. 색으로만 알리지 않는다: 적의 것은 테에 톱니가 있다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { AHEAD, COME, ROCK, STAND, aheadOf, standFor, type Front } from './front';
import { inView } from './groundfx';
import type { P2 } from './hero/forge';
import { AHEAD_AT, boulderGeo, GATE, postGeo, THROW_AT, type FrontMood } from './hero/mos';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, unitOf, type ArenaState, type HeroSt } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, GOLD = 0xffb648, HOT = 0xffeec0, DUST = 0x9a978a, STONE = 0xffffff, FOESTONE = 0xe0aba0;
/** 손에서 떠나는 높이와 앞으로 나온 거리 (장면 단위) */
const HAND = { y: 15.2, z: 3.8 };

const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.92, 0, Math.sin(m) * 0.92); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 40, 5).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.6, 1, Math.hypot(x, z))]);
const shaft = () => dye(new THREE.CylinderGeometry(1, 1, 1, 24, 5, true).translate(0, 0.5, 0), (_x, y) => [1, 1, 1, 0.6 * (1 - y) ** 1.1]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 빛의 문: 키 1, 아래 가운데가 원점. 금은 굵게, 안은 아래로 갈수록 옅게 찬다 */
const gate = (): THREE.BufferGeometry => {
  const P: number[] = [], C: number[] = [], k = 1 / 0.71, put = (p: P2[], c: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(p[i][0], p[i][1], 0); C.push(1, 1, 1, c[i]); } };
  put([[-0.38, 0], [0.38, 0], [0.38, 1], [-0.38, 1]], [0.3, 0.3, 0.14, 0.14]);
  for (const [a, b] of GATE) { const A: P2 = [a[0] * k, (a[1] - 0.27) * k], B: P2 = [b[0] * k, (b[1] - 0.27) * k], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, w = 0.018, x = dx / l * w, y = dy / l * w; put([[A[0] - x - y, A[1] - y + x], [A[0] - x + y, A[1] - y - x], [B[0] + x + y, B[1] + y - x], [B[0] + x - y, B[1] + y + x]], [1, 1, 1, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
};
/** 땅에 난 금: 가운데에서 꺾이며 뻗는다 (반지름 1, 땅에 눕는다) */
const cracks = (): THREE.BufferGeometry => {
  const P: number[] = [], C: number[] = [], n = 11, seg = (a: P2, b: P2, w0: number, w1: number, o: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, q: Array<[number, number]> = [[a[0] + nx * w0, a[1] + ny * w0], [a[0] - nx * w0, a[1] - ny * w0], [b[0] - nx * w1, b[1] - ny * w1], [b[0] + nx * w1, b[1] + ny * w1]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i][0], 0, q[i][1]); C.push(1, 1, 1, o); } };
  for (let i = 0; i < n; i++) { let w = i / n * TAU + 0.4 * rnd(i), p: P2 = [Math.cos(w) * 0.1, Math.sin(w) * 0.1]; const m = 4 + Math.floor(2 * rnd(i + 9)); for (let j = 0; j < m; j++) { const u = j / m, l = 0.17 + 0.07 * rnd(i * 7 + j); w += (rnd(i * 5 + j * 3) - 0.5) * 0.9; const q: P2 = [p[0] + Math.cos(w) * l, p[1] + Math.sin(w) * l]; seg(p, q, 0.017 * (1 - u), 0.017 * (1 - (j + 1) / m), 0.85 - 0.45 * u); if (j === 1) seg(q, [q[0] + Math.cos(w + 0.9) * l * 0.8, q[1] + Math.sin(w + 0.9) * l * 0.8], 0.008, 0, 0.5); p = q; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
};

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), D1 = new THREE.Color();
/** 더해지는 빛은 색을 낮추어 옅게 한다 */
const dim = (c: number, k: number): number => { D1.set(c).multiplyScalar(C01(k)); return D1.getHex(); };

export class MosFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<MosFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'front'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const L = this.lite ? 0.6 : 1, n = (q: number) => Math.ceil(q * L), stone = () => new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true });
    const big = boulderGeo().clone(); for (const name of Object.keys(big.attributes)) if (!['position', 'normal', 'color'].includes(name)) big.deleteAttribute(name);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), teeth: k(teeth()),
      boulder: many(big, stone(), 12, 0), post: many(postGeo(4), stone(), 18, 0), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), n(90), 0), crack: many(cracks(), flat(), 12, 5), gate: many(gate(), flat(true), 24, 8), shaft: many(shaft(), flat(true), 8, 7), mist: many(new THREE.PlaneGeometry(2, 2), spray(), n(120), 9), glow: many(soot(), flat(true), n(70), 11), spark: many(streak(), flat(true), n(320), 12),
    };
    G.boulder.mesh.castShadow = G.post.mesh.castShadow = true; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private ring(p: Front, r: number, shade = 0x1e2018): Decal { const G = this.G, own = p.side === 'player', q = own ? GOLD : FOE; return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(q, 0, 2.6)], [own ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(own ? HOT : q, 0, 2.4)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, lay = false): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; V1.set(bx - ax, by - ay, bz - az).normalize(); V4.crossVectors(lay ? UP : EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 흙먼지와 튀는 돌 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, own: boolean, lit = 1): void {
    if (t < 0 || t > 1.2) return; if (this.lite) n = Math.ceil(n * 0.6); const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.25 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), k = 0.55 * (1 - S(0.12, 1, t)); if (k > 0.02) { const s = R * (0.16 + 0.2 * e) * (0.7 + 0.6 * rnd(i)); this.G.mist.put(x + Math.cos(w) * d, y + 1 + 4 * t * rnd(i + 4), z + Math.sin(w) * d, s, s * 0.88, k, LEAN, 0, i, DUST); } }
    if (t < 0.75) for (let i = 0; i < n * 1.4; i++) { const w = i * 2.4 + seed, sp = R * (0.5 + 1.1 * rnd(i + seed)), u = 13 + 18 * rnd(i + 5), q = (0.35 + 0.02 * R + 0.6 * rnd(i + 9)) * (1 - S(0.5, 0.75, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, 0.6 + u * t - 38 * t * t), z + Math.sin(w) * sp * t, q, q, q, t * 7 + i, t * 5, i, i % 4 ? 0x84857c : 0x5c6840); }
    const b = lit * (1 - S(0, 0.24, t)); if (b > 0) { this.orb(x, y + 2, z, R * 0.7 * b, own ? GOLD : FOE); this.orb(x, y + 2, z, R * 0.3 * b, HOT); }
  }
  private stone(x: number, y: number, z: number, h: number, w: number, rx: number, ry: number, rz: number, own: boolean): void { if (h > 0.05) this.G.post.put(x, y, z, w / 0.25, h, w / 0.25, rx, ry, rz, own ? 0x8d8e84 : 0x9a7268); }

  /** 몸을 그릴 때마다: 문짝의 빛과 마무리 내려치기를 모형에 적는다 (hero/mos.ts 의 FrontMood) */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (h?.def.key !== 'mos') return; const now = a.b.time, p = aheadOf(a, h), e = a.fronts.find((q) => q.kind === 'ahead' && q.hero === h.id && q.gone && q.n), m = (root.userData.front ??= { on: 0, stood: 9, slam: 9 }) as FrontMood;
    m.on = p ? S(AHEAD_AT - 0.1, AHEAD_AT + 0.5, now - p.born) : 0; m.stood = Math.max(0, now - h.front.at); m.slam = e ? now - e.hitAt : 9;
  }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.fronts.length && !a.heroes.some((h) => h.def.key === 'mos')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.fronts) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    for (const h of a.heroes) if (h.def.key === 'mos') this.guard(a, h, now, real);
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Front): boolean { if (inView(this.a, p as never) || p.kind !== 'rock' && p.kind !== 'trade' && inView(this.a, { side: p.side, pos: p.pos, r: 40 } as never)) return true; if (p.kind === 'rock') return inView(this.a, { side: p.side, pos: p.from, r: 40 } as never); const u = p.kind === 'trade' && p.uid !== null ? unitOf(this.a, p.uid) : bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Front): Show { switch (p.kind) { case 'rock': return this.boulder(p); case 'trade': return this.trade(p); case 'come': return this.come(p); case 'ahead': return this.ahead(p); } }

  /** 대신 받은 순간: 맞은 우리 영웅 앞에 작은 빛의 문이 번쩍이고, 거기서 모스의 문짝까지 줄이 이어진다 */
  private guard(a: ArenaState, h: HeroSt, now: number, real: number): void {
    const U = this.st.unit, c = bodyOf(a, h); if (!c || c.hp <= 0 || !seen(a, 'player', c)) return; const own = h.side === 'player', col = own ? GOLD : FOE, up = aheadOf(a, h), t = now - h.front.at, o = h.front.to >= 0 ? a.heroes[h.front.to] : null, u = o && bodyOf(a, o);
    const cx = c.pos.x * U, cz = c.pos.y * U, cy = this.y(c.pos.x, c.pos.y);
    if (u && t >= 0 && t < 0.4 && seen(a, 'player', u)) {
      const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), k = 1 - S(0.08, 0.4, t), q = S(0, 0.22, t), n = 5;
      for (let i = 0; i < n; i++) { const e = (v: number): [number, number, number] => [mix(x, cx, v), mix(y + 6, cy + 7, v) + 3 * Math.sin(PI * v), mix(z, cz, v)], A = e(i / n), B = e((i + 1) / n); this.seg(...A, ...B, (0.35 + 0.5 * C01(1 - Math.abs(q - i / n) * 3)) * k, col); }
      const g = e2(q); this.orb(mix(x, cx, g), mix(y + 6, cy + 7, g) + 3 * Math.sin(PI * g), mix(z, cz, g), 2.4 * k, HOT); this.orb(cx, cy + 6, cz, 4 * S(0.15, 0.25, t) * k, col);
      if (!up) this.G.gate.put(x, y + 0.4, z + 3.2, 8 * (1 + 0.1 * q), 8.5, 1, LEAN * 0.4, 0, 0, dim(col, 0.75 * k));
    }
    // 모두의 앞에: 우리 영웅마다 앞에 빛의 문이 선다. 멀어지면 사라져, 어디까지 대신 받는지 보인다
    if (!up) return; const age = now - up.born, left = up.until - now;
    for (const m of a.heroes) { if (m === h || m.side !== h.side) continue; const v = bodyOf(a, m); if (!v || v.hp <= 0 || !seen(a, 'player', v) || standFor(a, m, v)?.q !== h) continue;
      const far = Math.hypot(v.pos.x - c.pos.x, v.pos.y - c.pos.y), on = S(0, 0.3, age - AHEAD_AT - far / 1400) * S(0, 0.35, left); if (on < 0.01) continue; const x = v.pos.x * U, z = v.pos.y * U, y = this.y(v.pos.x, v.pos.y), d = nearest(a, v), w = d ?? v.facing, r = v.radius * U + 2.6, hit = h.front.to === m.id ? 1 - S(0, 0.3, t) : 0, X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, H = 10 + 1.5 * hit;
      this.G.gate.put(X, y + 0.3 - 3 * (1 - on), Z, H, H * on, 1, 0, PI / 2 - w, 0, dim(col, (0.75 + 0.15 * Math.sin(real * 5 + m.id)) * on + 0.6 * hit)); for (const s of [1, -1]) this.seg(X + Math.sin(w) * 2.6 * s, y + 0.3, Z - Math.cos(w) * 2.6 * s, X - Math.sin(w) * 2.6 * s, y + 0.3, Z + Math.cos(w) * 2.6 * s, 1.1 * on, col, true); if (hit > 0) this.orb(X, y + 5, Z, 6 * hit, col); }
  }

  /* ───────────── 스킬 ───────────── */
  /** 돌 던지기: 손에서 떠난 바위가 돌며 날아가 박힌다. 남은 바위 둘레에 가려 주는 자리의 테가 보인다 */
  private boulder(p: Front): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p, p.r), sh = this.ring(p, ROCK.r), rest = Math.min(4.6, 2.4 + R * 0.15), turn = p.id * 1.7, w = Math.atan2(p.pos.y - p.from.y, p.pos.x - p.from.x);
    return { live: true, dispose: () => { d.dispose(); sh.dispose(); }, draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = p.n ? now - p.hitAt : -1, q = C01((now - p.born - THROW_AT) / (ROCK.late - THROW_AT));
      if (t < 0) { if (p.gone) { d.on(0, 0); d.on(1, 0); d.on(2, 0); d.on(3, 0); return; } const s = C01((now - p.born) / ROCK.late); d.on(0, 0.5 * s); d.on(1, 0.9); d.on(2, 0.8, own ? 0.95 : 1); d.on(3, 0.8 * s, Math.max(0.05, s)); if (now - p.born < THROW_AT) return;
        const ax = p.from.x * U + Math.cos(w) * HAND.z, az = p.from.y * U + Math.sin(w) * HAND.z, ay = this.y(p.from.x, p.from.y) + HAND.y, X = mix(ax, x, q), Z = mix(az, z, q), Y = mix(ay, y + rest * 0.5, q) + 9 * Math.sin(PI * q), k = mix(2.7, rest, q); this.G.boulder.put(X, Y, Z, k, k, k, q * 7, turn, q * 3, own ? STONE : FOESTONE);
        for (let i = 0; i < 5; i++) { const v = Math.max(0, q - 0.07 * (i + 1)), m = Math.max(0, v - 0.1), o = (i - 2) * 0.8, pt = (n: number): [number, number, number] => [mix(ax, x, n) - Math.sin(w) * o, mix(ay, y + 2, n) + 9 * Math.sin(PI * n), mix(az, z, n) + Math.cos(w) * o]; this.seg(...pt(m), ...pt(v), 0.7, own ? GOLD : FOE); } return; }
      const out = p.gone ? S(0, 0.9, now - p.gone) : 0, g = 1 - (1 - C01(t / 0.3)) ** 3, drop = 0.35 * (1 - S(0, 0.16, t)); d.on(0, 0.55 * (1 - S(0.6, 1.4, t))); d.on(1, 1 - S(0.2, 0.9, t)); d.on(2, 0.7 * (1 - S(0.2, 0.9, t)), own ? 0.95 : 1); d.on(3, 1 - S(0.05, 0.5, t), Math.max(0.05, g));
      const k = S(0.25, 0.6, t) * (1 - out); sh.on(0, 0.12 * k); sh.on(1, 0.75 * k); sh.on(2, 0.5 * k, own ? 0.94 : 1); sh.on(3, 0.22 * k * (0.5 + 0.5 * Math.sin(real * 2.4)), 0.99);
      this.G.boulder.put(x, y + rest * (0.5 + drop) - rest * 1.7 * out, z, rest * (1 + 0.08 * Math.sin(t * 30) * (1 - S(0, 0.25, t))), rest, rest, 0.12, turn, 0.1, own ? STONE : FOESTONE); this.G.crack.put(x, y + 0.24, z, R * 0.9 * g * (1 - out), 1, R * 0.9 * g * (1 - out), 0, turn, 0, 0x22221c);
      this.burst(x, y, z, R * 0.95, t, 12, p.id, own); if (p.gone) this.burst(x, y, z, 4, now - p.gone, 6, p.id + 5, own, 0);
    } };
  }
  /** 자리 바꾸기: 돌바람 두 줄기가 엇갈려 지나가고, 모스가 선 자리에는 석문이 잠깐 섰다 꺼진다. 구해진 이는 빛 고리가 맞는다 */
  private trade(p: Front): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, R = p.r * U, d = this.ring(p, p.r), e = layDecal(this.root, this.st, p.from, 62, 0.16, [[this.G.hoop, light(c, 0, 2.4)], [this.G.rim, light(HOT, 0, 2.4)]]);
    return { live: true, dispose: () => { d.dispose(); e.dispose(); }, draw: (now) => {
      const t = now - p.born, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), X = p.from.x * U, Z = p.from.y * U, Y = this.y(p.from.x, p.from.y), g = 1 - (1 - C01(t / 0.28)) ** 3, k = 1 - S(0.15, 0.75, t);
      d.on(0, 0.5 * (1 - S(0.4, 1.1, t))); d.on(1, 1 - S(0.3, 1, t)); d.on(2, 0.8 * k, own ? 0.96 : 1); d.on(3, 1 - S(0.05, 0.55, t), Math.max(0.05, g)); e.on(0, 0.9 * k, 1.5 - 0.5 * g); e.on(1, 1 - S(0.4, 1, t));
      const L = Math.hypot(X - x, Z - z) || 1, nx = -(Z - z) / L, nz = (X - x) / L, arc = Math.min(7, L * 0.22), n = 9;
      for (const s of [1, -1]) for (let i = 0; i < n; i++) { const at = (v: number): [number, number, number] => { const b = Math.sin(PI * v) * arc * s; return [mix(X, x, v) + nx * b, mix(Y, y, v) + 5 + (s > 0 ? 1.5 : 0), mix(Z, z, v) + nz * b]; }, v = s > 0 ? i / n : 1 - i / n, v2 = s > 0 ? (i + 1) / n : 1 - (i + 1) / n, h = S(0, 0.16, t - i * 0.012) * (1 - S(0.16, 0.5, t - i * 0.016)); if (h > 0.01) { this.seg(...at(v), ...at(v2), (s > 0 ? 2.1 : 1.3) * h, s > 0 ? c : HOT); const q = at(v), m = h * 2.2; if (i % 2) this.G.mist.put(q[0], q[1] - 3, q[2], m, m, 0.4 * h, LEAN, 0, i, DUST); } }
      const a = S(0, 0.1, t) * (1 - S(0.35, 0.8, t)); if (a > 0.01) this.G.gate.put(x, y + 0.3, z - 3, 17, 17 * S(0, 0.14, t), 1, 0, 0, 0, dim(c, a)); this.G.crack.put(x, y + 0.24, z, R * 0.85 * g * (1 - S(0.8, 1.15, t)), 1, R * 0.85 * g * (1 - S(0.8, 1.15, t)), 0, p.id, 0, 0x22221c); this.burst(x, y, z, R * 0.9, t, 11, p.id, own);
      for (let i = 0; i < 8; i++) { const w = i / 8 * TAU, r = 3.4, h = S(0, 0.2, t) * k; this.seg(X + Math.cos(w) * r, Y + 1 + 9 * t, Z + Math.sin(w) * r, X + Math.cos(w) * r, Y + 3.5 + 13 * t, Z + Math.sin(w) * r, 0.55 * h, c); }
    } };
  }
  /** 이리 와: 가슴을 친 울림이 겹겹이 퍼지고, 둘레의 쐐기들이 모스를 향해 모여든다 */
  private come(p: Front): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, R = p.r * U, d = this.ring(p, p.r), w2 = layDecal(this.root, this.st, p.pos, p.r, 0.2, [[this.G.hoop, light(c, 0, 2.4)], [this.G.hoop, light(c, 0, 2)]]);
    return { live: true, dispose: () => { d.dispose(); w2.dispose(); }, draw: (now, real) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.at, out = p.gone ? 1 - S(0, 0.35, now - p.gone) : 1, hit = p.n > 0; d.move(p.pos); w2.move(p.pos);
      if (!hit) { const k = p.gone ? 0 : C01((now - p.born) / COME.late); d.on(0, 0.25 * k); d.on(1, 0.9 * k); d.on(2, 0.7 * k, own ? 0.97 : 1); d.on(3, 0, 1); w2.on(0, 0); w2.on(1, 0); this.orb(x, y + 8, z, 3 * k, c); return; }
      const wave = (b: number) => { const q = (t - b) / 0.45; return q > 0 && q < 1 ? [(1 - q) ** 0.7, 1 - (1 - q) ** 2] : [0, 1]; }, [a0, s0] = wave(0), [a1, s1] = wave(0.13), [a2, s2] = wave(0.26); d.on(0, 0.16 * out); d.on(1, 0.8 * out * (1 - 0.4 * S(0.4, 1, t))); d.on(2, 0.5 * out, own ? 0.97 : 1); d.on(3, a0, Math.max(0.05, s0)); w2.on(0, 0.8 * a1, Math.max(0.05, s1)); w2.on(1, 0.6 * a2, Math.max(0.05, s2));
      const b = 1 - S(0, 0.3, t); this.orb(x, y + 8, z, 9 * b, c); this.orb(x, y + 8, z, 4 * b, HOT); this.burst(x, y, z, 6, t, 7, p.id, own, 0);
      // 안으로 모이는 쐐기: 땅에 눕혀 세 겹
      const n = this.lite ? 10 : 16; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.1, v = fr(real * 1.1 + (i % 2) * 0.5), r = mix(R * 0.94, R * 0.3, v), k = Math.sin(PI * v) * out * S(0.1, 0.3, t); if (k < 0.02) continue; const tip: [number, number, number] = [x + Math.cos(a) * r, y + 0.5, z + Math.sin(a) * r]; for (const s of [1, -1]) { const q = a + s * 0.62 * 1.1, l = 3; this.seg(tip[0] + Math.cos(q) * l, y + 0.5, tip[2] + Math.sin(q) * l, ...tip, 0.95 * k, c, true); } }
    } };
  }
  /** 모두의 앞에: 등 뒤로 커다란 석문이 솟아 처마돌이 얹히고 문이 열린다. 문짝을 박는 순간 땅이 갈라진다. 끝날 때 입은 만큼 크게 터진다 */
  private ahead(p: Front): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? GOLD : FOE, R = AHEAD.blast * U, home = { ...p.pos }, d = this.ring(p, AHEAD.blast), far = layDecal(this.root, this.st, p.pos, p.r, 0.18, [[this.G.hoop, light(c, 0, 2)], [this.G.rim, light(c, 0, 2.2)]]), near = this.ring(p, STAND.r * 0.42);
    return { live: true, dispose: () => { d.dispose(); far.dispose(); near.dispose(); }, draw: (now, real) => {
      const t = now - p.born, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), on = t - AHEAD_AT, end = p.gone && p.n ? now - p.hitAt : -1, cut = p.gone ? 1 - S(0, 0.3, now - p.gone) : 1, load = C01(p.bank * AHEAD.back / (p.dmg * AHEAD.most)), rush = S(p.until - 1, p.until, now);
      d.move(p.pos); near.move(p.pos); far.move(p.pos);
      if (end < 0) {
        const g = 1 - (1 - C01(on / 0.7)) ** 3, b = on < 0 ? 0 : 1 - S(0.35, 1, on); d.on(0, (0.25 * S(0, 0.4, t) * (1 - S(0.9, 1.6, t)) + 0.3 * rush) * cut); d.on(1, 0.9 * rush * cut); d.on(2, 0.8 * rush * cut, own ? 0.97 : 1); d.on(3, Math.max(b, 0.7 * rush * fr(real * 2)) * cut, rush > 0.01 && b < 0.01 ? Math.max(0.1, 1 - fr(real * 2) * 0.9) : Math.max(0.05, Math.min(1, g * 1.6))); far.on(0, on < 0 ? 0 : (1 - S(0.4, 1, on)) * 0.8 * cut, Math.max(0.05, g)); far.on(1, on < 0 ? 0 : 0.4 * S(0.3, 0.8, on) * cut, 1, 0);
        const k = S(0, 0.3, on) * cut; near.on(0, 0.3 * k); near.on(1, k); near.on(2, 0.8 * k, own ? 0.9 : 1); near.on(3, (0.35 + 0.5 * load) * k, 0.96);
        // 석문: 시전한 자리의 등 뒤(화면 위쪽)에 솟았다가 1.9초 뒤 가라앉는다
        const hx = home.x * U, hz = home.y * U - 7.5, hy = this.y(home.x, home.y - 7.5 / U), sink = S(1.9, 2.6, t), up = 1 - sink, H = 25, wide = 8.4, shake = 0.15 * Math.sin(real * 60) * (1 - S(0.4, 0.6, t)); if (up > 0.01 && cut > 0) {
          for (const s of [-1, 1]) { const r = S(s < 0 ? 0 : 0.08, s < 0 ? 0.3 : 0.38, t); this.stone(hx + s * wide + shake, hy - H * (1 - r * up), hz, H, 4.4, 0, 0, 0, own); if (t > 0.02 && t < 1.2) this.burst(hx + s * wide, hy, hz, 5, t - (s < 0 ? 0.04 : 0.12), 5, p.id + s, own, 0); }
          const r = S(0.28, AHEAD_AT, t); if (r > 0) this.stone(hx - wide - 4.2 + shake, hy + H * up + 2 + 16 * (1 - r ** 2) - 3 * sink, hz, (wide + 4.2) * 2, 4.6, 0, 0, -PI / 2, own);
          const o = S(AHEAD_AT, AHEAD_AT + 0.2, t) * up * cut; if (o > 0.01) { this.G.gate.put(hx, hy + 0.5, hz + 0.6, 20 * 1.0, 22 * up, 1, 0, 0, 0, dim(c, 0.95 * o)); this.orb(hx, hy + 11 * up, hz + 0.4, 15 * o, dim(c, 0.8)); this.orb(hx, hy + 11 * up, hz + 0.5, 7 * o, dim(HOT, 0.8)); for (let i = 0; i < 9; i++) { const w = (i - 4) * 0.2, l = 8 + 22 * S(0, 0.5, on); this.seg(hx + Math.sin(w) * 5, hy + 1, hz + 2, hx + Math.sin(w) * l, hy + 0.6, hz + 2 + Math.cos(w) * l, 1.6 * o * (1 - S(0.5, 1.2, on)), c, true); } }
          if (sink > 0) this.burst(hx, hy, hz, 8, t - 1.95, 8, p.id + 3, own, 0);
        }
        if (on >= 0) { const e = Math.min(1, g * 1.5); if (on < 2.4) this.G.crack.put(home.x * U, this.y(home.x, home.y) + 0.24, home.y * U, R * 0.8 * e * (1 - S(2, 2.4, on)), 1, R * 0.8 * e * (1 - S(2, 2.4, on)), 0, p.id, 0, 0x22221c); this.burst(home.x * U, y, home.y * U, R * 0.62, on, 16, p.id, own); const s = 1 - S(0.05, 0.5, on); if (s > 0.01) { this.G.shaft.put(x, y, z, 6 * s, 46, 6 * s, 0, 0, 0, dim(c, 0.7)); this.G.shaft.put(x, y, z, 2.6 * s, 50, 2.6 * s, 0, 0, 0, dim(HOT, 0.7)); } }
        // 입은 피해가 쌓일수록 몸 둘레를 도는 돌조각과 불티가 는다
        if (k > 0.01) { const n = Math.round(4 + 8 * load); for (let i = 0; i < n; i++) { const w = i / n * TAU + real * (1.2 + load), r = 6.4, q = (0.55 + 0.3 * rnd(i)) * k, Y = y + 4 + 3.5 * rnd(i + 4) + 0.6 * Math.sin(real * 3 + i); this.G.rock.put(x + Math.cos(w) * r, Y, z + Math.sin(w) * r, q, q * 1.4, q, real + i, i, real * 0.7, 0x84857c); this.seg(x + Math.cos(w - 0.34) * r, Y, z + Math.sin(w - 0.34) * r, x + Math.cos(w) * r, Y, z + Math.sin(w) * r, (0.3 + 0.5 * load) * k, c); } } return;
      }
      const g = 1 - (1 - C01(end / 0.35)) ** 3, k = 1 - S(0.15, 0.7, end), big = 1 + 0.25 * load; near.on(0, 0); near.on(1, 0); near.on(2, 0); near.on(3, 0); far.on(0, 0); far.on(1, 0); d.on(0, 0.6 * (1 - S(0.5, 1.1, end))); d.on(1, 1 - S(0.3, 1, end)); d.on(2, 0.9 * k, own ? 0.97 : 1); d.on(3, 1 - S(0.05, 0.6, end), Math.max(0.05, g));
      this.G.crack.put(x, y + 0.24, z, R * 0.95 * g * (1 - S(0.85, 1.15, end)), 1, R * 0.95 * g * (1 - S(0.85, 1.15, end)), 0, p.id + 2, 0, 0x22221c); this.burst(x, y, z, R * 0.9, end, Math.round(20 * big), p.id + 1, own); this.burst(x, y, z, R * 0.45, end - 0.06, 9, p.id + 7, own, 0);
      for (let i = 0; i < 12; i++) { const w = i / 12 * TAU + 0.13, r = R * (0.34 + 0.5 * g) * (0.9 + 0.2 * rnd(i)), h = (7 + 5 * rnd(i + 2)) * big * S(0, 0.12, end - 0.02 * (i % 3)) * (1 - S(0.35, 0.75, end)); if (h > 0.2) this.stone(x + Math.cos(w) * r, y - 1, z + Math.sin(w) * r, h, 2.2, 0.35 * Math.sin(w), 0, -0.35 * Math.cos(w), own); } // 둘레로 돌기둥이 밀려 솟는다
      if (k > 0.01) { this.G.shaft.put(x, y, z, 7 * k * big, 44, 7 * k * big, 0, 0, 0, dim(c, 0.34)); this.G.shaft.put(x, y, z, 3 * k, 50, 3 * k, 0, 0, 0, dim(HOT, 0.5)); this.orb(x, y + 6, z, 16 * k, dim(c, 0.8)); for (let i = 0; i < 18; i++) { const w = i / 18 * TAU, a = R * g * 0.5, b = R * g * 1.05; this.seg(x + Math.cos(w) * a, y + 1.5, z + Math.sin(w) * a, x + Math.cos(w) * b, y + 1.5, z + Math.sin(w) * b, 1.3 * k, c, true); } }
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
const e2 = (q: number): number => q * q * (3 - 2 * q);
/** 가장 가까운 보이는 적이 있는 쪽. 없으면 null */
function nearest(a: ArenaState, u: UnitState): number | null { let b: UnitState | null = null, m = 420 ** 2; for (const t of a.b.units) { if (t.side === u.side || t.hp <= 0 || !heroOf(a, t) || !seen(a, 'player', t)) continue; const d = (t.pos.x - u.pos.x) ** 2 + (t.pos.y - u.pos.y) ** 2; if (d < m) { m = d; b = t; } } return b ? Math.atan2(b.pos.y - u.pos.y, b.pos.x - u.pos.x) : null; }
