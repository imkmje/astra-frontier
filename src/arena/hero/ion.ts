/**
 * 이온: 별하늘을 사람 꼴로 오려 낸 그림자. 얼굴 자리에는 가로로 그은 청록 빛줄기 하나뿐이다.
 * 어깨에서 흘러내린 망토 속으로 별과 성운이 흐르고, 가는 번개가 주름을 타고 내린다. 두 손에는 휜 칼.
 * 망토는 어깨를 덮는 한 장(mantle.ts)과 그 밑단에서 이어져 바람을 타는 뒷자락(cloth) 둘로 되어 있다.
 */
import { ball, blade, spike, sweep } from './bits';
import { drape, n1, n2 } from './echo';
import { ramp, type Forge } from './forge';
import { gripOf, PI } from './kit';
import { bell, mix, type P3 } from './lady';
import { four, mantle, track, type Weigh } from './mantle';
import type { Mats } from './velo';
import type { Moves } from './actor';

const TAU = PI * 2;
/** 망토의 단면 (팔을 내린 자세): 자리 · 높이 · 옆 · 앞 · 뒤 반지름 · 가운데의 앞뒤 자리 */
const CLOAK = [[0, 1.652, 0.101, 0.112, 0.112, 0.002], [0.05, 1.628, 0.098, 0.108, 0.11, -0.002], [0.12, 1.592, 0.1, 0.104, 0.112, -0.01], [0.2, 1.565, 0.128, 0.112, 0.124, -0.02], [0.3, 1.542, 0.184, 0.13, 0.144, -0.034], [0.4, 1.51, 0.238, 0.15, 0.164, -0.044], [0.5, 1.456, 0.286, 0.17, 0.18, -0.05], [0.63, 1.37, 0.316, 0.186, 0.196, -0.052], [0.79, 1.27, 0.336, 0.2, 0.212, -0.052], [1, 1.145, 0.354, 0.212, 0.23, -0.05]];
/** 목에서 모여 밑단으로 벌어지는 주름. 골은 넓고 등은 좁다 */
const pleat = (a: number, v: number): number => { const x = a * 8 + 1.1 * Math.sin(a * 2.3 + 0.7) + 0.5 * n1(a * 3 + 9, 4), k = 0.5 + 0.5 * Math.sin(x + 0.7 * Math.cos(x)); return (0.021 * k ** 1.8 - 0.008) * ramp(0.1, 0.62, v) * (0.75 + 0.5 * n1(a * 2.1 + 5, 8)) + 0.007 * Math.sin(a * 3 + 0.4) * ramp(0.3, 0.9, v) + 0.003 * (n2(a * 9, v * 14, 3) - 0.5) * ramp(0.15, 0.3, v); };
/** 앞이 벌어진 반각: 목에서는 여며지고 아래로 벌어져 별하늘 몸이 비친다 */
const parting = (v: number): number => 0.05 + 0.24 * ramp(0.14, 0, v) + 0.44 * ramp(0.1, 0.85, v);

export function ion(f: Forge, m: Mats): void {
  const night = m({ color: 0x12212a, kind: 'sky', rough: 0.55, metal: 0.1, freq: 26, bump: 0.5, sky: [1.4, 1.1, 0] }), veil = m({ color: 0x22383f, kind: 'sky', rough: 0.72, metal: 0, freq: 60, bump: 0.7, sky: [1, 0.8, 1] });
  const shell = m({ color: 0x1a2c38, kind: 'steel', rough: 0.24, metal: 0.75, freq: 40, bump: 0.6 }), edge = m({ color: 0x45eadb, kind: 'glow', glow: 2.1 });
  const mask = m({ color: 0x141f27, kind: 'cloth', rough: 0.5, metal: 0.2, freq: 200, bump: 0.15 });
  const g = f.fig, H = g.at('Head'); f.suit(night, night, 0, (b) => /hand|thumb|index|middle|ring|pinky/.test(b));

  /* ── 머리: 매끈한 알에서 목까지 한 줄로 이어진다. 눈 대신 가로로 그은 빛 ── */
  const SKULL = [[0, 0.272, 0.002, 0.002, 0.002, -0.002], [0.04, 0.267, 0.034, 0.038, 0.038, -0.002], [0.1, 0.25, 0.061, 0.068, 0.069, 0], [0.19, 0.217, 0.0815, 0.09, 0.093, 0.002], [0.3, 0.168, 0.0895, 0.1, 0.103, 0.003], [0.41, 0.118, 0.0875, 0.101, 0.099, 0.004], [0.52, 0.068, 0.08, 0.096, 0.087, 0.005], [0.61, 0.022, 0.064, 0.086, 0.07, 0.006], [0.68, -0.008, 0.05, 0.066, 0.06, 0.001], [0.78, -0.05, 0.047, 0.047, 0.054, -0.007], [0.9, -0.1, 0.053, 0.05, 0.058, -0.014], [1, -0.16, 0.09, 0.085, 0.085, -0.018]];
  const face = (a: number, v: number, off = 0): P3 => { const [y, rx, rf, rb, cz] = track(SKULL, v), C = Math.cos(a); return [Math.sin(a) * (rx + off), H.y + y, cz + C * ((C > 0 ? rf : rb) + off)]; };
  drape(f, mask, { loop: true, u: 40, v: 44, at: (u, v) => face(PI + u * TAU, v), keep: () => 1, tone: () => 1, weigh: (p) => { const h = ramp(H.y - 0.045, H.y + 0.025, p[1]), s = ramp(H.y - 0.085, H.y - 0.13, p[1]); return four([['Head', h], ['spine_03', s], ['neck_01', 1 - h - s]]); } });
  { const N = 24, row = (o: number) => Array.from({ length: N + 1 }, (_, i): P3 => { const t = i / N * 2 - 1; return face(t * 0.98, 0.352 + 0.012 * t * t, o); }); f.part(sweep(row(0.0005), [[0.0004, 0.001], [0.003, 0.0034], [0.0046, 0.004], [0.003, 0.0034], [0.0004, 0.001]], { seg: 36, up: [0, 1, 0] }), edge, 'Head'); }

  /* ── 망토: 목을 여미고 어깨를 덮어 위팔 가운데까지 ── */
  const cloak = mantle(f, { rows: CLOAK, fold: pleat, square: 0.84, apart: 0.48 }), hem = (a: number) => 0.13 * n1(a * 5.3 + 3, 6) ** 1.5 + 0.05 * n1(a * 17, 2), at = (u: number, v: number): [number, number] => { const o = parting(v); return [mix(o, TAU - o, u), v]; };
  drape(f, veil, { u: 120, v: 40, lining: 0.006, at: (u, v) => { const [a, w] = at(u, v), e = Math.min(u, 1 - u), roll = 0.012 * bell(0.012, 0.014, e) * ramp(0.02, 0.2, v); return cloak.at(a, w, roll); }, keep: (u, v) => 1 - v - hem(at(u, v)[0]) * ramp(0.5, 1, v), out: (u, v) => cloak.out(...at(u, v)), weigh: (_p, u, v) => cloak.on(...at(u, v)), tone: (u, v) => { const [a] = at(u, v); return 0.55 + 0.5 * ramp(-0.008, 0.014, pleat(a, v)) + 0.12 * bell(0.008, 0.01, Math.min(u, 1 - u)); } });

  /* ── 몸통: 가슴에서 허리로 좁아졌다가 골반으로 이어지는 한 줄 ── */
  const TRUNK = [[0, 1.53, 0.07, 0.06, 0.07, -0.014], [0.1, 1.5, 0.13, 0.09, 0.105, -0.02], [0.22, 1.43, 0.17, 0.125, 0.125, -0.022], [0.36, 1.33, 0.168, 0.138, 0.13, -0.02], [0.5, 1.22, 0.145, 0.122, 0.112, -0.012], [0.63, 1.12, 0.128, 0.108, 0.1, -0.012], [0.76, 1.02, 0.142, 0.108, 0.118, -0.016], [0.88, 0.93, 0.158, 0.106, 0.134, -0.02], [1, 0.83, 0.1, 0.07, 0.085, -0.02]];
  drape(f, night, { loop: true, u: 40, v: 36, at: (u, v) => { const a = PI + u * TAU, [y, rx, rf, rb, cz] = track(TRUNK, v), S = Math.sin(a), C = Math.cos(a), pec = 0.012 * bell(1.39, 0.06, y) * bell(0.55, 0.32, Math.abs(Math.atan2(S, C))) - 0.006 * bell(0, 0.1, Math.atan2(S, C)) * ramp(1.02, 1.12, y); return [S * rx, y, cz + C * ((C > 0 ? rf : rb) + pec)]; }, keep: () => 1, tone: () => 1, weigh: (p) => { const s1 = ramp(0.97, 1.12, p[1]), s2 = ramp(1.1, 1.24, p[1]), s3 = ramp(1.24, 1.39, p[1]); return four([['spine_03', s3], ['spine_02', s2 * (1 - s3)], ['spine_01', s1 * (1 - s2)], ['pelvis', 1 - s1]]); } });

  /* ── 팔다리: 마디가 보이지 않게 한 줄로 이은 매끈한 몸 ── */
  const mk = f.mark(), sh = g.at('upperarm_l'), el = g.at('lowerarm_l'), wr = g.at('hand_l'), hip = g.at('thigh_l'), kn = g.at('calf_l');
  const ARM = [[0, 0.02, 0.02], [0.05, 0.034, 0.036], [0.12, 0.037, 0.04], [0.25, 0.039, 0.044], [0.4, 0.04, 0.043], [0.5, 0.039, 0.042], [0.6, 0.044, 0.047], [0.7, 0.043, 0.046], [0.86, 0.032, 0.036], [0.95, 0.028, 0.037], [1, 0.028, 0.04]];
  drape(f, night, { loop: true, u: 20, v: 34, at: (u, v) => { const a = u * TAU, [ry, rz] = track(ARM, v); return [mix(sh.x, wr.x + 0.03, v), mix(sh.y, wr.y, v) + Math.cos(a) * ry, mix(sh.z, wr.z, v) - Math.sin(a) * rz]; }, keep: () => 1, tone: () => 1, weigh: (p) => { const t = ramp(el.x - 0.05, el.x + 0.05, p[0]), h = 0.5 * ramp(wr.x - 0.05, wr.x + 0.012, p[0]); return four([['upperarm_l', 1 - t], ['lowerarm_l', t * (1 - h)], ['hand_l', t * h]]); } });
  const LEG = [[0, 0.95, 0.036, 0.05, 0.06, -0.014], [0.05, 0.915, 0.058, 0.078, 0.086, -0.012], [0.13, 0.85, 0.078, 0.097, 0.104, -0.006], [0.3, 0.72, 0.082, 0.098, 0.092, 0.002], [0.45, 0.6, 0.066, 0.08, 0.072, 0.004], [0.55, 0.52, 0.056, 0.066, 0.06, 0.004], [0.66, 0.43, 0.056, 0.05, 0.078, -0.006], [0.78, 0.32, 0.052, 0.042, 0.078, -0.012], [0.9, 0.2, 0.038, 0.036, 0.05, -0.022], [1, 0.085, 0.036, 0.046, 0.048, -0.028]];
  const legOn = (p: P3): Weigh => { const t = ramp(kn.y + 0.06, kn.y - 0.05, p[1]), c = 0.6 * ramp(0.86, 0.97, p[1]), h = 0.7 * ramp(0.16, 0.09, p[1]); return four([['pelvis', c], ['thigh_l', (1 - t) * (1 - c)], ['calf_l', t * (1 - h)], ['foot_l', t * h]]); };
  drape(f, night, { loop: true, u: 22, v: 34, at: (u, v) => { const a = PI + u * TAU, [y, rx, rf, rb, cz] = track(LEG, v), C = Math.cos(a); return [hip.x + Math.sin(a) * rx, y, cz + C * (C > 0 ? rf : rb)]; }, keep: () => 1, tone: () => 1, weigh: legOn });
  // 발: 발목에서 발끝까지 뾰족하게 모이는 그림자
  f.part(sweep([[hip.x, 0.058, -0.088], [hip.x, 0.07, -0.05], [hip.x, 0.066, 0.02], [hip.x, 0.042, 0.1]], [[0.022, 0.024], [0.037, 0.05], [0.041, 0.05], [0.042, 0.032]], { seg: 10, up: [0, 1, 0], crease: 2 }), night, 'foot_l'); f.part(sweep([[hip.x, 0.042, 0.085], [hip.x, 0.03, 0.14], [hip.x, 0.02, 0.215]], [[0.042, 0.034], [0.036, 0.024], [0.006, 0.006]], { seg: 9, up: [0, 1, 0], crease: 2 }), night, 'ball_l');
  f.mirror(mk);

  /* ── 오른손: 크게 휜 칼 · 왼손: 거꾸로 쥔 짧은 칼. 날을 따라 청록 빛이 선다 ── */
  const h = gripOf(f), bend = (L: number, z: number) => 0.2 * L * (z / L) ** 2;
  const saber = (L: number, w: number) => { const q = blade([[0.02, w * 0.5, 0.012], [0.1, w, 0.013], [L * 0.45, w * 0.95, 0.011], [L * 0.8, w * 0.55, 0.007], [L, 0.001, 0.001]], 0.3), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend(L, p.getZ(i))); q.computeVertexNormals(); return q; };
  /** 날의 바깥선을 따라 도는 빛 */
  const lit = (L: number, w: number, r: number) => sweep([0.06, 0.1, 0.3, 0.45, 0.62, 0.8, 0.92, 1.01].map((t): P3 => { const k = track([[0.02 / L, 0.5], [0.1 / L, 1], [0.45, 0.95], [0.8, 0.55], [1.01, 0]], t)[0]; return [bend(L, t * L) - w * k, 0, t * L]; }), [[r * 0.4, r], [r * 1.1, r * 1.6], [r, r * 1.5], [r * 0.3, r * 0.4]], { seg: 28, up: [0, 1, 0] });
  f.part(saber(0.92, 0.062), shell, 'hand_r', h); f.part(lit(0.92, 0.062, 0.006), edge, 'hand_r', h); f.part(ball(0.024, 0.02, 0.055, 12), shell, 'hand_r', h); f.part(spike([[0, 0, -0.04], [0.004, 0, -0.1], [0.02, 0, -0.17]], 0.016, 0.8, 8), shell, 'hand_r', h);
  const l = g.at('hand_l'), L0: P3 = [l.x + 0.087, l.y - 0.023, l.z + 0.007]; f.part(saber(0.52, 0.044).rotateY(PI), shell, 'hand_l', L0); f.part(lit(0.52, 0.044, 0.005).rotateY(PI), edge, 'hand_l', L0); f.part(ball(0.022, 0.018, 0.05, 12), shell, 'hand_l', L0);
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
export const ionMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'sprint', stride: 3.5, lean: 0.12,
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.12], b: [G[0] + 0.18, G[1], G[2] + 0.92], color: 0x54f2e2 }, { bone: 'hand_l', a: [0.826, 1.418, -0.12], b: [0.74, 1.418, -0.57], color: 0x54f2e2 }],
  attacks: [
    { keys: [[0, 'slashA', 0], [0.13, 'slashA', 0.2], [0.23, 'slashA', 0.36], [0.34, 'slashA', 0.43], [0.62, 'slashAr', 0.8]], hit: 0.155, trail: [[0.06, 0.26]] },
    { keys: [[0, 'hook', 0.02], [0.12, 'hook', 0.2], [0.24, 'hook', 0.36], [0.6, 'hookr', 0.55]], hit: 0.145, trail: [[0.05, 0.26]] },
    { keys: [[0, 'slashB', 0], [0.12, 'slashB', 0.18], [0.22, 'slashB', 0.32], [0.34, 'slashB', 0.5], [0.62, 'slashBr', 0.8]], hit: 0.165, trail: [[0.05, 0.24]] },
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
  clothLooks: [{ color: 0x22383f, kind: 'sky', rough: 0.72, freq: 60, bump: 0.7, sky: [1, 0.8, 1] }],
  // 뒷자락: 어깨 망토의 밑단 안쪽에서 시작해 정강이까지
  cloth: [{ bone: 'spine_03', look: 0, len: 1.04, rows: 10, flare: 1.95, wind: 1.1, stiff: 0.1, drop: [0, -1, -0.16], pleat: [6, 0.026], crisp: [0.9, 0.8], arms: 0.06, hem: (u) => 0.82 + 0.18 * Math.abs(Math.sin(u * 8.2 + 0.5)), top: Array.from({ length: 9 }, (_, i): P3 => { const a = mix(PI * 0.57, PI * 1.43, i / 8), [y, rx, , rb, cz] = track(CLOAK, 0.76), p = (q: number, r: number) => Math.sign(q) * Math.abs(q) ** 0.84 * (r - 0.012); return [p(Math.sin(a), rx), y, cz + p(Math.cos(a), rb)]; }) }],
};
