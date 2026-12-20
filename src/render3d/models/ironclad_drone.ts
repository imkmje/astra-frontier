/**
 * 수리 드론 (아이언클레드 · 공성 기갑, 다시 지음): 포대 곁을 떠다니며 기계를 고치는 작업 드론.
 * 예전에는 둥근 상자 하나에 날개 넷을 막대로 붙였다 → 공성 보행기갑과 같은 말씨로 다시 짓는다:
 *  - 위에서 보면 앞뒤로 긴 깎인 마름모 몸(어두운 쐐기 배 + 비탈진 올리브 등판), 이음새를 따라 주황 빛줄
 *  - 비스듬히 뻗은 팔 끝마다 덮개 두른 회전 날개 넷(덮개 테 · 도는 날개를 흐린 원판으로)
 *  - 배 아래 두 작업 팔: 한쪽은 끝에서 초록 불꽃이 이는 용접기, 다른 쪽은 세 갈래 집게. 가운데 아래로 초록 수리 빛을 내리쬐는 렌즈
 *  - 등에 예비 부품 통 · 짧은 안테나 · 앞 주황 감지 렌즈
 * 도색: 올리브 장갑 · 짙은 쇠 · 바랜 모래빛 테 · 주황 표시등, 수리 빛은 초록.
 * 앞이 +x, 위가 +y. 떠 있는 기체라 서 있는 자세 하나만 쓴다 (ph 는 흔들림에만).
 */
import * as THREE from 'three';
import { type P2, TAU, V, AY, hull, joint, lit, mesh, rod, solidMat, strut, taper, kitMat } from '../formKit';
import { glowMat } from '../frontierModels';

function mats() {
  return {
    hull: solidMat(0x7d7f5c, 0.5, 0.5), dark: solidMat(0x3e4034, 0.55, 0.55), trim: solidMat(0xa39a72, 0.45, 0.5), gun: solidMat(0x26282b, 0.4, 0.8),
    glow: glowMat(0xf0a03c, 2.6),
    heal: glowMat(0x8dffb0, 3),
    beam: kitMat(new THREE.MeshStandardMaterial({ color: 0x8dffb0, emissive: 0x8dffb0, emissiveIntensity: 1.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })),
    blur: kitMat(new THREE.MeshStandardMaterial({ color: 0x2a2c24, roughness: 0.8, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })),
    duct: kitMat(new THREE.MeshStandardMaterial({ color: 0x3e4034, roughness: 0.55, metalness: 0.55, side: THREE.DoubleSide })),
  };
}

const BODY: P2[] = [[0.5, 0], [0.22, 0.27], [-0.34, 0.24], [-0.5, 0], [-0.34, -0.24], [0.22, -0.27]];

function drone(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats();
  const y = 1.25 + (ph >= 0 ? Math.sin(ph * TAU) * 0.05 : 0);
  const B = new THREE.Group(); B.position.y = y; g.add(B);
  // ── 몸: 어두운 쐐기 배 + 비탈진 등판 + 이음 빛줄
  B.add(mesh(hull([[BODY, -0.2, 0.55], [BODY, -0.04, 1], [BODY, 0.0, 1]]), M.dark));
  B.add(mesh(hull([[BODY, 0.0, 0.96], [BODY, 0.06, 0.96], [BODY.map(([x, z]) => [x - 0.06, z] as P2), 0.2, 0.62]]), M.hull));
  for (const s of [-1, 1]) B.add(lit(new THREE.BoxGeometry(0.5, 0.022, 0.022), M.glow, -0.04, 0.005, s * 0.255));
  B.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.14), M.glow, 0.47, -0.02, 0));                                        // 앞 감지 렌즈
  // 등: 예비 부품 통 + 안테나
  B.add(mesh(new THREE.CapsuleGeometry(0.07, 0.22, 3, 8).rotateZ(Math.PI / 2), M.trim, -0.12, 0.25, 0));
  for (const x of [-0.24, 0.0]) B.add(mesh(new THREE.TorusGeometry(0.075, 0.012, 4, 8).rotateY(Math.PI / 2), M.dark, x, 0.25, 0));
  rod(B, V(-0.3, 0.16, 0.12), V(-0.42, 0.55, 0.14), 0.01, 0.008, M.dark, 4);
  B.add(lit(new THREE.OctahedronGeometry(0.025, 0), M.glow, -0.42, 0.56, 0.14));
  // ── 날개 넷: 비스듬한 팔 → 덮개 날개 (흐린 원판 + 날개 두 장 + 축)
  for (const [fx, fz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const c = V(fx * 0.44, 0.08, fz * 0.46);
    strut(B, V(fx * 0.18, 0.02, fz * 0.18), c.clone().add(V(-fx * 0.12, -0.02, -fz * 0.12)), taper(0.05, 0.035), 0.07, M.hull, AY, 0.01);
    B.add(mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 16, 1, true), M.duct, c.x, c.y, c.z));
    B.add(mesh(new THREE.TorusGeometry(0.24, 0.022, 4, 16).rotateX(Math.PI / 2), M.trim, c.x, c.y + 0.05, c.z));
    B.add(lit(new THREE.CircleGeometry(0.21, 14).rotateX(-Math.PI / 2), M.blur, c.x, c.y + 0.01, c.z));
    const bl = mesh(new THREE.BoxGeometry(0.4, 0.012, 0.05), M.gun, c.x, c.y + 0.015, c.z); bl.rotation.y = 0.5 + fx * fz; B.add(bl);
    B.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 6), M.dark, c.x, c.y, c.z));
  }
  // ── 배 아래: 수리 렌즈 + 내리쬐는 빛
  B.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10), M.trim, 0.02, -0.22, 0));
  B.add(lit(new THREE.SphereGeometry(0.08, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), M.heal, 0.02, -0.24, 0));
  B.add(lit(new THREE.ConeGeometry(0.32, 0.55, 12, 1, true), M.beam, 0.02, -0.52, 0));
  // ── 작업 팔 둘: 어깨 → 팔꿈치(뒤로 굽음) → 손
  const arm = (s: number, hand: THREE.Vector3) => {
    const sh = V(0.2, -0.16, s * 0.14), el = joint(sh, hand, 0.26, 0.26, V(-1, 0.3, 0));
    B.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M.gun, sh.x, sh.y, sh.z));
    strut(B, sh, el, taper(0.035, 0.03), 0.05, M.trim, V(0, 0, 1), 0.008);
    B.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), M.gun, el.x, el.y, el.z));
    strut(B, el, hand, taper(0.03, 0.022), 0.045, M.dark, V(0, 0, 1), 0.006);
  };
  const weld = V(0.44, -0.44, 0.13), claw = V(0.42, -0.42, -0.14);
  arm(1, weld); arm(-1, claw);
  // 용접기: 노즐 + 초록 불꽃
  rod(B, weld, weld.clone().add(V(0.1, -0.06, 0)), 0.025, 0.015, M.gun, 6);
  B.add(lit(new THREE.ConeGeometry(0.03, 0.09, 6).rotateZ(-Math.PI / 2 - 0.5), M.heal, weld.x + 0.15, weld.y - 0.09, weld.z));
  // 집게: 세 갈래
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3, d = V(0.1, -0.03 + Math.cos(a) * 0.04, Math.sin(a) * 0.04);
    strut(B, claw, claw.clone().add(d), taper(0.016, 0.006), 0.02, M.gun, V(0, 1, 0), 0.003);
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { icl_repairDrone: drone };
