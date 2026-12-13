/**
 * 거대 모체 (아르케, 공생 군체) 다시 지음.
 * 부풀어 오른 알집 배를 끌고 가는 군체의 어미. 여섯 다리가 세 개씩 번갈아 딛는 걸음(삼각 걸음)으로 실제로 걷고,
 * 알집은 숨 쉬듯 부풀었다 꺼지며 옆구리 물집 속 알들이 차례로 빛난다(배를 따라 흐르는 맥박).
 * 앞의 두 망치 앞발은 들어 올려 흔들고, 큰 턱은 여닫히며, 더듬이와 배 밑 촉수·꼬리 산란관이 물결친다.
 * 앞이 +x, 위가 +y. 부품은 재질별로 한 덩어리로 합친다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bumpy, chitin, glowMat } from '../frontierModels';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0);
const sphere = (sx: number, sy: number, sz: number, w = 16, h = 12) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 세운 원기둥(y 축) */
const cyl = (rt: number, rb2: number, h: number, seg = 14) => new THREE.CylinderGeometry(rt, rb2, h, seg);
const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s));

/** 재질별로 부품을 모아 한 덩어리씩 합치는 조립대. sub() 로 자식 좌표계를 만든다 */
class Kit {
  constructor(private base = new THREE.Matrix4(), private parts = new Map<THREE.Material, THREE.BufferGeometry[]>(), private decor = new Set<THREE.Material>()) {}
  sub(m: THREE.Matrix4): Kit { return new Kit(this.base.clone().multiply(m), this.parts, this.decor); }
  /** 이 좌표계의 점을 바깥(모델) 좌표로 */
  world(p: THREE.Vector3): THREE.Vector3 { return p.clone().applyMatrix4(this.base); }
  markDecor(m: THREE.Material): void { this.decor.add(m); }
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4): void {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(this.base.clone().multiply(m));
    const l = this.parts.get(mat) ?? []; l.push(g); this.parts.set(mat, l);
  }
  put(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void { this.add(geo, mat, M(x, y, z, rx, ry, rz)); }
  /** a → b 로 뻗은 원기둥(굵기 r1 → r2), j>0 이면 a 에 관절 공 */
  tube(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, mat: THREE.Material, seg = 12, j = 0): void {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
    this.add(cyl(r2, r1, len, seg), mat, new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), q, V(1, 1, 1)));
    if (j > 0) this.add(sphere(j, j, j, seg, 8), mat, M(a.x, a.y, a.z));
  }
  /** 위치 p 에서 +x 가 dir 을 보도록 놓는다 */
  aim(geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3, dir: THREE.Vector3): void {
    const q = new THREE.Quaternion().setFromUnitVectors(X, dir.clone().normalize());
    this.add(geo, mat, new THREE.Matrix4().compose(p, q, V(1, 1, 1)));
  }
  group(): THREE.Group {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const o = new THREE.Mesh(mergeGeometries(list, false)!, mat);
      const sm = mat as THREE.MeshStandardMaterial;
      const glowing = !!sm.emissive && sm.emissiveIntensity > 1 && sm.emissive.getHex() !== 0;
      o.castShadow = !glowing && !mat.transparent; o.receiveShadow = !glowing;
      if (this.decor.has(mat)) o.userData.decor = true;
      g.add(o);
    }
    return g;
  }
}

/** 두 마디 다리 풀이: 엉덩이 a, 끝 c, 마디 길이 l1·l2, 무릎이 pole 쪽으로 꺾인다 → [무릎, 실제 끝] */
function ik(a: THREE.Vector3, c: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const d = c.clone().sub(a); const full = d.length(); const dn = d.clone().divideScalar(full || 1);
  const dist = Math.min(full, (l1 + l2) * 0.995);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(dn, -pole.dot(dn)).normalize();
  const knee = a.clone().addScaledVector(dn, x).addScaledVector(p, h);
  return [knee, knee.clone().add(c.clone().sub(knee).normalize().multiplyScalar(l2))];
}
/** 걸음 한 주기 p(0~1): 딛는 동안(duty) 발이 앞→뒤로 미끄러지고, 나머지 동안 들어 올려 앞으로 → [앞뒤, 높이, 드는 정도 0~1] */
function step(p: number, duty: number, stride: number, lift: number): [number, number, number] {
  p = ((p % 1) + 1) % 1;
  if (p < duty) return [stride * (0.5 - p / duty), 0, 0];
  const t = (p - duty) / (1 - duty), s = t * t * (3 - 2 * t), u = Math.sin(Math.PI * t);
  return [stride * (-0.5 + s), u * lift, u];
}

/** 젖은 점액 막: 반들거리고 살짝 비친다 (제 색을 지킨다) */
const slime = (hex: number, op = 0.6, glow = 0.35) => kitMat(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
  emissive: hex, emissiveIntensity: glow, transparent: true, opacity: op, depthWrite: false }));
/** 반쪽 껍질(위가 둥근 판): 등딱지 판에 쓴다 */
const halfShell = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(sx, sy, sz);

function build(ph: number): THREE.Group {
  const walk = ph >= 0, P = walk ? ph * TAU : 0.9;
  const shell = chitin(0x3a4420), sac = chitin(0x7a7444), pale = chitin(0x9a9256), dark = chitin(0x262c16);
  const glow = glowMat(0xb8e05a, 2.4), yolk = kitMat(glowMat(0xd6ff6a, 2.2)), eye = glowMat(0xe8ff9a, 3.2);
  const membrane = slime(0x9cbf52, 0.55, 0.3), goo = slime(0x6c9a22, 0.8, 0.25);
  const bone = kitMat(new THREE.MeshStandardMaterial({ color: 0xd8cfa6, roughness: 0.5, metalness: 0.05 }));
  const root = new Kit();

  // ── 몸의 움직임: 삼각 걸음이라 한 주기에 두 번 살짝 오르내리고, 좌우로 조금 기운다
  const bob = walk ? 0.06 * Math.cos(TAU * 2 * ph) : 0;
  const roll = walk ? 0.035 * Math.sin(P) : 0;
  const BY = 2.35 + bob;
  const B = root.sub(M(0, BY, 0, roll, 0, 0));
  const breath = walk ? Math.sin(P * 2) : 0;                                     // 숨: 한 주기에 두 번

  // ── 알집 배: 뒤로 늘어진 거대한 주머니. 몸과 따로 살짝 좌우로 흔들리며 숨 쉰다
  const sway = walk ? 0.07 * Math.sin(P - 1.2) : 0;
  const A = B.sub(M(-0.4, 0.15, 0, 0, sway, 0.1)).sub(M(-1.0, 0.3, 0, 0, 0, 0, 0.9)).sub(new THREE.Matrix4().makeScale(1 + 0.035 * breath, 1 + 0.05 * breath, 1 + 0.045 * breath));
  A.put(bumpy(sphere(2.45, 1.55, 1.85, 28, 18), 0.05, 2.5, 9), sac, 0, 0, 0);
  // 등딱지 판: 앞에서 뒤로 겹쳐 덮인 반쪽 껍질 여섯 (뒤로 갈수록 작다)
  for (let i = 0; i < 6; i++) {
    const t = i / 5, x = 1.55 - i * 0.68, w = Math.sin(Math.acos(Math.max(-0.95, Math.min(0.95, x / 2.5))));
    A.put(bumpy(halfShell(0.36, 0.42, 1.78 * w + 0.1), 0.04, 4, i), shell, x, 1.52 * w - 0.32, 0, 0, 0, -0.3 + t * 0.6);
    A.put(halfShell(0.2, 0.36, 1.5 * w + 0.05), pale, x + 0.22, 1.52 * w - 0.36, 0, 0, 0, -0.3 + t * 0.6);
    for (const z of [-1, 0, 1]) A.put(new THREE.ConeGeometry(0.07, 0.38 - Math.abs(z) * 0.12, 5), bone, x - 0.1, 1.55 * w + 0.12 - Math.abs(z) * 0.25, z * 0.7 * w, z * -0.5, 0, 0.3);   // 등 가시
  }
  // 옆구리 물집: 반투명 막 속의 알이 맥박에 따라 차례로 부푼다(뒤로 흐르는 물결)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) {
    const x = 1.3 - i * 0.62 + k * 0.28, yy = -0.15 + k * 0.5 - Math.abs(i - 2) * 0.05;
    const zz = s * (1.72 - Math.abs(x) * 0.17 - k * 0.12);
    const pulse = walk ? 0.5 + 0.5 * Math.sin(P * 2 - i * 1.25 - k) : 0.5;
    const r = 0.27 + 0.06 * pulse;
    A.put(sphere(r, r * 0.95, r * 0.6, 12, 8), yolk, x, yy, zz * 0.98);
    A.put(sphere(r * 1.35, r * 1.3, r * 0.95, 14, 10), membrane, x, yy, zz);
  }
  // 빛나는 핏줄: 물집 위를 따라 길게 뻗는다
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) { const x = 1.9 - i * 0.68; const e = Math.sqrt(Math.max(0.05, 1 - (x / 2.45) ** 2)); const yy = 0.55 + k * 0.35 + Math.sin(i * 1.7 + k) * 0.1; pts.push(V(x, yy * e, s * 1.85 * e * Math.sqrt(Math.max(0, 1 - (yy / 1.55) ** 2)) * 1.01)); }
    A.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.035 + (walk ? 0.012 * (1 + breath) : 0.012), 5), glow, new THREE.Matrix4());
  }
  // 숨구멍: 등 가장자리를 따라 빛나는 고리
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = 1.0 - i * 0.75; const z = s * 1.35 * Math.sqrt(Math.max(0.1, 1 - (x / 2.5) ** 2));
    A.put(new THREE.TorusGeometry(0.11, 0.035, 5, 10), glow, x, 0.95, z, Math.PI / 2 - s * 0.7, 0, 0);
  }
  // 배 밑 촉수: 늘어져 걸음에 따라 물결친다
  for (let i = 0; i < 6; i++) {
    const x = 0.9 - i * 0.55, z = (i % 2 ? 1 : -1) * (0.35 + (i % 3) * 0.25), ph0 = i * 1.1;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 4; k++) { const d = k / 4; pts.push(V(x - d * 0.5 + Math.sin(P + ph0 + d * 2) * 0.2 * d, -1.3 - d * 0.75 + d * d * 0.2, z + Math.cos(P + ph0 + d * 2.5) * 0.25 * d)); }
    A.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.07, 6), goo, new THREE.Matrix4());
    const e = pts[4]; A.put(sphere(0.09, 0.12, 0.09, 8, 6), glow, e.x, e.y - 0.05, e.z);
  }
  // 꼬리 산란관: 마디진 관이 위아래로 꿈틀대며 끝에서 빛나는 알이 맺힌다
  { const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) { const d = k / 6; pts.push(V(-2.2 - d * 1.0, -0.3 - d * 0.9 + Math.sin(P - d * 2.4) * 0.22 * d, Math.sin(P * 1 - d * 2) * 0.28 * d)); }
    const c = new THREE.CatmullRomCurve3(pts);
    for (let k = 0; k < 7; k++) { const p = c.getPoint(k / 6.5), tg = c.getTangent(k / 6.5), r = 0.34 - k * 0.035; const q = new THREE.Quaternion().setFromUnitVectors(Y, tg); A.add(cyl(r * 0.85, r, 0.3, 12), k % 2 ? shell : sac, new THREE.Matrix4().compose(p, q, V(1, 1, 1))); }
    const e = c.getPoint(1); A.put(sphere(0.17, 0.22, 0.17, 10, 8), yolk, e.x - 0.05, e.y - 0.1, e.z);
    A.put(sphere(0.25, 0.3, 0.25, 10, 8), membrane, e.x - 0.05, e.y - 0.1, e.z); }
  // 등에 업힌 새끼 셋
  for (const [x, z, a] of [[0.6, 0.55, 0.4], [-0.5, -0.6, -0.3], [-1.3, 0.35, 0.9]] as const) {
    const y = 1.5 * Math.sin(Math.acos(Math.max(-0.95, Math.min(0.95, x / 2.5)))) + 0.05 + (walk ? 0.03 * Math.sin(P * 2 + x) : 0);
    const c = A.sub(M(x, y, z, 0, a, 0));
    c.put(bumpy(sphere(0.3, 0.15, 0.26, 10, 8), 0.1, 6, 3), shell, 0, 0, 0);
    c.put(sphere(0.07, 0.05, 0.07, 6, 4), glow, -0.05, 0.13, 0);
    for (const s of [-1, 1]) for (const dx of [-0.12, 0.08]) c.tube(V(dx, 0, s * 0.18), V(dx * 1.6, -0.12, s * 0.36), 0.025, 0.02, dark, 5);
  }

  // ── 가슴: 갑판이 겹친 단단한 몸통 + 목깃 가시
  B.put(bumpy(sphere(0.95, 0.75, 0.85, 20, 14), 0.05, 4, 3), shell, 0.75, 0.05, 0);
  B.put(bumpy(halfShell(0.85, 0.55, 0.9), 0.04, 5, 2), dark, 0.7, 0.35, 0, 0, 0, -0.15);
  B.put(halfShell(0.6, 0.45, 0.72), pale, 1.25, 0.25, 0, 0, 0, -0.5);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.45; B.put(new THREE.ConeGeometry(0.08, 0.5, 5), bone, 1.0, 0.75 + Math.cos(a) * 0.1, Math.sin(a) * 0.7, Math.sin(a) * 0.6, 0, 0.55); }
  B.put(sphere(0.55, 0.32, 0.6, 14, 10), dark, 0.55, -0.55, 0);                      // 배 아래판

  // ── 머리: 낮고 넓은 머리, 빛나는 눈 무리, 여닫히는 큰 턱, 흔들리는 더듬이, 흐르는 침
  const jaw = walk ? 0.22 + 0.2 * Math.sin(P * 2) : 0.3;
  const H = B.sub(M(1.85, -0.12, 0, 0, walk ? 0.05 * Math.sin(P + 0.6) : 0, -0.12)).sub(M(0, 0, 0, 0, 0, 0, 1.3));
  H.put(bumpy(sphere(0.55, 0.42, 0.55, 18, 12), 0.05, 5, 7), shell, 0, 0, 0);
  H.put(halfShell(0.5, 0.25, 0.58), pale, 0.05, 0.2, 0, 0, 0, -0.25);
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of [[0.42, 0.15, 0.2, 0.07], [0.35, 0.25, 0.32, 0.05], [0.47, 0.03, 0.32, 0.045]] as const) H.put(sphere(r, r, r, 8, 6), eye, x, y, s * z);
    // 큰 턱: 세 마디로 안쪽으로 휜 낫 (여닫힌다)
    const J = H.sub(M(0.42, -0.22, s * 0.25, 0, -s * jaw, 0));
    J.tube(V(0, 0, 0), V(0.4, -0.05, s * 0.15), 0.11, 0.08, dark, 8, 0.12);
    J.tube(V(0.4, -0.05, s * 0.15), V(0.75, -0.05, 0), 0.08, 0.05, bone, 8);
    J.tube(V(0.75, -0.05, 0), V(0.82, -0.03, -s * 0.15), 0.05, 0.01, bone, 6);
    // 더듬이: 두 마디, 걸음에 따라 흔들린다
    const w = walk ? Math.sin(P + s) * 0.25 : 0;
    const a0 = V(0.35, 0.3, s * 0.18), a1 = V(0.75, 0.95 + w * 0.15, s * (0.4 + w * 0.1)), a2 = V(-0.15 + w * 0.2, 1.45, s * (0.95 - w * 0.2));
    H.tube(a0, a1, 0.04, 0.03, shell, 6); H.tube(a1, a2, 0.03, 0.012, pale, 6);
    H.put(sphere(0.04, 0.04, 0.04, 6, 4), glow, a2.x, a2.y, a2.z);
  }
  { const d = walk ? 0.1 * Math.sin(P * 2) : 0;                                      // 침 방울
    H.tube(V(0.5, -0.3, 0.05), V(0.52, -0.62 - d, 0.05), 0.04, 0.015, goo, 6); H.put(sphere(0.05, 0.07, 0.05, 6, 4), goo, 0.52, -0.66 - d, 0.05); }

  // ── 망치 앞발: 들어 올려 흔드는 굵은 앞다리, 끝에 갑각 망치(내리찍는 무기)
  for (const s of [-1, 1]) {
    const lift = walk ? Math.sin(P + (s > 0 ? 0 : Math.PI)) : 0;
    const sh = V(1.3, 0.15, s * 0.65), el = V(1.45 + lift * 0.15, 1.35 + lift * 0.25, s * 1.3), wr = V(2.45 + lift * 0.3, 0.95 + lift * 0.45, s * 1.15);
    B.tube(sh, el, 0.26, 0.22, shell, 10, 0.3); B.tube(el, wr, 0.22, 0.17, sac, 10, 0.25);
    for (let k = 0; k < 3; k++) B.put(new THREE.ConeGeometry(0.06, 0.3, 5), bone, el.x - 0.25 + k * 0.12, el.y + 0.25 - k * 0.04, el.z + s * 0.05, 0, 0, 0.5);   // 팔꿈치 가시
    for (let k = 0; k < 3; k++) { const p = el.clone().lerp(wr, 0.25 + k * 0.25); B.put(new THREE.ConeGeometry(0.05, 0.25, 4), bone, p.x, p.y + 0.15, p.z, 0, 0, 0.6); }
    const hm = B.sub(M(wr.x, wr.y, wr.z, 0, 0, -0.9 - lift * 0.3));
    hm.put(bumpy(sphere(0.45, 0.58, 0.46, 14, 10), 0.08, 6, 5 + s), dark, 0.1, -0.25, 0);
    hm.put(halfShell(0.42, 0.28, 0.44), pale, 0.25, -0.25, 0, 0, 0, -Math.PI / 2);
    hm.put(sphere(0.12, 0.12, 0.12, 8, 6), glow, 0.45, -0.1, 0);
    for (const dz of [-0.25, 0, 0.25]) hm.put(new THREE.ConeGeometry(0.09, 0.42, 5).rotateZ(Math.PI), bone, 0.12, -0.95, dz);
  }

  // ── 걷는 다리 셋 쌍: 셋씩 번갈아 딛는다. 넓적다리는 높이 솟고, 발끝은 갈고리
  const HX = [1.1, 0.55, 0.0], spread = [1.25, 0.15, -1.35];
  HX.forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up, sw] = walk ? step(ph + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5, 0.55, 1.0, 0.6) : [0, 0, 0];
      const hip = B.world(V(hx, -0.15, s * 0.6));
      const foot = V(hx + spread[i] + dx, 0.02 + up, s * (2.45 - Math.abs(i - 1) * 0.2));
      const tar = foot.clone().add(V(-0.05, 0.55 + sw * 0.1, -s * 0.12));
      const [knee, end] = ik(hip, tar, 1.9, 2.15, V(0, 1, s * 0.3));
      root.tube(hip, knee, 0.22, 0.15, shell, 9, 0.24);
      root.tube(knee, end, 0.15, 0.09, sac, 9, 0.18);
      const kd = end.clone().sub(knee); for (let k = 0; k < 3; k++) { const p = knee.clone().addScaledVector(kd, 0.2 + k * 0.22); root.tube(p, p.clone().addScaledVector(kd, 0.05), 0.15 - k * 0.015, 0.15 - k * 0.015, dark, 9); }   // 정강이 마디 띠
      root.tube(end, foot.clone().add(V(0.08 + sw * 0.15, 0, 0)), 0.07, 0.02, bone, 7, 0.08);
      const mid = hip.clone().lerp(knee, 0.55); root.put(new THREE.ConeGeometry(0.06, 0.32, 5), bone, mid.x, mid.y + 0.12, mid.z, 0, 0, 0.4);   // 넓적다리 가시
    }
  });
  return root.group();
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { arc_mother: build };
