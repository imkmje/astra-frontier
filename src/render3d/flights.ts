/** 5.151 날아가는 물건과 맞은 자리 (무엇이 날아갈지는 data/flight 에서 정한다) */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FX } from '../mockup/fx';
import type { Flight, FlightBody, FlightBurst } from '../data/flight';
import { CELL } from './puffs';

type Seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: THREE.Color, ka: number, kb: number, w: number) => void;
/** 물건 하나가 한꺼번에 떠 있을 수 있는 수 */
export const MAX_BODIES = 48;
/** 뻗은 팔 하나의 고리 수 · 고리마다 점 수 · 거두는 데 걸리는 초 · 한꺼번에 뻗을 수 있는 수 */
const JOINTS = 18, SIDES = 10, FOLD = 0.32, MAX_LIMBS = 8;
interface Limb { a: THREE.Vector3; b: THREE.Vector3; l: Flight; id: number; seen: boolean; hit: number; /** 단숨에 뻗는 것: 뻗기 시작한 시각 */ born?: number }

/** 앞이 +x */
const cyl = (r0: number, r1: number, len: number, n: number, x = 0) => new THREE.CylinderGeometry(r1, r0, len, n).rotateZ(-Math.PI / 2).translate(x, 0, 0);
const join = (...g: THREE.BufferGeometry[]) => { const m = mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; }))!; m.computeVertexNormals(); return m; };
/** 돌: 공을 우묵하게 깎는다. 같은 자리의 꼭짓점은 같은 만큼 움직여 틈이 벌어지지 않는다 */
function lump(r: number, detail: number, rough: number): THREE.BufferGeometry {
  const g = join(new THREE.IcosahedronGeometry(r, detail)), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 7.1 / r + y * 3.7 / r) * Math.cos(z * 5.3 / r - y * 2.1 / r) * rough; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}
/** 덩이: 매끈한 방울. 앞은 둥글고 뒤는 가늘게 늘어진다 */
function drop(r: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 14, 10).rotateZ(Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), back = Math.max(0, -x / r), k = 1 - 0.45 * back * back; p.setXYZ(i, x < 0 ? x * 1.5 : x, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
export const BODY_GEO: Record<FlightBody, () => THREE.BufferGeometry> = {
  arrow: () => join(cyl(0.07, 0.07, 2.4, 5), cyl(0.2, 0, 0.55, 4, 1.4), new THREE.BoxGeometry(0.55, 0.5, 0.05).translate(-1.05, 0, 0), new THREE.BoxGeometry(0.55, 0.05, 0.5).translate(-1.05, 0, 0)),
  spear: () => join(cyl(0.1, 0.12, 3.4, 6), cyl(0.3, 0, 1.1, 5, 2.1)),
  spike: () => join(cyl(0.3, 0, 1.9, 6, 0.5), cyl(0.08, 0.3, 0.6, 6, -0.75)),
  rock: () => lump(0.62, 1, 0.16),
  ice: () => join(new THREE.OctahedronGeometry(0.7).scale(1.35, 0.8, 0.9), new THREE.OctahedronGeometry(0.45).rotateX(0.7).translate(-0.4, 0.3, 0.2), new THREE.OctahedronGeometry(0.4).rotateZ(0.9).translate(0.1, -0.35, -0.25)),
  card: () => new THREE.BoxGeometry(1.15, 0.08, 0.8),
  rivet: () => join(cyl(0.14, 0.14, 0.8, 7), cyl(0.28, 0.28, 0.2, 7, -0.4)),
  log: () => join(cyl(0.48, 0.44, 2.6, 9), cyl(0.12, 0.08, 0.6, 5).rotateZ(1.2).translate(0.4, 0.5, 0)),
  cone: () => join(...[0, 1, 2, 3].map((i) => cyl(0.58 - i * 0.09, 0.2, 0.5, 7, -0.5 + i * 0.36))),
  plate: () => join(new THREE.CylinderGeometry(0.85, 0.7, 0.16, 6).scale(1.15, 1, 0.85), new THREE.CylinderGeometry(0.4, 0.55, 0.14, 6).translate(0, 0.14, 0)),
  crate: () => join(new THREE.BoxGeometry(1, 0.8, 0.8), new THREE.BoxGeometry(1.06, 0.16, 0.86), new THREE.BoxGeometry(0.18, 0.86, 0.86)),
  bottle: () => join(cyl(0.3, 0.3, 0.8, 8), cyl(0.28, 0.1, 0.3, 8, 0.55), cyl(0.1, 0.1, 0.35, 6, 0.85)),
  blob: () => drop(0.6),
  hook: () => join(cyl(0.2, 0.2, 0.5, 8, -0.75), new THREE.TorusGeometry(0.62, 0.17, 7, 14, 4.3).rotateZ(-2.6).translate(0.05, 0, 0), cyl(0.17, 0, 0.55, 7).rotateZ(2.3).translate(-0.42, 0.5, 0)),
};
/** 물건의 바탕색. 없으면 병력의 탄 색을 쓴다 */
const PAINT: Partial<Record<FlightBody, number>> = { arrow: 0xb7a78c, rock: 0x8d8478, log: 0x7a5a3e, cone: 0x7b5c43, crate: 0x9a7650, bottle: 0x5c7d55, rivet: 0xc9ccd2, card: 0xf1e8d2 };
/** 한 바퀴를 도는 빠르기. 없으면 날아가는 쪽을 곧게 겨눈다 */
const TUMBLE: Partial<Record<FlightBody, number>> = { rock: 9, ice: 7, log: 6, cone: 10, crate: 6, bottle: 12, plate: 4 };
/** 옆으로 팽이처럼 도는 것 */
const FLAT: Partial<Record<FlightBody, number>> = { card: 26, plate: 18 };

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class Flights {
  readonly group = new THREE.Group();
  private pools = new Map<FlightBody | 'orb', THREE.InstancedMesh>(); private arms: THREE.Mesh[] = [];
  private limbs = new Map<number, Limb>(); private now = 0;
  private dir = new THREE.Vector3(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion();
  private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color(); private side = new THREE.Vector3(); private v = new THREE.Vector3();
  constructor(private fx: FX) {}

  begin(t = 0): void { this.now = t; for (const l of this.limbs.values()) l.seen = false; for (const m of this.pools.values()) m.count = 0; }
  end(): void { this.drawLimbs(); for (const m of this.pools.values()) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } }
  count(b: FlightBody): number { return this.pools.get(b)?.count ?? 0; }

  /** 처음 던질 때 만든다: 던지는 병력이 없는 전투에서는 아무것도 만들지 않는다 */
  private pool(b: FlightBody | 'orb'): THREE.InstancedMesh {
    let m = this.pools.get(b);
    if (!m) {
      const wet = b === 'blob', ice = b === 'ice';
      m = new THREE.InstancedMesh(b === 'orb' ? new THREE.IcosahedronGeometry(0.5, 2) : BODY_GEO[b](), b === 'orb' ? new THREE.MeshBasicMaterial({ fog: false }) : new THREE.MeshStandardMaterial({ roughness: wet ? 0.18 : ice ? 0.25 : 0.7, metalness: b === 'rivet' || b === 'card' ? 0.5 : 0.05, flatShading: !wet, emissive: 0xffffff, emissiveIntensity: wet || ice ? 0.1 : 0.05 }), MAX_BODIES);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.name = `flight:${b}`;
      this.pools.set(b, m); this.group.add(m);
    }
    return m;
  }

  /** 날아가는 한 장면. (vx, vy, vz)는 나아가는 쪽, t 는 전투 시각, id 는 도는 모습이 저마다 다르게 하는 값 */
  fly(l: Flight, x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, t: number, id: number, seg: Seg, from?: { x: number; y: number; z: number }): void {
    if (l.way) { if (from) this.reach(l, from, x, y, z, vx, vz, id); return; }
    const big = l.big ?? 1; this.dir.set(vx, vy, vz).normalize();
    const { x: dx, y: dy, z: dz } = this.dir, add = this.fx.glow, r = () => Math.random() - 0.5;
    if (!l.body) {
      if (l.burst === 'sound') { // 앞으로 볼록한 물결 세 겹
        this.side.set(-dz, 0, dx).normalize();
        for (let k = 0; k < 3; k++) {
          const R = (1.5 - k * 0.35) * big, back = k * 0.9 * big; let px = 0, py = 0, pz = 0;
          for (let i = 0; i <= 6; i++) {
            const a = (i / 6 - 0.5) * 2.2, f = Math.cos(a) * R * 0.6 - back, w = Math.sin(a) * R, nx = x + dx * f + this.side.x * w, ny = y + dy * f, nz = z + dz * f + this.side.z * w;
            if (i) seg(px, py, pz, nx, ny, nz, color, 1.7 - k * 0.5, 1.7 - k * 0.5, 0.2 - k * 0.04);
            px = nx; py = ny; pz = nz;
          }
        }
      } else { // 빛 덩이: 밝은 속과 옅은 겉빛, 흩어지는 가루
        const orb = this.pool('orb'); if (orb.count >= MAX_BODIES) return;
        const j = orb.count++; orb.setMatrixAt(j, this.m.compose(this.p.set(x, y, z), this.q.identity(), this.s.setScalar(big))); orb.setColorAt(j, this.c.copy(color).lerp(WHITE, 0.55).multiplyScalar(1.5));
        add.add({ x, y, z, life: 0.08, s0: 2.8 * big, s1: 2.2 * big, r: color.r, g: color.g, b: color.b, a: 0.5 });
        for (let k = 1; k <= 3; k++) add.add({ x: x - dx * k * 0.7 * big, y: y - dy * k * 0.7 * big, z: z - dz * k * 0.7 * big, life: 0.07, s0: (1.7 - k * 0.35) * big, s1: (1.3 - k * 0.35) * big, r: color.r, g: color.g, b: color.b, a: 0.45 - k * 0.1 });
        if (Math.random() < 0.6) add.add({ x: x + r() * big, y: y + r() * big, z: z + r() * big, vy: 0.8, drag: 1, life: 0.35, s0: 0.45, s1: 0.1, r: color.r, g: color.g, b: color.b, a: 0.9 });
      }
      return;
    }
    const mesh = this.pool(l.body); if (mesh.count >= MAX_BODIES) return;
    this.q.setFromUnitVectors(X, this.dir);
    const tum = TUMBLE[l.body], flat = FLAT[l.body];
    if (flat) this.q.multiply(this.q2.setFromAxisAngle(Y, t * flat + id));
    else if (tum) this.q.multiply(this.q2.setFromAxisAngle(Z, -(t * tum + id * 1.7)));
    else if (l.body === 'blob') this.q.multiply(this.q2.setFromAxisAngle(X, t * 5 + id));
    if (l.body === 'blob') { const w = Math.sin(t * 24 + id) * 0.1; this.s.set(1.35 + w, 0.88 - w * 0.5, 0.88 - w * 0.5).multiplyScalar(big); } else this.s.setScalar(big);
    const i = mesh.count++;
    mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s));
    const paint = l.paint ?? PAINT[l.body]; if (paint === undefined) this.c.copy(color); else this.c.set(paint);
    if (l.burst === 'ink') this.c.multiplyScalar(0.35); else if (l.burst === 'web' || l.burst === 'water') this.c.lerp(WHITE, 0.4);
    mesh.setColorAt(i, this.c);
    // 꼬리: 물건은 바람 자국만 옅게, 덩이는 방울이 떨어진다
    const T = 1.6 * big, thrown = l.body !== 'blob';
    if (thrown) seg(x - dx * T * 2, y - dy * T * 2, z - dz * T * 2, x - dx * 0.6 * big, y - dy * 0.6 * big, z - dz * 0.6 * big, color, 0, 0.55, 0.16 * big);
    if (l.burst === 'fire') { add.add({ x: x + dx * (l.body === 'arrow' ? 1.3 : 0.6), y: y + dy, z: z + dz * (l.body === 'arrow' ? 1.3 : 0.6), vx: r(), vy: 1.2, vz: r(), life: 0.14, cell: CELL.tongue, heat: 0.4, rot: r(), s0: 1.5 * big, s1: 0.5, r: 1, g: 0.42, b: 0.1, a: 0.9 }); }
    else if (l.burst === 'frost' && Math.random() < 0.5) this.fx.smoke.add({ x, y, z, vy: -0.4, drag: 1, life: 0.4, s0: 0.5 * big, s1: 1.4 * big, r: 0.85, g: 0.93, b: 1, a: 0.3 });
    else if (!thrown && Math.random() < 0.55) {
      const dust = l.burst === 'spore', dark = l.burst === 'ink' ? 0.35 : 1;
      this.fx.smoke.add({ x: x - dx * 0.6, y: y - dy * 0.6, z: z - dz * 0.6, vx: r() * 1.5, vy: dust ? 0.4 : -2.5, vz: r() * 1.5, drag: dust ? 2 : 0.4, life: dust ? 0.5 : 0.3, s0: (dust ? 0.6 : 0.42) * big, s1: (dust ? 1.3 : 0.2) * big, r: color.r * dark, g: color.g * dark, b: color.b * dark, a: dust ? 0.5 : 0.85 });
    }
  }

  /** 5.153 날아가지 않고 닿는 공격 */
  private reach(l: Flight, from: { x: number; y: number; z: number }, x: number, y: number, z: number, vx: number, vz: number, id: number): void {
    const big = l.big ?? 1;
    if (l.way === 'ground') { // 갈라지며 달려가는 땅: 흙이 줄지어 솟는다. y 는 땅 높이로 넘어온다
      const n = Math.hypot(vx, vz) || 1, px = -vz / n, pz = vx / n;
      for (let i = 0; i < 2; i++) {
        const w = (Math.random() - 0.5) * 2.4 * big;
        this.fx.smoke.add({ x: x + px * w, y: y + 0.4, z: z + pz * w, vx: px * w * 1.5, vy: 5 + Math.random() * 4, vz: pz * w * 1.5, drag: 2.6, life: 0.7, s0: 0.9 * big, s1: 2.4 * big, r: 0.46, g: 0.4, b: 0.34, a: 0.5 });
        this.fx.smoke.add({ x: x + px * w, y: y + 0.4, z: z + pz * w, vx: px * w * 2, vy: 9 + Math.random() * 5, vz: pz * w * 2, drag: 0.4, life: 0.55, s0: 0.5 * big, s1: 0.4 * big, r: 0.3, g: 0.26, b: 0.23, a: 1 });
      }
      return;
    }
    let m = this.limbs.get(id);
    if (!m) this.limbs.set(id, m = { a: new THREE.Vector3(from.x, from.y, from.z), b: new THREE.Vector3(), l, id, seen: true, hit: -1 });
    m.seen = true; m.b.set(x, y, z);
  }

  /** 5.155 쏘자마자 닿는 공격(광선 자리)을 제 모습으로: 채찍과 갈고리는 단숨에 뻗고, 물줄기는 방울을 흩뿌린다 */
  strike(l: Flight, from: { x: number; y: number; z: number }, x: number, y: number, z: number, id: number, floor: number, color: THREE.Color, splash: number): void {
    if (l.way === 'limb') this.limbs.set(id, { a: new THREE.Vector3(from.x, from.y, from.z), b: new THREE.Vector3(x, y, z), l, id, seen: true, hit: this.now + 0.12, born: this.now });
    else if (l.way === 'jet') {
      const dx = x - from.x, dy = y - from.y, dz = z - from.z, n = Math.min(30, 8 + Math.round(Math.hypot(dx, dz) * 0.8)), r = () => Math.random() - 0.5;
      for (let i = 0; i < n; i++) { const u = (i + Math.random()) / n;
        this.fx.smoke.add({ x: from.x + dx * u + r() * 0.5, y: from.y + dy * u + r() * 0.5, z: from.z + dz * u + r() * 0.5, vx: dx * 0.5 + r() * 2, vy: r() * 2, vz: dz * 0.5 + r() * 2, drag: 2.2, life: 0.28 + Math.random() * 0.25, s0: 0.7, s1: 1.7, r: 0.78, g: 0.92, b: 1, a: 0.42 }); }
    }
    this.burst(l.burst, this.p.set(x, y, z).clone(), floor, color, splash);
  }

  /** 팔 하나의 살: 고리를 이어 붙인 관. 모양은 프레임마다 drawLimbs 가 고친다 */
  private arm(i: number): THREE.Mesh {
    let m = this.arms[i];
    if (!m) {
      const g = new THREE.BufferGeometry(), n = (JOINTS + 1) * SIDES, idx: number[] = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      for (let a = 0; a < JOINTS; a++) for (let b = 0; b < SIDES; b++) { const p = a * SIDES + b, q = a * SIDES + ((b + 1) % SIDES); idx.push(p, q, p + SIDES, q, q + SIDES, p + SIDES); }
      g.setIndex(idx);
      m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })); m.frustumCulled = false; m.castShadow = true; m.name = 'flight:limb';
      this.arms[i] = m; this.group.add(m);
    }
    return m;
  }

  /** 뻗은 팔: 뿌리가 굵고 끝이 가늘며 활처럼 휜다. 치고 나면 제자리로 거둔다 */
  private drawLimbs(): void {
    let n = 0;
    for (const [id, m] of this.limbs) {
      if (!m.seen && m.hit < 0) m.hit = this.now;
      const back = m.hit < 0 ? 0 : Math.max(0, (this.now - m.hit) / FOLD);
      if (back >= 1 || (m.born !== undefined && this.now < m.born)) { this.limbs.delete(id); continue; }
      if (n >= MAX_LIMBS) continue;
      const mesh = this.arm(n++), P = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, N = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
      const chain = m.l.body === 'hook', big = m.l.big ?? 1, out = (1 - back * back) * (m.born === undefined ? 1 : Math.min(1, 0.15 + (this.now - m.born) / 0.1)), d = m.a.distanceTo(m.b) * out, H = chain ? 0.4 + d * 0.03 : 1.2 + d * 0.16, sway = chain ? 0 : Math.sin(m.id * 2.4) * d * 0.07;
      this.dir.subVectors(m.b, m.a); this.side.set(-this.dir.z, 0, this.dir.x).normalize();
      for (let i = 0; i <= JOINTS; i++) {
        const u = i / JOINTS, h = 4 * u * (1 - u), dh = 4 - 8 * u, r = chain ? (i % 2 ? 0.2 : 0.12) : i === JOINTS ? 0.02 : (1.05 - 0.85 * u) * big;
        this.p.copy(m.a).addScaledVector(this.dir, u * out).addScaledVector(this.side, h * sway).setY(m.a.y + this.dir.y * u * out + h * H);
        this.s.copy(this.dir).multiplyScalar(out).addScaledVector(this.side, dh * sway); this.s.y += dh * H; this.q.setFromUnitVectors(X, this.s.normalize());
        for (let k = 0; k < SIDES; k++) {
          const a = (k / SIDES) * 6.2832; this.v.set(0, Math.cos(a), Math.sin(a)).applyQuaternion(this.q);
          P.setXYZ(i * SIDES + k, this.p.x + this.v.x * r, this.p.y + this.v.y * r, this.p.z + this.v.z * r); N.setXYZ(i * SIDES + k, this.v.x, this.v.y, this.v.z);
        }
      }
      if (m.l.body) { const tip = this.pool(m.l.body); if (tip.count < MAX_BODIES) { const j = tip.count++; tip.setMatrixAt(j, this.m.compose(this.p, this.q, this.s.setScalar(big))); tip.setColorAt(j, this.c.set(m.l.paint ?? 0x9a9da3)); } }
      P.needsUpdate = N.needsUpdate = true; (mesh.material as THREE.MeshStandardMaterial).color.set(m.l.paint ?? 0x6a5a55);
    }
    this.arms.forEach((m, i) => { m.visible = i < n; });
  }

  /** 던지거나 뱉는 순간: 총구 불빛 대신 제 색의 옅은 김. 손으로 던지는 것은 아무것도 내지 않는다 */
  leave(l: Flight, at: THREE.Vector3, dir: THREE.Vector3, color: THREE.Color): void {
    const big = l.big ?? 1, { r, g, b } = color;
    if (l.way) return;
    if (l.burst === 'light') { this.fx.glow.add({ x: at.x, y: at.y, z: at.z, life: 0.14, s0: 1.4 * big, s1: 3 * big, r, g, b, a: 0.7 }); return; }
    if (l.body !== 'blob' && l.burst !== 'frost') return;
    const k = l.burst === 'ink' ? 0.35 : 1;
    for (let i = 0; i < 4; i++) { const v = 4 + i * 2.5; this.fx.smoke.add({ x: at.x, y: at.y, z: at.z, vx: dir.x * v + Math.random() - 0.5, vy: Math.random() * 0.8, vz: dir.z * v + Math.random() - 0.5, drag: 4, life: 0.35, s0: 0.5 * big, s1: 1.7 * big, r: r * k, g: g * k, b: b * k, a: 0.4 }); }
  }

  /** 맞은 자리. k 는 넓이(1 = 반경 60), 0 이면 한 대상만 맞은 것 */
  burst(b: FlightBurst, at: THREE.Vector3, floor: number, color: THREE.Color, k: number): void {
    const { x, y, z } = at, wide = k > 0, s = wide ? Math.max(0.4, Math.min(1.4, k)) : 0.32, { r, g, b: bl } = color, glow = this.fx.glow, smoke = this.fx.smoke;
    const ring = (n: number, f: (a: number, u: number) => void) => { for (let i = 0; i < n; i++) f(((i + Math.random()) / n) * 6.283, 0.4 + Math.random() * 0.6); };
    /** 뭉치지 않는 옅은 가루구름 */
    const cloud = (n: number, cr: number, cg: number, cb: number, a: number, up: number, life: number, speed = 9) => ring(Math.ceil(n * s), (q, u) => smoke.add({ x, y: Math.max(floor + 0.3, y - 0.4), z, vx: Math.cos(q) * speed * u * s, vy: up * Math.random(), vz: Math.sin(q) * speed * u * s, drag: 2.8, life: life * (0.7 + Math.random() * 0.6), s0: 1.3 * s, s1: 4.4 * s, r: cr, g: cg, b: cb, a }));
    /** 튀었다가 떨어지는 조각·방울 */
    const spray = (n: number, cr: number, cg: number, cb: number, size: number, bright: boolean) => ring(Math.ceil(n * (wide ? s : 0.45)), (q, u) => { const v = (wide ? 11 : 6) * u * Math.sqrt(s); (bright ? glow : smoke).add({ cell: CELL.soft, x, y, z, vx: Math.cos(q) * v, vy: 3 + Math.random() * 6 * Math.sqrt(s), vz: Math.sin(q) * v, drag: 1.2, rise: -14, life: 0.4 + Math.random() * 0.25, s0: size, s1: size * 0.35, r: cr, g: cg, b: cb, a: 0.95 }); });
    const flash = (size: number, a: number) => glow.add({ x, y, z, life: 0.14, s0: size * s, s1: size * 1.5 * s, r, g, b: bl, a });
    switch (b) {
      case 'stone': cloud(9, 0.52, 0.46, 0.38, 0.5, 3, 0.9); spray(9, 0.4, 0.36, 0.31, 0.5, false); break;
      case 'chip': flash(3, 0.5); spray(6, r, g, bl, 0.4, true); if (wide) cloud(5, 0.5, 0.45, 0.4, 0.35, 2, 0.7); break;
      case 'frost': flash(4, 0.45); cloud(9, 0.84, 0.92, 1, 0.45, 2.5, 1); spray(10, 0.75, 0.92, 1, 0.45, true); break;
      case 'acid': flash(3.4, 0.4); spray(14, r * 0.85, g * 0.85, bl * 0.85, 0.7, false); cloud(6, r * 0.7, g * 0.7, bl * 0.7, 0.32, 2, 1.1, 6); break;
      case 'ink': spray(14, r * 0.25, g * 0.25, bl * 0.25, 0.85, false); cloud(9, r * 0.25, g * 0.25, bl * 0.28, 0.6, 1.4, 1.3, 8); break;
      case 'spore': cloud(11, r, g, bl, 0.42, 3.4, 1.4, 7); spray(9, r, g, bl, 0.35, true); break;
      case 'web': spray(8, 0.92, 0.9, 0.84, 0.45, false); cloud(4, 0.92, 0.9, 0.85, 0.3, 1, 0.8, 5); break;
      case 'water': spray(16, 0.75, 0.93, 1, 0.55, true); cloud(7, 0.8, 0.92, 0.98, 0.38, 4, 0.7); break;
      case 'light': flash(5, 0.75); spray(9, r, g, bl, 0.5, true); break;
      case 'sound': flash(3.4, 0.4); break;
      case 'fire': glow.add({ x, y, z, life: 0.2, cell: CELL.tongue, heat: 0.4, s0: 1.6, s1: 2.6, r: 1, g: 0.42, b: 0.1, a: 0.9 }); spray(5, 1, 0.55, 0.2, 0.4, true); break;
    }
  }
}
const WHITE = new THREE.Color(1, 1, 1);
