/**
 * 부숴야 하는 목표물 (5.138.0): 둥지·알집·뿌리·굴·봉화탑·송신탑·격납고·포대·요새·발전기·개문 기관.
 * 전에는 이름이 달라도 모두 같은 부서진 우주선이었다.
 * 크기는 반지름 1 을 기준으로 만들고 부르는 쪽에서 맞춘다. 면마다 밝기를 조금씩 달리하고 바닥 쪽을 어둡게 한다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TargetLook } from '../../engine/types';
import { beam, fieldRng } from './shared';


export interface TargetKit {
  root: THREE.Group;
  /** 무너질 때 기우는 윗부분. 없으면 전체가 주저앉는다 */
  tall?: THREE.Object3D;
  glow: THREE.MeshStandardMaterial;
  light: number;
  /** hp 1~0: 다칠수록 빛이 떨린다 */
  pose(t: number, hp: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const P2 = Math.PI * 2;

interface Skin { a: number; b: number; c: number; glow: number; rough: number; metal: number }
const SKIN: Record<TargetLook, Skin> = {
  hive: { a: 0x55496a, b: 0x2a2436, c: 0x8a5cf0, glow: 0xff8a2a, rough: 0.5, metal: 0.1 },
  sac: { a: 0x4a2f33, b: 0x241a1e, c: 0x8a5a50, glow: 0xe0282a, rough: 0.55, metal: 0.05 },
  roots: { a: 0x3b3440, b: 0x211d28, c: 0x5e5266, glow: 0xd040b8, rough: 0.8, metal: 0.02 },
  burrow: { a: 0x4a4048, b: 0x1c181e, c: 0x6a5a60, glow: 0xd040b8, rough: 0.88, metal: 0.02 },
  beacon: { a: 0x7b7468, b: 0x3f3a36, c: 0xb08a48, glow: 0xffa040, rough: 0.82, metal: 0.05 },
  mast: { a: 0x6f7883, b: 0x343a43, c: 0xa89468, glow: 0xff7a48, rough: 0.45, metal: 0.55 },
  hangar: { a: 0x747b80, b: 0x353a40, c: 0xb98230, glow: 0xffa85a, rough: 0.55, metal: 0.45 },
  battery: { a: 0x7c7466, b: 0x383a3e, c: 0xb35a2c, glow: 0xff6a3a, rough: 0.55, metal: 0.4 },
  fort: { a: 0x6c6a68, b: 0x33353a, c: 0xa8502c, glow: 0xff6030, rough: 0.6, metal: 0.4 },
  generator: { a: 0x6e7884, b: 0x30363f, c: 0xc08a30, glow: 0xff7a3a, rough: 0.42, metal: 0.55 },
  engine: { a: 0x63606e, b: 0x2c2a34, c: 0xb8863a, glow: 0xb060ff, rough: 0.4, metal: 0.6 },
};

/** 재질 넷(몸·어두운 곳·꾸밈·빛)에 조각을 모아 한 덩이씩 합친다 */
class Mold {
  private r: () => number;
  readonly mats: THREE.MeshStandardMaterial[];
  readonly glow: THREE.MeshStandardMaterial;
  /** 큰 빛 덩어리: 온통 하얗게 타지 않고 결이 보이게 */
  readonly heart: THREE.MeshStandardMaterial;
  constructor(look: TargetLook, seed: number) {
    const s = SKIN[look]; this.r = fieldRng(seed + 17);
    this.mats = [s.a, s.b, s.c].map((color, i) => new THREE.MeshStandardMaterial({ color, roughness: s.rough + (i === 1 ? 0.12 : 0), metalness: s.metal, vertexColors: true, flatShading: true }));
    this.glow = new THREE.MeshStandardMaterial({ color: s.glow, emissive: s.glow, emissiveIntensity: 1.1, roughness: 0.35 });
    this.heart = new THREE.MeshStandardMaterial({ color: new THREE.Color(s.glow).multiplyScalar(0.55), emissive: s.glow, emissiveIntensity: 0.75, roughness: 0.3, vertexColors: true });
    this.heart.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'float edgeT = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);\ntotalEmissiveRadiance *= vColor.r * vColor.r * (0.28 + 0.95 * edgeT * edgeT);'); };
    this.heart.customProgramCacheKey = () => 'targetHeart';
  }
  /** 속에서 빛이 비치는 덩어리: 골을 따라 어두운 결 */
  core(parent: THREE.Object3D, g: THREE.BufferGeometry): THREE.Mesh {
    const p = g.attributes.position, c = new Float32Array(p.count * 3); g.deleteAttribute('uv');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.atan2(z, x); c.fill(1 - 0.62 * Math.pow(Math.abs(Math.sin(q * 3 + y * 5 + 0.8 * Math.sin(y * 13 + q * 2))), 5) - 0.12 * Math.sin(y * 21 + q * 5), i * 3, i * 3 + 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, this.heart); parent.add(o); return o;
  }
  put(parent: THREE.Object3D, p: { a?: THREE.BufferGeometry[]; b?: THREE.BufferGeometry[]; c?: THREE.BufferGeometry[]; l?: THREE.BufferGeometry[] }): THREE.Group {
    const g = new THREE.Group();
    [p.a, p.b, p.c, p.l].forEach((gs, i) => {
      if (!gs?.length) return;
      const o = new THREE.Mesh(mergeGeometries(gs.map((x) => this.flat(x, i < 3)), false)!, i < 3 ? this.mats[i] : this.glow);
      o.castShadow = i < 3; o.receiveShadow = true; g.add(o);
    });
    parent.add(g); return g;
  }
  private flat(src: THREE.BufferGeometry, shade: boolean): THREE.BufferGeometry {
    const g = src.index ? src.toNonIndexed() : src; g.deleteAttribute('uv'); g.deleteAttribute('color');
    if (!shade) return g;
    const pos = g.attributes.position, c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 3) {
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, k = (0.62 + 0.38 * Math.min(1, Math.max(0, y / 0.7))) * (0.88 + this.r() * 0.24);
      c.fill(k, i * 3, i * 3 + 9);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
}

/** 굵기가 변하는 휜 줄기. ridge 는 겉을 울퉁불퉁하게 */
function limb(pts: THREE.Vector3[], r0: number, r1: number, seg = 14, sides = 7, ridge = 0): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, 1, sides, false), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg), u = i / seg, rad = (r0 + (r1 - r0) * u) * (1 + ridge * Math.sin(i * 2.4)) * (ridge ? Math.min(1, 0.3 + u * 5) : 1);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j, q = V(p.getX(k), p.getY(k), p.getZ(k)).sub(c).multiplyScalar(rad * (1 + ridge * 0.5 * Math.sin(j * 2.9 + i))).add(c);
      p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals(); return g;
}
/** 울퉁불퉁한 덩어리 */
function lump(r: () => number, rx: number, ry: number, rz: number, rough = 0.12, det = 2): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position as THREE.BufferAttribute, a = r() * 9, b = r() * 9;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + rough * (Math.sin(x * 4.1 + a) * Math.cos(z * 3.7 + b) + 0.5 * Math.sin(y * 7 + x * 5 + b));
    p.setXYZ(i, x * k * rx, y * k * ry, z * k * rz);
  }
  g.computeVertexNormals(); return g;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
const cyl = (r0: number, r1: number, h: number, n: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
/** 비탈진 벽판 (아래가 넓은 네모 기둥) */
const slope = (w: number, d: number, h: number, inset: number, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (1 - inset)); p.setZ(i, p.getZ(i) * (1 - inset)); }
  g.computeVertexNormals(); return g.rotateY(ry).translate(x, y + h / 2, z);
};

const flicker = (t: number, hp: number) => (hp > 0.6 ? 1 : 0.75 + 0.35 * Math.sin(t * 23) * Math.sin(t * 7.3));

export function buildTarget(look: TargetLook, seed: number): TargetKit {
  const M = new Mold(look, seed), r = fieldRng(seed + 5), root = new THREE.Group();
  let tall: THREE.Object3D | undefined, light = 1, anim: (t: number, hp: number) => void = () => {};
  const a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [], c: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];

  if (look === 'hive' || look === 'sac') {
    // 둔덕 위로 휘어 오른 갈비가 빛나는 속을 감싼다. 둥지는 결정이 박히고, 알집은 자루가 매달린다
    b.push(lump(r, 1.02, 0.26, 1.02, 0.1, 3).translate(0, 0.02, 0));
    const n = 8;
    for (let i = 0; i < n; i++) {
      const q = (i / n) * P2 + r() * 0.2, h = 1.0 + r() * 0.32, C = Math.cos(q), S = Math.sin(q);
      a.push(limb([V(C * 0.95, -0.05, S * 0.95), V(C * 0.86, h * 0.45, S * 0.86), V(C * 0.6, h * 0.88, S * 0.6), V(C * 0.2, h * 1.06, S * 0.2)], 0.15, 0.03, 12, 6, 0.1));
      c.push(limb([V(C * 1.03, 0.1, S * 1.03), V(C * 0.95, h * 0.48, S * 0.95), V(C * 0.68, h * 0.95, S * 0.68)], 0.05, 0.02, 8, 5));
      if (look === 'hive') {
        const q2 = q + P2 / n / 2, d = 0.9 + r() * 0.12, hh = 0.4 + r() * 0.4;
        c.push(new THREE.ConeGeometry(0.1, hh, 5).rotateZ(-0.35).rotateY(-q2).translate(Math.cos(q2) * d, hh * 0.42, Math.sin(q2) * d));
      } else {
        const q2 = q + P2 / n / 2; a.push(lump(r, 0.17, 0.26, 0.17, 0.08).translate(Math.cos(q2) * 0.74, 0.3, Math.sin(q2) * 0.74));
        l.push(lump(r, 0.085, 0.17, 0.085, 0.05, 1).translate(Math.cos(q2) * 0.86, 0.34, Math.sin(q2) * 0.86));
      }
    }
    M.put(root, { a, b, c, l });
    const heart = M.core(root, lump(r, 0.4, 0.46, 0.4, 0.05, 5)); heart.position.y = 0.55;
    anim = (t, hp) => { const k = 1 + 0.05 * Math.sin(t * (hp > 0.5 ? 2.1 : 4.6)); heart.scale.set(k, 2 - k, k); };
  } else if (look === 'roots') {
    // 굵은 뿌리들이 서로 감아 오르며 빛나는 매듭을 쥐고 있다
    b.push(lump(r, 0.8, 0.2, 0.8, 0.14, 2));
    for (let i = 0; i < 7; i++) {
      const q = (i / 7) * P2 + r() * 0.3, tw = 1.7 + r() * 0.8, h = 0.95 + r() * 0.45, at = (k: number, d: number, y: number) => V(Math.cos(q + tw * k) * d, y, Math.sin(q + tw * k) * d);
      (i % 2 ? a : b).push(limb([at(-0.25, 1.12, -0.06), at(0, 0.82, 0.1), at(0.35, 0.5, h * 0.42), at(0.75, 0.42, h * 0.74), at(1.1, 0.2, h), at(1.35, 0.3 + r() * 0.15, h * 1.12)], 0.17, 0.025, 20, 7, 0.12));
    }
    for (let i = 0; i < 9; i++) { const q = r() * P2, d = 0.95 + r() * 0.35; c.push(limb([V(Math.cos(q) * 0.55, 0.12, Math.sin(q) * 0.55), V(Math.cos(q + 0.2) * 0.8, 0.13, Math.sin(q + 0.2) * 0.8), V(Math.cos(q + 0.1) * d, -0.03, Math.sin(q + 0.1) * d)], 0.055, 0.015, 8, 5, 0.1)); }
    M.put(root, { a, b, c });
    const heart = M.core(root, lump(r, 0.27, 0.36, 0.27, 0.1, 5)); heart.position.y = 0.62;
    anim = (t) => heart.scale.setScalar(1 + 0.06 * Math.sin(t * 1.7));
  } else if (look === 'burrow') {
    // 비스듬히 벌어진 굴 입구: 흙 둔덕, 어두운 구멍, 둘레를 문 뿌리
    b.push(lump(r, 1.08, 0.42, 1.0, 0.14, 3).translate(0.12, 0, 0));
    const mouth = new THREE.Matrix4().makeRotationZ(0.62).setPosition(-0.28, 0.5, 0);
    a.push(new THREE.TorusGeometry(0.52, 0.17, 7, 18).rotateX(Math.PI / 2).applyMatrix4(mouth));
    for (let i = 0; i < 9; i++) { const q = (i / 9) * P2, h = 0.3 + r() * 0.3; c.push(limb([V(0.5, 0.05, 0), V(0.66, 0.05 + h * 0.6, 0.06), V(0.86 + r() * 0.12, 0.05 + h, 0)], 0.075, 0.015, 7, 5, 0.1).rotateY(-q).applyMatrix4(mouth)); }
    for (let i = 0; i < 6; i++) { const q = (i / 6) * P2 + 0.3; a.push(limb([V(Math.cos(q) * 0.45, 0.42, Math.sin(q) * 0.5), V(Math.cos(q) * 0.85, 0.36, Math.sin(q) * 0.85), V(Math.cos(q + 0.2) * 1.2, -0.05, Math.sin(q + 0.2) * 1.2)], 0.1, 0.03, 10, 6, 0.12)); }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2).applyMatrix4(mouth), new THREE.MeshBasicMaterial({ color: 0x060408 })); root.add(hole);
    l.push(new THREE.TorusGeometry(0.4, 0.028, 5, 22).rotateX(Math.PI / 2).translate(0, 0.02, 0).applyMatrix4(mouth));
    M.put(root, { a, b, c, l }); light = 0.7;
  } else if (look === 'beacon') {
    // 파수대의 돌 봉화탑: 층층이 좁아지는 기둥, 네 갈래 화로, 떠오르는 불꽃
    a.push(cyl(0.72, 0.86, 0.2, 8, 0, 0.1), cyl(0.56, 0.64, 0.18, 8, 0, 0.28));
    M.put(root, { a: a.splice(0), b: [0, 1, 2, 3].map((i) => slope(0.24, 0.24, 0.62, 0.3, Math.cos(i * P2 / 4 + 0.78) * 0.74, 0, Math.sin(i * P2 / 4 + 0.78) * 0.74, 0.78)) });
    const up = new THREE.Group(); up.position.y = 0.36; root.add(up); tall = up;
    for (let i = 0; i < 4; i++) { const y = i * 0.36, w = 0.62 - i * 0.075; a.push(slope(w, w, 0.33, 0.07, 0, y, 0, i * 0.02)); c.push(box(w * 1.04, 0.04, w * 1.04, 0, y + 0.345, 0)); for (const s of [0, 1, 2, 3]) l.push(box(0.05, 0.2, 0.02, 0, y + 0.17, w * 0.485).rotateY(s * P2 / 4)); }
    for (let i = 0; i < 4; i++) { const q = i * P2 / 4; b.push(limb([V(Math.cos(q) * 0.16, 1.42, Math.sin(q) * 0.16), V(Math.cos(q) * 0.42, 1.56, Math.sin(q) * 0.42), V(Math.cos(q) * 0.36, 1.95, Math.sin(q) * 0.36)], 0.07, 0.03, 8, 5)); }
    b.push(cyl(0.3, 0.16, 0.14, 8, 0, 1.52)); M.put(up, { a, b, c, l });
    const fire = M.put(up, { l: [new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.6, 1), new THREE.OctahedronGeometry(0.09, 0).scale(1, 1.6, 1).translate(0.2, -0.12, 0.05), new THREE.OctahedronGeometry(0.08, 0).scale(1, 1.6, 1).translate(-0.15, -0.14, -0.14)] });
    anim = (t) => { fire.position.y = 1.86 + 0.04 * Math.sin(t * 1.6); fire.rotation.y = t * 0.7; };
  } else if (look === 'mast') {
    // 격자 송신탑: 네 다리, 가로대, 도는 고리 둘, 꼭대기 바늘
    M.put(root, { a: [cyl(0.8, 0.9, 0.12, 8, 0, 0.06)], b: [slope(0.5, 0.5, 0.36, 0.15, 0, 0.1, 0), ...[0, 1, 2, 3].map((i) => box(0.26, 0.16, 0.26, Math.cos(i * P2 / 4 + 0.78) * 0.62, 0.18, Math.sin(i * P2 / 4 + 0.78) * 0.62, 0.78))], c: [box(0.52, 0.05, 0.52, 0, 0.34, 0)] });
    const up = new THREE.Group(); up.position.y = 0.2; root.add(up); tall = up;
    const H = 1.85, foot = (i: number, k: number) => { const q = i * P2 / 4 + 0.78, d = 0.6 * (1 - k) ** 1.4 + 0.07; return V(Math.cos(q) * d, H * k, Math.sin(q) * d); };
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { a.push(beam(foot(i, k / 5), foot(i, (k + 1) / 5), 0.06)); b.push(beam(foot(i, k / 5), foot(i + 1, (k + 1) / 5), 0.03), beam(foot(i, (k + 1) / 5), foot(i + 1, (k + 1) / 5), 0.035)); }
    a.push(cyl(0.012, 0.05, 0.5, 6, 0, H + 0.22)); l.push(new THREE.OctahedronGeometry(0.085, 0).translate(0, H + 0.5, 0));
    c.push(new THREE.SphereGeometry(0.2, 10, 6, 0, P2, 0, 1.1).rotateX(2.1).translate(0, 1.0, 0.36), new THREE.SphereGeometry(0.17, 10, 6, 0, P2, 0, 1.1).rotateX(2.1).rotateY(2.3).translate(0.24, 0.72, -0.3));
    M.put(up, { a, b, c, l });
    const rings = [0.34, 0.24].map((R, i) => { const g = M.put(up, { b: [new THREE.TorusGeometry(R, 0.03, 5, 20).rotateX(Math.PI / 2)], l: [0, 1, 2].map((j) => new THREE.TorusGeometry(R, 0.034, 5, 6, 0.8).rotateX(Math.PI / 2).rotateY(j * P2 / 3)) }); g.position.y = H * (0.72 + i * 0.18); return g; });
    anim = (t) => rings.forEach((g, i) => { g.rotation.y = t * (i ? -1.1 : 0.8); g.position.y = H * (0.72 + i * 0.18) + 0.03 * Math.sin(t * 1.4 + i); });
  } else if (look === 'hangar') {
    // 반원통 격납고: 갈비, 반쯤 열린 문, 안쪽 등, 활주 표시
    const R = 0.62, L = 1.5;
    a.push(new THREE.CylinderGeometry(R, R, L, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.1, 0));
    for (let i = 0; i < 6; i++) b.push(new THREE.TorusGeometry(R + 0.015, 0.045, 5, 16, Math.PI).translate(0, 0.1, -L / 2 + (i * L) / 5));
    b.push(box(1.5, 0.1, 1.95, 0, 0.05, 0.1), new THREE.CircleGeometry(R, 18, 0, Math.PI).rotateY(Math.PI).translate(0, 0.1, -L / 2));
    for (const s of [-1, 1]) { a.push(box(0.36, 0.5, 0.05, s * 0.44, 0.35, L / 2 - 0.02), slope(0.26, 0.9, 0.34, 0.2, s * 0.76, 0.05, -0.1)); c.push(box(0.05, 0.02, 0.36, s * 0.3, 0.11, 0.9), box(0.3, 0.05, 0.06, s * 0.44, 0.58, L / 2 + 0.01)); l.push(box(0.035, 0.03, 0.035, s * 0.68, 0.13, 1.02), box(0.02, 0.05, 1.2, s * 0.625, 0.36, 0)); }
    const inside = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.02).translate(0, 0.36, L / 2 - 0.12), new THREE.MeshBasicMaterial({ color: 0x0c0d10 })); root.add(inside);
    l.push(box(0.4, 0.03, 0.03, 0, 0.55, L / 2 - 0.08)); b.push(slope(0.34, 0.34, 0.24, 0.2, 0.2, 0.64, -0.36), cyl(0.012, 0.02, 0.5, 5, 0.2, 1.08, -0.36), cyl(0.09, 0.09, 0.16, 10, -0.2, 0.74, -0.1), cyl(0.09, 0.09, 0.16, 10, -0.2, 0.74, 0.2));
    M.put(root, { a, b, c, l });
    const lamp = M.put(root, { l: [new THREE.SphereGeometry(0.045, 8, 6)] }); lamp.position.set(0.2, 1.35, -0.36);
    anim = (t) => lamp.scale.setScalar(Math.sin(t * 3) > 0.4 ? 1.05 : 0.6); light = 0.7;
  } else if (look === 'battery') {
    // 포대 진지: 모래주머니 대신 비탈 벽을 두른 원형 진지, 가운데 쌍열 대포
    b.push(cyl(0.9, 1.0, 0.14, 10, 0, 0.07));
    for (let i = 0; i < 8; i++) { if (i === 2) continue; const q = (i / 8) * P2; a.push(slope(0.2, 0.62, 0.36, 0.22, 0.86, 0.05, 0).rotateY(-q)); if (i % 2) c.push(box(0.03, 0.1, 0.34, 0.95, 0.26, 0).rotateY(-q)); else l.push(box(0.03, 0.03, 0.22, 0.97, 0.3, 0).rotateY(-q)); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.push(cyl(0.055, 0.055, 0.26, 8, s * (0.42 + (i % 2) * 0.12), 0.27, 0.42 - i * 0.12));
    M.put(root, { a, b, c, l });
    const gun = new THREE.Group(); gun.position.y = 0.14; root.add(gun);
    const ga = [cyl(0.36, 0.44, 0.24, 10, 0, 0.12), slope(0.56, 0.62, 0.34, 0.16, -0.06, 0.22, 0)], gb: THREE.BufferGeometry[] = [], gc = [box(0.3, 0.06, 0.64, -0.12, 0.57, 0)];
    for (const s of [-1, 1]) { const q = new THREE.Matrix4().makeRotationZ(0.32).setPosition(0.12, 0.4, s * 0.15); gb.push(cyl(0.055, 0.075, 1.05, 9).rotateZ(-Math.PI / 2).translate(0.55, 0, 0).applyMatrix4(q), cyl(0.085, 0.085, 0.16, 9).rotateZ(-Math.PI / 2).translate(1.05, 0, 0).applyMatrix4(q), cyl(0.1, 0.1, 0.34, 9).rotateZ(-Math.PI / 2).translate(0.2, 0, 0).applyMatrix4(q)); }
    M.put(gun, { a: ga, b: gb, c: gc, l: [box(0.04, 0.05, 0.3, 0.2, 0.42, 0)] });
    anim = (t, hp) => { gun.rotation.y = Math.PI + 0.35 * Math.sin(t * 0.35) * (hp > 0.3 ? 1 : 0.3); }; light = 0.7;
  } else if (look === 'fort') {
    // 요새: 네 귀 망루와 비탈 성벽, 가운데 지휘탑
    b.push(box(1.7, 0.1, 1.7, 0, 0.05, 0));
    for (let i = 0; i < 4; i++) {
      const w = [slope(0.22, 1.2, 0.46, 0.14, 0.7, 0.08, 0), box(0.05, 0.07, 0.24, 0.66, 0.57, -0.4), box(0.05, 0.07, 0.24, 0.66, 0.57, 0), box(0.05, 0.07, 0.24, 0.66, 0.57, 0.4)].map((g) => g.rotateY(i * P2 / 4)); a.push(...w);
      l.push(box(0.02, 0.04, 0.7, 0.8, 0.3, 0).rotateY(i * P2 / 4));
      const x = (i < 2 ? 1 : -1) * 0.7, z = (i % 2 ? 1 : -1) * 0.7;
      b.push(slope(0.42, 0.42, 0.68, 0.18, x, 0.06, z)); a.push(box(0.42, 0.1, 0.42, x, 0.78, z)); c.push(box(0.44, 0.035, 0.44, x, 0.72, z));
      b.push(cyl(0.025, 0.025, 0.34, 6).rotateZ(-Math.PI / 2 + 0.1).translate(x + (x > 0 ? 0.25 : -0.25), 0.9, z)); l.push(box(0.2, 0.045, 0.2, x, 0.85, z));
    }
    a.push(slope(0.72, 0.72, 0.62, 0.14, 0, 0.08, 0), slope(0.46, 0.46, 0.4, 0.12, 0, 0.7, 0)); b.push(box(0.68, 0.07, 0.68, 0, 0.72, 0), cyl(0.012, 0.025, 0.55, 5, 0.1, 1.36, 0.1)); c.push(box(0.46, 0.05, 0.46, 0, 1.08, 0));
    l.push(box(0.43, 0.07, 0.43, 0, 0.93, 0)); M.put(root, { a, b, c, l });
    const dish = M.put(root, { c: [new THREE.SphereGeometry(0.17, 10, 6, 0, P2, 0, 1.15).rotateX(2.1).translate(0, 0.14, 0.12)], b: [cyl(0.03, 0.04, 0.16, 6, 0, 0.05)] }); dish.position.set(-0.08, 1.1, -0.06);
    anim = (t) => { dish.rotation.y = t * 0.6; };
  } else if (look === 'generator') {
    // 방벽 발전기: 세 갈래 기둥이 감싼 빛 덩어리, 도는 고리 둘
    a.push(cyl(0.8, 0.94, 0.16, 6, 0, 0.08)); b.push(cyl(0.5, 0.66, 0.2, 12, 0, 0.24)); c.push(new THREE.TorusGeometry(0.58, 0.03, 5, 24).rotateX(Math.PI / 2).translate(0, 0.26, 0));
    for (let i = 0; i < 3; i++) {
      const q = (i / 3) * P2, C = Math.cos(q), S = Math.sin(q);
      a.push(limb([V(C * 0.78, 0.1, S * 0.78), V(C * 0.86, 0.62, S * 0.86), V(C * 0.62, 1.16, S * 0.62), V(C * 0.34, 1.34, S * 0.34)], 0.13, 0.06, 12, 4));
      for (const k of [0.36, 0.54, 0.72]) c.push(new THREE.TorusGeometry(0.15, 0.028, 5, 10).rotateX(Math.PI / 2).translate(C * 0.84, k, S * 0.84));
      l.push(new THREE.OctahedronGeometry(0.075, 0).translate(C * 0.3, 1.33, S * 0.3)); b.push(box(0.3, 0.2, 0.22, 0.98, 0.1, 0).rotateY(-q - P2 / 6));
      l.push(box(0.02, 0.07, 0.14, 1.135, 0.12, 0).rotateY(-q - P2 / 6));
    }
    M.put(root, { a, b, c, l });
    const orb = M.core(root, new THREE.IcosahedronGeometry(0.27, 5)); orb.position.y = 0.8;
    const rings = [0.44, 0.37].map((R) => { const g = M.put(root, { c: [new THREE.TorusGeometry(R, 0.028, 5, 28)] }); g.position.y = 0.8; return g; });
    anim = (t, hp) => { const k = hp > 0.4 ? 1 : 2.2; orb.scale.setScalar(1 + 0.05 * Math.sin(t * 3 * k)); rings[0].rotation.set(t * 0.9, t * 0.5, 0); rings[1].rotation.set(0.6, -t * 1.2, t * 0.7); };
  } else {
    // 개문 기관: 받침 위에 선 큰 고리, 안에서 도는 톱니 고리, 가운데 열리려는 틈
    a.push(slope(1.7, 0.72, 0.26, 0.1, 0, 0, 0)); b.push(slope(0.5, 0.9, 0.4, 0.2, -0.66, 0, 0), slope(0.5, 0.9, 0.4, 0.2, 0.66, 0, 0));
    a.push(new THREE.TorusGeometry(0.66, 0.11, 6, 30).translate(0, 0.94, 0));
    for (let i = 0; i < 8; i++) { const q = (i / 8) * P2 + 0.2; b.push(box(0.2, 0.16, 0.32, 0.68, 0, 0).rotateZ(q).translate(0, 0.94, 0)); l.push(box(0.05, 0.05, 0.34, 0.8, 0, 0).rotateZ(q).translate(0, 0.94, 0)); }
    for (const s of [-1, 1]) c.push(limb([V(s * 0.75, 0.3, 0.38), V(s * 0.98, 0.7, 0.3), V(s * 0.8, 1.1, 0.12)], 0.05, 0.04, 8, 6), limb([V(s * 0.75, 0.3, -0.38), V(s * 0.98, 0.7, -0.3), V(s * 0.8, 1.1, -0.12)], 0.05, 0.04, 8, 6));
    M.put(root, { a, b, c, l });
    const wheel = M.put(root, { c: [new THREE.TorusGeometry(0.47, 0.045, 5, 28), ...Array.from({ length: 10 }, (_, i) => box(0.09, 0.08, 0.1, 0.4, 0, 0).rotateZ((i / 10) * P2))] }); wheel.position.y = 0.94;
    const slit = M.put(root, { l: [new THREE.OctahedronGeometry(0.3, 1).scale(0.35, 1.05, 0.12)] }); slit.position.y = 0.94;
    anim = (t, hp) => { wheel.rotation.z = t * (hp > 0.4 ? 0.8 : 2.4); slit.scale.set(1 + 0.25 * Math.sin(t * 2.3), 1 + 0.06 * Math.sin(t * 3.1), 1); };
  }
  return { root, tall, glow: M.glow, light, pose(t, hp) { anim(t, hp); const k = flicker(t, hp) * (0.9 + 0.1 * Math.sin(t * 2)); M.glow.emissiveIntensity = 1.1 * k; M.heart.emissiveIntensity = 0.75 * k; } };
}
