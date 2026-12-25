/**
 * 카야 (유랑단 · 현상금 사냥꾼) 와 사냥패. 붉은 흙빛 줄무늬 망토, 모래빛 천, 닳은 가죽, 은빛 총열과 금빛 조준경.
 *  - ky_hero  카야: 마르고 길다. 왼어깨에 걸친 줄무늬 망토, 길게 땋은 잿빛 머리, 오른눈의 외알 조준경, 제 키보다 긴 장총.
 *  - ky_roper 올가미꾼: 둥근 몸에 어깨부터 허리까지 밧줄 똬리를 감았다. 머리 위로 고리를 돌리다 앞으로 던진다.
 *  - ky_cover 엄호 사수: 한쪽 무릎을 낮춘 사수. 등에 접은 삼각대, 목에 감은 천, 두건 대신 귀덮개 고글.
 *  - ky_wheel 외바퀴 추격수: 사람 키보다 큰 바퀴 하나 안에 앉아 달린다. 앞에 짧은 쌍열 산탄포와 등불.
 *  - ky_wagon 압송 수레: 쇠창살 우리를 실은 여섯 바퀴 수레. 앞은 비스듬한 두꺼운 판, 지붕에 여섯 총열 회전 기관총.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기, ATTACK_POSE~ = 공격. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat, idlePhase } from '../frontierModels';
import { facePlate, hull, kitMat, lit, mesh, prism, rivet, strut, tube, type P2 } from '../shapeKit';
import { TAU, V, X, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const cloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.93, metalness: 0, flatShading: true }));
const iron = (hex: number, r = 0.6, mt = 0.65) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
function mats() {
  return {
    poncho: cloth(0x9a4e2c), stripe: cloth(0xdcc391), stripe2: cloth(0x3a2622), sand: cloth(0xa88a62), sand2: cloth(0x7c6446), pants: cloth(0x4a3a30), leather: cloth(0x5e3d25), boot: cloth(0x2a1f19),
    rope: cloth(0xc9a872), skin: cloth(0x9c6b4b), skin2: cloth(0xb98a66), hair: cloth(0x8c8680),
    silver: iron(0xb9bec4, 0.3, 0.85), iron: iron(0x5d5852), dark: iron(0x2c2926), rust: iron(0x7a4a30, 0.85), brass: iron(0xc79a42, 0.32, 0.9),
    gold: glowMat(0xffc45c, 2.6), lamp: glowMat(0xffd890, 1.8), hot: glowMat(0xff7a3a, 2),
  };
}
type M = ReturnType<typeof mats>;
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** 총: 원점이 손잡이, 앞이 +x. L = 총열 길이 */
function rifle(M: M, L: number, k: number): THREE.Group {
  const r = new THREE.Group();
  r.add(mesh(prism([[-0.5 * k, -0.13 * k], [-0.46 * k, 0.05 * k], [-0.12 * k, 0.05 * k], [0.02 * k, 0.03 * k], [0.04 * k, -0.04 * k], [-0.1 * k, -0.06 * k]], 0.055 * k, 0.01), M.leather));
  r.add(mesh(prism([[-0.05 * k, -0.05 * k], [-0.05 * k, 0.06 * k], [0.34 * k, 0.06 * k], [0.38 * k, -0.02 * k], [0.3 * k, -0.05 * k]], 0.07 * k, 0.01), M.dark));
  r.add(mesh(prism([[0.3 * k, -0.045 * k], [0.3 * k, 0.03 * k], [0.86 * k, 0.03 * k], [0.86 * k, -0.02 * k]], 0.05 * k, 0.01), M.leather));
  const cyl = (a: number, b: number, len: number, x: number, y: number, m: THREE.Material, n = 8) => { const c = mesh(new THREE.CylinderGeometry(a, b, len, n).rotateZ(-Math.PI / 2), m, x, y); r.add(c); };
  cyl(0.022 * k, 0.028 * k, L, 0.3 * k + L / 2, 0.035 * k, M.silver);
  cyl(0.036 * k, 0.036 * k, 0.12 * k, 0.3 * k + L - 0.04, 0.035 * k, M.dark);
  for (const x of [0.5, 0.8]) cyl(0.032 * k, 0.032 * k, 0.03 * k, x * k, 0.035 * k, M.brass);
  // 방아쇠울 · 조준경 (금빛 눈)
  r.add(mesh(new THREE.TorusGeometry(0.035 * k, 0.008 * k, 4, 8), M.brass, 0.05 * k, -0.075 * k));
  cyl(0.026 * k, 0.022 * k, 0.24 * k, 0.14 * k, 0.115 * k, M.dark);
  r.add(lit(new THREE.CircleGeometry(0.022 * k, 8).rotateY(Math.PI / 2), M.gold, 0.262 * k, 0.115 * k));
  return r;
}

/* ─────────────── 카야 ─────────────── */
function hero(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), idle = idlePhase(ph), breath = idle < 0 ? 0 : Math.sin(idle);
  const sway = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : breath * 0.18;
  const bob = bobOf(k.ph, 0.032), hipY = 1.08 + bob - k.on * 0.04;
  legs(g, k.ph, { hipY, hipZ: 0.1, footZ: 0.14, L1: 0.54, L2: 0.52, w: 0.072, stride: 0.78, duty: 0.6, lift: 0.14, split: 0.05 + k.on * 0.12, thigh: M.pants, shin: M.leather, boot: M.boot, boot3: [0.33, 0.12, 0.13] });
  const up = upperBody(g, k.ph, hipY, -0.07 + k.n(0, 0.1, -0.02), 0.06); up.rotation.y += -0.5 + k.n(0, -0.08, 0.02); up.updateMatrixWorld(true);
  const lift = breath * 0.008;
  // 마른 몸통 · 허리띠와 총알 띠 · 다리 옆 가죽 자락
  up.add(mesh(hull([[oval(8, 0.12, 0.155), -0.08], [oval(8, 0.115, 0.145), 0.12], [oval(8, 0.145, 0.2), 0.46 + lift], [oval(8, 0.08, 0.12), 0.58 + lift]]), M.sand));
  up.add(mesh(hull([[oval(8, 0.135, 0.17), -0.02], [oval(8, 0.135, 0.17), 0.05]]), M.leather));
  up.add(mesh(facePlate([[-0.05, -0.03], [0.05, -0.03], [0.05, 0.04], [-0.05, 0.04]], 0.03, 0.006), M.brass, 0.14, 0.015));
  const band = new THREE.Group(); band.position.set(0, 0.26, 0); band.rotation.x = 0.72; up.add(band);
  band.add(mesh(new THREE.TorusGeometry(0.2, 0.022, 4, 14).rotateX(Math.PI / 2).scale(0.86, 1, 1.08), M.leather));
  for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; band.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.075, 5), M.brass, Math.cos(a) * 0.19, 0, Math.sin(a) * 0.235)); }
  for (const s of [-1, 1]) { const t = mesh(prism([[-0.1, 0], [0.08, 0], [0.05, -0.44], [-0.15, -0.5]], 0.03, 0.008), M.sand2, 0, 0, s * 0.165); t.rotation.set(s * 0.12, 0, -0.06 - 0.09 * s * sway); up.add(t); }
  // 줄무늬 망토: 왼어깨(−z)를 덮고 앞뒤로 비스듬히 흘러내린다. 색 띠를 층으로 쌓았다
  const pon = new THREE.Group(); pon.position.set(0, 0.6 + lift, -0.03); pon.rotation.set(-0.1 - 0.03 * sway, 0, 0.02 + 0.05 * sway - k.on * 0.06); up.add(pon);
  const ring = (r: number, y: number): [P2[], number] => [Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a); return [c * (0.09 + r * 0.6), s * (0.12 + r * (s < 0 ? 1.05 : 0.5)) - r * 0.18] as P2; }), y];
  const LAYERS: Array<[number, number, number, number, THREE.Material]> = [[0, 0.02, 0.13, -0.07, M.poncho], [0.13, -0.07, 0.18, -0.13, M.stripe], [0.18, -0.13, 0.25, -0.25, M.poncho], [0.25, -0.25, 0.27, -0.29, M.stripe2], [0.27, -0.29, 0.29, -0.34, M.stripe], [0.29, -0.34, 0.33, -0.48, M.poncho]];
  for (const [r0, y0, r1, y1, mt] of LAYERS) pon.add(mesh(hull([ring(r1, y1), ring(r0, y0)]), mt));
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.12 + i * 0.127); pon.add(mesh(new THREE.ConeGeometry(0.02, 0.1, 4).rotateX(Math.PI), M.stripe, Math.cos(a) * 0.28, -0.52, Math.sin(a) * 0.45 - 0.06)); }
  // 목에 감은 천 · 머리 (드러난 얼굴) · 뒤로 넘긴 머리칼과 길게 땋은 한 가닥
  up.add(mesh(hull([[oval(8, 0.12, 0.13), 0.57], [oval(8, 0.13, 0.135), 0.64], [oval(8, 0.09, 0.095), 0.69]]), M.stripe2));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.1, 0.13, 0.095), M.skin, 0.04, 0.79 + lift));
  face(up, M.skin, M.boot, 0.04, 0.79 + lift, 0.1, 0.13, 0.095);
  up.add(mesh(new THREE.SphereGeometry(1, 10, 7, 0, TAU, 0, Math.PI * 0.56).scale(0.116, 0.13, 0.112), M.hair, 0.012, 0.825 + lift));
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.07, 0.085, 0.075), M.hair, -0.09, 0.8 + lift));
  let p = V(-0.13, 0.78 + lift, 0.02);
  for (let i = 0; i < 7; i++) { const q = V(-0.19 - Math.sin(i * 0.5) * 0.035 - 0.02 * Math.abs(sway), 0.71 - i * 0.092, 0.03 + sway * 0.022 * i); tube(up, p, q, 0.042 - i * 0.0035, 0.034 - i * 0.0035, i === 6 ? M.brass : M.hair, 6); p = q; }
  // 오른눈의 외알 조준경 (금빛) 과 가죽 띠
  up.add(mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.085, 8).rotateZ(-Math.PI / 2), M.dark, 0.15, 0.808 + lift, 0.043));
  up.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8).rotateZ(-Math.PI / 2), M.gold, 0.197, 0.808 + lift, 0.043));
  up.add(mesh(new THREE.TorusGeometry(0.108, 0.011, 4, 14).rotateX(Math.PI / 2), M.leather, 0.02, 0.815 + lift));
  up.updateMatrixWorld(true);
  // 장총: 걸을 땐 가슴 앞에 비스듬히, 쏠 땐 어깨에 대고 수평. 쏘는 순간 총구가 크게 들리고 뒤로 밀린다
  const walk = k.ph >= 0 && k.ph < 1 ? 1 : 0;
  const at = k.v(V(0.2, 1.36 + bob - walk * 0.02, 0.13), V(0.08, 1.62, 0.15), V(0.2, 1.555, 0.15), V(0.17, 1.58, 0.15));
  const gun = rifle(M, 1.5, 1); gun.position.copy(at); gun.rotation.set(0, k.n(0.2, 0.0, 0.0), k.n(0.36 + walk * 0.12 + breath * 0.012, 0.3, 0.0, 0.1)); g.add(gun); gun.updateMatrixWorld(true);
  arm(g, w2(up, 0.02, 0.5 + lift, 0.2), gun.localToWorld(V(0.0, -0.06, 0.01)), 0.3, 0.29, V(-0.5, -0.9, 0.9), 0.05, M.sand, M.leather, M.boot, 0.05);
  arm(g, w2(up, 0.02, 0.5 + lift, -0.19), gun.localToWorld(V(0.56, -0.04, -0.01)), 0.33, 0.34, V(-0.1, -1, -0.7), 0.05, M.sand, M.sand2, M.skin, 0.047);
  return g;
}

/* ─────────────── 올가미꾼 ─────────────── */
function roper(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph);
  const bob = bobOf(k.ph, 0.035), hipY = 0.82 + bob, sway = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : 0;
  legs(g, k.ph, { hipY, hipZ: 0.13, footZ: 0.18, L1: 0.41, L2: 0.4, w: 0.09, stride: 0.62, duty: 0.6, lift: 0.13, split: k.on * (0.08 + 0.1 * k.lunge), thigh: M.sand2, shin: M.leather, boot: M.boot, knee: M.rust, boot3: [0.3, 0.14, 0.13] });
  const up = upperBody(g, k.ph, hipY, -0.1 - k.lunge * 0.14, 0.09); up.rotation.y += k.n(0, 0.4, -0.3);
  up.add(mesh(hull([[oval(9, 0.17, 0.2), -0.08], [oval(9, 0.2, 0.235, 1.1), 0.14], [oval(9, 0.19, 0.25), 0.42], [oval(9, 0.1, 0.14), 0.58]]), M.pants));
  up.add(mesh(hull([[oval(9, 0.2, 0.235), 0], [oval(9, 0.205, 0.24), 0.08]]), M.leather));
  // 어깨에서 허리로 감은 굵은 밧줄 똬리 (세 겹)
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.318 - i * 0.01, 0.04, 6, 18).scale(1, 1.08, 1), M.rope, 0.0, 0.28 + i * 0.012, -0.03); t.rotation.set(0.85, Math.PI / 2 + 0.06 * (i - 1), 0); t.position.x = (i - 1) * 0.055; up.add(t); }
  // 둥근 머리 · 이마 띠 · 수염 · 목도리 자락
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.115, 0.125, 0.11), M.skin2, 0.04, 0.72));
  face(up, M.skin2, M.boot, 0.04, 0.72, 0.115, 0.125, 0.11);
  up.add(mesh(hull([[oval(9, 0.12, 0.115), 0.745], [oval(9, 0.123, 0.118), 0.785]]), M.poncho, 0.03));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI / 2).scale(0.118, 0.075, 0.113), M.stripe2, 0.03, 0.78));
  up.add(mesh(prism([[0, 0.05], [0.08, 0.03], [0.05, -0.1], [-0.01, -0.06]], 0.13, 0.015), M.stripe2, 0.1, 0.63));
  up.add(mesh(new THREE.TorusGeometry(0.115, 0.04, 5, 10).rotateX(Math.PI / 2), M.poncho, 0.01, 0.57));
  const tail = mesh(prism([[0, 0], [0.09, 0], [0.03, -0.36], [-0.08, -0.32]], 0.1, 0.01), M.poncho, -0.17, 0.58, 0.08); tail.rotation.z = -0.3 - 0.1 * Math.abs(sway) - 0.2 * k.on; up.add(tail);
  up.updateMatrixWorld(true);
  // 오른손의 올가미 고리: 평소 옆에 늘어뜨리고, 머리 위로 돌린 뒤 앞으로 던진다
  const R = k.v(V(0.24, 0.92 + bob, 0.34), V(-0.08, 1.7, 0.34), V(0.6, 1.16, 0.06), V(0.3, 1.72, 0.2));
  arm(g, w2(up, 0, 0.47, 0.24), R, 0.28, 0.29, V(-0.4, -0.5, 1), 0.075, M.sand, M.leather, M.skin2, 0.065);
  arm(g, w2(up, 0, 0.47, -0.24), k.v(V(0.2, 0.9 + bob, -0.28), V(0.34, 1.12, -0.2), V(0.04, 0.98, -0.34)), 0.28, 0.28, V(-0.4, -1, -0.8), 0.075, M.sand, M.leather, M.skin2, 0.065);
  const c = k.v(V(0.3, 0.62 + bob, 0.42), V(-0.2, 1.96, 0.1), V(1.5, 0.62, 0), V(0.62, 1.92, 0.02));
  const lp = mesh(new THREE.TorusGeometry(1, 0.055, 5, 18), M.rope, c.x, c.y, c.z); const sz = k.n(0.2, 0.46, 0.36, 0.5); lp.scale.setScalar(sz);
  lp.rotation.set(k.n(0.2, Math.PI / 2, Math.PI / 2), k.n(0.35, 0.22, 0.1), 0); g.add(lp);
  const mid = R.clone().lerp(c, 0.45); mid.y += k.n(-0.04, 0.02, 0.04); tube(g, R, mid, 0.018, 0.018, M.rope, 5); tube(g, mid, c.clone().add(V(k.n(0, 0, -sz), k.n(sz * 0.95, 0, 0.02), 0)), 0.018, 0.018, M.rope, 5);
  return g;
}

/* ─────────────── 엄호 사수 ─────────────── */
function cover(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph);
  const bob = bobOf(k.ph, 0.03), hipY = 0.84 + bob - k.on * 0.05;
  legs(g, k.ph, { hipY, hipZ: 0.1, footZ: 0.14, L1: 0.42, L2: 0.41, w: 0.07, stride: 0.62, duty: 0.6, lift: 0.13, split: 0.03 + k.on * 0.14, thigh: M.pants, shin: M.sand2, boot: M.boot, knee: M.iron, boot3: [0.28, 0.11, 0.11] });
  const up = upperBody(g, k.ph, hipY, -0.14 + k.n(0, 0.1, 0), 0.06); up.rotation.y -= 0.35; up.updateMatrixWorld(true);
  up.add(mesh(hull([[oval(8, 0.12, 0.15), -0.06], [oval(8, 0.12, 0.15), 0.14], [oval(8, 0.14, 0.195), 0.42], [oval(8, 0.08, 0.11), 0.53]]), M.sand2));
  // 가죽 조끼 · 가슴 탄창 셋 · 등에 접은 삼각대
  up.add(mesh(hull([[oval(8, 0.135, 0.165), 0.05], [oval(8, 0.155, 0.21), 0.38], [oval(8, 0.11, 0.15), 0.5]]), M.leather));
  for (const z of [-0.09, 0, 0.09]) up.add(mesh(box(0.05, 0.11, 0.065), M.dark, 0.155, 0.22, z));
  for (const s of [-1, 0, 1]) tube(up, V(-0.19, 0.62, s * 0.03), V(-0.22 - Math.abs(s) * 0.02, -0.12, s * 0.1), 0.02, 0.016, M.iron, 5);
  up.add(mesh(box(0.06, 0.08, 0.12), M.brass, -0.19, 0.56));
  // 머리: 납작한 가죽 귀덮개 모자 + 이마에 올린 큰 고글 + 얼굴 가린 목천
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.098, 0.115, 0.092), M.skin2, 0.035, 0.67));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 6, 0, TAU, 0, Math.PI * 0.55).scale(0.115, 0.11, 0.11), M.leather, 0.015, 0.69));
  for (const s of [-1, 1]) { up.add(mesh(prism([[-0.05, 0], [0.04, 0], [0.02, -0.13], [-0.04, -0.12]], 0.02, 0.005), M.leather, 0.01, 0.69, s * 0.1)); up.add(lit(new THREE.CylinderGeometry(0.033, 0.036, 0.04, 8).rotateZ(-Math.PI / 2), M.lamp, 0.125, 0.725, s * 0.042)); }
  up.add(mesh(hull([[oval(8, 0.125, 0.13), 0.52], [oval(8, 0.13, 0.125), 0.6], [oval(8, 0.1, 0.095), 0.65]]), M.poncho));
  up.updateMatrixWorld(true);
  const at = k.v(V(0.17, 1.03 + bob, 0.12), V(0.06, 1.26, 0.13), V(0.16, 1.21, 0.13));
  const gun = rifle(M, 0.86, 0.84); gun.position.copy(at); gun.rotation.set(0, k.n(0.28, 0, 0), k.n(0.12, 0.22, 0)); g.add(gun); gun.updateMatrixWorld(true);
  arm(g, w2(up, 0.02, 0.43, 0.18), gun.localToWorld(V(0, -0.05, 0.01)), 0.25, 0.25, V(-0.5, -0.9, 0.9), 0.052, M.sand2, M.leather, M.boot, 0.05);
  arm(g, w2(up, 0.02, 0.43, -0.18), gun.localToWorld(V(0.44, -0.03, -0.01)), 0.27, 0.28, V(-0.1, -1, -0.7), 0.052, M.sand2, M.leather, M.boot, 0.05);
  return g;
}

/* ─────────────── 외바퀴 추격수 ─────────────── */
function wheel(ph: number): THREE.Group {
  const root = new THREE.Group(), M = mats(), k = strikeOf(ph);
  const g = new THREE.Group(); g.rotation.z = k.n(-0.05, 0.2, -0.03); g.position.x = k.n(0.04, -0.2, 0); root.add(g);
  const R = 0.78, roll = ph >= 0 && ph < 1 ? -ph * TAU / 6 : 0;
  // 큰 바퀴: 타이어 · 안쪽 쇠 테 둘 · 바깥 돌기 열둘 (여섯 가운데 하나씩 놋쇠)
  const w = new THREE.Group(); w.position.y = R + 0.05; g.add(w);
  w.add(mesh(new THREE.TorusGeometry(R, 0.1, 7, 26).scale(1, 1, 1.35), M.boot));
  for (const s of [-1, 1]) w.add(mesh(new THREE.TorusGeometry(R - 0.1, 0.028, 5, 26), M.brass, 0, 0, s * 0.11));
  const sp = new THREE.Group(); sp.rotation.z = roll; w.add(sp);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = mesh(box(0.05, 0.11, 0.25), i % 3 ? M.iron : M.rust, Math.cos(a) * (R + 0.09), Math.sin(a) * (R + 0.09)); b.rotation.z = a; sp.add(b); }
  // 바퀴 안쪽 틀: 기관 · 안장 · 앞 받침 (구르지 않는다)
  g.add(mesh(prism([[-0.42, 0.28], [-0.3, 0.2], [0.28, 0.2], [0.44, 0.34], [0.3, 0.44], [-0.36, 0.46]], 0.26, 0.02), M.iron));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 9).rotateX(Math.PI / 2), M.dark, -0.2, 0.42));
  for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8).rotateX(Math.PI / 2), M.brass, -0.2, 0.42, s * 0.22)); tube(g, V(-0.34, 0.4, s * 0.17), V(-0.86, 0.66, s * 0.24), 0.035, 0.05, M.rust, 6); }
  g.add(mesh(prism([[-0.3, 0], [-0.32, 0.12], [-0.2, 0.06], [0.1, 0.05], [0.12, 0]], 0.2, 0.02), M.leather, 0, 0.5));
  // 앞 포좌: 바퀴 양옆으로 뻗은 갈래 끝에 짧은 쌍열 산탄포와 등불
  const rec = k.n(0.03, -0.24, 0);
  for (const s of [-1, 1]) {
    strut(g, V(0.3, 0.36, s * 0.14), V(0.86, 0.6, s * 0.27), [[-0.05, -0.04], [0.05, -0.04], [0.05, 0.04], [-0.05, 0.04]], 0.05, M.rust, X);
    g.add(mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.62, 8).rotateZ(-Math.PI / 2), M.dark, 1.02 + rec, 0.66, s * 0.27));
    g.add(mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.07, 8).rotateZ(-Math.PI / 2), M.brass, 1.3 + rec, 0.66, s * 0.27));
    g.add(mesh(box(0.2, 0.16, 0.13), M.iron, 0.78 + rec * 0.4, 0.66, s * 0.27));
  }
  g.add(lit(new THREE.SphereGeometry(0.075, 8, 6), M.lamp, 0.9, 0.86, 0.27));
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.09, 8).rotateZ(Math.PI / 2), M.brass, 0.85, 0.86, 0.27));
  // 운전수: 바퀴 안에 웅크려 앉아 손잡이를 쥔다
  const up = new THREE.Group(); up.position.set(-0.14, 0.58, 0); up.rotation.z = -0.42 + k.n(0, 0.2, -0.04); g.add(up);
  up.add(mesh(hull([[oval(8, 0.11, 0.13), -0.02], [oval(8, 0.13, 0.17), 0.26], [oval(8, 0.07, 0.09), 0.37]]), M.poncho));
  up.add(mesh(hull([[oval(8, 0.137, 0.177), 0.19], [oval(8, 0.137, 0.177), 0.225]]), M.stripe));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.095, 0.105, 0.09), M.dark, 0.04, 0.49));
  up.add(lit(box(0.03, 0.04, 0.12), M.gold, 0.125, 0.5));
  const sc = mesh(prism([[0, 0], [-0.06, 0.05], [-0.42, 0.06], [-0.4, -0.05]], 0.07, 0.01), M.poncho, -0.04, 0.4); sc.rotation.z = 0.35 + (ph >= 0 && ph < 1 ? Math.sin(ph * TAU) * 0.12 : 0); up.add(sc);
  g.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const sh = g.worldToLocal(up.localToWorld(V(0.01, 0.28, s * 0.15)));
    arm(g, sh, V(0.34, 0.72, s * 0.17), 0.24, 0.24, V(-0.2, -1, s * 0.6), 0.045, M.poncho, M.leather, M.boot, 0.045);
    tube(g, V(0.3, 0.42, s * 0.12), V(0.35, 0.76, s * 0.18), 0.02, 0.02, M.iron, 5);
    arm(g, V(-0.12, 0.56, s * 0.1), V(0.2, 0.28, s * 0.19), 0.24, 0.25, V(1, 0.8, s * 0.4), 0.055, M.pants, M.boot, M.boot, 0.06);
  }
  return root;
}

/* ─────────────── 압송 수레 ─────────────── */
function wagon(ph: number): THREE.Group {
  const root = new THREE.Group(), M = mats(), k = strikeOf(ph);
  const g = new THREE.Group(); g.position.x = k.n(0, -0.035, 0); g.rotation.z = k.n(0, 0.015, 0); root.add(g);
  const roll = ph >= 0 && ph < 1 ? -ph * TAU / 3 : 0;
  g.add(mesh(prism([[-1.08, 0.36], [-1.12, 0.6], [1.02, 0.6], [1.1, 0.5], [0.98, 0.36]], 0.92, 0.03), M.dark));
  for (const s of [-1, 1]) for (const x of [-0.76, 0, 0.74]) {
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.17, 14).rotateX(Math.PI / 2), M.boot, x, 0.33, s * 0.6));
    g.add(mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.19, 10).rotateX(Math.PI / 2), M.rust, x, 0.33, s * 0.61));
    for (let i = 0; i < 3; i++) { const b = mesh(box(0.44, 0.05, 0.03), M.iron, x, 0.33, s * 0.715); b.rotation.z = (i / 3) * Math.PI + roll; g.add(b); }
    g.add(mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.08, 6).rotateX(Math.PI / 2), M.brass, x, 0.33, s * 0.74));
  }
  // 앞: 비스듬한 두꺼운 판 둘 + 붉은 천 줄무늬 · 못 · 가운데 등불
  g.add(mesh(prism([[1.02, 0.4], [1.22, 0.56], [1.0, 1.22], [0.72, 1.34], [0.66, 0.6]], 1.02, 0.035), M.rust));
  const pl = mesh(facePlate([[-0.5, -0.34], [0.5, -0.34], [0.42, 0.34], [-0.42, 0.34]], 0.06, 0.015), M.iron, 1.15, 0.9); pl.rotation.z = 0.32; g.add(pl);
  const bar = mesh(facePlate([[-0.44, -0.07], [0.44, -0.07], [0.44, 0.07], [-0.44, 0.07]], 0.05, 0.01), M.poncho, 1.185, 0.92); bar.rotation.z = 0.32; g.add(bar);
  for (const z of [-0.4, -0.2, 0.2, 0.4]) rivet(g, V(1.1, 1.13, z), 0.032, M.brass);
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.1, 10).rotateZ(-Math.PI / 2), M.brass, 1.2, 0.93)); g.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10).rotateZ(Math.PI / 2), M.lamp, 1.262, 0.93));
  // 쇠창살 우리: 모서리 기둥 · 촘촘한 창살 · 지붕 · 안의 어두운 벽
  g.add(mesh(box(1.5, 0.08, 0.96), M.iron, -0.26, 0.64)); g.add(mesh(box(1.58, 0.1, 1.04), M.rust, -0.26, 1.42));
  g.add(mesh(box(1.34, 0.68, 0.5), M.boot, -0.26, 1.02));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) g.add(mesh(new THREE.CylinderGeometry(i % 4 ? 0.022 : 0.045, i % 4 ? 0.022 : 0.045, 0.74, 6), i % 4 ? M.iron : M.dark, -0.98 + i * 0.18, 1.02, s * 0.45));
    g.add(mesh(box(1.46, 0.05, 0.04), M.iron, -0.26, 1.06, s * 0.46));
    // 지붕 옆으로 늘어진 줄무늬 천
    const cl = mesh(prism([[-0.34, 0], [0.34, 0], [0.3, -0.26], [0.1, -0.2], [-0.1, -0.27], [-0.3, -0.2]], 0.03, 0.008), M.poncho, -0.62, 1.4, s * 0.54); cl.rotation.x = s * -0.1; g.add(cl);
    g.add(mesh(box(0.68, 0.045, 0.04), M.stripe, -0.62, 1.32, s * 0.552));
  }
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 6), M.iron, -1.0, 1.02, -0.36 + i * 0.18));
  g.add(mesh(box(0.05, 0.16, 0.14), M.brass, -1.05, 1.04)); // 큰 자물쇠
  // 지붕의 여섯 총열 회전 기관총과 탄통
  const t = new THREE.Group(); t.position.set(0.16, 1.47, 0); g.add(t);
  t.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 12), M.dark, 0, 0.04)); t.add(mesh(prism([[-0.2, 0.08], [-0.24, 0.36], [0.14, 0.4], [0.22, 0.1]], 0.28, 0.02), M.iron));
  const bx = k.n(0, -0.09, 0), brl = new THREE.Group(); brl.position.set(0.2 + bx, 0.25, 0); brl.rotation.x = k.on ? k.n(0, 0.5, 2.09) : 0; t.add(brl);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; brl.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 6).rotateZ(-Math.PI / 2), M.silver, 0.39, Math.cos(a) * 0.08, Math.sin(a) * 0.08)); }
  for (const x of [0.2, 0.7]) brl.add(mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.05, 12).rotateZ(-Math.PI / 2), M.brass, x));
  t.add(mesh(box(0.24, 0.24, 0.2), M.poncho, -0.08, 0.2, 0.27)); t.add(mesh(facePlate([[-0.3, -0.1], [0.3, -0.1], [0.24, 0.24], [-0.24, 0.24]], 0.04, 0.01), M.rust, 0.3, 0.2, 0));
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ky_hero: hero, ky_roper: roper, ky_cover: cover, ky_wheel: wheel, ky_wagon: wagon };
