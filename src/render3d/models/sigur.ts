/**
 * 시구르 (서리족 · 얼음숲 나무꾼) 와 벌목패. 서리족의 흰 판 갑옷과 푸른 표시등 아래 침엽수빛 격자무늬 작업복, 언 나무와 얼음 날. 털은 깃에만.
 *  - sg_hero 시구르: 어깨가 문짝만 한 거구. 흰 어깨판과 좁은 털깃, 짧은 구릿빛 머리와 땋은 수염, 등에 진 땔감. 제 키만 한 도끼를 두 손으로 내려찍는다.
 *  - sg_hero_bare 도끼를 던져 둔 시구르: 같은 몸에 맨주먹. 두 주먹을 들고 휘두른다.
 *  - sg_hewer 벌목꾼: 땅딸막하다. 흰 안전모, 손도끼 하나와 통나무를 썰어 만든 둥근 나무 방패(나이테가 보인다).
 *  - sg_sling 솔방울 투척수: 마르고 가볍다. 등에 솔방울 바구니, 머리 위로 돌리는 무릿매.
 *  - sg_sawyer 큰톱잡이: 키보다 긴 두 손잡이 톱을 어깨에 메고, 옆으로 크게 켠다.
 *  - sg_logcart 통나무 수레: 통나무를 썬 바퀴 넷, 쌓은 통나무, 긴 팔 투석기.
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { axeMats, bigAxe, logRound, treeMats } from '../axeKit';
import { glowMat, idlePhase } from '../frontierModels';
import { facePlate, hull, kitMat, lit, mesh, prism, tube } from '../shapeKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const cloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.93, metalness: 0, flatShading: true }));
function mats() {
  return {
    coat: cloth(0x2f5a4e), check: cloth(0x5c9482), check2: cloth(0x1c3530), fur: cloth(0xe9dfc9), fur2: cloth(0xbfae90), pants: cloth(0x4a4038), leather: cloth(0x6b472d), boot: cloth(0x2d241e),
    skin: cloth(0xc49a83), beard: cloth(0xb5602c), beard2: cloth(0x8a4520), mitt: cloth(0x7d5434), hat: cloth(0x5a4636), scarf: cloth(0xc98a35), plate: kitMat(new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.45, metalness: 0.25, flatShading: true })), plate2: kitMat(new THREE.MeshStandardMaterial({ color: 0xa9b7c2, roughness: 0.5, metalness: 0.4, flatShading: true })), lamp: glowMat(0xffc877, 1.8),
    A: axeMats(), T: treeMats(),
  };
}
type M = ReturnType<typeof mats>;
/** 털 테: 울퉁불퉁한 덩어리로 두른 고리 */
function furRing(g: THREE.Object3D, m: THREE.Material, rx: number, rz: number, y: number, r: number, n = 9, x = 0): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.add(mesh(new THREE.IcosahedronGeometry(r * (i % 2 ? 1 : 0.86), 0), m, x + Math.cos(a) * rx, y + (i % 3) * r * 0.12, Math.sin(a) * rz)); }
}
/** 외투 격자무늬: 몸을 두른 가로띠와 앞뒤 세로띠 */
function plaid(up: THREE.Object3D, M: M, rx: number, rz: number, ys: number[]): void {
  for (const y of ys) up.add(mesh(hull([[oval(10, rx, rz), y - 0.018], [oval(10, rx, rz), y + 0.018]]), M.check));
  for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) up.add(mesh(prism([[-0.012, -0.24], [0.012, -0.24], [0.012, 0.24], [-0.012, 0.24]], 0.035, 0.004), M.check, s * rx * 0.94, (ys[0] + ys[ys.length - 1]) / 2, z * rz));
}
/** 어깨판: 겹친 흰 판 둘과 푸른 표시등. s = 어느 쪽(±1) */
function pauldron(up: THREE.Object3D, M: M, x: number, y: number, z: number, k: number, s: number): void {
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.x = s * 0.35; p.scale.setScalar(k); up.add(p);
  p.add(mesh(new THREE.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI * 0.5).scale(0.2, 0.15, 0.18), M.plate)); p.add(mesh(hull([[oval(9, 0.215, 0.195), -0.09], [oval(9, 0.205, 0.185), 0.015]]), M.plate2));
  p.add(lit(new THREE.BoxGeometry(0.11, 0.022, 0.012), M.A.edge, 0, -0.035, s * 0.19));
}
/** 가슴판과 푸른 쐐기 표시등 */
function chest(up: THREE.Object3D, M: M, x: number, y: number, k: number): void {
  for (const s of [-1, 1]) { const c = mesh(facePlate([[0.015, -0.16], [0.17, -0.1], [0.2, 0.1], [0.12, 0.17], [0.015, 0.15]].map(([a, b]) => [a * s * k, b * k] as [number, number]), 0.05 * k, 0.012), M.plate, x, y); c.rotation.y = -s * 0.3; up.add(c); }
  up.add(lit(facePlate([[-0.045 * k, 0.05 * k], [0, -0.05 * k], [0.045 * k, 0.05 * k], [0, 0.02 * k]], 0.02, 0.004), M.A.edge, x + 0.045 * k, y + 0.05 * k));
}
/** 머리와 땋은 수염. (x,y) 는 머리 가운데. helm 이면 흰 안전모, 아니면 짧은 구릿빛 머리 */
function furHead(up: THREE.Object3D, M: M, x: number, y: number, k: number, sway: number, beard: number, helm = true): void {
  up.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.115 * k, 0.135 * k, 0.11 * k), M.skin, x, y));
  face(up, M.skin, M.boot, x, y, 0.115 * k, 0.135 * k, 0.11 * k);
  if (helm) {
    up.add(mesh(new THREE.SphereGeometry(1, 11, 6, 0, TAU, 0, Math.PI * 0.5).scale(0.14 * k, 0.15 * k, 0.135 * k), M.plate, x - 0.008 * k, y + 0.045 * k)); up.add(mesh(hull([[oval(11, 0.165 * k, 0.15 * k), 0], [oval(11, 0.15 * k, 0.142 * k), 0.03 * k]]), M.plate2, x + 0.004 * k, y + 0.03 * k));
    up.add(mesh(prism([[-0.13 * k, 0], [0.12 * k, 0], [0.06 * k, 0.05 * k], [-0.06 * k, 0.06 * k]], 0.035 * k, 0.008), M.plate2, x - 0.01 * k, y + 0.165 * k)); up.add(lit(new THREE.CylinderGeometry(0.026 * k, 0.026 * k, 0.03 * k, 8).rotateZ(Math.PI / 2), M.A.edge, x + 0.14 * k, y + 0.095 * k));
  } else {
    up.add(mesh(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI * 0.52).scale(0.13 * k, 0.15 * k, 0.126 * k), M.beard, x - 0.016 * k, y + 0.03 * k)); up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.08 * k, 0.11 * k, 0.1 * k), M.beard2, x - 0.06 * k, y + 0.0 * k));
    for (const s of [-1, 0, 1]) { const h = mesh(prism([[0, 0], [0.09 * k, 0.01 * k], [0.05 * k, 0.05 * k], [-0.02 * k, 0.045 * k]], 0.06 * k, 0.012), M.beard, x + 0.04 * k, y + 0.12 * k, s * 0.055 * k); h.rotation.y = -s * 0.4; up.add(h); }
  }
  for (const s of [-1, 1]) up.add(mesh(new THREE.BoxGeometry(0.05 * k, 0.11 * k, 0.03 * k), M.beard, x + 0.0 * k, y - 0.03 * k, s * 0.108 * k)); // 구레나룻
  // 콧수염 · 아래로 넓게 퍼진 수염 · 땋은 두 가닥
  for (const s of [-1, 1]) { const m = mesh(prism([[0, 0.02 * k], [0.035 * k, 0.01 * k], [0.02 * k, -0.06 * k], [-0.02 * k, -0.045 * k]], 0.07 * k, 0.008), M.beard, x + 0.115 * k, y - 0.04 * k, s * 0.045 * k); m.rotation.x = s * 0.35; up.add(m); }
  up.add(mesh(hull([[oval(8, 0.04 * k, 0.045 * k), y - (0.24 + beard) * k, x + 0.13 * k], [oval(8, 0.1 * k, 0.135 * k), y - 0.17 * k, x + 0.095 * k], [oval(8, 0.085 * k, 0.12 * k), y - 0.04 * k, x + 0.05 * k]]), M.beard));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) up.add(mesh(new THREE.IcosahedronGeometry((0.042 - i * 0.005) * k, 0), i === 2 ? M.A.ice : i ? M.beard2 : M.beard, x + (0.17 - i * 0.004) * k, y - (0.2 + i * 0.062 * (1 + beard * 2)) * k, (s * 0.062 + sway * 0.012 * i) * k));
}

/* ─────────────── 시구르 ─────────────── */
function heroBody(ph: number, bare: boolean): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), idle = idlePhase(ph), breath = idle < 0 ? 0 : Math.sin(idle);
  const walk = k.ph >= 0 && k.ph < 1, sway = walk ? Math.sin(k.ph * TAU) : breath * 0.15, bob = bobOf(k.ph, 0.04), hipY = 0.98 + bob - k.on * 0.05;
  legs(g, k.ph, { hipY, hipZ: 0.16, footZ: 0.24, L1: 0.48, L2: 0.47, w: 0.125, stride: 0.74, duty: 0.62, lift: 0.14, split: 0.05 + k.on * (0.1 + 0.12 * k.lunge), thigh: M.pants, shin: M.plate, boot: M.boot, knee: M.plate2, boot3: [0.4, 0.19, 0.17] });
  const up = upperBody(g, k.ph, hipY, -0.1 + (bare ? k.n(-0.04, 0.02, -0.3) : k.n(0, 0.26, -0.46, -0.08)), 0.08); up.rotation.y += bare ? k.n(0, 0.55, -0.6) : k.n(0, 0.3, -0.12); up.updateMatrixWorld(true);
  const lift = breath * 0.012;
  // 두꺼운 외투 몸통 · 격자 띠 · 자락 · 넓은 가죽 띠와 쇠 고리
  up.add(mesh(hull([[oval(10, 0.27, 0.33), -0.26], [oval(10, 0.235, 0.285), 0], [oval(10, 0.27, 0.35, 1.08), 0.32 + lift], [oval(10, 0.25, 0.4), 0.6 + lift], [oval(10, 0.13, 0.18), 0.76 + lift]]), M.coat));
  plaid(up, M, 0.285, 0.365, [0.14, 0.32 + lift, 0.5 + lift]);
  up.add(mesh(hull([[oval(10, 0.285, 0.345), -0.29], [oval(10, 0.28, 0.34), -0.2]]), M.check2));
  up.add(mesh(hull([[oval(10, 0.255, 0.31), -0.04], [oval(10, 0.255, 0.31), 0.06]]), M.leather));
  up.add(mesh(facePlate([[-0.08, -0.06], [0.08, -0.06], [0.08, 0.06], [-0.08, 0.06]], 0.04, 0.01), M.A.steel, 0.262, 0.01)); up.add(lit(facePlate([[-0.035, -0.03], [0.035, -0.03], [0, 0.04]], 0.02, 0.004), M.A.edge, 0.288, 0.01));
  // 허리에 찬 쐐기 셋 · 등의 땔감 지게
  for (const z of [0.2, 0.26, 0.32]) up.add(mesh(prism([[-0.02, 0.06], [0.03, 0.06], [0.005, -0.12]], 0.035, 0.005), M.A.steel, 0.13 - z * 0.3, -0.08, z));
  const pack = new THREE.Group(); pack.position.set(-0.36, 0.36 + lift, 0); pack.rotation.z = 0.12; up.add(pack);
  for (const [y, z, r] of [[-0.18, -0.17, 0.085], [-0.18, 0.02, 0.09], [-0.19, 0.2, 0.08], [-0.02, -0.09, 0.085], [-0.02, 0.1, 0.09], [0.13, 0.0, 0.08]] as const) { const l = logRound(M.T, 0.66, r); l.rotation.y = Math.PI / 2; l.position.set(0, y, z * 0.35); l.position.x = -0.02 - Math.abs(z) * 0.06 + (y > 0 ? 0.03 : 0) - (z + 0.17) * 0.32; pack.add(l); }
  for (const s of [-1, 1]) up.add(mesh(new THREE.TorusGeometry(0.29, 0.024, 4, 14).scale(1.02, 1.12, 1), M.leather, -0.08, 0.36 + lift, s * 0.18));
  // 가슴판 · 어깨판 · 좁은 털깃
  chest(up, M, 0.265, 0.42 + lift, 1.05); for (const s of [-1, 1]) pauldron(up, M, 0, 0.6 + lift, s * 0.41, 1.15, s);
  up.add(mesh(hull([[oval(10, 0.22, 0.29), 0.66 + lift], [oval(10, 0.14, 0.16), 0.79 + lift]]), M.fur2));
  furRing(up, M.fur, 0.18, 0.22, 0.75 + lift, 0.08, 11);
  furHead(up, M, 0.09, 0.96 + lift, 1.14, sway, 0.16, false);
  up.updateMatrixWorld(true);
  const S = (s: number) => w2(up, 0.02, 0.58 + lift, s * 0.4);
  const armOf = (s: number, H: THREE.Vector3, pole: THREE.Vector3) => { arm(g, S(s), H, 0.42, 0.42, pole, 0.105, M.coat, M.coat, M.mitt, 0.1); const e = S(s).lerp(H, 0.82); g.add(mesh(new THREE.IcosahedronGeometry(0.115, 0), M.plate2, e.x, e.y, e.z)); };
  if (bare) {
    // 맨주먹: 두 주먹을 가슴 앞에 들고, 오른 주먹을 크게 돌려 친다
    const by = bob + breath * 0.012;
    armOf(1, k.v(V(0.46, 1.36 + by, 0.26), V(-0.12, 1.46, 0.62), V(0.88, 1.24, -0.06), V(0.5, 1.42, 0.6)), V(-0.3, -1, 0.9));
    armOf(-1, k.v(V(0.5, 1.28 + by, -0.24), V(0.52, 1.44, -0.16), V(0.1, 1.24, -0.42)), V(-0.3, -1, -0.9));
    return g;
  }
  // 큰 도끼: 걸을 땐 오른어깨에 걸치고, 머리 뒤로 들었다가 땅까지 내려찍는다
  const ax = bigAxe(M.A, 1.95, 1.18);
  ax.position.copy(k.v(V(0.24, 1.42 + bob, 0.26), V(-0.16, 2.06, 0.14), V(0.92, 0.86, 0.02), V(0.72, 1.92, 0.06)));
  ax.rotation.set(k.n(0.14, 0, 0), 0, k.n(0.72 + sway * 0.03, 0.95, -1.98, -0.42)); g.add(ax); ax.updateMatrixWorld(true);
  armOf(1, ax.localToWorld(V(0.02, k.n(-0.28, 0.12, -0.12), 0)), V(-0.3, -0.8, 1));
  armOf(-1, ax.localToWorld(V(0, k.n(-0.72, -0.6, -0.62), 0)), V(-0.1, -1, -0.8));
  return g;
}

/* ─────────────── 벌목꾼 ─────────────── */
function hewer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), bob = bobOf(k.ph, 0.032), hipY = 0.78 + bob, sway = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : 0;
  legs(g, k.ph, { hipY, hipZ: 0.12, footZ: 0.18, L1: 0.39, L2: 0.38, w: 0.095, stride: 0.58, duty: 0.6, lift: 0.12, split: k.on * (0.08 + 0.1 * k.lunge), thigh: M.pants, shin: M.plate, boot: M.boot, knee: M.plate2, boot3: [0.32, 0.15, 0.14] });
  const up = upperBody(g, k.ph, hipY, -0.1 + k.n(0, 0.14, -0.22), 0.09); up.rotation.y += k.n(0, 0.45, -0.35); up.updateMatrixWorld(true);
  up.add(mesh(hull([[oval(9, 0.21, 0.25), -0.16], [oval(9, 0.185, 0.225), 0.04], [oval(9, 0.2, 0.27), 0.38], [oval(9, 0.1, 0.13), 0.52]]), M.coat));
  plaid(up, M, 0.212, 0.268, [0.14, 0.3]);
  up.add(mesh(hull([[oval(9, 0.2, 0.24), -0.02], [oval(9, 0.2, 0.24), 0.05]]), M.leather)); up.add(mesh(hull([[oval(9, 0.222, 0.262), -0.18], [oval(9, 0.218, 0.258), -0.11]]), M.check2));
  chest(up, M, 0.19, 0.27, 0.85); for (const s of [-1, 1]) pauldron(up, M, 0, 0.42, s * 0.28, 0.86, s); furRing(up, M.fur, 0.12, 0.15, 0.5, 0.055, 9);
  furHead(up, M, 0.05, 0.66, 0.98, sway, 0.02);
  up.updateMatrixWorld(true);
  // 손도끼 (오른손)
  const H = k.v(V(0.3, 0.98 + bob, 0.3), V(-0.1, 1.5, 0.36), V(0.6, 0.84, 0.06), V(0.42, 1.5, 0.28)), ax = bigAxe(M.A, 0.78, 0.62);
  ax.position.copy(H); ax.rotation.set(0, 0, k.n(-0.35, 0.9, -1.75, -0.5)); ax.translateY(0.16); g.add(ax);
  arm(g, w2(up, 0.01, 0.4, 0.26), H, 0.28, 0.28, V(-0.4, -0.7, 1), 0.08, M.coat, M.coat, M.mitt, 0.075);
  // 통나무를 썬 둥근 방패 (왼팔)
  const B = k.v(V(0.34, 0.98 + bob, -0.24), V(0.42, 1.06, -0.12), V(0.12, 0.98, -0.42)), sh = logRound(M.T, 0.09, 0.3); sh.position.copy(B); sh.rotation.set(0, k.n(0.35, 0.1, 0.8), 0.06); g.add(sh);
  g.add(mesh(new THREE.TorusGeometry(0.3, 0.028, 5, 16).rotateY(Math.PI / 2), M.A.steel, 0, 0, 0)); const rim = g.children[g.children.length - 1]; rim.position.copy(B); rim.rotation.copy(sh.rotation);
  arm(g, w2(up, 0.01, 0.4, -0.26), B.clone().add(V(-0.09, 0, 0)), 0.27, 0.27, V(-0.4, -1, -0.8), 0.08, M.coat, M.coat, M.mitt, 0.07);
  return g;
}

/* ─────────────── 솔방울 투척수 ─────────────── */
function pinecone(M: M, r: number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const t = i / 3, w = r * [0.62, 1, 0.86, 0.5][i]; g.add(mesh(new THREE.ConeGeometry(w, r * 0.72, 7), i % 2 ? M.beard2 : M.leather, 0, (t - 0.5) * r * 1.6)); }
  g.add(mesh(new THREE.IcosahedronGeometry(r * 0.62, 0).scale(1, 1.3, 1), M.A.ice, 0, r * 0.1)); return g;
}
function sling(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), bob = bobOf(k.ph, 0.035), hipY = 0.86 + bob, sway = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : 0;
  legs(g, k.ph, { hipY, hipZ: 0.09, footZ: 0.13, L1: 0.43, L2: 0.42, w: 0.066, stride: 0.64, duty: 0.58, lift: 0.14, split: k.on * (0.06 + 0.12 * k.lunge), thigh: M.pants, shin: M.plate, boot: M.boot, boot3: [0.28, 0.12, 0.13] });
  const up = upperBody(g, k.ph, hipY, -0.06 + k.n(0, 0.12, -0.2), 0.08); up.rotation.y += k.n(0, 0.6, -0.35); up.updateMatrixWorld(true);
  up.add(mesh(hull([[oval(8, 0.17, 0.2), -0.2], [oval(8, 0.13, 0.16), 0.04], [oval(8, 0.14, 0.19), 0.38], [oval(8, 0.08, 0.1), 0.5]]), M.check2));
  plaid(up, M, 0.152, 0.192, [0.16, 0.3]); up.add(mesh(hull([[oval(8, 0.14, 0.17), 0], [oval(8, 0.14, 0.17), 0.05]]), M.leather));
  // 목도리와 긴 자락 · 챙 없는 털모자
  up.add(mesh(new THREE.TorusGeometry(0.105, 0.05, 5, 10).rotateX(Math.PI / 2), M.scarf, 0.01, 0.53));
  const tail = mesh(prism([[0, 0], [0.1, 0], [0.02, -0.46], [-0.1, -0.42]], 0.09, 0.01), M.scarf, -0.13, 0.54, -0.1); tail.rotation.z = -0.35 - 0.12 * Math.abs(sway) - 0.25 * k.on; up.add(tail);
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.098, 0.115, 0.092), M.skin, 0.035, 0.66)); face(up, M.skin, M.boot, 0.035, 0.66, 0.098, 0.115, 0.092);
  up.add(mesh(new THREE.SphereGeometry(1, 9, 6, 0, TAU, 0, Math.PI * 0.55).scale(0.116, 0.13, 0.112), M.plate, 0.012, 0.68)); up.add(mesh(hull([[oval(9, 0.124, 0.12), 0.665], [oval(9, 0.122, 0.118), 0.7]]), M.plate2, 0.01)); up.add(lit(new THREE.BoxGeometry(0.012, 0.02, 0.09), M.A.edge, 0.136, 0.683)); for (const s of [-1, 1]) pauldron(up, M, 0, 0.43, s * 0.19, 0.55, s);
  // 등의 솔방울 바구니
  up.add(mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.36, 9), M.leather, -0.27, 0.3)); up.add(mesh(new THREE.TorusGeometry(0.17, 0.022, 4, 12).rotateX(Math.PI / 2), M.fur2, -0.27, 0.48));
  for (const [x, z, y] of [[-0.33, -0.05, 0.53], [-0.22, 0.05, 0.55], [-0.3, 0.09, 0.51]] as const) { const p = pinecone(M, 0.075); p.position.set(x, y, z); p.rotation.z = x * 3; up.add(p); }
  up.updateMatrixWorld(true);
  const R = k.v(V(0.24, 0.94 + bob, 0.24), V(-0.12, 1.66, 0.3), V(0.56, 1.34, 0.02), V(0.2, 1.8, 0.16));
  arm(g, w2(up, 0, 0.42, 0.18), R, 0.28, 0.29, V(-0.4, -0.5, 1), 0.058, M.check2, M.leather, M.mitt, 0.055);
  arm(g, w2(up, 0, 0.42, -0.18), k.v(V(0.22, 0.92 + bob, -0.2), V(0.44, 1.3, -0.2), V(0.02, 0.98, -0.32)), 0.27, 0.28, V(-0.4, -1, -0.8), 0.058, M.check2, M.leather, M.mitt, 0.055);
  // 무릿매: 두 가닥 끈과 언 솔방울. 옆에서 늘어뜨렸다가 머리 뒤로 돌려 앞으로 놓는다
  const C = k.v(V(0.34, 0.52 + bob, 0.32), V(-0.62, 1.98, 0.36), V(1.02, 1.56, -0.1), V(0.1, 2.3, 0.1)), pc = pinecone(M, 0.12); pc.position.copy(C); pc.rotation.z = k.n(0.3, 2, -1.2); g.add(pc);
  for (const s of [-1, 1]) tube(g, R, C.clone().add(V(0, 0.03, s * 0.09)), 0.012, 0.012, M.fur2, 4);
  return g;
}

/* ─────────────── 큰톱잡이 ─────────────── */
function longSaw(M: M, L: number): THREE.Group {
  const g = new THREE.Group(), n = 13, pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * L, b = -0.13 - 0.05 * (1 - (2 * i / n - 1) ** 2); pts.push([x, b]); if (i < n) pts.push([x + L / n * 0.5, b - 0.075]); }
  pts.push([L / 2, 0.07], [0, 0.11], [-L / 2, 0.07]);
  g.add(mesh(prism(pts, 0.022, 0.004), M.A.steel));
  g.add(lit(prism([[-L * 0.46, -0.115], [0, -0.15], [L * 0.46, -0.115], [0, -0.128]], 0.028, 0.002), M.A.edge));
  for (const s of [-1, 1]) { tube(g, V(s * L * 0.49, -0.12, 0), V(s * L * 0.5, 0.3, 0), 0.032, 0.036, M.T.cut, 6); g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), M.leather, s * L * 0.5, 0.32)); }
  return g;
}
function sawyer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph), bob = bobOf(k.ph, 0.035), hipY = 0.94 + bob - k.on * 0.05, sway = k.ph >= 0 && k.ph < 1 ? Math.sin(k.ph * TAU) : 0;
  legs(g, k.ph, { hipY, hipZ: 0.12, footZ: 0.18, L1: 0.47, L2: 0.45, w: 0.09, stride: 0.7, duty: 0.6, lift: 0.14, split: k.on * (0.08 + 0.12 * k.lunge), thigh: M.pants, shin: M.plate, boot: M.boot, knee: M.plate2, boot3: [0.33, 0.14, 0.15] });
  const up = upperBody(g, k.ph, hipY, -0.08 + k.n(0, 0.06, -0.24), 0.07); up.rotation.y += k.n(0, 0.75, -0.7); up.updateMatrixWorld(true);
  up.add(mesh(hull([[oval(9, 0.18, 0.21), -0.1], [oval(9, 0.17, 0.205), 0.08], [oval(9, 0.2, 0.28), 0.44], [oval(9, 0.1, 0.13), 0.58]]), M.fur2));
  // 가죽 앞치마와 멜빵 · 털 조끼 깃
  up.add(mesh(prism([[-0.02, 0.4], [0.03, 0.4], [0.05, 0.0], [0.03, -0.42], [-0.02, -0.42]], 0.3, 0.012), M.leather, 0.17, 0));
  for (const s of [-1, 1]) up.add(mesh(new THREE.TorusGeometry(0.235, 0.02, 4, 12), M.leather, -0.02, 0.32, s * 0.12)); for (const s of [-1, 1]) pauldron(up, M, 0, 0.48, s * 0.29, 0.9, s); furRing(up, M.fur, 0.12, 0.15, 0.56, 0.055, 9);
  up.add(mesh(hull([[oval(9, 0.185, 0.22), 0], [oval(9, 0.185, 0.22), 0.06]]), M.boot));
  furHead(up, M, 0.05, 0.73, 1.0, sway, 0.08); up.updateMatrixWorld(true);
  const saw = longSaw(M, 1.7);
  saw.position.copy(k.v(V(0.12, 1.5 + bob, 0.3), V(-0.1, 1.2, 0.72), V(0.86, 1.02, -0.3), V(0.92, 1.1, 0.34)));
  saw.rotation.set(k.n(0.2, 1.45, 1.45), k.n(0.12, -1.25, 1.0, 0.1), k.n(0.3 + sway * 0.03, 0, 0), 'YXZ'); g.add(saw); saw.updateMatrixWorld(true);
  arm(g, w2(up, 0.01, 0.46, 0.27), saw.localToWorld(V(k.n(0.3, -0.2, -0.2), k.n(-0.06, 0.06, 0.06), 0)), 0.34, 0.34, V(-0.3, -0.9, 0.9), 0.072, M.coat, M.fur2, M.mitt, 0.068);
  arm(g, w2(up, 0.01, 0.46, -0.27), saw.localToWorld(V(k.n(0.76, -0.75, -0.78), k.n(0.12, 0.12, 0.12), 0)), 0.36, 0.36, V(-0.2, -1, -0.7), 0.072, M.coat, M.fur2, M.mitt, 0.068);
  return g;
}

/* ─────────────── 통나무 수레 ─────────────── */
function logcart(ph: number): THREE.Group {
  const root = new THREE.Group(), M = mats(), k = strikeOf(ph), g = new THREE.Group(); g.position.x = k.n(0, -0.03, 0.04); g.rotation.z = k.n(0, 0.02, -0.03); root.add(g);
  const roll = ph >= 0 && ph < 1 ? -ph * TAU / 3 : 0;
  // 통나무 두 줄기로 짠 차대 · 가로대
  for (const s of [-1, 1]) { const b = logRound(M.T, 2.3, 0.1); b.position.set(0.02, 0.56, s * 0.36); g.add(b); }
  for (const x of [-0.95, -0.3, 0.45, 1.0]) g.add(mesh(prism([[-0.07, 0], [0.07, 0], [0.07, 0.09], [-0.07, 0.09]], 0.98, 0.015), M.T.bark, x, 0.63));
  // 통나무를 통째로 썬 바퀴 넷: 나이테 · 쇠테 · 살
  for (const s of [-1, 1]) for (const x of [-0.74, 0.72]) {
    const w = new THREE.Group(); w.position.set(x, 0.42, s * 0.62); w.rotation.y = Math.PI / 2; g.add(w); const r = logRound(M.T, 0.16, 0.4); r.rotation.x = roll; w.add(r);
    const rim = mesh(new THREE.TorusGeometry(0.41, 0.035, 5, 18).rotateY(Math.PI / 2), M.A.steel); w.add(rim);
    const bar = mesh(prism([[-0.34, -0.03], [0.34, -0.03], [0.34, 0.03], [-0.34, 0.03]], 0.03, 0.006), M.A.steel, x, 0.42, s * 0.72); bar.rotation.z = roll; g.add(bar);
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.1, 7).rotateX(Math.PI / 2), M.leather, x, 0.42, s * 0.75));
  }
  // 앞: 얼음이 맺힌 뾰족한 통나무 울 다섯 · 등불
  for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.2, h = 0.72 - Math.abs(i - 2) * 0.07; const p = new THREE.Group(); p.position.set(1.12, 0.5, z); p.rotation.z = -0.28; g.add(p); p.add(mesh(new THREE.CylinderGeometry(0.088, 0.095, h, 8), M.T.bark, 0, h / 2)); p.add(mesh(new THREE.ConeGeometry(0.09, 0.2, 8), M.T.cut, 0, h + 0.1)); p.add(mesh(new THREE.ConeGeometry(0.035, 0.2, 5).rotateX(Math.PI), M.A.ice, 0.09, 0.02)); }
  g.add(mesh(prism([[-0.03, -0.05], [0.03, -0.05], [0.03, 0.05], [-0.03, 0.05]], 1.0, 0.01), M.A.steel, 1.28, 0.86));
  for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.15, 6), M.A.steel, 1.12, 1.2, s * 0.5)); g.add(lit(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 6), M.lamp, 1.12, 1.2, s * 0.5)); }
  // 뒤에 쌓은 통나무 (아래 셋, 위 둘) 과 밧줄
  for (const [y, z] of [[0.82, -0.27], [0.82, 0], [0.82, 0.27], [1.05, -0.135], [1.05, 0.135]] as const) { const l = logRound(M.T, 0.86, 0.13); l.position.set(-0.72, y, z); g.add(l); }
  for (const x of [-0.98, -0.46]) g.add(mesh(new THREE.TorusGeometry(0.4, 0.024, 4, 16).rotateY(Math.PI / 2).scale(1, 0.72, 1), M.fur2, x, 0.9));
  for (const s of [-1, 1]) tube(g, V(-0.24, 0.68, s * 0.44), V(-0.2, 1.24, s * 0.4), 0.04, 0.032, M.T.bark, 6);
  // 투석기: 두 기둥 사이의 축과 긴 팔. 뒤로 젖혔다가 앞으로 넘긴다
  for (const s of [-1, 1]) { tube(g, V(0.62, 0.66, s * 0.3), V(0.36, 1.42, s * 0.2), 0.06, 0.05, M.T.bark, 7); tube(g, V(0.06, 0.66, s * 0.3), V(0.36, 1.42, s * 0.2), 0.06, 0.05, M.T.bark, 7); }
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 8).rotateX(Math.PI / 2), M.A.steel, 0.36, 1.42));
  const a = new THREE.Group(); a.position.set(0.36, 1.42, 0); a.rotation.z = k.n(0.42, 0.62, -1.15, -0.4); g.add(a);
  tube(a, V(0.42, 0, 0), V(-0.92, 0, 0), 0.075, 0.05, M.T.bark, 7); for (const x of [-0.3, 0.08]) a.add(mesh(new THREE.TorusGeometry(0.075, 0.02, 4, 9).rotateY(Math.PI / 2), M.fur2, x));
  a.add(mesh(prism([[-0.16, -0.05], [0.16, -0.05], [0.2, 0.1], [0.12, 0.02], [-0.12, 0.02], [-0.2, 0.1]], 0.42, 0.015), M.A.steel, -0.98, 0.04));
  const shot = logRound(M.T, 0.44, 0.13); shot.rotation.y = Math.PI / 2; const gone = k.n(0, 0, 1, 0.1); shot.position.set(-0.98 - gone * 0.0, 0.17, 0); shot.scale.setScalar(Math.max(0.05, 1 - gone)); a.add(shot);
  // 앞쪽 돌 무게추
  a.add(mesh(new THREE.IcosahedronGeometry(0.2, 0).scale(1, 1.1, 1.1), M.A.steel, 0.46, -0.12)); a.add(mesh(new THREE.IcosahedronGeometry(0.12, 0), M.A.ice, 0.56, -0.02, 0.1));
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  sg_hero: (ph) => heroBody(ph, false), sg_hero_bare: (ph) => heroBody(ph, true), sg_hewer: hewer, sg_sling: sling, sg_sawyer: sawyer, sg_logcart: logcart,
};
