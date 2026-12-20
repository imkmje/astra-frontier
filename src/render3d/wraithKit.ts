/**
 * 망령 공통 부품 (5.x 다시 지음): 덩어리 원뿔 대신 얇은 천 여러 겹으로 짓는 키 크고 가는 넋.
 * - 두건: 앞이 트인 얇은 고깔. 속은 빛을 먹는 어둠, 그 안에 작은 두 눈만 빛난다.
 * - 수의: 좁은 어깨에서 내려와 허리 아래로 갈래갈래 찢긴 띠가 되고, 띠 끝은 가늘게 흩어진다 (발 없음, 떠 있음).
 * - 띠 사이 틈으로 어두운 속과 은은한 넋빛이 비친다.
 * - 소매 밖으로 앙상한 뼈 팔·손가락.
 * 움직임(ph 0~1): 띠가 뒤로 끌리며 물결치고 몸이 살짝 오르내린다. sin(ph·2π) 정수배만 써서 0 과 1 이 이어진다.
 * 정점 수는 ph 와 상관없이 같다 (자세 섞기).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowMat } from './frontierModels';

export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));

/** 망령 한 벌의 재질 */
export interface WraithPal {
  cloth: THREE.Material;   // 겉천 (스스로 은은히)
  cloth2: THREE.Material;  // 짙은 안쪽 겹·어깨 망토
  core: THREE.Material;    // 옷 속 어둠 (희미한 넋빛)
  hollow: THREE.Material;  // 두건 속 완전한 어둠
  bone: THREE.Material;    // 뼈 팔·손
  eye: THREE.Material;     // 두 눈 (강조색)
  soul: THREE.Material;    // 틈으로 새는 반투명 넋빛
  flame: THREE.Material;   // 진한 넋불 (등불·심장)
}

const cloth = (hex: number, k: number) => std({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });

/** 에코: 흐릿한 청록·창백한 넋 */
export function echoPal(): WraithPal {
  return {
    cloth: cloth(0x6a9c93, 0.42), cloth2: cloth(0x2a4a45, 0.34),
    core: std({ color: 0x051010, emissive: 0x0f3a33, emissiveIntensity: 0.7, roughness: 1, side: THREE.DoubleSide }),
    hollow: std({ color: 0x010303, roughness: 1, metalness: 0 }),
    bone: std({ color: 0xcfe0d8, emissive: 0x9fe0d0, emissiveIntensity: 0.12, roughness: 0.7 }),
    eye: glowMat(0xd8fff6, 3.4),
    soul: std({ color: 0x8fe6d2, emissive: 0x9fe0d0, emissiveIntensity: 0.9, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
    flame: std({ color: 0xd8fff4, emissive: 0xc8fff2, emissiveIntensity: 3.0, roughness: 0.4 }),
  };
}
/** 카론: 잿빛 수의·누런 뼈·보랏빛 넋 */
export function charonPal(): WraithPal {
  return {
    cloth: cloth(0x9c978f, 0.25), cloth2: cloth(0x45424a, 0.22),
    core: std({ color: 0x07060a, emissive: 0x24183a, emissiveIntensity: 0.8, roughness: 1, side: THREE.DoubleSide }),
    hollow: std({ color: 0x020103, roughness: 1, metalness: 0 }),
    bone: std({ color: 0xd8ceb8, roughness: 0.8 }),
    eye: glowMat(0xe0d4ff, 3.4),
    soul: std({ color: 0xb8a8e8, emissive: 0xc4b8e8, emissiveIntensity: 0.9, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
    flame: std({ color: 0xeee6ff, emissive: 0xc4b8e8, emissiveIntensity: 3.0, roughness: 0.4 }),
  };
}

/** 움직임 위상: moving 이면 t = ph·2π, 서 있으면 정해진 한 자세 */
export function wraithPhase(ph: number): { moving: boolean; t: number; bob: number } {
  const moving = ph >= 0 && ph < 3;
  const t = moving ? (ph % 1) * TAU : 1.1;
  return { moving, t, bob: moving ? Math.sin(t) * 0.05 : 0 };
}

/** 부품 하나 놓기 */
export function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 묶음 하나 놓기 */
export function grp(p: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Group {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 두 점을 잇는 가는 기둥 (관절 공은 joint 일 때만) */
export function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 6, joint = false, open = false): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1, open), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  p.add(o);
  if (joint) { const j = new THREE.Mesh(new THREE.SphereGeometry(Math.max(r1, r2) * 1.1, seg, 4), m); j.position.copy(a); p.add(j); }
  return o;
}
/** 점들을 잇는 가는 관 (휜 자루·뼈) */
export function tube(p: THREE.Object3D, pts: THREE.Vector3[], r: number, m: THREE.Material, seg = 16, radial = 5, taper = 0): THREE.Mesh {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, radial, false);
  if (taper) { // 끝으로 갈수록 가늘게
    const pos = g.attributes.position as THREE.BufferAttribute, curve = new THREE.CatmullRomCurve3(pts), c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const f = Math.floor(i / (radial + 1)) / seg; curve.getPointAt(f, c);
      const k = 1 - taper * f;
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, c.z + (pos.getZ(i) - c.z) * k);
    }
    g.computeVertexNormals();
  }
  return put(p, g, m);
}

/** 재질별로 한 덩어리로 합친다 (장식 표시는 따로) */
export function flatten(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; decor: boolean; geos: THREE.BufferGeometry[] }>();
  const ids = new Map<THREE.Material, number>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let decor = false;
    for (let q: THREE.Object3D | null = m; q; q = q.parent) if (q.userData.decor) { decor = true; break; }
    const mat = m.material as THREE.Material;
    if (!ids.has(mat)) ids.set(mat, ids.size);
    const key = `${ids.get(mat)}${decor ? 'd' : ''}`;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups();
    g.applyMatrix4(m.matrixWorld);
    const b = buckets.get(key) ?? { mat, decor, geos: [] };
    b.geos.push(g); buckets.set(key, b);
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const me = new THREE.Mesh(b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false)!, b.mat);
    me.castShadow = !(b.mat as THREE.MeshStandardMaterial).transparent; me.receiveShadow = true;
    if (b.decor) me.userData.decor = true;
    out.add(me);
  }
  return out;
}

/* ───────────── 수의 ───────────── */

export interface RobeOpt {
  top: number;      // 목 높이
  hem: number;      // 띠가 갈라지기 시작하는 높이
  rSh: number;      // 어깨 반지름 (옆 방향)
  rHem: number;     // 아랫단 반지름
  strips: number;   // 찢긴 띠 수
  len: number;      // 띠 길이 (뒤쪽이 더 길다)
  trail?: number;   // 움직일 때 띠가 뒤로 끌리는 정도
  depth?: number;   // 앞뒤 납작함 (1 = 둥긂)
  open?: number;    // 앞섶 트임 (라디안, 0 = 닫힘) → 속 어둠이 보인다
  hunch?: number;   // 등을 굽힌 정도 (위쪽이 앞으로)
  seed?: number;
}

/** 찢긴 띠 하나: 아랫단 호(arc)에서 시작해 아래로 가늘어지는 휜 천 */
function stripGeo(a0: number, arc: number, r0: number, r1: number, y0: number, L: number, depth: number, k: number, t: number, trail: number, amp: number): THREE.BufferGeometry {
  const rows = 7, cols = 3, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols - 0.5;
      const a = a0 + u * arc * (1 - 0.92 * Math.pow(v, 1.25));       // 끝으로 갈수록 뾰족
      const r = r0 + (r1 - r0) * v + Math.cos(u * Math.PI) * 0.015;   // 가운데가 살짝 불룩 (천 주름)
      const s = Math.sin(t - v * 2.6 + k * 1.9);
      let x = Math.cos(a) * r * depth, z = Math.sin(a) * r, y = y0 - v * L;
      x += -trail * Math.pow(v, 1.5) + Math.cos(a) * amp * 0.5 * s * v;
      z += amp * s * v;
      y += trail * 0.35 * v * v;
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** 목에서 아랫단까지 몸통 천 + 속 어둠 + 찢긴 띠 + 띠 사이 넋빛. 띠 끝은 땅 근처까지 */
export function robe(p: THREE.Object3D, P: WraithPal, o: RobeOpt, t: number, moving: boolean): void {
  const depth = o.depth ?? 0.82, open = o.open ?? 0, hunch = o.hunch ?? 0, seed = o.seed ?? 0;
  const H = o.top - o.hem;
  // 몸통: 좁은 어깨 → 가슴 → 잘록한 허리 → 아랫단으로 퍼짐
  const prof = [[o.rHem, 0], [o.rHem * 0.8, H * 0.22], [o.rSh * 0.66, H * 0.5], [o.rSh * 0.9, H * 0.78], [o.rSh, H * 0.9], [o.rSh * 0.7, H * 0.98], [o.rSh * 0.3, H]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const body = (scale: number, m: THREE.Material, gap: number, down: number) => {
    const pr = prof.map((q) => new THREE.Vector2(q.x * scale, q.y));
    if (down) pr.unshift(new THREE.Vector2(o.rHem * scale * 0.6, -down));
    const g = new THREE.LatheGeometry(pr, 14, Math.PI / 2 + gap / 2, TAU - gap);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), f = 1 - Math.min(1, Math.max(0, y / H));
      const fold = 1 + 0.09 * Math.sin(a * 7 + seed) * f;            // 아래로 갈수록 깊어지는 세로 주름
      pos.setXYZ(i, x * depth * fold + hunch * Math.pow(Math.max(0, y / H), 2), y, z * fold);
    }
    g.computeVertexNormals();
    put(p, g, m, 0, o.hem, 0);
  };
  body(1, P.cloth, open, 0);
  body(0.84, P.core, 0, H * 0.25);                                     // 속 어둠 (앞섶 트임·띠 틈으로 보인다)
  // 찢긴 띠: 뒤쪽은 길고 앞쪽은 짧다. 겉천·짙은 천이 번갈아 겹친다
  const n = o.strips, trail = (o.trail ?? 0.35) * (moving ? 1 : 0.3), amp = moving ? 0.07 : 0.03;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + 0.35 + seed * 0.1;
    const back = -Math.cos(a);                                         // 1 = 뒤
    const L = o.len * (0.78 + 0.3 * back + 0.08 * Math.sin(k * 2.3 + seed));
    put(p, stripGeo(a, (TAU / n) * 1.25, o.rHem * 1.0, o.rHem * 0.55, o.hem + 0.02, L, depth, k, t, trail, amp), k % 2 ? P.cloth2 : P.cloth);
  }
  // 띠 안쪽 넋빛: 아랫단에서 땅 쪽으로 가늘어지는 반투명 빛기둥
  const glow = new THREE.LatheGeometry([new THREE.Vector2(0.01, -o.len * 0.6), new THREE.Vector2(o.rHem * 0.4, -o.len * 0.3), new THREE.Vector2(o.rHem * 0.7, 0), new THREE.Vector2(o.rHem * 0.5, H * 0.2)], 8);
  put(p, glow, P.soul, -trail * 0.3, o.hem, 0);
}

/** 어깨 망토: 목에서 어깨를 덮고 끝이 V 자로 해진 짧은 겹 */
export function mantle(p: THREE.Object3D, m: THREE.Material, top: number, r: number, drop: number, depth = 0.82, notches = 5, seed = 0): void {
  const pr = [[r, -drop], [r * 0.98, -drop * 0.55], [r * 0.85, -drop * 0.18], [r * 0.5, 0.02], [r * 0.25, 0.06]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pr, 16);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const low = Math.max(0, (-y - drop * 0.5) / (drop * 0.5));        // 아래 절반만 해진다
    const cut = Math.pow(Math.abs(Math.sin(a * notches * 0.5 + seed)), 0.6) * drop * 0.45 * low;
    pos.setXYZ(i, x * depth, y + cut, z);
  }
  g.computeVertexNormals();
  put(p, g, m, 0, top, 0);
}

/**
 * 두건: 앞에 갸름한 구멍이 뚫린 얇은 고깔 (뒤로 뾰족). 구멍 속은 완전한 어둠, 작은 두 눈.
 * 돌려준 묶음의 원점은 머리 가운데, +x 가 얼굴.
 */
export function hood(p: THREE.Object3D, P: WraithPal, x: number, y: number, r: number, pitch = -0.2, peak = 0.7, rimM?: THREE.Material, shellM?: THREE.Material): THREE.Group {
  const h = grp(p, x, y, 0, 0, 0, pitch);
  const ay = 0.78, az = 0.6;                                            // 얼굴 구멍 (위아래로 갸름)
  const src = new THREE.SphereGeometry(r, 16, 10, 0, TAU, 0, Math.PI * 0.8).toNonIndexed();
  const sp = src.attributes.position as THREE.BufferAttribute, keep: number[] = [];
  const c = new THREE.Vector3();
  for (let f = 0; f < sp.count; f += 3) {
    c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(sp, f + k));
    c.divideScalar(3 * r);
    if (c.x > 0 && (c.y / ay) ** 2 + (c.z / az) ** 2 < 1) continue;    // 얼굴 구멍
    for (let k = 0; k < 3; k++) keep.push(sp.getX(f + k), sp.getY(f + k), sp.getZ(f + k));
  }
  const tx = -0.92, ty = 0.4;                                         // 뾰족 끝이 향하는 쪽 (뒤 위)
  for (let i = 0; i < keep.length; i += 3) {
    let px = keep[i] / r, py = keep[i + 1] / r, pz = keep[i + 2] / r;
    const pr = px * tx + py * ty;
    if (pr > 0) { const k = peak * pr ** 3; px += tx * k; py += ty * k; pz *= 1 - 0.5 * Math.min(1, k); }   // 뒤로 늘어진 뾰족 끝
    const front = Math.max(0, px);
    px += 0.3 * front * Math.max(0, py + 0.1);                            // 이마 쪽이 앞으로 나와 얼굴을 덮는다 (차양)
    if (py < -0.2) { const d = -0.2 - py; py -= d * 0.8; pz *= 1 + d * 0.5; px -= d * 0.2; }   // 아래는 어깨로 흘러내린다
    keep[i] = px * r; keep[i + 1] = py * r; keep[i + 2] = pz * r * 0.92;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); g.computeVertexNormals();
  put(h, g, shellM ?? P.cloth2);
  // 구멍 둘레: 두툼하게 접힌 천 테
  put(h, new THREE.TorusGeometry(r * az * 0.95, r * 0.08, 4, 14).rotateY(Math.PI / 2).scale(1, (ay / az) * 1.12, 0.9), rimM ?? P.cloth, r * 0.64, 0, 0);
  // 속 어둠 + 두 눈
  put(h, new THREE.SphereGeometry(r * 0.74, 10, 6), P.hollow, -r * 0.08, -r * 0.04, 0);
  for (const s of [-1, 1]) put(h, new THREE.SphereGeometry(r * 0.13, 6, 4).scale(0.5, 0.6, 1), P.eye, r * 0.62, -r * 0.08, s * r * 0.22);
  return h;
}

/** 소매: 어깨 → 팔꿈치 → 소맷부리로 이어진 속 빈 천 관. 소맷부리는 넓게 벌어지고 아래쪽이 늘어진다 */
export function sleeve(p: THREE.Object3D, m: THREE.Material, pts: THREE.Vector3[], r0: number, rEnd: number, droop: number): void {
  const seg = 8, radial = 7, curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const f = Math.floor(i / (radial + 1)) / seg; curve.getPointAt(f, c);
    const rr = f < 0.55 ? r0 * (1 - 0.15 * f) : r0 * 0.92 + (rEnd - r0 * 0.92) * ((f - 0.55) / 0.45) ** 1.6;
    v.fromBufferAttribute(pos, i).sub(c);                                  // 단위 반지름 방향
    const low = Math.max(0, -v.y);                                          // 아래쪽일수록 더 늘어진다
    const drop = f > 0.6 ? droop * ((f - 0.6) / 0.4) ** 2 * (0.25 + 0.75 * low) : 0;
    pos.setXYZ(i, c.x + v.x * rr, c.y + v.y * rr - drop, c.z + v.z * rr);
  }
  g.computeVertexNormals();
  put(p, g, m);
}

/** 뼈 손: 손목 wr 에서 dir 쪽으로 손가락 n 개, curl 만큼 안으로 굽는다 */
export function boneHand(p: THREE.Object3D, m: THREE.Material, wr: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, size: number, curl = 0.6, n = 4, spread = 1): void {
  const d = dir.clone().normalize(), side = new THREE.Vector3().crossVectors(d, up).normalize(), u = new THREE.Vector3().crossVectors(side, d).normalize();
  const palm = wr.clone().addScaledVector(d, size * 0.32);
  rod(p, wr, palm, size * 0.08, size * 0.1, m, 4, false, true);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * size * 0.14 * spread;
    const base = palm.clone().addScaledVector(side, o);
    const d1 = d.clone().addScaledVector(side, o / size * 0.8).addScaledVector(u, -curl * 0.5).normalize();
    const j1 = base.clone().addScaledVector(d1, size * 0.4);
    const d2 = d1.clone().addScaledVector(u, -curl).normalize();
    const tip = j1.clone().addScaledVector(d2, size * 0.38);
    rod(p, palm, base, size * 0.05, size * 0.05, m, 3, false, true);
    rod(p, base, j1, size * 0.045, size * 0.04, m, 3, false, true);
    rod(p, j1, tip, size * 0.04, size * 0.008, m, 3, false, true);
  }
}

/** 소매 + 뼈 팔뚝 + 손: 어깨 sh → 팔꿈치 el → 손목 wr. 소매는 팔꿈치 아래에서 넓게 벌어져 늘어진다 */
export function arm(p: THREE.Object3D, P: WraithPal, sh: THREE.Vector3, el: THREE.Vector3, wr: THREE.Vector3, r: number, hand: { dir: THREE.Vector3; up?: THREE.Vector3; size: number; curl?: number; n?: number; spread?: number }, sleeveM?: THREE.Material): void {
  const cuff = el.clone().lerp(wr, 0.55);
  sleeve(p, sleeveM ?? P.cloth2, [sh, sh.clone().lerp(el, 0.6), el, cuff], r, r * 2.1, r * 1.6);
  rod(p, el.clone().lerp(wr, 0.2), wr, r * 0.3, r * 0.24, P.bone, 4);   // 앙상한 팔뚝
  boneHand(p, P.bone, wr, hand.dir, hand.up ?? V(0, 1, 0), hand.size, hand.curl ?? 0.6, hand.n ?? 4, hand.spread ?? 1);
}

/** 사슬: a → b 로 늘어진 고리들 (가운데가 처진다) */
export function chain(p: THREE.Object3D, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, sag: number, links: number, r: number): void {
  const n = links;                                                      // 고리 수는 자세와 상관없이 같다 (자세 섞기)
  const prev = a.clone(), c = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    c.copy(a).lerp(b, f); c.y -= Math.sin(f * Math.PI) * sag;
    d.subVectors(c, prev);
    const o = put(p, new THREE.TorusGeometry(r, r * 0.28, 3, 5).scale(1.35, 1, 1), m, (c.x + prev.x) / 2, (c.y + prev.y) / 2, (c.z + prev.z) / 2);
    o.quaternion.setFromUnitVectors(V(1, 0, 0), d.clone().normalize());
    if (i % 2) o.rotateX(Math.PI / 2);
    prev.copy(c);
  }
}
