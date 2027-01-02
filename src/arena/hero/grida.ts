/**
 * 그리다: 눈사태 장군. 풍상을 겪은 얼굴, 뒤로 빗어 넘겨 왼쪽 어깨 앞으로 내린 굵은 붉은 땋은 머리,
 * 목에 붙는 선 깃과 푸른 빛줄이 흐르는 은회색 갑옷, 어깨를 덮는 두 겹 망토. 얼음 돌을 박은 전투 망치.
 */
import * as THREE from 'three';
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { drape } from './echo';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI, tuft } from './kit';
import { RIB } from './face';
import { mold } from './mold';
import { bell, comb, crease, hairline, headOf, lockGeo, mix, rnd, scalp, skullOf, type P3 } from './lady';
import { band, four, mantle, track, type MantleCut } from './mantle';
import type { Mats } from './velo';
import type { Moves } from './actor';
import { hew, hewAt } from './hew';

const TAU = PI * 2;
/** 아래 겹: 목에서 위팔 가운데까지. 두꺼운 천이라 주름이 크고 드물다 */
const LOW: MantleCut = { square: 0.8, apart: 0.42, rows: [[0, 1.535, 0.084, 0.084, 0.092, -0.012], [0.1, 1.53, 0.102, 0.1, 0.113, -0.016], [0.25, 1.515, 0.165, 0.132, 0.147, -0.025], [0.4, 1.487, 0.228, 0.158, 0.172, -0.035], [0.52, 1.432, 0.27, 0.178, 0.192, -0.042], [0.68, 1.335, 0.296, 0.196, 0.209, -0.046], [0.85, 1.235, 0.314, 0.206, 0.222, -0.046], [1, 1.145, 0.33, 0.212, 0.232, -0.044]], fold: (a, v) => (0.012 * (0.5 + 0.5 * Math.sin(a * 4 + 0.9 * Math.sin(a * 1.7 + 1))) ** 1.6 - 0.004) * ramp(0.5, 1, v) };
/** 위 겹: 목 옆에서 섰다가 바깥으로 접혀 어깨를 덮는 깃 */
const TOP: MantleCut = { square: 0.8, apart: 0.42, rows: [[0, 1.528, 0.09, 0.092, 0.098, -0.012], [0.12, 1.566, 0.099, 0.104, 0.111, -0.013], [0.2, 1.573, 0.11, 0.115, 0.122, -0.015], [0.3, 1.555, 0.138, 0.128, 0.139, -0.021], [0.45, 1.533, 0.202, 0.152, 0.167, -0.031], [0.6, 1.504, 0.257, 0.176, 0.192, -0.04], [0.76, 1.443, 0.296, 0.196, 0.212, -0.045], [1, 1.345, 0.318, 0.209, 0.226, -0.046]] };
const lowOpen = (v: number): number => 0.42 + 0.62 * ramp(0.2, 1, v), topOpen = (v: number): number => 0.34 + 0.36 * ramp(0.2, 0.75, v) + 0.5 * ramp(0.72, 1, v) ** 2;
/** 아래 겹이 등 쪽에서 끝나는 자리 */
const SIDE = 2.42;
/** 풍상을 겪은 중년: 턱과 광대는 단단하게 두고 조금만 누그러뜨린다 */
const face = () => mold({ old: 0.45, 'cheek-bones-incr': 0.68, 'x-mouth-corner-puller': 0.14, 'chin-width-decr': 0.34, 'head-oval': 0.34, 'eye-scale-incr': 0.3 }, { brow: { y: 0.0178, arch: 0.0042, th: 0.0023 }, lipK: 0.7 });

export function grida(f: Forge, m: Mats): void {
  const plate = m({ color: 0x7e8d9d, kind: 'steel', metal: 0.42, rough: 0.42, freq: 40, bump: 1.2 }), steel = m({ color: 0x56667a, kind: 'steel', metal: 0.8, rough: 0.38, freq: 60 }), under = m({ color: 0x2a3644, kind: 'cloth', metal: 0.15, rough: 0.75, freq: 150 }), cape = m({ color: 0x84929f, kind: 'cloth', rough: 0.86, freq: 260, bump: 1.1 }), fur = m({ color: 0xc3ced8, kind: 'cloth', rough: 0.9, freq: 60, bump: 0.7 });
  const blue = m({ color: 0x4fa8ff, kind: 'glow', glow: 2.6, pulse: 0.15 }), skin = m({ color: 0xdfae97, kind: 'stone', rough: 0.6, freq: 60, bump: 0.14 }), hair = m({ color: 0x8a3414, kind: 'steel', metal: 0, rough: 0.58, freq: 140, bump: 0.7 }), lock = m({ color: 0x65230d, kind: 'steel', metal: 0, rough: 0.62, freq: 140, bump: 0.7 }), white = m({ color: 0xe8eaec, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x3f6f96, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0d12, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const ice = m({ color: 0xa9d8ff, kind: 'stone', rough: 0.08, metal: 0.2, freq: 22, bump: 0.7, coat: 1, crack: { freq: 7, w: 0.035, color: 0x6fc4ff, glow: 1.9, spread: 0.6, dark: 0.9 } }), leather = m({ color: 0x3a3f49, kind: 'hide', rough: 0.6, freq: 80 });
  const T = { w: 0.005, h: 0.0025, mat: steel }, P = { mat: plate, trim: T }; f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, H = g.at('Head');

  /* ── 가슴: 매끈한 판에 Y 자로 갈라지는 푸른 빛줄 ── */
  K.chest({ ...P, pec: 0.03, ridge: 0.003, th: 0.022, grooves: [{ line: [[0, 0.24], [0, 0.4], [0.034, 0.485], [0.1, 0.535]], w: 0.0042, d: 0.006, mat: blue, both: true }, { line: [[0.055, 0.25], [0.1, 0.33], [0.165, 0.4], [0.155, 0.47]], w: 0.0038, d: 0.006, mat: blue, both: true }] });
  K.lames(4, { ...P, step: 0.042, h: 0.06, w: 0.18 }); K.spine({ ...P }); K.belt({ mat: leather, l: 0.03, h: 0.05, trim: T }); f.part(turn([[0, 0.02], [0.03, 0.016], [0.044, 0.004], [0.046, 0]], 6).rotateX(PI / 2), steel, 'pelvis', [0, g.at('pelvis').y + 0.045, 0.142]); f.part(ball(0.017, 0.017, 0.01, 12), blue, 'pelvis', [0, g.at('pelvis').y + 0.045, 0.164]);

  /* ── 선 깃: 목에 붙는 매끈한 두 폭 ── */
  const neck = (a: number, v: number, off = 0): P3 => { const [y, rx, rf, rb, cz] = track([[0, 1.4, 0.16, 0.176, 0.13, -0.012], [0.16, 1.45, 0.14, 0.158, 0.122, -0.012], [0.3, 1.484, 0.1, 0.116, 0.104, -0.011], [0.42, 1.508, 0.078, 0.084, 0.084, -0.009], [0.66, 1.54, 0.0715, 0.076, 0.076, -0.004], [0.93, 1.566, 0.0705, 0.074, 0.074, 0.002], [1, 1.568, 0.066, 0.069, 0.069, 0.002]], v), C = Math.cos(a); return [Math.sin(a) * (rx + off), y - 0.024 * ramp(0.45, 1, v) * (0.5 + 0.5 * C), cz + C * ((C > 0 ? rf : rb) + off)]; };
  drape(f, plate, { loop: true, u: 48, v: 20, lining: 0.006, at: (u, v) => { const a = PI + u * TAU; return neck(a, v, 0.003 * bell(0.9, 0.05, v) - 0.003 * bell(0.62, 0.02, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))))); }, keep: () => 1, tone: (u) => 1 - 0.45 * bell(0.62, 0.025, Math.abs(Math.atan2(Math.sin(PI + u * TAU), Math.cos(PI + u * TAU)))), weigh: (_p, _u, v) => { const k = 0.9 * ramp(0.25, 0.75, v); return [['neck_01', k], ['spine_03', 1 - k]]; } });
  for (const s of [1, -1]) f.part(sweep([[0.2, 0.78], [0.29, 0.62], [0.38, 0.62], [0.47, 0.8]].map(([a, v]) => neck(s * a, v, 0.002)), [[0.001, 0.0015], [0.0024, 0.003], [0.0024, 0.003], [0.001, 0.0015]], { seg: 12 }), blue, 'neck_01');

  /* ── 얼굴과 뒤로 빗어 넘긴 머리 ── */
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13, S = skullOf(E, EK);
  const hide = headOf(f, face(), { skin, hair, lock, brow: lock, white, iris, pupil }, E, EK, { arch: 0.0006, rise: 0.0006, thin: 0.95 }); crease(hide, E, EK, [{ p: [[0.018, -0.03], [0.026, -0.043], [0.029, -0.058]], w: 0.0022, d: 0.0012, both: true }, { p: [[-0.03, 0.052], [0, 0.049], [0.03, 0.052]], w: 0.0018, d: 0.0008 }, { p: [[0.05, 0.004], [0.058, 0.009]], w: 0.0016, d: 0.0008, both: true }], 0.16);
  f.part(scalp(S, 0.004), lock, 'Head'); const knot = [2.72, -0.42];
  for (let tier = 0; tier < 3; tier++) { const N = [30, 22, 15][tier]; for (let i = 0; i < N; i++) { const q = (i + 0.5 + 0.5 * (rnd(i + tier * 40) - 0.5)) / N * 2 - 1, a = q * 1.72, e = hairline(a) + [0.02, 0.2, 0.42][tier] * (1 - 0.35 * Math.abs(q)), side = a < -0.25 ? -TAU : 0, p = comb(S, a, e, knot[0] + 0.24 * (rnd(i + 5) - 0.5) + side, knot[1] + 0.26 * (rnd(i + 17) - 0.4), [0.004, 0.009, 0.0125][tier] * (0.8 + 0.4 * rnd(i + 30)), 1.3, 8, 0.005); f.part(lockGeo(p, [0.0084, 0.0088, 0.0092][tier] * (0.8 + 0.4 * rnd(i + 9)), { seg: 10, tip: 0.5, up: [0.5 * Math.sin(a), 0.8, 0.4], flat: 0.5 }), (i + tier) % 4 === 1 ? lock : hair, 'Head'); } }
  // 귀 위와 목덜미: 옆머리를 귀 뒤로 넘겨 매듭으로 모은다
  for (const s of [1, -1]) for (let i = 0; i < 17; i++) { const t = (i + 0.5) / 17, r = rnd(i + 200), end = s > 0 ? knot[0] - 0.12 : knot[0] - TAU + 0.12, k0 = s * mix(0.95, 1.5, t), p = [S(k0, mix(0.42, 0.03, t), 0.003), S(s * mix(1.32, 1.68, t), mix(0.38, 0.14, t), 0.0075), S(s * mix(1.75, 1.95, t), mix(0.26, 0.0, t), 0.0095), S(mix(s * 2.1, end, 0.3), mix(0.05, -0.28, t), 0.01), S(mix(s * 2.3, end, 0.65), mix(-0.15, -0.42, t), 0.011), S(end, knot[1] - 0.06 * r, 0.013)]; f.part(lockGeo(p, 0.0078 * (0.8 + 0.4 * r), { seg: 12, tip: 0.5, flat: 0.5, up: [s, 0.2, 0] }), i % 4 === 1 ? lock : hair, 'Head'); }
  for (let i = 0; i < 15; i++) { const a = mix(1.95, TAU - 1.95, (i + 0.5) / 15); f.part(lockGeo([S(a, hairline(a > PI ? a - TAU : a) - 0.02, 0.003), S(mix(a, knot[0], 0.35), mix(hairline(a > PI ? a - TAU : a), knot[1], 0.4) + 0.05, 0.008), S(mix(a, knot[0], 0.72), knot[1] + 0.02, 0.011), S(knot[0], knot[1], 0.012)], 0.008, { seg: 8, tip: 0.5, flat: 0.5 }), i % 4 === 1 ? lock : hair, 'Head'); }

  /* ── 두 겹 망토 ── */
  const low = mantle(f, LOW), top = mantle(f, TOP);
  const lay = (M: typeof low, open: (v: number) => number, side: number, u: number, v: number, thick: number) => { const spot = (x: number, y: number): [number, number] => side ? [side > 0 ? mix(open(y), SIDE, x) : mix(-SIDE, -open(y), x), y] : [mix(open(y), TAU - open(y), x), y], rim = (x: number, y: number) => Math.max(bell(0.011, 0.008, Math.min(x, 1 - x)), bell(0.972, 0.022, y)); drape(f, cape, { u, v, lining: thick, at: (x, y) => M.at(...spot(x, y), 0.006 * rim(x, y)), out: (x, y) => M.out(...spot(x, y)), keep: () => 1, weigh: (_p, x, y) => M.on(...spot(x, y)), tone: (x, y) => 0.86 + 0.16 * rim(x, y) - 0.12 * bell(0.026, 0.006, Math.min(x, 1 - x)) }); };
  // 위 겹은 등까지 한 장으로, 아래 겹은 두 팔을 덮는 좌우 두 폭으로. 등은 바람을 타는 뒷자락이 잇는다
  lay(top, topOpen, 0, 74, 21, 0.009);
  for (const s of [1, -1]) { lay(low, lowOpen, s, 26, 20, 0.008); band(f, low, blue, [[s * 1.08, 0.62], [s * 1.2, 0.83], [s * 1.6, 0.875], [s * 2.4, 0.875]], 0.007); band(f, top, blue, [[s * 0.78, 0.5], [s * 0.86, 0.74], [s * 1.25, 0.86], [s * 3.02, 0.87]], 0.006); }

  /* ── 땋은 머리: 왼쪽 귀 뒤에서 모여 망토 위로 넘어와 왼가슴으로 내려온다 ── */
  const root = S(knot[0], knot[1], 0.012), PATH: P3[] = [root, [root[0] + 0.036, root[1] - 0.05, root[2] + 0.024], [0.128, 1.59, -0.045], [0.142, 1.565, 0.02], [0.138, 1.545, 0.085], [0.13, 1.49, 0.146], [0.124, 1.42, 0.182], [0.118, 1.34, 0.196], [0.112, 1.25, 0.198], [0.106, 1.17, 0.19]];
  const way = (t: number): P3 => track(PATH.map((p, i) => [i / (PATH.length - 1), ...p]), t) as P3, hang = (geo: THREE.BufferGeometry, mat: typeof hair) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); if (!q.attributes.normal) q.computeVertexNormals(); const A = q.attributes.position; q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(A.count * 3).fill(1), 3)); f['add'](q, mat, (i) => { const y = A.getY(i), z = A.getZ(i), h = ramp(1.555, 1.63, y) * ramp(0.03, -0.06, z); return four([['Head', h], ['neck_01', 0.5 * ramp(1.5, 1.57, y) * (1 - h)], ['spine_03', (1 - h) * (1 - 0.5 * ramp(1.5, 1.57, y))]]).map(([b, w]): [number, number] => [f.fig.id(b), w]); }); };
  for (let q = 0; q < 3; q++) hang(sweep(Array.from({ length: 57 }, (_, i): P3 => { const t = i / 56, c = way(t), d0 = way(Math.min(1, t + 0.01)), d1 = way(Math.max(0, t - 0.01)), w = t * TAU * 4.6 + q * TAU / 3, r = 1.12 - 0.42 * t, dx = d0[0] - d1[0], dy = d0[1] - d1[1], dz = d0[2] - d1[2], l = Math.hypot(dx, dy, dz), hz = Math.hypot(dx, dy) || 1, sx = -dy / hz, sy = dx / hz, nz = hz / l, ny = -dz / l * dy / hz, nx = -dz / l * dx / hz, A = Math.sin(w) * 0.022 * r, B = Math.sin(w * 2) * 0.012 * r; return [c[0] + sx * A + nx * B, c[1] + sy * A + ny * B, c[2] + nz * B]; }), [[0.016, 0.014], [0.022, 0.018], [0.0215, 0.0175], [0.0185, 0.015], [0.013, 0.011]], { seg: 84, sec: RIB, twist: 5, crease: 1.5, up: [0, 0, 1] }), q === 1 ? lock : hair);
  const tip = way(1); f.part(turn([[0.017, -0.014], [0.024, -0.008], [0.024, 0.008], [0.017, 0.014]], 14), steel, 'spine_03', tip); f.part(tuft(60, (_i, r) => ({ p: [tip[0] + (r() - 0.5) * 0.026, tip[1] - 0.006, tip[2] + (r() - 0.5) * 0.02], d: [(r() - 0.5) * 0.4, -1, 0.04], len: 0.07, r: 0.005 }), 5), hair, 'spine_03');

  /* ── 팔다리 ── */
  const k = f.mark(); K.upperArm({ ...P }); K.elbow({ mat: steel, r: 0.05 }); K.forearm({ ...P, flare: 0.018, th: 0.015, grooves: [{ line: [[0, 0.06], [0, 0.2]], w: 0.0045, d: 0.006, mat: blue }] }); K.hand({ mat: leather, knuckle: plate, k: 1.05 });
  K.tasset({ ...P, at: [0.02, -0.08, -0.18], n: 1, len: 0.2, w: 0.058 }); K.cuisse({ ...P }); K.knee({ ...P, mat: plate, r: 0.055 }); K.greave({ ...P, flare: 0.016, grooves: [{ line: [[0, 0.1], [0, 0.32]], w: 0.0042, d: 0.006, mat: blue }] }); const c = g.at('calf_l'); f.part(tuft(110, (_i, r) => { const q = r() * TAU; return { p: [c.x + Math.cos(q) * 0.066, c.y - 0.05 + r() * 0.025, 0.004 + Math.sin(q) * 0.066], d: [Math.cos(q), -0.5, Math.sin(q)], len: 0.03 + r() * 0.02, r: 0.007 }; }, 33), fur, 'calf_l'); K.boot({ mat: plate, second: steel, sole: under, k: 1.08 }); f.mirror(k);
  // 전투 망치: 한쪽은 얼음 덩이, 한쪽은 부리
  const p = gripOf(f), Z = 0.78; f.part(turn([[0.016, -0.5], [0.019, -0.1], [0.019, 0.4], [0.021, Z]], 12).rotateX(PI / 2), leather, 'hand_r', p); for (const z of [-0.48, -0.15, 0.16, 0.5]) f.part(turn([[0.018, -0.014], [0.027, -0.008], [0.027, 0.008], [0.018, 0.014]], 12).rotateX(PI / 2), steel, 'hand_r', [p[0], p[1], p[2] + z]);
  f.part(soft(0.085, 0.13, 0.11, 0.016, 3), steel, 'hand_r', [p[0], p[1], p[2] + Z]); f.part(turn([[0.04, 0], [0.075, 0.02], [0.085, 0.06], [0.08, 0.13], [0.05, 0.155], [0, 0.16]], 7, 0.3), ice, 'hand_r', M([p[0], p[1] - 0.05, p[2] + Z], [PI, 0, 0])); f.part(turn([[0.058, 0], [0.074, 0.01], [0.074, 0.03], [0.058, 0.04]], 7, 0.3), plate, 'hand_r', M([p[0], p[1] - 0.045, p[2] + Z], [PI, 0, 0])); f.part(spike([[0, 0.05, Z], [0, 0.15, Z + 0.005], [0, 0.25, Z - 0.04]], 0.044, 0.7, 8), plate, 'hand_r', p); f.part(spike([[0, 0, Z + 0.05], [0, 0, Z + 0.11], [0, 0, Z + 0.2]], 0.022, 1, 6), ice, 'hand_r', p); f.part(ring(0.036, 0.006, 26).rotateY(PI / 2), blue, 'hand_r', [p[0] + 0.044, p[1], p[2] + Z]); f.part(ring(0.036, 0.006, 26).rotateY(PI / 2), blue, 'hand_r', [p[0] - 0.044, p[1], p[2] + Z]);
}
const G: P3 = [-0.826, 1.418, -0.058];
/** 종 모양 봉우리 (가운데 c · 너비 w) */
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
export const gridaMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'walk', stride: 2.1, heft: 0.6, lean: 0.05, poise: 0.6, grip: { at: [G[0], G[1], G[2] + 0.34], k: 0.85 }, point: { idle: [0.82, 0.55, 0.3], run: [0.85, 0.25, 0.42] },
  // 걸음: 갑옷 무게로 디딜 때마다 내려앉고 어깨가 좌우로 실린다
  gait: (ph) => { const s = Math.sin(ph * Math.PI * 2), d = 0.5 + 0.5 * Math.cos(ph * Math.PI * 4); return { up: -0.024 * d, bend: { spine_02: [0.04 * d, -0.08 * s, 0.05 * s], Head: [-0.03 * d, 0.05 * s, -0.04 * s] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.62], b: [G[0], G[1], G[2] + 0.95], color: 0x8fd0ff }],
  attacks: [
    { keys: [...hew(0, 0.17, 0.3, 0.46), [1, 'swordIdle', 0]], hit: 0.3, two: 0.9, point: hewAt(0.17, 0.3, 0.95), trail: [[0.17, 0.4]],
      // 망치를 쥔 두 팔을 가슴 높이로 내리고 고개를 들어, 올려 친 왼팔이 얼굴을 가리지 않게 한다
      bend: (t) => { const g = ramp(0, 0.1, t) * ramp(1, 0.66, t), low = g * ramp(0.24, 0.36, t); return { upperarm_r: [0.35 * g, 0, 0], upperarm_l: [0.4 * g + 0.75 * low, 0, 0], Head: [-0.16 * g, 0, 0] }; } },
    { keys: [[0, 'slashA', 0], [0.2, 'slashA', 0.19], [0.36, 'slashA', 0.36], [0.47, 'slashA', 0.43], [0.66, 'slashAr', 0.35], [1, 'slashAr', 0.95]], hit: 0.25, two: 0.75, trail: [[0.14, 0.42]] },
  ],
  casts: {
    // 눈사태: 몸을 낮춰 창대를 뒤로 끌어당겼다가, 한 발 크게 내디디며 온몸으로 앞을 밀어붙이고 그 자세로 버틴다
    mech_grida: { whole: true, two: 0.92, keys: [[0, 'swordDash', 0.04], [0.3, 'swordDash', 0.24], [0.36, 'swordDash', 0.27], [0.52, 'swordDash', 0.48], [0.86, 'swordDash', 0.86], [1.3, 'swordIdle', 0]], point: (t) => [ramp(0.05, 0.3, t), -0.25 + 0.3 * ramp(0.36, 0.52, t), 0.25 * ramp(0.36, 0.3, t)], trail: [[0.36, 0.56]], heat: (t) => 1 + 1.4 * ramp(0.3, 0.5, t) * ramp(1.2, 0.8, t),
      sway: (t) => ({ fwd: -0.08 * ramp(0.05, 0.3, t) * ramp(0.46, 0.36, t) + 0.2 * ramp(0.36, 0.52, t) * ramp(1.25, 0.86, t), pitch: 0.1 * ramp(0.36, 0.52, t) * ramp(1.2, 0.86, t) }),
      bend: (t) => { const wind = ramp(0.04, 0.3, t) * ramp(0.48, 0.36, t), push = ramp(0.36, 0.52, t) * ramp(1.2, 0.86, t); return { spine_01: [-0.08 * wind - 0.22 * push, 0, 0], spine_02: [-0.1 * wind - 0.24 * push, 0, 0], spine_03: [-0.06 * wind - 0.2 * push, -0.35 * wind + 0.22 * push, 0], neck_01: [-0.12 * (wind + push), 0, 0], Head: [-0.16 * wind - 0.24 * push, 0.3 * wind - 0.16 * push, 0] }; } },
    // 눈더미 쌓기: 창대를 땅에 곧게 세워 짚고, 빈 왼손을 낮게서 크게 쓸어 올려 눈을 불러 세운 뒤 주먹 쥐듯 끌어내린다
    gd_drift: { two: 0, keys: [[0, 'swordIdle', 0], [0.3, 'spellIn', 0.3], [0.56, 'spellShoot', 0.12], [0.85, 'spellShoot', 0.36], [1.25, 'swordIdle', 0]], point: (t) => [ramp(0.02, 0.26, t), 1.5, 0], heat: (t) => 1 + 1.2 * ramp(0.3, 0.56, t),
      sway: (t) => ({ pitch: 0.08 * hump(0.2, 0.12, t) - 0.08 * ramp(0.3, 0.56, t) * ramp(1.15, 0.85, t) }),
      bend: (t) => { const dip = hump(0.2, 0.13, t), up = ramp(0.3, 0.58, t) * ramp(1.2, 0.86, t); return { spine_03: [0.14 * dip - 0.12 * up, -0.2 * dip + 0.16 * up, 0], Head: [0.12 * dip - 0.2 * up, 0, 0], upperarm_l: [0.3 * dip - 1.0 * up, 0, 0.3 * up], lowerarm_l: [-0.4 * up, 0, 0] }; } },
    // 급속 동결: 창을 어깨 뒤로 감았다가 온몸으로 한 바퀴 크게 휘돌려 둘레를 쓸고, 창끝을 땅에 찍어 멈춘다
    gd_flash: { whole: true, two: 0.9, keys: [[0, 'slashA', 0.02], [0.28, 'slashA', 0.14], [0.62, 'slashA', 0.36], [0.74, 'chop', 0.16], [1.0, 'chop', 0.28], [1.4, 'swordIdle', 0]], point: (t) => [t < 0.68 ? ramp(0.05, 0.25, t) : 0.8 * ramp(1.3, 1, t), t < 0.68 ? 0.05 : -1.2, 0], trail: [[0.26, 0.74]], heat: (t) => 1 + 1.8 * ramp(0.2, 0.5, t) * ramp(1.3, 0.9, t),
      sway: (t) => ({ yaw: 0.5 * ramp(0.02, 0.28, t) - (0.5 + Math.PI * 2) * (ramp(0.28, 0.66, t) ** 1.2) , pitch: 0.14 * ramp(0.62, 0.76, t) * ramp(1.3, 1, t) }),
      bend: (t) => { const wind = ramp(0.02, 0.28, t) * ramp(0.44, 0.3, t), dn = ramp(0.62, 0.76, t) * ramp(1.3, 1, t); return { spine_03: [0.16 * dn, 0.3 * wind, 0], Head: [0.1 * dn, -0.3 * wind, 0] }; } },
    // 대눈사태: 창을 하늘로 치켜들어 호령하고(망토가 들린다), 반 박자 버틴 뒤 앞으로 미끄러지며 땅을 내리찍고, 한 무릎을 꿇은 채 망치를 짚고 버틴다
    ult: { whole: true, two: 0.9, keys: [...hew(0, 0.5, 0.84, 0.94, 0.14), [1.08, 'kneel', 0.52], [1.5, 'kneel', 0.6], [2.0, 'swordIdle', 0]], point: (t) => [t < 0.72 ? 0.6 * ramp(0.1, 0.45, t) : ramp(1.9, 1.5, t), t < 0.72 ? 1.45 : -0.7 + 0.25 * ramp(0.84, 1.1, t), 0], trail: [[0.68, 0.92]], heat: (t) => 1.4 + 1.8 * ramp(0.3, 0.84, t) * ramp(2, 1.5, t),
      sway: (t) => ({ up: 0.04 * ramp(0.2, 0.5, t) * ramp(0.84, 0.7, t), pitch: -0.12 * ramp(0.12, 0.5, t) * ramp(0.84, 0.7, t) + 0.14 * ramp(0.7, 0.86, t) * ramp(1.9, 1.5, t), fwd: 0.24 * ramp(0.72, 1.1, t) * ramp(1.95, 1.5, t) }),
      bend: (t) => { const up = ramp(0.1, 0.5, t) * ramp(0.84, 0.7, t), dn = ramp(0.7, 0.86, t) * ramp(1.9, 1.5, t); return { spine_01: [-0.1 * up + 0.08 * dn, 0, 0], spine_03: [-0.16 * up + 0.14 * dn, 0, 0], Head: [-0.26 * up - 0.12 * dn, 0, 0] }; } },
  },
  // 쓰러짐: 휘청이며 무릎을 꿇고 두 손으로 버티다, 끝내 앞으로 엎어진다
  death: { keys: [[0, 'hit', 0.1], [0.18, 'hit', 0.3], [0.75, 'kneel', 0.6], [1.05, 'kneel', 0.76], [1.6, 'swim', 0.3], [2.1, 'swim', 0.3]], sway: (t) => ({ fwd: -0.07 * hump(0.15, 0.1, t) + 0.12 * ramp(1.05, 1.6, t), up: -0.72 * ramp(1.05, 1.6, t) }),
    bend: (t) => { const sag = hump(1.0, 0.4, t), f = ramp(1.1, 1.6, t); return { spine_03: [0.1 * sag, 0, 0.06 * f], Head: [0.28 * sag, 0.5 * f, 0.1 * f], thigh_l: [-0.3 * f, 0, 0.12 * f], calf_l: [0.4 * f, 0, 0], hand_r: [0, 0, 1.35 * f] }; } },
  clothLooks: [{ color: 0x7a8897, kind: 'cloth', rough: 0.88, freq: 260, bump: 1.2 }],
  // 뒷자락은 위 겹의 밑단 안쪽에서 시작한다
  cloth: [{ bone: 'spine_03', look: 0, len: 1.08, rows: 10, flare: 1.45, stiff: 0.12, wind: 0.8, drop: [0, -1, -0.1], pleat: [5, 0.022], arms: 0.085, hem: (u) => 0.94 + 0.06 * Math.abs(Math.sin(u * 9)), top: Array.from({ length: 8 }, (_, i): P3 => { const a = mix(PI * 0.67, PI * 1.33, i / 7), [y, rx, , rb, cz] = track(LOW.rows, 0.56), p = (q: number, r: number) => Math.sign(q) * Math.abs(q) ** 0.8 * (r - 0.026); return [p(Math.sin(a), rx), y, cz + p(Math.cos(a), rb)]; }) }, { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.1, stiff: 0.25, wind: 0.6, drop: [0, -1, 0.06], top: [[-0.065, 0.94, 0.135], [-0.022, 0.935, 0.147], [0.022, 0.935, 0.147], [0.065, 0.94, 0.135]] }],
};
