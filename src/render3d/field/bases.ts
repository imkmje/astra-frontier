/**
 * 기원마다 다른 본기지 (5.139.0). 전에는 어느 사령관이든 강철 기원의 군사 기지였다.
 * 크기와 자리(본부는 왼쪽 뒤, 마당은 앞, 문은 오른쪽)는 frontierModels.buildBase 와 같게 두고, 모양과 재료만 기원을 따른다.
 * live 는 움직이는 조각이라 정적 합치기에서 뺀다. 앞이 +x, 위가 +y, 바닥판은 42×34.
 */
import * as THREE from 'three';
import type { Origin } from '../../engine/types';
import { ORIGIN_MATS } from '../defenseModels';
import { lit, mesh } from '../frontierModels';
import { gateRing, phaseColumn } from '../originModels';
import { coil, jar, sailCloth, stormMats } from '../stormKit';
import { stoneMats } from '../stoneKit';
import { drop, farVessel, lathe, shard, waterMats } from '../waterKit';
import { fieldRng } from './shared';

export interface BaseKit { root: THREE.Group; live?: THREE.Group; pose?(t: number): void }

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
const hoop = (r: number, t: number, n = 32, m = 6) => new THREE.TorusGeometry(r, t, m, n).rotateX(Math.PI / 2);
const std = (color: number, roughness: number, metalness = 0, flatShading = false) => new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading });
type Mat = THREE.Material;
/** 넓은 면의 빛: 번져서 형태를 지우지 않을 만큼만 */
const ember = (color: number, k: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.45 });

/** 끝이 가늘어지는 줄기. 멀리서 보는 건물이라 마디 공 없이 가볍게 */
function limb(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, mat: Mat, seg = 6): void {
  const d = b.clone().sub(a), o = mesh(cyl(r2, r1, d.length(), seg + 2), mat);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o);
}
/** 위에서 본 모양을 판으로. 윗면이 y */
function plate(pts: Array<[number, number]>, y: number, h: number, bevel = 0.25): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y - h - bevel, 0);
}
const oct = (w: number, d: number, c: number): Array<[number, number]> => { const x = w / 2, z = d / 2; return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]]; };
/** 가장자리가 고르지 않은 둥근 네모 */
function blob(w: number, d: number, r: () => number, rough: number, n = 40): Array<[number, number]> {
  const a = r() * 9;
  return Array.from({ length: n }, (_, i) => { const q = (i / n) * TAU, c = Math.cos(q), s = Math.sin(q), k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25) * (1 + rough * (Math.sin(q * 5 + a) + 0.6 * Math.sin(q * 9 + a * 2))); return [c * k * w / 2, s * k * d / 2] as [number, number]; });
}
/** 옆모습을 폭만큼 민 지붕·벽. 길이는 x, 폭은 z */
const prism = (pts: Array<[number, number]>, len: number) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
/** 문(오른쪽 z=4 둘레)을 비우고 둘레를 따라 부른다. a 는 벽이 놓이는 방향 */
function around(step: number, f: (x: number, z: number, a: number, i: number) => void, w = 20.6, d = 16.6): void {
  let i = 0;
  const run = (x0: number, z0: number, x1: number, z1: number) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / step), a = Math.atan2(-(z1 - z0), x1 - x0); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (x > w - 1 && Math.abs(z - 4) < 4.4) continue; f(x, z, a, i++); } };
  run(-w, -d, w, -d); run(w, -d, w, d); run(w, d, -w, d); run(-w, d, -w, -d);
}
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const add = (p: THREE.Object3D, x: number, y: number, z: number, ry = 0): THREE.Group => { const g = at(new THREE.Group(), x, y, z, ry); p.add(g); return g; };

/* ═════════ 공생: 살아 있는 나무 요새 ═════════ */
function bioBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.bio(), r = fieldRng(5), soil = std(0x4c4a30, 0.95), cap = std(0x7f9c48, 0.62, 0.02, true), dim = ember(0x86b848, 0.55);
  root.add(mesh(plate(blob(45, 37, r, 0.02), 0.1, 0.5, 0.5), m.bark), mesh(plate(blob(41.5, 33.5, r, 0.02), 0.42, 0.4), soil));
  for (let i = 0; i < 9; i++) root.add(mesh(cyl(1 + r() * 1.6, 1.4 + r() * 1.8, 0.16, 9), m.moss, (r() - 0.5) * 34, 0.44, (r() - 0.5) * 26));
  // 어미 나무: 배부른 줄기, 버팀 뿌리, 층층이 벌어진 갓
  const hq = add(root, -7, 0.3, -5);
  hq.add(mesh(new THREE.LatheGeometry([[6, 0], [5.2, 0.9], [5.4, 2.4], [4.8, 4.2], [3.2, 5.8], [2.4, 7.4], [2.7, 8.6], [0, 9]].map(([x, y]) => new THREE.Vector2(x, y)), 14), m.bark));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, l = 8.2 + (i % 3) * 1.1; limb(hq, V(Math.cos(a) * 3.6, 4.6, Math.sin(a) * 3.6), V(Math.cos(a + 0.18) * l, 0.1, Math.sin(a + 0.18) * l), 0.95, 0.35, i % 2 ? m.bark : m.ochre, 7); }
  for (const [y, w, h, dx, dz] of [[5.6, 6.6, 1.7, 0.5, 0.4], [8.2, 5.2, 1.6, -0.6, -0.3], [10.4, 3.4, 1.4, 0.2, 0.2]] as const) {
    hq.add(mesh(new THREE.SphereGeometry(w, 13, 5, 0, TAU, 0, Math.PI / 2).scale(1, h / w, 1), cap, dx, y, dz));
    hq.add(mesh(cyl(w * 0.99, w * 0.6, 0.6, 13), m.leaf, dx, y - 0.3, dz), lit(hoop(w * 0.86, 0.13, 13), m.acid, dx, y - 0.5, dz));
  }
  for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.75; hq.add(lit(new THREE.SphereGeometry(0.62, 8, 6).scale(1, 1.5, 0.5), m.acid, Math.cos(a) * 5.2, 2.4, Math.sin(a) * 5.2).rotateY(-a + Math.PI / 2)); }
  // 새끼 방 둘: 잎 껍질이 벌어진 고치
  for (const [x, z, s] of [[11.5, -9, 1], [13.5, 11, 0.72]] as const) {
    const g = add(root, x, 0.4, z); g.scale.setScalar(s);
    g.add(lit(new THREE.SphereGeometry(3, 14, 9).scale(1, 0.95, 1), dim, 0, 1.6, 0));
    for (let i = 0; i < 7; i++) { const o = mesh(new THREE.SphereGeometry(3.9, 5, 7, 0, 0.72, 0.28, 1.35), i % 2 ? m.moss : cap); o.rotation.y = (i / 7) * TAU; g.add(o); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; limb(g, V(Math.cos(a) * 3, 1, Math.sin(a) * 3), V(Math.cos(a + 0.3) * 5, 0, Math.sin(a + 0.3) * 5), 0.4, 0.14, m.bark, 4); }
  }
  // 마당 앞: 빛나는 수액 못
  const pool = add(root, 1.5, 0.42, 9);
  pool.add(lit(new THREE.CircleGeometry(4.4, 20).rotateX(-Math.PI / 2), std(0x3c5a24, 0.12, 0.1), 0, 0.12, 0), mesh(hoop(4.7, 0.5, 18), m.bark, 0, 0.05, 0));
  for (let i = 0; i < 6; i++) pool.add(lit(cyl(0.5, 0.6, 0.1, 8), m.acid, Math.cos(i * 1.05) * (1.2 + (i % 3)), 0.16, Math.sin(i * 1.05) * (1.2 + (i % 3))));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; limb(pool, V(Math.cos(a) * 5, 0, Math.sin(a) * 5), V(Math.cos(a) * 4.2, 2, Math.sin(a) * 4.2), 0.24, 0.05, m.bone, 4); }
  for (let i = 0; i < 4; i++) { const g = add(root, -16.5 + (i % 2) * 3.2, 0.4, 7 + i * 2, i); g.add(mesh(new THREE.SphereGeometry(1.3, 9, 7).scale(1, 1.25, 1), m.ochre, 0, 1.2, 0), lit(hoop(1.1, 0.1, 10), m.acid, 0, 2, 0)); }
  // 울타리: 안으로 굽은 뼈 가시와 엮인 뿌리
  around(3, (x, z, a, i) => {
    const g = add(root, x, 0.2, z, a), h = 3.2 + (i % 3) * 0.7;
    limb(g, V(-1.7, 0.4, 0), V(1.7, 0.9, 0.25), 0.62, 0.5, m.bark, 5); limb(g, V(-1.5, 1.4, 0.2), V(1.6, 0.6, -0.2), 0.36, 0.3, m.ochre, 5);
    limb(g, V(0, 0, 0.3), V((i % 2 ? 1 : -1) * 0.4, h, -0.7), 0.5, 0.07, m.bone, 6);
  });
  return { root };
}

/* ═════════ 서리: 눈 쌓인 산장 요새 ═════════ */
function frostBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.frost(), ice = std(0xa9d8f4, 0.14, 0.05, true), wood = std(0x4c4440, 0.9), warm = new THREE.MeshStandardMaterial({ color: 0xffc27a, emissive: 0xffa850, emissiveIntensity: 1.9 });
  // 5.188 눈이 넓게 깔려 밝은 사막에서는 하얗게 타 버리던 것: 눈과 밝은 강철을 한 단계 눌러 지붕과 담의 모양이 보이게 한다
  m.snow.color.multiplyScalar(0.64); m.steel.color.multiplyScalar(0.72); ice.color.multiplyScalar(0.8);
  root.add(mesh(plate(oct(45, 37, 6), 0.1, 0.4), m.dark), mesh(plate(oct(41.5, 33.5, 5), 0.42, 0.4, 0.3), m.snow));
  for (const [w, d, x, z] of [[24, 3, 6, 4], [3, 15, 1, 3]] as const) root.add(mesh(box(w, 0.06, d), m.steel, x, 0.46, z));
  /** 가파른 눈 지붕 집 */
  const lodge = (x: number, z: number, l: number, w: number, h: number, ry: number) => {
    const g = add(root, x, 0.4, z, ry);
    g.add(mesh(box(l, h * 0.42, w * 0.86), wood, 0, h * 0.21, 0), mesh(prism([[-w * 0.62, h * 0.32], [0, h], [w * 0.62, h * 0.32]], l * 1.06), m.steel), mesh(prism([[-w * 0.5, h * 0.52], [0, h * 1.07], [w * 0.5, h * 0.52]], l * 1.12), m.snow));
    for (const s of [-1, 1]) {
      g.add(mesh(box(0.3, h * 1.22, 0.42), wood, s * l * 0.57, h * 0.6, w * 0.24).rotateX(-0.72), mesh(box(0.3, h * 1.22, 0.42), wood, s * l * 0.57, h * 0.6, -w * 0.24).rotateX(0.72));
      g.add(lit(box(0.12, h * 0.26, w * 0.2), warm, s * l * 0.51, h * 0.24, 0));
      for (let i = 0; i < 3; i++) g.add(lit(box(l * 0.12, h * 0.16, 0.12), warm, (i - 1) * l * 0.28, h * 0.22, s * w * 0.44));
    }
    return g;
  };
  // 본채: 강철 망루를 얼음 봉우리가 감싼다
  const hq = add(root, -7.5, 0.4, -5.5);
  hq.add(mesh(cyl(6.4, 7.6, 3, 6), m.steel, 0, 1.5, 0), mesh(cyl(6.7, 6.7, 0.55, 6), m.snow, 0, 3.2, 0), mesh(cyl(3.9, 4.6, 4.4, 6), m.steel, 0, 5.4, 0), mesh(cyl(4.9, 4.4, 0.6, 6), m.dark, 0, 7.7, 0), mesh(cyl(0.1, 5.2, 4.6, 6), m.snow, 0, 10.2, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; hq.add(lit(box(1.7, 0.9, 0.16), warm, Math.sin(a) * 6.15, 1.9, Math.cos(a) * 6.15).rotateY(a), lit(box(1.1, 1.3, 0.16), warm, Math.sin(a) * 3.82, 5.7, Math.cos(a) * 3.82).rotateY(a)); }
  for (const [x, z, h, s, t] of [[-6.4, -3, 9.5, 1.9, 0.12], [-7.6, 0.8, 6, 1.4, 0.3], [-3.8, -6, 7.4, 1.6, -0.1], [-0.4, -7.2, 5, 1.2, -0.05], [-6.8, 4.2, 4, 1, 0.3]] as const) { const c = mesh(cyl(s * 0.75, s, h * 0.7, 6), ice, x, h * 0.3, z), k = mesh(cyl(0.05, s * 0.75, h * 0.4, 6), ice, 0, h * 0.55, 0); c.rotation.z = t; c.rotation.x = -t * 0.5; c.add(k); hq.add(c); }
  lodge(11.5, -9.5, 11, 7.5, 5.6, 0.05); lodge(14, 11.2, 7, 6, 4.4, -0.2);
  // 마당: 화톳불을 둘러싼 돌기둥
  const fire = add(root, 2, 0.42, 10);
  fire.add(mesh(cyl(4.6, 5, 0.3, 12), m.steel, 0, 0.1, 0), mesh(cyl(1.6, 1.2, 1, 8), m.dark, 0, 0.7, 0), lit(cyl(1.3, 1.3, 0.2, 8), warm, 0, 1.2, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; fire.add(mesh(cyl(0.4, 0.6, 2.4 + (i % 2), 5), ice, Math.cos(a) * 4.4, 1.3, Math.sin(a) * 4.4)); }
  const live = add(new THREE.Group(), 2, 2.1, 10), flames = [0, 1, 2, 3].map((i) => { const o = lit(new THREE.ConeGeometry(0.62 - i * 0.09, 1.7, 6), warm, Math.cos(i * 1.6) * 0.45, 0, Math.sin(i * 1.6) * 0.45); live.add(o); return o; });
  for (let i = 0; i < 5; i++) { root.add(mesh(cyl(0.6, 0.6, 3, 8).rotateZ(Math.PI / 2), wood, -15.5, 0.95 + (i > 2 ? 1 : 0), 7.5 + (i % 3) * 1.25 + (i > 2 ? 0.6 : 0))); }
  root.add(mesh(box(3.2, 0.3, 3), m.snow, -15.5, 2.65, 8.7));
  around(4.2, (x, z, a, i) => {
    const g = add(root, x, 0.3, z, a);
    g.add(mesh(box(4, 2.2, 1.1), i % 3 === 1 ? ice : m.steel, 0, 1.1, 0), mesh(box(4.1, 0.45, 1.35), m.snow, 0, 2.35, 0), mesh(cyl(0.05, 0.75, 4.4, 5), ice, -2.1, 2.1, 0));
    if (i % 3 === 0) g.add(lit(box(0.5, 0.5, 0.5), warm, 0, 2.9, 0));
  });
  return { root, live, pose: (t) => flames.forEach((o, i) => { o.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(t * (5 + i) + i * 2)), 1); o.rotation.z = Math.sin(t * 6 + i) * 0.12; }) };
}

/* ═════════ 고철: 주저앉은 화물선을 고쳐 쓰는 장터 ═════════ */
function scrapBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.scrap(), r = fieldRng(9), teal = std(0x3d6a68, 0.75, 0.3), skins: Mat[] = [m.rust, m.tin, m.paint, m.iron, m.orange, teal];
  root.add(mesh(plate(oct(45, 37, 3), 0.1, 0.4), m.iron), mesh(plate(oct(41.5, 33.5, 2.4), 0.36, 0.4), std(0x6a5c4a, 0.95)));
  for (let i = 0; i < 16; i++) root.add(mesh(box(4 + r() * 3, 0.1, 3 + r() * 3), r() < 0.5 ? m.iron : m.rust, (r() - 0.5) * 34, 0.4 + i * 0.004, (r() - 0.5) * 26).rotateY((r() - 0.5) * 0.4));
  // 화물선: 뭉툭한 몸통이 비스듬히 누워 있고, 터진 옆구리에 불빛이 난다
  const ship = add(root, -6, 0.2, -6.5, 0.16); ship.rotation.z = 0.05;
  ship.add(mesh(cyl(4.3, 4.6, 17, 10).rotateZ(Math.PI / 2).scale(1, 0.92, 1), m.tin, 0, 3.4, 0), mesh(cyl(1.7, 4.2, 4.4, 10).rotateZ(-Math.PI / 2).scale(1, 0.92, 1), m.orange, 10.6, 3.3, 0));
  for (const x of [-7.6, -3.4, 0.8, 5]) ship.add(mesh(cyl(4.75, 4.75, 0.7, 10).rotateZ(Math.PI / 2).scale(1, 0.92, 1), m.rust, x, 3.4, 0));
  for (const [z, y] of [[2.4, 2.4], [-2.4, 2.4], [0, 5.2]] as const) { ship.add(mesh(cyl(1.5, 1, 2.6, 10).rotateZ(Math.PI / 2), m.iron, -9.8, y, z), lit(cyl(0.9, 0.9, 0.2, 10).rotateZ(Math.PI / 2), m.lamp, -11.1, y, z)); }
  for (let i = 0; i < 6; i++) ship.add(lit(box(1, 0.75, 0.2), m.lamp, -6 + i * 2.4, 4.3, 4.05));
  ship.add(mesh(box(5.2, 2.6, 4.4), teal, 3, 8.4, 0), mesh(box(5.8, 0.4, 5), m.rust, 3, 9.9, 0), lit(box(4.2, 0.9, 0.2), m.lamp, 3, 8.6, 2.25), lit(box(0.2, 0.9, 3.2), m.lamp, 5.65, 8.6, 0));
  ship.add(mesh(cyl(0.55, 0.65, 5, 8), m.iron, -3.4, 9, -1), mesh(cyl(0.45, 0.55, 3.6, 8), m.rust, -5.2, 8.6, 0.8), mesh(cyl(0.12, 0.12, 6, 5), m.tin, 1.4, 12.6, -1.4));
  // 화물함 더미
  for (const [x, z, a, n] of [[12.5, -10, 0.1, 3], [16.2, -4.6, 1.5, 1], [15, 12, -0.25, 2]] as const) for (let k = 0; k < n; k++) {
    const g = add(root, x + (k % 2) * 0.7, 0.4 + k * 2.55, z, a + k * 0.16), s = skins[(k * 2 + Math.round(x)) % skins.length];
    g.add(mesh(box(7.4, 2.5, 3), s, 0, 1.25, 0)); for (let i = 0; i < 6; i++) g.add(mesh(box(0.2, 2.4, 3.2), m.iron, -3.2 + i * 1.28, 1.25, 0));
    if (k === n - 1) g.add(lit(box(1.6, 0.8, 0.2), m.lamp, 1.4, 1.5, 1.62));
  }
  // 기중기: 노란 뼈대. 팔은 천천히 돈다
  const mast = add(root, 5.5, 0.4, 1.8);
  mast.add(mesh(box(3, 0.7, 3), m.iron, 0, 0.35, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) mast.add(mesh(box(0.3, 9, 0.3), m.paint, sx * 0.8, 5, sz * 0.8));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) mast.add(mesh(box(0.18, 2.1, 0.18), m.paint, s * 0.8, 1.7 + i * 1.45, 0).rotateX(i % 2 ? 0.8 : -0.8));
  const live = add(new THREE.Group(), 5.5, 10, 1.8);
  live.add(mesh(box(2.2, 1.6, 1.8), m.orange, 0, 0.7, 0), mesh(box(11, 0.45, 0.45), m.paint, 5, 1.9, 0.5), mesh(box(11, 0.45, 0.45), m.paint, 5, 1.9, -0.5), mesh(box(1.8, 1.6, 1.8), m.iron, -3, 1.4, 0), mesh(box(3, 0.4, 0.8), m.paint, -1.8, 1.9, 0), mesh(cyl(0.07, 0.07, 5, 5), m.tin, 9, -0.6, 0), mesh(box(1.9, 1.1, 1.9), m.rust, 9, -3.5, 0));
  for (let i = 0; i < 8; i++) live.add(mesh(box(0.15, 0.15, 1.1), m.paint, 1.5 + i * 1.2, 1.9, 0));
  // 마당: 고물 태우는 드럼통과 폐타이어
  for (const [x, z, n] of [[-3, 11, 3], [-5.6, 12.4, 2], [0, 13.4, 1], [18, 1, 0]] as const) for (let k = 0; k < n; k++) root.add(mesh(hoop(0.95, 0.45, 12, 7), m.rub, x + k * 0.1, 0.8 + k * 0.8, z));
  for (const [x, z] of [[-14.5, 8], [-12.6, 9.4], [-15.4, 10.6]] as const) root.add(mesh(cyl(0.9, 0.9, 2, 10), skins[Math.abs(Math.round(x + z)) % 6], x, 1.4, z), lit(cyl(0.72, 0.72, 0.1, 10), m.lamp, x, 2.42, z));
  around(2.6, (x, z, a, i) => { const h = 2.3 + r() * 1.7, g = add(root, x, 0.2, z, a + (r() - 0.5) * 0.14); g.add(mesh(box(2.8, h, 0.35), skins[Math.floor(r() * 6)], 0, h / 2, 0).rotateZ((r() - 0.5) * 0.1)); if (i % 2) g.add(mesh(box(0.35, h + 1, 0.55), m.iron, 1.3, h / 2, 0)); if (i % 5 === 0) g.add(lit(box(0.55, 0.4, 0.5), m.lamp, 1.3, h + 1.2, 0)); });
  return { root, live, pose: (t) => { live.rotation.y = 0.5 + Math.sin(t * 0.16) * 0.7; } };
}

/* ═════════ 위상: 떠 있는 검은 육각 판과 관문 ═════════ */
function phaseBase(root: THREE.Group): BaseKit {
  const m = { ...ORIGIN_MATS.phase(), body: std(0x2c3444, 0.55, 0.3, true) }, slab = std(0x4a5468, 0.6, 0.25), rim = std(0x6d7a92, 0.5, 0.3), r = fieldRng(3);
  // 육각 판을 이어 붙인 바닥: 판마다 높이가 조금씩 다르고 틈에서 빛이 샌다
  root.add(mesh(plate(oct(45, 37, 4), 0.12, 0.4), slab), lit(plate(oct(41, 33, 3), 0.2, 0.05, 0.02), m.seam));
  for (let q = -4; q <= 4; q++) for (let k = -3; k <= 3; k++) { const x = q * 4.9, z = k * 5.66 + (q & 1 ? 2.83 : 0); if (Math.abs(x) > 20 || Math.abs(z) > 15.6) continue; root.add(mesh(cyl(3.1, 3.2, 0.5, 6).rotateY(Math.PI / 6), (q * 3 + k * 5) % 4 === 0 ? rim : slab, x, 0.22 + r() * 0.22, z)); }
  const hq = add(root, -7, 0.4, -5.5);
  hq.add(mesh(cyl(6.6, 7.4, 1.2, 6), rim, 0, 0.6, 0), lit(hoop(6.7, 0.12, 6), m.seam, 0, 1.25, 0), mesh(cyl(4.8, 5.8, 1.1, 6), slab, 0, 1.8, 0));
  phaseColumn(hq, m, [[3.6, 3.9], [3.7, 3.3], [3, 2.3], [2, 0.3]], 2.6, 11, 0.55, false);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const c = add(hq, Math.cos(a) * 6.3, 1.2, Math.sin(a) * 6.3, -a); c.add(mesh(cyl(0.5, 0.95, 3.4 + (i % 2) * 1.6, 6), m.body, 0, 1.8, 0), lit(box(0.12, 2, 0.4), m.seam, 0.86, 1.8, 0)); }
  // 관문: 앞마당에 선 큰 고리
  const gate = add(root, 3.5, 0.4, 9.2, 0.5);
  gate.add(mesh(cyl(4.4, 5, 0.6, 6), rim, 0, 0.3, 0), lit(hoop(4.3, 0.1, 6), m.seam, 0, 0.65, 0)); 
  for (const [x, z, h] of [[12, -9.5, 6.4], [16.4, -5.6, 4.2], [8, -12.2, 4.6], [15, 11.6, 5.2], [-15.5, 9.5, 4.8]] as const) { const g = add(root, x, 0.5, z); g.add(mesh(cyl(2, 2.3, 0.5, 6), rim, 0, 0.2, 0)); phaseColumn(g, m, [[1.45, 1.55], [1.5, 1.2], [1.05, 0.2]], 0.6, h, 0.25, false); }
  const live = new THREE.Group();
  const ring = gateRing(m, 3.6, 8); ring.position.set(3.5, 5, 9.2); ring.rotation.y = 0.5; live.add(ring);
  const shards = Array.from({ length: 7 }, (_, i) => { const o = mesh(new THREE.OctahedronGeometry(0.7 + (i % 3) * 0.25).scale(0.7, 1.5, 0.7), i % 2 ? m.body : m.seam); live.add(o); return o; });
  around(3.9, (x, z, a, i) => { const g = add(root, x, 0.3, z, a), y = 0.5 + (i % 2) * 0.45; g.add(mesh(box(3.3, 2.1, 0.7), m.body, 0, y + 1.05, 0), lit(box(3.3, 0.1, 0.74), m.seam, 0, y + 1.6, 0), mesh(box(3, 0.4, 1), slab, 0, 0.2, 0)); if (i % 4 === 0) g.add(lit(new THREE.OctahedronGeometry(0.42), m.star, 0, y + 3, 0)); });
  return { root, live, pose: (t) => { ring.rotation.z = t * 0.25; shards.forEach((o, i) => { const a = t * 0.22 + (i / 7) * TAU; o.position.set(-7 + Math.cos(a) * 6.2, 9 + Math.sin(t * 0.8 + i * 2) * 0.7, -5.5 + Math.sin(a) * 6.2); o.rotation.y = t + i; }); } };
}

/* ═════════ 잔향: 종탑이 선 옛 예배당 ═════════ */
function echoBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.echo(), r = fieldRng(13), pave = std(0x746f88, 0.9, 0.05, true), roof = std(0x4c4668, 0.55, 0.35, true);
  root.add(mesh(plate(oct(45, 37, 4), 0.1, 0.4), m.dusk), mesh(plate(oct(41.5, 33.5, 3), 0.36, 0.4), std(0x3e3b4c, 0.95)));
  for (let x = -18; x <= 18; x += 4) for (let z = -14; z <= 14; z += 4) if (r() < 0.86) root.add(mesh(box(3.7, 0.2, 3.7), pave, x + (r() - 0.5) * 0.2, 0.36 + r() * 0.1, z).rotateY((r() - 0.5) * 0.07));
  // 종탑: 네 기둥 사이에 큰 종
  const hq = add(root, -7.5, 0.4, -5.5);
  hq.add(mesh(box(12, 1, 11), m.stone, 0, 0.5, 0), mesh(box(9.4, 3.8, 8.6), pave, 0, 2.8, 0), mesh(box(10.2, 0.6, 9.4), m.dusk, 0, 4.9, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { hq.add(mesh(box(1.5, 6.4, 1.5), m.stone, sx * 3.3, 8.2, sz * 3), mesh(cyl(0.05, 0.95, 3.2, 4).rotateY(Math.PI / 4), roof, sx * 4.4, 6.8, sz * 4), mesh(box(1.3, 5.6, 1.3), m.stone, sx * 4.9, 2.6, sz * 4.5)); }
  hq.add(mesh(box(8.6, 0.8, 8), m.dusk, 0, 11.6, 0), mesh(cyl(0.12, 5.6, 5.4, 4).rotateY(Math.PI / 4), roof, 0, 14.6, 0), lit(new THREE.OctahedronGeometry(0.5).scale(1, 1.6, 1), m.bright, 0, 17.8, 0));
  for (const [x, z, a] of [[0, 4.36, 0], [4.76, 0, Math.PI / 2], [-4.76, 0, Math.PI / 2]] as const) for (const k of [-1, 0, 1]) { const g = add(hq, x + (a ? 0 : k * 2.6), 2.9, z + (a ? k * 2.4 : 0), a); g.add(lit(box(1, 2, 0.12), m.pale), lit(cyl(0.5, 0.5, 0.12, 12).rotateX(Math.PI / 2), m.pale, 0, 1, 0)); }
  /** 뾰족지붕 사당 */
  const shrine = (x: number, z: number, l: number, w: number, h: number, ry: number) => { const g = add(root, x, 0.4, z, ry); g.add(mesh(box(l, h * 0.5, w), pave, 0, h * 0.25, 0), mesh(prism([[-w * 0.6, h * 0.48], [0, h], [w * 0.6, h * 0.48]], l * 1.08), roof)); for (const s of [-1, 1]) { g.add(lit(box(0.12, h * 0.3, w * 0.24), m.pale, s * l * 0.505, h * 0.22, 0), mesh(cyl(0.05, 0.5, 1.8, 4), m.stone, s * l * 0.5, h + 0.5, 0)); for (let i = 0; i < 3; i++) g.add(mesh(box(0.6, h * 0.5, 0.7), m.stone, (i - 1) * l * 0.36, h * 0.25, s * w * 0.54)); } };
  shrine(11.5, -9.5, 10, 6.6, 6, 0.03); shrine(14.5, 11.5, 6.4, 5, 4.6, -0.15);
  // 마당: 부서진 아치가 둘러선 물거울
  const ring = add(root, 2, 0.45, 9.5);
  ring.add(mesh(cyl(5, 5.4, 0.4, 16), m.stone, 0, 0.1, 0), lit(new THREE.CircleGeometry(3.7, 24).rotateX(-Math.PI / 2), std(0x2a2648, 0.08, 0.4), 0, 0.33, 0), lit(hoop(3.8, 0.1), m.bright, 0, 0.36, 0), lit(hoop(2.2, 0.05), m.pale, 0, 0.36, 0));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2, h = [4.2, 2.2, 3.4, 1.5, 4, 2.8, 1.9][i]; ring.add(mesh(cyl(0.42, 0.52, h, 7), m.stone, Math.cos(a) * 4.7, h / 2, Math.sin(a) * 4.7)); }
  for (let i = 0; i < 8; i++) { const h = 1.2 + r() * 0.8; const s = mesh(box(1.1, h, 0.34), m.stone, -17.4 + (i % 4) * 2.1, 0.4 + h / 2, 7.6 + Math.floor(i / 4) * 3.4); s.rotation.z = (r() - 0.5) * 0.2; root.add(s); }
  around(3.4, (x, z, a, i) => { const g = add(root, x, 0.25, z, a), broke = i % 7 === 3; g.add(mesh(box(3.5, broke ? 1.1 : 2.2, 0.8), pave, 0, broke ? 0.55 : 1.1, 0)); if (!broke) g.add(mesh(prism([[-0.65, 2.2], [0, 2.9], [0.65, 2.2]], 3.5), m.dusk)); if (i % 3 === 0) g.add(mesh(box(1, 3.4, 1.1), m.stone, 1.7, 1.7, 0), lit(box(0.6, 0.8, 0.6), m.bright, 1.7, 3.8, 0), mesh(cyl(0.05, 0.7, 0.8, 4), roof, 1.7, 4.6, 0)); });
  const live = add(new THREE.Group(), -7.5, 11.6, -5.5); live.add(mesh(ORIGIN_MATS.bellGeo(3), std(0x8a7a5c, 0.35, 0.85), 0, -3.9, 0), mesh(cyl(0.18, 0.18, 1.4, 6), m.dusk, 0, -0.6, 0), lit(new THREE.SphereGeometry(0.5, 8, 6), m.bright, 0, -3.9, 0));
  return { root, live, pose: (t) => { live.rotation.z = Math.sin(t * 1.1) * 0.16; } };
}

/* ═════════ 심층: 땅속에서 솟은 나선 껍데기 ═════════ */
function deepBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.deep(), r = fieldRng(21), basalt = std(0x544b42, 0.85, 0.05, true), shell = std(0x675a4a, 0.42, 0.18, true), edge = std(0x8d7a56, 0.5, 0.1, true), dim = ember(0xa8a838, 0.5);
  root.add(mesh(plate(blob(45, 37, r, 0.03), 0.1, 0.5, 0.5), basalt), mesh(plate(blob(41, 33, r, 0.03), 0.4, 0.4), m.dirt));
  for (let i = 0; i < 7; i++) { const a = -0.5 + i * 0.92, g = add(root, -6 + Math.cos(a) * 8.5, 0.46, -4 + Math.sin(a) * 8, -a); g.add(lit(box(4.6 + r() * 3, 0.05, 0.24), m.acid, 2.6, 0, 0), lit(box(2.2, 0.05, 0.16), m.acid, 4, 0, 0.8).rotateY(0.6)); }
  // 본체: 겹겹이 말려 올라간 껍데기. 층 사이로 빛이 샌다
  const hq = add(root, -7, 0, -5); const N = 26;
  hq.add(lit(cyl(1.4, 5.6, 10.5, 12), dim, 0, 5.2, 0));
  for (let i = 0; i < N; i++) { const u = i / (N - 1), a = u * TAU * 2.6, R = 6.3 * (1 - u * 0.86), s = 3.1 * (1 - u * 0.74), o = mesh(new THREE.DodecahedronGeometry(s, 0).scale(1.25, 0.62, 0.8), i % 4 === 3 ? edge : shell, Math.cos(a) * R * 0.86, 0.8 + u * 11, Math.sin(a) * R * 0.86); o.rotation.set(0.25, -a, 0.3); hq.add(o); }
  limb(hq, V(0, 11, 0), V(-1.2, 15.4, 0.4), 1.1, 0.1, edge, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; limb(hq, V(Math.cos(a) * 6.4, 0, Math.sin(a) * 6.4), V(Math.cos(a) * 6.9, 5 + (i % 2) * 1.8, Math.sin(a) * 6.9), 0.85, 0.12, m.fang, 6); }
  // 굴 어귀 둘
  for (const [x, z, s, ry] of [[12, -9, 1, -0.4], [14.2, 11, 0.72, 0.5]] as const) {
    const g = add(root, x, 0.2, z, ry); g.scale.setScalar(s);
    g.add(mesh(new THREE.SphereGeometry(5, 11, 6, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.8, 0.95), basalt), mesh(cyl(2.4, 2.7, 3.4, 9, ).rotateX(Math.PI / 2 - 0.35), shell, 0, 2.1, 3.4), lit(new THREE.CircleGeometry(1.95, 12), dim, 0, 2.72, 5.06).rotateX(-0.35));
    for (let i = 0; i < 6; i++) { const a = 0.35 + (i / 5) * (Math.PI - 0.7); limb(g, V(Math.cos(a) * 2.6, 2 + Math.sin(a) * 2.2, 4.6), V(Math.cos(a) * 3, 2.6 + Math.sin(a) * 3, 6.4), 0.34, 0.05, m.fang, 4); }
  }
  // 앞마당: 빛나는 지하수 웅덩이
  const pit = add(root, 2, 0.4, 9.4);
  pit.add(lit(new THREE.CircleGeometry(3.9, 18).rotateX(-Math.PI / 2), std(0x15120e, 1), 0, 0.1, 0), lit(new THREE.RingGeometry(1, 2.7, 9).rotateX(-Math.PI / 2), dim, 0, 0.14, 0));
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; pit.add(mesh(new THREE.DodecahedronGeometry(1 + r() * 0.6, 0), i % 3 ? basalt : edge, Math.cos(a) * 4.6, 0.3, Math.sin(a) * 4.6)); }
  for (let i = 0; i < 6; i++) limb(root, V(-16.5 + (i % 3) * 2, 0, 8 + Math.floor(i / 3) * 3), V(-16.8 + (i % 3) * 2.3, 2.6 + r() * 2.2, 8.4 + Math.floor(i / 3) * 3), 0.7, 0.1, i % 2 ? edge : basalt, 5);
  around(2.7, (x, z, a, i) => { const g = add(root, x, 0, z, a), h = 2.6 + r() * 1.9; const o = mesh(cyl(0.35, 1.65, h, 5), i % 4 === 0 ? edge : basalt, 0, h / 2, 0); o.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.4); g.add(o); if (i % 4 === 2) g.add(lit(new THREE.OctahedronGeometry(0.5), m.acid, 0.9, 1.4, -0.9)); });
  return { root };
}

/* ═════════ 천인: 후광이 떠 있는 흰 신전 ═════════ */
function celestialBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.celestial();
  // 기지는 면적이 넓어 병력용 흰색을 그대로 쓰면 낮 전장에서 하얗게 번진다: 한 톤 낮춘 대리석
  for (const [k, c] of [['cer', 0xb9b5ab], ['cer2', 0x9a9ea8]] as const) { m[k].color.setHex(c); m[k].emissiveIntensity = 0.05; m[k].roughness = 0.6; }
  root.add(mesh(plate(oct(46, 38, 4), 0, 0.3), m.cer2), mesh(plate(oct(43, 35, 3), 0.4, 0.4), m.cer));
  for (const [w, d] of [[37, 29], [27, 19]] as const) { const o = new THREE.Shape(oct(w, d, 6.5).map(([x, z]) => new THREE.Vector2(x, z))); o.holes.push(new THREE.Path(oct(w - 0.6, d - 0.6, 6.3).map(([x, z]) => new THREE.Vector2(x, z)))); root.add(lit(new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2), m.gold, 0, 0.67, 0)); }
  const hq = add(root, -7, 0.6, -5);
  for (const [R, y] of [[8.4, 0.35], [7.7, 1.05], [7, 1.75]] as const) hq.add(mesh(cyl(R, R + 0.15, 0.7, 8).rotateY(Math.PI / 8), y > 1 && y < 1.5 ? m.cer2 : m.cer, 0, y, 0));
  hq.add(mesh(cyl(3.9, 3.9, 5, 16), m.cer2, 0, 4.6, 0), lit(cyl(3.96, 3.96, 0.3, 16), m.soft, 0, 5.8, 0));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = Math.cos(a) * 5.7, z = Math.sin(a) * 5.7; hq.add(mesh(cyl(0.48, 0.58, 5, 10), m.cer, x, 4.6, z), mesh(box(1.4, 0.4, 1.4), m.gold, x, 7, z).rotateY(-a)); if (i % 2) hq.add(lit(box(0.9, 2.8, 0.14), m.light, Math.cos(a) * 3.92, 4.1, Math.sin(a) * 3.92).rotateY(-a + Math.PI / 2)); }
  hq.add(mesh(cyl(6.8, 6.8, 0.8, 20), m.cer, 0, 7.6, 0), mesh(hoop(6.8, 0.16, 28), m.gold, 0, 8, 0), mesh(new THREE.SphereGeometry(5, 20, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.78, 1), m.cer2, 0, 8, 0), mesh(cyl(0.3, 0.9, 1.4, 10), m.gold, 0, 12.3, 0));
  for (let i = 0; i < 8; i++) { const o = mesh(new THREE.TorusGeometry(5.05, 0.12, 5, 10, Math.PI / 2).scale(1, 0.78, 1), m.gold, 0, 8, 0); o.rotation.y = (i / 8) * TAU; hq.add(o); }
  /** 결정을 받든 첨탑 */
  const spire = (x: number, z: number, h: number) => { const g = add(root, x, 0.6, z); g.add(mesh(cyl(1.5, 1.9, 0.9, 6), m.cer2, 0, 0.45, 0), mesh(cyl(0.4, 1.1, h, 6), m.cer, 0, h / 2 + 0.8, 0), mesh(hoop(0.95, 0.12, 12), m.gold, 0, h * 0.55, 0), mesh(cyl(0.95, 0.4, 0.4, 6), m.gold, 0, h + 0.9, 0), lit(new THREE.OctahedronGeometry(0.75).scale(1, 1.7, 1), m.crystal, 0, h + 2.4, 0)); };
  spire(9, -11.5, 7.5); spire(17, -11.5, 5.5); spire(17, 12.5, 5.5); spire(-17, 12, 5.5);
  // 옆 회랑
  const hall = add(root, 13, 0.6, -6.8); hall.add(mesh(box(9, 0.6, 5), m.cer2, 0, 0.3, 0), mesh(box(7.6, 2.6, 2.6), m.cer2, 0, 1.9, 0), mesh(box(9, 0.55, 5), m.cer, 0, 3.6, 0), mesh(box(9.1, 0.14, 5.1), m.gold, 0, 3.4, 0), lit(box(6.4, 1.4, 0.1), m.soft, 0, 1.9, 1.34));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) hall.add(mesh(cyl(0.28, 0.34, 2.8, 8), m.cer, -3.8 + i * 1.9, 2, s * 2.1));
  // 마당: 별 문양 원반
  const pad = add(root, 2.5, 0.6, 9.3);
  pad.add(mesh(cyl(5.6, 5.9, 0.4, 32), m.cer2, 0, 0.2, 0), lit(hoop(5.1, 0.14, 40), m.gold, 0, 0.42, 0), lit(hoop(3.1, 0.08, 32), m.soft, 0, 0.42, 0));
  for (let i = 0; i < 8; i++) { const p = lit(new THREE.ConeGeometry(0.62, i % 2 ? 2.8 : 4.4, 3).rotateX(Math.PI / 2).scale(1, 0.04, 1), i % 2 ? m.soft : m.gold, 0, 0.45, 0); p.geometry.translate(0, 0, i % 2 ? 1.6 : 2.4); p.rotation.y = (i / 8) * TAU; pad.add(p); }
  around(4.4, (x, z, a, i) => { const g = add(root, x, 0.3, z, a); g.add(mesh(box(4.4, 0.7, 1.1), m.cer2, 0, 0.55, 0), mesh(box(4.4, 0.35, 0.8), m.cer, 0, 2.6, 0), mesh(box(4.4, 0.1, 0.86), m.gold, 0, 2.82, 0)); for (const k of [-1.1, 0, 1.1]) g.add(mesh(cyl(0.2, 0.24, 1.6, 7), m.cer, k, 1.65, 0)); g.add(mesh(box(0.95, 3.1, 1.2), m.cer, 2.2, 1.7, 0)); if (i % 2) g.add(lit(new THREE.OctahedronGeometry(0.38).scale(1, 1.5, 1), m.crystal, 2.2, 3.8, 0)); });
  const live = add(new THREE.Group(), -7, 15.4, -5), halo = mesh(hoop(4.2, 0.2, 44, 6), m.gold), inner = lit(hoop(3.4, 0.09, 40), m.light), gem = lit(new THREE.OctahedronGeometry(1.1).scale(1, 1.8, 1), m.crystal, 0, 0.4, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; halo.add(mesh(new THREE.ConeGeometry(0.2, i % 3 ? 0.9 : 1.7, 4).rotateZ(-Math.PI / 2), m.gold, Math.cos(a) * 4.8, 0, Math.sin(a) * 4.8).rotateY(-a)); }
  live.add(halo, inner, gem);
  return { root, live, pose: (t) => { halo.rotation.y = t * 0.2; halo.rotation.x = 0.16; inner.rotation.x = -0.12; gem.rotation.y = -t * 0.5; live.position.y = 15.4 + Math.sin(t * 0.9) * 0.3; } };
}

/* ═════════ 파수대: 문을 지키던 돌기둥 성소 (5.193) ═════════ */
function shrineBase(root: THREE.Group): BaseKit {
  const m = stoneMats(), r = fieldRng(41), P: Array<[number, number]> = oct(45, 37, 5);
  root.add(mesh(plate(P, 0.05, 0.5, 0.4), m.stone3), mesh(plate(oct(42, 34, 4.4), 0.42, 0.4), m.stone2));
  // 바닥 판석: 줄 맞춰 깔고 군데군데 빠진 자리에 이끼
  for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = -17.6 + i * 4.4, z = -13.8 + j * 4.6; if (r() < 0.16) { root.add(mesh(cyl(1.5, 1.7, 0.14, 8), m.moss, x, 0.44, z)); continue; } root.add(mesh(box(4.05, 0.16, 4.25), r() < 0.35 ? m.stone2 : m.stone, x, 0.45 + r() * 0.05, z)); }
  // 본전: 층계 셋, 두 기둥과 들보로 된 큰 문, 문틈의 금빛
  const hq = add(root, -7, 0.4, -5);
  for (const [w, y, h] of [[13, 0, 0.9], [11, 0.9, 0.9], [9.2, 1.8, 0.8]] as const) hq.add(mesh(plate(oct(w, w * 0.92, 1.4), y + h, h - 0.2, 0.12), y === 0.9 ? m.stone2 : m.stone));
  hq.add(mesh(plate(oct(9.5, 8.8, 1.4), 2.66, 0.1, 0.04), m.gold));
  for (let i = 0; i < 3; i++) hq.add(mesh(box(1.1, 0.8, 4.6), m.stone, 6.2 + i * 0.95, 1.9 - i * 0.75, 0));
  for (const s of [-1, 1]) {
    const c = add(hq, 0.6, 2.6, s * 3.1); c.add(mesh(box(2.6, 0.8, 2.4), m.stone2, 0, 0.4, 0), mesh(cyl(0.98, 1.1, 6.6, 8), m.stone, 0, 4.1, 0), mesh(box(2.5, 0.8, 2.3), m.stone2, 0, 7.8, 0)); for (const y of [1.3, 6.8]) c.add(mesh(cyl(1.16, 1.16, 0.34, 8), m.gold, 0, y, 0)); c.add(lit(box(0.1, 3.6, 0.24), m.glow, 1.04, 4.1, 0));
    const b = add(hq, -3, 2.6, s * 2.7); b.add(mesh(cyl(0.8, 0.95, 5, 8), m.stone2, 0, 2.5, 0), mesh(box(2, 0.5, 2), m.stone, 0, 5.2, 0));
  }
  hq.add(mesh(box(6.6, 1.3, 9.4), m.stone, -1, 11.4, 0), mesh(box(6.9, 0.3, 9.7), m.gold, -1, 12.2, 0), mesh(prism([[-5.4, 0], [5.4, 0], [4.4, 1.1], [0, 2.3], [-4.4, 1.1]], 7.4), m.stone2, -1, 12.35, 0));
  for (const s of [-1, 1]) { const d = mesh(box(0.5, 6.6, 1.9), m.stone, 0.4, 5.9, s * 1.05); hq.add(d, mesh(box(0.56, 0.2, 1.5), m.gold, 0.42, 7.6, s * 1.05), mesh(box(0.56, 0.2, 1.5), m.gold, 0.42, 4.2, s * 1.05)); }
  hq.add(lit(box(0.62, 6.4, 0.26), m.core, 0.4, 5.8, 0), mesh(cyl(1, 1.1, 0.4, 12).rotateZ(-Math.PI / 2), m.gold, 2.4, 11.4, 0), lit(cyl(0.6, 0.6, 0.2, 12).rotateZ(-Math.PI / 2), m.core, 2.65, 11.4, 0));
  // 선돌 고리: 빈터 둘레에 선 돌 일곱과 얹힌 돌
  const ring = add(root, 12, 0.42, -8.5);
  ring.add(mesh(cyl(5, 5.2, 0.24, 24), m.stone3, 0, 0.1, 0), lit(hoop(3.1, 0.1, 30), m.glow, 0, 0.26, 0), mesh(cyl(1.2, 1.4, 0.7, 8), m.stone, 0, 0.4, 0));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2, g = add(ring, Math.cos(a) * 4.4, 0.2, Math.sin(a) * 4.4, -a), h = 3.2 + r() * 1.3; g.add(mesh(box(0.8, h, 1.5), i % 2 ? m.stone : m.stone2, 0, h / 2, 0), lit(box(0.06, h * 0.4, 0.14), m.glow, -0.42, h * 0.55, 0)); if (i % 3 === 0) g.add(mesh(cyl(0.5, 0.6, 0.12, 7), m.moss, 0, h + 0.03, 0.2)); }
  // 이레에게 얻은 호미로 가꾸는 밭: 이랑 넷과 새싹
  const field = add(root, -13, 0.42, 10.6); field.add(mesh(box(11, 0.3, 7.6), std(0x4a3826, 0.98), 0, 0.12, 0));
  for (let i = 0; i < 4; i++) { const z = -2.7 + i * 1.8; field.add(mesh(cyl(0.5, 0.75, 10, 6).rotateZ(Math.PI / 2).scale(1, 0.55, 1), std(0x634a30, 0.98), 0, 0.32, z)); for (let j = 0; j < 9; j++) field.add(mesh(new THREE.ConeGeometry(0.26, 0.8 + r() * 0.4, 5), m.moss, -4.4 + j * 1.1, 0.95, z)); }
  for (const s of [-1, 1]) field.add(mesh(box(11.6, 0.6, 0.5), m.stone2, 0, 0.3, s * 4));
  // 마당: 문 문양을 새긴 둥근 자리
  const pad = add(root, 4.5, 0.46, 8.6); pad.add(mesh(cyl(4.9, 5.1, 0.24, 24), m.stone, 0, 0.12, 0), mesh(hoop(4.4, 0.14, 32), m.gold, 0, 0.26, 0));
  for (const s of [-1, 1]) pad.add(mesh(box(4.2, 0.1, 0.6), m.gold, -0.3, 0.26, s * 1.6)); pad.add(mesh(box(0.7, 0.1, 5), m.gold, 2.1, 0.26, 0), lit(box(3.6, 0.1, 0.26), m.glow, -0.4, 0.27, 0));
  // 담: 다듬은 돌담과 사이사이 돌기둥
  around(4.2, (x, z, a, i) => { const g = add(root, x, 0.2, z, a); g.add(mesh(box(4.2, 1.6 + (i % 3) * 0.22, 1), i % 2 ? m.stone : m.stone2, 0, 0.9, 0), mesh(box(4.3, 0.26, 1.24), m.stone3, 0, 1.85 + (i % 3) * 0.1, 0), mesh(cyl(0.55, 0.68, 3.1, 7), m.stone, 2.1, 1.55, 0), mesh(cyl(0.7, 0.7, 0.2, 7), m.gold, 2.1, 2.8, 0)); if (i % 3 === 1) g.add(mesh(cyl(0.8, 0.95, 0.14, 8), m.moss, -0.6, 2.05 + (i % 3) * 0.1, 0)); });
  const gate = add(root, 20.6, 0.2, 4); for (const s of [-1, 1]) gate.add(mesh(box(1.7, 4.6, 1.5), m.stone, 0, 2.3, s * 3), mesh(box(1.9, 0.26, 1.7), m.gold, 0, 3.9, s * 3), lit(box(0.08, 1.9, 0.18), m.glow, 0.88, 2.3, s * 3)); gate.add(mesh(box(1.8, 1, 8), m.stone2, 0, 5, 0), mesh(box(1.4, 0.5, 6.6), m.stone, 0, 5.7, 0));
  // 떠 있는 머릿돌 셋: 본전 위를 천천히 돈다
  const live = new THREE.Group(); live.position.set(-7.6, 17.4, -5); root.add(live);
  for (let i = 0; i < 3; i++) { const g = add(live, 0, 0, 0, (i / 3) * TAU); g.add(mesh(new THREE.OctahedronGeometry(0.85, 0).scale(1, 1.5, 1), i ? m.stone : m.stone2, 3, 0, 0), mesh(hoop(0.98, 0.1, 12, 5), m.gold, 3, 0, 0)); }
  live.add(lit(new THREE.OctahedronGeometry(0.8, 0).scale(1, 1.6, 1), m.core));
  return { root, live, pose: (t) => { live.rotation.y = t * 0.25; live.position.y = 17.4 + Math.sin(t * 0.8) * 0.3; } };
}

/* ═════════ 항성: 거울 밭과 해 탑 ═════════ */
function solarBase(root: THREE.Group): BaseKit {
  const m = ORIGIN_MATS.solar(), sand = std(0xcdb98e, 0.85), dark = std(0x6b5436, 0.6, 0.4);
  const round = (w: number, d: number) => Array.from({ length: 44 }, (_, i) => { const q = (i / 44) * TAU, c = Math.cos(q), s = Math.sin(q), k = Math.pow(c ** 12 + s ** 12, -1 / 12); return [c * k * w / 2, s * k * d / 2] as [number, number]; });
  root.add(mesh(plate(round(46, 38), 0.05, 0.4), dark), mesh(plate(round(43, 35), 0.42, 0.4), sand));
  // 해 탑: 위로 갈수록 가늘어지는 상아 기둥, 금빛 갈비, 꼭대기 빛 구슬
  const hq = add(root, -6.5, 0.4, -4.5);
  for (const [R, y, h] of [[8, 0.4, 0.8], [6.8, 1.3, 1]] as const) hq.add(mesh(cyl(R, R + 0.3, h, 12), m.ivory, 0, y, 0), mesh(hoop(R, 0.12, 12), m.gold, 0, y + h / 2, 0));
  hq.add(mesh(new THREE.LatheGeometry([[5.2, 1.8], [4.4, 3], [3, 5.4], [2.2, 8], [2.4, 9.6], [3.2, 10.4], [0, 10.4]].map(([x, y]) => new THREE.Vector2(x, y)), 12), m.ivory));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; limb(hq, V(Math.cos(a) * 6.4, 1.6, Math.sin(a) * 6.4), V(Math.cos(a) * 3.1, 9.8, Math.sin(a) * 3.1), 0.34, 0.22, m.gold, 6); hq.add(lit(box(0.8, 2, 0.14), m.sun, Math.cos(a + 0.52) * 3.9, 3.7, Math.sin(a + 0.52) * 3.9).rotateY(-a - 0.52 + Math.PI / 2)); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, arm = add(hq, 0, 10.4, 0, -a), p = mesh(box(0.14, 3.2, 1.7), m.mirror, 3.8, 1.2, 0); p.rotation.z = -0.62; arm.add(p); }
  // 거울 밭: 저마다 탑 꼭대기를 바라본다
  const top = V(-6.5, 13, -4.5);
  for (const [x, z] of [[5, -13], [9.2, -13], [13.4, -13], [5.4, -9], [9.6, -9], [17, -10], [13.8, -8.4], [-17, 8], [-13.2, 9.6], [-17, 12.4], [-12.8, 13.4], [-8.6, 12.6]] as const) {
    const g = add(root, x, 0.4, z); g.add(mesh(cyl(0.18, 0.4, 1.7, 7), dark, 0, 0.85, 0)); const f = mesh(box(3, 2.3, 0.16), m.mirror, 0, 2, 0), e = mesh(box(3.3, 2.6, 0.1), m.gold, 0, 0, -0.1); f.add(e);
    const sun = V(0.5, 0.75, 0.45).normalize(); f.lookAt(top.clone().sub(V(x, 2.4, z)).normalize().add(sun).add(f.position)); g.add(f);
  }
  // 금빛 돔 둘
  for (const [x, z, s] of [[13.5, -2.6, 0.8], [14, 11.4, 1]] as const) { const g = add(root, x, 0.4, z); g.scale.setScalar(s); g.add(mesh(cyl(3.7, 4, 1.8, 12), m.ivory, 0, 0.9, 0), mesh(new THREE.SphereGeometry(3.5, 16, 7, 0, TAU, 0, Math.PI / 2), m.gold, 0, 1.8, 0), mesh(cyl(0.1, 0.4, 1.6, 6), m.ivory, 0, 5.9, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.add(lit(box(0.9, 0.9, 0.12), m.sun, Math.cos(a) * 3.82, 0.95, Math.sin(a) * 3.82).rotateY(-a + Math.PI / 2)); } }
  // 마당: 해 문양
  const pad = add(root, 3, 0.42, 9); pad.add(mesh(cyl(5, 5.3, 0.35, 24), m.ivory, 0, 0.1, 0), mesh(cyl(1.7, 1.7, 0.2, 20), m.gold, 0, 0.32, 0), lit(hoop(4.5, 0.12, 36), m.sun, 0, 0.3, 0));
  for (let i = 0; i < 12; i++) { const p = mesh(new THREE.ConeGeometry(0.55, i % 2 ? 1.5 : 2.4, 3).rotateX(Math.PI / 2).scale(1, 0.08, 1).translate(0, 0, i % 2 ? 2.7 : 3.1), m.gold, 0, 0.3, 0); p.rotation.y = (i / 12) * TAU; pad.add(p); }
  around(4.2, (x, z, a, i) => { const g = add(root, x, 0.2, z, a); g.add(mesh(box(4.2, 2, 0.9), m.ivory, 0, 1, 0), mesh(box(4.2, 0.22, 1.15), m.gold, 0, 2.1, 0), mesh(cyl(0.6, 0.8, 3, 6), m.ivory, 2.1, 1.5, 0)); if (i % 2) g.add(mesh(cyl(0.8, 0.35, 0.5, 6), m.gold, 2.1, 3.2, 0), lit(new THREE.SphereGeometry(0.42, 8, 6), m.sun, 2.1, 3.7, 0)); });
  const live = add(new THREE.Group(), -6.5, 13.4, -4.5), orb = lit(new THREE.IcosahedronGeometry(1.9, 2), m.sun), a = mesh(hoop(3, 0.13, 40), m.gold), b = mesh(hoop(3.5, 0.1, 40), m.gold); live.add(orb, a, b);
  return { root, live, pose: (t) => { orb.scale.setScalar(1 + Math.sin(t * 1.6) * 0.05); a.rotation.set(t * 0.5, 0, 0.4); b.rotation.set(0.9, 0, t * 0.35); } };
}

/* ═════════ 폭풍족: 언덕에 올려 둔 하늘배 ═════════ */
function stormBase(root: THREE.Group): BaseKit {
  const m = stormMats(), r = fieldRng(9), deck = std(0x7d6248, 0.88), deck2 = std(0x5e4833, 0.9), sand = std(0x8d8270, 0.95);
  root.add(mesh(plate(blob(45.5, 37.5, r, 0.012), 0.05, 0.45, 0.4), sand));
  // 널판을 깐 마당: 결이 어긋나게 짠 판 여섯 줄, 구리 못머리
  root.add(mesh(plate(oct(42.5, 34.5, 4), 0.4, 0.35), deck2));
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { const w = 9.6, x = -15.6 + i * 10.4 + (j % 2 ? 1.1 : -1.1), z = -14.4 + j * 3.6; root.add(mesh(box(w, 0.12, 3.3), (i + j) % 3 ? deck : deck2, x, 0.44 + ((i * 3 + j) % 4) * 0.012, z)); }
  // 본부: 뭍에 올린 배. 뱃머리는 +x, 버팀목 위에 앉았다
  const hq = add(root, -7, 0.5, -5, 0.12);
  const ship: Array<[number, number]> = [[11.2, 0], [8, 2.5], [3, 4.1], [-4, 4.3], [-8.4, 3.2], [-8.4, -3.2], [-4, -4.3], [3, -4.1], [8, -2.5]];
  const ring = (k: number, y: number, dx = 0) => ({ y, pts: ship.map(([x, z]) => [x * (0.78 + 0.22 * k) + dx, z * k] as [number, number]) });
  const loft = (rs: Array<ReturnType<typeof ring>>) => { const pos: number[] = [], n = ship.length; for (let q = 0; q < rs.length - 1; q++) for (let i = 0; i < n; i++) { const a = rs[q].pts[i], b = rs[q].pts[(i + 1) % n], c = rs[q + 1].pts[(i + 1) % n], d = rs[q + 1].pts[i], y0 = rs[q].y, y1 = rs[q + 1].y; pos.push(a[0], y0, a[1], d[0], y1, d[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], b[0], y0, b[1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i] * 0.2, pos[i + 1] * 0.2])), 2)); g.computeVertexNormals(); return g; };
  hq.add(mesh(loft([ring(0.3, 0.6), ring(0.72, 1.5), ring(0.94, 3), ring(1, 4.6)]), m.wood), mesh(loft([ring(1.03, 4.4), ring(1.05, 5)]), m.copper), mesh(loft([ring(0.9, 2.55), ring(0.96, 3)]), m.copper2), mesh(plate(ring(0.97, 0).pts, 4.7, 0.2, 0.05), deck));
  for (const x of [-6, -2, 2, 6]) for (const s of [-1, 1]) limb(hq, V(x, 0, s * 5.4), V(x * 0.95, 3, s * (3.6 - Math.max(0, x - 2) * 0.36)), 0.28, 0.22, m.wood2, 5);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const o = mesh(cyl(0.62, 0.62, 0.16, 8).rotateX(Math.PI / 2), m.copper, -5 + i * 2, 4.7, s * (4.42 - Math.max(0, i - 3) * 0.2)); hq.add(o, lit(new THREE.SphereGeometry(0.2, 5, 4), m.volt, -5 + i * 2, 4.7, s * (4.54 - Math.max(0, i - 3) * 0.2))); }
  // 고물 선실: 지붕 얹은 방, 불 켠 창
  hq.add(mesh(box(5, 2.6, 5.4), m.wood2, -5.4, 6, 0), mesh(prism([[-3.3, 7.2], [3.3, 7.2], [2.4, 8.3], [-2.4, 8.3]], 5.6).translate(-5.4, 0, 0), m.copper2), mesh(box(5.7, 0.2, 6.7), m.copper, -5.4, 7.25, 0));
  for (const z of [-1.5, 0, 1.5]) hq.add(lit(box(0.1, 1, 0.85), ember(0xffc27a, 0.9), -2.88, 6.2, z)); for (const s of [-1, 1]) for (const x of [-6.6, -5, -3.9]) hq.add(lit(box(0.8, 0.9, 0.1), ember(0xffc27a, 0.9), x, 6.2, s * 2.72));
  // 뱃머리 장대와 구리 뿔
  limb(hq, V(9.6, 4.9, 0), V(15, 7, 0), 0.36, 0.14, m.wood2, 7); hq.add(mesh(new THREE.ConeGeometry(0.34, 1.6, 7).rotateZ(-1.2), m.copper, 15.5, 7.2, 0));
  // 돛대 둘: 활대 두 줄에 배부른 돛, 붉은 띠. 비스듬히 틀어 위에서도 폭이 보인다
  const mast = (x: number, h: number, w: number) => {
    const g = add(hq, x, 4.7, 0, 0.5); g.add(mesh(cyl(0.2, 0.36, h, 8), m.wood, 0, h / 2, 0)); for (const y of [0.4, h * 0.45, h * 0.94]) g.add(mesh(cyl(0.42, 0.42, 0.3, 8), m.copper, 0, y, 0));
    for (const [y0, y1, k] of [[h * 0.24, h * 0.58, 1], [h * 0.62, h * 0.92, 0.78]] as const) {
      const a = w * k, b = w * k * 0.88; limb(g, V(0.1, y1, -b - 0.4), V(0.1, y1, b + 0.4), 0.14, 0.14, m.wood2, 5); limb(g, V(0.1, y0, -a - 0.4), V(0.1, y0, a + 0.4), 0.14, 0.14, m.wood2, 5);
      sailCloth(g, m.sail, V(0.2, y1, -b), V(0.2, y1, b), V(0.2, y0, a), V(0.2, y0, -a), V(1.5 * k, 0, 0), 7, 6);
      const e = (t: number, s: number) => V(0.24, y1 + (y0 - y1) * t, s * (b + (a - b) * t)); sailCloth(g, m.sail2, e(0.3, -1), e(0.3, 1), e(0.5, 1), e(0.5, -1), V(1.53 * k, 0, 0), 7, 1, [0.3, 0.5]);
    }
    coil(g, m, 0, h + 0.1, 0, 0.3, 4, 0.2, 0.08); g.add(lit(new THREE.SphereGeometry(0.4, 9, 7), m.spark, 0, h + 1.3, 0));
  };
  mast(1.6, 12, 4.2); mast(6, 8.6, 2.7);
  for (const [x, z] of [[-2.6, 3.9], [-2.6, -3.9], [4.6, 3.4], [4.6, -3.4], [9.8, 0]] as const) limb(hq, V(x, 5, z), V(1.6, 16.2, 0), 0.05, 0.05, m.rope, 3);
  /** 벼락 기둥: 구리 줄을 감은 기둥 */
  const pillar = (x: number, z: number, h: number) => { const g = add(root, x, 0.4, z); g.add(mesh(cyl(1.3, 1.7, 0.9, 8), m.iron, 0, 0.45, 0), mesh(cyl(0.3, 0.55, h, 8), m.copper2, 0, h / 2 + 0.6, 0)); for (let k = 0; k < 3; k++) coil(g, m, 0, 1.4 + k * h * 0.3, 0, 0.78 - k * 0.12, 3, 0.3, 0.13); g.add(mesh(cyl(0.85, 0.3, 0.5, 9), m.copper, 0, h + 0.7, 0), lit(new THREE.IcosahedronGeometry(0.55, 1), m.spark, 0, h + 1.5, 0)); };
  pillar(17, -12.4, 6); pillar(17, 12.6, 5); pillar(-17.4, 12.2, 5.4);
  // 엎어 놓은 작은 배 두 채 (숙소)와 돛천 그늘막
  for (const [x, z, a] of [[12.4, -8.6, 0.1], [-11.4, 9.6, -0.35]] as const) { const g = add(root, x, 0.5, z, a); const o = mesh(new THREE.SphereGeometry(1, 11, 5, 0, TAU, 0, Math.PI / 2).scale(4.4, 2.5, 2.3), m.wood, 0, 0, 0); g.add(o, mesh(hoop(1, 0.05, 16, 4).scale(4.5, 3, 2.4), m.copper, 0, 0.16, 0), mesh(box(8.4, 0.24, 0.3), m.copper2, 0, 2.42, 0).rotateY(0), lit(box(1.1, 1.3, 0.1), ember(0xffc27a, 0.9), 0.4, 0.8, 2.14)); for (const q of [-2.4, 2.4]) g.add(mesh(new THREE.TorusGeometry(1, 0.06, 3, 9, Math.PI).rotateY(Math.PI / 2).scale(1, 2.15, 2), m.copper, q, 0, 0)); }
  { const g = add(root, 13, 0.5, 9.6); for (const [x, z] of [[-3, -2.4], [3, -2.4], [3, 2.4], [-3, 2.4]] as const) limb(g, V(x, 0, z), V(x, z < 0 ? 4 : 3, z), 0.16, 0.12, m.wood2, 5); sailCloth(g, m.sail2, V(-3.2, 4, -2.6), V(3.2, 4, -2.6), V(3.2, 3, 2.6), V(-3.2, 3, 2.6), V(0, -0.7, 0), 6, 6); for (const [x, z] of [[-1.4, 0], [0, -0.9], [1.3, 0.4]] as const) jar(g, m, x, 0, z, 0.55, 1.7); }
  // 마당: 방위를 새긴 구리 원반
  const pad = add(root, 2.6, 0.5, 9.2); pad.add(mesh(cyl(5, 5.3, 0.34, 28), m.copper2, 0, 0.12, 0), mesh(cyl(4.4, 4.4, 0.1, 28), deck2, 0, 0.3, 0), mesh(hoop(4.5, 0.14, 28, 4), m.copper, 0, 0.36, 0));
  for (let i = 0; i < 8; i++) { const p = mesh(new THREE.ConeGeometry(0.6, i % 2 ? 2 : 3.7, 4).rotateX(Math.PI / 2).scale(1, 0.08, 1).translate(0, 0, i % 2 ? 1.5 : 2.2), i % 2 ? m.copper2 : m.copper, 0, 0.38, 0); p.rotation.y = (i / 8) * TAU; pad.add(p); }
  // 담: 말뚝과 굵은 밧줄 두 줄, 걸어 둔 구리 방패
  around(4.2, (x, z, a, i) => { const g = add(root, x, 0.3, z, a); g.add(mesh(cyl(0.3, 0.38, 3, 6), m.wood2, 2.1, 1.5, 0), mesh(cyl(0.38, 0.38, 0.24, 6), m.copper, 2.1, 2.7, 0), mesh(box(4.2, 0.9, 0.5), m.wood, 0, 0.5, 0)); for (const y of [1.45, 2.2]) { const o = mesh(cyl(0.11, 0.11, 4.2, 4).rotateZ(Math.PI / 2), m.rope, 0, y - 0.08, 0); g.add(o); } if (i % 2) g.add(mesh(cyl(0.85, 0.85, 0.16, 8).rotateX(Math.PI / 2), m.copper, 0, 1.7, -0.3), mesh(cyl(0.85, 0.85, 0.16, 8).rotateX(Math.PI / 2), m.copper, 0, 1.7, 0.3)); });
  // 움직이는 것: 돛대 끝에서 나부끼는 긴 깃발 둘, 벼락 고리
  const live = add(new THREE.Group(), -7, 0.5, -5, 0.12);
  const flag = (x: number, y: number, l: number) => { const g = add(live, x, y, 0), parts: THREE.Group[] = []; let p: THREE.Object3D = g; for (let i = 0; i < 5; i++) { const q = add(p, i ? -l / 5 : 0, 0, 0), w = 0.62 * (1 - i * 0.15); const c = new THREE.PlaneGeometry(l / 5, w * 2).translate(-l / 10, 0, 0); q.add(mesh(c, m.sail2)); parts.push(q); p = q; } return parts; };
  const f1 = flag(1.6, 18.6, 5), f2 = flag(6, 15.2, 3.6), halo = lit(hoop(1.05, 0.06, 20, 4), m.volt, 1.6, 18, 0); live.add(halo);
  return { root, live, pose: (t) => { for (const [f, o] of [[f1, 0], [f2, 1.7]] as const) f.forEach((q, i) => { q.rotation.y = (i ? 0.32 : 0.2) * Math.sin(t * 3.2 - i * 0.9 + o); }); halo.rotation.set(Math.sin(t * 1.3) * 0.5, t, Math.cos(t * 1.1) * 0.5); halo.scale.setScalar(1 + Math.sin(t * 5) * 0.08); } };
}

/* ═════════ 물결: 그릇에 담아 온 바다 ═════════ */
function tideBase(root: THREE.Group): BaseKit {
  const m = waterMats(), r = fieldRng(47), sand = std(0xb9ab8e, 0.96), stone = std(0x8f8b80, 0.9, 0, true), tile = std(0xd9d2c2, 0.55);
  root.add(mesh(plate(blob(45, 37, r, 0.014), 0.05, 0.5, 0.4), stone), mesh(plate(blob(42, 34, r, 0.014), 0.42, 0.4), sand));
  // 마당: 도자기 조각을 깐 길과 군데군데 고인 물
  for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 38, z = (r() - 0.5) * 30, o = mesh(new THREE.CircleGeometry(0.95 + r() * 0.5, 5 + Math.floor(r() * 3)).rotateX(-Math.PI / 2), r() < 0.14 ? m.cobalt : tile, x, 0.48 + i * 0.002, z); o.rotation.y = r() * 6; root.add(o); }
  for (const [x, z, a, b] of [[13, -8, 5.2, 4.4], [-14.5, 10, 4.6, 3.6], [-16, -11, 2.8, 2.4], [14, 12.5, 2.6, 1.9]] as const) { root.add(mesh(cyl(1, 1.06, 0.3, 26).scale(a + 0.5, 1, b + 0.5), tile, x, 0.5, z), mesh(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2).scale(a, 1, b), m.water, x, 0.71, z)); }
  // 본전: 반쯤 묻힌 큰 항아리. 배에 문이 있고 목에서 물이 넘쳐 아래 사발로 떨어진다
  const hq = add(root, -7, 0.4, -5); hq.add(mesh(cyl(7.4, 7.9, 0.9, 30), tile, 0, 0.45, 0), mesh(hoop(7.45, 0.2, 28, 3), m.cobalt, 0, 0.9, 0), mesh(new THREE.CircleGeometry(6.9, 30).rotateX(-Math.PI / 2), m.water, 0, 1.02, 0));
  hq.add(mesh(lathe([[3.9, 0.6], [5.2, 2.2], [5.9, 4.6], [5.6, 7], [4.1, 9.2], [2.7, 10.4], [2.5, 11.6], [3.3, 12.8], [2.8, 12.8], [2.1, 11.6]], 22), m.glaze)); for (const [y, q, t] of [[2.6, 5.4, 0.2], [4.6, 5.94, 0.14], [7.2, 5.52, 0.2], [12.75, 3.1, 0.26]] as const) hq.add(mesh(hoop(q, t, 24, 3), m.cobalt, 0, y, 0)); for (const y of [10.2, 10.6, 11]) hq.add(mesh(hoop(2.86 - (y - 10.2) * 0.3, 0.22, 16, 3), m.rope, 0, y, 0));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; hq.add(mesh(new THREE.SphereGeometry(0.46, 6, 4).scale(0.5, 1.25, 1).rotateY(-a), m.cobalt, Math.cos(a) * 5.86, 5.9, Math.sin(a) * 5.86)); }
  hq.add(mesh(new THREE.SphereGeometry(2.5, 16, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1), m.water, 0, 12.3, 0)); for (let i = 0; i < 6; i++) { const a = 0.7 + i * 1.05; limb(hq, V(Math.cos(a) * 3, 12.7, Math.sin(a) * 3), V(Math.cos(a) * 5.3, 8.4, Math.sin(a) * 5.3), 0.32, 0.26, m.water, 6); limb(hq, V(Math.cos(a) * 5.3, 8.4, Math.sin(a) * 5.3), V(Math.cos(a) * 6.3, 1, Math.sin(a) * 6.3), 0.26, 0.34, m.water, 6); hq.add(mesh(new THREE.SphereGeometry(0.62, 7, 3).scale(1, 0.5, 1), m.foam, Math.cos(a) * 6.3, 1, Math.sin(a) * 6.3)); }
  const door = add(hq, 5.3, 0.9, 0); door.add(mesh(box(1.3, 3.5, 0.5), m.glaze2, 0, 1.75, -1.25), mesh(box(1.3, 3.5, 0.5), m.glaze2, 0, 1.75, 1.25), mesh(box(1.5, 0.5, 3.3), m.cobalt, 0, 3.7, 0), lit(box(0.3, 3.1, 1.9), ember(0xffc27a, 0.8), 0.35, 1.6, 0)); for (let i = 0; i < 3; i++) hq.add(mesh(box(1, 0.5 - i * 0.14, 3.6), tile, 6.9 + i * 0.95, 0.75 - i * 0.2, 0));
  // 깨진 자리를 금으로 때운 줄
  for (const [a, y0] of [[0.9, 7.6], [2.6, 5.4], [-0.9, 6.6]] as const) { let p = V(Math.cos(a) * 5.55, y0, Math.sin(a) * 5.55); for (let i = 1; i < 5; i++) { const b = a + (i % 2 ? 0.1 : -0.04), y = y0 - i * 0.95, q = 5.55 + Math.sin(i) * 0.12 + (y < 3 ? -0.5 : 0.32), n = V(Math.cos(b) * q, y, Math.sin(b) * q); limb(hq, p, n, 0.09, 0.07, m.crack, 3); p = n; } }
  // 가마: 그릇을 굽는 흙 둥근지붕, 아궁이 불빛과 굴뚝, 앞에 늘어놓은 새 그릇
  const kiln = add(root, 13.4, 0.42, 3.2, -0.3); kiln.position.set(-15.4, 0.42, 2.6); kiln.add(mesh(new THREE.SphereGeometry(2.7, 16, 6, 0, TAU, 0, Math.PI / 2).scale(1.15, 0.95, 1), m.clay, 0, 0, 0), mesh(cyl(0.55, 0.75, 2.6, 10), m.clay2, -1.6, 3, 0), mesh(hoop(3, 0.24, 16, 3), m.clay2, 0, 0.16, 0), mesh(cyl(1.05, 1.05, 0.6, 14).rotateZ(Math.PI / 2), m.clay2, 2.72, 0.95, 0), lit(cyl(0.78, 0.78, 0.66, 14).rotateZ(Math.PI / 2), ember(0xff9a48, 1.1), 2.76, 0.95, 0));
  for (let i = 0; i < 6; i++) farVessel(kiln, m, 4.2 + (i % 3) * 1.2, 0, -1.3 + Math.floor(i / 3) * 1.5, 0.5, 0.66, 'cup', i % 3 ? 'glaze' : 'clay', i % 2 === 0);
  // 물을 나눠 담은 항아리 줄
  for (const [x, z, q, h, c] of [[2.6, -13, 1.5, 3, 0], [5.6, -13.6, 1.2, 2.4, 1], [0, -13.4, 1.1, 2.2, 1], [18, -1.6, 1.1, 2.3, 0], [17.6, -14, 1.6, 3.2, 1], [8.4, -12.8, 0.9, 1.8, 0], [-3, 13.4, 1.2, 2.4, 1], [-5.4, 13.8, 0.9, 1.8, 0]] as const) farVessel(root, m, x, 0.44, z, q, h, 'jar', c ? 'clay' : 'glaze', true, 10);
  // 못 가운데의 사발 셋
  const well = add(root, 13, 0.6, -8); farVessel(well, m, 0, 0, 0, 2.5, 1.5, 'cup', 'glaze', true, 20); farVessel(well, m, 0, 1.5, 0, 1.5, 1.1, 'cup', 'clay', true, 16); farVessel(well, m, 0, 2.6, 0, 0.8, 0.8, 'cup', 'glaze', true, 10); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; limb(well, V(Math.cos(a) * 1.5, 2.6, Math.sin(a) * 1.5), V(Math.cos(a) * 1.9, 1.3, Math.sin(a) * 1.9), 0.12, 0.1, m.water, 4); limb(well, V(Math.cos(a) * 2.5, 1.5, Math.sin(a) * 2.5), V(Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9), 0.15, 0.12, m.water, 4); }
  // 마당 자리: 물결 무늬 둥근 접시
  const pad = add(root, 4.5, 0.46, 8.6); pad.add(mesh(cyl(4.9, 5.1, 0.24, 30), m.glaze, 0, 0.12, 0), mesh(hoop(4.6, 0.16, 24, 3), m.cobalt, 0, 0.26, 0), mesh(hoop(3.1, 0.1, 20, 3), m.cobalt, 0, 0.26, 0), mesh(hoop(1.6, 0.1, 14, 3), m.cobalt, 0, 0.26, 0), lit(cyl(0.6, 0.6, 0.1, 16), m.core, 0, 0.27, 0));
  // 담: 물을 채운 도자기 담장과 사이의 단지, 밧줄
  around(4.2, (x, z, a, i) => { const g = add(root, x, 0.2, z, a); g.add(mesh(box(4.1, 1.2, 0.95), i % 2 ? m.glaze : m.glaze2, 0, 0.7, 0), mesh(box(4.14, 0.2, 1.02), m.cobalt, 0, 1.2, 0), mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.9, 6, 1, true).rotateZ(Math.PI / 2), m.water, 0, 1.4, 0)); farVessel(g, m, 2.1, 0.1, 0, 0.68, 2.2, i % 2 ? 'jar' : 'cup', i % 2 ? 'clay' : 'glaze'); });
  const gate = add(root, 20.6, 0.2, 4); for (const s of [-1, 1]) { gate.add(mesh(lathe([[1, 0], [1.1, 0.3], [0.7, 0.8], [0.66, 3.9], [0.95, 4.5], [0.95, 4.9]], 12), m.glaze, 0, 0, s * 3)); for (const y of [0.9, 2.4, 3.8]) gate.add(mesh(hoop(0.72, 0.1, 12, 3), m.cobalt, 0, y, s * 3)); farVessel(gate, m, 0, 4.8, s * 3, 0.85, 0.9, 'cup'); } for (let i = 0; i < 8; i++) { const q = (k: number) => V(0, 5.5 + Math.sin((k / 8) * Math.PI) * 1.7, -3 + (k / 8) * 6); limb(gate, q(i), q(i + 1), 0.3, 0.3, m.water, 6); gate.add(mesh(new THREE.SphereGeometry(0.31, 6, 3), m.water, 0, q(i + 1).y, q(i + 1).z)); }
  // 움직이는 것: 항아리 위에 뜬 큰 물방울과 그 둘레를 도는 도자기 조각
  const live = new THREE.Group(); live.position.set(-7, 15.4, -5); root.add(live); const big = mesh(drop(1.5, 3.6, 14), m.water, 0, -0.9, 0); live.add(big, lit(new THREE.SphereGeometry(0.6, 12, 9), m.core, 0, 0.6, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, o = shard(m, 1, 1.4, 0.14); o.position.set(Math.cos(a) * 2.9, 0.4 + Math.sin(i * 2.1) * 0.5, Math.sin(a) * 2.9); o.rotation.set(0.2, -a, 0.2, 'YXZ'); live.add(o); }
  return { root, live, pose: (t) => { live.rotation.y = t * 0.3; live.position.y = 15.4 + Math.sin(t * 1.1) * 0.35; const q = 1 + Math.sin(t * 2.2) * 0.05; big.scale.set(q, 2 - q, q); } };
}

const BUILD: Partial<Record<Origin, (root: THREE.Group) => BaseKit>> = { 공생: bioBase, 서리: frostBase, 고철: scrapBase, 위상: phaseBase, 잔향: echoBase, 심층: deepBase, 천인: celestialBase, 항성: solarBase, 폭풍: stormBase, 파수: shrineBase, 물결: tideBase };
export const BASE_ORIGINS = Object.keys(BUILD) as Origin[];

/** 그 기원의 본기지. 강철이나 모르는 기원이면 null (전부터 쓰던 군사 기지를 세운다) */
export function buildOriginBase(origin?: Origin): BaseKit | null {
  const f = origin && BUILD[origin];
  return f ? f(new THREE.Group()) : null;
}
