/**
 * 5.47 식은 해 (19장): 꺼진 해와 같은 검은 돌껍질, 갈라진 틈에서만 불씨가 비친다. 살이나 이빨은 없다.
 * - 식은 불똥: 껍질 조각이 둘러싼 작은 불씨 덩이. 뛰어올라 부딪는다.
 * - 식은 껍데기: 돌덩이가 사람 모양으로 뭉친 것. 두 주먹을 모아 내리친다.
 * - 해였던 손: 바닥을 뚫고 솟은 거대한 돌손. 손바닥을 쳐들었다가 앞을 내리친다.
 * - 선주의 메아리(우리 편): 빛으로 된 두루마기 차림의 키 큰 이. 렌즈 달린 지팡이를 내민다.
 * 앞이 +x, 위가 +y. 자세마다 부품 수가 같아야 한다(자세 사이를 섞는다).
 */
import * as THREE from 'three';
import { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, gait, glowMat, idlePhase, lit, mesh } from './frontierModels';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const crust = () => keep(new THREE.MeshStandardMaterial({ color: 0x4a423e, roughness: 0.92, metalness: 0.04, flatShading: true }));
const deep = () => keep(new THREE.MeshStandardMaterial({ color: 0x2c2725, roughness: 0.95, metalness: 0, flatShading: true }));
const ember = (k: number) => keep(glowMat(0xd8480f, k));
const stepOf = (ph: number) => (ph >= ATTACK_POSE && ph < IDLE_POSE ? Math.min(5, Math.max(0, Math.round((ph - ATTACK_POSE) * ATTACK_STEPS))) : -1);

/** 울퉁불퉁한 껍질 조각 (늘 같은 모양) */
function chunk(seed: number, sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed * 1.7) + Math.sin(z * 3.9 + seed * 0.6) * 0.6, k = 0.92 + n * 0.12;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals(); return g;
}
/** 두 점 사이를 껍질 조각 둘과 속불로 잇는다. 조각의 돌림이 자세마다 흔들리지 않게 옆 방향을 고정한다 */
function boneOf(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, seed: number, sh: THREE.Material, em: THREE.Material): void {
  const t = b.clone().sub(a), L = t.length(), y = t.clone().normalize(), z = V(0, 0, 1), x = y.clone().cross(z).normalize(), zz = x.clone().cross(y);
  const o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, zz)); g.add(o);
  o.add(lit(new THREE.CylinderGeometry(r * 0.6, r * 0.66, L, 8), em, 0, L / 2, 0));
  o.add(mesh(chunk(seed, r, L * 0.4, r), sh, 0, L * 0.26, 0), mesh(chunk(seed + 2, r * 0.94, L * 0.4, r * 0.94), sh, 0, L * 0.78, 0));
}
const lerpTab = (tab: readonly number[][], i: number) => tab[i];

export function coldMote(ph: number): THREE.Group {
  const g = new THREE.Group(), sh = crust(), em = ember(1.3), st = stepOf(ph), t = ph >= 0 && ph < 1 ? ph * Math.PI * 2 : 0, it = idlePhase(ph);
  const [dx, up, open] = st >= 0 ? lerpTab([[-0.12, 0.05, 0.02], [0.1, 0.4, 0.12], [0.5, 0.12, 0.2], [0.42, 0.05, 0.12], [0.2, 0.08, 0.05], [0.05, 0.02, 0.02]], st) : [0, Math.abs(Math.sin(t)) * 0.22 + (it >= 0 ? Math.sin(it) * 0.04 : 0), 0.03 + (it >= 0 ? 0.03 * Math.cos(it) : 0)];
  const b = new THREE.Group(); b.position.set(dx, 0.52 + up, 0); b.rotation.z = -t; g.add(b);
  b.add(lit(new THREE.SphereGeometry(0.27, 14, 10), em, 0, 0, 0));
  for (let i = 0; i < 11; i++) { // 껍질 조각을 구면에 고르게
    const v = 1 - ((i + 0.5) / 11) * 2, a = i * 2.39996, q = Math.sqrt(1 - v * v), n = V(Math.cos(a) * q, v, Math.sin(a) * q);
    const m = mesh(chunk(i * 1.7, 0.225, 0.1, 0.215), sh, 0, 0, 0); m.position.copy(n.clone().multiplyScalar(0.3 + open)); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); b.add(m);
  }
  for (let i = 0; i < 3; i++) g.add(mesh(chunk(i + 20, 0.07, 0.06, 0.07), sh, dx - 0.36 - i * 0.14, 0.36 + up * 0.5 + (i % 2) * 0.16, (i - 1) * 0.16)); // 뒤에 흘리는 부스러기
  return g;
}

/** 두 주먹 자리 [x, y, z반폭]와 몸 기울기: 치켜들기 → 정점 → 내리치기 → 눌린 채 → 거두기 */
const HUSK: readonly number[][] = [[0.7, 3.3, 0.62, 0.02], [-0.15, 4.5, 0.4, 0.16], [1.85, 0.75, 0.34, -0.42], [1.8, 0.55, 0.36, -0.46], [1.45, 1.05, 0.75, -0.24], [0.95, 1.3, 1.1, -0.1]];
export function coldHusk(ph: number): THREE.Group {
  const g = new THREE.Group(), sh = crust(), dk = deep(), em = ember(1.05), st = stepOf(ph), t = ph >= 0 && ph < 1 ? ph : -1, it = idlePhase(ph), br = it >= 0 ? Math.sin(it) * 0.04 : 0, sw = t >= 0 ? Math.sin(t * Math.PI * 2) : 0;
  for (const s of [1, -1]) { // 다리
    const [dx, up] = gait(t, 0, s, 0.5, 0.34), hip = V(0, 1.55, s * 0.42), foot = V(dx, 0.2 + up, s * 0.5), knee = V((hip.x + foot.x) / 2 + 0.22, (hip.y + foot.y) / 2 + 0.05, s * 0.5);
    boneOf(g, hip, knee, 0.3, 3 + s, sh, em); boneOf(g, knee, foot, 0.32, 7 + s, sh, em); g.add(mesh(chunk(11 + s, 0.46, 0.2, 0.32), dk, foot.x + 0.12, foot.y, foot.z));
  }
  const tilt = st >= 0 ? HUSK[st][3] : -0.08, body = new THREE.Group(); body.position.set(0, 1.55 + br, 0); body.rotation.z = tilt; g.add(body);
  body.add(lit(new THREE.SphereGeometry(0.66, 16, 12), em, 0.05, 0.95, 0));
  [[0, 0.1, 0, 0.62, 0.36, 0.6], [0.36, 0.78, 0.4, 0.46, 0.56, 0.48], [0.36, 0.78, -0.4, 0.46, 0.56, 0.48], [-0.42, 0.85, 0, 0.5, 0.7, 0.8], [0.12, 1.45, 0.58, 0.56, 0.4, 0.5], [0.12, 1.45, -0.58, 0.56, 0.4, 0.5], [-0.1, 1.62, 0, 0.6, 0.34, 0.56]].forEach(([x, y, z, a, b, c], i) => body.add(mesh(chunk(i * 2.3 + 1, a, b, c), sh, x, y, z)));
  // 머리: 불씨 위에 투구처럼 얹힌 껍질
  body.add(lit(new THREE.SphereGeometry(0.2, 12, 8), ember(1.8), 0.36, 1.98, 0), mesh(chunk(31, 0.36, 0.26, 0.36), sh, 0.2, 2.2, 0), mesh(chunk(33, 0.26, 0.16, 0.3), dk, 0.24, 1.8, 0));
  body.updateMatrix();
  for (const s of [1, -1]) {
    const sho = V(0.1, 1.45, s * 0.98).applyMatrix4(body.matrix), [hx, hy, hz] = st >= 0 ? HUSK[st] : [0.45 + sw * -s * 0.5, 1.1 + br * 2, 1.25], hand = V(hx, hy, s * hz);
    const el = sho.clone().add(hand).multiplyScalar(0.5).add(V(-0.25, -0.05, s * 0.35));
    boneOf(g, sho, el, 0.27, 13 + s, sh, em); boneOf(g, el, hand, 0.33, 17 + s, sh, em); g.add(mesh(chunk(21 + s, 0.44, 0.42, 0.42), dk, hand.x, hand.y, hand.z), lit(new THREE.TorusGeometry(0.34, 0.05, 5, 12).rotateY(Math.PI / 2), em, hand.x, hand.y, hand.z));
  }
  return g;
}

/** 팔 기울기(뒤 +), 손목 꺾임(앞 -), 손가락 굽힘 */
const HAND: readonly number[][] = [[0.3, 0.35, 0.02], [0.1, 0.14, 0], [-0.48, -0.82, 0], [-0.52, -0.88, 0.04], [-0.4, -0.55, 0.42], [-0.12, -0.2, 0.34]];
export function sunHand(ph: number): THREE.Group {
  const g = new THREE.Group(), sh = crust(), dk = deep(), em = ember(0.95), st = stepOf(ph), it = idlePhase(ph), w = ph >= 0 && ph < 1 ? Math.sin(ph * Math.PI * 2) : 0, br = it >= 0 ? Math.sin(it) : 0;
  const [lean, wrist, curl] = st >= 0 ? HAND[st] : [-0.04 + w * 0.1 + br * 0.02, -0.1 - w * 0.08, 0.3 + br * 0.06 + w * 0.08];
  for (let i = 0; i < 14; i++) { // 뚫고 나온 자리: 들린 바닥돌과 그 밑의 불빛
    const a = (i / 14) * Math.PI * 2, R = 1.95 + (i % 3) * 0.3, m = mesh(new THREE.BoxGeometry(0.9, 0.22, 0.7 + (i % 2) * 0.25), i % 2 ? dk : sh, Math.cos(a) * R, 0.16 + (i % 3) * 0.08, Math.sin(a) * R); m.rotation.set(0, -a, 0.42 + (i % 4) * 0.08); g.add(m);
  }
  g.add(lit(new THREE.CylinderGeometry(1.7, 1.9, 0.1, 28), dk, 0, 0.05, 0));
  const arm = new THREE.Group(); arm.rotation.z = lean; g.add(arm);
  arm.add(lit(new THREE.CylinderGeometry(0.8, 1.05, 2, 14).scale(0.75, 1, 1.1), em, 0, 0.95, 0));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { // 손목을 두른 껍질
    const a = ((i + (r % 2) * 0.5) / 7) * Math.PI * 2, m = mesh(chunk(r * 7 + i, 0.28, 0.66, 0.56), sh, Math.cos(a) * (0.82 - r * 0.1), 0.5 + r * 0.95, Math.sin(a) * (1.18 - r * 0.1)); m.rotation.y = -a; arm.add(m);
  }
  // 손: 손목은 짧고 손바닥은 넓게, 다섯 손가락은 활짝
  const hand = new THREE.Group(); hand.position.y = 1.75; hand.scale.setScalar(1.55); hand.rotation.z = wrist; arm.add(hand);
  hand.add(lit(new THREE.SphereGeometry(1, 18, 12).scale(0.4, 1.12, 1.3), em, 0, 1.1, 0));
  // 손등과 손바닥 껍질: 앞(+x)이 손바닥. 손바닥 가운데는 갈라져 불씨가 비친다
  for (let i = 0; i < 9; i++) { const y = 0.35 + Math.floor(i / 3) * 0.78, z = ((i % 3) - 1) * 0.86; hand.add(mesh(chunk(i + 40, 0.32, 0.5, 0.54), sh, -0.4, y, z), mesh(chunk(i + 60, i === 4 ? 0.12 : 0.24, i === 4 ? 0.26 : 0.42, i === 4 ? 0.28 : 0.46), dk, 0.36, y, z)); }
  const finger = (base: THREE.Vector3, splay: number, len: number, r: number, c0: number, seed: number) => {
    let at: THREE.Object3D = hand, pos = base;
    for (let i = 0; i < 3; i++) {
      const L = len * [0.42, 0.33, 0.27][i], o = new THREE.Group(); o.position.copy(pos); o.rotation.z = -(i === 0 ? c0 + curl * 0.7 : curl * 1.35 + 0.12); if (i === 0) o.rotation.x = splay; at.add(o);
      o.add(lit(new THREE.CylinderGeometry(r * 0.6, r * 0.72, L, 8), em, 0, L / 2, 0), mesh(chunk(seed + i * 3, r * (1.06 - i * 0.1), L * 0.56, r * (1.1 - i * 0.1)), sh, 0, L * 0.5, 0), mesh(chunk(seed + i * 3 + 1, r * 0.8, r * 0.5, r * 0.85), dk, -r * 0.2, L * 0.98, 0));
      at = o; pos = V(0, L, 0);
    }
  };
  [-0.96, -0.33, 0.33, 0.96].forEach((z, i) => finger(V(0, 2.15 + (i === 1 || i === 2 ? 0.18 : 0), z), z * 0.34, i === 0 ? 2.3 : i === 3 ? 2.0 : 2.75, 0.38, 0.05, i * 11));
  finger(V(0.1, 0.7, 1.2), 1.05, 2.1, 0.44, 0.3, 71);
  return g;
}

/** 지팡이 손 [x, y] · 지팡이 기울기(앞 -) · 몸 기울기 */
const ECHO: readonly number[][] = [[0.18, 1.35, 0.22, 0.04], [0.3, 1.5, -0.2, 0], [0.62, 1.4, -0.85, -0.1], [0.6, 1.38, -0.8, -0.1], [0.46, 1.3, -0.4, -0.05], [0.36, 1.25, -0.12, 0]];
export function firstEcho(ph: number): THREE.Group {
  const g = new THREE.Group(), st = stepOf(ph), t = ph >= 0 && ph < 1 ? ph * Math.PI * 2 : 0, sw = Math.sin(t), it = idlePhase(ph), br = it >= 0 ? Math.sin(it) * 0.02 : 0;
  const robe = keep(new THREE.MeshStandardMaterial({ color: 0x7f97c4, emissive: 0x2f56a8, emissiveIntensity: 0.28, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })), pale = keep(new THREE.MeshStandardMaterial({ color: 0xdfe8fa, emissive: 0x4a6cb0, emissiveIntensity: 0.2, roughness: 0.5 })), glow = keep(glowMat(0xffdca0, 1.3));
  const [hx, hy, rod, tilt] = st >= 0 ? ECHO[st] : [0.36 + sw * 0.05, 1.22 + br, -0.06, 0];
  // 두루마기: 자락이 걸음에 맞춰 앞뒤로 흔들린다
  const skirt = new THREE.CylinderGeometry(0.2, 0.44, 1.12, 20, 5, true), p = skirt.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = (0.56 - p.getY(i)) / 1.12, a = Math.atan2(p.getZ(i), p.getX(i)); p.setXYZ(i, p.getX(i) * (1 + 0.1 * k * Math.sin(a * 7)) + k * k * sw * 0.14, p.getY(i), p.getZ(i) * (1 + 0.1 * k * Math.sin(a * 7)) + k * k * Math.cos(t) * 0.05); }
  skirt.computeVertexNormals(); g.add(mesh(skirt, robe, 0, 0.64, 0));
  const top = new THREE.Group(); top.position.y = 1.16 + br; top.rotation.z = tilt; g.add(top);
  top.add(mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.5, 14).scale(0.72, 1, 1.05), robe, 0, 0.24, 0), mesh(new THREE.ConeGeometry(0.4, 0.3, 16, 1, true).scale(0.8, 1, 1.05), pale, 0, 0.44, 0), lit(new THREE.BoxGeometry(0.02, 0.5, 0.05), glow, 0.17, 0.2, 0));
  // 두건 쓴 머리, 뒤로 뜬 고리
  top.add(mesh(new THREE.SphereGeometry(0.17, 16, 12).scale(0.95, 1.2, 0.95), robe, 0, 0.74, 0), mesh(new THREE.ConeGeometry(0.15, 0.22, 14).rotateZ(0.7), robe, -0.13, 0.86, 0), lit(new THREE.SphereGeometry(0.1, 12, 8).scale(0.5, 1.15, 0.8), glow, 0.125, 0.73, 0), lit(new THREE.TorusGeometry(0.34, 0.014, 6, 32).rotateY(Math.PI / 2), glow, -0.2, 0.78, 0));
  const arm = (s: number, hand: THREE.Vector3) => { // 넓은 소매
    const a = V(0, 1.55 + br, s * 0.27), d = hand.clone().sub(a), L = d.length(), y = d.normalize(), x = y.clone().cross(V(0, 0, 1)).normalize(), o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    o.add(mesh(new THREE.CylinderGeometry(0.13, 0.065, L, 10, 1, true), robe, 0, L / 2, 0), mesh(new THREE.SphereGeometry(0.055, 8, 6), pale, 0, L, 0)); g.add(o);
  };
  const h = V(hx, hy, -0.3); arm(-1, h); arm(1, st >= 0 ? V(hx - 0.12, hy - 0.14, -0.1) : V(0.12 - sw * 0.08, 1.05, 0.36));
  const staff = new THREE.Group(); staff.position.copy(h); staff.rotation.z = rod; g.add(staff);
  staff.add(mesh(new THREE.CylinderGeometry(0.022, 0.028, 2, 8), pale, 0, 0.1, 0), mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 24), pale, 0, 1.26, 0), lit(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 1, 0.45), glow, 0, 1.26, 0));
  return g;
}
