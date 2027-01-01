/** 발키리: 궤도 강하 사령관. 긁힌 잿빛 강하복, 둥근 유리 투구, 어깨의 강하 고리와 등의 역추진기, 묵직한 펄스 소총 */
import { ball, M, ring, soft, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function valkyrie(f: Forge, m: Mats): void {
  const plate = m({ color: 0x6d7073, kind: 'steel', metal: 0.55, rough: 0.46, freq: 48, bump: 1.7 }), dark = m({ color: 0x2f3338, kind: 'steel', metal: 0.6, rough: 0.5, freq: 60, bump: 1.2 }), suit = m({ color: 0x191c20, kind: 'cloth', rough: 0.8, freq: 330, bump: 1.4 }), strap = m({ color: 0x4d4a40, kind: 'cloth', rough: 0.95, freq: 286, bump: 1.8 });
  const glass = m({ color: 0x0d1a20, kind: 'steel', metal: 0.85, rough: 0.07, freq: 20, bump: 0.1, coat: 1 }), cyan = m({ color: 0x4fd1e8, kind: 'glow', glow: 3.2 }), amber = m({ color: 0xff9f43, kind: 'glow', glow: 2.4 }), jet = m({ color: 0x6fe0ff, kind: 'glow', glow: 2.2, opacity: 0.5, pulse: 0.5 }), orange = m({ color: 0xc46a2a, kind: 'steel', metal: 0.2, rough: 0.6, freq: 60, bump: 1.4 });
  const T = { w: 0.009, h: 0.003, mat: dark }, P = { mat: plate, trim: T, hard: true }; f.suit(suit, suit); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, th: 0.03, gap: 0.02, pec: 0.028, ridge: 0, out: [[0, 0.575], [0.05, 0.6], [0.13, 0.595], [0.175, 0.5], [0.19, 0.42], [0.24, 0.36], [0.24, 0.28], [0.15, 0.22], [0.05, 0.2], [0, 0.2]], grooves: [{ line: [[0, 0.57], [0, 0.2]], w: 0.003, d: 0.012 }, { line: [[0.05, 0.59], [0.065, 0.44], [0.12, 0.35], [0.23, 0.33]], w: 0.0035, d: 0.011, both: true }, { line: [[0.03, 0.27], [0.1, 0.27]], w: 0.003, d: 0.009, both: true }] });
  // 가슴 끈·불빛·탄창
  for (const s of [1, -1]) { f.part(sweep([[s * 0.12, 1.485, 0.09], [s * 0.115, 1.38, 0.2], [s * 0.1, 1.22, 0.2], [s * 0.09, 1.1, 0.165]], [[0.021, 0.006], [0.021, 0.006]], { seg: 14, up: [0, 0, 1] }), strap, 'spine_03'); f.part(soft(0.05, 0.032, 0.018, 0.006), dark, 'spine_03', [s * 0.112, 1.36, 0.215]); f.part(soft(0.02, 0.02, 0.012, 0.004), cyan, 'spine_03', M([s * 0.07, 1.435, 0.2], [0, 0, PI / 4])); }
  for (let i = 0; i < 3; i++) f.part(soft(0.05, 0.085, 0.042, 0.01), strap, 'spine_01', M([-0.075 + i * 0.075, 1.02, 0.17 - Math.abs(i - 1) * 0.012], [0, (i - 1) * 0.35, 0]));
  K.lames(3, { ...P, mat: dark, trim: { w: 0.005, mat: plate }, step: 0.05, h: 0.062 }); K.spine(P); K.belt({ mat: strap, l: 0.03, h: 0.05 }); f.part(soft(0.07, 0.055, 0.024, 0.008), dark, 'pelvis', [0, g.at('pelvis').y + 0.042, 0.148]); for (const s of [1, -1]) f.part(soft(0.06, 0.1, 0.075, 0.016), strap, 'pelvis', [s * 0.185, g.at('pelvis').y - 0.0, 0.02]);
  // 높은 목 고리와 유리 투구
  const n = g.at('neck_01'), H = g.at('Head'); f.part(turn([[0.1, -0.035], [0.142, -0.03], [0.15, 0.005], [0.138, 0.032], [0.118, 0.034], [0.11, 0]], 32), dark, 'spine_03', M([0, n.y - 0.012, n.z + 0.014], [0.12, 0, 0])); f.part(ring(0.143, 0.005, 40).rotateX(PI / 2 + 0.12), cyan, 'spine_03', [0, n.y - 0.004, n.z + 0.014]);
  K.egg({ mat: plate, grow: 0.022, tall: 1.05, chin: 0.9, grooves: [{ line: [[0.115, 0.29], [0.11, 0.2], [0.13, 0.1], [0.1, 0.03]], w: 0.003, d: 0.008, both: true }, { line: [[0.03, 0.32], [0.035, 0.27]], w: 0.003, d: 0.006, both: true }] });
  const vis = f.shell([0, H.y - 0.048, H.z + 0.003], [0, H.y + 0.282, H.z + 0.003], 'Head', (t, l) => { const u = l / 0.33, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) / 0.5, 2.6)), 0.5), c = Math.max(0, Math.cos(t)); return r * (0.12 + 0.042 * c * c); }, 0.13);
  f.plate({ on: vis, mat: glass, th: 0.012, gap: 0.003, cell: 0.014, crease: 1.1, trim: { w: 0.009, h: 0.004, mat: dark }, out: [[-0.125, 0.2], [-0.115, 0.115], [-0.07, 0.075], [0, 0.066], [0.07, 0.075], [0.115, 0.115], [0.125, 0.2], [0.095, 0.245], [0, 0.262], [-0.095, 0.245]] });
  for (const s of [1, -1]) { f.part(turn([[0, 0.022], [0.026, 0.018], [0.032, 0]], 18).rotateZ(-s * PI / 2), dark, 'Head', [s * 0.118, H.y + 0.09, H.z - 0.01]); f.part(ball(0.006, 0.011, 0.011, 10), cyan, 'Head', [s * 0.142, H.y + 0.09, H.z - 0.01]); f.part(soft(0.012, 0.012, 0.05, 0.004), amber, 'Head', [s * 0.078, H.y + 0.222, H.z + 0.055]); } f.part(turn([[0.005, 0], [0.004, 0.16], [0, 0.165]], 6), dark, 'Head', M([-0.115, H.y + 0.11, H.z - 0.03], [-0.25, 0, 0.1])); for (let i = -1; i <= 1; i++) f.part(soft(0.012, 0.02, 0.016, 0.003), dark, 'Head', [i * 0.02, H.y - 0.002, H.z + 0.125]);
  const k = f.mark(); // 역추진기
  f.part(soft(0.1, 0.32, 0.12, 0.028, 3), dark, 'spine_03', [0.085, 1.31, -0.215]); f.part(soft(0.08, 0.13, 0.05, 0.014), plate, 'spine_03', [0.085, 1.39, -0.27]); f.part(soft(0.05, 0.012, 0.01, 0.003), amber, 'spine_03', [0.085, 1.3, -0.278]); f.part(turn([[0.028, 0.05], [0.044, 0.03], [0.04, 0], [0.056, -0.06], [0.046, -0.06], [0.034, 0]], 18), plate, 'spine_03', [0.085, 1.125, -0.215]); f.part(turn([[0, -0.26], [0.018, -0.15], [0.038, -0.04], [0, -0.02]], 12), jet, 'spine_03', [0.085, 1.125, -0.215]);
  // 어깨: 크고 네모진 두 겹판, 부대 줄무늬
  K.shoulder(3, { ...P, size: 1.26, puff: 0.062, th: 0.024, step: 0.058, grooves: (i) => i ? [] : [{ line: [[-0.09, 0.07], [0.09, 0.07]], w: 0.009, d: 0.003, mat: orange }, { line: [[-0.02, 0.105], [0.05, 0.105]], w: 0.004, d: 0.006, mat: cyan }] }); K.upperArm({ ...P, mat: dark }); K.elbow({ mat: plate, trim: { w: 0, mat: dark }, r: 0.058 });
  K.forearm({ ...P, full: true, th: 0.02, flare: 0.026, grooves: [{ line: [[-0.05, 0.05], [-0.05, 0.22]], w: 0.003, d: 0.008 }, { line: [[0.03, 0.08], [0.03, 0.17]], w: 0.006, d: 0.008, mat: cyan }] }); K.hand({ mat: dark, knuckle: plate });
  K.tasset({ ...P, n: 1, len: 0.22, at: [0.01, -0.12], w: 0.066 }); K.cuisse({ ...P, th: 0.022, gap: 0.01, grooves: [{ line: [[-0.09, 0.17], [-0.04, 0.3]], w: 0.0035, d: 0.009 }] }); K.knee({ mat: dark, trim: { w: 0, mat: plate }, r: 0.066 }); const c = g.at('calf_l'); f.part(soft(0.075, 0.09, 0.03, 0.012), orange, 'calf_l', [c.x, c.y + 0.012, 0.098]);
  K.greave({ ...P, th: 0.026, flare: 0.028, grooves: [{ line: [[0.045, 0.1], [0.045, 0.34]], w: 0.0035, d: 0.009, both: true }] }); for (const z of [-0.09]) f.part(soft(0.05, 0.16, 0.05, 0.014), dark, 'calf_l', [c.x, c.y - 0.16, z]); K.boot({ mat: plate, second: dark, sole: dark, k: 1.16 }); f.mirror(k);
  // 펄스 소총
  const h = gripOf(f), at = (x: number, y: number, z: number): [number, number, number] => [h[0] + x, h[1] + y, h[2] + z];
  f.part(soft(0.066, 0.125, 0.46, 0.018), plate, 'hand_r', at(0, 0.06, 0.16)); f.part(soft(0.054, 0.09, 0.26, 0.016), dark, 'hand_r', at(0, 0.04, -0.18)); f.part(soft(0.06, 0.14, 0.05, 0.014), strap, 'hand_r', at(0, 0.02, -0.31)); f.part(soft(0.076, 0.05, 0.34, 0.012), dark, 'hand_r', at(0, 0.02, 0.34)); for (let i = 0; i < 5; i++) f.part(soft(0.082, 0.026, 0.014, 0.004), i % 2 ? dark : cyan, 'hand_r', at(0, 0.02, 0.24 + i * 0.05));
  f.part(turn([[0.024, 0], [0.024, 0.34], [0.036, 0.35], [0.036, 0.46], [0.02, 0.47], [0.02, 0.4]], 14).rotateX(PI / 2), dark, 'hand_r', at(0, 0.078, 0.38)); for (let i = 0; i < 3; i++) f.part(ring(0.03, 0.005, 20), cyan, 'hand_r', at(0, 0.078, 0.5 + i * 0.075)); f.part(ball(0.018, 0.018, 0.02, 12), cyan, 'hand_r', at(0, 0.078, 0.84));
  f.part(soft(0.05, 0.16, 0.075, 0.014), dark, 'hand_r', M(at(0, -0.055, 0.17), [0.22, 0, 0])); f.part(soft(0.054, 0.04, 0.02, 0.004), cyan, 'hand_r', M(at(0, -0.075, 0.212), [0.22, 0, 0])); f.part(turn([[0.02, 0], [0.026, 0.015], [0.026, 0.15], [0.02, 0.165]], 14).rotateX(PI / 2), dark, 'hand_r', at(0, 0.158, 0.04)); f.part(ball(0.018, 0.018, 0.006), cyan, 'hand_r', at(0, 0.158, 0.205)); f.part(soft(0.02, 0.03, 0.06, 0.006), dark, 'hand_r', at(0, 0.132, 0.11)); f.part(soft(0.07, 0.012, 0.18, 0.003), orange, 'hand_r', at(0, 0.095, 0.06)); void ramp;
}
const G: [number, number, number] = [-0.826, 1.418, -0.058], kick = (t: number, at = 0.14) => (t < at ? 0 : Math.exp(-(t - at) * 10) * Math.min(1, (t - at) / 0.025));
/** 종 모양 봉우리 (가운데 c · 너비 w) */
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
export const valkyrieMoves: Moves = {
  idle: 'idle', run: 'jog', stride: 2.7, lean: 0.1, grip: { at: [G[0], G[1] + 0.0, G[2] + 0.33], k: 0.97, palm: [-0.92, 0.38, 0] }, tip: [G[0], G[1] + 0.08, G[2] + 0.87], point: { idle: [0.92, -0.2, 0.42], run: [0.92, 0.12, 0.7] },
  attacks: [{ keys: [[0, 'jab', 0.02], [0.12, 'jab', 0.06], [0.3, 'jab', 0.05], [0.7, 'jab', 0.02]], hit: 0.14, two: 0.98, point: (t) => [1, 0.02 + (kick(t) + kick(t, 0.21) + kick(t, 0.28)) * 0.08, 0], sway: (t) => ({ fwd: -0.05 * (kick(t) + kick(t, 0.21) + kick(t, 0.28)), pitch: -0.03 * (kick(t) + kick(t, 0.21) + kick(t, 0.28)) }) }],
  casts: {
    // 펄스 수류탄: 무릎을 낮추고 총구를 치켜들어 세 발을 잇달아 쏘아 올린다. 쏠 때마다 어깨가 밀리고, 마지막 발 뒤에 총을 내리며 떨어지는 자리를 본다
    v07_pulseGrenadeField: { two: 0.98, keys: [[0, 'jab', 0.02], [0.18, 'jab', 0.06], [0.6, 'jab', 0.05], [1.0, 'idle', 0]], point: (t) => [1, 0.6 * ramp(0, 0.16, t) * ramp(1, 0.62, t) + (kick(t, 0.2) + kick(t, 0.34) + kick(t, 0.48)) * 0.16, 0], heat: () => 2,
      sway: (t) => { const k = kick(t, 0.2) + kick(t, 0.34) + kick(t, 0.48); return { fwd: -0.1 * k, pitch: 0.07 * hump(0.08, 0.07, t) - 0.07 * k, up: -0.02 * k }; },
      bend: (t) => { const k = kick(t, 0.2) + kick(t, 0.34) + kick(t, 0.48), aim = ramp(0, 0.16, t) * ramp(0.95, 0.6, t); return { spine_01: [-0.06 * aim, 0, 0], spine_03: [-0.1 * aim - 0.1 * k, 0.08 * k, 0], Head: [-0.16 * aim + 0.2 * ramp(0.6, 0.8, t) * ramp(1, 0.9, t), 0, 0], clavicle_r: [0, 0.12 * k, 0] }; } },
    // 궤도 레이저 사격: 총을 옆으로 내리고 왼팔을 하늘로 곧게 뻗어 신호를 올린 뒤, 고른 자리로 팔을 내리꽂아 가리킨 채 버틴다
    v07_orbitalLaser: { two: 0, keys: [[0, 'idle', 0], [0.26, 'spellIn', 0.3], [0.52, 'spellIn', 0.5], [0.66, 'spellShoot', 0.1], [1.0, 'spellShoot', 0.3], [1.35, 'idle', 0]], point: () => [0.5, -0.9, 0.5], heat: (t) => 1 + 1.6 * ramp(0.1, 0.4, t),
      sway: (t) => ({ pitch: -0.08 * ramp(0.08, 0.3, t) * ramp(0.64, 0.52, t) + 0.12 * ramp(0.54, 0.68, t) * ramp(1.3, 1, t), fwd: 0.08 * ramp(0.54, 0.68, t) * ramp(1.3, 1, t) }),
      bend: (t) => { const up = ramp(0.06, 0.3, t) * ramp(0.66, 0.54, t), dn = ramp(0.54, 0.68, t) * ramp(1.3, 1, t); return { spine_03: [-0.1 * up + 0.12 * dn, -0.2 * dn, 0], Head: [-0.35 * up + 0.05 * dn, 0, 0], upperarm_l: [-1.35 * up - 0.1 * dn, 0, 0.1 * up], lowerarm_l: [-0.5 * up, 0, 0] }; } },
    // 드랍포드 급습: 뛰어올라 포드에 실려 떨어지고, 닿는 순간 깊이 주저앉아 충격을 받아 낸 뒤 총을 겨누며 일어선다
    v07_podRaid: { whole: true, two: 0.8, keys: [[0, 'jumpUp', 0.5], [0.25, 'jumpAir', 0], [0.95, 'jumpAir', 0.4], [1.08, 'jumpLand', 0.12], [1.35, 'jumpLand', 0.35], [1.8, 'jumpLand', 1.1]], point: () => [1, -0.6, 0.3], heat: () => 2.4, sway: (t) => ({ up: -0.18 * ramp(1, 1.1, t) * ramp(1.7, 1.4, t) }),
      bend: (t) => { const air = ramp(0.2, 0.4, t) * ramp(1.06, 0.95, t), hit = ramp(1.02, 1.12, t) * ramp(1.65, 1.25, t); return { spine_01: [0.16 * hit, 0, 0], spine_03: [-0.08 * air + 0.22 * hit, 0, 0], Head: [0.2 * air + 0.25 * hit - 0.3 * hump(1.5, 0.12, t), 0, 0] }; } },
    // 전 중대 강하: 한쪽 무릎을 꿇어 자리를 잡고, 일어서며 왼팔을 머리 위로 크게 두 번 돌려 강하를 부른 뒤 앞으로 내리쳐 떨어뜨린다
    ult: { whole: true, two: 0, keys: [[0, 'kneel', 0.15], [0.3, 'kneel', 0.5], [0.5, 'kneel', 0.55], [0.85, 'idle', 0.4], [1.5, 'idle', 0.8], [1.68, 'spellShoot', 0.12], [2.0, 'spellShoot', 0.32], [2.4, 'idle', 0]], point: () => [0.5, -0.9, 0.5], heat: (t) => 1.6 + 1.6 * ramp(0.6, 1.5, t),
      sway: (t) => ({ pitch: -0.1 * ramp(0.7, 0.95, t) * ramp(1.66, 1.52, t) + 0.14 * ramp(1.54, 1.7, t) * ramp(2.3, 2, t), fwd: 0.1 * ramp(1.54, 1.7, t) * ramp(2.3, 2, t) }),
      bend: (t) => { const up = ramp(0.6, 0.92, t) * ramp(1.68, 1.54, t), a = (t - 0.9) * 19, dn = ramp(1.54, 1.7, t) * ramp(2.3, 2, t); return { spine_03: [-0.12 * up + 0.14 * dn, 0.1 * Math.sin(a) * up - 0.2 * dn, 0.06 * Math.cos(a) * up], Head: [-0.3 * up + 0.05 * dn, 0, 0], upperarm_l: [-1.9 * up + 0.3 * Math.cos(a) * up - 0.3 * dn, 0, (0.25 + 0.3 * Math.sin(a)) * up], lowerarm_l: [-0.3 * up + 0.3 * Math.cos(a) * up, 0, 0.3 * Math.sin(a) * up] }; } },
  },
  // 쓰러짐: 가슴을 맞고 한 걸음 밀리며 버티려다 뒤로 넘어간다. 고개가 늦게 따라 떨어진다
  death: { keys: [[0, 'hit', 0.08], [0.14, 'death', 0.3], [1.85, 'death', 2.4], [2.1, 'death', 2.4]], bend: (t) => ({ Head: [0.25 * hump(0.5, 0.2, t) - 0.2 * hump(1.0, 0.12, t), 0, 0], spine_03: [0.1 * hump(0.1, 0.08, t), 0, 0] }) },
};
