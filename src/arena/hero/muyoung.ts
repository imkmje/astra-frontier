/**
 * 무영: 탈춤꾼. 붉은 나무 탈을 쓰고 상아빛 도포에 붉은 띠와 푸른 띠를 가슴에서 엇갈려 맸다. 손끝은 두 팔보다 긴 흰 소매(한삼)에 감춰져 있다.
 * 탈은 셋이다. 하나는 얼굴에, 둘은 허리춤에 걸려 있고, 바꿀 때는 다음 탈을 먼저 손에 쥔다. 탈을 벗으면 검은 털 안에 아무것도 없다.
 * 지금 쓴 탈은 doll.root.userData.mask (0 붉은 탈 · 1 검은 탈 · 2 흰 탈) 로 받는다. 값이 없으면 바꿀 때마다 스스로 다음 탈로 넘어간다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, sweep, turn } from './bits';
import { Cloth, type Capsule, type ClothSpec } from './cloth';
import { drape, n2 } from './echo';
import { cover } from './evan';
import { ramp, type Axis, type Forge } from './forge';
import { Kit, PI, tuft } from './kit';
import { bell, hump, mix, rnd, spot, type P3 } from './lady';
import { other, pace, swing, trunk, type Beat } from './limbs';
import { band, track } from './mantle';
import { paint } from './paint';
import type { Shape } from './physique';
import { Arms, dye, Feet, once, Pace } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

/** 구김의 그늘: 골일수록 어둡다 */
const shade = (h: number, k: number): number => 0.42 + 0.52 * ramp(-k * 0.7, k * 0.9, h);
const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 가늘고 팔이 길다. 머리는 탈이 커서 조금 크게 */
export const muyoungShape: Shape = { clavicle: [1.0, 0.92], neck_01: [1.05, 0.9], pelvis: [1, 0.92], spine_01: [1.03, 0.9], spine_02: [1.03, 0.9], spine_03: [1.0, 0.92], upperarm: [1.08, 0.92], lowerarm: [1.1, 0.92], hand: [1.02, 0.96], thigh: [1.04, 0.94], calf: [1.06, 0.92], foot: [0.98, 0.96], Head: [1.0, 1.0] };
const IVORY = 0xd8d3c4, LINEN = 0xe9e5d8, RED = 0x9a231c, BLUE = 0x24406e;

/* ───────────── 탈 ───────────── */
/** 탈마다 다른 생김새: 눈썹이 솟는 정도 · 눈꼬리 · 입꼬리 · 코 크기 · 주름 · 빛깔들 */
interface Face { slant: number; eye: number; smile: number; nose: number; gape: number; wood: number; brow: number; chip: number; lip: number; dash: number; crease: number; cheek: number }
const FACES: Face[] = [
  { slant: 0.1, eye: 1, smile: 8.5, nose: 1.1, gape: 1, wood: 0x8c1c14, brow: 0x14100f, chip: 0xc99a3e, lip: 0x4c0d0b, dash: 0xc99a3e, crease: 1, cheek: 1 },
  { slant: 0.55, eye: -0.7, smile: -6.5, nose: 1.25, gape: 1.15, wood: 0x231f22, brow: 0xb98c34, chip: 0x7c1a14, lip: 0x8c1d15, dash: 0xb98c34, crease: 1.35, cheek: 0.7 },
  { slant: -0.35, eye: 1.7, smile: 6.5, nose: 0.75, gape: 0.62, wood: 0xe4d9c0, brow: 0x2c2624, chip: 0x2c2624, lip: 0xa32c20, dash: 0x9b7a3c, crease: 0.55, cheek: 0.85 }];
const G2 = (x: number, y: number, a: number, b: number) => Math.exp(-((x / a) ** 2) - (y / b) ** 2), MW = 0.112, MH = 0.152;
/** 탈의 겉면: 옆 a(-1~1) · 위아래 b(1~-1) → 자리 (앞 +z, 가운데가 0) */
function reliefOf(F: Face): { at: (a: number, b: number) => P3; hole: (x: number, y: number) => number; tone: (x: number, y: number) => number; z: (x: number, y: number) => number } {
  const wide = (b: number) => MW * Math.sqrt(Math.max(0, 1 - Math.abs(b) ** 2.7)) * (b < 0 ? 1 - 0.14 * b * b : 1), eyeY = (x: number) => 0.026 + F.slant * 0.22 * (Math.abs(x) - 0.044) - F.eye * 9 * (Math.abs(x) - 0.046) ** 2, mouthY = (x: number) => -0.083 + F.smile * x * x;
  const browY = (x: number) => 0.056 + F.slant * 0.42 * (Math.abs(x) - 0.04) - 8 * (Math.abs(x) - 0.05) ** 2, line = (x: number, y: number) => [0.082, 0.099, 0.115].reduce((s, q) => s + Math.exp(-(((y - q - 0.007 * Math.cos(x * 46) + (F.slant > 0.3 ? 0.012 * Math.exp(-((x / 0.02) ** 2)) : 0)) / 0.0032) ** 2)), 0);
  const z = (x: number, y: number): number => { const q = Math.abs(x), r = Math.min(1, (x / MW) ** 2 * 0.86 + (y / MH) ** 2 * 0.62); return 0.082 * Math.sqrt(1 - r) + 0.017 * G2(q - 0.045, y - browY(x), 0.036, 0.012) - 0.015 * G2(q - 0.044, y - 0.026, 0.026, 0.015) + F.nose * (0.026 * G2(x, y - 0.012, 0.0125, 0.034) + 0.034 * G2(x, y + 0.021, 0.0165, 0.017) + 0.017 * G2(q - 0.021, y + 0.026, 0.0105, 0.0105)) + F.cheek * 0.019 * G2(q - 0.06, y + 0.031 - 0.004 * Math.sign(F.smile), 0.026, 0.024)
    + 0.0085 * Math.exp(-(((y - mouthY(x)) / 0.026) ** 2)) * ramp(0.075, 0.04, q) + 0.014 * G2(x, y + 0.127, 0.03, 0.016) - 0.0042 * F.crease * line(x, y) * ramp(0.09, 0.05, q) - 0.007 * F.crease * Math.exp(-(((q - 0.05 - 0.35 * (-0.03 - y)) / 0.005) ** 2)) * ramp(-0.018, -0.03, y) * ramp(-0.1, -0.075, y); };
  const hole = (x: number, y: number) => { const q = Math.abs(x), e = 1 - ((q - 0.044) / 0.027) ** 2 - ((y - eyeY(x)) / 0.0088) ** 2, h = 0.0145 * F.gape * Math.max(0.001, 1 - (x / 0.056) ** 2), m = 1 - (x / 0.056) ** 2 - ((y - mouthY(x)) / h) ** 2; return -Math.max(e, m); };
  return { z, hole, at: (a, b) => { const x = a * wide(b), y = b * MH; return [x, y, z(x, y) - 0.03 * Math.abs(a) ** 6]; }, tone: (x, y) => 0.92 - 0.5 * Math.min(1, line(x, y)) * ramp(0.09, 0.05, Math.abs(x)) * Math.min(1, F.crease) - 0.45 * ramp(-0.35, 0, hole(x, y)) - 0.25 * G2(Math.abs(x) - 0.03, y + 0.03, 0.008, 0.012) + 0.12 * n2(x * 90 + 9, y * 30 + 9, 3) };
}
const maskGeo = [0, 1, 2].map((i) => once(() => {
  const F = FACES[i], R = reliefOf(F), L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], on = (x: number, y: number, up = 0): P3 => [x, y, R.z(x, y) + up];
  const outline = (k: number): P3[] => Array.from({ length: 49 }, (_, j) => { const w = j / 48 * TAU, b = Math.cos(w) * 0.985, a = Math.sign(Math.sin(w)), p = R.at(a, b); return [p[0] * k, p[1] * k, p[2] + 0.002] as P3; });
  let side = 0; const body = { add: (g: THREE.BufferGeometry) => { L.push([side++ ? 0x17100d : F.wood, g]); } } as unknown as Forge, spot2 = (u: number, v: number) => R.at(u * 2 - 1, Math.cos(v * PI));
  drape(body, new THREE.Material(), { u: 40, v: 50, lining: 0.008, at: (u, v) => R.at(u * 2 - 1, Math.cos(v * PI * 0.998 + 0.003)), keep: (u, v) => { const p = spot2(u, v); return R.hole(p[0], p[1]); }, tone: (u, v) => { const p = spot2(u, v); return R.tone(p[0], p[1]); }, weigh: () => [] });
  // 두꺼운 테두리와 금빛 실로 꿰맨 자국
  L.push([F.wood, sweep(outline(1.0), [[0.0055, 0.0075]], { seg: 72, up: [0, 0, 1] })]); for (let j = 0; j < 44; j++) { const w = (j + 0.5) / 44 * TAU, b = Math.cos(w) * 0.93, p = R.at(Math.sign(Math.sin(w)) * 0.93, b); L.push([F.dash, ball(0.0042, 0.0021, 0.0018, 6), M([p[0], p[1], p[2] + 0.0035], [0, 0, Math.atan2(-Math.sin(w) * MH, Math.cos(w) * MW)])]); }
  // 눈썹과 그 위의 쇳조각
  const browY = (x: number) => 0.0665 + F.slant * 0.42 * (Math.abs(x) - 0.04) - 9 * (Math.abs(x) - 0.052) ** 2;
  for (const s of [1, -1]) { L.push([F.brow, sweep([0.012, 0.03, 0.052, 0.074, 0.09].map((x) => on(s * x, browY(x), 0.001)), [[0.004, 0.003], [0.0095, 0.0055], [0.0105, 0.006], [0.008, 0.0045], [0.002, 0.002]], { seg: 18, up: [0, 0, 1] })]); for (let j = 0; j < 9; j++) { const x = 0.018 + j * 0.0082 + 0.003 * rnd(j), y = browY(x) + 0.006 * (rnd(j + 20) - 0.5); L.push([F.chip, ball(0.0026, 0.0017, 0.0012, 5), M(on(s * x, y, 0.0055), [0, 0, rnd(j) * 3])]); } }
  // 입술과 이, 볼의 연지
  const my = (x: number) => -0.083 + F.smile * x * x, hy = (x: number) => 0.0145 * F.gape * Math.sqrt(Math.max(0, 1 - (x / 0.056) ** 2)); for (const s of [1, -1]) L.push([F.lip, sweep(Array.from({ length: 13 }, (_, j) => { const x = (j / 6 - 1) * 0.0585; return on(x, my(x) + s * (hy(x) + 0.0045), 0.0005); }), [[0.003, 0.003], [0.0062, 0.005], [0.0066, 0.0054], [0.0062, 0.005], [0.003, 0.003]], { seg: 26, up: [0, 0, 1] })]);
  if (i === 1) for (let j = -3; j <= 3; j++) { const x = j * 0.0125; for (const s of [1, -1]) L.push([0xd9cba8, ball(0.0056, 0.0062, 0.004, 7), M([x, my(x) + s * hy(x) * 0.62, R.z(x, my(x)) - 0.009])]); }
  if (i === 2) { for (const s of [1, -1]) L.push([0xa32c20, ball(0.0115, 0.0115, 0.0016, 14), M(on(s * 0.064, -0.026, 0.0008), [0.1, s * 0.55, 0])]); L.push([0xa32c20, ball(0.0095, 0.0095, 0.0015, 14), M(on(0, 0.083, 0.0012), [-0.25, 0, 0])]); }
  return dye(L.map(([c, g, m]) => { if (!g.attributes.normal) g.computeVertexNormals(); return [c, g, m]; }));
}));
export const maskShape = (i: number): THREE.BufferGeometry => maskGeo[((i % 3) + 3) % 3]();
export const MASK_LOOK = { color: 0xffffff, kind: 'steel' as const, metal: 0, rough: 0.4, freq: 70, bump: 0.8, coat: 0.55 };

/* ───────────── 옷본 ───────────── */
/** 표의 줄 사이를 매끈하게 */
const cut = (T: number[][], x: number): number[] => track(T, Math.min(T[T.length - 1][0], Math.max(T[0][0], x)));
/** 둘레를 한 바퀴 돌아도 이어지는 얼룩 (0~1) */
const round = (a: number, y: number, s: number): number => 0.5 * (n2(Math.cos(a) * 1.5 + 7, y, s) + n2(Math.sin(a) * 1.5 + 3, y + 5, s + 2));
/** 옷의 구김: 등은 날이 서고 골은 넓게 가라앉는다. 등이 둥글면 근육처럼 보인다 (0 골 ~ 1 등) */
const crease = (x: number): number => (0.5 + 0.5 * Math.sin(x)) ** 2.4;
/** 네 쪽 반지름으로 그린 둥근 단면에서 그 쪽의 반지름 */
const oval = (c: number, s: number, cp: number, cn: number, sp: number, sn: number): number => 1 / Math.sqrt((c / (c > 0 ? cp : cn)) ** 2 + (s / (s > 0 ? sp : sn)) ** 2);
/** 소매: 어깨에서의 길이 · 위 · 아래 · 앞뒤 반지름. 팔의 굵기와 상관없이 제 품으로 선다. 겨드랑이가 깊고 배래가 손목 쪽으로 처진다 */
const SLEEVE = [[0, 0.056, 0.15, 0.106], [0.1, 0.066, 0.142, 0.104], [0.22, 0.07, 0.15, 0.108], [0.344, 0.073, 0.17, 0.114], [0.46, 0.078, 0.19, 0.122], [0.56, 0.08, 0.186, 0.122], [0.6, 0.078, 0.168, 0.116]];
/** 팔을 따라 비스듬히 흐르는 긴 주름과, 팔오금에 몰린 짧은 주름 */
const sleeveFold = (l: number, a: number): number => { const n = round(a, l * 5, 6), el = bell(0.344, 0.06, l) * (0.5 - 0.5 * Math.sin(a - 0.5)); return 0.026 * (crease(a * 7 + l * 13 + 6 * n) - 0.3) * ramp(0.01, 0.14, l) * (1 - 0.5 * el) + 0.02 * el * (crease(l * 95 + 2 * Math.sin(a * 2) + 4 * n) - 0.3) + 0.004 * (round(a * 2, l * 22, 9) - 0.5); };
/** 바지: 엉덩이에서의 길이 · 앞 · 뒤 · 바깥 · 안 반지름. 무릎 아래가 부풀고 발목에서 대님에 묶인다 */
const TROUSER = [[-0.07, 0.118, 0.134, 0.116, 0.087], [0.05, 0.136, 0.152, 0.138, 0.087], [0.2, 0.146, 0.156, 0.152, 0.086], [0.36, 0.15, 0.152, 0.158, 0.09], [0.5, 0.158, 0.168, 0.166, 0.1], [0.6, 0.156, 0.174, 0.164, 0.104], [0.67, 0.13, 0.15, 0.134, 0.094], [0.72, 0.066, 0.094, 0.066, 0.058], [0.735, 0.05, 0.078, 0.05, 0.047], [0.752, 0.05, 0.075, 0.05, 0.047], [0.79, 0.066, 0.086, 0.063, 0.058]];
/** 허리에서 발목까지 길게 떨어지는 주름, 오금의 짧은 주름, 대님 위로 모이는 잔주름 */
const trouFold = (l: number, a: number): number => { const n = round(a, l * 4, 8), tie = ramp(0.6, 0.71, l), kn = bell(0.4, 0.07, l) * (0.5 - 0.5 * Math.cos(a)); return 0.03 * (crease(a * 7 + l * 6 + 6 * n) - 0.3) * (1 - tie) * ramp(-0.06, 0.12, l) * (1 - 0.5 * kn) + 0.02 * kn * (crease(l * 90 + 2 * Math.sin(a * 2) + 4 * n) - 0.3) + 0.012 * (crease(a * 13 + 2 * n) - 0.3) * tie * ramp(0.752, 0.72, l) + 0.004 * (round(a * 2, l * 18, 9) - 0.5); };
/** 가슴에서 엇갈리는 두 띠의 길 */
const CX = 0.44, cross = (s: number): Array<[number, number]> => [[-s * 3.35, 0.52], [-s * 2.78, 0.4], [-s * 2.3, 0.24], [-s * 1.7, 0.13], [-s * 1.12, 0.16], [-s * 0.62, 0.29], [0, CX], [s * 0.6, 0.6], [s * 1.2, 0.76], [s * 1.7, 0.8], [s * 2.3, 0.7], [s * 2.8, 0.54], [s * 3.3, 0.42]];
/** 띠에 눌린 정도 0~1: 띠 밑의 천은 가라앉고 그 둘레가 부푼다 */
const pressed = (a: number, v: number): number => { let d = 9; const x = Math.atan2(Math.sin(a), Math.cos(a)); for (const s of [1, -1]) { const P = cross(s); for (let i = 0; i < P.length - 1; i++) for (const w of [0, TAU, -TAU]) { const ax = (P[i][0] + w - x) * 0.21, ay = (P[i][1] - v) * 0.57, bx = (P[i + 1][0] + w - x) * 0.21, by = (P[i + 1][1] - v) * 0.57, ux = bx - ax, uy = by - ay, k = Math.min(1, Math.max(0, -(ax * ux + ay * uy) / (ux * ux + uy * uy))); d = Math.min(d, Math.hypot(ax + ux * k, ay + uy * k)); } } return ramp(0.075, 0.04, d); };
/* ───────────── 몸 ───────────── */
export function muyoung(f: Forge, m: Mats): void {
  const linen = m({ color: IVORY, kind: 'cloth', rough: 0.94, freq: 190, bump: 1.9 }), under = m({ color: 0x7f7b70, kind: 'cloth', rough: 0.96, freq: 240, bump: 1.4 }), trou = m({ color: 0xc8c3b4, kind: 'cloth', rough: 0.95, freq: 200, bump: 1.9 }), red = m({ color: RED, kind: 'cloth', rough: 0.8, freq: 260, bump: 1.4 }), blue = m({ color: BLUE, kind: 'cloth', rough: 0.8, freq: 260, bump: 1.4 }), white = m({ color: LINEN, kind: 'cloth', rough: 0.9, freq: 220, bump: 1.3 });
  const fur = m({ color: 0x0d0b0c, kind: 'cloth', rough: 1, freq: 120, bump: 0.4 }), void0 = m({ color: 0x020203, kind: 'stone', rough: 1, freq: 20, bump: 0 }), bronze = m({ color: 0x8a6a34, kind: 'steel', metal: 0.9, rough: 0.42, freq: 60, bump: 1.2, chip: { color: 0x2f2412, amt: 0.2, freq: 40 } }), black = m({ color: 0x17151a, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.4 }), cord = m({ color: 0x2a2224, kind: 'cloth', rough: 0.9, freq: 300, bump: 1 });
  f.suit(under, under, 0.001, (b) => /spine|clav/.test(b)); f.suit(black, black, 0.002, (b) => /neck|foot|ball/.test(b)); f.suit(black, black, 0.001, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b));
  const K = new Kit(f), g = f.fig, H = g.at('Head'), n = g.at('neck_01'), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;

  /* ── 머리: 얼굴이 있어야 할 자리는 비어 있다. 검은 두건 둘레에 털이 뻗친다 ── */
  f.part(ball(0.082, 0.112, 0.07, 20), void0, 'Head', [0, H.y + 0.098, H.z + 0.016]);
  const cowl = (u: number, v: number): P3 => { const c = u * 2 - 1, a = PI + c * mix(PI, 2.08, ramp(0, 0.3, v)), y = H.y + mix(0.236, -0.075, v), r = Math.sin(Math.min(1, v * 1.12 + 0.05) * PI * 0.62) ** 0.7, nr = ramp(0.7, 1, v); return [Math.sin(a) * mix(0.113, 0.085, nr) * r, y, H.z + 0.006 - 0.016 * nr + Math.cos(a) * mix(0.124, 0.098, nr) * r]; };
  drape(f, black, { u: 34, v: 22, lining: 0.006, at: cowl, keep: () => 1, tone: () => 0.9, weigh: (p) => { const k = ramp(H.y + 0.02, n.y + 0.03, p[1]); return [['Head', 1 - k], ['neck_01', k]]; } }, void0);
  f.part(tuft(430, (i, r) => { const a = PI + (r() * 2 - 1) * 2.12, e = mix(-0.75, 1.25, r()), C = Math.cos(e), d: P3 = [Math.sin(a) * C, Math.sin(e) * 0.95 + 0.12, Math.cos(a) * C]; void i; return { p: [d[0] * 0.105, H.y + 0.112 + Math.sin(e) * 0.128, H.z + 0.006 + d[2] * 0.114], d: [d[0] * 0.62 + (r() - 0.5) * 0.45, d[1] * 0.45 - 0.18, d[2] * 0.9 - 0.6], len: 0.05 + 0.055 * r(), r: 0.0066 }; }, 3), fur, 'Head');
  // 탈 뒤로 늘어뜨린 검은 갈기
  f.part(tuft(80, (_i, r) => { const a = PI + (r() * 2 - 1) * 1.1, y = r(); return { p: [Math.sin(a) * 0.104, H.y + mix(-0.02, 0.1, y), H.z - 0.0 + Math.cos(a) * 0.112], d: [Math.sin(a) * 0.35 + (r() - 0.5) * 0.25, -1, Math.cos(a) * 0.55], len: 0.12 + 0.07 * r(), r: 0.0095 }; }, 9), fur, 'Head');
  // 목에 감은 검은 천
  drape(f, black, { u: 40, v: 10, loop: true, at: (u, v) => { const a = u * TAU + PI, b = -v * TAU, r = 0.077 + Math.cos(b) * 0.02 + 0.004 * Math.sin(b * 3 + a * 2); return [Math.sin(a) * r, n.y + 0.04 + Math.sin(b) * 0.036 - 0.016 * Math.max(0, Math.cos(a)), n.z + 0.006 + Math.cos(a) * r]; }, keep: () => 1, weigh: () => [['neck_01', 0.7], ['spine_03', 0.3]] });

  /* ── 저고리의 몸판: 가슴에서 허리까지 품이 넉넉하고, 허리띠 위에서 천이 부풀어 접힌다 ── */
  const coat = (a: number, v: number): number => { const k = pressed(a, v), n = round(a, v * 4, 3), low = ramp(0.4, 0.68, v); return -0.004 * k * ramp(0.08, 0.2, v) + (1 - 0.8 * k) * ramp(0.1, 0.32, v) * ramp(0.785, 0.73, v) * ((0.017 + 0.009 * low) * (crease(a * 10 + 3.4 * v * Math.sin(a) + 7 * n) - 0.3) + 0.004 * (round(a * 2, v * 14, 9) - 0.5)) + 0.004 * ramp(0.86, 0.95, v) * Math.sin(a * 13); };
  const T = trunk(f, [[0, 1.505, 0.092, 0.088, 0.1, -0.022], [0.09, 1.5, 0.15, 0.124, 0.16, -0.026], [0.2, 1.462, 0.206, 0.168, 0.198, -0.03], [0.36, 1.37, 0.232, 0.206, 0.222, -0.026], [0.55, 1.245, 0.243, 0.222, 0.226, -0.018], [0.68, 1.145, 0.256, 0.236, 0.232, -0.01], [0.735, 1.1, 0.226, 0.204, 0.2, -0.008], [0.765, 1.086, 0.185, 0.163, 0.16, -0.006], [0.88, 1.02, 0.184, 0.16, 0.162, -0.006], [1, 0.93, 0.202, 0.172, 0.18, -0.006]], coat), open = (a: number, v: number) => { const x = Math.atan2(Math.sin(a), Math.cos(a)); return Math.max(Math.abs(x) - 1.02 * (1 - v / 0.27), v - 0.27) * 2; };
  drape(f, linen, { u: 96, v: 34, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: (u, v) => open(u * TAU + PI, v), tone: (u, v) => shade(coat(u * TAU + PI, v), 0.01) - 0.22 * bell(0.745, 0.025, v) + 0.12 * n2(u * 22, v * 16, 4) }, under);
  // 깃: 흰 동정과 넓은 겉깃. 오른쪽(보는 이의 왼쪽)이 위로 덮는다
  for (const [s, lift] of [[1, 0.013], [-1, 0.019]] as const) { const P: Array<[number, number]> = [[s * 2.5, 0.015], [s * 1.7, 0.012], [s * 1.12, 0.03], [s * 0.72, 0.105], [s * 0.36, 0.2], [s * 0.02, 0.29], [-s * 0.3, 0.38], [-s * 0.62, 0.5]]; band(f, T, linen, P, -0.062, lift + 0.004, 60); band(f, T, white, P.slice(0, 6).map(([a, v]) => [a * 0.97, v - 0.012] as [number, number]), -0.026, lift + 0.011, 50); }
  /* ── 가슴에서 엇갈리는 붉은 띠와 푸른 띠, 가운데의 청동 단추 ── */
  const X = CX;
  band(f, T, blue, cross(-1), -0.088, 0.028, 90); band(f, T, red, cross(1), -0.088, 0.037, 90); for (const [q, l] of [[-1, 0.0305], [1, 0.0395]] as const) for (const o of [0.03, -0.03]) band(f, T, cord, cross(q).map(([a, v]) => [a + o * 0.55, v + (q > 0 ? -o : o) * 0.85 * (a * q > -0.8 && a * q < 0.8 ? 1 : 0.55)] as [number, number]), -0.005, l, 80);
  { const c = T.at(0, X, 0.046), B = M(c, [-0.1, 0, 0]), P = (q: THREE.BufferGeometry, mat: THREE.Material, z = 0) => f.part(q, mat, 'spine_02', B.clone().multiply(M([0, 0, z]))); P(turn([[0, 0], [0.036, 0], [0.038, 0.006], [0.034, 0.012], [0.028, 0.0125], [0.026, 0.009], [0, 0.0095]], 30, 0.5).rotateX(PI / 2), bronze); P(ring(0.016, 0.0022, 26), bronze, 0.011); P(ball(0.0085, 0.0085, 0.006, 12), bronze, 0.011); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; f.part(ball(0.0024, 0.0024, 0.002, 6), bronze, 'spine_02', B.clone().multiply(M([Math.cos(a) * 0.031, Math.sin(a) * 0.031, 0.013]))); } }
  // 왼쪽 깃에 단 손바닥만 한 흰 탈
  { const p = T.at(0.98, 0.2, 0.04), q = maskShape(2).clone(); q.deleteAttribute('bindPos'); f.part(q, m({ color: 0xffffff, kind: 'steel', metal: 0, rough: 0.5, freq: 90, bump: 0.5, coat: 0.3 }), 'spine_03', M(p, [-0.28, 0.6, -0.2], 0.4)); }
  // 허리띠와 매듭
  for (const [c, l, w, up] of [[blue, 0.8, 0.075, 0.014], [red, 0.845, 0.06, 0.022]] as const) band(f, T, c, Array.from({ length: 13 }, (_, i): [number, number] => [PI + 0.14 - i / 12 * (TAU + 0.28), l + 0.01 * Math.sin(i / 12 * TAU * 2)]), -w, up, 80);
  { const p = T.at(0.62, 0.84, 0.04); f.part(ball(0.03, 0.024, 0.02, 14), red, 'pelvis', p); for (const s of [1, -1]) f.part(sweep([[p[0], p[1], p[2]], [p[0] + s * 0.05, p[1] + 0.03, p[2] + 0.012], [p[0] + s * 0.085, p[1] - 0.002, p[2] - 0.002], [p[0] + s * 0.045, p[1] - 0.026, p[2] + 0.006], [p[0], p[1], p[2]]], [[0.012, 0.006], [0.021, 0.004], [0.023, 0.004], [0.018, 0.004], [0.012, 0.006]], { seg: 20, up: [0, 0, 1] }), red, 'pelvis'); }

  /* ── 팔다리 ── */
  const mk = f.mark();
  // 소매와 바지는 팔다리의 굵기를 따르지 않는다: 축만 빌리고 반지름은 옷본이 정한다
  const bare = (A: Axis): Axis => ({ ...A, rad: () => 0 }), arm = bare(K.arm), fore = bare(K.fore), leg = bare(K.thigh), shin = bare(K.shin), slv = (l: number, a: number) => { const [up, dn, sd] = cut(SLEEVE, l); return oval(Math.cos(a), Math.sin(a), sd, sd, dn, up); }, trs = (l: number, a: number) => { const [fr, bk, o, i] = cut(TROUSER, l); return oval(Math.cos(a), Math.sin(a), fr, bk, i, o); }, END = AL + FL - 0.02;
  cover(f, linen, arm, fore, ['upperarm_l', 'lowerarm_l'], { l0: 0, l1: END, u: 54, v: 46, top: 'clavicle_l', ease: (l, a) => slv(l, a) + sleeveFold(l, a), tone: (u, v) => shade(sleeveFold(mix(0, END, v), u * TAU), 0.012) + 0.12 * n2(u * 14, v * 20, 5) });
  cover(f, under, arm, fore, ['upperarm_l', 'lowerarm_l'], { l0: END - 0.13, l1: END, u: 30, v: 4, ease: (l, a) => slv(l, a) - 0.014, lining: 0.002, tone: () => 0.5 });
  // 소매 끝의 붉고 푸른 끝동
  for (const [c, a, b] of [[red, END - 0.062, END - 0.026], [blue, END - 0.028, END + 0.004]] as const) cover(f, c, arm, fore, ['upperarm_l', 'lowerarm_l'], { l0: a, l1: b, u: 54, v: 3, ease: (l, q) => slv(l, q) + sleeveFold(l, q) + 0.0045, tone: () => 0.92, lining: 0.012 }, under);
  // 손을 감싸는 한삼의 뿌리: 주먹 끝까지 덮고 그 뒤는 늘어진 천(danceGear)이 잇는다
  { const h = g.at('hand_l'); drape(f, white, { u: 22, v: 12, loop: true, lining: 0.004, at: (u, v) => { const a = u * TAU, r = mix(0.052, 0.058, v) + 0.003 * Math.sin(a * 4 + v * 9); return [h.x + mix(-0.07, 0.125, v), h.y - 0.008 * v + Math.cos(a) * r, h.z + 0.003 + Math.sin(a) * r * 1.16]; }, keep: () => 1, tone: (u, v) => 0.82 + 0.2 * n2(u * 12, v * 8, 2), weigh: (_p, _u, v) => [['lowerarm_l', 1 - ramp(0.2, 0.55, v)], ['hand_l', ramp(0.2, 0.55, v)]] }); }
  cover(f, trou, leg, shin, ['thigh_l', 'calf_l'], { l0: -0.07, l1: 0.79, u: 54, v: 52, top: 'pelvis', ease: (l, a) => trs(l, a) + trouFold(l, a), tone: (u, v) => shade(trouFold(mix(-0.07, 0.79, v), u * TAU), 0.013) + 0.12 * n2(u * 14, v * 22, 7) });
  // 대님: 발목을 묶은 푸른 끈과 안쪽의 매듭. 그 아래는 흰 버선목
  cover(f, blue, leg, shin, ['thigh_l', 'calf_l'], { l0: 0.728, l1: 0.758, u: 30, v: 4, ease: (l, a) => trs(l, a) + 0.007, tone: () => 0.9 });
  { const c = spot(shin, 0.5, 0.743 - TL, trs(0.743, 0.5) + 0.012).toArray() as P3; f.part(ball(0.013, 0.011, 0.01, 10), blue, 'calf_l', c); for (const s of [1, -1]) f.part(sweep([c, [c[0] + s * 0.028, c[1] + 0.012, c[2] + 0.004], [c[0] + s * 0.044, c[1] - 0.004, c[2] - 0.004], [c[0] + s * 0.022, c[1] - 0.012, c[2] + 0.003], c], [[0.006, 0.004], [0.011, 0.003], [0.012, 0.003], [0.009, 0.003], [0.006, 0.004]], { seg: 14, up: [0, 0, 1] }), blue, 'calf_l'); for (const s of [1, -1]) f.part(sweep([c, [c[0] + s * 0.01, c[1] - 0.03, c[2] + 0.008], [c[0] + s * 0.016, c[1] - 0.06, c[2] + 0.006]], [[0.005, 0.003], [0.008, 0.002], [0.007, 0.002]], { seg: 8, up: [0, 0, 1] }), blue, 'calf_l'); }
  drape(f, white, { u: 26, v: 8, loop: true, at: (u, v) => { const a = u * TAU, l = mix(SL * 0.76, SL - 0.02, v); return spot(K.shin, a, l, 0.011 + 0.003 * Math.sin(l * 150 + a)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.8 + 0.2 * n2(u * 9, v * 12, 3), weigh: () => [['calf_l', 1]] });
  K.boot({ mat: black, second: black, sole: cord, k: 0.98, shaft: 0.03 }); f.mirror(mk);
  // 바지의 허리와 밑: 두 가랑이를 잇는 통. 아래로 갈수록 두 다리를 따라간다
  const seat = [[0, 1.0, 0.176, 0.15, 0.152], [0.25, 0.94, 0.198, 0.158, 0.174], [0.5, 0.88, 0.208, 0.158, 0.178], [0.72, 0.825, 0.172, 0.14, 0.158], [0.9, 0.785, 0.105, 0.108, 0.12], [1, 0.77, 0.02, 0.03, 0.03]];
  drape(f, trou, { u: 48, v: 16, loop: true, at: (u, v) => { const a = u * TAU + PI, [y, rx, rf, rb] = cut(seat, v), C = Math.cos(a), w = 0.008 * (crease(a * 8 + v * 5) - 0.6) * ramp(1, 0.8, v); return [Math.sin(a) * (rx + w), y, -0.004 + C * ((C > 0 ? rf : rb) + w)]; }, keep: () => 1, tone: (u, v) => 0.6 + 0.28 * crease((u * TAU + PI) * 8 + v * 5), weigh: (p, _u, v) => { const k = 0.6 * ramp(0.35, 0.95, v), l = ramp(-0.07, 0.07, p[0]); return [['pelvis', 1 - k], ['thigh_l', k * l], ['thigh_r', k * (1 - l)]]; } });
}

/* ───────────── 한삼과 탈이 붙은 틀 ───────────── */
/** 동작에 딸린 손과 탈. free: 발이 땅을 놓는 정도 */
interface Mime { hand?: (t: number, A: Arms) => void; free?: (t: number) => number; /** 탈을 다루는 동작: 얼굴의 탈을 떼는 초 · 새 탈을 쓰는 초 · 옛 탈을 놓는 초 */ swap?: [number, number, number]; /** 탈을 벗어 던지는 초와 다시 쓰는 초 */ cast?: [number, number]; still?: boolean }
const MIMES = new WeakMap<Act, Mime>(), mime = (a: Act, s: Mime): Act => { MIMES.set(a, s); return a; };
/** 한삼: 손목에서 두 팔보다 길게 늘어진다 */
const hansam = (fig: Suit['fig'], s: number): ClothSpec => { const h = fig.at(s > 0 ? 'hand_l' : 'hand_r'); return { bone: s > 0 ? 'hand_l' : 'hand_r', look: 0, len: 0.92, rows: 11, flare: 2.3, stiff: 0.035, wind: 0.5, pleat: [4, 0.011], drop: [s, -0.12, 0.05], hem: (u) => 0.95 + 0.05 * Math.sin(u * 40), top: Array.from({ length: 11 }, (_, i): P3 => { const a = -s * i / 10 * TAU; return [h.x + s * 0.112, h.y - 0.014 + Math.cos(a) * 0.056, h.z + 0.004 + Math.sin(a) * 0.066]; }) }; };
const danceGear = (doll: Doll, fig: Suit['fig']) => {
  const root = doll.root as THREE.Group, arms = new Arms(doll, fig), feet = new Feet(doll, fig), pace = new Pace(), group = root.parent ?? root, B = doll.bones, id = (n: string) => fig.id(n);
  const silk = paint({ color: 0xf0eadb, kind: 'cloth', rough: 0.9, freq: 260, bump: 1 }, doll.live), wood = paint(MASK_LOOK, doll.live), sleeves = [new Cloth(hansam(fig, -1), silk), new Cloth(hansam(fig, 1), silk)], masks = [0, 1, 2].map((i) => { const o = new THREE.Mesh(maskShape(i), wood); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; });
  for (const c of sleeves) group.add(c.mesh); (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { silk.dispose(); wood.dispose(); for (const c of sleeves) c.dispose(); });
  const H = fig.at('Head'), pel = fig.at('pelvis'), R = fig.at('hand_r'), Lh = fig.at('hand_l'), set = (p: P3, r: P3, k: number) => M(p, r, k);
  // 탈이 있을 수 있는 자리들 (처음 자세): 얼굴 · 왼손 · 오른손 · 왼 허리 · 오른 허리. 손에서는 탈의 턱을 쥔다
  const FACE_AT = set([0, H.y + 0.098, H.z + 0.083], [0.03, 0, 0], 1), SEAT: Record<string, [string, THREE.Matrix4]> = { face: ['Head', FACE_AT], left: ['hand_l', set([Lh.x + 0.13, Lh.y - 0.09, Lh.z + 0.05], [PI / 2, 0, -PI / 2], 0.95)], right: ['hand_r', set([R.x - 0.13, R.y - 0.09, R.z + 0.05], [PI / 2, 0, PI / 2], 0.95)], hipL: ['pelvis', set([pel.x + 0.232, pel.y + 0.005, pel.z - 0.045], [-0.12, 1.75, 0], 0.62)], hipR: ['pelvis', set([pel.x - 0.232, pel.y + 0.005, pel.z - 0.045], [-0.12, -1.75, 0], 0.62)] };
  const at = (n: string, out: THREE.Matrix4) => { const [b, m] = SEAT[n], i = id(b); return out.copy(inv).multiply(B[i].matrixWorld).multiply(fig.inv[i]).multiply(m); }, inv = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), p1 = V(), p2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s1 = V(), s2 = V(), was = V(), wind = V(), mw = new THREE.Matrix4();
  const place = (i: number, a: string, b: string, k: number) => { const o = masks[i]; o.visible = true; at(a, m1); if (k > 0) { at(b, m2); m1.decompose(p1, q1, s1); m2.decompose(p2, q2, s2); o.matrix.compose(p1.lerp(p2, k), q1.slerp(q2, k), s1.lerp(s2, k)); } else o.matrix.copy(m1); o.matrixWorldNeedsUpdate = true; };
  let T = 0, cur = Number(root.userData.mask ?? 0), old = cur, key: Act | null = null, last = 0, first = true, fell: THREE.Matrix4 | null = null; const caps = [['pelvis', 'spine_03', 0.16], ['spine_03', 'neck_01', 0.15], ['thigh_l', 'calf_l', 0.09], ['thigh_r', 'calf_r', 0.09], ['calf_l', 'foot_l', 0.075], ['calf_r', 'foot_r', 0.075], ['neck_01', 'Head', 0.13]] as const;
  return (act: Act | null, t: number, dead: number, dt: number): void => {
    T += dt; const v = pace.step(root, dt), go = ramp(0.2, 1.1, v), F = dead >= 0 ? undefined : act ? MIMES.get(act) : undefined, k = root.scale.x, sw = act?.sway?.(t); feet.ground = root.position.y - (sw?.up ?? 0) * k; feet.step(dt, act && dead < 0 ? (1 - go) * (1 - Math.min(1, F?.free?.(t) ?? 0)) : 0);
    // 지금 탈: 규칙이 알려 준 값을 따른다. 바꾸는 동작이 시작될 때 앞의 탈을 기억해 둔다
    const told = root.userData.mask as number | undefined, begin = act !== key || t < last - 0.2; if (begin) { key = act; if (F?.swap) { old = cur; if (told === undefined) cur = (cur + 1) % 3; } } last = t; if (told !== undefined && told !== cur) { if (!(F?.swap && t < F.swap[1])) old = told; else old = cur; cur = told; }
    arms.begin(); if (dead < 0) { rest(arms, T, go); F?.hand?.(t, arms); } else limp(arms, dead); arms.step(dt, 60);
    // 탈 셋을 제자리에
    inv.copy(root.matrixWorld).invert(); const nxt = (cur + 1) % 3, far = (cur + 2) % 3;
    if (F?.swap && old !== cur) { const [off, on, put] = F.swap, third = 3 - cur - old; place(cur, t < 0.07 ? 'hipL' : 'left', t < 0.07 ? 'left' : 'face', t < 0.07 ? ramp(0.02, 0.07, t) : ramp(off, on, t)); place(old, t < put ? 'face' : 'right', t < put ? 'right' : 'hipR', t < put ? ramp(off - 0.03, off + 0.05, t) : ramp(put, put + 0.12, t)); place(third, 'hipR', 'hipL', ramp(put, put + 0.16, t)); }
    else { if (F?.cast) { const [out, back] = F.cast; masks[cur].visible = t < out || t > back - 0.2; if (t < out) place(cur, 'face', 'right', ramp(out - 0.17, out - 0.1, t)); else if (t > back - 0.2) place(cur, 'left', 'face', ramp(back - 0.1, back, t)); } else if (dead < 0) { place(cur, 'face', 'face', 0); fell = null; } place(nxt, 'hipL', 'hipL', 0); place(far, 'hipR', 'hipR', 0); }
    // 쓰러지면 얼굴의 탈이 벗겨져 땅에 떨어진다. 그 안은 비어 있다
    if (dead >= 0) { const o = masks[cur]; if (dead < 1.25) { place(cur, 'face', 'face', 0); fell = o.matrix.clone(); } else if (fell) { const u = dead - 1.25, e = Math.min(1, u / 0.42); fell.decompose(p1, q1, s1); q2.setFromEuler(new THREE.Euler(-PI / 2 + 0.16, 0, 0.5)); o.matrix.compose(p2.set(p1.x + 0.26 * e, Math.max(0.035, p1.y * (1 - e * e)) + 0.05 * bell(0.55, 0.09, u), p1.z + 0.1 * e), q1.slerp(q2, ramp(0, 1, e)), s1); o.matrixWorldNeedsUpdate = true; } }
    // 한삼은 손을 다 옮긴 뒤에 흔든다. 땅보다 아래로는 내려가지 않는다
    if (dt > 0) { const w = root.position, dx = first ? 0 : (w.x - was.x) / dt, dz = first ? 0 : (w.z - was.z) / dt; was.copy(w); first = false; wind.set(-dx * 0.35, 0, -dz * 0.35).clampLength(0, 5 * k); root.updateMatrixWorld(true); const L: Capsule[] = caps.map(([a, b, r]) => ({ a: V().setFromMatrixPosition(B[id(a)].matrixWorld), b: V().setFromMatrixPosition(B[id(b)].matrixWorld), r: r * k })), gy = feet.ground; L.push({ a: V([w.x, gy - 200 * k, w.z]), b: V([w.x, gy - 200 * k, w.z]), r: 200.015 * k }); sleeves.forEach((c, i) => { const b = id(i ? 'hand_l' : 'hand_r'); c.step(mw.copy(B[b].matrixWorld).multiply(fig.inv[b]), k, dt, T + i * 1.7, L, wind); }); }
  };
};
/* ───────────── 몸가짐 ───────────── */
/** 덩실: 한 장단에 한 번 어깨가 솟았다 내려앉는다 */
const lilt = (x: number) => Math.max(0, Math.sin(x)) ** 1.6;
/** 서 있을 때는 오른팔을 비스듬히 들어 소매를 늘이고 왼손은 허리 뒤에 얹는다. 걸을 때는 디디는 발의 반대 소매를 번갈아 어깨에 멘다 */
function rest(A: Arms, T: number, go: number): void {
  const b = lilt(T * 2.1), c = lilt(T * 2.1 - 0.5), s = Math.sin(T * 6.6);
  A.put(0, [-0.5, 1.2 + 0.05 * b, 0.2 + 0.02 * c], [-0.75, 0.35 - 0.5 * c, 0.3], [0.1, -0.85, 0.4], 1 - go); A.put(1, [0.3, 1.0 + 0.02 * b, 0.1], [0.35, -0.8, 0.25], [-0.75, -0.2, -0.3], 1 - go);
  if (go > 0) for (const i of [0, 1] as const) { const q = i ? s : -s, u = ramp(-0.5, 0.75, q), x = i ? 1 : -1; A.put(i, [x * mix(0.46, 0.34, u), mix(1.08, 1.62, u), mix(0.12, 0.14, u)], [x * mix(0.7, 0.15, u), mix(-0.3, 0.75, u), mix(0.35, -0.55, u)], [x * mix(-0.3, 0.2, u), mix(-0.8, 0.2, u), mix(0.2, 0.9, u)], go); }
}
function limp(A: Arms, t: number): void { const k = hump(0.08, 0.3, 0.7, 1.15, t); A.put(0, [-0.42, 1.5, 0.25], [-0.5, 0.7, 0.3], [0, -0.5, 0.8], k); A.put(1, [0.44, 1.42, 0.22], [0.6, 0.6, 0.3], [0, -0.5, 0.8], k); }
type Bend = ReturnType<NonNullable<Act['bend']>>;
const D: P3 = [0, -1, 0];
/** 외사위: 오른 소매를 머리 위로 돌려 앞으로 내리친다. 왼발이 크게 내디딘다 */
const over: Beat[] = [[0, [-0.5, 1.2, 0.2], [-0.7, 0.2, 0.3], D], [0.16, [-0.42, 1.68, -0.16], [-0.35, 0.65, -0.6], [0, 0.3, 0.9]], [0.26, [-0.16, 1.92, 0.16], [0, 0.9, 0.35], [0, -0.3, 0.9]], [0.35, [0.02, 1.38, 0.62], [0.12, -0.3, 0.95], D], [0.5, [0.14, 0.92, 0.42], [0.35, -0.75, 0.45], [0.2, -0.4, -0.8]], [0.95, [-0.42, 1.15, 0.22], [-0.65, 0.1, 0.35], D]];
const wideL: Beat[] = [[0, [0.3, 1.0, 0.1], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]], [0.2, [0.5, 1.34, 0.22], [0.8, 0.35, 0.2], D], [0.4, [0.52, 1.46, -0.1], [0.75, 0.45, -0.4], [0, -0.6, 0.6]], [0.95, [0.32, 1.04, 0.1], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]]];
const hitA: Act = mime({ keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.34, sway: (t) => { const a = hump(0, 0.14, 0.2, 0.32, t), b = hump(0.2, 0.35, 0.5, 0.95, t); return { up: 0.05 * a - 0.09 * b, fwd: 0.16 * b, yaw: -0.35 * a + 0.3 * b }; }, bend: (t) => { const a = hump(0, 0.15, 0.2, 0.33, t), b = hump(0.2, 0.35, 0.5, 0.95, t); return { thigh_l: [-0.95 * a - 0.5 * b, 0, 0], calf_l: [1.15 * a + 0.55 * b, 0, 0], thigh_r: [0.05 * a + 0.28 * b, 0, 0], calf_r: [0.1 * a + 0.35 * b, 0, 0], foot_r: [-0.55 * b, 0, 0], spine_01: [-0.08 * a + 0.14 * b, -0.1 * a, 0], spine_02: [-0.12 * a + 0.2 * b, -0.2 * a + 0.2 * b, 0.08 * a], spine_03: [-0.1 * a + 0.16 * b, -0.2 * a + 0.24 * b, 0], Head: [0.1 * a - 0.24 * b, 0.25 * a - 0.2 * b, 0.12 * a - 0.12 * b] } as Bend; } }, { hand: (t, A) => { swing(A, 0, t, over); swing(A, 1, t, wideL); }, free: (t) => hump(0, 0.05, 0.24, 0.34, t) });
/** 겹사위: 몸을 한 바퀴 돌리며 왼 소매로 넓게 후린다 */
const roundL: Beat[] = [[0, [0.34, 1.05, 0.12], [0.5, -0.5, 0.3], D], [0.14, [0.1, 1.3, 0.34], [-0.6, 0.1, 0.5], D], [0.28, [0.6, 1.34, 0.12], [0.98, 0.1, 0.1], D], [0.44, [0.58, 1.4, 0.24], [0.9, 0.2, 0.35], D], [0.62, [0.3, 1.3, 0.48], [-0.1, 0.1, 0.95], D], [1.0, [0.32, 1.02, 0.1], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]]];
const hitB: Act = mime({ whole: true, keys: [[0, 'idle', 0.4], [1.05, 'idle', 1.4]], hit: 0.36, sway: (t) => ({ yaw: TAU * ramp(0.06, 0.58, t) - 0.35 * bell(0.06, 0.07, t), up: 0.05 * hump(0.1, 0.24, 0.36, 0.5, t) - 0.07 * hump(0.42, 0.56, 0.68, 0.95, t), fwd: 0.1 * hump(0.1, 0.35, 0.6, 1, t) }), bend: (t) => { const a = hump(0.05, 0.18, 0.36, 0.52, t), b = hump(0.45, 0.58, 0.7, 1, t); return { thigh_r: [-0.75 * a + 0.12 * b, 0, -0.12 * a], calf_r: [1.25 * a + 0.3 * b, 0, 0], thigh_l: [-0.05 * a - 0.35 * b, 0, 0.1 * b], calf_l: [0.12 * a + 0.5 * b, 0, 0], foot_l: [0.2 * a - 0.12 * b, 0, 0], spine_02: [0.08 * b, 0.18 * a, 0.12 * a], spine_03: [0.05 * b, 0.2 * a, 0.08 * a], Head: [-0.08 * a, 0.35 * a - 0.1 * b, 0.1 * a] } as Bend; } }, { hand: (t, A) => { swing(A, 1, t, roundL); swing(A, 0, t, other(roundL).map(([s, p, f, n]) => [s, [p[0], p[1] + 0.12, p[2] - 0.05], f, n] as Beat)); }, free: () => 1 });
/** 탈 바꾸기: 왼손이 허리의 다음 탈을 먼저 집어 얼굴 앞에 대고, 오른손이 쓴 탈을 벗겨 낸다. 그 사이로 빈 얼굴이 보인다. 새 탈로 고개를 한 번 꺾는다 */
export const SWAP_AT = 0.24; // 규칙의 TURN.late(0.2)와 맞물린다
const SW = 0.42, PS = pace(SW, SWAP_AT, 1.15);
const swapL: Beat[] = [[0, [0.26, 0.98, 0.08], [0.1, -0.9, 0.1], [-0.9, 0, 0]], [0.1, [0.29, 0.99, 0.02], [0, -0.95, 0.1], [-0.95, 0, 0]], [0.26, [0.3, 1.42, 0.46], [-0.35, 0.8, -0.1], [-0.3, 0.1, -0.95]], [SW, [0.13, 1.5, 0.27], [-0.45, 0.85, -0.1], [-0.25, 0.1, -0.95]], [0.52, [0.15, 1.5, 0.3], [-0.35, 0.85, 0.1], [-0.35, 0, -0.9]], [0.7, [0.52, 1.52, 0.26], [0.75, 0.5, 0.2], D], [1.1, [0.34, 1.04, 0.12], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]]];
const swapR: Beat[] = [[0, [-0.4, 1.25, 0.22], [-0.3, 0.6, 0.3], D], [0.2, [-0.17, 1.55, 0.26], [0.35, 0.85, -0.1], [0.6, 0, -0.7]], [0.3, [-0.2, 1.55, 0.3], [0.35, 0.85, 0], [0.6, 0, -0.7]], [0.46, [-0.56, 1.6, 0.16], [-0.6, 0.7, 0.2], [0.3, -0.2, 0.9]], [0.66, [-0.4, 1.12, 0.02], [-0.2, -0.85, 0], [0.95, 0, 0]], [0.8, [-0.29, 1.0, 0.0], [0, -0.95, 0.1], [0.95, 0, 0]], [1.1, [-0.5, 1.2, 0.2], [-0.7, 0.3, 0.3], D]];
const swap: Act = mime(PS.act({ keys: [[0, 'idle', 0], [1.15, 'idle', 1]], heat: (t) => 1 + 1.2 * bell(SW + 0.04, 0.12, t), sway: (t) => ({ up: -0.07 * hump(0.02, 0.24, 0.36, 0.48, t) + 0.035 * hump(0.42, 0.52, 0.6, 0.85, t) }), bend: (t) => { const a = hump(0.02, 0.22, 0.34, 0.46, t), b = hump(0.4, 0.5, 0.72, 1.05, t), n = bell(0.52, 0.05, t) - 0.7 * bell(0.66, 0.06, t); return { thigh_l: [-0.3 * a - 0.12 * b, 0, 0.1 * b], calf_l: [0.44 * a + 0.12 * b, 0, 0], thigh_r: [-0.2 * a, 0, -0.1 * b], calf_r: [0.44 * a, 0, 0], foot_l: [-0.14 * a, 0, 0], foot_r: [-0.24 * a, 0, 0], spine_02: [0.12 * a - 0.1 * b, 0, 0], spine_03: [0.12 * a - 0.12 * b, 0, 0], clavicle_l: [0, 0, 0.16 * b], clavicle_r: [0, 0, -0.16 * b], neck_01: [0.1 * a, 0, 0], Head: [0.2 * a - 0.08 * b, 0, 0.26 * b + 0.22 * n] } as Bend; } }), { hand: PS.f((t, A: Arms) => { swing(A, 1, t, swapL); swing(A, 0, t, swapR); }), swap: [PS.back(0.28), SWAP_AT, PS.back(0.74)] });
/** 맴돌기: 두 소매를 어깨높이로 펼치고 2.5초 동안 다섯 바퀴를 돈다. 몸은 조금 기울고 소매가 바퀴처럼 뜬다 */
export const WHIRL_SEC = 2.5;
const spin = (t: number) => 5 * (t < 0.25 ? t * t / 0.5 : t < 2.25 ? t - 0.125 : 2.125 + (t - 2.25) - (t - 2.25) ** 2 / 0.7) / 2.3, W1 = 2.6;
const whirl: Act = mime({ firm: (t) => 0.14 * hump(0, 0.3, 2.3, 2.6, t), keys: [[0, 'idle', 0], [WHIRL_SEC + 0.45, 'idle', 2.5]], heat: (t) => 1 + 0.6 * hump(0, 0.3, 2.3, 2.6, t), sway: (t) => ({ yaw: TAU * (t >= W1 ? 5 : Math.min(5, spin(t))), up: -0.04 * hump(0, 0.2, 2.4, 2.9, t) + 0.025 * Math.sin(t * 9) * hump(0.1, 0.4, 2.2, 2.5, t) }), bend: (t) => { const a = hump(0, 0.25, 2.3, 2.8, t), s = Math.sin(t * 10.5), l = Math.max(0, s), r = Math.max(0, -s); return { thigh_l: [-0.12 * a - 0.45 * l * a, 0, 0.05 * a], calf_l: [0.2 * a + 0.75 * l * a, 0, 0], thigh_r: [-0.12 * a - 0.45 * r * a, 0, -0.05 * a], calf_r: [0.2 * a + 0.75 * r * a, 0, 0], spine_01: [0.02 * a, 0, 0.06 * a], spine_02: [0.03 * a, 0.08 * a, 0.08 * a], Head: [0.06 * a, 0.16 * a, -0.12 * a] } as Bend; } }, { hand: (t, A) => { const k = hump(0, 0.2, 2.4, 2.85, t), b = 0.06 * Math.sin(t * 9); A.put(1, [0.62, 1.42 + b, 0.02], [0.97, 0.12, -0.1], D, k); A.put(0, [-0.62, 1.42 - b, 0.02], [-0.97, 0.12, -0.1], D, k); }, free: () => 1 });
/** 탈 던지기: 같은 탈을 왼손에 하나 더 쥔 채 쓴 탈을 벗어 옆으로 크게 휘둘러 0.2초에 던진다. 빈 얼굴이 잠깐 드러났다가 새 탈이 덮는다 */
export const TOSS_AT = 0.2; // 0.45초에 떨어진다 (rove.ts TOSS.late)
const TO = 0.42, PT = pace(TO, TOSS_AT);
const tossR: Beat[] = [[0, [-0.35, 1.3, 0.24], [0, 0.7, 0.2], D], [0.1, [-0.17, 1.55, 0.26], [0.35, 0.85, -0.1], [0.6, 0, -0.7]], [0.27, [-0.6, 1.5, -0.24], [-0.6, 0.35, -0.7], [0.2, -0.3, 0.9]], [TO, [-0.12, 1.42, 0.62], [0.2, 0.12, 0.97], D], [0.55, [0.26, 1.24, 0.5], [0.8, -0.15, 0.55], D], [1.05, [-0.45, 1.18, 0.2], [-0.7, 0.2, 0.3], D]];
const toss: Act = mime(PT.act({ keys: [[0, 'idle', 0], [1.1, 'idle', 1]], heat: (t) => 1 + 1.2 * bell(TO, 0.1, t), sway: (t) => { const a = hump(0.05, 0.27, 0.3, 0.42, t), b = hump(0.32, 0.45, 0.6, 1, t); return { yaw: -0.5 * a + 0.34 * b, up: -0.03 * a - 0.06 * b, fwd: 0.13 * b }; }, bend: (t) => { const a = hump(0.05, 0.27, 0.3, 0.42, t), b = hump(0.32, 0.45, 0.6, 1.02, t); return { thigh_l: [-0.5 * a - 0.42 * b, 0, 0], calf_l: [0.7 * a + 0.46 * b, 0, 0], thigh_r: [0.1 * a + 0.26 * b, 0, 0], calf_r: [0.25 * a + 0.3 * b, 0, 0], foot_r: [-0.3 * a - 0.5 * b, 0, 0], spine_01: [-0.04 * a + 0.08 * b, -0.12 * a + 0.12 * b, 0], spine_02: [-0.08 * a + 0.12 * b, -0.22 * a + 0.22 * b, 0.05 * a], spine_03: [-0.08 * a + 0.12 * b, -0.24 * a + 0.28 * b, 0], Head: [-0.14 * b, 0.5 * a - 0.4 * b, 0] } as Bend; } }), { hand: PT.f((t, A: Arms) => { swing(A, 0, t, tossR, 0.06); swing(A, 1, t, [[0, [0.27, 0.98, 0.05], [0, -0.9, 0.1], [-0.9, 0, 0]], [0.3, [0.42, 1.2, 0.34], [0.3, 0.6, 0.6], [-0.3, 0.2, -0.9]], [0.62, [0.2, 1.46, 0.36], [-0.4, 0.85, -0.1], [-0.25, 0.1, -0.95]], [0.74, [0.13, 1.5, 0.27], [-0.45, 0.85, -0.1], [-0.25, 0.1, -0.95]], [1.08, [0.32, 1.05, 0.12], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]]]); }), cast: [TOSS_AT, PT.back(0.74)], free: (t) => hump(0.02, 0.06, 0.12, 0.17, t) });
/** 탈놀이 한마당: 낮게 엎드려 소매로 얼굴을 가렸다가, 솟구쳐 두 소매를 하늘로 뿌리고, 내려앉으며 0.5초에 판을 벌인다. 이어 좌우로 한 번씩 어르고 멈춘다 */
export const REVEL_AT = 0.5; // 규칙의 REVEL.late
const RV = 0.95, PR = pace(RV, REVEL_AT);
const revelL: Beat[] = [[0, [0.34, 1.1, 0.2], [0.2, 0.3, 0.6], D], [0.3, [0.02, 1.3, 0.36], [-0.75, 0.55, 0.1], [0, 0, -1]], [0.5, [0.08, 1.36, 0.36], [-0.65, 0.65, 0.1], [0, 0, -1]], [0.72, [0.34, 1.98, 0.02], [0.35, 0.93, 0], [0, 0, 1]], [RV, [0.62, 1.32, 0.18], [0.93, -0.2, 0.2], D], [1.25, [0.58, 1.12, 0.22], [0.85, -0.3, 0.3], D], [1.5, [0.3, 1.86, 0.06], [0.1, 0.9, -0.3], [0, 0.2, 0.95]], [1.85, [0.56, 1.24, 0.24], [0.85, 0, 0.3], D], [2.15, [0.6, 1.5, 0.1], [0.85, 0.45, 0], D], [2.7, [0.32, 1.04, 0.1], [0.4, -0.7, 0.25], [-0.75, -0.2, -0.3]]];
const revelR: Beat[] = other(revelL).map(([s, p, f, n]) => (s === 1.5 ? [s, [-0.56, 1.2, 0.24], [-0.85, 0, 0.3], D] : s === 1.85 ? [s, [-0.3, 1.86, 0.06], [-0.1, 0.9, -0.3], [0, 0.2, 0.95]] : [s, p, f, n]) as Beat);
const revel: Act = mime(PR.act({ whole: true, firm: (t) => 0.5 * hump(0.62, 0.78, 0.98, 1.2, t), keys: [[0, 'idle', 0], [2.75, 'idle', 2.4]], heat: (t) => 1 + 2 * hump(0.5, RV, 1.4, 2.4, t), sway: (t) => { const a = hump(0, 0.3, 0.46, 0.62, t), j = Math.max(0, Math.sin(PI * Math.min(1, Math.max(0, (t - 0.56) / (RV - 0.56))))), b = hump(0.88, 1.0, 1.1, 1.4, t); return { up: -0.36 * a + 0.52 * j - 0.24 * b + 0.05 * bell(1.5, 0.1, t) + 0.05 * bell(1.85, 0.1, t), yaw: TAU * ramp(0.52, RV, t), fwd: 0.05 * a }; }, bend: (t) => { const a = hump(0, 0.3, 0.46, 0.62, t), j = hump(0.56, 0.68, 0.82, 0.93, t), b = hump(0.88, 1.0, 1.1, 1.42, t), l = bell(1.5, 0.12, t), r = bell(1.85, 0.12, t); return { thigh_l: [-1.05 * a - 0.9 * j - 0.7 * b - 0.7 * l, 0, 0.12 * a + 0.35 * b], calf_l: [1.6 * a + 1.3 * j + 1.15 * b + 1.0 * l, 0, 0], foot_l: [-0.5 * a + 0.3 * j - 0.45 * b, 0, 0], thigh_r: [-0.95 * a - 0.2 * j - 0.7 * b - 0.7 * r, 0, -0.12 * a - 0.35 * b], calf_r: [1.6 * a + 0.9 * j + 1.15 * b + 1.0 * r, 0, 0], foot_r: [-0.6 * a + 0.5 * j - 0.45 * b, 0, 0], spine_01: [0.2 * a - 0.1 * j + 0.06 * b, 0, 0.1 * (l - r)], spine_02: [0.25 * a - 0.14 * j + 0.04 * b, 0, 0.12 * (l - r)], spine_03: [0.2 * a - 0.14 * j, 0, 0.1 * (l - r)], neck_01: [0.12 * a - 0.1 * j, 0, 0], Head: [0.25 * a - 0.24 * j - 0.1 * b, 0, -0.26 * (l - r) + 0.24 * hump(2, 2.15, 2.4, 2.7, t)] } as Bend; } }), { hand: PR.f((t, A: Arms) => { swing(A, 1, t, revelL); swing(A, 0, t, revelR); }), free: (r) => { const t = PR.q(r); return hump(0.5, 0.58, 0.88, 0.96, t) + hump(1.35, 1.4, 1.95, 2.05, t); } });
const fall: Act = { keys: [[0, 'hit', 0.05], [0.22, 'hit', 0.25], [0.55, 'death', 0.5], [2.4, 'death', 2.4]], heat: (t) => 1 - ramp(0.4, 1.6, t), sway: (t) => ({ yaw: 0.9 * ramp(0.1, 0.8, t) }), bend: (t) => ({ Head: [0, 0, 0.3 * hump(0.1, 0.4, 0.8, 1.2, t)] }) };
const PANEL = (a0: number, a1: number, lap: string, n = 7): ClothSpec => ({ bone: 'pelvis', look: 0, len: 0.58, rows: 8, flare: 1.55, stiff: 0.2, wind: 0.7, legs: 1.75, pleat: [3, 0.012], crisp: [0.86, 0.72], lap: [lap, 0.55], drop: [0.12 * Math.sin((a0 + a1) / 2), -1, 0.2 * Math.cos((a0 + a1) / 2)], hem: (u) => 0.95 + 0.05 * Math.sin(u * 17 + a0 * 3), top: Array.from({ length: n }, (_, i): P3 => { const a = mix(a0, a1, i / (n - 1)); return [Math.sin(a) * 0.204, 0.975, -0.005 + Math.cos(a) * 0.178]; }) });
const TAIL = (look: number, a: number, len: number, w = 0.045): ClothSpec => ({ bone: 'pelvis', look, len, rows: 9, flare: 1.35, stiff: 0.16, wind: 1, legs: 1.9, pleat: [1, 0.006], drop: [Math.sin(a) * 0.42, -1, Math.cos(a) * 0.42], hem: (u) => 1 - 0.1 * u, top: [-1, 0, 1].map((i): P3 => { const q = a + i * w / 0.2; return [Math.sin(q) * 0.232, 1.0, -0.005 + Math.cos(q) * 0.208]; }) });
export const muyoungMoves: Moves = {
  // 사뿐사뿐 무릎을 들어 디디고, 디딜 때마다 어깨가 덩실 솟는다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.95, heft: 0.1, lean: 0.02, poise: 0.9, gear: danceGear,
  gait: (ph) => { const pk = (c: number, w = 4) => Math.exp(w * (Math.cos((ph - c) * TAU) - 1)), a = pk(0.86), b = pk(0.36), s = Math.sin(ph * TAU + 0.6), d = pk(0.1, 5) + pk(0.6, 5); return { up: 0.05 * (a + b) - 0.03 * d, bend: { thigh_l: [-0.55 * a, 0, 0.06 * a], calf_l: [0.75 * a, 0, 0], foot_l: [0.2 * a, 0, 0], thigh_r: [-0.55 * b, 0, -0.06 * b], calf_r: [0.75 * b, 0, 0], foot_r: [0.2 * b, 0, 0], pelvis: [0, 0.08 * s, 0], spine_01: [0, -0.05 * s, 0.05 * s], spine_02: [-0.02, -0.08 * s, 0.07 * s], spine_03: [-0.02, -0.06 * s, 0.05 * s], clavicle_l: [0, 0, 0.13 * d], clavicle_r: [0, 0, -0.13 * d], Head: [0.04 * d, 0.1 * s, -0.16 * s] } }; },
  attacks: [hitA, hitB], casts: { mech_muyoung: swap, mu_whirl: whirl, mu_toss: toss, ult: revel }, death: fall,
  clothLooks: [{ color: IVORY, kind: 'cloth', rough: 0.94, freq: 190, bump: 1.8 }, { color: RED, kind: 'cloth', rough: 0.8, freq: 260, bump: 1.3 }, { color: BLUE, kind: 'cloth', rough: 0.8, freq: 260, bump: 1.3 }],
  cloth: [PANEL(0.06, 1.42, 'thigh_l'), PANEL(-1.42, -0.06, 'thigh_r'), { ...PANEL(1.52, 3.06, 'thigh_l'), lap: undefined }, { ...PANEL(3.22, 4.76, 'thigh_r'), lap: undefined }, TAIL(1, 0.62, 0.72), TAIL(1, 0.8, 0.6), TAIL(2, -0.7, 0.66), TAIL(2, PI + 0.35, 0.78), TAIL(1, PI - 0.35, 0.8)],
};
/** 귀환 자세 (home.ts): 두 소매를 천천히 펼쳤다가 얼굴 앞에 모아 탈을 가린다 */
export const muyoungHome: Act = mime({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2]], sway: (t) => ({ up: 0.02 * lilt(t * 2.1) }), bend: (t) => { const a = hump(0.3, 1, 1.5, 2.1, t), b = ramp(1.7, 2.6, t); return { spine_02: [-0.06 * a + 0.08 * b, 0, 0], neck_01: [0.12 * b, 0, 0], Head: [-0.12 * a + 0.24 * b, 0, 0.16 * a] } as Bend; } }, { hand: (t, A) => { const a = ramp(0.2, 1, t), b = ramp(1.6, 2.5, t); for (const i of [0, 1] as const) { const s = i ? 1 : -1; A.put(i, [s * mix(0.6, 0.07, b), mix(1.46, 1.4, b), mix(0.1, 0.36, b)], [s * mix(0.95, -0.6, b), mix(0.2, 0.7, b), 0.1], [0, mix(-1, 0, b), mix(0, -1, b)], a); } } });
