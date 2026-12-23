/**
 * 마르타 (개척 연합 · 격벽지기) 와 이주선 갑판 식구들. 무광 남회색 작업복 · 긁힌 쇠판 · 호박빛 비상등.
 *  - mta_hero     마르타: 어깨가 넓고 땅딸막하다. 모서리 둥근 해치 문짝을 왼팔에 메고 어깨로 받친다. 짧은 잿빛 머리, 등에 비상등.
 *  - mta_deckhand 갑판원: 둥근 안전모, 두툼한 구명 조끼, 긴 쇠지레를 두 손으로 휘두른다.
 *  - mta_welder   용접공: 네모난 용접 가면을 숙이고, 등에 가스통 둘. 앞으로 내민 용접봉 끝이 하얗게 탄다.
 *  - mta_rivet    리벳 사수: 허리에 감은 리벳 띠, 짧고 굵은 공기통 달린 리벳 총. 한쪽 무릎이 낮다.
 *  - mta_loader   하역 보행기: 사람이 올라탄 두 팔 기계. 철창 조종석, 노란 줄무늬 집게 둘, 짧고 굵은 다리.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기, ATTACK_POSE~ = 공격. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, strut, tube, type P2 } from '../shapeKit';
import { V, X, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

function mats() {
  const m = (hex: number, r = 0.6, mt = 0.4, flat = true) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: flat }));
  return {
    steel: m(0x9aa3aa, 0.5, 0.65), steel2: m(0x6f7981, 0.55, 0.65), cloth: m(0x3d4a5c, 0.95, 0.02), cloth2: m(0x2c3644, 0.95, 0.02),
    dark: m(0x20262c, 0.6, 0.55), hide: m(0x6b4f36, 0.9, 0.05), skin: m(0xa8785a, 0.8, 0), hair: m(0x8f9498, 0.95, 0),
    vest: m(0xb5662c, 0.85, 0.05), yellow: m(0xc79a34, 0.65, 0.3),
    amber: glowMat(0xffa040, 2.8), cyan: glowMat(0x58d8e8, 2.2), white: glowMat(0xfff0d0, 3.4),
  };
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** 모서리 둥근 해치 문짝 (yz 면, 앞이 +x). 가운데가 원점 */
function hatch(M: ReturnType<typeof mats>, h: number, w: number): THREE.Group {
  const d = new THREE.Group();
  const shape = (k: number): P2[] => {
    const a = w / 2 * k, b = h / 2 * k, c = Math.min(a, b) * 0.42;
    return [[-a + c, -b], [a - c, -b], [a - c * 0.3, -b + c * 0.3], [a, -b + c], [a, b - c], [a - c * 0.3, b - c * 0.3], [a - c, b], [-a + c, b], [-a + c * 0.3, b - c * 0.3], [-a, b - c], [-a, -b + c], [-a + c * 0.3, -b + c * 0.3]];
  };
  d.add(mesh(prism(shape(1), 0.09, 0.02).rotateY(Math.PI / 2), M.steel2));
  d.add(mesh(prism(shape(0.82), 0.05, 0.015).rotateY(Math.PI / 2), M.steel, 0.06));
  // 둥근 창 · 손잡이 바퀴 · 가로 보강대 둘 · 경첩 둘 · 노란 경고 띠
  d.add(mesh(new THREE.TorusGeometry(w * 0.15, 0.025, 5, 12).rotateY(Math.PI / 2), M.dark, 0.1, h * 0.2));
  d.add(lit(new THREE.CircleGeometry(w * 0.13, 12).rotateY(Math.PI / 2), M.amber, 0.095, h * 0.2));
  d.add(mesh(new THREE.TorusGeometry(w * 0.18, 0.022, 5, 12).rotateY(Math.PI / 2), M.dark, 0.13, -h * 0.13));
  for (let i = 0; i < 3; i++) d.add(mesh(box(0.025, 0.03, w * 0.34).rotateX(i * Math.PI / 3), M.dark, 0.13, -h * 0.13));
  for (const y of [-0.34, 0.02, 0.38]) d.add(mesh(box(0.05, 0.05, w * 0.72), M.steel2, 0.09, h * y));
  for (const y of [-0.27, 0.27]) d.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, h * 0.13, 6), M.dark, -0.02, h * y, -w * 0.5));
  d.add(mesh(box(0.03, 0.07, w * 0.6), M.yellow, 0.09, -h * 0.43));
  return d;
}

/* ─────────────── 마르타 ─────────────── */
function hero(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const k = strikeOf(ph);
  const bob = bobOf(ph, 0.035), hipY = 0.98 + bob - k.on * 0.05;
  legs(g, k.ph, { hipY, hipZ: 0.17, footZ: 0.22, L1: 0.48, L2: 0.46, w: 0.1, stride: 0.72, duty: 0.62, lift: 0.13, split: k.on * 0.16, thigh: M.cloth, shin: M.steel2, boot: M.dark, knee: M.steel, boot3: [0.36, 0.17, 0.15] });
  const up = upperBody(g, k.ph, hipY, -0.1 - k.lunge * 0.14);
  up.rotation.y += k.n(0, -0.5, 0.45); up.updateMatrixWorld(true);
  // 두꺼운 작업복 몸통 · 공구 띠 · 가슴 쇠판
  up.add(mesh(hull([[oval(8, 0.18, 0.24), -0.1], [oval(8, 0.19, 0.25), 0.08], [oval(8, 0.18, 0.25, 1.1), 0.26], [oval(8, 0.21, 0.32, 1.1), 0.5], [oval(8, 0.17, 0.27), 0.66], [oval(8, 0.09, 0.12), 0.74]]), M.cloth));
  up.add(mesh(hull([[oval(8, 0.2, 0.265), 0], [oval(8, 0.2, 0.265), 0.09]]), M.hide));
  for (const z of [-0.2, 0.2]) up.add(mesh(box(0.1, 0.15, 0.1), M.hide, 0.1, -0.05, z));
  up.add(mesh(prism([[-0.2, -0.13], [0.2, -0.13], [0.24, 0.08], [0.14, 0.15], [-0.14, 0.15], [-0.24, 0.08]], 0.05, 0.015).rotateY(Math.PI / 2), M.steel2, 0.23, 0.46));
  for (const z of [-0.08, 0, 0.08]) up.add(lit(box(0.02, 0.025, 0.035), M.cyan, 0.265, 0.53, z));
  // 어깨 쇠판 (오른쪽이 더 크다) · 머리 · 짧은 잿빛 머리칼 · 세운 깃
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(7, 0.17, 0.14), 0], [oval(7, 0.15, 0.13), 0.08], [oval(7, 0.07, 0.07), 0.15]]), M.steel, 0, 0.58, s * 0.36));
  up.add(mesh(hull([[oval(8, 0.13, 0.16), 0.68], [oval(8, 0.15, 0.18), 0.8]]), M.cloth2));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.115, 0.14, 0.11), M.skin, 0.04, 0.92, 0));
  up.add(mesh(box(0.04, 0.035, 0.03), M.skin, 0.155, 0.9, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.128, 0.13, 0.125), M.hair, 0.012, 0.95, 0));
  // 등짐: 접은 구명줄 + 돌아가는 비상등
  up.add(mesh(box(0.14, 0.34, 0.34), M.steel2, -0.26, 0.4));
  up.add(mesh(new THREE.TorusGeometry(0.12, 0.035, 5, 10).rotateY(Math.PI / 2), M.vest, -0.35, 0.38));
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 8), M.dark, -0.27, 0.6, 0.1));
  up.add(lit(new THREE.SphereGeometry(0.055, 8, 6), M.amber, -0.27, 0.66, 0.1));
  // 문짝: 평소엔 몸 왼쪽 앞을 가리고, 칠 때 뒤로 뺐다가 앞을 쓸어 낸다
  up.updateMatrixWorld(true);
  const at = k.v(V(0.42, 1.1 + bob, -0.24), V(-0.12, 1.22, -0.62), V(0.78, 1.12, 0.2), V(0.62, 1.2, -0.4));
  const yaw = k.n(0.22, 1.35, -0.55, 0.45);
  const d = hatch(M, 1.5, 0.86); d.position.copy(at); d.rotation.set(0, yaw, k.n(0.04, 0.22, -0.16)); g.add(d); d.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.58, -0.32), d.localToWorld(V(-0.1, 0.12, 0.08)), 0.34, 0.33, V(-0.5, -1, -0.5), 0.082, M.cloth, M.steel2, M.hide, 0.085);
  arm(g, w2(up, 0, 0.58, 0.32), d.localToWorld(V(-0.1, -0.16, 0.36)), 0.36, 0.36, V(-0.3, -1, 0.7), 0.082, M.cloth, M.steel2, M.hide, 0.085);
  return g;
}

/* ─────────────── 갑판원 ─────────────── */
function deckhand(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const k = strikeOf(ph);
  const bob = bobOf(ph, 0.04), hipY = 0.92 + bob;
  legs(g, k.ph, { hipY, hipZ: 0.13, footZ: 0.16, L1: 0.45, L2: 0.43, w: 0.075, stride: 0.72, duty: 0.6, lift: 0.15, split: k.on * 0.13, thigh: M.cloth2, shin: M.cloth2, boot: M.hide, boot3: [0.3, 0.13, 0.13] });
  const up = upperBody(g, k.ph, hipY, -0.14 - k.lunge * 0.18);
  up.add(mesh(hull([[oval(8, 0.13, 0.17), -0.08], [oval(8, 0.13, 0.17), 0.2], [oval(8, 0.15, 0.21), 0.5], [oval(8, 0.08, 0.1), 0.68]]), M.cloth));
  // 두툼한 구명 조끼: 앞뒤 덩이 둘씩 + 목 뒤 덩이
  for (const s of [-1, 1]) { up.add(mesh(box(0.11, 0.34, 0.15), M.vest, 0.16, 0.38, s * 0.1)); up.add(mesh(box(0.1, 0.32, 0.17), M.vest, -0.16, 0.38, s * 0.1)); }
  up.add(mesh(new THREE.TorusGeometry(0.13, 0.055, 5, 10, Math.PI * 1.2).rotateX(Math.PI / 2).rotateY(Math.PI * 0.6), M.vest, -0.01, 0.64));
  up.add(mesh(box(0.03, 0.05, 0.36), M.dark, 0.22, 0.3));
  // 둥근 안전모 (챙 · 앞등)
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.1, 0.12, 0.095), M.skin, 0.03, 0.8));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.15, 0.14, 0.14), M.yellow, 0.01, 0.84));
  up.add(mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.02, 10), M.yellow, 0.03, 0.84));
  up.add(lit(box(0.04, 0.05, 0.06), M.white, 0.155, 0.9));
  up.updateMatrixWorld(true);
  // 쇠지레: 어깨에 걸쳤다가 내려친다
  const a = k.v(V(0.2, 1.02, 0.12), V(-0.02, 1.5, 0.26), V(0.46, 1.0, 0.02)), b = k.v(V(0.36, 1.86, 0.3), V(-0.62, 1.9, 0.34), V(1.2, 0.62, -0.12), V(0.75, 1.95, 0.1));
  tube(g, a.clone().lerp(b, -0.25), b, 0.026, 0.026, M.steel2);
  const dir = b.clone().sub(a).normalize();
  strut(g, b, b.clone().add(dir.clone().multiplyScalar(0.1)).add(V(0.12, -0.02, 0)), [[0, -0.03], [0, 0.03], [1, 0.035], [1, -0.02]], 0.05, M.steel, V(0, 0, 1), 0.006);
  arm(g, w2(up, 0, 0.56, 0.2), a, 0.29, 0.29, V(-0.4, -1, 0.5), 0.058, M.cloth, M.cloth, M.hide);
  arm(g, w2(up, 0, 0.56, -0.2), a.clone().lerp(b, 0.32), 0.3, 0.32, V(-0.2, -1, -0.6), 0.058, M.cloth, M.cloth, M.hide);
  return g;
}

/* ─────────────── 용접공 ─────────────── */
function welder(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const bob = bobOf(ph, 0.03), hipY = 0.88 + bob;
  legs(g, ph, { hipY, hipZ: 0.12, footZ: 0.15, L1: 0.44, L2: 0.42, w: 0.07, stride: 0.64, duty: 0.62, lift: 0.12, thigh: M.hide, shin: M.cloth2, boot: M.dark, boot3: [0.28, 0.13, 0.12] });
  const up = upperBody(g, ph, hipY, -0.24, 0.05);
  up.add(mesh(hull([[oval(8, 0.13, 0.17), -0.06], [oval(8, 0.13, 0.17), 0.2], [oval(8, 0.15, 0.2), 0.48], [oval(8, 0.08, 0.1), 0.66]]), M.cloth2));
  // 무릎까지 내려오는 가죽 앞치마
  up.add(mesh(prism([[-0.16, -0.42], [0.16, -0.42], [0.18, 0.1], [0.12, 0.52], [-0.12, 0.52], [-0.18, 0.1]], 0.035, 0.01).rotateY(Math.PI / 2), M.hide, 0.18, 0.04));
  // 네모난 용접 가면 + 좁은 눈창
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.12, 0.13, 0.115), M.dark, 0, 0.8));
  up.add(mesh(prism([[-0.12, 0.13], [0.12, 0.13], [0.13, -0.05], [0.07, -0.19], [-0.07, -0.19], [-0.13, -0.05]], 0.06, 0.015).rotateY(Math.PI / 2), M.steel2, 0.13, 0.82));
  up.add(lit(box(0.02, 0.05, 0.15), M.amber, 0.17, 0.85));
  // 가스통 둘 (노랑 · 쇳빛) + 목 밸브
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.CapsuleGeometry(0.085, 0.38, 3, 8), s > 0 ? M.yellow : M.steel, -0.24, 0.34, s * 0.1));
    up.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), M.dark, -0.24, 0.65, s * 0.1));
  }
  up.updateMatrixWorld(true);
  // 용접봉: 앞으로 내밀고 끝이 하얗게 탄다. 호스가 통에서 손으로 이어진다
  const h = V(0.42, 1.12 + bob * 0.6, 0.1), tip = V(0.98, 1.2 + bob * 0.6, 0.02);
  tube(g, h.clone().add(V(-0.12, -0.02, 0)), h.clone().lerp(tip, 0.75), 0.035, 0.024, M.dark);
  tube(g, h.clone().lerp(tip, 0.75), tip, 0.02, 0.014, M.steel);
  g.add(lit(new THREE.OctahedronGeometry(0.075, 0), M.white, tip.x + 0.03, tip.y, tip.z));
  tube(g, w2(up, -0.24, 0.66, 0.1), w2(up, 0.02, 0.42, 0.34), 0.018, 0.018, M.dark); tube(g, w2(up, 0.02, 0.42, 0.34), h, 0.018, 0.018, M.dark);
  arm(g, w2(up, 0, 0.54, 0.2), h, 0.28, 0.28, V(-0.3, -1, 0.6), 0.055, M.cloth2, M.hide, M.hide, 0.075);
  arm(g, w2(up, 0, 0.54, -0.2), h.clone().lerp(tip, 0.3), 0.3, 0.32, V(-0.2, -1, -0.6), 0.055, M.cloth2, M.hide, M.hide, 0.075);
  return g;
}

/* ─────────────── 리벳 사수 ─────────────── */
function rivetGunner(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const bob = bobOf(ph, 0.03), hipY = 0.9 + bob;
  legs(g, ph, { hipY, hipZ: 0.13, footZ: 0.18, L1: 0.46, L2: 0.44, w: 0.072, stride: 0.66, duty: 0.62, lift: 0.13, split: 0.05, thigh: M.cloth, shin: M.steel2, boot: M.dark, knee: M.steel, boot3: [0.3, 0.13, 0.12] });
  const up = upperBody(g, ph, hipY, -0.12, 0.05);
  up.add(mesh(hull([[oval(8, 0.12, 0.16), -0.08], [oval(8, 0.12, 0.16), 0.2], [oval(8, 0.16, 0.21), 0.5], [oval(8, 0.08, 0.1), 0.68]]), M.cloth));
  up.add(mesh(hull([[oval(8, 0.16, 0.19), 0.3], [oval(8, 0.18, 0.225), 0.52], [oval(8, 0.13, 0.17), 0.62]]), M.steel2));
  // 어깨에서 허리로 두른 굵은 리벳 띠
  for (let i = 0; i < 7; i++) { const t = i / 6; up.add(mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.09, 6).rotateZ(-Math.PI / 2), M.yellow, 0.2 - Math.abs(t - 0.5) * 0.05, 0.6 - t * 0.56, -0.17 + t * 0.34)); }
  // 귀마개 달린 납작 모자 · 보안경
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.13, 0.105), M.skin, 0.03, 0.82));
  up.add(mesh(hull([[oval(8, 0.14, 0.13), 0.86], [oval(8, 0.145, 0.135), 0.93], [oval(8, 0.09, 0.08), 0.98]]), M.cloth2));
  for (const s of [-1, 1]) up.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8).rotateX(Math.PI / 2), M.vest, 0.02, 0.82, s * 0.125));
  up.add(lit(box(0.03, 0.035, 0.15), M.cyan, 0.13, 0.84));
  up.add(mesh(box(0.14, 0.3, 0.28), M.dark, -0.22, 0.36));
  up.updateMatrixWorld(true);
  // 리벳 총: 짧고 굵은 통 + 위에 얹은 공기통 + 넓은 총구
  const gy = 1.26 + bob * 0.6, gz = 0.1; const gun = new THREE.Group(); gun.position.set(0.3, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.3, -0.08], [-0.26, 0.05], [0.3, 0.07], [0.36, 0.02], [0.36, -0.07], [0, -0.08]], 0.13, 0.02), M.steel2));
  gun.add(mesh(new THREE.CapsuleGeometry(0.06, 0.28, 3, 8).rotateZ(Math.PI / 2), M.vest, 0.0, 0.13, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.34, 8).rotateZ(-Math.PI / 2), M.dark, 0.5, -0.01, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.09, 8).rotateZ(-Math.PI / 2), M.steel, 0.68, -0.01, 0));
  gun.add(lit(new THREE.CircleGeometry(0.045, 8).rotateY(Math.PI / 2), M.amber, 0.73, -0.01, 0));
  gun.add(mesh(prism([[-0.06, -0.06], [0.06, -0.06], [0.02, -0.22], [-0.07, -0.22]], 0.06, 0.01), M.dark));
  gun.add(mesh(box(0.14, 0.14, 0.12), M.yellow, 0.18, -0.14));
  arm(g, w2(up, 0, 0.56, 0.22), V(0.27, gy - 0.12, gz), 0.29, 0.29, V(-0.3, -1, 0.6), 0.058, M.cloth, M.cloth, M.hide);
  arm(g, w2(up, 0, 0.56, -0.22), V(0.62, gy - 0.08, gz - 0.02), 0.31, 0.33, V(-0.2, -1, -0.6), 0.058, M.cloth, M.cloth, M.hide);
  return g;
}

/* ─────────────── 하역 보행기 ─────────────── */
function loader(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const k = strikeOf(ph);
  const bob = bobOf(ph, 0.05), hipY = 1.12 + bob;
  legs(g, k.ph, { hipY, hipZ: 0.36, footZ: 0.44, L1: 0.56, L2: 0.54, w: 0.15, stride: 0.86, duty: 0.66, lift: 0.18, split: k.on * 0.14, thigh: M.yellow, shin: M.steel2, boot: M.dark, knee: M.steel, boot3: [0.62, 0.36, 0.2] });
  const up = upperBody(g, k.ph, hipY, -0.03 - k.lunge * 0.14, 0.04);
  // 골반 상자 · 등 엔진 · 굴뚝 둘
  up.add(mesh(box(0.5, 0.26, 0.74), M.dark, 0, 0.02));
  up.add(mesh(prism([[-0.5, 0.1], [-0.16, 0.1], [-0.12, 1.0], [-0.3, 1.12], [-0.52, 0.95]], 0.84, 0.03), M.steel2));
  for (const s of [-1, 1]) up.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.4, 7), M.dark, -0.42, 1.25, s * 0.26));
  // 조종석: 사람 하나(안전모) + 철창 테
  up.add(mesh(hull([[oval(8, 0.15, 0.17), 0.16], [oval(8, 0.17, 0.21), 0.55], [oval(8, 0.08, 0.1), 0.7]]), M.cloth, 0.06));
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.12, 0.1), M.skin, 0.1, 0.82));
  up.add(mesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.15, 0.13, 0.14), M.vest, 0.08, 0.86));
  for (const s of [-1, 1]) {
    tube(up, V(0.3, 0.1, s * 0.33), V(0.34, 0.95, s * 0.3), 0.03, 0.03, M.yellow); tube(up, V(0.34, 0.95, s * 0.3), V(-0.18, 1.14, s * 0.3), 0.03, 0.03, M.yellow);
    up.add(mesh(hull([[oval(7, 0.24, 0.19), 0], [oval(7, 0.24, 0.19), 0.22], [oval(7, 0.12, 0.1), 0.3]]), M.yellow, -0.08, 0.72, s * 0.58));
    up.add(lit(box(0.05, 0.07, 0.12), M.white, 0.36, 0.96, s * 0.2));
  }
  tube(up, V(0.34, 0.95, -0.3), V(0.34, 0.95, 0.3), 0.03, 0.03, M.yellow); tube(up, V(0.31, 0.34, -0.33), V(0.31, 0.34, 0.33), 0.03, 0.03, M.yellow);
  up.add(lit(new THREE.SphereGeometry(0.06, 8, 6), M.amber, -0.2, 1.2, 0));
  up.updateMatrixWorld(true);
  // 두 팔: 굵은 유압 팔 + 세 갈래 집게. 오른팔이 높이 들렸다 내려친다, 왼팔은 뒤따라 짧게
  for (const s of [-1, 1]) {
    const main = s > 0 ? 1 : 0.55;
    const rest = V(0.78, 0.86 + bob, s * 0.62), h = k.v(rest, V(0.35, 0.86 + 1.15 * main, s * 0.72), V(1.18, 0.62, s * 0.4), V(1.02, 0.95 + 0.75 * main, s * 0.6));
    arm(g, w2(up, -0.06, 0.8, s * 0.62), h, 0.62, 0.6, V(-0.6, -0.6, s * 0.5), 0.13, M.yellow, M.steel2, M.dark, 0.15);
    const c = new THREE.Group(); c.position.copy(h); c.rotation.z = k.n(-0.1, 0.8, -0.6); g.add(c);
    c.add(mesh(box(0.16, 0.24, 0.3), M.dark, 0.08));
    for (const [y, z] of [[0.12, -0.1], [0.12, 0.1], [-0.13, 0]] as const) {
      const q = Math.sign(y);
      strut(c, V(0.14, y, z), V(0.36, y + q * 0.08, z), [[0, -0.05], [0, 0.05], [1, 0.045], [1, -0.04]], 0.09, M.yellow, X, 0.01);
      strut(c, V(0.36, y + q * 0.08, z), V(0.56, y - q * 0.05, z), [[0, -0.045], [0, 0.045], [1, 0.012], [1, -0.012]], 0.08, M.steel, X, 0.01);
    }
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  mta_hero: hero, mta_deckhand: deckhand, mta_welder: welder, mta_rivet: rivetGunner, mta_loader: loader,
};
