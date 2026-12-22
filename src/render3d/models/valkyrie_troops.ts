/**
 * 발키리-07 (궤도 강하대) 보병 셋 다시 지음: 밝은 회백 장갑 · 짙은 쇳빛 속옷 · 하늘빛.
 * 같은 몸을 돌려 쓰지 않고 체형·장비·자세로 갈린다.
 *  - v07_shockRifleman 충격 소총병: 보통 체격. 둥근 강하 투구(T자 눈창), 두툼한 어깨판, 등에 네모 강하 등짐(아래로 분사구 둘·안테나),
 *    총열 아래 충격 코일 셋을 감은 카빈을 어깨 높이로 든다.
 *  - v07_orbitalSniper 궤도 저격수: 호리호리하고 키가 크다. 두건 달린 망토가 등을 덮고, 몸보다 긴 레일 저격총(조준경·접은 양각대)을
 *    앞으로 숙인 채 겨눈다. 걸음이 낮고 조심스럽다.
 *  - v07_jumpAssaulter 점프 강습병: 어깨가 넓은 중장갑. 등에 큰 분사기 둘과 옆 날개판, 떠서 무릎을 접고 앞으로 기운다.
 *    볏 달린 각진 투구, 한 손 산탄총 · 한 손 빛 칼날.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { facePlate, hull, kitMat, lit, mesh, prism, strut, type P2 } from '../shapeKit';
import { TAU, V, X, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

function mats() {
  const m = (hex: number, r = 0.5, mt = 0.55, flat = false) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: flat }));
  return {
    plate: m(0xc2c7cc, 0.55, 0.45, true),
    plate2: m(0xa4abb3, 0.6, 0.45, true),
    suit: m(0x4e5964, 0.75, 0.3),
    dark: m(0x2c333b, 0.45, 0.7),
    trim: m(0x8a96a2, 0.4, 0.7),
    cloak: kitMat(new THREE.MeshStandardMaterial({ color: 0x66717a, roughness: 0.95, metalness: 0, flatShading: true })),
    glow: glowMat(0x4fd1e8, 2.6),
    hot: glowMat(0x9fefff, 3.2),
    fire: glowMat(0xffc46a, 3),
  };
}
type M = ReturnType<typeof mats>;

/** 강하 투구: 둥근 덮개 + 검은 얼굴판 + T자 눈창 */
function dropHelmet(up: THREE.Object3D, M: M, x: number, y: number, r: number): void {
  up.add(mesh(new THREE.SphereGeometry(1, 9, 6).scale(r * 1.05, r, r * 0.95), M.plate, x, y, 0));
  up.add(mesh(hull([[oval(6, r * 0.5, r * 0.62), -r * 0.55], [oval(6, r * 0.45, r * 0.55), r * 0.25]]), M.dark, x + r * 0.62, y - r * 0.1, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.03, r * 1.1), M.hot, x + r * 1.0, y + r * 0.05, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, r * 0.6, 0.03), M.glow, x + r * 1.0, y - r * 0.25, 0));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.03, r * 2.1), M.trim, x - r * 0.05, y - r * 0.4, 0));                                  // 턱끈 테
}

/* ─────────────── 충격 소총병 ─────────────── */
function rifleman(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { plate, plate2, suit, dark, trim, glow } = M;
  const bob = bobOf(ph, 0.035), hipY = 0.95 + bob;
  legs(g, ph, { hipY, hipZ: 0.13, footZ: 0.15, L1: 0.46, L2: 0.44, w: 0.075, stride: 0.7, duty: 0.6, lift: 0.15, thigh: suit, shin: plate, boot: dark, knee: trim, boot3: [0.3, 0.13, 0.12] });
  const up = upperBody(g, ph, hipY, -0.08);
  // 골반 · 배 · 가슴 장갑 (보통 체격: 가슴 반폭 0.22)
  up.add(mesh(hull([[oval(6, 0.13, 0.17), -0.08], [oval(6, 0.14, 0.19), 0.08]]), dark));
  up.add(mesh(hull([[oval(8, 0.12, 0.16), 0.08], [oval(8, 0.13, 0.17), 0.3]]), suit));
  up.add(mesh(hull([[oval(8, 0.15, 0.19, 1.1), 0.28], [oval(8, 0.19, 0.23, 1.15), 0.5], [oval(8, 0.16, 0.21), 0.66], [oval(8, 0.1, 0.13), 0.72]]), plate));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.03, 0.18), glow, 0.21, 0.46, 0));
  // 두툼한 어깨판: 둥근 덩어리 두 겹
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[oval(6, 0.12, 0.1), 0], [oval(6, 0.1, 0.09), 0.08], [oval(6, 0.05, 0.05), 0.12]]), plate2, 0, 0.62, s * 0.27));
    up.add(mesh(new THREE.BoxGeometry(0.2, 0.025, 0.05), trim, 0, 0.6, s * 0.34));
  }
  // 머리
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 6), dark, 0.01, 0.76, 0));
  dropHelmet(up, M, 0.02, 0.88, 0.14);
  up.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), trim, -0.08, 1.05, 0.12));                                       // 투구 안테나
  // 네모 강하 등짐: 깎인 덩어리 + 위 덮개 + 아래 분사구 둘 + 옆 손잡이 테
  const PK: P2[] = [[0.08, 0.2], [-0.08, 0.22], [-0.12, 0.14], [-0.12, -0.14], [-0.08, -0.22], [0.08, -0.2]];
  up.add(mesh(hull([[PK, 0.22, 0.9], [PK, 0.3, 1], [PK, 0.66, 1], [PK, 0.72, 0.85]]), plate2, -0.27, 0, 0));
  up.add(mesh(hull([[PK, 0.6, 0.7], [PK, 0.74, 0.7]]), dark, -0.3, 0.02, 0));
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.1, 6), dark, -0.31, 0.18, s * 0.12));
    up.add(lit(new THREE.CylinderGeometry(0.045, 0.02, 0.06, 6), M.fire, -0.31, 0.11, s * 0.12));
    up.add(mesh(new THREE.BoxGeometry(0.04, 0.32, 0.03), trim, -0.38, 0.46, s * 0.18));
  }
  // 충격 카빈: 어깨 높이로 든다
  const gy = 1.32 + bob * 0.6, gz = 0.1;
  const gun = new THREE.Group(); gun.position.set(0.18, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.34, -0.06], [-0.3, 0.04], [-0.1, 0.06], [0.42, 0.06], [0.5, 0.02], [0.5, -0.05], [0.1, -0.06]], 0.09, 0.015), dark));
  gun.add(mesh(prism([[-0.05, 0.05], [0.32, 0.05], [0.28, 0.1], [0.0, 0.1]], 0.07, 0.01), plate));
  gun.add(mesh(prism([[0.06, -0.05], [0.16, -0.05], [0.13, -0.22], [0.05, -0.22]], 0.06, 0.01), plate2));                      // 탄창
  gun.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.44, 6).rotateZ(-Math.PI / 2), trim, 0.7, 0.0, 0));
  for (let i = 0; i < 3; i++) gun.add(lit(new THREE.TorusGeometry(0.05, 0.014, 3, 8).rotateY(Math.PI / 2), glow, 0.56 + i * 0.09, -0.04, 0));
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.6, 0.26), V(0.12, gy - 0.05, gz), 0.3, 0.3, V(-0.3, -1, 0.6), 0.055, plate2, suit, dark);
  arm(g, w2(up, 0, 0.6, -0.26), V(0.5, gy - 0.06, gz - 0.02), 0.3, 0.32, V(-0.2, -1, -0.6), 0.055, plate2, suit, dark);
  return g;
}

/* ─────────────── 궤도 저격수 ─────────────── */
function sniper(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { plate, plate2, suit, dark, trim, cloak, glow, hot } = M;
  const bob = bobOf(ph, 0.025), hipY = 0.9 + bob;
  // 길고 가는 다리, 무릎을 굽힌 낮은 걸음
  legs(g, ph, { hipY, hipZ: 0.11, footZ: 0.14, L1: 0.5, L2: 0.48, w: 0.058, stride: 0.6, duty: 0.66, lift: 0.1, thigh: suit, shin: plate2, boot: dark, boot3: [0.28, 0.1, 0.1], footX: 0.06 });
  const up = upperBody(g, ph, hipY, -0.3, 0.04);
  // 가는 몸통
  up.add(mesh(hull([[oval(6, 0.1, 0.13), -0.06], [oval(6, 0.1, 0.14), 0.1]]), dark));
  up.add(mesh(hull([[oval(8, 0.1, 0.13), 0.1], [oval(8, 0.14, 0.17, 1.1), 0.42], [oval(8, 0.12, 0.16), 0.62], [oval(8, 0.07, 0.1), 0.7]]), plate));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.4, 0.06), trim, 0.13, 0.38, 0.06).rotateZ(0.6));                                   // 가슴 탄띠
  // 망토: 어깨에서 등을 덮고 엉덩이 아래까지 (뒤가 넓게 퍼진 덩어리) + 아랫단의 해진 자락 셋
  up.add(mesh(hull([
    [[[0.02, 0.2], [-0.1, 0.24], [-0.16, 0], [-0.1, -0.24], [0.02, -0.2]], 0.66],
    [[[-0.02, 0.27], [-0.22, 0.26], [-0.26, 0], [-0.22, -0.26], [-0.02, -0.27]], 0.3],
    [[[-0.08, 0.28], [-0.3, 0.2], [-0.32, 0], [-0.3, -0.2], [-0.08, -0.28]], -0.22],
  ]), cloak));
  for (const z of [-0.18, 0, 0.18]) {
    const t = mesh(facePlate([[-0.07, 0], [0.07, 0], [0.03, -0.18], [-0.01, -0.12]], 0.025, 0.008), cloak, -0.26, -0.2, z);
    t.rotation.y = Math.PI / 2 + z * 1.5; up.add(t);
  }
  // 두건: 머리를 덮고 뒤로 뾰족한 덩어리, 앞은 어두운 얼굴 · 한 눈 조준 렌즈
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.12, 0.13, 0.11), dark, 0.05, 0.84, 0));
  up.add(mesh(hull([
    [[[0.1, 0.13], [-0.06, 0.15], [-0.12, 0], [-0.06, -0.15], [0.1, -0.13]], 0.72],
    [[[0.12, 0.13], [-0.1, 0.14], [-0.17, 0], [-0.1, -0.14], [0.12, -0.13]], 0.88],
    [[[0.06, 0.08], [-0.18, 0.04], [-0.18, -0.04], [0.06, -0.08]], 1.02],
  ]), cloak, 0.02, 0, 0));
  up.add(lit(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 6).rotateZ(Math.PI / 2), hot, 0.16, 0.86, 0.05));
  // 레일 저격총: 몸보다 길다. 두 레일 사이 빛줄, 긴 조준경, 접은 양각대
  const gy = 1.44 + bob * 0.5, gz = 0.09;
  const gun = new THREE.Group(); gun.position.set(0.3, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.3, -0.09], [-0.28, 0.03], [-0.12, 0.05], [0.2, 0.05], [0.3, 0.0], [0.3, -0.05], [-0.1, -0.06]], 0.08, 0.015), dark));
  gun.add(mesh(prism([[0.1, -0.05], [0.18, -0.05], [0.14, -0.2], [0.07, -0.2]], 0.05, 0.01), plate2));                       // 손잡이
  for (const dy of [-0.03, 0.03]) gun.add(mesh(new THREE.BoxGeometry(1.1, 0.022, 0.035), plate, 0.83, dy, 0));                  // 두 레일
  gun.add(lit(new THREE.BoxGeometry(1.05, 0.012, 0.014), glow, 0.84, 0, 0));
  gun.add(mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), trim, 1.4, 0, 0));                                                    // 총구 덩어리
  gun.add(lit(new THREE.BoxGeometry(0.02, 0.05, 0.04), hot, 1.47, 0, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 6).rotateZ(-Math.PI / 2), dark, 0.06, 0.12, 0));                   // 조준경
  gun.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6).rotateZ(-Math.PI / 2), hot, 0.24, 0.12, 0));
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.34, 0.018, 0.018), trim, 0.66, -0.06, s * 0.025); b.rotation.y = s * 0.06; gun.add(b); }
  up.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.58, 0.22), V(0.2, gy - 0.06, gz), 0.3, 0.3, V(-0.3, -1, 0.6), 0.045, suit, suit, dark, 0.055);
  arm(g, w2(up, 0, 0.58, -0.22), V(0.72, gy - 0.05, gz - 0.02), 0.32, 0.34, V(-0.2, -1, -0.6), 0.045, suit, suit, dark, 0.055);
  return g;
}

/* ─────────────── 점프 강습병 ─────────────── */
function jumper(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const out = new THREE.Group(); const M = mats(); const { plate, plate2, dark, trim, glow, hot, fire } = M;
  const walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const g = new THREE.Group(); g.position.set(k.on * 0.2 * k.lunge, 0.27 + (walk ? Math.sin(a) * 0.05 : 0) + k.n(0, 0.12, -0.04), 0); g.rotation.z = k.n(-0.22, -0.02, -0.42); out.add(g);
  // 떠서 접은 다리: 무릎이 앞으로, 발끝이 뒤로 처진다 (걸을 때 살짝 휘젓는다)
  for (const s of [-1, 1]) {
    const kick = walk ? Math.sin(a + (s > 0 ? 0 : Math.PI)) * 0.06 : 0;
    const hip = V(-0.02, 0.95, s * 0.16), ankle = V(-0.28 + kick, 0.24, s * 0.2);
    const knee = V(0.2 + kick * 0.5, 0.58, s * 0.19);
    strut(g, hip, knee, [[0, 0.07], [0.15, 0.1], [0.8, 0.09], [1, 0.06], [1, -0.06], [0.8, -0.09], [0.15, -0.1], [0, -0.07]], 0.18, plate2, X);
    g.add(mesh(new THREE.OctahedronGeometry(0.08, 0).scale(1.2, 1, 0.9), trim, knee.x + 0.04, knee.y, knee.z));
    strut(g, knee, ankle, [[0, 0.07], [0.2, 0.09], [0.85, 0.07], [1, 0.05], [1, -0.05], [0.85, -0.06], [0.2, -0.07], [0, -0.06]], 0.15, plate, X);
    const ft = mesh(prism([[0.12, 0], [0.06, 0.1], [-0.16, 0.1], [-0.18, 0]], 0.14, 0.02), dark, ankle.x, ankle.y - 0.1, ankle.z);
    ft.rotation.z = -0.9; g.add(ft);
  }
  const up = new THREE.Group(); up.position.set(0, 0.95, 0); up.rotation.y = k.n(0, 0.55, -0.5); g.add(up);
  // 넓은 몸통: 가슴 반폭 0.27, 앞이 뾰족한 쐐기 흉갑
  up.add(mesh(hull([[oval(6, 0.14, 0.19), -0.08], [oval(6, 0.15, 0.21), 0.08]]), dark));
  up.add(mesh(hull([[oval(8, 0.14, 0.2), 0.08], [oval(8, 0.2, 0.27, 1.3), 0.38], [oval(8, 0.2, 0.28, 1.2), 0.58], [oval(8, 0.12, 0.17), 0.7]]), plate));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.2, 0.025), glow, 0.27, 0.42, 0));
  // 큰 어깨판 (각진 판, 바깥으로 들린다)
  for (const s of [-1, 1]) {
    const pd = mesh(hull([[[[0.16, 0], [0.04, 0.14], [-0.14, 0.12], [-0.16, -0.06], [0.06, -0.1]], 0], [[[0.1, 0], [0.02, 0.09], [-0.1, 0.07], [-0.1, -0.04]], 0.12]]), plate2, 0, 0.62, s * 0.33);
    pd.rotation.x = -s * 0.4; up.add(pd);
  }
  // 볏 달린 각진 투구
  up.add(mesh(hull([[oval(6, 0.13, 0.12, 1.3), 0.72], [oval(6, 0.15, 0.14, 1.4), 0.86], [oval(6, 0.1, 0.1, 1.2), 0.98]]), plate, 0.03, 0, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.18), hot, 0.22, 0.85, 0));
  up.add(mesh(prism([[-0.2, 0], [0.08, 0], [0.04, 0.05], [-0.24, 0.07]], 0.035, 0.008), trim, 0, 0.97, 0));                     // 볏
  // 분사 등짐: 등판 + 큰 분사기 둘(아래로 비스듬) + 바깥 날개판 + 불꽃
  up.add(mesh(hull([[[[0.04, 0.22], [-0.1, 0.24], [-0.16, 0], [-0.1, -0.24], [0.04, -0.22]], 0.2], [[[0.04, 0.24], [-0.12, 0.26], [-0.18, 0], [-0.12, -0.26], [0.04, -0.24]], 0.66]]), dark, -0.22, 0, 0));
  for (const s of [-1, 1]) {
    const J = new THREE.Group(); J.position.set(-0.4, 0.42, s * 0.18); J.rotation.z = 0.12; up.add(J);
    J.add(mesh(new THREE.LatheGeometry([V(0.0, 0.42, 0), V(0.08, 0.4, 0), V(0.11, 0.25, 0), V(0.11, -0.05, 0), V(0.09, -0.16, 0), V(0.12, -0.24, 0)].map((p) => new THREE.Vector2(p.x, p.y)), 8), plate));
    J.add(mesh(new THREE.TorusGeometry(0.11, 0.02, 3, 8).rotateX(Math.PI / 2), trim, 0, 0.12, 0));
    J.add(lit(new THREE.ConeGeometry(0.09, 0.42 + (walk ? Math.sin(a * 2 + s) * 0.06 : 0), 6).rotateX(Math.PI), fire, 0, -0.45, 0));
    J.add(lit(new THREE.ConeGeometry(0.05, 0.22, 6).rotateX(Math.PI), hot, 0, -0.34, 0));
    const wing = mesh(facePlate([[0, 0], [0.36, 0.1], [0.42, 0.02], [0.1, -0.12]], 0.035, 0.01), plate2, -0.04, 0.2, s * 0.1);
    wing.rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0); wing.scale.x = s; J.add(wing);
  }
  // 산탄총 (오른손 z+) · 빛 칼날 (왼손 z-)
  up.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const gunHand = V(0.44, 0.42, 0.3), bladeHand = k.v(V(0.4, 0.34, -0.36), V(0.02, 0.86, -0.46), V(0.46, 0.2, -0.04), V(0.46, 0.7, -0.34));   // 왼손 빛 칼날로 내리벤다
  arm(up, V(0, 0.6, 0.3), gunHand, 0.3, 0.3, V(-0.4, -1, 0.6), 0.065, plate2, plate, dark, 0.075);
  arm(up, V(0, 0.6, -0.3), bladeHand, 0.3, 0.3, V(-0.4, -1, -0.6), 0.065, plate2, plate, dark, 0.075);
  up.add(mesh(prism([[-0.1, -0.05], [0.3, -0.05], [0.32, 0.06], [0.02, 0.07], [-0.12, 0.02]], 0.12, 0.02), dark, gunHand.x - 0.02, gunHand.y + 0.03, gunHand.z));
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6).rotateZ(-Math.PI / 2), trim, gunHand.x + 0.36, gunHand.y + 0.03, gunHand.z));
  up.add(lit(new THREE.CircleGeometry(0.035, 6).rotateY(Math.PI / 2), fire, gunHand.x + 0.43, gunHand.y + 0.03, gunHand.z));
  strut(up, bladeHand.clone().add(k.v(V(0.03, 0, 0), V(0, 0.03, 0), V(0.02, -0.02, 0))), bladeHand.clone().add(k.v(V(0.36, -0.12, 0), V(-0.12, 0.42, -0.06), V(0.34, -0.24, 0.16), V(0.36, 0.26, 0))), [[0, -0.02], [0, 0.03], [0.8, 0.035], [1, 0], [0.85, -0.03]], 0.02, glow, V(0, 1, 0), 0.004);
  return out;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  v07_shockRifleman: rifleman,
  v07_orbitalSniper: sniper,
  v07_jumpAssaulter: jumper,
};
