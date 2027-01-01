/** 벨로: 얼굴 없는 금빛 투구와 불의 고리, 용암이 갈라져 비치는 검푸른 판갑, 달군 대검 */
import { SNAP } from './hew';
import * as THREE from 'three';
import { ball, blade, M, ring, soft, spike, sweep, turn } from './bits';
import { curve, ramp, sym, type Forge, type P2 } from './forge';
import type { Look } from './paint';
import type { Moves } from './actor';

export type Mats = (l: Look) => THREE.Material;
const PI = Math.PI, move = (p: P2[], s: number, l = 0): P2[] => p.map(([a, b]) => [a + s, b + l]);

export function velo(f: Forge, m: Mats): void {
  const lava = { freq: 10, w: 0.05, color: 0xff4a10, glow: 3.4, spread: 0.52, dark: 0.35 };
  const plate = m({ color: 0x3a4660, kind: 'steel', metal: 0.92, rough: 0.34, freq: 46, bump: 1.3, crack: lava });
  const gold = m({ color: 0xd9a04a, kind: 'steel', metal: 1, rough: 0.27, freq: 70, bump: 0.8 });
  const mail = m({ color: 0x24262c, kind: 'cloth', metal: 0.6, rough: 0.5, freq: 240, bump: 1.2 });
  const fire = m({ color: 0xff8a2a, kind: 'glow', glow: 3.4, pulse: 0.16 }), white = m({ color: 0xffd9a0, kind: 'glow', glow: 7 });
  const grip = m({ color: 0x5a1f16, kind: 'hide', rough: 0.7, freq: 120 }), iron = m({ color: 0x2b2f38, kind: 'steel', metal: 0.95, rough: 0.3, freq: 40, crack: { freq: 8, w: 0.055, color: 0xff5a14, glow: 4.5, spread: 0.6, dark: 0.4 } });
  const T = { w: 0.011, h: 0.004, mat: gold };
  f.suit(mail, mail);

  // 몸통: 가슴판 · 배 띠 셋 · 등판
  const body = f.axis([0, 0.9, 0], [0, 1.52, 0], ['pelvis', 'spine_01', 'spine_02', 'spine_03'], [['pelvis', 0.02], ['spine_01', 0.15], ['spine_02', 0.27], ['spine_03', 0.41]]);
  const pec = (s: number, l: number) => { const a = Math.abs(s); return 0.03 * Math.exp(-(((a - 0.085) / 0.075) ** 2) - ((l - 0.47) / 0.085) ** 2) + 0.012 * Math.exp(-((s / 0.02) ** 2)) * ramp(0.24, 0.4, l) + 0.02 * ramp(0.42, 0.24, l) * ramp(0.2, 0.05, a); };
  f.plate({ on: body, mat: plate, bone: 'spine_03', th: 0.02, gap: 0.016, trim: { ...T, w: 0.014 }, cell: 0.016, bulge: pec,
    out: curve(sym([[0, 0.592], [0.06, 0.602], [0.118, 0.592], [0.152, 0.52], [0.172, 0.43], [0.215, 0.36], [0.24, 0.3], [0.2, 0.262], [0.1, 0.225], [0, 0.19]]), 52), grooves: [{ line: [[0.03, 0.27], [0.1, 0.3], [0.17, 0.345]], w: 0.003, d: 0.006, both: true }] });
  // 해 문장: 가슴 가운데와 두 어깨
  const sun = (k: number) => { const q = new THREE.Shape(Array.from({ length: 32 }, (_, i) => { const r = (i % 2 ? 0.03 : i % 4 ? 0.046 : 0.068) * k, a = i / 32 * PI * 2; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); })); return new THREE.ExtrudeGeometry(q, { depth: 0.004, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.005, bevelSegments: 1 }); };
  f.part(sun(1), gold, 'spine_03', M([0, 1.345, 0.158], [-0.12, 0, 0])); f.part(ball(0.019, 0.019, 0.012), white, 'spine_03', [0, 1.345, 0.168]);
  for (let i = 0; i < 3; i++) f.plate({ on: body, mat: plate, th: 0.014, gap: 0.026 - i * 0.004, trim: { ...T, w: 0.008 }, out: curve(sym([[0, 0.215 - i * 0.052], [0.12, 0.25 - i * 0.05], [0.21, 0.27 - i * 0.048], [0.215, 0.2 - i * 0.048], [0.12, 0.175 - i * 0.05], [0, 0.135 - i * 0.052]]), 48) });
  const back = PI * body.mean;
  f.plate({ on: body, mat: plate, bone: 'spine_03', th: 0.018, gap: 0.014, trim: T, bulge: (s, l) => 0.014 * Math.exp(-(((Math.abs(s - back) - 0.09) / 0.06) ** 2)) * ramp(0.25, 0.42, l), out: move(curve(sym([[0, 0.6], [0.08, 0.6], [0.14, 0.55], [0.165, 0.45], [0.175, 0.33], [0.13, 0.22], [0, 0.16]]), 60), back) });
  for (let i = 0; i < 2; i++) f.plate({ on: body, mat: plate, th: 0.012, gap: 0.012, trim: { ...T, w: 0.007 }, out: move(sym([[0, 0.17 - i * 0.055], [0.19, 0.2 - i * 0.05], [0.19, 0.14 - i * 0.05], [0, 0.1 - i * 0.055]]), back) });
  // 목가리개: 겹친 고리 셋
  const neck = f.axis([0, 1.45, -0.012], [0, 1.6, 0.004], ['neck_01', 'Head'], [['spine_03', 0], ['neck_01', 0.06]]);
  for (let i = 0; i < 3; i++) f.plate({ on: { ...neck, mean: 0.08, rad: (t) => 0.088 - i * 0.008 + 0.012 * Math.cos(t) }, mat: i % 2 ? plate : gold, th: 0.01, gap: 0.004, bone: i ? 'neck_01' : 'spine_03', bulge: (_s, l) => 0.045 * ramp(0.035, -0.01, l) * (i ? 0 : 1), cell: 0.018, out: [[-0.2513, (i ? 0 : -0.02) + i * 0.026], [0.2513, (i ? 0 : -0.02) + i * 0.026], [0.2513, 0.044 + i * 0.026], [-0.2513, 0.044 + i * 0.026]] });

  // 투구: 매끈한 알, 눈 자리에 한 줄 빛, 가운데 능선과 목덜미 판
  const H = f.fig.at('Head'), egg = (t: number, l: number) => { const u = l / 0.315, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.52) / 0.5, 2.5)), 0.5), c = Math.cos(t), front = Math.max(0, c); return r * (0.096 + 0.034 * front * front * (0.75 + 0.45 * ramp(0.7, 0.2, u)) + 0.018 * Math.max(0, -c)) * (u < 0.4 ? 0.8 + 0.2 * ramp(0, 0.4, u) : 1); };
  const helm = f.shell([0, H.y - 0.048, 0.008], [0, H.y + 0.267, 0.008], 'Head', egg, 0.115), Q = PI * 0.115;
  f.plate({ on: helm, mat: gold, th: 0.006, gap: 0.004, bev: 0.003, cell: 0.014, crease: 1.1, bulge: (s, l) => 0.006 * Math.exp(-((s / 0.012) ** 2)) * ramp(0.02, 0.1, l) + 0.004 * ramp(0.162, 0.17, l) * ramp(0.185, 0.175, l) * ramp(0.14, 0.1, Math.abs(s)),
    out: [[-Q, 0.012], [Q, 0.012], [Q, 0.316], [-Q, 0.316]], grooves: [{ line: curve([[-0.075, 0.158], [0, 0.151], [0.075, 0.158], [0, 0.1512]], 24), w: 0.0055, d: 0.012, mat: white }, { line: [[0.05, 0.03], [0.09, 0.09], [0.145, 0.12], [0.2, 0.125], [Q, 0.125]], w: 0.0022, d: 0.004, both: true }, { line: [[0, 0.19], [0.0, 0.303]], w: 0.0018, d: 0.003 }] });
  f.part(ball(0.03, 0.012, 0.034), gold, 'Head', [0, H.y + 0.271, 0.008]);
  // 불의 고리: 달군 테와 불꽃 갈기
  const hy = H.y + 0.15, hz = -0.125, R = 0.235;
  f.part(ring(R, 0.0085, 72, PI * 1.62, 8).rotateZ(-PI * 0.31), fire, 'Head', [0, hy, hz]); f.part(ring(R - 0.017, 0.004, 72, PI * 1.62, 6).rotateZ(-PI * 0.31), gold, 'Head', [0, hy, hz]);
  for (let i = 0; i < 25; i++) { const a = -PI * 0.31 + PI * 1.62 * i / 24, big = 0.052 + 0.03 * Math.abs(Math.sin(i * 2.4)) + (i === 12 ? 0.045 : 0), c = Math.cos(a), s = Math.sin(a), e = (i < 12 ? 1 : i > 12 ? -1 : 0) * 0.025; f.part(spike([[c * R, s * R, 0], [c * (R + big * 0.5) + s * e * 0.2, s * (R + big * 0.5) - c * e * 0.2, 0], [c * (R + big) - s * e, s * (R + big) + c * e, 0.004]], 0.014, 0.42, 6), i % 3 ? fire : white, 'Head', [0, hy, hz]); }

  const k = f.mark();
  // 어깨: 크게 부푼 겹판 셋 + 위로 선 가리개
  const arm = f.limb('upperarm_l', undefined, ['upperarm_l', 'clavicle_l'], [0.07, 0]), up = -PI / 2 * arm.mean;
  const dome = (l: number, a: number, b: number) => 0.045 * Math.sin(PI * Math.min(1, Math.max(0, (l - a) / (b - a))));
  for (let i = 2; i >= 0; i--) { const a = -0.012 + i * 0.062, b = a + 0.118; f.plate({ on: arm, mat: plate, th: 0.014, gap: 0.03 - i * 0.008, bone: 'upperarm_l', trim: { ...T, w: 0.01 }, bulge: (_s, l) => dome(l, a - 0.03, b + 0.05) * (1 - i * 0.18), out: move(curve(sym([[0, b], [0.07, b - 0.004], [0.125, b - 0.024], [0.135, a + 0.035], [0.08, a + 0.006], [0, a]]), 48), up) }); }
  f.part(sun(0.62), gold, 'upperarm_l', M([0.225, 1.578, -0.065], [-PI / 2, 0, 0]));
  // 위팔 · 팔꿈치 · 팔뚝
  const lower = f.limb('lowerarm_l'), u2 = -PI / 2 * lower.mean;
  f.plate({ on: f.limb('upperarm_l'), mat: plate, th: 0.012, gap: 0.006, bone: 'upperarm_l', trim: { ...T, w: 0.007 }, out: [[-0.18, 0.135], [0.18, 0.135], [0.18, 0.235], [-0.18, 0.235]] });
  f.part(ball(0.058, 0.05, 0.056, 20), plate, 'lowerarm_l', [0.466, 1.45, -0.075]); f.part(ring(0.05, 0.006, 30), gold, 'lowerarm_l', M([0.466, 1.452, -0.076], [PI / 2, 0, 0], [1.08, 1.02, 1]));
  f.part(spike([[0.462, 1.47, -0.1], [0.45, 1.5, -0.15], [0.42, 1.51, -0.185]], 0.022, 0.6), gold, 'lowerarm_l');
  f.plate({ on: lower, mat: plate, th: 0.014, gap: 0.007, bone: 'lowerarm_l', trim: { ...T, w: 0.01 }, bulge: (_s, l) => 0.026 * ramp(0.12, 0.03, l) + 0.01 * ramp(0.2, 0.25, l), out: move(curve(sym([[0, 0.018], [0.07, 0.03], [0.125, 0.055], [0.13, 0.2], [0.1, 0.245], [0, 0.252]]), 44), u2), grooves: [{ line: move([[0, 0.05], [0, 0.22]], u2), w: 0.004, d: 0.007, mat: fire }] });
  // 손등판과 손가락 마디
  f.part(soft(0.085, 0.03, 0.095, 0.012), plate, 'hand_l', [0.8, 1.463, -0.058]); for (let i = 0; i < 4; i++) f.part(soft(0.03, 0.02, 0.02, 0.007), gold, 'hand_l', [0.848, 1.458, -0.094 + i * 0.024]);

  // 허리 아래: 옆으로 벌어진 치마판 · 허벅지 · 무릎 · 정강이 · 발
  const thigh = f.limb('thigh_l'), out = -PI / 2 * thigh.mean;
  for (const [c, w, b] of [[0.0, 0.062, 0.21], [-0.1, 0.055, 0.25]] as const) for (let i = 1; i >= 0; i--) f.plate({ on: thigh, mat: plate, th: 0.012, gap: 0.034 - i * 0.01, bone: 'thigh_l', trim: { ...T, w: 0.009 }, bulge: (_s, l) => 0.025 * ramp(0, 0.25, l), out: move(curve(sym([[0, -0.06 + i * 0.08], [w, -0.05 + i * 0.08], [w + 0.006, b * 0.55 + i * 0.075], [w * 0.5, b * 0.86 + i * 0.06], [0, b * 0.96 + i * 0.06]]), 32), c) });
  f.plate({ on: thigh, mat: plate, th: 0.013, gap: 0.007, bone: 'thigh_l', trim: { ...T, w: 0.008 }, out: move(curve(sym([[0, 0.12], [0.1, 0.13], [0.15, 0.17], [0.14, 0.31], [0.07, 0.345], [0, 0.35]]), 40), out * 0.35) });
  f.part(ball(0.056, 0.064, 0.05, 20), plate, 'calf_l', [0.089, 0.538, 0.034]); f.part(spike([[0.089, 0.545, 0.07], [0.089, 0.59, 0.1], [0.089, 0.635, 0.098]], 0.026, 0.55), gold, 'calf_l'); f.part(ring(0.052, 0.006, 30), gold, 'calf_l', M([0.089, 0.538, 0.044], [0, 0, 0], [1, 1.14, 1]));
  const shin = f.limb('calf_l');
  f.plate({ on: shin, mat: plate, th: 0.014, gap: 0.009, bone: 'calf_l', trim: { ...T, w: 0.01 }, bulge: (s, l) => 0.012 * Math.exp(-((s / 0.012) ** 2)) + 0.012 * ramp(0.36, 0.42, l), out: curve(sym([[0, 0.05], [0.07, 0.06], [0.12, 0.1], [0.115, 0.3], [0.13, 0.415], [0.06, 0.4], [0, 0.375]]), 48), grooves: [{ line: [[0.03, 0.09], [0.022, 0.33]], w: 0.003, d: 0.006, mat: fire, both: true }] });
  f.plate({ on: shin, mat: plate, th: 0.012, gap: 0.007, bone: 'calf_l', trim: { ...T, w: 0.007 }, out: move(curve(sym([[0, 0.05], [0.07, 0.07], [0.075, 0.3], [0, 0.36]]), 32), PI * shin.mean) });
  for (let i = 0; i < 4; i++) f.part(ball(0.056 - i * 0.004, 0.04 - i * 0.006, 0.05, 16), i % 2 ? gold : plate, i < 2 ? 'foot_l' : 'ball_l', [0.089, 0.058 - i * 0.01, 0.005 + i * 0.048]);
  f.part(spike([[0.089, 0.02, 0.17], [0.089, 0.022, 0.215], [0.089, 0.03, 0.245]], 0.034, 0.6), plate, 'ball_l'); f.part(soft(0.1, 0.028, 0.29, 0.012), iron, 'foot_l', [0.089, 0.013, 0.055]);
  f.mirror(k);

  // 허리띠와 고리
  f.plate({ on: body, mat: gold, th: 0.014, gap: 0.02, bone: 'pelvis', cell: 0.02, out: [[-back, 0.045], [back, 0.045], [back, 0.085], [-back, 0.085]], grooves: [{ line: [[-back, 0.065], [back, 0.065]], w: 0.004, d: 0.005 }] });
  f.part(turn([[0, 0.014], [0.02, 0.014], [0.036, 0.006], [0.044, 0]], 28).rotateX(PI / 2), gold, 'pelvis', [0, 0.965, 0.142]); f.part(ball(0.017), white, 'pelvis', [0, 0.965, 0.152]);

  // 대검: 검은 날에 용암 금이 가고 날 끝이 달아 있다
  // 자루는 손 안에: 팔 길이를 바꾼 몸에서도 손 자리를 따라간다
  const hr = f.fig.at('hand_r'), h: [number, number, number] = [hr.x - 0.087, hr.y - 0.023, hr.z + 0.007];
  f.part(blade([[0.13, 0.058, 0.014], [0.2, 0.054, 0.013], [0.24, 0.066, 0.013], [0.5, 0.06, 0.012], [0.95, 0.053, 0.01], [1.2, 0.05, 0.009], [1.33, 0.026, 0.006], [1.39, 0.001, 0.001]]), iron, 'hand_r', h);
  for (const s of [1, -1]) f.part(sweep([[s * 0.064, 0, 0.25], [s * 0.06, 0, 0.5], [s * 0.052, 0, 0.95], [s * 0.049, 0, 1.2], [s * 0.02, 0, 1.345]], [[0.0035, 0.0045], [0.0035, 0.0045]], { seg: 24, up: [0, 1, 0] }), fire, 'hand_r', h);
  f.part(sweep([[-0.17, 0, 0.165], [-0.1, 0, 0.118], [0, 0, 0.105], [0.1, 0, 0.118], [0.17, 0, 0.165]], [[0.008, 0.014], [0.017, 0.018], [0.026, 0.024], [0.017, 0.018], [0.008, 0.014]], { seg: 28, up: [0, 1, 0] }), gold, 'hand_r', h);
  f.part(ball(0.034, 0.024, 0.034), gold, 'hand_r', [h[0], h[1], h[2] + 0.112]); f.part(ball(0.017, 0.028, 0.017), white, 'hand_r', [h[0], h[1], h[2] + 0.112]);
  f.part(turn([[0.014, -0.23], [0.019, -0.1], [0.016, 0], [0.019, 0.08]], 14).rotateX(PI / 2), grip, 'hand_r', h); for (let i = 0; i < 9; i++) f.part(ring(0.018, 0.0036, 14, PI * 2, 6), grip, 'hand_r', [h[0], h[1], h[2] - 0.2 + i * 0.03]);
  f.part(turn([[0, -0.03], [0.022, -0.02], [0.03, 0], [0.018, 0.022], [0.012, 0.03]], 18).rotateX(PI / 2), gold, 'hand_r', [h[0], h[1], h[2] - 0.25]);
}

const TURN = PI * 2, G: [number, number, number] = [-0.826, 1.418, -0.058];
export const veloMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'jog', stride: 3.1, lean: 0.06,
  grip: { at: [G[0], G[1], G[2] - 0.14], k: 0 },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.35], b: [G[0], G[1], G[2] + 1.36], color: 0xff7a28 }],
  attacks: [
    { keys: [[0, 'slashA', 0], [0.2, 'slashA', 0.2], [0.34, 'slashA', 0.36], [0.44, 'slashA', 0.43], [0.62, 'slashAr', 0.3], [1, 'slashAr', 0.9]], hit: 0.235, trail: [[0.1, 0.34]] },
    { keys: [[0, 'slashB', 0], [0.18, 'slashB', 0.17], [0.32, 'slashB', 0.3], [0.44, 'slashB', 0.5], [0.64, 'slashBr', 0.3], [1, 'slashBr', 0.95]], hit: 0.265, trail: [[0.07, 0.32]] },
    { keys: [[0, 'slashC', 0.32], [0.24, 'slashC', 0.6], [0.38, 'slashC', 0.8], [0.6, 'slashC', 1.1], [1, 'slashC', 1.7]], hit: 0.28, trail: [[0.17, 0.38]], two: 0.9 },
  ],
  // 쓰러짐: 비틀하다 대검을 짚고 한쪽 무릎을 꿇은 채 고개를 떨군다
  death: { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.8, 'kneel', 0.95], [2.1, 'kneel', 1.25]], bend: (t) => ({ spine_02: [0.3 * ramp(0.8, 1.5, t), 0, 0.1 * ramp(0.9, 1.6, t)], neck_01: [0.45 * ramp(0.9, 1.5, t), 0, 0.12 * ramp(1, 1.6, t)] }) },
  casts: {
    vlo_leap: { whole: true, two: 1, trail: [[0.3, 0.6]], heat: (t) => 1 + 2 * Math.exp(-(((t - 0.42) / 0.2) ** 2)), keys: [[0, 'jumpUp', 0.55], [0.14, 'slashC', 0.36], [0.33, 'slashC', 0.54], [0.45, 'slashC', 0.72], [0.8, 'slashC', 0.95], [1.3, 'slashC', 1.75]] },
    vlo_spin: { whole: true, two: 0, trail: [[0.12, 3.05]], heat: () => 1.7, keys: [[0, 'slashB', 0], [0.14, 'slashB', 0.2], [2.9, 'slashB', 0.23], [3.1, 'slashB', 0.4], [3.6, 'slashBr', 0.95]], sway: (t) => ({ yaw: Math.min(t, 3.02) * ramp(0, 0.3, t) * TURN * 1.7 }) },
    vlo_wave: { two: 0.8, trail: [[0.1, 0.36]], heat: (t) => 1 + 1.6 * ramp(0.4, 0.15, t), keys: [[0, 'slashA', 0.02], [0.13, 'slashA', 0.12], [0.27, 'slashA', 0.3], [0.5, 'slashA', 0.43], [0.95, 'slashAr', 0.9]], sway: (t) => ({ fwd: 0.35 * Math.sin(PI * Math.min(1, t / 0.9)) }) },
    // 항성 낙인: 대검을 거꾸로 치켜들었다가 한쪽 무릎을 꿇으며 땅에 박고, 쇳물이 퍼지는 동안 눌러 버틴 뒤 일어선다
    ult: { whole: true, two: 1, trail: [[0.28, 0.5]], heat: (t) => 1 + 3 * ramp(0.35, 0.5, t) * ramp(1.9, 1.3, t), keys: [[0, 'chop', 0.62], [0.26, 'chop', 0.9], [0.32 - SNAP, 'chop', 0.97], [0.32, 'chop', 0], [0.4, 'chop', 0.13], [0.46, 'kneel', 0.62], [1.2, 'kneel', 0.8], [1.7, 'swordIdle', 0]], point: (t) => [ramp(0.12, 0.3, t) * ramp(1.6, 1.25, t), -1.4, 0], sway: (t) => ({ up: 0.1 * ramp(0, 0.28, t) * ramp(0.44, 0.32, t) }),
      bend: (t) => ({ spine_02: [-0.22 * ramp(0, 0.28, t) * ramp(0.42, 0.3, t) + 0.3 * ramp(0.36, 0.5, t) * ramp(1.5, 1.15, t), 0, 0], neck_01: [0.25 * ramp(0.4, 0.55, t) * ramp(1.4, 1.1, t), 0, 0] }) },
  },
  clothLooks: [{ color: 0x6a1410, kind: 'cloth', rough: 0.85, freq: 150, bump: 1, crack: { freq: 7, w: 0.05, color: 0xff5a14, glow: 2.2, spread: 0.34, dark: 0.3 } }],
  cloth: [
    { bone: 'spine_03', look: 0, len: 1.02, rows: 9, flare: 1.7, wind: 1, drop: [0, -1, -0.12], hem: (u) => 0.86 + 0.14 * Math.abs(Math.sin(u * 9.4)), top: [[-0.17, 1.5, -0.13], [-0.1, 1.5, -0.165], [-0.035, 1.495, -0.18], [0.035, 1.495, -0.18], [0.1, 1.5, -0.165], [0.17, 1.5, -0.13]] },
    { bone: 'pelvis', look: 0, len: 0.52, rows: 6, flare: 1.15, stiff: 0.25, wind: 0.6, drop: [0, -1, 0.06], hem: (u) => 1 - 0.18 * Math.abs(u - 0.5) * 2, top: [[-0.07, 0.94, 0.13], [-0.024, 0.935, 0.142], [0.024, 0.935, 0.142], [0.07, 0.94, 0.13]] },
  ],
};
