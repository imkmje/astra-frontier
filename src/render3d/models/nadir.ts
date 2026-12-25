/* 5.106 나디르 (위상 · 거꾸로 걷는 이) 병력. 앞 = +x, 위 = +y. 자세마다 조각 수가 같다.
 * 위상 집안의 빛을 먹는 검은 면과 별빛 허공은 같고, 나디르 병사만의 표시는 '위아래가 뒤집힘'이다: 위가 넓고 아래로 갈수록 뾰족하며, 돌조각이 아래에서 위로 떨어진다.
 * 추 파수꾼: 빛줄에 매단 큰 검은 추를 휘두른다 · 낙하 사수: 머리 위로 떨어지는 돌을 붙들었다 던진다 · 거꾸로 선 탑: 뒤집혀 떠 있는 탑. 칠 때 통째로 땅을 찍는다 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { AY, TAU, V, cut, hotMat, hull, joint, kitMat, lit, mesh, ring, rod, seg, strut, AZ, type P2 } from '../formKit';

const CYAN = 0x7fe9ff;
const mats = () => ({
  body: kitMat(new THREE.MeshStandardMaterial({ color: 0x1a2032, roughness: 0.8, metalness: 0.25, flatShading: true })),
  slab: kitMat(new THREE.MeshStandardMaterial({ color: 0x3b4560, roughness: 0.75, metalness: 0.15, flatShading: true })),
  weight: kitMat(new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.35, metalness: 0.85, flatShading: true })),
  hole: kitMat(new THREE.MeshStandardMaterial({ color: 0x03050c, emissive: 0x15265a, emissiveIntensity: 1.2, roughness: 1 })),
  seam: hotMat(CYAN, 2),
  star: hotMat(0xeafcff, 2.6),
});
type MM = ReturnType<typeof mats>;
const poly = (r: number, n = 6, sq = 1): P2[] => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r * sq] as P2; });

/** 위로 떨어지는 돌조각 n 개: 걸음 박자에 맞춰 아래에서 위로 흐른다 */
function rising(g: THREE.Object3D, M: MM, r: number, y0: number, h: number, n: number, ph: number, size: number): void {
  const t = ph >= 0 ? ph : 0.2;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, k = (t + i / n) % 1, s = size * Math.max(0.02, Math.sin(k * Math.PI)) * (0.7 + (i % 3) * 0.25);
    const o = mesh(new THREE.DodecahedronGeometry(s, 0), M.slab, Math.cos(a) * r, y0 + k * h, Math.sin(a) * r); o.rotation.set(a, k * 3, 0); g.add(o);
  }
}
/** 뒤집힌 몸: 아래 끝이 뾰족하고 위로 갈수록 넓다. 두 군데가 갈라져 별빛 허공과 솔기가 보인다 */
function taperBody(g: THREE.Object3D, M: MM, y: number, h: number, r: number, sq: number): void {
  const p = [[0.02, 0.3], [0.36, 0.62], [0.68, 1]] as const;
  p.forEach(([a, b], i) => {
    const r0 = r * (0.08 + a * 0.75), r1 = r * (0.08 + b * 0.92), dz = (i % 2 ? 1 : -1) * r * 0.08;
    g.add(mesh(hull([[poly(r0, 6, sq), y + a * h], [poly(r1, 6, sq), y + b * h]]), i === 2 ? M.slab : M.body, 0, 0, dz));
    if (i < 2) { g.add(mesh(new THREE.CylinderGeometry(r1 * 0.72, r1 * 0.72, h * 0.08, 6), M.hole, 0, y + (b + 0.03) * h, 0)); ring(g, V(0, y + (b + 0.03) * h, 0), AY, r1 * 0.9, M.seam, r * 0.045, 6); }
  });
}
/** 머리: 거꾸로 매달린 물방울꼴 추 (얼굴 없음). 위쪽 판에 매달려 있다 */
function bobHead(g: THREE.Object3D, M: MM, y: number, r: number): void {
  g.add(mesh(hull([[poly(r * 1.5), y + r * 1.35], [poly(r * 1.35), y + r * 1.62]]), M.slab));
  ring(g, V(0, y + r * 1.3, 0), AY, r * 1.2, M.seam, r * 0.1, 6);
  g.add(mesh(hull([[poly(r * 0.1), y - r * 1.1], [poly(r * 0.85), y + r * 0.25], [poly(r * 0.6), y + r * 1.0]]), M.weight));
  g.add(lit(new THREE.SphereGeometry(r * 0.17, 8, 6), M.star, r * 0.6, y - r * 0.05, 0));
}
function arm(g: THREE.Object3D, M: MM, S: THREE.Vector3, H: THREE.Vector3, L: number, pole: THREE.Vector3, w: number): void {
  const el = joint(S, H, L, L, pole), [a0, a1] = cut(S, el, 0.02), [b0, b1] = cut(el, H, 0.02);
  strut(g, a0, a1, seg(w), w * 1.5, M.body, AZ); strut(g, b0, b1, seg(w * 0.9), w * 1.4, M.slab, AZ);
  g.add(lit(new THREE.OctahedronGeometry(w * 0.7, 0), M.seam, el.x, el.y, el.z));
}

/** 추 파수꾼 */
function plumb(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const y = 0.16 + (ph >= 0 ? Math.sin(ph * TAU) * 0.04 : 0);
  const b = new THREE.Group(); b.position.set(k.n(0, -0.08, 0.14) * (k.on ? k.lunge : 1), 0, 0); b.rotation.z = k.n(ph >= 0 ? -0.1 : 0, 0.14, -0.22); b.rotation.y = k.n(0, 0.4, -0.35); g.add(b);
  taperBody(b, M, y, 0.92, 0.33, 1.15); bobHead(b, M, y + 1.12, 0.125);
  for (const s of [-1, 1]) b.add(mesh(hull([[poly(0.09), y + 0.8], [poly(0.17), y + 0.98]]), M.slab, 0, 0, s * 0.36));
  // 추: 두 손으로 쥔 빛줄 끝에 매달려 있다. 휘두르면 줄이 팽팽히 펴진다
  const H = k.v(V(0.34, y + 0.78, 0.04), V(-0.02, y + 1.12, 0.3), V(0.5, y + 0.72, -0.08)), W = k.v(V(0.5, y + 0.24, 0.06), V(-0.55, y + 1.42, 0.42), V(1.02, y + 0.12, -0.2));
  arm(b, M, V(0.02, y + 0.86, 0.32), H.clone().add(V(0, 0.03, 0.04)), 0.27, V(0, -1, 0.7), 0.045);
  arm(b, M, V(0.02, y + 0.86, -0.32), H.clone().add(V(0, -0.03, -0.04)), 0.27, V(0, -1, -0.7), 0.045);
  rod(b, H, W, 0.014, 0.014, M.seam, 5, true);
  const w = new THREE.Group(); w.position.copy(W); w.quaternion.setFromUnitVectors(V(0, -1, 0), W.clone().sub(H).normalize()); b.add(w);
  w.add(mesh(hull([[poly(0.03), -0.24], [poly(0.2), 0.0], [poly(0.2), 0.08], [poly(0.09), 0.18]]), M.weight)); ring(w, V(0, 0.04, 0), AY, 0.205, M.seam, 0.018, 6);
  rising(b, M, 0.34, 0.05, 0.6, 4, ph, 0.045);
  return g;
}

/** 낙하 사수 */
function slinger(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const y = 0.3 + (ph >= 0 ? Math.sin(ph * TAU) * 0.05 : 0);
  const b = new THREE.Group(); b.position.x = k.n(0, -0.06, 0.08); b.rotation.z = k.n(ph >= 0 ? -0.08 : 0, 0.12, -0.18); g.add(b);
  taperBody(b, M, y, 0.8, 0.22, 1.2); bobHead(b, M, y + 0.98, 0.1);
  // 머리 위의 돌: 던질 때 앞으로 떨어져 나간다. 두 손이 양옆에서 받쳐 든다
  const R = k.v(V(0.08, y + 1.52, 0), V(-0.18, y + 1.62, 0), V(0.62, y + 1.2, 0), V(0.2, y + 1.42, 0)), s0 = k.n(1, 1.12, 0.8, 0.45);
  const r = mesh(new THREE.DodecahedronGeometry(0.19 * s0, 0), M.slab, R.x, R.y, R.z); r.rotation.set(0.4, k.n(ph >= 0 ? ph * TAU : 0, 0.5, 1.6), 0.2); b.add(r);
  b.add(lit(new THREE.OctahedronGeometry(0.085 * s0, 0), M.star, R.x + 0.13 * s0, R.y, R.z));
  ring(b, R, AY, 0.29, M.seam, 0.016, 6); ring(b, R.clone().add(V(0, -0.13, 0)), AY, 0.2, M.seam, 0.012, 6);
  for (const s of [-1, 1]) { b.add(mesh(hull([[poly(0.05), y + 0.7], [poly(0.1), y + 0.82]]), M.slab, 0, 0, s * 0.25)); arm(b, M, V(0, y + 0.76, s * 0.25), R.clone().add(V(-0.04, -0.06, s * 0.28)), 0.36, V(-0.3, -0.4, s), 0.035); }
  rising(b, M, 0.26, 0.05, 0.7, 4, ph, 0.036);
  return g;
}

/** 거꾸로 선 탑 */
function spire(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const t = ph >= 0 ? ph * TAU : 0.4, y = 0.32 + (ph >= 0 ? Math.sin(t) * 0.06 : 0);
  const b = new THREE.Group(); b.position.set(k.n(0, -0.06, 0.2), k.n(0, 0.55, -0.26), 0); b.rotation.z = k.n(ph >= 0 ? -0.04 : 0, 0.1, -0.16); g.add(b);
  const Q = (r: number) => poly(r, 8);
  // 아래(뾰족한 첨탑) → 위(넓은 밑동). 밑동 위에는 뜯겨 나온 땅덩이
  b.add(mesh(hull([[Q(0.02), y], [Q(0.15), y + 0.5], [Q(0.19), y + 0.56]]), M.weight));
  b.add(mesh(hull([[Q(0.25), y + 0.6], [Q(0.3), y + 1.05]]), M.body)); b.add(mesh(hull([[Q(0.4), y + 1.12], [Q(0.36), y + 1.2]]), M.slab));
  b.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 8), M.hole, 0, y + 1.08, 0)); ring(b, V(0, y + 1.085, 0), AY, 0.33, M.seam, 0.018, 8);
  b.add(mesh(hull([[Q(0.36), y + 1.24], [Q(0.44), y + 1.8]]), M.body)); b.add(mesh(hull([[Q(0.56), y + 1.88], [Q(0.5), y + 1.98]]), M.slab));
  b.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 8), M.hole, 0, y + 1.84, 0)); ring(b, V(0, y + 1.84, 0), AY, 0.47, M.seam, 0.022, 8);
  b.add(mesh(hull([[Q(0.56), y + 2.0], [Q(0.72), y + 2.2], [Q(0.5), y + 2.42], [Q(0.16), y + 2.5]]), M.slab));
  // 창: 뒤집힌 아치. 앞쪽 셋은 크게
  for (const [r, yy, n, s] of [[0.285, y + 0.84, 5, 0.8], [0.41, y + 1.54, 7, 1]] as const) for (let i = 0; i < n; i++) { const a = i / n * TAU, w = lit(new THREE.BoxGeometry(0.03, 0.24 * s, 0.075 * s), i % 3 === 1 ? M.star : M.seam, Math.cos(a) * r, yy, Math.sin(a) * r); w.rotation.y = -a; b.add(w); }
  // 도는 돌조각 고리
  const o = new THREE.Group(); o.position.y = y + 1.4; o.rotation.set(0.14, -t, 0); b.add(o);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, m = mesh(new THREE.DodecahedronGeometry(0.075 + (i % 3) * 0.03, 0), i % 2 ? M.slab : M.body, Math.cos(a) * 0.76, (i % 2) * 0.12, Math.sin(a) * 0.76); m.rotation.set(a, i, 0); o.add(m); }
  ring(g, V(0, 0.03, 0), AY, k.n(0.42, 0.55, 0.8), M.seam, 0.022, 24);
  rising(g, M, 0.5, 0.05, 1.3, 8, ph, 0.07);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { nd_plumb: plumb, nd_slinger: slinger, nd_spire: spire };
