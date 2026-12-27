/**
 * 도하의 그림. 규칙은 hunt.ts (a.hunts 와 몸에 적힌 금 간 갑옷을 읽기만 한다).
 * 곧은 찌르기와 껍질 날의 긁힌 자국, 밧줄 끝에서 날아가는 갈고리, 산 웅덩이, 창대로 넘은 자취, 거수에게 꽂혀 팽팽히 떨리는 줄,
 * 하늘에서 떨어지는 커다란 창, 거수의 턱을 얻으면 땅에서 솟아 다무는 거대한 두 턱.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { spike, sweep } from './hero/bits';
import { SPOIL_BIT, spear } from './hero/doha';
import { dye as paintAll } from './hero/props';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { HUNT, THRUST, cracked, type Hunt, type Trophy } from './hunt';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, OCHRE = 0xffb23e, HOT = 0xfff0cc, STEEL = 0xcfe6f2, ACID = 0xa6ff34, SHELL = 0xd8884a, DUST = 0x9a8560, ROPE = 0xc79a55;
const OF: Record<Trophy, number> = { shell: SHELL, acid: ACID, spring: 0xffd23e, giant: 0xff8a2e };
/** 창의 1m 가 화면에서 얼마인가 (도하의 키에 맞춘다) */
const MAN = 5.9;

const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.5, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 땅의 금: 가운데서 뻗는 들쭉날쭉한 줄 열한 갈래 */
const cracks = () => { const P: number[] = [], C: number[] = []; for (let i = 0; i < 11; i++) { let w = i / 11 * TAU + 0.3 * rnd(i), x = 0, z = 0, h = 0.026; for (let j = 0; j < 7; j++) { const L = 0.145 * (0.7 + 0.5 * rnd(i * 7 + j)), X = x + Math.cos(w) * L, Z = z + Math.sin(w) * L, H = 0.026 * (1 - (j + 1) / 7), nx = -Math.sin(w), nz = Math.cos(w); P.push(x - nx * h, 0, z - nz * h, x + nx * h, 0, z + nz * h, X - nx * H, 0, Z - nz * H, x + nx * h, 0, z + nz * h, X + nx * H, 0, Z + nz * H, X - nx * H, 0, Z - nz * H); for (let k = 0; k < 6; k++) C.push(1, 1, 1, 1 - j * 0.08); x = X; z = Z; h = H; w += 1.9 * (rnd(i * 13 + j) - 0.5); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; };
/** 갈고리: +z 로 날아가고 세 발이 뒤로 굽는다 (길이 1 남짓) */
const grapnel = () => paintAll([[0x9aa3ab, sweep([[0, 0, -0.35], [0, 0, 0.5]], [[0.09, 0.09], [0.12, 0.12]], { seg: 3 })], ...[0, 1, 2].map((i): [number, THREE.BufferGeometry] => { const w = i / 3 * TAU + PI / 2, c = Math.cos(w), s = Math.sin(w); return [i ? 0xb9c1c8 : 0xd9dfe4, sweep([[0, 0, 0.42], [c * 0.3, s * 0.3, 0.62], [c * 0.58, s * 0.58, 0.36], [c * 0.6, s * 0.6, -0.12]], [[0.11, 0.11], [0.1, 0.1], [0.085, 0.085], [0.004, 0.004]], { seg: 10 })]; })]);
/** 거대한 턱 한 짝: 밑동이 원점, 바깥으로 불룩하다가 -x 쪽으로 굽어 뾰족해진다. 안쪽에 뭉툭한 이빨이 다섯 (키 1) */
const mandible = () => { const L: Array<[number, THREE.BufferGeometry]> = [[0x8a5228, sweep([[-0.04, -0.12, 0], [0.12, 0.2, 0], [0.12, 0.52, 0], [-0.08, 0.8, 0], [-0.46, 0.98, 0], [-0.74, 0.92, 0]], [[0.17, 0.2], [0.165, 0.19], [0.14, 0.16], [0.11, 0.13], [0.066, 0.08], [0.004, 0.004]], { seg: 22, up: [0, 0, 1] })], [0x5e3517, sweep([[0.09, -0.05, 0], [0.24, 0.24, 0], [0.225, 0.55, 0], [0.0, 0.88, 0], [-0.34, 1.05, 0]], [[0.07, 0.1], [0.075, 0.1], [0.06, 0.08], [0.045, 0.06], [0.004, 0.004]], { seg: 16, up: [0, 0, 1] })]];
  for (const [x, y, l, h] of [[-0.02, 0.28, 0.2, 0.075], [-0.02, 0.48, 0.25, 0.085], [-0.1, 0.67, 0.25, 0.08], [-0.27, 0.82, 0.21, 0.066], [-0.48, 0.9, 0.15, 0.05]]) { const a = y > 0.75 ? -1.25 : -0.35, dx = -Math.cos(a), dy = Math.sin(a); L.push([0xf0dfb4, spike([[x, y, 0], [x + dx * l * 0.55, y + dy * l * 0.55, 0], [x + dx * l, y + dy * l, 0]], h, 0.8, 8)]); } return paintAll(L); };
const fang = () => paintAll([[0xb98a55, spike([[0.1, -0.1, 0], [0.06, 0.3, 0], [0, 0.66, 0], [-0.12, 1, 0]], 0.22, 0.8, 8)]]);

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), H1 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class HuntFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<HuntFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private roots = new Map<number, THREE.Object3D>(); private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'hunt'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2), solid = (rough: number, metal: number, glow = 0, k = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, vertexColors: true, emissive: glow, emissiveIntensity: k });
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), crack: k(cracks()),
      mist: many(sheet(), spray(), 260, 9), glow: many(soot(), flat(true), 220, 11), spark: many(streak(), flat(true), 620, 12),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 160, 0), cord: many(new THREE.CylinderGeometry(0.5, 0.5, 1, 5).rotateZ(PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: 0x5a3a10, emissiveIntensity: 0.5 }), 160, 0),
      claw: many(grapnel(), solid(0.35, 0.6, 0x223038, 0.6), 12, 0), pike: many(spear().clone(), solid(0.42, 0.45, 0x6a5030, 0.8), 14, 0), jaw: many(mandible(), solid(0.5, 0.1, 0x5a2208, 0.75), 12, 0), fang: many(fang(), solid(0.6, 0, 0x3a1c08, 0.6), 60, 0),
    };
    for (const c of [G.rock, G.pike, G.jaw]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 그늘 · 테 · 편의 테(적은 톱니) · 퍼지는 고리 · 금 */
  private ring(p: Hunt, r: number, c: number, shade = 0x140d06): Decal { const G = this.G, own = p.side === 'player', q = this.hue(p.side, c); return layDecal(this.root, this.st, p.pos, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(q, 0, 2.6)], [own ? G.rim : G.teeth, light(q, 0, 2.4)], [G.hoop, light(q, 0, 2.8)], [G.crack, light(q, 0, 2.6)]]); }
  private along(dx: number, dy: number, dz: number, up: THREE.Vector3): void { V1.set(dx, dy, dz).normalize(); V4.crossVectors(up, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, G = this.G.spark): void {
    const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; this.along(bx - ax, by - ay, bz - az, EYE); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); G.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, G === this.G.cord ? w : 1, E1.x, E1.y, E1.z, c);
  }
  /** +z 를 앞으로 지은 것을 (dx,dy,dz) 쪽으로 놓는다 */
  private point(G: Crowd, x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number, c: number, fat = 1): void { this.along(dx, dy, dz, UP); X1.makeBasis(V4, V2, V1); E1.setFromRotationMatrix(X1); G.put(x, y, z, s * fat, s * fat, s, E1.x, E1.y, E1.z, c); }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 흙먼지와 불티, 튀는 돌 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, dust = DUST, stones = false): void {
    if (t < 0 || t > 1.1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.18 + 0.22 * e) * (0.7 + 0.6 * rnd(i)), 0.6 * (1 - S(0.12, 0.95, t)), dust, i); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.55 * (1 - t / 0.5), i % 3 ? c : HOT); }
    if (stones) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed + 1, sp = R * (0.7 + 0.9 * rnd(i + 3)), u = 20 + 22 * rnd(i + 9), Y = u * t - 38 * t * t; if (Y < -1) continue; const s = (0.6 + 0.9 * rnd(i + 6)) * (1 - S(0.8, 1.1, t)); this.G.rock.put(x + Math.cos(w) * sp * t, y + Y, z + Math.sin(w) * sp * t, s, s, s, t * 6 + i, t * 4, i, 0x7a6a52); }
    const b = 1 - S(0, 0.26, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.95 * b, c); this.orb(x, y + 2, z, R * 0.42 * b, HOT); }
  }
  /** 밧줄: 처진 만큼 휘고, 팽팽하면 곧게 떤다 */
  private rope(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, own: boolean, real: number, taut = 0): void {
    const n = this.lite ? 8 : 16, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, at = (t: number): [number, number, number] => { const q = 4 * t * (1 - t), w = taut * 0.5 * q * Math.sin(real * 60 + t * 9); return [mix(ax, bx, t) + nx * w, mix(ay, by, t) - sag * q, mix(az, bz, t) + nz * w]; };
    let p = at(0); for (let i = 1; i <= n; i++) { const q = at(i / n); this.seg(...p, ...q, 0.27, own ? (i % 2 ? ROPE : 0x9c7336) : i % 2 ? 0xe07a5a : 0x9a3c28, this.G.cord); if (taut) this.seg(...p, ...q, 0.8 * taut, own ? OCHRE : FOE); p = q; }
  }

  /** 몸을 그릴 때마다: 모형이 읽을 전리품과 창끝의 자리를 적는다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (h?.def.key !== 'doha') return; let bits = 0; for (const t of h.hunt.got) bits |= SPOIL_BIT[t.kind]; root.userData.spoils = bits; if (this.roots.get(u.uid) !== root) { if (this.roots.size > 24) this.roots.clear(); this.roots.set(u.uid, root); }
  }
  /** 창끝이나 줄을 쥔 손. 아직 못 보았으면 가슴 앞 */
  private hand(p: Hunt, name: 'spearTip' | 'ropeHand', dir: number): THREE.Vector3 { const u = bodyOf(this.a, this.a.heroes[p.hero]), m = u && this.roots.get(u.uid)?.userData[name] as THREE.Object3D | undefined, U = this.st.unit; if (m) return m.getWorldPosition(H1); const q = u?.pos ?? p.pos; return H1.set(q.x * U + Math.cos(dir) * 5, this.y(q.x, q.y) + 6.6, q.y * U + Math.sin(dir) * 5); }

  update(a: ArenaState, real: number): void {
    this.a = a; if (!this.kit && !a.hunts.length && !a.heroes.some((h) => h.def.key === 'doha')) return; const now = a.b.time;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.hunts) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.broken(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private shown(p: Hunt): boolean { if (inView(this.a, p as never) || inView(this.a, { side: p.side, pos: p.to, r: p.r } as never)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Hunt): Show {
    switch (p.kind) { case 'thrust': return this.thrust(p); case 'hook': return this.hook(p); case 'acid': return this.acid(p); case 'vault': return this.vault(p); case 'spear': return this.spear(p); case 'drop': return this.drop(p); case 'gain': return this.gain(p); }
  }
  /** 금 간 갑옷: 몸 둘레를 떠도는 깨진 껍질 조각과 세로로 난 빛의 금 */
  private broken(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const t of a.b.units) { if (t.hp <= 0) continue; const i = a.info.get(t.uid); if (!i?.crackUntil || cracked(a, i) === 1 || !seen(a, 'player', t)) continue;
      const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), big = i.kind === 'hero', H = big ? 9 : 5, k = S(0, 0.3, i.crackUntil - a.b.time), c = t.side === 'player' ? FOE : SHELL; let px = x - 1.4, py = y + H * 0.92; for (let j = 1; j <= 5; j++) { const X = x + (j % 2 ? 1.3 : -1.2) * (0.6 + 0.5 * rnd(j + t.uid)), Y = y + H * (0.92 - j * 0.15); this.seg(px, py, z + 2.6, X, Y, z + 2.6, 0.75 * k, j % 2 ? c : HOT); px = X; py = Y; }
      for (let j = 0; j < 4; j++) { const w = j / 4 * TAU + real * 1.4, s = (big ? 0.62 : 0.4) * k; this.G.rock.put(x + Math.cos(w) * 4.2, y + H * (0.45 + 0.12 * Math.sin(real * 3 + j)), z + Math.sin(w) * 3.6, s * 1.5, s, s * 0.5, real * 2 + j, w, 0.6, t.side === 'player' ? 0xd06a50 : SHELL); } }
  }

  /* ───────────── 스킬 ───────────── */
  private thrust(p: Hunt): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? OCHRE : FOE, C = Math.cos(p.dir), N = Math.sin(p.dir), L = p.r * U, W = THRUST.wide * U;
    return { live: true, dispose: () => undefined, draw: (now) => {
      const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y) + 6.4, t = now - p.at; if (p.gone && p.gone < p.at) return;
      if (t < 0) { const q = 1 + t / THRUST.late; for (const s of [1, -1]) this.seg(x + C * 6 - N * W * s, y - 5.6, z + N * 6 + C * W * s, x + C * L - N * W * s, y - 5.6, z + N * L + C * W * s, 0.45 * q, c); return; }
      const e = C01(t / 0.34), g = 1 - (1 - C01(t / 0.09)) ** 2, k = 1 - e, l = L * g;
      if (k > 0) { this.seg(x + C * l * 0.12 * (1 + 3 * e), y, z + N * l * 0.12 * (1 + 3 * e), x + C * l, y - 0.6, z + N * l, 4.2 * k, c); this.seg(x + C * l * 0.3, y, z + N * l * 0.3, x + C * l * 1.02, y - 0.6, z + N * l * 1.02, 1.7 * k, HOT); for (const s of [1, -1]) this.seg(x + C * (l - 9) - N * W * s, y - 0.3, z + N * (l - 9) + C * W * s, x + C * l, y - 0.6, z + N * l, 1.6 * k, own ? STEEL : FOE);
        for (let i = 0; i < 3; i++) { const q = L * (0.35 + 0.25 * i), r = (2 + 3.6 * e) * (1 - i * 0.12); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, b = (j + 1) / 8 * TAU, P = (w: number): [number, number, number] => [x + C * q - N * Math.cos(w) * r, y + Math.sin(w) * r, z + N * q + C * Math.cos(w) * r]; this.seg(...P(a), ...P(b), 0.5 * k, i % 2 ? HOT : c); } } }
      const B = 1 - S(0, 0.3, t); if (B > 0) { this.orb(x + C * L * 0.96, y - 0.6, z + N * L * 0.96, 7 * B, c); for (let i = 0; i < 8; i++) { const w = i / 8 * TAU, r = 7 * (1 - B); this.seg(x + C * L + Math.cos(w) * r * 0.4, y + Math.sin(w) * r * 0.4, z + N * L, x + C * L + Math.cos(w) * r, y + Math.sin(w) * r, z + N * L, 0.8 * B, HOT); } }
      if (!p.up || p.n < 2) return; const e2 = (now - p.born - THRUST.again) / 0.5; if (e2 < 0 || e2 > 1) return; const s2 = 1 - (1 - C01(e2 / 0.3)) ** 2, k2 = 1 - S(0.35, 1, e2), q = own ? SHELL : FOE; // 껍질 날이 거꾸로 긁고 지나간 세 줄
      for (const j of [-1, 0, 1]) { let px = x + C * L - N * W * j * 0.8, pz = z + N * L + C * W * j * 0.8; for (let i = 1; i <= 7; i++) { const l2 = L * (1 - 0.82 * s2 * i / 7), o = W * (j * 0.8 + (i % 2 ? 0.28 : -0.28)), X = x + C * l2 - N * o, Z = z + N * l2 + C * o; this.seg(px, y - 4.8, pz, X, y - 4.8, Z, 1.5 * k2, i % 3 ? q : HOT); px = X; pz = Z; } }
      for (let i = 0; i < 10; i++) { const l2 = L * (0.25 + 0.7 * rnd(i + p.id)), o = W * 1.6 * (rnd(i + 5) - 0.5), v = 9 + 10 * rnd(i + 8), T = e2 * 0.6, s = 0.7 * k2; this.G.rock.put(x + C * (l2 - 20 * T) - N * o * (1 + e2), y - 5 + v * T * 2 - 40 * T * T, z + N * (l2 - 20 * T) + C * o * (1 + e2), s * 1.6, s * 0.7, s, i + e2 * 9, i, e2 * 6, 0xa8632e); }
    } };
  }
  private hook(p: Hunt): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? OCHRE : FOE;
    return { live: true, dispose: () => undefined, draw: (now, real) => {
      const tx = p.to.x * U, tz = p.to.y * U, ty = this.y(p.to.x, p.to.y) + (p.uid !== null ? 5.6 : 1.2), e = now - p.hitAt; if (p.met && e < 0.6) { this.burst(tx, ty - 1, tz, 7, e, 6, p.id, p.up ? ACID : c); } if (p.gone) return;
      const h = this.hand(p, 'spearTip', p.dir), l = Math.hypot(tx - h.x, tz - h.z), C = Math.cos(p.dir), N = Math.sin(p.dir), y = p.met ? ty : mix(h.y, ty + 3, C01(l / (p.r * U))); this.rope(h.x, h.y, h.z, tx, y, tz, p.met ? 0 : 1.6 + 1.2 * Math.sin(real * 24), own, real, p.met ? 0.8 : 0); this.point(this.G.claw, tx, y, tz, C, p.met ? -0.3 : 0.05, N, 2.5, own ? 0xffffff : 0xffb0a0);
      if (!p.met) { this.seg(tx - C * 13, y, tz - N * 13, tx + C * 2, y, tz + N * 2, 2, p.up ? ACID : c); this.orb(tx, y, tz, 3, p.up ? ACID : c); }
      if (p.up) for (let i = 0; i < 6; i++) { const v = fr(real * 1.8 + rnd(i)); this.orb(mix(h.x, tx, 0.4 + 0.1 * i), y - 5 * v * v, mix(h.z, tz, 0.4 + 0.1 * i), 1.1 * (1 - v), ACID); }
    } };
  }
  private acid(p: Hunt): Show {
    const U = this.st.unit, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r, ACID, 0x4c8a10);
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const f = S(-0.1, 0.25, now - p.at), k = f * (1 - S(0, 0.45, now - (p.gone || p.until))), e = now - p.hitAt; d.on(0, 0.72 * k, mix(0.4, 1, f)); d.on(1, 0.85 * k, mix(0.4, 1, f)); d.on(2, 0.6 * k, 0.96); d.on(3, 0.6 * k * (1 - S(0, 0.45, e)), 0.2 + 0.78 * S(0, 0.45, e)); if (k < 0.02) return;
      const n = this.lite ? 7 : 14; for (let i = 0; i < n; i++) { const v = fr(real * (0.5 + 0.5 * rnd(i)) + rnd(i + 4)), w = rnd(i + p.id) * TAU, r = R * 0.88 * Math.sqrt(rnd(i + 17)); this.orb(x + Math.cos(w) * r, y + 0.6 + 5 * v, z + Math.sin(w) * r, (0.7 + 1.2 * rnd(i + 2)) * Math.sin(PI * v) * k, i % 3 ? ACID : HOT); if (i % 2 === 0) this.puff(x + Math.cos(w) * r, y + 1.5 + 4 * v, z + Math.sin(w) * r, 3.2 + 2 * v, 0.3 * Math.sin(PI * v) * k, 0x8fc23a, i); }
    } };
  }
  private vault(p: Hunt): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? (p.up ? OF.spring : STEEL) : FOE, d = p.up ? this.ring(p, p.r, OF.spring) : null;
    return { live: true, dispose: () => d?.dispose(), draw: (now) => {
      const ax = p.to.x * U, az = p.to.y * U, ay = this.y(p.to.x, p.to.y), bx = p.pos.x * U, bz = p.pos.y * U, by = this.y(p.pos.x, p.pos.y), t = now - p.born, e = now - p.at, T = p.at - p.born, H = p.up ? 15 : 11; this.burst(ax, ay, az, p.up ? 6 : 4, t, 5, p.id, c);
      const g = C01(t / T), k = 1 - S(0.1, 0.5, e); if (k > 0) for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12; if (a > g || a < g - 0.75) continue; const P = (q: number): [number, number, number] => [mix(ax, bx, q), mix(ay, by, q) + 4 + H * 4 * q * (1 - q), mix(az, bz, q)]; this.seg(...P(a), ...P(Math.min(b, g)), 1.6 * a * k, i % 2 ? c : HOT); }
      if (e < 0) { d?.on(1, 0.7 * g); d?.on(2, 0.6 * g, 0.96); d?.on(0, 0.3 * g); return; } this.burst(bx, by, bz, p.up ? p.r * U * 0.7 : 4.5, e, p.up ? 11 : 5, p.id + 3, c); if (!d) return; d.on(0, 0.35 * (1 - S(0.2, 0.9, e))); d.on(1, 0.8 * (1 - S(0.1, 0.6, e))); d.on(2, 0); d.on(3, 1 - S(0.1, 0.55, e), 0.15 + 0.85 * S(0, 0.35, e)); d.on(4, 0.8 * (1 - S(0.3, 1.1, e)), 0.8);
      // 튕겨 오르는 용수철 고리 셋
      const q = 1 - S(0.15, 0.6, e); if (q > 0) for (let j = 0; j < 3; j++) { const r = p.r * U * (0.3 + 0.5 * S(0, 0.4, e)), Y = by + 1 + (j + 1) * 5 * S(0, 0.4, e); for (let i = 0; i < 14; i++) { const w = i / 14 * TAU, v = (i + 1) / 14 * TAU; this.seg(bx + Math.cos(w) * r, Y + i * 0.12, bz + Math.sin(w) * r, bx + Math.cos(v) * r, Y + (i + 1) * 0.12, bz + Math.sin(v) * r, 0.8 * q, j % 2 ? HOT : c); } }
    } };
  }
  /** 거수 사냥의 창: 날아가 꽂히고, 줄이 팽팽하게 떨며 둘을 끌어당긴다 */
  private spear(p: Hunt): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? (p.up ? OF.giant : OCHRE) : FOE, d = this.ring(p, 46, OCHRE);
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      if (now < p.at || p.gone && !p.met && now - p.gone > 0.4) { for (let i = 0; i < 4; i++) d.on(i, 0); return; } const tx = p.to.x * U, tz = p.to.y * U, ty = this.y(p.to.x, p.to.y), e = now - p.hitAt, hit = p.met > 0; if (hit && e < 0.9) this.burst(tx, ty + 5, tz, 12, e, 10, p.id, c);
      if (p.gone) { for (let i = 0; i < 4; i++) d.on(i, 0); return; } const h = this.hand(p, 'ropeHand', p.dir), dir = hit ? Math.atan2(tz - h.z, tx - h.x) : p.dir, C = Math.cos(dir), N = Math.sin(dir), y = ty + (hit ? 6.5 : 6.2), left = hit ? 1 - C01((now - p.met) / HUNT.bind) : 1;
      this.point(this.G.pike, tx - C * MAN * 0.95, y + (hit ? 2.4 : 0.6), tz - N * MAN * 0.95, C, hit ? -0.42 : -0.06, N, MAN, own ? 0xffffff : 0xffa898, 1.25); this.rope(h.x, h.y, h.z, tx - C * MAN * 1.5, y + (hit ? 4.6 : 1), tz - N * MAN * 1.5, hit ? 0 : 2, own, real, hit ? 1 : 0);
      if (!hit) { this.seg(tx - C * 26, y, tz - N * 26, tx + C * 3, y, tz + N * 3, 3.2, c); this.seg(tx - C * 14, y, tz - N * 14, tx + C * 3, y, tz + N * 3, 1.3, HOT); return; }
      d.move(p.to); d.on(0, 0.4); d.on(1, 0.9, 1); d.on(2, 0.8, 0.9); d.on(3, 0.9, Math.max(0.12, left)); // 좁아지는 고리가 다 오므라들면 내리찍는다
      for (let i = 0; i < 7; i++) { const v = fr(real * 1.6 + rnd(i)), q = mix(0, 1, rnd(i + 5)); this.seg(mix(h.x, tx, q), mix(h.y, y, q), mix(h.z, tz, q), mix(h.x, tx, q) + (rnd(i) - 0.5) * 6 * v, mix(h.y, y, q) + 5 * v, mix(h.z, tz, q) + (rnd(i + 2) - 0.5) * 6 * v, 0.6 * (1 - v), i % 2 ? c : HOT); }
      for (const s of [1, -1]) for (let j = 0; j < 3; j++) { const v = fr(real * 1.5 + j / 3), X = mix(h.x, tx, 0.5 + s * 0.42 * (1 - v)), Z = mix(h.z, tz, 0.5 + s * 0.42 * (1 - v)), k = Math.sin(PI * v); for (const q of [1, -1]) this.seg(X + s * C * 3.2 - N * 2.4 * q, ty + 0.8, Z + s * N * 3.2 + C * 2.4 * q, X, ty + 0.8, Z, 1.1 * k, c); }
    } };
  }
  /** 내리찍기: 하늘에서 커다란 창이 떨어져 박힌다. 거수의 턱이 있으면 두 턱이 땅을 뚫고 솟아 다문다 */
  private drop(p: Hunt): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? (p.up ? OF.giant : OCHRE) : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U, d = this.ring(p, p.r, p.up ? OF.giant : OCHRE), big = MAN * (p.up ? 4.6 : 3.7), a0 = p.dir + PI / 2, tint = own ? 0xffffff : 0xff9a88;
    return { live: true, dispose: () => d.dispose(), draw: (now, real) => {
      const t = now - p.at, w = C01((now - p.born) / HUNT.drop), out = 1 - S(0.75, 1.5, t);
      if (t < 0) { d.on(0, 0.5 * w); d.on(1, w); d.on(2, 0.9 * w, 0.95); d.on(3, 0.9, 1.05 - 0.95 * w); } else { d.on(0, 0.62 * out); d.on(1, 0.8 * (1 - S(0.1, 0.7, t))); d.on(2, 0); d.on(3, 1 - S(0.15, 0.6, t), 0.1 + 0.95 * S(0, 0.4, t)); d.on(4, out * (0.75 + 0.2 * Math.sin(real * 18)), p.up ? 1 : 0.95); }
      const fall = t < 0 ? (1 - w) ** 1.4 : 0, Y = y + big * 1.16 + fall * 70, k = t < 0 ? S(0.12, 0.35, w) : out; if (k > 0.02) { this.point(this.G.pike, x - 0.12 * Y + 0.12 * y, Y, z, 0.12, -1, 0, big * (0.35 + 0.65 * k), tint, 1.7); this.orb(x, y + 3, z, 9 * k, c); if (t < 0.12) for (const q of [-1.6, 0, 1.6]) this.seg(x + q, Y + 46, z, x + q * 0.5, y + (t < 0 ? fall * 70 : 0), z, q ? 1.6 : 3.6, q ? c : HOT); }
      this.burst(x, y, z, R * 0.95, t, this.lite ? 12 : 22, p.id, c, DUST, true); const n = 1 - S(0, 0.4, t); if (t >= 0 && n > 0) for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; this.seg(x, y + 1, z, x + Math.cos(q) * R * 0.5 * (1 - n + 0.4), y + 26 * (1.2 - n), z + Math.sin(q) * R * 0.5 * (1 - n + 0.4), 2.2 * n, i % 2 ? c : HOT); }
      if (!p.up) return; // 두 턱: 내리찍는 순간 솟아 0.16초에 다물고, 문 채로 떨다가 가라앉는다
      const e = t + 0.12; if (e < 0) { for (let i = 0; i < 6; i++) this.puff(x + (rnd(i) - 0.5) * R, y + 1, z + (rnd(i + 3) - 0.5) * R, 4 * w, 0.4 * w, DUST, i); return; } const up = S(0, 0.12, e), shut = S(0.1, 0.24, e), sink = S(0.95, 1.5, t), size = R * 1.12, wob = 0.03 * Math.sin(real * 40) * (1 - S(0.3, 0.8, t));
      for (const s of [0, 1]) { const q = a0 + s * PI, X = x + Math.cos(q) * R * 0.72, Z = z + Math.sin(q) * R * 0.72; this.G.jaw.put(X, y - size * (1.05 * (1 - up) + 1.15 * sink), Z, size, size, size * 1.15, 0, -q, mix(-0.75, 0.1, shut) + wob, tint); }
      const nf = this.lite ? 8 : 12; for (let i = 0; i < nf; i++) { const q = (i + 0.5) / nf * TAU, m = Math.abs(Math.sin(q - a0)); if (m < 0.3) continue; const s = R * 0.34 * (0.7 + 0.5 * rnd(i)), X = x + Math.cos(q) * R * 0.88, Z = z + Math.sin(q) * R * 0.88; this.G.fang.put(X, y - s * (1.1 * (1 - up) + 1.2 * sink), Z, s, s, s, 0, -q, 0.35 * shut, tint); }
      const snap = 1 - S(0.12, 0.4, e); if (shut > 0.6 && snap > 0) { this.orb(x, y + size * 0.62, z, 16 * snap, c); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, r = 9 + 16 * (1 - snap); this.seg(x + Math.cos(q) * r * 0.5, y + size * 0.62 + Math.sin(q) * r * 0.5, z, x + Math.cos(q) * r, y + size * 0.62 + Math.sin(q) * r, z, 1.5 * snap, i % 2 ? c : HOT); } }
    } };
  }
  /** 전리품을 얻었다: 조각이 돌며 몸으로 모여들고 고리가 오른다 */
  private gain(p: Hunt): Show {
    const U = this.st.unit, c = this.hue(p.side, OF[p.what ?? 'shell']); return { live: true, dispose: () => undefined, draw: (now, real) => {
      const t = now - p.born, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), k = S(0, 0.2, t) * (1 - S(0.9, 1.3, t)); if (k <= 0) return; const r = mix(11, 2.4, S(0.1, 0.9, t));
      for (let i = 0; i < 10; i++) { const w = i / 10 * TAU + real * 5, X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, Y = y + 2 + 7 * S(0, 0.9, t) + Math.sin(i) * 1.2, s = 0.36 * k; this.G.rock.put(X, Y, Z, s * 1.4, s, s * 0.7, real * 4 + i, w, 0, c); this.seg(X, Y, Z, x + Math.cos(w - 0.5) * r * 1.1, Y - 0.6, z + Math.sin(w - 0.5) * r * 1.1, 0.4 * k, c); }
      for (let j = 0; j < 2; j++) { const Y = y + 1 + 12 * C01(t * 1.1 - j * 0.25), q = k * (1 - 0.4 * j); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU; this.seg(x + Math.cos(a) * 5.5, Y, z + Math.sin(a) * 5.5, x + Math.cos(b) * 5.5, Y, z + Math.sin(b) * 5.5, 0.7 * q, i % 4 ? c : HOT); } } this.orb(x, y + 6, z, 5 * S(0.6, 0.9, t) * (1 - S(0.95, 1.3, t)), c);
    } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); this.roots.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
