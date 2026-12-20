/**
 * 쇄빙 전차 (린네아 · 얼음 성소, 다시 지음): 깎은 성소 돌로 짓고 앞에 얼음 쟁기를 단 무거운 궤도 전차. 얼음 덩이를 던져 뭉친 적을 친다.
 * 예전에는 상자 차체에 원뿔 쐐기 하나와 상자 포탑을 얹었다 → 성소 수호상과 같은 말씨로 다시 짓는다:
 *  - 은빛 돌을 깎아 만든 낮은 차체(면이 보이게 깎임), 짙은 돌 궤도와 돌 바퀴, 궤도를 덮은 밝은 돌 덮개
 *  - 앞에 넓게 벌어진 얼음 쟁기(반투명 청록, 가운데 능선이 앞으로 솟는다)와 그 위 이음새의 성소 빛줄
 *  - 둥근 돌 북 포탑 위 얼음 결정 왕관, 짧고 굵은 투석 포신이 하늘로 들려 있고 포구에 장전된 얼음 덩이가 맺혀 있다
 *  - 뒤 갑판 돌 받침에 쌓아 둔 얼음 덩이 셋, 등줄기의 얼음 가시
 * 재질: 은빛 돌 · 짙은 돌 · 밝은 돌 테 · 반투명 청록 얼음 · 성소 청록빛.
 * 앞이 +x, 위가 +y. 궤도 차량이라 서 있는 자세 하나만 쓴다.
 */
import * as THREE from 'three';
import { type P2, V, blob, hull, kitMat, lit, mesh, prism, rod } from '../formKit';
import { glowMat } from '../frontierModels';

const stone = (hex: number, r = 0.7) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.15, flatShading: true }));
const iceM = (hex: number, op = 0.82, e = 0.1) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.15, metalness: 0.05, emissive: hex, emissiveIntensity: e, transparent: true, opacity: op, flatShading: true }));
function mats() {
  return {
    body: stone(0x8ea2a6), dark: stone(0x34464a), pale: stone(0xcfdcdc, 0.5), mid: stone(0x6c8286),
    ice: iceM(0x9fe8dc, 0.8, 0.08), iceB: iceM(0xc8fff4, 0.88, 0.12), plow: iceM(0x5fc8bc, 0.86, 0.14),
    glow: glowMat(0x8ff0dc, 2.6),
  };
}
type Mats = ReturnType<typeof mats>;

/** 얼음 결정: 육각 기둥 + 뾰족한 끝 (축 n 쪽으로) */
function crystal(g: THREE.Object3D, m: THREE.Material, p: THREE.Vector3, n: THREE.Vector3, len: number, r: number): void {
  const o = new THREE.Group(); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().normalize()); g.add(o);
  o.add(mesh(new THREE.CylinderGeometry(r, r * 0.9, len * 0.65, 6), m, 0, len * 0.325, 0));
  o.add(mesh(new THREE.ConeGeometry(r, len * 0.35, 6), m, 0, len * 0.825, 0));
}
/** 얼음 덩이 (깎인 돌멩이 모양) */
const chunk = (M: Mats, r: number, seed: number) => {
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < 10; i++) { const a = i * 2.4 + seed, b = Math.sin(i * 1.7 + seed) * 1.2; pts.push([Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r * 0.85, Math.sin(a) * Math.cos(b) * r]); }
  return mesh(blob(pts), M.iceB);
};

function breaker(): THREE.Group {
  const g = new THREE.Group(), M = mats();
  // ── 궤도: 짙은 돌 띠 + 돌 바퀴 넷 + 밝은 돌 덮개(가장자리에 작은 결정)
  const TR: P2[] = [[1.3, 0.2], [1.12, 0.54], [-1.35, 0.54], [-1.55, 0.28], [-1.42, 0.04], [1.1, 0.04]];
  for (const s of [-1, 1]) {
    g.add(mesh(prism(TR, 0.56, 0.05), M.dark, 0, 0, s * 1.02));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8).rotateX(Math.PI / 2), M.mid, -1.0 + i * 0.66, 0.25, s * 1.31));
    g.add(mesh(prism([[1.4, 0.48], [1.2, 0.78], [-1.4, 0.78], [-1.66, 0.52], [-1.5, 0.44], [1.3, 0.44]], 0.66, 0.04), M.pale, 0, 0.02, s * 1.03));
    for (const x of [-1.1, -0.4, 0.3]) crystal(g, M.ice, V(x, 0.8, s * 1.3), V(0, 1, s * 0.9), 0.32, 0.06);
  }
  // ── 차체: 깎인 돌 덩어리 (앞이 낮게 내려간다)
  const HB: P2[] = [[1.0, 0.78], [1.15, 0], [1.0, -0.78], [-1.5, -0.82], [-1.62, 0], [-1.5, 0.82]];
  g.add(mesh(hull([[HB, 0.4, 0.9], [HB, 0.85, 1], [HB.map(([x, z]) => [x - 0.25, z] as P2), 1.2, 0.86]]), M.body));
  // ── 얼음 쟁기: 넓게 벌어진 V 판 (가운데 능선이 앞으로), 위 이음새 빛줄
  const plow = blob([
    [2.0, 0.22, 0], [1.75, 0.95, 0], [1.05, 0.18, 1.2], [1.05, 0.18, -1.2], [1.0, 1.0, 1.05], [1.0, 1.0, -1.05],
    [0.9, 0.3, 1.0], [0.9, 0.3, -1.0], [0.85, 0.95, 0.9], [0.85, 0.95, -0.9], [1.55, 0.12, 0.45], [1.55, 0.12, -0.45],
  ]);
  g.add(mesh(plow, M.plow));
  g.add(mesh(blob([[2.06, 0.3, 0], [1.82, 1.02, 0], [1.6, 0.5, 0.12], [1.6, 0.5, -0.12], [1.5, 1.0, 0.1], [1.5, 1.0, -0.1]]), M.iceB));   // 가운데 능선
  for (const s of [-1, 1]) {
    const a = V(0.98, 1.04, s * 0.98), b = V(1.72, 0.98, s * 0.06), d = b.clone().sub(a);
    const o = lit(new THREE.BoxGeometry(d.length(), 0.04, 0.04), M.glow); o.position.copy(a).lerp(b, 0.5); o.rotation.y = -Math.atan2(d.z, d.x); g.add(o);
  }
  // ── 포탑: 둥근 돌 북 + 결정 왕관 + 투석 포신 (위로 들린 짧고 굵은 통, 포구에 얼음 덩이)
  const T = new THREE.Group(); T.position.set(-0.35, 1.18, 0); g.add(T);
  T.add(mesh(new THREE.CylinderGeometry(0.66, 0.74, 0.42, 8), M.mid, 0, 0.21, 0));
  T.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 8), M.pale, 0, 0.44, 0));
  T.add(lit(new THREE.TorusGeometry(0.75, 0.025, 3, 8).rotateX(Math.PI / 2), M.glow, 0, 0.2, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5; if (Math.cos(a) > 0.6) continue;
    crystal(T, M.ice, V(Math.cos(a) * 0.6, 0.46, Math.sin(a) * 0.6), V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35), 0.36 + (i % 2) * 0.12, 0.07);
  }
  const P = new THREE.Group(); P.position.set(0.15, 0.6, 0); P.rotation.z = 0.62; T.add(P);
  for (const s of [-1, 1]) T.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8).rotateX(Math.PI / 2), M.dark, 0.15, 0.6, s * 0.36));  // 포 귀
  P.add(mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.9, 8).rotateZ(-Math.PI / 2), M.body, 0.3, 0, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 8).rotateZ(-Math.PI / 2), M.pale, 0.78, 0, 0));
  P.add(lit(new THREE.TorusGeometry(0.29, 0.02, 3, 8).rotateY(Math.PI / 2), M.glow, 0.5, 0, 0));
  const ball = chunk(M, 0.24, 1.3); ball.position.set(0.86, 0.04, 0); P.add(ball);
  // ── 뒤 갑판: 돌 받침의 얼음 덩이 셋 + 등줄기 얼음 가시
  g.add(mesh(prism([[-1.0, 1.05], [-1.0, 1.25], [-1.55, 1.2], [-1.55, 1.0]], 1.2, 0.03), M.dark));
  [[-1.25, 0.34, 2.1], [-1.25, -0.34, 3.4], [-1.3, 0, 0.6]].forEach(([x, z, sd], i) => { const c = chunk(M, i === 2 ? 0.2 : 0.17, sd); c.position.set(x, 1.38 + (i === 2 ? 0.12 : 0), z); g.add(c); });
  for (const x of [0.55, 0.25]) crystal(g, M.ice, V(x, 1.15, 0), V(-0.3, 1, 0), 0.3, 0.06);
  rod(g, V(-1.6, 0.5, 0), V(-1.7, 0.5, 0), 0.08, 0.08, M.dark, 6);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lin_breaker: breaker };
