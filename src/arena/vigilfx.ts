/**
 * 벨켄·레테의 그림. 규칙은 vigil.ts (a.vigils 와 몸에 쌓인 졸음·잠을 읽기만 한다).
 * 벨켄: 돌 테를 두른 화구와 압력 눈금, 터지는 불기둥, 떨어지는 화산탄, 땅을 구르는 고리, 솟아올라 용암을 던지는 화산.
 * 레테: 초승달이 도는 자장가, 속삭이는 물결, 우리 편을 덮는 단잠, 별과 달이 뜬 밤의 장막, 잠든 이들을 잇는 실.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { DREAM, MOUNT, NIGHT, STOKE, VENT, WHISPER, blowR, type Fall, type Vigil } from './vigil';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, LAVA = 0xff7a2a, HOT = 0xffe2a8, ASH = 0x6a625e, SOOT = 0x2c2725, MOON = 0xb8c4ff, PALE = 0xf0f2ff, VIOLET = 0x7a68d8, MILK = 0xd8dcff, DAWN = 0xffd9a8;

/** 편 가르는 테: 우리 것은 매끈하고 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 울퉁불퉁한 돌 언덕: 윤곽 [반지름, 높이] 을 돌려 만들고 돌결을 준다 */
function crag(l: Array<[number, number]>, n: number, rough: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(r, y)), n), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const w = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), k = 1 + rough * (Math.sin(w * 5 + seed + y * 3) * 0.5 + Math.sin(w * 9 + seed * 2 - y * 5) * 0.35 + (rnd(Math.round(Math.cos(w) * 40) + Math.round(Math.sin(w) * 40) * 91 + Math.round(y * 60)) - 0.5) * 0.7); P.setXYZ(i, P.getX(i) * k, y * (1 + rough * 0.4 * Math.sin(w * 4 + seed)), P.getZ(i) * k); }
  g.deleteAttribute('uv'); const q = g.toNonIndexed(); q.computeVertexNormals(); g.dispose(); return q;
}
/** 화구: 낮은 돌 테 (반지름 1) */
const rim = () => crag([[1, -0.05], [0.94, 0.1], [0.8, 0.26], [0.66, 0.42], [0.56, 0.4], [0.5, 0.24], [0.46, 0.05]], 17, 0.16, 2);
/** 화산의 윤곽: 높이 0~1 에서의 반지름 */
const slope = (y: number) => 0.2 + 0.8 * (1 - y) ** 1.7;
const mountain = () => crag([[1.04, -0.05], ...Array.from({ length: 9 }, (_, i): [number, number] => [slope(i / 9), i / 9]), [0.21, 0.97], [0.2, 1], [0.15, 0.98], [0.12, 0.86], [0.001, 0.8]], 26, 0.1, 5);
/** 비탈을 타고 흐르는 용암 줄기 여덟 */
function rivers(): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], ix: number[] = [], N = 14;
  for (let k = 0; k < 8; k++) { const w0 = k / 8 * TAU + 0.5 * rnd(k), low = k % 3 ? 0.3 * rnd(k + 9) : 0, b = P.length / 3; for (let j = 0; j <= N; j++) { const v = j / N, y = mix(0.99, low, v), w = w0 + 0.16 * Math.sin(v * 7 + k) + 0.08 * Math.sin(v * 17 + k * 2), r = slope(y) * 1.07 + 0.02, h = (0.05 + 0.05 * v) / r * (1 - 0.75 * S(0.8, 1, v)); for (const s of [-1, 1]) { P.push(Math.cos(w + s * h) * r, y + 0.01, Math.sin(w + s * h) * r); const q = 1 - 0.55 * v; C.push(1, 0.55 * q + 0.1, 0.14 * q); } if (j < N) { const i = b + j * 2; ix.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}
/** 초승달 (반지름 1, 화면을 보는 판) */
const crescent = () => { const s = new THREE.Shape(); s.absarc(0, 0, 1, 0.62, TAU - 0.62, false); s.absarc(0.52, 0, 0.66, TAU - 1.08, 1.08, true); return dye(new THREE.ShapeGeometry(s, 18).translate(0.25, 0, 0), () => [1, 1, 1, 0.95]); };
/** 밤의 장막: 밑이 짙고 위가 옅은 반구 (반지름 1) */
const tent = () => dye(new THREE.SphereGeometry(1, 40, 12, 0, TAU, 0, PI / 2), (_x, y) => [1, 1, 1, 0.06 + 0.94 * (1 - y) ** 2.4]);

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class VigilFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<VigilFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; private marks = new Map<string, { d: Decal; live: boolean }>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'vigil'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), vent: k(rim()), peak: k(mountain()), river: k(rivers()), tent: k(tent()), stone: k(new THREE.MeshStandardMaterial({ color: 0x4a4340, roughness: 0.95, flatShading: true })),
      mist: many(sheet(), spray(), 340, 9), glow: many(soot(), flat(true), 420, 11), spark: many(streak(), flat(true), 720, 12), moon: many(crescent(), flat(), 90, 12),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 260, 0),
    };
    G.rock.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 짙은 그늘 위에 편의 테. 적의 것은 톱니를 하나 더 두른다. 넷째 층은 퍼지는 고리 */
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number, shade = 0x120b08): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], [G.hoop, light(this.hue(side, c), 0, 2.6)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  private moon(x: number, y: number, z: number, s: number, c: number, turn = 0.4): void { this.G.moon.put(x, y, z, s, s, 1, LEAN, 0, turn, c); }
  /** 불티가 튀고 재가 피어오르는 터짐 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, k = 1): void {
    if (t < 0 || t > 1.2) return; const e = 1 - (1 - C01(t / 0.9)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))), a = 0.75 * (1 - S(0.15, 1.1, t)); this.puff(x + Math.cos(w) * d, y + 1 + 7 * k * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.22 + 0.24 * e) * (0.7 + 0.6 * rnd(i)), a, i % 3 ? SOOT : ASH, i); }
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.6 + 0.9 * rnd(i)), h = 22 * k * t * (1 + rnd(i + 3)) - 34 * t * t, s = (0.28 + 0.5 * rnd(i + 1)) * (1 - C01(t)); if (h > -1) this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, h), z + Math.sin(w) * sp * t, s, s, s, t * 8 + i, i, 0, i % 3 ? SOOT : LAVA); }
    if (t < 0.6) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.8 + 1.4 * rnd(i + seed)), u = (12 + 24 * rnd(i + 5)) * k, X = x + Math.cos(w) * sp * t, Y = y + u * t - 36 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; if (Y > y - 0.5) this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 72 * t) * q, Z + Math.sin(w) * sp * q, 0.5 * (1 - t / 0.6), i % 3 ? c : HOT); }
    const b = 1 - S(0, 0.28, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.95 * b, c); this.orb(x, y + 2, z, R * 0.4 * b, HOT); }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time; if (!this.kit && !a.vigils.length && !a.heroes.some((h) => h.def.key === 'velken' || h.def.key === 'lethe')) return;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.vigils) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.auras(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [k, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(k); }
  }
  private near(p: Vigil): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Vigil): Show {
    switch (p.kind) { case 'vent': return this.vent(p); case 'blow': return this.blow(p); case 'bombs': return this.bombs(p); case 'stoke': return this.stoke(p); case 'mount': return this.mount(p); case 'song': return this.song(p); case 'hush': return this.hush(p); case 'rest': return this.rest(p); case 'night': return this.night(p); }
  }
  /** 몸에 딸린 것: 졸음의 눈금, 잠든 이 머리 위의 초승달, 함께 잠든 이들을 잇는 실 */
  private auras(a: ArenaState, real: number): void {
    const U = this.st.unit, G = this.G, mark = (key: string, make: () => Decal): Decal => { let m = this.marks.get(key); if (!m) this.marks.set(key, m = { d: make(), live: true }); m.live = true; return m.d; }, bed: UnitState[] = [];
    for (const t of a.b.units) {
      if (t.hp <= 0) continue; const i = a.info.get(t.uid), v = i?.drowse?.v ?? 0, z0 = i?.sleep; if (!v && !z0 || !seen(a, 'player', t)) continue; const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), c = t.side === 'player' ? FOE : MOON, R = (t.radius + 9) * U;
      if (z0) { bed.push(t); const d = mark(`s${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 12, 0.15, [[G.murk, veil(0x0c0a1e)], [G.rim, light(c, 0, 2.2)]])), left = C01((z0.until - a.b.time) / Math.max(0.1, z0.until - z0.from)), top = y + (i?.kind === 'hero' ? 15 : 9); d.move(t.pos); d.on(0, 0.6); d.on(1, 0.8, 0.5 + 0.5 * left);
        this.moon(x, top + 0.4 * Math.sin(real * 2.4 + t.uid), z, 1.5, t.side === 'player' ? 0xff9a90 : PALE, 0.4 + 0.15 * Math.sin(real * 1.7)); this.orb(x, top, z, 3, VIOLET);
        for (let k = 0; k < 3; k++) { const f = fr(real * 0.5 + k / 3 + rnd(t.uid)); this.puff(x + 1.6 * Math.sin(f * 5 + k), y + 5 + 7 * f, z, 1.1 + 1.4 * f, 0.4 * Math.sin(PI * f), MILK, k); } }
      else { const n = 12, on = Math.ceil(v * n); for (let k = 0; k < n; k++) { const w = k / n * TAU - PI / 2, w2 = w + TAU / n * 0.7; if (k < on) this.seg(x + Math.cos(w) * R, y + 0.7, z + Math.sin(w) * R, x + Math.cos(w2) * R, y + 0.7, z + Math.sin(w2) * R, 0.75, c); } this.puff(x + Math.sin(real * 2 + t.uid) * 1.2, y + 9 + Math.sin(real * 1.3), z, 1.6, 0.35 * v, MILK, t.uid); }
    }
    for (let p = 0; p < bed.length; p++) for (let q = p + 1; q < bed.length; q++) { const s = bed[p], t = bed[q]; if (s.side !== t.side) continue; const l = Math.hypot(s.pos.x - t.pos.x, s.pos.y - t.pos.y); if (l > DREAM.r || q - p > DREAM.n) continue; const n = 9, sy = this.y(s.pos.x, s.pos.y) + 6, ty = this.y(t.pos.x, t.pos.y) + 6, c = s.side === 'player' ? FOE : MOON, at = (v: number): [number, number, number] => [mix(s.pos.x, t.pos.x, v) * U, mix(sy, ty, v) + 1.5 * Math.sin(PI * v) + 0.5 * Math.sin(v * 9 + real * 3), mix(s.pos.y, t.pos.y, v) * U]; for (let k = 0; k < n; k++) { const A = at(k / n), B = at((k + 1.15) / n); this.seg(...A, ...B, 0.45, c); } const f = at(fr(real * 0.7)); this.orb(...f, 1.1, PALE); }
  }

  /* ───────────── 벨켄 ───────────── */
  /** 화구: 돌 테 안에서 용암이 차오른다. 둘레의 눈금 스물넷이 압력만큼 켜지고, 안쪽 테는 지금 터졌을 때 닿는 둘레다 */
  private vent(p: Vigil): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, LAVA), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, LAVA), N = 24, o = new THREE.Mesh(G.vent, G.stone); o.castShadow = !this.lite; o.frustumCulled = false; o.rotation.y = p.id * 1.7; this.root.add(o);
    const pool = layDecal(this.root, this.st, p.pos, 34, 0.5, [[G.murk, light(0xff6a1e, 0, 3)], [G.murk, light(HOT, 0, 2)]]);
    return { live: true, draw: (now, real) => { const t = now - p.born, end = now - (p.gone || p.until), k = 1 - S(0, 0.45, end), up = S(0, 0.35, t) * k, v = p.press, full = v >= 1 - 1e-6, beat = 0.5 + 0.5 * Math.sin(real * (3 + 9 * v));
      o.visible = up > 0.01; o.position.set(x, y - 0.2 - (1 - up) * 1.5, z); o.scale.set(5.2 * up, (4 + 1.6 * v) * up, 5.2 * up);
      d.on(0, 0.32 * k); d.on(1, (0.35 + 0.3 * v) * k, blowR(p) / p.r); d.on(2, (v >= VENT.ripe ? 0.6 : 0.3) * k, blowR(p) / p.r); d.on(3, full ? 0.55 * k * (1 - beat) : 0, 0.6 + 0.4 * beat); pool.on(0, (0.45 + 0.5 * v) * up, 0.7 + 0.35 * v); pool.on(1, (0.15 + 0.65 * v * (0.7 + 0.3 * beat)) * up, 0.3 + 0.45 * v); if (up <= 0.02) return;
      // 압력 눈금
      for (let i = 0; i < N; i++) { const w = i / N * TAU - PI / 2, w2 = w + TAU / N * 0.62, on = i < Math.floor(v * N + 1e-6), r = R * 1.0, tick = i % 6 === 0; if (on || tick) this.seg(x + Math.cos(w) * r, y + 0.8, z + Math.sin(w) * r, x + Math.cos(w2) * r, y + 0.8, z + Math.sin(w2) * r, (on ? 1.15 : 0.4) * k, full ? (i % 2 ? HOT : c) : c); }
      this.orb(x, y + 2.2, z, (2.4 + 2.8 * v) * up * (0.85 + 0.15 * beat), c); this.orb(x, y + 2, z, 1.4 * up * (0.4 + v), HOT);
      const n = this.lite ? 3 : 5; for (let i = 0; i < n; i++) { const f = fr(real * (0.35 + 0.35 * v) + i / n + rnd(p.id)); this.puff(x + 1.4 * Math.sin(f * 4 + i), y + 2 + (5 + 9 * v) * f, z, (1.2 + 2.8 * f) * (0.7 + 0.5 * v), 0.55 * Math.sin(PI * f) * k * (0.4 + 0.6 * v), i % 2 ? SOOT : ASH, i); }
      const m = Math.round((this.lite ? 4 : 9) * v); for (let i = 0; i < m; i++) { const f = fr(real * (0.9 + rnd(i)) + rnd(i + 5)), w = i * 2.4 + p.id, q = 2.4 * f, h = 2 + (9 + 6 * rnd(i)) * f * v; this.seg(x + Math.cos(w) * q, y + h, z + Math.sin(w) * q, x + Math.cos(w) * q * 1.1, y + h + 1.3, z + Math.sin(w) * q * 1.1, 0.4 * (1 - f) * k, i % 2 ? c : HOT); }
    }, dispose: () => { d.dispose(); pool.dispose(); o.removeFromParent(); } };
  }
  /** 터짐: 0.35초 동안 테가 조여들며 땅이 부풀고, 불기둥이 압력만큼 높이 솟는다 */
  private blow(p: Vigil): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, LAVA), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, LAVA), v = p.press, full = v >= 1 - 1e-6;
    return { live: true, draw: (now, real) => { const t = now - p.at, k = 1 - S(0.5, 1.3, t), f = S(-VENT.late, 0, t);
      d.on(0, 0.6 * k); d.on(1, (t < 0 ? 0.6 + 0.4 * f : 0.8) * k, 1); d.on(2, 0.8 * k, t < 0 ? mix(0.15, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.45, t)), 0.2 + 0.85 * S(0, 0.28, t));
      if (t < 0) { this.orb(x, y + 2, z, mix(3, 7, f) * (0.9 + 0.1 * Math.sin(real * 40)), c); this.orb(x, y + 2, z, 2.4 * (1 + f), HOT); return; }
      this.burst(x, y, z, R * 0.9, t, Math.round((this.lite ? 9 : 15) * (0.7 + 0.5 * v)), p.id, c, 0.6 + 0.7 * v);
      const h = (12 + 22 * v) * S(0, 0.12, t), b = 1 - S(0.12, 0.55, t); if (b > 0) for (let i = 0; i < 7; i++) { const w = i * 2.4 + p.id, q = R * 0.16 * rnd(i + 1), lean = R * 0.1; this.seg(x + Math.cos(w) * q, y, z + Math.sin(w) * q, x + Math.cos(w) * (q + lean), y + h * (0.6 + 0.4 * rnd(i + 3)), z + Math.sin(w) * (q + lean), (2.6 + 3 * v) * b, i % 3 ? c : HOT); }
      if (full && t < 0.6) for (let i = 0; i < 10; i++) { const w = i / 10 * TAU + 0.2, e = S(0, 0.25, t); this.seg(x + Math.cos(w) * R * 0.25, y + 0.7, z + Math.sin(w) * R * 0.25, x + Math.cos(w) * R * (0.3 + 0.7 * e), y + 0.7, z + Math.sin(w) * R * (0.3 + 0.7 * e), 1.6 * (1 - t / 0.6), HOT); }
    }, dispose: () => d.dispose() };
  }
  /** 떨어지는 것들의 자리와 돌. from: 어디서 날아오나 */
  private lumps(p: Vigil, fly: number, size: number, from: (f: Fall, i: number) => [number, number, number], arc: number): Show {
    const U = this.st.unit, c = this.hue(p.side, LAVA), rings: Decal[] = [];
    return { live: true, draw: (now) => { p.falls.forEach((f, i) => { const D = (rings[i] ??= this.ring(p.side, f, f.r, LAVA)), t = now - f.at, x = f.x * U, z = f.y * U, y = this.y(f.x, f.y), R = f.r * U, lost = p.gone && !f.hit ? 1 - S(0, 0.3, now - p.gone) : 1, k = (t < 0 ? S(-fly - 0.35, -fly * 0.5, t) : 1 - S(0.35, 0.9, t)) * lost;
      D.on(0, 0.5 * k); D.on(1, 0.75 * k, 1); D.on(2, 0.7 * k, t < 0 ? mix(0.1, 0.97, S(-fly, 0, t)) : 0.97); D.on(3, t < 0 ? 0 : 0.85 * (1 - S(0, 0.35, t)) * lost, 0.2 + 0.85 * S(0, 0.22, t)); if (lost < 0.5) return;
      if (t < 0) { const v = 1 + t / fly; if (v <= 0) return; const [ox, oy, oz] = from(f, i), at = (q: number): [number, number, number] => [mix(ox, x, q), mix(oy, y, q) + arc * 4 * q * (1 - q), mix(oz, z, q)], A = at(v); this.G.rock.put(A[0], A[1], A[2], size, size, size, v * 9 + i, i, v * 5, 0xff9a4a); this.orb(A[0], A[1], A[2], size * 2.6, c); for (let j = 1; j < 6; j++) { const q = v - j * 0.045; if (q <= 0) break; const B = at(q), E = at(Math.max(0, q - 0.05)); this.seg(...B, ...E, size * 1.5 * (1 - j / 6), j < 2 ? HOT : c); if (j % 2) this.puff(B[0], B[1], B[2], size * (0.9 + j * 0.2), 0.4 * (1 - j / 7), SOOT, i + j); } }
      else this.burst(x, y, z, R * 0.85, t, this.lite ? 4 : 7, p.id + i, c, 0.55); }); }, dispose: () => rings.forEach((r) => r?.dispose()) };
  }
  /** 화산탄: 비스듬히 날아와 꽂힌다 */
  private bombs(p: Vigil): Show { const U = this.st.unit, d = this.ring(p.side, p.pos, p.r, LAVA), l = this.lumps(p, 0.42, 1.3, (f, i) => [f.x * U - 14 + 3 * rnd(i), this.y(f.x, f.y) + 40, f.y * U - 10], 0); return { live: true, draw: (now, real) => { const t = now - p.born, k = S(0, 0.15, t) * (1 - S(p.until - p.born, p.until - p.born + 0.5, t)); d.on(0, 0.2 * k); d.on(1, 0.45 * k, 1); d.on(2, 0.35 * k, 0.97); d.on(3, 0); l.draw(now, real); }, dispose: () => { d.dispose(); l.dispose(); } }; }
  /** 압력 돋우기: 구른 발 밑에서 땅이 갈라지며 붉은 금이 화구들로 뻗는다 */
  private stoke(p: Vigil): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, LAVA), c = this.hue(p.side, LAVA);
    return { live: true, draw: (now) => { const t = now - p.at, k = 1 - S(0.4, 1, t), u = bodyOf(this.a, this.a.heroes[p.hero]), q = t < 0 && u ? u.pos : p.pos, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y); d.move(q);
      d.on(0, 0.4 * k); d.on(1, 0.6 * k, 1); d.on(2, 0.6 * k, t < 0 ? mix(0.2, 0.97, S(-STOKE.late, 0, t)) : 0.97); d.on(3, t < 0 ? 0 : 0.9 * (1 - S(0, 0.5, t)), 0.15 + 0.9 * S(0, 0.32, t)); if (t < 0) return;
      const e = S(0, 0.3, t); for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + 0.4 * rnd(i + p.id); let px = x, pz = z; for (let j = 1; j <= 4; j++) { const r = R * 0.24 * j, ww = w + 0.22 * (rnd(i * 5 + j) - 0.5) * j; if (j / 4 > e + 0.05) break; const nx = x + Math.cos(ww) * r, nz = z + Math.sin(ww) * r; this.seg(px, y + 0.6, pz, nx, y + 0.6, nz, 1.3 * k * (1 - j * 0.14), j < 2 ? HOT : c); px = nx; pz = nz; } }
      for (let i = 0; i < 10; i++) { const w = i / 10 * TAU, s = R * (0.3 + 0.65 * e); this.puff(x + Math.cos(w) * s, y + 1.5 + 2 * t, z + Math.sin(w) * s, 2.6 + 2 * e, 0.5 * (1 - S(0.2, 0.9, t)), i % 2 ? ASH : SOOT, i); }
      if (t < 0.8) for (const o of this.a.vigils) if (o.kind === 'vent' && o.hero === p.hero && !o.gone) { const X = o.pos.x * U, Z = o.pos.y * U, l = Math.hypot(X - x, Z - z), n = Math.max(2, Math.round(l / 3)), head = S(0, 0.5, t); for (let i = 0; i < n; i++) { const v0 = i / n, v1 = (i + 1.2) / n; if (v0 > head || v0 < head - 0.6) continue; const wob = (q2: number) => 1.1 * Math.sin(q2 * 17 + o.id), nx = -(Z - z) / (l || 1), nz = (X - x) / (l || 1), xa = mix(x, X, v0) + nx * wob(v0), za = mix(z, Z, v0) + nz * wob(v0), xb = mix(x, X, v1) + nx * wob(v1), zb = mix(z, Z, v1) + nz * wob(v1); this.seg(xa, this.y(xa / U, za / U) + 0.7, za, xb, this.y(xb / U, zb / U) + 0.7, zb, 1.1 * (1 - S(0.5, 0.8, t)), i % 3 ? c : HOT); } }
    }, dispose: () => d.dispose() };
  }
  /** 깨어난 산: 땅을 뚫고 화산이 솟아, 꼭대기에서 용암 덩이를 던진다 */
  private mount(p: Vigil): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, LAVA), core = this.ring(p.side, p.pos, MOUNT.r, LAVA), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, LAVA), W = 9.5, H = 19;
    const o = new THREE.Mesh(G.peak, G.stone), m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), r = new THREE.Mesh(G.river, m); o.castShadow = !this.lite; for (const q of [o, r]) { q.frustumCulled = false; q.rotation.y = p.id; q.visible = false; this.root.add(q); }
    const l = this.lumps(p, MOUNT.fly, 1.7, () => [x, y + H + 1, z], 13);
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), k = 1 - S(0, 1.1, end), up = t < 0 ? 0.1 * S(-MOUNT.late, 0, t) : 0.1 + 0.9 * (1 - (1 - C01(t / 0.45)) ** 3), h = H * up * k, shake = (t < 0.5 ? 0.35 : 0.08) * k;
      d.on(0, 0.28 * k); d.on(1, 0.7 * k, 1); d.on(2, 0.55 * k, 0.97); d.on(3, t < 0 ? 0 : 0.9 * (1 - S(0, 0.6, t)), 0.2 + 0.85 * S(0, 0.4, t)); const q = t < 0 ? 1 : 1 - S(0, 0.4, t); core.on(0, 0.6 * q); core.on(1, 0.9 * q, 1); core.on(2, 0.8 * q, mix(0.15, 0.97, S(-MOUNT.late, 0, t))); core.on(3, 0);
      const X = x + Math.sin(real * 51) * shake, Z = z + Math.cos(real * 43) * shake; for (const b of [o, r]) { b.visible = h > 0.3; b.position.set(X, y - 0.3, Z); b.scale.set(W * mix(0.55, 1, up) * k + 0.01, Math.max(0.01, h), W * mix(0.55, 1, up) * k + 0.01); } const g = 0.82 + 0.18 * Math.sin(real * 6); m.color.setRGB(1.35 * g, 0.85 * g, 0.6 * g);
      l.draw(now, real); if (t < 0) { for (let i = 0; i < 8; i++) { const w = i / 8 * TAU + 0.3, e = S(-MOUNT.late, 0, t) * MOUNT.r * U; this.seg(x, y + 0.7, z, x + Math.cos(w) * e, y + 0.7, z + Math.sin(w) * e, 1.2, i % 2 ? c : HOT); } this.orb(x, y + 1, z, 7 * S(-MOUNT.late, 0, t), c); return; }
      this.burst(x, y, z, MOUNT.r * U, t, this.lite ? 14 : 24, p.id, c, 1.3); if (k <= 0.03) return; const top = y + h;
      this.orb(x, top, z, 5.5 * k * g, c); this.orb(x, top + 0.4, z, 2.6 * k, HOT); const s = fr(t / MOUNT.every), kick = t < MOUNT.every * MOUNT.n ? 1 - S(0, 0.3, s * MOUNT.every) : 0;
      for (let i = 0; i < (this.lite ? 9 : 18); i++) { const f = fr(real * (0.8 + 0.5 * rnd(i)) + rnd(i + 2)), w = i * 2.4, sp = (3 + 6 * rnd(i + 4)) * f, u = 13 * f - 17 * f * f, dy = 13 - 34 * f, a0 = X + Math.cos(w) * sp, b0 = Z + Math.sin(w) * sp; this.seg(a0, top + u, b0, a0 + Math.cos(w) * 0.6, top + u + dy * 0.09, b0 + Math.sin(w) * 0.6, (0.6 + 0.5 * kick) * (1 - f) * k + 0.05, i % 3 ? c : HOT); }
      for (let i = 0; i < (this.lite ? 5 : 9); i++) { const f = fr(real * 0.22 + i / 9); this.puff(x + 5 * f * Math.sin(i + real * 0.3) + 4 * f, top + 1 + 15 * f, z - 2 * f, 2.5 + 6 * f, 0.7 * Math.sin(PI * Math.sqrt(f)) * k, i % 3 ? SOOT : ASH, i); }
      void R;
    }, dispose: () => { d.dispose(); core.dispose(); l.dispose(); o.removeFromParent(); r.removeFromParent(); m.dispose(); } };
  }

  /* ───────────── 레테 ───────────── */
  /** 자장가: 초승달 셋이 느리게 돌며 물결이 번진다 */
  private song(p: Vigil): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, MOON, 0x161033), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, MOON);
    return { live: true, draw: (now, real) => { const t = now - p.born, end = now - (p.gone || p.until), k = S(0, 0.25, t) * (1 - S(0, 0.6, end)); d.on(0, 0.55 * k); d.on(1, 0.7 * k, 1); d.on(2, 0.5 * k, 0.97); d.on(3, 0.45 * k * (1 - fr(t * 0.7)), 0.1 + 0.88 * fr(t * 0.7)); if (k <= 0.02) return;
      for (let i = 0; i < 3; i++) { const w = i / 3 * TAU + real * 0.55, r = R * 0.62, X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, h = 5.5 + 0.8 * Math.sin(real * 1.6 + i * 2); this.moon(X, y + h, Z, 1.9 * k, p.side === 'player' ? PALE : 0xff9a90, 0.4 + 0.25 * Math.sin(real + i)); this.orb(X, y + h, Z, 3.6 * k, p.side === 'player' ? VIOLET : c); for (let j = 1; j < 5; j++) { const a0 = w - j * 0.13, a1 = a0 - 0.13; this.seg(x + Math.cos(a0) * r, y + h - j * 0.25, z + Math.sin(a0) * r, x + Math.cos(a1) * r, y + h - j * 0.25 - 0.25, z + Math.sin(a1) * r, 0.7 * k * (1 - j / 5), c); } }
      const n = this.lite ? 7 : 13; for (let i = 0; i < n; i++) { const f = fr(real * 0.22 + rnd(i)), w = i * 2.4 + p.id, r = R * Math.sqrt(rnd(i + 3)) * 0.92; this.puff(x + Math.cos(w) * r, y + 1 + 4 * f, z + Math.sin(w) * r, 2.4 + 1.8 * f, 0.4 * Math.sin(PI * f) * k, i % 2 ? 0x9a90d8 : MILK, i); if (i % 2) this.orb(x + Math.cos(w + 1) * r, y + 1 + 8 * f, z + Math.sin(w + 1) * r, 0.6 * Math.sin(PI * f) * k, c); }
    }, dispose: () => d.dispose() };
  }
  /** 속삭임: 물결 고리 셋이 가운데로 모였다가 퍼진다 */
  private hush(p: Vigil): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, MOON, 0x161033), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, MOON);
    return { live: true, draw: (now, real) => { const t = now - p.at, f = S(-WHISPER.late, 0, t), k = 1 - S(0.3, 0.9, t); d.on(0, 0.5 * k); d.on(1, (t < 0 ? 0.4 + 0.4 * f : 0.8) * k, 1); d.on(2, 0.65 * k, t < 0 ? mix(0.15, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.9 * (1 - S(0, 0.45, t)), 0.2 + 0.85 * S(0, 0.3, t));
      if (t < 0) { for (let i = 0; i < 12; i++) { const w = i / 12 * TAU + f * 1.6, r = R * (1 - 0.75 * f); this.seg(x + Math.cos(w) * r, y + 1.5 + 3 * f, z + Math.sin(w) * r, x + Math.cos(w + 0.3) * r * 0.9, y + 1.7 + 3 * f, z + Math.sin(w + 0.3) * r * 0.9, 0.8 * f, i % 3 ? c : PALE); } this.moon(x, y + 7, z, 2.2 * f, p.side === 'player' ? PALE : 0xff9a90); return; }
      for (let i = 0; i < 9; i++) { const w = i / 9 * TAU, r = R * (0.25 + 0.7 * S(0, 0.5, t)); this.puff(x + Math.cos(w) * r, y + 1.5 + 3 * t, z + Math.sin(w) * r, 3 + 2 * t, 0.55 * (1 - S(0.1, 0.8, t)), i % 2 ? 0x9a90d8 : MILK, i); } const b = 1 - S(0, 0.35, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.9 * b, p.side === 'player' ? VIOLET : c); this.moon(x, y + 7 + 4 * t, z, 2.2 + 3 * t, c); } void real;
    }, dispose: () => d.dispose() };
  }
  /** 단잠: 흰 이불처럼 내려앉는 빛과 우리 편에게 스미는 초승달 */
  private rest(p: Vigil): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, MILK, 0x2a2850), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, MILK);
    return { live: true, draw: (now, real) => { const t = now - p.born, k = 1 - S(0.7, 1.7, t); d.on(0, 0.35 * k); d.on(1, 0.8 * k, 1); d.on(2, 0.5 * k, 0.97); d.on(3, 0.8 * (1 - S(0, 0.7, t)), 1 - 0.75 * S(0, 0.6, t)); const drop = 1 - S(0, 0.45, t);
      for (let i = 0; i < 14; i++) { const w = i * 2.4, r = R * 0.85 * Math.sqrt((i + 0.5) / 14); this.puff(x + Math.cos(w) * r, y + 1.2 + 14 * drop, z + Math.sin(w) * r, 3.4, 0.5 * k * S(0, 0.2, t), i % 3 ? MILK : 0xb8a8f0, i); }
      for (const h of this.a.heroes) { const u = h.side === p.side ? bodyOf(this.a, h) : null; if (!u || Math.hypot(u.pos.x - p.pos.x, u.pos.y - p.pos.y) > p.r + u.radius) continue; const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y), n = 3 + p.n; for (let i = 0; i < n; i++) { const f = C01(t * 0.9 - i * 0.07), w = i / n * TAU + f * 3; if (f <= 0 || f >= 1) continue; this.moon(X + Math.cos(w) * 3.4 * (1 - f * 0.5), Y + 1 + 13 * f, Z + Math.sin(w) * 3.4 * (1 - f * 0.5), 0.95 * Math.sin(PI * f), PALE); } this.orb(X, Y + 5, Z, 7 * (1 - S(0, 0.6, t)), c); }
      void real;
    }, dispose: () => d.dispose() };
  }
  /** 아무도 깨지 않는 밤: 짙은 장막 안에 별이 뜨고 큰 달이 걸린다. 끝날 때 동이 튼다 */
  private night(p: Vigil): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, MOON, 0x07051a), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), own = p.side === 'player', c = this.hue(p.side, MOON), m = veil(0x120c34), o = new THREE.Mesh(G.tent, m), sun = layDecal(this.root, this.st, p.pos, p.r * 1.15, 0.4, [[G.murk, light(own ? DAWN : FOE, 0, 2.4)], [G.hoop, light(own ? DAWN : FOE, 0, 3)]]); o.frustumCulled = false; o.renderOrder = 7; o.position.set(x, y, z); this.root.add(o); const n = this.lite ? 26 : 54;
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), f = S(-NIGHT.late, 0, t), k = f * (1 - S(0, 0.35, end)), dawn = !p.gone && end >= 0 ? end : -1;
      d.on(0, 0.95 * k); d.on(1, 0.85 * (t < 0 ? 0.5 + 0.5 * f : 1 - S(0, 0.8, end)), 1); d.on(2, 0.6 * k, t < 0 ? mix(0.15, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.35 * k * (1 - fr(t)), 0.2 + 0.78 * fr(t)); m.opacity = 0.62 * k; o.visible = k > 0.01; o.scale.set(R, R * 0.62 * Math.max(0.02, f), R);
      sun.on(0, dawn >= 0 ? 0.8 * (1 - S(0.1, 0.9, dawn)) : 0, 0.3 + 0.7 * S(0, 0.3, dawn)); sun.on(1, dawn >= 0 ? 1 - S(0.1, 0.8, dawn) : 0, 0.2 + 0.8 * S(0, 0.45, dawn));
      if (dawn >= 0 && dawn < 0.9) for (let i = 0; i < 26; i++) { const w = i / 26 * TAU, e = S(0, 0.4, dawn), r0 = R * (0.2 + 0.6 * e); this.seg(x + Math.cos(w) * r0, y + 1, z + Math.sin(w) * r0, x + Math.cos(w) * (r0 + R * 0.28), y + 2, z + Math.sin(w) * (r0 + R * 0.28), 1.3 * (1 - S(0.2, 0.9, dawn)), own ? (i % 2 ? DAWN : 0xffffff) : FOE); } if (k <= 0.02) return;
      // 달과 별
      const mx = x + R * 0.1, my = y + R * 0.62 + 3, mz = z - R * 0.42; this.orb(mx, my, mz, 9 * k, own ? VIOLET : c); this.moon(mx, my, mz, 5.4 * k, own ? PALE : 0xffb0a4, 0.35);
      for (let i = 0; i < n; i++) { const w = i * 2.4 + p.id + real * 0.05, q = Math.sqrt((i + 0.5) / n), r = R * 0.94 * q, h = R * 0.6 * Math.sqrt(1 - q * q) * (0.35 + 0.6 * rnd(i)) + 1.5, tw = 0.45 + 0.55 * Math.sin(real * (2 + 2 * rnd(i)) + i); this.orb(x + Math.cos(w) * r, y + h, z + Math.sin(w) * r, (0.35 + 0.65 * rnd(i + 7)) * tw * k, i % 4 ? c : PALE); }
      for (let i = 0; i < 5; i++) { const w = i / 5 * TAU - real * 0.3, r = R * 0.8; this.moon(x + Math.cos(w) * r, y + 4 + Math.sin(real + i), z + Math.sin(w) * r, 1.3 * k, own ? MILK : 0xff9a90, 0.4 + w); }
      const pulse = now - p.hitAt; if (pulse < 0.4) this.orb(x, y + 2, z, R * 0.8 * (1 - pulse / 0.4), own ? VIOLET : c); for (let i = 0; i < (this.lite ? 6 : 12); i++) { const w = i / 12 * TAU + real * 0.12, a0 = R * 0.95; this.puff(x + Math.cos(w) * a0, y + 1.6, z + Math.sin(w) * a0, 4.2, 0.55 * k, i % 2 ? 0x2a2060 : 0x4a3c90, i); }
    }, dispose: () => { d.dispose(); sun.dispose(); o.removeFromParent(); m.dispose(); } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const m of this.marks.values()) m.d.dispose(); this.marks.clear(); this.root.removeFromParent(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; }
}
