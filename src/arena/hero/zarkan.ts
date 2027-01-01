/** 자르칸: 검붉은 껍질을 두른 맨주먹 싸움꾼. 뿔 돋은 어깨와 바위 같은 두 주먹, 틈마다 끓는 피 */
import { ball, ring, soft, spike, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, move, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function zarkan(f: Forge, m: Mats): void {
  const blood = { freq: 9, w: 0.04, color: 0xff2414, glow: 3.4, spread: 0.4, dark: 0.3 };
  const shell = m({ color: 0x5a3d2e, kind: 'scale', rough: 0.34, metal: 0.15, freq: 24, bump: 1.5, coat: 0.7, crack: blood }), deep = m({ color: 0x211713, kind: 'hide', rough: 0.5, freq: 50, bump: 1.6, coat: 0.3 }), horn = m({ color: 0x9a8264, kind: 'stone', rough: 0.4, freq: 60, bump: 0.8, coat: 0.4 }), red = m({ color: 0xff3a20, kind: 'glow', glow: 3.8, pulse: 0.35 }), skin = m({ color: 0x8c5a48, kind: 'hide', rough: 0.55, freq: 80, bump: 0.7 });
  const T = { w: 0.009, h: 0.004, mat: horn }, P = { mat: shell, trim: T, cell: 0.022 }; f.suit(deep, deep, 0.003); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, th: 0.03, pec: 0.046, ridge: 0, grooves: [{ line: [[0, 0.57], [0, 0.21]], w: 0.006, d: 0.016, mat: red }, { line: [[0.03, 0.3], [0.1, 0.33], [0.18, 0.4]], w: 0.005, d: 0.012, mat: red, both: true }] }); K.lames(4, { ...P, trim: { ...T, w: 0.006 }, step: 0.044, h: 0.06, w: 0.21, th: 0.02 }); K.spine({ ...P, th: 0.028 });
  K.belt({ mat: deep, l: 0.03, h: 0.045 }); f.part(turn([[0, 0.03], [0.028, 0.024], [0.05, 0.004], [0.052, 0]], 6).rotateX(PI / 2), horn, 'pelvis', [0, g.at('pelvis').y + 0.035, 0.138]); f.part(ball(0.022, 0.022, 0.014, 12), red, 'pelvis', [0, g.at('pelvis').y + 0.035, 0.162]);
  // 등뼈를 따라 돋은 가시
  for (let i = 0; i < 6; i++) { const y = 1.12 + i * 0.07, L = 0.09 + 0.05 * Math.sin(i / 5 * PI); f.part(spike([[0, y, -0.15 - i * 0.006], [0, y + 0.03, -0.15 - L * 0.65], [0, y + 0.075, -0.15 - L]], 0.026, 0.6, 8), horn, 'spine_03'); }
  // 투구: 턱이 벌어진 껍질 머리와 앞으로 굽은 두 뿔
  const H = g.at('Head'), n = g.at('neck_01'); K.egg({ mat: shell, grow: 0.004, grooves: [{ line: [[0.014, 0.158], [0.05, 0.176], [0.088, 0.196]], w: 0.0075, d: 0.014, mat: red, both: true }, { line: [[0, 0.3], [0, 0.18], [0.03, 0.1], [0.05, 0.02]], w: 0.003, d: 0.009, both: true }, { line: [[0.04, 0.115], [0.1, 0.12], [0.18, 0.15]], w: 0.003, d: 0.008, both: true }], bulge: (s, l) => 0.016 * Math.exp(-(((l - 0.2) / 0.018) ** 2)) * ramp(0.12, 0.08, Math.abs(s)) }); for (let i = 0; i < 3; i++) f.part(ring(0.082 - i * 0.004, 0.017, 26, PI * 2, 8).rotateX(PI / 2), deep, 'neck_01', [0, n.y + 0.005 + i * 0.028, n.z + 0.006]);
  const k = f.mark(); f.part(spike([[0.075, H.y + 0.19, 0.01], [0.15, H.y + 0.25, -0.03], [0.175, H.y + 0.36, 0.03], [0.13, H.y + 0.43, 0.12]], 0.036, 0.85, 18), horn, 'Head'); f.part(spike([[0.09, H.y + 0.06, 0.05], [0.12, H.y + 0.01, 0.1], [0.085, H.y - 0.035, 0.155]], 0.02, 0.6, 8), horn, 'Head');
  // 어깨: 부푼 껍질과 앞뒤로 솟은 뿔
  K.shoulder(3, { ...P, size: 1.25, puff: 0.075, th: 0.024, step: 0.066 }); const a = g.at('upperarm_l');
  // 팔을 들어도 어깨 껍질 속이 비어 보이지 않게 살을 채운다
  f.part(ball(0.12, 0.088, 0.118, 16), deep, 'upperarm_l', [a.x + 0.06, a.y + 0.022, a.z]);
  for (const [dx, z, L, r] of [[0.03, 0.04, 0.3, 0.045], [0.09, -0.05, 0.22, 0.036], [0.15, 0.03, 0.13, 0.028]]) f.part(spike([[a.x + dx, a.y + 0.12 - dx * 0.2, a.z + z], [a.x + dx + 0.05, a.y + 0.12 + L * 0.45, a.z + z * 1.3], [a.x + dx + 0.02, a.y + 0.12 + L * 0.8, a.z + z * 1.4], [a.x + dx - 0.05, a.y + 0.12 + L, a.z + z * 1.2]], r, 0.85, 16), horn, 'upperarm_l'); K.upperArm({ ...P });
  // 거대한 주먹 싸개
  K.elbow({ mat: horn, r: 0.066 }); const e = g.at('lowerarm_l'), w = g.at('hand_l'); f.part(spike([[e.x + 0.01, e.y + 0.01, e.z - 0.05], [e.x - 0.03, e.y + 0.03, e.z - 0.13], [e.x - 0.09, e.y + 0.05, e.z - 0.19]], 0.036, 0.8, 10), horn, 'lowerarm_l');
  const u = -PI / 2 * K.fore.mean; f.plate({ on: K.fore, ...P, th: 0.034, gap: 0.02, bone: 'lowerarm_l', bulge: (_s, l) => 0.03 * ramp(0.08, 0.24, l), out: move([[-PI * K.fore.mean, 0.05], [PI * K.fore.mean, 0.05], [PI * K.fore.mean, K.fore.len - 0.01], [-PI * K.fore.mean, K.fore.len - 0.01]], u), grooves: [0, 1, 2].map((i) => ({ line: move([[-0.2, 0.09 + i * 0.06], [0, 0.11 + i * 0.06], [0.2, 0.09 + i * 0.06]], u), w: 0.0035, d: 0.012, mat: i === 1 ? red : undefined })) });
  f.part(soft(0.17, 0.12, 0.17, 0.045, 4), shell, 'hand_l', [w.x + 0.085, w.y + 0.004, w.z + 0.004]); for (let i = 0; i < 4; i++) f.part(spike([[w.x + 0.155, w.y + 0.03, w.z - 0.052 + i * 0.037], [w.x + 0.19, w.y + 0.04, w.z - 0.055 + i * 0.039], [w.x + 0.225, w.y + 0.034, w.z - 0.056 + i * 0.04]], 0.019, 1, 6), horn, 'hand_l'); f.part(soft(0.13, 0.006, 0.012, 0.002), red, 'hand_l', [w.x + 0.08, w.y + 0.065, w.z]);
  // 다리
  K.tasset({ ...P, at: [-0.01, -0.12], n: 2, len: 0.2, w: 0.066 }); K.cuisse({ ...P, th: 0.022, gap: 0.01 }); K.knee({ mat: horn, r: 0.064 }); const c = g.at('calf_l'); f.part(spike([[c.x, c.y + 0.01, 0.08], [c.x, c.y + 0.05, 0.135], [c.x, c.y + 0.12, 0.145]], 0.034, 0.7, 10), horn, 'calf_l'); K.greave({ ...P, th: 0.024, flare: 0.03, grooves: [{ line: [[0, 0.09], [0, 0.34]], w: 0.005, d: 0.01, mat: red }] }); K.boot({ mat: shell, second: horn, sole: deep, k: 1.2 }); for (let i = -1; i <= 1; i++) f.part(spike([[c.x + i * 0.034, 0.035, 0.16], [c.x + i * 0.04, 0.042, 0.215], [c.x + i * 0.042, 0.014, 0.255]], 0.02, 0.9, 6), horn, 'ball_l'); f.mirror(k); void skin;
}
/** 치지 않는 팔의 막는 주먹을 턱 아래로 내리고, 뻗는 팔도 가슴 높이로 조금 낮춘다. 친 주먹도 거두면서(back 초부터) 턱 아래로 돌아온다.
 *  동작 자료 그대로면 큰 팔뚝이 얼굴을 다 가린다 (end 초에 끝나는 동작. 끝에서는 싸움 자세의 두 팔 높이로 이어진다) */
export const ZRK_READY: Record<string, P3> = { upperarm_l: [0.36, 0, 0], lowerarm_l: [0.8, 0, 0], upperarm_r: [0.3, 0, 0], lowerarm_r: [0.65, 0, 0] };
const guard = (side: 'l' | 'r', end: number, back: number) => (t: number): Record<string, P3> => { const g = ramp(0, 0.06, t) * ramp(end, end - 0.16, t), h = ramp(back, back + 0.14, t) * ramp(end, end - 0.16, t), o = side === 'l' ? 'r' : 'l';
  return { [`upperarm_${side}`]: [0.32 * g, 0, 0], [`lowerarm_${side}`]: [0.72 * g, 0, 0], [`upperarm_${o}`]: [0.42 * g, 0, 0], [`lowerarm_${o}`]: [0.8 * h, 0, 0] }; };
export const zarkanMoves: Moves = {
  idle: 'jab', calm: 'idle', run: 'walk', stride: 2.3, heft: 1, lean: 0.03,
  blade: [{ bone: 'hand_r', a: [-0.84, 1.36, 0], b: [-0.93, 1.52, 0], color: 0xff3a24 }, { bone: 'hand_l', a: [0.84, 1.36, 0], b: [0.93, 1.52, 0], color: 0xff3a24 }],
  attacks: [
    { keys: [[0, 'jab', 0.02], [0.1, 'jab', 0.16], [0.2, 'jab', 0.3], [0.5, 'jab', 0.8], [0.9, 'jab', 0.86]], hit: 0.11, trail: [[0.03, 0.22]], bend: guard('r', 0.9, 0.24) },
    { keys: [[0, 'cross', 0.02], [0.12, 'cross', 0.2], [0.24, 'cross', 0.4], [0.6, 'cross', 0.95], [0.95, 'jab', 0]], hit: 0.13, trail: [[0.04, 0.26]], bend: guard('l', 0.95, 0.28) },
    { keys: [[0, 'jab', 0.02], [0.1, 'jab', 0.16], [0.2, 'jab', 0.3], [0.5, 'jab', 0.8], [0.9, 'jab', 0.86]], hit: 0.11, trail: [[0.03, 0.22]], bend: guard('r', 0.9, 0.24) },
    { keys: [[0, 'hook', 0.04], [0.14, 'hook', 0.18], [0.28, 'hook', 0.36], [0.7, 'hookr', 0.55], [1.05, 'jab', 0]], hit: 0.195, trail: [[0.04, 0.32]], sway: (t) => ({ up: 0.18 * Math.sin(PI * Math.min(1, Math.max(0, t - 0.08) / 0.4)) }), heat: () => 1.8, bend: (t) => { const g = ramp(0.26, 0.42, t) * ramp(1.05, 0.88, t); return Object.fromEntries(Object.entries(ZRK_READY).map(([k, v]) => [k, [v[0] * g, 0, 0]])); } },
  ],
  // 쓰러짐: 울부짖다 무릎이 꺾이고, 버티던 큰 몸이 앞으로 엎어진다
  death: { keys: [[0, 'roar', 0.15], [0.35, 'kneel', 0.5], [0.85, 'kneel', 1], [1.4, 'swim', 0.3], [2.1, 'swim', 0.3]], sway: (t) => ({ up: -0.7 * ramp(0.9, 1.4, t), fwd: 0.3 * ramp(0.9, 1.4, t) }) },
  casts: {
    // 장풍: 허리를 틀어 두 손을 옆구리에 모았다가 온몸을 풀며 두 손바닥을 앞으로 내지른다
    zrk_palm: { keys: [[0, 'hook', 0.02], [0.14, 'hook', 0.12], [0.22, 'cross', 0.36], [0.5, 'cross', 0.44], [0.9, 'cross', 1]], trail: [[0.12, 0.3]], sway: (t) => ({ fwd: 0.4 * Math.sin(PI * Math.min(1, t / 0.85)) }), heat: () => 2 ,
      bend: (t) => { const w = ramp(0, 0.12, t) * ramp(0.24, 0.15, t), h = ramp(0.15, 0.24, t) * ramp(0.85, 0.5, t); return { spine_01: [0.12 * w + 0.1 * h, 0.4 * w - 0.2 * h, 0], upperarm_l: [-1.05 * h, 0, -0.25 * h], lowerarm_l: [-0.5 * h, 0, 0] }; } },
    zrk_stomp: { whole: true, keys: [[0, 'jumpUp', 0.55], [0.3, 'hook', 0.3], [0.44, 'throw', 0.35], [0.6, 'throw', 0.62], [0.8, 'throw', 0.75], [1.2, 'throw', 1.3]], sway: (t) => ({ yaw: PI * 2 * ramp(0.3, 0.56, t) }), heat: () => 1.7 },
    zrk_boil: { whole: true, keys: [[0, 'roar', 0], [0.24, 'roar', 0.5], [0.42, 'scratch', 0.44], [0.85, 'scratch', 0.5], [1.2, 'jab', 0]], sway: (t) => ({ pitch: -0.3 * ramp(0.28, 0.42, t) * ramp(1.15, 0.85, t), up: t > 0.3 && t < 0.9 ? Math.sin(t * 50) * 0.012 : 0 }), heat: (t) => 1 + 4 * ramp(0.2, 0.45, t) * ramp(1.3, 0.9, t) },
    // 대맥동: 낮게 웅크려 주먹을 허리 뒤로 끝까지 당기고 떨다가, 허리를 풀며 온몸을 실어 꽂는다
    ult: { whole: true, keys: [[0, 'hook', 0], [0.3, 'hook', 0.09], [0.84, 'hook', 0.11], [0.94, 'cross', 0.38], [1.35, 'cross', 0.44], [1.8, 'cross', 1]], trail: [[0.84, 1.1]], sway: (t) => ({ up: t < 0.9 ? Math.sin(t * 46) * 0.012 * t : 0, fwd: t > 0.86 ? 0.7 * Math.sin(PI * Math.min(1, (t - 0.86) / 0.9)) : -0.2 * ramp(0, 0.3, t), pitch: 0.12 * ramp(0.86, 0.95, t) * ramp(1.8, 1.4, t) }), heat: (t) => 1 + 5 * ramp(0, 0.9, t) * ramp(1.8, 1.2, t) ,
      bend: (t) => { const c = ramp(0.05, 0.4, t) * ramp(0.95, 0.86, t), h = ramp(0.86, 0.96, t) * ramp(1.7, 1.3, t); return { spine_01: [0.2 * c + 0.16 * h, 0.45 * c - 0.38 * h, 0], Head: [-0.12 * c, -0.3 * c + 0.2 * h, 0] }; } },
  },
  clothLooks: [{ color: 0x2a0d10, kind: 'hide', rough: 0.8, freq: 50, bump: 1.6, crack: { freq: 6, w: 0.03, color: 0xff2414, glow: 1.6, spread: 0.3, dark: 0.4 } }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.62, rows: 7, flare: 1.4, stiff: 0.14, wind: 0.7, drop: [0, -1, -0.06], hem: (u) => 0.7 + 0.3 * Math.abs(Math.sin(u * 9.4)), top: [[-0.14, 0.95, -0.1], [-0.084, 0.955, -0.145], [-0.028, 0.955, -0.16], [0.028, 0.955, -0.16], [0.084, 0.955, -0.145], [0.14, 0.95, -0.1]] }, { bone: 'pelvis', look: 0, len: 0.46, rows: 5, flare: 1.1, stiff: 0.25, wind: 0.5, drop: [0, -1, 0.05], hem: (u) => 1 - 0.35 * Math.abs(u - 0.5) * 2, top: [[-0.07, 0.93, 0.13], [-0.023, 0.925, 0.145], [0.023, 0.925, 0.145], [0.07, 0.93, 0.13]] }],
};
