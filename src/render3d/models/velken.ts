/* 5.103 벨켄 (심층 · 화구지기) 병력. 앞 = +x, 위 = +y. 자세마다 조각 수가 같다.
 * 화구 파수꾼: 구운 돌방패 + 짧은 망치 · 증기 작살꾼: 등의 압력솥과 굵은 작살포 · 현무암 거수: 등에 굴뚝이 솟은 바위 짐승 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, ngon, prism, slab, strut, seg, tube, joint, step, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

const rock = (c: number, r = 0.95) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.02, flatShading: true }));
const M = {
  basalt: rock(0x4b4541), dark: rock(0x2b2725), pale: rock(0x7a6d62), hide: rock(0x5a3d2c), cloth: rock(0x74452a),
  skin: rock(0x6d5648), copper: kitMat(new THREE.MeshStandardMaterial({ color: 0xa8673c, roughness: 0.45, metalness: 0.6, flatShading: true })),
  iron: kitMat(new THREE.MeshStandardMaterial({ color: 0x57524e, roughness: 0.5, metalness: 0.6, flatShading: true })),
  lava: glowMat(0xff7a2a, 2.1), ember: glowMat(0xffb45a, 1.7), eye: glowMat(0xffd08a, 2.4),
};

/** 머리: 사람 꼴 얼굴. 정수리는 겹겹이 식은 용암이 둥글게 덮고, 이마 아래 그늘에 눈 두 점, 볼에 불틈 */
function head(up: THREE.Object3D, x: number, y: number, k = 1): void {
  up.add(mesh(hull([[oval(8, 0.075 * k, 0.07 * k), -0.13 * k], [oval(8, 0.115 * k, 0.1 * k), -0.05 * k], [oval(8, 0.12 * k, 0.115 * k), 0.05 * k], [oval(8, 0.09 * k, 0.09 * k), 0.12 * k]]), M.skin, x, y, 0));
  for (const [dx, dy, r, h] of [[-0.02, 0.05, 0.145, 0.06], [-0.035, 0.1, 0.12, 0.055], [-0.05, 0.145, 0.08, 0.05]] as const)
    up.add(mesh(hull([[ngon(7, r * k, r * 0.95 * k, dy * 9), 0], [ngon(7, r * k, r * 0.95 * k, dy * 9), h * 0.6 * k], [ngon(7, r * 0.7 * k, r * 0.7 * k, dy * 9), h * k]]), dy === 0.1 ? M.dark : M.basalt, x + dx * k, y + dy * k, 0));
  for (const z of [-1, 1]) {
    up.add(lit(new THREE.BoxGeometry(0.02 * k, 0.022 * k, 0.045 * k), M.eye, x + 0.115 * k, y + 0.022 * k, z * 0.045 * k));
    up.add(lit(new THREE.BoxGeometry(0.012 * k, 0.07 * k, 0.012 * k), M.lava, x + 0.088 * k, y - 0.055 * k, z * 0.062 * k));
  }
}

/* ───────── 화구 파수꾼 ───────── */
function warden(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph), hipY = 0.62 + bobOf(k.ph, 0.02) - k.n(0, 0.03, 0.06);
  legs(g, k.ph, { hipY, hipZ: 0.13, footZ: 0.17, L1: 0.32, L2: 0.32, stride: 0.42, lift: 0.1, duty: 0.6, w: 0.085, thigh: M.hide, shin: M.basalt, boot: M.dark, knee: M.pale, boot3: [0.32, 0.17, 0.13], split: k.on * 0.1 });
  const up = upperBody(g, k.ph, hipY, k.n(-0.06, 0.04, -0.2), 0.06);
  up.add(mesh(hull([[oval(8, 0.15, 0.18), -0.05], [oval(8, 0.2, 0.25), 0.22], [oval(8, 0.19, 0.29), 0.42], [oval(8, 0.1, 0.13), 0.53]]), M.hide));
  // 가슴과 등: 겹쳐 두른 돌판, 사이로 불빛
  up.add(mesh(prism([[0.13, 0.1], [0.24, 0.2], [0.23, 0.42], [0.1, 0.5], [0.08, 0.12]], 0.34, 0.03), M.basalt));
  up.add(mesh(prism([[-0.12, 0.04], [-0.26, 0.2], [-0.24, 0.46], [-0.06, 0.54], [-0.08, 0.06]], 0.4, 0.03), M.dark));
  for (const z of [-0.07, 0.07]) up.add(lit(new THREE.BoxGeometry(0.02, 0.2, 0.02), M.lava, 0.262, 0.3, z));
  up.add(mesh(slab(oval(8, 0.2, 0.225), 0.07, 0.015), M.cloth, 0, -0.05, 0));
  up.add(mesh(prism([[0.02, 0], [0.05, -0.3], [-0.03, -0.32], [-0.03, 0]], 0.2, 0.01), M.cloth, 0.19, -0.02, 0));
  for (const z of [-1, 1]) up.add(mesh(hull([[ngon(6, 0.13, 0.11), 0, 1], [ngon(6, 0.11, 0.1), 0.09, 0.9], [ngon(6, 0.05, 0.05), 0.15]]), M.basalt, 0, 0.4, z * 0.3));
  head(up, 0.03, 0.66);
  up.updateMatrixWorld(true);
  // 왼손 돌방패: 위아래로 긴 여섯모, 가운데 화구 자국
  const SL = w2(up, 0.02, 0.4, -0.3), HL = SL.clone().add(V(k.n(0.32, 0.26, 0.36), -0.22, k.n(0.08, 0, 0.04)));
  arm(g, SL, HL, 0.24, 0.24, V(-0.3, -0.6, -1), 0.062, M.skin, M.hide, M.dark);
  const sh = new THREE.Group(); sh.position.copy(HL).add(V(0.07, 0.04, 0)); sh.rotation.y = k.n(0.12, 0.3, 0.05);
  const face: P2[] = [[-0.21, -0.36], [0.21, -0.36], [0.28, 0.02], [0.2, 0.4], [0, 0.48], [-0.2, 0.4], [-0.28, 0.02]];
  sh.add(mesh(prism(face, 0.09, 0.03).rotateY(Math.PI / 2), M.basalt));
  sh.add(mesh(prism(face.map(([a, b]) => [a * 0.7, b * 0.7] as P2), 0.05, 0.02).rotateY(Math.PI / 2), M.pale, 0.055, 0, 0));
  sh.add(lit(new THREE.TorusGeometry(0.095, 0.02, 5, 9).rotateY(Math.PI / 2), M.lava, 0.09, 0.03, 0));
  for (const [y0, z0, y1, z1] of [[0.12, 0.03, 0.29, 0.08], [-0.05, -0.05, -0.22, -0.09], [0.0, 0.09, -0.08, 0.17]] as const) tube(sh, V(0.088, y0, z0), V(0.088, y1, z1), 0.013, 0.007, M.lava, 4, true);
  g.add(sh);
  // 오른손 돌망치: 뒤로 들었다가 내리친다
  const SR = w2(up, 0, 0.4, 0.3), HR = SR.clone().add(k.v(V(0.2, -0.3, 0.1), V(-0.12, 0.26, 0.12), V(0.4, -0.14, -0.06)));
  arm(g, SR, HR, 0.25, 0.25, V(-1, -0.4, 0.5), 0.066, M.skin, M.hide, M.dark);
  const dir = k.v(V(0.92, 0.3, 0.2), V(-0.6, 0.8, 0.05), V(0.95, -0.25, -0.1)).normalize();
  tube(g, HR.clone().addScaledVector(dir, -0.14), HR.clone().addScaledVector(dir, 0.36), 0.024, 0.024, M.iron, 6);
  const hd = new THREE.Group(); hd.position.copy(HR).addScaledVector(dir, 0.38); hd.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  hd.add(mesh(hull([[ngon(6, 0.13, 0.08), -0.075, 0.85], [ngon(6, 0.14, 0.09), 0], [ngon(6, 0.13, 0.08), 0.075, 0.85]]), M.basalt));
  hd.add(lit(new THREE.BoxGeometry(0.2, 0.025, 0.185), M.lava));
  g.add(hd);
  return g;
}

/* ───────── 증기 작살꾼 ───────── */
function harpooner(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph), hipY = 0.64 + bobOf(k.ph, 0.022) - k.on * 0.04;
  legs(g, k.ph, { hipY, hipZ: 0.1, footZ: 0.12, L1: 0.33, L2: 0.33, stride: 0.46, lift: 0.11, duty: 0.58, w: 0.068, thigh: M.cloth, shin: M.hide, boot: M.dark, knee: M.basalt, split: k.on * 0.14 });
  const up = upperBody(g, k.ph, hipY, k.n(-0.12, -0.1, 0.02), 0.06);
  up.add(mesh(hull([[oval(8, 0.12, 0.14), -0.05], [oval(8, 0.15, 0.18), 0.2], [oval(8, 0.14, 0.2), 0.38], [oval(8, 0.07, 0.09), 0.48]]), M.hide));
  up.add(mesh(prism([[0.1, 0.02], [0.18, 0.14], [0.17, 0.36], [0.06, 0.44], [0.05, 0.04]], 0.24, 0.025), M.cloth));
  up.add(mesh(slab(oval(8, 0.15, 0.17), 0.06, 0.012), M.dark, 0, -0.05, 0));
  for (const z of [-1, 1]) {
    up.add(mesh(prism([[-0.11, 0], [0.11, 0], [0.13, -0.26], [-0.1, -0.3]], 0.03, 0.01), M.cloth, 0, -0.03, z * 0.15));
    up.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.045), M.dark, 0.13, 0.24, z * 0.09));
  }
  // 등의 압력솥: 구리 솥 · 쇠테 셋 · 불구멍 · 굴뚝
  const pot = new THREE.Group(); pot.position.set(-0.27, 0.22, 0); pot.rotation.z = 0.08; up.add(pot);
  pot.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.4, 10), M.copper));
  pot.add(mesh(new THREE.SphereGeometry(0.15, 10, 5, 0, TAU, 0, Math.PI / 2), M.copper, 0, 0.2, 0));
  for (const y of [-0.15, 0.02, 0.18]) pot.add(mesh(new THREE.TorusGeometry(0.165 - y * 0.05, 0.016, 5, 12).rotateX(Math.PI / 2), M.iron, 0, y, 0));
  pot.add(lit(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8).rotateZ(Math.PI / 2), M.lava, -0.165, -0.07, 0));
  tube(pot, V(-0.03, 0.3, 0.05), V(-0.07, 0.56, 0.06), 0.04, 0.034, M.iron, 7);
  pot.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.05, 7), M.dark, -0.072, 0.57, 0.06));
  pot.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 7), M.ember, -0.075, 0.598, 0.06));
  head(up, 0.04, 0.59, 0.9);
  up.updateMatrixWorld(true);
  // 작살포: 허리께에서 두 손으로. 쏘면 뒤로 밀리고 작살이 들어간다
  const gun = new THREE.Group(), back = k.n(0, 0.03, -0.13);
  gun.position.set(0.2 + back, hipY + 0.2 + k.on * 0.07, 0.12); gun.rotation.z = k.n(-0.12, 0.03, 0.09); g.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.52, 9).rotateZ(-Math.PI / 2), M.iron, 0.12, 0, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.09, 9).rotateZ(-Math.PI / 2), M.copper, 0.36, 0, 0));
  gun.add(mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.15, 9).rotateZ(-Math.PI / 2), M.copper, -0.1, 0, 0));
  gun.add(mesh(prism([[-0.16, 0.03], [-0.36, -0.03], [-0.36, -0.13], [-0.16, -0.05]], 0.06, 0.012), M.hide));
  gun.add(lit(new THREE.BoxGeometry(0.16, 0.02, 0.02), M.ember, 0.12, 0.062, 0));
  const sx = k.n(0.44, 0.44, 0.3);
  tube(gun, V(0.2, 0, 0), V(sx + 0.16, 0, 0), 0.018, 0.018, M.pale, 6);
  gun.add(mesh(prism([[0.2, 0], [0.02, 0.055], [0.05, 0], [0.02, -0.055]], 0.035, 0.008), M.pale, sx + 0.12, 0, 0));
  gun.add(mesh(prism([[0.2, 0], [0.02, 0.055], [0.05, 0], [0.02, -0.055]], 0.035, 0.008).rotateX(Math.PI / 2), M.pale, sx + 0.12, 0, 0));
  gun.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => gun.localToWorld(V(x, y, z));
  arm(g, w2(up, 0.02, 0.36, 0.2), at(-0.16, -0.07, 0.02), 0.22, 0.22, V(-1, -0.5, 0.6), 0.052, M.skin, M.hide, M.dark, 0.055);
  arm(g, w2(up, 0.04, 0.36, -0.2), at(0.14, -0.08, -0.02), 0.25, 0.25, V(0, -1, -0.7), 0.052, M.skin, M.hide, M.dark, 0.055);
  // 솥에서 포로 가는 김관
  const a = w2(up, -0.27, 0.06, 0.16), b = at(-0.16, 0.05, 0.03), mid = a.clone().lerp(b, 0.5).add(V(0, -0.07, 0.13));
  tube(g, a, mid, 0.022, 0.022, M.copper, 6); tube(g, mid, b, 0.022, 0.022, M.copper, 6);
  return g;
}

/* ───────── 현무암 거수: 앞이 높고 뒤가 낮은 네 다리 바위 몸. 머리 대신 앞가슴 깊이 불구멍 하나 ───────── */
function colossus(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph), walk = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : 0;
  const rear = k.n(0, 0.3, -0.12), y0 = 0.98 + bobOf(k.ph, 0.03);
  const body = new THREE.Group(); body.position.set(-0.5, y0, 0); body.rotation.set(walk * 0.03, walk * 0.03, rear); g.add(body);
  // 몸통: 겹친 바위 세 덩이 (엉덩이 · 허리 · 어깨)
  body.add(mesh(hull([[ngon(7, 0.3, 0.32), -0.26, 0.8], [ngon(7, 0.4, 0.42), 0.02], [ngon(7, 0.3, 0.32), 0.3, 0.8]]), M.basalt, 0, 0, 0));
  body.add(mesh(hull([[ngon(7, 0.34, 0.34, 0.2), -0.2, 0.8], [ngon(7, 0.42, 0.44, 0.2), 0.1], [ngon(7, 0.3, 0.32, 0.2), 0.42, 0.85]]), M.dark, 0.42, 0.1, 0));
  body.add(mesh(hull([[ngon(8, 0.36, 0.4), -0.3, 0.75], [ngon(8, 0.5, 0.62), 0.05], [ngon(8, 0.44, 0.55), 0.34], [ngon(8, 0.22, 0.26), 0.56]]), M.basalt, 0.88, 0.2, 0));
  // 등판: 비늘처럼 겹친 넓은 돌판
  for (const [x, y, s, r] of [[0.02, 0.32, 0.8, 0.25], [0.36, 0.5, 0.95, 0.3], [0.72, 0.72, 1.1, 0.25]] as const) {
    const p = mesh(slab([[-0.3 * s, -0.3 * s], [0.18 * s, -0.36 * s], [0.3 * s, 0], [0.18 * s, 0.36 * s], [-0.3 * s, 0.3 * s]], 0.1, 0.03), M.pale, x, y, 0); p.rotation.z = r; body.add(p);
  }
  // 등의 굴뚝 넷: 식은 용암 원뿔 + 달아오른 구멍
  for (const [x, y, z, h, r] of [[0.7, 0.74, 0.24, 0.4, 0.13], [0.62, 0.74, -0.2, 0.52, 0.15], [0.28, 0.54, 0.12, 0.34, 0.12], [0.0, 0.36, -0.1, 0.26, 0.1]] as const) {
    const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.set(z * 0.8, 0, 0.18); body.add(c);
    c.add(mesh(new THREE.CylinderGeometry(r * 0.55, r * 1.15, h, 7), M.dark, 0, h / 2, 0));
    c.add(mesh(new THREE.TorusGeometry(r * 0.55, r * 0.16, 5, 7).rotateX(Math.PI / 2), M.basalt, 0, h, 0));
    c.add(lit(new THREE.CylinderGeometry(r * 0.44, r * 0.44, 0.02, 7), M.lava, 0, h + 0.005, 0));
  }
  // 앞가슴의 불구멍: 움푹한 돌테 안의 불빛 + 위로 덮인 돌 처마
  const maw = new THREE.Group(); maw.position.set(1.36, 0.2, 0); maw.rotation.z = -0.22; body.add(maw);
  maw.add(mesh(new THREE.TorusGeometry(0.21, 0.08, 6, 8).rotateY(Math.PI / 2), M.dark));
  maw.add(lit(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 8).rotateZ(Math.PI / 2), M.lava, -0.01, 0, 0));
  maw.add(lit(new THREE.OctahedronGeometry(0.085, 0).scale(0.5, 1, 1), M.eye, 0.02, 0, 0));
  maw.add(mesh(prism([[-0.24, 0.2], [0.17, 0.17], [0.1, 0.28], [-0.24, 0.36]], 0.56, 0.03), M.pale));
  // 옆구리 불틈
  for (const z of [-1, 1]) for (const [x, a, b] of [[0.32, -0.12, 0.2], [0.62, -0.02, 0.32]] as const) tube(body, V(x, a, z * 0.43), V(x + 0.09, b, z * 0.45), 0.02, 0.012, M.lava, 4, true);
  body.updateMatrixWorld(true);
  const W = (x: number, y: number, z: number) => body.localToWorld(V(x, y, z));
  // 다리: 앞은 길고 굵어 땅을 내리치고, 뒤는 짧게 버틴다
  const limb = (hip: THREE.Vector3, foot: THREE.Vector3, L: number, w: number, pole: THREE.Vector3, tilt: number) => {
    const an = foot.clone().add(V(-0.02, w * 1.1, 0)), kn = joint(hip, an, L, L, pole);
    strut(g, hip, kn, seg(w), w * 1.9, M.basalt, V(1, 0, 0)); strut(g, kn, an, seg(w * 1.12, 0.95), w * 2.1, M.dark, V(1, 0, 0));
    g.add(mesh(hull([[ngon(6, w * 0.95), -w * 0.6, 0.8], [ngon(6, w * 1.05), 0], [ngon(6, w * 0.8), w * 0.6, 0.8]]), M.pale, kn.x, kn.y, kn.z));
    const f = new THREE.Group(); f.position.copy(foot); f.rotation.z = tilt; g.add(f);
    f.add(mesh(hull([[ngon(7, w * 1.65, w * 1.55), 0], [ngon(7, w * 1.6, w * 1.5), w * 0.55], [ngon(7, w * 0.95), w * 1.4]]), M.basalt));
    f.add(lit(new THREE.TorusGeometry(w * 1.42, w * 0.13, 4, 7).rotateX(Math.PI / 2), M.lava, 0, w * 0.72, 0));
  };
  for (const z of [-1, 1]) {
    const [dx, u] = step(k.ph, z > 0 ? 0 : 0.5, 0.5, 0.16, 0.64), [ex, v] = step(k.ph, z > 0 ? 0.5 : 0, 0.42, 0.12, 0.64);
    limb(W(1.0, 0.12, z * 0.52), V(0.62 + dx + k.n(0, 0.08, 0.26), u + k.n(0, 0.85, 0), z * 0.62), 0.62, 0.17, V(-1, 0.3, z * 0.5), k.n(-u * 0.6, 0.5, 0));
    limb(W(0.0, -0.05, z * 0.34), V(-0.52 + ex, v, z * 0.44), 0.5, 0.14, V(1, 0.2, z * 0.3), -v * 0.6);
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { vn_warden: warden, vn_harpooner: harpooner, vn_colossus: colossus };
