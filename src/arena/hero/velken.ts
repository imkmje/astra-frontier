/**
 * 벨켄: 분화구를 지켜 온 늙은 파수꾼. 검은 돌로 굳은 살갗의 금마다 용암빛이 비치고, 뒤로 넘긴 머리는 겹겹의 현무암 판이다.
 * 어깨에는 켜켜이 쌓은 돌판을, 목에는 부석을 꿴 깃을 걸치고 그을린 가죽옷을 꿰매 입었다. 무기 없이 두 주먹과 발로 땅을 두드린다.
 */
import type { Act, Moves } from './actor';
import { chunk, M, ring, soft, sweep } from './bits';
import { ramp, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { carve, crease, headOf, mix, rnd, scalp, skullOf, type P3 } from './lady';
import type { Shape } from './physique';
import type { Mats } from './velo';

const LAVA = 0xff7420;
/** 심층의 몸: 어깨와 팔뚝이 두껍고 목이 굵으며, 다리는 짧고 기둥 같다 */
export const velkenShape: Shape = { clavicle: [1.1, 1.1], neck_01: [0.94, 1.16], pelvis: [1, 1.1], spine_01: [1, 1.08], spine_02: [1.02, 1.12], spine_03: [1.04, 1.16, 1.1], upperarm: [1.03, 1.2], lowerarm: [1.06, 1.28], hand: [1.14, 1.2], thigh: [0.96, 1.16], calf: [0.94, 1.2], foot: [1.04, 1.14], Head: [1, 1.0] };

/** 마르고 각진 얼굴: 광대가 서고 볼이 꺼지고 눈두덩이 무겁다 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.003 * g(0.048, -0.02, 0.014, 0.01) - 0.0034 * g(0.04, -0.05, 0.015, 0.018) + 0.0026 * g(0.026, 0.02, 0.022, 0.006) + 0.0018 * g(0, -0.014, 0.007, 0.018) + 0.0022 * g(0, -0.09, 0.016, 0.01));
  p.y -= fr * 0.0024 * g(0.024, 0.0085, 0.018, 0.0055); p.x *= 1 + 0.05 * ramp(-0.05, -0.085, p.y) * ramp(-0.125, -0.1, p.y);
});
/** 얼굴을 가르는 용암 금 (얼굴 자료의 크기) */
const VEINS: P2[][] = [
  [[0.004, 0.075], [0.008, 0.052], [0.002, 0.036], [0.007, 0.018], [0.013, 0.004], [0.022, -0.013], [0.019, -0.028]],
  [[0.007, 0.018], [-0.004, 0.012], [-0.012, 0.022], [-0.026, 0.03], [-0.041, 0.028], [-0.054, 0.04]],
  [[-0.03, -0.014], [-0.04, -0.028], [-0.036, -0.044], [-0.046, -0.06], [-0.04, -0.078], [-0.05, -0.095]],
  [[-0.04, -0.028], [-0.055, -0.024], [-0.064, -0.008]], [[0.05, -0.02], [0.046, -0.042], [0.054, -0.06], [0.046, -0.08]], [[0.012, -0.082], [0.022, -0.09], [0.02, -0.104]],
];

export function velken(f: Forge, m: Mats): void {
  const crack = { freq: 7, w: 0.026, color: LAVA, glow: 2.4, spread: 0.34, dark: 0.6 };
  const rock = m({ color: 0x6d6661, kind: 'stone', rough: 0.86, freq: 60, bump: 1.5, crack }), flesh = m({ color: 0x857b74, kind: 'stone', rough: 0.72, freq: 120, bump: 0.7 }), slate = m({ color: 0x4c4947, kind: 'stone', rough: 0.8, freq: 34, bump: 2 }), slate2 = m({ color: 0x645d59, kind: 'stone', rough: 0.84, freq: 40, bump: 2 }), pumice = m({ color: 0xbdb2a6, kind: 'stone', rough: 0.95, freq: 110, bump: 2.6 });
  const hide = m({ color: 0x74432b, kind: 'hide', rough: 0.72, freq: 80, bump: 1.4 }), dark = m({ color: 0x44301f, kind: 'hide', rough: 0.75, freq: 110, bump: 1.1 }), thread = m({ color: 0x9c7a55, kind: 'cloth', rough: 0.9, freq: 200, bump: 0.6 }), iron = m({ color: 0x4c4a4a, kind: 'steel', metal: 0.75, rough: 0.5, freq: 60, bump: 1.2 }), lava = m({ color: LAVA, kind: 'glow', glow: 2.6, pulse: 0.3 });
  const white = m({ color: 0x3a1a0c, kind: 'steel', metal: 0, rough: 0.25, freq: 8, bump: 0.02, coat: 0.6 }), iris = m({ color: 0xff9a2a, kind: 'glow', glow: 2.4, pulse: 0.2 }), pupil = m({ color: 0x120a06, kind: 'steel', metal: 0, rough: 0.3, freq: 10, bump: 0 });
  f.suit(hide, rock, 0.004, (b) => /spine|pelvis|clav|thigh|upperarm/.test(b)); f.suit(rock, rock, 0.003, (b) => /lowerarm|neck/.test(b)); f.suit(dark, dark, 0.004, (b) => /calf|foot|ball/.test(b)); f.suit(flesh, flesh, 0.002, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b));
  const K = new Kit(f), g = f.fig, H = g.at('Head'), n = g.at('neck_01'), P = { mat: hide };

  /* ── 얼굴과 돌판 머리 ── */
  const E: P3 = [0, H.y + 0.106, H.z + 0.086], EK = 1.16, S = skullOf(E, EK);
  const skin = headOf(f, face(), { skin: flesh, hair: slate, lock: slate, brow: slate2, white, iris, pupil }, E, EK, { rise: -0.003, arch: -0.0008, thin: 1.5 });
  crease(skin, E, EK, [...VEINS.map((p) => ({ p, w: 0.0016, d: 0.0024 })), { p: [[0.0175, -0.03], [0.027, -0.045], [0.0295, -0.062]] as P2[], w: 0.0024, d: 0.002, both: true }, { p: [[-0.03, 0.05], [0, 0.046], [0.03, 0.05]] as P2[], w: 0.0018, d: 0.0013 }], 0.6);
  // 금 속의 용암빛: 살갗 겉면을 따라 눕힌 가는 줄
  { const A = skin.attributes.position, front = (x: number, y: number): number => { let z = -9, d = 9; for (let i = 0; i < A.count; i++) { const e = (A.getX(i) - x) ** 2 + (A.getY(i) - y) ** 2; if (e < 2e-5 && A.getZ(i) > z - 0.02 && e < d + 6e-6) { z = Math.max(z, A.getZ(i)); d = Math.min(d, e); } } return z; };
    for (const v of VEINS) { const p = v.map(([x, y]): P3 => { const X = E[0] + x * EK, Y = E[1] + y * EK; return [X, Y, front(X, Y) + 0.0002]; }).filter((q) => q[2] > -1); if (p.length > 1) f.part(sweep(p, [[0.0006, 0.0008], [0.0017, 0.0016], [0.0015, 0.0014], [0.0004, 0.0004]], { seg: 16 }), lava, 'Head'); } }
  f.part(scalp(S, 0.004), slate, 'Head');
  // 이마에서 뒤통수로 겹쳐 누운 현무암 판. 줄마다 앞 판이 뒤 판을 덮고 뒤끝이 들린다
  for (let r = 0; r < 5; r++) { const a = (r - 2) * 0.5, k = 1 - 0.08 * Math.abs(r - 2), rows = 5; for (let i = rows - 1; i >= 0; i--) {
    const u = i / rows, e0 = 0.6 - 0.12 * Math.abs(r - 2) + u * 2.1, len = 0.6, lift = (i ? 0.006 : 0) + 0.004 * (i % 2) + 0.003 * rnd(r * 9 + i), at = (e: number, l: number, side: number): P3 => { const c = Math.cos(e), s = Math.sin(e), w = a * (1 - 0.25 * u) + side; return [E[0] + Math.sin(w) * (0.0785 + l) * EK * (0.35 + 0.65 * Math.abs(c)) * 1.05, E[1] + (0.02 + s * (0.0935 + l)) * EK, E[2] + (-0.066 + c * Math.cos(w) * (0.1025 + l)) * EK]; };
    const q = [0, 0.33, 0.7, 1].map((v) => at(e0 + v * len, lift + 0.013 * v ** 1.5, 0)); f.part(sweep(q, [[0.03 * k, 0.004], [0.037 * k, 0.009], [0.037 * k, 0.01], [0.031 * k, 0.005]], { seg: 5, up: [Math.sin(a), 0.6, 0], sec: [[1, 0], [0.7, 0.9], [-0.6, 1], [-1, 0.1], [-0.7, -0.8], [0.8, -0.9]], crease: 0.3 }), (r + i) % 3 ? slate : slate2, 'Head'); } }
  // 판 사이의 달아오른 골
  for (const s of [-0.18, 0.18, 0.54, -0.54]) f.part(sweep([0.72, 1.1, 1.5, 1.9].map((e) => S(s, Math.min(e, PI - 0.4), 0.008)), [[0.002, 0.003], [0.003, 0.003], [0.002, 0.002]], { seg: 12 }), lava, 'Head');
  for (const s of [1, -1]) { // 뾰족한 돌 귀와 옆머리의 짧은 판 둘
    f.part(sweep([S(s * 1.55, -0.12, 0.002), S(s * 1.66, 0.02, 0.014), S(s * 1.86, 0.24, 0.028)], [[0.012, 0.008], [0.016, 0.006], [0.002, 0.002]], { seg: 8, up: [s, 0, 0], crease: 0.5 }), flesh, 'Head');
    for (let i = 0; i < 3; i++) f.part(sweep([S(s * (1.75 + 0.1 * i), 0.1 - i * 0.2, 0.008), S(s * (2.15 + 0.1 * i), 0.0 - i * 0.2, 0.015), S(s * (2.55 + 0.08 * i), -0.08 - i * 0.2, 0.018)], [[0.022, 0.006], [0.024, 0.008], [0.01, 0.003]], { seg: 6, up: [0, 1, 0], sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], crease: 0.3 }), i % 2 ? slate2 : slate, 'Head');
  }
  f.part(sweep([[0, n.y - 0.05, n.z + 0.004], [0, n.y + 0.035, n.z + 0.006], [0, H.y - 0.005, H.z + 0.004]], [[0.074, 0.074], [0.064, 0.066], [0.056, 0.06]], { seg: 9, up: [0, 0, 1] }), rock, 'neck_01');

  /* ── 가죽옷 ── */
  const X: Array<[P2, P2]> = [[[-0.05, 0.5], [0.05, 0.46]], [[-0.05, 0.44], [0.05, 0.4]], [[-0.045, 0.38], [0.045, 0.34]]];
  K.chest({ ...P, pec: 0.022, ridge: 0.004, th: 0.022, grooves: [{ line: [[0, 0.56], [0.006, 0.4], [0, 0.24]], w: 0.004, d: 0.009, mat: dark }, { line: [[0.1, 0.55], [0.13, 0.4], [0.1, 0.24]], w: 0.0022, d: 0.004, mat: thread, both: true }, ...X.flatMap(([a, b]) => [{ line: [a, b], w: 0.0028, d: 0.003, mat: thread }, { line: [[-a[0], a[1]], [-b[0], b[1]]] as P2[], w: 0.0028, d: 0.003, mat: thread }])] });
  K.lames(3, { mat: hide, step: 0.046, h: 0.062 }); K.spine(P); K.belt({ mat: dark, l: 0.03, h: 0.06 });
  f.part(chunk(0.038, 5).scale(1.2, 0.9, 0.5), pumice, 'pelvis', [0, 1.0, 0.165]); f.part(ring(0.04, 0.006, 20), iron, 'pelvis', [0, 1.0, 0.17]);
  // 부석을 꿴 깃과 사슬
  for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 5.2, c = Math.cos(a), big = 0.034 + 0.014 * rnd(i + 2) + (Math.abs(i - 6) < 2 ? 0.012 : 0); f.part(chunk(big, i + 21).scale(1.2, 0.95, 0.7), i % 4 === 1 ? slate2 : pumice, 'spine_03', [Math.sin(a) * 0.15, n.y - 0.005 - 0.075 * Math.max(0, c) ** 2, n.z - 0.01 + c * 0.14 + 0.045 * Math.max(0, c)]); }
  for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.3, c = Math.cos(a); f.part(ring(0.0125, 0.0036, 12), iron, 'spine_03', M([Math.sin(a) * 0.19, n.y - 0.09 - 0.09 * c ** 3, n.z + 0.045 + c * 0.155], [i % 2 ? 1.2 : 0.2, a, 0.4])); }
  f.part(chunk(0.042, 77).scale(1.5, 1, 0.6), pumice, 'spine_03', [0, n.y - 0.2, n.z + 0.205]);

  const k = f.mark();
  /* ── 어깨: 밖으로 흘러내리며 겹친 돌판 ── */
  for (let i = 0; i < 6; i++) for (let j = -1; j <= 1; j++) { const v = i / 5, r = rnd(i * 5 + j + 9), x = mix(0.14, 0.325, v) + 0.008 * r, y = mix(n.y + 0.012, n.y - 0.1, v ** 1.5) - 0.03 * Math.abs(j), z = n.z - 0.02 + j * mix(0.085, 0.105, v); f.part(soft(mix(0.12, 0.11, v), 0.026 + 0.01 * r, 0.125 + 0.03 * r, 0.006, 1), (i + j + 6) % 3 ? slate : slate2, i < 3 ? 'spine_03' : 'clavicle_l', M([x, y + 0.012 * (i % 2), z], [j * 0.28 + 0.1 * (r - 0.5), j * 0.35, -0.3 - 0.55 * v + 0.12 * (r - 0.5)])); }
  for (const z of [-0.05, 0.05]) f.part(sweep([[0.16, n.y + 0.03, z - 0.02], [0.23, n.y + 0.002, z - 0.015], [0.3, n.y - 0.05, z - 0.02]], [[0.003, 0.004], [0.004, 0.004], [0.002, 0.003]], { seg: 8 }), lava, 'spine_03');
  K.upperArm(P); K.elbow({ mat: rock, r: 0.055 });
  // 팔뚝: 돌로 굳은 살과 가죽 끈 셋
  K.forearm({ mat: rock, th: 0.018, grooves: [{ line: [[0, 0.03], [0.014, 0.1], [-0.01, 0.16], [0.01, 0.23]], w: 0.0035, d: 0.008, mat: lava }, ...[0.08, 0.19].map((y) => ({ line: [[-0.06, y], [0.06, y + 0.01]] as P2[], w: 0.006, d: 0.004, mat: dark }))] });
  K.hand({ mat: flesh, knuckle: slate, k: 1.12 });
  K.cuisse(P); K.knee({ mat: slate, r: 0.062 }); K.greave({ mat: dark, grooves: [0.09, 0.17, 0.25].map((y) => ({ line: [[-0.07, y], [0.07, y + 0.02]] as P2[], w: 0.004, d: 0.006, mat: thread })) }); K.boot({ mat: dark, second: slate, sole: slate2, k: 1.12 });
  f.mirror(k);
}

const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
const both = (l: P3): Record<string, P3> => ({ upperarm_l: l, upperarm_r: [l[0], -l[1], -l[2]] });
/** 쓰러짐: 무릎을 꿇고 버티다가, 식은 돌처럼 굳어 앞으로 무너진다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.35, 'kneel', 0.35], [1.1, 'kneel', 1.0], [2.4, 'kneel', 1.2]], heat: (t) => 1.6 - 1.55 * ramp(0.3, 1.8, t), sway: (t) => ({ up: -0.12 * ramp(1.2, 1.75, t), pitch: 0.75 * ramp(1.2, 1.8, t) ** 1.6 }), bend: (t) => { const s = ramp(0.4, 1.1, t), d = ramp(1.2, 1.8, t); return { spine_03: [0.3 * s, 0, 0], neck_01: [0.2 * s, 0, 0], Head: [0.3 * s - 0.2 * d, 0, 0], ...both([0.2 * s - 0.6 * d, 0, 0.15 * s]) }; } };
export const velkenMoves: Moves = {
  // 서두르지 않는다: 발을 무겁게 디디며 걷는다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.95, heft: 0.75, lean: 0.05, poise: 0.55,
  gait: (ph) => ({ up: -0.012 * Math.abs(Math.sin(ph * PI * 2)), bend: { spine_03: [0.07, 0.05 * Math.sin(ph * PI * 2), 0], Head: [-0.05, -0.04 * Math.sin(ph * PI * 2), 0] } }),
  attacks: [
    // 돌주먹을 크게 휘두른다 / 두 주먹을 모아 내리친다
    { keys: [[0, 'cross', 0], [0.22, 'cross', 0.2], [0.36, 'cross', 0.36], [0.55, 'cross', 0.46], [1.1, 'idle', 0]], hit: 0.34, heat: (t) => 1 + 1.4 * hump(0.34, 0.12, t), sway: (t) => ({ fwd: 0.12 * hump(0.36, 0.14, t), yaw: 0.2 * hump(0.16, 0.12, t) }),
      // 권투 자세의 왼주먹이 얼굴을 다 가린다: 턱 아래로 내려 막는다
      bend: (t) => { const g = ramp(0, 0.1, t) * ramp(1.05, 0.7, t); return { upperarm_l: [0.25 * g, 0, 0], lowerarm_l: [0.6 * g, 0, 0] }; } },
    { keys: [[0, 'chop', 0.05], [0.26, 'chop', 0.3], [0.38, 'chop', 0.52], [0.56, 'chop', 0.56], [1.15, 'idle', 0]], hit: 0.36, heat: (t) => 1 + 1.6 * hump(0.36, 0.12, t), sway: (t) => ({ fwd: 0.1 * hump(0.38, 0.14, t), up: -0.05 * hump(0.4, 0.09, t) }) },
  ],
  death: fall,
  casts: {
    // 화구 열기 · 터뜨리기: 한 주먹을 치켜들었다가 0.35초에 땅으로 내리박는다
    mech_velken: { whole: true, keys: [[0, 'chop', 0.02], [0.2, 'chop', 0.28], [0.36, 'chop', 0.52], [0.62, 'chop', 0.58], [1.05, 'idle', 0]], heat: (t) => 1 + 2.6 * hump(0.36, 0.2, t), sway: (t) => ({ up: 0.05 * hump(0.17, 0.1, t) - 0.2 * ramp(0.24, 0.37, t) * ramp(0.95, 0.6, t), pitch: 0.24 * ramp(0.24, 0.37, t) * ramp(0.95, 0.6, t) }),
      bend: (t) => { const dn = ramp(0.26, 0.37, t) * ramp(0.95, 0.62, t); return { upperarm_l: [0.3 * dn, 0, 0.35 * dn], thigh_l: [-0.3 * dn, 0, 0], thigh_r: [-0.3 * dn, 0, 0], calf_l: [0.5 * dn, 0, 0], calf_r: [0.5 * dn, 0, 0], Head: [-0.15 * dn, 0, 0] }; } },
    // 화산탄: 두 팔을 아래에서 위로 크게 퍼 올려 하늘로 돌을 던진다
    vn_bombs: { keys: [[0, 'idle', 0], [0.2, 'spellIn', 0.2], [0.44, 'roar', 0.4], [0.9, 'roar', 0.7], [1.3, 'idle', 0]], heat: (t) => 1 + 2 * hump(0.42, 0.22, t), sway: (t) => ({ up: -0.1 * hump(0.18, 0.11, t) + 0.05 * hump(0.46, 0.12, t), pitch: 0.14 * hump(0.18, 0.12, t) - 0.08 * hump(0.5, 0.16, t) }),
      bend: (t) => { const lo = hump(0.17, 0.12, t), up = ramp(0.24, 0.46, t) * ramp(1.2, 0.8, t); return { ...both([0.4 * lo - 2.1 * up, 0.4 * up, 0.1 * lo]), lowerarm_l: [-0.3 * up, 0, 0], lowerarm_r: [-0.3 * up, 0, 0], Head: [-0.3 * up, 0, 0], spine_03: [0.16 * lo - 0.14 * up, 0, 0] }; } },
    // 압력 돋우기: 한 발을 높이 들었다가 0.25초에 땅을 쾅 구른다
    vn_stoke: { whole: true, keys: [[0, 'idle', 0], [0.12, 'idle', 0.1], [0.5, 'idle', 0.3], [0.95, 'idle', 0.6]], heat: (t) => 1 + 2.4 * hump(0.27, 0.18, t), sway: (t) => ({ up: 0.04 * hump(0.12, 0.08, t) - 0.13 * ramp(0.19, 0.26, t) * ramp(0.85, 0.5, t), pitch: 0.1 * ramp(0.19, 0.26, t) * ramp(0.85, 0.5, t) }),
      bend: (t) => { const lift = hump(0.13, 0.075, t), dn = ramp(0.2, 0.26, t) * ramp(0.85, 0.5, t); return { thigh_r: [-1.35 * lift - 0.35 * dn, 0, 0], calf_r: [1.3 * lift + 0.55 * dn, 0, 0], thigh_l: [-0.35 * dn, 0, 0], calf_l: [0.6 * dn, 0, 0], ...both([0.3 * lift - 0.35 * dn, 0, 0.35 * lift + 0.45 * dn]), spine_03: [0.15 * dn, 0, 0] }; } },
    // 깨어난 산: 두 주먹을 땅에 박았다가, 산을 끌어올리듯 두 팔을 천천히 하늘로 든다
    ult: { whole: true, keys: [[0, 'chop', 0.05], [0.24, 'chop', 0.4], [0.5, 'chop', 0.56], [0.8, 'roar', 0.35], [1.7, 'roar', 0.8], [2.3, 'idle', 0]], heat: (t) => 1.4 + 2.8 * ramp(0.2, 0.7, t) * ramp(2.3, 1.6, t), sway: (t) => { const dn = ramp(0.12, 0.28, t) * ramp(0.85, 0.5, t); return { up: -0.26 * dn + 0.05 * hump(0.95, 0.2, t), pitch: 0.34 * dn }; },
      bend: (t) => { const dn = ramp(0.12, 0.28, t) * ramp(0.85, 0.5, t), up = ramp(0.55, 0.95, t) * ramp(2.2, 1.7, t); return { ...both([-0.7 * dn - 2.3 * up, 0.35 * up, 0.12 * up]), lowerarm_l: [-0.35 * up, 0, 0], lowerarm_r: [-0.35 * up, 0, 0], thigh_l: [-0.5 * dn, 0, 0], thigh_r: [-0.5 * dn, 0, 0], calf_l: [0.85 * dn, 0, 0], calf_r: [0.85 * dn, 0, 0], spine_03: [0.2 * dn - 0.16 * up, 0, 0], Head: [-0.25 * up, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x55321f, kind: 'hide', rough: 0.74, freq: 70, bump: 1.4 }],
  cloth: [
    // 뒤와 앞을 덮는 두꺼운 가죽 자락
    { bone: 'pelvis', look: 0, len: 0.62, rows: 7, flare: 1.3, stiff: 0.45, wind: 0.35, pleat: [3, 0.008], drop: [0, -1, -0.06], hem: (u) => 0.8 + 0.2 * Math.abs(Math.sin(u * 8.7 + 0.5)), top: [[-0.19, 1.0, 0.0], [-0.17, 1.0, -0.1], [-0.08, 1.0, -0.16], [0.08, 1.0, -0.16], [0.17, 1.0, -0.1], [0.19, 1.0, 0.0]] },
    { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.1, stiff: 0.45, wind: 0.3, pleat: [2, 0.006], drop: [0, -1, 0.08], cling: 0.6, hem: (u) => 0.86 + 0.14 * Math.sin(u * PI), top: [[-0.1, 0.99, 0.15], [0, 0.985, 0.17], [0.1, 0.99, 0.15]] },
  ],
};
/** 귀환 자세 (home.ts): 팔짱을 끼듯 두 주먹을 모으고 서서, 발밑의 화구가 식기를 기다린다 */
export const velkenHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2]], heat: (t) => 1 + 2 * ramp(0.8, 3.4, t), bend: (t) => { const a = ramp(0.2, 1.3, t), up = ramp(3.0, 3.8, t); return { ...both([-0.55 * a - 0.2 * up, -0.35 * a, 0.12 * a]), lowerarm_l: [-1.5 * a, 0, 0], lowerarm_r: [-1.5 * a, 0, 0], Head: [0.22 * a - 0.4 * up, 0, 0], spine_03: [0.06 * a - 0.1 * up, 0, 0] }; } };
