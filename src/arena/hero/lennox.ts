/** 레녹스: 각진 강철 강화복. 가슴의 원자로, 어깨의 미사일 함, 등의 추진기와 발바닥 분사 */
import * as THREE from 'three';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function lennox(f: Forge, m: Mats): void {
  const plate = m({ color: 0xa3adb6, kind: 'steel', metal: 0.7, rough: 0.4, freq: 52, bump: 1.2 }), dark = m({ color: 0x3a4149, kind: 'steel', metal: 0.7, rough: 0.42, freq: 60 }), joint = m({ color: 0x15181d, kind: 'cloth', metal: 0.3, rough: 0.6, freq: 150 });
  const teal = m({ color: 0x4ff5e4, kind: 'glow', glow: 3.6 }), core = m({ color: 0xd8fffa, kind: 'glow', glow: 7, pulse: 0.12 }), jet = m({ color: 0x5ff0ff, kind: 'glow', glow: 2.6, opacity: 0.55, pulse: 0.4 }), copper = m({ color: 0xb06a38, kind: 'steel', metal: 1, rough: 0.35 });
  const T = { w: 0.01, h: 0.003, mat: dark }, P = { mat: plate, trim: T, hard: true };
  f.suit(joint, joint); const K = new Kit(f), g = f.fig;
  // 가슴: 각진 두 장이 원자로를 감싼다
  K.chest({ ...P, th: 0.03, gap: 0.02, pec: 0.034, ridge: 0, out: [[0, 0.56], [0.035, 0.585], [0.12, 0.6], [0.17, 0.52], [0.185, 0.42], [0.235, 0.36], [0.24, 0.29], [0.16, 0.235], [0.06, 0.225], [0, 0.245]], grooves: [{ line: [[0.052, 0.585], [0.052, 0.475], [0.1, 0.39], [0.23, 0.36]], w: 0.004, d: 0.012, both: true }, { line: [[0.03, 0.36], [0.11, 0.32], [0.2, 0.315]], w: 0.0035, d: 0.008, both: true }, { line: [[0.085, 0.535], [0.135, 0.535]], w: 0.007, d: 0.008, mat: teal, both: true }] });
  const c = K.at('spine_03', [0, 0.06, 0]), cz = 0.176; f.part(turn([[0.038, 0], [0.056, 0.004], [0.056, 0.016], [0.04, 0.02], [0.036, 0.01]], 32).rotateX(PI / 2), dark, 'spine_03', [0, c[1], cz]); f.part(turn([[0, 0.012], [0.03, 0.01], [0.034, 0]], 28).rotateX(PI / 2), core, 'spine_03', [0, c[1], cz]); for (let i = 0; i < 3; i++) f.part(soft(0.008, 0.026, 0.012, 0.002), copper, 'spine_03', M([Math.sin(i * PI * 2 / 3) * 0.045, c[1] + Math.cos(i * PI * 2 / 3) * 0.045, cz + 0.016], [0, 0, -i * PI * 2 / 3]));
  K.lames(3, { ...P, mat: dark, trim: { w: 0.006, mat: plate }, step: 0.05, h: 0.062 }); K.spine({ ...P, grooves: [{ line: [[0.05, 0.56], [0.05, 0.22]], w: 0.004, d: 0.01, both: true }] });
  K.belt({ mat: plate, l: 0.03, h: 0.055, line: teal, th: 0.018 }); f.part(soft(0.09, 0.075, 0.03, 0.01), plate, 'pelvis', [0, g.at('pelvis').y + 0.035, 0.145]); f.part(soft(0.05, 0.018, 0.02, 0.004), teal, 'pelvis', [0, g.at('pelvis').y + 0.04, 0.155]);
  // 높은 목깃
  const nk = g.at('neck_01'); for (let i = 0; i < 2; i++) f.part(new THREE.CylinderGeometry(0.115 + i * 0.022, 0.135 + i * 0.03, 0.055, 12, 1, true, PI * (i ? -0.72 : -1), PI * (i ? 1.44 : 2)), i ? plate : dark, 'spine_03', M([0, nk.y + 0.012 - i * 0.022, nk.z + 0.012], [-0.14, 0, 0])); for (const s of [1, -1]) f.part(soft(0.03, 0.012, 0.012, 0.003), teal, 'spine_03', M([s * 0.085, nk.y + 0.0, nk.z + 0.128], [-0.2, s * 0.62, 0]));
  // 투구: 각진 이마와 턱, 가로로 이어진 눈
  K.egg({ mat: plate, grooves: [{ line: [[-0.1, 0.165], [-0.04, 0.148], [0, 0.158], [0.04, 0.148], [0.1, 0.165]], w: 0.0095, d: 0.014, mat: teal }, { line: [[0.035, 0.14], [0.05, 0.07], [0.03, 0.02]], w: 0.003, d: 0.006, both: true }, { line: [[0.11, 0.17], [0.15, 0.1], [0.2, 0.08]], w: 0.003, d: 0.006, both: true }, { line: [[0.045, 0.19], [0.05, 0.3]], w: 0.0025, d: 0.004, both: true }] });
  const H = g.at('Head'); f.part(sweep([[0, H.y + 0.12, 0.155], [0, H.y + 0.27, 0.075], [0, H.y + 0.23, -0.09], [0, H.y + 0.09, -0.135]], [[0.016, 0.008], [0.022, 0.012], [0.016, 0.008]], { seg: 16, up: [0, 0, 1] }), dark, 'Head');
  // 등 추진기 (좌우 하나씩) 와 날개
  const k = f.mark(), sp = g.at('spine_03'), bx = 0.1, by = sp.y + 0.03, bz = -0.2;
  f.part(soft(0.12, 0.3, 0.11, 0.025, 3), dark, 'spine_03', [bx, by, bz]); f.part(soft(0.1, 0.12, 0.05, 0.015), plate, 'spine_03', [bx, by + 0.08, bz - 0.05]);
  f.part(turn([[0.03, 0.06], [0.05, 0.04], [0.045, 0], [0.06, -0.06], [0.05, -0.062], [0.038, 0]], 20), copper, 'spine_03', [bx, by - 0.17, bz]); f.part(turn([[0, -0.36], [0.022, -0.2], [0.042, -0.05], [0, -0.03]], 14), jet, 'spine_03', [bx, by - 0.17, bz]);
  f.part(sweep([[bx + 0.03, by + 0.1, bz - 0.02], [bx + 0.18, by + 0.24, bz - 0.09], [bx + 0.34, by + 0.3, bz - 0.17]], [[0.014, 0.07], [0.01, 0.05], [0.004, 0.018]], { seg: 10, up: [0, 0.4, 1], sec: [[1, 0], [0.5, 0.9], [-0.5, 0.9], [-1, 0], [-0.5, -0.9], [0.5, -0.9]] }), plate, 'spine_03'); f.part(sweep([[bx + 0.08, by + 0.105, bz - 0.04], [bx + 0.2, by + 0.19, bz - 0.1], [bx + 0.33, by + 0.27, bz - 0.17]], [[0.006, 0.006], [0.004, 0.004]], { seg: 10 }), teal, 'spine_03');
  // 어깨: 상자꼴 미사일 함
  const a = g.at('upperarm_l'); K.shoulder(2, { ...P, size: 1.02, puff: 0.05, th: 0.018 }); f.part(soft(0.135, 0.075, 0.175, 0.022, 3), plate, 'upperarm_l', M([a.x + 0.055, a.y + 0.098, a.z], [0, 0, -0.3])); f.part(soft(0.11, 0.022, 0.185, 0.008), dark, 'upperarm_l', M([a.x + 0.066, a.y + 0.137, a.z], [0, 0, -0.3]));
  for (let i = 0; i < 6; i++) f.part(turn([[0.01, 0], [0.0135, 0.004], [0.0135, 0.016], [0, 0.024]], 10).rotateX(PI / 2), i % 2 ? copper : dark, 'upperarm_l', [a.x + 0.02 + (i % 3) * 0.034 + Math.floor(i / 3) * 0.008, a.y + 0.098 - (i % 3) * 0.0105 + Math.floor(i / 3) * 0.028, a.z + 0.084]);
  K.upperArm({ ...P, mat: dark }); K.elbow({ mat: plate, trim: { w: 0, mat: copper }, r: 0.06 });
  K.forearm({ ...P, full: true, th: 0.022, flare: 0.03, grooves: [{ line: [[0, 0.07], [0, 0.21]], w: 0.006, d: 0.01, mat: teal }, { line: [[0.05, 0.05], [0.05, 0.23]], w: 0.003, d: 0.008, both: true }] }); const w = g.at('hand_l'); f.part(soft(0.13, 0.035, 0.05, 0.01), dark, 'lowerarm_l', [w.x - 0.1, w.y + 0.07, w.z]);
  K.hand({ mat: plate, knuckle: dark }); f.part(turn([[0, 0.006], [0.019, 0.004], [0.024, -0.004]], 20).rotateX(PI), core, 'hand_l', [w.x + 0.065, w.y - 0.028, w.z]); f.part(ring(0.024, 0.005, 24).rotateX(PI / 2), dark, 'hand_l', [w.x + 0.065, w.y - 0.026, w.z]);
  K.tasset({ ...P, n: 1, len: 0.2, at: [-0.11], w: 0.07 }); K.cuisse({ ...P, th: 0.024, gap: 0.01, grooves: [{ line: [[-0.09, 0.16], [-0.05, 0.26], [-0.02, 0.33]], w: 0.0035, d: 0.009 }, { line: [[-0.13, 0.2], [-0.13, 0.28]], w: 0.006, d: 0.008, mat: teal }] }); K.knee({ mat: plate, trim: { w: 0, mat: dark }, r: 0.062 });
  K.greave({ ...P, th: 0.026, flare: 0.026, grooves: [{ line: [[0.045, 0.1], [0.045, 0.32], [0.075, 0.37]], w: 0.0035, d: 0.009, both: true }, { line: [[0, 0.2], [0, 0.3]], w: 0.006, d: 0.01, mat: teal }] });
  const cf = g.at('calf_l'); f.part(soft(0.07, 0.17, 0.07, 0.018), dark, 'calf_l', [cf.x, cf.y - 0.13, -0.105]); f.part(turn([[0, -0.2], [0.015, -0.1], [0.026, -0.02], [0, 0]], 12), jet, 'calf_l', [cf.x, cf.y - 0.215, -0.105]);
  K.boot({ mat: plate, second: dark, sole: dark, k: 1.12 }); f.part(turn([[0, -0.3], [0.024, -0.17], [0.04, -0.02], [0, 0]], 14), jet, 'foot_l', [cf.x, 0.0, 0.02]); f.part(ball(0.03, 0.01, 0.03, 12), core, 'foot_l', [cf.x, 0, 0.02]); f.mirror(k); void ramp;
}
/** 쏜 순간 튀었다가 잦아드는 반동 */
const kick = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 8) * Math.min(1, (t - at) / 0.025));
export const lennoxMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'idle', stride: 9, lean: 0.62, hover: 0.34,
  attacks: [
    // 팔을 들어 겨누고, 쏘면 팔이 접히며 어깨와 몸이 뒤로 밀렸다가 다시 겨눈 뒤 내린다
    { keys: [[0, 'spellIn', 0.12], [0.2, 'spellShoot', 0.04], [0.29, 'spellIn', 0.36], [0.48, 'spellShoot', 0.3], [0.85, 'spellShoot', 0.5]], hit: 0.2, heat: (t) => 1 + 1.6 * kick(t, 0.2), sway: (t) => ({ fwd: -0.15 * kick(t, 0.2), pitch: -0.17 * kick(t, 0.2), yaw: -0.24 * kick(t, 0.2), up: 0.04 * kick(t, 0.2) }) },
    { keys: [[0, 'cross', 0.05], [0.2, 'cross', 0.34], [0.3, 'cross', 0.22], [0.5, 'cross', 0.42], [0.85, 'cross', 0.95]], hit: 0.2, heat: (t) => 1 + 1.6 * kick(t, 0.2), sway: (t) => ({ fwd: -0.15 * kick(t, 0.2), pitch: -0.15 * kick(t, 0.2), yaw: 0.22 * kick(t, 0.2), up: 0.04 * kick(t, 0.2) }) },
  ],
  // 쓰러짐: 추진기가 꺼지며 뒤로 튕겨 돌다가 등으로 떨어진다
  death: { keys: [[0, 'knock', 0], [1, 'knock', 0.83], [2.1, 'knock', 0.83]], sway: (t) => ({ yaw: 2.4 * ramp(0, 0.75, t), up: 0.35 * Math.sin(PI * Math.min(1, t / 0.5)) }) },
  casts: {
    // 가슴 광선: 웅크려 모았다가 두 팔을 뒤로 젖히고 가슴을 내밀어 버틴다
    lnx_unibeam: { whole: true, heat: (t) => 1 + 2.4 * ramp(0, 0.2, t) * ramp(1.7, 1.5, t), keys: [[0, 'jab', 0], [0.18, 'roar', 0], [0.3, 'zombieIdle', 0.2], [1.5, 'zombieIdle', 1.1], [1.9, 'idle', 0]], sway: (t) => ({ pitch: -0.36 * ramp(0.1, 0.25, t) * ramp(1.8, 1.55, t), fwd: -0.2 * ramp(0.15, 0.5, t) * ramp(1.9, 1.5, t), up: Math.sin(t * 60) * 0.008 }) ,
      bend: (t) => { const k = ramp(0.14, 0.32, t) * ramp(1.75, 1.5, t), c = ramp(0, 0.12, t) * ramp(0.26, 0.14, t); return { spine_03: [-0.22 * k + 0.3 * c, 0, 0], upperarm_l: [0.55 * k - 0.3 * c, 0, 0.5 * k], upperarm_r: [0.55 * k - 0.3 * c, 0, -0.5 * k], Head: [0.2 * k, 0, 0] }; } },
    lnx_swarm: { heat: () => 1.8, keys: [[0, 'jab', 0], [0.2, 'roar', 0.5], [0.95, 'roar', 0.56], [1.3, 'idle', 0]], sway: (t) => ({ up: t < 0.95 ? Math.abs(Math.sin(t * 34)) * 0.03 : 0, fwd: -0.12 * ramp(0, 0.2, t) * ramp(1.3, 0.9, t) }) },
    lnx_dive: { whole: true, heat: () => 2, keys: [[0, 'jumpUp', 0.6], [0.3, 'jumpAir', 0.5], [0.44, 'jumpLand', 0.12], [0.66, 'jumpLand', 0.25], [1.1, 'jumpLand', 0.9]], sway: (t) => ({ pitch: 0.7 * ramp(0, 0.1, t) * ramp(0.46, 0.34, t), up: -0.3 * ramp(0.34, 0.44, t) * ramp(1.05, 0.8, t) }) },
    ult: { whole: true, heat: () => 2.2, keys: [[0, 'jumpUp', 0.5], [0.35, 'jumpAir', 0], [0.6, 'spellShoot', 0.1], [4.8, 'spellShoot', 0.3], [5.3, 'idle', 0]], sway: (t) => ({ pitch: 0.35 * ramp(0.3, 0.7, t) * ramp(5.2, 4.7, t), yaw: Math.sin(t * 1.7) * 0.7 * ramp(0.5, 1, t) * ramp(5.2, 4.7, t) }) },
  },
};
