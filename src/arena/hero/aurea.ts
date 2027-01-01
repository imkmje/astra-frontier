/**
 * 아우레아: 하늘 성소의 저울지기. 금으로 이은 실금이 가득한 하얀 도자기 두건과 얇은 갑옷, 얼굴 자리에는 푸른 빛만 고인다.
 * 두건·갑옷은 몸에 굽고, 얼굴의 빛 · 머리 뒤 빛 고리 · 등 뒤에 떠 있는 천칭은 따로 단다 (scaleGear).
 * 두 팔은 동작 자료 대신 손이 갈 자리와 손바닥의 방향으로 정한다: 동작이 바뀌어도 손이 끊기지 않고 흘러간다.
 * doll.mood.panL · panR (0~1) 이 왼쪽 · 오른쪽 접시에 고인 빛이고, 무거운 쪽으로 대가 기운다.
 * 궁극기의 하늘 천칭은 greatScale() 로 내보낸다.
 */
import { press } from './hew';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, ring, sweep, turn } from './bits';
import { curve, ramp, sym, type Axis, type Forge, type P2, type Plate } from './forge';
import { Kit, move, PI } from './kit';
import { paint, type Live, type Look } from './paint';
import type { ClothSpec } from './cloth';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';
import type { Doll, Suit } from './stage';
import { elbow, swivel } from './steady';
import type { Mats } from './velo';

type P3 = [number, number, number];
const TAU = PI * 2, clamp = THREE.MathUtils.clamp, fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
/** 올랐다 머물다 내리는 언덕, 종 모양 봉우리 */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));

/* 백자: 유약이 두껍고, 굵은 금줄 사이로 가는 실금이 갈라진다 (잔금과 따뜻하고 찬 얼룩은 glaze 가 얹는다) */
const PORC: Look = { color: 0xc9c2b7, kind: 'steel', metal: 0.04, rough: 0.36, freq: 14, bump: 0.35, coat: 1, crack: { freq: 4.6, w: 0.012, color: 0xc07a22, glow: 0.3, spread: 0.55, dark: 0.75 } };
const GOLD: Look = { color: 0xe2ab55, kind: 'steel', metal: 0.9, rough: 0.27, freq: 60, bump: 0.8 };
/** 망치 자국이 난 금 */
const BEATEN: Look = { color: 0xd69c48, kind: 'stone', metal: 0.9, rough: 0.3, freq: 42, bump: 1.6 };
const UNDER: Look = { color: 0x4a4a55, kind: 'cloth', rough: 0.78, freq: 190, bump: 1.1 };
const LINER: Look = { color: 0x20283a, kind: 'cloth', rough: 0.9, freq: 120, bump: 0.5 };
const BLUE: Look = { color: 0x2478ff, kind: 'glow', glow: 1.6, pulse: 0.08 };
/** 멀리서도 읽히게 스스로 조금 빛나는 금 (고리와 천칭) */
const BRIGHT: Look = { color: 0xeab052, kind: 'steel', metal: 0.6, rough: 0.3, freq: 50, bump: 0.5 };
/** 옷자락: 천처럼 휘는 얇은 백자 */
const SHEET: Look = { color: 0xc6bfb3, kind: 'steel', metal: 0.02, rough: 0.34, freq: 12, bump: 0.3, coat: 0.8, crack: { freq: 3.8, w: 0.0115, color: 0xc07a22, glow: 0.28, spread: 0.56, dark: 0.75 } };

/** 체형: 큰 키의 거의 절반이 다리. 어깨는 좁게 흐르고 허리는 가늘다 */
const HEAD_K = 0.9;
export const aureaShape: Shape = { clavicle: [0.96, 0.95], neck_01: [1.16, 0.92], pelvis: [1, 0.88], spine_01: [1.08, 0.76], spine_02: [1.07, 0.82], spine_03: [1.03, 0.92], upperarm: [1.1, 0.88], lowerarm: [1.17, 0.87], hand: [1.12, 0.92], thigh: [1.24, 0.8], calf: [1.32, 0.84], Head: [1, HEAD_K] };

/* ───────────── 금줄 ───────────── */
/** 꺾이며 뻗는 금 하나 */
const crackle = (a: P2, ang: number, len: number, seed: number, n = 5): P2[] => { const out: P2[] = [a]; let [x, y] = a; for (let i = 0; i < n; i++) { const b = ang + (rnd(seed + i * 3) - 0.5) * 1.15, d = len / n * (0.7 + 0.6 * rnd(seed + i * 7 + 1)); x += Math.cos(b) * d; y += Math.sin(b) * d; out.push([x, y]); } return out; };
/** 줄기 하나와 곁가지 둘 */
const branch = (a: P2, ang: number, len: number, seed: number): P2[][] => { const m = crackle(a, ang, len, seed); return [m, crackle(m[2], ang + 0.85, len * 0.42, seed + 40, 3), crackle(m[3], ang - 0.8, len * 0.36, seed + 60, 3)]; };
/** 점이 도형 안에 있나 */
const within = (poly: P2[], x: number, y: number): boolean => { let w = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) w = !w; } return w; };
/** 판 위로 도톰하게 메운 금: 판을 자르지 않고 겉면을 따라 세모 단면의 가는 띠를 얹는다 (면을 아낀다). 판의 윤곽을 벗어나면 거기서 끊는다 */
function mend(f: Forge, o: Plate, lines: P2[][], gold: THREE.Material, w = 0.0021): void {
  const { on } = o, lift = (o.gap ?? 0.004) + (o.th ?? 0.012) - 0.0006, at = (s: number, l: number, h: number): P3 => { const t = s / on.mean, r = on.rad(t, l) + lift + (o.bulge?.(s, l, 1) ?? 0) + h; return on.a.clone().addScaledVector(on.y, l).addScaledVector(on.x, Math.sin(t) * r).addScaledVector(on.z, Math.cos(t) * r).toArray(); };
  lines.forEach((line, k) => {
    const pts: P2[] = []; for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < 3; j++) pts.push([line[i][0] + (line[i + 1][0] - line[i][0]) * j / 3, line[i][1] + (line[i + 1][1] - line[i][1]) * j / 3]); pts.push(line[line.length - 1]); const cut = pts.findIndex(([x, y], i) => i > 0 && !within(o.out, x, y)), keep = cut < 0 ? pts : pts.slice(0, cut); if (keep.length < 3) return;
    const p = keep.map(([x, y]) => at(x, y, 0)), m = keep[keep.length >> 1], n = new THREE.Vector3(...at(m[0], m[1], 0.02)).sub(new THREE.Vector3(...at(m[0], m[1], 0))).toArray(), e = k % 3 ? w * 0.72 : w;
    const geo = sweep(p, [[e, e * 0.8], [e * 1.1, e * 0.85], [e * 0.8, e * 0.7], [e * 0.25, e * 0.3]], { seg: keep.length - 1, sec: [[1, 0], [0, 1], [-1, 0]], up: n, crease: 1.2 }), P = geo.attributes.position, v = new THREE.Vector3(); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
    const bone = o.bone ? f.fig.id(o.bone) : -1; f['add'](geo, gold, (i) => (bone >= 0 ? [[bone, 1]] : on.weigh(v.fromBufferAttribute(P, i).sub(on.a).dot(on.y))));
  });
}
const smooth = (p: P2[], n: number): P2[] => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(n).map((v): P2 => [v.x, v.y]);
/** 표에서 읽기: [자리, 값...] 를 부드럽게 잇는다 */
const table = (T: number[][], x: number, k: number): number => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const g = (j: number) => T[clamp(j, 0, T.length - 1)][k], a = T[i][0], b = T[i + 1][0], t = clamp((x - a) / (b - a), 0, 1), p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2); return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); };

/* ───────────── 몸 ───────────── */
/** 두건의 바닥 높이와 꼭대기 (처음 자세). 높이마다 [옆 · 앞 · 뒤] 로 나온 정도 */
const HOOD_Y = 1.35, HOOD_TOP = 1.985;
const HOOD: number[][] = [[1.35, 0.225, 0.19, 0.19], [1.46, 0.215, 0.186, 0.18], [1.54, 0.19, 0.176, 0.17], [1.61, 0.158, 0.168, 0.165], [1.68, 0.138, 0.172, 0.16], [1.78, 0.131, 0.18, 0.172]];
const hoodAt = (y: number, k: number): number => (y < 1.78 ? table(HOOD, y, k) : HOOD[5][k] * Math.sqrt(Math.max(0, 1 - ((y - 1.78) / (HOOD_TOP - 1.78)) ** 2.25)));
export function aurea(f: Forge, m: Mats): void {
  const porc = m(PORC), gold = m(GOLD), beaten = m(BEATEN), under = m(UNDER), liner = m(LINER), blue = m(BLUE);
  const T = { w: 0.0055, h: 0.0028, mat: gold }, thin = { w: 0.0038, h: 0.0018, mat: gold };
  const isHand = (b: string) => /hand|thumb|index|middle|ring|pinky/.test(b); /* 판에 덮이는 살은 덜어 낸다: 얇은 판을 뚫고 나오지 않게 */ f.suit(under, under, 0, (b, p) => b !== 'Head' && !isHand(b) && !(/spine|pelvis|clavicle/.test(b) && p.y < 1.53 && (p.y > 0.995 || Math.abs(p.x) > 0.06)) && !(b.startsWith('thigh') && p.y > 0.9 && (Math.abs(p.x) > 0.075 || p.z < -0.02))); f.suit(porc, porc, 0.0012, isHand);
  const K = new Kit(f), g = f.fig, B = K.body, n = g.at('neck_01'), zc = 0.004;

  // 두건: 정수리에서 어깨로 흘러내려 등 가운데에서 뾰족하게 끝나는 얇은 백자 한 장. 둘레의 0 은 등 뒤, ±π 는 이마
  const R0 = 0.15, Q = PI * R0, shell = f.shell([0, HOOD_Y, zc], [0, HOOD_TOP, zc], 'Head', (t, l) => {
    const y = HOOD_Y + l, s = Math.sin(t), c = -Math.cos(t), W = hoodAt(y, 1), D = hoodAt(y, c > 0 ? 2 : 3), p = 2.15, r = Math.pow(Math.pow(Math.abs(s) / Math.max(W, 1e-5), p) + Math.pow(Math.abs(c) / Math.max(D, 1e-5), p), -1 / p);
    // 옆에서 등으로 감기는 느슨한 주름
    const a = Math.abs(t), fold = Math.sin(a * 5.2 - (y - 1.5) * 9) * 0.0055 * ramp(1.78, 1.6, y) * ramp(2.6, 2.1, a); return r + fold;
  }, R0), up = (y: number) => y - HOOD_Y, head = g.id('Head'), chestB = g.id('spine_03');
  const hood: Axis = { ...shell, x: shell.x.clone().negate(), z: shell.z.clone().negate(), weigh: (l) => { const w = ramp(1.53, 1.7, HOOD_Y + l); return w <= 0 ? [[chestB, 1]] : w >= 1 ? [[head, 1]] : [[chestB, 1 - w], [head, w]]; } };
  const fro = (a: number): number => (PI - a) * R0; // 이마에서 잰 각도
  const mouth = smooth([[fro(1.62), up(1.462)], [fro(1.28), up(1.474)], [fro(1.04), up(1.52)], [fro(0.86), up(1.6)], [fro(0.78), up(1.69)], [fro(0.68), up(1.77)], [fro(0.44), up(1.845)], [fro(0.0), up(1.878)]], 26);
  const hem = smooth([[0, up(1.362)], [fro(2.75), up(1.392)], [fro(2.3), up(1.436)], [fro(1.9), up(1.456)], [fro(1.62), up(1.462)]], 14).slice(0, -1);
  const L = HOOD_TOP - HOOD_Y;
  /** 백자판 한 장과 그 위의 금줄 */
  const shard = (o: Plate, lines: P2[][], w?: number): void => { f.plate(o); mend(f, o, lines, gold, w); };
  shard({ on: hood, mat: porc, th: 0.006, gap: 0, bev: 0.003, cell: 0.0165, crease: 1.2, trim: { w: 0.0078, h: 0.0035, mat: gold }, out: sym([...hem, ...mouth, [Q, L - 0.002], [0, L - 0.002]]) },
    [...branch([fro(0.95), up(1.86)], 2.6, 0.3, 3), ...branch([-fro(0.8), up(1.8)], 0.7, 0.34, 11), ...branch([-0.02, up(1.4)], 1.9, 0.34, 21), ...branch([fro(1.35), up(1.5)], 1.9, 0.26, 31), ...branch([-fro(1.3), up(1.5)], 1.2, 0.24, 47), ...branch([0.06, up(1.9)], -1.5, 0.24, 87)], 0.0023);
  // 이마에서 정수리를 넘어 뒤통수까지 이어지는 가는 금 등줄기 (맨 위의 이음매를 덮는다)
  { const pts: P3[] = []; for (let i = 0; i <= 26; i++) { const u = i / 26, y = u < 0.45 ? 1.876 + (HOOD_TOP - 1.876) * Math.sin(u / 0.45 * PI / 2) : HOOD_TOP - (HOOD_TOP - 1.72) * (1 - Math.cos((u - 0.45) / 0.55 * PI / 2)); pts.push([0, y + 0.013 * bell(0.45, 0.16, u), zc + (u < 0.45 ? hoodAt(y, 2) + 0.004 : -hoodAt(y, 3) - 0.004)]); }
    f.part(sweep(pts, [[0.0065, 0.005], [0.0085, 0.0075], [0.009, 0.008], [0.0065, 0.005], [0.002, 0.002]], { seg: 40, up: [1, 0, 0], crease: 1 }), gold, 'Head'); const cap: P2[] = [[0, 0.0105]]; for (let i = 1; i <= 8; i++) { const d = 0.026 * (i / 8) ** 2; cap.push([Math.sqrt(1 - ((HOOD_TOP - d - 1.78) / (HOOD_TOP - 1.78)) ** 2.25) + 0.06, -d + 0.0105 * (1 - (i / 8) ** 4)]); } f.part(turn(cap.reverse(), 36, 2).scale(0.131, 1, 0.176).translate(0, HOOD_TOP, zc), porc, 'Head'); }
  // 두건 안쪽: 깊은 곳은 어둡다
  f.plate({ on: hood, mat: liner, th: 0.002, gap: -0.013, bev: 0.001, cell: 0.03, crease: 1.2, out: sym([[0, up(1.42)], [fro(1.75), up(1.5)], [fro(1.35), up(1.6)], [fro(1.12), up(1.7)], [fro(0.95), up(1.8)], [fro(0.6), up(1.9)], [fro(0.3), up(1.93)], [fro(0.3), L - 0.012], [0, L - 0.012]]) });

  // 몸통: 매끈하게 부푼 가슴판 한 장과, 허리를 한 바퀴 감싸는 얇은 판. 세로 금줄이 모양을 나눈다
  const puff = (s: number, l: number) => 0.012 * Math.exp(-(((Math.abs(s) - 0.07) / 0.055) ** 2) - (((l - 0.43) / 0.075) ** 2)) + 0.006 * Math.exp(-((s / 0.05) ** 2) - (((l - 0.36) / 0.1) ** 2)), round = (p: P2[], n = 44): P2[] => curve(sym(p), n), b0 = K.back;
  shard({ on: B, bone: 'spine_03', mat: porc, trim: T, th: 0.009, gap: 0.009, cell: 0.017, bulge: puff, out: round([[0, 0.585], [0.055, 0.6], [0.103, 0.588], [0.13, 0.52], [0.146, 0.44], [0.186, 0.37], [0.19, 0.31], [0.12, 0.262], [0.05, 0.225], [0, 0.205]], 52) },
    [[[0, 0.42], [0, 0.32], [0, 0.21]], ...branch([0.035, 0.44], -1.0, 0.24, 5), ...branch([-0.05, 0.47], -2.0, 0.26, 17), ...branch([0.13, 0.36], 2.2, 0.16, 71), ...branch([-0.12, 0.3], 1.0, 0.15, 83)]);
  shard({ on: B, mat: porc, trim: thin, th: 0.007, gap: 0.008, cell: 0.022, out: [[-b0, 0.03], [b0, 0.03], [b0, 0.31], [-b0, 0.31]] },
    [[[0, 0.24], [0, 0.14], [0, 0.05]], [[0.075, 0.26], [0.055, 0.17], [0.075, 0.05]], [[-0.075, 0.26], [-0.055, 0.17], [-0.075, 0.05]], [[0.17, 0.3], [0.15, 0.18], [0.17, 0.05]], [[-0.17, 0.3], [-0.15, 0.18], [-0.17, 0.05]], ...branch([0.02, 0.2], -0.6, 0.14, 91), ...branch([-0.1, 0.1], 1.9, 0.14, 39), ...branch([0.26, 0.1], 1.2, 0.18, 53), ...branch([-0.24, 0.24], -1.8, 0.18, 59)]);
  shard({ on: B, bone: 'spine_03', mat: porc, trim: T, th: 0.009, gap: 0.009, cell: 0.02, bulge: (s, l) => 0.012 * Math.exp(-(((Math.abs(s - b0) - 0.08) / 0.055) ** 2)) * ramp(0.25, 0.42, l), out: move(round([[0, 0.6], [0.075, 0.6], [0.125, 0.55], [0.142, 0.45], [0.146, 0.36], [0.09, 0.285], [0, 0.23]], 50), b0) },
    [[[b0, 0.4], [b0, 0.3], [b0, 0.24]], ...branch([b0 + 0.03, 0.4], -1.2, 0.18, 33), ...branch([b0 - 0.04, 0.32], 2.2, 0.16, 37)]);
  // 가슴판과 등판 사이의 겨드랑이
  f.plate({ on: B, mat: under, th: 0.002, gap: -0.01, cell: 0.05, out: [[-b0, 0.28], [b0, 0.28], [b0, 0.545], [-b0, 0.545]] });
  // 허리띠와 그 아래로 겹쳐 핀 백자 꽃잎 (옷자락의 매단 자리를 덮는다)
  const petal = (c: number, w: number, len: number, gap: number, seed: number): void => shard({ on: B, bone: 'pelvis', mat: porc, trim: thin, th: 0.006, gap, cell: 0.019, bulge: (_s, l) => 0.036 * ramp(0.05, -0.13, l), out: move(round([[0, 0.052], [w, 0.052], [w * 1.1, -0.03], [w * 0.82, -len * 0.55], [w * 0.36, -len * 0.86], [0, -len]], 36), c * B.mean) }, branch([c * B.mean + 0.01, 0.03], -1.7, 0.17, seed));
  f.plate({ on: B, bone: 'pelvis', mat: gold, th: 0.007, gap: 0.034, cell: 0.03, out: [[-b0, 0.036], [b0, 0.036], [b0, 0.056], [-b0, 0.056]] });
  petal(PI, 0.075, 0.28, 0.022, 61);
  // 허리 앞의 푸른 돌과 저울추 모양 금장식
  { const by = B.a.y + 0.046, bz = B.rad(0, 0.046) + 0.044; f.part(turn([[0, 0.012], [0.017, 0.01], [0.026, 0.003], [0.027, -0.004]], 24).scale(1, 1, 1.35).rotateX(PI / 2), gold, 'pelvis', [0, by, bz]); f.part(ball(0.012, 0.017, 0.008, 14), blue, 'pelvis', [0, by, bz + 0.01]); f.part(turn([[0, 0], [0.004, -0.004], [0.0045, -0.014], [0.012, -0.022], [0.0135, -0.045], [0.004, -0.062], [0, -0.066]], 14).translate(0, by - 0.034, bz - 0.002), gold, 'pelvis'); }

  // 가슴받이: 망치로 두드린 금이 깃 사이에서 명치로 뾰족하게 내려온다
  f.plate({ on: B, mat: beaten, bone: 'spine_03', th: 0.011, gap: 0.016, cell: 0.011, bulge: puff, trim: { w: 0.0042, h: 0.0025, mat: gold }, out: curve(sym([[0, 0.59], [0.05, 0.585], [0.064, 0.55], [0.05, 0.505], [0.024, 0.455], [0, 0.4]]), 44) });
  const k = f.mark();
  petal(0.7, 0.062, 0.25, 0.027, 67); petal(1.6, 0.06, 0.3, 0.023, 73); petal(2.42, 0.055, 0.25, 0.027, 79);
  // 높은 깃: 앞이 갈라져 두 자락이 뺨까지 솟는다. 밖은 백자, 테는 금
  const cy0 = n.y - 0.062, col = f.shell([0, cy0, n.z + 0.006], [0, cy0 + 0.24, n.z + 0.03], 'spine_03', (t, l) => { const v = l / 0.24, c = Math.cos(t); return 0.172 - 0.097 * ramp(-0.22, 0.38, v) + 0.028 * ramp(0.4, 1, v) + 0.012 * c * ramp(0.2, 0.9, v) - 0.012 * Math.abs(Math.sin(t)) * ramp(0.3, 1, v); }, 0.09), CQ = PI * 0.09;
  shard({ on: col, mat: porc, bone: 'spine_03', th: 0.0065, gap: 0.004, bev: 0.0028, cell: 0.0165, trim: { w: 0.0058, h: 0.003, mat: gold }, out: [...smooth([[0.004, -0.062], [0.006, 0.0], [0.007, 0.05], [0.011, 0.1], [0.03, 0.15], [0.055, 0.186], [0.078, 0.196], [0.1, 0.182], [0.14, 0.15], [CQ, 0.132]], 26), [CQ, 0.0], ...smooth([[0.2, 0], [0.11, -0.012], [0.05, -0.034], [0.004, -0.062]], 12).slice(0, -1)] as P2[] }, [...branch([0.03, 0.03], 1.2, 0.15, 7), ...branch([0.11, 0.02], 1.5, 0.13, 19)], 0.0017);
  f.plate({ on: col, mat: liner, bone: 'spine_03', th: 0.001, gap: -0.004, bev: 0.0005, cell: 0.03, out: [[0.02, 0], [CQ, 0], [CQ, 0.12], [0.1, 0.165], [0.045, 0.15], [0.02, 0.09]] });

  // 어깨: 살갗을 따라 흐르는 매끈한 덮개 한 장, 그 밑에서 팔꿈치까지 벌어지는 얇은 소매판
  const AR = K.arm, top = -PI / 2 * AR.mean, S = (p: P2[], c = 46) => move(curve(sym(p), c), top);
  shard({ on: AR, mat: porc, bone: 'upperarm_l', th: 0.006, gap: 0.007, cell: 0.019, trim: thin, bulge: (_s, l) => 0.012 * ramp(0.1, 0.29, l) + 0.02 * ramp(0.24, 0.36, l), out: S([[0, 0.12], [0.08, 0.125], [0.118, 0.15], [0.128, 0.24], [0.112, 0.31], [0.06, 0.345], [0, 0.36]]) }, [...branch([top + 0.03, 0.16], 1.4, 0.19, 27), ...branch([top - 0.07, 0.32], -1.3, 0.15, 63)]);
  shard({ on: AR, mat: porc, bone: 'upperarm_l', th: 0.008, gap: 0.015, cell: 0.0165, crease: 0.9, trim: { w: 0.0062, h: 0.003, mat: gold }, bulge: (_s, l) => 0.017 * Math.sin(PI * clamp((l - 0.02) / 0.19, 0, 1) * 0.86 + 0.1), out: S([[0, 0.205], [0.06, 0.2], [0.115, 0.176], [0.134, 0.12], [0.12, 0.058], [0.07, 0.03], [0, 0.022]]) }, [...branch([top - 0.02, 0.07], 1.0, 0.15, 13), ...branch([top + 0.09, 0.1], 2.4, 0.12, 29)]);
  for (const [a, l] of [[0.95, 0.105], [-0.95, 0.105]]) { const t = top / AR.mean + a, r = AR.rad(t, l) + 0.036; f.part(ball(0.0072, 0.0072, 0.0072, 10), gold, 'upperarm_l', AR.a.clone().addScaledVector(AR.y, l).addScaledVector(AR.x, Math.sin(t) * r).addScaledVector(AR.z, Math.cos(t) * r).toArray() as P3); }
  // 팔뚝: 손목으로 갈수록 살짝 벌어지는 긴 토시, 팔꿈치 쪽은 뾰족하게 솟는다
  K.elbow({ mat: gold, r: 0.036 });
  { const F = K.fore, u = -PI / 2 * F.mean, w = PI * F.mean, FL = F.len; shard({ on: F, mat: porc, bone: 'lowerarm_l', th: 0.006, gap: 0.006, cell: 0.0125, crease: 1.1, trim: thin, bulge: (_s, l) => 0.008 * ramp(0.12, 0.02, l) + 0.007 * ramp(FL - 0.07, FL - 0.02, l), out: move([[-w, 0.05], [-0.06, 0.036], [-0.025, 0.012], [0, -0.004], [0.025, 0.012], [0.06, 0.036], [w, 0.05], [w, FL - 0.03], [0.05, FL - 0.026], [0, FL - 0.012], [-0.05, FL - 0.026], [-w, FL - 0.03]], u) }, [[[u, 0.02], [u + 0.004, 0.14], [u, FL - 0.03]], ...branch([u + 0.01, 0.1], 1.1, 0.15, 43), ...branch([u - 0.02, 0.22], -1.9, 0.15, 57)]); }
  { const h = g.at('hand_l'); f.part(ring(0.0315, 0.0035, 26, TAU, 6).rotateY(PI / 2), gold, 'hand_l', [h.x - 0.014, h.y, h.z]); f.part(turn([[0, 0.004], [0.009, 0.003], [0.012, 0]], 14).translate(h.x + 0.05, h.y + 0.0165, h.z + 0.004), gold, 'hand_l'); f.part(ball(0.005, 0.0035, 0.005, 8), blue, 'hand_l', [h.x + 0.05, h.y + 0.0205, h.z + 0.004]); }

  // 다리: 갈라진 옷자락 사이로 보이는 가늘고 긴 백자 다리
  { const TH = K.thigh, SH = K.shin; shard({ on: TH, mat: porc, bone: 'thigh_l', th: 0.006, gap: 0.003, cell: 0.026, trim: thin, out: round([[0, 0.03], [0.1, 0.06], [0.15, 0.12], [0.14, 0.34], [0.07, 0.39], [0, 0.4]]) }, branch([0.02, 0.1], 1.4, 0.3, 97));
    K.knee({ mat: porc, trim: thin, r: 0.044 }); K.greave({ mat: porc, trim: thin, th: 0.006, gap: 0.004, flare: 0.004, cell: 0.024 }); mend(f, { on: SH, mat: porc, bone: 'calf_l', th: 0.0065, gap: 0.004, out: [[-0.1, 0.08], [0.1, 0.08], [0.1, 0.42], [-0.1, 0.42]] }, branch([0.03, 0.12], 1.4, 0.3, 97), gold); K.boot({ mat: porc, second: gold, sole: gold, k: 0.86 }); }
  f.mirror(k);
}

/* ───────────── 천칭과 고리의 모양 ───────────── */
/** 재질별로 묶는다 (처음 자세의 자리를 함께 적어 무늬가 붙는다) */
function pack(list: Array<[THREE.BufferGeometry, number]>, n: number): Array<THREE.BufferGeometry | null> {
  return Array.from({ length: n }, (_, k) => { const l = list.filter(([, i]) => i === k).map(([q]) => { const o = q.index ? q.toNonIndexed() : q.clone(); for (const a of Object.keys(o.attributes)) if (a !== 'position' && a !== 'normal') o.deleteAttribute(a); if (!o.attributes.normal) o.computeVertexNormals(); o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).fill(1), 3)); return o; });
    if (!l.length) return null; const o = mergeGeometries(l)!; o.setAttribute('bindPos', o.attributes.position.clone()); for (const q of l) q.dispose(); return o; });
}
/** 바깥으로 옅어지는 둥근 빛 (앞 +z, 반지름 1) */
function glowGeo(pow = 2.2, seg = 28): THREE.BufferGeometry { const g = new THREE.RingGeometry(0.001, 1, seg, 6), P = g.attributes.position, c = new Float32Array(P.count * 4).fill(1); for (let i = 0; i < P.count; i++) c[i * 4 + 3] = Math.max(0, 1 - Math.hypot(P.getX(i), P.getY(i))) ** pow; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; }
/** 접시에서 쏟아지는 빛: 입술에서 앞으로 넘어 아래로 곧게 떨어진다 (길이 1, 끝은 옅어진다) */
function pourGeo(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = [], N = 16; for (let s = 0; s < 4; s++) { const base = pos.length / 3, a = s / 4 * PI; for (let i = 0; i <= N; i++) { const v = i / N, z = 0.16 * (1 - (1 - v) ** 3), y = -(v ** 1.6), w = 0.085 * (1 - 0.35 * v); for (const e of [-1, 0, 1]) { pos.push(e * w * Math.cos(a), y, z + e * w * Math.sin(a)); col.push(1, 1, 1, e ? 0 : 0.7 * ramp(0, 0.06, v) * (1 - v) ** 0.8); } if (i < N) for (const c of [0, 1]) { const q = base + i * 3 + c; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); return g;
}
/** 저울대 (반길이 1 의 왼·오른팔, 두께 w): 가운데에서 솟아 휘고 끝이 말린다. 고리는 x=±1, y=0 */
function beamParts(w: number, fine = 1): Array<[THREE.BufferGeometry, number]> {
  const l: Array<[THREE.BufferGeometry, number]> = [], n = Math.round(22 * fine), sec: P2[] = [[1, 0], [0.7, 0.75], [0, 1], [-0.7, 0.75], [-1, 0], [-0.7, -0.75], [0, -1], [0.7, -0.75]];
  for (const s of [1, -1]) {
    l.push([sweep([[0, 0.05, 0], [s * 0.2, 0.115, 0], [s * 0.46, 0.05, 0], [s * 0.74, 0.0, 0], [s * 0.93, 0.055, 0], [s * 1.045, 0.115, 0], [s * 1.1, 0.075, 0], [s * 1.065, 0.045, 0]], [[w * 1.5, w * 1.35], [w * 1.25, w * 1.2], [w, w], [w * 0.95, w * 0.95], [w * 1.05, w], [w * 0.75, w * 0.75], [w * 0.5, w * 0.5], [w * 0.55, w * 0.55]], { seg: n * 2, sec, up: [0, 0, 1], crease: 1 }), 0]);
    // 아래를 받치는 가는 덩굴
    l.push([sweep([[s * 0.05, -0.035, 0], [s * 0.22, 0.0, 0], [s * 0.36, 0.045, 0], [s * 0.5, 0.0, 0], [s * 0.6, -0.028, 0], [s * 0.67, -0.004, 0], [s * 0.63, 0.018, 0]], [[w * 0.8, w * 0.8], [w * 0.55, w * 0.55], [w * 0.55, w * 0.55], [w * 0.4, w * 0.4]], { seg: n, sec, up: [0, 0, 1], crease: 1 }), 0]);
    for (const x of [0.46, 0.93]) l.push([ball(w * 1.7, w * 1.7, w * 1.7, 10).translate(s * x, x < 0.5 ? 0.05 : 0.055, 0), 0]);
    l.push([ring(0.034, w * 0.42, 14, TAU, 6).translate(s, 0.022, 0), 0]);
  }
  // 가운데 기둥 장식: 백합꽃 모양 꼭지와 아래로 뻗은 바늘
  l.push([turn([[0, 0.3], [0.012, 0.27], [0.03, 0.2], [0.022, 0.16], [0.045, 0.14], [0.05, 0.1], [0.075, 0.07], [0.08, 0.03], [0.05, -0.02], [0.03, -0.05], [0.036, -0.07], [0.018, -0.12], [0.004, -0.24], [0, -0.25]], Math.round(16 * fine)), 0]); l.push([ball(0.036, 0.036, 0.036, 12).translate(0, 0.05, 0.062), 2]); l.push([ring(0.046, 0.011, 18, TAU, 6).translate(0, 0.05, 0.062), 0]);
  return l;
}
/** 접시 하나 (고리가 원점, 사슬 길이 h, 반지름 r): 사슬 셋과 얕은 접시. links 0 이면 사슬 대신 구슬 꿴 줄 */
function panParts(h: number, r: number, links: number, wire: number, fine = 1, sides = 5): Array<[THREE.BufferGeometry, number]> {
  const l: Array<[THREE.BufferGeometry, number]> = [], n = Math.round(36 * fine);
  for (let c = 0; c < 3; c++) { const a = c / 3 * TAU + PI / 2, x = Math.cos(a) * r * 0.97, z = Math.sin(a) * r * 0.97, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, -h, z).normalize()), len = Math.hypot(x, h, z) - 0.02;
    for (let i = 0; i < links; i++) { const L = len / links, o = new THREE.TorusGeometry(L * 0.42, wire, sides, sides + 3).scale(0.62, 1.32, 1).rotateY(i % 2 ? PI / 2 : 0).rotateY(a).translate(0, -0.02 - L * (i + 0.5), 0).applyQuaternion(q); l.push([o, 0]); }
    l.push([ball(wire * 2, wire * 2, wire * 2, 8).translate(x, -h + wire, z), 0]); }
  l.push([turn([[0, -r * 0.36], [r * 0.4, -r * 0.33], [r * 0.78, -r * 0.18], [r * 0.99, 0.0], [r * 1.07, r * 0.03], [r * 1.05, r * 0.085], [r * 0.97, r * 0.07]], n, 0.8).translate(0, -h, 0), 0]); l.push([turn([[r * 0.97, r * 0.07], [r * 0.74, -r * 0.13], [r * 0.38, -r * 0.27], [0, -r * 0.3]], n, 0.9).translate(0, -h, 0), 1]);
  l.push([turn([[0.0, -r * 0.35], [r * 0.12, -r * 0.4], [r * 0.05, -r * 0.5], [r * 0.09, -r * 0.6], [0, -r * 0.72]], 12).translate(0, -h, 0), 0]); return l;
}
/** 접시에 고인 빛 (반지름 1, 위가 볼록) : 높이는 배율로 */
const pool = (n: number): THREE.BufferGeometry => turn([[0, 0.42], [0.34, 0.38], [0.66, 0.26], [0.88, 0.1], [0.96, 0]], n, 1.2);

/** 저울의 크기 (m, 키 1.83 기준): 반길이 · 사슬 · 접시 */
const BEAM = 0.5, HANG = 0.5, PAN = 0.15;
interface Shapes { halo: Array<THREE.BufferGeometry | null>; beam: Array<THREE.BufferGeometry | null>; pan: Array<THREE.BufferGeometry | null>; pool: THREE.BufferGeometry; glow: THREE.BufferGeometry; pour: THREE.BufferGeometry; hollow: THREE.BufferGeometry; weight: Array<THREE.BufferGeometry | null> }
let SHAPES: Shapes | null = null;
function shapes(): Shapes {
  if (SHAPES) return SHAPES; const halo: Array<[THREE.BufferGeometry, number]> = [[ring(0.268, 0.0115, 72, TAU, 8), 0], [ring(0.24, 0.0125, 72, TAU, 8), 2]];
  // 금테의 매듭 여덟: 넷은 뾰족한 장식, 넷은 작은 구슬
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, put = (g: THREE.BufferGeometry) => g.rotateZ(-a), big = i % 2 === 0; halo.push([put(ball(big ? 0.0165 : 0.0125, big ? 0.0165 : 0.0125, 0.013, 10).translate(0, 0.262, 0)), 0]); if (big) { halo.push([put(sweep([[0, 0.268, 0], [0, 0.29, 0], [0, 0.318, 0]], [[0.012, 0.008], [0.0095, 0.006], [0.001, 0.001]], { seg: 5, up: [0, 0, 1] })), 0]); halo.push([put(sweep([[0, 0.256, 0], [0, 0.226, 0], [0, 0.205, 0]], [[0.0085, 0.006], [0.006, 0.005], [0.001, 0.001]], { seg: 4, up: [0, 0, 1] })), 0]); } }
  // 얼굴이 있을 자리: 어둠 속에 푸른 빛이 고인 알. 앞 아래쪽이 가장 밝다
  const hollow = new THREE.SphereGeometry(1, 36, 28), P = hollow.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = Math.hypot(x / 0.62, (y + 0.45) / 0.62), w = z > 0 ? Math.max(0, 1 - d) ** 1.7 : 0, e = z > 0 ? Math.max(0, 1 - d * 0.6) ** 2.2 : 0; C[i * 3] = 0.002 + 0.006 * e + 0.36 * w; C[i * 3 + 1] = 0.004 + 0.04 * e + 0.62 * w; C[i * 3 + 2] = 0.009 + 0.12 * e + 0.8 * w; } hollow.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const beam = beamParts(0.05).map(([q, i]): [THREE.BufferGeometry, number] => [q.scale(BEAM, BEAM, BEAM), i]);
  return (SHAPES = { halo: pack(halo, 3), beam: pack(beam, 3), pan: pack(panParts(HANG, PAN, 8, 0.0098), 3), pool: pool(28), glow: glowGeo(), pour: pourGeo(), hollow, weight: pack([[turn([[0, 0.05], [0.009, 0.047], [0.011, 0.038], [0.006, 0.031], [0.017, 0.026], [0.023, 0.01], [0.026, -0.022], [0.021, -0.028], [0, -0.028]], 16), 0]], 3) });
}

/* ───────────── 따로 움직이는 부품 ───────────── */
/** 한 손이 갈 자리: 가슴뼈에서 잰 자리(x 는 바깥쪽이 +) · 손가락이 향할 곳 · 손바닥이 향할 곳 (둘 다 x 는 바깥쪽이 +) */
interface Palm { p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3 }
/** 천칭이 할 일: 손을 정하고, 저울대의 자리와 접시를 움직인다 */
interface Rig2 { /** 저울대: 위로 · 앞으로 · 크기 · 덧기울기 */ up: number; fwd: number; k: number; tilt: number; /** 접시마다 앞으로 넘기기 0~1 · 쏟아지는 빛 0~1 · 고인 빛의 배율 */ tip: [number, number]; pour: [number, number]; keep: [number, number]; /** 접시에서 접시로 건너가는 빛 구슬 0~1 (0 이면 없음) */ swap: number; /** 고리: 크기 · 밝기 */ halo: number; shine: number; /** 얼굴 빛 */ face: number; /** 손바닥의 빛 [오른손, 왼손] */ palm: [number, number] }
interface Play { hands?: (t: number, R: Palm, L: Palm, heavy: number) => void; rig?: (t: number, o: Rig2, heavy: number) => void; /** 저울추를 튕기는 때 */ flick?: number; /** 귀환: 고리가 머리를 떠난 정도 · 고리의 높이(m) · 빛이 되어 넘어감 */ gate?: (t: number) => number; gateY?: (t: number) => number; /** 천칭이 빛으로 거두어짐 0~1 */ fold?: (t: number) => number }
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { PLAYS.set(a, s); return a; };
/** 최후의 저울을 펼친 뒤 두 손바닥을 맞대는 때 (시전부터 초) */
export const SCALE_HOLD = 4;
const put = (q: Palm, p: P3, f: P3, n: P3, w: number): void => { if (w <= 0) return; q.p.lerp(HV.set(...p), w); q.f.lerp(HV.set(...f), w); q.n.lerp(HV.set(...n), w); };
const HV = new THREE.Vector3();

/** 빛을 머금은 재질: 제 빛깔을 조금 스스로 낸다 (그늘진 쪽이 검게 죽지 않는다) */
const soak = (m: THREE.MeshStandardMaterial, c: number, k: number): void => { m.emissive.set(c); m.emissiveIntensity = k; };
/** 늘 보는 쪽을 향하는 둥근 빛 (그리기 직전에 돌린다) */
function toward(this: THREE.Object3D, _r: unknown, _s: unknown, cam: THREE.Camera): void { const m = this.matrixWorld.elements, c = cam.matrixWorld.elements, k = Math.hypot(m[0], m[1], m[2]); for (let j = 0; j < 12; j += 4) for (let i = 0; i < 3; i++) m[j + i] = c[j + i] * k; }
interface Glaze { uBreak: { value: number }; uGate: { value: number } }
/**
 * 백자 유약: 금줄을 진짜 금빛으로 메우고, 가까이에서는 잔금 한 겹을 더 긋고, 따뜻하고 찬 얼룩을 깐다. hem: 옷자락의 [폭, 길이] (끝단에 금테).
 * uBreak: 금이 벌어진 정도 (쓰러질 때) · uGate: 이 높이(전체 좌표) 위는 빛이 되어 사라진다 (귀환)
 */
function glaze(mat: THREE.Material, u: Glaze, porc: boolean, hem?: P2): void {
  const old = mat.onBeforeCompile, key = mat.customProgramCacheKey, F = (x: number) => x.toFixed(4);
  mat.onBeforeCompile = (s, r) => {
    old.call(mat, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('varying vec3 vBind;', 'varying vec3 vBind; varying float vHigh;').replace('#include <project_vertex>', '#include <project_vertex>\nvHigh=(modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vBind;', 'varying vec3 vBind; varying float vHigh; uniform float uBreak,uGate; float gGold=0.,gLit=0.;')
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.75,1.15,1.7),gLit);\n#include <opaque_fragment>')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(uGate<900.){ float gh=vHigh+(fbm(vBind*vec3(15.,6.,15.))-.5)*1.1; if(gh>uGate) discard; gLit=smoothstep(uGate-1.5,uGate,gh)*.9; }');
    if (!porc) return;
    s.fragmentShader = s.fragmentShader.replace('float cv=veins(', 'cw*=1.+uBreak*3.2; float cv=veins(').replace('vv=(1.-smoothstep(cw*.35-ca,cw+ca,cv))*on;', '/* 금이 화소보다 가늘어지면 끊어 그리지 않고 옅게 편다 */ float aa=fwidth(cv)*1.3; vv=(1.-smoothstep(max(0.,cw-aa*.5),cw+aa,cv))*on*clamp(cw*3.4/aa,0.,1.);')
      .replace('gHgt=hgt*far;', `float wc=vn(vBind*3.4+4.)*.7+vn(vBind*9.+1.)*.3; diffuseColor.rgb*=mix(vec3(1.03,.985,.925),vec3(.9,.965,1.05),smoothstep(.32,.68,wc));
gGold=vv; float nr=1.-smoothstep(.03,.07,fw); if(nr>0.){ float w2=veins(vBind*23.+(fbm(vBind*17.)-.5)*.7); float o2=smoothstep(.5,.62,vn(vBind*5.5+9.)); float a2=fwidth(w2)*1.2; float hair=(1.-smoothstep(.012,.03+a2,w2))*o2*nr*clamp(.05/a2,0.,1.); gGold=max(gGold,hair*.75); }
${hem ? `{ float ex=min(vBind.x,${F(hem[0])}-vBind.x),ey=vBind.y+${F(hem[1])}; float e=min(ex,ey),aw=fwidth(e)+.0008; float g1=1.-smoothstep(.0105-aw,.0105+aw,e); float g2=(1.-smoothstep(.0022,.0022+aw*1.5,abs(e-.03)))*.9; gGold=max(gGold,max(g1,g2)); hgt+=g1*1.5; }` : ''}
gGold*=1.-.85*uBreak; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.38,.08),gGold); diffuseColor.rgb*=1.-uBreak*vv*.93; gHgt=hgt*far;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.72,gGold);');
  };
  mat.customProgramCacheKey = () => `${key.call(mat)}glaze${porc}${hem ? hem.map(F).join() : ''}`;
}

/** 두 팔을 손의 자리에 맞춰 접는다. 어깨·팔꿈치·손목의 비틀림을 처음 자세에서 새로 셈해 늘 같은 자세가 나온다 */
export class Reach {
  private up: THREE.Bone; private lo: THREE.Bone; private ha: THREE.Bone; private cu: THREE.Quaternion; private cl: THREE.Quaternion; private ch: THREE.Quaternion;
  private static S = new THREE.Vector3(); private static E = new THREE.Vector3(); private static W = new THREE.Vector3(); private static D = new THREE.Vector3(); private static H = new THREE.Vector3(); private static X = new THREE.Vector3(); private static Y = new THREE.Vector3(); private static Z = new THREE.Vector3(); private static Zh = new THREE.Vector3(); private static m = new THREE.Matrix4(); private static q = new THREE.Quaternion(); private static p = new THREE.Quaternion(); private static R = new THREE.Quaternion();
  constructor(doll: Doll, fig: Suit['fig'], private s: 1 | -1) {
    const e = s > 0 ? 'l' : 'r', b = (n: string) => doll.bones[fig.id(`${n}_${e}`)], at = (n: string) => fig.at(`${n}_${e}`); this.up = b('upperarm'); this.lo = b('lowerarm'); this.ha = b('hand');
    const off = (a: string, c: string) => { const x = at(c).sub(at(a)).normalize().multiplyScalar(s), z = new THREE.Vector3(0, 0, 1); z.addScaledVector(x, -z.dot(x)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)).invert(), w = new THREE.Quaternion(); fig.world[fig.id(`${a}_${e}`)].decompose(new THREE.Vector3(), w, new THREE.Vector3()); return q.multiply(w); };
    this.cu = off('upperarm', 'lowerarm'); this.cl = off('lowerarm', 'hand'); this.ch = off('hand', 'middle_01');
  }
  /** 전체 좌표에서 [X, Z] 를 축으로 하는 회전을 뼈에 준다 */
  private set(b: THREE.Bone, c: THREE.Quaternion, w: number): void { const { X, Y, Z, m, q, p } = Reach; Y.crossVectors(Z, X); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)).multiply(c); b.parent!.getWorldQuaternion(p).invert(); q.premultiply(p); if (w >= 1) b.quaternion.copy(q); else b.quaternion.slerp(q, w); b.updateMatrixWorld(true); }
  private pole = elbow();
  /** goal: 손목이 갈 자리, f·n: 손가락과 손바닥의 방향 (모두 root 기준) */
  go(root: THREE.Object3D, goal: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, w: number, dt = 1 / 60): void {
    const { S, E, W, D, H, X, Z, Zh, R } = Reach, s = this.s; if (w <= 0.001) { this.pole.on = false; return; } R.copy(root.quaternion); S.setFromMatrixPosition(this.up.matrixWorld); E.setFromMatrixPosition(this.lo.matrixWorld); W.setFromMatrixPosition(this.ha.matrixWorld); const l1 = S.distanceTo(E), l2 = E.distanceTo(W);
    W.copy(goal); root.localToWorld(W); D.subVectors(W, S); const len = D.length(), d = Math.min(len, (l1 + l2) * 0.985), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); D.normalize(); W.copy(S).addScaledVector(D, d);
    H.set(s * 0.62, -1, -0.42).applyQuaternion(R); const wide = H.length(); H.addScaledVector(D, -H.dot(D)); swivel(H, D, this.pole, R, H.length() / wide, dt); E.copy(S).addScaledVector(D, l1 * c).addScaledVector(H, l1 * Math.sqrt(1 - c * c));
    // 손의 축: X 는 손가락(오른손은 반대), Y 는 손등
    Zh.copy(f).normalize(); D.copy(n).addScaledVector(Zh, -n.dot(Zh)).normalize().negate(); Zh.multiplyScalar(s).cross(D).applyQuaternion(R);
    X.subVectors(E, S).normalize(); Z.copy(H).negate(); Z.addScaledVector(X, -Z.dot(X)).normalize(); X.multiplyScalar(s); this.set(this.up, this.cu, w);
    X.subVectors(W, E).normalize(); Z.copy(H).negate(); Z.addScaledVector(X, -Z.dot(X)).normalize().multiplyScalar(0.8); D.copy(Zh).addScaledVector(X, -Zh.dot(X)); Z.add(D).normalize(); X.multiplyScalar(s); this.set(this.lo, this.cl, w);
    X.copy(f).normalize().multiplyScalar(s).applyQuaternion(R); Z.copy(Zh); this.set(this.ha, this.ch, w);
  }
}

/** 옷자락 셋의 크기 (cloth 의 bindPos 와 같은 셈: 폭 = 점 수 × 0.09, 길이 = len) */
function scaleGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const S = shapes(), live: Live = doll.live, root = doll.root, bone = (n: string) => doll.bones[fig.id(n)], u: Glaze = { uBreak: { value: 0 }, uGate: { value: 999 } };
  const mats = [BRIGHT, { ...BRIGHT, color: 0xf6dc9c, rough: 0.22 } as Look, BLUE].map((l) => paint(l, live)); soak(mats[0], 0xd58a28, 0.34); soak(mats[1], 0xd79a45, 0.3); /* 고리와 저울은 문을 지나도 남는다 */ for (const m of mats) glaze(m, { uBreak: u.uBreak, uGate: { value: 999 } }, false);
  const dress = (to: THREE.Object3D, l: Array<THREE.BufferGeometry | null>) => l.forEach((g, i) => { if (!g) return; const o = new THREE.Mesh(g, mats[i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); });
  const glow = (c: number) => new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), light = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; to.add(o); return o; };
  const bodyM = doll.mesh.material as THREE.MeshStandardMaterial[]; for (const m of bodyM) { const c = m.color.getHex(), p = c === PORC.color; glaze(m, u, p); if (p) { soak(m, 0xc8bba6, 0.12); (m as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.07; } else if (c === GOLD.color || c === BEATEN.color) soak(m, 0xb87a2a, 0.12); }
  const robes = (root.parent?.children ?? []).filter((o) => o !== root && !!(o as THREE.Mesh).geometry?.attributes.bindPos) as THREE.Mesh[]; for (const r of robes) { const b = r.geometry.attributes.bindPos; let x = 0, y = 0; for (let i = 0; i < b.count; i++) { x = Math.max(x, b.getX(i)); y = Math.min(y, b.getY(i)); } glaze(r.material as THREE.Material, u, true, [x, -y]); soak(r.material as THREE.MeshStandardMaterial, 0xc8bba6, 0.13); (r.material as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.12; }

  // 얼굴의 빛과 고리: 머리뼈에 단다
  const hb = bone('Head'), seat = new THREE.Group(); seat.matrixAutoUpdate = false; seat.matrix.copy(fig.inv[fig.id('Head')]).multiply(new THREE.Matrix4().makeTranslation(fig.at('Head'))).multiply(new THREE.Matrix4().makeScale(HEAD_K, HEAD_K, HEAD_K)); hb.add(seat);
  const faceM = new THREE.MeshBasicMaterial({ vertexColors: true }), hollow = new THREE.Mesh(S.hollow, faceM); hollow.position.set(0, 0.066, 0.004); hollow.scale.set(0.108, 0.165, 0.096); hollow.frustumCulled = false; seat.add(hollow);
  const mistM = glow(0x6fb8ff), mist = light(S.glow, mistM, seat); mist.position.set(0, 0.0, 0.118); mist.scale.set(0.1, 0.125, 1);
  const halo = new THREE.Group(), H0 = new THREE.Vector3(0, 0.125, -0.19); dress(halo, S.halo); seat.add(halo); const auraM = glow(0x3f8cff), aura = light(S.glow, auraM, halo); aura.scale.setScalar(0.46); aura.position.z = -0.01;
  // 천칭
  const rack = new THREE.Group(); dress(rack, S.beam); root.add(rack);
  const pans = ([1, -1] as const).map((s, i) => { const o = new THREE.Group(), dish = new THREE.Group(), pm = new THREE.MeshBasicMaterial({ color: 0xffffff }), gm = glow(i ? 0xff9d2e : 0x2f86ff), rm = glow(i ? 0xffa838 : 0x4a9bff), fill = new THREE.Mesh(S.pool, pm); dress(dish, S.pan); fill.position.y = -HANG - PAN * 0.24; fill.frustumCulled = false; dish.add(fill); const g = light(S.glow, gm, dish), ray = light(S.pour, rm, o); g.position.y = -HANG + PAN * 0.2; g.onBeforeRender = toward; o.position.set(s * BEAM, 0, 0); o.add(dish); rack.add(o); return { s, o, dish, fill, g, ray, pm, gm, rm, x: 0, z: 0, vx: 0, vz: 0, lv: 0, tip: 0, was: new THREE.Vector3(), vel: new THREE.Vector3(), hue: new THREE.Color(i ? 0xffa02c : 0x3f96ff), y: 0 }; });
  const orbs = [0x3f92ff, 0xffa030].map((c) => { const m = glow(c), o = light(S.glow, m, root); o.onBeforeRender = toward; return { o, m }; });
  const palms = [0xbfe0ff, 0xbfe0ff].map((c) => { const m = glow(c), o = light(S.glow, m, root); return { o, m, a: 0 }; });
  const shot = new THREE.Group(); dress(shot, S.weight); shot.visible = false; root.add(shot);
  const arms = [new Reach(doll, fig, -1), new Reach(doll, fig, 1)], pose = (): Palm => ({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0, 1, 0) }), want = [pose(), pose()], now = [pose(), pose()];
  bodyM[0]?.addEventListener('dispose', () => { for (const m of [...mats, faceM, mistM, auraM, ...pans.flatMap((p) => [p.pm, p.gm, p.rm]), ...orbs.map((o) => o.m), ...palms.map((o) => o.m)]) m.dispose(); });

  const V = () => new THREE.Vector3(), ch = bone('spine_03'), chest = V(), rk = V(), wasW = V(), nowW = V(), vel = V(), t1 = V(), t2 = V(), t3 = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Zp = new THREE.Vector3(0, 0, 1), up0 = fig.at('Head').y - fig.at('spine_03').y;
  const o: Rig2 = { up: 0, fwd: 0, k: 1, tilt: 0, tip: [0, 0], pour: [0, 0], keep: [1, 1], swap: 0, halo: 1, shine: 1, face: 1, palm: [0, 0] };
  let T = 0, first = true, tilt = 0, tv = 0, k = 1, still = 1, wasAct: Act | null = null, wasAt = 0, heavy = 0, held = [0, 0], big = 99, hs = 1, shine = 1, face = 1, gone = 0, rv = 0, floor = false;
  return (act, at, dead, dt) => {
    T += dt; root.updateMatrixWorld(true); root.worldToLocal(chest.setFromMatrixPosition(ch.matrixWorld)); const F = act && dead < 0 ? PLAYS.get(act) : undefined, mood = doll.mood, h = dt > 0 ? dt : 0;
    if (act !== wasAct || at < wasAt) { if (act && dead < 0) { held = [pans[0].lv, pans[1].lv]; heavy = pans[1].lv > pans[0].lv ? 1 : 0; if (act === aureaMoves.casts.ult) big = 0; } } wasAct = act; wasAt = at; if (F && act === aureaMoves.casts.ult) big = at; else big += h; if (dead >= 0 || F?.gate) big = 99;
    // 몸의 빠르기 (몸 기준, 키 1.83 의 m/s): 천칭과 손이 한 박자 늦게 따라온다
    nowW.setFromMatrixPosition(root.matrixWorld); if (h > 0 && !first) { t1.copy(nowW).sub(wasW).multiplyScalar(1 / (h * (root.scale.x || 1))).applyQuaternion(Q.copy(root.quaternion).invert()); if (t1.lengthSq() > 144) t1.set(0, 0, 0); vel.lerp(t1, 1 - Math.exp(-h * 6)); } wasW.copy(nowW);
    if (h > 0) still += ((dead >= 0 ? 0 : 1 - ramp(0.15, 1.1, vel.length())) - still) * (first ? 1 : 1 - Math.exp(-h * 6)); mood.post = still * Math.exp(h * 7); // 선 자세의 발을 모으는 세기 (aureaMoves.post)

    /* 할 일을 모은다 */
    o.up = 0.018 * Math.sin(T * 1.25); o.fwd = 0; o.k = 1; o.tilt = 0.028 * Math.sin(T * 0.8); o.tip[0] = o.tip[1] = o.pour[0] = o.pour[1] = 0; o.keep[0] = o.keep[1] = 1; o.swap = 0; o.halo = 1; o.shine = 1; o.face = 1 + 0.07 * Math.sin(T * 1.7); o.palm[0] = o.palm[1] = 0;
    // 쉬는 손: 두 손바닥을 허리 앞에 펴 들고, 저울질하듯 서로 엇갈려 오르내린다
    const br = Math.sin(T * 0.8), run = 1 - still; want[0].p.set(0.2 + 0.02 * run, -0.2 + 0.02 * br, 0.24 - 0.05 * run); want[1].p.set(0.21 + 0.02 * run, -0.17 - 0.02 * br, 0.23 - 0.05 * run); for (const q of want) { q.f.set(0.3 + 0.12 * run, 0.06, 1); q.n.set(-0.12, 1, 0.05); }
    const hold = big < SCALE_HOLD + 0.9 && !F ? 1 : 0;
    if (hold) { // 하늘 천칭을 받치고 걷다가, 4초에 두 손바닥을 맞댄다
      const w = ramp(SCALE_HOLD + 0.8, SCALE_HOLD + 0.4, big), op = ramp(SCALE_HOLD - 0.42, SCALE_HOLD - 0.18, big) * ramp(SCALE_HOLD - 0.02, SCALE_HOLD - 0.16, big), cl = ramp(SCALE_HOLD - 0.2, SCALE_HOLD, big);
      for (const q of want) { put(q, [0.4, 0.0 + 0.012 * br, 0.2], [0.75, 0.15, 0.7], [-0.1, 1, 0.1], w); put(q, [0.46, 0.14, 0.24], [0.45, 0.6, 0.7], [-1, 0.2, 0.2], op); put(q, [0.026, -0.02, 0.27], [0.0, 0.94, 0.42], [-1, 0, 0], cl * w); }
      o.up += 0.1 * w; o.k = 1 + 0.12 * w - 0.05 * cl * w; o.shine = 1 + 0.5 * w + 1.2 * bell(SCALE_HOLD + 0.03, 0.13, big); o.halo = 1 + 0.1 * w + 0.1 * bell(SCALE_HOLD + 0.06, 0.14, big); o.face = 1 + 0.35 * w + 0.6 * bell(SCALE_HOLD + 0.03, 0.15, big); o.tilt *= 1 - w; o.palm[0] = o.palm[1] = 0.35 * w * (1 - cl) + 1.1 * bell(SCALE_HOLD + 0.02, 0.1, big);
    }
    F?.hands?.(at, want[0], want[1], heavy); F?.rig?.(at, o, heavy);
    if (dead >= 0) { // 두 손이 가슴께로 떠올랐다가 무릎 위로 힘없이 내려앉는다
      const a = hump(0, 0.3, 0.45, 1.1, dead), b = ramp(0.45, 1.5, dead); for (const q of want) { put(q, [0.12, -0.06, 0.24], [-0.2, 0.7, 0.6], [-0.5, 0.2, -0.8], a); put(q, [0.17, -0.31, 0.24], [-0.1, -0.35, 1], [-0.2, 1, 0.1], b); } o.shine = 0; o.halo = 1; o.face = 0; }

    /* 두 손 */
    const eh = first ? 1 : 1 - Math.exp(-h * (F?.hands ? 30 : dead >= 0 ? 12 : 11)); for (let i = 0; i < 2; i++) { const N = now[i], w = want[i], s = i ? 1 : -1; N.p.lerp(w.p, eh); N.f.lerp(w.f, eh); N.n.lerp(w.n, eh); if (N.f.lengthSq() < 1e-4) N.f.set(0, 0, 1); t1.set(chest.x + s * N.p.x, chest.y + N.p.y, chest.z + N.p.z).addScaledVector(vel, -0.012); t2.copy(N.f); t2.x *= s; t3.copy(N.n); t3.x *= s; if (h > 0 || first) arms[i].go(root, t1, t2, t3, 1, h);
      const P = palms[i]; P.a += (o.palm[i] - P.a) * (first ? 1 : 1 - Math.exp(-h * 18)); P.o.visible = P.a > 0.01; if (P.o.visible) { t3.normalize(); t2.normalize(); P.o.position.copy(t1).addScaledVector(t2, 0.085).addScaledVector(t3, 0.035); P.o.quaternion.setFromUnitVectors(Zp, t3); P.o.scale.setScalar(0.1 + 0.06 * P.a); P.m.opacity = Math.min(0.95, P.a); } }

    /* 고리와 얼굴: 부드럽게 따라가는 값 */
    const e = first ? 1 : 1 - Math.exp(-h * 10); hs += (o.halo - hs) * e; shine += (o.shine - shine) * (dead >= 0 ? 1 - Math.exp(-h * 2.6) : e); face += (o.face - face) * (dead >= 0 ? 1 - Math.exp(-h * 2.4) : e);
    const flick = dead >= 0 ? 0.7 + 0.3 * Math.sin(T * 37) : 1; faceM.color.setScalar(Math.max(0, face * flick)); mistM.opacity = 0.13 * Math.max(0, face * flick); mats[2].emissiveIntensity = 1.6 * Math.max(0.02, shine) * flick; mats[0].emissiveIntensity = 0.34 * (0.35 + 0.65 * Math.min(1.7, shine)); auraM.opacity = Math.min(0.5, 0.11 * shine * flick + 0.22 * Math.max(0, shine - 1));
    const gate = F?.gate?.(at) ?? 0; if (gate > 0) { // 고리가 머리를 떠나 누우며 커진다
      seat.updateWorldMatrix(true, false); t1.setFromMatrixPosition(root.matrixWorld); t1.y += (F!.gateY!(at) - RISE(at) - 0.075) * root.scale.x; const gy = t1.y, hy = hb.matrixWorld.elements[13]; seat.worldToLocal(t1); const in_ = ramp(gy + 0.04 * root.scale.x, gy - 0.3 * root.scale.x, hy); hollow.scale.set(0.108, 0.165, 0.096).multiplyScalar(Math.max(0.001, in_)); mistM.opacity *= in_; halo.position.lerpVectors(H0, t1, gate); Q.setFromRotationMatrix(seat.matrixWorld).invert().multiply(Q2.copy(root.quaternion)); Q2.setFromAxisAngle(t2.set(1, 0, 0), -PI / 2); Q.multiply(Q2); Q2.setFromAxisAngle(t2.set(1, 0, 0), -0.3); halo.quaternion.copy(Q2.slerp(Q, gate)); halo.scale.setScalar(hs * (1 + 0.95 * gate)); u.uGate.value = at > 1.6 ? gy : 999;
    } else { hollow.scale.set(0.108, 0.165, 0.096); halo.position.copy(H0); halo.rotation.set(-0.3 - (dead >= 0 ? 0.35 * ramp(0.4, 1.5, dead) : 0), 0, 0); halo.scale.setScalar(hs); if (dead >= 0) halo.position.y -= 0.06 * ramp(0.4, 1.5, dead); u.uGate.value = 999; }
    halo.visible = hs > 0.02;

    /* 천칭: 저울대가 어깨 뒤에 떠 용수철처럼 따라온다 */
    gone = F?.fold?.(at) ?? 0; t1.set(chest.x * 0.5, chest.y + up0 + 0.115 + o.up, chest.z - 0.3 + o.fwd).addScaledVector(vel, -0.045); k += (o.k - k) * e;
    if (dead >= 0) { // 빛이 꺼지고 천천히 기울며 떨어진다. 접시가 땅에 닿으면 대가 비스듬히 눕는다
      const go = ramp(0.25, 0.9, dead); if (!floor) { rv += 5.2 * go * h; rk.y -= rv * h; } const low = 0.3; if (rk.y < low) { rk.y = low; if (rv > 0.5) rv *= -0.22; else { rv = 0; floor = true; } } rk.z += (chest.z - 0.4 - rk.z) * (1 - Math.exp(-h * 2)); } else { floor = false; rv = 0; if (first) rk.copy(t1); else rk.lerp(t1, 1 - Math.exp(-h * 9)); }
    const L = pans[0], R = pans[1], goal = dead >= 0 ? 0.3 * ramp(0.2, 1.1, dead) : 0.34 * (R.lv - L.lv) + o.tilt; for (let n = Math.max(1, Math.ceil(h / 0.017)), i = 0; i < n; i++) { const d = h / n; tv += ((goal - tilt) * 70 - tv * 8.5) * d; tilt += tv * d; } if (first) tilt = goal;
    rack.position.copy(rk); rack.rotation.set(dead >= 0 ? -0.5 * ramp(0.5, 1.4, dead) : clamp(-0.05 * vel.z, -0.15, 0.15), 0, tilt); rack.scale.setScalar(Math.max(0.001, k * (1 - gone))); rack.visible = gone < 0.98;
    for (let i = 0; i < 2; i++) { const p = pans[i];
      // 접시는 제 고리가 움직인 만큼 뒤처져 흔들린다
      t1.set(p.s * BEAM * k, 0, 0).applyQuaternion(Q.setFromEuler(rack.rotation)).add(rk); if (h > 0) { t2.copy(t1).sub(p.was).multiplyScalar(1 / h).addScaledVector(vel, 1); if (first || t2.lengthSq() > 100) t2.copy(vel); t3.copy(t2).sub(p.vel).multiplyScalar(1 / h).clampLength(0, 26); p.vel.lerp(t2, 1 - Math.exp(-h * 14)); if (first) t3.set(0, 0, 0);
        for (let n = Math.ceil(h / 0.017), j = 0; j < n; j++) { const d = h / n; p.vx += (-(p.x) * 26 - p.vx * 2.6 + t3.z * 0.55 - vel.z * 1.6) * d; p.vz += (-(p.z) * 26 - p.vz * 2.6 - t3.x * 0.55 + vel.x * 1.6) * d; p.x = clamp(p.x + p.vx * d, -0.7, 0.7); p.z = clamp(p.z + p.vz * d, -0.7, 0.7); } } p.was.copy(t1);
      const lay = dead >= 0 ? ramp(0.35, 1.3, dead) : 0; p.o.rotation.set(-rack.rotation.x + p.x, 0, -tilt + p.z); p.o.position.x = p.s * BEAM; p.tip += (o.tip[i] - p.tip) * (first ? 1 : 1 - Math.exp(-h * 14)); p.dish.position.set(0, -HANG * 0.92 * p.tip * (1 - Math.cos(1.0 * p.tip)) + HANG * 0.42 * lay, 0.12 * p.tip); p.dish.rotation.set(0.95 * p.tip, 0, 0);
      // 고인 빛
      const m = clamp(i ? mood.panR ?? 0 : mood.panL ?? 0, 0, 1), goal2 = dead >= 0 ? 0 : F?.rig ? (o.keep[i] < 1 || o.keep[i] > 1 ? Math.min(1, Math.max(held[i], o.keep[i] > 1 ? o.keep[i] - 1 : 0) * Math.min(1, o.keep[i])) : m) : m; p.lv += (goal2 - p.lv) * (first ? 1 : 1 - Math.exp(-h * (dead >= 0 ? 3 : 12))); const q = p.lv, puls = 1 + 0.05 * Math.sin(T * 3.1 + i * 2);
      p.fill.visible = q > 0.015; const rr = PAN * (0.42 + 0.53 * Math.sqrt(q)); p.fill.scale.set(rr, PAN * (0.18 + 1.75 * q) * puls, rr); p.pm.color.copy(p.hue).multiplyScalar(0.8 + 0.4 * q); p.gm.opacity = Math.min(0.6, q * 0.6) * puls; p.g.visible = q > 0.015; p.g.scale.setScalar(PAN * (1.3 + 1.7 * q));
      p.ray.visible = o.pour[i] > 0.01; if (p.ray.visible) { p.rm.opacity = o.pour[i]; p.ray.position.set(0, -HANG * 0.98, 0.12 + 0.09); p.ray.scale.set(1 + 0.08 * Math.sin(T * 41), 0.62 + 0.38 * o.pour[i], 1); p.ray.rotation.set(-p.x, 0, -p.z); }
      // 접시에서 접시로 건너가는 빛: 저울대 위로 넘어간다
      const O = orbs[i]; O.o.visible = o.swap > 0 && o.swap < 1; if (O.o.visible) { const v = o.swap, x = Math.cos(v * PI) * p.s * BEAM, y = Math.sin(v * PI); O.o.position.set(rk.x + x, rk.y - HANG * 0.85 + (HANG * 0.85 + 0.26 + 0.1 * i) * y ** 0.7, rk.z + (i ? -0.06 : 0.08) * y); O.o.scale.setScalar(0.13 + 0.07 * y); O.m.opacity = 0.95 * hump(0, 0.12, 0.88, 1, v); }
    }
    // 튕겨 날아가는 저울추
    const fl = F?.flick; shot.visible = fl !== undefined && at > 0.05 && at < fl + 0.2; if (shot.visible) { const N = now[1], gof = clamp((at - fl! + 0.03) / 0.2, 0, 1); if (gof <= 0) { t1.set(chest.x + N.p.x, chest.y + N.p.y, chest.z + N.p.z); t2.copy(N.f).normalize(); t3.copy(N.n).normalize(); shot.position.copy(t1).addScaledVector(t2, 0.12).addScaledVector(t3, 0.05); wasS.copy(shot.position); } else shot.position.set(wasS.x * (1 - gof), wasS.y + 0.05 * Math.sin(gof * PI) - 0.1 * gof, wasS.z + 1.05 * gof); shot.rotation.set(gof * 9, T * 3, 0.3); shot.scale.setScalar(1.25 * ramp(0.05, 0.14, at) * (1 - ramp(0.75, 1, gof))); }

    // 쓰러질 때: 금줄이 벌어진다
    u.uBreak.value = dead >= 0 ? ramp(0.05, 1.1, dead) : 0; const shade = gate < 0.5; if (doll.mesh.castShadow !== shade) { doll.mesh.castShadow = shade; for (const r of robes) r.castShadow = shade; } first = false;
  };
}
const wasS = new THREE.Vector3();

/* ───────────── 동작 ───────────── */
type Bend = Record<string, P3>;
const HIT = 0.28;
/** 최후의 저울 */
const LAST: Play = {
  hands: (t, R, L) => { const g = hump(0, 0.28, 0.34, 0.75, t), w = ramp(0.28, 0.85, t) * ramp(1.95, 1.6, t); for (const q of [R, L]) { put(q, [0.07, 0.02, 0.3], [0.05, 0.85, 0.5], [-0.8, 0.1, -0.55], g); put(q, [0.56, 0.2 + 0.02 * Math.sin(t * 5), 0.1], [1, 0.42, 0.14], [0.05, 0.72, 0.7], w); put(q, [0.4, 0.0, 0.2], [0.75, 0.15, 0.7], [-0.1, 1, 0.1], ramp(1.45, 1.85, t)); } },
  rig: (t, o) => { const w = ramp(0.3, 0.95, t); o.up += 0.1 * w; o.k = 1 - 0.12 * hump(0, 0.26, 0.32, 0.6, t) + 0.12 * w + 0.14 * hump(0.35, 0.85, 1.2, 1.8, t); o.tilt *= 1 - w; o.halo = 1 + 0.1 * w + 0.28 * hump(0.3, 0.9, 1.3, 1.8, t); o.shine = 1 + 0.5 * w + 0.8 * hump(0.3, 0.85, 1.2, 1.8, t); o.face = 1 + 0.35 * w + 0.4 * hump(0.3, 0.85, 1.2, 1.7, t); o.palm[0] = o.palm[1] = 0.35 * w + 0.6 * hump(0.35, 0.8, 1.2, 1.7, t); },
};
/** 귀환 자세 (home.ts): 가슴 앞에 두 손을 모으면 고리가 머리 위로 떠올라 크게 눕고, 몸이 그 고리를 지나 오르며 지나간 만큼 빛이 된다 */
const RISE = (t: number): number => 0.03 * ramp(0.4, 1.4, t) + 0.92 * ramp(1.9, 4.75, t);
export const aureaHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 0.6 * ramp(0.8, 3, t), sway: (t) => ({ up: RISE(t) }),
  bend: (t) => { const c = hump(0.05, 0.7, 1.2, 2, t), u = ramp(1.3, 2.4, t); return { spine_03: [0.06 * c - 0.08 * u, 0, 0], neck_01: [0.05 * c - 0.04 * u, 0, 0], Head: [0.16 * c - 0.2 * u, 0, 0], foot_l: [0.35 * u, 0, 0], foot_r: [0.45 * u, 0, 0], calf_r: [0.16 * u, 0, 0], thigh_r: [-0.06 * u, 0, 0] } as Bend; } },
{
  hands: (t, R, L) => { const c = ramp(0.1, 0.8, t), u = ramp(1.5, 2.7, t); for (const q of [R, L]) { put(q, [0.045, -0.04, 0.27], [-0.06, 0.92, 0.42], [-0.9, 0.05, -0.2], c); put(q, [0.3, 0.12, 0.2], [0.35, 0.8, 0.4], [-0.35, 0.35, 0.8], u); } },
  rig: (t, o) => { o.shine = 1 + 0.9 * ramp(0.5, 1.6, t); o.face = 1 + 0.6 * ramp(0.6, 2, t); o.up += 0.12 * ramp(0.8, 1.8, t); o.halo = 1 - ramp(4.72, 4.98, t); o.palm[0] = o.palm[1] = 0.4 * hump(0.5, 1, 1.4, 2, t); },
  gate: (t) => ramp(0.45, 1.5, t), gateY: (t) => 2.26 - 1.38 * ramp(1.9, 4.75, t), fold: (t) => ramp(0.9, 1.9, t),
});

/** 허리띠 아래 둘레의 자리 (각도: 앞이 0, 왼쪽이 +) */
const hip = (a: number, y = 1.034): P3 => { const c = Math.cos(a), s = Math.sin(a), r = (c > 0 ? 0.1 + 0.037 * s * s : 0.108 + 0.029 * s * s) + 0.02; return [s * r, y, c * r]; };
const strip = (a: number, b: number, n: number, y?: number): P3[] => Array.from({ length: n }, (_, i) => hip(a + (b - a) * i / (n - 1), y)).sort((p, q) => (Math.abs(a + b) > 5 ? 0 : p[0] - q[0]));

export const aureaMoves: Moves = {
  // 땅에서 한 뼘 떠서 미끄러진다. 뒤로 흘린 발끝이 땅에 묻히지 않을 만큼 뜬다. 두 다리는 모아 뒤로 흘리고, 걷는 시늉만 엇갈려 남긴다
  idle: 'idle', calm: 'idle', run: 'idle', stride: 3.4, lean: 0.085, poise: 0.92, hover: 0.14, gear: scaleGear,
  gait: (ph) => { const w = Math.sin(ph * TAU), a = 0.5 + 0.5 * w, b = 0.5 - 0.5 * w; return { up: 0.01 * Math.cos(ph * PI * 4), bend: { thigh_l: [0.42 - 0.24 * a, 0, -0.07], calf_l: [-0.28 + 0.2 * a, 0, 0], foot_l: [0.34, 0, 0.05], thigh_r: [-0.28 - 0.24 * b, 0, 0.07], calf_r: [-0.32 + 0.2 * b, 0, 0], foot_r: [0.36, 0, -0.05], spine_01: [0.02, 0.03 * w, 0], spine_02: [0, -0.03 * w, 0], Head: [-0.04, 0, 0] } }; },
  post: { up: 0, bend: { thigh_l: [0.12, 0, -0.075], foot_l: [0.16, 0, 0.07], thigh_r: [-0.12, 0, 0.06], calf_r: [0.1, 0, 0], foot_r: [0.3, 0, -0.05] } },
  attacks: [
    // 오른 손바닥을 가슴께로 거두었다 곧게 밀어 가는 빛살을 보낸다
    play({ keys: [[0, 'idle', 0.2], [0.95, 'idle', 1.1]], hit: HIT, heat: (t) => 1 + 0.6 * hump(0.1, HIT, 0.36, 0.7, t), sway: (t) => { const a = hump(0, 0.15, 0.18, 0.3, t), b = hump(0.18, 0.31, 0.44, 0.9, t); return { fwd: -0.03 * a + 0.05 * b, pitch: -0.03 * a + 0.03 * b }; },
      bend: (t) => { const a = hump(0, 0.15, 0.18, 0.3, t), b = hump(0.18, 0.3, 0.46, 0.92, t); return { spine_02: [0, -0.1 * a + 0.09 * b, 0], spine_03: [0.02 * b, -0.18 * a + 0.2 * b, 0], Head: [0, 0.2 * a - 0.18 * b, 0] } as Bend; } },
    { hands: (t, R, L) => { const a = hump(0, 0.14, 0.17, 0.3, t), b = hump(0.16, 0.27, 0.48, 0.92, t); put(R, [0.15, 0.03, 0.16], [0.1, 0.9, 0.35], [0, 0.1, 1], a); put(R, [0.06, 0.12, 0.56], [0.05, 0.96, 0.2], [0, -0.06, 1], b); put(L, [0.2, -0.24, 0.16], [0.2, 0, 1], [-0.1, 1, 0], b * 0.8); }, rig: (t, o) => { o.palm[0] = 0.5 * hump(0.02, 0.16, 0.2, 0.3, t) + bell(HIT + 0.01, 0.06, t); o.shine = 1 + 0.5 * bell(HIT, 0.1, t); o.tilt += 0.1 * bell(0.3, 0.12, t); } }),
    // 왼손을 오른 어깨 쪽으로 감았다가 바깥으로 펴며 작은 저울추를 튕긴다
    play({ keys: [[0, 'idle', 1.2], [0.95, 'idle', 2.1]], hit: HIT, heat: (t) => 1 + 0.4 * hump(0.1, HIT, 0.36, 0.7, t), sway: (t) => { const a = hump(0, 0.17, 0.2, 0.31, t), b = hump(0.2, 0.32, 0.44, 0.9, t); return { fwd: -0.015 * a + 0.03 * b, up: 0.015 * a - 0.01 * b }; },
      bend: (t) => { const a = hump(0, 0.17, 0.2, 0.31, t), b = hump(0.2, 0.31, 0.46, 0.92, t); return { spine_02: [0, -0.12 * a + 0.12 * b, 0], spine_03: [0, -0.24 * a + 0.22 * b, 0.05 * a], Head: [0.03 * a, 0.22 * a - 0.2 * b, 0] } as Bend; } },
    { hands: (t, R, L) => { const a = hump(0, 0.16, 0.19, 0.3, t), b = hump(0.18, 0.28, 0.48, 0.92, t); put(L, [-0.02, 0.1, 0.26], [-0.72, 0.55, 0.3], [0.1, 0.5, -0.85], a); put(L, [0.27, 0.13, 0.47], [0.28, 0.2, 1], [0.35, 0.85, 0.2], b); put(R, [0.17, -0.26, 0.18], [0.1, 0, 1], [0, 1, 0], b * 0.8); }, rig: (t, o) => { o.tilt -= 0.14 * bell(0.32, 0.12, t); }, flick: HIT }),
  ].map((a, i) => press(a, 0.5, a.hit, i ? -1 : 1)),
  casts: {
    // 공평한 판: 오른 손바닥을 머리 위로 들어 올렸다가 누르듯 곧게 내린다. 빛의 판은 0.45초에 떨어진다
    au_level: play({ keys: [[0, 'idle', 0.2], [1.2, 'idle', 1.4]], heat: (t) => 1 + 0.9 * hump(0.1, 0.4, 0.6, 1.1, t),
      sway: (t) => { const u = hump(0, 0.24, 0.3, 0.46, t), d = hump(0.3, 0.46, 0.72, 1.15, t); return { up: 0.05 * u - 0.05 * d, pitch: -0.04 * u + 0.05 * d, fwd: 0.03 * d }; },
      bend: (t) => { const u = hump(0, 0.24, 0.3, 0.45, t), d = hump(0.3, 0.46, 0.74, 1.16, t); return { spine_02: [-0.05 * u + 0.05 * d, 0.05 * u, 0], spine_03: [-0.08 * u + 0.07 * d, 0.12 * u - 0.08 * d, 0.05 * u], Head: [-0.12 * u + 0.16 * d, -0.06 * u + 0.04 * d, 0], clavicle_r: [0, 0, -0.2 * u] } as Bend; } },
    { hands: (t, R, L) => { const u = hump(0, 0.22, 0.29, 0.44, t), d = ramp(0.28, 0.45, t) * ramp(1.18, 0.8, t); put(R, [0.37, 0.43, 0.32], [0, 0.35, 1], [0, -1, 0.35], u); put(R, [0.08, -0.16, 0.4], [-0.15, 0.12, 1], [0, -1, 0.05], d); put(L, [0.24, -0.2, 0.18], [0.35, 0.1, 1], [-0.05, -1, 0], u * 0.7); put(L, [0.2, -0.24, 0.28], [0.15, 0.1, 1], [0, -1, 0], d); }, rig: (t, o) => { const u = hump(0, 0.24, 0.3, 0.44, t); o.up += 0.07 * u - 0.09 * hump(0.32, 0.45, 0.5, 0.9, t); o.tilt *= 1 - hump(0, 0.2, 0.9, 1.15, t); o.palm[0] = 0.7 * u + 1.1 * bell(0.45, 0.07, t) + 0.3 * hump(0.4, 0.5, 0.7, 1, t); o.palm[1] = 0.4 * bell(0.45, 0.09, t); o.shine = 1 + 0.8 * bell(0.44, 0.13, t); } }),
    // 무게 옮기기: 한 손은 높이, 한 손은 낮게 벌렸다가 자리를 맞바꾸고 수평으로 가라앉힌다. 접시의 빛이 저울대 위로 엇갈려 건너간다
    au_shift: play({ keys: [[0, 'idle', 0.2], [1.35, 'idle', 1.55]], heat: (t) => 1 + 0.8 * hump(0.1, 0.45, 0.8, 1.25, t), sway: (t) => ({ up: 0.045 * hump(0.05, 0.4, 0.75, 1.25, t) }),
      bend: (t) => { const a = hump(0, 0.22, 0.3, 0.56, t), b = hump(0.3, 0.6, 0.66, 0.95, t); return { spine_02: [-0.03 * (a + b), 0, 0.07 * a - 0.07 * b], spine_03: [-0.04 * (a + b), 0.08 * a - 0.08 * b, 0.09 * a - 0.09 * b], Head: [0, 0, -0.1 * a + 0.1 * b] } as Bend; } },
    { hands: (t, R, L) => { const a = hump(0, 0.22, 0.28, 0.56, t), b = hump(0.28, 0.58, 0.66, 0.96, t), e = ramp(0.66, 0.92, t) * ramp(1.33, 1.08, t), hi: P3 = [0.34, 0.24, 0.26], lo: P3 = [0.32, -0.27, 0.28]; put(L, hi, [0.45, 0.15, 0.9], [-0.1, 1, 0.1], a); put(R, lo, [0.4, 0, 0.9], [-0.1, 1, 0.1], a); put(L, lo, [0.4, 0, 0.9], [-0.1, 1, 0.1], b); put(R, hi, [0.45, 0.15, 0.9], [-0.1, 1, 0.1], b); for (const q of [R, L]) put(q, [0.36, -0.03, 0.3], [0.4, 0.05, 1], [0, 1, 0.05], e); },
      rig: (t, o) => { const a = hump(0, 0.22, 0.28, 0.56, t), b = hump(0.28, 0.58, 0.66, 0.96, t); o.tilt = o.tilt * 0.3 + 0.36 * a - 0.36 * b; o.swap = clamp((t - 0.2) / 0.55, 0, 1); o.up += 0.05 * hump(0.1, 0.4, 0.8, 1.2, t); o.palm[0] = o.palm[1] = 0.45 * (a + b) + 0.9 * bell(0.92, 0.09, t); o.shine = 1 + 0.6 * hump(0.2, 0.5, 0.95, 1.3, t); } }),
    // 정산: 무거운 접시 쪽 손을 높이 들며 손바닥을 뒤집으면, 그 접시가 앞으로 기울어 고인 빛을 쏟는다 (0.4초)
    au_settle: play({ keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.5]], heat: (t) => 1 + 0.9 * hump(0.15, 0.42, 0.7, 1.2, t), sway: (t) => ({ up: 0.03 * hump(0, 0.3, 0.7, 1.2, t), fwd: 0.02 * hump(0.25, 0.42, 0.7, 1.2, t) }),
      bend: (t) => { const w = hump(0, 0.3, 0.75, 1.24, t); return { spine_02: [-0.05 * w, 0, 0], spine_03: [-0.05 * w, 0, 0], Head: [-0.1 * hump(0, 0.24, 0.34, 0.5, t) + 0.1 * hump(0.34, 0.5, 0.75, 1.2, t), 0, 0] } as Bend; } },
    { hands: (t, R, L, h) => { const A = h ? R : L, B = h ? L : R, u = hump(0, 0.27, 0.36, 0.52, t), v = hump(0.32, 0.45, 0.8, 1.27, t); put(A, [0.38, 0.41, 0.27], [0.25, 0.55, 0.8], [-0.15, 0.85, -0.3], u); put(A, [0.38, 0.33, 0.36], [0.2, 0.05, 1], [-0.15, -1, 0.15], v); put(B, [0.13, -0.1, 0.24], [-0.6, 0.45, 0.6], [-0.4, 0.3, -0.85], Math.max(u, v)); },
      rig: (t, o, h) => { const l = 1 - h, tip = hump(0.28, 0.42, 0.78, 1.15, t); o.up += 0.1 * hump(0, 0.28, 0.75, 1.2, t); o.tilt = 0.2 * (h ? -1 : 1) * hump(0.05, 0.36, 0.75, 1.2, t); o.tip[h ? 1 : 0] = tip; o.pour[h ? 1 : 0] = hump(0.36, 0.44, 0.7, 0.95, t); o.keep[h ? 1 : 0] = t < 0.02 ? 1 : t < 0.38 ? 1.45 : 0.999 * ramp(0.86, 0.4, t); void l; o.palm[h ? 0 : 1] = 0.5 * hump(0.05, 0.28, 0.4, 0.7, t) + 0.8 * bell(0.42, 0.07, t); o.shine = 1 + 0.7 * bell(0.44, 0.16, t); } }),
    // 최후의 저울: 손을 가슴에 모았다가 두 팔을 넓게 펴며 떠오른다. 4초 동안 하늘 천칭을 받치고, 끝에 두 손바닥을 맞댄다 (SCALE_HOLD)
    ult: play({ keys: [[0, 'idle', 0.2], [1.8, 'idle', 2]], heat: (t) => 1 + 1.1 * hump(0.25, 0.85, 1.3, 1.75, t), sway: (t) => ({ up: -0.03 * hump(0, 0.24, 0.3, 0.55, t) + 0.2 * hump(0.3, 0.95, 1.25, 1.78, t), pitch: 0.03 * hump(0, 0.24, 0.3, 0.5, t) - 0.05 * hump(0.35, 0.9, 1.25, 1.75, t) }),
      bend: (t) => { const g = hump(0, 0.26, 0.32, 0.6, t), w = hump(0.3, 0.88, 1.3, 1.76, t); return { spine_02: [0.05 * g - 0.07 * w, 0, 0], spine_03: [0.07 * g - 0.1 * w, 0, 0], neck_01: [-0.05 * w, 0, 0], Head: [0.2 * g - 0.18 * w, 0, 0], foot_l: [0.2 * w, 0, 0], foot_r: [0.3 * w, 0, 0], calf_r: [0.15 * w, 0, 0] } as Bend; } }, LAST),
  },
  // 쓰러짐: 금줄을 따라 도자기가 갈라지고, 얼굴의 빛이 가물거리다 꺼진다. 무릎이 접히며 고개와 몸이 앞으로 천천히 포개진다
  death: { keys: [[0, 'hit', 0.04], [0.3, 'kneel', 0.22], [1.05, 'kneel', 0.9], [2.1, 'kneel', 1.2]], heat: (t) => (1 + 1.3 * hump(0, 0.14, 0.3, 0.7, t)) * ramp(1.25, 0.3, t) + 0.02,
    bend: (t) => { const g = hump(0.02, 0.26, 0.45, 0.95, t), s = ramp(0.6, 1.7, t); return { spine_01: [0.03 * s, 0, 0], spine_02: [-0.08 * g + 0.05 * s, 0, 0.03 * s], spine_03: [-0.1 * g + 0.06 * s, 0.04 * g, 0.04 * s], neck_01: [-0.06 * g + 0.08 * s, 0, 0], Head: [-0.16 * g + 0.2 * s, 0, 0.1 * s] } as Bend; } },
  clothLooks: [SHEET],
  cloth: [
    // 뒤를 두르는 긴 자락, 그 위에 겹친 짧은 자락, 앞에서 갈라져 다리를 따라 흔들리는 두 자락
    { bone: 'pelvis', look: 0, len: 1.0, rows: 9, flare: 2.15, stiff: 0.13, wind: 0.75, drop: [0, -1, -0.1], top: strip(TAU - 1.8, 1.8, 8), pleat: [6, 0.021], hem: (u) => 1 - 0.1 * Math.abs(u - 0.5) * 2 } as ClothSpec,
    { bone: 'pelvis', look: 0, len: 0.6, rows: 6, flare: 1.8, stiff: 0.24, wind: 0.6, drop: [0, -1, -0.17], top: strip(TAU - 2.0, 2.0, 6).map(([x, y, z]): P3 => [x * 1.06, y, z * 1.06]), pleat: [4, 0.013], hem: (u) => 1 - 0.42 * Math.abs(u - 0.5) * 2 } as ClothSpec,
    ...[-1, 1].map((s): ClothSpec => ({ bone: 'pelvis', look: 0, len: 0.96, rows: 8, flare: 1.75, stiff: 0.15, wind: 0.55, pleat: [3, 0.017], drop: [0.12 * s, -1, 0.12], hem: (u) => 0.86 + 0.14 * (s > 0 ? u : 1 - u), top: strip(s * 0.2, s * 1.6, 5) })),
  ],
};

/* ───────────── 최후의 저울: 하늘 천칭 ───────────── */
export interface GreatScale { /** 땅이 y=0, 앞은 +z. 저울대는 x 로 뻗는다 */ root: THREE.Group; /** 화면마다: t 흐르는 시각(초) · rise 펼쳐진 정도 0~1 (거둘 때 1→0) · load 담긴 정도 0~1 · pour 쏟는 흐름 0~1 */ update(t: number, rise: number, load?: number, pour?: number): void; dispose(): void }
/** scale 1 기준(영웅 키 1)의 크기: 저울대 반길이 · 저울대 높이 · 접시까지의 사슬 · 접시 반지름 */
export const GREAT_SIZE = { half: 1.28, high: 2.35, hang: 0.92, pan: 0.36 };
let GREAT: { beam: Array<THREE.BufferGeometry | null>; pan: Array<THREE.BufferGeometry | null>; pool: THREE.BufferGeometry; glow: THREE.BufferGeometry; col: THREE.BufferGeometry; halo: THREE.BufferGeometry } | null = null;
/** 하늘에 펼쳐지는 큰 천칭. scale 은 영웅의 키 (장면 단위) */
export function greatScale(scale = 1): GreatScale {
  const Z = GREAT_SIZE; if (!GREAT) { const beam = beamParts(0.024, 0.55).map(([q, i]): [THREE.BufferGeometry, number] => [q.scale(Z.half, Z.half, Z.half), i]); const cg = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, -0.5, 0); GREAT = { beam: pack(beam, 3), pan: pack(panParts(Z.hang, Z.pan, 6, 0.011, 0.7, 4), 3), pool: pool(26), glow: glowGeo(1.8), col: cg, halo: ring(0.62, 0.019, 56, TAU, 5) }; }
  const G = GREAT, root = new THREE.Group(), hub = new THREE.Group(); root.scale.setScalar(scale); root.add(hub);
  const std = (c: number, e: number, k: number) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.32, emissive: e, emissiveIntensity: k, transparent: true, opacity: 0, side: THREE.DoubleSide }), mats = [std(0xf0bd62, 0xc47a1e, 0.55), std(0xffe6ae, 0xd79a45, 0.5), new THREE.MeshBasicMaterial({ color: 0x8cc8ff, transparent: true, opacity: 0 })];
  const add = (c: number) => new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), dress = (to: THREE.Object3D, l: Array<THREE.BufferGeometry | null>) => l.forEach((g, i) => { if (!g) return; const o = new THREE.Mesh(g, mats[i]); o.renderOrder = 4; to.add(o); });
  dress(hub, G.beam); const ringM = new THREE.MeshBasicMaterial({ color: 0x5aa8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), halo = new THREE.Mesh(G.halo, ringM); halo.position.set(0, 0.08, -0.1); halo.renderOrder = 4; hub.add(halo);
  const colU = { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(0xffe2a0) } }, colM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: colU, vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU=uv; vec4 q=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(-q.xyz))); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec2 vU; varying float vF; uniform float uT,uA; uniform vec3 uC; void main(){ float w=vU.x*6.28318,s=.62+.2*sin(w*9.+sin(vU.y*3.+uT*4.)*.5)+.18*sin(w*5.-uT*1.3),r=.85+.15*sin(vU.y*9.+w*2.+uT*22.); float a=uA*vF*sqrt(vF)*s*r*smoothstep(0.,.3,vU.y); gl_FragColor=vec4(uC*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const pans = ([1, -1] as const).map((s) => { const o = new THREE.Group(), dish = new THREE.Group(), pm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }), gm = add(s > 0 ? 0x2f86ff : 0xff9d2e), fill = new THREE.Mesh(G.pool, pm), g = new THREE.Mesh(G.glow, gm), col = new THREE.Mesh(G.col, colM); dress(dish, G.pan); fill.position.y = -Z.hang - Z.pan * 0.24; g.position.y = -Z.hang + Z.pan * 0.3; g.onBeforeRender = toward; fill.renderOrder = 4; g.renderOrder = col.renderOrder = 5; dish.add(fill, g); o.add(dish); hub.add(o); root.add(col); return { s, o, dish, fill, g, pm, gm, col, hue: new THREE.Color(s > 0 ? 0x4c9dff : 0xffae3f) }; }); let off = false;
  return { root,
    update(t, rise, load = 0, pour = 0) {
      const up = ramp(0, 1, clamp(rise, 0, 1)), Ld = clamp(load, 0, 1), P = clamp(pour, 0, 1), left = Ld * (1 - ramp(0.15, 0.7, P)), flash = bell(0.25, 0.16, P); root.visible = up > 0.004;
      // 위에서 내려오며 팔을 벌린다. 담길수록 왼쪽이 무거워지고, 쏟을 때 되튀어 수평을 찾는다
      hub.position.y = Z.high + 0.35 * (1 - up) + 0.02 * Math.sin(t * 1.1); hub.scale.set(0.35 + 0.65 * up, 0.6 + 0.4 * up, 1); const tilt = -0.17 * left + 0.02 * Math.sin(t * 0.9) * (1 - Ld) + 0.07 * Math.sin(P * PI * 2) * Ld * (1 - P); hub.rotation.z = tilt; halo.scale.setScalar(0.8 + 0.2 * up + 0.12 * flash); halo.rotation.z = t * 0.1;
      mats[0].opacity = 0.78 * up; mats[1].opacity = 0.5 * up; mats[2].opacity = 0.9 * up; (mats[0] as THREE.MeshStandardMaterial).emissiveIntensity = 0.55 + 0.3 * Ld + 0.8 * flash; ringM.opacity = up * (0.4 + 0.25 * Ld + 0.3 * flash);
      pans.forEach((p, i) => { const q = p.s > 0 ? left : left * 0.3, sw = Math.sin(t * 1.3 + i * 2.1); p.o.position.set(p.s * Z.half, 0, 0); p.o.rotation.set(0.05 * sw, 0, -tilt + 0.03 * Math.cos(t * 1.1 + i)); const tip = hump(0.02, 0.25, 0.6, 1, P); p.dish.position.set(0, 0.04 * tip, 0.1 * tip); p.dish.rotation.x = 0.38 * tip; const r = Z.pan * (0.35 + 0.6 * Math.sqrt(q)); p.fill.visible = p.g.visible = q > 0.01; p.fill.scale.set(r, Z.pan * (0.12 + 1.35 * q) * (1 + 0.05 * Math.sin(t * 3 + i)), r); p.pm.color.copy(p.hue).multiplyScalar(0.8 + 0.4 * q + 0.8 * flash); p.pm.opacity = 0.85 * up; p.gm.opacity = up * Math.min(0.8, 0.75 * q + 0.5 * flash); p.g.scale.setScalar(Z.pan * (1.5 + 1.3 * q + 1.2 * flash));
        const fall = ramp(0.08, 0.3, P), cut = ramp(0.45, 1, P); p.col.visible = P > 0.05 && P < 0.995; p.col.position.set(p.s * Z.half * Math.cos(tilt), hub.position.y + p.s * Z.half * Math.sin(tilt) - Z.hang - Z.pan * 0.05, 0.1); const H = p.col.position.y; p.col.scale.set(Z.pan * (0.85 - 0.45 * cut), Math.max(0.001, H * fall), Z.pan * (0.85 - 0.45 * cut)); });
      colU.uT.value = t; colU.uA.value = 0.75 * ramp(0.05, 0.25, P) * (1 - ramp(0.5, 0.98, P)) * (0.45 + 0.55 * Math.max(Ld, 0.3));
    },
    dispose() { if (off) return; off = true; root.removeFromParent(); for (const m of [...mats, ringM, colM, ...pans.flatMap((p) => [p.pm, p.gm])]) m.dispose(); } };
}
