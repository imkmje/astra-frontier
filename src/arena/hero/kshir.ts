/** 크쉬르: 겹턱의 사냥꾼. 검자줏빛으로 번들거리는 껍질 (자르칸의 붉은색과 갈리게), 뒤로 길게 뻗은 볏 머리, 접힌 창백한 겹턱, 굽은 등과 땅에 닿을 듯한 긴 발톱 */
import { ball, M, soft, spike, sweep } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function kshir(f: Forge, m: Mats): void {
  const shell = m({ color: 0x5a0f3a, kind: 'steel', metal: 0.35, rough: 0.2, freq: 14, bump: 0.9, coat: 1 }), black = m({ color: 0x180a16, kind: 'steel', metal: 0.4, rough: 0.28, freq: 22, bump: 1, coat: 0.9 }), sinew = m({ color: 0x321028, kind: 'hide', rough: 0.34, freq: 70, bump: 1.6, coat: 0.5 }), bone = m({ color: 0xc9b29c, kind: 'stone', rough: 0.42, freq: 90, bump: 1.1, coat: 0.3 }), claw = m({ color: 0x1c0d18, kind: 'steel', metal: 0.5, rough: 0.16, freq: 30, bump: 0.6, coat: 1 });
  const eye = m({ color: 0xff5a1e, kind: 'glow', glow: 4.5, pulse: 0.25 }), vein = m({ color: 0xf03c9a, kind: 'glow', glow: 2.4, pulse: 0.4 });
  const T = { w: 0.007, h: 0.004, mat: black }, P = { mat: shell, trim: T }; f.suit(sinew, sinew); const K = new Kit(f), g = f.fig;
  const cord = (path: P3[], r: number, b: string, mat = sinew) => f.part(sweep(path, [[r, r * 0.8], [r * 1.15, r * 0.95], [r * 0.7, r * 0.6]], { seg: 14 }), mat, b);
  // 가슴: 갈비처럼 겹친 껍질과 힘줄
  K.chest({ ...P, pec: 0.036, ridge: 0.03, th: 0.022, grooves: [{ line: [[0.02, 0.55], [0.045, 0.42], [0.02, 0.27]], w: 0.003, d: 0.012, mat: vein, both: true }, { line: [[0.07, 0.54], [0.13, 0.46], [0.19, 0.4]], w: 0.003, d: 0.012, both: true }, { line: [[0.05, 0.4], [0.11, 0.35], [0.19, 0.34]], w: 0.003, d: 0.012, both: true }] }); K.lames(5, { ...P, mat: black, trim: { ...T, w: 0.005, mat: shell }, step: 0.04, h: 0.054, w: 0.13 }); K.spine({ ...P }); K.belt({ mat: black, l: 0.025, h: 0.035 });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const y = 1.29 - i * 0.05; cord([[s * 0.155, y, 0.0], [s * 0.135, y - 0.02, 0.09], [s * 0.06, y - 0.035, 0.145]], 0.011, i < 2 ? 'spine_03' : 'spine_02', i % 2 ? shell : black); }
  // 등줄기: 뒤로 누운 가시
  for (let i = 0; i < 8; i++) { const y = 1.03 + i * 0.062, z = -0.12 - 0.045 * Math.sin(i / 7 * PI), L = 0.09 + 0.06 * Math.sin(i / 7 * PI); f.part(spike([[0, y, z], [0, y + 0.02, z - L * 0.55], [0, y - 0.015, z - L]], 0.03, 0.4, 8), i % 2 ? black : shell, i > 5 ? 'spine_03' : i > 2 ? 'spine_02' : 'spine_01'); if (i > 3) for (const s of [1, -1]) f.part(spike([[s * 0.07, y, z + 0.015], [s * 0.1, y + 0.03, z - L * 0.3], [s * 0.125, y + 0.02, z - L * 0.7]], 0.017, 0.5, 7), black, 'spine_03'); }
  // 목: 이마디 힘줄
  const n = g.at('neck_01'), H = g.at('Head'); for (let i = 0; i < 11; i++) { const a = -2.4 + i * 0.48, c = Math.cos(a), s = Math.sin(a); cord([[s * 0.13, n.y - 0.055, n.z + c * 0.1], [s * 0.066, n.y + 0.03, n.z + c * 0.07], [s * 0.058, H.y + 0.03, H.z + c * 0.06]], 0.0165, 'neck_01', i % 3 ? sinew : black); } for (let i = 0; i < 4; i++) f.part(ball(0.068 - i * 0.003, 0.014, 0.07 - i * 0.003, 16), black, 'neck_01', [0, n.y + 0.0 + i * 0.024, n.z - 0.006]);
  // 머리: 앞이 둥글고 뒤로 길게 뻗는 볏. 검은 골이 결을 따라 흐른다
  const hy = H.y + 0.125, dome: P3[] = [[0, hy - 0.035, H.z + 0.15], [0, hy + 0.035, H.z + 0.1], [0, hy + 0.075, H.z - 0.01], [0, hy + 0.11, H.z - 0.15], [0, hy + 0.17, H.z - 0.28], [0, hy + 0.25, H.z - 0.38]];
  f.part(sweep(dome, [[0.045, 0.05], [0.092, 0.098], [0.108, 0.108], [0.085, 0.082], [0.045, 0.042], [0.004, 0.004]], { seg: 40, crease: 1.2, sec: Array.from({ length: 28 }, (_, i): [number, number] => { const a = i / 28 * PI * 2, q = 1 - 0.045 * Math.pow(Math.abs(Math.cos(a * 3)), 14); return [Math.cos(a) * q, Math.sin(a) * q]; }) }), shell, 'Head');
  f.part(ball(0.05, 0.055, 0.032, 20), shell, 'Head', [0, hy - 0.03, H.z + 0.142]); for (const s of [1, -1]) {
    f.part(sweep([[s * 0.05, hy + 0.0, H.z + 0.152], [s * 0.088, hy + 0.07, H.z + 0.07], [s * 0.078, hy + 0.14, H.z - 0.06], [s * 0.05, hy + 0.18, H.z - 0.2], [s * 0.014, hy + 0.24, H.z - 0.35]], [[0.01, 0.006], [0.015, 0.009], [0.013, 0.008], [0.004, 0.003]], { seg: 24 }), black, 'Head');
    f.part(spike([[s * 0.09, hy + 0.045, H.z - 0.06], [s * 0.125, hy + 0.09, H.z - 0.18], [s * 0.115, hy + 0.12, H.z - 0.3]], 0.034, 0.5, 14), black, 'Head'); f.part(spike([[s * 0.095, hy - 0.02, H.z - 0.03], [s * 0.135, hy + 0.0, H.z - 0.13], [s * 0.14, hy + 0.01, H.z - 0.23]], 0.026, 0.5, 12), shell, 'Head');
    // 눈두덩 밑의 작은 주황 눈
    f.part(sweep([[s * 0.03, hy - 0.028, H.z + 0.168], [s * 0.068, hy - 0.002, H.z + 0.146], [s * 0.1, hy + 0.004, H.z + 0.08]], [[0.007, 0.008], [0.012, 0.011], [0.004, 0.005]], { seg: 12 }), black, 'Head'); f.part(ball(0.0165, 0.0095, 0.009, 14), eye, 'Head', M([s * 0.068, hy - 0.022, H.z + 0.143], [0, s * 0.55, s * 0.38]));
    // 겹턱: 볼에서 턱 끝으로 모이는 창백한 뼈가닥 다섯
    for (let i = 0; i < 5; i++) { const q = i / 4, x = 0.022 + q * 0.062, z = 0.162 - q * 0.075; f.part(sweep([[s * x, hy - 0.045 - q * 0.004, H.z + z], [s * (x * 1.08 + 0.004), hy - 0.115, H.z + z + 0.012 - q * 0.004], [s * (0.012 + q * 0.03), hy - 0.215 + q * 0.03, H.z + 0.137 - q * 0.02], [s * (0.006 + q * 0.012), hy - 0.262 + q * 0.05, H.z + 0.115]], [[0.011, 0.005], [0.0095, 0.006], [0.006, 0.005], [0.001, 0.001]], { seg: 18 }), i % 2 ? sinew : bone, 'Head'); }
    f.part(sweep([[s * 0.09, hy - 0.03, H.z + 0.06], [s * 0.085, hy - 0.12, H.z + 0.08], [s * 0.04, hy - 0.2, H.z + 0.1], [s * 0.01, hy - 0.245, H.z + 0.11]], [[0.014, 0.022], [0.012, 0.018], [0.008, 0.012], [0.002, 0.003]], { seg: 18 }), shell, 'Head');
  } f.part(ball(0.06, 0.085, 0.06, 18), black, 'Head', [0, hy - 0.1, H.z + 0.07]);
  const k = f.mark(), a = g.at('upperarm_l'), w = g.at('hand_l'), e = g.at('lowerarm_l');
  // 어깨: 둥근 껍질과 뒤로 뻗은 가시
  K.shoulder(3, { ...P, size: 1.08, puff: 0.056, step: 0.056, th: 0.02 }); for (let i = 0; i < 3; i++) f.part(spike([[a.x + 0.0 + i * 0.05, a.y + 0.09 - i * 0.01, a.z - 0.035], [a.x + 0.03 + i * 0.055, a.y + 0.155 - i * 0.02, a.z - 0.1], [a.x + 0.07 + i * 0.055, a.y + 0.175 - i * 0.03, a.z - 0.19]], 0.024 - i * 0.003, 0.55, 9), black, 'upperarm_l');
  for (let i = 0; i < 4; i++) { const q = i * PI / 2 + 0.4; cord([[a.x + 0.1, a.y + Math.cos(q) * 0.04, a.z + Math.sin(q) * 0.045], [a.x + 0.19, a.y + Math.cos(q) * 0.052, a.z + Math.sin(q) * 0.055], [e.x, e.y + Math.cos(q) * 0.034, e.z + Math.sin(q) * 0.034]], 0.017, 'upperarm_l'); }
  K.elbow({ mat: black, r: 0.048 }); f.part(spike([[e.x, e.y, e.z - 0.03], [e.x - 0.03, e.y + 0.005, e.z - 0.09], [e.x - 0.08, e.y + 0.01, e.z - 0.15]], 0.028, 0.6, 9), shell, 'lowerarm_l'); K.forearm({ ...P, flare: 0.03, th: 0.02, grooves: [{ line: [[0.02, 0.06], [0.012, 0.2]], w: 0.003, d: 0.01, mat: vein, both: true }] }); for (let i = 0; i < 3; i++) f.part(spike([[e.x + 0.07 + i * 0.05, e.y, e.z - 0.045], [e.x + 0.05 + i * 0.05, e.y, e.z - 0.09], [e.x + 0.02 + i * 0.05, e.y, e.z - 0.13]], 0.014, 0.6, 7), black, 'lowerarm_l');
  // 손: 긴 낫 발톱 넷
  K.hand({ mat: black, k: 1.05 }); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.031, L = 0.27 - Math.abs(i - 1.3) * 0.03; f.part(ball(0.017, 0.015, 0.015, 10), shell, 'hand_l', [w.x + 0.115, w.y + 0.012, w.z + z]); f.part(spike([[w.x + 0.11, w.y + 0.012, w.z + z], [w.x + 0.11 + L * 0.5, w.y + 0.03, w.z + z * 1.5], [w.x + 0.1 + L, w.y - 0.05, w.z + z * 1.7]], 0.016, 0.7, 14), claw, 'hand_l'); } f.part(spike([[w.x + 0.03, w.y, w.z + 0.045], [w.x + 0.09, w.y - 0.01, w.z + 0.1], [w.x + 0.17, w.y - 0.05, w.z + 0.1]], 0.015, 0.8, 9), claw, 'hand_l');
  // 다리: 마른 허벅지, 발톱 달린 발
  K.tasset({ ...P, at: [0.0, -0.1], n: 2, len: 0.2, w: 0.055 }); K.cuisse({ ...P, th: 0.018 }); K.knee({ ...P, mat: black, r: 0.05 }); const c = g.at('calf_l'), t = g.at('foot_l'); f.part(spike([[c.x, c.y + 0.01, 0.06], [c.x, c.y + 0.07, 0.1], [c.x, c.y + 0.14, 0.09]], 0.026, 0.6, 8), shell, 'calf_l'); K.greave({ ...P, flare: 0.012 }); f.part(spike([[t.x, 0.14, -0.05], [t.x, 0.15, -0.1], [t.x, 0.2, -0.15]], 0.022, 0.6, 8), black, 'calf_l'); K.boot({ mat: sinew, second: black, sole: black, k: 0.98 }); for (let i = -1; i <= 1; i++) f.part(spike([[t.x + i * 0.032, 0.035, 0.16], [t.x + i * 0.044, 0.045, 0.215], [t.x + i * 0.052, 0.008, 0.28]], 0.0185, 0.8, 9), claw, 'ball_l'); f.mirror(k); void soft; void ramp;
}
export const kshirMoves: Moves = {
  idle: 'zombieIdle', calm: 'zombieIdle', run: 'jog', stride: 2.9, lean: 0.24,
  attacks: [
    { keys: [[0, 'scratch', 0.3], [0.13, 'scratch', 0.5], [0.28, 'scratch', 0.86], [0.7, 'scratch', 1.4]], hit: 0.22, sway: (t) => ({ fwd: 0.22 * Math.sin(PI * Math.min(1, t / 0.6)) }) },
    { keys: [[0, 'hook', 0.02], [0.13, 'hook', 0.18], [0.27, 'hook', 0.38], [0.65, 'zombieIdle', 0]], hit: 0.2, sway: (t) => ({ fwd: 0.18 * Math.sin(PI * Math.min(1, t / 0.6)) }) },
  ],
  casts: {
    ksh_rend: { keys: [[0, 'chop', 0.05], [0.2, 'throw', 0.36], [0.38, 'throw', 0.64], [0.6, 'throw', 0.78], [1, 'zombieIdle', 0]], heat: () => 2, sway: (t) => ({ pitch: 0.24 * ramp(0.2, 0.36, t) * ramp(1, 0.65, t) }) },
    mech_kshir: { whole: true, keys: [[0, 'kneel', 0.1], [0.22, 'kneel', 0.6], [0.5, 'kneel', 0.8], [0.8, 'zombieIdle', 0]], sway: (t) => ({ pitch: 0.34 * ramp(0, 0.2, t) * ramp(0.8, 0.55, t) }), heat: () => 1.6 },
    ksh_lure: { keys: [[0, 'roar', 0], [0.26, 'roar', 0.3], [0.8, 'roar', 0.55], [1.2, 'zombieIdle', 0]], heat: () => 2.4, sway: (t) => ({ pitch: -0.24 * ramp(0.1, 0.3, t) * ramp(1.1, 0.75, t) }) },
    ult: { whole: true, keys: [[0, 'kneel', 0.2], [0.28, 'kneel', 0.6], [0.5, 'roar', 0.3], [1.15, 'roar', 0.55], [1.7, 'zombieIdle', 0]], heat: () => 3, sway: (t) => ({ pitch: -0.26 * ramp(0.4, 0.6, t) * ramp(1.6, 1.15, t), up: 0.05 * Math.sin(t * 40) * ramp(0.5, 0.6, t) * ramp(1.2, 1, t) }) },
  },
  clothLooks: [{ color: 0x3a0c28, kind: 'hide', rough: 0.4, freq: 60, bump: 1.6, coat: 0.5, crack: { freq: 7, w: 0.025, color: 0xd02a80, glow: 0.9, spread: 0.3, dark: 0.4 } }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.35, stiff: 0.2, wind: 0.5, drop: [0, -1, -0.14], hem: (u) => 0.55 + 0.45 * Math.abs(Math.sin(u * 7.8)), top: [[-0.14, 0.98, -0.06], [-0.085, 0.985, -0.115], [-0.028, 0.985, -0.135], [0.028, 0.985, -0.135], [0.085, 0.985, -0.115], [0.14, 0.98, -0.06]] }],
};
