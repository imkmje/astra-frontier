/**
 * 병력 모델을 윤곽으로 깎아 짓는 공용 도구 (상자·원통만 붙이지 않고 깎인 판·덩어리·관절로 실루엣을 만든다).
 * 앞이 +x, 위가 +y.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

export type P2 = [number, number];
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
/** 제 색을 지키는 재질 (아군 공통 색 보정을 건너뛴다) */
export const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };

export function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
export function lit(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o;
}
/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑은 모서리 깎인 판 (두께 가운데 정렬) */
export function prism(pts: P2[], w: number, bevel = 0.025): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const d = Math.max(0.005, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -d / 2); geo.computeVertexNormals(); return geo;
}
/** 앞에서 본 윤곽(z 옆, y 위)을 앞뒤 두께 d 로 뽑은 판: 판 면이 +x 를 본다 */
export const facePlate = (pts: P2[], d: number, bevel = 0.02) => prism(pts, d, bevel).rotateY(Math.PI / 2);
/** 위에서 본 윤곽(x 앞, z 옆)을 높이 h 로 세운 판 (밑면이 y=0) */
export const slab = (pts: P2[], h: number, bevel = 0.02) => prism(pts.map(([x, z]) => [x, -z] as P2), h, bevel).rotateX(-Math.PI / 2).translate(0, h / 2, 0);
/** 층마다 윤곽(x 앞, z 옆)·높이·배율을 준 깎인 덩어리 */
export function hull(rings: Array<[P2[], number, number?]>): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const [ring, y, k = 1] of rings) for (const [x, z] of ring) pts.push(V(x * k, y, z * k));
  const geo = new ConvexGeometry(pts); geo.computeVertexNormals(); return geo;
}
/** x 축을 따라 마디마다 앞에서 본 윤곽(z 옆, y 위)·배율을 준 덩어리 (누운 통·몸통) */
export function hullX(rings: Array<[P2[], number, number?, number?]>): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const [ring, x, k = 1, dy = 0] of rings) for (const [z, y] of ring) pts.push(V(x, y * k + dy, z * k));
  const geo = new ConvexGeometry(pts); geo.computeVertexNormals(); return geo;
}
/** n 각 고리 윤곽 (반지름 rz 옆, ry 위아래) */
export const ngon = (n: number, rz: number, ry = rz, rot = 0): P2[] =>
  Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * TAU; return [Math.cos(a) * rz, Math.sin(a) * ry] as P2; });
/** a→b 사이에 눕힌 판: 윤곽 u(0~1 길이 비율)·v(up 쪽 두께), 폭 w 는 길이·up 에 수직인 방향 */
export function strut(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material, up: THREE.Vector3, bevel = 0.02): THREE.Mesh {
  const d = b.clone().sub(a), len = d.length(), ax = d.normalize();
  let Yb = up.clone().addScaledVector(ax, -up.dot(ax));
  if (Yb.lengthSq() < 1e-6) Yb = Math.abs(ax.y) < 0.9 ? V(0, 1, 0).addScaledVector(ax, -ax.y) : V(1, 0, 0).addScaledVector(ax, -ax.x);
  Yb.normalize(); const Zb = ax.clone().cross(Yb);
  const o = mesh(prism(pts.map(([u, v]) => [u * len, v] as P2), w, bevel), m);
  o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, Yb, Zb)); g.add(o); return o;
}
/** a→b 로 뻗은 원기둥 (굵기 r1→r2) */
export function tube(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 6, glow = false): THREE.Mesh {
  const d = b.clone().sub(a), o = (glow ? lit : mesh)(new THREE.CylinderGeometry(r2, r1, Math.max(1e-3, d.length()), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(Y, d.normalize()); g.add(o); return o;
}
/** 두 마디 관절 풀이: 뿌리·끝 사이 관절 자리 (pole 쪽으로 굽는다) */
export function joint(a: THREE.Vector3, c: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3): THREE.Vector3 {
  const d = c.clone().sub(a), dist = THREE.MathUtils.clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3), n = d.normalize();
  const x = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  return a.clone().addScaledVector(n, x).addScaledVector(p, h);
}
/** 딛는 걸음: duty 동안 발이 땅에 붙어 뒤로 밀리고, 나머지 동안 들려 앞으로 간다. [앞뒤, 들림] (서 있으면 0)
 *  한 주기에 몸이 나아가는 거리 = stride / duty (knightModel 의 KNIGHT_STRIDE 와 같아야 한다) */
export function step(ph: number, off: number, stride: number, lift: number, duty: number): [number, number] {
  if (ph < 0 || ph >= 1) return [0, 0];
  const p = (((ph + off) % 1) + 1) % 1;
  if (p < duty) return [stride * (0.5 - p / duty), 0];
  const q = (p - duty) / (1 - duty);
  return [stride * (-0.5 + (1 - Math.cos(Math.PI * q)) / 2), lift * Math.sin(Math.PI * q)];
}
/** 끝을 조금씩 떼어 놓은 마디 → 실제 양 끝 */
export function cut(a: THREE.Vector3, b: THREE.Vector3, gap: number): [THREE.Vector3, THREE.Vector3] {
  const t = Math.min(0.3, gap / a.distanceTo(b));
  return [a.clone().lerp(b, t), a.clone().lerp(b, 1 - t)];
}
/** 끝이 좁아지는 팔다리 마디 윤곽 (u 0~1, v 위아래 반폭). k 는 아래쪽 반폭 배율 */
const SEG: P2[] = [[0, 0.55], [0.15, 1], [0.8, 0.8], [1, 0.4], [1, -0.4], [0.8, -0.8], [0.15, -0.9], [0, -0.5]];
export const seg = (w: number, k = 1): P2[] => SEG.map(([u, v]) => [u, v * w * (v > 0 ? 1 : k)] as P2);
/** 리벳: 작은 납작 팔면체 (판 겉면 n 쪽을 본다) */
export function rivet(g: THREE.Object3D, p: THREE.Vector3, r: number, m: THREE.Material): void {
  g.add(mesh(new THREE.OctahedronGeometry(r, 0).scale(1, 1, 0.5), m, p.x, p.y, p.z));
}
