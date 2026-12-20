/**
 * 자석 견인차 (마그나 · 고철 유랑단, 다시 지음): 고물상 견인 트럭. 뒤에 단 기중기 끝 말굽 자석으로 쇳덩이를 끌고, 자력탄을 쏜다.
 * 예전에는 상자 차대에 상자 운전칸·짐칸을 얹었다 → 압착 기중기와 같은 말씨로 다시 짓는다:
 *  - 앞이 비스듬히 깎인 운전칸(노란 빛 앞유리 틈 · 쇠창살 그릴 · 지붕 주황 경광등 · 짝짝이로 덧댄 문짝), 노랑·검정 경고 띠 범퍼
 *  - 사다리 차대, 앞 바퀴 둘 · 뒤 두 겹 바퀴, 흙받이, 운전칸 뒤 예비 타이어
 *  - 짐칸 위 돌림판에 선 A자 기둥과 격자 붐(가로 버팀살), 유압 피스톤, 붐 끝 줄에 매달린 빨간 말굽 자석
 *  - 자석 끝(은빛 극)에 달라붙은 쇳조각들과 그 아래 노란 자기장 고리, 짐칸 앞에 쌓인 고철 평형추
 * 도색: 녹슨 갈색 · 짙은 쇠 · 노란 칠 · 빨간 자석 · 노란 자기장 빛.
 * 앞이 +x, 위가 +y. 바퀴 차량이라 서 있는 자세 하나만 쓴다.
 */
import * as THREE from 'three';
import { type P2, V, blob, facePlate, hull, kitMat, lit, mesh, prism, rod, strut, taper } from '../formKit';
import { glowMat } from '../frontierModels';

const rust = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0.45, flatShading: true }));
const paint = (hex: number, r = 0.6) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.3 }));
function mats() {
  return {
    body: rust(0x7a5a3a), dark: rust(0x3e3026), scrapA: rust(0x5a4636), scrapB: rust(0x7a3a2a), scrapC: rust(0x4e5650),
    tire: rust(0x2a2622), yel: paint(0xc9a030), red: paint(0xb03a2a), silver: paint(0xd8d8d0, 0.35), black: paint(0x1e1c1a, 0.7),
    glass: glowMat(0xffcf5a, 1.4), beacon: glowMat(0xff9a3a, 3.2),
    field: kitMat(new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffcf5a, emissiveIntensity: 1.6, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.4 })),
  };
}
type Mats = ReturnType<typeof mats>;

/** 바퀴: 굵은 타이어 + 노란 육각 휠 + 축 머리 */
function wheel(g: THREE.Group, M: Mats, x: number, z: number, r: number, w: number): void {
  g.add(mesh(new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2), M.tire, x, r, z));
  g.add(mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w * 1.06, 6).rotateX(Math.PI / 2), M.yel, x, r, z));
  g.add(mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 1.2, 6).rotateX(Math.PI / 2), M.dark, x, r, z));
}

function tow(): THREE.Group {
  const g = new THREE.Group(), M = mats();
  // ── 바퀴·흙받이
  for (const s of [-1, 1]) {
    wheel(g, M, 0.78, s * 0.6, 0.34, 0.26);
    wheel(g, M, -0.62, s * 0.56, 0.34, 0.22); wheel(g, M, -0.62, s * 0.78, 0.34, 0.18);
    g.add(mesh(prism([[0.4, 0.62], [0.56, 0.8], [1.0, 0.8], [1.16, 0.62], [1.1, 0.6], [0.96, 0.74], [0.6, 0.74], [0.46, 0.6]], 0.3, 0.01), M.dark, 0, 0, s * 0.6));
    g.add(mesh(prism([[-1.04, 0.7], [-0.2, 0.7], [-0.2, 0.76], [-1.04, 0.76]], 0.44, 0.01), M.dark, 0, 0, s * 0.66));
  }
  // ── 사다리 차대
  for (const s of [-1, 1]) g.add(mesh(prism([[1.15, 0.4], [1.15, 0.56], [-1.2, 0.56], [-1.2, 0.4]], 0.1, 0.01), M.dark, 0, 0, s * 0.34));
  // ── 운전칸: 앞이 비스듬히 깎인 덩어리 + 앞유리 틈 + 그릴 + 범퍼
  const CB: P2[] = [[0.36, 0.52], [0.36, -0.52], [-0.34, -0.54], [-0.34, 0.54]];
  const C = new THREE.Group(); C.position.set(0.68, 0.56, 0); g.add(C);
  C.add(mesh(hull([[CB.map(([x, z]) => [x + 0.14, z] as P2), 0, 1], [CB.map(([x, z]) => [x + 0.1, z] as P2), 0.5, 1], [CB.map(([x, z]) => [x - 0.08, z] as P2), 0.98, 0.9], [CB.map(([x, z]) => [x * 0.6 - 0.12, z] as P2), 1.06, 0.84]]), M.body));
  C.add(lit(facePlate([[-0.38, 0], [0.38, 0], [0.34, 0.18], [-0.34, 0.18]], 0.03, 0), M.glass, 0.36, 0.68, 0));    // 앞유리 틈 (빛)
  C.add(mesh(facePlate([[-0.4, 0.2], [0.4, 0.2], [0.36, 0.24], [-0.36, 0.24]], 0.06, 0), M.dark, 0.36, 0.66, 0));   // 차양
  C.add(mesh(facePlate([[-0.36, 0.05], [0.36, 0.05], [0.36, 0.42], [-0.36, 0.42]], 0.05, 0.01), M.dark, 0.5, 0, 0));    // 그릴 판
  for (let i = 0; i < 6; i++) C.add(mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), M.silver, 0.53, 0.24, -0.28 + i * 0.112));
  for (const s of [-1, 1]) C.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8).rotateZ(Math.PI / 2), M.glass, 0.53, 0.32, s * 0.44));
  for (let i = 0; i < 7; i++) C.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.16), i % 2 ? M.black : M.yel, 0.58, -0.04, -0.48 + i * 0.16));  // 경고 띠 범퍼
  // 짝짝이 덧댄 문짝 (옆) + 지붕 경광등
  for (const s of [-1, 1]) {
    const d = mesh(prism([[-0.26, 0.12], [0.22, 0.1], [0.2, 0.52], [-0.18, 0.56]], 0.04, 0.01), s > 0 ? M.scrapA : M.scrapC, 0.04, 0, s * 0.55); d.rotation.z = s * 0.04; C.add(d);
  }
  C.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 8), M.dark, -0.1, 1.09, 0));
  C.add(lit(new THREE.SphereGeometry(0.08, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.beacon, -0.1, 1.12, 0));
  // 운전칸 뒤 예비 타이어
  g.add(mesh(new THREE.TorusGeometry(0.22, 0.08, 6, 12).rotateY(Math.PI / 2), M.tire, 0.28, 1.15, 0));
  // ── 짐칸: 낮은 바닥 + 뒤 경고 띠 + 고철 평형추
  g.add(mesh(prism([[0.25, 0.58], [0.25, 0.74], [-1.12, 0.74], [-1.12, 0.58]], 1.08, 0.02), M.body));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 0.18), i % 2 ? M.black : M.yel, -1.14, 0.66, -0.45 + i * 0.18));
  g.add(mesh(blob([[0.1, 0.74, -0.42], [-0.3, 0.74, -0.45], [0.05, 1.02, -0.3], [-0.22, 0.96, -0.2], [-0.05, 0.74, -0.1], [-0.15, 1.1, -0.35]]), M.scrapA));
  g.add(mesh(blob([[0.12, 0.74, 0.44], [-0.28, 0.74, 0.4], [0.0, 0.98, 0.36], [-0.2, 1.04, 0.22], [0.08, 0.74, 0.16]]), M.scrapB));
  // ── 기중기: 돌림판 → A자 기둥 → 격자 붐 → 줄 → 자석
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 12), M.dark, -0.42, 0.8, 0));
  const top = V(-0.62, 1.95, 0), tip = V(-1.5, 2.02, 0);
  for (const s of [-1, 1]) strut(g, V(-0.3, 0.86, s * 0.24), top.clone().add(V(0, 0, s * 0.06)), taper(0.07, 0.05), 0.08, M.yel, V(1, 0, 0), 0.01);
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 8).rotateX(Math.PI / 2), M.dark, top.x, top.y, 0));
  for (const s of [-1, 1]) rod(g, top.clone().add(V(0, 0.06, s * 0.1)), tip.clone().add(V(0, 0.04, s * 0.06)), 0.04, 0.035, M.yel, 6);      // 붐 위 둘
  rod(g, top.clone().add(V(0, -0.1, 0)), tip.clone().add(V(0, -0.06, 0)), 0.04, 0.035, M.yel, 6);                                         // 붐 아래 하나
  for (let k = 0; k < 4; k++) {                                                                                                           // 버팀살 (지그재그)
    const a = top.clone().lerp(tip, k / 4).add(V(0, -0.1, 0)), b = top.clone().lerp(tip, (k + 1) / 4).add(V(0, 0.05, (k % 2 ? 1 : -1) * 0.09));
    rod(g, a, b, 0.018, 0.018, M.dark, 4);
  }
  rod(g, V(-0.55, 0.86, 0), top.clone().lerp(tip, 0.35).add(V(0, -0.12, 0)), 0.06, 0.04, M.silver, 8);                                   // 유압 피스톤
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8).rotateX(Math.PI / 2), M.dark, tip.x, tip.y, 0));
  rod(g, tip, V(tip.x, 1.56, 0), 0.015, 0.015, M.black, 4);                                                                               // 줄
  // 말굽 자석: 빨간 반원(열린 쪽 아래) + 다리 둘 + 은빛 극, 극에 붙은 쇳조각, 아래 자기장 고리
  const mx = tip.x, my = 1.42, r = 0.24;
  g.add(mesh(new THREE.TorusGeometry(r, 0.09, 6, 10, Math.PI), M.red, mx, my, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8), M.red, mx + s * r, my - 0.1, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 8), M.silver, mx + s * r, my - 0.25, 0));
  }
  g.add(mesh(new THREE.TetrahedronGeometry(0.1, 0), M.scrapC, mx - r - 0.04, my - 0.38, 0.05));
  g.add(mesh(new THREE.OctahedronGeometry(0.08, 0).scale(1.6, 0.6, 1), M.scrapA, mx + r + 0.02, my - 0.36, -0.04));
  g.add(lit(new THREE.TorusGeometry(0.3, 0.025, 4, 14).rotateX(Math.PI / 2), M.field, mx, my - 0.48, 0));
  g.add(lit(new THREE.TorusGeometry(0.2, 0.02, 4, 12).rotateX(Math.PI / 2), M.field, mx, my - 0.62, 0));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { mag_tow: tow };
