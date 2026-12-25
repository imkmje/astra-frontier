/* 5.104 레테 (잔향 · 꿈지기) 병력. 앞 = +x, 위 = +y. 자세마다 조각 수가 같다.
 * 무너진 개척지 병동에 남은 넋들. 오연·토니카 망령과 한 집안(해진 수의)이되, 빛은 달빛 푸른 흰빛이고 천은 병동의 바랜 홑이불빛.
 * 등불지기: 긴 장대 끝 유리 등 · 실 잣는 이: 옆구리에 낀 물레 · 요람지기: 가슴에 초승달 요람을 품은 큰 넋 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { boneMat, bob, clothMat, cyc, figure, glowMat, grp, hand, metalMat, put, ribbon, rod, sleeve, TAU, V, veilMat, voidMat } from '../spectreKit';

const LT = { cloth: 0x9aa0b4, mantle: 0x5c6480, moon: 0xb8c4ff, pale: 0xf0f2ff, iron: 0x4a4e5c, wood: 0x5a4a44 };
const mats = () => ({
  cloth: clothMat(LT.cloth, 0x8f9ccc, 0.26),
  mantle: clothMat(LT.mantle, 0x6472a4, 0.24),
  core: veilMat(0xaab8ff, 0.55, 1.6),
  dark: voidMat(0x05060c),
  eye: glowMat(LT.moon, 1.9),
  bone: boneMat(0xd4d4de),
});
/** 초승달: 두께 있는 달 조각 (가운데가 두껍고 끝이 뾰족하다). open: 벌어진 쪽 각도 */
function crescent(r: number, thick: number, depth: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, r, Math.PI * 1.08, Math.PI * 1.92, false);
  sh.absarc(0, r * 0.42, Math.hypot(r * Math.cos(Math.PI * 1.08), r * Math.sin(Math.PI * 1.08) - r * 0.42), Math.PI * 1.78, Math.PI * 1.22, true);
  void thick;
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth / 2);
}

/** 등불지기: 두 손으로 쥔 장대를 뒤로 끌었다가 앞으로 크게 휘두른다 */
function lantern(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0, L = 1.1;
  const iron = metalMat(LT.iron, 0.75, 0.42), wood = metalMat(LT.wood, 0.1, 0.8);
  const f = figure({ ph, base: 0.64 + bob(ph) * 0.06, len: L, maxDrop: 0.42, rs: 0.24, rh: 0.31, hoodR: 0.18, ...m, nStrips: 6, stripLen: 0.5, lean: k.n(0.08, -0.06, 0.32), headTilt: -0.06, mantleLen: 0.42, peak: 1.05, seed: 23 });
  const { body } = f; body.position.x += k.on * 0.14 * k.lunge; body.rotation.y = k.n(0, -0.7, 0.55);
  // 흰 앞치마: 가슴에서 무릎까지, 허리에 묶은 끈
  const apron = clothMat(0xd6d8e2, 0xb8c0e0, 0.24), fl = moving ? Math.sin(u * TAU) * 0.03 : 0;
  put(body, ribbon([V(0.2, L - 0.2, 0), V(0.2, L * 0.5, 0), V(0.29 + fl, L * 0.22, 0), V(0.36 + fl * 2, -0.02, 0)], [0.1, 0.13, 0.17, 0.19], V(0, 0, 1), 0.2, V(1, 0, 0)), apron);
  put(body, new THREE.TorusGeometry(0.2, 0.022, 4, 16).rotateX(Math.PI / 2).scale(1, 1, 0.92), m.mantle, 0, L * 0.5, 0);
  // 장대: 두 손 사이를 지난다
  const wR = k.v(V(0.3, L - 0.42, 0.24), V(-0.08, L - 0.02, 0.4), V(0.48, L - 0.42, 0.06)), wL = k.v(V(0.24, L - 0.72, 0.06), V(0.16, L - 0.36, 0.2), V(0.26, L - 0.6, -0.22));
  const dir = k.v(V(0.34, 0.94, 0.04), V(-0.72, 0.62, 0.3), V(0.9, 0.2, 0.36)).normalize();
  const tip = wR.clone().addScaledVector(dir, 0.72), end = wR.clone().addScaledVector(dir, -0.78);
  rod(body, end, tip, 0.02, 0.018, wood, 6);
  for (const [s, w] of [[1, wR], [-1, wL]] as const) {
    sleeve(body, f.shoulder(s), k.v(V(0.14, L - 0.38, s * 0.33), V(0.06, L - 0.16, s * 0.4), V(0.24, L - 0.28, s * 0.28)), w, 0.062, m.cloth);
    hand(body, w, V(0.7, 0.3, -s * 0.4), 0.13, m.bone, 0.3, 0.85);
  }
  // 등: 쇠 갈고리에 늘 똑바로 매달리고, 휘두를 때는 뒤처진다
  const hook = tip.clone().add(V(0.12, 0.02, 0)); rod(body, tip, hook, 0.014, 0.012, iron, 5);
  const G = grp(body, hook.x, hook.y, hook.z, 0, 0, k.n(moving ? Math.sin(u * TAU) * 0.18 : 0, 0.5, -0.7));
  put(G, new THREE.TorusGeometry(0.035, 0.009, 4, 10), iron, 0, -0.035, 0);
  put(G, new THREE.ConeGeometry(0.12, 0.09, 6), iron, 0, -0.11, 0);
  put(G, new THREE.CylinderGeometry(0.075, 0.088, 0.17, 6), glowMat(LT.pale, 2.2), 0, -0.24, 0, false);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; rod(G, V(Math.cos(a) * 0.095, -0.15, Math.sin(a) * 0.095), V(Math.cos(a) * 0.105, -0.335, Math.sin(a) * 0.105), 0.008, 0.008, iron, 4); }
  put(G, new THREE.CylinderGeometry(0.115, 0.1, 0.035, 6), iron, 0, -0.35, 0);
  put(G, new THREE.IcosahedronGeometry(0.17, 1), veilMat(LT.moon, 0.2, 1.4), 0, -0.24, 0, false);
  return f.root;
}

/** 실 잣는 이: 왼쪽 옆구리의 물레를 돌려 오른손으로 실 끝을 튕겨 보낸다 */
function spinner(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0, L = 1.0;
  const wood = metalMat(0x8a7466, 0.1, 0.7), thread = glowMat(LT.pale, 2.1);
  const f = figure({ ph, base: 0.76 + bob(ph) * 0.07, len: L, maxDrop: 0.52, rs: 0.17, rh: 0.25, hoodR: 0.16, ...m, nStrips: 5, stripLen: 0.62, lean: k.n(0.03, -0.12, 0.14), headTilt: 0.05, peak: 1.45, seed: 31 });
  const { body } = f; body.rotation.y = k.n(0, 0.3, -0.25);
  // 물레바퀴: 살 여섯, 테 바깥으로 빛나는 실
  const W = grp(body, 0.14, L * 0.46, -0.34, 0, 0.2, moving ? -u * TAU : -k.n(0, 1.1, 2.2));
  put(W, new THREE.TorusGeometry(0.27, 0.022, 5, 22), wood); put(W, new THREE.TorusGeometry(0.29, 0.008, 3, 26), thread, 0, 0, 0, false);
  put(W, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8).rotateX(Math.PI / 2), wood);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; rod(W, V(0, 0, 0), V(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0), 0.012, 0.012, wood, 4); }
  rod(body, V(0.0, L * 0.46, -0.28), V(0.02, L * 0.5, -0.1), 0.025, 0.03, wood, 5);
  // 등에 멘 실패 둘
  for (const s of [-1, 1]) { const B = grp(body, -0.24, L * 0.66, s * 0.1, s * 0.25, 0, 0.2); put(B, new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8), thread, 0, 0, 0, false); for (const y of [-0.12, 0.12]) put(B, new THREE.CylinderGeometry(0.085, 0.085, 0.025, 8), wood, 0, y, 0); }
  // 왼손은 바퀴 테를, 오른손은 실 끝을
  const wL = V(0.3, L * 0.62, -0.32), wR = k.v(V(0.36, L - 0.38, 0.2), V(0.0, L - 0.1, 0.36), V(0.62, L - 0.22, 0.04));
  sleeve(body, f.shoulder(-1), V(0.12, L - 0.36, -0.34), wL, 0.048, m.cloth); hand(body, wL, V(0.7, -0.4, 0), 0.11, m.bone, 0.5, 0.5);
  sleeve(body, f.shoulder(1), k.v(V(0.14, L - 0.34, 0.28), V(-0.04, L - 0.24, 0.34), V(0.3, L - 0.24, 0.18)), wR, 0.048, m.cloth); hand(body, wR, V(1, 0.15, -0.1), 0.12, m.bone, 0.8, 0.25);
  const a = V(0.2, L * 0.46 + 0.29, -0.33), mid = a.clone().lerp(wR, 0.5).add(V(0.06, -0.09, 0));
  rod(body, a, mid, 0.009, 0.009, thread, 4); rod(body, mid, wR, 0.009, 0.009, thread, 4);
  put(body, new THREE.OctahedronGeometry(0.045, 0), thread, wR.x + 0.1, wR.y + 0.02, wR.z, false);
  return f.root;
}

/** 요람지기: 넓은 어깨에서 겹겹이 이불이 흘러내리고, 가슴 앞 두 손 사이에 초승달 요람이 매달려 흔들린다 */
function cradle(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0, L = 1.62;
  const iron = metalMat(0x6a6f86, 0.7, 0.4), quilt = [clothMat(0x7f88a8, 0x6f7cb0, 0.24), veilMat(0x9aa8e8, 0.4, 0.7), veilMat(0xb8c4ff, 0.26, 0.9)];
  const f = figure({ ph, base: 0.8 + bob(ph) * 0.05, len: L, maxDrop: 0.7, backLong: 0.5, rs: 0.4, rh: 0.5, hoodR: 0.25, ...m, nStrips: 7, stripLen: 0.68, lean: k.n(0.05, -0.12, 0.2), headTilt: -0.16, mantleLen: 0.36, peak: 0.95, seed: 41,
    veils: { mats: quilt, y0: L * 0.52, r0: 0.36, y1: L * 0.2, r1: 0.5, step: 0.14, spread: 0.05, jags: 10 } });
  const { body } = f;
  // 어깨를 덮은 누비이불: 마름모 누빔 줄
  for (const s of [-1, 1]) { const P = grp(body, 0.02, L - 0.12, s * 0.42, s * 0.5, 0, 0); put(P, new THREE.SphereGeometry(0.25, 8, 5, 0, TAU, 0, Math.PI * 0.55).scale(1, 0.7, 0.9), quilt[0]); for (const y of [0.03, 0.1]) put(P, new THREE.TorusGeometry(0.24 - y * 0.5, 0.012, 3, 14).rotateX(Math.PI / 2).scale(1, 1, 0.9), glowMat(LT.moon, 1.1), 0, y, 0, false); }
  // 머리 뒤 둥근 달무리
  const halo = grp(body, -0.14, L + 0.32, 0, 0, Math.PI / 2, 0);
  put(halo, new THREE.TorusGeometry(0.4, 0.02, 4, 30), iron); put(halo, new THREE.TorusGeometry(0.35, 0.01, 3, 28), glowMat(LT.moon, 1.9), 0, 0, 0, false);
  for (let i = 0; i < 5; i++) { const a = Math.PI * (0.18 + i * 0.16); rod(halo, V(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0), V(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0), 0.014, 0.004, iron, 4); }
  // 두 손: 요람 줄을 쥐고 흔든다. 칠 때는 들어 올렸다가 앞으로 민다
  const sway = moving ? Math.sin(u * TAU) * 0.14 : 0, hands: THREE.Vector3[] = [];
  for (const s of [-1, 1] as const) {
    const w = k.v(V(0.56, L - 0.36, s * 0.34), V(0.34, L - 0.08, s * 0.36), V(0.78, L - 0.3, s * 0.3)); hands.push(w);
    sleeve(body, f.shoulder(s), k.v(V(0.26, L - 0.56, s * 0.56), V(0.12, L - 0.36, s * 0.62), V(0.4, L - 0.42, s * 0.5)), w, 0.095, m.cloth);
    hand(body, w, V(0.6, 0.5, -s * 0.4), 0.19, m.bone, 0.4, 0.7);
  }
  const c = hands[0].clone().add(hands[1]).multiplyScalar(0.5), C = grp(body, c.x, c.y - 0.42, 0, k.n(sway, 0, 0), Math.PI / 2, k.n(0, 0.1, -0.25));
  put(C, crescent(0.36, 0.1, 0.22), metalMat(0xaab0c8, 0.5, 0.4)); put(C, crescent(0.31, 0.06, 0.27), glowMat(LT.moon, 1.5), 0, 0.012, 0, false);
  put(C, new THREE.SphereGeometry(0.13, 12, 8), glowMat(LT.pale, 2.3), 0, -0.1, 0, false); put(C, new THREE.IcosahedronGeometry(0.22, 1), veilMat(LT.moon, 0.22, 1.4), 0, -0.1, 0, false);
  for (const h of hands) rod(body, h, V(c.x, c.y - 0.5, h.z * 0.98), 0.012, 0.012, iron, 4);
  return f.root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lt_lantern: lantern, lt_spinner: spinner, lt_cradle: cradle };
