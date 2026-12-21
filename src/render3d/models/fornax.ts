/**
 * 포르낙스 부대 (항성: 태양족 대장장이가 벼린 별쇠 병사). 앞이 +x, 위가 +y.
 * 항성 집안(헬리아·아스테르·녹스)처럼 검게 그을린 쇠에 금빛 테, 얼굴 자리에는 해 원반, 틈마다 쇳물 빛이 샌다.
 * 다리 대신 가슴 속 불씨가 몸을 띄우고, 아래로 불꽃 꼬리가 흐른다.
 * - 견습 단조병: 가죽 앞치마를 두른 작은 별쇠 병사. 오른손에 짧은 망치를 들어 올렸다.
 * - 불씨 사수: 가는 몸, 앞으로 내민 쇠 활(활대 끝에 불씨), 등에 빛나는 불씨 화살 통.
 * - 모루 수호자: 어깨 넓은 큰 병사가 모루 모양 방패를 앞세웠다. 방패 가운데 해 원반, 테두리에 쇳물 줄.
 */
import * as THREE from 'three';
import { AX, TAU, V, hotMat, hull, kitMat, lit, mesh, prism, ring, rod, type P2 } from '../formKit';

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));

function mats() {
  return {
    iron: std(0x2a2420, 0.5, 0.85, { flatShading: true }),
    iron2: std(0x3a302a, 0.45, 0.8),
    gold: std(0xd8a948, 0.25, 1, { emissive: 0x5a3608, emissiveIntensity: 0.5 }),
    leather: std(0x4a2e1c, 0.8, 0.1),
    wood: std(0x5a3a22, 0.7, 0.1),
    molten: hotMat(0xff8a30, 2.6),
    core: hotMat(0xffd070, 3.2),
    sun: hotMat(0xfff0c8, 3.4),
  };
}
type FM = ReturnType<typeof mats>;

/** 공용: 떠 있는 몸통(어깨 폭 w, 키 h) + 가슴 불씨 + 해 원반 머리 + 아래 불꽃 꼬리. 몸통 그룹을 돌려준다 */
function body(g: THREE.Group, M: FM, ph: number, w: number, h: number, lean = 0.05): THREE.Group {
  const bob = ph >= 0 ? Math.sin(ph * TAU) * 0.04 : 0;
  const up = new THREE.Group(); up.position.set(0, 0.55 + bob, 0); up.rotation.z = -lean; g.add(up);
  // 허리 아래: 거꾸로 선 깎인 원뿔(쇠) + 그 아래 불꽃 꼬리
  const WA: P2[] = [[0.12, 0], [0.04, 0.12], [-0.1, 0.1], [-0.12, 0], [-0.1, -0.1], [0.04, -0.12]];
  up.add(mesh(hull([[WA, 0, 0.35], [WA, 0.32, 1]]), M.iron));
  up.add(lit(new THREE.ConeGeometry(0.07, 0.45, 8).rotateX(Math.PI), M.molten, 0, -0.2, 0));
  up.add(lit(new THREE.ConeGeometry(0.035, 0.3, 6).rotateX(Math.PI), M.core, 0, -0.12, 0));
  // 가슴: 어깨가 넓은 흉갑
  const CH: P2[] = [[0.16, 0], [0.1, w * 0.6], [-0.08, w * 0.62], [-0.15, w * 0.3], [-0.15, -w * 0.3], [-0.08, -w * 0.62], [0.1, -w * 0.6]];
  up.add(mesh(hull([[CH, 0.3, 0.7], [CH, 0.3 + h * 0.45, 1.0], [CH, 0.3 + h * 0.8, 0.95], [CH, 0.3 + h, 0.55]]), M.iron));
  // 가슴 가운데 갈라진 틈으로 불씨가 샌다
  up.add(lit(new THREE.SphereGeometry(0.07, 10, 8), M.core, 0.15, 0.3 + h * 0.5, 0));
  up.add(lit(new THREE.BoxGeometry(0.02, h * 0.5, 0.025), M.molten, 0.16, 0.3 + h * 0.5, 0));
  ring(up, V(0.155, 0.3 + h * 0.5, 0), AX, 0.1, M.gold, 0.016, 12);
  // 금빛 어깨테
  for (const s of [-1, 1]) {
    up.add(mesh(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2).scale(0.11, 0.08, 0.11), M.gold, 0, 0.3 + h * 0.92, s * w * 0.62));
  }
  // 머리: 얼굴 없는 해 원반 (앞을 본다) + 금테 + 뒤로 뻗은 빛살 넷
  const hy = 0.3 + h + 0.14;
  up.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8), M.iron2, 0, hy - 0.1, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16).rotateZ(Math.PI / 2), M.iron, 0, hy, 0));
  up.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16).rotateZ(Math.PI / 2), M.sun, 0.03, hy, 0));
  ring(up, V(0.03, hy, 0), AX, 0.13, M.gold, 0.018, 16);
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + (k - 1.5) * 0.5;
    up.add(mesh(prism([[0, -0.015], [0.16, 0], [0, 0.015]], 0.02, 0.004).rotateY(Math.PI / 2).rotateX(a), M.gold, -0.04, hy + Math.cos(a) * 0.02, 0));
  }
  return up;
}

/** 팔 한 짝: 어깨 S → 손 H 를 굵기 r 막대로, 손은 쇠 덩이 */
function arm(g: THREE.Object3D, M: FM, S: THREE.Vector3, H: THREE.Vector3, r: number): void {
  const E = S.clone().lerp(H, 0.5).add(V(-0.05, -0.06, 0));
  rod(g, S, E, r, r * 0.9, M.iron2, 6);
  rod(g, E, H, r * 0.9, r * 0.8, M.iron2, 6);
  g.add(mesh(new THREE.SphereGeometry(r * 0.9, 8, 6), M.gold, E.x, E.y, E.z));
  g.add(mesh(new THREE.BoxGeometry(r * 2.2, r * 2.2, r * 2.2), M.iron, H.x, H.y, H.z));
}

/** 견습 단조병 */
function apprentice(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const h = 0.55, w = 0.24;
  const up = body(g, M, ph, w, h, 0.08);
  // 가죽 앞치마: 가슴 아래에서 허리 아래까지 앞을 덮는 판
  up.add(mesh(prism([[0, 0], [0.02, -0.5], [-0.02, -0.5], [-0.02, 0]], 0.28, 0.01).rotateY(Math.PI / 2), M.leather, 0.15, 0.62, 0));
  up.add(mesh(new THREE.BoxGeometry(0.02, 0.03, 0.3), M.gold, 0.16, 0.6, 0));
  // 오른손(+z): 짧은 망치를 높이 들었다 (걸을 때 살짝 흔든다)
  const sw = ph >= 0 ? Math.sin(ph * TAU) * 0.08 : 0;
  const sR = V(0, 0.3 + h * 0.9, w * 0.66), hR = V(0.12, 0.3 + h + 0.08 + sw, w * 0.85);
  arm(up, M, sR, hR, 0.045);
  rod(up, hR, V(hR.x - 0.02, hR.y + 0.32, hR.z), 0.018, 0.016, M.wood, 6);
  up.add(mesh(new THREE.BoxGeometry(0.2, 0.09, 0.1), M.iron, hR.x + 0.02, hR.y + 0.34, hR.z));
  up.add(lit(new THREE.BoxGeometry(0.012, 0.07, 0.08), M.molten, hR.x + 0.125, hR.y + 0.34, hR.z));
  // 왼손(-z): 앞으로 반쯤 내밀었다
  arm(up, M, V(0, 0.3 + h * 0.9, -w * 0.66), V(0.24, 0.3 + h * 0.45, -w * 0.7), 0.045);
  return g;
}

/** 불씨 사수 */
function ember(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const h = 0.6, w = 0.2;
  const up = body(g, M, ph, w, h, 0.02);
  // 등의 불씨 화살 통: 기운 쇠 통 + 빛나는 화살 셋
  const Q = new THREE.Group(); Q.position.set(-0.16, 0.3 + h * 0.6, 0.05); Q.rotation.x = -0.3; up.add(Q);
  Q.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.42, 8), M.leather));
  ring(Q, V(0, 0.2, 0), V(0, 1, 0), 0.062, M.gold, 0.012, 10);
  for (let i = 0; i < 3; i++) Q.add(lit(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 5), M.molten, (i - 1) * 0.025, 0.3, (i % 2) * 0.02));
  // 쇠 활: 몸 앞에 세로로 선 휜 활대 + 빛 시위 + 걸린 불씨 화살
  const by = 0.3 + h * 0.62, bx = 0.34;
  const bow = new THREE.Group(); bow.position.set(bx, by, 0); up.add(bow);
  const arcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) { const a = -0.9 + (1.8 * i) / 8; arcPts.push(V(Math.cos(a) * 0.12 - 0.12, Math.sin(a) * 0.38, 0)); }
  for (let i = 0; i < 8; i++) rod(bow, arcPts[i], arcPts[i + 1], 0.016, 0.016, M.iron, 5);
  bow.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), M.gold, arcPts[0].x, arcPts[0].y, 0));
  bow.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), M.gold, arcPts[8].x, arcPts[8].y, 0));
  rod(bow, arcPts[0], V(-0.16, 0, 0), 0.005, 0.005, M.core, 3);
  rod(bow, arcPts[8], V(-0.16, 0, 0), 0.005, 0.005, M.core, 3);
  bow.add(lit(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5).rotateZ(-Math.PI / 2), M.molten, 0.04, 0, 0));
  bow.add(lit(new THREE.SphereGeometry(0.04, 8, 6), M.core, 0.26, 0, 0));
  // 팔: 활대를 쥔 손 · 시위를 당긴 손
  arm(up, M, V(0, 0.3 + h * 0.9, -w * 0.66), V(bx - 0.04, by, -0.03), 0.035);
  arm(up, M, V(0, 0.3 + h * 0.9, w * 0.66), V(bx - 0.18, by, 0.03), 0.035);
  return g;
}

/** 모루 수호자 */
function anvil(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const s = new THREE.Group(); s.scale.setScalar(1.35); g.add(s);
  const h = 0.7, w = 0.36;
  const up = body(s, M, ph, w, h, 0.0);
  // 모루 방패: 앞에서 본 모루 윤곽(위가 넓고 허리가 잘록, 아래 받침)을 두껍게 뽑아 앞에 세웠다
  const SH: P2[] = [[-0.46, 0.34], [0.46, 0.34], [0.5, 0.26], [0.3, 0.18], [0.2, 0.02], [0.2, -0.16], [0.34, -0.3], [0.34, -0.42], [-0.34, -0.42], [-0.34, -0.3], [-0.2, -0.16], [-0.2, 0.02], [-0.3, 0.18], [-0.5, 0.26]];
  const sy = 0.3 + h * 0.55, sx = 0.34;
  up.add(mesh(prism(SH.map(([z, y]) => [z, y] as P2), 0.14, 0.02).rotateY(Math.PI / 2), M.iron, sx, sy, 0));
  // 윗면 금테와 가장자리 쇳물 줄
  up.add(mesh(new THREE.BoxGeometry(0.16, 0.04, 0.98), M.gold, sx, sy + 0.34, 0));
  for (const z of [-1, 1]) up.add(lit(new THREE.BoxGeometry(0.02, 0.5, 0.02), M.molten, sx + 0.075, sy - 0.08, z * 0.2));
  // 방패 가운데 해 원반 + 빛살 여덟
  up.add(lit(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16).rotateZ(Math.PI / 2), M.sun, sx + 0.08, sy + 0.08, 0));
  ring(up, V(sx + 0.085, sy + 0.08, 0), AX, 0.15, M.gold, 0.02, 16);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    up.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.025).rotateX(a), M.gold, sx + 0.08, sy + 0.08 + Math.cos(a) * 0.21, Math.sin(a) * 0.21));
  }
  // 두 팔로 방패 뒤를 받친다
  arm(up, M, V(0, 0.3 + h * 0.9, w * 0.66), V(sx - 0.1, sy + 0.1, 0.3), 0.06);
  arm(up, M, V(0, 0.3 + h * 0.9, -w * 0.66), V(sx - 0.1, sy - 0.1, -0.3), 0.06);
  // 등에 멘 큰 망치
  rod(up, V(-0.2, 0.4, -0.1), V(-0.24, 0.3 + h + 0.3, 0.12), 0.025, 0.022, M.wood, 6);
  up.add(mesh(new THREE.BoxGeometry(0.16, 0.14, 0.3), M.iron, -0.24, 0.3 + h + 0.34, 0.14));
  up.add(lit(new THREE.BoxGeometry(0.17, 0.02, 0.31), M.molten, -0.24, 0.3 + h + 0.34, 0.14));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { fx_apprentice: apprentice, fx_ember: ember, fx_anvil: anvil };
