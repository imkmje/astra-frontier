/** 엑스마키나: 백자와 금으로 빚은 심판자. 눈금 새긴 시계 후광, 푸른 결정 날개 열두 깃, 빛의 창 */
import * as THREE from 'three';
import { ball, blade, M, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import { thrust } from './halvar';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function exma(f: Forge, m: Mats): void {
  const white = m({ color: 0xf2efe8, kind: 'steel', metal: 0.12, rough: 0.2, freq: 30, bump: 0.35, coat: 1 }), gold = m({ color: 0xe0ac55, kind: 'steel', metal: 1, rough: 0.22, freq: 80, bump: 0.6 }), mirror = m({ color: 0xc8ccd4, kind: 'steel', metal: 1, rough: 0.12, freq: 30, bump: 0.3 }), dark = m({ color: 0x23262e, kind: 'cloth', metal: 0.7, rough: 0.4, freq: 140 });
  const blue = m({ color: 0x5fb2ff, kind: 'glow', glow: 2.6 }), hot = m({ color: 0xdff0ff, kind: 'glow', glow: 2.6, pulse: 0.15 }), gem = m({ color: 0x9fc8f2, kind: 'stone', rough: 0.05, metal: 0.25, freq: 20, bump: 0.6, coat: 1, crack: { freq: 7, w: 0.035, color: 0x5ab4ff, glow: 1.8, spread: 0.6, dark: 0.9 } });
  const T = { w: 0.0085, h: 0.005, mat: gold }, P = { mat: white, trim: T }; f.suit(dark, dark); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, pec: 0.034, ridge: 0.02, th: 0.022, out: [[0, 0.52], [0.03, 0.56], [0.09, 0.6], [0.125, 0.58], [0.155, 0.48], [0.215, 0.38], [0.21, 0.3], [0.1, 0.25], [0, 0.15]], grooves: [{ line: [[0.02, 0.3], [0.1, 0.32], [0.16, 0.38], [0.15, 0.48]], w: 0.003, d: 0.006, mat: gold, both: true }] });
  const b = K.at('spine_03', [0, 0.045, 0.165]); f.part(turn([[0, 0.012], [0.022, 0.012], [0.03, 0.004], [0.034, 0]], 4).scale(1, 1, 1.5).rotateX(PI / 2), gold, 'spine_03', b); f.part(ball(0.014, 0.022, 0.012, 12), hot, 'spine_03', [b[0], b[1], b[2] + 0.012]);
  K.lames(4, { ...P, trim: { ...T, w: 0.0055 }, step: 0.04, h: 0.056, w: 0.17 }); K.spine(P); K.belt({ mat: gold, l: 0.045, h: 0.03, line: blue }); K.gorget(3, white, gold, 0.084, 0.05);
  // 투구: 거울 면갑과 뒤로 뻗은 귀날개
  const H = g.at('Head'); K.egg({ mat: mirror, bulge: (s, l) => 0.02 * Math.exp(-((s / 0.02) ** 2) - (((l - 0.11) / 0.07) ** 2)), grooves: [{ line: [[0, 0.21], [0.006, 0.17], [-0.005, 0.14], [0.003, 0.09]], w: 0.0035, d: 0.008, mat: hot }, { line: [[0.02, 0.165], [0.06, 0.18]], w: 0.004, d: 0.01, mat: blue, both: true }] }); const hx = f.shell([0, H.y - 0.02, H.z], [0, H.y + 0.28, H.z], 'Head', (t, l) => { const u = l / 0.3, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.45) / 0.58, 2.4)), 0.5); return r * (0.11 + 0.024 * Math.max(0, Math.cos(t)) ** 2 + 0.02 * Math.max(0, -Math.cos(t))); }, 0.115), Q = PI * 0.115;
  f.plate({ on: hx, mat: white, th: 0.01, gap: 0.004, bone: 'Head', trim: T, cell: 0.018, out: [[-Q, 0.02], [-0.16, 0.02], [-0.11, 0.09], [-0.085, 0.19], [0, 0.155], [0.085, 0.19], [0.11, 0.09], [0.16, 0.02], [Q, 0.02], [Q, 0.298], [-Q, 0.298]] });
  f.part(ball(0.05, 0.016, 0.06), white, 'Head', [0, H.y + 0.272, H.z - 0.006]);
  // 시계 후광
  const hy = H.y + 0.14, hz = -0.15; f.part(ring(0.26, 0.007, 72), gold, 'Head', [0, hy, hz]); f.part(ring(0.215, 0.005, 72), gold, 'Head', [0, hy, hz]); f.part(ring(0.238, 0.007, 60, PI * 1.5).rotateZ(-PI * 0.25), blue, 'Head', [0, hy, hz]); for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2, big = i % 9 === 0; f.part(soft(big ? 0.016 : 0.006, big ? 0.07 : 0.028, 0.012, 0.002, 1), gold, 'Head', M([Math.sin(a) * (big ? 0.262 : 0.27), hy + Math.cos(a) * (big ? 0.262 : 0.27), hz], [0, 0, -a])); } f.part(spike([[0, hy + 0.27, hz], [0, hy + 0.32, hz], [0, hy + 0.385, hz]], 0.017, 0.5, 6), gold, 'Head');
  for (const [a, L] of [[0.7, 0.17], [-1.9, 0.12]]) f.part(soft(0.008, L, 0.006, 0.002, 1), hot, 'Head', M([Math.sin(a) * L / 2, hy + Math.cos(a) * L / 2, hz - 0.004], [0, 0, -a]));
  const k = f.mark(); f.part(spike([[0.1, H.y + 0.14, 0.0], [0.155, H.y + 0.22, -0.06], [0.17, H.y + 0.33, -0.14]], 0.034, 0.3, 12), white, 'Head'); f.part(spike([[0.1, H.y + 0.11, 0.02], [0.15, H.y + 0.16, -0.06], [0.175, H.y + 0.23, -0.15]], 0.02, 0.35, 10), gold, 'Head');
  // 결정 날개: 등에서 부챗살로 여섯 깃 (어깨뼈에 달아 떠 있는 동안 젓는다)
  f.part(sweep([[0.05, 1.36, -0.14], [0.13, 1.42, -0.22], [0.2, 1.47, -0.25]], [[0.03, 0.026], [0.026, 0.022], [0.034, 0.028]], { seg: 10 }), gold, 'clavicle_l'); for (let i = 0; i < 6; i++) { const a = 1.18 - i * 0.36, L = 0.95 - Math.abs(i - 1.2) * 0.12, q = blade([[0, 0.012, 0.01], [L * 0.14, 0.05, 0.014], [L * 0.62, 0.062, 0.011], [L * 0.86, 0.036, 0.007], [L, 0.001, 0.001]], 0.22), d = new THREE.Vector3(Math.cos(a), Math.sin(a), -0.42).normalize(), Z = d, Y = new THREE.Vector3(0.35, 0, 1).addScaledVector(d, -new THREE.Vector3(0.35, 0, 1).dot(d)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z); q.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(0.2 + 0.03 * Math.cos(a), 1.47 + 0.04 * Math.sin(a), -0.25)); f.part(q, gem, 'clavicle_l'); f.part(sweep([[0.2, 1.47, -0.25], [0.2 + d.x * L * 0.5, 1.47 + d.y * L * 0.5, -0.25 + d.z * L * 0.5], [0.2 + d.x * L * 0.94, 1.47 + d.y * L * 0.94, -0.25 + d.z * L * 0.94]], [[0.004, 0.016], [0.004, 0.014], [0.001, 0.002]], { seg: 6 }), hot, 'clavicle_l'); }
  K.shoulder(3, { ...P, size: 1.12, puff: 0.05 }); const a = g.at('upperarm_l'); f.part(spike([[a.x - 0.02, a.y + 0.09, a.z + 0.01], [a.x + 0.09, a.y + 0.15, a.z], [a.x + 0.2, a.y + 0.27, a.z - 0.03], [a.x + 0.25, a.y + 0.4, a.z - 0.06]], 0.06, 0.34, 18), white, 'upperarm_l'); f.part(sweep([[a.x + 0.0, a.y + 0.135, a.z + 0.01], [a.x + 0.09, a.y + 0.19, a.z], [a.x + 0.19, a.y + 0.3, a.z - 0.03], [a.x + 0.25, a.y + 0.405, a.z - 0.06]], [[0.007, 0.01], [0.006, 0.008], [0.002, 0.002]], { seg: 16 }), gold, 'upperarm_l');
  K.upperArm({ ...P, trim: { ...T, w: 0.006 } }); K.elbow({ mat: gold, r: 0.05 }); K.forearm({ ...P, flare: 0.034, grooves: [{ line: [[0, 0.05], [0, 0.22]], w: 0.0035, d: 0.006, mat: blue }] }); K.hand({ mat: white, knuckle: gold, k: 0.92 });
  K.tasset({ ...P, at: [0.01, -0.09, -0.19], n: 2, len: 0.28, w: 0.055 }); K.cuisse({ ...P }); K.knee({ ...P, mat: gold, r: 0.052 }); const c = g.at('calf_l'); f.part(spike([[c.x, c.y, 0.07], [c.x, c.y + 0.06, 0.1], [c.x, c.y + 0.14, 0.1]], 0.03, 0.45, 8), white, 'calf_l'); K.greave({ ...P, flare: 0.022, grooves: [{ line: [[0, 0.08], [0, 0.34]], w: 0.0035, d: 0.006, mat: gold }] }); K.boot({ mat: white, second: gold, sole: gold, k: 0.96 }); f.part(spike([[c.x, 0.03, 0.17], [c.x, 0.035, 0.22], [c.x, 0.045, 0.265]], 0.03, 0.6, 8), gold, 'ball_l'); f.mirror(k);
  // 빛의 창
  const h = gripOf(f); f.part(turn([[0.012, -0.9], [0.015, -0.3], [0.015, 0.5], [0.014, 1]], 12).rotateX(PI / 2), white, 'hand_r', h); for (const z of [-0.86, -0.3, -0.1, 0.2, 0.5, 0.92]) f.part(turn([[0.016, -0.02], [0.023, -0.01], [0.019, 0], [0.023, 0.01], [0.016, 0.02]], 12).rotateX(PI / 2), gold, 'hand_r', [h[0], h[1], h[2] + z]); f.part(spike([[0, 0, -0.9], [0, 0, -0.98], [0, 0, -1.08]], 0.02, 1, 6), gold, 'hand_r', h);
  f.part(blade([[1, 0.018, 0.014], [1.08, 0.055, 0.016], [1.16, 0.05, 0.015], [1.45, 0.036, 0.01], [1.62, 0.001, 0.001]], 0.3), mirror, 'hand_r', h); for (const s of [1, -1]) { f.part(sweep([[s * 0.056, 0, 1.085], [s * 0.048, 0, 1.25], [s * 0.034, 0, 1.46], [0, 0, 1.625]], [[0.003, 0.005], [0.003, 0.004]], { seg: 14, up: [0, 1, 0] }), hot, 'hand_r', h); f.part(spike([[s * 0.012, 0, 0.98], [s * 0.085, 0, 1.0], [s * 0.125, 0, 1.09], [s * 0.1, 0, 1.18]], 0.014, 0.7, 12), gold, 'hand_r', h); } f.part(ball(0.022, 0.022, 0.03, 12), hot, 'hand_r', [h[0], h[1], h[2] + 1.02]); void ramp;
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
type P3 = [number, number, number];
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 제네시스의 박: 0.6초마다 빛기둥이 내린다 */
const beat = (t: number) => { const u = ((t / 0.6) % 1 + 1) % 1; return t < 0.5 ? 0 : Math.exp(-u * 5) * Math.min(1, u / 0.06); };
/** 날개(어깨뼈에 달렸다)만 움직이고 팔은 제자리에: up 치켜듦(+) · 처짐(-), fwd 앞으로 감쌈(+) · 뒤로 젖힘(-) */
const wings = (up: number, fwd: number): Record<string, P3> => ({ clavicle_l: [0, -fwd, up], upperarm_l: [0, fwd, -up], clavicle_r: [0, fwd, -up], upperarm_r: [0, -fwd, up] });
export const exmaMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'idle', stride: 9, lean: 0.4, hover: 0.22, wing: 0.3, grip: { at: [G[0], G[1], G[2] + 0.38], k: 0.8 }, point: { idle: [0.95, 0.9, 0.3], run: [0.95, 0.12, 0.35] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 1.02], b: [G[0], G[1], G[2] + 1.61], color: 0x7fc4ff }],
  attacks: thrust(1),
  casts: {
    // 판결: 창을 하늘로 치켜들며 날개를 펴고 몸을 젖혔다가(예비) 고른 자리를 창끝으로 내리가리킨다(0.4초쯤 빛의 칼이 떨어진다). 가리킨 채 버틴 뒤 거둔다
    exm_verdict: { two: 0, keys: [[0, 'swordIdle', 0], [0.2, 'chop', 0.02], [0.3, 'chop', 0.08], [0.42, 'chop', 0.36], [0.74, 'chop', 0.42], [1.15, 'swordIdle', 0.6]], point: (t) => [1, t < 0.32 ? 1.45 : -0.3, 0], heat: (t) => 1.4 + 1.4 * hump(0.05, 0.3, 0.6, 1.1, t), trail: [[0.3, 0.46]],
      bend: (t) => { const up = hump(0, 0.22, 0.3, 0.4, t), dn = hump(0.32, 0.42, 0.74, 1.05, t); return { spine_02: [-0.14 * up + 0.16 * dn, 0.2 * up - 0.16 * dn, 0], spine_03: [-0.12 * up + 0.12 * dn, 0.14 * up - 0.12 * dn, 0], neck_01: [-0.2 * up + 0.1 * dn, -0.3 * up + 0.2 * dn, 0], ...wings(0.5 * up - 0.3 * dn, 0.3 * dn), upperarm_l: [0.3 * up, 0, 0.35 * up - 0.3 * dn - (0.5 * up - 0.3 * dn)] }; },
      sway: (t) => ({ up: 0.14 * hump(0, 0.26, 0.32, 0.5, t) - 0.05 * hump(0.36, 0.44, 0.5, 0.9, t), pitch: -0.1 * hump(0, 0.22, 0.3, 0.4, t) + 0.12 * hump(0.32, 0.42, 0.7, 1.05, t), fwd: 0.08 * hump(0.32, 0.42, 0.7, 1.05, t) }) },
    // 두 갈래 창: 날개를 접으며 창을 당겼다가(예비) 짧게 한 번, 되당겨 온몸을 실어 깊게 한 번 찌른다. 찌를 때마다 날개가 뒤로 젖혀진다
    exm_lance: { two: 0.9, keys: [[0, 'cross', 0.02], [0.1, 'cross', 0.1], [0.17, 'cross', 0.36], [0.25, 'cross', 0.42], [0.35, 'cross', 0.12], [0.43, 'cross', 0.38], [0.66, 'cross', 0.46], [1.05, 'cross', 1]], point: (t) => [1, t < 0.3 ? 0.04 : -0.04, 0], trail: [[0.1, 0.24], [0.36, 0.54]], heat: (t) => 1.6 + 1.5 * hump(0.06, 0.17, 0.22, 0.34, t) + 2 * hump(0.34, 0.43, 0.56, 0.9, t),
      bend: (t) => { const a = hump(0, 0.09, 0.1, 0.17, t) + hump(0.24, 0.34, 0.36, 0.43, t), b = hump(0.1, 0.17, 0.2, 0.3, t), c = hump(0.36, 0.43, 0.62, 0.98, t); return { spine_02: [0.05 * b + 0.1 * c, 0.24 * a - 0.14 * b - 0.24 * c, 0], spine_03: [0.04 * b + 0.07 * c, 0.16 * a - 0.1 * b - 0.18 * c, 0], neck_01: [-0.06 * c, -0.2 * a + 0.16 * b + 0.26 * c, 0], ...wings(0.16 * a + 0.1 * c, 0.3 * a - 0.34 * b - 0.5 * c) }; },
      sway: (t) => ({ fwd: -0.1 * hump(0, 0.09, 0.1, 0.17, t) + 0.16 * hump(0.1, 0.17, 0.2, 0.32, t) - 0.08 * hump(0.26, 0.34, 0.35, 0.42, t) + 0.34 * hump(0.36, 0.43, 0.62, 1, t), pitch: 0.06 * hump(0.1, 0.17, 0.22, 0.32, t) + 0.12 * hump(0.36, 0.43, 0.62, 1, t) }) },
    // 강림: 날개를 치켜 솟구쳤다가 창끝을 아래로 꽂으며 내리꽂히고, 날개를 접어 충격을 받은 뒤 천천히 편다
    mech_exmachina: { whole: true, two: 0.6, keys: [[0, 'jumpUp', 0.5], [0.3, 'jumpAir', 0], [0.5, 'jumpLand', 0.1], [0.85, 'jumpLand', 0.3], [1.35, 'jumpLand', 1.1]], point: (t) => [1, t < 0.3 ? 0.8 : -1.3, 0], trail: [[0.2, 0.6]], heat: () => 2.4,
      bend: (t) => { const rise = hump(0, 0.2, 0.3, 0.46, t), hit = hump(0.4, 0.52, 0.8, 1.3, t); return { neck_01: [-0.15 * rise + 0.2 * hit, 0, 0], ...wings(0.6 * rise - 0.35 * hit, -0.2 * rise + 0.45 * hit) }; },
      sway: (t) => ({ up: -0.2 * ramp(0.4, 0.5, t) * ramp(1.3, 1, t) }) },
    // 제네시스: 날개를 활짝 펴고 떠올라 창을 치켜든다. 빛기둥이 내릴 때마다(0.6초 간격) 날개를 치고 몸이 솟았다 가라앉는다
    ult: { whole: true, two: 0, keys: [[0, 'jumpUp', 0.5], [0.5, 'spellIdle', 0], [3.3, 'spellIdle', 2], [3.8, 'swordIdle', 0]], point: () => [1, 1.4, 0], heat: (t) => 2.2 + 1.2 * beat(t),
      bend: (t) => { const on = hump(0.1, 0.6, 3.3, 3.75, t), b = beat(t) * on; return { spine_02: [-0.12 * on - 0.05 * b, 0, 0], spine_03: [-0.12 * on - 0.05 * b, 0, 0], neck_01: [-0.25 * on, 0, 0], ...wings(0.45 * on + 0.3 * b, -0.15 * on + 0.2 * b), upperarm_l: [0, 0, -0.5 * on - (0.45 * on + 0.3 * b)], thigh_l: [-0.25 * on, 0, 0], calf_l: [0.5 * on, 0, 0], foot_r: [0.4 * on, 0, 0], foot_l: [0.4 * on, 0, 0] }; },
      sway: (t) => ({ up: 0.7 * ramp(0, 0.6, t) * ramp(3.8, 3.3, t) + 0.07 * beat(t) * hump(0.4, 0.6, 3.3, 3.6, t), pitch: -0.14 * ramp(0.2, 0.7, t) * ramp(3.7, 3.2, t), yaw: 0.5 * ramp(0.5, 3.3, t) * ramp(3.8, 3.3, t) }) },
  },
  // 쓰러짐: 빛이 꺼지며 떠 있던 몸이 내려앉아 무릎을 꿇고, 날개가 한 깃씩 힘을 잃고 처지고, 고개가 떨어진 뒤 옆으로 기운다
  death: { keys: [[0, 'hit', 0.08], [0.2, 'hit', 0.25], [0.55, 'kneel', 0.3], [1, 'kneel', 0.62], [2.1, 'kneel', 0.72]],
    bend: (t) => { const jolt = hump(0, 0.08, 0.15, 0.4, t), droop = ramp(0.3, 1.25, t), late = ramp(0.6, 1.5, t), bow = ramp(0.8, 1.4, t), tip = ramp(1.1, 1.7, t); return { spine_01: [0, 0, 0.14 * tip], spine_02: [-0.12 * jolt + 0.14 * bow, 0, 0.14 * tip], spine_03: [-0.1 * jolt + 0.14 * bow, -0.1 * tip, 0.1 * tip], neck_01: [-0.2 * jolt + 0.5 * bow, 0, 0.2 * tip], clavicle_l: [0, 0.25 * droop, -0.75 * droop], upperarm_l: [0, -0.25 * droop, 0.75 * droop], clavicle_r: [0, -0.2 * late, 0.7 * late], upperarm_r: [0.2 * bow, 0.2 * late, -0.7 * late + 0.15 * bow] }; },
    sway: (t) => ({ up: -0.03 * hump(0.95, 1.05, 1.1, 1.4, t), fwd: -0.08 * ramp(0, 0.25, t) }), heat: (t) => 0.1 + 1.5 * ramp(0.9, 0.1, t) },
  clothLooks: [{ color: 0xe8e2d4, kind: 'cloth', rough: 0.7, freq: 150, bump: 0.9 }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.82, rows: 8, flare: 1.7, stiff: 0.1, wind: 1, drop: [0, -1, -0.12], top: [[-0.13, 0.98, -0.08], [-0.078, 0.985, -0.12], [-0.026, 0.985, -0.135], [0.026, 0.985, -0.135], [0.078, 0.985, -0.12], [0.13, 0.98, -0.08]] }, { bone: 'pelvis', look: 0, len: 0.6, rows: 6, flare: 1.1, stiff: 0.2, wind: 0.7, drop: [0, -1, 0.06], hem: (u) => 1 - 0.3 * Math.abs(u - 0.5) * 2, top: [[-0.055, 0.96, 0.14], [-0.018, 0.955, 0.152], [0.018, 0.955, 0.152], [0.055, 0.96, 0.14]] }],
};
