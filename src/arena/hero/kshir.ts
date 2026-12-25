/** 크쉬르: 겹턱의 사냥꾼. 초상처럼 검붉게 번들거리는 껍질 (용암 금이 가고 뿔 달린 자르칸과는 어두운 색과 볏 머리로 갈린다), 뒤로 길게 뻗은 볏 머리, 접힌 창백한 겹턱, 굽은 등과 땅에 닿을 듯한 긴 발톱 */
import { ball, M, soft, spike, sweep } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function kshir(f: Forge, m: Mats): void {
  const shell = m({ color: 0x650b10, kind: 'steel', metal: 0.35, rough: 0.2, freq: 14, bump: 0.9, coat: 1 }), black = m({ color: 0x190a0b, kind: 'steel', metal: 0.4, rough: 0.28, freq: 22, bump: 1, coat: 0.9 }), sinew = m({ color: 0x3c120f, kind: 'hide', rough: 0.34, freq: 70, bump: 1.6, coat: 0.5 }), bone = m({ color: 0xc9b29c, kind: 'stone', rough: 0.42, freq: 90, bump: 1.1, coat: 0.3 }), claw = m({ color: 0x1e0e0c, kind: 'steel', metal: 0.5, rough: 0.16, freq: 30, bump: 0.6, coat: 1 });
  const eye = m({ color: 0xff5a1e, kind: 'glow', glow: 4.5, pulse: 0.25 }), vein = m({ color: 0xff4a24, kind: 'glow', glow: 2.4, pulse: 0.4 });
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
/** 종 모양 봉우리 (가운데 c · 너비 w) */
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
export const kshirMoves: Moves = {
  idle: 'zombieIdle', calm: 'zombieIdle', run: 'jog', stride: 2.9, lean: 0.24,
  attacks: [
    // 덮치기: 땅에 붙듯 웅크렸다가 튀어 올라 두 발톱을 위에서 아래로 긁어내리고, 낮게 내려앉는다
    { keys: [[0, 'crouchWalk', 0.25], [0.1, 'scratch', 0.44], [0.19, 'scratch', 0.58], [0.3, 'scratch', 0.84], [0.48, 'scratch', 0.95], [0.74, 'zombieIdle', 0]], hit: 0.22,
      sway: (t) => ({ fwd: -0.07 * hump(0.04, 0.07, t) + 0.3 * ramp(0.08, 0.24, t) * ramp(0.72, 0.4, t), up: 0.1 * hump(0.16, 0.07, t), pitch: 0.2 * ramp(0.12, 0.26, t) * ramp(0.7, 0.42, t) }),
      bend: (t) => { const low = ramp(0, 0.08, t) * ramp(0.2, 0.1, t), rake = ramp(0.14, 0.27, t) * ramp(0.7, 0.4, t); return { spine_01: [0.3 * low + 0.16 * rake, 0, 0], spine_03: [0.2 * low + 0.22 * rake, 0, 0], Head: [-0.45 * low - 0.4 * rake, 0, 0], upperarm_l: [-0.9 * hump(0.16, 0.07, t) + 0.3 * rake, 0, 0] }; } },
    // 옆 할퀴기: 어깨를 뒤로 감았다가 허리를 틀어 낮게 가로로 긁는다
    { keys: [[0, 'hook', 0.02], [0.13, 'hook', 0.18], [0.27, 'hook', 0.38], [0.65, 'zombieIdle', 0]], hit: 0.2,
      sway: (t) => ({ fwd: 0.2 * ramp(0.08, 0.22, t) * ramp(0.62, 0.36, t), pitch: 0.14 * ramp(0.02, 0.2, t) * ramp(0.62, 0.36, t) }),
      bend: (t) => { const wind = hump(0.07, 0.07, t), cut = ramp(0.14, 0.24, t) * ramp(0.62, 0.36, t); return { spine_01: [0.2 * (wind + cut), 0, 0], spine_03: [0.12 * cut, -0.4 * wind + 0.45 * cut, 0], Head: [-0.3 * (wind + cut), 0.3 * wind - 0.3 * cut, 0] }; } },
  ],
  casts: {
    // 땅 가르기: 엎드리듯 두 발톱을 땅에 박고 버티다, 등을 펴며 한 팔을 하늘로 뜯어 올려 땅을 가른다
    ksh_rend: { whole: true, keys: [[0, 'kneel', 0.12], [0.2, 'kneel', 0.5], [0.3, 'kneel', 0.56], [0.44, 'scratch', 0.5], [0.62, 'scratch', 0.56], [1.05, 'zombieIdle', 0]], heat: (t) => 1 + 1.4 * ramp(0.2, 0.44, t) * ramp(1, 0.6, t),
      sway: (t) => ({ pitch: 0.2 * ramp(0, 0.2, t) * ramp(0.42, 0.3, t) - 0.12 * ramp(0.32, 0.46, t) * ramp(1, 0.62, t), fwd: 0.16 * ramp(0.3, 0.46, t) * ramp(1, 0.6, t) }),
      bend: (t) => { const dig = ramp(0, 0.2, t) * ramp(0.42, 0.3, t), rip = ramp(0.3, 0.46, t) * ramp(1, 0.6, t); return { spine_03: [0.14 * dig - 0.22 * rip, 0.3 * rip, 0], Head: [-0.3 * dig - 0.2 * rip, 0, 0], upperarm_l: [0.4 * rip, 0, 0.5 * rip] }; } },
    // 매복: 낮게 웅크렸다가 머리부터 땅으로 뛰어들어 파고든다
    mech_kshir: { whole: true, keys: [[0, 'crouchWalk', 0.3], [0.16, 'crouchWalk', 0.42], [0.3, 'roll', 0.2], [0.5, 'roll', 0.42], [0.62, 'kneel', 0.7], [0.85, 'zombieIdle', 0]], heat: () => 1.6,
      sway: (t) => ({ up: 0.16 * hump(0.27, 0.09, t), fwd: 0.2 * ramp(0.16, 0.4, t) * ramp(0.85, 0.6, t), pitch: 0.3 * ramp(0.24, 0.42, t) * ramp(0.82, 0.6, t) }),
      bend: (t) => { const low = ramp(0, 0.14, t) * ramp(0.3, 0.18, t); return { spine_01: [0.3 * low, 0, 0], Head: [-0.4 * low, 0, 0] }; } },
    // 미끼 울음: 숨을 들이켜며 움츠렸다가, 두 팔을 벌리고 목을 젖혀 온몸을 떨며 운다
    ksh_lure: { keys: [[0, 'zombieIdle', 0], [0.22, 'crouchWalk', 0.3], [0.42, 'roar', 0.35], [0.95, 'roar', 0.8], [1.3, 'zombieIdle', 0]], heat: (t) => 1 + 1.6 * ramp(0.3, 0.45, t),
      sway: (t) => ({ pitch: 0.16 * hump(0.2, 0.11, t) - 0.22 * ramp(0.3, 0.46, t) * ramp(1.25, 0.95, t), up: 0.012 * Math.sin(t * 60) * ramp(0.42, 0.5, t) * ramp(1, 0.9, t) }),
      bend: (t) => { const in_ = hump(0.2, 0.11, t), cry = ramp(0.3, 0.46, t) * ramp(1.25, 0.95, t), q = Math.sin(t * 46) * 0.03 * cry; return { spine_01: [0.2 * in_ - 0.1 * cry, 0, 0], spine_03: [0.24 * in_ - 0.26 * cry + q, 0, 0], neck_01: [-0.3 * cry, 0, 0], Head: [0.2 * in_ - 0.45 * cry + q, 0, 0], upperarm_r: [0.25 * cry, 0, -0.7 * cry], upperarm_l: [0.25 * cry, 0, 0.7 * cry], lowerarm_r: [-0.5 * cry, 0, -0.2 * cry], lowerarm_l: [-0.5 * cry, 0, 0.2 * cry] }; } },
    // 혈흔 추적: 땅에 코를 대듯 엎드려 좌우로 냄새를 훑다가, 몸을 세우며 한 발톱을 치켜들어 먹잇감 쪽으로 내리긋는다
    ult: { whole: true, keys: [[0, 'crouchWalk', 0.3], [0.3, 'crouchWalk', 0.6], [0.7, 'crouchWalk', 1], [0.92, 'scratch', 0.5], [1.06, 'scratch', 0.54], [1.24, 'scratch', 0.84], [1.42, 'scratch', 0.95], [1.8, 'zombieIdle', 0]], heat: (t) => 1.4 + 1.8 * ramp(0.7, 1, t),
      sway: (t) => ({ pitch: 0.24 * ramp(0, 0.25, t) * ramp(0.9, 0.7, t) - 0.14 * hump(0.98, 0.1, t) + 0.16 * ramp(1.08, 1.24, t) * ramp(1.75, 1.4, t), fwd: 0.14 * ramp(1.06, 1.24, t) * ramp(1.75, 1.4, t) }),
      bend: (t) => { const sniff = ramp(0, 0.25, t) * ramp(0.9, 0.7, t), up = hump(0.98, 0.11, t), cut = ramp(1.08, 1.24, t) * ramp(1.75, 1.4, t); return { spine_01: [0.24 * sniff, 0, 0], spine_03: [0.2 * sniff - 0.2 * up + 0.2 * cut, 0.18 * sniff * Math.sin(t * 9), 0], neck_01: [0.1 * sniff, 0.3 * sniff * Math.sin(t * 9 + 0.5), 0], Head: [-0.3 * sniff - 0.3 * up - 0.3 * cut, 0.3 * sniff * Math.sin(t * 9 + 0.9), 0.1 * sniff * Math.sin(t * 18)] }; } },
  },
  // 쓰러짐: 맞은 쪽으로 몸이 접히며 뒤로 튕겨 나가 등으로 떨어지고, 팔다리가 한두 번 움찔하다 늘어진다
  death: { keys: [[0, 'hit', 0.08], [0.12, 'knock', 0.06], [0.9, 'knock', 0.83], [2.1, 'knock', 0.83]],
    bend: (t) => { const a = hump(1.18, 0.07, t), b = hump(1.46, 0.08, t); return { calf_l: [0.35 * a, 0, 0], lowerarm_r: [-0.4 * a - 0.2 * b, 0, 0], calf_r: [0.25 * b, 0, 0], Head: [-0.2 * a, 0, 0.15 * b] }; } },
  clothLooks: [{ color: 0x3f0d0b, kind: 'hide', rough: 0.4, freq: 60, bump: 1.6, coat: 0.5, crack: { freq: 7, w: 0.025, color: 0xd8331a, glow: 0.9, spread: 0.3, dark: 0.4 } }],

  cloth: [{ bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.35, stiff: 0.2, wind: 0.5, drop: [0, -1, -0.14], hem: (u) => 0.55 + 0.45 * Math.abs(Math.sin(u * 7.8)), top: [[-0.14, 0.98, -0.06], [-0.085, 0.985, -0.115], [-0.028, 0.985, -0.135], [0.028, 0.985, -0.135], [0.085, 0.985, -0.115], [0.14, 0.98, -0.06]] }],
};
