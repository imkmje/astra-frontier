/**
 * 도르: 무를 기르는 돌 농부. 넓고 네모난 머리와 무거운 눈썹, 금이 간 네모난 돌덩이 몸, 어깨에 얹힌 흙과 풀, 왼쪽 어깨에 걸친 거친 천.
 * 무기가 없다. 맨주먹으로 치고 발을 구른다. 땅에서 솟는 것과 걷는 성문은 rowfx.ts 가 그린다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { chunk, M, sweep } from './bits';
import { engrave, type Ray } from './calix';
import { drape, n1 } from './echo';
import { faceOf } from './face';
import { ramp, type Axis, type Forge, type Groove, type P2 } from './forge';
import { manFace, slab } from './ironclad';
import { Kit, PI } from './kit';
import { carve, hump, itemsOf, mix, pelt, squat, type P3 } from './lady';
import { swing, type Beat } from './limbs';
import { mantle, type MantleCut } from './mantle';
import type { Shape } from './physique';
import { play, poleGear } from './pole';
import { dye } from './props';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p), clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 키보다 너비가 먼저 보인다: 어깨와 몸통이 넓고 목은 짧고 굵다. 머리는 네모지고 크다 */
export const dorShape: Shape = { clavicle: [1.26, 1.14], neck_01: [0.98, 1.34], pelvis: [1, 1.22], spine_01: [1, 1.26], spine_02: [1, 1.26], spine_03: [1, 1.26, 1.14], upperarm: [1.0, 1.2], lowerarm: [1.02, 1.26], hand: [1.14, 1.24], thigh: [0.92, 1.24], calf: [0.92, 1.26], foot: [1.08, 1.2], Head: [1.02, 1.07] };

/* ───────────── 얼굴 ───────────── */
/** 네모난 사내 얼굴: 정수리는 납작하고 관자놀이와 턱이 넓다. 눈두덩이 무겁게 나왔고 턱끝이 둘로 갈라졌다 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.0052 * g(0.028, 0.0185, 0.03, 0.007) + 0.0022 * g(0, 0.018, 0.013, 0.008) + 0.0022 * g(0, -0.026, 0.013, 0.016) + 0.0034 * g(0.014, -0.09, 0.012, 0.012) - 0.0018 * g(0, -0.09, 0.0042, 0.012) - 0.0012 * g(0.05, -0.042, 0.014, 0.018));
  p.y -= fr * (0.0032 * g(0.03, 0.016, 0.03, 0.008) + 0.0022 * g(0.024, -0.063, 0.01, 0.006));
  p.x *= 1 + 0.1 * ramp(-0.03, -0.075, p.y) * ramp(-0.13, -0.1, p.y) + 0.07 * ramp(0.02, 0.07, p.y) + 0.14 * fr * g(0, -0.03, 0.02, 0.012);
  if (p.y > 0.062) p.y -= 0.3 * (p.y - 0.062);
}, manFace());
/** 얼굴의 금빛 줄: 눈썹 위의 겹활, 이마의 꺾은 줄, 광대에서 볼로 꺾여 내려와 끝이 말린 줄 (눈 사이가 0) */
const MARKS: P2[][] = [
  [[0.009, 0.0365], [0.022, 0.0405], [0.045, 0.0395], [0.062, 0.03], [0.07, 0.018]], [[0.006, 0.049], [0.022, 0.053], [0.046, 0.051], [0.066, 0.041]], [[0.02, 0.053], [0.026, 0.066], [0.046, 0.066]],
  [[0.073, 0.008], [0.068, -0.01], [0.057, -0.015], [0.064, -0.029], [0.05, -0.033], [0.05, -0.064], [0.059, -0.069]], [[0.07, -0.022], [0.063, -0.037], [0.063, -0.05]], [[0.05, -0.02], [0.04, -0.026], [0.028, -0.024]],
];
const curl = (x: number, y: number, r: number): P2[] => Array.from({ length: 11 }, (_, i): P2 => { const a = i * 0.72, q = r * (1 - i / 13); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
const cutUp = (L: P2[], step: number, k: number, s: number): Array<[P2, P2]> => L.slice(1).flatMap((b, i) => { const a = L[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)), at = (j: number): P2 => [s * k * mix(a[0], b[0], j / n), k * mix(a[1], b[1], j / n)]; return Array.from({ length: n }, (_, j): [P2, P2] => [at(j), at(j + 1)]); });

/* ───────────── 천 ───────────── */
/** 왼쪽 어깨에 걸친 천: 팔을 내린 자세의 단면. 목 옆에서 어깨를 넘어 배와 팔꿈치까지 늘어진다 */
const SACK: MantleCut = { square: 0.8, apart: 0.42, hang: 0.35, rows: [[0, 1.552, 0.1, 0.104, 0.112, -0.012], [0.1, 1.556, 0.124, 0.128, 0.138, -0.016], [0.22, 1.552, 0.19, 0.168, 0.182, -0.02], [0.34, 1.534, 0.262, 0.21, 0.205, -0.024], [0.44, 1.48, 0.318, 0.238, 0.218, -0.026], [0.58, 1.378, 0.362, 0.252, 0.228, -0.026], [0.74, 1.25, 0.382, 0.25, 0.224, -0.024], [0.88, 1.13, 0.39, 0.242, 0.216, -0.022], [1, 1.02, 0.394, 0.238, 0.21, -0.02]],
  fold: (a, v) => (0.03 * (0.5 + 0.5 * Math.sin(a * 10 + 3.4 * v + 0.9 * Math.sin(a * 2.3))) ** 1.7 - 0.006 + 0.006 * Math.sin(a * 23 + v * 6)) * ramp(0.16, 0.5, v) };

/* ───────────── 몸 ───────────── */
export function dor(f: Forge, m: Mats): void {
  const stone = m({ color: 0x716a5a, kind: 'stone', rough: 0.95, freq: 40, bump: 2.4, crack: { freq: 7.5, w: 0.02, color: 0x000000, glow: 0, spread: 0.42, dark: 0.7 }, chip: { color: 0x565a30, amt: 0.2, freq: 7 } }), pale = m({ color: 0x8d8573, kind: 'stone', rough: 0.93, freq: 52, bump: 2, chip: { color: 0x666840, amt: 0.18, freq: 9 } }), skin = m({ color: 0x9a907c, kind: 'stone', rough: 0.9, freq: 110, bump: 1.3, crack: { freq: 15, w: 0.012, color: 0x000000, glow: 0, spread: 0.4, dark: 0.5 } });
  const soil = m({ color: 0x66543c, kind: 'stone', rough: 1, freq: 90, bump: 3 }), moss = m({ color: 0x5d5f30, kind: 'stone', rough: 1, freq: 190, bump: 3 }), straw = m({ color: 0x9a8248, kind: 'cloth', rough: 0.95, freq: 90, bump: 0.6, two: true }), blade = m({ color: 0x77833c, kind: 'cloth', rough: 0.95, freq: 90, bump: 0.6, two: true });
  const sack = m({ color: 0x8f7d62, kind: 'cloth', rough: 0.97, freq: 260, bump: 2, two: true, bent: true }), lining = m({ color: 0x85704f, kind: 'cloth', rough: 1, freq: 260, bump: 1.6, two: true, bent: true }), rope = m({ color: 0x97794e, kind: 'cloth', rough: 0.96, freq: 210, bump: 1.8 }), wood = m({ color: 0x6b4a2c, kind: 'hide', rough: 0.8, freq: 80, bump: 1 }), iron = m({ color: 0x55534e, kind: 'steel', metal: 0.6, rough: 0.55, freq: 50, bump: 1.2, chip: { color: 0x7a4a2c, amt: 0.25, freq: 20 } });
  const ink = m({ color: 0xffa630, kind: 'glow', glow: 1.5 }), white = m({ color: 0x4d3a22, kind: 'stone', rough: 0.5, freq: 40, bump: 0.2 }), iris = m({ color: 0xff9a22, kind: 'glow', glow: 1.25 }), pupil = m({ color: 0x2a1c0c, kind: 'stone', rough: 0.4, freq: 20, bump: 0 }), radish = m({ color: 0xe4dfcd, kind: 'hide', rough: 0.55, freq: 60, bump: 0.5 }), leaf = m({ color: 0x5d8a34, kind: 'hide', rough: 0.7, freq: 60, bump: 0.8, two: true });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), N = g.at('neck_01'), k = K.k, B = K.body, w = B.mean / 0.133, I = itemsOf(f), fit = (p: P2[]): P2[] => p.map(([s, l]) => [s * w, l * k]);
  f.suit(soil, soil, 0.005, (b) => !/hand|thumb|index|middle|ring|pinky|neck|Head/.test(b)); f.suit(skin, skin, 0.003, (b) => /hand|thumb|index|middle|ring|pinky/.test(b)); f.suit(skin, skin, 0.009, (b, p) => /neck|clavicle|spine_03/.test(b) && p.y > N.y - 0.12);

  /* ── 머리 ── */
  const EK = 1.15, E: P3 = [0, H.y + 0.106, H.z + 0.084], n0 = I.length; faceOf(f, face(), { skin, hair: skin, lock: skin, white, iris, pupil }, E, EK, [0, -0.02, -0.165]); I.splice(n0 + 39); I.splice(n0 + 9, 30); const hd = I[n0].geo;
  // 살빛을 돌빛으로 누르고, 정수리와 옆머리에 이끼를 입힌다
  { const C = hd.attributes.color, P = hd.attributes.position; for (let i = 0; i < C.count; i++) { const q = C.getX(i) * 0.5 + C.getY(i) * 0.25 + 0.22, x = P.getX(i), y = P.getY(i) - E[1], z = P.getZ(i) - E[2], n = n1(x * 34 + 5, 3) * 0.5 + n1(y * 30 - z * 22 + x * 9, 7) * 0.5, top = ramp(0.03, 0.1, y - z * 0.5) + 0.7 * ramp(-0.05, -0.09, z), gr = clamp((n - 0.42) * 3.2) * clamp(top) * 0.85; C.setXYZ(i, q * mix(1, 0.66, gr), q * mix(1, 0.62, gr), q * mix(1, 0.36, gr)); } }
  const front: Ray = (u, v) => [V([u, E[1] + v, E[2] + 0.3]), V([0, 0, -1])];
  { const L: Array<[P2, P2]> = []; for (const s of [1, -1]) { for (const [i, q] of MARKS.entries()) if (!(s < 0 && i === 2)) L.push(...cutUp(q, 0.0055, EK, s)); L.push(...cutUp(curl(0.059, -0.056, 0.0095), 0.005, EK, s)); } engrave(f, [hd], ink, front, L, 0.0021, 0.0009); }

  /* ── 몸통: 금이 가서 맞물린 네모 돌덩이들. 틈에는 흙이 찼다 ── */
  const sq = (A: Axis, r0: number, r1: number, e = 7): Axis => ({ ...A, rad: (t, l) => Math.max(A.rad(t, l) * 0.94, mix(r0, r1, clamp(l / A.len)) / (Math.abs(Math.cos(t)) ** e + Math.abs(Math.sin(t)) ** e) ** (1 / e)) });
  const box = (rx: number, rz: number, e = 6): Axis => ({ ...B, rad: (t, l) => { const u = l / k, n = ramp(0.5, 0.6, u), sx = rx * w * mix(mix(0.86, 1, ramp(0.1, 0.36, u)), 0.8, n), sz = rz * w * mix(mix(0.94, 1, ramp(0.1, 0.36, u)), 0.66, n); return Math.max(B.rad(t, l), 1 / ((Math.abs(Math.sin(t)) / sx) ** e + (Math.abs(Math.cos(t)) / sz) ** e) ** (1 / e)); } }), BX = box(0.178, 0.132);
  const block = (out: P2[], th: number, mat = stone, bone = 'spine_03', hump0 = 0.008): void => { const P = fit(out), cx = P.reduce((a, p) => a + p[0], 0) / P.length, cl = P.reduce((a, p) => a + p[1], 0) / P.length; f.plate({ on: BX, mat, bone, th, gap: 0.008, bev: 0.011, cell: 0.019, bulge: (s, l) => hump0 * Math.exp(-(((s - cx) / 0.07) ** 2) - ((l - cl) / 0.06) ** 2), out: P }); };
  block([[-0.006, 0.562], [-0.06, 0.575], [-0.128, 0.56], [-0.168, 0.5], [-0.158, 0.432], [-0.07, 0.402], [0.0, 0.424]], 0.036); block([[0.008, 0.562], [0.062, 0.575], [0.128, 0.558], [0.17, 0.49], [0.165, 0.408], [0.062, 0.392], [0.012, 0.424]], 0.024, pale);
  block([[-0.174, 0.424], [-0.076, 0.39], [-0.058, 0.334], [-0.1, 0.292], [-0.2, 0.306], [-0.222, 0.38]], 0.032, pale); block([[-0.064, 0.39], [0.002, 0.412], [0.052, 0.382], [0.042, 0.312], [-0.048, 0.318]], 0.028); block([[0.064, 0.38], [0.17, 0.396], [0.222, 0.37], [0.196, 0.3], [0.056, 0.306]], 0.022);
  block([[-0.09, 0.282], [-0.006, 0.304], [-0.01, 0.222], [-0.09, 0.214]], 0.026, stone, 'spine_02'); block([[0.006, 0.302], [0.09, 0.294], [0.098, 0.212], [0.004, 0.22]], 0.026, pale, 'spine_02'); block([[-0.2, 0.292], [-0.102, 0.278], [-0.102, 0.206], [-0.195, 0.2]], 0.024, stone, 'spine_02'); block([[0.104, 0.29], [0.2, 0.286], [0.196, 0.2], [0.112, 0.206]], 0.024, stone, 'spine_02');
  block([[-0.13, 0.2], [0.03, 0.208], [0.036, 0.13], [-0.13, 0.126]], 0.022, stone, 'spine_01'); block([[0.044, 0.208], [0.19, 0.196], [0.19, 0.126], [0.05, 0.13]], 0.022, pale, 'spine_01');
  { const b = K.back / w, at = (p: P2[]): P2[] => p.map(([s, l]) => [s + b, l]); block(at([[-0.15, 0.58], [-0.01, 0.59], [-0.006, 0.44], [-0.12, 0.41], [-0.2, 0.47]]), 0.036); block(at([[0.008, 0.59], [0.15, 0.58], [0.2, 0.46], [0.07, 0.42], [0.008, 0.44]]), 0.036, pale); block(at([[-0.19, 0.45], [-0.115, 0.398], [-0.02, 0.424], [0.02, 0.3], [-0.17, 0.29]]), 0.03, pale); block(at([[0.0, 0.424], [0.075, 0.408], [0.19, 0.44], [0.18, 0.29], [0.038, 0.3]]), 0.03); block(at([[-0.17, 0.276], [0.03, 0.286], [0.02, 0.14], [-0.17, 0.14]]), 0.026, stone, 'spine_02'); block(at([[0.045, 0.286], [0.17, 0.276], [0.17, 0.14], [0.034, 0.14]]), 0.026, pale, 'spine_02'); }

  /* ── 허리: 굵은 새끼줄과 낡은 천 자락. 오른쪽에는 호미, 왼쪽 뒤에는 오늘 뽑은 무 ── */
  const twine = (path: P3[], r: number, turns: number, seg: number, shut = false): THREE.BufferGeometry[] => { const C = new THREE.CatmullRomCurve3(path.map((p) => V(p)), shut), F = C.computeFrenetFrames(seg, shut); return [0, 1, 2].map((q) => sweep(Array.from({ length: seg + 1 }, (_, i): P3 => { const a = i / seg * TAU * turns + q * TAU / 3, c = C.getPointAt(i / seg); return c.addScaledVector(F.normals[i], Math.cos(a) * r * 0.55).addScaledVector(F.binormals[i], Math.sin(a) * r * 0.55).toArray() as P3; }), [[r * 0.62, r * 0.62]], { seg: seg * 2, sec: Array.from({ length: 6 }, (_, i): P2 => [Math.cos(i / 3 * PI), Math.sin(i / 3 * PI)]) })); };
  const on = (A: Axis, t: number, l: number, h: number): P3 => { const r = A.rad(t, l) + h; return A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(t) * r).addScaledVector(A.z, Math.cos(t) * r).toArray() as P3; };
  for (const [l, r] of [[0.098, 0.017], [0.072, 0.016]]) for (const q of twine(Array.from({ length: 24 }, (_, i) => on(BX, i / 24 * TAU, l * k, 0.032)), r, 15, 120, true)) f.part(q, rope, 'pelvis');
  { const y0 = B.a.y + 0.085 * k, cz = B.a.z, R = (a: number, v: number): P3 => { const e = 5, rx = mix(0.196, 0.208, v) * w, rz = mix(0.168, 0.176, v) * w, r = 1 / ((Math.abs(Math.sin(a)) / rx) ** e + (Math.abs(Math.cos(a)) / rz) ** e) ** (1 / e) + (0.008 * Math.sin(a * 11 + 1.6 * Math.sin(a * 3)) + 0.003 * Math.sin(a * 23)) * ramp(0, 0.5, v); return [Math.sin(a) * r, y0 - v * 0.27, cz + Math.cos(a) * r]; };
    drape(f, sack, { u: 96, v: 12, loop: true, at: (u, v) => R(u * TAU, v), keep: (u, v) => 0.86 + 0.1 * Math.sin(u * TAU * 2 + 0.7) - v + 0.07 * (n1(u * 260, 4) - 0.4), weigh: (p, _u, v) => { const q = 0.62 * ramp(0.12, 0.9, v), s = ramp(-0.1, 0.1, p[0]); return [['pelvis', 1 - q], ['thigh_l', q * s], ['thigh_r', q * (1 - s)]]; }, lining: 0.006, tone: (u, v) => 0.72 + 0.24 * Math.sin(u * TAU * 11 + 1.6 * Math.sin(u * TAU * 3)) * ramp(0, 0.5, v) + 0.1 * (1 - v) }, lining); }
  { const X = M(on(BX, -1.25, 0.05 * k, 0.052), [0.06, 1.35, 0], 0.86), put = (q: THREE.BufferGeometry, mat: THREE.Material, d: THREE.Matrix4) => f.part(q, mat, 'pelvis', X.clone().multiply(d)); put(sweep([[0, 0.1, 0], [0, 0.04, 0], [0, -0.05, 0]], [[0.014, 0.014], [0.017, 0.017], [0.013, 0.013]], { seg: 8 }), wood, M([0, 0, 0])); put(sweep([[0, -0.05, 0], [0, -0.13, 0.004], [0, -0.17, 0.03], [0, -0.165, 0.065]], [[0.007, 0.007], [0.0065, 0.0065], [0.007, 0.006], [0.01, 0.005]], { seg: 16 }), iron, M([0, 0, 0])); put(slab([0.085, 0.02], 0.12, [0.009, 0.006]).rotateX(-2.2), iron, M([0, -0.135, 0.105])); }
  { const X = M(on(BX, 2.25, 0.03 * k, 0.062), [0.16, 0, 0.14], 0.86), put = (q: THREE.BufferGeometry, mat: THREE.Material) => f.part(q, mat, 'pelvis', X); put(sweep([[0, 0.05, 0], [0, 0.03, 0], [0.002, -0.05, 0], [0, -0.13, 0.004], [-0.006, -0.19, 0.01], [-0.012, -0.235, 0.02]], [[0.018, 0.018], [0.042, 0.042], [0.05, 0.05], [0.04, 0.04], [0.014, 0.014], [0.002, 0.002]], { seg: 24, sec: Array.from({ length: 14 }, (_, i): P2 => [Math.cos(i / 7 * PI), Math.sin(i / 7 * PI)]) }), radish); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a); put(sweep([[0, 0.04, 0], [c * 0.022, 0.09, s * 0.022], [c * 0.06, 0.135, s * 0.06], [c * 0.1, 0.12, s * 0.1]], [[0.006, 0.004], [0.014, 0.004], [0.022, 0.003], [0.003, 0.002]], { seg: 10, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), leaf); } }

  /* ── 팔다리: 네모기둥. 갑옷이 아니라 통돌이라 테두리를 두르지 않는다 ── */
  K.fore = sq(K.fore, 0.067, 0.063, 9); K.thigh = sq(K.thigh, 0.103, 0.09, 9); K.shin = sq(K.shin, 0.077, 0.073, 9); K.arm = sq(K.arm, 0.07, 0.066, 9);
  const mk = f.mark(), AL = K.arm.len, FL = K.fore.len, am = K.arm.mean, up = -PI / 2 * am, cw: Array<[number, number]> = [[g.id('clavicle_l'), 0.45], [g.id('upperarm_l'), 0.55]];
  const ring = (A: Axis, mat: THREE.Material, bone: string, l0: number, l1: number, th: number, gap: number, tilt = 0, lump = 0.003, grooves: Groove[] = []): void => { const q = PI * A.mean; f.plate({ on: A, mat, bone, th, gap, bev: 0.012, cell: 0.018, grooves, bulge: (s, l) => lump * Math.sin(s * 31 + l * 20) + lump * Math.sin(l * 47), out: [[-q, l0], [0, l0 + tilt], [q, l0], [q, l1], [0, l1 - tilt], [-q, l1]] }); };
  K.elbow({ mat: soil, r: 0.062 });
  const wedge = (l0: number, l1: number, s0: number): Groove => ({ line: [[s0 - 0.09, mix(l0, l1, 0.42)], [s0 - 0.035, mix(l0, l1, 0.5)], [s0 + 0.01, mix(l0, l1, 0.44)], [s0 + 0.06, mix(l0, l1, 0.58)], [s0 + 0.13, mix(l0, l1, 0.54)]], w: 0.0022, d: 0.007 });
  ring(K.fore, stone, 'lowerarm_l', 0.034, FL - 0.016, 0.036, 0.008, 0, 0.003, [wedge(0.034, FL, up), wedge(0.034, FL, 0.03)]); K.hand({ mat: stone, knuckle: pale, k: 1.22 });
  ring(K.thigh, stone, 'thigh_l', 0.11, K.thigh.len * 0.84, 0.026, 0.004, 0.01); ring(K.shin, stone, 'calf_l', 0.066, K.shin.len - 0.04, 0.036, 0.008, 0, 0.003, [wedge(0.066, K.shin.len, 0), wedge(0.12, K.shin.len + 0.1, 0.16)]);
  f.part(slab([0.125, 0.1], 0.125, [0.06, 0.05]), pale, 'calf_l', M([g.at('calf_l').x, g.at('calf_l').y - 0.004, g.at('calf_l').z + 0.052], [0.05, 0, 0])); K.boot({ mat: stone, second: pale, sole: soil, k: 1.24 });
  const SA: Axis = { ...K.arm, rad: (t, l) => Math.min(K.arm.rad(t, l), mix(0.084, 0.07, ramp(0, 0.09, l))), weigh: () => cw }, pad = (a: number, b: number, r: number, gap: number, half: number, th: number, mat: THREE.Material) => { const S = { ...sq(SA, r, r * 1.04, 9), weigh: () => cw }, z = half * SA.mean; f.plate({ on: S, mat, th, bev: 0.012, gap, cell: 0.017, bulge: (s, l) => 0.006 * Math.sin(s * 23 + l * 31), out: ([[0, b], [z * 0.8, b - 0.006], [z, b - 0.03], [z * 0.96, a + 0.025], [z * 0.8, a], [0, a + 0.008], [-z * 0.8, a], [-z, a + 0.02], [-z * 0.97, b - 0.03], [-z * 0.8, b]] as P2[]).map(([s, l]): P2 => [s + up, l]) }); };
  f.mirror(mk);
  // 오른쪽 어깨의 큰 돌: 왼쪽은 천이 덮으므로 얇게 두어 천을 뚫지 않는다
  ring({ ...K.arm, rad: (t, l) => K.arm.rad(t, l) * 0.9 }, pale, 'upperarm_l', AL - 0.15, AL - 0.03, 0.008, 0.001);
  { const n = I.length, a = f.mark(); ring(K.arm, pale, 'upperarm_l', AL - 0.17, AL - 0.03, 0.022, 0.004, 0.01); pad(0.1, 0.19, 0.082, 0.002, 1.7, 0.024, pale); pad(-0.03, 0.126, 0.1, 0.008, 1.9, 0.034, stone); f.mirror(a); const half = (I.length - n) / 2; I.splice(n, half); }

  /* ── 어깨의 흙과 풀 ── */
  const sh = g.at('upperarm_l');
  for (const s of [1, -1]) { const c = s > 0 ? 'clavicle_l' : 'clavicle_r', X = (x: number) => s * x;
    for (const [i, [x, y, z, r]] of ([[0.095, N.y + 0.008, -0.02, 0.062], [0.145, sh.y + 0.088, -0.03, 0.058], [s > 0 ? 0.13 : 0.19, sh.y + 0.103, -0.005, 0.045], [0.1, N.y - 0.002, 0.045, 0.046], [0.09, N.y + 0.006, -0.085, 0.056]] as Array<[number, number, number, number]>).entries()) { f.part(chunk(r, i + s), soil, c, M([X(x), y, z], [0, i, 0.1 * s])); f.part(chunk(r * 0.72, i * 3 + s), moss, c, M([X(x + 0.006), y + r * 0.26, z + 0.008], [0.1, i * 2, 0])); }
    for (const [mat, n, len, seed] of [[straw, 170, 0.085, 11], [blade, 90, 0.07, 29]] as const) f.part(pelt(n, (_i, r) => { const x = mix(0.055, s > 0 ? 0.17 : 0.225, r()), a = r() * TAU, z = mix(-0.11, 0.075, r()), y = mix(N.y + 0.026, sh.y + 0.118, ramp(0.06, 0.17, x)) - 0.2 * Math.max(0, z) * (0.5 + r()); return { p: [X(x), y, z], d: [s * 0.35 + Math.cos(a) * 0.6, 0.85, Math.sin(a) * 0.65], len: len * (0.5 + 0.8 * r()), r: 0.0042, c: 0.8 + 0.5 * r() }; }, 0.9, seed + s), mat, c); }
  // 돌 틈에 낀 이끼
  for (const [i, [t, l]] of ([[-0.62, 0.412], [-0.2, 0.305], [-1.15, 0.3], [PI + 0.35, 0.425], [PI - 0.5, 0.29], [PI + 1.0, 0.4]] as P2[]).entries()) f.part(chunk(0.02, i), moss, l > 0.3 ? 'spine_03' : 'spine_02', M(on(BX, t, l * k, 0.02), [0, t, i * 0.4], [1.5, 0.8, 0.7]));

  /* ── 천과 새끼줄 ── */
  const S = mantle(f, SACK), a0 = (v: number) => mix(0.34, -0.34, ramp(0.05, 1, v)) + 0.05 * Math.sin(v * 9), a1 = (v: number) => PI + mix(-0.25, 0.42, ramp(0.05, 1, v)), spot = (u: number, v: number): P2 => [mix(a0(v), a1(v), u), v];
  drape(f, sack, { u: 84, v: 40, lining: 0.01, at: (u, v) => S.at(...spot(u, v), 0.01 * Math.exp(-((Math.min(u, 1 - u) / 0.02) ** 2))), out: (u, v) => S.out(...spot(u, v)), weigh: (_p, u, v) => S.on(...spot(u, v)), keep: (u, v) => Math.min(0.93 - 0.13 * ramp(0.28, 0.5, u) * ramp(0.8, 0.55, u) + 0.05 * Math.sin(u * 9) - v + 0.05 * (n1(u * 190, 8) - 0.35), (Math.min(u, 1 - u) - 0.012 * n1(v * 90, 2)) * 2), tone: (u, v) => { const a = spot(u, v)[0]; return 0.74 + 0.36 * (SACK.fold!(a, v) / 0.022 - 0.4) * ramp(0.25, 0.55, v); } }, lining);
  for (const q of twine([on(BX, -1.25, 0.16 * k, 0.05), on(BX, -0.95, 0.24 * k, 0.05), on(BX, -0.6, 0.32 * k, 0.05), on(BX, -0.22, 0.41 * k, 0.052), on(BX, 0.14, 0.5 * k, 0.052), on(BX, 0.42, 0.565 * k, 0.05)], 0.0165, 9, 70)) f.part(q, rope, 'spine_03');
}

/** 흙 위로 어깨를 내민 무 하나 (몸통 지름이 대강 0.9): 귀환과 이랑이 같은 무를 쓴다 */
export const radishGeo = (): THREE.BufferGeometry => dye([[0xe9e4d2, sweep([[0, -0.5, 0], [0, 0, 0], [0, 0.34, 0], [0, 0.46, 0]], [[0.3, 0.3], [0.45, 0.45], [0.38, 0.38], [0.1, 0.1]], { seg: 10, sec: Array.from({ length: 10 }, (_, i): P2 => [Math.cos(i / 5 * PI), Math.sin(i / 5 * PI)]) })], ...Array.from({ length: 6 }, (_, i): [number, THREE.BufferGeometry] => { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a), h = 1.5 + 0.35 * (i % 2); return [i % 2 ? 0x6f9f3c : 0x55862f, sweep([[0, 0.4, 0], [c * 0.16, 0.95, s * 0.16], [c * 0.5, h, s * 0.5], [c * 0.95, h - 0.1, s * 0.95]], [[0.07, 0.05], [0.14, 0.04], [0.26, 0.03], [0.02, 0.02]], { seg: 7, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })]; })]);

/* ───────────── 동작의 틀 ───────────── */
/** 빈손이다. 줄지어 나아갈 때(rowfx.ts 가 userData.dorMarch 에 적는다) 두 팔뚝을 세워 어깨로 민다 */
const PUSH_L: [P3, P3, P3] = [[0.2, 1.3, 0.42], [-0.35, 0.9, 0.2], [0.1, -0.2, 1]], PUSH_R: [P3, P3, P3] = [[-0.24, 1.22, 0.4], [0.35, 0.9, 0.2], [-0.1, -0.2, 1]];
const gear = poleGear({
  right: { at: [0, 0, 0], f: [0, -1, 0], n: [1, 0, 0] }, left: { at: [0, 0, 0], f: [0, -1, 0], n: [-1, 0, 0] },
  stand: (G) => { G.set([-0.3, 0.9, 0.1], [0, 1, 0], [0, 0, -1]); G.l = G.r = 0; }, walk: () => undefined, get fall() { return fall; },
  rest: (A, T) => { const q = push.get(A) ?? 0; if (q < 0.01) return; const b = 0.014 * Math.sin(T * 7); for (const [i, [p, d, n]] of [[1, PUSH_L], [0, PUSH_R]] as const) A.put(i, [p[0], p[1] + b * (i ? 1 : -1), p[2]], d, n, q); },
  build: ({ root, arms }) => { push.set(arms, 0); return ({ dt, dead }) => { const want = dead >= 0 ? 0 : Number(root.userData.dorMarch) || 0, was = push.get(arms) ?? 0; push.set(arms, was + (want - was) * (1 - Math.exp(-dt * 9))); }; },
});
const push = new WeakMap<object, number>();
type Bend = Record<string, P3>;
const other = (L: Beat[]): Beat[] => L.map(([s, p, f, n]): Beat => [s, [-p[0], p[1], p[2]], [-f[0], f[1], f[2]], [-n[0], n[1], n[2]]]);

/* ───────────── 동작 ───────────── */
const HIT = 0.42;
/** 내리찍기: 오른 주먹을 머리 위로 들어 앞에 내리찍는다 */
const DROP: Beat[] = [[0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]], [0.16, [0.36, 1.5, -0.02], [0.1, 0.9, -0.3], [-0.3, 0.2, 0.9]], [0.3, [0.22, 1.82, 0.08], [-0.1, 0.9, -0.3], [-0.2, 0.3, 0.9]], [HIT, [0.06, 1.12, 0.62], [-0.05, -0.2, 1], [-0.1, -1, -0.1]], [0.58, [0.05, 0.96, 0.58], [-0.05, -0.35, 1], [-0.1, -1, -0.2]], [1.02, [0.3, 0.94, 0.14], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]]];
const pound: Act = play({ keys: [[0, 'idle', 0], [1.15, 'idle', 1.15]], hit: HIT, trail: [], heat: (t) => 1 + 0.7 * hump(0.2, HIT, 0.5, 0.9, t), sway: (t) => { const a = hump(0, 0.26, 0.3, HIT, t), b = hump(0.3, HIT, 0.6, 1.05, t); return { fwd: -0.04 * a + 0.1 * b, up: 0.01 * a - 0.07 * b }; },
  bend: (t) => { const a = hump(0, 0.26, 0.3, HIT, t), b = hump(0.3, HIT + 0.02, 0.6, 1.05, t); return { ...squat(0.1 * a + 0.3 * b, 0.1 * a + 0.24 * b), spine_01: [-0.05 * a + 0.07 * b, -0.1 * a + 0.1 * b, 0], spine_02: [-0.08 * a + 0.12 * b, -0.18 * a + 0.16 * b, 0], spine_03: [-0.08 * a + 0.1 * b, -0.2 * a + 0.18 * b, 0], Head: [0.08 * a - 0.18 * b, 0.34 * a - 0.3 * b, 0] } as Bend; } }, { hand: (t, A) => swing(A, 0, t, other(DROP), 0.1, 0.3) });
/** 어깨로 밀기: 왼쪽 어깨를 앞세워 반걸음 들이받는다. 왼팔은 가슴 앞에 접는다 */
const TUCK: Beat[] = [[0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]], [0.2, [0.16, 1.14, 0.3], [-0.9, 0.2, 0.3], [-0.2, -0.3, -0.9]], [HIT, [0.1, 1.2, 0.34], [-0.95, 0.25, 0.1], [-0.1, -0.3, -0.9]], [0.6, [0.12, 1.18, 0.33], [-0.95, 0.2, 0.1], [-0.1, -0.3, -0.9]], [1.0, [0.3, 0.94, 0.12], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]]];
const barge: Act = play({ keys: [[0, 'idle', 0.9], [1.15, 'idle', 2.05]], hit: HIT, heat: (t) => 1 + 0.6 * hump(0.25, HIT, 0.5, 0.9, t), sway: (t) => { const a = hump(0, 0.24, 0.28, HIT, t), b = hump(0.28, HIT, 0.56, 1.05, t); return { fwd: -0.07 * a + 0.2 * b, up: -0.03 * a - 0.06 * b, yaw: 0.16 * a - 0.5 * b }; },
  bend: (t) => { const a = hump(0, 0.24, 0.28, HIT, t), b = hump(0.28, HIT, 0.56, 1.05, t); return { ...squat(0.16 * a + 0.34 * b, 0.2 * a + 0.2 * b), spine_01: [0.03 * b, 0.08 * a - 0.08 * b, 0], spine_02: [0.05 * b, 0.12 * a - 0.14 * b, 0], spine_03: [0.05 * b, 0.12 * a - 0.14 * b, 0], Head: [-0.08 * b, -0.2 * a + 0.72 * b, 0] } as Bend; } }, { hand: (t, A) => swing(A, 1, t, TUCK, 0.12, 0.3) });
/** 발 구르기: 오른 무릎을 높이 들었다가 0.35초에 밟는다 */
export const STAMP_AT = 0.35;
const CLENCH: Beat[] = [[0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]], [0.18, [0.42, 1.14, 0.18], [0, 0.3, 0.9], [-0.6, 0.6, 0]], [STAMP_AT, [0.44, 0.86, 0.14], [0.2, -0.6, 0.7], [-0.8, -0.3, 0]], [0.6, [0.43, 0.86, 0.13], [0.2, -0.6, 0.7], [-0.8, -0.3, 0]], [1.0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]]];
const stamp: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.05, 'idle', 1.05]], heat: (t) => 1 + 1.3 * hump(0.15, STAMP_AT, 0.5, 0.95, t), sway: (t) => { const a = hump(0, 0.2, 0.25, STAMP_AT, t), b = hump(0.28, STAMP_AT, 0.48, 0.95, t); return { up: 0.03 * a - 0.11 * b + 0.008 * Math.sin(t * 80) * hump(STAMP_AT, STAMP_AT + 0.02, STAMP_AT + 0.05, STAMP_AT + 0.22, t), fwd: 0.03 * b }; },
  bend: (t) => { const a = hump(0, 0.2, 0.25, STAMP_AT, t), b = hump(0.28, STAMP_AT, 0.48, 0.95, t), s = squat(0.44 * b, 0.48 * b); return { ...s, thigh_r: [-1.25 * a + s.thigh_r[0], 0, 0], calf_r: [1.35 * a + s.calf_r[0], 0, 0], foot_r: [-0.1 * a + s.foot_r[0], 0, 0], spine_01: [-0.05 * a + 0.08 * b, 0, 0.05 * a], spine_02: [-0.05 * a + 0.1 * b, 0, 0.06 * a], spine_03: [-0.04 * a + 0.08 * b, 0, 0.03 * a], Head: [0.05 * a - 0.18 * b, 0, -0.1 * a] } as Bend; } }, { fx: (t) => ({ free: hump(0, 0.05, 0.3, 0.4, t) }), hand: (t, A) => { swing(A, 1, t, CLENCH, 0.1, 0.3); swing(A, 0, t, other(CLENCH), 0.1, 0.3); } });
/** 어깨 맞대기: 낮추며 두 팔뚝을 세운다. 나아가는 동안의 자세는 gear 가 잇는다 */
const shove: Act = play({ keys: [[0, 'idle', 0], [0.7, 'idle', 0.7]], heat: (t) => 1 + 0.8 * hump(0.05, 0.25, 0.4, 0.7, t), sway: (t) => ({ up: -0.06 * hump(0, 0.2, 0.25, 0.6, t) }), bend: (t) => { const a = hump(0, 0.2, 0.3, 0.65, t); return { ...squat(0.26 * a), spine_02: [0.08 * a, 0, 0], spine_03: [0.06 * a, 0, 0], Head: [-0.1 * a, 0, 0] } as Bend; } }, {});
/** 이랑 갈기: 두 손을 모아 땅에 박고 앞으로 밀어 흙을 뒤집는다 */
export const PLOW_AT = 0.35;
const DIG: Beat[] = [[0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]], [0.16, [0.14, 1.34, 0.3], [-0.2, 0.6, 0.7], [-0.3, -0.6, 0.6]], [PLOW_AT - 0.03, [0.13, 0.2, 0.5], [-0.1, -0.9, 0.5], [-0.3, 0.3, 0.9]], [PLOW_AT + 0.12, [0.15, 0.22, 0.68], [0, -0.4, 0.9], [0, 0.9, 0.4]], [0.66, [0.22, 0.86, 0.66], [0.1, 0.3, 0.95], [0, 1, -0.2]], [1.15, [0.3, 0.92, 0.12], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]]];
const plow: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.2, 'idle', 1.2]], heat: (t) => 1 + 1.1 * hump(0.12, PLOW_AT, 0.55, 1.0, t), sway: (t) => { const b = hump(0.1, PLOW_AT, 0.48, 0.9, t); return { up: -0.4 * b, fwd: 0.06 * b }; },
  bend: (t) => { const b = hump(0.1, PLOW_AT, 0.48, 0.92, t), c = hump(0.44, 0.66, 0.74, 1.12, t); return { ...squat(1.0 * b, 0.94 * b), spine_01: [0.2 * b - 0.03 * c, 0, 0], spine_02: [0.2 * b - 0.05 * c, 0, 0], spine_03: [0.16 * b - 0.05 * c, 0, 0], neck_01: [-0.14 * b, 0, 0], Head: [-0.26 * b, 0, 0] } as Bend; } }, { fx: (t) => ({ open: hump(0.05, 0.2, 0.7, 1.0, t) }), hand: (t, A) => { swing(A, 1, t, DIG, 0.1, 0.35); swing(A, 0, t, other(DIG), 0.1, 0.35); } });
/** 성문이 걷는다: 낮춘 몸으로 땅 밑의 문을 떠받쳐 올리고, 0.7초에 두 손바닥으로 앞으로 민다 */
export const GATE_AT = 0.7;
const HEAVE: Beat[] = [[0, [0.3, 0.92, 0.1], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]], [0.2, [0.34, 0.62, 0.36], [0.1, -0.2, 0.95], [0, 1, 0.1]], [0.5, [0.5, 1.78, 0.2], [0.3, 0.6, 0.6], [0, 0.95, -0.3]], [0.6, [0.44, 1.5, 0.24], [0.1, 0.9, 0.3], [0, -0.3, 1]], [GATE_AT + 0.04, [0.22, 1.28, 0.64], [0.05, 0.95, 0.25], [0, -0.1, 1]], [1.25, [0.22, 1.28, 0.63], [0.05, 0.95, 0.25], [0, -0.1, 1]], [1.8, [0.3, 0.94, 0.14], [0.1, -0.9, 0.3], [-0.8, 0, 0.4]]];
const gate: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.9, 'idle', 1.9]], heat: (t) => 1 + 2 * hump(0.1, 0.55, 1.2, 1.8, t), sway: (t) => { const a = hump(0, 0.2, 0.24, 0.5, t), b = hump(0.55, GATE_AT + 0.02, 1.2, 1.7, t); return { up: -0.16 * a + 0.02 * hump(0.3, 0.5, 0.52, 0.66, t) - 0.07 * b, fwd: 0.1 * b }; },
  bend: (t) => { const a = hump(0, 0.2, 0.24, 0.5, t), m = hump(0.28, 0.5, 0.54, 0.68, t), b = hump(0.55, GATE_AT + 0.02, 1.2, 1.75, t); return { ...squat(0.55 * a + 0.34 * b, 0.55 * a + 0.2 * b), spine_01: [0.1 * a - 0.05 * m + 0.05 * b, 0, 0], spine_02: [0.12 * a - 0.09 * m + 0.07 * b, 0, 0], spine_03: [0.1 * a - 0.1 * m + 0.06 * b, 0, 0], Head: [-0.12 * a - 0.14 * m - 0.1 * b, 0, 0] } as Bend; } }, { fx: (t) => ({ open: hump(0.05, 0.2, 1.3, 1.6, t) }), hand: (t, A) => { swing(A, 1, t, HEAVE, 0.12, 0.45); swing(A, 0, t, other(HEAVE), 0.12, 0.45); } });
/** 쓰러짐: 한쪽 무릎을 꿇고 주먹으로 땅을 짚은 채 고개를 숙인다. 밭에 놓인 돌처럼 굳는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.26, 'hit', 0.24], [0.85, 'kneel', 0.62], [1.1, 'kneel', 0.7], [2.6, 'kneel', 0.7]], heat: (t) => 1.1 - 1.05 * ramp(0.6, 1.9, t), sway: (t) => ({ up: 0.014 * Math.sin(t * 60) * hump(0.8, 0.84, 0.88, 1.05, t) }), bend: (t) => { const b = ramp(0.5, 1.0, t); return { spine_02: [-0.06 * b, 0, 0], spine_03: [-0.06 * b, 0, 0], neck_01: [0.02 * b, 0, 0], Head: [0.1 * b, 0, 0] } as Bend; } };
play(fall, { hand: (t, A) => { const w = ramp(0.5, 0.95, t); A.put(0, [-0.34, 0.3, 0.42], [-0.1, -0.95, 0.3], [0.9, 0, 0.3], w); A.put(1, [0.2, 0.6, 0.42], [-0.5, -0.3, 0.8], [0, -1, -0.2], w); } });
export const dorMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.72, heft: 1, lean: -0.03, poise: 0.84, gear,
  attacks: [pound, barge], casts: { dr_stomp: stamp, mech_dor: shove, dr_furrow: plow, ult: gate }, death: fall,
};
/** 귀환: 쪼그려 앉아 씨를 묻고 손바닥으로 두드린다. 둘레의 이랑에서 무가 줄 맞춰 돋으면 일어나 고개를 끄덕인다 (home.ts) */
const PAT: Beat[] = [[0.3, [0.24, 0.86, 0.3], [0, -0.5, 0.9], [0, -0.9, -0.3]], [0.8, [0.14, 0.44, 0.56], [-0.1, -0.35, 0.9], [0, -1, -0.2]], [1.05, [0.14, 0.52, 0.56], [-0.1, -0.35, 0.9], [0, -1, -0.2]], [1.25, [0.14, 0.43, 0.56], [-0.1, -0.35, 0.9], [0, -1, -0.2]], [1.5, [0.14, 0.52, 0.56], [-0.1, -0.35, 0.9], [0, -1, -0.2]], [1.72, [0.14, 0.43, 0.56], [-0.1, -0.35, 0.9], [0, -1, -0.2]], [2.5, [0.26, 0.88, 0.24], [0, -0.7, 0.7], [-0.5, -0.5, 0]]];
const ARMS: Beat[] = [[2.5, [0.3, 0.96, 0.2], [-0.3, -0.5, 0.8], [-0.5, -0.5, 0]], [3.1, [0.1, 1.2, 0.34], [-0.95, 0.1, 0.1], [0, -0.3, -0.95]], [7, [0.1, 1.2, 0.34], [-0.95, 0.1, 0.1], [0, -0.3, -0.95]], [99, [0.1, 1.2, 0.34], [-0.95, 0.1, 0.1], [0, -0.3, -0.95]]];
export const dorHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.3 * ramp(2.6, 4, t), sway: (t) => ({ up: -0.3 * hump(0.2, 0.8, 1.75, 2.5, t) }), bend: (t) => { const b = hump(0.2, 0.8, 1.75, 2.5, t), n = hump(3.3, 3.5, 3.55, 3.8, t); return { ...squat(0.86 * b, 0.8 * b), spine_01: [0.12 * b, 0, 0], spine_02: [0.15 * b, 0, 0], spine_03: [0.12 * b, 0, 0], Head: [-0.05 * b + 0.2 * n, 0, 0] } as Bend; } }, { fx: (t) => ({ open: hump(0.3, 0.7, 2, 2.4, t) }), hand: (t, A) => { swing(A, 0, t, other(PAT), 0.3, 0.4); swing(A, 1, t, PAT.map(([s, p, f, n]): Beat => [s, [p[0], Math.max(p[1], 0.5) + 0.02, p[2] - 0.04], f, n]), 0.3, 0.4); if (t > 2.5) { swing(A, 1, t, ARMS, 0.4, 0.2); swing(A, 0, t, other(ARMS).map(([s, p, f, n]): Beat => [s, [p[0], p[1] - 0.05, p[2] - 0.06], f, n]), 0.4, 0.2); } } });
