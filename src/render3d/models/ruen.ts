/**
 * 루엔 부대 (공생 · 정원사): 공생체와 한 몸이 된 정원 지기들. 공생 집안(에반·셀린)처럼 윤기 도는 갑각 판과 울퉁불퉁한 살이 기본이되,
 * 루엔 부대는 갑각 위로 덩굴이 감기고 나무껍질이 자라며, 빛은 호박빛 꽃가루 하나뿐이다 (보라·연두·분홍·빨강 빛은 쓰지 않는다).
 *  - ru_pruner 가지치기병: 낮고 다부진 몸. 둥근 등딱지에 덩굴이 감겼다. 몸만 한 큰 낫을 두 손으로 비껴 든다.
 *  - ru_pollen 꽃가루 사수: 가늘고 큰 몸, 긴 다리. 등에 커다란 꽃봉오리 통, 손에 꽃잎 주둥이가 달린 긴 관 발사기.
 *  - ru_ancient 걸어 다니는 고목: 사람 키의 1.7 배쯤 되는 나무 거인. 어깨·등에서 가지와 잎이 솟고, 발은 뿌리가 갈라져 땅을 짚는다.
 *  - 식물 (씨앗 심기): ru_sprout 싹(흙더미에서 말린 잎 둘과 빛나는 봉오리) → ru_bush 가시 덤불(낮고 넓은 가시 둥지)
 *    → ru_tree 작은 나무(굵은 줄기·잎 뭉치·호박빛 열매). 단계마다 키와 모양이 확 달라진다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { ATTACK_POSE, IDLE_POSE, bumpy, idlePhase, swingAt } from '../frontierModels';
import { hull, joint, kitMat, lit, mesh, prism, tube } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';
import { step } from '../shapeKit';

const AMBER = 0xffc24a;

/* ───────────── 재질 (모두 제 색을 지킨다) ───────────── */
const std = (o: THREE.MeshStandardMaterialParameters) => kitMat(new THREE.MeshStandardMaterial(o));
function ruKit() {
  return {
    bark: std({ color: 0x4a3524, roughness: 0.92, metalness: 0.02, flatShading: true }),        // 나무껍질
    bark2: std({ color: 0x6a4e34, roughness: 0.88, metalness: 0.02, flatShading: true }),       // 밝은 껍질·속살
    shell: std({ color: 0x2e3a22, roughness: 0.28, metalness: 0.22 }),                          // 윤기 도는 이끼빛 갑각
    shell2: std({ color: 0x1c2316, roughness: 0.22, metalness: 0.3 }),                          // 짙은 갑각 (겹 판 테두리)
    flesh: std({ color: 0x5c3a28, roughness: 0.55, metalness: 0.04 }),                          // 갑각 틈의 살
    leaf: std({ color: 0x46702c, roughness: 0.7, metalness: 0, flatShading: true }),            // 잎
    leaf2: std({ color: 0x2c4a1e, roughness: 0.75, metalness: 0, flatShading: true }),          // 짙은 잎
    vine: std({ color: 0x3a5a24, roughness: 0.6, metalness: 0.02 }),                            // 덩굴
    soil: std({ color: 0x3a2a1c, roughness: 1, metalness: 0, flatShading: true }),              // 흙
    thorn: std({ color: 0xcdb98a, roughness: 0.4, metalness: 0.05, flatShading: true }),        // 가시 (상아빛)
    blade: std({ color: 0xd9cfb4, roughness: 0.25, metalness: 0.55, flatShading: true }),       // 낫날 (단단한 갑각 날)
    petal: std({ color: 0xffd486, emissive: 0xff9a1e, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0 }), // 꽃잎
    glow: std({ color: AMBER, emissive: AMBER, emissiveIntensity: 2.4, roughness: 0.4 }),       // 호박빛 꽃가루 빛
    hot: std({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 3.2, roughness: 0.3 }), // 봉오리 속 (더 밝게)
  };
}
type K = ReturnType<typeof ruKit>;

const walking = (ph: number) => ph >= 0 && ph < 1;
const sphere = (sx: number, sy: number, sz: number, w = 12, h = 8) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 울퉁불퉁한 덩어리 (살·흙·잎 뭉치) */
const lump = (sx: number, sy: number, sz: number, seed: number, amp = 0.16, w = 12, h = 9) => bumpy(sphere(sx, sy, sz, w, h), amp, 3.2 / ((sx + sy + sz) / 3), seed);
/** 반쪽 껍데기 판: n 쪽으로 엎어 놓는다 */
function shellPlate(g: THREE.Object3D, m: THREE.Material, p: THREE.Vector3, n: THREE.Vector3, sx: number, sy: number, sz: number, spin = 0): THREE.Mesh {
  const o = mesh(new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2).scale(sx, sy, sz), m);
  o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().normalize()); o.rotateY(spin); g.add(o); return o;
}
/** 점들을 잇는 덩굴·관 */
function vine(g: THREE.Object3D, m: THREE.Material, pts: THREE.Vector3[], r: number, seg = 16, radial = 5): void {
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, radial), m));
}
/** 잎 하나: 끝이 뾰족한 납작한 타원, p 에서 dir 쪽으로 눕힌다 */
function leafAt(g: THREE.Object3D, m: THREE.Material, p: THREE.Vector3, dir: THREE.Vector3, L: number): void {
  const o = mesh(new THREE.SphereGeometry(1, 6, 4).scale(L * 0.5, 0.012 + L * 0.03, L * 0.22).translate(L * 0.5, 0, 0), m);
  o.position.copy(p); o.quaternion.setFromUnitVectors(V(1, 0, 0), dir.clone().normalize()); g.add(o);
}
/** 꽃 하나: 꽃잎 다섯 + 빛나는 꽃술. 축 n 쪽을 본다 */
function flower(g: THREE.Object3D, K: K, p: THREE.Vector3, n: THREE.Vector3, r: number): void {
  const f = new THREE.Group(); f.position.copy(p); f.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().normalize()); g.add(f);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const pe = mesh(new THREE.SphereGeometry(1, 6, 4).scale(r * 0.55, r * 0.12, r * 0.32), K.petal, Math.cos(a) * r * 0.5, r * 0.08, Math.sin(a) * r * 0.5);
    pe.rotation.y = -a; pe.rotation.z = 0.35; f.add(pe);
  }
  f.add(lit(new THREE.IcosahedronGeometry(r * 0.28, 0), K.glow, 0, r * 0.18, 0));
}
/** 덩굴이 몸통을 감아 오른다: 중심 (cx, cz), 반지름 rx·rz, y0→y1 을 turns 바퀴 */
function spiral(c: THREE.Vector3, rx: number, rz: number, y0: number, y1: number, turns: number, a0 = 0, n = 10): THREE.Vector3[] {
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = a0 + t * turns * TAU; return V(c.x + Math.cos(a) * rx, y0 + (y1 - y0) * t, c.z + Math.sin(a) * rz); });
}

/* ───────────── 가지치기병 ───────────── */
/** 낮고 다부진 몸: 짧고 굵은 다리, 넓은 어깨, 둥근 등딱지(겹 판 셋)에 덩굴이 감겼다. 몸만 한 큰 낫을 두 손으로 비껴 든다 */
function pruner(ph: number): THREE.Group {
 const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), K = ruKit(), walk = walking(ph);
  const bob = bobOf(ph, 0.025), hipY = 0.54 + bob;
  legs(g, ph, { hipY, hipZ: 0.22, footZ: 0.3, L1: 0.3, L2: 0.28, w: 0.11, stride: 0.56, duty: 0.62, lift: 0.11,
    thigh: K.flesh, shin: K.shell, boot: K.bark, knee: K.shell2, boot3: [0.34, 0.2, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.22, -0.05, -0.36), 0.05); up.rotation.y += k.n(0, -0.55, 0.55);
  // 허리 살과 넓은 몸통 (앞이 조금 둥글다)
  up.add(mesh(hull([[oval(9, 0.2, 0.26), -0.06], [oval(9, 0.26, 0.34, 1.05), 0.12]]), K.flesh));
  up.add(mesh(hull([[oval(10, 0.25, 0.33), 0.1], [oval(10, 0.3, 0.42, 1.1), 0.34], [oval(10, 0.26, 0.4), 0.52], [oval(10, 0.15, 0.24), 0.62]]), K.shell));
  // 가슴 겹 판 둘 + 판 사이 빛 줄
  for (const [y, k] of [[0.28, 1], [0.46, 0.85]] as const) {
    up.add(mesh(prism([[0, 0.1], [0.06, 0.08], [0.08, -0.05], [0, -0.09]], 0.5 * k, 0.02).rotateY(Math.PI / 2), K.shell2, 0.25, y, 0));
    up.add(lit(new THREE.BoxGeometry(0.02, 0.018, 0.42 * k), K.glow, 0.3, y + 0.085, 0));
  }
  // 둥근 등딱지: 겹 판 셋이 위에서 아래로 겹쳤다 (위에서 보면 둥근 등)
  for (let i = 0; i < 3; i++) {
    const p = V(-0.12 - i * 0.07, 0.6 - i * 0.18, 0), n = V(-0.55 - i * 0.2, 1, 0);
    shellPlate(up, i % 2 ? K.shell2 : K.shell, p, n, 0.34 - i * 0.02, 0.17, 0.44 - i * 0.03, 0);
    up.add(lit(new THREE.TorusGeometry(0.3 - i * 0.02, 0.012, 3, 14, Math.PI).rotateY(Math.PI / 2).rotateZ(0.5 + i * 0.25), K.glow, p.x - 0.06, p.y + 0.02, 0));
  }
  // 등딱지를 감아 오른 덩굴 + 잎 넷 + 어깨에 핀 꽃
  const sp = spiral(V(-0.05, 0, 0), 0.34, 0.44, 0.05, 0.66, 1.2, 0.6);
  vine(up, K.vine, sp, 0.028, 18, 5);
  for (const i of [2, 4, 6, 8]) leafAt(up, i % 4 ? K.leaf : K.leaf2, sp[i], V(sp[i].x * 0.6 - 0.2, 0.5, sp[i].z), 0.2);
  flower(up, K, V(-0.06, 0.66, 0.3), V(-0.3, 1, 0.5), 0.11);
  // 낮게 묻힌 머리: 껍질 머리 + 갑각 두건 + 호박빛 눈줄
  up.add(mesh(lump(0.13, 0.12, 0.13, 3, 0.1), K.bark2, 0.14, 0.7, 0));
  shellPlate(up, K.shell2, V(0.1, 0.74, 0), V(-0.4, 1, 0), 0.17, 0.1, 0.17, 0);
  up.add(lit(new THREE.BoxGeometry(0.03, 0.025, 0.14), K.glow, 0.26, 0.71, 0));
  // 어깨 혹 (껍질)
  for (const s of [-1, 1]) up.add(mesh(lump(0.16, 0.11, 0.15, 5 + s, 0.14), K.bark, 0.02, 0.56, s * 0.46));
  up.updateMatrixWorld(true);
  // 큰 낫: 자루는 몸을 비스듬히 가로지르고, 날은 머리 위에서 앞으로 크게 굽어 내려온다 (휘두르는 무게가 보이게)
  const sw = walk ? Math.sin(ph * TAU) * 0.06 : 0;
  const scythe = new THREE.Group(); scythe.userData.decor = true; scythe.position.copy(k.v(V(0.18, 0.72 + bob, 0.05), V(0.02, 0.86, 0.26), V(0.34, 0.66, -0.06))); scythe.rotation.set(0, k.n(0, -1.15, 1.0), k.n(-0.15 + sw, 0.2, -0.45)); g.add(scythe);
  tube(scythe, V(-0.62, -0.58, 0.18), V(0.28, 0.82, -0.06), 0.028, 0.032, K.bark, 6);
  for (const t of [0.15, 0.55, 0.9]) {                                                                      // 자루를 감은 덩굴 마디
    const p = V(-0.62, -0.58, 0.18).lerp(V(0.28, 0.82, -0.06), t);
    scythe.add(mesh(new THREE.TorusGeometry(0.04, 0.014, 4, 8).rotateX(Math.PI / 2).rotateZ(-0.57), K.vine, p.x, p.y, p.z));
  }
  scythe.add(mesh(lump(0.07, 0.06, 0.07, 9, 0.12), K.bark2, 0.28, 0.82, -0.06));                           // 자루 끝 옹이
  // 초승달 날: 바깥 굽이 · 안쪽 굽이를 이은 판 (갑각 날) + 날끝 호박빛 줄
  const R1 = 1.0, R2 = 0.76, n = 9, a0 = 0.1, a1 = 1.6;
  const outer: Array<[number, number]> = [], inner: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    outer.push([Math.sin(a) * R1, Math.cos(a) * R1 - R1]);
    const r2 = R2 + (R1 - R2) * Math.pow(i / n, 1.6);
    inner.push([Math.sin(a) * r2 * 1.02, Math.cos(a) * r2 - R1 + (R1 - R2) * 0.35]);
  }
  const bladePts = [...outer, ...inner.reverse()];
  const bl = mesh(prism(bladePts, 0.04, 0.012), K.blade, 0.26, 0.86, -0.06); bl.rotation.z = -0.25; scythe.add(bl);
  const edge = lit(new THREE.TorusGeometry(R2 * 1.0, 0.014, 3, 12, a1 - a0 - 0.15).rotateZ(Math.PI / 2 - a1 + 0.1).translate(0, -R1 + (R1 - R2) * 0.4, 0), K.glow, 0.26, 0.86, -0.06);
  edge.rotation.z = -0.25; scythe.add(edge);
  scythe.updateMatrixWorld(true);
  // 두 손이 자루를 쥔다 (앞손·뒷손)
  const hA = scythe.localToWorld(V(-0.05, 0.3, 0.03)), hB = scythe.localToWorld(V(-0.42, -0.27, 0.13));
  arm(g, w2(up, 0.02, 0.54, 0.44), hA, 0.3, 0.3, V(-0.2, -1, 0.8), 0.085, K.shell, K.bark2, K.bark, 0.08);
  arm(g, w2(up, 0.02, 0.54, -0.44), hB, 0.3, 0.32, V(-0.3, -1, -0.8), 0.085, K.shell, K.bark2, K.bark, 0.08);
  return g;
}

/* ───────────── 꽃가루 사수 ───────────── */
/** 가늘고 큰 몸: 긴 다리, 좁은 몸통, 길게 솟은 머리. 등에 몸통만 한 꽃봉오리 통(꽃받침이 감쌌다),
 *  손에는 꽃잎 주둥이가 달린 긴 관 발사기. 봉오리에서 발사기까지 덩굴 관이 이어진다 */
function pollen(ph: number): THREE.Group {
  const g = new THREE.Group(), K = ruKit(), walk = walking(ph);
  const bob = bobOf(ph, 0.035), hipY = 1.02 + bob;
  legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.12, L1: 0.54, L2: 0.52, w: 0.062, stride: 0.84, duty: 0.6, lift: 0.17,
    thigh: K.flesh, shin: K.shell, boot: K.bark, knee: K.shell2, boot3: [0.26, 0.11, 0.11] });
  const up = upperBody(g, ph, hipY, -0.06, 0.09);
  // 좁은 몸통 (허리 살 → 갑각 가슴)
  up.add(mesh(hull([[oval(8, 0.1, 0.12), -0.08], [oval(8, 0.12, 0.14), 0.14]]), K.flesh));
  up.add(mesh(hull([[oval(9, 0.12, 0.14), 0.12], [oval(9, 0.15, 0.19, 1.1), 0.38], [oval(9, 0.12, 0.17), 0.58], [oval(9, 0.07, 0.09), 0.68]]), K.shell));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.3, 0.02), K.glow, 0.16, 0.38, 0));                             // 가슴 가운데 빛 줄
  for (const s of [-1, 1]) shellPlate(up, K.shell2, V(0, 0.6, s * 0.17), V(0, 1, s * 0.9), 0.09, 0.05, 0.08);   // 작은 어깨판
  // 긴 목 + 길게 솟은 머리 (꽃받침 같은 갑각 볏)
  tube(up, V(0.02, 0.66, 0), V(0.05, 0.86, 0), 0.045, 0.04, K.flesh, 6);
  up.add(mesh(sphere(0.09, 0.15, 0.085, 10, 8), K.bark2, 0.07, 0.96, 0));
  for (const s of [-1, 0, 1]) {
    const c = mesh(new THREE.ConeGeometry(0.05, 0.26, 5).rotateZ(0.5 + Math.abs(s) * 0.15), K.shell, 0.0, 1.1, s * 0.05);
    c.rotation.x = s * 0.35; up.add(c);
  }
  up.add(lit(new THREE.BoxGeometry(0.02, 0.02, 0.12), K.glow, 0.16, 0.98, 0));
  // 등의 꽃봉오리 통: 큰 봉오리 + 꽃받침 다섯이 감싸고, 위가 조금 벌어져 호박빛 속이 보인다
  const bud = V(-0.3, 0.48, 0);
  up.add(mesh(lump(0.2, 0.34, 0.2, 21, 0.06, 12, 10), K.petal, bud.x, bud.y, bud.z));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const o = mesh(new THREE.SphereGeometry(1, 8, 6, 0, TAU, 0, Math.PI * 0.62).scale(0.11, 0.42, 0.06), K.leaf2, bud.x + Math.cos(a) * 0.15, bud.y - 0.14, bud.z + Math.sin(a) * 0.15);
    o.rotation.y = -a; up.add(o);
  }
  up.add(lit(new THREE.IcosahedronGeometry(0.09, 1), K.hot, bud.x, bud.y + 0.33, bud.z));
  up.add(mesh(new THREE.TorusGeometry(0.11, 0.025, 5, 10).rotateX(Math.PI / 2), K.leaf, bud.x, bud.y + 0.28, bud.z));
  // 봉오리를 등에 묶은 덩굴 띠 둘
  for (const y of [0.3, 0.5]) up.add(mesh(new THREE.TorusGeometry(0.17, 0.018, 4, 12).rotateX(Math.PI / 2).scale(1.35, 1, 1.15), K.vine, -0.15, y, 0));
  up.updateMatrixWorld(true);
  // 관 발사기: 어깨 높이에서 앞으로 길게, 끝은 꽃잎 주둥이
  const aimY = 1.46 + bob, lz = 0.16;
  const gun = new THREE.Group(); gun.position.set(0.12, aimY, lz); gun.rotation.z = walk ? Math.sin(ph * TAU * 2) * 0.02 : 0; g.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.78, 10).rotateZ(-Math.PI / 2), K.shell, 0.24, 0, 0));
  for (const x of [-0.02, 0.24, 0.5]) gun.add(mesh(new THREE.TorusGeometry(0.072, 0.016, 4, 10).rotateY(Math.PI / 2), K.bark, x, 0, 0));
  gun.add(lit(new THREE.BoxGeometry(0.58, 0.014, 0.014), K.glow, 0.26, 0.066, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.22, 10).rotateZ(-Math.PI / 2), K.bark2, -0.2, -0.02, 0));        // 뒤 손잡이 통
  for (let i = 0; i < 5; i++) {                                                                                           // 꽃잎 주둥이 (바깥으로 벌어진 다섯 잎)
    const holder = new THREE.Group(); holder.position.set(0.62, 0, 0); holder.rotation.x = (i / 5) * TAU; gun.add(holder);
    const pe = mesh(new THREE.SphereGeometry(1, 6, 4).scale(0.13, 0.03, 0.06).translate(0.11, 0, 0), K.petal, 0, 0.05, 0);
    pe.rotation.z = 0.6; holder.add(pe);
  }
  gun.add(lit(new THREE.IcosahedronGeometry(0.05, 0), K.hot, 0.65, 0, 0));
  gun.updateMatrixWorld(true);
  // 봉오리 → 발사기 뒤로 이어진 덩굴 관
  const t0 = w2(up, bud.x + 0.08, bud.y - 0.12, 0.16), t3 = gun.localToWorld(V(-0.28, -0.03, 0));
  vine(g, K.vine, [t0, t0.clone().add(V(0.05, -0.18, 0.12)), t3.clone().add(V(-0.12, -0.22, 0.06)), t3], 0.024, 14, 5);
  // 두 손: 뒷손은 손잡이, 앞손은 관 아래를 받친다
  arm(g, w2(up, 0, 0.58, 0.18), gun.localToWorld(V(-0.12, -0.06, 0)), 0.3, 0.3, V(-0.3, -1, 0.6), 0.05, K.shell, K.bark2, K.bark, 0.055);
  arm(g, w2(up, 0, 0.58, -0.18), gun.localToWorld(V(0.26, -0.07, -0.02)), 0.32, 0.36, V(-0.2, -1, -0.8), 0.05, K.shell, K.bark2, K.bark, 0.055);
  return g;
}

/* ───────────── 걸어 다니는 고목 ───────────── */
/** 나무 거인: 위로 갈수록 가늘어지며 살짝 비틀린 굵은 줄기 몸(세로 껍질 홈·옹이), 앞을 보는 옹이 구멍 눈 둘(호박빛),
 *  굵은 가지가 갈라져 손이 된 팔, 뿌리 다발이 땅을 움켜쥐는 다리. 어깨 둘·머리 위에 잎 뭉치 (위에서 봐도 나무 거인) */
const AN = { hipY: 1.12, hipZ: 0.36, footZ: 0.46, L1: 0.6, L2: 0.58, stride: 0.88, duty: 0.64, lift: 0.16 };
/** 비틀린 줄기: 아래 반지름 r0 → 위 r1, 높이 h. 둘레를 따라 세로 홈(ribs 개)이 파이고, 위로 갈수록 twist 만큼 돈다 */
function trunkGeo(r0: number, r1: number, h: number, twist: number, ribs: number, seed: number, rs = 18, hs = 8): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, h, rs, hs, false).translate(0, h / 2, 0);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / h;
    const len = Math.hypot(x, z);
    if (len < 1e-4) { p.setY(i, y); continue; }                                     // 위·아래 뚜껑 가운데
    const a0 = Math.atan2(z, x), a = a0 + twist * t;
    const groove = 1 - 0.09 * Math.max(0, Math.cos(a0 * ribs));                     // 세로 껍질 홈
    const knot = 1 + 0.06 * Math.sin(a0 * 3 + seed) * Math.sin(t * 7 + seed);       // 울퉁불퉁 옹이
    const r = (r0 + (r1 - r0) * Math.pow(t, 0.9)) * groove * knot * len;
    p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
  }
  geo.computeVertexNormals(); return geo;
}
/** 뿌리 다발: a → b 를 굵은 뿌리 n 가닥이 서로 감기며 잇는다 */
function rootBundle(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m1: THREE.Material, m2: THREE.Material, n = 3, seed = 0): void {
  const d = b.clone().sub(a), ax = d.clone().normalize();
  const s1 = (Math.abs(ax.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(ax).normalize(), s2 = ax.clone().cross(s1);
  for (let k = 0; k < n; k++) {
    const pts = Array.from({ length: 5 }, (_, i) => {
      const t = i / 4, ang = seed + k * (TAU / n) + t * 2.2, off = r * 0.55 * (1 - 0.25 * Math.sin(t * Math.PI));
      return a.clone().addScaledVector(d, t).addScaledVector(s1, Math.cos(ang) * off).addScaledVector(s2, Math.sin(ang) * off);
    });
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, r * 0.55, 6), k % 2 ? m2 : m1));
  }
}
/** 굽은 팔·손가락 관: 둘레의 방향을 n 에 맞춰 고정한다 (TubeGeometry 는 자세마다 둘레가 돌아가, 자세를 섞을 때 팔이 꼬이거나 가늘어진다) */
function limbGeo(pts: THREE.Vector3[], r: number, n: THREE.Vector3, segs = 8, radial = 8): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, 1, radial, segs, false), p = geo.attributes.position as THREE.BufferAttribute;
  const curve = new THREE.CatmullRomCurve3(pts), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.max(0, p.getY(i) + 0.5)), t = curve.getTangent(u);
    const a = n.clone().addScaledVector(t, -n.dot(t)).normalize(), b = a.clone().cross(t);
    v.copy(curve.getPoint(u)).addScaledVector(a, p.getX(i) * r).addScaledVector(b, p.getZ(i) * r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}
/** 후려치기 여섯 단계의 손 자리 [오른손(후려치는 팔), 왼손(균형)] 과 몸의 숙임·비틂.
 *  팔을 어깨 뒤로 높이 감았다가 → 앞을 비스듬히 쓸어내려 → 반대쪽 무릎 앞까지 넘긴다. 발은 땅을 움켜쥔 채 움직이지 않는다 */
const AN_HIT: Array<{ hit: [number, number, number]; off: [number, number, number]; lean: number; yaw: number }> = [
  { hit: [-0.55, 2.95, 1.0], off: [0.75, 1.35, -0.7], lean: 0.08, yaw: -0.5 },
  { hit: [0.6, 2.95, 0.95], off: [0.45, 1.1, -0.9], lean: -0.16, yaw: -0.05 },
  { hit: [1.35, 1.25, 0.35], off: [-0.1, 1.0, -1.0], lean: -0.36, yaw: 0.35 },
  { hit: [1.05, 0.8, -0.45], off: [-0.35, 1.05, -0.95], lean: -0.34, yaw: 0.55 },
  { hit: [1.0, 0.8, -0.4], off: [-0.3, 1.0, -0.95], lean: -0.3, yaw: 0.5 },
  { hit: [1.0, 0.8, -0.4], off: [-0.3, 1.0, -0.95], lean: -0.3, yaw: 0.5 },
];
function ancient(ph: number): THREE.Group {
  const g = new THREE.Group(), K = ruKit(), walk = walking(ph);
  const hitting = ph >= ATTACK_POSE && ph < IDLE_POSE, S0 = hitting ? swingAt(ph - ATTACK_POSE) : null;
  const A = hitting ? AN_HIT[Math.min(5, Math.max(0, Math.round((ph - ATTACK_POSE) * 6)))] : null;
  const go = S0 ? 1 - S0.rest : 0, it = idlePhase(ph), br = it >= 0 ? Math.sin(it) : 0;   // go: 공격 자세의 세기(거둘수록 0) · br: 숨
  const bob = S0 ? -0.13 * S0.lunge * go : it >= 0 ? 0.012 * br : bobOf(ph, 0.04), hipY = AN.hipY + bob;
  // 다리: 엉덩이 → 무릎 → 발목을 뿌리 세 가닥이 감아 잇고, 발은 뿌리 여섯 갈래가 땅을 움켜쥔다
  for (const k of [-1, 1]) {
    const [dx, upY] = step(ph, k > 0 ? 0 : 0.5, AN.stride, AN.lift, AN.duty);
    const hip = V(-0.02, hipY, k * AN.hipZ), foot = V(0.03 + dx, upY, k * AN.footZ);
    const ankle = foot.clone().add(V(-0.02, 0.2, 0));
    const knee = joint(hip, ankle, AN.L1, AN.L2, V(1, 0, 0));
    rootBundle(g, hip, knee, 0.24, K.bark, K.bark2, 3, k);
    rootBundle(g, knee, ankle, 0.2, K.bark2, K.bark, 3, k + 1.3);
    g.add(mesh(lump(0.15, 0.13, 0.15, 60 + k, 0.2), K.bark, knee.x + 0.04, knee.y, knee.z));                       // 무릎 옹이
    g.add(mesh(lump(0.2, 0.12, 0.2, 62 + k, 0.2), K.bark, ankle.x, ankle.y - 0.06, ankle.z));                       // 발등 뿌리 혹
    for (let i = 0; i < 6; i++) {
      const a = -1.4 + i * 0.56 + (i > 2 ? 0.25 : 0), L = i === 2 || i === 3 ? 0.5 : 0.4;
      const mid = V(ankle.x + Math.cos(a) * L * 0.45, ankle.y * 0.45 + 0.05, ankle.z + Math.sin(a) * L * 0.4 * k);
      const tip = V(ankle.x + Math.cos(a) * L, foot.y, ankle.z + Math.sin(a) * L * 0.8 * k);
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ankle.clone().add(V(0, -0.02, 0)), mid, tip]), 6, 0.05, 5), i % 2 ? K.bark2 : K.bark));
    }
  }
  const up = upperBody(g, ph, hipY, -0.1 + (A ? (A.lean + 0.1) * go : 0.014 * br), 0.05);
  if (A) { up.rotation.y = A.yaw * go; up.updateMatrixWorld(true); }
  // 줄기 몸: 위로 가늘어지며 비틀린 원통 (허리 0.5 → 목 0.3), 위 끝이 옹이 머리
  up.add(mesh(trunkGeo(0.5, 0.3, 1.55, 0.7, 9, 1.3), K.bark, 0, -0.15, 0));
  up.add(mesh(trunkGeo(0.3, 0.12, 0.5, 0.5, 7, 2.1, 14, 4), K.bark2, 0.05, 1.38, 0));                             // 머리 (줄기 끝 옹이)
  // 몸 겉의 옹이 혹·갈라진 껍질 판
  for (const [x, y, z, s] of [[0.3, 0.45, 0.32, 0.13], [-0.36, 0.95, -0.2, 0.15], [0.12, 1.15, -0.38, 0.11], [-0.2, 0.2, 0.42, 0.12]] as const) up.add(mesh(lump(s, s * 1.2, s, x * 11 + y, 0.25), K.bark2, x, y, z));
  // 가슴 갑각 판 둘 (공생체의 껍데기) + 판 사이 호박빛 금
  for (let i = 0; i < 2; i++) {
    const y = 1.0 - i * 0.3;
    shellPlate(up, i ? K.shell2 : K.shell, V(0.34 - i * 0.03, y, 0), V(1, 0.2, 0), 0.24, 0.1, 0.34 - i * 0.05, Math.PI / 2);
    up.add(lit(new THREE.BoxGeometry(0.03, 0.022, 0.36 - i * 0.06), K.glow, 0.42 - i * 0.03, y - 0.12, 0));
  }
  up.add(lit(new THREE.IcosahedronGeometry(0.08, 0), K.hot, 0.44, 0.52, 0));                                       // 가슴 아래 빛 옹이
  // 얼굴: 앞(+x)을 보는 옹이 구멍 눈 둘 — 어두운 구멍 안에 호박빛이 은은히. 위에 무거운 껍질 눈썹, 아래 갈라진 입 틈
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.TorusGeometry(0.09, 0.04, 6, 10).rotateY(Math.PI / 2 - s * 0.35), K.bark2, 0.25, 1.58, s * 0.12));  // 구멍 테 (옹이)
    up.add(mesh(sphere(0.04, 0.075, 0.075, 8, 6), K.soil, 0.26, 1.58, s * 0.12));                                  // 어두운 구멍
    up.add(lit(sphere(0.03, 0.045, 0.045, 6, 5), K.hot, 0.29, 1.575, s * 0.12));                                  // 안쪽 호박빛
  }
  const brow = mesh(new THREE.BoxGeometry(0.12, 0.06, 0.36), K.bark, 0.27, 1.68, 0); brow.rotation.z = -0.25; up.add(brow);
  up.add(mesh(new THREE.BoxGeometry(0.04, 0.025, 0.16), K.soil, 0.25, 1.44, 0));                                   // 입 틈
  // 잎 뭉치: 어깨 둘 + 머리 위 하나 (decor: 몸집 계산에서 뺀다) + 등을 감은 덩굴
  const crown = new THREE.Group(); crown.userData.decor = true; up.add(crown);
  const LEAVES: Array<[THREE.Vector3, number, number]> = [[V(-0.12, 1.42, 0.62), 0.34, 0], [V(-0.12, 1.42, -0.62), 0.34, 1], [V(-0.3, 1.95, 0), 0.4, 2]];
  for (const [p, r, i] of LEAVES) {
    tube(crown, V(-0.05, i === 2 ? 1.7 : 1.25, p.z * 0.5), p.clone().add(V(0, -r * 0.4, 0)), 0.07, 0.04, K.bark, 6);   // 잎을 받친 가지
    crown.add(mesh(lump(r, r * 0.72, r, 30 + i * 5, 0.24), i === 1 ? K.leaf2 : K.leaf, p.x, p.y, p.z));
    crown.add(mesh(lump(r * 0.62, r * 0.5, r * 0.62, 44 + i * 5, 0.24), i === 1 ? K.leaf : K.leaf2, p.x - r * 0.55, p.y - r * 0.2, p.z * 1.08));
    flower(crown, K, p.clone().add(V(r * 0.45, r * 0.5, 0)), V(0.5, 1, 0.1), 0.12);
  }
  vine(up, K.vine, spiral(V(-0.02, 0, 0), 0.46, 0.46, 0.0, 1.3, 1.1, 2.4, 12), 0.035, 20, 5);
  up.updateMatrixWorld(true);
  // 팔: 어깨에서 굵은 가지가 뻗어 팔꿈치에서 꺾이고, 손목에서 세 갈래 가지 손가락 + 엄지 하나로 갈라진다
  const sw = walk ? Math.sin(ph * TAU) : 0;
  for (const s of [-1, 1]) {
    const S = w2(up, 0.02, 1.25, s * 0.42);
    const H = V(0.62 - s * sw * 0.18, 0.9 + bob + br * 0.02, s * 0.82), pole = V(-0.6, -0.5, s);
    const reach = V(0.22, -0.32, 0), side = V(0, 0, s);                                                              // 손가락이 뻗는 쪽·벌어지는 쪽
    if (A) {
      H.lerp(V(...(s > 0 ? A.hit : A.off)), go);
      if (s > 0) pole.lerp(V(-0.5, 0.25, 1), go);
      const d = H.clone().sub(S); if (d.length() > 1.19) H.copy(S).addScaledVector(d.normalize(), 1.19);             // 팔 길이를 넘지 않게
    }
    const el = joint(S, H, 0.62, 0.6, pole), plane = H.clone().sub(S).cross(pole).normalize();
    if (A && s > 0) { reach.lerp(H.clone().sub(el).normalize().multiplyScalar(0.44), go); side.lerp(plane.clone().multiplyScalar(-1), go).normalize(); }
    const bend = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, 0.5).add(V(0, k, s * 0.05));
    g.add(mesh(limbGeo([S, bend(S, el, 0.06), el], 0.15, plane), K.bark));
    g.add(mesh(limbGeo([el, bend(el, H, 0.05), H], 0.11, plane), K.bark2));
    g.add(mesh(lump(0.15, 0.13, 0.15, 50 + s, 0.22), K.bark, el.x - 0.04, el.y, el.z));                             // 팔꿈치 옹이
    g.add(mesh(lump(0.17, 0.13, 0.15, 54 + s, 0.22), K.bark, S.x, S.y + 0.04, S.z));                                // 어깨 옹이
    g.add(mesh(lump(0.12, 0.11, 0.12, 56 + s, 0.2), K.bark2, H.x, H.y, H.z));                                       // 손목 마디
    for (let i = 0; i < 3; i++) {
      const tip = H.clone().add(reach).addScaledVector(side, (i - 1) * 0.13);
      const mid = H.clone().lerp(tip, 0.5).add(V(0.06, 0.03, 0)).addScaledVector(side, (i - 1) * 0.03);
      g.add(mesh(limbGeo([H, mid, tip], 0.04, side, 6, 5), K.bark));
    }
    tube(g, H, H.clone().add(V(0.18, 0.02, -s * 0.16)), 0.04, 0.015, K.bark2, 5);                                    // 엄지 가지
    tube(g, el, el.clone().add(V(-0.25, 0.32, s * 0.12)), 0.04, 0.012, K.bark2, 5);                                  // 팔꿈치에서 돋은 잔가지
    leafAt(g, K.leaf, el.clone().add(V(-0.25, 0.32, s * 0.12)), V(-0.4, 0.6, s * 0.4), 0.18);
  }
  return g;
}

/* ───────────── 식물 (씨앗 심기) ───────────── */
/** 싹: 낮은 흙더미 + 말린 잎 둘 + 가는 줄기 끝 호박빛 봉오리 + 둘레 조약돌 */
function sprout(): THREE.Group {
  const g = new THREE.Group(), K = ruKit();
  g.add(mesh(lump(0.42, 0.13, 0.42, 1, 0.25), K.soil, 0, 0.04, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4; g.add(mesh(new THREE.DodecahedronGeometry(0.05, 0), K.bark2, Math.cos(a) * 0.4, 0.03, Math.sin(a) * 0.4)); }
  tube(g, V(0, 0.12, 0), V(0.03, 0.5, 0.02), 0.028, 0.02, K.vine, 6);
  for (const s of [-1, 1]) {
    const o = mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.2, 0.025, 0.1).translate(0.2, 0, 0), s > 0 ? K.leaf : K.leaf2, 0.01, 0.3 + s * 0.04, 0);
    o.rotation.set(0, s > 0 ? 0.5 : Math.PI + 0.5, 0.45); g.add(o);
  }
  g.add(mesh(sphere(0.07, 0.1, 0.07, 8, 6), K.leaf, 0.03, 0.53, 0.02));
  g.add(lit(new THREE.IcosahedronGeometry(0.06, 0), K.hot, 0.03, 0.6, 0.02));
  return g;
}

/** 가시 덤불: 낮고 넓은 가시 둥지. 짙은 잎 덩이들 위로 상아빛 가시가 사방으로 솟고, 굽은 가시 덩굴이 둘레를 감았다 */
function bush(): THREE.Group {
  const g = new THREE.Group(), K = ruKit();
  g.add(mesh(lump(0.95, 0.38, 0.95, 2, 0.22, 14, 9), K.leaf2, 0, 0.3, 0));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.add(mesh(lump(0.42, 0.3, 0.42, 5 + i, 0.25), i % 2 ? K.leaf : K.leaf2, Math.cos(a) * 0.55, 0.4, Math.sin(a) * 0.55)); }
  // 가시: 위·바깥으로 솟은 뿔 열넷
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + (i % 2) * 0.2, r = 0.5 + (i % 3) * 0.18, y = 0.45 + (i % 3) * 0.12;
    const p = V(Math.cos(a) * r, y, Math.sin(a) * r), n = V(Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8);
    const c = mesh(new THREE.ConeGeometry(0.06, 0.42, 5).translate(0, 0.21, 0), K.thorn); c.position.copy(p); c.quaternion.setFromUnitVectors(V(0, 1, 0), n.normalize()); g.add(c);
  }
  // 둘레를 감은 가시 덩굴 고리 둘
  for (const [y, r, k] of [[0.18, 1.05, 0], [0.5, 0.85, 1]] as const) {
    const pts = Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * TAU * 0.92 + k; return V(Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.06, Math.sin(a) * r); });
    vine(g, K.bark, pts, 0.035, 24, 5);
  }
  // 가시 사이 작은 호박빛 꽃눈
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.6; g.add(lit(new THREE.IcosahedronGeometry(0.05, 0), K.glow, Math.cos(a) * 0.45, 0.72, Math.sin(a) * 0.45)); }
  return g;
}

/** 작은 나무: 뿌리가 벌어진 굵은 줄기, 위에 잎 뭉치 넷, 아래로 매달린 호박빛 열매 여섯, 줄기에 갑각 판 하나 */
function tree(): THREE.Group {
  const g = new THREE.Group(), K = ruKit();
  g.add(mesh(lump(0.5, 0.1, 0.5, 3, 0.25), K.soil, 0, 0.03, 0));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; tube(g, V(0, 0.32, 0), V(Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55), 0.09, 0.025, K.bark, 5); }
  tube(g, V(0, 0, 0), V(0.05, 1.15, 0.02), 0.2, 0.13, K.bark, 8);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; g.add(mesh(new THREE.BoxGeometry(0.04, 0.8, 0.04), K.bark2, Math.cos(a) * 0.17, 0.5, Math.sin(a) * 0.17)); }
  shellPlate(g, K.shell, V(0.17, 0.8, 0), V(1, 0.15, 0), 0.14, 0.06, 0.18, Math.PI / 2);
  g.add(lit(new THREE.BoxGeometry(0.02, 0.2, 0.02), K.glow, 0.24, 0.8, 0));
  // 가지 넷 + 잎 뭉치
  const tops: THREE.Vector3[] = [V(0.6, 1.5, 0.22), V(-0.5, 1.55, 0.38), V(0.05, 1.6, -0.65), V(0.0, 1.95, 0.05)];
  tops.forEach((p, i) => {
    tube(g, V(0.04, 1.0 + i * 0.05, 0.02), p, 0.08, 0.04, K.bark, 6);
    g.add(mesh(lump(i === 3 ? 0.6 : 0.52, 0.36, i === 3 ? 0.6 : 0.5, 20 + i * 4, 0.22), i % 2 ? K.leaf2 : K.leaf, p.x, p.y + 0.08, p.z));
  });
  // 매달린 열매 여섯 (호박빛, 꼭지 줄)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2, r = 0.66 + (i % 2) * 0.12, y = 1.22 - (i % 3) * 0.05;
    const p = V(Math.cos(a) * r, y, Math.sin(a) * r);
    tube(g, p.clone().add(V(0, 0.2, 0)), p.clone().add(V(0, 0.06, 0)), 0.012, 0.012, K.vine, 4);
    g.add(lit(sphere(0.1, 0.12, 0.1, 10, 8), K.hot, p.x, p.y, p.z));
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  ru_pruner: pruner, ru_pollen: pollen, ru_ancient: ancient,
  ru_sprout: sprout, ru_bush: bush, ru_tree: tree,
};
