/**
 * 파수대 방어 시설 (5.193). 앞이 +x, 위가 +y. ph 는 동작 위상(-1 = 멈춤).
 *  - 선돌(앞): 땅에서 솟은 높은 돌기둥. 가운데가 문처럼 갈라져 있고 그 틈에서 금빛이 새어 나온다. 머리 위에 작은 돌이 떠서 돈다.
 *  - 옛 제단(뒤): 세 단 층계 위 두 기둥 사이에 금빛 고리 원반이 돈다. 뒤에는 던질 돌덩이가 쌓여 있다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, ngon, prism, slab, type P2 } from './shapeKit';
import { block, moss, sq, stoneMats } from './stoneKit';
import { TAU } from './trooperKit';

type Build = (ph: number) => THREE.Group;

export const standStone: Build = (ph) => {
  const g = new THREE.Group(), m = stoneMats(), p = ph >= 0 ? ph : 0;
  g.add(mesh(slab(ngon(9, 0.98, 0.98, 0.2), 0.12, 0.03), m.stone3)); g.add(mesh(slab(ngon(8, 0.78, 0.78, 0.1), 0.14, 0.03), m.stone2, 0, 0.12, 0));
  for (let i = 0; i < 7; i++) { const a = 0.5 + (i / 7) * TAU, k = 0.14 + (i % 3) * 0.045; const o = mesh(hull([[sq(k, k * 0.8), 0], [sq(k, k * 0.8), k * 1.5, 0.7]]), i % 2 ? m.stone2 : m.stone3, Math.cos(a) * 0.84, 0.06, Math.sin(a) * 0.84); o.rotation.set(0.1 * (i % 3 - 1), a * 2, 0.12 * (i % 2 ? 1 : -1)); g.add(o); }
  // 갈라진 두 쪽 기둥: 바깥은 곧고 안쪽은 비스듬하다
  for (const s of [-1, 1]) {
    const half: P2[] = [[0.06, 0], [0.42, 0], [0.4, 1.2], [0.33, 2.2], [0.2, 2.62 - (s > 0 ? 0.18 : 0)], [0.09, 2.3], [0.05, 1.2]];
    const o = mesh(prism(half, 0.52, 0.035).rotateY(Math.PI / 2), m.stone, 0, 0.24, 0); if (s < 0) o.scale.z = -1; g.add(o);
    for (const [y, w] of [[0.62, 0.43], [1.62, 0.39]] as const) g.add(mesh(new THREE.BoxGeometry(0.6, 0.09, w - 0.04), m.gold, 0, y, s * (w / 2 + 0.05)));
    for (const [y, l] of [[0.98, 0.42], [1.34, 0.3], [2.0, 0.26]] as const) g.add(lit(new THREE.BoxGeometry(0.03, 0.035, l * 0.6), m.glow, 0.295, y, s * 0.24));
  }
  g.add(lit(new THREE.BoxGeometry(0.2, 2.1, 0.1), m.glow, 0, 1.3, 0)); g.add(lit(new THREE.BoxGeometry(0.44, 0.22, 0.13), m.core, 0.06, 1.98 + Math.sin(p * TAU) * 0.05, 0));
  // 떠 있는 머릿돌
  const t = new THREE.Group(); t.position.set(0, 3.12 + Math.sin(p * TAU) * 0.06, 0); t.rotation.y = p * TAU / 2; g.add(t);
  t.add(mesh(new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.35, 1), m.stone)); t.add(mesh(new THREE.TorusGeometry(0.29, 0.026, 4, 14).rotateX(Math.PI / 2), m.gold)); t.add(lit(new THREE.OctahedronGeometry(0.09, 0), m.core, 0, 0.32, 0));
  moss(g, m, 0.5, 0.27, 0.42, 0.18); moss(g, m, -0.4, 0.27, -0.5, 0.2); moss(g, m, -0.12, 2.62, 0.24, 0.1);
  return g;
};

export const oldAltar: Build = (ph) => {
  const g = new THREE.Group(), m = stoneMats(), p = ph >= 0 ? ph : 0;
  for (const [r, y, h, mat] of [[1.06, 0, 0.16, m.stone3], [0.88, 0.16, 0.16, m.stone2], [0.7, 0.32, 0.18, m.stone]] as const) g.add(mesh(slab(sq(r, r, r * 0.28), h, 0.025), mat, 0, y, 0));
  g.add(mesh(slab(sq(0.73, 0.73, 0.2), 0.04, 0.01), m.gold, 0, 0.44, 0));
  for (let i = 0; i < 3; i++) block(g, m.stone2, 0.86 + i * 0.14, 0, 0, 0.16, 0.34, 0.36 - i * 0.12, 1);
  for (const s of [-1, 1]) {
    block(g, m.stone2, -0.05, 0.48, s * 0.62, 0.22, 0.2, 0.2, 0.9); block(g, m.stone, -0.05, 0.66, s * 0.62, 0.17, 0.15, 1.16, 0.9); block(g, m.gold, -0.05, 1.78, s * 0.62, 0.2, 0.18, 0.08, 1);
    g.add(mesh(prism([[-0.2, 0], [0.18, 0], [0.14, 0.2], [-0.02, 0.44], [-0.16, 0.24]], 0.26, 0.02), m.stone, -0.05, 1.86, s * 0.62));
    g.add(lit(new THREE.BoxGeometry(0.03, 0.72, 0.05), m.glow, 0.125, 1.24, s * 0.62)); moss(g, m, 0.1 * s, 0.52, s * 0.78, 0.13);
  }
  // 도는 원반: 바깥 고리 · 안 고리 · 살 여섯 · 가운데 심
  const d = new THREE.Group(); d.position.set(-0.05, 1.3, 0); d.rotation.x = p * TAU / 6 * 2; g.add(d);
  d.add(mesh(new THREE.TorusGeometry(0.42, 0.05, 5, 24).rotateY(Math.PI / 2), m.gold)); d.add(lit(new THREE.TorusGeometry(0.27, 0.02, 4, 20).rotateY(Math.PI / 2), m.glow));
  for (let i = 0; i < 6; i++) { const o = mesh(prism([[-0.03, 0.1], [0.03, 0.1], [0.02, 0.4], [-0.02, 0.4]], 0.05, 0.006), m.stone); o.rotation.x = (i / 6) * TAU; d.add(o); }
  d.add(lit(new THREE.IcosahedronGeometry(0.11, 1), m.core));
  // 뒤에 쌓은 돌덩이와, 던질 돌 하나가 떠 있다
  for (const [x, y, z, r] of [[-0.62, 0.62, 0.26, 0.17], [-0.6, 0.62, -0.2, 0.19], [-0.66, 0.9, 0.04, 0.15]] as const) { const o = mesh(new THREE.DodecahedronGeometry(r, 0), m.stone2, x, y, z); o.rotation.set(x * 9, y * 7, z * 5); g.add(o); }
  const o = mesh(new THREE.DodecahedronGeometry(0.17, 0), m.stone, -0.05, 2.36 + Math.sin(p * TAU) * 0.07, 0); o.rotation.set(p * TAU * 0.5, p * TAU, 0); g.add(o); g.add(lit(new THREE.TorusGeometry(0.25, 0.016, 4, 16).rotateX(Math.PI / 2), m.glow, -0.05, 2.36 + Math.sin(p * TAU) * 0.07, 0));
 
  return g;
};
