/**
 * 철갑 포격차 (로건 · 요새 수호, 다시 지음): 성채를 통째로 궤도에 얹은 자주 곡사포.
 * 예전에는 둥근 상자 셋을 쌓고 막대 포신을 꽂았다 → 바위성채와 같은 말씨로 다시 짓는다:
 *  - 낮고 넓은 쐐기 차체, 앞 경사 장갑판, 궤도 위를 덮은 옆 치마판(리벳 줄), 둥근 끝 궤도 띠와 보기 바퀴·구동 톱니
 *  - 뒤에 앉은 포곽: 비탈진 깎인 덩어리 위에 성가퀴(톱니 담)를 둘렀고, 앞에 둥근 포 방패, 지붕엔 남빛 관측 틈의 지휘 탑
 *  - 하늘로 치켜든 굵은 곡사 포신: 주퇴 덮개 · 위아래 주퇴기 · 남빛 고리 · 구멍 뚫린 포구 제퇴기
 *  - 뒤로 내려 땅에 박는 발톱 둘(쏠 때 버틴다), 뒤 갑판의 포탄 받침, 남빛 깃발
 * 도색은 로건 병력과 같다: 청회색 요새 강철 · 짙은 강철 · 밝은 테 · 남빛 표시등.
 * 앞이 +x, 위가 +y. 궤도 차량이라 서 있는 자세 하나만 쓴다.
 */
import * as THREE from 'three';
import { type P2, V, AY, facePlate, hull, lit, mesh, prism, rod, solidMat, strut, taper } from '../formKit';
import { rivet } from '../shapeKit';
import { glowMat } from '../frontierModels';

function mats() {
  return {
    armor: solidMat(0x8593a6, 0.5, 0.4),
    hull: solidMat(0x6f7c8c, 0.55, 0.4),
    dark: solidMat(0x3b4450, 0.6, 0.45),
    trim: solidMat(0xc4cfdd, 0.42, 0.45),
    rubber: solidMat(0x1d2024, 0.9, 0.1),
    banner: solidMat(0x2c4590, 0.85, 0),
    glow: glowMat(0x8ea8ff, 2.6),
  };
}

function howitzer(): THREE.Group {
  const g = new THREE.Group(), M = mats();
  // ── 궤도: 둥근 끝 띠 + 보기 바퀴 다섯 + 앞 구동 톱니 + 덮개 치마판(리벳)
  const TR: P2[] = [[1.72, 0.22], [1.55, 0.56], [-1.6, 0.56], [-1.82, 0.3], [-1.66, 0.04], [1.5, 0.04]];
  for (const s of [-1, 1]) {
    g.add(mesh(prism(TR, 0.5, 0.04), M.rubber, 0, 0, s * 0.98));
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10).rotateX(Math.PI / 2), M.dark, -1.25 + i * 0.6, 0.25, s * 1.24));
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8).rotateX(Math.PI / 2), M.trim, 1.5, 0.36, s * 1.24));
    g.add(mesh(prism([[1.85, 0.46], [1.62, 0.8], [-1.72, 0.8], [-1.92, 0.56], [-1.8, 0.44], [1.7, 0.44]], 0.08, 0.02), M.armor, 0, 0, s * 1.27));
    for (let i = 0; i < 7; i++) rivet(g, V(-1.5 + i * 0.5, 0.72, s * 1.32), 0.035, M.trim);
  }
  // ── 차체: 낮은 쐐기 + 앞 경사 장갑판 + 전조등
  const HB: P2[] = [[1.75, 0.8], [1.75, -0.8], [-1.75, -0.82], [-1.75, 0.82]];
  g.add(mesh(hull([[HB, 0.38, 0.9], [HB, 0.84, 1], [[[0.95, 0.78], [0.95, -0.78], [-1.75, -0.82], [-1.75, 0.82]], 1.04, 0.97]]), M.hull));
  g.add(mesh(prism([[1.8, 0.6], [1.0, 1.04], [0.86, 1.04], [0.86, 0.58]], 1.45, 0.04), M.armor));
  for (const s of [-1, 1]) g.add(lit(new THREE.BoxGeometry(0.06, 0.07, 0.16), M.glow, 1.62, 0.76, s * 0.55));
  // ── 포곽: 비탈진 덩어리 + 성가퀴 (톱니 담)
  const CT: P2[] = [[0.62, 0], [0.42, 0.64], [-0.82, 0.7], [-1.02, 0.42], [-1.02, -0.42], [-0.82, -0.7], [0.42, -0.64]];
  const T = new THREE.Group(); T.position.set(-0.32, 1.02, 0); g.add(T);
  T.add(mesh(hull([[CT, 0, 1], [CT, 0.42, 0.96], [CT.map(([x, z]) => [x - 0.06, z] as P2), 0.62, 0.86]]), M.armor));
  T.add(mesh(hull([[CT, 0.6, 0.88], [CT, 0.7, 0.88]]), M.dark));                                                // 담 밑 띠
  const cren: Array<[number, number, number]> = [];                                                             // 성가퀴: 둘레를 따라 이 빠진 담 (x, z, 각)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) cren.push([-0.75 + i * 0.36, s * 0.6, 0]);
  for (const s of [-1, 1]) cren.push([-0.9, s * 0.2, Math.PI / 2]);
  for (const [x, z, a] of cren) { const m = mesh(prism([[-0.1, 0], [0.1, 0], [0.08, 0.14], [-0.08, 0.14]], 0.1, 0.015), M.trim, x, 0.68, z); m.rotation.y = a; T.add(m); }
  // 지휘 탑: 지붕 뒤쪽의 작은 원통 + 남빛 관측 틈 + 안테나
  T.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 8), M.hull, -0.55, 0.8, -0.24));
  T.add(lit(new THREE.BoxGeometry(0.03, 0.04, 0.2), M.glow, -0.36, 0.84, -0.24));
  rod(T, V(-0.75, 0.7, 0.4), V(-0.82, 1.2, 0.42), 0.016, 0.01, M.dark, 4);
  // 포 방패: 앞에서 본 둥근 방패판 + 남빛 조준 틈
  T.add(mesh(facePlate([[-0.42, -0.18], [-0.46, 0.14], [-0.3, 0.36], [0.3, 0.36], [0.46, 0.14], [0.42, -0.18], [0.2, -0.3], [-0.2, -0.3]], 0.16, 0.03), M.hull, 0.62, 0.42, 0));
  T.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.14), M.glow, 0.71, 0.66, 0.26));
  // ── 곡사 포신: 포 방패 가운데 축에서 위로 치켜든다
  const P = new THREE.Group(); P.position.set(0.66, 0.45, 0); P.rotation.z = 0.42; T.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.7, 12).rotateZ(-Math.PI / 2), M.dark, 0.3, 0, 0));                    // 주퇴 덮개
  P.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.55, 12).rotateZ(-Math.PI / 2), M.dark, 1.3, 0, 0));                   // 포신
  for (const dy of [0.18, -0.18]) rod(P, V(0.05, dy, 0), V(1.0, dy * 0.8, 0), 0.045, 0.04, M.trim, 6);                     // 주퇴기 둘
  P.add(lit(new THREE.TorusGeometry(0.125, 0.02, 4, 12).rotateY(Math.PI / 2), M.glow, 0.85, 0, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.12, 12).rotateZ(-Math.PI / 2), M.hull, 1.5, 0, 0));                // 띠
  // 포구 제퇴기: 깎인 덩어리 + 옆 구멍 셋
  P.add(mesh(hull([[[[0.18, 0.15], [-0.14, 0.15], [-0.14, -0.15], [0.18, -0.15]], -0.15, 1], [[[0.18, 0.15], [-0.14, 0.15], [-0.14, -0.15], [0.18, -0.15]], 0.15, 1]]), M.dark, 2.14, 0, 0));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) P.add(lit(new THREE.BoxGeometry(0.05, 0.12, 0.02), M.rubber, 2.06 + k * 0.08, 0, s * 0.155));
  // ── 뒤: 땅에 박는 발톱 둘 (경첩 → 팔 → 넓적한 삽날)
  for (const s of [-1, 1]) {
    const a = V(-1.7, 0.62, s * 0.55), b = V(-2.1, 0.22, s * 0.62);
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8).rotateX(Math.PI / 2), M.dark, a.x, a.y, a.z));
    strut(g, a, b, taper(0.09, 0.07), 0.12, M.hull, AY, 0.02);
    const sp = mesh(prism([[0.0, 0.16], [0.14, 0.12], [0.1, -0.1], [-0.04, -0.14], [-0.12, 0.02]], 0.3, 0.02), M.dark, b.x, b.y, b.z); sp.rotation.z = -0.5; g.add(sp);
  }
  // ── 뒤 갑판: 포탄 받침(세운 포탄 넷) + 남빛 깃발
  g.add(mesh(prism([[-1.4, 1.0], [-1.4, 1.28], [-1.72, 1.28], [-1.72, 1.0]], 1.0, 0.02), M.dark));
  for (let i = 0; i < 4; i++) {
    const z = -0.36 + i * 0.24;
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 8), M.trim, -1.56, 1.38, z));
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.12, 8), M.hull, -1.56, 1.57, z));
  }
  rod(g, V(-1.62, 1.28, 0.62), V(-1.62, 1.86, 0.62), 0.02, 0.015, M.dark, 4);
  g.add(mesh(prism([[0, 0], [-0.42, -0.04], [-0.36, -0.16], [-0.42, -0.28], [0, -0.26]], 0.015, 0), M.banner, -1.62, 1.84, 0.62));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lgn_ironHowitzer: howitzer };
