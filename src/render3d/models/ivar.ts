/**
 * 이바르 부대 (서리: 극야의 등대를 지키는 사람들, 5.109). 앞이 +x, 위가 +y.
 * 서리 집안의 눈빛 판금 · 흰 털 깃은 그대로. 이 부대만의 표지는 「짙은 남색 방수 외투」와 「초록 등불」이다.
 *  - iv_warden 방파제 파수꾼: 어깨가 넓고 땅딸막하다. 챙 처진 방수 모자, 무릎까지 오는 남색 외투. 왼손에 커다란 네모 등불, 오른손에 긴 얼음 갈고리.
 *  - iv_signal 신호 사수: 키가 크고 마르다. 높은 털 깃과 외알 안경, 등에 접은 삼각대. 총신 끝에 둥근 등대 렌즈를 단 제 키만 한 신호총.
 *  - iv_beacon 썰매 등대: 휜 날 둘 위에 얹은 팔각 등대. 줄무늬 몸돌, 난간 두른 등롱, 도는 렌즈. 뒤에 톱니 바퀴가 얼음을 긁어 민다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, ngon, prism, slab, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const std = (hex: number, r: number, m: number, em = 0, ei = 0) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei, flatShading: true }));
function mats() {
  return {
    plate: std(0xe9f0f5, 0.38, 0.25), plate2: std(0xb9c8d4, 0.45, 0.3), coat: std(0x24405a, 0.72, 0.05, 0x0a1622, 0.5), coat2: std(0x172b40, 0.8, 0.05),
    pelt: std(0xf2f1ea, 0.95, 0), iron: std(0x56636e, 0.42, 0.7), brass: std(0xc79a4a, 0.35, 0.8, 0x3a2608, 0.4), wood: std(0x7a5638, 0.85, 0),
    red: std(0xb2412f, 0.7, 0.05, 0x3a0c06, 0.3), skin: std(0x8a5a3e, 0.75, 0), dark: std(0x18212a, 0.7, 0.2),
    lamp: glowMat(0x3fe8a4, 1.25), pale: glowMat(0xb8ffe0, 1.9), blue: glowMat(0x8fd4ff, 2.2),
  };
}
type Mats = ReturnType<typeof mats>;
type G3 = THREE.Object3D;

/** 네모 등불: 밑판 · 유리 빛 · 네 기둥 · 지붕 · 손잡이 고리. 크기 s, 고리가 원점 */
function lantern(p: G3, m: Mats, s: number): void {
  p.add(mesh(new THREE.TorusGeometry(0.09 * s, 0.018 * s, 4, 10), m.iron, 0, -0.06 * s, 0));
  p.add(mesh(new THREE.ConeGeometry(0.2 * s, 0.14 * s, 4).rotateY(Math.PI / 4), m.brass, 0, -0.2 * s, 0));
  p.add(lit(new THREE.BoxGeometry(0.2 * s, 0.27 * s, 0.2 * s), m.lamp, 0, -0.4 * s, 0));
  p.add(lit(new THREE.OctahedronGeometry(0.075 * s, 0).scale(1, 1.5, 1), m.pale, 0, -0.4 * s, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.add(mesh(new THREE.BoxGeometry(0.03 * s, 0.29 * s, 0.03 * s), m.iron, x * 0.105 * s, -0.4 * s, z * 0.105 * s));
  p.add(mesh(new THREE.BoxGeometry(0.27 * s, 0.05 * s, 0.27 * s), m.brass, 0, -0.56 * s, 0));
}
/** 방수 외투 자락: 허리에서 무릎까지 퍼진다 */
function skirt(up: G3, m: Mats, y1: number, len: number, r: number, sway: number): void {
  const o = mesh(hull([[oval(9, r * 0.8, r), y1], [oval(9, r * 1.12, r * 1.24, 1, 1.15), y1 - len * 0.55], [oval(9, r * 1.24, r * 1.4, 1, 1.2), y1 - len]]), m.coat);
  o.rotation.z = sway; up.add(o);
  const t = mesh(new THREE.TorusGeometry(1, 0.028, 3, 14).rotateX(Math.PI / 2).scale(r * 1.3, 1, r * 1.4), m.pelt, -0.02, y1 - len, 0);
  t.rotation.z = sway; up.add(t);
}

/* ═════════════ 방파제 파수꾼 ═════════════ */

function warden(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.03), hipY = 0.72 + bob - 0.05 * k.on * k.lunge;
  legs(g, ph, { hipY, hipX: 0.06 * k.on * k.lunge, hipZ: 0.13, footZ: 0.17, L1: 0.36, L2: 0.35, w: 0.1, stride: 0.52, duty: 0.62, lift: 0.11, split: 0.16 * k.on, thigh: m.dark, shin: m.plate, boot: m.coat2, knee: m.plate2, boot3: [0.32, 0.16, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.05, 0.16, -0.34), 0.09);
  up.rotation.y += k.n(0, -0.55, 0.5);
  skirt(up, m, 0.1, 0.42, 0.24, sw * 0.05);
  // 몸통: 넓은 외투 가슴 + 앞섶 놋단추 + 하얀 어깨판
  up.add(mesh(hull([[oval(9, 0.19, 0.25), 0.06], [oval(9, 0.23, 0.31, 1.05), 0.36], [oval(9, 0.18, 0.28), 0.56], [oval(9, 0.11, 0.15), 0.63]]), m.coat));
  up.add(mesh(new THREE.BoxGeometry(0.05, 0.07, 0.52), m.brass, 0.0, 0.1, 0));
  up.add(mesh(new THREE.TorusGeometry(1, 0.035, 3, 12).rotateX(Math.PI / 2).scale(0.21, 1, 0.27), m.dark, 0, 0.1, 0));
  for (const y of [0.24, 0.36, 0.48]) for (const s of [-1, 1]) up.add(mesh(new THREE.IcosahedronGeometry(0.022, 0), m.brass, 0.235 - (y - 0.24) * 0.08, y, s * 0.07));
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[oval(8, 0.15, 0.13), 0], [oval(8, 0.12, 0.1), 0.09], [oval(8, 0.05, 0.04), 0.14]]), m.plate, 0, 0.5, s * 0.3));
    up.add(lit(new THREE.BoxGeometry(0.12, 0.025, 0.02), m.blue, 0.05, 0.53, s * 0.425));
  }
  up.add(mesh(new THREE.TorusGeometry(0.17, 0.075, 4, 11).rotateX(Math.PI / 2), m.pelt, 0, 0.62, 0));
  // 머리: 얼굴 · 짙은 수염 · 뒤로 처진 방수 모자
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.125, 0.145, 0.12), m.skin, 0.02, 0.79, 0));
  face(up, m.skin, m.dark, 0.02, 0.8, 0.125, 0.14, 0.12);
  up.add(mesh(hull([[oval(7, 0.07, 0.1), 0.66], [oval(7, 0.1, 0.115), 0.73], [oval(7, 0.06, 0.1), 0.77]]), m.dark, 0.06, 0, 0));
  up.add(mesh(hull([[oval(10, 0.15, 0.15), 0.86], [oval(10, 0.14, 0.14), 0.97], [oval(10, 0.07, 0.08), 1.04]]), m.coat, -0.01, 0, 0));
  const brim: P2[] = [[0.2, 0.09], [0.22, 0], [0.2, -0.09], [0.06, -0.2], [-0.16, -0.21], [-0.32, -0.12], [-0.34, 0.12], [-0.16, 0.21], [0.06, 0.2]];
  const b = mesh(slab(brim, 0.035, 0.01), m.coat2, 0, 0.855, 0); b.rotation.z = 0.12; up.add(b);
  up.add(mesh(new THREE.TorusGeometry(0.148, 0.016, 3, 14).rotateX(Math.PI / 2), m.brass, -0.01, 0.895, 0));
  up.updateMatrixWorld(true);
  // 왼손: 등불 (칠 때는 뒤로 빠져 균형을 잡는다)
  const HL = V(k.n(0.2, 0.3, -0.12) + sw * 0.06, k.n(0.95, 1.05, 1.0) + bob, k.n(-0.42, -0.4, -0.5));
  arm(g, w2(up, 0, 0.54, -0.3), HL, 0.28, 0.27, V(-0.3, -1, -0.5), 0.075, m.coat, m.coat2, m.pelt, 0.075);
  const L = new THREE.Group(); L.position.copy(HL); L.rotation.z = -sw * 0.16 + k.n(0, 0.3, -0.35); g.add(L); lantern(L, m, 1.05);
  // 오른손: 얼음 갈고리. 뒤로 크게 감았다가 앞으로 찍어 내린다
  const HR = V(k.n(0.26, -0.2, 0.56) - sw * 0.08, k.n(0.95, 1.5, 0.86) + bob, k.n(0.36, 0.34, 0.12));
  arm(g, w2(up, 0, 0.54, 0.3), HR, 0.29, 0.29, V(-0.3, -1, 0.6), 0.075, m.coat, m.coat2, m.pelt, 0.075);
  const P = new THREE.Group(); P.position.copy(HR); P.rotation.set(k.n(0.08, 0.1, -0.1), 0, k.n(-0.12 - sw * 0.08, 0.75, -1.45)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.55, 7), m.wood, 0, 0.12, 0));
  for (const y of [-0.12, 0.1, 0.62]) P.add(mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 7), m.iron, 0, y, 0));
  P.add(mesh(prism([[-0.06, 0.8], [0.05, 0.8], [0.05, 0.92], [0.2, 0.98], [0.36, 0.86], [0.42, 0.66], [0.31, 0.78], [0.2, 0.83], [0.1, 0.78], [0.05, 0.72], [-0.06, 0.72]], 0.055, 0.012), m.plate));
  P.add(mesh(prism([[-0.05, 0.9], [0.05, 0.9], [0.0, 1.24]], 0.05, 0.01), m.plate));
  P.add(mesh(new THREE.ConeGeometry(0.03, 0.16, 5).rotateX(Math.PI), m.iron, 0, -0.72, 0));
  return g;
}

/* ═════════════ 신호 사수 ═════════════ */

function signal(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.032), hipY = 0.95 + bob - 0.12 * k.on;
  legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.12, L1: 0.445, L2: 0.435, w: 0.068, stride: 0.72, duty: 0.6, lift: 0.15, split: 0.2 * k.on, thigh: m.plate2, shin: m.plate, boot: m.coat2, knee: m.plate2, boot3: [0.28, 0.115, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.04, -0.08, 0.16), 0.08);
  // 몸통: 가는 하얀 갑옷 + 짧은 남색 망토 (뒤로 늘어진다)
  up.add(mesh(hull([[oval(8, 0.11, 0.14), -0.05], [oval(8, 0.13, 0.16), 0.1]]), m.dark));
  up.add(mesh(hull([[oval(8, 0.12, 0.15), 0.1], [oval(8, 0.16, 0.2, 1.1), 0.38], [oval(8, 0.13, 0.18), 0.56], [oval(8, 0.08, 0.1), 0.62]]), m.plate));
  up.add(lit(prism([[-0.012, 0], [0.012, 0], [0.012, 0.18], [-0.012, 0.18]], 0.05, 0.003), m.blue, 0.175, 0.26, 0));
  up.add(mesh(new THREE.TorusGeometry(1, 0.03, 3, 12).rotateX(Math.PI / 2).scale(0.13, 1, 0.16), m.brass, 0, 0.09, 0));
  const cape = mesh(hull([[[[0.05, 0.22], [-0.13, 0.21], [-0.17, 0], [-0.13, -0.21], [0.05, -0.22]], 0.58], [[[-0.08, 0.24], [-0.24, 0.17], [-0.26, 0], [-0.24, -0.17], [-0.08, -0.24]], 0.16], [[[-0.12, 0.22], [-0.3, 0.15], [-0.32, 0], [-0.3, -0.15], [-0.12, -0.22]], -0.14]]), m.coat);
  cape.rotation.z = sw * 0.05 - (walk ? 0.06 : 0); up.add(cape);
  // 접은 삼각대: 등에 비스듬히
  const tri = new THREE.Group(); tri.position.set(-0.27, 0.38, 0.05); tri.rotation.set(0.35, 0, 0.12); up.add(tri);
  for (const z of [-0.045, 0, 0.045]) tri.add(mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.86, 5), m.wood, 0, 0, z));
  for (const y of [-0.24, 0.26]) tri.add(mesh(new THREE.BoxGeometry(0.06, 0.045, 0.16), m.brass, 0, y, 0));
  // 높은 털 깃 · 머리 · 납작한 털 두건 · 외알 안경
  up.add(mesh(hull([[oval(9, 0.15, 0.17), 0.56], [oval(9, 0.17, 0.18, 0.8, 1.15), 0.68], [oval(9, 0.13, 0.15, 0.5, 1.2), 0.76]]), m.pelt, -0.02, 0, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.105, 0.13, 0.1), m.skin, 0.02, 0.82, 0));
  face(up, m.skin, m.dark, 0.02, 0.82, 0.105, 0.125, 0.1);
  up.add(mesh(hull([[oval(9, 0.125, 0.125), 0.86], [oval(9, 0.14, 0.14), 0.93], [oval(9, 0.11, 0.12), 1.02]]), m.pelt, -0.01, 0, 0));
  up.add(mesh(hull([[oval(8, 0.1, 0.1), 0.99], [oval(8, 0.09, 0.09), 1.06]]), m.coat, -0.01, 0, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.06, 8).rotateZ(-Math.PI / 2), m.brass, 0.135, 0.835, 0.045));
  up.add(lit(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 8).rotateZ(-Math.PI / 2), m.lamp, 0.168, 0.835, 0.045));
  up.updateMatrixWorld(true);
  // 신호총: 걸을 때는 비스듬히 안고, 쏠 때는 어깨에 붙여 수평으로 겨눈다. 쏘면 뒤로 튄다
  const gx = k.n(0.14, 0.26, 0.04), gy = k.n(1.2, 1.42, 1.47) + bob * 0.7, gz = k.n(0.12, 0.09, 0.09);
  const gun = new THREE.Group(); gun.position.set(gx, gy, gz); gun.rotation.set(0, k.n(-0.3, 0, 0), k.n(0.5 + sw * 0.03, -0.02, 0.2)); g.add(gun);
  gun.add(mesh(prism([[-0.44, -0.13], [-0.46, 0.0], [-0.14, 0.05], [0.3, 0.05], [0.3, -0.04], [-0.06, -0.05], [-0.2, -0.09]], 0.075, 0.014), m.wood));
  gun.add(mesh(prism([[0, -0.04], [0.07, -0.04], [0.03, -0.17], [-0.03, -0.17]], 0.05, 0.01), m.dark));
  gun.add(mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.86, 8).rotateZ(-Math.PI / 2), m.plate2, 0.6, 0.02, 0));
  for (const x of [0.32, 0.56, 0.8]) gun.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateZ(-Math.PI / 2), m.brass, x, 0.02, 0));
  // 총구의 등대 렌즈: 놋 통 안에 층층 유리
  gun.add(mesh(new THREE.CylinderGeometry(0.115, 0.055, 0.14, 10).rotateZ(-Math.PI / 2), m.brass, 1.05, 0.02, 0));
  gun.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10).rotateZ(-Math.PI / 2), m.lamp, 1.125, 0.02, 0));
  gun.add(lit(new THREE.SphereGeometry(0.055, 7, 5).scale(0.7, 1, 1), m.pale, 1.145, 0.02, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 6).rotateZ(-Math.PI / 2), m.dark, 0.08, 0.11, 0));
  gun.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => gun.localToWorld(V(x, y, z));
  arm(g, w2(up, 0, 0.55, 0.21), at(0.01, -0.09, 0.02), 0.3, 0.3, V(-0.3, -1, 0.7), 0.05, m.plate, m.plate2, m.coat2, 0.06);
  arm(g, w2(up, 0, 0.55, -0.21), at(0.34, -0.05, -0.02), 0.32, 0.33, V(-0.1, -1, -0.6), 0.05, m.plate, m.plate2, m.coat2, 0.06);
  return g;
}

/* ═════════════ 썰매 등대 ═════════════ */

/** 톱니 바퀴 반지름 (한 주기에 한 바퀴 → 나아가는 거리 2πr) */
const WHEEL = 0.3;
function beacon(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const rec = k.n(0, 0.06, -0.2), rock = walk ? Math.sin(a) * 0.012 : 0;
  // 휜 날 둘: 앞이 높이 말려 올라간다
  for (const s of [-1, 1]) {
    g.add(mesh(prism([[-0.95, 0], [0.72, 0], [1.0, 0.1], [1.2, 0.34], [1.24, 0.58], [1.16, 0.6], [1.08, 0.38], [0.92, 0.2], [0.68, 0.1], [-0.95, 0.08]], 0.09, 0.015), m.iron, 0, 0, s * 0.52));
    for (const x of [-0.7, -0.1, 0.5]) tube(g, V(x, 0.08, s * 0.52), V(x * 0.92, 0.38, s * 0.42), 0.04, 0.035, m.wood, 6);
    g.add(mesh(new THREE.IcosahedronGeometry(0.075, 0), m.brass, 1.2, 0.62, s * 0.52));
    // 옆 난간과 달아맨 등불
    tube(g, V(-0.8, 0.7, s * 0.46), V(0.66, 0.7, s * 0.46), 0.022, 0.022, m.wood, 5);
    for (const x of [-0.78, -0.3, 0.2, 0.64]) tube(g, V(x, 0.42, s * 0.46), V(x, 0.72, s * 0.46), 0.022, 0.022, m.wood, 5);
  }
  tube(g, V(1.14, 0.46, -0.52), V(1.14, 0.46, 0.52), 0.035, 0.035, m.wood, 6);
  g.add(mesh(slab([[0.86, 0.4], [0.86, -0.4], [0.62, -0.52], [-0.9, -0.5], [-0.98, 0], [-0.9, 0.5], [0.62, 0.52]], 0.1, 0.02), m.wood, 0, 0.36, 0));
  // 앞 짐: 밧줄 타래 · 기름통 · 덮개
  g.add(mesh(new THREE.TorusGeometry(0.15, 0.05, 5, 14).rotateX(Math.PI / 2), m.pelt, 0.6, 0.51, 0.2));
  g.add(mesh(new THREE.TorusGeometry(0.12, 0.045, 5, 12).rotateX(Math.PI / 2), m.pelt, 0.6, 0.59, 0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 9), m.red, 0.6, 0.6, -0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 7), m.brass, 0.6, 0.77, -0.2));
  // 뒤 톱니 바퀴: 얼음을 긁어 민다
  const wheel = new THREE.Group(); wheel.position.set(-0.98, WHEEL, 0); wheel.rotation.z = -a; g.add(wheel);
  wheel.add(mesh(new THREE.CylinderGeometry(WHEEL * 0.8, WHEEL * 0.8, 0.26, 12).rotateX(Math.PI / 2), m.dark));
  for (let i = 0; i < 8; i++) { const o = mesh(new THREE.ConeGeometry(0.06, 0.13, 4), m.iron); const q = i / 8 * TAU; o.position.set(Math.cos(q) * WHEEL * 0.85, Math.sin(q) * WHEEL * 0.85, 0); o.rotation.z = q - Math.PI / 2; wheel.add(o); }
  wheel.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 8).rotateX(Math.PI / 2), m.brass));
  for (const s of [-1, 1]) tube(g, V(-0.98, WHEEL, s * 0.19), V(-0.72, 0.42, s * 0.24), 0.04, 0.04, m.iron, 6);
  // 등대: 여덟모 몸돌 (흰 · 남색 · 흰 · 붉은 띠), 쏠 때 뒤로 살짝 젖혀진다
  const T = new THREE.Group(); T.position.set(-0.12, 0.44, 0); T.rotation.z = -rec * 0.6 + rock; g.add(T);
  const ring = (r: number): P2[] => ngon(8, r, r, Math.PI / 8), band = (y0: number, y1: number, r0: number, r1: number, mt: THREE.Material) => T.add(mesh(hull([[ring(r0), y0], [ring(r1), y1]]), mt));
  band(0, 0.14, 0.44, 0.42, m.iron); band(0.14, 0.42, 0.39, 0.35, m.plate); band(0.42, 0.64, 0.35, 0.32, m.coat); band(0.64, 0.9, 0.32, 0.285, m.plate); band(0.9, 1.04, 0.285, 0.27, m.red);
  T.add(mesh(prism([[-0.09, 0], [0.09, 0], [0.09, 0.24], [0, 0.33], [-0.09, 0.24]], 0.04, 0.01).rotateY(Math.PI / 2), m.coat2, 0.38, 0.1, 0));
  for (const q of [0.5, -0.5, 2.4]) T.add(lit(new THREE.BoxGeometry(0.05, 0.1, 0.07), m.blue, Math.cos(q) * 0.3, 0.76, Math.sin(q) * 0.3));
  // 발코니 난간
  T.add(mesh(hull([[ring(0.42), 1.04], [ring(0.44), 1.1]]), m.iron));
  for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; tube(T, V(Math.cos(q) * 0.4, 1.1, Math.sin(q) * 0.4), V(Math.cos(q) * 0.4, 1.28, Math.sin(q) * 0.4), 0.014, 0.014, m.brass, 4); }
  T.add(mesh(new THREE.TorusGeometry(0.4, 0.016, 4, 16).rotateX(Math.PI / 2), m.brass, 0, 1.28, 0));
  // 등롱: 빛 기둥 · 도는 렌즈 둘 · 유리 기둥 · 지붕
  T.add(lit(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 8), m.lamp, 0, 1.32, 0));
  const lens = new THREE.Group(); lens.position.y = 1.32; lens.rotation.y = -a; T.add(lens);
  const push = k.n(0, -0.05, 0.16);
  lens.add(lit(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 10).rotateZ(-Math.PI / 2), m.pale, 0.17 + push, 0, 0));
  lens.add(mesh(new THREE.TorusGeometry(0.14, 0.026, 5, 14).rotateY(Math.PI / 2), m.brass, 0.18 + push, 0, 0));
  lens.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10).rotateZ(-Math.PI / 2), m.pale, -0.17, 0, 0));
  lens.add(mesh(new THREE.TorusGeometry(0.11, 0.022, 5, 12).rotateY(Math.PI / 2), m.brass, -0.18, 0, 0));
  for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * TAU; tube(T, V(Math.cos(q) * 0.28, 1.1, Math.sin(q) * 0.28), V(Math.cos(q) * 0.27, 1.54, Math.sin(q) * 0.27), 0.018, 0.018, m.iron, 4); }
  T.add(mesh(hull([[ring(0.36), 1.52], [ring(0.34), 1.58], [ring(0.12), 1.8]]), m.red));
  T.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), m.brass, 0, 1.84, 0)); T.add(mesh(new THREE.ConeGeometry(0.025, 0.26, 5), m.brass, 0, 2.0, 0));
  // 눈 덮인 자리
  T.add(mesh(new THREE.SphereGeometry(1, 8, 5).scale(0.17, 0.05, 0.2), m.pelt, -0.18, 1.63, 0.06));
  g.add(mesh(new THREE.SphereGeometry(1, 8, 5).scale(0.24, 0.07, 0.2), m.pelt, -0.68, 0.48, -0.24));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { iv_warden: warden, iv_signal: signal, iv_beacon: beacon };
