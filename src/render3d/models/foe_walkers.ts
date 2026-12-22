/**
 * 적 보행기 다시 지음 (예전에는 여섯 병종이 크기만 다른 같은 로봇이었다). 멀리서 윤곽만 보고 하는 일을 알아보게 한다.
 *  - en_crusher 중장갑 파쇄기: 고릴라처럼 굽은 몸, 땅에 닿을 듯한 굵은 팔 둘이 통째로 포.
 *  - en_bulwark 방벽 전투체: 앞을 다 가리는 세 폭 방벽, 등 위에 떠 있는 보호 고리(둘레 아군을 지키는 표시).
 *  - en_lancer 관통 저격체: 가늘고 긴 다리, 작은 몸통, 몸보다 긴 가는 포신.
 *  - en_artillery 포격 보행체: 낮은 네 다리, 하늘로 치켜든 굵은 포, 뒤에 포탄 통.
 *  - un_walker 돌격 보행기(연합): 사람이 타는 네모 조종실, 양옆 쌍포, 등 배기관. ot_walker 는 푸른 도장.
 *  - en_colossus 방벽 거상: 두 다리로 걷는 흑요석 거인. 갈라진 틈마다 불씨가 비치고 두 주먹으로 내려친다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기, 3~4 공격(거상만). 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { cut, facePlate, hull, hullX, joint, kitMat, lit, mesh, ngon, prism, seg, step, strut, tube, type P2 } from '../shapeKit';
import { TAU, V, X, oval } from '../trooperKit';

export interface Pal { plate: number; plate2: number; frame: number; dark: number; trim: number; glow: number }
/** 잔해 군단: 녹슨 쇠 */ export const RUST: Pal = { plate: 0x93492f, plate2: 0x6a5c52, frame: 0x4a4341, dark: 0x2a2627, trim: 0x988679, glow: 0xff7430 };
const UNION: Pal = { plate: 0xa8473a, plate2: 0x7d3730, frame: 0x57504c, dark: 0x2b2a2c, trim: 0x9a9088, glow: 0xffa04a };
const OTELL: Pal = { plate: 0x5f7f9e, plate2: 0x486480, frame: 0x525a62, dark: 0x2a2f36, trim: 0xd8dde0, glow: 0x7fe0ff };
const OBSID: Pal = { plate: 0x3d3038, plate2: 0x564550, frame: 0x2a2026, dark: 0x1c151a, trim: 0x7a6470, glow: 0xff8a3a };

export const mats = (p: Pal) => {
  const m = (hex: number, r: number, mt: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
  return { plate: m(p.plate, 0.6, 0.4), plate2: m(p.plate2, 0.65, 0.4), frame: m(p.frame, 0.55, 0.6), dark: m(p.dark, 0.45, 0.7), trim: m(p.trim, 0.4, 0.7), glow: glowMat(p.glow, 2.8) };
};
export type M = ReturnType<typeof mats>;
const TAU2 = TAU * 2;
export const bob = (ph: number, a: number) => (ph >= 0 && ph < 1 ? a * Math.cos(ph * TAU2) : 0);

interface Leg { hip: THREE.Vector3; footZ: number; footX?: number; off: number; stride: number; duty: number; lift: number; w: number; L1: number; L2: number; /** 발목 높이·뒤로 빠진 정도 (0 이면 사람 다리) */ hock?: [number, number]; foot: [number, number, number]; armor?: boolean }
/** 다리 하나: 넓적다리 → 정강이 → (발등) → 발. 무릎은 앞으로 굽는다 */
export function leg(g: THREE.Object3D, ph: number, M: M, s: Leg, dx0 = 0): void {
  const [dx, up] = step(ph, s.off, s.stride, s.lift, s.duty), [fl, fw, fh] = s.foot;
  const toe = V((s.footX ?? 0) + dx + dx0, up + fh, s.footZ), hk = s.hock ?? [0, 0];
  const ankle = V(toe.x - hk[1] - up * 0.25, toe.y + hk[0], toe.z), knee = joint(s.hip, ankle, s.L1, s.L2, X);
  const part = (a: THREE.Vector3, b: THREE.Vector3, w: number, m: THREE.Material) => { const [p, q] = cut(a, b, 0.03); strut(g, p, q, seg(w), w * 1.7, m, X); };
  part(s.hip, knee, s.w, M.frame); part(knee, ankle, s.w * 0.78, M.plate2);
  if (s.hock) part(ankle, toe, s.w * 0.62, M.frame);
  const axle = mesh(new THREE.CylinderGeometry(s.w * 0.72, s.w * 0.72, s.w * 2.1, 8).rotateX(Math.PI / 2), M.trim, knee.x, knee.y, knee.z); g.add(axle);
  if (s.armor) { // 정강이 앞 덧판
    const m = knee.clone().lerp(ankle, 0.45); const d = ankle.clone().sub(knee);
    const p = mesh(facePlate([[-s.w * 1.1, s.L2 * 0.34], [s.w * 1.1, s.L2 * 0.34], [s.w * 0.8, -s.L2 * 0.36], [-s.w * 0.8, -s.L2 * 0.36]], s.w * 0.4, 0.03), M.plate, m.x + s.w * 0.85, m.y, m.z);
    p.rotation.z = Math.atan2(d.x, -d.y); g.add(p);
  }
  const f = mesh(prism([[fl * 0.62, -fh], [fl * 0.52, -fh * 0.4], [fl * 0.08, fh * 0.3], [-fl * 0.36, fh * 0.1], [-fl * 0.4, -fh]], fw, 0.03), M.dark, toe.x, toe.y, toe.z);
  f.rotation.z = -up * 0.4; g.add(f);
}
export const lamp = (g: THREE.Object3D, M: M, x: number, y: number, z: number, w: number, h: number) => g.add(lit(new THREE.BoxGeometry(0.05, h, w), M.glow, x, y, z));

/* ─────────────── 중장갑 파쇄기 ─────────────── */
function crusher(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), y = 1.75 + bob(ph, 0.07), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(-0.3, y, s * 0.5), footZ: s * 0.68, footX: -0.15, off: s > 0 ? 0 : 0.5, stride: 1.5, duty: 0.6, lift: 0.36, w: 0.28, L1: 0.95, L2: 0.95, hock: [0.3, 0.2], foot: [1.0, 0.6, 0.16], armor: true });
  const b = new THREE.Group(); b.position.set(-0.1, y, 0); b.rotation.set(sw * 0.04, 0, -0.32); g.add(b);
  b.add(mesh(hull([[oval(6, 0.42, 0.55), -0.25], [oval(6, 0.4, 0.5), 0.3]]), M.dark));
  // 굽은 등 덩어리 + 등 판 셋 + 등 배기구
  b.add(mesh(hull([[oval(8, 0.6, 0.75), 0.2], [oval(8, 0.95, 1.12, 1.05), 0.85], [oval(8, 0.9, 1.0), 1.35], [oval(8, 0.45, 0.6), 1.75]]), M.plate));
  for (let i = 0; i < 3; i++) { const p = mesh(prism([[-0.28, 0], [0.22, 0.06], [0.16, 0.2], [-0.34, 0.12]], 1.1 - i * 0.2, 0.03), M.plate2, 0.1 - i * 0.4, 1.68 - i * 0.24, 0); p.rotation.z = 0.35 + i * 0.35; b.add(p); }
  for (const s of [-1, 1]) { tube(b, V(-0.75, 1.1, s * 0.4), V(-1.1, 1.65, s * 0.45), 0.13, 0.1, M.dark, 7); b.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 7), M.glow, -1.12, 1.68, s * 0.45)); }
  // 가슴 화로와 낮게 박힌 머리
  b.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 8).rotateZ(Math.PI / 2), M.dark, 0.88, 0.8, 0)); b.add(lit(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 8).rotateZ(Math.PI / 2), M.glow, 0.9, 0.8, 0));
  b.add(mesh(hull([[oval(6, 0.26, 0.28, 1.2), 1.2], [oval(6, 0.3, 0.26, 1.25), 1.42], [oval(6, 0.16, 0.16), 1.62]]), M.plate2, 0.75, 0, 0));
  for (const s of [-1, 1]) lamp(b, M, 1.12, 1.4, s * 0.12, 0.13, 0.07);
  // 팔: 공 모양 어깨 → 굵은 팔뚝 = 포 두 문, 끝에 부수는 이빨
  for (const s of [-1, 1]) {
    b.add(mesh(hull([[oval(7, 0.5, 0.42), 0], [oval(7, 0.46, 0.4), 0.3], [oval(7, 0.2, 0.2), 0.52]]), M.plate2, 0.1, 1.02, s * 1.22));
    const el = V(0.15 - sw * s * 0.14, 0.18, s * 1.45); strut(b, V(0.1, 1.05, s * 1.25), el, seg(0.24), 0.4, M.frame, X);
    const A = new THREE.Group(); A.position.copy(el); A.rotation.z = -0.1 - sw * s * 0.08; b.add(A);
    A.add(mesh(hullX([[ngon(7, 0.36, 0.34), -0.35], [ngon(7, 0.46, 0.44), 0.05], [ngon(7, 0.42, 0.4), 0.75], [ngon(7, 0.34, 0.32), 0.95]]), M.plate));
    A.add(mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.5, 9).rotateZ(-Math.PI / 2), M.dark, 1.1, 0, 0)); A.add(lit(new THREE.CylinderGeometry(0.15, 0.15, 0.52, 8).rotateZ(-Math.PI / 2), M.glow, 1.1, 0, 0));
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4; const t = mesh(prism([[0, -0.08], [0.5, -0.03], [0.55, 0.05], [0, 0.1]], 0.16, 0.02), M.trim, 0.9, Math.sin(a) * 0.34, Math.cos(a) * 0.36); t.rotation.x = -a + Math.PI / 2; A.add(t); }
    A.add(mesh(new THREE.TorusGeometry(0.46, 0.06, 4, 9).rotateY(Math.PI / 2), M.trim, 0.2, 0, 0));
  }
  return g;
}

/* ─────────────── 방벽 전투체 ─────────────── */
function bulwark(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), y = 1.7 + bob(ph, 0.05);
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(-0.1, y, s * 0.42), footZ: s * 0.6, footX: -0.1, off: s > 0 ? 0 : 0.5, stride: 1.4, duty: 0.62, lift: 0.28, w: 0.24, L1: 0.95, L2: 0.95, hock: [0.28, 0.18], foot: [0.9, 0.5, 0.14] });
  const b = new THREE.Group(); b.position.set(0, y, 0); g.add(b);
  b.add(mesh(hull([[oval(6, 0.4, 0.5), -0.2], [oval(6, 0.62, 0.66), 0.35], [oval(6, 0.6, 0.62), 0.95], [oval(6, 0.35, 0.4), 1.2]]), M.plate2));
  b.add(mesh(prism([[-0.35, 0], [0.1, 0], [0, 0.7], [-0.3, 0.8]], 0.8, 0.04), M.dark, -0.45, 0.3, 0));   // 등 발전기
  // 방벽: 가운데 한 폭 + 뒤로 꺾인 두 폭, 폭마다 빛나는 가로 줄
  const sh = new THREE.Group(); sh.position.set(0.95, 0.25, 0); sh.rotation.z = 0.08; b.add(sh);
  for (const [z, x, ry, w] of [[0, 0, 0, 0.95], [-0.82, -0.2, 0.5, 0.8], [0.82, -0.2, -0.5, 0.8]] as const) {
    const P = new THREE.Group(); P.position.set(x, 0, z); P.rotation.y = ry; sh.add(P); const h = w / 2;
    P.add(mesh(facePlate([[-h, -1.35], [h, -1.35], [h, 1.05], [h * 0.6, 1.35], [-h * 0.6, 1.35], [-h, 1.05]], 0.16, 0.04), M.plate));
    P.add(mesh(facePlate([[-h * 0.7, -0.95], [h * 0.7, -0.95], [h * 0.7, 0.2], [-h * 0.7, 0.2]], 0.1, 0.03), M.plate2, 0.09, 0, 0));
    P.add(lit(new THREE.BoxGeometry(0.06, 0.09, w * 0.62), M.glow, 0.1, 0.72, 0));
    P.add(mesh(new THREE.BoxGeometry(0.1, 0.12, w * 0.9), M.trim, 0.08, -1.18, 0));
  }
  for (const s of [-1, 1]) tube(b, V(0.4, 0.4, s * 0.4), V(0.85, 0.35, s * 0.55), 0.1, 0.1, M.frame);
  // 방벽 위로 내민 작은 포
  b.add(mesh(hull([[oval(7, 0.3, 0.28), 1.15], [oval(7, 0.26, 0.24), 1.5]]), M.plate, 0.05, 0, 0)); tube(b, V(0.2, 1.42, 0), V(1.45, 1.62, 0), 0.08, 0.065, M.dark, 7);
  lamp(b, M, 0.33, 1.3, 0, 0.2, 0.07);
  // 보호 고리: 등 위에 떠서 천천히 돈다 (걸음에 맞춰 살짝 오르내림)
  const R = new THREE.Group(); R.position.set(-0.15, 2.15 + bob(ph, 0.05), 0); R.rotation.set(0.12, 0, 0.16); b.add(R);
  R.add(lit(new THREE.TorusGeometry(0.72, 0.045, 4, 20).rotateX(Math.PI / 2), M.glow));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; const p = mesh(new THREE.OctahedronGeometry(0.17, 0).scale(1, 0.7, 1), M.trim, Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72); R.add(p); }
  tube(b, V(-0.25, 1.1, 0), V(-0.18, 1.7, 0), 0.09, 0.04, M.trim); b.add(lit(new THREE.SphereGeometry(0.1, 7, 5), M.glow, -0.17, 1.78, 0));
  return g;
}

/* ─────────────── 관통 저격체 ─────────────── */
function lancer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), y = 2.6 + bob(ph, 0.06);
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(-0.1, y, s * 0.26), footZ: s * 0.5, footX: 0, off: s > 0 ? 0 : 0.5, stride: 1.9, duty: 0.6, lift: 0.45, w: 0.13, L1: 1.35, L2: 1.35, hock: [0.5, 0.38], foot: [0.8, 0.3, 0.1] });
  const b = new THREE.Group(); b.position.set(0, y, 0); b.rotation.z = -0.04; g.add(b);
  b.add(mesh(hullX([[ngon(6, 0.2, 0.22), -0.75], [ngon(6, 0.36, 0.38), -0.25], [ngon(6, 0.32, 0.32), 0.3], [ngon(6, 0.15, 0.16), 0.75]]), M.plate, 0, 0.25, 0));
  b.add(mesh(prism([[0.1, 0], [-0.5, 0.1], [-1.2, 0.62], [-0.95, 0.12], [-0.4, -0.08]], 0.12, 0.03), M.plate2, -0.2, 0.45, 0));   // 등 지느러미
  b.add(lit(new THREE.SphereGeometry(0.13, 8, 6), M.glow, 0.72, 0.2, 0)); b.add(mesh(new THREE.TorusGeometry(0.17, 0.045, 4, 9).rotateY(Math.PI / 2), M.trim, 0.68, 0.2, 0));
  // 포: 몸통 위 받침 → 긴 두 갈래 레일 + 고리, 뒤에 무게추
  const G = new THREE.Group(); G.position.set(-0.05, 0.92, 0); b.add(G); tube(b, V(-0.05, 0.5, 0), V(-0.05, 0.85, 0), 0.14, 0.11, M.trim, 7);
  G.add(mesh(prism([[-0.95, -0.14], [-0.8, 0.18], [0.5, 0.16], [0.7, 0.02], [0.5, -0.14]], 0.26, 0.04), M.frame)); G.add(mesh(prism([[-1.2, -0.2], [-1.2, 0.2], [-0.85, 0.24], [-0.85, -0.22]], 0.4, 0.05), M.plate));
  for (const s of [-1, 1]) G.add(mesh(prism([[0.4, -0.06], [0.4, 0.07], [3.1, 0.04], [3.25, 0], [3.1, -0.05]], 0.07, 0.015), M.trim, 0, 0, s * 0.1));
  for (let i = 0; i < 4; i++) G.add(lit(new THREE.TorusGeometry(0.17, 0.028, 4, 8).rotateY(Math.PI / 2), M.glow, 1.0 + i * 0.55, 0, 0));
  tube(G, V(-0.3, 0.3, 0.1), V(0.4, 0.3, 0.1), 0.08, 0.08, M.dark, 7); G.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 7).rotateZ(Math.PI / 2), M.glow, 0.43, 0.3, 0.1));   // 조준경
  return g;
}

/* ─────────────── 포격 보행체 ─────────────── */
function artillery(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(RUST), y = 1.3 + bob(ph, 0.03);
  for (const f of [-1, 1]) for (const s of [-1, 1]) leg(g, ph, M, { hip: V(f * 0.62, y, s * 0.55), footZ: s * 1.05, footX: f * 0.95 - 0.05, off: f * s > 0 ? 0 : 0.5, stride: 1.1, duty: 0.62, lift: 0.26, w: 0.19, L1: 0.8, L2: 0.85, foot: [0.7, 0.45, 0.13], armor: true });
  const b = new THREE.Group(); b.position.set(0, y, 0); g.add(b);
  b.add(mesh(hullX([[ngon(6, 0.5, 0.28), -1.1], [ngon(6, 0.68, 0.42), -0.5], [ngon(6, 0.68, 0.42), 0.5], [ngon(6, 0.45, 0.25), 1.1]]), M.plate, 0, 0.1, 0));
  lamp(b, M, 1.12, 0.14, 0, 0.5, 0.09); for (const s of [-1, 1]) lamp(b, M, 1.05, 0.0, s * 0.3, 0.1, 0.07);
  b.add(mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.22, 10), M.dark, 0, 0.55, 0));
  // 굵은 포: 45도 위로. 겹 포신 + 반동 통 둘 + 넓은 포구
  const G = new THREE.Group(); G.position.set(-0.1, 0.95, 0); G.rotation.z = 0.78; b.add(G);
  G.add(mesh(prism([[-0.6, -0.34], [-0.65, 0.3], [0.35, 0.36], [0.55, 0], [0.35, -0.36]], 0.75, 0.06), M.plate2));
  G.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.3, 10).rotateZ(-Math.PI / 2), M.frame, 0.95, 0, 0)); G.add(mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.9, 10).rotateZ(-Math.PI / 2), M.dark, 1.95, 0, 0));
  G.add(mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.32, 10).rotateZ(-Math.PI / 2), M.trim, 2.45, 0, 0)); G.add(lit(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8).rotateZ(-Math.PI / 2), M.glow, 2.45, 0, 0));
  for (const s of [-1, 1]) tube(G, V(0.1, 0.3, s * 0.2), V(1.5, 0.36, s * 0.16), 0.08, 0.08, M.trim, 7);
  for (const x of [0.55, 1.45]) G.add(mesh(new THREE.TorusGeometry(0.36, 0.05, 4, 10).rotateY(Math.PI / 2), M.trim, x, 0, 0));
  // 뒤쪽 포탄 통: 세워 꽂은 포탄 여섯
  b.add(mesh(prism([[-0.35, 0], [0.3, 0], [0.24, 0.4], [-0.38, 0.4]], 1.0, 0.04), M.plate2, -0.95, 0.3, 0));
  for (let i = 0; i < 6; i++) { const x = -1.1 + (i % 2) * 0.28, z = (Math.floor(i / 2) - 1) * 0.3; b.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 7), M.trim, x, 0.8, z)); b.add(mesh(new THREE.ConeGeometry(0.1, 0.2, 7), M.plate, x, 1.05, z)); }
  return g;
}

/* ─────────────── 연합 돌격 보행기 ─────────────── */
const walker = (pal: Pal) => (ph: number): THREE.Group => {
  const g = new THREE.Group(), M = mats(pal), y = 1.95 + bob(ph, 0.06), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(-0.1, y, s * 0.55), footZ: s * 0.62, footX: -0.05, off: s > 0 ? 0 : 0.5, stride: 1.7, duty: 0.6, lift: 0.38, w: 0.23, L1: 1.08, L2: 1.05, hock: [0.32, 0.2], foot: [1.05, 0.52, 0.15], armor: true });
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 9).rotateX(Math.PI / 2), M.trim, -0.1, y, 0)); g.add(mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.35, 9), M.dark, -0.05, y + 0.25, 0));
  const b = new THREE.Group(); b.position.set(0, y + 0.42, 0); b.rotation.set(0, sw * 0.04, -0.03); g.add(b);
  // 조종실: 앞이 비스듬한 네모 상자 + 앞창 + 지붕 해치
  b.add(mesh(prism([[-0.95, 0.05], [-1.0, 0.95], [-0.7, 1.15], [0.35, 1.15], [0.85, 0.7], [0.95, 0.3], [0.7, 0]], 1.25, 0.06), M.plate));
  b.add(mesh(prism([[-0.75, 0], [0.6, 0], [0.4, -0.18], [-0.6, -0.18]], 0.95, 0.03), M.frame));
  const win = mesh(new THREE.BoxGeometry(0.08, 0.34, 0.95), M.dark, 0.64, 0.92, 0); win.rotation.z = 0.84; b.add(win);
  for (const s of [-1, 1]) { const w = lit(new THREE.BoxGeometry(0.06, 0.1, 0.34), M.glow, 0.67, 0.95, s * 0.22); w.rotation.z = 0.84; b.add(w); }
  b.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 1.0), M.trim, 0.97, 0.36, 0)); for (const s of [-1, 1]) b.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 7).rotateZ(Math.PI / 2), M.glow, 0.97, 0.2, s * 0.42));
  b.add(mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 9), M.plate2, -0.25, 1.2, 0)); tube(b, V(-0.7, 1.1, 0.4), V(-0.85, 2.0, 0.45), 0.02, 0.01, M.dark);
  // 옆면 흰 띠(부대 표지)
  for (const s of [-1, 1]) { const t = mesh(prism([[-0.55, 0.15], [-0.4, 0.15], [-0.05, 1.05], [-0.2, 1.05]], 0.03, 0.005), M.trim, 0, 0, s * 0.63); b.add(t); }
  // 배기관
  for (const s of [-1, 1]) { tube(b, V(-0.95, 0.5, s * 0.35), V(-1.2, 1.35, s * 0.38), 0.12, 0.1, M.dark, 7); }
  // 양옆 쌍포: 어깨 받침 → 포 상자 → 포신 둘 + 탄통
  for (const s of [-1, 1]) {
    b.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8).rotateX(Math.PI / 2), M.trim, 0, 0.62, s * 0.75));
    const A = new THREE.Group(); A.position.set(0.05, 0.55, s * 1.05); A.rotation.z = sw * s * 0.03; b.add(A);
    A.add(mesh(prism([[-0.6, -0.26], [-0.65, 0.26], [0.45, 0.28], [0.6, 0.12], [0.6, -0.22]], 0.4, 0.05), M.plate2)); A.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 9), M.frame, -0.3, -0.38, 0));
    for (const y2 of [-0.1, 0.1]) { tube(A, V(0.55, y2, 0), V(1.45, y2, 0), 0.075, 0.07, M.dark, 7); A.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 7).rotateZ(-Math.PI / 2), M.trim, 1.45, y2, 0)); }
  }
  return g;
};

/* ─────────────── 방벽 거상 (흑요석) ─────────────── */
function colossus(ph0: number): THREE.Group {
  const g = new THREE.Group(), M = mats(OBSID), k = strikeOf(ph0), ph = k.ph, y = 1.95 + bob(ph, 0.06) - k.on * 0.12, sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  /** 깨진 돌기둥 조각: 아래위가 어긋난 육각 덩어리 */
  const shard = (p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material) => {
    const pts: P2[] = [[0, r0 * 0.5], [0.12, r0], [0.7, (r0 + r1) * 0.55], [1, r1 * 0.45], [0.94, -r1 * 0.7], [0.4, -(r0 + r1) * 0.5], [0.06, -r0 * 0.85]]; strut(p, a, b, pts, (r0 + r1) * 0.85, m, X, 0.05);
  };
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, 1.35, 0.3, 0.62), hip = V(0, y, s * 0.42), foot = V(dx - 0.02 + s * k.on * 0.3, up, s * 0.62), an = V(foot.x - 0.05, foot.y + 0.32, foot.z), kn = joint(hip, an, 0.86, 0.86, X);
    const [a0, a1] = cut(hip, kn, 0.05), [b0, b1] = cut(kn, an, 0.06);
    shard(g, a0, a1, 0.26, 0.24, M.plate); shard(g, b0, b1, 0.27, 0.33, M.plate2); g.add(lit(new THREE.OctahedronGeometry(0.16, 0), M.glow, kn.x, kn.y, kn.z));
    const f = mesh(prism([[0.62, 0], [0.5, 0.2], [0.05, 0.38], [-0.35, 0.3], [-0.42, 0]], 0.62, 0.05), M.plate, foot.x, foot.y, foot.z); f.rotation.z = -up * 0.4; g.add(f);
  }
  const b = new THREE.Group(); b.position.set(0, y, 0); b.rotation.set(sw * 0.03, sw * 0.06, k.n(-0.1, 0.12, -0.42)); g.add(b);
  b.add(mesh(hull([[oval(6, 0.36, 0.5), -0.2], [oval(6, 0.3, 0.38), 0.28]]), M.dark)); b.add(lit(new THREE.OctahedronGeometry(0.26, 0).scale(1, 0.8, 1.3), M.glow, 0, 0.42, 0));
  // 가슴: 어긋나게 겹친 큰 덩어리 셋, 사이로 불빛
  for (const s of [-1, 1]) b.add(mesh(hull([[[[0.5, s * 0.06], [0.42, s * 0.62], [-0.38, s * 0.6], [-0.42, s * 0.06]], 0.5], [[[0.62, s * 0.06], [0.42, s * 0.98], [-0.45, s * 0.9], [-0.5, s * 0.06]], 1.15], [[[0.3, s * 0.06], [0.2, s * 0.72], [-0.36, s * 0.7], [-0.36, s * 0.06]], 1.62]]), s > 0 ? M.plate : M.plate2));
  b.add(lit(new THREE.BoxGeometry(0.72, 0.95, 0.08), M.glow, 0.12, 1.02, 0));
  // 등에서 솟은 돌기둥
  for (const [x, z, h, r] of [[-0.35, 0.42, 1.0, 0.2], [-0.42, -0.2, 1.35, 0.24], [-0.3, -0.66, 0.75, 0.17]] as const) shard(b, V(x, 1.3, z), V(x - h * 0.35, 1.3 + h, z * 1.15), r, r * 0.4, M.plate2);
  // 얼굴 없는 머리: 쐐기 돌 + 세로로 갈라진 빛
  b.add(mesh(hull([[oval(6, 0.2, 0.18), 1.62], [oval(6, 0.27, 0.22, 1.2), 1.88], [oval(6, 0.1, 0.1), 2.25]]), M.plate, 0.22, 0, 0)); lamp(b, M, 0.53, 1.92, 0, 0.05, 0.3);
  // 두 팔: 떠 있는 어깨 돌 → 팔 → 큰 주먹. 두 주먹을 머리 위로 들었다 함께 내려친다
  for (const s of [-1, 1]) {
    const S = V(0.02, 1.32, s * 1.12); b.add(mesh(hull([[oval(6, 0.42, 0.34), -0.24], [oval(6, 0.5, 0.42), 0.08], [oval(6, 0.2, 0.18), 0.46]]), M.plate2, S.x, S.y, S.z));
    const H = k.v(V(0.35 - sw * s * 0.3, -0.05, s * 1.25), V(-0.1, 2.75, s * 0.5), V(1.35, 0.1, s * 0.42), V(1.0, 2.0, s * 0.45)), el = joint(S, H, 0.85, 0.85, V(-0.7, -0.25, s));
    const [a0, a1] = cut(S, el, 0.08), [c0, c1] = cut(el, H, 0.08); shard(b, a0, a1, 0.2, 0.22, M.plate); shard(b, c0, c1, 0.24, 0.32, M.plate2);
    b.add(lit(new THREE.OctahedronGeometry(0.15, 0), M.glow, el.x, el.y, el.z)); b.add(mesh(new THREE.DodecahedronGeometry(0.4, 0).scale(1.05, 0.95, 0.9), M.plate, H.x, H.y, H.z));
    b.add(lit(new THREE.TorusGeometry(0.36, 0.035, 3, 7).rotateX(Math.PI / 2), M.glow, H.x, H.y + 0.05, H.z));
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_crusher: crusher, en_bulwark: bulwark, en_lancer: lancer, en_artillery: artillery, un_walker: walker(UNION), ot_walker: walker(OTELL), en_colossus: colossus,
};
