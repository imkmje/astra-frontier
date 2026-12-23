/**
 * 아우레아·보레아·이그나의 그림: 빛의 판과 하늘 천칭, 얼음 창·눈보라·얼어붙은 몸, 불길·기름·용광로·불기둥.
 * 규칙은 elements.ts. 불꽃·연기·눈발·얼음 조각은 종류마다 한 벌(Crowd)로 모아 그려, 여럿이 겹쳐도 그리는 횟수가 늘지 않는다.
 * 첫 전장의 땅이 주황빛이라, 불은 더해지는 빛 대신 덮어 칠하는 노랗고 흰 속과 어두운 연기 테두리로 그린다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, Vec2 } from '../engine/types';
import { BELLOWS, BURN, BLIZZARD, ICEAGE, ICEFALL, LASTSCALE, OIL, SMELTER, STORM, bared, burnOf, chillOf, frozen, rimed, type Elem } from './elements';
import { beam, hoop, light, pond, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { greatScale, type GreatScale } from './hero/aurea';
import { iceSpear } from './hero/borea';
import { smelter } from './hero/igna';
import { cocoonOf } from './links';
import { bodyOf, heroOf, seen, type ArenaState } from './rules';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const GOLD = 0xffdf94, ICE = 0xa9deff, FOE = 0xff8a66, EMBER = 0xffc861;
/** 하늘 천칭의 크기(영웅의 키) · 얼음 창 · 용광로 · 불기둥의 높이 */
const SKY = 14, SPEAR = 6.4, FORGE_K = 9.4, TALL = 34;

/** 꼭짓점마다 색과 짙기를 정한다 (덮어 칠하는 재질용) */
function dye(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => readonly [number, number, number, number]): THREE.BufferGeometry {
  const P = g.attributes.position, c = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) c.set(f(P.getX(i), P.getY(i), P.getZ(i)), i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
const mix = (a: readonly number[], b: readonly number[], k: number): [number, number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
/** 불의 빛깔: 속은 노랗고 희고, 밖은 주황에서 검붉게 풀린다 (q 0 속 → 1 밖) */
const HOT = [1, 0.86, 0.36, 1] as const, MID = [1, 0.3, 0.025, 0.97] as const, RIM = [0.42, 0.035, 0.006, 0.75] as const, END = [0.08, 0.01, 0.004, 0] as const;
const fire = (q: number) => (q < 0.4 ? mix(HOT, MID, S(0.04, 0.38, q)) : q < 0.75 ? mix(MID, RIM, (q - 0.4) / 0.35) : mix(RIM, END, C01((q - 0.75) / 0.25)));
/** 불꽃 한 줄기: 밑이 둥글고 끝이 뾰족하다. 밑이 y=0, 키 1 */
function tongue(): THREE.BufferGeometry { const g = new THREE.PlaneGeometry(1, 1, 8, 9).translate(0, 0.5, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), w = 0.95 * Math.pow(Math.sin(PI * Math.pow(C01(y * 0.98 + 0.02), 0.55)), 0.8) + 0.02; P.setX(i, P.getX(i) * w + 0.07 * Math.sin(y * 5)); } return dye(g, (x, y) => { const w = 0.5 * (0.95 * Math.pow(Math.sin(PI * Math.pow(C01(y * 0.98 + 0.02), 0.55)), 0.8) + 0.02), d = Math.abs(x - 0.07 * Math.sin(y * 5)) / Math.max(0.01, w); return fire(C01(Math.max(d * d, 0) * 0.85 + 0.55 * y * y + 0.35 * C01(1 - y * 7))); }); }
/** 불덩이: 가운데가 가장 뜨겁다 (반지름 1) */
const blob = () => dye(new THREE.RingGeometry(0.001, 1, 18, 5), (x, y) => fire(Math.hypot(x, y)));
const soot = () => dye(new THREE.RingGeometry(0.001, 1, 16, 4), (x, y) => [1, 1, 1, 0.62 * (1 - S(0.15, 1, Math.hypot(x, y)))]);
/** 눈발: x 로 길게 흐르는 줄 */
const streak = () => dye(new THREE.PlaneGeometry(1, 1, 6, 2), (x, y) => [1, 1, 1, (1 - Math.abs(y) * 2) * S(0, 0.5, x + 0.5) * (1 - S(0.42, 0.5, x))]);
/** 얼음 결정: 밑이 y=0, 키 1 */
const crystal = () => { const g = mergeGeometries([new THREE.CylinderGeometry(0.17, 0.13, 0.62, 5).translate(0, 0.31, 0), new THREE.ConeGeometry(0.17, 0.4, 5).translate(0, 0.82, 0)])!.toNonIndexed(); g.computeVertexNormals(); return g; };
/** 가장자리가 들쭉날쭉한 바닥 얼룩 (반지름 1). hard 까지 고르게 칠한다 */
const stain = (seed: number, hard: number, rough: number) => { const g = new THREE.RingGeometry(0.001, 1, 56, 7).rotateX(-PI / 2), P = g.attributes.position, at = (w: number) => 1 - rough * (0.5 + 0.28 * Math.sin(w * 5 + seed) + 0.22 * Math.sin(w * 11 + seed * 2)); dye(g, (x, _y, z) => [1, 1, 1, 1 - S(hard, 1, Math.hypot(x, z))]); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), k = at(Math.atan2(z, x)); P.setX(i, x * k); P.setZ(i, z * k); } return g; };
/** 불기둥 한 겹: 밑이 좁고 위가 넓은 깔때기에 비스듬히 감긴 불띠. 돌리면 휘감아 오른다 (반지름 1, 키 1) */
function funnel(low: number, arms: number, twist: number, hot: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, 1, 1, 36, 18, true).translate(0, 0.5, 0), P = g.attributes.position; dye(g, (x, y, z) => { const w = Math.atan2(z, x), b = 0.5 + 0.5 * Math.sin(w * arms - y * twist), c = fire(C01(hot + 0.75 * (1 - b) + 0.25 * y)); return [c[0], c[1], c[2], c[3] * (0.25 + 0.75 * b) * S(0, 0.04, y) * (1 - S(0.72, 1, y))]; });
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = low + (1 - low) * Math.pow(y, 1.25) + 0.05 * Math.sin(y * 9); P.setX(i, P.getX(i) * r); P.setZ(i, P.getZ(i) * r); } return g;
}
/** 빛의 판: 흰 도자기 판에 금테와 금줄 (반지름 1) */
function salver(): THREE.BufferGeometry {
  const c = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return dye(n, () => [r, gg, b, 1]); }, l = [c(new THREE.CylinderGeometry(0.97, 0.9, 0.07, 48), 0.98, 0.95, 0.88), c(new THREE.TorusGeometry(0.97, 0.035, 6, 48).rotateX(PI / 2), 1, 0.7, 0.24), c(new THREE.TorusGeometry(0.55, 0.018, 5, 40).rotateX(PI / 2).translate(0, 0.045, 0), 1, 0.7, 0.24)];
  for (let i = 0; i < 6; i++) l.push(c(new THREE.BoxGeometry(0.4, 0.03, 0.025).translate(0.76, 0.045, 0).rotateY(i * TAU / 6), 1, 0.7, 0.24)); return mergeGeometries(l)!;
}

/** 같은 모양을 한꺼번에 그리는 무리. 장면마다 begin → put → end */
class Crowd {
  readonly mesh: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private e = new THREE.Euler(); private c = new THREE.Color();
  constructor(readonly geo: THREE.BufferGeometry, readonly mat: THREE.Material, private cap: number, order: number) { this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.setColorAt(0, this.c.set(0xffffff)); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy: number, sz = 1, rx = 0, ry = 0, rz = 0, color = 0xffffff): void { if (this.n >= this.cap || sx <= 0.001 || sy <= 0.001) return; this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(sx, sy, sz)); this.mesh.setMatrixAt(this.n, this.m); this.mesh.setColorAt(this.n++, this.c.set(color)); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; } }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}
interface Mark { root: THREE.Group; mats: THREE.Material[]; live: boolean }
interface Prop { root: THREE.Group; dispose(): void; live: boolean }
/** 화면을 바라보게 뒤로 젖힌 각도 */
const LEAN = -0.55;

export class ElementsFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private marks = new Map<string, Mark>(); private props = new Map<string, Prop & { tick(...k: number[]): void }>();
  private kit: ReturnType<ElementsFx['build']> | null = null;
  private skies = new Map<number, { g: GreatScale; at: number; end: number; load: number; x: number; y: number; dead: number; r: number; side: Side }>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'elements'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? n >> 1 : n, o)); this.root.add(c.mesh); return c; };
    this.st.world.add(this.root);
    return {
      pond: k(pond(1)), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), pole: k(beam(1, 1, 5)), frost: k(stain(2, 0.55, 0.12)), oil: k(stain(5, 0.9, 0.24)), scorch: k(stain(9, 0.2, 0.3)), salver: k(salver()), ball: k(new THREE.SphereGeometry(1, 20, 14)),
      fun: [k(funnel(0.24, 3, 11, 0.5)), k(funnel(0.2, 4, 14, 0.3)), k(funnel(0.16, 2, 9, 0.02))], can: k(new THREE.CylinderGeometry(0.7, 0.8, 1.9, 9)),
      smoke: many(soot(), flat(), 200, 8), fire: many(tongue(), flat(), 420, 10), blob: many(blob(), flat(), 220, 9), snow: many(streak(), flat(), 420, 9),
      ice: many(crystal(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.1, emissive: 0x24303c, emissiveIntensity: 1 }), 300, 5),
    };
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(p: Vec2): number { return this.st.heightAt(p.x * this.st.unit, p.y * this.st.unit); }
  private lay(o: THREE.Object3D, p: Vec2, up: number): void { const U = this.st.unit; o.position.set(p.x * U, this.y(p) + up, p.y * U); }
  /** 넓게 깔리는 그림: 땅의 기울기에 맞춰 눕히고, 땅이 솟은 만큼 띄워 반쪽이 묻히지 않게 한다 (d 는 반지름) */
  private spread(o: THREE.Object3D, p: Vec2, up: number, d: number): void {
    const U = this.st.unit, x = p.x * U, z = p.y * U, H = (a: number, b: number) => this.st.heightAt(x + a, z + b) || 0, k = d * 0.8, y = H(0, 0), w = H(-k, 0), e = H(k, 0), n = H(0, -k), s = H(0, k), tx = C01((e - w) / (2 * k) / 0.6 + 0.5) * 1.2 - 0.6, tz = C01((s - n) / (2 * k) / 0.6 + 0.5) * 1.2 - 0.6;
    for (const c of o.children) { const m = (c as THREE.Mesh).material as THREE.Material; m.polygonOffset = true; m.polygonOffsetUnits = -2500; } // 낮은 돌과 턱에 먹히지 않게 앞으로 당겨 그린다
    o.rotation.set(Math.atan(tz), 0, -Math.atan(tx)); o.position.set(x, up + Math.max(y, Math.min(y + 1.6, Math.max(w + tx * k, e - tx * k, n + tz * k, s - tz * k))), z);
  }
  private mark(id: string, make: (put: (g: THREE.BufferGeometry, m: THREE.Material, y?: number) => THREE.Mesh) => void): Mark {
    const had = this.marks.get(id); if (had) { had.live = true; return had; }
    void this.G; const root = new THREE.Group(), mats: THREE.Material[] = []; make((g, m, y = 0) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.renderOrder = 4 + mats.length; o.frustumCulled = false; mats.push(m); root.add(o); return o; });
    this.root.add(root); const f = { root, mats, live: true }; this.marks.set(id, f); return f;
  }
  private paint(c: number, op = 0): THREE.MeshBasicMaterial { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); }
  /** 편을 알리는 가는 테두리와 옅은 바닥 빛 */
  private spot(id: string, p: Vec2, r: number, side: Side, col: number, edge: number, glow: number): void {
    const f = this.mark(id, (put) => { put(this.G.rim, light(side === 'player' ? col : FOE, 0, 2.2)); put(this.G.pond, light(col, 0, 1.4)); }); this.spread(f.root, p, 0.22, r * this.st.unit); f.root.scale.setScalar(Math.max(0.01, r * this.st.unit)); f.mats[0].opacity = edge; f.mats[1].opacity = glow;
  }
  /** 번쩍이며 퍼지는 고리. e 는 터진 뒤 흐른 시간 */
  private wave(id: string, p: Vec2, r: number, col: number, e: number, len = 0.5, core = 0.9): void {
    if (e < 0 || e > len) return; const f = this.mark(id, (put) => { put(this.G.hoop, light(col, 0, 2.8)); put(this.G.pond, light(col, 0, 2)); }), k = e / len; this.spread(f.root, p, 0.3, r * this.st.unit); f.root.children[0].scale.setScalar(Math.max(0.01, r * this.st.unit * (1 - (1 - k) ** 2.4))); f.root.children[1].scale.setScalar(r * this.st.unit); f.mats[0].opacity = (1 - k) ** 1.2; f.mats[1].opacity = core * Math.exp(-e * 7);
  }
  private prop(id: string, make: () => { root: THREE.Group; dispose(): void; tick(...k: number[]): void }): { root: THREE.Group; tick(...k: number[]): void } {
    let o = this.props.get(id); if (!o) { void this.G; const m = make(); o = { root: m.root, tick: m.tick, dispose: m.dispose, live: true }; this.root.add(o.root); this.props.set(id, o); } o.live = true; return o;
  }

  update(a: ArenaState, real: number): void {
    for (const f of this.marks.values()) f.live = false; for (const o of this.props.values()) o.live = false;
    const K = this.kit, crowd = K ? [K.smoke, K.fire, K.blob, K.snow, K.ice] : null; if (crowd) for (const c of crowd) c.begin();
    this.scales(a, real); this.bodies(a, real); this.heroes(a, real);
    for (const e of a.elems) if (inView(a, e)) this.draw(e, a.b.time, real);
    const Q = this.kit; if (Q) for (const c of [Q.smoke, Q.fire, Q.blob, Q.snow, Q.ice]) c.end();
    for (const [id, f] of this.marks) if (!f.live) { f.root.removeFromParent(); for (const m of f.mats) m.dispose(); this.marks.delete(id); }
    for (const [id, o] of this.props) if (!o.live) { o.dispose(); o.root.removeFromParent(); this.props.delete(id); }
  }

  /* 최후의 저울: 하늘에 펼친 큰 천칭. 때가 되면 담은 빛을 쏟는다 */
  private scales(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit;
    for (const h of a.heroes) {
      const s = h.elem.scale, u = s && bodyOf(a, h); if (!s || !u || this.skies.get(h.id)?.at === s.at) continue; void this.G; const old = this.skies.get(h.id); old?.g.dispose();
      const g = greatScale(SKY); this.root.add(g.root); this.skies.set(h.id, { g, at: s.at, end: s.until, load: 0, x: u.pos.x, y: u.pos.y, dead: 0, r: s.r, side: h.side });
    }
    for (const [id, o] of this.skies) {
      const h = a.heroes[id], u = bodyOf(a, h), s = h.elem.scale, e = now - o.at, out = now - o.end; if (u && out < 0) { o.x = u.pos.x; o.y = u.pos.y; } if (!s && out < -0.05 && !o.dead) o.dead = now;
      if (out > 1.4 || o.dead && now - o.dead > 0.4 || now < o.at) { o.g.dispose(); o.g.root.removeFromParent(); this.skies.delete(id); continue; }
      if (s) o.load += (C01(0.12 + 0.88 * s.sum * LASTSCALE.back / (LASTSCALE.cap + LASTSCALE.up * (h.level - 1))) - o.load) * 0.12;
      const p = { x: o.x, y: o.y }, rise = S(0.25, 0.95, e) * (1 - S(0.8, 1.35, out)) * (o.dead ? 1 - (now - o.dead) / 0.4 : 1), eye = !u || seen(a, 'player', u); this.lay(o.g.root, p, 0); o.g.root.position.z -= 3; o.g.update(real, eye ? rise : 0, o.load, C01((out + 0.12) / 0.95)); if (!eye) continue;
      this.spot(`sky${id}`, p, o.r, o.side, GOLD, 0.8 * rise, 0.12 * rise);
      // 담기는 빛이 땅에서 접시로 떠오른다
      if (out < 0) for (let i = 0; i < 26; i++) { const v = fr(e * 0.5 + rnd(i)), w = i * 2.4, d = o.r * U * (0.2 + 0.7 * rnd(i + 9)) * (1 - 0.75 * v); this.G.snow.put(o.x * U + Math.cos(w) * d, this.y(p) + 1 + 20 * v, o.y * U + Math.sin(w) * d * 0.7, 2.2, 0.3, 1, 0, 0, PI / 2, 0xffd98a); }
    }
  }

  /* 병력마다: 냉기와 화상의 겹, 얼어붙은 몸, 약점 */
  private bodies(a: ArenaState, real: number): void {
    const U = this.st.unit, now = a.b.time;
    for (const u of a.b.units) {
      const i = a.info.get(u.uid); if (!i || u.hp <= 0 || !i.chill && !i.burn && !i.ice && !i.bareUntil || !seen(a, 'player', u)) continue;
      const hero = i.kind === 'hero', k = hero ? 1 : i.kind === 'beast' ? 1.2 : 0.55, r = Math.max(2.2, u.radius * U * 1.9), x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos), G = this.G;
      if (frozen(a, u)) {
        const e = S(0, 0.12, now - i.ice!.at) * (0.35 + 0.65 * S(0, 0.16, i.ice!.until - now)), N = hero ? 11 : 6;
        for (let j = 0; j < N; j++) { const w = j / N * TAU + rnd(j + u.uid), d = r * (0.62 + 0.42 * rnd(j)), s = (3.2 + 4.8 * rnd(j + 3)) * k * e; G.ice.put(x + Math.cos(w) * d, y - 0.2, z + Math.sin(w) * d, s * 0.62, s, s * 0.62, 0.38 * Math.sin(w), w, -0.38 * Math.cos(w), j % 3 ? 0xa4d4ff : 0x5aa8f0); }
        const f = this.mark(`ice${u.uid}`, (put) => { put(G.frost, this.paint(0x9acbf5)); const b = put(G.ball, new THREE.MeshBasicMaterial({ color: 0x86c6ff, transparent: true, opacity: 0, depthWrite: false, fog: false })); b.renderOrder = 7; }); this.lay(f.root, u.pos, 0.2); f.root.children[0].scale.setScalar(r * 1.9 * e); f.root.children[1].position.y = 5.2 * k; f.root.children[1].scale.set(r * 0.95, 6.6 * k * e + 0.01, r * 0.95); f.mats[0].opacity = 0.85 * e; f.mats[1].opacity = 0.3 * e;
      } else for (let j = 0, n = chillOf(a, u); j < n; j++) { const w = real * 0.9 + j * TAU / Math.max(3, n), s = 3 * k; G.ice.put(x + Math.cos(w) * r * 1.15, y + 0.5 + 0.25 * Math.sin(real * 3 + j), z + Math.sin(w) * r * 1.15, s * 0.75, s, s * 0.75, 0, w, 0.25, 0x8cc8ff); }
      const n = burnOf(a, u); if (n) {
        const full = n >= BURN.max, h = (full ? 4.6 : 2.4 + 0.3 * n) * k;
        for (let j = 0; j < n; j++) { const w = j * TAU / Math.max(3, n) + 0.5, f = 0.82 + 0.18 * Math.sin(real * 13 + j * 2.1), px = x + Math.cos(w) * r * 0.95, pz = z + Math.sin(w) * r * 0.95; G.smoke.put(px, y + h * 0.5, pz - 0.15, h * 0.42, h * 0.62, 1, LEAN, 0, 0, 0x1a0d08); G.fire.put(px, y, pz, h * 0.62, h * f, 1, LEAN * 0.6, 0, 0.12 * Math.sin(real * 9 + j)); }
        if (full) this.spot(`hot${u.uid}`, u.pos, (r + 1.6) / U, 'player', EMBER, 0.65 + 0.3 * Math.sin(real * 10), 0.5);
      }
      if (hero && bared(a, u)) { const f = this.mark(`bare${u.uid}`, (put) => { put(G.hoop, this.goldM()); put(G.hoop, this.goldM()); }), b = C01((i.bareUntil! - now) / 0.4); this.lay(f.root, u.pos, 0.26); f.root.children[0].scale.setScalar(r + 1.4); f.root.children[1].scale.setScalar((r + 2.6) * (1 - 0.18 * fr(real * 1.4))); f.mats[0].opacity = 0.95 * b; f.mats[1].opacity = 0.6 * b * (1 - fr(real * 1.4)); }
    }
  }
  private goldM(): THREE.MeshBasicMaterial { return light(0xffd27a, 0, 2.6); }

  /* 영웅에게 딸린 것: 천칭의 보호막, 무게 옮기기의 빛줄기, 서리 갑주, 뿜는 불길 */
  private heroes(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit;
    for (const h of a.heroes) {
      const u = bodyOf(a, h), i = u && a.info.get(u.uid); if (!u || !i || !seen(a, 'player', u)) continue; const c = cocoonOf(a, u), x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos), r = Math.max(3.6, u.radius * U * 2.3);
      if (c?.gilt) {
        const k = S(0, 0.25, now - c.at) * C01((c.until - now) / 0.3), f = this.mark(`gilt${h.id}`, (put) => { put(this.G.ball, new THREE.MeshBasicMaterial({ color: 0xffeec2, transparent: true, opacity: 0, depthWrite: false, fog: false })).renderOrder = 7; put(this.G.rim, this.goldM(), 0); });
        this.lay(f.root, u.pos, 0.25); f.root.children[0].position.y = 5.6; f.root.children[0].scale.set(r * k + 0.01, 7 * k + 0.01, r * k + 0.01); f.root.children[1].scale.setScalar(r * 1.15); f.mats[0].opacity = (0.1 + 0.1 * c.hp / c.max + (u.hitFlash > 0 ? 0.25 : 0)) * k; f.mats[1].opacity = 0.9 * k;
        for (let j = 0; j < 7; j++) { const w = real * 1.1 + j * TAU / 7, s = 2.6 * k; this.G.ice.put(x + Math.cos(w) * r * 1.12, y + 3.6 + 1.6 * Math.sin(j * 2.2), z + Math.sin(w) * r * 1.12, s * 1.2, s, s * 0.4, 0, -w + PI / 2, 0, 0xffd98a); }
      }
      if (rimed(a, u)) {
        const k = S(0, 0.55, now - i.rime!.at) * C01((i.rime!.until - now) / 0.4), f = this.mark(`rime${h.id}`, (put) => { put(this.G.frost, this.paint(0x90c4f2)); put(this.G.rim, light(ICE, 0, 2.4)); }); this.lay(f.root, u.pos, 0.2); f.root.scale.setScalar(r * 1.25 * k + 0.01); f.mats[0].opacity = 0.6 * k; f.mats[1].opacity = 0.9 * k;
        for (let j = 0; j < 10; j++) { const w = j * TAU / 10 - real * 0.7, hi = j % 2 ? 7.2 : 3.6, s = (j % 2 ? 2.7 : 3.4) * k; this.G.ice.put(x + Math.cos(w) * r * 0.92, y + hi - s / 2 + 0.3 * Math.sin(real * 2 + j), z + Math.sin(w) * r * 0.92, s * 0.95, s, s * 0.5, 0.2 * Math.sin(w), -w + PI / 2, 0, 0x96ccff); }
      }
      const e = u.cast ? now - u.cast.at : 9;
      if (u.cast?.id === 'au_shift' && e < 1.1) for (const o of a.heroes) {
        const v = o.side === h.side ? bodyOf(a, o) : null; if (!v || Math.hypot(v.pos.x - u.pos.x, v.pos.y - u.pos.y) > h.def.skills[1].range + 40) continue;
        const k = S(0.12, 0.4, e) * (1 - S(0.7, 1.1, e)), f = this.mark(`even${o.id}`, (put) => { put(this.G.pole, light(GOLD, 0, 2.4)).scale.set(2.6, 17, 2.6); put(this.G.hoop, this.goldM()); }); this.lay(f.root, v.pos, 0.25); f.mats[0].opacity = 0.38 * k; f.root.children[1].scale.setScalar(6.5 - 2.5 * S(0.2, 0.7, e)); f.mats[1].opacity = k;
        // 저울대처럼 이은 빛알이 오간다
        if (v !== u) for (let j = 0; j < 9; j++) { const q = fr(j / 9 + e * 1.3 * (v.hp / v.stats.maxHp > u.hp / u.stats.maxHp ? -1 : 1)), X = x + (v.pos.x * U - x) * q, Z = z + (v.pos.y * U - z) * q; this.G.snow.put(X, y + 6 + 3 * Math.sin(q * PI), Z, 2.6 * k, 0.8 * k, 1, 0, -Math.atan2(v.pos.y - u.pos.y, v.pos.x - u.pos.x), 0, 0xffdc8c); }
      }
      const b = h.elem.breath; if (b || u.cast?.id === 'ign_breath' && e < BELLOWS.sec + 0.25) this.breath(u.pos, u.facing, e, real, h.def.skills[0].range, h.def.skills[0].size * PI / 180, !!b);
    }
  }
  private breath(p: Vec2, dir: number, e: number, real: number, len: number, half: number, on: boolean): void {
    const G = this.G, U = this.st.unit, N = this.lite ? 34 : 64, L = len * U, y = this.y(p);
    for (let i = 0; i < N; i++) {
      const sp = 1.9 + 0.7 * rnd(i), v = fr(e * sp + rnd(i + 20)), born = e - v / sp; if (born < 0.06 || born > BELLOWS.sec || !on && born > e - 0.02 && e < BELLOWS.sec) continue;
      const w = dir + (rnd(i + 40) * 2 - 1) * half * 0.92, d = 2.5 + (L - 3.5) * Math.pow(v, 0.8), s = (1.1 + 3.9 * v) * (1 - 0.85 * S(0.72, 1, v)), X = p.x * U + Math.cos(w) * d, Z = p.y * U + Math.sin(w) * d, Y = y + 4.6 - 2.2 * v + 0.5 * Math.sin(i + real * 9);
      if (i % 3 === 0) G.smoke.put(X, Y + 0.8, Z - 0.4, s * 1.35, s * 1.35, 1, LEAN, 0, 0, 0x20130d); G.blob.put(X, Y, Z, s, s * 0.9, 1, LEAN, 0, i + real * 3, v < 0.55 ? 0xffffff : 0xffd0a0); if (i % 4 === 0) G.fire.put(X, Y - s * 0.4, Z + 0.2, s * 0.9, s * 2.1, 1, LEAN, 0, -Math.cos(w) * 0.9);
    }
  }

  /* 땅에 남거나 떨어지는 것 */
  private draw(e: Elem, now: number, real: number): void {
    const G = this.G, U = this.st.unit, R = e.r * U, x = e.pos.x * U, z = e.pos.y * U, y = this.y(e.pos), id = `e${e.id}`, t = now - e.at, wait = C01((now - e.born) / Math.max(0.01, e.at - e.born)), mine = e.side === 'player';
    switch (e.kind) {
      case 'plate': {
        this.spot(`${id}s`, e.pos, e.r, e.side, GOLD, t < 0 ? 0.95 : 0.8 * C01(1 - t / 0.7), t < 0 ? 0.3 : 0.18 * C01(1 - t / 0.5));
        const f = this.mark(id, (put) => { put(G.salver, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0, roughness: 0.3, metalness: 0.15, emissive: 0xffc56a, emissiveIntensity: 0.35 })); put(G.pole, light(GOLD, 0, 1.8)); }), fall = t < 0 ? wait * wait : 1; this.lay(f.root, e.pos, 0.5 + 24 * (1 - fall)); f.root.children[0].scale.set(R, 8, R); f.root.children[0].rotation.y = 0.8 * (1 - fall); f.mats[0].opacity = t < 0 ? 0.92 * S(0, 0.3, wait) : 0.92 * C01(1 - t / 0.55); f.root.children[1].scale.set(R * 0.8, 18, R * 0.8); f.mats[1].opacity = t < 0 ? 0.25 * wait : 0.22 * C01(1 - t / 0.35);
        this.wave(`${id}w`, e.pos, e.r * 1.25, 0xffe2a0, t, 0.5, 0.15); if (t >= 0) for (let i = 0; i < 16; i++) { const w = i * 2.4, k = 1 - (1 - C01(t / 0.6)) ** 2, s = 3 * (1 - k); G.ice.put(x + Math.cos(w) * R * (0.5 + 0.6 * k), y + 0.4 + 5 * Math.sin(k * PI) * rnd(i), z + Math.sin(w) * R * (0.5 + 0.6 * k), s, s, s * 0.35, i + t * 6, i, t * 7, i % 2 ? 0xfff3da : 0xffc860); }
        return;
      }
      case 'light': {
        const f = this.mark(id, (put) => { put(G.pole, light(0xffd27a, 0, 2.6)); put(G.pole, light(0xfffbe8, 0, 3)); }), k = C01(1 - t / 0.75), on = S(0, 0.06, t); this.lay(f.root, e.pos, 0.2); f.root.children[0].scale.set(R * (0.5 + 0.35 * k), 44, R * (0.5 + 0.35 * k)); f.root.children[1].scale.set(R * 0.38 * k + 0.05, 44, R * 0.38 * k + 0.05); f.mats[0].opacity = 0.95 * k * on; f.mats[1].opacity = k * on; this.wave(`${id}w`, e.pos, e.r * 1.8, 0xffe6ae, t, 0.55);
        for (let i = 0; i < 12; i++) { const v = C01(t / 0.7 - rnd(i) * 0.25), w = i * 2.4; if (v > 0) G.snow.put(x + Math.cos(w) * R * (0.3 + v), y + 1 + 14 * v * rnd(i + 5), z + Math.sin(w) * R * (0.3 + v), 2.6 * (1 - v), 0.55, 1, 0, 0, PI / 2, 0xfff0c0); }
        return;
      }
      case 'verdict': this.wave(`${id}w`, e.pos, e.r, 0xffe2a0, t, 0.9); this.wave(`${id}v`, e.pos, e.r * 0.8, 0xfff6dc, t - 0.12, 0.7); return;
      case 'spear': {
        this.spot(`${id}s`, e.pos, e.r, e.side, ICE, t < 0 ? 0.95 : 0.8 * C01(1 - t), t < 0 ? 0.4 * wait : 0.6 * C01(1 - t));
        const k = R / 9, o = this.prop(id, () => { const p = iceSpear(mine ? 0x9adfff : 0xb9d2ff, SPEAR * k); return { root: p.root, dispose: p.dispose, tick: p.update }; }); this.lay(o.root, e.pos, 0.1); o.tick(real, t < 0 ? wait : 1, C01(t / ICEFALL.late * 0.5));
        if (t >= 0) { for (let i = 0; i < 15; i++) { const w = i * 2.4, d = R * (0.3 + 0.62 * Math.sqrt((i + 0.5) / 15)), s = (3.6 + 4.4 * rnd(i + e.id)) * S(0, 0.09, t) * C01((1 - t) / 0.35); G.ice.put(x + Math.cos(w) * d, y - 0.2, z + Math.sin(w) * d, s * 0.7, s, s * 0.7, 0.5 * Math.sin(w), w, -0.5 * Math.cos(w), i % 3 ? 0xa4d4ff : 0x5aa8f0); }
          const f = this.mark(`${id}f`, (put) => { put(G.frost, this.paint(0x9acbf5)); }); this.spread(f.root, e.pos, 0.18, R); f.root.scale.setScalar(R * S(0, 0.16, t)); f.mats[0].opacity = 0.75 * C01((1 - t) / 0.4); } this.wave(`${id}w`, e.pos, e.r * 1.15, 0xc9ecff, t, 0.45); return;
      }
      case 'blizzard': case 'iceage': this.snow(e, now, real, x, y, z, R, id); return;
      case 'oil': this.oil(e, now, real, x, y, z, R, id); return;
      case 'smelter': {
        const o = this.prop(id, () => { const p = smelter(mine ? 0xffa23a : 0xff5a2a, FORGE_K); return { root: p.root, dispose: p.dispose, tick: p.update }; }), end = e.lit ? now - e.lit : 0, k = S(0, 0.4, t) * (e.lit ? C01(1 - end / 0.5) : 1);
        this.lay(o.root, e.pos, 0.1); o.tick(real, C01(0.3 + 0.7 * t / SMELTER.sec), S(-0.05, 0.75, t), e.lit ? C01(end / 0.8) : 0);
        if (t < 0) return; this.spot(`${id}s`, e.pos, e.r, e.side, EMBER, 0.85 * k, 0.35 * k); const beat = fr(t / SMELTER.every); if (!e.lit) this.wave(`${id}b`, e.pos, e.r, EMBER, beat * SMELTER.every, 0.7);
        for (let i = 0; i < 14; i++) { const w = i / 14 * TAU + real * 0.25, s = (3.4 + 1.2 * Math.sin(real * 8 + i * 3)) * k; G.fire.put(x + Math.cos(w) * R * 0.96, y, z + Math.sin(w) * R * 0.96, s * 0.7, s * 1.25, 1, LEAN * 0.6); }
        if (e.lit) this.boom(x, y, z, R * 1.15, end, e.id, 0.9); return;
      }
      case 'storm': this.storm(e, now, real, x, y, z, R, id, wait); return;
      case 'trail': {
        const k = S(0, 0.2, t) * C01((e.until - now) / 0.7), f = this.mark(id, (put) => { put(G.scorch, this.paint(0x1a0a04)); put(G.pond, light(0xffa030, 0, 2)); }); this.spread(f.root, e.pos, 0.16, R); f.root.scale.setScalar(R * 1.1); f.mats[0].opacity = 0.75 * k; f.mats[1].opacity = 0.7 * k;
        for (let i = 0; i < 7; i++) { const w = i * 2.4 + e.id, d = R * 0.85 * Math.sqrt((i + 0.4) / 7), s = (3 + 2.2 * rnd(i + e.id)) * k * (0.85 + 0.2 * Math.sin(real * 11 + i * 2)), X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d; if (i % 2) G.smoke.put(X, y + s * 0.9, Z - 0.2, s * 0.6, s * 0.7, 1, LEAN, 0, 0, 0x1a0e09); G.fire.put(X, y, Z, s * 0.66, s, 1, LEAN * 0.6, 0, 0.1 * Math.sin(real * 7 + i)); }
        return;
      }
      case 'burst': this.boom(x, y, z, R, t, e.id, 0.55); this.wave(`${id}w`, e.pos, e.r * 1.1, 0xffe08a, t, 0.4); return;
    }
  }
  /** 불이 터진다: 흰 속, 밖으로 튀는 불꽃, 어두운 연기 */
  private boom(x: number, y: number, z: number, R: number, t: number, seed: number, len: number): void {
    if (t < 0 || t > len) return; const G = this.G, k = t / len, out = 1 - (1 - k) ** 2.4;
    for (let i = 0; i < 16; i++) { const w = i * 2.4 + seed, d = R * out * (0.35 + 0.6 * rnd(i + seed)), s = R * 0.36 * (1 - k * k) * (0.7 + 0.5 * rnd(i)), X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d, Y = y + 2 + 6 * out * rnd(i + 7); G.smoke.put(X, Y + 1.6, Z - 0.3, s * 1.5, s * 1.4, 1, LEAN, 0, 0, 0x1c110c); G.blob.put(X, Y, Z, s, s, 1, LEAN, 0, i); if (i % 2) G.fire.put(X, y, Z, s * 0.8, s * 2.2, 1, LEAN, 0, -Math.cos(w) * 0.7); }
    G.blob.put(x, y + 3, z + 0.4, R * 0.7 * (1 - k), R * 0.7 * (1 - k), 1, LEAN);
  }
  /* 눈보라와 빙하기: 바닥에 서리가 번지고 눈발이 휘돈다. 끝나는 순간 얼음이 솟는다 */
  private snow(e: Elem, now: number, real: number, x: number, y: number, z: number, R: number, id: string): void {
    const G = this.G, big = e.kind === 'iceage', Z = big ? ICEAGE : BLIZZARD, t = now - e.at, end = e.lit ? now - e.lit : 0, k = S(-0.25, 0.35, t) * (e.lit ? C01(1 - end / 0.8) : 1), left = e.lit ? 0 : e.until - now, hot = S(0.9, 0, left) * (e.lit ? 0 : 1);
    const creep = big ? 0.45 + 0.55 * S(0, 2.4, t) : 0.7 + 0.3 * S(0, 0.6, t), f = this.mark(id, (put) => { put(G.frost, this.paint(big ? 0x7fb9f0 : 0x94c8f5)); put(G.frost, this.paint(0xc4e4ff)); put(G.rim, light(e.side === 'player' ? 0xa0dcff : FOE, 0, 2.6)); for (let i = 0; i < 4; i++) put(G.frost, this.paint(0xb4daff)); });
    this.spread(f.root, e.pos, 0.18, R); f.root.children[0].scale.setScalar(R * 1.04 * creep); f.root.children[1].scale.setScalar(R * 0.6 * creep); f.root.children[2].scale.setScalar(R); f.root.children[2].position.y = 0.1; f.mats[0].opacity = (big ? 0.82 : 0.72) * k; f.mats[1].opacity = 0.4 * k; f.mats[2].opacity = Math.min(1, 0.8 + 0.4 * hot * Math.sin(real * 22)) * k;
    for (let i = 0; i < 4; i++) { const o = f.root.children[3 + i], w = real * (0.9 + 0.2 * i) * (i % 2 ? 1 : 0.8) + i * 1.7; o.position.set(Math.cos(w) * R * 0.3, 2 + i * 2, Math.sin(w) * R * 0.3); o.rotation.y = real * 1.2 + i; o.scale.setScalar(R * (0.62 + 0.08 * i)); f.mats[3 + i].opacity = 0.17 * k; }
    const N = big ? 190 : 100, H = big ? 17 : 11; for (let i = 0; i < N; i++) { const q = Math.sqrt(rnd(i + 3)), w = i * 2.4 + real * (4.6 - 2.4 * q), d = R * (0.1 + 0.88 * q), hi = 0.8 + H * fr(rnd(i + 60) + real * 0.13 * (rnd(i) - 0.3)), s = (3 + 4.2 * rnd(i + 90)) * k; G.snow.put(x + Math.cos(w) * d, y + hi, z + Math.sin(w) * d, s, 0.34 + 0.4 * rnd(i + 5), 1, LEAN * Math.abs(Math.sin(w)), -(w + PI / 2), 0, i % 3 ? 0xdff1ff : 0x86c4ff); }
    if (big || e.lit) { const M = big ? 34 : 18; for (let i = 0; i < M; i++) { const w = i * 2.4, d = R * (big ? 0.35 + 0.6 * Math.sqrt((i + 0.5) / M) : Math.sqrt((i + 0.5) / M) * 0.92), up = big ? S(0.05, 0.3, creep - d / R * 0.9 + 0.12) : 0, pop = e.lit ? 1 + 0.9 * S(0, 0.1, end) : 1, s = (2.6 + 3.6 * rnd(i + 2)) * (e.lit ? Math.max(up, S(0, 0.1, end)) * pop : up) * (e.lit ? C01((0.8 - end) / 0.35) : 1); G.ice.put(x + Math.cos(w) * d, y - 0.2, z + Math.sin(w) * d, s * 0.75, s, s * 0.75, 0.3 * Math.sin(w), w, -0.3 * Math.cos(w), i % 3 ? 0xa4d4ff : 0x5aa8f0); } }
    if (e.lit) this.wave(`${id}w`, e.pos, e.r, 0xd9f2ff, end, 0.6); void Z;
  }
  /* 기름: 통이 날아가 터지고, 번들거리는 검은 웅덩이가 남는다. 불이 붙으면 활활 타 없어진다 */
  private oil(e: Elem, now: number, real: number, x: number, y: number, z: number, R: number, id: string): void {
    const G = this.G, U = this.st.unit, t = now - e.at, mine = e.side === 'player';
    if (t < 0) {
      const q = C01((now - e.born - 0.36) / (OIL.late - 0.36)); this.spot(`${id}s`, e.pos, e.r, e.side, EMBER, 0.6, 0.08); if (q <= 0) return;
      const f = this.mark(`${id}c`, (put) => { put(G.can, new THREE.MeshStandardMaterial({ color: 0x3a3230, metalness: 0.6, roughness: 0.4, emissive: 0x6a2a08, emissiveIntensity: 0.5 })); }), X = e.from.x * U + (x - e.from.x * U) * q, Z = e.from.y * U + (z - e.from.y * U) * q; f.root.position.set(X, y + 5 * (1 - q) + 9 * Math.sin(q * PI) + 1, Z); f.root.rotation.set(real * 13, 0, real * 9); f.mats[0].opacity = 1; return;
    }
    const burn = e.lit ? now - e.lit : -1, k = S(0, 0.25, t) * (e.lit ? C01(1 - burn / OIL.flare) : C01((e.until - now) / 0.5));
    const f = this.mark(id, (put) => { const m = new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, emissive: 0x120a14, emissiveIntensity: 1 }); put(G.oil, m); put(G.pond, light(0x7a5cff, 0, 0.8), 0.04); put(G.pond, light(0xffc070, 0, 0.8), 0.06); put(G.rim, light(mine ? EMBER : FOE, 0, 2.2), 0.1); });
    this.spread(f.root, e.pos, 0.2, R); f.root.children[0].scale.setScalar(R * 1.12 * S(0, 0.3, t)); f.root.children[1].scale.setScalar(R * (0.72 + 0.05 * Math.sin(real * 1.2))); f.root.children[1].rotation.y = real * 0.25; f.root.children[1].position.x = R * 0.1; f.root.children[2].scale.setScalar(R * (0.36 + 0.05 * Math.sin(real * 1.7))); f.root.children[2].position.set(-R * 0.25, 0.06, -R * 0.2); f.root.children[3].scale.setScalar(R);
    f.mats[0].opacity = 0.96 * k; f.mats[1].opacity = 0.32 * k; f.mats[2].opacity = 0.3 * k; f.mats[3].opacity = 0.8 * k; if (t < 0.4) for (let i = 0; i < 10; i++) { const w = i * 2.4, v = t / 0.4; G.smoke.put(x + Math.cos(w) * R * v, y + 1 + 5 * Math.sin(v * PI) * rnd(i), z + Math.sin(w) * R * v, 1.3 * (1 - v), 1.3 * (1 - v), 1, LEAN, 0, 0, 0x120c0a); }
    if (!e.lit) return; const N = 40, up = S(0, 0.12, burn) * (1 - S(0.45, 1, burn / OIL.flare));
    for (let i = 0; i < N; i++) { const w = i * 2.4, d = R * 0.95 * Math.sqrt((i + 0.5) / N), s = (5.5 + 5 * rnd(i)) * up * (0.85 + 0.2 * Math.sin(real * 15 + i * 2)), X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d; if (i % 3 === 0) G.smoke.put(X, y + s * 1.1, Z - 0.3, s * 0.7, s * 0.7, 1, LEAN, 0, 0, 0x160c08); G.fire.put(X, y, Z, s * 0.62, s, 1, LEAN * 0.6, 0, 0.14 * Math.sin(real * 8 + i)); }
    this.boom(x, y, z, R * 0.8, burn, e.id, 0.6); this.wave(`${id}w`, e.pos, e.r * 1.1, 0xffd277, burn, 0.5);
  }
  /* 불기둥: 땅이 끓어오르다가 불 회오리가 솟는다 */
  private storm(e: Elem, now: number, real: number, x: number, y: number, z: number, R: number, id: string, wait: number): void {
    const G = this.G, t = now - e.at, mine = e.side === 'player'; this.spot(`${id}s`, e.pos, e.r, e.side, EMBER, 0.95 * C01((e.until - now) / 0.4), 0.45);
    if (t < 0) { for (let i = 0; i < 24; i++) { const v = fr(real * 0.9 + rnd(i)), w = i * 2.4 + real * 3, d = R * (1 - v) * 0.95, s = (1.4 + 3 * wait) * (0.4 + v); G.fire.put(x + Math.cos(w) * d, y, z + Math.sin(w) * d, s * 0.6, s, 1, LEAN * 0.6); if (i % 3 === 0) G.smoke.put(x + Math.cos(w) * d, y + s, z + Math.sin(w) * d, s * 0.6, s * 0.6, 1, LEAN, 0, 0, 0x1a0e08); } return; }
    const k = S(0, 0.3, t) * C01((e.until - now) / 0.45), H = TALL * k * (1 + 0.04 * Math.sin(real * 6)), f = this.mark(id, (put) => { put(G.scorch, this.paint(0x150804)); const dark = this.paint(0x3a1a10); put(G.fun[0], dark); put(G.fun[0], this.paint(mine ? 0xffffff : 0xffc8b8)); put(G.fun[1], this.paint(0xffffff)); put(G.fun[2], this.paint(0xfffbe0)); put(G.pole, light(0xffd070, 0, 1.8)); });
    this.lay(f.root, e.pos, 0.2); const o = f.root.children, set = (i: number, r: number, h: number, sp: number, op: number) => { o[i].scale.set(r, Math.max(0.01, h), r); o[i].rotation.y = -real * sp; o[i].position.set(Math.sin(real * 2.1 + i) * R * 0.05, 0, Math.cos(real * 1.7 + i) * R * 0.05); f.mats[i].opacity = op * k; };
    o[0].scale.setScalar(R * 1.15); f.mats[0].opacity = 0.8 * k; set(1, R * 1.24, H * 1.06, 5, 0.95); set(2, R * 1.02, H, 7, 0.95); set(3, R * 0.74, H * 0.95, 9.5, 1); set(4, R * 0.42, H * 0.82, 12, 1); o[5].scale.set(R * 0.12, H * 0.8, R * 0.12); f.mats[5].opacity = 0.5 * k;
    const N = 60; for (let i = 0; i < N; i++) { const v = fr(real * (0.55 + 0.25 * rnd(i)) + rnd(i + 11)), rr = R * (0.24 + 0.84 * Math.pow(v, 1.25)), w = i * 2.4 - real * 7 - v * 5, s = (3.4 + 3 * rnd(i + 3)) * k * Math.sin(PI * C01(v * 0.9 + 0.08)), X = x + Math.cos(w) * rr, Z = z + Math.sin(w) * rr, Y = y + H * v * 0.95; if (i % 2) G.smoke.put(X * 1 + Math.cos(w) * 1.4, Y + 1.4, Z - 0.5, s * 1.2, s * 1.2, 1, LEAN, 0, 0, 0x140a07); if (i % 3 === 0) G.blob.put(X, Y, Z, s * 0.6, s * 0.6, 1, LEAN, 0, i); else G.fire.put(X, Y, Z, s * 0.7, s * 1.6, 1, LEAN * 0.6, 0, 0.9 * Math.sin(w), i % 2 ? 0xffb488 : 0xff8a5c); }
    for (let i = 0; i < 24; i++) { const w = i / 24 * TAU + real * 1.8, s = (i % 2 ? 0.7 : 1.1) * (3.8 + 1.4 * Math.sin(real * 12 + i * 3)) * k; G.fire.put(x + Math.cos(w) * R * 0.92, y, z + Math.sin(w) * R * 0.92, s * 0.62, s, 1, LEAN * 0.6, 0, 0.3 * Math.sin(w)); }
    if (t < STORM.every * 2.4) { this.boom(x, y, z, R * 1.1, t, e.id, 0.6); this.wave(`${id}w`, e.pos, e.r * 1.6, 0xffdf90, t, 0.6); }
  }

  dispose(): void {
    for (const f of this.marks.values()) for (const m of f.mats) m.dispose(); for (const o of this.props.values()) o.dispose(); for (const o of this.skies.values()) o.g.dispose();
    for (const o of this.own) o.dispose(); this.own = []; this.marks.clear(); this.props.clear(); this.skies.clear(); this.kit = null; this.root.removeFromParent(); this.root.clear();
  }
}
/** 화면에 띄울 상태 글 (없으면 빈 글). 내 아우레아에게는 두 접시의 무게를 보여 준다 */
export function elementsWord(a: ArenaState, u: Parameters<typeof heroOf>[1]): string {
  const h = heroOf(a, u); if (!h) return ''; const n = burnOf(a, u), c = chillOf(a, u), E = h.elem;
  return frozen(a, u) ? '얼어붙음' : E.scale ? '저울' : n >= BURN.max ? `화상 ${n}` : bared(a, u) ? '약점' : c ? `냉기 ${c}` : n ? `화상 ${n}` : rimed(a, u) ? '서리 갑주' : h.me && h.def.key === 'aurea' ? `접시 ${Math.round(E.panL * 100)} · ${Math.round(E.panR * 100)}` : '';
}
