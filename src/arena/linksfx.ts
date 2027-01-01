/**
 * 실라·세라프·오드라의 그림: 신경 실과 매듭, 거미줄, 고치, 굴 입구, 말벌 드론, 전투기와 공중 모함 「하늘정원」.
 * 규칙은 links.ts. 모형과 재질은 처음 쓰일 때 한 벌만 만들어 나눠 쓰고, 다 쓴 것은 감춰 두었다가 다시 쓴다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, Vec2 } from '../engine/types';
import { hoop, light, pond, shade, type FinaleStage } from './finale';
import type { MotionSet } from '../render3d/bodyMotion';
import { Crowd, LEAN, soot, streak } from './elementsfx';
import { inView } from './groundfx';
import { Nerve } from './hero/nerve';
import { WORM_SIZE, WORM_STRIDE, burrowWorm, type BurrowWorm } from './hero/odra';
import { waspDrone, type WaspDrone } from './hero/seraph';
import { CARRIER, DRONE, KNOT, MOUTH, STRAFE, cocoonOf, flightAt, threadsOf, type Flight, type Mouth, type Thread } from './links';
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

/** 앞이 +x 인 폭탄 (길이 1) */
const bomb = () => join([tint(new THREE.SphereGeometry(0.2, 10, 8).scale(1.9, 1, 1).translate(0.1, 0, 0), 0x4c5358), tint(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 10).rotateZ(Math.PI / 2).translate(0.2, 0, 0), 0xffb52e), box(0.26, 0.42, 0.03, -0.36, 0, 0, 0x8d8a7c), box(0.26, 0.03, 0.42, -0.36, 0, 0, 0x8d8a7c)]);
/** 전투기 그림이 탄착점보다 뒤처지는 거리(지도 px): 기수 앞의 땅을 쏘고, 탄이 꽂힌 자리에서 피해가 들어간다 */
export const NOSE = 78;
/** 전투기의 높이와 기수: 낮게 내려와 쏘고, 다 쏘면 치솟는다. k 는 줄을 지난 정도 */
export function planePose(k: number): { h: number; pitch: number; roll: number } { const d = k - 0.5, far = Math.max(0, Math.abs(d) - 0.35), up = 9 * far ** 1.4; return { h: PLANE_Y + up, pitch: (d < 0 ? -0.3 : 0.42) * S(0, 0.5, far) - 0.05 * S(0.35, 0.1, Math.abs(d)), roll: -0.5 * S(0.75, 1.5, k) + 0.12 * Math.sin(k * 5) }; }
/** 모함의 폭탄이 떨어지는 시간. 땅에 닿는 때가 규칙이 터뜨리는 때다 */
export const BOMB_FALL = 0.42;
/** 폭탄 n 의 자리: 떨어진 정도 0~1 과 지금까지 나아간 몫(k). 떨어지는 중이 아니면 null */
export function bombAt(f: Flight, n: number, now: number): { u: number; k: number } | null { const hit = f.at + CARRIER.first + n * CARRIER.every, u = 1 - (hit - now) / BOMB_FALL; if (u < 0 || u >= 1) return null; const from = flightAt(f, hit - BOMB_FALL); return { u, k: from + ((n + 0.5) / CARRIER.n - from) * u }; }

/** 말벌 드론들을 모양끼리 모아 그린다: 드론 하나가 네 조각이라 셋만 떠도 그림자까지 열다섯 번을 그렸다 */
class Flock {
  private sets = new Map<string, THREE.InstancedMesh>(); private white = new THREE.Color(1, 1, 1);
  constructor(private home: THREE.Object3D) {}
  begin(): void { for (const m of this.sets.values()) m.count = 0; }
  put(root: THREE.Object3D): void {
    root.updateMatrixWorld(true); root.traverse((o) => {
      const q = o as THREE.Mesh; if (!q.isMesh) return; const mat = q.material as THREE.MeshBasicMaterial, lamp = !mat.vertexColors && !mat.transparent, id = q.geometry.uuid; let m = this.sets.get(id);
      if (!m) { const own = mat.clone(); if (lamp) own.color.set(0xffffff); m = new THREE.InstancedMesh(q.geometry, own, 24); m.castShadow = q.castShadow; m.frustumCulled = false; m.setColorAt(0, this.white); this.sets.set(id, m); this.home.add(m); }
      if (!q.visible || m.count >= 24) return; m.setMatrixAt(m.count, q.matrixWorld); m.setColorAt(m.count++, lamp ? mat.color : this.white);
    });
  }
  end(): void { for (const m of this.sets.values()) { m.visible = m.count > 0; if (!m.count) continue; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; } }
  dispose(): void { for (const m of this.sets.values()) { m.removeFromParent(); (m.material as THREE.Material).dispose(); m.dispose(); } this.sets.clear(); }
}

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
  private wasps = new Map<number, { root: THREE.Group; bodies: WaspDrone[]; ray: THREE.Mesh; mat: THREE.MeshBasicMaterial; live: boolean }>(); private flies: Fly[] = []; private flock = new Flock(this.root); private air: { fire: Crowd; dust: Crowd; bomb: Crowd } | null = null;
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
    this.wires(a, real); this.ground(a, real); this.cocoons(a, real); this.flock.begin(); this.drones(a, real); this.flock.end(); this.sky(a);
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
      const u = bodyOf(a, h), c = u && cocoonOf(a, u); if (!u || !c || c.halo || c.gilt || c.rally || c.dusk || c.sail || c.brunt || !seen(a, 'player', u)) continue;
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
        dronePos(i, real, P); const x = u.pos.x + P.x * k, y = u.pos.y + P.y * k, d = w.bodies[i], o = d.root, g = this.y(u.pos) + P.h + 5.2 * (1 - k) ** 2; /* 등에서 튀어나온다 */ o.position.set(x * U, g, y * U); o.scale.setScalar(k + 0.001);
        const s = D.shot && D.shot.k === i ? now - D.shot.at : 9, aim = S(-0.02, 0.05, s) * (1 - S(0.2, 0.6, s)), way = real * 2.6 + i * TAU / DRONE.n + Math.PI / 2, off = aim > 0 ? Math.atan2(D.shot!.y - y, D.shot!.x - x) - way : 0; o.rotation.y = Math.PI / 2 - way - Math.atan2(Math.sin(off), Math.cos(off)) * aim; d.update(real, C01(1 - s / 0.16), -0.3 * (1 - aim)); this.flock.put(o); // 쏠 때 적을 보고, 천천히 제 길로 돌아온다
        if (shot && shot.k === i) { P.x = x; P.y = y; this.span(w.ray, P, g - this.y(P), shot, 1.4); w.mat.opacity = 1 - (now - shot.at) / 0.14; }
      }
    }
    for (const [id, w] of this.wasps) if (!w.live) { for (const d of w.bodies) d.dispose(); w.root.removeFromParent(); w.mat.dispose(); this.wasps.delete(id); }
  }
  private wasp(side: Side) {
    const G = this.G, root = new THREE.Group(), bodies = Array.from({ length: DRONE.n }, () => { return waspDrone(side === 'player' ? 0xffb347 : 0xff5a3c, DRONE_K); }) /* 그물은 Flock 이 모아 그린다 */, mat = light(0xffd166, 0, 2), ray = new THREE.Mesh(G.tracer, mat); ray.frustumCulled = false; ray.renderOrder = 7; root.add(ray); this.root.add(root); return { root, bodies, ray, mat, live: true };
  }

  /* 하늘: 전투기와 모함. 그림자는 같은 모양을 땅에 납작하게 */
  private sky(a: ArenaState): void {
    if (!a.flights.length && !this.flies.some((o) => o.id >= 0)) return; const now = a.b.time, U = this.st.unit, A = this.air ??= this.arms(); A.fire.begin(); A.dust.begin(); A.bomb.begin();
    for (const f of a.flights) {
      const cx = Math.cos(f.dir), cy = Math.sin(f.dir), k = flightAt(f, now), plane = f.kind === 'plane', far = k * f.len - (plane ? NOSE : 0), p = this.spot; p.x = f.from.x + cx * far; p.y = f.from.y + cy * far;
      let o = this.flies.find((q) => q.id === f.id); if (!o) { o = this.flies.find((q) => q.id < 0 && q.kind === f.kind); if (!o) this.flies.push(o = this.fly(f.kind)); o.id = f.id; }
      const age = now - f.at, left = f.until - now, show = f.side === 'player' || inView(a, { side: f.side, pos: p, r: 120 });
      const g = this.st.heightAt(p.x * U, p.y * U), fade = plane ? S(0, 0.15, age) * C01(left / 0.2) : S(0, 0.7, age) * C01(left / 0.6), Q = planePose(k);
      // 모함은 구름 위에서 내려왔다가 다시 떠오른다. 폭탄을 놓을 때마다 가볍게 튀어 오른다
      let kick = 0; if (!plane) for (let n = 0; n < CARRIER.n; n++) { const e = now - (f.at + CARRIER.first + n * CARRIER.every - BOMB_FALL); if (e > 0 && e < 0.6) kick += Math.sin(Math.PI * e / 0.6) * (1 - e / 0.6); }
      const h = plane ? Q.h : SHIP_Y + 9 * (1 - fade) + 0.9 * kick + 0.25 * Math.sin(now * 1.3);
      o.root.visible = o.shadow.visible = show && fade > 0.01; o.root.position.set(p.x * U, g + h, p.y * U); if (plane) o.root.rotation.set(Q.roll, -f.dir, Q.pitch, 'YZX'); else o.root.rotation.set(0.035 * Math.sin(now * 0.9), -f.dir, 0.012 * Math.sin(now * 1.1) + 0.02 * kick, 'YZX'); o.root.scale.setScalar(plane ? 1 : Math.max(0.01, 0.55 + 0.45 * fade));
      o.shadow.position.set(p.x * U, g + 0.16, p.y * U); o.shadow.rotation.y = -f.dir; const s = plane ? 1 : 0.85 + 0.15 * fade; o.shadow.scale.set(s, 0.002, s); o.mat.opacity = (plane ? 0.36 * C01(1.5 - h / 24) : 0.3) * fade; if (o.glow) o.glow.scale.x = 1 + 0.03 * Math.sin(now * 40);
      if (!show) continue; if (plane) this.strafe(f, now, k, p.x * U, g + h, p.y * U, Q.pitch); else this.bombs(f, now, g);
    }
    A.fire.end(); A.dust.end(); A.bomb.end();
    for (const o of this.flies) if (o.id >= 0 && !a.flights.some((f) => f.id === o.id)) { o.id = -1; o.root.visible = o.shadow.visible = false; }
  }
  private arms() { const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, soft = (add: boolean) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); void this.G; const A = { fire: k(new Crowd(streak(), soft(true), 90, 9)), dust: k(new Crowd(soot(), soft(false), 90, 6)), bomb: k(new Crowd(bomb(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }), 12, 0)) }; for (const c of [A.fire, A.dust, A.bomb]) this.root.add(c.mesh); return A; }
  /** 두 점을 잇는 빛줄기 */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void { const x = bx - ax, y = by - ay, z = bz - az, l = Math.hypot(x, y, z); if (l < 0.01) return; AX.set(x / l, y / l, z / l); AY.crossVectors(EYE, AX).normalize(); AZ.crossVectors(AX, AY); E1.setFromRotationMatrix(X1.makeBasis(AX, AY, AZ)); this.air!.fire.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c); }
  /** 기총: 날개 밑 두 총구에서 탄줄기가 기수 앞의 땅으로 꽂히고, 지나간 자리마다 흙이 튄다 */
  private strafe(f: Flight, now: number, k: number, x: number, y: number, z: number, pitch: number): void {
    const U = this.st.unit, A = this.air!, cx = Math.cos(f.dir), cy = Math.sin(f.dir), v = f.len / STRAFE.sweep, front = Math.min(1, k) * f.len, on = k > -0.04 && k < 1, foe = f.side === 'enemy', bx = x - cx * 2.1 * Math.cos(pitch), by = y - 2.1 * Math.sin(pitch), bz = z - cy * 2.1; this.seg(bx - cx * (4.5 + Math.sin(now * 90)), by, bz - cy * 4.5, bx, by, bz, 1.5, 0xff9a3c); this.seg(bx - cx * 2.2, by, bz - cy * 2.2, bx, by, bz, 0.8, 0xffffff);
    for (const s of [-1, 1]) {
      const sx = -cy * s, sz = cx * s, gx = x + cx * 1.6 + sx * 1.1, gz = z + cy * 1.6 + sz * 1.1, tx = (f.from.x + cx * front) * U + sx * 1.6, tz = (f.from.y + cy * front) * U + sz * 1.6, ty = (this.st.heightAt(tx, tz) || 0) + 0.3;
      if (on) { for (let i = 0; i < 4; i++) { const q = now * 11 + i / 4 + (s > 0 ? 0.12 : 0) + 0.09 * rnd(i + s + Math.floor(now * 11)), a = q - Math.floor(q), b = Math.min(1, a + 0.17); this.seg(gx + (tx - gx) * a, y - 0.3 + (ty - y) * a, gz + (tz - gz) * a, gx + (tx - gx) * b, y - 0.3 + (ty - y) * b, gz + (tz - gz) * b, 0.4, foe ? 0xff8a5a : 0xffdf8a); } const m = 0.6 + 0.4 * Math.sin(now * 130 + s); for (let i = 0; i < 3; i++) A.fire.put(gx, y - 0.3, gz, 2.6 * m, 0.6, 1, LEAN, 0, i * 1.05, 0xffc860); }
      // 탄착: 스무 px 마다 한 번씩 솟았다가 흩어진다
      const D = 20, last = Math.floor(Math.max(0, front) / D); for (let n = last; n > last - 14 && n >= 0; n--) { const e = (k * f.len - n * D) / v; if (e < 0 || e > 0.42 || k < 0) continue; const px = (f.from.x + cx * n * D) * U + sx * (1.6 + 0.7 * rnd(n + s)), pz = (f.from.y + cy * n * D) * U + sz * (1.6 + 0.7 * rnd(n + s)), py = this.st.heightAt(px, pz) || 0, q = e / 0.42, w = (0.5 + 1.1 * q) * (1 - q * q), up = 3.2 * (1 - (1 - q) ** 2) * (0.7 + 0.6 * rnd(n * 3 + s)); A.dust.put(px, py + 0.4 + up, pz, w, w * 1.7, 1, LEAN, 0, n, n % 2 ? 0xb9aea0 : 0x8b8178); if (e < 0.06) this.seg(px, py, pz, px + (rnd(n) - 0.5) * 2, py + 2 * (0.4 + e / 0.06), pz, 0.7, 0xffe6a0); }
    }
  }
  /** 폭격: 모함의 배에서 폭탄이 앞으로 흘러 떨어지고, 땅에 닿는 때에 터진다 */
  private bombs(f: Flight, now: number, g: number): void {
    const U = this.st.unit, A = this.air!, cx = Math.cos(f.dir), cy = Math.sin(f.dir);
    for (let n = 0; n < CARRIER.n; n++) {
      const b = bombAt(f, n, now), e = now - (f.at + CARRIER.first + n * CARRIER.every); if (b) { const far = b.k * f.len, x = (f.from.x + cx * far) * U, z = (f.from.y + cy * far) * U, H = SHIP_Y - 2, y = g + H * (1 - b.u * b.u) + 0.4; E1.set(0.6 * b.u, -f.dir, -Math.atan2(2 * b.u * H, 14), 'YZX'); Q1.setFromEuler(E1); E1.setFromQuaternion(Q1, 'XYZ'); A.bomb.put(x, y, z, 3.4, 3.4, 3.4, E1.x, E1.y, E1.z); this.seg(x - cx * 0.6, y + 4.6, z - cy * 0.6, x, y + 0.8, z, 0.7, 0xffb060); }
      if (e < 0 || e > 0.6 || f.n <= n) continue; const far = (n + 0.5) / CARRIER.n * f.len, X = (f.from.x + cx * far) * U, Z = (f.from.y + cy * far) * U, R = f.w / 2 * U, y = this.st.heightAt(X, Z) || 0, v = 1 - (1 - e / 0.6) ** 2.6;
      for (let i = 0; i < 16; i++) { const w = i * TAU / 16 + n, d = R * (0.2 + 0.75 * v * (0.8 + 0.3 * rnd(i))), s = R * 0.2 * (0.6 + 0.6 * v) * (1 - (e / 0.6) ** 2); A.dust.put(X + Math.cos(w) * d, y + s * 0.7, Z + Math.sin(w) * d, s, s * 0.8, 1, LEAN, 0, i, i % 2 ? 0xb9aea0 : 0x8b8178); } if (e < 0.3) for (let i = 0; i < 12; i++) { const w = i * 2.4 + n, q = e / 0.3, d = R * 0.75 * q * (0.5 + 0.5 * rnd(i)), h = 1 + 11 * q * rnd(i + 4) * (1 - 0.4 * q); this.seg(X + Math.cos(w) * d * 0.6, y + h * 0.6, Z + Math.sin(w) * d * 0.6, X + Math.cos(w) * d, y + h, Z + Math.sin(w) * d, 0.9 * (1 - q), i % 3 ? 0xffb35a : 0xfff0c8); }
    }
  }
  private fly(kind: Flight['kind']): Fly {
    void this.G; const geo = this.crafts[kind] ??= this.keep(kind === 'plane' ? jet() : ship()), root = new THREE.Group(), body = new THREE.Mesh(geo, this.metal!), mat = this.keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })), shadow = new THREE.Mesh(geo, mat);
    let glow: THREE.Mesh | null = null; if (kind === 'carrier') { this.flame ??= this.keep(jets()); glow = new THREE.Mesh(this.flame, this.keep(light(0xffb85a, 0.9, 2))); root.add(glow); }
    shadow.renderOrder = 2; shadow.frustumCulled = false; root.add(body); this.root.add(root, shadow); return { root, shadow, mat, glow, kind, id: -1 };
  }

  dispose(): void {
    for (const f of this.floors.values()) for (const m of f.mats) m.dispose(); for (const s of this.shells.values()) s.mat.dispose(); for (const w of this.wasps.values()) { w.mat.dispose(); for (const d of w.bodies) d.dispose(); }
    for (const o of this.own) o.dispose(); this.own = []; this.floors.clear(); this.shells.clear(); this.wasps.clear(); this.cracks = []; this.lines = []; this.flies = []; this.threads = []; this.crafts = {}; this.flame = null; this.air = null; this.flock.dispose(); this.geo = null; this.soil = this.dark = this.metal = null; this.root.removeFromParent(); this.root.clear();
  }
}

const AX = new THREE.Vector3(), AY = new THREE.Vector3(), AZ = new THREE.Vector3(), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), EYE = new THREE.Vector3(0, 0.8, 0.6);

/** 굴벌레를 그리는 이 (괴수 떼의 Den 과 같은 꼴): 땅에서 솟고, 기고, 물고, 쓰러진다 */
export class Worms {
  private pen = new Map<number, { w: BurrowWorm; n: Nerve }>(); private scene: THREE.Scene | null = null;
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id === 'odr_worm', tallOf: () => WORM_SIZE.tall * WORM_K,
    place: (u, at, _n, t) => {
      let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const w = burrowWorm(u.side === 'player' ? 0xffb347 : 0xff5a3c, WORM_K); this.scene.add(w.root); this.pen.set(u.uid, e = { w, n: new Nerve(u, at, t) }); }
      e.n.feel(u, at, t, { top: 5, quick: 14, late: false }); this.stand(e, t, e.n.bite(u, t), S(-0.25, 0.45, t - e.n.born), 0);
    },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.n.rest(t); e.n.y = floor - 3 * S(1.2, 2, sec); this.stand(e, t, 0, 1, S(0, 0.5, sec)); },
  };
  private stand(e: { w: BurrowWorm; n: Nerve }, t: number, bite: number, rise: number, fall: number): void { const r = e.w.root, n = e.n; r.visible = true; r.position.set(n.x, n.y, n.z); r.rotation.y = n.yaw + Math.PI / 2; n.walk = n.path / (WORM_STRIDE * WORM_K); e.w.update(t + n.beat, n.go, bite, rise, fall, n); }
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.n.seen !== t) { e.w.root.visible = false; if (t - e.n.seen > 1) { e.w.dispose(); e.w.root.removeFromParent(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) { e.w.dispose(); e.w.root.removeFromParent(); } this.pen.clear(); }
}
