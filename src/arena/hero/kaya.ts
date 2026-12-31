/**
 * 카야: 현상금 사냥꾼. 흰머리가 섞인 검은 머리를 뒤로 넘겨 굵게 땋아 오른쪽 어깨 앞으로 내렸고, 오른눈에 놋쇠 겨눔 안경을 썼다.
 * 목에 낡은 목도리를 겹쳐 감고, 붉은빛과 모래빛 줄무늬 판초 한 장이 어깨를 덮는다. 그 위로 탄띠가 비스듬히 지난다.
 * 제 키보다 긴 장총은 몸에 굽지 않고 따로 움직인다 (rifleGear). 땅에 놓이는 것과 날아가는 것은 posse.ts 가 그린다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold, type Pose } from './evan';
import { RIB } from './face';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { OCT, slab } from './ironclad';
import { Kit, PI, tuft } from './kit';
import { pace } from './limbs';
import { bell, carve, comb, crease, hairline, headOf, hump, lockGeo, mix, rnd, scalp, skullOf, spot, stick, strap, womanly, type P3 } from './lady';
import { band, four, mantle, track, type MantleCut } from './mantle';
import { paint } from './paint';
import type { Shape } from './physique';
import { play, poleGear, REST } from './pole';
import { dye, flashOf, kick, once } from './props';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 마르고 길다: 다리가 길고 어깨뼈가 곧다 */
export const kayaShape: Shape = { clavicle: [1.06, 0.98], neck_01: [1.02, 1.0], pelvis: [1, 0.96], spine_01: [1.0, 0.94], spine_02: [1.0, 0.95], spine_03: [1.02, 0.98], upperarm: [1.04, 0.98], lowerarm: [1.05, 1.0], hand: [1.06, 1.04], thigh: [1.06, 0.95], calf: [1.08, 0.95], foot: [1.04, 1.02], Head: [0.98, 0.97] };

/* ───────────── 몸 ───────────── */
/** 판초: 어깨에서 허리까지 한 장. 밑단은 앞뒤가 뾰족하게 처진다 */
const PON: MantleCut = { square: 0.82, apart: 0.42, hang: 0.6, rows: [[0, 1.522, 0.086, 0.088, 0.094, -0.012], [0.08, 1.516, 0.106, 0.108, 0.116, -0.016], [0.2, 1.512, 0.168, 0.152, 0.15, -0.024], [0.32, 1.478, 0.236, 0.192, 0.174, -0.033], [0.44, 1.4, 0.28, 0.232, 0.202, -0.038], [0.6, 1.272, 0.292, 0.23, 0.21, -0.034], [0.78, 1.13, 0.294, 0.204, 0.2, -0.026], [1, 0.93, 0.294, 0.186, 0.192, -0.018]], fold: (a, v) => (0.019 * (0.5 + 0.5 * Math.sin(a * 6 + 1.1 * Math.sin(a * 2 + 2))) ** 2.2 - 0.004 + 0.004 * Math.sin(a * 11 + v * 6)) * ramp(0.35, 1, v) };
/** 천의 결을 따라 잰 자리: 줄무늬는 앞뒤 가운데가 처진 산 모양으로 흐른다. 1 이 밑단 */
const grain = (a: number, v: number): number => v + 0.3 * (1 - Math.abs(Math.cos(a)) ** 1.1) * v ** 0.8 - 0.012 * Math.sin(a * 7) * v;
/** 붉은 줄이면 + , 모래빛 줄이면 − (천의 결 자리로 잰 거리) */
const STRIPES: P2[] = [[-1, 0.2], [0.27, 0.34], [0.4, 0.52], [0.6, 0.67], [0.73, 0.88], [0.96, 1.03], [1.1, 2]];
const red = (q: number): number => Math.max(...STRIPES.map(([a, b]) => Math.min(q - a, b - q)));

const face = () => carve((p, g, fr, lip) => {
  womanly(0.42)(p, g, fr, lip * 0.5); // 마흔둘: 광대가 서고 볼이 마르고 턱이 야무지다
  p.z += fr * (0.0022 * g(0.05, -0.02, 0.014, 0.011) - 0.0022 * g(0.044, -0.05, 0.014, 0.018) + 0.0012 * g(0.012, -0.092, 0.014, 0.01) - 0.0012 * g(0.028, -0.016, 0.013, 0.005));
  p.y -= fr * (0.0016 * g(0.0288, 0.0072, 0.016, 0.005) - 0.0016 * g(0.021, -0.0635, 0.008, 0.006)); p.x *= 1 + 0.03 * g(0.05, -0.022, 0.014, 0.014);
});

export function kaya(f: Forge, m: Mats): void {
  const wool = (color: number) => m({ color, kind: 'cloth', rough: 0.97, freq: 170, bump: 2.4, bent: true });
  const brick = wool(0x7e3520), sand = wool(0x9c8258), shirt = m({ color: 0x3b3c2c, kind: 'cloth', rough: 0.9, freq: 300, bump: 1.2 }), gauze = m({ color: 0xc4ad82, kind: 'cloth', rough: 0.96, freq: 210, bump: 2.2 }), olive = m({ color: 0x55583c, kind: 'cloth', rough: 0.95, freq: 220, bump: 1.6 });
  const trou = m({ color: 0x3f3027, kind: 'cloth', rough: 0.92, freq: 320, bump: 1.2 }), hide = m({ color: 0x5b3822, kind: 'hide', rough: 0.66, freq: 190, bump: 0.8, chip: { color: 0x7a5538, amt: 0.1, freq: 70 } }), dark = m({ color: 0x2b1d14, kind: 'hide', rough: 0.7, freq: 110, bump: 0.9 }), boot = m({ color: 0x3b2619, kind: 'hide', rough: 0.6, freq: 80, bump: 1.1 }), brass = m({ color: 0x9a7434, kind: 'steel', metal: 0.95, rough: 0.34, freq: 70, bump: 0.9, chip: { color: 0x4a3318, amt: 0.2, freq: 40 } }), slug = m({ color: 0xe0b45c, kind: 'steel', metal: 0.95, rough: 0.26, freq: 60, bump: 0.4 }), amber = m({ color: 0xffb040, kind: 'glow', glow: 2.1, pulse: 0.18 });
  const skin = m({ color: 0xa56c49, kind: 'stone', rough: 0.52, freq: 150, bump: 0.26 }), hair = m({ color: 0x211d1b, kind: 'steel', metal: 0, rough: 0.62, freq: 150, bump: 0.8 }), grey = m({ color: 0x77736e, kind: 'steel', metal: 0, rough: 0.6, freq: 150, bump: 0.7 }), white = m({ color: 0xddd6ca, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x4a2f1c, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0b0908, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  f.suit(shirt, shirt, 0.002, (b) => /spine|clav|arm/.test(b)); f.suit(trou, trou, 0.002, (b) => /pelvis|thigh|calf|foot|ball/.test(b)); f.suit(hide, hide, 0.0022, (b) => /hand|_01_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0004, (b) => /_0[23]_/.test(b) && !/spine/.test(b));
  const K = new Kit(f), g = f.fig, B = K.body, k0 = K.k, H = g.at('Head'), n = g.at('neck_01');

  /* ── 얼굴 ── */
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13, S = skullOf(E, EK), at = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK];
  const hideF = headOf(f, face(), { skin, hair, lock: hair, brow: hair, white, iris, pupil }, E, EK, { arch: 0.0004, rise: -0.0012, thin: 1.3 });
  crease(hideF, E, EK, [{ p: [[0.0175, -0.03], [0.026, -0.043], [0.0295, -0.06]], w: 0.0024, d: 0.0015, both: true }, { p: [[-0.032, 0.05], [0, 0.047], [0.032, 0.05]], w: 0.0018, d: 0.0009 }, { p: [[0.0065, 0.012], [0.006, 0.026]], w: 0.0017, d: 0.0011, both: true }, { p: [[0.05, 0.003], [0.06, 0.009]], w: 0.0015, d: 0.0009, both: true }, { p: [[0.05, -0.001], [0.06, -0.004]], w: 0.0014, d: 0.0008, both: true }], 0.24);
    f.part(scalp(S, 0.004), hair, 'Head'); const knot: P2 = [-2.72, -0.42];
  // 이마에서 뒤로 빗어 넘긴 물결 머리: 앞과 관자놀이에 흰 가닥이 몰려 있다
  for (let tier = 0; tier < 3; tier++) { const N = [32, 24, 16][tier]; for (let i = 0; i < N; i++) { const q = (i + 0.5 + 0.5 * (rnd(i + tier * 40) - 0.5)) / N * 2 - 1, a = q * 1.72, e = hairline(a) + [0.02, 0.2, 0.42][tier] * (1 - 0.35 * Math.abs(q)), side = a > 0.25 ? TAU : 0, p = comb(S, a, e, knot[0] + 0.24 * (rnd(i + 5) - 0.5) + side, knot[1] + 0.26 * (rnd(i + 17) - 0.4), [0.006, 0.012, 0.0155][tier] * (0.75 + 0.5 * rnd(i + 30)), 1.3, 8, 0.0055).map(([x, y, z], j): P3 => [x + 0.0022 * Math.sin(j * 1.9 + i), y + 0.002 * Math.sin(j * 1.5 + i * 2.1), z]); f.part(lockGeo(p, [0.0084, 0.0088, 0.0092][tier] * (0.8 + 0.45 * rnd(i + 9)), { seg: 10, tip: 0.5, up: [0.5 * Math.sin(a), 0.8, 0.4], flat: 0.55 }), rnd(i * 3 + tier) < [0.5, 0.26, 0.16][tier] ? grey : hair, 'Head'); } }
  for (const s of [1, -1]) for (let i = 0; i < 17; i++) { const t = (i + 0.5) / 17, r = rnd(i + 200), end = s < 0 ? knot[0] + 0.12 : knot[0] + TAU - 0.12, k = s * mix(0.95, 1.5, t), p = [S(k, mix(0.42, 0.03, t), 0.003), S(s * mix(1.32, 1.68, t), mix(0.38, 0.14, t), 0.0075), S(s * mix(1.75, 1.95, t), mix(0.26, 0.0, t), 0.0095), S(mix(s * 2.1, end, 0.3), mix(0.05, -0.28, t), 0.01), S(mix(s * 2.3, end, 0.65), mix(-0.15, -0.42, t), 0.011), S(end, knot[1] - 0.06 * r, 0.013)]; f.part(lockGeo(p, 0.0078 * (0.8 + 0.4 * r), { seg: 12, tip: 0.5, flat: 0.5, up: [s, 0.2, 0] }), i % 5 < 1 ? grey : hair, 'Head'); }
  for (let i = 0; i < 15; i++) { const a = -mix(1.95, TAU - 1.95, (i + 0.5) / 15), h = hairline(a < -PI ? a + TAU : a); f.part(lockGeo([S(a, h - 0.02, 0.003), S(mix(a, knot[0], 0.35), mix(h, knot[1], 0.4) + 0.05, 0.008), S(mix(a, knot[0], 0.72), knot[1] + 0.02, 0.011), S(knot[0], knot[1], 0.012)], 0.008, { seg: 8, tip: 0.5, flat: 0.5 }), i % 4 === 1 ? grey : hair, 'Head'); }
  // 관자놀이에서 빠져나온 잔머리
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const w = s * (0.0745 + 0.003 * (i % 2)), low = -0.03 - 0.022 * rnd(i + (s > 0 ? 3 : 9)); f.part(lockGeo([at(s * 0.06, 0.045, 0.0 - i * 0.004), at(w, 0.02, -0.002 - i * 0.006), at(w + s * 0.003, -0.01, -0.004 - i * 0.004), at(w - s * 0.002, low, 0.002 - i * 0.004)], 0.0026, { seg: 9, tip: 0.1 }), i % 2 ? grey : hair, 'Head'); }

  /* ── 오른눈의 놋쇠 겨눔 안경 ── */
  { const X = M(at(-0.031, 0.0005, 0.043), [0.03, -0.2, 0]), P = (q: THREE.BufferGeometry, mat: THREE.Material, z: P3 = [0, 0, 0], r: P3 = [0, 0, 0]) => f.part(q, mat, 'Head', X.clone().multiply(M(z, r))), lens = (p: P2[], k = 28) => turn(p, k, 0.5).rotateX(PI / 2);
    P(lens([[0.024, -0.02], [0.029, -0.012], [0.0295, 0.0], [0.031, 0.002], [0.031, 0.007], [0.0285, 0.0095], [0.0235, 0.0095], [0.0225, 0.005], [0.018, 0.004], [0, 0.004]]), brass); P(lens([[0.0222, 0.0045], [0.0216, 0.0066], [0, 0.0095]]), m({ color: 0x3c2410, kind: 'steel', metal: 0.2, rough: 0.08, freq: 20, coat: 1 }));
    for (const r of [0.018, 0.0115]) P(ring(r, 0.00065, 30, TAU, 5), amber, [0, 0, 0.0098 - (r / 0.0216) ** 2 * 0.003]); for (const [w, h] of [[0.034, 0.0009], [0.0009, 0.034]]) P(soft(w, h, 0.0009, 0.0003, 1), amber, [0, 0, 0.0086]); P(ball(0.0026, 0.0026, 0.0014, 10), amber, [0, 0, 0.0095]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; P(ball(0.0019, 0.0019, 0.0013, 7), slug, [Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0.0098]); } P(soft(0.012, 0.02, 0.008, 0.002), brass, [-0.031, 0, -0.006], [0, -0.7, 0]); P(turn([[0.0048, -0.004], [0.0052, 0.004], [0.003, 0.0055], [0, 0.0055]], 10, 0.5).rotateZ(PI / 2), brass, [-0.0335, 0.0135, 0.0]);
    // 머리를 두른 가죽 끈
    const a0 = [-0.62, -0.95, -1.3, -1.7, -2.2, -2.8, -3.4, -4.0, -4.5, -5.0, -5.32]; f.part(strap(a0.map((a, i) => { const e = [0.0, 0.0, 0.02, 0.05, 0.09, 0.11, 0.11, 0.09, 0.05, 0.06, 0.1][i] - 0.17, lift = i > 1 && i < 9 ? 0.017 : 0.009, p = S(a, e, lift), q = S(a, e, lift + 0.02); return { p, n: [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as P3 }; }), 0.0085, 0.0034, 60), dark, 'Head');
    f.part(slab([0.016, 0.016], 0.026, [0.006, 0.006]), brass, 'Head', M(at(0.0735, -0.001, -0.014), [0, 1.3, 0.1])); }

  /* ── 목과 목도리: 올리브빛 천 위에 모래빛 성긴 천을 겹쳐 감았다 ── */
  f.suit(skin, skin, 0.0005, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.01));
  const wrap = (mat: THREE.Material, y: number, R: number, tw: number, th: number, seed: number, tip: number) => drape(f, mat, { u: 60, v: 14, loop: true, at: (u, v) => { const a = u * TAU + PI, b = -v * TAU, C = Math.cos(a), w = tw * (0.85 + 0.3 * n2(u * 7, seed, 3)), t = th * (0.8 + 0.4 * n2(u * 9 + 3, seed, 5)), rough = 0.0032 * Math.sin(b * 5 + a * 3 + seed) + 0.0022 * Math.sin(b * 9 - a * 4), r = R + Math.cos(b) * (t + rough) + (C > 0 ? 0.012 * C : 0), h = Math.sin(b) * (w + rough); return [Math.sin(a) * r * 1.03, y + h - 0.03 * tip * (0.5 + 0.5 * C) + 0.005 * Math.sin(a * 2 + seed) - 0.35 * Math.cos(b) * t, n.z + 0.008 + C * r]; }, keep: () => 1, tone: (u, v) => 0.72 + 0.34 * n2(u * 26, v * 9 + seed, 7) - 0.16 * bell(0.5, 0.12, v), weigh: () => [['neck_01', 0.55], ['spine_03', 0.45]] });
  wrap(olive, n.y + 0.058, 0.082, 0.034, 0.016, 1, 0.9); wrap(olive, n.y + 0.03, 0.106, 0.032, 0.021, 4, 1.2); wrap(gauze, n.y + 0.045, 0.112, 0.023, 0.016, 7, 1.5); wrap(gauze, n.y + 0.012, 0.134, 0.022, 0.017, 9, 1.8);
  // 앞에 늘어진 해진 끝자락
  drape(f, gauze, { u: 12, v: 14, lining: 0.003, at: (u, v) => { const x = -0.034 + (u - 0.5) * mix(0.03, 0.06, v); return [x, n.y - 0.03 - v * 0.13, 0.166 + 0.05 * Math.sin(v * 1.6) + 0.006 * Math.sin(u * 9 + v * 3)]; }, keep: (u, v) => (v < 0.72 ? 1 : 0.32 - Math.abs(((u * 7) % 1) - 0.5) * 0.9 - (v - 0.72) * 0.5 * rnd(Math.floor(u * 7) + 3)), tone: (u, v) => 0.8 + 0.25 * n2(u * 9, v * 14, 2), weigh: () => [['spine_03', 1]] });

  /* ── 판초 한 장: 줄마다 정확히 갈라 두 빛깔로 짠다. 밑단은 올이 풀려 있다 ── */
  const lining = m({ color: 0x6e2a10, kind: 'cloth', rough: 0.97, freq: 170, bump: 2.4, bent: true });
  const P = mantle(f, PON), hemAt = (a: number) => 0.965 - 0.17 * Math.sin(a) ** 2, tooth = (a: number) => 0.045 * (0.4 + 0.6 * rnd(Math.floor(a / TAU * 298 + 200))) , U = 104;
  const lay = (mat: THREE.Material, s: number) => drape(f, mat, { u: U, v: 40, loop: true, lining: 0.007, at: (u, v) => P.at(u * TAU + PI, v), out: (u, v) => P.out(u * TAU + PI, v), weigh: (_p, u, v) => P.on(u * TAU + PI, v), tone: (u, v) => 0.78 + 0.26 * n2(u * 46, v * 26, 3) - 0.2 * bell(0, 0.05, v), keep: (u, v) => { const a = u * TAU + PI, q = grain(a, v), hem = hemAt(a) - v; return Math.min(s * red(q), hem) * 10; } }, lining);
  lay(brick, 1); lay(sand, -1);
  { // 밑단의 술: 짧은 올이 밑단을 따라 늘어진다
    for (const [mat, c] of [[sand, 0], [brick, 1]] as const) { const pos: number[] = [], own: Array<[number, number]> = []; for (let i = 0; i < 300; i++) { if ((Math.floor(i / 7) % 3 === 0 ? 1 : 0) !== c) continue; const a = (i + 0.4 * rnd(i)) / 300 * TAU, w = 0.0055, HEM = hemAt(a), L = 0.02 + tooth(a), p0 = V(P.at(a - w, HEM - 0.012)), p1 = V(P.at(a + w, HEM - 0.012)), dn = V(P.at(a, HEM)).sub(V(P.at(a, HEM - 0.05))).normalize(), t = V(P.at(a + 0.014 * (rnd(i + 9) - 0.5), HEM)).addScaledVector(dn, L); pos.push(...p0.toArray(), ...t.toArray(), ...p1.toArray(), ...p0.toArray(), ...p1.toArray(), ...t.toArray()); for (let j = 0; j < 6; j++) own.push([a, HEM]); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0.85), 3)); f['add'](q, mat, (i) => P.on(...own[i]).map(([b, w]): [number, number] => [f.fig.id(b), w])); } }

  /* ── 탄띠: 오른어깨에서 왼허리로 판초를 누르며 지난다 ── */
  const BELT: Array<[number, number]> = [[-1.32, 0.27], [-0.82, 0.34], [-0.3, 0.47], [0.22, 0.6], [0.72, 0.7], [1.2, 0.74], [1.9, 0.73], [2.6, 0.62], [3.3, 0.48], [3.95, 0.34], [4.5, 0.27], [TAU - 1.32, 0.27]];
  band(f, P, dark, BELT, -0.066, 0.02, 110); band(f, P, hide, BELT, -0.056, 0.0235, 110);
  { const go = (t: number): [number, number] => { const i = Math.min(4, Math.floor(t)), k = t - i; return [mix(BELT[i][0], BELT[i + 1][0], k), mix(BELT[i][1], BELT[i + 1][1], k)]; };
    const set = (geo: THREE.BufferGeometry, mat: THREE.Material, t: number, up: number, roll: number, tone = 1) => { const [a, v] = go(t), [a2, v2] = go(t + 0.05), c = V(P.at(a, v, up)), nn = V(P.out(a, v)).normalize(), d = V(P.at(a2, v2, up)).sub(c).normalize(), x = d.clone().cross(nn).normalize(), y = nn.clone().cross(x), q = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, nn).setPosition(c).multiply(new THREE.Matrix4().makeRotationZ(roll))); q.deleteAttribute('uv'); if (!q.attributes.normal) q.computeVertexNormals(); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(tone), 3)); const w = P.on(a, v).map(([b, k]): [number, number] => [f.fig.id(b), k]); f['add'](q, mat, () => w); };
    // 가슴 앞의 총알 아홉과 그것을 끼운 가죽 고리
    const shell = turn([[0, -0.027], [0.0088, -0.027], [0.0088, 0.012], [0.0068, 0.017], [0.0066, 0.021], [0.0042, 0.031], [0, 0.0355]], 10, 0.5).rotateZ(PI / 2); for (let i = 0; i < 9; i++) { const t = 1.12 + i * 0.33; set(shell, slug, t, 0.034, 0); set(soft(0.026, 0.025, 0.014, 0.004), dark, t, 0.0325, 0); }
    set(slab([0.05, 0.05], 0.036, [0.01, 0.01]), brass, 0.62, 0.03, 0); set(soft(0.03, 0.02, 0.012, 0.003), dark, 0.62, 0.033, 0); }
  // 오른어깨에서 등으로 넘어가는 두 번째 가죽 띠 (왼쪽 목 옆에서 겨드랑이로)
  band(f, P, hide, [[1.16, 0.62], [1.06, 0.42], [0.8, 0.25], [0.42, 0.13]], -0.05, 0.012, 34);

  /* ── 땋은 머리: 오른쪽 귀 뒤에서 판초 위로 넘어와 오른가슴으로 내려온다 ── */
  const root = S(knot[0], knot[1], 0.012), PATH: P3[] = [root, [root[0] - 0.036, root[1] - 0.05, root[2] + 0.024], [-0.128, 1.59, -0.045], [-0.146, 1.56, 0.02], [-0.144, 1.532, 0.088], [-0.138, 1.476, 0.15], [-0.132, 1.4, 0.19], [-0.126, 1.315, 0.212], [-0.121, 1.22, 0.224], [-0.116, 1.13, 0.226]];
  const way = (t: number): P3 => track(PATH.map((p, i) => [i / (PATH.length - 1), ...p]), t) as P3, hang = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); if (!q.attributes.normal) q.computeVertexNormals(); const A = q.attributes.position; q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(A.count * 3).fill(1), 3)); f['add'](q, mat, (i) => { const y = A.getY(i), z = A.getZ(i), h = ramp(1.555, 1.63, y) * ramp(0.03, -0.06, z); return four([['Head', h], ['neck_01', 0.5 * ramp(1.5, 1.57, y) * (1 - h)], ['spine_03', (1 - h) * (1 - 0.5 * ramp(1.5, 1.57, y))]]).map(([b, w]): [number, number] => [f.fig.id(b), w]); }); };
  const frame = (t: number) => { const c = way(t), d0 = way(Math.min(1, t + 0.01)), d1 = way(Math.max(0, t - 0.01)), dx = d0[0] - d1[0], dy = d0[1] - d1[1], dz = d0[2] - d1[2], l = Math.hypot(dx, dy, dz), hz = Math.hypot(dx, dy) || 1; return { c, sx: -dy / hz, sy: dx / hz, nx: -dz / l * dx / hz, ny: -dz / l * dy / hz, nz: hz / l }; };
  for (let q = 0; q < 3; q++) for (let e = 0; e < 3; e++) hang(sweep(Array.from({ length: 53 }, (_, i): P3 => { const t = i / 52, F = frame(t), w = t * TAU * 4.8 - q * TAU / 3, r = 1.18 - 0.5 * t, o = (e - 1) * 0.0085 * r, A = Math.sin(w) * 0.022 * r + o * Math.cos(w) * 0.9, D = Math.sin(w * 2) * 0.012 * r + Math.abs(o) * -0.25 + (e === 1 ? 0.003 : 0); return [F.c[0] + F.sx * A + F.nx * D, F.c[1] + F.sy * A + F.ny * D - o * 0.5, F.c[2] + F.nz * D]; }), [[0.009, 0.0085], [0.0118, 0.0112], [0.0112, 0.0108], [0.0098, 0.0092], [0.0068, 0.0062]], { seg: 74, sec: RIB.filter((_, i) => i % 2 === 0), twist: 3, up: [0, 0, 1] }), (q * 3 + e) % 4 === 1 ? grey : hair);
  const tip = way(1); f.part(turn([[0.013, -0.02], [0.019, -0.014], [0.019, 0.014], [0.013, 0.02]], 14), hide, 'spine_03', tip); f.part(tuft(70, (_i, r) => ({ p: [tip[0] + (r() - 0.5) * 0.022, tip[1] - 0.008, tip[2] + (r() - 0.5) * 0.018], d: [(r() - 0.5) * 0.35, -1, 0.05], len: 0.085, r: 0.0046 }), 5), grey, 'spine_03');

  /* ── 허리: 넓은 가죽 띠, 놋쇠 버클, 주머니, 올가미 똬리 ── */
  K.belt({ mat: hide, l: 0.018, h: 0.05, gap: 0.02, th: 0.01, trim: { w: 0.005, h: 0.002, mat: dark } }); { const X = stick(B, 0, 0.043 * k0, 0.034); f.part(slab([0.06, 0.06], 0.044, [0.01, 0.01]), brass, 'pelvis', X); f.part(soft(0.036, 0.024, 0.01, 0.003), dark, 'pelvis', X.clone().multiply(M([0, 0, 0.004]))); }
  for (const [a, w] of [[-0.9, 0.07], [-1.5, 0.08], [2.5, 0.085]] as const) { const X = stick(B, a, 0.004, 0.05); f.part(slab([w * 0.92, w], 0.086, [0.038, 0.042]), hide, 'pelvis', X); f.part(slab([w * 1.06, w * 1.04], 0.036, [0.046, 0.044]), dark, 'pelvis', X.clone().multiply(M([0, 0.03, 0]))); f.part(ball(0.006, 0.006, 0.004, 8), brass, 'pelvis', X.clone().multiply(M([0, 0.018, 0.0235]))); }
  { const X = stick(B, 1.45, -0.055, 0.052), rope = m({ color: 0xc0a06a, kind: 'cloth', rough: 0.95, freq: 120, bump: 2.4 }); for (let i = 0; i < 4; i++) f.part(new THREE.TorusGeometry(0.088 + 0.004 * Math.sin(i * 2), 0.0075, 7, 30).scale(0.82, 1.08, 1), rope, 'pelvis', X.clone().multiply(M([0.004 * (i % 2), -0.004 * i, (i - 1.5) * 0.0115], [0.08 * (i - 1.5), 0.05, 0.3 * i]))); f.part(soft(0.02, 0.05, 0.052, 0.004), dark, 'pelvis', X.clone().multiply(M([0, 0.088, 0]))); }

  /* ── 팔다리 (왼쪽을 짓고 비춘다) ── */
  const mk = f.mark(), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;
  cover(f, shirt, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: 0.02, l1: AL + FL - 0.03, u: 22, v: 40, top: 'clavicle_l', ease: (l, a) => 0.012 + 1.5 * fold(AL, AL + FL)(l, a) - 0.004 * ramp(AL + 0.1, AL + FL, l), tone: (u, v) => 0.78 + 0.35 * n2(u * 16, v * 22, 5) });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.5, u: 24, v: 40, ease: (l, a) => 0.012 + 1.6 * fold(TL, TL + SL * 0.6)(l, a) - 0.012 * ramp(0.1, -0.02, l), tone: (u, v) => 0.74 + 0.4 * n2(u * 16, v * 26, 7) });
  // 팔뚝의 가죽 토시와 조임끈
  K.forearm({ mat: hide, trim: { w: 0.006, h: 0.002, mat: dark }, th: 0.008, gap: 0.013, flare: 0.012, full: true }); for (const l of [0.07, 0.12, 0.17]) f.plate({ on: K.fore, mat: dark, bone: 'lowerarm_l', th: 0.004, gap: 0.027, bev: 0.0015, cell: 0.03, out: [[-PI * K.fore.mean, l - 0.006], [PI * K.fore.mean, l - 0.006], [PI * K.fore.mean, l + 0.006], [-PI * K.fore.mean, l + 0.006]] });
  // 허벅지를 덮은 가죽 덧바지와 무릎까지 올라온 긴 장화
  K.cuisse({ mat: hide, th: 0.007, gap: 0.021, trim: { w: 0.005, h: 0.002, mat: dark } }); tall(f, K.shin, SL, boot, dark, brass); K.boot({ mat: boot, second: boot, sole: dark, k: 1.06, shaft: 0.13 });
  { const p = g.at('foot_l'); f.part(ring(0.052, 0.005, 24).rotateX(PI / 2), brass, 'foot_l', M([p.x, 0.074, p.z + 0.004], [0.1, 0, 0])); f.part(turn([[0, -0.003], [0.013, -0.003], [0.013, 0.003], [0, 0.003]], 7, 0.3).rotateZ(PI / 2), brass, 'foot_l', [p.x, 0.074, p.z - 0.078]); }
  f.mirror(mk);
}
/** 정강이를 감싼 장화 목: 위가 접혀 벌어지고 앞에 끈이 엇갈린다 */
function tall(f: Forge, on: Axis, L: number, mat: THREE.Material, edge: THREE.Material, pin: THREE.Material): void {
  drape(f, mat, { u: 26, v: 22, loop: true, lining: 0.006, at: (u, v) => { const a = u * TAU, l = mix(0.03, L + 0.03, v); return spot(on, a, l, 0.013 + 0.016 * ramp(0.12, 0.0, v) + 0.0035 * Math.sin(a * 2 + v * 17) * ramp(0.1, 0.3, v) + 0.004 * bell(0.82, 0.06, v) * Math.sin(v * 90)).toArray() as P3; }, keep: () => 1, tone: (u, v) => 0.75 + 0.35 * n2(u * 14, v * 18, 9), weigh: () => [['calf_l', 1]] }, edge);
  for (const l of [0.075, 0.215]) { f.plate({ on, mat: edge, bone: 'calf_l', th: 0.005, gap: 0.021 + (l < 0.1 ? 0.008 : 0), bev: 0.0015, cell: 0.03, out: [[-PI * on.mean, l - 0.009], [PI * on.mean, l - 0.009], [PI * on.mean, l + 0.009], [-PI * on.mean, l + 0.009]] }); f.part(slab([0.024, 0.024], 0.024, [0.007, 0.007]), pin, 'calf_l', stick(on, PI / 2, l, 0.03 + (l < 0.1 ? 0.008 : 0))); }
}

/* ───────────── 장총 ───────────── */
const GUN = { wood: 0x5a3520, dark: 0x2b2320, steel: 0x74777a, brass: 0x8a6830, wrap: 0x6d4a2e, cloth: 0x8d2f1f };
/** 총구와 노리쇠 자리 (오른손이 쥔 개머리목이 0, 앞이 +z). 온 길이 2.0 m */
const MUZ: P3 = [0, 0.055, 1.6], BOLT: P3 = [-0.024, 0.052, 0.045];
const rifle = once(() => {
  const L: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]> = [], rod = (p: P2[], k = 12) => turn(p.map(([z, r]): P2 => [r, z]), k, 0.5).rotateX(PI / 2), put = (c: number, q: THREE.BufferGeometry, m?: THREE.Matrix4) => L.push([c, q, m]);
  // 개머리: 볼이 닿는 데가 솟고 어깨받이에 놋쇠판을 댔다
  put(GUN.wood, sweep([[0, 0.022, 0.06], [0, 0.008, -0.01], [0, -0.004, -0.075], [0, -0.012, -0.17], [0, -0.03, -0.3], [0, -0.04, -0.375]], [[0.0195, 0.027], [0.0165, 0.0215], [0.0185, 0.028], [0.022, 0.05], [0.0235, 0.064], [0.022, 0.067]], { seg: 18, up: [0, 1, 0], sec: OCT, crease: 0.7 })); put(GUN.brass, sweep([[0, -0.04, -0.37], [0, -0.0415, -0.392]], [[0.0245, 0.07], [0.0225, 0.067]], { seg: 2, up: [0, 1, 0], sec: OCT, crease: 0.4 })); put(GUN.wood, soft(0.026, 0.026, 0.15, 0.01), M([0, 0.038, -0.215], [-0.05, 0, 0]));
  // 개머리에 새긴 눈금: 여섯씩 묶었다
  for (let i = 0; i < 12; i++) put(0xc9a26a, soft(0.0012, 0.02, 0.0024, 0.0004, 1), M([-0.0228, -0.028, -0.2 - i * 0.0085 - Math.floor(i / 6) * 0.01], [0.12, 0, 0])); for (const z of [-0.155, -0.142]) put(GUN.wrap, sweep(Array.from({ length: 9 }, (_, i): P3 => { const a = i / 8 * TAU; return [Math.sin(a) * 0.0235, -0.01 + Math.cos(a) * 0.046, z + 0.004 * Math.sin(a * 2)]; }), [[0.006, 0.0035]], { seg: 16 }));
  // 몸통과 방아쇠, 노리쇠 집
  put(GUN.dark, soft(0.044, 0.062, 0.24, 0.009), M([0, 0.045, 0.15])); put(GUN.steel, soft(0.047, 0.03, 0.2, 0.006), M([0, 0.052, 0.15])); put(GUN.brass, soft(0.05, 0.02, 0.05, 0.004), M([0, 0.03, 0.235])); put(GUN.dark, sweep([[0, 0.012, 0.1], [0, -0.028, 0.092], [0, -0.034, 0.055], [0, -0.012, 0.03]], [[0.005, 0.0024]], { seg: 12, sec: OCT })); put(GUN.brass, sweep([[0, 0.014, 0.068], [0, -0.006, 0.072], [0, -0.018, 0.066]], [[0.003, 0.003], [0.0022, 0.0022]], { seg: 6 })); put(GUN.dark, soft(0.034, 0.05, 0.075, 0.005), M([0, 0.005, 0.175]));
  // 앞나무와 긴 팔모 총열, 놋쇠 띠 넷
  put(GUN.wood, sweep([[0, 0.034, 0.255], [0, 0.03, 0.3], [0, 0.032, 0.62], [0, 0.038, 0.84], [0, 0.044, 0.86]], [[0.021, 0.026], [0.0245, 0.029], [0.0215, 0.025], [0.0175, 0.019], [0.012, 0.012]], { seg: 14, sec: OCT, up: [0, 1, 0], crease: 0.7 })); put(GUN.steel, sweep([[0, 0.055, 0.25], [0, 0.055, 0.7], [0, 0.055, 1.52]], [[0.0215, 0.0215], [0.0182, 0.0182], [0.0142, 0.0142]], { seg: 6, sec: Array.from({ length: 8 }, (_, i): P2 => [Math.cos((i + 0.5) / 8 * TAU), Math.sin((i + 0.5) / 8 * TAU)]), up: [0, 1, 0], crease: 0.4 }));
  for (const [z, r] of [[0.33, 0.034], [0.58, 0.031], [0.82, 0.027], [1.18, 0.021]] as const) put(GUN.brass, rod([[-0.011, r * 0.86], [-0.009, r], [0.009, r], [0.011, r * 0.86]], 12), M([0, z > 1 ? 0.055 : 0.043, z])); put(GUN.dark, rod([[1.5, 0.0145], [1.51, 0.024], [1.53, 0.0255], [1.585, 0.0255], [1.6, 0.0215], [1.6, 0.0095], [1.54, 0.008]], 12), M([0, 0.055, 0])); for (const s of [1, -1]) for (let i = 0; i < 3; i++) put(0x0b0a0a, soft(0.004, 0.022, 0.008, 0.001), M([s * 0.0235, 0.055, 1.535 + i * 0.018])); put(GUN.brass, soft(0.004, 0.024, 0.012, 0.0015), M([0, 0.084, 1.46]));
  // 긴 놋쇠 조준경
  for (const z of [0.09, 0.3]) put(GUN.dark, soft(0.022, 0.04, 0.02, 0.004), M([0, 0.088, z])); put(GUN.brass, rod([[-0.06, 0.017], [-0.055, 0.0235], [-0.015, 0.0235], [-0.005, 0.0175], [0.33, 0.0175], [0.345, 0.025], [0.405, 0.0265], [0.41, 0.023], [0.395, 0.022]], 16), M([0, 0.118, 0])); put(GUN.dark, rod([[0.14, 0.0205], [0.145, 0.0225], [0.185, 0.0225], [0.19, 0.0205]], 16), M([0, 0.118, 0])); put(GUN.dark, turn([[0.009, 0], [0.01, 0.016], [0, 0.018]], 10, 0.5), M([0, 0.138, 0.165])); put(GUN.dark, turn([[0.009, 0], [0.01, 0.014], [0, 0.016]], 10, 0.5).rotateZ(PI / 2), M([-0.02, 0.118, 0.165]));
  // 총열에 묶어 둔 붉은 천
  put(GUN.cloth, rod([[-0.02, 0.022], [-0.012, 0.0265], [0.012, 0.0265], [0.02, 0.022]], 10), M([0, 0.052, 0.95])); for (const s of [1, -1]) put(GUN.cloth, sweep([[s * 0.01, 0.03, 0.95], [s * 0.026, -0.03, 0.94], [s * 0.02, -0.1, 0.955], [s * 0.034, -0.155, 0.94]], [[0.008, 0.002], [0.014, 0.002], [0.013, 0.002], [0.005, 0.0015]], { seg: 10, up: [0, 0, 1] }));
  return dye(L);
});
const boltGeo = once(() => dye([[0xb9bec2, turn([[0, -0.05], [0.008, -0.05], [0.008, 0.02], [0, 0.02]], 10, 0.5).rotateX(PI / 2)], [0xb9bec2, sweep([[0, 0, -0.035], [-0.022, -0.004, -0.036], [-0.042, -0.018, -0.04]], [[0.0048, 0.0048], [0.004, 0.004]], { seg: 6 })], [0x2b2320, ball(0.0095, 0.0095, 0.0095, 10), M([-0.047, -0.022, -0.041])]]));
const lensGeo = once(() => turn([[0.021, 0], [0.016, 0.003], [0, 0.005]], 16, 0.8).rotateX(PI / 2));
const shellGeo = once(() => dye([[0xd9a94c, turn([[0, 0], [0.0075, 0], [0.0075, 0.045], [0.006, 0.052], [0, 0.052]], 8, 0.5)]]));
/** 밧줄 고리: 손에서 떨어지지 않는 줄과 머리 위에서 도는 둥근 올가미 */
class Rope { readonly mesh: THREE.Mesh; private g = new THREE.BufferGeometry(); private A: Float32Array; private N: Float32Array; private n = 46;
  constructor(mat: THREE.Material) { const n = this.n, m = 5, ix: number[] = []; this.A = new Float32Array(n * m * 3); this.N = new Float32Array(n * m * 3); for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); } this.g.setAttribute('position', new THREE.BufferAttribute(this.A, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * m * 3).fill(1), 3)); this.g.setAttribute('bindPos', new THREE.BufferAttribute(Float32Array.from({ length: n * m * 3 }, (_, i) => (i % 3 === 1 ? Math.floor(i / 3 / m) * 0.04 : 0.01 * (Math.floor(i / 3) % m))), 3)); this.g.setIndex(ix); this.mesh = new THREE.Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; }
  /** 손 a 에서 고리의 매듭까지 8점, 나머지는 고리 (가운데 c, 반지름 r, 기울기 tilt, 매듭의 각 w) */
  draw(a: THREE.Vector3, c: THREE.Vector3, r: number, tilt: number, w: number, thick: number): void { const n = this.n, m = 5, P: THREE.Vector3[] = [], on = (q: number) => new THREE.Vector3(c.x + Math.cos(q) * r, c.y + Math.sin(q - w + 0.6) * r * tilt, c.z + Math.sin(q) * r), k0 = on(w); for (let i = 0; i < n; i++) P.push(i < 9 ? a.clone().lerp(k0, i / 9).add(V([0, -0.05 * Math.sin(i / 9 * PI), 0])) : on(w + (i - 9) / (n - 10) * TAU));
    const t = V(), x = V(), y = V(), up = V([0.1, 1, 0.05]); for (let i = 0; i < n; i++) { t.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); x.crossVectors(up, t).normalize(); y.crossVectors(t, x); for (let j = 0; j < m; j++) { const q = j / m * TAU, o = (i * m + j) * 3; for (let e = 0; e < 3; e++) { const nn = x.getComponent(e) * Math.cos(q) + y.getComponent(e) * Math.sin(q); this.N[o + e] = nn; this.A[o + e] = P[i].getComponent(e) + nn * thick; } } } this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; }
  dispose(): void { this.g.dispose(); } }

/** 선 자세: 장총을 몸 앞에 비스듬히 세워 든다. 총구는 왼어깨 위로 솟는다 */
const STAND = REST([-0.19, 0.95, 0.24], [0.7, 0.66, 0.26], [-0.32, 0.02, 0.94], 1), AIM: [P3, P3, P3] = [[-0.118, 1.37, 0.345], [0.03, 0.0, 1], [0.02, 1, 0]];
const rifleGear = poleGear({
  right: { at: [0, -0.004, -0.022], f: [0.05, -0.16, 1], n: [1, 0, -0.05] }, left: { at: [0.002, 0.012, 0.4], f: [-0.8, 0.16, 0.5], n: [0.1, 1, 0] },
  stand: (G, T) => { G.set([STAND[0][0], STAND[0][1] + 0.005 * Math.sin(T * 1.5), STAND[0][2]], STAND[1], STAND[2]); G.l = 1; },
  walk: (G, T, go) => G.to([-0.17, 1.06 + 0.01 * Math.sin(T * 9), 0.24], [0.62, 0.66 + 0.02 * Math.sin(T * 9 + 1), 0.36], go, [-0.4, 0.05, 0.9], 1), get fall() { return fall; },
  build: ({ held, root, live, doll, fig, arms, bin }) => {
    const Wm = paint({ color: 0xffffff, kind: 'steel', metal: 0.42, rough: 0.46, freq: 60, bump: 0.9, chip: { color: 0x3a2a1e, amt: 0.16, freq: 30 } }, live), Gm = paint({ color: 0xffb040, kind: 'glow', glow: 1.7 }, live), Rm = paint({ color: 0xc9aa72, kind: 'cloth', rough: 0.95, freq: 150, bump: 2.2 }, live), fl = flashOf(0xff8a2a, 0xfff0c0), mz = new THREE.Object3D(), bolt = new THREE.Mesh(boltGeo(), Wm), rope = new Rope(Rm), out = new THREE.Mesh(shellGeo(), Wm); bin.push(Wm, Gm, Rm, fl, rope);
    const g = new THREE.Mesh(rifle(), Wm), le = new THREE.Mesh(lensGeo(), Gm); le.position.set(0, 0.118, 0.398); for (const o of [g, bolt, le]) { o.castShadow = o.receiveShadow = o !== le; o.frustumCulled = false; held.add(o); } mz.position.set(...MUZ); fl.o.scale.setScalar(0.34); mz.add(fl.o); held.add(mz); root.userData.muzzle = mz; root.add(rope.mesh, out); rope.mesh.visible = out.visible = false; out.frustumCulled = false; out.castShadow = true;
    const hand = V(), c = V(), inv = new THREE.Matrix4(), W = new THREE.Matrix4(), off = new THREE.Matrix4(), spineAt = fig.id('spine_02'); let shotAt = -9, free = V(), vel = V(), seen = false, tuck = 0; const A = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p1 = V(), p2 = V(), s1 = V(), e = V();
    return ({ T, dt, dead, fx }) => {
      fl.set(dead < 0 ? fx.fire ?? 0 : 0, Math.floor(T * 45) * 1.7); const open = fx.bolt ?? 0; bolt.position.set(BOLT[0] + 0.006, BOLT[1], BOLT[2] + 0.07 - 0.075 * open); bolt.rotation.z = -0.9 * Math.min(1, open * 3);
      // 구를 때: 총을 가슴에 끌어안아 몸통과 함께 돈다
      const want = dead < 0 ? fx.tuck ?? 0 : 0; tuck += (want - tuck) * (1 - Math.exp(-dt * 26)); if (tuck > 0.01) { inv.copy(root.matrixWorld).invert(); W.multiplyMatrices(inv, doll.bones[spineAt].matrixWorld).multiply(fig.inv[spineAt]); off.makeBasis(V([-0.2, 0.15, 0.97]).normalize(), V([0.55, 0.0, 0.1]).normalize(), V([0.35, 0.93, 0])); A.multiplyMatrices(W, off.lookAt(V(), V([-0.42, -0.9, 0.05]), V([0, 0, 1])).setPosition(-0.17, 0.78, 0.15)); held.matrix.decompose(p1, q1, s1); A.decompose(p2, q2, s1); held.matrix.compose(p1.lerp(p2, tuck), q1.slerp(q2, tuck), s1.set(1, 1, 1)); held.matrixWorldNeedsUpdate = true; }
      // 노리쇠를 젖히면 빈 탄피가 오른쪽으로 튀어나간다
      if (open > 0.6 && !seen) { seen = true; shotAt = T; inv.copy(root.matrixWorld).invert(); held.updateMatrixWorld(true); free = V([-0.03, 0.07, 0.12]).applyMatrix4(held.matrixWorld).applyMatrix4(inv); vel = V([-0.9 - 0.3 * rnd(T), 1.5, -0.2]); } if (open < 0.1) seen = false; const ft = T - shotAt; out.visible = ft < 0.9; if (out.visible) { out.position.set(free.x + vel.x * ft, Math.max(0.02, free.y + vel.y * ft - 4.9 * ft * ft), free.z + vel.z * ft); out.rotation.set(ft * 17, 1, ft * 11); }
      // 올가미: 오른손 위에서 돌다가 놓는 순간 사라진다 (그다음은 posse.ts 가 그린다)
      const k = dead < 0 ? fx.rope ?? 0 : 0; rope.mesh.visible = k > 0.02; if (rope.mesh.visible) { arms.wrist(0, hand); const w = -T * 15, r = 0.12 + 0.3 * k; c.set(hand.x + 0.09 * Math.cos(w * 0.5), hand.y + 0.24 + 0.05 * k, hand.z + 0.02); e.set(hand.x, hand.y + 0.09, hand.z + 0.02); rope.draw(e, c, r, 0.22, w, 0.0085); }
    };
  },
});

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 쏘는 자세: 왼발을 크게 내디디고 뒷다리로 버틴다. a 자세 · k 반동 · w 노리쇠를 당기는 정도 */
const stance = (a: number, k: number, w = 0, low = 1): Bend => ({ thigh_l: [-0.42 * a * low - 0.04 * k, 0.06 * a, 0], calf_l: [0.48 * a * low + 0.1 * k, 0, 0], foot_l: [-0.06 * a * low, 0, 0], thigh_r: [0.16 * a * low + 0.05 * k, -0.24 * a, 0], calf_r: [0.3 * a * low + 0.28 * k, 0, 0], foot_r: [-0.44 * a * low - 0.24 * k, 0, 0], spine_01: [0.06 * a - 0.08 * k, -0.14 * a, 0], spine_02: [0.08 * a - 0.16 * k, -0.2 * a - 0.05 * k, 0], spine_03: [0.05 * a - 0.16 * k + 0.03 * w, -0.2 * a - 0.14 * k - 0.06 * w, 0], neck_01: [0.03 * a, 0.12 * a, 0], Head: [0.03 * a - 0.1 * k, 0.36 * a + 0.06 * k, 0.15 * a - 0.05 * k - 0.07 * w] });
const HIT = 0.34;
/** 반동의 길: 총이 뒤로 밀리고 총구가 크게 들렸다가 무게로 내려앉는다 */
const aimAt = (G: Pose, a: number, k: number, yaw = 0, y = 0, z = 0) => G.to([AIM[0][0] + 0.02 * k, AIM[0][1] + y + 0.028 * k, AIM[0][2] + z - 0.105 * k], [AIM[1][0] + yaw - 0.05 * k, 0.36 * k, 1], a, AIM[2]);
/** 노리쇠: 오른손이 개머리목을 떠나 노리쇠를 젖혀 당겼다 밀어 넣는다 (s 초에 시작) */
const work = (t: number, s: number) => hump(s + 0.08, s + 0.17, s + 0.22, s + 0.32, t), reachBolt = (t: number, s: number) => hump(s, s + 0.08, s + 0.32, s + 0.42, t);
/** 한 발: 0.34초에 쏜다. 총이 어깨를 때려 뒷발이 밀리고, 0.62초부터 노리쇠를 당긴다 */
const single: Act = play({ keys: [[0, 'idle', 0.2], [1.42, 'idle', 1.5]], hit: HIT, heat: (t) => 1 + 1.2 * bell(HIT + 0.02, 0.09, t), sway: (t) => { const a = hump(0, 0.24, 1.0, 1.38, t), k = kick(t, HIT, 6.5); return { up: -0.05 * a - 0.02 * k, fwd: 0.07 * a - 0.15 * kick(t, HIT, 3.6) * ramp(1.35, 0.9, t) }; }, bend: (t) => stance(hump(0, 0.24, 1.0, 1.4, t), kick(t, HIT, 5.5), reachBolt(t, 0.6)) },
  { gun: (t, G) => { const a = hump(0, 0.22, 1.0, 1.38, t); aimAt(G, a, kick(t, HIT, 6), 0, -0.05 * reachBolt(t, 0.6)); G.to([-0.12, 1.29, 0.31], [0.1, 0.2, 1], a * reachBolt(t, 0.6) * 0.8, [-0.25, 1, 0]); G.r = 1 - reachBolt(t, 0.6); }, hand: (t, A) => boltHand(t, 0.6, A), fx: (t) => ({ fire: t >= HIT ? Math.max(0, 1 - (t - HIT) / 0.09) : 0, bolt: work(t, 0.6) }) });
/** 두 번째 한 발: 오른발로 옮겨 디디며 허리에서 어깨로 끌어올려 쏘고, 총구를 하늘로 넘기며 버틴다 */
const second: Act = play({ keys: [[0, 'idle', 1.2], [1.42, 'idle', 2.5]], hit: HIT, heat: (t) => 1 + 1.2 * bell(HIT + 0.02, 0.09, t), sway: (t) => { const a = hump(0, 0.24, 1.0, 1.38, t), k = kick(t, HIT, 6.5); return { up: -0.09 * a - 0.02 * k, fwd: 0.03 * a - 0.17 * kick(t, HIT, 3.4) * ramp(1.35, 0.9, t) }; }, bend: (t) => { const a = hump(0, 0.24, 1.0, 1.4, t), k = kick(t, HIT, 4.6); return { ...stance(a, k * 1.15, reachBolt(t, 0.66), 1.3) }; } },
  { gun: (t, G) => { const a = hump(0, 0.24, 1.0, 1.38, t); G.to([-0.24, 1.08, 0.2], [0.05, -0.1, 1], hump(0, 0.1, 0.12, 0.26, t), [0.1, 1, 0]); aimAt(G, ramp(0.08, 0.27, t) * ramp(1.38, 1.0, t) * (a > 0 ? 1 : 0), 1.35 * kick(t, HIT, 4.6), 0, -0.04); G.to([-0.12, 1.27, 0.3], [0.1, 0.25, 1], reachBolt(t, 0.66) * 0.8, [-0.25, 1, 0]); G.r = 1 - reachBolt(t, 0.66); }, hand: (t, A) => boltHand(t, 0.66, A), fx: (t) => ({ fire: t >= HIT ? Math.max(0, 1 - (t - HIT) / 0.09) : 0, bolt: work(t, 0.66) }) });
type Hands2 = Parameters<NonNullable<NonNullable<Parameters<typeof play>[1]>['hand']>>[1];
function boltHand(t: number, s: number, A: Hands2): void { const a = reachBolt(t, s), w = work(t, s); A.put(0, [-0.2 - 0.03 * w, 1.34 + 0.01 * w, 0.275 - 0.09 * w], [0.35, 0.25, 0.85], [0.75, -0.35, -0.3], a); }
/** 올가미 던지기: 총을 왼손에 내리고 오른손으로 고리를 머리 위에서 돌리다 0.25초에 놓는다 */
export const LASSO_AT = 0.25; // 0.45초에 떨어진다 (rove.ts LASSO.late)
const LA = 0.45, PL = pace(LA, LASSO_AT);
const lasso: Act = play(PL.act({ keys: [[0, 'idle', 0], [1.05, 'idle', 1]], heat: () => 1, sway: (t) => { const a = hump(0.02, 0.24, 0.34, 0.45, t), b = hump(0.36, 0.48, 0.62, 1.0, t); return { fwd: -0.06 * a + 0.14 * b, up: -0.02 * a - 0.05 * b, yaw: -0.18 * a + 0.12 * b }; },
  bend: (t) => { const a = hump(0, 0.22, 0.34, 0.46, t), b = hump(0.36, 0.48, 0.64, 1.02, t), w = Math.sin(t * 15) * a; return { thigh_l: [-0.22 * a - 0.46 * b, 0, 0], calf_l: [0.28 * a + 0.5 * b, 0, 0], foot_l: [-0.06 * a - 0.04 * b, 0, 0], thigh_r: [0.08 * a + 0.2 * b, -0.1 * a, 0], calf_r: [0.24 * a + 0.24 * b, 0, 0], foot_r: [-0.3 * a - 0.44 * b, 0, 0], spine_01: [-0.05 * a + 0.1 * b, -0.12 * a + 0.12 * b, 0.03 * w], spine_02: [-0.1 * a + 0.14 * b, -0.18 * a + 0.2 * b, 0.05 * w], spine_03: [-0.1 * a + 0.12 * b, -0.2 * a + 0.26 * b, 0.04 * w], clavicle_r: [0, 0, -0.16 * a], Head: [0.06 * a - 0.16 * b, 0.4 * a - 0.44 * b, 0] } as Bend; } }),
  { fx: (r) => ({ rope: hump(0.05, 0.2, 0.42, 0.45, PL.q(r)) }), gun: PL.f((t, G: Pose) => { const a = hump(0, 0.13, 0.7, 1.02, t); G.to([0.2, 0.86, -0.06], [0.24, 0.86, 0.42], a, [0, -0.2, 1], 1, 1, 0); G.r = 1 - a; }), hand: PL.f((t, A: Hands2) => { const a = hump(0, 0.16, 0.32, 0.43, t), b = hump(0.34, LA, 0.56, 0.78, t), c = hump(0.58, 0.74, 0.78, 1.02, t), w = -t * 15; A.put(0, [-0.2 + 0.06 * Math.cos(w), 1.76 + 0.02 * Math.sin(w), 0.02 + 0.07 * Math.sin(w)], [0.1, 0.95, 0.1], [0.3, 0.1, 0.9], a); A.put(0, [-0.12, 1.5, 0.58], [0.1, 0.12, 1], [0, -1, 0.1], b); A.put(0, [-0.2, 1.12, 0.46], [0.2, -0.35, 0.9], [0.3, -0.9, -0.2], c); }) });
/** 연막 구르기: 연막통을 발밑에 떨구며 몸을 던져 0.15~0.62초에 한 바퀴 구르고, 한 무릎으로 멈춰 총을 다시 겨눈다 */
export const ROLL_SEC = 0.62;
const roll: Act = play({ whole: true, keys: [[0, 'roll', 0.06], [0.14, 'roll', 0.2], [0.5, 'roll', 0.92], [0.68, 'roll', 1.16], [0.86, 'crouchWalk', 0.1], [1.12, 'idle', 0.4]], firm: (t) => 0.5 * hump(0.04, 0.14, 0.5, 0.7, t), sway: (t) => ({ up: -0.05 * hump(0.6, 0.72, 0.8, 1.05, t) }) },
  { fx: (t) => ({ tuck: hump(0, 0.1, 0.58, 0.7, t), free: hump(0, 0.05, 0.62, 0.72, t) }), gun: (t, G) => { const a = hump(0.0, 0.08, 0.6, 0.72, t); G.r = G.l = 1 - a; G.to([-0.16, 0.98, 0.32], [0.22, 0.12, 1], hump(0.58, 0.74, 0.84, 1.1, t), [0, 1, 0]); } });
/** 정조준: 한쪽 무릎을 꿇고 숨을 멈춘 채 겨누다 0.7초에 한 발. 안경의 불빛이 차오른다 */
export const DEAD_AT = 0.7; // 규칙의 EYE.aim
const deadeye: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.6, 'idle', 1.4]], heat: (t) => 1 + 2.4 * ramp(0.1, DEAD_AT, t) * ramp(1.4, 0.8, t), sway: (t) => { const a = hump(0, 0.22, 1.15, 1.54, t), k = kick(t, DEAD_AT, 4); return { up: -0.41 * a + 0.015 * k, fwd: 0.04 * a - 0.16 * k * ramp(1.5, 1.0, t) }; },
  bend: (t) => { const a = hump(0, 0.22, 1.15, 1.56, t), k = kick(t, DEAD_AT, 4.4), b = 0.006 * Math.sin(t * 5) * (1 - ramp(0.2, 0.6, t)) * a; return { ...stance(0, k), thigh_l: [-1.42 * a, 0.12 * a, 0], calf_l: [1.44 * a, 0, 0], foot_l: [0, 0, 0], thigh_r: [-0.06 * a, -0.42 * a, 0], calf_r: [1.48 * a, 0, 0], foot_r: [-0.5 * a, 0, 0], spine_01: [0.1 * a - 0.06 * k, -0.12 * a, 0], spine_02: [0.12 * a - 0.14 * k + b, -0.18 * a, 0], spine_03: [0.08 * a - 0.16 * k, -0.2 * a - 0.14 * k, 0], Head: [-0.02 * a - 0.08 * k, 0.4 * a, 0.18 * a - 0.05 * k] } as Bend; } },
  { fx: (t) => ({ fire: t >= DEAD_AT ? Math.max(0, 1 - (t - DEAD_AT) / 0.14) : 0, free: 1 }), gun: (t, G) => { const a = hump(0, 0.2, 1.15, 1.54, t); aimAt(G, a, 1.5 * kick(t, DEAD_AT, 4.2), 0, 0.0 + 0.003 * Math.sin(t * 5) * ramp(0.6, 0.25, t)); } });
/** 정오의 여섯 발: 두 다리를 벌리고 서서 해를 올려다보며 숨을 고른다. 0.8초부터 0.25초마다 한 발씩, 겨눈 채 몸을 돌려 가며 여섯 번 */
export const NOON_AT = [0.8, 1.05, 1.3, 1.55, 1.8, 2.05]; // 규칙의 NOON
const beat = (t: number, d: number) => NOON_AT.reduce((n, s) => Math.max(n, kick(t, s, d)), 0), turnTo = (t: number) => { const Y = [0, 0.12, -0.1, 0.06, -0.12, 0.02]; let y = 0; NOON_AT.forEach((s, i) => { const p = i ? Y[i - 1] : 0; if (t > s - 0.2) y = mix(p, Y[i], ramp(s - 0.2, s - 0.05, t)); }); return y * ramp(2.65, 2.3, t); };
const noon: Act = play({ whole: true, keys: [[0, 'idle', 0], [2.85, 'idle', 2]], heat: (t) => 1.2 + 2.2 * ramp(0.2, 0.7, t) * ramp(2.65, 2.25, t), sway: (t) => { const c = hump(0.0, 0.2, 0.42, 0.64, t), a = hump(0.44, 0.7, 2.25, 2.72, t), k = beat(t, 9); return { up: 0.015 * c - 0.1 * a - 0.02 * k, fwd: -0.07 * k, yaw: 0.4 * turnTo(t) }; },
  bend: (t) => { const c = hump(0.0, 0.2, 0.42, 0.64, t), a = hump(0.44, 0.7, 2.25, 2.74, t), k = beat(t, 9), y = turnTo(t); const s = stance(a, 0.7 * k, 0, 1.25); return { ...s, thigh_l: [s.thigh_l[0], 0.1 * a, -0.1 * (a + c)], thigh_r: [s.thigh_r[0], s.thigh_r[1], 0.1 * (a + c)], spine_02: [s.spine_02[0] - 0.08 * c, s.spine_02[1] + 0.3 * y, 0], spine_03: [s.spine_03[0] - 0.12 * c, s.spine_03[1] + 0.35 * y, 0], neck_01: [-0.14 * c, 0.12 * a, 0], Head: [s.Head[0] - 0.42 * c, s.Head[1] + 0.2 * c, s.Head[2]] } as Bend; } },
  { fx: (t) => { const q = NOON_AT.filter((s) => t >= s).pop(); return { fire: q === undefined ? 0 : Math.max(0, 1 - (t - q) / 0.1), bolt: 0 }; }, gun: (t, G) => { const c = hump(0.0, 0.19, 0.42, 0.62, t), a = hump(0.43, 0.69, 2.27, 2.72, t), y = turnTo(t); G.to([-0.27, 1.0, 0.1], [-0.12, 0.98, 0.1], c, [0.2, 0.1, 1], 0); aimAt(G, a, 0.8 * beat(t, 9), 0.55 * y, -0.02); G.p.x += 0.16 * y * a; }, hand: (t, A) => { const c = hump(0.02, 0.2, 0.4, 0.58, t); A.put(1, [0.12, 1.72, 0.24], [-0.75, 0.3, 0.3], [0.1, -0.6, 0.75], c); } }); // 왼손을 이마에 대어 해를 가린다
/** 쓰러짐: 맞고 뒤로 휘청이며 총을 짚고 버티다, 총이 미끄러지며 옆으로 무너진다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.2, 'hit', 0.22], [0.6, 'kneel', 0.66], [0.95, 'kneel', 0.72], [1.5, 'death', 1.9], [2.6, 'death', 2.4]], heat: (t) => 1.1 - ramp(0.4, 1.7, t), sway: (t) => ({ fwd: -0.05 * hump(0.05, 0.15, 0.25, 0.5, t), up: 0.012 * hump(1.48, 1.55, 1.58, 1.7, t) }),
  bend: (t) => { const s = hump(0.45, 0.66, 0.9, 1.2, t); return { spine_01: [0.1 * s, 0, 0], spine_02: [0.14 * s, 0, 0.03 * s], neck_01: [0.12 * s, 0, 0], Head: [0.2 * s, 0, 0] } as Bend; } };
play(fall, { gun: (t, G) => { G.to([-0.2, 0.95, 0.4], [0.02, 0.99, 0.08], hump(0.2, 0.55, 0.9, 1.1, t), [0, -0.08, 1], 1, 1, -0.05); const d = ramp(0.92, 1.42, t); G.to([-0.42, 0.045, 0.32], [-0.25, 0.012, 0.97], d, [1, 0.06, 0.2], 0, 0); const s = fall.sway!(t); G.p.y -= (s.up ?? 0) * d; G.p.z -= (s.fwd ?? 0) * d; } });
export const kayaMoves: Moves = {
  // 서두르지 않는 긴 걸음: 발뒤꿈치부터 디디고 어깨는 흔들리지 않는다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.05, heft: 0.15, lean: 0.05, poise: 0.55, gear: rifleGear,
  gait: (ph) => { const s = Math.sin(ph * TAU), d = 0.5 + 0.5 * Math.cos(ph * TAU * 2); return { up: 0.012 * d, bend: { pelvis: [0, 0.07 * s, 0.03 * s], spine_01: [0.02, -0.04 * s, -0.03 * s], spine_02: [0.03, -0.05 * s, 0], spine_03: [0.02, 0.05 * s, 0], Head: [-0.06, -0.03 * s, 0] } }; },
  attacks: [single, second], casts: { ky_lasso: lasso, ky_roll: roll, mech_kaya: deadeye, ult: noon }, death: fall,
  clothLooks: [{ color: 0x4a2f1f, kind: 'hide', rough: 0.78, freq: 60, bump: 1, chip: { color: 0x7a5638, amt: 0.2, freq: 16 } }, { color: 0xb59d72, kind: 'cloth', rough: 0.97, freq: 190, bump: 2.2 }],
  cloth: [ // 가죽 외투의 뒷자락 두 폭과 목도리의 뒷자락
    ...[1, -1].map((s) => ({ bone: 'pelvis', look: 0, len: 0.62, rows: 8, flare: 1.35, stiff: 0.2, wind: 0.6, pleat: [2, 0.012] as [number, number], crisp: [0.85, 0.7] as [number, number], drop: [0.05 * s, -1, -0.16] as P3, top: Array.from({ length: 6 }, (_, i): P3 => { const a = PI - s * (0.03 + i * 0.27); return [Math.sin(a) * 0.158, 0.955, -0.004 + Math.cos(a) * 0.135] as P3; }).sort((p, q) => q[0] - p[0]), hem: (u: number) => 0.94 + 0.06 * Math.sin(u * 5) })),
    { bone: 'spine_03', look: 1, len: 0.42, rows: 7, flare: 1.4, stiff: 0.1, wind: 1.1, pleat: [2, 0.007], drop: [0.12, -1, -0.4], hem: (u) => 0.86 + 0.14 * Math.sin(u * 21), top: [[0.1, 1.512, -0.172], [0.07, 1.514, -0.19], [0.036, 1.514, -0.196], [0.0, 1.512, -0.196]] }],
};
/** 귀환 자세 (home.ts): 총을 어깨에 메고 전단 뭉치를 펼쳐 한 장을 확인한 뒤 접는다 */
export const kayaHome: Act = play({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, heat: (t) => 1 + 0.8 * ramp(1, 2, t), bend: (t) => { const a = ramp(0.4, 1.1, t) * ramp(3.6, 3.1, t), b = ramp(3.3, 3.9, t); return { spine_02: [0.03 * a, 0, 0], spine_03: [0.05 * a - 0.03 * b, 0, 0], neck_01: [0.14 * a, 0, 0], Head: [0.26 * a - 0.12 * b, 0.12 * a, 0.03 * a] } as Bend; } },
  { gun: (t, G) => G.to([-0.2, 1.17, 0.2], [0.06, 0.78, -0.62], ramp(0.1, 0.7, t), [0, 0.62, 0.78], 0), hand: (t, A) => { const a = ramp(0.35, 1.0, t) * ramp(3.7, 3.1, t), b = ramp(3.4, 4.0, t); A.put(1, [0.17, 1.24, 0.3], [-0.6, 0.45, 0.35], [-0.2, 0.3, -0.95], a); A.put(1, [0.2, 1.5, 0.2], [-0.35, 0.92, 0.1], [-0.4, -0.1, 0.8], b); } });
