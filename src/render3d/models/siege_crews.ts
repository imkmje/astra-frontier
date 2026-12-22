/**
 * 포대·포차·포병 다시 지음 (예전에는 상자 몇 개를 겹친 꼴이었다).
 *  - bor_mortar 한파 박격포 · mrg_battery / mrg_autoTurret / mrg_mobileBattery / mrg_depot 모르간의 야전 시설
 *  - mag_coil 코일포 수레 · mag_junkTurret 고철 포탑 · brn_mortar 견인 박격포(인부 둘이 끈다) · brn_pod 탈출한 조종사
 *  - lc_signal 신호수 · en_rammer 굴착 돌격기 (드릴이 돈다)
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { facePlate, hull, hullX, kitMat, lit, mesh, ngon, prism, tube, type P2 } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody } from '../trooperKit';
import { mats, type Pal } from './foe_walkers';
import { track, turretAt, wheel } from './foe_vehicles';

const FROST: Pal = { plate: 0xcfd9df, plate2: 0x7f95a6, frame: 0x4d5a66, dark: 0x272e36, trim: 0xb8893e, glow: 0x9fe8ff };
const FIELD: Pal = { plate: 0x6b7a4c, plate2: 0x4c5a3a, frame: 0x55585a, dark: 0x282b2a, trim: 0xb09a62, glow: 0xffd27a };
const COPPER: Pal = { plate: 0x7a4a30, plate2: 0x5a4638, frame: 0x57504a, dark: 0x2b2725, trim: 0xc47a3c, glow: 0xffd98a };
const JUNK: Pal = { plate: 0x8a5a3a, plate2: 0x5d5148, frame: 0x565052, dark: 0x2a2627, trim: 0xc89a3c, glow: 0xffc65a };
const RUSTY: Pal = { plate: 0x93492f, plate2: 0x6a5c52, frame: 0x4a4341, dark: 0x2a2627, trim: 0x988679, glow: 0xff7430 };
const go = (ph: number) => (ph >= 0 && ph < 1 ? ph : 0);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylX = (r0: number, r1: number, h: number, n: number) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2);
const sym = (p: P2[]): P2[] => [...p, ...p.slice().reverse().map(([a, b]) => [-a, b] as P2)];
const cloth = (h: number, r = 0.9) => kitMat(new THREE.MeshStandardMaterial({ color: h, roughness: r, metalness: 0.02, flatShading: true }));
type M = ReturnType<typeof mats>;

/* ─────────────── 한파 박격포 ─────────────── */
function frostMortar(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(FROST), ice = kitMat(new THREE.MeshStandardMaterial({ color: 0xbfe9f7, emissive: 0x4fb8dc, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1, flatShading: true })), fur = cloth(0xe9ecec, 1);
  for (const s of [-1, 1]) { track(g, M, s * 0.92, 2.1, 0.36, 0.5, ph); g.add(mesh(prism([[1.55, 0.35], [2.0, 0.5], [1.8, 0.9], [1.35, 0.95]], 0.5, 0.04), M.plate, 0, 0, s * 0.92)); }
  g.add(mesh(hullX([[sym([[0.45, 0.4], [0.45, 0.75]]), 1.75], [sym([[0.66, 0.35], [0.66, 1.0]]), 0.95], [sym([[0.66, 0.35], [0.66, 1.1]]), -1.2], [sym([[0.5, 0.5], [0.5, 0.95]]), -1.6]]), M.plate)); g.add(mesh(box(0.5, 0.12, 1.34), M.trim, 0.9, 1.0, 0)); g.add(lit(box(0.05, 0.09, 0.7), M.glow, 1.5, 0.78, 0));
  // 뒤에 실은 얼음 포탄 여섯 (선반에 꽂힌 채)
  g.add(mesh(box(0.7, 0.35, 1.5), M.plate2, -1.35, 1.12, 0)); for (let i = 0; i < 6; i++) { const x = -1.18 - Math.floor(i / 3) * 0.34, z = (i % 3 - 1) * 0.44; g.add(lit(new THREE.IcosahedronGeometry(0.19, 0).scale(1, 1.25, 1), ice, x, 1.5, z)); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 7), M.frame, x, 1.32, z)); }
  const T = turretAt(g, 0.1, 1.05, 1.5, 1.95);
  T.add(mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.2, 12), M.dark, 0, 0.07, 0)); for (const s of [-1, 1]) { T.add(mesh(prism([[-0.6, 0.1], [0.5, 0.1], [0.35, 0.85], [-0.15, 1.05]], 0.15, 0.03), M.plate2, 0, 0, s * 0.62)); T.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 9).rotateX(Math.PI / 2), M.trim, 0.05, 0.75, s * 0.66)); }
  // 짧고 굵은 포신: 위로 들린 채 입 안이 얼어 있다
  const P = new THREE.Group(); P.position.set(0.05, 0.72, 0); P.rotation.z = 0.72; T.add(P);
  P.add(mesh(cylX(0.42, 0.5, 1.0, 12), M.plate, -0.1, 0, 0)); P.add(mesh(cylX(0.44, 0.46, 1.2, 12), M.dark, 0.95, 0, 0)); for (const x of [0.42, 0.85, 1.28]) P.add(mesh(new THREE.TorusGeometry(0.49, 0.06, 5, 14).rotateY(Math.PI / 2), M.trim, x, 0, 0)); P.add(mesh(new THREE.TorusGeometry(0.46, 0.11, 6, 14).rotateY(Math.PI / 2), M.plate, 1.6, 0, 0)); P.add(lit(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 12).rotateZ(Math.PI / 2), ice, 1.56, 0, 0));
  for (let i = 0; i < 7; i++) { const c = lit(new THREE.ConeGeometry(0.06, 0.28 + (i % 3) * 0.12, 5).rotateX(Math.PI), ice, 1.5 - i * 0.24, -0.52, (i % 2 ? 1 : -1) * 0.16); c.rotation.z = -0.72; P.add(c); }
  T.add(mesh(new THREE.TorusGeometry(0.66, 0.1, 5, 12).rotateX(Math.PI / 2), fur, 0, 0.18, 0)); T.add(mesh(box(0.35, 0.3, 0.3), M.frame, -0.4, 0.95, 0.34)); T.add(lit(box(0.05, 0.14, 0.18), M.glow, -0.21, 0.98, 0.34));
  return g;
}

/* ─────────────── 모르간 야전 시설 ─────────────── */
function twinGun(g: THREE.Group, M: M, x: number, y: number, k: number): void {
  const T = turretAt(g, x, y, 2.9 * k, 0.72 * k), b = (a: number, c: number, d: number) => box(a * k, c * k, d * k);
  T.add(mesh(new THREE.CylinderGeometry(0.72 * k, 0.82 * k, 0.2 * k, 12), M.dark, 0, 0.08 * k, 0));
  T.add(mesh(hullX([[sym([[0.5 * k, 0.2 * k], [0.5 * k, 0.9 * k]]), -0.85 * k], [sym([[0.62 * k, 0.15 * k], [0.55 * k, 1.1 * k]]), -0.1 * k], [sym([[0.45 * k, 0.25 * k], [0.4 * k, 1.0 * k]]), 0.6 * k]]), M.plate));
  for (const s of [-1, 1]) { const p = mesh(facePlate([[0.08 * k, 0], [0.95 * k, 0.12 * k], [0.8 * k, 1.05 * k], [0.08 * k, 1.35 * k]].map(([a, c]) => [a * s, c] as P2), 0.1 * k, 0.02), M.plate2, 0.72 * k, 0.1 * k, 0); p.rotation.y = s * 0.28; T.add(p); T.add(mesh(cylX(0.17 * k, 0.17 * k, 0.6 * k, 9), M.frame, 0.85 * k, 0.72 * k, s * 0.27 * k)); tube(T, V(0.95 * k, 0.72 * k, s * 0.27 * k), V(2.7 * k, 0.72 * k, s * 0.27 * k), 0.09 * k, 0.075 * k, M.dark, 8); T.add(mesh(cylX(0.13 * k, 0.13 * k, 0.3 * k, 8), M.trim, 2.75 * k, 0.72 * k, s * 0.27 * k)); T.add(mesh(b(0.55, 0.42, 0.3), M.trim, -0.35 * k, 0.55 * k, s * 0.72 * k)); }
  T.add(mesh(b(0.4, 0.18, 0.4), M.frame, -0.35 * k, 1.12 * k, 0)); T.add(lit(b(0.06, 0.12, 0.26), M.glow, -0.13 * k, 1.13 * k, 0)); tube(T, V(-0.75 * k, 0.9 * k, 0.35 * k), V(-0.8 * k, 1.9 * k, 0.35 * k), 0.025 * k, 0.018 * k, M.frame, 5);
}
function sandbags(g: THREE.Group, r: number, from: number, to: number, rows: number, m: THREE.Material): void {
  const n = Math.round((to - from) * r / 0.42); for (let j = 0; j < rows; j++) for (let i = 0; i < n - j; i++) { const a = from + (i + 0.5 + j * 0.5) * (to - from) / n, b = mesh(new THREE.SphereGeometry(0.24, 7, 5).scale(0.8, 0.52, 1.05), m, Math.cos(a) * r, 0.12 + j * 0.22, Math.sin(a) * r); b.rotation.y = -a; g.add(b); }
}
function battery(): THREE.Group {
  const g = new THREE.Group(), M = mats(FIELD), sand = cloth(0xa58f64, 1);
  g.add(mesh(hull([[ngon(8, 1.35, 1.35), 0], [ngon(8, 1.2, 1.2), 0.3], [ngon(8, 0.95, 0.95), 0.42]]), M.frame)); sandbags(g, 1.65, 0.75, TAU - 0.75, 3, sand); twinGun(g, M, 0, 0.42, 1);
  for (let i = 0; i < 3; i++) g.add(mesh(box(0.5, 0.26, 0.3), i % 2 ? M.plate2 : M.plate, -1.0, 0.45 + (i > 1 ? 0.26 : 0), (i % 2 ? 0.35 : -0.35) * (i > 1 ? 0 : 1))); return g;
}
function autoTurret(): THREE.Group {
  const g = new THREE.Group(), M = mats(FIELD);
  // 떨어져 박힌 강하 통: 벌어진 받침 넷 위에 작은 포탑
  for (let i = 0; i < 4; i++) { const F = new THREE.Group(); F.rotation.y = i * TAU / 4 + TAU / 8; g.add(F); const p = mesh(prism([[0.5, 0.45], [1.35, 0.0], [1.55, 0.05], [0.55, 0.85]], 0.55, 0.04), M.plate); F.add(p); F.add(mesh(box(0.4, 0.08, 0.62), M.trim, 1.3, 0.05, 0)); }
  g.add(mesh(hull([[ngon(8, 0.7, 0.7), 0], [ngon(8, 0.62, 0.62), 0.7]]), M.dark)); g.add(lit(hull([[ngon(8, 0.66, 0.66), 0.6], [ngon(8, 0.65, 0.65), 0.68]]), M.glow)); twinGun(g, M, 0, 0.72, 0.8); return g;
}
function mobileBattery(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(FIELD);
  for (const s of [-1, 1]) track(g, M, s * 0.92, 2.4, 0.36, 0.5, ph);
  g.add(mesh(hullX([[sym([[0.5, 0.42], [0.5, 0.75]]), 1.85], [sym([[0.68, 0.35], [0.68, 1.02]]), 1.1], [sym([[0.68, 0.35], [0.68, 1.08]]), -1.4], [sym([[0.55, 0.5], [0.55, 0.95]]), -1.75]]), M.plate)); for (const s of [-1, 1]) { g.add(lit(box(0.06, 0.12, 0.2), M.glow, 1.72, 0.82, s * 0.42)); g.add(mesh(box(1.2, 0.2, 0.3), M.trim, -0.9, 1.12, s * 0.95)); tube(g, V(-1.7, 0.95, s * 0.4), V(-2.0, 1.25, s * 0.4), 0.09, 0.08, M.dark, 7); }
  twinGun(g, M, 0.1, 1.06, 0.95); return g;
}
function depot(): THREE.Group {
  const g = new THREE.Group(), M = mats(FIELD), sand = cloth(0xa58f64, 1), tarp = cloth(0x7d7a55, 1), aid = glowMat(0x8ff0b0, 2.4);
  g.add(mesh(hull([[ngon(4, 2.0, 1.7, Math.PI / 4), 0], [ngon(4, 1.9, 1.6, Math.PI / 4), 0.16]]), M.frame)); sandbags(g, 1.95, 2.1, 4.2, 2, sand);
  // 천막: 기둥 넷 + 처진 지붕
  for (const x of [-1.15, 0.65]) for (const s of [-1, 1]) tube(g, V(x, 0.1, s * 0.95), V(x, 1.75, s * 0.95), 0.05, 0.05, M.trim, 6); for (const s of [-1, 1]) { const r = mesh(box(2.15, 0.06, 1.12), tarp, -0.25, 1.95, s * 0.5); r.rotation.x = s * 0.38; g.add(r); } tube(g, V(-1.35, 2.18, 0), V(0.85, 2.18, 0), 0.05, 0.05, M.trim, 6);
  // 작업대 · 부품 상자 · 공구 걸이 · 초록 수리 표지등
  g.add(mesh(box(1.3, 0.12, 0.6), M.plate2, -0.35, 0.85, -0.4)); for (const x of [-0.9, 0.2]) g.add(mesh(box(0.1, 0.75, 0.5), M.dark, x, 0.45, -0.4)); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 10), M.frame, -0.6, 1.0, -0.4)); tube(g, V(-0.1, 0.95, -0.3), V(0.25, 1.0, -0.5), 0.05, 0.05, M.trim, 6);
  for (const [x, y, z] of [[-0.8, 0.38, 0.6], [-0.3, 0.36, 0.7], [-0.65, 0.76, 0.62]] as const) { g.add(mesh(box(0.46, 0.4, 0.4), M.plate, x, y, z)); g.add(mesh(box(0.48, 0.08, 0.42), M.trim, x, y + 0.1, z)); }
  // 앞쪽 크레인 팔과 매달린 포신
  tube(g, V(1.15, 0.1, 0.55), V(1.15, 2.6, 0.55), 0.13, 0.1, M.frame, 8); tube(g, V(1.15, 2.55, 0.55), V(1.7, 3.0, -0.9), 0.08, 0.06, M.trim, 7); tube(g, V(1.7, 3.0, -0.9), V(1.68, 1.55, -0.88), 0.02, 0.02, M.dark, 4); g.add(mesh(cylX(0.11, 0.11, 1.1, 8), M.plate2, 1.65, 1.45, -0.88));
  g.add(lit(new THREE.SphereGeometry(0.14, 9, 7), aid, 1.15, 2.78, 0.55)); for (const [a, b] of [[0.5, 0.15], [0.15, 0.5]] as const) g.add(lit(box(0.05, a, b), aid, 0.95, 2.05, 0)); return g;
}

/* ─────────────── 마그나 · 고철 ─────────────── */
function coilCart(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(COPPER), arc = glowMat(0x9fdcff, 3);
  for (const x of [0.95, -1.05]) for (const s of [-1, 1]) wheel(g, M, x, s * 0.88, 0.478, 0.24, ph);
  g.add(mesh(prism([[1.4, 0.45], [1.3, 0.72], [-1.5, 0.85], [-1.6, 0.5]], 1.1, 0.03), M.plate2)); for (const s of [-1, 1]) { g.add(mesh(box(2.6, 0.1, 0.12), M.trim, -0.1, 0.82, s * 0.52)); tube(g, V(-1.5, 0.75, s * 0.35), V(-2.3, 0.95, s * 0.28), 0.05, 0.045, M.frame, 6); } tube(g, V(-2.3, 0.95, -0.4), V(-2.3, 0.95, 0.4), 0.05, 0.05, M.dark, 6);
  // 뒤: 축전 항아리 넷과 전선
  for (let i = 0; i < 4; i++) { const x = -1.15 + (i % 2) * 0.46, z = i < 2 ? -0.28 : 0.28; g.add(mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.55, 9), M.plate, x, 1.1, z)); g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 4, 9).rotateX(Math.PI / 2), M.trim, x, 1.28, z)); g.add(lit(new THREE.SphereGeometry(0.09, 7, 5), arc, x, 1.45, z)); }
  const T = turretAt(g, 0.15, 0.85, 3.0, 0.62); T.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 10), M.dark, 0, 0.06, 0)); for (const s of [-1, 1]) T.add(mesh(prism([[-0.35, 0.1], [0.4, 0.1], [0.25, 0.85], [-0.15, 0.85]], 0.1, 0.02), M.plate, 0, 0, s * 0.36));
  // 포신: 구리줄을 감은 토막 넷, 토막 사이로 푸른 불꽃
  T.add(mesh(cylX(0.27, 0.3, 0.6, 9), M.plate2, -0.35, 0.62, 0)); tube(T, V(-0.2, 0.62, 0), V(2.75, 0.62, 0), 0.09, 0.08, M.dark, 8);
  for (let i = 0; i < 4; i++) { const x = 0.35 + i * 0.62, r = 0.27 - i * 0.025; for (let j = 0; j < 5; j++) T.add(mesh(new THREE.TorusGeometry(r, 0.042, 4, 11).rotateY(Math.PI / 2), M.trim, x - 0.17 + j * 0.085, 0.62, 0)); for (const e of [-1, 1]) T.add(mesh(cylX(r + 0.07, r + 0.07, 0.05, 9), M.frame, x + e * 0.23, 0.62, 0)); T.add(lit(cylX(0.13, 0.13, 0.08, 8), arc, x + 0.31, 0.62, 0)); }
  T.add(mesh(cylX(0.13, 0.17, 0.22, 8), M.plate, 2.85, 0.62, 0)); tube(T, V(-0.5, 0.75, 0.15), V(-0.95, 0.55, 0.28), 0.035, 0.035, M.trim, 5); return g;
}
function junkTurret(): THREE.Group {
  const g = new THREE.Group(), M = mats(JUNK), rnd = (i: number) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;
  // 잔해 더미: 철판·타이어·파이프가 자석에 끌려 뭉친 언덕
  g.add(mesh(hull([[ngon(9, 1.35, 1.3), 0], [ngon(9, 1.1, 1.05), 0.45], [ngon(9, 0.7, 0.7), 0.9]]), M.dark));
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.15 - rnd(i) * 0.35, y = 0.2 + rnd(i + 9) * 0.5, p = mesh(box(0.35 + rnd(i + 2) * 0.5, 0.07, 0.28 + rnd(i + 5) * 0.35), [M.plate, M.plate2, M.frame, M.trim][i % 4], Math.cos(a) * r, y, Math.sin(a) * r); p.rotation.set(rnd(i + 1) * 1.2 - 0.6, -a, -0.7 - rnd(i + 3) * 0.5); g.add(p); }
  g.add(mesh(new THREE.TorusGeometry(0.34, 0.13, 6, 12), M.dark, 0.35, 0.35, 1.12)); g.add(mesh(new THREE.TorusGeometry(0.3, 0.12, 6, 12).rotateY(1.2), M.dark, -1.05, 0.32, -0.5)); for (let i = 0; i < 4; i++) { const a = 0.8 + i * 1.6; tube(g, V(Math.cos(a) * 0.8, 0.3, Math.sin(a) * 0.8), V(Math.cos(a) * 1.45, 0.75 + rnd(i) * 0.5, Math.sin(a) * 1.45), 0.05, 0.05, M.frame, 6); }
  const T = turretAt(g, 0, 0.92, 2.1, 0.55); T.add(mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.16, 11), M.trim, 0, 0.05, 0)); T.add(mesh(hullX([[sym([[0.4, 0.15], [0.42, 0.75]]), -0.6], [sym([[0.52, 0.12], [0.45, 0.95]]), 0], [sym([[0.36, 0.2], [0.34, 0.75]]), 0.55]]), M.plate)); const w = mesh(facePlate(sym([[0.35, 0], [0.55, 0.45], [0.2, 0.7]]), 0.07, 0.01), M.plate2, 0.62, 0.15, 0.05); w.rotation.x = 0.12; T.add(w);
  // 굵기가 다른 주운 총신 셋
  tube(T, V(0.4, 0.55, 0), V(2.0, 0.55, 0), 0.13, 0.11, M.dark, 8); T.add(mesh(cylX(0.17, 0.17, 0.2, 8), M.trim, 1.98, 0.55, 0)); tube(T, V(0.4, 0.42, 0.28), V(1.6, 0.42, 0.28), 0.07, 0.06, M.frame, 7); tube(T, V(0.4, 0.68, -0.27), V(1.35, 0.68, -0.27), 0.085, 0.07, M.plate2, 7); T.add(lit(new THREE.SphereGeometry(0.13, 8, 6), M.glow, 0.1, 1.05, 0.1)); T.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 9, Math.PI).rotateX(0), M.trim, -0.2, 0.95, -0.15)); return g;
}
function worker(g: THREE.Group, ph: number, x: number, z: number, off: number, c: { shirt: THREE.Material; pants: THREE.Material; skin: THREE.Material; hat: THREE.Material; dark: THREE.Material }, hand: THREE.Vector3): void {
  const w = new THREE.Group(); w.position.set(x, 0, z); g.add(w); const p = ph >= 0 && ph < 1 ? (ph + off) % 1 : ph, hipY = 0.84 + bobOf(p, 0.03);
  legs(w, p, { hipY, hipZ: 0.1, footZ: 0.12, L1: 0.43, L2: 0.41, w: 0.075, stride: 0.66, duty: 0.6, lift: 0.12, thigh: c.pants, shin: c.pants, boot: c.dark, boot3: [0.28, 0.12, 0.12] });
  const up = upperBody(w, p, hipY, -0.32, 0.05); up.add(mesh(hull([[oval(7, 0.13, 0.16), -0.1], [oval(7, 0.16, 0.2), 0.35], [oval(7, 0.12, 0.17), 0.52], [oval(7, 0.06, 0.08), 0.6]]), c.shirt)); up.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), c.skin, 0.03, 0.72, 0)); up.add(mesh(new THREE.SphereGeometry(0.15, 9, 4, 0, TAU, 0, Math.PI / 2), c.hat, 0.02, 0.75, 0)); up.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 9), c.hat, 0.06, 0.75, 0));
  w.updateMatrixWorld(true); const H = up.worldToLocal(hand.clone()); for (const s of [-1, 1]) arm(up, V(0, 0.46, s * 0.19), H.clone().add(V(0, 0, s * 0.06)), 0.29, 0.3, V(-0.3, -1, s * 0.6), 0.055, c.shirt, c.skin, c.dark, 0.05);
}
function hauledMortar(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(JUNK), c = { shirt: cloth(0x7a5a3c), pants: cloth(0x4a4a4e), skin: cloth(0xc79a78), hat: kitMat(new THREE.MeshStandardMaterial({ color: 0xe0a02c, roughness: 0.5, flatShading: true })), dark: cloth(0x2c2826) };
  for (const s of [-1, 1]) wheel(g, M, -0.3, s * 0.82, 0.525, 0.2, ph);
  g.add(mesh(prism([[0.6, 0.5], [0.5, 0.72], [-1.1, 0.72], [-1.2, 0.5]], 1.2, 0.03), M.plate2)); g.add(mesh(box(0.7, 0.32, 0.9), M.plate, -0.95, 0.9, 0)); for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), M.dark, -0.95, 1.14, (i - 1) * 0.29));
  // 양쪽 끌채를 인부 둘이 앞에서 잡고 끈다
  for (const s of [-1, 1]) { tube(g, V(0.4, 0.62, s * 0.3), V(1.75, 1.0, s * 0.42), 0.05, 0.045, M.frame, 6); worker(g, ph, 1.85, s * 0.46, s > 0 ? 0 : 0.5, c, V(1.72, 1.0, s * 0.42)); }
  const T = turretAt(g, -0.25, 0.72, 0.95, 1.6); T.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.14, 10), M.dark, 0, 0.05, 0)); for (const s of [-1, 1]) T.add(mesh(prism([[-0.4, 0.05], [0.35, 0.05], [0.12, 0.6], [-0.12, 0.6]], 0.09, 0.02), M.plate, 0, 0, s * 0.36));
  const P = new THREE.Group(); P.position.set(0, 0.5, 0); P.rotation.z = 0.86; T.add(P); P.add(mesh(cylX(0.3, 0.36, 0.55, 10), M.plate, -0.25, 0, 0)); P.add(mesh(cylX(0.3, 0.27, 1.3, 10), M.plate2, 0.6, 0, 0)); for (const x of [0.15, 0.6, 1.05]) P.add(mesh(new THREE.TorusGeometry(0.31, 0.045, 4, 11).rotateY(Math.PI / 2), M.trim, x, 0, 0)); P.add(mesh(new THREE.TorusGeometry(0.28, 0.07, 5, 11).rotateY(Math.PI / 2), M.frame, 1.25, 0, 0)); P.add(lit(cylX(0.2, 0.2, 0.04, 10), M.glow, 1.2, 0, 0));
  return g;
}
function pilot(ph: number): THREE.Group {
  const g = new THREE.Group(), suit = cloth(0x8a5a34), dark = cloth(0x2c2826, 0.6), strap = cloth(0x4c3c30), skin = cloth(0xc79a78), M = mats(JUNK), chute = cloth(0xb8452f);
  const sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0, hipY = 0.86 + bobOf(ph, 0.03); legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.13, L1: 0.44, L2: 0.42, w: 0.08, stride: 0.5, duty: 0.62, lift: 0.13, thigh: suit, shin: suit, boot: dark, knee: strap, boot3: [0.3, 0.13, 0.15] });
  const up = upperBody(g, ph, hipY, -0.1, 0.07); up.add(mesh(hull([[oval(7, 0.14, 0.17), -0.12], [oval(7, 0.14, 0.18), 0.1], [oval(7, 0.18, 0.22, 1.1), 0.42], [oval(7, 0.13, 0.18), 0.58], [oval(7, 0.08, 0.1), 0.66]]), suit)); for (const s of [-1, 1]) tube(up, V(0.16, 0.05, s * 0.1), V(0.12, 0.58, s * 0.12), 0.026, 0.026, strap, 5); up.add(mesh(box(0.34, 0.06, 0.4), strap, 0, 0.04, 0)); up.add(lit(box(0.04, 0.08, 0.08), M.glow, 0.2, 0.34, 0));
  // 비행 모자: 귀덮개 · 이마에 올린 물안경 · 턱끈
  up.add(mesh(new THREE.SphereGeometry(0.125, 9, 7), skin, 0.02, 0.79, 0)); up.add(mesh(new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, 1.75), strap, -0.02, 0.81, 0)); for (const s of [-1, 1]) { up.add(mesh(box(0.1, 0.16, 0.04), strap, -0.01, 0.73, s * 0.135)); up.add(mesh(cylX(0.05, 0.05, 0.04, 8), M.trim, 0.12, 0.9, s * 0.06)); up.add(lit(cylX(0.036, 0.036, 0.045, 8), M.glow, 0.125, 0.9, s * 0.06)); }
  // 등: 끊어진 낙하산 줄과 붉은 천 뭉치
  up.add(mesh(box(0.2, 0.34, 0.34), strap, -0.24, 0.32, 0)); up.add(mesh(new THREE.IcosahedronGeometry(0.2, 1).scale(0.8, 0.7, 1.2), chute, -0.3, 0.55, 0)); for (const s of [-1, 1]) up.add(mesh(prism([[0, 0], [-0.1, -0.05], [-0.3 - sw * 0.05, -0.62], [-0.12, -0.55]], 0.14, 0.01), chute, -0.32, 0.45, s * 0.12));
  // 리벳총을 두 손으로
  const H = V(0.36, 0.26 + sw * 0.02, 0.1); arm(up, V(0, 0.53, 0.22), H, 0.3, 0.3, V(-0.4, -1, 0.7), 0.062, suit, suit, dark, 0.055); arm(up, V(0, 0.53, -0.22), V(0.62, 0.3, 0.02), 0.3, 0.32, V(-0.2, -1, -0.8), 0.062, suit, suit, dark, 0.055); up.add(mesh(box(0.5, 0.13, 0.1), M.plate2, 0.45, 0.33, 0.07)); tube(up, V(0.65, 0.34, 0.07), V(1.0, 0.34, 0.07), 0.045, 0.045, M.dark, 7); up.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), M.trim, 0.45, 0.2, 0.07)); up.add(mesh(cylX(0.06, 0.06, 0.07, 7), M.trim, 1.0, 0.34, 0.07)); return g;
}
function signaller(ph: number): THREE.Group {
  const g = new THREE.Group(), coat = cloth(0x2f4058), pants = cloth(0x23293a), red = cloth(0xc23c30), dark = cloth(0x24211f, 0.6), skin = cloth(0xc79a78), brass = kitMat(new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.35, metalness: 0.7, flatShading: true })), lampM = glowMat(0xff6a4a, 3), white = cloth(0xe8e2d2);
  const w = ph >= 0 && ph < 1, sw = w ? Math.sin(ph * TAU) : 0, hipY = 0.88 + bobOf(ph, 0.03); legs(g, ph, { hipY, hipZ: 0.09, footZ: 0.11, L1: 0.45, L2: 0.43, w: 0.07, stride: 0.6, duty: 0.62, lift: 0.12, thigh: pants, shin: pants, boot: dark, boot3: [0.28, 0.12, 0.12] });
  const up = upperBody(g, ph, hipY, -0.04, 0.07); up.add(mesh(hull([[oval(8, 0.24, 0.26, 1, 1.15), -0.42], [oval(8, 0.14, 0.17), 0.06], [oval(8, 0.17, 0.2, 1.1), 0.42], [oval(8, 0.12, 0.17), 0.58], [oval(8, 0.07, 0.09), 0.66]]), coat)); up.add(mesh(box(0.31, 0.06, 0.37), dark, 0, 0.08, 0)); up.add(mesh(box(0.05, 0.07, 0.08), brass, 0.16, 0.08, 0)); for (let i = 0; i < 6; i++) up.add(mesh(new THREE.OctahedronGeometry(0.02, 0), brass, 0.17 + (i > 1 ? 0.01 : -0.01), 0.18 + Math.floor(i / 2) * 0.13, i % 2 ? 0.07 : -0.07)); for (const s of [-1, 1]) up.add(mesh(box(0.16, 0.03, 0.12), brass, 0, 0.585, s * 0.2));
  // 붉은 챙모자 · 호루라기 · 흰 어깨띠
  up.add(mesh(new THREE.SphereGeometry(0.12, 9, 7), skin, 0.02, 0.78, 0)); up.add(mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.12, 10), red, 0, 0.9, 0)); up.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 10), dark, 0, 0.845, 0)); up.add(mesh(box(0.12, 0.02, 0.2), dark, 0.16, 0.835, 0)); up.add(mesh(new THREE.OctahedronGeometry(0.03, 0), brass, 0.15, 0.9, 0)); const b = mesh(box(0.03, 0.72, 0.07), white, 0.165, 0.32, 0); b.rotation.x = 0.55; up.add(b);
  // 왼손: 높이 든 깃발 (걸을 때 물결) / 오른손: 신호총 / 허리: 붉은 철도 등
  const F = V(0.16 + sw * 0.03, 0.92, -0.36); arm(up, V(0, 0.53, -0.2), F, 0.29, 0.3, V(-0.2, 0.2, -1), 0.055, coat, coat, white, 0.05); tube(up, V(F.x - 0.02, F.y - 0.25, F.z), V(F.x + 0.08, F.y + 0.95, F.z - 0.06), 0.018, 0.014, brass, 6);
  for (let i = 0; i < 4; i++) { const wv = Math.sin((w ? ph * TAU : 0.6) + i * 1.1) * 0.05, q = mesh(box(0.15, 0.42 - i * 0.02, 0.018), i % 2 ? white : red, F.x - 0.01 - i * 0.14, F.y + 0.7 - i * 0.015, F.z - 0.05 + wv); q.rotation.y = Math.cos((w ? ph * TAU : 0.6) + i * 1.1) * 0.35; up.add(q); }
  const H = V(0.5, 0.36 - sw * 0.02, 0.17); arm(up, V(0, 0.53, 0.2), H, 0.29, 0.3, V(-0.3, -1, 0.5), 0.055, coat, coat, white, 0.05); up.add(mesh(prism([[-0.03, -0.1], [0.04, -0.1], [0.06, 0.05], [-0.04, 0.05]], 0.05, 0.01), dark, H.x, H.y, H.z)); up.add(mesh(cylX(0.05, 0.065, 0.3, 8), brass, H.x + 0.17, H.y + 0.07, H.z)); up.add(lit(cylX(0.045, 0.045, 0.02, 8), lampM, H.x + 0.325, H.y + 0.07, H.z));
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 7), dark, -0.04, -0.02, 0.24)); up.add(lit(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 7), lampM, -0.04, -0.09, 0.24)); up.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.03, 7), brass, -0.04, -0.15, 0.24)); return g;
}

/* ─────────────── 굴착 돌격기: 앞으로 나아가며 드릴이 돈다 ─────────────── */
function drillRam(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUSTY), spin = go(ph) * TAU / 3; for (const s of [-1, 1]) track(g, M, s * 0.95, 2.3, 0.38, 0.5, ph);
  g.add(mesh(hullX([[sym([[0.5, 0.45], [0.62, 0.95], [0.5, 1.45]]), 1.2], [sym([[0.72, 0.38], [0.78, 0.95], [0.6, 1.5]]), 0.3], [sym([[0.72, 0.38], [0.74, 0.95], [0.55, 1.35]]), -1.3], [sym([[0.5, 0.55], [0.5, 1.1]]), -1.7]]), M.plate));
  for (const s of [-1, 1]) { g.add(mesh(prism([[1.1, 0.8], [0.2, 0.95], [-1.4, 0.8], [-1.4, 1.15], [0.9, 1.3]], 0.12, 0.03), M.plate2, 0, 0, s * 0.8)); tube(g, V(-1.0, 1.2, s * 0.35), V(-1.45, 2.25, s * 0.42), 0.12, 0.1, M.dark, 8); g.add(lit(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), M.glow, -1.46, 2.26, s * 0.42)); g.add(lit(box(0.07, 0.1, 0.22), M.glow, 1.02, 1.42, s * 0.32)); tube(g, V(0.4, 1.35, s * 0.55), V(1.55, 1.15, s * 0.62), 0.08, 0.06, M.trim, 7); }
  g.add(mesh(box(0.8, 0.3, 0.8), M.frame, -0.35, 1.6, 0)); g.add(lit(box(0.05, 0.1, 0.55), M.glow, 0.07, 1.62, 0)); for (let i = 0; i < 4; i++) g.add(mesh(box(0.06, 0.34, 0.7), M.dark, -0.95 - i * 0.13, 1.42, 0));
  // 드릴: 굵은 목 + 계단진 뿔 + 세 줄로 감긴 날 (한 주기에 1/3 바퀴 → 이어 돈다)
  g.add(mesh(new THREE.TorusGeometry(0.72, 0.14, 6, 16).rotateY(Math.PI / 2), M.frame, 1.5, 0.95, 0)); const D = new THREE.Group(); D.position.set(1.5, 0.95, 0); D.rotation.x = spin; g.add(D);
  D.add(mesh(cylX(0.62, 0.66, 0.35, 12), M.dark, 0.15, 0, 0)); D.add(mesh(cylX(0.66, 0.02, 1.95, 12), M.trim, 1.28, 0, 0));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { const t = i / 9, a = k * TAU / 3 + t * 3.4, r = 0.7 * (1 - t) + 0.05, p = mesh(prism([[-0.14, 0], [0.16, 0], [0.05, 0.17 - t * 0.08]], 0.24 - t * 0.12, 0.01), i % 3 ? M.frame : M.plate2, 0.42 + t * 1.75, Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93); p.rotation.x = a; D.add(p); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  bor_mortar: frostMortar, mrg_battery: battery, mrg_autoTurret: autoTurret, mrg_mobileBattery: mobileBattery, mrg_depot: depot,
  mag_coil: coilCart, mag_junkTurret: junkTurret, brn_mortar: hauledMortar, brn_pod: pilot, lc_signal: signaller, en_rammer: drillRam,
};
