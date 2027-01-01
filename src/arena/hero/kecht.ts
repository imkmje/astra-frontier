/**
 * 케흐트: 허물 벗는 자. 주름진 청회색 살과 눈동자 없는 흰 눈, 깨진 알껍데기처럼 머리를 덮은 갈색 조각과 그 금 사이의 연둣빛,
 * 벗은 껍질판을 비늘처럼 겹쳐 힘줄로 엮은 망토, 굳은 껍질이 자란 팔뚝. 무기는 없다.
 * 망토의 판은 천(cloth.ts)의 움직임을 따라 하나씩 흔들리고, 스킬 때 들리고 터졌다가 다시 돋는다 (mantleGear).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, M, sweep } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import { GRIDA_FACE } from './faceData';
import { paint, type Look } from './paint';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

type P3 = [number, number, number];
type Mat = THREE.Material;
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const V = (p: P3) => new THREE.Vector3(...p), fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
const LIME = 0x74f02a;

/* ───────────── 껍질판 ───────────── */
/** 껍질판 한 장: 위 가운데가 원점이고 -y 로 늘어지며 +z 로 볼록하다. 가장자리는 들쭉날쭉하고 자란 결이 둥글게 남는다 */
function scaleGeo(w: number, h: number, seed: number, o: { dome?: number; th?: number; seg?: number; rings?: number; point?: number } = {}): THREE.BufferGeometry {
  const seg = o.seg ?? 18, rings = o.rings ?? 4, dome = o.dome ?? 0.2, th = o.th ?? 0.012, pt = o.point ?? 0.25, pos: number[] = [], col: number[] = [], ix: number[] = [];
  const edge = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (1 / 3), cell = Math.round(a / (PI * 2) * seg) % seg, jag = 1.02 - 0.1 * Math.abs(Math.sin(a * 2.5 + seed * 1.3)) - 0.05 * Math.sin(a * 3 + seed) - 0.07 * rnd(seed * 7 + cell) - (rnd(seed * 3 + cell * 11) > 0.86 ? 0.13 : 0), low = Math.max(0, -s); return [c * k * jag * (1 - pt * low * low), s * k * jag * (1 + pt * 0.35 * low * low)]; };
  const put = (q: number, a: number, back: number, wall = 0) => { const [ex, ey] = edge(a), x = ex * q * w / 2, y = ey * q * h / 2 - h / 2, z = dome * w * (1 - q * q) + 0.05 * w * Math.max(0, q - 0.75) * 4 * (0.4 + 0.6 * Math.max(0, -ey)); pos.push(x, y, z - back + wall); };
  const shade = (q: number, a: number) => { const grow = 0.9 + 0.1 * Math.sin(q * 19 + seed + Math.sin(a * 3 + seed) * 0.8), rib = 1 - 0.13 * Math.max(0, Math.sin(a * 6 + seed + q * 2)) ** 3 * q, k = grow * rib * (0.5 + 0.5 * ramp(1.02, 0.6, q)) * (0.82 + 0.18 * Math.sin(a * 2 + seed * 3)) * (0.82 + 0.3 * rnd(seed + 60)); col.push(k, k, k); };
  put(0, 0, 0); shade(0, 0);
  for (let r = 1; r <= rings; r++) for (let i = 0; i < seg; i++) { const q = r / rings, a = i / seg * PI * 2; put(q, a, 0); shade(q, a); }
  for (let i = 0; i < seg; i++) { ix.push(0, 1 + i, 1 + (i + 1) % seg); for (let r = 0; r < rings - 1; r++) { const a = 1 + r * seg + i, b = 1 + r * seg + (i + 1) % seg; ix.push(a, a + seg, b, b, a + seg, b + seg); } }
  // 가장자리 두께(밝게 닳은 단면)와 속
  const e0 = pos.length / 3; for (let e = 0; e < 2; e++) for (let i = 0; i < seg; i++) { const a = i / seg * PI * 2; put(1, a, e * th); const c = e ? 0.7 : 1.25; col.push(c, c, c); } for (let i = 0; i < seg; i++) { const a = e0 + i, b = e0 + (i + 1) % seg; ix.push(a, a + seg, b, b, a + seg, b + seg); }
  const b0 = pos.length / 3; put(0, 0, th); col.push(0.4, 0.4, 0.4); for (let i = 0; i < seg; i++) { put(1, i / seg * PI * 2, th); col.push(0.5, 0.5, 0.5); } for (let i = 0; i < seg; i++) ix.push(b0, b0 + 1 + (i + 1) % seg, b0 + 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 판을 p 에 건다. out: 겉이 보는 쪽 · tilt: 아래 끝이 들리는 정도 · spin: 판의 기울어짐 */
function hang(p: P3, out: P3, tilt = 0, spin = 0, down: P3 = [0, -1, 0]): THREE.Matrix4 {
  const z = V(out).normalize(), y = V(down).negate(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p).multiply(new THREE.Matrix4().makeRotationZ(spin)).multiply(new THREE.Matrix4().makeRotationX(-tilt));
}

const SHELL: Look = { color: 0x5f3a24, kind: 'stone', rough: 0.68, freq: 85, bump: 2.1, crack: { freq: 9, w: 0.016, color: LIME, glow: 1.3, spread: 0.3, dark: 0.3 } };
const AMBER: Look = { color: 0x86602f, kind: 'stone', rough: 0.62, freq: 80, bump: 2 };
const PALE: Look = { color: 0x8f8c74, kind: 'stone', rough: 0.5, freq: 60, bump: 1.5, coat: 0.1 };
const SINEW: Look = { color: 0x6a4d34, kind: 'hide', rough: 0.72, freq: 70, bump: 1.8 };

/* ───────────── 머리 ───────────── */
interface HeadLook { skin: Mat; shell: Mat; eye: Mat; vein: Mat; seep: Mat }
/** 머리를 덮은 껍질 조각의 가운데 [옆으로 돈 각, 위로 든 각]. VOID 는 살이 드러난 자리로, 조각의 가장자리만 정한다. 왼뺨에는 턱까지 내려온 큰 조각과 광대의 조각이 있고 그 사이로 연둣빛 골이 지난다 */
const SHARDS: Array<[number, number]> = [[0.95, 0.42], [0.9, -0.24], [0.58, -0.7], [1.5, -0.3], [-1.65, -0.08], [-0.82, -0.58], [0.2, 1.3], [-0.72, 0.84], [0.42, 0.95], [-1.35, 0.5], [2.3, 0.75], [-2.4, 0.8], [3.1, 0.3], [2.7, -0.4], [-2.75, -0.4]];
/** 앞의 조각들은 윤곽을 직접 그린다: 관자놀이에서 눈썹 끝까지, 눈꼬리, 왼뺨, 귀에서 턱까지, 오른쪽 귀 */
const OUTLINE: Array<Array<[number, number]>> = [
  [[0.42, 0.19], [0.62, 0.17], [0.76, 0.08], [0.88, -0.03], [1.02, 0.04], [1.12, 0.14], [1.2, 0.32], [1.55, 0.44], [1.6, 0.72], [1.05, 0.84], [0.76, 0.74], [0.7, 0.56], [0.55, 0.4]],
  [[0.76, -0.14], [0.86, -0.08], [1.02, -0.06], [1.08, -0.2], [0.98, -0.44], [0.78, -0.45], [0.8, -0.3]],
  [[0.3, -0.62], [0.42, -0.52], [0.62, -0.5], [0.8, -0.54], [0.9, -0.62], [0.76, -0.82], [0.62, -0.97], [0.5, -0.92], [0.44, -0.78]],
  [[1.3, 0.18], [1.6, 0.34], [2.0, 0.22], [2.08, -0.2], [1.8, -0.52], [1.5, -0.9], [1.2, -1.12], [0.72, -1.14], [0.86, -0.98], [1.0, -0.82], [1.14, -0.6], [1.22, -0.42], [1.32, -0.2], [1.38, 0.0]],
  [[-1.25, 0.22], [-1.55, 0.3], [-2.0, 0.2], [-2.08, -0.25], [-1.72, -0.58], [-1.4, -0.62], [-1.32, -0.3], [-1.38, -0.05]],
  [[-0.6, -0.5], [-0.78, -0.4], [-1.0, -0.36], [-1.06, -0.52], [-0.94, -0.74], [-0.76, -0.86], [-0.68, -0.68]]];
const VOID: Array<[number, number]> = [[0.0, 0.62], [-0.35, 0.46], [0.42, 0.5], [0, 0.1], [-0.55, 0], [-0.95, 0.2], [0.3, -0.5], [-0.42, -0.3], [0, -0.7], [-1.08, -0.3], [-0.4, -0.9], [-1.0, -0.86], [2.0, -0.8], [-2.0, -0.8], [2.7, -0.9], [-2.75, -0.9]];
/** 연둣빛이 고여 살이 푸르게 물든 골 */
const VALLEY: Array<[number, number]> = [[1.28, 0.2], [1.23, 0.08], [1.24, -0.05], [1.14, -0.18], [1.13, -0.3], [1.04, -0.45], [0.98, -0.58], [0.92, -0.7], [0.88, -0.82], [0.78, -0.94], [0.62, -1.04]];
const SKIN_ROUGH = 0.641, EYE = GRIDA_FACE.eye, MOUTH = -0.0614;
/** 처음 자세에서 얼굴 자료의 원점과 배율 (살의 주름을 셰이더가 그릴 때 쓴다) */
const FACE = { at: new THREE.Vector3(), k: 1 };
function headOf(f: Forge, L: HeadLook, at: P3, k: number): void {
  FACE.at.set(...at); FACE.k = k;
  const D = GRIDA_FACE, half = new Int16Array(bytes(D.pos)), quad = new Uint16Array(bytes(D.quad)), lip = new Uint8Array(bytes(D.lip)), n = half.length / 3, P: number[] = [], back: number[] = [], ix: number[] = [], ly = MOUTH;
  for (let i = 0; i < n; i++) P.push(half[i * 3] * D.step, half[i * 3 + 1] * D.step, half[i * 3 + 2] * D.step);
  for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3]) < 2e-5) back.push(i); else { back.push(P.length / 3); P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } }
  for (let i = 0; i < quad.length; i += 4) { const [a, b, c, d] = [quad[i], quad[i + 1], quad[i + 2], quad[i + 3]]; ix.push(a, b, c, a, c, d); const [p, q, r, s] = [back[a], back[b], back[c], back[d]]; ix.push(p, r, q, p, s, r); }
  const N = P.length / 3, lipOf = new Float32Array(N); for (let i = 0; i < n; i++) lipOf[i] = lipOf[back[i]] = lip[i] / 255;
  const [ex, ey, ez, er0] = D.eye, EK = 1.28, g2 = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((Math.abs(x) - cx) / u) ** 2) - (((y - cy) / v) ** 2));
  // 사람이 아닌 얼굴로: 볼은 여위어 꺼지고, 광대와 눈두덩은 서고, 코는 짧고 납작하고, 인중은 길고, 입술은 얇다
  for (let i = 0; i < N; i++) {
    const o = i * 3; let x = P[o], y = P[o + 1], z = P[o + 2]; const s = x < 0 ? -1 : 1, f0 = ramp(-0.05, 0, z), jaw = ramp(ly + 0.03, ly - 0.03, y) * ramp(-0.075, -0.02, z), dx = Math.abs(x) - ex, dy = y - ey, dz = z - ez, w = (EK - 1) * ramp(0.04, 0.017, Math.hypot(dx, dy, dz));
    if (Math.abs(x) > 1e-4) x = s * (ex + dx * (1 + w)); y = ey + dy * (1 + w * 1.5); z = ez + dz * (1 + w);
    const nose = g2(x, y, 0, -0.03, 0.019, 0.017) * ramp(0.018, 0.034, z); z -= nose * (0.005 + 0.25 * Math.max(0, z - 0.034)); y += nose * 0.0045; x *= 1 + 0.12 * nose;
    if (Math.abs(x) > 0.0755 && z < -0.02) x = s * (0.0755 + (Math.abs(x) - 0.0755) * 0.06); x *= 1 + 0.2 * f0 * g2(x, y, 0.012, ly, 0.02, 0.01); // 귀는 껍질 밑에 묻혔다
    P[o] = x * (1 + 0.03 * jaw + 0.04 * ramp(-0.02, -0.07, z)) - s * f0 * 0.0045 * g2(x, y, 0.062, ly + 0.02, 0.016, 0.024); P[o + 1] = y - 0.008 * ramp(ly - 0.012, ly - 0.05, y) * f0;
    P[o + 2] = z + f0 * (0.0042 * g2(x, y, 0.03, 0.031, 0.026, 0.01) + 0.0042 * g2(x, y, 0.054, -0.03, 0.013, 0.01) - 0.0088 * g2(x, y, 0.043, ly + 0.012, 0.015, 0.022) - 0.003 * g2(x, y, 0.014, -0.012, 0.007, 0.012) - 0.003 * g2(x, y, 0, ly + 0.03, 0.012, 0.012) - 0.0036 * lipOf[i] + 0.002 * g2(x, y, 0, -0.088, 0.018, 0.01));
  }
  const X = M(at, [0, 0, 0], k), put = (q: THREE.BufferGeometry, m: Mat, d?: THREE.Matrix4) => f.part(q, m, 'Head', d ? X.clone().multiply(d) : X), mesh = (pos: number[], col: number[], tri: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(tri); g.computeVertexNormals(); return g; };
  // 살빛의 큰 그늘 (잔주름과 얼룩은 셰이더가 그린다: skinned)
  const C: number[] = []; for (let i = 0; i < N; i++) { const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], f0 = ramp(-0.03, 0.01, z), q = 1 - f0 * (0.32 * g2(x, y, ex, ey + 0.004, 0.026, 0.021) + 0.3 * g2(x, y, 0.045, ly + 0.014, 0.014, 0.024) + 0.6 * g2(x, y, 0.0065, -0.031, 0.0042, 0.003)) - 0.12 * lipOf[i] + 0.14 * f0 * (g2(x, y, 0.054, -0.028, 0.012, 0.008) + g2(x, y, 0.028, 0.034, 0.022, 0.008)), l = lipOf[i], r = 0.16 * f0 * g2(x, y, 0, -0.03, 0.012, 0.01) + 0.14 * l; const v = [x, y - 0.02, z + 0.065], lon = Math.atan2(v[0], v[2]), lat = Math.atan2(v[1], Math.hypot(v[0], v[2])); let e = 9; for (const [a, b] of VALLEY) e = Math.min(e, Math.hypot((lon - a) * Math.cos(lat), lat - b)); const gl = ramp(0.19, 0.04, e); C.push(q * (1 + r) * (1 - 0.72 * gl), q * (1 - 0.1 * r) * (1 - 0.1 * gl), q * (1 - 0.6 * r) * (1 - 0.68 * gl)); }
  put(mesh(P, C, ix), L.skin);
  // 눈: 불거진 우윳빛 눈알과, 그 위를 덮은 두꺼운 눈꺼풀. 눈꺼풀은 눈알을 타고 나와 두 겹으로 접힌 뒤 살에 묻힌다
  const zAt = (x: number, y: number): number => { let w = 0, r = 0; for (let i = 0; i < N; i++) { const z = P[i * 3 + 2]; if (z < -0.035) continue; const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2; if (d > 1.6e-4) continue; const e = Math.exp(-d / 1.1e-5); w += e; r += z * e; } return w > 1e-9 ? r / w : -0.02; };
  const ER = er0 * 1.36, EZ = ez + 0.0035, LA = 40, LR = 12;
  for (const s of [1, -1]) {
    const b = ball(ER, ER, ER, 30), bp = b.attributes.position, bc: number[] = []; for (let i = 0; i < bp.count; i++) { const [x, y, z] = [bp.getX(i) / ER, bp.getY(i) / ER, bp.getZ(i) / ER], q = Math.hypot(x / 0.86, (y + 0.06) / 0.62), v = (1 - 0.62 * ramp(0.5, 1.02, q)) * (1 - 0.3 * ramp(0.1, 0.55, y)) * (0.93 + 0.07 * Math.sin(x * 9 + y * 5)) * (z > 0 ? 1 : 0.4), iris = 0.1 * ramp(0.42, 0.3, Math.hypot(x, y)); bc.push(v * (0.94 - iris), v, v * (0.86 - iris)); } b.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); put(b, L.eye, M([s * ex, ey, EZ]));
    const pos: number[] = [], col: number[] = [], tri: number[] = [];
    for (let r = 0; r <= LR; r++) for (let i = 0; i < LA; i++) {
      const t = r / LR, a = i / LA * PI * 2, c = Math.cos(a), q = Math.sin(a), up = Math.max(0, q), m = 1 + t * (0.82 + 0.1 * up), px = c * 0.0182 * m * (1 + 0.05 * Math.abs(c) ** 6), py = q * (q > 0 ? 0.0122 : 0.0112) * (1 + t * (1.02 + 0.25 * up)) - 0.0013 * c * (1 - t), x = s * (ex + px), y = ey + py, rr = Math.min(px * px + py * py, ER * ER * 0.96), on = EZ + Math.sqrt(ER * ER - rr), roll = (0.0026 + 0.0014 * up) * Math.sin(Math.min(1, t * 3.4) * PI * 0.62), fold = 0.0015 * Math.sin(ramp(0.3, 1, t) * PI * 4) * ramp(1, 0.72, t) * ramp(0.2, 0.36, t), z = on + roll - 0.0004; pos.push(x, y, z + (zAt(x, y) + 0.0004 - z) * ramp(0.2, 0.86, t) + fold - 0.0022 * ramp(0.86, 1, t));
      const dark = 1 - 0.5 * ramp(0.12, 0, t) - 0.34 * bell(0.36, 0.07, t) - 0.2 * bell(0.66, 0.07, t) + 0.08 * bell(0.2, 0.08, t), red = 0.3 * ramp(0.22, 0, t); col.push(dark * (1 + red), dark * (1 - 0.15 * red), dark * (1 - 0.35 * red));
    }
    for (let r = 0; r < LR; r++) for (let i = 0; i < LA; i++) { const a = r * LA + i, b2 = r * LA + (i + 1) % LA; if (s > 0) tri.push(a, a + LA, b2, b2, a + LA, b2 + LA); else tri.push(a, b2, a + LA, b2, b2 + LA, a + LA); } put(mesh(pos, col, tri), L.skin);
  }
  // 겉면까지의 거리
  const c0 = new THREE.Vector3(0, 0.02, -0.065), dirs = Array.from({ length: N }, (_, i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(c0)), len = dirs.map((d) => d.length()); dirs.forEach((d) => d.normalize());
  const far = (d: THREE.Vector3, K = 650): number => { let w = 0, r = 0, best = -1, at0 = 0, top = 0; for (let i = 0; i < N; i++) { const q = d.dot(dirs[i]); if (q > best) { best = q; at0 = len[i]; } if (q > 0.996) top = Math.max(top, len[i]); } for (let i = 0; i < N; i++) { const q = d.dot(dirs[i]); if (q > 0.97 && len[i] > top * 0.93) { const e = Math.exp((q - 1) * K); w += e; r += len[i] * e; } } return w > 1e-6 ? r / w : at0; };
  const dir = ([lon, lat]: [number, number]) => new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)), on = (d: THREE.Vector3, lift: number, K?: number): P3 => c0.clone().addScaledVector(d, far(d, K) + lift).toArray() as P3;
  // 껍질 조각: 얇게 살에 붙어 있다가 가장자리가 말려 들뜬다. 들뜬 밑으로 연둣빛이 샌다
  const all = [...SHARDS, ...VOID].map(dir), SEG = 44, RG = 5;
  SHARDS.forEach((_, i) => {
    const c = all[i], u = new THREE.Vector3().crossVectors(Math.abs(c.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), c).normalize(), v = new THREE.Vector3().crossVectors(c, u), pos: number[] = [], col: number[] = [], tri: number[] = [], under: number[] = [], uc: number[] = [], ut: number[] = [];
    const reach = Array.from({ length: SEG }, (_x, j) => { const a = j / SEG * PI * 2, t = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); let r = 0.85; all.forEach((q, e) => { if (e === i) return; const b = t.dot(q); if (b > 1e-3) r = Math.min(r, Math.atan((1 - c.dot(q)) / b) * (e < SHARDS.length ? 1 : 1.06)); }); const jag = 0.012 + 0.02 * Math.abs(Math.sin(a * 4 + i * 2)) + 0.022 * rnd(i * 31 + j) + (rnd(i * 17 + j * 3) > 0.88 ? 0.03 : 0); const line = OUTLINE[i]; if (line) { const ca = Math.cos(a), sa = Math.sin(a), flat = line.map((l) => { const q = dir(l), h = Math.max(0.15, q.dot(c)); return [q.dot(u) / h, q.dot(v) / h]; }); let hit = 9; flat.forEach(([x0, y0], e) => { const [x1, y1] = flat[(e + 1) % flat.length], dx = x1 - x0, dy = y1 - y0, den = ca * dy - sa * dx; if (Math.abs(den) < 1e-6) return; const d = (x0 * dy - y0 * dx) / den, w = (x0 * sa - y0 * ca) / den; if (d > 0 && w >= -1e-6 && w <= 1 + 1e-6) hit = Math.min(hit, d); }); r = hit < 9 ? Math.atan(hit) : 0.1; } return { t, r: Math.max(0.05, r - Math.min(jag * (line ? 0.45 : 1), r * 0.3)), up: 0.001 + 0.003 * Math.max(0, Math.sin(a * 2 + i * 1.7) + 0.35 * Math.sin(a * 5 + i)) }; });
    const add = (d: THREE.Vector3, lift: number, s: number) => { pos.push(...on(d, lift, 260)); col.push(s, s, s); }, ray = (t: THREE.Vector3, a: number) => c.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)).normalize(); // 안쪽은 둘레로 고르게 다듬어 매끈한 판이 되게 한다
    const rings = Array.from({ length: RG }, (_x, e) => { const q = e === RG - 1 ? 1 : (e + 1) / RG * 0.96; const raw = reach.map(({ t, r: R }) => far(ray(t, R * q), 260)), even = (l: number[], n: number) => { for (let w = 0; w < n; w++) l = l.map((x, j) => (x * 2 + l[(j + 1) % SEG] + l[(j + SEG - 1) % SEG]) / 4); return l; }; return even(even(raw, [60, 24, 12, 6, 2][e]).map((x, j) => Math.max(x, raw[j])), [12, 6, 4, 2, 1][e]); }), mid = rings[0].reduce((a, x) => a + x, 0) / SEG, put3 = (d: THREE.Vector3, h: number, s: number) => { pos.push(...(c0.clone().addScaledVector(d, h).toArray() as P3)); col.push(s, s, s); }; put3(c, mid + 0.0032, 1);
    for (let r = 1; r <= RG; r++) reach.forEach(({ t, r: R, up }, j) => { const q = r === RG ? 1 : r / RG * 0.96, h = 0.003 + up * ramp(0.55, 1, q); put3(ray(t, R * q), rings[r - 1][j] + h, r === RG ? 1.75 : (1.08 - 0.42 * ramp(0.5, 0.95, q)) * (0.86 + 0.28 * rnd(i * 5 + r))); });
    for (const { t, r: R, up } of reach) add(ray(t, R * 0.985), 0.0018 + up, 0.5); // 얇은 단면
    for (const { t, r: R, up } of reach) { under.push(...on(ray(t, R * 0.97), 0.0016 + up, 260)); uc.push(1, 1, 1); } for (const { t, r: R } of reach) { under.push(...on(ray(t, R * 0.985), -0.001)); uc.push(1, 1, 1); }
    for (let j = 0; j < SEG; j++) { const j2 = (j + 1) % SEG; tri.push(0, 1 + j, 1 + j2); for (let r = 0; r < RG; r++) { const a = 1 + r * SEG + j, b = 1 + r * SEG + j2; tri.push(a, a + SEG, b, b, a + SEG, b + SEG); } ut.push(j, j + SEG, j2, j2, j + SEG, j2 + SEG); }
    put(mesh(pos, col, tri), L.shell); put(mesh(under, uc, ut), L.seep);
  });
  // 골을 따라 번개처럼 꺾이며 흐르는 연둣빛
  const crack = (pts: Array<[number, number]>, r: number) => put(sweep(pts.map((q) => on(dir(q), 0.0008)), [[r * 0.3, r * 0.3], [r, r * 0.6], [r * 0.8, r * 0.5], [r * 0.1, r * 0.1]], { seg: pts.length * 4, sec: Array.from({ length: 5 }, (_, i): [number, number] => [Math.cos(i / 5 * PI * 2), Math.sin(i / 5 * PI * 2)]) }), L.vein);
  crack([[0.1, 0.84], [0.05, 0.74], [0.12, 0.66], [0.02, 0.54]], 0.0012); crack([[0.72, 0.6], [0.58, 0.58], [0.5, 0.48], [0.34, 0.44], [0.2, 0.36]], 0.0014); crack([[0.58, 0.58], [0.52, 0.7]], 0.001); crack([[-0.25, 0.8], [-0.32, 0.68], [-0.24, 0.58], [-0.34, 0.5]], 0.0011);
  crack([[1.32, 0.2], [1.22, 0.08], [1.27, -0.05], [1.12, -0.16], [1.15, -0.29], [1.0, -0.44], [1.02, -0.57], [0.88, -0.68], [0.9, -0.81], [0.78, -0.95], [0.66, -1.03], [0.5, -1.06], [0.42, -1.0]], 0.0019); crack([[1.12, -0.16], [1.06, -0.08], [1.08, 0.02]], 0.0012); crack([[1.0, -0.44], [0.92, -0.45]], 0.001); crack([[0.66, -1.03], [0.6, -1.12]], 0.001); crack([[-1.02, 0.66], [-0.98, 0.5], [-1.08, 0.36], [-1.0, 0.18], [-1.12, 0.02], [-1.16, -0.24]], 0.0014);
}
/** 살의 잔주름과 얼룩: 처음 자세의 얼굴 자리로 그린다. 이마의 물결, 눈가의 겹, 코 밑에서 입가와 볼로 퍼지는 세로 주름, 목의 골 */
function skinned(m: THREE.Material): void {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'kecht';
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); s.uniforms.uFaceAt = { value: FACE.at }; s.uniforms.uFaceK = { value: FACE.k };
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uFaceAt; uniform float uFaceK;
float crease(float p){ return pow(abs(sin(p)),.85); }
float wrinkle(vec3 q){ float a=abs(q.x),n=vn(q*70.)-.5,n2=vn(q*190.+4.)-.5,front=smoothstep(-.045,-.005,q.z),h=0.;
 vec2 e=vec2(a-${EYE[0]},(q.y-.001)*1.28); float er=length(e),low=smoothstep(.004,-.01,e.y);
 float brow=smoothstep(.026,.034,q.y)*smoothstep(.1,.07,q.y); float arc=mix(q.y,er*.8,smoothstep(.0,.03,a)*smoothstep(.066,.04,q.y)); h+=(crease(arc*400.+n*3.2+a*14.)-.62)*brow*front*mix(1.,.4,smoothstep(.045,.06,q.y));
 h+=(crease(er*600.+n*2.6+n2*.8)-.62)*smoothstep(.026,.032,er)*smoothstep(.052,.036,er)*mix(.45,1.,low)*front;
 vec2 o=vec2(a,q.y+.02); float fan=atan(o.x,-o.y); float cheek=smoothstep(-.03,-.044,q.y)*smoothstep(-.108,-.085,q.y)*smoothstep(.005,.012,a)*smoothstep(.078,.05,a); float side=length(vec2(a-.012,(q.y-(${MOUTH}))*.8)); h+=(crease(mix(fan*21.,side*430.,smoothstep(-.056,-.07,q.y))+n*3.4+n2*1.2)-.62)*cheek*mix(1.,.5,smoothstep(-.064,-.074,q.y))*front*smoothstep(.002,.007,abs(q.y-(${MOUTH}))+max(0.,a-.024));
 h+=(crease(a*560.+n*2.)-.62)*smoothstep(.006,.0,abs(q.y+.05))*smoothstep(.014,.006,a)*front*.6;
 float neck=smoothstep(-.1,-.125,q.y); h+=(crease(atan(q.x,q.z+.085)*19.+n*3.+q.y*12.)-.62)*neck*.5;
 h*=.2+1.*smoothstep(.34,.66,vn(q*42.+2.)); return h+n2*.3+(vn(q*420.)-.5)*.28; }
void main() {`)
      .replace('#include <roughnessmap_fragment>', `{ vec3 q=(vBind-uFaceAt)/uFaceK; float fade=smoothstep(.0022,.0008,length(fwidth(q))); float w=wrinkle(q); gHgt=w*.62*fade; float b=fbm(q*26.+3.),c=fbm(q*60.+11.);
diffuseColor.rgb*=mix(vec3(.74,.92,1.),vec3(1.28,1.08,.9),smoothstep(.36,.66,b))*mix(.74,1.2,smoothstep(.3,.7,c)); diffuseColor.rgb*=1.+min(0.,w+.05)*.55*fade; diffuseColor.rgb*=1.-.8*exp(-pow((q.y-(${MOUTH}))/.0011,2.))*smoothstep(.031,.022,abs(q.x))*step(0.,q.z); }
#include <roughnessmap_fragment>`);
  };
}

/* ───────────── 몸 ───────────── */
export function kecht(f: Forge, m: Mats): void {
  const skin = m({ color: 0x505d5c, kind: 'stone', rough: SKIN_ROUGH, freq: 200, bump: 1 }), flesh = m({ color: 0x4a5655, kind: 'stone', rough: 0.66, freq: 130, bump: 1.2, crack: { freq: 8, w: 0.014, color: LIME, glow: 1.6, spread: 0.28, dark: 0.5 } }), under = m({ color: 0x43301f, kind: 'hide', rough: 0.85, freq: 60, bump: 2.4 });
  const shell = m(SHELL), amber = m(AMBER), pale = m(PALE), sinew = m(SINEW), vein = m({ color: LIME, kind: 'glow', glow: 1.25, pulse: 0.25 }), eye = m({ color: 0x929e86, kind: 'steel', metal: 0, rough: 0.22, freq: 8, bump: 0.05, coat: 1 }), crust = m({ color: 0x4e2f12, kind: 'stone', rough: 0.44, freq: 110, bump: 1.1, coat: 0.18 }), seep = m({ color: 0x1f6a10, kind: 'glow', glow: 0.55, pulse: 0.3 });
  const arm = (b: string) => /upperarm|lowerarm|hand|index|middle|ring|pinky|thumb|clavicle/.test(b); f.suit(flesh, flesh, 0, (b) => b !== 'Head' && (arm(b) || b === 'neck_01')); f.suit(under, under, 0, (b) => b !== 'Head' && !arm(b) && b !== 'neck_01');
  const K = new Kit(f), g = f.fig, n = g.at('neck_01'), H = g.at('Head'), py = g.at('pelvis').y; let seed = 1;
  const coat = (i: number): Mat => [shell, shell, amber, shell, pale, shell, shell][i % 7];
  const scale = (bone: string, p: P3, out: P3, w: number, h: number, mat: Mat, tilt = 0.12, spin = 0, o: Parameters<typeof scaleGeo>[3] = {}, down?: P3) => { seed++; f.part(scaleGeo(w, h, seed, o), mat, bone, hang(p, out, tilt, spin, down)); };
  /** 몸통 겉의 자리: th 앞이 0, 왼쪽이 + */
  const R = (th: number, l: number, lift = 0.03): P3 => { const r = K.body.rad(th, l * K.k) + lift; return [Math.sin(th) * r, K.body.a.y + l * K.k, Math.cos(th) * r]; }, O = (th: number, up = 0.12): P3 => [Math.sin(th), up, Math.cos(th)];
  const cord = (bone: string, pts: P3[], r: number, mat = sinew) => f.part(sweep(pts, [[r * 0.7, r * 0.7], [r, r], [r * 0.6, r * 0.6], [r * 0.85, r * 0.85], [r * 0.5, r * 0.5]], { seg: pts.length * 3, sec: Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i / 6 * PI * 2), Math.sin(i / 6 * PI * 2)]) }), mat, bone);

  // 목: 살 밑으로 힘줄이 굴곡지는 주름진 살. 아래로 갈수록 어깨에 퍼져 묻힌다
  f.part(sweep([[0, n.y - 0.075, n.z - 0.004], [0, n.y - 0.03, n.z], [0, n.y + 0.03, n.z + 0.004], [0, H.y + 0.035, H.z + 0.006]], [[0.112, 0.106], [0.086, 0.086], [0.066, 0.07], [0.06, 0.066]], { seg: 14, up: [0, 0, 1], twist: 0.12, sec: Array.from({ length: 44 }, (_, i): [number, number] => { const a = i / 44 * PI * 2, q = 1 + 0.045 * Math.sin(a * 6 + 0.6) + 0.028 * Math.sin(a * 10 + 2); return [Math.cos(a) * q, Math.sin(a) * q]; }) }), skin, 'neck_01');
  headOf(f, { skin, shell: crust, eye, vein, seep }, [0, H.y + 0.108, H.z + 0.088], 1.14);

  for (const s of [1, -1]) scale('spine_03', [s * 0.05, n.y - 0.05, n.z + 0.142], [s * 0.3, 0.4, 1], 0.13, 0.14, shell, 0.08, s * 0.25); seed -= 2;
  // 가슴과 배: 껍질판을 아래 줄부터 겹쳐 올린다. 줄마다 엇갈린다
  const rows: Array<[number, number, number, number, number]> = [[0.17, 5, 1.5, 0.12, 0.13], [0.29, 5, 1.4, 0.15, 0.17], [0.41, 5, 1.3, 0.17, 0.185], [0.535, 4, 1.05, 0.175, 0.185]];
  rows.forEach(([l, cnt, span, w, h], r) => { for (let i = 0; i < cnt; i++) { const u = cnt > 1 ? i / (cnt - 1) * 2 - 1 : 0, th = u * span + (r % 2 ? 0.1 : -0.06), j = (i * 3 + r * 5) % 11, y = l + 0.035 - 0.012 * rnd(i + r * 9); scale(r > 1 ? 'spine_03' : r > 0 ? 'spine_02' : 'spine_01', R(th, y, 0.012 + 0.006 * r + 0.008 * rnd(i * 3 + r)), O(th), w * (0.92 + 0.22 * rnd(j)), h * (0.9 + 0.25 * rnd(j + 4)), coat(i + r * 3), 0.1 + 0.08 * rnd(j + 1), (rnd(j + 2) - 0.5) * 0.4); } });
  // 등의 짧은 판 (망토 밑)
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const th = PI + (i / 3 * 2 - 1) * 0.75; scale(r ? 'spine_03' : 'spine_02', R(th, 0.3 + r * 0.12, 0.008), O(th), 0.15, 0.17, coat(i + r), 0.05); }
  // 가슴을 얽은 힘줄 가닥
  for (let i = 0; i < 30; i++) { const a = -1.3 + rnd(i) * 2.6, b = a + (rnd(i + 20) - 0.5) * 1.3, l0 = 0.46 - 0.08 * rnd(i + 5), l1 = 0.16 + 0.2 * rnd(i + 9); cord('spine_02', [0, 0.25, 0.5, 0.75, 1].map((u) => R(a + (b - a) * u + 0.12 * Math.sin(u * 7 + i), l0 + (l1 - l0) * u, 0.062 + 0.01 * Math.sin(u * 11 + i * 2))), 0.005 + 0.004 * rnd(i + 2)); }
  // 깃: 목 둘레에 비스듬히 선 판과 늘어진 힘줄 자락
  for (let i = 0; i < 11; i++) { const th = -2.75 + i * 0.55, s = Math.sin(th), c = Math.cos(th), front = ramp(0.2, 1, c); scale('spine_03', [s * 0.104, n.y + 0.052 - 0.055 * front, n.z + c * 0.104 + 0.008], [s * 0.55, 1, c * 0.75], 0.125 + 0.02 * rnd(i), 0.17 + 0.03 * rnd(i + 3), coat(i * 2 + 1), -0.04, (rnd(i + 7) - 0.5) * 0.4, {}, [s, -0.42 - 0.2 * front, c]); }
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) cord('spine_03', [[s * (0.1 - i * 0.012), n.y + 0.03 - i * 0.01, n.z - 0.04 + i * 0.03], [s * (0.115 - i * 0.02), n.y - 0.015, n.z + 0.105], [s * (0.06 - i * 0.012), n.y - 0.1 - i * 0.03, n.z + 0.172], [s * (0.03 + i * 0.03), n.y - 0.2 - i * 0.05, n.z + 0.19]], 0.012 - i * 0.002);

  // 허리: 힘줄을 꼬아 만든 띠
  for (let i = 0; i < 4; i++) { const pts = Array.from({ length: 25 }, (_, j) => { const u = j / 24 * PI * 2; return R(u, 0.055 + 0.014 * Math.sin(u * 5 + i * 1.6), 0.024 + 0.008 * Math.cos(u * 5 + i * 1.6)); }); cord('pelvis', pts, 0.0105, i % 2 ? sinew : under); }
  // 골반을 두른 판
  for (let i = 0; i < 9; i++) { const th = -PI * 0.8 + i * PI * 0.2; if (Math.abs(th) < 0.35) continue; scale('pelvis', R(th, 0.045, 0.024), O(th, 0.18), 0.135, 0.19 + 0.04 * rnd(i), coat(i + 2), 0.22, (rnd(i + 6) - 0.5) * 0.3); }

  const k0 = f.mark(), sh = g.at('upperarm_l'), el = g.at('lowerarm_l'), wr = g.at('hand_l');
  // 팔뚝 축 위의 자리 (팔은 옆으로 뻗은 처음 자세: 손 쪽이 축의 끝)
  const limb = (A: typeof K.fore, th: number, l: number, lift: number): { p: P3; o: P3 } => { const r = A.rad(th, Math.min(A.len, Math.max(0, l))) + lift, q = new THREE.Vector3().addScaledVector(A.x, Math.sin(th)).addScaledVector(A.z, Math.cos(th)); return { p: A.a.clone().addScaledVector(A.y, l).addScaledVector(q, r).toArray() as P3, o: q.toArray() as P3 }; }, along = (A: typeof K.fore): P3 => A.y.toArray() as P3;
  // 어깨: 팔을 덮어 내리는 판 네 줄. 위 줄이 아래 줄을 덮는다
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 5 - (r > 2 ? 1 : 0); i++) { const cnt = 5 - (r > 2 ? 1 : 0), th = -PI / 2 + (i / (cnt - 1) * 2 - 1) * (1.45 - r * 0.12) + (r % 2 ? 0.12 : 0), q = limb(K.arm, th, -0.015 + r * 0.058, 0.016 - r * 0.002); scale('upperarm_l', q.p, q.o, 0.145 - r * 0.006, 0.165, coat(i * 2 + r * 3), 0.15 - 0.02 * r, (rnd(i + r * 7) - 0.5) * 0.35, {}, along(K.arm)); }
  // 어깨와 목 사이를 잇는 판
  for (let i = 0; i < 3; i++) scale('clavicle_l', [sh.x - 0.075 - i * 0.012, sh.y + 0.07 + i * 0.004, sh.z - 0.055 + i * 0.05], [0.5, 1, (i - 1) * 0.5], 0.14, 0.17, coat(i + 4), 0.1, (i - 1) * 0.4, {}, [1, -0.35, 0]);
  // 팔뚝: 팔꿈치에서 손목까지 굳은 껍질이 덧자랐다. 바깥쪽이 두껍고 끝이 뭉툭한 돌기로 솟는다
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 6; i++) { const th = -PI / 2 + i / 6 * PI * 2 + (r % 2) * 0.5, outer = Math.max(0, Math.cos(th + PI / 2)), q = limb(K.fore, th, -0.005 + r * 0.058, 0.012 + 0.02 * outer); scale('lowerarm_l', q.p, q.o, 0.088 + 0.03 * outer, 0.115 + 0.02 * outer, r === 3 && i % 2 ? amber : coat(i + r * 2), 0.02 + 0.05 * outer, (rnd(i + r * 6) - 0.5) * 0.3, { dome: 0.24, th: 0.018 }, along(K.fore)); }
  for (let i = 0; i < 4; i++) { const q = limb(K.fore, -PI / 2 - 0.25 + 0.12 * (i % 2), 0.0 + i * 0.056, 0.03), t = limb(K.fore, -PI / 2 - 0.35, -0.045 + i * 0.05, 0.082 - i * 0.009); f.part(sweep([q.p, [(q.p[0] + t.p[0]) / 2, (q.p[1] + t.p[1]) / 2 + 0.006, (q.p[2] + t.p[2]) / 2], t.p], [[0.027, 0.02], [0.021, 0.015], [0.005, 0.004]], { seg: 7, sec: Array.from({ length: 8 }, (_, j): [number, number] => [Math.cos(j / 8 * PI * 2), Math.sin(j / 8 * PI * 2)]) }), i % 2 ? shell : amber, 'lowerarm_l'); }
  f.part(ball(0.052, 0.046, 0.05, 14), shell, 'lowerarm_l', [el.x, el.y + 0.006, el.z - 0.012]);
  // 손등과 손가락 마디에 붙은 껍질
  { const q = scaleGeo(0.088, 0.125, 77, { dome: 0.2, th: 0.014 }); f.part(q, shell, 'hand_l', hang([wr.x - 0.004, wr.y + 0.022, wr.z + 0.004], [0.1, 1, 0], 0.02, 0, [1, 0, 0])); for (let i = 0; i < 4; i++) f.part(ball(0.017, 0.013, 0.013, 9), i % 2 ? amber : shell, 'hand_l', [wr.x + 0.104, wr.y + 0.017, wr.z - 0.029 + i * 0.024]); }
  for (let i = 0; i < 4; i++) { const t0 = rnd(i) * 6, pts = Array.from({ length: 9 }, (_, j) => limb(K.arm, t0 + j * 0.55, 0.12 + j * 0.02, 0.012).p); cord('upperarm_l', pts, 0.006); }
  // 다리: 허벅지와 정강이의 판, 힘줄로 감은 맨발
  for (let r = 1; r >= 0; r--) for (let i = 0; i < 3; i++) { const th = -0.5 + i * 0.62 + r * 0.2, q = limb(K.thigh, th, 0.1 + r * 0.12, 0.012); scale('thigh_l', q.p, q.o, 0.13, 0.18, coat(i + r * 3 + 1), 0.09, (rnd(i + r) - 0.5) * 0.3, {}, along(K.thigh)); }
  { const q = limb(K.shin, 0, -0.045, 0.03); scale('calf_l', q.p, q.o, 0.125, 0.15, amber, -0.05, 0, { dome: 0.3, th: 0.016 }, along(K.shin)); }
  for (let r = 2; r >= 0; r--) for (let i = 0; i < 3; i++) { const th = -0.8 + i * 0.7 + (r % 2) * 0.25, q = limb(K.shin, th, 0.075 + r * 0.095, 0.012); scale('calf_l', q.p, q.o, 0.105, 0.15, coat(i * 2 + r), 0.1, (rnd(i + r * 3) - 0.5) * 0.3, { th: 0.014 }, along(K.shin)); }
  for (let i = 0; i < 3; i++) { const t0 = i * 2.1, pts = Array.from({ length: 12 }, (_, j) => limb(K.shin, t0 + j * 0.6, 0.08 + j * 0.026, 0.01).p); cord('calf_l', pts, 0.0065); }
  K.boot({ mat: flesh, second: under, sole: under, k: 1.05, shaft: 0.09 }); { const c = g.at('foot_l'); scale('foot_l', [c.x, 0.112, 0.035], [0, 1, 0.45], 0.105, 0.125, shell, 0.04, 0, { th: 0.014 }, [0, -0.3, 1]); for (let i = -1; i <= 1; i++) scale('ball_l', [c.x + i * 0.034, 0.062, 0.135], [i * 0.25, 1, 0.35], 0.046, 0.085, i ? amber : shell, 0.02, 0, { seg: 12, rings: 3 }, [i * 0.1, -0.35, 1]); }
  f.mirror(k0); void py;
}

/* ───────────── 망토의 판: 천의 점마다 한 장씩 걸려 흔들린다 ───────────── */
interface Slot { cloth: number; i: number; j: number; sign: number; tilt: number; spin: number; size: number; /** 가운데 선에서 벗어난 쪽 -1~1 */ side: number; row: number }
const BACK_C = 7, BACK_R = 9, FRONT_C = 4, FRONT_R = 5, CHIPS = 30;
const SLOTS: Slot[] = [], LOOKS: Look[] = [{ ...SHELL, crack: { ...SHELL.crack!, spread: 0.36 } }, AMBER, PALE, SINEW];
for (let r = 7; r >= 0; r--) for (let c = 0; c < (r % 2 ? 7 : 6); c++) { const W = (BACK_C - 1) * 4, cnt = r % 2 ? 7 : 6, u = (c + (r % 2 ? 0 : 0.5)) / 6; SLOTS.push({ cloth: 0, i: Math.round(Math.min(W - 1, Math.max(1, u * W))), j: Math.round(r * 3.7), sign: -1, tilt: 0.2 + 0.12 * rnd(r * 9 + c), spin: (rnd(r * 5 + c * 3) - 0.5) * 0.34, size: (1 + r * 0.045) * (0.94 + 0.2 * rnd(r + c * 7)), side: (c / (cnt - 1)) * 2 - 1, row: r }); }
for (let r = 3; r >= 0; r--) for (let c = 0; c < (r % 2 ? 3 : 2); c++) { const W = (FRONT_C - 1) * 4, u = r % 2 ? c / 2 : 0.25 + c * 0.5; SLOTS.push({ cloth: 1, i: Math.round(Math.min(W - 1, Math.max(1, u * W))), j: r * 3 + 1, sign: 1, tilt: 0.16, spin: (rnd(r * 3 + c) - 0.5) * 0.3, size: 0.72 + 0.1 * rnd(c + r), side: u * 2 - 1, row: r + 2 }); }
let MANTLE: { geo: THREE.BufferGeometry[] } | null = null;
/** 판과 부스러기를 재질마다 한 덩어리로. 판 하나가 뼈 하나를 따른다 */
function mantleGeo(): THREE.BufferGeometry[] {
  if (MANTLE) return MANTLE.geo; const by: THREE.BufferGeometry[][] = [[], [], [], []];
  const push = (g: THREE.BufferGeometry, bone: number, look: number) => { const n = g.attributes.position.count, P = g.attributes.position, b = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { b[i * 3] = P.getX(i) + (bone % 9) * 0.31; b[i * 3 + 1] = P.getY(i) - Math.floor(bone / 9) * 0.29; b[i * 3 + 2] = P.getZ(i); I[i * 4] = bone; W[i * 4] = 1; } g.setAttribute('bindPos', new THREE.BufferAttribute(b, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); by[look].push(g); };
  SLOTS.forEach((_s, b) => push(scaleGeo(0.155, 0.215, b + 200, { dome: 0.17, th: 0.013 }), b, [0, 1, 0, 0, 2, 0, 0, 1, 0][(b * 5 + 2) % 9]));
  // 판을 꿰맨 힘줄과 아래로 늘어진 올
  SLOTS.forEach((s, b) => { for (let i = 0; i < 2; i++) { const x = (rnd(b * 3 + i) - 0.5) * 0.13, L = 0.05 + 0.07 * rnd(b + i * 5) + (s.row > 6 ? 0.05 : 0), y = i ? -0.16 : 0.03, z = i ? 0.008 : 0.03; const g = sweep([[x, y, z], [x + 0.012 * Math.sin(b + i), y - L * 0.5, z + (i ? 0.004 : 0.022)], [x + 0.03 * Math.sin(b * 2 + i), y - L, z + 0.004]], [[0.005, 0.004], [0.004, 0.003], [0.0015, 0.001]], { seg: 3, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.85), 3)); push(g, b, 3); } });
  for (let i = 0; i < CHIPS; i++) push(scaleGeo(0.07 + 0.07 * rnd(i), 0.09 + 0.09 * rnd(i + 9), i + 400, { seg: 9, rings: 2, th: 0.012 }), SLOTS.length + i, i % 3);
  // 땅에 세울 큰 껍질 (허물 벽)
  push(scaleGeo(0.42, 0.7, 501, { dome: 0.26, th: 0.02, seg: 28, rings: 8, point: 0.1 }).translate(0, 0.35, 0), SLOTS.length + CHIPS, 0);
  for (let i = 0; i < 7; i++) push(scaleGeo(0.19, 0.24, 520 + i).applyMatrix4(hang([(i % 2 ? 0.09 : -0.09) + 0.03 * Math.sin(i * 2), 0.3 - Math.floor(i / 2) * 0.17, 0.085 - 0.02 * Math.abs(i - 3) * 0.4], [i % 2 ? 0.35 : -0.35, 0.1, 1], 0.1, (rnd(i) - 0.5) * 0.4)), SLOTS.length + CHIPS, i % 3);
  MANTLE = { geo: by.map((l) => { const g = mergeGeometries(l)!; for (const q of l) q.dispose(); return g; }) }; return MANTLE.geo;
}
/** 동작마다 망토가 하는 일. lift: 판이 들리는 정도 · part: 등 한가운데가 갈라져 벌어짐 · burst: 판이 터져 나가는 때 · grow: 다시 돋은 정도 · chips: 부스러기가 튀는 때와 세기 · slab: 큰 껍질 0 없음 · 1 손 · 2 땅 */
interface Shed { lift?: (t: number) => number; part?: (t: number) => number; burst?: [number, number]; grow?: (t: number, row: number) => number; chips?: Array<[number, number, 'hands' | 'back' | 'all']>; slab?: (t: number) => [number, number]; glow?: (t: number) => number; fist?: number; dust?: [number, 'hands' | 'all'] }
const SHED = new WeakMap<Act, Shed>(), shed = (a: Act, s: Shed): Act => { SHED.set(a, s); return a; };
let SOFT: THREE.DataTexture | null = null;
const softTex = (): THREE.DataTexture => { if (SOFT) return SOFT; const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, a = ramp(1, 0, Math.hypot(u, v)) ** 1.6, o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = Math.round(255 * a); } SOFT = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); SOFT.magFilter = SOFT.minFilter = THREE.LinearFilter; SOFT.needsUpdate = true; return SOFT; };
const FING = ['index', 'middle', 'ring', 'pinky'];

function mantleGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const box = doll.root.parent!, sheets = box.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !!o.geometry.attributes.bindPos), total = SLOTS.length + CHIPS + 1;
  const bones = Array.from({ length: total }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorld.makeScale(0, 0, 0); return b; }), skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const m of doll.mesh.material as THREE.MeshStandardMaterial[]) if (m.roughness === SKIN_ROUGH) skinned(m);
  doll.live.uRimK.value = 0.045; // 껍질과 살은 가장자리에 빛이 돌지 않는다
  const mats = LOOKS.map((l) => paint(l, doll.live)), meshes = mantleGeo().map((g, i) => { const m = new THREE.SkinnedMesh(g, mats[i]); m.bind(skel, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; box.add(m); return m; });
  const glowM = new THREE.SpriteMaterial({ map: softTex(), color: LIME, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }), glow = new THREE.Sprite(glowM); glow.visible = false; glow.frustumCulled = false; glow.renderOrder = 5; box.add(glow);
  const dust = Array.from({ length: 10 }, (_, i) => { const m = new THREE.SpriteMaterial({ map: softTex(), color: i % 3 ? 0xa9bd5a : 0x7f9440, transparent: true, depthWrite: false, opacity: 0 }), s = new THREE.Sprite(m); s.visible = false; s.frustumCulled = false; s.renderOrder = 4; box.add(s); return { s, m, p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9 }; });
  // 몸의 재질을 버릴 때 함께 버린다
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const m of mats) m.dispose(); for (const d of dust) d.m.dispose(); glowM.dispose(); skel.dispose(); for (const m of meshes) m.removeFromParent(); });
  // 손가락: 쉬는 손에서 주먹까지
  const curl: Array<{ b: THREE.Bone; q: THREE.Quaternion; a: number }> = []; for (const s of ['l', 'r']) { for (const n of FING) [62, 66, 40].forEach((a, i) => { const j = fig.names.indexOf(`${n}_0${i + 1}_${s}`); if (j >= 0) curl.push({ b: doll.bones[j], q: doll.bones[j].quaternion.clone(), a: a * PI / 180 }); }); [26, 18, 28].forEach((a, i) => { const j = fig.names.indexOf(`thumb_0${i + 1}_${s}`); if (j >= 0) curl.push({ b: doll.bones[j], q: doll.bones[j].quaternion.clone(), a: a * PI / 180 }); }); }
  const bone = (n: string) => doll.bones[fig.id(n)], hr = bone('hand_r'), hl = bone('hand_l'), chest = bone('spine_03');
  const st = SLOTS.map(() => ({ a: 0, v: 0, y: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), dir: new THREE.Vector3(), live: 1 })), chip = Array.from({ length: CHIPS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), age: 9, life: 1 }));
  const slab = { p: new THREE.Vector3(), q: new THREE.Quaternion(), was: 0 }; let T = Math.random() * 9, wasAct: Act | null = null, wasAt = 0, fist = 0.3, regrow = 1, nChip = 0;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), s3 = new THREE.Vector3(), Q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), B = new THREE.Matrix4(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
  const spray = (n: number, where: 'hands' | 'back' | 'all', k: number) => { for (let i = 0; i < n; i++) { const c = chip[nChip++ % CHIPS], a = Math.random() * PI * 2, up = Math.random(); if (where === 'hands') { c.p.setFromMatrixPosition((i % 2 ? hr : hl).matrixWorld); } else { c.p.copy(c0); c.p.y += (Math.random() - 0.6) * 0.9 * k; } c.v.set(Math.cos(a), 0.5 + up, Math.sin(a)).multiplyScalar(k * (where === 'all' ? 2.6 : 1.7) * (0.6 + 0.6 * Math.random())); if (where === 'back') c.v.addScaledVector(fw, -1.9 * k); if (where !== 'hands') c.p.addScaledVector(c.v, 0.1); c.q.setFromAxisAngle(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), a); c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(22); c.age = 0; c.life = 0.7 + 0.5 * Math.random(); } };
  const puff = (where: 'hands' | 'all', k: number) => { dust.forEach((d, i) => { const a = i / dust.length * PI * 2; if (where === 'hands') d.p.setFromMatrixPosition(hr.matrixWorld).lerp(P.setFromMatrixPosition(hl.matrixWorld), 0.5); else { d.p.copy(c0); d.p.y -= 0.35 * k * (i % 3); } d.v.set(Math.cos(a), 0.35 + 0.5 * Math.random(), Math.sin(a)).multiplyScalar(k * (where === 'all' ? 1.9 : 1.15) * (0.7 + 0.5 * Math.random())); d.age = 0; }); };
  return (act, at, dead, dt) => {
    T += dt; const k = doll.root.scale.x, S = act ? SHED.get(act) : undefined, from = act === wasAct && at >= wasAt ? wasAt : -1, hit = (a: number) => at >= a && from < a && at - a < 0.3; wasAct = act; wasAt = at;
    c0.setFromMatrixPosition(chest.matrixWorld); fw.set(0, 0, 1).applyQuaternion(doll.root.quaternion); rt.set(1, 0, 0).applyQuaternion(doll.root.quaternion);
    if (S?.chips) for (const [a, n, w] of S.chips) if (hit(a)) spray(n, w, k); if (S?.dust && hit(S.dust[0])) puff(S.dust[1], k); if (dead > 1.35 && dead - dt <= 1.35) spray(9, 'back', k * 0.6);
    const lift = S?.lift?.(at) ?? (dead >= 0 ? 0.35 * ramp(1.2, 1.6, dead) : 0), part = S?.part?.(at) ?? 0, bt = S?.burst ? at - S.burst[0] : -1, power = S?.burst?.[1] ?? 1; if (!S?.burst) regrow = Math.min(1, regrow + dt * 3);
    SLOTS.forEach((s, n) => {
      const e = st[n], sh = sheets[s.cloth], b = bones[n].matrixWorld; if (!sh) return; const W = (s.cloth ? FRONT_C - 1 : BACK_C - 1) * 4 + 1, H = (s.cloth ? FRONT_R - 1 : BACK_R - 1) * 4 + 1, A = sh.geometry.attributes.position.array as Float32Array, N = sh.geometry.attributes.normal.array as Float32Array, o = (s.j * W + s.i) * 3, dn = (Math.min(H - 1, s.j + 3) * W + s.i) * 3, up = (Math.max(0, s.j - 1) * W + s.i) * 3;
      if (bt >= 0 && bt < 1.1) { // 터져 나간다
        if (bt - dt <= 0 || from < 0) { e.dir.copy(e.p).sub(c0); e.dir.y = 0; if (e.dir.lengthSq() < 1e-6) e.dir.copy(fw).negate(); e.dir.normalize().addScaledVector(rt, s.side * 0.6).normalize(); e.dir.y = 0.5 + 0.7 * rnd(n + 3) - 0.05 * s.row; e.dir.multiplyScalar(k * power * (2.1 + 1.4 * rnd(n))); }
        P.copy(e.p).addScaledVector(e.dir, bt); P.y -= 4.2 * k * bt * bt; const low = doll.root.position.y + 0.02 * k; if (P.y < low) P.y = low; Q.copy(e.q).multiply(q1.setFromAxisAngle(X.set(rnd(n + 1) - 0.5, rnd(n + 2) - 0.5, rnd(n + 5) - 0.5).normalize(), bt * (6 + 8 * rnd(n)))); b.compose(P, Q, Y.setScalar(Math.max(1e-4, k * s.size * ramp(1.1, 0.65, bt)))); regrow = 0; return;
      }
      P.fromArray(A, o); Z.fromArray(N, o).multiplyScalar(s.sign); Y.set(A[up] - A[dn], A[up + 1] - A[dn + 1], A[up + 2] - A[dn + 2]).normalize(); if (!(Y.lengthSq() > 0.5)) Y.set(0, 1, 0); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-8) Z.copy(fw).multiplyScalar(s.sign); Z.normalize(); X.crossVectors(Y, Z);
      // 판마다 따로 까닥인다: 매단 자리가 움직이면 아래 끝이 한 박자 늦게 들린다
      const vy = dt > 0 ? THREE.MathUtils.clamp((P.y - e.y) / (dt * k), -3, 3) : 0; e.y = P.y; const goal = -vy * 0.1 + 0.03 * Math.sin(T * 2.1 + n * 1.7), h = Math.min(0.033, dt); e.v += ((goal - e.a) * 130 - e.v * 9) * h; e.a = THREE.MathUtils.clamp(e.a + e.v * h, -0.12, 0.7);
      const tilt = s.tilt + e.a + lift * (0.7 + 0.5 * rnd(n + 8)) + 0.25 * part, g = S?.grow ? S.grow(at, s.row) : bt >= 0 ? regrow : Math.max(regrow, 0);
      Q.setFromRotationMatrix(B.makeBasis(X, Y, Z)); if (part && !s.cloth) { P.addScaledVector(rt, -s.side * part * 0 + Math.sign(-s.side || 1) * -0.16 * part * k); Q.premultiply(q1.setFromAxisAngle(AY, Math.sign(s.side || 1) * -0.75 * part)); }
      Q.multiply(q1.setFromAxisAngle(AZ, s.spin)).multiply(q1.setFromAxisAngle(AX, -tilt)); P.addScaledVector(Z, 0.012 * k); e.p.copy(P); e.q.copy(Q); b.compose(P, Q, Z.setScalar(Math.max(1e-4, k * s.size * g)));
    });
    chip.forEach((c, i) => { const b = bones[SLOTS.length + i].matrixWorld; c.age += dt; if (c.age > c.life) { b.makeScale(0, 0, 0); return; } c.v.y -= 8 * k * dt; c.p.addScaledVector(c.v, dt); const low = doll.root.position.y + 0.015 * k; if (c.p.y < low) { c.p.y = low; c.v.multiplyScalar(0.4); c.v.y = 0; c.w.multiplyScalar(0.5); } const w = c.w.length(); if (w > 0.01) c.q.multiply(q1.setFromAxisAngle(X.copy(c.w).multiplyScalar(1 / w), w * dt)); b.compose(c.p, c.q, Y.setScalar(k * Math.max(1e-4, ramp(c.life, c.life * 0.6, c.age)))); });
    { const b = bones[total - 1].matrixWorld, [mode, sz] = S?.slab?.(at) ?? [0, 0]; if (!mode || sz < 0.01) b.makeScale(0, 0, 0); else { if (mode === 1) { slab.p.setFromMatrixPosition(hr.matrixWorld).lerp(P.setFromMatrixPosition(hl.matrixWorld), 0.5 * ramp(0.2, 0.34, at)); s3.copy(slab.p).sub(c0).normalize(); Z.copy(fw); Y.copy(AY).addScaledVector(s3, 0.8 * ramp(0.36, 0.1, at)).normalize(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); slab.q.setFromRotationMatrix(B.makeBasis(X, Y, Z)); } else { const g = 1 - Math.exp(-dt * 30); c1.copy(doll.root.position).addScaledVector(fw, 0.62 * k); c1.y = doll.root.position.y + 0.3 * k; slab.p.lerp(c1, g); slab.q.slerp(q1.copy(doll.root.quaternion), g); } b.compose(slab.p, slab.q, Y.setScalar(k * sz)); } }
    for (const d of dust) { d.age += dt; const u = d.age / 0.95; if (u >= 1) { d.s.visible = false; continue; } d.p.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * 3.4)); d.s.visible = true; d.s.position.copy(d.p); d.s.scale.setScalar(k * (0.16 + 0.75 * Math.sqrt(u))); d.m.opacity = 0.5 * Math.min(1, u * 9) * (1 - u) ** 1.5; }
    const gl = dead >= 0 ? 0 : S?.glow?.(at) ?? 0; glow.visible = gl > 0.01; if (gl > 0.01) { glow.position.copy(c0).addScaledVector(fw, -0.12 * k); glow.scale.setScalar(k * (0.7 + 0.8 * gl)); glowM.opacity = Math.min(1, 0.55 * gl); }
    const fg = dead >= 0 ? 0.1 : act ? S?.fist ?? 1 : 0.35; fist += (fg - fist) * (1 - Math.exp(-dt * 16)); for (const c of curl) c.b.quaternion.copy(c.q).multiply(q1.setFromAxisAngle(AX, c.a * fist));
  };
}

/* ───────────── 동작 ───────────── */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] });
/** 굽힌 만큼 내려앉는 높이 */
const drop = (a: number) => -0.86 * (1 - Math.cos(a));

export const kechtMoves: Moves = {
  idle: 'shieldIdle', calm: 'idle', run: 'walk', stride: 1.9, heft: 0.85, lean: 0.06, poise: 0.25, gear: mantleGear,
  // 걸음: 느리고 묵직하다. 디딜 때마다 망토의 무게가 실려 내려앉고 어깨가 디딘 발 쪽으로 넘어간다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.016 * d, bend: { pelvis: [0, 0, 0.035 * s], spine_02: [0.05 + 0.05 * d, -0.09 * s, 0.05 * s], spine_03: [0.03 * d, -0.06 * s, 0], Head: [-0.06 - 0.03 * d, 0.1 * s, -0.04 * s], upperarm_l: [0, 0, 0.1], upperarm_r: [0, 0, -0.1], lowerarm_l: [-0.25, 0, 0], lowerarm_r: [-0.25, 0, 0] } }; },
  attacks: [
    // 내리치기: 오른팔을 머리 뒤로 메어 올렸다가 허리를 접으며 껍질 팔뚝으로 내리찍고, 누른 채 반 박자 버틴다
    { keys: [[0, 'idle', 0], [1.0, 'idle', 0.5]], hit: 0.3, heat: (t) => 1 + 1.2 * bell(0.32, 0.12, t),
      bend: (t) => { const up = hump(0, 0.17, 0.21, 0.3, t), dn = hump(0.21, 0.31, 0.5, 0.92, t); return { spine_01: [-0.08 * up + 0.16 * dn, 0, 0], spine_02: [-0.12 * up + 0.16 * dn, -0.2 * up + 0.2 * dn, 0.06 * up], spine_03: [-0.12 * up + 0.12 * dn, -0.2 * up + 0.4 * dn, 0], Head: [0.05 * up - 0.18 * dn, 0.28 * up - 0.26 * dn, 0], upperarm_r: [-2.35 * up - 1.0 * dn, 0.55 * dn, -0.3 * up], lowerarm_r: [-1.35 * up - 0.45 * dn, 0, 0], upperarm_l: [-0.5 * up + 0.35 * dn, 0, 0.25 * up + 0.2 * dn], lowerarm_l: [-0.9 * up - 0.5 * dn, 0, 0], ...squat(0.2 * dn) }; },
      sway: (t) => ({ fwd: -0.05 * hump(0, 0.17, 0.21, 0.28, t) + 0.12 * hump(0.21, 0.31, 0.5, 0.9, t), up: 0.03 * hump(0, 0.17, 0.21, 0.28, t) + drop(0.2) * hump(0.21, 0.31, 0.5, 0.92, t), pitch: 0.07 * hump(0.21, 0.31, 0.5, 0.9, t) }) },
    // 후려치기: 왼팔을 옆으로 크게 벌려 감았다가 몸통을 돌리며 껍질 팔뚝으로 가로로 후려친다. 팔은 몸 앞을 지나 멈춘다
    { keys: [[0, 'idle', 0.5], [1.0, 'idle', 1.0]], hit: 0.32, heat: (t) => 1 + 1.2 * bell(0.34, 0.12, t),
      bend: (t) => { const w = hump(0, 0.18, 0.22, 0.32, t), sw = ramp(0.21, 0.36, t), on = hump(0.02, 0.18, 0.52, 0.95, t), th = hump(0.22, 0.34, 0.52, 0.95, t); return { spine_01: [0.05 * th, 0.12 * w - 0.14 * th, 0], spine_02: [0.06 * th, 0.24 * w - 0.26 * th, 0], spine_03: [0.05 * th, 0.24 * w - 0.28 * th, 0], Head: [0, -0.36 * w + 0.36 * th, 0], upperarm_l: [0, (0.35 - 1.65 * sw) * on, 1.3 * on], lowerarm_l: [0, (-0.55 - 0.2 * sw) * on, 0.1 * on], upperarm_r: [0.4 * th - 0.4 * w, 0, -0.3 * th], lowerarm_r: [-0.8 * w - 0.5 * th, 0, 0], ...squat(0.16 * th) }; },
      sway: (t) => ({ yaw: 0.14 * hump(0, 0.18, 0.22, 0.32, t) - 0.18 * hump(0.22, 0.34, 0.52, 0.92, t), fwd: 0.1 * hump(0.21, 0.33, 0.5, 0.9, t), up: drop(0.16) * hump(0.22, 0.34, 0.52, 0.95, t) }) },
  ],
  casts: {
    // 허물 벽: 오른손을 어깨 너머로 넘겨 망토의 큰 껍질을 뜯어내고, 두 손으로 앞땅에 박아 세운다(0.4초). 무릎을 낮춘 채 눌러 버티다가 일어선다
    kt_wall: shed({ whole: true, keys: [[0, 'idle', 0], [1.15, 'idle', 0.6]], heat: (t) => 1 + 1.6 * hump(0.3, 0.42, 0.7, 1.05, t),
      bend: (t) => { const re = hump(0, 0.15, 0.2, 0.34, t), pl = hump(0.24, 0.4, 0.72, 1.1, t); return { spine_01: [-0.06 * re + 0.2 * pl, 0, 0], spine_02: [-0.1 * re + 0.2 * pl, 0.26 * re, 0.08 * re], spine_03: [-0.1 * re + 0.14 * pl, 0.24 * re, 0], neck_01: [-0.1 * pl, 0, 0], Head: [0.1 * re - 0.24 * pl, -0.4 * re, 0], upperarm_r: [-2.5 * re - 0.85 * pl, 0.12 * pl, -0.2 * re], lowerarm_r: [-1.75 * re - 0.35 * pl, 0, 0], upperarm_l: [-0.7 * re - 0.85 * pl, -0.12 * pl, 0.1 * re], lowerarm_l: [-0.7 * re - 0.35 * pl, 0, 0], hand_l: [-0.5 * pl, 0, 0], hand_r: [-0.5 * pl, 0, 0], ...squat(0.5 * pl) }; },
      sway: (t) => ({ up: 0.03 * hump(0, 0.15, 0.2, 0.3, t) + drop(0.5) * hump(0.24, 0.4, 0.72, 1.1, t) + 0.006 * Math.sin(t * 60) * hump(0.38, 0.41, 0.46, 0.6, t), fwd: -0.04 * hump(0, 0.15, 0.2, 0.3, t) + 0.1 * hump(0.24, 0.4, 0.72, 1.1, t), pitch: 0.1 * hump(0.26, 0.4, 0.72, 1.08, t) }) },
      { fist: 0.35, lift: (t) => 0.55 * hump(0.05, 0.16, 0.22, 0.6, t), chips: [[0.17, 7, 'back'], [0.4, 8, 'hands']], slab: (t) => [t < 0.12 ? 0 : t < 0.385 ? 1 : 2, ramp(0.12, 0.2, t) * ramp(1.05, 0.8, t)] }),
    // 탈피: 두 팔을 끌어안고 등을 둥글게 말아 껍질을 가른 뒤(0.16초), 가슴을 내밀고 두 팔을 뒤로 벗어 던지며 성큼 앞으로 빠져나온다
    mech_kecht: shed({ keys: [[0, 'idle', 0], [0.95, 'idle', 0.5]], heat: (t) => 1.2 + 2.4 * hump(0, 0.14, 0.4, 0.8, t),
      bend: (t) => { const cu = hump(0, 0.12, 0.15, 0.28, t), ou = hump(0.15, 0.32, 0.5, 0.92, t), roll = hump(0.4, 0.55, 0.65, 0.9, t); return { spine_01: [0.22 * cu + 0.06 * ou, 0, 0], spine_02: [0.3 * cu - 0.16 * ou, 0, 0], spine_03: [0.3 * cu - 0.24 * ou, 0, 0.05 * roll], neck_01: [0.2 * cu + 0.05 * ou, 0, 0], Head: [0.25 * cu - 0.1 * ou, 0.15 * roll, 0], upperarm_l: [-0.85 * cu + 0.95 * ou, -0.5 * cu, 0.45 * ou], upperarm_r: [-0.85 * cu + 0.95 * ou, 0.5 * cu, -0.45 * ou], lowerarm_l: [-1.5 * cu - 0.2 * ou, -0.4 * cu, 0], lowerarm_r: [-1.5 * cu - 0.2 * ou, 0.4 * cu, 0], thigh_r: [-0.5 * ou, 0, 0], calf_r: [0.55 * ou, 0, 0], thigh_l: [0.3 * ou - 0.25 * cu, 0, 0], calf_l: [0.2 * ou + 0.5 * cu, 0, 0] }; },
      sway: (t) => ({ fwd: -0.06 * hump(0, 0.12, 0.15, 0.24, t) + 0.34 * hump(0.14, 0.32, 0.48, 0.95, t), up: -0.05 * hump(0, 0.12, 0.15, 0.26, t) - 0.05 * hump(0.2, 0.32, 0.5, 0.9, t), pitch: 0.06 * hump(0, 0.12, 0.15, 0.24, t) + 0.12 * hump(0.15, 0.3, 0.42, 0.85, t) }) },
      { fist: 0.1, part: (t) => ramp(0, 0.15, t), burst: [0.17, 0.62], grow: (t, r) => (t < 0.17 ? 1 : ramp(0.5 + r * 0.035, 0.68 + r * 0.035, t)), chips: [[0.17, 12, 'back']], glow: (t) => 1.1 * hump(0.02, 0.15, 0.2, 0.5, t) }),
    // 독 껍질: 두 손을 벌렸다가 가슴 앞에서 껍질을 맞잡아 으스러뜨린다(0.3초). 온몸을 떨며 쥐어짠 뒤 손을 펴 가루를 턴다
    kt_venom: shed({ keys: [[0, 'idle', 0.3], [1.0, 'idle', 0.8]], heat: (t) => 1.1 + 2.2 * hump(0.16, 0.3, 0.5, 0.9, t),
      bend: (t) => { const op = hump(0, 0.15, 0.18, 0.29, t), cr = hump(0.18, 0.3, 0.54, 0.76, t), fl = hump(0.56, 0.68, 0.76, 0.97, t), tr = Math.sin(t * 72) * 0.025 * hump(0.28, 0.32, 0.5, 0.6, t); return { spine_02: [-0.1 * op + 0.12 * cr, 0, 0], spine_03: [-0.14 * op + 0.14 * cr, tr, 0], Head: [-0.12 * op + 0.16 * cr - 0.05 * fl, 0, 0], clavicle_l: [0, 0, 0.1 * op], clavicle_r: [0, 0, -0.1 * op], upperarm_l: [-0.6 * op - 0.95 * cr - 0.7 * fl, 0.35 * op - 0.1 * cr, 0.8 * op + 0.42 * cr + 0.3 * fl], upperarm_r: [-0.6 * op - 0.95 * cr - 0.7 * fl, -0.35 * op + 0.1 * cr, -0.8 * op - 0.42 * cr - 0.3 * fl], lowerarm_l: [-0.7 * op - 0.75 * cr - 0.6 * fl, -0.95 * cr + tr, 0], lowerarm_r: [-0.7 * op - 0.75 * cr - 0.6 * fl, 0.95 * cr + tr, 0], ...squat(0.2 * cr) }; },
      sway: (t) => ({ up: 0.03 * hump(0, 0.15, 0.18, 0.28, t) + drop(0.2) * hump(0.18, 0.3, 0.54, 0.76, t), pitch: -0.05 * hump(0, 0.15, 0.18, 0.28, t) + 0.05 * hump(0.18, 0.3, 0.54, 0.8, t) }) },
      { fist: 1, lift: (t) => 0.5 * bell(0.34, 0.09, t) + 0.12 * hump(0.3, 0.4, 0.5, 0.8, t), chips: [[0.3, 12, 'hands']], dust: [0.3, 'hands'], glow: (t) => 0.4 * hump(0.1, 0.3, 0.34, 0.6, t) }),
    // 대탈피: 무릎이 땅에 닿도록 웅크려 온몸을 끌어안고(0.7초까지) 등에서 연둣빛이 샌다. 1초에 온몸을 펴며 껍질을 모조리 터뜨리고, 팔을 활짝 벌린 채 새 살로 버틴다. 껍질이 어깨부터 다시 돋는 동안 팔을 내린다
    ult: shed({ whole: true, keys: [[0, 'idle', 0], [2.5, 'idle', 1.5]], heat: (t) => 1.4 + 3.4 * hump(0.35, 1.0, 1.7, 2.4, t),
      bend: (t) => { const cu = hump(0.02, 0.55, 0.88, 1.04, t), ou = hump(0.92, 1.08, 1.75, 2.4, t), tr = Math.sin(t * 64) * 0.02 * hump(0.45, 0.8, 0.95, 1.05, t), br = Math.sin((t - 1.1) * 5) * ou; return { spine_01: [0.32 * cu - 0.06 * ou, 0, 0], spine_02: [0.36 * cu - 0.16 * ou - 0.02 * br, tr, 0], spine_03: [0.34 * cu - 0.2 * ou - 0.02 * br, 0, tr], neck_01: [0.25 * cu - 0.12 * ou, 0, 0], Head: [0.3 * cu - 0.3 * ou, 0, 0], clavicle_l: [0, 0, 0.18 * ou], clavicle_r: [0, 0, -0.18 * ou], upperarm_l: [-1.0 * cu - 0.12 * ou, -0.45 * cu, 0.12 * cu + (1.75 + 0.04 * br) * ou], upperarm_r: [-1.0 * cu - 0.12 * ou, 0.45 * cu, -0.12 * cu - (1.75 + 0.04 * br) * ou], lowerarm_l: [-1.35 * cu, -0.6 * cu, 0.32 * ou], lowerarm_r: [-1.35 * cu, 0.6 * cu, -0.32 * ou], ...squat(0.95 * cu), ...(ou > 0 ? { thigh_l: [-0.95 * cu - 0.16 * ou, 0, 0.26 * ou], thigh_r: [-0.95 * cu + 0.1 * ou, 0, -0.26 * ou], calf_l: [1.9 * cu + 0.16 * ou, 0, -0.1 * ou], calf_r: [1.9 * cu + 0.16 * ou, 0, 0.1 * ou], foot_l: [-0.95 * cu, 0, -0.16 * ou], foot_r: [-0.95 * cu, 0, 0.16 * ou] } as Record<string, P3> : {}) }; },
      sway: (t) => ({ up: drop(0.95) * hump(0.02, 0.55, 0.88, 1.02, t) + 0.16 * bell(1.12, 0.1, t) - 0.045 * hump(1.0, 1.2, 1.75, 2.4, t), pitch: 0.1 * hump(0.05, 0.55, 0.88, 1.0, t) - 0.1 * hump(0.94, 1.08, 1.6, 2.2, t) }) },
      { fist: 0.15, lift: (t) => 0.5 * ramp(0.5, 0.98, t) + 0.1 * Math.sin(t * 50) * ramp(0.5, 0.9, t), part: (t) => 0.6 * ramp(0.6, 0.98, t), burst: [1.0, 1.25], grow: (t, r) => (t < 1.0 ? 1 : ramp(1.72 + r * 0.05, 2.0 + r * 0.05, t)), chips: [[0.62, 4, 'back'], [1.0, 26, 'all']], dust: [1.02, 'all'], glow: (t) => 0.7 * ramp(0.5, 0.95, t) * ramp(1.05, 1.0, t) + 1.9 * hump(0.98, 1.03, 1.08, 1.6, t) }),
  },
  // 쓰러짐: 움찔 물러나 가슴을 움켜쥐고 한 무릎이 꺾여 주저앉는다. 고개가 떨어지고 껍질이 들뜨며 한쪽으로 기울어, 꿇은 채 옆으로 무너져 눕는다
  death: { keys: [[0, 'hit', 0.08], [0.2, 'hit', 0.3], [0.8, 'kneel', 0.6], [1.15, 'kneel', 0.75], [2.1, 'kneel', 1.1]], heat: (t) => 0.05 + 1.5 * ramp(1.4, 0.3, t),
    bend: (t) => { const cl = hump(0.06, 0.3, 0.55, 0.95, t), sag = hump(0.5, 1.05, 1.2, 1.7, t); const lie = ramp(1.05, 1.62, t); return { pelvis: [0, 0, 1.3 * lie * lie + 0.05 * bell(1.66, 0.05, t)], spine_02: [0.16 * sag, 0, 0.08 * lie], spine_03: [0.14 * sag, 0, 0.1 * lie], neck_01: [0.16 * sag, 0, 0], Head: [0.26 * sag, 0, 0], upperarm_l: [-0.35 * cl, -0.3 * cl, 0.12 * cl], lowerarm_l: [-0.9 * cl, -0.5 * cl, 0] }; },
    sway: (t) => ({ fwd: -0.09 * ramp(0.02, 0.3, t), up: -0.2 * ramp(1.15, 1.62, t) ** 2 }) },
  clothLooks: [{ color: 0x3a281a, kind: 'hide', rough: 0.8, freq: 60, bump: 1.8 }],
  cloth: [
    // 망토의 바탕: 힘줄을 엮은 얇은 막. 판은 이 위에 걸린다
    { bone: 'spine_03', look: 0, len: 1.05, rows: BACK_R, flare: 1.42, stiff: 0.06, wind: 0.32, pleat: [3, 0.014], drop: [0, -1, 0.05], hem: (u) => 0.88 + 0.12 * Math.abs(Math.sin(u * 8.3 + 0.7)), top: [[-0.235, 1.4, -0.07], [-0.17, 1.43, -0.13], [-0.09, 1.45, -0.17], [0, 1.455, -0.185], [0.09, 1.45, -0.17], [0.17, 1.43, -0.13], [0.235, 1.4, -0.07]] },
    { bone: 'pelvis', look: 0, len: 0.46, rows: FRONT_R, flare: 1.12, stiff: 0.24, wind: 0.5, pleat: [1, 0.006], drop: [0, -1, 0.07], hem: (u) => 1 - 0.2 * (Math.abs(u - 0.5) * 2) ** 2, top: [[-0.085, 0.965, 0.13], [-0.03, 0.96, 0.152], [0.03, 0.96, 0.152], [0.085, 0.965, 0.13]] },
  ],
};
/** 귀환 자세 (home.ts): 우뚝 선 채 숨을 고르고, 등을 가르듯 몸을 떨며 고개를 숙인다 */
export const kechtHome: Act = shed({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 3.6 * ramp(0.5, 2.3, t),
  bend: (t) => { const b = ramp(0.2, 1.3, t), tr = Math.sin(t * 58) * 0.014 * hump(1.0, 1.8, 2.5, 2.9, t); return { spine_02: [0.12 * b, tr, 0], spine_03: [0.16 * b, 0, tr], neck_01: [0.12 * b, 0, 0], Head: [0.26 * b, 0, 0], upperarm_l: [-0.1 * b, 0, 0.06 * b], upperarm_r: [-0.1 * b, 0, -0.06 * b] }; } },
{ fist: 0.6, lift: (t) => 0.2 * ramp(0.8, 2.4, t), part: (t) => 0.55 * ramp(1.0, 2.5, t), glow: (t) => 1.1 * ramp(0.7, 2.4, t) * ramp(3.4, 2.9, t), chips: [[1.7, 3, 'back'], [2.4, 4, 'back']] });
