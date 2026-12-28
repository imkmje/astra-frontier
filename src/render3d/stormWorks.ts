/**
 * 폭풍족 방어 시설 (5.190). 앞이 +x, 위가 +y. ph 는 동작 위상(-1 = 멈춤).
 *  - 번개 기둥(앞): 돌무더기에 박은 구리 기둥. 굵은 구리 줄을 층층이 감았고, 갈라진 두 뿔 사이에 번개 구슬이 뜬다.
 *  - 돛대 망루(뒤): 배에서 떼어 온 돛대와 망대. 비껴 선 돛 두 폭, 난간 두른 망대에 작살포.
 */
import * as THREE from 'three';
import { hull, lit, mesh, ngon, prism, slab, tube, type P2 } from './shapeKit';
import { coil, jar, sailCloth, stormMats } from './stormKit';
import { TAU, V } from './trooperKit';

type Build = (ph: number) => THREE.Group;
const rubble = (g: THREE.Object3D, m: THREE.Material, r: number, n: number, s: number) => {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (i % 3) * 0.2, k = s * (0.75 + ((i * 7) % 5) * 0.12), o = mesh(new THREE.DodecahedronGeometry(k, 0), m, Math.cos(a) * r, k * 0.42, Math.sin(a) * r); o.rotation.set(i, i * 2.1, i * 0.7); o.scale.y = 0.72; g.add(o); }
};

export const boltPillar: Build = (ph) => {
  const g = new THREE.Group(), m = stormMats(), p = ph >= 0 ? ph : 0;
  g.add(mesh(slab(ngon(10, 0.98, 0.98), 0.1, 0.03), m.wood2, 0, 0, 0)); rubble(g, m.iron, 0.86, 11, 0.2);
  g.add(mesh(hull([[ngon(8, 0.62, 0.62), 0.1], [ngon(8, 0.5, 0.5), 0.34], [ngon(8, 0.3, 0.3), 0.5]]), m.copper2));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, c = Math.cos(a), s = Math.sin(a); tube(g, V(c * 0.86, 0.1, s * 0.86), V(c * 0.2, 1.05, s * 0.2), 0.055, 0.04, m.copper2, 6); g.add(mesh(new THREE.SphereGeometry(0.085, 7, 5), m.copper, c * 0.86, 0.14, s * 0.86)); }
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.7, 9), m.copper2, 0, 1.2, 0));
  for (const [y, r, n] of [[0.62, 0.29, 4], [1.1, 0.25, 4], [1.56, 0.21, 3]] as const) { coil(g, m, 0, y, 0, r, n, 0.085, 0.036); g.add(mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.28, 0.05, 10), m.patina, 0, y + n * 0.085 + 0.01, 0)); }
  // 두 뿔과 번개 구슬
  for (const s of [-1, 1]) { const o = mesh(prism([[-0.09, 0], [0.08, 0], [0.1, 0.22], [0.3, 0.5], [0.24, 0.9], [0.16, 0.62], [0.0, 0.34]], 0.12, 0.018), m.copper, 0, 1.98, 0); o.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(o); }
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.16, 9), m.copper, 0, 2.02, 0));
  const orb = new THREE.Group(); orb.position.set(0, 2.56, 0); orb.rotation.set(0.5, p * TAU, 0.3); orb.scale.setScalar(1 + Math.sin(p * TAU * 2) * 0.09); g.add(orb);
  orb.add(lit(new THREE.IcosahedronGeometry(0.15, 1), m.spark)); orb.add(mesh(new THREE.TorusGeometry(0.23, 0.018, 4, 16), m.copper)); orb.add(mesh(new THREE.TorusGeometry(0.23, 0.018, 4, 16).rotateY(Math.PI / 2), m.copper));
  // 앞쪽 구리 방패판과 전기병
  g.add(mesh(prism([[0.52, 0.12], [0.62, 0.12], [0.54, 0.86], [0.44, 0.94]], 0.66, 0.02), m.copper)); g.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.42), m.volt, 0.585, 0.56, 0));
  for (const s of [-1, 1]) jar(g, m, -0.52, 0.1, s * 0.34, 0.12, 0.4);
  return g;
};

export const mastTower: Build = (ph) => {
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0, sw = walk ? Math.sin(ph * TAU) : 0;
  // 받침: 뒤집은 뱃바닥
  const boat: P2[] = [[1.05, 0], [0.7, 0.5], [-0.1, 0.72], [-0.82, 0.5], [-0.92, 0], [-0.82, -0.5], [-0.1, -0.72], [0.7, -0.5]];
  const sc = (k: number) => boat.map(([x, z]) => [x * k, z * k] as P2);
  g.add(mesh(hull([[sc(1.04), 0], [sc(1.0), 0.16], [sc(0.72), 0.4], [sc(0.34), 0.52]]), m.wood)); g.add(mesh(hull([[sc(1.07), 0.02], [sc(1.06), 0.09]]), m.copper)); g.add(mesh(prism([[-0.9, 0.08], [1.1, 0.08], [0.8, 0.36], [0.2, 0.6], [-0.4, 0.58], [-0.86, 0.3]], 0.07, 0.015), m.copper2));
  for (const s of [-1, 1]) { tube(g, V(-0.05, 0.42, s * 0.42), V(0, 1.7, s * 0.06), 0.05, 0.036, m.wood2, 6); tube(g, V(s * 0.6, 0.3, 0), V(0, 1.5, 0), 0.045, 0.034, m.wood2, 6); }
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.9, 8), m.wood, 0, 1.75, 0));
  for (const y of [0.8, 1.35, 2.5]) g.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 8), m.copper, 0, y, 0));
  // 망대: 둥근 바닥과 난간, 작살포
  g.add(mesh(hull([[ngon(10, 0.16, 0.16), 1.62], [ngon(10, 0.46, 0.46), 1.82], [ngon(10, 0.48, 0.48), 1.88]]), m.wood2)); g.add(mesh(new THREE.TorusGeometry(0.46, 0.028, 4, 18).rotateX(Math.PI / 2), m.copper, 0, 2.12, 0));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 5), m.copper2, Math.cos(a) * 0.45, 2.0, Math.sin(a) * 0.45)); }
  const gun = new THREE.Group(); gun.position.set(0.34, 2.2, 0); gun.rotation.z = -0.1; g.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.5, 9).rotateZ(-Math.PI / 2), m.copper2, 0.06, 0, 0)); gun.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 5).rotateZ(-Math.PI / 2), m.iron, 0.34, 0.01, 0));
  gun.add(mesh(prism([[0.62, -0.05], [0.66, 0.07], [0.86, 0.01], [0.66, -0.05]], 0.045, 0.008), m.copper)); for (const s of [-1, 1]) tube(gun, V(0.26, 0, 0), V(0.12, 0, s * 0.26), 0.02, 0.012, m.copper, 5);
  // 돛 두 폭: 뒤쪽으로 비껴 서서 위에서 봐도 폭이 보인다
  const top = 3.12, puff = 0.24 + sw * 0.03;
  tube(g, V(-0.06, top - 0.06, -0.78), V(-0.06, top - 0.06, 0.78), 0.032, 0.032, m.wood2, 6); tube(g, V(-0.2, 2.34, -0.94), V(-0.2, 2.34, 0.94), 0.03, 0.03, m.wood2, 6);
  sailCloth(g, m.sail, V(-0.07, top - 0.09, -0.74), V(-0.07, top - 0.09, 0.74), V(-0.22, 2.37, 0.9), V(-0.22, 2.37, -0.9), V(-puff, 0, 0), 6, 5);
  sailCloth(g, m.sail2, V(-0.1, top - 0.32, -0.79), V(-0.1, top - 0.32, 0.79), V(-0.16, top - 0.5, 0.83), V(-0.16, top - 0.5, -0.83), V(-puff - 0.02, 0, 0), 6, 1, [0.32, 0.56]);
  sailCloth(g, m.sail, V(-0.05, 2.28, 0), V(-0.05, 2.24, 0.02), V(-0.98, 0.62, 0.2), V(-0.12, 0.98, 0), V(0, 0, 0.2 + sw * 0.03), 5, 5);
  for (const [x, z] of [[0.82, 0.3], [0.82, -0.3], [-0.72, 0.42], [-0.72, -0.42]] as const) tube(g, V(x, 0.2, z), V(0, top, 0), 0.011, 0.011, m.rope, 4);
  // 돛대 끝: 바람개비 깃과 전기 구슬
  g.add(lit(new THREE.SphereGeometry(0.07, 7, 5), m.spark, 0, 3.34, 0)); coil(g, m, 0, 3.16, 0, 0.06, 3, 0.045, 0.016);
  const flag = mesh(prism([[0, 0.09], [-0.5, 0.03 + sw * 0.03], [-0.36, 0], [-0.5, -0.05 + sw * 0.03], [0, -0.09]], 0.012, 0.003), m.sail2, -0.03, 3.46, 0); flag.rotation.y = 0.3 + sw * 0.15; g.add(flag); tube(g, V(0, 3.3, 0), V(0, 3.6, 0), 0.014, 0.01, m.copper, 5);
  return g;
};
