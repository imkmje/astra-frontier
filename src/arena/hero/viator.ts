/** 비아토르: 순례 인도자. 흰 두건과 이목구비 없는 금빛 가면, 나무 염주, 가죽끈에 멘 자루, 등불을 매단 긴 지팡이. 날지 않고 걷는다 */
import * as THREE from 'three';
import { ball, ring, soft, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';
import { hew, SNAP } from './hew';

type P3 = [number, number, number];
/** 천인의 긴 팔다리와 가는 몸통. 순례자라 어깨가 조금 앞으로 굽었다 */
export const viatorShape: Shape = { clavicle: [1.02, 0.96], neck_01: [1.18, 0.9], pelvis: [1, 0.92], spine_01: [1.07, 0.82], spine_02: [1.06, 0.86], spine_03: [1.03, 0.95], upperarm: [1.09, 0.9], lowerarm: [1.13, 0.88], hand: [1.08, 0.94], thigh: [1.23, 0.86], calf: [1.29, 0.85], Head: [1, 0.86] };
/** (u, v) 로 짠 겉감: 안팎이 다 보이게 두 겹 */
function sheet(at: (u: number, v: number) => P3, U: number, V: number): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) pos.push(...at(i / U, j / V));
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; ix.push(a, c, b, b, c, d, a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export function viator(f: Forge, m: Mats): void {
  const linen = m({ color: 0xe6dfcc, kind: 'cloth', rough: 0.93, freq: 250, bump: 1.25 }), hoodM = m({ color: 0xf0ebdd, kind: 'cloth', rough: 0.95, freq: 300, bump: 1.4, two: true }), wrap = m({ color: 0xc9b891, kind: 'cloth', rough: 0.96, freq: 420, bump: 1.6 });
  const gold = m({ color: 0xcfa24c, kind: 'steel', metal: 1, rough: 0.17, freq: 24, bump: 0.25, coat: 1 }), dark = m({ color: 0x3a2a14, kind: 'steel', metal: 0.7, rough: 0.5, freq: 60, bump: 1 }), leather = m({ color: 0x5b3d26, kind: 'hide', rough: 0.72, freq: 130, bump: 1.1 }), wood = m({ color: 0x7a5632, kind: 'hide', rough: 0.8, freq: 46, bump: 1.5 }), bead = m({ color: 0x9a6a34, kind: 'steel', metal: 0.25, rough: 0.35, freq: 40, bump: 0.5, coat: 0.7 });
  const flame = m({ color: 0xffc46a, kind: 'glow', glow: 3.4, pulse: 0.3 });
  f.suit(linen, wrap); const K = new Kit(f), g = f.fig, P = { mat: linen };
  // 겹쳐 여민 윗옷: 가슴에 비스듬한 깃 두 줄
  K.chest({ ...P, pec: 0.012, ridge: 0.004, th: 0.02, grooves: [{ line: [[0.1, 0.56], [0.03, 0.42], [-0.05, 0.25]], w: 0.004, d: 0.008, mat: wrap }, { line: [[-0.1, 0.56], [-0.045, 0.46]], w: 0.004, d: 0.008, mat: wrap }] });
  K.lames(3, { ...P, step: 0.046, h: 0.06 }); K.spine(P); K.belt({ mat: leather, l: 0.03, h: 0.045 });
  // 가면: 금빛 거울 알. 이마에서 턱으로 실금 하나
  const H = g.at('Head');
  K.egg({ mat: gold, grow: 0.003, tall: 1.08, chin: 0.62, grooves: [{ line: [[0.002, 0.25], [0.008, 0.19], [-0.005, 0.13], [0.004, 0.07], [0, 0.03]], w: 0.0022, d: 0.004, mat: dark }] });
  // 두건: 얼굴만 타원으로 열리고 목을 감싸 어깨로 흘러내린다
  f.part(sheet((u, v) => {
    const open = Math.sin(Math.min(1, Math.max(0, (v - 0.1) / 0.6)) * PI) ** 0.55, e = 0.06 + 0.86 * open, a = e + u * (PI * 2 - 2 * e);
    const dome = Math.sin(Math.min(1, v * 1.55 + 0.07) * PI / 2) ** 0.75, r = 0.152 * dome * (1 - 0.24 * ramp(0.58, 0.84, v)) + 0.07 * ramp(0.82, 1, v) + 0.004 * Math.sin(a * 9 + v * 7) * ramp(0.4, 1, v);
    return [Math.sin(a) * r * 0.95, H.y + 0.292 - 0.43 * v, H.z - 0.014 + Math.cos(a) * r * 1.07 + 0.012 * open * Math.max(0, Math.cos(a))];
  }, 34, 13), hoodM, 'Head');
  // 얼굴 둘레의 도톰한 단
  f.part(sweep(Array.from({ length: 25 }, (_, i): P3 => { const a = i / 24 * PI * 2; return [Math.sin(a) * 0.098, H.y + 0.135 + Math.cos(a) * 0.118, H.z + 0.118 - 0.05 * Math.sin(a) ** 2]; }), [[0.012, 0.012]], { seg: 48 }), hoodM, 'Head');
  // 어깨를 덮는 짧은 자락
  f.part(sheet((u, v) => { const a = u * PI * 2, s = Math.sin(a), c = Math.cos(a), w = v * v; return [s * (0.092 + 0.2 * w), 1.585 - 0.03 * v - 0.14 * w - 0.02 * w * Math.abs(c), -0.012 + c * (0.092 + 0.115 * w) + 0.004 * Math.sin(a * 11) * w]; }, 36, 6), hoodM, 'spine_03');
  // 염주: 가슴으로 늘어진 나무 알
  for (let i = 0; i < 19; i++) { const a = (i / 18 - 0.5) * 3.9, c = Math.max(0, Math.cos(a)); f.part(ball(i % 6 === 3 ? 0.019 : 0.0145, undefined, undefined, 10), i % 6 === 3 ? gold : bead, 'spine_03', [Math.sin(a) * 0.168, 1.455 - 0.11 * c * c, 0.02 + Math.cos(a) * 0.125 + 0.068 * c]); }
  // 가죽끈과 자루
  f.part(sweep([[0.185, 1.5, 0.02], [0.13, 1.42, 0.165], [0.02, 1.27, 0.2], [-0.1, 1.1, 0.165], [-0.19, 0.98, 0.06]], [[0.024, 0.007]], { seg: 20, up: [0, 0, 1] }), leather, 'spine_02');
  f.part(sweep([[0.185, 1.5, 0.02], [0.15, 1.46, -0.15], [0.0, 1.25, -0.185], [-0.13, 1.08, -0.14], [-0.19, 0.98, 0.06]], [[0.024, 0.007]], { seg: 20, up: [0, 0, -1] }), leather, 'spine_02');
  f.part(soft(0.085, 0.2, 0.16, 0.03, 3), wrap, 'pelvis', [-0.225, 0.9, 0.02]); f.part(soft(0.09, 0.07, 0.165, 0.02, 2), leather, 'pelvis', [-0.228, 0.975, 0.02]); f.part(ball(0.012, undefined, undefined, 8), gold, 'pelvis', [-0.272, 0.95, 0.02]);
  const k = f.mark();
  K.shoulder(1, { ...P, size: 0.92, puff: 0.02 }); K.upperArm(P); K.elbow({ mat: wrap, r: 0.047 }); K.forearm({ mat: wrap, th: 0.012, grooves: [0.07, 0.12, 0.17].map((y) => ({ line: [[-0.06, y], [0.06, y + 0.02]] as Array<[number, number]>, w: 0.003, d: 0.005 })) }); K.hand({ mat: wrap, knuckle: wrap, k: 0.92 });
  K.cuisse(P); K.knee({ mat: wrap, r: 0.045 }); K.greave({ mat: wrap, grooves: [0.1, 0.17, 0.24, 0.31].map((y) => ({ line: [[-0.07, y], [0.07, y + 0.025]] as Array<[number, number]>, w: 0.003, d: 0.005 })) }); K.boot({ mat: leather, second: wrap, sole: dark, k: 0.96 }); f.mirror(k);
  // 지팡이: 손 아래로 땅까지, 위로 머리 위까지. 끝이 굽어 등불 하나가 달렸다
  const h = gripOf(f), at = (z: number, x = 0, y = 0): P3 => [h[0] + x, h[1] + y, h[2] + z];
  f.part(turn([[0.013, -1.02], [0.017, -0.6], [0.0185, 0.2], [0.016, 0.74]], 10).rotateX(PI / 2), wood, 'hand_r', h); f.part(turn([[0.001, -1.06], [0.016, -1.02], [0.016, -0.96]], 10).rotateX(PI / 2), dark, 'hand_r', h);
  for (const z of [-0.08, 0.1]) f.part(turn([[0.02, -0.02], [0.023, 0], [0.02, 0.02]], 10).rotateX(PI / 2), leather, 'hand_r', at(z));
  f.part(sweep([at(0.72), at(0.86, 0, 0.01), at(0.95, 0, 0.07), at(0.94, 0, 0.15), at(0.87, 0, 0.185)], [[0.016, 0.016], [0.014, 0.014], [0.011, 0.011]], { seg: 18 }), wood, 'hand_r');
  f.part(sweep([at(0.87, 0, 0.185), at(0.8, 0, 0.19)], [[0.003, 0.003]], { seg: 2 }), dark, 'hand_r');
  f.part(turn([[0.001, 0.045], [0.03, 0.03], [0.034, 0.022], [0.026, 0.018]], 8).rotateX(PI / 2), dark, 'hand_r', at(0.755, 0, 0.19)); f.part(turn([[0.024, -0.05], [0.03, -0.045], [0.03, -0.04], [0.001, -0.04]], 8).rotateX(PI / 2), dark, 'hand_r', at(0.74, 0, 0.19));
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; f.part(sweep([at(0.695, Math.cos(a) * 0.026, 0.19 + Math.sin(a) * 0.026), at(0.775, Math.cos(a) * 0.026, 0.19 + Math.sin(a) * 0.026)], [[0.0028, 0.0028]], { seg: 2 }), dark, 'hand_r'); }
  f.part(ball(0.02, 0.02, 0.03, 12), flame, 'hand_r', at(0.735, 0, 0.19)); f.part(ring(0.012, 0.003, 12), dark, 'hand_r', at(0.81, 0, 0.19));
}
const G: P3 = [-0.826, 1.418, -0.058];
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 쓰러짐: 지팡이에 기대 무릎을 꿇고, 고개를 떨군 뒤 옆으로 눕는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.8, 'kneel', 0.95], [2.1, 'kneel', 1.2]], point: (t) => [1 - ramp(1, 1.5, t), 1.45, 0], sway: (t) => ({ up: -0.2 * ramp(1.05, 1.55, t) }), bend: (t) => ({ pelvis: [0, 0, 1.3 * ramp(1, 1.55, t)], neck_01: [0.34 * ramp(0.5, 1.2, t), 0, 0], Head: [0.25 * ramp(0.6, 1.3, t), 0, 0] }) };
export const viatorMoves: Moves = {
  // 지팡이를 세워 짚고 걷는다: 걸음마다 지팡이 쥔 팔이 조금 앞서 나간다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.2, heft: 0.3, lean: 0.035, poise: 0.72, point: { idle: [1, 1.5, 0.06], run: [1, 1.36, 0.02] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.2], b: [G[0], G[1], G[2] + 0.92], color: 0xffd28a }],
  gait: (ph) => ({ bend: { upperarm_r: [-0.2 * Math.sin(ph * PI * 2), 0, 0], spine_03: [0.05, 0, 0] } }),
  attacks: [
    // 지팡이를 옆으로 휘둘러 친다 / 머리 위에서 내리친다
    { keys: [[0, 'slashA', 0], [0.2, 'slashA', 0.19], [0.34, 'slashA', 0.36], [0.45, 'slashA', 0.43], [0.64, 'slashAr', 0.35], [1, 'slashAr', 0.95]], hit: 0.21, two: 0.7, point: () => [1, 0.25, 0], trail: [[0.09, 0.36]] },
    { keys: [...hew(0, 0.2, 0.34, 0.52), [1.05, 'idle', 0]], hit: 0.34, two: 0.85, point: (t) => [1, 1.4 - 1.6 * ramp(0.25, 0.37, t), 0], trail: [[0.2, 0.44]], sway: (t) => ({ fwd: 0.12 * hump(0.36, 0.14, t) }) },
  ],
  death: fall,
  casts: {
    // 지팡이 내리치기: 두 손으로 지팡이를 높이 들었다가 0.4초에 땅에 내리꽂는다
    wa_staff: { whole: true, two: 0.9, keys: [...hew(0, 0.22, 0.4, 0.6, 0.12), [1.0, 'idle', 0]], point: (t) => [1, t < 0.27 ? 1.55 : t < 0.7 ? -0.35 : 1.4, 0], trail: [[0.24, 0.46]], heat: (t) => 1 + 1.4 * hump(0.4, 0.14, t),
      sway: (t) => ({ up: 0.1 * hump(0.2, 0.12, t) - 0.09 * hump(0.44, 0.1, t), fwd: 0.16 * ramp(0.26, 0.4, t) * ramp(0.95, 0.6, t), pitch: 0.16 * ramp(0.28, 0.42, t) * ramp(0.95, 0.6, t) }) },
    // 순례길: 지팡이로 먼 곳을 가리키고, 고개를 그쪽으로 든다
    mech_viator: { keys: [[0, 'idle', 0], [0.2, 'cross', 0.3], [0.6, 'cross', 0.36], [0.95, 'idle', 0.2]], point: (t) => [1, t < 0.7 ? 0.12 : 1.45, 0], heat: (t) => 1 + 1.2 * hump(0.35, 0.2, t), sway: (t) => ({ fwd: 0.06 * hump(0.35, 0.2, t) }),
      bend: (t) => { const a = hump(0.36, 0.22, t); return { Head: [-0.14 * a, 0, 0], spine_03: [-0.05 * a, 0.12 * a, 0], upperarm_l: [0.2 * a, 0, 0.2 * a] }; } },
    // 앞장서는 빛: 등불 달린 지팡이를 머리 위로 높이 들어 올리고 잠깐 멈춘다
    wa_light: { keys: [[0, 'idle', 0], [0.25, 'idle', 0.35], [0.8, 'idle', 0.7], [1.2, 'idle', 0.2]], point: () => [1, 1.6, 0], heat: (t) => 1 + 2.2 * ramp(0.15, 0.4, t) * ramp(1.15, 0.8, t), sway: (t) => ({ up: 0.07 * ramp(0.1, 0.4, t) * ramp(1.15, 0.85, t) }),
      bend: (t) => { const a = ramp(0.1, 0.38, t) * ramp(1.15, 0.85, t); return { upperarm_r: [-1.75 * a, 0, 0.45 * a], lowerarm_r: [-0.4 * a, 0, 0], Head: [-0.22 * a, 0, 0], spine_03: [-0.1 * a, 0, 0], upperarm_l: [0.25 * a, 0, 0.35 * a] }; } },
    // 끝없는 행렬: 지팡이를 세 번 땅에 짚어 길을 열고, 앞을 가리키며 한 걸음 내딛는다
    ult: { whole: true, keys: [[0, 'idle', 0], [0.28, 'chop', 0.86], [0.38 - SNAP, 'chop', 0.97], [0.38, 'chop', 0], [0.5, 'chop', 0.15], [0.58, 'chop', 0.2], [0.75, 'cross', 0.3], [1.5, 'cross', 0.4], [2.1, 'idle', 0.3]], point: (t) => [1, t < 0.34 ? 1.5 : t < 0.7 ? -0.3 : t < 1.6 ? 0.08 : 1.45, 0], trail: [[0.3, 0.55]], heat: (t) => 1.4 + 2 * hump(0.5, 0.2, t) + 1.2 * ramp(0.7, 1, t) * ramp(2, 1.5, t),
      sway: (t) => ({ up: 0.08 * hump(0.3, 0.12, t) - 0.08 * hump(0.52, 0.1, t), fwd: 0.2 * ramp(0.7, 1.1, t) * ramp(2.1, 1.6, t), pitch: 0.1 * hump(0.52, 0.12, t) }),
      bend: (t) => { const a = ramp(0.75, 1.05, t) * ramp(2, 1.55, t); return { Head: [-0.12 * a, 0, 0], upperarm_l: [0.3 * a, 0, 0.5 * a], lowerarm_l: [-0.3 * a, 0, 0] }; } },
  },
  clothLooks: [{ color: 0xe6dfcc, kind: 'cloth', rough: 0.93, freq: 210, bump: 1.2 }, { color: 0xf0ebdd, kind: 'cloth', rough: 0.95, freq: 260, bump: 1.3 }, { color: 0xc9b891, kind: 'cloth', rough: 0.96, freq: 300, bump: 1.4 }],
  cloth: [
    // 발목까지 오는 긴 옷자락(뒤와 옆) · 앞자락 · 두건에서 등으로 내려온 자락
    { bone: 'pelvis', look: 0, len: 0.9, rows: 9, flare: 1.45, stiff: 0.1, wind: 0.85, pleat: [6, 0.022], drop: [0, -1, -0.08], top: [[-0.175, 0.99, 0.03], [-0.15, 0.99, -0.07], [-0.08, 0.99, -0.135], [0, 0.99, -0.15], [0.08, 0.99, -0.135], [0.15, 0.99, -0.07], [0.175, 0.99, 0.03]] },
    { bone: 'pelvis', look: 0, len: 0.82, rows: 8, flare: 1.3, stiff: 0.14, wind: 0.7, pleat: [4, 0.02], drop: [0, -1, 0.05], top: [[-0.13, 0.97, 0.1], [-0.05, 0.965, 0.15], [0.05, 0.965, 0.15], [0.13, 0.97, 0.1]] },
    { bone: 'pelvis', look: 2, len: 0.5, rows: 6, flare: 1.05, stiff: 0.25, wind: 0.6, pleat: [2, 0.012], drop: [0, -1, 0.06], top: [[-0.045, 0.955, 0.158], [0, 0.953, 0.164], [0.045, 0.955, 0.158]] },
    { bone: 'spine_03', look: 1, len: 0.42, rows: 6, flare: 1.15, stiff: 0.2, wind: 0.8, drop: [0, -1, -0.12], hem: (u) => 1 - 0.35 * Math.abs(u - 0.5) * 2, top: [[-0.2, 1.46, -0.1], [-0.11, 1.47, -0.17], [0, 1.475, -0.19], [0.11, 1.47, -0.17], [0.2, 1.46, -0.1]] },
  ],
};
/** 귀환 자세 (home.ts): 지팡이를 앞에 세워 짚고 두 손을 얹은 채 고개를 숙인다 */
export const viatorHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.2]], point: () => [1, 1.5, 0], heat: (t) => 1 + 1.4 * ramp(1.2, 3.4, t),
  bend: (t) => { const a = ramp(0.2, 1.2, t); return { Head: [0.3 * a, 0, 0], neck_01: [0.12 * a, 0, 0], spine_03: [0.08 * a, 0, 0], upperarm_l: [0.5 * a, 0, -0.45 * a], lowerarm_l: [-1.1 * a, 0, 0] }; } };
