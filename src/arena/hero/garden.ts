/**
 * 루엔의 정원: 씨앗에서 돋는 싹 → 가시 덤불 → 나무. 뼈대 없이 서 있는 모형이고 바람에 흔들린다.
 * 길이는 장면 단위(영웅 키가 11쯤). 우리 편은 연두 잎에 호박빛 꽃·열매, 적 편은 자줏빛 잎에 붉은 꽃·열매이고 밑동의 빛 고리도 편 색이다.
 * 모양과 재질은 편·단계마다 한 번만 짓고 나눠 쓴다 (disposeGarden 으로 한꺼번에 버린다).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
/** 0 싹 · 1 덤불 · 2 나무 */
export type Stage = 0 | 1 | 2;
/** 단계마다의 키와 폭 (장면 단위) */
export const PLANT_SIZE: Array<{ tall: number; wide: number }> = [{ tall: 3.3, wide: 3.8 }, { tall: 3.8, wide: 7.2 }, { tall: 11.6, wide: 8.4 }];

/** 잎 한 장: 밑동이 원점, +z 로 뻗고 가운데 잎맥을 따라 살짝 접혔다. round: 꽃잎처럼 끝이 둥글다 */
export function leafGeo(len: number, w: number, curl = 0.25, round = 0, seg = 10): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 6, seg).rotateX(PI / 2), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = (z + 1) / 2, wide = round ? Math.sin(PI * (0.08 + 0.92 * t) * 0.98) ** 0.45 * (0.55 + 0.6 * t) : Math.max(0, Math.sin(Math.min(1, t * 1.12) * PI)) ** 0.6 * (1 - 0.2 * t); P.setXYZ(i, x * w * wide, y * w * 0.09 + Math.abs(x) * w * (round ? 0.42 : 0.22) * wide - curl * len * t * t, t * len); }
  g.computeVertexNormals(); return g;
}

type V3 = THREE.Vector3;
const v = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), FW = v(0, 0, 1);
/** 씨앗 값: 같은 자리에는 늘 같은 모양 */
const rnd = (i: number): number => { const x = Math.sin(i * 127.1 + 3.7) * 43758.55; return x - Math.floor(x); };
const S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 모양에 빛깔을 입혀 합칠 수 있게 다듬는다. c: 자리(높이 0~1)에 따른 빛깔 */
function dye(g: THREE.BufferGeometry, c: (p: V3, k: number) => THREE.Color, m?: THREE.Matrix4): THREE.BufferGeometry {
  let q = g.index ? g.toNonIndexed() : g; if (m) q.applyMatrix4(m); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (!q.attributes.normal) q.computeVertexNormals();
  q.computeBoundingBox(); const b = q.boundingBox!, P = q.attributes.position, col = new Float32Array(P.count * 3), p = v(0, 0, 0); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); c(p, (p.y - b.min.y) / Math.max(1e-6, b.max.y - b.min.y)).toArray(col, i * 3); }
  q.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (g !== q) g.dispose(); return q;
}
const at = (p: V3, dir: V3, from = UP, spin = 0, k = 1): THREE.Matrix4 => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(from, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(from, spin)), v(k, k, k));
/** 가늘어지는 줄기·가지: 길을 따라 굵기 r0 → r1, 겉은 울퉁불퉁하게(wob) */
function limb(pts: V3[], r0: number, r1: number, seg = 14, sides = 8, wob = 0): THREE.BufferGeometry {
  const C = new THREE.CatmullRomCurve3(pts), F = C.computeFrenetFrames(seg, false), pos: number[] = [], ix: number[] = [], p = v(0, 0, 0);
  for (let i = 0; i <= seg; i++) { const u = i / seg, r = r0 + (r1 - r0) * u ** 0.8; C.getPointAt(u, p); for (let j = 0; j < sides; j++) { const a = j / sides * PI * 2 + u * 1.6, k = r * (1 + wob * Math.sin(a * 3 + u * 11) + wob * 0.6 * Math.sin(a * 5 - u * 7)), c = Math.cos(a) * k, s = Math.sin(a) * k; pos.push(p.x + F.normals[i].x * c + F.binormals[i].x * s, p.y + F.normals[i].y * c + F.binormals[i].y * s, p.z + F.normals[i].z * c + F.binormals[i].z * s); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; ix.push(a, a + sides, b, b, a + sides, b + sides); }
  const e = (seg + 1) * sides; pos.push(...pts[pts.length - 1].toArray()); for (let j = 0; j < sides; j++) ix.push(seg * sides + j, e, seg * sides + (j + 1) % sides);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 울퉁불퉁한 둥근 덩이 (흙더미 · 잎 뭉치의 속) */
function lump(rx: number, ry: number, rz: number, seed: number, rough = 0.16, n = 16): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.7)), P = g.attributes.position as THREE.BufferAttribute, p = v(0, 0, 0);
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const k = 1 + rough * Math.sin(p.x * 3.3 + seed) * Math.sin(p.y * 3.9 + seed * 2) + rough * 0.7 * Math.sin(p.z * 5.1 + seed * 3) * Math.sin(p.x * 4.7 + seed); P.setXYZ(i, p.x * k * rx, p.y * k * ry, p.z * k * rz); }
  g.computeVertexNormals(); return g;
}

interface Tone { leafA: number; leafB: number; leafDark: number; bloom: number; glow: number; ring: number }
const TONES: Record<'ally' | 'foe', Tone> = {
  ally: { leafA: 0x6c9c3e, leafB: 0x3b7029, leafDark: 0x1c4220, bloom: 0xffc43a, glow: 0xffa51e, ring: 0x9fe86a },
  foe: { leafA: 0x8c3e64, leafB: 0x552444, leafDark: 0x26122c, bloom: 0xff5a3c, glow: 0xff3320, ring: 0xff5a48 },
};
const BARK = [0x5e4730, 0x9a7650], SOIL = [0x2e2118, 0x4a3626];
interface Parts { wood: THREE.BufferGeometry[]; leaf: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[]; soil: THREE.BufferGeometry[] }
const mix = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

class Builder {
  P: Parts = { wood: [], leaf: [], glow: [], soil: [] };
  constructor(private T: Tone, private seed: number) {}
  r(i: number): number { return rnd(i + this.seed * 17.3); }
  wood(g: THREE.BufferGeometry, m?: THREE.Matrix4, green = 0): void { this.P.wood.push(dye(g, (p, k) => mix(BARK[0], BARK[1], 0.25 + 0.5 * k + 0.25 * Math.sin(p.x * 9 + p.y * 5)).lerp(new THREE.Color(this.T.leafB), green * k), m)); }
  soil(g: THREE.BufferGeometry, m?: THREE.Matrix4): void { this.P.soil.push(dye(g, (p, k) => mix(SOIL[0], SOIL[1], k * 0.8 + 0.2 * Math.sin(p.x * 7 + p.z * 5)), m)); }
  /** 잎 한 장(얇은 면 16조각): 가운데 잎맥을 따라 살짝 접히고 끝으로 휘어 내린다. 빛깔은 잎마다 조금씩 다르고, 법선은 out(뭉치의 바깥쪽)으로 눕혀 덩어리가 부드럽게 물든다 */
  leaf(p: V3, dir: V3, len: number, i = 0, wide = 0.42, curl = 0.3, out?: V3 | null, rows = 4): void {
    const w = len * wide, r1 = this.r(i * 3 + 1), r2 = this.r(i * 3 + 2), base = mix(this.T.leafB, this.T.leafA, r1).offsetHSL((r2 - 0.5) * 0.035, 0, (this.r(i * 3 + 4) - 0.5) * 0.07), dk = new THREE.Color(this.T.leafDark), pos: number[] = [], col: number[] = [], ix: number[] = [], c = new THREE.Color();
    for (let j = 0; j <= rows; j++) { const t = j / rows, k = Math.max(0, Math.sin(PI * (0.06 + 0.94 * t) ** 0.8)) ** 0.75 * (1 - 0.15 * t); for (let e = -1; e <= 1; e++) { pos.push(e * w * k, Math.abs(e) * w * 0.2 * k - curl * len * t * t + 0.08 * len * Math.sin(PI * t), t * len); c.copy(dk).lerp(base, 0.3 + 0.7 * Math.sqrt(t)).multiplyScalar(e ? 0.94 : 1.1); col.push(c.r, c.g, c.b); } }
    for (let j = 0; j < rows; j++) for (let e = 0; e < 2; e++) { const a = j * 3 + e; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.applyMatrix4(at(p, dir, FW, (this.r(i) - 0.5) * 1.4));
    const N = g.attributes.normal as THREE.BufferAttribute, n = v(0, 0, 0), o = (out ?? UP).clone().normalize(); for (let q = 0; q < N.count; q++) { n.fromBufferAttribute(N, q); if (n.dot(o) < 0) n.negate(); n.lerp(o, 0.6).normalize(); N.setXYZ(q, n.x, n.y, n.z); }
    const flat = g.toNonIndexed(); g.dispose(); this.P.leaf.push(flat);
  }
  dark(g: THREE.BufferGeometry, m?: THREE.Matrix4): void { this.P.leaf.push(dye(g, (_p, k) => mix(this.T.leafDark, this.T.leafB, k * 0.7), m)); }
  /** 꽃: 꽃잎 다섯과 빛나는 꽃술 */
  flower(p: V3, up: V3, r: number, i = 0): void { const X = at(p, up, UP, this.r(i) * 6.3); for (let k = 0; k < 5; k++) this.P.leaf.push(dye(leafGeo(r, r * 0.5, -0.45, 1, 5), (q) => mix(this.T.glow, this.T.bloom, 0.2 + q.z / r).multiplyScalar(1.15)).applyMatrix4(X.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.3, k / 5 * PI * 2, 0, 'YXZ'))))); this.orb(p.clone().addScaledVector(up.clone().normalize(), r * 0.14), r * 0.3); }
  orb(p: V3, r: number, tall = 1): void { this.P.glow.push(dye(new THREE.SphereGeometry(r, 10, 7).scale(1, tall, 1), (_q, k) => mix(this.T.glow, this.T.bloom, 0.3 + 0.7 * k), new THREE.Matrix4().makeTranslation(p))); }
}

/* 싹: 흙더미를 밀고 나온 굽은 줄기, 마주 난 떡잎 둘과 작은 속잎, 맨 위의 빛나는 꽃눈 */
function buildSprout(T: Tone, seed: number): Parts {
  const B = new Builder(T, seed); B.soil(lump(1.5, 0.5, 1.4, seed + 1, 0.2).translate(0, 0.08, 0)); for (let i = 0; i < 6; i++) { const a = i * 1.05 + B.r(i), r = 1.15 + 0.4 * B.r(i + 9); B.soil(lump(0.3 + 0.16 * B.r(i + 3), 0.18, 0.26, i + seed, 0.25, 8).translate(Math.cos(a) * r, 0.1, Math.sin(a) * r)); }
  const stem = [v(0, 0.2, 0), v(0.14, 0.95, 0.06), v(-0.06, 1.75, -0.05), v(0.05, 2.45, 0.02)]; B.wood(limb(stem, 0.17, 0.09, 14, 8), undefined, 1);
  for (const s of [1, -1]) B.leaf(v(0, 1.15, 0), v(s * 0.95, 0.42, s * 0.2), 1.75, s + 2, 0.34, 0.26, null, 8); for (const s of [1, -1]) B.leaf(v(-0.04, 1.8, 0), v(s * 0.15, 0.7, s * 0.9), 1.05, s + 5, 0.32, 0.2, null, 6);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6; B.leaf(v(0.05, 2.4, 0.02), v(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55), 0.62, i + 8, 0.34, -0.45, v(Math.cos(a), 0.3, Math.sin(a)), 5); } B.orb(v(0.05, 2.82, 0.02), 0.34, 1.25);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; B.leaf(v(Math.cos(a) * 0.5, 0.42, Math.sin(a) * 0.5), v(Math.cos(a), 0.8, Math.sin(a)), 0.55 + 0.25 * B.r(i + 20), i + 20, 0.24, 0.5); }
  return B.P;
}
/* 덤불: 가운데서 솟아 바깥으로 휘어 내리는 가시 줄기들, 잘고 빽빽한 잎, 사이사이 핀 꽃 */
function buildBush(T: Tone, seed: number): Parts {
  const B = new Builder(T, seed), mid = v(0, 0.7, 0); B.soil(lump(2.3, 0.42, 2.2, seed + 2, 0.2).translate(0, 0.06, 0)); B.dark(lump(2.0, 1.2, 1.9, seed + 5, 0.22, 12).translate(0, 1.15, 0));
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * PI * 2 + 0.3 * B.r(i), R = 2.0 + 0.7 * B.r(i + 30), h = 2.2 + 0.9 * B.r(i + 60), c = Math.cos(a), s = Math.sin(a), pts = [v(c * 0.3, 0.2, s * 0.3), v(c * R * 0.3, h * 0.8, s * R * 0.3), v(c * R * 0.68, h, s * R * 0.68), v(c * R * 0.95, h * 0.62, s * R * 0.95), v(c * R * 1.06, h * 0.2, s * R * 1.06)], C = new THREE.CatmullRomCurve3(pts);
    B.wood(limb(pts, 0.15, 0.035, 14, 6, 0.08), undefined, 0.9);
    for (let k = 0; k < 18; k++) { const u = 0.1 + 0.88 * k / 17, p = C.getPointAt(u), t = C.getTangentAt(u), side = v(-s, 0, c).multiplyScalar(k % 2 ? 1 : -1), out = side.clone().multiplyScalar(0.8).add(UP.clone().multiplyScalar(0.35 + 0.4 * (1 - u))).addScaledVector(t, 0.4);
      B.leaf(p, out, 0.52 + 0.3 * B.r(i * 19 + k), i * 19 + k, 0.4, 0.3, p.clone().sub(mid)); if (k % 4 === 1) B.wood(new THREE.ConeGeometry(0.07, 0.48, 5).translate(0, 0.24, 0), at(p, side.clone().multiplyScalar(-1).add(UP.clone().multiplyScalar(0.5)))); }
  }
  // 속을 채우는 잎: 울퉁불퉁한 둥근 덩이의 겉을 따라
  for (let i = 0; i < 400; i++) { const y = 1 - 1.15 * (i + 0.5) / 400, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - y * y)), d = v(Math.cos(a) * q, y, Math.sin(a) * q), k = (0.74 + 0.3 * Math.sin(a * 3 + y * 4 + seed) * Math.sin(a * 2 - seed) + 0.16 * B.r(i + 500)), p = v(d.x * 2.35 * k, 0.95 + d.y * 1.75 * k, d.z * 2.25 * k); B.leaf(p, d.clone().add(v(0, 0.15 - 0.5 * B.r(i + 900), 0)), 0.5 + 0.32 * B.r(i + 160), i + 100, 0.42, 0.32, p.clone().sub(mid)); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + 0.5, e = 0.5 + 0.45 * B.r(i + 200), d = v(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); B.flower(v(d.x * 2.6, 1.1 + d.y * 2.0, d.z * 2.5), d, 0.62 + 0.16 * B.r(i + 210), i + 200); }
  return B.P;
}
/* 나무: 비틀린 굵은 줄기와 땅을 움켜쥔 뿌리, 가지 끝마다 잎 뭉치, 그 아래 매달린 빛나는 열매 */
function buildTree(T: Tone, seed: number): Parts {
  const B = new Builder(T, seed); B.soil(lump(2.1, 0.36, 2.0, seed + 3, 0.2).translate(0, 0.04, 0));
  const trunk = [v(0, 0, 0), v(0.3, 1.9, 0.12), v(-0.22, 4.0, -0.2), v(0.12, 5.9, 0.1), v(0.1, 7.6, 0.05)]; B.wood(limb(trunk, 0.98, 0.34, 24, 10, 0.09));
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.4 * B.r(i), L = 1.9 + 0.8 * B.r(i + 4), c = Math.cos(a), s = Math.sin(a); B.wood(limb([v(c * 0.35, 1.1, s * 0.35), v(c * 0.95, 0.45, s * 0.95), v(c * L * 0.8, 0.14, s * L * 0.8), v(c * L, -0.08, s * L)], 0.4, 0.07, 12, 7, 0.08)); }
  // 수관: 가지마다 납작한 잎 덩어리가 층층이 얹힌다
  const tops: Array<[V3, number]> = [[v(0.15, 10.2, 0.1), 1.75]]; for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed * 1.3, R = 2.75 - 0.2 * i + 0.3 * B.r(i + 40); tops.push([v(Math.cos(a) * R, 6.5 + 0.47 * i + 0.3 * B.r(i + 50), Math.sin(a) * R), 1.6 - 0.05 * i + 0.2 * B.r(i + 70)]); }
  tops.forEach(([c, r], n) => {
    const from = n ? v(trunk[3].x * 0.5, 4.3 + 0.36 * n, trunk[3].z * 0.5) : trunk[4], mid = from.clone().lerp(c, 0.5).add(v(0, n ? 0.5 : 0.3, 0)); B.wood(limb([from, mid, c.clone().add(v(0, -r * 0.25, 0))], n ? 0.3 : 0.38, 0.07, 10, 6, 0.06));
    for (let e = 0; e < 3; e++) { const a = n * 1.7 + e * 2.1, tip = c.clone().add(v(Math.cos(a) * r * 0.6, r * (0.05 + 0.1 * e), Math.sin(a) * r * 0.6)); B.wood(limb([c.clone().add(v(0, -r * 0.25, 0)), tip], 0.07, 0.02, 3, 5)); }
    B.dark(lump(r * 0.7, r * 0.42, r * 0.7, seed + n * 7, 0.22, 10).translate(c.x, c.y, c.z));
    const cnt = Math.round(92 * r); for (let i = 0; i < cnt; i++) { const y = 1 - 1.45 * (i + 0.5) / cnt, a = i * 2.39996 + n, q = Math.sqrt(Math.max(0, 1 - y * y)), d = v(Math.cos(a) * q, y, Math.sin(a) * q), k = 0.72 + 0.26 * Math.sin(a * 3 + n) * Math.sin(y * 5 + n * 2) + 0.2 * B.r(n * 211 + i), p = c.clone().add(v(d.x * r * k, d.y * r * 0.6 * k, d.z * r * k)); B.leaf(p, d.clone().add(v(0, -0.2 - 0.5 * B.r(n * 311 + i), 0)), 0.58 + 0.34 * B.r(n * 97 + i), n * 97 + i, 0.42, 0.34, p.clone().sub(c).add(v(0, r * 0.5, 0))); }
  });
  // 열매: 잎 뭉치 밑에 가는 꼭지로 매달렸다
  for (let i = 0; i < 9; i++) { const [c, r] = tops[1 + i % (tops.length - 1)], a = i * 2.1 + 0.7, p = c.clone().add(v(Math.cos(a) * r * 0.5, -r * 0.3 - 0.2 * B.r(i + 300), Math.sin(a) * r * 0.5)), L = 0.55 + 0.35 * B.r(i + 310); B.wood(limb([p, p.clone().add(v(0, -L, 0))], 0.035, 0.03, 2, 5)); B.orb(p.clone().add(v(0, -L - 0.3, 0)), 0.34, 1.12); }
  // 줄기를 감아 오르는 덩굴과 그 잎
  const coil = Array.from({ length: 16 }, (_, i) => { const u = i / 15, y = 0.6 + u * 5.2, r = 0.92 - 0.42 * u + 0.1, a = u * PI * 2 * 2.2 + seed; return v(Math.cos(a) * r + 0.1 * Math.sin(y), y, Math.sin(a) * r); }); B.wood(limb(coil, 0.085, 0.04, 40, 5), undefined, 1); coil.forEach((p, i) => { if (i % 2) B.leaf(p, v(p.x, 0.5, p.z), 0.6, i + 400, 0.4, 0.3, v(p.x, 0.3, p.z)); });
  return B.P;
}
const BUILD = [buildSprout, buildBush, buildTree];

/** 온 정원이 나눠 쓰는 바람의 시각 */
const wind = { value: 0 };
/** 바람: 위로 갈수록 크게 흔들리고, 잎은 따로 파르르 떤다 */
function windy<T extends THREE.MeshStandardMaterial>(m: T, flutter: number, soft = false): T {
  m.onBeforeCompile = (sh) => { if (soft) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); sh.uniforms.uWind = wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float ph = modelMatrix[3][0] * 0.31 + modelMatrix[3][2] * 0.23; float h = max(0.0, position.y); float k = 0.016 * h * sqrt(h) / (1.0 + 0.05 * h * h);\n transformed.x += sin(uWind * 1.35 + ph + h * 0.22) * k + sin(uWind * 5.3 + position.x * 2.1 + position.z * 1.7 + ph) * ${flutter.toFixed(3)} * min(1.0, h * 0.5);\n transformed.z += cos(uWind * 1.05 + ph * 1.3 + h * 0.18) * k * 0.7; }`); };
  m.customProgramCacheKey = () => `garden${flutter}${soft}`; return m;
}
interface Kit { geo: Array<THREE.BufferGeometry | null>; mats: THREE.Material[]; ring: THREE.BufferGeometry; ringMat: THREE.MeshBasicMaterial }
const kits = new Map<string, Kit>(); let ringGeo: THREE.BufferGeometry | null = null;
function kitOf(ally: boolean, stage: Stage, variant: number): Kit {
  const key = `${ally ? 'a' : 'f'}${stage}${variant}`, old = kits.get(key); if (old) return old;
  const T = TONES[ally ? 'ally' : 'foe'], P = BUILD[stage](T, variant * 3 + stage), join = (l: THREE.BufferGeometry[]) => { if (!l.length) return null; const g = mergeGeometries(l)!; for (const q of l) q.dispose(); g.computeBoundingSphere(); return g; };
  if (!ringGeo) { ringGeo = new THREE.RingGeometry(0.72, 1, 48, 3).rotateX(-PI / 2); const p = ringGeo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), k = Math.sin(PI * S(0.72, 1, r)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } ringGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const k: Kit = { geo: [join(P.wood), join(P.leaf), join(P.glow), join(P.soil)], ring: ringGeo, mats: [
    windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 0), windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, side: THREE.DoubleSide, emissive: T.leafB, emissiveIntensity: 0.05 }), 0.03, true),
    windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: T.glow, emissiveIntensity: 1.5 }), 0.02), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })],
    ringMat: new THREE.MeshBasicMaterial({ color: T.ring, vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }) };
  kits.set(key, k); return k;
}
/** 한 단계의 모형을 다 자란 크기로 세운다. variant: 같은 단계라도 조금씩 다른 생김새(0~2) */
function standing(stage: Stage, ally: boolean, variant = 0): THREE.Group {
  const K = kitOf(ally, stage, ((variant % 3) + 3) % 3), g = new THREE.Group(); g.name = ['sprout', 'bush', 'tree'][stage];
  K.geo.forEach((q, i) => { if (!q) return; const m = new THREE.Mesh(q, K.mats[i]); m.castShadow = true; m.receiveShadow = i !== 2; m.frustumCulled = false; if (i === 3) m.name = 'soil'; g.add(m); });
  const ring = new THREE.Mesh(K.ring, K.ringMat); ring.scale.setScalar(PLANT_SIZE[stage].wide * (stage === 2 ? 0.34 : 0.56)); ring.position.y = 0.06; ring.renderOrder = 2; ring.name = 'ring'; g.add(ring);
  g.userData.stage = stage; return g;
}
export const sprout = (ally = true, variant = 0): THREE.Group => standing(0, ally, variant);
export const bush = (ally = true, variant = 0): THREE.Group => standing(1, ally, variant);
export const tree = (ally = true, variant = 0): THREE.Group => standing(2, ally, variant);
/** 자라는 정도 k(0~1)를 크기로: 먼저 위로 쑥 솟고 옆으로 퍼지며, 끝에서 살짝 넘쳤다 돌아온다 */
export function grow(g: THREE.Object3D, k: number): void {
  const t = Math.min(1, Math.max(0, k)), back = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, y = Math.max(1e-3, back(t)), w = Math.max(1e-3, back(S(0, 1, Math.min(1, t * 0.85)))); g.scale.set(w, y, w); g.visible = t > 0.001;
}
/** 바람의 시각을 맞춘다 (화면마다 한 번, 초) */
export function sway(t: number): void { wind.value = t; }
/** 나눠 쓰던 모양과 재질을 모두 버린다 (판이 끝날 때) */
export function disposeGarden(): void { for (const k of kits.values()) { for (const g of k.geo) g?.dispose(); for (const m of k.mats) m.dispose(); k.ringMat.dispose(); } kits.clear(); ringGeo?.dispose(); ringGeo = null; flakeGeo?.dispose(); flakeGeo = null; for (const m of flakeMats.values()) m.dispose(); flakeMats.clear(); }

const GROW = 0.75, FALL = 0.9, LEAVES = 7;
let flakeGeo: THREE.BufferGeometry | null = null; const flakeMats = new Map<boolean, THREE.Material>(), LP = new THREE.Vector3(), LS = new THREE.Vector3(), LQ = new THREE.Quaternion(), LE = new THREE.Euler(), LM = new THREE.Matrix4();
const flakeMat = (ally: boolean): THREE.Material => { let m = flakeMats.get(ally); if (!m) flakeMats.set(ally, m = new THREE.MeshLambertMaterial({ color: ally ? 0x7fae4a : 0xa8623a, side: THREE.DoubleSide })); return m; };
/**
 * 식물 한 그루. 규칙이 알려 주는 단계만 넣으면 돋아나고 · 다음 단계로 자라고 · 맞으면 흔들리고 · 꺾이면 쓰러져 스러진다.
 *   const p = new Plant(우리 편인가, 씨앗값); b3.stand(p.root, x, y); p.set(0, now);
 *   매 화면: p.update(now) · 맞으면 p.hit(now) · 꺾이면 p.fall(now) 뒤 p.gone 이 참이 되면 p.dispose()
 */
export class Plant {
  readonly root = new THREE.Group(); stage: Stage | -1 = -1;
  private cur: THREE.Group | null = null; private old: THREE.Group | null = null; private at = -9; private hitAt = -9; private hitK = 0; private fallAt = -1; private lean: number; private hits = 0; private leaves: THREE.InstancedMesh | null = null;
  constructor(readonly ally: boolean, private seed = 0) { this.lean = rnd(seed + 5) * PI * 2; this.root.rotation.y = rnd(seed) * PI * 2; }
  /** 단계를 정한다. 바뀌면 앞 모습이 오므라들며 새 모습이 돋는다. instant: 움직임 없이 바로 */
  set(stage: Stage, now: number, instant = false): void {
    if (stage === this.stage) return; if (this.old) this.root.remove(this.old); this.old = this.cur; this.cur = standing(stage, this.ally, Math.floor(rnd(this.seed + 2) * 3)); this.stage = stage; this.at = instant ? now - GROW : now; this.root.add(this.cur); grow(this.cur, instant ? 1 : 0);
    if (instant && this.old) { this.root.remove(this.old); this.old = null; }
  }
  /** 맞았다: k 세기(0~1) 만큼 휘청인다 */
  hit(now: number, k = 1): void { if (now >= this.hitAt && now - this.hitAt < 0.33) return; /* 한 바퀴 흔들린 뒤에만 다시 */ this.hitAt = now; this.hitK = 0.45 + 0.55 * k; if (this.hits++ % 2) this.lean += PI * 0.8; }
  /** 꺾였다(부서짐 · 시듦): 옆으로 쓰러지며 오그라든다 */
  fall(now: number): void { if (this.fallAt < 0) this.fallAt = now; }
  /** 다 스러졌다 */
  get gone(): boolean { return this.fallAt >= 0 && this.last - this.fallAt > FALL; }
  /** 지금 키 (체력 막대를 띄울 높이) */
  get top(): number { return this.stage < 0 ? 0 : PLANT_SIZE[this.stage].tall * (this.cur?.scale.y ?? 1); }
  private last = 0;
  update(now: number): void {
    this.last = now; const e = (now - this.at) / GROW;
    if (this.cur) grow(this.cur, e); if (this.old) { const k = 1 - S(0, 0.45, e); if (k <= 0.01) { this.root.remove(this.old); this.old = null; } else { this.old.scale.set(k * (1 + 0.25 * (1 - k)), k, k * (1 + 0.25 * (1 - k))); } }
    // 맞은 흔들림: 빠르게 떨다 잦아든다
    const h = now - this.hitAt, q = h >= 0 && h < 0.8 ? Math.sin(h * 19) * Math.exp(-h * 5.5) * (this.stage === 1 ? 0.4 : 0.27) * this.hitK : 0, squash = h >= 0 && h < 0.3 ? 0.13 * this.hitK * Math.sin(PI * h / 0.3) : 0;
    let tip = 0, sink = 1; if (this.fallAt >= 0) { const f = Math.min(1, (now - this.fallAt) / FALL); tip = 1.35 * Math.min(1, f / 0.5) ** 2.2 - (f > 0.5 ? 0.1 * Math.sin((f - 0.5) * 22) * Math.exp(-(f - 0.5) * 9) : 0); sink = 1 - S(0.6, 1, f); } /* 밑동이 꺾여 점점 빨리 넘어가고, 땅에 닿아 한 번 튄다 */
    // 흙과 고리는 땅에 남고, 줄기 위만 휘청이고 넘어간다
    const ax = Math.cos(this.lean), az = Math.sin(this.lean), flat = 1 - 0.3 * (1 - sink); for (const g of [this.cur, this.old]) if (g) for (const m of g.children) { if (m.name === 'ring') { m.visible = this.fallAt < 0 || now - this.fallAt < 0.12; continue; } if (m.name === 'soil') continue; m.rotation.x = (q + tip) * ax; m.rotation.z = (q * 0.6 + tip) * az; }
    this.root.scale.set((1 + squash) * flat, (1 - squash) * Math.max(1e-3, sink), (1 + squash) * flat); this.root.visible = sink > 0.004; this.scatter(h);
  }
  /** 맞은 자리에서 흩날리는 잎. 맞는 동안만 그린다 */
  private scatter(h: number): void {
    const on = h >= 0 && h < 0.75 && this.stage >= 0 && this.fallAt < 0; if (!on) { if (this.leaves) this.leaves.visible = false; return; }
    const L = this.leaves ??= new THREE.InstancedMesh(flakeGeo ??= new THREE.CircleGeometry(0.5, 5).scale(0.55, 1, 1), flakeMat(this.ally), LEAVES); L.visible = true; L.frustumCulled = false; if (L.parent !== this.root) this.root.add(L); const tall = PLANT_SIZE[this.stage as Stage].tall, big = 0.5 + 0.16 * Math.sqrt(tall);
    for (let i = 0; i < LEAVES; i++) { const w = i * 2.4 + this.hits * 1.7, v = 3 + 5 * rnd(i + this.hits), g = 1 - Math.exp(-h * 5), s = big * (1 - S(0.4, 0.75, h)) * (0.7 + 0.6 * rnd(i + 9)); LP.set(Math.cos(w) * (PLANT_SIZE[this.stage as Stage].wide * 0.36 + v * g * 0.6), Math.max(0.15, tall * (0.45 + 0.4 * rnd(i + 3)) + 4 * h - 9 * h * h), Math.sin(w) * (PLANT_SIZE[this.stage as Stage].wide * 0.36 + v * g * 0.6)); LQ.setFromEuler(LE.set(h * 9 + i, i, h * 7 * (i % 2 ? 1 : -1))); L.setMatrixAt(i, LM.compose(LP, LQ, LS.setScalar(Math.max(1e-3, s)))); }
    L.instanceMatrix.needsUpdate = true;
  }
  /** 장면에서 뗀다 (모양과 재질은 나눠 쓰는 것이라 버리지 않는다) */
  dispose(): void { this.leaves?.dispose(); this.leaves = null; this.root.removeFromParent(); this.root.clear(); this.cur = this.old = null; }
}
