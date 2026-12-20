/**
 * 손으로 짓는 병력 모델의 공용 도구 (윤곽 판·깎인 덩어리·관절 풀이·딛는 걸음).
 * 볼코바 병력(models/volkova_units.ts)에서 쓰던 것을 여러 모델이 함께 쓰도록 뺐다.
 * 앞이 +x, 위가 +y. 걸음 위상 ph: 0~1, 음수 = 서 있기.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

export type P2 = [number, number];
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
/** 제 색을 지키는 재질 (아군 공통 색 보정을 받지 않는다) */
export const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
export const solidMat = (color: number, roughness: number, metalness: number, flat = false) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: flat }));
/** 빛나는 재질. 0x9fe8ff 는 사령관 강조색(AI 아군은 초록)으로 바뀐다 → 표시등은 이 색으로 */
export const lampMat = (hex = 0x9fe8ff, k = 2.6) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });
/** 제 색을 지키는 빛 재질 (불꽃 등) */
export const hotMat = (hex: number, k = 3) => kitMat(lampMat(hex, k));

export function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
export function lit(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o;
}
/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑은 모서리 깎인 판 (두께 가운데 정렬) */
export function prism(pts: P2[], w: number, bevel = 0.03): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const d = Math.max(0.01, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -d / 2); geo.computeVertexNormals(); return geo;
}
/** 앞에서 본 윤곽(z 옆, y 위)을 앞뒤 두께 d 로 뽑은 판: 판 면이 +x 를 본다 */
export const facePlate = (pts: P2[], d: number, bevel = 0.025) => prism(pts, d, bevel).rotateY(Math.PI / 2);
/** 위에서 본 윤곽(x 앞, z 옆)을 높이 h 로 뽑은 판 (바닥 y=0) */
export const topPlate = (pts: P2[], h: number, bevel = 0.02) => prism(pts.map(([x, z]) => [x, z] as P2), h, bevel).rotateX(Math.PI / 2).translate(0, h / 2, 0);
/** 층마다 윤곽(x 앞, z 옆)·높이·배율을 준 깎인 덩어리 */
export function hull(rings: Array<[P2[], number, number?]>): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const [ring, y, k = 1] of rings) for (const [x, z] of ring) pts.push(V(x * k, y, z * k));
  const geo = new ConvexGeometry(pts); geo.computeVertexNormals(); return geo;
}
/** 점들을 감싼 깎인 덩어리 */
export function blob(pts: Array<[number, number, number]>): THREE.BufferGeometry {
  const geo = new ConvexGeometry(pts.map(([x, y, z]) => V(x, y, z))); geo.computeVertexNormals(); return geo;
}
/** a→b 사이에 눕힌 판: 윤곽 u(0~1 길이 비율)·v(up 쪽 두께), 폭 w 는 길이·up 에 수직인 방향 */
export function strut(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material, up: THREE.Vector3, bevel = 0.025): THREE.Mesh {
  const d = b.clone().sub(a), len = d.length(), ax = d.normalize();
  let Y = up.clone().addScaledVector(ax, -up.dot(ax));
  if (Y.lengthSq() < 1e-6) { const alt = Math.abs(ax.y) < 0.9 ? AY : AX; Y = alt.clone().addScaledVector(ax, -alt.dot(ax)); }
  Y.normalize();
  const Zb = ax.clone().cross(Y);
  const o = mesh(prism(pts.map(([u, v]) => [u * len, v] as P2), w, bevel), m);
  o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, Y, Zb)); g.add(o); return o;
}
/** a→b 를 잇는 둥근 대롱 */
export function rod(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material, seg = 8, glow = false): THREE.Mesh {
  const d = b.clone().sub(a), o = (glow ? lit : mesh)(new THREE.CylinderGeometry(r1, r0, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(AY, d.normalize()); g.add(o); return o;
}
/** 빛나는 이음줄: a→b 를 잇는 가는 막대 */
export function seam(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): void {
  const d = b.clone().sub(a), o = lit(new THREE.BoxGeometry(r, d.length(), r), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(AY, d.normalize()); g.add(o);
}
/** 축 n 둘레의 고리 */
export function ring(g: THREE.Object3D, p: THREE.Vector3, n: THREE.Vector3, r: number, m: THREE.Material, t = 0.022, seg = 12): THREE.Mesh {
  const o = lit(new THREE.TorusGeometry(r, t, 3, seg), m); o.position.copy(p); o.quaternion.setFromUnitVectors(AZ, n.clone().normalize()); g.add(o); return o;
}
/** 점 p 에 놓고 축 n 쪽으로 세운 도형 */
export function aim(o: THREE.Object3D, p: THREE.Vector3, n: THREE.Vector3): THREE.Object3D {
  o.position.copy(p); o.quaternion.setFromUnitVectors(AY, n.clone().normalize()); return o;
}
/** 두 마디 관절 풀이: 뿌리·끝 사이 관절 자리 (pole 쪽으로 굽는다) */
export function joint(a: THREE.Vector3, c: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3): THREE.Vector3 {
  const d = c.clone().sub(a), dist = THREE.MathUtils.clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3), n = d.normalize();
  const x = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  return a.clone().addScaledVector(n, x).addScaledVector(p, h);
}
/** 딛는 걸음: duty 동안 발이 땅에 붙어 뒤로 밀리고, 나머지 동안 들려 앞으로 간다. [앞뒤, 들림] (서 있으면 0)
 *  한 주기에 몸이 나아가는 거리 = stride / duty (knightModel 의 KNIGHT_STRIDE, 없으면 병종 공용 값과 같아야 한다) */
export function step(ph: number, off: number, stride: number, lift: number, duty: number): [number, number] {
  if (ph < 0 || ph >= 1) return [0, 0];
  const p = (((ph + off) % 1) + 1) % 1;
  if (p < duty) return [stride * (0.5 - p / duty), 0];
  const q = (p - duty) / (1 - duty);
  return [stride * (-0.5 + (1 - Math.cos(Math.PI * q)) / 2), lift * Math.sin(Math.PI * q)];
}
/** 끝을 조금씩 떼어 놓은 마디 (마디 사이 틈) → 실제 양 끝 */
export function cut(a: THREE.Vector3, b: THREE.Vector3, gap: number): [THREE.Vector3, THREE.Vector3] {
  const t = Math.min(0.3, gap / a.distanceTo(b));
  return [a.clone().lerp(b, t), a.clone().lerp(b, 1 - t)];
}
/** 끝이 좁아지는 다리 마디 윤곽 (u 0~1, v 위아래 반폭) */
const SEG: P2[] = [[0, 0.55], [0.15, 1], [0.8, 0.8], [1, 0.4], [1, -0.4], [0.8, -0.8], [0.15, -0.9], [0, -0.5]];
export const seg = (w: number, k = 1): P2[] => SEG.map(([u, v]) => [u, v * w * (v > 0 ? 1 : k)] as P2);
/** 뿌리 r0 에서 끝 r1 로 가늘어지는 마디 윤곽 */
export const taper = (r0: number, r1: number): P2[] => [[0, r0 * 0.7], [0.1, r0], [0.9, r1], [1, r1 * 0.7], [1, -r1 * 0.7], [0.9, -r1], [0.1, -r0], [0, -r0 * 0.7]];
