/**
 * 거신 '무쇠 어미' (브란, 고철) 다시 지음.
 * 폐기장에서 끌어 모은 판으로 덧대 만든 굴착 보행기. 역관절 두 다리가 실제로 땅을 디디며 걷고
 * (딛는 발은 땅에 붙어 뒤로 밀리고, 드는 발은 발가락을 오므리며 앞으로 넘어온다),
 * 몸통은 걸음마다 오르내리며 딛는 발 쪽으로 기운다. 버킷 팔은 다리와 엇갈려 흔들리고,
 * 등 보일러의 환풍 날개가 돌며 굴뚝에서 연기가 피어오른다.
 * 앞이 +x, 위가 +y. 부품은 재질별로 한 덩어리로 합친다.
 * 5.14 공격 동작(ph = ATTACK_POSE + 단계/6): 몸을 낮춰 버킷 팔을 뒤로 감았다가, 앞으로 덮치듯 숙이며 버킷을 내려찍고
 * 그 순간 왼팔 쌍열포가 불을 뿜으며 튀어 오른다 → 거둔다. 숨쉬기(IDLE_POSE): 몸이 오르내리고 탐지기·환풍 날개가 천천히 움직인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ATTACK_POSE, IDLE_POSE, bumpy, glowMat, idlePhase, swingAt } from '../frontierModels';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0);
const sphere = (sx: number, sy: number, sz: number, w = 16, h = 12) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
const boxG = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rb = (x: number, y: number, z: number, r = 0.1) => new RoundedBoxGeometry(x, y, z, 2, r);
/** 세운 원기둥(y 축) */
const cyl = (rt: number, rb2: number, h: number, seg = 14) => new THREE.CylinderGeometry(rt, rb2, h, seg);
const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const rust = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0.45, flatShading: true }));
const paint = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0.3 }));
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

function build(ph: number): THREE.Group {
  const walk = ph >= 0 && ph < 1;
  // 5.14 공격 흐름 (swingAt: 감기 → 휘두르기 → 맞는 순간 → 이어 휘두름 → 거두기)
  const S = ph >= ATTACK_POSE && ph < IDLE_POSE ? swingAt(ph - ATTACK_POSE) : null;
  const go = S ? 1 - S.rest : 0;                                   // 거둘수록 0
  const aSw = S ? S.sw * go : 0;                                   // -1 뒤로 감음 ~ 1 끝까지 휘두름
  const flash = S ? Math.max(0, (S.arc - 0.5) * 2) : 0;            // 포구 불꽃 (맞는 순간 가장 크다)
  const it = idlePhase(ph), br = it >= 0 ? Math.sin(it) : 0;       // 숨쉬기 (-1~1)
  const body = rust(0x6a5240), plate = paint(0x7d5c3e), dark = rust(0x2f2620), steel = paint(0x48423c), brass = paint(0xc9963a), yel = paint(0xd9a33a), scrap = rust(0x5a6458);
  const glow = glowMat(0xffc861, 3), fire = glowMat(0xff7a2e, 3.2), lamp = glowMat(0xfff0c0, 3.4), red = glowMat(0xff5a3a, 3);
  const smoke = kitMat(new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }));
  const root = new Kit();
  root.markDecor(smoke);

  // ── 몸의 움직임: 걸음마다 두 번 오르내리고, 딛는 다리 쪽으로 기울며, 앞으로 나온 다리 쪽으로 허리를 튼다
  // 공격 땐 무릎을 굽혀 버티고(낮춤) 허리를 버킷 쪽으로 감았다가 반대로 튼다. 숨쉴 땐 천천히 오르내리며 살짝 흔들린다
  const bob = walk ? 0.1 * Math.cos(TAU * 2 * (ph - 0.3)) : S ? -0.3 * S.lunge * go - (S.sw < 0 ? 0.12 : 0) : 0.06 * br;
  const roll = walk ? 0.05 * Math.sin(TAU * (ph - 0.05)) : it >= 0 ? 0.015 * Math.cos(it) : 0;
  const yaw = walk ? 0.06 * Math.sin(TAU * ph) : S ? 0.18 * aSw : 0;
  const BY = 4.3 + bob;
  const pelvis = root.sub(M(-0.25, BY - 1.15, 0, roll, yaw, 0));

  // ── 다리: 엉덩이 → 앞으로 꺾인 무릎 → 뒤로 꺾인 발목 → 발판(앞 발가락 셋, 뒤꿈치 가시)
  pelvis.put(cyl(0.55, 0.55, 2.3, 16), steel, 0, 0, 0, Math.PI / 2);                                   // 골반 축
  pelvis.put(rb(1.2, 0.7, 1.5, 0.12), body, 0.05, 0.25, 0);                                              // 골반 덮개
  for (const z of [-0.5, 0, 0.5]) pelvis.put(boxG(0.08, 0.5, 0.3), dark, 0.67, 0.2, z);                 // 냉각 홈
  const STRIDE = 1.6, L1 = 1.8, L2 = 1.7;
  for (const s of [-1, 1]) {
    const [dx, up, sw] = walk ? step(ph + (s > 0 ? 0 : 0.5), 0.6, STRIDE, 0.55) : [0, 0, 0];
    const pitch = -0.45 * sw;                                                                              // 드는 발은 발끝이 처진다
    const F = V(0.15 + dx, 0.16 + up, s * 1.3);                                                            // 발판 중심
    const fq = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), pitch);
    const ankleT = F.clone().add(V(-0.5, 0.85, 0).applyQuaternion(fq));
    const hip = pelvis.world(V(0, 0, s * 1.08));
    const [knee, ankle] = ik(hip, ankleT, L1, L2, V(1, 0, s * 0.15));
    root.put(sphere(0.46, 0.46, 0.46), brass, hip.x, hip.y, hip.z);                                     // 엉덩이 관절
    root.tube(hip, knee, 0.4, 0.3, plate, 10);                                                             // 넓적다리
    // 넓적다리 겉 장갑판(덧댄 고철) + 유압 기둥
    const th = knee.clone().sub(hip); const mid = hip.clone().addScaledVector(th, 0.45);
    root.aim(rb(0.32, th.length() * 0.75, 0.62, 0.06), scrap, mid.clone().add(V(0.12, 0, s * 0.3)), th.clone().cross(V(0, 0, 1)).negate());
    root.tube(hip.clone().add(V(0.25, 0.3, s * 0.42)), knee.clone().add(V(0.05, 0.25, s * 0.38)), 0.1, 0.07, brass, 8);
    root.tube(hip.clone().add(V(0.25, 0.3, s * 0.42)), hip.clone().addScaledVector(th, 0.55).add(V(0.15, 0.25, s * 0.4)), 0.14, 0.14, dark, 8);
    root.put(sphere(0.34, 0.34, 0.34), dark, knee.x, knee.y, knee.z);                                    // 무릎
    root.put(cyl(0.22, 0.22, 0.95, 12), steel, knee.x, knee.y, knee.z, Math.PI / 2);                     // 무릎 축
    root.put(rb(0.5, 0.45, 0.55, 0.1), yel, knee.x + 0.25, knee.y + 0.05, knee.z);                       // 무릎 덮개
    root.tube(knee, ankle, 0.3, 0.22, body, 10);                                                           // 정강이
    const sh = ankle.clone().sub(knee);
    root.tube(knee.clone().add(V(-0.25, 0, s * -0.3)), ankle.clone().add(V(0.05, 0.15, s * -0.28)), 0.07, 0.06, steel, 8);   // 안쪽 유압
    for (let i = 0; i < 3; i++) { const p = knee.clone().addScaledVector(sh, 0.3 + i * 0.2); root.tube(p, p.clone().addScaledVector(sh, 0.04), 0.31 - i * 0.025, 0.31 - i * 0.025, dark, 12); }  // 정강이 띠
    root.put(sphere(0.24, 0.24, 0.24), brass, ankle.x, ankle.y, ankle.z);                                // 발목
    root.tube(ankle, F.clone().add(V(-0.1, 0.12, 0)), 0.2, 0.17, dark, 8);
    // 발판 + 발가락 셋(들면 오므린다) + 뒤꿈치 가시
    const foot = root.sub(new THREE.Matrix4().compose(F, fq, V(1, 1, 1)));
    foot.put(rb(1.0, 0.28, 0.85, 0.08), dark, 0.05, 0, 0);
    foot.put(rb(0.7, 0.12, 0.7, 0.05), scrap, 0, 0.18, 0);
    for (const dz of [-0.3, 0, 0.3]) {
      const curl = -0.15 - 0.55 * sw;
      foot.put(rb(0.45, 0.2, 0.2, 0.05), steel, 0.65, -0.02, dz, 0, 0, curl * 0.5);
      foot.put(new THREE.ConeGeometry(0.11, 0.42, 5).rotateZ(-Math.PI / 2), brass, 0.98, -0.06 + curl * 0.18, dz * 1.1, 0, 0, curl);
    }
    foot.put(new THREE.ConeGeometry(0.1, 0.45, 5).rotateZ(Math.PI / 2), steel, -0.62, -0.02, 0);
  }

  // ── 몸통: 앞으로 숙인 장갑 덩어리 (허리를 틀고 기운다)
  // 몸통 숙임: 감을 땐 살짝 젖히고, 내려찍을 땐 앞으로 덮친다. 숨쉴 땐 들이쉬며 조금 젖혀진다
  const lean = walk ? 0.03 * Math.sin(TAU * 2 * (ph - 0.1)) : S ? 0.14 * S.lunge * go - (S.sw < 0 ? 0.07 : 0) : -0.02 * br;
  const T = root.sub(M(-0.15, BY, 0, roll * 1.2, yaw * 0.8, -0.14 - lean));
  T.put(bumpy(rb(2.3, 1.55, 2.0, 0.18), 0.03, 3, 11), body, 0, 0, 0);
  T.put(rb(1.9, 0.42, 2.35, 0.12), plate, 0.1, 0.92, 0);                                                 // 가슴 위판
  T.put(rb(1.2, 0.5, 1.6, 0.1), steel, -0.2, -0.95, 0);                                                  // 배 아래 기관
  // 덧댄 고철판: 짝짝이로 비뚤게
  for (const [x, y, z, w, h, rz] of [[-0.5, 0.15, 1.02, 0.8, 0.6, 0.08], [0.45, -0.25, 1.03, 0.6, 0.5, -0.1], [-0.3, 0.1, -1.02, 0.9, 0.55, -0.06], [0.5, -0.3, -1.03, 0.5, 0.45, 0.12]] as const)
    T.put(boxG(w, h, 0.06), z > 0 ? scrap : plate, x, y, z, 0, 0, rz);
  for (const z of [-1.06, 1.06]) for (let i = 0; i < 6; i++) T.put(sphere(0.045, 0.045, 0.045, 6, 4), brass, -0.95 + i * 0.38, 0.5, z); // 리벳
  for (let i = 0; i < 7; i++) T.put(boxG(0.1, 0.16, 0.32), i % 2 ? dark : yel, 1.02, 0.92, -0.96 + i * 0.32);   // 경고 줄무늬
  // 옆구리 배기관: 몸통 옆을 따라 뒤로 휘어 나간다
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(0.6, -0.5, s * 1.0), V(0.1, -0.65, s * 1.15), V(-0.8, -0.55, s * 1.12), V(-1.25, -0.1, s * 0.95)]);
    T.add(new THREE.TubeGeometry(c, 10, 0.08, 6), dark, new THREE.Matrix4());
    for (let i = 0; i < 4; i++) T.put(boxG(0.18, 0.04, 0.22), steel, -0.7 + i * 0.25, 0.15 - i * 0.04, s * 1.05);   // 사다리 발판
  }

  // ── 조종실: 앞으로 튀어나온 상자, 불 켜진 창, 철망, 탐조등(빛 줄기)
  T.put(rb(1.05, 0.95, 1.15, 0.12), plate, 1.45, 0.25, 0);
  T.put(rb(0.9, 0.12, 1.25, 0.05), dark, 1.5, 0.76, 0);                                                  // 차양
  T.put(boxG(0.06, 0.34, 0.42), glow, 1.98, 0.38, -0.25); T.put(boxG(0.06, 0.34, 0.42), glow, 1.98, 0.38, 0.25);
  for (const z of [-0.58, 0.58]) T.put(boxG(0.5, 0.26, 0.05), glow, 1.5, 0.4, z);
  for (const y of [0.2, 0.4, 0.58]) T.put(cyl(0.025, 0.025, 1.0, 5), dark, 2.03, y, 0, Math.PI / 2);  // 창 철망
  for (const z of [-0.45, 0, 0.45]) T.put(cyl(0.03, 0.03, 0.55, 6), dark, 1.75, 0.85, z, 0, 0, Math.PI / 2);
  T.put(rb(0.5, 0.3, 0.9, 0.06), steel, 1.9, -0.25, 0);                                                  // 앞 범퍼
  for (const z of [-0.3, 0, 0.3]) T.put(new THREE.ConeGeometry(0.07, 0.3, 4).rotateZ(-Math.PI / 2), brass, 2.2, -0.32, z);
  for (const z of [-0.4, 0.4]) {
    T.put(cyl(0.13, 0.13, 0.22, 12), steel, 1.72, 0.98, z, 0, 0, Math.PI / 2);
    T.put(cyl(0.1, 0.1, 0.03, 12), lamp, 1.84, 0.98, z, 0, 0, Math.PI / 2);
  }
  T.put(cyl(0.02, 0.02, 0.9, 4), dark, 1.1, 1.35, 0.5); T.put(sphere(0.05, 0.05, 0.05, 6, 4), red, 1.1, 1.82, 0.5);   // 안테나
  T.put(cyl(0.02, 0.02, 0.6, 4), dark, 0.9, 1.25, -0.55); T.put(sphere(0.04, 0.04, 0.04, 6, 4), red, 0.9, 1.57, -0.55);

  // ── 지붕: 위에서 내려다보는 판이라 가장 공들인다. 해치·환기 살창·덧댄 판·전선 뭉치·도는 탐지기
  T.put(cyl(0.32, 0.36, 0.14, 16), steel, -0.15, 1.2, 0.35);                                             // 해치
  T.put(new THREE.TorusGeometry(0.34, 0.04, 6, 18).rotateX(Math.PI / 2), brass, -0.15, 1.27, 0.35);
  T.put(boxG(0.36, 0.05, 0.06), dark, -0.15, 1.3, 0.35);                                                 // 손잡이
  { const g2 = T.sub(M(0.35, 1.17, -0.55, 0, 0.1, 0));                                                    // 환기 살창
    g2.put(boxG(0.7, 0.08, 0.6), dark, 0, 0, 0);
    for (let i = 0; i < 5; i++) g2.put(boxG(0.08, 0.06, 0.56), steel, -0.26 + i * 0.13, 0.06, 0, 0, 0, 0.4); }
  T.put(boxG(0.75, 0.05, 0.55), scrap, -0.65, 1.16, -0.45, 0, -0.18, 0.03);                             // 덧댄 판
  for (const [x, z] of [[-0.98, -0.66], [-0.35, -0.66], [-0.98, -0.22], [-0.35, -0.24]] as const) T.put(sphere(0.04, 0.04, 0.04, 6, 4), brass, x, 1.2, z);
  T.put(new THREE.TorusGeometry(0.2, 0.08, 6, 14).rotateX(Math.PI / 2), dark, 0.55, 1.2, 0.5);         // 전선 감개
  T.put(new THREE.TorusGeometry(0.2, 0.025, 4, 14).rotateX(Math.PI / 2), yel, 0.55, 1.26, 0.5);
  { const rad = T.sub(M(-0.75, 1.15, 0.65, 0, walk ? -ph * TAU : 0.8 + 0.5 * br, 0));                              // 도는 탐지기
    rad.put(cyl(0.05, 0.05, 0.6, 6), dark, 0, 0.3, 0);
    rad.put(new THREE.SphereGeometry(0.32, 12, 6, 0, Math.PI, 0, Math.PI / 2).rotateZ(Math.PI / 2).scale(0.5, 1, 1), steel, 0.05, 0.6, 0);
    rad.put(sphere(0.05, 0.05, 0.05, 6, 4), red, 0.2, 0.6, 0); }

  // ── 등: 보일러, 도는 환풍 날개, 굴뚝 둘과 피어오르는 연기
  T.put(cyl(0.62, 0.62, 1.5, 16), steel, -1.35, 0.25, 0);
  for (const y of [-0.2, 0.25, 0.7]) T.put(new THREE.TorusGeometry(0.63, 0.05, 6, 20).rotateX(Math.PI / 2), brass, -1.35, y, 0);
  T.put(boxG(0.06, 0.45, 0.6), fire, -1.98, 0.0, 0);                                                     // 불구멍
  for (let i = 0; i < 4; i++) T.put(boxG(0.04, 0.05, 0.62), dark, -2.0, -0.18 + i * 0.12, 0);           // 불구멍 쇠살
  { const fan = T.sub(M(-1.35, 1.02, 0, 0, walk ? ph * TAU / 3 : 0.3 + 0.4 * br, 0));                                // 환풍 날개 (120° 마다 같은 모양 → 이어 돈다)
    fan.put(cyl(0.5, 0.5, 0.08, 18), dark, 0, -0.05, 0);
    for (let i = 0; i < 3; i++) fan.put(boxG(0.85, 0.03, 0.2), brass, Math.cos(i * TAU / 3) * 0.22, 0.02, Math.sin(i * TAU / 3) * 0.22, 0.35, -i * TAU / 3, 0);
    fan.put(sphere(0.09, 0.06, 0.09, 8, 6), steel, 0, 0.05, 0); }
  for (const z of [-0.42, 0.42]) {
    T.put(cyl(0.17, 0.17, 1.5, 12), dark, -1.25, 1.55, z, 0, 0, 0.32);
    T.put(cyl(0.21, 0.21, 0.12, 12), brass, -1.4, 2.0, z, 0, 0, 0.32);
    T.put(cyl(0.13, 0.05, 0.12, 12), fire, -1.5, 2.28, z, 0, 0, 0.32);
    for (let k = 0; k < 3; k++) {                                                                          // 연기: 굴뚝에서 위·뒤로 흘러가며 부푼다
      const t = walk ? (ph + k / 3 + (z > 0 ? 0.15 : 0)) % 1 : (k / 3 + 0.1 + (it >= 0 ? 0.08 * (1 + br) : 0));
      const r = 0.18 + t * 0.32;
      T.put(sphere(r, r * 0.85, r, 10, 8), smoke, -1.6 - t * 0.9, 2.45 + t * 1.0, z * (1 + t * 0.4));
    }
  }
  // ── 어깨 덮개 (경고 줄무늬, 가장자리 이빨)
  for (const s of [-1, 1]) {
    T.put(bumpy(sphere(0.72, 0.5, 0.62, 16, 10), 0.03, 3, 5 + s), plate, 0.15, 0.75, s * 1.35);
    for (let i = 0; i < 4; i++) T.put(boxG(0.16, 0.1, 0.5), i % 2 ? dark : yel, -0.35 + i * 0.22, 1.05, s * 1.35);
    for (let i = 0; i < 4; i++) T.put(new THREE.ConeGeometry(0.06, 0.22, 4), steel, -0.35 + i * 0.25, 1.22, s * 1.55, s * -0.4, 0, 0);
  }

  // ── 오른팔(+z): 굴착 버킷. 다리와 엇갈려 앞뒤로 흔들리고, 버킷 밑에 쇠사슬이 매달려 흔들린다
  { const swing = walk ? -Math.cos(TAU * ph) * 0.3 : S ? 0.85 * aSw : 0.06 * br;
    const raise = S && aSw < 0 ? -aSw : 0;                                                                // 감을 땐 버킷을 뒤 위로 치켜든다
    const A = T.sub(M(0.15, 0.55, 1.6, 0, 0, 0.14));                                                     // 몸통 기울기를 되돌린 어깨 좌표
    const sh = V(0, 0, 0), el = V(0.75 + swing, -1.1 + raise * 0.5, 0.25), wr = V(1.85 + swing * 1.4, -1.85 + Math.abs(swing) * 0.3 + raise * 0.9, 0.2);
    A.put(sphere(0.38, 0.38, 0.38), dark, 0, 0, 0);
    A.tube(sh, el, 0.3, 0.26, plate, 10); A.tube(el, wr, 0.26, 0.22, body, 10);
    A.tube(sh.clone().add(V(0.15, 0.3, 0.25)), el.clone().add(V(0.1, 0.25, 0.22)), 0.07, 0.06, brass, 6);
    A.tube(el.clone().add(V(0, 0.25, 0.2)), wr.clone().add(V(-0.2, 0.3, 0.2)), 0.06, 0.05, brass, 6);
    A.put(sphere(0.28, 0.28, 0.28), dark, el.x, el.y, el.z);
    const bk = A.sub(M(wr.x, wr.y, wr.z, 0, 0, -0.55 - swing * 0.6));
    bk.put(boxG(0.12, 0.9, 1.0), steel, 0, 0, 0);
    bk.put(boxG(0.8, 0.1, 1.0), steel, 0.4, -0.45, 0);
    for (const z of [-0.5, 0.5]) bk.put(boxG(0.8, 0.9, 0.06), dark, 0.4, 0, z);
    for (const z of [-0.36, -0.12, 0.12, 0.36]) bk.put(new THREE.ConeGeometry(0.08, 0.32, 4).rotateZ(-Math.PI / 2), brass, 0.92, -0.45, z);
    bk.put(boxG(0.3, 0.2, 0.7), rust(0x4a3a2c), 0.35, -0.3, 0);                                         // 퍼 담은 흙·고철
    // 쇠사슬: 팔꿈치에서 늘어져 흔들린다
    const ang = walk ? Math.sin(TAU * ph - 0.8) * 0.35 : S ? -0.4 * aSw : 0.1 * Math.sin(it - 0.8);
    for (let i = 0; i < 6; i++) {
      const r = 0.14 * (i + 0.5);
      A.put(new THREE.TorusGeometry(0.06, 0.02, 4, 8), steel, el.x + Math.sin(ang) * r, el.y - 0.25 - Math.cos(ang) * r, el.z + 0.1, 0, i % 2 ? Math.PI / 2 : 0, ang);
    }
  }

  // ── 왼팔(-z): 쌍열 기관포, 탄창 드럼과 탄띠
  { const kick = walk ? Math.sin(TAU * ph) * 0.05 : S ? 0.24 * S.arc : 0.02 * br;
    const back = S ? -0.3 * S.arc : 0;                                                                    // 쏠 때 포신이 뒤로 밀린다
    const A = T.sub(M(0.2, 0.45, -1.6, 0, 0, 0.14 + kick));
    A.put(sphere(0.36, 0.36, 0.36), dark, 0, 0, 0);
    A.tube(V(0, 0, 0), V(0.5, -0.8, -0.2), 0.28, 0.24, plate, 10);
    A.put(rb(1.3, 0.55, 0.6, 0.08), steel, 1.0, -0.9, -0.2);
    A.put(rb(0.9, 0.12, 0.66, 0.04), yel, 1.05, -0.58, -0.2);
    A.put(cyl(0.32, 0.32, 0.35, 16), brass, 0.7, -0.9, -0.62, Math.PI / 2);                             // 탄창 드럼
    A.put(cyl(0.12, 0.12, 0.37, 10), dark, 0.7, -0.9, -0.62, Math.PI / 2);
    for (let i = 0; i < 5; i++) A.put(boxG(0.12, 0.07, 0.16), brass, 0.85 + i * 0.12, -0.6 + Math.sin(i * 0.7) * 0.04, -0.5 + i * 0.03);   // 탄띠
    for (const dy of [-0.13, 0.13]) {
      A.put(cyl(0.09, 0.09, 1.5, 10), dark, 2.3 + back, -0.9 + dy, -0.2, 0, 0, Math.PI / 2);
      A.put(cyl(0.12, 0.12, 0.08, 10), steel, 1.8 + back, -0.9 + dy, -0.2, 0, 0, Math.PI / 2);
      A.put(boxG(0.22, 0.16, 0.2), steel, 3.05 + back, -0.9 + dy, -0.2);
      A.put(cyl(0.03, 0.06, 0.04, 8), glow, 3.18 + back, -0.9 + dy, -0.2, 0, 0, Math.PI / 2);
      // 포구 불꽃: 모든 자세에 같은 부품이 있어야 자세끼리 섞이므로, 쏘지 않을 땐 아주 작게 접어 둔다
      const fs = 0.01 + flash;
      A.add(new THREE.ConeGeometry(0.16, 0.7, 6).rotateZ(-Math.PI / 2).translate(0.35, 0, 0), fire, M(3.2 + back, -0.9 + dy, -0.2, flash * 0.6, 0, 0, fs));
    }
    // 굵은 전선 다발: 몸통에서 포로
    const c = new THREE.CatmullRomCurve3([V(-0.4, 0.2, 0.2), V(-0.2, -0.5, -0.45), V(0.4, -1.3, -0.5), V(0.8, -1.15, -0.35)]);
    A.add(new THREE.TubeGeometry(c, 10, 0.06, 6), dark, new THREE.Matrix4());
  }
  return root.group();
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { brn_colossus: build };
