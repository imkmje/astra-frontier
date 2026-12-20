/**
 * 거신 '무쇠 어미' (브란, 고철) 5.x 다시 지음: 「창기사」 틀.
 * 곧게 선 사람형 보행기를 폐기장 고철로 두드려 만든 모습. 넓은 어깨와 잘록한 허리, 높이 솟아 바깥으로 기운 어깨판,
 * 길고 가는 팔다리, 장갑 두른 정강이, 화살촉 모양 발, 어깨 사이에 낮게 박힌 납작한 눈 틈 머리.
 * 판은 짝짝이로 덧대고 리벳을 박았으며, 녹슨 쇠 위에 군데군데 칠이 남아 있다(녹·칠 두 빛깔).
 * 허리와 무릎에 피스톤이 드러나 있고, 가슴 한가운데 화로 심장이 빛나며, 등에 굴뚝 하나가 연기를 뿜는다.
 * 오른팔(+z)은 이빨 달린 굴착 버킷, 왼팔(-z)은 아래팔 자체가 쌍열 기관포다.
 * 걸음: 두 다리가 땅을 디디며 걷고(딛는 발은 땅에 붙어 뒤로 밀리고, 드는 발은 앞으로 넘어온다),
 * 팔은 다리와 엇갈려 흔들리며, 몸은 걸음마다 오르내리고 허리를 튼다.
 * 앞이 +x, 위가 +y. 부품은 재질별로 한 덩어리로 합친다.
 * 공격 동작(ph = ATTACK_POSE + 단계/6): 무릎을 굽혀 버티며 버킷 팔을 머리 위로 치켜 감았다가, 앞으로 덮치듯 숙이며 내려찍고
 * 그 순간 왼팔 쌍열포가 불을 뿜으며 튀어 오른다 → 거둔다. 숨쉬기(IDLE_POSE): 몸이 오르내리고 팔과 굴뚝 연기가 천천히 움직인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ATTACK_POSE, IDLE_POSE, glowMat, idlePhase, swingAt } from '../frontierModels';

type P2 = [number, number];
const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
const sphere = (sx: number, sy: number, sz: number, w = 12, h = 8) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
const boxG = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
/** 세운 원기둥(y 축) */
const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const rust = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88, metalness: 0.4, flatShading: true }));
const paint = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.3 }));
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s));

/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑아낸 모서리 깎인 판 (두께 가운데 정렬) */
function prism(pts: P2[], w: number, bevel = 0.04): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, w - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geo.translate(0, 0, -(w - bevel * 2) / 2); return geo;
}
/** 위에서 본 윤곽(x 앞, z 옆)을 높이 h 로 세운 판 */
const slab = (pts: P2[], h: number, bevel = 0.04) => prism(pts.map(([x, z]) => [x, -z] as P2), h, bevel).rotateX(-Math.PI / 2);
/** 앞에서 본 윤곽(z 옆, y 위)을 깊이 d 로 뽑은 판 */
const front = (pts: P2[], d: number, bevel = 0.04) => prism(pts, d, bevel).rotateY(Math.PI / 2);

/** 재질별로 부품을 모아 한 덩어리씩 합치는 조립대. sub() 로 자식 좌표계를 만든다 */
class Kit {
  constructor(private base = new THREE.Matrix4(), private parts = new Map<THREE.Material, THREE.BufferGeometry[]>(), private decor = new Set<THREE.Material>()) {}
  sub(m: THREE.Matrix4): Kit { return new Kit(this.base.clone().multiply(m), this.parts, this.decor); }
  /** 이 좌표계의 점을 바깥(모델) 좌표로 */
  world(p: THREE.Vector3): THREE.Vector3 { return p.clone().applyMatrix4(this.base); }
  markDecor(m: THREE.Material): void { this.decor.add(m); }
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4): void {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.clearGroups();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(this.base.clone().multiply(m));
    const l = this.parts.get(mat) ?? []; l.push(g); this.parts.set(mat, l);
  }
  put(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void { this.add(geo, mat, M(x, y, z, rx, ry, rz)); }
  /** a → b 로 뻗은 원기둥(굵기 r1 → r2), j>0 이면 a 에 관절 공 */
  tube(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, mat: THREE.Material, seg = 10, j = 0): void {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
    this.add(cyl(r2, r1, len, seg), mat, new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), q, V(1, 1, 1)));
    if (j > 0) this.add(sphere(j, j, j, seg, 6), mat, M(a.x, a.y, a.z));
  }
  /** 피스톤: a 쪽 굵은 통 + b 쪽 가는 막대 (늘어나고 줄어드는 유압 기둥) */
  piston(a: THREE.Vector3, b: THREE.Vector3, r: number, sleeve: THREE.Material, rod: THREE.Material): void {
    const m = a.clone().lerp(b, 0.5);
    this.tube(a, m.clone().lerp(b, 0.12), r, r, sleeve, 8);
    this.tube(m, b, r * 0.55, r * 0.55, rod, 6);
  }
  /** a → b 를 따라 눕힌 판: 윤곽 [u(0~1 길이 비율), v(옆 너비)] 를 두께 w 로. v+ 는 side 축과 진행 방향에 수직인 쪽 */
  along(a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, mat: THREE.Material, side = Z, zOff = 0, bevel = 0.04): void {
    const d = b.clone().sub(a), len = d.length(), x = d.divideScalar(len || 1);
    const z = side.clone().addScaledVector(x, -side.dot(x)).normalize(), y = z.clone().cross(x);
    const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.clone().addScaledVector(z, zOff));
    this.add(prism(pts.map(([u, v]) => [u * len, v] as P2), w, bevel), mat, m);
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
/** 구간별 직선 잇기: 표 [[x, ...값]] 에서 x 에 맞는 값들 */
function lerpTable(t: number, rows: number[][]): number[] {
  if (t <= rows[0][0]) return rows[0].slice(1);
  for (let i = 1; i < rows.length; i++) if (t <= rows[i][0]) {
    const a = rows[i - 1], b = rows[i], k = (t - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
  }
  return rows[rows.length - 1].slice(1);
}

function build(ph: number): THREE.Group {
  const walk = ph >= 0 && ph < 1;
  // 공격 흐름 (swingAt: 감기 → 휘두르기 → 맞는 순간 → 이어 휘두름 → 거두기)
  const S = ph >= ATTACK_POSE && ph < IDLE_POSE ? swingAt(ph - ATTACK_POSE) : null;
  const go = S ? 1 - S.rest : 0;                                   // 거둘수록 0
  const aSw = S ? S.sw * go : 0;                                   // -1 뒤로 감음 ~ 1 끝까지 휘두름
  const flash = S ? Math.max(0, (S.arc - 0.5) * 2) : 0;            // 포구 불꽃 (맞는 순간 가장 크다)
  const it = idlePhase(ph), br = it >= 0 ? Math.sin(it) : 0;       // 숨쉬기 (-1~1)

  // 재질: 녹슨 쇠(바탕) + 군데군데 남은 칠(황토빛 경고색·회록 군용색) + 어두운 뼈대 + 맨 쇠
  const rustA = rust(0x6e4630), rustB = rust(0x4f3a2c), ochre = paint(0xc08a2e), olive = paint(0x5d6a5c);
  const frame = paint(0x2e2b28), dark = rust(0x1d1915), steel = paint(0x8a8680), brass = paint(0xa57a35), yel = paint(0xe0a83a);
  const core = glowMat(0xff8a2a, 3.6), visor = glowMat(0xffc861, 3.2), fire = glowMat(0xff6a22, 3.2), red = glowMat(0xff4a2a, 3);
  const smoke = kitMat(new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }));
  const root = new Kit();
  root.markDecor(smoke);
  const rivets = (k: Kit, pts: number[][], r = 0.04) => { for (const [x, y, z] of pts) k.put(sphere(r, r, r, 6, 4), steel, x, y, z); };

  // ── 몸의 움직임: 걸음마다 두 번 오르내리고, 딛는 다리 쪽으로 기울며, 앞으로 나온 다리 쪽으로 허리를 튼다
  // 공격 땐 무릎을 굽혀 버티고(낮춤) 허리를 버킷 쪽으로 감았다가 반대로 튼다. 숨쉴 땐 천천히 오르내린다
  const HY = 3.55;
  const bob = walk ? 0.1 * Math.cos(TAU * 2 * (ph - 0.3)) : S ? -0.45 * S.lunge * go - (S.sw < 0 ? 0.15 : 0) : 0.05 * br;
  const roll = walk ? 0.04 * Math.sin(TAU * (ph - 0.05)) : it >= 0 ? 0.012 * Math.cos(it) : 0;
  const yaw = walk ? 0.07 * Math.sin(TAU * ph) : S ? 0.22 * aSw : 0;
  const BY = HY + bob;
  const pelvis = root.sub(M(0, BY, 0, roll, yaw * 0.4, 0));

  // ── 골반: 어두운 뼈대 덩어리 + 앞 가리개 + 양옆에 늘어진 짝짝이 고철 치마판
  pelvis.put(prism([[0.5, -0.2], [0.55, 0.25], [-0.45, 0.3], [-0.55, -0.15], [0, -0.4]], 1.15), frame);
  pelvis.put(prism([[0.72, -0.05], [0.62, 0.22], [0.42, 0.2], [0.4, -0.5], [0.55, -0.55]], 0.55), ochre);
  pelvis.put(prism([[0.66, -0.12], [0.63, 0.12], [0.55, 0.1], [0.55, -0.12]], 0.58, 0.01), dark, 0.03, 0, 0);
  pelvis.put(cyl(0.26, 0.26, 1.75, 12), dark, 0, -0.02, 0, Math.PI / 2);                                // 엉덩이 축
  for (const s of [-1, 1]) {
    const sk = pelvis.sub(M(0, 0.05, s * 0.98, s * -0.22, 0, 0));
    sk.put(prism([[0.42, 0.22], [0.48, -0.45], [0.05, -0.8], [-0.42, -0.5], [-0.38, 0.22]], 0.08, 0.02), s > 0 ? rustA : olive);
    sk.put(prism([[0.3, 0.05], [0.3, -0.35], [-0.1, -0.55], [-0.3, -0.3], [-0.25, 0.05]], 0.06, 0.02), s > 0 ? ochre : rustB, 0.05, -0.05, s * 0.05);
    rivets(sk, [[-0.3, 0.12, s * 0.05], [0.0, 0.14, s * 0.05], [0.32, 0.12, s * 0.05]]);
  }

  // ── 다리: 엉덩이 → 앞으로 꺾인 무릎 → 발목 → 화살촉 발. 넓적다리 장갑·무릎 피스톤·두꺼운 정강이 장갑
  const STRIDE = 1.6, L1 = 1.72, L2 = 1.62;
  for (const s of [-1, 1]) {
    const [wdx, up, sw] = walk ? step(ph + (s > 0 ? 0 : 0.5), 0.6, STRIDE, 0.6) : [0, 0, 0];
    const dx = walk ? wdx : S ? s * 0.32 * (S.lunge * go) : 0;                                         // 공격 땐 오른발을 내딛어 버틴다
    const pitch = -0.4 * sw;                                                                             // 드는 발은 발끝이 처진다
    const F = V(0.12 + dx, 0.13 + up, s * 0.86);                                                         // 발 중심
    const fq = new THREE.Quaternion().setFromAxisAngle(Z, pitch);
    const ankleT = F.clone().add(V(-0.18, 0.5, 0).applyQuaternion(fq));
    const hip = pelvis.world(V(0, 0, s * 0.8));
    const [knee, ankle] = ik(hip, ankleT, L1, L2, V(1, 0, s * 0.05));
    const lgA = s > 0 ? rustA : olive, lgB = s > 0 ? ochre : rustA;                                      // 두 다리 판 색이 짝짝이
    root.put(cyl(0.3, 0.3, 0.42, 12), dark, hip.x, hip.y, hip.z, Math.PI / 2);                          // 엉덩이 관절
    root.tube(hip, knee, 0.2, 0.16, frame, 10);                                                          // 넓적다리 뼈대
    root.along(hip, knee, [[-0.02, 0.32], [0.55, 0.3], [0.92, 0.12], [0.85, -0.2], [0.1, -0.3]], 0.36, lgA, Z, s * 0.12);   // 넓적다리 겉 장갑
    root.along(hip, knee, [[0.12, 0.22], [0.5, 0.24], [0.6, 0.0], [0.2, -0.05]], 0.06, lgB, Z, s * 0.32, 0.015);           // 덧댄 판
    root.piston(hip.clone().add(V(-0.25, 0.1, s * -0.28)), knee.clone().add(V(-0.25, 0.15, s * -0.25)), 0.08, dark, steel);   // 안쪽 피스톤
    root.put(cyl(0.2, 0.2, 0.5, 12), dark, knee.x, knee.y, knee.z, Math.PI / 2);                        // 무릎 축
    root.along(knee.clone().add(V(0.08, 0.32, 0)), knee.clone().add(V(0.12, -0.42, 0)), [[0, 0.1], [0.3, 0.3], [0.75, 0.24], [1, 0.02], [0.4, -0.08]], 0.42, steel, Z, 0, 0.03);   // 무릎 덮개
    root.tube(knee, ankle, 0.15, 0.12, frame, 10);                                                       // 정강이 뼈대
    root.along(knee, ankle, [[0.02, 0.38], [0.35, 0.44], [0.92, 0.3], [1.02, 0.05], [0.95, -0.2], [0.15, -0.22]], 0.54, lgA, Z, 0);        // 정강이 장갑
    root.along(knee, ankle, [[0.3, 0.46], [0.75, 0.36], [0.78, 0.2], [0.32, 0.26]], 0.5, lgB, Z, 0, 0.02);                              // 정강이 앞 칠판
    { const sh = ankle.clone().sub(knee);
      for (const t of [0.18, 0.62]) { const p = knee.clone().addScaledVector(sh, t); rivets(root, [[p.x + 0.38, p.y, p.z - 0.2], [p.x + 0.38, p.y, p.z + 0.2]], 0.035); } }
    root.piston(knee.clone().add(V(-0.3, -0.1, 0)), ankle.clone().add(V(-0.3, 0.1, 0)), 0.07, dark, steel);   // 종아리 피스톤
    root.put(sphere(0.17, 0.17, 0.17), dark, ankle.x, ankle.y, ankle.z);                                // 발목
    // 화살촉 발: 넓적한 쐐기 판 + 위 덧판 + 앞 발끝 + 뒤꿈치 가시
    const foot = root.sub(new THREE.Matrix4().compose(F, fq, V(1, 1, 1)));
    foot.put(slab([[0.82, 0], [0.2, 0.38], [-0.42, 0.3], [-0.5, 0], [-0.42, -0.3], [0.2, -0.38]], 0.24, 0.04), frame);
    foot.put(slab([[0.62, 0], [0.12, 0.27], [-0.3, 0.2], [-0.3, -0.2], [0.12, -0.27]], 0.1, 0.03), lgA, 0, 0.15, 0);
    foot.put(slab([[1.0, 0], [0.7, 0.12], [0.55, 0], [0.7, -0.12]], 0.12, 0.02), steel, 0, -0.04, 0);
    foot.put(slab([[-0.45, 0.08], [-0.85, 0], [-0.45, -0.08]], 0.1, 0.02), steel, 0, -0.06, 0);
  }

  // ── 몸통: 허리를 축으로 숙이고 튼다. 숙임: 감을 땐 젖히고, 내려찍을 땐 앞으로 덮친다
  const lean = walk ? 0.03 * Math.sin(TAU * 2 * (ph - 0.1)) : S ? 0.3 * S.lunge * go - (S.sw < 0 ? 0.14 : 0) : -0.02 * br;
  const T = root.sub(M(0, BY + 0.3, 0, roll * 1.2, yaw, -0.05 - lean));
  // 허리: 가는 기둥 + 고리 + 드러난 피스톤 넷
  T.put(cyl(0.34, 0.4, 0.75, 12), frame, 0, 0.3, 0);
  for (const y of [0.15, 0.4]) T.put(cyl(0.42, 0.42, 0.08, 12), dark, 0, y, 0);
  for (const [x, z] of [[0.3, 0.38], [0.3, -0.38], [-0.32, 0.35], [-0.32, -0.35]]) T.piston(V(x, -0.25, z), V(x * 1.2, 0.85, z * 1.35), 0.07, dark, steel);
  // 가슴: 앞에서 보면 위가 넓고 아래가 좁은 역사다리꼴
  T.put(front([[-0.55, 0.7], [0.55, 0.7], [1.2, 1.7], [1.12, 2.2], [-1.12, 2.2], [-1.2, 1.7]], 1.45, 0.06), rustA, 0, 0, 0);
  // 가슴 윗판(위에서 가장 잘 보인다): 짝짝이 두 장 + 가운데 화로 숨구멍(빛 새는 쇠살)
  for (const s of [-1, 1]) {
    T.put(slab([[0.62, 0], [0.55, 1.12], [-0.25, 1.15], [-0.6, 0.7], [-0.62, 0.0]].map(([x, z]) => [x, z * s] as P2), 0.14, 0.04), s > 0 ? ochre : olive, 0.02, 2.24, s * 0.05);
    T.put(slab([[0.2, 0.55], [0.15, 0.95], [-0.3, 0.98], [-0.35, 0.55]].map(([x, z]) => [x, z * s] as P2), 0.06, 0.015), s > 0 ? rustB : rustA, 0.02, 2.33, s * 0.05);
    rivets(T, [[0.45, 2.32, s * 0.95], [-0.4, 2.32, s * 0.75], [0.45, 2.32, s * 0.35]]);
  }
  T.put(boxG(0.5, 0.05, 0.36), core, -0.42, 2.3, 0);
  for (let i = 0; i < 4; i++) T.put(boxG(0.05, 0.08, 0.42), dark, -0.6 + i * 0.12, 2.33, 0);
  // 가슴 앞판: 왼쪽은 황토 칠, 오른쪽은 녹슨 판 (가운데 화로가 보이게 벌어져 있다)
  for (const s of [-1, 1]) {
    const pc = T.sub(M(0.72, 1.5, s * 0.55, 0, s * -0.18, 0));
    pc.put(front([[-0.42, -0.55], [0.25, -0.62], [0.55, 0.15], [0.5, 0.62], [-0.38, 0.62]].map(([z, y]) => [z * s, y] as P2), 0.14, 0.04), s > 0 ? olive : ochre);
    pc.put(front([[-0.3, 0.25], [0.35, 0.3], [0.38, 0.55], [-0.3, 0.55]].map(([z, y]) => [z * s, y] as P2), 0.06, 0.015), s > 0 ? rustB : rustA, 0.08, 0, 0);
    rivets(pc, [[0.08, 0.5, s * -0.3], [0.08, 0.5, s * 0.1], [0.08, -0.45, s * -0.25], [0.08, -0.1, s * 0.42]]);
  }
  // 화로 심장: 둥근 불구멍 + 쇠살 + 테두리
  T.put(cyl(0.34, 0.34, 0.2, 16), core, 0.72, 1.35, 0, 0, 0, Math.PI / 2);
  T.put(new THREE.TorusGeometry(0.37, 0.07, 6, 16).rotateY(Math.PI / 2), steel, 0.82, 1.35, 0);
  for (const y of [-0.18, 0, 0.18]) T.put(boxG(0.05, 0.05, 0.7), dark, 0.86, 1.35 + y, 0);
  T.put(prism([[0.9, 0.85], [0.75, 0.98], [0.55, 0.9], [0.6, 0.72]], 0.42, 0.02), frame);               // 화로 아래 턱
  T.put(boxG(0.04, 0.05, 0.5), core, 0.8, 0.82, 0);
  // 목 깃: 머리가 어깨 사이에 낮게 박혀 보이도록 높은 깃
  T.put(front([[-0.62, 2.1], [0.62, 2.1], [0.5, 2.42], [-0.5, 2.42]], 0.95, 0.04), frame, -0.1, 0, 0);
  // 머리: 낮고 납작한 투구 + 가로 눈 틈 + 한쪽 탐조등
  { const H = T.sub(M(0.2, 2.26, 0, 0, walk ? 0.08 * Math.sin(TAU * ph + 0.6) : S ? -0.12 * aSw : 0.1 * br, 0));
    H.put(prism([[0.58, 0.02], [0.5, 0.24], [-0.15, 0.36], [-0.48, 0.2], [-0.45, -0.05]], 0.62, 0.05), olive);
    H.put(prism([[0.6, 0.02], [0.56, 0.12], [-0.1, 0.12], [-0.1, 0.02]], 0.72, 0.02), dark, 0, 0, 0);
    H.put(boxG(0.06, 0.09, 0.62), visor, 0.6, 0.08, 0);
    H.put(prism([[0.35, 0.3], [-0.3, 0.42], [-0.45, 0.25], [0.2, 0.28]], 0.12, 0.02), rustA, 0, 0.02, 0.12);   // 정수리 덧판
    H.put(cyl(0.08, 0.08, 0.16, 10), steel, 0.3, 0.2, -0.38, Math.PI / 2);
    H.put(cyl(0.05, 0.05, 0.02, 10), visor, 0.3, 0.2, -0.47, Math.PI / 2);
    H.put(cyl(0.015, 0.015, 0.55, 4), dark, -0.3, 0.6, 0.25); H.put(sphere(0.04, 0.04, 0.04, 6, 4), red, -0.3, 0.88, 0.25); }

  // ── 등: 고철 상자 화로 + 굴뚝 하나(연기) + 짧은 배기구 둘 + 전선
  T.put(prism([[-0.6, 0.85], [-0.6, 2.15], [-1.15, 2.05], [-1.35, 1.3], [-1.1, 0.8]], 1.4, 0.06), rustB);
  T.put(prism([[-1.0, 1.15], [-1.0, 1.9], [-1.4, 1.85], [-1.45, 1.25]], 0.9, 0.03), olive, 0, 0, 0.12);
  T.put(boxG(0.05, 0.35, 0.5), fire, -1.47, 1.5, 0.12);                                                 // 등 불구멍
  for (let i = 0; i < 3; i++) T.put(boxG(0.04, 0.04, 0.54), dark, -1.5, 1.38 + i * 0.12, 0.12);
  { const b = V(-0.95, 2.0, -0.42), t = V(-1.3, 3.35, -0.5);                                               // 굴뚝
    T.tube(b, t, 0.2, 0.17, frame, 12);
    for (const k of [0.3, 0.7]) { const p = b.clone().lerp(t, k); T.tube(p, p.clone().lerp(t, 0.06), 0.22, 0.22, brass, 12); }
    T.tube(t, t.clone().add(V(-0.03, 0.14, 0)), 0.2, 0.24, dark, 12);
    T.put(cyl(0.18, 0.08, 0.06, 12), fire, t.x - 0.03, t.y + 0.16, t.z);
    for (let k = 0; k < 3; k++) {                                                                          // 연기: 위·뒤로 흘러가며 부푼다
      const u = walk ? (ph + k / 3) % 1 : (k / 3 + 0.1 + (it >= 0 ? 0.08 * (1 + br) : 0));
      const r = 0.18 + u * 0.32;
      T.put(sphere(r, r * 0.85, r, 10, 8), smoke, t.x - 0.2 - u * 0.9, t.y + 0.35 + u * 1.0, t.z * (1 + u * 0.4));
    } }
  for (const z of [0.25, 0.55]) T.tube(V(-1.05, 1.95, z), V(-1.2, 2.45 - z * 0.3, z), 0.09, 0.08, dark, 8);   // 짧은 배기구
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(-0.9, 1.2, s * 0.65), V(-0.75, 0.9, s * 0.95), V(-0.2, 1.05, s * 1.15), V(-0.05, 1.6, s * 1.25)]);
    T.add(new THREE.TubeGeometry(c, 10, 0.06, 6), dark, new THREE.Matrix4());
  }

  // ── 어깨판: 높이 솟아 바깥으로 기운 큰 판. 오른쪽(버킷 쪽)은 경고 줄무늬, 왼쪽은 두 장을 겹친 녹슨 판
  for (const s of [-1, 1]) {
    const P = T.sub(M(-0.02, 2.2, s * 1.3, s * 0.5, 0, 0));                                             // 바깥으로 기운 어깨 덮개
    P.put(slab([[0.78, 0], [0.55, 0.62], [-0.4, 0.66], [-0.72, 0.15], [-0.6, -0.32], [0.5, -0.3]].map(([x, z]) => [x, z * s] as P2), 0.2, 0.05), s > 0 ? ochre : rustA);
    P.put(slab([[0.45, 0.1], [0.3, 0.5], [-0.3, 0.52], [-0.45, 0.15], [-0.2, -0.1], [0.3, -0.1]].map(([x, z]) => [x, z * s] as P2), 0.08, 0.02), s > 0 ? rustB : olive, 0.05, 0.13, 0);
    P.put(slab([[0.85, 0], [0.62, 0.7], [-0.45, 0.74], [-0.8, 0.15], [-0.75, 0.05], [0.7, 0.02]].map(([x, z]) => [x, z * s] as P2), 0.1, 0.02), frame, 0, -0.14, 0);   // 아래 테
    if (s > 0) for (let i = 0; i < 6; i++) P.put(slab([[0.07, 0.62], [0.17, 0.62], [0.05, 0.3], [-0.05, 0.3]], 0.04, 0.005), i % 2 ? dark : yel, -0.6 + i * 0.22, 0.11, 0);   // 경고 줄무늬
    rivets(P, [[0.55, 0.12, s * -0.15], [-0.45, 0.12, s * -0.15], [0.35, 0.12, s * 0.55], [-0.5, 0.12, s * 0.4]]);
    // 높이 솟은 지느러미 판: 어깨 안쪽 가장자리에서 위로 (실루엣을 넓고 높게)
    const fin = P.sub(M(-0.05, 0.05, s * -0.18, s * -0.35, 0, 0));
    fin.put(prism([[0.55, 0], [0.4, 0.45], [-0.1, 0.85], [-0.55, 0.62], [-0.6, 0]], 0.12, 0.03), s > 0 ? rustA : ochre);
    fin.put(prism([[0.3, 0.1], [0.2, 0.4], [-0.1, 0.62], [-0.35, 0.45], [-0.35, 0.1]], 0.06, 0.015), s > 0 ? olive : rustB, 0, 0, s * 0.06);
    rivets(fin, [[0.3, 0.15, s * 0.07], [-0.4, 0.15, s * 0.07]]);
  }

  // ── 팔: 어깨 관절 → 위팔 → 팔꿈치 → 아래팔 (위팔 각 a: 0 이면 아래로, + 면 앞으로 / 팔꿈치 e: 아래팔이 더 앞으로 꺾이는 각)
  const arm = (s: number, a: number, e: number, spread = 0.08) => {
    const sh = V(0, 1.82, s * 1.38), d1 = V(Math.sin(a), -Math.cos(a), 0), d2 = V(Math.sin(a + e), -Math.cos(a + e), 0);
    const el = sh.clone().addScaledVector(d1, 1.4).add(V(0, 0, s * spread)), wr = el.clone().addScaledVector(d2, 1.3).add(V(0, 0, s * spread * 0.4));
    T.put(cyl(0.26, 0.26, 0.42, 12), dark, sh.x, sh.y, sh.z, Math.PI / 2);
    T.tube(sh, el, 0.17, 0.14, frame, 10);
    T.along(sh, el, [[0.08, 0.27], [0.8, 0.22], [0.9, -0.05], [0.75, -0.24], [0.1, -0.26]], 0.4, s > 0 ? rustA : olive, Z, s * 0.05);   // 위팔 장갑
    T.piston(sh.clone().add(V(-0.25, -0.15, 0)).addScaledVector(d1, 0.2), el.clone().add(V(-0.1, 0, 0)).addScaledVector(d2, 0.3), 0.06, dark, steel);
    T.put(cyl(0.2, 0.2, 0.46, 12), dark, el.x, el.y, el.z, Math.PI / 2);
    return { sh, el, wr, d2 };
  };

  // ── 오른팔(+z): 굴착 버킷. 걸을 땐 다리와 엇갈려 흔들리고, 공격 땐 머리 위로 감았다 내려찍는다
  { // 공격 자세 표: [휘두름 위치, 위팔 각, 팔꿈치, 손목]
    const [ta, te, tw] = S ? lerpTable(S.sw, [[-1, 2.75, 1.25, 0.6], [0.05, 1.95, 0.55, 0.2], [0.75, 0.95, 0.1, 0.6], [1, 0.7, 0.2, 0.7]]) : [0, 0, 0];
    const ra = walk ? 0.2 - 0.32 * Math.cos(TAU * ph) : 0.2 + 0.05 * br, re = 0.8, rw = -0.05;
    const a = S ? ra + (ta - ra) * go : ra, e = S ? re + (te - re) * go : re, wc = S ? rw + (tw - rw) * go : rw;
    const { el, wr, d2 } = arm(1, a, e, 0.4);
    T.along(el, wr, [[-0.05, 0.32], [0.7, 0.36], [1.02, 0.25], [1.02, -0.25], [0.1, -0.28]], 0.5, rustA, Z, 0);   // 굵은 아래팔 장갑
    T.along(el, wr, [[0.15, 0.38], [0.6, 0.4], [0.62, 0.15], [0.18, 0.12]], 0.54, olive, Z, 0, 0.015);
    T.tube(el.clone().addScaledVector(d2, 0.2).add(V(0, 0, 0.3)), wr.clone().add(V(0, 0, 0.3)), 0.05, 0.05, steel, 6);
    const B = T.sub(M(wr.x, wr.y, wr.z, 0, 0, a + e + wc));                                                // 손목 좌표: -y 가 팔 끝 방향, +x 가 버킷 입
    B.put(cyl(0.22, 0.22, 0.7, 10), dark, 0, -0.08, 0, Math.PI / 2);
    B.along(V(-0.3, -0.05, 0), V(-0.42, -0.95, 0), [[0, 0.06], [1, 0.06], [1, -0.06], [0, -0.06]], 1.2, rustA, Z, 0, 0.02);   // 버킷 등판
    B.along(V(-0.42, -0.95, 0), V(0.55, -1.18, 0), [[0, 0.06], [1, 0.06], [1, -0.06], [0, -0.06]], 1.2, rustB, Z, 0, 0.02);   // 버킷 바닥
    for (const z of [-0.6, 0.6]) B.put(prism([[-0.35, -0.02], [0.15, -0.12], [0.55, -0.7], [0.58, -1.2], [-0.45, -1.0]], 0.07, 0.02), ochre, 0, 0, z);
    B.put(prism([[-0.2, -0.3], [0.2, -0.35], [0.38, -0.75], [-0.1, -0.7]], 0.04, 0.01), rustB, 0, 0, 0.65);   // 옆판에 슨 녹
    for (let i = 0; i < 5; i++) B.put(prism([[0, 0.07], [0.34, 0.0], [0, -0.07]], 0.12, 0.02), steel, 0.55, -1.18, -0.48 + i * 0.24, 0, 0, -0.25);   // 이빨
    B.put(boxG(0.5, 0.25, 0.9), dark, 0.0, -0.9, 0);                                                      // 퍼 담은 흙·고철
    rivets(B, [[-0.38, -0.3, 0.62], [-0.4, -0.7, 0.62], [0.3, -0.9, 0.62], [-0.38, -0.3, -0.62], [-0.4, -0.7, -0.62]]);
    T.piston(el.clone().addScaledVector(d2, 0.35).add(V(0, 0, -0.32)), wr.clone().add(V(0, 0, -0.32)), 0.06, dark, steel);   // 버킷 미는 피스톤
  }

  // ── 왼팔(-z): 아래팔 자체가 쌍열 기관포. 탄창 드럼과 탄띠, 쏠 때 포신이 밀리고 팔이 튀어 오른다
  { const kick = walk ? Math.sin(TAU * ph) * 0.04 : S ? 0.28 * S.arc : 0.02 * br;
    const back = S ? -0.3 * S.arc : 0;
    const a = walk ? 0.1 + 0.12 * Math.cos(TAU * ph) : S ? 0.1 - 0.15 * aSw * (aSw < 0 ? 1 : 0) : 0.1 + 0.03 * br;
    const e = 1.42 + kick;
    const { el } = arm(-1, a, e);
    const C = T.sub(M(el.x, el.y, el.z, 0, 0, a + e - Math.PI / 2));                                       // +x 가 포구 쪽
    C.put(prism([[-0.25, 0.3], [1.25, 0.26], [1.45, 0.05], [1.38, -0.3], [-0.3, -0.34]], 0.62, 0.05), frame);
    C.put(prism([[-0.15, 0.42], [1.1, 0.36], [1.2, 0.22], [-0.2, 0.24]], 0.5, 0.03), olive);               // 윗판
    C.put(prism([[0.2, 0.45], [0.7, 0.42], [0.72, 0.36], [0.2, 0.38]], 0.52, 0.01), yel);
    C.put(prism([[0.1, -0.2], [1.1, -0.18], [1.2, -0.38], [0.1, -0.42]], 0.68, 0.03), rustA);             // 아랫판
    rivets(C, [[0.0, 0.0, -0.33], [0.4, 0.05, -0.33], [0.8, 0.05, -0.33], [1.15, 0.0, -0.33], [0.4, -0.3, -0.36], [0.8, -0.3, -0.36]]);
    C.put(cyl(0.34, 0.34, 0.32, 14), brass, 0.45, -0.32, -0.45, Math.PI / 2);                             // 탄창 드럼
    C.put(cyl(0.13, 0.13, 0.34, 10), dark, 0.45, -0.32, -0.45, Math.PI / 2);
    for (let i = 0; i < 6; i++) C.put(boxG(0.1, 0.07, 0.14), brass, 0.65 + i * 0.1, -0.05 + Math.sin(i * 0.8) * 0.04, -0.4 + i * 0.05);   // 탄띠
    for (const dz of [-0.14, 0.14]) {
      C.put(cyl(0.1, 0.1, 1.5, 10), dark, 2.05 + back, 0.02, dz, 0, 0, Math.PI / 2);
      C.put(cyl(0.13, 0.13, 0.1, 10), steel, 1.5 + back, 0.02, dz, 0, 0, Math.PI / 2);
      C.put(cyl(0.13, 0.13, 0.1, 10), steel, 2.25 + back, 0.02, dz, 0, 0, Math.PI / 2);
      C.put(boxG(0.24, 0.18, 0.2), steel, 2.82 + back, 0.02, dz);                                         // 포구 제퇴기
      C.put(cyl(0.035, 0.06, 0.04, 8), fire, 2.95 + back, 0.02, dz, 0, 0, Math.PI / 2);
      // 포구 불꽃: 모든 자세에 같은 부품이 있어야 자세끼리 섞이므로, 쏘지 않을 땐 아주 작게 접어 둔다
      const fs = 0.01 + flash;
      C.add(new THREE.ConeGeometry(0.17, 0.75, 6).rotateZ(-Math.PI / 2).translate(0.37, 0, 0), fire, M(2.96 + back, 0.02, dz, flash * 0.6, 0, 0, fs));
    }
    // 굵은 전선 다발: 등에서 포로
    const cm = M(el.x, el.y, el.z, 0, 0, a + e - Math.PI / 2);
    const c = new THREE.CatmullRomCurve3([V(0.1, 0.25, -0.3).applyMatrix4(cm), V(-0.35, 0.3, -0.42).applyMatrix4(cm), V(-0.6, 1.1, -1.05), V(-0.85, 1.5, -0.75)]);
    T.add(new THREE.TubeGeometry(c, 10, 0.065, 6), dark, new THREE.Matrix4());
  }
  return root.group();
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { brn_colossus: build };
