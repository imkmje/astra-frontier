/** 테레스: 눈을 가린 잿빛 살갗의 땅속 사냥꾼. 겹겹이 이은 가죽과 송곳니 목걸이, 제 키만 한 뼈 작살 */
import { ball, blade, ring, soft, spike, sweep, turn } from './bits';
import { curve, ramp, type Forge } from './forge';
import { Kit, gripOf, move, PI, tuft } from './kit';
import { thrust } from './halvar';
import { itemsOf, type P3 } from './lady';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function teres(f: Forge, m: Mats): void {
  const skin = m({ color: 0x8b8f8c, kind: 'stone', rough: 0.72, freq: 60, bump: 1.1, crack: { freq: 6, w: 0.016, color: 0x3fd8c4, glow: 3, spread: 0.3, dark: 0.7 } }), hide = m({ color: 0x5d4632, kind: 'hide', rough: 0.78, freq: 62, bump: 1.7 }), dark = m({ color: 0x2e2620, kind: 'hide', rough: 0.85, freq: 90, bump: 1.3 }), cloth = m({ color: 0x3b332c, kind: 'cloth', rough: 0.95, freq: 150, bump: 1.6 });
  const bone = m({ color: 0xe0d4b6, kind: 'stone', rough: 0.5, freq: 60, bump: 0.7 }), rope = m({ color: 0x9a8258, kind: 'cloth', rough: 0.95, freq: 220, bump: 1.6 }), teal = m({ color: 0x5ff2dc, kind: 'glow', glow: 3.2, pulse: 0.25 });
  const P = { mat: hide, trim: { w: 0.006, h: 0.002, mat: dark } }; f.suit(skin, skin, 0, (b, p) => b !== 'Head' || p.z < f.fig.at('Head').z + 0.05); // 머리 껍질 밖으로 나오는 맨몸의 턱은 뺀다
  const K = new Kit(f), g = f.fig;
  // 겹가죽 조끼: 비늘처럼 덮은 띠
  for (let r = 0; r < 6; r++) { const l = 0.13 + r * 0.075; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const c = s * (0.055 + i * 0.105 - (r % 2) * 0.05); if (r > 4 && i > 1) continue; f.plate({ on: K.body, mat: hide, bone: r > 2 ? 'spine_03' : undefined, th: 0.013, gap: 0.006 + (r % 2) * 0.007, cell: 0.03, trim: { w: 0.005, h: 0.002, mat: dark }, bulge: (_q, y) => 0.014 * ramp(l + 0.06, l - 0.03, y), out: curve(move([[-0.055, l + 0.075], [0.055, l + 0.075], [0.057, l], [0.03, l - 0.03], [0, l - 0.042], [-0.03, l - 0.03], [-0.057, l]], c), 20) }); } }
  K.belt({ mat: dark, l: 0.04, h: 0.05 }); f.part(turn([[0, 0.02], [0.03, 0.016], [0.045, 0]], 7).rotateX(PI / 2), bone, 'pelvis', [0, g.at('pelvis').y + 0.05, 0.142]);
  // 송곳니 목걸이
  const n = g.at('neck_01'); f.part(ring(0.13, 0.006, 40).rotateX(PI / 2 + 0.5).scale(1, 1, 1), rope, 'spine_03', [0, n.y - 0.045, 0.045]); for (let i = -4; i <= 4; i++) { const a = i * 0.27, x = Math.sin(a) * 0.132, z = 0.045 + Math.cos(a) * 0.115 + 0.012, y = n.y - 0.045 - Math.cos(a) * 0.063, L = 0.075 - Math.abs(i) * 0.008; f.part(spike([[x, y, z], [x * 1.04, y - L * 0.55, z + 0.014], [x * 0.98, y - L, z + 0.004]], 0.0135, 0.8, 8), bone, 'spine_03'); f.part(ball(0.0085), i % 2 ? teal : rope, 'spine_03', [x, y + 0.004, z]); }
  // 머리: 민머리에 뼈 돋은 줄, 눈가리개
  const H = g.at('Head'), eggAt = itemsOf(f).length; K.egg({ mat: skin, grow: -0.008, chin: 0.7, bulge: (s, l) => 0.012 * Math.exp(-((s / 0.014) ** 2) - (((l - 0.115) / 0.035) ** 2)) - 0.006 * Math.exp(-(((Math.abs(s) - 0.045) / 0.02) ** 2) - (((l - 0.15) / 0.02) ** 2)), grooves: [{ line: [[-0.028, 0.068], [0, 0.072], [0.028, 0.068]], w: 0.002, d: 0.006 }] });
  const bon = f.shell([0, H.y + 0.05, H.z + 0.003], [0, H.y + 0.18, H.z + 0.003], 'Head', (t) => 0.105 + 0.026 * Math.max(0, Math.cos(t)) ** 2 + 0.014 * Math.max(0, -Math.cos(t)), 0.115); for (let i = 0; i < 3; i++) f.plate({ on: bon, mat: cloth, th: 0.007, gap: 0.004 + (i % 2) * 0.004, cell: 0.02, crease: 1, bulge: (s) => 0.003 * Math.sin(s * 60 + i * 2), out: [[-0.361, 0.034 + i * 0.02], [0.361, 0.034 + i * 0.02], [0.361, 0.064 + i * 0.02], [-0.361, 0.064 + i * 0.02]] });
  f.part(soft(0.05, 0.05, 0.03, 0.012), cloth, 'Head', [0.03, H.y + 0.11, H.z - 0.135]); { const shell = itemsOf(f).slice(eggAt, eggAt + 2).map((i) => i.geo.attributes), hug = (p: P3, l: number): P3 => { let best = 1, o = p; for (const { position: A, normal: N } of shell) for (let i = 0; i < A.count; i++) { const d = (A.getX(i) - p[0]) ** 2 + (A.getY(i) - p[1]) ** 2 + (A.getZ(i) - p[2]) ** 2; if (d < best) { best = d; o = [A.getX(i) + N.getX(i) * l, A.getY(i) + N.getY(i) * l, A.getZ(i) + N.getZ(i) * l]; } } return o; }; /* 가시는 머리 살갗에 뿌리를 박는다 */ for (let r = -2; r <= 2; r++) for (let i = 0; i < 5; i++) { const t = 0.5 + i * 0.42, u = r * 0.34, y = Math.sin(t) * Math.cos(u), p: P3 = [Math.sin(u) * 0.1, H.y + 0.1 + y * 0.15, H.z + 0.003 + Math.cos(t) * Math.cos(u) * 0.11], q = (l: number, back: number): P3 => { const o = hug(p, l); return [o[0], o[1], o[2] - back]; }; f.part(spike([q(-0.004, 0), q(0.016, 0.005), q(0.036 - 0.004 * Math.abs(r), 0.018)], 0.0095, 1, 4), bone, 'Head'); } }
  const k = f.mark(); for (const s of [1]) f.part(spike([[s * 0.09, H.y + 0.1, -0.01], [s * 0.14, H.y + 0.14, -0.04], [s * 0.165, H.y + 0.15, -0.1]], 0.02, 0.35, 6), skin, 'Head');
  // 어깨: 겹가죽 넉 장 + 뼈 가시
  K.shoulder(3, { ...P, size: 1.02, puff: 0.042, step: 0.052 }); const a = g.at('upperarm_l'); for (let i = 0; i < 3; i++) f.part(spike([[a.x + 0.02 + i * 0.05, a.y + 0.1 - i * 0.012, a.z - 0.01], [a.x + 0.035 + i * 0.055, a.y + 0.16 - i * 0.014, a.z - 0.03], [a.x + 0.03 + i * 0.055, a.y + 0.225 - i * 0.02, a.z - 0.07]], 0.019 - i * 0.002, 0.9, 8), bone, 'upperarm_l');
  // 팔뚝: 감은 천과 뼈 토시
  for (let i = 0; i < 7; i++) { const l = 0.05 + i * 0.03; f.plate({ on: K.fore, mat: i % 3 ? cloth : rope, th: 0.006, gap: 0.003 + (i % 2) * 0.004, bone: 'lowerarm_l', cell: 0.03, out: [[-PI * K.fore.mean, l + 0.004], [PI * K.fore.mean, l - 0.004], [PI * K.fore.mean, l + 0.028], [-PI * K.fore.mean, l + 0.036]] }); }
  K.forearm({ mat: bone, th: 0.012, gap: 0.016, flare: 0.012, out: [[0, 0.04], [0.035, 0.05], [0.05, 0.1], [0.045, 0.19], [0.025, 0.24], [0, 0.25]] }); K.hand({ mat: dark, k: 0.94 });
  // 다리: 털 두른 가죽 각반
  K.tasset({ ...P, at: [0.02, -0.09, -0.19], n: 1, len: 0.26 }); K.cuisse({ ...P }); K.knee({ mat: bone, r: 0.052 }); f.part(spike([[g.at('calf_l').x, g.at('calf_l').y + 0.01, 0.07], [g.at('calf_l').x, g.at('calf_l').y + 0.035, 0.11], [g.at('calf_l').x, g.at('calf_l').y + 0.07, 0.115]], 0.018, 0.8, 6), bone, 'calf_l'); K.greave({ ...P }); for (let i = 0; i < 4; i++) f.plate({ on: K.shin, mat: rope, th: 0.007, gap: 0.028, bone: 'calf_l', cell: 0.03, out: [[-PI * K.shin.mean, 0.12 + i * 0.075], [PI * K.shin.mean, 0.12 + i * 0.075], [PI * K.shin.mean, 0.132 + i * 0.075], [-PI * K.shin.mean, 0.132 + i * 0.075]] }); K.boot({ mat: dark, second: hide, sole: dark, k: 1.04 });
  const c = g.at('calf_l'); f.part(tuft(130, (_i, r) => { const q = r() * PI * 2; return { p: [c.x + Math.cos(q) * 0.064, c.y - 0.05 + r() * 0.02, 0.004 + Math.sin(q) * 0.064], d: [Math.cos(q), 0.15, Math.sin(q)], len: 0.035 + r() * 0.03, r: 0.008 }; }, 33), cloth, 'calf_l'); f.mirror(k);
  // 등에 멘 여벌 작살 둘 (자루 아래쪽은 짧게: 몸을 숙여도 허리를 꿰뚫지 않는다)
  for (const [x, t] of [[0.05, 0.35], [-0.04, 0.12]]) { const y = 1.3, z = -0.2, d: [number, number, number] = [Math.sin(t) * 0.62, Math.cos(t) * 0.62, -0.03]; f.part(sweep([[x - d[0] * 0.3, y - d[1] * 0.3, z], [x, y, z], [x + d[0] * 0.8, y + d[1] * 0.8, z + d[2]]], [[0.011, 0.011], [0.011, 0.011]], { seg: 6 }), bone, 'spine_03'); f.part(spike([[x + d[0] * 0.78, y + d[1] * 0.78, z + d[2]], [x + d[0] * 0.95, y + d[1] * 0.95, z + d[2]], [x + d[0] * 1.12, y + d[1] * 1.12, z + d[2]]], 0.026, 0.45, 6), bone, 'spine_03'); }
  f.part(sweep([[-0.16, 1.44, 0.13], [0.02, 1.28, 0.175], [0.16, 1.06, 0.13]], [[0.022, 0.006], [0.022, 0.006]], { seg: 14, up: [0, 0, 1] }), dark, 'spine_03');
  // 뼈 작살
  const h = gripOf(f); f.part(turn([[0.012, -0.86], [0.019, -0.5], [0.016, -0.1], [0.019, 0.3], [0.016, 0.7], [0.022, 1.04]], 10).rotateX(PI / 2), bone, 'hand_r', h); for (const z of [-0.5, 0.3, 0.7]) f.part(ball(0.026, 0.026, 0.02, 10), bone, 'hand_r', [h[0], h[1], h[2] + z]); for (let i = 0; i < 8; i++) f.part(ring(0.0205, 0.0055, 12, PI * 2, 6), i % 4 ? rope : dark, 'hand_r', [h[0], h[1], h[2] - 0.05 + i * 0.0125]); for (let i = 0; i < 6; i++) f.part(ring(0.023, 0.006, 12, PI * 2, 6), rope, 'hand_r', [h[0], h[1], h[2] + 0.94 + i * 0.0125]);
  f.part(blade([[1.02, 0.024, 0.018], [1.1, 0.045, 0.02], [1.26, 0.03, 0.014], [1.46, 0.001, 0.001]], 0.3), bone, 'hand_r', h); for (const s of [1, -1]) for (const z of [1.1, 1.2]) f.part(spike([[s * 0.026, 0, z + 0.04], [s * 0.066, 0, z], [s * 0.09, 0, z - 0.075]], 0.013, 0.6, 6), bone, 'hand_r', h); f.part(ball(0.013, 0.021, 0.02, 10), teal, 'hand_r', [h[0], h[1], h[2] + 1.07]);
  for (let i = 0; i < 4; i++) f.part(ring(0.05 + i * 0.004, 0.0065, 26, PI * 2, 6).rotateX(0.2 * (i - 1.5)), rope, 'hand_r', [h[0], h[1] - 0.04, h[2] - 0.8 + i * 0.01]);
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
export const teresMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'jog', stride: 3, lean: 0.17, poise: 0.66, grip: { at: [G[0], G[1], G[2] + 0.4], k: 0.85 }, point: { idle: [0.85, 0.35, 0.36], run: [0.9, 0.1, 0.42] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 1], b: [G[0], G[1], G[2] + 1.45], color: 0x8fe8d8 }],
  attacks: [
    // 내리꽂기: 작살을 어깨 위로 들어 올렸다가 한 발 디디며 앞으로 찔러 넣고, 두 손으로 되잡는다
    { keys: [[0, 'throw', 0.12], [0.2, 'throw', 0.3], [0.3, 'cross', 0.34], [0.42, 'cross', 0.44], [0.58, 'cross', 0.56], [0.95, 'cross', 1]], hit: 0.28, two: 0.15, point: (t) => [1, 0.34 * ramp(0.24, 0.08, t) - 0.1 * ramp(0.2, 0.3, t) * ramp(0.7, 0.42, t), 0], trail: [[0.2, 0.4]], sway: (t) => ({ fwd: -0.08 * ramp(0, 0.18, t) * ramp(0.3, 0.2, t) + 0.26 * ramp(0.2, 0.32, t) * ramp(0.92, 0.5, t), pitch: -0.06 * ramp(0, 0.18, t) * ramp(0.3, 0.2, t) + 0.12 * ramp(0.2, 0.32, t) * ramp(0.9, 0.48, t) }) },
    { ...thrust()[0], hit: 0.24 },
  ],
  // 쓰러짐: 움찔하고 무릎부터 꺾여 주저앉았다가, 일어서지 못하고 그대로 뒤로 넘어간다
  death: { keys: [[0, 'hit', 0], [0.2, 'kneel', 0.35], [0.7, 'kneel', 0.8], [0.95, 'kneel', 0.84], [1.55, 'death', 2.1], [2.1, 'death', 2.4]] },
  casts: {
    tr_harpoon: { two: 0, keys: [[0, 'throw', 0.16], [0.12, 'throw', 0.3], [0.22, 'cross', 0.36], [0.42, 'cross', 0.46], [0.6, 'hook', 0.05], [0.9, 'hook', 0.1], [1.25, 'hookr', 0.5]], point: (t) => [1, t < 0.45 ? 0 : 0.35, 0], sway: (t) => ({ fwd: 0.2 * ramp(0.1, 0.24, t) - 0.45 * ramp(0.42, 0.62, t) + 0.25 * ramp(0.9, 1.2, t) }), heat: () => 2 },
    tr_scatter: { two: 0.4, keys: [[0, 'slashB', 0], [0.08, 'slashB', 0.16], [0.18, 'slashB', 0.34], [0.38, 'slashB', 0.5], [0.8, 'slashBr', 0.9]], trail: [[0.04, 0.26]], sway: (t) => ({ fwd: -0.5 * Math.sin(PI * Math.min(1, t / 0.6)) }) },
    tr_tremor: { whole: true, two: 0.9, keys: [[0, 'jumpUp', 0.5], [0.22, 'throw', 0.36], [0.38, 'kneel', 0.7], [0.75, 'kneel', 0.8], [1.2, 'swordIdle', 0]], point: (t) => [1, t < 0.24 ? 0.9 : -1.35, 0], sway: (t) => ({ up: 0.35 * Math.sin(PI * Math.min(1, t / 0.36)) }), heat: () => 2.4 },
    ult: { whole: true, two: 0.9, keys: [[0, 'kneel', 0], [0.3, 'kneel', 0.7], [1.26, 'kneel', 0.9], [1.36, 'cross', 0.36], [1.7, 'cross', 0.44], [2.2, 'cross', 1]], point: () => [1, 0.04, 0], trail: [[1.24, 1.6]], sway: (t) => ({ fwd: t > 1.3 ? -0.4 * Math.sin(PI * Math.min(1, (t - 1.3) / 0.6)) : 0 }), heat: (t) => 1 + 3 * ramp(0.2, 1.3, t) * ramp(2, 1.5, t) },
  },
  clothLooks: [{ color: 0x4a3b2e, kind: 'hide', rough: 0.9, freq: 60, bump: 1.6 }, { color: 0x3b332c, kind: 'cloth', rough: 0.95, freq: 150, bump: 1.4 }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.55, rows: 6, flare: 1.5, stiff: 0.18, wind: 0.6, drop: [0, -1, -0.08], hem: (u) => 0.75 + 0.25 * Math.abs(Math.sin(u * 9)), top: [[-0.15, 0.96, -0.08], [-0.09, 0.965, -0.13], [-0.03, 0.965, -0.15], [0.03, 0.965, -0.15], [0.09, 0.965, -0.13], [0.15, 0.96, -0.08]] }, { bone: 'pelvis', look: 0, len: 0.45, rows: 5, flare: 1.15, stiff: 0.25, wind: 0.5, drop: [0, -1, 0.05], hem: (u) => 1 - 0.3 * Math.abs(u - 0.5) * 2, top: [[-0.07, 0.95, 0.13], [-0.023, 0.945, 0.145], [0.023, 0.945, 0.145], [0.07, 0.95, 0.13]] }, { bone: 'Head', look: 1, len: 0.42, rows: 7, flare: 0.8, stiff: 0.03, wind: 1.5, drop: [0.1, -1, -0.4], top: [[0.01, 1.7, -0.14], [0.03, 1.69, -0.145], [0.05, 1.68, -0.14]] }],
};
