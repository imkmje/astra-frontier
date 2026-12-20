/**
 * 서리족 보병 셋 다시 지음 (보레아 · 스카디 · 마렌). 같은 서리 집안: 눈빛 외투 · 흰 털 · 얼음 결정 장갑 · 시린 하늘빛.
 * 그러나 몸은 서로 다르다.
 *  - bor_rifle 서리 소총병 (보레아): 단단한 보통 체격. 무릎까지 내려오는 두꺼운 외투 자락, 털 두른 두건과 고글·숨 가리개,
 *    오른 어깨에 얼음 결정 다발 어깨판, 등에 세운 냉각통 둘(빛 창), 총구에 얼음 결정이 맺힌 냉각 소총(방열판 셋).
 *  - ska_hunter 설원 추적자 (스카디): 호리호리하고 다리가 길다. 앞으로 깊이 숙여 크게 내딛는 사냥꾼 걸음.
 *    늑대 머리 가죽(주둥이·귀)을 뒤집어쓰고 등 뒤로 가죽 꼬리가 늘어진다. 낮게 든 쇠뇌(얼음 화살), 등에 비스듬한 화살통.
 *  - mar_diver 물결 잠수병 (마렌): 작달막하고 동그랗다. 큰 둥근 잠수 투구(앞 둥근 창), 둥근 흰 흉갑과 납 추 허리띠,
 *    등에 공기통 둘과 투구로 가는 호스, 넓적한 오리발 장화로 뒤뚱 걷는다. 위에 물통을 얹은 물총 소총.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, strut, tube } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

const snow = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0.15, flatShading: true }));
const fur = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
const metal = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4, metalness: 0.7, flatShading: true }));
/** 얼음 결정: 맑은 하늘빛, 속에서 살짝 빛난다 */
const ice = () => kitMat(new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x5fb8e8, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1, flatShading: true }));
/** 결정 하나: 길쭉한 팔면체 (p 자리, 방향 dir) */
function crystal(g: THREE.Object3D, p: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, m: THREE.Material): void {
  const o = mesh(new THREE.OctahedronGeometry(1, 0).scale(r, len / 2, r), m, p.x, p.y, p.z);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); o.position.addScaledVector(dir.clone().normalize(), len * 0.4); g.add(o);
}

/* ─────────────── 서리 소총병 ─────────────── */
function rifle(ph: number): THREE.Group {
  const g = new THREE.Group();
  const coat = snow(0xc8d4de), coat2 = snow(0xa9b8c6), pelt = fur(0xe8ecef), dark = snow(0x3e4c5a), cold = metal(0x5a6a7a), crys = ice();
  const glow = glowMat(0x9fd8ff, 2.6);
  const bob = bobOf(ph, 0.03), hipY = 0.88 + bob;
  legs(g, ph, { hipY, hipZ: 0.13, footZ: 0.15, L1: 0.44, L2: 0.42, w: 0.085, stride: 0.6, duty: 0.62, lift: 0.13, thigh: dark, shin: coat2, boot: pelt, boot3: [0.3, 0.15, 0.16] });
  const up = upperBody(g, ph, hipY, -0.06);
  // 외투: 허리에서 무릎 위까지 퍼지는 자락 (뒤가 조금 더 길다) + 아랫단 털
  up.add(mesh(hull([[oval(8, 0.16, 0.2), 0.12], [oval(8, 0.24, 0.27, 1, 1.1), -0.2], [oval(8, 0.27, 0.29, 1, 1.15), -0.36]]), coat));
  up.add(mesh(new THREE.TorusGeometry(1, 0.05, 3, 10).rotateX(Math.PI / 2).scale(0.27, 1, 0.29), pelt, -0.01, -0.36, 0));
  // 가슴: 두툼한 외투 몸통, 가운데 여밈 띠
  up.add(mesh(hull([[oval(8, 0.16, 0.2), 0.08], [oval(8, 0.19, 0.24, 1.1), 0.4], [oval(8, 0.16, 0.22), 0.6], [oval(8, 0.1, 0.14), 0.68]]), coat));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.5, 0.05), dark, 0.2, 0.3, 0));
  up.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.42), dark, 0.01, 0.1, 0));                                                    // 허리띠
  // 털 깃 · 두건 머리 · 고글 · 숨 가리개
  up.add(mesh(new THREE.TorusGeometry(0.15, 0.07, 3, 9).rotateX(Math.PI / 2), pelt, 0, 0.68, 0));
  up.add(mesh(hull([[oval(7, 0.15, 0.15), 0.7], [oval(7, 0.16, 0.16), 0.86], [oval(7, 0.1, 0.11, 0.8, 1.2), 1.0]]), coat2, -0.02, 0, 0));
  up.add(mesh(new THREE.TorusGeometry(0.11, 0.045, 3, 8).rotateY(Math.PI / 2), pelt, 0.12, 0.86, 0));                          // 두건 앞 털 테
  up.add(lit(new THREE.BoxGeometry(0.04, 0.05, 0.17), glow, 0.14, 0.89, 0));
  up.add(mesh(new THREE.BoxGeometry(0.06, 0.07, 0.1), dark, 0.13, 0.79, 0));
  // 오른 어깨 (총 쪽 z+): 얼음 결정 다발 어깨판 · 왼 어깨: 털 덧댐
  up.add(mesh(hull([[oval(6, 0.12, 0.1), 0], [oval(6, 0.1, 0.08), 0.08]]), cold, 0, 0.6, 0.25));
  crystal(up, V(0.02, 0.66, 0.28), V(0.1, 1, 0.5), 0.26, 0.05, crys);
  crystal(up, V(-0.06, 0.66, 0.26), V(-0.3, 1, 0.4), 0.2, 0.04, crys);
  crystal(up, V(0.06, 0.64, 0.32), V(0.4, 0.6, 1), 0.18, 0.04, crys);
  up.add(mesh(hull([[oval(6, 0.12, 0.1), 0], [oval(6, 0.08, 0.07), 0.1]]), pelt, 0, 0.6, -0.25));
  // 등: 세운 냉각통 둘 + 빛 창 + 위 마개
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.44, 7), cold, -0.27, 0.4, s * 0.1));
    up.add(lit(new THREE.CylinderGeometry(0.078, 0.078, 0.12, 7), glow, -0.27, 0.42, s * 0.1));
    up.add(mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.06, 6), dark, -0.27, 0.65, s * 0.1));
  }
  // 냉각 소총
  const gy = 1.24 + bob * 0.6, gz = 0.1;
  const gun = new THREE.Group(); gun.position.set(0.1, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.3, -0.07], [-0.28, 0.03], [-0.08, 0.06], [0.42, 0.06], [0.48, 0.0], [0.42, -0.06], [0.02, -0.06]], 0.1, 0.015), dark));
  gun.add(mesh(prism([[0.06, -0.05], [0.14, -0.05], [0.1, -0.2], [0.03, -0.2]], 0.06, 0.01), dark));
  gun.add(mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 6).rotateZ(-Math.PI / 2), cold, 0.62, 0.01, 0));
  for (let i = 0; i < 3; i++) gun.add(mesh(new THREE.BoxGeometry(0.025, 0.1, 0.1), cold, 0.5 + i * 0.07, 0.01, 0));               // 방열판
  gun.add(lit(new THREE.BoxGeometry(0.3, 0.02, 0.105), glow, 0.18, 0.02, 0));
  crystal(gun, V(0.78, 0.01, 0), V(1, 0.15, 0), 0.2, 0.05, crys);                                                                // 총구 결정
  crystal(gun, V(0.76, 0.03, 0.02), V(0.6, 1, 0.4), 0.12, 0.03, crys);
  tube(g, w2(up, -0.27, 0.56, 0.1), V(0.02, gy - 0.02, gz + 0.04), 0.018, 0.018, dark, 4);                                    // 냉각 호스
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.58, 0.25), V(0.04, gy - 0.07, gz), 0.28, 0.3, V(-0.3, -1, 0.6), 0.065, coat, coat2, pelt, 0.07);
  arm(g, w2(up, 0, 0.58, -0.25), V(0.4, gy - 0.06, gz - 0.02), 0.3, 0.32, V(-0.2, -1, -0.6), 0.065, coat, coat2, pelt, 0.07);
  return g;
}

/* ─────────────── 설원 추적자 ─────────────── */
function hunter(ph: number): THREE.Group {
  const g = new THREE.Group();
  const camo = snow(0xe4eaef), camo2 = snow(0xc4ced8), pelt = fur(0x6e767e), pelt2 = fur(0xb4bcc4), dark = snow(0x343e4a), bone = fur(0xe9e2d2), crys = ice();
  const glow = glowMat(0xe6f6ff, 2.8);
  const bob = bobOf(ph, 0.04), hipY = 0.96 + bob;
  // 긴 다리, 크게 내딛는 사냥꾼 걸음
  legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.12, L1: 0.5, L2: 0.5, w: 0.06, stride: 0.95, duty: 0.55, lift: 0.2, thigh: camo2, shin: camo, boot: pelt, boot3: [0.27, 0.1, 0.12], footX: 0.08 });
  const up = upperBody(g, ph, hipY, -0.36, 0.1);
  // 가는 몸통 · 허리 띠 주머니
  up.add(mesh(hull([[oval(6, 0.1, 0.13), -0.06], [oval(6, 0.1, 0.14), 0.1]]), dark));
  up.add(mesh(hull([[oval(8, 0.1, 0.13), 0.1], [oval(8, 0.14, 0.17, 1.1), 0.4], [oval(8, 0.12, 0.16), 0.58], [oval(8, 0.07, 0.1), 0.66]]), camo));
  for (const s of [-1, 1]) up.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), camo2, 0.05, 0.04, s * 0.15));
  // 늑대 가죽: 머리를 덮은 늑대 머리 (주둥이가 이마 위로 앞을 본다) + 귀 둘
  up.add(mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.11, 0.12, 0.1), camo2, 0.04, 0.8, 0));
  up.add(mesh(hull([
    [[[0.12, 0.12], [-0.1, 0.14], [-0.16, 0], [-0.1, -0.14], [0.12, -0.12]], 0.78],
    [[[0.14, 0.12], [-0.1, 0.13], [-0.15, 0], [-0.1, -0.13], [0.14, -0.12]], 0.94],
    [[[0.06, 0.08], [-0.08, 0.08], [-0.08, -0.08], [0.06, -0.08]], 1.02],
  ]), pelt));
  up.add(mesh(hull([[[[0.12, 0.07], [0.12, -0.07], [0, -0.08], [0, 0.08]], 0.92], [[[0.3, 0.035], [0.3, -0.035], [0.1, -0.06], [0.1, 0.06]], 0.97], [[[0.08, 0.05], [0.08, -0.05]], 1.03]]), pelt, 0.02, 0, 0)); // 주둥이
  up.add(lit(new THREE.BoxGeometry(0.03, 0.025, 0.15), glow, 0.15, 0.98, 0));                                                // 늑대 눈 (빛)
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.05, 0.13, 4), pelt2, -0.03, 1.06, s * 0.08); e.rotation.set(s * 0.25, 0, 0.25); up.add(e); }
  // 등 뒤로 늘어진 가죽: 어깨를 덮고 뒤로 꼬리처럼 끌린다 (윤곽판)
  up.add(mesh(hull([[[[0.04, 0.2], [-0.12, 0.2], [-0.16, 0], [-0.12, -0.2], [0.04, -0.2]], 0.66], [[[-0.06, 0.18], [-0.2, 0.12], [-0.2, -0.12], [-0.06, -0.18]], 0.2]]), pelt));
  const tail = mesh(prism([[0, 0.05], [-0.14, 0.03], [-0.36, -0.02], [-0.42, -0.07], [-0.3, -0.07], [-0.08, -0.05], [0, -0.04]], 0.08, 0.02), pelt, -0.16, 0.2, 0);
  tail.rotation.z = (ph >= 0 && ph < 1 ? Math.sin(ph * TAU * 2) * 0.12 : 0) + 0.35; up.add(tail);
  // 비스듬한 화살통 + 얼음 화살 끝 셋
  const q = new THREE.Group(); q.position.set(-0.2, 0.45, -0.06); q.rotation.set(0.5, 0, 0.3); up.add(q);
  q.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.4, 6), dark));
  for (let i = 0; i < 3; i++) q.add(lit(new THREE.OctahedronGeometry(0.03, 0).scale(1, 2.2, 1), glow, (i - 1) * 0.03, 0.26, (i % 2) * 0.03));
  // 쇠뇌: 낮게 들고 앞으로 겨눈다. 몸대 · 활 팔 둘(앞으로 굽음) · 시위 · 얼음 화살
  const gy = 1.18 + bob * 0.6, gz = 0.05;
  const cb = new THREE.Group(); cb.position.set(0.36, gy, gz); g.add(cb);
  cb.add(mesh(prism([[-0.34, -0.06], [-0.32, 0.02], [0.56, 0.03], [0.58, -0.02], [0.0, -0.04]], 0.07, 0.012), dark));
  cb.add(mesh(prism([[0.0, -0.03], [0.08, -0.03], [0.05, -0.17], [-0.02, -0.17]], 0.05, 0.01), bone));
  for (const s of [-1, 1]) strut(cb, V(0.5, 0.0, s * 0.02), V(0.42, 0.0, s * 0.34), [[0, -0.02], [0, 0.025], [0.6, 0.02], [1, 0.012], [1, -0.012], [0.6, -0.02]], 0.035, bone, V(0, 1, 0), 0.006);
  for (const s of [-1, 1]) tube(cb, V(0.42, 0.0, s * 0.34), V(0.16, 0.01, 0), 0.006, 0.006, glow, 3, true);
  crystal(cb, V(0.16, 0.04, 0), V(1, 0, 0), 0.56, 0.025, crys);
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.56, 0.2), V(0.33, gy - 0.1, gz + 0.02), 0.3, 0.32, V(-0.3, -1, 0.6), 0.045, camo, camo2, pelt, 0.055);
  arm(g, w2(up, 0, 0.56, -0.2), V(0.66, gy - 0.04, gz - 0.02), 0.3, 0.32, V(-0.2, -1, -0.6), 0.045, camo, camo2, pelt, 0.055);
  return g;
}

/* ─────────────── 물결 잠수병 ─────────────── */
function diver(ph: number): THREE.Group {
  const g = new THREE.Group();
  const shell = kitMat(new THREE.MeshStandardMaterial({ color: 0xe2eaf1, roughness: 0.3, metalness: 0.35, flatShading: true }));
  const suit = snow(0x2c3e52), trim = metal(0x8ea4b6), lead = metal(0x3a4450), fin = snow(0x1f5f80);
  const glow = glowMat(0x38c8ff, 2.8), hot = glowMat(0x9fe8ff, 3);
  const walk = ph >= 0 && ph < 1, sway = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.04), hipY = 0.68 + bob;
  // 짧고 굵은 다리, 넓적한 오리발 장화 (뒤뚱 걸음: 몸을 좌우로 흔든다)
  legs(g, ph, { hipY, hipZ: 0.15, footZ: 0.19, L1: 0.34, L2: 0.32, w: 0.1, stride: 0.48, duty: 0.62, lift: 0.1, thigh: suit, shin: shell, boot: fin, knee: trim, boot3: [0.42, 0.2, 0.09] });
  const up = upperBody(g, ph, hipY, -0.04, 0.05);
  up.rotation.x = sway * 0.09;
  // 동그란 흉갑 (작달막: 가슴 반폭 0.26, 몸통이 짧다) · 납 추 허리띠
  up.add(mesh(hull([[oval(8, 0.17, 0.21), -0.06], [oval(8, 0.2, 0.24), 0.08]]), suit));
  up.add(mesh(hull([[oval(10, 0.2, 0.24), 0.1], [oval(10, 0.25, 0.28, 1.05), 0.28], [oval(10, 0.23, 0.27), 0.46], [oval(10, 0.14, 0.18), 0.56]]), shell));
  up.add(mesh(new THREE.TorusGeometry(1, 0.04, 3, 10).rotateX(Math.PI / 2).scale(0.21, 1, 0.25), lead, 0, 0.08, 0));
  for (const a of [-0.9, -0.3, 0.3, 0.9]) up.add(mesh(new THREE.BoxGeometry(0.07, 0.08, 0.06), lead, Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.26));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.14), glow, 0.255, 0.32, 0));
  // 밀봉 깃 고리 + 큰 둥근 잠수 투구 (앞 둥근 창, 양옆 작은 창, 위 밸브)
  up.add(mesh(new THREE.TorusGeometry(0.17, 0.05, 4, 10).rotateX(Math.PI / 2), trim, 0, 0.58, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.25, 0.24, 0.25), shell, 0.01, 0.8, 0));
  up.add(mesh(new THREE.TorusGeometry(0.12, 0.025, 4, 10).rotateY(Math.PI / 2), trim, 0.24, 0.8, 0));
  up.add(lit(new THREE.CircleGeometry(0.11, 10).rotateY(Math.PI / 2), hot, 0.245, 0.8, 0));
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.TorusGeometry(0.06, 0.018, 3, 8), trim, 0.02, 0.8, s * 0.24));
    up.add(lit(new THREE.CircleGeometry(0.05, 8), glow, 0.02, 0.8, s * 0.245).rotateY(s > 0 ? 0 : Math.PI));
  }
  up.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.08, 6), trim, -0.04, 1.06, 0));
  // 등: 공기통 둘 (물빛 띠) + 투구로 가는 호스
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.CapsuleGeometry(0.085, 0.3, 2, 7), shell, -0.3, 0.32, s * 0.1));
    up.add(lit(new THREE.CylinderGeometry(0.088, 0.088, 0.05, 7), glow, -0.3, 0.36, s * 0.1));
    up.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 5), trim, -0.3, 0.57, s * 0.1));
    tube(up, V(-0.3, 0.6, s * 0.1), V(-0.18, 0.74, s * 0.2), 0.022, 0.022, suit, 4);
  }
  // 물총 소총: 위 물통 (물빛 창) · 굵은 총열 · 분사구
  const gy = 1.05 + bob * 0.7, gz = 0.06;
  const gun = new THREE.Group(); gun.position.set(0.18, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.22, -0.06], [-0.2, 0.04], [0.36, 0.05], [0.4, -0.05]], 0.1, 0.02), shell));
  gun.add(mesh(prism([[0.0, -0.05], [0.08, -0.05], [0.05, -0.17], [-0.02, -0.17]], 0.06, 0.01), suit));
  gun.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.26, 7).rotateZ(-Math.PI / 2), trim, 0.1, 0.11, 0));
  gun.add(lit(new THREE.CylinderGeometry(0.067, 0.067, 0.07, 7).rotateZ(-Math.PI / 2), glow, 0.1, 0.11, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.28, 6).rotateZ(-Math.PI / 2), suit, 0.52, 0, 0));
  gun.add(lit(new THREE.CylinderGeometry(0.02, 0.045, 0.08, 6).rotateZ(-Math.PI / 2), glow, 0.69, 0, 0));
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.46, 0.27), V(0.18, gy - 0.1, gz + 0.02), 0.24, 0.26, V(-0.2, -1, 0.8), 0.07, shell, suit, suit, 0.07);
  arm(g, w2(up, 0, 0.46, -0.27), V(0.44, gy - 0.05, gz - 0.02), 0.27, 0.28, V(-0.2, -1, -0.8), 0.07, shell, suit, suit, 0.07);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  bor_rifle: rifle,
  ska_hunter: hunter,
  mar_diver: diver,
};
