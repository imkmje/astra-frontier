/**
 * 물결족 방어 시설 (7.0). 앞이 +x, 위가 +y. ph 는 동작 위상(-1 = 멈춤).
 *  - 물살 항아리(앞): 받침돌 위에 비스듬히 누운 큰 도자기 항아리. 입에서 물줄기를 쏜다.
 *  - 샘 사발(뒤): 세 단으로 쌓인 사발에서 물이 넘쳐 흐르고, 맨 위에 물덩이 하나가 떠 있다.
 */
import * as THREE from 'three';
import { TAU, V, lit, mesh, ngon, slab, tube } from './shapeKit';
import { bead, cup, drop, hoop, jar, lathe, shard, waterMats } from './waterKit';

type Build = (ph: number) => THREE.Group;

export const tideJar: Build = (ph) => {
  const out = new THREE.Group(), g = new THREE.Group(), m = waterMats(), p = ph >= 0 ? ph : 0; g.scale.setScalar(1.4); out.add(g); // 다른 기원의 포탑과 키를 맞춘다
  g.add(mesh(slab(ngon(12, 1, 1, 0.1), 0.14, 0.03), m.glaze2)); g.add(mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.06, 20), m.water, 0, 0.16, 0)); g.add(mesh(hoop(0.9, 0.06, 24), m.cobalt, 0, 0.17, 0));
  for (const s of [-1, 1]) { g.add(mesh(lathe([[0.2, 0], [0.22, 0.06], [0.14, 0.2], [0.13, 0.72], [0.19, 0.86], [0.19, 0.96]], 12), m.glaze, 0.02, 0.14, s * 0.66), mesh(hoop(0.15, 0.022, 14, 5), m.cobalt, 0.02, 0.62, s * 0.66)); tube(g, V(0.02, 1.06, s * 0.74), V(0.02, 1.06, s * 0.46), 0.07, 0.07, m.rope, 8); }
  const J = new THREE.Group(); J.position.set(0, 1.1, 0); J.rotation.z = -1.02 + Math.sin(p * TAU) * 0.04; g.add(J); jar(J, m, 0, -0.66, 0, 0.56, 1.34, 'glaze'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; J.add(mesh(new THREE.SphereGeometry(0.055, 7, 5), m.cobalt, Math.cos(a) * 0.52, 0.18, Math.sin(a) * 0.52)); }
  J.updateMatrix(); const o = V(0, 0.74, 0).applyMatrix4(J.matrix); bead(g, m, o, 0.2 + Math.sin(p * TAU) * 0.03, 'core'); g.add(mesh(new THREE.SphereGeometry(0.3, 12, 9), m.water, o.x, o.y, o.z)); for (let i = 0; i < 5; i++) { const q = (i / 5 + p) % 1; bead(g, m, V(o.x + 0.1, o.y - 0.1 - q * 1.0, (i % 2 ? 0.06 : -0.06)), 0.05 * (1.2 - q)); }
  for (let i = 0; i < 4; i++) { const a = 1.9 + i * 0.85, s = shard(m, 0.34, 0.5, 0.05); s.position.set(Math.cos(a) * 0.86, 0.34, Math.sin(a) * 0.86); s.rotation.set(0, -a, 0.3, 'YXZ'); g.add(s); } return out;
};

export const springBowl: Build = (ph) => {
  const g = new THREE.Group(), m = waterMats(), p = ph >= 0 ? ph : 0;
  g.add(mesh(slab(ngon(14, 1.04, 1.04), 0.12, 0.03), m.glaze2));
  // 아래에서 위로 작아지는 사발 셋과 사이의 기둥, 넘쳐흐르는 물줄기
  g.add(mesh(lathe([[1.03, 0.1], [1.03, 0.17], [1.0, 0.2], [0.99, 0.52], [0.95, 0.53]], 22), m.glaze)); // 맨 아래 사발의 겉벽: 아래를 향한 면이 까맣게 보이지 않게 세운 벽으로 두른다
  let y = 0.12; for (const [r, h, mat] of [[0.96, 0.42, 'glaze'], [0.66, 0.34, 'clay'], [0.4, 0.28, 'glaze']] as const) {
    cup(g, m, 0, y, 0, r, h, mat); const top = y + h; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r, q = (p + i * 0.37) % 1; tube(g, V(Math.cos(a) * r * 0.96, top + 0.02, Math.sin(a) * r * 0.96), V(Math.cos(a) * r * 1.1, top - h * 0.8, Math.sin(a) * r * 1.1), 0.036, 0.02, m.water, 6); bead(g, m, V(Math.cos(a) * r * (1.02 + q * 0.1), top - q * h * 0.9, Math.sin(a) * r * (1.02 + q * 0.1)), 0.035, 'foam'); }
    g.add(mesh(lathe([[r * 0.3, 0], [r * 0.2, 0.1], [r * 0.2, 0.24], [r * 0.34, 0.34]], 12), m.cobalt, 0, top - 0.08, 0)); y = top + 0.2;
  }
  const b = Math.sin(p * TAU) * 0.07; g.add(mesh(drop(0.3, 0.72), m.water, 0, y + 0.06 + b, 0), lit(new THREE.SphereGeometry(0.13, 10, 8), m.core, 0, y + 0.34 + b, 0)); g.add(mesh(hoop(0.42, 0.028, 22, 5), m.glaze, 0, y + 0.34 - b, 0)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + p * TAU; bead(g, m, V(Math.cos(a) * 0.42, y + 0.34 - b, Math.sin(a) * 0.42), 0.06, 'gold'); }
  for (const s of [-1, 1]) jar(g, m, -0.72, 0.1, s * 0.86, 0.2, 0.44); return g;
};
