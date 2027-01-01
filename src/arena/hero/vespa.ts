/** 베스파: 기생 군락의 여왕. 짧고 비대칭인 검은 단발, 창백한 얼굴, 갑각질 검은 옷과 높은 깃. 목에서 깃·가슴·팔로 분홍 신경이 흐르고, 오른 팔뚝에는 독침 꼬리가 달린 기생체가 감겨 있다 */
import { press } from './hew';
import * as THREE from 'three';
import { ball, M, ring, spike, sweep } from './bits';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { GRIDA_FACE } from './faceData';
import { paint, type Look } from './paint';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

type P3 = [number, number, number];
type Mat = THREE.Material;
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const mix = (a: number, b: number, t: number) => a + (b - a) * t, V = (p: P3) => new THREE.Vector3(...p);

/* ───────────── 얼굴과 머리카락 ───────────── */
interface HeadLook { skin: Mat; brow: Mat; hair: Mat; lock: Mat; white: Mat; iris: Mat; pupil: Mat }
/** 단발의 겉모양: 머리통을 감싼 알. 자리는 두 눈 가운데 기준 */
const HC: P3 = [0, 0.02, -0.066], HR = (z: number): P3 => [0.0865, 0.097, z > 0 ? 0.099 : 0.106];
/** 머리카락 한 올이 지나는 길. side: 1 왼쪽(길게 내려와 볼을 덮는다) · -1 오른쪽(귀 뒤로 넘겨 짧다), u: 앞 0 → 뒤통수 1, v: 가르마 0 → 끝 1 */
function strand(side: 1 | -1, u: number, v: number, lift: number, cutBy = 0, from?: P3): P3 {
  const w = Math.min(1, u * 1.35), root = (from ? V(from) : new THREE.Vector3(mix(-0.027, -0.01, w), mix(0.064, 0.112, w), mix(0.022, -0.085, w))).sub(V(HC));
  const az = side > 0 ? mix(0.86, PI + 0.05, u ** 0.92) : -mix(1.86, PI + 0.05, u), low = (side > 0 ? mix(-0.122, -0.094, ramp(0, 0.75, u)) : mix(-0.092, -0.094, u)) + cutBy, lat = side > 0 ? 0.12 : 0.16;
  const r0 = HR(root.z), d0 = new THREE.Vector3(root.x / r0[0], root.y / r0[1], root.z / r0[2]).normalize(), d1 = new THREE.Vector3(Math.sin(az), lat, Math.cos(az)).normalize();
  const VT = 0.56, t = Math.min(1, v / VT), om = Math.acos(Math.min(1, Math.max(-1, d0.dot(d1)))), so = Math.sin(om) || 1, d = d0.clone().multiplyScalar(Math.sin((1 - t) * om) / so).addScaledVector(d1, Math.sin(t * om) / so), R = HR(d.z), tuck = ramp(0.16, 0, u) * (side < 0 ? 0.075 : 0.045) + (from ? 0.07 * (1 - t) ** 2 : 0), puff = 1 + 0.035 * ramp(0, 0.25, t) + 0.08 * Math.sin(t * PI) - tuck * (1 - 0.6 * ramp(0.7, 1, t)) + lift / 0.095;
  const p: P3 = [HC[0] + d.x * R[0] * puff, HC[1] + d.y * R[1] * puff, HC[2] + d.z * R[2] * puff];
  if (v > VT) { const f = (v - VT) / (1 - VT), y = mix(p[1], low, f), full = side > 0 ? 0.2 : 0.3, out = 1 + full * Math.sin(Math.min(1, f * 1.35) * PI * 0.5) - (full + 0.06) * f ** 2.6; p[0] = HC[0] + (p[0] - HC[0]) * out; p[2] = HC[2] + (p[2] - HC[2]) * out + (side > 0 ? 0.016 * f * ramp(0.25, 0, u) : 0); p[1] = y; }
  return p;
}
/** 법선을 머리통 바깥쪽으로 눕힌다: 올마다 편 색 테두리 빛이 맺히지 않고 한 덩이로 윤이 난다 */
function calm(q: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  if (!q.attributes.normal) q.computeVertexNormals(); const P = q.attributes.position, N = q.attributes.normal as THREE.BufferAttribute, n = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const R = HR(P.getZ(i) - HC[2]); o.set((P.getX(i) - HC[0]) / R[0], Math.max(0, P.getY(i) - HC[1]) / R[1], (P.getZ(i) - HC[2]) / R[2]).normalize(); n.fromBufferAttribute(N, i).lerp(o, k).normalize(); N.setXYZ(i, n.x, n.y, n.z); }
  return q;
}
const FLAT: Array<[number, number]> = [[1, 0], [0.6, 0.8], [0.1, 0.72], [-0.4, 1], [-1, 0], [-0.3, -0.8], [0.3, -0.8]];
/** at: 두 눈 가운데, k: 배율. 다듬은 얼굴 자료를 갸름하고 차가운 얼굴로 고친다 */
function headOf(f: Forge, L: HeadLook, at: P3, k: number): void {
  const D = GRIDA_FACE, half = new Int16Array(bytes(D.pos)), quad = new Uint16Array(bytes(D.quad)), lip = new Uint8Array(bytes(D.lip)), n = half.length / 3, P: number[] = [], back: number[] = [], ix: number[] = [], [ex, ey, ez, er] = D.eye;
  for (let i = 0; i < n; i++) P.push(half[i * 3] * D.step, half[i * 3 + 1] * D.step, half[i * 3 + 2] * D.step);
  for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3]) < 2e-5) back.push(i); else { back.push(P.length / 3); P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } }
  for (let i = 0; i < quad.length; i += 4) { const [a, b, c, d] = [quad[i], quad[i + 1], quad[i + 2], quad[i + 3]]; ix.push(a, b, c, a, c, d); const [p, q, r, s] = [back[a], back[b], back[c], back[d]]; ix.push(p, r, q, p, s, r); }
  const N = P.length / 3, lipOf = new Float32Array(N); for (let i = 0; i < n; i++) lipOf[i] = lipOf[back[i]] = lip[i] / 255;
  const g2 = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((Math.abs(x) - cx) / u) ** 2) - (((y - cy) / v) ** 2));
  // 갸름한 턱, 꺼진 볼, 솟은 광대, 도톰한 입술, 반쯤 내려앉은 눈꺼풀
  for (let i = 0; i < N; i++) { const o = i * 3, x = P[o], y = P[o + 1], z = P[o + 2], fr = ramp(-0.05, 0, z), jaw = ramp(-0.035, -0.085, y) * ramp(-0.09, -0.03, z);
    let X = x * (1 - 0.06 * jaw - 0.115 * ramp(-0.008, -0.062, y) * ramp(-0.118, -0.1, y) * ramp(-0.1, -0.055, z)), Y = y + (0.0052 * ramp(-0.064, -0.09, y) + 0.0022 * ramp(-0.04, -0.056, y)) * ramp(-0.125, -0.098, y) * ramp(-0.05, 0, z), Z = z + fr * (0.0022 * g2(x, y, 0.045, -0.018, 0.014, 0.009) - 0.0009 * g2(x, y, 0.043, -0.046, 0.013, 0.017) + 0.0004 * lipOf[i] - 0.0034 * g2(x, y, 0, -0.029, 0.0064, 0.009) + 0.0016 * g2(x, y, 0.0085, -0.0305, 0.0048, 0.0085) - 0.0014 * g2(x, y, 0, -0.02, 0.009, 0.012));
    if (Math.abs(x) < 0.02) X *= 1 - 0.05 * g2(x, y, 0, -0.032, 0.03, 0.013) * ramp(0.02, 0.035, z);
    Y += lipOf[i] * (-(y + 0.0605) * 0.2 + 0.0008 * ramp(0.008, 0.024, Math.abs(x))); // 입술은 얇게, 처진 입꼬리는 올린다
    const lid = Math.exp(-(((Math.abs(x) - ex) / 0.017) ** 2)) * ramp(0.0015, 0.0055, y) * ramp(0.02, 0.01, y) * fr; Y -= 0.0034 * lid;
    if (lid > 0.05) { const dx = Math.abs(X) - ex, dy = Y - ey, dz = Z - ez, r = Math.hypot(dx, dy, dz), m = er * 1.05; if (r < m && dz > 0) Z = ez + Math.sqrt(Math.max(0, m * m - dx * dx - dy * dy)); }
    { const nz = Z + 0.083, q = Math.hypot(X, nz), lim = 0.05 - 0.022 * ramp(-0.135, -0.155, y) + 0.05 * ramp(-0.112, -0.098, y); if (y < -0.098 && q > lim) { X *= lim / q; Z = -0.083 + nz * lim / q; } } // 목은 곧게: 어깨로 퍼지는 살은 깃 속에 감춘다
    P[o] = X; P[o + 1] = Y; P[o + 2] = Z; }
  // 볼과 입가의 주름을 고르게 편다: 눈·입술·콧구멍·귀는 그대로 두고 이웃한 점끼리 자리를 섞는다
  { const near: Set<number>[] = Array.from({ length: N }, () => new Set()); for (let i = 0; i < ix.length; i += 3) for (let c = 0; c < 3; c++) { near[ix[i + c]].add(ix[i + (c + 1) % 3]); near[ix[i + (c + 1) % 3]].add(ix[i + c]); }
    const soft = new Float32Array(N); for (let i = 0; i < N; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2]; soft[i] = (1 - Math.min(1, 1.4 * g2(x, y, ex, 0.004, 0.024, 0.014))) * (1 - ramp(0, 0.25, lipOf[i])) * (1 - Math.min(1, 1.7 * g2(x, y, 0, -0.02, 0.02, 0.026))) * (1 - 0.75 * g2(x, y, 0, -0.0615, 0.014, 0.006)) * (1 - ramp(0.058, 0.066, x) * ramp(-0.03, -0.045, z) * ramp(-0.06, -0.045, y)) * mix(0.06, 1, ramp(-0.088, -0.07, y)); }
    for (let t = 0; t < 34; t++) { const Q = P.slice(); for (let i = 0; i < N; i++) { if (soft[i] < 0.02 || near[i].size < 3) continue; for (let c = 0; c < 3; c++) { let m = 0; for (const j of near[i]) m += Q[j * 3 + c]; P[i * 3 + c] += (m / near[i].size - Q[i * 3 + c]) * 0.5 * soft[i]; } } } }
  { const cut: number[] = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].some((c) => P[ix[i + c] * 3 + 1] > -0.158)) cut.push(ix[i], ix[i + 1], ix[i + 2]); ix.splice(0, ix.length, ...cut); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(ix); geo.computeVertexNormals(); const nor = geo.attributes.normal.array as Float32Array;
  // 살갗: 핏기 없는 얼굴에 짙은 입술과 눈가의 그늘
  const C: number[] = []; for (let i = 0; i < N; i++) { const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], front = ramp(-0.03, 0.01, z), r = front * (0.4 * g2(x, y, 0.04, -0.03, 0.018, 0.016) + 0.3 * g2(x, y, 0, -0.036, 0.012, 0.01)), s = front * (0.85 * g2(x, y, 0.032, 0.0065, 0.02, 0.0075) + 0.5 * g2(x, y, 0.033, -0.0065, 0.017, 0.0045)), m = ramp(0.04, 0.5, lipOf[i]), nk = 0.25 * ramp(-0.1, -0.13, y); C.push(Math.max(0.05, 1 - s * 0.55 - m * 0.74 - nk), Math.max(0.05, 1 - r * 0.2 - s * 0.7 - m * 0.85 - nk), Math.max(0.05, 1 - r * 0.16 - s * 0.6 - m * 0.78 - nk)); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const X = M(at, [0, 0, 0], k), put = (q: THREE.BufferGeometry, m: Mat, d?: THREE.Matrix4) => f.part(q, m, 'Head', d ? X.clone().multiply(d) : X); put(geo, L.skin);
  for (const s of [1, -1]) { const E = () => M([s * ex, ey, ez], [0.02, s * 0.02, 0]); put(ball(er * 0.985, er * 0.985, er * 0.985, 24), L.white, E()); put(new THREE.SphereGeometry(er * 1.004, 24, 6, 0, PI * 2, 0, 0.42).rotateX(PI / 2), L.iris, E()); put(new THREE.SphereGeometry(er * 1.012, 18, 4, 0, PI * 2, 0, 0.16).rotateX(PI / 2), L.pupil, E()); }
  const tri: number[] = []; for (let i = 0; i < ix.length; i += 3) if (nor[ix[i] * 3 + 2] > 0 && P[ix[i] * 3 + 2] > -0.05 && Math.abs(P[ix[i] * 3 + 1] - 0.015) < 0.03) tri.push(ix[i], ix[i + 1], ix[i + 2]);
  const front = (x: number, y: number, lift: number): P3 => { let z = -0.05; for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3], d = (P[b + 1] - P[c + 1]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 1] - P[c + 1]); if (Math.abs(d) < 1e-12) continue; const u = ((P[b + 1] - P[c + 1]) * (x - P[c]) + (P[c] - P[b]) * (y - P[c + 1])) / d, v = ((P[c + 1] - P[a + 1]) * (x - P[c]) + (P[a] - P[c]) * (y - P[c + 1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2]); } if (z < -0.04) z = front(x * 0.97, y, 0)[2] - 0.001; return [x, y, z + lift]; };
  // 속눈썹: 윗눈꺼풀 끝을 따라 짙은 선, 눈꼬리에서 살짝 치켜든다
  const lid: P3[] = []; for (let j = 0; j <= 8; j++) { const x = ex - 0.0122 + j * 0.00315; for (let y = 0.013; y > -0.005; y -= 0.0004) { const d2 = er * er - (x - ex) ** 2 - (y - ey) ** 2; if (d2 > 0 && front(x, y, 0)[2] < ez + Math.sqrt(d2)) { lid.push([x, y + 0.0004, ez + Math.sqrt(d2) + 0.0011]); break; } } }
  if (lid.length > 3) { const e = lid[lid.length - 1]; for (const s of [1, -1]) put(sweep([...lid, [e[0] + 0.0035, e[1] + 0.0012, e[2] - 0.0014] as P3].map((q): P3 => [q[0] * s, q[1], q[2]]), [[0.0004, 0.0005], [0.0012, 0.0011], [0.0015, 0.0013], [0.0004, 0.0004]], { seg: 14 }), L.pupil); }
  // 눈썹: 미간에서 낮게 시작해 곧게 뻗다 꺾이는 짙은 털
  for (const s of [1, -1]) { const pts = Array.from({ length: 13 }, (_, i): P3 => { const t = i / 12, x = 0.0105 + t * 0.0385; return front(s * x, 0.0092 + 0.0054 * ramp(0, 0.75, t) - 0.0042 * ramp(0.7, 1.05, t), 0.0006); }), q = sweep(pts, [[0.0019, 0.0009], [0.0028, 0.0011], [0.0027, 0.0011], [0.0023, 0.001], [0.0014, 0.0008], [0.0003, 0.0003]], { seg: 24, up: [0, 0, 1], sec: FLAT }), A = q.attributes.normal as THREE.BufferAttribute; for (let j = 0; j < A.count; j++) A.setXYZ(j, 0, 0.05, 1); put(q, L.brow); }
  // 머리 가죽: 머리선 뒤쪽 겉면을 조금 부풀린다
  const line = (z: number) => (z > 0.02 ? 0.058 + (z - 0.02) * 0.35 : z > -0.012 ? 0.028 + (z + 0.012) * 0.94 : z > -0.038 ? -0.004 + (z + 0.038) * 1.23 : z > -0.08 ? 0.018 : 0.018 - ramp(-0.08, -0.105, z) * 0.095), cap = new THREE.BufferGeometry(), hp = P.slice(), keep: number[] = [];
  for (let i = 0; i < N; i++) { const h = P[i * 3 + 1] - line(P[i * 3 + 2]), up = -0.0015 + 0.006 * ramp(-0.001, 0.02, h); for (let c = 0; c < 3; c++) hp[i * 3 + c] += nor[i * 3 + c] * up; } for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].some((c) => { const j = ix[i + c]; return P[j * 3 + 1] > line(P[j * 3 + 2]) - 0.001; })) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  cap.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); cap.setIndex(keep); cap.computeVertexNormals(); put(calm(cap, 0.6), L.hair);
  // 단발: 바탕이 되는 껍질 위에 납작한 가닥을 겹친다. 끝은 들쭉날쭉 뾰족하다
  for (const s of [1, -1] as const) {
    const U = s > 0 ? 34 : 22, W = 20, pos: number[] = [], id: number[] = [], jag = (i: number) => 0.002 + 0.008 * Math.abs(Math.sin(i * 1.9 + s)); for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) pos.push(...strand(s, i / U, j / W, -0.0045, jag(i))); for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j, b = a + W + 1; id.push(a, b, a + 1, a + 1, b, b + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(id); q.computeVertexNormals(); put(calm(q, 1), L.hair);
    const cnt = s > 0 ? 45 : 26; for (let i = 0; i < cnt; i++) { const r = (e: number) => { const z = Math.sin(i * 91.7 + e * 37.3 + s * 5) * 4375.5; return z - Math.floor(z); }, u = Math.min(1, Math.max(0, (i + 0.4 * r(1)) / (cnt - 1))), lift = -0.002 + 0.0062 * r(2), low = -0.006 + 0.024 * r(3) * r(3), end = 0.92 + 0.08 * r(4), du = (r(5) - 0.5) * 0.05, w0 = 0.0062 + 0.0035 * r(6);
      const pts = Array.from({ length: 9 }, (_, j): P3 => { const v = 0.02 + (end - 0.02) * j / 8; return strand(s, Math.min(1, Math.max(0, u + du * v * v)), v, lift + 0.002 * Math.sin(v * 5 + i), low); }), c = pts[5], o = new THREE.Vector3(c[0] - HC[0], 0.02, c[2] - HC[2]).normalize();
      put(calm(sweep(pts, [[w0 * 0.55, 0.0012], [w0, 0.0024], [w0 * 1.1, 0.003], [w0 * 1.08, 0.0029], [w0 * 0.95, 0.0025], [0.0012, 0.0008]], { seg: 11, sec: FLAT, up: o.toArray() as P3 }), 0.72), i % 4 === 1 ? L.lock : L.hair); } }
  // 앞머리: 가르마에서 왼 이마를 비스듬히 가로질러 볼까지 흘러내린다. 끝이 층져 갈라진다
  const skinZ = (x: number, y: number) => { let w = 0, z = 0; for (let i = 0; i < N; i++) { if (nor[i * 3 + 2] < 0.05 || P[i * 3 + 2] < -0.06) continue; const e = Math.exp(-((P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2) / 3e-5); w += e; z += e * P[i * 3 + 2]; } return w > 1e-6 ? z / w : -0.03; };
  for (let i = 0; i < 17; i++) { const t = i / 16, q = (e: number) => { const z = Math.sin(i * 53.1 + e * 17.7) * 3571.3; return z - Math.floor(z); }, lift = 0.0065 + 0.004 * q(1), low = mix(-0.03, -0.1, t ** 0.7) - 0.02 * q(2), g = [[mix(-0.026, -0.018, t), mix(0.066, 0.1, t)], [mix(0.0, 0.026, t), mix(0.058, 0.092, t)], [mix(0.028, 0.056, t), mix(0.036, 0.06, t)], [mix(0.049, 0.069, t), mix(0.01, 0.02, t)], [mix(0.057, 0.074, t), mix(-0.02, -0.035, t)], [mix(0.052, 0.066, t), low]], c = new THREE.CatmullRomCurve3(g.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const pts = Array.from({ length: 10 }, (_, j): P3 => { const p = c.getPoint(j / 9), v = j / 9; return [p.x, p.y, Math.max(skinZ(Math.min(p.x, 0.064), Math.max(p.y, -0.07)), -0.03) + lift + 0.006 * Math.sin(v * PI)]; }), w = 0.0058 + 0.003 * q(3);
    put(calm(sweep(pts, [[w * 0.6, 0.0012], [w, 0.0024], [w * 1.05, 0.0028], [w * 0.9, 0.0025], [w * 0.7, 0.002], [0.0006, 0.0005]], { seg: 14, sec: FLAT, up: [0.35, 0.1, 1] }), 0.7), i % 4 === 1 ? L.lock : L.hair); }
  for (const s of [1, -1] as const) put(calm(sweep(Array.from({ length: 9 }, (_, j) => { const q = strand(s, j / 8 * 0.76, 0.03, -0.003); return q; }), [[0.007, 0.002], [0.009, 0.0025], [0.006, 0.002]], { seg: 16, sec: FLAT, up: [0, 1, 0.3] }), 1), L.hair); // 가르마 밑을 메운다
  // 삐져나온 잔가닥: 볼과 귀 앞, 뒤통수 끝
  for (const g of [[[-0.02, 0.074], [0.016, 0.06], [0.043, 0.032], [0.056, -0.002], [0.056, -0.035], [0.048, -0.062], [0.043, -0.07]], [[-0.052, 0.052], [-0.066, 0.034], [-0.071, 0.004], [-0.068, -0.024], [-0.06, -0.046], [-0.057, -0.05]]] as P2[][]) put(calm(sweep(g.map(([x, y]): P3 => [x, y, Math.max(-0.02, skinZ(x, y)) + 0.0055]), [[0.0012, 0.0006], [0.0024, 0.0009], [0.0018, 0.0008], [0.0002, 0.0002]], { seg: 14, sec: FLAT, up: [0, 0, 1] }), 0.5), L.hair);
  for (let i = 0; i < 9; i++) { const s = i % 3 === 2 ? 1 : -1, u = 0.1 + 0.1 * i; put(calm(sweep(Array.from({ length: 7 }, (_, j) => strand(s, u, 0.35 + 0.65 * j / 6, 0.006 + 0.004 * (j / 6) ** 2 * (1 + i % 3), -0.008 - 0.004 * (i % 2))), [[0.0012, 0.001], [0.0026, 0.0014], [0.002, 0.0012], [0.0003, 0.0003]], { seg: 9, sec: FLAT, up: [s, 0, 0.1] }), 0.7), L.hair); }
  // 오른 관자놀이에서 귀 위쪽을 덮으며 턱까지 층지게 떨어지는 가닥
  for (let i = 0; i < 11; i++) { const t = i / 10, z = mix(0.004, -0.05, t), from: P3 = [-mix(0.05, 0.072, t), line(z) + 0.018, z]; put(calm(sweep(Array.from({ length: 9 }, (_, j) => strand(-1, mix(-0.3, 0.06, t), 0.02 + 0.98 * j / 8, 0.002 + 0.0015 * (i % 3), 0.02 * (((i * 7) % 5) / 4) - 0.006, from)), [[0.004, 0.001], [0.0078, 0.0024], [0.008, 0.0026], [0.0062, 0.0022], [0.0006, 0.0005]], { seg: 9, sec: FLAT, up: [-1, 0.05, -0.1] }), 0.72), i % 4 === 1 ? L.lock : L.hair); }
  // 귀 위로 쓸어 넘긴 가닥
  for (let i = 0; i < 13; i++) { const t = i / 12, z = mix(0.019, -0.03, t), from: P3 = [-mix(0.034, 0.074, t ** 0.7), line(z) + 0.004, z], pts = Array.from({ length: 9 }, (_, j) => strand(-1, 0.02 + 0.1 * (1 - t) + 0.02 * (i % 3), 0.01 + 0.95 * j / 8, 0.001 + 0.0012 * (i % 3), 0.012 * ((i * 5) % 4) / 3, from)); put(calm(sweep(pts, [[0.005, 0.001], [0.0085, 0.0026], [0.0085, 0.003], [0.007, 0.0026], [0.0012, 0.0008]], { seg: 13, sec: FLAT, up: [-1, 0.05, -0.2] }), 0.72), i % 4 === 1 ? L.lock : L.hair); }
}

/* ───────────── 몸 ───────────── */
export function vespa(f: Forge, m: Mats): void {
  // 갑각 가죽: 검자줏빛, 윤은 낮게. 살빛: 기생체와 막. 신경: 분홍 빛줄
  const shell = m({ color: 0x2a1d24, kind: 'hide', rough: 0.6, freq: 26, bump: 1.1 }), rib = m({ color: 0x1b1318, kind: 'hide', rough: 0.72, freq: 120, bump: 1.1 }), under = m({ color: 0x17111a, kind: 'hide', rough: 0.68, freq: 95, bump: 1.5 }), edge = m({ color: 0x4a303b, kind: 'hide', rough: 0.55, freq: 60, bump: 0.9 }), seam = m({ color: 0x35232c, kind: 'hide', rough: 0.62, freq: 60, bump: 0.6 }), lining = m({ color: 0x4f1c35, kind: 'hide', rough: 0.7, freq: 70, bump: 1.4 });
  const flesh = m(FLESH), nerve = m({ color: 0xff3d97, kind: 'glow', glow: 1.55, pulse: 0.34 }), fine = m({ color: 0xc02d72, kind: 'glow', glow: 0.95, pulse: 0.3 }), node = m({ color: 0xff8cc8, kind: 'glow', glow: 3.2, pulse: 0.4 }), sac = m({ color: 0xff7fae, kind: 'glow', glow: 0.8, pulse: 0.3 }), grub = m({ color: 0xffc4d6, kind: 'glow', glow: 2.2, pulse: 0.45 });
  const skin = m({ color: 0xc69d8c, kind: 'stone', rough: 0.6, freq: 60, bump: 0.04 }), brow = m({ color: 0x0c0809, kind: 'hide', rough: 0.95, freq: 200, bump: 0 }), hair = m({ color: 0x080608, kind: 'steel', metal: 0, rough: 0.74, freq: 150, bump: 0.2 }), lock = m({ color: 0x140f12, kind: 'steel', metal: 0, rough: 0.66, freq: 150, bump: 0.2 }), white = m({ color: 0xd9d8d8, kind: 'steel', metal: 0, rough: 0.22, freq: 10, coat: 0.5 }), iris = m({ color: 0x93a3b0, kind: 'steel', metal: 0, rough: 0.12, freq: 10, coat: 1 }), pupil = m({ color: 0x08070a, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 });
  const T = { w: 0.0055, h: 0.0026, mat: edge }, P = { mat: shell, trim: T }; f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, kk = K.k, W = K.body.mean / 0.133, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]), n = g.at('neck_01'), H = g.at('Head'), py = g.at('pelvis').y;
  const on = (A: Axis, th: number, l: number, h: number, sx = 1): P3 => { const r = A.rad(th, l) + h, q = A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(th) * r).addScaledVector(A.z, Math.cos(th) * r); return [q.x * sx, q.y, q.z]; };
  /** 신경 한 줄기: 겉면 좌표의 길을 구불구불 따라가며 잔가지를 친다 */
  const web = (bone: string, at: (a: number, b: number) => P3, pts: P2[], r: number, twigs = 4, seed = 1, wob = 1) => {
    const C = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0))), N = Math.max(12, pts.length * 5), s = (u: number): P2 => { const p = C.getPoint(u), t = C.getTangent(u), w = wob * 0.006 * (Math.sin(u * 17 + seed) + 0.6 * Math.sin(u * 37 + seed * 2)) * Math.sin(u * PI) ** 0.5; return [p.x - t.y * w * 3, p.y + t.x * w]; };
    f.part(sweep(Array.from({ length: N + 1 }, (_, i) => at(...s(i / N))), [[r * 0.7, r * 0.7], [r, r], [r * 0.9, r * 0.9], [r * 0.35, r * 0.35]], { seg: N, sec: HEX }), nerve, bone);
    for (let i = 0; i < twigs; i++) { const u = (i + 0.5) / twigs * 0.9 + 0.04, p = s(u), t = C.getTangent(u), e = i % 2 ? 1 : -1, L = 0.03 + 0.022 * Math.abs(Math.sin(i * 3.1 + seed)), k = 1 / Math.max(0.05, K.body.mean); f.part(sweep([0, 0.3, 0.65, 1].map((q) => at(p[0] + (t.x * 0.5 * q * L - t.y * e * q * L * (1 + 0.3 * Math.sin(q * 5 + i))) * (Math.abs(t.x) > 1e-9 ? 1 : 1) * Math.min(k, 6), p[1] + t.y * 0.5 * q * L + t.x * e * q * L * 0.5 + 0.006 * Math.sin(q * 6 + i))), [[r * 0.55, r * 0.55], [r * 0.4, r * 0.4], [r * 0.12, r * 0.12]], { seg: 4, sec: HEX }), fine, bone); } };
  const HEX: Array<[number, number]> = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * PI * 2), Math.sin(i / 6 * PI * 2)]);
  // 가슴: 몸에 붙는 매끈한 갑각. 가운데에서 갈비처럼 골이 갈라진다
  const pec = (s: number, l: number) => { const a = Math.abs(s) / W, q = l / kk; return 0.033 * Math.exp(-(((a - 0.082) / 0.062) ** 2) - ((q - 0.435) / 0.068) ** 2); };
  K.chest({ ...P, th: 0.013, gap: 0.01, bulge: pec, grooves: [{ line: [[0.012, 0.56], [0.03, 0.45], [0.02, 0.34], [0.05, 0.255]], w: 0.002, d: 0.005, both: true }, { line: [[0.155, 0.5], [0.15, 0.4], [0.1, 0.345], [0.03, 0.33]], w: 0.002, d: 0.005, both: true }, { line: [[0.09, 0.57], [0.125, 0.5], [0.16, 0.44]], w: 0.002, d: 0.005, both: true }] });
  K.spine({ ...P, th: 0.013, gap: 0.01, grooves: [{ line: [[0, 0.58], [0, 0.18]], w: 0.0024, d: 0.005, mat: fine }, ...[0.28, 0.36, 0.44, 0.52].map((l) => ({ line: [[0.004, l], [0.06, l + 0.026], [0.13, l + 0.02]] as P2[], w: 0.002, d: 0.005, both: true }))] });
  // 허리: 곤충의 배처럼 좁은 마디가 겹친다
  f.plate({ on: K.body, mat: rib, th: 0.008, gap: 0.006, cell: 0.018, crease: 1.3, bulge: (_s, l) => 0.0055 * Math.abs(Math.sin(l / kk / 0.03 * PI)), out: F([[-K.back / W, 0.05], [K.back / W, 0.05], [K.back / W, 0.32], [-K.back / W, 0.32]]) });
  K.lames(4, { ...P, th: 0.009, gap: 0.021, trim: { ...T, w: 0.004 }, from: 0.235, step: 0.042, h: 0.056, w: 0.12 });
  // 골반: 앞뒤로 뾰족하게 내려온 덮개와 가는 띠
  f.plate({ on: K.body, mat: shell, th: 0.01, gap: 0.012, bone: 'pelvis', cell: 0.02, trim: T, out: F([[-K.back / W, 0.07], [K.back / W, 0.07], [K.back / W, 0.015], [0.3, 0.02], [0.2, 0.012], [0.12, -0.012], [0, -0.04], [-0.12, -0.012], [-0.2, 0.012], [-0.3, 0.02], [-K.back / W, 0.015]]) });
  f.part(sweep(Array.from({ length: 33 }, (_, i): P3 => { const a = i / 32 * PI * 2; return on(K.body, a, (0.068 - 0.02 * Math.cos(a) ** 2 * (Math.cos(a) > 0 ? 1 : 0)) * kk, 0.03); }), [[0.008, 0.008], [0.008, 0.008]], { seg: 48, sec: HEX }), edge, 'pelvis');
  // 유충 주머니: 허리에 매달린 막 속에서 유충 빛이 비친다
  const pouch = (p: P3, r: number, tilt: number, seed: number) => { const X = M(p, [0.08, 0, tilt]); f.part(ball(r * 0.92, r * 1.32, r * 0.86, 18).translate(0, -r * 1.15, 0), sac, 'pelvis', X); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + seed, w = r * 0.97; f.part(sweep([0, 0.18, 0.4, 0.65, 0.88, 1].map((u): P3 => { const h = Math.sin(Math.min(1, u * 1.02) * PI) ** 0.62, b = a + 0.35 * Math.sin(u * 4 + i); return [Math.sin(b) * h * w * 0.95, -u * r * 2.5 + r * 0.1, Math.cos(b) * h * w * 0.9]; }), [[r * 0.2, r * 0.13], [r * 0.12, r * 0.09], [r * 0.1, r * 0.08], [r * 0.16, r * 0.12]], { seg: 14, sec: HEX }), flesh, 'pelvis', X); }
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + seed, y = -r * (0.6 + 0.3 * i); f.part(ball(r * 0.17, r * 0.27, r * 0.17, 8), grub, 'pelvis', X.clone().multiply(M([Math.sin(a) * r * 0.82, y, Math.cos(a) * r * 0.76], [0.5, a, 0.6]))); } f.part(sweep([[0, r * 0.55, 0], [0, r * 0.1, 0], [0, -r * 0.12, 0]], [[r * 0.18, r * 0.18], [r * 0.3, r * 0.3], [r * 0.5, r * 0.48]], { seg: 6 }), flesh, 'pelvis', X); };
  pouch([0.188, py + 0.04, 0.05], 0.058, 0.16, 0.3); pouch([0.178, py + 0.04, -0.05], 0.036, 0.2, 1.4); pouch([-0.184, py + 0.035, -0.02], 0.04, -0.18, 2.2);
  // 목과 높은 깃: 앞이 깊게 트였다. 겉은 결이 진 가죽, 안은 짙은 살빛, 가장자리로 신경이 지난다
  f.part(sweep([[0, n.y - 0.035, n.z - 0.006], [0, n.y + 0.02, n.z + 0.003], [0, H.y - 0.055, H.z - 0.001]], [[0.045, 0.045], [0.05, 0.05], [0.04, 0.04]], { seg: 8, up: [0, 0, 1] }), skin, 'neck_01', undefined, 0.8);
  // 목둘레를 덮는 속깃: 살갗의 끝을 가린다
  { const pos: number[] = [], ix: number[] = [], A = 40, prof: P2[] = [[0.061, 0.014], [0.064, 0.02], [0.069, 0.019], [0.08, 0.006], [0.098, -0.014], [0.122, -0.036]], B = prof.length; for (let i = 0; i <= A; i++) for (const [r, y] of prof) { const a = i / A * PI * 2, c = Math.cos(a), fr = Math.max(0, c); pos.push(Math.sin(a) * r * 1.05, n.y + y - 0.04 * fr ** 1.5, n.z + 0.002 + c * r + 0.016 * fr); } for (let i = 0; i < A; i++) for (let j = 0; j < B - 1; j++) { const a = i * B + j; ix.push(a, a + 1, a + B, a + 1, a + B + 1, a + B); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(ix); G.computeVertexNormals(); f.part(G, rib, 'spine_03'); }
  for (const s of [1, -1]) { const pos: number[] = [], ix: number[] = [], U = 22, N = 9, cp = (u: number, v: number, o = 0): P3 => { const a = 0.4 + u * (PI - 0.4), h = 0.128 * (0.42 + 0.58 * Math.sin(Math.min(1, u * 1.9 + 0.1) * PI / 2)), r = 0.104 - 0.034 * Math.sin(Math.min(1, v * 1.7) * PI / 2) + 0.05 * v * v + 0.0016 * Math.sin(v * 60) + o; return [s * Math.sin(a) * r * 1.05, n.y - 0.045 + h * v * 1.12 - 0.022 * (1 - u) ** 2, n.z + 0.004 + Math.cos(a) * r * 0.98 + 0.012 * (1 - u) * (1 - v)]; };
    for (const [o, mat, fl] of [[0.0035, rib, 1], [-0.0035, lining, -1]] as const) { pos.length = ix.length = 0; for (let i = 0; i <= U; i++) for (let j = 0; j <= N * 2; j++) pos.push(...cp(i / U, j / N / 2, o)); const Q = N * 2 + 1; for (let i = 0; i < U; i++) for (let j = 0; j < N * 2; j++) { const a = i * Q + j, A = [a, a + Q, a + 1, a + 1, a + Q, a + Q + 1]; ix.push(...(s * fl > 0 ? A : A.reverse())); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex([...ix]); G.computeVertexNormals(); f.part(G, mat, 'spine_03'); }
    f.part(sweep(Array.from({ length: 15 }, (_, i) => cp(i / 14, 1)), [[0.0062, 0.0062], [0.0062, 0.0062]], { seg: 36, sec: HEX }), edge, 'spine_03'); f.part(sweep(Array.from({ length: 6 }, (_, i) => cp(0, i / 5)), [[0.0062, 0.0062], [0.0062, 0.0062]], { seg: 10, sec: HEX }), edge, 'spine_03');
    web('spine_03', (u, v) => cp(u, v, 0.0065), [[0.03, 0.62], [0.22, 0.78], [0.45, 0.66], [0.7, 0.8], [0.98, 0.7]], 0.0029, 0, s, 2); web('spine_03', (u, v) => cp(u, v, 0.006), [[0.04, 0.3], [0.2, 0.42], [0.42, 0.2], [0.5, 0.05]], 0.0026, 0, s + 3, 2);
    // 깃에서 쇄골을 지나 가슴 한가운데로 모이는 굵은 신경
    const bd = (a: number, l: number): P3 => on(K.body, a, l * kk, 0.0265 + pec(a * K.body.mean, l * kk)); web('spine_03', bd, [[1.35 * s, 0.6], [0.95 * s, 0.575], [0.62 * s, 0.545], [0.36 * s, 0.49], [0.14 * s, 0.425], [0.0, 0.385]], 0.0043, 9, s * 2 + 4); web('spine_03', bd, [[0.8 * s, 0.56], [0.86 * s, 0.5], [1.02 * s, 0.44], [1.12 * s, 0.37]], 0.003, 4, s + 7); }
  web('spine_03', (a, l) => on(K.body, a, l * kk, 0.0265 + pec(a * K.body.mean, l * kk)), [[0, 0.39], [0.03, 0.34], [-0.03, 0.29], [0, 0.24]], 0.0042, 0, 9);
  // 목의 신경: 오른 귀밑에서 쇄골 사이로 내려오며 세 군데서 맺혀 빛난다
  { const nk = (a: number, y: number): P3 => [Math.sin(a) * 0.0595, y, n.z + 0.007 + Math.cos(a) * 0.059], A: P2[] = [[-1.15, H.y + 0.012], [-0.85, H.y - 0.012], [-0.55, H.y - 0.038], [-0.3, H.y - 0.062], [-0.1, H.y - 0.088]]; web('Head', nk, A, 0.0028, 5, 2, 0.6); web('Head', nk, [[0.95, H.y + 0.0], [0.75, H.y - 0.03], [0.6, H.y - 0.06], [0.35, H.y - 0.088]], 0.002, 3, 6, 0.6);
    for (const [i, k] of [[1, 1], [2, 0.92], [3, 0.85]] as const) { const p = nk(...A[i]), o = new THREE.Vector3(Math.sin(A[i][0]), 0.1, Math.cos(A[i][0])); f.part(ball(0.0072 * k, 0.0072 * k, 0.0072 * k, 10), node, 'Head', p); for (let j = 0; j < 7; j++) { const q = j / 7 * PI * 2 + i, d = new THREE.Vector3(Math.cos(q) * o.z, Math.sin(q), -Math.cos(q) * o.x).multiplyScalar(0.016 * k).add(V(p)).addScaledVector(o, 0.001); f.part(spike([p, V(p).lerp(d, 0.5).toArray() as P3, d.toArray() as P3], 0.0015, 1, 3), node, 'Head'); } } }
  headOf(f, { skin, brow, hair, lock, white, iris, pupil }, [0, H.y + 0.108, H.z + 0.088], 1.13);
  /** 홈으로 새길 신경: 길을 잘게 나누어 구불거리게 */
  const wavy = (p: P2[], seed: number): P2[] => new THREE.CatmullRomCurve3(p.map(([a, b]) => new THREE.Vector3(a, b, 0))).getPoints(16).map((q, i): P2 => [q.x + 0.0045 * Math.sin(i * 1.7 + seed) + 0.002 * Math.sin(i * 3.9 + seed), q.y]);
  const k = f.mark(), AL = K.arm.len, FL = K.fore.len;
  // 어깨와 팔: 몸에 붙는 가죽. 어깨에 얇은 갑각이 옅게 겹치고 아래는 결이 진 소매다
  { const a = g.at('upperarm_l'), X0 = -0.052, X1 = 0.16, N = 30, S3 = (u: number) => { const q = u * 3, i = Math.min(2, Math.floor(q)), t = q - i; return mix(0.071, 0.061, u) * (0.985 + 0.03 * ramp(0, 0.8, t) * ramp(1.02, 0.9, t)) * Math.sqrt(1 - 0.8 * ramp(0.3, 0, u) ** 2) * (1 - 0.1 * ramp(0.86, 1, u)); };
    f.part(sweep(Array.from({ length: 9 }, (_, i): P3 => { const u = i / 8; return [a.x + mix(X0, X1, u), a.y + 0.004 - 0.003 * u, a.z + 0.003]; }), Array.from({ length: N + 1 }, (_, i): [number, number] => { const r = S3(i / N); return [r * 0.97, r]; }), { seg: N, sec: Array.from({ length: 18 }, (_, i): [number, number] => [Math.cos(i / 18 * PI * 2), Math.sin(i / 18 * PI * 2)]), crease: 0.9 }), shell, 'upperarm_l'); for (let i = 0; i < 2; i++) { const u = (i + 0.93) / 3, r = S3(u); f.part(ring(r, 0.0014, 24, PI * 2, 4).rotateY(PI / 2), seam, 'upperarm_l', [a.x + mix(X0, X1, u), a.y + 0.004 - 0.003 * u, a.z + 0.003]); } }
  K.elbow({ mat: shell, r: 0.036 }); K.forearm({ mat: shell, trim: { w: 0.0035, h: 0.0012, mat: seam }, flare: 0.002, th: 0.005, gap: 0.003, cell: 0.014 }); K.hand({ mat: rib, knuckle: shell, k: 0.8 });
  web('upperarm_l', (th, l) => on(K.arm, th, l, 0.0055), [[-1.35, 0.2], [-1.0, 0.235], [-1.15, AL - 0.03]], 0.0026, 0, 3); web('lowerarm_l', (th, l) => on(K.fore, th, l, 0.0095), [[-1.0, 0.045], [-1.5, 0.1], [-1.1, 0.16], [-1.45, FL - 0.02]], 0.0028, 5, 5);
  // 다리: 곡선이 진 허벅지 덮개, 무릎까지 오는 갑각 장화
  { const L = K.thigh.len, c = -PI / 2 * K.thigh.mean; f.plate({ on: K.thigh, mat: shell, th: 0.01, gap: 0.011, bone: 'thigh_l', cell: 0.02, trim: T, out: ([[-0.1, 0.04], [0.0, -0.01], [0.09, 0.05], [0.12, L * 0.42], [0.085, L * 0.72], [0.02, L * 0.88], [-0.05, L * 0.66], [-0.09, L * 0.36]] as P2[]).map(([s, l]): P2 => [s + c * 0.55, l]), grooves: [{ line: wavy([[0.0, 0.05], [0.04, L * 0.3], [0.045, L * 0.55], [0.02, L * 0.78]], 1).map(([s, l]): P2 => [s + c * 0.55, l]), w: 0.0019, d: 0.004, mat: fine }] }); }
  K.knee({ ...P, r: 0.046 }); K.greave({ ...P, th: 0.011, flare: 0.004, grooves: [{ line: wavy([[0, 0.1], [0.022, 0.18], [0.01, 0.27], [0.03, 0.36]], 4), w: 0.0019, d: 0.004, mat: fine }, { line: [[-0.05, 0.1], [-0.045, 0.24], [-0.06, 0.38]], w: 0.002, d: 0.004 }] }); K.boot({ mat: shell, second: rib, sole: under, k: 0.85, shaft: 0.07 }); f.mirror(k);
  // 등: 막이 돋아 나온 자리, 척추를 따라 솟은 돌기
  for (let i = 0; i < 6; i++) { const l = 0.2 + i * 0.062, p = on(K.body, PI, l * kk, 0.02); f.part(spike([p, [0, p[1] - 0.004, p[2] - 0.016], [0, p[1] - 0.022, p[2] - 0.032]], 0.011 + 0.002 * Math.sin(i), 0.8, 5), edge, i < 2 ? 'spine_02' : 'spine_03'); }
  for (const s of [1, -1]) f.part(sweep([on(K.body, PI - 0.16 * s, 0.5 * kk, 0.018), on(K.body, PI - 0.55 * s, 0.515 * kk, 0.024), on(K.body, PI - 1.05 * s, 0.54 * kk, 0.02)], [[0.01, 0.008], [0.015, 0.012], [0.006, 0.006]], { seg: 14 }), flesh, 'spine_03');
  // 오른 팔뚝의 기생체: 마디 진 살이 팔을 한 바퀴 반 감고, 갈고리 다리로 붙들었다. 꼬리는 따로 움직인다 (hive)
  { const r = (th: number, l: number, h: number) => on(K.fore, th, l, h, -1), N = 60, path = Array.from({ length: N + 1 }, (_, i): P3 => { const u = i / N; return r(-PI / 2 + 0.2 + (1 - u) * PI * 3.1, 0.035 + u * (FL - 0.075), 0.017); }), seg = 13, size = Array.from({ length: seg * 4 + 1 }, (_, i): [number, number] => { const u = i / (seg * 4), w = 0.0215 * (0.55 + 0.45 * Math.sin(Math.min(1, u * 1.7) * PI / 2)) * (0.8 + 0.2 * Math.abs(Math.sin(u * seg * PI))) * (1 - 0.45 * ramp(0.88, 1, u)); return [w, w * 0.82]; });
    f.part(sweep(path, size, { seg: 84, sec: HEX, crease: 1.4, up: [-1, 0, 0.001] }), flesh, 'lowerarm_r');
    web('lowerarm_r', (u, w) => { const i = Math.min(N, Math.max(0, u * N)), a = path[Math.floor(i)], b = path[Math.min(N, Math.floor(i) + 1)], c = i % 1, l = 0.035 + u * (FL - 0.075), C = K.fore.a.clone().addScaledVector(K.fore.y, l), q = new THREE.Vector3(mix(a[0], b[0], c), mix(a[1], b[1], c), mix(a[2], b[2], c)), o = q.clone().sub(new THREE.Vector3(-C.x, C.y, C.z)); o.x = 0; o.normalize(); return q.addScaledVector(o, 0.0165).add(new THREE.Vector3(w, 0, 0)).toArray() as P3; }, [[0.03, 0], [0.25, 0.003], [0.5, -0.003], [0.75, 0.003], [0.97, 0]], 0.0026, 0, 1, 0.2);
    for (let i = 0; i < 8; i++) { const u = 0.1 + i * 0.105, p = path[Math.round(u * N)], l = 0.035 + u * (FL - 0.075), e = i % 2 ? 1 : -1, th = -PI / 2 + 0.2 + (1 - u) * PI * 3.1; f.part(spike([p, r(th + 0.35, l + e * 0.022, 0.034), r(th + 0.7, l + e * 0.034, 0.012)], 0.0062, 0.8, 7), edge, 'lowerarm_r'); }
    f.part(ball(0.036, 0.026, 0.032, 14), flesh, 'lowerarm_r', r(-PI / 2, 0.075, 0.02)); f.part(ring(0.027, 0.0065, 18).rotateX(PI / 2), edge, 'lowerarm_r', r(-PI / 2, 0.075, 0.034)); }
}

/* ───────────── 따로 움직이는 기생체: 독침 꼬리 · 등의 신경 촉수 · 손에 쥔 포자 ───────────── */
const FLESH: Look = { color: 0x7a2340, kind: 'hide', rough: 0.5, freq: 44, bump: 1.5, coat: 0.25, crack: { freq: 14, w: 0.012, color: 0xff4fa0, glow: 0.8, spread: 0.5, dark: 0.5 } };
/** 매 순간 새로 그리는 굵기 있는 줄들 */
class Cords {
  readonly mesh: THREE.Mesh; private p = new THREE.Vector3(); private q = new THREE.Vector3(); private t = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3();
  constructor(private n: number, private seg: number, private side: number, mat: THREE.Material, private rad: (u: number) => number) {
    const N = n * (seg + 1) * side, g = new THREE.BufferGeometry(), bind = new Float32Array(N * 3), col = new Float32Array(N * 3), ix: number[] = []; let o = 0;
    for (let c = 0; c < n; c++) for (let i = 0; i <= seg; i++) for (let j = 0; j < side; j++, o++) { const u = i / seg, a = j / side * PI * 2, r = rad(u); bind.set([Math.cos(a) * r + c * 0.37, u * 0.7, Math.sin(a) * r], o * 3); col.fill(0.55 + 0.45 * Math.min(1, r / 0.02), o * 3, o * 3 + 3); if (i < seg) { const e = (c * (seg + 1) + i) * side, A = e + j, B = e + (j + 1) % side; ix.push(A, B, A + side, B, B + side, A + side); } }
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('bindPos', new THREE.BufferAttribute(bind, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  /** c 번째 줄을 곡선 at(u, 나올 곳) 에 맞춘다. fat: 굵기 배율 */
  set(c: number, at: (u: number, o: THREE.Vector3) => void, up: THREE.Vector3, fat = 1): void {
    const { p, q, t, x, y, seg, side } = this, P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, N = this.mesh.geometry.attributes.normal as THREE.BufferAttribute; let o = c * (seg + 1) * side;
    for (let i = 0; i <= seg; i++) { const u = i / seg; at(Math.max(0, u - 0.01), q); at(Math.min(1, u + 0.01), t); t.sub(q).normalize(); at(u, p); x.crossVectors(up, t).normalize(); y.crossVectors(t, x); const r = this.rad(u) * fat; for (let j = 0; j < side; j++, o++) { const a = j / side * PI * 2, cx = Math.cos(a), sy = Math.sin(a), nx = x.x * cx + y.x * sy, ny = x.y * cx + y.y * sy, nz = x.z * cx + y.z * sy; P.setXYZ(o, p.x + nx * r, p.y + ny * r, p.z + nz * r); N.setXYZ(o, nx, ny, nz); } }
    P.needsUpdate = N.needsUpdate = true; void this.n;
  }
}
/** 꼬리와 촉수에 내리는 지시: 웅크림 · 내지름 · 늘어짐 (0~1), 촉수가 자란 정도와 앞으로 뻗은 정도, 왼손 포자의 크기와 떠난 거리 */
interface Hive { coil: number; jab: number; limp: number; grow: number; reach: number; pod: number; fly: number }
const HIVES = new WeakMap<Act, (t: number, o: Hive) => void>();
const hive = (a: Act, fn: (t: number, o: Hive) => void): Act => { HIVES.set(a, fn); return a; };
/** 꼬리의 네 굽이 [팔뚝을 따라 간 거리, 팔뚝 위로 뜬 높이] */
const TAILS: Record<'rest' | 'coil' | 'jab' | 'limp', P2[]> = { rest: [[0.075, 0.05], [-0.07, 0.25], [0.15, 0.34], [0.3, 0.16]], coil: [[0.075, 0.05], [-0.18, 0.18], [-0.04, 0.42], [0.13, 0.25]], jab: [[0.075, 0.05], [0.08, 0.2], [0.34, 0.17], [0.64, 0.07]], limp: [[0.075, 0.05], [0.0, 0.14], [0.13, 0.13], [0.26, 0.075]] };
function gear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const fore = doll.bones[fig.id('lowerarm_r')], inv = fig.inv[fig.id('lowerarm_r')], A = fig.at('lowerarm_r'), D = fig.at('hand_r').sub(A), len = D.length() / 0.272; D.normalize();
  const flesh = paint({ ...FLESH, crack: { ...FLESH.crack!, glow: 1.3 } }, doll.live), up = new THREE.Vector3(0, 1, 0), rise = new THREE.Vector3(0, 0.5, 0.866), lo = new THREE.Vector3().crossVectors(D, rise).normalize(), low = lo.clone().transformDirection(inv);
  doll.live.uRimK.value = 0.035; // 검은 머리와 가죽 가장자리에 푸른 빛이 돌지 않게
  // 꼬리: 마디가 볼록볼록하고, 독주머니에서 부풀었다가 침으로 끝난다
  const tail = new Cords(1, 40, 9, flesh, (u) => (u < 0.72 ? mix(0.029, 0.0155, u / 0.72) * (0.8 + 0.2 * Math.abs(Math.sin(u / 0.72 * PI * 7))) : u < 0.86 ? 0.0135 + 0.0135 * Math.sin((u - 0.72) / 0.14 * PI * 0.62) : Math.max(0.0006, 0.026 * (1 - (u - 0.86) / 0.14) ** 1.7))); fore.add(tail.mesh);
  // 촉수: 등에서 돋아 거미 다리처럼 꺾인다
  const back = doll.bones[fig.id('spine_03')], bi = fig.inv[fig.id('spine_03')], root = fig.at('spine_03'), arms = new Cords(6, 24, 7, flesh, (u) => mix(0.034, 0.005, u ** 0.9) * (0.86 + 0.14 * Math.abs(Math.sin(u * PI * 9)))); back.add(arms.mesh);
  const hot = paint({ color: 0xff5fb0, kind: 'glow', glow: 2.6, pulse: 0.3 }, doll.live), hand = doll.bones[fig.id('hand_l')], hi = fig.inv[fig.id('hand_l')], hp = fig.at('hand_l');
  // 포자: 가시 돋은 알
  const pod = new THREE.Group(), pg: THREE.BufferGeometry[] = [ball(0.034, 0.034, 0.034, 14)]; for (let i = 0; i < 14; i++) { const y = 1 - 2 * (i + 0.5) / 14, a = i * 2.4, q = Math.sqrt(1 - y * y); pg.push(new THREE.ConeGeometry(0.006, 0.034, 5).translate(0, 0.046, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)))); }
  pg.forEach((g, i) => { g.setAttribute('bindPos', g.attributes.position.clone()); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const o = new THREE.Mesh(g, i ? hot : flesh); o.frustumCulled = false; pod.add(o); }); doll.root.add(pod);
  const o: Hive = { coil: 0, jab: 0, limp: 0, grow: 0, reach: 0, pod: 0, fly: 0 }, s: Hive = { ...o }, v: P2 = [0, 0], c = Array.from({ length: 4 }, () => new THREE.Vector3()), at0 = new THREE.Vector3(), axis = new THREE.Vector3(1, 0, 0).transformDirection(bi), pm = new THREE.Vector3(); let T = Math.random() * 9, first = true;
  return (act, t, dead, dt) => {
    T += dt; for (const k in o) o[k as keyof Hive] = 0; if (dead >= 0) o.limp = ramp(0.6, 1.4, dead); else if (act) HIVES.get(act)?.(t, o);
    const e = first ? 1 : 1 - Math.exp(-dt * 26); first = false; for (const k in o) s[k as keyof Hive] += (o[k as keyof Hive] - s[k as keyof Hive]) * e;
    const rest = Math.max(0, 1 - s.coil - s.jab - s.limp), live = dead >= 0 ? ramp(1.2, 0.4, dead) : 1, w1 = Math.sin(T * 1.9) * live, w2 = Math.sin(T * 1.3 + 1) * live;
    for (let i = 0; i < 4; i++) { v[0] = v[1] = 0; for (const [n, k] of [['rest', rest], ['coil', s.coil], ['jab', s.jab], ['limp', s.limp]] as const) { v[0] += TAILS[n][i][0] * k; v[1] += TAILS[n][i][1] * k; } const f = i / 3; c[i].copy(A).addScaledVector(D, v[0] * len + 0.014 * w1 * f).addScaledVector(rise, v[1] * len + 0.014 * w2 * f).addScaledVector(lo, 0.022 * f * Math.sin(T * 1.1) * live * (1 - s.jab)); c[i].applyMatrix4(inv); }
    const bez = (u: number, p: THREE.Vector3) => { const m = 1 - u; p.set(0, 0, 0).addScaledVector(c[0], m * m * m).addScaledVector(c[1], 3 * m * m * u).addScaledVector(c[2], 3 * m * u * u).addScaledVector(c[3], u * u * u); }; tail.set(0, bez, low);
    arms.mesh.visible = s.grow > 0.01; if (arms.mesh.visible) for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, r = Math.floor(i / 2), g = Math.min(1, s.grow * (1.12 - 0.06 * r)), th = [0.62, 1.12, 1.72][r] + 0.05 * Math.sin(T * 2.3 + i), L = [1.16, 1.08, 0.96][r] * g, R = s.reach;
      // 바깥 위로 뻗다가 팔꿈치처럼 꺾여 앞으로 내려온다
      arms.set(i, (u, p) => { const a = ramp(0, 0.6, u), b = ramp(0.45, 1, u), x = Math.sin(th), y = Math.cos(th), out = L * (0.72 * u - 0.12 * b * u), wv = 0.03 * Math.sin(T * 3.1 + i * 1.7 - u * 5) * u * g; p.set(sd * (0.05 + x * out + wv), root.y + 0.06 - r * 0.07 + y * out + 0.16 * a * L - (0.36 + 0.12 * R) * b * L, root.z - 0.1 - 0.2 * L * Math.sin(Math.min(1, u * 1.6) * PI) + (0.34 + 0.4 * R) * b * L + wv).applyMatrix4(bi); }, axis, 0.4 + 0.6 * g); }
    pod.visible = s.pod > 0.03 && dead < 0; if (pod.visible) { at0.set(hp.x + 0.09, hp.y - 0.045, hp.z + 0.01).applyMatrix4(hi).applyMatrix4(hand.matrixWorld); doll.root.worldToLocal(pm.copy(at0)); pod.position.set(pm.x, pm.y + 0.25 * s.fly * (1 - 0.4 * s.fly), pm.z + 1.5 * s.fly); pod.scale.setScalar(s.pod); pod.rotation.set(T * 5, T * 3, 0); }
  };
}

/* ───────────── 동작 ───────────── */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] });

/** 귀환 자세 (home.ts 에서 쓴다): 두 팔로 제 몸을 감싸고 고개를 숙인 채 고치를 기다리다, 끝에 고개를 든다 */
export const vesHome: Act = hive({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.1 * ramp(0.6, 3.6, t),
  bend: (t) => { const open = hump(0.1, 0.8, 1.1, 1.9, t), hug = ramp(1.1, 2.3, t), up = ramp(3.2, 4.0, t); return { spine_02: [-0.06 * open + 0.06 * hug, 0, 0], spine_03: [-0.08 * open + 0.1 * hug - 0.1 * up, 0, 0], Head: [-0.1 * open + 0.3 * hug - 0.55 * up, 0, 0], upperarm_l: [-0.25 * open - 0.62 * hug, 0, 0.55 * open - 0.1 * hug], lowerarm_l: [-0.3 * open - 1.15 * hug, 0, -0.95 * hug], upperarm_r: [-0.25 * open - 0.5 * hug, 0, -0.55 * open + 0.1 * hug], lowerarm_r: [-0.3 * open - 0.9 * hug, 0, 0.95 * hug] }; } }, (t, o) => { o.limp = 0.7 * ramp(1.1, 2.3, t); });

export const vespaMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.2, heft: 0.1, lean: 0.1, rise: 0.035, poise: 0.55, gear,
  // 걸음: 발끝으로 미끄러지듯. 골반이 살짝 실리고 어깨는 고요하다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.008 * d, bend: { spine_01: [0.05, 0.05 * s, 0.035 * s], spine_03: [0.02, -0.07 * s, -0.03 * s], Head: [-0.03, 0.04 * s, 0], upperarm_r: [-0.12, 0, -0.1], lowerarm_r: [-0.35 + 0.06 * s, 0, 0] } }; },
  attacks: [
    // 독침 쏘기: 팔뚝을 눈높이로 들어 꼬리를 웅크렸다가, 팔을 뻗는 순간 꼬리가 채찍처럼 앞으로 튀며 침을 쏜다
    hive({ keys: [[0, 'idle', 0.2], [0.92, 'idle', 0.9]], hit: 0.28, heat: (t) => 1 + 1.2 * hump(0.1, 0.27, 0.34, 0.6, t),
      bend: (t) => { const w = hump(0, 0.14, 0.2, 0.28, t), j = hump(0.19, 0.28, 0.44, 0.86, t); return { spine_02: [0, -0.12 * w + 0.14 * j, 0], spine_03: [0.03 * j, -0.2 * w + 0.24 * j, 0], Head: [0, 0.24 * w - 0.26 * j, 0], upperarm_r: [-0.55 * w - 1.42 * j, 0, -0.18 * w], lowerarm_r: [-1.35 * w - 0.08 * j, 0, 0.1 * w], hand_r: [0.55 * j, 0, 0], upperarm_l: [0.3 * j, 0, 0.12 * j], lowerarm_l: [-0.4 * j, 0, 0] }; },
      sway: (t) => ({ fwd: -0.03 * hump(0, 0.14, 0.2, 0.28, t) + 0.06 * hump(0.2, 0.29, 0.42, 0.8, t), pitch: 0.05 * hump(0.2, 0.29, 0.42, 0.8, t) }) }, (t, o) => { o.jab = hump(0.2, 0.28, 0.36, 0.7, t); o.coil = hump(0, 0.14, 0.19, 0.28, t); }),
    // 휘둘러 쏘기: 팔을 왼 어깨 쪽으로 감았다가 손등으로 후려치듯 바깥으로 펼치며 침을 뿌린다
    hive({ keys: [[0, 'idle', 0.9], [0.95, 'idle', 1.6]], hit: 0.29, heat: (t) => 1 + 1.2 * hump(0.1, 0.28, 0.35, 0.6, t),
      bend: (t) => { const w = hump(0, 0.15, 0.2, 0.29, t), j = hump(0.19, 0.3, 0.46, 0.88, t); return { spine_02: [0.03 * w, 0.2 * w - 0.12 * j, 0], spine_03: [0.05 * w, 0.26 * w - 0.2 * j, 0], Head: [0, -0.36 * w + 0.26 * j, 0], upperarm_r: [-0.95 * w - 1.3 * j, 0, 0.42 * w - 0.34 * j], lowerarm_r: [-0.75 * w - 0.1 * j, 0, 0.7 * w], hand_r: [0.4 * j, 0, 0], upperarm_l: [0.25 * w - 0.1 * j, 0, 0.1 * w + 0.22 * j], lowerarm_l: [-0.3 * w - 0.5 * j, 0, 0] }; },
      sway: (t) => ({ yaw: 0.1 * hump(0, 0.15, 0.2, 0.29, t) - 0.08 * hump(0.2, 0.3, 0.44, 0.8, t), fwd: 0.05 * hump(0.2, 0.3, 0.44, 0.84, t) }) }, (t, o) => { o.jab = hump(0.2, 0.29, 0.38, 0.72, t); o.coil = 0.8 * hump(0, 0.15, 0.2, 0.29, t); }),
  ].map((a, i) => press(a, 1.1, a.hit, i ? -1 : 1)),
  casts: {
    // 산란 포자: 왼손으로 허리 주머니를 훑어 포자를 움켜쥐고, 옆으로 크게 돌려 낮게 던진다. 던진 손은 손바닥을 편 채 따라 나간다
    ves_sporeBurst: hive({ keys: [[0, 'idle', 0.2], [1.0, 'idle', 1.0]], heat: (t) => 1 + 1.4 * hump(0.08, 0.26, 0.46, 0.9, t),
      bend: (t) => { const dip = hump(0, 0.1, 0.15, 0.27, t), cock = hump(0.1, 0.2, 0.22, 0.3, t), th = hump(0.21, 0.32, 0.56, 0.97, t); return { ...squat(0.16 * dip + 0.2 * th), spine_01: [0.06 * dip + 0.08 * th, 0, 0], spine_02: [0.08 * dip + 0.1 * th, 0.26 * cock - 0.26 * th, 0], spine_03: [0.05 * dip + 0.08 * th, 0.3 * cock - 0.34 * th, 0], Head: [0.1 * dip - 0.18 * th, -0.42 * cock + 0.46 * th, 0], upperarm_l: [0.25 * dip + 0.3 * cock - 1.25 * th, 0, 0.12 * dip + 0.95 * cock - 0.1 * th], lowerarm_l: [-0.6 * dip - 0.7 * cock - 0.12 * th, 0, -0.2 * dip], hand_l: [-0.5 * th, 0, 0], upperarm_r: [0.45 * th, 0, -0.35 * th], lowerarm_r: [-0.5 * cock - 0.55 * th, 0, 0] }; },
      sway: (t) => ({ up: -0.03 * hump(0, 0.1, 0.15, 0.27, t) - 0.035 * hump(0.21, 0.32, 0.56, 0.97, t), fwd: -0.04 * hump(0.08, 0.18, 0.22, 0.3, t) + 0.14 * hump(0.22, 0.34, 0.56, 0.95, t) }) }, (t, o) => { o.pod = ramp(0.08, 0.18, t) * ramp(0.45, 0.4, t) * 1.25; o.fly = ramp(0.28, 0.44, t); o.coil = 0.6 * hump(0.1, 0.3, 0.6, 0.95, t); }),
    // 포식 광란: 순간 몸을 옹송그려 제 팔을 끌어안았다가, 가슴을 젖히며 두 팔을 아래로 찢어 벌린다. 꼬리가 머리 위로 곤두서고 온몸의 신경이 달아오른다
    ves_feast: hive({ keys: [[0, 'idle', 0.2], [1.05, 'idle', 0.8]], heat: (t) => 1 + 3.2 * hump(0.02, 0.2, 0.62, 1.05, t),
      bend: (t) => { const c = hump(0, 0.1, 0.14, 0.25, t), o = hump(0.13, 0.26, 0.7, 1.03, t), q = o * Math.sin(t * 58) * 0.014; return { ...squat(0.26 * c + 0.3 * o), spine_01: [0.1 * c - 0.08 * o, 0, 0], spine_02: [0.16 * c - 0.18 * o, q, 0], spine_03: [0.16 * c - 0.24 * o, 0, q], Head: [0.3 * c - 0.42 * o, 0, 0], upperarm_l: [-0.7 * c + 0.42 * o, 0, -0.1 * c + 0.62 * o], lowerarm_l: [-0.9 * c - 0.62 * o, 0, -0.8 * c], hand_l: [-0.4 * o, 0, 0.3 * o], upperarm_r: [-0.7 * c + 0.42 * o, 0, 0.1 * c - 0.62 * o], lowerarm_r: [-0.9 * c - 0.62 * o, 0, 0.8 * c], hand_r: [-0.4 * o, 0, -0.3 * o] }; },
      sway: (t) => ({ up: -0.05 * hump(0, 0.1, 0.14, 0.24, t) - 0.06 * hump(0.14, 0.26, 0.7, 1.03, t) }) }, (t, o) => { o.coil = hump(0.05, 0.24, 0.7, 1.0, t); o.grow = 0.5 * hump(0.13, 0.28, 0.6, 0.95, t); }),
    // 유충 투하: 오른팔을 하늘로 곧게 찔러 꼬리 끝으로 허공을 가리키고(0.3초), 손목을 꺾어 겨눈 땅으로 내리긋는다. 왼손은 허리 주머니를 누른다
    ves_broodRain: hive({ keys: [[0, 'idle', 0.3], [1.05, 'idle', 1.0]], heat: (t) => 1 + 1.7 * hump(0.08, 0.32, 0.55, 0.95, t),
      bend: (t) => { const u = hump(0, 0.24, 0.36, 0.5, t), d = hump(0.37, 0.5, 0.7, 1.02, t), h = hump(0, 0.2, 0.7, 1.02, t); return { spine_01: [-0.04 * u, 0, 0.06 * u], spine_02: [-0.1 * u + 0.08 * d, 0.1 * u, 0.08 * u], spine_03: [-0.1 * u + 0.1 * d, 0.14 * u - 0.05 * d, 0.08 * u], Head: [-0.4 * u + 0.12 * d, -0.1 * u, 0], upperarm_r: [-2.95 * u - 1.0 * d, 0, -0.12 * u - 0.05 * d], lowerarm_r: [-0.05 * u - 0.12 * d, 0, 0], hand_r: [0.6 * d, 0, 0], upperarm_l: [0.35 * h, 0, 0.32 * h], lowerarm_l: [-0.75 * h, 0, -0.75 * h] }; },
      sway: (t) => ({ up: 0.07 * hump(0, 0.24, 0.36, 0.48, t) - 0.03 * hump(0.4, 0.5, 0.7, 1, t), fwd: 0.06 * hump(0.38, 0.5, 0.7, 1, t) }) }, (t, o) => { o.jab = hump(0.06, 0.24, 0.66, 0.98, t); }),
    // 군락 점령: 떠오르며 등에서 여섯 신경 촉수가 거미 다리처럼 펼쳐지고, 두 팔을 앞으로 뻗어 보이지 않는 실을 쥔다. 1.2초에 주먹을 끌어당겨 적을 거두고, 촉수가 앞으로 꺾여 내리꽂힌다
    ult: hive({ whole: true, keys: [[0, 'idle', 0.2], [2.45, 'idle', 1.9]], heat: (t) => 1.3 + 3 * hump(0.2, 1.1, 1.8, 2.4, t),
      sway: (t) => ({ up: 0.34 * hump(0.08, 0.8, 1.75, 2.4, t) - 0.07 * hump(1.05, 1.24, 1.4, 1.8, t), pitch: -0.1 * hump(0.1, 0.6, 1.0, 1.2, t) + 0.12 * hump(1.08, 1.26, 1.75, 2.3, t) }),
      bend: (t) => { const a = hump(0.05, 0.55, 1.0, 1.24, t), b = hump(1.06, 1.26, 1.8, 2.42, t), f = hump(0.1, 0.8, 1.75, 2.36, t), q = Math.sin(t * 44) * 0.012 * a; return { spine_02: [-0.1 * a + 0.06 * b, 0, 0], spine_03: [-0.12 * a + 0.06 * b, 0, q], Head: [0.04 * a + 0.1 * b, 0, 0],
        upperarm_l: [-1.15 * a - 0.5 * b, 0, 0.62 * a + 0.35 * b], lowerarm_l: [-0.25 * a - 1.35 * b, 0, 0.1 * a - 0.2 * b], hand_l: [0.35 * a - 0.5 * b, 0, 0], upperarm_r: [-1.15 * a - 0.5 * b, 0, -0.62 * a - 0.35 * b], lowerarm_r: [-0.25 * a - 1.35 * b, 0, -0.1 * a + 0.2 * b], hand_r: [0.35 * a - 0.5 * b, 0, 0],
        thigh_l: [-0.42 * f, 0, 0], calf_l: [0.85 * f, 0, 0], foot_l: [0.45 * f, 0, 0], thigh_r: [0.04 * f, 0, 0], calf_r: [0.22 * f, 0, 0], foot_r: [0.5 * f, 0, 0] }; } }, (t, o) => { o.grow = ramp(0.1, 0.75, t) * ramp(2.4, 1.9, t); o.reach = hump(1.05, 1.24, 1.7, 2.1, t); o.coil = 0.7 * hump(0.2, 0.6, 1.0, 1.2, t); o.jab = 0.4 * hump(1.1, 1.24, 1.6, 2.1, t); }),
  },
  // 쓰러짐: 가슴을 움켜쥐며 뒤로 휘청이고, 무릎이 꺾여 주저앉은 뒤 등으로 무너져 고개를 떨군다. 꼬리가 힘을 잃고 신경 빛이 꺼진다
  death: { keys: [[0, 'hit', 0.06], [0.24, 'hit', 0.3], [0.62, 'death', 0.55], [1.2, 'death', 1.2], [2.1, 'death', 2.38]], heat: (t) => 0.06 + 1.7 * ramp(0.9, 0.1, t) + 0.5 * hump(1.0, 1.08, 1.12, 1.4, t),
    bend: (t) => { const cl = hump(0.1, 0.4, 0.9, 1.4, t), k = hump(0.8, 1.02, 1.1, 1.38, t), f = ramp(1.2, 2.0, t); return { spine_03: [0.12 * cl, 0, 0], Head: [0.2 * cl, 0.5 * f, 0], upperarm_l: [-0.5 * cl, 0, -0.1 * cl], lowerarm_l: [-1.0 * cl, 0, -0.7 * cl], thigh_r: [0.55 * k, 0, 0], thigh_l: [0.2 * k, 0, 0], calf_r: [0.15 * k, 0, 0], calf_l: [0.1 * k, 0, 0] }; } },
  clothLooks: [{ color: 0x5c203a, kind: 'hide', rough: 0.62, freq: 60, bump: 1.1, crack: { freq: 5, w: 0.02, color: 0xff5fae, glow: 0.55, spread: 0.7, dark: 0.6 } }],
  // 막질 자락: 등에서 접힌 날개처럼 두 갈래로 내려와 끝이 뾰족해진다
  cloth: [1, -1].map((s) => ({ bone: 'spine_03', look: 0, len: 1.0, rows: 10, flare: 2.3, stiff: 0.07, wind: 1.1, pleat: [3, 0.02] as P2, drop: [0.12 * s, -1, -0.16] as P3, hem: (u: number) => 0.6 + 0.4 * Math.max(0, Math.sin(Math.min(1, Math.max(0, s > 0 ? u : 1 - u)) * PI * 0.92 + 0.1)) ** 0.8, top: ([[0.008 * s, 1.36, -0.125], [0.05 * s, 1.372, -0.142], [0.09 * s, 1.385, -0.142], [0.13 * s, 1.4, -0.12], [0.16 * s, 1.41, -0.085]] as P3[]).sort((a, b) => a[0] - b[0]) })),
};
