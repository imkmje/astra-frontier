/** 이온: 별하늘을 사람 꼴로 오려 낸 몸. 물빛 번개가 살갗을 타고, 팔뚝에서 휜 칼날이 자란다 */
import { ball, blade, M, ring, spike, sweep } from './bits';
import { curve, ramp, sym, type Forge } from './forge';
import { Kit, gripOf, move, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function ion(f: Forge, m: Mats): void {
  const bolt = { freq: 5.5, w: 0.03, color: 0x3fe0d0, glow: 2.4, spread: 0.45, dark: 0.7 };
  // 별하늘 살갗(night) 위에 푸른 쇠 판(plate)을 덧대고, 머리와 칼만 유약 낸 검정(shell)으로 남겨 재질이 갈린다
  const night = m({ color: 0x0d1520, kind: 'void', rough: 0.3, metal: 0.4, freq: 20, bump: 0.5, crack: { ...bolt, w: 0.034, glow: 3, spread: 0.6 } }), shell = m({ color: 0x121a26, kind: 'void', rough: 0.14, metal: 0.7, freq: 30, bump: 0.4, coat: 1 }), plate = m({ color: 0x3d6288, kind: 'steel', rough: 0.36, metal: 0.6, freq: 46, bump: 1.3, coat: 0.5 }), rim = m({ color: 0x4d7896, kind: 'steel', rough: 0.3, metal: 0.9, freq: 60, bump: 0.8 });
  const edge = m({ color: 0x66f7ea, kind: 'glow', glow: 2.8 }), white = m({ color: 0xe6fffb, kind: 'glow', glow: 3.8 }), glass = m({ color: 0x9ff8ee, kind: 'glow', glow: 0.8, opacity: 0.4 });
  const T = { w: 0.0055, h: 0.001, mat: edge }, R = { w: 0.007, h: 0.003, mat: rim }, P = { mat: plate, trim: T, th: 0.012 }, Q = { mat: plate, trim: R, th: 0.014 }; f.suit(night, night); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, pec: 0.022, ridge: 0, out: [[0, 0.5], [0.04, 0.56], [0.12, 0.6], [0.165, 0.5], [0.2, 0.38], [0.15, 0.3], [0.07, 0.28], [0.03, 0.36], [0, 0.4]] }); K.spine({ ...P, out: [[0, 0.62], [0.06, 0.58], [0.14, 0.56], [0.17, 0.44], [0.1, 0.32], [0.03, 0.22], [0, 0.08]], grooves: [{ line: [[0, 0.56], [0, 0.14]], w: 0.004, d: 0.008, mat: edge }] });
  // 배: 번개가 비치도록 가운데를 비운 겹판 둘과 허리띠
  K.lames(2, { ...Q, th: 0.011, w: 0.15, from: 0.25, step: 0.06, h: 0.07, cell: 0.04 }); K.belt({ mat: plate, trim: R, l: 0.03, h: 0.034 });
  f.part(sweep([[0, 1.36, 0.155], [0, 1.27, 0.135], [0, 1.16, 0.115]], [[0.004, 0.012], [0.008, 0.02], [0.002, 0.006]], { seg: 14, up: [0, 0, 1] }), white, 'spine_02');
  // 머리: 매끈한 알, 눈 대신 가로로 그은 빛, 뒤로 뻗은 뿔 셋
  const H = g.at('Head'); K.egg({ mat: shell, grooves: [{ line: curve([[-0.09, 0.172], [0, 0.163], [0.09, 0.172], [0, 0.1632]], 24), w: 0.004, d: 0.008, mat: white }] }); for (const [x, y, l] of [[0, 0.25, 0.3], [0.07, 0.2, 0.22], [-0.07, 0.2, 0.22]]) f.part(spike([[x, H.y + y - 0.02, -0.06], [x * 1.4, H.y + y + 0.03, -0.06 - l * 0.55], [x * 2, H.y + y + 0.01, -0.06 - l]], 0.03, 0.5, 12), shell, 'Head');
  // 몸을 도는 고리 조각
  for (const [y, r, t] of [[1.03, 0.27, 0.22], [1.0, 0.33, -0.16]]) { for (let i = 0; i < 3; i++) f.part(ring(r, 0.0045, 22, PI * 0.42, 6).rotateZ(i * PI * 2 / 3 + r * 5).rotateX(PI / 2 + t), edge, 'pelvis', [0, y, 0]); }
  const k = f.mark(), a = g.at('upperarm_l'), LA = K.arm.len, LT = K.thigh.len;
  // 팔: 겹친 어깨판 둘, 위팔 덮개, 모난 팔꿈치, 빛줄이 팬 팔뚝판
  K.shoulder(1, { ...P, size: 0.95, puff: 0.035 }); f.part(spike([[a.x + 0.05, a.y + 0.08, a.z], [a.x + 0.14, a.y + 0.17, a.z - 0.05], [a.x + 0.17, a.y + 0.3, a.z - 0.13]], 0.034, 0.5, 12), shell, 'upperarm_l');
  f.plate({ on: K.arm, ...Q, th: 0.012, gap: 0.006, bone: 'upperarm_l', cell: 0.036, bulge: (_s, l) => 0.008 * ramp(LA - 0.19, LA - 0.1, l), out: move(sym([[0, LA - 0.2], [0.06, LA - 0.19], [0.1, LA - 0.15], [0.105, LA - 0.07], [0.05, LA - 0.03], [0, LA - 0.022]]), -PI / 2 * K.arm.mean), grooves: [{ line: move([[0, LA - 0.17], [0, LA - 0.05]], -PI / 2 * K.arm.mean), w: 0.004, d: 0.007, mat: edge }] });
  f.part(ball(0.047, 0.041, 0.046, 10), plate, 'lowerarm_l', K.at('lowerarm_l', [0, 0.01, -0.005])); K.forearm({ ...P, cell: 0.032, th: 0.016, flare: 0.022, grooves: [{ line: [[0, 0.06], [0, 0.2]], w: 0.0045, d: 0.008, mat: white }] }); K.hand({ mat: plate, k: 0.92 });
  // 다리: 골반 옆 치마판, 허벅지 앞·옆 판, 무릎 방패, 정강이 앞판과 종아리 판
  K.tasset({ ...P, at: [-0.085], n: 1, len: 0.21, w: 0.052, cell: 0.032 }); K.cuisse({ ...P, cell: 0.032, grooves: [{ line: [[-0.02, LT * 0.4], [-0.035, LT * 0.62], [-0.02, LT * 0.84]], w: 0.0045, d: 0.008, mat: edge }] });
  K.knee({ ...Q, r: 0.052 }); f.part(ball(0.02, 0.028, 0.012, 12), white, 'calf_l', K.at('calf_l', [0, 0.008, 0.082])); f.part(spike([[g.at('calf_l').x, g.at('calf_l').y + 0.02, 0.07], [g.at('calf_l').x, g.at('calf_l').y + 0.075, 0.1], [g.at('calf_l').x, g.at('calf_l').y + 0.14, 0.094]], 0.022, 0.5, 6), plate, 'calf_l');
  K.greave({ ...P, cell: 0.032, flare: 0.016, grooves: [{ line: [[0, 0.1], [0, 0.34]], w: 0.0045, d: 0.008, mat: edge }] }); K.boot({ mat: plate, second: shell, sole: shell, k: 0.96 });
  f.part(ring(0.052, 0.005, 26).rotateY(PI / 2), edge, 'lowerarm_l', g.at('lowerarm_l').add({ x: 0.03, y: 0, z: 0 } as never).toArray());
  f.part(spike([[g.at('foot_l').x, 0.1, -0.075], [g.at('foot_l').x, 0.16, -0.13], [g.at('foot_l').x, 0.25, -0.15]], 0.024, 0.5, 8), shell, 'foot_l'); f.mirror(k);
  // 오른손: 팔뚝 앞으로 휘어 자란 큰 칼 · 왼손: 거꾸로 쥔 짧은 칼
  const h = gripOf(f), sick = (L: number, w: number) => { const q = blade([[0.02, w * 0.5, 0.01], [0.1, w, 0.011], [L * 0.45, w * 0.95, 0.009], [L * 0.8, w * 0.55, 0.006], [L, 0.001, 0.001]], 0.3), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / L; p.setX(i, p.getX(i) + 0.2 * L * z * z); } q.computeVertexNormals(); return q; };
  f.part(sick(0.92, 0.06), shell, 'hand_r', h); f.part(sick(0.95, 0.075).scale(1, 0.35, 1), glass, 'hand_r', h); f.part(sweep([[-0.05, 0, 0.1], [0.0 - 0.02, 0, 0.42], [0.09, 0, 0.72], [0.187, 0, 0.93]], [[0.003, 0.006], [0.003, 0.006], [0.001, 0.002]], { seg: 24, up: [0, 1, 0] }), white, 'hand_r', h); f.part(ball(0.026, 0.02, 0.05, 12), shell, 'hand_r', h);
  const l = g.at('hand_l'); f.part(sick(0.52, 0.042).rotateY(PI), shell, 'hand_l', [l.x + 0.087, l.y - 0.023, l.z + 0.007]); f.part(sick(0.54, 0.052).scale(1, 0.35, 1).rotateY(PI), glass, 'hand_l', [l.x + 0.087, l.y - 0.023, l.z + 0.007]); void M;
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
export const ionMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'sprint', stride: 3.5, lean: 0.12,
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.12], b: [G[0] + 0.18, G[1], G[2] + 0.92], color: 0x54f2e2 }, { bone: 'hand_l', a: [0.826, 1.418, -0.12], b: [0.74, 1.418, -0.57], color: 0x54f2e2 }],
  attacks: [
    { keys: [[0, 'slashA', 0], [0.13, 'slashA', 0.2], [0.23, 'slashA', 0.36], [0.34, 'slashA', 0.43], [0.62, 'slashAr', 0.8]], hit: 0.12, trail: [[0.06, 0.26]] },
    { keys: [[0, 'hook', 0.02], [0.12, 'hook', 0.2], [0.24, 'hook', 0.36], [0.6, 'hookr', 0.55]], hit: 0.12, trail: [[0.05, 0.26]] },
    { keys: [[0, 'slashB', 0], [0.12, 'slashB', 0.18], [0.22, 'slashB', 0.32], [0.34, 'slashB', 0.5], [0.62, 'slashBr', 0.8]], hit: 0.11, trail: [[0.05, 0.24]] },
  ],
  // 쓰러짐: 가벼운 몸이 맞은 힘에 반 바퀴 돌며 빠르게 쓰러진다
  death: { keys: [[0, 'death', 0.2], [1.2, 'death', 2.4], [2.1, 'death', 2.4]], sway: (t) => ({ yaw: 3.4 * ramp(0, 0.7, t) }) },
  casts: {
    // 위상 베기: 몸을 틀어 칼을 머리 위로 감았다가 한 발 내디디며 비스듬히 내리그어 공간을 가른다
    ion_slash: { keys: [[0, 'chop', 0.02], [0.1, 'chop', 0.14], [0.2, 'chop', 0.34], [0.42, 'chop', 0.46], [0.8, 'swordIdle', 0]], trail: [[0.08, 0.32]], sway: (t) => ({ fwd: 0.5 * Math.sin(PI * Math.min(1, t / 0.75)), pitch: 0.14 * ramp(0.1, 0.22, t) * ramp(0.75, 0.42, t) }), heat: () => 2,
      bend: (t) => ({ spine_02: [0, 0.35 * ramp(0, 0.1, t) * ramp(0.2, 0.1, t) - 0.3 * ramp(0.12, 0.22, t) * ramp(0.7, 0.4, t), 0], upperarm_l: [0.5 * ramp(0.1, 0.22, t) * ramp(0.7, 0.4, t), 0, 0.4 * ramp(0.1, 0.22, t) * ramp(0.7, 0.4, t)] }) },
    mech_ion: { whole: true, keys: [[0, 'swordDash', 0.25], [0.35, 'swordDash', 0.42], [0.5, 'swordDash', 0.62], [0.68, 'swordDash', 0.9], [1.05, 'swordDash', 1.5]], trail: [[0, 0.62]], heat: () => 2.6 },
    ion_mark: { keys: [[0, 'spellIn', 0.1], [0.2, 'spellShoot', 0], [0.34, 'kneel', 0.7], [0.7, 'kneel', 0.8], [1.1, 'swordIdle', 0]], heat: () => 2 },
    ult: { whole: true, keys: [[0, 'swordDash', 0.1], [0.2, 'swordDash', 0.45], [2.8, 'swordDash', 0.6], [3.0, 'jumpLand', 0.1], [3.3, 'jumpLand', 0.3], [3.75, 'jumpLand', 1.1]], sway: (t) => ({ yaw: t < 2.9 ? t * 15 : 0 }), trail: [[0.1, 3]], heat: () => 3 },
  },
  clothLooks: [{ color: 0x0b131d, kind: 'void', rough: 0.4, metal: 0.2, freq: 18, bump: 0.5, crack: { freq: 3.4, w: 0.02, color: 0x3fe0d0, glow: 1.8, spread: 0.45, dark: 0.8 } }],
  cloth: [{ bone: 'spine_03', look: 0, len: 1.12, rows: 10, flare: 2.1, wind: 1.3, stiff: 0.1, drop: [0, -1, -0.2], hem: (u) => 0.7 + 0.3 * Math.abs(Math.sin(u * 8.2 + 0.5)), top: [[-0.21, 1.5, -0.09], [-0.14, 1.515, -0.14], [-0.05, 1.52, -0.17], [0.05, 1.52, -0.17], [0.14, 1.515, -0.14], [0.21, 1.5, -0.09]] }],
};
