/**
 * 칼릭스: 돌 파수꾼 기록지기. 돌두건을 쓴 잿빛 얼굴과 긴 목, 온몸에 가는 금빛 글자를 새겼다. 오른쪽 가슴 한 뼘만 비워 두었다.
 * 등에 진 비석은 머리 뒤로 솟고, 칠 때는 두 손으로 뽑아 넘겨 내리친다. 하늘의 돌판과 글자 띠는 annalfx.ts 가 그린다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, soft, sweep, turn } from './bits';
import { drape } from './echo';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { slab } from './ironclad';
import { Kit, PI } from './kit';
import { headOf, hump, itemsOf, mix, squat, type P3 } from './lady';
import { mold } from './mold';
import { lead, swing, trunk, type Beat, type Turn } from './limbs';
import { paint, type Live } from './paint';
import type { Shape } from './physique';
import { play, poleGear } from './pole';
import { dye, once } from './props';
import { line } from './rune';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 크고 두껍다. 목은 길게 서고 머리는 몸에 견주어 작다 */
export const calixShape: Shape = { clavicle: [1.2, 1.12], neck_01: [1.16, 1.08], pelvis: [1, 1.12], spine_01: [1, 1.14], spine_02: [1.02, 1.17], spine_03: [1.03, 1.2, 1.14], upperarm: [1.03, 1.17], lowerarm: [1.05, 1.2], hand: [1.12, 1.16], thigh: [1.04, 1.16], calf: [1.06, 1.18], foot: [1.08, 1.14], Head: [0.97, 0.93] };

/* ───────────── 새긴 글자 ───────────── */
export type Ray = (u: number, v: number) => [THREE.Vector3, THREE.Vector3];
/** 이미 지은 면에 금을 새긴다: 자리마다 빛줄기를 쏘아 처음 닿은 면에 가는 띠를 눕히고, 그 면이 따르는 뼈를 그대로 따른다 */
export function engrave(f: Forge, src: THREE.BufferGeometry[], mat: THREE.Material, ray: Ray, L: Array<[P2, P2]>, wide = 0.0032, lift = 0.0012): void {
  const T = src.map((g) => ({ P: g.attributes.position.array as Float32Array, g })), e1 = V(), e2 = V(), q = V(), s = V(), r = V(), a = V();
  const hit = (u: number, v: number) => { const [o, d] = ray(u, v); d.normalize(); let far = 1e9, at: { p: THREE.Vector3; n: THREE.Vector3; g: THREE.BufferGeometry; i: number } | null = null;
    for (const { P, g } of T) for (let i = 0; i < P.length; i += 9) { e1.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]); e2.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]); q.crossVectors(d, e2); const det = e1.dot(q); if (det < 1e-12) continue; s.set(o.x - P[i], o.y - P[i + 1], o.z - P[i + 2]); const b = s.dot(q) / det; if (b < 0 || b > 1) continue; r.crossVectors(s, e1); const c = d.dot(r) / det; if (c < 0 || b + c > 1) continue; const t = e2.dot(r) / det; if (t > 0 && t < far) { far = t; at = { p: o.clone().addScaledVector(d, t), n: e1.clone().cross(e2).normalize(), g, i: i / 3 }; } }
    return at; };
  const pos: number[] = [], nor: number[] = [], from: Array<[THREE.BufferGeometry, number]> = [];
  for (const [p0, p1] of L) { const A = hit(...p0), B = hit(...p1); if (!A || !B || A.p.distanceTo(B.p) > 0.06 || A.n.dot(B.n) < 0.7) continue; const slope = a.copy(B.p).sub(A.p).normalize(); if (Math.max(Math.abs(slope.dot(A.n)), Math.abs(slope.dot(B.n))) > 0.3) continue; const n = A.n.clone().add(B.n).normalize(), t = a.copy(B.p).sub(A.p).normalize(), k = V().crossVectors(n, t).normalize().multiplyScalar(wide / 2), end = t.clone().multiplyScalar(wide * 0.35), c = [A.p.clone().sub(end).add(k), A.p.clone().sub(end).sub(k), B.p.clone().add(end).sub(k), B.p.clone().add(end).add(k)].map((o) => o.addScaledVector(n, lift)); for (const [i, H] of [[0, A], [1, A], [2, B], [0, A], [2, B], [3, B]] as const) { pos.push(...c[i].toArray()); nor.push(...n.toArray()); from.push([H.g, H.i]); } }
  if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  f['add'](g, mat, (i) => { const [h, j] = from[i], I = h.attributes.skinIndex.array, W = h.attributes.skinWeight.array; return [0, 1, 2, 3].filter((c) => W[j * 4 + c]).map((c): [number, number] => [I[j * 4 + c], W[j * 4 + c] / 255]); });
}
/** 축을 도는 면을 밖에서 안으로 본다: u 는 둘레를 따라간 길이(m), v 는 축 자리 */
export const around = (A: Axis, th0: number, r = 0.1, flip = false): Ray => (u, v) => { const t = th0 + (flip ? -u : u) / r, n = A.x.clone().multiplyScalar(Math.sin(t)).addScaledVector(A.z, Math.cos(t)); return [A.a.clone().addScaledVector(A.y, v).addScaledVector(n, 0.5), n.negate()]; };

/* ───────────── 몸 ───────────── */
/** 두건의 높이마다 앞이 벌어진 반각 */
const OPEN: P2[] = [[0, 0], [0.175, 0], [0.195, 0.3], [0.235, 0.56], [0.31, 0.8], [0.42, 0.98], [0.56, 1.06], [0.68, 1.02], [0.8, 0.86], [0.9, 0.7], [1, 0.6]];
const open = (v: number): number => { let i = 0; while (i < OPEN.length - 2 && v > OPEN[i + 1][0]) i++; const [p, q] = [OPEN[i], OPEN[i + 1]], k = Math.min(1, Math.max(0, (v - p[0]) / (q[0] - p[0]))); return mix(p[1], q[1], mix(k, k * k * (3 - 2 * k), 0.5)); };
/** 얼굴: 콧등이 곧고 갸름한 석상 */
const face = () => mold({ 'nose-greek-incr': 1.02, 'head-oval': 0.51, 'x-mouth-corner-puller': 0.1, 'nose-width3-decr': 0.51, 'mouth-lowerlip-volume-incr': 0.34, 'eye-scale-incr': 0.45 });

export function calix(f: Forge, m: Mats): void {
  const stone = m({ color: 0x716857, kind: 'stone', rough: 0.94, freq: 46, bump: 2.0, chip: { color: 0x5f5748, amt: 0.1, freq: 9 } }), pale = m({ color: 0x9a8e76, kind: 'stone', rough: 0.9, freq: 60, bump: 1.4, chip: { color: 0x8d8779, amt: 0.08, freq: 10 } }), deep = m({ color: 0x3c372e, kind: 'stone', rough: 1, freq: 50, bump: 1.6 }), skin = m({ color: 0xae9f86, kind: 'stone', rough: 0.84, freq: 150, bump: 0.8 });
  const gold = m({ color: 0xb4883e, kind: 'steel', metal: 0.75, rough: 0.42, freq: 60, bump: 1 }), ink = m({ color: 0xffa630, kind: 'glow', glow: 1.45 }), white = m({ color: 0xc9bfa9, kind: 'stone', rough: 0.45, freq: 40, bump: 0.2 }), iris = m({ color: 0xb27c2c, kind: 'glow', glow: 0.75 }), pupil = m({ color: 0x1d1812, kind: 'stone', rough: 0.4, freq: 20, bump: 0 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), N = g.at('neck_01'), k = K.k, w = K.body.mean / 0.133, B = K.body, I = itemsOf(f), since = (n: number) => I.slice(n).map((q) => q.geo), fit = (p: P2[]): P2[] => p.map(([s, l]) => [s * w, l * k]);
  f.suit(deep, deep, 0.004, (b) => !/hand|thumb|index|middle|ring|pinky|neck|Head/.test(b)); f.suit(skin, skin, 0.002, (b) => /hand|thumb|index|middle|ring|pinky/.test(b)); const n0 = f.mark(); f.suit(skin, skin, 0.007, (b, p) => /neck|clavicle|spine_03/.test(b) && p.y > N.y - 0.17); const bare = since(n0);

  /* ── 얼굴: 길고 고른 돌 얼굴. 눈만 호박빛으로 살아 있다 ── */
  const E: P3 = [0, H.y + 0.108, H.z + 0.087], EK = 1.13;
  const hd = headOf(f, face(), { skin, hair: skin, lock: skin, brow: skin, white, iris, pupil }, E, EK); I.splice(I.length - 30, 30); { const C = hd.attributes.color; for (let i = 0; i < C.count; i++) { const q = C.getX(i) * 0.55 + C.getY(i) * 0.2 + 0.25; C.setXYZ(i, q, q, q); } }
  const front: Ray = (u, v) => [V([u, E[1] + v, E[2] + 0.3]), V([0, 0, -1])];
  { const L: Array<[P2, P2]> = []; for (const [i, y] of [0.041, 0.054, 0.067].entries()) L.push(...line(-0.05 + i * 0.006, 0.05 - i * 0.006, 0, 0.0085, i + 3).map(([a, b]): [P2, P2] => [[a[0], a[1] + y - a[0] ** 2 * 3], [b[0], b[1] + y - b[0] ** 2 * 3]])); for (let i = 0; i < 4; i++) { L.push(...line(0.042 - i * 0.003, 0.082, -0.03 - i * 0.0135, 0.0075, i + 20)); if (i < 3) L.push(...line(-0.082, -0.05 + i * 0.002, -0.034 - i * 0.0135, 0.0075, i + 31)); } engrave(f, [hd], ink, front, L, 0.00125, 0.0007); }
  // 목과 앞가슴: 목을 따라 오르는 줄
  { const NA = f.axis([0, N.y - 0.05, N.z], [0, N.y + 0.11, N.z + 0.015], ['neck_01', 'Head'], [['neck_01', 0]]), L: Array<[P2, P2]> = []; for (let i = 0; i < 5; i++) L.push(...line(-0.07, 0.08, 0.0685 + i * 0.0165, 0.01, i + 41)); engrave(f, bare, ink, around(NA, 0, 0.07), L, 0.0017, 0.001); }

  /* ── 돌두건: 정수리에서 어깨로 한 덩어리로 흘러내린다 ── */
  const y = (d: number) => E[1] + d, cz = E[2] - 0.075, ridge = (a: number, v: number) => 0.0055 * ramp(0.35, 0.95, v) * Math.sin(Math.abs(a) * 7.5 + 0.6) - 0.002 * ramp(0.2, 0.5, v) * Math.sin(Math.abs(a) * 13);
  const HT = trunk(f, [[0, y(0.158), 0.004, 0.004, 0.004, cz], [0.07, y(0.15), 0.05, 0.054, 0.056, cz], [0.16, y(0.126), 0.086, 0.094, 0.1, cz], [0.22, y(0.1), 0.099, 0.108, 0.118, cz], [0.3, y(0.063), 0.107, 0.114, 0.13, cz], [0.42, y(-0.005), 0.112, 0.112, 0.138, cz], [0.54, y(-0.07), 0.114, 0.11, 0.138, cz], [0.64, y(-0.125), 0.122, 0.112, 0.138, cz], [0.74, y(-0.175), 0.148, 0.118, 0.148, cz], [0.84, y(-0.222), 0.196, 0.13, 0.165, cz], [0.93, y(-0.262), 0.238, 0.142, 0.18, cz], [1, y(-0.3), 0.256, 0.15, 0.19, cz]], ridge, 1);
  const hold = (p: P3): Array<[string, number]> => { const h = ramp(E[1] - 0.2, E[1] - 0.06, p[1]), n = (1 - h) * 0.6 * ramp(E[1] - 0.3, E[1] - 0.18, p[1]); return ([['Head', h], ['neck_01', n], ['spine_03', 1 - h - n]] as Array<[string, number]>).filter(([, q]) => q > 0.004); }, n1 = f.mark();
  drape(f, pale, { u: 44, v: 40, at: (u, v) => { const o = open(v); return HT.at(o + u * (TAU - 2 * o), v); }, keep: () => 1, weigh: hold, lining: 0.011, tone: (u, v) => 0.78 + 0.2 * Math.sin(u * PI) + 0.06 * Math.sin(v * 30) }, deep); const hoodGeo = since(n1).slice(0, 1);
  const lip = (h: number): P3[] => { const one = Array.from({ length: 15 }, (_, i): P3 => { const v = mix(1, 0.19, i / 14); return HT.at(open(v), v, h); }); return [...one, ...one.slice(0, -1).reverse().map((p): P3 => [-p[0], p[1], p[2]])]; };
  const hang = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); const A = q.attributes.position; q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(A.count * 3).fill(1), 3)); f['add'](q, mat, (i) => hold([A.getX(i), A.getY(i), A.getZ(i)]).map(([b, v]): [number, number] => [f.fig.id(b), v])); };
  hang(sweep(lip(-0.005), [[0.0085, 0.0085]], { seg: 84 }), pale); hang(sweep(lip(0.0035), [[0.0036, 0.0036]], { seg: 84, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), gold);
  // 두건 자락의 글자: 앞섶을 따라 내려오는 세로줄과 뒤통수의 가로줄
  { const HA: Axis = { ...B, a: V([0, y(-0.3), cz]), y: V([0, 1, 0]), x: V([1, 0, 0]), z: V([0, 0, 1]) }; for (const s of [1, -1]) for (let c = 0; c < 2; c++) engrave(f, hoodGeo, ink, (u, v) => { const o = open(1 - v / 0.46) + 0.17 + c * 0.17 + u * 7, n = V([s * Math.sin(o), 0, Math.cos(o)]); return [HA.a.clone().addScaledVector(HA.y, v).addScaledVector(n, 0.5), n.negate()]; }, Array.from({ length: 21 }, (_, i) => line(-0.006, 0.006, 0.03 + i * 0.0165, 0.0115, i * 3 + c * 50 + (s > 0 ? 0 : 9))).flat(), 0.0026, 0.0012); const L: Array<[P2, P2]> = []; for (let i = 0; i < 7; i++) L.push(...line(-0.1, 0.1, 0.08 + i * 0.036, 0.018, i + 71)); engrave(f, hoodGeo, ink, around(HA, PI, 0.14), L, 0.0026); }

  /* ── 몸통: 두 짝 가슴 돌판. 왼쪽은 빼곡하고 오른쪽은 금테 안이 비었다 ── */
  const pec = (s: number, l: number) => 0.013 * Math.exp(-(((Math.abs(s) / w - 0.09) / 0.1) ** 2) - ((l / k - 0.45) / 0.14) ** 2), TR = { w: 0.0065, h: 0.003, mat: gold };
  const half = fit([[0.007, 0.545], [0.05, 0.562], [0.11, 0.566], [0.15, 0.52], [0.168, 0.45], [0.196, 0.375], [0.168, 0.335], [0.08, 0.312], [0.007, 0.306]]);
  const n2 = f.mark(); f.plate({ on: B, mat: stone, bone: 'spine_03', th: 0.03, gap: 0.018, bev: 0.008, cell: 0.017, bulge: pec, trim: TR, out: half }); const left = since(n2);
  f.plate({ on: B, mat: pale, bone: 'spine_03', th: 0.03, gap: 0.018, bev: 0.008, cell: 0.017, bulge: pec, trim: TR, out: half.map(([s, l]): P2 => [-s, l]).reverse(), grooves: [{ line: fit([[-0.036, 0.52], [-0.108, 0.528], [-0.135, 0.46], [-0.142, 0.39], [-0.07, 0.362], [-0.036, 0.36], [-0.036, 0.52]]), w: 0.0018, d: 0.003, mat: gold }] });
  { const L: Array<[P2, P2]> = []; for (let i = 0; i < 8; i++) L.push(...line(0.02 * w, (i < 2 ? 0.115 : 0.145) * w, (0.52 - i * 0.0245) * k, 0.0165, i + 91)); engrave(f, left, ink, around(B, 0, B.mean), L, 0.0048); }
  K.lames(3, { mat: stone, hard: true, w: 0.17, from: 0.262, step: 0.058, h: 0.07, th: 0.02, gap: 0.024, trim: { w: 0.005, h: 0.002, mat: pale } });
  const n3 = f.mark(); K.spine({ mat: stone, hard: true, th: 0.028, gap: 0.016, trim: TR }); const back = since(n3); { const L: Array<[P2, P2]> = []; for (let i = 0; i < 7; i++) L.push(...line(-0.12 * w, 0.12 * w, (0.24 + i * 0.045) * k, 0.02, i + 111)); engrave(f, back, ink, around(B, PI, B.mean), L, 0.0032); }
  // 비석을 거는 돌 갈고리 둘과 금못
  for (const s of [1, -1]) { f.part(slab([0.06, 0.05], 0.09, [0.07, 0.06]), pale, 'spine_03', M([s * 0.075, B.a.y + 0.4 * k, B.a.z - B.rad(PI, 0.4 * k) - 0.06])); f.part(ball(0.011, 0.011, 0.006, 10), gold, 'spine_03', [s * 0.075, B.a.y + 0.4 * k, B.a.z - B.rad(PI, 0.4 * k) - 0.096]); }
  K.belt({ mat: pale, l: 0.02, h: 0.062, gap: 0.03, th: 0.02, trim: { w: 0.005, h: 0.002, mat: gold } });

  /* ── 허리 아래: 앞뒤로 드리운 비문 돌판과 옆 치마판 ── */
  { const n4 = f.mark(), zf = B.a.z + B.rad(0, 0.03) + 0.062, zb = B.a.z - B.rad(PI, 0.03) - 0.056, y0 = B.a.y + 0.03 * k; f.part(slab([0.115, 0.15], 0.33, [0.028, 0.034]), stone, 'pelvis', M([0, y0 - 0.135, zf + 0.006], [-0.09, 0, 0])); f.part(slab([0.16, 0.19], 0.3, [0.028, 0.034]), stone, 'pelvis', M([0, y0 - 0.12, zb - 0.004], [0.1, 0, 0])); const S = since(n4), L: Array<[P2, P2]> = []; for (let i = 0; i < 9; i++) L.push(...line(-0.045 - 0.002 * (9 - i) * 0, 0.047, y0 - 0.02 - i * 0.031, 0.0185, i + 131)); engrave(f, S, ink, (u, v) => [V([u, v, 1]), V([0, 0, -1])], L, 0.0045); f.part(turn([[0, 0.012], [0.02, 0.01], [0.03, 0.002], [0.03, -0.01]], 6, 0.4).rotateX(PI / 2), gold, 'pelvis', [0, y0 + 0.02 * k, zf + 0.012]); }

  /* ── 팔다리: 각진 돌덩이. 왼팔에는 처음 새긴 글자가 가득하다 ── */
  // 둥근 갑옷이 아니라 네모기둥으로 깎은 팔다리
  const sq = (A: Axis, r0: number, r1: number, e = 7): Axis => ({ ...A, rad: (t, l) => Math.max(A.rad(t, l) * 0.94, mix(r0, r1, Math.min(1, Math.max(0, l / A.len))) / (Math.abs(Math.cos(t)) ** e + Math.abs(Math.sin(t)) ** e) ** (1 / e)) }); K.fore = sq(K.fore, 0.052, 0.046); K.thigh = sq(K.thigh, 0.088, 0.07); K.shin = sq(K.shin, 0.062, 0.05);
  const mk = f.mark(), AL = K.arm.len, FL = K.fore.len, up = -PI / 2 * K.arm.mean, cw: Array<[number, number]> = [[g.id('clavicle_l'), 0.35], [g.id('upperarm_l'), 0.65]], SA: Axis = { ...K.arm, rad: (t, l) => Math.min(K.arm.rad(t, l), mix(0.082, 0.066, ramp(0, 0.09, l))), weigh: () => cw };
  const pad = (a: number, b: number, r: number, gap: number, half: number) => { const S = { ...sq(SA, r, r * 1.05, 9), weigh: () => cw }, z = half * SA.mean; f.plate({ on: S, mat: stone, th: 0.028, bev: 0.009, gap, cell: 0.015, trim: { w: 0.009, h: 0.0035, mat: gold }, out: ([[0, b], [z * 0.86, b], [z, b - 0.02], [z, a + 0.02], [z * 0.86, a], [0, a], [-z * 0.86, a], [-z, a + 0.02], [-z, b - 0.02], [-z * 0.86, b]] as P2[]).map(([s, l]): P2 => [s + up, l]) }); };
  pad(0.105, 0.2, 0.078, 0.004, 1.75); const n5 = f.mark(); pad(-0.045, 0.125, 0.102, 0.012, 1.95); const p1 = f.mark();
  f.plate({ on: K.arm, mat: pale, bone: 'upperarm_l', th: 0.014, gap: 0.006, cell: 0.02, out: [[-PI * K.arm.mean, AL - 0.13], [PI * K.arm.mean, AL - 0.13], [PI * K.arm.mean, AL - 0.03], [-PI * K.arm.mean, AL - 0.03]] });
  K.elbow({ mat: stone, r: 0.06 }); K.forearm({ mat: stone, full: true, th: 0.024, gap: 0.01, flare: 0.034, trim: { w: 0.008, h: 0.004, mat: gold } }); K.hand({ mat: stone, knuckle: pale, k: 1.05 });
  const p2 = f.mark(); { const t = K.thigh.mean, S = sq(K.thigh, 0.108, 0.118, 9); for (const [i, l0, l1, a0, a1] of [[1, 0.1, 0.235, -2.1, 0.02], [0, -0.05, 0.13, -2.3, 0.2]] as const) f.plate({ on: S, mat: stone, bone: 'thigh_l', th: 0.022, bev: 0.007, gap: 0.004 - i * 0.012, cell: 0.017, trim: { w: 0.007, h: 0.003, mat: pale }, out: [[a0 * t, l0 + 0.02], [a0 * t + 0.02, l0], [a1 * t - 0.02, l0], [a1 * t, l0 + 0.02], [a1 * t, l1 - 0.04], [a1 * t - 0.03, l1], [a0 * t + 0.02, l1], [a0 * t, l1 - 0.02]] }); }
  K.cuisse({ mat: stone, hard: true, th: 0.022, gap: 0.01, trim: { w: 0.005, h: 0.002, mat: pale } }); K.greave({ mat: stone, hard: true, th: 0.028, gap: 0.014, flare: 0.05, trim: { w: 0.007, h: 0.003, mat: gold } }); K.knee({ mat: gold, r: 0.058, trim: { w: 0.006, mat: pale } }); K.boot({ mat: stone, second: pale, sole: deep, k: 1.12 }); f.mirror(mk);
  // 왼팔 글자: 어깨 돌, 팔뚝을 도는 여섯 줄. 정강이에는 두 줄씩
  { const pads = since(n5).slice(0, p1 - n5), fore = since(p1).slice(0, p2 - p1), L: Array<[P2, P2]> = [], A2: Array<[P2, P2]> = []; const col = (r: Ray): Ray => (u, v) => r(v, u);
    for (let i = 0; i < 5; i++) A2.push(...line(-0.01, 0.105, -0.075 + i * 0.033, 0.021, i + 151)); engrave(f, pads, ink, col(around(SA, up / K.arm.mean, K.arm.mean)), A2, 0.005); for (let i = 0; i < 9; i++) L.push(...line(0.05, FL - 0.035, -0.15 + i * 0.0335, 0.0215, i + 171)); engrave(f, fore, ink, col(around(K.fore, -PI / 2, K.fore.mean + 0.02)), L, 0.0048); }
  { const S = K.shin, legs = since(p2), L: Array<[P2, P2]> = []; for (let i = 0; i < 3; i++) L.push(...line(0.12, S.len - 0.09, -0.032 + i * 0.026, 0.018, i + 191)); const r = around(S, 0, S.mean + 0.02), m2 = f.mark(); engrave(f, legs, ink, (u, v) => r(v, u), L, 0.0044); f.mirror(m2); }
}

/* ───────────── 비석 ───────────── */
/** 오른손이 쥔 데가 0, +z 가 비석 머리. 자루 끝 -0.36, 받침 0.13, 머리 끝 1.3. 넓은 면은 ±y 를 본다 */
const TOP = 1.3, TH = 0.052;
const EDGE: P2[] = [[0.255, 0.2], [0.262, 0.7], [0.268, 1.02], [0.245, 1.13], [0.17, 1.225], [0.085, 1.275], [0, TOP - 0.01], [-0.085, 1.272], [-0.15, 1.232], [-0.178, 1.185], [-0.215, 1.172], [-0.262, 1.04], [-0.268, 0.98], [-0.26, 0.66], [-0.25, 0.62], [-0.258, 0.58], [-0.255, 0.2]];
const steleGeo = once(() => { const s = new THREE.Shape(); EDGE.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, z)); const b = new THREE.ExtrudeGeometry(s, { depth: TH * 2 - 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -TH + 0.01).rotateX(PI / 2), S = 0x756c5b, D = 0x46413a, P = 0x9c907a, rod = (p: P2[]) => turn(p, 10, 0.4).rotateX(PI / 2);
  return dye([[S, b], [P, soft(0.6, 0.17, 0.075, 0.014), M([0, 0, 0.17])], [S, soft(0.5, 0.15, 0.05, 0.012), M([0, 0, 0.115])], [D, rod([[0.026, -0.34], [0.027, 0.1]])], [P, rod([[0.0, -0.375], [0.034, -0.368], [0.042, -0.345], [0.04, -0.315], [0.028, -0.3]])], [P, rod([[0.028, 0.05], [0.045, 0.065], [0.05, 0.1]])], ...[-0.24, -0.16, 0.0].map((z): [number, THREE.BufferGeometry, THREE.Matrix4] => [P, rod([[0.026, -0.012], [0.031, -0.008], [0.031, 0.008], [0.026, 0.012]]), M([0, 0, z])])]); });
const flat = (L: Array<[P2, P2]>, w: number): THREE.BufferGeometry => { const pos: number[] = [], nor: number[] = []; for (const s of [1, -1]) for (const [a, b] of L) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ex = dx / l * w * 0.35, ez = dz / l * w * 0.35, nx = -dz / l * w / 2, nz = dx / l * w / 2, c = [[a[0] - ex + nx, a[1] - ez + nz], [a[0] - ex - nx, a[1] - ez - nz], [b[0] + ex - nx, b[1] + ez - nz], [b[0] + ex + nx, b[1] + ez + nz]]; for (const i of s > 0 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]) { pos.push(c[i][0] * s, s * (TH + 0.0016), c[i][1]); nor.push(0, s, 0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setAttribute('bindPos', g.attributes.position.clone()); return g; };
/** 비문: 머리의 눈 모양 표지, 그 아래 아홉 줄. 맨 끝 줄은 쓰다 만 채다 */
const textGeo = once(() => { const L: Array<[P2, P2]> = [], arc = (x: number, z: number, r: number, a0: number, a1: number, n: number) => { for (let i = 0; i < n; i++) { const p = (j: number): P2 => { const a = mix(a0, a1, j / n); return [x + Math.sin(a) * r, z + Math.cos(a) * r]; }; L.push([p(i), p(i + 1)]); } }; arc(0, 1.1, 0.062, 0, TAU, 20); arc(0, 1.1, 0.024, 0, TAU, 10); for (let i = 0; i < 9; i++) { const a = mix(-1.35, 1.35, i / 8); L.push([[Math.sin(a) * 0.078, 1.1 + Math.cos(a) * 0.078], [Math.sin(a) * 0.112, 1.1 + Math.cos(a) * 0.112]]); }
  for (const s of [1, -1]) L.push([[s * 0.222, 0.25], [s * 0.232, 1.0]]); L.push([[-0.21, 0.985], [0.21, 0.985]]); for (let i = 0; i < 9; i++) L.push(...line(-0.195, i === 8 ? -0.02 : 0.2, 0.915 - i * 0.08, 0.05, i + 211)); return flat(L, 0.0105); });

/* ───────────── 동작의 틀 ───────────── */
/** 비석은 등에 진다. 두 손이 비어 얼굴과 가슴이 가리지 않는다. 걸을 때는 디딜 때마다 조금 눌린다 */
const BACK: [P3, P3, P3] = [[-0.085, 0.8, -0.3], [0.06, 1, -0.035], [0, -0.075, -1]];
const R0 = (t: number): Turn => [t, ...BACK, 0, 0, 0];
const gear = poleGear({
  right: { at: [0, 0, 0], f: [0.05, -1, 0.12], n: [1, 0.05, 0] }, left: { at: [0, 0, -0.21], f: [-0.05, -1, 0.12], n: [-1, 0.05, 0] },
  stand: (G, T) => { G.set([BACK[0][0], BACK[0][1] + 0.004 * Math.sin(T * 1.3), BACK[0][2]], BACK[1], BACK[2]); G.l = G.r = 0; }, walk: (G, T, go) => G.to([BACK[0][0], BACK[0][1] + 0.01 * Math.sin(T * 6), BACK[0][2] - 0.005], [0.06 + 0.016 * Math.sin(T * 3), 1, -0.045], go, BACK[2], 0, 0), get fall() { return fall; },
  build: ({ held, root, live, bin }) => {
    const hot: Live = { ...live, uHeat: { value: 1 } }, W = paint({ color: 0xffffff, kind: 'stone', rough: 0.92, freq: 34, bump: 2.2, chip: { color: 0x726d63, amt: 0.12, freq: 6 } }, live), T = paint({ color: 0xffa630, kind: 'glow', glow: 1.4 }, hot); bin.push(W, T);
    for (const [q, m] of [[steleGeo(), W], [textGeo(), T]] as const) { const o = new THREE.Mesh(q, m); o.castShadow = m === W; o.receiveShadow = m === W; o.frustumCulled = false; held.add(o); }
    const tip = new THREE.Object3D(); tip.position.set(0, 0, TOP); held.add(tip); root.userData.stele = tip; root.userData.grip = held; let lit = 0;
    // 다 익힌 적이 많을수록 비문이 밝다 (annalfx.ts 가 userData.annal 에 적는다)
    return ({ dt, T: now, dead, fx }) => { const want = dead >= 0 ? 0 : Number(root.userData.annal) || 0; lit += (want - lit) * (1 - Math.exp(-dt * 3)); hot.uHeat.value = (dead >= 0 ? 1 : live.uHeat.value) * (0.75 + 0.42 * lit + 0.08 * lit * Math.sin(now * 2.6) + 2.2 * (fx.write ?? 0)) * (dead >= 0 ? 1 - 0.75 * ramp(0.6, 1.9, dead) : 1); };
  },
});

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 넘겨 치기: 등 뒤의 비석을 두 손으로 머리 위로 넘겨 0.42초에 앞 땅을 판째로 친다 */
const HIT = 0.42;
const OVER = (hit: number, held: number, end: number): Turn[] => [R0(0), [hit * 0.32, [-0.4, 1.08, -0.04], [-0.16, 0.96, -0.24], [0, -0.24, -0.97], 0, 1], [hit * 0.62, [-0.36, 1.64, 0.1], [0.05, 0.74, -0.67], [0, -0.72, -0.7], 1, 1], [hit * 0.8, [-0.3, 1.58, 0.32], [0.02, 0.9, 0.42], [0, 0.42, -0.9], 1, 1], [hit, [-0.1, 1.08, 0.33], [0.05, -0.6, 0.8], [0, 0.8, 0.6], 1, 1], [held, [-0.1, 1.07, 0.32], [0.05, -0.61, 0.79], [0, 0.79, 0.61], 1, 1], [mix(held, end, 0.45), [-0.4, 1.06, 0.2], [-0.42, 0.9, 0.12], [0.05, 0.12, -0.98], 0, 1], [mix(held, end, 0.72), [-0.38, 0.98, -0.02], [-0.2, 0.97, -0.08], [0, -0.08, -1], 0, 1], [end, ...BACK, 0, 0]];
const chop = (hit: number, held: number, end: number, deepK = 1) => ({ sway: (t: number) => { const a = hump(0, hit * 0.62, hit * 0.72, hit, t), b = hump(hit * 0.72, hit + 0.02, held, end - 0.08, t); return { fwd: -0.07 * a + 0.13 * b, up: 0.02 * a - 0.15 * b * deepK + 0.006 * Math.sin(t * 72) * hump(hit - 0.01, hit + 0.01, hit + 0.06, hit + 0.2, t) }; },
  bend: (t: number) => { const a = hump(0, hit * 0.62, hit * 0.72, hit, t), b = hump(hit * 0.72, hit + 0.02, held, end - 0.04, t) * deepK; return { thigh_l: [-0.12 * a - 0.72 * b, 0, 0], calf_l: [0.18 * a + 0.86 * b, 0, 0], foot_l: [-0.06 * a - 0.14 * b, 0, 0], thigh_r: [0.04 * a + 0.04 * b, 0, 0], calf_r: [0.14 * a + 0.52 * b, 0, 0], foot_r: [-0.18 * a - 0.56 * b, 0, 0], spine_01: [-0.08 * a + 0.13 * b, 0, 0], spine_02: [-0.12 * a + 0.17 * b, -0.06 * a, 0], spine_03: [-0.1 * a + 0.16 * b, -0.08 * a, 0], neck_01: [-0.08 * b, 0, 0], Head: [0.12 * a - 0.28 * b, 0.1 * a, 0] } as Bend; } });
const smash: Act = play({ keys: [[0, 'idle', 0.2], [1.25, 'idle', 1.35]], hit: HIT, trail: [[0.27, 0.46]], heat: (t) => 1 + 0.9 * hump(0.25, HIT, 0.5, 0.9, t), ...chop(HIT, 0.6, 1.2) }, { fx: (t) => ({ write: 0.6 * hump(0.3, HIT, 0.5, 0.9, t) }), gun: (t, G) => lead(t, G, OVER(HIT, 0.6, 1.2), 0.05, 0.3) });
/** 휘둘러 치기: 비석을 오른쪽에 뉘었다가 넓은 면으로 왼쪽까지 밀어 친다. 0.42초에 앞을 지난다 */
const sweepAct: Act = play({ keys: [[0, 'idle', 1.2], [1.3, 'idle', 2.3]], hit: HIT, trail: [[0.28, 0.58]], heat: (t) => 1 + 0.9 * hump(0.25, HIT, 0.5, 0.9, t), sway: (t) => { const a = hump(0, 0.24, 0.3, HIT, t), b = hump(0.3, 0.5, 0.64, 1.14, t); return { fwd: -0.03 * a + 0.08 * b, up: -0.06 * a - 0.08 * b, yaw: -0.22 * a + 0.28 * b }; },
  bend: (t) => { const a = hump(0, 0.24, 0.3, HIT + 0.02, t), b = hump(0.3, 0.52, 0.66, 1.16, t); return { ...squat(0.24 * a + 0.28 * b, 0.32 * a + 0.22 * b), spine_01: [0.04 * a + 0.04 * b, -0.16 * a + 0.13 * b, 0], spine_02: [0.05 * a + 0.05 * b, -0.28 * a + 0.24 * b, 0], spine_03: [0.02 * a + 0.04 * b, -0.3 * a + 0.27 * b, 0], Head: [-0.06 * a - 0.08 * b, 0.6 * a - 0.45 * b, 0] } as Bend; } },
  { fx: (t) => ({ write: 0.6 * hump(0.3, HIT, 0.5, 0.9, t) }), gun: (t, G) => lead(t, G, [R0(0), [0.15, [-0.33, 1.04, 0.0], [-0.42, 0.8, -0.35], [0.2, -0.3, -0.9], 0.2, 1], [0.28, [-0.3, 1.1, 0.16], [-0.93, 0.06, 0.02], [0.02, 0.1, 1], 1, 1], [HIT, [-0.08, 1.08, 0.4], [-0.02, -0.04, 1], [1, 0, 0.02], 1, 1], [0.52, [0.12, 1.1, 0.36], [0.8, 0.02, 0.52], [0.52, 0, -0.8], 1, 1], [0.68, [0.15, 1.12, 0.32], [0.92, 0.08, 0.3], [0.3, 0, -0.92], 1, 1], [0.86, [-0.24, 1.12, 0.36], [-0.06, 0.95, 0.42], [0.1, 0.42, -0.9], 0.5, 1], [1.0, [-0.42, 1.04, 0.12], [-0.4, 0.92, 0.05], [0, 0.05, -1], 0, 1], [1.26, ...BACK, 0, 0]], 0.05, 0.3) });
/** 탁본 찍기: 비석을 높이 들었다가 0.5초에 판째로 땅에 찍는다. 그때 하늘의 돌판이 떨어진다 */
export const RUB_AT = 0.5;
const rubbing: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.4, 'idle', 1.4]], trail: [[0.34, 0.53]], heat: (t) => 1 + 1.4 * hump(0.2, RUB_AT, 0.6, 1.1, t), ...chop(RUB_AT, 0.74, 1.36, 1.15) }, { fx: (t) => ({ write: hump(0.15, RUB_AT, 0.66, 1.1, t) }), gun: (t, G) => lead(t, G, OVER(RUB_AT, 0.74, 1.36), 0.06, 0.3) });
/** 주석 달기: 왼손 두 손가락으로 허공에 한 줄을 긋는다 */
const NOTE: Beat[] = [[0, [0.1, 1.24, 0.3], [-0.6, 0.35, 0.7], [-0.3, -0.7, -0.4]], [0.1, [-0.02, 1.36, 0.36], [-0.55, 0.4, 0.75], [-0.4, -0.8, 0.1]], [0.22, [0.2, 1.36, 0.52], [0.12, 0.12, 1], [0, -1, 0.1]], [0.36, [0.38, 1.38, 0.42], [0.6, 0.15, 0.8], [0.1, -1, 0.1]], [0.52, [0.4, 1.3, 0.38], [0.65, 0.1, 0.75], [0.1, -1, 0]], [0.8, [0.34, 1.02, 0.22], [0.2, -0.6, 0.6], [-0.7, -0.3, 0.2]]];
const annotate: Act = play({ keys: [[0, 'idle', 0], [0.85, 'idle', 0.9]], heat: (t) => 1 + 1.0 * hump(0.02, 0.18, 0.36, 0.7, t), bend: (t) => { const a = hump(0, 0.1, 0.12, 0.24, t), b = hump(0.12, 0.26, 0.46, 0.82, t); return { spine_02: [0, -0.16 * a + 0.12 * b, 0], spine_03: [0.02 * b, -0.2 * a + 0.16 * b, 0], Head: [0.02 * a, 0.22 * a - 0.18 * b, 0] } as Bend; } }, { fx: (t) => ({ write: hump(0.04, 0.2, 0.34, 0.7, t), open: 0.4 * hump(0.02, 0.1, 0.5, 0.75, t) }), hand: (t, A) => swing(A, 1, t, NOTE, 0.08, 0.26) });
/** 묵은 돌판: 두 손을 옆에서 가슴 높이로 떠받쳐 올리면 땅속의 돌판이 떠오른다 */
const RISE: Beat[] = [[0, [0.38, 0.86, 0.14], [0.2, -0.8, 0.4], [-0.5, 0.4, 0.6]], [0.16, [0.42, 0.88, 0.26], [0.3, -0.1, 1], [0, 1, 0.1]], [0.42, [0.46, 1.34, 0.26], [0.5, 0.25, 0.8], [0, 1, -0.2]], [0.66, [0.47, 1.36, 0.25], [0.5, 0.25, 0.8], [0, 1, -0.2]], [1.0, [0.38, 0.94, 0.12], [0.1, -0.8, 0.4], [-0.6, 0.2, 0.4]]];
const mirrorR = RISE.map(([s, p, f, n]): Beat => [s, [-p[0], p[1], p[2]], [-f[0], f[1], f[2]], [-n[0], n[1], n[2]]]);
const shelf: Act = play({ keys: [[0, 'idle', 0], [1.05, 'idle', 1.05]], heat: (t) => 1 + 1.2 * hump(0.1, 0.4, 0.6, 1.0, t), sway: (t) => ({ up: -0.05 * hump(0, 0.16, 0.2, 0.42, t) }), bend: (t) => { const a = hump(0, 0.16, 0.2, 0.42, t), b = hump(0.2, 0.44, 0.64, 1.0, t); return { ...squat(0.22 * a), spine_02: [0.06 * a - 0.07 * b, 0, 0], spine_03: [0.06 * a - 0.09 * b, 0, 0], Head: [0.02 * a - 0.08 * b, 0, 0] } as Bend; } }, { fx: (t) => ({ write: hump(0.12, 0.4, 0.6, 0.95, t), open: hump(0.05, 0.16, 0.7, 0.95, t) }), hand: (t, A) => { swing(A, 1, t, RISE, 0.1, 0.3); swing(A, 0, t, mirrorR, 0.1, 0.3); } });
/** 천 년의 기록: 비석을 하늘로 치켜들어 0.7초에 앞에 똑바로 세워 박고, 두 팔을 펼쳐 하늘의 책을 연다 */
export const TOME_AT = 0.7;
const SPREAD: Beat[] = [[0.72, [0.12, 1.24, 0.36], [-0.2, 0.4, 0.8], [-0.4, -0.8, 0]], [0.94, [0.34, 1.6, 0.26], [0.35, 0.9, 0.2], [-0.2, 0.2, 1]], [1.12, [0.5, 1.72, 0.1], [0.55, 0.85, 0.05], [0.1, 0.1, 1]], [1.55, [0.51, 1.7, 0.1], [0.55, 0.85, 0.05], [0.1, 0.1, 1]], [2.0, [0.38, 0.96, 0.12], [0.1, -0.8, 0.4], [-0.6, 0.2, 0.4]]], SPREAD2 = SPREAD.map(([s, p, f, n]): Beat => [s, [-p[0], p[1], p[2]], [-f[0], f[1], f[2]], [-n[0], n[1], n[2]]]);
const tome: Act = play({ whole: true, keys: [[0, 'idle', 0], [2.2, 'idle', 2.2]], heat: (t) => 1 + 2 * hump(0.3, TOME_AT, 1.4, 2.0, t), sway: (t) => { const a = hump(0.1, 0.42, 0.5, TOME_AT, t), b = hump(0.55, TOME_AT, 0.86, 1.1, t); return { up: 0.03 * a - 0.16 * b + 0.007 * Math.sin(t * 70) * hump(TOME_AT, TOME_AT + 0.02, TOME_AT + 0.05, TOME_AT + 0.24, t), fwd: 0.04 * b }; },
  bend: (t) => { const a = hump(0.1, 0.42, 0.5, TOME_AT, t), b = hump(0.55, TOME_AT, 0.86, 1.12, t), c = hump(0.9, 1.15, 1.55, 2.0, t); return { ...squat(0.52 * b, 0.56 * b), spine_01: [-0.06 * a + 0.08 * b - 0.03 * c, 0, 0], spine_02: [-0.1 * a + 0.1 * b - 0.06 * c, 0, 0], spine_03: [-0.1 * a + 0.1 * b - 0.08 * c, 0, 0], Head: [-0.12 * a - 0.06 * b - 0.18 * c, 0, 0] } as Bend; } },
  { fx: (t) => ({ write: 1.3 * hump(0.3, TOME_AT, 1.4, 2.0, t), open: hump(0.9, 1.05, 1.6, 1.9, t) }), hand: (t, A) => { swing(A, 1, t, SPREAD, 0.12, 0.35); swing(A, 0, t, SPREAD2, 0.12, 0.35); },
    gun: (t, G) => { lead(t, G, [R0(0), [0.18, [-0.4, 1.1, 0.02], [-0.16, 0.97, -0.12], [0, -0.12, -0.98], 0, 1], [0.44, [-0.03, 1.72, 0.24], [0, 1, 0.06], [0, 0.06, -1], 1, 1], [0.54, [-0.03, 1.68, 0.3], [0, 1, 0.05], [0, 0.05, -1], 1, 1], [TOME_AT, [0, -0.08, 0.56], [0, 1, 0.03], [0, 0.03, -1], 0, 0], [1.6, [0, -0.08, 0.56], [0, 1, 0.03], [0, 0.03, -1], 0, 0], [1.86, [-0.42, 0.9, 0.2], [-0.12, 1, 0.0], [0, 0, -1], 0, 1], [2.14, ...BACK, 0, 0]], 0.08, 0.26); G.p.y -= (tome.sway!(t).up ?? 0) * ramp(0.6, TOME_AT, t) * ramp(1.86, 1.6, t); } });
/** 쓰러짐: 한쪽 무릎부터 무너져 비석을 앞에 세워 짚고, 고개를 떨군 채 글자의 빛이 꺼진다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.26, 'hit', 0.24], [0.85, 'kneel', 0.62], [1.1, 'kneel', 0.7], [2.6, 'kneel', 0.7]], heat: (t) => 1.1 - 1.05 * ramp(0.6, 1.9, t), sway: (t) => ({ up: 0.012 * Math.sin(t * 60) * hump(0.8, 0.84, 0.88, 1.05, t) }), bend: (t) => { const b = ramp(0.5, 1.0, t); return { spine_02: [-0.14 * b, 0, 0], spine_03: [-0.16 * b, 0, 0], neck_01: [-0.12 * b, 0, 0], Head: [-0.14 * b, 0.16 * b, 0] } as Bend; } };
play(fall, { gun: (t, G) => lead(t, G, [R0(0), [0.3, [-0.42, 0.9, 0.12], [-0.1, 0.98, 0.1], [0, 0.1, -1], 0, 1], [0.7, [-0.46, 0.3, 0.3], [-0.04, 1, 0.06], [0.2, 0.06, -1], 0, 0.5], [0.82, [-0.46, -0.1, 0.32], [-0.05, 1, 0.02], [0.25, 0.02, -1], 0, 0], [0.92, [-0.46, -0.08, 0.32], [-0.07, 1, 0.02], [0.25, 0.02, -1], 0, 0], [9, [-0.46, -0.1, 0.32], [-0.08, 1, 0.02], [0.25, 0.02, -1], 0, 0]], 0.08, 0.01), hand: (t, A) => { const w = ramp(0.55, 0.95, t); A.put(0, [-0.27, 0.92, 0.2], [-0.55, 0.45, 0.7], [-0.6, -0.5, 0.3], w); A.put(1, [0.2, 0.56, 0.4], [-0.3, -0.35, 0.8], [0, -1, -0.2], w); } });
export const calixMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.9, heft: 0.8, lean: -0.05, poise: 0.86, gear,
  attacks: [smash, sweepAct], casts: { cx_rubbing: rubbing, cx_note: annotate, cx_slabs: shelf, ult: tome }, death: fall,
};
/** 귀환: 비석을 앞에 세우고 한 손을 얹는다. 왼손으로 마지막 줄을 새기면 둘레의 비석들이 차례로 빛난다 (home.ts) */
const WRITE: Beat[] = [[0.7, [0.16, 1.1, 0.4], [-0.1, 0.3, 0.9], [-0.2, -0.9, 0.2]], [1.2, [0.14, 1.3, 0.42], [-0.1, 0.25, 1], [-0.3, -0.9, 0.2]], [1.6, [0.26, 1.3, 0.4], [0.05, 0.25, 1], [-0.3, -0.9, 0.2]], [1.9, [0.12, 1.2, 0.42], [-0.1, 0.2, 1], [-0.3, -0.9, 0.2]], [2.4, [0.25, 1.2, 0.4], [0.05, 0.2, 1], [-0.3, -0.9, 0.2]], [2.7, [0.12, 1.1, 0.42], [-0.1, 0.15, 1], [-0.3, -0.9, 0.2]], [3.2, [0.24, 1.1, 0.4], [0.05, 0.15, 1], [-0.3, -0.9, 0.2]], [3.7, [0.3, 1.16, 0.3], [-0.6, 0.3, 0.5], [-0.4, -0.2, -0.9]]];
export const calixHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.6 * ramp(2.6, 4.2, t), bend: (t) => { const a = hump(0.6, 1.1, 3.3, 3.8, t), b = ramp(3.6, 4.2, t); return { spine_03: [0.05 * a - 0.04 * b, 0, 0], Head: [0.16 * a - 0.14 * b, 0.05 * a * Math.sin(t * 2.4), 0] } as Bend; } }, { fx: (t) => ({ write: 0.5 * ramp(0.8, 1.6, t) + 1.2 * ramp(3.0, 4.2, t) }), gun: (t, G) => lead(t, G, [R0(0), [0.28, [-0.42, 1.0, 0.1], [-0.12, 0.98, 0.0], [0, 0, -1], 0, 1], [0.46, [-0.2, 0.7, 0.5], [0, 1, 0.02], [0, 0.02, -1], 0, 0.5], [0.62, [-0.06, -0.1, 0.62], [0, 1, 0.02], [0, 0.02, -1], 0, 0], [99, [-0.06, -0.1, 0.62], [0, 1, 0.02], [0, 0.02, -1], 0, 0]], 0.08, 0.01), hand: (t, A) => { swing(A, 1, t, WRITE, 0.3, 0.4); A.put(0, [-0.26, 1.18, 0.48], [0.3, -0.05, 0.9], [0.1, -1, 0.1], ramp(0.5, 0.9, t)); } });
/** 낱낱의 비석 조각: 효과와 귀환이 같은 돌을 쓴다 */
export const steleParts = (): [THREE.BufferGeometry, THREE.BufferGeometry] => [steleGeo(), textGeo()];
