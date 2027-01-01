/**
 * 리코: 유랑 극단의 노름꾼. 챙 넓은 갈색 가죽 모자에 에이스 한 장을 꽂고, 콧수염 밑으로 금니를 보이며 웃는다.
 * 자줏빛 깃 위에 녹슨 흉갑을 두르고 왼어깨에 주황 줄을 칠한 큰 견갑을 얹었다. 목에는 뼈 주사위 셋, 두 손에는 날을 세운 쇠 패.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { faceOf } from './face';
import { ramp, type Forge } from './forge';
import { bristles, manFace, OCT, peel, slab, stubble, weather } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { browsOf, carve, crease, hugOf, itemsOf, lockGeo, mix, rnd, type P3 } from './lady';
import { trunk } from './limbs';
import { band } from './mantle';
import type { Shape } from './physique';
import type { Mats } from './velo';

const TAU = PI * 2;
/** 떠돌이의 날렵한 몸: 어깨는 넓지만 허리가 가늘고 다리가 길다 */
export const rikoShape: Shape = { clavicle: [1.06, 1.02], neck_01: [1.02, 1.04], pelvis: [1, 0.98], spine_01: [1.01, 0.98], spine_02: [1.01, 1.02], spine_03: [1.02, 1.05, 1.02], upperarm: [1.02, 1.04], lowerarm: [1.03, 1.06], hand: [1.08, 1.06], thigh: [1.05, 1], calf: [1.07, 1.02], foot: [1.02, 1.04], Head: [1, 1] };
/** 쉰 줄의 웃는 얼굴: 솟은 광대, 넓은 턱, 올라간 입꼬리 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.0032 * g(0.042, -0.018, 0.014, 0.011) + 0.0018 * g(0.028, 0.02, 0.024, 0.006) - 0.002 * g(0.044, -0.052, 0.012, 0.014) + 0.002 * g(0, -0.026, 0.01, 0.008) + 0.002 * g(0, -0.092, 0.016, 0.01));
  p.y += fr * (0.0074 * g(0.028, -0.062, 0.009, 0.008) + 0.0016 * g(0.04, -0.016, 0.014, 0.01)); p.x += Math.sign(p.x) * 0.0026 * g(0.024, -0.062, 0.01, 0.008) * fr; p.x *= 1 + 0.03 * ramp(-0.045, -0.08, p.y) * ramp(-0.125, -0.1, p.y);
}, manFace());

export function riko(f: Forge, m: Mats): void {
  const wine = m({ color: 0x6d2430, kind: 'cloth', rough: 0.88, freq: 230, bump: 1.4 }), sleeve = m({ color: 0x7c6249, kind: 'cloth', rough: 0.92, freq: 220, bump: 1.4 }), trou = m({ color: 0x3e352d, kind: 'cloth', rough: 0.93, freq: 230, bump: 1.4 }), felt = m({ color: 0x6b4427, kind: 'hide', rough: 0.74, freq: 120, bump: 1.3, chip: { color: 0x9a6f45, amt: 0.3, freq: 22 } }), hide = m({ color: 0x4a2f1c, kind: 'hide', rough: 0.62, freq: 150, bump: 1 }), boot = m({ color: 0x35241a, kind: 'hide', rough: 0.55, freq: 130, bump: 1 }), glove = m({ color: 0x5d3d26, kind: 'hide', rough: 0.66, freq: 190, bump: 1 });
  const rust = m({ color: 0xa0968a, kind: 'steel', metal: 0.3, rough: 0.48, freq: 50, bump: 1.2, chip: { color: 0x8a4c26, amt: 0.22, freq: 20 } }), orange = m({ color: 0xc9641f, kind: 'steel', metal: 0.2, rough: 0.6, freq: 60, bump: 0.8, chip: { color: 0x6b655f, amt: 0.4, freq: 24 } }), brass = m({ color: 0xc4934a, kind: 'steel', metal: 1, rough: 0.32, freq: 40, bump: 0.5 }), bone = m({ color: 0xe6dabc, kind: 'stone', rough: 0.5, freq: 60, bump: 0.4 }), ink = m({ color: 0x17120f, kind: 'hide', rough: 0.6, freq: 90, bump: 0.3 }), red = m({ color: 0xb3261c, kind: 'hide', rough: 0.55, freq: 90, bump: 0.3 }), edge = m({ color: 0xc8cdd2, kind: 'steel', metal: 1, rough: 0.2, freq: 60, bump: 0.3 }), gold = m({ color: 0xffc04a, kind: 'glow', glow: 1.3, pulse: 0.1 });
  const skin = m({ color: 0xb37a54, kind: 'stone', rough: 0.56, freq: 180, bump: 0.5 }), hair = m({ color: 0x4a3524, kind: 'steel', metal: 0, rough: 0.7, freq: 160, bump: 0.7 }), grey = m({ color: 0x7c6b58, kind: 'steel', metal: 0, rough: 0.74, freq: 160, bump: 0.7 }), eyeW = m({ color: 0xd8d2c8, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x5a3b20, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0a0b, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), n = g.at('neck_01'), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;
  f.suit(sleeve, sleeve, 0.006, (b) => /spine|clav|upperarm|lowerarm/.test(b)); f.suit(trou, trou, 0.004, (b) => /pelvis|thigh|calf/.test(b)); f.suit(glove, glove, 0.003, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0005, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.012));

  /* ── 얼굴: 웃음 주름, 금니, 끝이 말린 콧수염 ── */
  const fk = 1.15, fa: P3 = [0, H.y + 0.112, H.z + 0.082], fi = f.mark(); faceOf(f, face(), { skin, hair, lock: hair, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]); const it = itemsOf(f); it.splice(it.length - 85, 85); const Q = it[fi].geo, at = (x: number, y: number, z: number): P3 => [fa[0] + x * fk, fa[1] + y * fk, fa[2] + z * fk];
  weather(Q, fa, fk); crease(Q, fa, fk, [{ p: [[0.018, -0.024], [0.031, -0.036], [0.039, -0.056]], w: 0.0028, d: 0.002, both: true }, { p: [[0.05, 0.003], [0.064, 0.011]], w: 0.0016, d: 0.0012, both: true }, { p: [[0.05, -0.004], [0.064, -0.008]], w: 0.0016, d: 0.0012, both: true }, { p: [[0.049, -0.009], [0.06, -0.017]], w: 0.0014, d: 0.001, both: true }, { p: [[-0.034, 0.042], [0, 0.039], [0.034, 0.042]], w: 0.0018, d: 0.0009 }], 0.28);
  const hug = hugOf(Q), side = (x: number, y: number, z: number) => Math.min(ramp(0.006, -0.012, z - 0.35 * Math.max(0, y)), ramp(-0.05 - 0.6 * Math.max(0, -z - 0.05), -0.02 - 0.6 * Math.max(0, -z - 0.05), y)) * (Math.abs(x) > 0.03 || z < -0.05 ? 1 : 0);
  f.part(bristles(Q, fa, fk, 3400, side, (x, _y, _z, r) => ({ len: 0.014 + 0.012 * r, lay: [x * 3, -0.9, -0.7], w: 0.0024, c: 0.55 + 0.8 * r }), 5), hair, 'Head');
  f.part(peel(Q, fa, fk, (x, y, z) => stubble(x, y, z) - 0.15, (h) => ({ up: 0.0003 * ramp(0, 0.5, h), tone: 0.9, skin: 0.62 + 0.38 * ramp(0.5, 0, h) }), [6.3, 5.4, 4.8]), hair, 'Head');
  for (const s of [1, -1]) for (let i = 0; i < 80; i++) { const u = rnd(i + (s > 0 ? 0 : 500)), v = rnd(i + 60 + (s > 0 ? 0 : 500)), x = 0.002 + 0.027 * u, y = -0.0425 - 0.006 * v - 0.001 * u, l = 0.014 + 0.007 * rnd(i + 90), q = (dx: number, dy: number, o: number) => hug(at(s * (x + dx), y + dy, 0.03), o); f.part(lockGeo([q(0, 0.001, 0.0006), q(l * 0.5, -l * 0.26, 0.0064 - 0.002 * u), q(l * 1.05, -l * (0.4 - 0.55 * u), 0.0044)], 0.0022 * (0.8 + 0.5 * rnd(i + 120)), { seg: 4, tip: 0.25, flat: 0.7 }), i % 7 ? hair : grey, 'Head'); }
  f.part(soft(0.0058, 0.0055, 0.003, 0.001), gold, 'Head', hug(at(0.0135, -0.0605, 0.03), 0.0016)); for (const x of [-0.007, -0.001, 0.0055]) f.part(soft(0.0052, 0.005, 0.003, 0.001), bone, 'Head', hug(at(x, -0.0612, 0.03), 0.001));
  // 모자 밑으로 삐져나온 더벅머리: 귀에서 뒤통수를 돌아 목덜미까지
  for (let i = 0; i < 150; i++) { const a = PI * (0.56 + 0.88 * (i % 75) / 74) + 0.05 * (rnd(i) - 0.5), k = i < 75 ? 1 : 0, y0 = H.y + 0.19 - 0.045 * k, l = 0.095 + 0.035 * rnd(i + 7) + 0.03 * Math.max(0, -Math.cos(a)), e = (o: number, d: number): P3 => { const q = 1 - 0.14 * ramp(0.06, 0.15, d + 0.045 * k); return [Math.sin(a + 0.08 * (rnd(i + 31) - 0.5) * d * 20) * (0.09 + o) * q, y0 - d, H.z - 0.012 + Math.cos(a) * (0.108 + o) * q]; }; f.part(lockGeo([e(0.002, 0), e(0.008, l * 0.35), e(0.009, l * 0.7), e(0.013 + 0.008 * rnd(i + 3), l)], 0.0105, { seg: 5, tip: 0.2, flat: 0.55 }), i % 9 ? hair : grey, 'Head'); }
  browsOf(f, hug, at, [hair, grey], { n: 60, x0: 0.009, x1: 0.052, y: (u) => 0.0092 + 0.0105 * Math.sin(u * 1.9), thick: 0.004, len: 0.0105, r: 0.0011, wild: 1.2 });

  /* ── 모자: 꼭대기가 움푹하고 양옆 챙이 들린 가죽 모자. 땋은 띠에 에이스 한 장 ── */
  { const y0 = H.y + 0.182, z0 = H.z - 0.008, U = 48, W = 12, geo = (at2: (u: number, v: number) => P3, w: number): THREE.BufferGeometry => { const pos: number[] = [], ix: number[] = []; for (let j = 0; j <= w; j++) for (let i = 0; i <= U; i++) pos.push(...at2(i / U, j / w)); for (let j = 0; j < w; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; };
    f.part(geo((u, v) => { const a = u * TAU, up = Math.min(1, v / 0.8), top = Math.max(0, (v - 0.8) / 0.2), r = mix(0.123, 0.1, up ** 1.6) * Math.sqrt(Math.max(0, 1 - top * top)), x = Math.sin(a) * r * 0.95, z = Math.cos(a) * r * 1.12, pinch = 1 - 0.2 * ramp(0.4, 1, up) * ramp(0.2, 0.9, Math.cos(a)) * Math.abs(Math.sin(a)); return [x * pinch, y0 + 0.118 * up + 0.022 * Math.sin(top * PI / 2) - 0.034 * Math.exp(-((x / 0.03) ** 2)) * ramp(0.7, 1, v) + 0.06 * z, z0 + z]; }, W), felt, 'Head');
    const rim = (u: number, v: number, dy: number): P3 => { const a = u * TAU, r = mix(0.105, 0.232, v), s = Math.abs(Math.sin(a)); return [Math.sin(a) * r * 0.97, y0 + 0.004 + dy + 0.05 * v * v * s ** 2 - 0.006 * v * v * (1 - s) + 0.004 * Math.sin(a * 5 + 1) * v + 0.06 * Math.cos(a) * r, z0 + Math.cos(a) * r * 1.08]; };
    f.part(geo((u, v) => rim(u, v, 0.004), 7), felt, 'Head'); f.part(geo((u, v) => rim(u, 1 - v, -0.003), 7), felt, 'Head'); f.part(sweep(Array.from({ length: 49 }, (_, i) => rim(i / 48, 1, 0.0005)), [[0.0048, 0.0048]], { seg: 96 }), hide, 'Head');
    for (const [ph, mat] of [[0, hide], [PI, wine]] as const) f.part(sweep(Array.from({ length: 73 }, (_, i): P3 => { const a = i / 72 * TAU, w = i * 1.4 + ph, r = 0.1245 + 0.0035 * Math.cos(w); return [Math.sin(a) * r * 0.95, y0 + 0.02 + 0.0075 * Math.sin(w) + 0.06 * Math.cos(a) * r, z0 + Math.cos(a) * r * 1.1]; }), [[0.0066, 0.0066]], { seg: 220 }), mat, 'Head');
    const X = M([0.103, y0 + 0.056, z0 + 0.072], [0.05, 0.92, -0.2]); f.part(soft(0.054, 0.078, 0.003, 0.001), bone, 'Head', X); f.part(turn([[0, 0.02], [0.011, 0], [0, -0.02]], 4).scale(1, 1, 0.12), red, 'Head', X.clone().multiply(M([0, 0, 0.0022]))); f.part(soft(0.007, 0.01, 0.004, 0.001), red, 'Head', X.clone().multiply(M([-0.019, 0.029, 0.0005])));
  }

  /* ── 몸통: 자줏빛 깃, 녹슨 흉갑, 엇갈린 가죽띠, 주사위 목걸이 ── */
  const T = trunk(f, [[0, 1.508, 0.084, 0.076, 0.084, -0.026], [0.1, 1.486, 0.136, 0.098, 0.116, -0.03], [0.22, 1.436, 0.186, 0.13, 0.15, -0.03], [0.4, 1.34, 0.194, 0.154, 0.164, -0.02], [0.6, 1.215, 0.176, 0.146, 0.15, -0.01], [0.8, 1.075, 0.166, 0.14, 0.142, -0.004], [1, 0.88, 0.2, 0.17, 0.172, -0.006]], (a, v) => 0.0035 * Math.sin(a * 5 + v * 21) * ramp(0.45, 0.8, v));
  drape(f, sleeve, { u: 60, v: 28, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.78 + 0.22 * n2(u * 18, v * 14, 4) }, hide);
  // 벌어진 깃: 목 뒤로 서고 앞에서 접힌다
  drape(f, wine, { u: 48, v: 7, loop: true, lining: 0.008, at: (u, v) => { const a = u * TAU + PI, c = Math.cos(a), h = v * (0.05 - 0.03 * ramp(0.2, 1, c)); return [Math.sin(a) * (0.083 + 0.034 * v), n.y + 0.004 + h - 0.03 * Math.max(0, c), n.z + 0.006 + c * (0.084 + 0.03 * v) + 0.012 * v]; }, weigh: () => [['spine_03', 0.6], ['neck_01', 0.4]], keep: () => 1, tone: () => 0.95 });
  K.chest({ mat: rust, pec: 0.02, ridge: 0.012, th: 0.018, gap: 0.04, trim: { w: 0.008, h: 0.004, mat: brass }, out: [[0, 0.53], [0.07, 0.55], [0.12, 0.53], [0.145, 0.46], [0.17, 0.39], [0.21, 0.33], [0.2, 0.26], [0.1, 0.225], [0, 0.21]], grooves: [{ line: [[0.03, 0.28], [0.09, 0.33], [0.08, 0.41]], w: 0.003, d: 0.006 }, { line: [[-0.12, 0.3], [-0.06, 0.36], [-0.09, 0.44]], w: 0.0035, d: 0.007 }] });
  { const Z = (a: number, v: number, l: number) => T.at(a, v, l), path = (s: number): P3[] => [Z(s * 0.95, 0.12, 0.02), Z(s * 0.6, 0.28, 0.05), Z(s * 0.2, 0.45, 0.06), Z(-s * 0.3, 0.62, 0.05), Z(-s * 0.85, 0.78, 0.022)]; for (const s of [1, -1]) { f.part(sweep(path(s), [[0.02, 0.005]], { seg: 26, up: [0, 0, 1], sec: OCT }), hide, 'spine_02'); const p = Z(s * 0.42, 0.355, 0.064); f.part(slab([0.044, 0.044], 0.036, [0.01, 0.01]), brass, 'spine_03', M(p, [0, s * 0.35, s * -0.7])); f.part(slab([0.024, 0.024], 0.018, [0.012, 0.012]), hide, 'spine_03', M(p, [0, s * 0.35, s * -0.7])); f.part(sweep([Z(s * 0.95, 0.12, 0.018), Z(s * 1.9, 0.18, 0.024), Z(s * 2.7, 0.4, 0.024), Z(-s * 2.6, 0.62, 0.022), Z(-s * 1.7, 0.76, 0.02), Z(-s * 0.85, 0.78, 0.02)], [[0.02, 0.005]], { seg: 34, up: [0, 0, 1], sec: OCT }), hide, 'spine_02'); } }
  { const lace = (a: number): P3 => { const c = Math.cos(a); return [Math.sin(a) * 0.105, 1.475 - 0.1 * Math.max(0, c) ** 1.5, 0.012 + c * 0.105 + 0.075 * Math.max(0, c)]; }; f.part(sweep(Array.from({ length: 21 }, (_, i) => lace((i / 20 - 0.5) * 4.6)), [[0.0032, 0.0032]], { seg: 50 }), hide, 'spine_03'); [-0.34, 0, 0.34].forEach((a, i) => { const p = lace(a), X = M([p[0], p[1] - 0.012, p[2] + 0.012], [0.3 * i - 0.2, 0.4 * a + 0.2, 0.35 - 0.3 * i]); f.part(soft(0.032, 0.032, 0.032, 0.005, 2), bone, 'spine_03', X); for (const [x, y] of [[[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]]][i]) f.part(ball(0.0036, 0.0036, 0.0016, 7), i ? ink : red, 'spine_03', X.clone().multiply(M([x * 0.008, y * 0.008, 0.0162]))); }); }
  band(f, T, hide, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.82]), -0.05, 0.01, 60); f.part(slab([0.056, 0.056], 0.046, [0.012, 0.012]), brass, 'spine_01', T.at(0, 0.82, 0.016)); band(f, T, wine, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.72]), -0.062, 0.006, 60);
  // 허리춤의 패 통과 주머니
  { const p = T.at(-1.15, 0.9, 0.028); f.part(soft(0.085, 0.1, 0.05, 0.008), hide, 'pelvis', M(p, [0, -1.15, 0])); for (let i = 0; i < 3; i++) f.part(soft(0.06, 0.05, 0.004, 0.001), bone, 'pelvis', M([p[0], p[1] + 0.062 + i * 0.006, p[2]], [0, -1.15, 0]).multiply(M([0, 0, (i - 1) * 0.012], [0, 0, (i - 1) * 0.16]))); const q = T.at(1.2, 0.9, 0.026); f.part(ball(0.05, 0.055, 0.036, 14), glove, 'pelvis', M(q, [0, 1.2, 0])); f.part(ring(0.03, 0.005, 16).rotateX(PI / 2), brass, 'pelvis', [q[0], q[1] + 0.045, q[2]]); }

  /* ── 팔다리 ── */
  const mk = f.mark();
  cover(f, sleeve, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: -0.03, l1: AL + FL - 0.05, u: 28, v: 42, top: 'clavicle_l', ease: (l, a) => 0.014 + 0.85 * fold(AL, AL + FL)(l, a), tone: (u, v) => 0.78 + 0.26 * n2(u * 14, v * 20, 5) });
  K.forearm({ mat: hide, th: 0.009, gap: 0.02, flare: 0.012, full: true, trim: { w: 0.006, h: 0.002, mat: glove } }); for (const l of [0.07, 0.13, 0.19]) f.plate({ on: K.fore, mat: brass, bone: 'lowerarm_l', th: 0.004, gap: 0.03 - l * 0.02, bev: 0.001, cell: 0.03, out: [[-PI * K.fore.mean, l - 0.005], [PI * K.fore.mean, l - 0.005], [PI * K.fore.mean, l + 0.005], [-PI * K.fore.mean, l + 0.005]] });
  K.hand({ mat: glove, k: 1.05 });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.4, u: 26, v: 38, ease: (l, a) => 0.012 + 0.85 * fold(TL, TL + SL * 0.5)(l, a) - 0.008 * ramp(0.1, -0.02, l), tone: (u, v) => 0.8 + 0.26 * n2(u * 14, v * 22, 7) });
  K.knee({ mat: rust, r: 0.052 }); f.plate({ on: K.shin, mat: boot, bone: 'calf_l', th: 0.012, gap: 0.012, cell: 0.02, bulge: (_s, l) => 0.012 * Math.exp(-(((l - SL * 0.32) / 0.09) ** 2)) + 0.014 * ramp(SL * 0.28, SL * 0.2, l), out: [[-PI * K.shin.mean, SL * 0.24], [PI * K.shin.mean, SL * 0.24], [PI * K.shin.mean, SL * 0.99], [-PI * K.shin.mean, SL * 0.99]] }); for (const l of [0.36, 0.6, 0.84]) f.plate({ on: K.shin, mat: hide, bone: 'calf_l', th: 0.006, gap: 0.029 - 0.006 * l, bev: 0.002, cell: 0.03, out: [[-PI * K.shin.mean, SL * l - 0.009], [PI * K.shin.mean, SL * l - 0.009], [PI * K.shin.mean, SL * l + 0.009], [-PI * K.shin.mean, SL * l + 0.009]] });
  K.boot({ mat: boot, second: hide, sole: ink, k: 1.04 }); f.mirror(mk);
  // 왼어깨에만 얹은 큰 견갑: 주황 줄 하나
  K.shoulder(2, { mat: rust, size: 1.24, puff: 0.056, step: 0.066, th: 0.016, gap: 0.044, cell: 0.017, trim: { w: 0.008, h: 0.004, mat: brass } }); K.shoulder(1, { mat: orange, size: 0.7, puff: 0.056, th: 0.012, gap: 0.078, cell: 0.017 });

  /* ── 두 손의 쇠 패: 왼손은 네 장을 부채로, 오른손은 한 장 ── */
  const pack = (b: string, h: P3, n2_: number, s: number): void => { for (let i = 0; i < n2_; i++) { const w = (i - (n2_ - 1) / 2) * 0.34, X = M([h[0], h[1] + (i - (n2_ - 1) / 2) * 0.004, h[2] + 0.005], [0, w * s, 0]).multiply(M([0, 0, 0.088])); f.part(soft(0.08, 0.0042, 0.118, 0.0015), edge, b, X); for (const q of [1, -1]) { f.part(soft(0.066, 0.001, 0.103, 0.0004), bone, b, X.clone().multiply(M([0, q * 0.0024, 0]))); f.part(turn([[0, 0.026], [0.018, 0], [0, -0.026]], 4).scale(1, 1, 0.05).rotateX(PI / 2), i % 2 ? ink : red, b, X.clone().multiply(M([0, q * 0.0032, 0.004]))); } } };
  const gr = gripOf(f), hl = g.at('hand_l'); pack('hand_r', gr, 1, 1); pack('hand_l', [hl.x + 0.087, hl.y - 0.023, hl.z + 0.007], 4, 1);
}
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
type Bend = Record<string, P3>;
const R = (up: number, out: number, el: number): Bend => ({ aim_r: [up, out, el] }), L = (up: number, out: number, el: number): Bend => ({ upperarm_l: [-1.45 * up, 0, out], lowerarm_l: [-el, 0, 0] });
/** 쓰러짐: 무릎을 꿇고 모자챙을 눌러 고쳐 쓴 다음 옆으로 눕는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.9, 'kneel', 0.95], [2.1, 'kneel', 1.2]], sway: (t) => ({ up: -0.2 * ramp(1.2, 1.7, t) }), bend: (t) => { const s = hump(0.35, 0.7, 0.95, 1.3, t); return { pelvis: [0, 0, 1.3 * ramp(1.15, 1.7, t)], neck_01: [0.25 * ramp(0.4, 1, t), 0, 0], Head: [0.22 * ramp(0.6, 1.3, t), 0, 0], ...R(1.05 * s, -0.3 * s, 1.9 * s) }; } };
export const rikoMoves: Moves = {
  // 가볍게 건들거리며 뛴다. 패 든 손은 허리께에 둔다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.35, heft: 0.25, lean: 0.04, poise: 0.6, death: fall,
  gait: (ph) => ({ bend: { spine_02: [-0.05, 0, 0], spine_03: [-0.1, 0.08 * Math.sin(ph * TAU), 0.03 * Math.sin(ph * TAU)], Head: [0.02, -0.07 * Math.sin(ph * TAU), 0] } }),
  attacks: [
    // 손목을 채어 패를 던진다 / 되돌려 던진다 / 두 손을 엇갈려 던진다
    { keys: [[0, 'idle', 0.1], [0.85, 'idle', 0.9]], hit: 0.22, sway: (t) => ({ fwd: 0.1 * hump(0.1, 0.23, 0.36, 0.75, t) }), bend: (t) => { const a = hump(0, 0.12, 0.14, 0.24, t), b = hump(0.13, 0.23, 0.38, 0.8, t); return { ...R(0.72 * a + 1.0 * b, -0.95 * a - 0.05 * b, 1.35 * a + 0.04 * b), hand_r: [0, 0.5 * a - 0.5 * hump(0.16, 0.24, 0.27, 0.42, t), 0], spine_02: [0, 0.1 * a + 0.1 * b, 0], spine_03: [0.06 * b, 0.3 * a + 0.16 * b, 0], Head: [0, -0.3 * a - 0.24 * b, 0], thigh_l: [-0.22 * b, 0, 0], calf_l: [0.25 * b, 0, 0] }; } },
    { keys: [[0, 'idle', 0.5], [0.85, 'idle', 1.3]], hit: 0.22, sway: (t) => ({ fwd: 0.1 * hump(0.1, 0.23, 0.36, 0.75, t) }), bend: (t) => { const a = hump(0, 0.12, 0.14, 0.24, t), b = hump(0.13, 0.23, 0.38, 0.8, t); return { ...L(0.8 * a + 0.95 * b, -0.5 * a + 0.35 * b, 1.7 * a + 0.05 * b), spine_03: [0.06 * b, -0.36 * a + 0.34 * b, 0], Head: [0, 0.28 * a - 0.28 * b, 0], thigh_r: [-0.22 * b, 0, 0], calf_r: [0.25 * b, 0, 0] }; } },
  ],
  casts: {
    // 패 펴기: 두 손을 가슴에 모아 패를 섞고 0.12초에 옆으로 크게 펼쳐 뿌린다
    mech_riko: { keys: [[0, 'idle', 0], [0.95, 'idle', 0.9]], heat: (t) => 1 + 1.6 * bell(0.18, 0.14, t), sway: (t) => ({ fwd: 0.14 * hump(0.06, 0.18, 0.36, 0.8, t), up: -0.05 * hump(0.06, 0.2, 0.4, 0.8, t) }), bend: (t) => { const a = hump(0, 0.05, 0.07, 0.15, t), b = hump(0.07, 0.17, 0.42, 0.88, t); return { ...R(0.7 * a + 0.95 * b, -0.5 * a + 0.8 * b, 1.6 * a + 0.05 * b), ...L(0.7 * a + 0.85 * b, -0.5 * a + 0.8 * b, 1.6 * a + 0.05 * b), spine_03: [0.08 * a - 0.1 * b, 0, 0], Head: [0.06 * a - 0.05 * b, 0, 0], thigh_l: [-0.35 * b, 0, 0], calf_l: [0.4 * b, 0, 0], thigh_r: [0.15 * b, 0, 0], calf_r: [0.2 * b, 0, 0] }; } },
    // 밑장 빼기: 몸을 한껏 낮춰 미끄러지며 허리 뒤에서 한 장을 뽑아 든다
    rk_slip: { whole: true, keys: [[0, 'swordDash', 0.08], [0.18, 'swordDash', 0.3], [0.4, 'idle', 0.2], [0.9, 'idle', 0.7]], sway: (t) => ({ up: -0.12 * hump(0, 0.1, 0.18, 0.4, t), pitch: 0.1 * hump(0, 0.08, 0.18, 0.36, t) }), bend: (t) => { const b = hump(0.18, 0.36, 0.55, 0.9, t); return { ...R(1.5 * b, 0.1 * b, 0.7 * b), Head: [-0.12 * b, 0.12 * b, 0] }; } },
    // 판돈 걸기: 오른손 엄지로 동전을 튕겨 올리고 0.25초에 앞으로 채어 던진다
    rk_wager: { keys: [[0, 'idle', 0], [0.9, 'idle', 0.8]], heat: (t) => 1 + 1.4 * bell(0.22, 0.12, t), sway: (t) => ({ fwd: 0.07 * hump(0.12, 0.25, 0.4, 0.8, t) }), bend: (t) => { const a = hump(0, 0.08, 0.1, 0.22, t), b = hump(0.1, 0.24, 0.45, 0.84, t); return { ...R(0.55 * a + 1.08 * b, 0.05 * a, 1.35 * a + 0.12 * b), ...L(0.15 * b, 0.35 * b, 0.8 * b), spine_03: [-0.05 * a, 0.12 * a - 0.2 * b, 0], Head: [-0.1 * a, 0.12 * b, 0] }; } },
    // 올인: 가진 패를 모두 하늘로 뿌리고, 두 팔을 벌린 채 떨어지는 주사위를 올려다본다
    ult: { whole: true, keys: [[0, 'idle', 0], [2.2, 'idle', 1.6]], heat: (t) => 1.3 + 2 * hump(0.15, 0.35, 1.4, 2.1, t), sway: (t) => ({ up: -0.1 * hump(0, 0.14, 0.18, 0.3, t) + 0.05 * hump(0.2, 0.34, 0.5, 0.8, t) }), bend: (t) => { const a = hump(0, 0.14, 0.17, 0.3, t), u = hump(0.17, 0.32, 0.6, 0.95, t), o = hump(0.6, 0.95, 1.6, 2.15, t); return { ...R(0.5 * a + 1.8 * u + 0.72 * o, -0.4 * a + 0.35 * u + 0.95 * o, 1.7 * a + 0.1 * u + 0.35 * o), ...L(0.5 * a + 1.8 * u + 0.72 * o, -0.4 * a + 0.35 * u + 0.95 * o, 1.7 * a + 0.1 * u + 0.35 * o), spine_03: [0.16 * a - 0.18 * u - 0.12 * o, 0, 0], Head: [0.1 * a - 0.2 * u - 0.12 * o, 0.12 * Math.sin(t * 5) * o, 0], thigh_l: [-0.3 * a, 0, 0], calf_l: [0.5 * a, 0, 0], thigh_r: [-0.3 * a, 0, 0], calf_r: [0.5 * a, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x7c6249, kind: 'cloth', rough: 0.92, freq: 200, bump: 1.4 }, { color: 0x6d2430, kind: 'cloth', rough: 0.88, freq: 210, bump: 1.3 }],
  cloth: [
    // 허리 아래의 짧은 외투 자락 · 옆구리에 늘어진 자줏빛 허리띠 끝
    { bone: 'pelvis', look: 0, len: 0.42, rows: 6, flare: 1.35, stiff: 0.25, wind: 0.6, pleat: [4, 0.012], drop: [0, -1, -0.1], hem: (u: number) => 1 - 0.16 * Math.sin(u * 17) ** 2, top: [[-0.195, 0.93, 0.02], [-0.165, 0.93, -0.1], [-0.07, 0.93, -0.168], [0.07, 0.93, -0.168], [0.165, 0.93, -0.1], [0.195, 0.93, 0.02]] },
    { bone: 'pelvis', look: 1, len: 0.36, rows: 6, flare: 1.15, stiff: 0.2, wind: 0.8, pleat: [2, 0.008], drop: [-0.04, -1, 0.04], top: [[-0.165, 1.0, 0.1], [-0.13, 1.0, 0.128], [-0.095, 1.0, 0.15]] },
  ],
};
/** 귀환 자세 (home.ts): 두 손으로 패를 섞다가 부채처럼 펼치고, 모자챙을 들어 인사한다 */
export const rikoHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.2]], heat: (t) => 1 + 1.2 * ramp(1, 3.4, t), bend: (t) => { const m = ramp(0.2, 0.5, t) * ramp(1.8, 1.4, t), w = Math.sin(t * 13) * m, o = ramp(1.5, 2, t) * ramp(3.4, 2.9, t), s = ramp(3, 3.5, t); return { ...R(0.62 * m + 0.8 * o + 1.05 * s, -0.4 * m + 0.75 * o - 0.25 * s, 1.55 * m + 0.2 * w + 0.2 * o + 1.85 * s), ...L(0.62 * m + 0.8 * o, -0.4 * m + 0.75 * o + 0.15 * s, 1.55 * m - 0.2 * w + 0.2 * o + 0.3 * s), Head: [0.1 * m - 0.06 * o + 0.16 * s, 0, 0.06 * s], spine_03: [-0.05 * o + 0.1 * s, 0, 0] }; } };
