/**
 * 도르 부대 (파수대: 천 년 동안 문을 지키던 돌 파수꾼, 5.193). 앞이 +x, 위가 +y.
 * 살이 아니라 깎은 돌 토막이 이음매로 붙은 몸이다. 이음매 속에서 금빛이 새어 나온다. 얼굴은 비석이고 가운데에 문틈이 있다.
 *  - dr_shield 돌 방패병: 땅딸막하고 넓다. 왼손에 문짝을 그대로 뜯은 듯한 둥근 머리 돌 방패, 오른손은 돌 망치. 방패로 밀치며 내려친다.
 *  - dr_pike 긴 창병: 키가 크고 가늘다. 끝에 쟁기 날처럼 휜 넓은 돌날을 단 아주 긴 창. 낮게 겨누었다 길게 찌른다.
 *  - dr_gate 걷는 성문: 두 기둥이 다리다. 들보 아래 매달린 돌 문짝이 뒤로 젖혀졌다 앞을 후려친다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, prism, step, tube, type P2 } from '../shapeKit';
import { block, gateMark, moss, sq, stele, stoneMats, type StoneMats } from '../stoneKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, legs, upperBody, w2 } from '../trooperKit';

/** 돌 몸통: 엉덩이 · 허리 이음매 · 가슴 두 토막. w 옆 반폭, d 앞 반폭, h 가슴 꼭대기 높이 */
function torso(up: THREE.Object3D, m: StoneMats, w: number, d: number, h: number): void {
  block(up, m.stone2, 0, -0.12, 0, d * 0.86, w * 0.74, 0.2, 0.9);
  up.add(mesh(hull([[sq(d * 0.62, w * 0.56), 0.06], [sq(d * 0.62, w * 0.56), 0.2]]), m.gap)); up.add(lit(new THREE.BoxGeometry(d * 1.3, 0.03, w * 1.14), m.glow, 0, 0.125, 0));
  up.add(mesh(hull([[sq(d * 0.78, w * 0.74), 0.17], [sq(d * 1.02, w * 0.94), 0.17 + (h - 0.17) * 0.42]]), m.stone2));
  up.add(mesh(hull([[sq(d, w * 0.96), 0.2 + (h - 0.17) * 0.42], [sq(d * 1.12, w * 1.08), 0.17 + (h - 0.17) * 0.8], [sq(d * 0.8, w * 0.84), h]]), m.stone));
  gateMark(up, m, d * 1.1, 0.17 + (h - 0.17) * 0.66, 0, (h - 0.17) * 0.19);
}
/** 어깨돌: 비스듬히 얹은 두꺼운 토막과 금 띠 */
function shoulder(up: THREE.Object3D, m: StoneMats, y: number, z: number, r: number): void {
  const s = Math.sign(z), o = new THREE.Group(); o.position.set(0, y, z); o.rotation.x = s * 0.28; up.add(o);
  block(o, m.stone, 0, -r * 0.55, 0, r * 0.98, r * 0.84, r * 1.05, 0.7); o.add(mesh(hull([[sq(r * 1.03, r * 0.89), -r * 0.42], [sq(r * 1.03, r * 0.89), -r * 0.26]]), m.gold));
}

/* ═════════════ 돌 방패병 ═════════════ */

function shield(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.022), hipY = 0.7 + bob - 0.05 * k.on;
  legs(g, ph, { hipY, hipX: 0.08 * k.on * k.lunge, hipZ: 0.17, footZ: 0.21, L1: 0.34, L2: 0.34, w: 0.135, stride: 0.46, duty: 0.66, lift: 0.1, split: 0.17 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.stone3, boot3: [0.36, 0.22, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.05, 0.05, -0.24), 0.05); up.rotation.y += k.n(0, 0.34, -0.26);
  torso(up, m, 0.33, 0.22, 0.66);
  for (const s of [-1, 1]) shoulder(up, m, 0.62, s * 0.39, 0.175);
  // 등에 멘 납작한 돌 두 장과 이끼
  for (const s of [-1, 1]) { const o = mesh(prism([[-0.05, 0.1], [0.05, 0.1], [0.05, 0.62], [-0.05, 0.52]], 0.24, 0.016), m.stone2, -0.27, 0, s * 0.14); o.rotation.z = 0.1; up.add(o); }
  moss(up, m, -0.27, 0.64, 0.12, 0.1); moss(up, m, 0.02, 0.8, -0.38, 0.09);
  up.add(mesh(hull([[sq(0.1, 0.1), 0.62], [sq(0.1, 0.1), 0.72]]), m.gap, 0.02, 0, 0)); stele(up, m, 0.03, 0.7, 0.155, 0.33, 'arch');
  up.updateMatrixWorld(true);
  // 방패: 위가 둥근 문짝. 두 겹 테두리와 문 문양
  const D = new THREE.Group(); D.position.set(k.n(0.46, 0.32, 0.68) - sw * 0.012, k.n(0.78, 0.86, 0.84) + bob * 0.6, k.n(0.17, 0.22, 0.04)); D.rotation.set(0, k.n(-0.1, -0.28, 0.06), k.n(0.04, 0.14, -0.14)); g.add(D);
  const leaf: P2[] = [[-0.36, -0.62], [0.36, -0.62], [0.36, 0.34], [0.29, 0.52], [0.15, 0.64], [0, 0.68], [-0.15, 0.64], [-0.29, 0.52], [-0.36, 0.34]];
  const cutout = (s: number, th: number) => prism(leaf.map(([x, y]) => [x * s, y * s] as P2), th, 0.018).rotateY(Math.PI / 2);
  D.add(mesh(cutout(1, 0.09), m.stone2)); D.add(mesh(cutout(0.86, 0.06), m.stone, 0.045, 0, 0)); D.add(mesh(cutout(0.9, 0.03), m.gold, 0.034, 0, 0));
  gateMark(D, m, 0.085, -0.04, 0, 0.32); for (const y of [-0.5, 0.42]) for (const z of [-0.2, 0.2]) D.add(mesh(new THREE.OctahedronGeometry(0.036, 0), m.gold, 0.075, y, z));
  D.updateMatrixWorld(true);
  // 돌 망치: 뒤로 들었다 방패 너머로 내려친다
  const C = new THREE.Group(); C.position.set(k.n(0.2, -0.08, 0.56), k.n(0.8, 1.42, 0.98) + bob, k.n(-0.46, -0.42, -0.24)); C.rotation.set(0, 0, k.n(-0.6 + sw * 0.07, 0.75, -1.5)); g.add(C);
  C.add(mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.62, 6), m.stone3, 0, 0.14, 0)); const h = mesh(hull([[sq(0.2, 0.115), 0.36], [sq(0.21, 0.13), 0.44], [sq(0.21, 0.13), 0.56], [sq(0.18, 0.1), 0.62]]), m.stone); C.add(h); C.add(mesh(hull([[sq(0.07, 0.138), 0.38], [sq(0.07, 0.138), 0.6]]), m.gold));
  C.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.56, 0.37), D.localToWorld(V(-0.07, 0.02, 0)), 0.3, 0.3, V(-0.4, -1, 0.7), 0.105, m.stone2, m.stone, m.stone3, 0.095);
  arm(g, w2(up, 0, 0.56, -0.37), C.localToWorld(V(0, 0, 0)), 0.3, 0.31, V(-0.3, -1, -0.7), 0.105, m.stone2, m.stone, m.stone3, 0.095);
  return g;
}

/* ═════════════ 긴 창병 ═════════════ */

function pike(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.028), hipY = 0.92 + bob - 0.1 * k.on;
  legs(g, ph, { hipY, hipX: 0.1 * k.on * k.lunge, hipZ: 0.12, footZ: 0.16, L1: 0.44, L2: 0.42, w: 0.092, stride: 0.6, duty: 0.62, lift: 0.13, split: 0.27 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.gold, boot3: [0.31, 0.16, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.04, 0.04, -0.3), 0.06); up.rotation.y += k.n(0, -0.42, 0.34);
  torso(up, m, 0.235, 0.165, 0.68);
  for (const s of [-1, 1]) shoulder(up, m, 0.62, s * 0.28, 0.12);
  // 허리 앞뒤로 늘어진 긴 돌비늘
  for (const x of [0.15, -0.15]) for (const z of [-0.09, 0.09]) { const o = mesh(prism([[-0.02, 0], [0.02, 0], [0.018, -0.34], [0, -0.4], [-0.018, -0.34]], 0.15, 0.008), z > 0 ? m.stone : m.stone2, x, 0.02, z); o.rotation.z = Math.sign(x) * (0.14 + sw * 0.08 * Math.sign(z)); up.add(o); }
  moss(up, m, -0.05, 0.75, 0.27, 0.07);
  up.add(mesh(hull([[sq(0.065, 0.065), 0.64], [sq(0.065, 0.065), 0.78]]), m.gap, 0.01, 0, 0)); stele(up, m, 0.02, 0.76, 0.115, 0.37, 'flat');
  // 머리 뒤로 솟은 세로 돌판 (멀리서 보이는 깃 구실)
  up.add(mesh(prism([[-0.08, 0.84], [-0.05, 1.32], [-0.13, 1.42], [-0.2, 1.24], [-0.17, 0.84]], 0.07, 0.012), m.stone2)); up.add(lit(new THREE.BoxGeometry(0.03, 0.26, 0.02), m.glow, -0.045, 1.16, 0));
  up.updateMatrixWorld(true);
  // 창: 걸을 때 비스듬히 세우고, 찌를 때 낮게 눕혀 길게 뻗는다
  const P = new THREE.Group(); P.position.set(k.n(0.2, -0.28, 0.72), k.n(1.12, 1.18, 1.06) + bob * 0.7, k.n(-0.2, -0.24, -0.06)); P.rotation.set(0, k.n(0.05, 0.02, 0), k.n(0.98 + sw * 0.03, 0.12, -0.05)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.03, 0.036, 2.5, 7).rotateZ(-Math.PI / 2), m.stone3, 0.35, 0, 0));
  for (const x of [-0.72, 0.62, 1.36]) P.add(mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 7).rotateZ(-Math.PI / 2), m.gold, x, 0, 0));
  P.add(mesh(new THREE.OctahedronGeometry(0.075, 0).scale(1.5, 1, 1), m.stone2, -0.96, 0, 0));
  P.add(mesh(prism([[1.42, -0.08], [1.5, 0.15], [1.78, 0.17], [2.16, 0.02], [1.86, -0.1], [1.6, -0.17]], 0.085, 0.018), m.stone)); P.add(mesh(prism([[1.46, -0.03], [1.56, 0.07], [1.78, 0.085], [2.02, 0.015], [1.8, -0.045]], 0.1, 0.006), m.gold)); P.add(lit(new THREE.BoxGeometry(0.34, 0.022, 0.108), m.glow, 1.72, 0.018, 0));
  P.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.57, -0.27), P.localToWorld(V(-0.12, 0, 0)), 0.33, 0.33, V(-0.7, -0.7, -0.7), 0.075, m.stone2, m.stone, m.stone3, 0.075);
  arm(g, w2(up, 0, 0.57, 0.27), P.localToWorld(V(0.34, 0, 0)), 0.34, 0.35, V(0, -1, 0.8), 0.075, m.stone2, m.stone, m.stone3, 0.075);
  return g;
}

/* ═════════════ 걷는 성문 ═════════════ */

function gate(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, Z = 0.82;
  // 몸: 걸음마다 딛는 쪽으로 기운다
  const B = new THREE.Group(); B.position.set(k.n(0, -0.1, 0.14), bobOf(ph, 0.025) - 0.05 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.035 : 0, walk ? Math.sin(a) * 0.05 : 0, k.n(0, 0.07, -0.09)); g.add(B); B.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    // 다리 기둥: 넓은 발돌 · 이음매 · 아래 기둥
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, 0.62, 0.17, 0.64), fx = dx + s * 0.16 * k.on;
    block(g, m.stone2, fx + 0.05, lift, s * Z, 0.42, 0.34, 0.2, 0.86); block(g, m.stone, fx, lift + 0.18, s * Z, 0.3, 0.27, 0.18, 0.86);
    const hip = B.localToWorld(V(0, 1.12, s * Z)), foot = V(fx, lift + 0.34, s * Z), low = foot.clone().lerp(hip, 0.72);
    tube(g, foot, hip, 0.13, 0.13, m.gap, 7); tube(g, foot.clone().lerp(hip, 0.7), hip, 0.175, 0.175, m.glow, 7, true); tube(g, foot, low, 0.25, 0.22, m.stone, 8);
    g.add(mesh(new THREE.TorusGeometry(0.235, 0.035, 5, 10).rotateX(Math.PI / 2), m.gold, foot.x, foot.y + 0.1, foot.z));
    // 위 기둥: 세 토막, 금 띠와 문양
    block(B, m.stone2, 0, 1.0, s * Z, 0.3, 0.27, 0.34, 0.96); block(B, m.stone, 0, 1.36, s * Z, 0.28, 0.25, 0.62, 0.98); B.add(mesh(hull([[sq(0.31, 0.28), 1.32], [sq(0.31, 0.28), 1.39]]), m.gold));
    B.add(lit(new THREE.BoxGeometry(0.03, 0.42, 0.07), m.glow, 0.285, 1.67, s * Z)); for (const y of [1.5, 1.84]) B.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.24), m.gold, 0.285, y, s * Z));
    block(B, m.stone2, 0, 1.98, s * Z, 0.36, 0.33, 0.14, 1);
    // 들보 끝의 돌 뿔
    const horn = mesh(prism([[-0.2, 0], [0.2, 0], [0.16, 0.22], [0.02, 0.46], [-0.12, 0.24]], 0.2, 0.02), m.stone, 0, 2.6, s * 0.98); B.add(horn);
  }
  // 들보 두 단과 가운데 눈
  B.add(mesh(hull([[sq(0.33, 1.2, 0.08), 2.12], [sq(0.33, 1.26, 0.08), 2.4]]), m.stone)); B.add(mesh(hull([[sq(0.36, 1.3, 0.08), 2.4], [sq(0.36, 1.3, 0.08), 2.46]]), m.gold)); B.add(mesh(hull([[sq(0.4, 1.36, 0.1), 2.46], [sq(0.3, 1.2, 0.1), 2.66]]), m.stone2));
  B.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 10).rotateZ(-Math.PI / 2), m.gold, 0.34, 2.28, 0)); B.add(lit(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10).rotateZ(-Math.PI / 2), m.core, 0.42, 2.28, 0));
  for (const z of [-0.78, 0.78]) B.add(lit(new THREE.BoxGeometry(0.03, 0.045, 0.5), m.glow, 0.335, 2.27, z));
  moss(B, m, -0.05, 2.66, 0.5, 0.2); moss(B, m, 0.1, 2.64, -0.72, 0.14); moss(B, m, -0.02, 2.14, 1.16, 0.11);
  // 문짝: 들보에 매달려 흔들리다 앞을 후려친다
  const L = new THREE.Group(); L.position.set(0, 2.1, 0); L.rotation.z = k.n(walk ? Math.sin(a * 2) * 0.05 : 0.02, -0.72, 1.12, 0.1); B.add(L);
  for (const z of [-0.36, 0.36]) L.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 7).rotateX(Math.PI / 2), m.gold, 0, 0, z));
  const leaf = (w: number, y0: number, y1: number, th: number, mat: THREE.Material, x = 0) => L.add(mesh(prism([[-w, -y1], [w, -y1], [w, -y0], [-w, -y0]], th, 0.025).rotateY(Math.PI / 2), mat, x, 0, 0));
  leaf(0.5, 0.06, 1.5, 0.17, m.stone2); leaf(0.44, 0.13, 1.42, 0.1, m.stone, 0.06); leaf(0.52, 1.42, 1.56, 0.22, m.stone3);
  gateMark(L, m, 0.125, -0.78, 0, 0.42, 1.4); for (const y of [-0.24, -1.3]) for (const z of [-0.36, 0.36]) L.add(mesh(new THREE.OctahedronGeometry(0.05, 0), m.gold, 0.12, y, z));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { dr_shield: shield, dr_pike: pike, dr_gate: gate };
