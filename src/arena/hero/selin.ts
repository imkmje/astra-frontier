/**
 * 셀린: 외계 생명체와 몸을 나눈 생물학자. 헝클어진 짧은 갈색 머리에 엄한 눈, 왼뺨과 목으로 보랏빛 핏줄이 타고 오른다.
 * 검은 갑옷 위로 풍뎅이 껍질 같은 어깨가 보라와 초록으로 번뜩이고, 팔뚝에는 접힌 갑각 칼날이, 등에는 접힌 다리 여섯이 붙어 산다.
 * 칼날 · 등다리 · 볏 · 핏줄 빛은 몸에 굽지 않고 따로 움직인다 (graft). doll.mood.mutate(0~1) 하나로 대변이한 몸이 된다.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pace, type Feel } from './nerve';
import type { Act, Moves } from './actor';
import { ball, M, soft, spike, sweep } from './bits';
import { faceOf } from './face';
import { GRIDA_FACE } from './faceData';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { paint, type Look } from './paint';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const V = () => new THREE.Vector3(), mix = (a: number, b: number, t: number) => a + (b - a) * t, rnd = (i: number) => { const z = Math.sin(i * 91.7 + 3.1) * 4375.5; return z - Math.floor(z); };
/** a 에서 b 까지 차오르고 c 에서 d 까지 빠진다 */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> }).items;

/** 풍뎅이 껍질: 보라 · 푸른빛 · 초록. 겉에 얇은 막이 있어 보는 쪽에 따라 빛깔이 돈다 */
const CHITIN: Look[] = [0x5f4c98, 0x43587f, 0x3a6466].map((color) => ({ color, kind: 'steel', rough: 0.38, metal: 0.5, freq: 60, bump: 1, coat: 0.8 }));
const HORN: Look = { color: 0x463a58, kind: 'hide', rough: 0.45, freq: 60, bump: 1, coat: 0.6 }, VEIN = 0xa45dff, DIM = 0x8f52e8;

/* ───────────── 모양 ───────────── */
/** 껍질 한 장: 뿌리(원점)에서 +y 로 자라 끝이 뾰족하다. 겉은 +z 로 볼록하고 가운데에 등이 선다 */
function shard(w: number, l: number, belly = 0.32, U = 4, N = 5): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= N; j++) { const q = i / U * 2 - 1, v = j / N, hw = w * (0.62 + 0.38 * Math.sin(Math.min(1, v * 1.9) * PI / 2)) * Math.sqrt(Math.max(0, 1 - v ** 3.2)), z = w * belly * (1 - q * q) * (1 - 0.6 * v) + w * 0.12 * Math.max(0, 1 - Math.abs(q) * 5) * (1 - v) + l * 0.1 * Math.sin(v * PI); pos.push(q * hw, v * l, z); const c = mix(0.42, 1.08, ramp(0.05, 0.6, v)) * (1 - 0.35 * Math.abs(q) ** 4); col.push(c, c, c); if (i < U && j < N) { const a = i * (N + 1) + j; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 겉면 자리에 세우는 틀: 겉(밖) · 뻗는 쪽 */
function stand(at: P3, out: P3, tip: P3, lift = 0): THREE.Matrix4 { const z = new THREE.Vector3(...out).normalize(), y = new THREE.Vector3(...tip); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z), m = new THREE.Matrix4().makeBasis(x, y, z); if (lift) m.multiply(new THREE.Matrix4().makeRotationX(lift)); return m.setPosition(...at); }
const HEX: P2[] = Array.from({ length: 6 }, (_, i): P2 => [Math.cos(i / 6 * PI * 2), Math.sin(i / 6 * PI * 2)]);

/** 마흔쯤의 엄한 얼굴: 턱을 조금 각지게, 눈썹뼈를 내리고 볼을 살짝 꺼뜨린다 */
function sternFace(): typeof GRIDA_FACE {
  const b = Uint8Array.from(atob(GRIDA_FACE.pos), (c) => c.charCodeAt(0)), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, g = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((x - cx) / u) ** 2) - (((y - cy) / v) ** 2)), ex = GRIDA_FACE.eye[0];
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i] * st, y = P[i + 1] * st, z = P[i + 2] * st; const f = ramp(-0.05, 0, z), jaw = g(x, y, 0.05, -0.075, 0.02, 0.018) * ramp(-0.09, -0.03, z);
    x *= 1 + 0.008 * jaw; y -= f * (0.001 * g(x, y, ex + 0.002, 0.011, 0.018, 0.007) + 0.0008 * g(x, y, 0.0235, -0.061, 0.009, 0.007)); z += f * (0.0012 * g(x, y, 0.024, 0.02, 0.022, 0.007) + 0.0032 * g(x, y, 0.048, -0.019, 0.014, 0.01) - 0.002 * g(x, y, 0.045, -0.047, 0.013, 0.016) + 0.0014 * g(x, y, 0, -0.088, 0.014, 0.01));
    P[i] = Math.round(x / st); P[i + 1] = Math.round(y / st); P[i + 2] = Math.round(z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return { ...GRIDA_FACE, pos: btoa(out) };
}

/* ───────────── 몸 ───────────── */
export function selin(f: Forge, m: Mats): void {
  const under = m({ color: 0x38353f, kind: 'hide', rough: 0.68, freq: 150, bump: 1.1 }), plate = m({ color: 0x5b5863, kind: 'steel', metal: 0.2, rough: 0.6, freq: 44, bump: 1.1 }), dull = m({ color: 0x484550, kind: 'steel', metal: 0.2, rough: 0.62, freq: 60, bump: 1.2 }), edge = m({ color: 0x8f889b, kind: 'steel', metal: 0.5, rough: 0.42, freq: 70, bump: 1 }), root = m({ color: 0x4a414b, kind: 'hide', rough: 0.55, freq: 90, bump: 1.4 }), horn = m(HORN), shell = CHITIN.map((c) => m(c));
  const glow = m({ color: 0x8d50ff, kind: 'glow', glow: 2 }), vein = m({ color: VEIN, kind: 'glow', glow: 1.7, pulse: 0.3 }), dim = m({ color: DIM, kind: 'glow', glow: 1.5, pulse: 0.3 });
  const skin = m({ color: 0xcf9f84, kind: 'stone', rough: 0.55, freq: 34, bump: 0.12 }), hair = m({ color: 0x2c1f19, kind: 'steel', metal: 0, rough: 0.55, freq: 110, bump: 1.1 }), lock = m({ color: 0x412e23, kind: 'steel', metal: 0, rough: 0.5, freq: 110, bump: 1.1 }), white = m({ color: 0xe0dcd6, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 1 }), iris = m({ color: 0x76825a, kind: 'steel', metal: 0, rough: 0.2, freq: 60, bump: 0.2, coat: 1 }), pupil = m({ color: 0x100c0b, kind: 'steel', metal: 0, rough: 0.4, freq: 20, bump: 0 });
  f.suit(under, under, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, kk = K.k, W = K.body.mean / 0.133, B = K.body, n = g.at('neck_01'), H = g.at('Head'), F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]);
  const T = { w: 0.0045, h: 0.0022, mat: edge }, P = { mat: plate, trim: T };
  /** 축의 겉면 자리와 그 방향 */
  const on = (A: Axis, th: number, l: number, h: number): P3 => { const r = A.rad(th, l) + h; return A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(th) * r).addScaledVector(A.z, Math.cos(th) * r).toArray() as P3; }, off = (A: Axis, th: number): P3 => A.x.clone().multiplyScalar(Math.sin(th)).addScaledVector(A.z, Math.cos(th)).toArray() as P3;
  const line = (pts: P3[], r: number, mat: THREE.Material, bone: string, seg = pts.length * 4) => f.part(sweep(pts, [[r * 0.6, r * 0.6], [r, r], [r * 0.9, r * 0.9], [r * 0.3, r * 0.3]], { seg, sec: HEX }), mat, bone);

  // 가슴: 매끈한 검은 판. 가운데가 갈라지고 갈비를 따라 골이 진다
  const pec = (s: number, l: number) => { const a = Math.abs(s) / W, q = l / kk; return 0.03 * Math.exp(-(((a - 0.08) / 0.062) ** 2) - ((q - 0.435) / 0.07) ** 2); };
  K.chest({ ...P, cell: 0.023, th: 0.011, gap: 0.008, bulge: pec, out: [[0, 0.485], [0.05, 0.5], [0.1, 0.55], [0.13, 0.565], [0.152, 0.52], [0.172, 0.43], [0.215, 0.36], [0.24, 0.3], [0.2, 0.262], [0.1, 0.225], [0, 0.19]], grooves: [{ line: [[0, 0.46], [0.004, 0.36], [0, 0.2]], w: 0.0022, d: 0.005 }, { line: [[0.02, 0.45], [0.06, 0.385], [0.13, 0.36], [0.2, 0.37]], w: 0.0022, d: 0.005, both: true }, { line: [[0.14, 0.55], [0.13, 0.47], [0.16, 0.41]], w: 0.002, d: 0.005, both: true }, { line: [[0.03, 0.235], [0.05, 0.3], [0.1, 0.345]], w: 0.002, d: 0.004, both: true }] });
  // 깃 받침: 어깨에서 가슴 가운데로 모이는 V 자 덧판. 끝에 보랏빛 등이 박혔다
  const yoke: Axis = { ...B, rad: (t, l) => { const a = Math.abs(t) * K.body.mean, q = l / kk; return B.rad(t, l) + pec(a, l) - 0.075 * ramp(0.47, 0.6, q) * ramp(0.24, 0.06, a / W); } };
  f.plate({ on: yoke, mat: dull, th: 0.009, gap: 0.02, bone: 'spine_03', cell: 0.012, trim: T, out: F([[0, 0.43], [0.028, 0.47], [0.082, 0.525], [0.125, 0.56], [0.115, 0.592], [0.05, 0.59], [0, 0.585], [-0.05, 0.59], [-0.115, 0.592], [-0.125, 0.56], [-0.082, 0.525], [-0.028, 0.47]]), grooves: [{ line: F([[0, 0.45], [0, 0.57]]), w: 0.002, d: 0.004 }, { line: F([[0.03, 0.515], [0.1, 0.565]]), w: 0.002, d: 0.004, both: true }] });
  f.part(soft(0.011, 0.03, 0.008, 0.003), glow, 'spine_03', M(on(yoke, 0, 0.462 * kk, 0.031), [-0.12, 0, 0])); for (const s of [1, -1]) f.part(soft(0.024, 0.0055, 0.006, 0.002), glow, 'spine_03', M(on(yoke, s * 0.42, 0.512 * kk, 0.031), [0, s * 0.42, s * 0.75]));
  // 허리: 얇은 배마디 다섯이 겹친다
  K.lames(5, { ...P, cell: 0.024, mat: dull, th: 0.008, gap: 0.017, trim: { w: 0.0035, mat: edge }, from: 0.245, step: 0.04, h: 0.055, w: 0.13 });
  f.plate({ on: B, mat: plate, th: 0.009, gap: 0.011, bone: 'pelvis', cell: 0.02, trim: T, out: F([[-K.back / W, 0.062], [K.back / W, 0.062], [K.back / W, 0.008], [0.3, 0.02], [0.2, 0.012], [0.11, -0.012], [0, -0.042], [-0.11, -0.012], [-0.2, 0.012], [-0.3, 0.02], [-K.back / W, 0.008]]), grooves: [{ line: F([[0.05, -0.02], [0.09, 0.05]]), w: 0.002, d: 0.004, both: true }] });
  for (const s of [1, -1]) f.part(soft(0.02, 0.005, 0.006, 0.002), glow, 'pelvis', M(on(B, s * 0.55, 0.036 * kk, 0.021), [0, s * 0.55, s * 0.2]));

  // 등딱지: 목덜미에서 꼬리뼈까지 여섯 마디가 기와처럼 겹친다. 사이로 보랏빛이 샌다
  for (let i = 5; i >= 0; i--) { const top = 0.6 - i * 0.092, w = [0.105, 0.13, 0.122, 0.1, 0.085, 0.072][i], h = 0.118; f.plate({ on: B, mat: shell[[0, 1, 0, 2, 0, 1][i]], th: 0.011, gap: 0.013 + 0.004 * (5 - i) * 0.4, cell: 0.022, crease: 0.9, trim: { w: 0.004, h: 0.002, mat: horn }, bulge: (s, l) => { const a = Math.abs(s - K.back) / W, v = (top - l / kk) / h; return 0.02 * Math.exp(-((a / 0.02) ** 2)) + 0.016 * ramp(0, 0.9, v) + 0.012 * Math.max(0, 1 - (a / w) ** 2); }, out: ([[0, top], [w * 0.7, top - 0.008], [w, top - 0.05], [w * 0.86, top - h * 0.82], [w * 0.4, top - h * 0.94], [0, top - h * 1.1], [-w * 0.4, top - h * 0.94], [-w * 0.86, top - h * 0.82], [-w, top - 0.05], [-w * 0.7, top - 0.008]] as P2[]).map(([a, b]): P2 => [a * W + K.back, b * kk]) });
    if (i) for (const s of [1, -1]) line([0.1, 0.4, 0.75].map((q) => on(B, PI + s * q * w * W / B.mean, (top - 0.006 * q) * kk, 0.028)), 0.0042, vein, i < 3 ? 'spine_03' : i < 4 ? 'spine_02' : i < 5 ? 'spine_01' : 'pelvis'); }

  // 높은 깃: 층진 판이 턱 밑까지 오르고 앞이 V 로 트였다
  f.part(sweep([[0, n.y - 0.035, n.z - 0.006], [0, n.y + 0.02, n.z + 0.003], [0, H.y - 0.05, H.z - 0.001]], [[0.048, 0.048], [0.051, 0.051], [0.043, 0.045]], { seg: 8, up: [0, 0, 1] }), skin, 'neck_01', undefined, 0.85);
  { const na = f.axis([0, n.y - 0.05, n.z], [0, n.y + 0.12, n.z + 0.012], ['neck_01', 'Head'], [['spine_03', 0], ['neck_01', 0.07]]), Q = PI * 0.08, neck = (r: number, open: number): Axis => ({ ...na, mean: 0.08, rad: (t, l) => r + 0.004 * Math.cos(t) - 0.024 * ramp(-0.02, 0.08, l) - 0.026 * Math.max(0, Math.cos(t)) * ramp(-0.045, 0.05, l) + 0.008 * ramp(0.03, -0.045, l) + open * Math.max(0, l - 0.085) * 0.3 });
    f.plate({ on: neck(0.121, 0.5), mat: dull, th: 0.009, gap: 0, bone: 'spine_03', cell: 0.012, trim: T, out: [[-Q, -0.012], [-0.12, -0.014], [-0.05, -0.03], [0, -0.045], [0.05, -0.03], [0.12, -0.014], [Q, -0.012], [Q, 0.075], [0.15, 0.072], [0.07, 0.062], [0.02, 0.05], [0, 0.044], [-0.02, 0.05], [-0.07, 0.062], [-0.15, 0.072], [-Q, 0.075]] });
    for (const s of [1, -1]) { const o = ([[0.03, 0.016], [0.05, 0.006], [0.16, 0.034], [Q - 0.001, 0.04], [Q - 0.001, 0.128], [0.2, 0.124], [0.12, 0.106], [0.05, 0.072]] as P2[]).map(([a, b]): P2 => [a * s, b]); f.plate({ on: neck(0.114, 0.7), mat: plate, th: 0.0085, gap: 0, bone: 'neck_01', cell: 0.012, trim: T, out: s > 0 ? o : o.reverse(), grooves: [{ line: [[s * 0.075, 0.05], [s * 0.11, 0.092]], w: 0.002, d: 0.004 }, { line: [[s * 0.11, 0.092], [s * 0.2, 0.1]], w: 0.002, d: 0.004 }] });
      const A = neck(0.114, 0.7), bar = (t: number, l: number, w: number, h: number, z: number) => f.part(soft(w, h, 0.006, 0.002), glow, 'neck_01', M(on(A, t, l, 0.0105), [-0.25, t, z])); bar(s * 0.78, 0.066, 0.02, 0.0065, s * 0.35); bar(s * 1.6, 0.09, 0.024, 0.0055, s * 0.05); } f.part(soft(0.0085, 0.024, 0.008, 0.003), glow, 'spine_03', M(on(neck(0.121, 0.5), 0, 0.01, 0.0125), [-0.25, 0, 0])); }

  // 얼굴과 왼쪽 목 · 턱 · 뺨을 타고 오르는 핏줄
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13; faceOf(f, sternFace(), { skin, hair, lock, white, iris, pupil }, E, EK, [0, 0.03, -0.16]); { const L = itemsOf(f); L.splice(L.length - 54, 54); }
  { // 살갗 위에 얹는 빛줄: 얼굴 자료의 가장 가까운 겉점을 찾아 살짝 띄운다
    const L = itemsOf(f).filter((q) => q.mat === skin), geo = L[L.length - 1].geo, A = geo.attributes.position, hug = (p: P3, lift: number): P3 => { let w = 0, x = 0, y = 0, z = 0; const nx = geo.attributes.normal; let ax = 0, ay = 0, az = 0; for (let i = 0; i < A.count; i++) { const d = (A.getX(i) - p[0]) ** 2 + (A.getY(i) - p[1]) ** 2 + (A.getZ(i) - p[2]) ** 2; if (d > 0.0009) continue; const e = Math.exp(-d / 3e-5); w += e; x += A.getX(i) * e; y += A.getY(i) * e; z += A.getZ(i) * e; ax += nx.getX(i) * e; ay += nx.getY(i) * e; az += nx.getZ(i) * e; } if (w < 1e-7) return p; const l = Math.hypot(ax, ay, az) || 1; return [x / w + ax / l * lift, y / w + ay / l * lift, z / w + az / l * lift]; };
    const e = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK], up = (pts: P3[], r: number) => { const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const N = pts.length * 4; f.part(sweep(Array.from({ length: N + 1 }, (_, i) => { const p = C.getPoint(i / N); p.x += 0.0012 * Math.sin(i * 1.9 + r * 900); p.y += 0.0011 * Math.sin(i * 1.3 + 2); return hug(p.toArray() as P3, r * 0.35); }), [[r, r], [r * 0.95, r * 0.95], [r * 0.7, r * 0.7], [r * 0.25, r * 0.25]], { seg: N + 2, sec: HEX }), vein, 'Head'); };
    up([e(0.034, -0.12, -0.045), e(0.045, -0.095, -0.035), e(0.054, -0.07, -0.026), e(0.058, -0.045, -0.02), e(0.055, -0.022, -0.012), e(0.047, -0.008, -0.004)], 0.0027); up([e(0.054, -0.07, -0.026), e(0.047, -0.058, -0.012), e(0.04, -0.043, -0.004), e(0.036, -0.028, 0)], 0.0021); up([e(0.058, -0.045, -0.02), e(0.063, -0.025, -0.032), e(0.066, 0.002, -0.04), e(0.062, 0.02, -0.028)], 0.002); up([e(0.045, -0.095, -0.035), e(0.034, -0.088, -0.016), e(0.026, -0.082, -0.004)], 0.0018); up([e(0.053, -0.02, -0.01), e(0.058, -0.008, -0.016), e(0.054, 0.006, -0.012)], 0.0015);
    for (const [a, b, c] of [[0.052, 0.96, 0.3], [0.05, 0.6, 1], [0.05, 1.35, -0.2]] as const) line([0, 0.35, 0.7, 1].map((q): P3 => { const t = b + 0.16 * Math.sin(q * 5 + c * 4), y = mix(n.y - 0.01, H.y - 0.022, q); return [Math.sin(t) * a, y, n.z + 0.004 + 0.009 * q + Math.cos(t) * a]; }), 0.0024, vein, 'neck_01'); }

  // 머리: 짧고 헝클어진 갈색 머리. 가마에서 흘러 이마로 비스듬히 쏟아지고 귀를 반쯤 덮는다
  { const C0: P3 = [0, E[1] + 0.02 * EK, E[2] - 0.066 * EK], SR: P3 = [0.0815 * EK, 0.095 * EK, 0.102 * EK], d = V(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.32), skull = (phi: number, th: number, lift: number): P3 => { d.set(Math.sin(phi) * Math.sin(th), Math.cos(th), Math.cos(phi) * Math.sin(th)).applyQuaternion(tilt); return [C0[0] + d.x * (SR[0] + lift), C0[1] + d.y * (SR[1] + lift), C0[2] + d.z * (SR[2] + lift)]; };
    const SEC: P2[] = [[1, 0], [0.55, 0.75], [0, 0.9], [-0.55, 0.75], [-1, 0], [0, -0.6]], cap: number[] = [], ci: number[] = [], line2 = (phi: number) => { const c = Math.cos(phi); return c > 0 ? mix(1.6, 1.18, c ** 1.4) : mix(1.6, 1.8, -c); }; // 두피
    for (let i = 0; i <= 40; i++) for (let j = 0; j <= 12; j++) { const phi = i / 40 * PI * 2; cap.push(...skull(phi, j / 12 * line2(phi), 0.0045 * ramp(1, 0.8, j / 12))); if (i < 40 && j < 12) { const a = i * 13 + j; ci.push(a, a + 1, a + 13, a + 1, a + 14, a + 13); } } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); cg.setIndex(ci); cg.computeVertexNormals(); f.part(cg, hair, 'Head');
    let k = 0; for (const [cnt, t0, t1, w, puff] of [[38, 0.72, 0.2, 0.0105, 0.007], [36, 0.36, 0.1, 0.0108, 0.0145], [30, 0.02, -0.14, 0.0105, 0.022]] as const) for (let i = 0; i < cnt; i++, k++) { const phi0 = (i + 0.5 * rnd(k)) / cnt * PI * 2, front = Math.max(0, Math.cos(phi0)), swirl = 0.85 * front + 0.6 * (rnd(k + 40) - 0.4), end = line2(phi0) + t1 + 0.24 * front ** 2 * rnd(k + 7) + 0.18 * (rnd(k + 11) - 0.4), wild = rnd(k + 60) ** 2.2, L = puff * (0.75 + 0.5 * rnd(k + 5));
      f.part(sweep(Array.from({ length: 7 }, (_, j) => { const v = j / 6, phi = phi0 + swirl * v ** 1.5 + 0.05 * Math.sin(v * 6 + k), th = mix(t0, end, v ** 0.92); return skull(phi, th, 0.003 + L * Math.sin(Math.min(1, v * 1.35) * PI * 0.62) + (0.004 + 0.009 * front + 0.016 * wild) * Math.max(0, v - 0.6) * 2.5 * (0.3 + wild) - 0.003 * v); }), [[w * 0.45, 0.0025], [w * 0.95, 0.0052], [w, 0.0058], [w * 0.72, 0.0044], [w * 0.06, 0.0005]], { seg: 8, sec: SEC, up: skull(phi0, 0.8, 0).map((q, a) => q - C0[a]) as P3, crease: 0.9 }), k % 4 === 1 ? lock : hair, 'Head'); }
    // 이마로 흘러내린 몇 가닥
    for (const [x0, x1, y1, r] of [[-0.03, 0.012, 0.034, 0.0052], [-0.018, 0.03, 0.026, 0.0045], [0.0, 0.046, 0.03, 0.0056], [0.018, 0.058, 0.018, 0.004], [-0.042, -0.016, 0.042, 0.0045], [-0.052, -0.046, 0.03, 0.004]] as const) f.part(sweep([[x0 * EK, E[1] + 0.098 * EK, E[2] - 0.028], [mix(x0, x1, 0.4) * EK, E[1] + 0.084 * EK, E[2] + 0.003], [mix(x0, x1, 0.75) * EK, E[1] + 0.06 * EK, E[2] + 0.021 - 3.2 * x1 * x1], [x1 * EK, E[1] + y1 * EK, E[2] + 0.017 - 5.5 * x1 * x1]], [[r, r * 0.6], [r * 1.1, r * 0.6], [r * 0.7, r * 0.45], [r * 0.05, r * 0.05]], { seg: 12, sec: SEC, up: [0, 0.3, 1] }), k++ % 2 ? lock : hair, 'Head'); }

  const mk = f.mark(), el = g.at('lowerarm_l'), wr = g.at('hand_l');
  // 어깨와 위팔: 풍뎅이 껍질이 줄지어 겹치고 뿌리 같은 갑각이 둘레를 감싼다
  { const A = K.arm; let i = 0; for (let r = 5; r >= 0; r--) { const l = 0.018 + r * 0.043, cnt = [5, 6, 6, 5, 5, 4][r]; for (let j = 0; j < cnt; j++, i++) { const th = -PI / 2 + (j - (cnt - 1) / 2) * [0.5, 0.46, 0.46, 0.5, 0.46, 0.44][r] + (r % 2 ? 0.1 : 0), w = [0.034, 0.036, 0.034, 0.03, 0.026, 0.022][r] * (0.92 + 0.2 * rnd(i)), o = off(A, th); f.part(shard(w, w * 2.35, 0.4), shell[(i * 5 + r) % 7 % 3], 'upperarm_l', stand(on(A, th, l, 0.012 + 0.0035 * (5 - r) * 0.5 + 0.012 * Math.exp(-(((l - 0.07) / 0.05) ** 2))), o, [1, o[1] * 0.1 - 0.06, 0], 0.16)); } }
    for (const [a, b, r] of [[-2.95, -2.6, 0.0085], [-0.25, -0.55, 0.0085], [-2.3, -3.0, 0.006], [-0.8, -0.1, 0.006]] as const) f.part(sweep([0, 0.2, 0.45, 0.7, 1].map((q) => on(A, mix(a, b, q) + 0.14 * Math.sin(q * 7 + a), 0.0 + 0.27 * q, 0.012 + 0.008 * Math.sin(q * 5 + r * 300))), [[r * 0.7, r * 0.7], [r * 1.25, r], [r, r], [r * 1.1, r * 0.8], [r * 0.3, r * 0.3]], { seg: 16, sec: HEX }), root, 'upperarm_l'); }
  // 목과 어깨 사이 비탈을 덮는 검은 갑각
  for (const [x, y, z, w, tz] of [[0.075, 1.507, 0.03, 0.04, 0.35], [0.075, 1.512, -0.045, 0.045, -0.2], [0.115, 1.49, 0.065, 0.036, 0.2], [0.115, 1.505, -0.085, 0.05, -0.15], [0.118, 1.518, -0.03, 0.056, 0]] as const) f.part(shard(w, w * 2.1, 0.4), dull, 'clavicle_l', stand([x, y, z], [0.28, 1, z * 6], [1, 0, tz], 0.1));
  K.elbow({ mat: dull, r: 0.046 }); f.part(shard(0.026, 0.05, 0.6), horn, 'lowerarm_l', stand([el.x - 0.012, el.y - 0.002, el.z - 0.044], [0, 0, -1], [1, 0.1, 0], -0.1));
  // 팔뚝: 얇은 판 위로 갑각이 자라나 손등을 덮는다. 칼날의 뿌리가 되는 혹
  K.forearm({ ...P, th: 0.009, gap: 0.005, flare: 0.003, full: true, grooves: [{ line: [[-0.03, 0.05], [0.0, 0.14], [-0.02, 0.24]], w: 0.0045, d: 0.004, mat: vein }] });
  for (let r = 3; r >= 0; r--) for (let j = 0; j < 3; j++) { const th = -PI / 2 + (j - 1) * 0.62 + (r % 2 ? 0.2 : -0.1), l = 0.02 + r * 0.05, o = off(K.fore, th), i = r * 3 + j; f.part(shard(0.023, 0.064, 0.4, 4, 5), shell[(i * 2 + 1) % 3], 'lowerarm_l', stand(on(K.fore, th, l, 0.012), o, [1, 0, 0], 0.17)); }
  f.part(ball(0.03, 0.02, 0.022, 12), horn, 'lowerarm_l', [wr.x - 0.055, wr.y + 0.044, wr.z]); f.part(ball(0.009, 0.007, 0.024, 8), vein, 'lowerarm_l', [wr.x - 0.055, wr.y + 0.06, wr.z]);
  K.hand({ mat: plate, knuckle: dull, k: 0.92 }); for (let i = 0; i < 3; i++) { const z = wr.z - 0.026 + i * 0.026, x = wr.x + 0.05; f.part(spike([[x, wr.y + 0.016, z], [x + 0.04, wr.y + 0.034, z], [x + 0.088, wr.y + 0.022, z * 1.0]], 0.0085, 0.7, 7), horn, 'hand_l'); }
  for (const q of ['index', 'middle', 'ring', 'pinky']) { const a = g.at(`${q}_03_l`); f.part(spike([[a.x + 0.006, a.y + 0.004, a.z], [a.x + 0.024, a.y + 0.004, a.z], [a.x + 0.042, a.y - 0.008, a.z]], 0.0082, 0.8, 5), horn, `${q}_03_l`); }

  // 다리: 얇은 판이 근육을 따라 붙는다
  K.cuisse({ ...P, cell: 0.024, th: 0.009, gap: 0.005, grooves: [{ line: [[-0.06, 0.16], [0.0, 0.24], [-0.03, 0.34]], w: 0.0022, d: 0.004 }] }); K.tasset({ mat: dull, trim: T, n: 2, len: 0.15, at: [0.0, -0.085], w: 0.045, th: 0.008, gap: 0.022 });
  { const A = K.thigh; for (let r = 2; r >= 0; r--) for (let j = 0; j < 3; j++) { const th = -1.35 + (j - 1) * 0.42 + (r % 2 ? 0.18 : 0), o = off(A, th); f.part(shard(0.028, 0.075, 0.35, 4, 5), shell[(r + j) % 3], 'thigh_l', stand(on(A, th, 0.05 + r * 0.05, 0.011), o, [0, -1, 0], 0.13)); } }
  K.knee({ mat: plate, trim: { w: 0, mat: edge }, r: 0.05 }); f.part(shard(0.022, 0.06, 0.6), horn, 'calf_l', stand([g.at('calf_l').x, g.at('calf_l').y - 0.03, 0.079], [0, 0, 1], [0, 1, 0], -0.2)); K.greave({ ...P, cell: 0.022, th: 0.009, gap: 0.006, flare: 0.006, grooves: [{ line: [[0.045, 0.1], [0.035, 0.2], [0.05, 0.32]], w: 0.0045, d: 0.004, mat: dim }] }); K.boot({ mat: dull, second: plate, sole: under, k: 0.96 });
  for (const [a, b] of [[0.55, 0.05], [-0.5, 0.9]] as const) line([0.1, 0.17, 0.24, 0.31, 0.37].map((l, i) => on(K.thigh, a + b * 0.3 * Math.sin(i * 1.9), l * kk, 0.0165)), 0.006, dim, 'thigh_l');
  // 갈비를 따라 도는 흐린 핏줄: 광란과 대변이 때 밝아진다
  const rib = (pts: P2[], bone: string, r = 0.005) => line(pts.map(([a, l]) => on(B, a, l * kk, 0.0225 + pec(a * B.mean, l * kk))), r, dim, bone); rib([[0.32, 0.46], [0.5, 0.4], [0.82, 0.37], [1.1, 0.4]], 'spine_03'); rib([[0.5, 0.4], [0.62, 0.33], [0.55, 0.27]], 'spine_03', 0.0034); rib([[0.72, 0.52], [0.84, 0.46], [0.82, 0.37]], 'spine_03', 0.0034);
  f.mirror(mk);
}

/* ───────────── 따로 움직이는 갑각 ───────────── */
interface Cue {
  /** 칼날을 뽑은 정도 · 등다리를 편 정도 · 핏줄의 번쩍임 (0~1) */
  cut?: (t: number) => number; open?: (t: number) => number; flare?: (t: number) => number;
  /** 대변이한 몸이 되는 정도: 규칙의 값보다 크면 이쪽을 따른다 */ grow?: (t: number) => number;
  /** 고치: 닫힌 정도와 터진 정도 */ husk?: (t: number) => [number, number];
  /** 던지는 홀씨 주머니: [손을 떠나는 때, 나는 시간] */ pod?: P2;
  /** 홀씨가 퍼지는 때와 넓이 · 높이 */ puff?: P3;
}
const CUES = new WeakMap<Act, Cue>(), cue = (a: Act, c: Cue): Act => { CUES.set(a, c); return a; };
const bound = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (!q.attributes.color) q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3)); return q; };
const done = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.setAttribute('bindPos', g.attributes.position.clone()); return g; };
interface Parts { blade: THREE.BufferGeometry; rim: THREE.BufferGeometry; femur: THREE.BufferGeometry; tibia: THREE.BufferGeometry; fin: THREE.BufferGeometry; leaf: THREE.BufferGeometry; seam: THREE.BufferGeometry; pod: THREE.BufferGeometry }
let PARTS: Parts | null = null;
/** 고치의 배부른 옆모습: 높이 0~1 → 반지름 */
const HUSK_R = (u: number) => 0.44 * Math.sin(Math.min(1, 0.2 + u * 0.8) * PI) ** 0.6 + 0.004;
function partsOf(): Parts {
  if (PARTS) return PARTS;
  // 칼날: 원점(손목)에서 +x 로 뻗는 사마귀 낫. 안쪽(-y)이 날이고 톱니가 있다
  const path: P3[] = [[-0.035, 0, 0], [0.06, 0.028, 0], [0.18, 0.042, 0], [0.31, 0.026, 0], [0.42, -0.03, 0], [0.475, -0.085, 0]], EDGE: P2[] = [[0, -1], [0.75, 0.05], [0.6, 0.85], [0, 1], [-0.6, 0.85], [-0.75, 0.05]], teeth: THREE.BufferGeometry[] = [];
  const C = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))); for (let i = 0; i < 6; i++) { const p = C.getPoint(0.24 + i * 0.105); teeth.push(bound(spike([[p.x, p.y - 0.012, 0], [p.x + 0.012, p.y - 0.034, 0], [p.x + 0.03, p.y - 0.052 + i * 0.003, 0]], 0.0085, 0.5, 5))); }
  const blade = done(mergeGeometries([bound(sweep(path, [[0.012, 0.016], [0.0125, 0.026], [0.011, 0.03], [0.009, 0.025], [0.006, 0.015], [0.0006, 0.0008]], { seg: 26, sec: EDGE, crease: 0.55 })), ...teeth])!), rim = done(bound(sweep(path.slice(0, 5).map(([x, y, z]): P3 => [x + 0.004, y + 0.011, z]), [[0.0135, 0.0022], [0.0135, 0.0026], [0.0115, 0.0022], [0.0005, 0.0005]], { seg: 22, sec: HEX })));
  // 등다리: 길이 1, 굵기 1 로 짓고 늘여 쓴다
  const femur = done(mergeGeometries([bound(sweep([[0, -3.6, 0], [0, -0.6, 0.1], [0, 3, 0.35], [0, 7, 0.3], [0, 10, 0]], [[1.1, 1.2], [1.35, 1.45], [1.1, 1.2], [0.85, 0.95], [0.75, 0.8]], { seg: 10, sec: [[1, 0], [0.5, 0.85], [-0.5, 0.85], [-1, 0], [-0.5, -0.85], [0.5, -0.85]], up: [0, 0, 1], crease: 0.6 })), bound(ball(1.05, 0.9, 1.05, 8).translate(0, 10, 0))])!.scale(1, 0.1, 1)), tibia = done(mergeGeometries([bound(sweep([[0, 0, 0], [0, 4, 2.2], [0, 11, 2.0], [0, 18, -2.4]], [[0.75, 0.8], [1, 1.2], [0.65, 0.8], [0.03, 0.03]], { seg: 14, sec: [[1, 0], [0.4, 0.8], [-0.4, 0.8], [-1, 0], [0, -1.1]], up: [0, 0, 1], crease: 0.6 })), ...[5.5, 8, 10.5, 13].map((y, n) => bound(spike([[0, y, 1.5 - n * 0.35], [0, y + 0.5, 0.4 - n * 0.4], [0, y + 1.5, -0.5 - n * 0.4]], 0.4, 0.3, 4)))])!.scale(1, 1 / 18, 1));
  const fin = done(bound(sweep([[0, 0, 0], [0, 0.35, 0.1], [0, 0.72, -0.05], [0, 1, -0.42]], [[0.2, 1], [0.17, 0.8], [0.1, 0.48], [0.01, 0.02]], { seg: 12, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 0, 1], crease: 0.5 })));
  const U = 10, N = 20, pos: number[] = [], col: number[] = [], ix: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= N; j++) { const u = j / N, q = i / U * 2 - 1, a = q * 0.56 * Math.min(1, (1 - u) * 5 + 0.12), r = HUSK_R(u) + 0.03 * (1 - q * q) + 0.007 * Math.abs(Math.sin(u * 26)) * (1 - q * q); pos.push(Math.sin(a) * r, u * 1.42, Math.cos(a) * r); const c = 0.55 + 0.5 * (1 - q * q); col.push(c, c, c); if (i < U && j < N) { const b = i * (N + 1) + j; ix.push(b, b + N + 1, b + 1, b + 1, b + N + 1, b + N + 2); } }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaf.setIndex(ix); leaf.computeVertexNormals(); done(leaf);
  const seam = done(bound(sweep(Array.from({ length: 12 }, (_, i): P3 => [0.014 * Math.sin(i * 1.7), i / 11 * 1.32, HUSK_R(i / 11) + 0.034]), [[0.004, 0.004], [0.0075, 0.006], [0.002, 0.002]], { seg: 24, sec: HEX })));
  const pod = done(mergeGeometries([bound(ball(0.05, 0.062, 0.05, 12)), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, y = 0.8 - i / 8 * 1.6, r = Math.sqrt(1 - y * y * 0.9); return bound(spike([[Math.cos(a) * r * 0.045, y * 0.055, Math.sin(a) * r * 0.045], [Math.cos(a) * r * 0.075, y * 0.08, Math.sin(a) * r * 0.075]], 0.011, 1, 3)); })])!);
  return (PARTS = { blade, rim, femur, tibia, fin, leaf, seam, pod });
}
/** 등다리 세 쌍 (윗마디는 뿌리 안쪽으로도 뻗어 등이 굽어도 떨어져 보이지 않는다): 뿌리(처음 자세) · 접은 방향 둘 · 편 방향 둘 · 길이 둘 */
const LEGS: Array<{ bone: string; at: P3; f0: P3; t0: P3; f1: P3; t1: P3; a: number; b: number }> = [
  { bone: 'spine_03', at: [0.07, 1.435, -0.135], f0: [0.42, 0.72, -0.55], t0: [0.16, -1, -0.32], f1: [0.72, 1, -0.35], t1: [0.8, 0.5, 0.1], a: 0.19, b: 0.3 },
  { bone: 'spine_03', at: [0.085, 1.34, -0.145], f0: [0.62, 0.34, -0.62], t0: [0.1, -1, -0.12], f1: [1, 0.55, -0.5], t1: [1, -0.35, 0.12], a: 0.2, b: 0.31 },
  { bone: 'spine_02', at: [0.075, 1.225, -0.12], f0: [0.62, -0.05, -0.62], t0: [-0.02, -1, 0.02], f1: [1, 0.1, -0.55], t1: [0.7, -0.85, 0.05], a: 0.17, b: 0.27 },
];
/** 대변이 때 돋는 볏과 뿔: 뼈 · 뿌리 · 방향 · 길이 · 너비 */
const FINS: Array<[string, P3, P3, number, number]> = [
  ['spine_03', [0, 1.47, -0.105], [0, 0.95, -0.7], 0.25, 0.07], ['spine_03', [0, 1.375, -0.15], [0, 0.72, -0.9], 0.28, 0.075], ['spine_02', [0, 1.255, -0.135], [0, 0.5, -1], 0.23, 0.065], ['spine_01', [0, 1.13, -0.115], [0, 0.35, -1], 0.17, 0.055], ['pelvis', [0, 1.0, -0.13], [0, 0.1, -1], 0.13, 0.045],
  ['upperarm_l', [0.165, 1.51, -0.075], [0.3, 1, -0.35], 0.2, 0.05], ['upperarm_l', [0.225, 1.505, -0.07], [0.6, 0.9, -0.2], 0.15, 0.04], ['upperarm_r', [-0.165, 1.51, -0.075], [-0.3, 1, -0.35], 0.2, 0.05], ['upperarm_r', [-0.225, 1.505, -0.07], [-0.6, 0.9, -0.2], 0.15, 0.04],
  ['Head', [0.082, 1.745, -0.015], [0.45, 0.5, -0.9], 0.2, 0.034], ['Head', [-0.082, 1.745, -0.015], [-0.45, 0.5, -0.9], 0.2, 0.034], ['Head', [0.0, 1.835, -0.02], [0, 0.55, -0.9], 0.15, 0.04],
];
const MOTES = 26;

function graft(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, group = root.parent ?? root, live = doll.live, G = partsOf(), kill: Array<{ dispose(): void }> = [], own = <T extends { dispose(): void }>(x: T): T => { kill.push(x); return x; };
  live.uRimK.value = 0.12; const rimA = new THREE.Color(0xdcc6dc), rimB = new THREE.Color(0xa050ff); live.uRim.value.copy(rimA);
  const sheen = (x: THREE.Material) => { const p = x as THREE.MeshPhysicalMaterial; if (!p.isMeshPhysicalMaterial) return; if (CHITIN.some((c) => p.color.getHex() === c.color)) { p.iridescence = 0.7; p.iridescenceIOR = 1.65; p.iridescenceThicknessMinimum = 160; p.iridescenceThicknessMaximum = 420; } }, veins: Array<[THREE.MeshStandardMaterial, number, number]> = [];
  for (const x of doll.mesh.material as THREE.Material[]) { sheen(x); const s = x as THREE.MeshStandardMaterial, h = s.emissive?.getHex(); if (h === VEIN) veins.push([s, 1.7, 2.6]); else if (h === DIM) veins.push([s, 1.5, 3]); }
  const horn = own(paint(HORN, live)), shell = CHITIN.map((c) => { const x = own(paint(c, live)); sheen(x); return x; }), lit = own(paint({ color: VEIN, kind: 'glow', glow: 1.4, pulse: 0.3 }, live)); veins.push([lit, 1.3, 2.4]);
  const inst = (g: THREE.BufferGeometry, x: THREE.Material, n: number) => { const o = own(new THREE.InstancedMesh(g, x, n)); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; group.add(o); return o; }, solo = (g: THREE.BufferGeometry, x: THREE.Material, to: THREE.Object3D) => { const o = new THREE.Mesh(g, x); o.frustumCulled = false; o.castShadow = true; to.add(o); return o; };
  const femur = inst(G.femur, shell[0], 6), tibia = inst(G.tibia, horn, 6), fins = inst(G.fin, shell[1], FINS.length);
  // 칼날: 아래팔 뼈의 처음 자세 틀에 단다
  const arms = ([['l', 1], ['r', -1]] as const).map(([s, k]) => { const bone = doll.bones[fig.id(`lowerarm_${s}`)], hold = new THREE.Group(), w = fig.at(`hand_${s}`), hinge = new THREE.Group(); hold.matrixAutoUpdate = false; hold.matrix.copy(fig.inv[fig.id(`lowerarm_${s}`)]); bone.add(hold); hinge.position.set(w.x - k * 0.05, w.y + 0.056, w.z); if (k < 0) hinge.rotation.y = PI; hold.add(hinge); const swing = new THREE.Group(); hinge.add(swing); solo(G.blade, shell[k > 0 ? 0 : 2], swing); solo(G.rim, lit, swing); return { swing, k }; });
  // 고치
  const husk = new THREE.Group(), leaves = Array.from({ length: 8 }, (_, i) => { const o = new THREE.Group(), p = new THREE.Group(); o.rotation.y = i / 8 * PI * 2; o.scale.set(i % 2 ? 1.16 : 1.23, 1.06, i % 2 ? 1.16 : 1.23); solo(G.leaf, shell[i % 3], p); solo(G.seam, lit, p); o.add(p); husk.add(o); return p; }), coreM = own(new THREE.MeshBasicMaterial({ color: 0x9a4dff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })), core = solo(own(new THREE.SphereGeometry(0.4, 18, 12)), coreM, husk); core.castShadow = false; core.position.y = 0.62; core.scale.set(1, 1.7, 1); husk.visible = false; group.add(husk);
  const podM = own(paint({ color: 0x8a5cd0, kind: 'glow', glow: 0.9, pulse: 0.4 }, live)), pod = solo(G.pod, podM, group); pod.visible = false;
  const moteM = own(new THREE.MeshBasicMaterial({ color: 0xa45cff, transparent: true, opacity: 0.9, depthWrite: false })), motes = own(new THREE.InstancedMesh(own(new THREE.OctahedronGeometry(1, 0)), moteM, MOTES)); motes.frustumCulled = false; motes.visible = false; group.add(motes);
  (doll.mesh.material as THREE.Material[])[0].addEventListener('dispose', () => { for (const x of kill) x.dispose(); });

  const legs = LEGS.flatMap((L) => [1, -1].map((s) => ({ L, s, i: fig.id(L.bone), lag: 0, v: 0 }))), finI = FINS.map(([b]) => fig.id(b)), handL = doll.bones[fig.id('middle_01_l')];
  const X = new THREE.Matrix4(), I = new THREE.Matrix4(), p = V(), d = V(), z = V(), x = V(), y = V(), podAt = V(), podTo = V(), fw = V(), was2 = V();
  let cut = 0, cutV = 0, open = 0, openV = 0, flare = 0, m = 0, clock = Math.random() * 9, speed = 0, first = true;
  /** 원점 a 에서 방향 dir 로 길이 len, 굵기 w 인 틀. 앞(+z)은 뒤쪽을 본다 */
  const beam = (o: THREE.Matrix4, a: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, w2 = w) => { y.copy(dir).normalize(); z.set(0, 0.15, -1).addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z); return o.makeBasis(x.multiplyScalar(w), y.multiplyScalar(len), z.multiplyScalar(w2)).setPosition(a); };
  return (act, at, dead, dt) => {
    clock += dt; const h = Math.min(0.05, dt), k = root.scale.x, C = act ? CUES.get(act) : undefined, alive = dead < 0; root.updateMatrixWorld(true); fw.set(0, 0, 1).applyQuaternion(root.quaternion).setY(0).normalize();
    if (h > 0) { d.subVectors(root.position, was2).setY(0); const s = first || d.length() > 1.2 * k ? 0 : d.length() / (h * k); speed += (Math.min(5, s) - speed) * (1 - Math.exp(-h * 9)); } was2.copy(root.position); const run = ramp(0.4, 1.6, speed);
    // 1) 칼날과 등다리는 뻣뻣한 용수철로 튀어나와 살짝 넘쳤다 자리 잡는다
    m = Math.max(alive ? doll.mood.mutate ?? 0 : m * Math.exp(-h * 1.2), C?.grow ? C.grow(at) : 0); const wantCut = !alive ? 0 : Math.max(C?.cut ? C.cut(at) : 0, 0.94 * run * (1 - m), m * 0.86), wantOpen = !alive ? 0.28 * ramp(0.9, 0.2, dead) - 0.12 : Math.max(C?.open ? C.open(at) : 0, 0.62 * m + 0.05 * Math.sin(clock * 1.7) * m, 0.05 + 0.035 * Math.sin(clock * 1.3) + 0.12 * run);
    for (let left = h; left > 1e-5; left -= 0.012) { const s = Math.min(0.012, left); cutV += ((wantCut - cut) * 620 - cutV * 33) * s; cut += cutV * s; openV += ((wantOpen - open) * 300 - openV * 21) * s; open += openV * s; } if (first) { cut = wantCut; open = wantOpen; first = false; }
    const fl = C?.flare ? C.flare(at) : 0; flare += (fl - flare) * (1 - Math.exp(-h * 16)); for (const [a, base, more] of veins) a.emissiveIntensity = (alive ? 1 : Math.max(0.05, 1 - dead * 0.7)) * (base + more * Math.max(m * 0.85, flare));
    live.uRim.value.lerpColors(rimA, rimB, Math.max(m, flare)); live.uRimK.value = 0.12 + 0.2 * m + 0.18 * flare; const melt = live.uMelt.value;
    const hs = C?.husk ? C.husk(at) : null, shut = !!hs && hs[0] > 0.84 && hs[1] < 0.04; doll.mesh.visible = !shut; // 다 닫힌 고치 속의 몸은 그리지 않는다
    // 2) 칼날: 접으면 팔꿈치 쪽으로 눕고 뽑으면 손등 너머로 휘둘러 나온다
    for (const a of arms) { const u = Math.max(-0.05, Math.min(1.12, cut)); a.swing.visible = !shut; a.swing.rotation.z = (1 - u) * 2.92 + 0.1 * u + 0.02 * Math.sin(clock * 2 + a.k); const L = mix(0.72, 1, Math.min(1, u)) * (1 + 0.36 * m); a.swing.scale.set(L, 1 + 0.45 * m, 1 + 0.5 * m); }
    // 3) 등다리
    legs.forEach((g, n) => { const { L, s } = g, pair = n >> 1, o = Math.max(0, open + 0.06 * Math.sin(clock * (2.1 + pair * 0.4) + n * 1.9) * (0.25 + m) + 0.09 * run * Math.sin(clock * 9 + n * 1.1) * (0.3 + m)), big = 1 + 0.42 * m + 0.12 * Math.min(1, open); X.multiplyMatrices(doll.bones[g.i].matrixWorld, fig.inv[g.i]);
      p.set(L.at[0] * s, L.at[1], L.at[2]).applyMatrix4(X); d.set(mix(L.f0[0], L.f1[0], o) * s, mix(L.f0[1], L.f1[1], o), mix(L.f0[2], L.f1[2], o)).transformDirection(X); const a = L.a * big * k, b = L.b * big * k; beam(I, p, d, a, 0.0185 * k * (1 + 0.35 * m)); femur.setMatrixAt(n, I); p.addScaledVector(d, a);
      d.set(mix(L.t0[0], L.t1[0], o) * s, mix(L.t0[1], L.t1[1], o), mix(L.t0[2], L.t1[2], o)).transformDirection(X); beam(I, p, d, b, 0.0175 * k * (1 + 0.35 * m)); tibia.setMatrixAt(n, I); }); femur.instanceMatrix.needsUpdate = tibia.instanceMatrix.needsUpdate = true; femur.visible = tibia.visible = melt < 1.02 && !shut;
    // 4) 볏과 뿔: 대변이한 만큼 자란다. 차례로 돋는다
    fins.visible = m > 0.02 && melt < 1.02 && !shut; if (fins.visible) { FINS.forEach(([, a, dir, len, w], n) => { const u = ramp(0.04 * n, 0.5 + 0.04 * n, m); X.multiplyMatrices(doll.bones[finI[n]].matrixWorld, fig.inv[finI[n]]); p.set(a[0], a[1], a[2]).applyMatrix4(X); d.set(dir[0], dir[1], dir[2]).transformDirection(X); beam(I, p, d, Math.max(1e-4, len * u * k), Math.max(1e-4, w * u * k)); fins.setMatrixAt(n, I); }); fins.instanceMatrix.needsUpdate = true; }
    // 5) 고치
    husk.visible = !!hs && hs[0] > 0.01 && hs[1] < 0.99; if (hs && husk.visible) { const [shut, burst] = hs, out = burst * (2 - burst), beat = 1 + 0.022 * Math.sin(at * 26) * ramp(0.7, 1, shut) * (1 - burst); husk.position.copy(root.position); husk.position.y -= (act?.sway?.(at).up ?? 0) * k; husk.quaternion.copy(root.quaternion); husk.scale.set(k * beat, k, k * beat); leaves.forEach((l, i) => { const s = ramp(0.05 * (i % 4), 0.7 + 0.075 * (i % 4), shut), z0 = Math.max(0.001, ramp(0, 0.35, shut) * (1 - burst ** 3)); l.scale.set(z0, z0 * mix(0.55, 1, s), z0); l.position.set(0, -0.05 + 0.35 * out * (0.5 + rnd(i)), 0.1 * (1 - s) + 0.95 * out); l.rotation.set(1.3 * (1 - s) + 1.9 * out * (0.7 + 0.5 * rnd(i + 4)), 0, 0); }); coreM.opacity = 0.5 * ramp(0.5, 1, shut) * (1 - burst) ** 24 + 0.2 * hump(0, 0.05, 0.06, 0.2, burst); core.scale.setScalar(1 + 0.4 * out).y *= 1.35; }
    // 6) 홀씨 주머니: 왼손에 맺혔다가 떠나 포물선으로 난다
    pod.visible = false; if (C?.pod) { const [go, fly] = C.pod, u = (at - go) / fly; if (u < 0) { podAt.setFromMatrixPosition(handL.matrixWorld); podAt.y -= 0.03 * k; podTo.copy(root.position).addScaledVector(fw, 2.6 * k); const s = ramp(0.03, go * 0.8, at) * k; pod.visible = s > 0.01 * k; pod.position.copy(podAt); pod.scale.setScalar(Math.max(1e-4, s)); } else if (u < 1) { pod.visible = true; pod.position.lerpVectors(podAt, podTo, u); pod.position.y = mix(podAt.y, root.position.y + 0.1 * k, u) + 1.15 * k * 4 * u * (1 - u) * 0.6; pod.scale.setScalar(k * (1.15 - 0.5 * ramp(0.8, 1, u))); } pod.rotation.set(at * 6, at * 4, 0); }
    // 7) 퍼지는 홀씨
    motes.visible = false; if (C?.puff) { const [t0, r, hi] = C.puff, u = (at - t0) / 0.8; if (u > 0 && u < 1) { motes.visible = true; const out = 1 - (1 - u) ** 2.4; for (let i = 0; i < MOTES; i++) { const a = i * 2.4, w = r * (0.35 + 0.65 * rnd(i + 3)) * out; p.set(Math.cos(a) * w, 0.12 + hi * (0.2 + rnd(i)) * Math.sin(Math.min(1, u * 1.2) * PI * 0.7), Math.sin(a) * w).multiplyScalar(k).add(root.position); I.makeScale(1, 1, 1).setPosition(p); const s = k * 0.021 * (0.6 + rnd(i + 9)) * Math.sin(Math.min(1, u * 3) * PI / 2) * (1 - u); I.elements[0] = I.elements[5] = I.elements[10] = Math.max(1e-5, s); motes.setMatrixAt(i, I); } motes.instanceMatrix.needsUpdate = true; } }
  };
}

/* ───────────── 동작 ───────────── */
/** 무릎을 굽혀 낮춘다: 허벅지는 앞으로, 정강이는 뒤로, 발바닥은 땅에 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] }), drop = (a: number) => -0.86 * (1 - Math.cos(a));
/** 때마다의 굽힘을 이어 준다 */
function flow(list: Array<[number, Record<string, P3>]>): (t: number) => Record<string, P3> {
  const names = [...new Set(list.flatMap(([, p]) => Object.keys(p)))], out: Record<string, P3> = {}; for (const n of names) out[n] = [0, 0, 0]; const zero: P3 = [0, 0, 0];
  return (t) => { let i = 0; while (i < list.length - 2 && t >= list[i + 1][0]) i++; const [t0, A] = list[i], [t1, B] = list[i + 1], f = ramp(t0, t1, t); for (const n of names) { const a = A[n] ?? zero, b = B[n] ?? zero, o = out[n]; for (let c = 0; c < 3; c++) o[c] = mix(a[c], b[c], f); } return out; };
}
/** 평타 하나: 오른 칼날을 어깨 뒤로 젖혔다가, 앞발에 체중을 실으며 비스듬히 내리긋는다 */
const CLAW_R = cue({ keys: [[0, 'swordIdle', 0.1], [0.08, 'scratch', 0.2], [0.2, 'scratch', 0.42], [0.36, 'scratch', 0.7], [0.5, 'scratch', 0.84], [0.68, 'scratch', 1.15], [0.95, 'swordIdle', 0.4]], hit: 0.29, trail: [[0.22, 0.42]], sway: (t) => ({ fwd: -0.07 * hump(0, 0.18, 0.2, 0.3, t) + 0.2 * hump(0.2, 0.36, 0.5, 0.92, t), up: -0.02 * hump(0.24, 0.38, 0.5, 0.8, t) }),
  bend: flow([[0, {}], [0.19, { spine_03: [-0.08, -0.22, 0.06], Head: [0, 0.2, 0], upperarm_l: [-0.5, 0, 0.1], lowerarm_l: [-0.5, 0, 0], lowerarm_r: [-0.3, 0, 0] }], [0.36, { spine_01: [-0.12, 0, 0], spine_02: [-0.12, 0.1, 0], spine_03: [-0.1, 0.24, 0], Head: [-0.35, -0.2, 0], upperarm_l: [0.4, 0, 0.35], lowerarm_l: [-0.2, 0, 0], upperarm_r: [-0.25, 0.15, 0], lowerarm_r: [0.1, 0, 0] }], [0.54, { spine_01: [-0.16, 0, 0], spine_02: [-0.16, 0.12, 0], spine_03: [-0.1, 0.28, 0], Head: [-0.35, -0.25, 0], upperarm_l: [0.35, 0, 0.35], upperarm_r: [0, 0.35, 0] }], [0.92, {}]]) }, { cut: (t) => hump(0.02, 0.15, 0.62, 0.9, t), open: (t) => 0.32 * hump(0.02, 0.18, 0.4, 0.8, t), flare: (t) => 0.55 * hump(0.1, 0.3, 0.4, 0.8, t) });
/** 평타 둘: 두 팔을 벌렸다가 왼 칼날로 가로 베고, 이어 오른 칼날이 엇갈려 지나간다 */
const CLAW_L = cue({ keys: [[0, 'swordIdle', 0.4], [0.07, 'hook', 0.08], [0.19, 'hook', 0.2], [0.34, 'hook', 0.29], [0.48, 'hook', 0.38], [0.62, 'hook', 0.46], [0.95, 'swordIdle', 0.7]], hit: 0.32, trail: [[0.21, 0.44]], sway: (t) => ({ fwd: -0.05 * hump(0, 0.17, 0.2, 0.3, t) + 0.17 * hump(0.2, 0.35, 0.48, 0.92, t), yaw: 0.18 * hump(0, 0.18, 0.2, 0.33, t) - 0.2 * hump(0.22, 0.36, 0.45, 0.85, t) }),
  bend: flow([[0, {}], [0.19, { spine_02: [0, 0.14, 0], spine_03: [-0.05, 0.22, -0.05], Head: [0, -0.24, 0], upperarm_l: [0, 0, 0.2] }], [0.34, { spine_02: [-0.08, -0.12, 0], spine_03: [-0.1, -0.2, 0], Head: [-0.25, 0.2, 0], upperarm_l: [0.2, -0.3, 0], upperarm_r: [0, 0, -0.1] }], [0.5, { spine_02: [-0.1, -0.05, 0], spine_03: [-0.1, -0.1, 0], Head: [-0.25, 0.12, 0], upperarm_l: [0.75, -0.25, 0], lowerarm_l: [0.35, 0, 0], upperarm_r: [-0.9, 0.55, 0], lowerarm_r: [-0.35, 0.3, 0] }], [0.92, {}]]) }, { cut: (t) => hump(0.02, 0.15, 0.62, 0.9, t), open: (t) => 0.32 * hump(0.02, 0.18, 0.4, 0.8, t), flare: (t) => 0.55 * hump(0.1, 0.3, 0.4, 0.8, t) });
/** 홀씨 구름: 왼손에 맺힌 주머니를 허리 아래로 젖혔다가 밑에서 위로 던져 올린다 */
const SPORE = cue({ keys: [[0, 'roar', 0], [0.2, 'roar', 0.44], [0.36, 'roar', 0.74], [0.55, 'roar', 0.9], [0.95, 'roar', 1.35]], sway: (t) => ({ fwd: -0.05 * hump(0, 0.18, 0.2, 0.3, t) + 0.11 * hump(0.2, 0.36, 0.5, 0.92, t), yaw: 0.34 * hump(0, 0.18, 0.2, 0.36, t) - 0.12 * hump(0.24, 0.38, 0.5, 0.9, t) }),
  bend: flow([[0, {}], [0.19, { spine_02: [0.04, 0.12, 0], spine_03: [0.02, 0.2, 0], Head: [-0.12, -0.45, 0], upperarm_l: [0.95, 0, 0.1], lowerarm_l: [0.3, 0, 0], upperarm_r: [-0.5, 0, 0], lowerarm_r: [-0.7, 0, 0] }], [0.36, { spine_02: [-0.06, -0.08, 0], spine_03: [-0.08, -0.14, 0], Head: [-0.1, 0.14, 0], upperarm_l: [-0.85, 0, -0.05], lowerarm_l: [-0.05, 0, 0], hand_l: [-0.35, 0, 0], upperarm_r: [0.35, 0, -0.2] }], [0.52, { spine_02: [-0.08, -0.08, 0], spine_03: [-0.1, -0.12, 0], Head: [-0.12, 0.1, 0], upperarm_l: [-0.95, 0, -0.05], lowerarm_l: [-0.1, 0, 0], hand_l: [-0.2, 0, 0], upperarm_r: [0.3, 0, -0.2] }], [0.92, {}]]) }, { pod: [0.34, 0.48], open: (t) => 0.5 * hump(0.05, 0.3, 0.45, 0.9, t), flare: (t) => 0.7 * hump(0.02, 0.22, 0.36, 0.8, t) });
/** 군체: 한 무릎을 꿇고 손바닥을 땅에 댄다. 등다리가 활짝 펴지고 핏줄이 땅으로 흐른다 */
const SWARM = cue({ keys: [[0, 'kneel', 0], [0.14, 'kneel', 0.24], [0.32, 'kneel', 0.66], [0.7, 'kneel', 0.82], [1.15, 'kneel', 1.6]], whole: true,
  bend: flow([[0, {}], [0.16, { spine_03: [-0.1, 0, 0], upperarm_r: [-0.9, 0, -0.25], lowerarm_r: [-0.8, 0, 0], hand_r: [-0.4, 0, 0], Head: [-0.1, 0, 0] }], [0.33, { pelvis: [0.32, 0, 0], thigh_l: [-0.32, 0, 0], thigh_r: [-0.32, 0, 0], spine_01: [0.24, 0, 0.06], spine_02: [0.28, 0, 0.08], spine_03: [0.26, 0.16, 0.08], neck_01: [-0.15, 0, 0], Head: [-0.6, 0, 0], clavicle_r: [0, 0, 0.12], upperarm_r: [-0.5, 0, -0.08], lowerarm_r: [0.05, 0, 0], hand_r: [-1.15, 0, 0], upperarm_l: [0.55, 0, 0.4], lowerarm_l: [-0.2, 0, 0] }], [0.72, { pelvis: [0.32, 0, 0], thigh_l: [-0.32, 0, 0], thigh_r: [-0.32, 0, 0], spine_01: [0.24, 0, 0.06], spine_02: [0.3, 0, 0.08], spine_03: [0.28, 0.16, 0.08], neck_01: [-0.15, 0, 0], Head: [-0.68, 0, 0], clavicle_r: [0, 0, 0.12], upperarm_r: [-0.5, 0, -0.08], lowerarm_r: [0.05, 0, 0], hand_r: [-1.15, 0, 0], upperarm_l: [0.5, 0, 0.45], lowerarm_l: [-0.25, 0, 0] }], [1.12, {}]]) }, { open: (t) => hump(0.16, 0.36, 0.75, 1.1, t), flare: (t) => hump(0.2, 0.36, 0.7, 1.05, t), puff: [0.33, 1.5, 0.35] });
/** 광란: 몸을 움츠렸다가 두 팔을 벌리며 칼날을 튕겨 낸다. 온몸이 팽팽해진다 */
const FRENZY = cue({ keys: [[0, 'swordIdle', 0.2], [0.8, 'swordIdle', 0.9]], sway: (t) => { const a = 0.38 * hump(0, 0.15, 0.17, 0.3, t) + 0.2 * hump(0.2, 0.32, 0.5, 0.78, t); return { up: drop(a) }; },
  bend: (() => { const b = flow([[0, {}], [0.15, { spine_01: [0.14, 0, 0], spine_02: [0.2, 0, 0], spine_03: [0.24, 0, 0], neck_01: [0.1, 0, 0], Head: [0.12, 0, 0], upperarm_l: [-0.75, 0, -0.4], lowerarm_l: [-1.35, -0.5, 0], upperarm_r: [-0.75, 0, 0.4], lowerarm_r: [-1.35, 0.5, 0] }], [0.27, { spine_02: [-0.12, 0, 0], spine_03: [-0.22, 0, 0], neck_01: [0.05, 0, 0], Head: [-0.16, 0, 0], clavicle_l: [0, -0.15, 0.05], clavicle_r: [0, 0.15, -0.05], upperarm_l: [0.35, 0, 0.5], lowerarm_l: [-0.65, 0, 0.15], upperarm_r: [0.35, 0, -0.5], lowerarm_r: [-0.65, 0, -0.15] }], [0.5, { spine_02: [-0.06, 0, 0], spine_03: [-0.12, 0, 0], Head: [0.02, 0, 0], upperarm_l: [0.2, 0, 0.45], lowerarm_l: [-0.75, 0, 0.1], upperarm_r: [0.2, 0, -0.45], lowerarm_r: [-0.75, 0, -0.1] }], [0.78, {}]]); return (t) => ({ ...b(t), ...squat(0.38 * hump(0, 0.15, 0.17, 0.3, t) + 0.2 * hump(0.2, 0.32, 0.5, 0.78, t)) }); })() }, { cut: (t) => hump(0.17, 0.24, 0.62, 0.8, t), open: (t) => 0.85 * hump(0.16, 0.28, 0.45, 0.78, t), flare: (t) => hump(0.14, 0.26, 0.5, 0.8, t), puff: [0.2, 1.0, 0.9] });
/** 대변이가 끝나 고치가 터지는 때(초) */
export const BURST = 1.0;
const crouch = (t: number) => 1.12 * hump(0, 0.36, 0.97, 1.12, t) + 0.42 * hump(1.18, 1.32, 1.4, 1.75, t);
/** 대변이: 몸을 웅크리면 땅에서 솟은 껍질이 닫혀 고치가 되고, 1초에 터지며 두 팔을 벌려 일어선다 */
const MUTATE = cue({ keys: [[0, 'idle', 0], [0.98, 'idle', 0.4], [1.2, 'swordIdle', 0.2], [1.85, 'swordIdle', 0.8]], whole: true, sway: (t) => { const c = crouch(t); return { up: 0.16 * hump(0.98, 1.14, 1.16, 1.34, t) + drop(c), fwd: -0.3 * ramp(0.42, 1.1, c) }; },
  bend: (() => { const b = flow([[0, {}], [0.34, { spine_01: [0.1, 0, 0], spine_02: [0.16, 0, 0], spine_03: [0.26, 0, 0], neck_01: [0.35, 0, 0], Head: [0.45, 0, 0], upperarm_l: [-0.5, 0, -0.35], lowerarm_l: [-1.1, -0.6, 0], upperarm_r: [-0.5, 0, 0.35], lowerarm_r: [-1.1, 0.6, 0] }], [0.94, { spine_01: [0.12, 0, 0], spine_02: [0.18, 0, 0], spine_03: [0.28, 0, 0], neck_01: [0.36, 0, 0], Head: [0.48, 0, 0], upperarm_l: [-0.5, 0, -0.4], lowerarm_l: [-1.25, -0.7, 0], upperarm_r: [-0.5, 0, 0.4], lowerarm_r: [-1.25, 0.7, 0] }], [1.12, { spine_01: [-0.08, 0, 0], spine_02: [-0.2, 0, 0], spine_03: [-0.3, 0, 0], Head: [-0.35, 0, 0], clavicle_l: [0, -0.2, 0.1], clavicle_r: [0, 0.2, -0.1], upperarm_l: [0.15, 0, 1.05], lowerarm_l: [-0.45, 0, 0.35], upperarm_r: [0.15, 0, -1.05], lowerarm_r: [-0.45, 0, -0.35] }], [1.42, { spine_01: [0.05, 0, 0], spine_02: [0.02, 0, 0], spine_03: [-0.04, 0, 0], Head: [-0.12, 0, 0], upperarm_l: [0.1, 0, 0.55], lowerarm_l: [-0.7, 0, 0.1], upperarm_r: [0.1, 0, -0.55], lowerarm_r: [-0.7, 0, -0.1] }], [1.82, {}]]); return (t) => ({ ...b(t), ...squat(crouch(t)) }); })() },
{ husk: (t) => [ramp(0.06, 0.62, t), ramp(BURST - 0.03, BURST + 0.5, t)], grow: (t) => ramp(0.7, 1.12, t), cut: (t) => hump(0.98, 1.08, 1.5, 1.8, t), open: (t) => Math.max(0.1 * ramp(0.3, 0, t), 1.05 * hump(0.98, 1.12, 1.4, 1.8, t)), flare: (t) => hump(0.05, 0.5, 1.4, 1.8, t), puff: [BURST, 2.4, 1.1] });
const DEATH = cue({ keys: [[0, 'death', 0], [2.1, 'death', 2.4]] }, {});

export const selinMoves: Moves = {
  idle: 'swordIdle', calm: 'idle', run: 'sprint', stride: 3.1, attacks: [CLAW_R, CLAW_L], casts: { sel_sporeCloud: SPORE, sel_swarm: SWARM, sel_frenzy: FRENZY, ult: MUTATE }, death: DEATH, lean: 0.12, gear: graft,
  // 달리기: 허리를 낮추고 두 칼날을 뒤로 늘어뜨린 채 길게 내딛는다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), o = GAIT.bend; o.spine_02[1] = 0.07 * s; o.spine_03[1] = 0.09 * s; o.Head[1] = -0.14 * s; o.upperarm_l[0] = 0.5 + 0.16 * s; o.upperarm_r[0] = 0.5 - 0.16 * s; return GAIT; },
  blade: ([['lowerarm_l', 1], ['lowerarm_r', -1]] as const).map(([bone, s]) => ({ bone, a: [s * 0.68, 1.5, -0.066] as P3, b: [s * 1.02, 1.45, -0.066] as P3, color: 0xa866ff })),
};
const GAIT: { up: number; bend: Record<string, P3> } = { up: -0.012, bend: { spine_02: [0.08, 0, 0], spine_03: [0.08, 0, 0], neck_01: [-0.1, 0, 0], Head: [-0.12, 0, 0], upperarm_l: [0.5, 0, 0.26], lowerarm_l: [0.35, 0, 0.1], upperarm_r: [0.5, 0, -0.26], lowerarm_r: [0.35, 0, -0.1] } };

/** 귀환: 손바닥을 들어 홀씨를 부르고, 모여든 벌레들 사이에 웅크려 고치에 든다 */
export const selinHome: Act = cue({ keys: [[0, 'idle', 0], [1.6, 'idle', 1], [2.5, 'kneel', 0.7], [3.4, 'kneel', 0.95], [7, 'kneel', 0.951]], whole: true,
  bend: flow([[0, {}], [0.7, { Head: [0.12, -0.15, 0], upperarm_l: [-0.55, 0, 0.15], lowerarm_l: [-1.0, 0, 0], hand_l: [-0.4, 0, 0] }], [1.5, { Head: [0.18, -0.2, 0], spine_03: [0.05, 0, 0], upperarm_l: [-0.65, 0, 0.12], lowerarm_l: [-1.05, 0, 0], hand_l: [-0.5, 0, 0], upperarm_r: [0.1, 0, -0.2] }], [2.6, { spine_02: [0.2, 0, 0], spine_03: [0.24, 0, 0], neck_01: [0.15, 0, 0], Head: [0.25, 0, 0], upperarm_l: [-0.5, 0, -0.3], lowerarm_l: [-1.1, -0.6, 0], upperarm_r: [-0.5, 0, 0.3], lowerarm_r: [-1.1, 0.6, 0] }], [3.5, { spine_01: [0.2, 0, 0], spine_02: [0.3, 0, 0], spine_03: [0.32, 0, 0], neck_01: [0.25, 0, 0], Head: [0.38, 0, 0], upperarm_l: [-0.5, 0, -0.4], lowerarm_l: [-1.25, -0.7, 0], upperarm_r: [-0.5, 0, 0.4], lowerarm_r: [-1.25, 0.7, 0] }], [7, { spine_01: [0.2, 0, 0], spine_02: [0.3, 0, 0], spine_03: [0.32, 0, 0], neck_01: [0.25, 0, 0], Head: [0.38, 0, 0], upperarm_l: [-0.5, 0, -0.4], lowerarm_l: [-1.25, -0.7, 0], upperarm_r: [-0.5, 0, 0.4], lowerarm_r: [-1.25, 0.7, 0] }]]) },
{ open: (t) => 0.75 * hump(0.3, 1.2, 1.7, 2.8, t), flare: (t) => 0.3 + 0.6 * ramp(0.4, 2.6, t) });

/* ───────────── 군체충 ───────────── */
/** 다 자란 군체충의 크기 (장면 단위, 크기 배율 1 · 영웅은 10~12) */
export const SWARMLING_SIZE = { tall: 1.9, long: 3.1 };
/** 걸음 한 바퀴에 나아가는 거리 (크기 배율 1) */
export const SWARM_STRIDE = 1.64;
export interface Swarmling { root: THREE.Group; /** t 화면 시각 · go 달리는 정도 · bite 무는 흐름 0~1 (0.4 에 문다) · rise 땅에서 솟은 정도 · fall 뒤집혀 죽는 정도 · f 몸의 느낌 */ update(t: number, go?: number, bite?: number, rise?: number, fall?: number, f?: Feel): void; dispose(): void }
let BUG: { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } | null = null, BUGS = 0;
/** 뼈: 0 몸통 · 1 배 · 2 머리 · 3·4 위아래가 아닌 좌우 큰턱 · 5~12 다리 넷 [윗마디, 아랫마디] */
const BONES = 13;
function bugGeo(): NonNullable<typeof BUG> {
  if (BUG) return BUG; const body: THREE.BufferGeometry[] = [], lamp: THREE.BufferGeometry[] = [];
  const put = (to: THREE.BufferGeometry[], g: THREE.BufferGeometry, bone: number, c: number, m?: THREE.Matrix4) => { const q = toCreasedNormals(g.index ? g.toNonIndexed() : g, 0.7); q.deleteAttribute('uv'); if (m) q.applyMatrix4(m); const n = q.attributes.position.count, C = new THREE.Color(c), col = new Float32Array(n * 3), I = new Uint16Array(n * 4), W2 = new Float32Array(n * 4), N = q.attributes.normal, old = q.attributes.color; for (let i = 0; i < n; i++) { const s = (0.8 + 0.25 * N.getY(i)) * (old ? old.getX(i) : 1); col[i * 3] = C.r * s; col[i * 3 + 1] = C.g * s; col[i * 3 + 2] = C.b * s; I[i * 4] = bone; W2[i * 4] = 1; } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W2, 4)); to.push(q); };
  const A = 0x5a4a86, B2 = 0x3f6b86, D = 0x5c5068, E2 = 0x7b6aa0;
  // 몸통(뼈 0): 앞이 높은 방패. 배(뼈 1): 겹친 마디 넷이 위로 말려 오른다
  put(body, ball(0.5, 0.36, 0.62, 12), 0, D); put(body, shard(0.62, 1.15, 0.62, 8, 7), 0, A, stand([0, 0.16, 0.55], [0, 1, 0.15], [0, 0.05, -1], 0.12)); for (const s of [1, -1]) put(body, shard(0.3, 0.8, 0.5, 4, 5), 0, B2, stand([s * 0.34, 0.06, 0.45], [s, 0.6, 0], [s * 0.15, 0, -1], 0.14));
  for (let i = 0; i < 4; i++) { const u = i / 3, z = -0.1 - 0.34 * i, y = 0.04 + 0.2 * u * u, r = 0.42 - 0.085 * i; put(body, ball(r * 0.86, r * 0.72, 0.28, 10), 1, D, M([0, y, z])); put(body, shard(r * 1.05, 0.52 - 0.05 * i, 0.55, 6, 5), 1, i % 2 ? B2 : A, stand([0, y + r * 0.5, z + 0.18], [0, 1, -0.15 - 0.2 * u], [0, 0.18 * u, -1], 0.2)); if (i) for (const s of [1, -1]) put(lamp, ball(0.055, 0.03, 0.09, 6), 1, 0xffffff, M([s * r * 0.86, y + 0.08, z + 0.1])); }
  put(body, spike([[0, 0.36, -1.2], [0, 0.72, -1.62], [0, 1.02, -1.5]], 0.11, 0.8, 8), 1, E2); for (let i = 0; i < 3; i++) put(body, spike([[0, 0.42 + 0.02 * i, -0.02 - 0.34 * i], [0, 0.68, -0.18 - 0.34 * i], [0, 0.78, -0.4 - 0.34 * i]], 0.075, 0.5, 6), i ? 1 : 0, E2);
  // 머리: 납작한 쐐기, 옆으로 벌어지는 큰턱 한 쌍, 이마의 눈 네 개
  put(body, ball(0.32, 0.22, 0.36, 10), 2, D, M([0, 0, 0.2])); put(body, shard(0.36, 0.72, 0.42, 6, 5), 2, A, stand([0, 0.13, -0.08], [0, 1, 0.1], [0, -0.1, 1], 0.08)); for (const s of [1, -1]) { put(lamp, ball(0.055, 0.045, 0.06, 7), 2, 0xffffff, M([s * 0.2, 0.12, 0.42])); put(lamp, ball(0.035, 0.03, 0.04, 6), 2, 0xffffff, M([s * 0.12, 0.17, 0.48])); }
  [1, -1].forEach((s, n) => { put(body, sweep([[0, 0, 0], [s * 0.14, 0, 0.22], [s * 0.1, -0.02, 0.5], [s * -0.1, -0.04, 0.7]], [[0.075, 0.06], [0.085, 0.06], [0.06, 0.045], [0.004, 0.004]], { seg: 9, sec: HEX }), 3 + n, E2); put(body, spike([[s * 0.1, 0, 0.36], [s * 0.0, 0, 0.42]], 0.045, 0.8, 3), 3 + n, E2); });
  // 다리 넷: 윗마디는 밖으로 치솟고 아랫마디는 낫처럼 땅을 찍는다
  for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1, b = 5 + i * 2; put(body, sweep([[0, 0, 0], [s * 0.26, 0.2, 0], [s * 0.56, 0.3, 0]], [[0.09, 0.1], [0.125, 0.12], [0.08, 0.08]], { seg: 6, sec: HEX }), b, A); put(body, sweep([[0, 0, 0], [s * 0.2, -0.14, 0], [s * 0.3, -0.55, 0], [s * 0.22, -1.02, 0]], [[0.085, 0.085], [0.09, 0.1], [0.055, 0.065], [0.006, 0.006]], { seg: 9, sec: HEX, up: [0, 0, 1] }), b + 1, E2); put(lamp, ball(0.05, 0.05, 0.05, 6), b + 1, 0xffffff, M([s * 0.02, 0.04, 0])); }
  return (BUG = { body: mergeGeometries(body)!, glow: mergeGeometries(lamp)! });
}
export function swarmling(tint = 0xb06bff, scale = 1): Swarmling {
  const G = bugGeo(), root = new THREE.Group(), box = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, iridescence: 0.7, iridescenceIOR: 1.6 }), lamp = new THREE.MeshBasicMaterial({ color: tint, toneMapped: false }), seed = ++BUGS * 1.9;
  const bones = Array.from({ length: BONES }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())); box.scale.setScalar(scale); for (const [g, x] of [[G.body, mat], [G.glow, lamp]] as Array<[THREE.BufferGeometry, THREE.Material]>) { const s = new THREE.SkinnedMesh(g, x); s.bind(skel, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = x === mat; box.add(s); } for (const b of bones) box.add(b); root.add(box);
  const p = V(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), set = (i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, par = -1) => { m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one); if (par >= 0) bones[i].matrix.multiplyMatrices(bones[par].matrix, m4); else bones[i].matrix.copy(m4); }; let off = false;
  const update = (t: number, go = 0, bite = 0, rise = 1, fall = 0, { walk = 0, sore = 0, lean = 0, hand = 1, side = 1, flash = 0 }: Feel = {}): void => {
    mat.emissive.setRGB(0.62 * flash, 0.59 * flash, 0.54 * flash);
    // 움츠렸다가 앞다리를 들고 달려들어 문다. 거둘 때는 한 번 되밀린다. 달릴 때는 대각선 두 다리씩 번갈아 딛고, 디딘 발은 땅에 붙어 있다
    const cock = ramp(0, 0.26, bite) * ramp(0.4, 0.3, bite) + 0.22 * ramp(0.7, 0.84, bite) * ramp(1, 0.86, bite), snap = ramp(0.28, 0.4, bite) * ramp(0.86, 0.52, bite), ph = walk * PI * 2, hop = go * Math.abs(Math.sin(ph)) * 0.07, idle = Math.sin(t * 2.3 + seed), low = 1 - rise, dead = fall * fall * (3 - 2 * fall);
    const y = 0.86 + 0.03 * idle * (1 - go) + hop - 0.2 * cock + 0.14 * snap - 0.13 * sore - 2.6 * low + 0.55 * Math.sin(dead * PI) - 0.36 * dead; set(0, 0.1 * hand * snap, y, -0.4 * cock + 0.85 * snap - 0.42 * sore - 0.3 * dead, -0.1 * cock * 2 + 0.24 * snap - 0.34 * sore - 0.08 * go + 0.04 * go * Math.sin(ph * 2) - 0.75 * low, 0.05 * Math.sin(t * 1.7 + seed) * (1 - go) + 0.2 * hand * (snap - cock) + 0.26 * side * sore, 0.05 * go * Math.sin(ph) - 0.12 * lean + 2.85 * side * dead);
    set(1, 0, 0.06, -0.38, 0.12 - 0.35 * cock + 0.2 * snap + 0.3 * sore + 0.05 * idle + 0.07 * go * Math.sin(ph * 2 + 1), 0.1 * Math.sin(t * 3.1 + seed) + 0.08 * go * Math.sin(ph) - 0.3 * lean, 0, 0); set(2, 0, 0.02, 0.6, -0.15 * cock + 0.1 * snap - 0.3 * sore + 0.05 * Math.sin(t * 2.9 + seed), 0.14 * Math.sin(t * 1.3 + seed) * (1 - go) + 0.25 * lean, 0, 0);
    const jaw = 0.12 + 0.07 * Math.sin(t * 5 + seed) + 0.75 * cock - 0.16 * snap; set(3, 0.14, -0.04, 0.42, 0, jaw, 0, 2); set(4, -0.14, -0.04, 0.42, 0, -jaw, 0, 2);
    for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1, fr = i < 2, [st, up] = pace(walk + (i === 0 || i === 3 ? 0 : 0.5)), lead = s === hand ? 1.25 : 0.7, claw = fr ? cock * 0.9 * lead - snap * 0.2 : -cock * 0.2, curl = dead; set(5 + i * 2, s * 0.36, -0.04, fr ? 0.34 : -0.28, 0, s * ((fr ? -0.36 : 0.36) - 1.3 * go * st) * (1 - 0.4 * curl) - s * 0.25 * lead * snap * (fr ? 1 : 0), s * (0.02 - 1.15 * hop + 0.42 * go * up + claw + 0.25 * cock * (fr ? 0 : 1) + 0.55 * curl + 0.6 * low), 0); set(6 + i * 2, s * 0.56, 0.3, 0, 0, 0, s * (-0.08 + 0.32 * go * up + 0.5 * (fr ? cock : 0) - 0.25 * (fr ? snap : 0) - 1.15 * curl), 5 + i * 2); }
    for (const b of bones) b.matrixWorldNeedsUpdate = true;
  };
  update(0); return { root, update, dispose() { if (off) return; off = true; root.removeFromParent(); skel.dispose(); mat.dispose(); lamp.dispose(); } };
}
