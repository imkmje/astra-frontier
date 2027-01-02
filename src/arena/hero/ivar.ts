/**
 * 이바르: 해가 석 달 뜨지 않는 해안의 등대수. 서리가 앉은 짧은 곱슬머리와 수염, 두꺼운 잿빛 털깃, 짙은 누비 외투 위에 닳은 흰 판을 덧댔다. 판 사이로 푸른 빛줄이 지난다.
 * 등대 렌즈를 단 긴 신호총을 두 손으로 쥐고, 등에는 불씨를 담은 등을 멨다.
 */
import { mold } from './mold';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { faceOf } from './face';
import { ramp, sym, type Forge, type P2 } from './forge';
import { beardTone, bristles, OCT, peel, slab, stubble } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { itemsOf, mix, rnd, spot, stick, strap, type P3 } from './lady';
import { trunk } from './limbs';
import { band } from './mantle';
import type { Shape } from './physique';
import type { Mats } from './velo';

const TAU = PI * 2;
/** 바람을 오래 맞은 단단한 몸: 어깨가 넓고 몸통이 두툼하다 */
export const ivarShape: Shape = { clavicle: [1.1, 1.05], neck_01: [0.9, 1.12], pelvis: [1, 1.05], spine_01: [1, 1.08], spine_02: [1.01, 1.1], spine_03: [1.02, 1.1, 1.06], upperarm: [1.01, 1.1], lowerarm: [1.02, 1.12], hand: [1.08, 1.1], thigh: [0.99, 1.08], calf: [1, 1.1], foot: [1.05, 1.1], Head: [1, 1.01] };

/** 예순 줄의 깊은 얼굴: 넓은 콧방울, 도톰한 입술, 무거운 눈두덩, 처진 볼 */
const face = () => mold({ male: 1, african: 0.75, maleOld: 0.45, 'head-oval': 0.4, 'nose-volume-incr': 0.3, 'x-mouth-corner-puller': 0.3 }, { brow: { y: 0.0145, arch: 0.0048, th: 0.0034, n: 150 }, lipK: 0.4, lash: 0.6, lift: 1.35 }, { tall: 0.945, wide: 1.09, jaw: 1 });
/** 머리털이 난 선: 이마가 조금 벗어졌다 */
const line = (x: number, z: number): number => { const y = z > 0.02 ? 0.073 + (z - 0.02) * 0.2 : z > -0.01 ? 0.034 + (z + 0.01) * 1.3 : z > -0.03 ? -0.014 + (z + 0.03) * 2.4 : z > -0.046 ? -0.021 : -0.021 + 0.028 * ramp(-0.046, -0.054, z) - ramp(-0.08, -0.105, z) * 0.08; return y + 0.005 * Math.exp(-(((Math.abs(x) - 0.046) / 0.013) ** 2)) * ramp(0, 0.02, z); };

export function ivar(f: Forge, m: Mats): void {
  const coat = m({ color: 0x232c36, kind: 'cloth', rough: 0.95, freq: 210, bump: 1.7 }), quilt = m({ color: 0x1a2129, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.4 }), trou = m({ color: 0x272b31, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.6 }), hide = m({ color: 0x3f342b, kind: 'hide', rough: 0.68, freq: 190, bump: 1 }), black = m({ color: 0x15171a, kind: 'cloth', rough: 0.85, freq: 420, bump: 1.4 }), boot = m({ color: 0x24211f, kind: 'hide', rough: 0.66, freq: 170, bump: 1 }), wool = m({ color: 0x8d8f92, kind: 'cloth', rough: 1, freq: 150, bump: 3 }), rime = m({ color: 0xdfeaf0, kind: 'cloth', rough: 0.8, freq: 160, bump: 1.6 });
  const plate = m({ color: 0xb4babd, kind: 'steel', metal: 0.12, rough: 0.55, freq: 46, bump: 0.8, chip: { color: 0x535c62, amt: 0.09, freq: 34 } }), seam = m({ color: 0x20262a, kind: 'steel', metal: 0.5, rough: 0.55, freq: 80, bump: 0.8 }), gun = m({ color: 0x39424a, kind: 'steel', metal: 0.8, rough: 0.4, freq: 60, bump: 0.9 }), brass = m({ color: 0xa8813f, kind: 'steel', metal: 1, rough: 0.34, freq: 40, bump: 0.5 }), light = m({ color: 0x3a9dff, kind: 'glow', glow: 1.7, pulse: 0.12 }), mint = m({ color: 0x6ff0bc, kind: 'glow', glow: 2.3, pulse: 0.18 }), lens = m({ color: 0xd8fff0, kind: 'glow', glow: 3.2, pulse: 0.15 }), glass = m({ color: 0x9fd8cc, kind: 'steel', metal: 0.2, rough: 0.12, freq: 12, bump: 0.2, coat: 1 });
  const skin = m({ color: 0x76492f, kind: 'stone', rough: 0.5, freq: 180, bump: 0.45 }), grey = m({ color: 0x8d9093, kind: 'steel', metal: 0, rough: 0.75, freq: 160, bump: 0.8 }), dark = m({ color: 0x35302d, kind: 'steel', metal: 0, rough: 0.8, freq: 160, bump: 0.8 }), frost = m({ color: 0xdde6ea, kind: 'steel', metal: 0, rough: 0.7, freq: 160, bump: 0.6 }), eyeW = m({ color: 0xcfc9bf, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x3a2417, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x080808, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const g = f.fig, K = new Kit(f), B = K.body, k0 = K.k, w = B.mean / 0.133, H = g.at('Head'), n = g.at('neck_01'), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;
  f.suit(coat, coat, 0.008, (b) => /spine|clav|upperarm|lowerarm/.test(b)); f.suit(trou, trou, 0.004, (b) => /pelvis|thigh|calf/.test(b)); f.suit(hide, hide, 0.004, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0005, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.012));

  /* ── 얼굴 · 서리 앉은 머리와 수염 ── */
  const fk = 1.16, fa: P3 = [0, H.y + 0.112, H.z + 0.083], fi = f.mark(); faceOf(f, face(), { skin, hair: grey, lock: grey, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]); const it = itemsOf(f); it.splice(it.length - 55, 55); const Q = it[fi].geo;
   
  const chin = (x: number, y: number) => Math.exp(-((x / 0.036) ** 2) - ((y + 0.09) / 0.026) ** 2), crop = (x: number, y: number, z: number) => y - line(x, z);
  beardTone(Q, fa, fk, [0.95, 1.1, 1.25], 0.6);
  f.part(bristles(Q, fa, fk, 3800, (x, y, z) => stubble(x, y, z) ** 0.9, (x, y, _z, r) => { const c = chin(x, y); return { len: (0.008 + 0.008 * c) * (0.7 + 0.6 * r), lay: [x * 7 + 0.9 * (r - 0.5), -0.9, 0.4], w: 0.0021, c: 0.5 + 0.9 * r }; }, 4), grey, 'Head');
  f.part(bristles(Q, fa, fk, 900, (x, y, z) => ramp(0.3, 0.85, stubble(x, y, z)) * (0.35 + chin(x, y)), (x, _y, _z, r) => ({ len: 0.01 + 0.007 * r, lay: [x * 8, -0.9, 0.5], w: 0.002, c: 0.7 + 0.5 * r }), 21), frost, 'Head');
  // 콧수염은 아직 검은 올이 섞였다
  f.part(bristles(Q, fa, fk, 500, (x, y) => Math.exp(-((x / 0.024) ** 2) - ((y + 0.05) / 0.006) ** 2), (x, _y, _z, r) => ({ len: 0.009 + 0.004 * r, lay: [x * 22, -1, 0.35], w: 0.0019, c: 0.6 + 0.8 * r }), 9), dark, 'Head');
  // 짧게 친 희끗한 곱슬머리: 이르마와 같은 법으로, 낮은 바탕 위에 잔 올을 촘촘히 심고 군데군데 서리 맞은 올을 섞는다
  const wool2 = (x: number, y: number, z: number, d: number) => { const v = Math.sin(Math.floor(x * d + 0.8 * Math.sin(y * d * 0.9)) * 12.99 + Math.floor(y * d + 0.8 * Math.sin(z * d * 0.8)) * 78.23 + Math.floor(z * d + 0.8 * Math.sin(x * d * 1.1)) * 37.72) * 43758.5; return v - Math.floor(v); }, tall = (y: number) => ramp(0.03, 0.085, y);
  const cap = peel(Q, fa, fk, (x, y, z) => crop(x, y, z) - 0.001, (h, x, y) => ({ up: (0.0015 + 0.0035 * tall(y)) * ramp(0, 0.014, h) + 0.0045 * tall(y) + 0.0012 * Math.sin(x * 330 + y * 240) * Math.sin(y * 310 - x * 190), tone: 0.64, skin: ramp(0.013, 0.001, h) }), [0.66, 0.4, 0.28]); f.part(cap, grey, 'Head');
  const curl = (n: number, seed: number, d: number, w: number, len: number, from: number, white = false) => f.part(bristles(cap, fa, fk, n, (x, y, z) => ramp(from, from + 0.004, crop(x, y, z)), (x, y, z, r) => { const c = wool2(x, y, z, d), a = c * TAU * 3 + (r - 0.5) * 1.6; return { len: len * (0.65 + 0.35 * tall(y)) * (0.7 + 0.6 * r), lay: [1.5 * Math.sin(a), 1.5 * Math.cos(a), 1.5 * Math.sin(a * 1.7 + 1)], w, c: 0.58 + 0.5 * c + 0.3 * (r - 0.5) }; }, seed), white ? frost : grey, 'Head');
  curl(7800, 3, 300, 0.0025, 0.0058, -0.003); curl(3000, 15, 480, 0.0019, 0.0072, 0); curl(1100, 27, 400, 0.0021, 0.0078, 0.004, true);

  /* ── 누비 외투와 털깃 ── */
  const T = trunk(f, [[0, 1.505, 0.1, 0.09, 0.1, -0.03], [0.1, 1.484, 0.15, 0.114, 0.134, -0.034], [0.22, 1.432, 0.202, 0.15, 0.17, -0.034], [0.4, 1.34, 0.212, 0.178, 0.184, -0.024], [0.6, 1.22, 0.202, 0.174, 0.172, -0.012], [0.8, 1.08, 0.195, 0.168, 0.162, -0.004], [1, 0.88, 0.222, 0.192, 0.194, -0.004]], (a, v) => 0.006 * Math.abs(Math.sin(v * 30)) * ramp(0.42, 0.55, v) + 0.002 * Math.sin(a * 13));
  drape(f, coat, { u: 60, v: 34, loop: true, lining: 0.008, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.74 + 0.3 * n2(u * 20, v * 16, 4) }, quilt);
  const CR: P3 = [0, n.y + 0.012, n.z - 0.004], col = (a: number, b: number, up = 0): P3 => { const C = Math.cos(a), back = ramp(0.2, -0.8, C), gap = Math.exp(-((Math.atan2(Math.sin(a), C) / 0.34) ** 2)), R = 0.15 + 0.014 * back - 0.004 * gap, t = (0.05 + 0.014 * back) * (1 - 0.45 * gap) + up, h = 0.066 + 0.034 * back - 0.024 * gap; return [Math.sin(a) * (R * 1.08 + Math.cos(b) * t), CR[1] + 0.036 * back - 0.055 * Math.max(0, C) ** 2 - 0.035 * gap + Math.sin(b) * h * (1 + up * 8) + Math.cos(b) * -0.012, CR[2] + C * (R * 0.98 + Math.cos(b) * t)]; };
  drape(f, wool, { u: 180, v: 42, loop: true, at: (u, v) => { const a = u * TAU + PI, b = -v * TAU; return col(a, b, 0.02 * (Math.sqrt(n2(a * 17 + 40, b * 4.4 + 40, 3)) + 0.6 * n2(a * 38 + 90, b * 11 + 60, 8) - 0.8)); }, keep: () => 1, tone: (u, v) => 0.42 + 0.95 * n2(u * TAU * 17 + PI * 17 + 40, 40 - v * TAU * 4.4, 3), weigh: () => [['spine_03', 0.75], ['neck_01', 0.25]] });
  for (let i = 0; i < 46; i++) { const a = rnd(i) * TAU, b = mix(0.7, 2.3, rnd(i + 300)), r = 0.004 + 0.005 * rnd(i + 90); f.part(ball(r * 1.6, r * 0.45, r * 1.3, 6), rime, 'spine_03', M(col(a, b, 0.006), [rnd(i), rnd(i + 5) * 3, 0]), 0.8 + 0.3 * rnd(i + 40)); }

  /* ── 흰 가슴판과 푸른 빛줄 ── */
  const F = (p: P2[]): P2[] => p.map(([a, b]) => [a * w, b * k0]), E = { w: 0.007, h: 0.003, mat: seam };
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.026, gap: 0.046, cell: 0.016, trim: E, crease: 0.45, bulge: (s, l) => { const a = Math.abs(s) / w, q = l / k0; return 0.02 * Math.exp(-(((a - 0.08) / 0.08) ** 2) - ((q - 0.42) / 0.1) ** 2); }, grooves: [{ line: F([[0, 0.5], [0, 0.4], [0.04, 0.37]]), w: 0.003, d: 0.008, mat: seam }, { line: F([[0, 0.4], [-0.04, 0.37]]), w: 0.003, d: 0.008, mat: seam }, { line: F([[0.19, 0.35], [0.11, 0.33], [0.04, 0.29], [0, 0.29]]), w: 0.0035, d: 0.009, mat: seam, both: true }], out: F(sym([[0, 0.5], [0.06, 0.506], [0.1, 0.54], [0.142, 0.53], [0.18, 0.46], [0.192, 0.36], [0.15, 0.27], [0.075, 0.232], [0, 0.226]])) });
  f.plate({ on: B, mat: plate, bone: 'spine_01', th: 0.02, gap: 0.062, cell: 0.018, trim: E, crease: 0.35, out: F(sym([[0, 0.21], [0.075, 0.216], [0.12, 0.226], [0.128, 0.15], [0.092, 0.1], [0, 0.086]])) });
  const glow = (a: number, l: number, ww: number, hh: number, up: number, roll = 0, mat = light) => f.part(slab([ww, ww], hh, [0.007, 0.007], 0.7), mat, l > 0.25 ? 'spine_03' : 'spine_01', stick(B, a, l * k0, up, roll));
  glow(0, 0.452, 0.056, 0.0075, 0.081); for (const s of [1, -1]) { glow(s * 0.42, 0.468, 0.04, 0.0065, 0.09, s * 0.35); glow(s * 0.98, 0.385, 0.008, 0.052, 0.08, s * 0.25); glow(s * 0.5, 0.155, 0.042, 0.006, 0.09, s * 0.3); }
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.02, gap: 0.046, cell: 0.02, trim: E, crease: 0.35, out: F(sym([[0, 0.55], [0.09, 0.555], [0.14, 0.5], [0.155, 0.38], [0.12, 0.27], [0, 0.25]])).map(([a, b]): P2 => [a + K.back, b]) });
  for (const s of [1, -1]) { const p: Array<{ p: P3; n: P3 }> = [[0.66, 0.5, 0.088], [0.9, 0.56, 0.08], [1.2, 0.605, 0.064], [1.7, 0.612, 0.06], [2.2, 0.57, 0.066], [2.5, 0.5, 0.078]].map(([a, l, up]) => { const q = spot(B, s * a, l * k0, up), o = spot(B, s * a, l * k0, up + 0.05).sub(q); return { p: q.toArray() as P3, n: [o.x, o.y + (l > 0.55 ? 0.05 : 0), o.z] as P3 }; }); f.part(strap(p, 0.036, 0.007, 32), black, 'spine_03'); }

  /* ── 허리: 가죽 띠, 등잔 주머니 ── */
  band(f, T, hide, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.82]), -0.062, 0.012, 64); { const p = T.at(0, 0.82, 0.02); f.part(slab([0.07, 0.07], 0.06, [0.016, 0.016]), brass, 'pelvis', p); f.part(soft(0.03, 0.012, 0.012, 0.003), light, 'pelvis', [p[0], p[1], p[2] + 0.006]); }
  for (const a of [0.8, 1.35, -0.85, -1.4]) { const p = T.at(a, 0.88, 0.03); f.part(slab([0.076, 0.08], 0.092, [0.042, 0.046]), hide, 'pelvis', M(p, [0, a, 0])); f.part(slab([0.084, 0.082], 0.036, [0.05, 0.048]), boot, 'pelvis', M([p[0], p[1] + 0.032, p[2]], [0, a, 0])); }

  /* ── 등: 불씨를 담은 등대 등. 놋쇠 살 사이로 초록 불이 돈다 ── */
  { const c: P3 = [0, 1.26, -0.275]; f.part(slab([0.2, 0.22], 0.3, [0.07, 0.08]), hide, 'spine_02', [0, 1.24, -0.215]);
    for (const [y, r] of [[-0.13, 0.082], [0.13, 0.082]] as P2[]) f.part(turn([[0, -0.018], [r * 0.9, -0.017], [r, -0.006], [r, 0.006], [r * 0.9, 0.017], [0, 0.018]], 20, 0.5), brass, 'spine_02', [c[0], c[1] + y, c[2]]); f.part(turn([[0.06, 0], [0.05, 0.03], [0.02, 0.05], [0.008, 0.07], [0, 0.072]], 18), brass, 'spine_02', [c[0], c[1] + 0.146, c[2]]); f.part(ring(0.02, 0.004, 16), brass, 'spine_02', [c[0], c[1] + 0.232, c[2]]);
    f.part(turn([[0.062, -0.115], [0.067, 0], [0.062, 0.115]], 20), glass, 'spine_02', c); f.part(ball(0.036, 0.075, 0.036, 14), mint, 'spine_02', c); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; f.part(sweep([[c[0] + Math.cos(a) * 0.073, c[1] - 0.12, c[2] + Math.sin(a) * 0.073], [c[0] + Math.cos(a) * 0.077, c[1], c[2] + Math.sin(a) * 0.077], [c[0] + Math.cos(a) * 0.073, c[1] + 0.12, c[2] + Math.sin(a) * 0.073]], [[0.0055, 0.0055]], { seg: 6 }), i % 2 ? brass : mint, 'spine_02'); } }

  /* ── 팔다리 ── */
  const mk = f.mark();
  cover(f, coat, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: -0.03, l1: AL + FL - 0.05, u: 26, v: 46, top: 'clavicle_l', ease: (l, a) => 0.017 + 0.006 * Math.abs(Math.sin(l * 34)) + 0.6 * fold(AL, AL + FL)(l, a), tone: (u, v) => 0.74 + 0.32 * n2(u * 14, v * 20, 5) });
  { const up = -PI / 2 * K.arm.mean, mv = (p: P2[]): P2[] => p.map(([a, b]) => [a + up, b]), dome = (h: number, c: number, r: number) => (_s: number, l: number) => h * Math.sqrt(Math.max(0, 1 - ((l - c) / r) ** 2));
    f.plate({ on: K.arm, mat: plate, bone: 'upperarm_l', th: 0.018, gap: 0.028, trim: E, crease: 0.35, cell: 0.018, bulge: dome(0.016, 0.2, 0.12), out: mv(sym([[0, 0.235], [0.055, 0.226], [0.1, 0.19], [0.108, 0.135], [0.065, 0.115], [0, 0.11]])) });
    f.plate({ on: K.arm, mat: plate, bone: 'upperarm_l', th: 0.022, gap: 0.04, trim: E, crease: 0.35, cell: 0.016, bulge: dome(0.034, 0.07, 0.15), grooves: [{ line: mv([[-0.1, 0.09], [-0.03, 0.06], [0.03, 0.06], [0.1, 0.09]]), w: 0.0035, d: 0.008, mat: seam }], out: mv(sym([[0, 0.155], [0.06, 0.148], [0.112, 0.115], [0.13, 0.055], [0.115, 0], [0.07, -0.03], [0, -0.038]])) });
    f.part(slab([0.055, 0.055], 0.007, [0.008, 0.008], 0.7), light, 'upperarm_l', stick(K.arm, -PI / 2, 0.128, 0.082)); f.part(slab([0.045, 0.045], 0.007, [0.008, 0.008], 0.7), light, 'upperarm_l', stick(K.arm, -PI / 2 - 1.05, 0.04, 0.084, 0.35)); f.part(slab([0.045, 0.045], 0.007, [0.008, 0.008], 0.7), light, 'upperarm_l', stick(K.arm, -PI / 2 + 1.05, 0.04, 0.084, -0.35)); }
  K.forearm({ mat: plate, hard: true, trim: E, th: 0.014, gap: 0.024, flare: 0.006, out: [[0, 0.03], [0.05, 0.03], [0.078, 0.06], [0.076, FL - 0.1], [0.052, FL - 0.045], [0, FL - 0.04]] }); f.part(slab([0.009, 0.009], 0.08, [0.007, 0.007], 0.7), light, 'lowerarm_l', stick(K.fore, -PI / 2, FL * 0.48, 0.05));
  drape(f, wool, { u: 26, v: 10, loop: true, at: (u, v) => { const a = u * TAU, b = v * TAU; return spot(K.fore, a, FL - 0.012 + Math.cos(b) * -0.026, 0.018 + Math.sin(b) * 0.016 + 0.008 * n2(a * 6 + 9, b * 2 + 9, 2)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.55 + 0.6 * n2(u * 40, v * 10, 5), weigh: () => [['lowerarm_l', 1]] }); K.hand({ mat: hide, knuckle: seam, k: 1.14 });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.6, u: 24, v: 40, ease: (l, a) => 0.012 + 0.9 * fold(TL, TL + SL * 0.6)(l, a) - 0.01 * ramp(0.1, -0.02, l), tone: (u, v) => 0.76 + 0.32 * n2(u * 14, v * 22, 7) });
  K.knee({ mat: plate, hard: true, trim: E, r: 0.062 }); K.greave({ mat: plate, hard: true, trim: E, th: 0.016, gap: 0.02, flare: 0.012 }); f.part(slab([0.032, 0.032], 0.007, [0.007, 0.007], 0.7), light, 'calf_l', stick(K.shin, 0, 0.07, 0.042)); K.boot({ mat: boot, second: boot, sole: black, k: 1.08, shaft: 0.05 });
  drape(f, wool, { u: 30, v: 10, loop: true, at: (u, v) => { const a = u * TAU, b = v * TAU; return spot(K.shin, a, SL * 0.86 + Math.cos(b) * -0.032, 0.033 + Math.sin(b) * 0.018 + 0.009 * n2(a * 6 + 9, b * 2 + 9, 2)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.52 + 0.6 * n2(u * 44, v * 10, 6), weigh: () => [['calf_l', 1]] });
  f.mirror(mk);

  /* ── 신호총: 나무 개머리, 긴 총열, 끝에 겹겹의 등대 렌즈 ── */
  const h = gripOf(f), z = (d: number, y = 0, x = 0): P3 => [h[0] + x, h[1] + y, h[2] + d], rod = (p: P2[], k = 16) => turn(p, k, 0.5).rotateX(PI / 2);
  f.part(sweep([z(0.07, 0.028), z(-0.06, 0.012), z(-0.2, -0.022), z(-0.38, -0.05)], [[0.019, 0.026], [0.017, 0.022], [0.021, 0.042], [0.022, 0.06]], { seg: 14, up: [0, 1, 0], sec: OCT, crease: 0.5 }), hide, 'hand_r'); f.part(slab([0.046, 0.046], 0.128, [0.018, 0.018]), seam, 'hand_r', z(-0.388, -0.05));
  f.part(soft(0.044, 0.062, 0.24, 0.012), gun, 'hand_r', z(0.13, 0.036)); f.part(soft(0.05, 0.016, 0.15, 0.004), plate, 'hand_r', z(0.13, 0.062)); f.part(soft(0.048, 0.008, 0.11, 0.002), light, 'hand_r', z(0.13, 0.032)); f.part(sweep([z(0.24, 0.022), z(0.4, 0.016), z(0.54, 0.02)], [[0.021, 0.02], [0.023, 0.022], [0.018, 0.016]], { seg: 10, up: [0, 1, 0], sec: OCT, crease: 0.5 }), hide, 'hand_r');
  f.part(rod([[0.0145, 0], [0.0145, 0.72]]), gun, 'hand_r', z(0.2, 0.046)); for (const d of [0.3, 0.44, 0.58, 0.72]) f.part(rod([[0.015, -0.012], [0.021, -0.008], [0.021, 0.008], [0.015, 0.012]]), brass, 'hand_r', z(d, 0.046));
  // 렌즈통: 뒤로 좁은 놋쇠 통에 테를 둘러 끼운 유리
  f.part(rod([[0.018, 0], [0.03, 0.03], [0.058, 0.075], [0.064, 0.1], [0.064, 0.15], [0.056, 0.156]], 24), brass, 'hand_r', z(0.8, 0.046)); for (const [r, d] of [[0.054, 0.15], [0.042, 0.16], [0.029, 0.168]] as P2[]) f.part(ring(r, 0.0062, 28, TAU, 6), glass, 'hand_r', z(0.8 + d, 0.046)); f.part(ball(0.05, 0.05, 0.014, 20), lens, 'hand_r', z(0.946, 0.046)); f.part(ball(0.02, 0.02, 0.016, 14), mint, 'hand_r', z(0.962, 0.046)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; f.part(soft(0.006, 0.012, 0.07, 0.002), seam, 'hand_r', M(z(0.92, 0.046 + Math.sin(a) * 0.065, Math.cos(a) * 0.065), [0, 0, a - PI / 2])); }
  // 가늠자
  f.part(soft(0.012, 0.03, 0.05, 0.003), seam, 'hand_r', z(0.09, 0.085)); f.part(rod([[0.016, -0.05], [0.019, -0.045], [0.019, 0.045], [0.016, 0.05]]), seam, 'hand_r', z(0.12, 0.105)); f.part(ball(0.014, 0.014, 0.004, 12), mint, 'hand_r', z(0.168, 0.105));
}

const G: P3 = [-0.826, 1.418, -0.058], hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 쓰러짐: 총을 짚고 무릎을 꿇었다가, 불빛이 꺼지듯 고개를 떨구고 옆으로 눕는다 */
const fall: Act = { two: 0, keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.85, 'kneel', 0.95], [2.1, 'kneel', 1.2]], point: (t) => [1 - ramp(1.05, 1.55, t), 1.42, 0], heat: (t) => 1.6 * ramp(1.5, 0.4, t) + 0.1, sway: (t) => ({ up: -0.2 * ramp(1.1, 1.6, t) }), bend: (t) => ({ pelvis: [0, 0, 1.3 * ramp(1.05, 1.6, t)], neck_01: [0.34 * ramp(0.4, 1.1, t), 0, 0], Head: [0.26 * ramp(0.6, 1.3, t), 0, 0] }) };
/** 두 손으로 겨눠 쏜다: at 초에 불빛이 나가고 어깨가 밀린다 */
const shot = (at: number, end: number): Act => ({ keys: [[0, 'idle', 0], [at * 0.6, 'cross', 0.3], [at, 'cross', 0.32], [at + 0.16, 'cross', 0.26], [end, 'idle', 0]], hit: at, two: 0.95, point: (t) => [ramp(0, at * 0.55, t), 0.02 + 0.22 * hump(at + 0.07, 0.07, t), 0], heat: (t) => 1 + 2.4 * hump(at, 0.09, t), sway: (t) => ({ fwd: -0.09 * hump(at + 0.07, 0.08, t) }), bend: (t) => { const a = ramp(0, at * 0.6, t) * ramp(end, end - 0.25, t); return { spine_03: [0.05 * a - 0.08 * hump(at + 0.07, 0.07, t), 0, 0], Head: [0.05 * a, 0, 0.08 * a] }; } });
export const ivarMoves: Moves = {
  // 눈밭을 걷듯 무겁게 디디고, 곧게 서서 총구를 아래로 내려 쥔다 (얼굴과 털깃이 가려지지 않게)
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.15, heft: 0.6, lean: 0.05, poise: 0.65, grip: { at: [G[0] + 0.0, G[1] - 0.008, G[2] + 0.34], k: 0.95, palm: [-0.92, 0.38, 0] }, point: { idle: [0.92, -0.2, 0.42], run: [0.92, 0.12, 0.7] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1] + 0.046, G[2] + 0.82], b: [G[0], G[1] + 0.046, G[2] + 0.98], color: 0x8ff5d0 }],
  gait: (ph) => ({ up: -0.01 * Math.abs(Math.sin(ph * PI * 2)), bend: { spine_02: [-0.1, 0, 0], spine_03: [-0.08, 0.05 * Math.sin(ph * PI * 2), 0] } }),
  attacks: [shot(0.24, 0.85), shot(0.22, 0.8)],
  death: fall,
  casts: {
    // 오로라 드리우기: 총끝으로 땅을 왼쪽에서 오른쪽으로 길게 그어 올린다
    mech_ivar: { two: 0.95, keys: [[0, 'cross', 0.2], [0.14, 'cross', 0.28], [0.6, 'cross', 0.34], [1.05, 'idle', 0]], point: (t) => [1, -0.58 * ramp(0, 0.12, t) + 0.72 * ramp(0.14, 0.46, t) - 0.3 * ramp(0.66, 0.95, t), 0.75 * ramp(0, 0.12, t) - 1.4 * ramp(0.12, 0.44, t) + 1.05 * ramp(0.66, 1.0, t)], trail: [[0.08, 0.52]], heat: (t) => 1 + 2 * hump(0.34, 0.2, t), sway: (t) => ({ up: -0.13 * ramp(0, 0.12, t) * ramp(0.42, 0.16, t) + 0.04 * ramp(0.36, 0.5, t) * ramp(0.95, 0.66, t), fwd: 0.05 * ramp(0.1, 0.4, t) * ramp(1, 0.66, t) }),
      bend: (t) => { const a = ramp(0, 0.12, t) * ramp(0.42, 0.16, t), b = ramp(0.14, 0.46, t) * ramp(1, 0.66, t), c = 0.34 * a; return { thigh_l: [-c - 0.14 * b, 0, 0], thigh_r: [-c, 0, 0], calf_l: [2 * c + 0.14 * b, 0, 0], calf_r: [2 * c, 0, 0], foot_l: [-c, 0, 0], foot_r: [-c, 0, 0], spine_02: [0.1 * a - 0.06 * b, 0.22 * a - 0.14 * b, 0], spine_03: [0.1 * a - 0.08 * b, 0.28 * a - 0.18 * b, 0], Head: [-0.16 * a - 0.06 * b, -0.3 * a + 0.2 * b, 0] }; } },
    // 등대 불빛: 버티고 서서 총을 겨눈 채 왼쪽에서 오른쪽으로 천천히 쓴다
    iv_lamp: { two: 0.95, keys: [[0, 'cross', 0.22], [0.25, 'cross', 0.32], [1.2, 'cross', 0.34], [1.5, 'idle', 0]], point: (t) => [1, 0.03, 0.7 - 1.4 * ramp(0.26, 1.24, t)], heat: (t) => 1 + 2.8 * ramp(0.16, 0.32, t) * ramp(1.4, 1.2, t), sway: (t) => ({ up: -0.05 * ramp(0.05, 0.25, t) * ramp(1.45, 1.2, t) }), bend: (t) => { const a = ramp(0.05, 0.25, t) * ramp(1.45, 1.2, t); return { spine_03: [0.05 * a, 0.3 * a * (1 - 2 * ramp(0.26, 1.24, t)), 0], Head: [0.04 * a, 0, 0] }; } },
    // 고드름: 총구를 하늘로 들어 신호탄을 쏘아 올린다
    iv_icicle: { two: 0.85, keys: [[0, 'idle', 0], [0.2, 'cross', 0.3], [0.7, 'cross', 0.34], [1.05, 'idle', 0]], point: (t) => [1, 0.3 + 0.95 * ramp(0.02, 0.2, t) + 0.1 * hump(0.32, 0.06, t) - 1.45 * ramp(0.62, 0.9, t), 0.7 * ramp(0.58, 0.72, t) - 0.28 * ramp(0.85, 1.05, t)], heat: (t) => 1 + 2.6 * hump(0.28, 0.1, t), sway: (t) => ({ up: -0.07 * hump(0.32, 0.08, t) }), bend: (t) => { const a = ramp(0.02, 0.2, t) * ramp(1, 0.7, t); return { spine_03: [-0.14 * a, 0, 0], Head: [-0.24 * a, 0, 0] }; } },
    // 하늘이 내려앉는 밤: 총을 하늘 높이 들어 둥글게 돌리고, 끌어내리듯 땅에 내려 짚는다
    ult: { whole: true, two: 0.5, keys: [[0, 'idle', 0], [0.3, 'idle', 0.3], [0.75, 'idle', 0.55], [0.9, 'chop', 0], [1.05, 'chop', 0.15], [1.5, 'chop', 0.3], [2.1, 'idle', 0]], point: (t) => [1, t < 0.85 ? 1.25 : 1.25 - 2.1 * ramp(0.85, 1.08, t) * ramp(2, 1.5, t), 0.35 * Math.sin(t * 9) * ramp(0.9, 0.6, t)], trail: [[0.2, 1.1]], heat: (t) => 1.5 + 2.8 * ramp(0.2, 0.6, t) * ramp(2.1, 1.5, t), sway: (t) => ({ up: 0.08 * ramp(0.2, 0.5, t) * ramp(1, 0.85, t) - 0.14 * hump(1.15, 0.2, t), pitch: 0.12 * hump(1.15, 0.22, t) }),
      bend: (t) => { const a = ramp(0.12, 0.4, t) * ramp(1, 0.8, t), d = hump(1.2, 0.25, t); return { upperarm_r: [-1.7 * a, 0, 0.4 * a], lowerarm_r: [-0.7 * a, 0, 0], Head: [-0.32 * a + 0.1 * d, 0, 0], spine_03: [-0.16 * a, 0, 0], thigh_l: [-0.3 * d, 0, 0], thigh_r: [-0.3 * d, 0, 0], calf_l: [0.5 * d, 0, 0], calf_r: [0.5 * d, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x232c36, kind: 'cloth', rough: 0.95, freq: 190, bump: 1.6 }],
  cloth: [
    { bone: 'pelvis', look: 0, len: 0.5, rows: 7, flare: 1.25, stiff: 0.3, wind: 0.55, pleat: [3, 0.01], drop: [0, -1, -0.08], top: [[-0.215, 0.92, 0.0], [-0.18, 0.92, -0.12], [-0.08, 0.92, -0.185], [0.08, 0.92, -0.185], [0.18, 0.92, -0.12], [0.215, 0.92, 0.0]] },
  ],
};
/** 귀환 자세 (home.ts): 총을 세워 짚고, 돌아가는 등대 불빛을 눈으로 좇다가 고개를 숙인다 */
export const ivarHome: Act = { whole: true, two: 0, keys: [[0, 'idle', 0], [7, 'idle', 2.2]], point: () => [1, 1.45, 0], heat: (t) => 1 + 1.8 * ramp(1, 3, t), bend: (t) => { const a = ramp(0.3, 1.2, t), e = ramp(3.4, 4, t); return { Head: [-0.12 * a * (1 - e) + 0.24 * e, 0.28 * Math.sin(t * 1.7) * a * (1 - e), 0], upperarm_l: [0.35 * a, 0, -0.35 * a], lowerarm_l: [-1.1 * a, 0, 0] }; } };
