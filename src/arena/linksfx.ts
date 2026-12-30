/**
 * 실라·세라프·오드라의 그림: 신경 실과 매듭, 거미줄, 고치, 굴 입구, 말벌 드론, 전투기와 공중 모함 「하늘정원」.
 * 규칙은 links.ts. 모형과 재질은 처음 쓰일 때 한 벌만 만들어 나눠 쓰고, 다 쓴 것은 감춰 두었다가 다시 쓴다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, Vec2 } from '../engine/types';
import { hoop, light, pond, shade, type FinaleStage } from './finale';
import type { MotionSet } from '../render3d/bodyMotion';
import { inView } from './groundfx';
import { WORM_SIZE, burrowWorm, type BurrowWorm } from './hero/odra';
import { waspDrone, type WaspDrone } from './hero/seraph';
import { DRONE, KNOT, MOUTH, cocoonOf, flightAt, threadsOf, type Flight, type Mouth, type Thread } from './links';
import { bodyOf, seen, type ArenaState } from './rules';

const TAU = Math.PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const PEARL = 0xffe2a0, BOLT = 0xcfe6ff, FOE = 0xff8a66;
/** 실이 떠 있는 높이 · 비행기와 모함이 나는 높이 (입체 단위) */
const HIGH = 2.3, WORM_K = 1.1, DRONE_K = 1.5, PLANE_Y = 7.5, SHIP_Y = 15;

/** 번개의 밝기 0~1: 번개가 친 바로 뒤에 가장 밝다 */
export const surge = (now: number, at: number): number => 0.35 + 0.65 * C01(1 - (now - at) / 0.32);
/** 굴 입구가 벌어진 정도 0~1: 열릴 때와 닫힐 때, 적이 밟는 동안 줄어든다 */
export const gapeOf = (m: Mouth, now: number): number => S(0, 0.25, now - m.at) * S(0, 0.6, m.until - now) * (1 - 0.45 * C01(m.trod / MOUTH.shut));
/** 드론 하나의 자리: 몸 둘레를 돌며 오르내린다 (지도 px 과 높이) */
export function dronePos(k: number, t: number, out: { x: number; y: number; h: number }): void { const w = t * 2.6 + k * TAU / DRONE.n; out.x = Math.cos(w) * 34; out.y = Math.sin(w) * 34; out.h = 3.1 + 0.35 * Math.sin(t * 3.7 + k * 2); }

/** 가운데가 밝은 띠: x 0→1. zig 만큼 꺾인다 */
function strip(w: number, zig: number, seed: number, n: number, up = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n, z = i && i < n ? (rnd(seed + i * 3) - 0.5) * zig : 0;
    for (const [o, c] of [[-1, 0], [0, 1], [1, 0]] as const) { pos.push(x, up ? o * w : 0, z + (up ? 0 : o * w)); col.push(c, c, c); }
    if (i) { const p = (i - 1) * 3; for (const k of [0, 1]) ix.push(p + k, p + k + 1, p + k + 3, p + k + 1, p + k + 4, p + k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const join = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => { const flat = l.map((g) => (g.index ? g.toNonIndexed() : g)), g = mergeGeometries(flat.map((q) => { for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') q.deleteAttribute(k); return q; }), false)!; for (const q of [...l, ...flat]) q.dispose(); return g; };
const tint = (g: THREE.BufferGeometry, c: number): THREE.BufferGeometry => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (x: number, y: number, z: number, px: number, py: number, pz: number, c: number) => tint(new THREE.BoxGeometry(x, y, z).translate(px, py, pz), c);
/** 납작한 날개판: 위에서 본 꼭짓점들을 두께 t 로 */
function plate(pts: Array<[number, number]>, t: number, y: number, c: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); return tint(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + t / 2, 0), c);
}
/** 거미줄 (반지름 1): 바큇살과 안으로 휜 고리 */
function web(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [], N = 11, seg = (x0: number, z0: number, x1: number, z1: number, w: number) => { const d = Math.hypot(x1 - x0, z1 - z0); l.push(strip(w / 1, 0, 0, 1).scale(d, 1, 1).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate(x0, 0, z0)); };
  const at = (i: number) => (i + 0.35 * (rnd(i % N) - 0.5)) / N * TAU;
  for (let i = 0; i < N; i++) {
    const a = at(i), b = at(i + 1), r = 0.9 + 0.1 * rnd(i + 40); seg(0, 0, Math.cos(a) * r, Math.sin(a) * r, 0.018);
    for (const k of [0.22, 0.4, 0.58, 0.76, 0.92]) { const m = (a + b) / 2, q = k * 0.88; seg(Math.cos(a) * k, Math.sin(a) * k, Math.cos(m) * q, Math.sin(m) * q, 0.012); seg(Math.cos(m) * q, Math.sin(m) * q, Math.cos(b) * k, Math.sin(b) * k, 0.012); }
  }
  return join(l);
}
/** 흙더미 고리 (안쪽 반지름 1) */
function dirt(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = 1.08 + 0.16 * rnd(i), s = 0.26 + 0.17 * rnd(i + 9), v = 0.6 + 0.6 * rnd(i + 30); l.push(tint(new THREE.DodecahedronGeometry(s, 0).rotateY(rnd(i) * 6).scale(1, 0.8, 1).translate(Math.cos(a) * r, s * 0.25, Math.sin(a) * r), new THREE.Color(0x6e553f).multiplyScalar(v).getHex())); }
  return join(l);
}
/** 땅이 갈라진 금 (반지름 1) */
function rift(): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < 9; i++) {
    let a = (i + 0.6 * rnd(i)) / 9 * TAU, x = 0, z = 0, w = 0.07; const n = 5, L = 0.7 + 0.3 * rnd(i + 20);
    for (let k = 0; k < n; k++) { const b = a + (rnd(i * 7 + k) - 0.5) * 1.1, x1 = x + Math.cos(b) * L / n, z1 = z + Math.sin(b) * L / n, w1 = 0.07 * (1 - (k + 1) / n), px = -Math.sin(b), pz = Math.cos(b); pos.push(x + px * w, 0, z + pz * w, x1 + px * w1, 0, z1 + pz * w1, x - px * w, 0, z - pz * w, x1 + px * w1, 0, z1 + pz * w1, x1 - px * w1, 0, z1 - pz * w1, x - px * w, 0, z - pz * w); x = x1; z = z1; w = w1; a = a * 0.6 + b * 0.4; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** 고치 껍질: 비스듬히 감긴 실 무늬 */
function shell(): THREE.BufferGeometry { return shade(new THREE.SphereGeometry(1, 28, 20), (x, y, z) => { const a = Math.atan2(z, x), p = Math.sin(y * 13 + a * 2) * Math.sin(y * 9 - a * 3); return 0.16 + 0.84 * Math.pow(Math.abs(p), 2.2); }); }
/** 앞이 +x. 전투기 · 공중 모함 */
const jet = () => join([tint(new THREE.ConeGeometry(0.42, 2.6, 10).rotateZ(-Math.PI / 2).translate(1.9, 0, 0), 0xe6e2d6), tint(new THREE.CylinderGeometry(0.42, 0.5, 2.6, 10).rotateZ(Math.PI / 2).translate(-0.7, 0, 0), 0xc9c6bc), tint(new THREE.SphereGeometry(0.3, 10, 8).scale(1.8, 1, 0.8).translate(0.9, 0.34, 0), 0x2a4456),
  plate([[0.9, 0.3], [-1.3, 2.9], [-1.9, 2.9], [-1.5, 0.3]], 0.1, 0, 0xd8d3c4), plate([[0.9, -0.3], [-1.5, -0.3], [-1.9, -2.9], [-1.3, -2.9]], 0.1, 0, 0xd8d3c4), plate([[0.1, 1.25], [-1.35, 2.96], [-1.55, 2.96], [-0.35, 1.25]], 0.13, 0.01, 0xffb52e), plate([[0.1, -1.25], [-0.35, -1.25], [-1.55, -2.96], [-1.35, -2.96]], 0.13, 0.01, 0xffb52e),
  box(0.9, 0.9, 0.08, -1.7, 0.6, 0.35, 0xb9b4a6), box(0.9, 0.9, 0.08, -1.7, 0.6, -0.35, 0xb9b4a6)]);
const ship = () => join([
  plate([[13, 0], [9.5, 2.1], [-7, 3.2], [-11, 2.2], [-11, -2.2], [-7, -3.2], [9.5, -2.1]], 1.7, 0, 0xb4b6b4), plate([[10.5, 0], [8, 1.3], [-9, 2], [-9, -2], [8, -1.3]], 1.1, -1.2, 0x7d8388), plate([[8.6, 0], [7, 1.5], [-9.6, 2.2], [-9.6, -2.2], [7, -1.5]], 0.14, 0.92, 0x54585c),
  box(17, 0.06, 0.16, -1, 1.02, 0, 0xffd166), box(3, 1.5, 1.3, -5.6, 1.7, -2.1, 0xd8d6cc), box(1.7, 1, 1.1, -5.3, 2.9, -2.1, 0xe9e6dc), box(1.3, 0.26, 1.16, -4.75, 2.95, -2.1, 0x7fd0e8), box(0.14, 1.9, 0.14, -5.8, 4.2, -2.1, 0xc9b98a),
  // 옆구리의 정원 갑판: 「하늘정원」이라는 이름대로 나무가 자란다
  ...[1, -1].flatMap((s) => [box(8.5, 0.35, 1.7, 0.6, 0.2, s * 3.6, 0x8f938f), box(8.1, 0.2, 1.4, 0.6, 0.46, s * 3.6, 0x4f8a45), ...[-2.6, -1, 0.7, 2.3, 3.8].map((x, i) => tint(new THREE.IcosahedronGeometry(0.55 + 0.2 * rnd(i + s), 0).translate(x + 0.4, 1, s * (3.5 + 0.2 * rnd(i))), i % 2 ? 0x6fae58 : 0x8cc266))]),
  ...[1.5, 0, -1.5].map((z) => tint(new THREE.CylinderGeometry(0.55, 0.7, 1.4, 12).rotateZ(Math.PI / 2).translate(-11.4, -0.1, z), 0x4a4e52))]);
const jets = () => join([1.5, 0, -1.5].map((z) => shade(new THREE.ConeGeometry(0.62, 3.6, 12, 4, true).rotateZ(Math.PI / 2).translate(-13.8, -0.1, z), (x) => C01((x + 15.6) / 3.6) ** 1.4)));

interface Line { root: THREE.Group; mat: THREE.MeshBasicMaterial; bolt: THREE.MeshBasicMaterial; bolts: THREE.Mesh[]; side: Side | '' }
interface Floor { root: THREE.Group; mats: THREE.MeshBasicMaterial[]; live: boolean }
interface Fly { root: THREE.Group; shadow: THREE.Mesh; mat: THREE.MeshBasicMaterial; glow: THREE.Mesh | null; kind: Flight['kind']; id: number }

export class LinksFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group();
  private geo: { thin: THREE.BufferGeometry; bolts: THREE.BufferGeometry[]; pond: THREE.BufferGeometry; hoop: THREE.BufferGeometry; web: THREE.BufferGeometry; shell: THREE.BufferGeometry; dirt: THREE.BufferGeometry; hole: THREE.BufferGeometry; crack: THREE.BufferGeometry; tracer: THREE.BufferGeometry } | null = null;
  private cracks: Array<{ id: number; side: Side; pos: Vec2; r: number; at: number; burst: boolean }> = []; private crafts: Partial<Record<Flight['kind'], THREE.BufferGeometry>> = {}; private flame: THREE.BufferGeometry | null = null;
  private soil: THREE.MeshStandardMaterial | null = null; private dark: THREE.MeshBasicMaterial | null = null; private metal: THREE.MeshStandardMaterial | null = null;
  private lines: Line[] = []; private threads: Thread[] = []; private readAt = -9;
  private floors = new Map<number, Floor>(); private shells = new Map<number, { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; live: boolean }>();
  private wasps = new Map<number, { root: THREE.Group; bodies: WaspDrone[]; ray: THREE.Mesh; mat: THREE.MeshBasicMaterial; live: boolean }>(); private flies: Fly[] = [];
  private spot = { x: 0, y: 0, h: 0 }; private va = new THREE.Vector3(); private vb = new THREE.Vector3(); private X = new THREE.Vector3(1, 0, 0);
  constructor(private st: FinaleStage) { this.root.name = 'links'; }

  private keep<T extends { dispose(): void }>(v: T): T { this.own.push(v); return v; }
  private get G() {
    if (!this.geo) {
      const k = <T extends THREE.BufferGeometry>(g: T) => this.keep(g);
      this.geo = { thin: k(join([strip(0.14, 0, 0, 1), strip(0.1, 0, 0, 1, true)])), bolts: [1, 2, 3].map((n) => k(join([strip(0.2, 1.1, n * 50, 14), strip(0.13, 1.7, n * 90, 18)]))), pond: k(pond(1)), hoop: k(hoop(0.1)), web: k(web()), shell: k(shell()), dirt: k(dirt()), hole: k(new THREE.CircleGeometry(1.06, 26).rotateX(-Math.PI / 2)), crack: k(rift()), tracer: k(strip(0.1, 0, 0, 1)) };
      this.soil = this.keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, flatShading: true })); this.dark = this.keep(new THREE.MeshBasicMaterial({ color: 0x080504, transparent: true, opacity: 0.94, depthWrite: false }));
      this.metal = this.keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, flatShading: true })); this.st.world.add(this.root);
    }
    return this.geo;
  }
  private y(p: Vec2): number { return this.st.heightAt(p.x * this.st.unit, p.y * this.st.unit); }
  /** 지도 두 점 사이에 길이 1짜리 띠를 건다 */
  private span(o: THREE.Object3D, p: Vec2, hp: number, q: Vec2, hq: number): number {
    const U = this.st.unit; this.va.set(p.x * U, this.y(p) + hp, p.y * U); this.vb.set(q.x * U, this.y(q) + hq, q.y * U); o.position.copy(this.va);
    const l = this.vb.sub(this.va).length(); o.scale.set(Math.max(0.001, l), 1, 1); if (l > 0.01) o.quaternion.setFromUnitVectors(this.X, this.vb.divideScalar(l)); return l;
  }

  update(a: ArenaState, real: number): void {
    this.wires(a, real); this.ground(a, real); this.cocoons(a, real); this.drones(a, real); this.sky(a);
  }

  /* 실: 이어진 짝은 0.1초마다 다시 살피고, 자리는 매번 몸을 따라간다 */
  private wires(a: ArenaState, real: number): void {
    const now = a.b.time; if (now < this.readAt || now - this.readAt >= 0.1) {
      this.readAt = now; this.threads.length = 0;
      for (const h of a.heroes) if (h.def.key === 'silla') for (const t of threadsOf(a, h)) if (inView(a, { side: t.side, pos: t.p, to: t.q, r: 0 })) this.threads.push(t);
    }
    let n = 0;
    for (const t of this.threads) {
      if (t.pu.hp <= 0 || t.qu && t.qu.hp <= 0) continue;
      const L = this.lines[n] ??= this.line(), h = a.heroes[t.hero], p = t.pu.pos, q = t.qu ? t.qu.pos : t.q, big = h.wire?.sync ? 1 : 0; n++;
      if (L.side !== t.side) { L.side = t.side; L.mat.color.set(t.side === 'player' ? PEARL : FOE).multiplyScalar(0.85); L.bolt.color.set(t.side === 'player' ? BOLT : 0xffb0a0).multiplyScalar(0.8); }
      L.root.visible = true; this.span(L.root, p, HIGH, q, t.knot ? 0.6 : HIGH);
      const on = t.hot && h.wire ? surge(now, h.wire.at) : 0; L.mat.opacity = 0.42 + 0.1 * Math.sin(real * 2.2 + n) + 0.4 * on; L.bolt.opacity = on * (0.75 + 0.25 * big);
      const pick = Math.floor(real * 16 + n) % 3; for (let i = 0; i < 3; i++) { const o = L.bolts[i]; o.visible = on > 0 && i === pick; o.scale.z = (1 + 0.5 * big) * (Math.floor(real * 9) % 2 ? 1 : -1); }
    }
    for (; n < this.lines.length; n++) this.lines[n].root.visible = false;
  }
  private line(): Line {
    const G = this.G, root = new THREE.Group(), mat = this.keep(light(PEARL, 0)), bolt = this.keep(light(BOLT, 0)), put = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; root.add(o); return o; };
    put(G.thin, mat); const bolts = G.bolts.map((g) => put(g, bolt)); this.root.add(root); return { root, mat, bolt, bolts, side: '' };
  }

  /* 땅: 거미줄, 매듭, 굴 입구 */
  private ground(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit; for (const f of this.floors.values()) f.live = false;
    for (const w of a.webs) {
      if (now < w.at - 0.12 || !inView(a, w)) continue;
      const f = this.floor(w.id, 'web', w.side), k = S(0, 0.12, now - w.at + 0.12), out = C01((w.until - now) / 0.5); this.lay(f, w.pos, 0.2); f.root.scale.setScalar(w.r * U * (0.3 + 0.7 * k)); f.mats[0].opacity = 0.95 * out * k; f.mats[1].opacity = 0.22 * out;
    }
    for (const h of a.heroes) {
      const c = h.wire?.knot; if (!c || now >= c.until || !inView(a, { side: h.side, pos: c, r: KNOT.near })) continue;
      const f = this.floor(-1 - h.id, 'knot', h.side), on = surge(now, h.wire!.at), k = S(0, 0.2, now - c.at) * C01((c.until - now) / 0.3); this.lay(f, c, 0.2); f.root.scale.setScalar(KNOT.near * U);
      f.mats[0].opacity = 0.75 * k; f.mats[1].opacity = 0.35 * on * k; f.mats[2].opacity = 0.55 * on * k; f.root.children[0].rotation.y = real * 0.3;
    }
    for (const m of a.mouths) {
      if (!inView(a, m)) continue;
      const f = this.floor(m.id, 'mouth', m.side), k = gapeOf(m, now), r = m.r * U; this.lay(f, m.pos, 0.1); f.root.scale.set(r * k, r * Math.min(1, k * 1.2), r * k); f.root.visible = k > 0.01;
      const left = m.big ? 1 : C01((m.until - now) / 5); f.mats[0].opacity = 0.5 + 0.12 * Math.sin(real * 2 + m.id) * left;
    }
    this.breaks(a);
    for (const [id, f] of this.floors) if (!f.live) { f.root.removeFromParent(); for (const m of f.mats) m.dispose(); this.floors.delete(id); }
  }
  /* 땅이 터지는 스킬: 때리는 순간 금이 가고 흙먼지가 인다 */
  private breaks(a: ArenaState): void {
    const now = a.b.time;
    for (const e of a.b.effects) if (e.plain && e.effect.kind === 'damageArea' && a.fx.get(e.id)?.stun && !this.cracks.some((c) => c.id === e.id)) this.cracks.push({ id: e.id, side: e.side, pos: e.pos, r: e.effect.radius, at: now + (e.effect.delay ?? 0) - e.elapsed, burst: false });
    this.cracks = this.cracks.length ? this.cracks.filter((c) => now < c.at + 1.6 && now > c.at - 3) : this.cracks;
    for (const c of this.cracks) {
      if (now < c.at || !inView(a, c)) continue;
      const f = this.floor(c.id, 'crack', c.side), U = this.st.unit, k = S(0, 0.16, now - c.at); this.lay(f, c.pos, 0.14); f.root.scale.setScalar(c.r * U * (0.35 + 0.65 * k)); f.mats[0].opacity = 0.85 * C01((c.at + 1.6 - now) / 0.8);
      if (!c.burst) { c.burst = true; const n = c.r > 100 ? 12 : 7; for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(i), d = c.r * (0.35 + 0.55 * rnd(i + 5)) * U, x = c.pos.x * U + Math.cos(w) * d, z = c.pos.y * U + Math.sin(w) * d; this.st.puff('smoke', x, this.st.heightAt(x, z) + 0.6, z, 1.5 + rnd(i + 2)); } }
    }
  }
  private lay(f: Floor, p: Vec2, up: number): void { const U = this.st.unit; f.root.position.set(p.x * U, this.y(p) + up, p.y * U); }
  private floor(id: number, kind: 'web' | 'knot' | 'mouth' | 'crack', side: Side): Floor {
    const had = this.floors.get(id); if (had) { had.live = true; return had; }
    const G = this.G, root = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [], c = side === 'player' ? PEARL : FOE;
    const glow = (g: THREE.BufferGeometry, col: number, s = 1, y = 0) => { const m = light(col, 0, 1.6), o = new THREE.Mesh(g, m); mats.push(m); o.scale.setScalar(s); o.position.y = y; o.renderOrder = 4 + mats.length; o.frustumCulled = false; root.add(o); };
    if (kind === 'web') { glow(G.web, side === 'player' ? 0xfff0cf : 0xffb8a4); glow(G.pond, c); }
    else if (kind === 'knot') { glow(G.web, c, 0.55); glow(G.pond, BOLT); glow(G.hoop, side === 'player' ? BOLT : FOE); }
    else if (kind === 'crack') { const m = new THREE.MeshBasicMaterial({ color: 0x140a05, transparent: true, opacity: 0, depthWrite: false }), o = new THREE.Mesh(G.crack, m); mats.push(m); o.renderOrder = 3; root.add(o); }
    else {
      const hole = new THREE.Mesh(G.hole, this.dark!), ring = new THREE.Mesh(G.dirt, this.soil!); hole.position.y = 0.05; hole.renderOrder = 3; ring.castShadow = ring.receiveShadow = true; root.add(hole, ring);
      const own = side === 'player' ? 0xe8cf5a : FOE; glow(G.hoop, own, 1.62, 0.06);
    }
    this.root.add(root); const f = { root, mats, live: true }; this.floors.set(id, f); return f;
  }

  /* 고치: 두른 영웅의 몸을 감싼 껍질. 받아 낸 만큼 옅어진다 */
  private cocoons(a: ArenaState, real: number): void {
    for (const s of this.shells.values()) s.live = false;
    const now = a.b.time, U = this.st.unit;
    for (const h of a.heroes) {
      const u = bodyOf(a, h), c = u && cocoonOf(a, u); if (!u || !c || c.halo || c.gilt || c.rally || c.dusk || c.sail || !seen(a, 'player', u)) continue;
      if (c.plate) continue; // 그리트가 덧댄 판은 relicfx 가 그린다
      let s = this.shells.get(h.id); if (!s) { const mat = light(PEARL, 0, 1.5), m = new THREE.Mesh(this.G.shell, mat); m.renderOrder = 7; m.frustumCulled = false; this.root.add(m); this.shells.set(h.id, s = { m, mat, live: true }); } s.live = true;
      const k = S(0, 0.25, now - c.at), out = C01((c.until - now) / 0.3), r = Math.max(3, u.radius * U * 1.9), flash = u.hitFlash > 0 ? 0.35 : 0;
      s.m.position.set(u.pos.x * U, this.y(u.pos) + r * 1.6, u.pos.y * U); s.m.scale.set(r * (1.4 - 0.4 * k), r * 1.6 * k + 0.01, r * (1.4 - 0.4 * k)); s.m.rotation.y = real * 0.5; s.mat.opacity = (0.2 + 0.3 * c.hp / c.max + flash) * k * out;
    }
    for (const [id, s] of this.shells) if (!s.live) { s.m.removeFromParent(); s.mat.dispose(); this.shells.delete(id); }
  }

  /* 드론 셋: 몸 둘레를 돌고, 쏜 드론에서 빛줄기가 나간다 */
  private drones(a: ArenaState, real: number): void {
    for (const w of this.wasps.values()) w.live = false;
    const now = a.b.time, U = this.st.unit, P = this.spot;
    for (const h of a.heroes) {
      const D = h.drones, u = D && bodyOf(a, h); if (!D || !u || !seen(a, 'player', u)) continue;
      let w = this.wasps.get(h.id); if (!w) this.wasps.set(h.id, w = this.wasp(h.side)); w.live = true;
      const k = S(0, 0.35, now - D.at) * S(0, 0.35, D.until + 0.1 - now), shot = D.shot && now - D.shot.at < 0.14 ? D.shot : null; w.ray.visible = !!shot;
      for (let i = 0; i < DRONE.n; i++) {
        dronePos(i, real, P); const x = u.pos.x + P.x * k, y = u.pos.y + P.y * k, d = w.bodies[i], o = d.root, g = this.y(u.pos) + 1.4 + (P.h - 1.4) * k; o.position.set(x * U, g, y * U); o.scale.setScalar(k + 0.001);
        const aim = D.shot && now - D.shot.at < 0.4 && D.shot.k === i; o.rotation.y = Math.PI / 2 - (aim ? Math.atan2(D.shot!.y - y, D.shot!.x - x) : real * 2.6 + i * TAU / DRONE.n + Math.PI / 2); d.update(real, aim ? C01(1 - (now - D.shot!.at) / 0.16) : 0, aim ? 0 : -0.3);
        if (shot && shot.k === i) { P.x = x; P.y = y; this.span(w.ray, P, g - this.y(P), shot, 1.4); w.mat.opacity = 1 - (now - shot.at) / 0.14; }
      }
    }
    for (const [id, w] of this.wasps) if (!w.live) { for (const d of w.bodies) d.dispose(); w.root.removeFromParent(); w.mat.dispose(); this.wasps.delete(id); }
  }
  private wasp(side: Side) {
    const G = this.G, root = new THREE.Group(), bodies = Array.from({ length: DRONE.n }, () => { const d = waspDrone(side === 'player' ? 0xffb347 : 0xff5a3c, DRONE_K); root.add(d.root); return d; }), mat = light(0xffd166, 0, 2), ray = new THREE.Mesh(G.tracer, mat); ray.frustumCulled = false; ray.renderOrder = 7; root.add(ray); this.root.add(root); return { root, bodies, ray, mat, live: true };
  }

  /* 하늘: 전투기와 모함. 그림자는 같은 모양을 땅에 납작하게 */
  private sky(a: ArenaState): void {
    const now = a.b.time, U = this.st.unit;
    for (const f of a.flights) {
      const cx = Math.cos(f.dir), cy = Math.sin(f.dir), k = flightAt(f, now), far = k * f.len, p = this.spot; p.x = f.from.x + cx * far; p.y = f.from.y + cy * far;
      let o = this.flies.find((q) => q.id === f.id); if (!o) { o = this.flies.find((q) => q.id < 0 && q.kind === f.kind); if (!o) this.flies.push(o = this.fly(f.kind)); o.id = f.id; }
      const age = now - f.at, left = f.until - now, show = f.side === 'player' || inView(a, { side: f.side, pos: p, r: 120 }), plane = f.kind === 'plane';
      const g = this.st.heightAt(p.x * U, p.y * U), fade = plane ? S(0, 0.15, age) * C01(left / 0.2) : S(0, 0.7, age) * C01(left / 0.6);
      // 모함은 구름 위에서 내려왔다가 다시 떠오른다
      o.root.visible = o.shadow.visible = show && fade > 0.01; o.root.position.set(p.x * U, g + (plane ? PLANE_Y + 3 * Math.abs(k - 0.5) : SHIP_Y + 9 * (1 - fade)), p.y * U); o.root.rotation.set(plane ? 0.22 * Math.sin(k * 3) : 0, -f.dir, plane ? 0.12 * (k - 0.5) : 0); o.root.scale.setScalar(plane ? 1 : Math.max(0.01, 0.55 + 0.45 * fade));
      o.shadow.position.set(p.x * U, g + 0.16, p.y * U); o.shadow.rotation.y = -f.dir; const s = plane ? 1 : 0.85 + 0.15 * fade; o.shadow.scale.set(s, 0.002, s); o.mat.opacity = (plane ? 0.36 : 0.3) * fade; if (o.glow) o.glow.scale.x = 1 + 0.03 * Math.sin(now * 40);
    }
    for (const o of this.flies) if (o.id >= 0 && !a.flights.some((f) => f.id === o.id)) { o.id = -1; o.root.visible = o.shadow.visible = false; }
  }
  private fly(kind: Flight['kind']): Fly {
    void this.G; const geo = this.crafts[kind] ??= this.keep(kind === 'plane' ? jet() : ship()), root = new THREE.Group(), body = new THREE.Mesh(geo, this.metal!), mat = this.keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })), shadow = new THREE.Mesh(geo, mat);
    let glow: THREE.Mesh | null = null; if (kind === 'carrier') { this.flame ??= this.keep(jets()); glow = new THREE.Mesh(this.flame, this.keep(light(0xffb85a, 0.9, 2))); root.add(glow); }
    shadow.renderOrder = 2; shadow.frustumCulled = false; root.add(body); this.root.add(root, shadow); return { root, shadow, mat, glow, kind, id: -1 };
  }

  dispose(): void {
    for (const f of this.floors.values()) for (const m of f.mats) m.dispose(); for (const s of this.shells.values()) s.mat.dispose(); for (const w of this.wasps.values()) { w.mat.dispose(); for (const d of w.bodies) d.dispose(); }
    for (const o of this.own) o.dispose(); this.own = []; this.floors.clear(); this.shells.clear(); this.wasps.clear(); this.cracks = []; this.lines = []; this.flies = []; this.threads = []; this.crafts = {}; this.flame = null; this.geo = null; this.soil = this.dark = this.metal = null; this.root.removeFromParent(); this.root.clear();
  }
}

/** 굴벌레를 그리는 이 (괴수 떼의 Den 과 같은 꼴): 땅에서 솟고, 기고, 물고, 쓰러진다 */
export class Worms {
  private pen = new Map<number, { w: BurrowWorm; at: { x: number; y: number; z: number; yaw: number }; born: number; seen: number; go: number; rec: number; hit: number; /** 저마다 다른 숨과 꿈틀거림의 박자 */ beat: number }>(); private scene: THREE.Scene | null = null;
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id === 'odr_worm', tallOf: () => WORM_SIZE.tall * WORM_K,
    place: (u, at, _n, t) => {
      let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const w = burrowWorm(u.side === 'player' ? 0xffb347 : 0xff5a3c, WORM_K); this.scene.add(w.root); this.pen.set(u.uid, e = { w, at: { x: at.x, y: at.y, z: at.z, yaw: at.yaw }, born: t, seen: t, go: 0, rec: 0, hit: -9, beat: (u.uid * 2.63) % 7 }); }
      const dt = Math.min(0.1, Math.max(0, t - e.seen)), v = dt > 0 ? Math.hypot(at.x - e.at.x, at.z - e.at.z) / dt : 0; if (dt > 0) e.go += (C01(v / 5) - e.go) * (1 - Math.exp(-dt * 9)); e.at.x = at.x; e.at.y = at.y; e.at.z = at.z; e.at.yaw = at.yaw; e.seen = t;
      // 0.4 에서 문다: 치기 0.3초 전부터 몸을 젖히고, 친 순간부터 되돌아온다
      if (u.recoil > e.rec + 0.2) e.hit = t; e.rec = u.recoil; const since = t - e.hit, bite = since < 0.45 ? 0.4 + since / 0.75 : u.targetUid !== null && u.cooldown > 0 && u.cooldown < 0.3 ? 0.4 * (1 - u.cooldown / 0.3) : 0;
      this.stand(e, t, bite < 1 ? bite : 0, S(0, 0.5, t - e.born), 0);
    },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.at.y = floor - 3 * S(1.2, 2.2, sec); e.seen = t; e.go = 0; this.stand(e, t, 0, 1, S(0, 0.5, sec)); },
  };
  private stand(e: { w: BurrowWorm; at: { x: number; y: number; z: number; yaw: number }; go: number; beat: number }, t: number, bite: number, rise: number, fall: number): void { const r = e.w.root; r.visible = true; r.position.set(e.at.x, e.at.y, e.at.z); r.rotation.y = e.at.yaw + Math.PI / 2; e.w.update(t + e.beat, e.go, bite, rise, fall); }
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.seen !== t) { e.w.root.visible = false; if (t - e.seen > 1) { e.w.dispose(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) e.w.dispose(); this.pen.clear(); }
}
