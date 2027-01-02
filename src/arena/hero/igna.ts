/**
 * 이그나: 떠도는 고철 일족의 대장장이. 적갈색 머리를 붉은 띠로 동여매 아무렇게나 틀어 올린 서른 줄 끝의 여인. 걷어 올린 작업 셔츠에
 * 두꺼운 가죽 앞치마, 왼어깨에는 리벳을 박은 겹겹의 쇠 어깨받이. 두 손으로 쥐는 큰 망치는 머리 속에서 쇳물이 달아 있다.
 * 등의 숯통과 풀무 · 망치의 불길 · 불똥 · 던지는 기름통은 몸에 굽지 않고 따로 움직인다 (forgeGear). 걸어 다니는 고철 화로는 smelter().
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { gripOf, Kit, PI } from './kit';
import { bell, comb, hairline, headOf, hugOf, hump, inlay, itemsOf, lockGeo, mix, rnd, scalp, skullOf, spot, squat, stick, strap, type P3 } from './lady';
import { mold } from './mold';
import { once } from './props';
import type { Doll, Suit } from './stage';
import { paint, type Look } from './paint';
import type { Mats } from './velo';

/** 서글서글한 얼굴: 광대가 또렷하고 턱이 단단하지만 갸름하며, 입꼬리에 자신 있는 웃음이 옅게 걸린다 */
const face = () => mold({ old: 0.25, 'cheek-bones-incr': 0.68, 'x-mouth-corner-puller': 0.38, 'head-oval': 0.51, 'mouth-lowerlip-volume-incr': 0.34, 'nose-scale-horiz-incr': 0.17, 'eye-scale-incr': 0.45 }, { brow: { y: 0.0178, th: 0.0026, arch: 0.005 } });
/** 앞치마 가죽: 닳은 안장 갈색 */
const HIDE: Look = { color: 0x86624a, kind: 'hide', rough: 0.7, freq: 95, bump: 1.1 }, STRAP = 0x4c3527;
/** 불티에 그을린 자리 [x, y, 너비, 높이, 세기] */
const BURNS: Array<[number, number, number, number, number]> = [[0.075, 0.33, 0.032, 0.024, 0.5], [-0.12, 0.2, 0.026, 0.036, 0.45], [0.03, 0.15, 0.045, 0.018, 0.35], [0.15, 0.13, 0.03, 0.03, 0.5], [-0.045, 0.4, 0.018, 0.022, 0.4], [-0.03, 0.09, 0.02, 0.014, 0.4]];

/** 망치의 치수: 머리 가운데 자리 (손에서 위로 m) */
const HEAD_Z = 0.64, BUTT = -0.46;

export function igna(f: Forge, m: Mats): void {
  const shirt = m({ color: 0x74868b, kind: 'cloth', rough: 0.95, freq: 210, bump: 1.3 }), cuff = m({ color: 0xa9a28f, kind: 'cloth', rough: 0.95, freq: 230, bump: 1.4 }), slacks = m({ color: 0x515b69, kind: 'cloth', rough: 0.95, freq: 190, bump: 1.2 }), apron = m(HIDE), thread = m({ color: 0xd2b483, kind: 'cloth', rough: 0.9, freq: 200, bump: 0.6 }), belt = m({ color: STRAP, kind: 'hide', rough: 0.6, freq: 190, bump: 0.6 }), glove = m({ color: 0x4d3c33, kind: 'hide', rough: 0.7, freq: 190, bump: 0.7 });
  const steel = m({ color: 0xb6c0c8, kind: 'steel', metal: 0.62, rough: 0.38, freq: 34, bump: 1.4 }), iron = m({ color: 0x59626c, kind: 'steel', metal: 0.6, rough: 0.5, freq: 40, bump: 1.3 }), rivet = m({ color: 0xdadfe2, kind: 'steel', metal: 0.7, rough: 0.3, freq: 40, bump: 0.3 }), core = m({ color: 0xff7d1c, kind: 'glow', glow: 2.2, pulse: 0.25 }), red = m({ color: 0x7c3226, kind: 'cloth', rough: 0.95, freq: 240, bump: 1.3 }), wood = m({ color: 0x8a6a4a, kind: 'hide', rough: 0.7, freq: 30, bump: 1 });
  const skin = m({ color: 0xe8b294, kind: 'stone', rough: 0.52, freq: 40, bump: 0.12 }), hair = m({ color: 0x55291b, kind: 'steel', metal: 0, rough: 0.55, freq: 120, bump: 1 }), lock = m({ color: 0x351a12, kind: 'steel', metal: 0, rough: 0.6, freq: 120, bump: 1 }), brow = m({ color: 0x4a2418, kind: 'steel', metal: 0, rough: 0.7, freq: 120, bump: 0.6 }), white = m({ color: 0xe2e0da, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 1 }), iris = m({ color: 0x7c8a4a, kind: 'steel', metal: 0, rough: 0.12, freq: 30, bump: 0.1, coat: 1 }), pupil = m({ color: 0x14100c, kind: 'steel', metal: 0, rough: 0.2, freq: 10, bump: 0 }), scar = m({ color: 0xb35f49, kind: 'stone', rough: 0.45, freq: 40, bump: 0.1 });
  const low = /thigh|calf|pelvis|foot|ball/, hand = /hand|thumb|index|middle|ring|pinky/;
  const open = (p: THREE.Vector3) => (Math.hypot(p.x, p.z + 0.012) < 0.074 && p.y > 1.468) || (p.z > 0.04 && Math.abs(p.x) < (p.y - 1.375) * 0.42);
  f.suit(shirt, shirt, 0.003, (b, p) => !low.test(b) && !hand.test(b) && !/lowerarm|Head/.test(b) && (!/neck/.test(b) || p.y < 1.51) && !open(p)); f.suit(slacks, slacks, 0.003, (b, p) => low.test(b) && !/foot|ball/.test(b) && p.y > 0.2); f.suit(skin, skin, 0, (b, p) => /lowerarm|neck|upperarm/.test(b) || (/spine_03|clavicle/.test(b) && p.y > 1.34 && Math.abs(p.x) < 0.16)); f.suit(glove, glove, 0.0015, (b) => hand.test(b));
  const K = new Kit(f), g = f.fig, B = K.body, W = B.mean / 0.133, kk = K.k, n = g.at('neck_01'), H = g.at('Head'), F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]), I = itemsOf(f);
  const stud = (x: THREE.Matrix4, bone: string, r = 0.0055, mat: THREE.Material = rivet) => f.part(turn([[0, r * 0.75], [r * 0.7, r * 0.55], [r, 0.0005]], 7).rotateX(PI / 2), mat, bone, x);
  const pec = (s: number, l: number) => { const a = Math.abs(s) / W, q = l / kk, d = (q - 0.44) / (q < 0.44 ? 0.15 : 0.085); return 0.022 * Math.exp(-(((a - 0.065) / 0.08) ** 2) - d * d) + 0.012 * Math.exp(-((a / 0.05) ** 2) - d * d); }, top: Axis = { ...B, rad: (t, l) => B.rad(t, l) + pec(t * B.mean, l) };

  /** 앞치마에 박힌 것은 앞치마와 똑같이 휘어야 한다 */
  const hangOn = (q: THREE.BufferGeometry) => { const P = q.attributes.position, J = q.attributes.skinIndex, G2 = q.attributes.skinWeight; if (!J || !G2) return; let y = 0; for (let i = 0; i < P.count; i++) y += P.getY(i) / P.count; const w = hang.weigh(y - B.a.y); for (let i = 0; i < P.count; i++) for (let c = 0; c < 4; c++) { J.setComponent(i, c, w[c]?.[0] ?? 0); G2.setComponent(i, c, w[c]?.[1] ?? 0); } };

  // 셔츠: 가슴을 감싸는 앞판, 벌어진 깃, 단추 줄
  const hang: Axis = { ...B, weigh: (l) => { const u = l / kk, a = ramp(0.02, 0.16, u), t = ramp(0.14, 0.5, u); return [[g.id('pelvis'), 1 - a], [g.id('spine_01'), a * (1 - t)], [g.id('spine_03'), a * t]]; } }; // 한 장의 가죽이라 허리가 굽어도 꺾이지 않고 둥글게 휜다
  f.plate({ on: hang, mat: shirt, th: 0.005, gap: 0.008, cell: 0.024, bulge: pec, out: F([[-0.2, 0.36], [0, 0.4], [0.2, 0.36], [0.185, 0.44], [0.15, 0.55], [0.1, 0.6], [0.045, 0.59], [0.008, 0.49], [-0.008, 0.49], [-0.045, 0.59], [-0.1, 0.6], [-0.15, 0.55], [-0.185, 0.44]]) });
  f.part(sweep([[0, n.y - 0.045, n.z + 0.004], [0, n.y + 0.03, n.z + 0.005], [0, H.y - 0.02, H.z + 0.002]], [[0.058, 0.058], [0.051, 0.053], [0.043, 0.046]], { seg: 9, up: [0, 0, 1] }), skin, 'neck_01', undefined, 0.85);
  for (const s of [1, -1]) { // 접힌 깃: 목 뒤에서 넘어와 쇄골 위로 눕는다
    f.part(strap([{ p: [0, n.y + 0.045, n.z - 0.068], n: [0, 0.35, -1] }, { p: [s * 0.045, n.y + 0.042, n.z - 0.052], n: [s * 0.7, 0.4, -0.7] }, { p: [s * 0.08, n.y + 0.02, n.z + 0.008], n: [s, 0.6, 0] }, { p: [s * 0.066, n.y - 0.016, n.z + 0.09], n: [s * 0.55, 0.65, 0.6] }, { p: [s * 0.034, n.y - 0.08, n.z + 0.157], n: [s * 0.2, 0.45, 1] }], 0.027, 0.004, 20), shirt, 'spine_03');
    f.part(strap([{ p: [0, n.y + 0.036, n.z - 0.058], n: [0, 0.1, -1] }, { p: [s * 0.05, n.y + 0.03, n.z - 0.03], n: [s, 0.2, -0.4] }, { p: [s * 0.062, n.y + 0.0, n.z + 0.03], n: [s, 0.4, 0.3] }, { p: [s * 0.036, n.y - 0.065, n.z + 0.112], n: [s * 0.3, 0.3, 1] }], 0.02, 0.003, 14), cuff, 'spine_03', undefined, 0.8);
  }

  // 앞치마: 가슴받이에서 허리까지 한 장의 두꺼운 가죽. 가장자리를 덧대어 박고 네 귀에 리벳
  const bib: P2[] = [[-0.088, 0.505], [0, 0.492], [0.088, 0.505], [0.106, 0.45], [0.135, 0.38], [0.19, 0.32], [0.215, 0.24], [0.21, 0.07], [0, 0.05], [-0.21, 0.07], [-0.215, 0.24], [-0.19, 0.32], [-0.135, 0.38], [-0.106, 0.45]];
  const sear = (from: number) => { for (let i = from; i < I.length; i++) { if (I[i].mat !== apron) continue; const P = I[i].geo.attributes.position, C = I[i].geo.attributes.color as THREE.BufferAttribute; for (let j = 0; j < P.count; j++) { const x = P.getX(j) / W, y = (P.getY(j) - B.a.y) / kk; let q = 1 - 0.16 * bell(0.06, 0.04, y); for (const [a, b, u, v, k] of BURNS) q -= k * Math.exp(-(((x - a) / u) ** 2) - ((y - b) / v) ** 2); q = Math.max(0.35, q); C.setXYZ(j, C.getX(j) * q, C.getY(j) * q * 0.99, C.getZ(j) * q * 0.97); } } };
  // 가장자리를 따라 굵은 실로 한 땀씩 박음질한다. inset: 끝에서 안쪽으로 들어온 거리
  const sew = (line: P2[], h: number, step = 0.0135) => { const rows: Array<[P2, P2]> = []; for (let i = 1; i < line.length; i++) { const [p, q] = [line[i - 1], line[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / step)); for (let j = 0; j < n; j++) { const u = (j + 0.2) / n, v = (j + 0.78) / n; rows.push([[mix(p[0], q[0], u) * W, mix(p[1], q[1], u) * kk], [mix(p[0], q[0], v) * W, mix(p[1], q[1], v) * kk]]); } } inlay(f, top, rows, 0.0022, h, thread, 'spine_03', 0.0016); };
  const inner = (d: number): P2[] => { const c: P2 = [0, 0.28]; return bib.map(([x, y]): P2 => { const l = Math.hypot(x - c[0], y - c[1]); return [x - (x - c[0]) / l * d, y - (y - c[1]) / l * d]; }); };
  const m0 = I.length; f.plate({ on: hang, mat: apron, th: 0.009, gap: 0.021, cell: 0.017, bulge: (s, l) => { const u = l / kk; return pec(s, l) + 0.0026 * Math.sin(u * 74 + s * 16) * bell(0.17, 0.06, u) + 0.002 * Math.sin(u * 52 - s * 30) * bell(0.3, 0.05, u); }, trim: { w: 0.013, h: 0.0028, mat: belt }, out: F(bib), grooves: [{ line: F([[0.02, 0.215], [0.08, 0.2], [0.15, 0.215]]), w: 0.0012, d: 0.0022 }, { line: F([[-0.17, 0.165], [-0.09, 0.15], [-0.02, 0.158]]), w: 0.0012, d: 0.0022 }, { line: F([[0.05, 0.125], [0.12, 0.112], [0.17, 0.12]]), w: 0.0012, d: 0.0022 }] });
  f.plate({ on: hang, mat: apron, th: 0.007, gap: 0.0305, cell: 0.018, bulge: (s, l) => pec(s, l) * 0.8, trim: { w: 0.007, h: 0.002, mat: belt }, out: F([[-0.1, 0.27], [-0.02, 0.262], [-0.02, 0.17], [-0.1, 0.175]]) }); sear(m0); // 연장 주머니
  { const k = I.length; const e = inner(0.0175); sew([...e.slice(0, 7)], 0.0302); sew([...e.slice(9), e[0]], 0.0302); for (const it of I.slice(k)) hangOn(it.geo); }
  f.part(new THREE.CylinderGeometry(0.0055, 0.0055, 0.13, 7), wood, 'spine_02', stick(top, -0.55, 0.265 * kk, 0.034, 0.12)); f.part(new THREE.CylinderGeometry(0.004, 0.0055, 0.1, 6), steel, 'spine_02', stick(top, -0.3, 0.262 * kk, 0.034, -0.1));
  { const k = I.length; for (const s of [1, -1]) for (const [a, b] of [[0.079, 0.488], [0.1, 0.432], [0.131, 0.37], [0.184, 0.312], [0.206, 0.235], [0.204, 0.16], [0.203, 0.09]] as P2[]) stud(stick(top, s * a / 0.133, b * kk, 0.0325), 'spine_03', 0.0058); for (const a of [-0.04, 0.04]) stud(stick(top, a / 0.133, 0.489 * kk, 0.0325), 'spine_03', 0.0058); for (const it of I.slice(k)) hangOn(it.geo); }
  // 멜빵: 가슴받이 귀에서 어깨를 넘어 등에서 엇갈려 허리로. 왼쪽에 죔쇠
  const ch = (s: number, a: number, l: number, h: number) => { const q = spot(top, s * a / 0.133, l * kk, h), o = spot(top, s * a / 0.133, l * kk, h + 1).sub(q); return { p: q.toArray() as P3, n: o.toArray() as P3 }; };
  for (const s of [1, -1]) f.part(strap([ch(s, 0.072, 0.47, 0.027), ch(s, 0.082, 0.53, 0.022), { p: [s * 0.094, 1.487, 0.062], n: [0, 0.8, 0.6] }, { p: [s * 0.1, 1.517, -0.01], n: [0, 1, 0] }, { p: [s * 0.094, 1.5, -0.085], n: [0, 0.75, -0.65] }, { p: [s * 0.055, 1.4, -0.148], n: [0, 0.2, -1] }, { p: [-s * 0.03, 1.25, -0.15], n: [0, 0, -1] }, { p: [-s * 0.09, 1.09, -0.112], n: [0, 0, -1] }], 0.017, 0.0045, 44), belt, 'spine_03');
  { const X = stick(top, 0.62, 0.512 * kk, 0.031, 0.1), y = (a: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(a, r)); for (const s of [1, -1]) { f.part(soft(0.006, 0.036, 0.006, 0.002), steel, 'spine_03', y([s * 0.021, 0, 0])); f.part(soft(0.046, 0.006, 0.006, 0.002), steel, 'spine_03', y([0, s * 0.017, 0])); } f.part(soft(0.004, 0.034, 0.004, 0.0015), rivet, 'spine_03', y([0, 0.002, 0.003])); stud(y([0, -0.036, -0.003]), 'spine_03', 0.005); }

  // 허리띠와 연장: 두툼한 띠, 네모 죔쇠, 집게와 정
  K.belt({ mat: belt, l: 0.026, h: 0.05, gap: 0.03, th: 0.011, trim: { w: 0.0045, h: 0.0018, mat: glove } }); { const X = stick(B, 0, 0.051 * kk, 0.045), y = (a: P3) => X.clone().multiply(M(a)); for (const s of [1, -1]) { f.part(soft(0.009, 0.056, 0.008, 0.003), steel, 'pelvis', y([s * 0.029, 0, 0])); f.part(soft(0.066, 0.009, 0.008, 0.003), steel, 'pelvis', y([0, s * 0.0245, 0])); } f.part(soft(0.006, 0.05, 0.005, 0.002), rivet, 'pelvis', y([0.002, 0, 0.004])); }
  for (let i = 0; i < 9; i++) { const a = 0.55 + i * 0.56; stud(stick(B, a, 0.051 * kk, 0.0415), 'pelvis', 0.005); }
  for (const [a, w] of [[1.9, 0.034], [-1.75, 0.04]] as P2[]) { const X = stick(B, a, 0.0, 0.058); f.part(soft(w * 2, 0.085, 0.042, 0.012), belt, 'pelvis', X); f.part(soft(w * 2.1, 0.036, 0.046, 0.012), glove, 'pelvis', X.clone().multiply(M([0, 0.03, 0.002]))); stud(X.clone().multiply(M([0, 0.018, 0.025])), 'pelvis', 0.006); }
  { const X = stick(B, 1.25, -0.03, 0.05, 0.1); for (const s of [1, -1]) f.part(sweep([[s * 0.012, 0.1, 0.004], [s * 0.016, 0.02, 0.004], [-s * 0.004, -0.06, 0.004], [-s * 0.022, -0.12, 0.004], [-s * 0.004, -0.175, 0.004]], [[0.0055, 0.0055], [0.005, 0.005], [0.0065, 0.005], [0.0055, 0.004], [0.003, 0.003]], { seg: 16, up: [0, 0, 1] }), iron, 'thigh_l', X); }

  // 얼굴: 그을음과 잔흉터, 이마를 두른 붉은 띠, 느슨하게 틀어 올린 머리
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13, at = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK], S = skullOf(E, EK);
  const hide = headOf(f, face(), { skin, hair, lock, brow, white, iris, pupil }, E, EK, { arch: 0.0016, rise: 0.0014, thin: 1.05, calm: 0.0016 }), hug = hugOf(hide);
  { const A = hide.attributes.position, C = hide.attributes.color as THREE.BufferAttribute | undefined; if (C) for (let i = 0; i < A.count; i++) { const x = (A.getX(i) - E[0]) / EK, y = (A.getY(i) - E[1]) / EK, z = (A.getZ(i) - E[2]) / EK, b = (cx: number, cy: number, u: number, v: number) => Math.exp(-(((x - cx) / u) ** 2) - ((y - cy) / v) ** 2) * ramp(-0.06, -0.02, z), q = 1 - 0.14 * b(0.047, -0.026, 0.006, 0.004) - 0.12 * b(-0.044, -0.02, 0.007, 0.0035) - 0.14 * b(-0.03, 0.044, 0.009, 0.005) - 0.1 * b(0.012, -0.083, 0.005, 0.004); C.setXYZ(i, C.getX(i) * q, C.getY(i) * q, C.getZ(i) * q); } }
  for (const [a, b, c] of [[[0.043, -0.02, 0.02], [0.052, -0.031, 0.01], [0.057, -0.036, 0.004]], [[-0.04, -0.036, 0.02], [-0.046, -0.045, 0.014], [-0.05, -0.052, 0.01]], [[0.018, 0.022, 0.03], [0.021, 0.03, 0.03], [0.022, 0.036, 0.028]]] as P3[][]) f.part(sweep([hug(at(...a), 0.0003), hug(at(...b), 0.0004), hug(at(...c), 0.0003)], [[0.0004, 0.0004], [0.0011, 0.0008], [0.0004, 0.0004]], { seg: 6 }), scar, 'Head');
  f.part(scalp(S), lock, 'Head'); const bun: P3 = [0, 0.135, -0.095], top1 = 1.34;
  for (let i = 0; i < 78; i++) { // 사방에서 정수리로 쓸어 올린 결
    const t2 = i < 50 ? 0 : 1, c = [50, 28][t2], j = i - [0, 50][t2], a = -PI + (j + 0.5 + 0.5 * (rnd(i) - 0.5)) / c * PI * 2, e = mix(hairline(a), top1, [0, 0.3][t2]) - 0.03 * (1 - t2), p = comb(S, a, e, PI + 0.35 * (rnd(i + 3) - 0.5), top1, [0.005, 0.01][t2] * (0.7 + 0.8 * rnd(i + 30)), 0.35, 6); f.part(lockGeo(p, 0.0088 * (0.8 + 0.5 * rnd(i + 9)), { seg: 9, tip: 0.5, up: [0, 0.4, 1] }), i % 3 === 1 ? lock : hair, 'Head'); }
  f.part(ball(0.047, 0.043, 0.047, 14), lock, 'Head', at(...bun)); for (let i = 0; i < 26; i++) { // 아무렇게나 감은 쪽머리
    const q = rnd(i) * PI * 2, el = mix(-0.75, 1.0, rnd(i + 20)), tl = (rnd(i + 40) - 0.5) * 1.3, r = 0.044 + 0.011 * rnd(i + 60); f.part(lockGeo(Array.from({ length: 6 }, (_, k): P3 => { const w = q + k * 0.5, e = el + tl * (k / 5 - 0.5), d = r * (1 + 0.12 * Math.sin(k * 1.9 + i)); return at(bun[0] + Math.cos(w) * Math.cos(e) * d, bun[1] + Math.sin(e) * d * 0.95, bun[2] + Math.sin(w) * Math.cos(e) * d); }), 0.0105 * (0.8 + 0.4 * rnd(i + 80)), { seg: 9, tip: 0.35, up: [0, 1, 0.3] }), i % 3 ? hair : lock, 'Head'); }
  for (let i = 0; i < 16; i++) { const w = rnd(i + 100) * PI * 2, e = mix(-0.1, 1.2, rnd(i + 120)), d = (k: number) => at(bun[0] + Math.cos(w + k * 7) * Math.cos(e) * (0.045 + k), bun[1] + Math.sin(e) * (0.045 + k) - k * k * 9, bun[2] + Math.sin(w + k * 7) * Math.cos(e) * (0.045 + k)); f.part(lockGeo([d(0), d(0.014), d(0.03), d(0.042)], 0.0032, { seg: 6 }), i % 2 ? hair : lock, 'Head'); } // 삐져나온 끝
  // 붉은 머리띠: 좁은 천 두 가닥을 꼬아 앞머리 뒤로 두르고 목덜미 위에서 묶는다. 앞에는 머리선과 앞머리가 드러난다
  const el = (a: number) => 0.24 + 0.62 * Math.cos(a) + 0.1 * Math.cos(2 * a); { for (let j = 0; j < 3; j++) f.part(strap(Array.from({ length: 54 }, (_, i) => { const a = i / 54 * PI * 2, w = a * 7 + j * PI * 2 / 3, e = el(a) + 0.062 * Math.cos(w), p = S(a, e, 0.0145 + 0.003 * Math.sin(w)), c = S(a, e, 0), t = 0.6 * Math.cos(w); return { p, n: [p[0] - c[0], p[1] - c[1] + t * 0.004, p[2] - c[2]] as P3 }; }), 0.0098, 0.0042, 108, true), red, 'Head');
    const q = S(PI * 0.93, el(PI * 0.93), 0.02); f.part(ball(0.014, 0.012, 0.011, 9), red, 'Head', q); for (const s of [0, 1]) f.part(strap([{ p: q, n: [0.2, 0, -1] }, { p: [q[0] + 0.012 + 0.014 * s, q[1] - 0.04, q[2] - 0.012], n: [0.3, 0.1, -1] }, { p: [q[0] + 0.008 + 0.034 * s, q[1] - 0.09 - 0.018 * s, q[2] - 0.004], n: [0.2, -0.1, -1] }], 0.0105, 0.002, 8), red, 'Head'); }
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { // 띠 밑으로 드러난 옆머리: 관자놀이에서 귀 위를 지나 뒤로 넘긴다
    const a = s * mix(0.85, 1.5, i / 8), e = Math.max(hairline(a) + 0.03, el(a) - 0.16); f.part(lockGeo([S(a, e, 0.009), S(a + s * 0.3, e - 0.08, 0.0135), S(a + s * 0.75, e - 0.2 - 0.02 * i, 0.013), S(a + s * 1.1, e - 0.42 - 0.02 * i, 0.008)], 0.0088, { seg: 9, tip: 0.4, up: [0, 1, 0] }), i % 3 === 1 ? lock : hair, 'Head'); }
  for (const s of [1, -1]) for (let i = 0; i < 13; i++) { // 띠 앞에서 가운데 가르마로 갈라져 이마를 비스듬히 덮고 뺨을 타고 내린 앞머리. 안쪽 몇 가닥은 이마에 흘러내린다
    const k = i / 12, thin = i % 3 === 2, a0 = s * mix(0.05, 0.95, k), e0 = el(a0) - 0.05, a1 = s * mix(0.42, 1.2, k ** 0.8), e1 = mix(hairline(a0), hairline(a1), 0.6) + mix(-0.06, 0.03, k), drop = [0.085, 0.12, 0.06, 0.1, 0.14, 0.075, 0.12, 0.15, 0.09, 0.13, 0.15, 0.1, 0.14][i] * (s > 0 ? 1 : 0.88), out = 0.073 + 0.008 * rnd(i + (s > 0 ? 7 : 40)) + 0.004 * k, z = mix(0.03, -0.028, k), p1 = S(a1, e1, 0.012), y0 = (p1[1] - E[1]) / EK;
    f.part(lockGeo([S(a0, e0, 0.008), S(mix(a0, a1, 0.5), mix(e0, e1, 0.45), 0.0145), p1, at(s * out, y0 - drop * 0.42, z + 0.004), at(s * (out + 0.004 * Math.sin(i * 2)), y0 - drop * 0.75, z - 0.004), at(s * (out - 0.008 + 0.007 * Math.sin(i * 3)), y0 - drop, z + 0.004 * Math.sin(i))], thin ? 0.0036 : 0.0082, { seg: 13 }), i % 3 === 1 ? lock : hair, 'Head'); }

  // 팔: 부푼 소매를 걷어 올려 두툼하게 말고, 맨 팔뚝에 가죽 토시와 두꺼운 장갑
  const mk = f.mark(), L = K.arm.len, am = PI * K.arm.mean, fm = PI * K.fore.mean, FL = K.fore.len;
  f.plate({ on: K.arm, mat: shirt, th: 0.005, gap: 0.008, bone: 'upperarm_l', cell: 0.022, crease: 3, bulge: (s, l) => 0.005 * Math.sin(PI * ramp(0.02, L - 0.06, l)) + 0.0028 * Math.sin(l * 95 + s * 22) * ramp(0.04, 0.12, l), out: [[-am, 0.03], [am, 0.03], [am, L - 0.06], [-am, L - 0.06]] });
  for (let i = 0; i < 2; i++) f.plate({ on: K.arm, mat: cuff, th: 0.009, gap: 0.012 - i * 0.003, bev: 0.004, bone: 'upperarm_l', cell: 0.018, bulge: (s, l) => 0.009 * Math.sin(PI * ramp(L - 0.095 + i * 0.034, L - 0.045 + i * 0.034, l)) + 0.0016 * Math.sin(s * 60 + i * 2), out: [[-am, L - 0.095 + i * 0.034], [am, L - 0.095 + i * 0.034], [am, L - 0.045 + i * 0.034], [-am, L - 0.045 + i * 0.034]] });
  f.plate({ on: K.fore, mat: belt, th: 0.009, gap: 0.006, bone: 'lowerarm_l', cell: 0.024, bulge: (_s, l) => 0.006 * ramp(FL - 0.1, FL - 0.15, l), trim: { w: 0.005, h: 0.002, mat: glove }, out: [[-fm, FL - 0.155], [fm, FL - 0.155], [fm, FL - 0.015], [-fm, FL - 0.015]] });
  f.plate({ on: K.fore, mat: steel, th: 0.006, gap: 0.019, bone: 'lowerarm_l', cell: 0.024, trim: { w: 0.003, h: 0.0012, mat: iron }, out: ([[-0.03, FL - 0.14], [0.03, FL - 0.14], [0.036, FL - 0.09], [0.028, FL - 0.03], [-0.028, FL - 0.03], [-0.036, FL - 0.09]] as P2[]).map(([a, b]): P2 => [a - fm / 2, b]) });
  for (const l of [FL - 0.125, FL - 0.048]) { for (const s of [-1, 1]) stud(stick(K.fore, -PI / 2 + s * 0.42, l, 0.026), 'lowerarm_l', 0.005); }
  K.hand({ mat: glove, knuckle: belt, k: 1 });
  // 다리: 통 넓은 바지, 무릎 가죽받이, 발끝에 쇠를 덧댄 장화
  { const w = PI * K.thigh.mean, TL = K.thigh.len; f.plate({ on: K.thigh, mat: slacks, th: 0.005, gap: 0.006, bone: 'thigh_l', cell: 0.028, crease: 3, bulge: (s, l) => 0.011 * Math.sin(PI * ramp(0.05, TL, l)) + 0.0028 * Math.sin(l * 62 + s * 15) * ramp(0.05, 0.15, l), out: [[-w, 0.09], [w, 0.09], [w, TL - 0.02], [-w, TL - 0.02]] }); }
  f.plate({ on: K.shin, mat: slacks, th: 0.006, gap: 0.008, bone: 'calf_l', cell: 0.026, crease: 3, bulge: (s, l) => 0.012 * Math.sin(PI * ramp(0.02, 0.24, l)) + 0.003 * Math.sin(l * 80 + s * 18), out: ([[-PI, 0.05], [PI, 0.05], [PI, 0.24], [-PI, 0.24]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) });
  K.knee({ mat: belt, trim: { w: 0, mat: glove }, r: 0.052 }); for (const s of [1, -1]) stud(stick(K.shin, s * 1.05, 0.0, 0.034), 'calf_l', 0.006);
  f.plate({ on: K.shin, mat: belt, th: 0.01, gap: 0.01, bone: 'calf_l', cell: 0.026, bulge: (_s, l) => 0.012 * ramp(0.29, 0.21, l) + 0.006 * ramp(0.37, 0.43, l), trim: { w: 0.006, h: 0.0024, mat: glove }, out: ([[-PI, 0.215], [PI, 0.215], [PI, 0.42], [-PI, 0.42]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) });
  for (const l of [0.27, 0.345]) { f.plate({ on: K.shin, mat: glove, th: 0.005, gap: 0.021, bone: 'calf_l', cell: 0.03, out: ([[-PI, l], [PI, l], [PI, l + 0.02], [-PI, l + 0.02]] as P2[]).map(([a, b]): P2 => [a * K.shin.mean, b]) }); f.part(soft(0.026, 0.028, 0.006, 0.002), steel, 'calf_l', stick(K.shin, 0.9, l + 0.01, 0.031)); }
  K.boot({ mat: belt, second: glove, sole: iron, k: 1 }); { const p = g.at('foot_l'); f.part(sweep([[p.x, 0.047, 0.118], [p.x, 0.044, 0.16], [p.x, 0.034, 0.196], [p.x, 0.026, 0.214]], [[0.057, 0.036], [0.054, 0.032], [0.04, 0.024], [0.016, 0.01]], { seg: 10, sec: [[1, -0.7], [1, 0.1], [0.7, 0.75], [0, 1], [-0.7, 0.75], [-1, 0.1], [-1, -0.7]], up: [0, 1, 0] }), steel, 'ball_l'); }
  f.mirror(mk);

  // 왼어깨: 얇은 쇠판 셋이 비늘처럼 겹치고 가장자리마다 리벳. 가죽끈으로 가슴 멜빵에 맨다. 오른어깨에는 작은 가죽 덧판
  const cap = (list: Array<{ a: number; b: number; w: number; gap: number; puff: number }>, mat: THREE.Material, trim: THREE.Material, pins: number) => list.forEach(({ a, b, w, gap, puff }) => { const up = -PI / 2 * K.arm.mean, bulge = (_s: number, l: number) => puff * Math.sin(PI * ramp(a - 0.05, b + 0.03, l) * 0.9), on: Axis = { ...K.arm, rad: (t, l) => K.arm.rad(t, l) + gap + bulge(0, l) }; f.plate({ on: K.arm, mat, th: 0.0065, gap, bone: 'upperarm_l', cell: 0.022, bulge, trim: { w: 0.0045, h: 0.0018, mat: trim }, out: ([[-w, a + 0.02], [-w * 0.55, a + 0.004], [0, a], [w * 0.55, a + 0.004], [w, a + 0.02], [w * 0.96, b - 0.02], [w * 0.5, b - 0.002], [0, b + 0.004], [-w * 0.5, b - 0.002], [-w * 0.96, b - 0.02]] as P2[]).map(([s, l]): P2 => [s + up, l]) }); for (let i = 0; i < pins; i++) { const v = pins > 1 ? i / (pins - 1) * 2 - 1 : 0; stud(stick(on, (up + v * w * 0.84) / K.arm.mean, b - 0.014 - 0.014 * v * v, 0.007), 'upperarm_l', 0.0052); } });
  // 어깨받이는 몸에 굽지 않고 따로 뗀다: 팔을 따라 통째로 돌면 날개처럼 서므로, 겹마다 정해진 만큼만 따라 돈다 (pauldrons)
  const lames: Lame[] = [], take = (from: number, at: number) => { for (const it of I.splice(from)) lames.push({ geo: it.geo, at, hide: it.mat === apron || it.mat === belt, tint: it.mat === iron ? 0.42 : it.mat === belt ? 0.5 : it.mat === rivet ? 1.25 : 1 }); };
  [{ a: 0.128, b: 0.212, w: 0.086, gap: 0.022, puff: 0.012 }, { a: 0.066, b: 0.156, w: 0.1, gap: 0.029, puff: 0.018 }, { a: -0.018, b: 0.1, w: 0.108, gap: 0.03, puff: 0.02 }].forEach((c, i) => { const k = I.length; cap([c], steel, iron, 7); take(k, 2 - i); });
  f.part(strap([{ p: [0.083, 1.488, 0.07], n: [0, 0.8, 0.6] }, { p: [0.125, 1.496, 0.05], n: [0.1, 0.9, 0.5] }, { p: [0.165, 1.5, 0.03], n: [0.3, 1, 0.3] }, { p: [0.2, 1.502, 0.0], n: [0.4, 1, 0.1] }], 0.014, 0.004, 12), belt, 'clavicle_l'); stud(M([0.15, 1.5045, 0.04], [-PI / 2, 0, 0]), 'clavicle_l', 0.007);
  [{ a: 0.055, b: 0.135, w: 0.078, gap: 0.019, puff: 0.01 }, { a: -0.008, b: 0.085, w: 0.088, gap: 0.026, puff: 0.018 }].forEach((c, i) => { const k = f.mark(); cap([c], apron, belt, 3); const mid = I.length; f.mirror(k); I.splice(k, mid - k); take(k, 4 - i); });
  const sh = g.at('upperarm_l'), of = (hide: boolean) => mergeLames(lames.filter((l) => l.hide === hide)); GEAR.steel = of(false); GEAR.hide = of(true); GEAR.sh = [sh.x, sh.y, sh.z];

  // 등: 불씨가 비치는 숯통. 풀무는 따로 움직인다
  { const z = -0.2, X = (a: P3, r: P3 = [0, 0, 0]) => M([a[0] - 0.045, a[1] + 1.27, a[2] + z], r); f.part(turn([[0.0, -0.135], [0.055, -0.132], [0.066, -0.115], [0.066, 0.1], [0.06, 0.12], [0.036, 0.135], [0.0, 0.138]], 16), iron, 'spine_03', X([0, 0, 0])); for (const y of [-0.09, 0.0, 0.085]) f.part(ring(0.0675, 0.0055, 24, PI * 2, 6), steel, 'spine_03', X([0, y, 0], [PI / 2, 0, 0])); for (let i = 0; i < 5; i++) f.part(soft(0.03, 0.01, 0.006, 0.002), core, 'spine_03', X([0, -0.07 + i * 0.0125, -0.064])); f.part(turn([[0.02, 0], [0.024, 0.04], [0.018, 0.045]], 10), steel, 'spine_03', X([0, 0.13, 0])); f.part(ring(0.022, 0.004, 14, PI, 6), steel, 'spine_03', X([0, 0.17, 0])); f.part(soft(0.15, 0.2, 0.016, 0.007), belt, 'spine_03', X([0.045, 0, 0.066]));
    // 숯통에서 오른쪽 어깨를 넘어 가슴 옆으로 내려오는 바람 호스
    f.part(sweep([[-0.07, 1.37, -0.215], [-0.105, 1.45, -0.2], [-0.13, 1.5, -0.13], [-0.13, 1.42, -0.15], [-0.14, 1.28, -0.15], [-0.12, 1.12, -0.13]], [[0.012, 0.012]], { seg: 26 }), glove, 'spine_03'); }

  // 망치: 나무 자루에 쇠테, 양 끝이 벌어진 강철 머리. 가운데 창살 사이로 쇳물이 달아오른다
  const h = gripOf(f), Z = (z: number, r: P3 = [0, 0, 0]) => M([h[0], h[1], h[2] + z], r), rod = (p: P2[], N = 12) => turn(p, N).rotateX(PI / 2);
  f.part(rod([[0, BUTT], [0.0175, BUTT + 0.006], [0.0185, -0.2], [0.0175, 0.2], [0.021, HEAD_Z - 0.06]], 12), wood, 'hand_r', Z(0)); for (const z of [-0.28, 0]) f.part(rod([[0.0195, z - 0.075], [0.0205, z - 0.065], [0.0205, z + 0.065], [0.0195, z + 0.075]], 12), glove, 'hand_r', Z(0));
  f.part(rod([[0, -0.035], [0.02, -0.032], [0.026, -0.015], [0.024, 0.02], [0.019, 0.026]], 10), steel, 'hand_r', Z(BUTT)); for (const z of [0.2, 0.42]) f.part(rod([[0.018, -0.016], [0.025, -0.011], [0.025, 0.011], [0.018, 0.016]], 12), steel, 'hand_r', Z(z)); f.part(rod([[0.02, -0.07], [0.028, -0.06], [0.04, 0], [0.04, 0.02]], 8), iron, 'hand_r', Z(HEAD_Z - 0.05));
  const hd = Z(HEAD_Z), hp = (a: P3, r: P3 = [0, 0, 0]) => hd.clone().multiply(M(a, r)); f.part(turn([[0.0, -0.09], [0.053, -0.085], [0.056, 0], [0.053, 0.085], [0, 0.09]], 12), core, 'hand_r', hd);
  for (const s of [1, -1]) { f.part(turn([[0.0, 0.192], [0.07, 0.19], [0.08, 0.18], [0.08, 0.142], [0.07, 0.128], [0.068, 0.082], [0.074, 0.074], [0.074, 0.058], [0.05, 0.056]].map(([r, y]): P2 => [r, y * s]).sort((a, b) => a[1] - b[1]), 8, 0.35), steel, 'hand_r', hp([0, 0, 0], [0, PI / 8, 0])); f.part(turn(([[0.0735, 0.1], [0.0755, 0.103], [0.0755, 0.117], [0.0735, 0.12]] as P2[]).map(([r, y]): P2 => [r, y * s]).sort((a, b) => a[1] - b[1]), 8, 0.35), iron, 'hand_r', hp([0, 0, 0], [0, PI / 8, 0])); }
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; f.part(soft(0.016, 0.13, 0.014, 0.004), iron, 'hand_r', hp([Math.sin(a) * 0.063, 0, Math.cos(a) * 0.063], [0, a, 0])); } f.part(ring(0.066, 0.006, 24, PI * 2, 6), iron, 'hand_r', hp([0, 0, 0], [PI / 2, 0, 0]));
  f.part(turn([[0.024, 0.05], [0.028, 0.055], [0.026, 0.095], [0.036, 0.125], [0.03, 0.127], [0.018, 0.09]], 12).rotateX(PI / 2), steel, 'hand_r', hd); // 불길이 나오는 앞쪽 분출구
  GEAR.h = h; const lh = g.at('hand_l'); GEAR.can = [lh.x + 0.09, lh.y - 0.075, lh.z + 0.01]; 
}
/** 동작에 적는 손잡이 자리 (손대지 않은 뼈대 기준) */
const G: P3 = [-0.826, 1.418, -0.058];
const GEAR: { h: P3; can: P3; sh: P3; steel?: THREE.BufferGeometry; hide?: THREE.BufferGeometry } = { h: [-0.732, 1.418, -0.058], can: [0.73, 1.36, 0], sh: [0.152, 1.441, -0.065] };
/** 어깨받이 한 겹의 조각. at: 겹 번호 (왼쪽 위부터 0 1 2, 오른쪽 위부터 3 4) */
interface Lame { geo: THREE.BufferGeometry; at: number; hide: boolean; tint: number }
function mergeLames(list: Lame[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [], wt: number[] = []; for (const { geo, at, tint } of list) { const q = geo.index ? geo.toNonIndexed() : geo, P = q.attributes.position, N = q.attributes.normal, C = q.attributes.color; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); const c = (C ? C.getX(i) : 1) * tint; col.push(c, c, c); ix.push(at, 0, 0, 0); wt.push(1, 0, 0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4)); g.setAttribute('bindPos', new THREE.Float32BufferAttribute(pos, 3)); return mergeVertices(g, 1e-4);
}
/** 어깨받이: 쇄골에 달려 있고, 팔을 내린 자세를 기준으로 팔이 움직인 만큼의 일부만 따라 돈다 */
function pauldrons(doll: Doll, fig: Suit['fig']): () => void {
  if (!GEAR.steel || !GEAR.hide) return () => {};
  const bones: THREE.Bone[] = [], inv: THREE.Matrix4[] = [], set: Array<{ b: THREE.Bone; arm: THREE.Bone; rest: THREE.Quaternion; k: number; max: number }> = [], grow = 1.06;
  for (const [side, share, most] of [['l', [0.12, 0.3, 0.5], [0.2, 0.42, 0.75]], ['r', [0.2, 0.42], [0.3, 0.6]]] as Array<['l' | 'r', number[], number[]]>) share.forEach((k, i) => {
    const s = side === 'l' ? 1 : -1, ua = fig.id(`upperarm_${side}`), cl = fig.id(`clavicle_${side}`), pq = new THREE.Quaternion().setFromRotationMatrix(fig.world[cl]), b = new THREE.Bone(), down = (side === 'l' ? [0.62, 0.86, 1.1] : [0.7, 1.0])[i];
    b.position.copy(fig.restP[ua]); const rest = pq.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s * down)).multiply(pq).multiply(fig.restQ[ua]); b.quaternion.copy(rest); doll.bones[cl].add(b);
    const at = fig.at(`upperarm_${side}`); bones.push(b); inv.push(fig.inv[ua].clone().multiply(new THREE.Matrix4().makeTranslation(at)).multiply(new THREE.Matrix4().makeScale(grow, grow, grow)).multiply(new THREE.Matrix4().makeTranslation(-s * GEAR.sh[0], -GEAR.sh[1], -GEAR.sh[2]))); set.push({ b, arm: doll.bones[ua], rest, k, max: most[i] });
  });
  const sk = new THREE.Skeleton(bones, inv), mats = [paint({ color: 0xb6c0c8, kind: 'steel', metal: 0.62, rough: 0.38, freq: 34, bump: 1.4 }, doll.live), paint(HIDE, doll.live)];
  [GEAR.steel, GEAR.hide].forEach((g, i) => { const o = new THREE.SkinnedMesh(g, mats[i]); o.bindMode = THREE.AttachedBindMode; o.bind(sk, new THREE.Matrix4()); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; doll.root.add(o); });
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const x of mats) x.dispose(); sk.dispose(); });
  return () => { for (const { b, arm, rest, k, max } of set) { const a = rest.angleTo(arm.quaternion); b.quaternion.copy(rest).slerp(arm.quaternion, a > 1e-4 ? Math.min(k, max / a) : 0); } };
}
/** 앞치마 자락: 가장자리를 짙게 두르고 그을린 자국을 넣은 뒤, 박음질 실과 리벳을 천의 점에 붙인다 */
function skirtTrim(doll: Doll): () => void {
  let skirt: THREE.Mesh | undefined; doll.root.parent?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== doll.mesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.geometry.attributes.bindPos) skirt = m; }); if (!skirt) return () => {};
  const A = skirt.geometry.attributes, C = A.color as THREE.BufferAttribute, n = C.count, U = 21, V = n / U, P = A.position.array as Float32Array, N = A.normal.array as Float32Array, spots: P3[] = [[0.24, 0.3, 0.55], [0.7, 0.5, 0.5], [0.45, 0.78, 0.6], [0.86, 0.85, 0.5], [0.12, 0.72, 0.4], [0.55, 0.22, 0.35]];
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const u = i / (U - 1), v = j / (V - 1), rim = i === 0 || i === U - 1 || j === V - 1; let k = (rim ? 0.42 : 1) * (1 - 0.22 * ramp(0.6, 1, v) - 0.12 * Math.sin(u * 21 + v * 7) * Math.sin(v * 17)); for (const [a, b, d] of spots) k *= 1 - d * Math.exp(-(((u - a) / 0.09) ** 2) - ((v - b) / 0.06) ** 2); const o = j * U + i; C.setXYZ(o, C.getX(o) * k, C.getY(o) * k, C.getZ(o) * k * 0.98); } C.needsUpdate = true;
  // 박음질: 가장자리 바로 안쪽 점들을 잇는 길 위에 고르게 놓는다. [점 a, 점 b, 섞는 비율]
  const way: number[] = []; for (let j = 1; j < V - 1; j++) way.push(j * U + 1); for (let i = 2; i < U - 1; i++) way.push((V - 2) * U + i); for (let j = V - 3; j > 0; j--) way.push(j * U + U - 2);
  const T = 2, count = (way.length - 1) * T, thread = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd2b483, roughness: 0.9 }), count), pins: number[] = [2, 7, 12, 17].flatMap((j) => [j * U + 1, j * U + U - 2]).concat([(V - 2) * U + 6, (V - 2) * U + 14]), nail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), new THREE.MeshStandardMaterial({ color: 0xdadfe2, roughness: 0.35, metalness: 0.6 }), pins.length);
  for (const o of [thread, nail]) { o.frustumCulled = false; doll.root.parent!.add(o); } const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4();
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const o of [thread, nail]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } });
  return () => {
    const k = doll.root.scale.x, live = doll.live.uMelt.value < 0.05; thread.visible = nail.visible = live; if (!live) return;
    for (let i = 0; i < count; i++) { const s = Math.floor(i / T), p = way[s] * 3, q = way[s + 1] * 3, u = (i % T + 0.5) / T; a.fromArray(P, p); b.fromArray(P, q); z.fromArray(N, p); y.subVectors(b, a); const L = y.length() || 1; y.multiplyScalar(1 / L); x.crossVectors(y, z).normalize(); z.crossVectors(x, y); a.lerp(b, u).addScaledVector(z, 0.002 * k); m.makeBasis(x.multiplyScalar(0.0026 * k), y.multiplyScalar(L / T * 0.6), z.multiplyScalar(0.003 * k)).setPosition(a); thread.setMatrixAt(i, m); }
    for (let i = 0; i < pins.length; i++) { const p = pins[i] * 3, r = 0.0062 * k; a.fromArray(P, p).addScaledVector(z.fromArray(N, p), 0.002 * k); m.makeScale(r, r, r).setPosition(a); nail.setMatrixAt(i, m); } thread.instanceMatrix.needsUpdate = nail.instanceMatrix.needsUpdate = true;
  };
}

/* ───────────── 따로 움직이는 것: 쇳물의 빛 · 분출구의 불길 · 불똥 · 풀무 · 기름통 ───────────── */
interface Cue { /** 분출구 불길의 세기 0~1 */ vent?: (t: number) => number; /** 불똥이 튀는 때와 세기 */ sparks?: P2[]; /** 풀무질의 세기 */ pump?: (t: number) => number; /** 기름통이 손에 있는 때 */ can?: P2 }
const CUES = new Map<Act, Cue>();
const cue = (a: Act, c: Cue): Act => { CUES.set(a, c); return a; };
const lit = (c: number, o: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
/** 가운데가 진하고 가로 흐려지는 둥근 빛 */
function puffGeo(n = 14): THREE.BufferGeometry { const pos: number[] = [0, 0, 0], col: number[] = [1, 1, 1, 1], ix: number[] = []; for (let j = 1; j <= 3; j++) for (let i = 0; i < n; i++) { const a = i / n * PI * 2; pos.push(Math.cos(a) * j / 3, Math.sin(a) * j / 3, 0); col.push(1, 1, 1, [0.6, 0.18, 0][j - 1]); } for (let i = 0; i < n; i++) { const e = (i + 1) % n; ix.push(0, 1 + i, 1 + e); for (let j = 0; j < 2; j++) { const a = 1 + j * n + i, b = 1 + j * n + e; ix.push(a, a + n, b, b, a + n, b + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); return g; }
/** 기름통: 찌그러진 양철통에 붉은 띠와 짧은 주둥이 */
const canGeo = (): THREE.BufferGeometry[] => [turn([[0, -0.075], [0.046, -0.072], [0.05, -0.062], [0.048, 0], [0.05, 0.055], [0.03, 0.075], [0, 0.078]], 12), turn([[0.0505, -0.025], [0.0515, -0.022], [0.0515, 0.022], [0.0505, 0.025]], 12), turn([[0.013, 0.07], [0.012, 0.105], [0.0, 0.107]], 8)];
const FLAMES = 18, SPARKS = 30;
function forgeGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const bone = (n: string) => doll.bones[fig.id(n)], hand = bone('hand_r'), left = bone('hand_l'), back = bone('spine_03'), at = (p: P3, n: string) => new THREE.Vector3(...p).applyMatrix4(fig.inv[fig.id(n)]), q = new THREE.Quaternion();
  const face = (o: THREE.Mesh) => { o.onBeforeRender = (_r, _s, cam) => { o.parent!.getWorldQuaternion(q).invert(); o.quaternion.copy(q.multiply(cam.quaternion)); o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); }; o.frustumCulled = false; return o; };
  const gem = at([GEAR.h[0], GEAR.h[1], GEAR.h[2] + HEAD_Z], 'hand_r'), vent = at([GEAR.h[0], GEAR.h[1], GEAR.h[2] + HEAD_Z + 0.12], 'hand_r'), dir = vent.clone().sub(gem).normalize(), pg = puffGeo(), haloM = lit(0xff7a1c, 0.4); haloM.vertexColors = true; const halo = face(new THREE.Mesh(pg, haloM)); halo.position.copy(gem); hand.add(halo);
  const flames = Array.from({ length: FLAMES }, (_, i) => { const mm = lit(i % 3 ? 0xff7a1e : 0xffd070, 0); mm.vertexColors = true; const o = face(new THREE.Mesh(pg, mm)); o.visible = false; hand.add(o); return { o, mm }; });
  // 풀무: 나무판 둘 사이의 주름 가죽. 판이 벌어지고 오므라든다
  const std = (c: number, r: number, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt }), blow = new THREE.Group(), wd = std(0x9a7650, 0.8), lt = std(0x5d4436, 0.8), mt = std(0xb6c0c8, 0.4, 0.6); blow.matrixAutoUpdate = false; const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(fig.inv[fig.id('spine_03')]).multiply(M([0.068, 1.27, -0.19], [0, 0, 0])); back.add(holder); blow.matrixAutoUpdate = true; holder.add(blow);
  const pad = (z: number, r: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.62, 0.17, 12, 1).scale(1, 1, 0.001 + 0.12).translate(0, 0, 0), wd); o.position.z = z; o.castShadow = true; blow.add(o); return o; }; pad(0, 0.055); const outer = pad(-0.06, 0.055), fold = new THREE.Mesh(turn([[0.05, 0], [0.036, 0.16], [0.05, 0.33], [0.036, 0.5], [0.05, 0.66], [0.036, 0.83], [0.05, 1]], 14).rotateX(-PI / 2).scale(1, 1.5, 1), lt); fold.castShadow = true; blow.add(fold); const pipe = new THREE.Mesh(turn([[0.013, 0], [0.008, -0.07]], 8), mt); pipe.position.set(0, -0.08, -0.02); blow.add(pipe);
  // 던지는 기름통
  const can = new THREE.Group(), tin = std(0x9aa4aa, 0.45, 0.6), band = std(0xc23c2a, 0.7); canGeo().forEach((g, i) => { const o = new THREE.Mesh(g, i === 1 ? band : i ? mt : tin); o.castShadow = true; can.add(o); }); can.position.copy(at(GEAR.can, 'hand_l')); can.quaternion.setFromRotationMatrix(fig.inv[fig.id('hand_l')]); can.visible = false; left.add(can);
  // 불똥
  const pos = new Float32Array(SPARKS * 6), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); const sm = new THREE.LineBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }), sp = new THREE.LineSegments(sg, sm); sp.frustumCulled = false; sp.visible = false; doll.root.add(sp);
  const P = new Float32Array(SPARKS * 3), V = new Float32Array(SPARKS * 3), T = new Float32Array(SPARKS).fill(9), o = new THREE.Vector3(), inv = new THREE.Matrix4(); let clock = 0, was = -1, last: Act | null = null, n = 0, pump = 0, fire = 0, phase = 0, idle = 1;
  const spray = (k: number): void => { o.copy(gem); hand.localToWorld(o); o.applyMatrix4(inv.copy(doll.root.matrixWorld).invert()); for (let c = Math.round(16 * k); c > 0; c--) { const i = n++ % SPARKS, a = rnd(n) * PI * 2, r = 0.6 + 1.6 * rnd(n + 1); T[i] = 0; P[i * 3] = o.x; P[i * 3 + 1] = Math.max(0.06, o.y); P[i * 3 + 2] = o.z; V[i * 3] = Math.cos(a) * r * k; V[i * 3 + 1] = (0.8 + 2.4 * rnd(n + 2)) * (0.6 + 0.4 * k); V[i * 3 + 2] = Math.sin(a) * r * k; } };
  const lift = pauldrons(doll, fig), trim = skirtTrim(doll);
  return (act, t, dead, dt) => {
    lift(); trim(); clock += dt; const c = act ? CUES.get(act) : undefined, melt = 1 - Math.min(1, doll.live.uMelt.value); if (act !== last) { was = -1; last = act; }
    const hot = doll.live.uHeat.value; haloM.opacity = 0.36 * Math.min(2, hot) * melt; halo.scale.setScalar(0.2 + 0.07 * Math.min(3, hot) + 0.01 * Math.sin(clock * 5) + 0.006 * Math.sin(clock * 13)); halo.visible = melt > 0.1;
    // 분출구의 불길: 앞으로 밀려 나가며 커지고 옅어진다. 쉴 때도 작은 불씨가 넘실거린다
    fire += ((c?.vent?.(t) ?? 0) - fire) * (1 - Math.exp(-dt * 14)); for (let i = 0; i < FLAMES; i++) { const { o: b, mm } = flames[i], k = Math.max(fire, i < 3 && dead < 0 ? 0.16 : 0); b.visible = k > 0.02 && melt > 0.1; if (!b.visible) continue; const v = (clock * (2.1 + 0.5 * rnd(i)) + i / FLAMES) % 1, l = (0.02 + 0.62 * v * k); b.position.copy(vent).addScaledVector(dir, l); b.position.x += 0.03 * k * Math.sin(i * 5 + clock * 9) * v; b.position.y += 0.03 * k * Math.cos(i * 3 + clock * 11) * v; b.scale.setScalar((0.045 + 0.17 * v) * Math.sqrt(k)); mm.opacity = 0.62 * (1 - v) * ramp(0, 0.12, v) * melt; }
    // 풀무질
    pump += ((c?.pump?.(t) ?? 0.12) - pump) * (1 - Math.exp(-dt * 10)); phase += dt * (2.2 + 16 * pump); const open = 0.045 + 0.014 * Math.sin(phase) + 0.03 * pump * Math.sin(phase); outer.position.z = -open; fold.scale.z = open;
    can.visible = !!c?.can && t >= c.can[0] && t < c.can[1];
    // 불똥
    if (c?.sparks) for (const [b, k] of c.sparks) if (was < b && t >= b) spray(k); was = t; if (dead < 0 && (idle -= dt) < 0) { idle = 0.9 + rnd(n) * 1.4; spray(0.16); }
    let on = false; for (let i = 0; i < SPARKS; i++) { if ((T[i] += dt) > 0.75) { for (let e = 0; e < 6; e++) pos[i * 6 + e] = 0; continue; } on = true; V[i * 3 + 1] -= 7.5 * dt; for (let e = 0; e < 3; e++) P[i * 3 + e] += V[i * 3 + e] * dt; if (P[i * 3 + 1] < 0.02) { P[i * 3 + 1] = 0.02; V[i * 3 + 1] *= -0.35; } const k = 0.045 * (1 - T[i] / 0.75); for (let e = 0; e < 3; e++) { pos[i * 6 + e] = P[i * 3 + e]; pos[i * 6 + 3 + e] = P[i * 3 + e] - V[i * 3 + e] * k; } } sp.visible = on && melt > 0.1; if (on) sg.attributes.position.needsUpdate = true;
  };
}

/* ───────────── 걸어 다니는 고철 화로 ───────────── */
/** 화로의 쇳조각들을 자리와 재질마다 하나로 합친 것. 한 번만 짓고 모든 화로가 나눠 쓴다 (리벳 하나하나를 따로 그리면 화로 하나에 그리기 명령이 백 번을 넘는다) */
type SmelterMat = 'iron' | 'pale' | 'rust' | 'glow';
const SMELT = once(() => {
  const all = new Map<string, THREE.BufferGeometry[]>(), put = (to: string, g: THREE.BufferGeometry, m: SmelterMat, x?: THREE.Matrix4): void => { if (x) g.applyMatrix4(x); const q = g.index ? g.toNonIndexed() : g, k = `${to}|${m}`; for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); const l = all.get(k); if (l) l.push(q); else all.set(k, [q]); };
  // 몸통: 배가 부른 여덟모 무쇠통, 층층 쇠테와 리벳, 덧댄 녹슨 쇳조각
  put('belly', turn([[0, 0], [0.24, 0.0], [0.3, 0.03], [0.345, 0.16], [0.35, 0.3], [0.3, 0.46], [0.24, 0.53], [0.0, 0.55]], 12, 0.5), 'iron'); for (const [y, r] of [[0.045, 0.312], [0.4, 0.33], [0.53, 0.246]] as P2[]) put('belly', turn([[r - 0.01, y - 0.022], [r + 0.012, y - 0.018], [r + 0.012, y + 0.018], [r - 0.01, y + 0.022]], 12, 0.5), 'pale');
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; if (Math.abs(Math.sin(a / 2)) > 0.3) put('belly', ball(0.013, undefined, undefined, 6), 'pale', M([Math.sin(a) * 0.342, 0.4, Math.cos(a) * 0.342])); put('belly', ball(0.012, undefined, undefined, 6), 'pale', M([Math.sin(a) * 0.324, 0.045, Math.cos(a) * 0.324])); }
  for (const [a, y, w, h, r] of [[1.5, 0.23, 0.2, 0.17, 0.1], [-1.7, 0.21, 0.17, 0.2, -0.14], [2.7, 0.24, 0.22, 0.14, -0.05]]) { const X = M([Math.sin(a) * 0.342, y, Math.cos(a) * 0.342], [0, a, r]); put('belly', soft(w, h, 0.03, 0.006), 'rust', X); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put('belly', ball(0.011, undefined, undefined, 6), 'pale', X.clone().multiply(M([sx * (w / 2 - 0.022), sy * (h / 2 - 0.022), 0.018]))); }
  // 아궁이: 달아오른 입과 창살, 눈썹 같은 차양
  put('belly', new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20).rotateX(PI / 2).scale(1.12, 0.82, 1), 'glow', M([0, 0.215, 0.318], [-0.04, 0, 0])); put('belly', new THREE.TorusGeometry(0.152, 0.024, 8, 24).scale(1.12, 0.84, 1), 'pale', M([0, 0.215, 0.34], [-0.04, 0, 0])); for (let i = -2; i <= 2; i++) put('belly', soft(0.02, 0.24 - Math.abs(i) * 0.03, 0.022, 0.005), 'iron', M([i * 0.056, 0.215, 0.352])); put('belly', soft(0.4, 0.03, 0.1, 0.01), 'rust', M([0, 0.362, 0.36], [0.35, 0, 0.03]));
  for (const s of [1, -1]) put('belly', new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10).rotateX(PI / 2), 'glow', M([s * 0.1, 0.445, 0.27], [0, s * 0.2, 0]));
  // 굴뚝: 살짝 기운 두 마디, 갓을 씌웠다
  put('stack', turn([[0.075, 0], [0.07, 0.17], [0.082, 0.175], [0.082, 0.2], [0.066, 0.205], [0.064, 0.34], [0.09, 0.36], [0.09, 0.385], [0.058, 0.38], [0.055, 0.2]], 12), 'iron'); put('stack', turn([[0.078, 0.255], [0.07, 0.29], [0.066, 0.255]], 12), 'rust'); put('stack', turn([[0, 0.352], [0.056, 0.35]], 12), 'glow');
  put('belly', sweep([[0.2, 0.44, -0.12], [0.3, 0.55, -0.14], [0.32, 0.36, -0.2], [0.27, 0.16, -0.24]], [[0.028, 0.028]], { seg: 16 }), 'rust'); put('belly', new THREE.TorusGeometry(0.055, 0.011, 6, 16), 'pale', M([0.13, 0.57, 0.05], [PI / 2, 0, 0])); put('belly', new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6), 'pale', M([0.13, 0.545, 0.05]));
  // 네 다리
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z], i) => { put(`leg${i}`, sweep([[0, 0.02, 0], [x * 0.09, -0.06, z * 0.07], [x * 0.085, -0.2, z * 0.07], [x * 0.1, -0.29, z * 0.085]], [[0.06, 0.06], [0.054, 0.054], [0.046, 0.046], [0.052, 0.052]], { seg: 10 }), 'iron'); put(`leg${i}`, soft(0.12, 0.055, 0.14, 0.016), 'pale', M([x * 0.1, -0.312, z * 0.085 + 0.015])); put(`leg${i}`, ball(0.052, undefined, undefined, 9), 'rust', M([x * 0.09, -0.06, z * 0.07])); });
  return [...all].map(([k, l]) => { const [to, mat] = k.split('|'), g = mergeGeometries(l)!; for (const q of l) q.dispose(); return { to, mat: mat as SmelterMat, g }; });
});
/**
 * 고철 화로. 땅이 y=0, 키는 사람(1.83)의 3분의 2. 앞은 +z.
 * heat 0~1 달아오름 · rise 0~1 땅에서 솟아 자리 잡음 · burst 0~1 터져 흩어짐
 */
export function smelter(tint = 0xff8a2a, scale = 1): { root: THREE.Group; update(t: number, heat: number, rise: number, burst: number): void; dispose(): void } {
  const root = new THREE.Group(), body = new THREE.Group(), C = new THREE.Color(tint), geos: THREE.BufferGeometry[] = []; root.scale.setScalar(scale); root.add(body);
  const iron = new THREE.MeshStandardMaterial({ color: 0x7d8893, roughness: 0.5, metalness: 0.5, emissive: C, emissiveIntensity: 0 }), pale = new THREE.MeshStandardMaterial({ color: 0xaeb8bf, roughness: 0.42, metalness: 0.6 }), rust = new THREE.MeshStandardMaterial({ color: 0x7c5a48, roughness: 0.85, metalness: 0.25 }), glow = new THREE.MeshBasicMaterial({ color: tint }), haloM = lit(tint, 0.4), fireM = lit(tint, 0.8), smokeM = new THREE.MeshBasicMaterial({ color: 0x4a4644, transparent: true, opacity: 0.4, depthWrite: false, vertexColors: true }), poolM = lit(tint, 0.5); haloM.vertexColors = fireM.vertexColors = poolM.vertexColors = true;
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x?: THREE.Matrix4) => { if (x) g.applyMatrix4(x); geos.push(g); const o = new THREE.Mesh(g, m); o.castShadow = !m.transparent; o.receiveShadow = !m.transparent; to.add(o); return o; };
  const belly = new THREE.Group(); body.add(belly); belly.position.y = 0.215; belly.scale.setScalar(1.1);
  // 쇳조각: 몸통과 굴뚝, 다리마다 재질 수만큼만 그린다
  const metals = { iron, pale, rust, glow }, fill = (to: THREE.Object3D, name: string): void => { for (const s of SMELT()) if (s.to === name) { const o = new THREE.Mesh(s.g, metals[s.mat]); o.castShadow = o.receiveShadow = true; to.add(o); } }, stack = new THREE.Group(); stack.position.set(-0.07, 0.5, -0.09); stack.rotation.set(-0.12, 0, 0.1); belly.add(stack); fill(belly, 'belly'); fill(stack, 'stack');
  // 네 다리: 짧은 무쇠 다리를 번갈아 들며 뒤뚱거린다
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z], i) => { const g = new THREE.Group(); g.position.set(x * 0.22, 0.25, z * 0.2); g.scale.set(1.2, 0.735, 1.2); body.add(g); fill(g, `leg${i}`); return { g, p: i === 0 || i === 3 ? 0 : PI }; });
  // 빛·불꽃·연기
  const pg = puffGeo(18), halo = put(body, pg, haloM), pool = put(root, pg.clone().rotateX(-PI / 2), poolM); halo.position.set(0, 0.46, 0.44); pool.position.y = 0.03; const FN = 7, tong = Array.from({ length: FN }, () => { const o = new THREE.Mesh(pg, fireM); o.frustumCulled = false; stack.add(o); return o; }), smoke = Array.from({ length: 5 }, () => { const mm = smokeM.clone(), o = new THREE.Mesh(pg, mm); o.frustumCulled = false; root.add(o); return { o, mm }; }), qw = new THREE.Quaternion();
  for (const o of [halo, ...tong, ...smoke.map((z) => z.o)]) o.onBeforeRender = (_r, _s, cam) => { o.parent!.getWorldQuaternion(qw).invert(); o.quaternion.copy(qw.multiply(cam.quaternion)); o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); };
  // 터질 때 흩어지는 쇳조각
  const N = 34, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 0.8), iron, N), hotB = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), glow, N), X = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(), base = C.clone(), hi = C.clone().lerp(new THREE.Color(0xfff0b0), 0.55); bits.castShadow = true; for (const b of [bits, hotB]) { b.frustumCulled = false; b.visible = false; root.add(b); }
  return {
    root,
    update(t, heat, rise, burst) {
      const u = Math.min(1, Math.max(0, burst)), r = Math.min(1, Math.max(0, rise)), up = 1 - (1 - r) ** 3, pop = r < 1 ? 1 + 0.1 * Math.sin(r * PI) : 1, swell = 1 + 0.16 * ramp(0, 0.12, u), gone = u > 0.12, tick = t * 5.2, step = r >= 1 ? 1 : 0;
      body.visible = r > 0.001 && !gone; body.position.y = -1.3 * (1 - up) + 0.012 * step * Math.abs(Math.sin(tick)); body.scale.set(swell / Math.sqrt(pop), pop * swell, swell / Math.sqrt(pop)); const shake = 0.02 * ramp(0.6, 1, heat) + 0.05 * (u > 0 ? 1 : 0); belly.rotation.set(0.02 * Math.sin(t * 23) * heat, shake * Math.sin(t * 31), 0.035 * Math.sin(tick) * step); belly.position.y = 0.215 + 0.012 * Math.sin(t * 4) * heat; stack.rotation.z = 0.1 + 0.03 * Math.sin(t * 9) * heat;
      for (const l of legs) { const w = Math.sin(tick + l.p); l.g.rotation.x = 0.16 * w * step; l.g.position.y = 0.25 + 0.03 * Math.max(0, Math.cos(tick + l.p)) * step; }
      glow.color.copy(base).lerp(hi, 0.5 * heat + 0.12 * Math.sin(t * 7) * heat + 0.5 * u).multiplyScalar(0.55 + 1.1 * heat + 1.2 * ramp(0, 0.12, u)); iron.emissiveIntensity = 0.01 + 0.07 * heat * heat + 0.5 * hump(0, 0.1, 0.15, 0.35, u); haloM.opacity = body.visible ? (0.18 + 0.42 * heat) * (0.9 + 0.1 * Math.sin(t * 11)) : 0; halo.scale.setScalar(0.32 + 0.22 * heat); poolM.opacity = up * (0.12 + 0.35 * heat) * (1 - ramp(0.2, 0.8, u)) + 0.7 * hump(0, 0.1, 0.15, 0.5, u); pool.scale.setScalar(0.75 + 0.3 * heat + 1.4 * Math.sqrt(u));
      tong.forEach((o, i) => { const v = (t * (1.7 + 0.4 * rnd(i)) + i / FN) % 1; o.position.set(0.025 * Math.sin(i * 4 + t * 8) * v, 0.36 + (0.12 + 0.3 * heat) * v, 0); o.scale.setScalar(Math.max(0.001, (0.075 + 0.05 * heat) * (1 - 0.75 * v) * ramp(0, 0.15, v) * (0.3 + 0.9 * heat))); }); fireM.opacity = 0.8;
      smoke.forEach(({ o, mm }, i) => { const v = (t * 0.42 + i / 5) % 1; o.visible = r > 0.7; o.position.set(-0.1 + 0.12 * v + 0.05 * Math.sin(i * 3 + t), 1.2 + 0.95 * v, -0.14 - 0.1 * v); o.scale.setScalar(0.08 + 0.2 * v); mm.opacity = 0.34 * ramp(0, 0.2, v) * (1 - v) * (0.4 + 0.6 * heat) * (1 - ramp(0.5, 1, u)); });
      bits.visible = hotB.visible = gone && u < 1; if (bits.visible) { const T = (u - 0.12) * 1.25; for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const b = k ? hotB : bits, j = i + k * 60, a = j * 2.4, v = (0.7 + 1.5 * rnd(j)) * (1 + 0.4 * k), y = Math.max(0.04, 0.4 + 0.35 * rnd(j + 8) + (1.8 + 2.8 * rnd(j + 5)) * T - 5.4 * T * T), d = 0.2 + v * Math.min(T, 0.8); p.set(Math.cos(a) * d, y, Math.sin(a) * d); e.set(j + T * 9, j * 2, T * 7); q.setFromEuler(e); const z = (k ? 0.026 : 0.045 + 0.06 * rnd(j + 3)) * (1 - ramp(0.7, 1, u)); s.setScalar(z); X.compose(p, q, s); b.setMatrixAt(i, X); } bits.instanceMatrix.needsUpdate = hotB.instanceMatrix.needsUpdate = true; }
    },
    dispose() { root.removeFromParent(); for (const g of geos) g.dispose(); bits.geometry.dispose(); hotB.geometry.dispose(); bits.dispose(); hotB.dispose(); for (const x of [iron, pale, rust, glow, haloM, fireM, smokeM, poolM, ...smoke.map((z) => z.mm)]) x.dispose(); },
  };
}

/* ───────────── 동작 ───────────── */
/** 쉴 때: 머리를 오른쪽 앞 낮게 늘어뜨려 두 손으로 비스듬히 든다 */
const REST: P3 = [1, -0.52, -1.42];
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 두 손으로 망치를 드는 바탕 팔 자세 */
const carry = (k: number): Bend => ({ upperarm_r: [-0.1 * k, 0, 0], lowerarm_r: [-0.2 * k, 0, 0.1 * k] });
/** 내리찍기의 뼈대: 어깨 너머로 끌어올려(up) 온몸을 실어 내리친다(dn) */
const smash = (up: number, dn: number, deep = 1): Bend => ({ ...squat(0.1 * up + 0.42 * dn * deep, 0.1 * up + 0.5 * dn * deep), spine_01: [-0.1 * up + 0.2 * dn, -0.06 * up, 0], spine_02: [-0.16 * up + 0.24 * dn, -0.16 * up + 0.08 * dn, 0], spine_03: [-0.16 * up + 0.18 * dn, -0.18 * up + 0.1 * dn, 0], neck_01: [0.05 * up - 0.08 * dn, 0, 0], Head: [0.12 * up - 0.12 * dn, 0.3 * up - 0.14 * dn, 0], clavicle_r: [0, 0, -0.14 * up], upperarm_r: [-1.95 * up - 0.75 * dn, 0, -0.1 * up + 0.12 * dn], lowerarm_r: [-1.1 * up - 0.12 * dn, 0, 0.1 * dn] });
/** 망치 머리의 높이: 쉬는 높이 → 어깨 뒤(2.45) → 앞 아래(end). 휘두르는 동안 머리가 손보다 늦게 따라온다 */
const slam: Act = { two: 0.95, keys: [[0, 'idle', 0], [1.05, 'idle', 0.7]], hit: 0.42, trail: [[0.3, 0.5]], heat: (t) => 1 + 1.6 * hump(0.2, 0.42, 0.5, 0.9, t),
  point: (t) => [1, REST[1] + 3.1 * ramp(0.02, 0.27, t) * (1 - ramp(0.31, 0.43, t)) - 0.1 * ramp(0.31, 0.43, t) + 0.16 * bell(0.52, 0.05, t) + 0.1 * ramp(0.62, 0.95, t), REST[2] * (1 - hump(0.02, 0.2, 0.62, 1.0, t))],
  bend: (t) => smash(hump(0, 0.26, 0.3, 0.41, t), hump(0.31, 0.43, 0.58, 1.02, t)), sway: (t) => ({ fwd: -0.05 * hump(0, 0.24, 0.3, 0.38, t) + 0.12 * hump(0.32, 0.43, 0.6, 1.0, t), up: 0.03 * hump(0.08, 0.27, 0.3, 0.38, t) }) };
const swing: Act = { two: 0.95, keys: [[0, 'idle', 0.4], [1.05, 'idle', 1.1]], hit: 0.41, trail: [[0.24, 0.56]], heat: (t) => 1 + 1.4 * hump(0.2, 0.38, 0.46, 0.9, t),
  // 옆으로 휘두르기: 무릎을 낮추며 오른쪽 뒤로 감았다가 허리를 풀어 크게 후려친다. 망치 무게에 몸이 왼쪽으로 끌려간다
  point: (t) => { const f = hump(0, 0.2, 0.66, 1.0, t); return [1, REST[1] + (-REST[1] - 0.06 + 0.32 * hump(0.4, 0.58, 0.62, 0.9, t)) * f, REST[2] * (1 - f) + f * (-1.55 + 2.85 * ramp(0.24, 0.55, t))]; },
  bend: (t) => { const w = hump(0, 0.22, 0.25, 0.4, t), s = hump(0.27, 0.5, 0.64, 1.0, t), b = hump(0.05, 0.3, 0.55, 0.95, t); return { ...squat(0.22 * b, 0.26 * b), spine_01: [0.08 * b, -0.2 * w + 0.16 * s, 0], spine_02: [0.08 * b, -0.28 * w + 0.26 * s, 0], spine_03: [0.06 * b, -0.28 * w + 0.28 * s, 0], Head: [-0.12 * b, 0.62 * w - 0.5 * s, 0], upperarm_r: [-0.1 * w - 0.95 * s, 0, -0.42 * w + 0.2 * s], lowerarm_r: [-0.75 * w - 0.4 * s, 0, 0.25 * s] }; }, sway: (t) => ({ yaw: -0.2 * hump(0, 0.22, 0.25, 0.4, t) + 0.3 * hump(0.27, 0.52, 0.64, 1.0, t), fwd: 0.09 * hump(0.26, 0.42, 0.6, 0.98, t) }) };
CUES.set(slam, { sparks: [[0.43, 0.8]] }); CUES.set(swing, { sparks: [[0.39, 0.5]] });
const breath = cue({ two: 0.95, keys: [[0, 'idle', 0], [1.22, 'idle', 0.8]], heat: (t) => 1 + 2.4 * hump(0, 0.12, 0.95, 1.2, t),
  // 풀무질: 망치를 앞으로 겨눠 1초 동안 불을 뿜으며 좌우로 훑는다. 걸으면서 할 수 있게 윗몸만 쓴다. 뿜는 힘에 몸이 뒤로 밀려 떤다
  point: (t) => { const f = hump(0, 0.12, 0.98, 1.2, t); return [1, REST[1] * (1 - f) + f * (-0.1 + 0.03 * Math.sin(t * 40)), REST[2] * (1 - f) + f * (-0.5 * Math.cos(ramp(0.08, 0.98, t) * PI))]; },
  bend: (t) => { const f = hump(0, 0.12, 0.98, 1.2, t), y = -Math.cos(ramp(0.08, 0.98, t) * PI) * f, z = 0.012 * Math.sin(t * 52) * f, p = 0.05 * Math.sin(t * 14) * f; return { spine_01: [-0.02 * f, 0.08 * y, 0], spine_02: [-0.05 * f + z, 0.12 * y, 0], spine_03: [-0.04 * f + z + p * 0.4, 0.14 * y, 0], Head: [0.08 * f, -0.12 * y, 0], upperarm_r: [0.12 * f + p, 0, -0.18 * f], lowerarm_r: [-1.15 * f, 0, 0.05 * f] }; } } as Act, { vent: (t) => hump(0.02, 0.12, 0.94, 1.08, t), pump: (t) => hump(0, 0.1, 0.95, 1.15, t), sparks: [[0.1, 0.3], [0.4, 0.25], [0.7, 0.25], [0.95, 0.3]] });
const oil = cue({ two: 0, keys: [[0, 'idle', 0], [1.0, 'idle', 0.7]], point: () => REST,
  // 기름통 던지기: 허리춤에서 꺼내 뒤로 흔들었다가, 무릎을 낮추며 밑에서 위로 던져 올린다 (0.38초에 손을 떠난다)
  bend: (t) => { const w = hump(0.02, 0.2, 0.24, 0.36, t), th = hump(0.24, 0.4, 0.52, 0.95, t), b = hump(0.05, 0.26, 0.34, 0.6, t); return { ...squat(0.22 * b, 0.28 * b), spine_01: [0.12 * w - 0.02 * th, 0.05 * w, 0], spine_02: [0.12 * w - 0.05 * th, 0.18 * w - 0.2 * th, 0], spine_03: [0.08 * w - 0.05 * th, 0.2 * w - 0.22 * th, 0], Head: [-0.16 * w, -0.3 * w + 0.32 * th, 0], clavicle_l: [0, 0, 0.1 * th], upperarm_l: [0.95 * w - 1.35 * th, 0, 0.14 * w + 0.12 * th], lowerarm_l: [-0.2 * w - 0.45 * th, 0, 0], hand_l: [0.35 * w - 0.4 * th, 0, 0], ...carry(1) }; }, sway: (t) => ({ fwd: -0.03 * hump(0.02, 0.2, 0.24, 0.34, t) + 0.08 * hump(0.26, 0.4, 0.52, 0.92, t) }) } as Act, { can: [0.04, 0.38] });
const furnace = cue({ two: 0.95, keys: [[0, 'idle', 0], [1.35, 'idle', 0.8]], trail: [[0.36, 0.52]], heat: (t) => 1 + 2.4 * hump(0.2, 0.5, 0.75, 1.3, t),
  // 화로 소환: 온몸을 젖혀 높이 들었다가 0.5초에 땅을 부순다. 눌러 박은 채 버티다, 솟아오르는 화로를 올려다보며 몸을 편다
  point: (t) => [1, REST[1] + 3.2 * ramp(0.02, 0.32, t) * (1 - ramp(0.38, 0.5, t)) - 0.36 * hump(0.38, 0.5, 0.8, 1.3, t) + 0.08 * bell(0.58, 0.04, t), REST[2] * (1 - hump(0.02, 0.2, 0.86, 1.3, t))],
  bend: (t) => { const u = hump(0.72, 0.95, 1.05, 1.3, t), q = smash(1.1 * hump(0, 0.32, 0.37, 0.49, t), 1.1 * hump(0.38, 0.51, 0.72, 1.12, t), 1.6); q.Head = [q.Head![0] - 0.28 * u, q.Head![1], 0]; q.spine_03 = [q.spine_03![0] - 0.08 * u, q.spine_03![1], 0]; return q; }, sway: (t) => ({ fwd: -0.05 * hump(0, 0.3, 0.36, 0.46, t) + 0.12 * hump(0.4, 0.51, 0.8, 1.25, t), up: 0.04 * hump(0.1, 0.32, 0.37, 0.46, t) + 0.007 * Math.sin(t * 60) * hump(0.5, 0.52, 0.56, 0.7, t) }) } as Act, { sparks: [[0.5, 1.1], [0.62, 0.5]], pump: (t) => hump(0.5, 0.6, 1, 1.3, t) });
/** 불기둥: 도는 정도. 천천히 떼어 점점 빨라진다 */
const spin = (t: number) => PI * 4 * (0.35 * ramp(0.14, 0.75, t) + 0.65 * ramp(0.4, 1.06, t));
const pillar = cue({ whole: true, two: 0.95, keys: [[0, 'idle', 0], [1.9, 'idle', 1.1]], trail: [[0.3, 1.38]], heat: (t) => 1.2 + 2.8 * hump(0.1, 0.9, 1.45, 1.9, t),
  // 망치를 오른쪽으로 물려 몸을 감고, 무게에 끌려 두 바퀴를 돈 뒤 그 힘을 그대로 머리 위로 넘겨 1.3초에 내리꽂는다
  point: (t) => { const fl = hump(0, 0.18, 1.0, 1.14, t), up = hump(1.0, 1.15, 1.18, 1.31, t), dn = hump(1.18, 1.31, 1.58, 1.88, t), r = 1 - Math.min(1, fl + up + dn); return [1, REST[1] * r + fl * (-0.02 + 0.28 * ramp(0.5, 1.0, t)) + 2.3 * up - 0.88 * dn + 0.1 * bell(1.4, 0.05, t), REST[2] * r - 0.9 * fl]; },
  bend: (t) => { const w = hump(0, 0.18, 1.0, 1.15, t), up = hump(1.0, 1.15, 1.18, 1.3, t), dn = hump(1.18, 1.32, 1.5, 1.86, t), a = spin(t), st = hump(0.2, 0.32, 0.98, 1.08, t), q = smash(up, dn * 1.15, 1.6); const add = (k: string, v: P3) => { const o = q[k] ?? [0, 0, 0]; q[k] = [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; }; const l = Math.max(0, Math.sin(a * 1.5)) * st, r = Math.max(0, -Math.sin(a * 1.5)) * st; add('thigh_l', [-0.18 * w - 0.45 * l, 0, 0.1 * w]); add('calf_l', [0.3 * w + 0.7 * l, 0, 0]); add('foot_l', [-0.12 * w, 0, 0]); add('thigh_r', [-0.18 * w - 0.45 * r, 0, -0.1 * w]); add('calf_r', [0.3 * w + 0.7 * r, 0, 0]); add('foot_r', [-0.12 * w, 0, 0]); add('spine_01', [-0.06 * w, -0.14 * w, 0]); add('spine_02', [-0.08 * w, -0.2 * w, 0.06 * w]); add('spine_03', [-0.06 * w, -0.2 * w, 0.06 * w]); add('Head', [0.04 * w, 0.34 * w, 0]); add('upperarm_r', [-0.55 * w, 0, -0.5 * w]); add('lowerarm_r', [-0.12 * w, 0, 0]); return q; },
  sway: (t) => ({ yaw: spin(t), up: -0.05 * hump(0.05, 0.2, 0.95, 1.05, t) + 0.09 * hump(1.02, 1.16, 1.19, 1.3, t) + 0.008 * Math.sin(t * 60) * hump(1.31, 1.33, 1.38, 1.55, t), fwd: 0.1 * hump(1.16, 1.32, 1.55, 1.86, t), pitch: -0.07 * hump(0.2, 0.5, 0.95, 1.08, t) }) } as Act, { sparks: [[0.45, 0.3], [0.65, 0.35], [0.85, 0.4], [1.31, 1.4], [1.45, 0.6]], vent: (t) => 0.7 * hump(0.25, 0.6, 1.2, 1.35, t), pump: (t) => hump(0.1, 0.4, 1.2, 1.6, t) });

export const ignaMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.15, heft: 0.75, lean: 0.04, poise: 0.45, grip: { at: [G[0], G[1], G[2] - 0.29], k: 0.92 }, point: { idle: REST, run: [1, 2.72, -0.1] }, gear: forgeGear,
  // 걸음: 망치를 오른어깨에 메고 두 손으로 자루를 당겨 쥔다. 디딜 때마다 망치 무게가 어깨를 누른다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4), lag = 0.5 + 0.5 * Math.cos(ph * PI * 4 - 0.9); return { up: -0.014 * d, bend: { spine_02: [0.05 + 0.03 * lag, -0.05 * s, 0.03 * s], spine_03: [0.03 + 0.03 * lag, -0.03 * s, 0.03], Head: [-0.08 - 0.04 * lag, 0.07 * s, 0], clavicle_r: [0, 0, -0.06 + 0.05 * lag], upperarm_r: [-0.3 + 0.06 * lag, 0, 0.04], lowerarm_r: [-1.72 + 0.08 * lag, 0, 0.16] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.5], b: [G[0], G[1], G[2] + HEAD_Z + 0.13], color: 0xffa040 }],
  attacks: [slam, swing],
  casts: { ign_breath: breath, ign_oil: oil, mech_igna: furnace, ult: pillar },
  // 쓰러짐: 휘청이다 망치를 짚고 버텨 보지만 무릎이 꺾이고, 자루에 이마를 기댄 채 천천히 가라앉는다. 쇳물의 빛도 식는다
  death: { keys: [[0, 'hit', 0.05], [0.24, 'hit', 0.24], [1.05, 'kneel', 0.72], [1.7, 'kneel', 0.86], [2.5, 'kneel', 0.9]], heat: (t) => 1.1 - 0.95 * ramp(0.9, 2.3, t), sway: (t) => ({ fwd: -0.07 * bell(0.18, 0.1, t), up: -0.015 * ramp(1.3, 2.2, t) }),
    bend: (t) => { const k = ramp(0.25, 1.0, t), s = ramp(1.1, 2.2, t); return { spine_01: [-0.12 * k, 0, 0], spine_02: [-0.16 * k + 0.05 * s, 0, 0.03 * s], spine_03: [-0.16 * k + 0.07 * s, 0, 0.04 * s], neck_01: [0.12 * s, 0, 0], Head: [0.22 * s, 0.12 * s, 0.06 * s], upperarm_r: [-0.42 * k - 0.12 * s, 0, 0.12 * k], lowerarm_r: [0.15 * k - 0.13 * s, 0, 0.12 * k], hand_r: [1.91 * k + 0.12 * ramp(1.05, 1.8, t) + 0.08 * ramp(1.75, 2.5, t), 0, 0], upperarm_l: [0.1 * k, 0, -0.05 * k], lowerarm_l: [0.1 * k, 0, -0.3 * k] }; } },
  clothLooks: [HIDE],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.3, stiff: 0.34, wind: 0.3, pleat: [2, 0.006], drop: [0, -1, 0.05], hem: (u) => 0.93 + 0.07 * Math.sin(u * PI), top: [[-0.128, 0.945, 0.112], [-0.08, 0.94, 0.138], [-0.031, 0.938, 0.148], [0.031, 0.938, 0.148], [0.08, 0.94, 0.138], [0.128, 0.945, 0.112]] }],
};
/** 귀환 자세 (home.ts): 망치로 땅을 두 번 두드려 불고리를 일으키고, 망치를 세워 짚고 선다 */
export const ignaHome: Act = cue({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, two: 0.95, heat: (t) => 1 + 2.2 * ramp(0.5, 1.6, t),
  point: (t) => { const beat = (a: number) => ramp(a, a + 0.3, t) * (1 - ramp(a + 0.34, a + 0.46, t)), r = 1 - ramp(0, 0.3, t); return [1, -0.55 - 0.17 * r + 2.7 * (beat(0.05) + beat(1.05)) - 0.75 * ramp(2.1, 2.7, t), REST[2] * r]; },
  bend: (t) => { const u = hump(0.05, 0.34, 0.38, 0.5, t) + hump(1.05, 1.34, 1.38, 1.5, t), d = hump(0.39, 0.51, 0.7, 1.15, t) + hump(1.39, 1.51, 1.8, 2.5, t), st = ramp(2.2, 2.9, t), q = smash(u, d); q.upperarm_r = [q.upperarm_r![0] - 0.45 * st, 0, q.upperarm_r![2]]; q.lowerarm_r = [q.lowerarm_r![0] - 0.35 * st, 0, 0.2 * st]; q.Head = [q.Head![0] - 0.18 * st, q.Head![1], 0]; return q; } } as Act, { sparks: [[0.5, 1], [1.5, 1.2], [2.6, 0.4], [3.4, 0.5], [4.2, 0.7]], pump: (t) => ramp(1.5, 2, t) });
