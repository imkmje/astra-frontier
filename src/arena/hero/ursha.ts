/** 우르샤: 심연의 손. 뒤로 길게 부푼 잿빛 머리에서 흘러내린 빛나는 촉수들, 젖은 검은 껍질 옷, 두 손의 갈고리 촉수 */
import { ball, M, soft, spike, sweep } from './bits';
import { curve, ramp, type Forge } from './forge';
import { Kit, move, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function ursha(f: Forge, m: Mats): void {
  const skin = m({ color: 0x858d98, kind: 'stone', rough: 0.4, freq: 90, bump: 0.8 }), shell = m({ color: 0x25394c, kind: 'stone', metal: 0.35, rough: 0.34, freq: 34, bump: 1.3, coat: 0.6, crack: { freq: 7, w: 0.024, color: 0x35b4ff, glow: 1.7, spread: 0.42, dark: 0.6 } }), edge = m({ color: 0x6a8ea6, kind: 'stone', metal: 0.3, rough: 0.4, freq: 50, bump: 1.2 }), hide = m({ color: 0x1b2937, kind: 'stone', rough: 0.5, freq: 80, bump: 1.4 });
  const tent = m({ color: 0x3f6f9c, kind: 'stone', rough: 0.26, freq: 60, bump: 0.7, coat: 0.6, crack: { freq: 26, w: 0.05, color: 0x35b4ff, glow: 1.1, spread: 0.6, dark: 0.85 } }), spot = m({ color: 0x5cc8ff, kind: 'glow', glow: 4, pulse: 0.35 }), eye = m({ color: 0x0a1016, kind: 'steel', metal: 0.6, rough: 0.06, coat: 1 });
  const T = { w: 0.009, h: 0.005, mat: edge }, P = { mat: shell, trim: T }; f.suit(hide, hide, 0, (b, p) => b !== 'Head' || p.z < f.fig.at('Head').z + 0.05); // 머리 껍질 밖으로 나오는 맨몸의 턱은 뺀다
  const K = new Kit(f), g = f.fig;
  // 촉수 하나: 굵은 뿌리에서 가는 끝까지, 겉을 따라 빛점
  const arm = (path: P3[], r: number, bone: string, dots = 7) => { f.part(sweep(path, [[r, r * 0.92], [r * 0.86, r * 0.8], [r * 0.58, r * 0.55], [r * 0.34, r * 0.32], [r * 0.06, r * 0.06]], { seg: 26 }), tent, bone); f.part(ball(r * 1.12, r * 1.02, r * 1.1, 12), tent, bone, path[0]); const N = path.length - 1; for (let i = 1; i <= dots; i++) { const t = i / (dots + 1) * N, j = Math.min(N - 1, Math.floor(t)), u = t - j, p = path[j], q = path[j + 1], e = r * (1 - 0.86 * i / (dots + 1)); const out = Math.sign(p[0]) || 1; f.part(ball(e * 0.24), spot, bone, [p[0] + (q[0] - p[0]) * u + out * e * 0.72, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u + e * 0.62]); } };
  K.chest({ ...P, pec: 0.03, ridge: 0.026, th: 0.024, grooves: [{ line: [[0.025, 0.55], [0.05, 0.4], [0.03, 0.26]], w: 0.0035, d: 0.008, mat: spot, both: true }, { line: [[0.08, 0.5], [0.14, 0.43], [0.19, 0.4]], w: 0.003, d: 0.01, both: true }] }); K.lames(5, { ...P, step: 0.038, h: 0.056, w: 0.17, trim: { ...T, w: 0.006 } }); K.spine({ ...P }); K.belt({ mat: edge, l: 0.03, h: 0.03 });
  for (let i = 0; i < 6; i++) f.part(spike([[0, 1.1 + i * 0.065, -0.15], [0, 1.13 + i * 0.066, -0.2], [0, 1.18 + i * 0.066, -0.225]], 0.022, 0.5, 8), edge, i > 2 ? 'spine_03' : 'spine_02');
  // 목: 힘줄 / 머리: 넓은 이마, 꺼진 볼, 비스듬한 검은 눈
  const n = g.at('neck_01'), H = g.at('Head'); for (let i = 0; i < 9; i++) { const a = -1.9 + i * 0.475, c = Math.cos(a), s = Math.sin(a); f.part(sweep([[s * 0.1, n.y - 0.045, n.z + c * 0.1], [s * 0.062, n.y + 0.03, n.z + c * 0.066], [s * 0.06, H.y + 0.01, H.z + c * 0.064]], [[0.016, 0.013], [0.01, 0.009], [0.011, 0.01]], { seg: 8 }), skin, 'neck_01'); }
  K.egg({ mat: skin, grow: 0.004, tall: 1.16, chin: 0.35, cell: 0.011, bulge: (s, l) => { const a = Math.abs(s); return 0.013 * Math.exp(-(((a - 0.03) / 0.045) ** 2) - ((l - 0.232) / 0.028) ** 2) - 0.017 * Math.exp(-(((a - 0.046) / 0.027) ** 2) - ((l - 0.188) / 0.023) ** 2) + 0.008 * Math.exp(-((s / 0.009) ** 2) - ((l - 0.148) / 0.036) ** 2) + 0.011 * Math.exp(-(((a - 0.065) / 0.02) ** 2) - ((l - 0.13) / 0.018) ** 2) - 0.012 * Math.exp(-(((a - 0.06) / 0.022) ** 2) - ((l - 0.085) / 0.025) ** 2) + 0.0025 * Math.sin(l * 130) * Math.exp(-(((l - 0.24) / 0.04) ** 2)) * Math.exp(-((s / 0.05) ** 2)); }, grooves: [{ line: [[-0.021, 0.073], [0, 0.075], [0.021, 0.073]], w: 0.0014, d: 0.005 }, { line: [[0.006, 0.122], [0.0075, 0.112]], w: 0.0018, d: 0.006, both: true }] });
  for (const s of [1, -1]) { f.part(ball(0.028, 0.0185, 0.013, 18), eye, 'Head', M([s * 0.044, H.y + 0.14, H.z + 0.1145], [0, s * 0.38, s * 0.3])); f.part(ball(0.0034, 0.0115, 0.004, 10), spot, 'Head', [s * 0.043, H.y + 0.14, H.z + 0.126]); f.part(sweep([[s * 0.014, H.y + 0.15, H.z + 0.134], [s * 0.044, H.y + 0.163, H.z + 0.126], [s * 0.078, H.y + 0.163, H.z + 0.094]], [[0.005, 0.005], [0.0085, 0.007], [0.003, 0.003]], { seg: 8 }), skin, 'Head'); }
  f.part(ball(0.112, 0.105, 0.135, 26), skin, 'Head', [0, H.y + 0.19, H.z - 0.062]);
  // 머리에서 뒤로 넘어가 어깨와 등으로 흘러내리는 촉수
  for (const s of [1, -1]) {
    arm([[s * 0.05, H.y + 0.262, H.z + 0.04], [s * 0.095, H.y + 0.27, H.z - 0.08], [s * 0.15, H.y + 0.13, H.z - 0.15], [s * 0.19, H.y - 0.06, H.z - 0.12], [s * 0.2, H.y - 0.27, H.z - 0.04], [s * 0.27, H.y - 0.42, H.z + 0.0]], 0.037, 'Head', 9);
    arm([[s * 0.086, H.y + 0.21, H.z + 0.03], [s * 0.13, H.y + 0.16, H.z - 0.02], [s * 0.145, H.y + 0.02, H.z - 0.01], [s * 0.135, H.y - 0.12, H.z + 0.09], [s * 0.125, H.y - 0.28, H.z + 0.15], [s * 0.165, H.y - 0.43, H.z + 0.19]], 0.03, 'Head', 9);
    arm([[s * 0.03, H.y + 0.28, H.z - 0.04], [s * 0.055, H.y + 0.24, H.z - 0.19], [s * 0.1, H.y + 0.05, H.z - 0.26], [s * 0.12, H.y - 0.2, H.z - 0.25], [s * 0.2, H.y - 0.45, H.z - 0.24]], 0.036, 'Head', 7);
    arm([[s * 0.07, H.y + 0.22, H.z - 0.12], [s * 0.14, H.y + 0.18, H.z - 0.23], [s * 0.24, H.y + 0.13, H.z - 0.29], [s * 0.33, H.y + 0.19, H.z - 0.3], [s * 0.37, H.y + 0.27, H.z - 0.24]], 0.028, 'Head', 6);
  }
  arm([[0, H.y + 0.285, H.z + 0.02], [0, H.y + 0.29, H.z - 0.12], [0, H.y + 0.13, H.z - 0.24], [0, H.y - 0.12, H.z - 0.26], [0, H.y - 0.36, H.z - 0.27]], 0.034, 'Head', 6);
  const k = f.mark(), jag = (p: Array<[number, number]>, q: number) => curve(p.map(([a, b], i): [number, number] => [a + 0.008 * Math.sin(i * 4.3 + q), b + 0.01 * Math.sin(i * 3.1 + q)]), 30);
  K.shoulder(4, { ...P, size: 1.12, puff: 0.05, step: 0.052, th: 0.018 }); const a = g.at('upperarm_l'); for (let i = 0; i < 3; i++) f.part(spike([[a.x + 0.01 + i * 0.05, a.y + 0.1 - i * 0.012, a.z - 0.02], [a.x + 0.05 + i * 0.055, a.y + 0.17 - i * 0.02, a.z - 0.05], [a.x + 0.11 + i * 0.055, a.y + 0.21 - i * 0.03, a.z - 0.1]], 0.024 - i * 0.003, 0.6, 10), edge, 'upperarm_l');
  f.plate({ on: K.fore, ...P, th: 0.02, bone: 'lowerarm_l', out: jag(move([[0, 0.01], [0.075, 0.02], [0.12, 0.1], [0.09, 0.22], [0, 0.26], [-0.09, 0.22], [-0.12, 0.1], [-0.075, 0.02]], -PI / 2 * K.fore.mean), 1), grooves: [] }); K.elbow({ mat: edge, r: 0.05 }); K.hand({ mat: skin, k: 0.95 });
  // 손목에서 돋은 갈고리 촉수 셋
  const w = g.at('hand_l'); for (let i = 0; i < 3; i++) { const q = -0.8 + i * 0.8, y = Math.cos(q), z = Math.sin(q); arm([[w.x - 0.06, w.y + y * 0.035, w.z + z * 0.04], [w.x + 0.06, w.y + y * 0.075, w.z + z * 0.075], [w.x + 0.2, w.y + y * 0.085, w.z + z * 0.1], [w.x + 0.33, w.y + y * 0.03, w.z + z * 0.085], [w.x + 0.4, w.y - 0.045, w.z + z * 0.05]], 0.021, 'hand_l', 5); }
  K.tasset({ ...P, at: [0.03, -0.06, -0.16], n: 2, len: 0.27 }); f.plate({ on: K.thigh, ...P, th: 0.018, bone: 'thigh_l', out: jag([[0.06, 0.12], [0.09, 0.24], [0.05, 0.35], [-0.04, 0.37], [-0.12, 0.31], [-0.14, 0.18], [-0.05, 0.1]], 3) }); K.knee({ mat: edge, r: 0.055 }); K.greave({ ...P, flare: 0.02, grooves: [{ line: [[0.02, 0.1], [0.02, 0.33]], w: 0.003, d: 0.006, mat: spot, both: true }] }); K.boot({ mat: shell, second: edge, k: 1.05 }); const c = g.at('foot_l'); for (let i = -1; i <= 1; i++) f.part(spike([[c.x + i * 0.034, 0.035, 0.17], [c.x + i * 0.042, 0.035, 0.215], [c.x + i * 0.046, 0.012, 0.25]], 0.016, 0.8, 7), edge, 'ball_l'); f.mirror(k); void soft;
}
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] });
export const urshaMoves: Moves = {
  idle: 'zombieIdle', calm: 'spellIdle', run: 'stalk', stride: 1.45, lean: 0.1,
  attacks: [
    // 심연의 손: 손을 가슴께로 끌어모았다가 촉수 손을 앞으로 뻗어 움켜쥐고, 몸 쪽으로 끌어당기며 거둔다
    { keys: [[0, 'zombieIdle', 0], [0.2, 'spellIn', 0.4], [0.3, 'spellShoot', 0.12], [0.44, 'spellShoot', 0.3], [0.6, 'spellShoot', 0.46], [0.95, 'zombieIdle', 0.2]], hit: 0.3, heat: (t) => 1 + 1.8 * ramp(0.08, 0.3, t) * ramp(0.8, 0.42, t), sway: (t) => ({ fwd: -0.07 * ramp(0, 0.18, t) * ramp(0.32, 0.22, t) + 0.17 * ramp(0.2, 0.34, t) * ramp(0.9, 0.46, t), pitch: -0.08 * ramp(0, 0.18, t) * ramp(0.3, 0.2, t) + 0.16 * ramp(0.2, 0.34, t) * ramp(0.9, 0.48, t), up: -0.04 * ramp(0.2, 0.34, t) * ramp(0.9, 0.5, t) }) },
    // 촉수 채찍: 왼손을 몸 뒤로 감았다가 손목의 촉수를 앞으로 후려 뻗는다
    { keys: [[0, 'zombieIdle', 0.3], [0.18, 'jab', 0.12], [0.28, 'jab', 0.3], [0.44, 'jab', 0.42], [0.9, 'zombieIdle', 0.7]], hit: 0.28, heat: (t) => 1 + 1.8 * ramp(0.06, 0.28, t) * ramp(0.75, 0.4, t), sway: (t) => ({ yaw: -0.2 * ramp(0, 0.17, t) * ramp(0.28, 0.19, t) + 0.14 * ramp(0.18, 0.3, t) * ramp(0.85, 0.44, t), fwd: 0.14 * ramp(0.18, 0.3, t) * ramp(0.85, 0.44, t), pitch: 0.1 * ramp(0.18, 0.3, t) * ramp(0.85, 0.44, t) }) },
  ],
  casts: {
    // 산성 늪: 윗몸을 크게 젖혀 들이켰다가(예비) 목과 등을 채찍처럼 앞으로 꺾으며 산을 토해 낸다. 토한 뒤 숙인 채 헐떡이다 일어선다
    urs_acidBog: { keys: [[0, 'zombieIdle', 0], [0.2, 'roar', 0.08], [0.34, 'roar', 0.5], [0.7, 'roar', 0.72], [1.15, 'zombieIdle', 0.3]], heat: (t) => 1.2 + 1.6 * hump(0.1, 0.3, 0.5, 1, t),
      bend: (t) => { const back = hump(0, 0.18, 0.22, 0.32, t), spit = hump(0.22, 0.34, 0.6, 1, t), pant = Math.sin(t * 16) * hump(0.5, 0.6, 0.85, 1.05, t); return { spine_01: [-0.14 * back + 0.12 * spit, 0, 0], spine_02: [-0.2 * back + 0.14 * spit + 0.03 * pant, 0, 0], spine_03: [-0.2 * back + 0.12 * spit + 0.03 * pant, 0, 0], neck_01: [-0.4 * back + 0.35 * spit, 0, 0], Head: [-0.3 * back + 0.3 * spit, 0, 0], upperarm_l: [0.5 * back - 0.3 * spit, 0, -0.4 * back - 0.3 * spit], upperarm_r: [0.5 * back - 0.3 * spit, 0, 0.4 * back + 0.3 * spit] }; },
      sway: (t) => ({ fwd: -0.08 * hump(0, 0.18, 0.22, 0.3, t) + 0.16 * hump(0.22, 0.34, 0.5, 0.95, t), up: 0.04 * hump(0, 0.18, 0.22, 0.3, t) - 0.05 * hump(0.24, 0.34, 0.6, 1, t), pitch: -0.08 * hump(0, 0.18, 0.22, 0.3, t) + 0.1 * hump(0.24, 0.34, 0.6, 1, t) }) },
    // 끌어당기기: 한 손을 멀리 뻗어 움켜쥐고(0.45초에 끌려온다) 온몸을 뒤로 젖히며 두 팔을 가슴으로 잡아챈다. 버틴 뒤 풀어 놓는다
    urs_drag: { keys: [[0, 'spellIn', 0.2], [0.14, 'spellShoot', 0.1], [0.36, 'spellShoot', 0.25], [0.54, 'jab', 0.08], [0.9, 'jab', 0.04], [1.25, 'zombieIdle', 0]], heat: (t) => 1.2 + 1.8 * hump(0.1, 0.36, 0.6, 1.1, t),
      bend: (t) => { const out = hump(0, 0.16, 0.36, 0.48, t), haul = hump(0.38, 0.54, 0.9, 1.2, t); return { spine_02: [0.16 * out - 0.2 * haul, -0.2 * out + 0.3 * haul, 0], spine_03: [0.1 * out - 0.16 * haul, -0.14 * out + 0.2 * haul, 0], neck_01: [-0.2 * out + 0.25 * haul, 0.2 * out - 0.4 * haul, 0], ...squat(0.25 * haul) }; },
      sway: (t) => ({ fwd: 0.22 * hump(0, 0.16, 0.36, 0.5, t) - 0.3 * hump(0.38, 0.55, 0.85, 1.2, t), up: -0.04 * hump(0.38, 0.55, 0.9, 1.2, t), pitch: 0.08 * hump(0, 0.16, 0.36, 0.48, t) - 0.12 * hump(0.4, 0.55, 0.9, 1.2, t) }) },
    // 휘감기: 바닥에 낮게 웅크렸다가(예비) 두 팔을 벌리고 제자리에서 한 바퀴 휘돌아 둘레를 감아 쥔다(0.35초). 돈 뒤 팔을 끌어안으며 빨아들인다
    urs_coil: { whole: true, keys: [[0, 'kneel', 0.1], [0.2, 'kneel', 0.42], [0.38, 'roar', 0.3], [0.7, 'roar', 0.5], [0.95, 'jab', 0.06], [1.3, 'zombieIdle', 0]], heat: (t) => 1.4 + 1.8 * hump(0.15, 0.36, 0.8, 1.2, t),
      bend: (t) => { const whip = hump(0.2, 0.36, 0.62, 0.8, t), hug = hump(0.7, 0.9, 1.05, 1.3, t); return { spine_03: [-0.1 * whip + 0.12 * hug, 0, 0], neck_01: [-0.2 * whip + 0.2 * hug, 0, 0], upperarm_l: [0, -0.3 * whip, -0.7 * whip], upperarm_r: [0, 0.3 * whip, 0.7 * whip] }; },
      sway: (t) => ({ up: 0.1 * hump(0.24, 0.4, 0.5, 0.75, t), yaw: -PI * 2 * ramp(0.2, 0.72, t) }) },
    // 심연의 손아귀: 무릎을 꿇어 두 손을 땅에 박고(땅이 떨린다) 0.6초에 무언가를 끌어 올리듯 한 팔을 하늘로 치켜든다. 든 채 버티다 내린다
    ult: { whole: true, keys: [[0, 'kneel', 0], [0.4, 'kneel', 0.75], [0.8, 'scratch', 0.45], [1.5, 'scratch', 0.56], [2.1, 'zombieIdle', 0]], heat: (t) => 1.4 + 3 * ramp(0.2, 0.8, t) * ramp(2.1, 1.6, t),
      bend: (t) => { const dig = hump(0.15, 0.4, 0.5, 0.7, t), rise = hump(0.5, 0.85, 1.5, 2, t); return { spine_02: [0.14 * dig - 0.12 * rise, 0, 0], neck_01: [0.25 * dig - 0.35 * rise, 0, 0], Head: [-0.2 * rise, 0, 0] }; },
      sway: (t) => ({ up: 0.24 * ramp(0.6, 0.9, t) * ramp(2.1, 1.6, t) + Math.sin(t * 55) * 0.008 * hump(0.3, 0.45, 0.6, 0.8, t), pitch: -0.2 * ramp(0.6, 0.9, t) * ramp(2.1, 1.6, t) }) },
  },
  // 쓰러짐: 두 손으로 땅을 짚으며 무너져 네 발로 버티다가, 등이 말리고 고개가 땅에 닿으며 심연으로 가라앉듯 납작해진다
  death: { keys: [[0, 'hit', 0.08], [0.2, 'kneel', 0.15], [0.7, 'kneel', 0.6], [2.1, 'kneel', 0.75]],
    bend: (t) => { const jolt = hump(0, 0.08, 0.15, 0.35, t), curl = ramp(0.65, 1.3, t), flat = ramp(0.9, 1.55, t), tw = Math.sin(t * 21) * hump(0.6, 0.8, 1.2, 1.6, t); return { pelvis: [0.5 * flat, 0, 0.12 * flat], thigh_l: [-0.5 * flat, 0, 0], thigh_r: [-0.5 * flat, 0, 0], spine_01: [-0.1 * jolt + 0.12 * curl, 0, 0], spine_02: [0.2 * curl + 0.02 * tw, 0, 0], spine_03: [0.2 * curl, 0, 0], neck_01: [-0.2 * jolt + 0.3 * curl, 0.3 * flat, 0], upperarm_l: [0.03 * tw, 0, -0.5 * flat], upperarm_r: [0, 0, 0.5 * flat] }; },
    sway: (t) => ({ up: -0.16 * ramp(0.9, 1.55, t), fwd: -0.06 * ramp(0, 0.2, t) }), heat: (t) => 0.1 + 1.8 * ramp(1.2, 0.3, t) },
  clothLooks: [{ color: 0x1d2c3a, kind: 'hide', rough: 0.45, freq: 60, bump: 1.5, coat: 0.3, crack: { freq: 6, w: 0.034, color: 0x2f9fe8, glow: 2, spread: 0.45, dark: 0.4 } }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.8, rows: 8, flare: 1.6, stiff: 0.12, wind: 0.6, drop: [0, -1, -0.08], hem: (u) => 0.7 + 0.3 * Math.abs(Math.sin(u * 7.5)), top: [[-0.17, 0.98, -0.02], [-0.12, 0.985, -0.1], [-0.042, 0.985, -0.145], [0.042, 0.985, -0.145], [0.12, 0.985, -0.1], [0.17, 0.98, -0.02]] }, { bone: 'pelvis', look: 0, len: 0.52, rows: 6, flare: 1.15, stiff: 0.2, wind: 0.5, drop: [0, -1, 0.05], hem: (u) => 1 - 0.35 * Math.abs(u - 0.5) * 2, top: [[-0.07, 0.96, 0.135], [-0.023, 0.955, 0.15], [0.023, 0.955, 0.15], [0.07, 0.96, 0.135]] }],
};
