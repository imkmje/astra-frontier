/**
 * 에딕트 부대 (개척 연합: 제5개척단이 두고 간 기지의 기계들, 6.1). 앞이 +x, 위가 +y.
 *  - ed_wheel 바퀴 포탑: 정비 수레 위에 얹힌 작은 쌍발 포탑. 두 포신이 번갈아 뒤로 밀린다. 외눈 탐지기.
 *  - ed_dozer 방벽 굴착기: 무한궤도와 넓은 쇠날. 칠 때 팔이 날을 들어 올렸다가 내리찍으며 민다.
 *  - ed_walker 걷는 포대: 콘크리트 받침을 그대로 단 채 네 다리로 일어선 기지 대포. 쏘면 포신이 길게 물러난다.
 * 도색: 바랜 올리브 · 드러난 쇠 · 녹 · 이끼, 덧댄 철판. 눈만 호박빛. 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { TAU, V, Y, facePlate, hull, joint, kitMat, lit, mesh, ngon, prism, rivet, slab, step, strut, seg, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';

const std = (c: number, r: number, k: number) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, flatShading: true }));
type Mats = ReturnType<typeof mats>;
const mats = () => ({
  hull: std(0x8f8b76, 0.72, 0.3), hull2: std(0x6e6b5b, 0.75, 0.3), patch: std(0xb09c86, 0.55, 0.5), iron: std(0x4b4d4c, 0.5, 0.7), dark: std(0x2b2d2c, 0.6, 0.6),
  rust: std(0x94502f, 0.9, 0.2), moss: std(0x5f6e3a, 1, 0), crete: std(0x9c978a, 0.95, 0), rubber: std(0x232322, 0.95, 0), eye: glowMat(0xffb44a, 3.2), lamp: glowMat(0xff8a3a, 2.2),
});
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** 이끼 덩이: 납작한 돌멩이 꼴 셋 */
function moss(g: THREE.Object3D, m: Mats, x: number, y: number, z: number, r: number): void {
  for (let i = 0; i < 3; i++) { const o = mesh(new THREE.IcosahedronGeometry(r * (1 - i * 0.22), 0).scale(1, 0.42, 1), m.moss, x + Math.cos(i * 2.3) * r * 0.9 * (i ? 1 : 0), y - i * r * 0.08, z + Math.sin(i * 2.3) * r * 0.9 * (i ? 1 : 0)); o.rotation.y = i; g.add(o); }
}
/** 덧댄 철판: 비뚤게 붙고 네 귀에 못 */
function patch(g: THREE.Object3D, m: Mats, x: number, y: number, z: number, w: number, h: number, side: number, rot: number): void {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.z = rot; g.add(o); o.add(mesh(box(w, h, 0.03), m.patch));
  for (const a of [-1, 1]) for (const b of [-1, 1]) rivet(o, V(a * w * 0.38, b * h * 0.36, side * 0.018), 0.022, m.iron);
}
/** 외눈 탐지기: 챙 달린 육각 눈. 가운데가 원점, 앞 +x */
function eye(g: THREE.Object3D, m: Mats, x: number, y: number, z: number, s: number, tilt = 0): THREE.Group {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.z = tilt; o.scale.setScalar(s); g.add(o);
  o.add(mesh(prism([[-0.2, -0.13], [0.1, -0.17], [0.16, -0.08], [0.16, 0.12], [0.08, 0.19], [-0.16, 0.17], [-0.24, 0.04]], 0.34, 0.03), m.hull));
  o.add(mesh(prism([[-0.02, 0], [0.3, -0.05], [0.28, 0.0], [0.02, 0.06]], 0.4, 0.012), m.hull2, 0, 0.15, 0));
  o.add(mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.08, 10).rotateZ(-Math.PI / 2), m.dark, 0.18, 0.0, 0)); o.add(lit(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 10).rotateZ(-Math.PI / 2), m.eye, 0.222, 0.0, 0));
  o.add(mesh(new THREE.TorusGeometry(0.098, 0.018, 4, 10).rotateY(Math.PI / 2), m.iron, 0.225, 0, 0));
  return o;
}

/* ═════════════ 바퀴 포탑 ═════════════ */

const WR = 0.25;
function wheelTurret(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  for (const x of [-0.34, 0.36]) for (const s of [-1, 1]) {
    const o = new THREE.Group(); o.position.set(x, WR, s * 0.4); o.rotation.z = -a; g.add(o);
    o.add(mesh(new THREE.CylinderGeometry(WR, WR, 0.15, 12).rotateX(Math.PI / 2), m.rubber)); o.add(mesh(new THREE.CylinderGeometry(WR * 0.6, WR * 0.6, 0.17, 8).rotateX(Math.PI / 2), m.iron));
    for (let i = 0; i < 6; i++) { const q = i / 6 * TAU, l = mesh(box(0.07, 0.05, 0.17), m.rubber, Math.cos(q) * WR, Math.sin(q) * WR, 0); l.rotation.z = q + Math.PI / 2; o.add(l); }
    for (let i = 0; i < 3; i++) { const q = i / 3 * TAU; o.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 5).rotateX(Math.PI / 2), m.rust, Math.cos(q) * 0.08, Math.sin(q) * 0.08, s * 0.09)); }
  }
  const B = new THREE.Group(); B.position.y = walk ? Math.sin(a * 2) * 0.014 : -0.012 * k.on; g.add(B);
  // 정비 수레: 낮은 짐칸, 끌대, 공구함
  B.add(mesh(slab([[0.62, 0.2], [0.5, 0.3], [-0.52, 0.3], [-0.6, 0.22], [-0.6, -0.22], [-0.52, -0.3], [0.5, -0.3], [0.62, -0.2]], 0.15, 0.02), m.hull2, 0, 0.27, 0));
  for (const s of [-1, 1]) { B.add(mesh(prism([[-0.56, 0], [0.55, 0], [0.5, 0.1], [-0.56, 0.13]], 0.035, 0.008), m.hull, 0, 0.42, s * 0.3)); for (const x of [-0.34, 0.36]) B.add(mesh(prism([[-0.3, 0], [0.3, 0], [0.2, 0.09], [-0.2, 0.09]], 0.2, 0.01), m.hull, x, 0.49, s * 0.4)); }
  patch(B, m, 0.06, 0.47, 0.325, 0.24, 0.13, 1, 0.08); patch(B, m, -0.12, 0.46, -0.325, 0.2, 0.12, -1, -0.1);
  B.add(mesh(box(0.22, 0.16, 0.42), m.patch, -0.44, 0.5, 0)); B.add(mesh(box(0.225, 0.03, 0.06), m.iron, -0.44, 0.52, 0.12)); B.add(mesh(box(0.225, 0.03, 0.06), m.iron, -0.44, 0.52, -0.12));
  tube(B, V(-0.58, 0.34, 0), V(-0.88, 0.46 + (walk ? Math.sin(a) * 0.02 : 0), 0), 0.026, 0.022, m.iron, 6); B.add(mesh(new THREE.TorusGeometry(0.05, 0.016, 4, 8).rotateX(Math.PI / 2), m.iron, -0.92, 0.475, 0));
  B.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 8), m.iron, 0.06, 0.47, 0)); B.add(mesh(new THREE.TorusGeometry(0.21, 0.02, 4, 12).rotateX(Math.PI / 2), m.rust, 0.06, 0.54, 0));
  // 포탑: 깎인 상자, 옆 탄통, 두 포신(번갈아 물러난다), 위의 외눈
  const T = new THREE.Group(); T.position.set(0.06, 0.55, 0); T.rotation.z = k.n(0, 0.05, 0.03); T.rotation.y = walk ? Math.sin(a) * 0.05 : 0; B.add(T);
  T.add(mesh(hull([[[[0.28, 0.16], [0.28, -0.16], [-0.3, -0.22], [-0.3, 0.22]], 0], [[[0.32, 0.17], [0.32, -0.17], [-0.32, -0.25], [-0.32, 0.25]], 0.14], [[[0.14, 0.12], [0.14, -0.12], [-0.26, -0.17], [-0.26, 0.17]], 0.31]]), m.hull));
  for (const s of [-1, 1]) { T.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.13, 9).rotateX(Math.PI / 2), m.dark, -0.12, 0.13, s * 0.29)); T.add(mesh(new THREE.TorusGeometry(0.09, 0.016, 4, 9), m.patch, -0.12, 0.13, s * 0.36)); }
  const rec = [k.n(0, -0.22, 0.03), k.n(0, 0.03, -0.22)];
  [-1, 1].forEach((s, i) => { const b = new THREE.Group(); b.position.set(rec[i], 0.13, s * 0.095); T.add(b);
    tube(b, V(0.22, 0, 0), V(0.52, 0, 0), 0.055, 0.05, m.iron, 8); tube(b, V(0.5, 0, 0), V(0.84, 0, 0), 0.032, 0.03, m.dark, 7); tube(b, V(0.8, 0, 0), V(0.92, 0, 0), 0.048, 0.048, m.iron, 8);
    for (let j = 0; j < 3; j++) b.add(mesh(new THREE.TorusGeometry(0.056, 0.012, 4, 8).rotateY(Math.PI / 2), m.patch, 0.3 + j * 0.07, 0, 0)); });
  T.add(mesh(box(0.06, 0.12, 0.06), m.iron, -0.08, 0.36, 0)); eye(T, m, -0.06, 0.5, 0, 0.72, k.n(0, 0.04, -0.03));
  tube(T, V(-0.24, 0.28, 0.14), V(-0.34, 0.86, 0.18 + (walk ? Math.sin(a) * 0.03 : 0)), 0.011, 0.007, m.dark, 4); T.add(lit(new THREE.OctahedronGeometry(0.022, 0), m.lamp, -0.34, 0.88, 0.18));
  moss(T, m, -0.2, 0.31, -0.12, 0.085); moss(B, m, 0.44, 0.44, 0.14, 0.08); moss(B, m, -0.5, 0.6, -0.1, 0.06);
  return g;
}

/* ═════════════ 방벽 굴착기 ═════════════ */

function dozer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  // 무한궤도: 기울어진 옆판, 바퀴 다섯, 앞으로 도는 마디
  const loop = (t: number): [number, number, number] => { // 둘레를 따라 (x, y, 각도)
    const L = 1.3, R = 0.24, P = 2 * L + TAU * R; let d = (((t % 1) + 1) % 1) * P;
    if (d < L) return [-L / 2 + d, 2 * R, 0]; d -= L; if (d < Math.PI * R) { const q = d / R; return [L / 2 + Math.sin(q) * R, R + Math.cos(q) * R, -q]; } d -= Math.PI * R;
    if (d < L) return [L / 2 - d, 0, Math.PI]; d -= L; const q = d / R; return [-L / 2 - Math.sin(q) * R, R - Math.cos(q) * R, Math.PI - q];
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 22; i++) { const [x, y, r] = loop(i / 22 + (walk ? ph * 2 / 22 : 0)), o = mesh(box(0.15, 0.05, 0.27), i % 2 ? m.dark : m.iron, x, y + 0.02, s * 0.5); o.rotation.z = r; g.add(o); }
    g.add(mesh(prism([[-0.72, 0.1], [0.72, 0.1], [0.82, 0.24], [0.68, 0.4], [-0.68, 0.4], [-0.82, 0.24]], 0.2, 0.02), m.hull2, 0, 0, s * 0.5));
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2), i % 2 ? m.iron : m.rust, -0.56 + i * 0.28, 0.2, s * 0.625));
  }
  const B = new THREE.Group(); B.position.set(k.n(0, -0.06, 0.1), walk ? Math.sin(a * 2) * 0.012 : 0, 0); B.rotation.z = k.n(0, 0.05, -0.05); g.add(B);
  // 몸통: 뒤가 높은 기관실과 앞의 낮은 덮개, 좁은 조종창 자리에 외눈
  B.add(mesh(hull([[[[0.62, 0.34], [0.62, -0.34], [-0.72, -0.36], [-0.72, 0.36]], 0.34], [[[0.66, 0.36], [0.66, -0.36], [-0.76, -0.38], [-0.76, 0.38]], 0.56], [[[0.3, 0.3], [0.3, -0.3], [-0.7, -0.33], [-0.7, 0.33]], 0.78]]), m.hull));
  B.add(mesh(hull([[[[0.02, 0.28], [0.02, -0.28], [-0.66, -0.3], [-0.66, 0.3]], 0.76], [[[-0.06, 0.24], [-0.06, -0.24], [-0.62, -0.26], [-0.62, 0.26]], 1.06]]), m.hull2));
  for (let i = 0; i < 4; i++) B.add(mesh(box(0.02, 0.03, 0.4), m.dark, -0.79, 0.44 + i * 0.07, 0));
  for (const s of [-1, 1]) { tube(B, V(-0.5, 1.0, s * 0.2), V(-0.5, 1.38, s * 0.2), 0.05, 0.05, m.rust, 7); tube(B, V(-0.5, 1.36, s * 0.2), V(-0.58, 1.46, s * 0.2), 0.055, 0.05, m.dark, 7); patch(B, m, -0.2 + s * 0.14, 0.62, s * 0.385, 0.34, 0.2, s, s * 0.06); }
  eye(B, m, 0.06, 0.95, 0, 0.95, k.n(0, 0.08, -0.06));
  B.add(mesh(box(0.1, 0.06, 0.1), m.iron, -0.3, 1.09, 0.1)); B.add(lit(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 8), m.lamp, -0.3, 1.16, 0.1));
  moss(B, m, -0.52, 1.07, -0.04, 0.12); moss(B, m, 0.42, 0.72, -0.2, 0.1); moss(B, m, -0.68, 0.79, 0.3, 0.08);
  // 쇠날: 두 팔 끝에 달려, 뒤로 들었다가 앞 아래로 내리찍는다
  const up = k.n(0, 0.62, -0.06), px = k.n(0, -0.1, 0.2), A = new THREE.Group(); A.position.set(0.98 + px, 0.06 + up + (walk ? Math.sin(a) * 0.015 : 0), 0); A.rotation.z = k.n(0, 0.5, -0.16); g.add(A);
  const arc: P2[] = [[0.1, 0], [0.16, 0.02], [0.05, 0.2], [0.02, 0.42], [0.06, 0.64], [0.16, 0.8], [0.1, 0.84], [-0.03, 0.66], [-0.07, 0.42], [-0.03, 0.18]];
  A.add(mesh(prism(arc, 1.5, 0.014), m.patch)); for (const z of [-0.77, 0.77]) A.add(mesh(prism([[-0.05, 0.02], [0.24, 0.0], [0.12, 0.42], [0.22, 0.84], [-0.02, 0.84], [-0.08, 0.42]], 0.05, 0.01), m.hull2, 0, 0, z));
  for (let i = 0; i < 7; i++) A.add(mesh(prism([[0.06, 0.06], [0.28, -0.03], [0.1, 0.0]], 0.13, 0.008), m.iron, 0, 0.02, -0.6 + i * 0.2)); // 이빨
  for (const z of [-0.4, 0, 0.4]) A.add(mesh(box(0.05, 0.62, 0.07), m.rust, -0.07, 0.42, z)); for (let i = 0; i < 5; i++) { const o = mesh(box(0.012, 0.3, 0.1), i % 2 ? m.dark : m.lamp, 0.045, 0.62, -0.5 + i * 0.25); o.rotation.set(0.5, 0, -0.16); o.castShadow = false; A.add(o); } // 경고 빗금
  moss(A, m, 0.06, 0.85, -0.42, 0.08); A.updateMatrixWorld(true); B.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const root = B.localToWorld(V(0.34, 0.5, s * 0.3)), end = A.localToWorld(V(-0.08, 0.3, s * 0.32)), top = A.localToWorld(V(-0.06, 0.66, s * 0.32)), hi = B.localToWorld(V(0.3, 0.7, s * 0.24));
    strut(g, root, end, seg(0.065), 0.1, m.hull2, Y); tube(g, hi, hi.clone().lerp(top, 0.6), 0.045, 0.045, m.iron, 7); tube(g, hi.clone().lerp(top, 0.5), top, 0.026, 0.026, m.patch, 6);
    for (const p of [root, end]) g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 8).rotateX(Math.PI / 2), m.iron, p.x, p.y, p.z));
  }
  return g;
}

/* ═════════════ 걷는 포대 ═════════════ */

function walker(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, 0.02, -0.14), (walk ? Math.sin(a * 2) * 0.025 : 0) - 0.05 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.02 : 0, 0, k.n(0, -0.02, 0.06)); g.add(B); B.updateMatrixWorld(true);
  // 네 다리: 대각선 짝으로 딛는다. 굵은 유압 허벅지, 넓은 발판
  for (const fx of [-1, 1]) for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, fx * s > 0 ? 0 : 0.5, 0.5, 0.17, 0.62), foot = V(fx * 0.72 + dx, lift + 0.1, s * 0.74), hip = B.localToWorld(V(fx * 0.4, 0.86, s * 0.42)), knee = joint(hip, foot, 0.62, 0.72, V(fx * 0.6, 1.3, s * 0.9));
    g.add(mesh(slab([[0.25, 0.1], [0.15, 0.2], [-0.15, 0.2], [-0.25, 0.1], [-0.25, -0.1], [-0.15, -0.2], [0.15, -0.2], [0.25, -0.1]], 0.1, 0.015), m.iron, foot.x, lift, foot.z));
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 8), m.dark, foot.x, lift + 0.13, foot.z));
    strut(g, hip, knee, seg(0.13), 0.2, m.hull, Y); strut(g, knee, foot, seg(0.1, 0.85), 0.16, m.hull2, V(fx, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.24, 8).rotateX(Math.PI / 2), m.iron, knee.x, knee.y, knee.z)); g.add(mesh(new THREE.IcosahedronGeometry(0.17, 0), m.iron, hip.x, hip.y, hip.z));
    const p0 = hip.clone().lerp(knee, 0.25).add(V(0, 0.12, 0)), p1 = knee.clone().lerp(foot, 0.35).add(V(fx * 0.1, 0.02, 0)); tube(g, p0, p0.clone().lerp(p1, 0.55), 0.04, 0.04, m.dark, 6); tube(g, p0.clone().lerp(p1, 0.5), p1, 0.024, 0.024, m.patch, 6);
  }
  // 받침: 땅에서 뽑아 온 콘크리트 덩어리. 아래로 철근이 삐져나왔다
  B.add(mesh(hull([[ngon(8, 0.38, 0.42, 0.2), 0.58], [ngon(8, 0.6, 0.64, 0.2), 0.74], [ngon(8, 0.62, 0.66, 0.2), 0.96], [ngon(8, 0.54, 0.58, 0.2), 1.06]]), m.crete));
  for (let i = 0; i < 6; i++) { const q = i * 1.05 + 0.3, x = Math.cos(q) * 0.3, z = Math.sin(q) * 0.3; tube(B, V(x, 0.62, z), V(x * 1.3, 0.38 - (i % 3) * 0.05, z * 1.25), 0.02, 0.018, m.rust, 4); }
  B.add(mesh(new THREE.TorusGeometry(0.5, 0.045, 5, 14).rotateX(Math.PI / 2), m.iron, 0, 1.08, 0)); moss(B, m, -0.42, 1.06, 0.3, 0.14); moss(B, m, 0.3, 1.05, -0.45, 0.11); moss(B, m, -0.5, 0.92, -0.34, 0.1);
  // 포탑: 앞이 비스듬한 방패, 뒤의 탄약실, 옆의 외눈
  const T = new THREE.Group(); T.position.set(-0.04, 1.1, 0); T.rotation.y = walk ? Math.sin(a) * 0.035 : 0; B.add(T);
  T.add(mesh(hull([[[[0.34, 0.36], [0.34, -0.36], [-0.56, -0.4], [-0.56, 0.4]], 0], [[[0.44, 0.4], [0.44, -0.4], [-0.62, -0.44], [-0.62, 0.44]], 0.22], [[[0.08, 0.3], [0.08, -0.3], [-0.5, -0.34], [-0.5, 0.34]], 0.6]]), m.hull));
  T.add(mesh(box(0.34, 0.34, 0.6), m.hull2, -0.76, 0.28, 0)); for (const z of [-0.2, 0, 0.2]) T.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 7).rotateZ(Math.PI / 2), m.patch, -0.78, 0.48, z));
  const sh = mesh(facePlate([[-0.5, -0.12], [0.5, -0.12], [0.56, 0.2], [0.42, 0.56], [-0.42, 0.56], [-0.56, 0.2]], 0.07, 0.015), m.hull2, 0.42, 0.12, 0); sh.rotation.z = 0.24; T.add(sh);
  for (const s of [-1, 1]) for (const y of [0.02, 0.4]) rivet(T, V(0.47 - y * 0.24, y + 0.12, s * 0.4), 0.032, m.iron); patch(T, m, -0.18, 0.26, 0.43, 0.42, 0.26, 1, 0.07); patch(T, m, -0.3, 0.24, -0.43, 0.34, 0.24, -1, -0.09);
  // 대포: 굵은 몸통과 긴 포신, 끝의 마개. 쏘면 길게 물러난다
  const G = new THREE.Group(); G.position.set(0.3, 0.3, 0); G.rotation.z = k.n(0.1, 0.16, 0.2); T.add(G); const rec = k.n(0, 0.03, -0.4);
  G.add(mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.34, 10).rotateZ(-Math.PI / 2), m.iron, 0.16, 0, 0)); for (const s of [-1, 1]) tube(G, V(0.1, 0.17, s * 0.09), V(0.62, 0.15, s * 0.09), 0.035, 0.03, m.patch, 6);
  const C = new THREE.Group(); C.position.x = rec; G.add(C); tube(C, V(0.2, 0, 0), V(0.86, 0, 0), 0.135, 0.12, m.hull2, 10); tube(C, V(0.8, 0, 0), V(1.62, 0, 0), 0.085, 0.078, m.dark, 9);
  C.add(mesh(prism([[1.5, -0.13], [1.86, -0.13], [1.92, 0], [1.86, 0.13], [1.5, 0.13]], 0.24, 0.02), m.iron)); for (const s of [-1, 1]) C.add(mesh(box(0.1, 0.1, 0.02), m.dark, 1.68, 0, s * 0.125)); for (const x of [0.5, 0.84]) C.add(mesh(new THREE.TorusGeometry(0.128, 0.022, 4, 10).rotateY(Math.PI / 2), m.rust, x, 0, 0));
  T.add(mesh(box(0.1, 0.16, 0.1), m.iron, -0.16, 0.66, 0.2)); eye(T, m, -0.12, 0.84, 0.2, 1.1, k.n(0, 0.05, 0.02));
  tube(T, V(-0.46, 0.56, -0.24), V(-0.6, 1.34, -0.28), 0.018, 0.01, m.dark, 5); tube(T, V(-0.34, 0.56, -0.28), V(-0.38, 1.06, -0.32), 0.014, 0.008, m.dark, 5); T.add(lit(new THREE.OctahedronGeometry(0.035, 0), m.lamp, -0.6, 1.37, -0.28));
  moss(T, m, -0.34, 0.6, -0.1, 0.13); moss(T, m, 0.0, 0.58, 0.1, 0.08); moss(C, m, 0.6, 0.12, 0.02, 0.06);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ed_wheel: wheelTurret, ed_dozer: dozer, ed_walker: walker };
