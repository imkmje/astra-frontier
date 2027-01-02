/**
 * 아나포라 부대 (망령: 골짜기에 쌓인 소리가 깃든 돌과 놋쇠, 6.2). 앞이 +x, 위가 +y.
 *  - an_answer 대답꾼: 떠 있는 돌고리. 고리 안에 소리의 막이 떨고, 두 장의 돌판이 손나팔처럼 앞으로 모였다가 밀어낸다. 아래로 점점 작아지는 돌조각이 메아리처럼 뒤따른다.
 *  - an_belfry 빈 종루: 네 돌기둥이 다리가 된 종루. 종이 있던 자리에 빛의 테만 남았다. 앞에 매달린 당목을 뒤로 당겼다가 들이받는다.
 *  - an_valley 먼 골짜기: 마주 선 두 절벽과 그 위의 돌다리. 사이에 소리가 층층이 쌓여 있고, 쏠 때 두 절벽이 벌어졌다가 맞부딪친다.
 * 빛은 모두 옥빛 하나. 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { TAU, V, Y, hull, joint, kitMat, lit, mesh, prism, slab, step, strut, seg, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';

const std = (c: number, r: number, k: number) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, flatShading: true }));
const mats = () => ({
  rock: std(0x7c8a84, 0.95, 0), rock2: std(0x56645f, 0.95, 0), pale: std(0xa9b5ac, 0.9, 0), dark: std(0x2c3835, 0.9, 0.05), lichen: std(0x6f8f62, 1, 0),
  brass: std(0xa8884a, 0.45, 0.75), wood: std(0x5d4936, 0.9, 0), slate: std(0x3f5257, 0.8, 0.1), glow: glowMat(0x6fe3c1, 2.6), soft: glowMat(0x3fae92, 1.5),
});
/** 늘 같은 거친 돌: 정이십면체를 눌러 늘인다 */
const stone = (r: number, sx = 1, sy = 1, sz = 1) => new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz);
const ring = (r: number, w: number, n = 20, side = 5) => new THREE.TorusGeometry(r, w, side, n).rotateY(Math.PI / 2);
const noise = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };

/* ═════════════ 대답꾼 ═════════════ */

function answerer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.07, 0.09), 1.02 + (walk ? Math.sin(a) * 0.05 : 0), 0); B.rotation.z = (walk ? -0.12 : -0.03) + k.n(0, 0.16, -0.14); g.add(B);
  // 돌고리: 크기가 저마다 다른 돌 아홉이 둥글게 물려 있다. 아래가 두껍다
  for (let i = 0; i < 9; i++) {
    const q = i / 9 * TAU - Math.PI / 2, r = 0.34, t = 0.1 + 0.035 * (1 - Math.sin(q)) + 0.02 * noise(i), o = mesh(stone(t, 1.15, 1.25, 1.5), i % 3 === 1 ? m.rock2 : i % 4 === 0 ? m.pale : m.rock, 0, Math.sin(q) * r, Math.cos(q) * r);
    o.rotation.set(-q, noise(i, 1) * 1.2, noise(i, 2)); B.add(o);
  }
  B.add(lit(ring(0.245, 0.018, 24), m.glow)); // 안테
  // 소리의 막: 겹겹의 테가 앞으로 밀려난다
  for (let i = 0; i < 3; i++) { const q = (i + 0.5) / 3; B.add(lit(ring(0.19 - i * 0.055, 0.011, 18, 4), i === 2 ? m.glow : m.soft, 0.05 + q * k.n(0.1, -0.06, 0.52), walk ? Math.sin(a + i) * 0.008 : 0, 0)); }
  B.add(lit(stone(0.045), m.glow, k.n(0.06, -0.06, 0.42), 0, 0));
  // 손나팔처럼 앞에 모인 두 장의 돌판
  for (const s of [-1, 1]) {
    const P = new THREE.Group(); P.position.set(0.06, 0.02, s * 0.5); P.rotation.y = s * k.n(0.42, 1.05, 0.02); B.add(P);
    P.add(mesh(prism([[-0.1, -0.24], [0.12, -0.3], [0.34, -0.14], [0.4, 0.08], [0.26, 0.3], [0.02, 0.34], [-0.12, 0.12]], 0.07, 0.018), m.rock2, k.n(0, -0.1, 0.12), 0, 0));
    P.add(mesh(prism([[0.02, -0.16], [0.26, -0.08], [0.28, 0.08], [0.1, 0.2]], 0.09, 0.01), m.pale, k.n(0, -0.1, 0.12), 0, 0));
    for (let i = 0; i < 2; i++) { const l = lit(new THREE.BoxGeometry(0.2 - i * 0.05, 0.014, 0.1), m.glow, k.n(0.15, 0.05, 0.27), 0.03 - i * 0.1, 0); l.rotation.z = 0.25; P.add(l); }
  }
  // 머리 위의 갓돌 셋
  for (let i = 0; i < 3; i++) { const o = mesh(stone(0.1 - i * 0.022, 1.2, 0.8, 1.2), i ? m.rock2 : m.pale, -0.05 - i * 0.06, 0.56 + i * 0.13 + k.n(0, -0.03, 0.04), (i - 1) * 0.06); o.rotation.y = i * 1.3; B.add(o); }
  B.add(mesh(stone(0.07, 1.3, 0.5, 1.3), m.lichen, 0.02, 0.47, 0.08));
  // 뒤따르는 메아리: 아래로 점점 작아지는 돌조각 다섯
  for (let i = 0; i < 5; i++) { const q = i / 5, lag = walk ? Math.sin(a - i * 0.7) * 0.05 : 0, o = mesh(stone(0.13 - q * 0.1, 0.85, 1.35, 0.85), i % 2 ? m.rock : m.rock2, -0.06 - q * (walk ? 0.34 : 0.14) + k.n(0, 0.03 * i, -0.03 * i), 0.5 - q * 0.42, lag); o.rotation.y = i * 1.1; g.add(o); }
  for (let i = 0; i < 2; i++) g.add(lit(new THREE.TorusGeometry(0.17 - i * 0.055, 0.009, 4, 16).rotateX(Math.PI / 2), m.soft, -0.1 - i * (walk ? 0.12 : 0.04), 0.42 - i * 0.17, 0));
  return g;
}

/* ═════════════ 빈 종루 ═════════════ */

function belfry(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.07, 0.1), walk ? Math.abs(Math.sin(a)) * 0.03 : 0, 0); B.rotation.set(walk ? Math.sin(a) * 0.035 : 0, 0, k.n(0, 0.05, -0.06)); g.add(B); B.updateMatrixWorld(true);
  // 네 기둥이 다리다: 대각선 짝으로 딛는다
  for (const fx of [-1, 1]) for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, fx * s > 0 ? 0 : 0.5, 0.36, 0.13, 0.62), foot = V(fx * 0.44 + dx, lift + 0.07, s * 0.44), hip = B.localToWorld(V(fx * 0.36, 0.66, s * 0.36));
    g.add(mesh(slab([[0.16, 0.09], [0.09, 0.16], [-0.09, 0.16], [-0.16, 0.09], [-0.16, -0.09], [-0.09, -0.16], [0.09, -0.16], [0.16, -0.09]], 0.13, 0.02), m.rock2, foot.x, lift, foot.z));
    strut(g, foot, hip, [[0, 0.1], [0.3, 0.085], [0.7, 0.1], [1, 0.12], [1, -0.12], [0.7, -0.1], [0.3, -0.085], [0, -0.1]], 0.2, m.rock, V(fx, 0, 0));
    g.add(mesh(stone(0.13, 1, 0.8, 1), m.pale, hip.x, hip.y, hip.z));
  }
  // 바닥 틀과 위로 이어진 기둥
  B.add(mesh(slab([[0.5, 0.42], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.42], [-0.5, -0.42], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.42]], 0.14, 0.025), m.rock2, 0, 0.64, 0));
  B.add(mesh(slab([[0.36, 0.3], [0.3, 0.36], [-0.3, 0.36], [-0.36, 0.3], [-0.36, -0.3], [-0.3, -0.36], [0.3, -0.36], [0.36, -0.3]], 0.05, 0.01), m.dark, 0, 0.77, 0));
  for (const fx of [-1, 1]) for (const s of [-1, 1]) {
    B.add(mesh(hull([[[[0.08, 0.08], [0.08, -0.08], [-0.08, -0.08], [-0.08, 0.08]], 0.76], [[[0.06, 0.06], [0.06, -0.06], [-0.06, -0.06], [-0.06, 0.06]], 1.1], [[[0.085, 0.085], [0.085, -0.085], [-0.085, -0.085], [-0.085, 0.085]], 1.46]]), m.rock, fx * 0.36, 0, s * 0.36));
    B.add(mesh(new THREE.BoxGeometry(0.15, 0.04, 0.15), m.brass, fx * 0.36, 0.95, s * 0.36));
  }
  // 아치: 네 면의 윗틀
  for (const s of [-1, 1]) {
    const arch: P2[] = [[-0.4, 1.38], [-0.28, 1.38], [-0.16, 1.47], [0, 1.5], [0.16, 1.47], [0.28, 1.38], [0.4, 1.38], [0.4, 1.58], [-0.4, 1.58]];
    B.add(mesh(prism(arch, 0.1, 0.012), m.pale, 0, 0, s * 0.37)); const o = mesh(prism(arch, 0.1, 0.012), m.pale, s * 0.37, 0, 0); o.rotation.y = Math.PI / 2; B.add(o);
  }
  // 지붕: 두 겹 슬레이트, 한쪽 귀퉁이가 깨졌다
  const roof = (r: number, y0: number, h: number, top: number) => hull([[[[r, r], [r, -r], [-r, -r], [-r, r]], y0], [[[r * 0.96, r * 0.96], [r * 0.96, -r * 0.96], [-r * 0.96, -r * 0.96], [-r * 0.96, r * 0.96]], y0 + 0.05], [[[top, top], [top, -top], [-top, -top], [-top, top]], y0 + h]]);
  B.add(mesh(roof(0.56, 1.58, 0.26, 0.3), m.slate)); B.add(mesh(roof(0.36, 1.84, 0.34, 0.05), m.slate)); B.add(mesh(stone(0.14, 1.2, 0.6, 1), m.rock2, -0.46, 1.68, 0.44)); B.add(mesh(stone(0.11, 1.4, 0.4, 1.2), m.lichen, 0.3, 1.72, -0.34)); B.add(mesh(stone(0.08, 1.4, 0.4, 1.2), m.lichen, -0.2, 1.95, 0.16));
  B.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.2, 6), m.brass, 0, 2.25, 0)); B.add(mesh(new THREE.TorusGeometry(0.07, 0.016, 5, 12), m.brass, 0, 2.4, 0));
  // 종이 있던 자리: 종 모양으로 쌓인 빛의 테. 맞부딪치면 부푼다
  const sw = k.n(1, 0.86, 1.22);
  ([[0.1, 1.36], [0.155, 1.27], [0.175, 1.17], [0.19, 1.07], [0.215, 0.98], [0.265, 0.9]] as P2[]).forEach(([r, y], i) => B.add(lit(new THREE.TorusGeometry(r * sw, i === 5 ? 0.02 : 0.01, 4, 20).rotateX(Math.PI / 2), i % 2 ? m.soft : m.glow, walk ? Math.sin(a) * 0.02 * i : 0, y, 0)));
  B.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 6).rotateX(Math.PI / 2), m.wood, 0, 1.47, 0)); B.add(mesh(new THREE.TorusGeometry(0.05, 0.014, 4, 8), m.brass, 0, 1.41, 0));
  // 당목: 쇠사슬 넷에 매달린 통나무. 뒤로 당겼다가 앞으로 들이받는다
  const sx = k.n(0.16, -0.34, 0.62) + (walk ? Math.sin(a) * 0.03 : 0), sy = 0.9 + 0.5 * Math.abs(sx - 0.16) ** 2, L = new THREE.Group(); L.position.set(sx, sy, 0); L.rotation.z = k.n(0, -0.1, 0.1); B.add(L);
  L.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 9).rotateZ(Math.PI / 2), m.wood, 0.2, 0, 0)); L.add(mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.16, 9).rotateZ(-Math.PI / 2), m.brass, 0.78, 0, 0)); L.add(lit(ring(0.1, 0.014, 14), m.glow, 0.865, 0, 0));
  for (const x of [-0.24, 0.1, 0.5]) L.add(mesh(ring(0.108, 0.018, 10), m.brass, x, 0, 0));
  L.updateMatrixWorld(true); const inv = B.matrixWorld.clone().invert();
  for (const x of [-0.14, 0.42]) for (const s of [-1, 1]) tube(B, L.localToWorld(V(x, 0.06, s * 0.08)).applyMatrix4(inv), V(x + 0.1, 1.46, s * 0.24), 0.013, 0.013, m.brass, 5);
  return g;
}

/* ═════════════ 먼 골짜기 ═════════════ */

/** 절벽 한쪽의 층: 아래부터 [앞뒤 반 길이, 두께, 높이] */
const LAYER: ReadonlyArray<readonly [number, number, number]> = [[0.62, 0.36, 0.3], [0.56, 0.3, 0.26], [0.64, 0.38, 0.22], [0.5, 0.28, 0.3], [0.57, 0.34, 0.2], [0.42, 0.24, 0.3]];
function valley(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, apart = k.n(0.52, 0.7, 0.36);
  const B = new THREE.Group(); B.position.set(k.n(0, 0.03, -0.06), walk ? Math.sin(a * 2) * 0.022 : 0, 0); B.rotation.x = walk ? Math.sin(a) * 0.025 : 0; g.add(B); B.updateMatrixWorld(true);
  for (const fx of [-1, 1]) for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, fx * s > 0 ? 0 : 0.5, 0.42, 0.14, 0.62), foot = V(fx * 0.5 + dx, lift + 0.08, s * (apart + 0.22)), hip = B.localToWorld(V(fx * 0.34, 0.62, s * (apart + 0.08))), knee = joint(hip, foot, 0.36, 0.38, V(fx * 1.2, 0.8, s * 1.4));
    g.add(mesh(stone(0.2, 1.15, 0.45, 1), m.rock2, foot.x, lift + 0.07, foot.z)); strut(g, hip, knee, seg(0.14), 0.24, m.rock2, Y); strut(g, knee, foot, seg(0.12, 0.9), 0.2, m.rock, V(fx, 0, 0)); g.add(mesh(stone(0.15), m.pale, knee.x, knee.y, knee.z));
  }
  for (const s of [-1, 1]) {
    const C = new THREE.Group(); C.position.set(0, 0.52, s * apart); C.rotation.x = s * k.n(0.03, 0.13, -0.08); B.add(C);
    let y = 0; LAYER.forEach(([l, w, h], i) => {
      const e = noise(i, s) * 0.1, p: P2[] = [[l, w * 0.25], [l * 0.7, w * 0.5], [-l * 0.6, w * 0.5 + e * 0.4], [-l - e, w * 0.2], [-l * 0.92, -w * 0.4], [-l * 0.2, -w * 0.5], [l * 0.5, -w * 0.42 - e * 0.3], [l * 0.95, -w * 0.3]];
      C.add(mesh(slab(p.map(([x, z]) => [x - i * 0.02, z + s * i * 0.02] as P2), h - 0.02, 0.022), i % 3 === 0 ? m.rock2 : i % 3 === 1 ? m.rock : m.pale, 0, y, 0));
      // 안쪽 벽에 새겨진 소리의 결
      if (i > 0 && i < 5) { const n = lit(new THREE.BoxGeometry(l * 1.3, 0.026, 0.03), i % 2 ? m.glow : m.soft, 0, y - 0.01, -s * (w * 0.5 + 0.005)); C.add(n); }
      y += h;
    });
    C.add(mesh(stone(0.17, 1, 1.4, 0.8), m.rock, 0.16, y + 0.06, 0)); C.add(mesh(stone(0.13, 1, 1.1, 0.8), m.rock2, -0.18, y + 0.03, s * 0.04)); C.add(mesh(stone(0.15, 1.4, 0.35, 0.9), m.lichen, -0.1, y + 0.01, -s * 0.03)); C.add(mesh(stone(0.12, 1.5, 0.35, 0.9), m.lichen, 0.5, 0.79, s * 0.06));
  }
  // 두 절벽을 잇는 돌다리: 절벽이 움직이면 조각 사이가 벌어진다
  for (let i = 0; i < 5; i++) { const q = (i - 2) / 2, o = mesh(stone(0.13 - Math.abs(q) * 0.02, 1.5, 0.75, 1), i % 2 ? m.rock2 : m.pale, -0.2, 2.06 + 0.13 * (1 - q * q) + k.n(0, 0.06, -0.02), q * apart * 0.8); o.rotation.y = i; B.add(o); }
  // 사이에 쌓인 소리: 층층의 테와 가운데 덩이. 맞부딪칠 때 앞으로 쏟아진다
  const out = k.n(0, -0.12, 0.5), sz = k.n(1, 1.3, 0.72);
  for (let i = 0; i < 6; i++) B.add(lit(new THREE.TorusGeometry((0.2 - Math.abs(i - 2.5) * 0.03) * sz, i % 2 ? 0.01 : 0.017, 4, 18).rotateX(Math.PI / 2), i % 2 ? m.soft : m.glow, 0.05 + out * (1 - Math.abs(i - 2.5) / 3.4), 0.84 + i * 0.2 + (walk ? Math.sin(a + i) * 0.02 : 0), 0));
  B.add(lit(stone(0.1 * sz, 1, 1.5, 1), m.glow, 0.05 + out, 1.34, 0));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { an_answer: answerer, an_belfry: belfry, an_valley: valley };
