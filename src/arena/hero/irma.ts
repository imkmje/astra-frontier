/**
 * 이르마: 사십 년 동안 벼락을 적어 온 노학자. 짧게 친 흰 곱슬머리와 흰 수염, 가는 구리테 안경, 짙은 갈색 살결.
 * 닳은 가죽 외투 위에 모자 달린 크림색 모직 겉옷을 걸치고 붉은 목수건을 둘렀다. 대갈못 박힌 구리 어깨판, 가슴끈에 단 푸른 불빛의 구리 관측기, 등에 멘 접이 피뢰침 셋.
 * 끝에 구리 구슬이 달린 긴 전기총은 몸에 굽지 않고 따로 움직인다 (coilGear). 세워 둔 피뢰침과 하늘의 벼락은 irmafx.ts 가 그린다.
 */
import { fromLeft } from './cloth';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { faceOf } from './face';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { bristles, manFace, OCT, peel, slab, stubble, weather } from './ironclad';
import { Kit, PI } from './kit';
import { bell, browsOf, carve, crease, hugOf, hump, itemsOf, mix, rnd, spot, stick, strap, type P3 } from './lady';
import { lead, swing, trunk, type Beat, type Turn } from './limbs';
import { band } from './mantle';
import { paint } from './paint';
import type { Shape } from './physique';
import { play, poleGear, REST } from './pole';
import { dye, flashOf, kick, once } from './props';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 마르고 곧은 노인: 목이 길고 어깨는 넓지 않다 */
export const irmaShape: Shape = { clavicle: [1.03, 1.0], neck_01: [1.0, 1.0], pelvis: [0.97, 1.0], spine_01: [0.97, 1.0], spine_02: [0.97, 1.0], spine_03: [0.98, 1.02], upperarm: [1.0, 0.98], lowerarm: [1.02, 1.0], hand: [1.03, 1.02], thigh: [1.02, 0.98], calf: [1.03, 0.98], foot: [1.02, 1.02], Head: [0.98, 1.0] };

/* ───────────── 얼굴 ───────────── */
/** 예순 줄: 긴 얼굴, 넓은 콧방울, 도톰한 입술, 꺼진 볼, 깊은 눈두덩 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.0022 * g(0.028, 0.02, 0.024, 0.006) + 0.002 * g(0.047, -0.014, 0.013, 0.009) - 0.0026 * g(0.046, -0.046, 0.013, 0.016) + 0.0022 * g(0, -0.028, 0.012, 0.008) + 0.0018 * g(0.008, -0.064, 0.012, 0.005) + 0.0014 * g(0, -0.09, 0.015, 0.01));
  p.x += Math.sign(p.x) * 0.0026 * g(0.012, -0.03, 0.01, 0.008) * fr; p.y -= fr * 0.0012 * g(0.026, 0.012, 0.018, 0.006); p.x *= 1 - 0.035 * ramp(-0.035, -0.075, p.y) * ramp(-0.13, -0.1, p.y); p.y -= 0.0035 * ramp(-0.05, -0.1, p.y) * fr;
}, manFace());
/** 머리털이 난 선: 이마는 반듯하고 관자놀이에서 각이 진다 */
const line = (x: number, z: number): number => { const y = z > 0.02 ? 0.068 + (z - 0.02) * 0.2 : z > -0.01 ? 0.032 + (z + 0.01) * 1.2 : z > -0.03 ? -0.014 + (z + 0.03) * 2.3 : z > -0.046 ? -0.021 : -0.021 + 0.028 * ramp(-0.046, -0.054, z) - ramp(-0.08, -0.105, z) * 0.08; return y + 0.005 * Math.exp(-(((Math.abs(x) - 0.046) / 0.012) ** 2)) * ramp(0, 0.02, z); };

/* ───────────── 몸 ───────────── */
/** 외투의 몸통: [자리, 높이, 옆, 앞, 뒤 반지름, 가운데 z] */
const COAT: Array<[number, number, number, number, number, number]> = [[0, 1.51, 0.094, 0.082, 0.094, -0.03], [0.1, 1.487, 0.15, 0.108, 0.13, -0.032], [0.22, 1.436, 0.197, 0.144, 0.164, -0.032], [0.4, 1.34, 0.203, 0.17, 0.174, -0.022], [0.6, 1.215, 0.19, 0.16, 0.16, -0.012], [0.8, 1.075, 0.18, 0.152, 0.152, -0.004], [1, 0.88, 0.208, 0.18, 0.186, -0.004]];
/** 짧은 구리 피뢰침: 다리 셋을 접은 것. 등에 셋을 메고, 세울 때 하나를 던진다. 밑이 y 0, 끝이 0.62 */
const SHUT: Array<[number, () => THREE.BufferGeometry]> = [[0xa9673a, () => turn([[0.009, 0], [0.009, 0.47]], 10)], [0xc27a42, () => turn([[0.009, 0.47], [0.02, 0.485], [0.026, 0.505], [0.02, 0.525], [0.009, 0.535], [0.006, 0.56], [0.001, 0.62]], 14)], ...[0.3, 0.335, 0.37, 0.405].map((y): [number, () => THREE.BufferGeometry] => [0xd08a52, () => turn([[0.009, y - 0.009], [0.019, y - 0.006], [0.019, y + 0.006], [0.009, y + 0.009]], 14)])];

export function irma(f: Forge, m: Mats): void {
  const worn = { color: 0x5b4230, amt: 0.11, freq: 34 }, hide = m({ color: 0x33261d, kind: 'hide', rough: 0.6, freq: 60, bump: 1.3, chip: worn }), dark = m({ color: 0x1e1712, kind: 'hide', rough: 0.66, freq: 100, bump: 1 }), belt = m({ color: 0x4b3222, kind: 'hide', rough: 0.6, freq: 130, bump: 1, chip: { color: 0x86633f, amt: 0.12, freq: 40 } }), lining = m({ color: 0x3a281c, kind: 'cloth', rough: 0.95, freq: 170, bump: 1.4 });
  const shirt = m({ color: 0x241f1c, kind: 'cloth', rough: 0.94, freq: 240, bump: 1.4 }), trou = m({ color: 0x322c27, kind: 'cloth', rough: 0.94, freq: 260, bump: 1.5 }), red = m({ color: 0x9a341a, kind: 'cloth', rough: 0.94, freq: 190, bump: 1.9 }), wool = m({ color: 0xcfc6b2, kind: 'cloth', rough: 0.98, freq: 210, bump: 2.3 }), under = m({ color: 0xa99e88, kind: 'cloth', rough: 0.98, freq: 200, bump: 2.2 });
  const copper = m({ color: 0xa35f3a, kind: 'steel', metal: 0.86, rough: 0.4, freq: 26, bump: 1.7, chip: { color: 0x4f3527, amt: 0.26, freq: 20 } }), edge = m({ color: 0x74482f, kind: 'steel', metal: 0.8, rough: 0.46, freq: 50, bump: 1.1 }), pin = m({ color: 0xcf9468, kind: 'steel', metal: 0.9, rough: 0.32, freq: 60, bump: 0.4 }), iron = m({ color: 0x5a5854, kind: 'steel', metal: 0.7, rough: 0.42, freq: 50, bump: 1 }), volt = m({ color: 0x5c86ff, kind: 'glow', glow: 1.9, pulse: 0.3 }), page = m({ color: 0xd8cba8, kind: 'cloth', rough: 0.95, freq: 300, bump: 1 });
  const skin = m({ color: 0x8c5a40, kind: 'stone', rough: 0.5, freq: 170, bump: 0.4 }), white = m({ color: 0xcfcdc8, kind: 'steel', metal: 0, rough: 0.78, freq: 160, bump: 0.7 }), grey = m({ color: 0x9b9893, kind: 'steel', metal: 0, rough: 0.8, freq: 160, bump: 0.8 }), brow = m({ color: 0x4a4340, kind: 'steel', metal: 0, rough: 0.8, freq: 160, bump: 0.8 }), eyeW = m({ color: 0xd6d0c6, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x3a2417, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x080808, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const K = new Kit(f), g = f.fig, B = K.body, H = g.at('Head'), n = g.at('neck_01');
  f.suit(shirt, shirt, 0.003, (b) => /spine|clav|arm/.test(b)); f.suit(trou, trou, 0.003, (b) => /pelvis|thigh|calf|foot|ball/.test(b)); f.suit(dark, dark, 0.0024, (b) => /hand|_01_|_0[23]_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0006, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.012));
  const stud = (x: THREE.Matrix4, bone: string, r = 0.0056, mat: THREE.Material = pin) => f.part(turn([[0, r * 0.8], [r * 0.6, r * 0.62], [r, 0.0004]], 8).rotateX(PI / 2), mat, bone, x);
  const buckle = (X: THREE.Matrix4, w: number, h: number, bone: string, mat: THREE.Material = iron) => { const y = (a: P3) => X.clone().multiply(M(a)); for (const s of [1, -1]) { f.part(soft(0.0085, h, 0.008, 0.0025), mat, bone, y([s * w / 2, 0, 0])); f.part(soft(w + 0.0085, 0.0085, 0.008, 0.0025), mat, bone, y([0, s * h / 2, 0])); } f.part(soft(w, 0.006, 0.006, 0.002), pin, bone, y([0, 0.002, 0.003])); };

  /* ── 얼굴 ── */
  const fk = 1.15, fa: P3 = [0, H.y + 0.112, H.z + 0.083], fi = f.mark(); faceOf(f, face(), { skin, hair: grey, lock: grey, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]); const it = itemsOf(f); it.splice(it.length - 85, 85); const Q = it[fi].geo, at = (x: number, y: number, z: number): P3 => [fa[0] + x * fk, fa[1] + y * fk, fa[2] + z * fk];
  weather(Q, fa, fk); crease(Q, fa, fk, [{ p: [[0.019, -0.026], [0.029, -0.038], [0.034, -0.052]], w: 0.0024, d: 0.0013, both: true }, { p: [[0.05, 0.002], [0.062, 0.007]], w: 0.0015, d: 0.0009, both: true }, { p: [[0.05, -0.004], [0.061, -0.009]], w: 0.0014, d: 0.0008, both: true }, { p: [[0.005, 0.014], [0.0045, 0.024]], w: 0.0014, d: 0.0009, both: true }, { p: [[-0.032, 0.042], [0, 0.039], [0.032, 0.042]], w: 0.0017, d: 0.0008 }, { p: [[-0.028, 0.053], [0, 0.051], [0.028, 0.053]], w: 0.0015, d: 0.0006 }], 0.22);
  const hug = hugOf(Q), chin = (x: number, y: number) => Math.exp(-((x / 0.034) ** 2) - ((y + 0.092) / 0.024) ** 2), crop = (x: number, y: number, z: number) => y - line(x, z), bare: P3 = [0.62, 0.4, 0.28];
  // 짧게 다듬은 흰 수염과 콧수염. 뺨 위쪽은 살빛이 비친다
  f.part(peel(Q, fa, fk, (x, y, z) => stubble(x, y, z) - 0.14, (h, x, y) => ({ up: -0.001 + (0.003 + 0.0045 * chin(x, y)) * ramp(0, 0.7, h), tone: 0.8, skin: ramp(0.5, 0.02, h) }), bare), white, 'Head');
  f.part(bristles(Q, fa, fk, 3600, (x, y, z) => stubble(x, y, z) ** 0.9, (x, y, _z, r) => { const c = chin(x, y); return { len: (0.0048 + 0.0045 * c) * (0.7 + 0.6 * r), lay: [x * 7 + 0.9 * (r - 0.5), -0.9, 0.4], w: 0.002, c: 0.6 + 0.6 * r }; }, 4), white, 'Head');
  f.part(bristles(Q, fa, fk, 900, (x, y, z) => 0.8 * stubble(x, y, z) * (1 - chin(x, y)), (x, _y, _z, r) => ({ len: 0.006 + 0.004 * r, lay: [x * 8, -0.9, 0.4], w: 0.0019, c: 0.55 + 0.5 * r }), 21), grey, 'Head');
  f.part(bristles(Q, fa, fk, 850, (x, y) => Math.exp(-((x / 0.025) ** 2) - ((y + 0.05) / 0.0062) ** 2), (x, _y, _z, r) => ({ len: 0.009 + 0.004 * r, lay: [x * 22, -1, 0.35], w: 0.002, c: 0.65 + 0.6 * r }), 9), white, 'Head');
  // 짧게 친 흰 곱슬머리: 낮은 바탕(속이 비치는 그늘)을 깔고, 그 겉에서 잔 올을 심는다. 2~5mm 칸마다 말리는 쪽과 밝기가 제각각이라 촘촘히 곱슬거린다. 옆과 뒤통수 아래는 더 짧다
  const wool2 = (x: number, y: number, z: number, d: number) => { const v = Math.sin(Math.floor(x * d + 0.8 * Math.sin(y * d * 0.9)) * 12.99 + Math.floor(y * d + 0.8 * Math.sin(z * d * 0.8)) * 78.23 + Math.floor(z * d + 0.8 * Math.sin(x * d * 1.1)) * 37.72) * 43758.5; return v - Math.floor(v); }, tall = (y: number) => ramp(0.03, 0.085, y);
  const cap = peel(Q, fa, fk, (x, y, z) => crop(x, y, z) - 0.001, (h, x, y) => ({ up: (0.0015 + 0.0035 * tall(y)) * ramp(0, 0.014, h) + 0.0045 * tall(y) + 0.0012 * Math.sin(x * 330 + y * 240) * Math.sin(y * 310 - x * 190), tone: 0.64, skin: ramp(0.013, 0.001, h) }), [0.44, 0.2, 0.115]); f.part(cap, white, 'Head');
  const curl = (n: number, seed: number, d: number, w: number, len: number, from: number) => f.part(bristles(cap, fa, fk, n, (x, y, z) => ramp(from, from + 0.004, crop(x, y, z)), (x, y, z, r) => { const c = wool2(x, y, z, d), a = c * TAU * 3 + (r - 0.5) * 1.6; return { len: len * (0.65 + 0.35 * tall(y)) * (0.7 + 0.6 * r), lay: [1.5 * Math.sin(a), 1.5 * Math.cos(a), 1.5 * Math.sin(a * 1.7 + 1)], w, c: 0.58 + 0.5 * c + 0.3 * (r - 0.5) }; }, seed), white, 'Head');
  curl(7800, 3, 300, 0.0025, 0.0058, -0.003); curl(3800, 15, 480, 0.0019, 0.0072, 0);
  browsOf(f, hug, at, [brow, brow, grey], { n: 66, x0: 0.009, x1: 0.052, y: (u) => 0.0145 + 0.0066 * Math.sin(u * 2.3) - 0.0018 * u, thick: 0.0034, len: 0.009, r: 0.0009 });
  // 가는 구리테 안경: 콧등에 걸치고 귀 뒤로 넘긴다
  for (const s of [1, -1]) { const c = at(s * 0.0302, -0.0015, 0.0355), X = M(c, [0.06, s * 0.16, 0]); f.part(ring(0.0228, 0.00135, 34), pin, 'Head', X); f.part(sweep([at(s * 0.0495, 0.0035, 0.032), at(s * 0.063, 0.0065, 0.019), at(s * 0.0765, 0.0075, -0.016), at(s * 0.0795, 0.006, -0.046), at(s * 0.0775, -0.008, -0.061)], [[0.0015, 0.0015]], { seg: 20 }), pin, 'Head'); f.part(ball(0.0026, 0.0032, 0.0026, 8), edge, 'Head', at(s * 0.0505, 0.0035, 0.0315)); f.part(ball(0.0022, 0.0038, 0.0018, 8), edge, 'Head', at(s * 0.0098, -0.006, 0.0325)); }
  f.part(sweep([at(-0.0112, 0.0015, 0.0385), at(-0.005, 0.0058, 0.0415), at(0.005, 0.0058, 0.0415), at(0.0112, 0.0015, 0.0385)], [[0.0014, 0.0014]], { seg: 12 }), pin, 'Head');

  /* ── 가죽 외투: 닳은 통가죽에 가운데 여밈 ── */
  const T = trunk(f, COAT, (a, v) => 0.0042 * Math.sin(a * 5 + v * 19 + 1.2 * Math.sin(v * 9)) * ramp(0.42, 0.78, v) + 0.0026 * Math.sin(v * 46 + 2 * Math.sin(a * 2)) * ramp(0.5, 0.74, v) + 0.002 * Math.sin(a * 3 + v * 13)), near = (a: number) => ((a + PI) % TAU + TAU) % TAU - PI;
  drape(f, hide, { u: 84, v: 44, loop: true, lining: 0.007, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.74 + 0.36 * n2(u * 34, v * 22, 3) + 0.14 * n2(u * 9, v * 7, 8) }, lining);
  const m9 = f.mark(); f.part(strap([0.16, 0.3, 0.42, 0.55, 0.68, 0.8, 0.9, 0.985].map((v) => ({ p: T.at(0.02, v, 0.0045), n: T.out(0.02, v) })), 0.009, 0.004, 36), belt, 'spine_02'); for (let i = 0; i < 6; i++) { const v = 0.24 + i * 0.125, p = T.at(-0.1, v, 0.005), o = T.out(-0.1, v); f.part(turn([[0, 0.0065], [0.007, 0.005], [0.0092, 0.0005]], 12).rotateX(PI / 2), pin, v < 0.45 ? 'spine_03' : 'spine_02', new THREE.Matrix4().lookAt(V(o), V(), V([0, 1, 0])).setPosition(...p)); }

  /** 앞으로 길게 내려오는 단: 한 뼈에 매면 숙일 때 등 뒤로 뚫고 나오므로, 높이마다 그 자리의 옷을 따라 휜다 */
  const ride = (from: number) => { for (const o of itemsOf(f).slice(from)) { const P = o.geo.attributes.position, I = o.geo.attributes.skinIndex as THREE.BufferAttribute, W = (o.geo.attributes.skinWeight as THREE.BufferAttribute).array as Uint8Array; for (let i = 0; i < P.count; i++) { let v = 0, d = 9; for (let j = 0; j <= 40; j++) { const e = Math.abs(T.at(0.3, j / 40)[1] - P.getY(i)); if (e < d) { d = e; v = j / 40; } } const l = T.on(0.3, v), all = l.reduce((n, q) => n + q[1], 0); for (let c = 0; c < 4; c++) { I.setComponent(i, c, l[c] ? g.id(l[c][0]) : 0); W[i * 4 + c] = l[c] ? Math.round(l[c][1] / all * 255) : 0; } } } };
  ride(m9);

  /* ── 크림색 모직 겉옷: 앞이 트여 두 폭으로 늘어진다 ── */
  const slit = (v: number) => 0.5 + 0.1 * ramp(0.1, 0.5, v) + 0.1 * ramp(0.6, 1, v), C2 = (a: number, v: number, up = 0): P3 => T.at(a, v, 0.018 + 0.009 * ramp(0.25, 0.6, v) - 0.008 * bell(0.88, 0.08, v) + 0.006 * Math.sin(near(a) * 7 + 2 * Math.sin(v * 5)) * ramp(0.12, 0.5, v) + 0.0035 * Math.sin(near(a) * 15 + v * 8) * ramp(0.3, 0.8, v) + up);
  drape(f, wool, { u: 110, v: 44, loop: true, lining: 0.007, at: (u, v) => C2(u * TAU + PI, v * 0.91), out: (u, v) => T.out(u * TAU + PI, v * 0.91), weigh: (_p, u, v) => T.on(u * TAU + PI, v * 0.91), keep: (u, v) => (Math.abs(near(u * TAU + PI)) - slit(v * 0.91)) * 8, tone: (u, v) => 0.74 + 0.28 * n2(u * 46, v * 24, 3) - 0.1 * ramp(0.7, 1, v) + 0.1 * Math.sin(near(u * TAU + PI) * 7 + 2 * Math.sin(v * 5)) }, under);
  const m8 = f.mark(); for (const s of [1, -1]) f.part(strap([0.05, 0.18, 0.32, 0.46, 0.6, 0.72, 0.82, 0.9].map((v) => ({ p: C2(s * (slit(v) + 0.035), v, 0.003), n: T.out(s * slit(v), v) })), 0.02, 0.005, 40), under, 'spine_03'); ride(m8); // 앞섶의 접은 단
  // 목 뒤에 접혀 내려앉은 모자: 앞에서는 가늘게 여미고 등에서는 두툼하게 처진다
  { const roll = (a: number, b: number): P3 => { const C = Math.cos(a), bk = ramp(0.35, -0.95, C), R = 0.137 + 0.022 * bk, t = 0.019 + 0.036 * bk + 0.006 * Math.sin(a * 5 + b * 2), h = 0.03 + 0.03 * bk + 0.006 * Math.sin(a * 7 + b), sag = bk ** 2.2 * Math.max(0, -Math.sin(b)) ** 1.1, x = Math.sin(a) * (R * 1.14 + Math.cos(b) * t); return [x * (1 - 0.3 * sag) + 0.008 * Math.sin(b * 3 + a * 9) * bk, n.y - 0.012 + 0.03 * bk - 0.062 * Math.max(0, C) ** 1.5 + Math.sin(b) * h - (0.19 + 0.03 * Math.cos(a * 11)) * sag, n.z - 0.012 + C * (R * 0.95 + Math.cos(b) * t * (1 + 0.28 * Math.sin(a * 9 + b * 3) * bk)) - 0.012 * sag]; };
    drape(f, wool, { u: 96, v: 34, at: (u, v) => roll(mix(0.52, TAU - 0.52, u), -v * TAU), keep: () => 1, tone: (u, v) => 0.62 + 0.3 * n2(u * 40, v * 14, 6) + 0.16 * Math.sin(u * 51 - v * 19), weigh: () => [['spine_03', 0.85], ['neck_01', 0.15]] }); }

  /* ── 세운 가죽 깃과 붉은 목수건 ── */
  { const col = (u: number, v: number): P3 => { const a = mix(0.44, TAU - 0.44, u), q = near(a), S = Math.sin(q), C = Math.cos(q), r0 = 0.082 + 0.012 * Math.abs(S), y0 = n.y + 0.006 + 0.016 * ramp(0.4, -0.8, C), top: P3 = [S * (r0 + 0.02), y0 + 0.056, n.z + 0.002 + C * (r0 + 0.016)], ins: P3 = [S * r0, y0 - 0.02, n.z + 0.004 + C * r0], tip = bell(0.6, 0.26, Math.abs(q)), end = T.at(q, 0.09 + 0.15 * tip, 0.032 + 0.005 * Math.sin(q * 5)); if (v < 0.36) return [0, 1, 2].map((i) => mix(ins[i], top[i], Math.sin(v / 0.36 * PI / 2))) as P3; const k = (v - 0.36) / 0.64, e = Math.sin(k * PI / 2) ** 0.9, h = 0.013 * Math.sin(k * PI); return [mix(top[0], end[0], e) + S * h, mix(top[1], end[1], k ** 1.3) + h * 0.5, mix(top[2], end[2], e) + C * h]; };
    drape(f, hide, { u: 70, v: 18, lining: 0.006, at: col, keep: () => 1, weigh: (_p, _u, v) => { const w = 0.5 * ramp(0.75, 0.1, v); return [['neck_01', w], ['spine_03', 1 - w]]; }, tone: (u, v) => 0.76 + 0.34 * n2(u * 26, v * 6, 4) + 0.3 * bell(0.97, 0.03, v) + 0.2 * bell(0.36, 0.05, v) }, lining); }
  const wrap = (mat: THREE.Material, y: number, R: number, tw: number, th: number, seed: number, tip: number) => drape(f, mat, { u: 60, v: 14, loop: true, at: (u, v) => { const a = u * TAU + PI, b = -v * TAU, C = Math.cos(a), w = tw * (0.84 + 0.3 * n2(u * 7, seed, 3)), t = th * (0.8 + 0.4 * n2(u * 9 + 3, seed, 5)), rough = 0.0035 * Math.sin(b * 4 + a * 4 + seed) + 0.0022 * Math.sin(b * 8 - a * 5), r = R + Math.cos(b) * (t + rough) + (C > 0 ? 0.008 * C * tip * tip : 0), h = Math.sin(b) * (w + rough); return [Math.sin(a) * r * 1.03, y + h - 0.034 * tip * (0.5 + 0.5 * C) ** 2 + 0.004 * Math.sin(a * 2 + seed) - 0.35 * Math.cos(b) * t, n.z + 0.007 + C * r]; }, keep: () => 1, tone: (u, v) => 0.66 + 0.4 * n2(u * 26, v * 9 + seed, 7), weigh: () => [['neck_01', 0.55], ['spine_03', 0.45]] });
  wrap(red, n.y + 0.022, 0.066, 0.019, 0.011, 2, 1.0); wrap(red, n.y + 0.002, 0.078, 0.02, 0.013, 6, 1.5); wrap(red, n.y - 0.012, 0.094, 0.026, 0.014, 9, 2.3);

  /* ── 가슴끈: 왼어깨에서 오른허리로. 푸른 불빛이 도는 구리 관측기 ── */
  { const PATH: Array<[number, number]> = [[1.0, 0.13], [0.74, 0.26], [0.44, 0.38], [0.08, 0.5], [-0.36, 0.63], [-0.85, 0.74], [-1.5, 0.82], [-2.3, 0.74], [-3.0, 0.56], [-3.7, 0.38], [-4.3, 0.24], [1.0 - TAU, 0.13]]; band(f, T, dark, PATH, -0.064, 0.036, 120); band(f, T, belt, PATH, -0.053, 0.041, 120);
    const on = (t: number, up: number, roll = 0): THREE.Matrix4 => { const i = Math.min(PATH.length - 2, Math.floor(t)), k = t - i, L = (d: number): [number, number] => [mix(PATH[i][0], PATH[i + 1][0], k + d), mix(PATH[i][1], PATH[i + 1][1], k + d)], c = V(T.at(...L(0), up)), z = V(T.out(...L(0))).normalize(), y = V(T.at(...L(-0.06), up)).sub(c).normalize(), x = y.clone().cross(z).normalize(); y.crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(c).multiply(new THREE.Matrix4().makeRotationZ(roll)); };
    buckle(on(4.2, 0.048), 0.06, 0.05, 'spine_02'); for (let i = 0; i < 4; i++) f.part(ball(0.0034, 0.0034, 0.002, 7), dark, 'spine_02', on(3.72 + i * 0.1, 0.0455));
    const X = on(2.62, 0.046), Y = (p: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(p, r)), disc = (p: P2[], k = 30) => turn(p, k, 0.6).rotateX(PI / 2); f.part(disc([[0, 0.012], [0.046, 0.012], [0.051, 0.007], [0.052, -0.006]]), edge, 'spine_03', X); f.part(disc([[0.028, 0.012], [0.03, 0.021], [0.036, 0.024], [0.042, 0.021], [0.045, 0.012]]), copper, 'spine_03', X); f.part(disc([[0, 0.0235], [0.01, 0.022], [0.021, 0.018], [0.027, 0.0135]], 22), volt, 'spine_03', X); f.part(ring(0.0285, 0.0026, 28), pin, 'spine_03', Y([0, 0, 0.0195]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; stud(Y([Math.cos(a) * 0.0475, Math.sin(a) * 0.0475, 0.0105]), 'spine_03', 0.0036); } for (const s of [1, -1]) f.part(soft(0.03, 0.014, 0.012, 0.003), copper, 'spine_03', Y([0, s * 0.055, 0.002])); f.part(turn([[0.005, -0.008], [0.008, -0.006], [0.008, 0.006], [0.005, 0.008]], 10).rotateZ(PI / 2), pin, 'spine_03', Y([0.056, 0, 0.005])); }

  /* ── 허리: 띠와 주머니, 사슬로 매단 관측 일지 ── */
  { const lap = (a: number) => 0.01 + 0.03 * ramp(slit(0.88) - 0.05, slit(0.88) + 0.1, Math.abs(near(a))), sash = (mat: THREE.Material, v0: number, v1: number, more: number) => drape(f, mat, { u: 96, v: 6, loop: true, lining: 0.004, at: (u, v) => T.at(u * TAU + PI, mix(v0, v1, v), lap(u * TAU + PI) + more + 0.004 * Math.sin(v * PI)), out: (u, v) => T.out(u * TAU + PI, mix(v0, v1, v)), keep: () => 1, tone: (u, v) => 0.8 + 0.3 * n2(u * 50, v * 4, 8), weigh: () => [['pelvis', 0.6], ['spine_01', 0.4]] });
    sash(dark, 0.846, 0.912, 0); sash(belt, 0.853, 0.905, 0.003); const p = T.at(0.02, 0.879, 0.024); buckle(M(p), 0.058, 0.05, 'pelvis', copper); } // 겉옷까지 함께 졸라맨다
  for (const [a, w, h] of [[-0.95, 0.07, 0.085], [2.3, 0.085, 0.1]] as const) { const X = stick(B, a, 0.0, 0.122); f.part(slab([w * 0.92, w], h, [0.038, 0.044]), belt, 'pelvis', X); f.part(slab([w * 1.07, w * 1.05], h * 0.42, [0.047, 0.045]), dark, 'pelvis', X.clone().multiply(M([0, h * 0.33, 0.001]))); stud(X.clone().multiply(M([0, h * 0.2, 0.024])), 'pelvis', 0.0066); }
  { const X = stick(B, 1.0, -0.06, 0.13, 0.08), y = (p: P3) => X.clone().multiply(M(p)); f.part(soft(0.092, 0.122, 0.026, 0.002), page, 'pelvis', y([0.004, 0, 0])); for (const s of [1, -1]) f.part(soft(0.1, 0.132, 0.006, 0.002), belt, 'pelvis', y([0, 0, s * 0.0155])); f.part(soft(0.01, 0.132, 0.036, 0.004), dark, 'pelvis', y([-0.048, 0, 0])); for (const s of [1, -1]) f.part(soft(0.016, 0.016, 0.039, 0.002), copper, 'pelvis', y([0.043, s * 0.058, 0])); f.part(soft(0.104, 0.014, 0.039, 0.002), dark, 'pelvis', y([0, 0.01, 0])); f.part(ring(0.017, 0.003, 18), pin, 'pelvis', y([0, 0, 0.0195])); f.part(soft(0.012, 0.05, 0.007, 0.002), dark, 'pelvis', y([0, 0.085, 0])); }

  /* ── 등: 접이 피뢰침 셋을 꽂은 가죽 통 ── */
  { // 등의 겉면에서 두 점을 찾아 그 사이에 바싹 붙인다. 통 전체가 등 가운데의 무게를 그대로 따라 숙여도 뜨거나 박히지 않는다
    const back = (x: number, y: number) => { let b = { d: 9, a: 0, v: 0 }; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 50; j++) { const a = PI + (i / 20 - 1) * 1.1, v = 0.15 + j / 50 * 0.75, p = C2(a, v), d = Math.hypot(p[0] - x, p[1] - y); if (d < b.d) b = { d, a, v }; } return b; };
    const lo = back(0.035, 1.05), hi = back(-0.075, 1.29), mid = back(-0.02, 1.17), P0 = V(C2(lo.a, lo.v)), P1 = V(C2(hi.a, hi.v)), PM = V(C2(mid.a, mid.v)), Yx = P1.clone().sub(P0).normalize(), Zx = V(T.out(mid.a, mid.v)); Zx.addScaledVector(Yx, -Zx.dot(Yx)).normalize(); const Xx = Yx.clone().cross(Zx), sag = PM.clone().sub(P0).dot(Zx), X = new THREE.Matrix4().makeBasis(Xx, Yx, Zx).setPosition(P0.clone().addScaledVector(Zx, Math.max(0, sag) + 0.017).addScaledVector(Yx, -0.03));
    const its = itemsOf(f), m0 = f.mark(), on = (y: number) => { const q = back(mix(0.035, -0.075, (y - 1.05) / 0.24), y), l = T.on(q.a, q.v).filter(([b]) => !b.startsWith('clav')), all = l.reduce((n, o) => n + o[1], 0); return l.map(([b, w]): [number, number] => [g.id(b), Math.round(w / all * 255)]); }, band = Array.from({ length: 25 }, (_, i) => on(1.0 + i * 0.015));
    f.part(slab([0.11, 0.12], 0.3, [0.05, 0.056], 0.5), belt, 'spine_02', X.clone().multiply(M([0, 0.19, 0]))); for (const y of [0.07, 0.31]) f.part(slab([0.127, 0.127], 0.026, [0.063, 0.063], 0.5), dark, 'spine_02', X.clone().multiply(M([0, y, 0]))); const m1 = f.mark(), O = new THREE.Vector3().setFromMatrixPosition(X); for (let i = 0; i < 3; i++) for (const [k, [c, geo]] of SHUT.entries()) f.part(k ? geo() : turn([[0.009, 0.25], [0.009, 0.47]], 10), c === 0xd08a52 ? pin : copper, 'spine_02', X.clone().multiply(M([(i - 1) * 0.036, 0.05 + 0.03 * (i % 2), 0.006 * (i % 2)], [0, 0, (1 - i) * 0.035])));
    // 가죽은 높이마다 그 자리의 등을 따라 휘고, 막대는 입구의 등에 곧게 매인다 (통 속의 안 보이는 대는 짓지 않는다)
    for (const [n, o] of its.slice(m0).entries()) { const P = o.geo.attributes.position, I = o.geo.attributes.skinIndex as THREE.BufferAttribute, W = (o.geo.attributes.skinWeight as THREE.BufferAttribute).array as Uint8Array; for (let i = 0; i < I.count; i++) { const l = band[n >= m1 - m0 ? 20 : Math.min(20, Math.max(0, Math.round((O.y - 1.0 + ((P.getX(i) - O.x) * Yx.x + (P.getY(i) - O.y) * Yx.y + (P.getZ(i) - O.z) * Yx.z) * Yx.y) / 0.015)))]; for (let c = 0; c < 4; c++) { I.setComponent(i, c, l[c]?.[0] ?? 0); W[i * 4 + c] = l[c]?.[1] ?? 0; } } } }

  /* ── 팔다리 (왼쪽을 짓고 비춘다) ── */
  const mk = f.mark(), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len, up = -PI / 2 * K.arm.mean, cw: Array<[number, number]> = [[g.id('clavicle_l'), 0.35], [g.id('upperarm_l'), 0.65]];
  cover(f, hide, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: -0.005, l1: AL + FL - 0.045, u: 24, v: 42, top: 'clavicle_l', ease: (l, a) => 0.016 + 1.4 * fold(AL, AL + FL)(l, a) + 0.006 * ramp(AL + FL - 0.12, AL + FL - 0.05, l), tone: (u, v) => 0.74 + 0.38 * n2(u * 16, v * 22, 5) });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.5, u: 24, v: 40, ease: (l, a) => 0.012 + 1.5 * fold(TL, TL + SL * 0.6)(l, a) - 0.012 * ramp(0.1, -0.02, l), tone: (u, v) => 0.74 + 0.4 * n2(u * 16, v * 26, 7) });
  // 어깨판: 대갈못 박힌 구리 두 겹. 위는 둥글고 넓다
  const SA: Axis = { ...K.arm, rad: (t, l) => Math.min(K.arm.rad(t, l), mix(0.08, 0.064, ramp(0, 0.09, l))), weigh: () => cw }, TR = { w: 0.006, h: 0.0026, mat: edge }, dome = (i: number, z = 1) => { const a = 0.006 + i * 0.08 * z, b = a + (i ? 0.086 : 0.112) * z; return { a, b, w: (0.122 - 0.012 * i) * z, f: (s: number, l: number) => (0.038 - 0.012 * i) * Math.sin(PI * Math.min(1, Math.max(0, (l - a + 0.05) / (b - a + 0.075)))) * Math.cos(Math.min(1, Math.abs(s - up) / (0.18 * z)) * PI / 2) }; }, gapOf = (i: number) => 0.036 - i * 0.006;
  const seat = (w: Array<[number, number]>) => { const q = itemsOf(f)[itemsOf(f).length - 1].geo, I = q.attributes.skinIndex, W = q.attributes.skinWeight; for (let i = 0; i < I.count; i++) { I.setXYZW(i, w[0][0], w[1][0], 0, 0); W.setXYZW(i, w[0][1], w[1][1], 0, 0); } }; // 못도 판과 같은 뼈를 따라간다
  for (let i = 1; i >= 0; i--) { const D = dome(i, 1.04), { a, b, w } = D; f.plate({ on: SA, mat: copper, th: 0.012, bev: 0.004, gap: gapOf(i), cell: 0.014, bulge: D.f, trim: TR, out: ([[0, b], [w * 0.52, b - 0.003], [w * 0.93, b - 0.014], [w, a + 0.04], [w * 0.8, a + 0.012], [w * 0.4, a], [0, a - 0.004], [-w * 0.4, a], [-w * 0.8, a + 0.012], [-w, a + 0.04], [-w * 0.93, b - 0.014], [-w * 0.52, b - 0.003]] as P2[]).map(([s, l]): P2 => [s + up, l]) }); for (const q of [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72]) { const s = q * w, l = b - 0.015 - 0.009 * q * q; stud(stick({ ...SA, rad: (t, y) => SA.rad(t, y) + gapOf(i) + 0.0125 + D.f(t * SA.mean, y) }, (s + up) / SA.mean, l, 0), 'upperarm_l', 0.0046); seat(cw); } }
  // 접어 올린 소맷부리와 죔쇠 띠
  const fm = PI * K.fore.mean; f.plate({ on: K.fore, mat: belt, bone: 'lowerarm_l', th: 0.009, gap: 0.024, cell: 0.02, trim: { w: 0.004, h: 0.0018, mat: dark }, out: [[-fm, FL * 0.66], [fm, FL * 0.66], [fm, FL - 0.03], [-fm, FL - 0.03]] }); for (const l of [FL * 0.3, FL * 0.44]) { f.plate({ on: K.fore, mat: dark, bone: 'lowerarm_l', th: 0.005, gap: 0.022, bev: 0.0015, cell: 0.03, out: [[-fm, l - 0.009], [fm, l - 0.009], [fm, l + 0.009], [-fm, l + 0.009]] }); f.part(slab([0.022, 0.022], 0.022, [0.007, 0.007]), copper, 'lowerarm_l', stick(K.fore, -PI / 2, l, 0.03)); }
  K.hand({ mat: dark, knuckle: belt, k: 1.02 });
  { const on = K.shin, L = SL; drape(f, hide, { u: 26, v: 24, loop: true, lining: 0.006, at: (u, v) => { const a = u * TAU, l = mix(0.05, L + 0.03, v); return spot(on, a, l, 0.015 + 0.012 * ramp(0.12, 0.0, v) + 0.0035 * Math.sin(a * 2 + v * 17) * ramp(0.1, 0.3, v) + 0.004 * bell(0.82, 0.06, v) * Math.sin(v * 90)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.72 + 0.35 * n2(u * 14, v * 18, 9), weigh: () => [['calf_l', 1]] }, belt);
    for (const l of [0.12, 0.25]) { f.plate({ on, mat: belt, bone: 'calf_l', th: 0.006, gap: 0.023, bev: 0.0015, cell: 0.03, out: [[-PI * on.mean, l - 0.011], [PI * on.mean, l - 0.011], [PI * on.mean, l + 0.011], [-PI * on.mean, l + 0.011]] }); f.part(slab([0.028, 0.028], 0.028, [0.007, 0.007]), copper, 'calf_l', stick(on, PI / 2, l, 0.033)); } }
  K.boot({ mat: hide, second: dark, sole: dark, k: 1.05, shaft: 0.13 }); f.mirror(mk);
}

/* ───────────── 세운 피뢰침 (irmafx.ts 와 귀환이 함께 쓴다) ───────────── */
/** 세운 피뢰침: 다리 셋, 구리 대, 줄 감는 자리, 둥근 꼭지와 뾰족한 끝 셋 (키 1) */
export const standRod = (): THREE.BufferGeometry => { const L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], rod = (p: Array<[number, number]>, k = 14) => turn(p, k, 0.5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5, C = Math.cos(a), N = Math.sin(a); L.push([0x5a5854, sweep([[C * 0.02, 0.27, N * 0.02], [C * 0.1, 0.17, N * 0.1], [C * 0.2, 0.0, N * 0.2]], [[0.016, 0.016], [0.014, 0.014], [0.011, 0.011]], { seg: 8 })], [0x8a5430, ball(0.026, 0.014, 0.026, 10), M([C * 0.2, 0.008, N * 0.2])]); }
  L.push([0xa9673a, rod([[0.001, 0.0], [0.012, 0.02], [0.022, 0.1], [0.022, 0.84], [0.001, 0.845]])], [0x8a5430, rod([[0.022, 0.235], [0.046, 0.245], [0.046, 0.275], [0.022, 0.285]])], [0x8a5430, rod([[0.022, 0.765], [0.04, 0.77], [0.04, 0.785], [0.022, 0.79]])]);
  L.push([0xd08a52, ball(0.055, 0.055, 0.055, 16), M([0, 0.855, 0])], [0xe8b484, rod([[0.03, 0.895], [0.02, 0.92], [0.001, 1]])]); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, C = Math.cos(a), N = Math.sin(a); L.push([0xc27a42, sweep([[C * 0.045, 0.86, N * 0.045], [C * 0.095, 0.89, N * 0.095], [C * 0.11, 0.965, N * 0.11]], [[0.011, 0.011], [0.009, 0.009], [0.001, 0.001]], { seg: 8 })]); } return dye(L); };

/* ───────────── 전기총 ───────────── */
/** 오른손이 쥔 데가 0, 앞이 +z. 개머리 끝 -0.4, 끝의 구슬 0.97 */
const GUN = { wood: 0x4a2e1c, copper: 0xa9653c, dark: 0x2c2622, iron: 0x67696a, brass: 0xc48a58 }, TIP: P3 = [0, 0.05, 0.965];
const gunBody = once(() => { const L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], rod = (p: P2[], k = 16) => turn(p.map(([z, r]): P2 => [r, z]), k, 0.5).rotateX(PI / 2), put = (c: number, q: THREE.BufferGeometry, x?: THREE.Matrix4) => L.push([c, q, x]), axis = M([0, 0.05, 0]);
  // 가는 나무 개머리와 쇠 밑판
  put(GUN.wood, sweep([[0, 0.022, 0.1], [0, 0.005, -0.01], [0, -0.008, -0.09], [0, -0.026, -0.22], [0, -0.048, -0.37]], [[0.022, 0.029], [0.018, 0.023], [0.02, 0.03], [0.023, 0.048], [0.023, 0.06]], { seg: 16, up: [0, 1, 0], sec: OCT, crease: 0.7 })); put(GUN.copper, sweep([[0, -0.046, -0.365], [0, -0.05, -0.4]], [[0.026, 0.064], [0.024, 0.062]], { seg: 2, up: [0, 1, 0], sec: OCT, crease: 0.4 })); put(GUN.brass, soft(0.05, 0.014, 0.1, 0.004), M([0, -0.018, -0.235], [0.14, 0, 0]));
  // 몸통과 방아쇠
  put(GUN.dark, soft(0.05, 0.07, 0.19, 0.011), M([0, 0.042, 0.12])); put(GUN.copper, soft(0.056, 0.026, 0.14, 0.007), M([0, 0.056, 0.12])); put(GUN.dark, sweep([[0, 0.01, 0.085], [0, -0.03, 0.078], [0, -0.036, 0.046], [0, -0.012, 0.024]], [[0.005, 0.0026]], { seg: 12, sec: OCT })); put(GUN.brass, sweep([[0, 0.01, 0.058], [0, -0.008, 0.062], [0, -0.02, 0.054]], [[0.0033, 0.0033], [0.0025, 0.0025]], { seg: 6 }));
  // 번개를 담는 유리병: 위아래 마개와 살 셋 (속의 빛은 glow 가 그린다)
  for (const [y, r] of [[-0.022, 0.026], [-0.115, 0.03]] as P2[]) put(GUN.copper, turn([[0.002, y - 0.009], [r, y - 0.008], [r + 0.003, y], [r, y + 0.008], [0.002, y + 0.009]], 16), M([0, 0, 0.165])); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; put(GUN.brass, sweep([[Math.cos(a) * 0.027, -0.11, 0.165 + Math.sin(a) * 0.027], [Math.cos(a) * 0.03, -0.068, 0.165 + Math.sin(a) * 0.03], [Math.cos(a) * 0.026, -0.024, 0.165 + Math.sin(a) * 0.026]], [[0.0032, 0.0032]], { seg: 6 })); }
  // 구리 줄을 감은 총열: 뒤는 굵게, 앞은 성기게 감았다
  put(GUN.iron, rod([[0.2, 0.021], [0.9, 0.0165]], 14), axis); put(GUN.copper, rod(Array.from({ length: 35 }, (_, i): P2 => [0.225 + i * 0.0076, i % 2 ? 0.039 : 0.0345]), 18), axis); put(0xb87340, rod(Array.from({ length: 21 }, (_, i): P2 => [0.56 + i * 0.0078, i % 2 ? 0.029 : 0.0245]), 16), axis); for (const [z, r, w] of [[0.212, 0.046, 0.016], [0.35, 0.046, 0.01], [0.495, 0.046, 0.016], [0.55, 0.036, 0.012], [0.725, 0.034, 0.012]]) put(GUN.dark, rod([[z - w, r * 0.8], [z - w * 0.7, r], [z + w * 0.7, r], [z + w, r * 0.8]], 18), axis);
  put(GUN.wood, sweep([[0, 0.002, 0.3], [0, -0.006, 0.34], [0, -0.006, 0.46], [0, 0.002, 0.5]], [[0.014, 0.012], [0.021, 0.019], [0.02, 0.018], [0.013, 0.011]], { seg: 10, sec: OCT, up: [0, 1, 0], crease: 0.7 }));
  // 앞끝: 층층의 구리 접시 셋과 구슬
  for (const [z, r] of [[0.79, 0.034], [0.825, 0.03], [0.86, 0.026]] as P2[]) put(GUN.copper, rod([[z - 0.009, 0.018], [z - 0.004, r], [z + 0.004, r], [z + 0.009, 0.018]], 18), axis); put(GUN.brass, rod([[0.895, 0.016], [0.905, 0.024], [0.92, 0.026], [0.925, 0.018]], 16), axis); put(0xc98350, ball(0.036, 0.036, 0.036, 18), M(TIP));
  // 가늠자: 접었다 펴는 작은 눈금판
  put(GUN.brass, soft(0.024, 0.03, 0.006, 0.002), M([0, 0.103, 0.215])); put(GUN.brass, ring(0.011, 0.0025, 18), M([0, 0.126, 0.215])); put(GUN.brass, soft(0.005, 0.022, 0.012, 0.0015), M([0, 0.094, 0.72])); return dye(L); });
/** 유리병 속의 빛과 줄 사이로 새는 빛 */
const gunGlow = once(() => dye([[0xffffff, turn([[0.001, -0.108], [0.019, -0.103], [0.023, -0.068], [0.018, -0.033], [0.001, -0.029]], 14), M([0, 0, 0.165])], ...[0.28, 0.42].map((z): [number, THREE.BufferGeometry, THREE.Matrix4] => [0xffffff, turn([[0.038, -0.005], [0.0412, -0.0035], [0.0412, 0.0035], [0.038, 0.005]], 18, 0.5).rotateX(PI / 2), M([0, 0.05, z])])]));
/** 구슬을 감싼 불꽃 */
const gunOrb = once(() => dye([[0xffffff, ball(0.0385, 0.0385, 0.0385, 14)]]));
/** 손에 든 접이 피뢰침 · 펼친 관측 일지와 연필 */
const shut = once(() => dye(SHUT.map(([c, q]): [number, THREE.BufferGeometry] => [c, q()])));
const book = once(() => dye([[0x4b3222, soft(0.15, 0.008, 0.2, 0.003), M([0.078, 0, 0], [0, 0, 0.14])], [0x4b3222, soft(0.15, 0.008, 0.2, 0.003), M([-0.078, 0, 0], [0, 0, -0.14])], [0xd8cba8, soft(0.138, 0.014, 0.186, 0.004), M([0.072, 0.011, 0], [0, 0, 0.14])], [0xd8cba8, soft(0.138, 0.014, 0.186, 0.004), M([-0.072, 0.011, 0], [0, 0, -0.14])], ...Array.from({ length: 10 }, (_, i): [number, THREE.BufferGeometry, THREE.Matrix4] => [0x5a4a38, soft(0.1 - 0.03 * rnd(i), 0.0016, 0.005, 0.0005), M([(i % 2 ? 1 : -1) * 0.072, 0.0195, -0.066 + Math.floor(i / 2) * 0.032], [0, 0, (i % 2 ? 1 : -1) * 0.14])])]));

/** 선 자세: 총을 오른쪽에 세워 비껴 들고, 왼손은 허리띠의 일지에 얹는다 */
const STAND = REST([-0.315, 1.0, 0.13], [-0.3, 0.92, 0.22], [0.25, -0.15, 0.95], 0), HIP: [P3, P3, P3] = [[0.25, 1.0, 0.11], [-0.35, -0.72, 0.5], [-0.8, 0.1, -0.55]];
/** 겨눈 자세: 허리와 가슴 사이에 든다. 얼굴 앞은 비운다 */
const AIM: [P3, P3, P3] = [[-0.145, 1.2, 0.21], [0.1, 0.03, 1], [0.04, 1, 0]];
const LW = new THREE.Vector3();
const coilGear = poleGear({
  right: { at: [0, -0.004, -0.018], f: [0.05, -0.16, 1], n: [1, 0, -0.05] }, left: { at: [0.002, -0.022, 0.39], f: [-0.8, 0.16, 0.5], n: [0.1, 1, 0] },
  stand: (G, T) => { G.set([STAND[0][0], STAND[0][1] + 0.004 * Math.sin(T * 1.4), STAND[0][2]], STAND[1], STAND[2]); G.l = 0; },
  walk: (G, T, go) => G.to([-0.3, 1.01 + 0.008 * Math.sin(T * 8.4), 0.14 + 0.014 * Math.sin(T * 4.2)], [-0.3, 0.9, 0.3 + 0.03 * Math.sin(T * 8.4 + 1)], go, STAND[2], 0),
  rest: (A, T, go) => { A.put(1, [HIP[0][0], HIP[0][1] + 0.003 * Math.sin(T * 1.4), HIP[0][2]], HIP[1], HIP[2], 0.95 * (1 - go)); const s = Math.sin(T * 4.2); A.put(1, [0.27, 0.98 + 0.02 * Math.abs(s), 0.07 + 0.12 * s], [0.02, -0.78, 0.62], [-1, 0, 0.1], 0.6 * go); }, get fall() { return down; },
  build: ({ held, root, live, bin, arms }) => {
    const Wm = paint({ color: 0xffffff, kind: 'steel', metal: 0.58, rough: 0.42, freq: 50, bump: 1.1, chip: { color: 0x3a2a1e, amt: 0.14, freq: 30 } }, live), Gm = paint({ color: 0x4a8cff, kind: 'glow', glow: 1.5, pulse: 0.3 }, live), fl = flashOf(0x4f8dff, 0xeaf4ff), mz = new THREE.Object3D(); bin.push(Wm, Gm, fl);
    const put = (g: THREE.BufferGeometry, m: THREE.Material, lit = false, to: THREE.Object3D = held) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = !lit; o.frustumCulled = false; to.add(o); return o; }; put(gunBody(), Wm); put(gunGlow(), Gm, true); const tip = put(gunOrb(), Gm, true), stake = put(shut(), Wm, false, root), log = put(book(), Wm, false, root); stake.visible = log.visible = false; tip.position.set(...TIP); mz.position.set(TIP[0], TIP[1], TIP[2] + 0.03); fl.o.scale.setScalar(0.3); mz.add(fl.o); held.add(mz); root.userData.muzzle = mz;
    return ({ T, dead, fx }) => { const on = dead < 0; fl.set(on ? fx.fire ?? 0 : 0, Math.floor(T * 45) * 1.7); const v = on ? fx.volt ?? 0 : 0; tip.scale.setScalar(v > 0.02 ? 1 + 0.4 * v + 0.1 * Math.sin(T * 31) * v : 0.9);
      stake.visible = on && (fx.stake ?? 0) > 0.5; log.visible = on && (fx.log ?? 0) > 0.05; if (stake.visible || log.visible) arms.wrist(1, LW);
      if (stake.visible) { stake.position.set(LW.x - 0.03, LW.y - 0.22, LW.z + 0.07); stake.rotation.set(0.25 - 0.9 * (fx.tilt ?? 0), 0, 0.1); stake.scale.setScalar(1.05); }
      if (log.visible) { log.position.set(LW.x - 0.07, LW.y + 0.108, LW.z + 0.055); log.rotation.set(0.62, 0.12, 0); log.scale.setScalar(1.15 * ramp(0, 0.6, fx.log!)); } };
  },
});

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 버티고 쏘는 자세: 왼발을 내디디고 등을 편 채 무게를 앞발에 싣는다. a 자세 · k 반동 */
const brace = (a: number, k: number, low = 1): Bend => ({ thigh_l: [-0.34 * a * low - 0.03 * k, 0.05 * a, 0], calf_l: [0.38 * a * low + 0.06 * k, 0, 0], foot_l: [-0.04 * a * low, 0, 0], thigh_r: [0.14 * a * low + 0.04 * k, -0.2 * a, 0], calf_r: [0.24 * a * low + 0.18 * k, 0, 0], foot_r: [-0.36 * a * low - 0.16 * k, 0, 0], spine_01: [0.02 * a - 0.05 * k, -0.12 * a, 0], spine_02: [0.02 * a - 0.09 * k, -0.18 * a - 0.04 * k, 0], spine_03: [0.02 * a - 0.09 * k, -0.18 * a - 0.09 * k, 0], neck_01: [0, 0.14 * a, 0], Head: [0.04 * a - 0.06 * k, 0.32 * a + 0.04 * k, 0] });
export const SHOT_AT = 0.3;
const blastOf = (t: number, at: number, d = 0.1) => (t >= at ? Math.max(0, 1 - (t - at) / d) : 0);
/** 평타: 총을 수평으로 내려 잠깐 재고, 구슬 끝에서 번개를 놓는다. 둘째는 무릎을 더 낮춰 아래에서 올려 쏜다 */
const shot = (second: boolean): Act => play({ keys: [[0, 'idle', 0.2], [1.25, 'idle', 1.5]], hit: SHOT_AT, heat: (t) => 1 + 1.5 * bell(SHOT_AT, 0.1, t), sway: (t) => { const a = hump(0, 0.2, 0.82, 1.2, t), k = kick(t, SHOT_AT, 7); return { up: (second ? -0.085 : -0.04) * a - 0.014 * k, fwd: (second ? 0.03 : 0.06) * a - 0.09 * kick(t, SHOT_AT, 4) * ramp(1.2, 0.85, t) }; }, bend: (t) => brace(hump(0, 0.2, 0.82, 1.22, t), kick(t, SHOT_AT, 6) * (second ? 1.1 : 0.9), second ? 1.5 : 1) },
  { gun: (t, G) => { const a = hump(0, 0.19, 0.86, 1.2, t), k = kick(t, SHOT_AT, 6.5), d = second ? 0.06 : 0; G.to([AIM[0][0] + 0.01 * k, AIM[0][1] - d + 0.02 * k, AIM[0][2] - 0.08 * k], [AIM[1][0], AIM[1][1] + d + 0.26 * k, 1], a, AIM[2]); }, fx: (t) => ({ fire: blastOf(t, SHOT_AT, 0.13), volt: 1.4 * ramp(0.05, SHOT_AT, t) * ramp(0.62, SHOT_AT, t) }) });

/** 피뢰침: 등에서 접이 피뢰침을 뽑아 어깨 너머에서 앞으로 던져 꽂는다. 규칙에서 0.25초에 선다 */
export const PLANT_AT = 0.16;
const PLANT: Beat[] = [[0, [0.26, 1.35, 0.02], [0.1, 0.8, -0.3], [-0.5, 0.2, 0.8]], [0.08, [0.3, 1.7, -0.08], [0.15, 0.9, -0.3], [-0.2, 0.1, 0.95]], [PLANT_AT, [0.16, 1.5, 0.5], [0, 0.3, 0.95], [-0.2, -0.85, 0.4]], [0.3, [0.1, 1.16, 0.56], [-0.05, -0.35, 0.9], [-0.15, -0.9, -0.2]], [0.6, [0.12, 1.14, 0.52], [-0.05, -0.3, 0.9], [-0.15, -0.9, -0.2]], [0.95, [0.24, 1.0, 0.24], [0, -0.6, 0.7], [-0.8, -0.3, 0.1]]];
const plant: Act = play({ keys: [[0, 'idle', 0], [1.0, 'idle', 1]], heat: (t) => 1 + 1.0 * bell(0.25, 0.14, t), sway: (t) => { const a = hump(0, 0.07, 0.1, 0.18, t), b = hump(0.1, 0.24, 0.56, 0.94, t); return { fwd: -0.05 * a + 0.13 * b, up: -0.02 * a - 0.08 * b, yaw: 0.14 * a - 0.14 * b }; }, bend: (t) => { const a = hump(0, 0.07, 0.1, 0.18, t), b = hump(0.1, 0.24, 0.56, 0.96, t); return { thigh_l: [-0.1 * a - 0.5 * b, 0, 0], calf_l: [0.14 * a + 0.56 * b, 0, 0], foot_l: [-0.04 * a - 0.06 * b, 0, 0], thigh_r: [0.05 * a + 0.22 * b, -0.1 * b, 0], calf_r: [0.16 * a + 0.28 * b, 0, 0], foot_r: [-0.2 * a - 0.5 * b, 0, 0], spine_01: [-0.05 * a + 0.07 * b, 0.12 * a - 0.12 * b, 0], spine_02: [-0.09 * a + 0.08 * b, 0.18 * a - 0.18 * b, 0], spine_03: [-0.1 * a + 0.06 * b, 0.2 * a - 0.2 * b, 0], Head: [0.1 * a - 0.12 * b, -0.34 * a + 0.36 * b, 0] } as Bend; } },
  { hand: (t, A) => swing(A, 1, t, PLANT, 0.06, 0.32), gun: (t, G) => G.to([-0.33, 1.02, 0.02], [-0.4, 0.84, -0.14], hump(0.03, 0.22, 0.56, 0.92, t), STAND[2], 0), fx: (t) => ({ stake: t > 0.03 && t < PLANT_AT + 0.03 ? 1 : 0, tilt: ramp(0.08, PLANT_AT, t), open: hump(PLANT_AT, PLANT_AT + 0.05, 0.6, 0.85, t) }) });

/** 벼락 예고: 하늘을 가리켜 때를 재다가, 떨어질 자리를 손으로 내리긋는다 */
export const CALL_AT = 0.42;
const POINT: Beat[] = [[0, [0.27, 1.2, 0.16], [0, 0.4, 0.9], [-0.6, 0.2, 0.7]], [0.16, [0.3, 1.88, 0.12], [0.06, 1, 0.05], [-0.1, 0, 1]], [0.3, [0.3, 1.92, 0.1], [0.06, 1, 0], [-0.1, 0, 1]], [CALL_AT, [0.2, 1.46, 0.5], [0, -0.1, 1], [-0.25, -0.9, 0.1]], [0.78, [0.18, 1.4, 0.54], [0, -0.16, 1], [-0.25, -0.9, 0.1]], [1.15, [0.25, 1.0, 0.22], [0, -0.6, 0.7], [-0.8, -0.3, 0.1]]];
const call: Act = play({ keys: [[0, 'idle', 0], [1.2, 'idle', 1]], heat: (t) => 1 + 1.3 * bell(0.26, 0.16, t), sway: (t) => { const a = hump(0, 0.16, 0.3, CALL_AT, t), b = hump(0.3, CALL_AT, 0.76, 1.12, t); return { up: 0.015 * a - 0.04 * b, fwd: -0.03 * a + 0.08 * b, yaw: -0.06 * b }; }, bend: (t) => { const a = hump(0, 0.16, 0.3, CALL_AT, t), b = hump(0.3, CALL_AT, 0.76, 1.14, t); return { thigh_l: [-0.06 * a - 0.28 * b, 0, 0], calf_l: [0.06 * a + 0.3 * b, 0, 0], foot_l: [-0.02 * b, 0, 0], thigh_r: [0.03 * a + 0.13 * b, -0.1 * b, 0], calf_r: [0.05 * a + 0.16 * b, 0, 0], foot_r: [-0.08 * a - 0.28 * b, 0, 0], spine_01: [-0.04 * a + 0.02 * b, 0.06 * a - 0.08 * b, 0], spine_02: [-0.08 * a + 0.02 * b, 0.08 * a - 0.12 * b, 0], spine_03: [-0.1 * a + 0.02 * b, 0.1 * a - 0.12 * b, 0], neck_01: [-0.1 * a, -0.04 * a, 0], Head: [-0.26 * a - 0.02 * b, -0.14 * a + 0.28 * b, 0] } as Bend; } },
  { hand: (t, A) => swing(A, 1, t, POINT, 0.1, 0.34), gun: (t, G) => G.to([-0.34, 1.04, 0.08], [-0.22, 0.95, 0.16], hump(0, 0.16, 0.8, 1.1, t), STAND[2], 0), fx: (t) => ({ volt: hump(0.05, 0.26, 0.34, 0.6, t) }) });

/** 방전: 총을 곧게 세워 들었다가 개머리로 땅을 내리친다. 0.2초에 피뢰침들이 터진다 */
export const SURGE_AT = 0.2;
const POUND: Turn[] = [[0, STAND[0], STAND[1], STAND[2], 0], [0.1, [-0.13, 1.16, 0.3], [0.03, 1, 0.02], [0, 0, 1], 1, 1, 0.02], [SURGE_AT, [-0.12, 0.5, 0.36], [0.03, 1, 0.06], [0, 0, 1], 1, 1, 0.02], [0.62, [-0.12, 0.48, 0.36], [0.03, 1, 0.1], [0, 0, 1], 1, 1, 0.02], [1.1, STAND[0], STAND[1], STAND[2], 0]];
const surge: Act = play({ keys: [[0, 'idle', 0], [1.15, 'idle', 1]], heat: (t) => 1 + 2.0 * bell(SURGE_AT + 0.05, 0.16, t), sway: (t) => { const a = hump(0, 0.09, 0.12, SURGE_AT, t), b = hump(0.11, SURGE_AT, 0.62, 1.06, t); return { up: 0.02 * a - 0.2 * b - 0.02 * kick(t, SURGE_AT, 9), fwd: 0.02 * b }; }, bend: (t) => { const a = hump(0, 0.09, 0.12, SURGE_AT, t), b = hump(0.11, SURGE_AT, 0.62, 1.08, t); return { thigh_l: [-0.06 * a - 0.84 * b, 0.1 * b, -0.06 * b], calf_l: [0.06 * a + 1.06 * b, 0, 0], foot_l: [-0.22 * b, 0, 0], thigh_r: [-0.3 * b, -0.14 * b, 0.06 * b], calf_r: [1.0 * b, 0, 0], foot_r: [-0.6 * b, 0, 0], spine_01: [-0.04 * a + 0.1 * b, 0, 0], spine_02: [-0.06 * a + 0.09 * b, 0, 0], spine_03: [-0.08 * a + 0.05 * b, 0, 0], neck_01: [-0.08 * b, 0, 0], Head: [-0.06 * a - 0.14 * b, 0.08 * b, 0] } as Bend; } },
  { gun: (t, G) => lead(t, G, POUND, 0.05, 0.4), fx: (t) => ({ volt: 1.6 * hump(0.05, SURGE_AT, 0.5, 0.9, t), fire: blastOf(t, SURGE_AT, 0.16), free: 0 }) });

/** 하늘이 고른 자리: 총을 하늘로 곧게 밀어 올려 번개를 놓고, 왼팔을 벌린 채 구름을 올려다본다 */
export const SKY_AT = 0.4;
const RAISE: Turn[] = [[0, STAND[0], STAND[1], STAND[2], 0], [0.16, [-0.3, 0.94, 0.16], [-0.14, 0.97, 0.12], [0.3, -0.1, 0.95], 0], [SKY_AT, [-0.42, 1.55, 0.08], [-0.1, 1, 0.06], [0.3, 0, 0.95], 0], [1.25, [-0.43, 1.6, 0.05], [-0.1, 1, 0.0], [0.3, 0, 0.95], 0], [1.8, STAND[0], STAND[1], STAND[2], 0]];
const ARMS: Beat[] = [[0.02, [0.25, 1.06, 0.14], [0, -0.3, 0.9], [-0.8, 0, 0.3]], [0.18, [0.2, 1.1, 0.3], [-0.3, 0.1, 0.9], [-0.4, 0.8, 0.2]], [SKY_AT + 0.04, [0.56, 1.5, 0.16], [0.82, 0.45, 0.2], [0, 0.55, 0.8]], [1.25, [0.56, 1.56, 0.1], [0.8, 0.52, 0.12], [0, 0.5, 0.85]], [1.75, [0.25, 1.04, 0.14], [-0.2, -0.5, 0.7], [-0.8, 0, -0.3]]];
const sky: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.85, 'idle', 1.6]], heat: (t) => 1.1 + 2.4 * ramp(0.1, SKY_AT, t) * ramp(1.6, 0.9, t), sway: (t) => { const a = hump(0, 0.16, 0.2, SKY_AT, t), b = hump(0.2, SKY_AT, 1.25, 1.78, t); return { up: -0.08 * a + 0.02 * b, fwd: -0.05 * b }; }, bend: (t) => { const a = hump(0, 0.16, 0.2, SKY_AT, t), b = hump(0.2, SKY_AT, 1.25, 1.8, t); return { thigh_l: [-0.34 * a - 0.14 * b, 0.1 * b, -0.07 * b], calf_l: [0.5 * a + 0.1 * b, 0, 0], foot_l: [-0.16 * a, 0, 0], thigh_r: [-0.3 * a + 0.1 * b, -0.12 * b, 0.07 * b], calf_r: [0.5 * a + 0.06 * b, 0, 0], foot_r: [-0.2 * a - 0.12 * b, 0, 0], spine_01: [0.06 * a - 0.05 * b, 0, 0], spine_02: [0.06 * a - 0.1 * b, 0, 0], spine_03: [0.04 * a - 0.12 * b, 0, 0], neck_01: [-0.12 * b, 0, 0], Head: [-0.04 * a - 0.28 * b, 0.05 * b, 0] } as Bend; } },
  { gun: (t, G) => lead(t, G, RAISE, 0.06, 0.45), hand: (t, A) => swing(A, 1, t, ARMS, 0.1, 0.34), fx: (t) => ({ fire: blastOf(t, SKY_AT, 0.3), volt: 1.8 * hump(0.1, SKY_AT, 1.3, 1.7, t), open: hump(0.2, 0.34, 1.35, 1.65, t) }) });

/** 쓰러짐: 가슴을 맞고 총을 지팡이 삼아 짚으며 무릎을 꿇었다가, 고개를 떨구고 옆으로 눕는다 */
const down: Act = { keys: [[0, 'hit', 0.05], [0.2, 'hit', 0.22], [0.5, 'kneel', 0.66], [0.68, 'kneel', 0.7], [1.72, 'death', 1.9], [2.7, 'death', 2.4]], heat: (t) => 1.1 - ramp(0.5, 1.8, t), sway: (t) => ({ fwd: -0.05 * hump(0.05, 0.15, 0.25, 0.5, t), up: 0.3 * hump(0.68, 1.06, 1.26, 1.68, t) }), bend: (t) => { const s = hump(0.38, 0.6, 0.72, 1.3, t); return { spine_01: [0.06 * s, 0, 0], spine_02: [0.1 * s, 0, 0.03 * s], neck_01: [0.12 * s, 0, 0], Head: [0.22 * s, 0, 0] } as Bend; } };
play(down, { gun: (t, G) => { G.to([-0.2, 0.62, 0.42], [0.02, 0.99, 0.1], hump(0.2, 0.55, 1.0, 1.2, t), [0, -0.08, 1], 0); const d = ramp(1.0, 1.52, t); G.to([-0.42, 0.075, 0.1], [-0.25, 0.012, 0.97], d, [1, 0.06, 0.2], 0, 0); const s = down.sway!(t); G.p.y -= (s.up ?? 0) * d; G.p.z -= (s.fwd ?? 0) * d; } });

/** 자락의 윗줄: 둘레 a0~a1 (앞 0, 왼쪽 +). up 은 몸에서 더 뜬 정도 */
const skirt = (a0: number, a1: number, n: number, up = 0): P3[] => fromLeft(Array.from({ length: n }, (_, i): P3 => { const a = mix(a0, a1, i / (n - 1)); return [Math.sin(a) * (0.198 + up), 0.96 + 1.2 * up, -0.004 + Math.cos(a) * ((Math.cos(a) > 0 ? 0.17 : 0.176) + up)]; }));
export const irmaMoves: Moves = {
  // 서두르지 않는 노학자의 걸음: 보폭은 짧고 등은 곧다. 고개는 거의 흔들리지 않는다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.62, heft: 0.4, lean: 0.02, poise: 0.9, gear: coilGear,
  gait: (ph) => { const s = Math.sin(ph * TAU), d = 0.5 + 0.5 * Math.cos(ph * TAU * 2); return { up: 0.008 * d, bend: { pelvis: [0, 0.05 * s, 0.02 * s], spine_01: [-0.04, -0.02 * s, -0.015 * s], spine_02: [-0.05, -0.02 * s, 0], spine_03: [-0.05, 0.04 * s, 0], Head: [0, -0.03 * s, 0] } }; },
  attacks: [shot(false), shot(true)], casts: { mech_irma: plant, ir_bolt: call, ir_burst: surge, ult: sky }, death: down,
  clothLooks: [{ color: 0x33261d, kind: 'hide', rough: 0.62, freq: 60, bump: 1.2, chip: { color: 0x5b4230, amt: 0.1, freq: 24 } }, { color: 0xcfc6b2, kind: 'cloth', rough: 0.98, freq: 210, bump: 2.3 }],
  cloth: [ // 가죽 외투의 두 자락과, 그 위로 늘어진 크림색 겉옷의 뒷폭 하나 · 앞폭 둘
    ...[1, -1].map((s) => ({ bone: 'pelvis', look: 0, len: 0.58, rows: 8, flare: 1.25, stiff: 0.4, wind: 0.4, legs: 1.2, cling: 0.45, lap: [s > 0 ? 'thigh_l' : 'thigh_r', 0.8] as [string, number], pleat: [2, 0.01] as [number, number], crisp: [0.9, 0.8] as [number, number], drop: [0.06 * s, -1, 0.03] as P3, top: skirt(s * 0.06, s * 0.84, 5), hem: (u: number) => 0.96 + 0.04 * Math.sin(u * 6 + s) })),
    { bone: 'pelvis', look: 1, len: 0.74, rows: 9, flare: 1.3, stiff: 0.22, wind: 0.7, legs: 1.3, cling: 0.3, pleat: [4, 0.014], drop: [0, -1, -0.14], top: skirt(PI + 1.5, PI - 1.5, 11, 0.02), hem: (u) => 0.95 + 0.05 * Math.sin(u * 9) },
    ...[1, -1].map((s) => ({ bone: 'pelvis', look: 1, len: 0.68, rows: 8, flare: 1.15, stiff: 0.35, wind: 0.5, legs: 1.2, cling: 0.4, lap: [s > 0 ? 'thigh_l' : 'thigh_r', 0.8] as [string, number], pleat: [2, 0.01] as [number, number], drop: [0.05 * s, -1, 0.07] as P3, top: skirt(s * 0.64, s * 1.8, 7, 0.02), hem: (u: number) => 0.97 + 0.03 * Math.sin(u * 7 + s) })),
  ],
};
/** 귀환 자세 (home.ts): 일지를 펴 들고 하늘을 한 번 본 뒤 고개를 끄덕이며 적는다. 벼락이 그를 데려간다 */
const WRITE: Beat[] = [[0.1, [0.25, 1.0, 0.16], [0, -0.4, 0.9], [-0.8, 0.2, 0.3]], [0.7, [0.17, 1.17, 0.27], [-0.42, 0.1, 0.9], [-0.1, 1, 0.05]], [3.4, [0.17, 1.17, 0.27], [-0.42, 0.1, 0.9], [-0.1, 1, 0.05]], [4.0, [0.3, 1.9, 0.14], [0.08, 1, 0.06], [-0.1, 0, 1]], [7, [0.3, 1.94, 0.12], [0.08, 1, 0.02], [-0.1, 0, 1]]];
export const irmaHome: Act = play({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, heat: (t) => 1 + 1.6 * ramp(2.8, 4.2, t), bend: (t) => { const r = hump(0.7, 1.1, 3.0, 3.5, t), l = hump(1.5, 1.8, 2.2, 2.5, t), u = ramp(3.4, 4.0, t); return { spine_03: [0.05 * r - 0.1 * u, 0, 0], neck_01: [0.14 * r - 0.14 * l - 0.12 * u, 0, 0], Head: [0.24 * r - 0.42 * l - 0.26 * u, -0.14 * r + 0.1 * l, 0] } as Bend; } },
  { fx: (t) => ({ log: hump(0.5, 0.75, 3.3, 3.55, t), volt: 1.3 * hump(3.5, 4.2, 5, 6, t), open: hump(3.4, 3.7, 6, 7, t) }), gun: (t, G) => G.to([-0.3, 1.02, 0.12], [-0.26, 0.93, 0.18], ramp(0.1, 0.6, t), STAND[2], 0), hand: (t, A) => swing(A, 1, t, WRITE, 0.3, 0.1) });
