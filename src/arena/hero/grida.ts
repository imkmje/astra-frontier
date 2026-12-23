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
/** 종 모양 봉우리 (가운데 c · 너비 w) */
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
export const gridaMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'jog', stride: 2.35, lean: 0.1, poise: 0.66, grip: { at: [G[0], G[1], G[2] + 0.34], k: 0.85 }, point: { idle: [0.82, 0.55, 0.3], run: [0.85, 0.25, 0.42] },
  // 걸음: 갑옷 무게로 디딜 때마다 내려앉고 어깨가 좌우로 실린다
  gait: (ph) => { const s = Math.sin(ph * Math.PI * 2), d = 0.5 + 0.5 * Math.cos(ph * Math.PI * 4); return { up: -0.024 * d, bend: { spine_02: [0.04 * d, -0.08 * s, 0.05 * s], Head: [-0.03 * d, 0.05 * s, -0.04 * s] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.62], b: [G[0], G[1], G[2] + 0.95], color: 0x8fd0ff }],
  attacks: [
    { keys: [[0, 'chop', 0.05], [0.2, 'chop', 0.3], [0.33, 'chop', 0.5], [0.46, 'chop', 0.56], [1, 'swordIdle', 0]], hit: 0.3, two: 0.9, trail: [[0.17, 0.4]] },
    { keys: [[0, 'slashA', 0], [0.2, 'slashA', 0.19], [0.36, 'slashA', 0.36], [0.47, 'slashA', 0.43], [0.66, 'slashAr', 0.35], [1, 'slashAr', 0.95]], hit: 0.3, two: 0.75, trail: [[0.14, 0.42]] },
  ],
  casts: {
    // 눈사태: 몸을 낮춰 창대를 뒤로 끌어당겼다가, 한 발 크게 내디디며 온몸으로 앞을 밀어붙이고 그 자세로 버틴다
    mech_grida: { whole: true, two: 0.92, keys: [[0, 'swordDash', 0.04], [0.3, 'swordDash', 0.24], [0.36, 'swordDash', 0.27], [0.52, 'swordDash', 0.48], [0.86, 'swordDash', 0.86], [1.3, 'swordIdle', 0]], point: (t) => [ramp(0.05, 0.3, t), -0.25 + 0.3 * ramp(0.36, 0.52, t), 0.25 * ramp(0.36, 0.3, t)], trail: [[0.36, 0.56]], heat: (t) => 1 + 1.4 * ramp(0.3, 0.5, t) * ramp(1.2, 0.8, t),
      sway: (t) => ({ fwd: -0.08 * ramp(0.05, 0.3, t) * ramp(0.46, 0.36, t) + 0.2 * ramp(0.36, 0.52, t) * ramp(1.25, 0.86, t), pitch: 0.1 * ramp(0.36, 0.52, t) * ramp(1.2, 0.86, t) }),
      bend: (t) => { const wind = ramp(0.04, 0.3, t) * ramp(0.48, 0.36, t), push = ramp(0.36, 0.52, t) * ramp(1.2, 0.86, t); return { spine_01: [0.1 * wind, 0, 0], spine_03: [0.08 * wind + 0.1 * push, -0.35 * wind + 0.22 * push, 0], Head: [-0.1 * push, 0.3 * wind - 0.16 * push, 0] }; } },
    // 눈더미 쌓기: 창대를 땅에 곧게 세워 짚고, 빈 왼손을 낮게서 크게 쓸어 올려 눈을 불러 세운 뒤 주먹 쥐듯 끌어내린다
    gd_drift: { two: 0, keys: [[0, 'swordIdle', 0], [0.3, 'spellIn', 0.3], [0.56, 'spellShoot', 0.12], [0.85, 'spellShoot', 0.36], [1.25, 'swordIdle', 0]], point: (t) => [ramp(0.02, 0.26, t), 1.5, 0], heat: (t) => 1 + 1.2 * ramp(0.3, 0.56, t),
      sway: (t) => ({ pitch: 0.08 * hump(0.2, 0.12, t) - 0.08 * ramp(0.3, 0.56, t) * ramp(1.15, 0.85, t) }),
      bend: (t) => { const dip = hump(0.2, 0.13, t), up = ramp(0.3, 0.58, t) * ramp(1.2, 0.86, t); return { spine_03: [0.14 * dip - 0.12 * up, -0.2 * dip + 0.16 * up, 0], Head: [0.12 * dip - 0.2 * up, 0, 0], upperarm_l: [0.3 * dip - 1.0 * up, 0, 0.3 * up], lowerarm_l: [-0.4 * up, 0, 0] }; } },
    // 급속 동결: 창을 어깨 뒤로 감았다가 온몸으로 한 바퀴 크게 휘돌려 둘레를 쓸고, 창끝을 땅에 찍어 멈춘다
    gd_flash: { whole: true, two: 0.9, keys: [[0, 'slashA', 0.02], [0.28, 'slashA', 0.14], [0.62, 'slashA', 0.36], [0.74, 'chop', 0.54], [1.0, 'chop', 0.6], [1.4, 'swordIdle', 0]], point: (t) => [t < 0.68 ? ramp(0.05, 0.25, t) : 0.8 * ramp(1.3, 1, t), t < 0.68 ? 0.05 : -1.2, 0], trail: [[0.26, 0.74]], heat: (t) => 1 + 1.8 * ramp(0.2, 0.5, t) * ramp(1.3, 0.9, t),
      sway: (t) => ({ yaw: 0.5 * ramp(0.02, 0.28, t) - (0.5 + Math.PI * 2) * (ramp(0.28, 0.66, t) ** 1.2) , pitch: 0.14 * ramp(0.62, 0.76, t) * ramp(1.3, 1, t) }),
      bend: (t) => { const wind = ramp(0.02, 0.28, t) * ramp(0.44, 0.3, t), dn = ramp(0.62, 0.76, t) * ramp(1.3, 1, t); return { spine_03: [0.16 * dn, 0.3 * wind, 0], Head: [0.1 * dn, -0.3 * wind, 0] }; } },
    // 대눈사태: 창을 하늘로 치켜들어 호령하고(망토가 들린다), 반 박자 버틴 뒤 앞으로 미끄러지며 땅을 내리찍고, 한 무릎을 꿇은 채 망치를 짚고 버틴다
    ult: { whole: true, two: 0.9, keys: [[0, 'chop', 0], [0.5, 'chop', 0.3], [0.7, 'chop', 0.33], [0.84, 'chop', 0.54], [1.08, 'kneel', 0.52], [1.5, 'kneel', 0.6], [2.0, 'swordIdle', 0]], point: (t) => [t < 0.72 ? 0.6 * ramp(0.1, 0.45, t) : ramp(1.9, 1.5, t), t < 0.72 ? 1.45 : -0.7 + 0.25 * ramp(0.84, 1.1, t), 0], trail: [[0.68, 0.92]], heat: (t) => 1.4 + 1.8 * ramp(0.3, 0.84, t) * ramp(2, 1.5, t),
      sway: (t) => ({ up: 0.04 * ramp(0.2, 0.5, t) * ramp(0.84, 0.7, t), pitch: -0.12 * ramp(0.12, 0.5, t) * ramp(0.84, 0.7, t) + 0.14 * ramp(0.7, 0.86, t) * ramp(1.9, 1.5, t), fwd: 0.24 * ramp(0.72, 1.1, t) * ramp(1.95, 1.5, t) }),
      bend: (t) => { const up = ramp(0.1, 0.5, t) * ramp(0.84, 0.7, t), dn = ramp(0.7, 0.86, t) * ramp(1.9, 1.5, t); return { spine_01: [-0.1 * up + 0.08 * dn, 0, 0], spine_03: [-0.16 * up + 0.14 * dn, 0, 0], Head: [-0.26 * up - 0.12 * dn, 0, 0] }; } },
  },
  // 쓰러짐: 휘청이며 무릎을 꿇고 두 손으로 버티다, 끝내 앞으로 엎어진다
  death: { keys: [[0, 'hit', 0.1], [0.18, 'hit', 0.3], [0.75, 'kneel', 0.6], [1.05, 'kneel', 0.76], [1.6, 'swim', 0.3], [2.1, 'swim', 0.3]], sway: (t) => ({ fwd: -0.07 * hump(0.15, 0.1, t) + 0.12 * ramp(1.05, 1.6, t), up: -0.72 * ramp(1.05, 1.6, t) }),
    bend: (t) => { const sag = hump(1.0, 0.4, t), f = ramp(1.1, 1.6, t); return { spine_03: [0.1 * sag, 0, 0.06 * f], Head: [0.28 * sag, 0.5 * f, 0.1 * f], thigh_l: [-0.3 * f, 0, 0.12 * f], calf_l: [0.4 * f, 0, 0], hand_r: [0, 0, 1.35 * f] }; } },
  clothLooks: [{ color: 0xc6d3df, kind: 'cloth', rough: 0.9, freq: 260, bump: 1.2 }],

  cloth: [{ bone: 'spine_03', look: 0, len: 1.08, rows: 9, flare: 1.75, stiff: 0.1, wind: 0.9, drop: [0, -1, -0.12], hem: (u) => 0.93 + 0.07 * Math.abs(Math.sin(u * 9)), top: [[-0.24, 1.44, -0.09], [-0.15, 1.47, -0.17], [-0.05, 1.48, -0.2], [0.05, 1.48, -0.2], [0.15, 1.47, -0.17], [0.24, 1.44, -0.09]] }, { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.1, stiff: 0.25, wind: 0.6, drop: [0, -1, 0.06], top: [[-0.065, 0.94, 0.135], [-0.022, 0.935, 0.147], [0.022, 0.935, 0.147], [0.065, 0.94, 0.135]] }],
};
