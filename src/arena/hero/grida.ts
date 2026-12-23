/** 그리다: 눈사태 장군. 풍상을 겪은 얼굴, 왼쪽 어깨로 내린 굵은 붉은 땋은 머리, 푸른 빛줄이 흐르는 흰 갑옷과 흰 망토, 얼음 돌을 박은 전투 망치 */
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI, tuft } from './kit';
import { faceOf, RIB } from './face';
import { GRIDA_FACE } from './faceData';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function grida(f: Forge, m: Mats): void {
  const plate = m({ color: 0xb9cadb, kind: 'steel', metal: 0.3, rough: 0.4, freq: 40, bump: 1.4 }), pale = m({ color: 0xd7e0e8, kind: 'stone', metal: 0.05, rough: 0.6, freq: 60, bump: 0.7 }), steel = m({ color: 0x5b6c7f, kind: 'steel', metal: 0.8, rough: 0.38, freq: 60 }), under = m({ color: 0x2a3644, kind: 'cloth', metal: 0.15, rough: 0.75, freq: 150 }), mantle = m({ color: 0xc6d3df, kind: 'cloth', rough: 0.9, freq: 300, bump: 1.2 });
  const blue = m({ color: 0x4fa8ff, kind: 'glow', glow: 3, pulse: 0.15 }), skin = m({ color: 0xe6b9a2, kind: 'stone', rough: 0.6, freq: 60, bump: 0.14 }), hair = m({ color: 0x823617, kind: 'steel', metal: 0, rough: 0.62, freq: 140, bump: 0.7 }), lock = m({ color: 0x652710, kind: 'steel', metal: 0, rough: 0.66, freq: 140, bump: 0.7 }), eyeW = m({ color: 0xe8eaec, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x3f6f96, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0d12, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const ice = m({ color: 0xa9d8ff, kind: 'stone', rough: 0.08, metal: 0.2, freq: 22, bump: 0.7, coat: 1, crack: { freq: 7, w: 0.035, color: 0x6fc4ff, glow: 1.9, spread: 0.6, dark: 0.9 } }), leather = m({ color: 0x3a3f49, kind: 'hide', rough: 0.6, freq: 80 });
  const T = { w: 0.006, h: 0.003, mat: steel }, P = { mat: plate, trim: T }; f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig;
  // 가슴: Y 자로 갈라지는 푸른 빛줄
  K.chest({ ...P, pec: 0.044, ridge: 0.004, th: 0.024, grooves: [{ line: [[0, 0.24], [0, 0.4], [0.034, 0.485], [0.1, 0.535]], w: 0.0042, d: 0.007, mat: blue, both: true }, { line: [[0.055, 0.25], [0.1, 0.33], [0.165, 0.4], [0.155, 0.47]], w: 0.0038, d: 0.007, mat: blue, both: true }, { line: [[0.03, 0.27], [0.05, 0.37], [0.09, 0.43]], w: 0.0018, d: 0.006, both: true }] });
  K.lames(4, { ...P, step: 0.042, h: 0.06, w: 0.18 }); K.spine({ ...P, grooves: [{ line: [[0, 0.2], [0, 0.52]], w: 0.004, d: 0.007, mat: blue }] }); K.belt({ mat: leather, l: 0.03, h: 0.05, trim: { w: 0.006, h: 0.003, mat: steel } }); f.part(turn([[0, 0.02], [0.03, 0.016], [0.044, 0.004], [0.046, 0]], 6).rotateX(PI / 2), steel, 'pelvis', [0, g.at('pelvis').y + 0.045, 0.142]); f.part(ball(0.017, 0.017, 0.01, 12), blue, 'pelvis', [0, g.at('pelvis').y + 0.045, 0.164]);
  K.gorget(4, plate, pale, 0.086, 0.044); const n = g.at('neck_01'), H = g.at('Head'); for (const s of [1, -1]) f.part(sweep([[0, n.y + 0.052, n.z + 0.099], [s * 0.028, n.y + 0.066, n.z + 0.094], [s * 0.05, n.y + 0.062, n.z + 0.08]], [[0.003, 0.004], [0.003, 0.004]], { seg: 8 }), blue, 'neck_01');
  // 얼굴: 풍상을 겪은 중년의 얼굴, 뒤로 빗어 넘긴 붉은 머리
  faceOf(f, GRIDA_FACE, { skin, hair, lock, white: eyeW, iris, pupil }, [0, H.y + 0.108, H.z + 0.088], 1.13, [0.012, -0.02, -0.175]);
  f.part(sweep([[0.02, H.y + 0.1, H.z - 0.155], [0.07, H.y + 0.03, H.z - 0.135], [0.105, H.y - 0.03, H.z - 0.06], [0.112, n.y + 0.03, 0.03]], [[0.035, 0.03], [0.033, 0.03], [0.032, 0.03], [0.032, 0.03]], { seg: 16 }), hair, 'Head');
  // 세 갈래로 땋은 머리: 가닥 셋이 번갈아 앞으로 넘어온다
  const braid = (t: number): P3 => [0.115 + 0.034 * Math.sin(t * 2.6), n.y + 0.06 - t * 0.45, 0.075 + 0.158 * ramp(0, 0.22, t) + 0.015 * Math.sin(t * PI)];
  for (let q = 0; q < 3; q++) f.part(sweep(Array.from({ length: 41 }, (_, i): P3 => { const t = i / 40, c = braid(t), w = t * PI * 2 * 3.6 + q * PI * 2 / 3, r = 1.1 - 0.4 * t; return [c[0] + Math.sin(w) * 0.021 * r, c[1], c[2] + Math.sin(w * 2) * 0.0115 * r]; }), [[0.0205, 0.0165], [0.0215, 0.0175], [0.0185, 0.015], [0.013, 0.011]], { seg: 72, sec: RIB, twist: 5, up: [0, 0, 1] }), q === 1 ? lock : hair, 'spine_03');
  f.part(turn([[0.018, -0.014], [0.025, -0.008], [0.025, 0.008], [0.018, 0.014]], 14), steel, 'spine_03', [0.133, n.y - 0.41, 0.207]); f.part(tuft(70, (_i, r) => ({ p: [0.133 + (r() - 0.5) * 0.026, n.y - 0.415, 0.207 + (r() - 0.5) * 0.02], d: [(r() - 0.5) * 0.4, -1, 0.08], len: 0.075, r: 0.005 }), 5), hair, 'spine_03');
  // 어깨를 덮는 두건 망토: 목 뒤로 접힌 두꺼운 깃
  for (let i = 0; i < 4; i++) f.part(sweep([[0.15 - i * 0.01, n.y - 0.07 + i * 0.012, 0.125 - i * 0.012], [0.19 - i * 0.008, n.y - 0.005 + i * 0.014, -0.02 - i * 0.01], [0.09, n.y + 0.04 + i * 0.016, -0.15 - i * 0.016], [-0.09, n.y + 0.04 + i * 0.016, -0.15 - i * 0.016], [-0.19 + i * 0.008, n.y - 0.005 + i * 0.014, -0.02 - i * 0.01], [-0.15 + i * 0.01, n.y - 0.07 + i * 0.012, 0.125 - i * 0.012]], [[0.012, 0.018], [0.04, 0.026], [0.05, 0.034], [0.05, 0.034], [0.04, 0.026], [0.012, 0.018]], { seg: 28 }), i % 2 ? pale : mantle, 'spine_03');
  const k = f.mark(), a = g.at('upperarm_l');
  K.shoulder(3, { ...P, size: 1.22, puff: 0.056, step: 0.06, th: 0.018, grooves: (i) => (i ? [] : [{ line: [[-0.075, 0.05], [-0.03, 0.085], [0.03, 0.085], [0.075, 0.05]], w: 0.004, d: 0.007, mat: blue }]) }); f.part(sweep([[a.x - 0.05, a.y + 0.1, a.z + 0.09], [a.x + 0.05, a.y + 0.145, a.z + 0.03], [a.x + 0.06, a.y + 0.145, a.z - 0.05], [a.x - 0.03, a.y + 0.12, a.z - 0.11]], [[0.02, 0.012], [0.05, 0.016], [0.055, 0.016], [0.03, 0.012]], { seg: 16 }), mantle, 'clavicle_l');
  K.upperArm({ ...P }); K.elbow({ mat: steel, r: 0.054 }); K.forearm({ ...P, flare: 0.03, th: 0.018, grooves: [{ line: [[0, 0.06], [0, 0.2]], w: 0.0045, d: 0.007, mat: blue }] }); K.hand({ mat: leather, knuckle: plate, k: 1.05 });
  K.tasset({ ...P, at: [0.02, -0.08, -0.18], n: 2, len: 0.27, w: 0.064 }); K.cuisse({ ...P }); K.knee({ ...P, mat: plate, r: 0.06 }); K.greave({ ...P, flare: 0.022, grooves: [{ line: [[0, 0.1], [0, 0.32]], w: 0.0042, d: 0.007, mat: blue }] }); const c = g.at('calf_l'); f.part(tuft(150, (_i, r) => { const q = r() * PI * 2; return { p: [c.x + Math.cos(q) * 0.07, c.y - 0.05 + r() * 0.025, 0.004 + Math.sin(q) * 0.07], d: [Math.cos(q), 0.2, Math.sin(q)], len: 0.036 + r() * 0.025, r: 0.008 }; }, 33), pale, 'calf_l'); K.boot({ mat: plate, second: steel, sole: under, k: 1.12 }); f.mirror(k);
  // 전투 망치: 한쪽은 얼음 덩이, 한쪽은 부리
  const p = gripOf(f), Z = 0.78; f.part(turn([[0.016, -0.5], [0.019, -0.1], [0.019, 0.4], [0.021, Z]], 12).rotateX(PI / 2), leather, 'hand_r', p); for (const z of [-0.48, -0.15, 0.16, 0.5]) f.part(turn([[0.018, -0.014], [0.027, -0.008], [0.027, 0.008], [0.018, 0.014]], 12).rotateX(PI / 2), steel, 'hand_r', [p[0], p[1], p[2] + z]);
  f.part(soft(0.085, 0.13, 0.11, 0.016, 3), steel, 'hand_r', [p[0], p[1], p[2] + Z]); f.part(turn([[0.04, 0], [0.075, 0.02], [0.085, 0.06], [0.08, 0.13], [0.05, 0.155], [0, 0.16]], 7, 0.3), ice, 'hand_r', M([p[0], p[1] - 0.05, p[2] + Z], [PI, 0, 0])); f.part(turn([[0.058, 0], [0.074, 0.01], [0.074, 0.03], [0.058, 0.04]], 7, 0.3), plate, 'hand_r', M([p[0], p[1] - 0.045, p[2] + Z], [PI, 0, 0])); f.part(spike([[0, 0.05, Z], [0, 0.15, Z + 0.005], [0, 0.25, Z - 0.04]], 0.044, 0.7, 8), plate, 'hand_r', p); f.part(spike([[0, 0, Z + 0.05], [0, 0, Z + 0.11], [0, 0, Z + 0.2]], 0.022, 1, 6), ice, 'hand_r', p); f.part(ring(0.036, 0.006, 26).rotateY(PI / 2), blue, 'hand_r', [p[0] + 0.044, p[1], p[2] + Z]); f.part(ring(0.036, 0.006, 26).rotateY(PI / 2), blue, 'hand_r', [p[0] - 0.044, p[1], p[2] + Z]);
}
const G: P3 = [-0.826, 1.418, -0.058];
export const gridaMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'jog', stride: 2.85, lean: 0.1, poise: 0.66, grip: { at: [G[0], G[1], G[2] + 0.34], k: 0.85 }, point: { idle: [0.82, 0.55, 0.3], run: [0.85, 0.25, 0.42] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.62], b: [G[0], G[1], G[2] + 0.95], color: 0x8fd0ff }],
  attacks: [
    { keys: [[0, 'chop', 0.05], [0.2, 'chop', 0.3], [0.33, 'chop', 0.5], [0.46, 'chop', 0.56], [1, 'swordIdle', 0]], hit: 0.3, two: 0.9, trail: [[0.17, 0.4]] },
    { keys: [[0, 'slashA', 0], [0.2, 'slashA', 0.19], [0.36, 'slashA', 0.36], [0.47, 'slashA', 0.43], [0.66, 'slashAr', 0.35], [1, 'slashAr', 0.95]], hit: 0.3, two: 0.75, trail: [[0.14, 0.42]] },
  ],
  casts: {
    mech_grida: { whole: true, two: 0.3, keys: [[0, 'kneel', 0.1], [0.22, 'kneel', 0.45], [0.42, 'cross', 0.2], [0.58, 'cross', 0.44], [1.1, 'cross', 1]], point: (t) => [1, t < 0.3 ? -0.9 : 0.1, 0.2], trail: [[0.26, 0.6]], heat: () => 2, sway: (t) => ({ fwd: 0.22 * ramp(0.35, 0.55, t) * ramp(1.1, 0.8, t) }) },
    gd_drift: { keys: [[0, 'spellIn', 0], [0.26, 'scratch', 0.42], [0.62, 'scratch', 0.54], [1.1, 'swordIdle', 0]], two: 0, point: () => [0.6, -0.6, 0.4], heat: () => 2 },
    gd_flash: { whole: true, two: 0.95, keys: [[0, 'chop', 0], [0.16, 'chop', 0.28], [0.28, 'chop', 0.52], [0.7, 'chop', 0.58], [1.15, 'swordIdle', 0]], point: (t) => [t < 0.2 ? 0.4 : 0.6, t < 0.2 ? 1.3 : -1.3, 0], trail: [[0.12, 0.34]], heat: () => 2.6 },
    ult: { whole: true, two: 0.6, keys: [[0, 'roar', 0], [0.4, 'roar', 0.5], [0.62, 'chop', 0.28], [0.8, 'chop', 0.54], [1.3, 'chop', 0.6], [1.9, 'swordIdle', 0]], point: (t) => [t < 0.68 ? 0.3 : 1, t < 0.68 ? 1.4 : -0.9, 0], trail: [[0.58, 0.86]], heat: () => 3, sway: (t) => ({ pitch: -0.14 * ramp(0, 0.3, t) * ramp(0.7, 0.55, t) }) },
  },
  clothLooks: [{ color: 0xc6d3df, kind: 'cloth', rough: 0.9, freq: 260, bump: 1.2 }],
  cloth: [{ bone: 'spine_03', look: 0, len: 1.08, rows: 9, flare: 1.75, stiff: 0.1, wind: 0.9, drop: [0, -1, -0.12], hem: (u) => 0.93 + 0.07 * Math.abs(Math.sin(u * 9)), top: [[-0.24, 1.44, -0.09], [-0.15, 1.47, -0.17], [-0.05, 1.48, -0.2], [0.05, 1.48, -0.2], [0.15, 1.47, -0.17], [0.24, 1.44, -0.09]] }, { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.1, stiff: 0.25, wind: 0.6, drop: [0, -1, 0.06], top: [[-0.065, 0.94, 0.135], [-0.022, 0.935, 0.147], [0.022, 0.935, 0.147], [0.065, 0.94, 0.135]] }],
};
