/**
 * 메리디아·누비의 그림. 규칙은 errand.ts (a.errands 와 영웅의 홀씨 떼, 몸에 적힌 볕과 표시를 읽기만 한다).
 * 메리디아: 돌판에 새긴 시각과 놋쇠 바늘, 그 둘레를 도는 볕 한 줄기, 정각에 떠올라 흔들리는 종, 내리꽂히는 한낮, 열두 시부터 차례로 치는 커다란 판.
 * 누비: 곁을 도는 홀씨 떼(꽃가루가 차면 살굿빛으로 물든다), 떨어지는 소포와 돋는 싹, 재채기 가루, 하늘에서 내리는 편지와 끝에 피는 커다란 홀씨 꽃.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { turn as lathe } from './hero/bits';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { DIAL, FLARE, FLOCK, HOURS, NOON, REPLY, SNEEZE, halted, lit, noted, type Errand } from './errand';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, SUN = 0xffc04a, NOONLIT = 0xfff1c4, LEAF = 0x7df04c, POLLEN = 0xffab7c, CREAM = 0xf6fbe2, DUST = 0x9a8560;

/** 편 가르는 테: 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.55, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 부채꼴 (+x 쪽, 반지름 1): 가장자리도 또렷해 볕이 어디까지 드는지 읽힌다 */
const fan = (half: number, n: number, near: number, far: number, edge = 0.35) => { const P: number[] = [], C: number[] = [], ix: number[] = [], M = 7; for (let j = 0; j <= M; j++) for (let i = 0; i <= n; i++) { const u = Math.abs(2 * i / n - 1), w = half * (2 * i / n - 1), r = j / M; P.push(Math.cos(w) * r, 0, Math.sin(w) * r); C.push(1, 1, 1, mix(near, far, r) * (j === M ? 0.5 : 1) * (1 - (1 - edge) * u ** 2)); } for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ix); return g; };
const shapeOf = (p: Array<[number, number]>) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
const flatten = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.deleteAttribute('normal'); return o; }))!;
/** 해시계의 새김: 두 겹 테, 열두 시각의 금, 세 시각마다 굵은 쐐기, 사이사이 잔금 */
const carving = () => { const P: number[] = [], C: number[] = [], bar = (w: number, r0: number, r1: number, h: number, c: number, taper = 1) => { const q = (r: number, s: number): [number, number, number] => { const x = Math.cos(w) * r - Math.sin(w) * s, z = Math.sin(w) * r + Math.cos(w) * s; return [x, 0, z]; }, a = q(r0, -h * taper), b = q(r0, h * taper), d = q(r1, -h), e = q(r1, h); P.push(...a, ...b, ...d, ...b, ...e, ...d); for (let i = 0; i < 6; i++) C.push(1, 1, 1, c); };
  for (const [r, w, c] of [[0.93, 0.012, 1], [0.7, 0.008, 0.8], [0.2, 0.012, 0.9]] as const) for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, b = (i + 1) / 72 * TAU; for (const [q, s] of [[a, -1], [a, 1], [b, -1], [a, 1], [b, 1], [b, -1]] as const) { P.push(Math.cos(q) * (r + s * w), 0, Math.sin(q) * (r + s * w)); C.push(1, 1, 1, c); } }
  for (let i = 0; i < 12; i++) { const w = NOON + i * TAU / 12, big = i % 3 === 0; bar(w, big ? 0.6 : 0.72, 0.9, big ? 0.034 : 0.013, 1, big ? 0.25 : 1); if (i === 0) for (const s of [1, -1]) bar(w + s * 0.085, 0.74, 0.88, 0.009, 1); for (let j = 1; j < 5; j++) bar(w + j * TAU / 60, 0.86, 0.9, 0.006, 0.7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; };
/** 바늘: 돌받침 위에 비스듬히 선 세모난 날 (키 1, +x 쪽으로 기운다) */
const gnomon = () => { const s = new THREE.Shape([[-0.34, 0], [0.42, 0], [0.5, 1], [0.44, 1.02], [0.16, 0.42], [-0.02, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))), b = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 1 }).translate(0, 0.06, -0.035); return b; };
const plinth = () => new THREE.CylinderGeometry(0.62, 0.72, 0.13, 24).translate(0, 0.05, 0);
const bell = () => lathe([[0, 1], [0.1, 0.99], [0.2, 0.93], [0.27, 0.8], [0.3, 0.55], [0.36, 0.28], [0.5, 0.08], [0.56, 0], [0.5, -0.02], [0.42, 0.06], [0.28, 0.3]], 22, 0.5);
/** 홀씨: 갓털이 별처럼 벌어진 씨앗 하나 (너비 2, 화면을 보는 판) */
const seed = () => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const w = PI * (0.06 + 0.88 * i / 8), c = Math.cos(w), n = Math.sin(w), h = 0.034, L = 0.95; l.push(dye(shapeOf([[-n * h, c * h], [c * L - n * h * 0.5, n * L + c * h * 0.5], [c * L + n * h * 0.5, n * L - c * h * 0.5], [n * h, -c * h]]), (x, y) => { const k = 0.55 + 0.6 * Math.hypot(x, y); return [k, k, k, 1]; })); const d = new THREE.CircleGeometry(0.085, 5).translate(c * L, n * L, 0.001); l.push(dye(d, () => [1.25, 1.25, 1.25, 1])); } l.push(dye(shapeOf([[-0.03, 0], [0.03, 0], [0.025, -0.75], [-0.025, -0.75]]), () => [0.6, 0.6, 0.6, 1])); l.push(dye(new THREE.CircleGeometry(0.09, 7).scale(0.7, 1.7, 1).translate(0, -0.85, 0.001), () => [0.45, 0.36, 0.24, 1])); return flatten(l); };
/** 봉한 편지 (너비 2, 화면을 보는 판): 어두운 테가 둘려 어느 땅에서나 보인다 */
const letter = () => flatten([dye(shapeOf([[-1.08, -0.74], [1.08, -0.74], [1.08, 0.74], [-1.08, 0.74]]), () => [0.2, 0.15, 0.1, 0.9]), dye(shapeOf([[-1, -0.66], [1, -0.66], [1, 0.66], [-1, 0.66]]).translate(0, 0, 0.02), (_x, y) => [0.98 + 0.05 * y, 0.94 + 0.05 * y, 0.82, 1]), dye(shapeOf([[-1, 0.66], [1, 0.66], [0, -0.12]]).translate(0, 0, 0.04), () => [0.8, 0.72, 0.56, 1]), dye(new THREE.CircleGeometry(0.24, 12).translate(0, -0.08, 0.06), () => [0.34, 0.62, 0.24, 1])]);
/** 작은 해 (볕에 든 적의 머리 위) */
const sunny = () => { const l: THREE.BufferGeometry[] = [dye(new THREE.CircleGeometry(0.52, 18), () => [0.2, 0.1, 0.02, 0.9]), dye(new THREE.CircleGeometry(0.42, 18).translate(0, 0, 0.02), () => [1.2, 1.1, 0.8, 1])]; for (let i = 0; i < 8; i++) { const w = i / 8 * TAU, c = Math.cos(w), n = Math.sin(w); l.push(dye(shapeOf([[c * 0.6 - n * 0.13, n * 0.6 + c * 0.13], [c * 0.6 + n * 0.13, n * 0.6 - c * 0.13], [c * 0.98, n * 0.98]]).translate(0, 0, 0.03), () => [1, 0.9, 0.6, 1])); } return flatten(l); };
/** 노끈으로 묶은 소포 (너비 2) */
const parcel = () => { const box = (w: number, h: number, d: number, c: [number, number, number]) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.deleteAttribute('uv'); const C = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < C.length; i++) C[i] = c[i % 3]; g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; }; return mergeGeometries([box(2, 1.3, 1.5, [0.62, 0.45, 0.28]), box(0.22, 1.36, 1.56, [0.86, 0.78, 0.56]), box(2.06, 1.36, 0.2, [0.86, 0.78, 0.56])])!; };
/** 싹: 두 잎이 벌어진 어린 줄기 (키 1) */
const sprout = () => { const leaf = (s: number) => { const g = new THREE.BufferGeometry(), p = [0, 0.45, 0, s * 0.3, 0.86, 0.13, s * 0.34, 0.74, -0.12, s * 0.72, 0.92, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; }, stem = new THREE.CylinderGeometry(0.03, 0.05, 0.5, 4).translate(0, 0.25, 0); stem.deleteAttribute('uv'); const l = [leaf(1), leaf(-1), stem].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('normal'); q.computeVertexNormals(); return q; }); return mergeGeometries(l)!; };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
interface Swarm { out: number; hot: number; ring: Decal | null; tail: Vec2 }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class ErrandFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<ErrandFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private swarms = new Map<number, Swarm>(); private a!: ArenaState; private last = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'errand'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), sign = () => new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, side: THREE.DoubleSide, fog: false }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2), brass = () => new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.5, emissive: 0x3a2408, emissiveIntensity: 0.6, flatShading: true });
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), carve: k(carving()), ray: k(fan(DIAL.half, 14, 1, 0.75)), core: k(fan(0.12, 4, 1, 0.5, 0)), hour: k(fan(TAU / 24, 12, 0.5, 1, 0.7)),
      mist: many(sheet(), spray(), 300, 9), glow: many(soot(), flat(true), 420, 11), spark: many(streak(), flat(true), 760, 12), /* 뜻을 알리는 작은 그림은 난전에서도 접히지 않게 깊이를 적는다 (brawl.ts 는 깊이를 안 적는 것만 접는다) */ seed: many(seed(), sign(), 420, 13), letter: many(letter(), sign(), 120, 14), sun: many(sunny(), sign(), 40, 14),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 160, 0), needle: many(gnomon(), brass(), 12, 0), base: many(plinth(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 12, 0), bell: many(bell(), new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.7, emissive: 0x8a5010, emissiveIntensity: 1, side: THREE.DoubleSide }), 8, 0),
      parcel: many(parcel(), new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true }), 10, 0), sprout: many(sprout(), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, emissive: 0x2a7a18, emissiveIntensity: 0.9 }), 220, 0),
    };
    for (const c of [G.rock, G.needle, G.base, G.parcel]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 짙은 그늘 위에 편의 테. 적의 것은 톱니를 하나 더 두른다. 넷째 층은 퍼지는 고리 */
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number, shade = 0x120b08): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], [G.hoop, light(this.hue(side, c), 0, 2.6)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01 || w < 0.02) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  private fluff(x: number, y: number, z: number, s: number, c: number, turn = 0): void { this.G.seed.put(x, y, z, s, s, 1, LEAN, 0, turn, c); }
  /** 땅에 그은 고리 토막 */
  private arc(x: number, y: number, z: number, r: number, a: number, b: number, w: number, c: number, n = 8): void { for (let i = 0; i < n; i++) { const p = mix(a, b, i / n), q = mix(a, b, (i + 1.1) / n); this.seg(x + Math.cos(p) * r, y, z + Math.sin(p) * r, x + Math.cos(q) * r, y, z + Math.sin(q) * r, w, c); } }
  /** 흙먼지와 불티 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, dust = DUST): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.18 + 0.22 * e) * (0.7 + 0.6 * rnd(i)), 0.6 * (1 - S(0.12, 0.95, t)), dust, i); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 14 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.55 * (1 - t / 0.5), i % 3 ? c : NOONLIT); }
    const b = 1 - S(0, 0.26, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.95 * b, c); this.orb(x, y + 2, z, R * 0.42 * b, NOONLIT); }
  }
  /** 정각에 떠오르는 종: 좌우로 흔들리며 소리의 고리를 낸다 */
  private toll(x: number, y: number, z: number, t: number, s: number, R: number, c: number): void {
    if (t < 0 || t > 1.5) return; const k = S(0, 0.14, t) * (1 - S(1.05, 1.5, t)); this.G.bell.put(x, y, z, s * k, s * k, s * k, 0, 0, 0.55 * Math.sin(t * 9) * (1 - 0.5 * t), c === FOE ? 0xff8a70 : 0xffd070); this.orb(x, y + s * 0.4, z, s * 1.1 * k, c);
    for (let j = 0; j < 3; j++) { const f = C01((t - j * 0.2) / 0.75); if (f > 0 && f < 1) this.arc(x, y - s * 0.8, z, R * f, 0, TAU, 1.5 * (1 - f), j % 2 ? NOONLIT : c, 28); }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time; if (!this.kit && !a.errands.length && !a.heroes.some((h) => h.def.key === 'meridia' || h.def.key === 'nubi')) return; const dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.errands) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.flocks(a, real, dt); this.auras(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  /** 내 편 것이거나, 보이는 곳이거나, 쓴 이가 보인다 */
  private shown(p: Errand): boolean { if (inView(this.a, p as never)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Errand): Show {
    switch (p.kind) { case 'dial': return this.dial(p); case 'flare': return this.flare(p); case 'wind': return this.wind(p); case 'hours': return this.hours(p); case 'pod': return this.pod(p); case 'sneeze': return this.sneeze(p); case 'reply': return this.reply(p); case 'mail': return this.mail(p); }
  }
  /** 볕에 든 적과 표시가 붙은 적의 머리 위 */
  private auras(a: ArenaState, real: number): void {
    const U = this.st.unit, now = a.b.time;
    for (const t of a.b.units) {
      if (t.hp <= 0) continue; const i = a.info.get(t.uid); if (!i || !i.lit && !i.noteUntil) continue; const L = lit(a, t), N = noted(a, t), hero = i.kind === 'hero'; if (!L && !N || !seen(a, 'player', t)) continue;
      const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), top = y + (hero ? 19.2 : 8.8), s = hero ? 1.35 : 0.8, own = t.side === 'player'; let X = x - (L && N ? s * 1.1 : 0);
      if (L) { const k = S(0, 0.25, i.lit!.until - now); this.G.sun.put(X, top, z, s * k, s * k, 1, LEAN, 0, real * 0.8, own ? FOE : SUN); this.orb(x, y + (hero ? 6 : 3), z, (hero ? 5 : 2.6) * k, own ? 0x8a2a1c : 0x9a5c10); X += s * 2.4; }
      if (N) { const e = i.noteUntil! - now, k = S(0, 0.4, e), fresh = 1 + 0.5 * S(2.7, 3, e); this.G.letter.put(X, top, z, s * 0.85 * k * fresh, s * 0.85 * k * fresh, 1, LEAN, 0, 0.12 * Math.sin(real * 3 + t.uid), own ? 0xff9a88 : 0xffffff); }
    }
  }
  /** 홀씨 떼: 쉴 때는 누비의 둘레를, 나가면 보낸 곳을 넓게 돈다. 모은 꽃가루만큼 살굿빛으로 물든다 */
  private flocks(a: ArenaState, real: number, dt: number): void {
    const U = this.st.unit, now = a.b.time;
    for (const h of a.heroes) {
      const f = h.def.key === 'nubi' ? h.errand.flock : null, u = f && bodyOf(a, h), had = this.swarms.get(h.id); if (!f || !u || !(h.side === 'player' || seen(a, 'player', u) || inView(a, { side: h.side, pos: f, r: FLOCK.r } as never))) { if (had) { had.ring?.dispose(); this.swarms.delete(h.id); } continue; }
      const w: Swarm = had ?? { out: 0, hot: f.pollen, ring: null, tail: { x: f.x, y: f.y } }; if (!had) this.swarms.set(h.id, w); const out = f.mode === 'stay', own = h.side === 'player', base = own ? LEAF : 0xff8a6a, x = f.x * U, z = f.y * U, y = this.y(f.x, f.y), R0 = 7.2, R1 = FLOCK.r * U * 0.86;
      w.out += (Number(out) - w.out) * Math.min(1, dt * 7); w.hot += (f.pollen - w.hot) * Math.min(1, dt * 5); w.tail.x += (f.x - w.tail.x) * Math.min(1, dt * 9); w.tail.y += (f.y - w.tail.y) * Math.min(1, dt * 9); const dx = (w.tail.x - f.x) * U, dz = (w.tail.y - f.y) * U, hit = 1 - S(0, 0.3, now - f.hitAt), n = this.lite ? 16 : 26, R = mix(R0, R1, w.out);
      if (w.out > 0.03) { w.ring ??= this.ring(h.side, f, FLOCK.r, LEAF, 0x0c1408); w.ring.move(f); w.ring.on(0, 0.34 * w.out); w.ring.on(1, 0.75 * w.out, 1); w.ring.on(2, 0.6 * w.out, 0.97); w.ring.on(3, 0.55 * hit * w.out, 0.4 + 0.6 * S(0, 0.3, now - f.hitAt)); } else if (w.ring) { w.ring.dispose(); w.ring = null; }
      for (let i = 0; i < n; i++) {
        const v = rnd(i + 1), sp = (0.7 + 0.7 * rnd(i + 40)) * (1 + 0.5 * w.out), q = i * 2.4 + real * sp, r = R * (0.45 + 0.6 * Math.sqrt(v)), lag = f.mode === 'stay' ? 0 : 1.6 * rnd(i + 9), Y = y + mix(4 + 9 * rnd(i + 80), 2.5 + 7.5 * rnd(i + 80), w.out) + 1.1 * Math.sin(real * 2.1 + i), hot = v * 0.92 < w.hot, c = hot ? POLLEN : i % 4 ? base : CREAM, s = (0.85 + 0.45 * rnd(i + 20)) * (1 + 1.1 * w.out) * (1 + 0.25 * hit), X = x + Math.cos(q) * r + dx * lag, Z = z + Math.sin(q) * r * 0.9 + dz * lag;
        this.fluff(X, Y, Z, s, c, 0.5 * Math.sin(real * 1.7 + i * 1.3)); if (i % 2 === 0) this.orb(X, Y, Z, s * (hot ? 1.8 : 1.6), hot ? 0xc8602c : own ? 0x4a9a26 : 0x9a3020);
        if (f.mode !== 'home' || Math.abs(dx) + Math.abs(dz) > 3) if (f.mode !== 'stay' && i % 3 === 0) this.seg(X, Y, Z, X + dx * 0.5, Y, Z + dz * 0.5, 0.5, c);
      }
      if (hit > 0 && out) for (let i = 0; i < 6; i++) { const q = i * 2.4 + Math.floor(f.hitAt * 4), r = R1 * rnd(i + f.hitAt); this.puff(x + Math.cos(q) * r, y + 3, z + Math.sin(q) * r, 3 * (1.3 - 0.6 * hit), 0.35 * hit, own ? 0xd9e8a0 : 0xf0b098, i); }
    }
    for (const [id, w] of this.swarms) if (!a.heroes[id] || a.heroes[id].def.key !== 'nubi') { w.ring?.dispose(); this.swarms.delete(id); }
  }

  /* ───────────── 메리디아 ───────────── */
  private dial(p: Errand): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, own = p.side === 'player', c = own ? SUN : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    const d = layDecal(this.root, this.st, p.pos, p.r, 0.16, [[G.murk, veil(0x1a120a)], [G.rim, light(c, 0, 2.6)], [own ? G.rim : G.teeth, light(c, 0, 2.4)], [G.carve, light(own ? 0xe8a848 : 0xff7a5c, 0, 1.5)], [G.ray, light(own ? 0xffb43c : 0xff5a3c, 0, 1.55)], [G.core, light(own ? NOONLIT : 0xffb8a0, 0, 1.2)], [G.hoop, light(c, 0, 2.4)]]);
    return { live: true, draw: (now, real) => { const t = now - p.at, f = S(-DIAL.late, 0, t), k = 1 - S(0, 0.4, now - (p.gone || p.until)), on = t < 0 ? 0 : k, noon = halted(this.a, p) ? 1 : 0, w = p.dir, C = Math.cos(w), N = Math.sin(w), e = now - p.hitAt;
      d.on(0, 0.42 * f * k); d.on(1, 0.85 * f * k, mix(0.4, 1, f)); d.on(2, 0.7 * f * k, 0.965); d.on(3, 0.75 * f * k, mix(0.4, 0.98, f), (1 - f) * -1.2); d.on(4, (noon ? 0.9 : 0.58) * on, 1, w); d.on(5, (noon ? 0.95 : 0.55) * on, 1, w); d.on(6, 0.9 * (1 - S(0, 0.6, e)) * on, 0.2 + 0.8 * S(0, 0.5, e)); if (f * k <= 0.02) return;
      const H = 9.5 * f * k; this.G.base.put(x, y, z, 3.4 * f * k, 3 * f, 3.4 * f * k, 0, 0, 0, 0xb8ab92); this.G.needle.put(x, y + 0.3, z, H * 0.62, H, H * 0.8, 0, -w, 0, own ? 0xd8bc84 : 0xe0a088);
      const tx = x + C * H * 0.3, tz = z + N * H * 0.3, ty = y + H; this.orb(tx, ty, tz, (noon ? 5.5 : 3.4 + 0.5 * Math.sin(real * 6)) * k, c); this.orb(tx, ty, tz, (noon ? 2.6 : 1.5) * k, NOONLIT); if (t < 0) return;
      // 바늘 끝에서 볕의 양끝으로 떨어지는 빛줄기
      for (const s of noon ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]) { const q = w + s * DIAL.half, r = R * 0.98; this.seg(tx, ty, tz, x + Math.cos(q) * r, y + 0.8, z + Math.sin(q) * r, (s ? 0.6 : 1.1 + noon) * k, s ? c : NOONLIT); this.seg(x + Math.cos(q) * R * 0.16, y + 0.6, z + Math.sin(q) * R * 0.16, x + Math.cos(q) * r, y + 0.6, z + Math.sin(q) * r, (s ? 0.75 : 0) * k, c); }
      this.arc(x, y + 0.7, z, R, w - DIAL.half, w + DIAL.half, (1.5 + noon) * k, noon ? NOONLIT : c, 8);
      const n = this.lite ? 4 : 9; for (let i = 0; i < n; i++) { const v = fr(rnd(i + p.id) + real * (0.35 + 0.3 * rnd(i))), q = w + DIAL.half * 1.6 * (rnd(i + 5) - 0.5), r = R * (0.2 + 0.75 * rnd(i + 11)); this.orb(x + Math.cos(q) * r, y + 1 + 7 * v, z + Math.sin(q) * r, 1.1 * Math.sin(PI * v) * k, i % 2 ? c : NOONLIT); }
      // 이번 바퀴에서 지나온 만큼 테에 금빛이 찬다: 종이 언제 울릴지 보인다
      const turn = (p.turned / TAU) % 1; if (turn > 0.02) this.arc(x, y + 0.75, z, R * 1.03, NOON, NOON + turn * TAU, 0.8 * k, own ? NOONLIT : 0xffa890, this.lite ? 16 : 30);
      this.toll(x, y + 13, z, e, 5.2, R, c); if (e < 1) for (const v of this.a.b.units) if (v.hp > 0 && v.side === p.side && this.a.info.get(v.uid)?.kind === 'hero' && Math.hypot(v.pos.x - p.pos.x, v.pos.y - p.pos.y) < p.r + v.radius && seen(this.a, 'player', v)) this.lift(v, e, own ? 0xffe08a : FOE, 5);
    }, dispose: () => d.dispose() };
  }
  /** 낫는 이의 둘레에서 떠오르는 빛 */
  private lift(v: UnitState, e: number, c: number, n: number): void { const U = this.st.unit, x = v.pos.x * U, z = v.pos.y * U, y = this.y(v.pos.x, v.pos.y); for (let i = 0; i < n; i++) { const w = i / n * TAU + 1, f = C01(e * 1.2 - 0.1 * (i % 3)); if (f > 0 && f < 1) { this.seg(x + Math.cos(w) * 3.6, y + 1 + 13 * f, z + Math.sin(w) * 3.6, x + Math.cos(w) * 3.6, y + 5 + 13 * f, z + Math.sin(w) * 3.6, 0.8 * Math.sin(PI * f), c); this.orb(x + Math.cos(w) * 3.6, y + 5 + 13 * f, z + Math.sin(w) * 3.6, 1.6 * Math.sin(PI * f), c); } } }
  private flare(p: Errand): Show {
    const U = this.st.unit, R = p.r * U, c = this.hue(p.side, SUN), d = this.ring(p.side, p.pos, p.r, SUN), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now) => { const t = now - p.at, f = S(-FLARE.late, 0, t), k = p.gone ? 0 : 1 - S(0.35, 1, t); d.on(0, 0.5 * k * S(-FLARE.late, -0.3, t)); d.on(1, 0.85 * k, 1); d.on(2, 0.75 * k, t < 0 ? mix(0.1, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.45, t)) * k, 0.2 + 0.85 * S(0, 0.25, t)); if (k < 0.02) return;
      // 하늘에서 좁혀 내려오는 볕기둥
      const n = this.lite ? 6 : 10; for (let i = 0; i < n; i++) { const w = i / n * TAU + 0.4 * f, r = R * (t < 0 ? mix(1.1, 0.35, f) : mix(0.35, 0.8, S(0, 0.3, t))), a = t < 0 ? 0.25 + 0.9 * f : 1.6 * (1 - S(0.05, 0.5, t)); this.seg(x + Math.cos(w) * r, y + 0.8, z + Math.sin(w) * r, x + Math.cos(w) * r * 0.5 + 5, y + 46, z + Math.sin(w) * r * 0.5 - 7, a, i % 2 ? c : NOONLIT); }
      if (t >= 0) { const b = 1 - S(0, 0.4, t); for (let j = 0; j < 3; j++) this.seg(x, y, z, x + 5, y + 50, z - 7, (9 - 2.4 * j) * b, j ? NOONLIT : c); this.burst(x, y, z, R * 0.9, t, this.lite ? 5 : 9, p.id, c, 0xcaa460); }
    }, dispose: () => d.dispose() };
  }
  /** 태엽 감기: 발밑에서 톱니가 빠르게 돈다 */
  private wind(p: Errand): Show {
    const U = this.st.unit, c = this.hue(p.side, SUN), d = this.ring(p.side, p.pos, 34, SUN);
    return { live: true, draw: (now, real) => { const u = bodyOf(this.a, this.a.heroes[p.hero]), t = now - p.at, k = (p.gone ? 1 - S(0, 0.3, now - p.gone) : 1) * S(0, 0.25, t) * (1 - S(-0.3, 0.1, now - p.until)); if (u) d.move(u.pos); d.on(0, 0.35 * k); d.on(1, 0.6 * k); d.on(2, 0.5 * k, 0.8); d.on(3, 0.8 * (1 - S(0, 0.5, t)), 0.2 + 1.2 * S(0, 0.4, t)); if (!u || k < 0.02 || !seen(this.a, 'player', u)) return;
      const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), R = 34 * U; for (let i = 0; i < 8; i++) { const w = i / 8 * TAU + real * 5; this.seg(x + Math.cos(w) * R * 0.82, y + 0.8, z + Math.sin(w) * R * 0.82, x + Math.cos(w) * R * 1.12, y + 0.8, z + Math.sin(w) * R * 1.12, 2.1 * k, i % 2 ? c : NOONLIT); }
      for (let i = 0; i < 3; i++) { const w = -real * 7 + i * TAU / 3; this.arc(x, y + 4 + i * 3.4, z, 3.6 + 0.5 * i, w, w + 2.4, 1.4 * k, i % 2 ? NOONLIT : c, 6); }
    }, dispose: () => d.dispose() };
  }
  /** 열두 번의 정오: 큰 판이 펼쳐지고 열두 시부터 차례로 볕이 내리친다. 친 시각은 불이 남고, 다음 시각은 미리 어른거린다 */
  private hours(p: Errand): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, own = p.side === 'player', c = own ? SUN : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), last = p.at + (HOURS.n - 1) * HOURS.every, boom = last + HOURS.last;
    const wedge = () => light(own ? 0xffb43c : 0xff5a3c, 0, 1.8), d = layDecal(this.root, this.st, p.pos, p.r, 0.18, [[G.murk, veil(0x1c1208)], [G.rim, light(c, 0, 2.8)], [own ? G.rim : G.teeth, light(c, 0, 2.6)], [G.carve, light(own ? 0xffc060 : 0xff7a5c, 0, 2)], [G.hour, wedge()], [G.hour, wedge()], [G.hour, wedge()], [G.hoop, light(own ? NOONLIT : c, 0, 2.8)]]);
    return { live: true, draw: (now, real) => { const t = now - p.at, f = S(-HOURS.late, -0.05, t), e = now - boom, k = p.gone ? 1 - S(0, 0.35, now - p.gone) : 1 - S(0.5, 1.4, e); d.on(0, 0.55 * f * k); d.on(1, 0.95 * f * k, mix(0.2, 1, f)); d.on(2, 0.8 * f * k, e < 0 && now > last ? mix(0.97, 0.3, S(last, boom, now)) : 0.97); d.on(3, 0.95 * f * k, mix(0.2, 0.98, f), (1 - f) * -2); d.on(7, e < 0 ? 0 : (1 - S(0, 0.6, e)) * k, 0.2 + 0.95 * S(0, 0.3, e));
      const step = Math.floor(t / HOURS.every + 1e-6); for (let j = 0; j < 3; j++) { let i = step - 1 + j; const q = ((i % 3) + 3) % 3, s = t - i * HOURS.every; if (i < 0 || i >= HOURS.n) { d.on(4 + q, 0); continue; } d.on(4 + q, (s < 0 ? 0.3 * S(-0.6, -0.05, s) : 1 - S(0, 0.55, s)) * k, 1, NOON + i * TAU / HOURS.n); }
      if (f * k < 0.02) return; const H = 24 * f * k; G.needle.put(x, y, z, H * 0.62, H, H * 0.8, 0, -(NOON + Math.max(0, Math.min(HOURS.n - 1, t / HOURS.every)) * TAU / HOURS.n), 0, own ? 0xdcc08a : 0xe0a088); G.base.put(x, y, z, 7 * f * k, 4 * f, 7 * f * k, 0, 0, 0, 0xb8ab92); this.orb(x, y + H, z, (7 + 0.8 * Math.sin(real * 7)) * k, c); this.orb(x, y + H, z, 3 * k, NOONLIT);
      for (let i = 0; i < HOURS.n; i++) { const w = NOON + i * TAU / HOURS.n, C = Math.cos(w), N = Math.sin(w), s = t - i * HOURS.every, X = x + C * R * 1.0, Z = z + N * R * 1.0;
        // 이미 친 시각은 테 위에 불로 남는다
        if (s >= 0) { this.orb(X, y + 2.4, Z, (4 + 4 * (1 - S(0, 0.3, s))) * k, c); this.seg(X, y, Z, X, y + 9, Z, 1.1 * k, NOONLIT); } else this.orb(X, y + 1.5, Z, 1.4 * f * k, c);
        if (s >= 0 && s < 0.55) { const b = 1 - S(0.04, 0.5, s); for (const [r, o] of [[0.32, 0], [0.62, -0.16], [0.62, 0.16], [0.88, -0.2], [0.88, 0], [0.88, 0.2]] as const) { const a0 = w + o, gx = x + Math.cos(a0) * R * r, gz = z + Math.sin(a0) * R * r; this.seg(gx, y, gz, gx + 3, y + 42, gz - 5, (r > 0.8 ? 2.6 : 3.4) * b, o ? c : NOONLIT); this.orb(gx, y + 1.5, gz, 6.5 * b, c); if (!this.lite && s < 0.5) this.puff(gx, y + 1.5 + 5 * s, gz, 4 + 6 * s, 0.5 * b, 0xcaa460, i); } for (const o of [-1, 1]) { const a0 = w + o * TAU / 24; this.seg(x + Math.cos(a0) * R * 0.12, y + 0.9, z + Math.sin(a0) * R * 0.12, x + Math.cos(a0) * R, y + 0.9, z + Math.sin(a0) * R, 1.2 * b, c); } } }
      // 다음 시각을 알리는 시곗바늘
      if (t > -0.3 && now < last) { const w = NOON + Math.max(0, t / HOURS.every) * TAU / HOURS.n; this.seg(x, y + 1.2, z, x + Math.cos(w) * R * 0.96, y + 1.2, z + Math.sin(w) * R * 0.96, 1.6, NOONLIT); }
      if (e >= 0 && !p.gone) { const b = 1 - S(0, 0.55, e); for (let i = 0; i < HOURS.n * 2; i++) { const w = NOON + i * TAU / 24, big = i % 2 === 0, r = R * (big ? 0.96 : 0.5), gx = x + Math.cos(w) * r, gz = z + Math.sin(w) * r; if (this.lite && !big) continue; this.seg(gx, y, gz, gx + 4, y + (big ? 50 : 30), gz - 6, (big ? 2.6 : 1.5) * b, big ? c : NOONLIT); this.seg(x + Math.cos(w) * R * 0.12, y + 0.9, z + Math.sin(w) * R * 0.12, gx, y + 0.9, gz, 1.3 * b, c); } this.orb(x, y + 6, z, 9 * b, c); /* 열두 시각이 한꺼번에 솟는다. 가운데를 빛으로 메우면 선 영웅이 안 보인다 */ this.burst(x, y, z, R * 0.5, e * 0.8, this.lite ? 8 : 18, p.id, c, 0xcaa460); this.toll(x, y + 28, z, e, 11, R, c); }
    }, dispose: () => d.dispose() };
  }

  /* ───────────── 누비 ───────────── */
  private pod(p: Errand): Show {
    const U = this.st.unit, R = p.r * U, own = p.side === 'player', c = this.hue(p.side, LEAF), d = this.ring(p.side, p.pos, p.r, LEAF, 0x0c1408), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), N = this.lite ? 14 : 26, seat = Array.from({ length: N }, (_, i) => { const w = i * 2.4 + p.id, r = R * 0.94 * Math.sqrt((i + 0.6) / N); return [w, r, this.y(p.pos.x + Math.cos(w) * r / U, p.pos.y + Math.sin(w) * r / U)]; });
    return { live: true, draw: (now, real) => { const t = now - p.at, end = p.gone || p.until, k = 1 - S(0, 0.5, now - end), f = S(-0.6, 0, t); d.on(0, 0.42 * k * S(-0.6, -0.35, t)); d.on(1, 0.8 * k, 1); d.on(2, 0.7 * k, t < 0 ? mix(0.1, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.85 * (1 - S(0, 0.4, t)), 0.2 + 0.85 * S(0, 0.25, t));
      // 작은 낙하산처럼 홀씨에 매달려 떨어지는 소포
      if (t < 0 && !p.gone) { const v = (1 - C01(1 + t / 0.6)) ** 1.6, h = 40 * v + 1.6; this.G.parcel.put(x, y + h, z, 1.9, 1.9, 1.9, 0.3 * v, real * 2, 0.25 * v); for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + real; this.fluff(x + Math.cos(w) * 2, y + h + 5.5, z + Math.sin(w) * 1.6, 1.7, i % 2 ? c : CREAM, (rnd(i) - 0.5) * 0.7); } return; }
      this.burst(x, y, z, R * 0.7, t, this.lite ? 5 : 8, p.id, c, own ? 0xb8c890 : 0xd8a088); if (t >= 0 && t < 0.5) for (let i = 0; i < 4; i++) { const w = i * TAU / 4 + 0.6, r = R * 0.5 * t * 2; this.G.parcel.put(x + Math.cos(w) * r, y + 1 + 9 * t - 16 * t * t, z + Math.sin(w) * r, 0.8 * (1 - t), 0.5, 0.6, t * 9, i, 0); }
      seat.forEach(([w, r, h], i) => { const g = S(0.05 + 0.4 * r / R, 0.35 + 0.4 * r / R, t) * k, s = (4.4 + 3.4 * rnd(i)) * g; if (g > 0.02) this.G.sprout.put(x + Math.cos(w) * r, h, z + Math.sin(w) * r, s, s * (1 + 0.06 * Math.sin(real * 4 + i)), s, 0.12 * Math.sin(real * 2.2 + i), i * 1.9, 0.12 * Math.cos(real * 1.9 + i), own ? (i % 4 ? 0x66c83a : 0xa8ec60) : i % 4 ? 0xc8604a : 0xe89a70); if (i % 3 === 0 && g > 0.5) { const v = fr(rnd(i + 3) + real * 0.4); this.fluff(x + Math.cos(w) * r + Math.sin(real + i), h + 3 + 9 * v, z + Math.sin(w) * r, 0.75 * Math.sin(PI * v) * k, c, Math.sin(real + i) * 0.4); } });
      for (const id of p.uids) { const v = this.a.b.units.find((b) => b.uid === id); if (v && v.hp > 0 && t < 1.2 && seen(this.a, 'player', v)) this.lift(v, t % 1.2, own ? 0xc8ff9a : FOE, 4); }
    }, dispose: () => d.dispose() };
  }
  private sneeze(p: Errand): Show {
    const U = this.st.unit, R = p.r * U, own = p.side === 'player', c = own ? 0xf2e06a : FOE, d = this.ring(p.side, p.pos, p.r, 0xf2e06a, 0x141208);
    return { live: true, draw: (now, real) => { const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), t = now - p.at, end = p.gone || p.until, k = 1 - S(0, 0.6, now - end), i0 = Math.min(SNEEZE.n - 1, Math.max(0, Math.floor(t / SNEEZE.every + 1e-6))), s = t - i0 * SNEEZE.every, next = i0 < SNEEZE.n - 1 ? S(0.4, SNEEZE.every, s) : 0; d.move(p.pos); d.on(0, 0.32 * k); d.on(1, 0.8 * k); d.on(2, 0.75 * k, t < 0 ? mix(0.1, 0.97, S(-SNEEZE.late, 0, t)) : mix(0.1, 0.97, next)); d.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.4, s)) * k, 0.15 + 0.9 * S(0, 0.25, s));
      const n = this.lite ? 8 : 16; for (let i = 0; i < n; i++) { const w = i * 2.4 + real * 0.3, r = R * (0.15 + 0.8 * rnd(i + 2)) * (t < 0 ? S(-SNEEZE.late, 0, t) : 1); this.puff(x + Math.cos(w) * r, y + 2.5 + 3 * rnd(i) + Math.sin(real * 2 + i), z + Math.sin(w) * r, 5 + 3 * rnd(i + 6), 0.26 * k, own ? (i % 2 ? 0xf0dc78 : 0xd8e890) : 0xf0a080, i + real * 0.2); }
      if (t >= 0 && s < 0.45) { const b = 1 - S(0, 0.45, s), e = S(0, 0.3, s); for (let i = 0; i < (this.lite ? 12 : 24); i++) { const w = i * TAU / 24 + i0, r = R * (0.15 + 0.85 * e) * (0.8 + 0.25 * rnd(i + i0)); this.seg(x + Math.cos(w) * r * 0.7, y + 4, z + Math.sin(w) * r * 0.7, x + Math.cos(w) * r, y + 4 + 3 * rnd(i), z + Math.sin(w) * r, 1.4 * b, i % 2 ? c : CREAM); this.puff(x + Math.cos(w) * r, y + 3, z + Math.sin(w) * r, 4 + 4 * e, 0.45 * b, own ? 0xf6e690 : 0xf0a080, i); if (i % 2) this.fluff(x + Math.cos(w) * r * 0.8, y + 5 + 8 * s, z + Math.sin(w) * r * 0.8, 1.1 * b + 0.3, own ? POLLEN : FOE, w); } this.orb(x, y + 4, z, R * 0.7 * b, c); }
    }, dispose: () => d.dispose() };
  }
  /** 배달: 받는 이 앞에서 편지가 열리고 꽃가루가 감아 오른다 */
  private mail(p: Errand): Show {
    const U = this.st.unit;
    return { live: true, draw: (now) => { const v = this.a.b.units.find((b) => b.uid === p.uids[0]), t = now - p.at, k = 1 - S(0.8, 1.4, t); if (!v || k < 0.02 || !seen(this.a, 'player', v)) return; const x = v.pos.x * U, z = v.pos.y * U, y = this.y(v.pos.x, v.pos.y), own = p.side === 'player', c = own ? LEAF : FOE, rich = p.dmg, pop = S(0, 0.18, t), n = 6 + Math.round(rich * 14);
      this.G.letter.put(x, y + 21 + 3 * S(0, 0.6, t), z + 0.4, 2.3 * pop * k, 2.3 * pop * k, 1, LEAN, 0, 0.18 * Math.sin(t * 9) * (1 - C01(t))); this.orb(x, y + 7, z, (6 + 7 * rich) * (1 - S(0, 0.7, t)), rich > 0.5 ? POLLEN : c); this.arc(x, y + 1, z, 2 + 8 * S(0, 0.5, t), 0, TAU, 1.4 * (1 - S(0, 0.6, t)), c, 16);
      for (let i = 0; i < n; i++) { const f = C01(t * 1.1 - i * 0.035); if (f <= 0 || f >= 1) continue; const w = i * 1.1 + f * 5, r = 4.6 * (1 - 0.4 * f); this.fluff(x + Math.cos(w) * r, y + 1 + 17 * f, z + Math.sin(w) * r, 1.15 * Math.sin(PI * f), i % 3 ? POLLEN : c, w * 0.2); this.orb(x + Math.cos(w) * r, y + 1 + 17 * f, z + Math.sin(w) * r, 1.7 * Math.sin(PI * f), i % 3 ? 0xc8703c : c); }
    }, dispose: () => undefined };
  }
  /** 하늘 가득한 답장: 편지와 홀씨가 눈처럼 내리고, 끝에 커다란 홀씨 꽃이 핀다 */
  private reply(p: Errand): Show {
    const U = this.st.unit, R = p.r * U, own = p.side === 'player', c = this.hue(p.side, LEAF), warm = own ? POLLEN : FOE, d = this.ring(p.side, p.pos, p.r, LEAF, 0x0c1408), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), boom = p.at + REPLY.sec;
    return { live: true, draw: (now, real) => { const t = now - p.at, e = now - boom, f = S(-REPLY.late, 0, t), k = p.gone ? 1 - S(0, 0.4, now - p.gone) : 1 - S(0.7, 1.5, e), beat = fr(Math.max(0, t) / REPLY.every) * REPLY.every, last = S(REPLY.sec - 1.2, REPLY.sec, t); d.on(0, 0.42 * f * k); d.on(1, 0.95 * f * k, mix(0.6, 1, f)); d.on(2, 0.8 * f * k, e < 0 ? mix(0.97, 0.12, last) : 0.97); d.on(3, e < 0 ? (t < 0 ? 0 : 0.32 * (1 - S(0, 0.45, beat))) : (1 - S(0, 0.7, e)) * k, e < 0 ? 0.4 + 0.6 * S(0, 0.45, beat) : 0.15 + S(0, 0.35, e)); if (k < 0.02) return;
      const snow = f * (1 - S(-0.1, 0.5, e)) * k, n = this.lite ? 60 : 120; if (snow > 0.02) for (let i = 0; i < n; i++) { const mailed = i % 5 === 0, v = fr(rnd(i + p.id) + (now - p.born) * (mailed ? 0.34 : 0.24)), w = i * 2.4, r = R * 0.97 * Math.sqrt(rnd(i + 31)), h = 44 * (1 - v), sw = 2.6 * Math.sin(real * 1.6 + i), X = x + Math.cos(w) * r + sw, Z = z + Math.sin(w) * r, g = Math.min(1, v * 6, (1 - v) * 9) * snow; if (h > 44 * (0.2 + f)) continue; if (mailed) this.G.letter.put(X, y + 1 + h, Z, 1.75 * g, 1.75 * g, 1, LEAN, 0.5 * Math.sin(real * 2 + i), 0.7 * Math.sin(real * 1.3 + i), own ? 0xffffff : 0xffc0b0); else { this.fluff(X, y + 1 + h, Z, 1.85 * g, i % 3 ? c : i % 2 ? CREAM : warm, 0.5 * Math.sin(real + i)); if (i % 3 === 0) this.orb(X, y + 1 + h, Z, 3 * g, own ? 0x4a9a26 : 0x8a3020); } }
      // 땅에 쌓이며 부푸는 가운데의 봉오리
      if (e < 0 && t > 0) { const b = 0.35 + 0.65 * t / REPLY.sec; this.orb(x, y + 5 * b, z, 9 * b * (1 + 0.1 * Math.sin(real * 6)) * k, warm); for (let i = 0; i < 12; i++) { const w = i / 12 * TAU + real * 0.6, r = 5.5 * b; this.fluff(x + Math.cos(w) * r, y + 3 + 4 * b + 1.5 * Math.sin(w * 3 + real), z + Math.sin(w) * r, 1.5 * b * k, i % 2 ? warm : c, Math.cos(w) * -0.8); } }
      // 활짝 핀 홀씨 꽃: 반구로 뻗는 갓털
      if (e >= 0 && !p.gone) { const g = 1 - (1 - C01(e / 0.55)) ** 3, b = 1 - S(0.35, 1.2, e), N = this.lite ? 46 : 92; for (let i = 0; i < N; i++) { const v = (i + 0.5) / N, el = Math.acos(1 - v * 0.96), w = i * 2.39996, L = R * 0.92 * g * (0.9 + 0.15 * rnd(i)), X = x + Math.cos(w) * Math.sin(el) * L, Y = y + 2 + Math.cos(el) * L * 0.62, Z = z + Math.sin(w) * Math.sin(el) * L * 0.96; if (i % 2 === 0) this.seg(x, y + 2, z, X, Y, Z, 0.75 * b, i % 4 ? c : CREAM); this.fluff(X, Y + 4 * S(0.5, 1.4, e), Z, (2 + 1.2 * rnd(i + 8)) * b, i % 3 ? warm : CREAM, -Math.cos(w) * Math.sin(el)); this.orb(X, Y, Z, 2.4 * b, i % 3 ? (own ? 0xc8703c : FOE) : c); } this.orb(x, y + 6, z, R * 0.95 * (1 - S(0, 0.45, e)), warm); this.burst(x, y, z, R * 0.85, e * 0.8, this.lite ? 7 : 15, p.id, warm, own ? 0xe8d8a0 : 0xe0a090); }
    }, dispose: () => d.dispose() };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const w of this.swarms.values()) w.ring?.dispose(); this.swarms.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
