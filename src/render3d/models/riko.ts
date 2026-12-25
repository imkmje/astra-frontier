/**
 * 리코 부대 (고철: 유랑단 놀이 마차 식구). 앞이 +x, 위가 +y.
 * 바랜 붉은 천과 놋쇠, 덧댄 녹슨 철판. 위에서 본 윤곽으로 갈린다.
 * - 문지기 덩치: 어깨가 아주 넓은 거구. 짧은 조끼, 맨머리에 콧수염, 몸통만 한 쇠 장갑 두 짝을 앞에 들었다.
 * - 패 던지기꾼: 마르고 긴 몸. 챙 넓은 모자, 뒤로 갈라진 긴 외투 자락, 손에 부채처럼 편 쇠 패.
 * - 당첨 전차: 바퀴 달린 커다란 당첨 기계. 앞면에 굴림판 셋이 빛나고, 위에 전구 두른 둥근 간판, 옆에 큰 손잡이, 배 아래로 짧은 대포.
 * 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { facePlate, hull, kitMat, lit, mesh, prism, rivet, tube, type P2 } from '../shapeKit';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const cloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0, flatShading: true }));
const iron = (hex: number, r = 0.65) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.65, flatShading: true }));
function mats() {
  return {
    red: cloth(0x7a2f2a), red2: cloth(0x54201e), coat: cloth(0x3c2a26), pants: cloth(0x2e2822), boot: cloth(0x1c1814), leather: cloth(0x5a3a22),
    skin: kitMat(new THREE.MeshStandardMaterial({ color: 0xb58662, roughness: 0.8, metalness: 0 })), hair: cloth(0x2a211c),
    iron: iron(0x5a5450), dark: iron(0x2c2926), rust: iron(0x6e4630, 0.85),
    brass: kitMat(new THREE.MeshStandardMaterial({ color: 0xc79a42, roughness: 0.32, metalness: 0.9 })),
    card: kitMat(new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4, metalness: 0.35 })),
    lamp: glowMat(0xffcf6a, 1.3), reel: glowMat(0xfff0c8, 0.8), hot: glowMat(0xff6a3a, 1.6), blue: glowMat(0x7fd0ff, 1.4),
  };
}
type M = ReturnType<typeof mats>;

/* ─────────────── 문지기 덩치 ─────────────── */
function bouncer(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph; const m = mats();
  const bob = bobOf(ph, 0.04), hipY = 0.74 + bob;
  legs(g, ph, { hipY, hipZ: 0.17, footZ: 0.22, L1: 0.37, L2: 0.35, w: 0.12, stride: 0.52, duty: 0.62, lift: 0.12, thigh: m.pants, shin: m.pants, boot: m.boot, knee: m.rust, boot3: [0.36, 0.19, 0.15], split: k.on * (0.08 + 0.14 * k.lunge) });
  const up = upperBody(g, ph, hipY, k.n(-0.16, 0.06, -0.34), 0.1); up.rotation.y += k.n(0, 0.55, -0.5);
  // 몸통: 역삼각형 거구 (허리보다 어깨가 두 배 넓다) + 열린 붉은 조끼 + 넓은 허리띠
  up.add(mesh(hull([[oval(9, 0.18, 0.23), -0.08], [oval(9, 0.2, 0.25), 0.1]]), m.pants));
  up.add(mesh(hull([[oval(9, 0.19, 0.24), 0.1], [oval(9, 0.25, 0.33, 1.1), 0.36], [oval(9, 0.24, 0.42), 0.56], [oval(9, 0.14, 0.28), 0.7]]), m.skin));
  for (const s of [-1, 1]) up.add(mesh(hull([[[[0.2, s * 0.1], [0.04, s * 0.28], [-0.2, s * 0.2], [-0.21, 0]], 0.08], [[[0.27, s * 0.14], [0.04, s * 0.38], [-0.26, s * 0.26], [-0.27, 0]], 0.38], [[[0.2, s * 0.18], [0.02, s * 0.44], [-0.24, s * 0.3], [-0.25, 0]], 0.6]]), m.red));
  up.add(mesh(hull([[oval(9, 0.215, 0.265), 0.05], [oval(9, 0.22, 0.27), 0.15]]), m.leather));
  up.add(mesh(facePlate([[-0.09, 0.03], [0.09, 0.03], [0.09, 0.17], [-0.09, 0.17]], 0.04, 0.01), m.brass, 0.23, 0, 0));
  // 짧은 목 · 맨머리 · 콧수염 · 나비 매듭
  up.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 8), m.skin, 0.03, 0.73, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.145, 0.155, 0.135), m.skin, 0.06, 0.88, 0));
  face(up, m.skin, m.hair, 0.06, 0.88, 0.145, 0.155, 0.135);
  // 양끝이 말려 올라간 큰 콧수염 · 짙은 눈썹 · 관자놀이까지 내려온 구레나룻
  for (const s of [-1, 1]) {
    tube(up, V(0.215, 0.832, s * 0.012), V(0.19, 0.812, s * 0.09), 0.026, 0.02, m.hair, 6); tube(up, V(0.19, 0.812, s * 0.09), V(0.165, 0.852, s * 0.135), 0.02, 0.006, m.hair, 6);
    up.add(mesh(new THREE.BoxGeometry(0.03, 0.022, 0.06), m.hair, 0.2, 0.94, s * 0.055)); up.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 0.02), m.hair, 0.07, 0.87, s * 0.128));
  }
  for (const s of [-1, 1]) up.add(mesh(new THREE.ConeGeometry(0.05, 0.13, 4).rotateX(s * Math.PI / 2), m.red2, 0.2, 0.715, s * 0.065));
  // 어깨: 한쪽만 녹슨 판 셋을 덧댔다
  for (let i = 0; i < 3; i++) {
    const p = mesh(hull([[oval(8, 0.19 - i * 0.012, 0.2 - i * 0.015), 0], [oval(8, 0.17 - i * 0.012, 0.17 - i * 0.015), 0.05], [oval(8, 0.07, 0.07), 0.08]]), i === 0 ? m.rust : m.iron, 0, 0.63 - i * 0.075, 0.4 + i * 0.05);
    p.rotation.x = 0.35 + i * 0.22; up.add(p);
  }
  rivet(up, V(0.02, 0.715, 0.43), 0.035, m.brass);
  // 등: X 자 멜빵, 바지 옆줄
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.03, 0.66, 0.07), m.leather, -0.245, 0.34, 0); b.rotation.x = s * 0.5; b.rotation.z = 0.1; up.add(b); }
  up.updateMatrixWorld(true);
  // 쇠 장갑: 오른손(z+)이 뒤로 감았다가 앞으로 크게 후려친다
  const R = k.v(V(0.44, 0.98 + bob, 0.34), V(-0.18, 1.12, 0.66), V(0.86, 1.02, -0.04), V(0.6, 1.14, 0.6));
  const L = k.v(V(0.46, 1.04 + bob, -0.32), V(0.44, 1.12, -0.24), V(0.16, 0.94, -0.5));
  for (const [s, H] of [[1, R], [-1, L]] as const) {
    arm(g, w2(up, 0, 0.56, s * 0.42), H, 0.3, 0.32, V(-0.3, -1, s * 0.9), 0.115, m.skin, m.leather, m.dark, 0.09);
    const gl = new THREE.Group(); gl.position.copy(H); g.add(gl);
    gl.add(mesh(hull([[oval(7, 0.15, 0.15), -0.15], [oval(7, 0.2, 0.19), -0.03], [oval(7, 0.19, 0.18), 0.1], [oval(7, 0.11, 0.11), 0.17]]), m.iron, 0.05, 0, 0));
    gl.add(mesh(new THREE.TorusGeometry(0.17, 0.03, 4, 10).rotateY(Math.PI / 2), m.brass, -0.1, 0, 0));
    for (let i = -1; i <= 1; i++) rivet(gl, V(0.23, 0.03, i * 0.09), 0.045, m.brass);
  }
  return g;
}

/* ─────────────── 패 던지기꾼 ─────────────── */
function fan(g: THREE.Object3D, m: M, at: THREE.Vector3, n: number, face: number, size: number): void {
  const f = new THREE.Group(); f.position.copy(at); f.rotation.y = face; g.add(f);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.5;
    const c = mesh(new THREE.BoxGeometry(0.012, size, size * 0.62), i % 2 ? m.card : m.brass, 0.012 * i, Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.62);
    c.rotation.x = a; f.add(c);
  }
}
function dealer(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph; const m = mats();
  const bob = bobOf(ph, 0.03), hipY = 0.86 + bob, sway = ph >= 0 ? Math.sin(ph * TAU) : 0;
  legs(g, ph, { hipY, hipZ: 0.09, footZ: 0.11, L1: 0.43, L2: 0.42, w: 0.07, stride: 0.6, duty: 0.6, lift: 0.14, thigh: m.pants, shin: m.boot, boot: m.boot, boot3: [0.3, 0.11, 0.1], split: k.on * 0.12 });
  const up = upperBody(g, ph, hipY, k.n(-0.08, 0.1, -0.24), 0.08); up.rotation.y += k.n(0, 0.6, -0.55);
  // 붉은 조끼 몸통 + 긴 외투 (뒤로 두 갈래)
  up.add(mesh(hull([[oval(8, 0.12, 0.15), -0.05], [oval(8, 0.12, 0.15), 0.12], [oval(8, 0.15, 0.2), 0.42], [oval(8, 0.09, 0.14), 0.54]]), m.red));
  for (let i = 0; i < 3; i++) rivet(up, V(0.14, 0.12 + i * 0.1, 0), 0.018, m.brass);
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[[[0.1, s * 0.14], [0.0, s * 0.22], [-0.17, s * 0.14], [-0.17, 0]], -0.05], [[[0.12, s * 0.13], [0.0, s * 0.25], [-0.18, s * 0.16], [-0.18, 0]], 0.4], [[[0.07, s * 0.11], [0.0, s * 0.18], [-0.12, s * 0.12], [-0.12, 0]], 0.55]]), m.coat));
    const tail = mesh(prism([[-0.02, 0], [-0.2, 0], [-0.34, -0.56], [-0.12, -0.6]], 0.17, 0.012), m.coat, 0, 0, s * 0.11);
    tail.rotation.z = -0.12 - 0.1 * Math.abs(sway) - 0.16 * k.on; tail.rotation.x = s * 0.1; up.add(tail);
    up.add(mesh(new THREE.BoxGeometry(0.13, 0.03, 0.02), m.brass, -0.1, 0.0, s * 0.21));
  }
  // 머리 + 챙 넓은 모자 (위에서 보면 큰 원) + 띠에 꽂은 패
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.1, 0.12, 0.095), m.skin, 0.03, 0.67, 0));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.13), m.red2, 0.1, 0.61, 0));
  up.add(mesh(hull([[oval(12, 0.29, 0.27), 0.735], [oval(12, 0.3, 0.28), 0.755], [oval(12, 0.14, 0.13), 0.775]]), m.leather));
  up.add(mesh(hull([[oval(9, 0.135, 0.125), 0.77], [oval(9, 0.125, 0.115), 0.9], [oval(9, 0.08, 0.09), 0.93]]), m.leather));
  up.add(mesh(hull([[oval(9, 0.142, 0.132), 0.775], [oval(9, 0.14, 0.13), 0.81]]), m.brass));
  const tuck = mesh(new THREE.BoxGeometry(0.012, 0.16, 0.1), m.card, 0.06, 0.88, 0.13); tuck.rotation.x = 0.3; up.add(tuck);
  // 허리의 패 주머니
  up.add(mesh(new THREE.BoxGeometry(0.13, 0.13, 0.06), m.leather, 0.03, 0.02, -0.2));
  up.updateMatrixWorld(true);
  // 왼손은 편 패, 오른손은 가슴 앞에서 뒤로 뺐다가 앞으로 뿌린다
  const L = k.v(V(0.34, 1.16 + bob, -0.2), V(0.3, 1.22, -0.16), V(0.12, 1.12, -0.34));
  const R = k.v(V(0.3, 1.1 + bob, 0.2), V(-0.12, 1.36, 0.44), V(0.62, 1.24, 0.0), V(0.4, 1.44, 0.34));
  arm(g, w2(up, 0, 0.47, -0.2), L, 0.24, 0.25, V(-0.2, -1, -0.7), 0.055, m.coat, m.coat, m.skin, 0.05);
  arm(g, w2(up, 0, 0.47, 0.2), R, 0.26, 0.27, V(-0.4, -0.6, 0.9), 0.055, m.coat, m.coat, m.skin, 0.05);
  fan(g, m, L.clone().add(V(0.05, 0.02, 0)), 5, 0.35, 0.21);
  const c = mesh(new THREE.BoxGeometry(0.2, 0.014, 0.13), m.card, R.x + 0.1, R.y + 0.02, R.z); c.rotation.y = 0.5; g.add(c);
  return g;
}

/* ─────────────── 당첨 전차 ─────────────── */
function slotCart(ph = -1): THREE.Group {
  const root = new THREE.Group(), m = mats(), k = strikeOf(ph);
  // 쏘는 순간: 손잡이가 당겨지고 굴림판이 돌며, 포가 밀리고 몸이 뒤로 들썩인다
  const g = new THREE.Group(); g.position.x = k.n(0, 0.03, -0.1); g.rotation.z = k.n(0, -0.02, 0.07); root.add(g);
  const roll = ph >= 0 && ph < 1 ? -ph * Math.PI * 2 / 3 : 0, reel = k.on ? k.n(0, 1.6, 6.283) : 0;
  // 수레: 두꺼운 틀 + 큰 바퀴 넷 (놋쇠 축 머리)
  g.add(mesh(prism([[0.86, 0.34], [0.94, 0.48], [0.86, 0.6], [-0.9, 0.6], [-0.98, 0.48], [-0.9, 0.34]], 0.86, 0.03), m.dark));
  for (const s of [-1, 1]) for (const [x, r] of [[0.58, 0.34], [-0.58, 0.4]] as const) {
    g.add(mesh(new THREE.CylinderGeometry(r, r, 0.17, 14).rotateX(Math.PI / 2), m.dark, x, r, s * 0.56));
    g.add(mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.19, 10).rotateX(Math.PI / 2), m.rust, x, r, s * 0.56));
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(r * 1.4, 0.05, 0.03), m.iron, x, r, s * 0.67); b.rotation.z = (i / 3) * Math.PI + roll; g.add(b); }
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.1, 6).rotateX(Math.PI / 2), m.brass, x, r, s * 0.7));
  }
  // 기계 몸: 위로 갈수록 뒤로 기운 붉은 옷장 모양 + 놋쇠 모서리
  const SIDE: P2[] = [[0.5, 0.6], [0.52, 0.92], [0.36, 1.02], [0.24, 1.62], [-0.46, 1.62], [-0.56, 0.6]];
  g.add(mesh(prism(SIDE, 0.84, 0.03), m.red));
  for (const s of [-1, 1]) {
    g.add(mesh(prism([[0.53, 0.6], [0.55, 0.94], [0.39, 1.04], [0.27, 1.64], [0.19, 1.64], [0.3, 0.98], [0.46, 0.88], [0.45, 0.6]], 0.07, 0.015), m.brass, 0, 0, s * 0.42));
    g.add(mesh(prism([[-0.42, 0.7], [0.3, 0.72], [0.22, 1.0], [-0.44, 1.12]], 0.05, 0.015), m.rust, 0, 0, s * 0.43));
    for (let i = 0; i < 4; i++) rivet(g, V(-0.38 + i * 0.2, 0.76, s * 0.46), 0.028, m.brass);
  }
  // 앞면: 굴림판 셋 (기운 면을 따라)
  const face = new THREE.Group(); face.position.set(0.335, 1.31, 0); face.rotation.z = 0.2; g.add(face);
  face.add(mesh(facePlate([[-0.36, -0.2], [0.36, -0.2], [0.36, 0.2], [-0.36, 0.2]], 0.05, 0.01), m.dark));
  [m.lamp, m.reel, m.lamp].forEach((mt, i) => {
    const z = (i - 1) * 0.225;
    face.add(lit(new THREE.CylinderGeometry(0.17, 0.17, 0.18, 12, 1, false).rotateX(Math.PI / 2).scale(0.45, 1, 1), m.reel, 0.02, 0, z));
    const sym = lit(new THREE.OctahedronGeometry(0.062, 0).scale(0.5, 1, 1), i === 1 ? m.hot : mt === m.lamp ? m.hot : m.blue, 0.02 + Math.cos(reel) * 0.085, Math.sin(reel) * 0.17, z); face.add(sym);
    face.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.025), m.brass, 0.06, 0, z + 0.1125));
  });
  face.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.025), m.brass, 0.06, 0, -0.3375));
  // 둥근 간판: 부채꼴 판 + 둘레 전구 + 가운데 큰 놋쇠 동전
  const arch: P2[] = [[-0.44, 0]]; for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; arch.push([Math.cos(a) * 0.44, 0.06 + Math.sin(a) * 0.36]); } arch.push([0.44, 0]);
  g.add(mesh(facePlate(arch, 0.12, 0.015), m.red2, 0.1, 1.62, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14).rotateZ(Math.PI / 2), m.brass, 0.18, 1.8, 0));
  g.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 6).rotateZ(Math.PI / 2), m.lamp, 0.215, 1.8, 0));
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; g.add(lit(new THREE.SphereGeometry(0.042, 6, 5), m.lamp, 0.14, 1.69 + Math.sin(a) * 0.36, Math.cos(a) * 0.42)); }
  // 위에서 보이는 지붕: 놋쇠 띠와 전구 줄
  for (const x of [-0.32, -0.08]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.04, 0.84), m.brass, x, 1.64, 0));
  for (let i = 0; i < 4; i++) g.add(lit(new THREE.SphereGeometry(0.045, 6, 5), m.lamp, -0.2, 1.67, -0.3 + i * 0.2));
  // 옆 손잡이: 큰 쇠막대와 붉은 공
  const lv = k.v(V(-0.1, 1.66, 0.6), V(0.5, 1.4, 0.62), V(0.55, 0.86, 0.62)), gun = k.n(0, 0.03, -0.2);
  tube(g, V(0.0, 1.05, 0.5), lv, 0.035, 0.03, m.iron, 6);
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10).rotateX(Math.PI / 2), m.brass, 0, 1.05, 0.49));
  g.add(lit(new THREE.IcosahedronGeometry(0.1, 1), m.hot, lv.x, lv.y + 0.07, lv.z));
  // 짧고 굵은 대포: 동전 나오는 구멍 자리에서 앞으로
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.3, 10).rotateZ(-Math.PI / 2), m.dark, 0.62, 0.78, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.62, 10).rotateZ(-Math.PI / 2), m.iron, 0.96 + gun, 0.8, 0));
  g.add(mesh(new THREE.TorusGeometry(0.14, 0.035, 5, 12).rotateY(Math.PI / 2), m.brass, 1.26 + gun, 0.8, 0));
  g.add(lit(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).rotateZ(Math.PI / 2), m.hot, 1.272 + gun, 0.8, 0));
  // 뒤: 동전 자루와 굴뚝
  g.add(mesh(new THREE.DodecahedronGeometry(0.2, 0).scale(1, 0.9, 1.1), m.leather, -0.74, 0.76, -0.18));
  g.add(mesh(new THREE.DodecahedronGeometry(0.16, 0), m.leather, -0.76, 0.74, 0.2));
  tube(g, V(-0.5, 1.4, -0.3), V(-0.6, 1.92, -0.32), 0.05, 0.06, m.dark, 7);
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { rk_bouncer: bouncer, rk_dealer: dealer, rk_slot: slotCart };
