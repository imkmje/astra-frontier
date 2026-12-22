/** 카론: 갈라진 돌 살갗의 넋의 거인. 가슴의 세로 틈으로 넋이 새고, 등에서 갈비뼈가 뻗어 나왔다 */
import { ball, M, spike, sweep } from './bits';
import { curve, ramp, type Forge, type P2 } from './forge';
import { Kit, move, PI, tuft } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function charon(f: Forge, m: Mats): void {
  const soul = { freq: 8.5, w: 0.055, color: 0x7d46e8, glow: 1.5, spread: 0.4, dark: 0.1 };
  const rock = m({ color: 0xbdb4a4, kind: 'stone', rough: 0.86, freq: 34, bump: 2.3, crack: soul }), skin = m({ color: 0x8d857a, kind: 'stone', rough: 0.9, freq: 40, bump: 2.2, crack: { ...soul, freq: 11, w: 0.05, spread: 0.46, glow: 1.2 } });
  const bone = m({ color: 0xcfc2a0, kind: 'stone', rough: 0.62, freq: 70, bump: 0.9 }), vio = m({ color: 0xa06bff, kind: 'glow', glow: 3.4, pulse: 0.3 }), white = m({ color: 0xe9dcff, kind: 'glow', glow: 6, pulse: 0.2 }), root = m({ color: 0x4a4038, kind: 'hide', rough: 0.95, freq: 90, bump: 1.6 });
  f.suit(skin, skin, 0.004); const K = new Kit(f), g = f.fig, S = { mat: rock, th: 0.03, cell: 0.02 };
  const jag = (p: P2[], k: number): P2[] => p.map(([s, l], i) => [s + 0.012 * Math.sin(i * 5.1 + k), l + 0.012 * Math.sin(i * 3.7 + k * 2)]);
  // 가슴은 좌우로 쪼개졌고 그 사이로 넋이 흐른다
  for (const s of [1, -1]) f.plate({ on: K.body, ...S, bone: 'spine_03', gap: 0.012, out: jag([[0.022, 0.6], [0.12, 0.59], [0.16, 0.5], [0.225, 0.4], [0.235, 0.31], [0.16, 0.25], [0.05, 0.262], [0.018, 0.34], [0.03, 0.44], [0.014, 0.52]].map(([a, b]): P2 => [a * s, b]), s), bulge: (q, l) => 0.036 * Math.exp(-(((Math.abs(q) - 0.09) / 0.07) ** 2) - ((l - 0.46) / 0.09) ** 2) });
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) f.plate({ on: K.body, ...S, th: 0.02, gap: 0.006, out: jag([[0.02, 0.24 - i * 0.07], [0.075, 0.245 - i * 0.07], [0.085, 0.19 - i * 0.07], [0.07, 0.175 - i * 0.068], [0.016, 0.178 - i * 0.07]].map(([a, b]): P2 => [a * s, b]), i * 3 + s), bulge: () => 0.006 });
  for (const s of [1, -1]) f.plate({ on: K.body, ...S, th: 0.02, gap: 0.006, out: jag([[0.1, 0.24], [0.19, 0.27], [0.21, 0.14], [0.15, 0.05], [0.095, 0.09]].map(([a, b]): P2 => [a * s, b]), 9 + s) });
  f.part(sweep([[0.006, 1.49, 0.118], [-0.008, 1.42, 0.158], [0.012, 1.34, 0.168], [-0.006, 1.26, 0.142], [0.008, 1.17, 0.118], [0, 1.08, 0.112], [0.004, 0.99, 0.11]], [[0.004, 0.005], [0.013, 0.012], [0.008, 0.01], [0.015, 0.012], [0.006, 0.008], [0.009, 0.01], [0.002, 0.003]], { seg: 40, up: [1, 0, 0] }), vio, 'spine_02'); for (const [x, y, z] of [[0, 1.4, 0.172], [0.006, 1.29, 0.168], [-0.002, 1.2, 0.138]]) f.part(ball(0.011, 0.016, 0.009, 10), white, 'spine_02', [x, y, z]);
  K.spine({ ...S, out: [[0, 0.6], [0.09, 0.6], [0.16, 0.55], [0.18, 0.43], [0.17, 0.32], [0.12, 0.2], [0, 0.12]] });
  // 목: 드러난 힘줄
  const nk = g.at('neck_01'), H = g.at('Head'); for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.6, c = Math.cos(a), s = Math.sin(a); f.part(sweep([[s * 0.1, nk.y - 0.03, nk.z + c * 0.1], [s * 0.07, nk.y + 0.04, nk.z + c * 0.072], [s * 0.058, H.y + 0.03, H.z + c * 0.06]], [[0.016, 0.014], [0.009, 0.009], [0.013, 0.012]], { seg: 8 }), root, 'neck_01'); }
  // 머리: 눈 코 입 없는 돌 알, 가운데로 틈 한 줄
  K.egg({ mat: rock, grow: 0.004, tall: 1.12, grooves: [{ line: curve([[0.0, 0.34], [0.006, 0.26], [-0.006, 0.18], [0.005, 0.1], [0, 0.03], [0.001, 0.2]], 30), w: 0.004, d: 0.014, mat: vio }, { line: [[0.04, 0.29], [0.07, 0.22], [0.13, 0.2], [0.15, 0.12]], w: 0.003, d: 0.01 }, { line: [[-0.05, 0.08], [-0.09, 0.14], [-0.08, 0.2], [-0.13, 0.27]], w: 0.003, d: 0.01 }] });
  // 등에서 어깨 너머로 굽어 나온 갈비뼈
  const k = f.mark(); for (let i = 0; i < 6; i++) { const y = 1.17 + i * 0.066, r = 0.15 + i * 0.026, top = 0.06 + i * 0.05; f.part(spike([[0.035, y, -0.13], [r * 0.9, y + 0.05, -0.23], [r * 1.35, y + top * 0.8, -0.19], [r * 1.42, y + top + 0.07, -0.07], [r * 1.2, y + top + 0.1, 0.02 + i * 0.01]], 0.022, 0.75, 18), bone, 'spine_03'); }
  for (let i = 0; i < 6; i++) f.part(ball(0.024, 0.026, 0.03, 10), bone, 'spine_03', [0, 1.17 + i * 0.066, -0.14]);
  // 팔다리의 돌덩이
  K.shoulder(2, { ...S, size: 1.05, puff: 0.06, th: 0.032 }); const up = -PI / 2 * K.arm.mean, u2 = -PI / 2 * K.fore.mean;
  f.plate({ on: K.arm, ...S, th: 0.022, bone: 'upperarm_l', out: jag(move([[-0.09, 0.2], [0.08, 0.19], [0.1, 0.29], [0, 0.32], [-0.09, 0.3]], up), 3), bulge: () => 0.012 });
  f.plate({ on: K.fore, ...S, th: 0.03, bone: 'lowerarm_l', out: jag(move([[-0.09, 0.02], [0.08, 0.01], [0.12, 0.1], [0.09, 0.24], [0, 0.27], [-0.1, 0.23], [-0.12, 0.1]], u2), 5), bulge: (_s, l) => 0.018 * ramp(0.24, 0.06, l) }); for (let i = 0; i < 3; i++) f.part(spike([[g.at('lowerarm_l').x + 0.03 + i * 0.07, 1.46, -0.11], [g.at('lowerarm_l').x + 0.01 + i * 0.07, 1.485, -0.17], [g.at('lowerarm_l').x - 0.03 + i * 0.07, 1.49, -0.22]], 0.018, 0.7, 6), bone, 'lowerarm_l');
  K.hand({ mat: rock, k: 1.15 }); const hx = g.at('hand_l'); for (let i = 0; i < 4; i++) f.part(spike([[hx.x + 0.16, hx.y - 0.004, hx.z - 0.034 + i * 0.024], [hx.x + 0.2, hx.y - 0.002, hx.z - 0.036 + i * 0.025], [hx.x + 0.235, hx.y - 0.02, hx.z - 0.036 + i * 0.026]], 0.01, 1, 5), bone, ['pinky_03_l', 'ring_03_l', 'middle_03_l', 'index_03_l'][i]);
  f.plate({ on: K.thigh, ...S, th: 0.028, bone: 'thigh_l', out: jag([[0.07, 0.06], [0.1, 0.2], [0.07, 0.33], [-0.02, 0.36], [-0.12, 0.31], [-0.16, 0.16], [-0.1, 0.03]], 2), bulge: () => 0.01 }); K.knee({ mat: rock, r: 0.06 });
  K.greave({ ...S, th: 0.028, calf: true, flare: 0.02 }); K.boot({ mat: rock, k: 1.1 }); f.mirror(k);
  // 어깨에 매달린 넋의 술
  f.part(tuft(120, (_i, r) => { const a = r() * PI * 2, q = 0.16 + r() * 0.05; return { p: [Math.cos(a) * q * 1.12, 1.47 + r() * 0.03, Math.sin(a) * q * 0.72 - 0.03], d: [Math.cos(a), 0.35, Math.sin(a)], len: 0.05 + r() * 0.05, r: 0.006 }; }), root, 'spine_03'); void M;
}
export const charonMoves: Moves = {
  idle: 'zombieIdle', calm: 'idle', run: 'stalk', stride: 1.45, lean: 0.12,
  attacks: [
    { keys: [[0, 'throw', 0.12], [0.24, 'throw', 0.38], [0.4, 'throw', 0.62], [0.95, 'throw', 1.3]], hit: 0.34 },
    { keys: [[0, 'spellIn', 0], [0.3, 'spellShoot', 0], [0.42, 'spellShoot', 0.12], [0.95, 'spellShoot', 0.5]], hit: 0.3 },
  ],
  casts: {
    cha_toll: { keys: [[0, 'chop', 0], [0.24, 'throw', 0.38], [0.38, 'throw', 0.62], [0.7, 'throw', 0.75], [1.15, 'zombieIdle', 0]], heat: (t) => 1 + 2 * ramp(0.1, 0.38, t) * ramp(1.1, 0.7, t) },
    cha_chains: { keys: [[0, 'spellIn', 0.2], [0.16, 'spellShoot', 0.1], [0.36, 'hook', 0.05], [0.72, 'scratch', 0.5], [1.15, 'zombieIdle', 0]], heat: () => 1.8 },
    cha_ashfall: { keys: [[0, 'scratch', 0.2], [0.3, 'scratch', 0.5], [0.85, 'scratch', 0.56], [1.25, 'zombieIdle', 0]], heat: () => 2, sway: (t) => ({ pitch: -0.25 * ramp(0.1, 0.35, t) * ramp(1.2, 0.85, t) }) },
    ult: { whole: true, heat: (t) => 1 + 3 * ramp(0.4, 1, t) * ramp(2.1, 1.7, t), keys: [[0, 'kneel', 0], [0.5, 'kneel', 0.75], [0.8, 'kneel', 1], [1.15, 'scratch', 0.5], [1.7, 'scratch', 0.56], [2.2, 'zombieIdle', 0]], sway: (t) => ({ up: 0.25 * ramp(0.9, 1.2, t) * ramp(2.1, 1.7, t), pitch: -0.25 * ramp(0.9, 1.2, t) * ramp(2.1, 1.7, t) }) },
  },
  clothLooks: [{ color: 0x3a3048, kind: 'cloth', rough: 0.95, freq: 120, bump: 1.4, crack: { freq: 6, w: 0.04, color: 0x8a4cff, glow: 1.6, spread: 0.4, dark: 0.3 } }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.66, rows: 7, flare: 1.4, stiff: 0.12, wind: 0.8, drop: [0, -1, -0.05], hem: (u) => 0.62 + 0.38 * Math.abs(Math.sin(u * 7.3 + 0.4)), top: [[-0.15, 0.98, -0.08], [-0.09, 0.985, -0.125], [-0.03, 0.985, -0.14], [0.03, 0.985, -0.14], [0.09, 0.985, -0.125], [0.15, 0.98, -0.08]] }, { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.2, stiff: 0.2, wind: 0.6, drop: [0, -1, 0.05], hem: (u) => 0.7 + 0.3 * Math.abs(Math.sin(u * 6 + 1)), top: [[-0.08, 0.97, 0.12], [-0.027, 0.965, 0.135], [0.027, 0.965, 0.135], [0.08, 0.97, 0.12]] }],
};
