/**
 * 이르마 부대 (폭풍족의 벼락 관측대, 5.191). 앞이 +x, 위가 +y.
 * 타마르의 뱃사람들과 달리 두꺼운 가죽 앞치마와 높은 깃, 머리에 짧은 구리 침을 단 투구를 쓴다. 푸른빛은 전기가 담긴 곳에만 있다.
 *  - ir_warder 구리 방패병: 몸을 거의 가리는 세로로 긴 구리 방패, 오른손에 짧은 구리 곤봉. 방패로 밀치며 내려친다.
 *  - ir_gunner 전기 총수: 등에 전기병, 두 손에 구리 줄을 감은 긴 총. 총부리가 둥근 구슬이다.
 *  - ir_cannon 벼락포: 큰 바퀴 둘에 얹은 뭉툭한 구리 대포. 포신에 굵은 줄이 감기고 끝에 구슬, 뒤에 전기병 셋과 높은 침.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, prism, slab, tube, type P2 } from '../shapeKit';
import { coil, jar, sailCape, sash, stormMats, type StormMats } from '../stormKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

/** 구리 침이 솟은 둥근 투구와 높은 깃 */
function helm(up: THREE.Object3D, m: StormMats, x: number, y: number, r: number, spike: number): void {
  up.add(mesh(hull([[oval(10, r * 1.12, r * 1.08), y], [oval(10, r * 1.08, r * 1.04), y + r * 0.45], [oval(10, r * 0.78, r * 0.76), y + r * 0.85], [oval(10, r * 0.3, r * 0.3), y + r * 1.08]]), m.copper, x, 0, 0));
  up.add(mesh(new THREE.TorusGeometry(1, 0.13, 4, 14).rotateX(Math.PI / 2).scale(r * 1.16, r * 0.9, r * 1.12), m.copper2, x, y + r * 0.04, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.012, 0.024, spike, 6), m.copper2, x, y + r * 1.05 + spike / 2, 0));
  up.add(lit(new THREE.SphereGeometry(0.03, 6, 4), m.spark, x, y + r * 1.05 + spike, 0));
}

/* ═════════════ 구리 방패병 ═════════════ */

function warder(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.03), hipY = 0.76 + bob - 0.05 * k.on;
  legs(g, ph, { hipY, hipX: 0.08 * k.on * k.lunge, hipZ: 0.125, footZ: 0.17, L1: 0.38, L2: 0.37, w: 0.1, stride: 0.56, duty: 0.6, lift: 0.12, split: 0.2 * k.on, thigh: m.cloth2, shin: m.copper2, boot: m.leather2, knee: m.copper, boot3: [0.31, 0.14, 0.14] });
  const up = upperBody(g, ph, hipY, k.n(-0.06, 0.06, -0.26), 0.07);
  up.rotation.y += k.n(0, 0.4, -0.3);
  // 두꺼운 가죽 앞치마 · 겹구리 가슴판 · 높은 깃
  up.add(mesh(hull([[oval(9, 0.2, 0.25), -0.16], [oval(9, 0.19, 0.24), 0.04], [oval(9, 0.18, 0.21), 0.12]]), m.leather));
  up.add(mesh(prism([[0.19, 0.06], [0.23, -0.12], [0.24, -0.42], [0.2, -0.42], [0.16, -0.1]], 0.3, 0.014), m.leather2));
  sash(up, m, 0.1, 0.19, 0.225, sw * 0.12);
  up.add(mesh(hull([[oval(9, 0.18, 0.21), 0.11], [oval(9, 0.22, 0.29, 1.1), 0.4], [oval(9, 0.18, 0.26), 0.57], [oval(9, 0.11, 0.13), 0.64]]), m.cloth));
  for (let i = 0; i < 3; i++) up.add(mesh(hull([[oval(9, 0.215 - i * 0.004, 0.27), 0.2 + i * 0.12], [oval(9, 0.24 - i * 0.004, 0.285), 0.29 + i * 0.12]]), i % 2 ? m.copper2 : m.copper));
  up.add(mesh(hull([[oval(9, 0.14, 0.17), 0.58], [oval(9, 0.18, 0.2, 0.7), 0.75]]), m.leather));
  for (const z of [-1, 1]) for (let i = 0; i < 2; i++) up.add(mesh(hull([[oval(8, 0.15 - i * 0.03, 0.13 - i * 0.02), 0], [oval(8, 0.08, 0.06), 0.09]]), i ? m.copper2 : m.copper, 0, 0.47 + i * 0.055, z * (0.3 - i * 0.02)));
  sailCape(up, m, 0.56, 0.2, 0.46, k.n(0.14, 0.08, 0.26) + (walk ? 0.08 : 0), 0.5 + sw * 0.5);
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.115, 0.135, 0.11), m.skin, 0.03, 0.78, 0));
  face(up, m.skin, m.hair, 0.03, 0.78, 0.115, 0.13, 0.11);
  helm(up, m, 0.02, 0.83, 0.125, 0.2);
  up.updateMatrixWorld(true);
  // 방패: 몸 앞 왼쪽. 때릴 때 앞으로 밀친다
  const D = new THREE.Group(); D.position.set(k.n(0.42, 0.3, 0.62) - sw * 0.015, k.n(0.86, 0.95, 0.9) + bob * 0.6, k.n(0.16, 0.2, 0.06)); D.rotation.set(0, k.n(-0.12, -0.3, 0.05), k.n(0.05, 0.14, -0.12)); g.add(D);
  const plate: P2[] = [[0, 0.62], [0.22, 0.55], [0.31, 0.36], [0.31, -0.34], [0.2, -0.58], [0, -0.68], [-0.2, -0.58], [-0.31, -0.34], [-0.31, 0.36], [-0.22, 0.55]];
  const flat = (s: number, th: number) => prism(plate.map(([x, y]) => [x * s, y * s] as P2), th, 0.014).rotateY(Math.PI / 2);
  D.add(mesh(flat(1, 0.05), m.copper2)); D.add(mesh(flat(0.88, 0.05), m.copper, 0.028, 0, 0));
  D.add(mesh(prism([[0.02, 0.44], [-0.13, 0.02], [0.0, 0.02], [-0.06, -0.4], [0.14, 0.1], [0.01, 0.1]], 0.03, 0.006).rotateY(-Math.PI / 2), m.sail, 0.068, 0, 0));
  for (const y of [0.4, -0.34]) for (const z of [-0.2, 0.2]) D.add(mesh(new THREE.SphereGeometry(0.032, 6, 4), m.copper2, 0.06, y, z));
  tube(D, V(0, 0.6, 0), V(0, 0.8, 0), 0.02, 0.012, m.copper2, 6); D.add(lit(new THREE.SphereGeometry(0.036, 6, 4), m.spark, 0, 0.82, 0));
  D.updateMatrixWorld(true);
  // 곤봉: 뒤로 들었다 앞으로 내려친다
  const C = new THREE.Group(); C.position.set(k.n(0.2, -0.1, 0.54), k.n(0.94, 1.5, 1.02) + bob, k.n(-0.4, -0.38, -0.2)); C.rotation.set(0, 0, k.n(-0.7 + sw * 0.08, 0.7, -1.5)); g.add(C);
  C.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.34, 7), m.leather2, 0, 0, 0)); C.add(mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.36, 8), m.copper2, 0, 0.34, 0));
  coil(C, m, 0, 0.26, 0, 0.055, 4, 0.06, 0.016); C.add(mesh(new THREE.SphereGeometry(0.075, 9, 6), m.copper, 0, 0.56, 0)); C.add(lit(new THREE.OctahedronGeometry(0.03, 0), m.spark, 0, 0.655, 0));
  C.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.53, 0.28), D.localToWorld(V(-0.05, 0.02, 0)), 0.3, 0.3, V(-0.4, -1, 0.7), 0.078, m.cloth, m.leather, m.leather2, 0.07);
  arm(g, w2(up, 0, 0.53, -0.28), C.localToWorld(V(0, 0, 0)), 0.3, 0.31, V(-0.3, -1, -0.7), 0.078, m.cloth, m.copper2, m.leather2, 0.07);
  return g;
}

/* ═════════════ 전기 총수 ═════════════ */

function gunner(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.032), hipY = 0.92 + bob - 0.09 * k.on;
  legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.14, L1: 0.43, L2: 0.42, w: 0.072, stride: 0.72, duty: 0.58, lift: 0.15, split: 0.24 * k.on, thigh: m.cloth, shin: m.leather2, boot: m.leather2, knee: m.copper2, boot3: [0.28, 0.12, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.05, -0.05, 0.13), 0.07);
  // 무릎까지 오는 갈라진 긴 외투 · 구리 단추 두 줄 · 높은 깃
  for (const z of [-1, 1]) { const o = mesh(hull([[[[-0.14, -0.13], [0.13, -0.13], [0.15, 0.02], [-0.14, 0.02]] as P2[], 0], [[[-0.2, -0.12], [0.18, -0.13], [0.2, 0.08], [-0.2, 0.08]] as P2[], -0.42]]), m.leather, 0, 0.1, z * 0.12); if (z < 0) o.scale.z = -1; o.rotation.z = z * sw * 0.12; up.add(o); }
  sash(up, m, 0.09, 0.145, 0.175, sw * 0.14);
  up.add(mesh(hull([[oval(8, 0.135, 0.165), 0.08], [oval(8, 0.155, 0.205, 1.1), 0.38], [oval(8, 0.13, 0.19), 0.55], [oval(8, 0.08, 0.1), 0.62]]), m.leather));
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) up.add(mesh(new THREE.SphereGeometry(0.021, 6, 4), m.copper, 0.163 - Math.abs(i - 1.4) * 0.008, 0.2 + i * 0.12, z * 0.07));
  up.add(mesh(hull([[oval(8, 0.1, 0.12), 0.56], [oval(8, 0.14, 0.155, 0.75), 0.73]]), m.leather2));
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(8, 0.11, 0.095), 0], [oval(8, 0.05, 0.045), 0.085]]), m.copper, 0, 0.51, s * 0.22));
  // 등의 전기병과 어깨로 넘어오는 줄
  up.add(mesh(new THREE.BoxGeometry(0.09, 0.34, 0.26), m.leather2, -0.18, 0.34, 0)); jar(up, m, -0.27, 0.16, 0, 0.115, 0.44);
  // 머리: 구리 침 투구 · 둥근 물안경
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.1, 0.125, 0.097), m.skin, 0.02, 0.8, 0));
  face(up, m.skin, m.hair, 0.02, 0.79, 0.1, 0.12, 0.097);
  for (const s of [-1, 1]) { up.add(mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.045, 9).rotateZ(-Math.PI / 2), m.copper2, 0.106, 0.82, s * 0.042)); up.add(lit(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 8).rotateZ(-Math.PI / 2), m.volt, 0.131, 0.82, s * 0.042)); }
  helm(up, m, 0.01, 0.855, 0.108, 0.26);
  up.updateMatrixWorld(true);
  // 긴 총: 걸을 때는 비스듬히 안고, 쏠 때는 겨눈다
  const G = new THREE.Group(); G.position.set(k.n(0.13, 0.23, 0.12), k.n(1.12, 1.36, 1.39) + bob * 0.7, k.n(0.12, 0.09, 0.09)); G.rotation.set(0, k.n(-0.32, 0, 0), k.n(0.52 + sw * 0.03, 0, 0.1)); g.add(G);
  G.add(mesh(prism([[-0.4, -0.16], [-0.43, 0.0], [-0.12, 0.05], [0.34, 0.05], [0.34, -0.05], [-0.02, -0.06], [-0.2, -0.11]], 0.08, 0.013), m.wood));
  G.add(mesh(prism([[0, -0.05], [0.07, -0.05], [0.03, -0.18], [-0.03, -0.18]], 0.05, 0.01), m.leather2));
  G.add(mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.98, 8).rotateZ(-Math.PI / 2), m.iron, 0.72, 0.02, 0));
  G.add(lit(new THREE.CylinderGeometry(0.044, 0.044, 0.5, 8).rotateZ(-Math.PI / 2), m.volt, 0.62, 0.02, 0));
  for (let i = 0; i < 9; i++) G.add(mesh(new THREE.TorusGeometry(0.064, 0.016, 4, 10).rotateY(Math.PI / 2), i % 4 ? m.copper : m.copper2, 0.38 + i * 0.06, 0.02, 0));
  for (const x of [1.02, 1.1]) G.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.022, 10).rotateZ(-Math.PI / 2), m.copper2, x, 0.02, 0));
  G.add(mesh(new THREE.SphereGeometry(0.066, 9, 7), m.copper, 1.22, 0.02, 0)); G.add(lit(new THREE.SphereGeometry(k.n(0.03, 0.05, 0.08), 7, 5), m.spark, 1.3, 0.02, 0));
  G.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => G.localToWorld(V(x, y, z)), back = up.localToWorld(V(-0.27, 0.6, 0)), mid = up.localToWorld(V(-0.05, 0.68, -0.26));
  tube(g, back, mid, 0.018, 0.018, m.copper2, 5); tube(g, mid, at(0.3, 0.05, -0.03), 0.018, 0.018, m.copper2, 5);
  arm(g, w2(up, 0, 0.54, 0.21), at(0.01, -0.1, 0.02), 0.3, 0.3, V(-0.3, -1, 0.7), 0.056, m.leather, m.leather, m.leather2, 0.06);
  arm(g, w2(up, 0, 0.54, -0.21), at(0.3, -0.05, -0.02), 0.32, 0.33, V(-0.1, -1, -0.6), 0.056, m.leather, m.leather, m.leather2, 0.06);
  return g;
}

/* ═════════════ 벼락포 ═════════════ */

const WHEEL = 0.46;
function cannon(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const kick = k.n(0, 0.03, -0.2), B = new THREE.Group(); B.position.set(kick * 0.35, walk ? Math.sin(a * 2) * 0.012 : 0, 0); B.rotation.z = walk ? Math.sin(a) * 0.01 : 0; g.add(B);
  const wheel = (x: number, z: number, r: number, w: number, n: number) => {
    const o = new THREE.Group(); o.position.set(x + kick * 0.35, r, z); o.rotation.z = -a * (WHEEL / r); g.add(o);
    o.add(mesh(new THREE.TorusGeometry(r * 0.88, r * 0.12, 6, 20), m.iron), mesh(new THREE.TorusGeometry(r * 0.74, r * 0.05, 4, 20), m.copper), mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.22, w, 10).rotateX(Math.PI / 2), m.copper));
    for (let i = 0; i < n; i++) { const q = (i / n) * TAU; tube(o, V(0, 0, 0), V(Math.cos(q) * r * 0.82, Math.sin(q) * r * 0.82, 0), r * 0.065, r * 0.05, m.wood, 5); }
  };
  for (const z of [-1, 1]) { wheel(0.22, z * 0.56, WHEEL, 0.2, 8); wheel(-0.86, z * 0.3, 0.22, 0.14, 5); }
  tube(g, V(0.22 + kick * 0.35, WHEEL, -0.55), V(0.22 + kick * 0.35, WHEEL, 0.55), 0.05, 0.05, m.iron, 7); tube(g, V(-0.86 + kick * 0.35, 0.22, -0.3), V(-0.86 + kick * 0.35, 0.22, 0.3), 0.032, 0.032, m.iron, 6);
  // 받침: 양옆 나무 볼과 뒤로 뻗은 마루
  for (const z of [-1, 1]) B.add(mesh(prism([[0.6, 0.5], [0.52, 0.86], [0.2, 0.98], [-0.1, 0.84], [-1.02, 0.44], [-1.06, 0.3], [-0.2, 0.42], [0.4, 0.4]], 0.09, 0.016), m.wood, 0, 0, z * 0.29));
  B.add(mesh(slab([[-0.2, 0.27], [-1.0, 0.27], [-1.0, -0.27], [-0.2, -0.27]], 0.05, 0.01), m.wood2, 0, 0.46, 0));
  for (const x of [0.42, -0.35, -0.92]) tube(B, V(x, x > 0 ? 0.6 : 0.5, -0.3), V(x, x > 0 ? 0.6 : 0.5, 0.3), 0.03, 0.03, m.copper2, 6);
  for (const z of [-1, 1]) B.add(mesh(prism([[0.46, 0.8], [0.2, 0.92], [-0.06, 0.8], [0.2, 0.72]], 0.02, 0.005), m.copper, 0, 0, z * 0.345));
  // 포신: 굵은 줄이 감긴 뭉툭한 구리 통. 쏘면 뒤로 밀린다
  const T = new THREE.Group(); T.position.set(0.2, 1.0, 0); T.rotation.z = k.n(0.2, 0.26, 0.34); B.add(T); const R = new THREE.Group(); R.position.x = kick; T.add(R);
  const pipe = (r0: number, r1: number, x0: number, x1: number, mat: THREE.Material) => R.add(mesh(new THREE.CylinderGeometry(r1, r0, x1 - x0, 12).rotateZ(-Math.PI / 2), mat, (x0 + x1) / 2, 0, 0));
  pipe(0.2, 0.25, -0.62, -0.42, m.copper2); pipe(0.26, 0.26, -0.42, 0.02, m.copper); pipe(0.17, 0.15, 0.02, 0.92, m.iron); pipe(0.29, 0.29, -0.06, 0.02, m.copper2);
  R.add(lit(new THREE.CylinderGeometry(0.19, 0.2, 0.66, 12).rotateZ(-Math.PI / 2), m.volt, 0.42, 0, 0));
  for (let i = 0; i < 8; i++) R.add(mesh(new THREE.TorusGeometry(0.235 - i * 0.003, 0.034, 5, 14).rotateY(Math.PI / 2), i % 3 ? m.copper : m.copper2, 0.12 + i * 0.09, 0, 0));
  pipe(0.24, 0.24, 0.86, 0.91, m.copper2); pipe(0.2, 0.2, 0.96, 1.0, m.copper2);
  R.add(mesh(new THREE.SphereGeometry(0.17, 11, 8), m.copper, 1.12, 0, 0)); R.add(lit(new THREE.SphereGeometry(k.n(0.06, 0.12, 0.17), 8, 6), m.spark, 1.29, 0, 0));
  R.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), m.copper, -0.68, 0, 0));
  // 뒤쪽: 전기병 셋과 줄 · 높은 침과 작은 돛천 깃발
  for (const [x, z] of [[-0.52, 0.15], [-0.52, -0.15], [-0.8, 0]] as const) { jar(B, m, x, 0.5, z, 0.105, 0.36); tube(B, V(x, 0.84, z), V(-0.34, 0.86, z * 0.6), 0.016, 0.016, m.copper2, 4); }
  tube(B, V(-0.98, 0.44, 0), V(-1.12, 1.84, 0), 0.028, 0.012, m.copper2, 6); B.add(lit(new THREE.SphereGeometry(0.05, 7, 5), m.spark, -1.125, 1.9, 0)); coil(B, m, -1.105, 1.66, 0, 0.042, 3, 0.036, 0.012);
  const f = mesh(prism([[0, 0.12], [-0.42, 0.05], [-0.32, 0], [-0.42, -0.07], [0, -0.12]], 0.014, 0.003), m.sail2, -1.1, 1.44, 0); f.rotation.y = 0.35 + Math.sin(a) * 0.15; B.add(f);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ir_warder: warder, ir_gunner: gunner, ir_cannon: cannon };
