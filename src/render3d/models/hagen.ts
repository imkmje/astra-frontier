/**
 * 하겐 (강철 · 이름을 외우는 교관)의 훈련소 병력. 빛바랜 국방색 천 · 긁힌 쇠판 · 황동 단추. (5.107)
 *  - hg_recruit 신병 소총수: 몸보다 큰 철모를 눌러쓰고, 불룩한 배낭에 돗자리를 묶었다. 긴 소총을 어색하게 바짝 쥔다.
 *  - hg_drill   방패 조교: 챙 넓은 교관모, 몸을 가리는 네모난 방패(좁은 눈창과 황동 띠), 짧은 진압봉.
 *  - hg_carrier 교관 장갑차: 여섯 바퀴에 각진 차체, 낮은 포탑. 지붕에 나팔 모양 확성기 넷과 짧은 깃대.
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, strut, tube, type P2 } from '../shapeKit';
import { V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

function mats() {
  const m = (hex: number, r = 0.6, mt = 0.4) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
  return {
    cloth: m(0x5d6349, 0.95, 0.02), cloth2: m(0x444a37, 0.95, 0.02), steel: m(0x8c9396, 0.5, 0.6), steel2: m(0x5b6366, 0.55, 0.6), dark: m(0x22262a, 0.6, 0.5),
    hide: m(0x6d5236, 0.9, 0.04), skin: m(0xb08362, 0.8, 0), roll: m(0x9a8a63, 0.95, 0), brass: m(0xd2a13e, 0.35, 0.8),
    amber: glowMat(0xffc25a, 2.6), white: glowMat(0xfff2d6, 3),
  };
}
type MM = ReturnType<typeof mats>;
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** 훈련복 몸통: 허리띠 · 가슴 주머니 · 황동 단추 줄 */
function tunic(up: THREE.Object3D, M: MM, k: number): void {
  up.add(mesh(hull([[oval(8, 0.13 * k, 0.17 * k), -0.1], [oval(8, 0.125 * k, 0.165 * k), 0.12], [oval(8, 0.155 * k, 0.215 * k, 1.08), 0.46], [oval(8, 0.13 * k, 0.18 * k), 0.6], [oval(8, 0.07 * k, 0.085 * k), 0.68]]), M.cloth));
  up.add(mesh(hull([[oval(8, 0.145 * k, 0.185 * k), 0.02], [oval(8, 0.145 * k, 0.185 * k), 0.09]]), M.hide));
  up.add(mesh(box(0.03, 0.07, 0.08), M.brass, 0.145 * k, 0.055));
  for (const s of [-1, 1]) up.add(mesh(box(0.05, 0.11, 0.1), M.cloth2, 0.15 * k, 0.4, s * 0.095 * k));
  for (let i = 0; i < 3; i++) up.add(mesh(new THREE.SphereGeometry(0.014, 5, 4), M.brass, 0.158 * k, 0.2 + i * 0.12));
}

/* ─────────────── 신병 소총수 ─────────────── */
function recruit(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), bob = bobOf(ph, 0.032), hipY = 0.88 + bob;
  legs(g, ph, { hipY, hipZ: 0.12, footZ: 0.15, L1: 0.44, L2: 0.42, w: 0.086, stride: 0.66, duty: 0.6, lift: 0.14, thigh: M.cloth, shin: M.cloth2, boot: M.dark, knee: M.hide, boot3: [0.29, 0.13, 0.12] });
  const up = upperBody(g, ph, hipY, -0.1, 0.05);
  tunic(up, M, 1.08);
  up.add(mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.1, 8), M.skin, 0.01, 0.7)); face(up, M.skin, M.dark, 0.02, 0.8, 0.105, 0.125, 0.1);
  // 어깨끈 두 줄 · 허리 탄입대
  for (const s of [-1, 1]) { const b = mesh(box(0.035, 0.42, 0.05), M.hide, 0.165, 0.33, s * 0.1); b.rotation.z = -0.07; up.add(b); up.add(mesh(box(0.07, 0.09, 0.09), M.hide, 0.14, 0.05, s * 0.13)); }
  // 얼굴 · 몸보다 큰 철모 (챙이 눈썹까지 내려온다) · 턱끈
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.105, 0.125, 0.1), M.skin, 0.02, 0.8));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.17, 0.16, 0.162), M.steel2, 0, 0.865));
  up.add(mesh(new THREE.CylinderGeometry(0.17, 0.205, 0.045, 10), M.steel2, 0.01, 0.862));
  up.add(mesh(box(0.02, 0.05, 0.06), M.brass, 0.162, 0.93));
  up.add(mesh(new THREE.TorusGeometry(0.115, 0.012, 4, 10, Math.PI).rotateX(Math.PI).rotateY(Math.PI / 2), M.hide, 0.035, 0.81));
  // 배낭 · 돗자리 두루마리 · 수통
  up.add(mesh(prism([[-0.12, -0.24], [0.1, -0.24], [0.1, 0.2], [-0.05, 0.26], [-0.14, 0.16]], 0.32, 0.025), M.cloth2, -0.24, 0.36));
  up.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 8).rotateX(Math.PI / 2), M.roll, -0.26, 0.68));
  for (const s of [-1, 1]) up.add(mesh(new THREE.TorusGeometry(0.078, 0.012, 4, 8), M.hide, -0.26, 0.68, s * 0.12));
  up.add(mesh(new THREE.CapsuleGeometry(0.05, 0.08, 3, 7), M.steel, -0.1, -0.02, -0.2));
  up.updateMatrixWorld(true);
  // 긴 소총: 나무 개머리 · 쇠 총열 · 대검
  const gy = 1.28 + bob * 0.6, gun = new THREE.Group(); gun.position.set(0.26, gy, 0.08); g.add(gun);
  gun.add(mesh(prism([[-0.34, -0.13], [-0.32, 0.01], [-0.06, 0.05], [0.42, 0.045], [0.42, -0.02], [-0.04, -0.05]], 0.06, 0.012), M.hide));
  gun.add(mesh(box(0.3, 0.07, 0.065), M.dark, 0.1, 0.05));
  gun.add(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.62, 7).rotateZ(-Math.PI / 2), M.steel2, 0.58, 0.035));
  gun.add(mesh(prism([[0, -0.015], [0.18, 0], [0, 0.025]], 0.014, 0.003), M.steel, 0.86, -0.005));
  gun.add(mesh(box(0.07, 0.13, 0.045), M.dark, 0.08, -0.07));
  gun.add(lit(box(0.03, 0.02, 0.02), M.amber, 0.14, 0.1));
  arm(g, w2(up, 0, 0.55, 0.19), V(0.22, gy - 0.05, 0.1), 0.27, 0.27, V(-0.3, -1, 0.5), 0.064, M.cloth, M.cloth, M.hide);
  arm(g, w2(up, 0, 0.55, -0.19), V(0.6, gy - 0.02, 0.06), 0.3, 0.31, V(-0.2, -1, -0.5), 0.064, M.cloth, M.cloth, M.hide);
  return g;
}

/* ─────────────── 방패 조교 ─────────────── */
function drill(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), bob = bobOf(ph, 0.03), hipY = 0.95 + bob - k.on * 0.04;
  legs(g, k.ph, { hipY, hipZ: 0.14, footZ: 0.19, L1: 0.47, L2: 0.45, w: 0.082, stride: 0.66, duty: 0.63, lift: 0.12, split: k.on * 0.15, thigh: M.cloth, shin: M.steel2, boot: M.dark, knee: M.steel, boot3: [0.33, 0.15, 0.14] });
  const up = upperBody(g, k.ph, hipY, -0.08 - k.lunge * 0.13);
  up.rotation.y += k.n(0, -0.45, 0.4); up.updateMatrixWorld(true);
  tunic(up, M, 1.12);
  up.add(mesh(prism([[-0.19, -0.13], [0.19, -0.13], [0.22, 0.1], [0.12, 0.17], [-0.12, 0.17], [-0.22, 0.1]], 0.045, 0.015).rotateY(Math.PI / 2), M.steel2, 0.19, 0.42));
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(7, 0.13, 0.1), 0], [oval(7, 0.12, 0.095), 0.07], [oval(7, 0.05, 0.04), 0.12]]), M.steel, 0, 0.55, s * 0.25));
  // 얼굴 · 챙 넓은 교관모
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.135, 0.105), M.skin, 0.03, 0.83)); face(up, M.skin, M.dark, 0.03, 0.83, 0.11, 0.135, 0.105);
  up.add(mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.022, 14), M.hide, 0.02, 0.93));
  up.add(mesh(hull([[oval(10, 0.13, 0.125), 0.94], [oval(10, 0.125, 0.12), 1.04], [oval(4, 0.05, 0.05), 1.14]]), M.hide, 0.01));
  up.add(mesh(hull([[oval(10, 0.137, 0.132), 0.945], [oval(10, 0.135, 0.13), 0.98]]), M.brass, 0.01));
  up.updateMatrixWorld(true);
  // 네모 방패: 살짝 굽은 판 셋 · 좁은 눈창 · 황동 띠
  const sh = new THREE.Group(), sp = k.v(V(0.46, 1.0 + bob, -0.12), V(0.3, 1.02, -0.3), V(0.42, 0.98, -0.34)); sh.position.copy(sp); sh.rotation.y = k.n(0.06, -0.5, 0.55); g.add(sh);
  const plate = (w: number): P2[] => [[-w, -0.58], [w, -0.58], [w, 0.52], [w * 0.7, 0.6], [-w * 0.7, 0.6], [-w, 0.52]];
  sh.add(mesh(prism(plate(0.17), 0.05, 0.014).rotateY(Math.PI / 2), M.steel2));
  for (const s of [-1, 1]) { const p = mesh(prism(plate(0.13), 0.045, 0.012).rotateY(Math.PI / 2), M.steel, -0.045, -0.02, s * 0.28); p.rotation.y = s * 0.34; sh.add(p); }
  sh.add(lit(box(0.02, 0.05, 0.24), M.amber, 0.035, 0.34)); sh.add(mesh(box(0.03, 0.03, 0.3), M.dark, 0.035, 0.39));
  for (const y of [-0.42, 0.1]) sh.add(mesh(box(0.03, 0.045, 0.36), M.brass, 0.03, y));
  // 황동 갈매기 계급장 무늬 둘
  for (const y of [-0.2, -0.08]) for (const s of [-1, 1]) { const b = mesh(box(0.025, 0.03, 0.13), M.brass, 0.035, y, s * 0.05); b.rotation.x = s * 0.6; sh.add(b); }
  // 진압봉
  const a = k.v(V(0.26, 0.98, 0.34), V(-0.1, 1.55, 0.36), V(0.62, 1.0, 0.0)), b = k.v(V(0.62, 1.32, 0.38), V(-0.5, 1.95, 0.42), V(1.22, 0.72, -0.18), V(0.7, 1.85, 0.2));
  tube(g, a.clone().lerp(b, -0.15), b, 0.03, 0.04, M.dark); tube(g, a.clone().lerp(b, 0.72), a.clone().lerp(b, 0.86), 0.047, 0.047, M.brass); g.add(lit(new THREE.SphereGeometry(0.042, 7, 5), M.white, b.x, b.y, b.z));
  arm(g, w2(up, 0, 0.58, 0.23), a, 0.31, 0.31, V(-0.4, -1, 0.5), 0.062, M.cloth, M.cloth, M.hide);
  arm(g, w2(up, 0, 0.58, -0.23), sp.clone().add(V(-0.07, 0, 0)), 0.31, 0.31, V(-0.3, -1, -0.6), 0.062, M.cloth, M.cloth, M.hide);
  return g;
}

/* ─────────────── 교관 장갑차 ─────────────── */
function carrier(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), rock = ph >= 0 && ph < 1 ? Math.sin(ph * Math.PI * 4) * 0.012 : 0;
  // 바퀴 여섯: 홈 파인 타이어 · 쇠 바퀴통
  for (const s of [-1, 1]) for (const x of [-0.82, 0, 0.82]) {
    const w = new THREE.Group(); w.position.set(x, 0.32, s * 0.68); w.rotation.z = ph >= 0 && ph < 1 ? -ph * Math.PI * 2 / 3 : 0; g.add(w);
    w.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateX(Math.PI / 2), M.dark)); w.add(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.27, 8).rotateX(Math.PI / 2), M.steel2)); w.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6).rotateX(Math.PI / 2), M.brass));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b = mesh(box(0.06, 0.05, 0.25), M.dark, Math.cos(a) * 0.32, Math.sin(a) * 0.32); b.rotation.z = a - Math.PI / 2; w.add(b); }
  }
  const b = new THREE.Group(); b.rotation.z = rock; g.add(b);
  // 차체: 각진 배 · 비스듬한 앞판 · 바퀴 덮개 · 옆 상자
  b.add(mesh(prism([[-1.28, 0.42], [1.05, 0.42], [1.42, 0.68], [0.98, 1.06], [-1.18, 1.1], [-1.36, 0.8]], 1.02, 0.035), M.cloth));
  b.add(mesh(prism([[0.9, 1.0], [1.36, 0.66], [1.42, 0.7], [0.96, 1.08]], 0.86, 0.012), M.steel2));
  for (const s of [-1, 1]) {
    b.add(mesh(prism([[-1.24, 0.64], [1.18, 0.64], [1.26, 0.7], [1.08, 0.76], [-1.2, 0.76]], 0.3, 0.012), M.cloth2, 0, 0, s * 0.66));
    b.add(mesh(box(0.52, 0.2, 0.16), M.steel2, -0.55, 0.88, s * 0.6)); b.add(mesh(box(0.34, 0.17, 0.14), M.hide, 0.1, 0.87, s * 0.59));
    b.add(mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.08, 8).rotateZ(-Math.PI / 2), M.dark, 1.28, 0.8, s * 0.34)); b.add(lit(new THREE.CircleGeometry(0.058, 8).rotateY(Math.PI / 2), M.white, 1.325, 0.8, s * 0.34));
    b.add(mesh(box(0.05, 0.14, 0.05), M.brass, 1.33, 0.58, s * 0.2));
  }
  // 옆면의 황동 갈매기 계급장
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { const c = mesh(box(0.17, 0.035, 0.02), M.brass, 0.62 + q * 0.065, 0.83 + i * 0.075, s * 0.525); c.rotation.z = -q * 0.55; b.add(c); }
  // 포탑과 짧고 굵은 포
  b.add(mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 12), M.dark, 0.18, 1.12));
  b.add(mesh(prism([[-0.44, 0], [0.34, 0], [0.5, 0.13], [0.26, 0.32], [-0.38, 0.32], [-0.5, 0.16]], 0.7, 0.03), M.steel2, 0.18, 1.15));
  b.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 9).rotateZ(-Math.PI / 2), M.dark, 0.72, 1.3)); b.add(mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.74, 9).rotateZ(-Math.PI / 2), M.steel, 1.14, 1.3));
  b.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 9).rotateZ(-Math.PI / 2), M.dark, 1.5, 1.3)); b.add(lit(new THREE.CircleGeometry(0.05, 8).rotateY(Math.PI / 2), M.amber, 1.585, 1.3));
  // 포탑 위 교관: 문을 열고 상반신을 내밀었다
  b.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), M.dark, 0.05, 1.5)); b.add(mesh(hull([[oval(8, 0.1, 0.14), 1.5], [oval(8, 0.11, 0.17), 1.72], [oval(8, 0.05, 0.07), 1.82]]), M.cloth, 0.05));
  b.add(mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.08, 0.1, 0.08), M.skin, 0.07, 1.89)); b.add(mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.02, 12), M.hide, 0.06, 1.965)); b.add(mesh(hull([[oval(8, 0.09, 0.09), 1.97], [oval(8, 0.04, 0.04), 2.09]]), M.hide, 0.05));
  // 뒤 지붕의 확성기 넷 (나팔) · 깃대
  b.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.72, 7), M.dark, -0.82, 1.44));
  for (const [i, a] of [0.35, -0.35, Math.PI - 0.5, Math.PI + 0.5].entries()) {
    const h = new THREE.Group(); h.position.set(-0.82, i < 2 ? 1.72 : 1.5, 0); h.rotation.y = a; b.add(h);
    h.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 7).rotateZ(-Math.PI / 2), M.dark, 0.1)); h.add(mesh(new THREE.CylinderGeometry(0.2, 0.05, 0.3, 10, 1, true).rotateZ(-Math.PI / 2), M.brass, 0.3)); h.add(mesh(new THREE.TorusGeometry(0.2, 0.02, 5, 12).rotateY(Math.PI / 2), M.steel, 0.45)); h.add(lit(new THREE.SphereGeometry(0.04, 6, 5), M.amber, 0.25));
  }
  const sway = ph >= 0 && ph < 1 ? Math.sin(ph * Math.PI * 2) * 0.06 : 0;
  tube(b, V(-1.12, 1.08, 0.36), V(-1.16, 2.1, 0.36), 0.016, 0.012, M.steel);
  strut(b, V(-1.16, 1.98, 0.36), V(-1.62, 1.93 + sway, 0.36 + sway), [[0, -0.13], [0, 0.13], [1, 0.09], [0.8, 0], [1, -0.09]], 0.02, M.brass, V(0, 1, 0), 0.004);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { hg_recruit: recruit, hg_drill: drill, hg_carrier: carrier };
