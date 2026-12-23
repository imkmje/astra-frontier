/** 단단한 부품 모양: 칼날·대롱·가시·고리 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type P3 = [number, number, number];
const v = (p: P3) => new THREE.Vector3(...p);
export const M = (at: P3, rot: P3 = [0, 0, 0], k: number | P3 = 1): THREE.Matrix4 => new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Array.isArray(k) ? v(k) : new THREE.Vector3(k, k, k));
export const soft = (w: number, h: number, d: number, r = 0.01, seg = 2): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * 0.45, h * 0.45, d * 0.45));
export const ball = (x: number, y = x, z = x, n = 18): THREE.BufferGeometry => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(x, y, z);
/** 모난 돌 조각 */
export function chunk(r: number, seed = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const k = r * (0.86 + 0.2 * Math.sin(p.x * 3.1 + seed) * Math.sin(p.y * 2.7 + seed * 2.3) + 0.12 * Math.sin(p.z * 4.3 + seed * 1.7)); P.setXYZ(i, p.x * k * 1.15, p.y * k * 0.62, p.z * k); }
  g.computeVertexNormals(); return g;
}
export const ring = (r: number, w: number, n = 40, arc = Math.PI * 2, sides = 8): THREE.BufferGeometry => new THREE.TorusGeometry(r, w, sides, n, arc);
/** 옆모습 [반지름, 높이] 을 돌려 깎기 */
export const turn = (p: Array<[number, number]>, n = 24, crease = 0.6): THREE.BufferGeometry => toCreasedNormals(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n), crease);

/** 단면을 길을 따라 밀기. sec: 단면 모양(둘레 점들, 크기 1), size: 자리마다 [옆, 앞뒤] 배율, up: 단면의 위쪽 */
export function sweep(path: P3[], size: Array<[number, number]>, o: { seg?: number; sec?: Array<[number, number]>; up?: P3; crease?: number; twist?: number } = {}): THREE.BufferGeometry {
  const C = path.length > 2 ? new THREE.CatmullRomCurve3(path.map(v)) : new THREE.LineCurve3(v(path[0]), v(path[1])), seg = o.seg ?? 16, sec = o.sec ?? Array.from({ length: 10 }, (_, i): [number, number] => [Math.cos(i / 10 * Math.PI * 2), Math.sin(i / 10 * Math.PI * 2)]), n = sec.length;
  const pos: number[] = [], ix: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3(), up = v(o.up ?? [0, 1, 0.001]), x = new THREE.Vector3(), y = new THREE.Vector3();
  const at = (u: number): [number, number] => { const f = u * (size.length - 1), i = Math.min(size.length - 2, Math.floor(f)), k = f - i; if (size.length === 1) return size[0]; const s = k * k * (3 - 2 * k) * 0.5 + k * 0.5; return [size[i][0] + (size[i + 1][0] - size[i][0]) * s, size[i][1] + (size[i + 1][1] - size[i][1]) * s]; };
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; C.getPoint(u, p); C.getTangent(u, t); x.crossVectors(up, t).normalize(); y.crossVectors(t, x).normalize(); const [w, h] = at(u), a = (o.twist ?? 0) * u, c = Math.cos(a), s = Math.sin(a);
    for (const [sx, sy] of sec) { const q = sx * w, r = sy * h; pos.push(...p.clone().addScaledVector(x, q * c - r * s).addScaledVector(y, q * s + r * c).toArray()); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (let j = 1; j < n - 1; j++) { ix.push(0, j + 1, j); const e = seg * n; ix.push(e, e + j, e + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); return toCreasedNormals(g, o.crease ?? 0.7);
}
/** 뾰족한 가시: 밑에서 끝까지 가늘어진다 */
export const spike = (path: P3[], r: number, flat = 1, seg = 10): THREE.BufferGeometry => sweep(path, [[r, r * flat], [r * 0.72, r * 0.72 * flat], [r * 0.4, r * 0.4 * flat], [r * 0.02, r * 0.02 * flat]], { seg });
/** 칼날 (앞 +z, 폭 x): [z, 반폭, 반두께] 를 이은 마름모 단면. 가운데 홈이 팬다 */
export function blade(p: Array<[number, number, number]>, fuller = 0.3): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [], f = fuller; // 둘레 8점: 날 · 어깨 · 홈 가장자리
  for (const [z, w, t] of p) for (const [x, y] of [[1, 0], [0.62, 0.8], [f, 1], [0, 0.55], [-f, 1], [-0.62, 0.8], [-1, 0], [-0.62, -0.8], [-f, -1], [0, -0.55], [f, -1], [0.62, -0.8]]) pos.push(x * w, y * t, z);
  const n = 12; for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (let j = 1; j < n - 1; j++) { ix.push(0, j + 1, j); const e = (p.length - 1) * n; ix.push(e, e + j, e + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); return toCreasedNormals(g, 0.35);
}
