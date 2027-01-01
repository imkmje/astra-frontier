/**
 * 라엘: 천인의 별지기. 이목구비 대신 밤하늘을 담은 둥근 유리 머리, 그 뒤에 아래가 트인 옅은 푸른 고리.
 * 금줄 두른 백자 몸에 별을 뿌린 남색 망토를 걸쳤다. 무기는 없고 맨손으로 별을 건다.
 */
import { press } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import type { Shape } from './physique';
import type { Mats } from './velo';

type P3 = [number, number, number];
const TAU = PI * 2, rnd = (i: number) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
/** 천인의 긴 팔다리와 좁은 허리 */
export const raelShape: Shape = { clavicle: [1.06, 0.98], neck_01: [1.22, 0.9], pelvis: [1, 0.92], spine_01: [1.06, 0.84], spine_02: [1.05, 0.9], spine_03: [1.04, 1, 1.02], upperarm: [1.09, 0.92], lowerarm: [1.13, 0.9], hand: [1.1, 0.96], thigh: [1.22, 0.9], calf: [1.28, 0.9], Head: [1, 1] };
/** 네 갈래로 길고 네 갈래로 짧은 얇은 별 (앞은 +z) */
const spark = (r: number, d: number): THREE.BufferGeometry => { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = r * (i % 4 === 0 ? 1 : i % 2 === 0 ? 0.5 : 0.2); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: d * 0.5, bevelSize: r * 0.03, bevelSegments: 1 }).translate(0, 0, -d / 2); };

export function rael(f: Forge, m: Mats): void {
  const porc = m({ color: 0xf6eedd, kind: 'steel', metal: 0.03, rough: 0.27, freq: 16, bump: 0.3, coat: 1 }), gold = m({ color: 0xddab56, kind: 'steel', metal: 0.95, rough: 0.27, freq: 60, bump: 0.7 }), under = m({ color: 0x232c50, kind: 'cloth', rough: 0.85, freq: 200, bump: 1.1 }), navy = m({ color: 0x1a2550, kind: 'cloth', rough: 0.86, freq: 210, bump: 1.1, chip: { color: 0xe6dcb4, amt: -0.05, freq: 60 } });
  const night = m({ color: 0x0d1a52, kind: 'steel', metal: 0, rough: 0.12, freq: 8, bump: 0.05, coat: 1 }), milk = m({ color: 0x3a55c8, kind: 'glow', glow: 0.32 }), white = m({ color: 0xe8eeff, kind: 'glow', glow: 1.9, pulse: 0.25 }), lamp = m({ color: 0xffd98c, kind: 'glow', glow: 2.1, pulse: 0.12 }), halo = m({ color: 0xa9ccff, kind: 'glow', glow: 1.5, pulse: 0.1 }), glass = m({ color: 0xbcd2ff, kind: 'steel', metal: 0, rough: 0.04, freq: 4, bump: 0, coat: 1, opacity: 0.16 });
  f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, T = { w: 0.0085, h: 0.004, mat: gold }, P = { mat: porc, trim: T };
  /* 몸통: 볼록한 백자 흉갑, 금줄 덩굴, 가운데 별 */
  K.chest({ ...P, pec: 0.026, ridge: 0.008, th: 0.024, grooves: [{ line: [[0.02, 0.27], [0.075, 0.31], [0.12, 0.38], [0.11, 0.46], [0.06, 0.5]], w: 0.003, d: 0.005, mat: gold, both: true }, { line: [[0.05, 0.25], [0.13, 0.29], [0.185, 0.35]], w: 0.0026, d: 0.005, mat: gold, both: true }] });
  { const b = K.at('spine_03', [0, 0.05, 0.176]); f.part(spark(0.062, 0.01), gold, 'spine_03', M(b, [-0.12, 0, 0])); f.part(ball(0.0135, 0.0135, 0.01, 14), lamp, 'spine_03', [b[0], b[1], b[2] + 0.011]); }
  K.lames(4, { ...P, trim: { ...T, w: 0.0055 }, step: 0.042, h: 0.058, w: 0.17 }); K.spine(P); K.belt({ mat: gold, l: 0.036, h: 0.034 });
  /* 높은 깃: 앞이 트이고 금테를 둘렀다 */
  { const n = g.at('neck_01'), W = 30, H = 5, pos: number[] = [], ix: number[] = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const a = 0.42 + i / W * (TAU - 0.84), v = j / H, r = 0.12 + 0.024 * v ** 1.4 + 0.02 * (1 - v) ** 2; pos.push(Math.sin(a) * r * 1.08, n.y - 0.03 + v * (0.115 - 0.025 * Math.cos(a)), n.z + 0.002 + Math.cos(a) * r); } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); f.part(q, porc, 'spine_03'); f.part(sweep(Array.from({ length: 21 }, (_, i): P3 => { const a = 0.42 + i / 20 * (TAU - 0.84), r = 0.144; return [Math.sin(a) * r * 1.08, n.y + 0.085 - 0.025 * Math.cos(a), n.z + 0.002 + Math.cos(a) * r]; }), [[0.0055, 0.0055]], { seg: 44 }), gold, 'spine_03'); f.part(turn([[0.045, -0.04], [0.047, 0], [0.043, 0.05], [0.05, 0.09]], 20), gold, 'neck_01', [0, n.y, n.z]); }
  /* 머리: 밤하늘을 담은 유리 알. 금빛 별 일곱을 선으로 이었다 */
  const H = g.at('Head'), R = 0.142, C: P3 = [0, H.y + 0.145, H.z + 0.012], on = (yaw: number, up: number, r = R): P3 => [C[0] + Math.sin(yaw) * Math.cos(up) * r, C[1] + Math.sin(up) * r, C[2] + Math.cos(yaw) * Math.cos(up) * r];
  f.part(ball(R, R, R, 40), night, 'Head', C); f.part(ball(R * 1.055, R * 1.055, R * 1.055, 40), glass, 'Head', C); f.part(turn([[0.05, 0], [0.062, 0.008], [0.07, 0.022], [0.066, 0.03]], 28), gold, 'Head', [C[0], C[1] - R * 1.04, C[2]]);
  // 은하수: 이마에서 턱으로 비스듬히 흐르는 잔별
  for (let i = 0; i < 120; i++) { const s = (i / 120 - 0.5) * TAU, w = (rnd(i) + rnd(i + 200) - 1) * 0.42, up = Math.asin(Math.max(-0.96, Math.min(0.96, Math.sin(0.95) * Math.cos(s) + Math.cos(0.95) * w))), yaw = s * 0.9 + 0.35 * Math.sin(s * 2), r = 0.0011 + 0.0022 * rnd(i + 60) ** 3; f.part(new THREE.OctahedronGeometry(r, 0), i % 3 ? white : lamp, 'Head', on(yaw, up, R * 1.004)); }
  for (let i = 0; i < 44; i++) { const s = (i / 44 - 0.5) * TAU, up = Math.asin(Math.sin(0.95) * Math.cos(s) * 0.98), p = on(s * 0.9 + 0.35 * Math.sin(s * 2), up, R * 0.988); f.part(ball(0.018 + 0.012 * rnd(i), 0.01 + 0.012 * rnd(i + 9), 0.003, 8), milk, 'Head', M(p, [-up, s * 0.9 + 0.35 * Math.sin(s * 2), 0.5])); }
  { const S: Array<[number, number, number]> = [[-0.62, 0.5, 0.017], [-0.16, 0.66, 0.012], [0.3, 0.34, 0.021], [0.72, 0.52, 0.013], [0.1, -0.1, 0.014], [-0.44, -0.3, 0.018], [0.52, -0.42, 0.013]], L = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [4, 6]]; for (const [y, u, r] of S) f.part(spark(r, 0.003), lamp, 'Head', M(on(y, u, R * 1.012), [-u, y, 0], 1)); for (const [a, b] of L) f.part(sweep([0, 0.5, 1].map((k) => on(S[a][0] + (S[b][0] - S[a][0]) * k, S[a][1] + (S[b][1] - S[a][1]) * k, R * 1.008)), [[0.0013, 0.0013]], { seg: 8 }), lamp, 'Head'); for (const [y, u] of [[2.4, 0.5], [3.1, 0.1], [3.8, 0.45], [3.3, -0.35]]) f.part(spark(0.015, 0.003), lamp, 'Head', M(on(y, u, R * 1.012), [0, y, 0])); }
  // 뒤에 뜬 고리: 아래가 트였다
  f.part(ring(0.232, 0.0052, 72, TAU * 0.8).rotateZ(-PI / 2 + TAU * 0.1), halo, 'Head', [0, C[1] + 0.012, C[2] - 0.085]); for (const s of [1, -1]) { const a = -PI / 2 + s * TAU * 0.1; f.part(spark(0.02, 0.005), gold, 'Head', [Math.cos(a) * 0.232, C[1] + 0.012 + Math.sin(a) * 0.232, C[2] - 0.085]); } f.part(spark(0.034, 0.006), lamp, 'Head', [0, C[1] + 0.244, C[2] - 0.085]);
  /* 팔다리: 세 겹 어깨, 금테 두른 백자 */
  const k = f.mark(); K.shoulder(3, { ...P, size: 1.12, puff: 0.05, step: 0.054, cell: 0.017 }); { const a = g.at('upperarm_l'); f.part(spark(0.036, 0.008), gold, 'upperarm_l', M([a.x + 0.05, a.y + 0.098, a.z + 0.076], [-0.75, 0.35, 0])); }
  K.upperArm({ ...P, trim: { ...T, w: 0.006 } }); K.elbow({ mat: gold, r: 0.047 }); K.forearm({ ...P, flare: 0.026, grooves: [{ line: [[0, 0.05], [0.02, 0.12], [0, 0.2]], w: 0.003, d: 0.005, mat: gold }] }); K.hand({ mat: porc, knuckle: gold, k: 0.92 });
  K.tasset({ ...P, at: [0.02, -0.09], n: 2, len: 0.26, w: 0.056 }); K.cuisse(P); K.knee({ ...P, mat: gold, r: 0.05 }); K.greave({ ...P, flare: 0.016, grooves: [{ line: [[0, 0.09], [0, 0.33]], w: 0.003, d: 0.006, mat: gold }] }); K.boot({ mat: porc, second: gold, sole: gold, k: 0.95 }); f.mirror(k);
  // 망토를 여미는 금빛 줄: 두 어깨에서 등으로
  f.part(sweep([[0.215, 1.5, -0.01], [0.17, 1.515, -0.1], [0, 1.5, -0.158], [-0.17, 1.515, -0.1], [-0.215, 1.5, -0.01]], [[0.03, 0.012]], { seg: 30, up: [0, 1, 0] }), navy, 'spine_03'); for (const s of [1, -1]) f.part(spark(0.03, 0.008), gold, 'spine_03', M([s * 0.17, 1.5, 0.098], [-0.5, s * 0.5, 0]));
}
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
type Bend = Record<string, P3>;
/** 오른팔을 앞으로 든 자세 (up 1 은 어깨 높이, 1.8 은 머리 위) */
const R = (up: number, out: number, el: number): Bend => ({ upperarm_r: [-1.45 * up, 0, -out], lowerarm_r: [-el, 0, 0] }), L = (up: number, out: number, el: number): Bend => ({ upperarm_l: [-1.45 * up, 0, out], lowerarm_l: [-el, 0, 0] });
const fall: Act = { keys: [[0, 'hit', 0.05], [0.3, 'kneel', 0.25], [1, 'kneel', 0.95], [2.1, 'kneel', 1.2]], heat: (t) => (1 + 1.6 * bell(0.12, 0.14, t)) * ramp(1.7, 0.4, t) + 0.05, sway: (t) => ({ up: -0.2 * ramp(1.15, 1.7, t) }), bend: (t) => ({ pelvis: [0, 0, -1.3 * ramp(1.1, 1.7, t)], neck_01: [0.3 * ramp(0.5, 1.1, t), 0, 0], Head: [0.2 * ramp(0.6, 1.3, t), 0, 0.1 * ramp(0.8, 1.4, t)] }) };
export const raelMoves: Moves = {
  // 소리 없이 곧게 걷는다. 고개는 하늘을 보듯 조금 들렸다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.5, heft: 0.05, lean: 0.03, poise: 0.7, death: fall,
  gait: (ph) => ({ up: 0.006 * Math.cos(ph * PI * 4), bend: { spine_03: [-0.04, 0.04 * Math.sin(ph * TAU), 0], Head: [-0.03, -0.04 * Math.sin(ph * TAU), 0] } }),
  attacks: [
    // 오른손을 어깨께로 거두었다가 별빛을 밀어 보낸다 / 왼손으로 바깥으로 튕긴다
    press({ keys: [[0, 'idle', 0.2], [0.95, 'idle', 1.1]], hit: 0.24, heat: (t) => 1 + 0.8 * bell(0.26, 0.12, t), sway: (t) => ({ fwd: 0.06 * hump(0.14, 0.27, 0.4, 0.85, t) }), bend: (t) => { const a = hump(0, 0.13, 0.16, 0.25, t), b = hump(0.14, 0.25, 0.42, 0.88, t); return { ...R(0.55 * a + 1.02 * b, 0.35 * a + 0.05 * b, 1.7 * a + 0.12 * b), spine_03: [0, 0.22 * a - 0.24 * b, 0], Head: [0, -0.18 * a + 0.2 * b, 0], upperarm_l: [0.2 * b, 0, 0.18 * b] }; } }, 0.9),
    press({ keys: [[0, 'idle', 1.2], [0.95, 'idle', 2.1]], hit: 0.24, heat: (t) => 1 + 0.8 * bell(0.26, 0.12, t), sway: (t) => ({ fwd: 0.05 * hump(0.14, 0.27, 0.4, 0.85, t) }), bend: (t) => { const a = hump(0, 0.13, 0.16, 0.25, t), b = hump(0.14, 0.25, 0.42, 0.88, t); return { ...L(0.55 * a + 1.05 * b, -0.25 * a + 0.3 * b, 1.6 * a + 0.1 * b), spine_03: [0, -0.24 * a + 0.22 * b, 0], Head: [0, 0.18 * a - 0.18 * b, 0], upperarm_r: [0.2 * b, 0, -0.18 * b] }; } }, 0.9, undefined, -1),
  ],
  casts: {
    // 별 걸기: 손끝을 머리 위 하늘에 대고, 별이 걸리는 0.3초에 살짝 눌러 놓는다
    mech_rael: { keys: [[0, 'idle', 0.2], [1.05, 'idle', 1.2]], heat: (t) => 1 + 1.4 * hump(0.05, 0.28, 0.5, 0.95, t), sway: (t) => ({ up: 0.035 * hump(0, 0.22, 0.4, 0.9, t) }), bend: (t) => { const a = hump(0, 0.24, 0.5, 1, t), p = bell(0.32, 0.07, t); return { ...R(1.62 * a - 0.2 * p, 0.6 * a, 0.3 * a + 0.3 * p), Head: [-0.24 * a, -0.1 * a, 0], spine_03: [-0.09 * a, 0.12 * a, 0], ...L(0.12 * a, 0.28 * a, 0.3 * a) }; } },
    // 별똥별: 하늘을 움켜쥐고 0.6초에 아래로 끌어내린다
    rl_fall: { keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.4]], heat: (t) => 1 + 1.7 * hump(0.1, 0.4, 0.7, 1.15, t), sway: (t) => ({ up: 0.05 * hump(0, 0.3, 0.4, 0.56, t) - 0.05 * hump(0.45, 0.6, 0.75, 1.15, t), pitch: 0.06 * hump(0.45, 0.6, 0.75, 1.15, t) }), bend: (t) => { const u = hump(0, 0.28, 0.42, 0.6, t), d = hump(0.42, 0.6, 0.82, 1.22, t); return { ...R(1.85 * u + 0.72 * d, 0.25 * u, 0.15 * u + 0.15 * d), ...L(0.5 * u + 0.2 * d, 0.55 * u + 0.4 * d, 0.5 * u + 0.6 * d), Head: [-0.3 * u + 0.16 * d, 0, 0], spine_03: [-0.14 * u + 0.12 * d, 0.14 * u - 0.12 * d, 0], spine_02: [0.06 * d, 0, 0] }; } },
    // 별자리 옮기기: 두 손으로 별자리를 붙들고 한쪽에서 다른 쪽으로 크게 옮긴다
    rl_move: { keys: [[0, 'idle', 0.2], [1.3, 'idle', 1.4]], heat: (t) => 1 + 1.3 * hump(0.05, 0.3, 0.7, 1.15, t), bend: (t) => { const a = hump(0, 0.18, 0.8, 1.2, t), s = -1 + 2 * ramp(0.16, 0.64, t); return { ...R(0.95 * a, 0.15 * a, 0.35 * a), ...L(0.95 * a, 0.15 * a, 0.35 * a), spine_02: [0, -0.24 * a * s, 0], spine_03: [-0.05 * a, -0.34 * a * s, 0], Head: [0, 0.18 * a * s, 0] }; } },
    // 북극성: 두 손을 가슴에 모았다가 하늘로 높이 받쳐 올리고, 별이 박히면 천천히 벌려 내린다
    ult: { whole: true, keys: [[0, 'idle', 0.2], [2.1, 'idle', 2.2]], heat: (t) => 1.2 + 2.2 * hump(0.2, 0.5, 1.3, 2, t), sway: (t) => ({ up: -0.04 * hump(0, 0.16, 0.2, 0.34, t) + 0.16 * hump(0.22, 0.55, 1.2, 1.95, t) }), bend: (t) => { const g = hump(0, 0.16, 0.2, 0.42, t), u = hump(0.2, 0.46, 0.8, 1.35, t), o = hump(0.8, 1.3, 1.5, 2.05, t); return { ...R(0.6 * g + 1.95 * u + 0.75 * o, -0.25 * g + 0.12 * u + 0.75 * o, 1.7 * g + 0.1 * u + 0.2 * o), ...L(0.6 * g + 1.95 * u + 0.75 * o, -0.25 * g + 0.12 * u + 0.75 * o, 1.7 * g + 0.1 * u + 0.2 * o), Head: [0.18 * g - 0.34 * u - 0.16 * o, 0, 0], spine_03: [0.08 * g - 0.16 * u - 0.1 * o, 0, 0], foot_l: [0.35 * u, 0, 0], foot_r: [0.45 * u, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x1a2550, kind: 'cloth', rough: 0.86, freq: 200, bump: 1.1, chip: { color: 0xf0e2b0, amt: -0.04, freq: 42 } }, { color: 0x263468, kind: 'cloth', rough: 0.88, freq: 200, bump: 1.1, chip: { color: 0xf0e2b0, amt: -0.06, freq: 46 } }],
  cloth: [
    // 두 어깨에서 종아리까지 내려오는 망토 · 허리 뒤의 자락 · 앞에서 갈라진 두 자락
    { bone: 'spine_03', look: 0, len: 1.16, rows: 12, flare: 1.75, stiff: 0.12, wind: 0.8, pleat: [6, 0.024], drop: [0, -1, -0.16], top: [[-0.215, 1.5, -0.03], [-0.17, 1.51, -0.115], [-0.09, 1.505, -0.158], [0, 1.5, -0.17], [0.09, 1.505, -0.158], [0.17, 1.51, -0.115], [0.215, 1.5, -0.03]] },
    { bone: 'pelvis', look: 1, len: 0.72, rows: 8, flare: 1.5, stiff: 0.16, wind: 0.6, pleat: [4, 0.016], drop: [0, -1, -0.08], top: [[-0.17, 0.99, 0.0], [-0.14, 0.99, -0.09], [0, 0.99, -0.145], [0.14, 0.99, -0.09], [0.17, 0.99, 0.0]] },
    ...[-1, 1].map((s) => ({ bone: 'pelvis', look: 1, len: 0.66, rows: 7, flare: 1.4, stiff: 0.2, wind: 0.5, pleat: [2, 0.012] as [number, number], drop: [0.1 * s, -1, 0.08] as P3, top: [[0.03 * s, 0.97, 0.155], [0.1 * s, 0.975, 0.128], [0.16 * s, 0.985, 0.05]].sort((a, b) => a[0] - b[0]) as P3[] })),
  ],
};
/** 귀환 자세 (home.ts): 한 손을 들어 별 셋을 차례로 걸고, 이어진 별자리를 올려다본다 */
export const raelHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.2]], heat: (t) => 1 + 1.5 * ramp(1, 3.4, t), bend: (t) => { const a = ramp(0.2, 0.7, t) * ramp(3.6, 3, t), p = bell(0.9, 0.12, t) + bell(1.5, 0.12, t) + bell(2.1, 0.12, t), s = Math.sin((t - 0.9) * 2.6) * ramp(0.6, 0.9, t) * ramp(2.6, 2.2, t), o = ramp(3, 3.6, t); return { ...R(1.5 * a + 0.35 * o, 0.25 * a + 0.35 * s + 0.35 * o, 0.35 * a + 0.35 * p + 0.2 * o), ...L(0.35 * o, 0.35 * o, 0.2 * o), Head: [-0.26 * Math.max(a, o), 0.16 * s, 0], spine_03: [-0.07 * Math.max(a, o), 0, 0] }; } };
