/**
 * 메리디아: 해시계지기. 머리는 로마 숫자를 새긴 놋쇠 해시계 판이고, 한가운데 금빛 바늘이 비스듬히 섰다. 높이 세운 깃 안에서 목이 볕빛으로 빛난다.
 * 검푸른 판금 옷에 놋쇠 테를 두르고 가슴에 해 무늬, 오른어깨에 겹겹의 어깨판, 등에는 금빛 금이 간 긴 망토. 손에는 제 키만 한 놋쇠 시곗바늘을 짚는다.
 */
import { SNAP } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { ramp, sym, type Forge, type P2 } from './forge';
import { slab } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { mix, rnd, stick, type P3 } from './lady';
import { trunk } from './limbs';
import { band } from './mantle';
import type { Shape } from './physique';
import type { Mats } from './velo';

const TAU = PI * 2;
/** 키가 크고 곧은 몸: 다리가 길고 어깨가 반듯하다 */
export const meridiaShape: Shape = { clavicle: [1.1, 1.0], neck_01: [1.1, 1.0], pelvis: [1, 0.98], spine_01: [1.04, 0.98], spine_02: [1.04, 1.0], spine_03: [1.03, 1.03, 1.02], upperarm: [1.06, 1.0], lowerarm: [1.08, 1.02], hand: [1.08, 1.04], thigh: [1.12, 0.98], calf: [1.14, 0.98], foot: [1.04, 1.04], Head: [1, 0.9] };
/** 해시계 판이 하늘로 들린 각도: 앞을 보면서 볕을 받는다 */
const TILT = 0.52, R0 = 0.182;

export function meridia(f: Forge, m: Mats): void {
  const cloth = m({ color: 0x242c3c, kind: 'cloth', rough: 0.92, freq: 220, bump: 1.4 }), robe = m({ color: 0x343b4a, kind: 'cloth', rough: 0.9, freq: 200, bump: 1.6 }), plate = m({ color: 0x475064, kind: 'steel', metal: 0.55, rough: 0.42, freq: 38, bump: 1.6, chip: { color: 0x9a7436, amt: 0.05, freq: 30 } }), dark = m({ color: 0x14161b, kind: 'steel', metal: 0.6, rough: 0.5, freq: 60, bump: 0.9 });
  const bronze = m({ color: 0xbd8640, kind: 'steel', metal: 0.8, rough: 0.33, freq: 44, bump: 0.9, glow: 0.12 }), old = m({ color: 0xba8a4c, kind: 'steel', metal: 0.55, rough: 0.46, freq: 60, bump: 1.6, glow: 0.18 }), gold = m({ color: 0xe2b050, kind: 'steel', metal: 0.8, rough: 0.24, freq: 24, bump: 0.3, coat: 0.8, glow: 0.3 }), sun = m({ color: 0xffb03a, kind: 'glow', glow: 2.6, pulse: 0.2 }), ember = m({ color: 0xff9428, kind: 'glow', glow: 1.7, pulse: 0.3 });
  const g = f.fig, K = new Kit(f), B = K.body, H = g.at('Head'), n = g.at('neck_01'), kk = K.k, W = B.mean / 0.133, E = { w: 0.009, h: 0.0045, mat: bronze };
  f.suit(cloth, dark, 0.005, (b) => !/Head|neck/.test(b)); // 사람 머리는 없다

  /* ── 머리: 해시계 판. 눈도 입도 없고, 바늘이 드리운 그림자가 표정을 대신한다 ── */
  const c: P3 = [0, H.y + 0.15, H.z + 0.05], X = M(c, [PI / 2 - TILT, 0, 0]), on = (x: number, y: number, z: number, r: P3 = [0, 0, 0]) => X.clone().multiply(M([x, y, z], r)); // 판의 자리: x 옆 · z 아래쪽 · y 판에서 나오는 쪽
  f.part(turn([[0, -0.026], [R0 * 0.72, -0.024], [R0 * 0.94, -0.014], [R0, -0.004], [R0, 0.008], [R0 * 0.965, 0.0165], [R0 * 0.93, 0.0165], [R0 * 0.915, 0.0115], [0, 0.0105]], 64, 0.4), old, 'Head', X);
  for (const [r, w] of [[0.955, 0.0034], [0.7, 0.0022], [0.665, 0.0018], [0.4, 0.0022], [0.13, 0.004]] as P2[]) f.part(ring(R0 * r, w, 64, TAU, 6).rotateX(PI / 2), r > 0.9 || r < 0.2 ? gold : bronze, 'Head', on(0, r > 0.9 ? 0.0165 : 0.0112, 0));
  // 시각: 열두 자리의 굵은 금, 세 시각마다 로마 숫자처럼 겹친 획, 사이사이 잔금
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0, s = Math.sin(a), q = -Math.cos(a), L = big ? 0.036 : 0.009, r = R0 * (big ? 0.81 : 0.885); const many = big ? (i % 15 === 0 ? [-1, 0, 1] : [0]) : [0]; for (const e of many) f.part(soft(big ? 0.0062 : 0.0022, 0.0028, L * (e ? 0.86 : 1), 0.0008), big ? (i === 0 ? sun : gold) : bronze, 'Head', on(s * r + Math.cos(a) * e * 0.012, 0.0122, q * r + Math.sin(a) * e * 0.012, [0, -a, 0])); }
  // 안쪽 해 무늬
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, L = i % 2 ? 0.024 : 0.036, r = R0 * 0.13 + L / 2 + 0.004; f.part(soft(0.0046, 0.002, L, 0.0006), i % 2 ? bronze : gold, 'Head', on(Math.sin(a) * r, 0.0115, -Math.cos(a) * r, [0, -a, 0])); }
  // 바늘: 가운데에서 앞으로 솟은 세모난 날. 날 끝에 볕이 맺힌다
  { const s = new THREE.Shape([[0.052, 0], [-0.05, 0], [-0.088, 0.126], [-0.076, 0.13], [-0.018, 0.052], [0.02, 0.022]].map(([x, y]) => new THREE.Vector2(x, y))), q = new THREE.ExtrudeGeometry(s, { depth: 0.007, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0018, bevelSegments: 1 }).translate(0, 0, -0.0035).rotateY(-PI / 2); f.part(q, gold, 'Head', on(0, 0.011, 0)); f.part(ball(0.0065, undefined, undefined, 10), sun, 'Head', on(0, 0.139, -0.082)); }
  // 바늘이 가리키는 빛 한 줄기 (판에 그어진 볕)
  f.part(soft(0.0055, 0.002, 0.074, 0.0008), sun, 'Head', on(0.052, 0.0118, 0.044, [0, -0.87 + PI, 0]));
  // 판을 받치는 뒤쪽 굴대와 빛나는 목
  f.part(turn([[0.06, -0.026], [0.05, -0.05], [0.036, -0.07], [0, -0.074]], 24), bronze, 'Head', X); f.part(sweep([[0, n.y - 0.045, n.z + 0.004], [0, n.y + 0.03, n.z + 0.006], [0, H.y + 0.03, H.z - 0.002], [0, H.y + 0.09, H.z + 0.012]], [[0.056, 0.056], [0.043, 0.046], [0.036, 0.04], [0.034, 0.036]], { seg: 12, up: [0, 0, 1] }), ember, 'neck_01');
  for (let i = 0; i < 4; i++) f.part(ring(0.047 - 0.002 * i, 0.0042, 28).rotateX(PI / 2 + 0.05), bronze, 'neck_01', [0, n.y + 0.012 + i * 0.024, n.z + 0.006]);

  /* ── 겉옷과 가슴판 ── */
  const T = trunk(f, [[0, 1.52, 0.094, 0.082, 0.092, -0.024], [0.1, 1.498, 0.15, 0.104, 0.124, -0.026], [0.22, 1.446, 0.198, 0.138, 0.158, -0.026], [0.4, 1.35, 0.202, 0.166, 0.17, -0.018], [0.6, 1.22, 0.176, 0.148, 0.15, -0.008], [0.8, 1.075, 0.164, 0.14, 0.142, -0.002], [1, 0.9, 0.2, 0.172, 0.18, -0.004]], (a, v) => 0.003 * Math.sin(a * 7 + v * 18) * ramp(0.5, 0.9, v));
  drape(f, robe, { u: 60, v: 28, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.78 + 0.25 * n2(u * 18, v * 14, 4) }, cloth);
  const F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]);
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.018, gap: 0.036, cell: 0.016, trim: E, crease: 0.45, bulge: (s, l) => 0.016 * Math.exp(-(((Math.abs(s) / W - 0.07) / 0.08) ** 2) - ((l / kk - 0.44) / 0.1) ** 2), grooves: [{ line: F([[0.17, 0.5], [0.12, 0.4], [0.075, 0.27]]), w: 0.004, d: 0.007, mat: bronze, both: true }], out: F(sym([[0, 0.52], [0.06, 0.53], [0.11, 0.56], [0.16, 0.52], [0.19, 0.4], [0.15, 0.29], [0.07, 0.225], [0, 0.19]])) });
  f.plate({ on: B, mat: plate, bone: 'spine_01', th: 0.013, gap: 0.05, cell: 0.018, trim: E, crease: 0.35, out: F(sym([[0, 0.18], [0.07, 0.205], [0.12, 0.23], [0.13, 0.15], [0.09, 0.1], [0, 0.075]])) });
  f.plate({ on: B, mat: plate, bone: 'spine_03', th: 0.018, gap: 0.036, cell: 0.02, trim: E, crease: 0.35, out: F(sym([[0, 0.57], [0.09, 0.57], [0.15, 0.51], [0.16, 0.38], [0.12, 0.27], [0, 0.24]])).map(([a, b]): P2 => [a + K.back, b]) });
  // 해 무늬: 가운데에 볕을 담은 둥근 판, 열여섯 갈래 살
  const medal = (x: THREE.Matrix4, r: number, bone: string, rays = 16) => { const y = (p: P3, q: P3 = [0, 0, 0]) => x.clone().multiply(M(p, q)); f.part(turn([[0, 0.002], [r * 0.9, 0.002], [r, 0.006], [r, 0.011], [r * 0.9, 0.013], [r * 0.84, 0.009], [0, 0.009]], 36, 0.4).rotateX(PI / 2), old, bone, x); f.part(ring(r * 0.95, 0.0034, 40, TAU, 6), gold, bone, y([0, 0, 0.012])); for (let i = 0; i < rays; i++) { const a = i / rays * TAU, L = r * (i % 2 ? 0.34 : 0.48); f.part(soft(r * 0.085, L, 0.004, 0.001), i % 2 ? bronze : gold, bone, y([Math.sin(a) * (r * 0.3 + L / 2), Math.cos(a) * (r * 0.3 + L / 2), 0.0105], [0, 0, -a])); } f.part(ball(r * 0.27, r * 0.27, r * 0.17, 16), sun, bone, y([0, 0, 0.011])); };
  medal(stick(B, 0, 0.405 * kk, 0.062), 0.062, 'spine_03');
  // 배로 내려온 한 줄 빛과 허리띠의 해
  for (const [l, h] of [[0.27, 0.05], [0.16, 0.035]] as P2[]) f.part(slab([0.0075, 0.0075], h, [0.008, 0.008], 0.6), ember, l > 0.25 ? 'spine_02' : 'spine_01', stick(B, 0, l * kk, 0.066));
  band(f, T, old, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.8]), -0.058, 0.013, 60); { const p = T.at(0, 0.8, 0.018); medal(M(p), 0.05, 'spine_01', 12); for (const a of [0.75, -0.75, 1.5, -1.5]) { const q = T.at(a, 0.8, 0.018); f.part(slab([0.03, 0.03], 0.05, [0.01, 0.01]), bronze, 'spine_01', M(q, [0, a, 0])); } }
  // 높이 세운 깃: 앞이 갈라지고 놋쇠 단을 둘렀다. 판이 가려지지 않게 앞이 낮다
  { const col = (a: number, v: number, out = 0): P3 => { const C = Math.cos(a), h = 0.075 + 0.035 * ramp(0.5, -0.6, C); return [Math.sin(a) * (0.088 + 0.03 * v + out), n.y - 0.02 + h * v - 0.022 * Math.max(0, C), n.z + 0.004 + C * (0.09 + 0.032 * v + out) - 0.012 * v]; }, A = (u: number) => 0.3 + u * (TAU - 0.6), w: Array<[string, number]> = [['spine_03', 0.7], ['neck_01', 0.3]];
    drape(f, robe, { u: 48, v: 6, lining: 0.009, at: (u, v) => col(A(u), v), weigh: () => w, keep: () => 1, tone: () => 0.95 }, cloth); f.part(sweep(Array.from({ length: 41 }, (_, i) => col(A(i / 40), 1, 0.001)), [[0.006, 0.006]], { seg: 60 }), bronze, 'neck_01'); for (const s of [1, -1]) f.part(sweep([col(s * 0.3, 0), col(s * 0.3, 0.5), col(s * 0.3, 1)], [[0.006, 0.006]], { seg: 8 }), bronze, 'neck_01'); }

  /* ── 팔다리: 놋쇠 테를 두른 판금 ── */
  const mk = f.mark(), P = { mat: plate, hard: true, trim: E };
  K.shoulder(2, { ...P, size: 1.02, puff: 0.034 }); K.upperArm({ mat: cloth }); K.elbow({ mat: plate, trim: E, r: 0.05 }); K.forearm({ ...P, flare: 0.024, grooves: [{ line: [[0, 0.05], [0, 0.19]], w: 0.005, d: 0.006, mat: ember }] }); K.hand({ mat: plate, knuckle: bronze, k: 1.0 });
  K.cuisse(P); K.knee({ ...P, r: 0.056 }); K.greave({ ...P, grooves: [{ line: [[0, 0.08], [0, 0.3]], w: 0.005, d: 0.006, mat: bronze }] }); K.boot({ mat: plate, second: cloth, sole: dark, k: 1.02 }); f.mirror(mk);
  // 오른어깨: 겹겹이 흘러내린 어깨판 석 장. 가장 윗장에 해 무늬
  { const a0 = g.at('upperarm_r'), lame = (i: number) => (u: number, v: number): P3 => { const t = mix(-1.35, 1.35, u), d = 0.01 + i * 0.062 + v * 0.105, r = 0.112 + 0.012 * i + 0.022 * v + 0.01 * Math.sin(v * PI); return [a0.x + 0.055 - d * 0.9 - 0.025 * Math.cos(t), a0.y + 0.012 + Math.cos(t) * r - d * 0.34, a0.z + Math.sin(t) * r * 1.02]; }, hang = (i: number): Array<[string, number]> => (i < 1 ? [['clavicle_r', 0.6], ['upperarm_r', 0.4]] : [['clavicle_r', 0.35], ['upperarm_r', 0.65]]);
    for (let i = 2; i >= 0; i--) { const q = lame(i); drape(f, plate, { u: 28, v: 5, lining: 0.012, at: q, weigh: () => hang(i), keep: () => 1, tone: (u, v) => 0.75 + 0.3 * n2(u * 14, v * 5, i) }, dark); f.part(sweep(Array.from({ length: 25 }, (_, j) => q(j / 24, 1)), [[0.0062, 0.0062]], { seg: 36 }), bronze, 'upperarm_r'); }
    const p = lame(0)(0.66, 0.55), o = new THREE.Vector3(-0.25, 0.75, 0.62).normalize(); medal(M([p[0] + o.x * 0.006, p[1] + o.y * 0.006, p[2] + o.z * 0.006], [-Math.asin(o.y), Math.atan2(o.x, o.z), 0]), 0.046, 'clavicle_r', 12); }

  /* ── 놋쇠 시곗바늘: 땅에 짚는 긴 대. 위 끝은 마름모 바늘촉과 해 고리 ── */
  const h = gripOf(f), z = (d: number, y = 0, x = 0): P3 => [h[0] + x, h[1] + y, h[2] + d], rod = (p: P2[], k = 14) => turn(p, k, 0.5).rotateX(PI / 2);
  f.part(rod([[0.0125, -0.98], [0.0155, -0.4], [0.0155, 0.3], [0.012, 0.62]]), bronze, 'hand_r', h); f.part(rod([[0, -1.05], [0.014, -1.0], [0.022, -0.97], [0.014, -0.93]]), gold, 'hand_r', h); for (const d of [-0.5, -0.12, 0.13, 0.42]) f.part(rod([[0.015, -0.014], [0.0215, -0.008], [0.0215, 0.008], [0.015, 0.014]]), gold, 'hand_r', z(d)); f.part(rod([[0.0185, -0.09], [0.0195, 0], [0.0185, 0.09]]), dark, 'hand_r', h);
  // 해 고리와 촉
  f.part(ring(0.055, 0.009, 36, TAU, 8).rotateY(PI / 2), gold, 'hand_r', z(0.672)); f.part(ball(0.024, 0.024, 0.024, 14), sun, 'hand_r', z(0.672)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8; f.part(soft(0.008, 0.026, 0.008, 0.002), bronze, 'hand_r', M(z(0.672 + Math.sin(a) * 0.076, Math.cos(a) * 0.076), [a, 0, 0])); }
  { const s = new THREE.Shape([[0.72, 0.008], [0.79, 0.04], [0.98, 0], [0.79, -0.04], [0.72, -0.008]].map(([x, y]) => new THREE.Vector2(x, y))); const q = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, -0.004).rotateY(-PI / 2); f.part(q, gold, 'hand_r', h); f.part(sweep([z(0.755), z(0.93)], [[0.004, 0.0085], [0.002, 0.0085]], { seg: 6 }), ember, 'hand_r'); }
  // 옷에 간 금빛 금
  for (let i = 0; i < 9; i++) { const a = mix(1.7, 4.6, rnd(i + 2)), v = mix(0.3, 0.75, rnd(i + 20)), pts = Array.from({ length: 5 }, (_, j): P3 => T.at(a + 0.05 * (rnd(i * 7 + j) - 0.5) * j, v + j * 0.045, 0.004)); f.part(sweep(pts, [[0.0012, 0.0012], [0.0028, 0.002], [0.0008, 0.0008]], { seg: 10 }), ember, v < 0.5 ? 'spine_02' : 'spine_01'); }
}
const G: P3 = [-0.826, 1.418, -0.058], hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 쓰러짐: 바늘을 짚고 무릎을 꿇은 채 볕이 식고, 판이 땅으로 기울며 눕는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.85, 'kneel', 0.95], [2.1, 'kneel', 1.2]], point: (t) => [1 - ramp(1.05, 1.55, t), 1.45, 0], heat: (t) => 1.6 * ramp(1.6, 0.3, t) + 0.05, sway: (t) => ({ up: -0.2 * ramp(1.1, 1.6, t) }), bend: (t) => ({ pelvis: [0, 0, 1.3 * ramp(1.05, 1.6, t)], neck_01: [0.3 * ramp(0.5, 1.2, t), 0, 0], Head: [0.3 * ramp(0.6, 1.3, t), 0, 0] }) };
/** 바늘을 들어 겨누고 볕 한 줄기를 쏜다 */
const shot = (at: number, end: number, side: number): Act => ({ keys: [[0, 'idle', 0], [at * 0.7, 'cross', 0.28], [at, 'cross', 0.34], [at + 0.2, 'cross', 0.38], [end, 'idle', 0]], hit: at, point: (t) => [1, mix(1.45, 0.06, ramp(0, at * 0.85, t) * ramp(end, end - 0.32, t)) + 0.14 * hump(at + 0.07, 0.07, t), side * ramp(0, at, t) * ramp(end, at + 0.2, t)], heat: (t) => 1 + 2.2 * hump(at, 0.1, t), sway: (t) => ({ fwd: 0.07 * hump(at, 0.1, t) }), trail: [[at * 0.4, at + 0.1]], bend: (t) => { const a = hump(at, 0.18, t); return { spine_03: [0, 0.16 * a * side, 0], upperarm_l: [0.1 * a, 0, 0.18 * a] }; } });
/** 태엽 한 눈금씩: 0.2초마다 한 칸 (0~3) */
const click = (t: number) => ramp(0.1, 0.18, t) + ramp(0.28, 0.36, t) + ramp(0.46, 0.54, t);
export const meridiaMoves: Moves = {
  // 바늘을 곧게 세워 짚고, 초침처럼 또박또박 걷는다. 허리와 목은 늘 곧다. 걸을 때는 바늘 끝을 앞으로 숙여 얼굴판을 가리지 않는다
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.35, heft: 0.2, lean: 0.02, poise: 0.85, point: { idle: [1, 1.5, 0.05], run: [1, 0.62, 0.02] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.6], b: [G[0], G[1], G[2] + 0.98], color: 0xffc65a }],
  gait: (ph) => ({ up: 0.008 * Math.abs(Math.sin(ph * PI * 2)), bend: { spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], upperarm_r: [-0.12 * Math.sin(ph * PI * 2), 0, 0] } }),
  attacks: [shot(0.24, 0.85, 0.12), shot(0.22, 0.8, -0.14)],
  death: fall,
  casts: {
    // 해시계: 바늘을 높이 들었다가 땅에 곧게 꽂는다
    mech_meridia: { whole: true, two: 0, keys: [[0, 'idle', 0], [0.16, 'chop', 0.9], [0.2 - SNAP, 'chop', 0.97], [0.2, 'chop', 0], [0.32, 'chop', 0.15], [0.55, 'chop', 0.28], [0.95, 'idle', 0]], point: (t) => [1, t < 0.18 ? 1.55 : t < 0.6 ? 1.5 - 1.75 * ramp(0.18, 0.3, t) : 1.45, 0], trail: [[0.16, 0.36]], heat: (t) => 1 + 2 * hump(0.32, 0.14, t), sway: (t) => ({ up: 0.08 * hump(0.15, 0.1, t) - 0.08 * hump(0.36, 0.1, t), fwd: 0.08 * hump(0.36, 0.14, t) }) },
    // 한낮: 바늘로 하늘을 가리켰다가 그 자리를 짚어 내린다
    md_flare: { keys: [[0, 'idle', 0], [0.2, 'idle', 0.3], [0.42, 'idle', 0.45], [0.58, 'cross', 0.34], [1.0, 'idle', 0]], point: (t) => [1, 1.5 - 1.42 * ramp(0.38, 0.52, t) * ramp(0.98, 0.72, t), 0], trail: [[0.36, 0.6]], heat: (t) => 1 + 2.6 * hump(0.45, 0.16, t), sway: (t) => ({ up: 0.05 * hump(0.26, 0.14, t) }), bend: (t) => { const a = ramp(0.05, 0.22, t) * ramp(0.52, 0.38, t); return { upperarm_r: [-1.75 * a, 0, 0.4 * a], lowerarm_r: [-0.7 * a, 0, 0], Head: [-0.16 * a, 0, 0], spine_03: [-0.06 * a, 0, 0], upperarm_l: [0.2 * a, 0, 0.3 * a] }; } },
    // 태엽 감기: 왼손으로 가슴의 해를 짚고 세 번 감는다
    md_wind: { keys: [[0, 'idle', 0], [0.7, 'idle', 0.4], [1.0, 'idle', 0.6]], point: () => [1, 1.5, 0], heat: (t) => 1 + 2.2 * ramp(0.1, 0.6, t) * ramp(1.1, 0.75, t), sway: (t) => { const n = click(t), o = ramp(0.6, 0.7, t) * ramp(1, 0.8, t); return { up: -0.02 * n * (1 - o) + 0.09 * o, yaw: -0.1 * n * (1 - o) }; },
      // 세 번 감는 동안 팔꿈치가 크게 돌고 몸이 한 눈금씩 비틀려 낮아진다. 놓는 순간 (0.64초) 태엽이 풀리듯 팔과 가슴이 활짝 열린다
      bend: (t) => { const a = ramp(0.0, 0.12, t) * ramp(0.7, 0.62, t), o = ramp(0.61, 0.7, t) * ramp(1, 0.8, t), n = click(t) * a, w = t * 31.4, c = Math.cos(w) * a, s = Math.sin(w) * a; return { aim_l: [(0.52 + 0.16 * c) * a + 0.98 * o, (-0.55 + 0.3 * s) * a + 1.0 * o, (1.55 + 0.22 * s) * a + 0.1 * o], hand_l: [0, 0, 0.5 * s], spine_01: [0.03 * n, -0.05 * n + 0.06 * o, 0], spine_02: [0.05 * n - 0.1 * o, -0.07 * n + 0.1 * o, 0.03 * s], spine_03: [0.05 * n - 0.14 * o, -0.08 * n + 0.14 * o, 0], Head: [0.1 * a - 0.2 * o, 0.1 * n - 0.1 * o, 0.05 * s], thigh_l: [-0.09 * n, 0, 0], calf_l: [0.18 * n, 0, 0], thigh_r: [-0.09 * n, 0, 0], calf_r: [0.18 * n, 0, 0], foot_l: [-0.09 * n, 0, 0], foot_r: [-0.09 * n, 0, 0] }; } },
    // 열두 번의 정오: 바늘을 머리 위에서 시계 방향으로 한 바퀴 돌리고 땅에 내려 짚는다
    ult: { whole: true, two: 0, keys: [[0, 'idle', 0], [0.26, 'idle', 0.3], [0.66, 'idle', 0.55], [0.7, 'chop', 0], [0.84, 'chop', 0.15], [1.4, 'chop', 0.3], [2.0, 'idle', 0]], point: (t) => [1, t < 0.66 ? 1.25 : t < 1.5 ? 1.25 - 1.6 * ramp(0.66, 0.82, t) : 1.45, 0.75 * Math.sin(t * 11) * ramp(0.05, 0.2, t) * ramp(0.72, 0.6, t)], trail: [[0.1, 0.9]], heat: (t) => 1.4 + 3 * ramp(0.2, 0.6, t) * ramp(2, 1.4, t), sway: (t) => ({ up: 0.09 * ramp(0.1, 0.35, t) * ramp(0.86, 0.7, t) - 0.08 * hump(0.9, 0.14, t) }), bend: (t) => { const a = ramp(0.08, 0.3, t) * ramp(0.85, 0.65, t), o = ramp(0.8, 1, t) * ramp(1.95, 1.5, t); return { Head: [-0.2 * a - 0.1 * o, 0, 0], spine_03: [-0.1 * a, 0, 0], upperarm_r: [-1.75 * a, 0, 0.4 * a], lowerarm_r: [-0.7 * a, 0, 0], upperarm_l: [0.1 * o, 0, 0.75 * o + 0.3 * a], lowerarm_l: [-0.3 * o, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x232936, kind: 'cloth', rough: 0.92, freq: 200, bump: 1.6 }, { color: 0x9a6a2c, kind: 'cloth', rough: 0.55, freq: 160, bump: 1 }, { color: 0x303848, kind: 'cloth', rough: 0.9, freq: 210, bump: 1.5 }],
  cloth: [
    // 등의 긴 망토 · 옆자락 · 앞에 늘어뜨린 놋쇠빛 단
    { bone: 'spine_03', look: 0, len: 1.16, rows: 11, flare: 1.55, stiff: 0.12, wind: 0.9, pleat: [6, 0.022], drop: [0, -1, -0.12], top: [[-0.2, 1.47, -0.07], [-0.14, 1.475, -0.15], [-0.05, 1.48, -0.19], [0.05, 1.48, -0.19], [0.14, 1.475, -0.15], [0.2, 1.47, -0.07]] },
    { bone: 'pelvis', look: 2, len: 0.66, rows: 7, flare: 1.3, stiff: 0.2, wind: 0.6, pleat: [3, 0.016], drop: [0, -1, 0], top: [[0.13, 0.97, 0.12], [0.18, 0.97, 0.04], [0.19, 0.97, -0.05], [0.14, 0.97, -0.13]] },
    { bone: 'pelvis', look: 2, len: 0.66, rows: 7, flare: 1.3, stiff: 0.2, wind: 0.6, pleat: [3, 0.016], drop: [0, -1, 0], top: [[-0.14, 0.97, -0.13], [-0.19, 0.97, -0.05], [-0.18, 0.97, 0.04], [-0.13, 0.97, 0.12]] },
    { bone: 'pelvis', look: 1, len: 0.62, rows: 7, flare: 1.08, stiff: 0.3, wind: 0.5, pleat: [2, 0.01], drop: [0, -1, 0.05], top: [[-0.06, 0.955, 0.17], [0, 0.953, 0.178], [0.06, 0.955, 0.17]] },
  ],
};
/** 귀환 자세 (home.ts): 바늘을 짚고 고개를 들어 해를 올려다보다가, 시각을 적듯 고개를 숙인다 */
export const meridiaHome: Act = { whole: true, two: 0, keys: [[0, 'idle', 0], [7, 'idle', 2.2]], point: () => [1, 1.5, 0], heat: (t) => 1 + 2 * ramp(0.8, 3.4, t), bend: (t) => { const a = ramp(0.2, 1, t), e = ramp(3.3, 3.9, t); return { Head: [-0.22 * a * (1 - e) + 0.22 * e, 0, 0], spine_03: [-0.06 * a, 0, 0], upperarm_l: [0.1 * a, 0, 0.35 * a], lowerarm_l: [-0.5 * a, 0, 0] }; } };
