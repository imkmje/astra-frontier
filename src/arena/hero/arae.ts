/**
 * 메이든 아레: 갈림길에 서 있던 심판상. 곧추선 얇은 점판암 날을 부채처럼 세운 관, 별하늘만 들어찬 빈 얼굴,
 * 그 눈높이를 가로지르는 곧은 빛줄기 하나. 별이 박힌 긴 옷에 닳은 돌 어깨를 얹었다. 무기는 없다. 손짓으로 선을 긋는다.
 */
import { press } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, soft, sweep } from './bits';
import { drape, n1 } from './echo';
import { ramp, type Forge, type Groove, type P2 } from './forge';
import { Kit, PI } from './kit';
import type { Shape } from './physique';
import type { Mats } from './velo';

type P3 = [number, number, number];
const TAU = PI * 2, mix = (a: number, b: number, t: number) => a + (b - a) * t, rnd = (i: number) => { const v = Math.sin(i * 78.3 + 11.9) * 24634.63; return v - Math.floor(v); };
/** 길고 곧은 몸: 목이 드러나고 팔다리가 길다 */
export const araeShape: Shape = { clavicle: [1.08, 0.98], neck_01: [1.16, 0.86], pelvis: [1, 0.92], spine_01: [1.06, 0.84], spine_02: [1.05, 0.9], spine_03: [1.03, 1, 1], upperarm: [1.08, 0.9], lowerarm: [1.12, 0.88], hand: [1.12, 0.92], thigh: [1.2, 0.9], calf: [1.26, 0.9], Head: [1, 0.86] };
const ROBE = 0x0f1a40;
/** 옷의 옆모습 [높이, 옆 반지름, 앞, 뒤] 목에서 허리로 */
const TRUNK = (ny: number): number[][] => [[ny + 0.2, 0.093, 0.082, 0.094], [ny + 0.145, 0.088, 0.088, 0.09], [ny + 0.09, 0.074, 0.078, 0.076], [ny + 0.045, 0.064, 0.066, 0.068], [ny + 0.005, 0.076, 0.076, 0.08], [ny - 0.035, 0.12, 0.096, 0.1], [ny - 0.075, 0.176, 0.116, 0.122], [1.39, 0.206, 0.136, 0.136], [1.28, 0.2, 0.146, 0.138], [1.16, 0.176, 0.136, 0.128], [1.05, 0.166, 0.13, 0.124], [0.98, 0.174, 0.136, 0.134], [0.9, 0.186, 0.15, 0.15]];
const along = (T: number[][], v: number): number[] => { const f = v * (T.length - 1), i = Math.min(T.length - 2, Math.floor(f)), t = f - i, g = (j: number) => T[Math.max(0, Math.min(T.length - 1, j))]; return T[0].map((_, k) => { const a = g(i - 1)[k], b = g(i)[k], c = g(i + 1)[k], d = g(i + 2)[k]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }); };
/** 겹겹이 꺾인 곧은 홈 */
const maze = (x: number, y: number, w: number, h: number, n: number, mat: THREE.Material): Groove[] => Array.from({ length: n }, (_, i): Groove => { const k = i * w / (n + 0.6); return { line: [[x + k, y], [x + k, y + h - k], [x + 2 * w - k, y + h - k], [x + 2 * w - k, y + 0.012]] as P2[], w: 0.0026, d: 0.008, mat }; });

export function arae(f: Forge, m: Mats): void {
  const night = m({ color: ROBE, kind: 'sky', rough: 0.9, freq: 170, bump: 0.9, sky: [1, 0.12, 0, 0.16] }), face = m({ color: 0x050914, kind: 'sky', rough: 0.4, freq: 26, bump: 0, coat: 0.4, sky: [1.6, 0.35, 0, 0.45] }), dark = m({ color: 0x0a1026, kind: 'cloth', rough: 0.95, freq: 220, bump: 1 });
  const slate = m({ color: 0x8b929c, kind: 'stone', rough: 0.62, metal: 0.05, freq: 26, bump: 0.7 }), slate2 = m({ color: 0x69717d, kind: 'stone', rough: 0.68, metal: 0.05, freq: 26, bump: 0.7 }), stone = m({ color: 0xb9b8b1, kind: 'stone', rough: 0.9, metal: 0, freq: 30, bump: 1.7 }), groove = m({ color: 0x35383c, kind: 'stone', rough: 1, freq: 30, bump: 0.5 });
  const beam = m({ color: 0x9deaff, kind: 'glow', glow: 4.2, pulse: 0.12 }), seam = m({ color: 0x2cb4ee, kind: 'glow', glow: 1.5, pulse: 0.25 }), haze = m({ color: 0x2f9cff, kind: 'glow', glow: 1.1, opacity: 0.3 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), n = g.at('neck_01'), hand = /hand|thumb|index|middle|ring|pinky/;
  f.suit(face, face, 0, (b) => hand.test(b)); f.suit(dark, dark, 0, (b) => /pelvis/.test(b));
  /* 머리: 이목구비 없는 달걀꼴 별하늘. 눈높이를 곧은 빛이 가로지른다 */
  const ey = H.y + 0.165, hz = H.z + 0.012; f.part(ball(0.09, 0.152, 0.1, 36), face, 'Head', [0, H.y + 0.13, hz]);
  const bar = (len: number, y: number, z: number, r: number, mat: THREE.Material) => f.part(sweep([[-len, ey + y, z], [-len * 0.6, ey + y, z], [0, ey + y, z], [len * 0.6, ey + y, z], [len, ey + y, z]], [[0.0004, 0.0004], [r, r], [r, r], [r, r], [0.0004, 0.0004]], { seg: 28, up: [0, 1, 0] }), mat, 'Head');
  bar(0.33, 0, hz + 0.112, 0.0034, beam); bar(0.25, 0, hz + 0.111, 0.0085, haze);
  /* 관: 곧은 날 열아홉. 가운데가 가장 높고 바깥으로 계단처럼 낮아진다. 얼굴 앞은 뾰족한 아치로 트였다 */
  const N = 19, st = 0.0215; for (let i = 0; i < N; i++) {
    const c = i - (N - 1) / 2, a = Math.abs(c), x = c * st, top = 0.63 - a * 0.024 - (a > 0 ? 0.012 : 0) + 0.012 * (rnd(i + 3) - 0.5), open = a * st < 0.094, low = open ? 0.268 - 1.35 * (a * st) : 0.0 + (a - 4.4) * 0.024 + 0.01 * rnd(i), z1 = 0.118 - 0.011 * a * (open ? 0.4 : 1.1) + 0.006 * (i % 2), z0 = -0.125 + 0.0095 * a, th = 0.0155 + 0.003 * rnd(i + 20);
    // 앞 날과, 뒤통수를 가리는 뒤 날. 끝은 비스듬히 깎였다
    const slab = (y0: number, y1: number, za: number, zb: number, pk: number, cutA: number, cutB: number, mat: THREE.Material) => { const s = new THREE.Shape([[za, y0], [zb, y0 + (open ? 0 : 0.012)], [zb, y1 - cutB], [mix(za, zb, pk), y1], [za, y1 - cutA]].map(([p, q]) => new THREE.Vector2(p, q))); const q = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelSegments: 1 }).translate(0, 0, -th / 2).rotateY(-PI / 2); f.part(q, mat, 'Head', [x, H.y, hz], 0.82 + 0.26 * rnd(i + 7)); };
    slab(low, top, -0.012, z1, 0.12, 0.004, 0.05, i % 2 ? slate2 : slate); slab(-0.045 + a * 0.016, top - 0.006 - 0.005 * (i % 3), z0, -0.01, 0.94, 0.085, 0.001, i % 2 ? slate : slate2);
  }
  // 날 사이로 새는 빛: 앞은 둘, 뒤는 가운데 하나
  for (const s of [1, -1]) f.part(soft(0.004, 0.2, 0.004, 0.0015), seam, 'Head', [s * st * 5.5, H.y + 0.31, hz + 0.052]); f.part(soft(0.005, 0.34, 0.005, 0.002), seam, 'Head', [st * 0.5, H.y + 0.3, hz - 0.122]);
  /* 옷 몸통: 목을 감고 내려와 앞에서 비스듬히 여며진 긴 주름 */
  const T = TRUNK(n.y), fold = (a: number, v: number): number => { const s = a > PI ? a - TAU : a, w = s * 8.5 + 1.6 * Math.sin(s * 1.7 + 1) + 2.2 * v * Math.sign(Math.sin(s)) * Math.exp(-Math.abs(s) * 1.2); return Math.abs(Math.sin(w)) ** 0.7 * (0.75 + 0.5 * n1(a * 3, 5)); };
  const trunkW = (p: P3): Array<[string, number]> => { const y = p[1], k = [ramp(0.97, 1.12, y), ramp(1.1, 1.24, y), ramp(1.24, 1.38, y), ramp(n.y - 0.075, n.y + 0.02, y), ramp(n.y + 0.03, n.y + 0.12, y)]; return ([['Head', k[4]], ['neck_01', k[3] * (1 - k[4])], ['spine_03', k[2] * (1 - k[3])], ['spine_02', k[1] * (1 - k[2])], ['spine_01', k[0] * (1 - k[1])], ['pelvis', 1 - k[0]]] as Array<[string, number]>).filter(([, w]) => w > 0.004).slice(0, 4); };
  drape(f, night, { loop: true, u: 120, v: 44, at: (u, v) => { const a = u * TAU + PI, [y, rx, rf, rb] = along(T, v), S = Math.sin(a), C = Math.cos(a), d = mix(0.007, 0.021, ramp(0.3, 0.6, v)) * (0.65 + 0.35 * ramp(-0.4, 0.6, C)), q = (fold(((a % TAU) + TAU) % TAU, v) - 0.6) * d; return [S * (rx + q), y, mix(H.z, n.z, ramp(0, 0.16, v)) * ramp(0.42, 0.16, v) + 0.006 + C * ((C > 0 ? rf : rb) + q)]; }, keep: () => 1, tone: (u, v) => 0.42 + 0.72 * fold(((u * TAU + PI) % TAU + TAU) % TAU, v), weigh: trunkW });
  // 치마: 돌에 새긴 듯 곧은 주름이 땅까지 내려온다. 거의 골반을 따르고, 걸을 때만 다리 쪽으로 조금씩 흔들린다. 발은 끝내 보이지 않는다
  const pleat = (a: number, v: number): number => Math.abs(Math.sin(a * 11 + 0.5 * Math.sin(a * 3 + 1) + 0.35 * v)) ** 0.65 * (0.7 + 0.6 * n1(((a % TAU) + TAU) % TAU * 3.1, 17));
  drape(f, night, { loop: true, u: 132, v: 26, lining: 0.006, at: (u, v) => { const a = u * TAU + PI, y = mix(1.035, -0.14, v), o = ramp(0, 0.16, v) * 0.024 + 0.082 * v ** 1.15, q = (pleat(a, v) - 0.6) * mix(0.012, 0.036, v), S = Math.sin(a), C = Math.cos(a); return [S * (0.172 + o + q), y, 0.008 + C * ((C > 0 ? 0.138 : 0.142) + o * 1.05 + q) - 0.03 * v * ramp(0, -1, C)]; }, keep: () => 1, tone: (u, v) => 0.4 + 0.75 * pleat(u * TAU + PI, v), weigh: (p) => { const w = 0.17 * ramp(0.95, 0.35, p[1]), l = ramp(-0.14, 0.14, p[0]); return ([['pelvis', 1 - w], ['thigh_l', w * l], ['thigh_r', w * (1 - l)]] as Array<[string, number]>).filter(([, k]) => k > 0.004); } }, dark);
  // 등자락: 어깨돌 밑에서 치마 뒤를 따라 뒤꿈치까지 내려오는 겉자락. 흔들리는 천이 아니라 치마와 한 몸으로 움직여, 달리거나 떠도 말리거나 뚫리지 않는다
  const rib = (u: number): number => Math.abs(Math.sin(u * PI * 7)) ** 0.7;
  drape(f, night, { loop: false, u: 72, v: 30, lining: 0.008, at: (u, v) => { const y = mix(1.44, 0.0, v), k = ramp(1.44, 1.02, y), w = ramp(1.035, -0.14, y), o = ramp(0, 0.16, w) * 0.024 + 0.082 * w ** 1.15, a = PI + (u - 0.5) * mix(1.95, 1.75, v), S = Math.sin(a), C = Math.cos(a), q = 0.034 + 0.014 * rib(u) * ramp(0, 0.2, v), e = 1 - (2 * u - 1) ** 2; return [mix((0.5 - u) * 0.41, S * (0.172 + o + q), k), y - 0.045 * (1 - e) * (1 - k), mix(-0.088 - 0.082 * e, 0.008 + C * (0.142 + o * 1.05 + q) - 0.03 * w, k)]; }, keep: () => 1, tone: (u) => 0.45 + 0.6 * rib(u), weigh: (p) => { const y = p[1], t = ramp(1.02, 1.36, y), w = 0.17 * ramp(0.95, 0.35, y), l = ramp(-0.14, 0.14, p[0]); return ([['spine_03', t], ['pelvis', (1 - t) * (1 - w)], ['thigh_l', (1 - t) * w * l], ['thigh_r', (1 - t) * w * (1 - l)]] as Array<[string, number]>).filter(([, x]) => x > 0.004); } }, dark);
  // 허리의 얇은 돌 띠와 가운데 세로 빛
  const B = f.shell([0, 1.0, 0.006], [0, 1.09, 0.006], 'spine_01', (th) => { const S = Math.sin(th), C = Math.cos(th); return 1 / Math.hypot(S / 0.198, C / 0.168); }, 0.184), hoop = PI * 0.184;
  f.plate({ on: B, mat: stone, th: 0.012, gap: 0.002, cell: 0.026, bone: 'spine_01', out: [[-hoop, 0.012], [hoop, 0.012], [hoop, 0.05], [-hoop, 0.05]], grooves: [{ line: [[-hoop, 0.031], [-0.06, 0.031]], w: 0.0025, d: 0.006, mat: groove, both: true }, { line: [[0, 0.008], [0, 0.056]], w: 0.004, d: 0.004, mat: seam }] });
  const k = f.mark(), sh = g.at('upperarm_l'), el = g.at('lowerarm_l'), wr = g.at('hand_l');
  /* 소매: 어깨에서 곧게 내려와 손등 위로 넓게 트인다 */
  { const x0 = sh.x - 0.1, x1 = wr.x + 0.03; drape(f, night, { loop: true, u: 46, v: 36, lining: 0.004, at: (u, v) => { const a = u * TAU, x = mix(x0, x1, v), o = ramp(0.35, 1, v), ry = mix(0.1, 0.074, ramp(0, 0.3, v)) + 0.06 * o ** 1.3, rz = mix(0.1, 0.07, ramp(0, 0.3, v)) + 0.052 * o ** 1.3, w = 1 + (0.09 * Math.abs(Math.sin(a * 4 + 0.7)) - 0.05) * ramp(0.05, 0.4, v) * (0.6 + o); return [x, mix(sh.y, wr.y, v) + Math.cos(a) * ry * w, mix(sh.z, wr.z, v) - Math.sin(a) * rz * w]; }, keep: () => 1, tone: (u, v) => 0.5 + 0.55 * Math.abs(Math.sin(u * TAU * 4 + 0.7)) * (0.5 + 0.5 * v), weigh: (p) => { const t = ramp(el.x - 0.05, el.x + 0.05, p[0]), c = 0.6 * ramp(sh.x + 0.04, sh.x - 0.06, p[0]); return ([['clavicle_l', c], ['upperarm_l', (1 - t) * (1 - c)], ['lowerarm_l', t]] as Array<[string, number]>).filter(([, w]) => w > 0.004); } }, dark); }
  /* 돌 어깨: 목 곁의 윗돌과 팔을 덮은 아랫돌. 꺾인 홈을 새겼고 이음매에서 빛이 샌다 */
  const chip = (s: number, l: number) => 0.006 * (n1(s * 34 + 3, 2) - 0.5) + 0.006 * (n1(l * 37 + s * 9, 8) - 0.5);
  const A = f.shell([sh.x - 0.15, sh.y + 0.035, sh.z - 0.004], [sh.x + 0.055, sh.y - 0.012, sh.z - 0.004], 'clavicle_l', () => 0.1, 0.1), ua = -PI / 2 * 0.1, sA = (p: P2[]): P2[] => p.map(([x, y]) => [x + ua, y]);
  f.plate({ on: A, mat: stone, th: 0.034, gap: 0, bev: 0.009, cell: 0.016, bone: 'clavicle_l', bulge: chip, out: sA([[-0.118, 0.045], [-0.1, 0.018], [0.1, 0.012], [0.128, 0.05], [0.122, 0.15], [0.09, 0.204], [-0.092, 0.204], [-0.124, 0.146]]), grooves: [...maze(-0.05, 0.04, 0.05, 0.14, 4, groove), ...maze(0.077, 0.04, 0.016, 0.13, 2, groove), ...maze(-0.109, 0.04, 0.016, 0.13, 2, groove)].map((q) => ({ ...q, line: sA(q.line) })).concat([1, -1].map((s): Groove => ({ line: sA([[s * 0.064, 0.004], [s * 0.064, 0.21]]), w: 0.0028, d: 0.012, mat: seam }))) });
  const up = -PI / 2 * K.arm.mean, sB = (p: P2[]): P2[] => p.map(([x, y]) => [x + up, y]);
  f.plate({ on: K.arm, mat: stone, th: 0.034, gap: 0.036, bev: 0.009, cell: 0.017, bone: 'upperarm_l', bulge: (s, l) => chip(s + 1, l) + 0.018 * ramp(0.2, 0.06, l), out: sB([[-0.112, 0.0], [-0.09, -0.03], [0.09, -0.03], [0.114, 0.0], [0.1, 0.2], [0.05, 0.236], [-0.052, 0.228], [-0.102, 0.19]]), grooves: [...maze(-0.042, 0.02, 0.042, 0.19, 4, groove), ...maze(0.066, 0.02, 0.015, 0.16, 2, groove), ...maze(-0.096, 0.02, 0.015, 0.16, 2, groove)].map((q) => ({ ...q, line: sB(q.line) })).concat([1, -1].map((s): Groove => ({ line: sB([[s * 0.054, -0.03], [s * 0.054, 0.24]]), w: 0.0028, d: 0.012, mat: seam }))) });
  // 손등의 가는 빛금
  f.part(sweep([K.at('hand_l', [0.02, 0.02, 0.004]), K.at('hand_l', [0.07, 0.019, 0.006])], [[0.002, 0.0015]], { seg: 3 }), seam, 'hand_l'); f.mirror(k);
  // 얼굴 속의 별
  for (let i = 0; i < 40; i++) { const y = 1 - 1.75 * rnd(i + 300), a = (rnd(i + 330) - 0.5) * 2.6, q = Math.sqrt(Math.max(0, 1 - y * y)); f.part(new THREE.OctahedronGeometry(0.0009 + 0.0022 * rnd(i + 360) ** 3, 0), beam, 'Head', [Math.sin(a) * q * 0.0905, H.y + 0.13 + y * 0.1525, hz + Math.cos(a) * q * 0.1005]); }
  // 옷에 박힌 별: 크고 작은 점, 몇은 금빛
  const gold = m({ color: 0xffd9a0, kind: 'glow', glow: 2.4 }), white = m({ color: 0xcfe4ff, kind: 'glow', glow: 2, pulse: 0.3 });
  for (let i = 0; i < 46; i++) { const a = rnd(i) * TAU, v = 0.44 + 0.52 * rnd(i + 90), [y, rx, rf, rb] = along(T, v), C = Math.cos(a), p: P3 = [Math.sin(a) * (rx + 0.0135), y, 0.006 + C * ((C > 0 ? rf : rb) + 0.0135)]; const w = trunkW(p); f.part(new THREE.OctahedronGeometry(0.0013 + 0.0026 * rnd(i + 40) ** 3, 0), i % 9 === 0 ? gold : white, w.reduce((q, e) => (e[1] > q[1] ? e : q))[0], p); }
}

const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
type Bend = Record<string, P3>;
/** 팔을 앞으로 든 자세 (up 1 은 어깨 높이) */
const R = (up: number, out: number, el: number): Bend => ({ aim_r: [up, out, el] }), L = (up: number, out: number, el: number): Bend => ({ upperarm_l: [-1.45 * up, 0, out], lowerarm_l: [-el, 0, 0] });
/** 쓰러짐: 빛이 꺼지고, 선 채로 굳은 돌상이 앞으로 통째로 넘어가 한 번 튄다 */
const fall: Act = { keys: [[0, 'idle', 0.1], [2.2, 'idle', 0.5]], heat: (t) => (1 + 2 * bell(0.1, 0.12, t)) * ramp(0.75, 0.2, t) + 0.04,
  sway: (t) => { const q = 1.47 * ramp(0.35, 1.5, t) ** 2.2 - 0.05 * bell(1.62, 0.07, t); return { fwd: 0.95 * Math.sin(q) - 0.03 * hump(0, 0.15, 0.3, 0.6, t), up: -0.95 * (1 - Math.cos(q)) + 0.17 * Math.sin(q) }; },
  bend: (t) => { const q = 1.47 * ramp(0.35, 1.5, t) ** 2.2 - 0.05 * bell(1.62, 0.07, t); return { pelvis: [q, 0, 0], Head: [-0.12 * ramp(1.1, 1.5, t), 0, 0.05 * ramp(0.3, 1, t)] }; } };
/** 목을 세워 관이 앞으로 쏠리지 않게 한다. 서 있을 때(index.ts stand)도 걸을 때도 스킬에서도 같다 */
export const araeStance: Bend = { neck_01: [-0.2, 0, 0], Head: [0.05, 0, 0] };
const tall = (b: Bend): Bend => ({ ...b, neck_01: [-0.2, 0, 0], Head: [(b.Head?.[0] ?? 0) + 0.05, b.Head?.[1] ?? 0, b.Head?.[2] ?? 0] }), upright = (c: Act): Act => ({ ...c, bend: (t) => tall(c.bend!(t) as Bend) });
export const araeMoves: Moves = {
  // 윗몸은 상처럼 꼿꼿하고, 걸음만 느리고 무겁게 옮긴다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.45, heft: 0.16, lean: 0, poise: 0.94, death: fall,
  gait: (ph) => { const s = Math.sin(ph * TAU); return { up: 0.007 * Math.cos(ph * TAU * 2), bend: { spine_03: [-0.02, 0.03 * s, 0], Head: [0.05, -0.03 * s, 0], neck_01: [-0.2, 0, 0] } }; },
  attacks: [
    // 오른손으로 앞을 가리켜 빛을 보낸다 / 왼손을 가로로 그어 보낸다
    press({ keys: [[0, 'idle', 0.2], [1, 'idle', 1.1]], hit: 0.26, heat: (t) => 1 + 0.9 * bell(0.27, 0.13, t), sway: (t) => ({ fwd: 0.05 * hump(0.14, 0.28, 0.42, 0.95, t) }), bend: (t) => { const a = hump(0, 0.15, 0.17, 0.27, t), b = hump(0.15, 0.27, 0.46, 0.96, t); return { ...R(0.6 * a + 0.98 * b, 0.15 * a, 1.5 * a + 0.08 * b), spine_02: [0, -0.08 * a + 0.12 * b, 0], spine_03: [0, -0.16 * a + 0.24 * b, 0], Head: [0, 0.2 * a - 0.32 * b, 0] }; } }, 0.6),
    press({ keys: [[0, 'idle', 1.2], [1, 'idle', 2.1]], hit: 0.26, heat: (t) => 1 + 0.9 * bell(0.27, 0.13, t), sway: (t) => ({ fwd: 0.04 * hump(0.14, 0.28, 0.42, 0.95, t) }), bend: (t) => { const a = hump(0, 0.15, 0.17, 0.28, t), b = hump(0.15, 0.3, 0.46, 0.98, t); return { ...L(0.85 * a + 0.92 * b, -0.55 * a + 0.55 * b, 0.9 * a + 0.1 * b), spine_03: [0, -0.24 * a + 0.24 * b, 0], Head: [0, 0.18 * a - 0.2 * b, 0] }; } }, 0.6, undefined, -1),
  ],
  casts: {
    // 선 긋기: 뻗은 손끝을 왼쪽에서 오른쪽으로 곧게 가로지른다. 0.3초에 다 긋는다
    mech_arae: { keys: [[0, 'idle', 0.2], [1.1, 'idle', 1.2]], heat: (t) => 1 + 1.8 * hump(0.04, 0.26, 0.5, 1, t), sway: (t) => ({ fwd: 0.07 * hump(0.04, 0.3, 0.6, 1.05, t), yaw: 0.14 * hump(0, 0.07, 0.1, 0.24, t) - 0.16 * hump(0.14, 0.32, 0.6, 1.05, t) }), bend: (t) => { const a = hump(0, 0.08, 0.62, 1.08, t), s = -1 + 2 * ramp(0.08, 0.32, t); return { ...R(1.0 * a, (-0.1 + 0.62 * s) * a, 0.03 * a), hand_r: [0.1 * a, 0, 0], spine_02: [0, -0.16 * a * s, 0], spine_03: [-0.03 * a, -0.26 * a * s, 0], Head: [0.03 * a, 0.18 * a * s, 0] }; } },
    // 가름돌: 손바닥을 위로 들어 돌을 부르고, 0.55초에 아래로 눌러 판결한다
    ar_stone: { keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.4]], heat: (t) => 1 + 1.7 * hump(0.1, 0.45, 0.7, 1.2, t), sway: (t) => ({ up: 0.025 * hump(0, 0.34, 0.42, 0.55, t) - 0.03 * hump(0.46, 0.57, 0.7, 1.2, t) }), bend: (t) => { const u = hump(0, 0.34, 0.42, 0.56, t), d = hump(0.42, 0.56, 0.82, 1.26, t); return { ...L(1.75 * u + 0.62 * d, 0.2 * u + 0.08 * d, 0.2 * u + 0.12 * d), Head: [-0.16 * u + 0.12 * d, 0, 0], spine_03: [-0.09 * u + 0.08 * d, -0.1 * u, 0] }; } },
    // 물러서라: 두 손바닥을 가슴에서 앞으로 묵직하게 밀고, 벽이 나아가는 동안 그대로 버틴다
    ar_push: { keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.4]], heat: (t) => 1 + 1.5 * hump(0.05, 0.25, 0.65, 1.2, t), sway: (t) => ({ fwd: -0.04 * hump(0, 0.13, 0.15, 0.28, t) + 0.12 * hump(0.15, 0.5, 0.66, 1.22, t) }), bend: (t) => { const a = hump(0, 0.14, 0.16, 0.36, t), b = hump(0.15, 0.34, 0.68, 1.2, t); return { ...R(0.72 * a + 0.98 * b, 0.1 * a + 0.08 * b, 1.75 * a + 0.12 * b), ...L(0.72 * a + 0.98 * b, 0.1 * a + 0.08 * b, 1.75 * a + 0.12 * b), hand_r: [-0.7 * b, 0, 0], hand_l: [-0.7 * b, 0, 0], spine_03: [-0.05 * a + 0.07 * b, 0, 0] }; } },
    // 결투장: 두 팔을 양옆으로 활짝 벌려 땅을 부르고, 0.6초에 머리 위로 들어 올려 벽을 세운 뒤 천천히 내린다
    ult: { whole: true, keys: [[0, 'idle', 0.2], [2, 'idle', 2.1]], heat: (t) => 1.2 + 2.4 * hump(0.1, 0.55, 1.1, 1.9, t), sway: (t) => ({ up: -0.03 * hump(0, 0.2, 0.26, 0.42, t) + 0.1 * hump(0.3, 0.6, 1.1, 1.85, t) }), bend: (t) => { const o = hump(0, 0.26, 0.34, 0.6, t), u = hump(0.32, 0.6, 1.05, 1.9, t); return { ...R(0.3 * o + 1.25 * u, 0.75 * o + 0.6 * u, 0.1 * o + 0.35 * u), ...L(0.3 * o + 1.25 * u, 0.75 * o + 0.6 * u, 0.1 * o + 0.35 * u), Head: [0.1 * o - 0.14 * u, 0, 0], spine_03: [0.05 * o - 0.1 * u, 0, 0] }; } },
  },
  clothLooks: [],
};
/** 귀환 자세 (home.ts): 앞에 선을 긋고 두 손을 모은 채, 빛 속에 한 줄로 접혀 사라진다 */
export const araeHome: Act = upright({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 2 * ramp(1, 3.8, t), bend: (t) => { const a = hump(0.2, 0.6, 1.3, 1.9, t), s = -1 + 2 * ramp(0.5, 1.2, t), b = ramp(1.7, 2.6, t); return { ...R(1.0 * a + 0.52 * b, 0.6 * a * s - 0.28 * b, 0.05 * a + 0.95 * b), ...L(0.52 * b, -0.28 * b, 0.95 * b), Head: [0.06 * b, 0.12 * a * s, 0], spine_03: [0, -0.16 * a * s, 0] }; } });
for (const k of Object.keys(araeMoves.casts)) araeMoves.casts[k] = upright(araeMoves.casts[k]);
araeMoves.attacks = araeMoves.attacks.map(upright);
