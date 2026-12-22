/**
 * 차량 다시 지음. 예전에는 에테르 수송차 · 총독 수송선 · 강습 수송차 · 개척단 차량이 모두 같은 차체였고, 열차 객차 셋은 무한궤도 전차였다.
 * 멀리서 윤곽만 보고 무엇을 싣고 가는지 알아보게 한다. 바퀴와 궤도는 나아간 거리만큼 실제로 굴러간다.
 *  - en_raider 강습 수송차 · un_tanker 에테르 수송차 · un_howitzer 자주 포대 · ug_lancer 친위 기갑 · un_gunship 공격기 편대 · un_shuttle 총독 지휘 수송선
 *  - en_escortCar 호위 장갑차량 · en_cargoCar 화물 객차 · en_turretCar 포탑 객차 (궤도 위를 달리는 쇠바퀴)
 *  - cv_hauler 개척단 수송 장갑차 · cv_evac 잠깬터 피난 차량
 * 앞이 +x, 위가 +y. ph: 0~1 굴러가기, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 * 도는 포탑이 있으면 g.userData.turret, 포구는 g.userData.muzzle 에 적어 둔다 (units3d 가 따로 굽는다).
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { facePlate, hullX, kitMat, lit, mesh, prism, tube, type P2 } from '../shapeKit';
import { TAU, V } from '../trooperKit';
import { lamp, mats, RUST, type M, type Pal } from './foe_walkers';

export const UNION: Pal = { plate: 0xa8473a, plate2: 0x7d3730, frame: 0x57504c, dark: 0x2b2a2c, trim: 0x9a9088, glow: 0xffa04a };
export const LACQ: Pal = { plate: 0x5c2430, plate2: 0x3f1a24, frame: 0x38333a, dark: 0x1f1c22, trim: 0xc49a4a, glow: 0xff5a3c };
const PIONEER: Pal = { plate: 0xd8d4c6, plate2: 0x3f7f8c, frame: 0x59616a, dark: 0x2a2f36, trim: 0xd9a23c, glow: 0x7fe6ff };
const go = (ph: number) => (ph >= 0 && ph < 1 ? ph : 0);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylX = (r0: number, r1: number, h: number, n: number) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2);
const sym = (p: P2[]): P2[] => [...p, ...p.slice().reverse().map(([a, b]) => [-a, b] as P2)];

/** 바퀴: 한 바퀴의 1/3 이 한 주기 → 한 주기에 2πr/3 만큼 나아간다 */
export const wheelStride = (r: number) => (TAU * r) / 3;
export function wheel(g: THREE.Object3D, M: M, x: number, z: number, r: number, w: number, ph: number, rail = false): void {
  const k = new THREE.Group(); k.position.set(x, r, z); k.rotation.z = -go(ph) * TAU / 3; g.add(k); const s = Math.sign(z);
  k.add(mesh(new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2), M.dark));
  k.add(mesh(new THREE.CylinderGeometry(r * (rail ? 0.86 : 0.62), r * (rail ? 0.86 : 0.58), w + 0.04, 12).rotateX(Math.PI / 2), rail ? M.frame : M.trim));
  for (let i = 0; i < 3; i++) { const b = mesh(box(r * (rail ? 1.5 : 1.0), r * 0.2, 0.05), M.dark, 0, 0, s * (w / 2 + 0.03)); b.rotation.z = i * Math.PI / 3; k.add(b); }
  if (!rail) for (let i = 0; i < 9; i++) { const a = i * TAU / 9, t = mesh(box(r * 0.26, r * 0.13, w * 1.02), M.frame, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, 0); t.rotation.z = a + Math.PI / 2; k.add(t); }
}
/** 무한궤도: 판이 고리를 따라 한 칸씩 옮겨 간다 (한 주기 = 한 칸) */
export const LINK = 0.42;
export function track(g: THREE.Object3D, M: M, z: number, L: number, r: number, w: number, ph: number, cover = true): void {
  const n = Math.round((2 * L + TAU * r) / LINK), per = 2 * L + TAU * r, d = per / n, h = L / 2;
  for (let i = 0; i < n; i++) {
    let s = ((i + go(ph)) * d) % per, x: number, y: number, a: number; // 아래쪽 앞 → 뒤
    if (s < L) { x = h - s; y = 0; a = 0; } else if ((s -= L) < Math.PI * r) { const t = s / r; x = -h - Math.sin(t) * r; y = r - Math.cos(t) * r; a = -t; }
    else if ((s -= Math.PI * r) < L) { x = -h + s; y = 2 * r; a = Math.PI; } else { const t = (s - L) / r; x = h + Math.sin(t) * r; y = r + Math.cos(t) * r; a = Math.PI - t; }
    const p = mesh(prism([[-d * 0.46, 0], [d * 0.46, 0], [d * 0.4, 0.09], [-d * 0.4, 0.09]], w, 0.01), i % 2 ? M.dark : M.frame, x, y, z); p.rotation.z = a; g.add(p);
  }
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.78, w * 0.8, 9).rotateX(Math.PI / 2), i % 4 ? M.frame : M.trim, -h + i * L / 4, r, z));
  if (cover) g.add(mesh(prism([[-h - r, 2 * r + 0.02], [h + r, 2 * r - 0.1], [h + r * 0.7, 2 * r + 0.14], [-h - r, 2 * r + 0.16]], w * 1.12, 0.02), M.plate2, 0, 0.03, z));
}
/** 포탑 자리 만들기: 도는 축은 T 의 가운데 */
export function turretAt(g: THREE.Group, x: number, y: number, mx: number, my: number): THREE.Group {
  const T = new THREE.Group(); T.position.set(x, y, 0); g.add(T); const m = new THREE.Object3D(); m.position.set(mx, my, 0); T.add(m); g.userData.turret = T; g.userData.muzzle = m; return T;
}
/** 작은 기관총좌: 방패판 + 총 n 자루 */
function mgTurret(g: THREE.Group, M: M, x: number, y: number, k: number, n = 1): THREE.Group {
  const T = turretAt(g, x, y, 1.0 * k, 0.24 * k);
  T.add(mesh(new THREE.CylinderGeometry(0.3 * k, 0.36 * k, 0.12 * k, 10), M.dark, 0, 0.05 * k, 0)); T.add(mesh(box(0.42 * k, 0.24 * k, 0.24 * k), M.frame, 0, 0.22 * k, 0));
  T.add(mesh(facePlate(sym([[0.12 * k, -0.18 * k], [0.4 * k, -0.1 * k], [0.36 * k, 0.24 * k], [0.14 * k, 0.3 * k]]), 0.05 * k, 0.01), M.plate, 0.26 * k, 0.26 * k, 0));
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.16 * k; tube(T, V(0.1 * k, 0.24 * k, z), V(0.98 * k, 0.24 * k, z), 0.05 * k, 0.04 * k, M.dark, 7); T.add(mesh(cylX(0.065 * k, 0.065 * k, 0.12 * k, 7), M.trim, 0.96 * k, 0.24 * k, z)); }
  return T;
}

/* ─────────────── 강습 수송차: 지붕 없는 약탈 트럭 ─────────────── */
function raider(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST);
  for (const x of [1.15, -1.1]) for (const s of [-1, 1]) wheel(g, M, x, s * 0.92, 0.5, 0.42, ph);
  g.add(mesh(prism([[1.7, 0.5], [1.55, 0.82], [-1.7, 0.82], [-1.75, 0.55]], 1.2, 0.03), M.dark));
  g.add(mesh(hullX([[[[0.5, 0.8], [0.45, 1.12], [-0.45, 1.12], [-0.5, 0.8]], 1.75], [[[0.62, 0.78], [0.6, 1.3], [-0.6, 1.3], [-0.62, 0.78]], 0.75]]), M.plate));   // 앞 뚜껑
  g.add(mesh(prism([[0.7, 1.28], [0.35, 1.72], [0.28, 1.72], [0.6, 1.28]], 1.15, 0.02), M.frame));                                                        // 비스듬한 앞유리 틀
  for (const s of [-1, 1]) { g.add(mesh(prism([[0.72, 0.8], [0.72, 1.25], [-1.7, 1.38], [-1.8, 0.8]], 0.1, 0.02), M.plate2, 0, 0, s * 0.68)); for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.07, 0.28, 5).rotateX(s * Math.PI / 2), M.trim, 0.3 - i * 0.75, 1.05, s * 0.86)); }
  for (const x of [0.32, -1.6]) { for (const s of [-1, 1]) tube(g, V(x, 1.2, s * 0.62), V(x - 0.1, 2.0, s * 0.5), 0.05, 0.05, M.frame); tube(g, V(x - 0.1, 2.0, -0.52), V(x - 0.1, 2.0, 0.52), 0.05, 0.05, M.frame); }
  for (const s of [-1, 1]) tube(g, V(0.22, 2.0, s * 0.5), V(-1.7, 2.0, s * 0.5), 0.045, 0.045, M.frame);
  const pl = mesh(facePlate(sym([[0.1, -0.35], [0.95, -0.2], [1.05, 0.25], [0.1, 0.42]]), 0.1, 0.02), M.frame, 1.95, 0.72, 0); g.add(pl); for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(0.08, 0.42, 4).rotateZ(-Math.PI / 2), M.trim, 2.18, 0.6 + (i % 2) * 0.16, (i - 2) * 0.42));   // 들이받는 쟁기
  for (const s of [-1, 1]) { g.add(lit(cylX(0.12, 0.12, 0.08, 8), M.glow, 1.78, 1.08, s * 0.3)); tube(g, V(-1.55, 0.9, s * 0.78), V(-2.0, 1.5, s * 0.82), 0.09, 0.08, M.dark, 7); g.add(lit(cylX(0.06, 0.06, 0.05, 6), M.glow, -2.02, 1.52, s * 0.82)); g.add(mesh(box(0.55, 0.3, 0.4), M.frame, -1.1, 1.05, s * 0.35)); }
  mgTurret(g, M, -0.6, 1.98, 1.15);
  return g;
}

/* ─────────────── 에테르 수송차: 빛나는 통을 실은 여섯 바퀴 ─────────────── */
function tanker(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION);
  for (const x of [2.0, -0.9, -2.0]) for (const s of [-1, 1]) wheel(g, M, x, s * 0.95, 0.52, 0.44, ph);
  g.add(mesh(box(5.4, 0.3, 1.1), M.dark, -0.2, 0.75, 0));
  g.add(mesh(prism([[1.35, 0.7], [2.75, 0.7], [2.85, 1.35], [2.4, 1.5], [2.1, 2.15], [1.35, 2.2]], 1.7, 0.05), M.plate)); g.add(mesh(prism([[2.44, 1.52], [2.15, 2.05], [2.22, 2.08], [2.52, 1.54]], 1.4, 0.01), M.dark));
  for (const s of [-1, 1]) { g.add(mesh(prism([[1.55, 1.55], [2.2, 1.55], [2.0, 2.0], [1.55, 2.0]], 0.04, 0.01), M.dark, 0, 0, s * 0.88)); lamp(g, M, 2.86, 1.05, s * 0.6, 0.26, 0.14); tube(g, V(1.25, 1.0, s * 0.8), V(1.2, 2.75, s * 0.8), 0.08, 0.08, M.trim, 7); }
  g.add(mesh(facePlate(sym([[0.1, -0.22], [0.95, -0.22], [0.95, 0.12], [0.1, 0.18]]), 0.1, 0.02), M.frame, 2.92, 0.72, 0));
  // 통: 둥근 몸 · 쇠테 넷 · 가운데를 도는 빛나는 창 · 옆 짐표
  g.add(mesh(cylX(0.86, 0.86, 3.3, 14), M.plate2, -1.15, 1.75, 0)); for (const e of [-1, 1]) g.add(mesh(cylX(e > 0 ? 0.86 : 0.55, e > 0 ? 0.55 : 0.86, 0.3, 14), M.plate, -1.15 + e * 1.8, 1.75, 0));
  for (const x of [-2.6, -1.8, -0.5, 0.3]) g.add(mesh(new THREE.TorusGeometry(0.88, 0.05, 4, 14).rotateY(Math.PI / 2), M.trim, x, 1.75, 0));
  g.add(lit(cylX(0.885, 0.885, 0.62, 14), M.glow, -1.15, 1.75, 0)); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; const b = mesh(box(0.7, 0.08, 0.1), M.frame, -1.15, 1.75 + Math.cos(a) * 0.9, Math.sin(a) * 0.9); b.rotation.x = a; g.add(b); }
  for (const s of [-1, 1]) { g.add(mesh(box(3.0, 0.12, 0.3), M.dark, -1.15, 0.98, s * 0.72)); tube(g, V(-2.7, 1.15, s * 0.5), V(-3.0, 0.85, s * 0.4), 0.07, 0.07, M.trim); }
  mgTurret(g, M, 1.7, 2.18, 1.1);
  return g;
}

/* ─────────────── 자주 포대: 치켜든 긴 포 + 뒤쪽 버팀 삽 ─────────────── */
function howitzer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION);
  for (const s of [-1, 1]) track(g, M, s * 0.88, 2.5, 0.36, 0.5, ph);
  g.add(mesh(prism([[1.9, 0.5], [2.0, 0.85], [0.9, 1.15], [-1.7, 1.15], [-1.75, 0.4], [1.5, 0.35]], 1.3, 0.04), M.plate)); for (const s of [-1, 1]) lamp(g, M, 1.78, 0.98, s * 0.45, 0.18, 0.1);
  g.add(mesh(prism([[-1.75, 0.8], [-2.25, 0.1], [-2.4, 0.12], [-2.1, 0.95]], 1.5, 0.03), M.frame));
  for (let i = 0; i < 4; i++) g.add(mesh(cylX(0.1, 0.1, 0.7, 8), i % 2 ? M.trim : M.dark, -1.5, 1.26, (i - 1.5) * 0.24));
  const T = turretAt(g, -0.35, 1.15, 3.0, 1.75);
  T.add(mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.14, 12), M.dark, 0, 0.06, 0));
  for (const s of [-1, 1]) T.add(mesh(prism([[-0.7, 0.1], [0.75, 0.1], [0.55, 0.95], [-0.2, 1.05], [-0.7, 0.6]], 0.12, 0.03), M.plate, 0, 0, s * 0.62));
  T.add(mesh(facePlate([[-0.62, 0], [-0.22, 0], [-0.22, 0.75], [0.22, 0.75], [0.22, 0], [0.62, 0], [0.62, 0.9], [-0.62, 0.9]], 0.1, 0.02), M.plate2, 0.72, 0.12, 0));
  const a = 0.46, d = V(Math.cos(a), Math.sin(a), 0), o = V(0.1, 0.42, 0), at = (t: number) => o.clone().addScaledVector(d, t);
  tube(T, at(-0.75), at(0.8), 0.26, 0.24, M.dark, 9); tube(T, at(0.7), at(3.05), 0.17, 0.13, M.frame, 9); tube(T, at(2.9), at(3.3), 0.22, 0.22, M.trim, 9); tube(T, at(3.28), at(3.34), 0.12, 0.12, M.glow, 8, true);
  for (const s of [-1, 1]) tube(T, at(0.2).add(V(0, -0.18, s * 0.2)), at(1.7).add(V(0, -0.14, s * 0.12)), 0.06, 0.05, M.trim); T.add(mesh(box(0.5, 0.35, 0.8), M.frame, -0.55, 0.3, 0));
  return g;
}

/* ─────────────── 친위 기갑: 창처럼 긴 포신의 검붉은 전차 ─────────────── */
function lancer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ);
  for (const s of [-1, 1]) { track(g, M, s * 1.05, 2.9, 0.42, 0.6, ph); g.add(mesh(prism([[1.9, 0.45], [1.75, 0.98], [-1.9, 0.98], [-1.9, 0.5]], 0.09, 0.02), M.plate, 0, 0, s * 1.42)); g.add(mesh(box(3.5, 0.06, 0.05), M.trim, -0.05, 0.93, s * 1.48)); for (let i = 0; i < 4; i++) g.add(mesh(new THREE.OctahedronGeometry(0.09, 0), M.trim, 1.3 - i * 0.9, 0.7, s * 1.49)); }
  g.add(mesh(prism([[2.35, 0.6], [2.1, 0.95], [0.9, 1.28], [-2.0, 1.28], [-2.2, 0.55], [1.9, 0.35]], 1.6, 0.05), M.plate)); g.add(mesh(prism([[2.42, 0.62], [1.0, 1.3], [0.95, 1.38], [2.5, 0.7]], 0.12, 0.02), M.trim));
  for (const s of [-1, 1]) { lamp(g, M, 2.06, 1.02, s * 0.6, 0.3, 0.07); g.add(lit(box(0.05, 0.18, 0.4), M.glow, -2.18, 1.0, s * 0.42)); }
  const T = turretAt(g, -0.25, 1.28, 3.75, 0.42);
  T.add(mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.12, 12), M.dark, 0, 0.05, 0));
  T.add(mesh(hullX([[sym([[0.55, 0.1], [0.35, 0.55]]), 1.0], [sym([[0.95, 0.1], [0.62, 0.75]]), 0.35], [sym([[0.9, 0.12], [0.6, 0.72]]), -0.7], [sym([[0.6, 0.2], [0.45, 0.6]]), -1.15]]), M.plate2));
  for (const s of [-1, 1]) { const p = mesh(prism([[1.15, 0.1], [0.4, 0.7], [-0.7, 0.72], [-0.6, 0.12]], 0.07, 0.02), M.plate, 0.05, 0, s * 0.98); p.rotation.x = -s * 0.38; T.add(p); }
  T.add(mesh(cylX(0.32, 0.26, 0.5, 8), M.trim, 1.1, 0.42, 0)); tube(T, V(1.2, 0.42, 0), V(3.6, 0.42, 0), 0.14, 0.1, M.dark, 9); for (const x of [1.9, 2.6]) T.add(mesh(cylX(0.17, 0.17, 0.1, 9), M.trim, x, 0.42, 0));
  T.add(mesh(cylX(0.19, 0.15, 0.4, 8), M.frame, 3.6, 0.42, 0)); T.add(lit(cylX(0.08, 0.08, 0.05, 8), M.glow, 3.82, 0.42, 0));
  T.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.2, 8), M.plate, -0.25, 0.82, 0.25)); lamp(T, M, 0.02, 0.84, 0.25, 0.22, 0.06);
  tube(T, V(-0.9, 0.6, -0.4), V(-1.05, 2.3, -0.45), 0.03, 0.02, M.trim); T.add(mesh(prism([[0, 0], [0, 0.5], [-0.8, 0.42], [-0.6, 0.25], [-0.85, 0.05]], 0.03, 0.005), M.plate, -1.0, 1.7, -0.45));   // 친위대 깃발
  return g;
}

/* ─────────────── 공격기: 둥근 추진 날개 둘 ─────────────── */
function gunship(): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION);
  g.add(mesh(hullX([[sym([[0.1, -0.16], [0.08, 0.06]]), 2.1], [sym([[0.34, -0.3], [0.3, 0.2]]), 1.35], [sym([[0.45, -0.32], [0.36, 0.4]]), 0.2], [sym([[0.34, -0.2], [0.26, 0.36]]), -0.9], [sym([[0.1, 0.02], [0.08, 0.24]]), -2.3]]), M.plate));
  g.add(mesh(hullX([[sym([[0.12, 0.1], [0.06, 0.16]]), 1.5], [sym([[0.26, 0.15], [0.14, 0.52]]), 0.75], [sym([[0.22, 0.3], [0.12, 0.48]]), 0.1]]), M.dark)); lamp(g, M, 1.95, -0.1, 0, 0.12, 0.1);
  for (const s of [-1, 1]) {
    g.add(mesh(prism([[0.75, 0], [0.4, 0.14], [-0.6, 0.14], [-0.75, 0]], 0.9, 0.02), M.plate2, 0, 0.12, s * 0.75));
    const F = new THREE.Group(); F.position.set(0, 0.2, s * 1.6); F.rotation.z = -0.12; g.add(F);
    F.add(mesh(new THREE.TorusGeometry(0.72, 0.13, 5, 14).rotateX(Math.PI / 2).scale(1, 1.6, 1), M.frame)); F.add(mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.34, 8), M.trim)); F.add(lit(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 14), M.glow, 0, -0.14, 0));
    for (let i = 0; i < 5; i++) { const b = mesh(box(0.56, 0.03, 0.17), M.dark, Math.cos(i * TAU / 5) * 0.36, 0.05, Math.sin(i * TAU / 5) * 0.36); b.rotation.set(0.4, -i * TAU / 5, 0, 'YXZ'); F.add(b); }
    g.add(mesh(cylX(0.17, 0.17, 0.8, 7), M.dark, 0.35, -0.12, s * 0.78)); for (let i = 0; i < 3; i++) g.add(lit(cylX(0.04, 0.04, 0.03, 5), M.glow, 0.77, -0.12 + Math.cos(i * TAU / 3) * 0.09, s * 0.78 + Math.sin(i * TAU / 3) * 0.09));
    const t = mesh(prism([[-1.75, 0.15], [-2.3, 0.85], [-2.55, 0.85], [-2.35, 0.1]], 0.06, 0.01), M.plate2, 0, 0, s * 0.12); t.rotation.x = s * 0.5; g.add(t);
    g.add(mesh(cylX(0.13, 0.17, 0.7, 8), M.dark, -1.1, 0.32, s * 0.36)); g.add(lit(cylX(0.1, 0.1, 0.05, 8), M.glow, -1.47, 0.32, s * 0.36));
  }
  tube(g, V(1.3, -0.35, 0), V(2.2, -0.42, 0), 0.07, 0.06, M.dark, 7); g.add(mesh(new THREE.SphereGeometry(0.18, 7, 5), M.frame, 1.25, -0.34, 0));
  return g;
}

/* ─────────────── 총독 지휘 수송선: 금테 두른 부양선, 등에 「개문 열쇠」 ─────────────── */
function shuttle(): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ), K = kitMat(glowMat(0xb06aff, 2.6));   // 열쇠는 제 빛(보라)을 지킨다
  g.add(mesh(hullX([[sym([[0.2, 0.75], [0.15, 0.95]]), 3.2], [sym([[0.75, 0.55], [0.6, 1.3]]), 2.1], [sym([[1.05, 0.5], [0.8, 1.65]]), 0.4], [sym([[1.0, 0.5], [0.78, 1.65]]), -1.8], [sym([[0.7, 0.65], [0.55, 1.4]]), -2.6]]), M.plate));
  g.add(mesh(hullX([[sym([[0.22, 1.1], [0.14, 1.16]]), 2.45], [sym([[0.5, 1.4], [0.32, 1.86]]), 1.45], [sym([[0.5, 1.6], [0.34, 1.86]]), 0.8]]), M.dark)); lamp(g, M, 3.0, 0.88, 0, 0.3, 0.06);
  for (const s of [-1, 1]) {
    g.add(mesh(prism([[1.1, 1.24], [0.4, 1.32], [-2.0, 1.25], [-2.0, 1.15], [0.4, 1.2], [1.1, 1.14]], 0.06, 0.01), M.trim, 0, 0, s * 0.98));
    const w = mesh(prism([[1.2, 0], [-0.4, 1.0], [-1.7, 1.15], [-1.4, 0]], 0.1, 0.02).rotateX(s * Math.PI / 2), M.plate2, -0.6, 1.0, s * 0.9); g.add(w);
    g.add(mesh(cylX(0.34, 0.4, 1.5, 9), M.frame, -1.7, 0.95, s * 1.75)); g.add(mesh(new THREE.TorusGeometry(0.36, 0.06, 4, 10).rotateY(Math.PI / 2), M.trim, -0.95, 0.95, s * 1.75)); g.add(lit(cylX(0.28, 0.28, 0.06, 9), M.glow, -2.47, 0.95, s * 1.75));
    for (const x of [1.3, -1.2]) { g.add(mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.22, 10), M.dark, x, 0.42, s * 0.6)); g.add(lit(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 10), M.glow, x, 0.3, s * 0.6)); }
    const f = mesh(prism([[-1.6, 1.5], [-2.4, 2.6], [-2.75, 2.6], [-2.5, 1.4]], 0.08, 0.02), M.plate2, 0, 0, s * 0.55); f.rotation.x = s * 0.18; g.add(f);
  }
  // 개문 열쇠: 등에 묶인 보랏빛 고리 장치
  g.add(mesh(box(1.1, 0.18, 0.9), M.frame, -0.7, 1.72, 0)); g.add(lit(new THREE.TorusGeometry(0.42, 0.09, 6, 14).rotateY(0.4), K, -0.7, 2.3, 0)); g.add(mesh(new THREE.OctahedronGeometry(0.17, 0), M.trim, -0.7, 2.3, 0)); for (const s of [-1, 1]) tube(g, V(-0.7 + s * 0.45, 1.78, s * 0.3), V(-0.7 + s * 0.28, 2.1, s * 0.12), 0.05, 0.04, M.trim);
  const T = turretAt(g, 1.0, 1.7, 1.1, 0.2); T.add(mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.24, 8), M.plate2, 0, 0.14, 0)); for (const s of [-1, 1]) { tube(T, V(0.1, 0.2, s * 0.12), V(1.05, 0.2, s * 0.12), 0.05, 0.045, M.dark, 7); T.add(mesh(cylX(0.07, 0.07, 0.1, 7), M.trim, 1.02, 0.2, s * 0.12)); }
  return g;
}

/* ─────────────── 열차 객차 셋 ─────────────── */
function railBase(g: THREE.Group, M: M, ph: number, L: number): void {
  for (const c of [-1, 1]) { const x = c * (L / 2 - 0.75); for (const d of [-0.4, 0.4]) for (const s of [-1, 1]) wheel(g, M, x + d, s * 0.7, 0.32, 0.16, ph, true); for (const s of [-1, 1]) { g.add(mesh(prism([[0.65, 0.28], [0.5, 0.6], [-0.5, 0.6], [-0.65, 0.28]], 0.08, 0.02), M.frame, x, 0, s * 0.86)); g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 6).rotateX(Math.PI / 2), M.trim, x, 0.42, s * 0.93)); } }
  g.add(mesh(box(L, 0.2, 1.3), M.dark, 0, 0.72, 0));
  for (const e of [-1, 1]) { g.add(mesh(box(0.35, 0.16, 0.24), M.frame, e * (L / 2 + 0.16), 0.66, 0)); for (const s of [-1, 1]) g.add(mesh(cylX(0.13, 0.13, 0.12, 8), M.trim, e * (L / 2 + 0.08), 0.74, s * 0.46)); }
}
function escortCar(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), L = 4.2; railBase(g, M, ph, L);
  const S = sym([[0.82, 0.8], [0.86, 1.25], [0.5, 1.85]]); g.add(mesh(hullX([[S, 2.05, 0.72], [S, 1.3, 1], [S, -1.3, 1], [S, -2.05, 0.72]]), M.plate));
  for (const s of [-1, 1]) for (const x of [-1.0, 0, 1.0]) { const w = lit(box(0.42, 0.07, 0.05), M.glow, x, 1.52, s * 0.72); w.rotation.x = -s * 0.5; g.add(w); g.add(mesh(box(0.7, 0.42, 0.06), M.plate2, x, 1.02, s * 0.87)); tube(g, V(x, 1.4, s * 0.7), V(x, 1.38, s * 1.12), 0.045, 0.04, M.dark); }
  const T = turretAt(g, 0, 1.85, 2.0, 0.32); T.add(mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.12, 10), M.dark, 0, 0.05, 0)); T.add(mesh(new THREE.SphereGeometry(0.6, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.95, 1), M.plate2, 0, 0.1, 0)); tube(T, V(0.4, 0.32, 0), V(1.9, 0.32, 0), 0.13, 0.1, M.dark, 8); T.add(mesh(cylX(0.16, 0.16, 0.22, 8), M.trim, 1.88, 0.32, 0)); T.add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 7), M.frame, -0.2, 0.66, 0));
  return g;
}
function cargoCar(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), W = mats({ ...RUST, plate: 0x8a6a3e, plate2: 0x6b7058, trim: 0xb89a5e }), L = 4.2; railBase(g, M, ph, L);
  for (const s of [-1, 1]) { g.add(mesh(box(L - 0.2, 0.42, 0.08), M.plate2, 0, 1.02, s * 0.72)); for (let i = 0; i < 5; i++) g.add(mesh(box(0.1, 0.52, 0.12), M.frame, -1.85 + i * 0.925, 1.04, s * 0.75)); }
  for (const e of [-1, 1]) g.add(mesh(box(0.08, 0.42, 1.4), M.plate2, e * 2.0, 1.02, 0));
  // 짐: 크기 다른 상자 넷 · 드럼통 셋 · 방수포 덮은 더미
  for (const [x, z, w, h, d, m] of [[1.35, 0.2, 0.95, 0.85, 0.85, W.plate], [1.35, -0.38, 0.7, 0.55, 0.45, W.plate2], [0.35, -0.2, 0.8, 1.0, 0.8, W.plate], [1.2, 0.1, 0.6, 0.45, 0.55, W.trim]] as const) { const y = x === 1.2 ? 1.92 : 0.85 + h / 2; g.add(mesh(box(w, h, d), m, x, y, z)); g.add(mesh(box(w * 1.03, 0.06, d * 1.03), M.dark, x, y + h * 0.25, z)); }
  for (let i = 0; i < 3; i++) { const z = 0.42 - (i === 2 ? 0.05 : 0), x = 0.5 - i * 0.42; g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.66, 9), i % 2 ? M.plate : M.frame, x, 1.16, z)); g.add(lit(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 9), M.glow, x, 1.2, z)); }
  g.add(mesh(hullX([[sym([[0.55, 0.85], [0.2, 1.35]]), -0.5], [sym([[0.62, 0.85], [0.3, 1.75]]), -0.95], [sym([[0.62, 0.85], [0.26, 1.65]]), -1.6], [sym([[0.56, 0.85], [0.2, 1.2]]), -1.9]]), W.plate2)); for (const x of [-0.85, -1.35]) g.add(mesh(new THREE.TorusGeometry(0.66, 0.025, 3, 10, Math.PI).rotateY(Math.PI / 2).scale(1, 1.4, 0.95), W.trim, x, 0.85, 0));
  mgTurret(g, M, 0.35, 1.86, 0.95); return g;
}
function turretCar(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), L = 4.4; railBase(g, M, ph, L);
  g.add(mesh(prism([[2.2, 0.8], [1.7, 1.12], [-1.7, 1.12], [-2.2, 0.8]], 1.6, 0.04), M.plate)); g.add(mesh(new THREE.CylinderGeometry(0.98, 1.08, 0.34, 14), M.frame, 0, 1.25, 0)); for (let i = 0; i < 10; i++) g.add(mesh(new THREE.OctahedronGeometry(0.07, 0), M.trim, Math.cos(i * TAU / 10) * 1.06, 1.3, Math.sin(i * TAU / 10) * 1.06));
  for (const e of [-1, 1]) { g.add(mesh(box(0.55, 0.4, 0.9), M.plate2, e * 1.75, 1.2, 0)); lamp(g, M, e * 2.04, 1.22, 0, 0.5, 0.1); }
  const T = turretAt(g, 0, 1.42, 2.7, 1.45); T.add(mesh(hullX([[sym([[0.6, 0.05], [0.45, 0.62]]), 0.85], [sym([[0.88, 0.05], [0.66, 0.92]]), 0.2], [sym([[0.85, 0.05], [0.62, 0.85]]), -0.75], [sym([[0.6, 0.12], [0.42, 0.6]]), -1.05]]), M.plate2));
  const a = 0.4, d = V(Math.cos(a), Math.sin(a), 0); for (const s of [-1, 1]) { const o = V(0.35, 0.45, s * 0.3), at = (t: number) => o.clone().addScaledVector(d, t); tube(T, at(0), at(0.9), 0.24, 0.22, M.dark, 9); tube(T, at(0.8), at(2.3), 0.16, 0.13, M.frame, 9); tube(T, at(2.2), at(2.6), 0.19, 0.19, M.trim, 9); tube(T, at(2.58), at(2.63), 0.11, 0.11, M.glow, 8, true); }
  T.add(mesh(box(0.5, 0.3, 1.0), M.plate, -0.95, 0.5, 0)); T.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 8), M.frame, -0.3, 0.95, 0.3)); return g;
}

/* ─────────────── 개척단 수송 장갑차 ─────────────── */
function hauler(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(PIONEER);
  for (const x of [2.5, 1.2, -1.4, -2.6]) for (const s of [-1, 1]) wheel(g, M, x, s * 1.12, 0.56, 0.5, ph);
  g.add(mesh(box(6.5, 0.4, 1.5), M.dark, -0.05, 0.85, 0));
  g.add(mesh(prism([[1.6, 0.75], [3.4, 0.8], [3.5, 1.3], [2.95, 1.55], [2.6, 2.3], [1.6, 2.35]], 2.1, 0.06), M.plate)); g.add(mesh(prism([[2.98, 1.58], [2.68, 2.18], [2.76, 2.22], [3.07, 1.62]], 1.75, 0.01), M.dark)); g.add(mesh(facePlate(sym([[0.1, -0.3], [1.1, -0.2], [1.15, 0.15], [0.1, 0.25]]), 0.12, 0.03), M.frame, 3.58, 0.78, 0));
  for (const s of [-1, 1]) { lamp(g, M, 3.5, 1.15, s * 0.75, 0.32, 0.16); g.add(mesh(prism([[1.75, 1.55], [2.6, 1.55], [2.42, 2.12], [1.75, 2.12]], 0.04, 0.01), M.dark, 0, 0, s * 1.07)); g.add(mesh(box(1.7, 0.1, 0.06), M.trim, 2.4, 1.35, s * 1.08)); for (const x of [1.85, -2.0]) g.add(mesh(prism([[1.25, 1.1], [1.0, 1.36], [-1.0, 1.36], [-1.25, 1.1]], 0.55, 0.03), M.plate2, x, 0, s * 1.13)); }
  // 짐칸: 나란히 실은 큰 보급함 셋. 색 띠와 잠금쇠, 옆면 홈
  for (let i = 0; i < 3; i++) { const x = 0.75 - i * 1.4; g.add(mesh(box(1.28, 1.5, 1.95), i === 1 ? M.plate2 : M.plate, x, 1.85, 0)); g.add(mesh(box(1.32, 0.16, 2.0), i === 1 ? M.plate : M.plate2, x, 2.3, 0)); for (const s of [-1, 1]) { for (let j = 0; j < 4; j++) g.add(mesh(box(0.08, 0.85, 0.06), M.frame, x - 0.45 + j * 0.3, 1.7, s * 0.99)); g.add(lit(box(0.3, 0.07, 0.05), M.glow, x, 2.3, s * 1.02)); } g.add(mesh(box(1.0, 0.08, 1.6), M.frame, x, 2.63, 0)); }
  tube(g, V(1.7, 2.3, -0.8), V(1.6, 3.7, -0.85), 0.03, 0.02, M.trim); g.add(mesh(prism([[0, 0], [0, 0.42], [-0.75, 0.21]], 0.03, 0.005), M.trim, 1.62, 3.2, -0.84));
  mgTurret(g, M, 2.05, 2.33, 1.45, 2); return g;
}

/* ─────────────── 잠깬터 피난 차량: 창에 불 켜진 객차 셋을 이어 끈다 ─────────────── */
function evac(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats({ ...PIONEER, plate: 0xcfc4a4, plate2: 0x7c5f46, glow: 0xffd98a }), win = kitMat(glowMat(0xf2c47c, 0.75)), C = mats({ ...PIONEER, plate: 0x8c4c44, plate2: 0x4f7a62, trim: 0xc9a86a });
  for (const x of [3.2, 2.1, 0.55, -0.55, -2.1, -3.2]) for (const s of [-1, 1]) wheel(g, M, x, s * 0.92, 0.42, 0.36, ph);
  const car = (x: number, L: number, m: THREE.Material) => {
    g.add(mesh(box(L, 0.24, 1.5), M.dark, x, 0.68, 0)); const S = sym([[0.86, 0.78], [0.88, 1.7], [0.62, 2.02]]); g.add(mesh(hullX([[S, x + L / 2, 0.96], [S, x + L / 2 - 0.12, 1], [S, x - L / 2 + 0.12, 1], [S, x - L / 2, 0.96]]), m));
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const wx = x + (i - 1.5) * (L - 0.35) / 4; g.add(lit(box((L - 0.35) / 4 - 0.12, 0.36, 0.05), win, wx, 1.45, s * 0.885)); g.add(mesh(box((L - 0.35) / 4 - 0.06, 0.05, 0.09), M.frame, wx, 1.67, s * 0.89)); } g.add(mesh(box(L * 0.98, 0.1, 0.05), M.trim, x, 1.08, s * 0.89)); }
  };
  car(2.65, 2.35, M.plate); car(0, 2.35, M.plate2); car(-2.65, 2.35, M.plate); for (const x of [1.33, -1.33]) { g.add(mesh(box(0.35, 0.9, 1.1), M.dark, x, 1.3, 0)); g.add(mesh(box(0.5, 0.12, 0.2), M.frame, x, 0.7, 0)); }
  g.add(mesh(prism([[3.8, 0.78], [4.15, 0.85], [4.12, 1.3], [3.85, 1.95], [3.8, 1.95]], 1.6, 0.04), M.plate2)); g.add(mesh(prism([[4.13, 1.35], [3.92, 1.82], [3.98, 1.85], [4.2, 1.38]], 1.35, 0.01), M.dark)); for (const s of [-1, 1]) lamp(g, M, 4.17, 1.05, s * 0.55, 0.26, 0.16);
  // 지붕 짐: 보따리·궤짝·말아 묶은 이불. 급히 떠난 사람들의 살림
  for (const [x, z, w, h, d, m] of [[3.0, 0.2, 0.6, 0.32, 0.5, C.plate], [2.4, -0.25, 0.5, 0.42, 0.5, C.plate2], [0.6, 0.15, 0.7, 0.3, 0.6, C.trim], [-0.7, 0.2, 0.55, 0.4, 0.45, C.plate], [-2.2, -0.2, 0.6, 0.36, 0.55, C.plate2], [-3.0, 0.15, 0.7, 0.28, 0.6, C.trim]] as const) { g.add(mesh(box(w, h, d), m, x, 2.05 + h / 2, z)); g.add(mesh(box(w * 1.03, h * 1.03, 0.06), M.dark, x, 2.05 + h / 2, z)); }
  for (const [x, z] of [[2.75, -0.35], [0.1, -0.3], [-0.2, 0.35], [-2.65, 0.3]] as const) { g.add(mesh(cylX(0.17, 0.17, 0.7, 8), C.plate2, x, 2.2, z)); g.add(mesh(cylX(0.18, 0.18, 0.06, 8), C.trim, x, 2.2, z)); }
  tube(g, V(-3.6, 1.95, 0), V(-3.7, 3.3, 0), 0.03, 0.025, M.trim); g.add(mesh(prism([[0, 0], [0, 0.55], [-0.8, 0.5], [-0.82, 0.05]], 0.03, 0.005), M.plate, -3.66, 2.7, 0));   // 흰 피난 깃발
  mgTurret(g, M, 3.55, 1.98, 0.7); return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_raider: raider, un_tanker: tanker, un_howitzer: howitzer, ug_lancer: lancer, un_gunship: gunship, un_shuttle: shuttle,
  en_escortCar: escortCar, en_cargoCar: cargoCar, en_turretCar: turretCar, cv_hauler: hauler, cv_evac: evac,
};
