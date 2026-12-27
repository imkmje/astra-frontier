/**
 * 라엘·리코의 그림. 규칙은 fate.ts (a.fates 와 손에 든 패, 걸린 판돈을 읽기만 한다).
 * 라엘: 땅 위에 떠서 천천히 도는 여덟 갈래 별, 별을 잇는 금빛 선과 그 안에 고인 밤하늘, 떨어지는 별, 하늘에 박힌 북극성과 별자리판.
 * 리코: 발밑에 부채꼴로 놓인 패, 한꺼번에 날아가는 쇠 패, 튕긴 동전, 차례로 굴러 떨어져 눈을 위로 하고 멎는 큰 주사위.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 패는 무늬로 가린다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { CARDS, COMET, DICE, FACE, FALLING, POLE, SHIFT, SIGN, STAKE, STAR, broken, signs, staked, starAt, starsOf, type Card, type Fate } from './fate';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState, type HeroSt } from './rules';
import { spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, SKY = 0xb8c8ff, GOLD = 0xffd88a, WHITE = 0xfffaf0, DUST = 0x8d7a5e, SOOT = 0x2c2725, COIN = 0xffc95a, RED = 0xe0523a;

/** 편 가르는 테: 우리 것은 매끈하고 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
const flatten = (l: THREE.BufferGeometry[]) => { const q = l.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.deleteAttribute('normal'); return o; }); return mergeGeometries(q)!; };
type P2 = [number, number];
const shapeOf = (p: P2[]) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
/** 별: 긴 네 갈래와 짧은 네 갈래. 가운데가 도톰해 돌면 면이 번쩍인다 (반지름 1) */
const star = () => {
  const P: number[] = [], C: number[] = [], at = (i: number): [number, number, number] => { const w = i / 16 * TAU, r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.55 : 0.2; return [Math.sin(w) * r, Math.cos(w) * r, 0]; };
  for (const z of [0.2, -0.2]) for (let i = 0; i < 16; i++) { const p = at(i), q = at(i + 1), c = i % 2 ? 0.72 : 1.2; P.push(0, 0, z, ...(z > 0 ? q : p), ...(z > 0 ? p : q)); for (let k = 0; k < 3; k++) C.push(c, c, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
};
/** 패 (너비 1.4 · 높이 2): 상아빛 바탕에 어두운 테와 무늬 하나 */
const GLYPH: Record<Card, [P2[][], [number, number, number]]> = {
  blade: [[[[0, 0.72], [0.17, 0.5], [0.17, -0.12], [-0.17, -0.12], [-0.17, 0.5]], [[-0.4, -0.12], [0.4, -0.12], [0.4, -0.27], [-0.4, -0.27]], [[-0.09, -0.27], [0.09, -0.27], [0.09, -0.68], [-0.09, -0.68]]], [0.1, 0.3, 0.52]],
  boots: [[[[-0.28, 0.6], [0.2, 0.6], [0.2, -0.12], [0.5, -0.3], [0.5, -0.58], [-0.36, -0.58], [-0.28, -0.1]]], [0.12, 0.38, 0.1]],
  heart: [[Array.from({ length: 28 }, (_, i): P2 => { const t = i / 28 * TAU, s = Math.sin(t); return [s ** 3 * 0.47, 0.03 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 1.18]; })], [0.68, 0.06, 0.05]],
  bomb: [[Array.from({ length: 20 }, (_, i): P2 => [Math.cos(i / 20 * TAU) * 0.4, Math.sin(i / 20 * TAU) * 0.4 - 0.16]), [[-0.1, 0.2], [0.12, 0.2], [0.12, 0.4], [-0.1, 0.4]], [[0.02, 0.38], [0.14, 0.38], [0.36, 0.62], [0.28, 0.7]]], [0.07, 0.05, 0.04]],
};
const panel = (w: number, h: number, c: number, z: number, k: readonly [number, number, number]) => dye(shapeOf([[-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]]).translate(0, 0, z), () => [k[0], k[1], k[2], 1]);
const card = (c: Card) => { const [l, k] = GLYPH[c]; return flatten([panel(0.74, 1.04, 0.14, 0, [0.09, 0.07, 0.05]), panel(0.66, 0.96, 0.12, 0.015, [1, 0.95, 0.82]), ...l.map((p) => dye(shapeOf(p).translate(0, 0, 0.03), () => [k[0], k[1], k[2], 1])), panel(0.66, 0.96, 0.12, -0.015, [0.5, 0.12, 0.09]).rotateY(0)]); };
/** 동전: 테가 도드라진 두꺼운 판 */
const coin = () => { const g = flatten([dye(new THREE.CylinderGeometry(1, 1, 0.2, 22).rotateX(PI / 2), () => [0.72, 0.5, 0.2, 1]), dye(new THREE.RingGeometry(0.78, 0.98, 22).translate(0, 0, 0.115), () => [1.25, 1.05, 0.7, 1]), dye(new THREE.CircleGeometry(0.78, 20).translate(0, 0, 0.108), () => [0.98, 0.72, 0.32, 1]), dye(shapeOf([[0, 0.5], [0.36, 0], [0, -0.5], [-0.36, 0]]).translate(0, 0, 0.12), () => [1.3, 1.15, 0.8, 1])]); return flatten([g, g.clone().rotateY(PI)]); };
/** 주사위 (한 변 2): 모서리를 깎은 뼈빛 몸에 눈을 판다. 위(+y)가 1, 아래가 6 */
const PIPS: Record<number, P2[]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** 눈이 위로 오게 돌리는 각 [x, z] */
const UP: Record<number, [number, number]> = { 1: [0, 0], 6: [PI, 0], 2: [-PI / 2, 0], 5: [PI / 2, 0], 3: [0, PI / 2], 4: [0, -PI / 2] };
const die = () => {
  const body = new RoundedBoxGeometry(2, 2, 2, 2, 0.28), paint = (g: THREE.BufferGeometry, c: readonly [number, number, number]) => { g.deleteAttribute('uv'); return dye(g, () => [c[0], c[1], c[2], 1]); }, l = [paint(body, [1, 0.93, 0.78])];
  for (const n of [1, 2, 3, 4, 5, 6]) for (const [x, y] of PIPS[n]) { const g = new THREE.CircleGeometry(n === 1 ? 0.32 : 0.21, 12).toNonIndexed().rotateX(-PI / 2).translate(x * 0.5, 1.012, y * 0.5), [a, b] = UP[n]; l.push(paint(g.rotateZ(-b).rotateX(-a), n === 1 ? [0.75, 0.1, 0.06] : [0.1, 0.07, 0.05])); }
  return mergeGeometries(l)!;
};
/** 별자리 안에 고인 밤하늘: 단위 세모를 세 별에 맞춰 늘인다 */
const NIGHT = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float dust(vec2 p,float t){vec2 c=floor(p),f=fract(p)-.5;float r=h2(c);return step(.72,r)*smoothstep(.16,.02,length(f+vec2(h2(c+3.)-.5,h2(c+7.)-.5)*.6))*(.55+.45*sin(t*3.+r*40.));}';
const sky = (own: boolean, round: boolean) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2000,
  uniforms: { t: { value: 0 }, k: { value: 0 }, r: { value: 1 }, deep: { value: new THREE.Color(own ? 0x0a1440 : 0x3a0a10) }, milk: { value: new THREE.Color(own ? 0x3f62d8 : 0xc03a30) }, rim: { value: new THREE.Color(own ? 0xffdc94 : 0xff6a50) } },
  vertexShader: 'varying vec2 b; varying vec2 w; void main(){ b=position.xz; vec4 p=modelMatrix*vec4(position,1.); w=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `uniform float t,k,r; uniform vec3 deep,milk,rim; varying vec2 b; varying vec2 w; ${NIGHT} void main(){ ${round ? 'float d=1.-length(b); if(d<0.) discard; float e=d*r;' : 'float d=min(min(b.x,b.y),1.-b.x-b.y); float e=d*r;'} float m=n2(w*.09+t*.05)*.65+n2(w*.23-t*.04)*.35; m=smoothstep(.45,.85,m); float s=dust(w*.42,t)+.7*dust(w*.9+9.,t*1.3); float edge=exp(-e*.42); vec3 c=deep*.62+milk*m*.34+vec3(1.,.95,.82)*s*1.2+rim*edge*.3; gl_FragColor=vec4(c*k,(.8+.06*m)*k); }` });

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();

export class FateFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<FateFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; private marks = new Map<string, { d: Decal; live: boolean }>(); private nights = new Map<number, { o: THREE.Mesh; m: THREE.ShaderMaterial; k: number }>(); private last = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'fate'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const solid = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1], 3));
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), tri: k(tri), disc: k(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2)),
      mist: many(new THREE.PlaneGeometry(2, 2), spray(), 200, 9), glow: many(soot(), flat(), 360, 11), spark: many(streak(), flat(), 620, 12), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 120, 0),
      star: many(star(), solid(), 90, 13), coin: many(coin(), solid(), 40, 13), die: many(die(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, emissive: 0x3a2a10, emissiveIntensity: 0.9 }), 26, 0),
      card: Object.fromEntries(CARDS.map((c) => [c, many(card(c), solid(), 40, 13)])) as Record<Card, Crowd>,
    };
    G.rock.mesh.castShadow = G.die.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number, shade = 0x0a0c18): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], [G.hoop, light(this.hue(side, c), 0, 2.6)]]); }
  /** 떨어질 자리: s 초 뒤(음수)에 떨어진다. 안쪽 고리가 조여든다 */
  private warn(D: Decal, s: number, wait: number, k = 1): void { const q = (s < 0 ? S(-wait, -wait + 0.18, s) : 1 - S(0.3, 0.8, s)) * k; D.on(0, 0.55 * q); D.on(1, 0.8 * q, 1); D.on(2, 0.75 * q, s < 0 ? mix(0.08, 0.97, S(-wait, 0, s)) : 0.97); D.on(3, s < 0 ? 0 : 0.85 * (1 - S(0, 0.35, s)) * k, 0.2 + 0.85 * S(0, 0.22, s)); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  private star(x: number, y: number, z: number, s: number, c: number, turn = 0, yaw = 0): void { this.G.star.put(x, y, z, s, s, s, LEAN * 0.6, yaw, turn, c); }
  private arc(x: number, y: number, z: number, r: number, a: number, b: number, w: number, c: number, n = 8): void { for (let i = 0; i < n; i++) { const p = mix(a, b, i / n), q = mix(a, b, (i + 1.1) / n); this.seg(x + Math.cos(p) * r, y, z + Math.sin(p) * r, x + Math.cos(q) * r, y, z + Math.sin(q) * r, w, c); } }
  /** 흙먼지와 불티 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, night = false): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.2 + 0.22 * e) * (0.7 + 0.6 * rnd(i)), 0.6 * (1 - S(0.12, 0.95, t)), night ? (i % 2 ? 0x7f93d8 : 0xd8e0ff) : i % 3 ? DUST : SOOT, i); }
    if (!night) for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.6 + 0.9 * rnd(i)), h = 20 * t * (1 + rnd(i + 3)) - 36 * t * t, s = (0.25 + 0.4 * rnd(i + 1)) * (1 - t); if (h > -1) this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, h), z + Math.sin(w) * sp * t, s, s, s, t * 8 + i, i, 0, 0x6a5c48); }
    if (t < 0.5) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 12 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.5 * (1 - t / 0.5), i % 3 ? c : WHITE); }
    const b = 1 - S(0, 0.26, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.9 * b, c); this.orb(x, y + 2, z, R * 0.4 * b, WHITE); }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; if (!this.kit && !a.fates.length && !a.heroes.some((h) => h.def.key === 'rael' || h.def.key === 'riko')) return;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.fates) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    for (const h of a.heroes) { if (h.def.key === 'rael') this.sign(h, real, dt); else if (h.def.key === 'riko') this.hand(h, real); } this.stakes(a, real);
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [k, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(k); }
  }
  private shown(p: Fate): boolean { if (inView(this.a, { ...p, to: undefined })) return true; if (p.kind === 'star' || p.kind === 'fall') return false; const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Fate): Show {
    switch (p.kind) { case 'star': return this.hung(p); case 'fall': return this.fall(p); case 'comet': return this.comet(p); case 'shift': return this.shift(p); case 'pole': return this.pole(p); case 'ray': return this.ray(p); case 'play': return this.play(p); case 'slip': return this.slip(p); case 'stake': return this.toss(p); case 'win': return this.win(p); case 'allin': return this.allin(p); }
  }
  private mark(key: string, make: () => Decal): Decal { let m = this.marks.get(key); if (!m) this.marks.set(key, m = { d: make(), live: true }); m.live = true; return m.d; }

  /* ───────────── 라엘 ───────────── */
  /** 떠 있는 별: 하늘에서 내려와 걸리고, 끝날 때가 가까우면 가물거린다 */
  private hung(p: Fate): Show {
    const U = this.st.unit, c = this.hue(p.side, GOLD), d = this.ring(p.side, p.pos, 26, GOLD), hit = this.ring(p.side, p.pos, p.r, SKY);
    return { live: true, draw: (now, real) => { const q = starAt(p, now), t = now - p.at, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y), end = p.until - now, dim = end < 3 ? 0.6 + 0.4 * Math.sin(now * (end < 1.2 ? 22 : 11)) : 1, out = p.gone ? 1 - S(0, 0.15, now - p.gone) : now > p.until ? 0 : 1, k = S(-STAR.late, 0, t) * out, h = 12.5 + 26 * (1 - S(-STAR.late, 0.02, t)) + 0.6 * Math.sin(real * 1.7 + p.id);
      this.warn(hit, t, STAR.late, out); d.move(q); d.on(0, 0.5 * k); d.on(1, 0.8 * k * dim, 1); d.on(2, p.side === 'player' ? 0 : 0.8 * k, 1); d.on(3, 0.6 * k * dim, 0.45); if (k < 0.02) return;
      const s = (t < 0 ? 2.2 : 2.5 + 1.8 * (1 - S(0, 0.35, t))) * (0.85 + 0.15 * dim); this.star(x, y + h, z, s, p.side === 'player' ? 0xffd468 : 0xff7a5c, 0.12 * Math.sin(real + p.id), real * 0.9 + p.id); this.orb(x, y + h, z, 2.7 * k * dim, c);
      this.seg(x, y + 0.5, z, x, y + h - 2, z, 0.4 * k * dim, SKY);
      if (t > 0 && t < 0.5) { this.arc(x, y + 0.8, z, p.r * U * S(0, 0.35, t), 0, TAU, 1.1 * (1 - t / 0.5), c, 16); this.orb(x, y + 1.5, z, 9 * (1 - t / 0.5), SKY); }
    }, dispose: () => { d.dispose(); hit.dispose(); } };
  }
  /** 이어진 별자리: 별과 별을 잇는 선, 그 안에 고인 밤하늘. 이어지지 않은 별 사이는 점선이다 */
  private sign(h: HeroSt, real: number, dt: number): void {
    const a = this.a, U = this.st.unit, now = a.b.time, s = signs(a, h), u = bodyOf(a, h); let v = this.nights.get(h.id); const own = h.side === 'player', c = own ? GOLD : FOE;
    const see = !!s && s.p.some((q) => inView(a, { side: h.side, pos: q, r: 120 }));
    if (s && see) { if (!v) { const m = sky(own, false), o = new THREE.Mesh(this.G.tri, m); o.frustumCulled = false; o.renderOrder = 4; o.matrixAutoUpdate = false; this.root.add(o); this.nights.set(h.id, v = { o, m, k: 0 }); }
      const P = s.p.map((q) => [q.x * U, this.y(q.x, q.y), q.y * U] as const), e = v.o.matrix.elements, up = 0.45, L = Math.max(...[0, 1, 2].map((i) => Math.hypot(P[i][0] - P[(i + 1) % 3][0], P[i][2] - P[(i + 1) % 3][2]))); for (let i = 0; i < 3; i++) { e[i] = P[1][i] - P[0][i]; e[4 + i] = i === 1 ? 1 : 0; e[8 + i] = P[2][i] - P[0][i]; e[12 + i] = P[0][i] + (i === 1 ? up : 0); } v.o.matrixWorldNeedsUpdate = true; v.m.uniforms.r.value = L * 0.8; v.k = Math.min(1, v.k + dt * 3.5);
      const strong = C01((s.k - SIGN.low) / (SIGN.best - SIGN.low)), w = mix(0.45, 0.85, strong), f = v.k;
      for (let i = 0; i < 3; i++) { const p = P[i], q = P[(i + 1) % 3], at = (k: number, y: number): [number, number, number] => [mix(p[0], q[0], k), mix(p[1], q[1], k) + y, mix(p[2], q[2], k)]; this.seg(...at(0, 12.2), ...at(f, 12.2), w * 0.9, c); this.seg(...at(0, 0.8), ...at(f, 0.8), w * 1.5, c); this.seg(...at(0, 0.85), ...at(f, 0.85), w * 0.55, WHITE); const g = fr(real * 0.5 + i / 3); if (f > 0.95) { this.orb(...at(g, 0.9), 2.2 * w, c); } if (!own) for (let j = 1; j < 9; j++) { const n = at(j / 9, 0.8), m = [(P[0][0] + P[1][0] + P[2][0]) / 3 - n[0], (P[0][2] + P[1][2] + P[2][2]) / 3 - n[2]], l = Math.hypot(m[0], m[1]) || 1; this.seg(n[0], n[1], n[2], n[0] + m[0] / l * 2.4, n[1], n[2] + m[1] / l * 2.4, 0.9, c); } }
    } else if (v) v.k = Math.max(0, v.k - dt * 5);
    if (v && !s && v.k <= 0.01) { v.o.removeFromParent(); v.m.dispose(); this.nights.delete(h.id); } else if (v) { v.o.visible = v.k > 0.01; v.m.uniforms.t.value = real; v.m.uniforms.k.value = v.k; }
    // 아직 이어지지 않은 별 사이의 점선 (내 라엘만)
    if (!s && h.me) { const l = starsOf(a, h); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = starAt(l[i], now), q = starAt(l[j], now), far = Math.hypot(p.x - q.x, p.y - q.y) > SIGN.far, n = 9; for (let k = 0; k < n; k++) { const g = (k + 0.25) / n, e = (k + 0.7) / n, X = mix(p.x, q.x, g), Z = mix(p.y, q.y, g), X2 = mix(p.x, q.x, e), Z2 = mix(p.y, q.y, e); this.seg(X * U, this.y(X, Z) + 0.8, Z * U, X2 * U, this.y(X2, Z2) + 0.8, Z2 * U, 0.7, far ? FOE : GOLD); } } }
    // 별자리가 힘을 준 우리 영웅의 발밑에서 떠오르는 작은 별
    if (s && u) for (const o of a.heroes) { if (o.side !== h.side || !o.boosts.some((x) => x.id === 'star-sign' && now < x.until)) continue; const b = bodyOf(a, o); if (!b || !seen(a, 'player', b)) continue; for (let i = 0; i < 3; i++) { const g = fr(real * 0.6 + i / 3), w = i * 2.1 + real; this.star(b.pos.x * U + Math.cos(w) * 4, this.y(b.pos.x, b.pos.y) + 1 + 9 * g, b.pos.y * U + Math.sin(w) * 4, 0.6 * Math.sin(PI * g), own ? 0xfff0c8 : 0xffa08a, w); } }
  }
  /** 하늘에서 비스듬히 떨어지는 별 하나. s 는 떨어지는 때까지 (음수면 앞), lead 초 앞서 보인다 */
  private drop(x: number, y: number, z: number, s: number, lead: number, size: number, c: number, seed: number): void {
    const v = 1 + s / lead; if (v <= 0 || s > 0) return; const h = 44 * (1 - v), dx = (0.45 + 0.2 * rnd(seed)) * h, X = x + dx, Z = z - 0.25 * h, Y = y + 1.5 + h; this.star(X, Y, Z, size, c === FOE ? 0xffa08a : 0xfff0c8, s * 14, s * 6); this.orb(X, Y, Z, size * 2.6, c); const q = 9 + size * 4; this.seg(X, Y, Z, X + 0.5 * q, Y + q, Z - 0.25 * q, size * 0.75, c); this.seg(X, Y, Z, X + 0.28 * q, Y + q * 0.55, Z - 0.14 * q, size * 0.35, WHITE);
  }
  /** 지는 별: 떠 있던 자리에서 그대로 떨어져 부서진다 */
  private fall(p: Fate): Show {
    const U = this.st.unit, d = this.ring(p.side, p.pos, p.r, GOLD), c = this.hue(p.side, GOLD), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now) => { const s = now - p.at, lost = p.gone ? 0 : 1; this.warn(d, s, FALLING.late, lost); if (!lost) return; if (s < 0) { const e = 1 + s / FALLING.late, h = 12.5 + 5 * S(0, 0.45, e) - 16 * S(0.45, 1, e) ** 2; this.star(x, y + Math.max(1, h), z, 2.4, p.side === 'player' ? 0xffe2a0 : 0xff9078, e * 7, e * 5); this.orb(x, y + Math.max(1, h), z, 6, c); if (e > 0.45) this.seg(x, y + h, z, x, y + h + 11 * S(0.45, 0.9, e), z, 1.5, c); }
      else { this.burst(x, y, z, p.r * U * 0.8, s, this.lite ? 5 : 9, p.id, c, true); if (s < 0.5) for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + p.id, r = p.r * U * 0.8 * S(0, 0.4, s); this.star(x + Math.cos(w) * r, y + 1.5 + 9 * s - 18 * s * s, z + Math.sin(w) * r, 0.9 * (1 - s / 0.5), 0xffe2a0, s * 9 + i, s * 7); } }
    }, dispose: () => d.dispose() };
  }
  /** 별똥별: 길게 꼬리를 끌고 비스듬히 떨어진다. 별자리 안이면 빛의 고리가 하나 더 퍼진다 */
  private comet(p: Fate): Show {
    const U = this.st.unit, d = this.ring(p.side, p.pos, p.r, SKY), c = this.hue(p.side, SKY), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), R = p.r * U;
    return { live: true, draw: (now) => { const s = now - p.at, lost = p.gone ? 0 : 1; this.warn(d, s, COMET.late, lost); if (!lost) return; this.drop(x, y, z, s, 0.42, 3.6, c, p.id); if (s < 0 && s > -0.42) for (let i = 0; i < 7; i++) { const h = 44 * -s / 0.42 + 4 + i * 5; this.orb(x + 0.52 * h + rnd(i) * 2, y + h, z - 0.25 * h, 3.2 - i * 0.35, i % 2 ? c : GOLD); }
      this.burst(x, y, z, R * 0.95, s, this.lite ? 7 : 13, p.id, c, true); if (s > 0 && s < 0.6) { for (let i = 0; i < 8; i++) { const w = i / 8 * TAU + PI / 8, r = R * (i % 2 ? 0.6 : 1) * S(0, 0.18, s); this.seg(x, y + 0.8, z, x + Math.cos(w) * r, y + 0.8, z + Math.sin(w) * r, 1.7 * (1 - s / 0.6), i % 2 ? c : WHITE); } if (p.k > 1) { this.arc(x, y + 0.9, z, R * 1.35 * S(0, 0.4, s), 0, TAU, 1.7 * (1 - s / 0.6), p.side === 'player' ? GOLD : FOE, 22); this.seg(x, y, z, x, y + 34, z, 5 * (1 - s / 0.6), p.side === 'player' ? GOLD : FOE); } }
    }, dispose: () => d.dispose() };
  }
  /** 별자리 옮기기: 별마다 꼬리를 끌며 함께 미끄러지고, 닿을 자리에 고리가 뜬다 */
  private shift(p: Fate): Show {
    const U = this.st.unit, c = this.hue(p.side, GOLD), d = this.ring(p.side, p.pos, 60, GOLD);
    return { live: true, draw: (now) => { const t = now - p.born, k = 1 - S(SHIFT.sec, SHIFT.sec + 0.35, t), e = S(0, SHIFT.sec, t), dx = p.pos.x - p.to.x, dy = p.pos.y - p.to.y; d.on(0, 0.3 * k); d.on(1, 0.7 * k, 1); d.on(2, 0.5 * k, mix(1.4, 0.97, e)); d.on(3, 0.6 * k * e, 0.3 + 0.7 * e);
      const u = bodyOf(this.a, this.a.heroes[p.hero]); for (const f of p.falls) { const X = f.x + dx * e, Y = f.y + dy * e, y = this.y(X, Y); for (let i = 0; i < 8; i++) { const v = e * (1 - i / 9), w = e * (1 - (i + 1) / 9), ax = f.x + dx * v, ay = f.y + dy * v, bx = f.x + dx * w, by = f.y + dy * w; this.seg(ax * U, y + 12.4, ay * U, bx * U, y + 12.4, by * U, 1.7 * (1 - i / 8) * k, i % 2 ? GOLD : c); this.seg(ax * U, y + 1, ay * U, bx * U, y + 1, by * U, 2.6 * (1 - i / 8) * k, c); } if (t < SHIFT.sec) { const r = f.r * U; this.arc(X * U, y + 1, Y * U, r, 0, TAU, 0.8, c, 12); if (u) this.seg(u.pos.x * U, this.y(u.pos.x, u.pos.y) + 10, u.pos.y * U, X * U, y + 12.4, Y * U, 0.35 * (1 - e), SKY); } }
    }, dispose: () => d.dispose() };
  }
  /** 북극성: 밤하늘의 판이 펼쳐지고 한가운데 높이 큰 별이 박혀 움직이지 않는다. 별자리판의 눈금이 그 둘레를 돈다 */
  private pole(p: Fate): Show {
    const U = this.st.unit, own = p.side === 'player', R = p.r * U, d = this.ring(p.side, p.pos, p.r, GOLD), c = own ? GOLD : FOE, b = own ? SKY : 0xff8a6a, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), m = sky(own, true), o = new THREE.Mesh(this.G.disc, m), rings: Decal[] = []; o.frustumCulled = false; o.renderOrder = 4; o.position.set(x, y + 0.4, z); m.uniforms.r.value = R; this.root.add(o); const H = 27;
    // 별자리판에 새긴 별들: 고른 자리 열둘을 다섯 토막으로 잇는다
    const L = Array.from({ length: 12 }, (_, i) => [0.36 + 0.5 * rnd(i + 3), i / 12 * TAU + 0.3 * rnd(i + 9)] as const), links = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [9, 10], [10, 7]];
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), f = S(-POLE.late, 0.1, t), k = f * (1 - S(0, 0.6, end)); o.visible = k > 0.01; o.scale.setScalar(Math.max(0.01, R * (0.1 + 0.9 * f))); m.uniforms.t.value = real; m.uniforms.k.value = 0.9 * k;
      d.on(0, 0.35 * k); d.on(1, 0.95 * k, t < 0 ? 0.1 + 0.9 * f : 1); d.on(2, 0.8 * k, (t < 0 ? 0.1 + 0.9 * f : 1) * 0.965); d.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.7, t)), 0.1 + 0.95 * S(0, 0.5, t));
      const turn = real * 0.12, at = (i: number): [number, number, number] => { const [r, w] = L[i]; return [x + Math.cos(w + turn) * r * R * f, y + 1, z + Math.sin(w + turn) * r * R * f]; };
      for (const [i, j] of links) this.seg(...at(i), ...at(j), 0.7 * k, b); for (let i = 0; i < 12; i++) { const q = at(i); this.star(q[0], q[1] + 0.4, q[2], 1.15 * k * (0.85 + 0.15 * Math.sin(real * 3 + i)), own ? 0xfff0c8 : 0xffa08a, 0.4 * i); this.orb(...q, 2.4 * k, c); }
      for (let i = 0; i < 24; i++) { const w = i / 24 * TAU + turn, r0 = R * (i % 6 ? 0.93 : 0.84); this.seg(x + Math.cos(w) * r0, y + 0.9, z + Math.sin(w) * r0, x + Math.cos(w) * R * 0.985, y + 0.9, z + Math.sin(w) * R * 0.985, (i % 6 ? 0.5 : 1.1) * k, c); }
      // 땅에 드리운 네 갈래 빛과 하늘의 큰 별
      for (let i = 0; i < 4; i++) { const w = i * PI / 2, r = R * 0.9 * f; this.seg(x, y + 1, z, x + Math.cos(w) * r, y + 1, z + Math.sin(w) * r, 1.8 * k, i % 2 ? c : WHITE); }
      const h = H + 30 * (1 - S(-POLE.late, 0.05, t)), s = (6.4 + 5 * (1 - S(0, 0.4, Math.abs(t)))) * k * (1 + 0.05 * Math.sin(real * 2.4)); this.star(x, y + h, z, s, own ? 0xfffaf0 : 0xffb09c); this.star(x, y + h, z - 0.2, s * 0.55, own ? 0xc9d4ff : 0xff8a70, PI / 4); this.orb(x, y + h, z, 11 * k, b); this.orb(x, y + h, z, 6 * k, c);
      for (let i = 0; i < 4; i++) { const w = i * PI / 2, l = (i % 2 ? 17 : 13) * k; this.seg(x, y + h, z, x + Math.cos(w) * l, y + h + Math.sin(w) * l * 0.86, z - Math.sin(w) * l * 0.5, 1.1 * k, WHITE); } this.seg(x, y + 0.5, z, x, y + h - 4, z, 5.5 * k, b); this.seg(x, y + 0.5, z, x, y + h - 4, z, 1.6 * k, WHITE); this.orb(x, y + 1.5, z, 10 * k, c);
      p.falls.forEach((q, i) => { const D = (rings[i] ??= this.ring(p.side, q, q.r, SKY)), s1 = now - q.at, X = q.x * U, Z = q.y * U, Y = this.y(q.x, q.y); if (p.gone && !q.hit) { this.warn(D, s1, POLE.warn, 0); return; } this.warn(D, s1, POLE.warn); if (s1 < 0) { const e = 1 + s1 / 0.36; if (e > 0) { const g = e * e, sx = mix(x, X, g), sy = mix(y + h, Y + 1.5, g), sz = mix(z, Z, g), g2 = Math.max(0, g - 0.22); this.star(sx, sy, sz, 2.2, own ? 0xfff0c8 : 0xffa08a, e * 9, e * 6); this.orb(sx, sy, sz, 5.5, c); this.seg(sx, sy, sz, mix(x, X, g2), mix(y + h, Y + 1.5, g2), mix(z, Z, g2), 1.5, c); } } else this.burst(X, Y, Z, q.r * U * 0.8, s1, this.lite ? 4 : 7, p.id + i, i % 2 ? c : b, true); });
    }, dispose: () => { d.dispose(); o.removeFromParent(); m.dispose(); rings.forEach((r) => r?.dispose()); } };
  }
  /** 별자리 안의 적을 쏠 때 별이 보태는 빛줄기 */
  private ray(p: Fate): Show {
    const U = this.st.unit, c = this.hue(p.side, GOLD);
    return { live: true, draw: (now) => { const t = now - p.born, k = 1 - S(0.08, 0.32, t); if (k <= 0.02) return; const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y) + 12.5, X = p.to.x * U, Z = p.to.y * U, Y = this.y(p.to.x, p.to.y) + 5, f = S(0, 0.07, t); this.seg(x, y, z, mix(x, X, f), mix(y, Y, f), mix(z, Z, f), 2 * k, c); this.seg(x, y, z, mix(x, X, f), mix(y, Y, f), mix(z, Z, f), 0.8 * k, WHITE); this.orb(x, y, z, 7 * k, c); if (f > 0.9) { this.orb(X, Y, Z, 6 * k, c); this.star(X, Y, Z, 2.4 * k, WHITE, t * 6); } }, dispose: () => {} };
  }

  /* ───────────── 리코 ───────────── */
  /** 발밑에 부채꼴로 놓인 패. 겹친 패는 붉은 테가 둘리고 어둡다 */
  private hand(h: HeroSt, real: number): void {
    const a = this.a, u = bodyOf(a, h), l = h.fate.hand; if (!u || !l.length || !seen(a, 'player', u)) return; const U = this.st.unit, own = h.side === 'player', now = a.b.time, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), bad = broken(l), full = !bad && l.length > 2;
    const R = this.mark(`h${h.id}`, () => layDecal(this.root, this.st, u.pos, u.radius + 14, 0.15, [[this.G.murk, veil(0x140c06)], [own ? this.G.rim : this.G.teeth, light(own ? COIN : FOE, 0, 2.4)]])); R.move(u.pos); R.on(0, 0.4); R.on(1, bad ? 0.25 : 0.35 + 0.15 * l.length, 1);
    l.forEach((c, i) => { const w = PI / 2 + (i - (l.length - 1) / 2) * -0.52, r = 7.6, pop = i === l.length - 1 ? S(0, 0.28, now - h.fate.got) : 1, twin = l.indexOf(c) < i, s = 2.05 * (0.4 + 0.6 * pop), X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r * 0.92, Y = y + 1.6 + 9 * (1 - pop) + (full ? 0.25 * Math.sin(real * 5 + i) : 0); this.G.card[c].put(X, Y, Z, s, s, 1, -0.95, 0, (w - PI / 2) * -0.55 + (bad ? 0.1 * Math.sin(i * 5) : 0), bad ? 0xa89a84 : 0xffffff); if (twin) for (const q of [1, -1]) this.seg(X - 1.6, Y + 0.7, Z - 1.6 * q, X + 1.6, Y + 0.7, Z + 1.6 * q, 0.9, RED); if (full) this.seg(X - 1.5, Y - 1.2, Z + 1.9, X + 1.5, Y - 1.2, Z + 1.9, 0.7, own ? COIN : FOE); });
  }
  /** 패 펴기: 패가 부채꼴로 날아가고, 폭탄은 고른 자리에, 장화와 심장은 제 몸에 듣는다 */
  private play(p: Fate): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? COIN : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y) + 5, R = p.r * U, bomb = p.cards.includes('bomb'), blade = p.cards.includes('blade'), d = bomb ? this.ring(p.side, p.to, FACE.r, 0xffa050, 0x140a06) : null, n = this.lite ? 8 : 12, bx = p.to.x * U, bz = p.to.y * U, by = this.y(p.to.x, p.to.y);
    return { live: true, draw: (now) => { const t = now - p.born, lost = p.gone ? 0 : 1; if (d) this.warn(d, t - FACE.fuse, FACE.fuse, lost); if (!lost) return;
      const f = 1 - (1 - C01(t / 0.38)) ** 2, k = 1 - S(0.3, 0.5, t); if (k > 0.02) { for (let i = 0; i < n; i++) { const w = p.dir + FACE.fan * (2 * i / (n - 1) - 1), r = R * f * (0.94 + 0.06 * rnd(i)), X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, kind = p.cards[i % p.cards.length]; this.G.card[kind].put(X, y + 1.5 * Math.sin(PI * f), Z, 1.45 * k, 1.45 * k, 1, -0.95, t * 16 + i, -w + PI / 2, own ? 0xffffff : 0xffb8a0); const q = R * Math.max(0, f - 0.2); this.seg(X, y, Z, x + Math.cos(w) * q, y, z + Math.sin(w) * q, (blade ? 1.5 : 0.8) * k, blade ? (own ? 0xbfe0ff : FOE) : c); }
        for (const s of [1, -1]) this.seg(x, y - 4, z, x + Math.cos(p.dir + s * FACE.fan) * R * f, y - 4, z + Math.sin(p.dir + s * FACE.fan) * R * f, 0.6 * k, c); if (blade) for (let j = 0; j < 3; j++) this.arc(x, y, z, R * f * (1 - j * 0.1), p.dir - FACE.fan, p.dir + FACE.fan, (2 - j * 0.6) * k, j ? 0x9fc8f0 : WHITE, 10); }
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && t < 1) { const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y), q = S(0, 0.15, t) * (1 - S(0.7, 1, t)); if (p.cards.includes('heart')) { this.G.card.heart.put(X - 3.4, Y + 8 + 11 * t, Z + 1, 1.7 * q, 1.7 * q, 1, LEAN, 0, 0.15); this.orb(X, Y + 5, Z, 4 * q, 0xc85040); for (let i = 0; i < 6; i++) { const g = fr(t * 1.4 + i / 6); this.orb(X + Math.cos(i * 2.2) * 3.4, Y + 1 + 12 * g, Z + Math.sin(i * 2.2) * 3.4, 1.3 * Math.sin(PI * g) * q, 0xff8a7a); } } if (p.cards.includes('boots')) { this.G.card.boots.put(X + 3.4, Y + 8 + 11 * t, Z + 1, 1.7 * q, 1.7 * q, 1, LEAN, 0, -0.15); for (let i = 0; i < 6; i++) { const w = u.facing + PI + (i - 2.5) * 0.16, r = 3 + 3 * rnd(i); this.seg(X + Math.cos(w) * r, Y + 1 + i * 0.5, Z + Math.sin(w) * r, X + Math.cos(w) * (r + 7), Y + 1 + i * 0.5, Z + Math.sin(w) * (r + 7), 0.45 * q, 0x7fc860); } } if (p.k < 1 && t < 0.7) for (let i = 0; i < 6; i++) { const w = i / 6 * TAU, r = 2 + 9 * t; this.seg(X + Math.cos(w) * r, Y + 9 + Math.sin(w) * r * 0.6, Z, X + Math.cos(w) * (r + 1.5), Y + 9 + Math.sin(w) * (r + 1.5) * 0.6, Z, 0.8 * (1 - t / 0.7), RED); } }
      if (bomb) { const s = t - FACE.fuse; if (s < 0) { const e = t / FACE.fuse, X = mix(x, bx, e), Z = mix(z, bz, e), Y = mix(y, by + 1, e) + 12 * Math.sin(PI * e); this.G.card.bomb.put(X, Y, Z, 2.2, 2.2, 1, -0.9, 0, t * 13); this.orb(X, Y + 1, Z, 3.6, 0xff9a4a); } else this.burst(bx, by, bz, FACE.r * U * 0.95, s, this.lite ? 7 : 12, p.id, own ? 0xffa050 : FOE); }
    }, dispose: () => d?.dispose() };
  }
  /** 밑장 빼기: 지나간 길의 잔상, 머리 위에서 뒤집히는 뽑은 패 */
  private slip(p: Fate): Show {
    const U = this.st.unit, c = this.hue(p.side, COIN), x = p.to.x * U, z = p.to.y * U, y = this.y(p.to.x, p.to.y), X = p.pos.x * U, Z = p.pos.y * U, Y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now) => { const t = now - p.born, k = 1 - S(0.1, 0.5, t); if (k > 0.02) { for (let i = 0; i < 5; i++) { const h = 1.5 + i * 2, o = (i - 2) * 1.1; this.seg(x + o, y + h, z, mix(x, X, 0.97) + o, Y + h, mix(z, Z, 0.97), (1.7 - 0.2 * i) * k, i % 2 ? c : RED); } for (let i = 0; i < 6; i++) { const v = (i + 0.5) / 6; this.puff(mix(x, X, v), mix(y, Y, v) + 1 + 2 * t, mix(z, Z, v), 2 + 3 * t, 0.5 * k, i % 2 ? DUST : 0xb09a78, i); } for (const s of [1, -1]) { const w = Math.atan2(Z - z, X - x) + PI / 2 * s, r = p.r * U; this.seg(x + Math.cos(w) * r, y + 0.7, z + Math.sin(w) * r, X + Math.cos(w) * r, Y + 0.7, Z + Math.sin(w) * r, 0.5 * k, c); } }
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && p.cards.length && t < 1.1) { const q = S(0.02, 0.18, t) * (1 - S(0.8, 1.1, t)), px = u.pos.x * U, pz = u.pos.y * U, py = this.y(u.pos.x, u.pos.y) + 18 + 2 * S(0, 0.5, t); this.G.card[p.cards[0]].put(px, py, pz, 2.6 * q, 2.6 * q, 1, LEAN, (1 - S(0, 0.35, t)) * 9, 0); this.orb(px, py, pz, 7 * q * (1 - 0.5 * S(0.2, 0.6, t)), c); }
    }, dispose: () => {} };
  }
  /** 판돈 걸기: 엄지로 튕긴 동전이 빙글빙글 날아가 꽂힌다 */
  private toss(p: Fate): Show {
    const U = this.st.unit, d = this.ring(p.side, p.pos, p.r, COIN, 0x140c06), c = this.hue(p.side, COIN), X = p.pos.x * U, Z = p.pos.y * U, Y = this.y(p.pos.x, p.pos.y); let from: Vec2 | null = null;
    return { live: true, draw: (now) => { const s = now - p.at, lost = p.gone ? 0 : 1; this.warn(d, s, STAKE.late, lost); if (!lost) return; from ??= { ...(bodyOf(this.a, this.a.heroes[p.hero])?.pos ?? p.pos) }; if (s < 0) { const e = 1 + s / STAKE.late, x = mix(from.x * U, X, e), z = mix(from.y * U, Z, e), y = mix(this.y(from.x, from.y) + 7, Y + 1, e) + 11 * Math.sin(PI * e); this.G.coin.put(x, y, z, 1.9, 1.9, 1.9, e * 21, 0.3, 0, p.side === 'player' ? 0xd0a050 : 0xd86048); this.orb(x, y, z, 3, c); return; }
      this.burst(X, Y, Z, p.r * U * 0.85, s, this.lite ? 5 : 8, p.id, c); if (s < 0.6) for (let i = 0; i < 7; i++) { const w = i * 0.9 + p.id, r = 9 * s * (0.6 + rnd(i)), h = 14 * s * (0.8 + rnd(i + 3)) - 26 * s * s; if (h > 0) this.G.coin.put(X + Math.cos(w) * r, Y + h, Z + Math.sin(w) * r, 0.7, 0.7, 0.7, s * 16 + i, i, 0); }
    }, dispose: () => d.dispose() };
  }
  /** 판돈이 걸린 적: 머리 위에서 도는 동전과 줄어드는 발밑의 고리 */
  private stakes(a: ArenaState, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) { const t: UnitState | null = bodyOf(a, h); if (!t || !staked(a, t) || !seen(a, 'player', t)) continue; const s = a.info.get(t.uid)!.stake!, own = s.side === 'player', c = own ? COIN : FOE, x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), f = C01((s.until - a.b.time) / STAKE.sec), k = S(0, 0.3, s.until - a.b.time);
      const d = this.mark(`k${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 15, 0.15, [[this.G.murk, veil(0x140c06)], [own ? this.G.rim : this.G.teeth, light(c, 0, 2.6)]])); d.move(t.pos); d.on(0, 0.45 * k); d.on(1, 0.85 * k, 1); const n = 20, m = Math.ceil(n * f); this.arc(x, y + 0.9, z, (t.radius + 21) * U, -PI / 2, -PI / 2 + TAU * f, 1.1 * k, c, Math.max(1, m));
      const yy = y + 21 + 0.5 * Math.sin(real * 3); this.G.coin.put(x, yy, z, 2.1 * k, 2.1 * k, 2.1 * k, LEAN, real * 3.2, 0, own ? 0xb98a3c : 0xc8503c); this.orb(x, yy, z, 2.6 * k, c); }
  }
  /** 판돈을 땄다: 쓰러진 자리에서 동전이 솟아 나눠 가질 이들에게 날아간다 */
  private win(p: Fate): Show {
    const U = this.st.unit, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, COIN);
    return { live: true, draw: (now) => { const t = now - p.born; if (t > 1.3) return; this.orb(x, y + 4, z, 12 * (1 - S(0, 0.5, t)), c); this.arc(x, y + 0.8, z, 3 + 14 * t, 0, TAU, 1.2 * (1 - S(0, 0.8, t)), c, 16); for (const id of p.uids) { const u = this.a.b.units.find((q) => q.uid === id); if (!u) continue; const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y) + 7; for (let i = 0; i < 4; i++) { const e = S(0.1 + i * 0.07, 0.75 + i * 0.07, t); if (e <= 0 || e >= 1) continue; this.G.coin.put(mix(x, X, e) + (i - 1.5), mix(y + 3, Y, e) + 15 * Math.sin(PI * e), mix(z, Z, e), 1, 1, 1, t * 13 + i, i, 0); this.orb(mix(x, X, e) + (i - 1.5), mix(y + 3, Y, e) + 15 * Math.sin(PI * e), mix(z, Z, e), 2, c); } } }, dispose: () => {} };
  }
  /** 올인: 자리마다 테가 조여들고, 큰 주사위가 구르며 떨어져 눈을 위로 하고 멎는다 */
  private allin(p: Fate): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? COIN : FOE, d = this.ring(p.side, p.pos, p.r, COIN, 0x140c06), rings: Decal[] = [], last = p.at + DICE.every * (DICE.n - 1);
    return { live: true, draw: (now) => { const t = now - p.born, lost = p.gone && now >= p.gone ? 0 : 1, k = S(0, 0.2, t) * (1 - S(last, last + 0.5, now)) * lost; d.on(0, 0.3 * k); d.on(1, 0.6 * k, 1); d.on(2, 0.45 * k, 0.965); d.on(3, 0.7 * k * (1 - S(0, 0.6, t)), 0.2 + 0.8 * S(0, 0.5, t));
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && t < 1) { const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y), q = S(0, 0.2, t) * (1 - S(0.75, 1, t)); CARDS.forEach((h, i) => { const w = (i - 1.5) * 0.42; this.G.card[h].put(X + Math.sin(w) * 9, Y + 13 + Math.cos(w) * 9 + 2 * S(0, 0.4, t), Z, 2.5 * q, 2.5 * q, 1, LEAN, (1 - S(0, 0.3, t)) * 6, -w); }); this.orb(X, Y + 20, Z, 5 * q, c); }
      p.falls.forEach((f, i) => { const D = (rings[i] ??= this.ring(p.side, f, f.r, i % 2 ? COIN : 0xffa050, 0x140c06)), s = now - f.at, X = f.x * U, Z = f.y * U, Y = this.y(f.x, f.y), R = f.r * U, size = 3.1; if (!lost && !f.hit) { this.warn(D, s, DICE.warn, 0); return; } this.warn(D, s, DICE.warn); const [rx, rz] = UP[f.pip], yaw = i * 1.3 + 0.35;
        const spin = (a1: number, b1: number) => { Q1.setFromEuler(E1.set(rx, 0, rz)); Q2.setFromAxisAngle(V1.set(0, 1, 0), yaw); Q1.premultiply(Q2); if (a1) { Q2.setFromAxisAngle(V1.set(0.6, 0.2, 0.77).normalize(), a1); Q1.premultiply(Q2); } if (b1) { Q2.setFromAxisAngle(V1.set(0.9, 0, -0.43).normalize(), b1); Q1.premultiply(Q2); } E1.setFromQuaternion(Q1); };
        if (s < 0) { const v = 1 + s / 0.42; if (v <= 0) return; const h = 50 * (1 - v * v); spin((1 - v) * 11, 0); const a1 = E1.x, b1 = E1.y, c1 = E1.z; this.G.die.put(X + 0.3 * h, Y + size + h, Z - 0.18 * h, size, size, size, a1, b1, c1, own ? 0xffffff : 0xffc0b0); this.orb(X + 0.3 * h, Y + size + h, Z - 0.18 * h, 7, c); this.seg(X + 0.3 * h, Y + size + h, Z - 0.18 * h, X + 0.3 * h + 5, Y + size + h + 16, Z - 0.18 * h - 3, 3.4, c); }
        else { const q = 1 - S(0.6, 0.85, s), hop = 5 * Math.max(0, Math.sin(PI * C01(s / 0.28))); if (q > 0.02) { spin(hop ? 0.28 * Math.sin(PI * s / 0.28) : 0, 0); const a1 = E1.x, b1 = E1.y, c1 = E1.z; this.G.die.put(X, Y + (size + hop) * q - 1.2 * (1 - q), Z, size * q, size * q, size * q, a1, b1, c1, own ? 0xffffff : 0xffc0b0); } this.burst(X, Y, Z, R * 0.95, s, this.lite ? 6 : 10, p.id + i, i % 2 ? c : own ? 0xffa050 : FOE); if (s < 0.9) for (let j = 0; j < f.pip; j++) { const w = -PI / 2 + (j - (f.pip - 1) / 2) * 0.34, g = 1 - S(0.5, 0.9, s); this.orb(X + Math.cos(w) * 9.5, Y + 14 - Math.sin(w) * 5, Z, 1.9 * g, c); this.orb(X + Math.cos(w) * 9.5, Y + 14 - Math.sin(w) * 5, Z, 0.9 * g, WHITE); } } });
    }, dispose: () => { d.dispose(); rings.forEach((r) => r?.dispose()); } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const m of this.marks.values()) m.d.dispose(); this.marks.clear(); for (const v of this.nights.values()) { v.o.removeFromParent(); v.m.dispose(); } this.nights.clear(); for (const g of this.own) g.dispose(); this.own = []; this.crowds = []; this.root.removeFromParent(); this.kit = null; }
}
