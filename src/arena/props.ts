/** 스킬이 잠깐 세우는 물건들: 땅에서 솟는 촉수, 하늘에서 떨어지는 강하 포드, 궤도에서 내리꽂히는 광선, 땅속을 지나가는 흙더미, 시간을 재는 놋쇠 고리 (그림만. 규칙은 moves.ts) */
import * as THREE from 'three';
import type { Battle3D } from '../render3d/battle3d';
import { M, ring, soft, spike, turn } from './hero/bits';
import { newLive, paint, type Live } from './hero/paint';
import { share } from './hero/lean';
import type { Prop } from './rules';

const S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const shade = (g: THREE.BufferGeometry): THREE.BufferGeometry => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };

const RINGS = 26, SIDES = 10, DOTS = 9;
/** 촉수: 가운데 줄을 매 순간 새로 굽히고 그 둘레로 살을 두른다 */
class Tentacle {
  readonly root = new THREE.Group(); private pos: THREE.BufferAttribute; private geo = new THREE.BufferGeometry(); private dots: THREE.InstancedMesh;
  private c = Array.from({ length: RINGS }, () => new THREE.Vector3()); private m = new THREE.Matrix4(); private n = new THREE.Vector3(); private b = new THREE.Vector3(); private t = new THREE.Vector3();
  constructor(skin: THREE.Material, glow: THREE.Material, dirt: THREE.Material) {
    const N = RINGS * (SIDES + 1), idx: number[] = [], col = new Float32Array(N * 3); this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j <= SIDES; j++) { col.fill(0.35 + 0.65 * i / RINGS, (i * (SIDES + 1) + j) * 3, (i * (SIDES + 1) + j) * 3 + 3); if (i && j < SIDES) { const a = (i - 1) * (SIDES + 1) + j, d = a + SIDES + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); } }
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.geo.setIndex(idx); this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mesh = new THREE.Mesh(this.geo, skin); mesh.castShadow = true; mesh.frustumCulled = false; this.dots = new THREE.InstancedMesh(shade(new THREE.SphereGeometry(1, 8, 6)), glow, DOTS * 2); this.dots.frustumCulled = false;
    const mound = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = 1.5 + (i % 3) * 0.3, o = new THREE.Mesh(shade(new THREE.DodecahedronGeometry(0.55 + (i % 4) * 0.16)), dirt); o.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r); o.rotation.set(i, i * 2, 0); mound.add(o); }
    this.root.add(mesh, this.dots, mound);
  }
  set(p: Prop, t: number): void {
    const up = S(0, 0.32, t - p.at) * S(0, 0.45, p.until - t), H = 11 * p.size * up, a0 = p.seed * 6.28, slam = Math.sin((t - p.at) * 3.2 + p.seed * 9), w = 0.95 * p.size; this.root.visible = up > 0.01;
    // 밑동은 곧고 위로 갈수록 크게 휘어 감긴다
    let x = 0, y = -0.6, z = 0; const step = H * 1.25 / RINGS;
    for (let i = 0; i < RINGS; i++) { const u = i / (RINGS - 1), bend = u * u * (2.1 + 1.1 * slam), yaw = a0 + u * 1.3 * Math.sin(t * 1.7 + p.seed * 5) + u * u * 1.4; this.c[i].set(x, y, z); x += Math.sin(bend) * Math.cos(yaw) * step; z += Math.sin(bend) * Math.sin(yaw) * step; y += Math.cos(bend) * step; }
    let q = 0; for (let i = 0; i < RINGS; i++) {
      this.t.copy(this.c[Math.min(RINGS - 1, i + 1)]).sub(this.c[Math.max(0, i - 1)]).normalize(); this.n.set(Math.sin(a0), 0, -Math.cos(a0)).addScaledVector(this.t, -this.t.dot(this.n)).normalize(); this.b.crossVectors(this.t, this.n);
      const u = i / (RINGS - 1), r = w * (1 - u) ** 0.75 * (1 + 0.07 * Math.sin(u * 60)) * (0.4 + 0.6 * up) + 0.03;
      for (let j = 0; j <= SIDES; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; this.pos.setXYZ(q++, this.c[i].x + this.n.x * c + this.b.x * s, this.c[i].y + this.n.y * c + this.b.y * s, this.c[i].z + this.n.z * c + this.b.z * s); }
      const d = i / 2 - 2; if (i % 2 === 0 && d >= 0 && d < DOTS) for (const s of [0, 1]) { const e = (s ? 0.6 : -0.6) + Math.PI / 2, k = r * 0.2 + 0.03; this.m.makeScale(k, k, k).setPosition(this.c[i].x + (this.n.x * Math.cos(e) + this.b.x * Math.sin(e)) * r, this.c[i].y + (this.n.y * Math.cos(e) + this.b.y * Math.sin(e)) * r, this.c[i].z + (this.n.z * Math.cos(e) + this.b.z * Math.sin(e)) * r); this.dots.setMatrixAt(d * 2 + s, this.m); }
    }
    this.pos.needsUpdate = true; this.dots.instanceMatrix.needsUpdate = true; this.geo.computeVertexNormals(); this.root.children[2].scale.setScalar(Math.max(0.01, up) * p.size);
  }
}

const FALL = 0.55;
export class Props {
  readonly root = new THREE.Group(); private live: Live = newLive(); private free: Record<Prop['kind'], THREE.Object3D[]> = { tentacle: [], pod: [], laser: [], mound: [], clock: [] }; private on = new Map<Prop, THREE.Object3D>(); private arms = new Map<THREE.Object3D, Tentacle>(); private landed = new Set<Prop>();
  private mats = {
    fang: paint({ color: 0x5a1016, kind: 'steel', metal: 0.3, rough: 0.2, freq: 5, bump: 0.8, coat: 0.8 }, this.live), skin: paint({ color: 0x2f5574, kind: 'stone', rough: 0.24, freq: 1.6, bump: 0.5, coat: 0.7, crack: { freq: 1.1, w: 0.06, color: 0x35b4ff, glow: 1.2, spread: 0.6, dark: 0.8 } }, this.live), spot: paint({ color: 0x6fd2ff, kind: 'glow', glow: 2.4, pulse: 0.3 }, this.live), dirt: paint({ color: 0x4b4034, kind: 'stone', rough: 0.95, freq: 2, bump: 1 }, this.live),
    soil: paint({ color: 0x5a4536, kind: 'stone', rough: 0.96, freq: 1.4, bump: 1.4 }, this.live), brass: paint({ color: 0xc39a55, kind: 'steel', metal: 1, rough: 0.3, freq: 5, bump: 0.6 }, this.live), tide: paint({ color: 0x5fe0d0, kind: 'glow', glow: 1.9, opacity: 0.85, pulse: 0.25 }, this.live), field: new THREE.MeshBasicMaterial({ color: 0x1f8f86, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }),
    hull: paint({ color: 0x7b8186, kind: 'steel', metal: 0.6, rough: 0.42, freq: 5, bump: 1.4 }, this.live), dark: paint({ color: 0x2b3036, kind: 'steel', metal: 0.6, rough: 0.5, freq: 6 }, this.live), band: paint({ color: 0xc46a2a, kind: 'steel', metal: 0.2, rough: 0.6, freq: 6 }, this.live), cyan: paint({ color: 0x4fd1e8, kind: 'glow', glow: 2.6 }, this.live), fire: paint({ color: 0xffa14a, kind: 'glow', glow: 2, opacity: 0.6, pulse: 0.4 }, this.live),
  };
  constructor(private b3: Battle3D) { for (const m of Object.values(this.mats)) share(m); b3.stand(this.root, 0, 0); this.root.position.set(0, 0, 0); }

  private make(kind: Prop['kind']): THREE.Object3D {
    const K = this.mats;
    if (kind === 'tentacle') { const t = new Tentacle(K.skin, K.spot, K.dirt); this.arms.set(t.root, t); return t.root; }
    const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4 = new THREE.Matrix4()) => { const o = new THREE.Mesh(shade(geo), m); o.applyMatrix4(at); o.castShadow = m !== K.fire; g.add(o); return o; };
    if (kind === 'laser') { for (const [r, c, o] of [[1, 0xbfefff, 0.62], [1.7, 0x3aa8e0, 0.26], [2.6, 0x1c6fb0, 0.1]] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 90, 20, 1, true).translate(0, 45, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.userData.o = o; g.add(m); } return g; }
    if (kind === 'mound') { // 갈라진 땅: 흙덩이가 둥글게 솟고 등줄기가 그 사이로 비친다
      for (let i = 0; i < 15; i++) { const a = i * 2.399, r = 0.35 + 1.15 * Math.sqrt(i / 15), h = 0.75 - r * 0.32, o = add(new THREE.DodecahedronGeometry(0.5 + (i % 4) * 0.12, 0), i % 3 ? K.soil : K.dirt); o.position.set(Math.cos(a) * r, h * 0.55, Math.sin(a) * r * 0.85); o.rotation.set(i, i * 2.1, i * 0.7); o.scale.y = 0.62; }
      for (let i = 0; i < 4; i++) add(spike([[-0.9 + i * 0.5, 0.4, 0], [-1 + i * 0.5, 1.05, 0], [-1.35 + i * 0.5, 1.5 - Math.abs(i - 1.4) * 0.16, 0]], 0.15, 0.4, 7), K.fang); return g;
    }
    if (kind === 'clock') { // 반지름 1: 눈금 열둘의 바깥 고리, 거꾸로 도는 안쪽 고리와 두 바늘
      const lay = (o: THREE.Object3D, name: string) => { o.userData.spin = name; return o; }, flat = new THREE.Matrix4().makeRotationX(Math.PI / 2), out = lay(new THREE.Group(), 'out'), inn = lay(new THREE.Group(), 'in'), big = lay(new THREE.Group(), 'big'), sml = lay(new THREE.Group(), 'small');
      const put = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4) => { const o = new THREE.Mesh(shade(geo), m); o.applyMatrix4(at); to.add(o); };
      put(out, ring(0.97, 0.014, 72), K.brass, flat); put(out, ring(0.9, 0.006, 72), K.tide, flat); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; put(out, soft(i % 3 ? 0.012 : 0.022, 0.014, i % 3 ? 0.06 : 0.11, 0.004), i % 3 ? K.brass : K.tide, new THREE.Matrix4().makeRotationY(a).multiply(M([0, 0, 0.83]))); }
      put(inn, ring(0.52, 0.01, 56), K.brass, flat); for (let i = 0; i < 24; i++) put(inn, soft(0.012, 0.012, 0.05, 0.003), K.brass, new THREE.Matrix4().makeRotationY(i * Math.PI / 12).multiply(M([0, 0, 0.56])));
      put(big, soft(0.022, 0.014, 0.8, 0.005), K.tide, M([0, 0, 0.38])); put(sml, soft(0.03, 0.014, 0.48, 0.005), K.brass, M([0, 0, 0.22])); put(g, turn([[0, 0], [0.05, 0], [0.04, 0.03], [0, 0.035]], 14), K.brass, new THREE.Matrix4());
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.95, 48).rotateX(-Math.PI / 2), K.field); pad.position.y = -0.01; g.add(out, inn, big, sml, pad); return g;
    }
    // 강하 포드: 뭉툭한 물방울 몸, 네 다리, 창과 역추진 불꽃
    add(turn([[0, 0.3], [1.1, 0.5], [1.75, 1.3], [1.9, 2.6], [1.7, 4.6], [1.15, 6.1], [0.5, 6.8], [0, 6.9]], 20, 0.35), K.hull); add(turn([[1.93, 2.5], [1.96, 2.6], [1.94, 3], [1.9, 3.1]], 20), K.band); add(turn([[1.86, 3.5], [1.9, 3.55], [1.86, 3.7]], 20), K.cyan); add(turn([[0.4, 6.6], [0.7, 6.9], [0.65, 7.3], [0.3, 7.4]], 12), K.dark);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, r = new THREE.Matrix4().makeRotationY(a); add(soft(0.4, 3.4, 0.9, 0.1), K.dark, r.clone().multiply(M([2.05, 1.9, 0], [0, 0, -0.16]))); add(soft(1.3, 0.3, 1.1, 0.1), K.hull, r.clone().multiply(M([2.55, 0.2, 0]))); add(soft(0.14, 1.5, 0.75, 0.06), i % 2 ? K.cyan : K.dark, new THREE.Matrix4().makeRotationY(a + Math.PI / 4).multiply(M([1.72, 4.4, 0], [0, 0, 0.14]))); }
    const fire = add(turn([[0, -7], [0.5, -4], [1.05, -1], [0.8, 0.4], [0, 0.5]], 14), K.fire); g.userData.fire = fire; return g;
  }

  update(list: Prop[], t: number, real: number): void {
    this.live.uTime.value = real;
    for (const [p, o] of this.on) if (!list.includes(p)) { o.visible = false; this.free[p.kind].push(o); this.on.delete(p); this.landed.delete(p); }
    for (const p of list) {
      if (t < p.at) continue;
      let o = this.on.get(p); const x = p.pos.x * this.b3.unit, z = p.pos.y * this.b3.unit;
      if (!o) { o = this.free[p.kind].pop() ?? this.make(p.kind); this.on.set(p, o); if (!o.parent) this.root.add(o); o.visible = true; this.b3.stand(o, p.pos.x, p.pos.y); this.root.add(o); o.userData.y = o.position.y; o.userData.t = undefined; if (p.kind === 'tentacle') for (let i = 0; i < 4; i++) this.b3.puff('smoke', x, o.position.y + 0.5, z, 0.5); }
      const y0 = o.userData.y as number, e = t - p.at;
      if (p.uid !== undefined) { const k = 1 - Math.exp(-Math.max(0, real - (o.userData.t ?? real)) * 16); o.userData.t = real; o.position.x += (x - o.position.x) * k; o.position.z += (z - o.position.z) * k; }
      if (p.kind === 'tentacle') this.arms.get(o)!.set(p, t);
      else if (p.kind === 'mound') { const up = S(0, 0.25, e) * S(0, 0.4, p.until - t), wob = Math.sin(t * 13) * 0.05; o.scale.set(p.size * 1.5 * (0.6 + 0.4 * up), Math.max(0.01, p.size * 1.5 * up * (1 + wob)), p.size * 1.5 * (0.6 + 0.4 * up)); o.rotation.y = p.seed * 6 + Math.sin(t * 5) * 0.08; if (Math.random() < 0.25) this.b3.puff('smoke', o.position.x, y0 + 0.4, o.position.z, 0.25); }
      else if (p.kind === 'clock') {
        const up = S(0, 0.3, e) * S(0, 0.35, p.until - t), r = p.size * this.b3.unit * (0.55 + 0.45 * up) * Math.max(0.02, up), low = p.size < 60; o.scale.set(r, low ? r : r * 0.5, r); o.position.y = y0 + (low ? 0.35 : 0.22);
        for (const c of o.children) { const s = c.userData.spin; if (s) c.rotation.y = s === 'out' ? t * 0.35 : s === 'in' ? -t * 0.9 : s === 'big' ? -t * 5 : -t * 0.8; }
      }
      else if (p.kind === 'pod') {
        const k = Math.min(1, e / FALL), end = S(0, 0.5, p.until - t); o.scale.setScalar(p.size * 0.92); o.rotation.set(Math.sin(p.seed * 9) * 0.1, p.seed * 6, Math.cos(p.seed * 7) * 0.1); o.position.y = y0 + (1 - k) * 62 - (1 - end) * 7.5; (o.userData.fire as THREE.Object3D).visible = k < 1;
        if (k === 1 && !this.landed.has(p)) { this.landed.add(p); for (let i = 0; i < 6; i++) this.b3.puff('smoke', x + Math.cos(i) * 1.6, y0 + 0.5, z + Math.sin(i) * 1.6, 0.8); for (let i = 0; i < 5; i++) this.b3.puff('spark', x, y0 + 1, z, 0.8); }
      } else {
        // 가는 겨냥 빛 → 굵은 한 줄기 → 스러짐
        const hot = S(0.84, 0.92, e) * S(0, 0.38, p.until - t), thin = 0.1 * S(0, 0.15, e) * (0.8 + 0.2 * Math.sin(e * 50)), w = Math.max(thin, hot) * p.size * this.b3.unit * 0.2; o.scale.set(w, 1, w);
        for (const c of o.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (c.userData.o as number) * (0.4 * (1 - hot) + hot) * S(0, 0.2, p.until - t);
      }
    }
  }
  dispose(): void { this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.root.removeFromParent(); }
}
