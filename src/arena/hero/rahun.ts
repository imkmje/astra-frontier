/**
 * 라훈: 하늘 배 사이를 뛰어다니는 젊은 전령. 마르고 다리가 길다. 바람에 흐트러진 짙은 머리에 새김무늬를 판 구리 머리띠, 그을린 얼굴에 짧은 수염과 이를 보이는 웃음.
 * 목에는 헤진 적갈색 목도리(두 가닥이 뒤로 길게 날린다), 어깨에는 크림빛 숄, 두 어깨에 두드려 편 구리 견갑, 소매 없는 가죽 조끼와 비스듬한 가방끈에 푸른 구리 고리.
 * 제 키보다 긴 창은 몸에 굽지 않고 따로 움직인다 (pikeGear). 번개와 질주의 줄기는 rahunfx.ts 가 그린다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { faceOf } from './face';
import { path } from './grit';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { bristles, manFace, OCT, slab, stubble } from './ironclad';
import { Kit, PI, tuft } from './kit';
import { carve, crease, fineBrows, hairline, hugOf, hump, itemsOf, lockGeo, mix, parted, rnd, scalp, skullOf, smile, softNose, spot, squat, stick, younger, type P3 } from './lady';
import { swing, trunk, type Beat } from './limbs';
import { band } from './mantle';
import { paint } from './paint';
import type { Shape } from './physique';
import { play, poleGear, REST } from './pole';
import { dye, once } from './props';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 마르고 다리가 길다. 어깨는 넓지만 허리가 가늘다 */
export const rahunShape: Shape = { clavicle: [1.02, 0.98], neck_01: [1.04, 0.96], pelvis: [1, 0.93], spine_01: [1.01, 0.9], spine_02: [1.01, 0.93], spine_03: [1.02, 0.98, 0.97], upperarm: [1.03, 1.0], lowerarm: [1.06, 1.0], hand: [1.04, 1.0], thigh: [1.09, 0.95], calf: [1.12, 0.95], foot: [1.04, 1.0], Head: [1, 0.98] };

/* ───────────── 얼굴 ───────────── */
/** 스물 몇: 곧은 콧대, 또렷한 턱, 솟은 볼, 이를 보이는 웃음 */
const face = () => carve((p, g, fr, lip, low) => {
  parted(0.0046, 0.0225)(p, g, fr, lip, low); smile(1.5)(p, g, fr, lip, low); younger(1.25)(p, g, fr, lip, low); softNose(0.45)(p, g, fr, lip, low);
  p.z += fr * (0.0024 * g(0.042, -0.026, 0.017, 0.012) + 0.0016 * g(0, -0.093, 0.014, 0.01) + 0.001 * g(0, -0.012, 0.006, 0.016) - 0.001 * g(0.028, 0.018, 0.02, 0.006));
  { const fx = 0.013, fy = -0.034, x = Math.abs(p.x), u = Math.min(1, Math.max(0, ((x - 0.017) * fx + (p.y + 0.038) * fy) / (fx * fx + fy * fy))); p.z += 0.0021 * fr * Math.exp(-((Math.hypot(x - 0.017 - fx * u, p.y + 0.038 - fy * u) / 0.0045) ** 2)); } // 사내 얼굴의 팔자 주름을 메운다
  p.x *= 1 - 0.075 * ramp(-0.045, -0.08, p.y) * ramp(-0.125, -0.1, p.y) * fr; p.y += fr * 0.0006 * g(0.03, -0.0085, 0.014, 0.004);
}, manFace());
/** 벌어진 입술 사이의 윗니와 어두운 입속 */
function grin(at: (x: number, y: number, z: number) => P3): { teeth: THREE.BufferGeometry; gap: THREE.BufferGeometry } {
  const N = 48, make = (y0: number, y1: number, w: number, z0: number, col: (u: number, v: number) => number): THREE.BufferGeometry => { const pos: number[] = [], c: number[] = [], ix: number[] = [], R = 4; for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) { const u = i / N * 2 - 1, v = j / R; pos.push(...at(u * w, mix(y0, y1, v) + 0.005 * u * u, z0 - 0.0085 * u * u + 0.0006 * Math.sin(v * PI))); const q = col(u, v); c.push(q, q, q); if (i < N && j < R) { const a = i * (R + 1) + j; ix.push(a, a + 1, a + R + 1, a + 1, a + R + 2, a + R + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  return { gap: make(-0.055, -0.07, 0.0195, 0.0262, () => 0.35), teeth: make(-0.0572, -0.0648, 0.0178, 0.0292, (u, v) => (0.95 - 0.5 * Math.abs(u) ** 3) * (1 - 0.35 * Math.max(0, 1 - v * 2.5)) * (1 - 0.14 * Math.exp(-(((((u * 0.0172 / 0.0058 + 50.5) % 1) - 0.5) / 0.07) ** 2)))) };
}
/** 볕에 그은 살: 볼과 콧등의 붉은 기, 눈두덩의 그늘, 짧은 수염 자리 */
function tanned(q: THREE.BufferGeometry, at: P3, k: number): void {
  const A = q.attributes.position, C = q.attributes.color; for (let i = 0; i < A.count; i++) {
    const x = A.getX(i) / k, y = (A.getY(i) - at[1]) / k, z = (A.getZ(i) - at[2]) / k, on = ramp(-0.05, -0.01, z), X = Math.abs(x), b = (cx: number, cy: number, u: number, v = u) => Math.exp(-(((X - cx) / u) ** 2) - ((y - cy) / v) ** 2) * on;
    const red = 0.6 * b(0.041, -0.026, 0.02, 0.013) + 0.5 * b(0, -0.027, 0.011, 0.012), eye = 0.3 * b(0.0295, 0.007, 0.019, 0.0075), up = 0.007 * ramp(0.006, 0.021, X) * (1 - ramp(0.023, 0.05, X)), lip = Math.min(1, 1.2 * Math.exp(-((X / 0.021) ** 6) - ((y + 0.0625 - up) / 0.0085) ** 4)) * on, beard = 0.24 * ramp(0.05, 0.85, stubble(x, y, z)) * (0.8 + 0.4 * n2(x * 260, y * 260 + z * 140, 6)) * (1 - lip);
    C.setXYZ(i, C.getX(i) * (1 - 0.3 * eye - beard) * (1 - 0.1 * lip), C.getY(i) * (1 - 0.14 * red - 0.36 * eye - beard * 0.97) * (1 - 0.22 * lip), C.getZ(i) * (1 - 0.16 * red - 0.34 * eye - beard * 0.9) * (1 - 0.22 * lip));
  }
}

/* ───────────── 몸 ───────────── */
/** 조끼의 몸통: [자리, 높이, 옆, 앞, 뒤 반지름, 가운데 z]. 높이는 골반 1.028, 목 1.609 인 몸의 것이라 아래에서 맞춘다 */
const VEST: Array<[number, number, number, number, number, number]> = [[0, 1.528, 0.1, 0.082, 0.09, -0.022], [0.1, 1.503, 0.152, 0.104, 0.12, -0.024], [0.22, 1.447, 0.186, 0.136, 0.148, -0.024], [0.4, 1.34, 0.19, 0.162, 0.155, -0.017], [0.6, 1.21, 0.163, 0.14, 0.136, -0.009], [0.78, 1.085, 0.153, 0.13, 0.134, -0.003], [0.88, 1.005, 0.172, 0.142, 0.154, -0.003], [1, 0.9, 0.196, 0.162, 0.178, -0.003]];
export function rahun(f: Forge, m: Mats): void {
  const hide = m({ color: 0x9c8a6b, kind: 'hide', rough: 0.78, freq: 90, bump: 1.2, chip: { color: 0x75634a, amt: 0.16, freq: 22 } }), dark = m({ color: 0x3a2618, kind: 'hide', rough: 0.66, freq: 110, bump: 1 }), belt = m({ color: 0x5c3a20, kind: 'hide', rough: 0.62, freq: 120, bump: 1, chip: { color: 0x8c613a, amt: 0.12, freq: 40 } }), lining = m({ color: 0x5b4c38, kind: 'cloth', rough: 0.95, freq: 170, bump: 1.4 });
  const trou = m({ color: 0x5a4a38, kind: 'cloth', rough: 0.94, freq: 250, bump: 1.5 }), red = m({ color: 0x743020, kind: 'cloth', rough: 0.97, freq: 180, bump: 1.5 }), cream = m({ color: 0xd2c6a8, kind: 'cloth', rough: 0.97, freq: 210, bump: 2.3 }), hem = m({ color: 0xa79a7c, kind: 'cloth', rough: 0.97, freq: 200, bump: 2.2 }), sole = m({ color: 0x1f1812, kind: 'hide', rough: 0.9, freq: 70, bump: 1 });
  const copper = m({ color: 0xa4603a, kind: 'steel', metal: 0.86, rough: 0.4, freq: 22, bump: 2.1, chip: { color: 0x7c4a30, amt: 0.3, freq: 13 } }), edge = m({ color: 0x6e432c, kind: 'steel', metal: 0.8, rough: 0.46, freq: 50, bump: 1.1 }), pin = m({ color: 0xd69a6c, kind: 'steel', metal: 0.9, rough: 0.32, freq: 60, bump: 0.4 }), volt = m({ color: 0x54b8ff, kind: 'glow', glow: 2.1, pulse: 0.3 });
  const skin = m({ color: 0xb98462, kind: 'stone', rough: 0.5, freq: 170, bump: 0.3 }), hair = m({ color: 0x17100b, kind: 'steel', metal: 0, rough: 0.84, freq: 150, bump: 0.8 }), lock = m({ color: 0x2a1b11, kind: 'steel', metal: 0, rough: 0.8, freq: 150, bump: 0.7 }), brow = m({ color: 0x231912, kind: 'steel', metal: 0, rough: 0.75, freq: 120, bump: 0.6 }), white = m({ color: 0xe0dacf, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 0.9 }), iris = m({ color: 0x6d8268, kind: 'steel', metal: 0, rough: 0.12, freq: 30, bump: 0.1, coat: 1 }), pupil = m({ color: 0x0b0a08, kind: 'steel', metal: 0, rough: 0.15, freq: 10, bump: 0, coat: 1 }), gum = m({ color: 0x5a2420, kind: 'stone', rough: 0.6, freq: 20, bump: 0.1 });
  f.suit(hide, hide, 0.002, (b) => /spine/.test(b)); f.suit(trou, trou, 0.003, (b) => /pelvis|thigh|calf|foot|ball/.test(b)); f.suit(cream, cream, 0.004, (b) => /clav/.test(b)); f.suit(skin, skin, 0.0006, (b) => /arm|hand|_01_|_0[23]_/.test(b) && !/spine|neck/.test(b));
  const K = new Kit(f), g = f.fig, B = K.body, H = g.at('Head'), n = g.at('neck_01'), pv = g.at('pelvis'), FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len, up = -PI / 2 * K.arm.mean, cw: Array<[number, number]> = [[g.id('clavicle_l'), 0.45], [g.id('upperarm_l'), 0.55]];
  const stud = (x: THREE.Matrix4, bone: string, r = 0.0056, mat: THREE.Material = pin) => f.part(turn([[0, r * 0.8], [r * 0.6, r * 0.62], [r, 0.0004]], 8).rotateX(PI / 2), mat, bone, x);
  const buckle = (X: THREE.Matrix4, w: number, h: number, bone: string) => { const y = (a: P3) => X.clone().multiply(M(a)); for (const s of [1, -1]) { f.part(soft(0.008, h, 0.008, 0.0025), pin, bone, y([s * w / 2, 0, 0])); f.part(soft(w + 0.008, 0.008, 0.008, 0.0025), pin, bone, y([0, s * h / 2, 0])); } f.part(soft(w, 0.006, 0.006, 0.002), edge, bone, y([0, 0.002, 0.003])); };
  const ky = (n.y - pv.y) / 0.581, hi = (y: number) => pv.y + (y - 1.028) * ky, near = (a: number) => ((a + PI) % TAU + TAU) % TAU - PI;

  /* ── 소매 없는 가죽 조끼: 앞을 끈으로 여몄고, 자락은 엉덩이를 덮으며 옆이 트였다 ── */
  const T = trunk(f, VEST.map(([v, y, a, b, c, z]) => [v, hi(y), a, b, c, z]), (a, v) => 0.0036 * Math.sin(a * 5 + v * 19 + 1.2 * Math.sin(v * 9)) * ramp(0.42, 0.75, v) + 0.0024 * Math.sin(v * 46 + 2 * Math.sin(a * 2)) * ramp(0.5, 0.74, v) * ramp(0.9, 0.8, v) + 0.004 * Math.sin(a * 7) * ramp(0.86, 1, v) + 0.0018 * Math.sin(a * 3 + v * 13));
  drape(f, hide, { u: 84, v: 44, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: (u, v) => { const a = Math.abs(near(u * TAU + PI)); return v < 0.86 ? 1 : (Math.abs(a - 1.45) - 0.28 * ramp(0.86, 1, v)) * 4 + 0.03 + 0.25 * ramp(0.9, 0.86, v); }, tone: (u, v) => 0.78 + 0.3 * n2(u * 30, v * 20, 3) + 0.14 * n2(u * 9, v * 7, 8) - 0.12 * ramp(0.95, 1, v) }, lining);
  // 가슴의 세로 박음선과 여민 끈
  for (const s of [1, -1]) band(f, T, dark, [[s * 0.075, 0.2], [s * 0.07, 0.5], [s * 0.07, 0.8], [s * 0.08, 0.99]], 0.0042, 0.003, 40); for (const s of [1, -1]) band(f, T, lining, [[s * 0.85, 0.16], [s * 0.78, 0.45], [s * 0.85, 0.72], [s * 0.95, 0.99]], 0.0036, 0.0026, 40); band(f, T, lining, [[PI, 0.1], [PI, 0.5], [PI, 0.99]], 0.0036, 0.0026, 40);
  for (let i = 0; i < 6; i++) { const v = 0.3 + i * 0.078; for (const s of [1, -1]) band(f, T, dark, [[s * -0.07, v], [0, v + 0.02], [s * 0.07, v + 0.04]], 0.0028, 0.0055 + (s > 0 ? 0.0012 : 0), 6); for (const s of [1, -1]) f.part(ring(0.0034, 0.0012, 10), pin, 'spine_02', new THREE.Matrix4().lookAt(V(T.out(s * 0.075, v)), V(), V([0, 1, 0])).setPosition(...T.at(s * 0.075, v, 0.005))); }

  /* ── 허리: 붉은 띠 위에 가죽 띠, 왼쪽 엉덩이에 편지 가방 ── */
  drape(f, red, { u: 72, v: 12, loop: true, lining: 0.004, at: (u, v) => { const a = u * TAU + PI, w = mix(-0.036, 0.04, v) + 0.006 * Math.sin(a * 2 + 1); return T.at(a, 0.78 + w, 0.012 + 0.007 * Math.sin(v * PI) + 0.0028 * Math.sin(v * 24 + a * 3 + 1.4 * Math.sin(a * 5))); }, keep: () => 1, tone: (u, v) => 0.7 + 0.3 * n2(u * 40, v * 6, 7) + 0.1 * Math.sin(v * 24 + u * 19), weigh: (_p, u) => T.on(u * TAU + PI, 0.78) });
  band(f, T, belt, [[-PI, 0.785], [-PI / 2, 0.78], [0, 0.786], [PI / 2, 0.79], [PI, 0.785]], 0.013, 0.023, 90); { const a = 0.0, p = T.at(a, 0.786, 0.028), o = T.out(a, 0.786); buckle(new THREE.Matrix4().lookAt(V(o), V(), V([0, 1, 0])).setPosition(...p), 0.04, 0.036, 'spine_01'); }
  // 띠 끝 두 가닥: 오른쪽 앞으로 늘어진다
  for (const [x, len, lean] of [[-0.098, 0.25, -0.1], [-0.075, 0.19, 0.06]]) { const y0 = T.at(-0.6, 0.79)[1], z0 = T.at(-0.6, 0.79)[2]; drape(f, red, { u: 8, v: 16, lining: 0.003, at: (u, v) => [x + (u - 0.5) * mix(0.03, 0.058, ramp(0, 0.4, v)) + lean * len * v, y0 - len * v, z0 + 0.03 + 0.02 * Math.sin(Math.min(1, v * 1.5) * 1.57) + 0.005 * Math.cos(u * 10 + v * 3)], keep: (u, v) => 0.98 - v - 0.14 * rnd(Math.floor(u * 8) + x * 90), tone: (u, v) => 0.7 + 0.34 * n2(u * 6, v * 9, 4), weigh: (_p, _u, v) => [['pelvis', 1 - 0.5 * ramp(0.2, 0.9, v)], ['thigh_r', 0.5 * ramp(0.2, 0.9, v)]] }); }
  { const X = stick(B, 1.95, -0.05 * K.k, 0.118), Y = (p: P3, r: P3 = [0, 0, 0]) => X.clone().multiply(M(p, r)); f.part(slab([0.13, 0.145], 0.13, [0.052, 0.062], 0.9), belt, 'pelvis', X); f.part(soft(0.152, 0.082, 0.012, 0.005), dark, 'pelvis', Y([0, 0.03, 0.033], [0.1, 0, 0])); f.part(soft(0.15, 0.014, 0.07, 0.005), dark, 'pelvis', Y([0, 0.068, 0])); f.part(soft(0.022, 0.05, 0.008, 0.003), belt, 'pelvis', Y([0, -0.012, 0.04])); f.part(ball(0.0115, 0.0115, 0.006, 14), copper, 'pelvis', Y([0, -0.012, 0.046]));
    for (const s of [1, -1]) for (const q of [0.06, 0.005]) stud(Y([s * 0.065, q, 0.0405], [0.1, 0, 0]), 'pelvis', 0.004); f.part(soft(0.1, 0.03, 0.004, 0.001), cream, 'pelvis', Y([-0.01, 0.078, 0.008], [0.1, 0, 0.1])); f.part(soft(0.09, 0.034, 0.004, 0.001), cream, 'pelvis', Y([0.014, 0.08, -0.008], [0, 0, -0.12])); } // 삐져나온 편지 두 통

  /* ── 가방끈: 오른어깨에서 왼허리로. 가슴 위쪽의 푸른 구리 고리와 네모 죔쇠 ── */
  { const PATH: Array<[number, number]> = [[-1.02, 0.11], [-0.78, 0.24], [-0.46, 0.38], [-0.08, 0.5], [0.38, 0.61], [0.9, 0.7], [1.5, 0.76], [2.3, 0.7], [3.0, 0.54], [3.7, 0.37], [4.3, 0.23], [TAU - 1.02, 0.11]]; band(f, T, dark, PATH, -0.017, 0.012, 120); band(f, T, belt, PATH, 0.0155, 0.0165, 120);
    const on = (t: number, lift: number): THREE.Matrix4 => { const i = Math.min(PATH.length - 2, Math.floor(t)), k = t - i, L = (d: number): [number, number] => [mix(PATH[i][0], PATH[i + 1][0], k + d), mix(PATH[i][1], PATH[i + 1][1], k + d)], c = V(T.at(...L(0), lift)), z = V(T.out(...L(0))).normalize(), y = V(T.at(...L(-0.06), lift)).sub(c).normalize(), x = y.clone().cross(z).normalize(); y.crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(c); };
    buckle(on(2.65, 0.022), 0.05, 0.044, 'spine_02'); for (let i = 0; i < 4; i++) f.part(ball(0.003, 0.003, 0.002, 7), dark, 'spine_02', on(3.0 + i * 0.13, 0.0195));
    // 구리 줄을 감은 고리 둘: 속에 푸른 불이 들었다
    for (const [t, r] of [[1.42, 0.0195], [1.78, 0.0135]]) { const X = on(t, 0.026), Y = (p: P3, q: P3 = [0, 0, 0]) => X.clone().multiply(M(p, q)); f.part(turn([[0.001, -0.004], [r * 1.25, -0.003], [r * 1.3, 0.003], [r, 0.006]], 22, 0.6).rotateX(PI / 2), edge, 'spine_03', X); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; f.part(ring(r * 0.27, r * 0.09, 10), copper, 'spine_03', Y([Math.cos(a) * r, Math.sin(a) * r, 0.006], [PI / 2, a + PI / 2, 0])); } f.part(ball(r * 0.66, r * 0.66, r * 0.4, 16), volt, 'spine_03', Y([0, 0, 0.006])); } }

  /* ── 크림빛 숄: 두 어깨를 덮고 등으로 늘어진다. 왼쪽 가슴에는 조금 길게 내려온다 ── */
  { const lim = (a: number): number => { const q = near(a), b = Math.abs(q); return mix(mix(0.21, q > 0 ? 0.47 : 0.26, ramp(0.12, 0.6, b) * ramp(1.15, 0.85, b)), 0.52, ramp(1.5, 2.3, b)); }, pos = (u: number, v: number): [number, number, number] => { const a = u * TAU + PI, c = mix(0.01, lim(a), v), q = 0.0055 * Math.sin(a * 9 + 2.4 * Math.sin(v * 4)) + 0.0036 * Math.sin(v * 17 + a * 3); return [a, c, 0.03 + q + 0.012 * ramp(0.25, 0, v) + 0.006 * Math.sin(v * PI)]; };
    drape(f, cream, { u: 132, v: 24, loop: true, lining: 0.006, at: (u, v) => T.at(...pos(u, v)), out: (u, v) => { const [a, c] = pos(u, v); return T.out(a, c); }, weigh: (_p, u, v) => { const [a, c] = pos(u, v); return T.on(a, c); }, keep: (u, v) => (1 - v) * 9 - 0.3 * rnd(Math.floor(u * 130)) + 0.1, tone: (u, v) => 0.74 + 0.3 * n2(u * 60, v * 9, 5) + 0.1 * Math.sin(u * TAU * 9 + 2.4 * Math.sin(v * 4)) + 0.16 * Number(v > 0.86 && v < 0.9) - 0.1 * Number(v > 0.9 && v < 0.93) }, hem);
    f.part(tuft(150, (i, r) => { const u = (i + r()) / 150, [a, c, h] = pos(u, 0.97), p = T.at(a, c, h), o = T.out(a, c); return { p, d: [o[0] * 0.25 + (r() - 0.5) * 0.2, -1, o[2] * 0.25], len: 0.022 + 0.016 * r(), r: 0.0017 }; }, 9), cream, 'spine_03'); }

  /* ── 목과 얼굴 ── */
  f.suit(red, red, 0.001, (b, p) => b === 'neck_01' && p.y <= n.y + 0.03); f.suit(skin, skin, 0.0006, (b, p) => b === 'neck_01' && p.y > n.y + 0.03 && Math.abs(p.x) < 0.07 || b === 'Head' && p.y < H.y + 0.01);
  const fk = 1.13, E: P3 = [0, H.y + 0.111, H.z + 0.083], S = skullOf(E, fk), at = (x: number, y: number, z: number): P3 => [E[0] + x * fk, E[1] + y * fk, E[2] + z * fk], fi = f.mark(); faceOf(f, face(), { skin, hair, lock, white, iris, pupil }, E, fk, [0, 0, -0.17]); const it = itemsOf(f); it.splice(fi + 9); const hd = it[fi].geo;
  tanned(hd, E, fk); crease(hd, E, fk, [{ p: [[0.0185, -0.035], [0.027, -0.045], [0.0315, -0.057]], w: 0.0024, d: 0.0005, both: true }, { p: [[0.0515, 0.001], [0.0575, 0.0036], [0.063, 0.0078]], w: 0.0011, d: 0.0003, both: true }], 0.1); const hug = hugOf(hd);
  { const q = grin(at); f.part(q.gap, gum, 'Head'); f.part(q.teeth, white, 'Head'); }
  // 곧고 굵은 눈썹, 짧은 수염 올
  fineBrows(f, hd, at, fk, [brow, hair], { n: 250, x0: 0.0095, x1: 0.0525, y: (u) => 0.0172 + 0.0052 * Math.sin(Math.min(1, u * 1.05) * 2.3) - 0.0016 * u, thick: 0.0034, r: 0.0005, len: 0.0082 });
  f.part(bristles(hd, E, fk, 1700, (x, y, z) => stubble(x, y, z) ** 1.3, (x, _y, _z, r) => ({ len: 0.0019 * (0.7 + 0.6 * r), lay: [x * 5, -1.1, 0.1], w: 0.0009, c: 0.45 + 0.7 * r }), 8), lock, 'Head');

  /* ── 구리 머리띠: 이마를 가로질러 귀 위로 넘어간다. 잔물결 새김 한 줄 ── */
  { const e = (a: number) => mix(0.335, 0.1, ramp(0.35, 1.6, Math.abs(a))) - 0.14 * ramp(1.8, 3, Math.abs(a)), out = (a: number, h: number, l: number): P3 => { const p = S(a, e(a) + h, l); if (Math.abs(a) > 1.5) return p; const q = hug(p, l * fk), d = (o: P3) => Math.hypot(o[0], o[2] - E[2] + 0.066 * fk); return d(q) > d(p) ? q : p; }, U = 76, rows: Array<[number, number]> = [[-0.072, 0.001], [-0.07, 0.0042], [-0.05, 0.0052], [-0.045, 0.0038], [0.045, 0.0038], [0.05, 0.0052], [0.07, 0.0042], [0.072, 0.001]], pos: number[] = [], ix: number[] = [], w = rows.length;
    for (let i = 0; i <= U; i++) for (const [h, l] of rows) pos.push(...out(i / U * TAU - PI, h, l + 0.0012)); for (let i = 0; i < U; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); const q2 = q.toNonIndexed(); q2.computeVertexNormals(); f.part(q2, copper, 'Head');
    const wave: P3[] = Array.from({ length: 121 }, (_, i) => { const a = mix(-1.3, 1.3, i / 120); return out(a, 0.027 * Math.sin(i * 0.72), 0.0054); }); f.part(sweep(wave, [[0.0011, 0.0009]], { seg: 200, sec: OCT }), pin, 'Head'); for (let i = -5; i <= 5; i++) f.part(ball(0.0021, 0.0021, 0.0014, 7), edge, 'Head', out(i * 0.23, 0, 0.0056)); }

  /* ── 머리: 바람에 흐트러진 짙은 머리. 그의 오른쪽 위로 쓸려 서고, 몇 가닥이 이마와 머리띠 위로 떨어진다 ── */
  f.part(scalp(S, 0.004), hair, 'Head'); const tint = (i: number) => (rnd(i * 3.3 + 2) < 0.3 ? lock : hair);
  const puff = (i: number, a: number, e: number, sweepA: number, rise: number, len: number, w: number) => { const r = rnd(i + 11), q = rnd(i + 47), p0 = S(a, e, 0.003), p: P3[] = [p0]; for (let j = 1; j <= 5; j++) { const t = j / 5; p.push(S(a + sweepA * t * (0.7 + 0.5 * r) + 0.12 * Math.sin(t * 4 + i), e + (0.3 - 1.05 * t) * t * 0.9 * (0.6 + 0.6 * q), (rise * Math.sin(Math.min(1, t * 1.05) * 1.9) * (0.7 + 0.5 * r) + len * t * t * (0.5 + 0.7 * q)))); } f.part(lockGeo(p, w * (0.75 + 0.55 * r), { seg: 11, tip: 0.1, flat: 0.5, up: [Math.sin(a), 0.7, Math.cos(a) * 0.6] }), tint(i), 'Head'); };
  // 옆과 뒤: 귀를 반쯤 덮고 목덜미까지
  for (let i = 0; i < 120; i++) { const t = (i % 60 + 0.5) / 60, s = i < 60 ? 1 : -1, a = s * mix(1.15, 3.14, t), tier = i % 3; puff(i, a, hairline(a) + 0.16 + 0.22 * tier, -0.28 * (0.5 + rnd(i)), 0.011 + 0.006 * tier, 0.01 + 0.008 * rnd(i + 5), 0.0092); }
  for (let i = 0; i < 46; i++) { const a = mix(-2.9, 2.9, (i + 0.5) / 46); if (Math.abs(a) < 1.5) continue; const r = rnd(i + 200), s = Math.sign(a), low = hairline(a) - 0.16 - 0.16 * r; f.part(lockGeo([S(a, hairline(a) + 0.3, 0.008), S(a - 0.08, hairline(a) + 0.08, 0.0145), S(a - 0.14 + 0.1 * r, low + 0.08, 0.0155), S(a - 0.2 + 0.24 * r, low, 0.018 + 0.01 * r + 0.002 * s)], 0.0088 * (0.7 + 0.5 * r), { seg: 9, tip: 0.08, flat: 0.5 }), tint(i + 200), 'Head'); }
  // 정수리: 세 겹. 앞에서 오른쪽 뒤로 쓸려 높이 선다
  for (let i = 0; i < 150; i++) { const r = rnd(i + 300), q = rnd(i + 340), a = mix(-1.5, 1.5, q) + (i % 5 === 0 ? PI : 0), e = mix(0.62, 1.42, r ** 0.8) + 0.05; puff(i + 300, a, e, -0.75 - 0.4 * rnd(i + 9), 0.03 + 0.014 * rnd(i + 21), 0.012 + 0.014 * rnd(i + 33), 0.0105); }
  for (let i = 0; i < 90; i++) { const a = mix(1.35, TAU - 1.35, (i % 30 + 0.5 + 0.4 * (rnd(i) - 0.5)) / 30), tier = Math.floor(i / 30); puff(i + 800, a, 0.35 + 0.33 * tier + 0.12 * rnd(i + 3), -0.35 * (0.4 + rnd(i + 7)), 0.016 + 0.005 * tier, 0.012 + 0.012 * rnd(i + 13), 0.0115); }
  // 앞머리: 뿌리에서 솟았다가 이마로 떨어지는 굵은 가닥. 그의 오른쪽이 짙다
  for (let i = 0; i < 34; i++) { const t = (i + 0.5) / 34, r = rnd(i + 500), q = rnd(i + 540), a = mix(-1.15, 0.85, t), e = hairline(a) + 0.12 + 0.14 * r, drop = a < -0.15 ? 0.34 + 0.22 * q : a < 0.35 ? 0.06 + 0.1 * q : 0.1 + 0.16 * q; f.part(lockGeo([S(a + 0.06, e, 0.003), S(a + 0.02, e + 0.12, 0.017 + 0.008 * r), S(a - 0.07, e - 0.02, 0.026 + 0.008 * r), S(a - 0.15 - 0.06 * q, e - drop * 0.6, 0.021 + 0.005 * r), S(a - 0.2 - 0.12 * q, e - drop, 0.0125 + 0.006 * r)], 0.0078 * (0.6 + 0.6 * r), { seg: 12, tip: 0.05, flat: 0.5, up: [0, 0.5, 1] }), tint(i + 500), 'Head'); }
  // 귀 앞의 잔머리
  for (const s of [1, -1]) for (let i = 0; i < 11; i++) { const r = rnd(i + (s > 0 ? 610 : 650)), z = -0.012 - 0.004 * i; f.part(lockGeo([at(s * 0.072, 0.05, z), at(s * 0.083, 0.028, z - 0.004), at(s * (0.083 + 0.003 * r), 0.002, z - 0.002), at(s * (0.0795 + 0.004 * r), -0.012 - 0.024 * r, z + 0.006 * r)], 0.0052 * (0.7 + 0.5 * r), { seg: 9, tip: 0.06, flat: 0.5, up: [s, 0, 0.2] }), tint(i + 600), 'Head'); }

  /* ── 헤진 적갈색 목도리: 목을 두 번 감고 앞에 도톰하게 겹친다. 뒤로 날리는 두 가닥은 천(cloth)이다 ── */
  const wrap = (y: number, R: number, tw: number, th: number, seed: number, tip: number) => drape(f, red, { u: 64, v: 16, loop: true, at: (u, v) => { const a = u * TAU + PI, b = -v * TAU, C = Math.cos(a), w = tw * (0.82 + 0.34 * n2(u * 7, seed, 3)), t = th * (0.8 + 0.4 * n2(u * 9 + 3, seed, 5)), rough = 0.0062 * Math.sin(b * 3 + a * 4 + seed) + 0.0038 * Math.sin(b * 7 - a * 6 + seed), r = R + Math.cos(b) * (t + rough) + (C > 0 ? 0.012 * C : 0), h = Math.sin(b) * (w + rough); return [Math.sin(a) * r * 1.07, y + h - 0.032 * tip * (0.5 + 0.5 * C) ** 1.5 + 0.005 * Math.sin(a * 2 + seed) - 0.35 * Math.cos(b) * t, n.z + 0.006 + C * r]; }, keep: () => 1, tone: (u, v) => 0.66 + 0.38 * n2(u * 26, v * 9 + seed, 7), weigh: () => [['neck_01', 0.4], ['spine_03', 0.6]] });
  wrap(n.y + 0.044, 0.088, 0.027, 0.02, 2, 1.0); wrap(n.y + 0.016, 0.114, 0.031, 0.026, 6, 1.6); wrap(n.y - 0.006, 0.136, 0.026, 0.022, 11, 2.3);
  drape(f, red, { u: 22, v: 14, lining: 0.004, at: (u, v) => { const x = mix(-0.085, 0.07, u), k = 1 - v; return [x + 0.02 * v, n.y - 0.04 - 0.085 * v - 0.03 * Math.sin(u * PI) * (0.4 + 0.6 * v), n.z + 0.132 + 0.032 * Math.sin(u * PI) + 0.014 * k + 0.006 * Math.sin(u * 15 + v * 5)]; }, keep: (u, v) => Math.min(1, Math.min(u, 1 - u) * 5 + 0.05) + 0.1 - v * (0.6 + 0.5 * Math.abs(u - 0.45)) - 0.1 * rnd(Math.floor(u * 22)), tone: (u, v) => 0.68 + 0.36 * n2(u * 14, v * 10, 2), weigh: () => [['spine_03', 1]] });
  f.part(tuft(46, (i, r) => ({ p: [mix(-0.06, 0.07, (i + r()) / 46), n.y - 0.13 - 0.016 * r(), n.z + 0.162], d: [(r() - 0.5) * 0.4, -1, 0.1], len: 0.028 + 0.02 * r(), r: 0.0016 }), 13), red, 'spine_03');

  /* ── 팔다리 (왼쪽을 짓고 오른쪽에 옮긴다) ── */
  const mk = f.mark();
  // 두드려 편 구리 견갑: 겹친 판에 대갈못
  const SA: Axis = { ...K.arm, rad: (t, l) => Math.min(K.arm.rad(t, l), mix(0.084, 0.066, ramp(0, 0.09, l))), weigh: () => cw }, TR = { w: 0.006, h: 0.0028, mat: edge }, gapOf = (i: number) => 0.027 - i * 0.0055, dome = (i: number, z: number) => { const a = -0.006 + i * 0.066 * z, b = a + 0.112 * z; return { a, b, w: (0.13 - 0.008 * i) * z, f: (s: number, l: number) => (0.021 - 0.005 * i) * Math.sin(PI * Math.min(1, Math.max(0, (l - a + 0.05) / (b - a + 0.075)))) * Math.cos(Math.min(1, Math.abs(s - up) / (0.165 * z)) * PI / 2) + 0.0016 * Math.sin(s * 170 + 2 * Math.sin(l * 90)) * Math.sin(l * 150) }; };
  const seat = () => { const q = itemsOf(f)[itemsOf(f).length - 1].geo, I = q.attributes.skinIndex, W = q.attributes.skinWeight; for (let i = 0; i < I.count; i++) { I.setXYZW(i, cw[0][0], cw[1][0], 0, 0); W.setXYZW(i, cw[0][1], cw[1][1], 0, 0); } };
  const pauldron = (N: number, z: number) => { for (let i = N - 1; i >= 0; i--) { const D = dome(i, z), { a, b, w } = D; f.plate({ on: SA, mat: copper, th: 0.011, bev: 0.004, gap: gapOf(i), cell: 0.011, bulge: D.f, trim: TR, out: ([[0, b], [w * 0.52, b - 0.003], [w * 0.93, b - 0.016], [w, a + 0.045], [w * 0.8, a + 0.014], [w * 0.4, a], [0, a - 0.004], [-w * 0.4, a], [-w * 0.8, a + 0.014], [-w, a + 0.045], [-w * 0.93, b - 0.016], [-w * 0.52, b - 0.003]] as P2[]).map(([s, l]): P2 => [s + up, l]) }); for (const q of [-0.84, -0.42, 0, 0.42, 0.84]) { const s = q * w, l = b - 0.018 - 0.01 * q * q; stud(stick({ ...SA, rad: (t, y) => SA.rad(t, y) + gapOf(i) + 0.0115 + D.f(t * SA.mean, y) }, (s + up) / SA.mean, l, 0), 'upperarm_l', 0.0048); seat(); } } };
  const p0 = itemsOf(f).length; pauldron(2, 0.98); const p1 = itemsOf(f).length;
  // 위팔 아래의 가죽끈, 아래팔의 천 감개와 구리 줄
  const fm = PI * K.fore.mean; drape(f, dark, { u: 24, v: 30, loop: true, lining: 0.003, at: (u, v) => { const a = u * TAU, l = mix(FL * 0.34, FL - 0.012, v); return spot(K.fore, a, l, 0.0065 + 0.0032 * Math.abs(Math.sin(v * 21 + a * 0.5))).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.8 + 0.3 * n2(u * 12, v * 14, 3), weigh: () => [['lowerarm_l', 1]] }, belt);
  { const P: P3[] = Array.from({ length: 76 }, (_, i) => { const t = i / 75; return spot(K.fore, t * TAU * 5, mix(FL * 0.46, FL - 0.06, t), 0.0125).toArray() as P3; }); f.part(sweep(P, [[0.0024, 0.0024]], { seg: 150, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), pin, 'lowerarm_l'); } f.plate({ on: K.fore, mat: copper, bone: 'lowerarm_l', th: 0.005, gap: 0.011, bev: 0.0015, cell: 0.02, out: [[-fm, FL - 0.04], [fm, FL - 0.04], [fm, FL - 0.018], [-fm, FL - 0.018]] });
  f.part(sweep([[g.at('hand_l').x + 0.03, g.at('hand_l').y + 0.001, g.at('hand_l').z + 0.005], [g.at('hand_l').x + 0.085, g.at('hand_l').y + 0.001, g.at('hand_l').z + 0.006]], [[0.0375, 0.0185], [0.0455, 0.0185]], { seg: 6, up: [0, 1, 0] }), dark, 'hand_l');
  // 바지: 무릎 아래에서 천 감개 속으로 들어간다
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.42, u: 26, v: 40, ease: (l, a) => 0.01 + 0.75 * fold(TL, TL + SL * 0.5)(l, a) + 0.01 * ramp(TL + 0.05, TL + SL * 0.3, l) * ramp(TL + SL * 0.42, TL + SL * 0.34, l) - 0.01 * ramp(0.1, -0.02, l), tone: (u, v) => 0.74 + 0.4 * n2(u * 16, v * 26, 7) });
  drape(f, hem, { u: 24, v: 40, loop: true, lining: 0.004, at: (u, v) => { const a = u * TAU, l = mix(SL * 0.34, SL - 0.03, v); return spot(K.shin, a, l, 0.011 + 0.0042 * (((v * 9 + a / TAU) % 1) ** 2) + 0.004 * ramp(0.1, 0, v)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.58 + 0.24 * n2(u * 14, v * 18, 9) + 0.12 * ((v * 9 + u) % 1), weigh: () => [['calf_l', 1]] });
  for (const [l, w] of [[SL * 0.37, 0.011], [SL * 0.72, 0.008]]) f.plate({ on: K.shin, mat: dark, bone: 'calf_l', th: 0.005, gap: 0.016, bev: 0.0015, cell: 0.026, out: [[-PI * K.shin.mean, l - w], [PI * K.shin.mean, l - w], [PI * K.shin.mean, l + w], [-PI * K.shin.mean, l + w]] });
  K.boot({ mat: belt, second: dark, sole, k: 1.03, shaft: 0.1 });
  // 구리 줄을 감은 신발: 발등과 발목, 뒤꿈치의 작은 푸른 불
  { const q = g.at('foot_l'); for (let i = 0; i < 6; i++) f.part(ring(1, 0.055, 26, TAU, 6).scale(0.0535 - 0.0006 * i, 0.053 - 0.0052 * i, 0.05), copper, 'foot_l', M([q.x, 0.037 - 0.001 * i, q.z + 0.066 + i * 0.011], [-0.12, 0, 0])); for (let i = 0; i < 7; i++) f.part(ring(1, 0.055, 26, TAU, 6).rotateX(PI / 2).scale(0.0475, 0.05, 0.053), copper, 'foot_l', M([q.x, q.y + 0.012 + i * 0.0095, q.z + 0.002 - 0.0006 * i], [0.05, 0, 0])); f.part(slab([0.03, 0.024], 0.04, [0.014, 0.01]), copper, 'foot_l', M([q.x, 0.058, q.z - 0.064])); f.part(ball(0.0075, 0.0095, 0.006, 10), volt, 'foot_l', [q.x, 0.06, q.z - 0.0725]); }
  f.mirror(mk);
  // 왼어깨는 한 겹 더 크다
  itemsOf(f).splice(p0, p1 - p0); pauldron(3, 1.06);
}

/* ───────────── 창 ───────────── */
/** 오른손이 쥔 데가 0, +z 가 앞. 뒤끝 -0.78, 날 끝 1.46 */
export const PIKE_TIP = 1.46;
const rod = (p: P2[], k = 14, c = 0.5) => turn(p, k, c).rotateX(PI / 2), LEAF: P2[] = [[1, 0], [0.3, 1], [-0.3, 1], [-1, 0], [-0.3, -1], [0.3, -1]];
export const pike = once(() => { const W = 0x5a3c26, C = 0xb06a40, L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [];
  L.push([W, rod([[0.0138, -0.72], [0.0148, 0], [0.0135, 1.06]])], [C, rod([[0.001, -0.8], [0.012, -0.76], [0.019, -0.72], [0.018, -0.68], [0.0142, -0.67]])]);
  for (const [a, b] of [[-0.5, -0.4], [0.62, 0.72], [0.9, 1.05]]) L.push([C, rod(Array.from({ length: Math.round((b - a) / 0.005) + 1 }, (_, i): P2 => [0.0158 + (i % 2 ? 0.0032 : 0), a + i * 0.005]), 12, 1.2)]);
  // 날: 넓은 구리 잎에 밝은 날을 물렸고, 밑에서 뒤로 굽은 두 갈고리
  L.push([C, rod([[0.014, 1.04], [0.023, 1.05], [0.026, 1.08], [0.02, 1.12], [0.012, 1.14]], 14)], [0xc98a5c, sweep([[0, 0, 1.08], [0, 0, 1.14], [0, 0, 1.22], [0, 0, 1.34], [0, 0, PIKE_TIP]], [[0.016, 0.009], [0.046, 0.0105], [0.054, 0.0095], [0.034, 0.0075], [0.0008, 0.0008]], { seg: 20, sec: LEAF, up: [1, 0, 0], crease: 0.3 })], [0xdfe4e6, sweep([[0, 0, 1.15], [0, 0, 1.22], [0, 0, 1.34], [0, 0, PIKE_TIP + 0.012]], [[0.05, 0.003], [0.0605, 0.003], [0.04, 0.0026], [0.0006, 0.0006]], { seg: 16, sec: LEAF, up: [1, 0, 0], crease: 0.3 })]);
  for (const s of [1, -1]) L.push([C, sweep([[s * 0.018, 0, 1.09], [s * 0.05, 0, 1.075], [s * 0.072, 0, 1.03]], [[0.0085, 0.0075], [0.008, 0.007], [0.001, 0.001]], { seg: 10, sec: OCT })]); return dye(L); });
const wraps = once(() => dye([[0, 0.17], [0.44, 0.16]].map(([c, l]): [number, THREE.BufferGeometry, THREE.Matrix4] => [0xffffff, rod([[0.0146, -l / 2], ...Array.from({ length: 21 }, (_, i): P2 => [0.0172 + (i % 2 ? 0.0014 : 0), -l / 2 + 0.004 + i / 20 * (l - 0.008)]), [0.0146, l / 2]], 12, 1.2), M([0, 0, c])])));
const glows = once(() => dye([[0xffffff, rod([[0.017, 0.82], [0.0205, 0.824], [0.0205, 0.872], [0.017, 0.876]], 12)], ...[1, -1].map((s): [number, THREE.BufferGeometry, THREE.Matrix4] => [0xffffff, sweep([[0, 0, 1.13], [0, 0, 1.2], [0, 0, 1.32]], [[0.003, 0.003], [0.0075, 0.0025], [0.0006, 0.0006]], { seg: 8, sec: OCT, up: [1, 0, 0] }), M([0, s * 0.0095, 0])])]));

/** 질주하는 정도(0~1)와 기세(0~1): rahunfx.ts 가 몸(root.userData.surge)에 적고, 창과 몸이 읽는다 */
export interface SurgeMood { dash: number; pace: number; hide: number }
/** 선 자세: 창을 비스듬히 세워 들고 언제든 튀어 나갈 듯. 걸을 때는 허리께에 눕혀 들고, 질주할 때는 앞으로 낮게 내민다 */
const STAND = REST([-0.27, 1.0, 0.12], [0.16, 0.5, 0.85], [0.2, -0.85, 0.5], 0), JOG = REST([-0.27, 1.0, 0.1], [0.26, 0.1, 0.96], [0.1, -1, 0.1], 0), RUSH: [P3, P3, P3] = [[-0.27, 0.97, 0.22], [0.14, -0.06, 0.99], [0.1, -1, 0]];
const pikeGear: NonNullable<Moves['gear']> = (doll, fig) => {
  const root = doll.root as THREE.Group, mood = (): SurgeMood | undefined => root.userData.surge as SurgeMood | undefined; let D = 0;
  const gear = poleGear({
    right: { at: [0, 0, 0], f: [0.05, 1, 0.12], n: [-1, 0.05, 0] }, left: { at: [0, 0, 0.42], f: [-0.05, 1, 0.12], n: [1, 0.05, 0] }, fall: fallen,
    stand: (G, T) => { G.set([STAND[0][0], STAND[0][1] + 0.004 * Math.sin(T * 2.4), STAND[0][2]], STAND[1], STAND[2]); G.l = 0; },
    walk: (G, T, go) => { G.to([JOG[0][0], JOG[0][1] + 0.018 * Math.sin(T * 15), JOG[0][2] + 0.035 * Math.sin(T * 7.5)], [JOG[1][0] + 0.05 * Math.sin(T * 7.5), JOG[1][1], JOG[1][2]], go, JOG[2], 0); if (D > 0.01) G.to([RUSH[0][0], RUSH[0][1] + 0.01 * Math.sin(T * 22), RUSH[0][2] + 0.02 * Math.sin(T * 11)], RUSH[1], D * go, RUSH[2], 0); },
    build: ({ held, live, bin }) => {
      const S = paint({ color: 0xffffff, kind: 'steel', metal: 0.55, rough: 0.46, freq: 60, bump: 0.9, chip: { color: 0xd8a070, amt: 0.1, freq: 50 } }, live), R = paint({ color: 0x3b2516, kind: 'hide', rough: 0.8, freq: 200, bump: 1 }, live), G = paint({ color: 0x5cc4ff, kind: 'glow', glow: 2.4 }, live); bin.push(S, R, G);
      for (const [q, x] of [[pike(), S], [wraps(), R], [glows(), G]] as const) { const o = new THREE.Mesh(q, x); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; held.add(o); } const tip = new THREE.Object3D(); tip.position.set(0, 0, PIKE_TIP); held.add(tip); root.userData.spearTip = tip;
      return ({ fx }) => { held.visible = (fx.gone ?? 0) < 0.5; root.visible = !(mood()?.hide); }; // 던진 창은 손에 없다. 날아가는 창은 rahunfx.ts 가 그린다
    },
  })(doll, fig), bones = (['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'] as const).map((b) => doll.bones[fig.id(b)]), side = V(), q = new THREE.Quaternion(), w = new THREE.Quaternion();
  return (act, at, dead, dt) => {
    // 질주: 윗몸을 땅에 닿을 듯 낮게 숙이고 고개는 든다. 창을 쥐기 전에 굽혀야 손이 창에서 떨어지지 않는다
    D += ((dead >= 0 ? 0 : mood()?.dash ?? 0) - D) * (1 - Math.exp(-dt * 9)); if (D > 0.01) { side.set(1, 0, 0).applyQuaternion(root.quaternion); [0.16, 0.16, 0.13, -0.16, -0.24].forEach((a, i) => { const b = bones[i]; b.getWorldQuaternion(w).premultiply(q.setFromAxisAngle(side, a * D)); b.quaternion.copy(b.parent!.getWorldQuaternion(q).invert().multiply(w)); b.updateMatrixWorld(true); }); }
    gear(act, at, dead, dt);
  };
};

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>; const R0 = STAND, AIM: P3 = [0, -1, 0.05];
const lunge = (a: number, b = 0): Bend => ({ thigh_l: [-0.66 * a, 0, 0], calf_l: [0.62 * a, 0, 0], foot_l: [0.02 * a, 0, 0], thigh_r: [0.34 * a, -0.18 * a, 0], calf_r: [0.16 * a, 0, 0], foot_r: [-0.44 * a, 0, 0], spine_01: [0.07 * a, -0.12 * a - 0.08 * b, 0], spine_02: [0.08 * a, -0.18 * a - 0.12 * b, 0], spine_03: [0.05 * a, -0.18 * a - 0.14 * b, 0], Head: [-0.14 * a, 0.44 * a + 0.3 * b, 0] }) as Bend;
type Way = Parameters<typeof play>[1]['gun']; const way = (L: Parameters<typeof path>[2], grow: number, from: number, to: number): Way => (t, G) => path(t, G, L, grow, from, to);

/** 곧은 찌르기: 튕기듯 내지르고 곧바로 거둔다 */
const jab: Act = play({ keys: [[0, 'idle', 0.2], [0.56, 'idle', 0.8]], hit: 0.15, trail: [[0.08, 0.22]], sway: (t) => { const a = hump(0.04, 0.15, 0.22, 0.5, t); return { fwd: 0.15 * a - 0.05 * hump(0, 0.05, 0.07, 0.12, t), up: -0.07 * a }; }, bend: (t) => lunge(hump(0.03, 0.15, 0.23, 0.52, t), -hump(0, 0.05, 0.07, 0.14, t)) },
  { gun: way([[0, ...R0], [0.06, [-0.28, 1.14, -0.1], [0.2, 0.02, 0.97], AIM, 1], [0.15, [-0.12, 1.2, 0.46], [0.03, -0.03, 1], AIM, 0.6], [0.21, [-0.13, 1.19, 0.44], [0.04, -0.03, 1], AIM, 0.6], [0.34, [-0.25, 1.1, 0.1], [0.16, 0.1, 0.97], AIM, 0.5], [0.54, ...R0]], 0.03, 0.38, 0.54) });
/** 낮게 파고드는 찌르기: 왼쪽 아래에서 위로 */
const dart: Act = play({ keys: [[0, 'idle', 1.2], [0.56, 'idle', 1.8]], hit: 0.15, trail: [[0.07, 0.24]], sway: (t) => { const a = hump(0.03, 0.14, 0.22, 0.5, t); return { fwd: 0.12 * a, up: -0.13 * a, yaw: 0.1 * hump(0, 0.06, 0.08, 0.15, t) }; }, bend: (t) => { const a = hump(0.03, 0.15, 0.23, 0.52, t), b = hump(0, 0.05, 0.07, 0.15, t); return { ...lunge(1.1 * a, 1.1 * b), spine_03: [0.05 * a, 0.2 * b - 0.3 * a, 0] } as Bend; } },
  { gun: way([[0, ...R0], [0.06, [-0.1, 0.98, 0.06], [0.3, -0.18, 0.94], [0.3, -1, 0], 1], [0.15, [-0.06, 1.08, 0.46], [-0.02, 0.1, 1], AIM, 0.7], [0.22, [-0.08, 1.12, 0.44], [-0.05, 0.16, 0.98], AIM, 0.7], [0.36, [-0.24, 1.08, 0.14], [0.1, 0.3, 0.94], AIM, 0.4], [0.54, ...R0]], 0.03, 0.4, 0.54) });
/** 투창: 뛰어들며 몸을 활처럼 젖혀 어깨 위에서 던진다. 창은 손을 떠났다가 번개로 되돌아온다 */
const hurl: Act = play({ whole: true, keys: [[0, 'idle', 0], [0.86, 'idle', 0.8]], trail: [[0.04, 0.16]], heat: (t) => 1 + 1.6 * hump(0, 0.1, 0.16, 0.5, t), sway: (t) => { const a = hump(0, 0.07, 0.09, 0.14, t), b = hump(0.08, 0.15, 0.3, 0.7, t); return { fwd: -0.08 * a + 0.22 * b, up: 0.05 * a - 0.1 * b, pitch: -0.1 * a + 0.06 * b }; },
  bend: (t) => { const a = hump(0, 0.07, 0.09, 0.14, t), b = hump(0.08, 0.15, 0.3, 0.72, t); return { thigh_l: [-0.5 * a - 0.62 * b, 0, 0], calf_l: [0.5 * a + 0.6 * b, 0, 0], thigh_r: [0.1 * a + 0.4 * b, -0.1 * b, 0], calf_r: [0.3 * a + 0.3 * b, 0, 0], foot_r: [-0.5 * b, 0, 0], spine_01: [-0.1 * a + 0.12 * b, -0.2 * a + 0.16 * b, 0], spine_02: [-0.12 * a + 0.16 * b, -0.28 * a + 0.24 * b, 0], spine_03: [-0.12 * a + 0.14 * b, -0.3 * a + 0.26 * b, 0], Head: [0.02 * a - 0.24 * b, 0.64 * a - 0.5 * b, 0] } as Bend; } },
  { fx: (t) => ({ gone: hump(0.13, 0.14, 0.42, 0.44, t) }), gun: way([[0, ...R0], [0.07, [-0.33, 1.56, -0.24], [0.1, 0.05, 0.99], AIM, 0], [0.1, [-0.3, 1.6, 0], [0.06, 0.01, 1], AIM, 0], [0.14, [-0.18, 1.36, 0.5], [0.02, -0.12, 0.98], AIM, 0], [0.3, [-0.1, 1.06, 0.46], [0.1, -0.3, 0.95], AIM, 0], [0.5, [-0.28, 1.06, 0.14], [0.2, 0.3, 0.92], AIM, 0], [0.84, ...R0]], 0.03, 0.56, 0.84), hand: (t, A) => swing(A, 1, t, HURL_L, 0.05, 0.3) });
const HURL_L: Beat[] = [[0, [0.24, 1.2, 0.2], [0.1, 0.4, 0.9], [-0.9, 0, 0.3]], [0.07, [0.2, 1.42, 0.42], [0, 0.35, 0.94], [-0.9, -0.2, 0]], [0.15, [0.3, 1.14, 0.06], [0.2, -0.5, 0.7], [-0.9, 0, 0]], [0.34, [0.34, 1.04, -0.06], [0.2, -0.8, 0.3], [-0.9, 0, 0]], [0.8, [0.28, 1.0, 0.06], [0.1, -0.9, 0.2], [-0.9, 0, 0]]];
/** 번개 걸음: 한 번 웅크렸다 튀어 나가 창끝을 앞세우고 미끄러져 멈춘다 */
const step: Act = play({ whole: true, keys: [[0, 'idle', 0], [0.66, 'idle', 0.6]], trail: [[0, 0.3]], heat: (t) => 1 + 2.4 * hump(0, 0.05, 0.3, 0.6, t), sway: (t) => { const a = hump(0, 0.05, 0.26, 0.34, t), l = hump(0.28, 0.34, 0.4, 0.62, t); return { up: -0.16 * a - 0.2 * l, pitch: 0.3 * a - 0.06 * l }; }, bend: (t) => { const a = hump(0, 0.05, 0.26, 0.34, t), l = hump(0.28, 0.34, 0.4, 0.64, t); return { thigh_l: [-1.1 * a - 0.85 * l, 0, 0.08 * l], calf_l: [1.0 * a + 0.7 * l, 0, 0], foot_l: [0.1 * l, 0, 0], thigh_r: [0.5 * a + 0.2 * l, 0, -0.1 * l], calf_r: [0.5 * a + 0.8 * l, 0, 0], foot_r: [-0.3 * a - 0.5 * l, 0, 0], spine_02: [0.1 * a, -0.16 * a, 0], spine_03: [0.06 * a - 0.04 * l, -0.2 * a + 0.14 * l, 0], Head: [-0.34 * a - 0.02 * l, 0.34 * a - 0.1 * l, 0] } as Bend; } },
  { fx: (t) => ({ free: hump(0, 0.03, 0.26, 0.34, t) }), gun: way([[0, ...R0], [0.06, [-0.17, 1.1, 0.36], [0.05, -0.02, 1], AIM, 1], [0.26, [-0.17, 1.1, 0.36], [0.05, -0.02, 1], AIM, 1], [0.38, [-0.3, 1.02, 0.06], [-0.35, 0.06, 0.93], AIM, 0.2], [0.64, ...R0]], 0.02, 0.42, 0.64) });
/** 질주: 창을 한 바퀴 돌려 잡으며 앞으로 몸을 던진다. 걸음을 막지 않는다 */
const rush: Act = play({ keys: [[0, 'idle', 0], [0.34, 'idle', 0.3]], heat: (t) => 1 + 1.5 * hump(0, 0.1, 0.2, 0.34, t), sway: (t) => ({ up: -0.12 * hump(0, 0.1, 0.16, 0.32, t) }), bend: (t) => { const a = hump(0, 0.1, 0.18, 0.34, t); return { ...squat(0.3 * a), spine_02: [0.14 * a, 0, 0], spine_03: [0.1 * a, 0, 0], Head: [-0.2 * a, 0, 0] } as Bend; } },
  { gun: way([[0, ...R0], [0.1, [-0.3, 1.06, -0.04], [0.6, 0.2, 0.77], [0.3, -0.9, 0.2], 0], [0.22, [-0.26, 1.02, 0.2], [0.12, -0.06, 0.99], AIM, 0.5], [0.33, ...R0]], 0.03, 0.24, 0.33) });
/** 벼락: 높이 뛰지 않고, 멈춰 서며 창 뒤끝을 땅에 내리꽂는다 */
const slam: Act = play({ keys: [[0, 'idle', 0], [0.72, 'idle', 0.7]], trail: [[0, 0.12]], heat: (t) => 1 + 2.6 * hump(0, 0.05, 0.16, 0.6, t), sway: (t) => { const a = hump(0, 0.04, 0.06, 0.1, t), b = hump(0.06, 0.1, 0.28, 0.66, t); return { up: 0.1 * a - 0.3 * b }; }, bend: (t) => { const a = hump(0, 0.04, 0.06, 0.1, t), b = hump(0.06, 0.1, 0.28, 0.68, t); return { thigh_l: [-0.5 * a - 1.05 * b, 0, 0.14 * b], calf_l: [0.7 * a + 1.3 * b, 0, 0], foot_l: [-0.25 * b, 0, 0], thigh_r: [-0.1 * a + 0.05 * b, 0, -0.14 * b], calf_r: [0.6 * a + 1.15 * b, 0, 0], foot_r: [-0.1 * b, 0, 0], spine_01: [0.1 * b, 0, 0], spine_02: [-0.1 * a + 0.14 * b, 0, 0], spine_03: [-0.1 * a + 0.1 * b, 0, 0], Head: [0.05 * a - 0.24 * b, 0, 0] } as Bend; } },
  { gun: way([[0, [-0.16, 1.34, 0.34], [0.02, 0.9, 0.3], [0, 0.3, -0.95], 1], [0.05, [-0.14, 1.46, 0.34], [0.02, 0.99, 0.1], [0, 0.1, -1], 1], [0.1, [-0.14, 1.08, 0.36], [0.02, 0.99, 0.12], [0, 0.1, -1], 1], [0.32, [-0.14, 1.07, 0.36], [0.02, 0.99, 0.12], [0, 0.1, -1], 1], [0.7, ...R0]], 0.01, 0.46, 0.7) });
/** 벼락이 되어: 몸은 보이지 않는 동안 웅크린 채 있다가, 한 무릎을 꿇고 내려앉는다 (끝의 때는 rules 의 2.1초 남짓에 맞춘다) */
const LANDS = 0.2 + 0.16 * 11 + 0.14, bolt: Act = play({ whole: true, keys: [[0, 'idle', 0], [LANDS + 0.75, 'idle', 2.6]], trail: [[LANDS - 0.06, LANDS + 0.1]], heat: (t) => 1.6 + 2.4 * hump(LANDS - 0.1, LANDS, LANDS + 0.2, LANDS + 0.7, t), sway: (t) => { const a = ramp(0, 0.1, t) * ramp(LANDS, LANDS - 0.1, t), b = hump(LANDS - 0.02, LANDS + 0.03, LANDS + 0.3, LANDS + 0.72, t); return { up: 0.5 * a - 0.36 * b }; }, bend: (t) => { const a = ramp(0, 0.1, t) * ramp(LANDS, LANDS - 0.1, t), b = hump(LANDS - 0.02, LANDS + 0.03, LANDS + 0.3, LANDS + 0.74, t); return { thigh_l: [-0.9 * a - 1.2 * b, 0, 0.16 * b], calf_l: [1.2 * a + 1.45 * b, 0, 0], foot_l: [-0.25 * b, 0, 0], thigh_r: [0.05 * b, 0, -0.12 * b], calf_r: [0.9 * a + 1.5 * b, 0, 0], foot_r: [0.1 * b, 0, 0], spine_01: [0.14 * b, 0, 0], spine_02: [0.16 * b, 0, 0], spine_03: [0.1 * b, 0, 0], Head: [-0.3 * b, 0, 0] } as Bend; } },
  { fx: (t) => ({ free: ramp(0, 0.1, t) * ramp(LANDS, LANDS - 0.1, t) }), gun: way([[0, ...R0], [0.1, [-0.2, 1.4, 0.3], [0.05, -0.5, 0.86], AIM, 1], [LANDS - 0.1, [-0.16, 1.62, 0.3], [0.02, -0.8, 0.6], [0, -0.6, -0.8], 1], [LANDS, [-0.1, 1.24, 0.46], [0.02, -0.9, 0.42], [0, -0.42, -0.9], 1], [LANDS + 0.32, [-0.1, 1.23, 0.46], [0.02, -0.9, 0.42], [0, -0.42, -0.9], 1], [LANDS + 0.72, ...R0]], 0.05, LANDS + 0.46, LANDS + 0.72) });
/** 쓰러짐: 달리던 힘에 비틀대다 무릎이 꺾이고 창을 놓친다 */
const fallen: Act = { keys: [[0, 'death', 0], [0.45, 'death', 0.55], [1.6, 'death', 2.0], [2.1, 'death', 2.38]], heat: (t) => 1.1 - ramp(0.4, 2, t), bend: (t) => { const a = hump(0, 0.16, 0.3, 0.7, t), b = ramp(0.9, 1.6, t); return { spine_02: [0.12 * a, 0.1 * a, 0], spine_03: [0.14 * a, 0.14 * a, 0], Head: [0.14 * a, 0.36 * b, 0], thigh_r: [-0.2 * b, 0, 0], calf_r: [0.42 * b, 0, 0] } as Bend; } };
play(fallen, { gun: way([[0, ...R0], [0.22, [-0.26, 1.14, 0.3], [0.05, 0.9, 0.4], [0, 0.4, -0.9], 0, 1], [0.4, [-0.36, 0.98, 0.42], [-0.15, 0.7, 0.7], [0, 0.6, -0.8], 0, 0], [0.64, [-0.56, 0.4, 0.46], [-0.3, 0.3, 0.9], [0.1, -0.9, 0.3], 0, 0], [0.78, [-0.66, 0.05, 0.46], [-0.24, 0.0, 1], [0.1, -1, 0], 0, 0], [0.88, [-0.68, 0.08, 0.46], [-0.24, 0.03, 1], [0.3, -0.95, 0], 0, 0], [1.0, [-0.7, 0.05, 0.46], [-0.26, 0.0, 1], [0.6, -0.8, 0], 0, 0], [9, [-0.7, 0.05, 0.46], [-0.26, 0.0, 1], [0.6, -0.8, 0], 0, 0]], 0.05, 8, 9) });
export const rahunMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'jog', stride: 3.3, lean: 0.07, poise: 0.55, gear: pikeGear,
  attacks: [jab, dart], casts: { rh_javelin: hurl, rh_step: step, mech_rahun: rush, ult: bolt, rh_clap: slam }, death: fallen,
  clothLooks: [{ color: 0x743020, kind: 'cloth', rough: 0.97, freq: 180, bump: 1.5 }, { color: 0xd2c6a8, kind: 'cloth', rough: 0.97, freq: 200, bump: 2.2 }],
  cloth: [ // 목덜미에서 날리는 목도리 두 가닥, 등에 늘어진 숄
    ...[1, -1].map((s) => ({ bone: 'spine_03', look: 0, len: s > 0 ? 0.78 : 0.62, rows: 11, flare: 1.35, stiff: 0.06, wind: 2.2, back: 0.03, pleat: [1, 0.008] as [number, number], crisp: [0.9, 0.85] as [number, number], drop: [0.28 * s + 0.1, -0.5, -1] as P3, top: [[0.045 * s + 0.06, 1.56, -0.112], [0.045 * s + 0.022, 1.566, -0.124], [0.045 * s - 0.018, 1.566, -0.126], [0.045 * s - 0.058, 1.56, -0.116]] as P3[], hem: (u: number) => 0.9 + 0.1 * Math.sin(u * 17 + s) })),
    { bone: 'spine_03', look: 1, len: 0.46, rows: 8, flare: 1.15, stiff: 0.2, wind: 0.7, back: 0.05, pleat: [3, 0.011], drop: [0, -1, -0.08], hem: (u) => 0.9 + 0.1 * Math.sin(u * 23), top: [[0.155, 1.375, -0.145], [0.105, 1.36, -0.178], [0.036, 1.352, -0.19], [-0.036, 1.352, -0.19], [-0.105, 1.36, -0.178], [-0.155, 1.375, -0.145]] }],
};
/** 귀환 자세 (home.ts): 귀를 기울여 신호를 듣고, 가방을 툭 치고는 낮게 웅크려 출발을 기다린다 */
const PACK: Beat[] = [[0.2, [0.3, 1.0, 0.1], [0, -0.7, 0.6], [-0.9, 0, 0.2]], [0.7, [0.22, 1.66, 0.0], [-0.3, 0.9, 0.1], [-0.9, -0.2, 0.2]], [1.5, [0.22, 1.67, 0.0], [-0.3, 0.9, 0.1], [-0.9, -0.2, 0.2]], [2.0, [0.33, 0.98, 0.1], [0.1, -0.8, 0.4], [-0.9, -0.1, 0]], [2.2, [0.29, 0.94, 0.08], [0.1, -0.85, 0.4], [-0.9, -0.1, 0]], [2.5, [0.34, 0.98, 0.1], [0.1, -0.8, 0.4], [-0.9, -0.1, 0]], [3.2, [0.3, 0.3, 0.44], [0, -0.96, 0.25], [0, 0.2, -0.95]], [9, [0.3, 0.3, 0.44], [0, -0.96, 0.25], [0, 0.2, -0.95]]];
export const rahunHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [4.25, 'idle', 1.6], [4.42, 'sprint', 0.1], [7, 'sprint', 2.68]], heat: (t) => 1 + 2 * ramp(2.6, 4.2, t), sway: (t) => ({ up: -0.5 * ramp(2.6, 3.2, t) * ramp(4.45, 4.25, t), fwd: -0.04 * ramp(3.4, 4, t) }), bend: (t) => { const a = hump(0.3, 0.7, 1.5, 2, t), b = ramp(2.6, 3.2, t) * (1 - 0.85 * ramp(4.25, 4.42, t)); return { thigh_l: [-1.25 * b, 0, 0], calf_l: [1.35 * b, 0, 0], foot_l: [-0.1 * b, 0, 0], thigh_r: [-0.25 * b, 0, 0], calf_r: [1.5 * b, 0, 0], foot_r: [0.1 * b, 0, 0], spine_01: [0.26 * b, 0.05 * a, 0], spine_02: [0.26 * b, 0.1 * a, 0.03 * a], spine_03: [0.2 * b, 0.12 * a, 0.04 * a], neck_01: [-0.14 * b, 0, 0], Head: [-0.36 * b - 0.05 * a, 0.3 * a, -0.12 * a] } as Bend; } },
  { fx: (t) => ({ open: hump(0.5, 0.8, 1.4, 1.8, t) + ramp(2.9, 3.2, t) }), gun: way([[0, ...R0], [2.5, ...R0], [3.2, [-0.34, 0.74, 0.0], [0.1, -0.04, 1], AIM, 0], [9, [-0.34, 0.74, 0.0], [0.1, -0.04, 1], AIM, 0]], 0.2, 8, 9), hand: (t, A) => swing(A, 1, t, PACK, 0.3, 0.1) });
