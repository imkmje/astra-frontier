/**
 * 그리트(고철 기원) 병력 다시 지음: 주워 모은 잡동사니를 덧대고 용접한 모양.
 * 같은 재질을 함께 쓴다: 녹슨 갈색 철판 · 짙은 쇠 · 바랜 양철 · 벗겨진 노란 도색 · 검은 고무 · 주황 용접빛.
 *  - grt_scrapper 고철 돌격병: 땅딸막한 사람. 기름통 흉갑, 한쪽 어깨에 바퀴 휠캡, 양동이 투구와 용접 안경, 등에 가스통, 쌍대롱 고철 산탄총
 *  - grt_hulk 고철 거인: 굴착기 여러 대를 이은 두 다리 거인. 몸통은 굴착기 운전석과 평형추,
 *    오른팔은 굴착기 붐과 이빨 달린 버킷(내리찍기), 왼팔은 집게 분쇄기, 다리는 유압 실린더와 궤도 조각 발
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수가 같다(자세 섞기).
 */
import * as THREE from 'three';
import { AX, AZ, TAU, V, cut, hotMat, hull, joint, kitMat, lit, mesh, prism, ring, rod, seam, seg, step, strut, type P2 } from '../formKit';
import { slab } from '../shapeKit';

const std = (color: number, roughness: number, metalness: number, flat = false) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: flat }));
function mats() {
  return {
    rust: std(0x8e4f26, 0.95, 0.3, true),
    iron: std(0x4a3a30, 0.8, 0.55),
    tin: std(0x9a958a, 0.5, 0.8),
    paint: std(0xc9a230, 0.7, 0.3, true),
    rub: std(0x1c1916, 0.95, 0),
    glass: kitMat(new THREE.MeshStandardMaterial({ color: 0x1e2a2c, roughness: 0.1, metalness: 0.6, emissive: 0xff8a2a, emissiveIntensity: 0.25 })),
    lamp: hotMat(0xffb347, 2.6),
    weld: hotMat(0xff8a2a, 1.8),
  };
}
type GM = ReturnType<typeof mats>;
/** 용접 자국: 빛나는 짧은 줄 */
const weld = (g: THREE.Object3D, M: GM, a: THREE.Vector3, b: THREE.Vector3, r = 0.02) => seam(g, a, b, r, M.weld);

/* ─────────────── 고철 돌격병 ─────────────── */
function scrapper(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.7, DUTY = 0.55;
  const bob = walk ? 0.04 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.88 + bob;
  // 다리: 굵고 짧다. 넓적다리는 녹슨 판, 정강이는 쇠, 무릎엔 양철 덧대, 큰 고무 장화
  for (const k of [-1, 1]) {
    const [dx, up] = step(ph, k > 0 ? 0 : 0.5, STRIDE, 0.14, DUTY);
    const hip = V(-0.02, hipY - 0.04, k * 0.15), foot = V(0.04 + dx, up, k * 0.19);
    const ankle = foot.clone().add(V(-0.04, 0.13, 0));
    const knee = joint(hip, ankle, 0.42, 0.4, AX);
    const [t0, t1] = cut(hip, knee, 0.02);
    strut(g, t0, t1, seg(0.085), 0.16, M.rust, AX);
    const [s0, s1] = cut(knee, ankle, 0.02);
    strut(g, s0, s1, seg(0.07, 0.8), 0.13, M.iron, AX);
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 8).rotateZ(Math.PI / 2), M.tin, knee.x + 0.07, knee.y, knee.z));
    const ft = mesh(prism([[0.22, 0], [0.18, 0.08], [0.04, 0.15], [-0.13, 0.14], [-0.14, 0]], 0.16, 0.025), M.rub, foot.x, foot.y, foot.z);
    ft.rotation.z = -up * 0.8; g.add(ft);
  }
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.05, sway * 0.08, -0.14); g.add(up);
  // 골반 · 배: 쇠 덩어리, 고무 허리띠
  const PEL: P2[] = [[0.13, 0], [0.06, 0.19], [-0.13, 0.18], [-0.15, 0], [-0.13, -0.18], [0.06, -0.19]];
  up.add(mesh(hull([[PEL, -0.08, 0.85], [PEL, 0.1, 1]]), M.iron));
  up.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10).scale(0.9, 1, 1.1), M.rub, -0.01, 0.13, 0));
  // 기름통 흉갑: 녹슨 통에 노란 도색 띠와 테 둘
  up.add(mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.44, 10).scale(0.9, 1, 1.12), M.rust, 0, 0.4, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.09, 10).scale(0.9, 1, 1.12), M.paint, 0, 0.42, 0));
  for (const yy of [0.26, 0.58]) up.add(mesh(new THREE.TorusGeometry(0.21, 0.014, 3, 10).rotateX(Math.PI / 2).scale(0.9, 1, 1.12), M.iron, 0, yy, 0));
  up.add(mesh(prism([[0, 0], [0.12, 0.02], [0.1, 0.16], [-0.02, 0.15]], 0.18, 0.01), M.tin, 0.15, 0.3, -0.02).rotateY(0.15));   // 덧댄 가슴판
  weld(up, M, V(0.21, 0.3, -0.1), V(0.21, 0.46, -0.1));
  // 왼어깨: 바퀴 휠캡 (바깥으로 기울인 양철 원판 + 가운데 너트) · 오른어깨: 고무 타이어 조각
  const cap = new THREE.Group(); cap.position.set(0, 0.62, -0.25); cap.rotation.x = 0.55; up.add(cap);
  cap.add(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 12), M.tin));
  cap.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6), M.iron, 0, 0.03, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; cap.add(mesh(new THREE.BoxGeometry(0.022, 0.02, 0.12), M.iron, Math.cos(a) * 0.07, 0.025, Math.sin(a) * 0.07).rotateY(-a)); }
  up.add(mesh(new THREE.TorusGeometry(0.1, 0.045, 4, 8, Math.PI).rotateY(Math.PI / 2), M.rub, 0, 0.6, 0.24));
  // 양동이 투구: 살짝 찌그러진 양철통, 앞에 빛나는 용접 안경 둘, 꼭대기 대롱
  up.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 6), M.iron, 0.02, 0.69, 0));
  const head = new THREE.Group(); head.position.set(0.03, 0.82, 0); head.rotation.set(0.12, 0, -0.08); up.add(head);
  head.add(mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.22, 9), M.tin));
  head.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 9), M.iron, 0, -0.1, 0));
  for (const z of [-0.055, 0.055]) {
    head.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 8).rotateZ(-Math.PI / 2), M.iron, 0.13, 0.02, z));
    head.add(lit(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 8).rotateZ(-Math.PI / 2), M.lamp, 0.165, 0.02, z));
  }
  rod(head, V(-0.05, 0.1, 0.06), V(-0.1, 0.2, 0.08), 0.012, 0.01, M.iron, 4);
  // 등의 가스통 · 배기 대롱 끝 불빛
  up.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 8), M.rust, -0.27, 0.46, 0.06));
  up.add(mesh(new THREE.SphereGeometry(0.1, 8, 4, 0, TAU, 0, Math.PI / 2), M.rust, -0.27, 0.67, 0.06));
  rod(up, V(-0.24, 0.35, -0.1), V(-0.3, 0.86, -0.13), 0.025, 0.025, M.iron, 5);
  up.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6), M.lamp, -0.3, 0.875, -0.13));
  // 고철 산탄총: 쌍대롱 쇠관, 고무 테이프 손잡이, 녹슨 개머리, 깡통 탄창
  const gy = 1.12 + bob * 0.6, gz = 0.1;
  const gun = new THREE.Group(); gun.position.set(0.12, gy, gz); gun.rotation.z = -0.06; g.add(gun);
  for (const z of [-0.035, 0.035]) gun.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 7).rotateZ(-Math.PI / 2), M.iron, 0.62, 0.03, z));
  rod(gun, V(0.98, -0.03, 0), V(1.2, -0.03, 0), 0.012, 0.006, M.iron, 4);   // 철근 총검
  gun.add(mesh(new THREE.BoxGeometry(0.05, 0.09, 0.03), M.rub, 0.98, -0.02, 0));
  gun.add(mesh(prism([[-0.1, -0.03], [0.26, -0.05], [0.3, 0.06], [-0.06, 0.07]], 0.1, 0.015), M.tin));
  for (const x of [0.4, 0.75]) gun.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 0.13), M.rub, x, 0.03, 0));
  gun.add(mesh(prism([[-0.08, 0.05], [-0.08, -0.03], [-0.36, -0.1], [-0.38, 0.0], [-0.24, 0.05]], 0.07, 0.012), M.rust));
  gun.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 8), M.paint, 0.18, -0.1, 0));
  gun.add(lit(new THREE.BoxGeometry(0.01, 0.012, 0.09), M.weld, 0.02, 0.075, 0));
  // 팔: 녹슨 윗팔 · 쇠 아래팔, 손은 고무 장갑
  up.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const S = up.localToWorld(V(0, 0.6, s * 0.25));
    const H = s > 0 ? V(0.3, gy - 0.07, gz) : V(0.58, gy - 0.02, gz - 0.03);
    const el = joint(S, H, 0.32, 0.33, V(-0.4, -1, s * 0.7));
    const [a0, a1] = cut(S, el, 0.015); strut(g, a0, a1, seg(0.06), 0.11, M.rust, AZ);
    const [b0, b1] = cut(el, H, 0.015); strut(g, b0, b1, seg(0.055, 0.85), 0.1, M.iron, AZ);
    g.add(mesh(new THREE.OctahedronGeometry(0.07, 0).scale(1.2, 0.9, 0.9), M.rub, H.x, H.y, H.z));
  }
  return g;
}

/* ─────────────── 고철 거인 ─────────────── */
export const HULK_STRIDE = 1.3, HULK_DUTY = 0.62;
function hulk(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const walk = ph >= 0 && ph < 1;
  const bob = walk ? 0.1 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 2.75 + bob;
  // 다리: 녹슨 넓적다리 판 · 노란 정강이 판, 둘을 잇는 유압 실린더, 궤도 조각을 이어 붙인 발
  for (const k of [-1, 1]) {
    const [dx, up] = step(ph, k > 0 ? 0 : 0.5, HULK_STRIDE, 0.4, HULK_DUTY);
    const hip = V(-0.1, hipY, k * 0.95), foot = V(0.1 + dx, up, k * 1.15);
    const ankle = foot.clone().add(V(-0.05, 0.5, 0));
    const knee = joint(hip, ankle, 1.3, 1.25, AX);
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 8).rotateX(Math.PI / 2), M.iron, hip.x, hip.y, hip.z));
    const [t0, t1] = cut(hip, knee, 0.1);
    strut(g, t0, t1, seg(0.3), 0.5, M.rust, AX);
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 8).rotateX(Math.PI / 2), M.iron, knee.x, knee.y, knee.z));
    const [s0, s1] = cut(knee, ankle, 0.1);
    strut(g, s0, s1, seg(0.26, 0.8), 0.44, M.paint, AX);
    // 유압 실린더: 넓적다리 앞 → 정강이 앞 (굵은 쇠 통 + 빛나는 양철 막대)
    const pa = t0.clone().lerp(t1, 0.3).add(V(0.28, 0, k * 0.1)), pb = s0.clone().lerp(s1, 0.55).add(V(0.25, 0, k * 0.1)), pm = pa.clone().lerp(pb, 0.55);
    rod(g, pa, pm, 0.1, 0.1, M.iron, 6); rod(g, pm, pb, 0.05, 0.05, M.tin, 6);
    // 발: 궤도 조각 (고무 판 위 마디 셋) + 발목 쇠 덩어리
    const ft = new THREE.Group(); ft.position.copy(foot); ft.rotation.z = -up * 0.4; g.add(ft);
    ft.add(mesh(slab([[0.85, 0.36], [-0.65, 0.36], [-0.65, -0.36], [0.85, -0.36]], 0.22), M.rub));
    for (const x of [-0.45, 0.05, 0.55]) ft.add(mesh(new THREE.BoxGeometry(0.14, 0.1, 0.78), M.iron, x, 0.25, 0));
    ft.add(mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.32, 6), M.iron, -0.05, 0.38, 0));
  }
  // 골반
  const PEL: P2[] = [[0.6, 0], [0.4, 0.8], [-0.6, 0.8], [-0.75, 0], [-0.6, -0.8], [0.4, -0.8]];
  g.add(mesh(hull([[PEL, hipY - 0.3, 0.8], [PEL, hipY + 0.25, 1]]), M.iron));
  // 몸통: 앞으로 숙인 녹슨 차대 + 노란 굴착기 운전석(유리창) + 뒤 평형추 + 배기관 둘
  const T = new THREE.Group(); T.position.set(0, hipY + 0.2, 0); T.rotation.set(sway * 0.03, sway * 0.05, -0.12); g.add(T);
  const CH: P2[] = [[0.9, 0], [0.75, 0.95], [-0.8, 1.0], [-1.0, 0], [-0.8, -1.0], [0.75, -0.95]];
  T.add(mesh(hull([[CH, 0, 0.85], [CH, 0.7, 1], [CH, 1.3, 0.92]]), M.rust));
  const CAB: P2[] = [[0.55, 0], [0.5, 0.45], [-0.5, 0.45], [-0.55, 0], [-0.5, -0.45], [0.5, -0.45]];
  T.add(mesh(hull([[CAB, 1.3, 1], [CAB, 2.2, 0.92], [CAB, 2.35, 0.75]]), M.paint, 0.2, 0, -0.35));
  T.add(mesh(prism([[0, 0], [0.18, 0.8], [0.05, 0.85], [-0.12, 0.05]], 0.75, 0.02), M.glass, 0.72, 1.42, -0.35));          // 앞 유리
  T.add(mesh(prism([[0.4, 0], [-0.4, 0], [-0.35, 0.5], [0.35, 0.5]], 0.04, 0.01), M.glass, 0.2, 1.6, 0.08));                  // 옆 유리
  for (const z of [-0.6, -0.1]) T.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8).rotateZ(Math.PI / 2), M.lamp, 0.97, 1.3, z));
  T.add(mesh(hull([[[[0.3, 0], [0.2, 0.85], [-0.3, 0.85], [-0.4, 0], [-0.3, -0.85], [0.2, -0.85]], 0.4, 1], [[[0.25, 0], [0.15, 0.75], [-0.25, 0.75], [-0.3, 0], [-0.25, -0.75], [0.15, -0.75]], 1.5, 1]]), M.iron, -1.05, 0, 0));
  for (const z of [0.45, 0.8]) {
    rod(T, V(-0.75, 1.2, z), V(-0.85, 2.9, z), 0.12, 0.1, M.iron, 7);
    T.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 7), M.lamp, -0.85, 2.91, z));
  }
  // 덧댄 양철판과 용접 자국
  T.add(mesh(prism([[0, 0], [0.7, 0.1], [0.6, 0.6], [-0.05, 0.5]], 0.06, 0.01), M.tin, -0.3, 0.3, 1.0).rotateY(0.04));
  weld(T, M, V(-0.3, 0.35, 1.04), V(0.38, 0.42, 1.04), 0.04);
  weld(T, M, V(0.72, 0.2, -0.8), V(0.66, 1.1, -0.86), 0.04);
  T.add(mesh(prism([[0, 0], [0.5, 0], [0.45, 0.45], [0.05, 0.5]], 0.06, 0.01), M.paint, -0.4, 0.5, -1.02).rotateY(-0.05));
  // 오른팔: 굴착기 붐 → 암 → 이빨 달린 버킷. 붐 위에 유압 실린더
  T.updateMatrixWorld(true);
  const swing = walk ? 0.12 * Math.sin(ph * TAU) : 0;
  const sh = T.localToWorld(V(0.3, 1.0, 1.05));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 8).rotateX(Math.PI / 2), M.iron, sh.x, sh.y, sh.z));
  const elb = sh.clone().add(V(1.6 + swing, 1.4, 0.25)), tip = elb.clone().add(V(1.2 + swing, -2.0, 0.05));
  strut(g, sh, elb, [[0, 0.24], [0.2, 0.32], [0.85, 0.26], [1, 0.18], [1, -0.18], [0.85, -0.22], [0.2, -0.28], [0, -0.24]], 0.38, M.paint, V(-1, 1, 0));
  strut(g, elb, tip, seg(0.2, 0.9), 0.32, M.paint, V(1, 0, 0));
  rod(g, sh.clone().add(V(0.2, -0.3, 0)), sh.clone().lerp(elb, 0.6).add(V(0.15, -0.3, 0)), 0.11, 0.11, M.iron, 6);
  rod(g, sh.clone().lerp(elb, 0.6).add(V(0.15, -0.3, 0)), sh.clone().lerp(elb, 0.85).add(V(0.15, -0.2, 0)), 0.06, 0.06, M.tin, 6);
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 8).rotateX(Math.PI / 2), M.iron, elb.x, elb.y, elb.z));
  const bk = new THREE.Group(); bk.position.copy(tip); bk.rotation.z = -0.5 - swing; g.add(bk);
  bk.add(mesh(prism([[-0.2, 0.25], [0.45, 0.15], [0.62, -0.35], [0.4, -0.7], [-0.1, -0.55], [-0.35, -0.1]], 0.9, 0.04), M.rust));
  for (let i = 0; i < 4; i++) bk.add(mesh(new THREE.ConeGeometry(0.07, 0.24, 4), M.tin, 0.42, -0.8, -0.33 + i * 0.22).rotateZ(Math.PI + 0.3));
  // 왼팔: 짧은 팔 끝 집게 분쇄기 (두 턱이 맞물린다)
  const sh2 = T.localToWorld(V(0.3, 0.9, -1.05));
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 8).rotateX(Math.PI / 2), M.iron, sh2.x, sh2.y, sh2.z));
  const hand = sh2.clone().add(V(1.0 - swing, -0.9, -0.25));
  const el2 = joint(sh2, hand, 0.9, 0.85, V(-0.3, -1, -0.5));
  strut(g, sh2, el2, seg(0.2), 0.34, M.rust, AZ);
  strut(g, el2, hand, seg(0.18, 0.9), 0.3, M.iron, AZ);
  const jaw = new THREE.Group(); jaw.position.copy(hand); g.add(jaw);
  jaw.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8), M.iron));
  for (const s of [-1, 1]) {
    const j = mesh(prism([[0, 0.05], [0.55, 0.12], [0.85, 0.0], [0.7, -0.06], [0.4, 0.0], [0, -0.1]], 0.18, 0.02), M.paint, 0.1, 0, s * 0.12);
    j.rotation.set(0, s * 0.35, s * 0.25); jaw.add(j);
  }
  ring(g, hand, AX, 0.26, M.weld, 0.025, 10);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { grt_scrapper: scrapper, grt_hulk: hulk };
