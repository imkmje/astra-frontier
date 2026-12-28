/**
 * 타마르 부대 (폭풍족: 천 년 동안 구름 위를 떠돈 뱃사람들, 5.190). 앞이 +x, 위가 +y.
 * 공통: 구릿빛 장비, 바랜 돛천 망토, 붉은 허리띠. 푸른빛은 전기가 담긴 곳에만 있다.
 *  - tm_hooker 갈고리 선원: 다부지고 팔이 굵다. 머리에 두건, 짧은 돛 망토. 두 손으로 제 키보다 긴 구리 갈고리 장대를 휘두른다.
 *  - tm_harpooner 작살 사수: 키가 크고 마르다. 챙 달린 가죽 모자와 둥근 물안경, 등에 쇠줄 감개. 작살이 꽂힌 구리 작살총을 겨눈다.
 *  - tm_sailcar 돛 전차: 배를 닮은 바퀴 수레. 뒤로 기운 돛대에 삼각돛, 뱃머리의 던지기 팔이 번개 병을 던진다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, prism, slab, tube, type P2 } from '../shapeKit';
import { coil, jar, sailCape, sailCloth, sash, stormMats } from '../stormKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

/* ═════════════ 갈고리 선원 ═════════════ */

function hooker(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.036), hipY = 0.76 + bob - 0.06 * k.on * k.lunge;
  legs(g, ph, { hipY, hipX: 0.07 * k.on * k.lunge, hipZ: 0.12, footZ: 0.17, L1: 0.38, L2: 0.37, w: 0.098, stride: 0.64, duty: 0.58, lift: 0.14, split: 0.18 * k.on, thigh: m.cloth, shin: m.leather, boot: m.leather2, knee: m.copper2, boot3: [0.31, 0.14, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.08, 0.14, -0.38), 0.1);
  up.rotation.y += k.n(0, 0.6, -0.55);
  // 허리 · 통 넓은 바지 윗단 · 가죽 조끼 · 벌어진 앞섶
  up.add(mesh(hull([[oval(9, 0.2, 0.24), -0.14], [oval(9, 0.19, 0.23), 0.02], [oval(9, 0.17, 0.2), 0.12]]), m.cloth));
  sash(up, m, 0.1, 0.19, 0.225, sw * 0.18);
  up.add(mesh(hull([[oval(9, 0.17, 0.21), 0.12], [oval(9, 0.215, 0.285, 1.05), 0.38], [oval(9, 0.175, 0.26), 0.54], [oval(9, 0.09, 0.12), 0.61]]), m.leather));
  up.add(mesh(prism([[0.0, 0.16], [0.05, 0.42], [0.02, 0.56], [-0.05, 0.56], [-0.05, 0.16]], 0.13, 0.01), m.skin, 0.17, 0, 0));
  for (const y of [0.24, 0.34, 0.44]) up.add(mesh(new THREE.BoxGeometry(0.03, 0.022, 0.2), m.rope, 0.218 - Math.abs(y - 0.36) * 0.12, y, 0));
  // 어깨: 왼쪽에만 겹구리 견갑, 오른쪽은 맨살과 밧줄 타래
  for (let i = 0; i < 3; i++) up.add(mesh(hull([[oval(8, 0.15 - i * 0.022, 0.13 - i * 0.015), 0], [oval(8, 0.09 - i * 0.015, 0.07 - i * 0.01), 0.085]]), i % 2 ? m.copper2 : m.copper, 0, 0.44 + i * 0.05, -0.31 + i * 0.028));
  up.add(mesh(new THREE.TorusGeometry(0.17, 0.028, 5, 14).rotateX(1.25).rotateY(0.3), m.rope, 0.02, 0.4, 0.1));
  up.add(mesh(new THREE.TorusGeometry(0.185, 0.024, 5, 14).rotateX(1.2).rotateY(0.34), m.rope, 0.02, 0.36, 0.1));
  sailCape(up, m, 0.57, 0.23, 0.5, k.n(0.2, 0.1, 0.34) + (walk ? 0.12 : 0), 0.5 + sw * 0.5);
  // 머리: 얼굴 · 짧은 수염 · 붉은 두건과 뒤로 날리는 매듭 · 구리 귀고리
  up.add(mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.1, 8), m.skin, 0.0, 0.64, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.12, 0.14, 0.113), m.skin, 0.025, 0.78, 0));
  face(up, m.skin, m.hair, 0.025, 0.785, 0.12, 0.135, 0.113);
  up.add(mesh(hull([[oval(7, 0.06, 0.085), 0.665], [oval(7, 0.092, 0.108), 0.72], [oval(7, 0.05, 0.1), 0.755]]), m.hair, 0.05, 0, 0));
  up.add(mesh(hull([[oval(9, 0.132, 0.126), 0.825], [oval(9, 0.128, 0.122), 0.885], [oval(9, 0.075, 0.075), 0.935]]), m.sail2, 0.012, 0, 0));
  up.add(mesh(new THREE.IcosahedronGeometry(0.036, 0), m.sail2, -0.125, 0.84, 0));
  for (const z of [-1, 1]) { const t = mesh(prism([[0, 0.02], [-0.24, 0.055], [-0.27, -0.01], [0, -0.02]], 0.016, 0.004), m.sail2, -0.13, 0.835, z * 0.025); t.rotation.set(0, z * 0.22, -0.35 - sw * 0.2 * z); up.add(t); }
  for (const z of [-1, 1]) up.add(mesh(new THREE.TorusGeometry(0.022, 0.007, 4, 8), m.copper, 0.0, 0.74, z * 0.117));
  up.updateMatrixWorld(true);
  // 갈고리 장대: 두 손으로 쥐고, 뒤로 크게 감았다가 앞으로 후려 당긴다
  const P = new THREE.Group();
  P.position.set(k.n(0.24, -0.02, 0.46) - sw * 0.03, k.n(1.12, 1.52, 0.98) + bob, k.n(0.18, 0.2, 0.0));
  P.rotation.set(k.n(0.34, 0.5, 0.12), k.n(0.1, 0.5, -0.2), k.n(-0.2 - sw * 0.05, 0.72, -1.32)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.027, 0.031, 1.92, 7), m.wood, 0, 0.22, 0));
  for (const y of [-0.62, -0.2, 0.2]) P.add(mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.07, 7), m.rope, 0, y, 0));
  coil(P, m, 0, 0.72, 0, 0.056, 5, 0.052, 0.017);
  P.add(mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.1, 8), m.copper, 0, 1.03, 0));
  P.add(mesh(prism([[-0.05, 1.05], [0.05, 1.05], [0.06, 1.2], [0.2, 1.3], [0.38, 1.22], [0.45, 1.02], [0.41, 0.86], [0.52, 1.0], [0.53, 1.2], [0.4, 1.38], [0.17, 1.43], [-0.03, 1.32]], 0.06, 0.014), m.copper));
  P.add(mesh(prism([[-0.045, 1.2], [0.045, 1.24], [0.03, 1.56]], 0.05, 0.01), m.copper));
  P.add(lit(new THREE.OctahedronGeometry(0.036, 0).scale(1, 1.6, 1), m.spark, 0.42, 0.88, 0));
  P.add(mesh(new THREE.ConeGeometry(0.045, 0.14, 6).rotateX(Math.PI), m.copper2, 0, -0.8, 0));
  P.updateMatrixWorld(true);
  const at = (y: number) => P.localToWorld(V(0, y, 0));
  arm(g, w2(up, 0, 0.53, 0.27), at(-0.2), 0.3, 0.3, V(-0.3, -1, 0.7), 0.08, m.skin, m.skin, m.leather2, 0.072);
  arm(g, w2(up, 0, 0.53, -0.27), at(0.22), 0.3, 0.31, V(-0.1, -1, -0.7), 0.08, m.skin, m.copper2, m.leather2, 0.072);
  return g;
}

/* ═════════════ 작살 사수 ═════════════ */

function harpooner(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.034), hipY = 0.94 + bob - 0.1 * k.on;
  legs(g, ph, { hipY, hipZ: 0.1, footZ: 0.13, L1: 0.44, L2: 0.43, w: 0.07, stride: 0.76, duty: 0.58, lift: 0.16, split: 0.22 * k.on, thigh: m.cloth2, shin: m.leather, boot: m.leather2, knee: m.copper2, boot3: [0.28, 0.12, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.05, -0.06, 0.2), 0.08);
  // 몸통: 가는 잠바 · 구리 가슴받이 · 어깨끈
  up.add(mesh(hull([[oval(8, 0.13, 0.16), -0.08], [oval(8, 0.13, 0.16), 0.1]]), m.cloth2));
  sash(up, m, 0.09, 0.14, 0.17, sw * 0.16);
  up.add(mesh(hull([[oval(8, 0.13, 0.16), 0.1], [oval(8, 0.155, 0.2, 1.1), 0.38], [oval(8, 0.13, 0.185), 0.55], [oval(8, 0.08, 0.1), 0.62]]), m.cloth));
  up.add(mesh(prism([[0, 0.2], [0.035, 0.36], [0.02, 0.5], [-0.05, 0.52], [-0.05, 0.18]], 0.24, 0.012), m.copper, 0.152, 0, 0));
  up.add(lit(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 8).rotateZ(-Math.PI / 2), m.volt, 0.196, 0.37, 0));
  for (const s of [-1, 1]) { up.add(mesh(new THREE.BoxGeometry(0.045, 0.42, 0.05), m.leather, 0.12, 0.36, s * 0.145)); up.add(mesh(hull([[oval(8, 0.1, 0.085), 0], [oval(8, 0.05, 0.045), 0.08]]), m.leather, 0, 0.51, s * 0.215)); }
  sailCape(up, m, 0.56, 0.17, 0.72, walk ? 0.24 : 0.12, 0.5 + sw * 0.5);
  // 등: 쇠줄 감개 (걸으면 조금씩 돈다)
  const reel = new THREE.Group(); reel.position.set(-0.235, 0.33, 0); reel.rotation.z = walk ? -ph * TAU / 4 : 0; up.add(reel);
  for (const s of [-1, 1]) reel.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 12).rotateX(Math.PI / 2), m.copper2, 0, 0, s * 0.1));
  for (let i = 0; i < 4; i++) reel.add(mesh(new THREE.TorusGeometry(0.115, 0.024, 4, 12), m.rope, 0, 0, -0.06 + i * 0.04));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; reel.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 5).rotateX(Math.PI / 2), m.copper, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0)); }
  // 머리: 얼굴 · 목수건 · 둥근 물안경 · 챙 달린 가죽 모자와 귀덮개
  up.add(mesh(hull([[oval(8, 0.13, 0.145), 0.57], [oval(8, 0.12, 0.13, 1.15), 0.66], [oval(8, 0.085, 0.09), 0.71]]), m.sail2));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.105, 0.13, 0.1), m.skin, 0.02, 0.81, 0));
  face(up, m.skin, m.hair, 0.02, 0.8, 0.105, 0.125, 0.1);
  for (const s of [-1, 1]) { up.add(mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.05, 9).rotateZ(-Math.PI / 2), m.copper, 0.112, 0.835, s * 0.043)); up.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8).rotateZ(-Math.PI / 2), m.volt, 0.14, 0.835, s * 0.043)); }
  up.add(mesh(hull([[oval(9, 0.125, 0.12), 0.865], [oval(9, 0.128, 0.122), 0.95], [oval(9, 0.075, 0.075), 1.01]]), m.leather, 0.005, 0, 0));
  const peak = mesh(slab([[0.13, 0.09], [0.16, 0], [0.13, -0.09], [0, -0.115], [0, 0.115]], 0.022, 0.006), m.leather2, 0.09, 0.875, 0); peak.rotation.z = -0.2; up.add(peak);
  for (const s of [-1, 1]) up.add(mesh(prism([[-0.05, 0.1], [0.045, 0.1], [0.02, -0.07], [-0.04, -0.06]], 0.024, 0.006), m.leather, 0.0, 0.79, s * 0.112));
  up.updateMatrixWorld(true);
  // 작살총: 걸을 때는 비스듬히 안고, 쏠 때는 어깨에 붙인다. 작살은 쏘는 순간 총 안으로 들어가 사라진 듯 보인다
  const gun = new THREE.Group();
  gun.position.set(k.n(0.14, 0.24, 0.02), k.n(1.18, 1.4, 1.45) + bob * 0.7, k.n(0.12, 0.09, 0.09)); gun.rotation.set(0, k.n(-0.3, 0, 0), k.n(0.46 + sw * 0.03, -0.02, 0.22)); g.add(gun);
  gun.add(mesh(prism([[-0.4, -0.15], [-0.43, 0.0], [-0.14, 0.055], [0.3, 0.055], [0.3, -0.05], [-0.04, -0.06], [-0.2, -0.1]], 0.085, 0.014), m.wood));
  gun.add(mesh(prism([[0, -0.05], [0.07, -0.05], [0.03, -0.18], [-0.03, -0.18]], 0.05, 0.01), m.leather2));
  gun.add(mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.52, 9).rotateZ(-Math.PI / 2), m.copper2, 0.48, 0.02, 0));
  for (let i = 0; i < 5; i++) gun.add(mesh(new THREE.TorusGeometry(0.068, 0.015, 4, 10).rotateY(Math.PI / 2), m.copper, 0.32 + i * 0.05, 0.02, 0));
  gun.add(lit(new THREE.BoxGeometry(0.2, 0.018, 0.018), m.volt, 0.42, 0.095, 0));
  // 양옆으로 벌어진 활대: 총보다 작살총으로 읽히게
  for (const s of [-1, 1]) { tube(gun, V(0.66, 0.02, 0), V(0.5, 0.02, s * 0.3), 0.022, 0.014, m.copper, 6); tube(gun, V(0.5, 0.02, s * 0.3), V(k.n(0.12, 0.05, 0.4), 0.05, 0), 0.007, 0.007, m.rope, 4); }
  const h = new THREE.Group(); h.position.x = k.n(0, 0.02, -0.34); gun.add(h);
  h.add(mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.66, 6).rotateZ(-Math.PI / 2), m.iron, 0.74, 0.03, 0));
  h.add(mesh(prism([[1.02, 0.0], [1.06, 0.075], [1.26, 0.03], [1.06, -0.015]], 0.05, 0.008), m.copper));
  for (const s of [-1, 1]) h.add(mesh(prism([[1.1, 0], [0.96, 0.075], [1.0, 0.02]], 0.024, 0.005).rotateX(s * Math.PI / 2), m.copper, 0, 0.03, 0));
  tube(gun, V(-0.05, -0.02, -0.05), V(-0.36, -0.2, -0.1), 0.012, 0.012, m.rope, 4);
  gun.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => gun.localToWorld(V(x, y, z));
  arm(g, w2(up, 0, 0.54, 0.21), at(0.01, -0.1, 0.02), 0.3, 0.3, V(-0.3, -1, 0.7), 0.052, m.cloth, m.leather, m.leather2, 0.06);
  arm(g, w2(up, 0, 0.54, -0.21), at(0.34, -0.06, -0.02), 0.32, 0.33, V(-0.1, -1, -0.6), 0.052, m.cloth, m.leather, m.leather2, 0.06);
  return g;
}

/* ═════════════ 돛 전차 ═════════════ */

/** 앞바퀴 반지름 (한 주기에 한 바퀴) */
const WHEEL = 0.36;
function sailcar(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.y = walk ? Math.sin(a * 2) * 0.012 : 0; B.rotation.z = k.n(0, 0.03, -0.05) + (walk ? Math.sin(a) * 0.01 : 0); g.add(B);
  // 바퀴: 앞 둘은 크고 뒤 하나는 작다
  const wheel = (x: number, z: number, r: number, w: number) => {
    const o = new THREE.Group(); o.position.set(x, r, z); o.rotation.z = -a * (WHEEL / r); g.add(o);
    o.add(mesh(new THREE.TorusGeometry(r * 0.86, r * 0.14, 6, 18), m.leather2), mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w, 9).rotateX(Math.PI / 2), m.copper));
    for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; tube(o, V(0, 0, 0), V(Math.cos(q) * r * 0.8, Math.sin(q) * r * 0.8, 0), r * 0.06, r * 0.045, m.copper2, 5); }
    o.add(mesh(new THREE.TorusGeometry(r * 0.72, r * 0.035, 4, 18), m.copper));
  };
  wheel(0.42, 0.62, WHEEL, 0.2); wheel(0.42, -0.62, WHEEL, 0.2); wheel(-0.98, 0, 0.24, 0.24);
  tube(g, V(0.42, WHEEL, -0.6), V(0.42, WHEEL, 0.6), 0.045, 0.045, m.iron, 7);
  tube(g, V(-0.98, 0.24, 0.16), V(-0.72, 0.52, 0.12), 0.035, 0.035, m.iron, 6); tube(g, V(-0.98, 0.24, -0.16), V(-0.72, 0.52, -0.12), 0.035, 0.035, m.iron, 6);
  // 배 모양 몸통: 뾰족한 뱃머리, 넓은 허리, 잘린 고물. 구리 띠
  const plan: P2[] = [[1.2, 0], [0.86, 0.2], [0.3, 0.34], [-0.5, 0.34], [-0.92, 0.24], [-0.92, -0.24], [-0.5, -0.34], [0.3, -0.34], [0.86, -0.2]];
  const deck = (s: number, y: number): [P2[], number] => [plan.map(([x, z]) => [x * (0.8 + 0.2 * s), z * s] as P2), y];
  B.add(mesh(hull([deck(0.45, 0.34), deck(0.85, 0.5), deck(1, 0.72)]), m.wood));
  B.add(mesh(hull([deck(1.03, 0.66), deck(1.06, 0.75)]), m.copper)); B.add(mesh(hull([deck(0.8, 0.46), deck(0.85, 0.5)]), m.copper2));
  B.add(mesh(hull([deck(0.9, 0.745), deck(0.9, 0.765)]), m.wood2));
  // 뱃머리 장대와 구리 뿔
  tube(B, V(0.95, 0.72, 0), V(1.56, 0.98, 0), 0.05, 0.022, m.wood2, 7); B.add(mesh(new THREE.ConeGeometry(0.045, 0.2, 6).rotateZ(-Math.PI / 2 + 0.4), m.copper, 1.62, 1.01, 0));
  // 돛대: 뒤로 기울고, 삼각돛이 바람을 품는다. 돛은 앞뒤로 길고 옆으로 조금 비껴 선다
  const mast = V(-0.08, 0.74, 0), top = V(-0.44, 2.42, 0), boom = V(-1.32, 1.02, 0.2), puff = 0.2 + (walk ? 0.06 + Math.sin(a) * 0.02 : 0);
  tube(B, mast, top, 0.05, 0.026, m.wood, 7); tube(B, V(-0.13, 0.98, 0), boom, 0.03, 0.02, m.wood2, 6);
  const luff = (t: number) => mast.clone().lerp(top, t);
  const lo = luff(0.17).add(V(-0.03, 0, 0)), hi = luff(0.965).add(V(-0.02, 0, 0));
  sailCloth(B, m.sail, hi, hi.clone().add(V(-0.05, -0.03, 0)), boom, lo, V(0.05, 0, puff), 6, 7);
  { // 돛의 붉은 띠와 구리 살 둘
    const e = (t: number) => [lo.clone().lerp(hi, t), boom.clone().lerp(hi, t)] as const, [p1, q1] = e(0.5), [p2, q2] = e(0.34);
    for (const s of [-1, 1]) { const w = (p: THREE.Vector3) => p.clone().add(V(0, 0, s * 0.022)); sailCloth(B, m.sail2, w(p1), w(q1), w(q2), w(p2), V(0.05, 0, puff), 6, 1, [0.5, 0.66]); }
    for (const t of [0.2, 0.62]) { const [p, q] = e(t), c = p.clone().lerp(q, 0.5).add(V(0.05, 0, puff * 0.92 + 0.02)); tube(B, p, c, 0.014, 0.014, m.copper2, 4); tube(B, c, q, 0.014, 0.014, m.copper2, 4); }
  }
  for (const [x, z] of [[0.62, 0.24], [0.62, -0.24], [-0.88, 0.2], [-0.88, -0.2]] as const) tube(B, V(x, 0.76, z), top, 0.008, 0.008, m.rope, 4);
  B.add(lit(new THREE.SphereGeometry(0.05, 7, 5), m.spark, top.x, top.y + 0.14, 0)); coil(B, m, top.x, top.y + 0.0, 0, 0.04, 3, 0.035, 0.012);
  // 고물의 전기병 둘 · 뱃전의 구리 방패
  jar(B, m, -0.66, 0.76, 0.17, 0.085, 0.3); jar(B, m, -0.66, 0.76, -0.17, 0.085, 0.3);
  for (const s of [-1, 1]) for (const x of [0.42, 0.12, -0.18, -0.48]) { const o = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 10).rotateX(Math.PI / 2), m.copper, x, 0.72, s * 0.37); o.rotation.x = s * 0.12; B.add(o); B.add(mesh(new THREE.SphereGeometry(0.034, 6, 4), m.copper2, x, 0.72, s * 0.39)); }
  // 던지기 팔: 뱃머리 받침에서 뒤로 젖혔다가 앞으로 넘긴다. 끝에 번개 병
  const T = new THREE.Group(); T.position.set(0.52, 0.94, 0); B.add(T);
  B.add(mesh(prism([[0.36, 0.76], [0.7, 0.76], [0.56, 0.98], [0.48, 0.98]], 0.24, 0.015), m.copper2)); T.rotation.z = k.n(0.95, 1.45, -0.5);
  T.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 9).rotateX(Math.PI / 2), m.iron));
  tube(T, V(0, 0, 0), V(0, 0.62, 0), 0.04, 0.03, m.wood, 6); tube(T, V(0, 0.18, 0.06), V(0, 0.55, 0.03), 0.014, 0.014, m.rope, 4); tube(T, V(0, 0.18, -0.06), V(0, 0.55, -0.03), 0.014, 0.014, m.rope, 4);
  T.add(mesh(new THREE.CylinderGeometry(0.12, 0.05, 0.1, 9), m.copper, 0, 0.66, 0)); jar(T, m, 0, 0.7, 0, 0.075, 0.23);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { tm_hooker: hooker, tm_harpooner: harpooner, tm_sailcar: sailcar };
