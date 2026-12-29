/**
 * 칼릭스 부대 (파수대: 성소의 벽을 새기던 돌 파수꾼, 5.194). 앞이 +x, 위가 +y. 도르의 병력과 같은 돌이지만 온몸에 글줄이 새겨져 있다.
 *  - cx_stele 비석병: 제 키만 한 비석을 등에 지고 다니다, 싸울 때 두 손으로 잡아 어깨 너머로 내리찍는다.
 *  - cx_ray 광선 사수: 가늘고 등이 굽었다. 고리 모양 돌 틀 안에 뜬 돌 렌즈를 두 손으로 들고 금빛 광선을 쏜다.
 *  - cx_tower 기록탑: 세 다리로 걷는 층층 돌탑. 꼭대기에 돌판 여섯 장이 돌고, 쏠 때 한 줄로 모인다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, ngon, prism, step, tube, type P2 } from '../shapeKit';
import { block, moss, sq, stele, stoneMats, type StoneMats } from '../stoneKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, legs, upperBody, w2 } from '../trooperKit';

/** 새긴 글줄: +x 를 보는 면에 가로로 짧고 긴 획. n 줄 (길이는 줄마다 다르다) */
function script(p: THREE.Object3D, m: StoneMats, x: number, y: number, z: number, w: number, h: number, n: number, face = 1, glowAt = -1): void {
  for (let i = 0; i < n; i++) {
    const len = w * (0.55 + 0.45 * (((i * 7 + 3) % 5) / 4)), o = lit(new THREE.BoxGeometry(0.012, (h / n) * 0.36, len), i === glowAt ? m.core : m.glow, x, y + h * (0.5 - (i + 0.5) / n), z + (w - len) * 0.5 * (i % 2 ? 1 : -1));
    o.scale.x = face; p.add(o);
  }
}
/** 몸통: 도르의 병력보다 길쭉하고, 가슴에 문양 대신 글줄이 있다 */
function torso(up: THREE.Object3D, m: StoneMats, w: number, d: number, h: number): void {
  block(up, m.stone2, 0, -0.12, 0, d * 0.86, w * 0.74, 0.2, 0.9);
  up.add(mesh(hull([[sq(d * 0.62, w * 0.56), 0.06], [sq(d * 0.62, w * 0.56), 0.2]]), m.gap)); up.add(lit(new THREE.BoxGeometry(d * 1.3, 0.03, w * 1.14), m.glow, 0, 0.125, 0));
  up.add(mesh(hull([[sq(d * 0.78, w * 0.72), 0.17], [sq(d * 1.05, w), 0.17 + (h - 0.17) * 0.5], [sq(d * 1.1, w * 1.04), 0.17 + (h - 0.17) * 0.8], [sq(d * 0.78, w * 0.8), h]]), m.stone));
  script(up, m, d * 1.1, 0.17 + (h - 0.17) * 0.56, 0, w * 1.15, (h - 0.17) * 0.5, 4);
}
const pad = (up: THREE.Object3D, m: StoneMats, y: number, z: number, r: number) => {
  const s = Math.sign(z), o = new THREE.Group(); o.position.set(0, y, z); o.rotation.x = s * 0.34; up.add(o);
  block(o, m.stone, 0, -r * 0.5, 0, r * 0.95, r * 0.75, r * 0.85, 0.8); block(o, m.stone2, 0, r * 0.3, 0, r * 0.7, r * 0.55, r * 0.4, 0.8);
};

/* ═════════════ 비석병 ═════════════ */

function bearer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.024), hipY = 0.8 + bob - 0.07 * k.on;
  legs(g, ph, { hipY, hipX: 0.1 * k.on * k.lunge, hipZ: 0.16, footZ: 0.2, L1: 0.39, L2: 0.38, w: 0.125, stride: 0.5, duty: 0.65, lift: 0.11, split: 0.2 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.gold, boot3: [0.36, 0.21, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.14, 0.14, -0.38), 0.05); up.rotation.y += k.n(0, 0.12, -0.08);
  torso(up, m, 0.31, 0.21, 0.7);
  for (const s of [-1, 1]) pad(up, m, 0.66, s * 0.37, 0.17);
  for (const z of [-0.12, 0.12]) { const o = mesh(prism([[-0.02, 0], [0.02, 0], [0.018, -0.3], [-0.018, -0.34]], 0.19, 0.008), z > 0 ? m.stone : m.stone2, 0.19, 0.02, z); o.rotation.z = 0.14 + sw * 0.07 * Math.sign(z); up.add(o); }
  up.add(mesh(hull([[sq(0.09, 0.09), 0.66], [sq(0.09, 0.09), 0.78]]), m.gap, 0.03, 0, 0)); stele(up, m, 0.05, 0.75, 0.135, 0.34, 'flat');
  up.updateMatrixWorld(true);
  // 비석: 걸을 때는 등에 비스듬히 지고, 칠 때는 머리 위로 넘겨 앞을 내리찍는다
  const T = new THREE.Group(); T.position.set(k.n(-0.2, -0.16, 0.62), k.n(1.02, 1.72, 0.98) + bob, k.n(0, 0, 0)); T.rotation.set(sw * 0.025, 0, k.n(0.2, 0.62, -1.62)); g.add(T);
  const outline: P2[] = [[-0.31, -0.42], [0.31, -0.42], [0.33, 0.86], [0.27, 1.02], [0.13, 1.12], [0, 1.15], [-0.13, 1.12], [-0.27, 1.02], [-0.33, 0.86]];
  const cut = (s: number, th: number) => prism(outline.map(([x, y]) => [x * s, 0.3 + (y - 0.3) * s] as P2), th, 0.02).rotateY(Math.PI / 2);
  T.add(mesh(cut(1, 0.2), m.stone2)); T.add(mesh(cut(0.88, 0.25), m.stone)); T.add(mesh(cut(0.93, 0.215), m.gold)); block(T, m.stone3, 0, -0.56, 0, 0.17, 0.4, 0.16, 0.86);
  for (const f of [-1, 1]) script(T, m, 0.128 * f, 0.36, 0, 0.42, 1.1, 7, 1, 2);
  for (const z of [-0.37, 0.37]) T.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), m.stone3, 0, -0.12, z)); moss(T, m, 0.02, 1.1, 0.16, 0.09); moss(T, m, -0.04, 0.95, -0.24, 0.07);
  T.updateMatrixWorld(true);
  for (const s of [-1, 1]) arm(g, w2(up, 0, 0.6, s * 0.35), T.localToWorld(V(0, -0.14, s * 0.37)), 0.35, 0.36, V(k.on > 0.5 ? 0.4 : -0.6, -1, s * 0.9), 0.1, m.stone2, m.stone, m.stone3, 0.09);
  return g;
}

/* ═════════════ 광선 사수 ═════════════ */

function ray(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.028), hipY = 0.86 + bob - 0.05 * k.on;
  legs(g, ph, { hipY, hipX: -0.04 * k.on, hipZ: 0.115, footZ: 0.16, L1: 0.42, L2: 0.4, w: 0.085, stride: 0.58, duty: 0.62, lift: 0.13, split: 0.2 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.gold, boot3: [0.3, 0.16, 0.11] });
  const up = upperBody(g, ph, hipY, k.n(-0.12, -0.14, 0.08), 0.06); up.rotation.y += k.n(0.05, 0.1, 0.1);
  torso(up, m, 0.225, 0.16, 0.64);
  for (const s of [-1, 1]) pad(up, m, 0.6, s * 0.275, 0.115);
  up.add(mesh(hull([[sq(0.062, 0.062), 0.6], [sq(0.062, 0.062), 0.75]]), m.gap, 0.02, 0, 0)); stele(up, m, 0.04, 0.72, 0.11, 0.32, 'arch');
  // 등에 진 석판 묶음 (기록) · 허리 돌비늘
  for (let i = 0; i < 4; i++) { const o = mesh(new THREE.BoxGeometry(0.035, 0.4 - i * 0.03, 0.3 - i * 0.02), i % 2 ? m.stone : m.stone2, -0.2 - i * 0.05, 0.46, 0); o.rotation.z = 0.12; up.add(o); } script(up, m, -0.385, 0.44, 0, 0.18, 0.24, 3);
  up.add(mesh(new THREE.TorusGeometry(0.2, 0.018, 4, 12).rotateY(Math.PI / 2).scale(1, 0.4, 0.9), m.gold, -0.27, 0.46, 0));
  for (const z of [-0.09, 0.09]) { const o = mesh(prism([[-0.018, 0], [0.018, 0], [0.016, -0.36], [-0.016, -0.42]], 0.14, 0.008), z > 0 ? m.stone : m.stone2, 0.14, 0.02, z); o.rotation.z = 0.12 + sw * 0.09 * Math.sign(z); up.add(o); }
  up.updateMatrixWorld(true);
  // 돌 틀: 앞으로 세운 고리 두 겹과 안에 뜬 렌즈. 쏠 때 어깨 높이로 올려 앞으로 민다
  const F = new THREE.Group(); F.position.set(k.n(0.4, 0.46, 0.24), k.n(1.12, 1.34, 1.43) + bob * 0.8, k.n(0.02, 0, 0)); F.rotation.set(sw * 0.03, 0, k.n(-0.18, 0.02, 0.17)); g.add(F);
  F.add(mesh(new THREE.TorusGeometry(0.3, 0.055, 6, 8).rotateY(Math.PI / 2), m.stone)); F.add(mesh(new THREE.TorusGeometry(0.3, 0.03, 4, 8).rotateY(Math.PI / 2), m.gold, 0.05, 0, 0)); F.add(mesh(new THREE.TorusGeometry(0.19, 0.022, 4, 12).rotateY(Math.PI / 2), m.gold, 0.13 + 0.1 * k.on, 0, 0));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, o = mesh(new THREE.BoxGeometry(0.16, 0.1, 0.1), m.stone2, 0, Math.sin(a) * 0.33, Math.cos(a) * 0.33); o.rotation.x = -a; F.add(o); }
  const L = new THREE.Group(); L.rotation.x = k.on * 1.2 + (walk ? ph * TAU / 4 : 0); L.position.x = 0.04 + 0.05 * k.on; F.add(L);
  L.add(lit(new THREE.OctahedronGeometry(0.135, 0).scale(0.5, 1, 1), m.core)); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; L.add(lit(new THREE.BoxGeometry(0.016, 0.03, 0.07), m.glow, 0, Math.sin(a) * 0.21, Math.cos(a) * 0.21)); }
  for (const z of [-0.36, 0.36]) F.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), m.stone3, -0.06, -0.08, z));
  F.updateMatrixWorld(true);
  for (const s of [-1, 1]) arm(g, w2(up, 0, 0.55, s * 0.26), F.localToWorld(V(-0.07, -0.08, s * 0.36)), 0.31, 0.32, V(-0.3, -1, s * 0.7), 0.07, m.stone2, m.stone, m.stone3, 0.07);
  return g;
}

/* ═════════════ 기록탑 ═════════════ */

function tower(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.02, -0.12), bobOf(ph, 0.03) - 0.05 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.03 : 0, 0, k.n(0, 0.02, 0.07)); g.add(B); B.updateMatrixWorld(true);
  // 세 다리: 앞 하나, 뒤 둘. 차례로 딛는다
  for (let i = 0; i < 3; i++) {
    const t = i * TAU / 3, ux = Math.cos(t), uz = Math.sin(t), [dx, lift] = step(ph, i / 3, 0.52, 0.16, 0.7), foot = V(ux * 0.92 + dx, lift, uz * 0.92), hip = B.localToWorld(V(ux * 0.42, 1.06, uz * 0.42)), knee = foot.clone().lerp(hip, 0.52).add(V(ux * 0.26, 0.3, uz * 0.26));
    const f = new THREE.Group(); f.position.copy(foot); f.rotation.y = -t; g.add(f); block(f, m.stone2, 0.03, 0, 0, 0.26, 0.2, 0.16, 0.8);
    tube(g, V(foot.x, foot.y + 0.12, foot.z), knee, 0.12, 0.15, m.stone, 7); tube(g, knee, hip, 0.15, 0.19, m.stone2, 7); g.add(mesh(new THREE.DodecahedronGeometry(0.19, 0), m.stone, knee.x, knee.y, knee.z)); g.add(mesh(new THREE.TorusGeometry(0.165, 0.026, 4, 9), m.gold, knee.x, knee.y, knee.z));
  }
  // 층층 탑: 층마다 살짝 돌려 쌓고 사이에서 빛이 샌다
  const tier = (r0: number, r1: number, y: number, h: number, rot: number, mat: THREE.Material) => { const o = mesh(hull([[ngon(6, r0, r0), 0], [ngon(6, (r0 + r1) / 2, (r0 + r1) / 2), h * 0.86], [ngon(6, r1, r1), h]]), mat, 0, y, 0); o.rotation.y = rot; B.add(o); };
  tier(0.4, 0.62, 0.86, 0.22, 0, m.stone3); tier(0.64, 0.58, 1.08, 0.36, 0, m.stone); tier(0.5, 0.5, 1.44, 0.07, 0.26, m.glow); tier(0.55, 0.47, 1.51, 0.46, 0.26, m.stone); tier(0.41, 0.41, 1.97, 0.07, 0.52, m.glow); tier(0.46, 0.36, 2.04, 0.42, 0.52, m.stone); tier(0.44, 0.34, 2.46, 0.13, 0.52, m.stone2);
  for (const [r, y, rot] of [[0.63, 1.12, 0], [0.55, 1.55, 0.26], [0.46, 2.08, 0.52]] as const) { const o = mesh(new THREE.TorusGeometry(r, 0.026, 4, 6).rotateX(Math.PI / 2), m.gold, 0, y, 0); o.rotation.y = rot; B.add(o); }
  // 앞면의 글: 비석을 붙인 듯한 판과 글줄
  for (const s of [-1, 0, 1]) { const o = new THREE.Group(); o.rotation.y = s * TAU / 3; B.add(o); o.add(mesh(prism([[-0.17, 0], [0.17, 0], [0.17, 0.62], [0.09, 0.74], [-0.09, 0.74], [-0.17, 0.62]], 0.1, 0.016).rotateY(Math.PI / 2), m.stone2, 0.53, 1.3, 0)); script(o, m, 0.588, 1.62, 0, 0.24, 0.5, 5); }
  moss(B, m, 0.3, 1.46, -0.4, 0.13); moss(B, m, -0.36, 1.98, 0.2, 0.11); moss(B, m, -0.2, 2.6, -0.2, 0.1);
  // 꼭대기: 빛 구슬과 도는 돌판. 쏠 때 앞으로 모여 선다
  const H = new THREE.Group(); H.position.set(0, 2.98, 0); B.add(H);
  H.add(lit(new THREE.IcosahedronGeometry(0.17 + 0.05 * k.on, 1), m.core)); H.add(mesh(new THREE.TorusGeometry(0.27, 0.03, 4, 14).rotateY(Math.PI / 2), m.gold, 0.02, 0, 0)); H.add(mesh(hull([[ngon(6, 0.2, 0.2), -0.42], [ngon(6, 0.1, 0.1), -0.26]]), m.gold));
  for (let i = 0; i < 6; i++) {
    const t = i / 6 * TAU + (walk ? ph * TAU / 6 : 0), o = new THREE.Group(), on = k.on;
    o.position.set(THREE.MathUtils.lerp(Math.cos(t) * 0.6, 0.42 + (i % 3) * 0.2, on), THREE.MathUtils.lerp(Math.sin(t * 2) * 0.05, i < 3 ? 0.27 : -0.27, on), THREE.MathUtils.lerp(Math.sin(t) * 0.6, 0, on)); o.rotation.set(0, THREE.MathUtils.lerp(-t, 0, on), THREE.MathUtils.lerp(0, Math.PI / 2, on)); H.add(o);
    o.add(mesh(new THREE.BoxGeometry(0.06, 0.46, 0.27), i % 2 ? m.stone : m.stone2)); o.add(mesh(new THREE.BoxGeometry(0.068, 0.035, 0.28), m.gold, 0, 0.19, 0)); for (const y of [-0.12, -0.03, 0.06]) o.add(lit(new THREE.BoxGeometry(0.07, 0.024, 0.17), m.glow, 0, y, 0));
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { cx_stele: bearer, cx_ray: ray, cx_tower: tower };
