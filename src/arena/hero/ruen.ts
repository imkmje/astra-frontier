/** 루엔: 정원사. 민머리에 희끗한 수염, 검은 생체 갑피 위로 이끼와 호박빛 꽃이 핀 어깨, 팔에 감긴 덩굴, 등의 모종 바구니, 싹이 말린 산 나무 지팡이 */
import * as THREE from 'three';
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, move, PI, tuft } from './kit';
import { faceOf } from './face';
import { itemsOf } from './lady';
import { bristles, peel, stubble } from './ironclad';
import { mold } from './mold';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
type Mat = THREE.Material;
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const V = (p: P3) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, 1);
/** 모양을 p 에 놓고 from 축이 dir 을 보게 돌린다 */
const face = (p: P3, dir: P3, from = UP, spin = 0, k = 1): THREE.Matrix4 => new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromUnitVectors(from, V(dir).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(from, spin)), new THREE.Vector3(k, k, k));
/** 잎 한 장: 밑동이 원점, +z 로 뻗고 가운데 잎맥을 따라 살짝 접혔다 */
function leafGeo(len: number, w: number, curl = 0.25, round = 0): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 6, 9).rotateX(PI / 2), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = (z + 1) / 2, wide = round ? Math.sin(PI * (0.08 + 0.92 * t) * 0.98) ** 0.45 * (0.55 + 0.6 * t) : Math.max(0, Math.sin(Math.min(1, t * 1.25) * PI)) ** 0.7 * (1 - 0.35 * t); P.setXYZ(i, x * w * wide, y * w * 0.09 + Math.abs(x) * w * 0.42 * wide - curl * len * t * t, t * len); }
  g.computeVertexNormals(); return g;
}
/** 꽃 한 송이: 꽃잎 다섯과 가운데 꽃술. 위가 +y */
function petals(r: number, n = 5, cup = 0.5): THREE.BufferGeometry[] { return Array.from({ length: n }, (_, i) => leafGeo(r, r * 0.5, -cup, 1).applyMatrix4(M([0, 0, 0], [-0.25, i / n * PI * 2, 0]))); }

interface HeadLook { skin: Mat; dark: Mat; gray: Mat; white: Mat; iris: Mat; pupil: Mat; vine: Mat }
/** 쉰 줄의 온화한 얼굴 */
const head = () => mold({ male: 1, maleOld: 0.5, 'head-oval': 0.3, 'nose-hump-incr': 0.3, 'cheek-bones-incr': 0.3, 'x-mouth-corner-puller': 0.2 }, { brow: { y: 0.0135, arch: 0.0042, th: 0.0036, n: 170, r: 0.0005 }, lipK: 0.45, lash: 0.6 }, { tall: 0.9, wide: 1.065 });
/** 민머리 사내의 머리: 얼굴과 짧은 수염, 살갗을 타고 오르는 덩굴. at: 두 눈 가운데 */
function headOf(f: Forge, L: HeadLook, at: P3, k: number): void {
  const D = head(), half = new Int16Array(bytes(D.pos)), n = half.length / 3, P: number[] = [];
  for (let i = 0; i < n; i++) P.push(half[i * 3] * D.step, half[i * 3 + 1] * D.step, half[i * 3 + 2] * D.step);
  for (let i = 0; i < n; i++) P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const N = P.length / 3, X = M(at, [0, 0, 0], k), put = (q: THREE.BufferGeometry, m: Mat) => f.part(q, m, 'Head', X);
  const fi = f.mark(); faceOf(f, D, { ...L, hair: L.dark, lock: L.gray }, at, k, [0, -0.02, -0.165]); const it = itemsOf(f), Q = it[fi].geo; it.splice(it.length - 55, 55);
  // 수염: 살갗에서 떠낸 바탕 위에 짧은 털을 심는다. 턱 끝으로 갈수록 길고, 군데군데 희다
  const chin = (x: number, y: number) => Math.exp(-((x / 0.034) ** 2) - ((y + 0.09) / 0.026) ** 2);
  f.part(peel(Q, at, k, (x, y, z) => stubble(x, y, z) - 0.14, (h, x, y) => ({ up: -0.001 + (0.0028 + 0.003 * chin(x, y)) * ramp(0, 0.7, h), tone: 0.85, skin: ramp(0.55, 0.02, h) }), [3.6, 2.7, 2]), L.dark, 'Head');
  for (const [n, seed, m] of [[2500, 11, L.dark], [1000, 29, L.gray]] as const) f.part(bristles(Q, at, k, n, (x, y, z) => stubble(x, y, z) ** 0.9 * (seed > 20 ? 0.3 + chin(x, y) : 1), (x, y, _z, r) => ({ len: (0.0045 + 0.005 * chin(x, y)) * (0.7 + 0.6 * r), lay: [x * 7, -1, 0.3], w: 0.0019, c: 0.7 + 0.6 * r }), seed), m, 'Head');
  // 공생체의 가는 덩굴: 목깃에서 왼쪽 귀 뒤를 지나 정수리 쪽으로 기어오른다
  const c0 = new THREE.Vector3(0, 0.02, -0.065), dirs = Array.from({ length: N }, (_, i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(c0)), len = dirs.map((d) => d.length()); dirs.forEach((d) => d.normalize());
  const on = (d: THREE.Vector3, lift: number): P3 => { const best: Array<[number, number]> = []; for (let i = 0; i < N; i++) { const q = d.dot(dirs[i]); if (best.length < 4 || q > best[3][0]) { best.push([q, len[i]]); best.sort((u, v) => v[0] - u[0]); if (best.length > 4) best.pop(); } } let w = 0, r = 0; for (const [q, l] of best) { const e = 1 / (1.00001 - q); w += e; r += l * e; } return c0.clone().addScaledVector(d, r / w + lift).toArray() as P3; };
  const creep = (pts: Array<[number, number]>, r: number) => put(sweep(pts.map(([lon, lat]) => on(new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)), r * 0.35)), [[r, r * 0.7], [r * 0.85, r * 0.6], [r * 0.6, r * 0.45], [r * 0.12, r * 0.1]], { seg: 22 }), L.vine);
  creep([[2.5, -0.75], [2.3, -0.35], [2.05, 0.0], [2.1, 0.35], [1.75, 0.6], [1.3, 0.75]], 0.0032); creep([[2.2, -0.2], [2.45, 0.1], [2.6, 0.45], [2.3, 0.8]], 0.0026); creep([[2.05, 0.0], [1.75, 0.12], [1.55, 0.36], [1.62, 0.52]], 0.0022); creep([[-2.6, -0.75], [-2.5, -0.4], [-2.3, -0.12], [-2.38, 0.14]], 0.0026);
}

export function ruen(f: Forge, m: Mats): void {
  const shell = m({ color: 0x231f16, kind: 'hide', metal: 0, rough: 0.74, freq: 17, bump: 0.75, crack: { freq: 6.5, w: 0.009, color: 0xf5a83a, glow: 1.5, spread: 0.5, dark: 0.6 } }), rim = m({ color: 0x353021, kind: 'hide', metal: 0, rough: 0.66, freq: 40, bump: 0.9 }), under = m({ color: 0x14150f, kind: 'hide', rough: 0.6, freq: 90, bump: 1.4 }), bark = m({ color: 0x5e452c, kind: 'stone', rough: 0.85, freq: 64, bump: 2.3 }), wood = m({ color: 0x7a5a36, kind: 'stone', rough: 0.7, freq: 90, bump: 1.6, coat: 0.15 });
  const vine = m({ color: 0x4d8a36, kind: 'hide', rough: 0.5, freq: 150, bump: 1, coat: 0.3 }), leaf = m({ color: 0x86cc5e, kind: 'cloth', rough: 0.55, freq: 260, bump: 0.6 }), leaf2 = m({ color: 0x5fa544, kind: 'cloth', rough: 0.6, freq: 260, bump: 0.6 }), moss = m({ color: 0x74912f, kind: 'cloth', rough: 0.95, freq: 300, bump: 1.6 }), petal = m({ color: 0xf7b93a, kind: 'cloth', rough: 0.5, freq: 300, bump: 0.4, glow: 0.35 }), pollen = m({ color: 0xf5a524, kind: 'glow', glow: 1.25, pulse: 0.3 });
  const skin = m({ color: 0x96623f, kind: 'stone', rough: 0.6, freq: 70, bump: 0.22 }), dark = m({ color: 0x4a3e35, kind: 'cloth', rough: 1, freq: 400, bump: 0.2 }), gray = m({ color: 0x968c80, kind: 'cloth', rough: 1, freq: 400, bump: 0.2 }), eyeW = m({ color: 0xe3e0d8, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x6b5a3a, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0c0a08, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const leather = m({ color: 0x4d3724, kind: 'hide', rough: 0.62, freq: 80, bump: 1.3 }), linen = m({ color: 0x9a8a62, kind: 'cloth', rough: 0.9, freq: 340, bump: 1.5 }), iron = m({ color: 0x7c7e76, kind: 'steel', metal: 0.85, rough: 0.42, freq: 70 }), gourd = m({ color: 0xb98d3e, kind: 'stone', rough: 0.36, freq: 30, bump: 0.6, coat: 0.5 });
  const T = { w: 0.007, h: 0.004, mat: rim }, P = { mat: shell, trim: T }; f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, py = g.at('pelvis').y, n = g.at('neck_01'), H = g.at('Head');
  /** 잎: 밑동 p 에서 dir 로 */
  const leafAt = (bone: string, p: P3, dir: P3, len: number, mat = leaf, spin = 0) => f.part(leafGeo(len, len * 0.36), mat, bone, face(p, dir, FW, spin));
  /** 꽃: 줄기 없이 겉에 붙은 한 송이. up 이 꽃이 보는 쪽 */
  const flower = (bone: string, p: P3, up: P3, r: number, spin = 0) => { const X = face(p, up, UP, spin); for (const q of petals(r)) f.part(q, petal, bone, X); f.part(ball(r * 0.3, r * 0.22, r * 0.3, 10), pollen, bone, X.clone().multiply(M([0, r * 0.12, 0]))); };
  /** 덩굴: 길을 따라 가늘어지고 마디마다 잎이 난다 */
  const creeper = (bone: string, path: P3[], r: number, leaves = 0, mat = vine) => { f.part(sweep(path, [[r, r], [r * 0.9, r * 0.9], [r * 0.75, r * 0.75], [r * 0.3, r * 0.3]], { seg: Math.max(12, path.length * 6) }), mat, bone); const C = new THREE.CatmullRomCurve3(path.map(V)); for (let i = 0; i < leaves; i++) { const u = (i + 0.6) / (leaves + 0.4), p = C.getPoint(u), t = C.getTangent(u), out = new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.6).add(new THREE.Vector3(Math.sin(i * 2.4) * 0.6, 0.5, Math.cos(i * 2.4) * 0.6)).addScaledVector(t, 0.4); leafAt(bone, p.toArray() as P3, out.toArray() as P3, 0.045 + 0.018 * ((i * 7) % 3), i % 2 ? leaf : leaf2, i * 1.3); } };
  // 가슴: 잎맥처럼 갈라진 갑피. 가운데 맥에서 곁맥이 비스듬히 뻗는다
  K.chest({ ...P, pec: 0.036, ridge: 0.014, th: 0.022, grooves: [{ line: [[0, 0.2], [0, 0.57]], w: 0.0028, d: 0.008 }, ...[0.29, 0.37, 0.45].map((l) => ({ line: [[0.006, l], [0.07, l + 0.045], [0.15, l + 0.06]] as Array<[number, number]>, w: 0.0024, d: 0.007, both: true })), { line: [[0.012, 0.52], [0.06, 0.56], [0.11, 0.565]], w: 0.0022, d: 0.006, both: true }] });
  K.lames(4, { ...P, step: 0.042, h: 0.06, w: 0.17, trim: { ...T, w: 0.005 } }); K.spine({ ...P, grooves: [{ line: [[0, 0.18], [0, 0.58]], w: 0.003, d: 0.008 }, ...[0.3, 0.4, 0.5].map((l) => ({ line: [[0.006, l], [0.08, l + 0.04]] as Array<[number, number]>, w: 0.0024, d: 0.007, both: true }))] });
  // 띠와 도구: 씨앗 주머니(오른쪽 앞), 모종삽(왼쪽), 물 호리병(왼쪽 뒤)
  K.belt({ mat: leather, l: 0.03, h: 0.05, trim: { w: 0.006, h: 0.003, mat: rim } }); f.part(ring(0.026, 0.006, 20), wood, 'pelvis', [0, py + 0.045, 0.158]); f.part(ball(0.013, 0.013, 0.008, 12), pollen, 'pelvis', [0, py + 0.045, 0.162]);
  const pz = 0.118; f.part(soft(0.1, 0.105, 0.058, 0.026, 3), linen, 'pelvis', M([-0.135, py - 0.03, pz], [0.05, -0.5, 0.04])); f.part(soft(0.108, 0.05, 0.064, 0.02, 3), leather, 'pelvis', M([-0.135, py + 0.018, pz + 0.002], [0.12, -0.5, 0.04])); f.part(ring(0.03, 0.0045, 18), wood, 'pelvis', M([-0.139, py + 0.035, pz + 0.004], [PI / 2 + 0.1, 0, 0])); f.part(ball(0.011, 0.011, 0.007, 10), wood, 'pelvis', M([-0.151, py + 0.0, pz + 0.035], [0, -0.5, 0]));
  for (let i = 0; i < 5; i++) f.part(ball(0.011, 0.008, 0.014, 8), i % 2 ? wood : pollen, 'pelvis', [-0.165 + i * 0.016, py + 0.047 + (i % 2) * 0.006, pz + 0.01 + (i % 3) * 0.008]);
  // 모종삽: 나무 자루와 오목한 쇠 날, 가죽 고리에 걸었다
  { const X = M([0.168, py - 0.02, 0.07], [0.12, 0.5, -0.1]); f.part(turn([[0.013, 0], [0.016, 0.03], [0.012, 0.09], [0.015, 0.105], [0, 0.112]], 10), wood, 'pelvis', X.clone().multiply(M([0, 0.0, 0]))); f.part(turn([[0.006, 0], [0.006, -0.05]], 8), iron, 'pelvis', X); const bl = sweep([[0, -0.045, 0], [0, -0.1, 0.006], [0, -0.17, 0.002], [0, -0.205, -0.004]], [[0.012, 0.004], [0.034, 0.004], [0.03, 0.004], [0.004, 0.002]], { seg: 12, sec: [[-1, 0.9], [-0.5, 0.1], [0, -0.4], [0.5, 0.1], [1, 0.9], [0.5, 0.5], [0, 0.1], [-0.5, 0.5]], up: [0, 0, 1] }); f.part(bl, iron, 'pelvis', X); f.part(ring(0.02, 0.005, 16), leather, 'pelvis', X.clone().multiply(M([0, -0.03, 0], [PI / 2, 0, 0]))); }
  // 호리병: 허리 뒤 왼쪽에 끈으로 맸다
  { const X = M([0.12, py - 0.045, -0.15], [-0.25, 0, 0.2]); f.part(turn([[0, -0.07], [0.04, -0.062], [0.056, -0.025], [0.045, 0.012], [0.022, 0.03], [0.034, 0.052], [0.03, 0.075], [0.012, 0.088], [0.012, 0.1], [0, 0.102]], 16, 1.4), gourd, 'pelvis', X); f.part(turn([[0.013, 0.098], [0.015, 0.118], [0, 0.122]], 8), wood, 'pelvis', X); f.part(ring(0.024, 0.004, 16).rotateX(PI / 2), leather, 'pelvis', X.clone().multiply(M([0, 0.03, 0]))); }
  // 목: 살갗과 높이 선 갑피 깃. 앞은 벌어졌다
  f.part(sweep([[0, n.y - 0.05, n.z - 0.005], [0, n.y + 0.03, n.z + 0.004], [0, H.y + 0.03, H.z + 0.006]], [[0.064, 0.066], [0.056, 0.06], [0.055, 0.06]], { seg: 8, up: [0, 0, 1] }), skin, 'neck_01');
  for (const s of [1, -1]) { f.part(sweep([[s * 0.03, n.y - 0.035, n.z + 0.118], [s * 0.094, n.y + 0.02, n.z + 0.062], [s * 0.1, n.y + 0.048, n.z - 0.04], [0, n.y + 0.056, n.z - 0.098]], [[0.007, 0.03], [0.009, 0.052], [0.009, 0.06], [0.009, 0.058]], { seg: 18, up: [0, 1, 0] }), shell, 'spine_03'); f.part(sweep([[s * 0.028, n.y - 0.012, n.z + 0.124], [s * 0.1, n.y + 0.07, n.z + 0.064], [s * 0.107, n.y + 0.106, n.z - 0.04], [0, n.y + 0.116, n.z - 0.104]], [[0.004, 0.004], [0.005, 0.005]], { seg: 18 }), rim, 'spine_03'); }
  headOf(f, { skin, dark, gray, white: eyeW, iris, pupil, vine }, [0, H.y + 0.108, H.z + 0.088], 1.12);
  // 가슴을 비스듬히 건너는 굵은 덩굴: 오른 허리에서 왼 어깨로, 다시 등을 돌아 내려간다
  const R = (th: number, l: number, lift = 0.05): P3 => { const r = K.body.rad(th, l * K.k) + lift; return [Math.sin(th) * r, K.body.a.y + l * K.k, Math.cos(th) * r]; };
  creeper('spine_02', [R(-1.1, 0.2, 0.045), R(-0.6, 0.28), R(-0.1, 0.37), R(0.4, 0.46), R(0.9, 0.54, 0.055), R(1.45, 0.585, 0.06)], 0.0105, 5); creeper('spine_02', [R(1.7, 0.58, 0.06), R(2.3, 0.5), R(2.9, 0.4), R(3.5, 0.3), R(4.1, 0.22, 0.045)], 0.0095, 3); creeper('spine_03', [R(-0.2, 0.36, 0.052), R(-0.5, 0.45, 0.05), R(-0.62, 0.53, 0.05), R(-0.4, 0.575, 0.05)], 0.006, 2);
  flower('spine_03', R(0.42, 0.468, 0.062), [0.3, 0.25, 1], 0.034, 0.4); flower('spine_02', R(-0.36, 0.325, 0.06), [-0.3, 0.2, 1], 0.027, 1.1);
  // 등: 나무껍질 모종 바구니. 어린 나무 셋과 잎이 어깨 위로 솟는다
  { const by = py + 0.34, bz = -0.215; f.part(turn([[0.062, -0.14], [0.082, -0.1], [0.094, 0.0], [0.1, 0.1], [0.094, 0.115], [0.08, 0.1], [0.07, 0.0], [0, -0.02]], 16, 1.2).scale(1.15, 1, 0.8), bark, 'spine_02', M([0, by, bz], [-0.1, 0, 0])); for (const y of [-0.08, 0.0, 0.085]) f.part(ring(0.096 + y * 0.08, 0.0065, 28).rotateX(PI / 2).scale(1.15, 1, 0.8), leather, 'spine_02', M([0, by + y, bz + y * 0.1], [-0.1, 0, 0])); f.part(ball(0.088, 0.03, 0.062, 16), under, 'spine_02', [0, by + 0.092, bz - 0.008]);
    for (const s of [1, -1]) f.part(sweep([[s * 0.09, by + 0.08, bz + 0.03], [s * 0.15, by + 0.17, -0.1], [s * 0.14, n.y - 0.03, 0.02], [s * 0.1, n.y - 0.09, 0.115]], [[0.012, 0.004], [0.014, 0.004]], { seg: 16, up: [0, 0, 1] }), leather, 'spine_03');
    const sap = (x: number, h: number, tilt: number, seed: number) => { const top: P3 = [x + tilt * h, by + 0.09 + h, bz - 0.01 - 0.12 * h * h]; f.part(sweep([[x, by + 0.085, bz - 0.005], [x + tilt * h * 0.4, by + 0.09 + h * 0.5, bz - 0.01], top], [[0.008, 0.008], [0.0065, 0.0065], [0.003, 0.003]], { seg: 10 }), wood, 'spine_02'); for (let i = 0; i < 6; i++) { const u = 0.35 + 0.65 * i / 5, a = seed + i * 2.4; leafAt('spine_02', [x + tilt * h * u, by + 0.09 + h * u, bz - 0.01 - 0.12 * h * h * u], [Math.sin(a), 0.55 + 0.5 * u, Math.cos(a) - 0.2], 0.07 + 0.03 * ((i + seed * 3) % 3) / 2, i % 2 ? leaf : leaf2, a); } f.part(ball(0.011, 0.014, 0.011, 8), pollen, 'spine_02', top); };
    sap(-0.045, 0.3, -0.12, 0.3); sap(0.015, 0.4, 0.05, 1.7); sap(0.06, 0.24, 0.3, 3.1);
    f.part(tuft(60, (_i, r) => { const a = r() * PI * 2, q = Math.sqrt(r()); return { p: [Math.cos(a) * q * 0.085, by + 0.1, bz - 0.008 + Math.sin(a) * q * 0.055], d: [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6], len: 0.03 + r() * 0.03, r: 0.005 }; }, 17), moss, 'spine_02'); }
  const k = f.mark(), e = g.at('lowerarm_l'), w = g.at('hand_l');
  // 어깨: 둥근 갑피 두 겹
  K.shoulder(2, { ...P, size: 0.9, puff: 0.018, step: 0.05, th: 0.013, grooves: (i) => (i ? [] : [{ line: [[0, 0.0], [0, 0.1]], w: 0.0026, d: 0.007 }, { line: [[0.004, 0.04], [0.06, 0.075]], w: 0.0022, d: 0.006, both: true }]) });
  K.upperArm({ ...P, th: 0.014 }); K.elbow({ mat: rim, r: 0.05 });
  // 팔뚝: 나무껍질 토시와 감긴 덩굴
  K.forearm({ mat: bark, trim: { w: 0.006, h: 0.003, mat: leather }, full: true, flare: 0.006, th: 0.011, gap: 0.004, cell: 0.02 });
  const wrap = (bone: string, ax: typeof K.fore, l0: number, l1: number, turns: number, r: number, ph: number): P3[] => Array.from({ length: Math.round(turns * 9) + 1 }, (_, i): P3 => { const u = i / Math.round(turns * 9), l = l0 + (l1 - l0) * u, th = ph + u * turns * PI * 2, rr = ax.rad(th, l) + r; void bone; return ax.a.clone().addScaledVector(ax.y, l).addScaledVector(ax.x, Math.sin(th) * rr).addScaledVector(ax.z, Math.cos(th) * rr).toArray() as P3; });
  creeper('lowerarm_l', wrap('lowerarm_l', K.fore, 0.035, K.fore.len - 0.03, 2.6, 0.02, 0.4), 0.0075, 4); creeper('upperarm_l', wrap('upperarm_l', K.arm, 0.2, K.arm.len + 0.05, 1.4, 0.03, 2.2), 0.0065, 2);
  K.hand({ mat: under, knuckle: rim, k: 1 }); void e; void w;
  // 다리: 가죽 바지 위 무릎 갑피, 나무껍질 정강이받이, 흙 묻은 장화
  K.tasset({ ...P, at: [0.0, -0.1], n: 2, len: 0.2, w: 0.058 }); K.cuisse({ mat: leather, th: 0.012, trim: { w: 0.006, h: 0.003, mat: rim } }); K.knee({ ...P, r: 0.056 }); K.greave({ mat: bark, trim: { w: 0.006, h: 0.003, mat: leather }, flare: 0.018, grooves: [{ line: [[0, 0.09], [0.012, 0.2], [0, 0.33]], w: 0.003, d: 0.007 }] }); K.boot({ mat: leather, second: under, sole: bark, k: 1.06, shaft: 0.08 });
  creeper('calf_l', wrap('calf_l', K.shin, 0.1, 0.36, 1.5, 0.03, 1), 0.006, 2);
  f.mirror(k);
  // 어깨의 이끼와 꽃: 왼 어깨에 소복이, 오른 어깨에는 조금
  for (const [s, cnt, many] of [[1, 420, 7], [-1, 240, 3]] as const) {
    const top = (u: number, v: number, lift = 0): P3 => { const A = K.arm, l = -0.005 + u * 0.15, th = -PI / 2 + v * 0.95, r = A.rad(th, Math.max(0, l)) + 0.034 + 0.03 * Math.sin(PI * Math.min(1, Math.max(0, (l + 0.04) / 0.2))) + lift, q = A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(th) * r).addScaledVector(A.z, Math.cos(th) * r); return [s * q.x, q.y, q.z]; }, bone = s > 0 ? 'upperarm_l' : 'upperarm_r';
    f.part(tuft(cnt, (_i, r) => { const u = r() * 0.95, v = r() * 1.9 - 0.95, p = top(u, v, -0.004); return { p, d: [s * (u - 0.35) * 0.9 + (r() - 0.5) * 0.5, 1, v * 0.9 + (r() - 0.5) * 0.5], len: 0.016 + r() * 0.02, r: 0.0045 }; }, 23 + many), moss, bone);
    for (let i = 0; i < many; i++) { const u = 0.08 + ((i * 0.41) % 1) * 0.74, v = ((i * 0.29 + 0.1) % 1) * 1.5 - 0.75, st = 0.012 + 0.03 * ((i * 3) % 4) / 3, p = top(u, v, 0.004), q: P3 = [p[0] + s * (u - 0.3) * 0.02, p[1] + st, p[2] + v * 0.012]; f.part(sweep([p, q], [[0.0028, 0.0028], [0.002, 0.002]], { seg: 2 }), vine, bone); flower(bone, q, [s * (u - 0.3) * 0.9, 1, v * 0.8 + 0.15], 0.03 + 0.012 * ((i * 5) % 3) / 2, i * 1.1); }
    for (let i = 0; i < (s > 0 ? 5 : 3); i++) { const u = 0.15 + i * 0.17, v = i % 2 ? 0.85 : -0.85; leafAt(bone, top(u, v * 0.9, -0.01), [s * (u - 0.2), 0.25, v], 0.065, i % 2 ? leaf : leaf2, i); }
  }
  // 지팡이: 살아 있는 나무. 머리가 고사리처럼 말려 호박빛 꽃눈을 품었고, 자루에 덩굴이 감겼다
  const p = gripOf(f), Z0 = -0.86, Z1 = 0.74, sh = (z: number): P3 => [p[0] + 0.012 * Math.sin(z * 5.2), p[1] + 0.01 * Math.sin(z * 4.1 + 1), p[2] + z];
  f.part(sweep([Z0, -0.6, -0.3, 0, 0.3, 0.55, Z1].map(sh), [[0.013, 0.013], [0.017, 0.016], [0.019, 0.018], [0.02, 0.02], [0.021, 0.02], [0.02, 0.019], [0.018, 0.018]], { seg: 40, sec: Array.from({ length: 10 }, (_, i): [number, number] => { const q = i / 10 * PI * 2, r = 1 + 0.1 * Math.sin(q * 3 + 1); return [Math.cos(q) * r, Math.sin(q) * r]; }), twist: 2.2 }), wood, 'hand_r');
  f.part(turn([[0, -0.03], [0.012, -0.022], [0.016, 0.0], [0.014, 0.04]], 10).rotateX(PI / 2), iron, 'hand_r', sh(Z0));
  // 말린 머리: 위(-y 쪽이 아닌 손등 반대편)로 감아 돈다
  const T0 = sh(Z1), curl = Array.from({ length: 15 }, (_, i): P3 => { const u = i / 14, th = u * PI * 1.72, r = 0.105 * (1 - 0.62 * u); return [T0[0], T0[1] + 0.105 - Math.cos(th) * r - (0.105 - r) * 0.0, T0[2] + Math.sin(th) * r + 0.02 * u]; });
  f.part(sweep([sh(Z1 - 0.04), ...curl], [[0.018, 0.018], [0.016, 0.016], [0.013, 0.013], [0.009, 0.009], [0.005, 0.005]], { seg: 44 }), wood, 'hand_r');
  const bud: P3 = [T0[0], T0[1] + 0.1, T0[2] + 0.035]; f.part(ball(0.03, 0.036, 0.03, 16), pollen, 'hand_r', bud); for (let i = 0; i < 4; i++) f.part(leafGeo(0.062, 0.03, -0.4), leaf, 'hand_r', face([bud[0], bud[1] - 0.03, bud[2]], [Math.sin(i * PI / 2 + 0.6) * 0.55, 1, Math.cos(i * PI / 2 + 0.6) * 0.55], FW, 0));
  for (let i = 0; i < 3; i++) { const z = Z1 - 0.1 - i * 0.13, q = sh(z), s2 = i % 2 ? 1 : -1; leafAt('hand_r', q, [s2 * 0.8, 0.5, 0.6], 0.075 - i * 0.008, i % 2 ? leaf2 : leaf, i); }
  creeper('hand_r', Array.from({ length: 22 }, (_, i): P3 => { const u = i / 21, z = -0.5 + u * 1.12, q = sh(z), th = u * PI * 2 * 3.2; return [q[0] + Math.cos(th) * 0.026, q[1] + Math.sin(th) * 0.026, q[2]]; }), 0.0055, 0);
  f.part(ring(0.024, 0.005, 18), leather, 'hand_r', sh(-0.09)); f.part(ring(0.024, 0.005, 18), leather, 'hand_r', sh(0.1)); void spike; void move;
}
const G: P3 = [-0.826, 1.418, -0.058];
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] });
/** 지팡이를 세운 평소의 겨눔 */
const UPR: P3 = [0.92, 1.5, 0];
export const ruenMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.95, heft: 0.55, lean: 0.04, poise: 0.6, point: { idle: UPR, run: [0.88, 1.28, 0.12] },
  // 걸음: 서두르지 않는다. 디딜 때마다 몸이 지긋이 눌리고 어깨가 느리게 실린다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { bend: { spine_02: [0.03 * d, -0.05 * s, 0], Head: [-0.02 * d, 0.04 * s, 0], upperarm_r: [-0.2 - 0.1 * s, 0, 0], lowerarm_r: [-0.5 + 0.16 * Math.sin(ph * PI * 2 + 0.9), 0, 0] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1] + 0.06, G[2] + 0.7], b: [G[0], G[1] + 0.14, G[2] + 0.86], color: 0xffd35a }],
  attacks: [
    // 씨앗 튕기기: 왼손을 허리 주머니께로 감았다가 손목을 채어 앞으로 튕겨 보낸다. 지팡이는 세운 채 그대로
    { keys: [[0, 'idle', 0], [0.9, 'idle', 0.4]], hit: 0.3, from: 'hand_l', point: () => UPR, heat: (t) => 1 + 0.8 * hump(0.16, 0.3, 0.36, 0.6, t),
      bend: (t) => { const wind = hump(0, 0.16, 0.2, 0.3, t), flick = hump(0.2, 0.31, 0.44, 0.85, t), snap = hump(0.24, 0.31, 0.34, 0.5, t); return { spine_02: [0.04 * wind - 0.03 * flick, 0.16 * wind - 0.2 * flick, 0], spine_03: [0, 0.14 * wind - 0.18 * flick, 0], Head: [0, -0.2 * wind + 0.22 * flick, 0], upperarm_l: [0.35 * wind - 1.2 * flick, 0, 0.12 * flick], lowerarm_l: [-1.5 * wind - 0.35 * flick, 0, -0.35 * wind], hand_l: [0.5 * wind - 0.7 * snap, 0, 0] }; },
      sway: (t) => ({ fwd: -0.03 * hump(0, 0.16, 0.2, 0.28, t) + 0.06 * hump(0.2, 0.31, 0.4, 0.8, t), pitch: 0.04 * hump(0.2, 0.31, 0.4, 0.8, t) }) },
    // 가시 쏘기: 지팡이를 가슴께로 당겼다가 꽃눈 머리를 앞으로 기울여 내민다. 내민 채 잠깐 버틴다
    { keys: [[0, 'idle', 0.5], [0.95, 'idle', 0.9]], hit: 0.3, trail: [[0.2, 0.36]], point: (t) => [1, 1.5 + 0.2 * hump(0, 0.16, 0.2, 0.28, t) - 1.2 * hump(0.2, 0.31, 0.46, 0.85, t), 0], heat: (t) => 1 + 1.1 * hump(0.16, 0.3, 0.38, 0.7, t),
      bend: (t) => { const wind = hump(0, 0.16, 0.2, 0.3, t), jab = hump(0.2, 0.31, 0.46, 0.88, t); return { spine_02: [0.03 * jab, -0.14 * wind + 0.2 * jab, 0], spine_03: [0.03 * jab, -0.12 * wind + 0.16 * jab, 0], Head: [-0.04 * jab, 0.18 * wind - 0.2 * jab, 0], upperarm_r: [0.25 * wind - 1.0 * jab, 0, 0.1 * jab], lowerarm_r: [-1.1 * wind - 0.3 * jab, 0, 0] }; },
      sway: (t) => ({ fwd: -0.03 * hump(0, 0.16, 0.2, 0.28, t) + 0.08 * hump(0.2, 0.31, 0.44, 0.85, t), pitch: 0.05 * hump(0.2, 0.31, 0.44, 0.85, t) }) },
  ],
  casts: {
    // 씨앗 심기: 왼손으로 주머니에서 씨앗을 집어(허리를 살짝 숙인다) 아래에서 위로 높이 던져 올린다. 던진 손은 편 채 씨앗을 눈으로 좇다가 내린다
    mech_ruen: { keys: [[0, 'idle', 0], [1.0, 'idle', 0.5]], point: () => UPR, heat: (t) => 1 + 1.1 * hump(0.22, 0.38, 0.5, 0.9, t),
      bend: (t) => { const dip = hump(0, 0.2, 0.26, 0.38, t), toss = hump(0.26, 0.4, 0.62, 0.98, t), top = hump(0.34, 0.44, 0.6, 0.9, t); return { spine_01: [0.1 * dip - 0.05 * toss, 0, 0], spine_02: [0.14 * dip - 0.1 * toss, -0.22 * dip + 0.12 * toss, 0], spine_03: [0.08 * dip - 0.08 * toss, -0.16 * dip + 0.1 * toss, 0], neck_01: [0.14 * dip - 0.18 * toss, 0, 0], Head: [0.12 * dip - 0.22 * top, -0.3 * dip + 0.12 * toss, 0], upperarm_l: [-0.3 * dip - 2.0 * toss, 0, -0.25 * dip + 0.15 * toss], lowerarm_l: [-1.35 * dip - 0.25 * toss, 0, -0.7 * dip], hand_l: [0.5 * dip - 0.6 * top, 0, 0], ...squat(0.1 * dip) }; },
      sway: (t) => ({ up: -0.04 * hump(0, 0.2, 0.26, 0.36, t) + 0.05 * hump(0.28, 0.4, 0.5, 0.8, t), pitch: 0.05 * hump(0, 0.2, 0.26, 0.36, t) - 0.05 * hump(0.28, 0.4, 0.6, 0.95, t), fwd: 0.05 * hump(0.26, 0.4, 0.6, 0.95, t) }) },
    // 덩굴 그물: 지팡이를 들어 올렸다가 땅에 내리꽂고(0.4초) 무릎을 낮춘다. 빈 왼손을 땅에서 하늘로 천천히 끌어 올려 덩굴을 일으키고, 움켜쥔 뒤 일어선다
    ru_vineNet: { whole: true, keys: [[0, 'idle', 0], [1.3, 'idle', 0.6]], point: () => [1, 1.52, 0], heat: (t) => 1.1 + 1.7 * hump(0.34, 0.46, 0.9, 1.25, t),
      bend: (t) => { const lift = hump(0, 0.24, 0.28, 0.4, t), plant = hump(0.28, 0.42, 0.95, 1.28, t), pull = ramp(0.46, 0.9, t) * ramp(1.28, 1.02, t), low = hump(0.3, 0.44, 0.62, 0.9, t); return { spine_01: [-0.05 * lift + 0.12 * plant, 0, 0], spine_02: [-0.08 * lift + 0.16 * plant - 0.1 * pull, 0.12 * plant, 0], spine_03: [-0.06 * lift + 0.12 * plant - 0.1 * pull, 0.1 * plant, 0], neck_01: [-0.1 * lift + 0.1 * low - 0.16 * pull, 0, 0], Head: [-0.12 * lift + 0.2 * low - 0.2 * pull, -0.16 * plant, 0], upperarm_r: [-0.75 * lift - 0.5 * plant, 0, -0.15 * lift], lowerarm_r: [-0.9 * lift - 0.55 * plant, 0, 0], upperarm_l: [-0.45 * low - 1.5 * pull, 0, 0.3 * low + 0.1 * pull], lowerarm_l: [-0.3 * low - 0.9 * pull, 0, 0], hand_l: [-0.5 * low + 0.6 * pull, 0, 0], ...squat(0.34 * plant - 0.12 * pull) }; },
      sway: (t) => ({ up: 0.07 * hump(0, 0.24, 0.28, 0.38, t) - 0.2 * hump(0.3, 0.42, 0.95, 1.28, t) + 0.07 * ramp(0.5, 0.9, t) * ramp(1.28, 1.02, t) + Math.sin(t * 60) * 0.006 * hump(0.38, 0.42, 0.46, 0.6, t), pitch: -0.05 * hump(0, 0.24, 0.28, 0.38, t) + 0.1 * hump(0.3, 0.42, 0.6, 0.9, t), fwd: 0.07 * hump(0.3, 0.42, 0.95, 1.28, t) }) },
    // 거름 주기: 왼손을 오른 허리로 깊이 감았다가, 몸을 돌리며 팔을 크게 펴 낮은 데서 높은 데로 반원을 그려 뿌린다. 손끝이 지나간 뒤에도 팔은 천천히 따라 흐른다
    ru_compost: { keys: [[0, 'idle', 0.2], [1.1, 'idle', 0.7]], point: () => UPR, heat: (t) => 1 + 1.2 * hump(0.2, 0.4, 0.6, 1, t),
      bend: (t) => { const coil = hump(0, 0.2, 0.24, 0.36, t), sow = ramp(0.24, 0.62, t), on = hump(0.24, 0.34, 0.74, 1.08, t), arc = on * sow; return { spine_01: [0.05 * coil, -0.14 * coil + 0.2 * arc, 0], spine_02: [0.08 * coil - 0.06 * on, -0.24 * coil + 0.34 * arc, 0.05 * on], spine_03: [0.05 * coil - 0.05 * on, -0.2 * coil + 0.28 * arc, 0], neck_01: [-0.06 * on, 0, 0], Head: [0.08 * coil - 0.1 * on, -0.2 * coil + 0.26 * arc, 0], upperarm_l: [-0.5 * coil - (0.9 + 0.6 * sow) * on, 0, -0.4 * coil + (0.1 + 0.95 * sow) * on], lowerarm_l: [-1.2 * coil - 0.12 * on, 0, -0.7 * coil], hand_l: [0.3 * coil - 0.45 * on, 0, 0] }; },
      sway: (t) => ({ yaw: -0.14 * hump(0, 0.2, 0.24, 0.34, t) + 0.2 * hump(0.26, 0.6, 0.74, 1.08, t), up: -0.03 * hump(0, 0.2, 0.24, 0.34, t) + 0.04 * hump(0.3, 0.55, 0.7, 1, t), fwd: 0.05 * hump(0.26, 0.5, 0.74, 1.05, t) }) },
    // 한철: 한쪽 무릎을 꿇어 땅에 손을 얹고 숨을 고른 뒤(0.6초), 천천히 일어서며 두 팔을 넓게 벌려 하늘로 편다. 가슴이 열리고 고개가 젖혀진 채 꽃이 피는 동안 버티다가, 팔을 내리며 숨을 내쉰다
    ult: { whole: true, keys: [[0, 'idle', 0], [0.5, 'kneel', 0.8], [0.72, 'kneel', 0.9], [1.25, 'idle', 0.3], [2.6, 'idle', 1.4]], point: () => [1, 1.5, 0], heat: (t) => 1.3 + 2.6 * ramp(0.6, 1.3, t) * ramp(2.6, 2.0, t),
      bend: (t) => { const down = hump(0.1, 0.5, 0.7, 1.0, t), open = ramp(0.8, 1.35, t) * ramp(2.55, 2.0, t), br = Math.sin((t - 1.3) * 2.6) * open; return { spine_01: [0.1 * down - 0.08 * open, 0, 0], spine_02: [0.14 * down - 0.14 * open - 0.015 * br, 0, 0], spine_03: [0.08 * down - 0.14 * open - 0.015 * br, 0, 0], neck_01: [0.2 * down - 0.2 * open, 0, 0], Head: [0.15 * down - 0.24 * open, 0, 0], upperarm_l: [-0.3 * down - 0.35 * open, 0, (1.85 + 0.05 * br) * open], lowerarm_l: [-0.5 * down - 0.3 * open, 0, 0.15 * open], hand_l: [-0.4 * open, 0, 0], upperarm_r: [-0.3 * open, 0, -(1.6 + 0.05 * br) * open], lowerarm_r: [-0.3 * open, 0, -0.1 * open] }; },
      sway: (t) => ({ up: 0.07 * ramp(0.9, 1.4, t) * ramp(2.55, 2.05, t) + 0.012 * Math.sin((t - 1.3) * 2.6) * ramp(1.2, 1.5, t) * ramp(2.4, 2.0, t), pitch: 0.06 * hump(0.1, 0.5, 0.7, 0.95, t) - 0.07 * ramp(0.9, 1.35, t) * ramp(2.5, 2.0, t) }) },
  },
  // 쓰러짐: 지팡이에 매달리듯 두 무릎이 꺾여 주저앉고, 고개를 떨군 채 잠깐 버티다가 옆으로 천천히 눕는다. 놓친 지팡이가 곁에 눕는다
  death: { keys: [[0, 'hit', 0.08], [0.2, 'hit', 0.3], [0.8, 'kneel', 0.55], [1.3, 'kneel', 0.8], [2.1, 'kneel', 0.9]],
    bend: (t) => { const sag = ramp(0.5, 1.15, t), fall = ramp(1.2, 1.85, t) ** 2, cling = hump(0.15, 0.5, 0.95, 1.3, t); return { pelvis: [0.08 * fall, 0, -1.25 * fall], spine_02: [0.16 * sag, 0, -0.12 * fall], spine_03: [0.14 * sag + 0.08 * fall, 0, -0.16 * fall], neck_01: [0.25 * sag, 0, 0], Head: [0.3 * sag, -0.35 * fall, 0], upperarm_r: [-0.8 * cling, 0, 0.2 * cling], lowerarm_r: [-0.9 * cling, 0, 0], hand_r: [0, 0, 1.1 * fall], upperarm_l: [0.2 * sag, 0, -0.3 * fall] }; },
    sway: (t) => ({ fwd: -0.06 * hump(0, 0.1, 0.2, 0.4, t), up: -0.13 * ramp(1.2, 1.85, t) }), heat: (t) => 0.1 + 1.4 * ramp(1.0, 0.2, t) },
  clothLooks: [{ color: 0x46521f, kind: 'cloth', rough: 0.92, freq: 250, bump: 1.7 }, { color: 0x3b2a1b, kind: 'hide', rough: 0.66, freq: 70, bump: 1.6 }],
  // 옷자락: 잎처럼 갈라진 뒤 자락 둘과 앞의 가죽 앞치마
  cloth: [...[-1, 1].map((s) => ({ bone: 'pelvis', look: 0, len: 0.66, rows: 8, flare: 1.4, stiff: 0.14, wind: 0.8, pleat: [2, 0.016] as [number, number], drop: [0.05 * s, -1, -0.12] as P3, hem: (u: number) => 0.72 + 0.28 * Math.sin(Math.min(1, Math.max(0, u)) * PI) ** 0.6, top: ([[0.012 * s, 0.99, -0.15], [0.06 * s, 0.99, -0.142], [0.11 * s, 0.988, -0.112], [0.155 * s, 0.985, -0.06], [0.172 * s, 0.98, 0.0]] as P3[]).sort((p, q) => p[0] - q[0]) })),
    { bone: 'pelvis', look: 1, len: 0.3, rows: 5, flare: 1.05, stiff: 0.3, wind: 0.45, pleat: [1, 0.006], drop: [0, -1, 0.06], hem: (u) => 1 - 0.18 * (Math.abs(u - 0.5) * 2) ** 2, top: [[-0.07, 0.955, 0.134], [-0.024, 0.95, 0.15], [0.024, 0.95, 0.15], [0.07, 0.955, 0.134]] }],
};
void soft;
