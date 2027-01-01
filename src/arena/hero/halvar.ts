/** 케일: 흰 판갑과 짐승털 깃, 푸른 등불, 키보다 긴 얼음 창 */
import { ball, blade, M, ring, soft, spike, sweep, turn } from './bits';
import { curve, ramp, sym, type Forge } from './forge';
import { Kit, gripOf, PI, tuft } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function halvar(f: Forge, m: Mats): void {
  const plate = m({ color: 0xe4eaf0, kind: 'steel', metal: 0.35, rough: 0.34, freq: 44, bump: 1, coat: 0.5 }), silver = m({ color: 0x8b98a8, kind: 'steel', metal: 1, rough: 0.28, freq: 60 }), navy = m({ color: 0x1b2433, kind: 'cloth', metal: 0.2, rough: 0.7, freq: 170 });
  const blue = m({ color: 0x4db4ff, kind: 'glow', glow: 3.8 }), fur = m({ color: 0xc9c4ba, kind: 'cloth', rough: 1, freq: 30, bump: 0.4 }), wood = m({ color: 0x3a4657, kind: 'steel', metal: 0.85, rough: 0.4, freq: 80 });
  const ice = m({ color: 0xa9e0ff, kind: 'stone', rough: 0.08, metal: 0.1, freq: 26, bump: 0.9, coat: 1, crack: { freq: 14, w: 0.05, color: 0x6fd0ff, glow: 2.4, spread: 0.7, dark: 0.9 } });
  const T = { w: 0.009, h: 0.004, mat: silver }, P = { mat: plate, trim: T }; f.suit(navy, navy); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, pec: 0.026, ridge: 0.018, th: 0.024, grooves: [{ line: [[0, 0.56], [0, 0.23]], w: 0.003, d: 0.008 }, { line: [[0.02, 0.33], [0.1, 0.37], [0.17, 0.44]], w: 0.003, d: 0.008, both: true }, { line: [[0.075, 0.52], [0.12, 0.505]], w: 0.006, d: 0.008, mat: blue, both: true }] });
  K.lames(3, { ...P, trim: { ...T, w: 0.007 } }); K.spine(P); K.belt({ mat: silver, l: 0.045, h: 0.04, line: blue }); f.part(turn([[0, 0.016], [0.026, 0.014], [0.04, 0.004], [0.044, 0]], 6).rotateX(PI / 2), silver, 'pelvis', [0, g.at('pelvis').y + 0.05, 0.142]); f.part(ball(0.017, 0.022, 0.012, 12), blue, 'pelvis', [0, g.at('pelvis').y + 0.05, 0.156]);
  K.gorget(3, plate, silver, 0.094, 0.046);
  // 투구: 새 부리처럼 앞이 뾰족한 면갑과 뒤로 눕힌 볏
  const H = g.at('Head'); K.egg({ mat: plate, bulge: (s, l) => 0.03 * Math.exp(-((s / 0.03) ** 2)) * Math.exp(-(((l - 0.12) / 0.07) ** 2)), grooves: [{ line: [[0.012, 0.172], [0.045, 0.166], [0.095, 0.18]], w: 0.0075, d: 0.016, mat: blue, both: true }, { line: [[0, 0.16], [0, 0.03]], w: 0.0022, d: 0.006 }, { line: [[0.02, 0.19], [0.07, 0.196], [0.14, 0.2], [0.16, 0.09], [0.2, 0.06]], w: 0.003, d: 0.006, both: true }, ...[0, 1, 2].map((i) => ({ line: [[0.03, 0.06 + i * 0.024], [0.055, 0.063 + i * 0.024]] as [number, number][], w: 0.0028, d: 0.008, both: true }))] });
  f.part(sweep([[0, H.y + 0.17, 0.13], [0, H.y + 0.3, 0.05], [0, H.y + 0.3, -0.1], [0, H.y + 0.2, -0.24]], [[0.006, 0.014], [0.009, 0.04], [0.008, 0.045], [0.002, 0.008]], { seg: 20, up: [1, 0, 0] }), silver, 'Head'); for (const s of [1, -1]) f.part(spike([[s * 0.1, H.y + 0.14, 0.0], [s * 0.15, H.y + 0.2, -0.05], [s * 0.16, H.y + 0.29, -0.12]], 0.024, 0.35, 8), silver, 'Head');
  // 털깃: 어깨를 두른 두툼한 고리
  f.part(tuft(900, (_i, r) => { const a = r() * PI * 2, b = r() * PI * 1.25 - 0.45, c = Math.cos(a), s = Math.sin(a), R = 0.185, q = 0.052; const o = R + Math.cos(b) * q; return { p: [c * o * 1.18, 1.505 + Math.sin(b) * q * 0.9 - (s > 0 ? s * s * 0.03 : 0), s * o * 0.78 - 0.022], d: [c * (0.6 + Math.cos(b)), Math.sin(b) * 1.1 + r() * 0.5 - 0.2, s * (0.6 + Math.cos(b)) + r() * 0.4 - 0.2], len: 0.03 + r() * 0.035, r: 0.011 }; }), fur, 'spine_03'); f.part(ring(0.185, 0.05, 40, PI * 2, 8).rotateX(PI / 2).scale(1.18, 0.9, 0.78), fur, 'spine_03', [0, 1.495, -0.022]);
  const k = f.mark();
  K.shoulder(3, { ...P, size: 1.12, puff: 0.05, grooves: (i) => (i ? [] : [{ line: [[-0.07, 0.085], [0, 0.098], [0.07, 0.085]], w: 0.0065, d: 0.008, mat: blue }]) }); K.upperArm({ ...P, trim: { ...T, w: 0.006 } }); K.elbow({ ...P }); K.forearm({ ...P, th: 0.018, grooves: [{ line: [[0, 0.07], [0, 0.2]], w: 0.005, d: 0.008, mat: blue }, { line: [[0.04, 0.05], [0.06, 0.22]], w: 0.0026, d: 0.007, both: true }] }); K.hand({ mat: plate, knuckle: silver });
  K.tasset({ ...P, at: [0.01, -0.1], len: 0.24 }); K.cuisse({ ...P, grooves: [{ line: [[-0.1, 0.17], [-0.04, 0.24], [-0.03, 0.33]], w: 0.003, d: 0.007 }] }); K.knee(P); f.part(spike([[g.at('calf_l').x, g.at('calf_l').y, 0.075], [g.at('calf_l').x, g.at('calf_l').y + 0.05, 0.105], [g.at('calf_l').x, g.at('calf_l').y + 0.1, 0.1]], 0.026, 0.5, 6), silver, 'calf_l'); K.greave({ ...P, grooves: [{ line: [[0, 0.1], [0, 0.34]], w: 0.0035, d: 0.007 }, { line: [[0.05, 0.12], [0.05, 0.2]], w: 0.005, d: 0.007, mat: blue, both: true }] }); K.boot({ mat: plate, second: silver, sole: navy });
  // 정강이 위 털
  const c = g.at('calf_l'); f.part(tuft(150, (_i, r) => { const a = r() * PI * 2; return { p: [c.x + Math.cos(a) * 0.066, c.y - 0.045 + r() * 0.02, 0.004 + Math.sin(a) * 0.066], d: [Math.cos(a), 0.2, Math.sin(a)], len: 0.035 + r() * 0.03, r: 0.008 }; }, 21), fur, 'calf_l'); f.mirror(k);
  // 얼음 창
  const h = gripOf(f); f.part(turn([[0.014, -0.95], [0.017, -0.4], [0.017, 0.6], [0.015, 1.12]], 12).rotateX(PI / 2), wood, 'hand_r', h); for (const z of [-0.9, -0.34, -0.12, 0.34, 0.62, 1.02]) f.part(turn([[0.018, -0.016], [0.024, -0.008], [0.024, 0.008], [0.018, 0.016]], 12).rotateX(PI / 2), silver, 'hand_r', [h[0], h[1], h[2] + z]); f.part(spike([[0, 0, -0.95], [0, 0, -1.02], [0, 0, -1.1]], 0.018, 1, 4), silver, 'hand_r', h);
  f.part(blade([[1.1, 0.02, 0.018], [1.17, 0.052, 0.02], [1.24, 0.07, 0.018], [1.42, 0.046, 0.013], [1.6, 0.022, 0.008], [1.69, 0.001, 0.001]], 0.25), ice, 'hand_r', h); for (const s of [1, -1]) { f.part(spike([[s * 0.018, 0, 1.12], [s * 0.085, 0, 1.15], [s * 0.12, 0, 1.27]], 0.017, 0.5, 8), ice, 'hand_r', h); f.part(spike([[s * 0.012, 0, 1.08], [s * 0.05, 0, 1.03], [s * 0.075, 0, 0.94]], 0.013, 0.5, 6), silver, 'hand_r', h); }
  f.part(turn([[0.016, -0.05], [0.03, -0.02], [0.034, 0.01], [0.02, 0.05]], 8).rotateX(PI / 2), silver, 'hand_r', [h[0], h[1], h[2] + 1.08]); f.part(ball(0.02, 0.02, 0.02, 12), blue, 'hand_r', [h[0], h[1], h[2] + 1.09]); void [M, soft, curve, sym];
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
/** 창을 다루는 세 영웅이 나눠 쓰는 찌르기·휩쓸기 */
export const thrust = (sp = 1): Moves['attacks'] => [
  { keys: [[0, 'cross', 0], [0.12 * sp, 'cross', 0.12], [0.24 * sp, 'cross', 0.34], [0.4 * sp, 'cross', 0.44], [0.9 * sp, 'cross', 1]], hit: 0.22 * sp, point: () => [1, 0.02, 0], two: 0.9, trail: [[0.1 * sp, 0.34 * sp]], sway: (t) => ({ fwd: 0.3 * Math.sin(PI * Math.min(1, t / (0.7 * sp))) - 0.12 * Math.exp(-(((t / sp - 0.1) / 0.07) ** 2)) }) },
  { keys: [[0, 'slashA', 0], [0.2 * sp, 'slashA', 0.19], [0.34 * sp, 'slashA', 0.36], [0.45 * sp, 'slashA', 0.43], [0.64 * sp, 'slashAr', 0.35], [1 * sp, 'slashAr', 0.95]], hit: 0.24 * sp, two: 0.7, trail: [[0.09 * sp, 0.36 * sp]] },
];
export const halvarMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'jog', stride: 3.1, lean: 0.1, poise: 0.66, grip: { at: [G[0], G[1], G[2] + 0.42], k: 0.92 }, point: { idle: [0.9, 0.52, 0.34], run: [0.9, 0.18, 0.42] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 1.05], b: [G[0], G[1], G[2] + 1.68], color: 0x6fc8ff }],
  attacks: thrust(),
  // 쓰러짐: 창을 짚고 무릎을 꿇어 버티다 옆으로 무너진다
  death: { keys: [[0, 'hit', 0.05], [0.22, 'kneel', 0.3], [0.75, 'kneel', 0.95], [2.1, 'kneel', 1.2]], sway: (t) => ({ up: -0.2 * ramp(1, 1.5, t) }), bend: (t) => ({ pelvis: [0, 0, 1.3 * ramp(0.95, 1.5, t)], neck_01: [0.3 * ramp(0.8, 1.3, t), 0, 0] }) },
  casts: {
    hlv_throw: { two: 0, keys: [[0, 'throw', 0.1], [0.18, 'throw', 0.36], [0.3, 'throw', 0.6], [0.5, 'throw', 0.75], [0.95, 'throw', 1.3]], point: (t) => [t < 0.32 ? 1 : 0.5, 0.08, 0], trail: [[0.18, 0.4]], sway: (t) => ({ fwd: 0.3 * Math.sin(PI * Math.min(1, t / 0.9)) }), heat: () => 1.7,
      // 던진 뒤 허리가 접혀 투구가 어깨 밑으로 파묻히지 않게, 가슴을 세우고 날아간 창을 본다
      bend: (t) => { const o = ramp(0.14, 0.27, t) * ramp(0.95, 0.68, t); return { spine_01: [-0.24 * o, 0, 0], spine_02: [-0.26 * o, 0, 0], spine_03: [-0.2 * o, 0, 0], neck_01: [-0.12 * o, 0, 0], Head: [-0.16 * o, 0, 0] }; } },
    hlv_sweep: { whole: true, two: 0, keys: [[0, 'slashB', 0], [0.12, 'slashB', 0.2], [0.55, 'slashB', 0.24], [0.68, 'slashB', 0.45], [1.05, 'slashBr', 0.95]], trail: [[0.08, 0.66]], sway: (t) => ({ yaw: (() => { const p = Math.min(1, Math.max(0, (t - 0.06) / 0.54)); return p * p * (3 - 2 * p) * PI * 2; })() }), heat: () => 2 },
    mech_halvar: { whole: true, two: 0.9, keys: [[0, 'sprint', 0], [0.4, 'sprint', 0.55], [0.52, 'cross', 0.34], [0.72, 'cross', 0.44], [1.1, 'cross', 1]], point: () => [1, 0, 0], trail: [[0.05, 0.62]], sway: (t) => ({ pitch: 0.3 * (t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) * 4)) }), heat: () => 1.8 },
    ult: { whole: true, two: 0.8, keys: [[0, 'jumpUp', 0.5], [0.3, 'jumpAir', 0], [0.95, 'jumpAir', 1], [1.12, 'jumpLand', 0.1], [1.5, 'jumpLand', 0.3], [2, 'jumpLand', 1.1]], point: (t) => [t < 1.4 ? 1 : 0, t < 0.35 ? 0.9 : -1.2, 0], trail: [[0.1, 1.2]], heat: () => 2.4 },
  },
  clothLooks: [{ color: 0x24344f, kind: 'cloth', rough: 0.85, freq: 130, bump: 1.1 }],
  cloth: [{ bone: 'spine_03', look: 0, len: 1.06, rows: 9, flare: 1.6, wind: 1, drop: [0, -1, -0.12], top: [[-0.2, 1.47, -0.14], [-0.12, 1.475, -0.18], [-0.04, 1.475, -0.2], [0.04, 1.475, -0.2], [0.12, 1.475, -0.18], [0.2, 1.47, -0.14]] }, { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.1, stiff: 0.25, wind: 0.6, drop: [0, -1, 0.06], top: [[-0.065, 0.94, 0.135], [-0.022, 0.935, 0.147], [0.022, 0.935, 0.147], [0.065, 0.94, 0.135]] }],
};
