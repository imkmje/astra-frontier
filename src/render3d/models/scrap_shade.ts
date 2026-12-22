/**
 * 5.49 다시 지은 셋: 덩어리 몇 개로만 되어 있던 소환 병력.
 *  - mag_crab 고철 게(마그나): 엔진 덮개를 등딱지로 쓴 납작한 기계. 앞에 여닫는 큰 집게 둘, 마디진 쇠다리 여섯.
 *  - mag_golem 고철 거인(마그나): 짝짝이 철판을 두른 큰 몸통, 가슴에 자석 심장, 오른손은 폐차 뭉치 주먹, 왼손은 집게.
 *  - ech_shade 메아리 그림자(에코): 얇은 수의를 걸친 작은 넋. 두 갈퀴 손.
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf, type Strike } from '../strike';
import { type P2, V, blob, cut, facePlate, hull, joint, kitMat, lit, mesh, prism, rod, seg, step, strut } from '../formKit';
import { glowMat } from '../frontierModels';
import { arm, echoPal, flatten, grp, hood, mantle, robe, wraithPhase } from '../wraithKit';

const rust = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, metalness: 0.5, flatShading: true }));
const mats = () => ({
  body: rust(0x8a6540), dark: rust(0x3a2e26), a: rust(0x5f4a38), b: rust(0x84402e), c: rust(0x566058),
  yel: kitMat(new THREE.MeshStandardMaterial({ color: 0xc9a030, roughness: 0.6, metalness: 0.3 })), black: rust(0x1e1c1a),
  steel: rust(0x9a948a), eye: glowMat(0xffcf5a, 3), core: glowMat(0xffb84a, 2.6),
});
type M = ReturnType<typeof mats>;
const X = V(1, 0, 0), Z = V(0, 0, 1);

/** 여닫는 집게: 손목 w 에서 방향 d 로 뻗은 위아래 두 턱 (open 0 다묾 ~ 1 벌림) */
function claw(g: THREE.Object3D, m: M, w: THREE.Vector3, d: THREE.Vector3, L: number, open: number): void {
  const G = new THREE.Group(); G.position.copy(w); G.quaternion.setFromUnitVectors(X, d.clone().normalize()); g.add(G);
  G.add(mesh(new THREE.CylinderGeometry(L * 0.24, L * 0.24, L * 0.3, 10).rotateX(Math.PI / 2), m.dark));
  G.add(mesh(new THREE.CylinderGeometry(L * 0.12, L * 0.12, L * 0.34, 8).rotateX(Math.PI / 2), m.yel));
  for (const s of [-1, 1]) {
    const J = new THREE.Group(); J.rotation.z = s * (0.06 + open * 0.55); G.add(J);
    const j = mesh(prism([[0, s * 0.02], [L * 0.3, s * L * 0.26], [L * 0.75, s * L * 0.22], [L * 1.02, -s * 0.0], [L * 0.7, s * L * 0.05], [L * 0.4, s * L * 0.06]], L * 0.2, L * 0.03), m.body); J.add(j);
    for (let i = 0; i < 3; i++) J.add(mesh(new THREE.ConeGeometry(L * 0.035, L * 0.1, 4).rotateX(s > 0 ? Math.PI : 0), m.steel, L * (0.45 + i * 0.16), s * L * 0.03, 0));
  }
}

/* ─────────────── 고철 게 ─────────────── */
function crab(ph0: number): THREE.Group {
  const g = new THREE.Group(), m = mats(), k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1;
  const y = 0.5 + (walk ? 0.03 * Math.cos(ph * Math.PI * 4) : 0) + k.n(0, 0.06, -0.05);
  const B = new THREE.Group(); B.position.set(k.n(0, -0.1, 0.2), y, 0); B.rotation.z = k.n(0, 0.14, -0.12); g.add(B);
  // 배판 + 납작한 등딱지(엔진 덮개) + 이음 띠
  const O: P2[] = [[0.5, 0.18], [0.3, 0.46], [-0.2, 0.52], [-0.52, 0.3], [-0.52, -0.3], [-0.2, -0.52], [0.3, -0.46], [0.5, -0.18]];
  B.add(mesh(hull([[O, -0.16, 0.7], [O, 0, 0.98]]), m.dark));
  B.add(mesh(hull([[O, 0.02, 1.04], [O, 0.16, 0.94], [O, 0.3, 0.6]]), m.body));
  B.add(mesh(hull([[[[0.2, 0.2], [-0.3, 0.24], [-0.3, -0.24], [0.2, -0.2]], 0.26], [[[0.12, 0.14], [-0.24, 0.18], [-0.24, -0.18], [0.12, -0.14]], 0.38]]), m.a));
  for (let i = 0; i < 4; i++) B.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.34), m.black, -0.2 + i * 0.09, 0.385, 0));            // 바람 구멍
  for (let i = 0; i < 5; i++) B.add(mesh(facePlate([[-0.05, 0], [0.05, 0], [0.05, 0.09], [-0.05, 0.09]], 0.03, 0), i % 2 ? m.black : m.yel, 0.5, 0.0, -0.2 + i * 0.1));
  for (const s of [-1, 1]) rod(B, V(-0.42, 0.2, s * 0.2), V(-0.6, 0.42, s * 0.24), 0.035, 0.045, m.dark, 6);                       // 배기통
  // 눈: 짧은 대 끝 전조등
  for (const s of [-1, 1]) { rod(B, V(0.34, 0.2, s * 0.14), V(0.44, 0.4, s * 0.17), 0.025, 0.025, m.dark, 5); B.add(mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.08, 8).rotateZ(-Math.PI / 2), m.dark, 0.46, 0.42, s * 0.17)); B.add(lit(new THREE.SphereGeometry(0.055, 8, 6), m.eye, 0.5, 0.42, s * 0.17)); }
  // 집게 둘: 벌려 들었다가 앞으로 뻗으며 문다
  const open = k.n(walk ? 0.25 : 0.2, 1, 0, 0.7);
  for (const s of [-1, 1]) {
    const L = s > 0 ? 0.52 : 0.42, sh = V(0.34, 0.02, s * 0.36);
    const w = k.v(V(0.78, 0.06, s * 0.46), V(0.52, 0.5, s * 0.62), V(1.02, 0.02, s * 0.2), V(0.86, 0.3, s * 0.42));
    const el = joint(sh, w, 0.38, 0.38, V(0, 0.6, s));
    strut(B, sh, el, seg(0.07), 0.12, m.a, Z); strut(B, el, w, seg(0.065), 0.12, m.body, Z);
    B.add(mesh(new THREE.OctahedronGeometry(0.08, 0), m.dark, el.x, el.y, el.z));
    claw(B, m, w, k.v(V(1, -0.1, -s * 0.12), V(1, 0.5, -s * 0.1), V(1, -0.25, -s * 0.2)), L, open);
  }
  // 다리 여섯: 셋씩 번갈아 딛는다
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [dx, up] = step(ph, (i + (s > 0 ? 0 : 1)) % 2 ? 0.5 : 0, 0.42, 0.14, 0.58);
    const hx = 0.2 - i * 0.24, hip = V(hx, y - 0.02, s * 0.42), foot = V(hx * 1.5 + 0.02 + dx, up, s * 0.88);
    const knee = joint(hip, foot, 0.42, 0.6, V(0, 1, s * 0.4));
    strut(g, hip, knee, seg(0.055), 0.08, m.a, X); strut(g, knee, foot, [[0, 0.05], [0.2, 0.06], [1, 0.012], [1, -0.012], [0.2, -0.05], [0, -0.04]], 0.07, m.dark, X);
    g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), m.yel, knee.x, knee.y, knee.z));
  }
  return g;
}

/* ─────────────── 고철 거인 ─────────────── */
/** 팔 하나: 어깨 → 팔꿈치 → 손목 (기둥 + 덧댄 판) */
function limbOf(B: THREE.Object3D, m: M, sh: THREE.Vector3, w: THREE.Vector3, s: number): void {
  const el = joint(sh, w, 0.85, 0.85, V(-0.7, -0.5, s));
  const [a0, a1] = cut(sh, el, 0.05), [b0, b1] = cut(el, w, 0.05);
  strut(B, a0, a1, seg(0.2), 0.34, m.dark, Z); strut(B, a0, a1, [[0.1, 0.12], [0.2, 0.26], [0.8, 0.22], [0.9, 0.1]], 0.4, s > 0 ? m.b : m.c, Z);
  strut(B, b0, b1, seg(0.22), 0.36, m.body, Z);
  B.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 10).rotateX(Math.PI / 2), m.yel, el.x, el.y, el.z));
  rod(B, sh.clone().lerp(el, 0.35).add(V(-0.16, 0, 0)), el.clone().lerp(w, 0.5).add(V(-0.12, 0, 0)), 0.04, 0.03, m.steel, 6);       // 유압대
}
function golem(ph0: number): THREE.Group {
  const g = new THREE.Group(), m = mats(), k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, a = walk ? ph * Math.PI * 2 : 0;
  const y = 1.55 + (walk ? 0.05 * Math.cos(a * 2) : 0) - k.on * 0.08;
  // 다리: 굵은 두 다리, 크기가 다른 쇠 신발
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, 0.95, 0.26, 0.62);
    const hip = V(-0.05, y - 0.05, s * 0.42), foot = V(0.05 + dx + s * k.on * (0.12 + 0.2 * k.lunge), up, s * 0.52), ankle = foot.clone().add(V(-0.05, 0.26, 0));
    const knee = joint(hip, ankle, 0.72, 0.68, V(1, 0, 0));
    const [t0, t1] = cut(hip, knee, 0.05), [s0, s1] = cut(knee, ankle, 0.04);
    strut(g, t0, t1, seg(0.21), 0.36, m.dark, X); strut(g, s0, s1, seg(0.2), 0.34, s > 0 ? m.a : m.c, X);
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.44, 10).rotateX(Math.PI / 2), m.yel, knee.x, knee.y, knee.z));
    const ft = mesh(prism([[0.46, 0], [0.4, 0.16], [0.1, 0.28], [-0.26, 0.24], [-0.32, 0]], s > 0 ? 0.46 : 0.4, 0.04), m.dark, foot.x, foot.y + 0.04, foot.z); ft.rotation.z = -up * 0.4; g.add(ft);
  }
  const B = new THREE.Group(); B.position.set(k.on * 0.12 * k.lunge, y, 0); B.rotation.set(walk ? Math.sin(a) * 0.03 : 0, (walk ? Math.sin(a) * 0.07 : 0) + k.n(0, -0.5, 0.5), k.n(-0.06, 0.12, -0.34)); g.add(B);
  // 몸통: 허리 드럼 → 짝짝이 철판 가슴
  B.add(mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.36, 12), m.dark, 0, 0.06, 0));
  for (const yy of [-0.04, 0.14]) B.add(mesh(new THREE.TorusGeometry(0.45, 0.03, 4, 14).rotateX(Math.PI / 2), m.steel, 0, yy, 0));
  const T: P2[] = [[0.56, 0.22], [0.36, 0.66], [-0.36, 0.7], [-0.62, 0.34], [-0.62, -0.34], [-0.36, -0.7], [0.36, -0.66], [0.56, -0.22]];
  B.add(mesh(hull([[T, 0.22, 0.72], [T, 0.6, 1.04], [T, 1.0, 1.08], [T, 1.28, 0.7]]), m.body));
  B.add(mesh(prism([[0.0, 0.42], [0.6, 0.5], [0.66, 0.98], [0.2, 1.2], [-0.1, 1.0]], 0.1, 0.02), m.b, 0, 0, 0.62));                 // 오른쪽 덧판
  B.add(mesh(prism([[0.1, 0.4], [0.58, 0.56], [0.52, 1.02], [-0.2, 1.12], [-0.3, 0.6]], 0.1, 0.02), m.c, 0, 0, -0.62));
  B.add(mesh(hull([[T, 1.18, 0.86], [T, 1.36, 0.5]]), m.a));
  for (let i = 0; i < 6; i++) B.add(mesh(facePlate([[-0.07, 0], [0.05, 0], [0.07, 0.14], [-0.05, 0.14]], 0.04, 0), i % 2 ? m.black : m.yel, 0.6, 0.3, -0.3 + i * 0.12));
  // 자석 심장: 둥근 통 속 빛 + 말굽 자석 테
  B.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 14).rotateZ(-Math.PI / 2), m.dark, 0.6, 0.78, 0));
  B.add(lit(new THREE.SphereGeometry(0.2, 12, 8).scale(0.6, 1, 1), m.core, 0.67, 0.78, 0));
  B.add(mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 18).rotateY(Math.PI / 2), m.yel, 0.68, 0.78, 0));
  // 머리: 납작한 운전칸 + 눈 둘, 등에 굴뚝 둘과 박힌 바퀴
  const H = new THREE.Group(); H.position.set(0.3, 1.36, 0); B.add(H);
  H.add(mesh(hull([[[[0.28, 0.26], [-0.26, 0.3], [-0.26, -0.3], [0.28, -0.26]], 0], [[[0.2, 0.22], [-0.24, 0.26], [-0.24, -0.26], [0.2, -0.22]], 0.3]]), m.a));
  H.add(mesh(new THREE.BoxGeometry(0.1, 0.05, 0.56), m.dark, 0.26, 0.24, 0));
  for (const s of [-1, 1]) H.add(lit(new THREE.SphereGeometry(0.065, 8, 6), m.eye, 0.27, 0.14, s * 0.13));
  for (const s of [-1, 1]) rod(B, V(-0.42, 1.1, s * 0.3), V(-0.6, 1.75 - (s > 0 ? 0 : 0.2), s * 0.34), 0.09, 0.08, m.dark, 8);
  B.add(mesh(new THREE.TorusGeometry(0.26, 0.1, 6, 14).rotateY(Math.PI / 2), m.black, -0.72, 0.72, 0));
  // 어깨: 큰 드럼 + 덮개
  for (const s of [-1, 1]) {
    B.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 12).rotateX(Math.PI / 2), m.dark, 0, 1.02, s * 0.84));
    B.add(mesh(hull([[[[0.34, 0.2], [-0.34, 0.24], [-0.3, -0.2], [0.3, -0.2]], 0], [[[0.2, 0.12], [-0.2, 0.14], [-0.2, -0.14], [0.2, -0.14]], 0.18]]), s > 0 ? m.b : m.c, 0, 1.2, s * 0.86));
  }
  // 오른팔: 폐차 뭉치 주먹으로 내려친다. 왼팔: 집게
  const sw = walk ? Math.sin(a) : 0;
  const fist = k.v(V(0.5 - sw * 0.24, -0.2, 1.06), V(-0.24, 1.98, 1.0), V(1.12, -0.06, 0.4), V(0.86, 1.62, 0.8));
  limbOf(B, m, V(0, 1.02, 0.94), fist, 1);
  const F = new THREE.Group(); F.position.copy(fist); F.rotation.z = k.n(0, 1.2, -0.6); B.add(F);
  F.add(mesh(blob([[0.3, 0.2, 0.2], [0.34, -0.2, 0.16], [0.28, -0.22, -0.2], [0.32, 0.16, -0.22], [-0.24, 0.26, 0.22], [-0.28, -0.24, 0.24], [-0.24, 0.22, -0.26], [-0.22, -0.28, -0.22], [0.08, 0.34, 0], [0.05, -0.34, 0.04]]), m.body));
  for (const [dx, dy, dz, r] of [[0.16, 0.24, 0.1, 0.4], [0.3, -0.04, -0.08, 1.2], [-0.04, -0.26, 0.12, 2.1]] as const) { const p = mesh(new THREE.BoxGeometry(0.3, 0.1, 0.34), m.b, dx, dy, dz); p.rotation.z = r; F.add(p); }
  F.add(mesh(new THREE.TorusGeometry(0.17, 0.06, 5, 12), m.black, 0, 0.02, 0.26));
  const hand = k.v(V(0.56 + sw * 0.24, -0.16, -1.06), V(0.72, 0.5, -0.86), V(-0.08, 0.12, -1.16));
  limbOf(B, m, V(0, 1.02, -0.94), hand, -1);
  claw(B, m, hand, k.v(V(0.6, -1, 0.1), V(1, 0.1, 0.2), V(0.3, -1, 0)), 0.6, k.n(0.35, 0.8, 0.3));
  return g;
}

/* ─────────────── 메아리 그림자 ─────────────── */
/** 두 갈퀴 손이 차례로 휘둘러진다 (오른손이 먼저 크게) */
function shade(ph0: number): THREE.Group {
  const k: Strike = strikeOf(ph0), { moving, t, bob } = wraithPhase(k.ph), P = echoPal(), root = new THREE.Group();
  const b = grp(root, k.on * 0.16 * k.lunge, 0.36 + bob + k.n(0, 0.08, -0.04), 0, 0, k.n(0, -0.55, 0.55), k.n(moving ? -0.16 : -0.08, 0.1, -0.36));
  const top = 1.0, hem = 0.6;
  robe(b, P, { top, hem, rSh: 0.15, rHem: 0.17, strips: 6, len: 0.72, trail: 0.5, seed: 9 }, t, moving);
  mantle(b, P.cloth2, top - 0.02, 0.22, 0.26, 0.82, 5, 0.7);
  hood(b, P, 0.05, top + 0.13, 0.15, -0.25, 0.7);
  for (const s of [-1, 1]) {
    const sw = moving ? Math.sin(t + (s > 0 ? 0 : Math.PI)) * 0.06 : 0, hit = s > 0;
    const w0 = V(0.4 + sw, top - 0.34, s * 0.22), e0 = V(0.18, top - 0.32, s * 0.28);
    const w = hit ? k.v(w0, V(-0.08, top + 0.32, 0.42), V(0.56, top - 0.46, -0.06), V(0.5, top + 0.16, 0.26)) : k.v(w0, V(0.42, top - 0.12, -0.26), V(0.02, top - 0.42, -0.36));
    const e = hit ? k.v(e0, V(-0.1, top + 0.04, 0.4), V(0.3, top - 0.24, 0.2)) : k.v(e0, V(0.2, top - 0.26, -0.3), V(-0.06, top - 0.3, -0.32));
    arm(b, P, V(0, top - 0.08, s * 0.14), e, w, 0.042, { dir: hit ? k.v(V(1, -0.2, 0), V(0.2, 1, 0.2), V(0.8, -0.8, -0.4)) : V(1, -0.2, 0), size: 0.15 + (hit ? 0.06 * k.on : 0), curl: 0.6, n: 3, spread: 1.4 });
  }
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { mag_crab: crab, mag_golem: golem, ech_shade: shade };
