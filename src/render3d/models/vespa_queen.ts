/**
 * 기생 여왕 (베스파, 공생 기생 군락) 다시 지음.
 * 허리가 잘록한 거대한 말벌 여왕. 여섯 다리가 셋씩 번갈아 디디며 걷고, 높이 쳐든 가슴 위로
 * 상아빛 뿔 왕관과 빛나는 겹눈, 여닫히는 턱, 접었다 펴는 낫 앞발을 달았다.
 * 뒤로 길게 끌리는 산란관 배는 좌우로 물결치며 마디마다 알 띠가 차례로 부풀고(꿈틀대는 맥박),
 * 끝의 산성 주머니가 빛난다. 네 장의 반투명 날개는 떨고, 가슴 밑의 기생 촉수가 흔들린다.
 * 앞이 +x, 위가 +y. 부품은 재질별로 한 덩어리로 합친다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { chitin, glowMat } from '../frontierModels';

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

/** 반투명 날개막: 양면, 깊이 쓰기 없음 (제 색을 지킨다) */
const wingMat = (hex: number, op = 0.32) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.15, transparent: true, opacity: op, roughness: 0.2, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
const shape = (pts: number[][]) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));

function build(ph: number): THREE.Group {
  const walk = ph >= 0, P = walk ? ph * TAU : 0.7;
  const shell = chitin(0x3c1820), band = chitin(0x86304a), dark = chitin(0x24101a), soft = chitin(0x9a4a5c);
  const bone = kitMat(new THREE.MeshStandardMaterial({ color: 0xe0cdb0, roughness: 0.45, metalness: 0.05 }));
  const glow = glowMat(0xff6fb5, 3), egg = kitMat(glowMat(0xff7ab8, 1.4)), eye = kitMat(new THREE.MeshStandardMaterial({ color: 0xff4f9a, emissive: 0xff3d8c, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.2, flatShading: true }));
  const wingA = wingMat(0xffc2d6, 0.5), vein = kitMat(new THREE.MeshStandardMaterial({ color: 0x5a2434, roughness: 0.5, side: THREE.DoubleSide }));
  const root = new Kit();

  const bob = walk ? 0.05 * Math.cos(TAU * 2 * ph) : 0;
  const roll = walk ? 0.03 * Math.sin(P) : 0;
  const BY = 1.75 + bob;
  const B = root.sub(M(0, BY, 0, roll, 0, 0));

  // ── 산란관 배: 잘록한 허리 뒤로 마디 여덟. 옆으로 물결치고, 알 띠가 앞에서 뒤로 차례로 부푼다
  const N = 8;
  const spine = (t: number) => {
    const w = walk ? Math.sin(P - t * 3.2) * 0.38 * t : 0.1 * t;
    return V(-0.55 - t * 2.9, -0.05 - t * 0.6 + t * t * t * 0.75, w);
  };
  B.tube(V(-0.1, 0.25, 0), V(-0.6, 0, 0), 0.16, 0.14, dark, 8, 0.2);                                  // 허리
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, p = spine(t), q = spine(t + 0.02);
    const dir = p.clone().sub(q).normalize();
    const pulse = walk ? 0.5 + 0.5 * Math.sin(P * 2 - i * 0.9) : 0.5;
    const r = (0.3 + 0.48 * Math.sin(Math.PI * (t * 0.8 + 0.12))) * (1 + 0.07 * pulse);
    const S = B.sub(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(X, dir), V(1, 1, 1)));
    S.put(sphere(0.3, r * 0.92, r, 18, 12), i % 2 ? soft : band, 0, 0, 0);                         // 마디 통
    S.put(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.24, r * 0.45, r * 0.8), i % 2 ? dark : shell, 0.06, r * 0.52, 0);   // 등판
    S.put(new THREE.TorusGeometry(r * 0.9, 0.025 + 0.035 * pulse, 5, 18).rotateY(Math.PI / 2), egg, -0.13, -r * 0.08, 0);   // 알 띠
    for (const s of [-1, 1]) S.put(sphere(0.07, 0.07 + 0.03 * pulse, 0.07, 8, 6), glow, -0.05, r * 0.25, s * r * 0.92);   // 옆 숨구멍
    if (i % 2 === 0) S.put(new THREE.ConeGeometry(0.05, 0.3 - t * 0.1, 5), bone, 0.05, r * 0.95, 0, 0, 0, 0.5);           // 등 가시
  }
  // 끝: 산성 주머니와 침
  { const p = spine(1.04), d = p.clone().sub(spine(0.98)).normalize();
    const T = B.sub(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(X, d), V(1, 1, 1)));
    const k = walk ? 1 + 0.12 * Math.sin(P * 2 + 1) : 1;
    T.put(sphere(0.3 * k, 0.26 * k, 0.26 * k, 12, 10), glow, -0.05, 0, 0);
    T.put(new THREE.ConeGeometry(0.08, 0.55, 6).rotateZ(Math.PI / 2), bone, 0.35 * -1 - 0.15, 0, 0); }

  // ── 가슴: 높이 쳐들었다. 겹친 갑판, 등 위 알주머니 셋, 목깃
  B.put(sphere(0.62, 0.7, 0.58, 20, 14), shell, 0.2, 0.4, 0);
  B.put(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.6, 0.45, 0.55), dark, 0.1, 0.65, 0, 0, 0, 0.35);
  B.put(sphere(0.42, 0.45, 0.46, 16, 12), band, 0.55, 0.95, 0);
  for (const [x, z, r] of [[-0.05, 0.25, 0.17], [-0.1, -0.22, 0.15], [0.2, 0, 0.13]] as const) {
    const k = walk ? 1 + 0.15 * Math.sin(P * 2 + x * 5) : 1;
    B.put(sphere(r * k, r * k, r * k, 10, 8), egg, x, 1.05, z);
  }
  for (let i = 0; i < 4; i++) B.put(new THREE.ConeGeometry(0.05, 0.3, 5), bone, -0.3 + i * 0.16, 1.08 - i * 0.02, 0, 0, 0, 0.7);

  // ── 머리: 목 위의 머리. 상아 뿔 왕관, 겹눈, 여닫는 턱
  const H = B.sub(M(0.85, 1.45, 0, 0, walk ? 0.06 * Math.sin(P + 0.5) : 0, -0.15 + (walk ? 0.04 * Math.sin(P * 2) : 0)));
  B.tube(V(0.5, 1.05, 0), V(0.85, 1.4, 0), 0.2, 0.17, dark, 8);                                      // 목
  H.put(sphere(0.38, 0.33, 0.36, 18, 12), shell, 0, 0, 0);
  H.put(sphere(0.2, 0.18, 0.2, 12, 8), band, 0.3, -0.12, 0);                                         // 얼굴판
  for (const s of [-1, 1]) {
    H.put(new THREE.IcosahedronGeometry(1, 1).scale(0.2, 0.25, 0.13), eye, 0.17, 0.04, s * 0.26, s * 0.3, 0, 0.2);   // 겹눈 (면이 진 빛)
    H.put(sphere(0.04, 0.04, 0.04, 6, 4), eye, 0.3, 0.27, s * 0.08);
    const j = walk ? 0.25 + 0.25 * Math.sin(P * 2 + 1) : 0.3;
    const J = H.sub(M(0.38, -0.2, s * 0.12, 0, -s * j, 0));
    J.tube(V(0, 0, 0), V(0.3, -0.06, s * 0.1), 0.06, 0.04, dark, 6, 0.07);
    J.tube(V(0.3, -0.06, s * 0.1), V(0.42, -0.08, -s * 0.06), 0.04, 0.01, bone, 6);
  }
  // 뿔 왕관: 뒤로 젖혀 둥글게 솟은 상아 뿔 일곱
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.45, len = 0.85 - Math.abs(i - 3) * 0.1;
    H.put(new THREE.ConeGeometry(0.065, len, 6).translate(0, len / 2, 0), bone, -0.1 - Math.cos(a) * 0.05, 0.2, Math.sin(a) * 0.3, Math.sin(a) * -1.15, 0, 0.6);
  }
  H.put(new THREE.TorusGeometry(0.27, 0.045, 6, 18).rotateX(Math.PI / 2), band, -0.05, 0.2, 0, 0, 0, 0.35);
  H.put(sphere(0.07, 0.07, 0.07, 8, 6), glow, -0.02, 0.33, 0);                                       // 왕관 보석

  // ── 낫 앞발: 접혀 들린 두 마디 낫, 걸음에 맞춰 조금씩 펴졌다 접힌다
  for (const s of [-1, 1]) {
    const k = walk ? Math.sin(P + (s > 0 ? 0 : Math.PI)) : 0;
    const sh = V(0.55, 0.8, s * 0.38), el = V(1.0 + k * 0.1, 1.55 + k * 0.1, s * 0.62);
    B.tube(sh, el, 0.1, 0.08, shell, 8, 0.12);
    const blade = B.sub(M(el.x, el.y, el.z, 0, 0, -2.2 - k * 0.25));
    blade.tube(V(0, 0, 0), V(0.95, 0, 0), 0.08, 0.05, band, 8, 0.1);
    blade.put(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.1, -0.02], [1.7, 0.35], [1.15, 0.16], [0.1, 0.16]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false }).scale(1, -1, 1), bone, 0.05, -0.02, -0.02);
    for (const dz of [-0.025, 0.025]) blade.put(shape([[0.15, 0.1], [1.1, 0.04], [1.55, 0.28], [1.1, 0.12]]).scale(1, -1, 1), glow, 0.05, -0.02, dz);
    for (let i = 0; i < 3; i++) blade.put(new THREE.ConeGeometry(0.03, 0.15, 4), bone, 0.25 + i * 0.22, 0.08, 0);
  }

  // ── 날개 넷: 위로 비스듬히 펼친 채 떤다 (반투명 막 + 진한 날개맥)
  const wingShape = [[0, 0], [-0.6, 0.35], [-1.6, 0.42], [-2.3, 0.2], [-2.2, -0.05], [-1.2, -0.12]];
  for (const s of [-1, 1]) for (const [k, sc, base] of [[0, 1, 0.75], [1, 0.8, 0.45]] as const) {
    const f = walk ? Math.sin(P * 2 + k * 1.3) * 0.22 : 0;
    const W = B.sub(M(0.15 - k * 0.25, 0.95 - k * 0.05, s * 0.3, 0, s * (0.55 + k * 0.4), 0)).sub(M(0, 0, 0, s * (Math.PI / 2 - base - f), 0, 0)).sub(M(0, 0, 0, 0, 0, -0.35 + k * 0.1)).sub(new THREE.Matrix4().makeScale(sc * 1.15, sc * 1.4, 1));
    W.put(shape(wingShape), wingA, 0, 0, 0);
    W.tube(V(0, 0, 0), V(-2.2, 0.15, 0), 0.022, 0.008, vein, 4);
    W.tube(V(-0.4, 0.05, 0), V(-1.5, 0.38, 0), 0.02, 0.01, vein, 4);
    W.tube(V(-0.6, 0, 0), V(-1.3, -0.1, 0), 0.02, 0.01, vein, 4);
    W.put(sphere(0.05, 0.05, 0.02, 6, 4), glow, -1.9, 0.18, 0);
  }

  // ── 기생 촉수: 가슴 밑에서 늘어져 흔들린다, 끝이 빛난다
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.18, o = i * 1.4, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 4; k++) { const d = k / 4; pts.push(V(0.35 + d * 0.35 + Math.sin(P + o + d * 2) * 0.15 * d, 0.0 - d * 0.9, z * (1 + d) + Math.cos(P + o + d * 2) * 0.2 * d)); }
    B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.035, 5), soft, new THREE.Matrix4());
    const e = pts[4]; B.put(sphere(0.06, 0.08, 0.06, 6, 4), glow, e.x, e.y, e.z);
  }

  // ── 걷는 다리 셋 쌍: 가늘고 길게, 무릎을 높이 들고 셋씩 번갈아 딛는다
  const HX = [0.45, 0.2, -0.05], spread = [1.0, 0.1, -1.05];
  HX.forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up, sw] = walk ? step(ph + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5, 0.55, 0.85, 0.5) : [0, 0, 0];
      const hip = B.world(V(hx, 0.15, s * 0.35));
      const foot = V(hx + spread[i] + dx, 0.02 + up, s * (1.75 - Math.abs(i - 1) * 0.15));
      const tar = foot.clone().add(V(0, 0.4 + sw * 0.1, -s * 0.08));
      const [knee, end] = ik(hip, tar, 1.35, 1.65, V(0, 1, s * 0.35));
      root.tube(hip, knee, 0.1, 0.075, shell, 8, 0.12);
      root.tube(knee, end, 0.075, 0.05, band, 8, 0.09);
      root.tube(end, foot.clone().add(V(0.06 + sw * 0.12, 0, 0)), 0.045, 0.015, bone, 6, 0.05);
      root.put(new THREE.ConeGeometry(0.04, 0.22, 5), bone, knee.x, knee.y + 0.12, knee.z, 0, 0, 0.3);      // 무릎 가시
    }
  });
  return root.group();
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ves_queen: build };
