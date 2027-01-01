/** 녹스: 일식의 수호자. 얼굴 없는 검은 유리 투구를 금빛 볏과 귀날개가 감싸고, 머리 뒤에는 검은 해와 불꽃 테가 뜬다. 높은 깃의 검은 가죽 외투와 긴 망토, 빈손 곁에 떠도는 작은 검은 해 */
import { press } from './hew';
import * as THREE from 'three';
import { ball, M, ring, soft, spike, sweep, turn } from './bits';
import { curve, ramp, sym, type Forge, type P2 } from './forge';
import { Kit, move, PI } from './kit';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

type P3 = [number, number, number];
export function nox(f: Forge, m: Mats): void {
  const leather = m({ color: 0x17141e, kind: 'hide', rough: 0.64, freq: 400, bump: 0.9 }), under = m({ color: 0x16141d, kind: 'cloth', rough: 0.85, freq: 280, bump: 1.1 }), lining = m({ color: 0x3a2463, kind: 'cloth', rough: 0.8, freq: 280, bump: 1 });
  const glass = m({ color: 0x07070b, kind: 'steel', metal: 0.35, rough: 0.1, freq: 24, bump: 0.15, coat: 1 }), plate = m({ color: 0x25222f, kind: 'steel', metal: 0.85, rough: 0.34, freq: 50, bump: 1.1 });
  const gold = m({ color: 0xcc9a40, kind: 'steel', metal: 1, rough: 0.27, freq: 70, bump: 0.9 }), dim = m({ color: 0x73531f, kind: 'steel', metal: 0.9, rough: 0.42, freq: 70, bump: 1.5 });
  const fire = m({ color: 0xff9a30, kind: 'glow', glow: 3.2, pulse: 0.18 }), white = m({ color: 0xffe6b8, kind: 'glow', glow: 6 }), violet = m({ color: 0x9366ff, kind: 'glow', glow: 2.6, pulse: 0.25 });
  const T = { w: 0.007, h: 0.004, mat: gold }, P = { mat: leather, trim: T }; f.suit(under, under); const K = new Kit(f), g = f.fig, w = K.body.mean / 0.133, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * w, b * K.k]), n = g.at('neck_01'), H = g.at('Head'), b = K.back;
  // 외투: 가슴과 등, 허리를 감싼 자락. 앞섶에는 금테 두른 검은 띠가 내려오고 갈매기 무늬가 새겨진다
  K.chest({ ...P, pec: 0.02, ridge: 0.004, th: 0.02, grooves: [{ line: [[0.045, 0.56], [0.09, 0.45], [0.075, 0.3], [0.04, 0.215]], w: 0.003, d: 0.005, mat: gold, both: true }, { line: [[0.125, 0.57], [0.15, 0.47], [0.2, 0.37]], w: 0.0025, d: 0.005, mat: gold, both: true }] }); K.spine({ ...P, th: 0.018 });
  f.plate({ on: K.body, mat: leather, th: 0.014, gap: 0.014, cell: 0.02, crease: 1.2, bulge: (s, l) => 0.004 * Math.sin(s * 58) * ramp(0.21 * K.k, 0.08 * K.k, l), out: [[-b, 0.03 * K.k], [b, 0.03 * K.k], [b, 0.215 * K.k], [-b, 0.215 * K.k]] });
  f.plate({ on: K.body, mat: plate, th: 0.011, gap: 0.04, cell: 0.012, trim: { w: 0.006, h: 0.004, mat: gold }, out: F([[-0.036, 0.585], [0.036, 0.585], [0.031, 0.4], [0.019, 0.105], [-0.019, 0.105], [-0.031, 0.4]]),
    grooves: [0.53, 0.47, 0.41, 0.35, 0.29, 0.23, 0.17].map((y, i) => ({ line: F([[-0.02 + i * 0.0012, y + 0.014], [0, y - 0.01], [0.02 - i * 0.0012, y + 0.014]]), w: 0.0022, d: 0.004, mat: gold })) });
  // 가슴의 일식 문장: 금테 속 검은 해와 가는 불꽃 테
  const c0 = K.at('spine_03', [0, 0.075, 0.2]); f.part(turn([[0.024, 0.012], [0.036, 0.01], [0.042, 0.003], [0.042, 0]], 30).rotateX(PI / 2), gold, 'spine_03', c0); f.part(ball(0.025, 0.025, 0.012, 18), glass, 'spine_03', [c0[0], c0[1], c0[2] + 0.008]); f.part(ring(0.0275, 0.0028, 36), fire, 'spine_03', [c0[0], c0[1], c0[2] + 0.011]);
  // 허리띠와 고리쇠
  K.belt({ mat: plate, l: 0.035, h: 0.04, gap: 0.03, trim: { w: 0.006, h: 0.003, mat: gold } }); const py = g.at('pelvis').y + 0.045 * K.k; f.part(turn([[0, 0.012], [0.028, 0.012], [0.04, 0.005], [0.044, 0]], 28).rotateX(PI / 2), gold, 'pelvis', [0, py, 0.186]); f.part(ball(0.02, 0.02, 0.01, 14), glass, 'pelvis', [0, py, 0.197]); f.part(ring(0.022, 0.0022, 30, PI * 1.25).rotateZ(-0.4), violet, 'pelvis', [0, py, 0.2]);
  // 높이 선 깃: 앞이 트이고 금테가 돈다. 안감은 짙은 보라
  for (const s of [1, -1]) { const pos: number[] = [], ix: number[] = [], U = 16, V = 6; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U, v = j / V, a = 0.36 + u * 2.78, r = 0.09 + 0.016 * v + 0.03 * v * v * (0.4 + Math.sin(u * PI)), h = (0.105 + 0.045 * Math.sin(Math.min(1, u * 1.5) * PI / 2)) * v; pos.push(s * Math.sin(a) * r * 1.06, n.y - 0.03 + h, n.z + 0.004 + Math.cos(a) * r * 0.96); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, A = [a, a + V + 1, a + 1, a + 1, a + V + 1, a + V + 2]; ix.push(...(s > 0 ? A : A.reverse())); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(ix); G.computeVertexNormals(); const B = G.clone(); B.setIndex([...ix].reverse()); B.computeVertexNormals(); f.part(G, leather, 'spine_03'); f.part(B, lining, 'spine_03');
    const at = (i: number, j: number): P3 => { const k = (i * (V + 1) + j) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; }; f.part(sweep(Array.from({ length: U + 1 }, (_, i) => at(i, V)), [[0.0055, 0.0055], [0.0055, 0.0055]], { seg: 34 }), gold, 'spine_03'); f.part(sweep(Array.from({ length: V + 1 }, (_, j) => at(0, j)), [[0.005, 0.005], [0.005, 0.005]], { seg: 8 }), gold, 'spine_03'); }
  // 목: 검은 마디 고리
  K.gorget(3, plate, dim, 0.074, 0.036);
  // 투구: 온통 검은 유리 알. 이마에서 코로 모이는 가는 금줄뿐, 눈도 입도 없다
  const y0 = H.y - 0.048, zc = H.z + 0.003, egg = (t: number, l: number) => { const u = l / 0.33, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.52) / 0.5, 2.5)), 0.5), c = Math.cos(t), fr = Math.max(0, c); return r * (0.096 + 0.034 * fr * fr * (0.75 + 0.3 * ramp(0.7, 0.2, u)) + 0.018 * Math.max(0, -c)) * (u < 0.4 ? 0.8 + 0.2 * ramp(0, 0.4, u) : 1); };
  const helm = f.shell([0, y0, zc], [0, y0 + 0.33, zc], 'Head', egg, 0.115), Q = PI * 0.115;
  f.plate({ on: helm, mat: glass, th: 0.006, gap: 0.004, bev: 0.003, cell: 0.011, crease: 1.1, out: [[-Q, 0.012], [Q, 0.012], [Q, 0.331], [-Q, 0.331]], grooves: [{ line: [[-0.07, 0.25], [-0.034, 0.2], [0, 0.172], [0.034, 0.2], [0.07, 0.25]], w: 0.0011, d: 0.0008, mat: gold }, { line: [[0, 0.172], [0, 0.07]], w: 0.001, d: 0.0008, mat: gold }] });
  // 금빛 두건판: 뒤통수와 옆을 덮고 광대 앞으로 뻗는다
  f.plate({ on: helm, mat: gold, th: 0.008, gap: 0.013, bev: 0.003, cell: 0.014, crease: 1, trim: { w: 0.006, h: 0.003, mat: dim }, out: move(curve(sym([[0, 0.028], [0.12, 0.024], [0.2, 0.05], [0.262, 0.022], [0.282, 0.08], [0.238, 0.135], [0.214, 0.2], [0.24, 0.258], [0.17, 0.306], [0.06, 0.324], [0, 0.326]]), 72), Q),
    grooves: [{ line: move([[0.1, 0.06], [0.17, 0.1], [0.19, 0.2], [0.14, 0.28]], Q), w: 0.002, d: 0.004, both: false }, { line: move([[-0.1, 0.06], [-0.17, 0.1], [-0.19, 0.2], [-0.14, 0.28]], Q), w: 0.002, d: 0.004 }] });
  // 볏: 이마에서 뒷목까지 겹겹이 이어진 마디
  const crest: P3[] = [[0, y0 + 0.285, zc + 0.1], [0, y0 + 0.322, zc + 0.062], [0, y0 + 0.345, zc - 0.005], [0, y0 + 0.318, zc - 0.092], [0, y0 + 0.215, zc - 0.148], [0, y0 + 0.11, zc - 0.142]], cv = new THREE.CatmullRomCurve3(crest.map((p) => new THREE.Vector3(...p)));
  f.part(sweep(crest, [[0.005, 0.01], [0.014, 0.018], [0.019, 0.021], [0.018, 0.02], [0.013, 0.017], [0.004, 0.009]], { seg: 30, up: [1, 0, 0], sec: [[1, 0.55], [0.5, 1], [-0.5, 1], [-1, 0.55], [-1, -1], [1, -1]], crease: 0.5 }), gold, 'Head');
  for (let i = 0; i < 9; i++) { const u = 0.12 + i * 0.092, p = cv.getPoint(u), t = cv.getTangent(u), k = 1 - 0.35 * Math.abs(u - 0.45) / 0.45; f.part(soft(0.058 * k, 0.017, 0.024, 0.005, 1), i % 2 ? gold : dim, 'Head', M([p.x, p.y, p.z], [Math.atan2(-t.y, t.z), 0, 0]).multiply(M([0, 0.004, 0], [-0.3, 0, 0]))); }
  // 귀날개: 광대에서 뒤로 비스듬히 뻗는 금빛 날
  for (const s of [1, -1]) { f.part(sweep([[s * 0.108, y0 + 0.165, zc + 0.012], [s * 0.142, y0 + 0.19, zc - 0.06], [s * 0.172, y0 + 0.252, zc - 0.14], [s * 0.185, y0 + 0.325, zc - 0.2]], [[0.008, 0.036], [0.007, 0.032], [0.0045, 0.02], [0.001, 0.003]], { seg: 16, up: [0, 1, 0], sec: [[1, 0], [0.4, 1], [-0.4, 1], [-1, 0], [-0.4, -1], [0.4, -1]], crease: 0.4 }), gold, 'Head');
    f.part(sweep([[s * 0.118, y0 + 0.13, zc + 0.01], [s * 0.14, y0 + 0.135, zc - 0.05], [s * 0.15, y0 + 0.16, zc - 0.105]], [[0.006, 0.02], [0.005, 0.016], [0.001, 0.003]], { seg: 10, up: [0, 1, 0] }), dim, 'Head'); f.part(ball(0.018, 0.02, 0.018, 12), gold, 'Head', [s * 0.117, y0 + 0.16, zc + 0.012]); f.part(ball(0.008, 0.008, 0.006, 8), violet, 'Head', [s * 0.132, y0 + 0.16, zc + 0.014]); }
  // 검은 해: 머리 뒤에 뜬 둥근 그늘. 둘레에서 불꽃 테가 새어 나온다
  const hc: P3 = [0, H.y + 0.115, H.z - 0.19], R = 0.2; f.part(ball(R, R, 0.016, 44), glass, 'Head', hc); f.part(ring(R + 0.002, 0.0062, 84), fire, 'Head', hc); for (const z of [0.012, -0.012]) { f.part(ring(R - 0.022, 0.0028, 72), gold, 'Head', [hc[0], hc[1], hc[2] + z]); f.part(ring(R * 0.5, 0.0022, 56), dim, 'Head', [hc[0], hc[1], hc[2] + z * 1.25]); } for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; f.part(soft(0.004, i % 3 ? 0.03 : 0.07, 0.003, 0.001, 1), i % 3 ? dim : gold, 'Head', M([hc[0] + Math.sin(a) * (R - (i % 3 ? 0.045 : 0.065)), hc[1] + Math.cos(a) * (R - (i % 3 ? 0.045 : 0.065)), hc[2] - 0.0135], [0, 0, -a])); }
  for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2 + 0.07, wave = Math.abs(Math.sin(i * 2.4)) ** 1.6, L = 0.028 + 0.1 * wave * (0.6 + 0.4 * Math.abs(Math.sin(a * 2 + 0.6))), c = Math.cos(a), s = Math.sin(a), e = 0.3 * Math.sin(i * 1.7) * L; f.part(spike([[c * R, s * R, 0], [c * (R + L * 0.5) - s * e * 0.3, s * (R + L * 0.5) + c * e * 0.3, 0], [c * (R + L) - s * e, s * (R + L) + c * e, 0.003]], 0.0105, 0.4, 6), wave > 0.8 ? white : fire, 'Head', hc); }
  const k = f.mark(), L = K.fore.len, crumple = (th: number, l: number, at: number) => 0.008 * Math.exp(-(((l - at) / 0.075) ** 2)) * Math.sin(l * 92 + 1.7 * Math.cos(th + 0.6)) + 0.003 * Math.sin(th * 3 + l * 11 + 1);
  // 어깨: 모난 검은 판 셋을 금테로 겹치고 위에 금빛 등줄기를 세운다
  K.shoulder(3, { mat: plate, trim: { w: 0.021, h: 0.006, mat: gold }, hard: true, size: 1.1, puff: 0.034, step: 0.06, th: 0.016 }); const a = g.at('upperarm_l');
  f.part(sweep([[a.x - 0.05, a.y + 0.085, a.z + 0.03], [a.x + 0.05, a.y + 0.118, a.z + 0.005], [a.x + 0.15, a.y + 0.108, a.z - 0.03], [a.x + 0.2, a.y + 0.07, a.z - 0.05]], [[0.012, 0.007], [0.02, 0.01], [0.014, 0.008], [0.003, 0.003]], { seg: 16 }), gold, 'upperarm_l');
  // 소매와 팔뚝 덮개, 장갑
  f.plate({ on: K.arm, mat: leather, th: 0.012, gap: 0.012, cell: 0.02, crease: 1.4, out: [[-PI * K.arm.mean, 0.1], [PI * K.arm.mean, 0.1], [PI * K.arm.mean, K.arm.len - 0.01], [-PI * K.arm.mean, K.arm.len - 0.01]], bulge: (s, l) => crumple(s / K.arm.mean, l, K.arm.len - 0.03) });
  f.plate({ on: K.fore, mat: leather, th: 0.011, gap: 0.01, cell: 0.02, crease: 1.4, out: [[-PI * K.fore.mean, 0], [PI * K.fore.mean, 0], [PI * K.fore.mean, L - 0.03], [-PI * K.fore.mean, L - 0.03]], bulge: (s, l) => crumple(s / K.fore.mean, l, 0.03) });
  K.elbow({ mat: gold, r: 0.046 }); K.forearm({ mat: plate, trim: T, gap: 0.022, flare: 0.02, grooves: [{ line: [[0, 0.06], [0, L - 0.07]], w: 0.003, d: 0.005, mat: gold }, { line: [[-0.03, 0.09], [0, 0.06], [0.03, 0.09]], w: 0.0025, d: 0.005, mat: gold }] }); K.hand({ mat: leather, knuckle: gold, k: 0.88 });
  // 다리: 허벅지 가죽, 금테 무릎과 정강이, 긴 장화
  f.plate({ on: K.thigh, mat: leather, th: 0.01, gap: 0.01, out: [[-PI * K.thigh.mean, 0.05], [PI * K.thigh.mean, 0.05], [PI * K.thigh.mean, K.thigh.len], [-PI * K.thigh.mean, K.thigh.len]], bulge: (s, l) => 0.004 * Math.sin(l * 40 + s * 20) });
  K.knee({ mat: gold, r: 0.05 }); K.greave({ mat: plate, trim: T, flare: 0.014, grooves: [{ line: [[0, 0.09], [0, 0.33]], w: 0.003, d: 0.006, mat: gold }] }); K.boot({ mat: plate, second: gold, sole: dim, k: 0.96 }); f.mirror(k);
}

/** 종 모양 봉우리와, 올랐다 머물다 내리는 언덕 */
const bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2)), hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);

/** 작은 검은 해가 갈 곳: 자리(몸 기준) · 크기 · 불꽃 테 밝기 · 번쩍임 · 따라가는 빠르기 */
interface Orb { p: THREE.Vector3; k: number; glow: number; flash: number; rate: number }
/** 기준 자리: 두 손 · 머리 · 가슴 (몸 기준 좌표, 앞 +z · 위 +y · 왼쪽 +x) */
interface Spots { r: THREE.Vector3; l: THREE.Vector3; head: THREE.Vector3; chest: THREE.Vector3 }
const ORBS = new WeakMap<Act, (t: number, A: Spots, o: Orb) => void>();
const orb = (a: Act, fn: (t: number, A: Spots, o: Orb) => void): Act => { ORBS.set(a, fn); return a; };

/** 불꽃 테 그림: 가운데는 비고, 가장자리에서 밝게 타오르다 길고 짧은 빛살로 흩어진다 */
let CORONA: THREE.DataTexture | null = null, SOFT: THREE.DataTexture | null = null;
const R0 = 0.3;
function textures(): [THREE.DataTexture, THREE.DataTexture] {
  if (CORONA && SOFT) return [CORONA, SOFT];
  const N = 160, a = new Uint8Array(N * N * 4), s = new Uint8Array(N * N * 4), sm = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v), th = Math.atan2(v, u), o = (y * N + x) * 4, d = r - R0;
    const long = 0.5 + 0.5 * Math.sin(th * 3 + 1.3) * Math.sin(th * 7 + 0.4), ray = 0.72 + 0.28 * Math.sin(th * 41 + 3 * Math.sin(th * 6)), fall = 4.5 + 9 * (1 - long);
    const rim = Math.exp(-((d / 0.022) ** 2)), stream = d > 0 ? Math.exp(-d * fall) * ray * 0.75 : 0, haze = d > 0 ? Math.exp(-d * 3.2) * 0.16 : 0, edge = 1 - sm((r - 0.78) / 0.22), I = Math.min(1, (rim + stream) * (d > -0.03 ? 1 : 0)) * edge, hot = Math.min(1, rim + stream * 0.5);
    a[o] = 255; a[o + 1] = Math.round(120 + 125 * hot + 10 * haze); a[o + 2] = Math.round(40 + 170 * hot * hot); a[o + 3] = Math.round(255 * Math.min(1, I + haze * edge * 0.5));
    // 바깥은 옅은 보랏빛 안개
    if (I < 0.2 && d > 0) { const q = 1 - I / 0.2; a[o] = Math.round(255 - 95 * q); a[o + 1] = Math.round(a[o + 1] * (1 - q) + 110 * q); a[o + 2] = Math.round(a[o + 2] * (1 - q) + 255 * q); }
    const gz = Math.exp(-((r / 0.42) ** 2)) * (1 - sm((r - 0.75) / 0.25)); s[o] = 255; s[o + 1] = 236; s[o + 2] = 200; s[o + 3] = Math.round(255 * gz);
  }
  const mk = (d: Uint8Array) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return [CORONA = mk(a), SOFT = mk(s)];
}
const ORB_R = 0.066;
/** 딸린 부품: 빈손 곁에 떠도는 작은 검은 해. 평소엔 어깨 곁에 뜨고, 손을 들면 손바닥 위로 오며, 동작마다 정해 준 자리로 한 박자 늦게 따라간다 */
function sunGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const [corona, softTex] = textures(), bone = (n: string) => doll.bones[fig.id(n)], hr = bone('hand_r'), hl = bone('hand_l'), hd = bone('Head'), ch = bone('spine_03'), root = doll.root;
  const box = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: 0x040407, roughness: 0.16, metalness: 0.7 }));
  const ringM = new THREE.SpriteMaterial({ map: corona, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), flashM = new THREE.SpriteMaterial({ map: softTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }), fl = new THREE.Sprite(ringM), fx = new THREE.Sprite(flashM);
  core.castShadow = true; core.frustumCulled = fl.frustumCulled = fx.frustumCulled = false; fl.renderOrder = fx.renderOrder = 5; box.add(core, fl, fx); root.add(box); root.userData.tip = box; // 평타는 검은 해에서 나간다
  const A: Spots = { r: new THREE.Vector3(), l: new THREE.Vector3(), head: new THREE.Vector3(), chest: new THREE.Vector3() }, o: Orb = { p: new THREE.Vector3(), k: 1, glow: 1, flash: 0, rate: 8 };
  const pos = new THREE.Vector3(), was = new THREE.Vector3(), vel = new THREE.Vector3(), now = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion(); let k = 1, glow = 1, flash = 0, T = Math.random() * 9, first = true, fallV = 0;
  const local = (b: THREE.Bone, out: THREE.Vector3) => root.worldToLocal(out.setFromMatrixPosition(b.matrixWorld));
  return (act, t, dead, dt) => {
    T += dt; root.updateMatrixWorld(true); local(hr, A.r); local(hl, A.l); local(hd, A.head); local(ch, A.chest);
    // 몸이 옮겨 가면 뒤로 처진다
    now.setFromMatrixPosition(root.matrixWorld); if (dt > 0 && !first) { const s = root.scale.x || 1; q.copy(root.quaternion).invert(); const v = now.clone().sub(was).multiplyScalar(1 / (dt * s)).applyQuaternion(q); if (v.length() > 12) v.set(0, 0, 0); vel.lerp(v, 1 - Math.exp(-dt * 5)); } was.copy(now);
    // 평소: 왼 어깨 곁에서 느리게 맴돈다. 왼손을 들면 손바닥 위로 온다
    const up = ramp(A.chest.y - 0.32, A.chest.y - 0.1, A.l.y); o.p.set(A.head.x + 0.4 + 0.05 * Math.sin(T * 0.9), A.head.y + 0.03 + 0.035 * Math.sin(T * 1.7), A.head.z - 0.1 + 0.05 * Math.cos(T * 0.9)).lerp(tmp.set(A.l.x, A.l.y + 0.17 + 0.012 * Math.sin(T * 2.3), A.l.z + 0.03), up);
    o.k = 1; o.glow = 1 + 0.08 * Math.sin(T * 2.6); o.flash = 0; o.rate = 7;
    const fn = act && dead < 0 ? ORBS.get(act) : undefined; if (fn) fn(t, A, o);
    o.p.addScaledVector(vel, -0.11).y += Math.min(0.06, vel.length() * 0.012);
    if (dead >= 0) { // 불꽃 테가 꺼지고 땅에 떨어져 구르다 사그라든다
      fallV += 5.5 * dt; pos.y = Math.max(ORB_R * 0.9, pos.y - fallV * dt); if (pos.y <= ORB_R) fallV = 0; pos.x -= 0.12 * dt * ramp(1.6, 0.4, dead); glow += (0 - glow) * (1 - Math.exp(-dt * 4)); k += (ramp(2, 1.1, dead) - k) * (1 - Math.exp(-dt * 6)); flash = 0; box.visible = dead < 2;
    } else { fallV = 0; box.visible = true; const e = first || dt <= 0 ? (first ? 1 : 0) : 1 - Math.exp(-dt * o.rate); pos.lerp(o.p, e); const e2 = first ? 1 : 1 - Math.exp(-dt * 14); k += (o.k - k) * e2; glow += (o.glow - glow) * e2; flash += (o.flash - flash) * (first ? 1 : 1 - Math.exp(-dt * 26)); }
    first = false; const r = ORB_R * Math.max(0.001, k), L = r * 2 / R0 * (1 + 0.03 * Math.sin(T * 5.1));
    box.position.copy(pos); core.scale.setScalar(r * 0.97); fl.scale.set(L, L, 1); ringM.rotation = T * 0.16; ringM.opacity = Math.min(1, glow); ringM.color.setScalar(Math.max(1, glow)); fx.scale.setScalar(r * (5 + 9 * flash)); flashM.opacity = Math.min(1, flash); fx.visible = flash > 0.01; fl.visible = glow > 0.01 && k > 0.02; core.visible = k > 0.02;
  };
}

/** 귀환 자세 (home.ts 에서 쓴다): 왼손을 들어 검은 해를 머리 위로 올려 보낸 뒤, 고개를 들고 그 그늘을 맞는다 */
export const noxHome: Act = orb({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]],
  bend: (t) => { const up = hump(0.1, 0.9, 1.5, 2.3, t), bow = ramp(2.3, 3.4, t); return { spine_03: [-0.08 * up + 0.1 * bow, 0, 0], Head: [-0.3 * up - 0.12 * ramp(2.6, 3.6, t), 0, 0], upperarm_l: [-2.1 * up, 0, 0.25 * up], lowerarm_l: [-0.5 * up, 0, 0] }; } },
(t, A, o) => { const go = ramp(0.5, 1.5, t); o.p.set(A.l.x * (1 - go), Math.max(A.l.y + 0.2, A.head.y + 0.25) + 0.55 * go, A.l.z * (1 - go)); o.k = Math.max(0, 1 + 1.2 * ramp(0.3, 1.2, t) - 2.2 * ramp(1.25, 1.6, t)); o.glow = 1 + ramp(0.2, 1.2, t); o.rate = 9; });

/** 평타의 몸짓: 숨을 들였다 내밀며 살짝 떠밀린다 */
const shove = (a: number, t: number) => ({ fwd: -0.03 * hump(0, a * 0.6, a * 0.8, a, t) + 0.06 * hump(a * 0.7, a + 0.03, a + 0.2, a + 0.5, t), pitch: -0.05 * hump(0, a * 0.6, a * 0.8, a, t) + 0.07 * hump(a * 0.7, a + 0.03, a + 0.2, a + 0.5, t) });
export const noxMoves: Moves = {
  idle: 'spellIdle', calm: 'idle', run: 'walk', stride: 2.5, heft: 0.1, lean: 0.1, rise: 0.05, poise: 0.3, gear: sunGear,
  // 걸음: 그늘이 미끄러지듯. 걷는 동작 자료의 젖혀진 허리를 앞으로 세우고, 디딜 때마다 아주 조금 가라앉는다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.012 * d, bend: { spine_01: [0.06, 0, 0], spine_02: [0.05 + 0.02 * d, -0.05 * s, 0.02 * s], Head: [-0.02 * d, 0.04 * s, 0] } }; },
  attacks: [
    // 평타 하나: 내민 왼손을 가슴께로 당겨 검은 해를 손바닥에 얹었다가, 손바닥을 앞으로 밀어 그 빛을 쏘아 보낸다
    orb({ keys: [[0, 'spellIdle', 0.2], [0.9, 'spellIdle', 1.0]], hit: 0.28, heat: (t) => 1 + 1.3 * hump(0.1, 0.28, 0.34, 0.6, t), sway: (t) => shove(0.28, t),
      bend: (t) => { const wind = hump(0, 0.14, 0.2, 0.28, t), push = hump(0.2, 0.29, 0.46, 0.82, t); return { spine_03: [0.04 * push, 0.22 * wind - 0.3 * push, 0], Head: [0, -0.12 * wind + 0.2 * push, 0], upperarm_l: [0.55 * wind - 0.2 * push, 0, 0.1 * wind], lowerarm_l: [-0.7 * wind + 0.25 * push, 0, 0], hand_l: [-0.5 * push, 0, 0], upperarm_r: [0.25 * push, 0, -0.1 * push] }; } },
      (t, A, o) => { const out = hump(0.2, 0.3, 0.36, 0.62, t); o.p.set(A.l.x, A.l.y + 0.15 * (1 - out) + 0.03, A.l.z + 0.05 + 0.22 * out); o.rate = 26; o.k = 1 - 0.3 * ramp(0.05, 0.24, t) + 0.5 * out; o.glow = 1 + 1.6 * hump(0.08, 0.27, 0.32, 0.6, t); o.flash = 0.8 * bell(0.3, 0.05, t); }),
    // 평타 둘: 내밀었던 왼손을 거두며, 뒤로 뺀 오른손으로 검은 해를 받아 앞으로 곧게 뻗어 쏜다
    orb({ keys: [[0, 'spellIdle', 1.0], [0.95, 'spellIdle', 1.9]], hit: 0.3, heat: (t) => 1 + 1.3 * hump(0.1, 0.3, 0.36, 0.6, t), sway: (t) => shove(0.3, t),
      bend: (t) => { const wind = hump(0, 0.16, 0.22, 0.3, t), cut = hump(0.22, 0.32, 0.5, 0.86, t); return { spine_03: [0.03 * cut, -0.25 * wind + 0.32 * cut, 0], Head: [0, 0.14 * wind - 0.2 * cut, 0], upperarm_r: [0.35 * wind - 1.85 * cut, 0, -0.3 * wind], lowerarm_r: [-1.0 * wind - 0.05 * cut, 0, 0], hand_r: [-0.5 * cut, 0, 0], upperarm_l: [0.45 * cut, 0, 0.15 * cut], lowerarm_l: [-0.3 * cut, 0, 0] }; } },
      (t, A, o) => { const w = hump(0.04, 0.2, 0.5, 0.8, t), out = hump(0.22, 0.32, 0.4, 0.66, t); o.p.lerp(new THREE.Vector3(A.r.x - 0.04, A.r.y + 0.12, A.r.z + 0.08 + 0.18 * out), w); o.rate = 24; o.k = 1 + 0.45 * out; o.glow = 1 + 1.6 * hump(0.1, 0.29, 0.34, 0.62, t); o.flash = 0.8 * bell(0.32, 0.05, t); }),
  ].map((a, i) => press(a, 0.9, a.hit, i ? -1 : 1)),
  casts: {
    // 흑점 폭발: 두 손으로 검은 해를 가슴 앞에 가두어 짓누르다가, 두 손바닥을 한꺼번에 내밀어 겨눈 곳으로 터뜨려 보낸다. 내민 채 잠깐 버틴다
    nox_flare: orb({ keys: [[0, 'spellIdle', 0.2], [0.14, 'idle', 0.2], [0.92, 'idle', 1.0], [1.15, 'spellIdle', 0.4]], heat: (t) => 1 + 1.8 * hump(0.05, 0.36, 0.5, 0.9, t),
      sway: (t) => ({ fwd: -0.07 * hump(0, 0.2, 0.3, 0.4, t) + 0.12 * hump(0.32, 0.42, 0.72, 1.05, t), up: -0.04 * hump(0, 0.22, 0.3, 0.42, t), pitch: 0.06 * hump(0, 0.2, 0.3, 0.4, t) + 0.1 * hump(0.34, 0.43, 0.72, 1.05, t) }),
      bend: (t) => { const g = hump(0, 0.22, 0.31, 0.4, t), p = hump(0.32, 0.42, 0.74, 1.08, t), sh = g * Math.sin(t * 70) * 0.02; return { spine_02: [0.14 * g - 0.04 * p, 0, 0], spine_03: [0.1 * g + 0.06 * p, sh, 0], Head: [0.16 * g - 0.08 * p, 0, 0], upperarm_r: [-0.55 * g - 1.4 * p, 0.3 * g + 0.12 * p, 0.1 * g], upperarm_l: [-0.55 * g - 1.4 * p, -0.3 * g - 0.12 * p, -0.1 * g], lowerarm_r: [-1.2 * g - 0.1 * p, 0.45 * g, 0], lowerarm_l: [-1.2 * g - 0.1 * p, -0.45 * g, 0], hand_r: [-0.9 * p, 0, 0], hand_l: [-0.9 * p, 0, 0] }; } },
      (t, A, o) => { const mid = A.r.clone().add(A.l).multiplyScalar(0.5), go = ramp(0.36, 0.5, t), back = ramp(0.62, 0.72, t); o.p.lerp(mid.setY(mid.y + 0.02).setZ(mid.z + 0.07 + 1.3 * go), 1 - back); o.rate = t < 0.36 ? 22 : 30; o.k = (1 - 0.45 * ramp(0.04, 0.34, t)) * (1 - ramp(0.4, 0.52, t)) + ramp(0.86, 1.08, t); o.glow = 1 + 2.2 * ramp(0.05, 0.36, t) * (1 - back); o.flash = bell(0.4, 0.06, t); }),
    // 일식: 오른손으로 검은 해를 머리 위까지 크게 들어 올려 하늘에 걸고, 장막을 내리듯 겨눈 곳으로 손을 쓸어내린다. 왼손은 등 뒤에 둔다
    mech_nox: orb({ keys: [[0, 'spellIdle', 0.2], [0.3, 'idle', 0.3], [0.95, 'idle', 0.9], [1.25, 'spellIdle', 0.4]], heat: (t) => 1 + 1.5 * hump(0.1, 0.5, 0.7, 1.1, t),
      sway: (t) => ({ up: 0.06 * hump(0.05, 0.45, 0.55, 0.72, t) - 0.03 * hump(0.6, 0.74, 0.9, 1.15, t), pitch: -0.08 * hump(0.05, 0.42, 0.54, 0.68, t) + 0.1 * hump(0.58, 0.74, 0.92, 1.2, t), fwd: 0.06 * hump(0.58, 0.74, 0.92, 1.2, t) }),
      bend: (t) => { const up = hump(0.04, 0.46, 0.56, 0.7, t), dn = hump(0.56, 0.74, 0.94, 1.22, t), w = hump(0.04, 0.3, 0.95, 1.22, t); return { spine_02: [-0.08 * up + 0.1 * dn, 0, 0], spine_03: [-0.1 * up + 0.12 * dn, 0.2 * up - 0.12 * dn, 0], Head: [-0.32 * up + 0.14 * dn, 0, 0], upperarm_r: [-2.75 * up - 1.05 * dn, 0, -0.2 * up - 0.1 * dn], lowerarm_r: [-0.25 * up - 0.15 * dn, 0, 0], hand_r: [0.6 * dn, 0, 0], upperarm_l: [0.3 * w, 0, 0.1 * w], lowerarm_l: [0.2 * w, 0, -1.2 * w] }; } },
      (t, A, o) => { const hang = hump(0.3, 0.5, 0.6, 0.74, t), go = ramp(0.6, 0.8, t), back = ramp(0.84, 0.92, t); o.p.lerp(new THREE.Vector3(A.r.x * (1 - 0.5 * hang), A.r.y + 0.18 + 0.28 * hang - 0.5 * go, A.r.z + 0.04 + 1.1 * go), 1 - back); o.rate = 20; o.k = (1 + 1.3 * ramp(0.1, 0.52, t)) * (1 - ramp(0.66, 0.82, t)) + ramp(1.0, 1.22, t); o.glow = (1 + 1.2 * ramp(0.1, 0.5, t)) * (1 - 0.6 * go) + 0.6 * ramp(1.0, 1.22, t); }),
    // 빛살 낙하: 왼손 손가락으로 하늘을 가리켜 검은 해를 높이 쏘아 올리고(고개가 따라 올라간다), 손날을 곧게 내리쳐 빛줄기를 떨어뜨린다
    nox_rain: orb({ keys: [[0, 'spellIdle', 0.2], [0.25, 'idle', 0.3], [0.9, 'idle', 0.9], [1.15, 'spellIdle', 0.4]], heat: (t) => 1 + 2 * hump(0.1, 0.4, 0.52, 0.9, t),
      sway: (t) => ({ up: 0.07 * hump(0.04, 0.34, 0.42, 0.54, t) - 0.05 * hump(0.44, 0.56, 0.7, 1, t), pitch: -0.09 * hump(0.04, 0.34, 0.42, 0.52, t) + 0.08 * hump(0.44, 0.56, 0.74, 1.05, t), fwd: 0.05 * hump(0.44, 0.56, 0.74, 1.05, t) }),
      bend: (t) => { const up = hump(0.03, 0.32, 0.42, 0.53, t), dn = hump(0.44, 0.55, 0.76, 1.08, t); return { spine_02: [-0.08 * up + 0.07 * dn, 0, 0], spine_03: [-0.1 * up + 0.09 * dn, -0.2 * up + 0.22 * dn, 0], Head: [-0.38 * up + 0.1 * dn, 0, 0], upperarm_l: [-2.85 * up - 1.45 * dn, 0, 0.12 * up], lowerarm_l: [-0.2 * up - 0.1 * dn, 0, 0], hand_l: [0.5 * dn, 0, 0], upperarm_r: [0.35 * up + 0.25 * dn, 0, -0.3 * up - 0.12 * dn], lowerarm_r: [-0.3 * dn, 0, 0] }; } },
      (t, A, o) => { const up = ramp(0.14, 0.4, t), back = ramp(0.7, 1.0, t); o.p.lerp(new THREE.Vector3(A.l.x * (1 - 0.6 * up), A.l.y + 0.2 + 0.75 * up, A.l.z + 0.05 + 0.25 * up), (1 - back) * ramp(0, 0.14, t)); o.rate = 22; o.k = 1 - 0.35 * up + 0.35 * back; o.glow = 1 + 2.6 * hump(0.2, 0.44, 0.5, 0.8, t); o.flash = 1.1 * bell(0.5, 0.07, t); }),
    // 개기 일식: 떠오르며 두 팔을 옆으로 크게 벌려 올리고, 머리 위에서 부풀어 오른 검은 해를 두 손으로 덮어 가린다. 그대로 버티다가 천천히 팔을 내리며 내려앉는다
    ult: orb({ whole: true, keys: [[0, 'spellIdle', 0.2], [0.35, 'idle', 0.2], [2.05, 'idle', 1.9], [2.5, 'spellIdle', 0.4]], heat: (t) => 1.4 + 2.2 * hump(0.2, 1.25, 1.9, 2.4, t),
      sway: (t) => ({ up: 0.42 * hump(0, 1.0, 1.85, 2.5, t) + 0.05 * bell(1.28, 0.1, t), pitch: -0.12 * hump(0.15, 1.0, 1.85, 2.4, t) }),
      bend: (t) => { const sp = hump(0.05, 0.95, 1.9, 2.42, t), cl = hump(1.02, 1.3, 1.85, 2.2, t), tr = cl * Math.sin(t * 46) * 0.012; return { spine_02: [-0.1 * sp, 0, 0], spine_03: [-0.14 * sp, 0, tr], Head: [-0.36 * sp, 0, 0],
        upperarm_r: [-0.25 * sp, 0, -(2.0 + 0.62 * cl) * sp], upperarm_l: [-0.25 * sp, 0, (2.0 + 0.62 * cl) * sp], lowerarm_r: [-0.15 * sp, 0, -0.5 * cl], lowerarm_l: [-0.15 * sp, 0, 0.5 * cl], hand_r: [0, 0, 0.5 * sp * (1 - cl)], hand_l: [0, 0, -0.5 * sp * (1 - cl)], thigh_l: [-0.12 * sp, 0, 0], calf_l: [0.3 * sp, 0, 0], foot_l: [0.3 * sp, 0, 0], foot_r: [0.35 * sp, 0, 0] }; } },
      (t, A, o) => { const go = ramp(0.1, 0.9, t), back = ramp(2.0, 2.45, t); o.p.lerp(new THREE.Vector3(0, A.head.y + 0.62 + 0.1 * go, A.head.z + 0.08), go * (1 - back)); o.rate = 12; o.k = 1 + 3 * ramp(0.25, 1.25, t) * (1 - back); o.glow = 1 + 0.8 * go + 1.6 * hump(1.1, 1.3, 1.85, 2.2, t); o.flash = 1.2 * bell(1.28, 0.09, t); }),
  },
  // 쓰러짐: 휘청 물러서며 꺼져 가는 검은 해 쪽으로 손을 뻗다가 무릎이 꺾이고, 뻗은 팔이 떨어지며 옆으로 무너진다. 검은 해는 빛을 잃고 땅에 떨어진다
  death: { keys: [[0, 'hit', 0.08], [0.22, 'hit', 0.3], [1.0, 'kneel', 0.62], [1.35, 'kneel', 0.8], [2.1, 'kneel', 0.88]], heat: (t) => 0.05 + 0.95 * ramp(1.2, 0.2, t), sway: (t) => ({ fwd: -0.1 * ramp(0.02, 0.3, t), up: -0.15 * ramp(1.3, 1.85, t) }),
    bend: (t) => { const re = hump(0.15, 0.6, 0.95, 1.3, t), sag = ramp(0.8, 1.35, t), f = ramp(1.3, 1.88, t) ** 2; return { pelvis: [0, 0, 1.3 * f], spine_03: [0.16 * sag - 0.1 * re, 0, 0.2 * f], Head: [0.38 * sag - 0.3 * re, 0, 0.2 * f], upperarm_r: [-1.9 * re, 0, -0.5 * re], lowerarm_r: [-0.3 * re, 0, 0], hand_l: [0, 0, -1.2 * f] }; } },
  clothLooks: [{ color: 0x1a1524, kind: 'cloth', rough: 0.8, freq: 260, bump: 1.3, crack: { freq: 7, w: 0.016, color: 0x9a70ff, glow: 2.4, spread: 0.55, dark: 0.3 } }, { color: 0x15121b, kind: 'cloth', rough: 0.92, freq: 200, bump: 1.2 }],
  cloth: [
    // 망토: 어깨에서 종아리까지. 밑단이 그늘처럼 들쭉날쭉하다
    { bone: 'spine_03', look: 0, len: 1.12, rows: 10, flare: 1.5, stiff: 0.09, wind: 0.95, pleat: [6, 0.028], drop: [0, -1, -0.1], hem: (u) => 0.87 + 0.13 * Math.abs(Math.sin(u * 9.4 + 0.5)), top: [[-0.2, 1.4, -0.1], [-0.125, 1.425, -0.155], [-0.045, 1.435, -0.178], [0.045, 1.435, -0.178], [0.125, 1.425, -0.155], [0.2, 1.4, -0.1]] },
    // 외투 앞자락 둘: 허리띠 아래로 갈라져 내려온다
    ...[-1, 1].map((s) => ({ bone: 'pelvis', look: 1, len: 0.66, rows: 7, flare: 1.25, stiff: 0.15, wind: 0.75, pleat: [3, 0.02] as [number, number], drop: [0.03 * s, -1, 0.05] as P3, top: ([[0.022 * s, 0.975, 0.168], [0.078 * s, 0.975, 0.158], [0.132 * s, 0.98, 0.122], [0.18 * s, 0.985, 0.05], [0.19 * s, 0.99, -0.03]] as P3[]).sort((p, q) => p[0] - q[0]) })),
  ],
};
