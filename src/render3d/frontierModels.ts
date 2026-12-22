/**
 * 개척 전선(2.12.0) 모델: 컨셉 아트 E안처럼 큼직하고 각진 장갑판을 겹겹이 쌓은 기체와 기지.
 * 위에서 비스듬히 내려다볼 때 실루엣이 또렷하도록 윗면을 넓고 층지게, 옆에 굵은 치마판을 단다.
 * 재질 색은 기존 PAL 값을 그대로 써서 사령관 도색·적 표식 바꾸기(recolor)가 그대로 먹는다.
 */
import * as THREE from 'three';
import * as M from '../mockup/models';
import { dressKit } from './surfaces';

const glowMat = (hex: number, k = 2.6) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });

const mats = () => ({
  body: M.paint(M.PAL.hull, { rough: 0.45, metal: 0.4 }),
  dark: M.paint(M.PAL.hullDark, { rough: 0.55, metal: 0.35 }),
  steel: M.paint(M.PAL.steel, { rough: 0.35, metal: 0.85 }),
  rubber: new THREE.MeshStandardMaterial({ color: M.PAL.rubber, roughness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({ color: M.PAL.glass, roughness: 0.08, metalness: 0.7, emissive: 0x0d3a48, emissiveIntensity: 0.6 }),
  light: glowMat(M.PAL.holo, 2.6),
  warn: glowMat(M.PAL.warn, 1.8),
});
type Mats = ReturnType<typeof mats>;

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
function lit(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o;
}
/** 옆모습(x 앞뒤, y 높이)을 폭만큼 민 덩어리. 앞이 +x */
function side(pts: [number, number][], width: number, bevel = 0.08): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, width - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return g;
}
/** 위에서 본 모양(x, z)을 높이만큼 세운 덩어리 */
function top(pts: [number, number][], h: number, bevel = 0.07): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
/** 모서리를 깎은 사각 판 (위에서 본 모양) */
function chamfer(w: number, d: number, c: number): [number, number][] {
  const x = w / 2, z = d / 2;
  return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]];
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, l: number, seg = 12) => new THREE.CylinderGeometry(r, r, l, seg);

/** 굵은 궤도 한 짝: 고무 띠 + 바퀴 + 각진 치마판 + 윗면 빛 줄 */
function track(m: Mats, len: number, z: number, s: number, parent: THREE.Object3D): void {
  // 3.28: 궤도 한 짝을 한 묶음으로 (기원 외형이 궤도를 떼거나 바꿀 수 있게)
  const root = new THREE.Group(); root.userData.part = 'track'; root.userData.side = s; parent.add(root);
  root.add(mesh(side([[-len / 2, 0.15], [len / 2 - 0.5, 0.15], [len / 2, 0.75], [len / 2 - 0.4, 1.25], [-len / 2 + 0.3, 1.25], [-len / 2, 0.8]], 1.0, 0.1), m.rubber, 0, 0, z));
  treads(m, len, z, root);
  for (let i = 0; i < 6; i++) root.add(mesh(cyl(0.38, 1.06, 12).rotateX(Math.PI / 2), m.steel, -len / 2 + 0.9 + i * (len - 1.8) / 5, 0.6, z));
  // 치마판: 앞이 깎인 두꺼운 장갑, 위 가장자리에 빛 줄
  root.add(mesh(side([[-len / 2 - 0.1, 0.55], [len / 2 - 0.2, 0.55], [len / 2 + 0.35, 1.1], [len / 2 - 0.1, 1.65], [-len / 2, 1.65], [-len / 2 - 0.3, 1.1]], 0.36, 0.08), m.dark, 0, 0, z + s * 0.6));
  root.add(lit(box(len * 0.7, 0.08, 0.05), m.light, -0.2, 1.5, z + s * 0.8));
  bolts(m, -len / 2 + 0.3, len / 2 - 0.6, 0.85, z + s * 0.8, 9, root, 1);
  for (const x of [-len / 4, len / 6]) root.add(lit(box(0.04, 0.8, 0.04), m.rubber, x, 1.1, z + s * 0.79)); // 치마판 이음선
  root.add(lit(box(0.45, 0.22, 0.05), m.warn, len / 2 - 0.05, 1.12, z + s * 0.8));
}

/** 뒤쪽 배기구: 빛나는 창살 */
function vents(m: Mats, x: number, y: number, n: number, w: number, root: THREE.Object3D): void {
  for (let i = 0; i < n; i++) root.add(lit(box(0.08, 0.32, w), m.light, x, y, -((n - 1) * 0.36) / 2 + i * 0.36).rotateZ(0.5));
}

/* ───────────── 디테일 부품 ───────────── */

/** 윗면 장갑 이음선: 얇게 파인 어두운 홈 (x 방향 n 줄) */
function seams(m: Mats, x: number, y: number, z: number, len: number, w: number, n: number, root: THREE.Object3D, alongZ = false): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * w;
    root.add(lit(alongZ ? box(0.05, 0.03, len) : box(len, 0.03, 0.05), m.rubber, alongZ ? x + t : x, y, alongZ ? z : z + t));
  }
}
/** 볼트 줄 */
function bolts(m: Mats, x0: number, x1: number, y: number, z: number, n: number, root: THREE.Object3D, side = 0): void {
  const g = cyl(0.07, 0.06, 6);
  if (side) g.rotateX(Math.PI / 2);
  for (let i = 0; i < n; i++) root.add(mesh(g, m.steel, x0 + (x1 - x0) * (i / Math.max(1, n - 1)), y, z));
}
/** 연막탄 발사기 묶음 (포탑 옆) */
function smokeLaunchers(m: Mats, x: number, y: number, z: number, s: number, root: THREE.Object3D): void {
  root.add(mesh(box(0.7, 0.3, 0.35), m.dark, x, y, z));
  for (let i = 0; i < 3; i++) root.add(mesh(cyl(0.09, 0.45, 8).rotateX(s * 0.6).rotateZ(-0.5), m.steel, x - 0.2 + i * 0.2, y + 0.25, z + s * 0.12));
}
/** 짐 상자·연료통 */
function stowage(m: Mats, x: number, y: number, z: number, root: THREE.Object3D): void {
  root.add(mesh(box(0.9, 0.45, 0.6), m.dark, x, y + 0.22, z));
  root.add(mesh(box(0.92, 0.06, 0.62), m.steel, x, y + 0.47, z));
  root.add(mesh(box(0.35, 0.55, 0.45), m.body, x + 0.75, y + 0.27, z));
}
/** 전조등 한 쌍 + 미등 */
function lamps(m: Mats, xf: number, xr: number, y: number, w: number, root: THREE.Object3D): void {
  const head = glowMat(0xfff2d8, 3), tail = glowMat(0xff3b2a, 2.5);
  for (const s of [-1, 1]) {
    root.add(mesh(box(0.25, 0.25, 0.35), m.dark, xf, y, s * w));
    root.add(lit(box(0.05, 0.16, 0.24), head, xf + 0.14, y, s * w));
    root.add(lit(box(0.05, 0.12, 0.3), tail, xr - 0.02, y, s * w));
  }
}
/** 궤도 마디: 고무 띠 위로 튀어나온 이 */
function treads(m: Mats, len: number, z: number, root: THREE.Object3D): void {
  const g = box(0.14, 0.1, 1.04);
  for (let x = -len / 2 + 0.4; x < len / 2 - 0.5; x += 0.42) root.add(mesh(g, m.steel, x, 1.28, z));
}

/* ───────────── 중전차 ───────────── */
export function buildTank(): M.Vehicle {
  const m = mats();
  const root = new THREE.Group();
  const L = 9.4;
  for (const s of [-1, 1]) track(m, L, s * 1.75, s, root);
  // 차체: 아래 쐐기 + 넓은 윗판 + 뒤쪽 기관실
  root.add(mesh(side([[-4.5, 0.55], [3.9, 0.55], [4.9, 1.2], [4.2, 1.9], [-4.3, 2.0], [-4.7, 1.3]], 2.6), m.body));
  root.add(mesh(top(chamfer(7.4, 3.9, 0.7), 0.3), m.dark, -0.4, 2.0, 0));
  root.add(mesh(top(chamfer(2.6, 3.0, 0.4), 0.55), m.body, -3.2, 2.3, 0));
  vents(m, -3.2, 2.95, 5, 0.22, root);
  root.add(lit(box(0.06, 0.06, 3.2), m.light, 4.55, 1.5, 0));
  seams(m, 0.6, 2.36, 0, 3.6, 3.0, 2, root);
  seams(m, 2.6, 2.36, 0, 2.8, 0, 1, root, true);
  lamps(m, 4.35, -4.55, 1.55, 1.05, root);
  stowage(m, -2.0, 2.3, 1.45, root);
  stowage(m, -2.0, 2.3, -1.45, root);
  for (const s of [-1, 1]) { root.add(mesh(box(0.4, 0.3, 0.2), m.steel, 4.6, 0.9, s * 0.9)); root.add(mesh(cyl(0.09, 0.5, 6).rotateZ(Math.PI / 2), m.steel, 4.85, 0.9, s * 0.9)); } // 견인 고리
  root.add(mesh(cyl(0.16, 0.9, 8), m.steel, -4.1, 2.6, 1.1)); // 배기관
  root.add(mesh(cyl(0.12, 0.12, 8), m.rubber, -4.1, 3.06, 1.1));
  // 포탑: 육각 쐐기 두 층 + 볼 장갑 + 긴 포신
  const turret = new THREE.Group(); turret.position.set(-0.3, 2.3, 0); root.add(turret);
  turret.add(mesh(top([[-2.4, -1.6], [0.9, -1.75], [2.6, -0.8], [2.7, 0.8], [0.9, 1.75], [-2.4, 1.6], [-2.9, 0]], 0.95), m.body));
  turret.add(mesh(top([[-2.0, -1.1], [0.6, -1.2], [1.8, -0.5], [1.8, 0.5], [0.6, 1.2], [-2.0, 1.1], [-2.3, 0]], 0.4), m.dark, 0, 1.0, 0));
  for (const s of [-1, 1]) {
    turret.add(mesh(top(chamfer(2.4, 0.5, 0.2), 0.75), m.dark, 0.6, 0.1, s * 1.8)); // 볼 장갑
    turret.add(lit(box(2.0, 0.06, 0.05), m.light, -0.6, 0.75, s * 1.72));
  }
  turret.add(mesh(cyl(0.45, 0.35, 10), m.steel, -1.2, 1.55, 0.55)); // 해치
  turret.add(mesh(cyl(0.38, 0.12, 10), m.dark, -1.2, 1.78, 0.55));
  turret.add(mesh(box(0.5, 0.35, 0.45), m.dark, -0.2, 1.55, 0.6)); // 잠망경
  turret.add(lit(box(0.06, 0.12, 0.3), m.glass, 0.06, 1.6, 0.6));
  seams(m, -0.4, 1.42, 0, 3.0, 1.4, 2, turret);
  for (const s of [-1, 1]) smokeLaunchers(m, 1.2, 0.95, s * 1.6, s, turret);
  turret.add(mesh(box(1.3, 0.6, 2.2), m.dark, -2.85, 0.6, 0)); // 뒤 짐 바구니
  for (let i = 0; i < 4; i++) turret.add(lit(box(0.04, 0.04, 2.25), m.steel, -3.4 + i * 0.36, 0.95, 0));
  bolts(m, -2.0, 1.8, 0.98, 1.78, 6, turret, 1);
  bolts(m, -2.0, 1.8, 0.98, -1.78, 6, turret, 1);
  turret.add(mesh(new THREE.SphereGeometry(0.28, 12, 8), m.glass, -0.3, 1.55, -0.7)); // 감지 구
  turret.add(mesh(cyl(0.03, 2.0, 4), m.steel, -2.2, 2.3, 0.9));
  turret.add(lit(new THREE.SphereGeometry(0.07, 6, 4), m.warn, -2.2, 3.3, 0.9));
  const gun = new THREE.Group(); gun.position.set(2.4, 0.5, 0); turret.add(gun);
  gun.add(mesh(top(chamfer(1.2, 1.3, 0.25), 0.8), m.dark, 0.2, -0.4, 0));
  gun.add(mesh(cyl(0.24, 5.4, 12).rotateZ(Math.PI / 2), m.steel, 3.2, 0, 0));
  gun.add(mesh(cyl(0.32, 1.4, 12).rotateZ(Math.PI / 2), m.dark, 1.4, 0, 0)); // 포신 덮개
  for (let i = 0; i < 4; i++) gun.add(lit(new THREE.TorusGeometry(0.28, 0.05, 6, 12).rotateY(Math.PI / 2), m.light, 2.6 + i * 0.55, 0, 0));
  gun.add(mesh(box(0.7, 0.5, 0.6), m.dark, 5.9, 0, 0)); // 포구 제퇴기
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) gun.add(lit(box(0.1, 0.3, 0.04), m.rubber, 5.7 + i * 0.2, 0, s * 0.31));
  gun.add(mesh(box(0.5, 0.35, 0.3), m.dark, 0.9, 0.55, 0.45)); // 동축 조준기
  gun.add(lit(new THREE.CircleGeometry(0.1, 10).rotateY(Math.PI / 2), m.light, 1.16, 0.55, 0.45));
  const tip = new THREE.Object3D(); tip.position.set(6.4, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'rail' };
}

/* ───────────── 부양 장갑차 ───────────── */
export function buildAPC(): M.Vehicle {
  const m = mats();
  const root = new THREE.Group();
  root.add(mesh(side([[-3.9, 0.2], [3.0, 0.2], [4.4, 1.0], [3.3, 1.9], [-3.6, 2.0], [-4.1, 1.2]], 3.0), m.body));
  root.add(mesh(top(chamfer(5.8, 2.6, 0.5), 0.35), m.dark, -0.6, 2.0, 0));
  root.add(mesh(side([[2.6, 1.3], [3.9, 1.05], [3.1, 1.85], [2.4, 1.9]], 2.2), m.glass)); // 앞 유리
  vents(m, -3.4, 2.4, 4, 0.2, root);
  seams(m, -0.6, 2.42, 0, 4.6, 1.6, 2, root);
  lamps(m, 4.05, -4.15, 1.0, 1.1, root);
  stowage(m, -2.6, 2.35, 0.9, root);
  root.add(mesh(cyl(0.03, 2.2, 4), m.steel, -3.0, 3.4, -1.0)); // 안테나
  root.add(lit(new THREE.SphereGeometry(0.06, 6, 4), m.warn, -3.0, 4.5, -1.0));
  root.add(mesh(box(0.2, 1.3, 1.6), m.dark, -4.05, 1.0, 0)); // 뒷문
  for (let i = 0; i < 3; i++) root.add(lit(box(0.04, 0.04, 1.4), m.light, -4.17, 0.6 + i * 0.4, 0));
  for (const s of [-1, 1]) {
    root.add(lit(box(5.6, 0.07, 0.05), m.light, -0.3, 1.2, s * 1.53));
    bolts(m, -3.2, 2.6, 1.6, s * 1.52, 8, root, 1);
    for (let i = 0; i < 3; i++) root.add(mesh(box(0.5, 0.35, 0.08), m.glass, -2.0 + i * 1.1, 1.55, s * 1.52)); // 총안구
    for (const x of [-2.7, 2.1]) {
      // 두툼한 추진 날개: 각진 덮개 + 아래 빛
      const pod = new THREE.Group(); pod.position.set(x, 0.5, s * 1.95); root.add(pod);
      pod.add(mesh(top(chamfer(1.6, 1.3, 0.35), 0.9), m.dark, 0, -0.45, 0));
      pod.add(mesh(top(chamfer(1.2, 0.9, 0.25), 0.2), m.steel, 0, 0.5, 0));
      pod.add(lit(new THREE.CircleGeometry(0.5, 12).rotateX(Math.PI / 2), m.light, 0, -0.5, 0));
    }
  }
  const turret = new THREE.Group(); turret.position.set(0.5, 2.35, 0); root.add(turret);
  turret.add(mesh(top([[-0.9, -0.7], [0.5, -0.75], [1.1, 0], [0.5, 0.75], [-0.9, 0.7]], 0.6), m.body));
  const gun = new THREE.Group(); gun.position.set(0.9, 0.35, 0); turret.add(gun);
  for (const s of [-1, 1]) gun.add(mesh(cyl(0.08, 2.0, 8).rotateZ(Math.PI / 2), m.steel, 1.0, 0, s * 0.16));
  gun.add(mesh(box(0.6, 0.3, 0.5), m.dark, 0.15, 0, 0));
  turret.add(mesh(box(0.4, 0.4, 0.4), m.dark, -0.5, 0.75, 0.5)); // 감지기
  turret.add(lit(new THREE.CircleGeometry(0.12, 10).rotateY(Math.PI / 2), m.light, -0.29, 0.75, 0.5));
  const tip = new THREE.Object3D(); tip.position.set(2.0, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], hover: 0.9, weapon: 'gauss' };
}

/* ───────────── 공성 보행기갑 ───────────── */
export function buildWalker(ph = -1): M.Vehicle {
  const m = mats();
  const root = new THREE.Group();
  const w = ph >= 0 ? ph * Math.PI * 2 : 0;
  const swing = ph >= 0 ? Math.sin(w) * 0.35 : 0;
  const hip = new THREE.Group(); hip.position.y = 4.19 - (1 - Math.cos(swing)) * 2.2; root.add(hip); // 발바닥이 땅(y=0)에 닿게, 다리를 벌리면 조금 낮아진다
  hip.add(mesh(top(chamfer(1.8, 2.4, 0.4), 0.8), m.dark, 0, -0.4, 0));
  for (const s of [-1, 1]) {
    const sw = swing * s;                                                         // 왼발·오른발 번갈아
    const bend = ph >= 0 ? Math.max(0, Math.cos(w + (s > 0 ? 0 : Math.PI))) * 0.55 : 0; // 앞으로 나가는 다리는 무릎을 굽혀 든다
    const leg = new THREE.Group(); leg.userData.part = 'leg'; leg.position.set(0, 0, s * 1.4); leg.rotation.z = sw; hip.add(leg);
    leg.add(mesh(cyl(0.5, 0.8, 10).rotateX(Math.PI / 2), m.steel));
    leg.add(mesh(top(chamfer(0.9, 0.8, 0.2), 2.4), m.body, 0.5, -2.3, 0).rotateZ(-0.35));     // 넓적다리 장갑
    leg.add(mesh(cyl(0.12, 2.0, 6), m.steel, 0.1, -1.4, s * 0.35).rotateZ(-0.35));             // 유압 봉
    const knee = new THREE.Group(); knee.position.set(0.95, -2.1, 0); knee.rotation.z = -bend; leg.add(knee);
    knee.add(mesh(cyl(0.38, 0.7, 10).rotateX(Math.PI / 2), m.steel));                         // 무릎
    knee.add(mesh(top(chamfer(0.7, 0.7, 0.15), 2.1), m.dark, -0.35, -1.9, 0).rotateZ(0.3));   // 정강이
    knee.add(lit(box(0.06, 1.4, 0.06), m.light, -0.2, -0.9, s * 0.38).rotateZ(0.3));
    const ankle = new THREE.Group(); ankle.position.set(-0.85, -1.75, 0); ankle.rotation.z = -(sw - bend); knee.add(ankle); // 발은 땅과 평평하게
    ankle.add(mesh(top([[-0.8, -0.55], [1.2, -0.65], [1.5, 0], [1.2, 0.65], [-0.8, 0.55]], 0.35), m.dark)); // 발
  }
  // 윗몸: 넓은 상자 + 어깨 장갑 + 쌍포 + 등 동력부
  const turret = new THREE.Group(); turret.position.y = 0.5; hip.add(turret);
  turret.add(mesh(side([[-1.8, 0], [1.4, 0], [2.2, 0.7], [1.5, 1.8], [-1.5, 1.9], [-2.0, 1.0]], 2.8), m.body));
  turret.add(mesh(side([[1.0, 0.9], [1.95, 0.75], [1.45, 1.55], [0.85, 1.6]], 1.6), m.glass));
  turret.add(mesh(top(chamfer(2.6, 2.2, 0.4), 0.35), m.dark, -0.3, 1.9, 0));
  turret.add(mesh(top(chamfer(1.4, 1.6, 0.3), 0.9), m.dark, -2.3, 0.6, 0));
  vents(m, -3.05, 1.05, 4, 0.18, turret);
  seams(m, -0.3, 2.28, 0, 2.0, 1.2, 2, turret);
  turret.add(mesh(cyl(0.03, 2.4, 4), m.steel, -2.6, 2.6, 0.5));
  turret.add(lit(new THREE.SphereGeometry(0.07, 6, 4), m.warn, -2.6, 3.8, 0.5));
  for (const s of [-1, 1]) {
    turret.add(lit(box(1.8, 0.06, 0.05), m.light, -0.2, 0.55, s * 1.42));
    bolts(m, -1.4, 1.2, 1.2, s * 1.42, 6, turret, 1);
  }
  turret.add(mesh(box(0.5, 0.4, 0.6), m.dark, 1.4, 1.95, 0)); // 감지 머리
  turret.add(lit(box(0.05, 0.12, 0.45), m.light, 1.66, 1.95, 0));
  const gun = new THREE.Group(); gun.position.set(0.2, 1.2, 0); turret.add(gun);
  for (const s of [-1, 1]) {
    gun.add(mesh(top(chamfer(2.0, 1.0, 0.3), 0.9), m.dark, 0.2, -0.35, s * 1.85));             // 어깨 포가
    gun.add(mesh(top(chamfer(1.2, 1.1, 0.3), 0.25), m.body, -0.2, 0.6, s * 1.85));
    gun.add(mesh(cyl(0.18, 2.8, 10).rotateZ(Math.PI / 2), m.steel, 2.3, 0.1, s * 1.85));
    gun.add(lit(new THREE.TorusGeometry(0.22, 0.05, 6, 12).rotateY(Math.PI / 2), m.warn, 3.5, 0.1, s * 1.85));
    gun.add(mesh(box(0.5, 0.5, 0.5), m.dark, 3.6, 0.1, s * 1.85));
    for (let i = 0; i < 3; i++) gun.add(lit(box(0.3, 0.04, 0.06), m.light, -0.3 + i * 0.35, 0.58, s * 1.85));
    gun.add(mesh(box(0.8, 0.35, 0.3), m.steel, -0.6, -0.1, s * 2.4)); // 탄약 상자
  }
  const tip = new THREE.Object3D(); tip.position.set(3.8, 0.1, 1.85); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'cannon' };
}

/* ───────────── 자주포 ───────────── */
export function buildArtillery(): M.Vehicle {
  const m = mats();
  const root = new THREE.Group();
  const L = 9.6;
  for (const s of [-1, 1]) track(m, L, s * 1.8, s, root);
  root.add(mesh(side([[-4.6, 0.55], [4.0, 0.55], [4.9, 1.2], [4.2, 1.9], [-4.4, 2.0], [-4.8, 1.3]], 2.7), m.body));
  root.add(mesh(top(chamfer(8.0, 4.0, 0.6), 0.3), m.dark, -0.3, 2.0, 0));
  for (const s of [-1, 1]) root.add(mesh(box(1.4, 0.5, 0.5), m.steel, -4.6, 0.9, s * 1.4)); // 뒤 받침대
  lamps(m, 4.4, -4.7, 1.55, 1.05, root);
  seams(m, 1.8, 2.36, 0, 2.8, 2.8, 2, root);
  const turret = new THREE.Group(); turret.position.set(-0.8, 2.3, 0); root.add(turret);
  turret.add(mesh(top(chamfer(4.6, 3.4, 0.7), 1.7), m.body, -0.3, 0, 0));
  turret.add(mesh(top(chamfer(3.4, 2.4, 0.5), 0.4), m.dark, -0.6, 1.75, 0));
  vents(m, -2.65, 1.0, 5, 0.2, turret);
  for (const s of [-1, 1]) turret.add(lit(box(3.6, 0.07, 0.05), m.light, -0.3, 1.3, s * 1.72));
  seams(m, -0.6, 2.18, 0, 2.6, 1.4, 2, turret);
  turret.add(mesh(cyl(0.45, 0.3, 10), m.steel, -1.5, 2.2, 0.7));
  turret.add(mesh(cyl(0.03, 2.4, 4), m.steel, -2.4, 2.9, -1.0));
  turret.add(lit(new THREE.SphereGeometry(0.07, 6, 4), m.warn, -2.4, 4.1, -1.0));
  for (const s of [-1, 1]) { stowage(m, -1.6, 0.3, s * 2.0, turret); bolts(m, -2.2, 1.6, 0.8, s * 1.72, 7, turret, 1); }
  const gun = new THREE.Group(); gun.position.set(1.6, 1.0, 0); turret.add(gun);
  gun.add(mesh(top(chamfer(1.6, 1.6, 0.35), 1.1), m.dark, 0.3, -0.55, 0));
  gun.add(mesh(cyl(0.3, 8.4, 12).rotateZ(Math.PI / 2), m.steel, 4.6, 0, 0));
  gun.add(mesh(cyl(0.44, 2.6, 12).rotateZ(Math.PI / 2), m.dark, 2.0, 0, 0));
  for (let i = 0; i < 6; i++) gun.add(lit(new THREE.TorusGeometry(0.36, 0.06, 6, 14).rotateY(Math.PI / 2), m.light, 3.6 + i * 0.75, 0, 0));
  gun.add(mesh(box(0.9, 0.7, 0.7), m.dark, 8.8, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(9.3, 0, 0); gun.add(tip);
  gun.rotation.z = 0.5;
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'arty' };
}

/* ───────────── 방어 포탑 ───────────── */
export function buildTurret(): M.Vehicle {
  const m = mats();
  const root = new THREE.Group();
  root.add(mesh(cyl(2.0, 0.9, 6), m.dark, 0, 0.45, 0));
  root.add(lit(new THREE.TorusGeometry(1.8, 0.07, 6, 6).rotateX(Math.PI / 2), m.light, 0, 0.92, 0));
  root.add(mesh(cyl(1.3, 0.7, 8), m.steel, 0, 1.2, 0));
  const turret = new THREE.Group(); turret.position.y = 1.5; root.add(turret);
  turret.add(mesh(top([[-1.3, -1.15], [0.8, -1.1], [1.6, -0.4], [1.6, 0.4], [0.8, 1.1], [-1.3, 1.15], [-1.7, 0]], 1.1), m.body));
  turret.add(mesh(top(chamfer(1.8, 1.4, 0.35), 0.3), m.dark, -0.3, 1.15, 0));
  turret.add(lit(new THREE.SphereGeometry(0.3, 12, 8), m.light, -0.4, 1.6, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; root.add(mesh(box(0.5, 0.4, 0.3), m.steel, Math.cos(a) * 1.95, 0.6, Math.sin(a) * 1.95).rotateY(-a)); } // 고정 다리
  seams(m, -0.2, 1.22, 0, 2.0, 1.2, 2, turret);
  turret.add(mesh(box(0.6, 0.5, 0.5), m.dark, -1.4, 0.7, 0.8));
  turret.add(mesh(cyl(0.03, 1.8, 4), m.steel, -1.2, 1.9, -0.8));
  const gun = new THREE.Group(); gun.position.set(1.4, 0.6, 0); turret.add(gun);
  for (const s of [-1, 1]) {
    gun.add(mesh(box(2.8, 0.26, 0.22), m.dark, 1.3, 0, s * 0.38));
    gun.add(lit(box(1.8, 0.05, 0.05), m.light, 1.5, 0.16, s * 0.38));
  }
  const tip = new THREE.Object3D(); tip.position.set(2.8, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'plasma' };
}

/* ───────────── 전진 기지 ───────────── */
/**
 * 콘크리트 바닥 위에 층진 지휘 본부, 큰 문이 달린 격납고 두 동, 레이더 접시, 연료 탱크, 착륙장, 굵은 방벽.
 * 모든 건물 윗면을 넓고 각지게 해서 위에서 볼 때 덩어리가 읽히게 한다.
 */
export function buildBase(): { root: THREE.Group } {
  const root = new THREE.Group();
  const m = mats();
  const con = new THREE.MeshStandardMaterial({ color: 0x8d8b84, roughness: 0.92, metalness: 0 }); con.userData.surface = 'slab';
  const hullM = M.paint(0xb0b6ba, { rough: 0.5, metal: 0.35 });
  root.add(mesh(top(chamfer(42, 34, 3), 0.35), con, 0, 0, 0));
  // 5.80 바닥판 둘레의 낮은 턱: 흙에서 바닥이 칼로 자른 듯 솟지 않게 한 단 낮춘다
  root.add(mesh(top(chamfer(45.5, 37.5, 4), 0.14, 0.3), m.dark, 0, -0.06, 0));
  // 본부 앞마당: 짙은 바닥띠와 구역 표시
  for (const z of [-2.2, 6.2]) root.add(mesh(box(24, 0.03, 0.22), m.dark, 1, 0.44, z));
  for (const x of [-10.5, -8.5, 13, 15]) root.add(lit(box(0.18, 0.02, 3), m.warn, x, 0.45, 9.5));
  // 바닥 길 표시
  for (let i = -3; i <= 3; i++) root.add(lit(box(1.6, 0.02, 0.25), m.warn, i * 3.4, 0.45, 2));

  // 지휘 본부: 팔각 3층 + 꼭대기 관제실 + 안테나
  const hq = new THREE.Group(); hq.position.set(-7, 0.4, -6); root.add(hq);
  hq.add(mesh(new THREE.CylinderGeometry(7.2, 8, 3.2, 8), hullM, 0, 1.6, 0));
  hq.add(mesh(new THREE.CylinderGeometry(6.4, 7.2, 0.5, 8), m.dark, 0, 3.45, 0));
  hq.add(mesh(new THREE.CylinderGeometry(4.6, 5.6, 2.6, 8), hullM, 0, 4.9, 0));
  hq.add(mesh(new THREE.CylinderGeometry(3.6, 4.6, 0.5, 8), m.dark, 0, 6.45, 0));
  hq.add(mesh(new THREE.CylinderGeometry(2.6, 3.0, 2.2, 8), m.glass, 0, 7.8, 0));
  hq.add(mesh(new THREE.CylinderGeometry(3.0, 2.6, 0.6, 8), m.dark, 0, 9.2, 0));
  hq.add(mesh(cyl(0.12, 5, 6), m.steel, 1.2, 11.5, 0.6));
  hq.add(lit(new THREE.SphereGeometry(0.25, 8, 6), glowMat(0xff4a3a, 6), 1.2, 14.1, 0.6));
  for (const [r, y] of [[7.25, 3.25], [4.65, 6.25]] as const) hq.add(lit(new THREE.TorusGeometry(r, 0.09, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), m.light, 0, y, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; hq.add(lit(box(2.4, 0.5, 0.1), m.light, Math.cos(a) * 7.45, 2.2, Math.sin(a) * 7.45).rotateY(-a + Math.PI / 2)); }

  // 격납고 두 동: 각진 지붕 + 큰 문(빛 줄)
  const hangar = (x: number, z: number, w: number, d: number) => {
    const g = new THREE.Group(); g.position.set(x, 0.4, z); root.add(g);
    g.add(mesh(side([[-w / 2, 0], [w / 2, 0], [w / 2, 3.2], [w / 2 - 1.2, 4.6], [-w / 2 + 1.2, 4.6], [-w / 2, 3.2]], d), hullM));
    g.add(mesh(top(chamfer(w - 2.6, d - 1.2, 0.4), 0.35), m.dark, 0, 4.6, 0));
    g.add(mesh(box(w * 0.62, 3.0, 0.2), m.dark, 0, 1.5, d / 2 + 0.05));
    for (let i = 0; i < 4; i++) g.add(lit(box(w * 0.58, 0.06, 0.05), m.light, 0, 0.6 + i * 0.7, d / 2 + 0.18));
    g.add(lit(box(w * 0.66, 0.12, 0.08), m.warn, 0, 3.15, d / 2 + 0.16));
    vents(m, -w / 2 + 1.5, 5.1, 3, 0.2, g);
  };
  hangar(11, -9, 10, 8);
  hangar(12.5, 3, 7.5, 6.5);
  // 지붕 설비: 환기 상자·작은 접시
  for (const [x, z] of [[9, -10], [13, -8], [12.5, 2.5]] as const) {
    root.add(mesh(box(1.4, 0.7, 1.1), m.dark, x, 5.75, z));
    root.add(mesh(cyl(0.4, 0.15, 10), m.steel, x, 6.2, z));
  }
  // 5.80 태양 전지판 두 줄과 세워 둔 차량 두 대: 빈 마당에 사람 사는 흔적
  for (let i = 0; i < 4; i++) {
    root.add(mesh(cyl(0.1, 1.1, 6), m.steel, -14.5 + i * 3.1, 0.9, 13.4));
    root.add(mesh(box(2.7, 0.1, 1.9), m.glass, -14.5 + i * 3.1, 1.5, 13.4).rotateX(-0.45));
  }
  for (const [x, z, a] of [[15.5, 9.6, 0.1], [11, 12.6, -0.5]] as const) {
    const car = new THREE.Group(); car.position.set(x, 0.42, z); car.rotation.y = a; root.add(car);
    car.add(mesh(side([[-1.7, 0.4], [1.7, 0.4], [1.8, 1], [0.8, 1.15], [0.4, 1.8], [-1.6, 1.8], [-1.7, 1]], 1.7), hullM));
    car.add(mesh(box(0.5, 0.45, 1.5), m.glass, 0.62, 1.42, 0));
    for (const s of [-1, 1]) for (const w of [-1.05, 1.1]) car.add(mesh(cyl(0.45, 0.35, 10).rotateX(Math.PI / 2), m.dark, w, 0.42, s * 0.85));
  }
  // 화물 상자 더미
  const crate = (x: number, z: number, h: number) => {
    for (let i = 0; i < h; i++) root.add(mesh(box(1.4, 1.1, 1.4), i % 2 ? m.dark : hullM, x + (i % 2) * 0.2, 0.95 + i * 1.1, z).rotateY(i * 0.3));
    root.add(lit(box(1.42, 0.08, 0.06), m.warn, x, 0.95 + (h - 1) * 1.1 + 0.3, z + 0.72));
  };
  crate(4, -13.5, 2); crate(6, -13.5, 1); crate(-1, 13.5, 3); crate(1, 14, 1); crate(17, 13, 2);
  // 조명탑 네 귀퉁이
  for (const [x, z] of [[-19, -15], [19, -15], [-19, 15], [19, 15]] as const) {
    root.add(mesh(cyl(0.18, 7, 6), m.steel, x, 3.8, z));
    root.add(mesh(box(1.4, 0.4, 0.5), m.dark, x, 7.4, z));
    root.add(lit(box(1.2, 0.08, 0.3), glowMat(0xfff2d8, 3), x, 7.18, z));
  }
  // 바닥 배관: 연료 탱크 → 본부
  root.add(mesh(cyl(0.28, 9, 8).rotateZ(Math.PI / 2), m.steel, -12, 0.75, -2));
  for (let i = 0; i < 4; i++) root.add(mesh(box(0.4, 0.6, 0.6), m.dark, -15.5 + i * 2.4, 0.6, -2));
  // 본부 위 작은 접시·안테나
  root.add(mesh(new THREE.SphereGeometry(0.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3), hullM, -9, 10.3, -5).rotateZ(0.6));
  root.add(mesh(cyl(0.05, 3, 4), m.steel, -5.2, 11.2, -7.5));

  // 레이더 접시
  const radar = new THREE.Group(); radar.position.set(-17, 0.4, 7); root.add(radar);
  radar.add(mesh(top(chamfer(3.2, 3.2, 0.6), 1.6), m.dark));
  radar.add(mesh(cyl(0.3, 2.6, 8), m.steel, 0, 2.9, 0));
  const dish = mesh(new THREE.SphereGeometry(2.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), hullM, 0, 4.6, 0);
  dish.rotation.z = 0.7; (dish.material as THREE.Material).side = THREE.DoubleSide; radar.add(dish);
  radar.add(lit(new THREE.SphereGeometry(0.18, 8, 6), m.light, 0.9, 5.4, 0));

  // 연료 탱크 줄
  for (let i = 0; i < 3; i++) {
    root.add(mesh(new THREE.CapsuleGeometry(1.2, 2.6, 4, 12), hullM, -17 + i * 2.8, 2.1, -2));
    root.add(lit(new THREE.TorusGeometry(1.22, 0.05, 6, 16).rotateX(Math.PI / 2), m.warn, -17 + i * 2.8, 2.4, -2));
  }

  // 착륙장
  const pad = new THREE.Group(); pad.position.set(2, 0.4, 10); root.add(pad);
  pad.add(mesh(new THREE.CylinderGeometry(6.6, 7.0, 0.4, 8), m.dark, 0, 0.2, 0));
  pad.add(lit(new THREE.TorusGeometry(5.6, 0.12, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), m.warn, 0, 0.45, 0));
  for (const r of [0, Math.PI / 2]) pad.add(lit(box(6, 0.04, 0.4).rotateY(r), m.warn, 0, 0.44, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pad.add(lit(new THREE.SphereGeometry(0.18, 6, 4), m.light, Math.cos(a) * 6.7, 0.5, Math.sin(a) * 6.7)); }

  // 굵은 방벽: 기둥(빛 머리) 사이에 두꺼운 판
  const wall = (x0: number, z0: number, x1: number, z1: number, gap?: [number, number]) => {
    const len = Math.hypot(x1 - x0, z1 - z0); const n = Math.round(len / 4.2); const a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) {
      const t = i / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (gap && Math.hypot(x - gap[0], z - gap[1]) < 5.5) continue;
      const p = mesh(top(chamfer(1.2, 1.2, 0.3), 3.2), m.dark, x, 0.3, z); root.add(p);
      root.add(lit(box(0.7, 0.14, 0.7), m.light, x, 3.6, z));
      if (i < n) {
        const mx = x + (x1 - x0) / n / 2, mz = z + (z1 - z0) / n / 2;
        if (gap && Math.hypot(mx - gap[0], mz - gap[1]) < 5.5) continue;
        const w = mesh(side([[-1.6, 0], [1.6, 0], [1.6, 2.2], [1.2, 2.6], [-1.2, 2.6], [-1.6, 2.2]], 0.8), hullM, mx, 0.3, mz); w.rotation.y = a; root.add(w);
      }
    }
  };
  wall(-21, -17, 21, -17); wall(-21, 17, 21, 17); wall(-21, -17, -21, 17); wall(21, -17, 21, 17, [21, 4]);
  dressKit(root, 26);
  return { root };
}

/* ═════════════ 2.14: 보병 · 드론 · 수송선 · 군체 ═════════════ */

/** 걸음 자세 장 수 (보병·군체 다리) */
export const WALK_FRAMES = 8;
/** 4.66 공격 자세: 모델에 ph = ATTACK_POSE + 단계(0·⅓·⅔)로 넘긴다 (knightModel 의 ATTACK_UNITS) */
export const ATTACK_POSE = 3;
/** 4.67 영웅 공격 단계 수 (ATTACK_POSE + i/ATTACK_STEPS) · 서 있을 때 숨쉬기 자세 (IDLE_POSE + i/IDLE_STEPS) */
export const ATTACK_STEPS = 6;
export const IDLE_POSE = 5;
export const IDLE_STEPS = 6;
/** 4.78.1 유성락 자세 (DIVE_POSE + i/DIVE_STEPS): 0 솟구침 · 1 창끝을 아래로 내리꽂기 · 2 착지 웅크림 · 3 일어서기 */
export const DIVE_POSE = 8;
export const DIVE_STEPS = 4;
/**
 * 4.67 공격 한 번의 흐름 (atk 0~1 → 단계별 값)
 * sw: 휘두름 위치 (-1 뒤로 감음 → 0 한가운데 → 1 끝까지 휘두름)
 * arc: 궤적 빛 세기 0~1 · rest: 제자리로 돌아간 정도 0~1 · lunge: 앞으로 내딛는 정도 0~1
 */
export function swingAt(atk: number): { sw: number; arc: number; rest: number; lunge: number } {
  const i = Math.min(ATTACK_STEPS - 1, Math.max(0, Math.round(atk * ATTACK_STEPS)));
  return ([
    { sw: -1, arc: 0, rest: 0, lunge: 0.2 },      // 준비: 뒤로 크게 감는다
    { sw: 0.05, arc: 0.7, rest: 0, lunge: 0.8 },  // 휘두르는 중
    { sw: 0.75, arc: 1, rest: 0, lunge: 1 },      // 맞는 순간: 가장 밝은 궤적
    { sw: 1, arc: 0.55, rest: 0, lunge: 0.8 },    // 끝까지 이어 휘두름
    { sw: 1, arc: 0.15, rest: 0.45, lunge: 0.4 }, // 거두기
    { sw: 1, arc: 0, rest: 0.8, lunge: 0.1 },     // 거의 제자리
  ] as const)[i];
}
/** 4.67 숨쉬기 위상 (IDLE_POSE 자세면 0~2π, 아니면 -1) */
export const idlePhase = (ph: number) => (ph >= IDLE_POSE && ph < DIVE_POSE ? (ph - IDLE_POSE) * Math.PI * 2 : -1);
/** 4.78.1 유성락 단계 (DIVE_POSE 자세면 0~3, 아니면 -1) */
export const diveStep = (ph: number) => (ph >= DIVE_POSE ? Math.round((ph - DIVE_POSE) * DIVE_STEPS) : -1);

/** 두 점 사이를 잇는 원기둥(관절 다리). r1: a 쪽, r2: b 쪽 굵기 */
function limb(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, mat: THREE.Material, seg = 6): void {
  // 4.32: 각진 다리가 두드러져 둘레를 두 배로 (최소 12각). 관절 공도 둥글게
  seg = Math.max(12, seg * 2);
  const d = new THREE.Vector3().subVectors(b, a);
  const m = mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.add(m);
  const j = mesh(new THREE.SphereGeometry(Math.max(r1, r2) * 1.05, seg, 8), mat); j.position.copy(a); g.add(j); // 관절
}

/** 장갑 보병 (키 약 2m, 앞=+x). ph: 걸음 위상 0~1, 멈춤 자세는 -1 */
export function buildSoldier(ph = -1): THREE.Group {
  const m = mats();
  const g = new THREE.Group();
  const walk = ph >= 0;
  const w = walk ? ph * Math.PI * 2 : 0;
  const body = new THREE.Group(); body.position.y = walk ? Math.abs(Math.cos(w)) * 0.06 - 0.03 : 0; g.add(body);
  for (const s of [-1, 1]) {
    const sw = walk ? Math.sin(w) * 0.55 * s : 0;                     // 다리 앞뒤 흔들기
    const lift = walk ? Math.max(0, Math.cos(w + (s > 0 ? 0 : Math.PI))) : 0; // 뒤로 간 다리는 무릎을 굽힌다
    const hip = new THREE.Group(); hip.position.set(0, 1.0, s * 0.17); hip.rotation.z = sw; body.add(hip);
    hip.add(mesh(box(0.28, 0.42, 0.26), m.body, 0, -0.22, 0));                       // 허벅지 장갑
    const knee = new THREE.Group(); knee.position.y = -0.48; knee.rotation.z = -lift * 0.9; hip.add(knee);
    knee.add(mesh(box(0.26, 0.48, 0.24), m.dark, 0.02, -0.2, 0));                    // 정강이
    knee.add(mesh(box(0.34, 0.14, 0.26), m.dark, 0.08, -0.45, 0));                   // 발
    knee.add(mesh(box(0.08, 0.14, 0.2), m.steel, 0.15, -0.02, 0));                   // 무릎 보호대
    body.add(mesh(top(chamfer(0.5, 0.42, 0.1), 0.28), m.body, 0, 1.52, s * 0.42));   // 어깨 장갑
    const sh = new THREE.Group(); sh.position.set(0.05, 1.45, s * 0.4); sh.rotation.z = -sw * 0.35; body.add(sh);
    sh.add(mesh(box(0.2, 0.5, 0.2), m.dark, 0.05, -0.25, 0));                        // 팔
  }
  body.add(mesh(box(0.42, 0.22, 0.5), m.dark, 0, 1.05, 0));                           // 허리
  body.add(mesh(top(chamfer(0.56, 0.62, 0.12), 0.5), m.body, 0.02, 1.15, 0));         // 가슴판
  body.add(mesh(box(0.42, 0.62, 0.5), m.dark, -0.4, 1.35, 0));                        // 등짐
  body.add(lit(box(0.05, 0.4, 0.06), m.light, -0.62, 1.35, 0.12));
  body.add(lit(box(0.05, 0.4, 0.06), m.light, -0.62, 1.35, -0.12));
  body.add(mesh(new THREE.SphereGeometry(0.2, 10, 8).scale(1.1, 0.95, 1), m.body, 0.02, 1.85, 0)); // 투구
  body.add(lit(box(0.08, 0.07, 0.26), m.light, 0.22, 1.86, 0));                       // 바이저
  body.add(mesh(box(1.05, 0.14, 0.12), m.steel, 0.45, 1.2, 0.3));                     // 소총
  body.add(mesh(box(0.3, 0.22, 0.12), m.dark, 0.15, 1.12, 0.3));
  return g;
}

/** 4발 덕트 드론: 각진 몸통 + 날개 고리 + 앞 눈 */
export function buildDrone(): THREE.Group {
  const m = mats();
  const g = new THREE.Group();
  g.add(mesh(top([[-0.7, -0.4], [0.5, -0.45], [0.9, 0], [0.5, 0.45], [-0.7, 0.4]], 0.35), m.body, 0, -0.15, 0));
  g.add(mesh(top(chamfer(0.8, 0.5, 0.15), 0.15), m.dark, -0.1, 0.22, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * 1.05, z = Math.sin(a) * 1.05;
    g.add(mesh(box(0.9, 0.1, 0.14), m.dark, x / 2, 0.02, z / 2).rotateY(-a));
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 14).rotateX(Math.PI / 2), m.dark, x, 0.05, z));
    g.add(lit(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2), m.light, x, 0.0, z));
  }
  g.add(lit(new THREE.SphereGeometry(0.12, 8, 6), m.light, 0.85, 0.02, 0));
  g.add(mesh(box(0.4, 0.18, 0.18), m.steel, 0.55, -0.3, 0));                         // 아래 기관총
  return g;
}

/** 강습 수송선: 각진 동체 + 양옆 덕트 엔진 + 꼬리 날개 */
export function buildDropship(): THREE.Group {
  const m = mats();
  const g = new THREE.Group();
  g.add(mesh(side([[-5.2, 0.4], [3.4, 0.4], [6.0, 1.2], [4.2, 2.5], [-4.6, 2.7], [-5.8, 1.6]], 3.2, 0.12), m.body));
  g.add(mesh(side([[3.3, 1.7], [5.3, 1.35], [4.1, 2.35], [3.0, 2.45]], 2.0), m.glass));
  g.add(mesh(top(chamfer(6.5, 2.4, 0.6), 0.35), m.dark, -0.6, 2.7, 0));
  seams(m, -0.6, 3.1, 0, 5.4, 1.2, 2, g);
  vents(m, -4.0, 3.1, 4, 0.2, g);
  for (const s of [-1, 1]) {
    g.add(mesh(top([[-2.6, 0], [1.4, 0], [0.4, 3.0], [-2.9, 3.2]], 0.3).scale(1, 1, s), m.body, -0.6, 1.6, s * 1.5));
    const eng = new THREE.Group(); eng.position.set(-1.0, 1.7, s * 4.4); g.add(eng);
    eng.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 14, 1, true), m.dark));
    eng.add(mesh(new THREE.TorusGeometry(1.0, 0.16, 6, 16).rotateX(Math.PI / 2), m.steel, 0, 0.5, 0));
    eng.add(lit(new THREE.CircleGeometry(0.85, 16).rotateX(Math.PI / 2), m.light, 0, -0.3, 0));
    g.add(lit(new THREE.SphereGeometry(0.12, 6, 4), glowMat(s > 0 ? 0x5dff9a : 0xff4a3a, 4), -0.8, 1.95, s * 5.45));
    g.add(mesh(top(chamfer(1.4, 0.3, 0.1), 1.4), m.dark, -5.0, 2.4, s * 0.8).rotateX(s * 0.3)); // 꼬리 날개
    g.add(lit(box(7.0, 0.07, 0.05), m.light, -0.8, 1.35, s * 1.62));
    g.add(mesh(cyl(0.12, 1.4, 8).rotateZ(Math.PI / 2), m.steel, 4.4, 0.6, s * 0.9));      // 기수 기관포
  }
  return g;
}

/* ───────────── 군체 생물 ───────────── */
/** 갑각: 윤이 나는 어두운 껍질 */
// 3.41: 덜 번들거리게(거칠기 0.32→0.55), 정점 색으로 명암·마디 줄무늬 (shadeChitin)
const chitin = (hex: number) => Object.assign(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.06, vertexColors: true }), { userData: { chitin: true } });

/**
 * 갑각 명암 (3.41): 등은 밝고 배·다리 끝은 어둡게, 몸 길이를 따라 마디 줄무늬.
 * 한 가지 색으로 칠한 플라스틱 같은 느낌을 없앤다. 정점 색이라 구운 뒤에도 그대로 남는다.
 */
export function shadeChitin(g: THREE.Object3D): void {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  const h = Math.max(0.01, box.max.y - box.min.y);
  const v = new THREE.Vector3();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || !m.material.userData.chitin) return;
    const geo = m.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const t = Math.min(1, Math.max(0, (v.y - box.min.y) / h));
      const shade = 0.35 + 1.05 * Math.pow(t, 1.2);                 // 배 0.35 → 등 1.4
      const band = 0.62 + 0.38 * (Math.sin(v.x * 9) > 0 ? 1 : 0);  // 마디 줄무늬 (위에서 보이는 등에 마디가 드러나게)
      const k = shade * band;
      col.set([k, k * 0.97, k * 0.95], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
}
/**
 * 기원·사령관 전용 모델 명암 (3.42): 한 가지 색 덩어리 대신
 *  - 아래는 어둡고 위는 밝은 높이 명암
 *  - 각진 면(flatShading: 결정·고철)은 면마다 밝기를 조금씩 달리해 반짝이는 면이 생긴다
 * 빛나는 부품(강한 발광)·바닥 빛(반투명)·갑각(제 줄무늬가 있음)은 건드리지 않는다.
 */
export function shadeModel(g: THREE.Object3D): void {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  const h = Math.max(0.01, box.max.y - box.min.y);
  const v = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || mat.userData.chitin || mat.transparent) return;
    if (mat.emissiveIntensity > 1 && mat.emissive.getHex() !== 0) return;
    const facet = !!mat.flatShading;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let f = 0; f < pos.count; f += 3) {
      let jitter = 1, up = 0;
      if (facet) {
        a.fromBufferAttribute(pos, f).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(pos, f + 1).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(pos, f + 2).applyMatrix4(m.matrixWorld);
        n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
        // 면마다 고정된 무작위 밝기 (같은 모델은 늘 같은 무늬)
        const s = Math.sin((a.x + b.y * 1.7 + c.z * 2.3) * 12.9898 + f * 0.618) * 43758.5453;
        jitter = 0.6 + 0.75 * (s - Math.floor(s));
        up = Math.max(0, n.y) * 0.35;                // 위를 향한 면은 하늘빛을 받아 밝게
      }
      for (let k = 0; k < 3 && f + k < pos.count; k++) {
        v.fromBufferAttribute(pos, f + k).applyMatrix4(m.matrixWorld);
        const t = Math.min(1, Math.max(0, (v.y - box.min.y) / h));
        const shade = (0.45 + 0.8 * t) * jitter + up;  // 바닥 0.45 → 꼭대기 1.25
        col.set([shade, shade, shade * 1.02], (f + k) * 3);
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    m.geometry = geo;
    mat.vertexColors = true;
    mat.needsUpdate = true;
  });
}
/** 표면을 살짝 울퉁불퉁하게 (생물 느낌) */
function bumpy(g: THREE.BufferGeometry, amp: number, f: number, seed = 0): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * f + seed) * Math.cos(v.y * f * 1.3 - seed) * Math.sin(v.z * f * 0.9 + seed * 2);
    v.multiplyScalar(1 + n * amp); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
const sacGlow = () => glowMat(0xff7a2c, 2.8);

/** 진드기: 마디진 배 + 가시 등판 + 빛나는 독주머니 + 낫 다리 */
export function buildMite(ph = -1): THREE.Group {
  const shell = chitin(0x3a2620), belly = chitin(0x5a3a2c), sac = sacGlow();
  const g = new THREE.Group();
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 14, 10).scale(0.75, 0.32, 0.5), 0.15, 5, 1), shell, -0.35, 0.6, 0));   // 배
  g.add(mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.42, 0.3, 0.36), shell, 0.35, 0.62, 0));                        // 가슴
  g.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.26, 0.22, 0.26), belly, 0.78, 0.56, 0));                      // 머리
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.08, 0.38, 5).rotateZ(0.5), shell, -0.7 + i * 0.32, 0.92 - i * 0.02, 0)); // 등 가시
  g.add(lit(new THREE.SphereGeometry(1, 10, 8).scale(0.3, 0.16, 0.24), sac, -0.55, 0.78, 0));                         // 독주머니
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.5, 4).rotateZ(-Math.PI / 2 - 0.3), shell, 1.05, 0.48, s * 0.12));       // 턱
    g.add(lit(new THREE.SphereGeometry(0.05, 6, 4), sac, 0.92, 0.66, s * 0.12));                                     // 눈
    for (let i = 0; i < 3; i++) {
      const hx = 0.05 + i * 0.25, fx = -0.45 + i * 0.6;
      const [dx, up] = gait(ph, i, s, 0.22, 0.18);
      const hip = new THREE.Vector3(hx, 0.6, s * 0.28), foot = new THREE.Vector3(fx + dx, up, s * 0.95);
      const knee = hip.clone().lerp(foot, 0.45).add(new THREE.Vector3(0, 0.42, s * 0.05));
      limb(g, hip, knee, 0.05, 0.045, shell, 5); limb(g, knee, foot, 0.045, 0.012, shell, 5);
    }
  }
  shadeChitin(g);
  return g;
}

/** 곤충식 세발 걸음: 다리마다 앞뒤 이동량·들림 높이 */
function gait(ph: number, i: number, s: number, stride: number, lift: number): [number, number] {
  if (ph < 0) return [0, 0];
  const p = (ph + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5) * Math.PI * 2;
  return [Math.sin(p) * stride, Math.max(0, Math.cos(p)) * lift];
}

/** 분쇄종: 머리에 큰 뿔 방패, 등에 겹친 갑판, 갈라진 틈에서 주황 빛 */
export function buildCrusher(ph = -1): THREE.Group {
  const shell = chitin(0x33221c), under = chitin(0x56372a), sac = sacGlow();
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 1.7 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.12 : 0); g.add(body);
  body.add(mesh(bumpy(new THREE.SphereGeometry(1, 24, 16).scale(2.9, 1.1, 1.9), 0.08, 2.2, 2), under, -0.5, 0, 0));
  for (let i = 0; i < 6; i++) {
    body.add(mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.5, 2.0 - i * 0.12), shell, -3.0 + i * 0.85, 0.55 + Math.sin((i / 5) * Math.PI) * 0.35, 0)); // 등 갑판
    body.add(lit(box(0.08, 0.06, 2.6 - i * 0.2), sac, -2.6 + i * 0.85, 0.78 + Math.sin((i / 5) * Math.PI) * 0.35, 0)); // 갑판 틈 빛
  }
  body.add(mesh(bumpy(new THREE.SphereGeometry(1, 18, 12).scale(1.5, 1.0, 1.6), 0.1, 3, 7), shell, 2.2, 0.1, 0));       // 머리
  body.add(mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.6, 1.6, 2.2).rotateZ(-1.2), shell, 3.0, 0.6, 0)); // 뿔 방패
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.ConeGeometry(0.28, 2.0, 7).rotateZ(-Math.PI / 2 + 0.25), shell, 3.9, -0.2, s * 0.7).rotateY(s * 0.3)); // 엄니
    body.add(lit(new THREE.SphereGeometry(0.14, 8, 6), sac, 3.2, 0.5, s * 0.75));
    body.add(mesh(new THREE.ConeGeometry(0.2, 1.2, 6), shell, 2.6, 1.6, s * 0.9).rotateX(s * -0.5));               // 머리 가시
    for (let i = 0; i < 3; i++) {
      const hx = -1.8 + i * 1.6;
      const [dx, up] = gait(ph, i, s, 0.7, 0.5);
      const hip = new THREE.Vector3(hx, 1.5, s * 1.4), foot = new THREE.Vector3(hx * 1.15 + dx, up, s * 3.1);
      const knee = hip.clone().lerp(foot, 0.4).add(new THREE.Vector3(0, 1.3, s * 0.4));
      limb(g, hip, knee, 0.3, 0.22, shell, 7); limb(g, knee, foot, 0.22, 0.05, shell, 7);
      g.add(lit(new THREE.SphereGeometry(0.1, 6, 4), sac, knee.x, knee.y + 0.18, knee.z)); // 무릎 마디 빛
    }
  }
  shadeChitin(g);
  return g;
}

/** 망령: 박쥐형 막날개(빛나는 핏줄) + 긴 꼬리침 */
export function buildWraith(): THREE.Group {
  const shell = chitin(0x2e2230), sac = glowMat(0xb46cff, 3);
  const wingM = new THREE.MeshStandardMaterial({ color: 0x2a1e26, roughness: 0.55, side: THREE.DoubleSide });
  const g = new THREE.Group();
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 16, 12).scale(1.7, 0.45, 0.7), 0.12, 3, 3), shell));
  g.add(mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.6, 0.4, 0.5), shell, 1.6, 0.05, 0));
  g.add(lit(new THREE.SphereGeometry(0.13, 8, 6), sac, 2.05, 0.15, 0));
  g.add(mesh(new THREE.ConeGeometry(0.22, 3.0, 6).rotateZ(Math.PI / 2), shell, -2.8, 0, 0));
  g.add(mesh(new THREE.ConeGeometry(0.12, 0.8, 5).rotateZ(-Math.PI / 2 - 0.6), shell, -4.2, 0.2, 0));
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0.6, 0); sh.quadraticCurveTo(1.6, 2.6, 0.4, 5.4);
    sh.quadraticCurveTo(-0.3, 4.4, -1.1, 4.6); sh.quadraticCurveTo(-1.2, 3.2, -2.0, 3.1); sh.quadraticCurveTo(-1.8, 1.8, -2.5, 1.4); sh.quadraticCurveTo(-1.6, 0.6, -1.8, 0); sh.lineTo(0.6, 0);
    const wg = new THREE.ShapeGeometry(sh); wg.rotateX(Math.PI / 2); if (s < 0) wg.scale(1, 1, -1);
    wg.computeVertexNormals(); // 뒤집은 쪽도 면 방향을 다시 맞춘다 (한쪽 날개만 어둡던 문제)
    const w = mesh(wg, wingM, 0.2, 0.1, s * 0.5); w.rotation.x = s * -0.15; g.add(w);
    for (const [a, l] of [[0.07, 5.0], [-0.23, 4.3], [-0.57, 3.4], [-1.0, 2.5]] as const) {        // 날개 핏줄 (손가락 끝까지)
      const v = lit(box(l, 0.04, 0.07), sac, 0, 0, 0); v.geometry.translate(l / 2, 0, 0);
      v.position.set(0, 0.03, 0); v.rotation.y = -s * (Math.PI / 2 - a); w.add(v);
    }
  }
  shadeChitin(g);
  return g;
}

/** 3.32: 사령관 전용 병력 모델(commanderModels.ts)이 같은 재료를 쓴다 */
export { mesh, lit, limb, gait, chitin, bumpy, glowMat };
