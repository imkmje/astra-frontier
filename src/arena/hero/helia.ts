/**
 * 헬리아: 태양족의 천체 기술자. 얼굴 없는 상앗빛 알 가면에 가는 호박빛 눈금 하나, 머리 뒤에는 길이가 제각각인 해살 고리.
 * 골이 진 높은 목가리개, 해를 새긴 둥근 어깨 겹판, 가슴에는 가는 막대로 이은 유리알 별자리, 허리 아래로 갈라져 내리는 긴 옷자락.
 * 해살 고리와 어깨 둘레를 도는 궤도 거울 넷은 몸에 굽지 않고 따로 단다 (mirrorGear). 거울이 동작마다 할 일은 GLASS 에 적는다.
 * 집광 렌즈는 sunLens(), 인공 태양은 tinySun() 으로 내보낸다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { curve, ramp, sym, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { paint, type Live, type Look } from './paint';
import type { ClothSpec } from './cloth';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const TAU = PI * 2, clamp = THREE.MathUtils.clamp, fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
/** 올랐다 머물다 내리는 언덕, 종 모양 봉우리 */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));

const BRONZE: Look = { color: 0xb48e50, kind: 'steel', metal: 0.42, rough: 0.4, freq: 44, bump: 1.1 };
const GOLD: Look = { color: 0xf0c26c, kind: 'steel', metal: 0.82, rough: 0.27, freq: 66, bump: 0.7 };
const IVORY: Look = { color: 0xf5eedf, kind: 'steel', metal: 0, rough: 0.3, freq: 18, bump: 0.12, coat: 0.8 };
const GLASS: Look = { color: 0xd08a34, kind: 'steel', metal: 0.35, rough: 0.12, freq: 20, bump: 0.05, coat: 1 };
const LAMP: Look = { color: 0xff8a18, kind: 'glow', glow: 1.25, pulse: 0.08 };
const WARM: Look = { color: 0xffb04a, kind: 'glow', glow: 0.85, pulse: 0.1 };
const SILVER: Look = { color: 0xeeb75e, kind: 'steel', metal: 0.75, rough: 0.2, freq: 14, bump: 0.05, coat: 1 };

/** 체형: 가는 허리와 긴 팔다리, 작은 머리 */
const HEAD_K = 0.86;
export const heliaShape: Shape = { clavicle: [1.03, 0.98], neck_01: [1.18, 0.92], pelvis: [1, 0.92], spine_01: [1.08, 0.78], spine_02: [1.07, 0.84], spine_03: [1.04, 0.97], upperarm: [1.1, 0.92], lowerarm: [1.17, 0.9], hand: [1.1, 0.96], thigh: [1.18, 0.76], calf: [1.25, 0.88], Head: [1, HEAD_K] };

/* ───────────── 공통 조각 ───────────── */
/** 해 무늬 윤곽: 길고 짧은 살이 번갈아 난다 */
const sunLine = (r: number, r0: number, n: number, x = 0, y = 0): P2[] => Array.from({ length: n * 2 + 1 }, (_, i): P2 => { const q = i % 2 ? r0 : i % 4 ? r * 0.76 : r, a = i / (n * 2) * TAU; return [x + Math.sin(a) * q, y + Math.cos(a) * q]; });
const sunPlate = (r: number, r0: number, n: number, d: number): THREE.BufferGeometry => new THREE.ExtrudeGeometry(new THREE.Shape(sunLine(r, r0, n).slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false });
/** 빛살 하나 (위로 +y): 마름모 단면의 가는 창끝 */
const ray = (a: number, r0: number, L: number, w: number): THREE.BufferGeometry => sweep([[0, 0, 0], [0, L * 0.5, 0], [0, L, 0]], [[w * 0.7, w * 0.5], [w, w * 0.6], [w * 0.62, w * 0.4], [w * 0.05, w * 0.05]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 0, 1], crease: 0.3 }).translate(0, r0, 0).rotateZ(-a);
/** 깎은 유리알: 테, 여덟 모 유리, 빛나는 심 (앞 +z). 재질별로 [테, 유리, 빛] */
function jewel(r: number, n = 8): [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry[]] {
  const seg = r > 0.03 ? 32 : 20, rim = turn([[r * 0.93, r * 0.02], [r * 0.95, r * 0.26], [r * 1.04, r * 0.34], [r * 1.2, r * 0.24], [r * 1.25, -r * 0.1]], seg).rotateX(PI / 2);
  const glass = turn([[0, r * 0.36], [r * 0.36, r * 0.33], [r * 0.72, r * 0.2], [r * 0.95, r * 0.02]], n, 0.05).rotateX(PI / 2);
  return [rim, glass, [sunPlate(r * 0.42, r * 0.1, 4, r * 0.02).translate(0, 0, r * 0.355), ring(r * 0.845, r * 0.035, seg, TAU, 4).translate(0, 0, r * 0.16)]];
}

/* ───────────── 몸 ───────────── */
export function helia(f: Forge, m: Mats): void {
  const under = m({ color: 0x64492d, kind: 'cloth', rough: 0.72, freq: 170, bump: 1.4 }), bronze = m(BRONZE), glove = m({ color: 0xa88448, kind: 'steel', metal: 0.4, rough: 0.42, freq: 80, bump: 1 }), gold = m(GOLD), ivory = m(IVORY), glass = m(GLASS), lamp = m(LAMP), eye = m({ color: 0xffc262, kind: 'glow', glow: 2.3, pulse: 0.06 }), warm = m(WARM);
  const T = { w: 0.007, h: 0.003, mat: gold }, P = { mat: bronze, trim: T };
  const isHand = (b: string) => /hand|thumb|index|middle|ring|pinky/.test(b); f.suit(under, under, 0, (b, p) => b !== 'Head' && !isHand(b) && !b.startsWith('thigh') && !(((p.y > 1.045 && p.y < 1.16 && Math.abs(p.x) > 0.1) || (p.y > 0.95 && p.y <= 1.02 && Math.abs(p.x) > 0.07)) && !/arm|clav/.test(b))); f.suit(glove, glove, 0, isHand); /* 허벅지는 옷자락과 같은 천: 걸을 때 비쳐도 얼룩지지 않는다 */ const hose = m({ color: 0xc9b283, kind: 'cloth', rough: 0.8, freq: 210, bump: 1.1 }); f.suit(hose, hose, 0, (b, p) => b.startsWith('thigh') && !(p.y > 0.95 && p.y <= 1.02 && Math.abs(p.x) > 0.07) && p.y < 1.045); const K = new Kit(f), g = f.fig, B = K.body;
  // 가슴판: 가운데가 매끈하게 부푼 한 장. 배는 겹띠 석 장으로 휜다
  const puff = (s: number, l: number) => 0.012 * Math.exp(-((s / 0.05) ** 2) - (((l - 0.42) / 0.13) ** 2)) + 0.006 * Math.exp(-(((Math.abs(s) - 0.09) / 0.05) ** 2) - (((l - 0.43) / 0.08) ** 2));
  K.chest({ ...P, th: 0.013, gap: 0.01, bulge: puff, cell: 0.017, out: [[0, 0.588], [0.055, 0.6], [0.112, 0.59], [0.15, 0.52], [0.17, 0.43], [0.21, 0.36], [0.215, 0.3], [0.16, 0.245], [0.08, 0.205], [0, 0.185]],
    grooves: [{ line: [[0.1, 0.575], [0.128, 0.5], [0.15, 0.42], [0.155, 0.33], [0.11, 0.262], [0.045, 0.228]], w: 0.0018, d: 0.004, both: true }] });
  K.lames(4, { ...P, trim: { w: 0.005, h: 0.002, mat: gold }, from: 0.205, step: 0.042, h: 0.062, th: 0.009, gap: 0.018, w: 0.25 });
  K.spine({ ...P, th: 0.013, gap: 0.01, out: [[0, 0.6], [0.08, 0.6], [0.14, 0.55], [0.165, 0.45], [0.168, 0.36], [0.12, 0.275], [0, 0.24]] });
  for (let i = -1; i < 4; i++) f.plate({ on: B, mat: bronze, th: 0.009, gap: 0.016, trim: { w: 0.005, h: 0.002, mat: gold }, out: sym([[0, 0.185 - i * 0.045], [0.18, 0.215 - i * 0.042], [0.18, 0.16 - i * 0.042], [0, 0.125 - i * 0.045]]).map(([s, l]): P2 => [s + K.back, l]) });
  K.belt({ mat: gold, l: 0.032, h: 0.036, gap: 0.034, th: 0.01, trim: { w: 0.005, h: 0.003, mat: bronze } });
  const by = B.a.y + 0.052; { const [a, b, c] = jewel(0.026), at: P3 = [0, by, B.rad(0, 0.05) + 0.044]; f.part(a, gold, 'pelvis', at); f.part(b, glass, 'pelvis', at); for (const q of c) f.part(q, warm, 'pelvis', at); f.part(sunPlate(0.05, 0.03, 12, 0.004), gold, 'pelvis', [at[0], at[1], at[2] - 0.006]); }

  // 가슴의 별자리: 큰 유리알 하나와 둘레의 넷, 잔 육각 유리. 가는 막대로 잇는다
  const on = (s: number, l: number, h: number): THREE.Vector3 => { const t = s / B.mean, r = B.rad(t, l) + 0.023 + puff(s, l) + h; return new THREE.Vector3(Math.sin(t) * r, l, Math.cos(t) * r).add(new THREE.Vector3(B.a.x, B.a.y, B.a.z)); };
  const seat = (s: number, l: number, h = 0): THREE.Matrix4 => { const p = on(s, l, h), y = on(s, l + 0.03, h).sub(on(s, l - 0.03, h)).normalize(), x = on(s + 0.03, l, h).sub(on(s - 0.03, l, h)), z = x.clone().cross(y).normalize(); x.crossVectors(y, z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p); };
  const link = (a: P2, b: P2, r: number, mat: THREE.Material, h: number) => { const p = Array.from({ length: 5 }, (_, i): P3 => on(a[0] + (b[0] - a[0]) * i / 4, a[1] + (b[1] - a[1]) * i / 4, h).toArray()); f.part(sweep(p, [[r, r], [r, r]], { seg: 6, sec: [[1, 0], [0.5, 0.9], [-0.5, 0.9], [-1, 0], [0, -0.9]] }), mat, 'spine_03'); };
  const C: P2 = [0, 0.405], arms: Array<[P2, number]> = [[[0.093, 0.462], 0.022], [[-0.093, 0.462], 0.022], [[0.086, 0.338], 0.025], [[-0.086, 0.338], 0.025]];
  const gem = (at: P2, r: number, h: number, hot: THREE.Material) => { const [a, b, c] = jewel(r), X = seat(at[0], at[1], h); f.part(a, gold, 'spine_03', X); f.part(b, glass, 'spine_03', X); for (const q of c) f.part(q, hot, 'spine_03', X); if (r > 0.03) for (let i = 0; i < 20; i++) { const q = i / 20 * TAU; f.part(soft(0.0022, 0.0055, 0.002, 0.0008, 1), bronze, 'spine_03', X.clone().multiply(M([Math.sin(q) * r * 1.12, Math.cos(q) * r * 1.12, r * 0.3], [0, 0, -q]))); } };
  for (const [p, r] of arms) { link(C, p, 0.0032, gold, 0.004); link([p[0] * 0.42, C[1] + (p[1] - C[1]) * 0.42], [p[0] * 0.76, C[1] + (p[1] - C[1]) * 0.76], 0.0018, warm, 0.0075); gem(p, r, 0.003, warm); } gem(C, 0.04, 0.005, lamp);
  for (const [s, l, r] of [[0.045, 0.49, 0.011], [-0.047, 0.488, 0.007], [0.05, 0.345, 0.0085], [-0.125, 0.4, 0.0065], [0.13, 0.405, 0.0065], [0, 0.318, 0.0075]] as P3[]) { const X = seat(s, l, 0); f.part(ring(r, r * 0.2, 6, TAU, 4), gold, 'spine_03', X); f.part(turn([[0, r * 0.4], [r * 0.85, 0]], 6, 0.05).rotateX(PI / 2), r > 0.008 ? warm : glass, 'spine_03', X); }
  // 겉면에 얹은 가는 해 무늬: 동그라미와 길고 짧은 살 (판의 굴곡을 따른다)
  const sunMark = (at: (s: number, l: number, h: number) => P3, r: number, bone: string) => { const wire = (p: P3[], w: number, n: number) => f.part(sweep(p, [[w, w * 0.7], [w, w * 0.7], [w * 0.4, w * 0.4]], { seg: n, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), gold, bone); wire(Array.from({ length: 17 }, (_, i) => at(Math.sin(i / 16 * TAU) * r * 0.36, Math.cos(i / 16 * TAU) * r * 0.36, 0.0012)), 0.0019, 24); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = i % 3 === 0 ? 1.15 : i % 3 === 1 ? 0.72 : 0.85; wire([0.46, 0.46 + (L - 0.46) * 0.5, L].map((q) => at(Math.sin(a) * r * q, Math.cos(a) * r * q, 0.0012)), 0.0021, 4); } };
  sunMark((s, l, h) => { const t = (s + K.back) / B.mean, r = B.rad(t, l + 0.44) + 0.026 + h, a = Math.abs(s); return [Math.sin(t) * (r + 0.01 * Math.exp(-(((a - 0.09) / 0.06) ** 2))), B.a.y + l + 0.44, Math.cos(t) * (r + 0.01 * Math.exp(-(((a - 0.09) / 0.06) ** 2)))]; }, 0.052, 'spine_03');
  // 목 아래의 해 문장
  f.part(sunPlate(0.026, 0.012, 8, 0.004), gold, 'spine_03', seat(0, 0.538, -0.002)); f.part(ball(0.007, 0.007, 0.004, 10), warm, 'spine_03', seat(0, 0.538, 0.004)); f.part(ray(PI, 0.012, 0.036, 0.004), gold, 'spine_03', seat(0, 0.538, 0.001));

  // 골이 진 높은 목가리개: 어깨에서 넓게 올라와 턱까지 좁아진다
  const n = g.at('neck_01'), H = g.at('Head'), nz = n.z + 0.004;
  f.part(turn([[0.146, -0.052], [0.142, -0.044], [0.12, -0.028], [0.099, -0.008], [0.09, 0.012], [0.086, 0.012]], 40, 0.9).scale(1, 1, 0.94), bronze, 'spine_03', [0, n.y, nz]); f.part(ring(0.143, 0.0042, 44, TAU, 6).rotateX(PI / 2).scale(1, 1, 0.94), gold, 'spine_03', [0, n.y - 0.048, nz]);
  for (let i = 0; i < 4; i++) { const r = 0.084 - i * 0.0035, y = n.y + 0.002 + i * 0.0225; f.part(turn([[r - 0.002, 0], [r + 0.0055, 0.003], [r + 0.0065, 0.009], [r + 0.0035, 0.02], [r - 0.004, 0.0225]], 36, 0.7).scale(1, 1, 0.96), i === 3 ? gold : bronze, 'neck_01', [0, y, nz + i * 0.0035]); }

  // 가면: 위는 매끈한 상아 돔, 아래는 코에서 턱으로 좁아지는 상아 한 줄기. 그 사이 금테 속에 호박빛 눈금
  const L = 0.32, hy = H.y - 0.05, wide = (u: number) => (u > 0.6 ? 0.096 * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2.2)) : 0.096 * Math.pow(Math.max(0, 1 - ((0.6 - u) / 0.6) ** 2.7), 0.56));
  const shell = f.shell([0, hy, H.z + 0.006], [0, hy + L, H.z + 0.006], 'Head', (t, l) => { const c = Math.cos(t), F = Math.max(0, c) ** 2, R = Math.max(0, -c) ** 2; return wide(clamp(l / L, 0, 1)) * (1 + 0.2 * F + 0.2 * R); }, 0.115), Q = PI * 0.115;
  f.plate({ on: shell, mat: gold, th: 0.003, gap: -0.001, bev: 0.001, cell: 0.024, crease: 1.2, out: [[-Q, 0.003], [Q, 0.003], [Q, L - 0.004], [-Q, L - 0.004]] });
  // 돔은 이음매가 없도록 돌려 깎은 한 덩이
  { const pr: P2[] = [[0.0001, L + 0.009]]; for (let i = 1; i <= 22; i++) { const a = i / 22 * PI / 2, l = 0.186 + (L + 0.009 - 0.186) * Math.cos(a) ** 0.92; pr.push([(wide(0.6) + 0.0085) * Math.sin(a) ** 0.93, l]); } const e = pr[pr.length - 1]; pr.push([e[0] - 0.0008, 0.1845], [e[0] - 0.003, 0.183], [e[0] - 0.012, 0.183]); f.part(turn(pr, 48, 0.9).scale(1, 1, 1.18), ivory, 'Head', [0, hy, H.z + 0.006]); }
  f.plate({ on: shell, mat: ivory, th: 0.007, gap: 0.002, bev: 0.0035, cell: 0.013, crease: 1.3, bulge: (s, l) => 0.004 * Math.exp(-((s / 0.03) ** 2)) * ramp(0.02, 0.09, l), out: curve(sym([[0, 0.163], [0.07, 0.163], [0.148, 0.163], [0.144, 0.152], [0.09, 0.138], [0.064, 0.11], [0.053, 0.07], [0.048, 0.036], [0.032, 0.01], [0, 0.004]]), 64) });
  f.plate({ on: shell, mat: gold, th: 0.0055, gap: 0.002, bev: 0.0015, cell: 0.012, out: [[-0.2, 0.159], [0.2, 0.159], [0.2, 0.19], [-0.2, 0.19]], grooves: [{ line: [[-0.13, 0.1745], [0, 0.1735], [0.13, 0.1745]], w: 0.0062, d: 0.003, mat: lamp }] });
  const face = (s: number, l: number, h: number): P3 => { const t = s / 0.115, r = shell.rad(t, l) + h; return [Math.sin(t) * r, hy + l, H.z + 0.006 + Math.cos(t) * r]; };
  for (const s of [-1, 1]) { f.part(ball(0.013, 0.0072, 0.005, 14), eye, 'Head', M(face(s * 0.05, 0.1742, 0.0075), [0, s * 0.42, 0]));
    // 아래 양옆의 금실 무늬: 덩굴처럼 휘어 오르는 실과 작은 빛
    const wire = (p: P2[], r = 0.0021) => f.part(sweep(p.map(([a, b]) => face(a * s, b, 0.0045)), [[r, r], [r * 1.1, r], [r * 0.7, r]], { seg: 10, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), gold, 'Head');
    wire([[0.052, 0.022], [0.062, 0.07], [0.074, 0.112], [0.1, 0.14], [0.165, 0.153]], 0.003); wire([[0.06, 0.028], [0.1, 0.05], [0.135, 0.09], [0.165, 0.15]], 0.003); wire([[0.068, 0.045], [0.1, 0.075], [0.105, 0.112]]); wire([[0.1, 0.06], [0.112, 0.092], [0.132, 0.13]]); wire([[0.12, 0.078], [0.128, 0.11], [0.15, 0.142]]); for (const [a, b, r] of [[0.088, 0.078, 0.0042], [0.112, 0.112, 0.005], [0.135, 0.122, 0.004]] as P3[]) f.part(ball(r, r, 0.003, 8), warm, 'Head', face(a * s, b, 0.004)); }
  // 뒤통수: 정수리에서 목덜미로 내려가는 금 띠
  f.plate({ on: shell, mat: gold, th: 0.004, gap: 0.007, bev: 0.002, cell: 0.022, crease: 1.2, out: ([[-0.02, 0.05], [0.02, 0.05], [0.028, 0.2], [0.03, 0.3], [-0.03, 0.3], [-0.028, 0.2]] as P2[]).map(([s, l]): P2 => [s + Q, l]) });

  const k = f.mark();
  // 어깨: 둥근 겹판 셋. 맨 위에 해를 새긴다
const AR = K.arm, top = -PI / 2 * AR.mean, cap = (i: number) => 0.028 + i * 0.05, dome = (i: number, l: number) => { const u = clamp((l - cap(i)) / 0.13, 0, 1); return (0.046 - 0.008 * i) * Math.sin(PI * (0.06 + 0.8 * u)) - 0.03 * (1 - ramp(0, 0.4, u)) * (i ? 0 : 1); };
  for (let i = 2; i >= 0; i--) { const a = cap(i), b = a + 0.128 - i * 0.006, w = 0.14 - i * 0.006; f.plate({ on: AR, mat: bronze, th: 0.011, gap: 0.022 - i * 0.006, bone: 'upperarm_l', cell: 0.015, crease: 0.9, trim: { w: 0.0075, h: 0.004, mat: gold }, bulge: (_s, l) => dome(i, l), out: curve(sym([[0, b], [0.07, b - 0.004], [w * 0.92, b - 0.026], [w, a + 0.045], [w * 0.72, a + 0.012], [0, a]]), 52).map(([s, l]): P2 => [s + top, l]) }); }
  sunMark((s, l, h) => { const t = (s + top) / AR.mean, r = AR.rad(t, l + 0.09) + 0.022 + 0.011 + dome(0, l + 0.09) + h; return AR.a.clone().addScaledVector(AR.y, l + 0.09).addScaledVector(AR.x, Math.sin(t) * r).addScaledVector(AR.z, Math.cos(t) * r).toArray(); }, 0.034, 'upperarm_l');
  // 팔: 골 진 소매 위에 가는 띠, 손목으로 갈수록 벌어지는 긴 토시와 손목의 유리알
  K.upperArm({ mat: bronze, cell: 0.016, trim: { w: 0.004, h: 0.002, mat: gold }, th: 0.007, gap: 0.005 }); K.elbow({ mat: bronze, trim: T, r: 0.046 });
  K.forearm({ ...P, full: true, cell: 0.014, th: 0.009, gap: 0.006, flare: 0.012, grooves: [{ line: [[0, 0.06], [0, K.fore.len - 0.06]], w: 0.002, d: 0.004, mat: warm }] });
  { const h = g.at('hand_l'), e = g.at('lowerarm_l'), [a, b, c] = jewel(0.017), X = M([h.x - 0.055, h.y + K.fore.rad(-PI / 2, K.fore.len - 0.055) + 0.02, h.z], [-PI / 2, 0, 0]); void e; f.part(a, gold, 'lowerarm_l', X); f.part(b, glass, 'lowerarm_l', X); for (const q of c) f.part(q, warm, 'lowerarm_l', X); }
  K.hand({ mat: bronze, knuckle: gold, k: 0.86 });
  // 다리: 옷자락 사이로 보이는 긴 다리
  K.knee({ ...P, r: 0.047 }); K.greave({ ...P, th: 0.01, gap: 0.006, flare: 0.006, grooves: [{ line: [[0.024, 0.1], [0.018, 0.4]], w: 0.0018, d: 0.004, both: true, mat: gold }] }); K.boot({ mat: bronze, second: gold, sole: under, k: 0.92 });
  f.mirror(k);
}

/* ───────────── 해살 고리와 궤도 거울 ───────────── */
/** 재질별로 묶는다 (처음 자세의 자리를 함께 적어 무늬가 붙는다) */
function pack(list: Array<[THREE.BufferGeometry, number]>, n: number): Array<THREE.BufferGeometry | null> {
  return Array.from({ length: n }, (_, k) => { const l = list.filter(([, i]) => i === k).map(([q]) => { const o = q.index ? q.toNonIndexed() : q.clone(); for (const a of Object.keys(o.attributes)) if (a !== 'position' && a !== 'normal') o.deleteAttribute(a); if (!o.attributes.normal) o.computeVertexNormals(); o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).fill(1), 3)); return o; });
    if (!l.length) return null; const o = mergeGeometries(l)!; o.setAttribute('bindPos', o.attributes.position.clone()); for (const q of l) q.dispose(); return o; });
}
/** 바깥으로 옅어지는 둥근 빛 (앞 +z, 반지름 1) 과 거기 겹친 네 갈래 반짝임 */
function glintGeo(): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, 1, 28, 5), P = g.attributes.position, c = new Float32Array(P.count * 4).fill(1); for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getY(i)); c[i * 4 + 3] = Math.max(0, 1 - r) ** 2.2; } g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const pos: number[] = [], col: number[] = []; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.35, L = i % 2 ? 1.25 : 1.8, x = Math.cos(a), y = Math.sin(a), w = 0.055; pos.push(-y * w, x * w, 0.01, y * w, -x * w, 0.01, x * L, y * L, 0.01); col.push(1, 1, 1, 0.9, 1, 1, 1, 0.9, 1, 1, 1, 0); }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); const d = g.toNonIndexed(); d.deleteAttribute('normal'); d.deleteAttribute('uv'); return mergeGeometries([d, s])!;
}
/** 거울에서 뻗는 빛 원뿔 (앞 +z, 길이 1): 겹겹이 옅어진다 */
function coneGeo(r0: number, r1: number, layers = 5): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = []; for (let s = 0; s < layers; s++) { const q = 1 - 0.8 * s / (layers - 1), n = pos.length / 3, N = 18, V = 4; for (let j = 0; j <= V; j++) for (let i = 0; i <= N; i++) { const v = j / V, a = i / N * TAU, r = (r0 + (r1 - r0) * v) * q; pos.push(Math.cos(a) * r, Math.sin(a) * r, v); col.push(1, 1, 1, (1 - v) ** 1.5 / layers); if (i < N && j < V) { const k = n + j * (N + 1) + i; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); return g;
}
/** 해살 고리의 금: 스스로는 아주 조금만 빛난다. 빛이 세면 두 겹 고리와 살의 음영이 묻혀 하얀 덩어리가 된다 */
const HALO: Look = { color: 0xe0922a, kind: 'steel', metal: 0.55, rough: 0.35, freq: 40, bump: 0.3 };
const SUNNY = 0.16, LOOKS = [GOLD, BRONZE, GLASS, SILVER, WARM, HALO];
interface Shapes { halo: Array<THREE.BufferGeometry | null>; rays: Array<THREE.BufferGeometry | null>; mirror: Array<THREE.BufferGeometry | null>; glint: THREE.BufferGeometry; cone: THREE.BufferGeometry }
let SHAPES: Shapes | null = null;
/** 거울 하나 (반지름 1, 앞 +z): 눈금 새긴 금테, 오목한 거울 면, 가운데 깎은 유리알. 뒤에는 청동 등판과 해 무늬 */
function mirrorParts(fine = 1): Array<[THREE.BufferGeometry, number]> {
  const n = Math.round(36 * fine), l: Array<[THREE.BufferGeometry, number]> = [
    [turn([[0.8, 0.02], [0.82, 0.11], [0.88, 0.14], [0.98, 0.11], [1, 0.02], [0.97, -0.07], [0.86, -0.1]], n, 0.7).rotateX(PI / 2), 0], [turn([[0.3, -0.01], [0.55, 0.012], [0.82, 0.07]], n, 0.9).rotateX(PI / 2), 3], [turn([[0.9, -0.09], [0.6, -0.17], [0.2, -0.21], [0, -0.215]], n, 0.9).rotateX(PI / 2), 1],
    [turn([[0.3, -0.02], [0.32, 0.07], [0.38, 0.07], [0.41, -0.01]], 20, 0.6).rotateX(PI / 2), 0], [turn([[0, 0.14], [0.15, 0.12], [0.31, 0.03]], 8, 0.05).rotateX(PI / 2), 2], [sunPlate(0.13, 0.035, 4, 0.01).translate(0, 0, 0.135), 4], [ring(0.72, 0.014, n, TAU, 4).translate(0, 0, 0.055), 4],
    [sunPlate(0.6, 0.27, 8, 0.05).rotateY(PI).translate(0, 0, -0.17), 0]];
  for (let i = 0; i < 12; i++) l.push([ray(i / 12 * TAU, 0.97, i % 3 ? 0.1 : 0.24, 0.045), 0]); return l;
}
function shapes(): Shapes {
  if (SHAPES) return SHAPES; const halo: Array<[THREE.BufferGeometry, number]> = [[ring(0.166, 0.0155, 56, TAU, 8), 5], [ring(0.208, 0.0125, 56, TAU, 8), 5], [ring(0.188, 0.0035, 56, TAU, 4), 4]], rays: Array<[THREE.BufferGeometry, number]> = [];
  for (let i = 0; i < 32; i++) halo.push([soft(0.005, 0.036, 0.006, 0.0015, 1).translate(0, 0.187, 0).rotateZ(-(i + 0.5) / 32 * TAU), i % 2 ? 1 : 0]);
  // 살의 길이: 위와 양옆이 가장 길고 아래로 갈수록 짧다. 사이사이는 들쭉날쭉. 멀리서도 뭉개지지 않게 수를 줄이고 굵게 한다
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, big = i % 8 === 0 && i !== 16, low = ramp(-0.35, -0.95, Math.cos(a)); if (low > 0.85) continue; /* 목덜미 쪽은 비운다 */ const l = (big ? 0.205 : i % 4 === 0 ? 0.16 + 0.02 * rnd(i) : i % 2 ? 0.062 + 0.035 * rnd(i) : 0.112 + 0.035 * rnd(i)) * (1 - 0.6 * low); rays.push([ray(a + (big ? 0 : 0.03 * (rnd(i + 9) - 0.5)), 0.206, l, big ? 0.026 : i % 2 ? 0.0155 : 0.0205), 5]); }
  return (SHAPES = { halo: pack(halo, 6), rays: pack(rays, 6), mirror: pack(mirrorParts(), 5), glint: glintGeo(), cone: coneGeo(0.8, 2.1) });
}

/** 거울 하나가 갈 곳: 자리와 보는 쪽(몸 기준) · 크기 · 제자리 돌기 빠르기 · 반짝임 0~1 · 빛 원뿔 0~1 · 따라가는 빠르기 */
interface Glass { p: THREE.Vector3; n: THREE.Vector3; k: number; spin: number; glint: number; cone: number; rate: number }
/** 기준 자리 (몸 기준 좌표) */
interface Spots { r: THREE.Vector3; l: THREE.Vector3; head: THREE.Vector3; chest: THREE.Vector3; /** 흐르는 시각 */ T: number; /** 이 동작을 시작할 때 오른쪽·왼쪽에 가장 가깝던 거울 */ near: [number, number] }
interface Play { glass?: (t: number, i: number, A: Spots, o: Glass) => void; /** 렌즈를 꿰는 빛줄기 0~1 */ beam?: (t: number) => number; /** 해살 고리: 커짐 · 도는 빠르기 */ halo?: (t: number) => number; whirl?: (t: number) => number; /** 주먹 0~1 */ fist?: (t: number) => number; /** 발부터 빛이 되어 사라지는 높이 0~1 */ dawn?: (t: number) => number }
const GLASSES = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { GLASSES.set(a, s); return a; };
/** 인공 태양을 띄운 뒤 거울이 머리 위에 남아 있는 때와 주먹을 쥐는 때 (시전부터 초) */
export const SUN_HOLD = 4;
const R_M = 0.088;

/** 아래에서부터 빛으로 바뀌며 사라지게 한다. lift: 재질의 자리(bindPos.y)에 더해 몸의 높이로 맞추는 값 */
function dawnOf(mat: THREE.Material, u: { value: number }, lift: number): void {
  const old = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => { old.call(mat, s, r); s.uniforms.uDawn = u; s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uDawn;\nvoid main() {\n float dw=0.; if(uDawn>0.){ float h=vBind.y+${lift.toFixed(3)}+(fbm(vBind*vec3(16.,7.,16.))-.5)*.28, e=uDawn*2.35-.2; if(h<e) discard; dw=smoothstep(e+.3,e,h); }`).replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.5,.86,.3),dw*.85);\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => `${key.call(mat)}dawn${lift.toFixed(2)}`;
}
/** 빛을 머금은 재질: 제 빛깔을 조금 스스로 낸다 (그늘진 쪽이 검게 죽지 않는다) */
const soak = (m: THREE.MeshStandardMaterial, k: number): void => { m.emissive.copy(m.color); m.emissiveIntensity = k; };
/** 옷자락 끝단에 금실을 두른다: 가장자리 점들의 색만 짙은 금빛으로 누른다 */
function gild(m: THREE.Mesh): void {
  const g = m.geometry, B = g.attributes.bindPos, C = g.attributes.color as THREE.BufferAttribute; let y0 = 0, x1 = 0; for (let i = 0; i < B.count; i++) { y0 = Math.min(y0, B.getY(i)); x1 = Math.max(x1, B.getX(i)); }
  for (let i = 0; i < B.count; i++) { const v = B.getY(i) / y0, x = B.getX(i), e = Math.min(x, x1 - x), hem = v > 0.93 || e < 0.014, line = v > 0.8 && v < 0.86; const k = hem ? 1 : line ? 0.8 : 0; C.setXYZ(i, C.getX(i) * (1 - 0.42 * k), C.getY(i) * (1 - 0.66 * k), C.getZ(i) * (1 - 0.9 * k)); }
}

function mirrorGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const S = shapes(), live: Live = doll.live, root = doll.root, bone = (n: string) => doll.bones[fig.id(n)], mats = LOOKS.map((l) => paint(l, live)), dress = (to: THREE.Object3D, l: Array<THREE.BufferGeometry | null>) => l.forEach((g, i) => { if (!g) return; const o = new THREE.Mesh(g, mats[i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); });
  const glow = (c: number, op: number) => new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // 몸과 옷자락의 재질에 '빛이 되어 사라짐'을 얹고, 옷 끝단에 금실을 두른다
  const dawn = { value: 0 }; for (const m of doll.mesh.material as THREE.Material[]) dawnOf(m, dawn, 0); const robes = (root.parent?.children ?? []).filter((o) => o !== root && !!(o as THREE.Mesh).geometry?.attributes.bindPos) as THREE.Mesh[]; for (const c of robes) { dawnOf(c.material as THREE.Material, dawn, 1.03); gild(c); soak(c.material as THREE.MeshStandardMaterial, 0.13); }
  for (const m of doll.mesh.material as THREE.MeshStandardMaterial[]) if (m.color.getHex() === IVORY.color) soak(m, 0.05); const sunny = mats[5]; soak(sunny, SUNNY);
  // 해살 고리: 머리뼈에 단다 (머리 크기만큼 줄여서)
  const hb = bone('Head'), seat = new THREE.Group(), halo = new THREE.Group(), rays = new THREE.Group(); seat.matrixAutoUpdate = false; seat.matrix.copy(fig.inv[fig.id('Head')]).multiply(new THREE.Matrix4().makeTranslation(fig.at('Head'))).multiply(new THREE.Matrix4().makeScale(HEAD_K, HEAD_K, HEAD_K)); halo.position.set(0, 0.155, -0.165); halo.rotation.x = -0.55; /* 뒤로 눕혀 위에서 보는 화면에 고리가 드러나게 한다 */ dress(halo, S.halo); dress(rays, S.rays); halo.add(rays); seat.add(halo); hb.add(seat);
  const auraM = glow(0xffa030, 0), aura = new THREE.Mesh(S.glint, auraM); aura.position.z = -0.01; aura.frustumCulled = false; aura.renderOrder = 5; halo.add(aura);
  const V = () => new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  const set = Array.from({ length: 4 }, (_, i) => { const o = new THREE.Group(), body = new THREE.Group(), gm = glow(0xffc268, 0), cm = glow(0xffa83c, 0), glint = new THREE.Mesh(S.glint, gm), cone = new THREE.Mesh(S.cone, cm); dress(body, S.mirror); glint.position.z = 0.2; cone.position.z = 0.1; for (const q of [glint, cone]) { q.frustumCulled = false; q.renderOrder = 5; } o.add(body, glint, cone); root.add(o); return { i, o, body, glint, cone, gm, cm, p: V(), q: new THREE.Quaternion(), k: 1, spin: rnd(i) * 6, w: 0.4, gl: 0, co: 0, vy: 0, down: false }; });
  const beamM = glow(0xffb850, 0), beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(PI / 2).translate(0, 0, 0.5), beamM); { const n = beam.geometry.attributes.position.count; beam.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); } beam.frustumCulled = false; beam.renderOrder = 5; root.add(beam);
  const curl: Array<{ b: THREE.Bone; q: THREE.Quaternion; a: number }> = []; for (const s of ['l', 'r']) for (const [n, A] of [['index', [74, 84, 50]], ['middle', [78, 84, 50]], ['ring', [78, 82, 50]], ['pinky', [78, 80, 48]], ['thumb', [36, 24, 30]]] as Array<[string, number[]]>) A.forEach((a, i) => { const j = fig.names.indexOf(`${n}_0${i + 1}_${s}`); if (j >= 0) curl.push({ b: doll.bones[j], q: doll.bones[j].quaternion.clone(), a: a * PI / 180 }); });
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const m of mats) m.dispose(); for (const s of set) { s.gm.dispose(); s.cm.dispose(); } auraM.dispose(); beamM.dispose(); beam.geometry.dispose(); });
  const A: Spots = { r: V(), l: V(), head: V(), chest: V(), T: 0, near: [0, 1] }, g: Glass = { p: V(), n: V(), k: 1, spin: 0.4, glint: 0, cone: 0, rate: 7 }, was = V(), now = V(), vel = V(), tmp = V(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const local = (b: THREE.Bone, out: THREE.Vector3) => root.worldToLocal(out.setFromMatrixPosition(b.matrixWorld)), hr = bone('hand_r'), hl = bone('hand_l'), ch = bone('spine_03');
  let still = 0;
  let first = true, wasAct: Act | null = null, wasAt = 0, sun = 99, hs = 1, fist = 0, au = 0, spun = 0;
  return (act, at, dead, dt) => {
    A.T += dt; root.updateMatrixWorld(true); local(hr, A.r); local(hl, A.l); local(hb, A.head); local(ch, A.chest); const F = act && dead < 0 ? GLASSES.get(act) : undefined;
    if (act && (act !== wasAct || at < wasAt)) { let a = 9, b = 9; for (const s of set) { const dr = Math.hypot(s.p.x + 0.45, s.p.z - 0.2), dl = Math.hypot(s.p.x - 0.45, s.p.z - 0.2); if (dr < a) { a = dr; A.near[0] = s.i; } if (dl < b) { b = dl; A.near[1] = s.i; } } if (F === ULT) sun = 0; } wasAct = act; wasAt = at; if (F === ULT) sun = at; else sun += dt; if (dead >= 0 || F === HOME) sun = 99;
    // 몸이 옮겨 가면 거울은 한 박자 늦게 따라온다
    now.setFromMatrixPosition(root.matrixWorld); if (dt > 0 && !first) { tmp.copy(now).sub(was).multiplyScalar(1 / (dt * (root.scale.x || 1))).applyQuaternion(q.copy(root.quaternion).invert()); if (tmp.lengthSq() > 144) tmp.set(0, 0, 0); vel.lerp(tmp, 1 - Math.exp(-dt * 5)); } was.copy(now);
    if (dt > 0) still += ((dead >= 0 ? 0 : 1 - ramp(0.15, 1.1, vel.length())) - still) * (first ? 1 : 1 - Math.exp(-dt * 7)); doll.mood.post = still * Math.exp(dt * 7); // 선 자세의 발을 모으는 세기 (heliaMoves.post)
    const linger = sun < SUN_HOLD + 0.6 && !F ? ramp(SUN_HOLD + 0.6, SUN_HOLD + 0.2, sun) : 0, pop = sun < 9 ? bell(SUN_HOLD, 0.12, sun) : 0;
    for (const s of set) {
      // 평소: 어깨 둘레를 느리게 돈다. 바깥을 보며 저마다 조금씩 기운다
      const a = A.T * 0.42 + s.i * PI / 2, sa = Math.sin(a), ca = Math.cos(a); g.p.set(A.chest.x + sa * 0.5, A.head.y - 0.13 + 0.045 * Math.sin(A.T * 0.9 + s.i * 1.7), A.chest.z + ca * 0.46); g.n.set(sa, 0.34 + 0.22 * Math.sin(A.T * 0.55 + s.i * 2.1), ca); g.k = 1; g.spin = 0.4; g.glint = 0.1 + 0.16 * Math.max(0, Math.sin(A.T * 0.8 + s.i * 1.9)) ** 6; g.cone = 0; g.rate = 7;
      if (linger) { const b = A.T * 0.8 + s.i * PI / 2, r = 0.5 - 0.22 * bell(SUN_HOLD - 0.05, 0.16, sun) + 0.2 * bell(SUN_HOLD + 0.16, 0.12, sun); tmp.set(Math.sin(b) * r, A.head.y + 0.4, Math.cos(b) * r); g.p.lerp(tmp, linger); tmp.set(-Math.sin(b) * 0.4, 1, -Math.cos(b) * 0.4); g.n.lerp(tmp, linger); g.glint += 0.25 * linger + 0.8 * pop; g.spin += 1.4 * linger; g.rate = 9; }
      F?.glass?.(at, s.i, A, g); g.p.addScaledVector(vel, -0.07);
      if (dead >= 0) { // 빛이 꺼지고 하나씩 떨어져 땅에 눕는다
        const go = 0.22 + s.i * 0.27; if (dead < go) { s.p.y -= 0.12 * dt * ramp(0, go, dead); s.w *= Math.exp(-dt * 2); } else if (!s.down || Math.abs(s.vy) > 0.02) { s.vy -= 9.5 * dt; s.p.y += s.vy * dt; if (s.p.y < 0.03) { s.p.y = 0.03; s.vy = s.vy < -0.8 ? -s.vy * 0.24 : 0; s.down = true; } tmp.set(0.12 * (s.i % 2 ? 1 : -1), 1, 0.1); q1.setFromUnitVectors(Z, tmp.normalize()); s.q.slerp(q1, 1 - Math.exp(-dt * (s.down ? 16 : 5))); s.w = s.down ? 0 : 2.4; }
        s.gl *= Math.exp(-dt * 7); s.co *= Math.exp(-dt * 9);
      } else {
        const e = first ? 1 : 1 - Math.exp(-dt * g.rate), e2 = first ? 1 : 1 - Math.exp(-dt * 16); s.down = false; s.vy = 0; s.p.lerp(g.p, e); if (g.n.lengthSq() < 1e-6) g.n.copy(Z); q1.setFromUnitVectors(Z, g.n.normalize()); s.q.slerp(q1, first ? 1 : 1 - Math.exp(-dt * g.rate * 1.3)); s.k += (g.k - s.k) * e2; s.w += (g.spin - s.w) * e2; s.gl += (g.glint - s.gl) * (first ? 1 : 1 - Math.exp(-dt * 24)); s.co += (g.cone - s.co) * (first ? 1 : 1 - Math.exp(-dt * 12));
      }
      s.spin += s.w * dt; s.o.position.copy(s.p); s.o.quaternion.copy(s.q); const k = R_M * Math.max(0.001, s.k); s.o.scale.setScalar(k); s.o.visible = s.k > 0.02; s.body.quaternion.setFromAxisAngle(Z, s.spin);
      s.glint.visible = s.gl > 0.01; s.gm.opacity = Math.min(0.85, s.gl); s.glint.scale.setScalar(0.8 + 1.3 * s.gl); s.cone.visible = s.co > 0.01; s.cm.opacity = Math.min(1, s.co * 0.8); s.cone.scale.set(1, 1, 7 + 4 * s.co);
    }
    // 겹렌즈를 꿰는 빛줄기: 가장 가까운 렌즈에서 가장 먼 렌즈까지
    const b = F?.beam?.(at) ?? 0; beam.visible = b > 0.01; if (beam.visible) { beam.position.set(0, A.chest.y + 0.09, A.chest.z + 0.2); beam.scale.set(0.02 + 0.012 * b, 0.02 + 0.012 * b, 1.02); beamM.opacity = b * (0.42 + 0.06 * Math.sin(A.T * 47)); }
    sunny.emissiveIntensity = SUNNY * Math.min(1.5, live.uHeat.value); const e = 1 - Math.exp(-dt * 8); hs += ((F?.halo?.(at) ?? 1) + 0.1 * pop - hs) * e; halo.scale.setScalar(Math.max(0.001, hs)); halo.visible = hs > 0.02; spun += dt * (dead >= 0 ? 0 : 0.05 + (F?.whirl?.(at) ?? 0)); rays.rotation.z = 0.05 * Math.sin(spun * 2); au += (Math.max(0, hs - 1) - au) * e; auraM.opacity = Math.min(0.28, au * 0.45); aura.visible = auraM.opacity > 0.01; aura.scale.setScalar(0.42);
    { const goal = dead >= 0 ? 0 : Math.max(F?.fist?.(at) ?? 0, F ? 0 : hump(SUN_HOLD - 0.25, SUN_HOLD - 0.05, SUN_HOLD + 0.15, SUN_HOLD + 0.5, sun)), old = fist; fist += (goal - fist) * (1 - Math.exp(-dt * 16)); if (fist > 0.01 || old > 0.01) for (const c of curl) c.b.quaternion.copy(c.q).multiply(q2.setFromAxisAngle(X, c.a * (fist > 0.01 ? fist : 0))); }
    dawn.value = F?.dawn?.(at) ?? 0; const shade = dawn.value < 0.5; if (doll.mesh.castShadow !== shade) { doll.mesh.castShadow = shade; for (const c of robes) c.castShadow = shade; } first = false;
  };
}

/* ───────────── 동작 ───────────── */
type Bend = Record<string, P3>;
/** 무릎을 조금 굽혀 실은 자세와 그만큼 내려앉는 높이 */
const squat = (a: number): Bend => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] }), drop = (a: number) => -1.02 * (1 - Math.cos(a));
const HIT = 0.28;
/** 평타: 손을 가슴께로 거두어 거울을 불러오고, 손등으로 털어 내듯 뻗어 빛살을 튕긴다. e: 1 오른손, -1 왼손 */
function flick(e: 1 | -1): Act {
  const [u, w, h, v] = e > 0 ? ['upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l'] : ['upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r'], id = e > 0 ? 0 : 1;
  return play({ keys: [[0, 'idle', e > 0 ? 0.2 : 1.3], [0.92, 'idle', e > 0 ? 1.1 : 2.2]], hit: HIT, heat: (t) => 1 + 0.8 * hump(0.1, HIT, 0.34, 0.6, t),
    sway: (t) => { const a = hump(0, 0.16, 0.2, 0.3, t), b = hump(0.2, 0.31, 0.42, 0.85, t); return { fwd: -0.03 * a + 0.055 * b, up: -0.012 * a - 0.02 * b, pitch: -0.02 * a + 0.03 * b }; },
    bend: (t) => { const a = hump(0, 0.15, 0.19, 0.29, t), b = hump(0.19, 0.3, 0.44, 0.88, t), k = bell(0.33, 0.045, t); return { spine_02: [0, 0.08 * e * a - 0.06 * e * b, 0], spine_03: [0.02 * b, (0.2 * a - 0.24 * b) * e, 0], Head: [0, (-0.16 * a + 0.18 * b) * e, 0], [u]: [-0.85 * a - 1.42 * b, (0.62 * a - 0.1 * b) * e, -0.1 * e * b], [w]: [-1.05 * a - 0.12 * b, 0.7 * e * a, 0], [h]: [0.5 * a - 0.55 * b - 0.25 * k, 0, 0.3 * e * a], [v]: [0.3 * b + 0.1 * a, 0, 0.1 * e * b] } as Bend; } },
  { glass: (t, i, A, o) => { if (i !== A.near[id]) return; const w2 = hump(0, 0.13, 0.5, 0.86, t), out = hump(0.17, HIT, 0.4, 0.7, t), H = e > 0 ? A.r : A.l; o.p.lerp(PV.set(H.x + 0.02 * e, H.y + 0.13, H.z + 0.12 + 0.12 * out), w2); const turnIn = 1 - ramp(0.14, HIT, t); PV.set(e * 1.5 * turnIn, 0.1, 0.25 + 0.75 * (1 - turnIn)); o.n.lerp(PV, w2); o.rate = 7 + 19 * w2; o.k = 1 + 0.25 * out; o.spin = 0.4 + 9 * out; o.glint = Math.max(o.glint, 0.95 * bell(HIT + 0.02, 0.06, t)); o.cone = 0.35 * bell(HIT + 0.04, 0.06, t); } });
}
const PV = new THREE.Vector3();
const ULT: Play = {
  // 두 손을 따라 솟으며 넓게 벌어져, 머리 위의 해를 올려다보는 둥근 테를 이룬다
  glass: (t, i, A, o) => { const w = ramp(0, 0.3, t), up = ramp(0.12, 0.95, t), a = i * PI / 2 + PI / 4 + 1.1 * up + t * 0.5, r = 0.52 + 0.24 * hump(0.1, 0.7, 1.1, 1.5, t) - 0.12 * hump(1.1, 1.24, 1.32, 1.5, t); o.p.lerp(PV.set(Math.sin(a) * r, A.chest.y - 0.32 + (A.head.y - A.chest.y + 0.72) * up, Math.cos(a) * r), w); PV.set(-Math.sin(a) * (1 - 0.55 * up), 0.35 + 0.8 * up, -Math.cos(a) * (1 - 0.55 * up)); o.n.lerp(PV, w); o.k = 1 + 0.25 * up; o.spin = 0.4 + 2.5 * up; o.rate = 11; o.glint = 0.12 + 0.35 * up + 0.5 * bell(1.24, 0.09, t); o.cone = 0.6 * hump(0.35, 0.85, 1.2, 1.5, t); },
  halo: (t) => 1 + 0.22 * hump(0.2, 0.9, 1.25, 1.6, t), whirl: (t) => 0.6 * hump(0.1, 0.8, 1.2, 1.6, t), fist: (t) => hump(1.06, 1.2, 1.34, 1.56, t),
};
const HOME: Play = {
  // 네 거울이 허리께로 내려와 발밑을 비추다가, 빛기둥을 타고 돌아 올라간다
  glass: (t, i, A, o) => { const w = ramp(0.1, 0.8, t), up = ramp(1.6, 4.4, t), a = i * PI / 2 + 0.5 * t + 5.5 * up * up, r = 0.58 - 0.2 * up; o.p.lerp(PV.set(Math.sin(a) * r, 0.62 * (1 - up) + (A.head.y + 0.75) * up + 0.2, Math.cos(a) * r), w); PV.set(-Math.sin(a) * 0.8, -0.8 + 0.6 * up, -Math.cos(a) * 0.8); o.n.lerp(PV, w); o.rate = 8; o.spin = 0.6 + 4 * up; o.glint = 0.15 + 0.35 * up; o.cone = 0.55 * hump(0.7, 1.4, 2.2, 3.2, t); o.k = 1 - ramp(4.25, 4.8, t); },
  halo: (t) => (1 + 0.55 * ramp(0.7, 2.6, t)) * (1 - ramp(4.45, 4.85, t)), whirl: (t) => 0.8 * ramp(0.7, 2, t), dawn: (t) => ramp(2.3, 4.7, t) * 1.02,
};
/** 귀환 자세 (home.ts): 두 손을 가슴 앞에 모았다가 천천히 펴 올리며 고개를 든다. 발끝부터 빛이 되어 오른다 */
export const heliaHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 0.9 * ramp(0.6, 3.4, t), sway: (t) => ({ up: 0.09 * ramp(1.6, 4, t) + 0.01 * Math.sin(t * 2) * ramp(1.4, 2.2, t) }),
  bend: (t) => { const c = hump(0.05, 0.65, 0.95, 1.9, t), o = ramp(1.05, 2.5, t), b = 0.02 * Math.sin(t * 1.9) * o; return { spine_02: [0.04 * c - 0.05 * o, 0, 0], spine_03: [0.07 * c - 0.1 * o, 0, 0], neck_01: [0.05 * c - 0.05 * o, 0, 0], Head: [0.2 * c - 0.24 * o, 0, 0], upperarm_l: [-0.62 * c - 0.7 * o, -0.25 * c + 0.35 * o, -0.02 * c + 0.72 * o + b], lowerarm_l: [-1.1 * c - 0.35 * o, -0.62 * c, 0.12 * o], hand_l: [-0.4 * c, 0, -0.9 * o], upperarm_r: [-0.62 * c - 0.7 * o, 0.25 * c - 0.35 * o, 0.02 * c - 0.72 * o - b], lowerarm_r: [-1.1 * c - 0.35 * o, 0.62 * c, -0.12 * o], hand_r: [-0.4 * c, 0, 0.9 * o], foot_l: [0.4 * ramp(1.7, 2.6, t), 0, 0], foot_r: [0.5 * ramp(1.7, 2.6, t), 0, 0] }; } }, HOME);

/** 허리띠 아래 둘레의 자리 (각도: 앞이 0, 왼쪽이 +) */
const hip = (a: number, y = 1.03): P3 => { const c = Math.cos(a), s = Math.sin(a), r = (c > 0 ? 0.144 + 0.036 * s * s : 0.172 + 0.002 * s * s) + 0.004; return [s * r, y, c * r]; };
// 왼쪽부터 각도 차례로 늘어놓는다 (가로 자리로 줄 세우면 옆구리에서 두 점의 차례가 뒤바뀌어 자락이 꼬인다)
const strip = (a: number, b: number, n: number): P3[] => { const [p, q] = Math.abs(a + b) > 5 || a < b ? [a, b] : [b, a]; return Array.from({ length: n }, (_, i) => hip(p + (q - p) * i / (n - 1))); };
const ROBE: ClothSpec = { bone: 'pelvis', look: 0, len: 0.93, rows: 9, flare: 1.75, stiff: 0.13, wind: 0.75, drop: [0, -1, -0.07], top: strip(TAU - 1.6, 1.6, 8), pleat: [7, 0.02], hem: (u) => 1 - 0.05 * Math.sin(u * PI) };

export const heliaMoves: Moves = {
  idle: 'shieldIdle', calm: 'idle', run: 'walk', stride: 2.35, heft: 0.1, lean: 0.045, poise: 0.85, gear: mirrorGear,
  // 걸음: 서두르지 않고 미끄러지듯. 걷는 동작 자료가 뒤로 젖힌 허리를 세우고, 높이 드는 무릎을 낮추고 골반만 가볍게 돌린다
  gait: (ph) => { const pk = (c: number) => 0.27 * Math.exp(5 * (Math.cos((ph - c) * TAU) - 1)), a = pk(0.84), b = pk(0.35), s = Math.sin(ph * TAU), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: 0.006 - 0.01 * d, bend: { thigh_l: [a, 0, 0], calf_l: [-a, 0, 0], thigh_r: [b, 0, 0], calf_r: [-b, 0, 0], spine_01: [0.03, 0.03 * s, 0], spine_02: [0.02, -0.03 * s, 0.012 * s], Head: [0, 0.015 * s, 0] } }; },
  // 서 있을 때 벌어진 두 발을 옷자락 밑으로 거둔다. 세기는 mirrorGear 가 정한다 (걸으면 0)
  post: { up: 0, bend: { thigh_l: [0.15, 0, -0.07], foot_l: [-0.15, 0, 0.07], thigh_r: [-0.17, 0, 0.05], foot_r: [0.17, 0, -0.05] } },
  attacks: [flick(1), flick(-1)],
  casts: {
    // 태양 플레어: 오른손을 하늘로 곧게 뻗어 거울 넷을 머리 위에 층층이 세우고(0.4초), 빛을 끌어내리듯 손을 앞으로 내리긋는다. 빛은 0.7초에 떨어진다
    hel_flare: play({ keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.5]], heat: (t) => 1 + 1.2 * hump(0.1, 0.45, 0.75, 1.15, t),
      sway: (t) => { const u = hump(0, 0.34, 0.48, 0.66, t), d = hump(0.5, 0.7, 0.86, 1.25, t); return { up: 0.022 * u + drop(0.2) * d, fwd: -0.03 * u + 0.07 * d, pitch: -0.05 * u + 0.05 * d }; },
      bend: (t) => { const u = hump(0, 0.34, 0.48, 0.68, t), d = hump(0.5, 0.7, 0.88, 1.27, t); return { ...squat(0.2 * d), spine_02: [-0.07 * u + 0.05 * d, 0.05 * u, 0], spine_03: [-0.09 * u + 0.08 * d, 0.16 * u - 0.12 * d, 0.05 * u], neck_01: [-0.1 * u, 0, 0], Head: [-0.26 * u + 0.1 * d, -0.08 * u + 0.08 * d, 0], clavicle_r: [0, 0, -0.16 * u], upperarm_r: [-2.86 * u - 1.0 * d, 0, -0.1 * u - 0.08 * d], lowerarm_r: [-0.1 * u - 0.12 * d, 0, 0], hand_r: [-0.2 * u + 0.45 * d, 0, 0], upperarm_l: [0.16 * u + 0.28 * d, 0, 0.3 * u + 0.16 * d], lowerarm_l: [-0.35 * u - 0.2 * d, 0, 0], hand_l: [0, 0, -0.4 * u] }; } },
    { glass: (t, i, A, o) => { const w = hump(0, 0.2, 0.86, 1.2, t), d = ramp(0.5, 0.7, t); PV.set(A.r.x * 0.75, A.head.y + 0.42 + 0.17 * i, A.r.z + 0.03 + 0.03 * i); PV.lerp(PV2.set(-0.1 * (1 - i / 3), A.chest.y + 0.36 - 0.17 * i, 0.5 + 0.16 * i), d); o.p.lerp(PV, w); PV.set(0, -1, 0.12 + 1.1 * d); o.n.lerp(PV, w); o.k = 1 + (0.45 - 0.16 * i) * w; o.spin = 0.4 + 5 * w; o.rate = 7 + 11 * w; o.glint = 0.12 + 0.3 * hump(0.25, 0.46, 0.55, 0.72, t) + 0.8 * bell(0.7, 0.07, t); o.cone = 0.42 * hump(0.28, 0.46, 0.76, 1.02, t); }, halo: (t) => 1 + 0.08 * hump(0.2, 0.46, 0.7, 1.1, t) }),
    // 집광 렌즈: 두 손을 가슴 앞에서 겹쳤다가 손바닥을 바깥으로 돌려 펴면, 거울들이 앞으로 돌아 나와 한꺼번에 기울며 땅에 둥근 빛을 만든다
    mech_helia: play({ keys: [[0, 'idle', 0.2], [1.25, 'idle', 1.45]], heat: (t) => 1 + 0.9 * hump(0.15, 0.42, 0.7, 1.1, t),
      sway: (t) => { const c = hump(0, 0.17, 0.22, 0.38, t), o = hump(0.2, 0.42, 0.78, 1.2, t); return { up: -0.014 * c + 0.012 * o, fwd: -0.025 * c + 0.045 * o, pitch: 0.03 * c - 0.02 * o }; },
      bend: (t) => { const c = hump(0, 0.17, 0.21, 0.37, t), o = hump(0.19, 0.42, 0.78, 1.22, t), s = 0.03 * Math.sin(t * 5) * o; return { spine_03: [0.06 * c - 0.07 * o, 0, 0], Head: [0.13 * c + 0.04 * o, 0, 0], upperarm_l: [-0.72 * c - 1.02 * o, -0.3 * c + 0.42 * o, 0.34 * o + s], lowerarm_l: [-1.15 * c - 0.42 * o, -0.62 * c + 0.2 * o, 0], hand_l: [-0.5 * c - 0.95 * o, 0.3 * o, 0], upperarm_r: [-0.72 * c - 1.02 * o, 0.3 * c - 0.42 * o, -0.34 * o - s], lowerarm_r: [-1.15 * c - 0.42 * o, 0.62 * c - 0.2 * o, 0], hand_r: [-0.5 * c - 0.95 * o, -0.3 * o, 0] }; } },
    { glass: (t, i, A, o) => { const w = hump(0, 0.24, 0.82, 1.18, t), tilt = ramp(0.26, 0.46, t), x = i - 1.5; PV.set(x * (0.2 + 0.14 * tilt), A.head.y + 0.16 - 0.055 * x * x + 0.05 * tilt, 0.46 - 0.05 * x * x); o.p.lerp(PV, w); PV.set(-x * 0.22 * tilt, 0.35 - 1.3 * tilt, 1 - 0.35 * tilt); o.n.lerp(PV, w); o.k = 1 + 0.3 * w; o.spin = 0.4 + 5 * hump(0.05, 0.25, 0.34, 0.5, t); o.rate = 7 + 6 * w; o.glint = 0.12 + 0.6 * bell(0.44, 0.09, t) + 0.12 * tilt * w; o.cone = 0.52 * hump(0.32, 0.5, 0.78, 1.1, t); } }),
    // 집광 광선: 거울이 가슴 앞에 겹렌즈로 늘어서고 두 손바닥으로 받쳐 1.8초를 버틴다. 빛에 밀려 떨며 조금씩 밀린다
    hel_focus: play({ whole: true, keys: [[0, 'idle', 0.2], [2.2, 'idle', 2.4]], heat: (t) => 1 + 1.2 * hump(0.02, 0.22, 1.8, 2.15, t),
      sway: (t) => { const b = hump(0, 0.16, 1.84, 2.18, t), k = bell(0.17, 0.05, t); return { up: drop(0.26) * b, fwd: (0.035 - 0.06 * ramp(0.15, 0.5, t) + 0.012 * Math.sin(t * 6.98) + 0.0035 * Math.sin(t * 43)) * b - 0.035 * k, pitch: (0.055 + 0.012 * Math.sin(t * 6.98 + 0.8)) * b - 0.05 * k }; },
      bend: (t) => { const b = hump(0, 0.15, 1.84, 2.18, t), k = bell(0.18, 0.05, t), r = Math.sin(t * 6.98), j = 0.008 * Math.sin(t * 47) * b, q = squat(0.26 * b); return { ...q, thigh_l: [-0.44 * b, 0, 0], calf_l: [0.52 * b, 0, 0], foot_l: [-0.08 * b, 0, 0], thigh_r: [0.04 * b, 0, -0.03 * b], calf_r: [0.42 * b, 0, 0], foot_r: [-0.46 * b, 0, 0], spine_02: [(0.02 - 0.02 * r) * b - 0.05 * k, 0, 0], spine_03: [(0.03 - 0.025 * r) * b - 0.08 * k + j, 0, 0], neck_01: [0.03 * b, 0, 0], Head: [(0.02 + 0.03 * r) * b, 0, 0], upperarm_l: [-1.3 * b + 0.12 * k + 0.03 * r * b, -0.1 * b, 0.12 * b + j], lowerarm_l: [-0.24 * b - 0.3 * k - 0.05 * r * b, -0.1 * b, 0], hand_l: [-0.85 * b, -0.2 * b, 0.2 * b], upperarm_r: [-1.3 * b + 0.12 * k + 0.03 * r * b, 0.1 * b, -0.12 * b - j], lowerarm_r: [-0.24 * b - 0.3 * k - 0.05 * r * b, 0.1 * b, 0], hand_r: [-0.85 * b, 0.2 * b, -0.2 * b] }; } },
    { glass: (t, i, A, o) => { const w = hump(0, 0.13, 1.86, 2.18, t), r = Math.sin(t * 6.98 - i * 0.7); PV.set(0.004 * Math.sin(t * 41 + i), A.chest.y + 0.09, A.chest.z + 0.36 + 0.2 * i + 0.014 * r); o.p.lerp(PV, w); o.n.lerp(Z1, w); o.k = 1 + (0.6 - 0.24 * i) * w; o.spin = 0.4 + (i % 2 ? -3.2 : 3.2) * w; o.rate = 9 + 15 * w; o.glint = 0.12 + (i === 3 ? 0.5 + 0.12 * Math.sin(t * 31) : 0.2) * w; o.cone = i === 3 ? 0.55 * w : 0; }, beam: (t) => hump(0.1, 0.2, 1.8, 1.98, t), halo: (t) => 1 + 0.07 * hump(0.05, 0.25, 1.8, 2.1, t) }),
    // 인공 태양: 낮게 받쳐 든 두 손으로 무거운 해를 하늘까지 밀어 올리고(0.95초), 머리 위에서 잠깐 버틴 뒤 주먹을 쥐며 거둔다.
    // 해가 터지는 4초까지 거울은 머리 위에 남아 있다가 함께 번쩍인다 (SUN_HOLD)
    ult: play({ keys: [[0, 'idle', 0.2], [1.62, 'idle', 1.8]], heat: (t) => 1 + 1.4 * hump(0.2, 0.95, 1.25, 1.6, t),
      sway: (t) => { const c = hump(0, 0.18, 0.24, 0.6, t), u = hump(0.2, 0.95, 1.2, 1.55, t); return { up: drop(0.3) * c + 0.03 * u, fwd: 0.02 * c - 0.02 * u, pitch: 0.05 * c - 0.05 * u }; },
      bend: (t) => { const c = hump(0, 0.18, 0.24, 0.62, t), u = ramp(0.2, 0.95, t) * ramp(1.58, 1.2, t), s = 0.02 * Math.sin(t * 23) * hump(0.4, 0.8, 1, 1.15, t), k = hump(1.06, 1.2, 1.3, 1.56, t); return { ...squat(0.3 * c), spine_02: [0.08 * c - 0.07 * u, 0, 0], spine_03: [0.1 * c - 0.1 * u, 0, s], neck_01: [-0.1 * u, 0, 0], Head: [0.12 * c - 0.3 * u + 0.12 * k, 0, 0], clavicle_l: [0, 0, 0.14 * u], clavicle_r: [0, 0, -0.14 * u], upperarm_l: [-0.5 * c - 2.55 * u + 0.35 * k, 0.1 * c, 0.16 * c + 0.3 * u + s], lowerarm_l: [-0.62 * c - 0.3 * u - 0.45 * k, 0, 0.15 * u], hand_l: [-0.2 * u, 0, -1.2 * c - 0.9 * u * (1 - k)], upperarm_r: [-0.5 * c - 2.55 * u + 0.35 * k, -0.1 * c, -0.16 * c - 0.3 * u + s], lowerarm_r: [-0.62 * c - 0.3 * u - 0.45 * k, 0, -0.15 * u], hand_r: [-0.2 * u, 0, 1.2 * c + 0.9 * u * (1 - k)] }; } }, ULT),
  },
  // 쓰러짐: 눈금과 유리알의 빛이 가물거리다 꺼지고, 무릎을 꿇어 두 손을 떨구며 고개가 천천히 숙는다. 거울은 하나씩 떨어진다
  death: { keys: [[0, 'hit', 0.05], [0.26, 'kneel', 0.28], [0.95, 'kneel', 0.95], [2.1, 'kneel', 1.2]], heat: (t) => ramp(1.1, 0.15, t) * (0.75 + 0.25 * Math.sin(t * 31)) + 0.02,
    bend: (t) => { const g = hump(0.05, 0.3, 0.5, 0.95, t), s = ramp(0.7, 1.75, t); return { spine_01: [-0.12 * s, 0, 0], spine_02: [-0.06 * g - 0.1 * s, 0, 0.03 * s], spine_03: [-0.08 * g + 0.06 * s, 0.05 * g, 0.05 * s], neck_01: [-0.08 * g + 0.2 * s, 0, 0], Head: [-0.12 * g + 0.34 * s, 0, 0.1 * s], upperarm_l: [-0.7 * g + 0.02 * s, -0.2 * g, 0.1 * s], lowerarm_l: [-0.9 * g - 0.12 * s, -0.5 * g, 0], upperarm_r: [-0.35 * g + 0.05 * s, 0, -0.1 * s], lowerarm_r: [-0.5 * g - 0.15 * s, 0.3 * g, 0] }; } },
  clothLooks: [{ color: 0xc9b283, kind: 'cloth', rough: 0.8, freq: 210, bump: 1.1 }, { color: 0xe4d3aa, kind: 'cloth', rough: 0.66, metal: 0.12, freq: 240, bump: 1.1 }],
  cloth: [
    // 뒤와 양옆을 두르는 긴 자락, 앞에서 갈라지는 두 자락, 그 사이의 좁은 금빛 띠천
    ROBE,
    ...[-1, 1].map((s): ClothSpec => ({ bone: 'pelvis', look: 0, len: 0.9, rows: 8, flare: 1.6, stiff: 0.45, wind: 0.6, legs: 1.2, cling: 0.5, lap: [s > 0 ? 'thigh_l' : 'thigh_r', 0.85], pleat: [4, 0.018], drop: [0.05 * s, -1, 0.15], hem: (u) => 0.93 + 0.07 * (s > 0 ? u : 1 - u), top: strip(s * 0.3, s * 1.75, 5) })),
    { bone: 'pelvis', look: 1, len: 0.76, rows: 8, flare: 1.12, stiff: 0.3, wind: 0.55, legs: 1.25, cling: 0.5, lap: ['thigh_l', 0.6, 'thigh_r'], pleat: [2, 0.006], drop: [0, -1, 0.17], hem: (u) => 1 - 0.16 * Math.abs(u - 0.5) * 2, top: strip(-0.42, 0.42, 4).map(([x, y, z]): P3 => [x, y - 0.004, z + 0.008]) },
  ],
};
const PV2 = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1);

/* ───────────── 집광 렌즈 ───────────── */
export interface SunLens { /** 장면에 넣을 물체. 땅이 y=0, 앞은 +z */ root: THREE.Group; /** 화면마다: t 흐르는 시각(초) · rise 나타난 정도 0~1 · fall 사라지는 정도 0~1 */ update(t: number, rise?: number, fall?: number): void; dispose(): void }
const LIGHT_VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', LIGHT_FS = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** 땅의 둥근 빛 · 빛기둥 · 거울의 높이 (scale 1 기준). scale 15 (아레나의 반지름 150) 에서 거울은 영웅 키의 1.3배쯤에 뜬다 */
export const LENS_SIZE = { disc: 1, high: 1.02, mirror: 0.19 };
let LENS: { mirror: Array<THREE.BufferGeometry | null>; disc: THREE.BufferGeometry; cone: THREE.BufferGeometry } | null = null;
/** 허공에 비스듬히 떠 아래를 비추는 궤도 거울. scale 1 이면 빛의 원 반지름이 1 */
export function sunLens(tint = 0xffc25a, scale = 1): SunLens {
  if (!LENS) { const N = 40, V = 8, H = LENS_SIZE.high, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= N; i++) { const v = j / V, a = i / N * TAU, r = LENS_SIZE.mirror * 0.82 * (1 - v) + 0.97 * v; pos.push(Math.cos(a) * r, H * (1 - v), Math.sin(a) * r - 0.0 * v); uv.push(i / N, v); if (i < N && j < V) { const k = j * (N + 1) + i; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } } const cone = new THREE.BufferGeometry(); cone.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cone.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cone.setIndex(ix); cone.computeVertexNormals();
    const parts = mirrorParts(0.8); parts.push([ring(1.32, 0.03, 40, TAU, 6), 0]); for (let i = 0; i < 6; i++) parts.push([soft(0.05, 0.3, 0.05, 0.01, 1).translate(0, 1.16, 0).rotateZ(i / 6 * TAU + 0.26), 1]); for (let i = 0; i < 24; i++) parts.push([ray(i / 24 * TAU, 1.33, i % 6 === 0 ? 0.44 : i % 2 ? 0.14 : 0.25, 0.04), 0]); LENS = { mirror: pack(parts, 5), disc: new THREE.PlaneGeometry(2.1, 2.1).rotateX(-PI / 2), cone }; }
  const root = new THREE.Group(), box = new THREE.Group(), tilt = new THREE.Group(), col = new THREE.Color(tint), std = (c: number, metalness: number, roughness: number, glow = 0) => new THREE.MeshStandardMaterial({ color: c, metalness, roughness, side: THREE.DoubleSide, emissive: c, emissiveIntensity: glow });
  const mats: THREE.Material[] = [std(0xe0ab55, 0.7, 0.3, 0.12), std(0xa97a3f, 0.6, 0.42, 0.08), std(0xc27c2c, 0.2, 0.15, 0.35), std(0xf0d6a2, 0.75, 0.16, 0.18), new THREE.MeshBasicMaterial({ color: col })];
  LENS.mirror.forEach((g, i) => { if (!g) return; const o = new THREE.Mesh(g, mats[i]); o.castShadow = i < 2; tilt.add(o); }); tilt.scale.setScalar(LENS_SIZE.mirror); box.add(tilt); root.add(box); root.scale.setScalar(scale);
  const U = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: col } }, sm = (fs: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: U, vertexShader: LIGHT_VS, fragmentShader: `varying vec2 vU; uniform float uT,uK; uniform vec3 uC; ${fs}` });
  // 땅의 빛: 부드럽게 밝은 원, 돋보기 아래처럼 일렁이는 그물빛, 가는 테와 눈금
  const discM = sm(`void main(){ vec2 p=(vU-.5)*2.1; float r=length(p),a=atan(p.y,p.x),px=fwidth(r)+.002; float fill=smoothstep(1.,.86,r)*(.34+.2*(1.-r)); vec2 q=p*5.+vec2(uT*.22,-uT*.17); float w=sin(q.x+1.7*sin(q.y*.9+uT*.6))+sin(q.y*1.2+1.5*sin(q.x*.8-uT*.5)); float net=pow(max(0.,1.-abs(w)*.75),4.)*smoothstep(.98,.6,r)*.26; float ed=smoothstep(px*1.6+.006,0.,abs(r-.965))*.75+smoothstep(px*1.4+.003,0.,abs(r-.88))*.3; float tk=smoothstep(.42,.5,abs(fract((a+uT*.12)*24./6.28318)-.5))*step(.885,r)*step(r,.955)*.55; float s=(fill+net+ed+tk)*uK; gl_FragColor=vec4(uC*s*.6,s);${LIGHT_FS}}`);
  const coneM = sm(`void main(){ float v=vU.y,str=.75+.25*sin(vU.x*6.28318*9.+uT*.7)*sin(vU.x*6.28318*5.-uT*.4); float s=pow(1.-v,1.25)*.26*str*uK; gl_FragColor=vec4(uC*s,s);${LIGHT_FS}}`);
  const disc = new THREE.Mesh(LENS.disc, discM), cone = new THREE.Mesh(LENS.cone, coneM); disc.position.y = 0.012; disc.renderOrder = 3; cone.renderOrder = 5; root.add(disc, cone); let off = false;
  return { root, update(t, rise = 1, fall = 0) { const up = ramp(0, 0.7, rise) * (1 - ramp(0.25, 1, fall)), lit = ramp(0.45, 1, rise) * (1 - ramp(0, 0.55, fall)); U.uT.value = t; U.uK.value = lit * (0.96 + 0.04 * Math.sin(t * 2.3)); box.position.y = LENS_SIZE.high + 0.018 * Math.sin(t * 1.3) + 0.55 * (1 - ramp(0, 0.8, rise)) + 0.45 * ramp(0.25, 1, fall); box.rotation.set(PI / 2 + 0.24 + 0.05 * Math.sin(t * 0.7), 0.12 * Math.sin(t * 0.53), 0); /* 나타날 때는 옆으로 섰다가 아래로 눕는다 */ box.rotation.x -= 1.3 * (1 - ramp(0.25, 0.9, rise)); tilt.rotation.z = t * 0.35; tilt.scale.setScalar(LENS_SIZE.mirror * Math.max(0.001, up)); box.visible = up > 0.01; disc.scale.setScalar(0.25 + 0.75 * ramp(0.4, 1, rise)); disc.visible = cone.visible = lit > 0.01; cone.scale.set(disc.scale.x, 1, disc.scale.x); },
    dispose() { if (off) return; off = true; root.removeFromParent(); for (const m of [...mats, discM, coneM]) m.dispose(); } };
}

/* ───────────── 인공 태양 ───────────── */
export interface TinySun { /** 가운데가 원점. 놓을 높이는 부르는 쪽이 정한다 */ root: THREE.Group; /** 화면마다: t 흐르는 시각(초) · life 떠 있는 흐름 0~1 (0 에서 피어나 1 직전에 부푼다) · burst 터지는 흐름 0~1 (안 터질 때 0) */ update(t: number, life: number, burst: number): void; dispose(): void }
const FBM = `float hh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
let SUN: { ball: THREE.BufferGeometry; card: THREE.BufferGeometry; loops: THREE.BufferGeometry[] } | null = null;
/** 작은 해: 쌀알 무늬가 끓는 겉면과 어두운 가장자리, 흩날리는 코로나, 겉면에서 솟았다 가라앉는 불기둥 셋. scale 1 이면 반지름이 1 안팎 */
export function tinySun(scale = 1): TinySun {
  SUN ??= { ball: new THREE.SphereGeometry(1, 40, 28), card: new THREE.PlaneGeometry(2, 2), loops: [0, 1, 2].map((i) => { const w = 0.2 + 0.07 * i, h = 0.34 + 0.1 * rnd(i + 2); return sweep([[-w, -0.12, 0], [-w * 1.05, h * 0.55, 0.02], [0, h, 0.05], [w * 1.05, h * 0.5, 0.03], [w, -0.12, 0]], [[0.05, 0.03], [0.034, 0.022], [0.022, 0.016], [0.034, 0.022], [0.05, 0.03]], { seg: 16, sec: [[1, 0], [0.5, 0.86], [-0.5, 0.86], [-1, 0], [-0.5, -0.86], [0.5, -0.86]], up: [0, 0, 1] }); }) };
  const root = new THREE.Group(), U = { uT: { value: 0 }, uHot: { value: 0 }, uA: { value: 1 }, uB: { value: 0 } };
  const face = new THREE.ShaderMaterial({ uniforms: U, transparent: true, vertexShader: 'varying vec3 vP,vN,vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); vV=-q.xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec3 vP,vN,vV; uniform float uT,uHot,uA; ${FBM}
void main(){ vec3 p=vP; float mu=clamp(dot(normalize(vN),normalize(vV)),0.,1.); vec3 d=vec3(vn(p*2.3+uT*.18),vn(p*2.3+7.-uT*.15),vn(p*2.3+13.))-.5; float cell=vn(p*9.+d*3.2+uT*.32),fine=vn(p*19.+d*5.-uT*.5),big=vn(p*2.6+d*1.6-uT*.1); float g=cell*.55+fine*.3+big*.4; float spot=smoothstep(.34,.2,big)*smoothstep(.9,.4,abs(p.y));
 vec3 c=mix(vec3(.3,.045,.004),vec3(.62,.2,.018),smoothstep(.3,.62,g)); c=mix(c,vec3(.95,.5,.11),smoothstep(.56,.92,g)); c*=1.-.72*spot; c*=.5+.62*pow(mu,.55); c+=vec3(.8,.22,.03)*pow(1.-mu,3.)*.5; c=mix(c,vec3(1.15,.68,.24),min(1.,uHot)*.62); gl_FragColor=vec4(c,uA);${LIGHT_FS}}` });
  const halo = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; uniform float uB; void main(){ vU=position.xy; float s=length(modelMatrix[0].xyz); vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.); q.xy+=position.xy*s*(2.5+uB*1.4); gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec2 vU; uniform float uT,uHot,uA,uB; ${FBM}
void main(){ float R=1./(2.5+uB*1.4),r=length(vU); if(r>1.) discard; float d=(r-R)/(1.-R); vec2 n=vU/max(r,1e-4); float st=vn(vec3(n*3.4,uT*.22+d*1.1)),st2=vn(vec3(n*9.,uT*.35-d*2.2)); float fall=exp(-max(d,0.)*(5.6-3.6*st)); float ry=.45+.75*st*st+.35*(st2-.5); float in0=smoothstep(-.12,.02,d); in0=max(in0,smoothstep(0.,.25,uB)); float I=fall*ry*in0*smoothstep(1.,.62,r)*.8*mix(1.,smoothstep(.05,.6,r),smoothstep(0.,.3,uB))+smoothstep(0.,.12,uB)*exp(-r*r*4.5)*.5; float rim=exp(-pow(d/.045,2.))*.24*(1.-smoothstep(0.,.3,uB));
 float ringd=(r-(.32+.66*uB))/.05; float wave=uB>0.?exp(-ringd*ringd)*(1.-uB)*.8:0.; vec3 c=mix(vec3(.85,.2,.02),vec3(1.,.5,.13),clamp(I*1.2+rim,0.,1.)); float s=(I*(.75+.35*uHot)+rim+wave)*(uB>0.?pow(1.-uB,1.3):uA); gl_FragColor=vec4(c*s,s);${LIGHT_FS}}` });
  const flareM = new THREE.MeshBasicMaterial({ color: 0xc84a10, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const body = new THREE.Mesh(SUN.ball, face), corona = new THREE.Mesh(SUN.card, halo), flares = SUN.loops.map((g, i) => { const h = new THREE.Group(), o = new THREE.Mesh(g, flareM); o.position.y = 0.97; h.add(o); h.rotation.set(0.5 + i * 0.35, i * 2.1, 0.9 - i * 1.15); root.add(h); return { h, o }; }); corona.frustumCulled = false; corona.renderOrder = 6; body.renderOrder = 5; root.add(body, corona); let off = false;
  return { root, update(t, life, burst) {
    // 피어난다 → 숨 쉬듯 두근거리며 자란다 → 끝에 잠깐 움츠렸다 크게 부푼다 → 터지며 흩어진다
    const L = clamp(life, 0, 1), b = clamp(burst, 0, 1), born = ramp(0, 0.1, L), r = (0.12 + 0.68 * born + 0.16 * L + 0.02 * Math.sin(t * 5.2)) * (1 - 0.1 * bell(0.9, 0.035, L)) + 0.3 * ramp(0.91, 1, L), big = r + 0.95 * (1 - (1 - b) ** 3); U.uT.value = t; U.uHot.value = 0.5 * (1 - born) + 0.55 * ramp(0.88, 1, L) * (1 - b) + ramp(0, 0.18, b); U.uA.value = born * (1 - ramp(0.05, 0.38, b)); U.uB.value = b; root.scale.setScalar(scale * Math.max(0.001, big)); body.rotation.y = t * 0.25; body.visible = b < 0.38; face.depthWrite = b <= 0; corona.visible = b < 1; flareM.opacity = 0.85 * U.uA.value;
    flares.forEach(({ h, o }, i) => { const u = fr(t * (0.19 + 0.03 * i) + i * 0.37), k = Math.sin(u * PI) ** 0.7 * (1 + 0.5 * ramp(0.88, 1, L)) * (1 + b); o.scale.set(0.75 + 0.35 * u, Math.max(0.01, k), 1); h.rotation.y = i * 2.1 + t * 0.25; h.visible = b < 0.3; }); },
    dispose() { if (off) return; off = true; root.removeFromParent(); face.dispose(); halo.dispose(); flareM.dispose(); } };
}
