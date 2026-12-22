/**
 * 모양이 겹치던 드론과 고정 장치, 스카디의 두 대를 다시 지음.
 *  - en_mender 복구 드론(집게 팔 둘과 초록 불) · en_swarmDrone 돌격 드론(화살촉 몸과 폭약) · un_siphon 흡입 드론(빨판 관과 유리통)
 *  - un_battery 함포 포대 · un_deckBattery 기함 방어 포대 · un_flagship 기함 주포 갑판 · un_drill 연합 굴착기 · un_thirst 흡입 굴착탑 · un_gateEngine 개문 기관
 *  - ska_lance 빙창 저격포 · ska_sled 빙판 질주차
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { facePlate, hull, hullX, kitMat, lit, mesh, ngon, prism, tube, type P2 } from '../shapeKit';
import { TAU, V } from '../trooperKit';
import { RUST, mats, type Pal } from './foe_walkers';
import { LACQ, UNION, track, turretAt } from './foe_vehicles';

const FROST: Pal = { plate: 0xcfd9df, plate2: 0x7f95a6, frame: 0x4d5a66, dark: 0x272e36, trim: 0xa9c3d2, glow: 0x9fe8ff };
type M = ReturnType<typeof mats>;
const go = (ph: number) => (ph >= 0 && ph < 1 ? ph : 0);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylX = (r0: number, r1: number, h: number, n: number) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2);
const sym = (p: P2[]): P2[] => [...p, ...p.slice().reverse().map(([a, b]) => [-a, b] as P2)];
const iceM = () => kitMat(new THREE.MeshStandardMaterial({ color: 0xbfe9f7, emissive: 0x4fb8dc, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.1, flatShading: true }));

/* ─────────────── 드론 셋 ─────────────── */
/** 날개 통: 둥근 테 안에서 날개 셋이 돈다 */
function fan(g: THREE.Object3D, M: M, x: number, y: number, z: number, r: number, a: number): void {
  g.add(mesh(new THREE.TorusGeometry(r, r * 0.13, 5, 14).rotateX(Math.PI / 2), M.plate2, x, y, z)); g.add(mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.22, r * 0.4, 7), M.dark, x, y, z));
  for (let i = 0; i < 3; i++) { const b = mesh(box(r * 0.85, r * 0.05, r * 0.26), M.frame, x + Math.cos(a + i * TAU / 3) * r * 0.46, y + r * 0.08, z + Math.sin(a + i * TAU / 3) * r * 0.46); b.rotation.set(0.25, -(a + i * TAU / 3), 0, 'YXZ'); g.add(b); }
}
function mender(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), heal = kitMat(glowMat(0x7dffb0, 2.6)), a = go(ph) * TAU / 3, sw = Math.sin(go(ph) * TAU) * 0.12;
  g.add(mesh(hull([[ngon(8, 0.35, 0.35), 0.25], [ngon(8, 0.68, 0.62), 0.5], [ngon(8, 0.6, 0.55), 0.85], [ngon(8, 0.25, 0.25), 1.05]]), M.plate)); g.add(lit(hull([[ngon(8, 0.69, 0.63), 0.62], [ngon(8, 0.67, 0.61), 0.7]]), heal)); g.add(lit(new THREE.SphereGeometry(0.2, 9, 7), heal, 0.58, 0.72, 0)); g.add(mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 11).rotateY(Math.PI / 2), M.trim, 0.6, 0.72, 0));
  for (const s of [-1, 1]) { tube(g, V(-0.1, 0.8, s * 0.5), V(-0.15, 0.95, s * 1.0), 0.07, 0.06, M.frame); fan(g, M, -0.15, 1.0, s * 1.32, 0.5, a * s);
    // 앞으로 늘어뜨린 수리 팔: 용접 불꽃 / 집게
    const E = V(0.65, 0.22, s * 0.46), H = V(0.98 + sw * s, 0.02, s * 0.3); tube(g, V(0.3, 0.4, s * 0.4), E, 0.09, 0.08, M.trim, 6); tube(g, E, H, 0.075, 0.06, M.frame, 6); g.add(mesh(new THREE.OctahedronGeometry(0.09, 0), M.dark, E.x, E.y, E.z)); for (const k of [-1, 1]) { const c = mesh(prism([[0, 0], [0.22, 0.06], [0.3, -0.04], [0.05, -0.05]], 0.05, 0.01), M.trim, H.x, H.y, H.z + k * 0.05); c.rotation.set(0, 0, -0.9 + k * 0.3); g.add(c); } g.add(lit(new THREE.OctahedronGeometry(0.07, 0), heal, H.x + 0.14, H.y - 0.25, H.z)); }
  for (const [u, v] of [[0.4, 0.12], [0.12, 0.4]] as const) g.add(lit(box(u, 0.05, v), heal, 0, 1.07, 0)); g.add(mesh(box(0.35, 0.3, 0.5), M.plate2, -0.65, 0.7, 0)); return g;
}
function swarmDrone(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), a = go(ph) * TAU / 3;
  // 화살촉 몸 + 가슴에 묶은 폭약 셋 + 뒤로 젖힌 날개
  g.add(mesh(hullX([[ngon(6, 0.03, 0.03), 1.5], [ngon(6, 0.3, 0.22), 0.6], [ngon(6, 0.36, 0.28), -0.3], [ngon(6, 0.2, 0.18), -0.95]]), M.plate, 0, 0.6, 0)); g.add(lit(new THREE.SphereGeometry(0.13, 8, 6), M.glow, 0.95, 0.72, 0)); g.add(mesh(prism([[1.0, 0], [-0.4, 0], [-0.8, 0.45], [-0.2, 0.3]], 0.07, 0.02), M.plate2, 0, 0.78, 0));
  for (const s of [-1, 1]) { const w = mesh(prism([[0.55, 0], [-0.35, 0], [-1.05, 1.15], [-0.65, 1.15]], 0.07, 0.02), M.plate2, 0, 0.62, s * 0.2); w.rotation.x = s * (Math.PI / 2 - 0.12); g.add(w); fan(g, M, -0.55, 0.72, s * 0.82, 0.34, a * s); g.add(lit(box(0.3, 0.05, 0.06), M.glow, -0.85, 0.76, s * 1.28)); }
  for (let i = 0; i < 3; i++) { g.add(mesh(cylX(0.12, 0.12, 0.75, 8), M.trim, 0.05, 0.26, (i - 1) * 0.22)); g.add(lit(cylX(0.125, 0.125, 0.08, 8), M.glow, 0.05, 0.26, (i - 1) * 0.22)); } g.add(mesh(box(0.12, 0.34, 0.72), M.dark, 0.25, 0.32, 0)); g.add(lit(cylX(0.1, 0.14, 0.06, 8), M.glow, -0.98, 0.6, 0)); return g;
}
function siphonDrone(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ), a = go(ph) * TAU / 3, jar = kitMat(glowMat(0xc58bff, 1.5)), sw = Math.sin(go(ph) * TAU) * 0.15;
  // 빛나는 유리통 몸 + 쇠테 + 앞으로 굽은 빨판 관
  g.add(lit(new THREE.SphereGeometry(0.44, 12, 9).scale(1, 1.15, 1), jar, 0, 0.75, 0)); for (const y of [0.4, 0.75, 1.1]) g.add(mesh(new THREE.TorusGeometry(y === 0.75 ? 0.46 : 0.33, 0.055, 4, 13).rotateX(Math.PI / 2), M.trim, 0, y, 0)); for (let i = 0; i < 4; i++) { const t = i * TAU / 4 + TAU / 8; const r = mesh(new THREE.TorusGeometry(0.5, 0.045, 4, 8, Math.PI), M.frame, 0, 0.75, 0); r.rotation.set(0, t, Math.PI / 2, 'YXZ'); r.scale.set(1.1, 1, 1); g.add(r); }
  g.add(mesh(hull([[ngon(8, 0.36, 0.36), 1.15], [ngon(8, 0.28, 0.28), 1.35], [ngon(8, 0.1, 0.1), 1.45]]), M.plate)); g.add(mesh(hull([[ngon(8, 0.16, 0.16), 0.1], [ngon(8, 0.32, 0.32), 0.32]]), M.plate));
  const P = [V(0.1, 0.15, 0), V(0.45, -0.15, sw * 0.4), V(0.9, -0.2, sw), V(1.25, -0.05, sw * 1.2)]; for (let i = 0; i < 3; i++) { tube(g, P[i], P[i + 1], 0.13 - i * 0.02, 0.12 - i * 0.02, M.dark, 8); g.add(mesh(new THREE.SphereGeometry(0.14 - i * 0.02, 8, 6), M.trim, P[i + 1].x, P[i + 1].y, P[i + 1].z)); } g.add(mesh(cylX(0.1, 0.26, 0.24, 10), M.plate, 1.4, 0.0, sw * 1.25)); g.add(lit(cylX(0.2, 0.2, 0.04, 10), jar, 1.52, 0.0, sw * 1.25));
  for (let i = 0; i < 3; i++) { const t = i * TAU / 3 + Math.PI, c = Math.cos(t), s = Math.sin(t); tube(g, V(c * 0.35, 1.05, s * 0.35), V(c * 0.75, 1.2, s * 0.75), 0.05, 0.05, M.frame); fan(g, M, c * 1.05, 1.25, s * 1.05, 0.36, a); } return g;
}

/* ─────────────── 고정 포대 ─────────────── */
function guns(T: THREE.Group, M: M, n: number, x0: number, x1: number, y: number, gap: number, r: number): void {
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * gap; T.add(mesh(cylX(r * 2, r * 1.8, 0.45, 9), M.frame, x0, y, z)); tube(T, V(x0, y, z), V(x1, y, z), r * 1.1, r * 0.9, M.dark, 9); T.add(mesh(cylX(r * 1.5, r * 1.5, r * 3, 9), M.trim, x1, y, z)); T.add(mesh(cylX(r * 1.35, r * 1.35, r * 1.2, 9), M.trim, (x0 + x1) / 2, y, z)); }
}
function shipGun(): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ);
  // 뱃전에서 뜯어 내린 포: 갈고리 발 셋 + 매달던 고리
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI, c = Math.cos(a), s = Math.sin(a); tube(g, V(c * 0.4, 0.7, s * 0.4), V(c * 1.15, 0.65, s * 1.15), 0.14, 0.12, M.plate2, 6); tube(g, V(c * 1.15, 0.65, s * 1.15), V(c * 1.45, 0.1, s * 1.45), 0.11, 0.08, M.trim, 6); g.add(mesh(new THREE.CylinderGeometry(0.14, 0.3, 0.16, 6), M.dark, c * 1.45, 0.08, s * 1.45)); }
  g.add(mesh(hull([[ngon(8, 0.35, 0.35), 0.2], [ngon(8, 0.62, 0.62), 0.6], [ngon(8, 0.55, 0.55), 0.85]]), M.frame)); const T = turretAt(g, 0, 0.88, 2.2, 0.45);
  T.add(mesh(hullX([[sym([[0.5, 0.05], [0.42, 0.75]]), -0.75], [sym([[0.62, 0.02], [0.5, 0.95]]), 0], [sym([[0.4, 0.12], [0.34, 0.7]]), 0.65]]), M.plate)); T.add(mesh(box(1.0, 0.08, 0.2), M.trim, -0.1, 0.96, 0)); T.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 11), M.trim, -0.1, 1.18, 0)); T.add(lit(box(0.05, 0.09, 0.4), M.glow, 0.5, 0.74, 0)); guns(T, M, 1, 0.75, 2.1, 0.42, 0, 0.13); return g;
}
function deckBattery(): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ);
  g.add(mesh(hull([[ngon(6, 1.7, 1.7), 0], [ngon(6, 1.55, 1.55), 0.35], [ngon(6, 1.2, 1.2), 0.6]]), M.plate2)); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.add(mesh(box(0.3, 0.42, 0.3), M.trim, Math.cos(a) * 1.5, 0.21, Math.sin(a) * 1.5)); const F = new THREE.Group(); F.rotation.y = -(a + TAU / 12); g.add(F); F.add(lit(box(0.05, 0.07, 0.8), M.glow, 1.37, 0.3, 0)); } g.add(mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.3, 14), M.dark, 0, 0.72, 0));
  const T = turretAt(g, 0, 0.85, 3.0, 0.62); T.add(mesh(hullX([[sym([[0.75, 0.05], [0.65, 0.9]]), -1.1], [sym([[1.05, 0.03], [0.8, 1.25]]), -0.1], [sym([[0.8, 0.15], [0.6, 0.85]]), 0.85]]), M.plate)); for (const s of [-1, 1]) { T.add(mesh(prism([[0.8, 0.1], [-0.9, 0.05], [-1.0, 0.8], [0.3, 0.95]], 0.12, 0.03), M.plate2, 0, 0, s * 0.98)); T.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), M.frame, -0.35, 1.2, s * 0.5)); } T.add(mesh(box(0.35, 0.3, 1.7), M.frame, -0.55, 1.28, 0)); T.add(lit(box(0.05, 0.1, 0.5), M.glow, 0.45, 1.05, 0)); guns(T, M, 2, 0.95, 2.85, 0.55, 0.75, 0.14); return g;
}
function flagship(): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ);
  // 땅에 반쯤 묻힌 갑판: 층진 장갑 + 부서진 난간 + 함교 + 승강구
  g.add(mesh(hullX([[sym([[1.3, 0], [1.3, 0.5]]), 4.6], [sym([[2.7, 0], [2.5, 1.0]]), 2.6], [sym([[3.0, 0], [2.7, 1.15]]), -2.0], [sym([[2.4, 0], [2.0, 1.1]]), -4.4]]), M.plate2)); g.add(mesh(hullX([[sym([[1.4, 1.0], [1.2, 1.5]]), 2.2], [sym([[2.1, 1.0], [1.9, 1.7]]), 0.8], [sym([[2.1, 1.0], [1.9, 1.75]]), -2.6], [sym([[1.5, 1.0], [1.3, 1.5]]), -3.6]]), M.plate));
  for (const s of [-1, 1]) { g.add(mesh(box(6.6, 0.18, 0.2), M.trim, -0.6, 1.15, s * 2.62)); g.add(lit(box(5.6, 0.09, 0.08), M.glow, -0.6, 0.72, s * 2.84)); for (let i = 0; i < 6; i++) tube(g, V(1.9 - i * 0.95, 1.15, s * 2.62), V(1.9 - i * 0.95 + (i % 3 === 2 ? 0.2 : 0), 1.72, s * 2.62), 0.05, 0.05, M.trim, 5); tube(g, V(1.9, 1.7, s * 2.62), V(-2.85, 1.7, s * 2.62), 0.05, 0.05, M.trim, 5); g.add(mesh(facePlate(sym([[0.6, 0], [0.6, 0.8], [0.4, 1.0]]), 0.14, 0.03), M.frame, 3.35, 0.12, s * 1.05)); g.add(lit(facePlate(sym([[0.42, 0.05], [0.42, 0.7], [0.3, 0.84]]), 0.06, 0), M.glow, 3.45, 0.12, s * 1.05)); g.add(mesh(cylX(0.5, 0.6, 1.3, 11), M.frame, -4.5, 0.75, s * 1.35)); }
  g.add(mesh(hull([[ngon(6, 1.0, 1.35), 1.6], [ngon(6, 0.85, 1.15), 2.7], [ngon(6, 0.95, 1.3), 2.85], [ngon(6, 0.6, 0.8), 3.35]]), M.plate, -2.35, 0, 0)); g.add(lit(hull([[ngon(6, 0.97, 1.3), 2.5], [ngon(6, 0.92, 1.24), 2.66]]), M.glow, -2.35, 0, 0)); tube(g, V(-2.35, 3.3, 0), V(-2.6, 5.4, 0), 0.09, 0.05, M.frame); for (let i = 0; i < 3; i++) g.add(mesh(box(0.06, 0.06, 1.5 - i * 0.4), M.trim, -2.42 - i * 0.07, 3.9 + i * 0.5, 0)); const F = mesh(prism([[0, 0], [0, 0.9], [-1.5, 0.75], [-1.1, 0.45], [-1.5, 0.1]], 0.05, 0.01), M.plate, -2.55, 4.4, 0.05); g.add(F);
  const T = turretAt(g, 0.55, 1.68, 5.0, 0.85); T.add(mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.28, 16), M.dark, 0, 0.1, 0)); T.add(mesh(hullX([[sym([[1.0, 0.2], [0.85, 1.05]]), -1.5], [sym([[1.5, 0.18], [1.15, 1.6]]), -0.2], [sym([[1.15, 0.3], [0.9, 1.15]]), 1.2]]), M.plate)); T.add(mesh(box(0.5, 0.3, 2.6), M.trim, -0.7, 1.6, 0)); T.add(lit(box(0.06, 0.13, 0.9), M.glow, 0.62, 1.38, 0)); guns(T, M, 3, 1.3, 4.75, 0.78, 0.72, 0.2); return g;
}
/** 땅을 파는 뿔: 아래로 박힌 나사 */
function auger(g: THREE.Object3D, M: M, y0: number, y1: number, r: number, k: number): void {
  const h = y1 - y0; g.add(mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.4, h, 10), M.dark, 0, (y0 + y1) / 2, 0)); for (let i = 0; i < k; i++) { const t = i / k, a = t * TAU * 2.2, q = mesh(prism([[0, 0], [r * 0.75, 0.03], [r * 0.7, 0.1], [0, 0.12]], r * 0.75, 0.01), i % 3 ? M.trim : M.frame, Math.cos(a) * r * 0.45, y0 + h * t, Math.sin(a) * r * 0.45); q.rotation.y = -a; g.add(q); }
}
function drill(): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION);
  // 네 기둥 굴착대: 가운데 나사가 땅에 박혀 있고, 위에 기관포 자리
  g.add(mesh(hull([[ngon(9, 1.2, 1.2), 0], [ngon(9, 0.75, 0.75), 0.28]]), M.dark)); auger(g, M, 0.1, 1.95, 0.8, 18);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, c = Math.cos(a), s = Math.sin(a), f = V(c * 1.75, 0.12, s * 1.75), t = V(c * 0.8, 2.15, s * 0.8); tube(g, f, t, 0.14, 0.12, M.plate2, 6); g.add(mesh(box(0.55, 0.2, 0.55), M.frame, f.x, 0.1, f.z)); const b = i + 1, a2 = b * TAU / 4 + TAU / 8; tube(g, f.clone().lerp(t, 0.45), V(Math.cos(a2) * 1.75, 0.12, Math.sin(a2) * 1.75).lerp(V(Math.cos(a2) * 0.8, 2.15, Math.sin(a2) * 0.8), 0.45), 0.06, 0.06, M.trim, 5); tube(g, V(c * 0.95, 2.0, s * 0.95), V(c * 0.75, 0.55, s * 0.75), 0.07, 0.05, M.trim, 6); }
  g.add(mesh(hull([[ngon(8, 1.05, 1.05), 2.0], [ngon(8, 1.15, 1.15), 2.2], [ngon(8, 0.9, 0.9), 2.7]]), M.plate)); g.add(lit(hull([[ngon(8, 1.12, 1.12), 2.24], [ngon(8, 1.1, 1.1), 2.32]]), M.glow)); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8), M.frame, -0.75, 2.85, 0.45)); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8), M.frame, -0.75, 2.85, -0.45));
  const T = turretAt(g, 0.1, 2.7, 1.8, 0.35); T.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 10), M.dark, 0, 0.05, 0)); T.add(mesh(box(0.7, 0.45, 0.6), M.plate2, 0, 0.36, 0)); T.add(mesh(facePlate(sym([[0.3, 0], [0.55, 0.35], [0.35, 0.75]]), 0.08, 0.02), M.plate, 0.45, 0.05, 0)); guns(T, M, 2, 0.5, 1.7, 0.36, 0.28, 0.07); return g;
}
function thirst(): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION), eth = kitMat(glowMat(0x4a9fd0, 0.8));
  // 높은 굴착탑: 갈라진 땅 + 굵은 흡입관 여섯 + 가운데 빛기둥 + 위쪽 저장통
  g.add(mesh(hull([[ngon(10, 3.6, 3.6), 0], [ngon(10, 2.6, 2.6), 0.4], [ngon(10, 2.2, 2.2), 0.45]]), M.dark)); g.add(lit(new THREE.CylinderGeometry(2.0, 2.0, 0.1, 14), eth, 0, 0.48, 0)); auger(g, M, 0.3, 3.3, 1.3, 26); for (const s of [0, 1, 2]) { const a = s * TAU / 3 + 0.5; g.add(lit(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 7), eth, Math.cos(a) * 0.95, 2.0, Math.sin(a) * 0.95)); }
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6, c = Math.cos(a), s = Math.sin(a), k = [V(c * 3.3, 0.1, s * 3.3), V(c * 3.45, 1.6, s * 3.45), V(c * 2.6, 3.1, s * 2.6), V(c * 1.3, 3.6, s * 1.3)]; for (let j = 0; j < 3; j++) { tube(g, k[j], k[j + 1], 0.32 - j * 0.03, 0.3 - j * 0.03, i % 2 ? M.plate2 : M.frame, 8); g.add(mesh(new THREE.SphereGeometry(0.36 - j * 0.03, 8, 6), M.trim, k[j + 1].x, k[j + 1].y, k[j + 1].z)); } g.add(mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.4, 9), M.dark, k[0].x, 0.25, k[0].z)); g.add(lit(new THREE.TorusGeometry(0.35, 0.05, 4, 10).rotateX(Math.PI / 2), eth, k[1].x * 1.0, 0.95, k[1].z * 0.985)); }
  g.add(mesh(hull([[ngon(12, 1.3, 1.3), 3.2], [ngon(12, 1.75, 1.75), 3.8], [ngon(12, 1.75, 1.75), 4.9], [ngon(12, 1.2, 1.2), 5.4]]), M.plate)); g.add(lit(new THREE.CylinderGeometry(1.79, 1.79, 0.45, 12), eth, 0, 4.35, 0)); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; const b = mesh(box(0.16, 1.2, 0.3), M.trim, Math.cos(a) * 1.8, 4.35, Math.sin(a) * 1.8); b.rotation.y = -a; g.add(b); }
  // 드론 문 셋
  for (let i = 0; i < 3; i++) { const F = new THREE.Group(); F.rotation.y = -(i * TAU / 3 + TAU / 16); g.add(F); F.add(mesh(box(0.9, 0.12, 0.9), M.plate2, 2.1, 3.75, 0)); F.add(lit(box(0.06, 0.4, 0.6), M.glow, 1.72, 4.0, 0)); }
  const T = turretAt(g, 0, 5.38, 3.4, 0.6); T.add(mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.2, 12), M.dark, 0, 0.06, 0)); T.add(mesh(hullX([[sym([[0.65, 0.12], [0.55, 0.85]]), -0.9], [sym([[0.95, 0.1], [0.7, 1.15]]), 0], [sym([[0.65, 0.2], [0.5, 0.8]]), 0.8]]), M.plate2)); T.add(lit(box(0.05, 0.1, 0.5), M.glow, 0.5, 0.95, 0)); guns(T, M, 2, 0.9, 3.2, 0.55, 0.62, 0.14); return g;
}
function gateEngine(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION), cold = kitMat(new THREE.MeshStandardMaterial({ color: 0x23202e, roughness: 0.35, metalness: 0.1, flatShading: true })), pale = kitMat(glowMat(0x7a5fd0, 0.9)), a0 = go(ph) * TAU;
  // 받침 + 벌어지는 큰 집게 둘이 고리 조각을 물고 있다
  g.add(mesh(hull([[ngon(8, 2.9, 2.9), 0], [ngon(8, 2.6, 2.6), 0.6], [ngon(8, 1.9, 1.9), 0.95]]), M.plate2)); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; g.add(mesh(box(0.55, 0.5, 0.55), i % 2 ? M.trim : M.frame, Math.cos(a) * 2.6, 0.28, Math.sin(a) * 2.6)); }
  for (const s of [-1, 1]) {
    const L = [V(0, 0.8, s * 1.1), V(0, 2.5, s * 2.5), V(0, 4.4, s * 2.35), V(0, 5.5, s * 1.35)]; for (let i = 0; i < 3; i++) { tube(g, L[i], L[i + 1], 0.5 - i * 0.07, 0.44 - i * 0.07, M.plate, 8); g.add(mesh(new THREE.CylinderGeometry(0.52 - i * 0.07, 0.52 - i * 0.07, 0.75 - i * 0.1, 10).rotateZ(Math.PI / 2), M.trim, L[i + 1].x, L[i + 1].y, L[i + 1].z)); }
    tube(g, V(-0.55, 1.0, s * 0.7), V(-0.5, 3.4, s * 2.35), 0.17, 0.13, M.frame, 7); tube(g, V(0.55, 1.0, s * 0.7), V(0.5, 3.4, s * 2.35), 0.17, 0.13, M.frame, 7); for (const k of [-1, 0, 1]) { const c = mesh(new THREE.ConeGeometry(0.17, 0.7, 5), M.trim, k * 0.3, 5.35, s * 0.95); c.rotation.x = -s * 1.75; g.add(c); } g.add(lit(box(0.12, 1.1, 0.14), M.glow, 0.5, 1.75, s * 1.85));
  }
  // 가운데: 억지로 벌어진 하늘문 조각과 그 속의 빛
  g.add(mesh(new THREE.TorusGeometry(1.15, 0.2, 6, 22, Math.PI * 1.55).rotateZ(-0.35).rotateY(Math.PI / 2), M.frame, 0, 3.7, 0)); g.add(lit(new THREE.CircleGeometry(0.95, 18).rotateY(Math.PI / 2), pale, 0.02, 3.7, 0)); g.add(lit(new THREE.CircleGeometry(0.95, 18).rotateY(-Math.PI / 2), pale, -0.02, 3.7, 0)); g.add(mesh(new THREE.SphereGeometry(0.42, 11, 8).scale(0.4, 1.35, 1), cold, 0.1, 3.7, 0)); g.add(mesh(hull([[ngon(8, 1.0, 1.0), 0.9], [ngon(8, 0.7, 0.7), 2.2], [ngon(8, 0.85, 0.85), 2.45]]), M.plate));
  // 굶주림의 덩굴 다섯: 기둥을 감고 올라가 끝이 허공에서 흔들린다
  for (let i = 0; i < 5; i++) { const b0 = i * TAU / 5 + 0.3; let p = V(Math.cos(b0) * 2.7, 0.05, Math.sin(b0) * 2.7); for (let j = 1; j <= 9; j++) { const t = j / 9, a = b0 + t * 2.6, r = 2.7 - t * 1.1 + Math.max(0, t - 0.7) * 3 + Math.sin(a0 + i * 1.7) * 0.18 * t * t, q = V(Math.cos(a) * r, 0.05 + t * 4.3, Math.sin(a) * r); tube(g, p, q, 0.24 * (1.08 - t), 0.24 * (1.08 - t - 0.1), cold, 7); if (j % 3 === 0) g.add(lit(new THREE.OctahedronGeometry(0.11 * (1.3 - t), 0), pale, q.x * 1.05, q.y, q.z * 1.05)); p = q; } }
  return g;
}

/* ─────────────── 스카디 ─────────────── */
function iceLance(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(FROST), ice = iceM(); for (const s of [-1, 1]) { track(g, M, s * 0.82, 2.0, 0.32, 0.42, ph); g.add(mesh(prism([[1.5, 0.3], [1.95, 0.45], [1.7, 0.8], [1.3, 0.85]], 0.42, 0.04), M.plate, 0, 0, s * 0.82)); }
  g.add(mesh(hullX([[sym([[0.4, 0.4], [0.4, 0.65]]), 1.65], [sym([[0.58, 0.32], [0.58, 0.9]]), 0.8], [sym([[0.58, 0.32], [0.58, 1.0]]), -1.2], [sym([[0.4, 0.45], [0.4, 0.85]]), -1.55]]), M.plate)); for (const s of [-1, 1]) g.add(lit(box(0.05, 0.07, 0.25), M.glow, 1.5, 0.74, s * 0.3));
  // 장전된 얼음 창 셋이 뒤에 비스듬히 꽂혀 있다
  for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.32; g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.4, 7), M.frame, -1.1, 1.1, z)); const c = lit(new THREE.ConeGeometry(0.1, 1.1, 5), ice, -1.25, 1.75, z); c.rotation.z = 0.2; g.add(c); }
  const T = turretAt(g, 0.1, 0.98, 4.2, 0.62); T.add(mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.16, 11), M.dark, 0, 0.05, 0)); for (const s of [-1, 1]) T.add(mesh(prism([[-0.6, 0.08], [0.5, 0.08], [0.35, 0.8], [-0.3, 0.95]], 0.13, 0.03), M.plate2, 0, 0, s * 0.42));
  // 열린 레일 두 줄 사이에 빛나는 긴 얼음 창이 놓여 있다
  T.add(mesh(box(1.1, 0.42, 0.5), M.plate, -0.45, 0.62, 0)); for (const s of [-1, 1]) { T.add(mesh(hullX([[[[s * 0.2 - 0.07, 0.45], [s * 0.2 + 0.07, 0.45], [s * 0.2 + 0.07, 0.75], [s * 0.2 - 0.07, 0.75]], -0.1], [[[s * 0.16 - 0.045, 0.54], [s * 0.16 + 0.045, 0.54], [s * 0.16 + 0.045, 0.7], [s * 0.16 - 0.045, 0.7]], 3.6]]), M.dark)); T.add(lit(box(3.1, 0.035, 0.03), M.glow, 1.7, 0.72, s * 0.19)); }
  for (let i = 0; i < 4; i++) { T.add(mesh(box(0.13, 0.2, 0.56 - i * 0.04), M.trim, 0.6 + i * 0.9, 0.47, 0)); for (const s of [-1, 1]) T.add(mesh(box(0.13, 0.4, 0.09), M.trim, 0.6 + i * 0.9, 0.62, s * (0.27 - i * 0.02))); } T.add(lit(hullX([[ngon(5, 0.05, 0.05), -0.3], [ngon(5, 0.11, 0.1), 0.6], [ngon(5, 0.1, 0.09), 3.3], [ngon(5, 0.01, 0.01), 4.15]]), ice, 0, 0.63, 0)); T.add(mesh(cylX(0.11, 0.13, 0.6, 9), M.plate2, 0.0, 1.05, 0.28)); T.add(lit(cylX(0.09, 0.09, 0.04, 9), M.glow, 0.32, 1.05, 0.28)); return g;
}
function iceSled(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(FROST), ice = iceM(), b = new THREE.Group(), t = go(ph) * TAU; b.position.y = Math.sin(t) * 0.03; b.rotation.z = Math.sin(t) * 0.015; g.add(b);
  // 스케이트 날 셋: 앞 하나(가늘고 길게) · 뒤 둘
  for (const [x, z, L] of [[1.35, 0, 1.3], [-0.75, 0.95, 1.9], [-0.75, -0.95, 1.9]] as const) { g.add(mesh(prism([[L * 0.62, 0.3], [L * 0.45, 0.03], [-L * 0.5, 0], [-L * 0.5, 0.12], [L * 0.38, 0.16]], 0.07, 0.01), M.trim, x, 0, z)); tube(g, V(x - 0.25, 0.12, z), V(x - 0.45, 0.7, z * 0.55), 0.07, 0.08, M.frame, 6); tube(g, V(x + 0.2, 0.12, z), V(x - 0.1, 0.72, z * 0.55), 0.05, 0.06, M.frame, 6); }
  b.add(mesh(hullX([[sym([[0.06, 0.62], [0.08, 0.72]]), 2.35], [sym([[0.4, 0.5], [0.36, 1.0]]), 0.9], [sym([[0.62, 0.5], [0.5, 1.2]]), -0.6], [sym([[0.45, 0.6], [0.4, 1.1]]), -1.6]]), M.plate)); b.add(mesh(hullX([[sym([[0.1, 0.95], [0.08, 1.02]]), 1.1], [sym([[0.3, 1.0], [0.2, 1.38]]), 0.35], [sym([[0.32, 1.1], [0.22, 1.42]]), -0.3]]), M.dark)); b.add(lit(box(0.6, 0.03, 0.44), M.glow, 0.75, 1.03, 0));
  for (const s of [-1, 1]) { b.add(mesh(prism([[0.4, 0.7], [-0.6, 0.7], [-1.9, 1.5], [-1.5, 0.85]], 0.08, 0.02), M.plate2, 0, 0, s * 0.62)); b.add(mesh(cylX(0.24, 0.3, 1.0, 10), M.plate2, -1.35, 0.95, s * 0.45)); b.add(lit(cylX(0.19, 0.22, 0.06, 10), M.glow, -1.88, 0.95, s * 0.45)); b.add(lit(new THREE.ConeGeometry(0.1, 0.55, 5).rotateZ(1.2), ice, -1.7, 1.3, s * 0.72)); }
  const T = turretAt(g, -0.65, 1.2, 1.55, 0.28); T.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 10), M.dark, 0, 0.05, 0)); T.add(mesh(hullX([[sym([[0.2, 0.12], [0.16, 0.42]]), -0.4], [sym([[0.28, 0.1], [0.2, 0.5]]), 0], [sym([[0.2, 0.15], [0.16, 0.4]]), 0.4]]), M.plate)); for (const s of [-1, 1]) { tube(T, V(0.3, 0.28, s * 0.13), V(1.4, 0.28, s * 0.13), 0.055, 0.045, M.dark, 7); T.add(mesh(cylX(0.075, 0.075, 0.22, 7), M.trim, 1.4, 0.28, s * 0.13)); } return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_mender: mender, en_swarmDrone: swarmDrone, un_siphon: siphonDrone, un_battery: shipGun, un_deckBattery: deckBattery, un_flagship: flagship,
  un_drill: drill, un_thirst: thirst, un_gateEngine: gateEngine, ska_lance: iceLance, ska_sled: iceSled,
};
