/**
 * 바칸트 부대 (태양족: 거울 도시 의장대, 6.4). 앞이 +x, 위가 +y.
 *  - vc_armor 빈 갑옷: 얼굴 자리가 뻥 뚫린 투구와 부챗살 볏. 마디마다 틈이 벌어져 그 사이로 금빛이 옅게 샌다. 미늘창을 두 손으로 내리벤다.
 *  - vc_lancer 거울 창수: 가벼운 반갑옷을 입은 병사. 매끈한 금빛 얼굴 가리개, 긴 창 끝의 둥근 거울에서 빛을 쏜다.
 *  - vc_bearer 의장 기수: 키가 훨씬 큰 빈 갑옷. 등에 부챗살 볏이 둘, 한 손에 해 무늬 깃발을 세워 들고 깃대 아래쪽으로 후려친다.
 * 도색: 닳은 금빛 판 · 흑철 · 어두운 속. 빛은 따뜻한 금빛(18장의 적 빈 갑옷은 푸른빛). 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { TAU, V, facePlate, hull, joint, kitMat, lit, mesh, ngon, prism, rivet, slab, step, strut, seg, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';

const std = (c: number, r: number, k: number, side = false) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, flatShading: true, ...(side ? { side: THREE.DoubleSide } : {}) }));
type Mats = ReturnType<typeof mats>;
const mats = () => ({
  gold: std(0xc49a4c, 0.4, 0.7, true), gold2: std(0x8f6e38, 0.5, 0.65), blue: std(0x1d1c26, 0.35, 0.6, true), dark: std(0x17161c, 0.85, 0.15), steel: std(0xb9bcc2, 0.3, 0.8),
  wood: std(0x3d2f2a, 0.7, 0.1), cloth: std(0x1f1d28, 0.85, 0, true), cream: std(0xe4d9b8, 0.75, 0.05), soul: glowMat(0xffb04a, 2), sun: glowMat(0xffdf9a, 2.6), mirror: std(0xdfe8f2, 0.08, 0.95),
});
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** 빈 투구: 앞이 뚫린 통 투구. 안은 어둡고 깊은 곳에 빛점 하나. 볏은 앞뒤로 선 부챗살 */
function hollowHelm(g: THREE.Object3D, m: Mats, y: number, r: number, yaw: number, pitch: number, blades = 9): THREE.Group {
  const H = new THREE.Group(); H.position.set(0.02, y, 0); H.rotation.set(0, yaw, pitch); g.add(H);
  // 통: 앞쪽 96도를 비운 겉껍질
  const gap = 0.84; H.add(mesh(new THREE.CylinderGeometry(r, r * 0.9, r * 1.5, 14, 1, true, Math.PI / 2 + gap, TAU - gap * 2), m.gold, 0, 0, 0)); H.add(mesh(new THREE.SphereGeometry(r, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1.02, 0.78, 1), m.gold, 0, r * 0.72, 0));
  H.add(mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.78, r * 1.48, 12), m.dark, -r * 0.1, 0, 0)); H.add(lit(new THREE.SphereGeometry(r * 0.17, 8, 6), m.soul, r * 0.72, r * 0.16, 0));
  // 얼굴 테두리와 이마 띠
  for (const s of [-1, 1]) tube(H, V(Math.cos(gap) * r * 1.02, r * 0.74, s * Math.sin(gap) * r * 1.02), V(Math.cos(gap) * r * 0.96, -r * 0.78, s * Math.sin(gap) * r * 0.9), r * 0.1, r * 0.09, m.gold2, 6);
  tube(H, V(r * 0.68, -r * 0.76, -r * 0.62), V(r * 0.68, -r * 0.76, r * 0.62), r * 0.09, r * 0.09, m.gold2, 6); H.add(mesh(new THREE.TorusGeometry(r * 1.01, r * 0.09, 5, 20).rotateX(Math.PI / 2), m.blue, 0, r * 0.74, 0)); H.add(mesh(new THREE.TorusGeometry(r * 0.96, r * 0.1, 5, 18).rotateX(Math.PI / 2), m.gold2, 0, -r * 0.76, 0));
  for (const s of [-1, 1]) H.add(mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.12, 9).rotateX(Math.PI / 2), m.gold2, 0, r * 0.3, s * r * 1.02));
  // 부챗살 볏
  const C = new THREE.Group(); C.position.set(-r * 0.05, r * 1.34, 0); H.add(C); C.add(mesh(box(r * 1.5, r * 0.16, r * 0.24), m.gold2, 0, 0.0, 0));
  for (let i = 0; i < blades; i++) { const q = (i / (blades - 1) - 0.5) * 2.5, L = r * (1.55 - Math.abs(q) * 0.22), o = new THREE.Group(); o.rotation.z = -q; o.add(mesh(prism([[-r * 0.06, r * 0.3], [r * 0.06, r * 0.3], [r * 0.15, L], [-r * 0.15, L]], r * 0.07, 0.004), i % 2 ? m.blue : m.steel)); C.add(o); }
  C.add(mesh(new THREE.CylinderGeometry(r * 0.34, r * 0.34, r * 0.16, 12).rotateX(Math.PI / 2), m.gold, 0, r * 0.1, 0));
  return H;
}
/** 가슴판·허리·치마판. 마디 사이 틈에서 빛이 샌다 */
function cuirass(B: THREE.Object3D, m: Mats, k: number): void {
  B.add(mesh(hull([[ngon(10, 0.15 * k, 0.13 * k), 0.02 * k], [ngon(10, 0.17 * k, 0.14 * k), 0.12 * k]]), m.gold2)); B.add(lit(new THREE.CylinderGeometry(0.11 * k, 0.11 * k, 0.05 * k, 9), m.soul, 0, 0.15 * k, 0));
  B.add(mesh(hull([[ngon(12, 0.17 * k, 0.14 * k), 0.18 * k], [ngon(12, 0.25 * k, 0.2 * k), 0.34 * k], [ngon(12, 0.27 * k, 0.21 * k), 0.5 * k], [ngon(12, 0.19 * k, 0.15 * k), 0.61 * k]]), m.gold));
  for (const s of [-1, 1]) { const o = mesh(facePlate([[-0.075 * k, -0.11 * k], [0.05 * k, -0.07 * k], [0.065 * k, 0.1 * k], [-0.05 * k, 0.11 * k]].map(([a, b]) => [a * s, b] as P2), 0.03 * k, 0.006), m.blue, 0.195 * k, 0.43 * k, s * 0.095 * k); o.rotation.y = -s * 0.42; B.add(o); }
  tube(B, V(0.2 * k, 0.24 * k, 0), V(0.2 * k, 0.56 * k, 0), 0.016 * k, 0.014 * k, m.gold2, 5); B.add(mesh(new THREE.TorusGeometry(0.16 * k, 0.03 * k, 5, 16).rotateX(Math.PI / 2), m.gold2, 0, 0.62 * k, 0)); B.add(lit(new THREE.CylinderGeometry(0.09 * k, 0.09 * k, 0.04 * k, 9), m.soul, 0, 0.655 * k, 0));
  // 허벅지를 가리는 치마판 여섯
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, o = new THREE.Group(); o.position.set(Math.cos(a) * 0.14 * k, 0.03 * k, Math.sin(a) * 0.15 * k); o.rotation.y = -a; const p = mesh(facePlate([[-0.085 * k, 0], [0.085 * k, 0], [0.095 * k, -0.19 * k], [0, -0.24 * k], [-0.095 * k, -0.19 * k]], 0.022 * k, 0.005), i % 2 ? m.gold : m.blue); p.rotation.z = 0.32; o.add(p); B.add(o); }
}
function pauldron(B: THREE.Object3D, m: Mats, s: number, k: number): void {
  const P = new THREE.Group(); P.position.set(0, 0.55 * k, s * 0.29 * k); P.rotation.x = s * 0.35; B.add(P);
  for (let i = 0; i < 3; i++) P.add(mesh(new THREE.SphereGeometry((0.15 - i * 0.014) * k, 11, 5, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.7, 1), i === 1 ? m.blue : m.gold, 0, -i * 0.055 * k, s * i * 0.022 * k)); rivet(P, V(0.1 * k, 0.05 * k, s * 0.03 * k), 0.018 * k, m.steel);
}
/** 다리 둘: 정강이와 허벅지 판 사이로 빛이 샌다 */
function legs(g: THREE.Group, B: THREE.Group, m: Mats, ph: number, k: number, stride: number, lift: number, duty: number, stand: number): void {
  const walk = ph >= 0 && ph < 1;
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, stride, lift, duty), ft = V(walk ? dx : s * stand, up + 0.08 * k, s * 0.14 * k), hip = B.localToWorld(V(0, 0.02 * k, s * 0.1 * k)), kn = joint(hip, ft, 0.4 * k, 0.4 * k, V(1, 0, s * 0.12));
    strut(g, hip, kn, seg(0.085 * k), 0.13 * k, m.gold2, V(0, 0, 1)); strut(g, kn, ft, seg(0.08 * k), 0.12 * k, m.gold, V(0, 0, 1)); g.add(lit(new THREE.SphereGeometry(0.062 * k, 8, 6), m.soul, kn.x, kn.y, kn.z)); g.add(mesh(new THREE.SphereGeometry(0.078 * k, 9, 5, 0, TAU, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.8, 1, 1), m.blue, kn.x + 0.015 * k, kn.y, kn.z));
    const o = mesh(slab([[0.19 * k, 0], [0.11 * k, 0.07 * k], [-0.09 * k, 0.06 * k], [-0.11 * k, 0], [-0.09 * k, -0.06 * k], [0.11 * k, -0.07 * k]], 0.085 * k, 0.012), m.gold, ft.x, up, ft.z); o.rotation.z = walk ? -up * 1.1 : 0; g.add(o);
  }
}
function arm(g: THREE.Group, m: Mats, sh: THREE.Vector3, hd: THREE.Vector3, k: number, pole: THREE.Vector3): void {
  const el = joint(sh, hd, 0.27 * k, 0.27 * k, pole); tube(g, sh, el, 0.06 * k, 0.05 * k, m.gold2, 8); tube(g, el, hd, 0.062 * k, 0.046 * k, m.gold, 8); g.add(lit(new THREE.SphereGeometry(0.05 * k, 8, 6), m.soul, el.x, el.y, el.z)); g.add(mesh(new THREE.SphereGeometry(0.058 * k, 8, 6), m.dark, hd.x, hd.y, hd.z)); g.add(mesh(new THREE.TorusGeometry(0.056 * k, 0.014 * k, 4, 10), m.blue, hd.x, hd.y, hd.z));
}

/* ═════════════ 빈 갑옷 ═════════════ */

function armor(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, K = 1.12;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.1, 0.13), 0.9 + (walk ? Math.sin(a * 2) * 0.022 : 0) - 0.05 * k.on, 0); B.rotation.set(0, walk ? Math.sin(a) * 0.07 : k.n(0, 0.35, -0.3), (walk ? -0.05 : 0) + k.n(0, 0.1, -0.17)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, K, 0.5, 0.15, 0.6, 0.12); cuirass(B, m, K); for (const s of [-1, 1]) pauldron(B, m, s, K); hollowHelm(B, m, 0.89 * K - 0.02, 0.135 * K, walk ? -Math.sin(a) * 0.07 : k.n(0, -0.25, 0.2), k.n(0, 0.05, 0.06));
  // 미늘창: 어깨 위로 당겼다가 앞으로 내리벤다
  const W = new THREE.Group(); W.position.set(0.3 + k.n(0, -0.16, 0.24), 1.1 + k.n(0, 0.32, -0.16), k.n(0.12, 0.2, 0.02)); W.rotation.set(0, k.n(0, 0.2, -0.1), k.n(1.32, 1.95, 0.02) + (walk ? Math.sin(a * 2) * 0.03 : 0)); g.add(W); // 자루가 +x 로 뻗는다
  tube(W, V(-0.72, 0, 0), V(0.86, 0, 0), 0.022, 0.022, m.wood, 7); W.add(mesh(new THREE.ConeGeometry(0.035, 0.1, 6).rotateZ(Math.PI / 2), m.gold2, -0.76, 0, 0)); for (const x of [0.5, 0.62]) W.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 8).rotateZ(Math.PI / 2), m.gold, x, 0, 0));
  W.add(mesh(prism([[0.66, -0.03], [0.84, -0.03], [0.93, -0.2], [0.8, -0.31], [0.62, -0.25], [0.69, -0.14]], 0.03, 0.008), m.steel)); W.add(mesh(prism([[0.68, 0.02], [0.8, 0.02], [0.76, 0.1], [0.66, 0.17]], 0.028, 0.006), m.gold)); W.add(mesh(prism([[0.84, -0.035], [1.14, 0], [0.84, 0.035]], 0.026, 0.006), m.steel)); W.add(lit(new THREE.SphereGeometry(0.03, 8, 6), m.soul, 0.75, 0, 0));
  W.updateMatrixWorld(true);
  for (const s of [-1, 1]) arm(g, m, B.localToWorld(V(0.02, 0.5 * K, s * 0.28 * K)), W.localToWorld(s > 0 ? V(-0.18, 0, 0) : V(0.2, 0, 0)), K, V(-0.4, -1, s * 0.7));
  return g;
}

/* ═════════════ 거울 창수 ═════════════ */

function lancer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, K = 0.98;
  const B = new THREE.Group(); B.position.set(k.n(0, 0.03, -0.11), 0.8 + (walk ? Math.sin(a * 2) * 0.024 : 0) - 0.04 * k.on, 0); B.rotation.set(0, walk ? Math.sin(a) * 0.08 : k.n(0, 0.3, 0.24), (walk ? -0.07 : 0) + k.n(0, -0.04, 0.07)); g.add(B); B.updateMatrixWorld(true);
  // 다리: 천 바지에 정강이판
  for (const s of [-1, 1]) { const [dx, up] = step(ph, s > 0 ? 0 : 0.5, 0.52, 0.16, 0.58), ft = V(walk ? dx : s * 0.13, up + 0.07, s * 0.12), hip = B.localToWorld(V(0, 0.02, s * 0.085)), kn = joint(hip, ft, 0.37, 0.37, V(1, 0, s * 0.1)); tube(g, hip, kn, 0.085, 0.066, m.cloth, 8); tube(g, kn, ft, 0.062, 0.05, m.cream, 8); g.add(mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.22, 8, 1, true, 0.3, Math.PI - 0.6), m.gold, ft.x * 0.55 + kn.x * 0.45 + 0.01, ft.y * 0.55 + kn.y * 0.45, kn.z * 0.45 + ft.z * 0.55)); const o = mesh(slab([[0.17, 0], [0.1, 0.06], [-0.08, 0.05], [-0.1, 0], [-0.08, -0.05], [0.1, -0.06]], 0.075, 0.012), m.dark, ft.x, up, ft.z); o.rotation.z = walk ? -up : 0; g.add(o); }
  // 몸: 검은 겉옷, 금빛 반가슴판, 허리띠와 앞자락
  B.add(mesh(hull([[ngon(10, 0.14, 0.12), -0.02], [ngon(10, 0.155, 0.13), 0.14], [ngon(10, 0.2, 0.155), 0.38], [ngon(10, 0.13, 0.11), 0.52]]), m.cloth)); B.add(mesh(hull([[ngon(10, 0.175, 0.15), 0.25], [ngon(10, 0.215, 0.175), 0.38], [ngon(10, 0.15, 0.125), 0.515]]), m.gold)); B.add(mesh(new THREE.TorusGeometry(0.155, 0.025, 5, 16).rotateX(Math.PI / 2), m.gold2, 0, 0.1, 0));
  for (const s of [-1, 1]) { const o = mesh(facePlate([[-0.09, 0], [0.09, 0], [0.12, -0.34], [-0.12, -0.34]], 0.014, 0.003), m.cloth, s * 0.13, 0.08, 0); o.rotation.z = s * (0.14 + (walk ? Math.sin(a) * 0.12 * s : 0)); B.add(o); } B.add(lit(facePlate(ngon(8, 0.04), 0.02, 0.004), m.sun, 0.19, 0.38, 0));
  for (const s of [-1, 1]) B.add(mesh(new THREE.SphereGeometry(0.095, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.75, 1), m.gold, 0, 0.47, s * 0.215));
  // 머리: 매끈한 금빛 얼굴 가리개(눈·입 없음), 낮은 볏, 뒤로 드리운 천
  const H = new THREE.Group(); H.position.set(0.02, 0.66, 0); H.rotation.set(0, walk ? -Math.sin(a) * 0.08 : k.n(0, -0.28, -0.22), 0); B.add(H); H.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), m.dark, 0, -0.1, 0)); H.add(mesh(new THREE.SphereGeometry(0.125, 12, 9).scale(1, 1.15, 0.92), m.gold)); H.add(mesh(new THREE.TorusGeometry(0.122, 0.018, 5, 18).rotateX(Math.PI / 2), m.blue, 0, 0.045, 0)); tube(H, V(0.124, 0.06, 0), V(0.1, -0.12, 0), 0.012, 0.008, m.gold2, 5);
  for (let i = 0; i < 5; i++) { const q = (i / 4 - 0.5) * 1.7, o = new THREE.Group(); o.position.y = 0.12; o.rotation.z = -q; o.add(mesh(prism([[-0.012, 0], [0.012, 0], [0.024, 0.13], [-0.024, 0.13]], 0.014, 0.003), i % 2 ? m.blue : m.steel)); H.add(o); } const veil = mesh(facePlate([[-0.1, 0.08], [0.1, 0.08], [0.13, -0.24], [-0.13, -0.24]], 0.014, 0.003), m.cream, -0.125, -0.02, 0); veil.rotation.z = walk ? -0.25 - Math.sin(a * 2) * 0.05 : -0.1; H.add(veil);
  // 거울 창: 겨눌 때 앞으로 눕는다
  const W = new THREE.Group(); W.position.set(0.24 + k.n(0, 0.1, -0.16), 0.98 + k.n(-0.02, 0.14, 0.14), k.n(0.2, 0.16, 0.16)); W.rotation.z = k.n(1.15, 0.03, 0.2) + (walk ? Math.sin(a * 2) * 0.03 : 0); g.add(W); tube(W, V(-0.6, 0, 0), V(0.62, 0, 0), 0.019, 0.019, m.wood, 7); W.add(mesh(new THREE.ConeGeometry(0.03, 0.1, 6).rotateZ(Math.PI / 2), m.gold2, -0.64, 0, 0));
  for (const s of [-1, 1]) tube(W, V(0.6, 0, 0), V(0.72, s * 0.1, 0), 0.016, 0.014, m.gold, 6); W.add(mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 20).rotateY(Math.PI / 2), m.gold, 0.76, 0, 0)); W.add(mesh(new THREE.SphereGeometry(0.108, 14, 6).scale(0.28, 1, 1), m.mirror, 0.765, 0, 0)); W.add(lit(new THREE.SphereGeometry(0.045, 8, 6).scale(0.5, 1, 1), m.sun, 0.795, 0, 0)); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; const o = mesh(new THREE.ConeGeometry(0.018, 0.08, 4), m.gold, 0.76, Math.cos(q) * 0.17, Math.sin(q) * 0.17); o.rotation.x = q; W.add(o); }
  W.updateMatrixWorld(true);
  for (const s of [-1, 1]) { const sh = B.localToWorld(V(0.01, 0.44, s * 0.2)), hd = W.localToWorld(s > 0 ? V(-0.16, 0, 0) : V(0.16, 0, 0)), el = joint(sh, hd, 0.25 * K, 0.27 * K, V(-0.3, -1, s * 0.6)); tube(g, sh, el, 0.05, 0.042, m.cloth, 7); tube(g, el, hd, 0.046, 0.036, m.gold, 7); g.add(mesh(new THREE.SphereGeometry(0.044, 7, 5), m.dark, hd.x, hd.y, hd.z)); }
  return g;
}

/* ═════════════ 의장 기수 ═════════════ */

function bearer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, K = 1.5;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.1, 0.16), 1.2 + (walk ? Math.sin(a * 2) * 0.025 : 0) - 0.07 * k.on, 0); B.rotation.set(0, walk ? Math.sin(a) * 0.05 : k.n(0, 0.5, -0.45), (walk ? -0.03 : 0) + k.n(0, 0.05, -0.12)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, K, 0.56, 0.15, 0.64, 0.16); cuirass(B, m, K); for (const s of [-1, 1]) pauldron(B, m, s, K * 1.12); hollowHelm(B, m, 0.9 * K, 0.135 * K, walk ? -Math.sin(a) * 0.05 : k.n(0, -0.35, 0.3), 0, 11);
  // 등의 부채 두 장과 망토
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = 0.35 + i * 0.3, o = new THREE.Group(); o.position.set(-0.3, 0.72, s * 0.16); o.rotation.x = s * q; o.rotation.z = 0.18; o.add(mesh(facePlate([[-0.035, 0.12], [0.035, 0.12], [0.075, 0.78 - i * 0.05], [0, 0.88 - i * 0.05], [-0.075, 0.78 - i * 0.05]], 0.022, 0.005), i % 2 ? m.blue : m.gold)); B.add(o); }
  for (let i = 0; i < 3; i++) { const o = mesh(facePlate([[-0.15, 0], [0.15, 0], [0.19, -1.02], [-0.19, -1.02]], 0.016, 0.004), m.cloth, -0.3 - Math.abs(i - 1) * -0.04, 0.78, (i - 1) * 0.26); o.rotation.z = -0.13 - (walk ? 0.08 + Math.sin(a * 2 + i) * 0.05 : 0) + k.n(0, 0.05, -0.18); B.add(o); }
  // 깃대: 세워 들었다가 아래쪽 끝으로 가로 후려친다
  const W = new THREE.Group(); W.position.set(0.42 + k.n(0, -0.1, 0.34), 1.42 + k.n(0, 0.1, -0.24), k.n(0.44, 0.62, 0.1)); W.rotation.set(k.n(0, -0.2, 0.25), k.n(0, 0.2, -0.4), k.n(0.06, 0.42, -0.95) + (walk ? Math.sin(a) * 0.03 : 0), 'YXZ'); g.add(W); // 자루가 +y 로 뻗는다
  tube(W, V(0, -1.3, 0), V(0, 1.86, 0), 0.036, 0.03, m.wood, 8); W.add(mesh(new THREE.SphereGeometry(0.1, 9, 7).scale(1, 1.3, 1), m.gold, 0, -1.34, 0)); for (let i = 0; i < 4; i++) { const q = i / 4 * TAU; const o = mesh(prism([[0.05, -0.12], [0.17, -0.02], [0.05, 0.12]], 0.03, 0.006), m.steel, 0, -1.3, 0); o.rotation.y = q; W.add(o); }
  // 꼭대기의 해 무늬와 가로대, 세 폭 깃발
  W.add(mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 20).rotateY(Math.PI / 2), m.gold, 0, 2.06, 0)); W.add(lit(new THREE.SphereGeometry(0.1, 12, 8).scale(0.4, 1, 1), m.sun, 0, 2.06, 0)); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU, o = mesh(new THREE.ConeGeometry(0.032, 0.15, 4), i % 2 ? m.steel : m.gold, 0, 2.06 + Math.cos(q) * 0.24, Math.sin(q) * 0.24); o.rotation.x = q; W.add(o); }
  tube(W, V(0, 1.72, -0.46), V(0, 1.72, 0.46), 0.024, 0.024, m.gold, 6); for (const s of [-1, 1]) W.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), m.gold, 0, 1.72, s * 0.47));
  const sway = walk ? Math.sin(a) * 0.1 : k.n(0, 0.12, -0.3); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const o = mesh(facePlate([[-0.15, 0.17], [0.15, 0.17], [0.15, -0.17], [i === 2 ? 0 : 0, i === 2 ? -0.28 : -0.17], [-0.15, -0.17]], 0.018, 0.003), j === 1 ? m.cream : m.cloth, -0.03 - sway * (i + 0.5) * 0.35, 1.52 - i * 0.33, (j - 1) * 0.3); o.rotation.z = -sway * (0.5 + i * 0.5); W.add(o); }
  W.add(lit(facePlate(ngon(8, 0.085), 0.03, 0.004), m.sun, 0.005 - sway * 0.5, 1.2, 0)); W.updateMatrixWorld(true);
  for (const s of [-1, 1]) arm(g, m, B.localToWorld(V(0.03, 0.5 * K, s * 0.3 * K)), W.localToWorld(s > 0 ? V(0, 0.06, 0) : V(0, -0.3, 0)), K, V(-0.5, -1, s * 0.5));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { vc_armor: armor, vc_lancer: lancer, vc_bearer: bearer };
