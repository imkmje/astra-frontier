/**
 * 하겐: 신병 훈련소의 늙은 교관. 챙이 반듯한 교관 모자, 바짝 깎은 흰머리와 짙은 잿빛 콧수염, 약장을 단 짙은 올리브빛 제복.
 * 오른손에 진압봉, 목에 호각을 걸었다. 등을 곧게 펴고 뒤꿈치로 땅을 찍으며 걷는다.
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { drape, n2 } from './echo';
import { cover, fold } from './evan';
import { faceOf } from './face';
import { ramp, type Forge } from './forge';
import { bristles, manFace, OCT, peel, slab, stubble, weather } from './ironclad';
import { gripOf, Kit, PI } from './kit';
import { browsOf, carve, crease, hugOf, itemsOf, lockGeo, mix, rnd, spot, stick, type P3 } from './lady';
import { trunk } from './limbs';
import { band } from './mantle';
import type { Shape } from './physique';
import type { Mats } from './velo';
import { hew, hewAt } from './hew';

const TAU = PI * 2;
/** 나이 들어도 꼿꼿한 군인의 몸: 어깨가 넓고 목이 굵으며 허리는 두툼하다 */
export const hagenShape: Shape = { clavicle: [1.08, 1.02], neck_01: [0.92, 1.1], pelvis: [1, 1.04], spine_01: [1, 1.06], spine_02: [1.01, 1.08], spine_03: [1.02, 1.08, 1.05], upperarm: [1.01, 1.08], lowerarm: [1.01, 1.1], hand: [1.08, 1.1], thigh: [1, 1.06], calf: [1, 1.08], foot: [1.02, 1.06], Head: [1, 1.01] };

/** 예순 줄의 매서운 얼굴: 모난 턱, 꺼진 볼, 낮게 깔린 눈썹뼈, 굳게 다문 입 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.003 * g(0.028, 0.02, 0.024, 0.006) - 0.0026 * g(0.045, -0.048, 0.014, 0.018) + 0.002 * g(0.05, -0.02, 0.014, 0.01) + 0.0022 * g(0, -0.02, 0.008, 0.016) + 0.002 * g(0, -0.092, 0.015, 0.01));
  p.y -= fr * (0.002 * g(0.022, 0.012, 0.018, 0.006) + 0.0018 * g(0.024, -0.064, 0.008, 0.008)); p.x *= 1 + 0.05 * ramp(-0.045, -0.08, p.y) * ramp(-0.125, -0.1, p.y);
}, manFace());

export function hagen(f: Forge, m: Mats): void {
  const coat = m({ color: 0x575a3a, kind: 'cloth', rough: 0.92, freq: 230, bump: 1.5 }), yoke = m({ color: 0x424629, kind: 'cloth', rough: 0.92, freq: 230, bump: 1.4 }), trou = m({ color: 0x43452f, kind: 'cloth', rough: 0.94, freq: 240, bump: 1.4 }), felt = m({ color: 0x35361f, kind: 'cloth', rough: 0.95, freq: 330, bump: 1.1 }), hide = m({ color: 0x33241a, kind: 'hide', rough: 0.5, freq: 170, bump: 0.8 }), boot = m({ color: 0x17140f, kind: 'hide', rough: 0.36, freq: 150, bump: 0.7, coat: 0.5 }), glove = m({ color: 0x3a2b20, kind: 'hide', rough: 0.62, freq: 200, bump: 0.9 });
  const brass = m({ color: 0xc99a45, kind: 'steel', metal: 1, rough: 0.28, freq: 40, bump: 0.4 }), black = m({ color: 0x15161a, kind: 'hide', rough: 0.42, freq: 90, bump: 0.6, coat: 0.4 }), red = m({ color: 0x9a2f2a, kind: 'cloth', rough: 0.8, freq: 300, bump: 0.6 }), blue = m({ color: 0x2f4a7c, kind: 'cloth', rough: 0.8, freq: 300, bump: 0.6 }), pale = m({ color: 0xcfc6a8, kind: 'cloth', rough: 0.8, freq: 300, bump: 0.6 }), gold = m({ color: 0xffc860, kind: 'glow', glow: 1.5, pulse: 0.12 });
  const skin = m({ color: 0xc08e72, kind: 'stone', rough: 0.58, freq: 180, bump: 0.5 }), hair = m({ color: 0xb9b6ae, kind: 'steel', metal: 0, rough: 0.72, freq: 160, bump: 0.7 }), grey = m({ color: 0x8e8b84, kind: 'steel', metal: 0, rough: 0.74, freq: 160, bump: 0.7 }), eyeW = m({ color: 0xd4cfc6, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x5c6e78, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0a0b, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), n = g.at('neck_01'), AL = K.arm.len, FL = K.fore.len, TL = K.thigh.len, SL = K.shin.len;
  f.suit(coat, coat, 0.006, (b) => /spine|clav|upperarm|lowerarm/.test(b)); f.suit(trou, trou, 0.004, (b) => /pelvis|thigh|calf/.test(b)); f.suit(glove, glove, 0.003, (b) => /hand|_0[123]_/.test(b) && !/spine|neck/.test(b)); f.suit(skin, skin, 0.0005, (b, p) => b === 'neck_01' || (b === 'Head' && p.y < H.y + 0.012));

  /* ── 얼굴 ── */
  const fk = 1.15, fa: P3 = [0, H.y + 0.112, H.z + 0.082], fi = f.mark(); faceOf(f, face(), { skin, hair, lock: grey, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]); const it = itemsOf(f); it.splice(it.length - 85, 85); const Q = it[fi].geo, at = (x: number, y: number, z: number): P3 => [fa[0] + x * fk, fa[1] + y * fk, fa[2] + z * fk];
  weather(Q, fa, fk);
  crease(Q, fa, fk, [{ p: [[0.017, -0.024], [0.027, -0.036], [0.032, -0.056]], w: 0.0026, d: 0.0018, both: true }, { p: [[0.05, 0.002], [0.063, 0.008]], w: 0.0016, d: 0.0011, both: true }, { p: [[0.05, -0.004], [0.062, -0.009]], w: 0.0015, d: 0.001, both: true }, { p: [[0.004, 0.012], [0.0055, 0.026]], w: 0.0016, d: 0.0012, both: true }, { p: [[-0.034, 0.042], [0, 0.039], [0.034, 0.042]], w: 0.0018, d: 0.0009 }, { p: [[0.036, -0.066], [0.038, -0.082]], w: 0.002, d: 0.001, both: true }], 0.28);
  const hug = hugOf(Q);
  // 바짝 깎은 옆머리와 뒷머리 (정수리는 모자가 덮는다), 거뭇한 턱
  const side = (x: number, y: number, z: number) => Math.min(ramp(0.004, -0.012, z - 0.35 * Math.max(0, y)), ramp(-0.03 - 0.6 * Math.max(0, -z - 0.05), -0.012 - 0.6 * Math.max(0, -z - 0.05), y)) * (Math.abs(x) > 0.03 || z < -0.05 ? 1 : 0);
  f.part(bristles(Q, fa, fk, 3600, side, (x, _y, _z, r) => ({ len: 0.008 + 0.005 * r, lay: [x * 3, -0.9, -0.7], w: 0.002, c: 0.6 + 0.8 * r }), 5), hair, 'Head');
  f.part(peel(Q, fa, fk, (x, y, z) => stubble(x, y, z) - 0.3, (h) => ({ up: 0.0002 * ramp(0, 0.5, h), tone: 0.8, skin: 0.62 + 0.38 * ramp(0.5, 0, h) }), [1.75, 0.95, 0.65]), grey, 'Head');
  // 콧수염: 인중에서 갈라져 입꼬리 아래로 빗어 내린 굵은 올
  for (const s of [1, -1]) for (let i = 0; i < 74; i++) { const u = rnd(i + (s > 0 ? 0 : 500)), v = rnd(i + 60 + (s > 0 ? 0 : 500)), x = 0.002 + 0.026 * u, y = -0.0425 - 0.006 * v - 0.003 * u, L = 0.013 + 0.006 * rnd(i + 90), q = (dx: number, dy: number, l: number) => hug(at(s * (x + dx), y + dy, 0.03), l); f.part(lockGeo([q(0, 0.001, 0.0006), q(L * 0.5, -L * 0.28, 0.0062 - 0.002 * u), q(L * 0.95, -L * (0.62 + 0.4 * u), 0.0034)], 0.0021 * (0.8 + 0.5 * rnd(i + 120)), { seg: 4, tip: 0.25, flat: 0.7 }), i % 3 ? hair : grey, 'Head'); }
  browsOf(f, hug, at, [grey, hair], { n: 64, x0: 0.009, x1: 0.052, y: (u) => 0.0098 + 0.0078 * Math.sin(u * 2.1) - 0.0015 * u, thick: 0.0042, len: 0.0105, r: 0.0011, wild: 1.3 });

  /* ── 교관 모자: 네 군데를 눌러 세운 꼭대기, 넓고 반듯한 챙, 가죽 띠와 놋쇠 단추 ── */
  { const y0 = H.y + 0.176, z0 = H.z - 0.006, tilt = 0.05, U = 44, W = 12, pos: number[] = [], ix: number[] = [];
    for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const a = i / U * TAU, v = j / W, up = Math.min(1, v / 0.78), top = Math.max(0, (v - 0.78) / 0.22), dent = Math.max(0, Math.cos((a - PI / 4) * 4)) ** 2 * ramp(0.28, 0.85, up), r = mix(0.124, 0.092, up ** 1.5) * (1 - 0.24 * dent) * Math.sqrt(Math.max(0, 1 - top * top)), y = 0.152 * up + 0.022 * Math.sin(top * PI / 2) - 0.008 * dent * top; pos.push(Math.sin(a) * r * 0.95, y0 + y - tilt * Math.cos(a) * r, z0 + Math.cos(a) * r * 1.1); }
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); f.part(q, felt, 'Head');
    const X = M([0, y0, z0], [tilt, 0, 0], [0.95, 1, 1.08]); f.part(turn([[0.1, 0.006], [0.15, 0.004], [0.2, 0.007], [0.222, 0.012], [0.225, 0.008], [0.222, 0.003], [0.2, -0.002], [0.15, -0.006], [0.1, -0.006]], 60, 0.9), felt, 'Head', X); f.part(ring(0.2235, 0.0036, 60, TAU, 6).rotateX(PI / 2), yoke, 'Head', X.clone().multiply(M([0, 0.0085, 0])));
    f.part(turn([[0.1245, 0.003], [0.1285, 0.005], [0.1245, 0.031], [0.121, 0.032]], 48, 0.5), hide, 'Head', X); f.part(ball(0.0125, 0.0125, 0.005, 14), brass, 'Head', M([0, y0 + 0.026, z0 + 0.136], [-0.15, 0, 0])); for (const s of [1, -1]) f.part(ball(0.0042, 0.0042, 0.003, 8), brass, 'Head', M([s * 0.112, y0 + 0.074, z0 + 0.028], [0, s * 1.3, 0]));
  }

  /* ── 제복: 목을 조인 선 깃, 어깨 덧천, 가운데 여밈, 허리띠 아래로 짧은 자락 ── */
  const T = trunk(f, [[0, 1.508, 0.086, 0.078, 0.086, -0.026], [0.1, 1.486, 0.14, 0.1, 0.12, -0.03], [0.22, 1.436, 0.19, 0.136, 0.156, -0.03], [0.4, 1.34, 0.2, 0.162, 0.17, -0.02], [0.6, 1.215, 0.187, 0.157, 0.158, -0.01], [0.8, 1.075, 0.178, 0.15, 0.15, -0.004], [1, 0.9, 0.206, 0.176, 0.178, -0.006]], (a, v) => 0.0035 * Math.sin(a * 5 + v * 21) * ramp(0.45, 0.8, v) + 0.0016 * Math.sin(v * 60 + 2 * Math.sin(a * 2)) * ramp(0.5, 0.75, v));
  drape(f, coat, { u: 64, v: 30, loop: true, lining: 0.006, at: (u, v) => T.at(u * TAU + PI, v), out: (u, v) => T.out(u * TAU + PI, v), weigh: (_p, u, v) => T.on(u * TAU + PI, v), keep: () => 1, tone: (u, v) => 0.8 + 0.2 * n2(u * 18, v * 14, 4) }, yoke);
  // 어깨 덧천: 앞뒤로 물결진 끝단
  drape(f, yoke, { u: 72, v: 9, loop: true, lining: 0.004, at: (u, v) => { const a = u * TAU + PI, lo = 0.29 + 0.045 * Math.cos(a * 2) + 0.018 * Math.cos(a * 4); return T.at(a, 0.03 + (lo - 0.03) * v, 0.007); }, out: (u, v) => T.out(u * TAU + PI, 0.03 + 0.27 * v), weigh: (_p, u, v) => T.on(u * TAU + PI, 0.03 + 0.27 * v), keep: () => 1, tone: (u, v) => 0.85 + 0.15 * n2(u * 26, v * 6, 7) });
  drape(f, yoke, { u: 48, v: 6, loop: true, lining: 0.01, at: (u, v) => { const a = u * TAU + PI, C = Math.cos(a), h = v * 0.062; return [Math.sin(a) * (0.082 + 0.012 * (1 - v)), n.y + 0.002 + h - 0.018 * Math.max(0, C) - 0.012 * v * Math.exp(-((Math.atan2(Math.sin(a), C) / 0.2) ** 2)), n.z + 0.008 + C * (0.084 + 0.012 * (1 - v)) + 0.018 * v]; }, weigh: () => [['spine_03', 0.6], ['neck_01', 0.4]], keep: () => 1, tone: () => 0.95 });
  f.part(sweep(Array.from({ length: 15 }, (_, i): P3 => T.at(0.05, 0.1 + 0.88 * i / 14, 0.006)), [[0.019, 0.005]], { seg: 28, up: [0, 0, 1], sec: OCT, crease: 0.4 }), yoke, 'spine_02'); for (const v of [0.34, 0.48, 0.62, 0.74]) { const p = T.at(0.05, v, 0.013); f.part(ball(0.0095, 0.0095, 0.005, 10), brass, v < 0.45 ? 'spine_03' : v < 0.65 ? 'spine_02' : 'spine_01', p); }
  // 왼가슴의 약장: 네 줄
  { const cols = [[black, pale, red], [red, pale, red], [blue, pale, black], [pale, red, pale]], v0 = 0.365; cols.forEach((row, j) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const a = 0.44 + (i + (k - 1) / 3.2) * 0.165, p = T.at(a, v0 + j * 0.032, 0.014), o = T.out(a, v0 + j * 0.032); f.part(soft(0.0092, 0.0145, 0.005, 0.001), row[(k + i) % 3], 'spine_03', M(p, [-Math.asin(o[1]), Math.atan2(o[0], o[2]), 0])); } }); }
  // 가슴 주머니, 호각과 끈
  for (const s of [1, -1]) { const p = T.at(s * 0.62, 0.56, 0.009), o = T.out(s * 0.62, 0.56), X = M(p, [-Math.asin(o[1]), Math.atan2(o[0], o[2]), 0]); f.part(soft(0.084, 0.078, 0.014, 0.005), coat, 'spine_02', X); f.part(soft(0.088, 0.026, 0.018, 0.005), yoke, 'spine_02', X.clone().multiply(M([0, 0.032, 0.002]))); f.part(ball(0.006, 0.006, 0.004, 8), brass, 'spine_02', X.clone().multiply(M([0, 0.024, 0.012]))); }
  f.part(sweep([T.at(-0.9, 0.06, 0.012), T.at(-0.62, 0.22, 0.016), T.at(-0.42, 0.4, 0.014), T.at(-0.52, 0.5, 0.018)], [[0.0036, 0.0036]], { seg: 18 }), pale, 'spine_03'); { const p = T.at(-0.52, 0.515, 0.024); f.part(turn([[0, -0.011], [0.0105, -0.01], [0.0105, 0.01], [0, 0.011]], 14, 0.5).rotateZ(PI / 2), brass, 'spine_03', p); f.part(soft(0.011, 0.01, 0.03, 0.002), brass, 'spine_03', [p[0], p[1] + 0.007, p[2] + 0.012]); }
  // 허리띠와 놋쇠 죔쇠, 어깨띠
  band(f, T, hide, Array.from({ length: 13 }, (_, i): [number, number] => [PI - i / 12 * TAU, 0.8]), -0.052, 0.01, 60); { const p = T.at(0, 0.8, 0.016); f.part(slab([0.064, 0.064], 0.052, [0.012, 0.012]), brass, 'spine_01', p); f.part(slab([0.034, 0.034], 0.024, [0.01, 0.01]), gold, 'spine_01', [p[0], p[1], p[2] + 0.004]); } for (const a of [0.95, -0.95, 1.7]) { const p = T.at(a, 0.86, 0.022); f.part(slab([0.07, 0.074], 0.076, [0.034, 0.038]), hide, 'pelvis', M(p, [0, a, 0])); f.part(ball(0.006, 0.006, 0.004, 8), brass, 'pelvis', T.at(a, 0.855, 0.044)); }

  /* ── 팔다리 ── */
  const mk = f.mark();
  cover(f, coat, K.arm, K.fore, ['upperarm_l', 'lowerarm_l'], { l0: -0.03, l1: AL + FL - 0.03, u: 28, v: 44, top: 'clavicle_l', ease: (l, a) => 0.013 + 0.75 * fold(AL, AL + FL)(l, a), tone: (u, v) => 0.8 + 0.24 * n2(u * 14, v * 20, 5) });
  f.plate({ on: K.fore, mat: yoke, bone: 'lowerarm_l', th: 0.008, gap: 0.018, bev: 0.002, cell: 0.03, out: [[-PI * K.fore.mean, FL - 0.085], [PI * K.fore.mean, FL - 0.085], [PI * K.fore.mean, FL - 0.022], [-PI * K.fore.mean, FL - 0.022]] });
  // 어깨 견장과 소매의 상사 계급장 (갈매기 셋과 받침 둘)
  f.part(sweep([T.at(1.25, 0.05, 0.012), T.at(1.42, 0.12, 0.016), [g.at('upperarm_l').x + 0.022, g.at('upperarm_l').y + 0.072, -0.012]], [[0.022, 0.004]], { seg: 10, up: [0, 1, 0], sec: OCT, crease: 0.4 }), yoke, 'clavicle_l'); f.part(ball(0.0075, 0.005, 0.0075, 10), brass, 'clavicle_l', T.at(1.3, 0.06, 0.018));
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) f.part(soft(0.04, 0.0075, 0.004, 0.001), brass, 'upperarm_l', stick(K.arm, -PI / 2, AL * 0.36 + i * 0.0145, 0.0235).multiply(M([s * 0.0175, 0, -0.002], [0, s * 0.35, (i < 3 ? 1 : -1) * s * 0.42])));
  K.hand({ mat: glove, k: 1.1 });
  cover(f, trou, K.thigh, K.shin, ['thigh_l', 'calf_l'], { l0: -0.02, l1: TL + SL * 0.42, u: 26, v: 38, ease: (l, a) => 0.012 + 0.75 * fold(TL, TL + SL * 0.5)(l, a) - 0.008 * ramp(0.1, -0.02, l), tone: (u, v) => 0.8 + 0.26 * n2(u * 14, v * 22, 7) });
  // 바지 옆줄, 윤을 낸 목 긴 군화
  f.part(sweep(Array.from({ length: 9 }, (_, i): P3 => spot(K.thigh, PI / 2, 0.02 + (TL - 0.05) * i / 8, 0.021).toArray() as P3), [[0.009, 0.003]], { seg: 16, up: [1, 0, 0], sec: OCT }), brass, 'thigh_l');
  f.plate({ on: K.shin, mat: boot, bone: 'calf_l', th: 0.012, gap: 0.012, cell: 0.02, bulge: (_s, l) => 0.014 * Math.exp(-(((l - SL * 0.3) / 0.09) ** 2)) + 0.006 * ramp(SL * 0.16, SL * 0.1, l), out: [[-PI * K.shin.mean, SL * 0.12], [PI * K.shin.mean, SL * 0.12], [PI * K.shin.mean, SL * 0.99], [-PI * K.shin.mean, SL * 0.99]] }); for (const l of [0.17, 0.86]) f.plate({ on: K.shin, mat: hide, bone: 'calf_l', th: 0.006, gap: l < 0.5 ? 0.032 : 0.022, bev: 0.002, cell: 0.03, out: [[-PI * K.shin.mean, SL * l - 0.011], [PI * K.shin.mean, SL * l - 0.011], [PI * K.shin.mean, SL * l + 0.011], [-PI * K.shin.mean, SL * l + 0.011]] });
  K.boot({ mat: boot, second: boot, sole: black, k: 1.06 }); f.mirror(mk);

  /* ── 진압봉: 가죽 감은 손잡이, 검은 몸, 놋쇠 테 셋 ── */
  const h = gripOf(f), z = (d: number): P3 => [h[0], h[1], h[2] + d]; f.part(turn([[0, -0.16], [0.021, -0.158], [0.024, -0.14], [0.018, -0.12], [0.0185, 0.08], [0.021, 0.1], [0.0225, 0.3], [0.0255, 0.62], [0.026, 0.72], [0.018, 0.745], [0, 0.75]], 16, 0.5).rotateX(PI / 2), black, 'hand_r', h);
  for (let i = 0; i < 15; i++) f.part(ring(0.0195, 0.0044, 14, TAU, 6), hide, 'hand_r', z(-0.112 + i * 0.0135)); for (const [d, r] of [[0.108, 0.0245], [0.6, 0.0285], [0.7, 0.029], [-0.145, 0.0255]]) f.part(turn([[r - 0.003, -0.012], [r, -0.009], [r, 0.009], [r - 0.003, 0.012]], 16, 0.5).rotateX(PI / 2), brass, 'hand_r', z(d)); f.part(turn([[0.0275, -0.004], [0.0292, 0], [0.0275, 0.004]], 16).rotateX(PI / 2), gold, 'hand_r', z(0.65));
  f.part(sweep([z(-0.15), [h[0] - 0.02, h[1] - 0.05, h[2] - 0.16], [h[0] + 0.005, h[1] - 0.09, h[2] - 0.12], [h[0] + 0.02, h[1] - 0.05, h[2] - 0.1], z(-0.14)], [[0.004, 0.002]], { seg: 18 }), hide, 'hand_r');
}

const G: P3 = [-0.826, 1.418, -0.058], hump = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 쓰러짐: 봉을 짚고 한 무릎으로 버티다가, 왼손을 모자챙에 올린 채 옆으로 눕는다 */
const fall: Act = { keys: [[0, 'hit', 0.05], [0.24, 'kneel', 0.3], [0.85, 'kneel', 0.95], [2.1, 'kneel', 1.2]], point: (t) => [1 - ramp(1.1, 1.6, t), -1.1, 0], sway: (t) => ({ up: -0.2 * ramp(1.15, 1.65, t) }), bend: (t) => { const s = ramp(0.35, 0.8, t) * ramp(1.5, 1.2, t); return { pelvis: [0, 0, 1.3 * ramp(1.1, 1.65, t)], neck_01: [0.3 * ramp(0.4, 1, t), 0, 0], Head: [0.2 * ramp(0.6, 1.3, t), 0, 0], upperarm_l: [-1.2 * s, 0, 0.3 * s], lowerarm_l: [-1.5 * s, 0, 0] }; } };
export const hagenMoves: Moves = {
  // 사열하듯 걷는다: 등을 펴고 봉은 어깨에 붙여 세운다
  idle: 'swordIdle', calm: 'idle', run: 'walk', stride: 2.2, heft: 0.4, lean: 0.04, poise: 0.65, point: { idle: [0.8, 0.75, 0.2], run: [0.9, 1.15, 0.1] },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.25], b: [G[0], G[1], G[2] + 0.74], color: 0xffcf7a }],
  gait: (ph) => ({ up: -0.008 * Math.abs(Math.sin(ph * PI * 2)), bend: { spine_03: [-0.05, 0.05 * Math.sin(ph * PI * 2), 0], Head: [0.03, -0.05 * Math.sin(ph * PI * 2), 0] } }),
  attacks: [
    // 옆으로 후려치고, 되돌려 치고, 머리 위에서 내리친다
    { keys: [[0, 'slashA', 0], [0.19, 'slashA', 0.19], [0.32, 'slashA', 0.36], [0.44, 'slashA', 0.43], [0.62, 'slashAr', 0.35], [0.95, 'slashAr', 0.95]], hit: 0.23, trail: [[0.12, 0.38]], sway: (t) => ({ fwd: 0.14 * hump(0.3, 0.13, t) }), bend: (t) => ({ upperarm_l: [0, 0, 0.35 * hump(0.28, 0.16, t)] }) },
    { keys: [[0, 'slashB', 0.02], [0.18, 'slashB', 0.18], [0.3, 'slashB', 0.36], [0.44, 'slashB', 0.48], [0.9, 'swordIdle', 0]], hit: 0.225, trail: [[0.12, 0.38]], sway: (t) => ({ fwd: 0.14 * hump(0.29, 0.13, t) }) },
    { keys: [...hew(0, 0.17, 0.3, 0.46), [0.95, 'swordIdle', 0]], hit: 0.3, point: hewAt(0.17, 0.3, 0.9), trail: [[0.17, 0.4]], sway: (t) => ({ fwd: 0.16 * hump(0.33, 0.13, t), up: -0.04 * hump(0.36, 0.08, t) }) },
  ],
  death: fall,
  casts: {
    // 집중 사격: 0.2초에 크게 후려치고, 그 봉을 그대로 뻗어 쏠 곳을 가리킨다
    hg_volley: { keys: [[0, 'slashA', 0.06], [0.11, 'slashA', 0.19], [0.22, 'slashA', 0.36], [0.4, 'cross', 0.32], [0.95, 'cross', 0.38], [1.3, 'swordIdle', 0]], point: (t) => [ramp(0.26, 0.42, t), 0.02, 0], trail: [[0.05, 0.3]], heat: (t) => 1 + 1.8 * hump(0.45, 0.25, t), sway: (t) => ({ fwd: 0.22 * hump(0.22, 0.12, t) + 0.1 * ramp(0.3, 0.45, t) * ramp(1.2, 0.9, t) }), bend: (t) => { const a = ramp(0.3, 0.45, t) * ramp(1.25, 0.95, t); return { upperarm_l: [0.25 * a, 0, 0.3 * a], Head: [-0.06 * a, 0, 0] }; } },
    // 돌격 구령: 호각을 물고 봉을 앞으로 내뻗으며 뛰어들어 내리친다
    hg_order: { whole: true, keys: [[0, 'swordDash', 0.06], [0.16, 'swordDash', 0.24], [0.2, 'chop', 0], [0.3, 'chop', 0.15], [0.52, 'chop', 0.28], [0.7, 'roar', 0.4], [1.05, 'swordIdle', 0]], point: (t) => [1, t < 0.2 ? 0.9 : t < 0.5 ? -0.2 : 1.2, 0], trail: [[0.14, 0.4]], heat: (t) => 1 + 1.8 * hump(0.3, 0.14, t), sway: (t) => ({ up: 0.12 * hump(0.14, 0.08, t) - 0.12 * hump(0.34, 0.1, t), pitch: 0.16 * hump(0.32, 0.12, t) }), bend: (t) => { const a = hump(0.08, 0.1, t); return { upperarm_l: [-0.9 * a, 0, -0.2 * a], lowerarm_l: [-1.6 * a, 0, 0] }; } },
    // 훈장 수여: 가슴에서 훈장을 떼어 왼손으로 높이 내민다
    mech_hagen: { keys: [[0, 'idle', 0], [0.2, 'idle', 0.1], [1.05, 'idle', 0.6]], point: (t) => [1, 1.35 - 2.6 * ramp(0, 0.2, t) * ramp(1, 0.75, t), 0.1], heat: (t) => 1 + 2.2 * hump(0.4, 0.22, t), bend: (t) => { const a = hump(0.12, 0.09, t), o = ramp(0.2, 0.36, t) * ramp(1, 0.72, t); return { upperarm_l: [-0.7 * a - 1.75 * o, -0.4 * a, 0.12 * o], lowerarm_l: [-1.9 * a - 0.15 * o, 0, 0], Head: [-0.12 * o, 0.1 * o, 0], spine_03: [-0.08 * o, -0.1 * o, 0] }; } },
    // 전원 차렷: 무릎을 높이 들어 0.4초에 땅을 구르고, 꼿꼿이 서서 왼손으로 경례한다
    ult: { whole: true, keys: [[0, 'idle', 0], [0.2, 'idle', 0.1], [0.6, 'idle', 0.3], [2.2, 'idle', 1]], point: (t) => [1, t < 0.38 ? 1.4 : -1.35, t < 0.38 ? 0 : 0.12], heat: (t) => 1.4 + 2.6 * ramp(0.25, 0.45, t) * ramp(2.2, 1.6, t), sway: (t) => ({ up: 0.05 * hump(0.24, 0.1, t) - 0.12 * hump(0.45, 0.07, t), pitch: -0.05 * ramp(0.5, 0.7, t) * ramp(2.1, 1.7, t) }),
      bend: (t) => { const lift = hump(0.24, 0.1, t), s = ramp(0.6, 0.78, t) * ramp(2.1, 1.75, t), dn = hump(0.45, 0.07, t); return { thigh_r: [-1.5 * lift - 0.3 * dn, 0, 0], calf_r: [1.45 * lift + 0.5 * dn, 0, 0], thigh_l: [-0.3 * dn, 0, 0], calf_l: [0.5 * dn, 0, 0], upperarm_l: [-1.25 * s, 0, 0.75 * s], lowerarm_l: [-2.05 * s, 0, 0], spine_03: [-0.08 * s, 0, 0], Head: [-0.06 * s, 0, 0] }; } },
  },
  clothLooks: [{ color: 0x575a3a, kind: 'cloth', rough: 0.92, freq: 200, bump: 1.4 }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.26, rows: 5, flare: 1.15, stiff: 0.45, wind: 0.3, pleat: [2, 0.006], drop: [0, -1, -0.08], top: [[-0.2, 0.94, 0.0], [-0.17, 0.94, -0.11], [-0.07, 0.94, -0.175], [0.07, 0.94, -0.175], [0.17, 0.94, -0.11], [0.2, 0.94, 0.0]] }],
};
/** 귀환 자세 (home.ts): 봉을 옆에 붙이고 차렷. 떠오르는 이름들을 올려다보다가 경례한다 */
export const hagenHome: Act = { whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2]], point: () => [1, -1.35, 0.12], heat: (t) => 1 + 1.4 * ramp(1, 3.4, t), bend: (t) => { const up = ramp(0.6, 1.4, t), s = ramp(2.9, 3.4, t); return { Head: [-0.22 * up * (1 - s), 0, 0], spine_03: [-0.06 * up, 0, 0], upperarm_l: [-1.25 * s, 0, 0.75 * s], lowerarm_l: [-2.05 * s, 0, 0] }; } };
