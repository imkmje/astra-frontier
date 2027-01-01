/**
 * 마르타: 격벽지기. 짧고 헝클어진 잿빛 머리의 쉰여덟 살 정비장. 짙은 작업복에 올 풀린 선 깃, 오른쪽 어깨에만 닳은 쇠 어깨판, 가슴에 푸른 불 넷이 켜진 멜빵.
 * 왼팔에는 이주선에서 뜯겨 나온 문짝, 오른손에는 큰 렌치. 둘 다 몸에 굽지 않고 따로 움직인다 (doorGear).
 * 펼친 격벽은 bulkhead().
 */
import { press } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { slab } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { bell, browsOf, carve, crease, hairline, headOf, hugOf, hump, itemsOf, lockGeo, mix, pelt, rnd, scalp, skullOf, smile, spot, squat, stick, strap, womanly, type Crease, type P3 } from './lady';
import type { Prop } from './logan';
import { paint, type Look } from './paint';
import { propLag } from './shade';
import type { Shape } from './physique';
import { Arms, clasp, dye, Feet, flashOf, liveOf, once, Pace, tiny } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

/** 쉰여덟의 얼굴: 넓고 다부진 턱, 곧은 입, 무겁게 내려앉은 눈꺼풀, 처진 볼살. 눈썹 안쪽은 찌푸리지 않고 편안하다 */
const face = () => carve((p, g, fr, lip) => {
  womanly(0.2)(p, g, fr, lip * 0.2); smile(0.42)(p, g, fr, lip);
  p.z += fr * (0.001 * g(0.03, 0.02, 0.024, 0.006) - 0.0016 * g(0.05, -0.044, 0.013, 0.017) + 0.001 * g(0.043, -0.024, 0.014, 0.01) + 0.0026 * g(0.036, -0.074, 0.013, 0.013) + 0.0016 * g(0, -0.026, 0.01, 0.018) - 0.0012 * lip + 0.0013 * g(0.03, -0.0165, 0.013, 0.0045));
  { const fx = 0.013, fy = -0.034, u = Math.min(1, Math.max(0, ((p.x - 0.017) * fx + (p.y + 0.038) * fy) / (fx * fx + fy * fy))); p.z -= 0.0021 * Math.exp(-((Math.hypot(p.x - 0.017 - fx * u, p.y + 0.038 - fy * u) / 0.0042) ** 2)) * ramp(0, 0.012, p.z); }
  p.y -= fr * (0.0017 * g(0.027, 0.0072, 0.016, 0.0046) + 0.0004 * g(0.047, 0.01, 0.011, 0.008) - 0.0008 * g(0.0288, -0.0085, 0.013, 0.004) + 0.0004 * g(0.024, -0.064, 0.009, 0.007)); p.x *= (1 - 0.01 * ramp(0.02, -0.03, p.y)) * (1 + 0.115 * ramp(-0.03, -0.072, p.y)) * ramp(-0.125, -0.1, p.y);
});
/** 이마·미간·눈가·팔자·입가의 주름 */
const LINES: Crease[] = [
  { p: [[-0.036, 0.034], [-0.018, 0.0375], [0, 0.0365], [0.02, 0.038], [0.039, 0.0335]], w: 0.0015, d: 0.0009 }, { p: [[-0.03, 0.045], [-0.01, 0.0475], [0.012, 0.0465], [0.033, 0.0455]], w: 0.0015, d: 0.0008 }, { p: [[-0.02, 0.055], [0.004, 0.0565], [0.024, 0.0545]], w: 0.0014, d: 0.0005 },
  { p: [[0.0058, 0.012], [0.007, 0.019], [0.0062, 0.026]], w: 0.0013, d: 0.0006, both: true }, { p: [[0.0145, -0.0135], [0.022, -0.0205], [0.033, -0.0225], [0.042, -0.019]], w: 0.0015, d: 0.0008, both: true },
  { p: [[0.0505, 0.0015], [0.057, 0.0035], [0.064, 0.0085]], w: 0.0011, d: 0.0006, both: true }, { p: [[0.0505, -0.0015], [0.058, -0.0025], [0.065, -0.001]], w: 0.0011, d: 0.0007, both: true }, { p: [[0.0495, -0.0045], [0.056, -0.0085], [0.062, -0.01]], w: 0.0011, d: 0.0006, both: true },
  { p: [[0.016, -0.036], [0.0225, -0.046], [0.0285, -0.058], [0.031, -0.07]], w: 0.0018, d: 0.0014, both: true }, { p: [[0.0265, -0.065], [0.0275, -0.074], [0.0265, -0.082]], w: 0.0016, d: 0.0005, both: true }, { p: [[0.04, -0.034], [0.0435, -0.046], [0.0435, -0.06]], w: 0.0018, d: 0.0005, both: true },
  { p: [[0.006, -0.0545], [0.0068, -0.058]], w: 0.0009, d: 0.0005, both: true }, { p: [[-0.012, -0.079], [0, -0.0772], [0.012, -0.079]], w: 0.002, d: 0.0007 }];
export const martaShape: Shape = { clavicle: [1.15, 1.1], neck_01: [0.94, 1.08], pelvis: [1, 1.15], spine_01: [0.98, 1.2], spine_02: [0.99, 1.17], spine_03: [1.0, 1.17, 1.12], upperarm: [0.98, 1.11], lowerarm: [1.0, 1.1], hand: [1.04, 1.08], thigh: [0.96, 1.14], calf: [0.96, 1.12], foot: [1.04, 1.08], Head: [1, 0.99] };

/** 고르지 않은 살빛: 볼과 코의 붉은 기, 햇볕에 그은 자리, 검버섯, 눈밑 그늘, 오른뺨의 기름때 */
function mottle(q: THREE.BufferGeometry, at: P3, k: number): void {
  const A = q.attributes.position, C = q.attributes.color; for (let i = 0; i < A.count; i++) {
    const x = A.getX(i) / k, y = (A.getY(i) - at[1]) / k, z = (A.getZ(i) - at[2]) / k, on = ramp(-0.06, -0.01, z), X = Math.abs(x), b = (cx: number, cy: number, u: number, v = u, o = x) => Math.exp(-(((o - cx) / u) ** 2) - ((y - cy) / v) ** 2) * on;
    const n = 0.5 + 0.5 * Math.sin(x * 118 + 1.7 * Math.sin(y * 83)) * Math.sin(y * 131 + 1.3 * Math.sin(x * 77 + z * 60)), red = 0.6 * b(0.04, -0.03, 0.022, 0.017, X) + 0.55 * b(0, -0.03, 0.011, 0.012) + 0.3 * b(0, 0.02, 0.012) + 0.3 * b(0, -0.092, 0.016, 0.01), eye = 0.5 * b(0.03, 0.003, 0.02, 0.0085, X) + 0.34 * b(0.027, -0.0165, 0.015, 0.0055, X);
    const age = 0.2 * (b(0.052, 0.018, 0.0035) + b(-0.056, -0.002, 0.004) + b(-0.047, -0.026, 0.003) + b(0.057, -0.022, 0.0045, 0.003) + b(0.028, 0.05, 0.0035) + b(-0.024, 0.058, 0.004, 0.003) + b(0.045, -0.043, 0.0028)), oil = 0.22 * b(-0.05, -0.05, 0.007, 0.013), lip = b(0, -0.063, 0.027, 0.0075), v = (0.93 + 0.12 * n) * (1 - eye * 0.42) * (1 - age - oil), yel = 0.035 * n * on;
    C.setXYZ(i, Math.min(1.15, C.getX(i) * v * (1 + 0.05 * red)), C.getY(i) * v * (1 - 0.15 * red + 0.1 * lip) * (1 - eye * 0.12 + yel), C.getZ(i) * v * (1 - 0.2 * red + 0.08 * lip) * (1 - eye * 0.06 - yel)); }
}

/* ───────────── 몸 ───────────── */
export function marta(f: Forge, m: Mats): void {
  const navy = m({ color: 0x283043, kind: 'cloth', rough: 0.95, freq: 170, bump: 1.5 }), dark = m({ color: 0x232937, kind: 'cloth', rough: 0.95, freq: 180, bump: 1.4 }), seam = m({ color: 0x4a5263, kind: 'cloth', rough: 0.95, freq: 220, bump: 1 }), web = m({ color: 0x605e41, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.7 }), glove = m({ color: 0x5a4632, kind: 'hide', rough: 0.76, freq: 170, bump: 0.8 }), boot = m({ color: 0x2f2a25, kind: 'hide', rough: 0.66, freq: 120, bump: 0.9 }), sole = m({ color: 0x17181a, kind: 'hide', rough: 0.9, freq: 60, bump: 1 });
  const plate = m({ color: 0x5b5f62, kind: 'steel', metal: 0.6, rough: 0.42, freq: 30, bump: 2.6 }), bare = m({ color: 0xa9aaa6, kind: 'steel', metal: 0.7, rough: 0.36, freq: 40, bump: 1 }), iron = m({ color: 0x33363a, kind: 'steel', metal: 0.6, rough: 0.5, freq: 46, bump: 1.2 }), cyan = m({ color: 0x2fd8d0, kind: 'glow', glow: 1.7 }), amber = m({ color: 0xffa040, kind: 'glow', glow: 2.6 });
  const skin = m({ color: 0xbf8b70, kind: 'stone', rough: 0.58, freq: 150, bump: 0.35 }), hair = m({ color: 0x7d7b75, kind: 'steel', metal: 0, rough: 0.66, freq: 160, bump: 0.8 }), lock = m({ color: 0x4c4a46, kind: 'steel', metal: 0, rough: 0.7, freq: 160, bump: 0.8 }), silver = m({ color: 0xa8a69f, kind: 'steel', metal: 0, rough: 0.6, freq: 160, bump: 0.8 }), brow = m({ color: 0x716a60, kind: 'steel', metal: 0, rough: 0.8, freq: 120, bump: 0.6 }), white = m({ color: 0xd6d1c8, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 1 }), iris = m({ color: 0x7b9186, kind: 'steel', metal: 0, rough: 0.12, freq: 30, bump: 0.1, coat: 1 }), pupil = m({ color: 0x120f0c, kind: 'steel', metal: 0, rough: 0.2, freq: 10, bump: 0 });
  const hand = /hand|thumb|index|middle|ring|pinky/; f.suit(navy, navy, 0.004, (b, p) => !hand.test(b) && !/Head|foot|ball/.test(b) && (!/neck/.test(b) || p.y < 1.45)); f.suit(glove, glove, 0.0022, (b) => hand.test(b));
  const K = new Kit(f), g = f.fig, B = K.body, W = B.mean / 0.133, kk = K.k, n = g.at('neck_01'), H = g.at('Head'), F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]);
  const stud = (x: THREE.Matrix4, bone: string, r = 0.0055, mat: THREE.Material = bare) => f.part(turn([[0, r * 0.75], [r * 0.7, r * 0.55], [r, 0.0005]], 7).rotateX(PI / 2), mat, bone, x);
  const buckle = (X: THREE.Matrix4, w: number, h: number, bone: string, mat: THREE.Material = iron) => { const y = (a: P3) => X.clone().multiply(M(a)); for (const s of [1, -1]) { f.part(soft(0.009, h, 0.008, 0.0025), mat, bone, y([s * w / 2, 0, 0])); f.part(soft(w + 0.008, 0.009, 0.008, 0.0025), mat, bone, y([0, s * h / 2, 0])); } f.part(soft(w, 0.007, 0.006, 0.002), bare, bone, y([0, 0.002, 0.002])); };

  // 작업복: 앞을 여민 두툼한 통옷. 허리에서 부풀어 띠 위로 늘어지고, 가슴에 덮개 주머니 둘
  const pec = (s: number, l: number) => { const a = Math.abs(s) / W, q = l / kk, d = (q - 0.43) / (q < 0.43 ? 0.16 : 0.085); return 0.021 * Math.exp(-(((a - 0.065) / 0.085) ** 2) - d * d) + 0.014 * Math.exp(-((a / 0.05) ** 2) - d * d); }, fold = (s: number, l: number, k: number) => { const q = l * 58 + 1.7 * Math.sin(s * 13 + k * 2.1) + k * 1.3 + 0.8 * Math.sin(l * 21 + k), a = 0.5 + 0.5 * Math.sin(s * 9 - l * 14 + k * 3); return 0.0135 * a * (Math.max(0, Math.sin(q)) ** 3) + 0.003 * Math.sin(l * 31 - s * 24 + k); }, wr = (s: number, l: number) => 0.0028 * Math.sin(l * 64 + s * 13) + 0.0018 * Math.sin(l * 118 - s * 27), top: Axis = { ...B, rad: (t, l) => B.rad(t, l) + pec(t * B.mean, l) };
  const ringOf = (a: number, b: number, k = 14): P2[] => [...Array.from({ length: k + 1 }, (_, i): P2 => [mix(-PI, PI, i / k) * B.mean / W, a]), ...Array.from({ length: k + 1 }, (_, i): P2 => [mix(PI, -PI, i / k) * B.mean / W, b])];
  // 뒤쪽은 등골과 허리의 골을 메워 헐렁하게 떨어뜨린다. 몸매가 비치지 않는 두툼한 일옷
  const flatR = (t: number, l: number) => { const q = PI - Math.abs(t), r0 = B.rad(t, l); if (q > 1.05) return r0; const d = Math.max(B.rad(PI - 0.45, l), B.rad(PI - 0.2, l), B.rad(PI - 0.75, l) * 0.96) + 0.004; return mix(d * (0.93 + 0.07 / Math.max(0.5, Math.cos(q * 0.7))), r0, ramp(0.55, 1.05, q)); }, slack: Axis = { ...B, rad: (t, l) => Math.max(B.rad(t, l), flatR(t, l) + 0.012 * ramp(0.36, 0.2, l / kk) * ramp(2, 2.6, Math.abs(t))) };
  f.plate({ on: slack, mat: navy, th: 0.007, gap: 0.009, cell: 0.018, crease: 2, bulge: (s, l) => 0.016 + 0.014 * ramp(0.2, 0.1, l / kk) * (0.45 + 0.55 * Math.cos(s / B.mean) ** 2) + fold(s, l, 3), out: F(ringOf(0.05, 0.34)).map(([a, b]): P2 => [a + K.back, b]) }); // 이음매는 앞 단추 줄 밑에 둔다
  f.plate({ on: B, mat: navy, bone: 'spine_03', th: 0.0045, gap: 0.0165, cell: 0.016, crease: 2, bulge: (s, l) => pec(s, l) + 0.45 * fold(s, l, 6) * ramp(0.03, 0.09, Math.abs(s)), out: F([[-0.21, 0.31], [-0.1, 0.262], [0, 0.255], [0.1, 0.262], [0.21, 0.31], [0.205, 0.41], [0.17, 0.5], [0.13, 0.572], [0.085, 0.608], [0.04, 0.6], [-0.04, 0.6], [-0.085, 0.608], [-0.13, 0.572], [-0.17, 0.5], [-0.205, 0.41]]), grooves: [{ line: F([[0.12, 0.585], [0.14, 0.49], [0.2, 0.43]]), w: 0.0016, d: 0.004, both: true }] });
  f.plate({ on: top, mat: dark, bone: 'spine_03', th: 0.006, gap: 0.0215, cell: 0.02, bulge: wr, trim: { w: 0.003, h: 0.0012, mat: seam }, out: F([[-0.02, 0.585], [0.02, 0.585], [0.022, 0.45], [0.021, 0.262], [-0.021, 0.262], [-0.022, 0.45]]) }); for (let i = 0; i < 5; i++) stud(stick(top, 0, (0.285 + i * 0.066) * kk, 0.0285), 'spine_03', 0.0058, iron);
  for (const s of [1, -1]) { const q = (x: number) => s * x, o = (p: P2[]) => F(s > 0 ? p : [...p].reverse()); f.plate({ on: top, mat: navy, bone: 'spine_03', th: 0.007, gap: 0.0225, cell: 0.016, bulge: wr, trim: { w: 0.003, h: 0.0012, mat: seam }, out: o([[q(0.095), 0.345], [q(0.168), 0.352], [q(0.17), 0.44], [q(0.098), 0.44]]) }); f.plate({ on: top, mat: dark, bone: 'spine_03', th: 0.006, gap: 0.0305, cell: 0.016, trim: { w: 0.003, h: 0.0012, mat: seam }, out: o([[q(0.094), 0.42], [q(0.133), 0.406], [q(0.172), 0.42], [q(0.172), 0.455], [q(0.094), 0.455]]) }); stud(stick(top, s * 0.133 * W / B.mean, 0.421 * kk, 0.037), 'spine_03', 0.005, iron); }
  f.plate({ on: slack, mat: navy, th: 0.009, gap: 0.013, cell: 0.024, crease: 2, bulge: (s, l) => 0.004 + 0.5 * fold(s, l, 7), trim: { w: 0.003, h: 0.001, mat: seam }, out: F([[-0.15, 0.17], [0.15, 0.17], [0.175, 0.34], [0.16, 0.45], [0.125, 0.54], [-0.125, 0.54], [-0.16, 0.45], [-0.175, 0.34]]).map(([a, b]): P2 => [a + K.back, b]) });
  f.plate({ on: B, mat: navy, bone: 'pelvis', th: 0.008, gap: 0.013, cell: 0.022, crease: 2, bulge: (s, l) => 0.024 * ramp(0.08, -0.05, l / kk) + 0.003 * Math.sin(s * 45), out: F([...Array.from({ length: 17 }, (_, i): P2 => { const u = i / 16; return [mix(-0.415, 0.415, u), -0.05 - 0.012 * Math.cos(u * PI * 4)]; }), ...Array.from({ length: 17 }, (_, i): P2 => [mix(0.415, -0.415, i / 16), 0.085])]) });

  // 연장띠 뒤에 드리운 두꺼운 덮개: 엉덩이를 다 가리고 허벅지 위까지 내려온다. 걸을 때 두 다리를 조금씩 따라간다
  { const seat = (u: number, v: number): P3 => { const a = PI + (u - 0.5) * 2.5, l = mix(0.03, -0.2, v) * kk, q = Math.abs(u - 0.5) * 2, h = 0.038 + 0.034 * ramp(0, 0.5, v) - 0.012 * ramp(0.6, 1, v), p = spot(slack, a, Math.max(l, -0.005), h); return [p.x * (1 + 0.07 * v), B.a.y + l + 0.028 * q * q * v, p.z - 0.004 * Math.sin(u * 21) * v]; }, w = (p: P3, _u: number, v: number): Array<[string, number]> => { const t = 0.5 * ramp(0.25, 1, v), s = ramp(-0.05, 0.05, p[0]); return [['pelvis', 1 - t], ['thigh_l', t * s], ['thigh_r', t * (1 - s)]]; };
    drape(f, dark, { u: 44, v: 20, lining: 0.009, at: seat, keep: (u, v) => Math.min(1.04 - v, 1) - 0.5 * ramp(0.86, 1, Math.abs(u - 0.5) * 2) * ramp(0.8, 1, v), weigh: w, tone: (u, v) => (0.86 + 0.2 * n2(u * 16, v * 9, 4)) * (1 - 0.35 * Math.exp(-(((Math.abs(u - 0.5) * 2 - 0.93) / 0.014) ** 2)) - 0.35 * Math.exp(-(((v - 0.95) / 0.016) ** 2))) }, navy);
    // 덮개에 단 넓은 주머니 하나
    drape(f, navy, { u: 20, v: 10, lining: 0.006, at: (u, v) => { const p = seat(mix(0.3, 0.7, u), mix(0.4, 0.84, v)); return [p[0], p[1], p[2] - 0.012 - 0.008 * Math.sin(u * PI)]; }, keep: () => 1, weigh: (p, u, v) => w(p, u, mix(0.4, 0.84, v)), tone: (_u, v) => (v < 0.24 ? 1.05 : 0.86) - 0.4 * Math.exp(-(((v - 0.26) / 0.04) ** 2)) }, dark); }

  // 목과 깃: 두 겹으로 선 깃이 앞에서 벌어지고, 가장자리의 올이 풀려 있다
  f.part(sweep([[0, n.y - 0.05, n.z + 0.004], [0, n.y + 0.03, n.z + 0.006], [0, H.y + 0.0, H.z + 0.004]], [[0.06, 0.058], [0.053, 0.055], [0.05, 0.053]], { seg: 9, up: [0, 0, 1] }), skin, 'neck_01', undefined, 0.82);
  f.part(sweep([[0, n.y - 0.09, n.z + 0.004], [0, n.y - 0.045, n.z + 0.006], [0, n.y - 0.005, n.z + 0.008], [0, n.y + 0.022, n.z + 0.01], [0, n.y + 0.02, n.z + 0.01]], [[0.1, 0.088], [0.078, 0.076], [0.064, 0.066], [0.0615, 0.0645], [0.055, 0.058]], { seg: 14, up: [0, 0, 1] }), dark, 'neck_01', undefined, 0.9); // 받쳐 입은 옷의 목둘레
  { const cR = (t: number, l: number) => 0.082 + 0.012 * Math.abs(Math.sin(t)) + 0.014 * Math.cos(t) + 0.13 * l + 0.03 * ramp(0.03, -0.03, l) + 0.024 * ramp(0.7, 0.25, Math.abs(t)) * ramp(0, 0.06, l), col = (e: number): Axis => f.shell([0, n.y - 0.02, n.z + 0.002], [0, n.y + 0.2, n.z + 0.012], 'spine_03', (t, l) => cR(t, l) + e, 0.095), hi = (t: number) => 0.082 + 0.012 * ramp(2.0, 3.1, Math.abs(t)) + 0.004 * Math.sin(t * 9) - 0.022 * ramp(0.7, 0.25, Math.abs(t)), CN = 24;
    const lap = (a: number, b: number, low: number, dh: number): P2[] => [...Array.from({ length: CN + 1 }, (_, i): P2 => { const t = mix(a, b, i / CN); return [t * 0.095, low - 0.03 * ramp(0.7, 0.2, Math.abs(t))]; }), ...Array.from({ length: CN + 1 }, (_, i): P2 => { const t = mix(b, a, i / CN); return [t * 0.095, hi(t) + dh]; })];
    for (const s of [1, -1]) { const a = s > 0 ? 0.3 : -PI, b = s > 0 ? PI : -0.3; f.plate({ on: col(-0.008), mat: dark, bone: 'spine_03', th: 0.006, gap: 0, cell: 0.018, bulge: (q, l) => 0.002 * Math.sin(q * 90 + l * 40), out: lap(a, b, -0.02, 0.004) }); f.plate({ on: col(0.004), mat: navy, bone: 'spine_03', th: 0.009, gap: 0, cell: 0.014, bulge: (q, l) => 0.0035 * Math.sin(q * 70 + l * 60), trim: { w: 0.003, h: 0.0012, mat: seam }, out: lap(a, b, -0.032, -0.008) }); }
    f.part(pelt(260, (i) => { const s = i % 2 ? 1 : -1, t = s * mix(0.3, PI, rnd(i)), l = hi(t) - 0.004 + 0.004 * rnd(i + 9), p = spot(col(0.004 + 0.008 * rnd(i + 3)), t, l, 0); return { p: p.toArray() as P3, d: [Math.sin(t) * 0.6 + (rnd(i + 5) - 0.5), 0.8, Math.cos(t) * 0.6 + (rnd(i + 7) - 0.5)], len: 0.005 + 0.011 * rnd(i + 11) ** 2, r: 0.0009, c: 0.9 }; }, 0.6), seam, 'spine_03'); }

  // 멜빵: 어깨를 넘은 넓은 띠 둘이 가슴 아래에서 모인다. 오른쪽 띠에 푸른 불 넷이 켜진 검은 상자
  const ch = (a: number, l: number, h: number) => { const q = spot(top, a * W / B.mean, l * kk, h), o = spot(top, a * W / B.mean, l * kk, h + 1).sub(q); return { p: q.toArray() as P3, n: o.toArray() as P3 }; };
  const bk = (a: number, l: number, h = 0.03) => { const t = (K.back + a * W) / B.mean, q = spot(slack, t, l * kk, h + 0.006 + 0.012 * ramp(0.32, 0.2, l) + 0.014 * Math.exp(-(((Math.abs(a * W) - 0.09) / 0.06) ** 2)) * ramp(0.25, 0.42, l)), o = spot(B, t, l * kk, 1).sub(spot(B, t, l * kk, 0)); return { p: q.toArray() as P3, n: o.toArray() as P3 }; };
  for (const s of [1, -1]) f.part(strap([ch(s * 0.12, 0.1, 0.046), ch(s * 0.072, 0.21, 0.046), ch(s * 0.05, 0.3, 0.036), ch(s * 0.07, 0.4, 0.0375), ch(s * 0.098, 0.5, 0.03), { p: [s * 0.112, 1.485, 0.075], n: [0, 0.75, 0.65] }, { p: [s * 0.118, 1.524, -0.01], n: [0, 1, 0] }, { p: [s * 0.108, 1.5, -0.098], n: [0, 0.7, -0.7] }, bk(-s * 0.092, 0.52), bk(-s * 0.07, 0.44), bk(-s * 0.03, 0.33, 0.029), bk(s * 0.015, 0.24, 0.029), bk(s * 0.06, 0.16, 0.034)], 0.024, 0.005, 64), web, 'spine_03');
  buckle(stick(top, 0.09 * W / B.mean, 0.465 * kk, 0.0405, -0.28), 0.058, 0.044, 'spine_03'); for (const s of [1, -1]) { buckle(stick(top, s * 0.056 * W / B.mean, 0.262 * kk, 0.0475, s * 0.3), 0.056, 0.032, 'spine_03'); f.part(strap([ch(s * 0.085, 0.44, 0.0445), ch(s * 0.076, 0.38, 0.047), ch(s * 0.074, 0.325, 0.046)], 0.016, 0.003, 10), web, 'spine_03'); }
  f.part(strap([ch(-0.155, 0.335, 0.044), ch(-0.08, 0.325, 0.045), ch(0, 0.322, 0.043), ch(0.08, 0.325, 0.045), ch(0.155, 0.335, 0.044), ch(0.21, 0.35, 0.03)], 0.018, 0.0045, 28), web, 'spine_03');
  { const X = stick(top, -0.076 * W / B.mean, 0.43 * kk, 0.05, 0.3); f.part(slab([0.05, 0.05], 0.098, [0.024, 0.022]), iron, 'spine_03', X); f.part(soft(0.04, 0.082, 0.006, 0.003), sole, 'spine_03', X.clone().multiply(M([0, 0, 0.011]))); for (let i = 0; i < 4; i++) f.part(ball(0.0062, 0.0062, 0.004, 9), cyan, 'spine_03', X.clone().multiply(M([0.004, 0.027 - i * 0.018, 0.0145]))); for (const [x, y] of [[-0.019, 0.042], [0.019, 0.042], [-0.019, -0.042], [0.019, -0.042]]) stud(X.clone().multiply(M([x, y, 0.0115])), 'spine_03', 0.0032); }
  for (const [l, w] of [[0.45, 0.075], [0.235, 0.03]] as P2[]) f.part(strap([-1, -0.5, 0, 0.5, 1].map((q) => bk(q * w, l, 0.035)), 0.016, 0.004, 10), web, 'spine_03');

  // 허리: 연장띠와 큰 죔쇠, 주머니, 엉덩이에 늘어진 걸레와 작은 렌치
  K.belt({ mat: glove, l: 0.012, h: 0.058, gap: 0.036, th: 0.011, trim: { w: 0.004, h: 0.0016, mat: boot } }); buckle(stick(B, 0, 0.041 * kk, 0.051), 0.062, 0.054, 'pelvis', bare);
  for (const [a, w, h] of [[0.75, 0.074, 0.085], [-0.78, 0.066, 0.078], [1.5, 0.084, 0.11], [2.45, 0.08, 0.09], [-2.4, 0.08, 0.09]] as const) { const X = stick(B, a, 0.0, 0.064); f.part(soft(w, h, 0.042, 0.012), boot, 'pelvis', X); f.part(soft(w * 1.05, h * 0.42, 0.047, 0.012), glove, 'pelvis', X.clone().multiply(M([0, h * 0.32, 0.002]))); stud(X.clone().multiply(M([0, h * 0.17, 0.026])), 'pelvis', 0.0058, bare); }
  { const X = stick(B, -1.55, 0.02, 0.058); for (const [x, l, r] of [[-0.018, 0.17, 0.2], [0.02, 0.14, -0.1]] as const) { const Y = X.clone().multiply(M([x, -0.055, 0.004], [0, 0, r * 0.4])); f.part(slab([0.012, 0.016], l, [0.007, 0.007]), bare, 'pelvis', Y); f.part(ring(0.013, 0.0048, 14, PI * 1.6, 6), bare, 'pelvis', Y.clone().multiply(M([0, -l / 2 - 0.008, 0], [0, 0, -1.1]))); } f.part(soft(0.075, 0.03, 0.02, 0.006), glove, 'pelvis', X.clone().multiply(M([0, 0.006, 0.005]))); }

  // 얼굴: 바람에 그은 살갗, 주름, 기름때
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.14, at = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK], S = skullOf(E, EK), hide = headOf(f, face(), { skin, hair, lock, brow, white, iris, pupil }, E, EK, {}); itemsOf(f).splice(itemsOf(f).length - 30, 30); mottle(hide, E, EK); crease(hide, E, EK, LINES, 0.34);
  // 눈썹: 숱이 많고 부드럽게 누운 잿빛 털. 거의 평평하고 바깥 끝이 살짝 처진다
  browsOf(f, hugOf(hide), at, [brow, brow, hair, brow, lock], { n: 60, x0: 0.0115, x1: 0.0505, y: (u) => 0.0142 + 0.0052 * Math.sin(u * 2.35) - 0.0012 * u, thick: 0.0027, len: 0.0092, r: 0.0009, wild: 1.3 });
  // 짧은 머리: 정수리는 손으로 쓸어 넘긴 듯 뻗치고, 옆과 뒤는 겹겹이 누운 가닥이 귀 위와 목덜미까지 내려온다
  f.part(scalp(S, 0.004), lock, 'Head'); const mid = at(0, 0.02, -0.066), tuftOf = (p: P3[], w: number, i: number, o: { seg?: number; tip?: number; flat?: number } = {}) => { const q = p[1]; f.part(tiny((up, k) => lockGeo(p.map(up), w * k, { up: [q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]], seg: 5, tip: 0.12, flat: 0.5, ...o })), i % 5 === 0 ? silver : i % 3 === 1 ? lock : hair, 'Head'); };
  for (let i = 0; i < 280; i++) { // 정수리: 가마에서 앞과 옆으로 흘러 끝만 조금 뻗친다
    const a = (rnd(i) - 0.5) * PI * 2, e = mix(0.56, 1.5, rnd(i + 200) ** 0.75), fr = Math.max(0, Math.cos(a)), a1 = a + (0.5 * fr + 0.12) * (rnd(i + 70) + 0.15) + 0.35 * (rnd(i + 75) - 0.5), up = 0.009 + 0.007 * rnd(i + 90) + 0.006 * fr, e1 = Math.min(1.5, e + (fr > 0.25 ? 0.14 : -0.26) * (0.6 + 0.8 * rnd(i + 50))), wild = rnd(i + 110) ** 3;
    tuftOf([S(a, e, 0.001), S(mix(a, a1, 0.3), mix(e, e1, 0.4), up * 0.75), S(mix(a, a1, 0.7), mix(e, e1, 0.85), up), S(a1, e1, up * (0.85 + 0.9 * wild))], 0.004 * (0.7 + 0.6 * rnd(i + 130)), i, { seg: 4, tip: 0.16, flat: 0.55 }); }
  for (let i = 0; i < 64; i++) { // 이마 위로 세워 왼쪽으로 넘긴 앞머리
    const a = mix(-1.12, 1.12, (i + rnd(i)) / 64), e = hairline(a) - 0.02 + 0.09 * rnd(i + 9), h = 0.012 + 0.009 * rnd(i + 19), sw = 0.2 + 0.24 * rnd(i + 29), k = Math.cos(a); tuftOf([S(a, e, 0.0002), S(a + sw * 0.25, e + 0.06 * k, h * 0.8), S(a + sw * 0.65, e + 0.18 * k, h * 1.1), S(a + sw, e + (0.24 + 0.14 * rnd(i + 39)) * k, h * (0.8 + 0.5 * rnd(i + 59) ** 2))], 0.004 * (0.75 + 0.6 * rnd(i + 49)), i * 2 + 1, { seg: 5, tip: 0.14 }); }
  for (let i = 0; i < 310; i++) { // 옆과 뒤: 귀 위와 목덜미로 겹겹이 눕는다
    const s = i % 2 ? 1 : -1, a = s * mix(0.78, 3.12, rnd(i + 300)), A0 = Math.abs(a), lo = hairline(a) + (A0 > 2 ? -0.02 : 0.08), e = mix(lo, 1.0, rnd(i + 330)), L = 0.17 + 0.15 * rnd(i + 360), out = 0.0045 + 0.007 * rnd(i + 390), back = ramp(0.7, 1.3, A0), low = (x: number) => Math.max(x, hairline(a) - (A0 > 2 ? 0.2 : 0.1));
    tuftOf([S(a, e, 0.001), S(a + s * L * 0.35 * back, low(e - L * 0.3), out * 0.75), S(a + s * L * 0.7 * back, low(e - L * 0.7), out), S(a + s * L * 0.95 * back, low(e - L), out * (0.6 + 0.9 * rnd(i + 420)))], 0.004 * (0.7 + 0.6 * rnd(i + 450)), i, { seg: 3, tip: 0.12 }); }
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const z = -0.004 - i * 0.0028, y = 0.026 + 0.012 * rnd(i + (s > 0 ? 40 : 60)); tuftOf([at(s * 0.0715, y, z), at(s * 0.0755, y - 0.012, z - 0.001), at(s * 0.0755, y - 0.026, z - 0.002), at(s * 0.0725, y - 0.036 - 0.012 * rnd(i + 70), z - 0.003)], 0.0032, i, { tip: 0.08 }); } // 귀 앞

  // 팔: 두 겹으로 주름진 소매, 걷어 단추 채운 소맷부리, 두꺼운 가죽 장갑
  const mk = f.mark(), AL = K.arm.len, am = PI * K.arm.mean, fm = PI * K.fore.mean, FL = K.fore.len;
  f.plate({ on: K.arm, mat: navy, th: 0.007, gap: 0.0065, bone: 'upperarm_l', cell: 0.0165, crease: 3, bulge: (s, l) => 0.002 + 0.0015 * Math.sin(PI * l / AL) + 0.6 * fold(s, l, 4) * ramp(0.04, 0.12, l), out: [[-am, 0.055], [am, 0.055], [am, AL - 0.012], [-am, AL - 0.012]] }); f.plate({ on: K.arm, mat: seam, th: 0.0025, gap: 0.015, bone: 'upperarm_l', cell: 0.03, bulge: (s, l) => 0.002 + 0.0015 * Math.sin(PI * l / AL) + 0.6 * fold(s, l, 4) * ramp(0.04, 0.12, l), out: [[-am, 0.064], [am, 0.064], [am, 0.069], [-am, 0.069]] });
  K.elbow({ mat: navy, r: 0.049 });
  f.plate({ on: K.fore, mat: navy, th: 0.007, gap: 0.0065, bone: 'lowerarm_l', cell: 0.0165, crease: 3, bulge: (s, l) => 0.003 + 0.003 * ramp(0.03, 0.13, l) + 0.6 * fold(s, l, 5), out: [[-fm, 0.008], [fm, 0.008], [fm, FL - 0.075], [-fm, FL - 0.075]] });
  f.plate({ on: K.fore, mat: dark, th: 0.007, gap: 0.017, bone: 'lowerarm_l', cell: 0.022, trim: { w: 0.003, h: 0.001, mat: seam }, out: [[-fm, FL - 0.115], [fm, FL - 0.115], [fm, FL - 0.07], [-fm, FL - 0.07]] }); f.plate({ on: K.fore, mat: glove, th: 0.01, gap: 0.009, bone: 'lowerarm_l', cell: 0.022, bulge: (_s, l) => 0.009 * ramp(FL - 0.03, FL - 0.085, l), trim: { w: 0.005, h: 0.002, mat: boot }, out: [[-fm, FL - 0.08], [fm, FL - 0.08], [fm, FL - 0.006], [-fm, FL - 0.006]] });
  K.hand({ mat: glove, knuckle: boot, k: 1.06 });
  // 다리: 허벅지 주머니, 무릎 덧댐판, 쇠코 장화
  { const w = PI * K.thigh.mean, TL = K.thigh.len, puff = (s: number, l: number) => 0.012 + 0.008 * Math.sin(PI * l / TL) + fold(s, l, 1) * ramp(0.04, 0.12, l) + 0.006 * ramp(TL - 0.1, TL, l); f.plate({ on: K.thigh, mat: navy, th: 0.006, gap: 0.008, bone: 'thigh_l', cell: 0.024, crease: 3, bulge: puff, out: [[-w, 0.06], [w, 0.06], [w, TL - 0.012], [-w, TL - 0.012]] });
    const X = stick(K.thigh, -PI / 2 * 0.95, 0.23, 0.036); f.part(soft(0.098, 0.135, 0.026, 0.01), dark, 'thigh_l', X); f.part(soft(0.104, 0.044, 0.031, 0.01), navy, 'thigh_l', X.clone().multiply(M([0, 0.05, 0.002]))); stud(X.clone().multiply(M([0, 0.038, 0.018])), 'thigh_l', 0.0052, iron); }
  f.plate({ on: K.shin, mat: navy, th: 0.007, gap: 0.01, bone: 'calf_l', cell: 0.023, crease: 3, bulge: (s, l) => 0.011 + 0.013 * ramp(0.05, 0.2, l) * ramp(0.26, 0.23, l) + fold(s, l, 2), out: ([[-PI, 0.02], [PI, 0.02], [PI, 0.25], [-PI, 0.25]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) });
  K.knee({ mat: iron, trim: { w: 0, mat: bare }, r: 0.06 }); for (const l of [-0.005, 0.07]) f.plate({ on: K.shin, mat: web, th: 0.004, gap: 0.0225, bone: 'calf_l', cell: 0.03, out: ([[-PI, l], [PI, l], [PI, l + 0.02], [-PI, l + 0.02]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) });
  f.plate({ on: K.shin, mat: boot, th: 0.011, gap: 0.011, bone: 'calf_l', cell: 0.024, bulge: (_s, l) => 0.012 * ramp(0.29, 0.21, l) + 0.008 * ramp(0.37, 0.43, l), trim: { w: 0.006, h: 0.0024, mat: glove }, out: ([[-PI, 0.215], [PI, 0.215], [PI, 0.42], [-PI, 0.42]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) }); for (const l of [0.255, 0.32]) { f.plate({ on: K.shin, mat: web, th: 0.004, gap: 0.0245, bone: 'calf_l', cell: 0.03, bulge: (_s, q) => 0.012 * ramp(0.29, 0.21, q), out: ([[-PI, l], [PI, l], [PI, l + 0.018], [-PI, l + 0.018]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) }); buckle(stick(K.shin, 0.75, l + 0.009, 0.031 + 0.012 * ramp(0.29, 0.21, l)), 0.024, 0.024, 'calf_l', bare); }
  K.boot({ mat: boot, second: boot, sole, k: 1.12 }); { const ft = g.at('foot_l'); f.part(sweep([[ft.x, 0.043, 0.15], [ft.x, 0.042, 0.19], [ft.x, 0.034, 0.222], [ft.x, 0.026, 0.236]], [[0.062, 0.034], [0.06, 0.033], [0.046, 0.024], [0.024, 0.012]], { seg: 9, up: [0, 1, 0] }), plate, 'ball_l'); }
  f.mirror(mk);

  /** 어깨판에 얹은 조각들: 판과 똑같이 빗장뼈와 위팔을 반씩 따른다 */
  const ride = (from: number, e: string) => { const cl = g.id(`clavicle_${e}`), ua = g.id(`upperarm_${e}`); for (const it of itemsOf(f).slice(from)) { const J = it.geo.attributes.skinIndex, Q = it.geo.attributes.skinWeight; if (J) for (let c = 0; c < J.count; c++) { J.setXYZW(c, cl, ua, 0, 0); Q.setXYZW(c, 0.45, 0.55, 0, 0); } } };
  // 오른쪽 어깨에만 얹은 둥근 쇠판: 긁힌 자국과 대갈못. 왼쪽은 덧댄 가죽
  const dome = (s: number, r: (l: number) => number): Axis => { const e = s > 0 ? 'l' : 'r', a = g.at(`upperarm_${e}`), cl = g.id(`clavicle_${e}`), ua = g.id(`upperarm_${e}`); return { ...f.shell([a.x - s * 0.085, a.y + 0.006, a.z], [a.x + s * 0.24, a.y - 0.014, a.z], `upperarm_${e}`, (t, l) => r(l) * (1 + 0.06 * Math.abs(Math.cos(t))), 0.14), weigh: () => [[cl, 0.45], [ua, 0.55]] }; };
  { const i0 = f.mark(), R = dome(-1, (l) => 0.142 - 2.6 * (l - 0.09) ** 2), u = PI / 2 * 0.14, mv = (p: P2[]): P2[] => p.map(([s, l]) => [s + u, l]);
    f.plate({ on: R, mat: plate, th: 0.014, gap: 0, cell: 0.013, trim: { w: 0.006, h: 0.0022, mat: iron }, out: mv([[0, 0.265], [0.09, 0.258], [0.17, 0.228], [0.222, 0.165], [0.236, 0.09], [0.205, 0.022], [0.11, -0.012], [0, -0.018], [-0.11, -0.012], [-0.205, 0.022], [-0.236, 0.09], [-0.222, 0.165], [-0.17, 0.228], [-0.09, 0.258]]), grooves: [{ line: mv([[-0.21, 0.066], [-0.1, 0.038], [0, 0.03], [0.1, 0.038], [0.21, 0.066]]), w: 0.0022, d: 0.004 }] });
    for (const [s, l] of [[0.19, 0.17], [0.205, 0.075], [0.1, 0.24], [-0.19, 0.17], [-0.205, 0.075], [-0.1, 0.24], [0, 0.247]] as P2[]) stud(stick(R, (u + s) / 0.14, l, 0.0165), 'upperarm_r', 0.0072, bare);
    for (let i = 0; i < 16; i++) { const s = (rnd(i) - 0.5) * 0.36, l = mix(0.02, 0.22, rnd(i + 30)), a = 0.5 + 1.3 * rnd(i + 60), L = 0.012 + 0.045 * rnd(i + 90) ** 2, p = (k: number): P3 => spot(R, (u + s + Math.cos(a) * L * k) / 0.14, l + Math.sin(a) * L * k * 0.7, 0.0144).toArray() as P3; f.part(tiny((b, k) => sweep([p(-0.5), p(0), p(0.5)].map(b), [[0.0002 * k, 0.0002 * k], [0.0007 * k, 0.0005 * k], [0.0002 * k, 0.0002 * k]], { seg: 6, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })), bare, 'upperarm_r'); }
    ride(i0, 'r'); }
  { const i1 = f.mark(), R = dome(1, (l) => 0.131 - 2.2 * (l - 0.09) ** 2), u = -PI / 2 * 0.14, mv = (p: P2[]): P2[] => p.map(([s, l]) => [s + u, l]); f.plate({ on: R, mat: glove, th: 0.009, gap: 0, cell: 0.016, bulge: (s, l) => 0.002 * Math.sin(s * 60 + l * 50), trim: { w: 0.004, h: 0.0015, mat: boot }, out: mv([[-0.09, 0.0], [0.09, 0.0], [0.13, 0.06], [0.12, 0.16], [0.06, 0.2], [-0.06, 0.2], [-0.12, 0.16], [-0.13, 0.06]]) }); for (const [s, l] of [[0.1, 0.06], [-0.1, 0.06], [0.05, 0.18], [-0.05, 0.18]] as P2[]) stud(stick(R, (u + s) / 0.14, l, 0.0105), 'upperarm_l', 0.006, bare); ride(i1, 'l'); }
  // 렌치: 오른손에 쥔 무거운 연장. 앞(+z)으로 뻗는다
  { const [x, y, z] = gripOf(f), at2 = (g0: THREE.BufferGeometry, mat: THREE.Material) => f.part(g0, mat, 'hand_r', [x, y, z]), IB: P2[] = [[1, -0.7], [1, 0.7], [0.72, 1], [0.6, 0.55], [-0.6, 0.55], [-0.72, 1], [-1, 0.7], [-1, -0.7], [-0.72, -1], [-0.6, -0.55], [0.6, -0.55], [0.72, -1]];
    at2(sweep([[0, 0, -0.12], [0, 0, 0], [0, 0, 0.18], [0, 0, 0.4]], [[0.013, 0.0125], [0.0145, 0.0125], [0.0165, 0.0115], [0.022, 0.0125]], { seg: 14, sec: IB, crease: 0.35 }), plate); at2(turn([[0.0155, -0.07], [0.018, -0.066], [0.0185, 0.06], [0.0155, 0.064]], 12).rotateX(PI / 2), web);
    at2(ring(0.03, 0.0105, 20, PI * 2, 7).rotateX(PI / 2).translate(0, 0, -0.145), plate);
    // 벌어진 턱: 두 갈래가 비스듬히 물고 있다
    const jaw = new THREE.Shape(([[-0.034, -0.02], [0.034, -0.02], [0.066, 0.03], [0.07, 0.085], [0.05, 0.13], [0.022, 0.14], [0.026, 0.07], [0.0, 0.052], [-0.024, 0.066], [-0.03, 0.118], [-0.056, 0.105], [-0.068, 0.06], [-0.062, 0.022]] as P2[]).map(([a, b]) => new THREE.Vector2(a, b))), jg = new THREE.ExtrudeGeometry(jaw, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 2 }).translate(0, 0, -0.013).rotateX(PI / 2).rotateY(0.0).translate(0, 0, 0.41);
    at2(jg.rotateZ(PI / 2), plate); at2(turn([[0.024, -0.012], [0.028, -0.008], [0.028, 0.008], [0.024, 0.012]], 14).rotateX(PI / 2).translate(0, 0, 0.375), amber); }
}

/* ───────────── 문짝 ───────────── */
/** 문짝의 반너비 · 반높이 · 모서리 둥글기 · 손잡이 자리 (문 가운데 기준, 앞 +z) */
const HW = 0.39, HI = 0.62, CR = 0.17, BAR: P3 = [-0.02, 0.27, -0.13];
const PAINT = 0x8b8672, BARE = 0x8f9396, RUST = 0x6a4430, DARK = 0x2b2d30, AMB = 0xc9782e, RUB = 0x1a1b1d;
/** 모서리 둥근 네모를 안으로 d 만큼 들인 둘레 */
const lipOf = (d: number, N = 72, hw = HW, hi = HI, cr = CR): P2[] => { const r = Math.max(0.004, cr - d), w = hw - d - r, h = hi - d - r, per = [2 * h, PI / 2 * r, 2 * w, PI / 2 * r, 2 * h, PI / 2 * r, 2 * w, PI / 2 * r], tot = per.reduce((a, b) => a + b, 0); return Array.from({ length: N }, (_, i): P2 => { let s = i / N * tot, k = 0; while (k < 7 && s > per[k]) s -= per[k++]; const c = [[w, h], [-w, h], [-w, -h], [w, -h]][k >> 1], a0 = (k >> 1) * PI / 2, a = a0 + s / r; if (k % 2) return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; return k === 0 ? [w + r, -h + s] : k === 2 ? [w - s, h + r] : k === 4 ? [-w - r, h - s] : [-w + s, -h - r]; }); };
/** 찌그러지고 그은 겉면: 자리마다 앞뒤로 밀린 깊이와 밝기 */
const dent = (x: number, y: number): number => { const b = (cx: number, cy: number, r: number, d: number) => d * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)); return b(0.17, 0.34, 0.09, -0.02) + b(-0.2, -0.3, 0.11, -0.024) + b(0.2, -0.16, 0.06, -0.014) + b(-0.12, 0.12, 0.05, -0.01) + b(0.05, -0.45, 0.07, -0.012) + 0.003 * Math.sin(x * 21 + y * 9) * Math.sin(y * 13 - x * 7); };
/** 들인 거리와 높이를 이어 눌러 찍은 문의 겉면. face 1 앞 · -1 뒤 */
function pressed(prof: P2[], side: 1 | -1, fill = 7, dents = 1, wear = 1): THREE.BufferGeometry {
  const N = 72, pos: number[] = [], col: number[] = [], ix: number[] = [], rows: Array<[P2[], number, number]> = prof.map(([d, z], i) => [lipOf(d, N), z, i / prof.length]); const last = rows[rows.length - 1]; for (let i = 1; i <= fill; i++) rows.push([last[0].map(([x, y]): P2 => [x * (1 - i / fill), y * (1 - i / fill * 0.98)]), last[1], 1]);
  rows.forEach(([P, z, u]) => P.forEach(([x, y], i) => { const d = dent(x, y) * dents * ramp(0.1, 0.8, u), soot = Math.exp(-((x + 0.22) ** 2 + (y - 0.42) ** 2) / 0.045) + 0.7 * Math.exp(-((x - 0.26) ** 2 + (y + 0.44) ** 2) / 0.03), n = 0.5 + 0.5 * Math.sin(x * 37 + 2 * Math.sin(y * 23)) * Math.sin(y * 31 + i * 0.3), c = (1 - 0.55 * wear * soot) * (0.82 + 0.2 * n) * (1 + 8 * Math.min(0, d)); pos.push(x, y, side * z + d); const r = wear * ramp(0.62, 0.95, n) * 0.35; col.push(c * (1 + r * 0.1), c * (1 - r * 0.35), c * (1 - r * 0.6)); }));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (side > 0) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const nail = (r: number, k = 8) => turn([[0, r * 0.75], [r * 0.72, r * 0.55], [r, 0]], k).rotateX(PI / 2);
type Dye = [number, THREE.BufferGeometry, THREE.Matrix4?];
/** 문짝: 쇠 부분과 빛나는 부분, 창유리 */
const doorBits = once(() => {
  const o: Dye[] = [], lit: Dye[] = [], loop = (d: number, z: number, r: number, k = 72): THREE.BufferGeometry => { const P = lipOf(d, k); P.push(P[0]); return sweep(P.map(([x, y]): P3 => [x, y, z]), [[r, r]], { seg: 110, sec: Array.from({ length: 6 }, (_, i): P2 => [Math.cos(i * PI / 3), Math.sin(i * PI / 3)]), up: [0, 0, 1] }); };
  // 겉: 두꺼운 테, 한 단 들어간 골, 다시 솟은 가운데 판
  o.push([PAINT, pressed([[0, -0.012], [0.002, 0.012], [0.01, 0.02], [0.05, 0.021], [0.058, 0.014], [0.066, 0.002], [0.09, 0.001], [0.1, 0.008], [0.112, 0.02], [0.125, 0.0225]], 1, 12)]); o.push([DARK, pressed([[0, 0.012], [0.004, 0.02], [0.02, 0.024], [0.05, 0.022], [0.06, 0.006], [0.09, 0.004]], -1, 6, 0.5)]);
  o.push([RUB, loop(0.079, 0.004, 0.009)]);
  // 테를 따라 박은 대갈못
  lipOf(0.03, 26).forEach(([x, y], i) => { if (i % 9 !== 4) o.push([BARE, nail(0.0125), M([x, y, 0.02])]); });
  // 둥근 창: 볼트 박은 테와 금 간 유리
  const wy = 0.31; o.push([BARE, turn([[0.075, -0.004], [0.082, 0.02], [0.092, 0.028], [0.112, 0.026], [0.122, 0.014], [0.124, -0.006]], 34, 0.4).rotateX(PI / 2), M([0, wy, 0.018])]); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + 0.2; o.push([DARK, turn([[0, 0.009], [0.0075, 0.0085], [0.009, 0.006], [0.009, 0]], 6, 0.3).rotateX(PI / 2), M([Math.cos(a) * 0.102, wy + Math.sin(a) * 0.102, 0.043])]); }
  o.push([0x10161a, turn([[0, 0.014], [0.05, 0.011], [0.082, 0]], 26).rotateX(PI / 2), M([0, wy, 0.012])]); for (const [a, l] of [[0.4, 0.07], [1.5, 0.05], [2.6, 0.066], [3.7, 0.04], [5.1, 0.062]] as P2[]) o.push([0xaab8bd, tiny((b, k) => sweep(([[0.012, 0.008, 0], [0.012 + Math.cos(a) * l * 0.5 + 0.004, 0.008 + Math.sin(a) * l * 0.5 - 0.004, 0], [0.012 + Math.cos(a) * l * 0.85, 0.008 + Math.sin(a) * l * 0.85, 0]] as P3[]).map(b), [[0.0014 * k, 0.0008 * k], [0.0004 * k, 0.0004 * k]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })), M([0, wy, 0.0245])]);
  // 가운데 돌림바퀴
  const hy = -0.045; o.push([BARE, turn([[0, 0.075], [0.022, 0.073], [0.028, 0.062], [0.028, 0.05], [0.02, 0.046], [0.02, 0.012], [0.052, 0.006], [0.056, 0]], 18, 0.5).rotateX(PI / 2), M([0, hy, 0.018])], [AMB, ring(0.115, 0.0125, 38, PI * 2, 8), M([0, hy, 0.078])]); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.35; o.push([AMB, sweep([[Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.072], [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.068], [Math.cos(a) * 0.112, Math.sin(a) * 0.112, 0.078]], [[0.0105, 0.0075], [0.008, 0.006], [0.0085, 0.007]], { seg: 6, up: [0, 0, 1] }), M([0, hy, 0])]); }
  // 옆으로 뻗은 빗장 넷
  for (const [x, y] of [[1, 0.13], [1, -0.23], [-1, 0.13], [-1, -0.23]]) { o.push([DARK, soft(0.1, 0.05, 0.028, 0.008), M([x * 0.27, y, 0.028])], [BARE, turn([[0, -0.075], [0.012, -0.073], [0.013, 0.07], [0, 0.074]], 10).rotateZ(PI / 2), M([x * 0.31, y, 0.04])]); for (const s of [1, -1]) o.push([BARE, nail(0.0065), M([x * 0.27 + s * 0.036, y + 0.0165 * s, 0.041])]); }
  // 바닥의 빛바랜 줄무늬, 열하루를 새긴 금
  for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.075, sh = new THREE.Shape([[x, -0.505], [x + 0.036, -0.505], [x + 0.068, -0.435], [x + 0.032, -0.435]].map(([a, b]) => new THREE.Vector2(a, b))); o.push([i === 3 ? 0x8f5c2c : AMB, new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false }), M([0, 0, 0.021 + dent(x + 0.03, -0.47)])]); }
  for (let i = 0; i < 11; i++) { const grp = i < 5 ? 0 : i < 10 ? 1 : 2, j = i - grp * 5, x0 = -0.205 + grp * 0.092 + (j < 4 ? j * 0.0155 : -0.012), long = j === 4, a: P3 = long ? [x0, -0.375, 0] : [x0 + 0.003 * rnd(i), -0.33, 0], b: P3 = long ? [x0 + 0.074, -0.342, 0] : [x0 + 0.003 * rnd(i + 5), -0.392 - 0.006 * rnd(i + 2), 0], z = 0.0238 + dent((a[0] + b[0]) / 2, -0.36); o.push([0xd2d4d0, tiny((q, k) => sweep([a, b].map(q), [[0.0012 * k, 0.0008 * k], [0.0019 * k, 0.0008 * k], [0.0006 * k, 0.0004 * k]], { seg: 3, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 0, 1] })), M([0, 0, z])]); }
  // 왼쪽 가장자리: 뜯겨 나간 경첩 둘과 말려 올라간 쇳조각
  for (const y of [0.33, -0.33]) { o.push([DARK, turn([[0, -0.062], [0.021, -0.06], [0.021, 0.02], [0.016, 0.03], [0.018, 0.05], [0.006, 0.062], [0, 0.056]], 12, 0.4), M([-HW - 0.012, y, 0.0])], [BARE, soft(0.09, 0.075, 0.014, 0.005), M([-HW + 0.045, y, 0.024])]); for (let i = 0; i < 5; i++) o.push([i % 2 ? RUST : BARE, sweep([[0, 0, 0], [-0.022 - 0.012 * rnd(i), 0.006 * (i - 2), 0.01], [-0.04 - 0.03 * rnd(i + 4), 0.013 * (i - 2), 0.03 * (rnd(i + 8) - 0.4)]], [[0.014, 0.005], [0.01, 0.0035], [0.0008, 0.0006]], { seg: 5, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 0, 1] }), M([-HW + 0.002, y + (i - 2) * 0.026, 0.004])]); }
  for (let i = 0; i < 7; i++) { const y = -0.2 + i * 0.07; o.push([RUST, sweep([[0, 0, 0], [-0.012, 0.004, 0.008], [-0.02 - 0.012 * rnd(i + 20), 0.01 * (rnd(i) - 0.5), 0.016 * (rnd(i + 3) - 0.3)]], [[0.018, 0.004], [0.012, 0.003], [0.001, 0.0008]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 0, 1] }), M([-HW + 0.003, y, 0.002])]); }
  // 위쪽 경고등과 아래 받침날
  o.push([DARK, soft(0.1, 0.03, 0.028, 0.008), M([0, 0.5, 0.03])]); lit.push([0xffffff, soft(0.076, 0.013, 0.01, 0.004), M([0, 0.5, 0.044])]); o.push([BARE, slab([0.34, 0.4], 0.035, [0.03, 0.05]), M([0, -HI - 0.004, 0.004])]);
  // 뒤: 뼈대, 손잡이, 팔뚝 걸이
  for (const x of [0.12, -0.16]) o.push([DARK, soft(0.045, 1.0, 0.024, 0.006), M([x, 0, -0.024])]); for (const y of [-0.3, 0.02, 0.42]) o.push([DARK, soft(0.5, 0.04, 0.022, 0.006), M([-0.01, y, -0.026])]);
  const [x, y, z] = BAR; o.push([0x4a3828, turn([[0, -0.08], [0.017, -0.078], [0.0185, 0], [0.017, 0.078], [0, 0.08]], 12), M([x, y, z])]); for (const s of [1, -1]) o.push([DARK, sweep([[x, y + s * 0.072, z], [x, y + s * 0.102, z + 0.014], [x, y + s * 0.105, -0.02]], [[0.0125, 0.0125]], { seg: 10 })]);
  o.push([0x4a3828, sweep(Array.from({ length: 9 }, (_, i): P3 => { const a = i / 8 * PI; return [0.19, y + Math.cos(a) * 0.088, -0.02 - Math.sin(a) * 0.17]; }), [[0.028, 0.006]], { seg: 16, up: [1, 0, 0] })]);
  return { hull: dye(o), lit: dye(lit) };
});
const HULL: Look = { color: 0xffffff, kind: 'steel', metal: 0.45, rough: 0.5, freq: 34, bump: 2.2 };

/** 문짝이 설 자리: 아래 날의 x 왼쪽 · y 높이 · z 앞 · 왼쪽으로 돎 · 위가 몸 쪽으로 누움 · 옆으로 기욺 (땅 기준, 키 1.83) */
interface Slab { x: number; y: number; z: number; yaw: number; lean: number; roll: number }
interface Play { door?: (t: number, s: Slab) => void; hand?: (t: number, A: Arms) => void; /** 발을 땅에 붙이는 정도 [왼, 오른] */ feet?: (t: number) => P2; /** 문짝을 놓은 정도 */ drop?: (t: number) => number; /** 쇠가 부딪혀 불꽃이 튀는 때 */ clang?: number[] }
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { PLAYS.set(a, s); return a; }, KEYS = ['x', 'y', 'z', 'yaw', 'lean', 'roll'] as const;
const to = (s: Slab, g: Partial<Slab>, k: number): void => { for (const n of KEYS) if (g[n] !== undefined) s[n] = mix(s[n], g[n]!, k); };

function doorGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const V = () => new THREE.Vector3(), root = doll.root, D = doorBits(), hull = paint(HULL, doll.live), lamp = paint({ color: 0xffa040, kind: 'glow', glow: 3 }, doll.live), arms = new Arms(doll, fig), feet = new Feet(doll, fig), pace = new Pace(), sp = fig.id('spine_03'), hd = fig.id('Head'), door = new THREE.Group();
  for (const [g, m] of [[D.hull, hull], [D.lit, lamp]] as const) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = m === hull; o.frustumCulled = false; door.add(o); } root.add(door); /* 격벽이 서 있는 동안 규칙이 이것을 감출 수 있다 */ root.userData.shield = door; const fl = flashOf(0xff8a2a, 0xffe2b0); door.add(fl.o); fl.o.position.set(0, 0.1, 0.12);
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { hull.dispose(); lamp.dispose(); fl.dispose(); });
  const now: Slab = { x: 0.34, y: 0, z: 0.36, yaw: 0.5, lean: 0.08, roll: 0 }, W: Slab = { ...now }, vel: Slab = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0 };
  let T = 0, fight = 9, first = true, ph = 0; const flat = new THREE.Quaternion(), inv = new THREE.Quaternion(), q = new THREE.Quaternion(), e = new THREE.Euler(), bar = V(), f = V(), n = V(), p = V(), g = V(), u = V(), up = V();
  return (act, at, dead, dt) => {
    T += dt; const A = act ? PLAYS.get(act) : undefined, v = pace.step(root, dt), go = ramp(0.25, 1.2, v), h = Math.min(dt, 0.05); if (act && dead < 0) fight = 0; else fight += dt; const hot = 1 - ramp(2.6, 3.4, fight); ph += dt * v * 3.4;
    /* 서 있으면 문짝을 땅에 세워 기대고, 걸을 때는 들어 옆에 붙이고, 싸울 때는 앞으로 당긴다 */
    Object.assign(W, { x: 0.37, y: 0, z: 0.36, yaw: 0.62, lean: 0.1, roll: 0 } satisfies Slab); to(W, { x: 0.24, z: 0.42, yaw: 0.3, lean: 0.06 }, hot * (1 - go)); to(W, { x: 0.42, y: 0.17 + 0.02 * Math.sin(ph * 2), z: 0.35 + 0.025 * Math.sin(ph), yaw: 0.82 - 0.3 * hot, lean: -0.02, roll: 0.03 * Math.sin(ph) }, go); A?.door?.(at, W);
    if (h > 0) { const st = A?.door ? 900 : 180, dm = 2 * Math.sqrt(st) * 0.86; for (const k of KEYS) for (let i = 0; i < 3; i++) { vel[k] += ((W[k] - now[k]) * st - vel[k] * dm) * h / 3; now[k] += vel[k] * h / 3; } if (now.y < 0) { now.y = 0; vel.y = Math.max(0, vel.y); } } if (first) { Object.assign(now, W); first = false; }
    { const s = act?.sway?.(at)?.up ?? 0, F = A?.feet?.(at) ?? [1, 1]; feet.ground = root.position.y - s * root.scale.x; feet.step(dt, act && dead < 0 ? 1 - go : 0, F[0], F[1]); }
    root.updateMatrixWorld(true); u.set(0, 0, 1).applyQuaternion(root.quaternion); flat.setFromAxisAngle(up.set(0, 1, 0), Math.atan2(u.x, u.z)); const sw = act?.sway?.(at); inv.copy(root.quaternion).invert();
    // 고개와 가슴이 앞으로 쏠리면 문짝도 그만큼 밀려난다
    let push = 0; { u.setFromMatrixPosition(doll.bones[hd].matrixWorld).sub(root.position); bar.set(0, 0, 1).applyQuaternion(flat); const hz = u.dot(bar) / root.scale.x + 0.12, hy = u.y / root.scale.x, topY = now.y + HI * 2; u.setFromMatrixPosition(doll.bones[sp].matrixWorld).sub(root.position); const cz = u.dot(bar) / root.scale.x + 0.2, side = ramp(0.46, 0.2, Math.abs(now.x)) * Math.max(0, Math.cos(now.yaw)); if (dead < 0) push = Math.max(0, Math.max(cz + 0.13, hz + 0.09 * ramp(0.1, -0.05, hy - topY)) - now.z + now.lean * 1.0) * side; }
    q.copy(inv).multiply(flat).multiply(new THREE.Quaternion().setFromEuler(e.set(-now.lean, now.yaw, now.roll, 'YXZ'))); p.set(now.x, now.y + 0.022, now.z + push - (dead < 0 ? sw?.fwd ?? 0 : 0)).applyQuaternion(flat).applyQuaternion(inv); p.y -= sw?.up ?? 0; p.addScaledVector(up.set(0, 1, 0).applyQuaternion(q), HI);
    const drop = door.visible ? A?.drop?.(at) ?? 0 : 1; arms.begin();
    // 왼손은 손잡이를 쥐고 팔뚝은 문 뒤를 가로지른다
    bar.set(...BAR).applyQuaternion(q).add(p); f.set(-0.94, 0.16, 0.02).applyQuaternion(q); n.set(0, 0, -1).applyQuaternion(q); const hk = fig.at('hand_l').distanceTo(fig.at('middle_01_l')) / 0.0954 || 1; g.copy(bar).addScaledVector(f, -0.087 * hk).addScaledVector(n, -0.023 * hk); if (drop < 1) arms.put(1, g, f, n, 1 - drop);
    // 오른손의 렌치: 평소에는 허벅지 곁에 늘어뜨리고, 싸울 때는 비스듬히 든다. 걸을 때는 걸음에 맞춰 흔들린다
    if (dead < 0) { const sw2 = Math.sin(ph) * go, b = 0.004 * Math.sin(T * 1.7); club(arms, [-0.37, 0.8 + b + 0.02 * go, 0.07 - 0.1 * sw2], [0.05, -0.42 - 0.12 * sw2, 0.9], [0.02, -0.92, -0.35], 1); club(arms, [-0.34, 1.0 + b, 0.2 - 0.05 * sw2], [0.22, 0.5, 0.85], [0.06, -0.72, 0.6], hot); }
    A?.hand?.(at, arms); arms.step(dt, 60); if (drop < 0.02) { arms.wrist(1, u).sub(g); if (u.length() > 0.004) p.add(u); }
    door.position.copy(p); door.quaternion.copy(q); let fire = 0; for (const c of A?.clang ?? []) if (at >= c) fire = Math.max(fire, 1 - (at - c) / 0.13); fl.set(Math.max(0, fire), Math.floor(T * 30) * 1.7); fl.o.scale.setScalar(0.2 + 0.2 * (1 - fire));
  };
}

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
const quake = (t: number, a: number, k = 0.008) => k * Math.sin((t - a) * 62) * hump(a, a + 0.02, a + 0.04, a + 0.22, t);
/** 렌치를 쥔 오른손: 손목 자리 · 렌치가 뻗을 쪽 · 손가락이 향할 쪽 */
const club = (A: Arms, p: P3, d: P3, f: P3, k: number): void => { if (k > 0) { const [a, b] = clasp(d, f); A.put(0, p, a, b, k); } };
/** 렌치 내려치기와 문짝 모서리 찌르기의 맞는 순간 (초) */
const SWING = 0.36, JAB = 0.32;
const swing: Act = play({ keys: [[0, 'idle', 1.2], [1.1, 'idle', 2.1]], hit: SWING, heat: (t) => 1 + 1.2 * bell(SWING + 0.02, 0.1, t),
  // 문짝을 옆으로 열고 렌치를 어깨 뒤로 넘겼다가, 허리를 풀며 비스듬히 내려친다. 무게에 끌려 한 박자 늦게 거둔다
  sway: (t) => { const a = hump(0, 0.22, 0.26, 0.36, t), b = hump(0.25, SWING, 0.54, 1.06, t); return { fwd: -0.05 * a + 0.13 * b, up: -0.02 * a - 0.045 * b, pitch: -0.03 * a + 0.09 * b }; },
  bend: (t) => { const a = hump(0, 0.22, 0.26, 0.37, t), b = hump(0.24, SWING, 0.56, 1.06, t); return { ...squat(0.14 * a, 0.14 * a), thigh_l: [-0.14 * a - 0.38 * b, 0, 0], calf_l: [0.28 * a + 0.46 * b, 0, 0], foot_l: [-0.14 * a - 0.08 * b, 0, 0], thigh_r: [-0.14 * a + 0.24 * b, 0, 0], calf_r: [0.28 * a + 0.24 * b, 0, 0], foot_r: [-0.14 * a - 0.14 * b, 0, 0], spine_01: [-0.04 * a + 0.08 * b, -0.12 * a + 0.12 * b, 0], spine_02: [-0.08 * a + 0.12 * b, -0.2 * a + 0.2 * b, 0.06 * a], spine_03: [-0.08 * a + 0.1 * b, -0.24 * a + 0.26 * b, 0.06 * a], Head: [0.04 * a - 0.2 * b, 0.5 * a - 0.5 * b, 0], clavicle_r: [0, 0, -0.2 * a] } as Bend; } },
  { door: (t, s) => to(s, { x: 0.42, y: 0.12, z: 0.26, yaw: 0.95, lean: 0.1 }, hump(0.02, 0.24, 0.6, 1.06, t)),
    hand: (t, A) => { const a = hump(0, 0.21, 0.27, 0.35, t), b = hump(0.26, SWING, 0.46, 0.66, t), c = hump(0.44, 0.58, 0.68, 1.06, t); club(A, [-0.3, 1.66, -0.1], [0.05, 0.45, -0.9], [0.2, 0.9, 0.4], a); club(A, [-0.06, 1.12, 0.5], [0.25, 0.3, 0.9], [0.1, -0.75, 0.5], b); club(A, [-0.02, 0.86, 0.42], [0.45, -0.35, 0.8], [0.3, -0.8, 0.2], c); } });
const jab: Act = play({ keys: [[0, 'idle', 0.2], [1.0, 'idle', 1.1]], hit: JAB, heat: (t) => 1 + 1.1 * bell(JAB + 0.03, 0.1, t),
  // 문짝을 옆으로 눕혀 당겼다가 어깨를 실어 모서리로 짧게 찔러 민다
  sway: (t) => { const a = hump(0, 0.18, 0.22, 0.32, t), b = hump(0.21, JAB, 0.46, 0.96, t); return { fwd: -0.06 * a + 0.18 * b, up: -0.02 * a - 0.035 * b, pitch: 0.05 * b }; },
  bend: (t) => { const a = hump(0, 0.18, 0.22, 0.33, t), b = hump(0.2, JAB, 0.48, 0.96, t); return { ...squat(0.14 * a, 0.14 * a), thigh_l: [-0.14 * a - 0.46 * b, 0, 0], calf_l: [0.28 * a + 0.52 * b, 0, 0], foot_l: [-0.14 * a - 0.06 * b, 0, 0], thigh_r: [-0.14 * a + 0.26 * b, 0, 0], calf_r: [0.28 * a + 0.16 * b, 0, 0], foot_r: [-0.14 * a - 0.2 * b, 0, 0], spine_01: [0.05 * b, 0.1 * a - 0.12 * b, 0], spine_02: [0.06 * b, 0.18 * a - 0.2 * b, 0], spine_03: [0.05 * b, 0.2 * a - 0.24 * b, 0], Head: [-0.1 * b, -0.42 * a + 0.48 * b, 0] } as Bend; } },
  { door: (t, s) => { to(s, { x: 0.33, y: 0.24, z: 0.2, yaw: 0.6, lean: 0.12, roll: 0.16 }, hump(0, 0.17, 0.22, 0.32, t)); to(s, { x: 0.12, y: 0.3, z: 0.82, yaw: 0.1, lean: -0.1, roll: 0.32 }, hump(0.2, JAB, 0.46, 0.94, t)); }, hand: (t, A) => { const b = hump(0.04, 0.3, 0.5, 0.95, t); club(A, [-0.36, 1.02, -0.02], [0.1, 0.35, 0.9], [0.1, -0.8, 0.5], b); } });
/** 문짝 후려치기: 온몸을 왼쪽으로 감아 문짝을 뒤로 빼고, 0.38초에 가로로 크게 휘둘러 앞을 쓸어 낸다. 무게에 끌려 반 바퀴 더 돌았다가 돌아온다 */
export const SWEEP_AT = 0.38;
const sweepDoor: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.3, 'idle', 1.2]], heat: (t) => 1 + 1.8 * bell(SWEEP_AT, 0.14, t),
  sway: (t) => { const a = hump(0, 0.24, 0.28, 0.4, t), b = hump(0.28, 0.42, 0.62, 1.24, t); return { yaw: 0.42 * a - 0.62 * b, fwd: -0.05 * a + 0.2 * b, up: -0.045 * a - 0.05 * b, pitch: 0.05 * b }; },
  bend: (t) => { const a = hump(0, 0.24, 0.28, 0.4, t), b = hump(0.27, 0.42, 0.64, 1.24, t); return { thigh_l: [-0.24 * a - 0.5 * b, 0, 0.06 * b], calf_l: [0.46 * a + 0.6 * b, 0, 0], foot_l: [-0.22 * a - 0.1 * b, 0, 0], thigh_r: [-0.18 * a + 0.3 * b, 0, -0.1 * b], calf_r: [0.4 * a + 0.22 * b, 0, 0], foot_r: [-0.22 * a - 0.2 * b, 0, 0], spine_01: [0.05 * a + 0.05 * b, 0.14 * a - 0.16 * b, 0], spine_02: [0.05 * a + 0.06 * b, 0.22 * a - 0.24 * b, 0], spine_03: [0.04 * a + 0.05 * b, 0.26 * a - 0.28 * b, 0], Head: [-0.08 * a - 0.08 * b, -0.72 * a + 0.8 * b, 0] } as Bend; } },
  { door: (t, s) => { to(s, { x: 0.62, y: 0.2, z: 0.02, yaw: 1.35, lean: 0.06, roll: -0.12 }, hump(0, 0.23, 0.28, 0.4, t)); to(s, { x: 0.3, y: 0.3, z: 0.74, yaw: 0.35, lean: -0.08, roll: 0.1 }, hump(0.27, SWEEP_AT, 0.42, 0.5, t)); to(s, { x: -0.12, y: 0.26, z: 0.72, yaw: -0.65, lean: 0, roll: 0.16 }, hump(0.36, 0.48, 0.66, 1.2, t)); },
    hand: (t, A) => { const a = hump(0, 0.22, 0.28, 0.4, t), b = hump(0.3, 0.46, 0.66, 1.2, t); club(A, [-0.26, 1.12, 0.3], [0.2, 0.5, 0.85], [0.3, -0.5, 0.6], a); club(A, [-0.46, 1.06, -0.14], [-0.5, 0.2, 0.7], [-0.2, -0.9, -0.2], b); }, clang: [SWEEP_AT] });
/** 붙어 서!: 문짝을 앞에 세우고 렌치로 두 번 두드린다(0.30 · 0.52초). 두 번째에 불꽃이 튀고, 팔을 들어 모두 불러들인다 */
export const BANG_AT = [0.3, 0.52] as const;
const rally: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.4, 'idle', 1.3]], heat: (t) => 1 + 1.4 * bell(0.32, 0.07, t) + 2.4 * hump(0.46, 0.55, 0.9, 1.3, t), sway: (t) => { const c = hump(0.62, 0.8, 1.0, 1.35, t); return { up: -0.01 * (bell(0.3, 0.05, t) + bell(0.52, 0.05, t)) + quake(t, 0.52, 0.004), pitch: -0.03 * c }; },
  bend: (t) => { const a = hump(0, 0.16, 0.56, 0.72, t), b1 = bell(0.3, 0.05, t) + bell(0.52, 0.05, t), c = hump(0.6, 0.8, 1.02, 1.36, t); return { ...squat(0.14 * a + 0.04 * c, 0.18 * a + 0.05 * c), spine_01: [0.03 * a, 0.02 * a, 0], spine_02: [0.05 * a - 0.08 * c, -0.05 * a + 0.12 * b1 - 0.1 * c, 0], spine_03: [0.04 * a - 0.08 * c, -0.08 * a + 0.14 * b1 - 0.14 * c, 0.06 * c], Head: [-0.04 * a - 0.12 * c, 0.1 * a + 0.5 * c, 0.05 * c], clavicle_r: [0, 0, -0.2 * c] } as Bend; } },
  { door: (t, s) => { const k = hump(0, 0.15, 1.0, 1.36, t); to(s, { x: 0.2, z: 0.44, yaw: 0.2, lean: 0.06 }, k); to(s, { y: 0 }, ramp(0, 0.12, t)); },
    hand: (t, A) => { const a = hump(0, 0.17, 0.56, 0.72, t), hit = Math.max(hump(0.22, 0.3, 0.31, 0.4, t), hump(0.44, 0.52, 0.53, 0.62, t)), c = hump(0.6, 0.79, 1.02, 1.36, t); club(A, [-0.34, 1.3, 0.3], [-0.1, 0.75, 0.6], [0.3, -0.45, 0.8], a); club(A, [-0.24, 1.18, 0.46], [0.75, 0.3, 0.6], [0.45, -0.35, 0.8], hit); club(A, [-0.3, 1.9, 0.02], [0.2, 0.7, -0.65], [0, 0.7, 0.7], c); }, clang: [0.3, 0.52] });
/** 격벽 내리기: 문짝을 가슴까지 뽑아 올려 0.45초에 앞땅에 내리박고, 어깨를 대고 밀어 벽이 펼쳐지는 동안 버틴다 */
export const PLANT_AT = 0.45;
const plantDoor: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.5, 'idle', 1.4]], heat: (t) => 1 + 2.6 * hump(0.38, 0.5, 1.0, 1.45, t), sway: (t) => { const b = hump(0.32, PLANT_AT, 1.0, 1.44, t); return { up: 0.03 * hump(0.05, 0.28, 0.32, 0.43, t) + quake(t, PLANT_AT, 0.011), fwd: 0.12 * b, pitch: 0.05 * b }; },
  bend: (t) => { const a = hump(0, 0.27, 0.32, 0.44, t), b = hump(0.32, 0.47, 1.0, 1.46, t); return { ...squat(0.1 * a, 0.1 * a), thigh_l: [-0.1 * a - 0.62 * b, 0, 0], calf_l: [0.2 * a + 0.86 * b, 0, 0], foot_l: [-0.1 * a - 0.24 * b, 0, 0], thigh_r: [-0.1 * a + 0.16 * b, 0, 0], calf_r: [0.2 * a + 0.56 * b, 0, 0], foot_r: [-0.1 * a - 0.3 * b, 0, 0], spine_01: [-0.08 * a + 0.12 * b, 0, 0], spine_02: [-0.1 * a + 0.12 * b, 0.08 * b, 0], spine_03: [-0.1 * a + 0.1 * b, 0.12 * b, 0], Head: [-0.06 * a - 0.24 * b, -0.18 * b, 0] } as Bend; } },
  { door: (t, s) => { to(s, { x: 0.05, z: 0.62, yaw: 0, lean: 0.04, roll: 0 }, hump(0, 0.24, 1.05, 1.44, t)); to(s, { y: 0.5, lean: 0.16 }, hump(0.02, 0.27, 0.33, PLANT_AT, t)); to(s, { y: 0 }, ramp(0.33, PLANT_AT, t)); },
    hand: (t, A) => { const a = hump(0.02, 0.24, 0.32, 0.46, t), b = hump(0.36, 0.52, 1.0, 1.42, t); club(A, [-0.24, 1.36, 0.2], [0.5, 0.6, 0.35], [0.2, 0.7, 0.5], a); club(A, [-0.2, 1.14, 0.2], [-0.55, 0.8, -0.1], [0.75, 0.45, 0.3], b); }, clang: [PLANT_AT] });
/** 열하루째: 문짝을 머리 위까지 들었다가 0.60초에 박아 세우고, 무릎을 굽혀 등과 어깨로 떠받친다. 이를 악문 채 1.7초까지 버티다가 일어선다 */
export const HOLD_AT = 0.6;
const eleventh: Act = play({ whole: true, keys: [[0, 'idle', 0], [0.42, 'idle', 0.4], [0.72, 'kneel', 0.7], [1.65, 'kneel', 0.82], [2.3, 'idle', 0.9]], heat: (t) => 1.2 + 3.2 * hump(0.4, 0.66, 1.6, 2.25, t), sway: (t) => { const b = hump(0.44, 0.64, 1.6, 2.2, t); return { up: 0.05 * hump(0.08, 0.34, 0.4, 0.54, t) + quake(t, HOLD_AT, 0.013), fwd: 0.1 * b + 0.006 * Math.sin(t * 46) * hump(0.8, 1.0, 1.5, 1.7, t) }; },
  bend: (t) => { const a = hump(0, 0.34, 0.42, 0.58, t), b = hump(0.44, 0.66, 1.6, 2.2, t), tr = Math.sin(t * 46) * 0.008 * hump(0.7, 0.9, 1.5, 1.7, t); return { spine_01: [-0.12 * a - 0.12 * b, 0.1 * b, 0], spine_02: [-0.16 * a - 0.12 * b + tr, 0.16 * b, 0.05 * b], spine_03: [-0.14 * a - 0.08 * b, 0.2 * b, 0.08 * b], neck_01: [-0.05 * b, 0, 0], Head: [-0.24 * a - 0.1 * b, -0.12 * b + tr, -0.1 * b], clavicle_r: [0, 0, -0.18 * a], clavicle_l: [0, 0, 0.18 * a] } as Bend; } },
  { door: (t, s) => { to(s, { x: 0.02, z: 0.42, yaw: 0, lean: 0.08, roll: 0 }, hump(0, 0.28, 1.75, 2.24, t)); to(s, { y: 0.7, lean: 0.26 }, hump(0.02, 0.35, 0.44, HOLD_AT, t)); to(s, { y: 0, lean: 0.03, z: 0.86 }, hump(0.44, HOLD_AT, 1.75, 2.24, t)); },
    hand: (t, A) => { const a = hump(0.02, 0.3, 0.44, 0.6, t), b = hump(0.46, 0.66, 1.6, 2.15, t); club(A, [-0.24, 1.66, 0.18], [0.5, 0.65, 0.3], [0.1, 0.8, 0.5], a); club(A, [-0.2, 0.98, 0.56], [-0.55, 0.8, -0.1], [0.75, 0.45, 0.3], b); }, feet: (t) => { const k = 1 - hump(0.42, 0.56, 1.75, 2.1, t); return [1, k]; }, clang: [HOLD_AT] });
/** 쓰러짐: 문짝을 짚고 버티다 무릎이 꺾이고, 손을 놓친 문짝이 앞으로 쿵 넘어간 뒤 옆으로 무너져 눕는다 */
const fall: Act = play({ keys: [[0, 'hit', 0.06], [0.22, 'hit', 0.26], [0.7, 'kneel', 0.6], [1.05, 'kneel', 0.72], [1.75, 'death', 2.0], [2.15, 'death', 2.38]], heat: (t) => 1.1 - ramp(0.8, 2.2, t), sway: (t) => ({ fwd: -0.1 * hump(0, 0.16, 0.3, 0.8, t) }),
  bend: (t) => { const s = hump(0.4, 0.8, 1.05, 1.6, t); return { spine_02: [-0.05 * s, 0, 0], spine_03: [-0.02 * s, 0, 0], neck_01: [0.08 * s, 0, 0], Head: [0.16 * s, 0.1 * ramp(1.5, 2, t), 0] } as Bend; } },
  { door: (t, s) => { const d = ramp(1.0, 1.45, t) ** 2; Object.assign(s, { x: 0.16, y: 0.02 * d, z: 0.48 + 0.42 * ramp(0.35, 0.75, t), yaw: 0.14, lean: mix(0.08, -1.53, d) + 0.05 * bell(1.52, 0.04, t), roll: 0 }); }, drop: (t) => ramp(0.85, 1.08, t) });

export const martaMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.72, heft: 0.8, lean: 0.03, gear: doorGear,
  // 걸음: 서두르지 않는다. 디딜 때마다 문짝의 무게가 왼쪽으로 실렸다가 돌아온다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.013 * d, bend: { spine_01: [0, 0, -0.025], spine_02: [0.03 + 0.02 * d, -0.06 * s, 0.03 * s], Head: [-0.03 - 0.02 * d, 0.05 * s, 0.02 - 0.02 * s], upperarm_r: [0.14 * s, 0, -0.1], lowerarm_r: [-0.3 + 0.1 * s, 0, 0] } }; },
  attacks: [swing, press(jab, 0.9)],
  casts: { mta_bash: sweepDoor, mta_close: rally, mech_marta: plantDoor, ult: eleventh },
  death: fall,
};
/** 귀환 자세 (home.ts): 문짝을 옆에 세워 짚고 렌치를 어깨에 걸친 채, 뒤에서 켜지는 불빛을 어깨 너머로 돌아본다 */
export const martaHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.6 * ramp(1, 3, t),
  bend: (t) => { const u = ramp(0.3, 1.0, t), l = ramp(1.6, 2.4, t); return { spine_02: [-0.03 * u, -0.05 * l, 0], spine_03: [-0.04 * u, -0.1 * l, 0.03 * u], Head: [0.03 * u - 0.05 * l, -0.62 * l, -0.05 * l] } as Bend; } },
  { door: (t, s) => { to(s, { x: 0.42, z: 0.24, yaw: 0.42, lean: 0.09 }, ramp(0, 0.6, t)); to(s, { y: 0.2 }, hump(0.05, 0.35, 0.45, 0.66, t)); }, hand: (t, A) => club(A, [-0.27, 1.32, 0.2], [0.1, 0.5, -0.85], [0.1, 0.8, 0.45], ramp(0.5, 1.1, t)), clang: [0.62] });

/* ───────────── 따로 서는 소품 ───────────── */
/** 격벽 한 칸: 뿌리(x 0)에서 +x 로 너비 0.84. 물결진 철판, 테, 대갈못, 버팀대 */
const PW = 0.84, THICK = 2.1, wallBits = once(() => {
  const o: Dye[] = [], lit: Dye[] = [], c = PW / 2, h = 1.46;
  { const nx = 40, ny = 8, pos: number[] = [], col: number[] = [], ix: number[] = []; for (const s of [1, -1]) { const b0 = pos.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = 0.05 + (PW - 0.1) * i / nx, y = 0.12 + (h - 0.22) * j / ny, w = Math.max(-1, Math.min(1, 2.1 * Math.sin((x - 0.05) / (PW - 0.1) * PI * 10))), z = s * 0.018 + 0.018 * w + 0.012 * Math.sin(x * 9 + y * 4) * Math.sin(y * 6); pos.push(x, y, z); const k = (0.72 + 0.28 * (w * s * 0.5 + 0.5)) * (0.86 + 0.14 * Math.sin(x * 31 + y * 17) * Math.sin(y * 23)) * (0.72 + 0.28 * ramp(0, 0.5, y)), r = 0.3 * ramp(0.45, 0.05, y); col.push(k * (1 + 0.1 * r), k * (1 - 0.4 * r), k * (1 - 0.7 * r)); if (i < nx && j < ny) { const a = b0 + i * (ny + 1) + j, d = a + ny + 1; if (s > 0) ix.push(a, d, a + 1, a + 1, d, d + 1); else ix.push(a, a + 1, d, a + 1, d + 1, d); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); o.push([0x6f7476, g]); }
  for (const y of [0.09, 0.78, h - 0.07]) { o.push([y > 1 ? PAINT : 0x565b5e, slab([PW - 0.03, PW - 0.03], 0.12, [0.1, 0.1], 0.97), M([c, y, 0])]); for (const s of [1, -1]) for (let i = 0; i < 5; i++) o.push([BARE, nail(0.017, 6), M([0.1 + i * (PW - 0.2) / 4, y, s * 0.05], [0, s > 0 ? 0 : PI, 0])]); }
  for (const x of [0.05, PW - 0.05]) o.push([0x565b5e, slab([0.09, 0.075], h, [0.12, 0.1], 0.94), M([x, h / 2, 0])]); o.push([DARK, turn([[0, 0], [0.034, 0.004], [0.034, h - 0.08], [0, h - 0.07]], 12, 0.5), M([PW, 0.03, 0])]); for (const y of [0.25, 0.72, 1.2]) o.push([BARE, turn([[0.036, -0.035], [0.044, -0.03], [0.044, 0.03], [0.036, 0.035]], 12, 0.4), M([PW, y, 0])]);
  // 비스듬한 버팀대와 땅에 박힌 발톱, 위쪽 줄무늬와 경고등
  o.push([DARK, slab([0.05, 0.05], 1.04, [0.03, 0.03]), M([c, 0.44, -0.06], [0, 0, 0.75])], [DARK, slab([0.12, 0.05], 0.1, [0.3, 0.08]), M([c, 0.045, 0])], [DARK, sweep([[c, 0.74, -0.05], [c, 0.4, -0.16], [c, 0.03, -0.36]], [[0.03, 0.022], [0.03, 0.022], [0.045, 0.03]], { seg: 8 })]);
  for (let i = 0; i < 6; i++) { const x = 0.1 + i * 0.115, sh = new THREE.Shape([[x, -0.045], [x + 0.05, -0.045], [x + 0.085, 0.045], [x + 0.035, 0.045]].map(([a, b]) => new THREE.Vector2(a, b))); o.push([AMB, new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: false }), M([0, h - 0.07, 0.0485])]); } o.push([DARK, slab([0.13, 0.11], 0.05, [0.08, 0.06]), M([c, h + 0.005, 0])]); lit.push([0xffffff, turn([[0, 0.05], [0.02, 0.046], [0.032, 0.03], [0.035, 0]], 12), M([c, h + 0.03, 0])], [0xffffff, soft(PW - 0.24, 0.014, 0.012, 0.004), M([c, 0.7, 0.054])]);
  // 옆에서 봐도 벽으로 읽히게 앞뒤로 두툼하게 늘린다
  const out = { hull: dye(o), lit: dye(lit) }; for (const g of [out.hull, out.lit]) { g.scale(1, 1, THICK); g.computeBoundingSphere(); } return out;
});
/**
 * 격벽: 가운데 마르타의 문짝, 양옆으로 접혀 있던 철벽이 두 칸씩 펼쳐진다 (다 펴면 너비 약 4.2 m, 높이 1.5 m, 앞 +z).
 * update(t 초, spread 0~1 0 문짝만 · 1 다 펼침, hit 0~1 맞은 번쩍임, sink 0~1 땅으로 가라앉아 사라짐)
 */
export function bulkhead(tint: THREE.ColorRepresentation = 0xf0964a, scale = 1): Prop<[t: number, spread: number, hit?: number, sink?: number]> {
  const root = new THREE.Group(), inner = new THREE.Group(); root.scale.setScalar(scale); root.add(inner); const C = new THREE.Color(tint), live = liveOf(C), hull = paint(HULL, live), lamp = paint({ color: C.getHex(), kind: 'glow', glow: 3.2 }, live), D = doorBits(), P = wallBits(), put = (to2: THREE.Object3D, B: { hull: THREE.BufferGeometry; lit: THREE.BufferGeometry }) => { for (const [g, m] of [[B.hull, hull], [B.lit, lamp]] as const) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = m === hull; o.frustumCulled = false; to2.add(o); } };
  const door = new THREE.Group(); door.scale.set(1.2, 1.2, 2); door.position.set(0, HI * 1.2 + 0.02, 0.05); put(door, D); inner.add(door);
  const sides = [1, -1].map((s) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * (HW * 1.2 - 0.03), 0, -0.02); a.rotation.y = s > 0 ? 0 : PI; b.position.x = PW; const A = new THREE.Group(), Bq = new THREE.Group(); /* 오른쪽은 반 바퀴 돌려 달고 칸마다 앞뒤를 되돌린다 */ if (s < 0) { A.scale.z = -1; Bq.scale.z = -1; } put(A, P); put(Bq, P); a.add(A, b); b.add(Bq); inner.add(a); return { s, a, b }; }); propLag(root);
  return { root, update(t, spread, hit = 0, sink = 0) { const u = Math.min(1, Math.max(0, spread)), k = Math.min(1, Math.max(0, sink)); root.visible = u + (1 - k) > 0.001 && k < 1; const back = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (u - a) / (b - a))); return 1 - (1 - x) ** 3 * Math.cos(x * 5); }, p1 = back(0, 0.62), p2 = back(0.34, 1);
    // 첫 칸은 문 뒤에서 젖혀 나오고, 둘째 칸은 그 끝에서 다시 펴진다. 다 펴지면 살짝 안쪽으로 굽은 벽이 된다
    for (const { s, a, b } of sides) { a.visible = u > 0.01; a.rotation.y = (s > 0 ? 0 : PI) + s * mix(PI * 0.93, 0.12, p1); b.rotation.y = -s * mix(PI * 0.97, -0.1, p2); a.position.y = -0.08 * (1 - p1); }
    live.uTime.value = t; live.uFlash.value = 0.35 * hit; live.uHeat.value = (0.5 + 0.5 * ramp(0.6, 1, u)) * (1 + 0.15 * Math.sin(t * 4)) + 1.6 * hit; inner.position.set(0.012 * Math.sin(t * 70) * hit, -1.75 * k * k * (3 - 2 * k), -0.03 * hit); inner.rotation.x = -0.02 * hit; }, dispose() { root.removeFromParent(); hull.dispose(); lamp.dispose(); } };
}
