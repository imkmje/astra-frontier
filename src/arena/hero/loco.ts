/** 로코: 궤도 기관사. 줄무늬 기관사 모자와 흰 콧수염, 그을린 가죽 앞치마와 멜빵, 가슴의 압력계, 등에 진 구리 보일러와 굴뚝·기적, 달군 석탄 삽 */
import * as THREE from 'three';
import { ball, chunk, M, ring, soft, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import { faceOf, RIB } from './face';
import { GRIDA_FACE } from './faceData';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Shape } from './physique';
import type { Doll, Suit } from './stage';
import { hew, hewAt } from './hew';

type P3 = [number, number, number];
/** 체형: 배가 나온 다부진 늙은 일꾼. 굴뚝·기적 자리를 셈할 때도 쓴다 */
export const locoShape: Shape = { clavicle: [1.12, 1.08], neck_01: [1, 1.12], pelvis: [1, 1.14, 1.2], spine_01: [1, 1.18, 1.26], spine_02: [1, 1.18, 1.22], spine_03: [1.02, 1.18, 1.12], upperarm: [1, 1.14], lowerarm: [1.02, 1.16], hand: [1.08, 1.12], thigh: [1, 1.12], calf: [1, 1.14], foot: [1.05, 1.1], Head: [1, 0.98] };
/** 김이 나오는 자리 (지은 몸의 좌표): 굴뚝 끝 · 기적 */
const VENT: { stack: P3; whistle: P3; base: P3 } = { stack: [-0.08, 1.8, -0.3], whistle: [0.09, 1.65, -0.2], base: [0, 1.3, 0] };

/** 뚜껑을 떼어 낸 대롱 (sweep 의 양 끝 막음을 뺀다) */
const open = (q: THREE.BufferGeometry, n: number): THREE.BufferGeometry => { const cut = (n - 2) * 6, g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = q.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute((a.array as Float32Array).slice(0, (a.count - cut) * 3), 3)); } return g; };
/** 세모마다 빛깔을 칠한다 (줄무늬) */
const tint = (q: THREE.BufferGeometry, of: (c: THREE.Vector3) => P3): THREE.BufferGeometry => { const g = q.index ? q.toNonIndexed() : q, P = g.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < P.count; i += 3) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(P, i + j)); const k = of(c.multiplyScalar(1 / 3)); for (let j = 0; j < 3; j++) C.set(k, (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };

/** 지은 조각들 (빛깔을 다시 칠하려고 들여다본다) */
const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> }).items;
/** 검댕: 자리마다 다른 얼룩으로 어둡힌다. 아래쪽과 오목한 곳일수록 짙다 */
function grime(q: THREE.BufferGeometry, k: number): void {
  const P = q.attributes.position, C = q.attributes.color; if (!C) return;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.sin(x * 9.1 + y * 6.3 + 1.7) * Math.sin(z * 8.3 - y * 5.1 + 0.4), b = Math.sin(x * 27 + z * 19) * Math.sin(y * 23 + x * 7 + 2), c = Math.sin(x * 71 + y * 83) * Math.sin(z * 67 + y * 31), d = Math.max(0.3, 1 - k * (0.2 + 0.2 * a + 0.12 * b + 0.07 * c + 0.1 * ramp(0.5, 0, y))); C.setXYZ(i, C.getX(i) * d, C.getY(i) * d, C.getZ(i) * d); }
}
/** 로코의 얼굴: 그리다의 얼굴 자료를 베껴 예순 넘은 사내로 고친다 (원본은 건드리지 않는다). 굵은 코, 튀어나온 눈두덩, 눈밑과 볼의 처짐, 넓은 턱, 팔자 주름 */
function oldFace(): typeof GRIDA_FACE {
  const b = Uint8Array.from(atob(GRIDA_FACE.pos), (c) => c.charCodeAt(0)), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, g = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i] * st, y = P[i + 1] * st, z = P[i + 2] * st; const front = ramp(-0.03, 0, z), ax = ramp(0, 0.006, x);
    const nose = g(x, y, z, 0, -0.03, 0.04, 0.02), brow = Math.exp(-(((y - 0.019) / 0.009) ** 2)) * ramp(0.003, 0.02, x) * ramp(0.075, 0.05, x) * front, bag = g(x, y, z, 0.03, -0.017, 0.02, 0.012), jowl = g(x, y, z, 0.046, -0.076, 0.0, 0.03), jaw = ramp(-0.04, -0.085, y) * ramp(-0.13, -0.1, y) * ramp(-0.08, -0.02, z), hollow = g(x, y, z, 0.056, -0.035, -0.005, 0.02);
    const fx = 0.03 - 0.017, fy = -0.072 + 0.038, u = Math.min(1, Math.max(0, ((x - 0.017) * fx + (y + 0.038) * fy) / (fx * fx + fy * fy))), fold = Math.exp(-((Math.hypot(x - 0.017 - fx * u, y + 0.038 - fy * u) / 0.0045) ** 2)) * ramp(0, 0.012, z);
    x = x * (1 + 0.5 * nose + 0.12 * jaw) + (0.007 * jowl - 0.003 * hollow) * ax; y -= 0.002 * nose + 0.0018 * brow + 0.003 * bag + 0.007 * jowl; z += 0.005 * nose + 0.005 * brow + 0.0022 * bag - 0.0032 * fold + 0.003 * jowl;
    P[i] = Math.round(x / st); P[i + 1] = Math.round(y / st); P[i + 2] = Math.round(z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096));
  return { ...GRIDA_FACE, pos: btoa(out) };
}
/** 얼굴 살갗에 세월을 칠한다: 눈밑 그늘, 이마와 미간의 주름, 팔자 주름, 볕에 탄 붉은 기, 까칠한 턱, 검댕 자국 */
function weather(q: THREE.BufferGeometry, at: P3, k: number): void {
  const P = q.attributes.position, C = q.attributes.color, e = (a: number, b: number) => Math.exp(-(a * a) - b * b);
  for (let i = 0; i < P.count; i++) {
    const sx = P.getX(i) / k, x = Math.abs(sx), y = (P.getY(i) - at[1]) / k, z = (P.getZ(i) - at[2]) / k, front = ramp(-0.04, 0, z);
    const fx = 0.013, fy = -0.034, u = Math.min(1, Math.max(0, ((x - 0.017) * fx + (y + 0.038) * fy) / (fx * fx + fy * fy))), fold = Math.exp(-((Math.hypot(x - 0.017 - fx * u, y + 0.038 - fy * u) / 0.004) ** 2));
    let line = 0; for (const [ly, w] of [[0.034, 1], [0.045, 0.8], [0.056, 0.6]]) line = Math.max(line, w * Math.exp(-(((y - ly - 0.004 * Math.cos(x * 40)) / 0.0026) ** 2)) * ramp(0.062, 0.04, x));
    const sock = e((x - 0.03) / 0.022, (y - 0.003) / 0.014), bag = e((x - 0.03) / 0.017, (y + 0.021) / 0.005), frown = Math.exp(-(((x - 0.006) / 0.0025) ** 2)) * ramp(0.008, 0.016, y) * ramp(0.034, 0.026, y), crow = Math.exp(-(((y - 0.001 + (x - 0.055) * 0.5) / 0.003) ** 2)) * ramp(0.048, 0.056, x) * ramp(0.075, 0.064, x);
    const red = e((x - 0.04) / 0.032, (y + 0.03) / 0.028) + 0.8 * e(x / 0.016, (y + 0.03) / 0.018), beard = ramp(-0.05, -0.075, y) * ramp(-0.06, -0.02, z) * 0.22, soot = 0.55 * e((sx - 0.046) / 0.02, (y + 0.028) / 0.016) + 0.45 * e((sx + 0.03) / 0.018, (y - 0.047) / 0.012) + 0.4 * e((sx + 0.05) / 0.014, (y + 0.06) / 0.02) + 0.3 * e((sx - 0.006) / 0.008, (y + 0.012) / 0.012);
    const blotch = 0.9 + 0.1 * Math.sin(sx * 130 + y * 90) * Math.sin(z * 110 + y * 70), dk = front * Math.min(0.75, 0.4 * sock + 0.34 * bag + 0.36 * fold + 0.3 * line + 0.3 * frown + 0.25 * crow + beard + soot), r = front * Math.min(1, red);
    C.setXYZ(i, C.getX(i) * (1 - dk) * blotch, C.getY(i) * (1 - dk) * (1 - 0.16 * r) * blotch, C.getZ(i) * (1 - dk) * (1 - 0.2 * r) * blotch);
  }
}

export function loco(f: Forge, m: Mats): void {
  // 그을린 작업복·가죽·구리 보일러·놋쇠·무쇠·녹슨 어깨판
  const shirt = m({ color: 0x24211f, kind: 'cloth', rough: 0.92, freq: 170, bump: 1.1 }), denim = m({ color: 0x293038, kind: 'cloth', rough: 0.8, freq: 210, bump: 1.2 }), apron = m({ color: 0x402b1d, kind: 'hide', metal: 0.1, rough: 0.74, freq: 85, bump: 1.8 }), strap = m({ color: 0x2a1d15, kind: 'hide', rough: 0.72, freq: 110, bump: 1.4 }), glove = m({ color: 0x4d3623, kind: 'hide', rough: 0.74, freq: 100, bump: 1.6 });
  const copper = m({ color: 0xa05a32, kind: 'steel', metal: 1, rough: 0.5, freq: 40, bump: 2.2 }), brass = m({ color: 0xa9813f, kind: 'steel', metal: 1, rough: 0.48, freq: 60, bump: 1.8 }), iron = m({ color: 0x4a4541, kind: 'steel', metal: 0.85, rough: 0.46, freq: 36, bump: 2 }), dark = m({ color: 0x1d1b1a, kind: 'steel', metal: 0.8, rough: 0.55, freq: 60, bump: 1.2 }), rust = m({ color: 0x8a4a2c, kind: 'stone', metal: 0.5, rough: 0.66, freq: 58, bump: 2.4, crack: { freq: 8, w: 0.016, color: 0x000000, glow: 0, spread: 0.36, dark: 0.5 } }), soot = m({ color: 0x15120f, kind: 'stone', metal: 0.2, rough: 0.95, freq: 50, bump: 1.6 });
  const fire = m({ color: 0xff7a1e, kind: 'glow', glow: 3.4, pulse: 0.3 }), hot = m({ color: 0xffd58a, kind: 'glow', glow: 5, pulse: 0.2 }), ember = m({ color: 0x1a1719, kind: 'stone', rough: 0.5, metal: 0.3, freq: 30, bump: 2, crack: { freq: 11, w: 0.07, color: 0xff6a1e, glow: 2, spread: 0.4, dark: 0.6 } }), edge = m({ color: 0xc8541a, kind: 'stone', rough: 0.5, freq: 26, bump: 1.2, glow: 0.5, crack: { freq: 16, w: 0.2, color: 0xff8a1c, glow: 2.4, spread: 1, dark: 0.35 } });
  const hazard = m({ color: 0xd9a21e, kind: 'stone', metal: 0.3, rough: 0.6, freq: 64, bump: 1.6 }), red = m({ color: 0xa5261c, kind: 'stone', metal: 0.3, rough: 0.55, freq: 64, bump: 1.6 }), dial = m({ color: 0xe9dfc6, kind: 'steel', metal: 0, rough: 0.25, freq: 10, coat: 0.9 }), cap = m({ color: 0xa9afb6, kind: 'cloth', rough: 0.9, freq: 260, bump: 1.1 }), sack = m({ color: 0x77664a, kind: 'cloth', rough: 1, freq: 120, bump: 2.2 }), wood = m({ color: 0x6b4526, kind: 'hide', rough: 0.6, freq: 46, bump: 1.6 }), scarf = m({ color: 0x6a2b24, kind: 'cloth', rough: 0.9, freq: 240, bump: 1.2 });
  const skin = m({ color: 0xa9623f, kind: 'stone', rough: 0.66, freq: 150, bump: 0.9 }), hair = m({ color: 0x847b68, kind: 'steel', metal: 0, rough: 0.8, freq: 140, bump: 0.9 }), lock = m({ color: 0x6f6757, kind: 'steel', metal: 0, rough: 0.7, freq: 140, bump: 0.7 }), eyeW = m({ color: 0xcfcabd, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x5b7f96, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0a0d12, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  f.suit(shirt, shirt, 0.002, (b) => b !== 'Head'); f.suit(denim, denim, 0.008, (b) => /pelvis|thigh|calf/.test(b));
  const K = new Kit(f), g = f.fig, B = K.body, w = B.mean / 0.133, k0 = K.k, F = (p: Array<[number, number]>) => p.map(([a, b]): [number, number] => [a * w, b * k0]);
  const rivet = (b: string, at: P3, mat = brass, r = 0.0075) => f.part(ball(r, r, r * 0.8, 7), mat, b, at);
  /** 불룩한 배 */
  const belly = (s: number, l: number) => 0.04 * Math.exp(-((s / (0.15 * w)) ** 2) - (((l - 0.2 * k0) / (0.13 * k0)) ** 2)) * ramp(0.05 * k0, 0.13 * k0, l);
  /** 몸통 겉의 자리: s 둘레(왼쪽 +) · l 높이 (표준 치수) · off 띄움. bib: 앞치마 위 */
  const on = (s: number, l: number, off = 0, bib = false): P3 => { const t = s * w / B.mean, L = l * k0, r = B.rad(t, L) + off + (bib ? 0.034 + belly(s * w, L) : 0); return B.a.clone().addScaledVector(B.y, L).addScaledVector(B.x, Math.sin(t) * r).addScaledVector(B.z, Math.cos(t) * r).toArray() as P3; }, face = (s: number) => s * w / B.mean;
  // 가슴받이 달린 가죽 앞치마와 허리띠
  f.plate({ on: B, mat: apron, th: 0.012, gap: 0.02, cell: 0.02, trim: { w: 0.009, h: 0.004, mat: strap }, bulge: (s, l) => belly(s, l) + 0.003 * Math.sin(s * 70 + l * 12), out: F([[-0.082, 0.505], [0.082, 0.505], [0.105, 0.41], [0.16, 0.29], [0.175, 0.05], [-0.175, 0.05], [-0.16, 0.29], [-0.105, 0.41]]) });
  K.belt({ mat: strap, l: 0.03, h: 0.062, gap: 0.036, th: 0.016, trim: { w: 0.007, h: 0.004, mat: brass } }); f.part(soft(0.085, 0.07, 0.02, 0.01), brass, 'pelvis', M(on(0, 0.061, 0.056), [0.02, 0, 0])); f.part(soft(0.05, 0.036, 0.024, 0.006), dark, 'pelvis', on(0, 0.061, 0.058));
  // 멜빵: 가슴받이 귀에서 어깨를 넘어 등으로. 놋쇠 죔쇠
  const n = g.at('neck_01');
  for (const s of [1, -1]) { const a = on(s * 0.07, 0.49, 0, true), b = on(s * 0.085, 0.56, 0.016), c = on(s * 0.31, 0.5, 0.014), d = on(s * 0.38, 0.33, 0.012); f.part(sweep([a, b, [s * 0.1, n.y + 0.012, 0.045], [s * 0.1, n.y + 0.005, -0.06], c, d], [[0.022, 0.007], [0.022, 0.007]], { seg: 26, sec: [[1, 1], [-1, 1], [-1, -1], [1, -1]], crease: 0.3, up: [0, 1, 0.3] }), strap, 'spine_03'); f.part(soft(0.056, 0.04, 0.014, 0.006), brass, 'spine_03', M([a[0], a[1] - 0.012, a[2] + 0.008], [-0.1, face(s * 0.07), 0])); rivet('spine_03', [a[0], a[1] - 0.012, a[2] + 0.017], dark, 0.008); }
  // 압력계와 주름 대롱 (오른쪽 가슴), 노랑·검정 빗금판 (왼쪽 배)
  const gp = on(0.04, 0.445, 0.016, true), GX = M(gp, [-0.1, face(0.04), 0], 1.3), ga = (q: THREE.Matrix4) => GX.clone().multiply(q);
  f.part(turn([[0, 0.02], [0.037, 0.02], [0.048, 0.014], [0.05, 0.004], [0.046, 0]], 28).rotateX(PI / 2), brass, 'spine_03', GX); f.part(turn([[0, 0.0235], [0.036, 0.0235], [0.038, 0.02]], 24).rotateX(PI / 2), dial, 'spine_03', GX); f.part(soft(0.004, 0.03, 0.003, 0.001), red, 'spine_03', ga(M([0.006, 0.008, 0.026], [0, 0, -0.7]))); f.part(ball(0.006, 0.006, 0.004, 8), dark, 'spine_03', ga(M([0, 0, 0.026]))); for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; f.part(soft(0.003, 0.007, 0.002, 0.001), dark, 'spine_03', ga(M([Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0.0245], [0, 0, -a]))); }
  f.part(turn([[0.012, -0.03], [0.014, -0.02], [0.014, 0], [0.01, 0.006]], 10), brass, 'spine_03', ga(M([0, -0.052, 0.01])));
  const hose: P3[] = [[gp[0], gp[1] - 0.1, gp[2] + 0.004], on(0.035, 0.33, 0.03, true), on(-0.06, 0.25, 0.034, true), on(-0.15, 0.17, 0.036, true), on(-0.24, 0.16, 0.04), on(-0.32, 0.22, 0.04), on(-0.37, 0.3, 0.03)]; f.part(sweep(hose, Array.from({ length: 49 }, (_, i): [number, number] => (i % 2 ? [0.0155, 0.0155] : [0.012, 0.012])), { seg: 96 }), dark, 'spine_02');
  const hz = on(0.085, 0.235, 0.004, true); f.part(tint(new THREE.BoxGeometry(0.1, 0.07, 0.008, 40, 28, 1), (c) => (Math.floor((c.x + c.y + 1) / 0.024) % 2 ? [1, 1, 1] : [0.08, 0.075, 0.07])), hazard, 'spine_02', M(hz, [0.05, face(0.085), -0.12])); for (const [x, y] of [[-0.042, 0.027], [0.042, 0.027], [-0.042, -0.027], [0.042, -0.027]]) f.part(ball(0.006, 0.006, 0.005, 7), iron, 'spine_02', M(hz, [0.05, face(0.085), -0.12]).multiply(M([x, y, 0.005])));
  // 목수건
  f.part(ring(0.072, 0.027, 30, PI * 2, 8).rotateX(PI / 2).scale(1, 0.8, 1.1), scarf, 'neck_01', M([0, n.y + 0.058, n.z + 0.022], [0.3, 0, 0])); f.part(ball(0.028, 0.024, 0.022, 12), scarf, 'spine_03', [0, n.y + 0.02, n.z + 0.118]); for (const s of [1, -1]) f.part(sweep([[0, n.y + 0.018, n.z + 0.12], [s * 0.022, n.y - 0.008, n.z + 0.134], [s * 0.034, n.y - 0.04, n.z + 0.14]], [[0.014, 0.008], [0.02, 0.007], [0.004, 0.003]], { seg: 10, up: [0, 0, 1] }), scarf, 'spine_03');
  // 얼굴: 볕과 불에 그을린 늙은 얼굴, 흰 머리와 짙은 눈썹, 팔자로 늘어진 흰 콧수염
  const H = g.at('Head'), fk = 1.13, fa: P3 = [0, H.y + 0.108, H.z + 0.088], X = M(fa, [0, 0, 0], fk), fx = (q: THREE.Matrix4) => X.clone().multiply(q), FI = M([0, 0, 0]);
  const fi = f.mark(); faceOf(f, oldFace(), { skin, hair, lock, white: eyeW, iris, pupil }, fa, fk, [0, -0.03, -0.165]); weather(itemsOf(f)[fi].geo, fa, fk);
  f.part(ball(0.013, 0.008, 0.009, 10), hair, 'Head', fx(M([0, -0.05, 0.043])));
  for (const s of [1, -1]) { for (let i = 0; i < 7; i++) { const d = i * 0.003, e = (i % 3) * 0.003; f.part(sweep([[s * 0.003, -0.046 - d, 0.042 - d * 0.4], [s * 0.019, -0.049 - d, 0.041 - d * 0.5], [s * 0.035, -0.058 - d, 0.033 - d], [s * (0.046 + e), -0.076 - d * 1.4, 0.022 - d], [s * (0.049 + e), -0.094 - d * 2, 0.014 - d]], [[0.008, 0.007], [0.014, 0.011], [0.0145, 0.011], [0.0105, 0.008], [0.003, 0.003]], { seg: 16, sec: RIB }), i % 3 === 1 ? lock : hair, 'Head', fx(FI)); }
    f.part(sweep([[s * 0.01, 0.0165, 0.0325], [s * 0.028, 0.0235, 0.031], [s * 0.046, 0.021, 0.024], [s * 0.057, 0.012, 0.013]], [[0.0018, 0.0018], [0.0034, 0.0028], [0.003, 0.0026], [0.001, 0.0012]], { seg: 12, sec: RIB }), hair, 'Head', fx(FI));
    // 구레나룻
    f.part(sweep([[s * 0.074, 0.03, -0.03], [s * 0.076, -0.005, -0.022], [s * 0.071, -0.04, -0.012], [s * 0.062, -0.062, 0]], [[0.007, 0.014], [0.01, 0.019], [0.009, 0.017], [0.003, 0.006]], { seg: 12, sec: RIB, up: [1, 0, 0] }), hair, 'Head', fx(FI)); }
  // 줄무늬 기관사 모자: 띠 위로 부푼 통, 짧은 가죽 챙
  const CX = fx(M([0, 0.052, -0.068], [-0.13, 0, 0])), stripe = (c: THREE.Vector3): P3 => { const a = Math.atan2(c.x, c.z) / (PI * 2) + 1, on2 = Math.floor(a * 60) % 2 === 0, low = c.y < 0.03 ? 0.82 : 1; const dirt = 0.78 + 0.22 * Math.sin(c.x * 61 + c.y * 47) * Math.sin(c.z * 53 + 1); return on2 ? [0.15 * low * dirt, 0.19 * low * dirt, 0.28 * low * dirt] : [0.5 * low * dirt, 0.51 * low * dirt, 0.52 * low * dirt]; };
  f.part(tint(turn([[0.109, -0.012], [0.113, 0], [0.114, 0.03], [0.119, 0.034], [0.134, 0.046], [0.137, 0.06], [0.123, 0.077], [0.075, 0.088], [0, 0.091]], 60, 1.2), stripe), cap, 'Head', CX.clone().multiply(M([0, 0, 0], [0, 0, 0], [0.84, 1, 1]))); f.part(ring(0.1145, 0.004, 60, PI * 2, 6).rotateX(PI / 2).scale(0.84, 1, 1), strap, 'Head', CX.clone().multiply(M([0, 0.03, 0]))); f.part(ball(0.011, 0.006, 0.011, 10), brass, 'Head', CX.clone().multiply(M([0, 0.092, 0])));
  f.part(sweep(Array.from({ length: 13 }, (_, i): P3 => { const a = -1.15 + i / 12 * 2.3; return [Math.sin(a) * 0.107, 0.002 - 0.012 * Math.cos(a) ** 2, Math.cos(a) * 0.13]; }), [[0.003, 0.002], [0.022, 0.003], [0.032, 0.003], [0.022, 0.003], [0.003, 0.002]], { seg: 28, up: [0, 1, 0] }), dark, 'Head', CX);
  // 등: 구리 보일러, 놋쇠 띠와 못, 화구 문, 나팔 굴뚝, 증기 돔, 기적
  const br = 0.108, cz = -B.rad(PI, 0.4 * k0) - br + 0.03, cy = B.a.y + 0.37 * k0, BX = (d: P3, r: P3 = [0, 0, 0]) => M([d[0], cy + d[1], cz + d[2]], r);
  f.part(turn([[0, -0.165], [0.085, -0.16], [br, -0.135], [br, 0.11], [0.095, 0.15], [0.06, 0.172], [0, 0.178]], 30), copper, 'spine_03', BX([0, 0, 0])); for (const y of [-0.12, -0.01, 0.1]) { f.part(ring(br + 0.002, 0.008, 36, PI * 2, 6).rotateX(PI / 2), brass, 'spine_03', BX([0, y, 0])); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * PI * 2; if (Math.cos(a) > 0.55) continue; rivet('spine_03', [Math.sin(a) * (br + 0.009), cy + y, cz + Math.cos(a) * (br + 0.009)], brass, 0.0065); } }
  f.part(turn([[0.03, 0], [0.058, 0.004], [0.062, 0.016], [0.05, 0.024], [0, 0.026]], 22).rotateX(-PI / 2), iron, 'spine_03', BX([0, -0.07, -br + 0.004])); for (let i = -2; i <= 2; i++) f.part(soft(0.011, 0.07 - Math.abs(i) * 0.012, 0.008, 0.003), fire, 'spine_03', BX([i * 0.019, -0.07, -br - 0.022])); f.part(turn([[0.062, 0], [0.07, 0.003], [0.07, 0.01], [0.062, 0.012]], 22).rotateX(-PI / 2), brass, 'spine_03', BX([0, -0.07, -br + 0.008])); f.part(soft(0.02, 0.012, 0.02, 0.004), dark, 'spine_03', BX([0.07, -0.07, -br + 0.03]));
  f.part(turn([[0.05, 0], [0.05, 0.02], [0.04, 0.045], [0.02, 0.058], [0, 0.06]], 18), brass, 'spine_03', BX([0.01, 0.16, 0.0])); f.part(turn([[0.008, 0], [0.008, 0.03], [0.014, 0.034], [0.014, 0.044], [0, 0.048]], 8), dark, 'spine_03', BX([0.01, 0.215, 0]));
  const SR: P3 = [-0.24, 0, 0.26], SX = BX([-0.066, 0.13, -0.02], SR), sh = 0.36; f.part(turn([[0.034, 0], [0.034, sh * 0.52], [0.04, sh * 0.6], [0.062, sh * 0.8], [0.066, sh * 0.88], [0.056, sh], [0.042, sh], [0.036, sh * 0.8]], 22), iron, 'spine_03', SX); f.part(turn([[0.063, sh * 0.8], [0.068, sh * 0.885], [0.057, sh * 1.006], [0.04, sh * 1.006]], 18), soot, 'spine_03', SX); f.part(turn([[0, sh * 0.84], [0.04, sh * 0.85]], 14), fire, 'spine_03', SX); for (const q of [0.1, 0.5]) f.part(turn([[0.035, sh * q], [0.04, sh * q + 0.004], [0.04, sh * q + 0.018], [0.035, sh * q + 0.022]], 18), brass, 'spine_03', SX);
  VENT.stack = new THREE.Vector3(0, sh, 0).applyMatrix4(SX).toArray() as P3; VENT.base = g.at('spine_03').toArray() as P3;
  const WX = BX([0.088, 0.12, 0.01], [-0.08, 0, -0.1]); f.part(turn([[0.009, 0], [0.009, 0.15]], 8), copper, 'spine_03', WX); f.part(turn([[0.012, 0.15], [0.02, 0.158], [0.02, 0.215], [0.014, 0.222], [0.005, 0.24], [0, 0.243]], 14), brass, 'spine_03', WX); f.part(soft(0.03, 0.008, 0.012, 0.002), dark, 'spine_03', WX.clone().multiply(M([0, 0.175, 0.016]))); f.part(sweep([[0.018, 0.2, 0], [0.05, 0.215, 0.01], [0.085, 0.2, 0.03]], [[0.004, 0.004], [0.004, 0.004]], { seg: 8 }), dark, 'spine_03', WX); f.part(ball(0.009, 0.009, 0.009, 8), red, 'spine_03', WX.clone().multiply(M([0.085, 0.2, 0.03])));
  VENT.whistle = new THREE.Vector3(0, 0.2, 0.02).applyMatrix4(WX).toArray() as P3;
  // 보일러에서 어깨를 넘어 가슴으로 오는 구리 대롱
  f.part(sweep([[-0.1, cy + 0.06, cz + 0.05], [-0.16, cy + 0.13, cz + 0.12], [-0.17, n.y - 0.0, -0.03], [-0.15, n.y - 0.03, 0.06]], [[0.011, 0.011], [0.011, 0.011]], { seg: 20 }), copper, 'spine_03'); f.part(turn([[0.014, -0.012], [0.018, -0.006], [0.018, 0.006], [0.014, 0.012]], 10).rotateX(PI / 2), brass, 'spine_03', M([-0.15, n.y - 0.03, 0.06], [0.5, 0, 0]));
  // 왼쪽 허리 뒤의 석탄 자루, 오른쪽 허리의 신호등
  const sk = on(0.33, 0.0, 0.07), SK = M([sk[0], sk[1] - 0.07, sk[2]], [0, face(0.33), 0.12]), sa = (q: THREE.Matrix4) => SK.clone().multiply(q); f.part(turn([[0, -0.1], [0.06, -0.095], [0.088, -0.06], [0.094, 0], [0.08, 0.055], [0.062, 0.075], [0.066, 0.092], [0.05, 0.09]], 18).scale(1, 1, 0.78), sack, 'pelvis', SK); f.part(ring(0.062, 0.007, 18, PI * 2, 6).rotateX(PI / 2).scale(1, 1, 0.78), strap, 'pelvis', sa(M([0, 0.075, 0]))); for (let i = 0; i < 6; i++) { const a = i * 1.9; f.part(chunk(0.03 + (i % 3) * 0.006, i + 2), ember, 'pelvis', sa(M([Math.cos(a) * 0.028 * (i ? 1 : 0), 0.088 + (i % 2) * 0.016, Math.sin(a) * 0.02 * (i ? 1 : 0)], [i, i * 2, 0]))); } f.part(sweep([[0, 0.08, 0.04], [0, 0.13, 0.03], [0, 0.17, -0.01]], [[0.012, 0.004], [0.012, 0.004]], { seg: 6, up: [1, 0, 0] }), strap, 'pelvis', SK);
  const lp = on(-0.26, 0.02, 0.05), LX = M([lp[0], lp[1] - 0.1, lp[2]], [0, face(-0.26), 0]), la = (q: THREE.Matrix4) => LX.clone().multiply(q); f.part(turn([[0, 0], [0.034, 0.002], [0.036, 0.012], [0.03, 0.016]], 14), brass, 'pelvis', LX); f.part(turn([[0.026, 0.016], [0.03, 0.04], [0.026, 0.066]], 14), hot, 'pelvis', LX); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6; f.part(soft(0.004, 0.054, 0.004, 0.001), dark, 'pelvis', la(M([Math.cos(a) * 0.031, 0.041, Math.sin(a) * 0.031]))); } f.part(turn([[0.034, 0.066], [0.036, 0.072], [0.02, 0.09], [0.008, 0.094], [0, 0.094]], 14), brass, 'pelvis', LX); f.part(ring(0.02, 0.0035, 14, PI, 5), dark, 'pelvis', la(M([0, 0.094, 0])));
  // 왼쪽 어깨: 붉은 둥근 표지를 단 녹슨 어깨판 (오른쪽 어깨는 삽을 휘두르도록 가죽 덧대만)
  const a = g.at('upperarm_l'); K.shoulder(1, { mat: rust, trim: { w: 0.01, h: 0.004, mat: iron }, size: 1.0, puff: 0.016, step: 0.055, th: 0.016, gap: 0.02 }); const RX = M([a.x + 0.07, a.y + 0.128, a.z + 0.01], [-PI / 2 + 0.04, 0.42, 0]); f.part(turn([[0, 0.008], [0.03, 0.008], [0.056, 0.004], [0.058, 0]], 26).rotateX(PI / 2), red, 'upperarm_l', RX); f.part(ring(0.036, 0.007, 26, PI * 2, 5), dial, 'upperarm_l', RX.clone().multiply(M([0, 0, 0.007]))); for (let i = 0; i < 5; i++) rivet('upperarm_l', [a.x + 0.13, a.y + 0.075 - Math.abs(i - 2) * 0.012, a.z - 0.1 + i * 0.05], iron, 0.009);
  const ar = g.at('upperarm_r'); f.part(ball(0.085, 0.04, 0.09, 18), strap, 'upperarm_r', [ar.x - 0.03, ar.y + 0.05, ar.z]); f.part(ring(0.07, 0.008, 22, PI * 2, 6).rotateY(PI / 2), glove, 'upperarm_r', [ar.x - 0.085, ar.y + 0.005, ar.z]); for (const z of [0.05, 0, -0.05]) rivet('upperarm_r', [ar.x - 0.06, ar.y + 0.082, ar.z + z], brass, 0.008);
  const k = f.mark(), e = g.at('lowerarm_l'), hd = g.at('hand_l'), c = g.at('calf_l');
  // 팔: 걷어 올린 소매, 팔꿈치까지 오는 가죽 장갑
  for (let i = 0; i < 2; i++) { const t = 0.7 + i * 0.09; f.part(ring(0.064 - i * 0.003, 0.016, 22, PI * 2, 7).rotateY(PI / 2), shirt, 'upperarm_l', [a.x + (e.x - a.x) * t, a.y + (e.y - a.y) * t, a.z + (e.z - a.z) * t]); }
  K.forearm({ mat: glove, trim: { w: 0.01, h: 0.004, mat: strap }, full: true, th: 0.015, flare: 0.006 }); for (let i = 0; i < 4; i++) { const q = i / 4 * PI * 2 + 0.4; rivet('lowerarm_l', [e.x + 0.07, e.y + Math.cos(q) * 0.066, e.z + Math.sin(q) * 0.066], brass, 0.007); } f.part(ring(0.05, 0.008, 22, PI * 2, 6).rotateY(PI / 2), strap, 'lowerarm_l', [hd.x - 0.06, hd.y, hd.z]); K.hand({ mat: glove, knuckle: strap, k: 1.12 });
  // 다리: 가죽 무릎받이와 각반, 쇠코 장화
  K.knee({ mat: strap, trim: { w: 0.008, h: 0.003, mat: brass }, r: 0.064 }); K.greave({ mat: apron, trim: { w: 0.008, h: 0.003, mat: strap }, flare: 0.026, th: 0.016, gap: 0.012 }); for (let i = 0; i < 3; i++) { f.part(soft(0.012, 0.022, 0.03, 0.004), brass, 'calf_l', [c.x + 0.074 - i * 0.004, c.y - 0.12 - i * 0.085, 0.0]); } K.boot({ mat: strap, second: iron, sole: soot, k: 1.26 }); f.mirror(k);
  // 석탄 삽: 손잡이 고리, 나무 자루, 쇠 목, 가장자리가 달아오른 넓은 삽날 (삽날의 오목한 쪽이 위)
  const p = gripOf(f), Z = 0.56, S = (d: P3, r?: P3) => M([p[0] + d[0], p[1] + d[1], p[2] + d[2]], r);
  f.part(turn([[0.0185, -0.4], [0.02, -0.1], [0.02, 0.3], [0.023, Z]], 14).rotateX(PI / 2), wood, 'hand_r', p); for (const z of [-0.39, 0.34]) f.part(turn([[0.02, -0.016], [0.027, -0.009], [0.027, 0.009], [0.02, 0.016]], 14).rotateX(PI / 2), brass, 'hand_r', S([0, 0, z]));
  for (const s of [1, -1]) f.part(sweep([[0, 0, -0.39], [s * 0.03, 0, -0.43], [s * 0.056, 0, -0.48], [s * 0.058, 0, -0.52]], [[0.013, 0.013], [0.012, 0.012]], { seg: 10 }), iron, 'hand_r', S([0, 0, 0])); f.part(turn([[0.017, -0.066], [0.019, 0], [0.017, 0.066]], 12).rotateZ(PI / 2), wood, 'hand_r', S([0, 0, -0.522])); for (const s of [1, -1]) f.part(ball(0.021, 0.021, 0.021, 10), iron, 'hand_r', S([s * 0.064, 0, -0.522]));
  f.part(turn([[0.025, 0], [0.027, 0.07], [0.036, 0.13], [0.03, 0.15]], 14).rotateX(PI / 2), iron, 'hand_r', S([0, 0, Z - 0.03])); for (const z of [0.0, 0.05]) rivet('hand_r', [p[0], p[1] + 0.028, p[2] + Z + z], brass, 0.007);
  const U: Array<[number, number]> = [], NU = 9; for (let i = 0; i <= NU; i++) { const q = -1 + 2 * i / NU; U.push([q, -(1 - q ** 4)]); } for (let i = NU; i >= 0; i--) { const q = -1 + 2 * i / NU; U.push([q * 0.94, -(1 - q ** 4) + 0.2 + 0.12 * q * q]); }
  f.part(open(sweep([[0, 0.012, Z + 0.08], [0, 0.014, Z + 0.14], [0, 0.012, Z + 0.24], [0, 0.006, Z + 0.36], [0, 0, Z + 0.47]], [[0.036, 0.034], [0.12, 0.058], [0.135, 0.056], [0.138, 0.044], [0.132, 0.024]], { seg: 22, sec: U, up: [0, 1, 0], crease: 0.6 }), U.length), iron, 'hand_r', S([0, 0, 0]));
  f.part(sweep([[-0.13, 0.0, Z + 0.47], [-0.07, -0.02, Z + 0.474], [0, -0.024, Z + 0.476], [0.07, -0.02, Z + 0.474], [0.13, 0.0, Z + 0.47]], [[0.005, 0.01], [0.006, 0.012], [0.005, 0.01]], { seg: 20, up: [0, 0, 1] }), edge, 'hand_r', S([0, 0, 0])); f.part(sweep([[0, -0.02, Z + 0.1], [0, -0.046, Z + 0.2], [0, -0.03, Z + 0.4]], [[0.012, 0.01], [0.01, 0.008], [0.003, 0.003]], { seg: 10 }), dark, 'hand_r', S([0, 0, 0]));
  // 삽날에 얹힌 불씨 석탄 몇 덩이
  for (let i = 0; i < 4; i++) f.part(chunk(0.026 + (i % 2) * 0.008, i + 7), ember, 'hand_r', S([(i - 1.5) * 0.05, -0.012 + (i % 2) * 0.006, Z + 0.26 + (i % 3) * 0.05], [i, i * 1.7, 0]));
  // 검댕과 얼룩: 빛나는 것·얼굴·눈금판을 뺀 모든 조각을 얼룩지게 어둡힌다
  const clean = new Set<THREE.Material>([fire, hot, dial, skin, eyeW, iris, pupil, edge, hair, lock]); for (const it of itemsOf(f)) if (!clean.has(it.mat)) grime(it.geo, it.mat === cap || it.mat === scarf ? 0.5 : 1);
}
const G: P3 = [-0.826, 1.418, -0.058];
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2)), shake = (t: number, f = 47) => Math.sin(t * f) * Math.sin(t * f * 0.37 + 1);
/** 왼손으로 어깨 뒤의 기적 줄을 잡아당긴다 (u: 팔을 올린 정도 · pull: 당긴 정도) */
const cord = (u: number, pull: number): Record<string, P3> => ({ clavicle_l: [0, 0, -0.2 * u], upperarm_l: [(-2.5 + 0.75 * pull) * u, 0, 0.35 * u], lowerarm_l: [(-1.5 - 0.3 * pull) * u, 0, 0] });

// 석탄 투척: 몸을 오른쪽으로 틀어 삽을 낮게 끌었다가, 허리를 풀며 앞 위로 퍼 던지고 삽날을 든 채 버틴다
const coal: Act = { two: 0.85, keys: [[0, 'swordIdle', 0], [0.16, 'hook', 0.1], [0.27, 'hook', 0.26], [0.42, 'swordIdle', 0.3], [1, 'swordIdle', 0.9]], point: (t) => [ramp(0, 0.1, t) * ramp(0.98, 0.7, t), -0.75 + 1.5 * ramp(0.17, 0.3, t), -0.85 * ramp(0.3, 0.16, t)], trail: [[0.16, 0.36]], heat: (t) => 1 + 1.6 * bell(0.28, 0.14, t),
  sway: (t) => ({ up: -0.05 * hump(0, 0.14, 0.18, 0.28, t) + 0.025 * bell(0.31, 0.05, t), pitch: 0.1 * hump(0, 0.14, 0.18, 0.27, t) - 0.07 * hump(0.2, 0.3, 0.5, 0.85, t), fwd: 0.05 * hump(0.18, 0.3, 0.55, 0.9, t) }),
  bend: (t) => { const dip = hump(0, 0.15, 0.18, 0.28, t), fl = hump(0.18, 0.3, 0.55, 0.9, t); return { spine_01: [0.14 * dip - 0.06 * fl, -0.2 * dip + 0.12 * fl, 0], spine_03: [0.2 * dip - 0.14 * fl, -0.45 * dip + 0.3 * fl, 0.08 * dip], Head: [-0.2 * dip - 0.08 * fl, 0.5 * dip - 0.25 * fl, 0] }; } };
// 선로 깔기: 삽을 짧게 들었다가 발 앞 땅에 찍고, 온몸을 실어 앞으로 밀어 낸 채 버틴다
const rail: Act = { whole: true, two: 0.95, keys: [[0, 'chop', 0.2], [0.12, 'chop', 0.32], [0.24, 'chop', 0.55], [0.34, 'chop', 0.6], [0.56, 'swordDash', 0.56], [0.86, 'swordDash', 0.86], [1.2, 'swordIdle', 0]], point: (t) => [ramp(0.02, 0.12, t) * ramp(1.15, 0.85, t), t < 0.16 ? 1.2 : -1.15 + 0.85 * ramp(0.3, 0.56, t), 0], trail: [[0.12, 0.3]], heat: (t) => 1 + 1.4 * hump(0.12, 0.26, 0.6, 1.1, t),
  sway: (t) => ({ pitch: -0.06 * bell(0.1, 0.07, t) + 0.16 * hump(0.16, 0.26, 0.34, 0.5, t) + 0.1 * hump(0.32, 0.56, 0.86, 1.15, t), fwd: 0.2 * hump(0.3, 0.56, 0.86, 1.18, t), up: 0.012 * shake(t, 60) * hump(0.24, 0.26, 0.3, 0.44, t) - 0.03 * hump(0.2, 0.27, 0.86, 1.1, t) }),
  bend: (t) => { const up = bell(0.1, 0.07, t), dn = hump(0.16, 0.26, 0.34, 0.5, t), push = hump(0.32, 0.56, 0.86, 1.15, t); return { spine_01: [-0.08 * up + 0.14 * dn + 0.08 * push, 0, 0], spine_03: [-0.12 * up + 0.2 * dn + 0.12 * push, 0, 0], Head: [-0.2 * up + 0.1 * dn - 0.2 * push, 0, 0] }; } };
// 기적 소리: 삽날을 옆 땅에 짚고, 왼손으로 어깨 뒤의 줄을 움켜쥐어 홱 당긴다. 가슴을 펴고 울리는 내내 몸이 떨리다가 김이 빠지며 풀린다
const whistle: Act = { two: 0, keys: [[0, 'swordIdle', 0], [0.2, 'idle', 0.2], [0.85, 'idle', 0.8], [1.2, 'swordIdle', 0]], point: (t) => [ramp(0.02, 0.2, t) * ramp(1.18, 0.9, t), -1.45, 0], heat: (t) => 1 + 2.2 * hump(0.14, 0.26, 0.8, 1.15, t),
  sway: (t) => ({ pitch: 0.07 * bell(0.12, 0.08, t) - 0.12 * hump(0.16, 0.28, 0.8, 1.1, t), up: -0.03 * bell(0.13, 0.08, t) + 0.02 * bell(0.27, 0.05, t) + shake(t) * 0.007 * hump(0.24, 0.3, 0.75, 0.9, t) }),
  bend: (t) => { const dip = bell(0.12, 0.09, t), u = hump(0, 0.17, 0.85, 1.12, t), pull = ramp(0.19, 0.27, t), open = hump(0.16, 0.28, 0.8, 1.1, t); return { spine_01: [0.08 * dip - 0.1 * open, 0, 0], spine_03: [0.14 * dip - 0.2 * open, 0.1 * open, -0.06 * pull * open], neck_01: [-0.08 * open, 0, 0], Head: [0.1 * dip - 0.2 * open, 0, 0], ...cord(u, pull), aim_r: [0.62 * u, 0.5 * u, 0.35 * u] }; } };
// 폭주 기관차: 곧게 버티고 서서 삽을 하늘로 치켜들고 왼손으로 기적 줄을 힘껏 당긴 뒤, 삽을 앞으로 내리그어 출발을 알리고 그대로 가리킨 채 버틴다
const runaway: Act = { two: 0, keys: [[0, 'swordIdle', 0], [0.2, 'idle', 0.3], [0.42, 'idle', 0.48], [1.0, 'idle', 0.8], [1.6, 'swordIdle', 0]], point: (t) => [ramp(0.02, 0.14, t) * ramp(1.55, 1.25, t), 1.5 - 1.46 * ramp(0.27, 0.4, t), 0], trail: [[0.27, 0.43]], heat: (t) => 1.4 + 2.4 * hump(0.1, 0.3, 1, 1.5, t),
  sway: (t) => ({ pitch: -0.1 * hump(0.03, 0.2, 0.27, 0.36, t) + 0.07 * hump(0.28, 0.4, 1, 1.4, t), up: 0.03 * bell(0.22, 0.07, t) - 0.025 * hump(0.3, 0.4, 1, 1.3, t) + shake(t) * 0.008 * hump(0.3, 0.4, 0.9, 1.1, t), fwd: 0.05 * hump(0.28, 0.4, 1, 1.4, t) }),
  bend: (t) => { const up = hump(0.02, 0.2, 0.27, 0.38, t), go = hump(0.27, 0.4, 1, 1.45, t), u = hump(0.02, 0.2, 1.05, 1.4, t), pull = ramp(0.24, 0.33, t); return { spine_01: [-0.08 * up + 0.05 * go, 0, 0], spine_03: [-0.16 * up + 0.06 * go, 0.2 * go, 0], Head: [-0.24 * up - 0.06 * go, -0.12 * go, 0], upperarm_r: [-1.5 * up - 0.95 * go, 0, -0.3 * up], lowerarm_r: [-0.5 * up - 0.2 * go, 0, 0], ...cord(u, pull) }; } };

/** 귀환 자세 (home.ts): 삽을 세워 짚고 기적을 길게 두 번 울린 뒤, 삽으로 앞을 가리키며 몸을 실어 선로를 타고 떠난다 */
export const locoHome: Partial<Act> = { two: 0, point: (t) => [ramp(0.05, 0.35, t), t < 3.25 ? 1.5 : 1.5 - 1.42 * ramp(3.25, 3.7, t), 0], heat: (t) => 1 + 1.6 * (hump(0.45, 0.6, 1.05, 1.3, t) + hump(2.1, 2.25, 2.7, 2.95, t)) + 2.4 * ramp(3.3, 4.2, t),
  sway: (t) => ({ up: shake(t) * 0.006 * (hump(0.5, 0.6, 1, 1.15, t) + hump(2.15, 2.25, 2.65, 2.8, t) + ramp(3.6, 4.1, t)), pitch: -0.1 * (hump(0.4, 0.6, 1.05, 1.3, t) + hump(2.05, 2.25, 2.7, 2.95, t)) + 0.16 * ramp(3.3, 3.9, t) }),
  bend: (t) => { const a = hump(0.2, 0.45, 1.1, 1.4, t), b = hump(1.85, 2.1, 2.75, 3.05, t), pull = ramp(0.47, 0.56, t) * ramp(1.1, 1, t) + ramp(2.12, 2.21, t) * ramp(2.75, 2.65, t), open = hump(0.4, 0.6, 1.05, 1.3, t) + hump(2.05, 2.25, 2.7, 2.95, t); return { spine_03: [-0.18 * open, 0.1 * open, 0], Head: [-0.22 * open, 0, 0], ...cord(Math.min(1, a + b), pull) }; } };

export const locoMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'walk', stride: 2.2, heft: 0.9, lean: 0.05, poise: 0.6, grip: { at: [G[0], G[1], G[2] + 0.3], k: 0.6 }, point: { idle: [0.6, 0.6, -0.1], run: [0.5, 0.75, -0.2] }, gear: steamGear,
  // 걸음: 디딜 때마다 보일러 무게로 내려앉고, 디딘 발 쪽으로 어깨가 넘어간다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.018 * d, bend: { pelvis: [0, 0, 0.04 * s], spine_02: [0.05 * d, -0.09 * s, 0.06 * s], Head: [-0.04 * d, 0.06 * s, -0.05 * s] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.66], b: [G[0], G[1], G[2] + 1.03], color: 0xff9a3c }],
  attacks: [
    // 옆으로 휘두르기: 허리를 감았다가 삽날 등으로 후려친다
    { keys: [[0, 'slashB', 0], [0.24, 'slashB', 0.2], [0.4, 'slashB', 0.4], [0.52, 'slashB', 0.5], [1.05, 'slashBr', 0.95]], hit: 0.285, two: 0.75, trail: [[0.2, 0.46]], heat: (t) => 1 + 1.2 * bell(0.36, 0.12, t), sway: (t) => ({ fwd: 0.05 * hump(0.24, 0.38, 0.5, 0.9, t) }),
      bend: (t) => { const wind = hump(0, 0.2, 0.24, 0.34, t), thru = hump(0.26, 0.4, 0.52, 0.9, t); const dn = hump(0.02, 0.14, 0.3, 0.4, t), end = hump(0.4, 0.56, 0.8, 1.05, t); // 감는 동안 · 거두는 동안 삽과 팔이 얼굴 앞을 지나지 않게 어깨 아래로
        return { spine_03: [0.05 * thru, -0.16 * wind + 0.14 * thru, 0], Head: [0, 0.14 * wind - 0.1 * thru, 0], upperarm_r: [0.38 * dn + 0.22 * end, 0, 0], upperarm_l: [0.25 * dn + 0.3 * end, 0, 0], lowerarm_l: [0.3 * end, 0, 0] }; } },
    // 내리찍기: 머리 위로 들어 온 무게로 찍고, 박힌 삽을 누른 채 반 박자 버틴다
    { keys: [...hew(0, 0.2, 0.34, 0.52), [1.05, 'swordIdle', 0]], hit: 0.34, two: 0.85, point: hewAt(0.2, 0.34, 1), trail: [[0.2, 0.44]], sway: (t) => ({ pitch: -0.05 * bell(0.2, 0.1, t) + 0.13 * hump(0.28, 0.38, 0.52, 0.9, t), up: -0.025 * hump(0.3, 0.38, 0.52, 0.85, t) }), heat: (t) => 1 + 1.2 * bell(0.36, 0.12, t),
      bend: (t) => { const up = bell(0.2, 0.1, t), dn = hump(0.28, 0.38, 0.52, 0.9, t); return { spine_01: [-0.08 * up + 0.1 * dn, 0, 0], spine_03: [-0.1 * up + 0.14 * dn, 0, 0], Head: [-0.16 * up + 0.06 * dn, 0, 0] }; } },
  ],
  casts: { lc_coal: coal, mech_loco: rail, lc_whistle: whistle, ult: runaway },
  // 쓰러짐: 보일러가 꺼진다. 움찔 물러났다가 삽을 짚고 무릎을 꿇어 버티고, 마지막 김을 한 번 토한 뒤 고개가 떨어지며 옆으로 무너진다
  death: { keys: [[0, 'hit', 0.08], [0.18, 'hit', 0.3], [0.78, 'kneel', 0.6], [1.3, 'kneel', 0.8], [2.2, 'kneel', 0.88]], sway: (t) => ({ fwd: -0.08 * bell(0.15, 0.1, t), up: -0.14 * ramp(1.3, 1.8, t) + shake(t, 60) * 0.006 * hump(0.8, 0.9, 1.05, 1.25, t) }), heat: (t) => 0.1 + 1.2 * ramp(0.6, 0.05, t) + 1.6 * bell(1.02, 0.1, t),
    bend: (t) => { const f = ramp(1.28, 1.82, t) ** 2, sag = ramp(0.6, 1.2, t), puff = bell(1.02, 0.1, t); return { pelvis: [0, 0, 1.4 * f + 0.03 * bell(1.9, 0.07, t)], hand_r: [0, 0, -1.4 * f], spine_02: [0.14 * sag - 0.06 * puff, 0, 0.18 * f], spine_03: [0.1 * sag - 0.08 * puff, 0, 0], Head: [0.34 * sag - 0.1 * puff, -0.2 * f, 0.2 * f] }; } },
  clothLooks: [{ color: 0x35241a, kind: 'hide', metal: 0.1, rough: 0.74, freq: 85, bump: 1.8 }],
  cloth: [{ bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.14, stiff: 0.4, wind: 0.3, drop: [0, -1, 0.08], hem: (u) => 1 - 0.1 * Math.abs(u - 0.5) * 2, top: [[-0.15, 0.96, 0.165], [-0.09, 0.955, 0.205], [-0.03, 0.95, 0.22], [0.03, 0.95, 0.22], [0.09, 0.955, 0.205], [0.15, 0.96, 0.165]] }],
};

/* ───────────── 김: 굴뚝에서 늘 옅은 연기가 오르고, 힘을 쓸 때(동작의 heat)는 굵어진다. 기적을 울릴 때는 기적에서 흰 김이 뿜긴다 ───────────── */
const PUFF = new THREE.PlaneGeometry(2, 2);
/** 늘 화면을 보는 둥근 번짐: 가운데가 짙고 가장자리로 갈수록 스러진다 */
const puffMat = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(0x6f6a64) }, a: { value: 0 }, s: { value: 0 } },
  vertexShader: 'varying vec2 k; uniform float s; void main(){ k=position.xy; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying vec2 k; uniform vec3 c; uniform float a,s; void main(){ float r=length(k), n=sin(k.x*5.+s)*sin(k.y*4.3-s*1.7)*.12; float f=smoothstep(1.,.15,r+n); gl_FragColor=vec4(c,a*f*f); }' });
function steamGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const id = fig.id('spine_03'), bone = doll.bones[id], q = locoShape.spine_03!, at0 = fig.at('spine_03'), inv = fig.inv[id];
  // 지은 몸의 자리를 늘인 몸의 뼈 좌표로
  const L = (p: P3) => new THREE.Vector3((p[0] - VENT.base[0]) * q[1], (p[1] - VENT.base[1]) * q[0], (p[2] - VENT.base[2]) * (q[2] ?? q[1])).add(at0).applyMatrix4(inv), dir = (d: P3) => new THREE.Vector3(...d).transformDirection(inv);
  const from = [L(VENT.stack), L(VENT.whistle)], up = dir([0, 1, 0]), back = dir([0, 0.25, -1]), side = dir([0.8, 0.5, -0.3]), box = new THREE.Group(); bone.add(box);
  const N = 14, P = Array.from({ length: N }, () => { const m = new THREE.Mesh(PUFF, puffMat()); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; box.add(m); return { m, age: 9, life: 1, v: new THREE.Vector3(), r: 0.03, k: 0.5 }; });
  let due = 0, due2 = 0, n = 0, seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const emit = (w: 0 | 1, hot: number) => { const p = P[n++ % N]; p.age = 0; p.life = w ? 0.45 : 0.9 + 0.5 * rnd(); p.r = w ? 0.022 : 0.034 + 0.012 * hot; p.k = w ? 0.85 : 0.34 + 0.12 * hot; p.m.position.copy(from[w]); p.v.copy(w ? side : up).multiplyScalar(w ? 1.1 : 0.26 + 0.14 * hot).addScaledVector(back, w ? 0.1 : 0.1).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(w ? 0.22 : 0.07)); const U = (p.m.material as THREE.ShaderMaterial).uniforms; U.c.value.setHex(w || hot > 1.2 ? 0xe8e4dc : 0x77726b); U.s.value = rnd() * 6.3; };
  return (act, t, dead, dt) => {
    const hot = dead >= 0 ? 0 : Math.max(0, (act?.heat?.(t) ?? 1) - 1), blow = dead < 0 && ((act === whistle && t > 0.24 && t < 0.82) || (act === runaway && t > 0.33 && t < 1.0) || (!!act && act.bend === locoHome.bend && ((t > 0.5 && t < 1.08) || (t > 2.15 && t < 2.72)))), last = dead > 0.95 && dead < 1.15;
    due -= dt * (dead >= 0 ? (last ? 14 : 0) : 2.2 + 5 * hot); if (due <= 0) { due = 1; if (dead < 0 || last) emit(0, last ? 2 : hot); } if (blow) { due2 -= dt * 22; if (due2 <= 0) { due2 = 1; emit(1, 2); } }
    for (const p of P) { if (p.age > p.life) { p.m.visible = false; continue; } p.age += dt; const u = Math.min(1, p.age / p.life); p.m.visible = true; p.m.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-dt * 1.6)); p.m.scale.setScalar(p.r * (1.3 + 4.2 * u)); (p.m.material as THREE.ShaderMaterial).uniforms.a.value = p.k * 1.5 * Math.min(1, u * 8) * (1 - u) ** 1.6; }
  };
}
