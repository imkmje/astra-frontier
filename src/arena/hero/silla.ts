/**
 * 실라: 신경 직조자. 진주빛 실을 머리부터 뒤집어써 얼굴이 없고, 검게 윤나는 갑각의 여인 윗몸이 거미의 몸통에서 솟는다.
 * 아래는 알처럼 둥근 배(금빛 신경 무늬와 감은 실)와 가늘고 긴 여덟 다리다. 사람 다리는 만들지 않는다.
 * 거미 몸은 사람 뼈대 밖의 것이라 따로 뼈를 두고(spiderGear), 발끝은 하나하나 땅을 짚는다: 네 발씩 두 무리가 번갈아 옮기고,
 * 짚은 발은 몸이 어떻게 움직여도 제자리를 지킨다. 스킬마다 몸통·배·다리가 할 일은 WEAVE 에 적는다.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, spike, sweep } from './bits';
import { Cloth, type Capsule, type ClothSpec } from './cloth';
import { ramp, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { paint, type Live, type Look } from './paint';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const TAU = PI * 2, fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55), clamp = THREE.MathUtils.clamp, V = () => new THREE.Vector3();
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
const round = (n: number) => Array.from({ length: n }, (_, i): [number, number] => [Math.cos(i / n * TAU), Math.sin(i / n * TAU)]);
const GOLD = 0xffa02e;
const CHITIN: Look = { color: 0x121114, kind: 'steel', metal: 0.25, rough: 0.24, freq: 26, bump: 0.7, coat: 1, crack: { freq: 6.5, w: 0.011, color: GOLD, glow: 1.3, spread: 0.36, dark: 0.6 } };
const SHELL: Look = { color: 0x17151a, kind: 'steel', metal: 0.3, rough: 0.2, freq: 30, bump: 0.5, coat: 1 };
const SEAM: Look = { color: GOLD, kind: 'glow', glow: 1.15, pulse: 0.18 };
const SILK: Look = { color: 0xe9e5da, kind: 'cloth', rough: 0.42, freq: 90, bump: 0.6 };

/* ───────────── 윗몸 ───────────── */
export function silla(f: Forge, m: Mats): void {
  const skin = m(CHITIN), shell = m(SHELL), seam = m(SEAM);
  const py = f.fig.at('pelvis').y; f.suit(skin, skin, 0, (b, p) => !/thigh|calf|foot|ball|Head/.test(b) && p.y > py - 0.05);
  const K = new Kit(f), g = f.fig, st = { mat: shell, th: 0.008, gap: 0.004, cell: 0.013 }, k = K.k, w = K.body.mean / 0.133;
  // 가슴판의 겉: 봉긋한 가슴과 가운데로 흐르는 얕은 골. 금빛 이음매는 이 겉을 타고 흐른다
  const bust = (s: number, l: number): number => { const a = Math.abs(s) / w, q = l / k; return 0.034 * Math.exp(-(((a - 0.066) / 0.046) ** 2) - ((q - 0.425) / 0.058) ** 2) + 0.008 * Math.exp(-(((a - 0.09) / 0.08) ** 2) - ((q - 0.5) / 0.09) ** 2) - 0.004 * Math.exp(-((a / 0.014) ** 2)); };
  const seamOn = (bone: string, p: P2[], r: number, back = false) => { for (const e of [1, -1]) { if (e < 0 && p.every(([x]) => Math.abs(x) < 1e-3)) continue; f.part(sweep(p.map(([x, y]): P3 => { const s = x * e * w, l = y * k, t = s / K.body.mean + (back ? PI : 0), q = K.body.rad(t, l) + 0.0125 + (back ? 0.014 * Math.exp(-(((Math.abs(s) - 0.09) / 0.06) ** 2)) * ramp(0.25 * k, 0.42 * k, l) : bust(s, l)); return [Math.sin(t) * q, K.body.a.y + l, Math.cos(t) * q]; }), [[r * 0.4, r * 0.4], [r, r], [r * 0.85, r * 0.85], [r * 0.15, r * 0.15]], { seg: p.length * 5, sec: round(5), up: [0.01, 0.02, 1] }), seam, bone); } };
  K.chest({ ...st, bulge: bust, out: [[0, 0.575], [0.05, 0.585], [0.105, 0.58], [0.145, 0.5], [0.168, 0.42], [0.205, 0.36], [0.2, 0.3], [0.13, 0.262], [0.06, 0.225], [0, 0.17]] });
  seamOn('spine_03', [[0, 0.185], [0, 0.27], [0, 0.36], [0, 0.43]], 0.0046); seamOn('spine_03', [[0, 0.34], [0.014, 0.4], [0.034, 0.47], [0.06, 0.53], [0.1, 0.565]], 0.0038); seamOn('spine_03', [[0, 0.29], [0.035, 0.33], [0.085, 0.35], [0.13, 0.4], [0.15, 0.46]], 0.0032); seamOn('spine_03', [[0.085, 0.35], [0.125, 0.345], [0.17, 0.37]], 0.0024); seamOn('spine_03', [[0.034, 0.47], [0.07, 0.468], [0.105, 0.495]], 0.0022); seamOn('spine_03', [[0, 0.225], [0.045, 0.262], [0.1, 0.285], [0.16, 0.335]], 0.0026);
  K.lames(4, { ...st, th: 0.007, gap: 0.013, w: 0.135, from: 0.175, step: 0.038, h: 0.052, trim: { w: 0.0022, h: 0.0008, mat: seam } });
  K.spine(st); seamOn('spine_03', [[0, 0.19], [0, 0.32], [0, 0.45], [0, 0.56]], 0.004, true); for (const [y, x] of [[0.27, 0.1], [0.37, 0.13], [0.47, 0.12]]) seamOn('spine_03', [[0, y], [x * 0.5, y + 0.035], [x, y + 0.045]], 0.0026, true);
  // 등뼈를 따라 선 낮은 돌기
  const n = g.at('neck_01'); for (let i = 0; i < 6; i++) { const y = n.y - 0.02 - i * 0.062, r = K.body.rad(PI, y - K.body.a.y), z = -r - 0.012; f.part(spike([[0, y, z + 0.02], [0, y + 0.004, z - 0.014], [0, y - 0.02, z - 0.034 + i * 0.003]], 0.013, 1.3, 6), shell, i < 3 ? 'spine_03' : i < 5 ? 'spine_02' : 'spine_01'); }
  const k0 = f.mark();
  // 어깨: 물방울 꼴 갑각이 겹치고 금빛 잎맥이 흐른다
  { const h = g.at('upperarm_l'), dome = (x: number[], w: Array<[number, number]>, dy: number) => f.part(sweep(x.map((q): P3 => [h.x + q, h.y + dy - 0.05 * Math.max(0, q), h.z]), w, { seg: 16, sec: round(20), up: [0, 0, 1], crease: 1.2 }), shell, 'upperarm_l');
    dome([0.075, 0.12, 0.16, 0.185], [[0.044, 0.046], [0.047, 0.049], [0.043, 0.045], [0.036, 0.037]], 0.002); dome([0.03, 0.075, 0.115, 0.14], [[0.048, 0.051], [0.052, 0.056], [0.048, 0.051], [0.04, 0.042]], 0.005); dome([-0.05, -0.03, 0.02, 0.07, 0.1], [[0.012, 0.012], [0.042, 0.044], [0.061, 0.064], [0.055, 0.058], [0.044, 0.046]], 0.009); }
  K.upperArm({ ...st, th: 0.005, gap: 0.003 }); K.elbow({ ...st, r: 0.031 });
  const L = K.fore.len; K.forearm({ ...st, th: 0.006, gap: 0.003, flare: 0.007 });
  const along = (A: typeof K.fore, bone: string, p: P2[], r: number, up: (l: number) => number) => f.part(sweep(p.map(([t, l]): P3 => { const a = t - PI / 2, q = A.rad(a, l) + up(l); return A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(a) * q).addScaledVector(A.z, Math.cos(a) * q).toArray() as P3; }), [[r * 0.4, r * 0.4], [r, r], [r * 0.8, r * 0.8], [r * 0.15, r * 0.15]], { seg: p.length * 5, sec: round(5) }), seam, bone);
  const onFore = (l: number) => 0.0095 + 0.007 * ramp(0.12, 0.03, l), sh = g.at('upperarm_l'), TOP: P2[] = [[-0.05, 0.021], [-0.03, 0.053], [0, 0.066], [0.03, 0.071], [0.07, 0.066], [0.1, 0.057], [0.14, 0.05], [0.185, 0.041]];
  // 어깨 등줄기를 타고 내려 양옆으로 갈라지는 잎맥 [팔 쪽으로, 둘레 각]
  const leaf = (p: P2[], r: number) => f.part(sweep(p.map(([x, a]): P3 => { let i = 0; while (i < TOP.length - 2 && x > TOP[i + 1][0]) i++; const q = TOP[i][1] + (TOP[i + 1][1] - TOP[i][1]) * (x - TOP[i][0]) / (TOP[i + 1][0] - TOP[i][0]); return [sh.x + x, sh.y - 0.05 * Math.max(0, x) + Math.cos(a) * q, sh.z + Math.sin(a) * (q - 0.004)]; }), [[r * 0.4, r * 0.4], [r, r], [r * 0.8, r * 0.8], [r * 0.15, r * 0.15]], { seg: p.length * 5, sec: round(5), up: [0.02, 0.1, 1] }), seam, 'upperarm_l');
  leaf([[-0.03, 0], [0.01, 0], [0.05, 0.03], [0.1, 0], [0.15, 0.04]], 0.0036); for (const e of [1, -1]) { leaf([[0.0, 0], [0.012, 0.45 * e], [0.045, 0.95 * e], [0.09, 1.25 * e]], 0.003); leaf([[0.06, 0], [0.075, 0.35 * e], [0.11, 0.7 * e]], 0.0022); }
  along(K.fore, 'lowerarm_l', [[0, 0.03], [0.08, L * 0.35], [-0.06, L * 0.65], [0, L - 0.03]], 0.0036, onFore); for (const e of [1, -1]) along(K.fore, 'lowerarm_l', [[0.03, L * 0.3], [0.5 * e, L * 0.42], [0.75 * e, L * 0.66]], 0.0024, onFore);
  // 가는 손끝: 손가락마다 바늘 같은 손톱
  for (const q of ['index', 'middle', 'ring', 'pinky', 'thumb']) { const a = g.at(`${q}_02_l`), b = g.at(`${q}_03_l`), d = b.clone().sub(a).normalize(), at = (l: number, y = 0): P3 => [b.x + d.x * l, b.y + d.y * l + y, b.z + d.z * l]; f.part(sweep([at(-0.002), at(0.02), at(0.05, -0.001), at(0.084, -0.007)], [[0.0072, 0.0072], [0.0066, 0.006], [0.0038, 0.0038], [0.0005, 0.0005]], { seg: 6, up: [0.1, 1, 0.1] }), shell, `${q}_03_l`); }
  { const h = g.at('hand_l'), m1 = g.at('middle_01_l'); f.part(sweep([[h.x - 0.01, h.y + 0.017, h.z], [(h.x + m1.x) / 2, h.y + 0.018, (h.z + m1.z) / 2], [m1.x, m1.y + 0.012, m1.z]], [[0.001, 0.001], [0.0026, 0.0026], [0.001, 0.001]], { seg: 8, sec: round(5) }), seam, 'hand_l'); }
  f.mirror(k0);
}

/* ───────────── 거미 몸 ───────────── */
/** 다리 (왼쪽, 앞에서 뒤로): 뿌리 · 서 있을 때 발끝 · 세 마디의 길이 */
const HIP: P3[] = [[0.1, 0.8, 0.1], [0.135, 0.79, 0], [0.135, 0.79, -0.11], [0.105, 0.8, -0.22]], HOME: P3[] = [[0.33, 0, 0.6], [0.58, 0, 0.23], [0.58, 0, -0.27], [0.36, 0, -0.74]], SEG: P3[] = [[0.45, 0.76, 0.46], [0.42, 0.72, 0.44], [0.42, 0.72, 0.44], [0.46, 0.78, 0.46]];
const BODY = 24, BELLY = 25, HEAD = 26, WISP = 27, BONES = 28, STEM: P3 = [0, 0.83, -0.33], PIVOT: P3 = [0, 0.79, -0.16];
/** 배의 축과 겉: t 앞 0 → 뒤 1, th 등 쪽이 0, 왼쪽이 + */
const AX_Y = 0.2, AX_L = Math.hypot(1, AX_Y), BELLY_L = 0.74, BELLY_R = 0.225;
const bellyR = (t: number) => BELLY_R * Math.pow(Math.max(0, Math.sin(PI * Math.pow(clamp(t, 0, 1), 0.86))), 0.7);
function belly(t: number, th: number, lift = 0): P3 { const r = bellyR(t) + lift, l = t * BELLY_L, u = Math.cos(th) * r * (Math.cos(th) > 0 ? 1.04 : 0.86), a = AX_Y / AX_L, b = 1 / AX_L; return [Math.sin(th) * r, STEM[1] + a * l + b * u - 0.02, STEM[2] + 0.02 - b * l + a * u]; }

type Bag = Record<'shell' | 'skin' | 'seam' | 'silk', THREE.BufferGeometry[]>;
let MADE: { solid: THREE.BufferGeometry; veil: THREE.BufferGeometry; web: THREE.BufferGeometry; cloth: ClothSpec[] } | null = null;
function build(fig: Suit['fig']): NonNullable<typeof MADE> {
  if (MADE) return MADE;
  const bag: Bag = { shell: [], skin: [], seam: [], silk: [] };
  const put = (to: keyof Bag, g: THREE.BufferGeometry, bone: number, shift = 0) => { const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, c = P.count, b = new Float32Array(c * 3), I = new Uint16Array(c * 4), W = new Float32Array(c * 4); for (let i = 0; i < c; i++) { b[i * 3] = P.getX(i) + shift; b[i * 3 + 1] = P.getY(i); b[i * 3 + 2] = P.getZ(i) + shift * 0.7; I[i * 4] = bone; W[i * 4] = 1; } if (!q.attributes.normal) q.computeVertexNormals(); q.deleteAttribute('uv'); if (!q.attributes.color) q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c * 3).fill(1), 3)); q.setAttribute('bindPos', new THREE.BufferAttribute(b, 3)); q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); bag[to].push(q); };
  const tube = (to: keyof Bag, bone: number, p: P3[], r: Array<number | [number, number]>, n = 8, seg = p.length * 3, up: P3 = [0, 1, 0.001], shift = 0) => put(to, sweep(p, r.map((x): [number, number] => (Array.isArray(x) ? x : [x, x])), { seg, sec: round(n), up }), bone, shift);
  // 다리: 마디마다 제 자리에서 +y 로 뻗고 +x 가 등 쪽이다
  for (let e = 0; e < 2; e++) for (let i = 0; i < 4; i++) {
    const [a, b, c] = SEG[i], o = (i + e * 4) * 3, up: P3 = [1, 0, 0], s = o * 0.37, r = i === 1 || i === 2 ? 0.94 : 1;
    tube('shell', o, [[0, -0.02, 0], [0.012, a * 0.3, 0], [0.012, a * 0.7, 0], [0, a, 0]], [0.022 * r, [0.034 * r, 0.029 * r], [0.03 * r, 0.026 * r], 0.019 * r], 10, 12, up, s);
    tube('seam', o, [[0.035, a * 0.1, 0], [0.0445, a * 0.35, 0], [0.0405, a * 0.7, 0], [0.024, a * 0.95, 0]], [0.002, 0.0048, 0.0044, 0.0015], 5, 10, up); // 등줄의 금빛 이음매
    put('shell', ball(0.0235 * r, 0.03 * r, 0.0235 * r, 12), o + 1, s); put('seam', new THREE.TorusGeometry(0.0205 * r, 0.0035, 5, 16).rotateX(PI / 2).translate(0, 0.03, 0), o + 1);
    tube('shell', o + 1, [[0, 0, 0], [0.014, b * 0.22, 0], [0.012, b * 0.6, 0], [0, b, 0]], [0.018 * r, [0.026 * r, 0.022 * r], [0.019 * r, 0.017 * r], 0.0125 * r], 9, 14, up, s);
    tube('seam', o + 1, [[0.03, b * 0.1, 0], [0.0385, b * 0.26, 0], [0.0305, b * 0.6, 0]], [0.001, 0.004, 0.001], 5, 8, up);
    put('shell', ball(0.0155 * r, 0.02 * r, 0.0155 * r, 10), o + 2, s); put('seam', new THREE.TorusGeometry(0.0125 * r, 0.0028, 5, 14).rotateX(PI / 2).translate(0, 0.018, 0), o + 2);
    tube('shell', o + 2, [[0, 0, 0], [0.008, c * 0.3, 0], [0.006, c * 0.7, 0], [0, c, 0]], [0.0125 * r, 0.0145 * r, 0.0085 * r, 0.0006], 8, 12, up, s);
    for (const [y, l] of [[0.35, 0.03], [0.55, 0.025]]) put('shell', spike([[-0.004, b * y, 0], [-0.02, b * y + l * 0.7, 0], [-0.026, b * y + l * 1.9, 0]], 0.0048, 1, 4), o + 1, s);
  }
  // 머리가슴: 낮고 갸름한 몸통. 위로 여인의 허리가 솟는다
  tube('shell', BODY, [[0, 0.83, -0.35], [0, 0.815, -0.27], [0, 0.805, -0.12], [0, 0.805, 0.03], [0, 0.8, 0.13], [0, 0.79, 0.185]], [[0.03, 0.028], [0.09, 0.07], [0.15, 0.1], [0.148, 0.108], [0.1, 0.085], [0.03, 0.03]], 22, 26);
  tube('skin', BODY, [[0, 0.82, -0.01], [0, 0.89, -0.004], [0, 0.945, 0.002], [0, 0.98, 0.004], [0, 1.005, 0.006], [0, 1.012, 0.008]], [[0.14, 0.125], [0.137, 0.115], [0.129, 0.1], [0.108, 0.083], [0.07, 0.055], [0.01, 0.01]], 26, 20, [0, 0, 1]);
  for (let e = -1; e <= 1; e += 2) for (let i = 0; i < 4; i++) { const h = HIP[i]; put('shell', ball(0.036, 0.034, 0.038, 12).translate(h[0] * e, h[1] + 0.002, h[2]), BODY, i); }
  // 허리를 두른 꽃잎 갑각: 안쪽이 허리에 붙고 바깥이 몸통 위로 덮인다
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, s = Math.sin(a), c = Math.cos(a), back = Math.max(0, -c), R = (q: number, y: number): P3 => [s * q * 1.12, y, c * q * (1 + 0.22 * back) - 0.004]; const w = i % 2 ? 0.047 : 0.055, up: P3 = [s, 0.9, c], y0 = i % 2 ? 0.955 : 0.968;
    tube('shell', BODY, [R(0.098, y0), R(0.128, y0 - 0.045), R(0.155, y0 - 0.095), R(0.186, y0 - 0.15)], [[0.03, 0.008], [w, 0.011], [w * 0.86, 0.009], [0.003, 0.002]], 10, 10, up); tube('seam', BODY, [R(0.112, y0 - 0.004), R(0.141, y0 - 0.045), R(0.166, y0 - 0.095), R(0.188, y0 - 0.146)], [0.001, 0.0034, 0.003, 0.0008], 5, 9, up); }
  // 앞의 더듬이다리 한 쌍
  for (const e of [1, -1]) { tube('shell', BODY, [[0.04 * e, 0.79, 0.15], [0.065 * e, 0.83, 0.235], [0.06 * e, 0.79, 0.31], [0.035 * e, 0.7, 0.325]], [0.017, 0.016, 0.0125, 0.001], 8, 14); tube('seam', BODY, [[0.052 * e, 0.822, 0.185], [0.065 * e, 0.8485, 0.24], [0.062 * e, 0.815, 0.305]], [0.001, 0.003, 0.001], 5, 8); }
  // 배: 알 꼴. 잘록한 마디로 몸통에 이어진다
  tube('shell', BELLY, [[0, 0.82, -0.29], [0, 0.832, -0.34], [0, 0.845, -0.385]], [0.04, 0.03, 0.05], 12, 6);
  { const NT = 34, NA = 40, pos: number[] = [], col: number[] = [], ix: number[] = []; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NA; i++) { const t = 0.012 + 0.976 * j / NT, th = i / NA * TAU; pos.push(...belly(t, th, 0.0025 * Math.sin(t * 46) * ramp(0.25, 0.6, t) * ramp(1, 0.8, t))); const c = 0.75 + 0.25 * Math.cos(th); col.push(c, c, c); if (i < NA && j < NT) { const a = j * (NA + 1) + i; ix.push(a, a + 1, a + NA + 1, a + 1, a + NA + 2, a + NA + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); put('skin', g, BELLY); }
  // 금빛 신경 무늬: 등 한가운데의 줄기에서 갈비처럼 갈라져 옆구리로 번진다
  const vein = (p: P2[], r: number) => tube('seam', BELLY, p.map(([t, th]) => belly(t, th, -0.002)), [r * 0.4, r * 1.45, r * 1.15, r * 0.15], 6, p.length * 4);
  vein([[0.05, 0], [0.25, 0.02], [0.5, -0.02], [0.72, 0.01], [0.9, 0]], 0.0095);
  for (const e of [1, -1]) for (let i = 0; i < 5; i++) { const t = 0.16 + i * 0.13, w = 1.25 - i * 0.12; vein([[t, 0], [t + 0.012, 0.28 * e], [t + 0.075, 0.68 * e], [t + 0.085, w * e], [t + 0.16, (w + 0.35) * e]], 0.0075 - i * 0.0006); vein([[t + 0.05, 0.52 * e], [t + 0.012, 0.8 * e], [t - 0.005, 1.1 * e], [t + 0.03, 1.5 * e]], 0.0044); if (i < 4) vein([[t + 0.08, 0.8 * e], [t + 0.14, 0.72 * e], [t + 0.19, 0.82 * e]], 0.0036); }
  for (const e of [1, -1]) vein([[0.3, 0.16 * e], [0.37, 0.24 * e], [0.44, 0.13 * e], [0.36, 0.09 * e]], 0.003);
  // 꽁무니에 감은 실
  for (let i = 0; i < 17; i++) { const t0 = 0.7 + i * 0.0135 + 0.012 * rnd(i), tilt = 0.035 * (rnd(i + 5) - 0.5) + 0.02, ph = rnd(i + 9) * TAU; tube('silk', BELLY, Array.from({ length: 13 }, (_, j) => { const a = j / 12 * TAU; return belly(Math.min(0.975, t0 + tilt * Math.sin(a + ph)), a, 0.0025); }), [0.0034 + 0.0016 * rnd(i + 3)], 4, 30); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rnd(i) * 0.4, l = 0.26 + 0.2 * rnd(i + 2); tube('silk', BELLY, [0, 0.33, 0.66, 1].map((u) => belly(0.96 - l * u, a + 0.25 * Math.sin(u * 3 + i) * u, 0.003)), [0.004, 0.0035, 0.0028, 0.0006], 4, 10); }
  tube('silk', BELLY, [belly(0.97, 0), [0, belly(1, 0)[1] - 0.004, belly(1, 0)[2] - 0.03], [0, belly(1, 0)[1] - 0.02, belly(1, 0)[2] - 0.075]], [0.03, 0.02, 0.003], 8, 8);
  // 머리: 실 밑의 검은 알. 얼굴은 없고 눈두덩과 코의 그늘만 비친다
  const H = fig.at('Head'), hz = H.z + 0.022, hy = H.y;
  const PRO: Array<[number, number, number, number]> = [[0.212, 0.004, 0.004, -0.008], [0.206, 0.03, 0.036, -0.007], [0.188, 0.055, 0.068, -0.005], [0.155, 0.073, 0.091, -0.002], [0.115, 0.081, 0.101, 0], [0.07, 0.08, 0.099, 0.002], [0.03, 0.073, 0.091, 0.004], [-0.005, 0.062, 0.08, 0.004], [-0.035, 0.054, 0.068, -0.002], [-0.065, 0.055, 0.063, -0.01], [-0.1, 0.072, 0.07, -0.014], [-0.135, 0.108, 0.082, -0.016]];
  const g2 = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((Math.abs(x) - cx) / u) ** 2) - (((y - cy) / v) ** 2));
  const headAt = (v: number, th: number, lift: number): P3 => { const q = clamp(v, 0, 1) * (PRO.length - 1), i = Math.min(PRO.length - 2, Math.floor(q)), k = q - i, S = (c: number) => { const a = PRO[Math.max(0, i - 1)][c], b = PRO[i][c], d = PRO[i + 1][c], e = PRO[Math.min(PRO.length - 1, i + 2)][c]; return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); }; const y = S(0), rx = S(1) + lift, rz = S(2) + lift, x = Math.sin(th) * rx, fc = Math.max(0, Math.cos(th)); let z = Math.cos(th) * rz + S(3); z += fc * fc * (0.011 * g2(x, y, 0, 0.066, 0.013, 0.024) - 0.009 * g2(x, y, 0.031, 0.09, 0.02, 0.014) + 0.004 * g2(x, y, 0.028, 0.115, 0.03, 0.01) - 0.005 * g2(x, y, 0.04, 0.03, 0.018, 0.02) + 0.006 * g2(x, y, 0, -0.004, 0.02, 0.012)); return [x, hy + y, hz + z]; };
  const skull = (lift: number, NV: number, NA: number, bind?: (v: number, a: number) => P3) => { const pos: number[] = [], bp: number[] = [], ix: number[] = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) { const v = j / NV, a = i / NA * TAU - PI; pos.push(...headAt(v, a, lift)); if (bind) bp.push(...bind(v, a)); if (i < NA && j < NV) { const q = j * (NA + 1) + i; ix.push(q, q + NA + 1, q + 1, q + 1, q + NA + 1, q + NA + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); if (bind) g.setAttribute('bindPos', new THREE.Float32BufferAttribute(bp, 3)); return g; };
  put('shell', skull(-0.006, 22, 26), HEAD);
  // 덮은 실: 정수리의 가르마에서 사방으로 흘러내린다. 무늬는 (둘레, 흘러내린 길이) 로 그린다 (silky)
  const veil = skull(0.0035, 40, 64, (v, a) => [a * 0.095, -v * 0.36, 2]); { const c = veil.attributes.position.count, I = new Uint16Array(c * 4), W = new Float32Array(c * 4); for (let i = 0; i < c; i++) { I[i * 4] = HEAD; W[i * 4] = 1; } veil.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); veil.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); veil.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c * 3).fill(1), 3)); }
  // 겉에 도드라진 가닥
  for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU - PI + 0.1 * (rnd(i) - 0.5), v0 = 0.04 + 0.12 * rnd(i + 3), v1 = 0.62 + 0.38 * rnd(i + 7), tw = (rnd(i + 11) - 0.5) * 0.5; tube('silk', HEAD, [0, 0.25, 0.5, 0.75, 1].map((u) => headAt(v0 + (v1 - v0) * u, a + tw * u + 0.07 * Math.sin(u * 6 + i), 0.0055 + 0.002 * rnd(i + 13))), [0.0006, 0.0017, 0.002, 0.0016, 0.0005], 4, 18, [0.3, 0.2, 1]); }
  for (let i = 0; i < 16; i++) { const a = -2.4 + 4.8 * rnd(i + 31), b = a + (rnd(i + 37) - 0.5) * 1.6, v0 = 0.16 + 0.5 * rnd(i + 41), v1 = clamp(v0 + (rnd(i + 43) - 0.35) * 0.5, 0.1, 0.95); tube('silk', HEAD, [0, 0.33, 0.66, 1].map((u) => headAt(v0 + (v1 - v0) * u, a + (b - a) * u, 0.008 + 0.012 * Math.sin(u * PI) * rnd(i + 47))), [0.0005, 0.0012, 0.0012, 0.0005], 3, 14, [0.3, 0.2, 1]); }
  // 옆으로 흩날리는 올
  for (let i = 0; i < 22; i++) { const e = i % 2 ? 1 : -1, a = e * (1.0 + 1.5 * rnd(i + 51)), A = headAt(0.3 + 0.4 * rnd(i + 53), a, 0.006), l = 0.13 + 0.2 * rnd(i + 57), o = 0.05 + 0.1 * rnd(i + 59); tube('silk', WISP, [A, [A[0] + e * o * 0.6, A[1] - l * 0.35, A[2] - 0.05 * rnd(i + 61)], [A[0] + e * o * 1.2, A[1] - l * 0.8, A[2] - 0.12 * rnd(i + 61)], [A[0] + e * o * 2.0, A[1] - l, A[2] - 0.22 * rnd(i + 61)]], [0.0016, 0.0015, 0.0011, 0.0003], 3, 12, [0.2, 0.3, 1]); }
  const groups = (['shell', 'skin', 'seam', 'silk'] as const).map((k) => { const g = mergeGeometries(bag[k])!; for (const q of bag[k]) q.dispose(); return mergeVertices(g, 1e-4); });
  // 거미줄: 바퀴살과 처지는 가로줄 (던질 때 두 손 사이에서 자란다)
  const quad: number[] = [], line = (a: P2, b: P2, w: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, x = -dy / l * w, y = dx / l * w; quad.push(a[0] - x, a[1] - y, 0, b[0] - x, b[1] - y, 0, a[0] + x, a[1] + y, 0, a[0] + x, a[1] + y, 0, b[0] - x, b[1] - y, 0, b[0] + x, b[1] + y, 0); }, NS = 11, sp = Array.from({ length: NS }, (_, i): [number, number] => [i / NS * TAU + 0.18 * (rnd(i) - 0.5), 0.86 + 0.14 * rnd(i + 4)]);
  sp.forEach(([a, l]) => line([0, 0], [Math.cos(a) * l, Math.sin(a) * l], 0.012)); for (let r = 1; r <= 5; r++) sp.forEach(([a, l], i) => { const [b, l2] = sp[(i + 1) % NS], q = r / 5.4, m = (a + b + (i === NS - 1 ? TAU : 0)) / 2, A: P2 = [Math.cos(a) * l * q, Math.sin(a) * l * q], B: P2 = [Math.cos(b) * l2 * q, Math.sin(b) * l2 * q], C: P2 = [Math.cos(m) * q * 0.8, Math.sin(m) * q * 0.8]; line(A, C, 0.008); line(C, B, 0.008); });
  const web = new THREE.BufferGeometry(); web.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3));
  // 실 자락: 뒤통수에서 등으로 흘러내리는 긴 자락과, 턱 밑에서 가슴으로 모이는 앞자락
  const rim = (v: number, a0: number, a1: number, n: number, lift: number) => Array.from({ length: n }, (_, i): P3 => headAt(v, a0 + (a1 - a0) * i / (n - 1), lift));
  const cloth: ClothSpec[] = [
    { bone: 'Head', look: 0, len: 0.9, rows: 10, flare: 2.1, stiff: 0.03, wind: 0.8, pleat: [5, 0.013], drop: [0, -1, -0.24], hem: (u) => 0.7 + 0.3 * Math.sin(u * PI) + 0.07 * Math.sin(u * 23), top: rim(0.3, 1.0, TAU - 1.0, 10, 0.009) },
    { bone: 'Head', look: 0, len: 0.35, rows: 6, flare: 0.95, stiff: 0.1, wind: 0.3, pleat: [4, 0.007], drop: [0, -1, 0.3], hem: (u) => 0.5 + 0.5 * Math.sin(u * PI) ** 2 + 0.06 * Math.sin(u * 19 + 1), top: rim(0.6, -1.5, 1.5, 8, 0.007) },
  ];
  const solid = mergeGeometries(groups, true)!; for (const q of groups) q.dispose(); solid.computeBoundingSphere(); return (MADE = { solid, veil, web, cloth });
}
/** 실 무늬: 결 자리(vBind.x)마다 가닥을 세우고 사이를 비운다. 끝으로 갈수록 성글고 가닥마다 길이가 다르다. 멀어서 가닥이 화소보다 가늘면 메운다 */
function silky(m: THREE.MeshStandardMaterial, len: number, dens: number): THREE.MeshStandardMaterial {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'silk';
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); s.uniforms.uSilk = { value: new THREE.Vector2(len, dens) };
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec2 uSilk;
void main() {`).replace('#include <roughnessmap_fragment>', `{ float y=-vBind.y,v=clamp(y/uSilk.x,0.,1.1),X=vBind.x+((vn(vec3(vBind.x*8.,y*6.,vBind.z))-.5)*.085+(vn(vec3(vBind.x*34.,y*16.,vBind.z+3.))-.5)*.011)*(.25+v); float fx=max(fwidth(X),1e-5),cov=0.,lit=.9,seen=0.,open=vBind.z>1.?1.-.5*smoothstep(.1,.02,abs(vBind.x))*smoothstep(.42,.6,v)*smoothstep(1.02,.8,v):1.;
 for(int i=0;i<3;i++){ float f=i==0?62.:i==1?150.:330.; float q=X*f+float(i)*7.3,id=floor(q),h=hh(vec3(id,float(i)+2.,vBind.z)),h2=hh(vec3(id,float(i)+9.,4.)),on=smoothstep(.75,.3,fx*f); float w=mix(1.15,.5,smoothstep(.1,1.,v))*uSilk.y*(.5+.7*h)*open; float c=abs(fract(q)-.5)*2.; float a=step(c,w)*step(y,uSilk.x*(.6+.5*h2)); if(a*on>.3){ cov=1.; lit=mix(lit,.62+.7*h*(1.-.45*c*c),on*.8); } seen=max(seen,on); }
 if(seen<.3){ float q=X*26.,id=floor(q),c=abs(fract(q)-.5)*2.,L=.5+.5*hh(vec3(id,5.,vBind.z)); cov=step(c,1.25*smoothstep(L,L*.45,v)*mix(1.,uSilk.y,.4)*(vBind.z>1.?2.:1.)); lit=.78+.3*hh(vec3(id,8.,1.)); } if(cov<.5){ if(vBind.z>1.&&v<.62+.3*hh(vec3(floor(X*150.),1.,2.))) lit*=mix(.8,.5,open); else discard; } diffuseColor.rgb*=lit; totalSilk=lit; }
#include <roughnessmap_fragment>`).replace('uniform vec2 uSilk;', 'uniform vec2 uSilk; float totalSilk=1.;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.66,.24)*max(0.,uHeat-1.)*.13*totalSilk+vec3(.93,.9,.84)*.1*totalSilk;');
  };
  return m;
}

/** 이음매는 멀어서 한 화소보다 가늘어지면 점점이 반짝여 어지럽다. 그만큼 빛을 죽인다 */
function calmSeam(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'seam';
  m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float far=smoothstep(.007,.024,length(fwidth(vBind))*.7); totalEmissiveRadiance*=1.-.62*far; diffuseColor.rgb*=1.-.5*far; }'); };
  return m;
}

/* ───────────── 스킬마다 거미 몸이 하는 일 ───────────── */
/** 몸통(m·라디안): 위 · 앞 · 옆 · 뒤로 젖힘 · 왼쪽 기욺 · 왼쪽 돎, 배: 들림 · 옆 · 크기 */
interface Pose { up: number; fwd: number; side: number; rear: number; roll: number; yaw: number; tail: number; tailYaw: number; puff: number; /** 다리 여덟(왼쪽 앞부터 넷, 오른쪽 앞부터 넷)의 들어 올린 정도와 발끝 자리 */ w: Float32Array; at: Float32Array; /** 손가락: 오므림 왼·오른, 뜯는 떨림 */ cl: number; cr: number; pluck: number; /** 발을 벌리는 배율 */ wide: number }
/** 실 그리기: 두 자리 사이 (처짐, 굵기, 밝기) */
interface Fx { t: number; r: THREE.Vector3; l: THREE.Vector3; chest: THREE.Vector3; tip: THREE.Vector3[]; finger: THREE.Vector3[]; strand: (a: THREE.Vector3, b: THREE.Vector3, sag: number, w: number, k: number, wave?: number) => void; web: (at: THREE.Vector3, size: number, k: number, face: number) => void; glow: (k: number, size: number) => void; ring: (k: number, size: number) => void; a: THREE.Vector3; b: THREE.Vector3; /** 화면을 넘어 기억하는 자리 */ hold: THREE.Vector3 }
interface Weave { pose?: (t: number, p: Pose) => void; fx?: (t: number, x: Fx) => void }
const WEAVE = new WeakMap<Act, Weave>(), weave = (a: Act, w: Weave): Act => { WEAVE.set(a, w); return a; };
/** 다리 하나를 들어 발끝을 자리로. i 앞 0~뒤 3, 자리는 왼쪽 기준 (몸 기준 m) */
const lift = (p: Pose, i: number, left: boolean, w: number, x: number, y: number, z: number) => { const n = i + (left ? 0 : 4); p.w[n] = w; p.at[n * 3] = left ? x : -x; p.at[n * 3 + 1] = y; p.at[n * 3 + 2] = z; };
const clear = (p: Pose) => { p.up = p.fwd = p.side = p.rear = p.roll = p.yaw = p.tail = p.tailYaw = p.cl = p.cr = p.pluck = 0; p.puff = p.wide = 1; p.w.fill(0); };

interface Foot { now: THREE.Vector3; from: THREE.Vector3; q: number; sec: number; group: number; wait: number; up: number; home: THREE.Vector3 }
const STRANDS = 150;
let SOFT: THREE.DataTexture | null = null;
const softTex = (): THREE.DataTexture => { if (SOFT) return SOFT; const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = Math.round(255 * ramp(1, 0, Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1)) ** 1.6); } SOFT = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); SOFT.magFilter = SOFT.minFilter = THREE.LinearFilter; SOFT.needsUpdate = true; return SOFT; };
const FING = ['index', 'middle', 'ring', 'pinky'];

function spiderGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, box = root.parent!, live: Live = doll.live, made = build(fig); live.uRimK.value = 0.12;
  const bones = Array.from({ length: BONES }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  const mats = [SHELL, CHITIN, SEAM, SILK].map((l) => (l === SEAM ? calmSeam(paint(l, live)) : paint(l, live))), veilM = silky(paint({ ...SILK, freq: 40, bump: 0.2 }, live), 0.42, 0.8);
  const skinned = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => { const o = new THREE.SkinnedMesh(g, m); o.bind(skel, new THREE.Matrix4()); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; box.add(o); return o; };
  const solid = skinned(made.solid, mats), veil = skinned(made.veil, veilM);
  const sheets = made.cloth.map((c, i) => { const m = silky(paint({ ...SILK, freq: 40, bump: 0.2 }, live), c.len, i ? 0.5 : 0.8), k = new Cloth(c, m); k.mesh.receiveShadow = false; box.add(k.mesh); return { k, m }; });
  const add = (c: number, op: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0), threadM = add(0xffffff, 1), threads = new THREE.InstancedMesh(cyl, threadM, STRANDS); threads.frustumCulled = false; threads.renderOrder = 5; threads.count = 0; threads.setColorAt(0, new THREE.Color(1, 1, 1)); root.add(threads);
  const webM = add(0xffd48a, 1), web = new THREE.Mesh(made.web, webM); web.frustumCulled = false; web.visible = false; web.renderOrder = 5; root.add(web);
  const glowM = new THREE.SpriteMaterial({ map: softTex(), color: GOLD, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), glow = new THREE.Sprite(glowM); glow.visible = false; glow.renderOrder = 5; root.add(glow);
  const ringG = new THREE.RingGeometry(0.9, 1, 64).rotateX(-PI / 2), ringM = add(GOLD, 1), ring = new THREE.Mesh(ringG, ringM); ring.visible = false; ring.renderOrder = 5; ring.position.y = 0.03; root.add(ring);
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const m of [...mats, veilM, threadM, webM, glowM, ringM]) m.dispose(); for (const s of sheets) { s.m.dispose(); s.k.dispose(); } cyl.dispose(); ringG.dispose(); threads.dispose(); skel.dispose(); solid.removeFromParent(); veil.removeFromParent(); });
  // 손가락
  const fing: Array<{ b: THREE.Bone; q: THREE.Quaternion; a: number; left: boolean; n: number }> = []; for (const s of ['l', 'r']) { FING.forEach((n, f) => [38, 46, 30].forEach((a, j) => { const i = fig.names.indexOf(`${n}_0${j + 1}_${s}`); if (i >= 0) fing.push({ b: doll.bones[i], q: doll.bones[i].quaternion.clone(), a: a * PI / 180, left: s === 'l', n: f }); })); [20, 16, 22].forEach((a, j) => { const i = fig.names.indexOf(`thumb_0${j + 1}_${s}`); if (i >= 0) fing.push({ b: doll.bones[i], q: doll.bones[i].quaternion.clone(), a: a * PI / 180, left: s === 'l', n: 4 }); }); }
  const id = (n: string) => doll.bones[fig.id(n)], pel = id('pelvis'), head = id('Head'), headInv = fig.inv[fig.id('Head')], tipL = FING.map((n) => id(`${n}_03_l`)), tipR = FING.map((n) => id(`${n}_03_r`)), handL = id('hand_l'), handR = id('hand_r'), chest = id('spine_03');
  let front = 0; for (const q of fig.skin) for (let i = 0; i < q.pos.length; i += 3) if (Math.abs(q.pos[i]) < 0.1 && Math.abs(q.pos[i + 1] - fig.at('spine_03').y - 0.06) < 0.1) front = Math.max(front, q.pos[i + 2]);
  const chestInv = fig.inv[fig.id('spine_03')], ca: P3 = [0, fig.at('spine_02').y, front - 0.11], cb: P3 = [0, fig.at('neck_01').y - 0.11, front - 0.12];
  const caps: Capsule[] = [0, 1, 2, 3, 4].map((i) => ({ a: V(), b: V(), r: [0.155, 0.075, 0.07, 0.07, 0.2][i] })), capB: Array<[THREE.Bone, THREE.Bone]> = [[id('spine_02'), id('neck_01')], [id('neck_01'), head], [id('upperarm_l'), id('lowerarm_l')], [id('upperarm_r'), id('lowerarm_r')]], capR = [0.155, 0.075, 0.07, 0.07, 0.2];
  // 몸 상태: 목표(G)를 좇는 값(P)
  const mk = (): Pose => ({ up: 0, fwd: 0, side: 0, rear: 0, roll: 0, yaw: 0, tail: 0, tailYaw: 0, puff: 1, w: new Float32Array(8), at: new Float32Array(24), cl: 0, cr: 0, pluck: 0, wide: 1 }), G = mk(), P = mk(), NUM = ['up', 'fwd', 'side', 'rear', 'roll', 'yaw', 'tail', 'tailYaw', 'puff', 'cl', 'cr', 'pluck', 'wide'] as const;
  const feet: Foot[] = Array.from({ length: 8 }, (_, n) => { const i = n % 4, e = n < 4 ? 1 : -1, h = HOME[i]; return { now: V(), from: V(), q: 1, sec: 0.2, group: (i + (e > 0 ? 0 : 1)) % 2, wait: 0, up: 0, home: new THREE.Vector3(h[0] * e, 0, h[2]) }; });
  const v1 = V(), v2 = V(), v3 = V(), hip = V(), foot = V(), ank = V(), knee = V(), dir = V(), out = V(), hd = V(), N = V(), X = V(), Y = V(), Z = V(), fw = V(), rt = V(), vel = V(), was = V(), D = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), rootInv = new THREE.Matrix4(), q1 = new THREE.Quaternion(), qa = new THREE.Quaternion(), headY = fig.at('Head').y + 0.1, eul = new THREE.Euler(), col = new THREE.Color(), wind = V();
  const tail = { a: 0, av: 0, y: 0, yv: 0 }, body = { p: 0, pv: 0, r: 0, rv: 0 }, wasV = V(); let first = true, clock = Math.random() * 20, turn = 0, nTh = 0, tap = 3, tapN = 0, tapAt = 9, look = 0, lookGo = 0, lookIn = 2;
  const local = (b: THREE.Bone, o: THREE.Vector3) => o.setFromMatrixPosition(b.matrixWorld).applyMatrix4(rootInv);
  /** 마디 하나: 뿌리 A 에서 B 로. 등 쪽은 N 으로 정한다 */
  const seg = (n: number, A: THREE.Vector3, B: THREE.Vector3, len: number) => { Y.subVectors(B, A); const l = Y.length() || 1e-6; Y.multiplyScalar(1 / l); X.crossVectors(N, Y).normalize(); Z.crossVectors(X, Y); const m = bones[n].matrixWorld; m.makeBasis(X, Y.multiplyScalar(l / len), Z).setPosition(A); m.premultiply(root.matrixWorld); };
  const F: Fx = { t: 0, r: V(), l: V(), chest: V(), tip: Array.from({ length: 8 }, V), finger: Array.from({ length: 8 }, V), a: V(), b: V(), hold: V(),
    strand: (a, b, sag, w, k, wave = 0) => { if (k < 0.02) return; const n = 5; v1.copy(a); for (let i = 1; i <= n && nTh < STRANDS; i++) { const u = i / n; v2.lerpVectors(a, b, u); v2.y -= sag * 4 * u * (1 - u); if (wave) { const s = Math.sin(u * PI) * Math.sin(u * 9 + F.t * 55) * wave; v2.x += s; v2.y += s * 0.7; } Y.subVectors(v2, v1); const l = Y.length() || 1e-6; q1.setFromUnitVectors(v3.set(0, 1, 0), Y.multiplyScalar(1 / l)); M1.compose(v1, q1, v3.set(w, l, w)); threads.setMatrixAt(nTh, M1); threads.setColorAt(nTh, col.setRGB(1.1 * k, 0.66 * k, 0.24 * k)); nTh++; v1.copy(v2); } },
    web: (a, size, k, face) => { web.visible = k > 0.01 && size > 0.01; web.position.copy(a); web.rotation.set(face, 0, F.t * 0.9); web.scale.setScalar(Math.max(1e-3, size)); webM.opacity = Math.min(1, k); },
    glow: (k, size) => { glow.visible = k > 0.01; glow.position.copy(F.chest); glow.scale.setScalar(size); glowM.opacity = Math.min(1, k); },
    ring: (k, size) => { ring.visible = k > 0.01; ring.scale.setScalar(Math.max(1e-3, size)); ringM.opacity = Math.min(1, k); } };
  return (act, at, dead, dt) => {
    clock += dt; const k = root.scale.x, W = act ? WEAVE.get(act) : undefined, alive = dead < 0; root.updateMatrixWorld(true); rootInv.copy(root.matrixWorld).invert();
    fw.set(0, 0, 1).applyQuaternion(root.quaternion).setY(0).normalize(); rt.set(fw.z, 0, -fw.x);
    // 옮겨 간 빠르기 (키에 견준 m/초)
    v1.subVectors(root.position, was).setY(0); const jump = first || v1.length() > 1.2 * k; if (dt > 0) { if (jump) v1.set(0, 0, 0); vel.lerp(v1.multiplyScalar(1 / (dt * k)), 1 - Math.exp(-dt * 12)); } was.copy(root.position); const speed = vel.length(), go = ramp(0.25, 1.2, speed);
    // 1) 몸의 목표: 동작 + 숨 + 걸음
    clear(G); W?.pose?.(at, G); const calm = act || !alive ? 0 : 1 - go, br = alive ? Math.sin(clock * 1.7) : 0;
    if (alive) { G.up += 0.009 * br + 0.012 * Math.sin(clock * 0.43) * calm - 0.035 * go; G.side += 0.022 * Math.sin(clock * 0.37) * calm; G.roll += 0.025 * Math.sin(clock * 0.37 + 0.4) * calm; G.fwd += 0.014 * Math.sin(clock * 0.29 + 1) * calm + 0.03 * go; G.puff += 0.018 * Math.sin(clock * 1.7 - 0.6); G.tail += 0.03 * Math.sin(clock * 0.8) - 0.05 * go; G.tailYaw += 0.05 * Math.sin(clock * 0.51) * calm; G.cl += 0.14 + 0.08 * Math.sin(clock * 0.9); G.cr += 0.14 + 0.08 * Math.sin(clock * 0.8 + 2); if (!act) G.pluck += 0.12; }
    // 걸을 때: 든 발 쪽이 살짝 내려앉고, 두 무리가 바뀔 때마다 몸이 눌렸다 오른다
    let sl = 0, sr = 0, sw = 0; feet.forEach((f, n) => { const h = f.q < 1 ? Math.sin(PI * f.q) : 0; sw = Math.max(sw, h); if (n < 4) sl += h * (n % 4 < 2 ? 1 : -1); else sr += h * (n % 4 < 2 ? 1 : -1); }); G.up += 0.02 * (sw - 0.5) * go; G.roll += 0.02 * (sr - sl) * go; G.yaw += 0.03 * (sl - sr) * go; G.tailYaw += 0.07 * (sr - sl) * go;
    // 빠르기가 바뀌면 몸이 쏠린다 (용수철)
    if (dt > 0) { v1.subVectors(vel, wasV); wasV.copy(vel); const h = Math.min(0.033, dt), af = clamp(v1.dot(fw) / Math.max(dt, 0.008), -14, 14), as = clamp(v1.dot(rt) / Math.max(dt, 0.008), -14, 14); body.pv += ((af * 0.009 - body.p) * 130 - body.pv * 13) * h; body.p += body.pv * h; body.rv += ((as * 0.008 - body.r) * 130 - body.rv * 13) * h; body.r += body.rv * h; }
    G.rear += body.p; G.roll += body.r;
    const e = first ? 1 : 1 - Math.exp(-dt * (act || !alive ? 24 : 9)); for (const n of NUM) P[n] += (G[n] - P[n]) * e; for (let n = 0; n < 8; n++) { const o = n * 3; if (G.w[n] > 0.001) for (let c = 0; c < 3; c++) { if (P.w[n] < 0.01) P.at[o + c] = G.at[o + c]; else P.at[o + c] += (G.at[o + c] - P.at[o + c]) * e; } P.w[n] += (G.w[n] - P.w[n]) * e; }
    // 2) 거미 몸통. 사람 골반은 거기에 박혀 함께 움직인다
    eul.set(-P.rear, P.yaw, P.roll, 'YXZ'); D.makeRotationFromEuler(eul); v1.set(...PIVOT); v2.copy(v1).negate().applyMatrix4(D); D.setPosition(v2.x + v1.x + P.side, v2.y + v1.y + P.up, v2.z + v1.z + P.fwd);
    pel.position.copy(fig.restP[fig.id('pelvis')]); pel.updateWorldMatrix(false, false);
    M1.multiplyMatrices(root.matrixWorld, D).multiply(rootInv).multiply(pel.matrixWorld); M2.copy(pel.parent!.matrixWorld).invert().multiply(M1); M2.decompose(pel.position, pel.quaternion, v3); 
    // 고개: 이따금 까딱 기운다. 얼굴이 없어 고개가 표정이다
    if (alive) { lookIn -= dt; if (lookIn < 0) { lookIn = 1.8 + 3.5 * Math.random(); lookGo = (Math.random() - 0.5) * 0.42; } look += (lookGo * calm - look) * (1 - Math.exp(-dt * 7)); head.quaternion.multiply(q1.setFromAxisAngle(v3.set(0, 0, 1), look)); }
    const ep = P.cl, eq = P.cr; for (const f of fing) f.b.quaternion.copy(f.q).multiply(q1.setFromAxisAngle(v3.set(1, 0, 0), f.a * (f.left ? ep : eq) + P.pluck * 0.42 * Math.sin(clock * (4 + 9 * Math.min(1, P.pluck)) + f.n * 1.5 + (f.left ? 0 : 2)) * (f.n < 4 ? 1 : 0.3)));
    pel.updateMatrixWorld(true);
    bones[BODY].matrixWorld.multiplyMatrices(root.matrixWorld, D); bones[HEAD].matrixWorld.multiplyMatrices(head.matrixWorld, headInv);
    qa.setFromRotationMatrix(M1.extractRotation(bones[HEAD].matrixWorld)).slerp(root.quaternion, 0.75); v1.set(0, headY, 0).applyMatrix4(bones[HEAD].matrixWorld); v2.set(0, headY, 0).multiplyScalar(k).applyQuaternion(qa); bones[WISP].matrixWorld.compose(v1.sub(v2), qa, v3.setScalar(k));
    // 배: 늦게 따라와 흔들린다
    { const h = Math.min(0.033, dt); tail.av += ((P.tail + 0.5 * body.p - tail.a) * 90 - tail.av * 9) * h; tail.a += tail.av * h; tail.yv += ((P.tailYaw - tail.y) * 80 - tail.yv * 9) * h; tail.y += tail.yv * h; eul.set(tail.a, tail.y, 0, 'YXZ'); M1.makeRotationFromEuler(eul).scale(v3.set(P.puff, P.puff, 1 + (P.puff - 1) * 0.6)); v1.set(...STEM); v2.copy(v1).negate().applyMatrix4(M1).add(v1); M1.setPosition(v2); bones[BELLY].matrixWorld.multiplyMatrices(bones[BODY].matrixWorld, M1); }
    // 3) 발: 제자리에서 멀어지면 무리째 들어 옮긴다. 다른 무리가 다 디딘 뒤에만 든다
    const homeOf = (f: Foot, o: THREE.Vector3) => o.copy(root.position).addScaledVector(rt, f.home.x * k * P.wide).addScaledVector(fw, (f.home.z * P.wide + 0.02 * go) * k), sec = clamp(0.5 / Math.max(0.1, speed), 0.13, 0.25), lead = Math.min(0.27, speed * sec * 0.5) * k; if (speed > 0.05) dir.copy(vel).multiplyScalar(1 / speed); else dir.set(0, 0, 0);
    if (jump) for (const f of feet) { homeOf(f, f.now); f.q = 1; f.wait = 0; }
    if (alive && !jump) { const busy = [false, false], far = [0, 0]; for (let n = 0; n < 8; n++) { const f = feet[n]; if (P.w[n] > 0.5) continue; if (f.q < 1 || f.wait > 0) busy[f.group] = true; far[f.group] = Math.max(far[f.group], homeOf(f, v1).sub(f.now).setY(0).length() / k); }
      const lim = speed > 0.2 ? Math.min(0.2, speed * sec * 0.42) : 0.06; for (let c = 0; c < 2; c++) { const g = c ? 1 - turn : turn; if (!busy[0] && !busy[1] && far[g] > lim) { for (let n = 0; n < 8; n++) if (feet[n].group === g) { feet[n].wait = 0.0001 + (n % 4) * 0.012; feet[n].sec = sec; feet[n].up = speed > 0.2 ? 0.13 : 0.075; } turn = 1 - g; break; } }
      // 가만히 있을 때 이따금 앞다리로 땅을 톡톡 짚는다
      tap -= dt; if (tap < 0 && calm > 0.9) { tap = 3.5 + 4 * Math.random(); tapN = [0, 4, 1, 5][Math.floor(Math.random() * 4)]; tapAt = 0; } tapAt += dt; }
    const under = root.position.y;
    for (let n = 0; n < 8; n++) {
      const f = feet[n], i = n % 4, s = n < 4 ? 1 : -1, [l1, l2, l3] = SEG[i], w = P.w[n];
      if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) { f.wait = 0; f.q = 0; f.from.copy(f.now); } }
      if (f.q < 1) { const rest = (1 - f.q) * f.sec - dt; /* 디디는 순간을 지나쳐도 제자리에 떨어지게 음수를 그대로 쓴다 */ f.q = Math.min(1, f.q + dt / f.sec); homeOf(f, v1).addScaledVector(vel, rest * k).addScaledVector(dir, lead); const u = ramp(0, 1, f.q); f.now.lerpVectors(f.from, v1, u); f.now.y = under + Math.sin(PI * Math.pow(f.q, 0.8)) * f.up * k; } else f.now.y = under;
      if (w > 0.6 && alive) { homeOf(f, f.now); f.now.y = under; f.q = 1; }
      foot.copy(f.now).applyMatrix4(rootInv); if (n === tapN && tapAt < 0.9 && calm > 0.5) foot.y += (0.075 * Math.abs(Math.sin(tapAt / 0.9 * PI * 2)) + 0.02 * hump(0, 0.1, 0.8, 0.9, tapAt)) * ramp(0.9, 0.8, tapAt);
      if (w > 0.001) { v2.set(P.at[n * 3], P.at[n * 3 + 1], P.at[n * 3 + 2]); foot.lerp(v2, w); if (alive) foot.y += 0.12 * Math.sin(PI * w) * (v2.y < 0.3 ? 1 : 0.3); }
      F.tip[n].copy(foot); hip.set(HIP[i][0] * s, HIP[i][1], HIP[i][2]).applyMatrix4(D);
      hd.set(foot.x - hip.x, 0, foot.z - hip.z); if (hd.lengthSq() < 0.0025) hd.set(f.home.x, 0, f.home.z); hd.normalize();
      // 발목: 짚은 발은 거의 곧게 서고, 든 발은 뻗은 쪽으로 휜다
      ank.set(-hd.x * 0.3, 0.95, -hd.z * 0.3); if (w > 0.001) { v1.subVectors(hip, foot).normalize(); v1.y += 0.25; if (!alive) v1.set(hd.x * 0.92, 0.32, hd.z * 0.92); ank.lerp(v1.normalize(), w); } ank.normalize().multiplyScalar(l3).add(foot);
      dir.subVectors(ank, hip); const far = dir.length(), d = clamp(far, Math.abs(l2 - l1) + 0.02, (l1 + l2) * 0.997); dir.normalize(); out.set(hd.x * 0.22, 1, hd.z * 0.22); out.addScaledVector(dir, -out.dot(dir)); if (out.lengthSq() < 1e-5) out.copy(hd); out.normalize();
      const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); knee.copy(hip).addScaledVector(dir, l1 * c).addScaledVector(out, l1 * Math.sqrt(1 - c * c)); if (far > d) ank.copy(hip).addScaledVector(dir, d); N.crossVectors(dir, out).normalize();
      seg(n * 3, hip, knee, l1); seg(n * 3 + 1, knee, ank, Math.max(0.05, l2)); seg(n * 3 + 2, ank, foot, l3);
      if (speed > 0.05) dir.copy(vel).multiplyScalar(1 / speed); else dir.set(0, 0, 0);
    }
    // 4) 실 자락
    if (dt > 0) { for (let i = 0; i < 4; i++) { caps[i].a.setFromMatrixPosition(capB[i][0].matrixWorld); caps[i].b.setFromMatrixPosition(capB[i][1].matrixWorld); caps[i].r = capR[i] * k; } M1.multiplyMatrices(chest.matrixWorld, chestInv); caps[0].a.set(...ca).applyMatrix4(M1); caps[0].b.set(...cb).applyMatrix4(M1); caps[4].a.set(0, 0.9, -0.5).applyMatrix4(bones[BELLY].matrixWorld); caps[4].b.set(0, 0.98, -0.82).applyMatrix4(bones[BELLY].matrixWorld); caps[4].r = capR[4] * k; wind.copy(fw).multiplyScalar(-(1.1 + speed * 0.95)); const m = bones[HEAD].matrixWorld; for (let i = 0; i < sheets.length; i++) { if (jump) sheets[i].k.reset(); sheets[i].k.step(m, k, dt, clock + i, caps, wind); } }
    // 5) 손끝의 실
    nTh = 0; web.visible = glow.visible = ring.visible = false; F.t = clock;
    if (W?.fx && alive) { local(handR, F.r); local(handL, F.l); local(chest, F.chest); for (let i = 0; i < 4; i++) { local(tipL[i], F.finger[i]); local(tipR[i], F.finger[i + 4]); } W.fx(at, F); }
    threads.count = nTh; threads.visible = nTh > 0; if (nTh) { threads.instanceMatrix.needsUpdate = true; threads.instanceColor!.needsUpdate = true; }
    first = false;
  };
}

/* ───────────── 동작 ───────────── */
/** 두 팔을 똑같이: 왼팔 기준으로 적는다 */
const both = (u: P3, lo: P3, h: P3 = [0, 0, 0]): Record<string, P3> => ({ upperarm_l: u, upperarm_r: [u[0], -u[1], -u[2]], lowerarm_l: lo, lowerarm_r: [lo[0], -lo[1], -lo[2]], hand_l: h, hand_r: [h[0], -h[1], -h[2]] });
const mix3 = (a: P3, ka: number, b: P3, kb: number, c: P3 = [0, 0, 0], kc = 0): P3 => [a[0] * ka + b[0] * kb + c[0] * kc, a[1] * ka + b[1] * kb + c[1] * kc, a[2] * ka + b[2] * kb + c[2] * kc];

export const sillaMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'idle', stride: 2, gear: spiderGear,
  // 나아갈 때: 윗몸을 앞으로 내밀고 팔은 뒤로 흘린다
  gait: (ph) => { const s = Math.sin(ph * TAU); return { bend: { spine_01: [0.07, 0, 0.012 * s], spine_02: [0.09, 0.03 * s, 0], spine_03: [0.05, 0.03 * s, 0], Head: [-0.12, -0.04 * s, 0], upperarm_l: [0.28 + 0.05 * s, 0, 0.1], upperarm_r: [0.28 - 0.05 * s, 0, -0.1] } }; },
  attacks: [
    // 오른손 튕기기: 손을 어깨 너머로 감아올렸다가 손목을 꺾어 실을 쏘아 보낸다
    weave({ whole: true, keys: [[0, 'idle', 0], [0.95, 'idle', 0.6]], hit: 0.3, heat: (t) => 1 + 1.8 * bell(0.31, 0.12, t),
      bend: (t) => { const a = hump(0, 0.19, 0.22, 0.31, t), b = hump(0.21, 0.31, 0.46, 0.92, t); return { spine_02: [-0.07 * a + 0.09 * b, -0.18 * a + 0.2 * b, 0], spine_03: [-0.06 * a + 0.07 * b, -0.2 * a + 0.22 * b, 0], Head: [-0.04 * b, 0.32 * a - 0.34 * b, 0.08 * a], upperarm_r: mix3([-0.9, 0.2, -0.85], a, [-1.45, 0.1, -0.12], b), lowerarm_r: mix3([-1.75, 0.2, 0], a, [-0.12, 0, 0], b), hand_r: mix3([-0.75, 0, 0], a, [0.45 - 0.9 * ramp(0.4, 0.62, t), 0, 0], b), upperarm_l: mix3([-0.55, 0, 0.2], a, [0.2, 0, 0.45], b), lowerarm_l: mix3([-1.0, 0, 0], a, [-0.7, 0, 0], b) }; } },
    { pose: (t, p) => { const a = hump(0, 0.19, 0.22, 0.32, t), b = hump(0.21, 0.31, 0.46, 0.9, t); p.rear = 0.13 * a - 0.07 * b; p.up = 0.03 * a - 0.02 * b; p.fwd = -0.05 * a + 0.09 * b; p.yaw = -0.08 * a + 0.09 * b; p.tail = -0.12 * a + 0.12 * b; p.cr = 0.5 * a - 0.35 * b; lift(p, 0, false, hump(0.02, 0.18, 0.26, 0.42, t), 0.27, 0.42, 0.66); },
      fx: (t, x) => { const go = ramp(0.25, 0.33, t), k = go * ramp(0.62, 0.36, t); for (let i = 0; i < 3; i++) { x.a.copy(x.finger[4 + i]); x.b.copy(x.a).add(X0.set((i - 1) * 0.09, -0.05 + 0.03 * i, 1.55 * go + 0.1)); x.strand(x.a, x.b, 0.05 * (1 - go) - 0.03 * i, 0.0075, k * (i === 1 ? 1.2 : 0.8), 0.045 * (1 - 0.6 * go)); } } }),
    // 왼손 휘감기: 왼손을 가슴 앞으로 끌어당겼다가 바깥으로 활처럼 훑어 실을 뿌린다
    weave({ whole: true, keys: [[0, 'idle', 0.6], [0.95, 'idle', 1.2]], hit: 0.3, heat: (t) => 1 + 1.8 * bell(0.31, 0.12, t),
      bend: (t) => { const a = hump(0, 0.18, 0.22, 0.32, t), b = hump(0.21, 0.32, 0.46, 0.92, t); return { spine_02: [0.05 * a, -0.2 * a + 0.12 * b, 0.05 * a], spine_03: [0.05 * a - 0.03 * b, -0.2 * a + 0.16 * b, 0], Head: [0, 0.24 * a - 0.22 * b, -0.1 * a], upperarm_l: mix3([-0.95, -0.55, 0.15], a, [-1.35, 0.1, 0.35], b), lowerarm_l: mix3([-1.35, -0.95, 0], a, [-0.15, 0.1, 0], b), hand_l: mix3([0.55, 0, 0], a, [-0.4 + 0.8 * ramp(0.4, 0.62, t), 0, 0], b), upperarm_r: mix3([-0.35, 0, -0.2], a, [-0.45, 0, -0.35], b), lowerarm_r: mix3([-0.9, 0, 0], a, [-1.1, 0, 0], b) }; } },
    { pose: (t, p) => { const a = hump(0, 0.18, 0.22, 0.32, t), b = hump(0.21, 0.31, 0.46, 0.9, t); p.rear = 0.08 * a - 0.05 * b; p.up = -0.03 * a + 0.02 * b; p.fwd = -0.04 * a + 0.08 * b; p.yaw = -0.12 * a + 0.1 * b; p.roll = 0.04 * a - 0.04 * b; p.tailYaw = 0.12 * a - 0.12 * b; p.cl = 0.6 * a - 0.35 * b; lift(p, 0, true, hump(0.02, 0.18, 0.26, 0.42, t), 0.3, 0.38, 0.68); },
      fx: (t, x) => { const go = ramp(0.25, 0.33, t), k = go * ramp(0.62, 0.36, t); for (let i = 0; i < 3; i++) { x.a.copy(x.finger[i]); x.b.copy(x.a).add(X0.set((1 - i) * 0.1, -0.04, 1.5 * go + 0.1)); x.strand(x.a, x.b, 0.06 * (i - 1), 0.0075, k * (i === 1 ? 1.2 : 0.8), 0.045 * (1 - 0.6 * go)); } } }),
  ],
  casts: {
    // 거미줄 투척: 뒷다리로 일어서 앞다리 넷을 쳐들고 머리 위에서 거미줄을 벌린 뒤(0.28초), 온몸으로 내리꽂듯 두 손으로 던진다
    sl_webThrow: weave({ whole: true, keys: [[0, 'idle', 0], [1.3, 'idle', 0.8]], heat: (t) => 1 + 2 * hump(0.05, 0.27, 0.45, 1.0, t),
      bend: (t) => { const a = hump(0, 0.25, 0.29, 0.45, t), b = hump(0.28, 0.45, 0.62, 1.25, t); return { spine_01: [0.1 * a + 0.06 * b, 0, 0], spine_02: [-0.06 * a + 0.12 * b, 0, 0], spine_03: [-0.1 * a + 0.1 * b, 0, 0], Head: [0.2 * a - 0.16 * b, 0, 0], clavicle_l: [0, 0, 0.16 * a], clavicle_r: [0, 0, -0.16 * a], ...both(mix3([-2.0, 0, 0.22], a, [-1.3, 0, 0.16], b), mix3([-0.55, 0, 0], a, [-0.05, 0, 0], b), mix3([-0.5, 0, 0], a, [0.35, 0, 0], b)) }; } },
    { pose: (t, p) => { const a = hump(0, 0.24, 0.3, 0.48, t), b = hump(0.3, 0.46, 0.62, 1.2, t); p.rear = 0.42 * a - 0.09 * b; p.up = 0.1 * a - 0.06 * b; p.fwd = -0.08 * a + 0.13 * b; p.tail = 0.3 * a - 0.15 * b; p.cl = p.cr = 0.3 * a - 0.2 * b; const w = hump(0, 0.2, 0.31, 0.5, t), w1 = hump(0.03, 0.2, 0.28, 0.45, t); for (const l of [true, false]) { lift(p, 0, l, w, 0.36, 1.28 - 0.7 * b, 0.62 + 0.25 * b); lift(p, 1, l, w1, 0.62, 0.72 - 0.4 * b, 0.42); } },
      fx: (t, x) => { const g = ramp(0.04, 0.26, t), fly = ramp(0.29, 0.62, t); x.a.addVectors(x.l, x.r).multiplyScalar(0.5); x.a.y += 0.12; x.a.z += 0.06; if (t < 0.31) x.hold.copy(x.a); else { x.a.copy(x.hold); x.a.z += 1.9 * fly; x.a.y -= 0.85 * fly * fly; } x.web(x.a, (0.08 + 0.28 * g) * (1 + 1.4 * fly), 1.2 * g * ramp(0.66, 0.46, t), -0.25 - 0.95 * fly); if (t < 0.31) for (let i = 0; i < 8; i++) x.strand(x.finger[i], x.a, 0.01, 0.004, 0.8 * g); else for (let i = 0; i < 8; i += 2) x.strand(x.finger[i], x.a, -0.05, 0.005, ramp(0.52, 0.34, t)); } }),
    // 번개 그물: 두 팔을 벌려 앞다리 끝까지 실을 매고, 손가락으로 차례차례 뜯는다. 뜯을 때마다 이음매가 번쩍인다
    mech_silla: weave({ whole: true, keys: [[0, 'idle', 0], [1.35, 'idle', 0.9]], heat: (t) => 1 + 2.6 * hump(0.08, 0.3, 0.9, 1.3, t) * (0.55 + 0.45 * Math.abs(Math.sin(t * 13))),
      bend: (t) => { const o = hump(0, 0.28, 0.95, 1.33, t), p = Math.sin(t * 13) * hump(0.25, 0.4, 0.85, 1.05, t); return { spine_02: [-0.1 * o, 0.05 * p, 0], spine_03: [-0.13 * o, 0.05 * p, 0], Head: [0.2 * o, -0.06 * p, 0.12 * o], clavicle_l: [0, 0, 0.1 * o], clavicle_r: [0, 0, -0.1 * o], upperarm_l: [-0.42 * o, 0.1 * o, (1.12 + 0.1 * p) * o], upperarm_r: [-0.42 * o, -0.1 * o, (-1.12 + 0.1 * p) * o], lowerarm_l: [-0.42 * o, 0, 0.12 * p], lowerarm_r: [-0.42 * o, 0, 0.12 * p], hand_l: [0.4 * o + 0.25 * p, 0, 0], hand_r: [0.4 * o - 0.25 * p, 0, 0] }; } },
    { pose: (t, p) => { const d = hump(0, 0.16, 0.2, 0.42, t), o = hump(0.12, 0.36, 0.95, 1.3, t); p.up = -0.08 * d + 0.07 * o; p.rear = 0.1 * o; p.tail = 0.16 * o; p.pluck = 1.1 * o; p.wide = 1 + 0.07 * o; p.puff = 1 + 0.05 * o * Math.abs(Math.sin(t * 13)); const w = hump(0.05, 0.3, 0.95, 1.25, t); for (const l of [true, false]) lift(p, 0, l, w, 0.52, 0.5 + 0.03 * Math.sin(t * 13 + (l ? 0 : PI)), 0.6); },
      fx: (t, x) => { const o = hump(0.14, 0.36, 0.98, 1.28, t), pl = 0.02 + 0.03 * Math.abs(Math.sin(t * 13)); for (let i = 0; i < 4; i++) { const f = 0.55 + 0.75 * Math.max(0, Math.sin(t * 13 - i * 0.8)); x.strand(x.finger[i], x.tip[i > 1 ? 1 : 0], 0.02 + i * 0.012, 0.0048, o * f, pl); x.strand(x.finger[4 + i], x.tip[i > 1 ? 5 : 4], 0.02 + i * 0.012, 0.0048, o * f, pl); if (i < 3) x.strand(x.finger[i], x.finger[4 + i], 0.1 + 0.05 * i, 0.004, 0.75 * o * f, pl); } x.glow(0.35 * o * (0.6 + 0.4 * Math.sin(t * 26)), 0.9); } }),
    // 고치 감싸기: 두 손과 앞다리가 번갈아 돌며 앞에서 실타래를 감는다
    sl_cocoonWrap: weave({ whole: true, keys: [[0, 'idle', 0], [1.35, 'idle', 0.9]], heat: (t) => 1 + 1.7 * hump(0.1, 0.3, 0.9, 1.3, t),
      bend: (t) => { const o = hump(0, 0.22, 0.98, 1.33, t), a = t * 12, s = Math.sin(a) * o, c = Math.cos(a) * o, up: P3 = [-0.62 * o, -0.1 * o, 0.14 * o]; return { spine_02: [0.1 * o, 0.07 * s, 0.03 * c], spine_03: [0.08 * o, 0.07 * s, 0], Head: [0.1 * o, -0.08 * s, 0.06 * c], upperarm_l: [up[0] - 0.2 * s, up[1], up[2] + 0.18 * c], upperarm_r: [up[0] + 0.2 * s, -up[1], -up[2] + 0.18 * c], lowerarm_l: [-0.85 * o + 0.24 * c, -0.45 * o, 0], lowerarm_r: [-0.85 * o - 0.24 * c, 0.45 * o, 0], hand_l: [0.3 * s, 0, 0], hand_r: [-0.3 * s, 0, 0] }; } },
    { pose: (t, p) => { const o = hump(0.02, 0.26, 0.96, 1.28, t), a = t * 12; p.rear = 0.2 * o; p.up = 0.02 * o + 0.012 * Math.sin(a * 2) * o; p.tail = 0.18 * o; p.yaw = 0.05 * Math.sin(a) * o; p.tailYaw = -0.12 * Math.sin(a) * o; p.pluck = 0.7 * o; p.cl = p.cr = 0.25 * o; for (const l of [true, false]) { const q = a + (l ? 0 : PI); lift(p, 0, l, hump(0, 0.24, 0.98, 1.24, t), 0.19 + 0.09 * Math.cos(q), 0.98 + 0.14 * Math.sin(q), 0.72 + 0.07 * Math.cos(q)); } },
      fx: (t, x) => { const o = hump(0.12, 0.34, 0.92, 1.2, t), n = 16, grow = ramp(0.1, 0.9, t); x.a.addVectors(x.l, x.r).multiplyScalar(0.5); x.a.z += 0.14; x.a.y -= 0.03; x.hold.copy(x.a); for (const i of [0, 1]) { x.strand(x.finger[i], x.hold, 0, 0.0045, o); x.strand(x.finger[4 + i], x.hold, 0, 0.0045, o); } x.strand(x.tip[0], x.hold, 0.02, 0.0045, o * 0.8); x.strand(x.tip[4], x.hold, 0.02, 0.0045, o * 0.8);
        // 앞에서 감기는 작은 실꾸리
        const pt = (j: number, v: THREE.Vector3) => { const u = j / n, r = 0.105 * grow * Math.sqrt(Math.max(0.03, Math.sin(PI * clamp(u, 0, 1)))), a = u * TAU * 3 + t * 14; v.set(x.hold.x + Math.cos(a) * r, x.hold.y + (u - 0.5) * 0.3 * grow, x.hold.z + Math.sin(a) * r); }; for (let j = 0; j < n; j++) { pt(j, x.a); pt(j + 1, x.b); x.strand(x.a, x.b, 0, 0.0055, o * 0.9); } } }),
    // 전 군체 동기화: 다리를 벌려 낮게 웅크렸다가(0.55초) 여덟 다리를 끝까지 펴 솟구치며 두 팔을 활짝 벌린다. 실이 사방으로 터지고 금빛이 몸에서 고동친다
    ult: weave({ whole: true, keys: [[0, 'idle', 0], [2.7, 'idle', 1.6]], heat: (t) => 1 + 1.2 * ramp(0, 0.6, t) * ramp(2.7, 2.2, t) + 3.4 * hump(0.6, 0.85, 1.0, 2.5, t) + 1.4 * bell(1.35, 0.12, t) + 1.4 * bell(1.8, 0.14, t),
      bend: (t) => { const c = hump(0, 0.45, 0.6, 0.82, t), o = hump(0.6, 0.86, 1.95, 2.65, t), b = Math.sin((t - 0.8) * 5) * o; return { spine_01: [0.2 * c - 0.05 * o, 0, 0], spine_02: [0.26 * c - 0.16 * o - 0.02 * b, 0, 0], spine_03: [0.26 * c - 0.2 * o - 0.02 * b, 0, 0], neck_01: [0.15 * c - 0.1 * o, 0, 0], Head: [0.3 * c - 0.24 * o, 0, 0], clavicle_l: [0, 0, 0.2 * o], clavicle_r: [0, 0, -0.2 * o], ...both(mix3([-0.95, -0.35, 0.1], c, [-0.12, 0, 1.6 + 0.05 * b], o), mix3([-1.5, -0.7, 0], c, [-0.1, 0, 0.42 + 0.08 * b], o), mix3([0.4, 0, 0], c, [-0.35, 0, 0.1], o)) }; } },
    { pose: (t, p) => { const c = hump(0, 0.45, 0.6, 0.78, t), o = hump(0.6, 0.84, 1.95, 2.6, t), over = bell(0.86, 0.09, t); p.up = -0.24 * c + 0.33 * o + 0.05 * over + 0.008 * Math.sin(t * 40) * o * ramp(1.3, 0.9, t); p.rear = -0.06 * c + 0.12 * o; p.tail = -0.12 * c + 0.3 * o; p.wide = 1 + 0.12 * c - 0.12 * o; p.cl = p.cr = 0.8 * c - 0.35 * o; p.pluck = 0.35 * o; p.puff = 1 + 0.05 * c + 0.05 * (bell(0.86, 0.1, t) + bell(1.35, 0.12, t) + bell(1.8, 0.12, t)); },
      fx: (t, x) => { const go = ramp(0.66, 1.0, t), k = ramp(0.64, 0.72, t) * ramp(2.4, 1.7, t); x.hold.copy(x.chest); x.hold.y -= 0.12; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + 0.2 * Math.sin(i * 5), up = 0.55 * Math.sin(i * 2.3) + 0.2, l = (1.05 + 0.4 * rnd(i)) * go; x.a.set(x.hold.x + Math.sin(a) * 0.1, x.hold.y, x.hold.z + Math.cos(a) * 0.1); x.b.set(x.hold.x + Math.sin(a) * l, x.hold.y + up * l, x.hold.z + Math.cos(a) * l); x.strand(x.a, x.b, -0.06 + 0.12 * ramp(0.9, 2.2, t), 0.0062, k * (0.55 + 0.45 * Math.sin(t * 14 - i)), 0.02); } for (let i = 0; i < 8; i++) x.strand(x.finger[i], x.b.copy(x.finger[i]).add(X0.set((i < 4 ? 1 : -1) * 0.45 * go, 0.5 * go + 0.08 * (i % 4), 0.1 * (i % 4 - 1.5))), 0, 0.005, k, 0.015);
        x.glow(0.5 * ramp(0.1, 0.6, t) * ramp(0.8, 0.7, t) + 0.95 * hump(0.66, 0.8, 0.95, 1.8, t) + 0.4 * bell(1.35, 0.1, t) + 0.4 * bell(1.8, 0.12, t), 0.9 + 0.9 * go); const q = t < 1.25 ? (t - 0.7) / 0.55 : t < 1.7 ? (t - 1.27) / 0.5 : (t - 1.72) / 0.5; if (q > 0 && q < 1) x.ring(0.75 * (1 - q) ** 1.3, 0.3 + 1.3 * Math.sqrt(q)); } }),
  },
  // 쓰러짐: 움찔 치솟았다가 한쪽 다리부터 힘이 풀려 배가 땅에 닿고, 다리가 하나씩 안으로 오그라든다. 윗몸은 앞으로 접혀 고개를 떨군다
  death: weave({ whole: true, keys: [[0, 'idle', 0], [2.2, 'idle', 0.8]], heat: (t) => 0.04 + 1.8 * ramp(1.1, 0.15, t),
    bend: (t) => { const s = hump(0, 0.13, 0.22, 0.6, t), f = ramp(0.4, 1.3, t), l = ramp(0.9, 1.75, t); return { spine_01: [0.14 * f + 0.08 * l, 0, 0.1 * f], spine_02: [-0.18 * s + 0.16 * f + 0.1 * l, 0.1 * s, 0.1 * f], spine_03: [-0.18 * s + 0.14 * f + 0.08 * l, 0.1 * f, 0.06 * f], neck_01: [0.14 * f, 0, 0], Head: [-0.28 * s + 0.2 * f + 0.14 * l, 0, 0.2 * f], upperarm_l: mix3([-0.55, 0, 0.6], s, [-0.4, -0.1, 0.22], f), upperarm_r: mix3([-0.4, 0, -0.7], s, [-0.2, 0, -0.38], f), lowerarm_l: mix3([-0.8, 0, 0], s, [-0.45, -0.4, 0], f), lowerarm_r: mix3([-1.0, 0, 0], s, [-0.25, 0.35, 0], f), hand_l: [0.5 * f, 0, 0], hand_r: [0.5 * f, 0, 0] }; } },
  { pose: (t, p) => { const s = hump(0, 0.12, 0.2, 0.5, t), f = ramp(0.22, 1.12, t), drop = f * f; p.up = 0.08 * s - 0.6 * drop + 0.022 * bell(1.22, 0.08, t); p.rear = 0.22 * s - 0.05 * f; p.roll = -0.1 * hump(0.2, 0.55, 0.7, 1.25, t) + 0.07 * f; p.fwd = -0.05 * s; p.tail = 0.22 * s + 0.1 * f; p.puff = 1 - 0.07 * f; p.cl = p.cr = 0.3 * s + 0.5 * f; for (let n = 0; n < 8; n++) { const i = n % 4, left = n < 4, d = 0.3 + 0.08 * ((i * 3 + (left ? 0 : 2)) % 5), w = ramp(d, d + 0.95, t), cu = ramp(d + 0.4, d + 1.2, t), tr = 0.012 * Math.sin(t * 38 + n * 2) * hump(0.4, 0.7, 1.0, 1.7, t); lift(p, i, left, w, [0.25, 0.4, 0.4, 0.27][i] - 0.08 * cu + tr, 0.02 + 0.09 * cu * (i % 2 ? 0.5 : 1), [0.46, 0.13, -0.24, -0.6][i] * (1 - 0.16 * cu)); } } }),
};
const X0 = V();
/** 귀환 자세 (home.ts): 발을 모아 서며 두 손으로 실을 머리 위까지 감아올리고, 고치가 닫히면 몸을 웅크린다 */
export const sillaHome: Act = weave({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 2.4 * ramp(0.4, 2.6, t),
  bend: (t) => { const o = hump(0, 0.6, 2.7, 3.5, t), c = ramp(2.7, 3.6, t), a = t * 6.5, s = Math.sin(a) * o, q = Math.cos(a) * o, h = ramp(0.3, 2.6, t) * o; return { spine_01: [0.14 * c, 0, 0], spine_02: [-0.05 * o + 0.18 * c, 0.09 * s, 0.03 * q], spine_03: [-0.05 * o + 0.18 * c, 0.09 * s, 0], Head: [-0.1 * h + 0.34 * c, -0.08 * s, 0.05 * q], ...both([-0.7 * o - 1.35 * h - 0.85 * c, -0.3 * c, 0.5 * o + 0.05 * c], [-0.8 * o + 0.15 * h - 1.75 * c, -0.75 * c, 0]), upperarm_l: [-0.7 * o - 1.35 * h - 0.3 * s - 0.85 * c, -0.3 * c, 0.5 * o + 0.22 * q + 0.05 * c], upperarm_r: [-0.7 * o - 1.35 * h + 0.3 * s - 0.85 * c, 0.3 * c, -0.5 * o + 0.22 * q - 0.05 * c] }; } },
{ pose: (t, p) => { const g = ramp(0.1, 1.2, t), c = ramp(2.6, 3.6, t), a = t * 6.5, o = hump(0.3, 0.9, 2.4, 3.2, t); p.wide = 1 - 0.3 * g - 0.16 * c; p.up = 0.1 * g - 0.16 * c + 0.01 * Math.sin(a * 2) * o; p.tail = -0.75 * g - 0.2 * c; p.puff = 1 - 0.08 * g; p.yaw = 0.05 * Math.sin(a) * o; p.pluck = 0.6 * o; for (const l of [true, false]) { const q = a + (l ? 0 : PI); lift(p, 0, l, o, 0.24 + 0.07 * Math.cos(q), 0.95 + 0.16 * Math.sin(q), 0.42 + 0.06 * Math.cos(q)); } },
  fx: (t, x) => { const o = hump(0.4, 0.9, 2.5, 3.2, t); for (let i = 0; i < 4; i++) { const a = t * 6.5 + i * 1.6, y = 0.1 + 1.6 * fr(t * 0.33 + i * 0.25), r = 0.62 * Math.sqrt(Math.max(0.05, Math.sin(PI * clamp(y / 1.95, 0, 1)))); x.b.set(Math.sin(a) * r, y, Math.cos(a) * r); x.strand(i % 2 ? x.finger[i] : x.finger[4 + i], x.b, 0.03, 0.005, o * 0.9); if (i < 2) { x.b.y *= 0.6; x.strand(x.tip[i * 4], x.b, 0.02, 0.005, o * 0.8); } } } });
