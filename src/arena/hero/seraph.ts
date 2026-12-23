/**
 * 세라프: 공중 강습 조종사. 짙은 갈색 비행복과 높이 선 깃, 금빛 거울 바이저를 밀어 올린 큰 비행 투구, 귀덮개와 입가의 청록 불빛 마이크.
 * 등의 비행 배낭에 접히는 쇠 날개 한 쌍이 달려, 서 있을 때는 접고 달릴 때는 반쯤 펴 땅 위를 스친다. 오른손에는 짧은 소총.
 * 날개·불꽃·바이저·드론은 몸에 굽지 않고 따로 달아 움직인다 (wingGear). 말벌 드론 모형은 waspDrone() 으로 내보낸다.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { ramp, type Forge, type P2 } from './forge';
import { gripOf, Kit, PI } from './kit';
import { faceOf, RIB } from './face';
import { GRIDA_FACE } from './faceData';
import { paint, type Live, type Look } from './paint';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const V = (p: P3) => new THREE.Vector3(...p);
const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> }).items;

/* ───────────── 얼굴 ───────────── */
/** 조종사의 얼굴: 다듬은 얼굴 자료를 베껴 광대를 세우고 턱을 갸름하게, 눈매를 조금 가늘게 고친다 (원본은 건드리지 않는다) */
function pilotFace(): typeof GRIDA_FACE {
  const b = Uint8Array.from(atob(GRIDA_FACE.pos), (c) => c.charCodeAt(0)), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, g = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((x - cx) / u) ** 2) - (((y - cy) / v) ** 2));
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i] * st, y = P[i + 1] * st, z = P[i + 2] * st; const fr = ramp(-0.05, 0, z), jaw = ramp(-0.03, -0.085, y) * ramp(-0.12, -0.1, y) * ramp(-0.09, -0.03, z);
    x *= 1 - 0.075 * jaw; z += fr * (0.0022 * g(x, y, 0.045, -0.02, 0.014, 0.01) - 0.0016 * g(x, y, 0.044, -0.048, 0.013, 0.017)); y += 0.0013 * g(x, y, 0.0235, -0.061, 0.008, 0.006) * fr; y -= fr * 0.0012 * g(x, y, GRIDA_FACE.eye[0], 0.008, 0.016, 0.006);
    P[i] = Math.round(x / st); P[i + 1] = Math.round(y / st); P[i + 2] = Math.round(z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return { ...GRIDA_FACE, pos: btoa(out) };
}

/* ───────────── 몸 ───────────── */
/** 따로 단 부품이 쓰는 자리: 지은 몸의 등·머리뼈를 거꾸로 돌리는 틀, 바이저의 돌쩌귀, 날개의 돌쩌귀 */
const SEAT: { back?: THREE.Matrix4; head?: THREE.Matrix4; ear: P3; hinge: P3 } = { ear: [0, 1.7, 0], hinge: [0.115, 1.4, -0.235] };
const GOLD: Look = { color: 0xd79a35, kind: 'steel', metal: 0.8, rough: 0.34, freq: 50, bump: 0.8 };

export function seraph(f: Forge, m: Mats): void {
  const hide = m({ color: 0x634733, kind: 'hide', rough: 0.6, freq: 210, bump: 1 }), pad = m({ color: 0x3d2e26, kind: 'hide', rough: 0.7, freq: 240, bump: 1.1 }), tan = m({ color: 0x946a45, kind: 'hide', rough: 0.68, freq: 220, bump: 1 }), strap = m({ color: 0x74684f, kind: 'cloth', rough: 0.92, freq: 280, bump: 1.7 });
  const shell = m({ color: 0x5f5c56, kind: 'steel', metal: 0.25, rough: 0.42, freq: 52, bump: 1.3, coat: 0.3 }), steel = m({ color: 0xa5a298, kind: 'steel', metal: 0.6, rough: 0.36, freq: 60, bump: 1.1 }), dark = m({ color: 0x3b3e45, kind: 'steel', metal: 0.45, rough: 0.45, freq: 60, bump: 1.1 }), gold = m(GOLD);
  const skin = m({ color: 0xd9ac93, kind: 'stone', rough: 0.52, freq: 34, bump: 0.12 }), hair = m({ color: 0xb79a6c, kind: 'steel', metal: 0, rough: 0.5, freq: 110, bump: 1.2 }), lock = m({ color: 0x8d7148, kind: 'steel', metal: 0, rough: 0.55, freq: 110, bump: 1.2 }), white = m({ color: 0xe6e2dc, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 1 }), iris = m({ color: 0x5c7f8c, kind: 'steel', metal: 0, rough: 0.2, freq: 60, bump: 0.2, coat: 1 }), pupil = m({ color: 0x120d0b, kind: 'steel', metal: 0, rough: 0.4, freq: 20, bump: 0 });
  const cyan = m({ color: 0x55e6ff, kind: 'glow', glow: 3.2 }), amber = m({ color: 0xffb347, kind: 'glow', glow: 2.6 });
  f.suit(hide, hide, 0, (b) => b !== 'Head' && !/hand|index|middle|ring|pinky|thumb/.test(b)); f.suit(pad, pad, 0.0015, (b) => /hand|index|middle|ring|pinky|thumb/.test(b));
  const K = new Kit(f), g = f.fig, n = g.at('neck_01'), H = g.at('Head'), py = g.at('pelvis').y, k1 = K.k;
  const R = (th: number, l: number, lift = 0.01): P3 => { const r = K.body.rad(th, l * k1) + lift; return [Math.sin(th) * r, K.body.a.y + l * k1, Math.cos(th) * r]; };
  /** 몸통 겉을 따라 매는 끈 */
  const band = (pts: Array<[number, number]>, w: number, lift: number, mat: THREE.Material, bone: string) => f.part(sweep(pts.map(([a, l]) => R(a, l, lift)), [[w, 0.0045], [w, 0.0045]], { seg: pts.length * 4, sec: [[1, 0.5], [0.9, 1], [-0.9, 1], [-1, 0.5], [-1, -1], [1, -1]], up: [0, 0.35, 1] }), mat, bone);
  const buckle = (a: number, l: number, lift: number, bone: string, s = 1) => { const p = R(a, l, lift), G = M(p, [0, a, 0]); f.part(soft(0.044 * s, 0.05 * s, 0.012, 0.005), steel, bone, G); f.part(soft(0.022 * s, 0.012 * s, 0.016, 0.003), dark, bone, G); };

  // 비행복 앞판: 두툼한 가죽 조끼. 옆구리와 어깨에서 잘린다
  const T = { w: 0.006, h: 0.0025, mat: pad };
  K.chest({ mat: hide, th: 0.02, gap: 0.006, pec: 0.026, ridge: 0, trim: T, out: [[0, 0.595], [0.06, 0.605], [0.125, 0.6], [0.16, 0.52], [0.178, 0.43], [0.215, 0.34], [0.215, 0.2], [0.12, 0.165], [0, 0.155]], grooves: [{ line: [[0, 0.6], [0, 0.15]], w: 0.0035, d: 0.007, mat: steel }, { line: [[0.03, 0.57], [0.05, 0.44], [0.055, 0.3], [0.09, 0.17]], w: 0.0025, d: 0.006, both: true }, { line: [[0.1, 0.36], [0.2, 0.32]], w: 0.0025, d: 0.006, both: true }] });
  K.spine({ mat: hide, th: 0.016, gap: 0.006, trim: T });
  for (let i = 0; i < 3; i++) f.plate({ on: K.body, mat: pad, th: 0.011, gap: 0.004, cell: 0.024, out: [[-K.back, (0.075 + i * 0.034) * k1], [K.back, (0.075 + i * 0.034) * k1], [K.back, (0.105 + i * 0.034) * k1], [-K.back, (0.105 + i * 0.034) * k1]] });
  // 가슴 주머니와 이름표, 금빛 날개 휘장
  f.part(soft(0.062, 0.056, 0.02, 0.008), tan, 'spine_03', M(R(0.62, 0.36, 0.03), [0, 0.62, 0])); f.part(soft(0.066, 0.02, 0.026, 0.006), hide, 'spine_03', M(R(0.62, 0.392, 0.032), [0, 0.62, 0]));
  for (const s of [1, -1]) f.part(sweep([[0, 0, 0.004], [s * 0.02, 0.006, 0.003], [s * 0.046, 0.016, 0]], [[0.006, 0.0035], [0.009, 0.003], [0.001, 0.001]], { seg: 7, up: [0, 0, 1], sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), gold, 'spine_03', M(R(-0.55, 0.475, 0.046), [0.1, -0.55, 0])); f.part(ball(0.009, 0.009, 0.005, 10), gold, 'spine_03', M(R(-0.55, 0.475, 0.05), [0, -0.55, 0]));
  // 낙하산 멜빵: 어깨에서 가슴 고리로 모였다가 허리로 갈라진다. 가랑이 끈도 있다
  for (const s of [1, -1]) { band([[s * 0.95, 0.63], [s * 0.72, 0.56], [s * 0.5, 0.47], [s * 0.2, 0.355]], 0.018, 0.042, strap, 'spine_03'); band([[s * 0.2, 0.33], [s * 0.55, 0.24], [s * 0.95, 0.16], [s * 1.4, 0.08]], 0.016, 0.03, strap, 'spine_02'); buckle(s * 0.66, 0.535, 0.052, 'spine_03'); buckle(s * 0.62, 0.225, 0.037, 'spine_02', 0.85); }
  { const p = R(0, 0.342, 0.036); f.part(turn([[0, 0.012], [0.03, 0.011], [0.036, 0.004], [0.036, -0.008]], 20).rotateX(PI / 2), steel, 'spine_03', p); f.part(ring(0.023, 0.003, 20), gold, 'spine_03', [p[0], p[1], p[2] + 0.011]); f.part(soft(0.03, 0.007, 0.005, 0.002), amber, 'spine_03', [p[0], p[1], p[2] + 0.013]); }
  // 높고 빳빳한 깃: 앞이 갈라져 벌어진다
  { const col = f.axis([0, n.y - 0.055, n.z - 0.006], [0, n.y + 0.15, n.z + 0.012], ['neck_01', 'Head'], [['spine_03', 0], ['spine_03', 1]]), mean = 0.095, Q = PI * mean, rad = (_t: number, l: number) => 0.086 + 0.022 * ramp(0.03, 0.16, l) + 0.05 * ramp(0.05, -0.01, l), on = { ...col, mean, rad: (t: number, l: number) => rad(t, l) + 0.01 * Math.cos(t) };
    f.plate({ on, mat: hide, th: 0.013, gap: 0.004, bone: 'spine_03', cell: 0.016, trim: { w: 0.008, h: 0.002, mat: tan }, out: [[-Q, 0], [-0.1, -0.004], [-0.03, -0.01], [0, -0.012], [0.03, -0.01], [0.1, -0.004], [Q, 0], [Q, 0.158], [0.2, 0.155], [0.12, 0.146], [0.072, 0.13], [0.03, 0.05], [0, 0.03], [-0.03, 0.05], [-0.072, 0.13], [-0.12, 0.146], [-0.2, 0.155], [-Q, 0.158]] as P2[], grooves: [{ line: [[0.06, 0.035], [0.13, 0.05], [Q, 0.055]], w: 0.0022, d: 0.005, both: true }] });
    f.plate({ on: { ...on, rad: (t: number, l: number) => rad(t, l) + 0.01 * Math.cos(t) - 0.009 }, mat: strap, th: 0.008, gap: 0, bone: 'spine_03', cell: 0.022, out: [[-Q, 0.02], [Q, 0.02], [Q, 0.15], [0.2, 0.148], [0.1, 0.13], [0.05, 0.075], [0, 0.05], [-0.05, 0.075], [-0.1, 0.13], [-0.2, 0.148], [-Q, 0.15]] as P2[] });
    for (const s of [1, -1]) { const a = s * 0.62, r = 0.128; f.part(soft(0.03, 0.022, 0.008, 0.004), steel, 'spine_03', M([Math.sin(a) * r, n.y - 0.002, n.z + Math.cos(a) * r], [-0.2, a, 0])); } }

  // 머리: 얼굴, 투구 밑으로 흐른 잿빛 금발
  const EYE: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13; faceOf(f, pilotFace(), { skin, hair, lock, white, iris, pupil }, EYE, EK, [0, 0.03, -0.16]);
  { const L = itemsOf(f); L.splice(L.length - 54, 46); } // 투구 속에 숨는 결은 뺀다
  const strand = (pts: P3[], w: number, i: number) => f.part(sweep(pts.map(([x, y, z]): P3 => [x, H.y + y, H.z + z]), [[w * 0.8, w * 0.5], [w, w * 0.55], [w * 0.9, w * 0.5], [w * 0.55, w * 0.4], [0.0005, 0.0005]], { seg: 14, sec: RIB, up: [0.2, 0.1, 1] }), i % 3 === 1 ? lock : hair, 'Head');
  for (let i = 0; i < 9; i++) { const t = i / 8, x0 = -0.052 + 0.075 * t, end = 0.018 + 0.055 * t; strand([[x0, 0.212, 0.112], [x0 + 0.012, 0.19, 0.1405 - 0.05 * Math.abs(x0)], [(x0 + end) / 2 + 0.012, 0.174 - 0.006 * t, 0.14 - 0.25 * Math.max(0, (x0 + end) / 2) ** 1.2], [end + 0.008, 0.157 - 0.03 * t, 0.133 - 0.55 * end], [end + 0.012, 0.142 - 0.05 * t, 0.128 - 0.62 * end]], 0.0085, i); }
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) strand([[s * (0.07 + 0.002 * i), 0.19, 0.075 - i * 0.012], [s * (0.0875 + 0.002 * i), 0.13, 0.072 - i * 0.013], [s * (0.09 + 0.001 * i), 0.07, 0.07 - i * 0.012], [s * (0.083 + 0.002 * i), 0.025 - 0.01 * i, 0.074 - i * 0.013], [s * (0.07 + 0.002 * i), -0.02 - 0.012 * ((i * 3) % 5), 0.082 - i * 0.016]], 0.0085, i + (s > 0 ? 0 : 1));
  for (let i = 0; i < 13; i++) { const a = PI + (i / 12 * 2 - 1) * 1.15, s = Math.sin(a), c = Math.cos(a); strand([[s * 0.09, 0.09, c * 0.1 - 0.01], [s * 0.103, 0.035, c * 0.116 - 0.012], [s * 0.096, -0.01, c * 0.112 - 0.012], [s * 0.08, -0.045 - 0.008 * (i % 3), c * 0.09 - 0.014]], 0.0125, i); }

  // 비행 투구: 크고 둥근 껍질. 이마 위로 얼굴이 트인다
  const L0 = 0.33, prof = (l: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(l / L0 - 0.47) / 0.535, 2.7)), 0.5), helm = f.shell([0, H.y - 0.025, H.z - 0.012], [0, H.y - 0.025 + L0, H.z - 0.012], 'Head', (t, l) => { const c = Math.cos(t); return prof(l) * (0.128 + 0.026 * Math.max(0, c) ** 2 + 0.022 * Math.max(0, -c)); }, 0.13), Q = PI * 0.13;
  f.plate({ on: helm, mat: shell, th: 0.013, gap: 0.002, cell: 0.016, crease: 1.1, trim: { w: 0.01, h: 0.004, mat: pad }, out: [[-Q, 0.035], [-0.3, 0.03], [-0.17, 0.022], [-0.125, 0.045], [-0.112, 0.12], [-0.1, 0.19], [-0.07, 0.212], [0, 0.22], [0.07, 0.212], [0.1, 0.19], [0.112, 0.12], [0.125, 0.045], [0.17, 0.022], [0.3, 0.03], [Q, 0.035], [Q, L0 - 0.006], [-Q, L0 - 0.006]] as P2[], grooves: [{ line: [[0.03, L0 - 0.02], [0.03, 0.222]], w: 0.003, d: 0.006, both: true }, { line: [[0.2, 0.27], [0.24, 0.17], [Q, 0.15]], w: 0.003, d: 0.006, both: true }, { line: [[Q - 0.05, 0.3], [Q - 0.05, 0.05]], w: 0.007, d: 0.003, mat: gold, both: true }] });
  f.part(ball(0.06, 0.016, 0.066), shell, 'Head', [0, H.y - 0.025 + L0 - 0.004, H.z - 0.01]);
  // 귀덮개, 머리 위 이음쇠, 마이크
  for (const s of [1, -1]) { const at = (x: number, y = 0, z = 0): P3 => [s * x, H.y + 0.1 + y, H.z - 0.004 + z], rz = -s * PI / 2; f.part(turn([[0.054, -0.02], [0.058, 0], [0.056, 0.018], [0.046, 0.03], [0.03, 0.034], [0, 0.034]], 24).rotateZ(rz), pad, 'Head', at(0.118)); f.part(turn([[0.036, 0], [0.036, 0.009], [0.028, 0.014], [0.012, 0.012], [0, 0.014]], 20).rotateZ(rz), steel, 'Head', at(0.149)); f.part(ring(0.031, 0.0035, 24).rotateY(PI / 2), gold, 'Head', at(0.157)); f.part(soft(0.01, 0.03, 0.008, 0.003), cyan, 'Head', at(0.162, 0, -0.0)); f.part(sweep([at(0.142, 0.04, 0), at(0.139, 0.1, -0.012), at(0.104, 0.158, -0.02)], [[0.011, 0.005], [0.011, 0.005]], { seg: 10, up: [s, 0, 0] }), dark, 'Head'); }
  f.part(sweep([[0.15, 0.085, 0.03], [0.14, 0.04, 0.085], [0.098, 0.012, 0.132], [0.05, 0.014, 0.158]].map(([x, y, z]): P3 => [x, H.y + y, H.z + z]), [[0.0045, 0.0045], [0.004, 0.004], [0.004, 0.004]], { seg: 16 }), dark, 'Head'); f.part(ball(0.0115, 0.009, 0.0095, 12), dark, 'Head', M([0.043, H.y + 0.0145, H.z + 0.16], [0, 0.4, 0])); f.part(ball(0.0055, 0.0055, 0.0055, 10), cyan, 'Head', [0.056, H.y + 0.017, H.z + 0.1665]);
  SEAT.ear = [0, H.y + 0.128, H.z - 0.006]; SEAT.head = g.inv[g.id('Head')].clone(); SEAT.back = g.inv[g.id('spine_03')].clone();

  // 등의 비행 배낭: 가운데 연료통 둘과 날개를 문 돌쩌귀
  const z0 = SEAT.hinge[2]; f.part(soft(0.17, 0.27, 0.07, 0.026, 3), dark, 'spine_03', [0, 1.31, -0.175]); f.part(soft(0.075, 0.23, 0.07, 0.022, 3), shell, 'spine_03', [0, 1.325, -0.215]); f.part(soft(0.03, 0.09, 0.012, 0.004), gold, 'spine_03', [0, 1.36, -0.254]); f.part(soft(0.016, 0.05, 0.01, 0.003), amber, 'spine_03', [0, 1.265, -0.252]);
  const k = f.mark();
  f.part(turn([[0, 0.1], [0.022, 0.095], [0.034, 0.075], [0.034, -0.085], [0.026, -0.1], [0, -0.1]], 18), steel, 'spine_03', [0.068, 1.315, -0.225]); for (const y of [0.05, -0.055]) f.part(ring(0.035, 0.004, 20).rotateX(PI / 2), gold, 'spine_03', [0.068, 1.315 + y, -0.225]);
  f.part(turn([[0.02, 0.03], [0.034, 0.012], [0.03, -0.01], [0.042, -0.05], [0.034, -0.05], [0.022, -0.01]], 18), dark, 'spine_03', [0.068, 1.195, -0.228]);
  f.part(turn([[0, 0.036], [0.026, 0.034], [0.032, 0.022], [0.032, -0.022], [0.026, -0.034], [0, -0.036]], 18), steel, 'spine_03', [SEAT.hinge[0] - 0.012, SEAT.hinge[1], z0]); f.part(soft(0.09, 0.034, 0.05, 0.012), dark, 'spine_03', [0.07, 1.405, -0.205]);
  // 어깨: 누빈 가죽 덮개와 작은 쇠판, 위팔의 주머니
  K.shoulder(1, { mat: pad, trim: { w: 0.007, h: 0.003, mat: tan }, size: 0.92, puff: 0.02, gap: 0.013, th: 0.013, grooves: () => [-0.05, 0, 0.05].map((x) => ({ line: [[x, 0.02], [x, 0.11]] as P2[], w: 0.0022, d: 0.006 })) });
  { const a = g.at('upperarm_l'); f.part(soft(0.052, 0.01, 0.062, 0.004), steel, 'upperarm_l', M([a.x + 0.035, a.y + 0.082, a.z], [0, 0, -0.12])); f.part(soft(0.03, 0.006, 0.012, 0.002), gold, 'upperarm_l', M([a.x + 0.036, a.y + 0.088, a.z + 0.012], [0, 0, -0.12])); f.part(soft(0.03, 0.006, 0.012, 0.002), gold, 'upperarm_l', M([a.x + 0.036, a.y + 0.088, a.z - 0.012], [0, 0, -0.12])); }
  f.plate({ on: K.arm, mat: tan, th: 0.009, gap: 0.003, bone: 'upperarm_l', cell: 0.024, out: [[-PI * K.arm.mean, K.arm.len - 0.085], [PI * K.arm.mean, K.arm.len - 0.085], [PI * K.arm.mean, K.arm.len - 0.06], [-PI * K.arm.mean, K.arm.len - 0.06]] });
  K.elbow({ mat: pad, r: 0.049 });
  K.forearm({ mat: pad, full: true, th: 0.012, flare: 0.008, trim: { w: 0.007, h: 0.002, mat: tan }, grooves: [{ line: [[-0.02, 0.05], [-0.02, 0.2]], w: 0.0022, d: 0.005 }] });
  { const w = -PI / 2 * K.fore.mean; f.plate({ on: K.fore, mat: steel, th: 0.012, gap: 0.018, bone: 'lowerarm_l', cell: 0.016, trim: { w: 0.005, h: 0.002, mat: dark }, out: [[w - 0.032, 0.09], [w + 0.032, 0.09], [w + 0.026, 0.19], [w - 0.026, 0.19]], grooves: [{ line: [[w - 0.012, 0.12], [w + 0.012, 0.12]], w: 0.004, d: 0.003, mat: cyan }] }); }
  K.hand({ mat: pad, knuckle: tan, k: 0.92 });
  // 다리: 허벅지 주머니와 끈, 무릎받이, 끈 묶은 목 긴 장화
  { const S = K.thigh, side = -PI / 2 * S.mean; f.plate({ on: S, mat: strap, th: 0.007, gap: 0.004, bone: 'thigh_l', cell: 0.024, out: [[-PI * S.mean, 0.1], [PI * S.mean, 0.1], [PI * S.mean, 0.125], [-PI * S.mean, 0.125]] }); f.plate({ on: S, mat: strap, th: 0.007, gap: 0.004, bone: 'thigh_l', cell: 0.024, out: [[-PI * S.mean, 0.215], [PI * S.mean, 0.215], [PI * S.mean, 0.237], [-PI * S.mean, 0.237]] }); f.plate({ on: S, mat: tan, th: 0.026, gap: 0.008, bone: 'thigh_l', cell: 0.02, out: [[side - 0.045, 0.085], [side + 0.045, 0.085], [side + 0.042, 0.235], [side - 0.042, 0.235]], grooves: [{ line: [[side - 0.05, 0.135], [side + 0.05, 0.135]], w: 0.003, d: 0.008 }] }); }
  K.knee({ mat: pad, trim: { w: 0, mat: tan }, r: 0.058 }); { const c = g.at('calf_l'); f.part(soft(0.05, 0.062, 0.018, 0.008), steel, 'calf_l', M([c.x, c.y + 0.004, 0.09], [0.06, 0, 0])); }
  { const S = K.shin, L = S.len, w = PI * S.mean; f.plate({ on: S, mat: pad, th: 0.012, gap: 0.004, bone: 'calf_l', cell: 0.02, trim: { w: 0.01, h: 0.003, mat: tan }, bulge: (_s, l) => 0.006 * ramp(0.2, 0.12, l), out: [[-w, 0.11], [w, 0.11], [w, L - 0.01], [-w, L - 0.01]] }); for (let i = 0; i < 5; i++) f.plate({ on: S, mat: strap, th: 0.006, gap: 0.015, bone: 'calf_l', cell: 0.02, out: [[-0.05, 0.16 + i * 0.045], [0.05, 0.16 + i * 0.045], [0.05, 0.17 + i * 0.045], [-0.05, 0.17 + i * 0.045]] }); f.plate({ on: S, mat: steel, th: 0.01, gap: 0.014, bone: 'calf_l', cell: 0.02, out: [[-0.034, 0.1], [0.034, 0.1], [0.028, 0.15], [-0.028, 0.15]] }); }
  K.boot({ mat: pad, second: pad, sole: tan, k: 1.04, shaft: 0.07 }); f.mirror(k);
  // 허리띠와 주머니
  K.belt({ mat: tan, l: 0.03, h: 0.042, th: 0.012, gap: 0.014 }); buckle(0, 0.052, 0.03, 'pelvis', 1.15); for (const [a, w] of [[0.75, 0.05], [1.35, 0.045], [-0.85, 0.055], [-2.3, 0.06], [2.4, 0.06]]) f.part(soft(w, 0.07, 0.034, 0.01), pad, 'pelvis', M(R(a, 0.032, 0.036), [0, a, 0])); void py;

  // 짧은 소총
  const h = gripOf(f), at = (x: number, y: number, z: number): P3 => [h[0] + x, h[1] + y, h[2] + z];
  f.part(soft(0.046, 0.075, 0.26, 0.012), dark, 'hand_r', at(0, 0.055, 0.07)); f.part(soft(0.052, 0.034, 0.17, 0.01), steel, 'hand_r', at(0, 0.075, 0.1)); f.part(soft(0.044, 0.05, 0.16, 0.012), tan, 'hand_r', at(0, 0.045, 0.265)); for (let i = 0; i < 4; i++) f.part(soft(0.047, 0.006, 0.012, 0.002), dark, 'hand_r', at(0, 0.068, 0.215 + i * 0.032));
  f.part(turn([[0.013, 0], [0.013, 0.13], [0.019, 0.135], [0.019, 0.19], [0.012, 0.195], [0.009, 0.15]], 14).rotateX(PI / 2), dark, 'hand_r', at(0, 0.055, 0.33)); f.part(turn([[0.02, 0], [0.02, 0.05]], 14).rotateX(PI / 2), gold, 'hand_r', at(0, 0.055, 0.32));
  f.part(sweep([[0, 0.055, -0.05], [0, 0.05, -0.14], [0, 0.035, -0.2]], [[0.013, 0.014], [0.012, 0.014], [0.014, 0.03]], { seg: 8 }), dark, 'hand_r', at(0, 0, 0)); f.part(soft(0.036, 0.1, 0.03, 0.01), pad, 'hand_r', M(at(0, 0.02, -0.215), [0.1, 0, 0]));
  f.part(sweep([[0, 0.02, 0.13], [0, -0.05, 0.15], [0, -0.115, 0.19]], [[0.016, 0.026], [0.015, 0.025], [0.014, 0.024]], { seg: 8, sec: [[1, 0.8], [0.8, 1], [-0.8, 1], [-1, 0.8], [-1, -0.8], [-0.8, -1], [0.8, -1], [1, -0.8]] }), dark, 'hand_r', at(0, 0, 0)); f.part(soft(0.034, 0.012, 0.05, 0.003), gold, 'hand_r', M(at(0, -0.115, 0.19), [0.5, 0, 0]));
  f.part(turn([[0.015, 0], [0.02, 0.012], [0.02, 0.085], [0.015, 0.1]], 14).rotateX(PI / 2), dark, 'hand_r', at(0, 0.125, 0.03)); f.part(ball(0.0135, 0.0135, 0.005, 12), amber, 'hand_r', at(0, 0.125, 0.13)); f.part(soft(0.014, 0.03, 0.05, 0.004), dark, 'hand_r', at(0, 0.103, 0.075)); f.part(soft(0.049, 0.01, 0.07, 0.003), gold, 'hand_r', at(0, 0.05, 0.02));
}

/* ───────────── 날개·바이저·드론의 모양 (한 번 짓고 나눠 쓴다) ───────────── */
/** 날개 살: 자리마다 [옆 x, 앞 z, 뒤 z, 높이 y, 반두께] 를 이은 납작한 판. 앞 날이 둥글고 뒤로 얇아진다 */
function slab(st: Array<[number, number, number, number, number]>, shade = 1): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = [], S: Array<[number, number]> = [[0, 0], [0.05, 0.62], [0.24, 1], [0.62, 0.72], [1, 0.12], [1, -0.12], [0.62, -0.42], [0.24, -0.62], [0.05, -0.45]], n = S.length;
  for (const [x, a, b, y, t] of st) for (const [u, v] of S) { pos.push(x, y + v * t, a + (b - a) * u); const c = shade * (0.8 + 0.2 * Math.max(0, v)) * (1 - 0.25 * u); col.push(c, c, c); }
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (let j = 1; j < n - 1; j++) { ix.push(0, j + 1, j); const e = (st.length - 1) * n; ix.push(e, e + j, e + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return toCreasedNormals(g, 0.5);
}
/** 조각들을 재질 번호마다 한 덩어리로 묶는다 */
function pack(list: Array<[THREE.BufferGeometry, number]>, n: number): Array<THREE.BufferGeometry | null> {
  return Array.from({ length: n }, (_, k) => { const L = list.filter(([, m]) => m === k).map(([q]) => { const g = q.index ? q.toNonIndexed() : q.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; });
    if (!L.length) return null; const g = mergeGeometries(L)!; g.setAttribute('bindPos', g.attributes.position.clone()); for (const q of L) q.dispose(); return g; });
}
/** 왼쪽 조각을 오른쪽으로 뒤집는다 */
function flip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const q = g.clone(), n = q.attributes.position.count; for (const k of ['position', 'normal']) { const a = q.attributes[k]; for (let i = 0; i < n; i++) a.setX(i, -a.getX(i)); }
  for (const a of Object.values(q.attributes)) { const A = (a as THREE.BufferAttribute).array, z = (a as THREE.BufferAttribute).itemSize; for (let i = 0; i < n; i += 3) for (let c = 0; c < z; c++) { const t = A[(i + 1) * z + c]; A[(i + 1) * z + c] = A[(i + 2) * z + c]; A[(i + 2) * z + c] = t; } } return q;
}
const IN = 0.3, OUT = 0.5;
const WING: Look = { color: 0xd3cbbb, kind: 'steel', metal: 0.25, rough: 0.38, freq: 46, bump: 1.4 }, DARK: Look = { color: 0x43454c, kind: 'steel', metal: 0.45, rough: 0.45, freq: 60, bump: 1.2 }, LAMP: Look = { color: 0xffb347, kind: 'glow', glow: 2.8 }, MIRROR: Look = { color: 0xe9a93c, kind: 'steel', metal: 0.82, rough: 0.13, freq: 14, bump: 0.05, coat: 1 };
const LOOKS = [WING, DARK, GOLD, LAMP, MIRROR];
interface Shapes { inner: Array<THREE.BufferGeometry | null>[]; outer: Array<THREE.BufferGeometry | null>[]; visor: Array<THREE.BufferGeometry | null>; flame: THREE.BufferGeometry }
let SHAPES: Shapes | null = null;
function shapes(): Shapes {
  if (SHAPES) return SHAPES;
  const nozzle = (s: number): THREE.BufferGeometry => turn([[0.018, 0.07], [0.03, 0.05], [0.034, 0.01], [0.027, -0.012], [0.035, -0.045], [0.028, -0.045], [0.018, -0.008]].map(([r, y]): P2 => [r * s, y * s]), 16).rotateX(PI / 2);
  // 안쪽 날개: 굵은 뼈대에 판 두 장, 밑에 작은 추진기와 드론 걸이
  const inner = pack([[slab([[0.0, 0.03, -0.03, 0, 0.018], [0.05, 0.055, -0.1, 0.002, 0.017], [IN * 0.6, 0.06, -0.15, 0.006, 0.016], [IN, 0.045, -0.16, 0.008, 0.014]]), 0], [slab([[0.075, -0.085, -0.175, 0.012, 0.007], [IN * 0.6, -0.12, -0.205, 0.014, 0.007], [IN - 0.02, -0.13, -0.215, 0.014, 0.006]], 0.9), 1],
    [slab([[0.045, 0.068, 0.036, 0.002, 0.012], [IN * 0.6, 0.073, 0.043, 0.006, 0.011], [IN, 0.056, 0.03, 0.008, 0.01]]), 2], [turn([[0, 0.034], [0.02, 0.032], [0.026, 0.02], [0.026, -0.02], [0.02, -0.032], [0, -0.034]], 16), 1], [turn([[0, 0.026], [0.016, 0.024], [0.021, 0.015], [0.021, -0.015], [0.016, -0.024], [0, -0.026]], 14).translate(IN, 0.008, -0.05), 1],
    [nozzle(1.15).translate(0.16, -0.036, -0.13), 1], [soft(0.03, 0.03, 0.13, 0.01).translate(0.16, -0.026, -0.03), 1], [ring(0.035, 0.0035, 18).translate(0.16, -0.036, -0.122), 2], ...[0.09, 0.225].map((x): [THREE.BufferGeometry, number] => [soft(0.02, 0.02, 0.09, 0.006).translate(x, -0.02, -0.07), 1])], 4);
  // 바깥 날개: 뒤로 젖혀진 긴 판, 끝의 작은 꺾임, 뒷날의 조종면 둘
  const outer = pack([[slab([[0.0, 0.05, -0.11, 0, 0.014], [0.09, 0.05, -0.125, 0.002, 0.013], [OUT * 0.55, -0.02, -0.15, 0.008, 0.01], [OUT * 0.88, -0.11, -0.19, 0.016, 0.007], [OUT, -0.16, -0.21, 0.024, 0.005]]), 0], [slab([[0.0, 0.063, 0.032, 0, 0.0095], [0.09, 0.063, 0.033, 0.002, 0.009], [OUT * 0.55, -0.008, -0.036, 0.008, 0.0072], [OUT * 0.88, -0.1, -0.12, 0.016, 0.005]]), 2],
    [slab([[0.03, -0.115, -0.175, 0.002, 0.006], [0.15, -0.135, -0.19, 0.005, 0.006]], 0.9), 1], [slab([[0.17, -0.138, -0.192, 0.006, 0.006], [0.33, -0.165, -0.212, 0.012, 0.005]], 0.9), 1], [slab([[0.2, 0.0, -0.13, 0.0165, 0.0035], [0.235, -0.01, -0.135, 0.0175, 0.0035]]), 1], [slab([[0.255, -0.02, -0.14, 0.0165, 0.0035], [0.27, -0.023, -0.142, 0.017, 0.0035]]), 1],
    [slab([[0, 0.03, -0.04, 0, 0.005], [0.075, -0.02, -0.06, 0, 0.003]]).rotateZ(1.15).translate(OUT - 0.008, 0.02, -0.16), 1], [soft(0.014, 0.014, 0.03, 0.005).translate(OUT + 0.002, 0.024, -0.16), 3]], 4);
  const both = (l: Array<THREE.BufferGeometry | null>) => [l, l.map((g) => g && flip(g))];
  // 바이저: 귀를 잇는 축 둘레로 도는 거울 판과 그 테
  const A = 0.186, RX = 0.152, r = (x: number, up = 0) => (A + up) * Math.pow(Math.max(0.05, 1 - Math.pow(Math.abs(x) / RX, 2.5)), 0.5), W = 0.128, lo = (u: number) => -0.62 + 0.3 * Math.exp(-((u / 0.2) ** 2)) + 0.2 * Math.abs(u) ** 3, hi = (u: number) => 0.44 - 0.12 * Math.abs(u) ** 3, P = (u: number, v: number, up = 0): P3 => { const x = u * W, a = lo(u) + (hi(u) - lo(u)) * v, q = r(x, up); return [x, Math.sin(a) * q, Math.cos(a) * q]; };
  const pos: number[] = [], ix: number[] = [], NU = 26, NV = 12; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...P(i / NU * 2 - 1, j / NV)); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1; ix.push(a, b, c, b, c + 1, c); } const glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); glass.setIndex(ix); glass.computeVertexNormals();
  const line = (fn: (t: number) => P3) => sweep(Array.from({ length: 15 }, (_, i) => fn(i / 14)), [[0.006, 0.0075], [0.006, 0.0075]], { seg: 32, sec: [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] }), arms: Array<[THREE.BufferGeometry, number]> = [1, -1].flatMap((s): Array<[THREE.BufferGeometry, number]> => [[sweep([[s * 0.152, 0, 0], [s * 0.15, 0.006, 0.055], P(s * 0.99, 0.5, 0.004)], [[0.014, 0.006], [0.012, 0.005], [0.016, 0.006]], { seg: 10, up: [s, 0, 0] }), 1], [turn([[0, 0.012], [0.02, 0.01], [0.024, 0], [0.02, -0.01]], 18).rotateZ(-s * PI / 2).translate(s * 0.153, 0, 0), 2]]);
  const visor = pack([[glass, 4], [line((t) => P(t * 2 - 1, 0, 0.001)), 1], [line((t) => P(t * 2 - 1, 1, 0.001)), 1], ...[1, -1].map((s): [THREE.BufferGeometry, number] => [line((t) => P(s, t, 0.001)), 1]), ...arms], 5);
  // 불꽃: 뿌리가 밝고 끝으로 갈수록 옅은 원뿔 (아래 -z 로 뻗는다)
  const flame = new THREE.CylinderGeometry(1, 0.05, 1, 14, 8, true).translate(0, -0.5, 0).rotateX(PI / 2), q = flame.attributes.position, c = new Float32Array(q.count * 4); for (let i = 0; i < q.count; i++) { const u = -q.getZ(i), w = 1 + 0.35 * Math.sin(Math.min(1, u * 2.6) * PI); q.setX(i, q.getX(i) * w); q.setY(i, q.getY(i) * w); c[i * 4] = 1; c[i * 4 + 1] = 0.86 - 0.5 * u; c[i * 4 + 2] = 0.62 - 0.6 * u; c[i * 4 + 3] = (1 - u) ** 1.5; } flame.setAttribute('color', new THREE.BufferAttribute(c, 4)); flame.computeBoundingSphere();
  return SHAPES = { inner: both(inner), outer: both(outer), visor, flame };
}

/* ───────────── 말벌 드론 ───────────── */
/** 드론 한 대의 크기 (장면 단위: 영웅 키가 10쯤) */
export const DRONE_SIZE = { wide: 2.2, long: 2.1 };
export interface WaspDrone { /** 장면에 넣을 물체. 앞은 +z, 가운데가 원점 */ root: THREE.Group; /** 화면마다: t 흐르는 시각(초) · fire 막 쏜 정도 0~1 (총구가 번쩍이고 뒤로 밀린다) · bank 옆으로 기운 각 */ update(t: number, fire?: number, bank?: number): void; dispose(): void }
let DRONE: { body: THREE.BufferGeometry; glow: THREE.BufferGeometry; fan: THREE.BufferGeometry; flash: THREE.BufferGeometry } | null = null, DRONES = 0;
function droneGeo(): NonNullable<typeof DRONE> {
  if (DRONE) return DRONE; const tint = (g: THREE.BufferGeometry, c: number, k = 1): [THREE.BufferGeometry, number] => { const q = g.index ? g.toNonIndexed() : g, C = new THREE.Color(c).multiplyScalar(k), n = q.attributes.position.count, a = new Float32Array(n * 3), old = q.attributes.color; for (let i = 0; i < n; i++) { const w = old ? old.getX(i) : 1; a[i * 3] = C.r * w; a[i * 3 + 1] = C.g * w; a[i * 3 + 2] = C.b * w; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return [q, 0]; };
  const YEL = 0xd99a2b, BLK = 0x25262b, STL = 0x8f8b82, parts: Array<[THREE.BufferGeometry, number]> = [tint(turn([[0, 0.3], [0.1, 0.27], [0.16, 0.16], [0.165, 0.02], [0.11, -0.1], [0.05, -0.15]], 12).rotateX(PI / 2), YEL), tint(ball(0.105, 0.085, 0.09, 10).translate(0, 0.0, 0.27), BLK)];
  // 배: 노랑과 검정 마디가 뒤로 처지며 침으로 끝난다
  for (let i = 0; i < 5; i++) { const r = [0.105, 0.13, 0.12, 0.09, 0.055][i]; parts.push(tint(ball(r, r * 0.92, 0.062, 10).applyMatrix4(M([0, -0.02 - 0.022 * i * i * 0.6, -0.17 - i * 0.078], [-0.12 * i, 0, 0])), i % 2 ? YEL : BLK)); }
  parts.push(tint(sweep([[0, -0.21, -0.52], [0, -0.26, -0.6], [0, -0.35, -0.65]], [[0.028, 0.028], [0.016, 0.016], [0.002, 0.002]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), STL));
  // 밑의 쌍총열
  for (const s of [1, -1]) { parts.push(tint(turn([[0.02, 0], [0.02, 0.3], [0.028, 0.31], [0.028, 0.36], [0.014, 0.36]], 8).rotateX(PI / 2).translate(s * 0.055, -0.13, 0.05), BLK)); parts.push(tint(slab([[0.1, 0.09, -0.08, 0.05, 0.022], [0.32, 0.05, -0.1, 0.1, 0.014]]).applyMatrix4(M([0, 0, 0], [0, 0, 0], [s, 1, 1])), STL)); parts.push(tint(ring(0.185, 0.02, 20, PI * 2, 6).rotateX(PI / 2).translate(s * 0.47, 0.11, -0.03), BLK)); parts.push(tint(ring(0.187, 0.009, 20, PI * 2, 5).rotateX(PI / 2).translate(s * 0.47, 0.129, -0.03), YEL)); parts.push(tint(soft(0.35, 0.012, 0.02, 0.004, 1).translate(s * 0.47, 0.1, -0.03), BLK)); parts.push(tint(slab([[0, 0.02, -0.1, 0, 0.012], [0.14, -0.06, -0.14, 0, 0.004]]).applyMatrix4(M([s * 0.06, 0.03, -0.3], [0, 0, s * 0.9], [s, 1, 1])), YEL)); }
  const glow = pack([[ball(0.04, 0.03, 0.03, 8).translate(0.055, 0.012, 0.33), 0], [ball(0.04, 0.03, 0.03, 8).translate(-0.055, 0.012, 0.33), 0], [soft(0.05, 0.008, 0.08, 0.002, 1).translate(0, 0.157, 0.04), 0]], 1)[0]!;
  const fan = new THREE.CircleGeometry(0.17, 18).rotateX(-PI / 2), fp = fan.attributes.position, fc = new Float32Array(fp.count * 4); for (let i = 0; i < fp.count; i++) { const a = Math.atan2(fp.getZ(i), fp.getX(i)); fc.set([1, 1, 1, i ? 0.12 + 0.6 * Math.max(0, Math.cos(a * 3)) ** 3 : 0.3], i * 4); } fan.setAttribute('color', new THREE.BufferAttribute(fc, 4));
  DRONE = { body: pack(parts, 1)[0]!, glow, fan, flash: new THREE.OctahedronGeometry(0.05).scale(1, 1, 2.6) }; return DRONE;
}
/** 말벌 드론 한 대를 짓는다. 모양은 나눠 쓰고 재질만 따로 갖는다. scale 1 이면 DRONE_SIZE 크기. 다 쓰면 dispose() */
export function waspDrone(tint = 0xffb347, scale = 1): WaspDrone {
  const G = droneGeo(); DRONES++; const root = new THREE.Group(), box = new THREE.Group(), body = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42 }), lamp = new THREE.MeshBasicMaterial({ color: tint, toneMapped: false }), air = new THREE.MeshBasicMaterial({ color: 0xb9c2c8, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), fire = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  box.scale.setScalar(1.68 * scale); const b = new THREE.Mesh(G.body, body); b.castShadow = true; box.add(b, new THREE.Mesh(G.glow, lamp)); const fans = [1, -1].map((s) => { const f = new THREE.Mesh(G.fan, air); f.position.set(s * 0.47, 0.115, -0.03); box.add(f); return f; }), shots = [1, -1].map((s) => { const f = new THREE.Mesh(G.flash, fire); f.position.set(s * 0.055, -0.13, 0.5); f.visible = false; box.add(f); return f; }); root.add(box); const seed = DRONES * 1.7; let off = false;
  return { root, update(t, f = 0, bank = 0) { fans[0].rotation.y = t * 31 + seed; fans[1].rotation.y = -t * 31; box.position.set(0, Math.sin(t * 5.1 + seed) * 0.09 * scale, -0.22 * f * scale); box.rotation.set(0.1 + 0.05 * Math.sin(t * 3.7 + seed) - 0.12 * f, 0, bank + 0.06 * Math.sin(t * 4.3 + seed)); for (const [i, q] of shots.entries()) { q.visible = f > 0.05; q.scale.setScalar(Math.max(0.01, f) * (0.8 + 0.5 * Math.sin(t * 90 + i * 2))); } },
    dispose() { if (off) return; off = true; root.removeFromParent(); for (const q of [body, lamp, air, fire]) q.dispose(); } };
}

/* ───────────── 날개의 움직임 ───────────── */
/** 동작마다 부품이 하는 일. open: 날개를 편 정도 0 접음 · 0.5 반 · 1 활짝 · jet: 불꽃 · visor: 바이저 0 올림 · 1 내림 · point: 왼손의 두 손가락 · launch: 드론이 떠나는 때 · flap: 날개를 치는 각 · split: 두 날개를 엇갈리게 트는 각 */
interface Fly { open?: (t: number) => number; jet?: (t: number) => number; visor?: (t: number) => number; point?: (t: number) => number; launch?: number; flap?: (t: number) => number; split?: (t: number) => number }
const FLY = new WeakMap<Act, Fly>(), fly = (a: Act, s: Fly): Act => { FLY.set(a, s); return a; };
/** 날개뼈의 방향: 옆으로 뻗는 쪽과 앞 날이 보는 쪽 (왼쪽, 몸을 세운 처음 자세 기준) */
const frame = (out: P3, lead: P3): THREE.Quaternion => { const x = V(out).normalize(), z = V(lead); z.addScaledVector(x, -z.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)); };
const mirrorQ = (q: THREE.Quaternion) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);
const POSES = { inner: [frame([0.5, 0.6, -0.62], [0.75, -0.25, 0.4]), frame([0.86, 0.36, -0.36], [0.05, 0.62, 0.78]), frame([0.93, 0.35, -0.12], [0, 0.6, 0.8])], outer: [frame([0.2, -0.97, -0.13], [0.95, 0.1, 0.35]), frame([0.92, -0.08, -0.38], [0.1, 0.6, 0.8]), frame([0.985, 0.12, -0.14], [0, 0.6, 0.8])] };


function wingGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const S = shapes(), live: Live = doll.live, mats = LOOKS.map((l) => paint(l, live)), bone = (n: string) => doll.bones[fig.id(n)];
  const seat = (n: string, inv?: THREE.Matrix4) => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(inv ?? fig.inv[fig.id(n)]); bone(n).add(g); return g; }, dress = (to: THREE.Object3D, l: Array<THREE.BufferGeometry | null>) => l.forEach((g, i) => { if (!g) return; const o = new THREE.Mesh(g, mats[i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); });
  const back = seat('spine_03', SEAT.back), head = seat('Head', SEAT.head), visor = new THREE.Group(); visor.position.set(...SEAT.ear); dress(visor, S.visor); head.add(visor);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), coreMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const flames: THREE.Group[] = [], jet = (to: THREE.Object3D, p: P3, rx: number) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.x = rx; const a = new THREE.Mesh(S.flame, flameMat), b = new THREE.Mesh(S.flame, coreMat); b.scale.set(0.5, 0.5, 0.55); g.add(a, b); a.frustumCulled = b.frustumCulled = false; a.renderOrder = b.renderOrder = 5; to.add(g); flames.push(g); };
  const wings = [1, -1].map((s, i) => { const inner = new THREE.Group(), outer = new THREE.Group(); inner.position.set(s * SEAT.hinge[0], SEAT.hinge[1], SEAT.hinge[2]); dress(inner, S.inner[i]); outer.position.set(s * IN, 0.008, -0.05); dress(outer, S.outer[i]); inner.add(outer); back.add(inner); jet(inner, [s * 0.16, -0.036, -0.18], 0); return { s, inner, outer, a: 0, v: 0, qi: POSES.inner.map((q) => (s > 0 ? q : mirrorQ(q))), qo: POSES.outer.map((q) => (s > 0 ? q : mirrorQ(q))) }; });
  for (const s of [1, -1]) jet(back, [s * 0.068, 1.15, -0.228], -PI / 2 + 0.12);
  const curl: Array<{ b: THREE.Bone; q: THREE.Quaternion; a: number }> = []; for (const [n, A] of [['index', [-14, -24, -12]], ['middle', [-20, -30, -16]], ['ring', [62, 62, 36]], ['pinky', [56, 56, 34]], ['thumb', [16, 26, 26]]] as Array<[string, number[]]>) A.forEach((a, i) => { const j = fig.names.indexOf(`${n}_0${i + 1}_l`); if (j >= 0) curl.push({ b: doll.bones[j], q: doll.bones[j].quaternion.clone(), a: a * PI / 180 }); });
  let bees: Array<{ d: WaspDrone; p: THREE.Vector3; v: THREE.Vector3 }> | null = null, beeT = 9;
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const m of mats) m.dispose(); flameMat.dispose(); coreMat.dispose(); bees?.forEach((b) => b.d.dispose()); });
  let T = Math.random() * 9, go = 0, jetK = 0, vis = 0, two = 0, roll = 0, rv = 0, yaw0 = 0, wasAct: Act | null = null, wasAt = 0, fresh = true; const last = new THREE.Vector3(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), p = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  return (act, at, dead, dt) => {
    T += dt; const root = doll.root, k = root.scale.x, F = act ? FLY.get(act) : undefined, from = act === wasAct && at >= wasAt ? wasAt : -1; wasAct = act; wasAt = at;
    // 빠르기와 도는 빠르기: 굽어 돌 때 안쪽으로 눕는다
    p.set(0, 0, 1).applyQuaternion(root.quaternion); const yaw = Math.atan2(p.x, p.z); let dy = yaw - yaw0; dy -= Math.round(dy / (PI * 2)) * PI * 2; yaw0 = yaw; const d = Math.hypot(root.position.x - last.x, root.position.z - last.z) / k; last.copy(root.position);
    if (dt > 0 && !fresh) { const sp = d / dt; if (d < 0.6) go += (ramp(0.3, 1.4, sp) - go) * (1 - Math.exp(-dt * 8)); const goal = dead >= 0 ? 0 : THREE.MathUtils.clamp(-dy / dt * 0.1, -0.42, 0.42) * go, h = Math.min(dt, 0.05); rv += ((goal - roll) * 70 - rv * 12) * h; roll += rv * h; } fresh = false;
    if (Math.abs(roll) > 0.002) { p.set(0, 0.95 * k, 0).applyQuaternion(root.quaternion); root.position.add(p); root.quaternion.multiply(q.setFromAxisAngle(Z, roll)); p.set(0, 0.95 * k, 0).applyQuaternion(root.quaternion); root.position.sub(p); }
    // 날개: 용수철처럼 튕기며 펴지고 접힌다. 쓰러지면 힘없이 늘어진다
    const goal = dead >= 0 ? 0.55 * ramp(0, 0.2, dead) - 0.5 * ramp(0.95, 1.7, dead) : Math.max(F?.open?.(at) ?? 0, 0.5 * go), flap = F?.flap?.(at) ?? 0, split = F?.split?.(at) ?? 0;
    for (const w of wings) {
      const n = Math.max(1, Math.ceil(dt / 0.017)), h = dt / n, g = goal + (dead >= 0 ? 0.12 * w.s * ramp(0.2, 0.8, dead) : 0); for (let i = 0; i < n; i++) { w.v += ((g - w.a) * 170 - w.v * 17) * h; w.a += w.v * h; }
      const a = Math.min(1.12, Math.max(-0.04, w.a)), i = a < 0.5 ? 0 : 1, u = (a - i * 0.5) * 2, shake = (0.012 * Math.sin(T * 34 + w.s) + 0.03 * Math.sin(T * 3.1 + w.s * 0.6)) * go;
      w.inner.quaternion.slerpQuaternions(w.qi[i], w.qi[i + 1], u); w.inner.quaternion.premultiply(q.setFromAxisAngle(Z, w.s * (flap + shake + 0.012 * Math.sin(T * 1.6))));
      if (split || roll) w.inner.quaternion.multiply(q.setFromAxisAngle(X, split * w.s - roll * 0.5 * w.s));
      // 바깥 날개는 몸 기준으로 적었으니 안쪽 날개의 회전을 걷어 낸다. 한 박자 늦게 펴진다
      const b = Math.min(1.12, Math.max(-0.04, a - THREE.MathUtils.clamp(w.v * 0.035, -0.2, 0.2))), j = b < 0.5 ? 0 : 1; q1.slerpQuaternions(w.qi[i], w.qi[i + 1], u).invert(); w.outer.quaternion.slerpQuaternions(w.qo[j], w.qo[j + 1], (b - j * 0.5) * 2).premultiply(q1); if (flap) w.outer.quaternion.multiply(q.setFromAxisAngle(Z, w.s * flap * 0.6));
    }
    // 추진기 불꽃: 쓰러지면 쿨럭이다 꺼진다
    const jg = dead >= 0 ? 1.1 * ramp(1.15, 0.1, dead) * (Math.sin(dead * 43) + Math.sin(dead * 71) > 0.1 ? 1 : 0.08) : Math.max(F?.jet?.(at) ?? 0, 0.8 * go); jetK += (jg - jetK) * (1 - Math.exp(-dt * (dead >= 0 ? 45 : 18)));
    flames.forEach((g, i) => { g.visible = jetK > 0.03; const e = 1 + 0.16 * Math.sin(T * 67 + i * 2.1) + 0.1 * Math.sin(T * 113 + i), big = i < 2 ? 0.03 : 0.032; g.scale.set(big * Math.min(1.25, 0.55 + 0.5 * jetK), big * Math.min(1.25, 0.55 + 0.5 * jetK), Math.max(0.001, (i < 2 ? 0.26 : 0.34) * jetK * e)); });
    vis += ((dead >= 0 ? 0 : F?.visor?.(at) ?? 0) - vis) * (1 - Math.exp(-dt * 13)); visor.rotation.x = -1.02 * (1 - vis); visor.position.y = SEAT.ear[1] + 0.004 * (1 - vis);
    { const g = dead >= 0 ? 0 : F?.point?.(at) ?? 0, was = two; two += (g - two) * (1 - Math.exp(-dt * 18)); if (two > 0.01 || was > 0.01) for (const c of curl) c.b.quaternion.copy(c.q).multiply(q.setFromAxisAngle(X, c.a * (two > 0.01 ? two : 0))); }
    // 드론: 날개 밑 걸이에서 튀어나와 호를 그리며 날아오른다
    if (F?.launch !== undefined && at >= F.launch && from < F.launch && at - F.launch < 0.3) { bees ??= [0, 1, 2, 3].map(() => { const D = waspDrone(0xffb347, 0.11); D.root.visible = false; doll.root.parent!.add(D.root); return { d: D, p: new THREE.Vector3(), v: new THREE.Vector3() }; }); beeT = 0; bees.forEach((b, i) => { const w = wings[i % 2]; b.p.set(w.s * (i < 2 ? 0.225 : 0.09), -0.03, -0.05); w.inner.updateWorldMatrix(true, false); b.p.applyMatrix4(w.inner.matrixWorld); b.v.set(w.s * (1.5 - 0.35 * (i >> 1)), 1.3 + 0.5 * (i >> 1), -0.7).applyQuaternion(root.quaternion).multiplyScalar(k); }); }
    if (bees && beeT < 2) { beeT += dt; bees.forEach((b, i) => { const on = beeT < 1.05; b.d.root.visible = on; if (!on) return; const s = i % 2 ? -1 : 1; p.set(-s * 1.7, 0.2, 2.6).applyQuaternion(root.quaternion).multiplyScalar(k * dt); b.v.add(p); b.p.addScaledVector(b.v, dt); b.d.root.position.copy(b.p); b.d.root.rotation.y = Math.atan2(b.v.x, b.v.z); b.d.root.scale.setScalar(k * (0.35 + 0.65 * ramp(0, 0.18, beeT)) * ramp(1.05, 0.8, beeT)); b.d.update(T + i, 0, -s * 0.5 * ramp(0, 0.3, beeT)); }); }
  };
}


/* ───────────── 동작 ───────────── */
const G: P3 = [-0.826, 1.418, -0.058], kick = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 13) * Math.min(1, (t - at) / 0.02));
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] }), drop = (a: number) => -0.86 * (1 - Math.cos(a));
/** 급상승의 시각: 규칙이 몸을 0.7초 동안 띄운다. 그에 맞춰 뜬 동안을 늘려 읽는다 */
const soar = (t: number) => (t < 0.06 ? t : t < 0.7 ? 0.06 + (t - 0.06) * 0.61 : t - 0.25);
const burst = (t: number, at: number[]) => at.reduce((s, a) => s + kick(t, a), 0);

export const seraphMoves: Moves = {
  idle: 'shieldIdle', calm: 'idle', run: 'idle', stride: 3.1, lean: 0.12, rise: 0.05, grip: { at: [G[0], G[1] + 0.03, G[2] + 0.265], k: 0 }, point: { idle: [0.85, -0.62, 0.1], run: [0.8, -0.35, 0.1] }, gear: wingGear,
  // 달리기: 걷지 않고 땅 위를 스친다. 골반째 앞으로 누워 두 다리를 뒤로 끌고, 고개는 앞을 본다. 다리가 물결처럼 늦게 따라 흔들린다
  gait: (ph) => { const a = ph * PI * 2, s = Math.sin(a), c = Math.cos(a), s2 = Math.sin(a - 1.1); return { up: 0.03 * s, bend: { pelvis: [0.62 + 0.03 * c, 0.03 * s, 0.03 * s], spine_01: [-0.04, 0, 0], spine_02: [-0.08 - 0.02 * c, -0.02 * s, 0], spine_03: [-0.1, -0.02 * s, 0], neck_01: [-0.28, 0, 0], Head: [-0.34 - 0.02 * c, 0, -0.03 * s], thigh_l: [0.06 + 0.05 * s2, 0, 0.02], calf_l: [0.18 - 0.05 * c, 0, 0], foot_l: [0.85, 0, 0], thigh_r: [-0.42 + 0.05 * s2, 0, -0.02], calf_r: [0.95 + 0.06 * s, 0, 0], foot_r: [0.95, 0, 0], upperarm_l: [0.42 + 0.04 * s2, 0, 0.2], lowerarm_l: [-0.12, 0, 0], upperarm_r: [0.12 + 0.03 * s, 0, -0.12], lowerarm_r: [-0.62, 0, 0] } }; },
  attacks: [
    // 세 발 점사: 두 손으로 받쳐 겨누고 짧게 끊어 쏜다. 발마다 어깨가 밀리고 날개가 반동을 받아 까닥인다
    fly({ keys: [[0, 'jab', 0.02], [0.12, 'jab', 0.06], [0.45, 'jab', 0.05], [0.72, 'jab', 0.02]], hit: 0.15, two: 0.98, point: (t) => [1, 0.01 + 0.06 * burst(t, [0.15, 0.22, 0.29]), 0], heat: (t) => 1 + burst(t, [0.15, 0.22, 0.29]),
      bend: (t) => { const a = hump(0, 0.12, 0.36, 0.7, t), r = burst(t, [0.15, 0.22, 0.29]); return { ...squat(0.13 * a), spine_01: [0.07 * a, 0, 0], spine_02: [0.05 * a - 0.05 * r, 0.05 * r, 0], neck_01: [0.05 * a, 0, 0.1 * a], clavicle_r: [0, 0.1 * r, 0] }; },
      sway: (t) => { const a = hump(0, 0.12, 0.36, 0.7, t), r = burst(t, [0.15, 0.22, 0.29]); return { fwd: 0.04 * a - 0.035 * r, up: drop(0.13) * a, pitch: -0.02 * r }; } }, { open: (t) => 0.16 * hump(0, 0.1, 0.35, 0.7, t), flap: (t) => 0.07 * burst(t, [0.15, 0.22, 0.29]) }),
    // 훑어 쏘기: 옆으로 몸을 틀며 네 발을 왼쪽에서 오른쪽으로 흩뿌린다
    fly({ keys: [[0, 'jab', 0.03], [0.14, 'jab', 0.06], [0.5, 'jab', 0.05], [0.76, 'jab', 0.02]], hit: 0.15, two: 0.98, point: (t) => [1, 0.05 * burst(t, [0.15, 0.21, 0.27, 0.33]), 0.16 - 0.32 * ramp(0.1, 0.38, t)], heat: (t) => 1 + burst(t, [0.15, 0.21, 0.27, 0.33]),
      bend: (t) => { const a = hump(0, 0.12, 0.4, 0.74, t), s = 0.16 - 0.32 * ramp(0.1, 0.38, t), r = burst(t, [0.15, 0.21, 0.27, 0.33]); return { ...squat(0.18 * a), spine_01: [0.08 * a, 0.5 * s * a, 0], spine_02: [0.05 * a - 0.04 * r, 0.7 * s * a, 0], neck_01: [0.05 * a, -0.5 * s * a, 0.1 * a] }; },
      sway: (t) => { const a = hump(0, 0.12, 0.4, 0.74, t), r = burst(t, [0.15, 0.21, 0.27, 0.33]); return { fwd: 0.03 * a - 0.03 * r, up: drop(0.18) * a, pitch: -0.015 * r }; } }, { open: (t) => 0.2 * hump(0, 0.1, 0.4, 0.74, t), split: (t) => 0.25 * hump(0.05, 0.2, 0.36, 0.6, t) }),
  ],
  casts: {
    // 기총 소사: 왼손 두 손가락을 귀 옆 하늘로 세워 신호를 보내고, 몸을 실어 앞으로 내리그어 가리킨다
    srp_strafingRun: fly({ two: 0, keys: [[0, 'idle', 0.2], [1.0, 'idle', 1.0]], point: () => [0.85, -0.7, -0.1], heat: (t) => 1 + 1.5 * hump(0.1, 0.36, 0.5, 0.9, t),
      bend: (t) => { const u = hump(0, 0.18, 0.24, 0.38, t), d = hump(0.26, 0.4, 0.68, 0.98, t); return { ...squat(0.08 * u + 0.24 * d), spine_01: [0.08 * d, 0.06 * u, 0], spine_02: [-0.08 * u + 0.1 * d, 0.16 * u - 0.16 * d, 0], spine_03: [-0.08 * u + 0.08 * d, 0.16 * u - 0.2 * d, 0.05 * u], neck_01: [-0.06 * d, 0, 0], Head: [-0.14 * u - 0.12 * d, -0.26 * u + 0.28 * d, 0], clavicle_l: [0, -0.12 * d, 0.14 * u], upperarm_l: [-2.6 * u - 1.4 * d, 0, 0.22 * u], lowerarm_l: [-0.5 * u - 0.02 * d, 0, 0], hand_l: [0.12 * d, 0, 0], upperarm_r: [0.35 * d, 0, -0.16 * d] }; },
      sway: (t) => ({ up: 0.025 * hump(0, 0.18, 0.24, 0.34, t) + drop(0.24) * hump(0.26, 0.4, 0.68, 0.98, t), fwd: -0.04 * hump(0, 0.18, 0.24, 0.34, t) + 0.12 * hump(0.26, 0.4, 0.68, 0.98, t), pitch: 0.04 * hump(0.26, 0.4, 0.68, 0.98, t) }) }, { point: (t) => ramp(0, 0.1, t) * ramp(0.95, 0.8, t), open: (t) => 0.35 * hump(0.24, 0.4, 0.66, 0.98, t) }),
    // 드론 편대 사출: 무릎을 낮추며 날개를 젖혀 걸이를 열고, 왼팔을 오른 허리에서 바깥으로 크게 쓸어 드론을 흩어 보낸다
    srp_droneSwarm: fly({ two: 0, keys: [[0, 'idle', 0.2], [1.1, 'idle', 1.1]], point: () => [0.85, -0.7, -0.1], heat: (t) => 1 + 1.6 * hump(0.08, 0.26, 0.5, 0.95, t),
      bend: (t) => { const w = hump(0, 0.17, 0.21, 0.34, t), o = hump(0.2, 0.4, 0.66, 1.06, t); return { ...squat(0.3 * w + 0.16 * o), spine_01: [0.12 * w - 0.03 * o, 0, 0], spine_02: [0.12 * w - 0.08 * o, -0.22 * w + 0.12 * o, 0], spine_03: [0.1 * w - 0.12 * o, -0.24 * w + 0.16 * o, 0], Head: [-0.08 * w - 0.12 * o, 0.3 * w + 0.04 * o, 0], upperarm_l: [-0.75 * w - 0.9 * o, (-0.55 * w + 0.3 * o), 0.02 * w + 0.95 * o], lowerarm_l: [-0.85 * w - 0.22 * o, -0.7 * w, 0.1 * o], hand_l: [-0.3 * o, 0, 0], upperarm_r: [0.2 * w + 0.4 * o, 0, -0.3 * o] }; },
      sway: (t) => ({ up: drop(0.3) * hump(0, 0.17, 0.21, 0.34, t) + drop(0.16) * hump(0.2, 0.4, 0.66, 1.06, t), pitch: 0.06 * hump(0, 0.17, 0.21, 0.32, t) - 0.04 * hump(0.22, 0.38, 0.6, 1, t) }) }, { launch: 0.24, open: (t) => 0.92 * hump(0.06, 0.2, 0.66, 1.05, t), flap: (t) => 0.22 * hump(0.16, 0.24, 0.28, 0.5, t), jet: (t) => 0.35 * hump(0.15, 0.3, 0.6, 1, t) }),
    // 급상승: 발끝으로 눌러 앉았다가 날개를 채 펴며 곧게 차오르고, 떨어질 때 날개를 젖혀 세워 무릎으로 받아 낸다. 몸을 옮기는 일은 규칙이 한다 (0.7초)
    srp_airSuperiority: fly({ whole: true, two: 0, keys: [[0, 'idle', 0.2], [1.25, 'idle', 1.2]], point: (t0, t = soar(t0)) => [0.85, -0.5 - 0.5 * hump(0.1, 0.2, 0.36, 0.5, t), 0], heat: (t0, t = soar(t0)) => 1.4 + 2 * hump(0, 0.1, 0.4, 0.8, t),
      bend: (t0) => { const t = soar(t0);  const c = hump(-0.01, 0.045, 0.06, 0.13, t), a = hump(0.06, 0.16, 0.34, 0.46, t), l = hump(0.4, 0.5, 0.58, 0.95, t), tuck = hump(0.16, 0.28, 0.32, 0.44, t); return { spine_01: [0.16 * c - 0.05 * a + 0.16 * l, 0, 0], spine_02: [0.16 * c - 0.1 * a + 0.14 * l, 0, 0], spine_03: [0.1 * c - 0.12 * a + 0.1 * l, 0, 0], Head: [-0.2 * c + 0.12 * a - 0.32 * l, 0, 0], upperarm_l: [0.6 * c + 0.25 * a - 0.25 * l, 0, 0.1 * c + 0.4 * a + 0.55 * l], lowerarm_l: [-0.3 * c - 0.1 * a - 0.4 * l, 0, 0], upperarm_r: [0.6 * c + 0.25 * a + 0.3 * l, 0, -0.1 * c - 0.35 * a - 0.35 * l], lowerarm_r: [-0.3 * c - 0.15 * a - 0.3 * l, 0, 0],
        thigh_l: [-0.62 * c + 0.05 * a - 0.55 * tuck - 0.82 * l, 0, 0.05 * l], calf_l: [1.24 * c + 0.12 * a + 0.75 * tuck + 1.5 * l, 0, 0], foot_l: [-0.62 * c + 0.75 * a - 0.68 * l, 0, 0], thigh_r: [-0.62 * c + 0.14 * a - 0.36 * l, 0, -0.05 * l], calf_r: [1.24 * c + 0.3 * a + 1.24 * l, 0, 0], foot_r: [-0.62 * c + 0.8 * a - 0.5 * l, 0, 0] }; },
      sway: (t0, t = soar(t0)) => ({ up: drop(0.62) * hump(-0.01, 0.045, 0.06, 0.11, t) + 0.12 * hump(0.1, 0.2, 0.3, 0.42, t) - 0.2 * hump(0.42, 0.5, 0.58, 0.95, t), pitch: 0.14 * hump(0.06, 0.16, 0.24, 0.36, t) - 0.12 * hump(0.28, 0.38, 0.42, 0.52, t) }) }, { open: (t0, t = soar(t0)) => 1.05 * ramp(0.03, 0.08, t) * ramp(0.95, 0.62, t), jet: (t0, t = soar(t0)) => 1.5 * ramp(0.03, 0.08, t) * ramp(0.52, 0.34, t) + 0.6 * hump(0.36, 0.42, 0.48, 0.62, t), flap: (t0, t = soar(t0)) => 0.42 * hump(0.02, 0.07, 0.1, 0.2, t) - 0.2 * hump(0.12, 0.2, 0.26, 0.38, t) + 0.38 * hump(0.34, 0.42, 0.5, 0.75, t) }),
    // 하늘정원 출격: 두 날개로 살짝 떠올라 왼팔을 하늘로 곧게 뻗고(0.5초), 몸을 숙이며 앞으로 내리그어 폭격을 부른다(1.15초). 바람을 받으며 버티다 내려선다
    ult: fly({ whole: true, two: 0, keys: [[0, 'idle', 0.2], [2.4, 'idle', 1.9]], point: () => [0.85, -0.75, -0.15], heat: (t) => 1.3 + 2.2 * hump(0.1, 1.1, 1.7, 2.3, t),
      bend: (t) => { const c = hump(0, 0.1, 0.14, 0.28, t), u = hump(0.14, 0.44, 0.95, 1.16, t), d = hump(1.0, 1.16, 1.75, 2.3, t), f = hump(0.14, 0.4, 1.75, 2.15, t), l = hump(1.95, 2.12, 2.16, 2.4, t), b = Math.sin(t * 7) * f; return { spine_01: [0.12 * c + 0.06 * d, 0, 0], spine_02: [0.1 * c - 0.12 * u + 0.1 * d, 0.1 * u - 0.16 * d, 0], spine_03: [-0.12 * u + 0.1 * d, 0.12 * u - 0.22 * d, 0.06 * u], neck_01: [-0.1 * u, 0, 0], Head: [-0.4 * u + 0.02 * d, -0.1 * u + 0.28 * d, 0], clavicle_l: [0, -0.1 * d, 0.18 * u], upperarm_l: [0.3 * c - 2.95 * u - 1.3 * d, 0, 0.1 * u], lowerarm_l: [-0.06 * u - 0.03 * d, 0, 0], upperarm_r: [0.25 * f + 0.02 * b, 0, -0.42 * f], lowerarm_r: [-0.35 * f, 0, 0],
        thigh_l: [-0.4 * c - 0.62 * f + 0.05 * b - 0.35 * l, 0, 0], calf_l: [0.8 * c + 1.05 * f + 0.7 * l, 0, 0], foot_l: [-0.4 * c + 0.45 * f - 0.35 * l, 0, 0], thigh_r: [-0.4 * c + 0.12 * f - 0.05 * b - 0.35 * l, 0, 0], calf_r: [0.8 * c + 0.3 * f + 0.7 * l, 0, 0], foot_r: [-0.4 * c + 0.65 * f - 0.35 * l, 0, 0] }; },
      sway: (t) => ({ up: drop(0.4) * hump(0, 0.1, 0.14, 0.24, t) + hump(0.14, 0.5, 1.72, 2.12, t) * (0.42 + 0.03 * Math.sin(t * 5)) - 0.08 * hump(1.02, 1.18, 1.3, 1.7, t) + drop(0.35) * hump(1.95, 2.12, 2.16, 2.4, t), pitch: -0.08 * hump(0.2, 0.5, 0.95, 1.1, t) + 0.16 * hump(1.02, 1.18, 1.7, 2.1, t), fwd: 0.14 * hump(1.02, 1.2, 1.7, 2.2, t) }) }, { point: (t) => ramp(0.1, 0.4, t) * ramp(2.2, 1.9, t), open: (t) => ramp(0.05, 0.14, t) * ramp(2.35, 2.05, t), jet: (t) => 1.1 * ramp(0.06, 0.2, t) * ramp(2.2, 1.95, t), flap: (t) => 0.3 * hump(0.06, 0.16, 0.2, 0.4, t) + 0.2 * hump(0.96, 1.12, 1.16, 1.4, t) + 0.05 * Math.sin(t * 6) * hump(0.3, 0.6, 1.7, 2.1, t) }),
  },
  // 쓰러짐: 맞고 휘청이며 추진기가 쿨럭인다. 두 무릎이 꺾여 꿇어앉고, 고개가 떨어지며 옆으로 무너져 눕는다
  death: { keys: [[0, 'hit', 0.05], [0.26, 'hit', 0.33], [0.6, 'idle', 0.4], [2.3, 'idle', 0.6]], heat: (t) => 0.05 + 1.4 * (Math.sin(t * 43) > 0 ? 1 : 0.3) * ramp(0.95, 0.1, t),
    bend: (t) => { const s = hump(0.02, 0.18, 0.3, 0.6, t), n = ramp(0.3, 0.72, t), b = hump(0.72, 0.8, 0.84, 1.0, t), f = ramp(1.0, 1.52, t) ** 1.4, r = hump(1.5, 1.56, 1.6, 1.8, t); return { pelvis: [-0.12 * s + 0.1 * n - 0.14 * f, 0.12 * f, 1.46 * f - 0.06 * r], spine_01: [0.12 * n + 0.1 * b, 0, -0.1 * f], spine_02: [0.16 * n + 0.1 * b, 0.1 * s, -0.12 * f + 0.06 * r], spine_03: [0.16 * n + 0.08 * b + 0.05 * f, 0, -0.06 * f], neck_01: [0.2 * n - 0.08 * f, 0, 0.12 * f], Head: [0.42 * n + 0.14 * b - 0.3 * f, 0.1 * f, 0.22 * f - 0.1 * r], upperarm_l: [0.1 * n - 1.05 * f, 0, 0.3 * s + 0.1 * n - 0.1 * f], lowerarm_l: [-0.35 * s - 0.2 * n - 0.55 * f, 0, 0], upperarm_r: [0.12 * n - 1.2 * f, 0, -0.35 * s - 0.05 * n + 0.1 * f], lowerarm_r: [-0.3 * s - 0.2 * f, 0, 0], thigh_l: [0.12 * n - 0.75 * f, 0, 0.1 * n - 0.32 * f], calf_l: [1.46 * n - 0.15 * f, 0, 0], foot_l: [0.62 * n, 0, 0], thigh_r: [0.02 * n - 0.4 * f, 0, -0.1 * n + 0.1 * f], calf_r: [1.56 * n - 0.5 * f, 0, 0], foot_r: [0.62 * n, 0, 0] }; },
    sway: (t) => ({ up: -0.44 * ramp(0.3, 0.72, t) - 0.02 * hump(0.72, 0.78, 0.8, 0.95, t) - 0.335 * ramp(1.0, 1.5, t) ** 1.6, fwd: -0.1 * ramp(0.02, 0.24, t) }) },
};
/** 귀환 자세 (home.ts): 왼손으로 경례하고, 바이저를 내린 뒤 몸을 낮췄다가 하늘로 차오른다 */
export const seraphHome: Act = fly({ whole: true, two: 0, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], point: () => [0.85, -0.75, -0.1], heat: (t) => 1 + 1.6 * ramp(2.6, 3.6, t),
  bend: (t) => { const s = hump(0.15, 0.5, 1.25, 1.6, t), v = hump(1.75, 1.95, 2.05, 2.35, t), c = hump(2.7, 3.35, 3.5, 3.72, t), u = ramp(3.56, 3.85, t); return { spine_01: [0.16 * c, 0, 0], spine_02: [-0.06 * s + 0.16 * c - 0.05 * u, 0, 0], spine_03: [-0.08 * s + 0.08 * c - 0.08 * u, 0, 0], Head: [0.02 * s + 0.16 * v - 0.2 * c - 0.12 * u, 0, 0], upperarm_l: [-0.5 * s - 0.5 * v + 0.5 * c + 0.25 * u, 0, 1.12 * s + 0.35 * c + 0.3 * u], lowerarm_l: [-0.55 * s - 0.4 * v - 0.2 * c, 0, 2.05 * s], hand_l: [0, 0, 0.12 * s], upperarm_r: [0.5 * c + 0.2 * u, 0, -0.35 * c - 0.3 * u], thigh_l: [-0.6 * c - 0.45 * u, 0, 0], calf_l: [1.2 * c + 0.75 * u, 0, 0], foot_l: [-0.6 * c + 0.6 * u, 0, 0], thigh_r: [-0.6 * c + 0.08 * u, 0, 0], calf_r: [1.2 * c + 0.25 * u, 0, 0], foot_r: [-0.6 * c + 0.7 * u, 0, 0] }; },
  sway: (t) => ({ up: drop(0.6) * hump(2.7, 3.35, 3.5, 3.66, t) }) }, { visor: (t) => ramp(1.85, 2.05, t), open: (t) => 0.5 * hump(2.3, 2.6, 5, 7, t) + 0.52 * ramp(3.3, 3.6, t), jet: (t) => 0.4 * ramp(2.4, 2.7, t) + 1.1 * ramp(3.3, 3.6, t), flap: (t) => 0.4 * hump(3.35, 3.5, 3.54, 3.75, t) });
