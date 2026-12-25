/**
 * 5.114 시구르의 큰 도끼와 언 나무. 병력 모델(손에 든 도끼)과 연출(날아가는 도끼·쓰러지는 나무)이 같은 모양을 쓴다.
 * 도끼: 원점이 자루 가운데, 자루가 +y, 날이 +x. 나무: 밑동이 원점, 위가 +y, 키 1.
 */
import * as THREE from 'three';
import { glowMat } from './frontierModels';
import { TAU, V, kitMat, lit, mesh, prism, tube } from './shapeKit';

const wood = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0, flatShading: true }));
export function axeMats() {
  return {
    haft: wood(0x4e3a2c), wrap: wood(0x8f5a34), cord: wood(0xd8c7a4),
    steel: kitMat(new THREE.MeshStandardMaterial({ color: 0x8b9aa7, roughness: 0.45, metalness: 0.6, flatShading: true })),
    ice: kitMat(new THREE.MeshStandardMaterial({ color: 0xb9e6f4, roughness: 0.16, metalness: 0.15, flatShading: true, emissive: 0x2c7f9c, emissiveIntensity: 0.5 })),
    edge: glowMat(0xbff4ff, 2.2),
  };
}
export type AxeMats = ReturnType<typeof axeMats>;

/** 큰 도끼. L = 자루 길이, k = 날 크기 */
export function bigAxe(M: AxeMats, L = 1.9, k = 1): THREE.Group {
  const g = new THREE.Group(), top = L * 0.5;
  // 살짝 휜 자루: 세 토막 · 가죽 감은 손잡이 둘 · 끝 마디
  tube(g, V(-0.03, -top, 0), V(0.02, -top * 0.3, 0), 0.05 * k, 0.045 * k, M.haft, 7); tube(g, V(0.02, -top * 0.3, 0), V(0.02, top * 0.35, 0), 0.045 * k, 0.045 * k, M.haft, 7); tube(g, V(0.02, top * 0.35, 0), V(-0.02, top, 0), 0.045 * k, 0.05 * k, M.haft, 7);
  tube(g, V(-0.005, -top * 0.62, 0), V(0.018, -top * 0.32, 0), 0.058 * k, 0.056 * k, M.wrap, 7); tube(g, V(0.02, top * 0.02, 0), V(0.02, top * 0.26, 0), 0.056 * k, 0.056 * k, M.wrap, 7);
  g.add(mesh(new THREE.IcosahedronGeometry(0.085 * k, 0).scale(1, 0.8, 1), M.steel, -0.03, -top));
  // 날: 쇠 몸통 · 수염처럼 처진 얼음 날 · 빛나는 날끝 · 뒤쪽 뭉툭한 망치
  const h = new THREE.Group(); h.position.set(-0.01, top * 0.78, 0); h.scale.setScalar(k); g.add(h);
  h.add(mesh(prism([[-0.16, -0.12], [-0.16, 0.14], [0.02, 0.17], [0.2, 0.13], [0.2, -0.13], [0.02, -0.16]], 0.15, 0.03), M.steel));
  h.add(mesh(prism([[-0.27, -0.09], [-0.29, 0], [-0.27, 0.1], [-0.13, 0.08], [-0.13, -0.07]], 0.15, 0.035), M.steel));
  h.add(mesh(prism([[0.16, 0.12], [0.36, 0.3], [0.52, 0.35], [0.6, 0.12], [0.6, -0.16], [0.5, -0.46], [0.4, -0.36], [0.3, -0.18], [0.16, -0.12]], 0.09, 0.03), M.ice));
  h.add(lit(prism([[0.51, 0.37], [0.61, 0.14], [0.62, -0.17], [0.5, -0.5], [0.555, -0.16], [0.545, 0.12]], 0.035, 0.008), M.edge));
  // 날을 문 쇠 테 · 매듭 끈
  h.add(mesh(prism([[0.12, 0.15], [0.24, 0.2], [0.27, 0.02], [0.24, -0.18], [0.12, -0.15]], 0.125, 0.015), M.steel));
  for (const y of [-0.2, -0.26]) h.add(mesh(new THREE.TorusGeometry(0.062, 0.016, 4, 9).rotateX(Math.PI / 2), M.cord, 0.02, y));
  return g;
}

export function treeMats() {
  return { bark: wood(0x55463b), frost: wood(0xdcebf0), needle: wood(0x35594f), needle2: wood(0x4a7a6b), snow: wood(0xf1f8fb), cut: wood(0xd9b98a), ring: wood(0x9a7048), ice: axeMats().ice };
}
export type TreeMats = ReturnType<typeof treeMats>;
/**
 * 침엽수 가지 한 층: 줄기 둘레로 늘어진 가지 n 개. 바늘잎은 넓적하게, 위에는 눈이 얹히고, 끝에는 고드름이 달린다.
 * add 는 부품을 받아 놓는 쪽(나무 전체 또는 토막)이 준다. y 높이, r 줄기 반지름, w 가지 길이
 */
export function boughs(M: TreeMats, add: (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh, y: number, r: number, w: number, n: number, seed: number): void {
  const h = (a: number): number => { const v = Math.sin(a * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let q = 0; q < n; q++) {
    const a = (q + 0.5 * h(q + 40)) / n * TAU + seed, c = Math.cos(a), s = Math.sin(a), L = w * (0.78 + 0.44 * h(q)), dy = (h(q + 20) - 0.5) * w * 0.35, droop = -0.32 - 0.28 * h(q + 60);
    const b = add(new THREE.ConeGeometry(L * 0.34, L, 5).translate(0, L / 2, 0).rotateZ(-Math.PI / 2).scale(1, 0.42, 1), q % 2 ? M.needle : M.needle2, c * r * 0.5, y + dy, s * r * 0.5); b.rotation.set(0, -a, droop, 'YXZ');
    const k = add(new THREE.ConeGeometry(L * 0.24, L * 0.76, 5).translate(0, L * 0.4, 0).rotateZ(-Math.PI / 2).scale(1, 0.36, 1), M.snow, c * r * 0.5, y + dy + L * 0.085, s * r * 0.5); k.rotation.set(0, -a, droop + 0.05, 'YXZ');
    if (q % 3 === 0) add(new THREE.ConeGeometry(L * 0.045, L * 0.36, 4).rotateX(Math.PI), M.ice, c * L * 0.8, y + dy + Math.sin(droop) * L * 0.8 - L * 0.16, s * L * 0.8);
  }
}
/** 언 침엽수: 키 1. 밑동 r, 맨 아래 가지 길이 spread. 층마다 가지가 하나하나 늘어진다 */
export function iceTree(M: TreeMats, n = 8, r = 0.045, spread = 0.2): THREE.Group {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = mesh(geo, m, x, y, z); g.add(me); return me; };
  add(new THREE.CylinderGeometry(r * 0.25, r, 0.96, 9), M.bark, 0, 0.48); add(new THREE.CylinderGeometry(r * 0.27, r * 1.04, 0.9, 5, 1, false, 0.3, 2), M.frost, 0, 0.47);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; const f = add(new THREE.ConeGeometry(r * 0.4, r * 2.6, 5), M.bark, Math.cos(a) * r * 0.9, r * 0.5, Math.sin(a) * r * 0.9); f.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  for (let i = 0; i < n; i++) { const t = i / (n - 1); boughs(M, add, 0.2 + t * 0.7, r * (1 - t * 0.7), spread * (1 - t * 0.76), 9 - Math.round(t * 3), i + 1); }
  add(new THREE.ConeGeometry(0.018, 0.11, 6), M.needle2, 0, 0.97); add(new THREE.ConeGeometry(0.012, 0.06, 6), M.snow, 0, 1.0);
  return g;
}
/** 통나무 단면이 보이는 토막: 길이 L(x), 반지름 r */
export function logRound(M: TreeMats, L: number, r: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r, L, 11).rotateZ(Math.PI / 2), M.bark));
  for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.02, 11).rotateZ(Math.PI / 2), M.cut, s * (L / 2 + 0.004))); for (const q of [0.62, 0.34]) g.add(mesh(new THREE.TorusGeometry(r * q, r * 0.035, 3, 12).rotateY(Math.PI / 2), M.ring, s * (L / 2 + 0.014))); }
  g.add(mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, L * 0.8, 9, 1, false, Math.PI * 0.72, Math.PI * 0.56).rotateZ(Math.PI / 2), M.frost));
  return g;
}
