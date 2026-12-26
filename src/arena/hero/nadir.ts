/** 나디르: 거꾸로 걷는 이. 머리는 놋쇠 꼭지에 매달린 검은 수정 추, 몸은 해진 검은 망토. 발이 땅에 닿지 않고 떠다닌다 */
import * as THREE from 'three';
import { ball, ring, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';

type P3 = [number, number, number];
/** 위상 종족의 가늘고 긴 몸: 어깨가 좁고 팔과 목이 길다 */
export const nadirShape: Shape = { clavicle: [0.94, 0.92], neck_01: [1.24, 0.84], pelvis: [1, 0.86], spine_01: [1.06, 0.8], spine_02: [1.05, 0.84], spine_03: [1.02, 0.9], upperarm: [1.1, 0.84], lowerarm: [1.16, 0.82], hand: [1.14, 0.9], thigh: [1.08, 0.84], calf: [1.1, 0.8], Head: [1, 0.8] };
function sheet(at: (u: number, v: number) => P3, U: number, V: number): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) pos.push(...at(i / U, j / V));
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; ix.push(a, c, b, b, c, d, a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const CYAN = 0x7fe4ff;
export function nadir(f: Forge, m: Mats): void {
  const crack = { freq: 9, w: 0.035, color: CYAN, glow: 2.6, spread: 0.5, dark: 0.85 };
  const robe = m({ color: 0x14161f, kind: 'cloth', rough: 0.96, freq: 320, bump: 1.6 }), cowl = m({ color: 0x191b27, kind: 'cloth', rough: 0.97, freq: 380, bump: 1.8, two: true }), skin = m({ color: 0x0e1016, kind: 'hide', rough: 0.6, freq: 90, bump: 1, crack: { ...crack, freq: 22, w: 0.012, glow: 1.6, spread: 0.3 } });
  const stone = m({ color: 0x10131b, kind: 'stone', rough: 0.14, metal: 0.2, freq: 18, bump: 0.5, coat: 1, crack }), brass = m({ color: 0x9a7a44, kind: 'steel', metal: 1, rough: 0.34, freq: 60, bump: 0.9 }), glow = m({ color: CYAN, kind: 'glow', glow: 3, pulse: 0.25 });
  f.suit(robe, skin); const K = new Kit(f), g = f.fig, P = { mat: skin };
  K.chest({ ...P, pec: 0.01, ridge: 0.01, th: 0.018, grooves: [{ line: [[0, 0.55], [0, 0.24]], w: 0.003, d: 0.007, mat: glow }, { line: [[0.03, 0.5], [0.1, 0.44], [0.16, 0.46]], w: 0.0025, d: 0.006, mat: glow, both: true }] });
  K.lames(3, { ...P, step: 0.044, h: 0.058, w: 0.15 }); K.spine(P); K.belt({ mat: brass, l: 0.022, h: 0.03 });
  // 머리: 여섯 모로 깎인 검은 수정 추. 아래가 뾰족하고 위가 넓다. 놋쇠 꼭지와 위로 뻗은 줄
  const H = g.at('Head'), at = (y: number, z = 0): P3 => [0, H.y + y, H.z + z];
  f.part(turn([[0.001, -0.07], [0.05, -0.02], [0.098, 0.07], [0.118, 0.2], [0.112, 0.262], [0.07, 0.292], [0.001, 0.296]], 6, 0.2), stone, 'Head', at(0));
  f.part(turn([[0.072, 0.286], [0.078, 0.3], [0.05, 0.318], [0.034, 0.345], [0.02, 0.356], [0.012, 0.39], [0.02, 0.398], [0.012, 0.41], [0.001, 0.412]], 14), brass, 'Head', at(0));
  f.part(sweep([at(0.41), at(0.66)], [[0.0028, 0.0028]], { seg: 2 }), brass, 'Head'); f.part(ring(0.016, 0.004, 14), brass, 'Head', at(0.68));
  for (const [x, y, s] of [[0.19, 0.2, 0.03], [-0.21, 0.08, 0.024], [0.16, -0.02, 0.018]]) f.part(turn([[0.001, -s * 1.6], [s * 0.7, -s * 0.2], [s * 0.8, s * 0.9], [0.001, s * 1.2]], 5, 0.2), stone, 'spine_03', [x, H.y + y, H.z - 0.1]);
  // 깃: 수정 밑을 감싸 높이 선 해진 망토 자락
  const n = g.at('neck_01');
  f.part(sheet((u, v) => { const a = 0.5 + u * (PI * 2 - 1), s = Math.sin(a), c = Math.cos(a), w = 1 - v, rag = 0.03 * Math.abs(Math.sin(a * 7.3)) + 0.02 * Math.abs(Math.sin(a * 17.1)); return [s * (0.105 + 0.11 * w * w), n.y + 0.14 - rag * (1 - w) - 0.2 * w + 0.03 * (1 - w) * -c, n.z - 0.01 + c * (0.1 + 0.085 * w * w)]; }, 34, 6), cowl, 'spine_03');
  const k = f.mark();
  K.shoulder(1, { ...P, size: 0.8, puff: 0.01 }); K.upperArm(P); K.elbow({ mat: skin, r: 0.04 }); K.forearm({ mat: skin, th: 0.01, grooves: [{ line: [[0, 0.05], [0.012, 0.14], [-0.006, 0.23]], w: 0.003, d: 0.006, mat: glow }] }); K.hand({ mat: skin, knuckle: skin, k: 0.9 });
  f.part(ball(0.012, undefined, undefined, 8), glow, 'hand_l', K.at('hand_l', [0, -0.05, 0.02]));
  K.cuisse(P); K.knee({ mat: skin, r: 0.04 }); K.greave(P); K.boot({ mat: skin, second: skin, sole: skin, k: 0.9 }); f.mirror(k);
}
const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
const both = (l: P3): Record<string, P3> => ({ upperarm_l: l, upperarm_r: [l[0], -l[1], -l[2]] });
/** 쓰러짐: 떠 있던 힘이 끊겨 툭 떨어지고, 무릎이 꺾이며 옆으로 무너진다 */
const fall: Act = { keys: [[0, 'hit', 0.1], [0.3, 'kneel', 0.4], [0.9, 'kneel', 0.9], [2.1, 'kneel', 1.2]], sway: (t) => ({ up: 0.08 * hump(0.12, 0.08, t) - 0.18 * ramp(1.1, 1.6, t) }), bend: (t) => { const s = ramp(0.5, 1.1, t), f = ramp(1.1, 1.7, t) ** 2; return { pelvis: [0, 0, -1.3 * f], spine_03: [0.16 * s, 0, -0.2 * f], Head: [0.4 * s, 0, -0.25 * f] }; } };
/** 평타의 몸짓 */
const swayOf = (t: number) => ({ up: 0.04 * hump(0.1, 0.1, t), fwd: 0.05 * hump(0.28, 0.12, t) });
export const nadirMoves: Moves = {
  // 걷지 않는다: 땅에서 한 뼘 떠서 미끄러진다
  idle: 'spellIdle', calm: 'idle', run: 'idle', stride: 3.2, lean: 0.07, poise: 0.95, hover: 0.2,
  attacks: [
    // 손바닥을 뒤집어 밀어 올린다 / 반대 손으로 내리누른다
    { keys: [[0, 'spellIn', 0.02], [0.1, 'spellIn', 0.12], [0.26, 'spellIn', 0.5], [0.46, 'spellShoot', 0.3], [0.9, 'spellIdle', 0.2]], hit: 0.26, heat: (t) => 1 + 1.2 * hump(0.26, 0.12, t), sway: swayOf },
    { keys: [[0, 'spellIdle', 0.2], [0.12, 'cross', 0.16], [0.27, 'cross', 0.36], [0.45, 'cross', 0.5], [0.9, 'spellIdle', 0.2]], hit: 0.27, heat: (t) => 1 + 1.2 * hump(0.27, 0.12, t), sway: swayOf },
  ],
  death: fall,
  casts: {
    // 들어 올리기 · 던지기: 낮게 내린 두 손을 0.35초에 머리 위로 뒤집어 올린다
    mech_nadir: { keys: [[0, 'spellIdle', 0.2], [0.3, 'spellIn', 0.4], [0.9, 'spellIdle', 0.4], [1.2, 'spellIdle', 0.7]], heat: (t) => 1 + 2 * ramp(0.1, 0.35, t) * ramp(1.1, 0.8, t), sway: (t) => ({ up: 0.09 * ramp(0.1, 0.38, t) * ramp(1.15, 0.8, t) }),
      bend: (t) => { const a = ramp(0.06, 0.36, t) * ramp(1.1, 0.75, t), lo = hump(0.05, 0.07, t); return { ...both([-1.75 * a + 0.3 * lo, 0.3 * a, 0]), lowerarm_l: [-0.35 * a, 0, 0], lowerarm_r: [-0.35 * a, 0, 0], Head: [-0.2 * a, 0, 0], spine_03: [-0.08 * a, 0, 0] }; } },
    // 짓누르기: 한 손을 높이 들었다가 0.4초에 손바닥으로 내리누른다
    nd_press: { keys: [[0, 'spellIdle', 0.2], [0.24, 'spellIn', 0.3], [0.42, 'spellShoot', 0.2], [0.8, 'spellShoot', 0.4], [1.15, 'spellIdle', 0.2]], heat: (t) => 1 + 1.8 * hump(0.4, 0.16, t), sway: (t) => ({ up: 0.1 * hump(0.2, 0.12, t) - 0.08 * hump(0.46, 0.1, t), pitch: 0.12 * ramp(0.32, 0.44, t) * ramp(1.1, 0.8, t) }),
      bend: (t) => { const up = hump(0.2, 0.13, t), dn = ramp(0.32, 0.43, t) * ramp(1.1, 0.8, t); return { upperarm_r: [-2.2 * up - 0.75 * dn, 0, -0.15 * up], lowerarm_r: [-0.2 * up - 0.3 * dn, 0, 0], spine_03: [-0.1 * up + 0.18 * dn, 0, 0], Head: [-0.15 * up + 0.2 * dn, 0, 0], upperarm_l: [0.35 * (up + dn), 0, 0.2 * dn] }; } },
    // 한데 모으기: 두 팔을 넓게 벌렸다가 가슴 앞으로 끌어모은다
    nd_gather: { keys: [[0, 'spellIdle', 0.2], [0.2, 'spellIn', 0.2], [0.55, 'spellIn', 0.5], [1.1, 'spellIdle', 0.3]], heat: (t) => 1 + 1.6 * ramp(0.2, 0.5, t) * ramp(1.1, 0.85, t), sway: (t) => ({ fwd: -0.06 * ramp(0.25, 0.6, t) * ramp(1.1, 0.85, t) }),
      bend: (t) => { const open = hump(0.16, 0.11, t), close = ramp(0.26, 0.6, t) * ramp(1.1, 0.85, t); return { ...both([-1.1 * (open + close), 0.95 * open - 0.5 * close, 0]), lowerarm_l: [-0.7 * close, 0, 0], lowerarm_r: [-0.7 * close, 0, 0], spine_03: [-0.08 * open + 0.1 * close, 0, 0] }; } },
    // 세 번 뒤집히는 하늘: 높이 떠올라, 0.6초부터 1.2초마다 두 손을 들어 올렸다가 0.4초 뒤에 내리친다
    ult: { whole: true, keys: [[0, 'spellIdle', 0.1], [1.9, 'spellIdle', 1.9], [1.95, 'spellIdle', 0.1], [3.8, 'spellIdle', 1.9], [4.3, 'spellIdle', 0.3]], heat: (t) => 1.5 + 2 * [0, 1, 2].reduce((s, k) => s + hump(0.8 + k * 1.2, 0.3, t), 0),
      sway: (t) => ({ up: 0.42 * ramp(0, 0.5, t) * ramp(4.3, 3.7, t) + [0, 1, 2].reduce((s, k) => s + 0.1 * hump(0.8 + k * 1.2, 0.2, t) - 0.12 * hump(1.05 + k * 1.2, 0.09, t), 0) }),
      bend: (t) => { let up = 0, dn = 0; for (const k of [0, 1, 2]) { const o = k * 1.2; up += ramp(0.4 + o, 0.75 + o, t) * ramp(1.0 + o, 0.9 + o, t); dn += hump(1.05 + o, 0.1, t); } return { ...both([-0.5 - 1.5 * up + 0.3 * dn, 0.35 * up, 0]), lowerarm_l: [-0.3 - 0.2 * up, 0, 0], lowerarm_r: [-0.3 - 0.2 * up, 0, 0], Head: [-0.22 * up + 0.25 * dn, 0, 0], spine_03: [-0.1 * up + 0.16 * dn, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x14161f, kind: 'cloth', rough: 0.96, freq: 260, bump: 1.5 }, { color: 0x1b1e2b, kind: 'cloth', rough: 0.97, freq: 300, bump: 1.7 }],
  cloth: [
    // 발밑까지 끌리는 해진 망토(뒤) · 어깨에서 앞으로 흘러내린 두 자락 · 다리를 가리는 속자락
    { bone: 'spine_03', look: 0, len: 1.42, rows: 11, flare: 1.7, stiff: 0.05, wind: 1.2, pleat: [7, 0.026], drop: [0, -1, -0.1], hem: (u) => 0.72 + 0.28 * Math.abs(Math.sin(u * 19.7 + 0.6)) * (0.6 + 0.4 * Math.abs(Math.sin(u * 7.1))), top: [[-0.23, 1.45, -0.02], [-0.19, 1.47, -0.12], [-0.1, 1.48, -0.17], [0, 1.48, -0.185], [0.1, 1.48, -0.17], [0.19, 1.47, -0.12], [0.23, 1.45, -0.02]] },
    { bone: 'spine_03', look: 1, len: 0.95, rows: 8, flare: 1.15, stiff: 0.1, wind: 0.9, pleat: [3, 0.02], drop: [0.08, -1, 0.1], hem: (u) => 0.6 + 0.4 * Math.abs(Math.sin(u * 9.3 + 1)), top: [[0.235, 1.45, 0.0], [0.2, 1.47, 0.09], [0.12, 1.47, 0.15], [0.05, 1.46, 0.17]] },
    { bone: 'spine_03', look: 1, len: 0.95, rows: 8, flare: 1.15, stiff: 0.1, wind: 0.9, pleat: [3, 0.02], drop: [-0.08, -1, 0.1], hem: (u) => 0.6 + 0.4 * Math.abs(Math.sin(u * 8.1 + 2)), top: [[-0.05, 1.46, 0.17], [-0.12, 1.47, 0.15], [-0.2, 1.47, 0.09], [-0.235, 1.45, 0.0]] },
    { bone: 'pelvis', look: 0, len: 0.98, rows: 9, flare: 1.25, stiff: 0.08, wind: 1, pleat: [5, 0.022], drop: [0, -1, 0.02], hem: (u) => 0.7 + 0.3 * Math.abs(Math.sin(u * 13.3)), top: [[-0.15, 0.99, -0.04], [-0.13, 0.985, 0.08], [-0.05, 0.98, 0.145], [0.05, 0.98, 0.145], [0.13, 0.985, 0.08], [0.15, 0.99, -0.04]] },
  ],
};
/** 귀환 자세 (home.ts): 두 팔을 벌린 채 몸이 뒤집혀, 하늘로 떨어진다 */
export const nadirHome: Act = { whole: true, keys: [[0, 'spellIdle', 0.1], [1.9, 'spellIdle', 1.9], [1.95, 'idle', 0.1], [7, 'idle', 2.2]], heat: (t) => 1 + 1.8 * ramp(0.4, 2, t),
  bend: (t) => { const a = ramp(0.2, 1.4, t); return { ...both([-0.5 * a, 0.9 * a, 0]), Head: [-0.2 * a, 0, 0] }; } };
