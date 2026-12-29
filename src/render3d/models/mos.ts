/**
 * 모스와 작은 파수꾼들 (파수대: 성소의 바깥문을 지키던 돌 파수꾼, 5.195). 앞이 +x, 위가 +y. 도르·칼릭스의 병력과 같은 돌이다.
 *  - ms_hero 모스: 크고 등이 굽었다. 왼팔에 떨어져 나온 문짝을 방패로 들고, 목에는 이끼 목도리, 어깨에는 빈 둥지가 있다. 오른 주먹을 크게 휘둘러 내리친다.
 *  - ms_small 작은 파수꾼: 모스의 무릎까지 온다. 머리가 크고 팔다리가 짧다. 모스가 쥐여 준 호미로 찍는다.
 *  - ms_slinger 돌팔매꾼: 팔이 길다. 줄에 건 돌을 머리 위로 돌렸다 앞으로 놓는다.
 *  - ms_lamp 등불 파수꾼: 돌비늘 치마를 두르고 긴 장대 끝에 금빛 등을 매달았다. 등을 앞으로 내밀어 비춘다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, ngon, prism, tube, type P2 } from '../shapeKit';
import { block, gateMark, moss, sq, stele, stoneMats, type StoneMats } from '../stoneKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, legs, upperBody, w2 } from '../trooperKit';

/** 허리 이음매까지의 몸 아래쪽 */
function waist(up: THREE.Object3D, m: StoneMats, w: number, d: number): void {
  block(up, m.stone2, 0, -0.12, 0, d * 0.86, w * 0.74, 0.2, 0.9);
  up.add(mesh(hull([[sq(d * 0.62, w * 0.56), 0.06], [sq(d * 0.62, w * 0.56), 0.2]]), m.gap)); up.add(lit(new THREE.BoxGeometry(d * 1.3, 0.03, w * 1.14), m.glow, 0, 0.125, 0));
}
const pad = (up: THREE.Object3D, m: StoneMats, y: number, z: number, r: number) => {
  const s = Math.sign(z), o = new THREE.Group(); o.position.set(0, y, z); o.rotation.x = s * 0.32; up.add(o);
  block(o, m.stone, 0, -r * 0.5, 0, r, r * 0.8, r, 0.72); o.add(mesh(hull([[sq(r * 1.04, r * 0.84), -r * 0.38], [sq(r * 1.04, r * 0.84), -r * 0.24]]), m.gold));
};

/* ═════════════ 모스 ═════════════ */

function hero(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.028), hipY = 0.86 + bob - 0.09 * k.on;
  legs(g, ph, { hipY, hipX: 0.14 * k.on * k.lunge, hipZ: 0.25, footZ: 0.31, L1: 0.42, L2: 0.4, w: 0.19, stride: 0.6, duty: 0.67, lift: 0.12, split: 0.24 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.gold, boot3: [0.52, 0.32, 0.18] });
  const up = upperBody(g, ph, hipY, k.n(-0.16, 0.06, -0.42), 0.045); up.rotation.y += k.n(0, -0.5, 0.42);
  // 몸통: 위로 갈수록 넓고 등이 둥글다
  waist(up, m, 0.44, 0.32);
  up.add(mesh(hull([[sq(0.27, 0.36), 0.17], [sq(0.38, 0.5), 0.5]]), m.stone2)); up.add(mesh(hull([[sq(0.37, 0.52), 0.5], [sq(0.42, 0.6), 0.82], [sq(0.3, 0.46), 1.06]]), m.stone));
  gateMark(up, m, 0.41, 0.72, 0, 0.17, 1.4);
  // 등: 지붕처럼 겹친 돌판 석 장 (바람을 막던 쪽이라 이끼가 두껍다)
  for (let i = 0; i < 3; i++) { const o = mesh(prism([[-0.5 + i * 0.05, 0], [0.5 - i * 0.05, 0], [0.38 - i * 0.05, 0.36], [0, 0.46], [-0.38 + i * 0.05, 0.36]], 0.11, 0.02).rotateY(Math.PI / 2), i % 2 ? m.stone : m.stone2, -0.44 + i * 0.05, 0.24 + i * 0.31, 0); o.rotation.z = -0.1 - i * 0.2; up.add(o); }
  moss(up, m, -0.42, 1.06, 0.12, 0.2); moss(up, m, -0.5, 0.78, -0.24, 0.16); moss(up, m, -0.46, 0.5, 0.26, 0.13);
  for (const s of [-1, 1]) pad(up, m, 0.98, s * 0.62, s > 0 ? 0.25 : 0.29);
  // 오른 어깨의 빈 둥지
  up.add(mesh(new THREE.TorusGeometry(0.15, 0.05, 5, 11).rotateX(Math.PI / 2), m.wood, 0, 1.2, -0.68)); up.add(mesh(new THREE.TorusGeometry(0.12, 0.035, 4, 9).rotateX(Math.PI / 2), m.moss, 0, 1.25, -0.68));
  // 머리: 어깨 사이에 낮게 묻혀 앞으로 나온다
  up.add(mesh(hull([[sq(0.13, 0.13), 0.96], [sq(0.13, 0.13), 1.1]]), m.gap, 0.13, 0, 0)); stele(up, m, 0.17, 1.05, 0.19, 0.4, 'arch');
  // 이끼 목도리: 목을 두르고 두 가닥이 등 뒤로 늘어진다
  up.add(mesh(new THREE.TorusGeometry(0.235, 0.075, 6, 12).rotateX(Math.PI / 2).scale(1.05, 1, 1.1), m.moss, 0.13, 1.09, 0));
  for (const s of [-1, 1]) { const o = mesh(prism([[-0.03, 0], [0.03, 0], [0.026, -0.4], [0, -0.48], [-0.026, -0.4]], 0.15, 0.01), m.moss, -0.14, 1.06, 0.1 + s * 0.1); o.rotation.set(0, 0, -0.5 + sw * 0.1 * s - 0.25 * k.on); up.add(o); }
  // 허리 앞뒤 돌비늘
  for (const x of [0.29, -0.29]) for (const z of [-0.16, 0.16]) { const o = mesh(prism([[-0.03, 0], [0.03, 0], [0.026, -0.36], [0, -0.44], [-0.026, -0.36]], 0.27, 0.012), z > 0 ? m.stone : m.stone2, x, 0.0, z); o.rotation.z = Math.sign(x) * (0.12 + sw * 0.07 * Math.sign(z)); up.add(o); }
  up.updateMatrixWorld(true);
  // 문짝 방패: 왼쪽 앞. 칠 때는 옆으로 젖혀 길을 연다
  const D = new THREE.Group(); D.position.set(k.n(0.62, 0.72, 0.3) - sw * 0.02, k.n(1.02, 1.08, 1.04) + bob * 0.6, k.n(0.44, 0.24, 0.72)); D.rotation.set(0, k.n(-0.28, 0.05, -0.85), k.n(0.05, 0.02, 0.14)); g.add(D);
  const leaf: P2[] = [[-0.5, -0.88], [0.5, -0.88], [0.5, 0.52], [0.42, 0.76], [0.24, 0.92], [0, 0.98], [-0.24, 0.92], [-0.42, 0.76], [-0.5, 0.52]];
  const cut = (s: number, th: number) => prism(leaf.map(([x, y]) => [x * s, y * s] as P2), th, 0.024).rotateY(Math.PI / 2);
  D.add(mesh(cut(1, 0.13), m.stone2)); D.add(mesh(cut(0.9, 0.05), m.gold, 0.056, 0, 0)); D.add(mesh(cut(0.86, 0.09), m.stone, 0.064, 0, 0));
  gateMark(D, m, 0.122, -0.08, 0, 0.46, 1.3); for (const y of [-0.7, 0.6]) for (const z of [-0.3, 0.3]) D.add(mesh(new THREE.OctahedronGeometry(0.052, 0), m.gold, 0.11, y, z));
  for (const y of [-0.5, 0.36]) D.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 7), m.gold, 0, y, 0.53)); // 떨어져 나온 경첩
  moss(D, m, 0.02, 0.9, 0.16, 0.13); moss(D, m, 0.08, -0.8, -0.3, 0.12); D.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.9, 0.58), D.localToWorld(V(-0.11, 0.06, 0.02)), 0.44, 0.44, V(-0.5, -1, 0.9), 0.165, m.stone2, m.stone, m.stone3, 0.15);
  // 오른 주먹: 뒤로 크게 감았다가 위에서 앞으로 내리친다
  const H = V(k.n(0.2 + sw * 0.16, -0.62, 1.12, 0.35), k.n(0.56, 1.5, 0.74, 2.0) + bob, k.n(-0.74, -0.72, -0.12, -0.5));
  arm(g, w2(up, 0, 0.9, -0.6), H, 0.5, 0.5, V(-0.5, -0.8, -0.9), 0.175, m.stone2, m.stone, m.stone3, 0.1);
  const F = new THREE.Group(); F.position.copy(H); F.rotation.set(0, k.n(0, 0.3, 0.2), k.n(-1.2, 0.9, -0.5)); g.add(F);
  F.add(mesh(hull([[sq(0.2, 0.19), -0.18], [sq(0.25, 0.235), -0.06], [sq(0.25, 0.235), 0.13], [sq(0.18, 0.17), 0.21]]), m.stone)); F.add(mesh(hull([[sq(0.262, 0.247), 0.0], [sq(0.262, 0.247), 0.07]]), m.gold)); for (let i = 0; i < 4; i++) F.add(mesh(new THREE.BoxGeometry(0.1, 0.17, 0.095), m.stone2, 0.235, -0.02, -0.165 + i * 0.11));
  return g;
}

/* ═════════════ 작은 파수꾼 ═════════════ */

function small(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.03), hipY = 0.46 + bob - 0.03 * k.on;
  legs(g, ph, { hipY, hipX: 0.07 * k.on * k.lunge, hipZ: 0.13, footZ: 0.16, L1: 0.22, L2: 0.22, w: 0.105, stride: 0.38, duty: 0.63, lift: 0.1, split: 0.13 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.stone3, boot3: [0.29, 0.19, 0.11] });
  const up = upperBody(g, ph, hipY, k.n(-0.06, 0.12, -0.32), 0.09); up.rotation.y += k.n(0, -0.3, 0.3);
  waist(up, m, 0.24, 0.19); up.add(mesh(hull([[sq(0.17, 0.2), 0.16], [sq(0.22, 0.26), 0.32], [sq(0.16, 0.2), 0.46]]), m.stone)); gateMark(up, m, 0.205, 0.3, 0, 0.08, 1.3);
  for (const s of [-1, 1]) block(up, m.stone2, 0, 0.32, s * 0.28, 0.12, 0.09, 0.14, 0.7);
  // 큰 머리: 둥근 비석. 뒤통수에 이끼 모자
  stele(up, m, 0.02, 0.47, 0.23, 0.46, 'arch'); moss(up, m, -0.06, 0.92, 0.04, 0.17); moss(up, m, -0.15, 0.82, -0.1, 0.12);
  up.updateMatrixWorld(true);
  // 호미: 짧은 자루 끝에 꺾인 세모 날
  const C = new THREE.Group(); C.position.set(k.n(0.24, -0.06, 0.42), k.n(0.62, 1.12, 0.6) + bob, k.n(-0.27, -0.3, -0.12)); C.rotation.set(0, 0, k.n(-0.5 + sw * 0.1, 0.8, -1.5)); g.add(C);
  C.add(mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.42, 6), m.wood, 0, 0.1, 0)); C.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 5).rotateZ(1.1), m.stone3, 0.07, 0.34, 0)); C.add(mesh(prism([[0.1, 0.3], [0.2, 0.42], [0.36, 0.2], [0.22, 0.2]], 0.15, 0.012), m.gold)); C.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.38, -0.27), C.localToWorld(V(0, 0, 0)), 0.2, 0.21, V(-0.3, -1, -0.7), 0.075, m.stone2, m.stone, m.stone3, 0.07);
  arm(g, w2(up, 0, 0.38, 0.27), w2(up, k.n(0.1 - sw * 0.1, 0.22, 0), k.n(0.08, 0.26, 0.14), 0.32), 0.2, 0.2, V(-0.3, -1, 0.7), 0.075, m.stone2, m.stone, m.stone3, 0.07);
  return g;
}

/* ═════════════ 돌팔매꾼 ═════════════ */

function slinger(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.028), hipY = 0.74 + bob - 0.06 * k.on;
  legs(g, ph, { hipY, hipX: 0.08 * k.on * k.lunge, hipZ: 0.12, footZ: 0.17, L1: 0.36, L2: 0.35, w: 0.09, stride: 0.5, duty: 0.62, lift: 0.12, split: 0.24 * k.on, thigh: m.stone2, shin: m.stone, boot: m.stone2, knee: m.gold, boot3: [0.29, 0.16, 0.11] });
  const up = upperBody(g, ph, hipY, k.n(-0.1, 0.18, -0.4), 0.07); up.rotation.y += k.n(0, -0.5, 0.45);
  waist(up, m, 0.22, 0.17); up.add(mesh(hull([[sq(0.15, 0.18), 0.16], [sq(0.2, 0.26), 0.42], [sq(0.15, 0.2), 0.58]]), m.stone)); gateMark(up, m, 0.185, 0.39, 0, 0.09);
  for (const s of [-1, 1]) block(up, m.stone2, 0, 0.44, s * 0.27, 0.13, 0.1, 0.14, 0.7);
  up.add(mesh(hull([[sq(0.06, 0.06), 0.54], [sq(0.06, 0.06), 0.66]]), m.gap, 0.02, 0, 0)); stele(up, m, 0.03, 0.63, 0.13, 0.3, 'flat');
  // 이마띠와 등에 멘 돌 자루
  up.add(mesh(hull([[sq(0.125, 0.14), 0.83], [sq(0.125, 0.14), 0.88]]), m.moss, 0.03, 0, 0)); up.add(mesh(new THREE.DodecahedronGeometry(0.2, 0).scale(0.75, 1, 1.1), m.wood, -0.27, 0.34, 0));
  for (const [y, z, r] of [[0.54, -0.08, 0.1], [0.55, 0.09, 0.09], [0.6, 0.01, 0.08]] as const) up.add(mesh(new THREE.DodecahedronGeometry(r, 0), m.stone2, -0.27, y, z));
  up.add(mesh(new THREE.TorusGeometry(0.29, 0.022, 4, 14).rotateX(0.9).scale(0.8, 1, 0.95), m.wood, -0.02, 0.36, 0));
  up.updateMatrixWorld(true);
  // 돌팔매: 손에서 늘어진 두 줄과 돌. 걸을 땐 옆에 늘어뜨리고, 던질 때 뒤로 돌렸다 앞으로 놓는다
  const H = V(k.n(0.2 + sw * 0.1, -0.24, 0.56, 0.1), k.n(0.72, 1.46, 1.14, 1.74) + bob, k.n(-0.36, -0.42, -0.1)), tip = V(H.x + k.n(0.02 + sw * 0.14, -0.62, 0.66, -0.1), H.y + k.n(-0.46, 0.1, -0.04, 0.6), H.z + k.n(-0.04, -0.12, 0.06));
  arm(g, w2(up, 0, 0.5, -0.27), H, 0.36, 0.36, V(-0.4, -0.7, -0.8), 0.07, m.stone2, m.stone, m.stone3, 0.07);
  for (const s of [-1, 1]) tube(g, H, tip.clone().add(V(0, 0, s * 0.08)), 0.013, 0.013, m.wood, 4);
  const R = new THREE.Group(); R.position.copy(tip); R.rotation.set(0.4, 0.3, k.on * 2); g.add(R); R.add(mesh(new THREE.DodecahedronGeometry(0.12, 0), m.stone)); R.add(lit(new THREE.TorusGeometry(0.115, 0.016, 4, 9), m.glow));
  arm(g, w2(up, 0, 0.5, 0.27), w2(up, k.n(0.14 - sw * 0.12, 0.46, -0.1), k.n(0.06, 0.52, 0.12), 0.34), 0.33, 0.33, V(-0.3, -1, 0.7), 0.07, m.stone2, m.stone, m.stone3, 0.07);
  return g;
}

/* ═════════════ 등불 파수꾼 ═════════════ */

function lamp(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stoneMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.022), hipY = 0.82 + bob - 0.04 * k.on;
  legs(g, ph, { hipY, hipX: 0.05 * k.on * k.lunge, hipZ: 0.13, footZ: 0.18, L1: 0.4, L2: 0.38, w: 0.1, stride: 0.48, duty: 0.64, lift: 0.1, split: 0.16 * k.on, thigh: m.stone2, shin: m.stone2, boot: m.stone, boot3: [0.31, 0.18, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.08, 0.04, -0.2), 0.05); up.rotation.y += k.n(0, 0.2, -0.16);
  waist(up, m, 0.27, 0.21); up.add(mesh(hull([[sq(0.18, 0.22), 0.16], [sq(0.23, 0.29), 0.48], [sq(0.17, 0.23), 0.68]]), m.stone)); gateMark(up, m, 0.215, 0.45, 0, 0.1, 1.5);
  // 돌비늘 치마: 여덟 장이 걸음에 맞춰 흔들린다
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, o = new THREE.Group(); o.position.set(Math.cos(a) * 0.19, 0.02, Math.sin(a) * 0.23); o.rotation.y = -a; up.add(o); const p = mesh(prism([[-0.02, 0], [0.024, 0], [0.024, -0.48], [0, -0.56], [-0.02, -0.48]], 0.19, 0.01), i % 2 ? m.stone : m.stone2); p.rotation.z = 0.2 + 0.07 * sw * Math.cos(a); o.add(p); p.add(mesh(new THREE.BoxGeometry(0.012, 0.03, 0.15), m.gold, 0.028, -0.42, 0)); }
  for (const s of [-1, 1]) pad(up, m, 0.6, s * 0.31, 0.13);
  // 머리: 위에 지붕돌을 얹었다 (석등 모양)
  up.add(mesh(hull([[sq(0.07, 0.07), 0.62], [sq(0.07, 0.07), 0.76]]), m.gap, 0.02, 0, 0)); stele(up, m, 0.03, 0.73, 0.13, 0.28, 'flat');
  up.add(mesh(hull([[ngon(6, 0.27, 0.27), 1.0], [ngon(6, 0.23, 0.23), 1.05], [ngon(6, 0.08, 0.08), 1.17]]), m.stone2, 0.03, 0, 0)); up.add(mesh(new THREE.OctahedronGeometry(0.06, 0).scale(1, 1.4, 1), m.gold, 0.03, 1.21, 0));
  moss(up, m, -0.1, 1.09, 0.08, 0.1); up.updateMatrixWorld(true);
  // 장대와 등: 쏠 때 앞으로 기울여 비춘다
  const P = new THREE.Group(); P.position.set(k.n(0.34, 0.24, 0.5), k.n(0.98, 1.08, 1.0) + bob * 0.7, k.n(-0.24, -0.24, -0.16)); P.rotation.set(0, 0, k.n(-0.06 + sw * 0.03, 0.26, -0.5)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.026, 0.034, 2.2, 6), m.wood, 0, 0.1, 0)); for (const y of [-0.86, 0.5, 1.1]) P.add(mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.07, 7), m.gold, 0, y, 0));
  P.add(mesh(new THREE.TorusGeometry(0.17, 0.026, 5, 9, Math.PI), m.gold, 0.17, 1.16, 0)); P.updateMatrixWorld(true);
  const T = P.localToWorld(V(0.34, 1.12, 0)), L = new THREE.Group(); L.position.copy(T); L.rotation.z = sw * 0.12 + 0.2 * k.on; g.add(L);
  L.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4), m.gold, 0, -0.06, 0)); L.add(mesh(hull([[ngon(6, 0.19, 0.19), -0.2], [ngon(6, 0.05, 0.05), -0.1]]), m.stone2)); L.add(lit(hull([[ngon(6, 0.1, 0.1), -0.44], [ngon(6, 0.125, 0.125), -0.32], [ngon(6, 0.1, 0.1), -0.2]]), m.core));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; L.add(mesh(new THREE.BoxGeometry(0.022, 0.26, 0.022), m.gold, Math.cos(a) * 0.14, -0.32, Math.sin(a) * 0.14)); } L.add(mesh(hull([[ngon(6, 0.1, 0.1), -0.54], [ngon(6, 0.17, 0.17), -0.48], [ngon(6, 0.17, 0.17), -0.44]]), m.stone2)); L.add(lit(new THREE.TorusGeometry(0.2, 0.012, 4, 14).rotateX(Math.PI / 2), m.glow, 0, -0.32, 0));
  arm(g, w2(up, 0, 0.55, -0.3), P.localToWorld(V(0, 0.08, 0)), 0.32, 0.33, V(-0.3, -1, -0.8), 0.078, m.stone2, m.stone, m.stone3, 0.075);
  arm(g, w2(up, 0, 0.55, 0.3), w2(up, 0.2 - sw * 0.1, 0.1, 0.32).lerp(P.localToWorld(V(0, -0.24, 0)), Math.min(1, k.on * 1.2)), 0.34, 0.36, V(-0.3, -1, 0.8), 0.078, m.stone2, m.stone, m.stone3, 0.075);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ms_hero: hero, ms_small: small, ms_slinger: slinger, ms_lamp: lamp };
