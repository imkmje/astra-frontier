/**
 * 적 보병 다시 지음 (예전에는 여섯 병종이 같은 로봇 모양 하나를 돌려 썼다).
 *  - en_infantry 보병형 전투체(잔해 군단): 사람이 아닌 기계. 앞으로 굽은 등, 뒤로 꺾인 다리, 외눈, 오른팔이 통째로 총.
 *  - un_rifle 본대 소총 분대(연합): 챙 있는 투구 · 네모 배낭과 말아 얹은 모포 · 긴 소총을 앞에총.
 *  - un_shield 본대 방패병: 넓은 어깨 · 눈창 뚫린 네모 방패 · 방패 옆으로 내민 짧은 총.
 *  - un_spotter 궤도 관측병: 낮은 자세 · 등에 접시 안테나와 긴 막대 안테나 · 두 손으로 든 조준 상자.
 *  - ug_guard 친위대 근위병: 볏 달린 투구 · 자락 긴 외투 · 총검 꽂은 긴 총.
 *  - ug_shield 친위 방패병: 몸을 다 가리는 뾰족 방패(금빛 테) · 묵직한 갑옷.
 *  - ot_rifle 오텔 부대 소총병: 연합 소총병과 같은 장비, 푸른 도장 · 흰 어깨띠 (같은 편으로 돌아선 연합군).
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { cut, facePlate, hull, joint, kitMat, lit, mesh, prism, seg, step, strut, tube, type P2 } from '../shapeKit';
import { V, X, arm, bobOf, legs, oval, upperBody } from '../trooperKit';

interface Pal { plate: number; plate2: number; suit: number; dark: number; trim: number; glow: number }
/** 연합 본대: 벽돌빛 장갑 */ const UNION: Pal = { plate: 0xa8473a, plate2: 0x7d3730, suit: 0x57504c, dark: 0x2b2a2c, trim: 0x9a9088, glow: 0xffa04a };
/** 총독 친위대: 검붉은 옻칠 + 금테 */ const GUARD: Pal = { plate: 0x5c2430, plate2: 0x3f1a24, suit: 0x38333a, dark: 0x1f1c22, trim: 0xc49a4a, glow: 0xff5a3c };
/** 오텔 부대: 푸른 도장 */ const OTELL: Pal = { plate: 0x5f7f9e, plate2: 0x486480, suit: 0x525a62, dark: 0x2a2f36, trim: 0xd8dde0, glow: 0x7fe0ff };

const mats = (p: Pal) => {
  const m = (hex: number, r: number, mt: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
  return { plate: m(p.plate, 0.6, 0.35), plate2: m(p.plate2, 0.65, 0.35), suit: m(p.suit, 0.9, 0.05), dark: m(p.dark, 0.5, 0.6), trim: m(p.trim, 0.4, 0.7), glow: glowMat(p.glow, 2.8) };
};
type M = ReturnType<typeof mats>;

/** 가슴·허리 (넓이 k) */
function torso(up: THREE.Object3D, M: M, k: number): void {
  up.add(mesh(hull([[oval(6, 0.13, 0.17 * k), -0.08], [oval(6, 0.14, 0.18 * k), 0.08]]), M.dark));
  up.add(mesh(hull([[oval(6, 0.12, 0.15 * k), 0.06], [oval(6, 0.13, 0.17 * k), 0.3]]), M.suit));
  up.add(mesh(hull([[oval(8, 0.14, 0.17 * k, 1.1), 0.26], [oval(8, 0.18, 0.22 * k, 1.15), 0.5], [oval(8, 0.14, 0.2 * k), 0.66], [oval(8, 0.09, 0.12), 0.72]]), M.plate));
  for (const s of [-1, 1]) up.add(mesh(new THREE.BoxGeometry(0.07, 0.11, 0.09), M.suit, 0.12, 0.05, s * 0.09 * k));   // 허리 주머니
}
/** 어깨판 */
function shoulders(up: THREE.Object3D, M: M, z: number, k: number, rim: boolean): void {
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[oval(6, 0.13 * k, 0.1 * k), 0], [oval(6, 0.1 * k, 0.08 * k), 0.09 * k], [oval(6, 0.04, 0.04), 0.12 * k]]), M.plate2, 0, 0.58, s * z));
    if (rim) up.add(mesh(new THREE.BoxGeometry(0.2 * k, 0.025, 0.04), M.trim, 0, 0.58, s * (z + 0.08 * k)));
  }
}
/** 총: 몸통 + 총열 + 탄창 + 개머리판, len 은 총열 길이 */
function rifle(at: THREE.Object3D, M: M, x: number, y: number, z: number, len: number, bayonet = false): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); at.add(g);
  g.add(mesh(prism([[-0.36, -0.1], [-0.36, 0.02], [-0.12, 0.05], [0.34, 0.05], [0.36, -0.03], [0.02, -0.05], [-0.14, -0.05]], 0.07, 0.012), M.dark));
  g.add(mesh(prism([[0.05, -0.04], [0.14, -0.04], [0.17, -0.2], [0.09, -0.21]], 0.05, 0.01), M.trim));
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, len, 6).rotateZ(-Math.PI / 2), M.trim, 0.34 + len / 2, 0.015, 0));
  g.add(lit(new THREE.BoxGeometry(0.05, 0.03, 0.05), M.glow, 0.34 + len, 0.015, 0));
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.035), M.trim, 0.04, 0.09, 0));
  if (bayonet) g.add(mesh(prism([[0, -0.03], [0.24, -0.03], [0.34, 0.01], [0, 0.015]], 0.02, 0.005), M.trim, 0.3 + len, -0.04, 0));
  return g;
}

/* ─────────────── 연합 소총병 ─────────────── */
const rifleman = (pal: Pal, sash: boolean) => (ph: number): THREE.Group => {
  const g = new THREE.Group(), M = mats(pal), hipY = 0.95 + bobOf(ph, 0.035);
  legs(g, ph, { hipY, hipZ: 0.12, footZ: 0.14, L1: 0.46, L2: 0.44, w: 0.078, stride: 0.74, duty: 0.6, lift: 0.15, thigh: M.suit, shin: M.plate2, boot: M.dark, knee: M.trim, boot3: [0.3, 0.13, 0.12] });
  const up = upperBody(g, ph, hipY, -0.12);
  torso(up, M, 1); shoulders(up, M, 0.25, 1, false);
  // 투구: 둥근 덮개 + 앞으로 나온 챙 + 목가리개, 얼굴엔 가로 눈창
  up.add(mesh(new THREE.SphereGeometry(0.105, 7, 5), M.dark, 0.03, 0.83, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.035, 0.13), M.glow, 0.13, 0.84, 0));
  up.add(mesh(hull([[oval(8, 0.17, 0.15, 1.25, 1.05), 0.87], [oval(8, 0.15, 0.14), 0.92], [oval(8, 0.07, 0.07), 1.0]]), M.plate, 0.01, 0, 0));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.2), M.plate2, -0.12, 0.82, 0));
  // 배낭 + 말아 얹은 모포
  up.add(mesh(prism([[0.06, -0.2], [0.08, 0.2], [-0.1, 0.2], [-0.13, -0.16]], 0.32, 0.03), M.suit, -0.25, 0.4, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 7).rotateX(Math.PI / 2), M.trim, -0.26, 0.67, 0));
  // 오텔 부대만 흰 어깨띠 (없는 쪽은 가슴 끈)
  const belt = mesh(new THREE.BoxGeometry(0.03, 0.5, sash ? 0.1 : 0.045), sash ? M.trim : M.dark, 0.17, 0.42, 0); belt.rotation.x = 0.65; up.add(belt);
  const R = rifle(up, M, 0.24, 0.44, 0.12, 0.42); R.rotation.set(0, 0.14, 0.1);
  arm(up, V(0, 0.58, 0.25), V(0.14, 0.38, 0.14), 0.29, 0.29, V(-0.5, -1, 0.7), 0.055, M.suit, M.plate2, M.dark);
  arm(up, V(0, 0.58, -0.25), V(0.5, 0.45, 0.07), 0.3, 0.32, V(-0.1, -1, -0.8), 0.055, M.suit, M.plate2, M.dark);
  return g;
};

/* ─────────────── 연합 방패병 ─────────────── */
function shieldman(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION), hipY = 0.88 + bobOf(ph, 0.03);
  legs(g, ph, { hipY, hipZ: 0.15, footZ: 0.2, L1: 0.45, L2: 0.42, w: 0.095, stride: 0.66, duty: 0.62, lift: 0.12, thigh: M.suit, shin: M.plate, boot: M.dark, knee: M.plate2, boot3: [0.32, 0.16, 0.13] });
  const up = upperBody(g, ph, hipY, -0.16, 0.04);
  torso(up, M, 1.25); shoulders(up, M, 0.32, 1.35, true);
  // 통투구: 목까지 덮고 가로 눈창 하나
  up.add(mesh(hull([[oval(6, 0.13, 0.13), 0.7], [oval(6, 0.15, 0.14, 1.15), 0.84], [oval(6, 0.12, 0.11), 0.98]]), M.plate2, 0.02, 0, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.17), M.glow, 0.17, 0.87, 0));
  // 네모 방패: 가운데가 앞으로 꺾인 세 장 + 눈창 + 가로 보강대
  const sh = new THREE.Group(); sh.position.set(0.52, 0.18, -0.1); up.add(sh); sh.rotation.z = 0.14;
  for (const [z, ry, w] of [[0, 0, 0.32], [-0.24, 0.5, 0.2], [0.24, -0.5, 0.2]] as const) {
    const p = mesh(facePlate([[-w / 2, -0.62], [w / 2, -0.62], [w / 2, 0.6], [w / 2 - 0.05, 0.66], [-w / 2 + 0.05, 0.66], [-w / 2, 0.6]], 0.06, 0.015), M.plate, z ? -0.05 : 0, 0, z); p.rotation.y = ry; sh.add(p);
  }
  sh.add(lit(new THREE.BoxGeometry(0.03, 0.045, 0.24), M.glow, 0.04, 0.42, 0));
  for (const y of [-0.4, 0.16]) sh.add(mesh(new THREE.BoxGeometry(0.05, 0.07, 0.36), M.trim, 0.04, y, 0));
  arm(up, V(0, 0.58, -0.32), V(0.42, 0.24, -0.14), 0.3, 0.3, V(-0.2, -1, -0.8), 0.065, M.suit, M.plate2, M.dark);
  const R = rifle(up, M, 0.42, 0.42, 0.36, 0.2); R.scale.setScalar(0.95);
  arm(up, V(0, 0.58, 0.32), V(0.32, 0.36, 0.36), 0.3, 0.3, V(-0.5, -1, 0.4), 0.065, M.suit, M.plate2, M.dark);
  return g;
}

/* ─────────────── 궤도 관측병 ─────────────── */
function spotter(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats({ ...UNION, plate: 0xb5803c, plate2: 0x855a2e }), hipY = 0.8 + bobOf(ph, 0.025);
  legs(g, ph, { hipY, hipZ: 0.11, footZ: 0.15, L1: 0.47, L2: 0.45, w: 0.062, stride: 0.66, duty: 0.6, lift: 0.12, thigh: M.suit, shin: M.suit, boot: M.dark, knee: M.plate2, boot3: [0.28, 0.11, 0.1], footX: 0.06 });
  const up = upperBody(g, ph, hipY, -0.3, 0.04);
  torso(up, M, 0.88);
  // 모자 달린 머리 + 두 눈 렌즈
  up.add(mesh(hull([[oval(6, 0.12, 0.11), 0.72], [oval(6, 0.14, 0.13), 0.85], [oval(6, 0.08, 0.08), 0.97]]), M.suit, 0.03, 0, 0));
  for (const s of [-1, 1]) up.add(lit(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 7).rotateZ(Math.PI / 2), M.glow, 0.17, 0.86, s * 0.05));
  // 통신 등짐: 상자 · 하늘 보는 접시 · 긴 안테나 · 둘둘 감은 줄
  up.add(mesh(prism([[0.08, -0.22], [0.1, 0.24], [-0.12, 0.24], [-0.14, -0.2]], 0.36, 0.03), M.plate, -0.25, 0.42, 0));
  up.add(mesh(new THREE.TorusGeometry(0.1, 0.025, 4, 8).rotateY(Math.PI / 2), M.dark, -0.42, 0.36, 0));
  tube(up, V(-0.3, 0.64, 0.1), V(-0.34, 0.96, 0.12), 0.02, 0.02, M.trim);
  const dish = new THREE.Group(); dish.position.set(-0.34, 1.02, 0.12); dish.rotation.set(0.3, 0, 0.75); up.add(dish);
  dish.add(mesh(new THREE.CylinderGeometry(0.24, 0.05, 0.1, 9, 1), M.trim));
  dish.add(lit(new THREE.SphereGeometry(0.035, 5, 4), M.glow, 0, 0.16, 0));
  tube(up, V(-0.3, 0.64, -0.14), V(-0.42, 1.5, -0.17), 0.012, 0.006, M.dark);
  up.add(lit(new THREE.SphereGeometry(0.028, 5, 4), M.glow, -0.42, 1.52, -0.17));
  // 두 손으로 든 조준 상자
  up.add(mesh(prism([[-0.1, -0.07], [0.12, -0.07], [0.15, 0.06], [-0.08, 0.08]], 0.22, 0.02), M.dark, 0.42, 0.6, 0));
  up.add(lit(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8).rotateZ(Math.PI / 2), M.glow, 0.58, 0.6, 0));
  for (const s of [-1, 1]) arm(up, V(0, 0.58, s * 0.2), V(0.4, 0.55, s * 0.12), 0.28, 0.28, V(-0.1, -1, s * 0.6), 0.048, M.suit, M.plate2, M.dark);
  return g;
}

/* ─────────────── 친위대 근위병 ─────────────── */
function guard(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(GUARD), hipY = 0.99 + bobOf(ph, 0.03);
  legs(g, ph, { hipY, hipZ: 0.11, footZ: 0.12, L1: 0.48, L2: 0.46, w: 0.075, stride: 0.74, duty: 0.6, lift: 0.17, thigh: M.suit, shin: M.dark, boot: M.dark, knee: M.trim, boot3: [0.3, 0.12, 0.13] });
  const up = upperBody(g, ph, hipY, -0.05);
  torso(up, M, 1.02); shoulders(up, M, 0.26, 1.1, true);
  // 외투 자락: 뒤로 늘어진 두 폭 (걸음에 살짝 나부낀다)
  const sw = ph >= 0 && ph < 1 ? Math.sin(ph * Math.PI * 4) * 0.08 : 0;
  for (const s of [-1, 1]) {
    const t = mesh(facePlate([[-0.11, 0], [0.11, 0], [0.16, -0.62], [-0.08, -0.66]], 0.035, 0.01), M.plate, -0.12, 0.06, s * 0.11);
    t.scale.z = s; t.rotation.set(s * 0.1, 0, -0.16 - sw * s); up.add(t);
  }
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.34, 0.035), M.trim, 0.19, 0.48, 0));   // 가슴 금줄
  // 투구: 뾰족한 얼굴판 + 앞뒤로 선 볏
  up.add(mesh(hull([[oval(6, 0.1, 0.1), 0.72], [oval(6, 0.14, 0.12, 1.3), 0.82], [oval(6, 0.13, 0.12), 0.93], [oval(6, 0.06, 0.06), 1.0]]), M.plate2, 0.02, 0, 0));
  for (const s of [-1, 1]) { const e = lit(new THREE.BoxGeometry(0.025, 0.022, 0.075), M.glow, 0.165, 0.875, s * 0.05); e.rotation.set(s * 0.35, s * -0.35, 0); up.add(e); }
  up.add(mesh(prism([[0.13, 0], [0.1, 0.12], [-0.12, 0.18], [-0.2, 0.05], [-0.14, -0.06]], 0.035, 0.01), M.trim, 0.0, 0.97, 0));
  const R = rifle(up, M, 0.24, 0.47, 0.11, 0.5, true); R.rotation.set(0, 0.12, 0.06);
  arm(up, V(0, 0.58, 0.26), V(0.14, 0.41, 0.13), 0.3, 0.3, V(-0.5, -1, 0.7), 0.055, M.plate2, M.suit, M.dark);
  arm(up, V(0, 0.58, -0.26), V(0.52, 0.46, 0.07), 0.31, 0.33, V(-0.1, -1, -0.8), 0.055, M.plate2, M.suit, M.dark);
  return g;
}

/* ─────────────── 친위 방패병 ─────────────── */
function guardShield(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(GUARD), hipY = 0.93 + bobOf(ph, 0.025);
  legs(g, ph, { hipY, hipZ: 0.17, footZ: 0.21, L1: 0.47, L2: 0.44, w: 0.105, stride: 0.64, duty: 0.62, lift: 0.11, thigh: M.plate2, shin: M.plate, boot: M.dark, knee: M.trim, boot3: [0.34, 0.17, 0.14] });
  const up = upperBody(g, ph, hipY, -0.1, 0.03);
  torso(up, M, 1.32); shoulders(up, M, 0.36, 1.6, true);
  up.add(mesh(hull([[oval(8, 0.15, 0.19), 0.68], [oval(8, 0.12, 0.15), 0.78]]), M.trim));   // 목 두른 테
  up.add(mesh(hull([[oval(6, 0.11, 0.11), 0.74], [oval(6, 0.14, 0.13, 1.2), 0.86], [oval(6, 0.05, 0.05), 1.06]]), M.plate2, 0.02, 0, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.14, 0.03), M.glow, 0.18, 0.84, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.15), M.glow, 0.17, 0.89, 0));
  // 몸 방패: 위는 어깨 너머, 아래는 뾰족하게 땅까지. 금테 판 앞에 옻칠 판을 겹친다
  const sh = new THREE.Group(); sh.position.set(0.56, 0.06, -0.06); up.add(sh); sh.rotation.z = 0.08;
  const out: P2[] = [[-0.33, 0.62], [0, 0.78], [0.33, 0.62], [0.36, -0.1], [0.22, -0.66], [0, -0.88], [-0.22, -0.66], [-0.36, -0.1]];
  const inn = out.map(([z, y]) => [z * 0.86, y * 0.9 + 0.005] as P2);
  sh.add(mesh(facePlate(out, 0.06, 0.015), M.trim)); sh.add(mesh(facePlate(inn, 0.06, 0.02), M.plate, 0.035, 0, 0));
  sh.add(mesh(hull([[[[0.09, 0], [0, 0.05], [-0.02, 0], [0, -0.05]], -0.66], [[[0.12, 0], [0, 0.07], [-0.02, 0], [0, -0.07]], 0.1], [[[0.08, 0], [0, 0.05], [-0.02, 0], [0, -0.05]], 0.62]]), M.plate2, 0.05, 0, 0));
  for (const s of [-1, 1]) sh.add(lit(new THREE.BoxGeometry(0.03, 0.035, 0.14), M.glow, 0.08, 0.44, s * 0.15));
  arm(up, V(0, 0.58, -0.36), V(0.46, 0.18, -0.1), 0.32, 0.32, V(-0.2, -1, -0.8), 0.075, M.plate2, M.plate, M.dark);
  const R = rifle(up, M, 0.42, 0.44, 0.42, 0.26); R.scale.setScalar(1.05);
  arm(up, V(0, 0.58, 0.36), V(0.32, 0.37, 0.42), 0.32, 0.32, V(-0.5, -1, 0.4), 0.075, M.plate2, M.plate, M.dark);
  return g;
}

/* ─────────────── 보병형 전투체 (잔해 군단) ─────────────── */
function husk(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats({ plate: 0x8e4a34, plate2: 0x5d5650, suit: 0x453f3d, dark: 0x2a2627, trim: 0x8f867c, glow: 0xff7430 });
  const hipY = 0.86 + bobOf(ph, 0.04);
  // 뒤로 꺾인 다리: 넓적다리(앞) → 정강이(뒤) → 발등(앞) 세 마디
  for (const k of [-1, 1]) {
    const [dx, lift] = step(ph, k > 0 ? 0 : 0.5, 0.78, 0.18, 0.6);
    const hip = V(-0.04, hipY, k * 0.13), toe = V(0.08 + dx, lift + 0.05, k * 0.17), hock = V(toe.x - 0.2 - lift * 0.3, toe.y + 0.27, toe.z);
    const knee = joint(hip, hock, 0.42, 0.4, X);
    for (const [a, b, w, m] of [[hip, knee, 0.075, M.plate2], [knee, hock, 0.05, M.dark], [hock, toe, 0.045, M.plate2]] as const) { const [p, q] = cut(a, b, 0.012); strut(g, p, q, seg(w), w * 1.7, m, X); }
    g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), M.trim, knee.x, knee.y, knee.z));
    for (const s of [-1, 1]) { const t = mesh(prism([[-0.06, -0.05], [0.17, -0.05], [0.1, 0.01], [-0.05, 0.04]], 0.05, 0.01), M.dark, toe.x, toe.y, toe.z + s * 0.045); t.rotation.set(0, -s * 0.25, -lift * 0.9); g.add(t); }
  }
  const up = upperBody(g, ph, hipY, -0.34, 0.05);
  // 드러난 등뼈와 골반, 앞으로 쏠린 몸통 껍데기
  up.add(mesh(hull([[oval(6, 0.12, 0.16), -0.08], [oval(6, 0.1, 0.12), 0.06]]), M.dark));
  for (let i = 0; i < 3; i++) up.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 6), i % 2 ? M.dark : M.trim, -0.01, 0.1 + i * 0.065, 0));
  up.add(mesh(hull([[oval(6, 0.13, 0.15, 1.1), 0.26], [oval(6, 0.22, 0.27, 1.05), 0.46], [oval(6, 0.2, 0.25), 0.6], [oval(6, 0.1, 0.13, 0.6, 1.6), 0.7]]), M.plate));
  up.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 7).rotateZ(Math.PI / 2), M.glow, 0.2, 0.42, 0));   // 가슴 불씨
  up.add(mesh(prism([[0.02, 0], [-0.14, 0.02], [-0.24, 0.26], [-0.16, 0.22]], 0.05, 0.01), M.plate2, -0.1, 0.58, 0.1)); // 부러진 등 지느러미
  up.add(mesh(prism([[0.02, 0], [-0.14, 0.02], [-0.18, 0.13], [-0.1, 0.12]], 0.05, 0.01), M.plate2, -0.1, 0.58, -0.1));
  // 머리: 앞으로 내민 쐐기 + 외눈
  up.add(mesh(hull([[oval(6, 0.09, 0.09), 0.64], [oval(6, 0.15, 0.11, 1.3), 0.76], [oval(6, 0.1, 0.07, 1.2), 0.86]]), M.plate2, 0.13, 0, 0));
  up.add(lit(new THREE.SphereGeometry(0.05, 7, 5), M.glow, 0.31, 0.76, 0));
  // 오른팔 = 총 (두 겹 총열), 왼팔 = 세 갈래 집게손
  up.add(mesh(new THREE.OctahedronGeometry(0.11, 0), M.trim, 0, 0.54, 0.3)); up.add(mesh(new THREE.OctahedronGeometry(0.09, 0), M.trim, 0, 0.54, -0.28));
  const el = V(-0.06, 0.28, 0.36); strut(up, V(0, 0.52, 0.31), el, seg(0.06), 0.1, M.plate2, X);
  const gun = new THREE.Group(); gun.position.copy(el); gun.rotation.z = 0.34; up.add(gun);
  gun.add(mesh(prism([[-0.12, -0.08], [0.34, -0.07], [0.4, 0.02], [0.3, 0.1], [-0.1, 0.09]], 0.15, 0.02), M.plate));
  for (const y of [-0.025, 0.045]) gun.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.4, 6).rotateZ(-Math.PI / 2), M.dark, 0.56, y, 0));
  gun.add(lit(new THREE.BoxGeometry(0.16, 0.025, 0.16), M.glow, 0.14, 0.03, 0));
  const H = V(0.3, 0.2, -0.28); arm(up, V(0, 0.52, -0.29), H, 0.27, 0.29, V(-0.6, -0.6, -0.5), 0.05, M.plate2, M.dark, M.trim, 0.05);
  for (const s of [-1, 0, 1]) { const c = mesh(new THREE.ConeGeometry(0.022, 0.17, 4).rotateZ(-Math.PI / 2 - 0.4), M.trim, H.x + 0.09, H.y - 0.05, H.z + s * 0.045); c.rotation.y = -s * 0.35; up.add(c); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_infantry: husk, un_rifle: rifleman(UNION, false), un_shield: shieldman, un_spotter: spotter, ug_guard: guard, ug_shield: guardShield, ot_rifle: rifleman(OTELL, true),
};
