/** 사람 얼굴: 다듬은 얼굴 자료(faceData.ts)를 풀어 살갗·입술·눈·눈썹·머리카락을 입힌다 */
import * as THREE from 'three';
import { ball, M, sweep } from './bits';
import { ramp, type Forge } from './forge';
import type { GRIDA_FACE } from './faceData';

type P3 = [number, number, number];
type Mat = THREE.Material;
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
export interface FaceLook { skin: Mat; hair: Mat; lock: Mat; white: Mat; iris: Mat; pupil: Mat }
/** 머리카락 단면: 골이 여섯 난 둥근 모양 */
export const RIB = Array.from({ length: 12 }, (_, j): [number, number] => { const a = j / 12 * Math.PI * 2, r = j % 2 ? 0.84 : 1.1; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** at: 두 눈 가운데의 자리, k: 배율, knot: 머리카락을 모아 묶는 곳 (눈 기준) */
export function faceOf(f: Forge, D: typeof GRIDA_FACE, L: FaceLook, at: P3, k: number, knot: P3): void {
  const half = new Int16Array(bytes(D.pos)), quad = new Uint16Array(bytes(D.quad)), lip = new Uint8Array(bytes(D.lip)), n = half.length / 3, P: number[] = [], C: number[] = [], back: number[] = [], ix: number[] = [];
  for (let i = 0; i < n; i++) P.push(half[i * 3] * D.step, half[i * 3 + 1] * D.step, half[i * 3 + 2] * D.step);
  for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3]) < 2e-5) back.push(i); else { back.push(P.length / 3); P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } }
  for (let i = 0; i < quad.length; i += 4) { const [a, b, c, d] = [quad[i], quad[i + 1], quad[i + 2], quad[i + 3]]; ix.push(a, b, c, a, c, d); const [p, q, r, s] = [back[a], back[b], back[c], back[d]]; ix.push(p, r, q, p, s, r); }
  const N = P.length / 3, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(ix); geo.computeVertexNormals(); const nor = geo.attributes.normal.array as Float32Array;
  const lipOf = new Float32Array(N); for (let i = 0; i < n; i++) lipOf[i] = lipOf[back[i]] = lip[i] / 255;
  const g = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((Math.abs(x) - cx) / u) ** 2) - (((y - cy) / v) ** 2));
  // 살갗의 빛깔: 입술, 볼과 코끝의 붉은 기, 눈가의 그늘
  for (let i = 0; i < N; i++) { const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], front = ramp(-0.03, 0.01, z), r = front * (0.75 * g(x, y, 0.036, -0.035, 0.016, 0.016) + 0.55 * g(x, y, 0, -0.04, 0.012, 0.01)), s = front * (0.3 * g(x, y, 0.03, 0.002, 0.02, 0.012)), m = lipOf[i]; C.push(1 - s * 0.55 - m * 0.16, 1 - r * 0.24 - s * 0.8 - m * 0.52, 1 - r * 0.24 - s * 0.75 - m * 0.46); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const X = M(at, [0, 0, 0], k), put = (q: THREE.BufferGeometry, m: Mat, d?: THREE.Matrix4) => f.part(q, m, 'Head', d ? X.clone().multiply(d) : X); put(geo, L.skin);
  // 눈알: 홍채와 눈동자는 둥근 덮개
  const [ex, ey, ez, er] = D.eye; for (const s of [1, -1]) { const E = (yaw = 0) => M([s * ex, ey, ez], [0.04, yaw + s * 0.02, 0]); put(ball(er * 0.985, er * 0.985, er * 0.985, 24), L.white, E()); put(new THREE.SphereGeometry(er * 1.004, 24, 6, 0, Math.PI * 2, 0, 0.41).rotateX(Math.PI / 2), L.iris, E()); put(new THREE.SphereGeometry(er * 1.012, 18, 4, 0, Math.PI * 2, 0, 0.17).rotateX(Math.PI / 2), L.pupil, E()); }
  // 겉면까지의 거리: 머리 한가운데에서 그쪽으로 가장 가까운 점 넷을 섞는다
  const c0 = new THREE.Vector3(0, 0.02, -0.065), dirs = Array.from({ length: N }, (_, i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(c0)), len = dirs.map((d) => d.length()); dirs.forEach((d) => d.normalize());
  const on = (d: THREE.Vector3, lift: number): P3 => { const best: Array<[number, number]> = []; for (let i = 0; i < N; i++) { const q = d.dot(dirs[i]); if (best.length < 4 || q > best[3][0]) { best.push([q, len[i]]); best.sort((a, b) => b[0] - a[0]); if (best.length > 4) best.pop(); } } let w = 0, r = 0; for (const [q, l] of best) { const e = 1 / (1.00001 - q); w += e; r += l * e; } return c0.clone().addScaledVector(d, r / w + lift).toArray() as P3; };
  const face: number[] = []; for (let i = 0; i < ix.length; i += 3) if (nor[ix[i] * 3 + 2] > 0 && P[ix[i] * 3 + 2] > -0.05 && Math.abs(P[ix[i] * 3 + 1] - 0.015) < 0.03) face.push(ix[i], ix[i + 1], ix[i + 2]);
  const front = (x: number, y: number, lift: number): P3 => { let z = -0.05; for (let i = 0; i < face.length; i += 3) { const [a, b, c] = [face[i] * 3, face[i + 1] * 3, face[i + 2] * 3], d = (P[b + 1] - P[c + 1]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 1] - P[c + 1]); if (Math.abs(d) < 1e-12) continue; const u = ((P[b + 1] - P[c + 1]) * (x - P[c]) + (P[c] - P[b]) * (y - P[c + 1])) / d, v = ((P[c + 1] - P[a + 1]) * (x - P[c]) + (P[a] - P[c]) * (y - P[c + 1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2]); } return [x, y, z + lift]; };
  // 속눈썹: 윗눈꺼풀 끝을 찾아 짙은 선을 두른다
  const lid: P3[] = []; for (let j = 0; j <= 8; j++) { const x = ex - 0.0122 + j * 0.00315; for (let y = 0.013; y > -0.004; y -= 0.0004) { const d2 = er * er - (x - ex) ** 2 - (y - ey) ** 2; if (d2 > 0 && front(x, y, 0)[2] < ez + Math.sqrt(d2)) { lid.push([x, y + 0.0003, ez + Math.sqrt(d2) + 0.0009]); break; } } }
  if (lid.length > 3) for (const s of [1, -1]) put(sweep([...lid, [lid[lid.length - 1][0] + 0.0028, lid[lid.length - 1][1] + 0.0002, lid[lid.length - 1][2] - 0.0012] as P3].map((q): P3 => [q[0] * s, q[1], q[2]]), [[0.0003, 0.0004], [0.001, 0.0009], [0.0012, 0.0011], [0.0004, 0.0004]], { seg: 14 }), L.pupil);
  // 눈썹: 짧은 털을 겹쳐서
  for (const s of [1, -1]) for (let i = 0; i < 15; i++) { const t = i / 14, x = 0.0125 + t * 0.036, y = 0.0158 + 0.008 * Math.sin(t * 2.2) - 0.0035 * t; put(sweep([front(s * x, y - 0.0022, 0.0004), front(s * (x + 0.005), y + 0.0006, 0.0012), front(s * (x + 0.011), y + 0.0004, 0.0002)], [[0.0013, 0.0009], [0.0015, 0.001], [0.0003, 0.0003]], { seg: 5 }), L.lock); }
  // 머리 가죽: 머리선 뒤쪽 겉면을 조금 부풀린다
  const line = (z: number) => (z > 0.02 ? 0.056 + (z - 0.02) * 0.35 : z > -0.012 ? 0.026 + (z + 0.012) * 0.94 : z > -0.038 ? -0.006 + (z + 0.038) * 1.23 : z > -0.08 ? 0.016 : 0.016 - ramp(-0.08, -0.105, z) * 0.095), q = new THREE.BufferGeometry(), hp = P.slice(), keep: number[] = [];
  for (let i = 0; i < N; i++) { const h = P[i * 3 + 1] - line(P[i * 3 + 2]), up = -0.0015 + 0.006 * ramp(-0.001, 0.02, h); for (let c = 0; c < 3; c++) hp[i * 3 + c] += nor[i * 3 + c] * (up + 0.003 * ramp(0.01, 0.05, h)); } for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].some((c) => { const j = ix[i + c]; return P[j * 3 + 1] > line(P[j * 3 + 2]) - 0.001; })) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  q.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); q.setIndex(keep); q.computeVertexNormals(); put(q, L.hair);
  // 뒤로 빗어 넘긴 결: 머리선에서 묶은 자리까지
  const K = new THREE.Vector3(...knot).sub(c0).normalize(); for (let i = 0; i < 46; i++) { const a = -2.02 + i / 45 * 4.04, z = -0.065 + Math.cos(a) * 0.108, y = line(Math.min(0.045, z)) + 0.003 + ((i * 11) % 7 - 3) * 0.0007, d0 = new THREE.Vector3(Math.sin(a) * 0.076, y, z).sub(c0).normalize(), jit = (i * 7 % 5) * 0.0007, over = new THREE.Vector3(Math.sin(a) * 0.55, 1, -0.05 - Math.abs(Math.sin(a)) * 0.35).normalize(), pt = (t: number) => { const u = d0.clone().multiplyScalar((1 - t) ** 2).addScaledVector(over, 1.5 * t * (1 - t)).addScaledVector(K, t * t).normalize(); return on(u, 0.0002 + (0.0055 + jit) * ramp(0, 0.2, t) + 0.003 * Math.sin(Math.min(1, t * 1.25) * Math.PI)); };
    put(sweep([0, 0.12, 0.28, 0.46, 0.64, 0.82, 1].map(pt), [[0.0045, 0.0009], [0.0082, 0.0026], [0.0094, 0.003], [0.0082, 0.003], [0.0045, 0.003]], { seg: 20, sec: RIB }), i % 3 === 1 ? L.lock : L.hair); }
  // 관자놀이에서 흘러내린 잔머리
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const a = i * 0.0045, w = s * (0.0725 + (i % 2) * 0.003), low = -0.052 - (i * 5 % 4) * 0.011; put(sweep([[s * 0.058, 0.05 - a * 0.6, 0.006 - a], [s * 0.071, 0.03 - a, 0.006 - a * 1.4], [w, -0.002, -0.001 - a * 1.3], [w - s * 0.001, low * 0.6, 0.001 - a], [w - s * 0.008, low, 0.009 - a]], [[0.0022, 0.0018], [0.0034, 0.0026], [0.003, 0.0024], [0.0022, 0.0018], [0.0004, 0.0004]], { seg: 14, sec: RIB }), i % 2 ? L.lock : L.hair); }
}
