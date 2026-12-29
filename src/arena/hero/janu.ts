/** 야누: 두 세계에 한 발씩 걸친 자. 깎은 돌 같은 결정 머리가 세로로 갈라져 그 틈에 별빛이 흐르고, 겹겹이 감은 어두운 천과 긴 겉옷의 틈마다 같은 빛이 샌다. 곁에는 다른 세계의 몸이 자홍빛으로 어긋나 겹쳐 있다 */
import * as THREE from 'three';
import { ball, blade, M, ring, sweep } from './bits';
import { ramp, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

type P3 = [number, number, number];

/* ───────────── 결정 머리 ───────────── */
/** 결정의 마디: [높이, 앞뒤 둘레 배율, 옆 배율, 틈의 반폭]. 아래 끝에서 위 끝까지 */
const GEM: Array<[number, number, number, number]> = [[0, 0.02, 0.02, 0.0015], [0.27, 0.54, 0.5, 0.01], [0.6, 1, 1, 0.022], [0.84, 0.45, 0.46, 0.0125], [1, 0.02, 0.02, 0.002]];
/** 둘레의 모서리 다섯: 앞 이음 · 앞 옆 · 옆 · 뒤 옆 · 뒤 이음 [옆, 앞뒤, 높이 어긋남] */
const RIM: Array<[number, number, number]> = [[0, 1, 0.02], [0.68, 0.7, -0.055], [1, 0.02, 0.035], [0.64, -0.7, -0.04], [0, -0.96, 0.01]];
/** 반쪽 결정(왼쪽)의 점: 마디 i, 모서리 j */
const gemAt = (i: number, j: number, r: number, h: number, open = 1): P3 => { const [y, k, s, g] = GEM[i], [x, z, dy] = RIM[j], w = i === 2 ? 1 : i % 4 ? 0.35 : 0; return [g * open + x * r * s, (y + dy * w) * h, z * r * k]; };
/** 반쪽 결정: 겉면은 납작하게 깎이고, 갈라진 안쪽 벽까지 막힌다 */
function half(r: number, h: number, open = 1): THREE.BufferGeometry {
  const pos: number[] = [], tri = (a: P3, b: P3, c: P3) => pos.push(...a, ...b, ...c), at = (i: number, j: number) => gemAt(i, j, r, h, open);
  for (let i = 0; i < GEM.length - 1; i++) {
    for (let j = 0; j < RIM.length - 1; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1); if ((i < 2) === (j % 2 === 0)) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); } }
    const n = RIM.length - 1, a = at(i, n), b = at(i, 0), c = at(i + 1, n), d = at(i + 1, 0); tri(a, b, d); tri(a, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** 세모의 앞뒤를 뒤집어 거울에 비춘 도형 */
function flip(g: THREE.BufferGeometry): THREE.BufferGeometry { const q = g.clone().scale(-1, 1, 1), P = q.attributes.position; for (let i = 0; i < P.count; i += 3) { const a = [P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)]; P.setXYZ(i + 1, P.getX(i + 2), P.getY(i + 2), P.getZ(i + 2)); P.setXYZ(i + 2, a[0], a[1], a[2]); } q.computeVertexNormals(); return q; }
/** 귀환 연출에서도 같은 결정을 쓴다 (밑이 0, 높이 1) */
export const shellOf = (side: 1 | -1, r: number, h: number): THREE.BufferGeometry => (side > 0 ? half(r, h, 0.6) : flip(half(r, h, 0.6)));
/** 갈라진 면의 테두리(한 바퀴)와 그 면 */
export function seamOf(r: number, h: number): { edge: THREE.BufferGeometry; face: THREE.BufferGeometry } {
  const at = (i: number, j: number): P3 => { const p = gemAt(i, j, r, h, 0); return [0, p[1], p[2]]; }, loop = [...[0, 1, 2, 3, 4].map((i) => at(i, 0)), ...[3, 2, 1, 0].map((i) => at(i, 4))], pos: number[] = [], f: number[] = [];
  for (let i = 1; i < loop.length; i++) { const g = sweep([loop[i - 1], loop[i]], [[r * 0.028, r * 0.028], [r * 0.028, r * 0.028]], { seg: 1, up: [1, 0, 0] }); const G = g.index ? g.toNonIndexed() : g; pos.push(...Array.from(G.attributes.position.array)); }
  for (let i = 0; i < 4; i++) { for (const j of [0, 4]) f.push(...at(i, j), ...at(i + 1, j), 0, h * 0.58, 0); }
  const mk = (p: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }, face = mk(f), n = f.length / 3; face.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 12 === 11 ? 0.06 : 1)), 4)); return { edge: mk(pos), face };
}

/* ───────────── 늘어진 천 ───────────── */
/** 두 값(가로 u · 세로 v)으로 적은 얇은 면을 앞뒤로 짓는다 */
function drape(at: (u: number, v: number) => P3, U: number, V: number): { G: THREE.BufferGeometry; back: THREE.BufferGeometry; line: (f: (k: number) => P2, n: number, out?: number) => P3[] } {
  const pos: number[] = [], ix: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) pos.push(...at(i / U, j / V));
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j; ix.push(a, a + 1, a + V + 1, a + 1, a + V + 2, a + V + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(ix); G.computeVertexNormals(); const back = G.clone(); back.setIndex([...ix].reverse()); back.computeVertexNormals();
  // 면 위의 선: out 만큼 면에서 띄운다
  const line = (f: (k: number) => P2, n: number, out = 0): P3[] => Array.from({ length: n + 1 }, (_, i) => { const [u, v] = f(i / n), p = new THREE.Vector3(...at(u, v)), e = 0.004, a = new THREE.Vector3(...at(u + e, v)).sub(p), b = new THREE.Vector3(...at(u, Math.min(1, v + e))).sub(new THREE.Vector3(...at(u, Math.min(1, v + e) - e))); return p.addScaledVector(b.cross(a).normalize(), out).toArray(); });
  return { G, back, line };
}
/** 구겨진 천 띠의 단면: 겹쳐 접힌 골이 있다 */
const FOLD: P2[] = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * PI * 2, r = 1 + 0.16 * Math.sin(a * 5 + 0.7) + 0.07 * Math.sin(a * 9); return [Math.cos(a) * r, Math.sin(a) * r]; });

export function janu(f: Forge, m: Mats): void {
  const wool = m({ color: 0x303036, kind: 'cloth', rough: 0.88, freq: 230, bump: 1.7 }), wrap = m({ color: 0x403b37, kind: 'cloth', rough: 0.9, freq: 200, bump: 2 }), lining = m({ color: 0x15171c, kind: 'cloth', rough: 0.92, freq: 280, bump: 1.1 }), hide = m({ color: 0x1c1b1f, kind: 'hide', rough: 0.7, freq: 300, bump: 1.2 });
  const stone = m({ color: 0x625c55, kind: 'stone', rough: 0.55, metal: 0.12, freq: 70, bump: 1.6 }), edge = m({ color: 0xb0a698, kind: 'stone', rough: 0.5, metal: 0.25, freq: 90, bump: 0.9 });
  const star = m({ color: 0x0a5a80, kind: 'void', rough: 0.35, freq: 60, bump: 0.6, crack: { freq: 17, w: 0.11, color: 0x2cc4ff, glow: 2.2, spread: 1, dark: 0.7 } }), cyan = m({ color: 0x24b9f2, kind: 'glow', glow: 1.7, pulse: 0.2 }), white = m({ color: 0xd6f8ff, kind: 'glow', glow: 5 }), pink = m({ color: 0xff48c4, kind: 'glow', glow: 1.15, pulse: 0.25, opacity: 0.62 });
  f.suit(lining, lining, 0, (b) => b !== 'Head'); const K = new Kit(f), g = f.fig, w = K.body.mean / 0.133, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * w, b * K.k]), n = g.at('neck_01'), H = g.at('Head'), b = K.back;
  // 머리: 세로로 갈라진 결정. 두 쪽이 서로 조금 어긋나 있다
  const R = 0.156, h = 0.49, o: P3 = [0, H.y - 0.062, H.z + 0.012];
  for (const s of [1, -1] as const) {
    const X = M([o[0], o[1] + (s > 0 ? 0.013 : 0), o[2] + (s > 0 ? 0.005 : -0.003)], [0, s * 0.02, -s * 0.012]), hf = half(R, h), fl = (p: P3): P3 => [p[0] * s, p[1], p[2]];
    f.part(s > 0 ? hf : flip(hf), stone, 'Head', X);
    // 깎인 모서리는 닳아 밝고, 갈라진 앞뒤 가장자리에는 빛이 배어난다
    for (let j = 1; j < 4; j++) for (let i = 0; i < 4; i++) f.part(sweep([fl(gemAt(i, j, R, h)), fl(gemAt(i + 1, j, R, h))], [[0.0026, 0.0026], [0.0026, 0.0026]], { seg: 1, up: [0.3, 0, 1], sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), edge, 'Head', X);
    for (let j = 0; j < 4; j++) f.part(sweep([fl(gemAt(2, j, R, h)), fl(gemAt(2, j + 1, R, h))], [[0.0028, 0.0028], [0.0028, 0.0028]], { seg: 1, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), edge, 'Head', X);
    for (const j of [0, 4]) for (let i = 0; i < 4; i++) f.part(sweep([fl(gemAt(i, j, R, h)), fl(gemAt(i + 1, j, R, h))], [[0.0046, 0.0046], [0.0046, 0.0046]], { seg: 1, up: [1, 0, 0.2] }), cyan, 'Head', X);
  }
  f.part(half(R * 0.93, h * 0.96, -0.6).scale(0.35, 1, 1), star, 'Head', [o[0], o[1] + 0.012, o[2]]); f.part(flip(half(R * 0.93, h * 0.96, -0.6)).scale(0.35, 1, 1), star, 'Head', [o[0], o[1] + 0.012, o[2]]);
  for (const [y, z, r] of [[0.3, 0.5, 0.0035], [0.42, 0.72, 0.005], [0.52, 0.85, 0.0038], [0.63, 0.92, 0.0075], [0.72, 0.7, 0.004], [0.8, 0.5, 0.0045]]) f.part(ball(r, r * 1.5, r, 8), white, 'Head', [o[0] + (y * 37 % 1 - 0.5) * 0.012, o[1] + y * h, o[2] + z * R * 0.97]);
  // 목: 어긋나게 겹쳐 감은 천. 감긴 사이로 빛이 샌다
  for (const [r, y, tilt, ph, th, tall] of [[0.078, 0.1, 0.012, 0.4, 0.02, 0.03], [0.096, 0.066, 0.018, 2.6, 0.024, 0.032], [0.118, 0.032, 0.02, 5.2, 0.028, 0.032], [0.142, -0.004, 0.016, 1.2, 0.03, 0.032]]) {
    const path = Array.from({ length: 27 }, (_, i): P3 => { const a = i / 24 * PI * 2 + ph + 2.2, q = i > 23 ? 0.004 : 0; return [Math.sin(a) * (r + q) * 1.08, n.y + y + tilt * Math.cos(a - ph) - 0.02 * Math.max(0, Math.cos(a)) + 0.004 * Math.sin(a * 3 + ph), n.z + 0.008 + Math.cos(a) * (r + q)]; });
    f.part(sweep(path, [[th, tall], [th * 1.15, tall * 0.86], [th * 0.92, tall * 1.1], [th * 1.1, tall * 0.92], [th, tall]], { seg: 60, sec: FOLD, twist: 1.1, crease: 1.5 }), wrap, y > 0.06 ? 'neck_01' : 'spine_03');
  }
  f.part(ring(0.088, 0.006, 44).rotateX(PI / 2 - 0.1), cyan, 'neck_01', [0, n.y + 0.073, n.z + 0.01]); f.part(ring(0.119, 0.006, 48).rotateX(PI / 2 + 0.12), cyan, 'spine_03', [0, n.y + 0.03, n.z + 0.01]);
  // 어깨 망토 두 겹: 왼쪽에서 오른쪽 가슴으로 비스듬히 여며 감는다
  const mantle = (from: number, turn: number, reach: number, lift: number) => drape((u, v0) => {
    const a = from + u * turn, v = v0 * reach * (1 + 0.1 * Math.sin(a * 2 + 0.6) * (reach < 1 ? 1 : 0)), side = Math.abs(Math.sin(a)), front = Math.max(0, Math.cos(a)), lap = ramp(0.86, 0.95, u);
    const fold = (0.011 * Math.sin(a * 8 + v * 2.2) + 0.005 * Math.sin(a * 17 + 1 - v * 3)) * ramp(0.12, 0.7, v), swag = 0.006 * Math.sin(v * 17 + a * 2) * ramp(0, 0.2, v) * ramp(0.8, 0.5, v);
    const r = 0.1 + 0.27 * Math.pow(v, 0.6) * (0.62 + 0.38 * side) + fold + swag + lift * ramp(0, 0.15, v) + 0.017 * lap, y = n.y + 0.02 + lift - 0.29 * Math.pow(v, 1.5) * (1 - 0.2 * side + 0.25 * Math.max(0, -Math.cos(a)) + 0.35 * ramp(0.7, 1, u) * front);
    return [Math.sin(a) * r * 1.03, y, n.z + 0.004 + Math.cos(a) * r * 0.84];
  }, 84, 16);
  for (const [from, turn, reach, lift] of [[0.5, PI * 2 + 0.25, 1, 0], [-0.75, PI * 2 + 0.55, 0.64, 0.017]]) {
    const c = mantle(from, turn, reach, lift), up = reach < 1; f.part(c.G, up ? wrap : wool, 'spine_03'); f.part(c.back, lining, 'spine_03');
    const hem = c.line((k) => [k, 1], 84), side = [c.line((k) => [0, k], 14), c.line((k) => [1, k], 14)]; f.part(sweep(hem, [[0.005, 0.0062], [0.005, 0.0062]], { seg: 100, sec: [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]] }), up ? wrap : wool, 'spine_03'); for (const e of side) f.part(sweep(e, [[0.0052, 0.0052], [0.0052, 0.0052]], { seg: 16, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), up ? wrap : wool, 'spine_03');
    // 천의 갈라진 틈: 가늘게 벌어진 사이로 별빛이 보이고 가장자리가 도톰하게 말린다
    for (const [u0, v0, u1, wd] of up ? [[0.06, 0.3, 0.17, 0.012], [0.35, 0.42, 0.41, 0.009], [0.64, 0.4, 0.58, 0.01], [0.84, 0.3, 0.92, 0.013]] : [[0.1, 0.5, 0.125, 0.013], [0.3, 0.6, 0.285, 0.01], [0.4, 0.5, 0.415, 0.014], [0.6, 0.52, 0.59, 0.013], [0.76, 0.6, 0.775, 0.01]]) {
      const L = (d: number, out: number): P3[] => c.line((k) => [u0 + (u1 - u0) * k * (1.4 - 0.4 * k) + d * k * wd * 0.62, v0 + (0.985 - v0) * k], 12, out);
      f.part(sweep(L(0, 0.0012), [[0.0008, 0.001], [wd * 0.5, 0.002], [wd * 0.95, 0.0022], [wd * 1.25, 0.0024]], { seg: 20, up: [0.02, 0, 1] }), cyan, 'spine_03'); for (const s of [1, -1]) f.part(sweep(L(s, 0.0025), [[0.0015, 0.0015], [0.004, 0.0045], [0.005, 0.0055], [0.0052, 0.0058]], { seg: 18 }), up ? wrap : wool, 'spine_03');
    }
  }
  // 몸통: 비스듬히 여민 겉옷. 여민 깃을 따라 빛줄기가 내려온다
  const crease = (s: number, l: number) => 0.005 * Math.sin(l * 62 + s * 16 + 1.5 * Math.sin(s * 9)) * ramp(0.34 * K.k, 0.16 * K.k, l) + 0.003 * Math.sin(s * 40 + l * 14);
  f.plate({ on: K.body, mat: wool, th: 0.013, gap: 0.013, cell: 0.02, crease: 1.3, bulge: crease, out: [[-b, 0.0], [b, 0.0], [b, 0.5 * K.k], [-b, 0.5 * K.k]] });
  f.plate({ on: K.body, mat: wrap, th: 0.012, gap: 0.03, cell: 0.02, crease: 1.2, bulge: crease, out: F([[-0.19, 0.5], [-0.05, 0.5], [0.045, 0.3], [0.09, 0.05], [-0.1, 0.05], [-0.2, 0.2]]), grooves: [{ line: F([[-0.055, 0.46], [0.022, 0.3], [0.062, 0.08]]), w: 0.0042, d: 0.004, mat: cyan }, { line: F([[-0.13, 0.42], [-0.07, 0.27], [-0.045, 0.1]]), w: 0.0028, d: 0.004, mat: cyan }] });
  // 허리: 감은 띠 셋과 빛나는 결정 고리쇠
  const py = g.at('pelvis').y; for (const [y, tilt, th] of [[0.115, 0.012, 0.012], [0.085, -0.014, 0.014], [0.05, 0.008, 0.013]]) f.plate({ on: K.body, mat: wrap, th, gap: 0.036, bone: 'pelvis', cell: 0.018, crease: 1.3, bulge: (s, l) => 0.004 * Math.sin(l * 210 + s * 12), out: [...Array.from({ length: 17 }, (_, i): P2 => { const s = -b + i / 16 * 2 * b; return [s, (y - 0.02 + tilt * Math.sin(s / b * PI)) * K.k]; }), ...Array.from({ length: 17 }, (_, i): P2 => { const s = b - i / 16 * 2 * b; return [s, (y + 0.02 + tilt * Math.sin(s / b * PI)) * K.k]; })] });
  for (const s of [1, -1] as const) f.part(s > 0 ? half(0.024, 0.085, 0.16) : flip(half(0.024, 0.085, 0.16)), stone, 'pelvis', [0.0, py + 0.022, 0.186]); f.part(ball(0.004, 0.033, 0.021, 10), cyan, 'pelvis', [0, py + 0.07, 0.187]);
  // 어긋난 세계의 조각: 왼 어깨 뒤와 허리 곁에 떠 있는 자홍빛 결정
  for (const [x, y, z, r, t, a] of [[0.33, 0.07, -0.14, 0.02, 0.13, -0.35], [0.4, -0.05, -0.1, 0.013, 0.085, -0.2], [0.27, 0.19, -0.17, 0.012, 0.075, -0.5], [-0.34, 0.03, -0.17, 0.012, 0.08, 0.3], [0.37, -0.27, -0.12, 0.011, 0.07, 0.1]]) for (const s of [1, -1] as const) f.part(s > 0 ? half(r, t, 0.1) : flip(half(r, t, 0.1)), pink, 'spine_03', M([x, n.y + y, n.z + z], [0.15, a, a]));
  const k = f.mark(), L = K.fore.len, crumple = (th: number, l: number, at: number) => 0.0055 * Math.exp(-(((l - at) / 0.08) ** 2)) * Math.sin(l * 88 + 1.7 * Math.cos(th + 0.6)) + 0.004 * Math.sin(th * 3 + l * 13 + 1);
  // 소매
  f.plate({ on: K.arm, mat: wool, th: 0.012, gap: 0.014, cell: 0.02, crease: 1.4, out: [[-PI * K.arm.mean, 0.05], [PI * K.arm.mean, 0.05], [PI * K.arm.mean, K.arm.len - 0.01], [-PI * K.arm.mean, K.arm.len - 0.01]], bulge: (s, l) => crumple(s / K.arm.mean, l, K.arm.len - 0.03) });
  // 넓은 소매: 끝으로 갈수록 벌어지고 겉에 긴 틈이 있다
  const up = -PI / 2 * K.fore.mean; f.plate({ on: K.fore, mat: wool, th: 0.012, gap: 0.013, cell: 0.017, crease: 1.4, bulge: (s, l) => -0.008 * ramp(0.03, 0, l) + 0.062 * ramp(0.02, L * 1.1, l) * (1 + 0.24 * Math.sin(s / K.fore.mean * 5 + 0.8)) + crumple(s / K.fore.mean, l, 0.03), out: [[-PI * K.fore.mean, 0], [PI * K.fore.mean, 0], [PI * K.fore.mean, L - 0.04], [-PI * K.fore.mean, L - 0.04]], grooves: [{ line: [[up, 0.07], [up + 0.006, 0.14], [up, L - 0.045]], w: 0.0045, d: 0.004, mat: cyan }] });
  for (let i = 0; i < 3; i++) f.part(ring(0.036 - i * 0.0015, 0.0085, 26).rotateY(PI / 2).scale(1, 1, 1.08), i % 2 ? hide : wrap, 'lowerarm_l', M([g.at('hand_l').x - 0.052 + i * 0.015, g.at('hand_l').y, g.at('hand_l').z], [0, 0.1 * (i - 1), 0.08])); K.hand({ mat: hide, k: 0.8 });
  const hl = g.at('hand_l'); f.part(sweep([[hl.x + 0.005, hl.y + 0.028, hl.z + 0.004], [hl.x + 0.045, hl.y + 0.032, hl.z + 0.004], [hl.x + 0.085, hl.y + 0.025, hl.z + 0.008]], [[0.001, 0.001], [0.0045, 0.003], [0.001, 0.001]], { seg: 10 }), cyan, 'hand_l');
  // 다리: 헐렁한 바지, 정강이를 감은 천띠, 장화
  const sq = PI * K.shin.mean, sl = K.shin.len; f.plate({ on: K.shin, mat: wrap, th: 0.009, gap: 0.003, cell: 0.017, crease: 1.1, out: [[-sq, -0.03], [sq, -0.03], [sq, sl * 0.97], [-sq, sl * 0.97]], bulge: (s, l) => 0.006 * Math.abs(Math.sin(l * 34 + s * 9)) + 0.01 * ramp(0.06, 0, l), grooves: [{ line: [[0.004, 0.08], [0, sl * 0.72]], w: 0.004, d: 0.004, mat: cyan }] });
  K.boot({ mat: hide, second: wrap, sole: hide, k: 0.97 }); f.mirror(k);
}

/* ───────────── 다른 몸 (겹친 잔상) ───────────── */
/** 종 모양 봉우리와, 올랐다 머물다 내리는 언덕 */
const bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2)), hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);

/** 다른 몸이 갈 곳 (몸 기준: 왼쪽 x · 위 y · 앞 z) · 돌기 · 짙기 · 거울 */
interface Twin { x: number; y: number; z: number; yaw: number; a: number; mirror: boolean; rate: number; /** 위상 창: 길이 0~1 · 굵기 0~1 · 앞으로 나감 */ lance: P3; /** 손끝 빛 0~1 */ tip: number; /** 내 몸이 흩어진 정도 (피신) */ gone: number; /** 속이 찬 정도 0~1 */ solid: number; /** 두 몸이 함께 싸우는 정도 0~1 (궁극기) */ both: number; /** 다른 몸이 서는 쪽 */ side: number }
const TWINS = new WeakMap<Act, (t: number, o: Twin) => void>();
const twin = (a: Act, fn: (t: number, o: Twin) => void): Act => { TWINS.set(a, fn); return a; };

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform mat4 uTwin; uniform float uB; varying vec3 vN,vV,vP;
void main(){
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 vec4 q=modelMatrix*vec4(transformed,1.); vP=q.xyz; vec4 w=uTwin*q; vN=mat3(uTwin)*mat3(modelMatrix)*objectNormal; vV=cameraPosition-w.xyz; vec4 e=viewMatrix*w; gl_Position=projectionMatrix*e;
 /* 내 몸을 덮지 않게 깊이만 조금 뒤로 물린다: 윤곽 밖으로 어긋난 데만 보인다 */
 vec4 f=projectionMatrix*vec4(e.xy,e.z-uB,1.); gl_Position.z=f.z/f.w*gl_Position.w; }`;
const FRAG = /* glsl */`
#include <common>
uniform vec3 uC; uniform float uA,uD,uTime,uK; varying vec3 vN,vV,vP;
void main(){ float d=abs(dot(normalize(vN),normalize(vV))),fr=pow(1.-d,1.7); float band=.8+.2*sin(vP.y*uK-uTime*5.); vec3 n=normalize(vN); n*=sign(dot(n,vV)); float lit=mix(1.,.35+.65*clamp(n.y*.6+.45,0.,1.),uD); gl_FragColor=vec4(mix(uC,uC*.35+.65,fr*.4)*(1.5+1.1*fr)*lit,clamp(uA*(mix(.3,.66,uD)+1.1*fr)*band,0.,.94));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

/** 층마다의 빛깔: [빛의 층, 그늘의 층]. 그늘의 층에서는 두 몸의 빛깔이 맞바뀐다 */
const pair = (a: number, b: number): [THREE.Color, THREE.Color] => [new THREE.Color(a), new THREE.Color(b)];
const GHOST = pair(0xff38bc, 0x18b4ff), VEIN = pair(0x2cc4ff, 0xff40c0), LANCE = [pair(0xc8f4ff, 0xffd8f2), pair(0x12a8ff, 0xff2cb4), pair(0xff2cb4, 0x12a8ff)], LANCE_K = [2.2, 1.5, 1.5];
/** 무늬 속에 박힌 청록빛을 층에 따라 바뀌는 값으로 바꿔 끼운다 */
function tide(q: THREE.MeshStandardMaterial, vein: { value: THREE.Color }): (k: number) => void {
  const f = (x: number) => x.toFixed(4), c = VEIN[0], lit = `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`, old = q.onBeforeCompile, key = q.customProgramCacheKey.bind(q);
  q.onBeforeCompile = (s, r) => { old.call(q, s, r); s.uniforms.uVein = vein; s.fragmentShader = s.fragmentShader.replace(lit, 'uVein').replace('vec3(.75,1.,.98)', '(uVein*.8+.35)').replace('vec3(.02,.3,.3)', '(uVein*.35)').replace('#include <common>', '#include <common>\nuniform vec3 uVein;'); }; q.customProgramCacheKey = () => `${key()}tide`;
  // 푸른 재질은 자홍으로, 자홍 조각은 푸르게
  const swap = (a?: THREE.Color): [THREE.Color, THREE.Color] | null => { if (!a) return null; const h = { h: 0, s: 0, l: 0 }; a.getHSL(h); if (h.s < 0.6) return null; const blue = h.h < 0.7, b = new THREE.Color().setHSL(blue ? 0.88 : 0.55, h.s, h.l * (blue ? 0.9 : 1)); return [a.clone(), b]; };
  const C = swap(q.color), E = swap(q.emissive); return (k) => { if (C) q.color.copy(C[0]).lerp(C[1], k); if (E) q.emissive.copy(E[0]).lerp(E[1], k); };
}

/** 딸린 부품: 같은 뼈대를 나눠 쓰는 다른 세계의 몸과, 찌를 때만 맺히는 위상 창 */
function twinGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, group = root.parent!, mood = doll.mood, vein = { value: VEIN[0].clone() }, U = { uTwin: { value: new THREE.Matrix4() }, uC: { value: GHOST[0].clone() }, uA: { value: 0.5 }, uD: { value: 0 }, uTime: doll.live.uTime, uK: { value: 6 }, uB: { value: 0 } };
  const mat = (depth: boolean) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: depth, colorWrite: !depth, side: THREE.DoubleSide }), show = mat(false), pre = mat(true), ghosts: THREE.Mesh[] = [];
  const cloths = group.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh && c.geometry.hasAttribute('bindPos')), dye = [...doll.mesh.material as THREE.MeshStandardMaterial[], ...cloths.map((c) => c.material as THREE.MeshStandardMaterial)].map((q) => tide(q, vein));
  // 먼저 깊이만 그려 속이 비치지 않게 하고, 그 위에 빛깔을 입힌다
  for (const [mt, ord] of [[pre, 4], [show, 5]] as const) { const s = new THREE.SkinnedMesh(doll.mesh.geometry, mt); s.bind(doll.mesh.skeleton, new THREE.Matrix4()); s.bindMode = THREE.AttachedBindMode; root.add(s); s.renderOrder = ord; ghosts.push(s); for (const c of cloths) { const q = new THREE.Mesh(c.geometry, mt); q.renderOrder = ord; group.add(q); ghosts.push(q); } }
  for (const q of ghosts) { q.frustumCulled = false; q.castShadow = q.receiveShadow = false; }
  // 위상 창: 속은 희고 겉은 빛깔이 도는 결정 날. 다른 몸의 창이 어긋나 겹친다
  const glow = (op: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), spear = new THREE.Group(), gCore = blade([[-0.5, 0.001, 0.001], [-0.2, 0.012, 0.01], [0.55, 0.019, 0.013], [0.7, 0.04, 0.018], [1.05, 0.001, 0.001]], 0.2), mats = [glow(1), glow(0.6), glow(0.62)];
  const parts = mats.map((q, i) => { const o = new THREE.Mesh(gCore, q); o.scale.set(i ? 1.8 : 0.62, i ? 2 : 0.62, i === 1 ? 1.07 : 1); o.frustumCulled = false; o.renderOrder = 6; spear.add(o); return o; }); root.add(spear);
  const tipG = new THREE.OctahedronGeometry(0.03).scale(0.7, 0.7, 1.9), tip = new THREE.Mesh(tipG, mats[0]), tip2 = new THREE.Mesh(tipG, mats[2]); for (const q of [tip, tip2]) { q.frustumCulled = false; q.renderOrder = 6; root.add(q); }
  (doll.mesh.material as THREE.Material[])[0].addEventListener('dispose', () => { for (const q of [show, pre, ...mats]) q.dispose(); gCore.dispose(); tipG.dispose(); });
  const bone = (n: string) => doll.bones[fig.id(n)], hr = bone('hand_r'), fl = bone('middle_02_l'), pos = new THREE.Vector3(0.08, 0, -0.05), was = new THREE.Vector3(), vel = new THREE.Vector3(), now = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), A = new THREE.Matrix4(), B = new THREE.Matrix4();
  let T = Math.random() * 9, a = 0.5, yaw = 0, first = true, side = 1, cur: Act | null = null, mine = 0, away = 9, tint = -1, mirror = false; const o: Twin = { x: 0, y: 0, z: 0, yaw: 0, a: 0, mirror: false, rate: 8, lance: [0, 0, 0], tip: 0, gone: 0, solid: 0, both: 0, side: 1 };
  const local = (b: THREE.Bone, out: THREE.Vector3) => root.worldToLocal(out.setFromMatrixPosition(b.matrixWorld));
  return (act, t, dead, dt) => {
    T += dt; root.updateMatrixWorld(true); const sh = ramp(0, 1, mood.shade), two = ramp(0, 1, mood.both);
    if (Math.abs(sh - tint) > 0.004) { tint = sh; for (const f of dye) f(sh); vein.value.copy(VEIN[0]).lerp(VEIN[1], sh); U.uC.value.copy(GHOST[0]).lerp(GHOST[1], sh); mats.forEach((m, i) => m.color.copy(LANCE[i][0]).lerp(LANCE[i][1], sh).multiplyScalar(LANCE_K[i])); }
    // 걸으면 다른 몸이 한 박자 뒤처진다
    now.setFromMatrixPosition(root.matrixWorld); if (dt > 0 && !first) { const s = root.scale.x || 1; v.copy(now).sub(was).multiplyScalar(1 / (dt * s)).applyQuaternion(q.copy(root.quaternion).invert()); if (v.length() > 12) v.set(0, 0, 0); vel.lerp(v, 1 - Math.exp(-dt * 6)); } was.copy(now);
    // 층을 바꾸면 다른 몸이 서는 쪽도 바뀐다
    if (cur !== act) { if (cur === LAYER) { side = -side; yaw = 0; } cur = act; }
    // 평소에는 살짝 어긋나 있고, 그늘의 층에서는 더 짙게, 두 세계의 행군 동안에는 어깨 하나 너머로 갈라선다
    Object.assign(o, { x: side * (0.085 + 0.05 * sh + 0.022 * Math.sin(T * 1.1)) * (1 - two) + side * 0.78 * two, y: (0.012 + 0.012 * Math.sin(T * 1.7)) * (1 - two), z: (-0.055 + 0.015 * Math.cos(T * 0.9)) * (1 - two), yaw: side * 0.05 * Math.sin(T * 0.8), a: 0.32 + 0.1 * Math.sin(T * 2.3) * Math.sin(T * 0.7) + 0.45 * Math.max(sh, two), mirror: two > 0.5, rate: 9, tip: 0, gone: 0, solid: Math.max(0.45 * sh, two), both: two, side });
    o.lance = [0, 0, 0]; o.x -= THREE.MathUtils.clamp(vel.x, -2, 2) * 0.05; o.z -= THREE.MathUtils.clamp(vel.z, -2.5, 2.5) * 0.075 * (1 - 0.5 * two);
    const fn = act && dead < 0 ? TWINS.get(act) : undefined; if (fn) fn(t, o);
    // 쓰러지면 다른 몸이 위로 떨어져 나가다 꺼진다
    if (dead >= 0) { o.x = side * (0.09 + 0.12 * ramp(0.1, 1.2, dead)); o.y = 0.3 * ramp(0.7, 2, dead); o.z = -0.05; o.yaw = 0; o.a = 0.75 * ramp(1.9, 0.9, dead); o.rate = 6; o.mirror = mirror; }
    // 거울에 비친 몸으로 바뀔 때는 잠깐 꺼졌다 켜진다 (궁극기는 두 몸이 포개진 순간에 바꾼다)
    const fold = act === januMoves.casts.ult && t > 0.4 && t < 0.62; if (o.mirror !== mirror) { if (fold || a < 0.08 || first) mirror = o.mirror; else o.a = 0; }
    const k = first ? 1 : 1 - Math.exp(-dt * o.rate); pos.lerp(v.set(o.x, o.y, o.z), k); yaw += (o.yaw - yaw) * k; a += (o.a - a) * (first ? 1 : 1 - Math.exp(-dt * 16)); U.uD.value += (o.solid - U.uD.value) * k; first = false;
    A.compose(pos, q.setFromEuler(e.set(0, yaw, 0)), one); if (mirror) A.multiply(B.makeScale(-1, 1, 1)); U.uTwin.value.copy(root.matrixWorld).multiply(A).multiply(B.copy(root.matrixWorld).invert());
    U.uB.value = 0.3 * root.scale.x * ramp(0.6, 0.25, Math.hypot(pos.x, pos.z)); U.uK.value = 34 / Math.max(0.01, root.scale.x);
    // 흩어짐: 규칙이 넣은 값과 피신 동작의 값 가운데 큰 쪽을 따른다. 피신 동안에는 다른 몸이 남아 자리를 알려 준다
    const M = doll.live.uMelt, base = mine > 0 && M.value === mine ? 0 : M.value; if (o.gone > 0) M.value = mine = Math.max(base, o.gone); else { if (M.value !== base) M.value = base; mine = 0; }
    away = act === januMoves.casts.jn_refuge ? 0 : away + dt; const fade = Math.max(0, 1 - base * ramp(0.3, 0.9, away)); U.uA.value = Math.min(1, a) * fade; const on = U.uA.value > 0.01; for (const g of ghosts) g.visible = on;
    const [len, fat, fly] = o.lance; spear.visible = len > 0.01 && fat > 0.01; if (spear.visible) { local(hr, v); const sx = v.x * (1 - 0.5 * ramp(0, 0.4, fly)); spear.position.set(sx, v.y + 0.012, v.z + 0.16 + fly); spear.scale.set(fat, fat, len); parts[2].position.set(((mirror ? pos.x - 2 * sx : pos.x) * two + 0.055 * side * (1 - two)) / fat, 0.03 * (1 - two), -0.12 * (1 - two)); }
    const tw = o.tip > 0.01; tip.visible = tip2.visible = tw; if (tw) { local(fl, v); tip.position.set(v.x, v.y + 0.005, v.z + 0.11); tip.scale.setScalar(o.tip); tip2.position.set(two > 0.5 ? (mirror ? pos.x - v.x : pos.x + v.x) : v.x + 0.03 * side, v.y + 0.025 * (1 - two), v.z + 0.07 + 0.04 * two); tip2.scale.setScalar(o.tip * 1.3); tip.rotation.z = T * 3; tip2.rotation.z = -T * 2; }
  };
}

/* ───────────── 동작 ───────────── */
/** 층 바꾸기: 어깨부터 돌아 나가며 다른 몸과 엇갈린다. 다른 몸은 바깥으로 돌아 앞을 스쳐 반대쪽에 선다 */
const LAYER: Act = twin({ whole: true, keys: [[0, 'idle', 0.2], [0.72, 'idle', 0.9]], heat: (t) => 1 + 2 * hump(0.02, 0.24, 0.36, 0.66, t),
  sway: (t) => ({ yaw: -PI * 2 * ramp(0.05, 0.56, t), up: -0.045 * hump(0, 0.1, 0.16, 0.3, t) + 0.05 * hump(0.16, 0.3, 0.38, 0.6, t), pitch: 0.06 * hump(0.02, 0.2, 0.34, 0.6, t) }),
  bend: (t) => { const c = hump(0, 0.12, 0.26, 0.44, t), op = hump(0.3, 0.46, 0.5, 0.7, t), lead = hump(0, 0.14, 0.3, 0.54, t); return { spine_02: [0.08 * c, -0.2 * lead, 0], spine_03: [0.06 * c, -0.22 * lead, 0], Head: [0, -0.3 * lead, 0], upperarm_r: [-0.5 * c + 0.1 * op, 0, 0.12 * c - 0.7 * op], lowerarm_r: [-1.3 * c - 0.3 * op, 0.6 * c, 0], upperarm_l: [-0.5 * c + 0.1 * op, 0, -0.12 * c + 0.7 * op], lowerarm_l: [-1.3 * c - 0.3 * op, -0.6 * c, 0] }; } },
(t, o) => { const u = ramp(0.03, 0.54, t), r = PI * u, w = Math.sin(r); const R = Math.abs(o.x); o.x = o.side * (R + 0.32 * w) * Math.cos(r); o.z += 0.45 * w; o.yaw = -o.side * PI * 2 * u; o.a = Math.max(o.a, 0.55) + 0.4 * hump(0, 0.14, 0.45, 0.7, t); o.rate = 40; });

/** 창을 당길 때 두 손을 얼굴 앞에서 가슴 아래로 내린다 */
const LOW = (w: number): Record<string, P3> => ({ spine_03: [0, 0, 0], upperarm_r: [0.5 * w, 0, -0.12 * w], lowerarm_r: [0.42 * w, 0, 0], upperarm_l: [0.4 * w, 0, 0], lowerarm_l: [0.3 * w, 0, 0] });
/** 자락을 매다는 점은 몸을 따라 차례로 잇는다. 왼쪽부터 늘어놓는다고 가로 자리로 줄 세우면, 엉덩이를 돌아 뒤로 간 점이 앞의 점 사이에 끼어 천이 꼬이고 걸을 때 틈이 벌어진다 */
const along = (s: number, line: P3[]): P3[] => (s > 0 ? line : line.slice().reverse());
export const januMoves: Moves = {
  idle: 'spellIdle', calm: 'idle', run: 'walk', stride: 1.5, lean: 0.05, poise: 0.5, gear: twinGear,
  // 걸음: 머리는 흔들림 없이 떠가고 어깨만 느리게 엇갈린다
  gait: (ph) => { const s = Math.sin(ph * PI * 2); return { bend: { spine_01: [0.05, 0, 0], spine_02: [0.05, -0.05 * s, 0], Head: [-0.03, 0.05 * s, 0] } }; },
  attacks: [
    // 빛의 층: 오른손에 맺힌 위상 창을 허리에서 끌어당겼다가 온몸으로 곧게 내지른다
    twin({ keys: [[0, 'cross', 0.06], [0.14, 'cross', 0.16], [0.26, 'cross', 0.36], [0.42, 'cross', 0.44], [0.9, 'spellIdle', 0.5]], hit: 0.25, heat: (t) => 1 + 1.4 * hump(0.06, 0.24, 0.34, 0.6, t), bend: (t) => LOW(hump(0, 0.1, 0.14, 0.24, t)), sway: (t) => ({ fwd: -0.05 * hump(0, 0.12, 0.15, 0.22, t) + 0.12 * hump(0.15, 0.26, 0.42, 0.85, t), up: -0.03 * hump(0.14, 0.26, 0.44, 0.8, t), pitch: 0.08 * hump(0.15, 0.26, 0.42, 0.8, t) }) },
      (t, o) => { const out = hump(0.16, 0.25, 0.36, 0.7, t); o.x *= 1 - 0.75 * out * (1 - o.both); o.z += 0.16 * out - 0.1 * hump(0, 0.1, 0.15, 0.22, t); o.a += 0.3 * out; o.rate = 26; o.lance = [ramp(0.03, 0.16, t), ramp(0.03, 0.12, t) * ramp(0.56, 0.38, t), 0.35 * ramp(0.2, 0.3, t) - 0.12 * hump(0.02, 0.12, 0.14, 0.22, t)]; }),
    // 그늘의 층: 왼손을 가슴께로 거두어 손끝에 빛을 모았다가 두 손가락으로 겨누듯 뻗어 쏜다
    twin({ keys: [[0, 'spellIdle', 0.3], [0.9, 'spellIdle', 1.1]], hit: 0.28, heat: (t) => 1 + 1.4 * hump(0.08, 0.27, 0.34, 0.6, t), sway: (t) => ({ fwd: 0.03 * hump(0.02, 0.18, 0.24, 0.3, t) - 0.05 * hump(0.26, 0.32, 0.42, 0.8, t), pitch: 0.03 * hump(0.02, 0.18, 0.24, 0.3, t) - 0.05 * hump(0.26, 0.32, 0.4, 0.8, t) }),
      bend: (t) => { const wind = hump(0, 0.15, 0.2, 0.28, t), out = hump(0.2, 0.28, 0.46, 0.84, t); return { spine_03: [0, 0.2 * wind - 0.34 * out, 0], Head: [0, -0.14 * wind + 0.26 * out, 0], upperarm_l: [0.4 * wind - 0.28 * out, 0, 0.12 * wind], lowerarm_l: [-0.8 * wind + 0.1 * out, 0, 0], hand_l: [0.2 * out, 0, 0], upperarm_r: [0.35 * out, 0, -0.14 * out], lowerarm_r: [-0.35 * out, 0, 0] }; } },
      (t, o) => { const out = hump(0.2, 0.29, 0.36, 0.7, t); o.z += 0.12 * out; o.a += 0.3 * out; o.rate = 24; o.tip = 1.1 * hump(0.04, 0.24, 0.27, 0.34, t) + 0.8 * bell(0.29, 0.035, t); }),
  ],
  casts: {
    // 겹침: 떨어져 있던 두 몸이 뒤로 물러났다 하나로 포개지며, 두 손으로 큰 위상 창을 내지른다. 내지른 채 버틴다
    jn_overlap: twin({ keys: [[0, 'cross', 0.06], [0.14, 'cross', 0.16], [0.26, 'cross', 0.36], [0.62, 'cross', 0.42], [1.05, 'spellIdle', 0.5]], heat: (t) => 1 + 2 * hump(0.05, 0.25, 0.5, 0.9, t),
      sway: (t) => ({ fwd: -0.09 * hump(0, 0.12, 0.15, 0.22, t) + 0.2 * hump(0.15, 0.27, 0.6, 1.02, t), up: 0.02 * hump(0, 0.12, 0.15, 0.2, t) - 0.06 * hump(0.15, 0.27, 0.6, 1, t), pitch: -0.05 * hump(0, 0.12, 0.15, 0.2, t) + 0.14 * hump(0.16, 0.27, 0.58, 1, t) }),
      bend: (t) => { const c = hump(0, 0.13, 0.16, 0.24, t), p = hump(0.16, 0.27, 0.6, 1, t); return { ...LOW(c), spine_03: [0, -0.18 * c + 0.12 * p, 0], Head: [0, 0.14 * c - 0.1 * p, 0], upperarm_l: [0.4 * c + 0.5 * p, 0, 0.25 * p] }; } },
      (t, o) => { const c = hump(0, 0.12, 0.15, 0.24, t), p = hump(0.15, 0.25, 0.55, 1, t); o.x = o.x * (1 - p) + Math.sign(o.x) * 0.2 * c; o.z = o.z * (1 - p) - 0.22 * c + 0.03 * p; o.a += 0.45 * Math.max(c, p); o.rate = 30; o.lance = [1.5 * ramp(0.02, 0.16, t), 1.7 * ramp(0.02, 0.14, t) * ramp(0.8, 0.5, t), 0.5 * ramp(0.19, 0.3, t) - 0.16 * hump(0.02, 0.12, 0.15, 0.22, t)]; }),
    mech_janu: LAYER,
    // 피신: 두 팔로 망토를 끌어안듯 몸을 감싸 움츠리면 몸이 흩어지고 자홍빛 윤곽만 남는다. 끝에 팔을 풀며 돌아온다
    jn_refuge: twin({ keys: [[0, 'spellIdle', 0.3], [0.16, 'idle', 0.2], [1.1, 'idle', 1.1], [1.45, 'spellIdle', 0.5]], heat: (t) => 1 + 1.6 * hump(0, 0.2, 1.05, 1.4, t), sway: (t) => ({ up: -0.05 * hump(0.02, 0.22, 1.02, 1.3, t), yaw: 0.35 * hump(0.02, 0.2, 0.24, 0.6, t), pitch: 0.08 * hump(0.02, 0.22, 1.02, 1.3, t) }),
      bend: (t) => { const c = hump(0.02, 0.24, 1.0, 1.28, t), op = hump(1.04, 1.2, 1.24, 1.42, t); return { spine_02: [0.16 * c, 0, 0], spine_03: [0.18 * c - 0.06 * op, 0, 0], Head: [0.22 * c - 0.1 * op, 0, 0], upperarm_r: [-0.75 * c, 0.25 * c, -0.12 * c - 0.45 * op], lowerarm_r: [-1.35 * c - 0.3 * op, 1.15 * c, 0], upperarm_l: [-0.95 * c, -0.25 * c, 0.12 * c + 0.45 * op], lowerarm_l: [-1.35 * c - 0.3 * op, -1.15 * c, 0] }; } },
      (t, o) => { const g = hump(0.1, 0.36, 1.0, 1.24, t); o.gone = 1.1 * g; o.x *= 1 - 0.8 * g; o.z *= 1 - 0.8 * g; o.a = Math.max(o.a, 0.6) + 0.35 * hump(0, 0.15, 0.3, 0.5, t) + 0.12 * g; o.rate = 14; }),
    // 두 세계의 행군: 두 몸이 하나로 포개져 가슴 앞에 두 팔을 모았다가, 빛이 터지며 좌우로 갈라져 나란히 선다. 마주 보는 거울처럼 바깥팔을 치켜들고 버틴 뒤, 함께 앞으로 한 걸음 내디디며 다시 겹친다
    ult: twin({ whole: true, keys: [[0, 'spellIdle', 0.3], [0.3, 'idle', 0.2], [2.0, 'idle', 1.9], [2.45, 'spellIdle', 0.5]], heat: (t) => 1.3 + 2.2 * hump(0.15, 0.7, 1.7, 2.3, t),
      sway: (t) => ({ up: -0.09 * hump(0.05, 0.45, 0.55, 0.72, t) + 0.12 * hump(0.58, 0.82, 1.5, 1.95, t), pitch: 0.12 * hump(0.05, 0.45, 0.55, 0.7, t) - 0.08 * hump(0.6, 0.84, 1.5, 1.9, t) }),
      bend: (t) => { const c = hump(0.04, 0.44, 0.56, 0.74, t), p = hump(0.58, 0.84, 1.55, 2.02, t), d = hump(1.55, 1.85, 2.0, 2.4, t), br = p * Math.sin(t * 9) * 0.015; return { spine_02: [0.16 * c - 0.08 * p, 0, 0.05 * p], spine_03: [0.18 * c - 0.12 * p + br, -0.16 * p, 0.05 * p], Head: [0.26 * c - 0.16 * p, 0.1 * p, 0],
        upperarm_r: [-0.85 * c - 0.35 * p - 0.5 * d, 0.2 * c, -0.05 * c - 2.15 * p - 0.2 * d], lowerarm_r: [-1.3 * c - 0.15 * p - 0.5 * d, 1.0 * c, -0.25 * p], hand_r: [0, 0, 0.35 * p], upperarm_l: [-1.0 * c - 0.7 * p - 0.5 * d, -0.2 * c, 0.05 * c + 0.45 * p + 0.2 * d], lowerarm_l: [-1.3 * c - 0.75 * p - 0.5 * d, -1.0 * c, 0], hand_l: [-0.3 * p, 0, 0] }; } },
      (t, o) => { const c = hump(0.04, 0.44, 0.56, 0.72, t), p = hump(0.6, 0.9, 1.6, 2.3, t), join = hump(0.04, 0.4, 0.6, 1.2, t), base = (1 - join) * (1 - p); o.x = o.x * base + o.side * 1 * p; o.z = o.z * base + 0.04 * p; o.y *= base; o.yaw = 0; o.mirror = t < 0.5 ? false : t < 2.1 || o.both > 0.5; o.a = 0.5 + 0.3 * c + 0.45 * Math.max(p, o.both); o.solid = Math.max(p, o.solid * (1 - join)); o.rate = 24; }),
  },
  // 쓰러짐: 가슴을 움켜쥐고 휘청이다 무릎이 꺾이고 옆으로 무너진다. 다른 몸은 위로 떨어져 나가며 꺼진다
  death: { keys: [[0, 'hit', 0.08], [0.22, 'hit', 0.3], [0.95, 'kneel', 0.6], [1.3, 'kneel', 0.8], [2.1, 'kneel', 0.88]], heat: (t) => 0.05 + 0.95 * ramp(1.7, 0.3, t), sway: (t) => ({ fwd: -0.1 * ramp(0.02, 0.3, t), up: -0.15 * ramp(1.25, 1.8, t) }),
    bend: (t) => { const g = hump(0.05, 0.35, 0.95, 1.4, t), sag = ramp(0.75, 1.3, t), f = ramp(1.25, 1.82, t) ** 2; return { pelvis: [0, 0, 1.3 * f], spine_02: [0.1 * g, 0, 0], spine_03: [0.18 * sag + 0.08 * g, 0, 0.18 * f], Head: [0.34 * sag, 0, 0.16 * f], upperarm_r: [-0.7 * g, 0.2 * g, 0], lowerarm_r: [-1.3 * g, 0.9 * g, 0], upperarm_l: [0.2 * g, 0, 0.35 * g] }; } },
  clothLooks: [
    { color: 0x2e2e34, kind: 'cloth', rough: 0.88, freq: 220, bump: 1.6 },
    { color: 0x0f7fb4, kind: 'void', rough: 0.6, freq: 90, bump: 0.8, crack: { freq: 44, w: 0.24, color: 0x2cc4ff, glow: 1.25, spread: 0.7, dark: 0.9 } },
  ],
  cloth: [
    // 망토: 머리처럼 등 한가운데가 세로로 갈라져 그 사이로 별빛 안감이 보인다
    ...[-1, 1].map((s) => ({ bone: 'spine_03', look: 0, len: 1.18, rows: 10, flare: 1.4, stiff: 0.26, wind: 0.5, crisp: [0.96, 0.92] as [number, number], pleat: [4, 0.026] as [number, number], drop: [0.05 * s, -1, -0.1] as P3, hem: (u: number) => 0.92 + 0.08 * Math.abs(Math.sin(u * 7.4 + s)), top: ([[0.018 * s, 1.37, -0.185], [0.075 * s, 1.37, -0.182], [0.13 * s, 1.37, -0.165], [0.185 * s, 1.36, -0.125], [0.23 * s, 1.35, -0.06]] as P3[]).sort((p, q) => p[0] - q[0]) })),
    { bone: 'spine_03', look: 1, len: 1.12, rows: 8, flare: 1.6, stiff: 0.3, wind: 0.46, crisp: [0.96, 0.95], pleat: [2, 0.01], drop: [0, -1, -0.06], top: [[-0.07, 1.36, -0.155], [-0.025, 1.36, -0.16], [0.025, 1.36, -0.16], [0.07, 1.36, -0.155]] },
    // 겉옷: 앞섶에서 엉덩이를 돌아 등 한가운데까지 감는 자락 둘과 앞섶 사이의 안감. 앞쪽은 다리를 따라가고 뒤쪽은 허리에 남아, 걸어도 옆이 벌어지지 않는다
    ...[-1, 1].map((s) => ({ bone: 'pelvis', look: 0, len: 0.86, rows: 8, flare: 1.3, stiff: 0.5, wind: 0.36, legs: 1.2, cling: 0.5, lap: (s > 0 ? ['pelvis', 0.85, 'thigh_l'] : ['thigh_r', 0.85, 'pelvis']) as [string, number, string], crisp: [0.93, 0] as [number, number], pleat: [4, 0.022] as [number, number], drop: [0.05 * s, -1, 0.05] as P3, hem: (u: number) => 0.95 + 0.05 * Math.sin(u * 8 + s), top: along(s, [[0.024 * s, 1.0, 0.172], [0.085 * s, 1.0, 0.16], [0.145 * s, 1.0, 0.12], [0.19 * s, 1.0, 0.045], [0.2 * s, 1.0, -0.05], [0.165 * s, 1.0, -0.12], [0.095 * s, 1.0, -0.16], [0.012 * s, 1.0, -0.172]]) })),
    { bone: 'pelvis', look: 1, len: 0.72, rows: 7, flare: 1.4, stiff: 0.6, wind: 0.1, legs: 1.35, cling: 0.5, lap: ['thigh_l', 0.85, 'thigh_r'], crisp: [0.96, 0.95], pleat: [2, 0.008], drop: [0, -1, 0.03], top: [[-0.095, 0.99, 0.136], [-0.032, 0.99, 0.15], [0.032, 0.99, 0.15], [0.095, 0.99, 0.136]] },
  ],
};

/** 귀환 자세 (home.ts): 두 손을 가슴 앞에 모았다가 천천히 벌려 땅에서 결정 껍질을 불러 올리고, 다시 끌어당겨 그 안에서 두 몸이 하나로 포개진다 */
export const januHome: Act = twin({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.6 * ramp(0.4, 3.6, t),
  bend: (t) => { const up = hump(0.2, 1.3, 2.3, 3.3, t), c = ramp(2.5, 3.5, t); return { spine_03: [-0.08 * up + 0.08 * c, 0, 0], Head: [-0.16 * up + 0.12 * c, 0, 0], upperarm_r: [-0.5 * up - 0.85 * c, 0.2 * c, -0.75 * up], lowerarm_r: [-0.7 * up - 1.25 * c, 1.0 * c, 0], hand_r: [-0.4 * up, 0, 0], upperarm_l: [-0.5 * up - 1.0 * c, -0.2 * c, 0.75 * up], lowerarm_l: [-0.7 * up - 1.25 * c, -1.0 * c, 0], hand_l: [-0.4 * up, 0, 0] }; } },
(t, o) => { const out = hump(0.5, 1.6, 2.4, 3.5, t), in2 = ramp(2.6, 3.5, t); o.x = o.x * (1 - in2) + Math.sign(o.x) * 0.22 * out; o.z *= 1 - in2; o.y *= 1 - in2; o.a = 0.5 + 0.35 * out + 0.2 * in2; o.rate = 9; });
