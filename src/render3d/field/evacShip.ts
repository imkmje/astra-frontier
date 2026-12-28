/**
 * 5.177 철수 작전의 수송선: 철수가 시작되면 하늘에서 내려와 화물칸 문을 열고 기다리다가, 끝나면 문을 닫고 떠오른다.
 * 앞이 +X, 화물칸 문은 뒤(-X). 길이 약 10 을 기준으로 만들고 부르는 쪽에서 크기를 맞춘다. 바닥(착륙 다리 끝)이 y=0.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beam } from './shared';
import { Kit } from './towers';

export interface EvacShipKit {
  root: THREE.Group;
  /** 엔진·테두리 등 (기다리는 동안 하늘빛, 마지막으로 기다릴 때 주황) */
  glow: THREE.MeshStandardMaterial;
  /** 옆구리 띠 (사령관 색) */
  band: THREE.MeshStandardMaterial;
  /** air = 0(땅) ~ 1(하늘), door = 0(닫힘) ~ 1(열림), t = 시각 */
  pose(air: number, door: number, t: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** 동체 한 단면: x 자리, 반폭, 아래·위 높이, 모서리 깎기 */
type Cut = [x: number, hw: number, y0: number, y1: number, c: number];
const ring = ([x, w, a, b, c]: Cut): THREE.Vector3[] => [V(x, a, -w + c), V(x, a, w - c), V(x, a + c, w), V(x, b - c, w), V(x, b, w - c), V(x, b, -w + c), V(x, b - c, -w), V(x, a + c, -w)];

/** 단면을 이어 만든 껍데기. inside 면 안쪽이 보인다(화물칸) */
function loft(cuts: Cut[], inside: boolean, capFront: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => { for (const p of inside ? [a, c, b] : [a, b, c]) pos.push(p.x, p.y, p.z); };
  for (let i = 0; i + 1 < cuts.length; i++) {
    const A = ring(cuts[i]), B = ring(cuts[i + 1]);
    for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; tri(A[k], B[k], B[n]); tri(A[k], B[n], A[n]); }
  }
  if (capFront) { const R = ring(cuts[cuts.length - 1]); for (let k = 1; k < 7; k++) tri(R[0], R[k + 1], R[k]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
/** 뒤쪽 문틀: 바깥 단면과 안쪽 단면 사이를 메운 테 */
function rim(o: Cut, i: Cut): THREE.BufferGeometry {
  const A = ring(o), B = ring(i), pos: number[] = [];
  for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; for (const p of [A[k], A[n], B[n], A[k], B[n], B[k]]) pos.push(p.x, p.y, p.z); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

export function buildEvacShip(): EvacShipKit {
  const K = new Kit().tint(0x9aa3a9, 0x2c323a, 0xc98f1e, 0.35, 0.55);
  const root = new THREE.Group();
  const band = new THREE.MeshStandardMaterial({ color: 0x4fc3e8, roughness: 0.55, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c1a22, roughness: 0.12, metalness: 0.6, emissive: 0x1d5a70, emissiveIntensity: 0.7, flatShading: true });
  const bay = new THREE.MeshStandardMaterial({ color: 0x59616a, roughness: 0.8, metalness: 0.2, emissive: 0xffc98a, emissiveIntensity: 0.22, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffd08a, emissiveIntensity: 2.2 });
  const strobe = new THREE.MeshStandardMaterial({ color: 0xff5a48, emissive: 0xff4a38, emissiveIntensity: 3 });
  const add = (gs: THREE.BufferGeometry[], m: THREE.Material, shadow = true) => {
    const o = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)! : gs[0], m);
    o.castShadow = shadow; o.receiveShadow = true; root.add(o); return o;
  };

  // 동체: 네모난 화물칸에서 조종석으로 좁아진다
  const back: Cut = [-4.3, 1.75, 0.75, 3.35, 0.5], hole: Cut = [-4.3, 1.4, 0.95, 2.95, 0.3];
  add([loft([back, [2.1, 1.75, 0.75, 3.35, 0.5], [3.7, 1.42, 0.85, 2.95, 0.45], [5.0, 0.72, 1.05, 2.0, 0.28]], false, true)], K.steel);
  add([rim(back, hole)], K.dark);
  add([loft([hole, [0.9, 1.4, 0.95, 2.95, 0.3]], true, true)], bay);
  add([-3.4, -2.0, -0.6].flatMap((x) => [box(0.5, 0.05, 0.16, x, 2.9, -0.7), box(0.5, 0.05, 0.16, x, 2.9, 0.7)]), lamp, false);
  // 조종석 창: 앞으로 비스듬히 기운 유리 셋
  const win = new THREE.BoxGeometry(1.15, 0.07, 1.5).rotateZ(-0.66).translate(4.12, 2.62, 0);
  add([win, ...[-1, 1].map((q) => new THREE.BoxGeometry(1.0, 0.5, 0.07).rotateY(q * 0.36).rotateZ(-0.18).translate(3.75, 2.28, q * 1.36))], glass);

  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [];
  // 등: 겹친 장갑판, 가운데 등뼈, 냉각 창살, 통신 접시
  for (const x of [-3.3, -1.5, 0.3]) s.push(box(1.55, 0.14, 2.3, x, 3.42, 0));
  d.push(box(5.6, 0.22, 0.62, -1.4, 3.52, 0));
  for (let i = 0; i < 5; i++) d.push(box(0.1, 0.1, 0.8, -3.75 + i * 0.22, 3.54, 0.75), box(0.1, 0.1, 0.8, -3.75 + i * 0.22, 3.54, -0.75));
  d.push(new THREE.CylinderGeometry(0.42, 0.3, 0.16, 12).translate(1.45, 3.5, 0.6), new THREE.CylinderGeometry(0.03, 0.04, 1.0, 5).translate(1.5, 3.9, -0.7));
  // 옆구리: 골판·사령관 색 띠·발판
  for (const q of [-1, 1]) {
    for (let i = 0; i < 5; i++) s.push(box(0.16, 1.5, 0.1, -3.7 + i * 1.35, 2.05, q * 1.79));
    b.push(box(6.0, 0.3, 0.05, -1.1, 2.62, q * 1.78), new THREE.BoxGeometry(1.5, 0.26, 0.05).rotateY(q * 0.2).translate(2.85, 2.45, q * 1.62));
    d.push(box(5.4, 0.18, 0.36, -1.2, 0.82, q * 1.62));
    // 꼬리 날개
    s.push(new THREE.BoxGeometry(1.35, 1.5, 0.13).translate(-0.35, 0.75, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, -0.45, 0, 0, 0)).rotateX(q * 0.34).translate(-3.1, 3.2, q * 1.25));
  }
  // 판 이음매와 옆문
  for (const x of [-2.4, -0.55, 1.25]) d.push(box(0.05, 2.62, 3.54, x, 2.05, 0));
  for (const q of [-1, 1]) d.push(box(0.9, 1.35, 0.05, 0.35, 1.8, q * 1.77), box(0.28, 0.28, 0.06, 3.1, 1.6, q * 1.58));
  for (const z of [-0.95, 0.95]) for (const x of [-2.4, -0.6]) y.push(box(0.5, 0.05, 0.1, x, 3.5, z));
  b.push(box(0.5, 0.05, 1.9, 1.35, 3.38, 0));
  // 문틀 둘레 경고 띠
  for (const q of [-1, 1]) y.push(box(0.06, 1.7, 0.1, -4.33, 2.0, q * 1.56));
  y.push(box(0.06, 0.1, 2.6, -4.33, 3.13, 0));
  // 엔진 넷: 짧은 날개 끝에 매단 둥근 통, 아래로 불을 뿜는다
  const jets: THREE.BufferGeometry[] = [];
  for (const x of [-2.9, 1.9]) for (const q of [-1, 1]) {
    s.push(new THREE.BoxGeometry(1.25, 0.24, 1.5).translate(x, 2.75, q * 2.35));
    const z = q * 3.25;
    s.push(new THREE.CylinderGeometry(0.78, 0.86, 1.05, 14).translate(x, 2.6, z));
    d.push(new THREE.CylinderGeometry(0.62, 0.78, 0.22, 14).translate(x, 3.2, z), new THREE.CylinderGeometry(0.7, 0.6, 0.3, 14).translate(x, 1.96, z));
    y.push(new THREE.CylinderGeometry(0.88, 0.88, 0.09, 14).translate(x, 2.32, z));
    for (let i = 0; i < 3; i++) d.push(new THREE.BoxGeometry(1.2, 0.05, 0.08).rotateY((i * Math.PI) / 3).translate(x, 3.33, z));
    jets.push(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 14).translate(x, 1.8, z), new THREE.TorusGeometry(0.5, 0.05, 6, 16).rotateX(Math.PI / 2).translate(x, 3.34, z));
  }
  K.part(root, { s, d, y, l: jets });
  add(b, band);

  // 착륙 다리 넷 (뜨면 접힌다)
  const legs = [-2.9, 2.0].flatMap((x) => [-1, 1].map((q) => {
    const g = new THREE.Group(); g.position.set(x, 0.95, q * 1.35); root.add(g);
    K.part(g, { s: [beam(V(0, 0, 0), V(0, -0.8, q * 0.55), 0.2)], d: [box(0.75, 0.14, 0.5, 0, -0.88, q * 0.6), beam(V(0.45, 0, 0), V(0.05, -0.65, q * 0.45), 0.09)] });
    return { g, q };
  }));
  // 화물칸 문: 아래로 펼쳐지는 발판. 접으면 문틀을 막는다
  const ramp = new THREE.Group(); ramp.position.set(-4.3, 0.85, 0); root.add(ramp);
  const slats: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) slats.push(box(0.07, 0.05, 2.3, -0.4 - i * 0.36, 0.09, 0));
  K.part(ramp, { s: [box(2.35, 0.13, 2.75, -1.18, 0, 0)], d: slats, y: [box(2.3, 0.07, 0.12, -1.18, 0.09, -1.3), box(2.3, 0.07, 0.12, -1.18, 0.09, 1.3)] });
  const lampOf = (x: number, yy: number, z: number) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), strobe); o.position.set(x, yy, z); root.add(o); };
  lampOf(-3.8, 4.75, 1.85); lampOf(-3.8, 4.75, -1.85); lampOf(1.45, 3.65, 0);

  return {
    root, glow: K.glow, band,
    pose(air, door, t) {
      ramp.rotation.z = -Math.PI / 2 * (1 - door) + 0.36 * door;
      for (const l of legs) { const k = Math.min(1, air * 5); l.g.rotation.x = l.q * -1.5 * k; l.g.scale.setScalar(1 - k * 0.35); }
      bay.emissiveIntensity = 0.06 + door * 0.24; lamp.emissiveIntensity = 0.3 + door * 2.2;
      strobe.emissiveIntensity = (t * 1.1) % 1 < 0.14 ? 6 : 0.4;
    },
  };
}
