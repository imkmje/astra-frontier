/** 포르낙스: 별의 대장장이. 문짝이 열린 둥근 잠수종 투구 안에서 쇳물이 끓는다. 햇살 어깨판, 가죽 앞치마, 해를 새긴 네모 망치 */
import * as THREE from 'three';
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

type P3 = [number, number, number];
export function fornax(f: Forge, m: Mats): void {
  const iron = m({ color: 0x463d34, kind: 'steel', metal: 0.85, rough: 0.42, freq: 34, bump: 1.9 }), dark = m({ color: 0x1f1b18, kind: 'steel', metal: 0.8, rough: 0.55, freq: 50, bump: 1.2 }), brass = m({ color: 0xb07a34, kind: 'steel', metal: 1, rough: 0.36, freq: 46, bump: 1.4 }), apron = m({ color: 0x5a3a22, kind: 'hide', metal: 0.25, rough: 0.52, freq: 60, bump: 1.4, coat: 0.25 }), strap = m({ color: 0x33231a, kind: 'hide', rough: 0.6, freq: 90, bump: 1.2 }), mail = m({ color: 0x2c2724, kind: 'scale', metal: 0.8, rough: 0.45, freq: 105, bump: 1.4 });
  const melt = m({ color: 0xe8741c, kind: 'stone', rough: 0.5, freq: 26, bump: 1.2, glow: 0.5, crack: { freq: 16, w: 0.2, color: 0xff8a1c, glow: 2.6, spread: 1, dark: 0.35 } }), hot = m({ color: 0xffb85a, kind: 'glow', glow: 3.6, pulse: 0.25 });
  const T = { w: 0.011, h: 0.006, mat: brass }, P = { mat: iron, trim: T }; f.suit(mail, dark, 0.004); const K = new Kit(f), g = f.fig, w = K.body.mean / 0.133, k0 = K.k, F = (p: Array<[number, number]>) => p.map(([a, b]): [number, number] => [a * w, b * k0]);
  const rivet = (b: string, at: P3, mat = brass, r = 0.0075) => f.part(ball(r, r, r * 0.8, 7), mat, b, at);
  // 햇살 문장: 가운데 돔과 뾰족한 빛살 열여섯
  const sun = (R: number, mat: THREE.Material, bone: string, X: THREE.Matrix4) => { f.part(turn([[0, R * 0.17], [R * 0.2, R * 0.13], [R * 0.3, 0.001]], 20).rotateX(PI / 2), mat, bone, X); f.part(ring(R * 0.4, R * 0.035, 32), mat, bone, X); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, L = i % 2 ? 0.66 : 0.96; f.part(spike([[0, R * 0.42, 0], [0, R * 0.42 + (R * L - R * 0.42) * 0.5, 0], [0, R * L, 0]], R * 0.062, 0.55, 4), mat, bone, X.clone().multiply(new THREE.Matrix4().makeRotationZ(a))); } };
  // 몸통: 둥근 통 갑옷 위에 가죽 앞치마
  K.chest({ ...P, pec: 0.016, ridge: 0, th: 0.03, gap: 0.03, out: [[0, 0.6], [0.08, 0.6], [0.15, 0.56], [0.19, 0.45], [0.235, 0.34], [0.25, 0.22], [0.2, 0.14], [0, 0.12]] }); K.spine({ ...P, th: 0.028, gap: 0.03 }); K.belt({ mat: strap, l: 0.02, h: 0.07, gap: 0.05, th: 0.02, trim: { w: 0.008, h: 0.004, mat: brass } });
  f.plate({ on: K.body, mat: apron, th: 0.013, gap: 0.068, cell: 0.02, trim: { w: 0.009, h: 0.004, mat: strap }, bulge: (s, l) => 0.02 * Math.exp(-((s / 0.13) ** 2) - (((l - 0.24) / 0.15) ** 2)) + 0.003 * Math.sin(s * 70 + l * 12), out: F([[-0.1, 0.535], [0.1, 0.535], [0.135, 0.43], [0.185, 0.3], [0.19, 0.03], [-0.19, 0.03], [-0.185, 0.3], [-0.135, 0.43]]) });
  const c = K.at('spine_02', [0, 0.05, 0.258]); sun(0.083, brass, 'spine_02', M([c[0], c[1], c[2]], [-0.03, 0, 0])); f.part(ring(0.09, 0.006, 40), brass, 'spine_02', M(c, [-0.03, 0, 0])); f.part(soft(0.075, 0.075, 0.022, 0.01), brass, 'pelvis', [0, 0.962, 0.246]);
  const s3 = g.at('spine_03'); for (const s of [1, -1]) { f.part(sweep([[s * 0.088, s3.y + 0.015, 0.238], [s * 0.115, s3.y + 0.12, 0.2], [s * 0.125, s3.y + 0.2, 0.07], [s * 0.1, s3.y + 0.17, -0.12], [s * 0.05, s3.y, -0.19]], [[0.024, 0.008], [0.024, 0.008]], { seg: 24, sec: [[1, 1], [-1, 1], [-1, -1], [1, -1]], crease: 0.3, up: [0, 1, 0.3] }), strap, 'spine_03'); rivet('spine_03', [s * 0.088, s3.y + 0.018, 0.252], brass, 0.014); rivet('spine_03', [s * 0.112, s3.y + 0.1, 0.222], brass, 0.011); }
  // 투구: 리벳 박은 둥근 종, 목테, 둥근 창 안의 쇳물, 왼쪽으로 열린 문짝
  const n = g.at('neck_01'), H = g.at('Head'), hy = H.y + 0.095, hz = H.z + 0.005; for (let i = 0; i < 3; i++) f.part(ring(0.158 - i * 0.004, 0.017, 44, PI * 2, 8).rotateX(PI / 2), i % 2 ? brass : dark, i ? 'neck_01' : 'spine_03', [0, n.y - 0.005 + i * 0.026, 0.012]);
  const R = 0.168; f.part(turn([[0.158, -0.125], [0.17, -0.1], [0.172, -0.02], [0.168, 0.05], [0.145, 0.115], [0.1, 0.158], [0.045, 0.178], [0, 0.182]], 40, 1), iron, 'Head', [0, hy, hz]); f.part(ring(0.172, 0.011, 48, PI * 2, 6).rotateX(PI / 2), brass, 'Head', [0, hy - 0.098, hz]);
  for (const s of [1, -1]) f.part(sweep([[s * 0.062, hy + 0.09, hz + 0.137], [s * 0.056, hy + 0.158, hz + 0.075], [s * 0.05, hy + 0.184, hz], [s * 0.056, hy + 0.15, hz - 0.09], [s * 0.062, hy + 0.02, hz - 0.165], [s * 0.062, hy - 0.09, hz - 0.166]], [[0.007, 0.014], [0.007, 0.014]], { seg: 26, up: [1, 0, 0], sec: [[1, 1], [-1, 1], [-1, -1], [1, -1]], crease: 0.3 }), dark, 'Head');
  for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; rivet('Head', [Math.sin(a) * 0.182, hy - 0.076, hz + Math.cos(a) * 0.182], brass, 0.008); } for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const a = 0.75 + i * 0.36; rivet('Head', [s * 0.062, hy + Math.sin(a) * 0.186, hz + Math.cos(a) * 0.182], brass, 0.007); }
  // 창: 앞으로 나온 두꺼운 테 (살짝 오른쪽을 본다)
  const X = M([0.0, hy + 0.0, hz + 0.128], [0.02, 0, 0]), at = (q: THREE.Matrix4) => X.clone().multiply(q); f.part(turn([[0.112, 0], [0.128, 0.004], [0.13, 0.07], [0.122, 0.085], [0.106, 0.082], [0.102, 0.062], [0.1, 0.03]], 44).rotateX(PI / 2), brass, 'Head', X); f.part(turn([[0, 0.066], [0.05, 0.062], [0.085, 0.052], [0.104, 0.04]], 34, 1).rotateX(PI / 2), melt, 'Head', X); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; f.part(ball(0.0075, 0.0075, 0.006, 7), dark, 'Head', at(M([Math.sin(a) * 0.117, Math.cos(a) * 0.117, 0.086]))); }
  const D = at(M([0.128, 0, 0.075]).multiply(new THREE.Matrix4().makeRotationY(-1.18)).multiply(M([0.122, 0, 0]))); f.part(turn([[0, -0.012], [0.1, -0.012], [0.118, -0.006], [0.118, 0.012], [0.105, 0.018], [0.098, 0.01], [0, 0.012]], 40).rotateX(PI / 2), iron, 'Head', D); f.part(ring(0.111, 0.007, 44), brass, 'Head', D.clone().multiply(M([0, 0, 0.013]))); sun(0.09, brass, 'Head', D.clone().multiply(M([0, 0, 0.011]))); sun(0.09, brass, 'Head', D.clone().multiply(M([0, 0, -0.012], [0, PI, 0]))); for (const y of [0.04, -0.04]) f.part(soft(0.05, 0.024, 0.026, 0.006), dark, 'Head', at(M([0.14, y, 0.066], [0, -0.6, 0]))); f.part(turn([[0.008, -0.06], [0.008, 0.06]], 8), brass, 'Head', at(M([0.134, 0, 0.076])));
  // 등: 숯 화덕과 굴뚝
  f.part(turn([[0, -0.15], [0.1, -0.145], [0.115, -0.11], [0.115, 0.1], [0.085, 0.15], [0.05, 0.165]], 26), iron, 'spine_03', [0, s3.y + 0.0, -0.215]); for (const y of [-0.1, 0.09]) f.part(ring(0.117, 0.009, 32, PI * 2, 6).rotateX(PI / 2), brass, 'spine_03', [0, s3.y + y, -0.215]); for (let i = 0; i < 4; i++) f.part(soft(0.11, 0.013, 0.014, 0.004), hot, 'spine_03', [0, s3.y - 0.055 + i * 0.03, -0.329]); f.part(turn([[0.034, 0], [0.034, 0.17], [0.046, 0.18], [0.046, 0.21], [0.03, 0.21]], 18), dark, 'spine_03', M([0, s3.y + 0.14, -0.215], [-0.22, 0, 0]));
  const k = f.mark(), a = g.at('upperarm_l');
  // 어깨: 놋쇠 테를 두른 큰 햇살판
  K.shoulder(3, { ...P, size: 1.42, puff: 0.062, step: 0.058, th: 0.022, gap: 0.045 }); sun(0.098, brass, 'upperarm_l', M([a.x + 0.09, a.y + 0.2, a.z + 0.012], [-PI / 2 + 0.05, 0.3, 0])); for (let i = 0; i < 5; i++) rivet('upperarm_l', [a.x + 0.135, a.y + 0.105 - Math.abs(i - 2) * 0.012, a.z - 0.1 + i * 0.05], brass, 0.009);
  // 팔: 사슬 고리와 굵은 팔찌, 두꺼운 장갑
  for (let i = 0; i < 6; i++) { const t = 0.45 + i * 0.1, e = g.at('lowerarm_l'); f.part(ring(0.068 - i * 0.002, 0.012, 24, PI * 2, 6).rotateY(PI / 2), i % 2 ? dark : iron, 'upperarm_l', [a.x + (e.x - a.x) * t, a.y + (e.y - a.y) * t, a.z + (e.z - a.z) * t]); }
  K.elbow({ mat: brass, r: 0.066 }); K.forearm({ mat: strap, trim: T, full: true, th: 0.02, flare: 0.032 }); const h = g.at('hand_l'); for (const q of [0.05, 0.12]) f.part(ring(0.062 + q * 0.1, 0.011, 28, PI * 2, 6).rotateY(PI / 2), iron, 'lowerarm_l', [h.x - q, h.y, h.z]); K.hand({ mat: strap, knuckle: iron, k: 1.2 });
  // 다리: 통 넓은 겹판과 쇠장화
  K.tasset({ ...P, at: [-0.09, -0.19], n: 2, len: 0.24, w: 0.075 }); K.cuisse({ ...P, th: 0.022, gap: 0.014 }); K.knee({ ...P, mat: iron, trim: { ...T, mat: brass }, r: 0.07 }); K.greave({ ...P, flare: 0.03, th: 0.022, gap: 0.014 }); K.boot({ mat: iron, second: dark, sole: dark, k: 1.3 }); f.mirror(k);
  // 망치: 해를 새긴 네모 머리, 놋쇠 모서리
  const p = gripOf(f), Z = 0.62; f.part(turn([[0.019, -0.42], [0.022, -0.1], [0.022, 0.2], [0.026, Z]], 14).rotateX(PI / 2), strap, 'hand_r', p); for (const z of [-0.41, -0.16, 0.14, 0.44]) f.part(turn([[0.02, -0.018], [0.031, -0.01], [0.031, 0.01], [0.02, 0.018]], 14).rotateX(PI / 2), brass, 'hand_r', [p[0], p[1], p[2] + z]); f.part(ball(0.036, 0.036, 0.036, 14), brass, 'hand_r', [p[0], p[1], p[2] - 0.44]);
  const Q = (d: P3, r?: P3) => M([p[0] + d[0], p[1] + d[1], p[2] + Z + 0.06 + d[2]], r); f.part(soft(0.17, 0.32, 0.17, 0.018, 3), iron, 'hand_r', Q([0, 0, 0])); for (const s of [1, -1]) { f.part(soft(0.196, 0.07, 0.196, 0.02, 3), iron, 'hand_r', Q([0, s * 0.165, 0])); f.part(soft(0.206, 0.016, 0.206, 0.006), brass, 'hand_r', Q([0, s * 0.128, 0])); f.part(soft(0.15, 0.008, 0.15, 0.003), melt, 'hand_r', Q([0, s * 0.2, 0])); sun(0.074, brass, 'hand_r', Q([s * 0.087, 0, 0], [0, s * PI / 2, 0])); } f.part(ring(0.076, 0.005, 34), brass, 'hand_r', Q([0, 0, 0.087])); sun(0.07, brass, 'hand_r', Q([0, 0, 0.087])); void R;
}
const G: P3 = [-0.826, 1.418, -0.058];
/** 종 모양 봉우리 (가운데 c · 너비 w) */
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
export const fornaxMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'walk', stride: 2, heft: 0.9, lean: 0.05, poise: 0.6, grip: { at: [G[0], G[1], G[2] + 0.26], k: 0.55 }, point: { idle: [0.6, 0.72, -0.1], run: [0.45, 0.85, -0.2] },
  // 걸음: 발을 디딜 때마다 몸이 내려앉고, 디딘 발 쪽으로 어깨가 넘어간다 (무거운 몸)
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.022 * d, bend: { pelvis: [0, 0, 0.05 * s], spine_02: [0.05 * d, -0.1 * s, 0.07 * s], Head: [-0.04 * d, 0.06 * s, -0.06 * s] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.55], b: [G[0], G[1], G[2] + 0.8], color: 0xffa640 }],
  attacks: [
    { keys: [[0, 'chop', 0.05], [0.24, 'chop', 0.3], [0.38, 'chop', 0.5], [0.52, 'chop', 0.56], [1.05, 'swordIdle', 0]], hit: 0.34, two: 0.85, trail: [[0.2, 0.44]], sway: (t) => ({ pitch: 0.12 * Math.exp(-(((t - 0.38) / 0.12) ** 2)) }), heat: (t) => 1 + 1.4 * Math.exp(-(((t - 0.36) / 0.12) ** 2)) },
    { keys: [[0, 'slashB', 0], [0.24, 'slashB', 0.2], [0.4, 'slashB', 0.4], [0.52, 'slashB', 0.5], [1.05, 'slashBr', 0.95]], hit: 0.34, two: 0.7, trail: [[0.2, 0.46]], heat: (t) => 1 + 1.4 * Math.exp(-(((t - 0.36) / 0.12) ** 2)) },
  ],
  casts: {
    // 별똥 망치: 두 손으로 머리 위까지 천천히 치켜들었다(허리가 젖혀진다) 온몸으로 땅을 내리찍고, 떨리는 망치를 누른 채 버틴다
    fx_hammer: { whole: true, two: 0.9, keys: [[0, 'chop', 0.02], [0.2, 'chop', 0.16], [0.44, 'chop', 0.3], [0.52, 'chop', 0.33], [0.64, 'chop', 0.54], [0.95, 'chop', 0.6], [1.4, 'swordIdle', 0]], point: (t) => [t < 0.54 ? 0.5 * ramp(0.1, 0.4, t) : 0.9 * ramp(1.3, 0.95, t), t < 0.54 ? 1.45 : -1.1, 0], trail: [[0.5, 0.7]], heat: (t) => 1 + 2.2 * ramp(0.2, 0.5, t) * ramp(1.3, 0.8, t),
      sway: (t) => ({ pitch: -0.1 * ramp(0.1, 0.44, t) * ramp(0.6, 0.5, t) + 0.2 * ramp(0.52, 0.64, t) * ramp(1.3, 0.85, t), up: 0.012 * Math.sin(t * 70) * ramp(0.62, 0.66, t) * ramp(0.95, 0.68, t) }),
      bend: (t) => { const up = ramp(0.08, 0.44, t) * ramp(0.62, 0.52, t), dn = ramp(0.52, 0.64, t) * ramp(1.3, 0.9, t); return { spine_01: [-0.12 * up + 0.16 * dn, 0, 0], spine_03: [-0.16 * up + 0.2 * dn, 0, 0], Head: [-0.3 * up + 0.12 * dn, 0, 0] }; } },
    // 담금질: 망치 머리를 발 앞 땅에 내려 세우고 두 손으로 자루를 짚은 채 고개를 숙여 버틴다. 김이 오르면 가슴을 펴며 일어선다
    fx_quench: { whole: true, two: 0.95, keys: [[0, 'swordIdle', 0], [0.4, 'shieldIdle', 0.3], [1.15, 'shieldIdle', 0.9], [1.7, 'swordIdle', 0]], point: (t) => [ramp(0.05, 0.4, t), -1.45, 0], heat: (t) => 0.35 + 2.4 * ramp(0.9, 1.4, t),
      sway: (t) => ({ pitch: 0.14 * ramp(0.1, 0.45, t) * ramp(1.5, 1.1, t) - 0.08 * hump(1.42, 0.14, t) }),
      bend: (t) => { const dn = ramp(0.08, 0.45, t) * ramp(1.45, 1.1, t), open = hump(1.42, 0.16, t); return { spine_01: [0.14 * dn, 0, 0], spine_03: [0.2 * dn - 0.2 * open, 0, 0], neck_01: [0.2 * dn, 0, 0], Head: [0.3 * dn - 0.3 * open, 0, 0], upperarm_r: [-0.35 * dn, 0, 0.25 * dn] }; } },
    // 불씨 나누기: 달군 망치를 횃불처럼 머리 위로 치켜들고 가슴을 내밀어 외친 뒤, 한 번 더 추켜올리고 내린다
    fx_share: { two: 0, keys: [[0, 'swordIdle', 0], [0.34, 'roar', 0.3], [0.95, 'roar', 0.7], [1.4, 'swordIdle', 0]], point: (t) => [ramp(0.05, 0.3, t), 1.5, 0], heat: (t) => 1 + 2 * ramp(0.2, 0.45, t),
      sway: (t) => ({ pitch: 0.08 * hump(0.14, 0.1, t) - 0.14 * ramp(0.2, 0.42, t) * ramp(1.3, 0.95, t), up: 0.03 * hump(0.74, 0.08, t) }),
      bend: (t) => { const dip = hump(0.14, 0.1, t), up = ramp(0.16, 0.42, t) * ramp(1.35, 0.98, t) + 0.14 * hump(0.74, 0.09, t); return { spine_03: [0.12 * dip - 0.18 * up, 0.25 * up, 0], Head: [-0.26 * up, -0.2 * up, 0], upperarm_r: [-1.75 * up + 0.3 * dip, 0, -0.35 * up], lowerarm_r: [-0.7 * up, 0, 0], upperarm_l: [0.25 * up, 0, 0.5 * up], lowerarm_l: [-0.5 * up, 0, 0] }; } },
    // 초신성 단조: 발끝이 들리도록 망치를 치켜들어 모루 치듯 땅을 찍고, 솟는 불길 속에서 두 팔을 벌리며 몸을 젖혀 포효한다
    ult: { whole: true, two: 0.9, keys: [[0, 'chop', 0], [0.5, 'chop', 0.3], [0.6, 'chop', 0.33], [0.74, 'chop', 0.55], [1.05, 'chop', 0.6], [1.45, 'roar', 0.35], [2.0, 'roar', 0.75], [2.5, 'swordIdle', 0]], point: (t) => [t < 0.62 ? 0.5 * ramp(0.1, 0.45, t) : 0.85 * ramp(2.4, 2, t), t < 0.62 ? 1.45 : t < 1.2 ? -1.1 : 1.2, t > 1.2 ? -0.5 : 0], trail: [[0.58, 0.8]], heat: (t) => 1.5 + 2.6 * ramp(0.6, 1.3, t) * ramp(2.5, 2, t),
      sway: (t) => ({ up: 0.05 * ramp(0.2, 0.5, t) * ramp(0.72, 0.6, t), pitch: -0.1 * ramp(0.15, 0.5, t) * ramp(0.7, 0.6, t) + 0.22 * ramp(0.6, 0.74, t) * ramp(1.35, 1, t) - 0.2 * ramp(1.15, 1.5, t) * ramp(2.4, 1.95, t) }),
      bend: (t) => { const up = ramp(0.12, 0.5, t) * ramp(0.72, 0.6, t), dn = ramp(0.6, 0.74, t) * ramp(1.35, 1.02, t), roar = ramp(1.15, 1.5, t) * ramp(2.4, 1.95, t), shake = roar * Math.sin(t * 38) * 0.02; return { spine_01: [-0.1 * up + 0.14 * dn - 0.1 * roar, 0, 0], spine_03: [-0.16 * up + 0.2 * dn - 0.16 * roar + shake, 0, 0], Head: [-0.3 * up + 0.1 * dn - 0.32 * roar, 0, 0], upperarm_r: [-0.3 * roar, 0, -0.75 * roar], upperarm_l: [-0.3 * roar, 0, 0.75 * roar], lowerarm_l: [-0.3 * roar, 0, 0.2 * roar] }; } },
  },
  // 쓰러짐: 한쪽 무릎이 꺾여 두 손으로 땅을 짚고 버티다, 힘이 빠지며 옆으로 무너진다
  death: { keys: [[0, 'hit', 0.1], [0.16, 'hit', 0.3], [0.75, 'kneel', 0.62], [1.2, 'kneel', 0.8], [2.1, 'kneel', 0.86]], sway: (t) => ({ fwd: -0.06 * hump(0.14, 0.1, t), up: -0.14 * ramp(1.2, 1.7, t) }),
    bend: (t) => { const f = ramp(1.15, 1.72, t) ** 2, sag = ramp(0.6, 1.2, t); return { pelvis: [0, 0, 1.45 * f + 0.03 * hump(1.8, 0.07, t)], hand_r: [0, 0, -1.45 * f], spine_02: [0.12 * sag, 0, 0.2 * f], Head: [0.3 * sag, 0, 0.25 * f] }; } },
  clothLooks: [{ color: 0x5a3a22, kind: 'hide', metal: 0.2, rough: 0.55, freq: 60, bump: 1.4 }],

  cloth: [{ bone: 'pelvis', look: 0, len: 0.56, rows: 6, flare: 1.18, stiff: 0.85, wind: 0.3, legs: 1.75, cling: 0.85, crisp: [0.9, 0.9], lap: ['thigh_l', 0.95, 'thigh_r'], drop: [0, -1, 0.08], hem: (u) => 1 - 0.12 * Math.abs(u - 0.5) * 2, top: [[-0.15, 0.96, 0.185], [-0.09, 0.955, 0.225], [-0.03, 0.95, 0.235], [0.03, 0.95, 0.235], [0.09, 0.955, 0.225], [0.15, 0.96, 0.185]] }],
};
