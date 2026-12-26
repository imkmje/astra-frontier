/**
 * 비아토르·나디르의 그림. 규칙은 trek.ts (a.treks 와 h.trek 을 읽기만 한다).
 * 비아토르: 지팡이가 떨어질 자리와 터지는 흙, 등불을 인 이정표와 거기까지 이어진 불빛, 번지는 빛의 고리, 길 위를 줄지어 걷는 앞서간 이들.
 * 나디르: 땅에서 솟는 빛줄기와 뜨는 돌, 날아가 떨어질 자리, 내리누르는 빛, 가운데로 빨려드는 줄기, 세 번 솟았다 꺼지는 넓은 자리.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { FLIP, LIFT, MARCH, POST, PULL, STAFF, aloft, weighed, type Trek } from './trek';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, SAND = 0xcbb08a, EARTH = 0x5d4a3a, AMBER = 0xffb85a, LAMP = 0xffd88a, HOT = 0xfff3cf, VOID = 0x7fe4ff, DEEP = 0x3a6cff;

/** 편 가르는 테: 우리 것은 매끈하고 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 앞서 걸어간 이: 두건을 쓴 사람의 윤곽 (키 1) */
const pilgrim = () => new THREE.LatheGeometry([[0.001, 0], [0.21, 0], [0.18, 0.3], [0.165, 0.6], [0.2, 0.7], [0.19, 0.75], [0.085, 0.79], [0.115, 0.85], [0.12, 0.92], [0.07, 0.985], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
/** 이정표: 위가 좁은 돌기둥 (키 1) */
const stele = () => { const g = new THREE.CylinderGeometry(0.2, 0.3, 1, 6, 3).translate(0, 0.5, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.9 + 0.2 * rnd(Math.round(P.getX(i) * 37 + P.getY(i) * 11 + P.getZ(i) * 53)); P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k * 0.62); } g.computeVertexNormals(); return g; };

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class TrekFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<TrekFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; private marks = new Map<string, { d: Decal; live: boolean }>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'trek'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), stele: k(stele()), stone: k(new THREE.MeshStandardMaterial({ color: 0x9a907e, roughness: 0.92, flatShading: true })),
      mist: many(sheet(), spray(), 300, 9), glow: many(soot(), flat(true), 320, 11), spark: many(streak(), flat(true), 560, 12),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 260, 0), ghost: many(pilgrim(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 40, 8),
    };
    G.rock.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 짙은 그늘 위에 편의 테. 적의 것은 톱니를 하나 더 두른다. 넷째 층은 퍼지는 고리 */
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(0x0c0a10)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], [G.hoop, light(this.hue(side, c), 0, 2.6)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 먼지와 튀는 돌 */
  private kickUp(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c = SAND, dark = 0x4d443f): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - t) ** 3; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2) + rnd(i + seed), d = R * (0.3 + 0.85 * e * (0.8 + 0.3 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 0.8 + 2 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.2 + 0.24 * e) * (0.7 + 0.6 * rnd(i)), 0.7 * (1 - t), i % 3 ? c : EARTH, i); }
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.7 + 0.9 * rnd(i)), h = 15 * t * (1 + rnd(i + 3)) - 28 * t * t, s = (0.25 + 0.5 * rnd(i + 1)) * (1 - t); this.G.rock.put(x + Math.cos(w) * (R * 0.25 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.25 + sp * t), s, s, s, t * 8 + i, i, 0, i % 2 ? dark : 0x9c8f84); }
  }
  private sparks(x: number, y: number, z: number, t: number, n: number, seed: number, c: number, k = 1): void { if (t < 0 || t > 0.45) return; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = (12 + 24 * rnd(i + seed)) * k, u = (5 + 16 * rnd(i + 5)) * k, X = x + Math.cos(w) * sp * t, Y = y + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.05; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.4 * k * (1 - t / 0.45), i % 3 ? c : HOT); } }
  /** 위로 솟거나(+1) 아래로 꽂히는(-1) 빛줄기 */
  private rays(x: number, y: number, z: number, R: number, real: number, n: number, seed: number, c: number, k: number, way: 1 | -1, tall = 16): void {
    if (k <= 0.02) return; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, d = R * Math.sqrt(rnd(i + seed)), f = fr(real * (0.9 + 0.5 * rnd(i + 3)) + rnd(i + 7)), h = tall * (way > 0 ? f : 1 - f), X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d; this.seg(X, y + h, Z, X, y + h + 3.2 * way, Z, 0.5 * k * Math.sin(PI * f), i % 4 ? c : HOT); }
  }
  /** 뜬 돌 */
  private stones(x: number, y: number, z: number, R: number, h: number, n: number, seed: number, real: number, k = 1): void { for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, d = R * Math.sqrt(rnd(i + seed + 2)), s = (0.3 + 0.55 * rnd(i + 1)) * k; if (s > 0.02) this.G.rock.put(x + Math.cos(w) * d, y + 0.2 + h * (0.35 + 0.65 * rnd(i + 5)) + 0.4 * Math.sin(real * 2 + i), z + Math.sin(w) * d, s, s * 0.8, s, real * 0.6 + i, i, real * 0.4, i % 3 ? 0x3d4150 : 0x6f7890); } }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time; if (!this.kit && !a.treks.length && !a.heroes.some((h) => h.def.key === 'viator' || h.def.key === 'nadir')) return;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.treks) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.auras(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [k, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(k); }
  }
  private near(p: Trek): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Trek): Show {
    switch (p.kind) { case 'staff': return this.staff(p); case 'post': return this.post(p); case 'light': return this.lead(p); case 'road': return this.road(p); case 'lift': return this.lift(p); case 'drop': return this.drop(p); case 'press': return this.press(p); case 'pull': return this.pull(p); case 'flip': return this.flip(p); }
  }
  /** 몸에 딸린 것: 발치를 도는 걸음, 뜬 적 밑의 그늘과 빛, 남은 무게의 테 */
  private auras(a: ArenaState, real: number): void {
    const U = this.st.unit, G = this.G, mark = (key: string, make: () => Decal): Decal => { let m = this.marks.get(key); if (!m) this.marks.set(key, m = { d: make(), live: true }); m.live = true; return m.d; };
    for (const h of a.heroes) {
      const u = bodyOf(a, h); if (!u || u.hp <= 0 || !seen(a, 'player', u)) continue; const n = h.trek.steps; if (h.def.key !== 'viator' || !n) continue;
      const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), c = this.hue(h.side, AMBER); for (let i = 0; i < n; i++) { const w = i / n * TAU + real * 0.9, X = x + Math.cos(w) * 3.4, Z = z + Math.sin(w) * 3.4; this.orb(X, y + 0.7, Z, 0.75, c); this.seg(X - Math.cos(w + PI / 2) * 1.5, y + 0.7, Z - Math.sin(w + PI / 2) * 1.5, X, y + 0.7, Z, 0.4, c); }
    }
    for (const t of a.b.units) {
      if (t.hp <= 0) continue; const up = aloft(a, t), low = !up && weighed(a, t); if (!up && !low) continue; if (!seen(a, 'player', t)) continue; const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), c = t.side === 'player' ? FOE : VOID;
      if (up) { const d = mark(`u${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 10, 0.15, [[G.murk, veil(0x05060c)], [G.rim, light(c, 0, 2.2)]])); d.move(t.pos); d.on(0, 0.55); d.on(1, 0.6, 0.9 + 0.08 * Math.sin(real * 6)); this.rays(x, y, z, (t.radius + 6) * U, real, 4, t.uid, c, 0.8, 1, 9); }
      else { const d = mark(`w${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 12, 0.15, [[G.rim, light(c, 0, 2)], [G.rim, light(c, 0, 1.6)]])); d.move(t.pos); d.on(0, 0.5); d.on(1, 0.4, fr(1 - real * 0.8)); this.rays(x, y, z, (t.radius + 4) * U, real, 3, t.uid, c, 0.6, -1, 7); }
    }
  }

  /* ───────────── 비아토르 ───────────── */
  /** 지팡이 내리치기: 좁혀 드는 테가 닿으면 땅이 터진다 */
  private staff(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, AMBER), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, AMBER);
    return { live: true, draw: (now) => { const t = now - p.at, k = 1 - S(0.35, 0.9, t);
      d.on(0, 0.5 * k); d.on(1, (t < 0 ? 0.35 + 0.35 * S(-STAFF.late, 0, t) : 0.8) * k, 1); d.on(2, (t < 0 ? 0.6 : 0.7) * k, t < 0 ? mix(0.15, 0.97, S(-STAFF.late, 0, t)) : 0.97); d.on(3, t < 0 ? 0 : 0.8 * (1 - S(0, 0.4, t)), 0.2 + 0.85 * S(0, 0.25, t)); if (t < 0) return;
      this.kickUp(x, y, z, R * 0.85, t / 0.7, this.lite ? 8 : 14, p.id); this.sparks(x, y + 1, z, t, 18, p.id, c, 1.2); const b = 1 - S(0, 0.18, t); if (b > 0) { this.orb(x, y + 1.5, z, R * 0.7 * b, c); this.seg(x, y + 20, z, x, y, z, 4 * b, HOT); }
    }, dispose: () => d.dispose() };
  }
  /** 순례길: 등불을 인 이정표와, 거기까지 놓인 불빛. 닿으면 빛이 터진다 */
  private post(p: Trek): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, LAMP), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, LAMP), o = new THREE.Mesh(G.stele, G.stone); o.castShadow = !this.lite; o.frustumCulled = false; o.rotation.y = p.id * 1.3; this.root.add(o);
    return { live: true, draw: (now, real) => { const t = now - p.born, end = now - (p.gone || p.until), k = 1 - S(0, p.n ? 1.2 : 0.4, end), up = S(0, 0.3, t) * (1 + 0.12 * Math.sin(C01(t / 0.4) * PI)), h = now - p.hitAt;
      o.visible = k > 0.01; o.position.set(x, y - 0.3 - (1 - k) * 4, z); o.scale.set(9 * up, 9 * up, 9 * up); d.on(0, 0.3 * k); d.on(1, 0.45 * k * (p.n ? 1 : 0.6 + 0.2 * Math.sin(real * 3)), 1); d.on(2, 0.5 * k, POST.reach / p.r); d.on(3, p.n ? 0.9 * (1 - S(0, 0.5, h)) : 0, 0.2 + 0.85 * S(0, 0.3, h)); if (k <= 0.01) return;
      this.orb(x, y + 9.6 * up, z, (2.6 + 0.4 * Math.sin(real * 5)) * k, c); this.orb(x, y + 9.6 * up, z, 1.1 * k, HOT);
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && !p.n && end < 0) { const ux = u.pos.x * U, uz = u.pos.y * U, l = Math.hypot(x - ux, z - uz), n = Math.min(this.lite ? 10 : 18, Math.floor(l / 3)); for (let i = 0; i < n; i++) { const v = fr((i + real * 1.2) / n), X = mix(ux, x, v), Z = mix(uz, z, v); this.orb(X, this.y(X / U, Z / U) + 0.5, Z, 0.55 + 0.5 * Math.sin(PI * v), c); } }
      if (p.n) { this.sparks(x, y + 2, z, h, 22, p.id, c, 1.5); this.kickUp(x, y, z, R * 0.6, h / 0.7, 8, p.id, 0xe8d2a8); const b = 1 - S(0, 0.25, h); if (b > 0) this.orb(x, y + 3, z, R * 0.9 * b, c); }
    }, dispose: () => { d.dispose(); o.removeFromParent(); } };
  }
  /** 앞장서는 빛: 몸에서 번져 나가는 고리 */
  private lead(p: Trek): Show {
    const U = this.st.unit, d = this.ring(p.side, p.pos, p.r, LAMP), c = this.hue(p.side, LAMP);
    return { live: true, draw: (now, real) => { const t = now - p.born, u = bodyOf(this.a, this.a.heroes[p.hero]), q = u?.pos ?? p.pos, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y); d.move(q); d.on(0, 0); d.on(1, 0.7 * (1 - S(0.5, 1.1, t)), 1); d.on(2, 0); d.on(3, 0.9 * (1 - S(0.2, 0.7, t)), 0.1 + 0.9 * S(0, 0.45, t));
      const b = 1 - S(0, 0.6, t); if (b > 0) { this.orb(x, y + 8 + 3 * S(0, 0.5, t), z, 7 * b, c); this.orb(x, y + 8 + 3 * S(0, 0.5, t), z, 2.4 * b, HOT); } this.rays(x, y, z, p.r * U * 0.6, real, this.lite ? 8 : 14, p.id, c, 1 - S(0.3, 1, t), 1, 10);
    }, dispose: () => d.dispose() };
  }
  /** 끝없는 행렬: 땅에 놓인 길과 그 위를 두 줄로 걷는 앞서간 이들 */
  private road(p: Trek): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, AMBER), foe = p.side !== 'player', cx = Math.cos(p.dir), cy = Math.sin(p.dir), g = new THREE.PlaneGeometry(1, 1, 48, 4), P = g.attributes.position;
    dye(g, (x, y) => { const u = x + 0.5, v = Math.abs(y) * 2, edge = S(0.76, 0.86, v) * (1 - S(0.95, 1, v)) * (foe && fr(u * 34) < 0.5 ? 0.25 : 1), fill = 0.3 + 0.12 * Math.sin(u * 60); return [1, 1, 1, Math.max(edge, fill * (1 - S(0.7, 0.9, v))) * S(0, 0.04, u) * (1 - S(0.94, 1, u))]; });
    for (let i = 0; i < P.count; i++) { const l = (P.getX(i) + 0.5) * p.r, w = P.getY(i) * p.wide * 2, X = p.pos.x + cx * l - cy * w, Y = p.pos.y + cy * l + cx * w; P.setXYZ(i, X * U, this.y(X, Y) + 0.3, Y * U); }
    const m = light(c, 0, 3), o = new THREE.Mesh(g, m); m.polygonOffset = true; m.polygonOffsetUnits = -2600; o.frustumCulled = false; o.renderOrder = 5; this.root.add(o); const n = this.lite ? 10 : 18, L = p.r * U;
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), k = (t < 0 ? 0.45 * S(-MARCH.late, 0, t) : 1) * (1 - S(0, 0.8, end)); m.opacity = 0.85 * k * (0.85 + 0.15 * Math.sin(real * 3)); o.visible = k > 0.01; if (t < 0 || k <= 0.01) return;
      for (let i = 0; i < n; i++) { const row = i % 2 ? 1 : -1, v = fr((i >> 1) / (n / 2) + t * 0.13 + (row > 0 ? 0.04 : 0)), l = v * p.r, w = row * p.wide * 0.42, X = p.pos.x + cx * l - cy * w, Y = p.pos.y + cy * l + cx * w, y = this.y(X, Y), a = Math.sin(PI * v) ** 0.5 * k, bob = 0.25 * Math.abs(Math.sin(real * 5 + i)), s = 8.4 + 1.4 * rnd(i); if (a <= 0.03) continue;
        G.ghost.put(X * U, y + bob, Y * U, s * a, s, s * a, 0, -p.dir, 0, c); this.orb(X * U + cx * 1.3, y + s * 0.55 + bob, Y * U + cy * 1.3, 1.3 * a, i % 3 ? c : HOT); }
      const pulse = now - p.hitAt; if (pulse >= 0 && pulse < 0.3) for (let i = 0; i < 6; i++) { const v = (i + 0.5) / 6, X = p.pos.x + cx * p.r * v, Y = p.pos.y + cy * p.r * v; this.orb(X * U, this.y(X, Y) + 0.8, Y * U, p.wide * U * 0.7 * (1 - pulse / 0.3), c); }
      void L;
    }, dispose: () => { o.removeFromParent(); g.dispose(); m.dispose(); } };
  }

  /* ───────────── 나디르 ───────────── */
  /** 들어 올리기: 테가 좁혀 들고, 닿으면 빛줄기가 솟아 돌과 적이 뜬다 */
  private lift(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, VOID), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, VOID);
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), k = 1 - S(0, 0.4, end), held = t >= 0 && end < 0, fell = now - p.hitAt;
      d.on(0, 0.5 * k); d.on(1, (t < 0 ? 0.35 + 0.35 * S(-LIFT.late, 0, t) : 0.75) * k, 1); d.on(2, (t < 0 ? 0.6 : 0.6) * k, t < 0 ? mix(0.15, 0.97, S(-LIFT.late, 0, t)) : 0.97); d.on(3, t < 0 ? 0 : 0.7 * (1 - S(0, 0.4, t)), 0.3 + 0.7 * S(0, 0.3, t)); if (t < 0) return;
      const rise = S(0, 0.3, t) * k; this.rays(x, y, z, R * 0.9, real, this.lite ? 10 : 18, p.id, c, rise, 1); this.stones(x, y, z, R * 0.9, 7 * rise, this.lite ? 6 : 11, p.id, real, rise); if (held) this.orb(x, y + 1, z, R * 0.5 * (0.8 + 0.2 * Math.sin(real * 6)), DEEP);
      if (!p.gone && end >= 0 && fell >= 0) { this.kickUp(x, y, z, R * 0.7, fell / 0.6, 8, p.id, 0x9aa6b8, 0x2c3140); this.sparks(x, y + 1, z, fell, 10, p.id, c); }
    }, dispose: () => d.dispose() };
  }
  /** 던지기: 떨어질 자리의 테와, 날아오는 줄기. 닿으면 땅이 꺼진다 */
  private drop(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, VOID), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, VOID), fx = p.to.x * U, fz = p.to.y * U, fy = this.y(p.to.x, p.to.y);
    return { live: true, draw: (now) => { const t = now - p.at, f = C01((now - p.born) / LIFT.fly), k = 1 - S(0.3, 0.9, t);
      d.on(0, 0.55 * k); d.on(1, 0.8 * k, 1); d.on(2, 0.7 * k, t < 0 ? mix(0.2, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.9 * (1 - S(0, 0.45, t)), 0.2 + 0.9 * S(0, 0.3, t));
      if (t < 0) { for (let i = 0; i < 7; i++) { const v = f - i * 0.05; if (v <= 0) break; const w = f - (i + 1) * 0.05, at = (q: number): [number, number, number] => [mix(fx, x, q), mix(fy, y, q) + 9 + 14 * Math.sin(PI * q), mix(fz, z, q)], a = at(v), b = at(Math.max(0, w)); this.seg(a[0], a[1], a[2], b[0], b[1], b[2], 1.6 * (1 - i / 7), i ? c : HOT); } return; }
      this.kickUp(x, y, z, R * 0.9, t / 0.75, this.lite ? 10 : 16, p.id, 0x9aa6b8, 0x2c3140); this.sparks(x, y + 1, z, t, 20, p.id, c, 1.4); const b = 1 - S(0, 0.2, t); if (b > 0) this.orb(x, y + 2, z, R * 0.9 * b, c);
    }, dispose: () => d.dispose() };
  }
  /** 짓누르기: 위에서 빛이 꽂혀 내려와 땅을 누른다 */
  private press(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, VOID), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, VOID);
    return { live: true, draw: (now, real) => { const t = now - p.at, k = 1 - S(0.4, 1, t), f = S(-0.4, 0, t);
      d.on(0, 0.55 * k); d.on(1, (t < 0 ? 0.35 + 0.35 * f : 0.8) * k, 1); d.on(2, (t < 0 ? 0.6 : 0.7) * k, t < 0 ? mix(0.15, 0.97, f) : 0.97); d.on(3, t < 0 ? 0 : 0.9 * (1 - S(0, 0.4, t)), 0.25 + 0.8 * S(0, 0.22, t));
      if (t < 0) { this.rays(x, y + 26 * (1 - f), z, R * 0.85, real * 2.2, this.lite ? 9 : 16, p.id, c, 0.4 + 0.6 * f, -1, 14); this.orb(x, y + 30 * (1 - f) ** 1.5 + 2, z, R * (0.4 + 0.5 * f), DEEP); return; }
      this.kickUp(x, y, z, R * 0.85, t / 0.65, this.lite ? 8 : 14, p.id, 0x9aa6b8, 0x2c3140); const b = 1 - S(0, 0.22, t); if (b > 0) { this.orb(x, y + 1, z, R * 1.1 * b, c); for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; this.seg(x + Math.cos(w) * R * 0.2, y + 0.6, z + Math.sin(w) * R * 0.2, x + Math.cos(w) * R * (0.4 + 0.6 * (1 - b)), y + 0.6, z + Math.sin(w) * R * (0.4 + 0.6 * (1 - b)), 1.4 * b, c); } }
    }, dispose: () => d.dispose() };
  }
  /** 한데 모으기: 가장자리에서 가운데로 빨려드는 줄기 */
  private pull(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, VOID), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, VOID), n = this.lite ? 14 : 26;
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), k = (t < 0 ? S(-PULL.late, 0, t) * 0.6 : 1) * (1 - S(0, 0.4, end)), in_ = t < 0 ? 1 : mix(1, 0.3, S(0, PULL.sec, t));
      d.on(0, 0.5 * k); d.on(1, 0.7 * k, 1); d.on(2, 0.6 * k, in_); d.on(3, 0); if (t < 0 || k <= 0.02) return;
      for (let i = 0; i < n; i++) { const w = i * 2.4 + p.id + real * 0.6, f = fr(real * 1.5 + rnd(i + p.id)), r0 = R * (1 - 0.8 * f), r1 = r0 - R * 0.2, h = 1 + 4 * rnd(i) * (1 - f); this.seg(x + Math.cos(w) * r0, y + h, z + Math.sin(w) * r0, x + Math.cos(w + 0.25) * r1, y + h * 0.8, z + Math.sin(w + 0.25) * r1, 0.7 * k * Math.sin(PI * f), i % 4 ? c : HOT); }
      this.orb(x, y + 3, z, R * 0.35 * k * (0.8 + 0.2 * Math.sin(real * 9)), DEEP); this.orb(x, y + 3, z, R * 0.12 * k, HOT); this.stones(x, y, z, R * in_, 3, this.lite ? 4 : 8, p.id, real * 2, k * 0.7);
    }, dispose: () => d.dispose() };
  }
  /** 세 번 뒤집히는 하늘: 넓은 자리의 돌과 빛이 세 번 솟았다가 처박힌다. 마지막이 가장 크다 */
  private flip(p: Trek): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, VOID), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, VOID);
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), k = (t < 0 ? 0.5 + 0.5 * S(-FLIP.late, 0, t) : 1) * (1 - S(0, 0.6, end)), i = Math.floor(Math.max(0, t) / FLIP.every), e = t - i * FLIP.every, up = t >= 0 && i < FLIP.n && e < FLIP.up, slam = t >= 0 ? (up ? (i ? e + FLIP.every - FLIP.up : -1) : e - FLIP.up) : -1, last = (up ? i - 1 : i) >= FLIP.n - 1, big = last ? 1.5 : 1;
      d.on(0, 0.6 * k); d.on(1, 0.8 * k, 1); d.on(2, 0.7 * k, t < 0 ? mix(0.15, 0.97, S(-FLIP.late, 0, t)) : up ? mix(0.97, 0.6, e / FLIP.up) : 0.97); d.on(3, slam >= 0 && !p.gone ? 0.9 * (1 - S(0, 0.5, slam)) : 0, 0.2 + 0.85 * S(0, 0.3, slam)); if (k <= 0.02) return;
      const rise = up ? Math.sin(PI * C01(e / FLIP.up) * 0.5) : 0; if (t < 0) { this.rays(x, y, z, R * 0.95, real, this.lite ? 10 : 20, p.id, c, 0.5 * k, 1, 8); return; }
      if (up) { this.rays(x, y, z, R * 0.95, real * 1.6, this.lite ? 16 : 34, p.id + i, c, k, 1, 20); this.stones(x, y, z, R * 0.92, 11 * rise, this.lite ? 12 : 24, p.id + i * 7, real, k); this.orb(x, y + 14, z, R * 0.5 * rise, DEEP); }
      if (slam >= 0 && !p.gone) { this.kickUp(x, y, z, R * 0.9, slam / 0.7, (this.lite ? 10 : 18) * big, p.id + i, 0x9aa6b8, 0x2c3140); this.sparks(x, y + 1, z, slam, 22 * big, p.id + i, c, 1.5 * big); const b = 1 - S(0, 0.2, slam); if (b > 0) { this.orb(x, y + 2, z, R * 1.1 * big * b, c); if (last) this.seg(x, y + 34, z, x, y, z, 7 * b, HOT); } }
    }, dispose: () => d.dispose() };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const m of this.marks.values()) m.d.dispose(); this.marks.clear(); this.root.removeFromParent(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; }
}
