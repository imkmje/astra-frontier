/**
 * 베스페르: 거울 도시의 저녁지기. 얼굴이 없는 태양족 기사. 투구 앞에는 저녁 하늘을 담은 휜 거울이 있고, 그 안의 지평선에 반쯤 진 해가 걸려 있다.
 * 겹겹의 거울 판갑은 어깨의 그을린 주황에서 정강이의 보라로 물들고, 가슴 창살 뒤에는 마지막 저녁의 빛 한 줌이 지는 해처럼 타고 있다.
 * 왼팔에는 지붕에서 떼어 온 마지막 거울(방패), 오른손에는 거울 조각을 벼린 짧고 무거운 칼. 둘은 몸에 굽지 않고 따로 움직인다 (duskGear).
 * 갑옷 틈의 빛은 노을이 차오를수록 아래에서 위로 번지며 주황에서 보라로 바뀐다 (root.userData.dusk 를 duskfx.ts 가 적는다).
 */
import { press } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { Held, type Pose } from './evan';
import { ramp, sym, type Forge, type P2 } from './forge';
import { path } from './grit';
import { Kit, PI } from './kit';
import { bell, hump, itemsOf, mix, squat, stick, type P3 } from './lady';
import { paint, type Look } from './paint';
import type { Shape } from './physique';
import { Arms, dye, Feet, once, Pace } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

const TAU = PI * 2;
/** 넓고 곧은 몸: 어깨와 팔이 두텁고 목이 드러난다 */
export const vesperShape: Shape = { clavicle: [1.12, 1.0], neck_01: [1.16, 1.06], pelvis: [1.06, 0.98], spine_01: [1.1, 0.98], spine_02: [1.12, 1.0], spine_03: [1.12, 1.04, 1.06], upperarm: [1.2, 1.0], lowerarm: [1.2, 1.0], hand: [1.16, 1.08], thigh: [1.2, 0.98], calf: [1.24, 0.98], foot: [1.14, 1.08], Head: [1.05, 1.0] };

/* ───────────── 빛깔 ───────────── */
type RGB = [number, number, number];
const linear = (c: number): RGB => new THREE.Color(c).toArray() as RGB;
const blend = (l: Array<[number, RGB]>, x: number): RGB => { let i = 0; while (i < l.length - 2 && x > l[i + 1][0]) i++; const k = ramp(l[i][0], l[i + 1][0], x); return [0, 1, 2].map((c) => mix(l[i][1][c], l[i + 1][1][c], k)) as RGB; };
/** 판갑: 발목의 보라에서 어깨의 그을린 주황까지 (높이 m) */
const PLATE: Array<[number, RGB]> = [[0.05, linear(0x4a3684)], [0.42, linear(0x6d3c86)], [0.78, linear(0x9c4468)], [1.12, linear(0xc05a3e)], [1.4, linear(0xce7038)]];
const TRIM: Array<[number, RGB]> = [[0.05, linear(0x8f86bc)], [0.6, linear(0xb58aa6)], [1.1, linear(0xd3a286)], [1.5, linear(0xe0b488)]];
/** 투구 거울 속의 저녁: 땅거미 진 땅 · 지평선 · 노을 · 어두워지는 하늘 */
const SKY: Array<[number, RGB]> = [[-0.02, linear(0x2a1a3c)], [0.094, linear(0x48264e)], [0.102, linear(0xff9048)], [0.135, linear(0xd84f58)], [0.185, linear(0x7a3a92)], [0.27, linear(0x2c2560)]];
/** 팔을 옆으로 편 처음 자세에서는 팔 끝으로 갈수록 낮은 자리로 친다 */
const low = (x: number, y: number): number => y - 0.72 * Math.max(0, Math.abs(x) - 0.24) * ramp(1.0, 1.2, y);
/** 갑옷 틈의 빛은 여섯 층이다. 노을이 차면 아래층부터 켜지고 물든다. 층마다 재질을 따로 두고 이 색으로 알아본다 */
const SEAM = [0xff8a30, 0xff8a31, 0xff8a32, 0xff8a33, 0xff8a34, 0xff8a35], HEART = 0xff6a1a;
const COOL = new THREE.Color(0xff7a24), WARM = new THREE.Color(0xff2e62), DEEP = new THREE.Color(0x7420ff), TMP = new THREE.Color();
/** 노을 k(0~1)의 빛깔 */
const glowOf = (k: number, out: THREE.Color): THREE.Color => (k < 0.5 ? out.copy(COOL).lerp(WARM, k * 2) : out.copy(WARM).lerp(DEEP, k * 2 - 1));

/* ───────────── 몸 ───────────── */
export function vesper(f: Forge, m: Mats): void {
  const plate = m({ color: 0xffffff, kind: 'steel', metal: 0.62, rough: 0.3, freq: 34, bump: 1.1, coat: 0.5 }), trim = m({ color: 0xfffffe, kind: 'steel', metal: 0.75, rough: 0.28, freq: 44, bump: 0.6 }), glass = m({ color: 0xfffffd, kind: 'steel', metal: 0.25, rough: 0.12, freq: 14, bump: 0.15, coat: 1, glow: 0 }), dark = m({ color: 0x1c1524, kind: 'steel', metal: 0.5, rough: 0.5, freq: 60, bump: 0.9 }), mail = m({ color: 0x2c2236, kind: 'cloth', rough: 0.7, freq: 230, bump: 2.0 }), hide = m({ color: 0x3a2430, kind: 'hide', rough: 0.72, freq: 220, bump: 0.9 });
  const seam = SEAM.map((c) => m({ color: c, kind: 'glow', glow: 1.3, pulse: 0.12 })), sun = m({ color: HEART, kind: 'glow', glow: 1.4, pulse: 0.16 }), dusk = m({ color: 0xff6a30, kind: 'glow', glow: 1.3, pulse: 0.1 });
  const plain = f.plate; f.plate = (o) => plain.call(f, { ...o, bev: Math.min(o.bev ?? 1, 0.0034), crease: Math.max(o.crease ?? 0, 1) });
  f.suit(mail, dark, 0.004, (b) => b !== 'Head'); // 사람 머리는 없다. 목은 사슬로 감싸 드러낸다
  const g = f.fig, K = new Kit(f), B = K.body, H = g.at('Head'), n = g.at('neck_01'), kk = K.k, W = B.mean / 0.133, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]), E = { w: 0.0085, h: 0.0036, mat: trim }, S = { mat: plate, trim: E }, back = (p: P2[]): P2[] => p.map(([a, b]) => [a + K.back, b]);

  /* ── 투구: 매끈한 껍질, 앞을 덮는 휜 거울, 뒤로 눕힌 거울 살 ── */
  {
    const y0 = H.y - 0.062, L = 0.3, C = H.z + 0.006, rad = (th: number, l: number): number => { const u = l / L, r = Math.max(0, 1 - Math.abs((u - 0.46) / 0.56) ** 2.6) ** 0.5, c = Math.cos(th); return r * (0.103 + 0.03 * Math.max(0, c) ** 2 * (u < 0.46 ? 1 : 1 - 0.55 * ramp(0.5, 1, u)) + 0.026 * Math.max(0, -c)) * (0.86 + 0.14 * ramp(0, 0.42, u)); };
    const on = f.shell([0, y0, C], [0, y0 + L, C], 'Head', rad, 0.115), q = 0.115, Q = PI * q;
    f.plate({ on, mat: plate, th: 0.006, gap: 0.0, cell: 0.013, crease: 1.1, out: [[-Q, 0.012], [Q, 0.012], [Q, L * 0.992], [-Q, L * 0.992]] }); f.part(ball(0.026, 0.008, 0.03), plate, 'Head', [0, y0 + L * 0.995, C]);
    // 거울 얼굴: 턱에서 이마까지 한 장으로 휘어 있다
    const pane: P2[] = [[0, 0.02], [0.034, 0.028], [0.07, 0.06], [0.094, 0.11], [0.1, 0.16], [0.086, 0.2], [0.05, 0.222], [0, 0.23]];
    f.plate({ on, mat: glass, bone: 'Head', th: 0.009, gap: 0.006, cell: 0.008, crease: 1.2, bev: 0.002, trim: { w: 0.0075, h: 0.0042, mat: trim }, out: sym(pane), bulge: (s, l) => 0.006 * Math.exp(-((s / 0.05) ** 2) - (((l - 0.1) / 0.07) ** 2)) });
    const face = (s: number, l: number, h: number, roll = 0) => stick(on, s / q, l, h, roll);
    // 거울 속 지평선과 반쯤 진 해
    f.part(sweep(Array.from({ length: 21 }, (_, i): P3 => { const s = mix(-0.079, 0.079, i / 20), v = new THREE.Vector3().setFromMatrixPosition(face(s, 0.099, 0.0205 - 0.004 * (s / 0.08) ** 2)); return [v.x, v.y, v.z]; }), [[0.0006, 0.0006], [0.0022, 0.0022], [0.0026, 0.0026], [0.0022, 0.0022], [0.0006, 0.0006]], { seg: 40 }), dusk, 'Head');
    { const half = new THREE.Shape(); half.moveTo(-0.027, 0); half.absarc(0, 0, 0.027, PI, 0, true); half.closePath(); f.part(new THREE.ExtrudeGeometry(half, { depth: 0.003, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.0012, bevelSegments: 1, curveSegments: 24 }), sun, 'Head', face(0, 0.1005, 0.0195)); }
    for (const [i, w] of [[0, 0.03], [1, 0.02], [2, 0.011]]) f.part(soft(w * 2, 0.0024, 0.0024, 0.001), dusk, 'Head', face(0, 0.088 - i * 0.0095, 0.0195)); // 물에 비친 듯한 해 그림자
    // 귀 자리의 둥근 거울 둘과 턱선의 테, 뒤통수를 감싸는 판
    const k0 = f.mark(); { const X = face(0.176, 0.122, 0.004), y = (p: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(p, r)); f.part(turn([[0, 0.019], [0.02, 0.018], [0.034, 0.0135], [0.038, 0.008], [0.041, -0.006]], 40, 0.5).rotateX(PI / 2), plate, 'Head', X); f.part(ring(0.0415, 0.0042, 40, TAU, 8), trim, 'Head', y([0, 0, 0.006])); f.part(ring(0.02, 0.0016, 32, TAU, 6), seam[5], 'Head', y([0, 0, 0.0185])); }
    f.part(sweep([[0.176, 0.08], [0.163, 0.045], [0.13, 0.018], [0.085, 0.008], [0.045, 0.008]].map(([a, b]): P3 => { const v = new THREE.Vector3().setFromMatrixPosition(face(a, b, 0.004)); return [v.x, v.y, v.z]; }), [[0.006, 0.006], [0.008, 0.007], [0.007, 0.006], [0.003, 0.003]], { seg: 24 }), trim, 'Head'); f.mirror(k0);
    f.plate({ on, mat: plate, bone: 'Head', th: 0.01, gap: 0.012, cell: 0.012, trim: { w: 0.006, h: 0.003, mat: trim }, out: sym([[0, 0.0], [0.08, 0.004], [0.12, 0.05], [0.115, 0.13], [0.07, 0.17], [0, 0.18]]).map(([a, b]): P2 => [a + Q, b]) });
    // 이마에서 뒤통수로 낮게 눕혀 겹친 거울 살 다섯. 껍질에 붙어 가다 뒤에서만 살짝 들린다
    for (const i of [2, -2, 1, -1, 0]) { const a = i * 0.3, S1 = Math.sin(a), C1 = Math.cos(a), hi = 1 / Math.hypot(S1 / 0.112, C1 / 0.152), end = 2.95 - Math.abs(i) * 0.24, p = (u: number): P3 => { const e = mix(0.86, end, u), up = Math.sin(e) * hi, fw = Math.cos(e) * (e < PI / 2 ? 0.128 : 0.136), k = 1.035 + 0.03 * Math.sin(PI * u) + 0.2 * ramp(0.62, 1, u); return [S1 * up * k, y0 + 0.147 + C1 * up * k, C + fw * k]; };
      f.part(sweep(Array.from({ length: 9 }, (_, j) => p(j / 8)), [[0.0025, 0.002], [0.0055, 0.0125], [0.006, 0.0165], [0.0055, 0.016], [0.0045, 0.011], [0.001, 0.001]], { seg: 34, sec: [[1, 0], [0.5, 0.75], [-1, 1], [-1, -1], [0.5, -0.75]], up: [C1, -S1, 0.0001], crease: 0.4 }), i % 2 ? trim : plate, 'Head'); }
    for (const s of [1, -1]) f.part(sweep([0.1, 0.3, 0.5, 0.7].map((u): P3 => { const e = mix(0.9, 2.7, u), a = s * 0.15; return [Math.sin(a) * Math.sin(e) * 0.158, y0 + 0.147 + Math.cos(a) * Math.sin(e) * 0.158, C + Math.cos(e) * 0.139]; }), [[0.0016, 0.0016], [0.003, 0.003], [0.0016, 0.0016]], { seg: 20 }), seam[5], 'Head');
  }
  // 목: 사슬 위에 가는 고리 둘. 어깨 깃은 낮아 목이 보인다
  for (const [y, r] of [[0.028, 0.069], [0.052, 0.065]] as P2[]) f.part(ring(r, 0.0052, 36).rotateX(PI / 2 + 0.1), trim, 'neck_01', [0, n.y + y, n.z + 0.008]);

  /* ── 몸통: 겹쳐 얹은 거울 판, 가슴 창살 뒤의 지는 해 ── */
  f.plate({ on: B, mat: dark, bone: 'spine_03', th: 0.014, gap: 0.014, cell: 0.022, out: F(sym([[0, 0.585], [0.08, 0.59], [0.14, 0.57], [0.19, 0.46], [0.22, 0.34], [0.17, 0.25], [0, 0.2]])) });
  const pec = (s: number, l: number) => 0.024 * Math.exp(-(((Math.abs(s) / W - 0.1) / 0.075) ** 2) - ((l / kk - 0.45) / 0.09) ** 2), k1 = f.mark();
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.016, gap: 0.026, cell: 0.015, trim: E, crease: 0.45, bulge: pec, out: F([[0.024, 0.565], [0.085, 0.588], [0.138, 0.572], [0.178, 0.49], [0.208, 0.39], [0.15, 0.352], [0.098, 0.348], [0.083, 0.42], [0.052, 0.478]]) });
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.014, gap: 0.02, cell: 0.017, trim: E, crease: 0.45, out: F([[0.098, 0.372], [0.15, 0.37], [0.215, 0.382], [0.232, 0.31], [0.16, 0.262], [0.075, 0.25], [0.066, 0.318]]) });
  f.plate({ on: B, mat: seam[3], bone: 'spine_03', th: 0.004, gap: 0.0295, cell: 0.02, bev: 0.001, out: F([[0.1, 0.36], [0.2, 0.374], [0.203, 0.386], [0.1, 0.372]]) }); f.mirror(k1);
  // 가슴의 해: 어두운 우묵한 자리 안에 해가 낮게 걸렸고, 앞을 가로살 넷이 막는다
  { const X = stick(B, 0, 0.408 * kk, 0.032), y = (p: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(p, r)), R = 0.074;
    f.part(turn([[0, -0.016], [R * 0.8, -0.012], [R, 0.004], [R * 1.02, 0.018]], 40, 0.5).rotateX(PI / 2), dark, 'spine_03', X); f.part(ring(R * 1.03, 0.0095, 48, TAU, 8), trim, 'spine_03', y([0, 0, 0.02])); f.part(ring(R * 1.2, 0.0042, 48, TAU, 6), plate, 'spine_03', y([0, 0, 0.012]));
    f.part(ball(0.043, 0.043, 0.02, 28), sun, 'spine_03', y([0, -0.014, 0.006])); f.part(ring(0.055, 0.0018, 40, TAU, 6), dusk, 'spine_03', y([0, -0.014, 0.004]));
    for (const [i, h] of [[0, 0.042], [1, 0.014], [2, -0.014], [3, -0.042]] as P2[]) { const w = Math.sqrt(R * R - h * h) * 0.99; f.part(sweep([[-w, h, 0.016], [0, h, 0.03], [w, h, 0.016]], [[0.0055, 0.0032]], { seg: 14, up: [0, 1, 0], sec: [[1, 0], [0.6, 1], [-0.6, 1], [-1, 0], [-0.6, -1], [0.6, -1]], crease: 0.4 }), i % 2 ? plate : trim, 'spine_03', X); } }
  // 배: 아래로 갈수록 넓어지는 겹판 넷, 사이로 빛이 샌다
  for (let i = 3; i >= 0; i--) { const t = 0.262 - i * 0.056, w = 0.105 + i * 0.012, bone = i < 2 ? 'spine_02' : 'spine_01'; f.plate({ on: B, mat: plate, bone, th: 0.013, gap: 0.027 - i * 0.0035, cell: 0.02, trim: E, crease: 0.45, out: F(sym([[0, t + 0.012], [w * 0.6, t + 0.02], [w, t + 0.03], [w * 1.06, t - 0.03], [w * 0.6, t - 0.05], [0, t - 0.062]])) }); }
  { const k2 = f.mark(); f.plate({ on: B, mat: plate, th: 0.012, gap: 0.014, bone: 'spine_01', cell: 0.022, trim: E, out: F([[0.125, 0.25], [0.2, 0.27], [0.26, 0.26], [0.26, 0.1], [0.18, 0.07], [0.13, 0.1]]) }); for (const [l, i] of [[0.225, 2], [0.165, 2], [0.105, 1]] as P2[]) f.plate({ on: B, mat: seam[i], th: 0.003, gap: 0.029, bone: l > 0.2 ? 'spine_02' : 'spine_01', bev: 0.001, cell: 0.03, out: F([[0.128, l], [0.19, l + 0.012], [0.19, l + 0.021], [0.128, l + 0.009]]) }); f.mirror(k2); }
  // 등: 지붕의 거울처럼 겹친 판 셋과 등줄기의 빛
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.017, gap: 0.02, cell: 0.02, trim: E, crease: 0.4, bulge: (s, l) => 0.015 * Math.exp(-(((Math.abs(s - K.back) / W - 0.09) / 0.065) ** 2)) * ramp(0.3 * kk, 0.42 * kk, l), out: back(F(sym([[0, 0.585], [0.08, 0.59], [0.145, 0.56], [0.18, 0.46], [0.185, 0.37], [0.1, 0.325], [0, 0.31]]))) });
  for (const [i, t] of [[0, 0.325], [1, 0.245], [2, 0.165]] as P2[]) f.plate({ on: B, mat: plate, bone: i ? 'spine_01' : 'spine_02', th: 0.013, gap: 0.018 - i * 0.002, cell: 0.022, trim: E, crease: 0.4, out: back(F(sym([[0, t], [0.08, t + 0.016], [0.16 - i * 0.012, t + 0.026], [0.165 - i * 0.012, t - 0.045], [0.08, t - 0.075], [0, t - 0.09]]))) });
  // 어깨 깃: 목 둘레의 낮은 판
  f.plate({ on: { ...f.axis([0, n.y - 0.05, n.z], [0, n.y + 0.08, n.z + 0.012], ['neck_01'], [['spine_03', 0]]), mean: 0.1, rad: (t, l) => 0.112 + 0.008 * Math.cos(t) - 0.35 * Math.max(0, l - 0.02) }, mat: plate, bone: 'spine_03', th: 0.011, gap: 0.004, cell: 0.02, trim: { w: 0.007, h: 0.0035, mat: trim }, bulge: (_s, l) => 0.075 * ramp(0.035, -0.03, l), out: [[-PI * 0.1, -0.03], [PI * 0.1, -0.03], [PI * 0.1, 0.05], [-PI * 0.1, 0.05]] });
  // 허리: 가죽 띠와 거울 죔쇠
  K.belt({ mat: hide, l: 0.018, h: 0.05, gap: 0.03, trim: { w: 0.006, h: 0.003, mat: trim } }); { const X = stick(B, 0, 0.042 * kk, 0.052); f.part(turn([[0, 0.012], [0.03, 0.01], [0.04, 0.004], [0.04, -0.008]], 6, 0.3).rotateX(PI / 2), plate, 'pelvis', X); f.part(ball(0.013, 0.013, 0.008, 14), seam[2], 'pelvis', X.clone().multiply(M([0, 0, 0.012]))); }

  /* ── 팔다리 ── */
  const k3 = f.mark();
  // 목과 어깨 사이를 덮는 매끈한 판. 어깨판이 들려도 속이 비어 보이지 않는다
  { const a = g.at('upperarm_l'); f.part(sweep([[0.052, n.y + 0.03, n.z - 0.012], [0.1, n.y + 0.012, n.z - 0.012], [a.x - 0.03, a.y + 0.058, a.z - 0.004], [a.x + 0.035, a.y + 0.058, a.z]], [[0.05, 0.012], [0.082, 0.024], [0.084, 0.026], [0.066, 0.016]], { seg: 18, up: [0, 1, 0], crease: 1.2 }), plate, 'clavicle_l'); f.part(sweep([[0.07, n.y + 0.046, n.z - 0.012], [0.115, n.y + 0.036, n.z - 0.011], [a.x - 0.03, a.y + 0.086, a.z - 0.004]], [[0.002, 0.002], [0.007, 0.004], [0.004, 0.003]], { seg: 14 }), trim, 'clavicle_l'); }
  K.shoulder(3, { ...S, size: 1.04, puff: 0.04, gap: 0.026, step: 0.058, cell: 0.017 }); K.upperArm({ mat: plate, gap: 0.01, trim: E }); K.elbow({ ...S, r: 0.056 }); K.forearm({ ...S, flare: 0.014, gap: 0.011, full: true, grooves: [{ line: [[0, 0.06], [0, 0.2]], w: 0.0042, d: 0.006, mat: seam[3] }] }); K.hand({ mat: plate, knuckle: trim, k: 1.04 });
  // 어깨판 속을 채우는 둥근 속판. 방패를 든 팔이 벌어져도 속이 비지 않는다
  { const a = g.at('upperarm_l'); f.part(ball(0.084, 0.082, 0.088, 24), plate, 'upperarm_l', [a.x + 0.012, a.y + 0.022, a.z]); }
  // 어깨 겹판 사이의 빛
  { const a = g.at('upperarm_l'); for (const [d, i] of [[0.052, 4], [0.108, 4]] as P2[]) f.part(ring(0.09 - d * 0.12, 0.0034, 28, PI * 1.1, 6).rotateY(PI / 2), seam[i], 'upperarm_l', M([a.x + d + 0.012, a.y + 0.012, a.z], [PI * 0.05, 0, 0])); }
  K.tasset({ ...S, n: 3, len: 0.23, at: [0.02, -0.105, 0.14], w: 0.066, gap: 0.04 }); K.cuisse({ ...S, gap: 0.011, grooves: [{ line: [[-0.035, 0.2], [-0.02, 0.34]], w: 0.004, d: 0.006, mat: seam[1] }] }); K.knee({ ...S, r: 0.062 }); K.greave({ ...S, gap: 0.013, flare: 0.02, grooves: [{ line: [[0, 0.085], [0, 0.31]], w: 0.0046, d: 0.0065, mat: seam[0] }] }); K.boot({ mat: plate, second: dark, sole: dark, k: 1.08 });
  f.mirror(k3);
  // 왼 허리에 매단 점등지기의 작은 등
  { const p = g.at('pelvis'), X = M([p.x - 0.17, p.y - 0.09, p.z - 0.115], [0, 0, 0.05]), y = (q: P3) => X.clone().multiply(M(q)); f.part(turn([[0, 0.058], [0.012, 0.055], [0.03, 0.036], [0.03, 0.03]], 8, 0.4), trim, 'pelvis', X); f.part(turn([[0.029, -0.034], [0.031, -0.044], [0.018, -0.054], [0, -0.055]], 8, 0.4), trim, 'pelvis', X); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; f.part(soft(0.005, 0.066, 0.005, 0.0015), trim, 'pelvis', y([Math.cos(a) * 0.027, -0.001, Math.sin(a) * 0.027])); } f.part(ball(0.017, 0.022, 0.017, 14), dusk, 'pelvis', y([0, -0.003, 0])); f.part(ring(0.012, 0.0024, 18), trim, 'pelvis', y([0, 0.068, 0])); }

  /* ── 물들이기: 흰 재질에 자리마다 빛깔을 얹는다 ── */
  const y0 = H.y - 0.062; for (const it of itemsOf(f)) { const mat = it.mat; if (mat !== plate && mat !== trim && mat !== glass) continue; const A = it.geo.attributes.position, C = it.geo.attributes.color; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), c = mat === glass ? blend(SKY, y - y0 - 0.1 * x * x) : blend(mat === plate ? PLATE : TRIM, low(x, y)); const k = Math.pow(C.getX(i), 0.5); C.setXYZ(i, k * c[0], k * c[1], k * c[2]); } }
}

/* ───────────── 방패와 칼 ───────────── */
/** 방패의 키와 반폭 (m). 가운데가 원점, 겉이 +z */
const TALL = 1.08, HALF = 0.25;
const wide = (v: number): number => HALF * (v < 0.42 ? mix(0.5, 1, ramp(-0.12, 0.42, v)) : v < 0.74 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.74) / 0.262) ** 2)));
const curveZ = (x: number, v: number): number => 0.055 - 0.95 * x * x - 0.05 * (v - 0.5) ** 2;
/** 방패 겉면의 한 점: u -1~1, v 0(아래)~1(위) */
const skin = (u: number, v: number, off = 0): P3 => { const x = wide(v) * u; return [x, (v - 0.5) * TALL, curveZ(x, v) + off]; };
/** 격자로 면을 짓는다. 앞면은 겉으로, flip 이면 안쪽으로 */
function sheet(nu: number, nv: number, at: (u: number, v: number) => P3, flip = false): THREE.BufferGeometry { const P: number[] = [], ix: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...at(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
/** 자리마다 빛깔을 정한다 */
const tinge = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => RGB): THREE.BufferGeometry => { const A = g.attributes.position, C = g.attributes.color; for (let i = 0; i < A.count; i++) { const c = f(A.getX(i), A.getY(i), A.getZ(i)); C.setXYZ(i, C.getX(i) * c[0], C.getY(i) * c[1], C.getZ(i) * c[2]); } return g; };
/** 방패 거울 속의 저녁: 밑은 땅거미, 아래쪽 3분의 1에 지평선 */
const POOL: Array<[number, RGB]> = [[-0.54, linear(0x33215c)], [-0.2, linear(0x6a3270)], [-0.13, linear(0xffa05a)], [0.02, linear(0xe8603e)], [0.22, linear(0xa8406c)], [0.44, linear(0x5a3a92)], [0.56, linear(0x3a2e78)]];
const LOUVRE = 6, edge = (n: number, off: number, r0 = 0.03): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => { const a = i / n, s = a < 0.5 ? 1 : -1, t = a < 0.5 ? a * 2 : 2 - a * 2; const v = mix(r0, 0.999, Math.sin(t * PI / 2) ** 1.15); return skin(s * 1.0, v, off); });
/** 거울 살: 여섯 장이 지붕의 거울처럼 위아래로 겹치고 저마다 조금씩 기울었다 */
const panes = once(() => { const L: Array<[number, THREE.BufferGeometry]> = []; for (let i = 0; i < LOUVRE; i++) { const a = 0.03 + i * 0.158, b = Math.min(0.985, a + 0.178); L.push([0xffffff, sheet(18, 8, (u, v) => skin((u * 2 - 1) * 0.945, mix(a, b, v), 0.004 + 0.016 * (1 - v)))]); L.push([0x9a8a90, sheet(18, 1, (u, v) => skin((u * 2 - 1) * 0.945, a, -0.002 + 0.022 * v), true)]); } return tinge(dye(L), (_x, y) => blend(POOL, y)); });
const frame = once(() => { const L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], rim = edge(64, 0.004); L.push([0xffffff, sweep([...rim, rim[0]], [[0.0155, 0.0135]], { seg: 150, sec: [[1, 0.2], [0.5, 1], [-0.5, 1], [-1, 0.2], [-0.8, -0.9], [0.8, -0.9]], up: [0, 0, 1], crease: 0.5 })]);
  L.push([0xe8d8d0, sweep(Array.from({ length: 13 }, (_, i) => skin(0, mix(0.02, 0.985, i / 12), 0.022)), [[0.004, 0.004], [0.0125, 0.0085], [0.0125, 0.0085], [0.004, 0.004]], { seg: 40, sec: [[1, 0], [0.4, 1], [-0.4, 1], [-1, 0], [0, -0.6]], up: [0, 0, 1], crease: 0.4 })]);
  for (const s of [1, -1]) for (const v of [0.17, 0.5, 0.8]) L.push([0xffffff, turn([[0, 0.012], [0.009, 0.01], [0.013, 0.002], [0.013, -0.006]], 12, 0.5).rotateX(PI / 2), M(skin(s * 0.99, v, 0.018))]); return tinge(dye(L), (_x, y) => blend([[-0.54, linear(0x7a6aa8)], [0, linear(0xb8907e)], [0.54, linear(0xdcae84)]], y)); });
const rear = once(() => dye([[0x2a1f34, sheet(18, 26, (u, v) => skin(u * 2 - 1, mix(0.012, 0.998, v), -0.008), true)], [0x4a3038, soft(0.05, 0.62, 0.016, 0.006), M([0, 0.02, 0.028])], ...[0.26, -0.24].map((y): [number, THREE.BufferGeometry, THREE.Matrix4] => [0x4a3038, soft(0.36, 0.045, 0.014, 0.005), M([0, y, 0.022])]), [0x6b4636, sweep([[-0.09, 0.05, 0.03], [-0.07, 0.05, -0.042], [0.07, 0.05, -0.042], [0.09, 0.05, 0.03]], [[0.0135, 0.0135]], { seg: 24 })], [0x3a2430, sweep([[0.15, -0.06, 0.02], [0.155, -0.02, -0.07], [0.155, 0.12, -0.07], [0.15, 0.16, 0.02]], [[0.022, 0.004]], { seg: 20, up: [1, 0, 0] })]]));
/** 방패의 빛: 테 안쪽의 가는 줄과 가운데의 반쯤 진 해 */
const lights = once(() => { const half = new THREE.Shape(); half.absarc(0, 0, 0.062, 0, PI, false); half.closePath(); const y = 0.368; return { line: dye([[0xffffff, sweep(edge(64, 0.0225).map(([a, b, c]): P3 => [a * 0.925, b * 0.965, c + 0.004]), [[0.0024, 0.0024]], { seg: 120 })], ...[0.27, 0.205, 0.155].map((w, i): [number, THREE.BufferGeometry] => [0xffffff, sweep(Array.from({ length: 11 }, (_, j) => skin(mix(-w, w, j / 10) * 2.6, y - 0.012 - i * 0.028, 0.027)), [[0.0006, 0.0006], [0.0034, 0.002], [0.0034, 0.002], [0.0006, 0.0006]], { seg: 26, up: [0, 0, 1] })])]), sun: dye([[0xffffff, new THREE.ExtrudeGeometry(half, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 30 }), M(skin(0, y, 0.022))]]) }; });
/** 칼: 손잡이가 0, 날은 +z, 날선 쪽이 +y. 등에는 등불을 거는 갈고리, 끝은 비스듬히 깨진 거울 조각 */
export const EDGE = 0.86;
const falchion = once(() => { const s = new THREE.Shape(([[0.13, 0.026], [0.2, 0.036], [0.42, 0.044], [0.62, 0.064], [0.7, 0.07], [EDGE, -0.026], [0.6, -0.034], [0.36, -0.03], [0.13, -0.028]] as P2[]).map(([z, y]) => new THREE.Vector2(z, y))), L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], slab = (sh: THREE.Shape, d: number, b: number) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b * 0.8, bevelSegments: 2 }).translate(0, 0, -d / 2).rotateY(-PI / 2);
  L.push([0xb9a4b4, slab(s, 0.009, 0.0045)], [0x5c4a68, sweep([[0, -0.012, 0.14], [0, -0.01, 0.4], [0, -0.004, 0.62]], [[0.0098, 0.009], [0.0098, 0.008], [0.007, 0.003]], { seg: 10 })]);
  L.push([0xd8a27c, sweep([[0, -0.03, 0.5], [0, -0.072, 0.56], [0, -0.1, 0.525], [0, -0.094, 0.462], [0, -0.066, 0.452]], [[0.008, 0.01], [0.0075, 0.009], [0.006, 0.0075], [0.0045, 0.006], [0.001, 0.001]], { seg: 24 })]);
  L.push([0xd8a27c, sweep([[0, -0.075, 0.105], [0, -0.03, 0.12], [0, 0.03, 0.12], [0, 0.082, 0.098]], [[0.006, 0.007], [0.0165, 0.0155], [0.0165, 0.0155], [0.006, 0.007]], { seg: 18 })], [0x3a2430, turn([[0.0165, -0.105], [0.0185, -0.05], [0.0175, 0.02], [0.0165, 0.105]], 12).rotateX(PI / 2).scale(0.86, 1.1, 1)], [0xd8a27c, turn([[0, -0.142], [0.018, -0.138], [0.025, -0.122], [0.016, -0.104]], 12, 0.5).rotateX(PI / 2)]); return dye(L); });
const shard = once(() => { const s = new THREE.Shape(([[0.64, 0.062], [0.7, 0.07], [EDGE, -0.026], [0.73, -0.029]] as P2[]).map(([z, y]) => new THREE.Vector2(z, y))); return tinge(dye([[0xffffff, new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.003, bevelSegments: 1 }).translate(0, 0, -0.006).rotateY(-PI / 2)]]), (_x, _y, z) => blend([[0.62, linear(0xffa05a)], [0.74, linear(0xd04a66)], [0.87, linear(0x5a3a92)]], z)); });
const keen = once(() => dye([[0xffffff, sweep([[0, 0.033, 0.16], [0, 0.0415, 0.3], [0, 0.049, 0.44], [0, 0.0665, 0.62]], [[0.0032, 0.0012], [0.0036, 0.0026], [0.0036, 0.0028], [0.002, 0.001]], { seg: 26, up: [1, 0, 0] })]]));

/** 방패의 자리: 가운데(x,y,z), 보는 쪽 yaw(왼쪽 +), 뒤로 눕힘 lean, 기욺 roll */
interface Wall { x: number; y: number; z: number; yaw: number; lean: number; roll: number }
const KEYS = ['x', 'y', 'z', 'yaw', 'lean', 'roll'] as const, to = (s: Wall, v: Partial<Wall>, k: number): void => { if (k > 0) for (const q of KEYS) if (v[q] !== undefined) s[q] += (v[q]! - s[q]) * k; };
interface Play { gun?: (t: number, G: Pose) => void; wall?: (t: number, s: Wall) => void; hand?: (t: number, A: Arms) => void; /** 발이 땅을 놓는 정도 */ free?: (t: number) => number; /** 가슴과 갑옷이 더 타오르는 정도 */ flare?: (t: number) => number }
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { const h = a.heat; if (h) a.heat = (t) => { const v = h(t); return v > 1 ? 1 + (v - 1) * 0.3 : v; }; PLAYS.set(a, s); return a; }; // 빛이 하얗게 날아가지 않도록 달아오름을 눌러 둔다
const STAND: [P3, P3, P3] = [[-0.33, 0.86, 0.09], [-0.1, -0.5, 0.86], [0.05, -0.86, -0.5]], WALK: [P3, P3, P3] = [[-0.33, 0.9, 0.12], [-0.06, -0.3, 0.95], [0.05, -0.95, -0.3]], REST: Wall = { x: 0.43, y: 0.74, z: 0.12, yaw: 1.12, lean: 0.03, roll: 0 };

function duskGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, live = doll.live, bin: Array<{ dispose(): void }> = [], P = (o: Look): THREE.MeshStandardMaterial => { const m = paint(o, live); bin.push(m); return m; }, arms = new Arms(doll, fig), feet = new Feet(doll, fig), pace = new Pace(), held = new Held(doll, fig, arms, { at: [0, 0, 0], f: [0.05, 1, 0.1], n: [-1, 0.05, 0] }, { at: [0, 0, -0.1], f: [0, 1, 0], n: [1, 0, 0] }), G = held.want;
  const mirror = P({ color: 0xffffff, kind: 'steel', metal: 0.35, rough: 0.14, freq: 12, bump: 0.2, coat: 1 }), rimM = P({ color: 0xffffff, kind: 'steel', metal: 0.75, rough: 0.3, freq: 44, bump: 0.8 }), wood = P({ color: 0xffffff, kind: 'hide', rough: 0.7, freq: 90, bump: 1 }), steel = P({ color: 0xffffff, kind: 'steel', metal: 0.72, rough: 0.28, freq: 46, bump: 0.8, coat: 0.4 }), line = P({ color: 0xff8a30, kind: 'glow', glow: 1.5, pulse: 0.1 }), disc = P({ color: HEART, kind: 'glow', glow: 2.2, pulse: 0.12 }), blade = P({ color: 0xff8a30, kind: 'glow', glow: 1.4, pulse: 0.1 });
  const put = (o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material): void => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; o.add(q); }, shield = new THREE.Group(), L = lights(); put(shield, panes(), mirror); put(shield, frame(), rimM); put(shield, rear(), wood); put(shield, L.line, line); put(shield, L.sun, disc); root.add(shield); root.userData.shield = shield; root.userData.blade = held.o; put(held.o, falchion(), steel); put(held.o, shard(), mirror); put(held.o, keen(), blade);
  // 몸에 구운 빛 가운데 노을에 따라 물들 것들
  const mats = doll.mesh.material as THREE.MeshStandardMaterial[], hex = (m: THREE.MeshStandardMaterial) => m.emissive?.getHex(), tiers = SEAM.map((c) => mats.find((m) => hex(m) === c)), heart = mats.find((m) => hex(m) === HEART); mats[0]?.addEventListener('dispose', () => { for (const b of bin) b.dispose(); });
  const now: Wall = { ...REST }, W: Wall = { ...REST }, vel: Wall = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0 }, q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), bar = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), hk = fig.at('hand_l').distanceTo(fig.at('middle_01_l')) / 0.0954 || 1;
  let T = 0, ph = 0, glow = 0, first = true, fight = 9;
  return (act, at, dead, dt) => {
    T += dt; const v = pace.step(root, dt), go = ramp(0.2, 1.1, v), D = dead >= 0 ? PLAYS.get(fall) : act ? PLAYS.get(act) : undefined, t = dead >= 0 ? dead : at, sw = act?.sway?.(at), k = root.scale.x, h = Math.min(dt, 0.05); ph += dt * v * 3.1; if (act && dead < 0) fight = 0; else fight += dt; const hot = dead >= 0 ? 0 : 1 - ramp(2.4, 3.4, fight);
    feet.ground = root.position.y - (sw?.up ?? 0) * k; feet.step(dt, act && dead < 0 ? (1 - go) * (1 - Math.min(1, D?.free?.(t) ?? 0)) : 0); arms.begin();
    // 칼: 서 있을 때는 낮게 늘어뜨리고, 걸을 때는 걸음에 맞춰 조금 흔든다
    G.set([STAND[0][0], STAND[0][1] + 0.003 * Math.sin(T * 1.5), STAND[0][2]], STAND[1], STAND[2]); G.l = 0; if (go > 0) G.to([WALK[0][0], WALK[0][1] + 0.01 * Math.sin(ph * 2), WALK[0][2] + 0.05 * Math.sin(ph)], [WALK[1][0], WALK[1][1] + 0.06 * Math.sin(ph), WALK[1][2]], go, WALK[2], 0); D?.gun?.(t, G); held.step(dt, D ? 45 : 11); doll.grasp?.(1);
    // 방패: 왼쪽 옆에 세워 들고, 싸울 때는 조금 앞으로 당긴다. 얼굴은 가리지 않는다
    Object.assign(W, REST); W.y += 0.003 * Math.sin(T * 1.5 + 0.6); to(W, { x: 0.38, z: 0.27, yaw: 0.74, y: 0.8 }, hot * (1 - go)); to(W, { x: 0.43, y: 0.79 + 0.014 * Math.sin(ph * 2), z: 0.13 - 0.03 * Math.sin(ph), yaw: 1.12 - 0.22 * hot, lean: 0.05, roll: 0.02 * Math.sin(ph) }, go); D?.wall?.(t, W);
    if (h > 0) { const st = D?.wall ? 900 : 170, dm = 2 * Math.sqrt(st) * 0.88; for (const c of KEYS) for (let i = 0; i < 3; i++) { vel[c] += ((W[c] - now[c]) * st - vel[c] * dm) * h / 3; now[c] += vel[c] * h / 3; } } if (first) { Object.assign(now, W); first = false; }
    p.set(now.x, now.y, now.z); q.setFromEuler(e.set(-now.lean, now.yaw, now.roll, 'YXZ')); bar.set(0, 0.05, -0.036).applyQuaternion(q).add(p); f.set(-0.95, 0.14, 0.02).applyQuaternion(q); n.set(0, 0, -1).applyQuaternion(q); w.copy(bar).addScaledVector(f, -0.087 * hk).addScaledVector(n, -0.023 * hk); const hold = dead >= 0 ? 1 - ramp(0.5, 0.8, dead) : 1; arms.put(1, w, f, n, hold); D?.hand?.(t, arms); arms.step(dt, 60);
    // 팔이 다 닿지 않거나 한 박자 늦어도 칼자루는 늘 손안에 있다
    { const r = ramp(0.5, 1, held.now.r); if (r > 0) { arms.wrist(0, u).sub(arms.want[0].p).multiplyScalar(r); const E = held.o.matrix.elements; E[12] += u.x; E[13] += u.y; E[14] += u.z; } }
    if (hold > 0.98) { arms.wrist(1, u).sub(w); if (u.length() > 0.004) p.add(u); } shield.position.copy(p); shield.quaternion.copy(q);
    // 노을: 아래층부터 켜지며 주황에서 보라로
    glow += (((root.userData.dusk as number | undefined) ?? 0) - glow) * (1 - Math.exp(-dt * 5)); const full = ramp(0.96, 1, glow), beat = 1 + full * 0.22 * Math.sin(T * 5.2), flare = D?.flare?.(t) ?? 0; tiers.forEach((m, i) => { if (!m) return; const up = ramp(i / 6 - 0.04, i / 6 + 0.2, glow); glowOf(Math.min(1, up * glow * 1.05), m.emissive); m.emissiveIntensity = (0.16 + 1.5 * up + 0.5 * full + 0.5 * flare) * beat; });
    if (heart) { heart.emissive.copy(TMP.set(HEART)).lerp(glowOf(glow, TMP.clone()), 0.45 * glow); heart.emissiveIntensity = (1.25 + 0.2 * glow + 0.25 * flare) * beat; } glowOf(glow, line.emissive); line.emissiveIntensity = (0.7 + 0.9 * glow + 0.5 * flare) * beat; blade.emissive.copy(line.emissive); blade.emissiveIntensity = (0.5 + 1.0 * glow + 0.5 * flare) * beat; disc.emissive.copy(TMP.set(HEART)).lerp(line.emissive, 0.4 * glow); disc.emissiveIntensity = (1.15 + 0.2 * glow + 0.4 * flare) * beat;
  };
}

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 왼발을 내디뎌 낮게 버틴다 */
const brace = (a: number): Bend => ({ thigh_l: [-0.6 * a, 0, 0.04 * a], calf_l: [0.72 * a, 0, 0], foot_l: [-0.12 * a, 0, 0], thigh_r: [0.26 * a, -0.14 * a, -0.05 * a], calf_r: [0.32 * a, 0, 0], foot_r: [-0.5 * a, 0, 0] }) as Bend;
const twist = (y: number, lean = 0): Bend => ({ spine_01: [lean, y * 0.6, 0], spine_02: [lean, y, 0], spine_03: [lean, y * 1.1, 0], Head: [-lean * 1.6, -y * 2.1, 0] }) as Bend;
const S0 = STAND;
/** 내려 베기: 어깨 너머로 들었다가 왼발을 디디며 비스듬히 내리찍는다 */
const chop: Act = play({ keys: [[0, 'idle', 0.2], [0.94, 'idle', 1.1]], hit: 0.25, trail: [[0.15, 0.34]], heat: (t) => 1 + 0.8 * bell(0.26, 0.08, t), sway: (t) => { const a = hump(0, 0.13, 0.17, 0.25, t), b = hump(0.16, 0.26, 0.42, 0.88, t); return { fwd: -0.05 * a + 0.17 * b, up: 0.02 * a - 0.09 * b, pitch: -0.04 * a + 0.07 * b }; }, bend: (t) => { const a = hump(0, 0.13, 0.17, 0.26, t), b = hump(0.16, 0.26, 0.44, 0.9, t); return { ...brace(b), ...twist(-0.26 * a + 0.24 * b, -0.06 * a + 0.09 * b) } as Bend; } },
  { gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.13, [-0.34, 1.56, -0.08], [-0.1, 0.75, -0.66], [-0.1, 0.66, 0.75], 0], [0.2, [-0.24, 1.5, 0.3], [0.1, 0.62, 0.78], [0, -0.78, 0.62], 0], [0.27, [-0.08, 1.02, 0.5], [0.34, -0.5, 0.8], [-0.2, -0.8, -0.5], 0], [0.42, [0.0, 0.86, 0.46], [0.5, -0.66, 0.56], [-0.3, -0.6, -0.7], 0], [0.92, ...S0, 0]], 0.05, 0.62, 0.92), wall: (t, s) => to(s, { x: 0.44, z: 0.1, yaw: 1.15, y: 0.84 }, hump(0.05, 0.22, 0.5, 0.9, t)) });
/** 되돌려 베기: 왼쪽 허리에서 오른쪽으로 넓게 가르고, 마지막에 방패 모서리로 민다 */
const cross: Act = play({ keys: [[0, 'idle', 1.2], [0.98, 'idle', 2.1]], hit: 0.26, trail: [[0.14, 0.38]], heat: (t) => 1 + 0.8 * bell(0.27, 0.08, t), sway: (t) => ({ fwd: 0.1 * hump(0.12, 0.27, 0.44, 0.9, t), up: -0.07 * hump(0.02, 0.2, 0.42, 0.9, t) }), bend: (t) => { const a = hump(0, 0.13, 0.17, 0.27, t), b = hump(0.16, 0.3, 0.46, 0.92, t); return { ...squat(0.2 * a + 0.22 * b), ...twist(0.3 * a - 0.28 * b, 0.05 * b) } as Bend; } },
  { gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.13, [0.02, 1.12, 0.36], [0.86, 0.1, 0.44], [0.4, 0.1, -0.9], 0], [0.21, [-0.1, 1.12, 0.48], [0.55, 0.02, 0.84], [-0.84, 0, 0.55], 0], [0.29, [-0.32, 1.1, 0.38], [-0.4, -0.02, 0.92], [-0.92, 0, -0.4], 0], [0.42, [-0.46, 1.04, 0.12], [-0.92, -0.12, 0.3], [-0.3, 0, -0.95], 0], [0.96, ...S0, 0]], 0.05, 0.64, 0.96), wall: (t, s) => { to(s, { x: 0.46, z: 0.06, yaw: 1.3, y: 0.82 }, hump(0, 0.12, 0.2, 0.34, t)); to(s, { x: 0.28, z: 0.36, yaw: 0.45, y: 0.86 }, hump(0.24, 0.42, 0.55, 0.94, t)); } });

/** 거울 돌진: 방패를 얼굴 아래까지 당겨 세우고 어깨로 밀며 내달린다. up 이면 멈춘 자리에서 방패를 치켜들어 빛을 쏟는다 */
const rush = (up: boolean): Act => { const e = up ? 0.46 : 0.36, end = up ? 1.35 : 0.98, stop = (t: number) => hump(e - 0.04, e + 0.05, e + (up ? 0.4 : 0.16), end - 0.05, t), run = (t: number) => hump(0, 0.07, e - 0.02, e + 0.08, t);
  return play({ whole: true, keys: [[0, 'idle', 0], [0.07, 'sprint', 0.12], [e, 'sprint', 0.12 + e * 1.25], [e + 0.12, 'idle', 0], [end, 'idle', 0.7]], heat: (t) => 1 + (up ? 2.4 : 1) * hump(0, 0.1, e + 0.2, end, t), firm: (t) => 0.35 * run(t), sway: (t) => ({ up: -0.08 * run(t) - 0.13 * stop(t), fwd: 0.05 * run(t) + 0.1 * stop(t), pitch: 0.2 * run(t) + (up ? -0.02 : 0.06) * stop(t) }),
    bend: (t) => { const a = run(t), b = stop(t), k = up ? hump(e + 0.02, e + 0.12, e + 0.36, end - 0.1, t) : 0; return { ...brace(b), spine_01: [0.06 * a + 0.05 * b, -0.1 * a, 0], spine_02: [0.08 * a + 0.05 * b - 0.08 * k, -0.14 * a - 0.08 * b, 0], spine_03: [0.08 * a - 0.08 * k, -0.16 * a - 0.08 * b, 0], Head: [-0.24 * a - 0.04 * b, 0.36 * a + 0.16 * b, 0] } as Bend; } },
    { free: run, flare: (t) => (up ? hump(0.1, e, e + 0.25, end, t) : 0.3 * hump(0, 0.1, e, end, t)), wall: (t, s) => { to(s, { x: 0.12, y: 0.84, z: 0.5, yaw: 0.02, lean: -0.12, roll: 0 }, hump(-0.01, 0.07, e, e + 0.18, t)); to(s, up ? { x: 0.08, y: 0.92, z: 0.6, yaw: -0.02, lean: 0.16 } : { x: 0.12, y: 0.86, z: 0.62, yaw: 0, lean: -0.05 }, stop(t)); }, gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.1, [-0.4, 1.0, -0.16], [-0.3, -0.1, -0.95], [0, -1, 0.1], 0], [e, [-0.4, 1.0, -0.16], [-0.3, -0.1, -0.95], [0, -1, 0.1], 0], [e + 0.16, [-0.4, 0.9, 0.06], [-0.4, -0.3, 0.86], [0, -0.9, -0.3], 0], [end, ...S0, 0]], 0.05, end - 0.4, end) }); };
/** 저녁 훑기: 무릎을 깊이 굽혀 왼쪽 뒤에서 오른쪽 뒤까지 땅을 스치듯 쓸어 낸다 */
const scythe: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.0, 'idle', 0.9]], trail: [[0.1, 0.42]], heat: (t) => 1 + 1.4 * bell(0.24, 0.12, t), firm: (t) => 0.6 * hump(0, 0.1, 0.44, 0.8, t), sway: (t) => ({ up: -0.24 * hump(0, 0.14, 0.44, 0.9, t), fwd: 0.08 * hump(0.1, 0.24, 0.44, 0.88, t), pitch: 0.05 * hump(0.1, 0.24, 0.44, 0.88, t) }), bend: (t) => { const s = hump(0, 0.14, 0.46, 0.92, t), a = hump(0, 0.12, 0.15, 0.26, t), b = hump(0.15, 0.32, 0.46, 0.92, t); return { thigh_l: [-0.95 * s, 0, 0.16 * s], calf_l: [1.15 * s, 0, 0], foot_l: [-0.2 * s, 0, 0], thigh_r: [-0.25 * s, 0, -0.2 * s], calf_r: [1.0 * s, 0, 0], foot_r: [-0.5 * s, 0, 0], ...twist(0.32 * a - 0.32 * b, 0.13 * s) } as Bend; } },
  { flare: (t) => 0.4 * bell(0.24, 0.12, t), gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.12, [0.06, 0.86, 0.36], [0.9, -0.36, 0.16], [0.16, 0, -0.98], 0], [0.19, [-0.02, 0.78, 0.5], [0.62, -0.4, 0.68], [-0.74, 0, 0.66], 0], [0.26, [-0.24, 0.74, 0.5], [-0.14, -0.42, 0.9], [-0.98, 0, -0.14], 0], [0.36, [-0.48, 0.78, 0.2], [-0.88, -0.36, 0.3], [-0.3, 0, -0.95], 0], [0.48, [-0.5, 0.82, 0.02], [-0.9, -0.3, -0.3], [0.3, 0, -0.95], 0], [0.98, ...S0, 0]], 0.05, 0.64, 0.98), wall: (t, s) => { to(s, { x: 0.52, y: 0.9, z: -0.02, yaw: 1.5, lean: 0.1 }, hump(0, 0.12, 0.3, 0.6, t)); to(s, { x: 0.4, y: 0.86, z: 0.3, yaw: 0.8 }, hump(0.3, 0.5, 0.6, 0.96, t)); } });
/** 노을의 훑기: 낮게 앉아 온몸으로 한 바퀴를 돌고, 멈추며 칼등을 땅에 끌어 물결을 민다 */
const whirl: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.25, 'idle', 1.1]], trail: [[0.1, 0.52]], heat: (t) => 1.2 + 2.4 * hump(0.08, 0.24, 0.6, 1.2, t), firm: (t) => 0.8 * hump(0.04, 0.12, 0.5, 0.75, t), sway: (t) => ({ yaw: -TAU * ramp(0.1, 0.5, t) * (t < 0.7 ? 1 : 0), up: -0.26 * hump(0, 0.14, 0.62, 1.12, t), pitch: 0.05 * hump(0.4, 0.52, 0.66, 1.1, t) }), bend: (t) => { const s = hump(0, 0.14, 0.64, 1.14, t), a = hump(0, 0.1, 0.14, 0.3, t), b = hump(0.4, 0.54, 0.7, 1.16, t); return { thigh_l: [-0.8 * s, 0, 0.2 * s], calf_l: [1.1 * s, 0, 0], foot_l: [-0.3 * s, 0, 0], thigh_r: [-0.5 * s, 0, -0.22 * s], calf_r: [1.0 * s, 0, 0], foot_r: [-0.42 * s, 0, 0], ...twist(0.24 * a - 0.14 * b, 0.12 * s) } as Bend; } },
  { free: (t) => hump(0.06, 0.12, 0.48, 0.56, t), flare: (t) => hump(0.05, 0.2, 0.6, 1.2, t), gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.11, [-0.1, 0.82, 0.42], [0.7, -0.32, 0.6], [-0.6, 0, 0.7], 0], [0.22, [-0.46, 0.82, 0.24], [-0.9, -0.3, 0.3], [-0.3, 0, -0.95], 0], [0.5, [-0.46, 0.82, 0.22], [-0.9, -0.32, 0.28], [-0.3, 0, -0.95], 0], [0.72, [-0.44, 0.78, 0.26], [-0.7, -0.5, 0.5], [-0.5, 0, -0.8], 0], [1.22, ...S0, 0]], 0.05, 0.86, 1.22), wall: (t, s) => to(s, { x: 0.5, y: 0.92, z: 0.05, yaw: 1.4, lean: 0.16 }, hump(0, 0.14, 0.56, 1.0, t)) });
/** 마지막 빛: 방패와 칼을 가슴의 해 앞에 모았다가 두 팔을 벌려 빛을 나눈다. up 이면 더 높고 크게 편다 */
const share = (up: boolean): Act => { const c = 0.2, o = 0.36, z = up ? 0.95 : 0.7, end = up ? 1.35 : 1.06; return play({ keys: [[0, 'idle', 0], [end, 'idle', 1.1]], heat: (t) => 1 + (up ? 3 : 1.8) * hump(0.05, o, z, end, t), sway: (t) => ({ up: -0.07 * hump(0, c, c + 0.04, o, t) + 0.035 * hump(c, o + 0.06, z, end, t) }), bend: (t) => { const a = hump(0, c, c + 0.03, o + 0.02, t), b = hump(c, o + 0.06, z, end, t); return { ...squat(0.2 * a), spine_01: [0.07 * a - 0.05 * b, 0, 0], spine_02: [0.1 * a - 0.08 * b, 0, 0], spine_03: [0.1 * a - 0.09 * b, 0, 0], Head: [0.16 * a - 0.08 * b, 0, 0] } as Bend; } },
  { flare: (t) => hump(0.08, o, z, end, t), wall: (t, s) => { to(s, { x: 0.2, y: 0.84, z: 0.42, yaw: 0.28, lean: 0.06 }, hump(0, c - 0.02, c + 0.05, o + 0.04, t)); to(s, up ? { x: 0.62, y: 1.24, z: 0.22, yaw: 1.0, lean: 0.34, roll: -0.12 } : { x: 0.6, y: 0.98, z: 0.2, yaw: 1.05, lean: 0.2, roll: -0.08 }, hump(c, o + 0.05, z, end, t)); }, gun: (t, G) => path(t, G, [[0, ...S0, 0], [c, [-0.27, 1.02, 0.36], [-0.3, 0.92, 0.14], [0, -0.14, 0.98], 0], [o + 0.05, up ? [-0.62, 1.32, 0.16] : [-0.6, 1.08, 0.18], up ? [-0.5, 0.82, 0.2] : [-0.66, 0.62, 0.3], [0, -0.2, 0.96], 0], [z, up ? [-0.62, 1.32, 0.16] : [-0.6, 1.08, 0.18], up ? [-0.5, 0.82, 0.2] : [-0.66, 0.62, 0.3], [0, -0.2, 0.96], 0], [end, ...S0, 0]], 0.05, end - 0.36, end) }); };
/** 일몰: 방패를 하늘로 들어 해를 받아 걸고, 천천히 끌어내려 땅에 박는다. 칼은 뒤로 낮게 늘어뜨린다 */
const setting: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.9, 'idle', 1.6]], heat: (t) => 1.4 + 3 * hump(0.05, 0.4, 1.3, 1.85, t), sway: (t) => { const a = hump(0.02, 0.26, 0.46, 0.68, t), b = hump(0.5, 0.7, 1.4, 1.84, t); return { up: 0.04 * a - 0.2 * b, fwd: 0.06 * b, pitch: -0.05 * a + 0.06 * b }; }, bend: (t) => { const a = hump(0.02, 0.26, 0.46, 0.68, t), b = hump(0.5, 0.7, 1.4, 1.86, t); return { ...brace(1.25 * b), spine_01: [-0.08 * a + 0.05 * b, 0, 0], spine_02: [-0.11 * a + 0.07 * b, 0.08 * a, 0], spine_03: [-0.12 * a + 0.07 * b, 0.1 * a, 0], Head: [-0.3 * a - 0.12 * b, 0, 0] } as Bend; } },
  { flare: (t) => hump(0.05, 0.35, 1.3, 1.85, t), wall: (t, s) => { to(s, { x: 0.26, y: 1.62, z: 0.42, yaw: 0.05, lean: 0.92, roll: 0 }, hump(0.0, 0.27, 0.46, 0.7, t)); to(s, { x: 0.12, y: 0.77, z: 0.6, yaw: 0, lean: 0.1 }, hump(0.5, 0.68, 1.42, 1.86, t)); }, gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.28, [-0.42, 0.98, 0.0], [-0.3, -0.55, 0.78], [0, -0.8, -0.5], 0], [0.5, [-0.42, 0.98, 0.0], [-0.3, -0.55, 0.78], [0, -0.8, -0.5], 0], [0.72, [-0.46, 0.9, -0.1], [-0.55, -0.3, -0.75], [0, -0.9, 0.3], 0], [1.4, [-0.46, 0.9, -0.1], [-0.55, -0.3, -0.75], [0, -0.9, 0.3], 0], [1.88, ...S0, 0]], 0.08, 1.45, 1.88) });
/** 쓰러짐: 가슴의 빛이 가물거리고 무릎을 꿇은 뒤, 방패가 먼저 넘어지고 몸이 눕는다 */
const fall: Act = { keys: [[0, 'death', 0], [0.55, 'death', 0.5], [1.8, 'death', 2.0], [2.3, 'death', 2.38]], heat: (t) => 1.2 * (0.7 + 0.3 * Math.sin(t * 19)) * ramp(2.1, 0.5, t) + 0.04, bend: (t) => { const a = hump(0, 0.2, 0.36, 0.85, t), b = ramp(1.0, 1.7, t); return { spine_02: [0.12 * a, 0, 0], spine_03: [0.14 * a, 0, 0], Head: [0.2 * a, 0.25 * b, 0] } as Bend; } };
play(fall, { gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.3, [-0.36, 0.8, 0.26], [-0.1, -0.7, 0.7], [0, -0.7, -0.7], 0, 1], [0.5, [-0.44, 0.62, 0.34], [-0.2, -0.5, 0.84], [0, -0.8, -0.5], 0, 0], [0.74, [-0.56, 0.07, 0.4], [-0.35, 0, 0.94], [-0.94, 0.04, -0.35], 0, 0], [0.84, [-0.58, 0.09, 0.41], [-0.36, 0.03, 0.93], [-0.93, 0.04, -0.36], 0, 0], [0.96, [-0.59, 0.05, 0.42], [-0.38, 0, 0.92], [-0.92, 0.02, -0.38], 0, 0], [9, [-0.59, 0.05, 0.42], [-0.38, 0, 0.92], [-0.92, 0.02, -0.38], 0, 0]], 0.05, 8, 9),
  wall: (t, s) => { to(s, { x: 0.5, y: 0.6, z: 0.28, yaw: 0.9, lean: 0.1 }, ramp(0.1, 0.45, t)); to(s, { x: 0.78, y: 0.1, z: 0.4, yaw: 0.9, lean: 1.5 }, ramp(0.55, 1.0, t)); to(s, { y: 0.16, lean: 1.42 }, hump(1.0, 1.08, 1.1, 1.24, t)); } });

export const vesperMoves: Moves = {
  // 무겁고 고른 걸음: 디딜 때마다 눌리지만 허리와 고개는 곧다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.05, heft: 0.7, lean: 0.03, poise: 0.86, gear: duskGear,
  gait: (ph) => { const s = Math.sin(ph * TAU), d = 0.5 + 0.5 * Math.cos(ph * TAU * 2); return { up: -0.012 * d, bend: { spine_01: [-0.03, 0, 0], spine_02: [-0.04, -0.04 * s, 0.025 * s], spine_03: [-0.04, -0.04 * s, 0.02 * s], Head: [-0.01 - 0.015 * d, 0.07 * s, -0.03 * s] } }; },
  attacks: [chop, press(cross, 0.7)], casts: { vp_charge: rush(false), vp_charge2: rush(true), vp_sweep: scythe, vp_sweep2: whirl, mech_vesper: share(false), mech_vesper2: share(true), ult: setting }, death: fall,
  clothLooks: [{ color: 0xffffff, kind: 'cloth', rough: 0.86, freq: 190, bump: 1.3 }],
  cloth: [
    // 등의 망토: 어깨의 그을린 주황에서 밑단의 짙은 보라로 저문다. 허리 앞뒤의 자락도 같은 빛
    { bone: 'spine_03', look: 0, len: 1.08, rows: 11, flare: 1.5, stiff: 0.32, wind: 0.7, cling: 0.85, back: 0.02, pleat: [6, 0.02], drop: [0, -1, -0.12], dye: [0xb4502c, 0x33225e], hem: (u) => 0.96 + 0.04 * Math.cos((u - 0.5) * PI * 2), top: [[-0.215, 1.5, -0.105], [-0.15, 1.515, -0.2], [-0.052, 1.522, -0.243], [0.052, 1.522, -0.243], [0.15, 1.515, -0.2], [0.215, 1.5, -0.105]] },
    { bone: 'pelvis', look: 0, len: 0.52, rows: 6, flare: 1.12, stiff: 1.1, wind: 0.35, cling: 0.9, pleat: [2, 0.008], drop: [0, -1, 0.05], dye: [0x8a3a44, 0x3a2868], hem: (u) => 1 - 0.3 * Math.abs(u - 0.5) ** 1.2 * 2, top: [[-0.095, 1.0, 0.178], [-0.05, 0.996, 0.2], [0, 0.995, 0.206], [0.05, 0.996, 0.2], [0.095, 1.0, 0.178]] },
    { bone: 'pelvis', look: 0, len: 0.56, rows: 6, flare: 1.22, stiff: 0.9, wind: 0.4, cling: 0.9, pleat: [3, 0.01], drop: [0, -1, -0.06], dye: [0x8a3a44, 0x3a2868], top: [[0.13, 0.955, -0.15], [0.045, 0.96, -0.185], [-0.045, 0.96, -0.185], [-0.13, 0.955, -0.15]] },
  ],
};
/** 귀환 자세 (home.ts): 방패를 땅에 세워 기울여 마지막 볕을 받고, 등이 다 켜지면 칼을 내려 인사하듯 고개를 숙인다 */
export const vesperHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.6]], heat: (t) => 1 + 1.6 * ramp(0.8, 3, t), bend: (t) => { const a = ramp(0.2, 0.9, t), b = ramp(3.5, 4.1, t); return { spine_01: [-0.02 * a, 0.1 * a, 0], spine_02: [-0.04 * a + 0.06 * b, 0.12 * a, 0], spine_03: [-0.04 * a + 0.06 * b, 0.1 * a, 0], Head: [-0.12 * a * (1 - b) + 0.24 * b, 0.1 * a, 0] } as Bend; } },
  { flare: (t) => 0.7 * ramp(0.8, 3.2, t), wall: (t, s) => { to(s, { x: 0.36, y: 0.86, z: 0.42, yaw: 0.2, lean: 0.3 }, ramp(0.1, 0.7, t)); to(s, { yaw: 0.2 + 0.75 * Math.sin((t - 1.0) * 1.3) * hump(1.0, 1.3, 3.0, 3.5, t), lean: 0.24 }, ramp(0.9, 1.2, t)); }, gun: (t, G) => path(t, G, [[0, ...S0, 0], [0.8, [-0.36, 0.95, 0.12], [-0.12, -0.62, 0.78], [0, -0.78, -0.62], 0], [3.4, [-0.36, 0.95, 0.12], [-0.12, -0.62, 0.78], [0, -0.78, -0.62], 0], [4.1, [-0.32, 1.12, 0.3], [-0.3, 0.94, -0.05], [0, 0.1, 0.99], 0], [9, [-0.32, 1.12, 0.3], [-0.3, 0.94, -0.05], [0, 0.1, 0.99], 0]], 0.2, 8, 9) });
