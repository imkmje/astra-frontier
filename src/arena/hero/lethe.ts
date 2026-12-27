/**
 * 레테: 폐허가 된 병원을 아직 돌고 있는 밤 간호사의 넋. 눈을 감은 흰 도자기 얼굴, 주름 잡은 높은 간호사 모자,
 * 바닥까지 흐르는 엷은 보랏빛 면사포, 레이스 깃을 세운 낡은 흰 옷. 발이 없고 안개를 끌며 떠다닌다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, ring, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import { carve, comb, headOf, lockGeo, mix, rnd, scalp, skullOf, smile, womanly, younger, softNose, type P3 } from './lady';
import type { Shape } from './physique';
import type { Mats } from './velo';

/** 넋의 몸: 가늘고 길며 어깨가 좁다 */
export const letheShape: Shape = { clavicle: [0.95, 0.92], neck_01: [1.16, 0.86], pelvis: [1, 0.9], spine_01: [1.05, 0.82], spine_02: [1.04, 0.86], spine_03: [1, 0.93], upperarm: [1.06, 0.86], lowerarm: [1.1, 0.84], hand: [1.1, 0.88], thigh: [1.08, 0.88], calf: [1.1, 0.86], Head: [1, 0.97] };
/** (u, v) 로 짠 얇은 천: 안팎 두 겹을 th 만큼 띄워 따로 짓는다. round 면 양 끝이 맞닿아 한 바퀴를 두른다 */
function sheet(at: (u: number, v: number) => P3, U: number, V: number, th = 0.003, round = false): THREE.BufferGeometry {
  const N = (U + 1) * (V + 1), pos: number[] = [], ix: number[] = [], one = new THREE.BufferGeometry(); for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) pos.push(...at(i / U, j / V));
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  one.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); one.setIndex(ix); one.computeVertexNormals(); const n = Array.from(one.attributes.normal.array); one.dispose();
  if (round) for (let j = 0; j <= V; j++) { const a = j * (U + 1) * 3, b = a + U * 3, s = [0, 1, 2].map((k) => n[a + k] + n[b + k]), l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) n[a + k] = n[b + k] = s[k] / l; }
  const g = new THREE.BufferGeometry(), I = [...ix]; for (let i = 0; i < ix.length; i += 3) I.push(ix[i] + N, ix[i + 2] + N, ix[i + 1] + N);
  const rim = (a: number, b: number) => I.push(a, b, a + N, b, b + N, a + N); for (let i = 0; i < U; i++) { rim(i + 1, i); rim(V * (U + 1) + i, V * (U + 1) + i + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos.map((v, i) => v - n[i] * th)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n.map((v) => -v)], 3)); g.setIndex(I); return g;
}
const LILAC = 0xb8a8ff;
/** 고요한 얼굴. 눈은 눈꺼풀을 따로 덮어 감긴다 */
const face = () => carve((p, g, fr, lip, low) => { womanly(0.9)(p, g, fr, lip, low); younger(0.6)(p, g, fr, lip, low); softNose(0.6)(p, g, fr, lip, low); smile(1)(p, g, fr, lip, low); });

export function lethe(f: Forge, m: Mats): void {
  const linen = m({ color: 0xe6e2ea, kind: 'cloth', rough: 0.95, freq: 230, bump: 1.3 }), lace = m({ color: 0xf6f4fa, kind: 'cloth', rough: 0.96, freq: 420, bump: 2 }), starch = m({ color: 0xfbf9fc, kind: 'cloth', rough: 0.9, freq: 300, bump: 0.9, }), worn = m({ color: 0xa49fb4, kind: 'cloth', rough: 0.96, freq: 200, bump: 1.5 }), gauze = m({ color: 0xc4b8ee, kind: 'cloth', rough: 0.97, freq: 340, bump: 0.9, glow: 0.12 });
  const skin = m({ color: 0xf2eef6, kind: 'stone', rough: 0.34, freq: 40, bump: 0.05, coat: 0.5 }), hair = m({ color: 0xc9c0e6, kind: 'steel', metal: 0, rough: 0.6, freq: 160, bump: 0.7 }), lash = m({ color: 0x8a829c, kind: 'steel', metal: 0, rough: 0.6, freq: 100, bump: 0.3 }), brow = m({ color: 0xb0aac0, kind: 'steel', metal: 0, rough: 0.8, freq: 120, bump: 0.4 }), pearl = m({ color: 0xf4f0ff, kind: 'steel', metal: 0, rough: 0.18, freq: 10, bump: 0.05, coat: 1 }), glow = m({ color: LILAC, kind: 'glow', glow: 1.8, pulse: 0.4 });
  f.suit(linen, linen, 0.003, (b) => (!/hand|_0[123]_|Head|thigh|calf|foot|ball/.test(b) || /spine/.test(b)) && !/neck/.test(b)); // 다리는 없다: 치마 아래는 비어 있다 f.suit(skin, skin, 0.0006, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b));
  const K = new Kit(f), g = f.fig, H = g.at('Head'), n = g.at('neck_01'), P = { mat: linen };

  /* ── 얼굴 ── */
  const E: P3 = [0, H.y + 0.108, H.z + 0.087], EK = 1.12, S = skullOf(E, EK), at = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK];
  const q = headOf(f, face(), { skin, hair, lock: hair, brow, white: skin, iris: skin, pupil: lash }, E, EK, { thin: 0.6, rise: 0.0006, arch: 0.001, calm: 0.0006 });
  // 감은 눈: 눈구멍의 앞면을 재어 눈꺼풀을 덮고, 아래쪽에 속눈썹 한 줄
  { const A = q.attributes.position; let z = -9; for (let i = 0; i < A.count; i++) { const x = Math.abs(A.getX(i) - E[0]) / EK, y = (A.getY(i) - E[1]) / EK; if (Math.hypot((x - 0.0288) / 1.3, y - 0.009) < 0.004) z = Math.max(z, (A.getZ(i) - E[2]) / EK); }
    const R = 0.0142, cz = z - R + 0.0016;
    for (const s of [1, -1]) { f.part(new THREE.SphereGeometry(R * EK, 20, 12, 0, PI * 2, 0, PI * 0.62).scale(1.16, 0.84, 1).rotateX(0.95), skin, 'Head', at(s * 0.0288, 0.0008, cz)); f.part(ball(R * EK * 1.1, R * EK * 0.8, R * EK * 0.955, 16), skin, 'Head', at(s * 0.0288, -0.0002, cz)); f.part(sweep(Array.from({ length: 9 }, (_, i): P3 => { const u = i / 8 * 2 - 1, x = 0.0288 + u * 0.0136, y = -0.0034 - 0.0026 * (1 - u * u) - 0.0006 * u; return at(s * x, y, cz + R * Math.sqrt(Math.max(0.02, 1 - (u * 0.8) ** 2 - ((y - 0.0008) / (R * 0.84)) ** 2 * 0.6)) * 1.0 + 0.0008); }), [[0.0003, 0.0003], [0.0007, 0.0006], [0.0008, 0.0007], [0.0003, 0.0003]], { seg: 14 }), lash, 'Head'); } }
  f.part(scalp(S, 0.004), hair, 'Head');
  // 모자 밑으로 보이는 물결 앞머리
  for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const v = i / 11, a = s * mix(0.03, 1.2, v); f.part(lockGeo(comb(S, a, mix(0.62, 0.2, v), s * mix(0.9, 1.9, v), mix(0.45, -0.25, v), 0.012 + 0.004 * rnd(i), 0.5, 8, 0.005).map(([x, y, z], j): P3 => [x, y + 0.0024 * Math.sin(j * 1.7 + i * 1.3), z + 0.0016 * Math.sin(j * 2.1 + i)]), 0.0092, { seg: 12, tip: 0.4 }), hair, 'Head'); }
  /* ── 모자: 위로 벌어진 높은 원통에 세로 주름. 앞이 높고 뒤로 기운다 ── */
  const cap = (u: number, v: number, out = 0): P3 => { const a = u * PI * 2, fold = 0.0035 * Math.cos(a * 22), r = 0.083 + 0.034 * v ** 1.2 + fold + out, h = 0.082 + 0.018 * Math.cos(a); return [E[0] + Math.sin(a) * r * EK * 0.98, E[1] + (0.071 + h * v - 0.012 * (1 - v) * Math.abs(Math.sin(a))) * EK, E[2] + (-0.058 - 0.03 * v + Math.cos(a) * r * 1.12) * EK]; };
  f.part(sheet((u, v) => cap(u, v), 132, 3, 0.004, true), starch, 'Head'); f.part(sheet((u, v) => { const [x, y, z] = cap(u, 0.94); return [mix(x, E[0], v), y - 0.012 * v, mix(z, E[2] - 0.098, v)]; }, 44, 1, 0.004, true), starch, 'Head');
  f.part(sweep(Array.from({ length: 41 }, (_, i) => cap(i / 40, 1, 0.001)), [[0.0036, 0.0036]], { seg: 60 }), lace, 'Head'); f.part(sweep(Array.from({ length: 41 }, (_, i) => cap(i / 40, 0.03, 0.004)), [[0.0065, 0.004]], { seg: 60, up: [0, 1, 0] }), lace, 'Head');
  /* ── 머리에서 어깨까지의 면사포 (그 아래는 흔들리는 천) ── */
  f.part(sheet((u, v) => { const a = 1.02 + u * (PI * 2 - 2.04), s = Math.sin(a), c = Math.cos(a), fold = 0.006 * Math.sin(a * 13 + v * 2) * ramp(0.1, 0.8, v), r = 0.1 + 0.022 * ramp(0, 0.3, v) + 0.016 * ramp(0.35, 0.6, v) + 0.105 * ramp(0.6, 1, v) ** 1.3 + fold; return [E[0] + s * r * EK * (1 + 0.12 * ramp(0.6, 1, v)), E[1] + (0.082 - 0.345 * v) * EK, E[2] + (-0.06 - 0.012 * v + c * r * (1 - 0.18 * ramp(0.6, 1, v))) * EK]; }, 44, 10, 0.004), gauze, 'Head');

  /* ── 옷 ── */
  // 높이 세운 레이스 깃
  f.part(sweep([[0, n.y - 0.05, n.z + 0.004], [0, n.y + 0.03, n.z + 0.006], [0, H.y - 0.01, H.z + 0.004]], [[0.052, 0.052], [0.046, 0.048], [0.042, 0.046]], { seg: 9, up: [0, 0, 1] }), skin, 'neck_01');
  f.part(sheet((u, v) => { const a = u * PI * 2, r = mix(0.092, 0.054, ramp(0, 0.55, v)) + 0.0016 * Math.cos(v * 44); return [Math.sin(a) * r, n.y - 0.045 + 0.115 * v, n.z + 0.004 + 0.012 * v + Math.cos(a) * r * 1.04]; }, 30, 16, 0.004, true), linen, 'neck_01');
  f.part(sheet((u, v) => { const a = u * PI * 2, w = 0.012 * v * (0.5 + 0.5 * Math.cos(a * 14)); return [Math.sin(a) * (0.055 + w + 0.006 * v), n.y + 0.066 + 0.018 * v, n.z + 0.016 + Math.cos(a) * (0.058 + w + 0.006 * v)]; }, 84, 2, 0.003, true), lace, 'neck_01');
  K.chest({ ...P, pec: 0.016, ridge: 0.002, th: 0.016, grooves: [{ line: [[0, 0.57], [0, 0.24]], w: 0.003, d: 0.006, mat: worn }] });
  K.spine(P);
  // 앞단의 물결 레이스 두 줄과 단추
  const C = K.body, kk = K.k, on = (t: number, l: number, h: number): P3 => { const r = C.rad(t, l * kk) + h; return [Math.sin(t) * r, C.a.y + l * kk, C.a.z + Math.cos(t) * r]; };
  for (const s of [1, -1]) f.part(sheet((u, v) => { const l = mix(0.55, 0.26, u), t = s * mix(0.52, 0.14, u ** 0.7); return on(t + s * 0.2 * v, l + 0.008 * v, 0.04 + 0.009 * v * (1 + Math.sin(u * 62)) + 0.02 * Math.exp(-(((l - 0.42) / 0.1) ** 2))); }, 60, 2, 0.004), lace, 'spine_03');
  for (let i = 0; i < 6; i++) f.part(ball(0.0062, undefined, undefined, 10), pearl, i > 3 ? 'spine_02' : 'spine_03', on(0, 0.52 - i * 0.052, 0.036));
  // 허리띠와, 발 없이 해져 끝나는 속치마
  f.part(sheet((u, v) => { const a = u * PI * 2; return [Math.sin(a) * 0.158, 1.0 + 0.055 * v, 0.008 + Math.cos(a) * 0.14]; }, 32, 1, 0.006, true), worn, 'pelvis');
  f.part(sheet((u, v) => { const a = u * PI * 2, r = 0.145 + 0.085 * v ** 0.8 + 0.008 * Math.cos(a * 9) * v; return [Math.sin(a) * r, 1.01 - (0.66 + 0.1 * Math.sin(a * 5) * v + 0.05 * Math.sin(a * 11) * v) * v, 0.008 + Math.cos(a) * r * 0.9 - 0.05 * v * v]; }, 72, 8, 0.004, true), linen, 'pelvis');
  // 허리에 건 작은 손종과 시계줄
  f.part(turn([[0.001, 0.03], [0.008, 0.028], [0.012, 0.012], [0.02, -0.012], [0.024, -0.016], [0.001, -0.014]], 16), pearl, 'pelvis', [0.1, 0.9, 0.17]); f.part(ring(0.009, 0.002, 12), worn, 'pelvis', [0.1, 0.937, 0.17]);

  const k = f.mark();
  // 부푼 소매와 레이스 소맷단
  const sleeve = (from: string, to: string, bone: string, r: (v: number, a: number) => number, V: number, end = 1, mat: THREE.Material = linen) => { const w = g.at(from), h = g.at(to), d = h.clone().sub(w), L = d.length() * end; d.normalize(); const x = new THREE.Vector3(0, 0, 1), y = new THREE.Vector3().crossVectors(d, x).normalize(); x.crossVectors(y, d).normalize(); f.part(sheet((u, v) => { const a = u * PI * 2, q = r(v, a); return w.clone().addScaledVector(d, L * v).addScaledVector(x, Math.cos(a) * q).addScaledVector(y, -Math.sin(a) * q).toArray() as P3; }, 40, V, 0.004, true), mat, bone); };
  sleeve('upperarm_l', 'lowerarm_l', 'upperarm_l', (v, a) => 0.05 + 0.034 * Math.sin(PI * Math.min(1, v * 1.25 + 0.12)) + 0.003 * Math.cos(a * 9), 8, 1.04);
  sleeve('lowerarm_l', 'hand_l', 'lowerarm_l', (v, a) => mix(0.052, 0.04, v) + 0.0015 * Math.cos(a * 7), 4, 0.94);
  sleeve('lowerarm_l', 'hand_l', 'lowerarm_l', (v, a) => (v < 0.8 ? 0.03 : 0.036 + 0.12 * (v - 0.8) + 0.006 * Math.cos(a * 11) * (v > 0.95 ? 1 : 0.4)), 10, 1.12, lace);
  f.part(ball(0.01, undefined, undefined, 8), glow, 'hand_l', K.at('hand_l', [0, -0.05, 0.025]));
  f.mirror(k);
}

const hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
const both = (l: P3): Record<string, P3> => ({ upperarm_l: l, upperarm_r: [l[0], -l[1], -l[2]] });
/** 쓰러짐: 고개를 떨구고 두 손을 모은 채, 잠들듯 옆으로 누우며 가라앉는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.4, 'idle', 0], [2.4, 'idle', 0.6]], whole: true, heat: (t) => 1 + 1.4 * hump(0.5, 0.3, t), sway: (t) => ({ up: 0.1 * hump(0.4, 0.3, t) - 0.95 * ramp(0.7, 1.9, t) }), bend: (t) => { const a = ramp(0.2, 0.9, t), b = ramp(0.7, 1.9, t); return { pelvis: [0, 0, 1.45 * b], spine_03: [0.16 * a, 0, 0.08 * b], neck_01: [0.2 * a, 0, 0], Head: [0.34 * a, 0, 0.2 * b], ...both([-0.75 * a, -0.55 * a, 0]), lowerarm_l: [-1.35 * a, 0, 0], lowerarm_r: [-1.35 * a, 0, 0] }; } };
const swayOf = (t: number) => ({ fwd: 0.06 * hump(0.26, 0.14, t), up: 0.025 * hump(0.1, 0.1, t) });
export const letheMoves: Moves = {
  // 걷지 않는다: 병실 사이를 돌듯 소리 없이 떠간다
  idle: 'idle', calm: 'idle', run: 'idle', stride: 3, lean: 0.09, poise: 0.95, hover: 0.16,
  attacks: [
    // 손끝으로 재우듯 밀어 보낸다 / 반대 손으로 쓸어내린다
    { keys: [[0, 'spellIn', 0.02], [0.12, 'spellIn', 0.14], [0.28, 'spellShoot', 0.1], [0.46, 'spellShoot', 0.3], [0.9, 'idle', 0.2]], hit: 0.28, heat: (t) => 1 + 1.2 * hump(0.28, 0.12, t), sway: swayOf },
    { keys: [[0, 'idle', 0], [0.14, 'cross', 0.16], [0.28, 'cross', 0.34], [0.46, 'cross', 0.5], [0.9, 'idle', 0.2]], hit: 0.28, heat: (t) => 1 + 1.2 * hump(0.28, 0.12, t), sway: swayOf },
  ],
  death: fall,
  casts: {
    // 자장가: 아기를 어르듯 두 팔을 안아 천천히 흔든다
    mech_lethe: { keys: [[0, 'idle', 0], [0.4, 'idle', 0.3], [1.7, 'idle', 0.8], [2, 'idle', 1]], heat: (t) => 1 + 1.4 * ramp(0.1, 0.4, t) * ramp(1.9, 1.4, t), sway: (t) => ({ up: 0.05 * ramp(0.1, 0.4, t) * ramp(1.9, 1.4, t), yaw: 0.16 * Math.sin(t * 4.2) * ramp(0.1, 0.4, t) * ramp(1.9, 1.4, t) }),
      bend: (t) => { const a = ramp(0.05, 0.35, t) * ramp(1.9, 1.45, t), r = 0.14 * Math.sin(t * 4.2) * a; return { ...both([-0.75 * a, -0.5 * a, 0]), lowerarm_l: [-1.15 * a, 0, 0], lowerarm_r: [-1.15 * a, 0, 0], spine_03: [0.08 * a, 0, r], neck_01: [0.08 * a, 0, 0], Head: [0.2 * a, 0, r] }; } },
    // 속삭임: 손가락을 입에 대었다가 0.4초에 그 손을 앞으로 뻗는다
    lt_whisper: { keys: [[0, 'idle', 0], [0.34, 'idle', 0.2], [0.44, 'spellShoot', 0.2], [0.75, 'spellShoot', 0.4], [1.1, 'idle', 0.3]], heat: (t) => 1 + 1.6 * hump(0.42, 0.16, t), sway: (t) => ({ fwd: 0.1 * hump(0.46, 0.16, t) }),
      bend: (t) => { const h = ramp(0.04, 0.2, t) * ramp(0.38, 0.3, t), o = ramp(0.32, 0.43, t) * ramp(1.05, 0.7, t); return { upperarm_r: [-0.95 * h - 0.4 * o, 0.45 * h, 0], lowerarm_r: [-1.75 * h, 0, 0], Head: [0.1 * h - 0.08 * o, 0, 0.08 * h], spine_03: [0.06 * o, 0, 0], upperarm_l: [0.15 * o, 0, 0.2 * o] }; } },
    // 단잠: 이불을 덮어 주듯 두 손을 높이 들었다가 넓게 펴 내린다
    lt_rest: { keys: [[0, 'idle', 0], [0.3, 'spellIn', 0.4], [0.9, 'idle', 0.3], [1.2, 'idle', 0.5]], heat: (t) => 1 + 1.8 * hump(0.3, 0.25, t), sway: (t) => ({ up: 0.09 * hump(0.18, 0.14, t) }),
      bend: (t) => { const up = hump(0.16, 0.13, t), dn = ramp(0.24, 0.5, t) * ramp(1.2, 0.8, t); return { ...both([-2 * up - 0.75 * dn, 0.2 * up + 0.5 * dn, 0]), Head: [-0.12 * up + 0.2 * dn, 0, 0], spine_03: [-0.06 * up + 0.12 * dn, 0, 0] }; } },
    // 아무도 깨지 않는 밤: 떠오르며 두 팔을 활짝 펴 어둠을 끌어내리고, 밤이 끝날 때까지 고개를 숙인 채 떠 있는다
    ult: { whole: true, keys: [[0, 'idle', 0], [0.4, 'spellIdle', 0.4], [1.8, 'spellIdle', 1.7], [2.4, 'idle', 0]], heat: (t) => 1.5 + 2.4 * hump(0.7, 0.35, t), sway: (t) => ({ up: 0.36 * ramp(0, 0.6, t) * ramp(2.4, 1.7, t) }),
      bend: (t) => { const up = hump(0.38, 0.22, t), o = ramp(0.5, 0.75, t) * ramp(2.3, 1.7, t); return { ...both([-2.2 * up - 0.6 * o, 0.3 * up + 1.05 * o, 0]), Head: [-0.3 * up + 0.28 * o, 0, 0], spine_03: [-0.14 * up + 0.05 * o, 0, 0] }; } },
  },
  clothLooks: [{ color: 0xd6d2de, kind: 'cloth', rough: 0.95, freq: 210, bump: 1.2 }, { color: 0xb8a9ea, kind: 'cloth', rough: 0.97, freq: 300, bump: 0.8, glow: 0.12 }],
  cloth: [
    // 발을 감추는 긴 치마 넷과, 등을 덮어 끌리는 면사포
    ...[0, 1, 2, 3].map((i) => { const a0 = i * PI / 2 - PI / 4; return { bone: 'pelvis', look: 0, len: 1.12, rows: 10, flare: 1.95, stiff: 0.1, wind: 0.8, pleat: [4, 0.018] as [number, number], drop: [0.12 * Math.sin(a0 + PI / 4), -1, 0.12 * Math.cos(a0 + PI / 4)] as P3, hem: (u: number) => 0.84 + 0.16 * Math.abs(Math.sin(u * 11.3 + i * 2)), top: Array.from({ length: 5 }, (_, j): P3 => { const a = a0 + (j / 4) * (PI / 2 + 0.12) - 0.06; return [Math.sin(a) * 0.152, 1.02, Math.cos(a) * 0.132 + 0.012]; }) }; }),
    { bone: 'spine_03', look: 1, len: 1.36, rows: 11, flare: 1.75, stiff: 0.04, wind: 1.3, pleat: [6, 0.02], drop: [0, -1, -0.16], hem: (u) => 0.72 + 0.28 * Math.sin(u * PI) ** 0.6 - 0.06 * Math.abs(Math.sin(u * 23)), top: [[-0.215, 1.43, 0.04], [-0.2, 1.46, -0.06], [-0.12, 1.47, -0.155], [0, 1.47, -0.18], [0.12, 1.47, -0.155], [0.2, 1.46, -0.06], [0.215, 1.43, 0.04]] },
  ],
};
/** 귀환 자세 (home.ts): 두 손을 배 앞에 모으고 고개를 숙인 채 빈 침대 곁을 돌아 떠난다 */
export const letheHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2]], heat: (t) => 1 + 1.4 * ramp(1, 4, t), bend: (t) => { const a = ramp(0.2, 1.2, t), up = ramp(3.4, 4.2, t); return { ...both([-0.5 * a, -0.45 * a, 0]), lowerarm_l: [-0.95 * a, 0, 0], lowerarm_r: [-0.95 * a, 0, 0], neck_01: [0.1 * a, 0, 0], Head: [0.26 * a - 0.45 * up, 0, 0] }; } };
