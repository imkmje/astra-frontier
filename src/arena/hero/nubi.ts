/**
 * 누비: 홀씨 배달부. 챙이 짧은 올리브빛 모자에 씨앗 꼬투리 표, 그 밑으로 비어져 나온 짧은 검은 곱슬머리, 주근깨가 앉은 갈색 얼굴에 옅은 웃음.
 * 해진 올리브빛 겉옷, 죔쇠 둘 달린 가죽 어깨끈과 편지가 삐져나온 가방, 초록 금이 빛나는 검은 꼬투리 어깨판. 오른손에 편지 몇 통을 쥐었다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { ramp, type Forge } from './forge';
import { slab } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { carve, comb, crease, headOf, lockGeo, mix, rnd, scalp, skullOf, smile, softNose, strap, womanly, type P3 } from './lady';
import { trunk } from './limbs';
import { band } from './mantle';
import type { Shape } from './physique';
import type { Mats } from './velo';

const TAU = PI * 2;
/** 먼 길을 걸어 다져진 몸: 다리가 튼튼하고 어깨는 둥글다 */
export const nubiShape: Shape = { clavicle: [1.02, 1.0], neck_01: [0.98, 1.0], pelvis: [1, 1.04], spine_01: [0.99, 1.02], spine_02: [0.99, 1.03], spine_03: [1.0, 1.02, 1.0], upperarm: [1.0, 1.04], lowerarm: [1.0, 1.04], hand: [1.03, 1.02], thigh: [1.0, 1.05], calf: [1.0, 1.06], foot: [1.02, 1.06], Head: [1, 1.0] };
/** 마흔 줄의 둥근 얼굴: 도톰한 볼과 넓은 콧방울, 웃는 입꼬리 */
const face = () => carve((p, g, fr, lip, low) => { womanly(1)(p, g, fr, lip, low); softNose(0.3)(p, g, fr, lip, low); smile(2.2)(p, g, fr, lip, low); p.z += fr * (0.0022 * g(0.04, -0.028, 0.016, 0.012) + 0.0016 * g(0, -0.028, 0.011, 0.008) + 0.0012 * lip); p.x += Math.sign(p.x) * 0.002 * g(0.012, -0.03, 0.01, 0.008) * fr; });

export function nubi(f: Forge, m: Mats): void {
  const olive = m({ color: 0x626848, kind: 'cloth', rough: 0.95, freq: 210, bump: 1.7 }), seam = m({ color: 0x4a4f36, kind: 'cloth', rough: 0.95, freq: 230, bump: 1.4 }), cap = m({ color: 0x7c7550, kind: 'cloth', rough: 0.96, freq: 260, bump: 1.6 }), shirt = m({ color: 0x23282a, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.2 }), trou = m({ color: 0x4a4433, kind: 'cloth', rough: 0.95, freq: 220, bump: 1.6 }), hide = m({ color: 0x5a3823, kind: 'hide', rough: 0.6, freq: 160, bump: 1 }), boot = m({ color: 0x3a281b, kind: 'hide', rough: 0.62, freq: 140, bump: 1 }), sole = m({ color: 0x17130f, kind: 'hide', rough: 0.9, freq: 60, bump: 1 });
  const brass = m({ color: 0xb48c46, kind: 'steel', metal: 1, rough: 0.34, freq: 40, bump: 0.6 }), pod = m({ color: 0x1a211b, kind: 'steel', metal: 0.25, rough: 0.34, freq: 40, bump: 1.2, coat: 0.6 }), rib = m({ color: 0x2b342a, kind: 'steel', metal: 0.2, rough: 0.5, freq: 50, bump: 1 }), glow = m({ color: 0x8dff6a, kind: 'glow', glow: 2, pulse: 0.35 }), seedM = m({ color: 0xffb27a, kind: 'glow', glow: 1.5, pulse: 0.3 }), paper = m({ color: 0xe9dfc2, kind: 'cloth', rough: 0.9, freq: 200, bump: 0.5 }), wax = m({ color: 0x3f8a3a, kind: 'steel', metal: 0, rough: 0.35, freq: 30, bump: 0.4, coat: 0.6 });
  const skin = m({ color: 0xd6a07a, kind: 'stone', rough: 0.52, freq: 170, bump: 0.35 }), hair = m({ color: 0x1b1613, kind: 'steel', metal: 0, rough: 0.68, freq: 160, bump: 0.8 }), hair2 = m({ color: 0x2c2420, kind: 'steel', metal: 0, rough: 0.7, freq: 160, bump: 0.8 }), brow = m({ color: 0x1e1713, kind: 'steel', metal: 0, rough: 0.8, freq: 120, bump: 0.5 }), eyeW = m({ color: 0xdcd6cc, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.8 }), iris = m({ color: 0x4a2d18, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0807, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), n = g.at('neck_01'), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;
  f.suit(olive, olive, 0.005, (b) => /spine|clav|upperarm|lowerarm/.test(b)); f.suit(trou, trou, 0.004, (b) => /pelvis|thigh|calf/.test(b)); f.suit(skin, skin, 0.0008, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0005, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.012));

  /* ── 얼굴: 볼과 콧등의 주근깨 ── */
  const EK = 1.13, E: P3 = [0, H.y + 0.11, H.z + 0.084], S = skullOf(E, EK);
  const q = headOf(f, face(), { skin, hair, lock: hair, brow, white: eyeW, iris, pupil }, E, EK, { thin: 0.7, rise: 0.0022, arch: 0.0026, calm: 0.0026 });
  crease(q, E, EK, [{ p: [[0.017, -0.034], [0.026, -0.044], [0.031, -0.056]], w: 0.0022, d: 0.0011, both: true }, { p: [[0.05, 0.001], [0.06, 0.005]], w: 0.0013, d: 0.0007, both: true }, { p: [[0.05, -0.004], [0.06, -0.008]], w: 0.0013, d: 0.0006, both: true }], 0.2);
  { const A = q.attributes.position, C = q.attributes.color, spots = Array.from({ length: 46 }, (_, i): [number, number, number] => { const s = i % 2 ? 1 : -1, u = rnd(i + 3), v = rnd(i + 70); return i < 8 ? [(u - 0.5) * 0.02, -0.004 - 0.022 * v, 0.0012] : [s * (0.014 + 0.036 * u), -0.013 - 0.024 * v + 0.006 * u, 0.0011 + 0.0007 * rnd(i + 9)]; });
    if (C) for (let i = 0; i < A.count; i++) { const x = (A.getX(i) - E[0]) / EK, y = (A.getY(i) - E[1]) / EK, z = (A.getZ(i) - E[2]) / EK; if (z < -0.03) continue; let k = 0; for (const [a, b, r] of spots) k = Math.max(k, Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (r * r * 2))); const red = 0.12 * Math.exp(-(((Math.abs(x) - 0.04) / 0.018) ** 2) - ((y + 0.03) / 0.015) ** 2); C.setXYZ(i, C.getX(i) * (1 - 0.3 * k + 0.4 * red), C.getY(i) * (1 - 0.42 * k - 0.2 * red), C.getZ(i) * (1 - 0.45 * k - 0.25 * red)); } }

  /* ── 짧은 곱슬머리: 모자 밑으로 비어져 나온 작은 고리들 ── */
  f.part(scalp(S, 0.004), hair, 'Head');
  for (let i = 0; i < 330; i++) { const a = mix(0.72, TAU - 0.72, rnd(i + 0.3)), back = ramp(0.7, 2, Math.min(a, TAU - a)), e = mix(0.42, mix(0.02, -0.62, back), rnd(i + 200)), p = S(a > PI ? a - TAU : a, e, 0.013 + 0.012 * rnd(i + 50) + 0.008 * back), r = 0.0105 + 0.006 * rnd(i + 9); f.part(ring(r * 0.62, r * 0.42, 9, TAU, 5), i % 4 ? hair : hair2, 'Head', M(p, [rnd(i + 1) * 3, rnd(i + 2) * 3, rnd(i + 4) * 3])); }
  // 이마와 관자놀이로 내려온 몇 가닥
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const v = i / 8, a = s * mix(0.42, 1.15, v), pts = comb(S, a, 0.5, s * mix(0.62, 1.32, v), mix(0.22, -0.32, v), 0.016, 0.4, 8, 0.006).map(([x, y, z], j): P3 => [x + 0.0045 * Math.sin(j * 1.9 + i), y, z + 0.0045 * Math.cos(j * 1.9 + i)]); f.part(lockGeo(pts, 0.0062, { seg: 16, tip: 0.4 }), i % 3 ? hair : hair2, 'Head'); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, u = rnd(i + 5), p = S(s * mix(0.3, 0.95, u), 0.42 - 0.12 * u + 0.05 * rnd(i), 0.012 + 0.006 * rnd(i + 8)), r = 0.0085 + 0.004 * rnd(i + 3); f.part(ring(r * 0.62, r * 0.42, 9, TAU, 5), hair, 'Head', M(p, [rnd(i + 1) * 3, rnd(i + 2) * 3, 0])); }

  /* ── 모자: 납작한 꼭대기, 두른 띠, 짧은 챙, 씨앗 꼬투리 표 ── */
  { const c: P3 = [0, H.y + 0.176, H.z + 0.006], X = M(c, [-0.13, 0, 0]), N = 44, rows: Array<[number, number, number]> = [[0.108, 0, 0], [0.11, 0.028, 0], [0.12, 0.042, 0.003], [0.119, 0.06, 0], [0.104, 0.076, -0.006], [0.06, 0.082, -0.008], [0.001, 0.083, -0.008]];
    drape(f, cap, { u: N, v: 24, loop: true, lining: 0.005, at: (u, v) => { const a = u * TAU, t = v * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(t)), k = t - i, r = mix(rows[i][0], rows[i + 1][0], k) + 0.0022 * Math.sin(a * 5 + v * 9) * ramp(0.35, 0.6, v), y = mix(rows[i][1], rows[i + 1][1], k) - 0.008 * Math.cos(a) * ramp(0.4, 0.8, v), p = new THREE.Vector3(Math.sin(a) * r * 0.95, y, Math.cos(a) * r * 1.1 + rows[i][2]).applyMatrix4(X); return [p.x, p.y, p.z]; }, weigh: () => [['Head', 1]], keep: () => 1, tone: (u, v) => 0.75 + 0.3 * n2(u * 22, v * 12, 3) }, seam);
    f.part(ring(1, 0.055, 56, TAU, 6).rotateX(PI / 2).scale(0.107, 0.13, 0.123), seam, 'Head', X.clone().multiply(M([0, 0.012, 0])));
    // 챙: 앞으로만 짧게 뻗어 눈을 가리지 않는다
    drape(f, cap, { u: 26, v: 6, lining: 0.006, at: (u, v) => { const a = mix(-1.12, 1.12, u), o = 0.052 * v * Math.cos(a * 0.95) ** 0.7, p = new THREE.Vector3(Math.sin(a) * (0.104 + o * 0.75), 0.006 - 0.006 * v - 0.016 * v * Math.sin(a) ** 2, Math.cos(a) * 0.119 + o).applyMatrix4(X); return [p.x, p.y, p.z]; }, weigh: () => [['Head', 1]], keep: () => 1, tone: (_u, v) => 0.95 - 0.3 * Math.exp(-(((v - 0.86) / 0.05) ** 2)) }, seam);
    const Y = X.clone().multiply(M([0, 0.044, 0.137], [-0.05, 0, 0])); f.part(ring(0.021, 0.0032, 24).scale(0.8, 1.15, 1), brass, 'Head', Y); f.part(ball(0.0072, 0.0185, 0.004, 12), brass, 'Head', Y); for (const s of [1, -1]) f.part(sweep([[0, -0.019, 0], [s * 0.0092, 0, 0.002], [0, 0.019, 0]], [[0.0015, 0.0015]], { seg: 10 }), brass, 'Head', Y); }

  /* ── 겉옷: 지퍼를 반쯤 연 깃, 가슴 주머니 둘, 해진 솔기 ── */
  const T = trunk(f, [[0, 1.5, 0.084, 0.076, 0.084, -0.024], [0.1, 1.478, 0.134, 0.1, 0.118, -0.028], [0.22, 1.43, 0.178, 0.14, 0.152, -0.028], [0.4, 1.335, 0.186, 0.168, 0.164, -0.016], [0.6, 1.215, 0.172, 0.152, 0.152, -0.008], [0.8, 1.075, 0.172, 0.146, 0.15, -0.002], [1, 0.87, 0.212, 0.182, 0.194, -0.006]], (a, v) => 0.004 * Math.sin(a * 5 + v * 23) * ramp(0.42, 0.75, v) + 0.0025 * Math.sin(v * 58 + 2 * Math.sin(a * 2)) * ramp(0.5, 0.75, v));
  drape(f, olive, { u: 64, v: 32, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.72 + 0.36 * n2(u * 20, v * 16, 4) }, seam);
  // 벌어진 깃 사이의 속옷과 목
  drape(f, shirt, { u: 18, v: 10, lining: 0.004, at: (u, v) => { const a = mix(-0.34, 0.34, u) * (1 - 0.85 * v); return T.at(a, 0.01 + 0.4 * v, 0.004); }, weigh: () => [['spine_03', 1]], keep: () => 1, tone: () => 0.85 });
  for (const s of [1, -1]) { const w: Array<[string, number]> = [['spine_03', 0.65], ['neck_01', 0.35]], col = (u: number, v: number): P3 => { const a = s * mix(0.36, PI, u), C = Math.cos(a), h = 0.05 + 0.02 * ramp(0.3, -0.6, C); return [Math.sin(a) * (0.082 + 0.024 * v), n.y + 0.004 + h * v - 0.03 * Math.max(0, C) - 0.006 * Math.max(0, C) * v, n.z + 0.004 + C * (0.084 + 0.02 * v)]; };
    drape(f, olive, { u: 22, v: 6, lining: 0.008, at: col, weigh: () => w, keep: () => 1, tone: (u, v) => 0.8 + 0.25 * n2(u * 12, v * 5, 6) }, seam);
    // 앞섶 단: 깃에서 배까지 이어진다
    f.part(sweep(Array.from({ length: 13 }, (_, i): P3 => { const v = 0.02 + 0.9 * i / 12; return T.at(s * mix(0.35, 0.035, ramp(0, 0.45, v)), v, 0.007); }), [[0.013, 0.005]], { seg: 28, up: [0, 0, 1] }), seam, 'spine_02'); }
  for (const s of [1, -1]) { const v = 0.46, p = T.at(s * 0.62, v, 0.01), o = T.out(s * 0.62, v), X = M(p, [-Math.asin(o[1]), Math.atan2(o[0], o[2]), 0]); f.part(soft(0.084, 0.082, 0.016, 0.006), olive, 'spine_03', X); f.part(soft(0.088, 0.028, 0.02, 0.005), seam, 'spine_03', X.clone().multiply(M([0, 0.034, 0.002]))); f.part(ball(0.006, 0.006, 0.004, 8), brass, 'spine_03', X.clone().multiply(M([0, 0.026, 0.013]))); }
  band(f, T, hide, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.8]), -0.046, 0.011, 60); { const p = T.at(0, 0.8, 0.017); f.part(slab([0.05, 0.05], 0.044, [0.01, 0.01]), brass, 'spine_01', p); }

  /* ── 어깨끈과 우편 가방: 왼어깨에서 오른허리로 ── */
  const st: Array<[number, number]> = [[-1.35, 0.9], [-0.95, 0.76], [-0.5, 0.58], [-0.06, 0.42], [0.34, 0.27], [0.66, 0.13]], on = (a: number, v: number, up = 0.018) => ({ p: T.at(a, v, up), n: T.out(a, v) });
  f.part(strap(st.map(([a, v]) => on(a, v)), 0.05, 0.008, 40), hide, 'spine_02'); f.part(strap([[0.66, 0.13], [1.1, 0.075], [2.0, 0.07], [2.6, 0.2], [3.2, 0.42], [3.9, 0.66], [4.6, 0.86], [TAU - 1.35, 0.9]].map(([a, v]) => on(a, v, 0.02)), 0.05, 0.008, 44), hide, 'spine_02');
  for (const [a, v] of [[-0.3, 0.505], [0.12, 0.35]] as const) { const o = T.out(a, v), X = M(T.at(a, v, 0.027), [-Math.asin(o[1]), Math.atan2(o[0], o[2]), 0.86]); for (const s of [1, -1]) { f.part(soft(0.009, 0.064, 0.009, 0.003), brass, 'spine_02', X.clone().multiply(M([s * 0.026, 0, 0]))); f.part(soft(0.06, 0.009, 0.009, 0.003), brass, 'spine_02', X.clone().multiply(M([0, s * 0.029, 0]))); } f.part(soft(0.006, 0.056, 0.006, 0.002), brass, 'spine_02', X.clone().multiply(M([0.004, 0, 0.004], [0, 0, 0.12]))); }
  { const X = M([-0.252, 0.83, -0.005], [0, -PI / 2, 0.02]), y = (p: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(p, r)); f.part(soft(0.25, 0.2, 0.095, 0.022, 3), hide, 'pelvis', X); f.part(soft(0.258, 0.115, 0.105, 0.02, 3), boot, 'pelvis', y([0, 0.05, 0.004])); for (const s of [1, -1]) { f.part(soft(0.024, 0.13, 0.008, 0.003), hide, 'pelvis', y([s * 0.07, 0.01, 0.06])); f.part(soft(0.032, 0.026, 0.01, 0.003), brass, 'pelvis', y([s * 0.07, -0.03, 0.063])); }
    for (let i = 0; i < 5; i++) f.part(soft(0.13, 0.09, 0.005, 0.0015), paper, 'pelvis', y([-0.06 + 0.032 * i, 0.108 + 0.012 * rnd(i), -0.026 + 0.012 * i], [0.05, 0, 0.3 * (rnd(i + 4) - 0.5)])); // 삐져나온 편지
    f.part(ring(0.022, 0.0032, 20).scale(0.75, 1.1, 1), brass, 'pelvis', y([0, 0.04, 0.062])); f.part(ball(0.008, 0.02, 0.005, 10), glow, 'pelvis', y([0, 0.04, 0.062])); }

  /* ── 팔다리 ── */
  const mk = f.mark();
  cover(f, olive, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: -0.03, l1: AL + FL - 0.035, u: 28, v: 46, top: 'clavicle_l', ease: (l, a) => 0.014 + 0.004 * Math.sin(l * 46) + 0.7 * fold(AL, AL + FL)(l, a), tone: (u, v) => 0.72 + 0.36 * n2(u * 14, v * 20, 5) });
  // 꼬투리 어깨판: 마디 넉 장. 마디 사이로 초록 금이 비친다
  { const a0 = g.at('upperarm_l'), seg = (i: number, lift = 0) => (u: number, v: number): P3 => { const t = mix(-1.3, 1.3, u), w = Math.sin(Math.min(1, Math.max(0, 0.12 + 0.8 * u)) * PI) ** 0.4, d = -0.012 + i * 0.043 + v * 0.06, r = (0.108 - 0.007 * i + 0.014 * Math.sin(v * PI) + lift) * mix(0.9, 1, w); return [a0.x - 0.02 + d * 0.86, a0.y + 0.006 + Math.cos(t) * r - d * 0.46, a0.z + Math.sin(t) * r * 1.02]; }, hang = (i: number): Array<[string, number]> => [['clavicle_l', 0.55 - i * 0.12], ['upperarm_l', 0.45 + i * 0.12]];
    for (let i = 3; i >= 0; i--) { drape(f, i % 2 ? rib : pod, { u: 26, v: 6, lining: 0.012, at: seg(i), weigh: () => hang(i), keep: () => 1, tone: (u, v) => 0.7 + 0.35 * n2(u * 12, v * 5, i + 3) }, pod); }
    const vein = (p: Array<[number, number, number]>, r: number) => f.part(sweep(p.map(([i, u, v]) => seg(i, 0.0035)(u, v)), [[r * 0.4, r * 0.4], [r, r * 0.8], [r * 0.3, r * 0.3]], { seg: 14 }), glow, 'upperarm_l'); vein([[0, 0.72, 0.1], [0, 0.6, 0.45], [0, 0.66, 0.8], [1, 0.55, 0.6]], 0.0034); vein([[1, 0.6, 0.4], [1, 0.5, 0.8], [2, 0.6, 0.6], [2, 0.52, 0.95]], 0.0032); vein([[2, 0.56, 0.5], [3, 0.7, 0.55], [3, 0.62, 0.95]], 0.0028); vein([[0, 0.6, 0.45], [0, 0.46, 0.62], [0, 0.36, 0.5]], 0.0024); vein([[2, 0.6, 0.6], [2, 0.72, 0.8]], 0.0022); }
  drape(f, seam, { u: 26, v: 5, loop: true, lining: 0.004, at: (u, v) => { const a = u * TAU, l = FL - 0.06 + 0.04 * v, c = K.fore, r = c.rad(a, l) + 0.017 + 0.003 * Math.sin(v * PI); return c.a.clone().addScaledVector(c.y, l).addScaledVector(c.x, Math.sin(a) * r).addScaledVector(c.z, Math.cos(a) * r).toArray() as P3; }, keep: () => 1, tone: () => 0.95, weigh: () => [['lowerarm_l', 1]] });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.55, u: 24, v: 40, ease: (l, a) => 0.012 + 0.9 * fold(TL, TL + SL * 0.55)(l, a) - 0.01 * ramp(0.1, -0.02, l), tone: (u, v) => 0.74 + 0.34 * n2(u * 14, v * 22, 7) });
  // 종아리까지 오는 길든 장화와 각반 끈
  K.greave({ mat: boot, th: 0.013, gap: 0.014, flare: 0.012 }); K.boot({ mat: boot, second: hide, sole, k: 1.05, shaft: 0.06 }); for (const l of [0.13, 0.22, 0.31]) f.part(ring(0.058 - 0.03 * l, 0.0085, 26, TAU, 6).rotateX(PI / 2), hide, 'calf_l', [g.at('calf_l').x, g.at('calf_l').y - l, g.at('calf_l').z - 0.002]);
  f.mirror(mk);

  /* ── 오른손의 편지 세 통 ── */
  const h = gripOf(f); for (let i = 0; i < 3; i++) { const X = M([h[0] - 0.004 + i * 0.006, h[1] - 0.012, h[2] + 0.075], [0, 0, 0]).multiply(M([0, 0, 0], [0.34 * (i - 1), 0, 0])); f.part(soft(0.004, 0.092, 0.135, 0.0012), paper, 'hand_r', X); f.part(ball(0.0026, 0.011, 0.011, 10), i === 1 ? seedM : wax, 'hand_r', X.clone().multiply(M([-0.003, 0, 0.01]))); }
  f.part(turn([[0, 0], [0.002, 0.004], [0.001, 0.06]], 6).rotateX(PI / 2), glow, 'hand_r', [h[0], h[1] + 0.045, h[2] + 0.09]); f.part(ball(0.009, undefined, undefined, 10), glow, 'hand_r', [h[0], h[1] + 0.045, h[2] + 0.158]);
  // 옷깃과 가방에 붙어 다니는 홀씨 몇 알
  for (const [a, v] of [[-0.9, 0.3], [0.95, 0.42], [2.6, 0.35], [-2.2, 0.5], [0.4, 0.7]] as const) { const p = T.at(a, v, 0.012); f.part(ball(0.0055, undefined, undefined, 8), a > 0 ? glow : seedM, v < 0.45 ? 'spine_03' : 'spine_01', p); }
}
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 쓰러짐: 눈밭에 쓰러지듯 무릎을 꿇고 가방을 끌어안은 채 옆으로 눕는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.85, 'kneel', 0.95], [2.1, 'kneel', 1.2]], heat: (t) => 1.4 * ramp(1.7, 0.4, t) + 0.2, sway: (t) => ({ up: -0.2 * ramp(1.05, 1.6, t) }), bend: (t) => { const a = ramp(0.5, 1.1, t); return { pelvis: [0, 0, 1.3 * ramp(1.05, 1.6, t)], neck_01: [0.24 * a, 0, 0], Head: [0.22 * a, 0, 0], upperarm_l: [-0.45 * a, -0.3 * a, 0], lowerarm_l: [-1 * a, 0, 0] }; } };
type Arm = [number, number, number];
const mixArm = (...l: Array<[number, Arm]>): Arm => l.reduce<Arm>((n, [k, a]) => [n[0] + a[0] * k, n[1] + a[1] * k, n[2] + a[2] * k], [0, 0, 0]);
/** 무릎 굽히기 */
const dip = (a: number) => ({ thigh_l: [-a, 0, 0] as Arm, thigh_r: [-a, 0, 0] as Arm, calf_l: [2 * a, 0, 0] as Arm, calf_r: [2 * a, 0, 0] as Arm, foot_l: [-a, 0, 0] as Arm, foot_r: [-a, 0, 0] as Arm });
const pulse = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 편지를 부치듯 홀씨를 날린다. 왼 어깨 앞에 꽂았다가 손등으로 채어 날리거나(1), 가방 곁에서 손을 뒤로 뺐다가 밑에서 떠올려 띄운다(-1). 어느 쪽이든 한 발 나서며 던진 손끝으로 배웅한다 */
const toss = (at: number, end: number, k: number): Act => ({ keys: [[0, 'idle', 0], [end, 'idle', end]], hit: at, heat: (t) => 1 + 1.6 * hump(at, 0.12, t), sway: (t) => { const a = pulse(0, at - 0.1, at - 0.07, at, t), b = pulse(at - 0.08, at + 0.01, at + 0.16, end, t); return { fwd: -0.04 * a + 0.11 * b, up: -0.02 * a + 0.02 * b }; },
  bend: (t) => { const a = pulse(0, at - 0.1, at - 0.07, at, t), b = pulse(at - 0.08, at + 0.01, at + 0.16, end, t), f = pulse(at - 0.05, at + 0.01, at + 0.03, at + 0.16, t); return { aim_r: k > 0 ? mixArm([a, [0.48, -1.05, 1.0]], [b, [1.02, 0.02, 0.05]]) : mixArm([a, [-0.5, 0.1, 0.25]], [b, [1.12, 0.05, 0.1]]), aim_l: mixArm([b, [-0.25, 0.3, 0.5]]), hand_r: [0.5 * a * (k > 0 ? 0 : 1) - 0.6 * f, k > 0 ? 0.6 * a - 0.5 * f : 0, 0], spine_02: [0, 0.14 * (k * a + b), 0], spine_03: [0.05 * a - 0.02 * b, 0.2 * (k * a + b), 0], Head: [-0.04 * b, -0.3 * (k * a + b), 0.05 * b], thigh_l: [-0.34 * b, 0, 0], calf_l: [0.34 * b, 0, 0], thigh_r: [0.16 * b, 0, 0], calf_r: [0.14 * b, 0, 0], foot_r: [-0.2 * b, 0, 0] }; } });
export const nubiMoves: Moves = {
  // 하루 종일 걷는 사람의 가벼운 걸음. 가방이 엉덩이에서 까딱인다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.2, heft: 0.3, lean: 0.03, poise: 0.7,
  gait: (ph) => ({ up: 0.03 + 0.014 * Math.abs(Math.sin(ph * PI * 2)), bend: { spine_01: [-0.08, 0, 0], spine_02: [-0.1, 0, 0], spine_03: [-0.1, 0.06 * Math.sin(ph * PI * 2), 0], Head: [0.03, 0, 0.03 * Math.sin(ph * PI * 2)] } }),
  attacks: [toss(0.24, 0.8, 1), toss(0.22, 0.78, -1)],
  death: fall,
  casts: {
    // 홀씨 배달: 손을 입가에 대고 떼를 부른 뒤, 갈 곳을 손끝으로 가리킨다
    mech_nubi: { keys: [[0, 'idle', 0], [0.95, 'idle', 0.9]], heat: (t) => 1 + 1.8 * hump(0.22, 0.14, t), sway: (t) => ({ up: 0.04 * pulse(0, 0.09, 0.13, 0.22, t), fwd: 0.1 * pulse(0.14, 0.25, 0.5, 0.92, t) }), bend: (t) => { const a = pulse(0, 0.09, 0.13, 0.23, t), o = pulse(0.13, 0.25, 0.52, 0.93, t); return { aim_r: mixArm([a, [0.72, -0.35, 1.75]], [o, [1.08, 0, 0.03]]), aim_l: mixArm([a, [0.72, -0.35, 1.75]], [o, [0.2, 0.7, 1.5]]), spine_02: [-0.08 * a, 0.14 * o, 0], spine_03: [-0.12 * a + 0.05 * o, 0.22 * o, 0], Head: [-0.18 * a - 0.02 * o, -0.32 * o, 0], foot_l: [0.3 * a, 0, 0], foot_r: [0.3 * a - 0.2 * o, 0, 0], thigh_l: [-0.36 * o, 0, 0], calf_l: [0.36 * o, 0, 0], thigh_r: [0.18 * o, 0, 0], calf_r: [0.12 * o, 0, 0] }; } },
    // 씨앗 소포: 가방에서 꺼내 어깨 너머로 높이 던진다
    nb_pod: { keys: [[0, 'idle', 0], [1.0, 'idle', 0.9]], heat: (t) => 1 + 1.5 * hump(0.34, 0.14, t), sway: (t) => ({ up: -0.1 * pulse(0, 0.12, 0.15, 0.27, t) + 0.1 * hump(0.34, 0.07, t), fwd: -0.05 * pulse(0.1, 0.22, 0.26, 0.34, t) + 0.1 * pulse(0.27, 0.38, 0.55, 0.97, t) }), bend: (t) => { const g = pulse(0, 0.11, 0.14, 0.25, t), u = pulse(0.14, 0.24, 0.27, 0.35, t), o = pulse(0.27, 0.36, 0.52, 0.96, t), arm = mixArm([g, [0.3, -0.25, 1.0]], [u, [1.75, -0.05, 0.9]], [o, [1.3, -0.02, 0.05]]); return { ...dip(0.5 * g + 0.1 * o), aim_r: arm, aim_l: arm, hand_r: [-0.3 * o, 0, 0], hand_l: [-0.3 * o, 0, 0], spine_01: [0.1 * g - 0.08 * u, 0, 0], spine_02: [0.14 * g - 0.16 * u + 0.05 * o, 0, 0], spine_03: [0.14 * g - 0.18 * u + 0.04 * o, 0, 0], Head: [0.1 * g - 0.05 * u - 0.24 * o, 0, 0] }; } },
    // 재채기 가루: 손바닥에 가루를 담아 후 불어 날린다
    nb_sneeze: { keys: [[0, 'idle', 0], [1.0, 'idle', 0.9]], heat: (t) => 1 + 1.4 * hump(0.32, 0.16, t), sway: (t) => ({ up: 0.035 * pulse(0, 0.2, 0.24, 0.32, t) - 0.07 * pulse(0.27, 0.35, 0.44, 0.8, t), fwd: -0.07 * pulse(0, 0.2, 0.24, 0.32, t) + 0.13 * pulse(0.27, 0.35, 0.46, 0.92, t) }), bend: (t) => { const a = pulse(0, 0.12, 0.25, 0.33, t), h = pulse(0.06, 0.22, 0.25, 0.32, t), o = pulse(0.27, 0.35, 0.44, 0.93, t); return { ...dip(0.24 * o), aim_r: mixArm([a, [0.62, -0.4, 1.35]], [o, [0.9, 0.3, 0.1]]), aim_l: mixArm([a, [0.62, -0.4, 1.35]], [o, [0.9, 0.3, 0.1]]), hand_r: [0.5 * a - 0.3 * o, 0, 0], hand_l: [0.5 * a - 0.3 * o, 0, 0], spine_01: [-0.08 * h + 0.1 * o, 0, 0], spine_02: [-0.14 * h + 0.14 * o, 0, 0], spine_03: [-0.18 * h + 0.16 * o, 0, 0], Head: [-0.3 * h + 0.12 * o, 0, 0.06 * h] }; } },
    // 하늘 가득한 답장: 모아 온 답장을 두 손 가득 하늘로 날리고, 고개를 들어 바라본다
    ult: { whole: true, keys: [[0, 'idle', 0], [2.0, 'idle', 1.9]], heat: (t) => 1.4 + 2.4 * ramp(0.2, 0.55, t) * ramp(2, 1.4, t), sway: (t) => ({ up: -0.2 * pulse(0, 0.24, 0.3, 0.44, t) + 0.2 * hump(0.5, 0.09, t) - 0.05 * hump(0.7, 0.07, t) }), bend: (t) => { const g = pulse(0, 0.22, 0.3, 0.46, t), o = pulse(0.34, 0.5, 1.45, 1.96, t), v = Math.sin((t - 0.7) * 11) * pulse(0.7, 0.85, 1.3, 1.5, t), e = 0.12 * hump(0.7, 0.08, t); return { ...dip(0.66 * g + e), aim_r: mixArm([g, [0.42, -0.35, 0.6]], [o, [1.8, 1.25, 0.1]], [v, [0.14, 0, 0.16]]), aim_l: mixArm([g, [0.42, -0.35, 0.6]], [o, [1.7, 1.1, 0.1]]), hand_r: [0, 0, 0.35 * v], spine_01: [0.14 * g - 0.08 * o, 0, 0], spine_02: [0.18 * g - 0.12 * o, 0, 0.04 * v], spine_03: [0.18 * g - 0.14 * o, 0, 0], Head: [0.1 * g - 0.26 * o, 0, 0.05 * v] }; } },
  },
  clothLooks: [{ color: 0x626848, kind: 'cloth', rough: 0.95, freq: 190, bump: 1.7 }],
  cloth: [
    // 허리 아래로 내려온 겉옷 자락
    { bone: 'pelvis', look: 0, len: 0.34, rows: 6, flare: 1.22, stiff: 0.34, wind: 0.5, pleat: [3, 0.01], drop: [0, -1, -0.06], top: [[-0.2, 0.92, 0.03], [-0.175, 0.92, -0.1], [-0.08, 0.92, -0.18], [0.08, 0.92, -0.18], [0.175, 0.92, -0.1], [0.2, 0.92, 0.03]] },
  ],
};
/** 귀환 자세 (home.ts): 편지를 하나하나 넘겨 보다가, 홀씨에 싸여 하늘을 올려다보며 손을 든다 */
export const nubiHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.8 * ramp(1, 3.4, t), bend: (t) => { const a = ramp(0.2, 0.9, t) * ramp(3.6, 3.1, t), e = ramp(3.3, 4, t), r = Math.sin(t * 5) * a; return { upperarm_r: [-0.55 * a - 1.9 * e, 0.3 * a, -0.2 * e], lowerarm_r: [-1.15 * a - 0.3 * e, 0, 0.2 * e * Math.sin(t * 8)], upperarm_l: [-0.5 * a, -0.35 * a, 0], lowerarm_l: [-1.2 * a + 0.12 * r, 0, 0], Head: [0.2 * a - 0.24 * e, 0.05 * r, 0] }; } };
