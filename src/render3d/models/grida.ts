/**
 * 그리다 부대 (서리족: 설산 꼭대기 마을의 산사람들). 다른 서리족과 한 집안(눈빛 흰 판금 · 흰 털 · 시린 하늘빛)이되,
 * 그리다 부대는 털이 깃에만 있고 몸은 매끈한 하얀 판금, 가슴·어깨에 푸른 표시등.
 *  - gd_infantry 산악 보병: 보통 체격. 둥근 흰 판금 흉갑과 어깨판, 털 깃, 얼굴 가리개 투구(푸른 눈띠), 오른손 얼음 도끼, 등에 작은 눈삽.
 *  - gd_slinger 서리 투석병: 보병보다 가는 체격. 흰 판금 대신 시린 남회색 천 저고리와 등 털 망토, 뾰족한 두건(판금은 왼 어깨에만).
 *    오른손을 머리 위로 높이 들어 가죽 끈에 매단 큰 얼음 덩이를 돌린다(도는 자리에 옅은 얼음 고리 → 위에서 보면 머리 위 고리). 허리에 얼음 덩이 주머니.
 *  - gd_giant 설산 거인: 크고 넓은 하얀 판금 거인. 팔다리를 따라 기계 보조 장비(검은 버팀대·관절 원통)가 붙었고, 등에 동력통 둘(푸른 창).
 *    털은 깃에만. 두 손으로 큰 망치를 든다.
 *  - 설산 거인은 세 명 한 조가 아니라 한 명을 크게 그린다 (보병 키의 약 1.7배, units3d HERO_FOOT).
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, tube } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

/** 하얀 판금 (살짝 금속) · 털 · 검은 쇠 · 얼음 */
const plate = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.35, flatShading: true }));
const fur = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
const iron = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0.75, flatShading: true }));
const ice = () => kitMat(new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x5fb8e8, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1, flatShading: true }));
const BLUE = 0x5fb8ff;

/* ─────────────── 산악 보병 ─────────────── */
function infantry(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph;
  const white = plate(0xeef3f8), white2 = plate(0xc9d5e0), pelt = fur(0xf2f2ee), dark = iron(0x2e3a48), cold = iron(0x6c7c8c), crys = ice();
  const glow = glowMat(BLUE, 2.6);
  const walk = ph >= 0 && ph < 1;
  const bob = bobOf(ph, 0.03), hipY = 0.88 + bob;
  legs(g, ph, { hipY, hipZ: 0.13, footZ: 0.15, L1: 0.44, L2: 0.42, w: 0.085, stride: 0.8, duty: 0.62, lift: 0.13, thigh: dark, shin: white, boot: white2, knee: white2, boot3: [0.3, 0.15, 0.16], split: k.on * (0.08 + 0.16 * k.lunge) });
  const up = upperBody(g, ph, hipY, k.n(-0.05, 0.1, -0.36)); up.rotation.y += k.n(0, -0.5, 0.45);
  // 허리 판금 치마 (앞뒤 둘)
  up.add(mesh(hull([[oval(8, 0.16, 0.2), 0.1], [oval(8, 0.22, 0.25, 1, 1.05), -0.16]]), white2));
  // 둥근 흰 흉갑 · 가슴 푸른 표시등 둘
  up.add(mesh(hull([[oval(9, 0.17, 0.2), 0.06], [oval(9, 0.22, 0.25, 1.15), 0.38], [oval(9, 0.18, 0.22), 0.58], [oval(9, 0.11, 0.14), 0.66]]), white));
  for (const s of [-1, 1]) up.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.05), glow, 0.235, 0.42, s * 0.08));
  up.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.42), dark, 0.01, 0.1, 0));                                                          // 허리띠
  // 털 깃 (털은 깃에만)
  up.add(mesh(new THREE.TorusGeometry(0.15, 0.075, 3, 10).rotateX(Math.PI / 2), pelt, 0, 0.66, 0));
  // 투구: 둥근 판금 + 얼굴 가리개 + 푸른 눈띠 + 위 볏
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.14, 0.15, 0.135), white, 0.0, 0.86, 0));
  up.add(mesh(prism([[0.0, 0.08], [0.13, 0.06], [0.16, -0.02], [0.12, -0.1], [0.0, -0.1]], 0.2, 0.015), white2, 0.04, 0.84, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.025, 0.18), glow, 0.17, 0.87, 0));
  up.add(mesh(new THREE.BoxGeometry(0.2, 0.04, 0.03), white2, -0.02, 1.0, 0));
  // 어깨판 둘 (작은 푸른 등)
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[oval(7, 0.12, 0.1), 0], [oval(7, 0.09, 0.08), 0.1]]), white, 0, 0.58, s * 0.25));
    up.add(lit(new THREE.BoxGeometry(0.04, 0.02, 0.02), glow, 0.08, 0.66, s * 0.27));
  }
  // 등: 작은 눈삽 (자루 + 넓적한 날)
  up.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 5).rotateZ(0.25), dark, -0.24, 0.45, -0.08));
  up.add(mesh(prism([[-0.1, 0.0], [0.1, 0.0], [0.12, -0.18], [-0.12, -0.18]], 0.02, 0.006).rotateY(Math.PI / 2), cold, -0.31, 0.14, -0.08));
  // 얼음 도끼: 오른손(+z)에 들고 걸으면 흔든다
  const sw = walk ? Math.sin(ph * TAU) * 0.25 : 0.1;
  const hy = 1.08 + bob * 0.6, hz = 0.28;
  const axe = new THREE.Group(); axe.position.copy(k.v(V(0.22, hy, hz), V(-0.12, 1.74, 0.36), V(0.52, 0.92, 0.08), V(0.4, 1.62, 0.26))); axe.rotation.z = k.n(-0.5 + sw, 0.75, -1.95); g.add(axe);   // 머리 위로 치켜들었다 내려찍는다
  axe.add(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.62, 5), dark, 0, 0.18, 0));
  axe.add(mesh(prism([[0.0, 0.05], [0.2, 0.08], [0.26, -0.02], [0.18, -0.1], [0.0, -0.04]], 0.03, 0.008), cold, 0.0, 0.46, 0));
  axe.add(mesh(new THREE.OctahedronGeometry(0.035, 0).scale(1, 2.4, 1), crys, -0.05, 0.5, 0));
  axe.add(lit(new THREE.BoxGeometry(0.03, 0.06, 0.035), glow, 0.0, 0.36, 0));
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.58, 0.25), axe.position.clone(), 0.28, 0.3, V(-0.3, -1, 0.6), 0.065, white, white2, pelt, 0.07);
  // 왼손: 걸을 때 앞뒤로 흔든다
  const ls = walk ? -Math.sin(ph * TAU) * 0.12 : 0;
  arm(g, w2(up, 0, 0.58, -0.25), k.v(V(0.06 + ls, 0.76 + bob, -0.3), V(0.36, 1.1, -0.26), V(-0.16, 0.9, -0.36)), 0.28, 0.3, V(-0.2, -1, -0.6), 0.065, white, white2, pelt, 0.07);
  return g;
}

/* ─────────────── 서리 투석병 ─────────────── */
function slinger(ph: number): THREE.Group {
  const g = new THREE.Group(); const k = strikeOf(ph); ph = k.ph;
  // 보병(흰 판금)과 한눈에 갈리게: 몸은 시린 남회색 천·털 망토, 흰 판금은 어깨 한쪽과 팔뚝에만
  const white = plate(0xe6edf4), cloth = fur(0x7f97ae), cloak = fur(0x5c7189), pelt = fur(0xf0efea), dark = iron(0x323e4c), rope = fur(0x6a5a48), crys = ice();
  const glow = glowMat(BLUE, 2.6), hot = glowMat(0xbfe8ff, 2.8);
  const trail = kitMat(new THREE.MeshStandardMaterial({ color: 0xd8f2ff, emissive: 0x8fd4ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.3 }));
  const walk = ph >= 0 && ph < 1;
  const bob = bobOf(ph, 0.035), hipY = 0.92 + bob;
  legs(g, ph, { hipY, hipZ: 0.09, footZ: 0.11, L1: 0.47, L2: 0.46, w: 0.058, stride: 0.75, duty: 0.58, lift: 0.16, thigh: cloth, shin: cloth, boot: pelt, boot3: [0.25, 0.1, 0.13], split: -k.on * 0.15 });
  const up = upperBody(g, ph, hipY, k.n(-0.12, 0.1, -0.36), 0.09); up.rotation.y += k.n(0, -0.45, 0.5);
  // 가는 몸통: 천 저고리 (보병보다 확실히 좁다) + 가죽 띠 + 허리 얼음 덩이 주머니
  up.add(mesh(hull([[oval(7, 0.1, 0.12), -0.12], [oval(7, 0.12, 0.14), 0.12]]), cloth));
  up.add(mesh(hull([[oval(8, 0.11, 0.13), 0.12], [oval(8, 0.14, 0.16, 1.1), 0.38], [oval(8, 0.12, 0.15), 0.56], [oval(8, 0.07, 0.09), 0.64]]), cloth));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.5, 0.05).rotateX(0.55), rope, 0.12, 0.36, 0));                                              // 가슴을 가로지르는 가죽 띠
  up.add(lit(new THREE.BoxGeometry(0.03, 0.04, 0.05), glow, 0.15, 0.42, -0.04));
  up.add(mesh(new THREE.BoxGeometry(0.16, 0.04, 0.3), dark, 0.0, 0.12, 0));                                                            // 허리띠
  up.add(mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.08, 0.08, 0.07), rope, 0.04, 0.04, -0.16));
  for (let i = 0; i < 3; i++) up.add(mesh(new THREE.OctahedronGeometry(0.03, 0), crys, 0.02 + i * 0.03, 0.12, -0.16 + (i - 1) * 0.03));
  // 등의 털 망토: 어깨에서 허리 아래까지 늘어진다 (뒤로 펄럭)
  const flap = walk ? Math.sin(ph * TAU * 2) * 0.03 : 0;
  up.add(mesh(hull([[[[-0.02, 0.18], [-0.12, 0.17], [-0.14, 0], [-0.12, -0.17], [-0.02, -0.18]], 0.6, 1], [[[-0.12, 0.2], [-0.24 - flap, 0.18], [-0.26 - flap, 0], [-0.24 - flap, -0.18], [-0.12, -0.2]], -0.1, 1]]), cloak));
  // 흰 판금은 왼 어깨에만 (작은 푸른 등)
  up.add(mesh(hull([[oval(7, 0.1, 0.09), 0], [oval(7, 0.07, 0.065), 0.09]]), white, 0, 0.56, -0.19));
  up.add(lit(new THREE.BoxGeometry(0.035, 0.02, 0.02), glow, 0.07, 0.62, -0.2));
  // 털 깃 + 뾰족한 두건 (꼭대기가 뒤로 처진다) + 얼굴 가리개 눈띠
  up.add(mesh(new THREE.TorusGeometry(0.11, 0.06, 3, 9).rotateX(Math.PI / 2), pelt, 0, 0.64, 0));
  up.add(mesh(hull([[oval(8, 0.13, 0.13), 0.64], [oval(8, 0.135, 0.135), 0.8], [oval(8, 0.09, 0.08, 0.8, 1.2), 0.94], [[[-0.14, 0.02], [-0.16, 0], [-0.14, -0.02]], 1.06]]), cloak, -0.02, 0, 0));
  up.add(mesh(prism([[0.0, 0.06], [0.1, 0.04], [0.12, -0.06], [0.0, -0.08]], 0.17, 0.012), dark, 0.03, 0.8, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.025, 0.14), glow, 0.14, 0.83, 0));
  // 오른손(+z)을 머리 위로 높이 들어 가죽 끈을 크게 돌린다: 끈 끝 얼음 덩이 + 도는 자리에 옅은 얼음 고리
  const spin = walk ? ph * TAU * 2 : 0.8;
  const hand = k.v(V(0.02, 2.02 + bob, 0.16), V(-0.3, 1.78, 0.34), V(0.68, 1.32, 0.02), V(0.12, 2.0, 0.2));
  const R = 0.62;
  const off = k.v(V(Math.cos(spin) * R, 0.06, Math.sin(spin) * R), V(-0.5, -0.32, 0.12), V(0.56, -0.16, -0.06), V(-0.08, 0.6, 0)), left = 1 - 0.97 * k.n(0, 0, 1, 0);   // 앞으로 뿌리는 순간 얼음 덩이가 떠난다
  const stone = hand.clone().add(off);
  tube(g, hand, stone, 0.01, 0.01, rope, 3);
  g.add(mesh(new THREE.IcosahedronGeometry(0.11 * left, 0), crys, stone.x, stone.y, stone.z));
  g.add(lit(new THREE.IcosahedronGeometry(0.06 * left, 0), hot, stone.x, stone.y, stone.z));
  g.add(lit(new THREE.TorusGeometry(R, 0.022, 3, 28).rotateX(Math.PI / 2).scale(1 - k.on * 0.98, 1 - k.on * 0.98, 1 - k.on * 0.98), trail, hand.x, hand.y + 0.06, hand.z));
  // 얼음 꼬리: 덩이 뒤로 작은 얼음 조각 셋 (도는 방향 반대쪽)
  for (let i = 1; i <= 3; i++) {
    const a = spin - i * 0.32, q = V(hand.x + Math.cos(a) * R, hand.y + 0.06, hand.z + Math.sin(a) * R).lerp(hand.clone().addScaledVector(off, 1 - i * 0.15), k.on);
    g.add(mesh(new THREE.OctahedronGeometry((0.045 - i * 0.009) * left, 0), crys, q.x, q.y, q.z));
  }
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.56, 0.17), hand, 0.32, 0.34, V(-0.2, 0.2, 1), 0.045, cloth, white, pelt, 0.05);
  // 왼손: 앞으로 뻗어 겨눈다
  arm(g, w2(up, 0, 0.56, -0.17), k.v(V(0.5, 1.4 + bob, -0.12), V(0.5, 1.6, -0.02), V(-0.02, 1.15, -0.36)), 0.3, 0.32, V(-0.2, -1, -0.6), 0.045, cloth, white, pelt, 0.05);
  return g;
}

/* ─────────────── 설산 거인 ─────────────── */
function giant(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph;
  const white = plate(0xf0f4f8), white2 = plate(0xc4d0dc), pelt = fur(0xf2f0ea), dark = iron(0x26303c), steel = iron(0x58687a), crys = ice();
  const glow = glowMat(BLUE, 2.8);
  const walk = ph >= 0 && ph < 1;
  const bob = bobOf(ph, 0.05), hipY = 1.3 + bob;
  // 굵고 짧은 걸음, 무릎에 보조 관절 원통
  legs(g, ph, { hipY, hipZ: 0.26, footZ: 0.3, L1: 0.66, L2: 0.62, w: 0.15, stride: 0.84, duty: 0.66, lift: 0.14, thigh: dark, shin: white, boot: white2, knee: steel, boot3: [0.46, 0.26, 0.24], split: k.on * (0.1 + 0.2 * k.lunge) });
  const up = upperBody(g, ph, hipY, k.n(-0.06, 0.16, -0.42), 0.05);
  // 허리 판금 · 큰 흉갑 · 가슴 표시등 셋
  up.add(mesh(hull([[oval(10, 0.3, 0.36), -0.24], [oval(10, 0.28, 0.34), 0.14]]), white2));
  up.add(mesh(hull([[oval(10, 0.3, 0.36), 0.12], [oval(10, 0.4, 0.46, 1.1), 0.6], [oval(10, 0.36, 0.44), 0.92], [oval(10, 0.2, 0.26), 1.04]]), white));
  for (let i = -1; i <= 1; i++) up.add(lit(new THREE.BoxGeometry(0.04, 0.07, 0.07), glow, 0.43, 0.66, i * 0.13));
  up.add(mesh(new THREE.BoxGeometry(0.4, 0.07, 0.74), dark, 0.0, 0.16, 0));
  // 털 깃 (털은 깃에만) · 작은 투구 머리 (가슴에 반쯤 묻혔다) · 푸른 눈띠
  up.add(mesh(new THREE.TorusGeometry(0.26, 0.11, 3, 12).rotateX(Math.PI / 2), pelt, 0, 1.04, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.2, 0.2, 0.19), white, 0.06, 1.2, 0));
  up.add(mesh(prism([[0.0, 0.1], [0.18, 0.08], [0.22, -0.02], [0.16, -0.12], [0.0, -0.12]], 0.28, 0.02), white2, 0.1, 1.17, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.035, 0.24), glow, 0.31, 1.21, 0));
  // 큰 어깨판 둘 + 보조 장비 (어깨 관절 원통)
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[oval(8, 0.22, 0.2), 0], [oval(8, 0.17, 0.15), 0.16]]), white, 0, 0.92, s * 0.48));
    up.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8).rotateX(Math.PI / 2), steel, 0, 0.88, s * 0.62));
    up.add(lit(new THREE.BoxGeometry(0.05, 0.03, 0.03), glow, 0.18, 1.04, s * 0.5));
  }
  // 등: 동력통 둘 (푸른 창) + 등뼈 버팀대
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8), steel, -0.42, 0.62, s * 0.17));
    up.add(lit(new THREE.CylinderGeometry(0.113, 0.113, 0.14, 8), glow, -0.42, 0.66, s * 0.17));
  }
  up.add(mesh(new THREE.BoxGeometry(0.06, 0.9, 0.08), dark, -0.36, 0.55, 0));
  // 다리 바깥 보조 버팀대 (엉덩이 → 발목 쪽, 다리를 따라)
  for (const s of [-1, 1]) tube(g, V(-0.06, hipY + 0.05, s * 0.4), V(0.0, 0.35, s * 0.4), 0.025, 0.025, dark, 4);
  // 큰 망치: 두 손으로 비스듬히 든다. 걸을 때 살짝 흔든다
  const sw = walk ? Math.sin(ph * TAU) * 0.08 : 0;
  const hy = 1.62 + bob * 0.7;
  
  const ham = new THREE.Group(); ham.position.copy(k.v(V(0.55, hy + 0.15, 0.06), V(0.12, 2.55, 0), V(1.02, 1.12, 0), V(0.72, 2.3, 0))); ham.rotation.set(0, 0, k.n(0.95 + sw, 1.15, -1.95, -0.35)); g.add(ham);   // 머리 뒤로 넘겼다가 땅까지 내려친다
  // 두 손은 자루를 따라간다
  const hold = (y: number, z: number, rest: THREE.Vector3) => V(-Math.sin(ham.rotation.z) * y, Math.cos(ham.rotation.z) * y, z).add(ham.position).lerp(rest, 1 - k.on);
  const R = hold(-0.3, 0.1, V(0.5, hy, 0.24)), L = hold(0.1, -0.1, V(0.6, hy + 0.3, -0.12));
  ham.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.5, 6), dark, 0, 0.1, 0));
  ham.add(mesh(new THREE.BoxGeometry(0.46, 0.3, 0.3), white2, 0, 0.88, 0));
  ham.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.32), steel, 0, 0.88, 0));
  ham.add(lit(new THREE.BoxGeometry(0.05, 0.1, 0.31), glow, 0.0, 0.88, 0));
  ham.add(mesh(new THREE.OctahedronGeometry(0.07, 0).scale(1, 1.8, 1), crys, 0.26, 0.88, 0));
  up.updateMatrixWorld(true);
  const eR = arm(g, w2(up, 0, 0.88, 0.5), R, 0.5, 0.5, V(-0.4, -1, 0.6), 0.12, white, white2, white2, 0.13);
  const eL = arm(g, w2(up, 0, 0.88, -0.5), L, 0.52, 0.52, V(-0.4, -1, -0.6), 0.12, white, white2, white2, 0.13);
  // 팔꿈치 보조 관절 원통
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8).rotateX(Math.PI / 2), steel, eR.x, eR.y, eR.z));
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8).rotateX(Math.PI / 2), steel, eL.x, eL.y, eL.z));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  gd_infantry: infantry,
  gd_slinger: slinger,
  gd_giant: giant,
};
