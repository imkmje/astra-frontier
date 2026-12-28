/**
 * 폭풍족 공용 재료와 부품 (5.190). 구릿빛 장비 · 바랜 돛천 · 짙은 가죽. 푸른빛은 전기에만 쓴다.
 * 병력(models/tamar.ts …) · 방어 시설(defenseModels.ts) · 기지(field/bases.ts)가 함께 쓴다.
 */
import * as THREE from 'three';
import { glowMat } from './frontierModels';
import { hull, kitMat, lit, mesh, type P2 } from './shapeKit';
import { TAU, V } from './trooperKit';

const std = (hex: number, r: number, m: number, em = 0, ei = 0) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei, flatShading: true }));
export function stormMats() {
  const sail = std(0xd8c49a, 0.92, 0, 0x2a2010, 0.35); sail.side = THREE.DoubleSide;
  const sail2 = std(0xa8492e, 0.9, 0, 0x2a0c06, 0.35); sail2.side = THREE.DoubleSide;
  return {
    copper: std(0xc27a42, 0.36, 0.72, 0x3a1a08, 0.45), copper2: std(0x8a5430, 0.45, 0.7, 0x1c0c04, 0.4), patina: std(0x5c9a8a, 0.7, 0.3),
    leather: std(0x4a3426, 0.82, 0.05), leather2: std(0x2c211b, 0.85, 0.05), cloth: std(0x5a6b78, 0.85, 0.02), cloth2: std(0x3b4752, 0.88, 0.02),
    sail, sail2, wood: std(0x6e4a30, 0.85, 0), wood2: std(0x4c3220, 0.88, 0), rope: std(0xc9b285, 0.95, 0),
    iron: std(0x4d545b, 0.45, 0.7), skin: std(0x9a6a48, 0.75, 0), hair: std(0x2a1f1a, 0.9, 0), bone: std(0xe6dcc6, 0.7, 0),
    volt: kitMat(glowMat(0x6fc4ff, 1.7)), spark: kitMat(glowMat(0xd8f2ff, 2.6)),
  };
}
export type StormMats = ReturnType<typeof stormMats>;
type G3 = THREE.Object3D;

/** 구리 줄을 감은 토막: y0 부터 위로 n 바퀴. 가운데에 푸른 심이 비친다 */
export function coil(p: G3, m: StormMats, x: number, y0: number, z: number, r: number, n: number, gap: number, wire = r * 0.26): void {
  for (let i = 0; i < n; i++) p.add(mesh(new THREE.TorusGeometry(r, wire, 4, 10).rotateX(Math.PI / 2), m.copper, x, y0 + i * gap, z));
  p.add(lit(new THREE.CylinderGeometry(r * 0.62, r * 0.62, n * gap, 7), m.volt, x, y0 + (n - 1) * gap / 2, z));
}
/** 전기를 담은 유리병: 구리 받침 · 푸른 속 · 구리 마개 · 꼭대기 구슬. 밑이 원점 */
export function jar(p: G3, m: StormMats, x: number, y: number, z: number, r: number, h: number): void {
  p.add(mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.15, h * 0.2, 9), m.copper2, x, y + h * 0.1, z));
  p.add(lit(new THREE.CylinderGeometry(r * 0.9, r * 0.95, h * 0.58, 9), m.volt, x, y + h * 0.48, z));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; p.add(mesh(new THREE.BoxGeometry(r * 0.16, h * 0.62, r * 0.16), m.copper, x + Math.cos(a) * r, y + h * 0.48, z + Math.sin(a) * r)); }
  p.add(mesh(new THREE.CylinderGeometry(r * 0.5, r * 1.05, h * 0.16, 9), m.copper, x, y + h * 0.84, z));
  p.add(lit(new THREE.SphereGeometry(r * 0.3, 7, 5), m.spark, x, y + h * 1.0, z));
}
/** 바람을 품은 돛 조각: 꼭짓점 넷(a 위앞 · b 위뒤 · c 아래뒤 · d 아래앞)을 잇고 가운데가 bulge 만큼 부푼다. 큰 천에 덧댄 띠는 vr 로 큰 천의 어느 높이인지 알려 같이 부풀게 한다. 부품 수는 늘 같다 */
export function sailCloth(p: G3, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, bulge: THREE.Vector3, nu = 5, nv = 5, vr: [number, number] = [0, 1]): THREE.Mesh {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, t = a.clone().lerp(b, u), w = d.clone().lerp(c, u), q = t.lerp(w, v), k = Math.sin(u * Math.PI) ** 0.7 * Math.sin(Math.min(1, (vr[0] + (vr[1] - vr[0]) * v) * 0.85 + 0.12) * Math.PI) ** 0.8;
    q.addScaledVector(bulge, k); pos.push(q.x, q.y, q.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; idx.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i], pos[i + 1]])), 2)); g.setIndex(idx); g.computeVertexNormals();
  const o = mesh(g, mat); p.add(o); return o;
}
/** 어깨에 두른 짧은 돛 망토: 바람에 뒤로 날린다. sway 0~1 로 나부낌 */
export function sailCape(up: G3, m: StormMats, y: number, w: number, len: number, back: number, sway: number): void {
  const a = V(-0.08, y, -w), b = V(-0.08, y, w), fl = back + sway * 0.1, c = V(-0.12 - fl, y - len, w * 1.25), d = V(-0.12 - fl, y - len, -w * 1.25);
  sailCloth(up, m.sail, a, b, c, d, V(-0.13 - sway * 0.05, -0.02, 0));
  const lo = (t: number) => [a.clone().lerp(d, t), b.clone().lerp(c, t)] as const, [e, f] = lo(0.74), [h, i] = lo(0.92);
  const o = V(-0.02, 0, 0);
  sailCloth(up, m.sail2, e.add(o), f.add(o), i.add(o), h.add(o), V(-0.13 - sway * 0.05, -0.02, 0), 5, 1, [0.74, 0.92]);
}
/** 넓은 허리띠와 늘어진 끝자락 */
export function sash(up: G3, m: StormMats, y: number, rx: number, rz: number, sway: number): void {
  up.add(mesh(new THREE.TorusGeometry(1, 0.2, 4, 12).rotateX(Math.PI / 2).scale(rx, 0.26, rz), m.sail2, 0, y, 0));
  const t = mesh(hull([[[[0.02, 0.05], [-0.02, 0.05], [-0.02, -0.05], [0.02, -0.05]] as P2[], 0], [[[0.02, 0.075], [-0.02, 0.075], [-0.02, -0.075], [0.02, -0.075]] as P2[], -0.34]]), m.sail2, rx * 0.72, y, rz * 0.62);
  t.rotation.z = sway; up.add(t);
}
