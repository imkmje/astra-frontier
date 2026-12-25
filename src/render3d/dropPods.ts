/**
 * 5.111 하늘에서 내려오는 증원의 껍데기 (그림만).
 * 예전에는 어느 사령관이든 쇠 원뿔 하나가 떨어졌다. 이제 기원에 맞는 껍데기가 떨어지고, 땅에 닿으면 벌어졌다가 가라앉는다.
 *  · 기계(그 밖의 기원도) 강하 포드  · 공생 씨주머니  · 위상 결정  · 잔향 넋등  · 서리 얼음 봉오리
 * 한 벌 = 가운데 심 하나 + 둘레의 덮개 여러 장. 덮개는 밑동이 경첩이라 바깥으로 눕는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SkillLook } from '../data/skillLooks';

const TAU = Math.PI * 2, MAX = 40, OPEN = 0.4, HOLD = 3.2, SINK = 0.8;
export type PodLook = 'tech' | 'spore' | 'rift' | 'echo' | 'ice';
export const podLook = (l: SkillLook | undefined): PodLook => (l === 'spore' || l === 'rift' || l === 'echo' || l === 'ice' ? l : l === 'water' ? 'spore' : 'tech');

const tint = (g: THREE.BufferGeometry, hex: number, k = 1): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex).multiplyScalar(k), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.deleteAttribute('uv'); return o;
};
const join = (p: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(p, false)!;
type P = [number, number];
/** 둘레의 1/n 조각. 가운데가 +x 를 본다. 원점은 경첩(첫 점) */
const shellPart = (pts: P[], n: number, hex: number, k = 1, segs = 3, gap = 0.94, off = pts[0]): THREE.BufferGeometry => {
  const len = TAU / n * gap;
  return tint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs, TAU / 4 - len / 2, len).translate(-off[0], -off[1], 0), hex, k);
};
const lathe = (pts: P[], seg: number, hex: number, k = 1): THREE.BufferGeometry => tint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), hex, k);

interface Kit { n: number; hinge: P; tilt: number; core: () => THREE.BufferGeometry; leaf: () => THREE.BufferGeometry; mat: () => THREE.MeshStandardMaterial; tail: number }
const std = (roughness: number, metalness: number, emissive = 0, ei = 0, opacity = 1): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, emissive, emissiveIntensity: ei, flatShading: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity });

export const PODS: Record<PodLook, Kit> = {
  tech: {
    n: 4, hinge: [1.12, 0.62], tilt: 1.62, tail: 0xffa860, mat: () => std(0.5, 0.35),
    core: () => {
      const legs = [0, 1, 2, 3].map((i) => tint(new THREE.BoxGeometry(0.62, 0.16, 0.3).rotateZ(-0.6).translate(1.22, 0.28, 0).rotateY(i / 4 * TAU + TAU / 8), 0x3a3f47));
      return join([
        lathe([[0, 0], [0.7, 0.08], [1.1, 0.34], [1.16, 0.6], [0, 0.62]], 8, 0x2b2622),          // 그을린 방열판
        lathe([[1.17, 0.5], [1.2, 0.56], [1.17, 0.62]], 8, 0x59d8ff, 2.2),                          // 하늘빛 띠
        lathe([[0.3, 0.6], [0.3, 2.5], [0.52, 2.62], [0.52, 2.95], [0.3, 3.2], [0, 3.24]], 8, 0x4a515b), // 가운데 기둥과 꼭대기 추진기
        lathe([[0.32, 1.2], [0.34, 1.28], [0.32, 1.36]], 8, 0x59d8ff, 2.2),
        ...legs,
        ...[0, 1, 2, 3].map((i) => tint(new THREE.CylinderGeometry(0.09, 0.14, 0.34, 6).translate(0.4, 3.02, 0).rotateY(i / 4 * TAU), 0xff9a40, 2.4)),
      ]);
    },
    leaf: () => join([
      shellPart([[1.12, 0.62], [1.16, 1.0], [1.06, 1.9], [0.78, 2.6], [0.5, 2.86]], 4, 0xcfd2d4),
      shellPart([[1.19, 1.12], [1.175, 1.3]], 4, 0xe8a33c, 1, 3, 0.94, [1.12, 0.62]),               // 노란 경고 띠
      tint(new THREE.BoxGeometry(0.07, 0.62, 0.62).rotateZ(0.12).translate(1.12 - 1.1, 1.72 - 0.62, 0), 0x3f4650),   // 문짝
      tint(new THREE.BoxGeometry(0.05, 0.07, 0.4).rotateZ(0.12).translate(1.12 - 1.05, 1.95 - 0.62, 0), 0x59d8ff, 2.2),
    ]),
  },
  spore: {
    n: 5, hinge: [0.5, 0.2], tilt: 0.95, tail: 0xb8e07a, mat: () => std(0.75, 0),
    core: () => join([
      lathe([[0, 0], [0.42, 0.06], [0.55, 0.24], [0.4, 0.4], [0, 0.44]], 9, 0x4a3524),
      tint(new THREE.IcosahedronGeometry(0.62, 1).scale(1, 1.25, 1).translate(0, 1.1, 0), 0xf0b0c8, 1.3),
      ...[0, 1, 2, 3, 4].map((i) => tint(new THREE.ConeGeometry(0.1, 1.1, 5).rotateZ(-0.5 - (i % 2) * 0.35).translate(0.45, 0.02, 0).rotateY(i / 5 * TAU + 0.4), 0x5d4630)),
    ]),
    leaf: () => join([
      shellPart([[0.5, 0.2], [0.98, 0.7], [1.12, 1.25], [0.9, 1.95], [0.4, 2.55], [0.06, 2.95]], 5, 0x7f9450, 1, 3, 0.98),
      tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0], [0.5, 0.5], [0.66, 1.05], [0.44, 1.75], [-0.06, 2.35], [-0.42, 2.85]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 10, 0.055, 5), 0xc9b45a),
    ]),
  },
  rift: {
    n: 4, hinge: [0.34, 0.5], tilt: 1.1, tail: 0xb79bff, mat: () => std(0.25, 0.1, 0x5a3fd0, 0.35),
    core: () => join([
      tint(new THREE.OctahedronGeometry(0.42, 0).scale(1, 2.6, 1).translate(0, 1.6, 0), 0xe8dcff, 1.8),
      tint(new THREE.ConeGeometry(0.4, 0.9, 4).rotateX(Math.PI).translate(0, 0.45, 0), 0x4a3a86),
    ]),
    leaf: () => join([
      tint(new THREE.OctahedronGeometry(0.42, 0).scale(0.7, 3.1, 1.15).rotateZ(0.12).translate(0.34, 1.25, 0), 0x8f7ae0),
      tint(new THREE.OctahedronGeometry(0.2, 0).scale(0.7, 2.6, 1).rotateZ(-0.3).translate(0.66, 0.55, 0.22), 0xb6a5f5),
    ]),
  },
  echo: {
    n: 6, hinge: [0.42, 0.35], tilt: 1.0, tail: 0x9fe6df, mat: () => std(0.6, 0, 0x3aa79c, 0.45, 0.82),
    core: () => join([
      tint(new THREE.SphereGeometry(0.42, 8, 7).scale(1, 1.5, 1).translate(0, 1.3, 0), 0xe6fffb, 2),
      lathe([[0, 0.1], [0.3, 0.18], [0.46, 0.36], [0, 0.4]], 6, 0x2d3b42),
      lathe([[0.02, 2.5], [0.4, 2.42], [0.12, 2.75], [0, 3]], 6, 0x2d3b42),
    ]),
    leaf: () => shellPart([[0.42, 0.35], [0.82, 0.9], [0.86, 1.6], [0.6, 2.2], [0.3, 2.5]], 6, 0x9fd8d2, 1, 1, 0.8),
  },
  ice: {
    n: 5, hinge: [0.45, 0.1], tilt: 0.95, tail: 0xd8f2ff, mat: () => std(0.2, 0.05, 0x4a90c0, 0.22),
    core: () => tint(new THREE.CylinderGeometry(0.12, 0.62, 2.7, 6).translate(0, 1.35, 0), 0xeaf8ff, 1.15),
    leaf: () => join([
      tint(new THREE.CylinderGeometry(0.03, 0.42, 2.3, 5).scale(0.7, 1, 1).rotateZ(-0.08).translate(0.12, 1.15, 0), 0xa9d8f2),
      tint(new THREE.CylinderGeometry(0.02, 0.24, 1.3, 5).rotateZ(-0.35).translate(0.4, 0.6, 0.25), 0xcdebfa),
    ]),
  },
};

const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
class PodSet {
  readonly core: THREE.InstancedMesh; readonly leaf: THREE.InstancedMesh; private n = 0;
  constructor(private readonly kit: Kit) {
    const mat = kit.mat();
    this.core = new THREE.InstancedMesh(kit.core(), mat, MAX); this.leaf = new THREE.InstancedMesh(kit.leaf(), mat, MAX * kit.n);
    for (const m of [this.core, this.leaf]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; }
  }
  begin(): void { this.n = 0; }
  /** open: 0(닫힘) → 1(다 벌어짐) */
  put(x: number, y: number, z: number, sc: number, turn: number, open: number): void {
    if (this.n >= MAX) return;
    const { n, hinge, tilt } = this.kit;
    _b.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, turn, 0)), _s.setScalar(sc));
    this.core.setMatrixAt(this.n, _b);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      _m.compose(_p.set(Math.cos(a) * hinge[0], hinge[1], -Math.sin(a) * hinge[0]), _q.setFromEuler(_e.set(0, a, -tilt * open, 'YXZ')), _s.setScalar(1));
      this.leaf.setMatrixAt(this.n * n + i, _m.premultiply(_b));
    }
    this.n++;
  }
  end(): void {
    this.core.count = this.n; this.leaf.count = this.n * this.kit.n;
    this.core.visible = this.leaf.visible = this.n > 0;
    if (this.n) { this.core.instanceMatrix.needsUpdate = true; this.leaf.instanceMatrix.needsUpdate = true; }
  }
}

/** 전장 하나의 낙하 껍데기. 한 번도 안 쓰인 기원의 것은 만들지 않는다 */
export class DropPods {
  readonly group = new THREE.Group();
  private sets = new Map<PodLook, PodSet>();
  private landed: Array<{ x: number; y: number; z: number; look: PodLook; sc: number; at: number }> = [];
  private last = -1;
  private set(l: PodLook): PodSet {
    let v = this.sets.get(l);
    if (!v) { v = new PodSet(PODS[l]); this.sets.set(l, v); this.group.add(v.core, v.leaf); }
    return v;
  }
  begin(time: number): void {
    if (time < this.last) this.landed.length = 0; // 새 판·되감기
    this.last = time;
    for (const v of this.sets.values()) v.begin();
  }
  falling(l: PodLook, x: number, y: number, z: number, sc: number): void { this.set(l).put(x, y, z, sc, x * 1.7 + z + (l === 'tech' ? 0 : y * 0.06), 0); }
  land(l: PodLook, x: number, y: number, z: number, sc: number, time: number): void { if (this.landed.length >= 24) this.landed.shift(); this.landed.push({ x, y, z, look: l, sc, at: time }); }
  end(time: number): void {
    this.landed = this.landed.filter((d) => time - d.at < OPEN + HOLD + SINK);
    for (const d of this.landed) {
      const a = time - d.at, k = Math.min(1, a / OPEN), sink = Math.max(0, (a - OPEN - HOLD) / SINK);
      // 살짝 넘어갔다 돌아오며 벌어진다
      const open = k < 1 ? 1.12 * (1 - (1 - k) ** 3) : 1 + 0.12 * Math.max(0, 1 - (a - OPEN) / 0.18);
      this.set(d.look).put(d.x, d.y - 0.12 - sink * sink * 2.2 * d.sc, d.z, d.sc * (1 - sink * 0.25), d.x * 1.7 + d.z, open);
    }
    for (const v of this.sets.values()) v.end();
  }
}
