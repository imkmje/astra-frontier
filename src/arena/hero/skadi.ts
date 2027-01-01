/** 스카디: 설원의 사냥꾼. 흰 눈 갑옷에 털깃 두건, 굵게 땋은 흰 머리, 눈썹 아래의 푸른 줄무늬, 얼음 날을 단 석궁 */
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI, tuft } from './kit';
import type { Mats } from './velo';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

export function skadi(f: Forge, m: Mats): void {
  const white = m({ color: 0xdfe6ec, kind: 'steel', metal: 0.25, rough: 0.42, freq: 46, bump: 1.1 }), steel = m({ color: 0x4a5663, kind: 'steel', metal: 0.75, rough: 0.4, freq: 60 }), under = m({ color: 0x1e2833, kind: 'cloth', metal: 0.2, rough: 0.75, freq: 150 }), navy = m({ color: 0x24374c, kind: 'cloth', rough: 0.95, freq: 320, bump: 1.2 });
  const fur = m({ color: 0xe4eaef, kind: 'steel', metal: 0, rough: 1, freq: 40, bump: 0.4 }), hair = m({ color: 0xe9eaea, kind: 'steel', metal: 0, rough: 0.55, freq: 90, bump: 1.4 }), skin = m({ color: 0xe2c2b2, kind: 'stone', rough: 0.55, freq: 30, bump: 0.15 }), blue = m({ color: 0x5fe0ff, kind: 'glow', glow: 3 }), paint = m({ color: 0x2c5f9e, kind: 'steel', metal: 0, rough: 0.7, freq: 40 }), visor = m({ color: 0x14384a, kind: 'steel', metal: 0.85, rough: 0.08, freq: 20, bump: 0.1, coat: 1 });
  const ice = m({ color: 0xa9e6ff, kind: 'stone', rough: 0.08, metal: 0.2, freq: 22, bump: 0.7, coat: 1, crack: { freq: 7, w: 0.03, color: 0x7fe6ff, glow: 1.8, spread: 0.6, dark: 0.9 } });
  const T = { w: 0.007, h: 0.003, mat: steel }, P = { mat: white, trim: T, hard: true }; f.suit(under, under); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, pec: 0.03, th: 0.022, grooves: [{ line: [[0.03, 0.54], [0.06, 0.42], [0.16, 0.36]], w: 0.003, d: 0.008, both: true }, { line: [[0.1, 0.52], [0.14, 0.47]], w: 0.006, d: 0.007, mat: blue, both: true }] });
  K.lames(3, { ...P, mat: steel, trim: { w: 0.005, mat: white }, step: 0.045, h: 0.06, w: 0.16 }); K.spine(P); K.belt({ mat: navy, l: 0.035, h: 0.045 }); f.part(soft(0.06, 0.05, 0.02, 0.008), steel, 'pelvis', [0, g.at('pelvis').y + 0.045, 0.14]);
  for (const x of [0.1, 0.16]) f.part(soft(0.05, 0.075, 0.045, 0.012), navy, 'pelvis', [x, g.at('pelvis').y + 0.01, 0.09 - (x - 0.1) * 0.8]);
  // 목깃: 입까지 올라온 마스크와 푸른 불빛
  K.gorget(3, white, steel, 0.09, 0.05); const n = g.at('neck_01'), H = g.at('Head'); for (const s of [1, -1]) f.part(soft(0.026, 0.01, 0.012, 0.003), blue, 'neck_01', M([s * 0.055, n.y + 0.03, n.z + 0.085], [0, s * 0.55, 0]));
  // 얼굴: 뺨의 푸른 줄무늬 위로 설원 고글, 입과 코를 덮은 흰 가리개
  const e = (grow: number) => (t: number, l: number) => { const u = l / 0.315, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.52) / 0.5, 2.5)), 0.5), c = Math.cos(t), q = Math.max(0, c); return r * (0.09 + 0.034 * q * q + 0.018 * Math.max(0, -c)) * (u < 0.4 ? 0.8 + 0.2 * ramp(0, 0.4, u) : 1) + grow; };
  K.egg({ mat: skin, grow: -0.006, chin: 0.7, cell: 0.012, grooves: [{ line: [[0.05, 0.118], [0.075, 0.11], [0.098, 0.118]], w: 0.0035, d: 0.0004, mat: paint, both: true }, { line: [[0.055, 0.104], [0.075, 0.097], [0.094, 0.103]], w: 0.003, d: 0.0004, mat: paint, both: true }] });
  const face = f.shell([0, H.y - 0.048, H.z + 0.003], [0, H.y + 0.267, H.z + 0.003], 'Head', e(0.004), 0.115);
  f.plate({ on: face, mat: white, th: 0.01, gap: 0.002, cell: 0.013, crease: 1, trim: { w: 0.005, h: 0.002, mat: steel }, bulge: (s) => 0.014 * Math.exp(-((s / 0.018) ** 2)), out: [[-0.09, 0.06], [-0.055, 0.105], [-0.018, 0.135], [0, 0.138], [0.018, 0.135], [0.055, 0.105], [0.09, 0.06], [0.07, 0.02], [0, 0.014], [-0.07, 0.02]], grooves: [{ line: [[0.02, 0.07], [0.05, 0.06]], w: 0.002, d: 0.004, both: true }, { line: [[0.022, 0.054], [0.048, 0.045]], w: 0.002, d: 0.004, both: true }] });
  f.plate({ on: face, mat: visor, th: 0.016, gap: 0.004, cell: 0.012, crease: 1, trim: { w: 0.008, h: 0.004, mat: steel }, out: [[-0.112, 0.148], [-0.075, 0.13], [-0.03, 0.134], [0, 0.147], [0.03, 0.134], [0.075, 0.13], [0.112, 0.148], [0.112, 0.174], [0.06, 0.188], [0, 0.182], [-0.06, 0.188], [-0.112, 0.174]], grooves: [{ line: [[0.03, 0.159], [0.095, 0.162]], w: 0.0045, d: 0.003, mat: blue, both: true }] });
  // 머리카락: 이마에서 뒤로 넘긴 결과 왼쪽 어깨로 내린 굵은 땋은 머리
  const cap = f.shell([0, H.y - 0.048, H.z - 0.004], [0, H.y + 0.272, H.z - 0.004], 'Head', e(0.008), 0.115), Q = PI * 0.115;
  f.plate({ on: cap, mat: hair, th: 0.01, gap: 0.002, cell: 0.014, crease: 1.2, bulge: (s, l) => 0.006 * Math.abs(Math.sin(s * 62 + l * 9)), out: [[-Q, 0.05], [-0.15, 0.06], [-0.128, 0.12], [-0.112, 0.2], [-0.06, 0.238], [0, 0.226], [0.06, 0.238], [0.112, 0.2], [0.128, 0.12], [0.15, 0.06], [Q, 0.05], [Q, 0.317], [-Q, 0.317]] }); f.part(ball(0.05, 0.02, 0.055), hair, 'Head', [0, H.y + 0.264, H.z - 0.004]);
  for (let i = 0; i < 13; i++) { const a = -1.3 + i * 0.217, x = Math.sin(a) * 0.118, fz = Math.cos(a) * 0.112, d = Math.abs(a) * 0.024; f.part(sweep([[x * 0.94, H.y + 0.186 - d, H.z + fz], [x * 0.98, H.y + 0.257 - d * 1.5, H.z + fz * 0.6], [x * 0.9, H.y + 0.284 - d * 1.6, H.z - 0.03], [x * 0.7, H.y + 0.2, H.z - 0.142], [x * 0.4, H.y + 0.1, H.z - 0.15]], [[0.007, 0.006], [0.017, 0.012], [0.02, 0.013], [0.017, 0.013], [0.012, 0.012]], { seg: 16 }), hair, 'Head'); }
  f.part(ring(0.036, 0.022, 26, PI * 2, 10), hair, 'Head', M([0, H.y + 0.13, H.z - 0.155], [0.1, 0, 0])); f.part(ring(0.02, 0.017, 20, PI * 2, 8), hair, 'Head', M([0, H.y + 0.13, H.z - 0.175], [-0.1, 0.1, 0])); f.part(ball(0.016), steel, 'Head', [0, H.y + 0.13, H.z - 0.19]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) f.part(sweep([[s * (0.1 - i * 0.002), H.y + 0.17 - i * 0.01, H.z + 0.06 - i * 0.03], [s * (0.122 + i * 0.003), H.y + 0.09, H.z + 0.045 - i * 0.034], [s * 0.102, H.y - 0.02 - i * 0.025, H.z + 0.035 - i * 0.03]], [[0.009, 0.007], [0.014, 0.009], [0.003, 0.003]], { seg: 10 }), hair, 'Head');
  for (let i = 0; i < 12; i++) { const t = i / 11, x = 0.075 + 0.055 * Math.sin(t * 2.2), y = n.y + 0.035 - t * 0.36, z = 0.03 + 0.155 * ramp(0, 0.4, t), r = 0.031 - 0.011 * t, w = i % 2 ? 1 : -1; f.part(ball(r * 0.78, r * 1.08, r * 0.72, 12), hair, 'spine_03', M([x + w * r * 0.36, y, z], [0, 0, w * 0.55])); } f.part(ring(0.02, 0.006, 16).rotateX(PI / 2), steel, 'spine_03', [0.122, n.y - 0.335, 0.186]); f.part(tuft(40, (_i, r) => ({ p: [0.122 + (r() - 0.5) * 0.02, n.y - 0.34, 0.186 + (r() - 0.5) * 0.015], d: [(r() - 0.5) * 0.4, -1, 0.1], len: 0.06, r: 0.004 }), 5), hair, 'spine_03');
  // 뒤로 젖힌 두건과 털깃
  for (let i = 0; i < 3; i++) f.part(sweep([[0.17 - i * 0.012, n.y - 0.035, 0.06], [0.16, n.y + 0.02 + i * 0.012, -0.07 - i * 0.014], [0, n.y + 0.055 + i * 0.012, -0.15 - i * 0.02], [-0.16, n.y + 0.02 + i * 0.012, -0.07 - i * 0.014], [-0.17 + i * 0.012, n.y - 0.035, 0.06]], [[0.018, 0.02], [0.036, 0.03], [0.05, 0.042], [0.036, 0.03], [0.018, 0.02]], { seg: 24 }), navy, 'spine_03');
  f.part(tuft(900, (_i, r) => { const a = r() * PI * 1.62 - PI * 0.31, q = 0.165 + (r() - 0.5) * 0.05; return { p: [Math.cos(a) * q * 1.08, n.y - 0.005 + 0.05 * Math.max(0, Math.sin(a)) + (r() - 0.5) * 0.045, -Math.sin(a) * q * 0.88 + 0.01], d: [Math.cos(a), 0.45 + r() * 0.5, -Math.sin(a)], len: 0.03 + r() * 0.035, r: 0.009 }; }, 21), fur, 'spine_03');
  const k = f.mark(); K.shoulder(3, { ...P, size: 1.08, puff: 0.05, grooves: (i) => i ? [] : [{ line: [[-0.05, 0.06], [0.05, 0.06]], w: 0.005, d: 0.006, mat: blue }] }); const a = g.at('upperarm_l'); f.part(tuft(120, (_i, r) => { const q = r() * PI * 2; return { p: [a.x + 0.13 + r() * 0.012, a.y + Math.cos(q) * 0.066, a.z + Math.sin(q) * 0.07], d: [0.7, Math.cos(q), Math.sin(q)], len: 0.04 + r() * 0.02, r: 0.007 }; }, 9), fur, 'upperarm_l');
  K.elbow({ mat: steel, r: 0.05 }); K.forearm({ ...P, flare: 0.022, grooves: [{ line: [[0, 0.07], [0, 0.19]], w: 0.0045, d: 0.006, mat: blue }] }); K.hand({ mat: steel, knuckle: white, k: 0.92 });
  K.tasset({ ...P, n: 2, len: 0.22, at: [0.02, -0.1] }); K.cuisse(P); K.knee({ mat: white, trim: { w: 0, mat: steel }, r: 0.052 }); K.greave({ ...P, flare: 0.018, grooves: [{ line: [[0, 0.12], [0, 0.3]], w: 0.004, d: 0.006, mat: blue }] }); const c = g.at('calf_l'); f.part(tuft(150, (_i, r) => { const q = r() * PI * 2; return { p: [c.x + Math.cos(q) * 0.068, c.y - 0.06 + r() * 0.025, 0.004 + Math.sin(q) * 0.068], d: [Math.cos(q), 0.2, Math.sin(q)], len: 0.036 + r() * 0.025, r: 0.0075 }; }, 33), fur, 'calf_l'); K.boot({ mat: steel, second: white, sole: under }); f.mirror(k);
  // 등: 얼음 화살통
  f.part(turn([[0.05, -0.2], [0.058, -0.19], [0.058, 0.15], [0.066, 0.16], [0.066, 0.185], [0.05, 0.185]], 16), navy, 'spine_03', M([-0.09, 1.27, -0.2], [0.1, 0, -0.45])); for (let i = 0; i < 5; i++) { const q = i * 1.256, x = -0.02 + Math.cos(q) * 0.026, z = -0.2 + Math.sin(q) * 0.026; f.part(spike([[x, 1.42, z], [x + 0.05, 1.53, z], [x + 0.085 + i * 0.004, 1.61 + (i % 2) * 0.025, z]], 0.014, 0.5, 6), ice, 'spine_03'); }
  // 석궁: 활은 얼음 날, 가운데 빛나는 화살
  const h = gripOf(f), at = (x: number, y: number, z: number): [number, number, number] => [h[0] + x, h[1] + y, h[2] + z];
  f.part(soft(0.05, 0.075, 0.62, 0.016), white, 'hand_r', at(0, 0.05, 0.12)); f.part(soft(0.056, 0.03, 0.5, 0.008), steel, 'hand_r', at(0, 0.03, 0.14)); f.part(soft(0.042, 0.11, 0.17, 0.018), steel, 'hand_r', M(at(0, 0.015, -0.24), [0.14, 0, 0])); f.part(soft(0.04, 0.11, 0.05, 0.012), steel, 'hand_r', M(at(0, -0.035, 0.22), [0.25, 0, 0])); f.part(turn([[0.018, 0], [0.024, 0.02], [0.024, 0.14], [0.018, 0.16]], 12).rotateX(PI / 2), steel, 'hand_r', at(0, 0.13, 0)); f.part(ball(0.015), blue, 'hand_r', at(0, 0.13, 0.16));
  for (const s of [1, -1]) { f.part(sweep([[0, 0.055, 0.42], [s * 0.13, 0.06, 0.46], [s * 0.27, 0.065, 0.4], [s * 0.35, 0.07, 0.27]], [[0.03, 0.02], [0.026, 0.018], [0.018, 0.013], [0.008, 0.008]], { seg: 18, up: [0, 1, 0] }), white, 'hand_r', at(0, 0, 0)); f.part(spike([[s * 0.1, 0.06, 0.465], [s * 0.21, 0.066, 0.55], [s * 0.36, 0.07, 0.5], [s * 0.45, 0.07, 0.36]], 0.038, 0.34, 10), ice, 'hand_r', at(0, 0, 0)); }
  // 시위와 화살은 굽지 않고 따로 달아 움직인다 (bowGear)
  BOW.h = h; BOW.inv = f.fig.inv[f.fig.id('hand_r')].clone();
}
type P3 = [number, number, number];
const G: P3 = [-0.826, 1.418, -0.058], kick = (t: number, at = 0.16) => (t < at ? 0 : Math.exp(-(t - at) * 9) * Math.min(1, (t - at) / 0.03));
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);

/* ───────────── 석궁의 시위와 화살: 쏘면 시위가 앞으로 튕겨 떨고 화살이 사라지며, 다시 당기면 걸리고 새 얼음 화살이 맺힌다 ───────────── */
const BOW: { h: P3; inv?: THREE.Matrix4 } = { h: G };
/** 동작마다: 쏘는 때들과 마지막에 시위를 다시 거는 구간 */
const SHOTS = new Map<Act, { at: number[]; cock: [number, number] }>();
const shots = (a: Act, at: number[], cock: [number, number]): Act => { SHOTS.set(a, { at, cock }); return a; };
const UNIT = new THREE.CylinderGeometry(1, 1, 1, 6), TIP = new THREE.ConeGeometry(1, 1, 6), UP = new THREE.Vector3(0, 1, 0);
function bowGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const hand = doll.bones[fig.id('hand_r')], inv = BOW.inv ?? fig.inv[fig.id('hand_r')], L = (x: number, y: number, z: number) => new THREE.Vector3(BOW.h[0] + x, BOW.h[1] + y, BOW.h[2] + z).applyMatrix4(inv);
  const tips = [L(0.345, 0.07, 0.275), L(-0.345, 0.07, 0.275)], rest = L(0, 0.084, 0.262), full = L(0, 0.094, 0.02), fwd = L(0, 0.094, 1.02).sub(full).normalize(), nock = new THREE.Vector3(), d = new THREE.Vector3();
  const blue = new THREE.MeshBasicMaterial({ color: 0x8fd6ff }), ice = new THREE.MeshBasicMaterial({ color: 0xe4f6ff }), box = new THREE.Group(), str = [0, 1].map(() => new THREE.Mesh(UNIT, blue)), shaft = new THREE.Mesh(UNIT, blue), head = new THREE.Mesh(TIP, ice);
  box.add(...str, shaft, head); hand.add(box); shaft.quaternion.setFromUnitVectors(UP, fwd); head.quaternion.copy(shaft.quaternion);
  let c = 1, g = 1;
  return (act, t, dead, dt) => {
    const S = act && SHOTS.get(act); let goal = 1, grow = 1, wob = 0;
    if (S) { const [a, b] = S.cock, n = S.at.length; let last = -1; for (let i = 0; i < n; i++) if (t >= S.at[i]) last = i;
      if (last >= 0) { const r = S.at[last], nx = S.at[last + 1]; wob = Math.exp(-(t - r) * 15) * Math.cos((t - r) * 80) * 0.028;
        // 연달아 쏠 때는 다음 발 직전에 저절로 걸린다
        if (nx !== undefined) { goal = ramp(r + (nx - r) * 0.45, nx - 0.012, t); grow = goal; } else { goal = ramp(a, b, t); grow = ramp(b - 0.06, b + 0.12, t); } } }
    // 놓을 때는 단번에, 걸 때는 부드럽게
    c = goal < c ? goal : c + (goal - c) * (dt > 0 ? 1 - Math.exp(-dt * 30) : 1); g = grow < g ? grow : g + (grow - g) * (dt > 0 ? 1 - Math.exp(-dt * 18) : 1);
    nock.copy(rest).lerp(full, c).addScaledVector(fwd, wob * (1 - c));
    str.forEach((m, i) => { d.subVectors(nock, tips[i]); const len = d.length(); m.position.copy(tips[i]).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(0.0032, len, 0.0032); });
    const len = 0.5 * g; shaft.visible = head.visible = g > 0.03; shaft.position.copy(nock).addScaledVector(fwd, len / 2); shaft.scale.set(0.0062, len, 0.0062); head.position.copy(nock).addScaledVector(fwd, len + 0.09 * g); head.scale.set(0.024 * g, 0.18 * g, 0.012 * g);
    box.visible = dead < 1.65;
  };
}

export const skadiMoves: Moves = {
  idle: 'idle', run: 'jog', stride: 2.9, lean: 0.12, grip: { at: [G[0], G[1] - 0.04, G[2] + 0.225], k: 0.96, dir: [0, 0.97, 0.25] }, point: { idle: [0.92, -0.16, 0.42], run: [0.92, 0.15, 0.68] }, gear: bowGear,
  // 평타: 숨을 죽여 겨누고 → 쏜다(시위가 튕기고 어깨가 밀린다) → 석궁을 내려 왼손으로 시위를 당겨 걸고 → 새 화살이 맺히면 다시 앞손잡이로
  attacks: [shots({ keys: [[0, 'jab', 0.02], [0.3, 'jab', 0.07], [0.46, 'jab', 0.05], [1.15, 'jab', 0.03]], hit: 0.3, two: 0.98,
    reach: (t) => { const to = hump(0.4, 0.54, 0.84, 1, t), pull = ramp(0.56, 0.8, t); return [0, 0.07 * to, (0.03 - 0.23 * pull) * to]; },
    point: (t) => [1, 0.02 + kick(t, 0.3) * 0.2 - 0.32 * hump(0.4, 0.56, 0.8, 1, t), 0.14 * hump(0.4, 0.56, 0.8, 1, t)],
    bend: (t) => { const aim = hump(0.02, 0.2, 0.3, 0.34, t), k = kick(t, 0.3), re = hump(0.4, 0.56, 0.8, 1, t); return { spine_02: [0.05 * aim - 0.1 * k + 0.1 * re, -0.1 * re, 0], neck_01: [-0.06 * aim - 0.12 * k + 0.04 * re, 0.12 * re, 0.1 * aim], Head: [-0.1 * aim, 0, 0] }; },
    sway: (t) => ({ fwd: 0.03 * hump(0.02, 0.2, 0.3, 0.32, t) - 0.17 * kick(t, 0.3), up: -0.03 * hump(0.02, 0.2, 0.3, 0.5, t), pitch: 0.05 * hump(0.02, 0.2, 0.3, 0.32, t) - 0.12 * kick(t, 0.3) }) }, [0.3], [0.56, 0.8])],
  casts: {
    // 결빙탄 일제 사격: 사냥꾼처럼 한 무릎을 떨어뜨려 앉으며 왼쪽·가운데·오른쪽으로 세 발을 잇달아 쏜다. 발마다 어깨가 밀려 몸이 튄다. 다 쏘면 일어나며 시위를 건다
    ska_frostVolley: shots({ two: 0.98, keys: [[0, 'jab', 0.02], [0.08, 'jab', 0.07], [0.5, 'jab', 0.05], [1.05, 'jab', 0.02]],
      reach: (t) => { const to = hump(0.5, 0.62, 0.86, 1, t), pull = ramp(0.62, 0.84, t); return [0, 0.07 * to, (0.03 - 0.23 * pull) * to]; },
      point: (t) => [1, 0.03 + (kick(t, 0.1) + kick(t, 0.2) + kick(t, 0.3)) * 0.2 - 0.3 * hump(0.5, 0.62, 0.86, 1, t), 0.38 * hump(0, 0.06, 0.1, 0.2, t) - 0.38 * hump(0.2, 0.3, 0.38, 0.6, t)], heat: (t) => 1.4 + 1.4 * hump(0, 0.1, 0.35, 0.7, t),
      bend: (t) => { const low = hump(0, 0.09, 0.42, 0.75, t), k = kick(t, 0.1) + kick(t, 0.2) + kick(t, 0.3); const w = hump(0, 0.06, 0.1, 0.2, t) - hump(0.2, 0.3, 0.38, 0.6, t); return { thigh_l: [-0.95 * low, 0, 0], calf_l: [1.05 * low, 0, 0], foot_l: [-0.1 * low, 0, 0], thigh_r: [0.08 * low, -0.1 * low, 0], calf_r: [1.1 * low, 0, 0], foot_r: [-0.3 * low, 0, 0], spine_01: [0.04 * low - 0.05 * k, 0.08 * w, 0], spine_02: [0.02 * low - 0.12 * k, 0.16 * w, 0], spine_03: [-0.1 * k, 0.16 * w - 0.08 * k, 0], neck_01: [-0.12 * low - 0.06 * k, -0.1 * w, 0.1 * low] }; },
      sway: (t) => ({ up: -0.24 * hump(0, 0.09, 0.42, 0.75, t), fwd: -0.11 * (kick(t, 0.1) + kick(t, 0.2) + kick(t, 0.3)), pitch: -0.06 * (kick(t, 0.1) + kick(t, 0.2) + kick(t, 0.3)) }) }, [0.1, 0.2, 0.3], [0.62, 0.84]),
    // 추격 명령: 몸을 낮게 접었다가 앞발을 길게 내디디며 미끄러져 나가고, 석궁은 앞을 겨눈 채 상체를 세우며 멈춘다
    ska_chase: { whole: true, two: 0.9, keys: [[0, 'swordDash', 0.12], [0.1, 'swordDash', 0.3], [0.3, 'swordDash', 0.52], [0.46, 'swordDash', 0.66], [0.72, 'idle', 0]], point: () => [1, 0.05, 0.25],
      bend: (t) => { const go = hump(0.04, 0.16, 0.36, 0.62, t); return { spine_02: [-0.2 * go, 0, 0], spine_03: [-0.2 * go, 0, 0], neck_01: [-0.45 * go, 0, 0] }; },
      sway: (t) => ({ fwd: 0.12 * hump(0.05, 0.2, 0.4, 0.7, t), up: -0.03 * hump(0, 0.1, 0.36, 0.6, t) }) },
    // 얼음 파편 폭풍: 뒷발에 무게를 싣고 몸을 젖혀 하늘을 겨눈 뒤 두 발을 쏘아 올린다. 반동에 주저앉듯 눌렸다가 석궁을 내린다
    ska_shardStorm: shots({ two: 0.98, keys: [[0, 'jab', 0.02], [0.16, 'jab', 0.07], [0.6, 'jab', 0.05], [1.05, 'jab', 0.02]],
      reach: (t) => { const to = hump(0.56, 0.68, 0.88, 1, t), pull = ramp(0.68, 0.86, t); return [0, 0.07 * to, (0.03 - 0.23 * pull) * to]; },
      point: (t) => [1, 1.05 * hump(0, 0.15, 0.42, 0.6, t) + (kick(t, 0.16) + kick(t, 0.3)) * 0.14 - 0.3 * hump(0.56, 0.68, 0.86, 1, t), 0], heat: (t) => 1.4 + 1.4 * hump(0, 0.16, 0.4, 0.8, t),
      bend: (t) => { const up = hump(0, 0.15, 0.42, 0.62, t), k = kick(t, 0.16) + kick(t, 0.3); return { thigh_l: [-0.5 * up - 0.12 * k, 0, 0], calf_l: [0.34 * up + 0.3 * k, 0, 0], foot_l: [0.12 * up - 0.16 * k, 0, 0], thigh_r: [0.05 * up - 0.2 * k, -0.2 * up, 0], calf_r: [0.62 * up + 0.36 * k, 0, 0], foot_r: [-0.5 * up - 0.14 * k, 0, 0], spine_01: [-0.16 * up + 0.05 * k, -0.06 * up, 0], spine_02: [-0.2 * up + 0.1 * k, -0.1 * up, 0], spine_03: [-0.16 * up + 0.06 * k, -0.1 * up, 0], neck_01: [-0.22 * up, 0.16 * up, 0] }; },
      sway: (t) => ({ up: -0.02 * hump(0, 0.15, 0.42, 0.62, t) - 0.03 * (kick(t, 0.16) + kick(t, 0.3)), fwd: -0.06 * hump(0, 0.15, 0.42, 0.62, t) - 0.04 * (kick(t, 0.16) + kick(t, 0.3)) }) }, [0.16, 0.3], [0.68, 0.86]),
    // 대사냥: 한쪽 무릎을 꿇고 땅의 자취를 짚은 뒤, 일어나 가슴을 펴고 석궁을 치켜들어 사냥을 알린다
    ult: { whole: true, two: 0.2, keys: [[0, 'kneel', 0.2], [0.35, 'kneel', 0.8], [0.72, 'idle', 0.2], [1.25, 'idle', 0.7], [1.7, 'idle', 1.1]], point: (t) => [1, t < 0.5 ? -0.8 : 1.3, 0], heat: () => 3,
      bend: (t) => { const call = hump(0.55, 0.8, 1.25, 1.6, t); return { spine_02: [-0.14 * call, 0, 0], spine_03: [-0.14 * call, 0.1 * call, 0], neck_01: [-0.3 * call, 0, 0], upperarm_r: [-0.9 * call, 0, 0.2 * call], upperarm_l: [0.2 * call, 0, -0.5 * call] }; },
      sway: (t) => ({ up: 0.03 * hump(0.6, 0.8, 0.9, 1.2, t) }) },
  },
  // 쓰러짐: 가벼운 몸이 맞은 쪽 반대로 튕겨 날아가 등으로 떨어지고, 한 번 들썩인 뒤 석궁 든 팔이 툭 떨어진다
  death: { keys: [[0, 'hit', 0.05], [0.1, 'knock', 0.04], [0.62, 'knock', 0.5], [1.2, 'knock', 0.83]],
    bend: (t) => { const lie = ramp(0.55, 0.9, t), b = hump(0.6, 0.68, 0.72, 0.95, t); return { neck_01: [-0.25 * lie + 0.2 * b, 0.3 * lie, 0], upperarm_r: [0, 0, 0.25 * lie], calf_l: [0.5 * b, 0, 0] }; },
    sway: (t) => ({ fwd: -0.42 * ramp(0.05, 0.62, t), up: 0.03 * hump(0.6, 0.68, 0.72, 0.9, t) }), heat: (t) => 0.1 + 0.9 * ramp(0.8, 0.2, t) },
  clothLooks: [{ color: 0x24374c, kind: 'cloth', rough: 0.95, freq: 300, bump: 1.1 }],
  cloth: [{ bone: 'spine_03', look: 0, len: 0.78, rows: 8, flare: 1.55, stiff: 0.1, wind: 0.9, drop: [0, -1, -0.12], hem: (u) => 0.86 + 0.14 * Math.abs(Math.sin(u * 8)), top: [[-0.17, 1.4, -0.12], [-0.1, 1.42, -0.165], [-0.034, 1.425, -0.18], [0.034, 1.425, -0.18], [0.1, 1.42, -0.165], [0.17, 1.4, -0.12]] }],
};
