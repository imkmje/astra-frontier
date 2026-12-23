/** 토니카: 합창 지휘자. 얼굴 없는 청동 알 머리에 빛나는 현 여덟 줄, 해진 연미복, 가느다란 지휘봉. 발은 땅에 닿지 않는다 */
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { curve, ramp, type Forge } from './forge';
import { Kit, gripOf, move, PI, tuft } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function tonica(f: Forge, m: Mats): void {
  const bronze = m({ color: 0x3c5a4e, kind: 'stone', metal: 0.55, rough: 0.42, freq: 40, bump: 1, crack: { freq: 5, w: 0.012, color: 0x4fe8bf, glow: 1.6, spread: 0.35, dark: 0.7 } }), coat = m({ color: 0x22312c, kind: 'cloth', rough: 0.9, freq: 312, bump: 1.7 }), lining = m({ color: 0x3f5f54, kind: 'cloth', rough: 0.7, freq: 390, bump: 1.1 }), vest = m({ color: 0x46564e, kind: 'cloth', rough: 0.75, freq: 442, bump: 1.3 }), shirt = m({ color: 0x9fb0a6, kind: 'cloth', rough: 0.85, freq: 416 });
  const brass = m({ color: 0xb0945a, kind: 'steel', metal: 1, rough: 0.34, freq: 70, bump: 0.8 }), str = m({ color: 0x7dffdc, kind: 'glow', glow: 3.4, pulse: 0.3 }), wood = m({ color: 0x5b3d26, kind: 'hide', rough: 0.5, freq: 40 });
  const T = { w: 0.006, h: 0.003, mat: lining }, P = { mat: coat, trim: T }; f.suit(coat, bronze); const K = new Kit(f), g = f.fig, k0 = K.k, w = K.body.mean / 0.133, F = (p: Array<[number, number]>) => p.map(([a, b]): [number, number] => [a * w, b * k0]);
  // 셔츠 가슴과 조끼, 앞섶이 벌어진 연미복
  f.plate({ on: K.body, mat: shirt, th: 0.008, gap: 0.006, bone: 'spine_03', out: F([[-0.05, 0.6], [0.05, 0.6], [0.03, 0.36], [-0.03, 0.36]]), grooves: [{ line: F([[0, 0.6], [0, 0.36]]), w: 0.0015, d: 0.004 }] });
  for (const s of [1, -1]) f.plate({ on: K.body, mat: vest, th: 0.011, gap: 0.012, cell: 0.022, trim: { w: 0.005, h: 0.002, mat: brass }, out: F([[0.004, 0.36], [0.05, 0.55], [0.11, 0.55], [0.15, 0.3], [0.14, 0.06], [0.055, 0.0], [0.004, 0.05]].map(([a, b]): [number, number] => [a * s, b])) });
  for (let i = 0; i < 4; i++) f.part(ball(0.009), brass, i < 2 ? 'spine_03' : 'spine_01', [0.018, g.at('pelvis').y + 0.09 + (3 - i) * 0.07, 0.158 - (i > 1 ? 0.012 : 0)]);
  for (const s of [1, -1]) {
    f.plate({ on: K.body, mat: coat, th: 0.017, gap: 0.024, cell: 0.024, trim: T, bulge: (a, l) => 0.018 * Math.exp(-(((Math.abs(a) - 0.1) / 0.05) ** 2) - (((l - 0.45) / 0.08) ** 2)), out: F([[0.085, 0.6], [0.15, 0.6], [0.2, 0.45], [0.34, 0.36], [0.4, 0.2], [0.4, 0.02], [0.2, 0.06], [0.115, 0.13], [0.085, 0.3], [0.1, 0.46]].map(([a, b]): [number, number] => [a * s, b])) });
    // 깃: 넓게 접힌 라펠
    f.plate({ on: K.body, mat: lining, th: 0.012, gap: 0.042, bone: 'spine_03', cell: 0.02, trim: { w: 0.004, h: 0.002, mat: brass }, out: F([[0.05, 0.62], [0.1, 0.61], [0.16, 0.53], [0.15, 0.475], [0.17, 0.455], [0.12, 0.35], [0.083, 0.25], [0.07, 0.42]].map(([a, b]): [number, number] => [a * s, b])) });
  }
  K.spine({ ...P, th: 0.018 }); K.belt({ mat: coat, l: 0.0, h: 0.05 });
  // 세운 목깃과 목띠
  const n = g.at('neck_01'), H = g.at('Head'); for (const s of [1, -1]) f.part(sweep([[s * 0.035, n.y - 0.01, n.z + 0.125], [s * 0.1, n.y + 0.03, n.z + 0.06], [s * 0.1, n.y + 0.05, n.z - 0.05], [0, n.y + 0.055, n.z - 0.1]], [[0.007, 0.035], [0.008, 0.05], [0.008, 0.055], [0.008, 0.055]], { seg: 16, up: [0, 1, 0] }), coat, 'spine_03');
  for (let i = 0; i < 3; i++) f.part(soft(0.075 - i * 0.012, 0.035, 0.026, 0.01), shirt, 'spine_03', [0, n.y - 0.004 - i * 0.03, n.z + 0.112 + i * 0.006]); f.part(ball(0.012, 0.012, 0.008), str, 'spine_03', [0, n.y - 0.004, n.z + 0.13]);
  // 머리: 이목구비 없는 알, 턱으로 모이는 여덟 줄의 현과 그 끝의 줄감개
  K.egg({ mat: bronze, grow: 0.012, tall: 1.14, chin: 0.55, cell: 0.013 }); const rad = (th: number, u: number) => { const r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.52) / 0.5, 2.5)), 0.5), c = Math.max(0, Math.cos(th)); return r * (0.108 + 0.034 * c * c * (0.75 + 0.45 * ramp(0.7, 0.2, u) * 0.55)) * (u < 0.4 ? 0.8 + 0.2 * ramp(0, 0.4, u) : 1) + 0.016; };
  for (let i = 0; i < 8; i++) { const e = (i - 3.5) / 3.5, top = 0.8 - 0.09 * e * e - i * 0.012, pt = (t: number): [number, number, number] => { const u = 0.12 + (top - 0.12) * t, th = e * 0.92 * ramp(-0.25, 1, t) + 0.0, r = rad(th, u); return [Math.sin(th) * r, H.y - 0.048 + u * 0.359, H.z + 0.003 + Math.cos(th) * r]; }; f.part(sweep([pt(0), pt(0.33), pt(0.66), pt(1)], [[0.0022, 0.0022], [0.0022, 0.0022]], { seg: 16 }), str, 'Head'); f.part(ball(0.0075, 0.0075, 0.009, 10), brass, 'Head', pt(1)); }
  const base = rad(0, 0.12); f.part(soft(0.05, 0.014, 0.012, 0.004), brass, 'Head', [0, H.y - 0.004, H.z + base]);
  const k = f.mark(); K.shoulder(2, { ...P, size: 0.95, puff: 0.028, th: 0.016 }); const a = g.at('upperarm_l');
  // 어깨의 해진 술과 소매
  f.part(tuft(150, (_i, r) => { const q = r() * PI * 2; return { p: [a.x + 0.09 + r() * 0.03, a.y + 0.012 + Math.cos(q) * 0.072, a.z + Math.sin(q) * 0.074], d: [0.9, Math.cos(q) * 0.5 - 0.4, Math.sin(q) * 0.6], len: 0.04 + r() * 0.05, r: 0.004 }; }, 4), lining, 'upperarm_l');
  f.plate({ on: K.arm, mat: coat, th: 0.012, gap: 0.01, out: [[-PI * K.arm.mean, 0.12], [PI * K.arm.mean, 0.12], [PI * K.arm.mean, K.arm.len - 0.01], [-PI * K.arm.mean, K.arm.len - 0.01]], bulge: (s, l) => 0.005 * Math.sin(l * 70 + s * 14) }); f.plate({ on: K.fore, mat: coat, th: 0.012, gap: 0.01, trim: T, bulge: (s, l) => 0.02 * ramp(0.12, K.fore.len, l) + 0.004 * Math.sin(l * 60 + s * 16), out: [[-PI * K.fore.mean, 0], [PI * K.fore.mean, 0], [PI * K.fore.mean, K.fore.len - 0.045], [-PI * K.fore.mean, K.fore.len - 0.045]] });
  const L = K.fore.len; f.plate({ on: K.fore, mat: lining, th: 0.012, gap: 0.03, trim: { w: 0.004, h: 0.002, mat: brass }, bone: 'lowerarm_l', out: [[-PI * K.fore.mean, L - 0.105], [PI * K.fore.mean, L - 0.105], [PI * K.fore.mean, L - 0.045], [-PI * K.fore.mean, L - 0.045]] }); f.plate({ on: K.fore, mat: shirt, th: 0.008, gap: 0.012, bone: 'lowerarm_l', bulge: (s) => 0.006 * Math.sin(s * 90), out: [[-PI * K.fore.mean, L - 0.05], [PI * K.fore.mean, L - 0.05], [PI * K.fore.mean, L - 0.012], [-PI * K.fore.mean, L - 0.012]] });
  K.hand({ mat: shirt, k: 0.86 }); for (let i = 0; i < 3; i++) f.part(ball(0.007), brass, 'lowerarm_l', [g.at('hand_l').x - 0.095, g.at('hand_l').y + 0.03, g.at('hand_l').z - 0.04 + i * 0.022]);
  f.plate({ on: K.thigh, mat: coat, th: 0.01, gap: 0.008, out: [[-PI * K.thigh.mean, 0.05], [PI * K.thigh.mean, 0.05], [PI * K.thigh.mean, K.thigh.len], [-PI * K.thigh.mean, K.thigh.len]], bulge: (s, l) => 0.004 * Math.sin(l * 40 + s * 20) }); f.plate({ on: K.shin, mat: coat, th: 0.01, gap: 0.008, trim: T, out: [[-PI * K.shin.mean, 0], [PI * K.shin.mean, 0], [PI * K.shin.mean, 0.32], [-PI * K.shin.mean, 0.32]], bulge: (s, l) => 0.018 * ramp(0.1, 0.32, l) + 0.004 * Math.sin(l * 46 + s * 20) });
  f.plate({ on: K.thigh, mat: lining, th: 0.004, gap: 0.02, cell: 0.03, out: move([[-0.01, 0.05], [0.01, 0.05], [0.01, K.thigh.len], [-0.01, K.thigh.len]], PI / 2 * K.thigh.mean) }); K.boot({ mat: bronze, second: coat, sole: brass, shaft: 0.21, k: 0.95 }); f.part(soft(0.05, 0.02, 0.012, 0.004), brass, 'ball_l', [g.at('foot_l').x, 0.075, 0.1]); f.mirror(k);
  // 등: 부러진 오르간 관 여섯이 부챗살로
  for (let i = 0; i < 6; i++) { const e = i - 2.5, h = 0.36 + 0.12 * Math.cos(e * 0.7) - (i === 4 ? 0.12 : 0); f.part(turn([[0.004, -0.12], [0.022, -0.08], [0.022, h], [0.018, h], [0.018, 0]], 14), brass, 'spine_03', M([e * 0.046, 1.32, -0.2 - Math.abs(e) * -0.008], [-0.2, 0, -e * 0.13])); f.part(soft(0.014, 0.03, 0.008, 0.002), str, 'spine_03', M([e * 0.05, 1.335, -0.182 + Math.abs(e) * 0.006], [-0.2, 0, -e * 0.13])); }
  // 지휘봉
  const h = gripOf(f); f.part(turn([[0, -0.06], [0.014, -0.052], [0.017, -0.02], [0.01, 0.03], [0.007, 0.06]], 14).rotateX(PI / 2), wood, 'hand_r', h); f.part(turn([[0.007, 0.05], [0.0055, 0.4], [0.003, 0.72], [0, 0.73]], 8).rotateX(PI / 2), brass, 'hand_r', h); f.part(ball(0.017), str, 'hand_r', [h[0], h[1], h[2] + 0.74]); f.part(ring(0.012, 0.003, 16), brass, 'hand_r', [h[0], h[1], h[2] + 0.055]); void curve; void spike;
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
export const tonicaMoves: Moves = {
  idle: 'spellIdle', calm: 'shieldIdle', run: 'shieldIdle', stride: 9, lean: 0.3, hover: 0.16, point: { idle: [0.8, 0.5, 0.3], run: [0.75, 0.25, 0.5] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.45], b: [G[0], G[1], G[2] + 0.76], color: 0x7dffdc }],
  // 평타: 내려긋는 첫 박(봉을 높이 들었다 내리친다)과 가로로 끊는 박(가슴께로 당겼다 앞으로 찔러 옆으로 흘린다). 몸은 세운 채 팔과 손목만 쓴다
  attacks: [
    { keys: [[0, 'chop', 0], [0.1, 'chop', 0.03], [0.24, 'chop', 0.2], [0.42, 'chop', 0.32], [0.8, 'spellIdle', 0.2]], hit: 0.24, trail: [[0.1, 0.34]], point: (t) => [1, 1.25 - 1.5 * ramp(0.1, 0.26, t) + 0.35 * ramp(0.3, 0.6, t), 0.25 - 0.25 * ramp(0.1, 0.26, t)], heat: (t) => 1 + 1.2 * ramp(0.12, 0.24, t) * ramp(0.6, 0.3, t), sway: (t) => ({ up: 0.05 * ramp(0, 0.12, t) * ramp(0.3, 0.18, t) - 0.025 * ramp(0.18, 0.28, t) * ramp(0.7, 0.36, t), pitch: -0.07 * ramp(0, 0.12, t) * ramp(0.26, 0.16, t) + 0.09 * ramp(0.16, 0.27, t) * ramp(0.75, 0.38, t), fwd: 0.07 * ramp(0.14, 0.27, t) * ramp(0.75, 0.4, t) }) },
    { keys: [[0, 'cross', 0.1], [0.1, 'cross', 0.14], [0.24, 'cross', 0.34], [0.42, 'cross', 0.5], [0.8, 'spellIdle', 0.2]], hit: 0.24, trail: [[0.1, 0.36]], point: (t) => [1, 0.75 - 0.7 * ramp(0.08, 0.24, t) + 0.3 * ramp(0.3, 0.6, t), 0.85 - 1.5 * ramp(0.1, 0.34, t)], heat: (t) => 1 + 1.2 * ramp(0.12, 0.24, t) * ramp(0.6, 0.3, t), sway: (t) => ({ up: 0.05 * ramp(0, 0.12, t) * ramp(0.3, 0.18, t) - 0.025 * ramp(0.18, 0.28, t) * ramp(0.7, 0.36, t), pitch: -0.07 * ramp(0, 0.12, t) * ramp(0.26, 0.16, t) + 0.09 * ramp(0.16, 0.27, t) * ramp(0.75, 0.38, t), fwd: 0.07 * ramp(0.14, 0.27, t) * ramp(0.75, 0.4, t) }) },
  ],
  casts: {
    tn_round: { keys: [[0, 'slashB', 0], [0.2, 'slashB', 0.3], [0.45, 'slashA', 0.2], [0.65, 'slashA', 0.4], [1.1, 'spellIdle', 0]], trail: [[0.05, 0.3], [0.42, 0.68]], heat: () => 2.4 },
    tn_crescendo: { keys: [[0, 'spellIn', 0], [0.3, 'scratch', 0.4], [0.8, 'scratch', 0.54], [1.2, 'spellIdle', 0]], point: (t) => [0.6, 0.2 + 1.6 * ramp(0.1, 0.6, t), 0.3], trail: [[0.15, 0.7]], heat: (t) => 1 + 2.5 * ramp(0, 0.6, t) * ramp(1.2, 0.8, t), sway: (t) => ({ up: 0.18 * ramp(0.1, 0.5, t) * ramp(1.2, 0.8, t), pitch: -0.14 * ramp(0.1, 0.5, t) * ramp(1.2, 0.8, t) }) },
    tn_rest: { keys: [[0, 'chop', 0], [0.16, 'throw', 0.5], [0.24, 'throw', 0.6], [0.8, 'throw', 0.62], [1.1, 'spellIdle', 0]], point: (t) => [1, t < 0.18 ? 1.1 : -0.1, 0], trail: [[0.06, 0.26]], heat: () => 2 },
    ult: { whole: true, keys: [[0, 'kneel', 0.2], [0.35, 'spellIdle', 0], [0.9, 'scratch', 0.45], [1.5, 'slashB', 0.3], [2.25, 'slashA', 0.36], [3, 'slashB', 0.34], [3.75, 'scratch', 0.5], [4.6, 'scratch', 0.56], [5.2, 'spellIdle', 0]], trail: [[0.6, 1], [1.25, 1.6], [2, 2.35], [2.75, 3.1], [3.5, 3.9]], heat: () => 3.4, sway: (t) => ({ up: 0.55 * ramp(0, 0.7, t) * ramp(5.1, 4.5, t), yaw: 0.35 * Math.sin(t * 4.19) * ramp(0.6, 1, t) * ramp(5, 4.5, t) }) },
  },
  clothLooks: [{ color: 0x22312c, kind: 'cloth', rough: 0.9, freq: 312, bump: 1.5, crack: { freq: 5, w: 0.02, color: 0x3fcfa8, glow: 1.1, spread: 0.3, dark: 0.3 } }],
  cloth: [-1, 1].map((s) => ({ bone: 'pelvis', look: 0, len: 0.86, rows: 9, flare: 1.35, stiff: 0.1, wind: 1, pleat: [2, 0.02] as [number, number], drop: [0.03 * s, -1, -0.12] as [number, number, number], hem: (u: number) => 0.62 + 0.38 * Math.abs(Math.sin(u * 8 + s * 0.7)), top: [[0.02 * s, 1.0, -0.15], [0.065 * s, 1.0, -0.14], [0.11 * s, 1.0, -0.115], [0.155 * s, 0.995, -0.07], [0.17 * s, 0.99, -0.01]].sort((p, q) => p[0] - q[0]) as Array<[number, number, number]> })),
};
