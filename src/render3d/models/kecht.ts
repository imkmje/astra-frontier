/**
 * 케흐트 부대 (심층족: 땅속 사람들). 모두 두 다리로 선 사람 형태이고, 돌처럼 굳은 껍질을 갑옷처럼 겹겹이 두른다.
 * 다른 심층족과 한 집안(짙은 이끼빛 · 몸에 박힌 발광)이되, 바랜 뼈빛 돌 껍질판 틈마다 연둣빛(새 살)이 새어 나온다.
 *  - kt_crab 껍질 갑각병: 땅딸막하고 어깨가 넓다. 왼팔에 큰 둥근 껍질 방패, 오른손에 돌주먹. 위에서 보면 넓은 어깨 + 앞의 큰 원판.
 *  - kt_thrower 허물 투척수: 가늘고 키가 크다. 두건을 쓰고 등에 껍질판 묶음을 졌다. 오른손을 머리 뒤로 젖혀 돌 껍질 조각을 던지려 한다.
 *  - kt_giant 겹껍질 거구: 어깨가 산처럼 솟은 큰 사람. 등·어깨에 껍질을 세 겹 둘렀고 두 주먹이 바위다.
 *    껍질을 한 겹 벗을 때마다(kt_giant_l1 · kt_giant_l2) 바깥 겹이 사라지고 연둣빛 새 살이 드러난다. 팔·다리는 그대로라 몸집 기준은 같다.
 *  - kt_husk_*: 허물(미끼). 병력이 벗어 놓고 간 반투명한 빈 껍질 갑옷. 등이 세로로 갈라져 있고 빛이 없다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수·1 이상 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다 (ph 는 위치·각도에만 쓴다).
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, type P2 } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

/** 돌 껍질(각진 면) · 천 · 새 살 */
const rock = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, metalness: 0.04, flatShading: true }));
const cloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
const flesh = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x5f7040, roughness: 0.7, metalness: 0, emissive: 0x4a6a20, emissiveIntensity: 0.12, flatShading: true }));
const LIME = 0xb8f060;
const mats = () => ({ st: rock(0xcfc49a), st2: rock(0xa3966c), st3: rock(0x7b7048), dk: rock(0x23261a), cl: cloth(0x4c5630), cl2: cloth(0x353c22), fl: flesh(), gl: kitMat(glowMat(LIME, 1.8)) });
type Mats = ReturnType<typeof mats>;
const walking = (ph: number) => ph >= 0 && ph < 1;
const wave = (ph: number, k: number) => (walking(ph) ? Math.sin(ph * TAU) * k : 0);

/** 각진 투구: 매끈한 돌 투구 + 얼굴 가리개 + 가로 눈빛 한 줄 (사람 얼굴 크기) */
function helm(up: THREE.Object3D, m: Mats, x: number, y: number, k: number, crest: number): void {
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.14 * k, 0.16 * k, 0.135 * k), m.st2, x, y, 0));
  up.add(mesh(prism([[0.0, 0.08], [0.12, 0.07], [0.16, -0.02], [0.11, -0.13], [0.0, -0.12]].map(([a, b]) => [a * k, b * k] as P2), 0.2 * k, 0.014), m.st, x + 0.03 * k, y - 0.01, 0));
  up.add(lit(new THREE.BoxGeometry(0.03 * k, 0.028 * k, 0.17 * k), m.gl, x + 0.165 * k, y + 0.015 * k, 0));
  // 정수리에서 뒤로 넘긴 돌 볏
  up.add(mesh(prism([[0.1, 0.1], [0.0, 0.18 + crest], [-0.18, 0.12 + crest], [-0.15, 0.0]].map(([a, b]) => [a * k, b * k] as P2), 0.05 * k, 0.012), m.st3, x - 0.01, y, 0));
}
/** 어깨 껍질: 판 n 겹이 기와처럼 바깥으로 내려앉는다 */
function pauldron(up: THREE.Object3D, m: Mats, y: number, z: number, s: number, rx: number, rz: number, n: number): void {
  const col = [m.st, m.st2, m.st3];
  for (let i = 0; i < n; i++) {
    const p = mesh(hull([[oval(7, rx * (1 - i * 0.08), rz), 0], [oval(7, rx * 0.72, rz * 0.62), rx * 0.62]]), col[i % 3], 0, y - i * rx * 0.42, s * (z + i * rz * 0.36));
    p.rotation.x = s * (0.28 + i * 0.22); up.add(p);
  }
}

/* ─────────────── 껍질 갑각병 ─────────────── */
function guard(ph: number): THREE.Group {
  const g = new THREE.Group(), m = mats(); const k = strikeOf(ph); ph = k.ph;
  const bob = bobOf(ph, 0.03), hipY = 0.82 + bob;
  legs(g, ph, { hipY, hipZ: 0.15, footZ: 0.18, L1: 0.41, L2: 0.4, w: 0.1, stride: 0.62, duty: 0.62, lift: 0.12, thigh: m.cl2, shin: m.st2, boot: m.st3, knee: m.st, boot3: [0.32, 0.18, 0.16], split: k.on * 0.12 });
  const up = upperBody(g, ph, hipY, k.n(-0.08, 0.04, -0.3)); up.rotation.y += k.n(0, -0.5, 0.5);
  // 허리 껍질 치마 · 넓은 흉갑 (겹판 둘) · 허리띠
  up.add(mesh(hull([[oval(8, 0.18, 0.23), 0.1], [oval(8, 0.25, 0.3), -0.18]]), m.st3));
  up.add(mesh(hull([[oval(8, 0.18, 0.23), 0.06], [oval(8, 0.25, 0.31, 1.1), 0.36], [oval(8, 0.2, 0.27), 0.58], [oval(8, 0.12, 0.15), 0.66]]), m.cl));
  up.add(mesh(prism([[0.0, 0.12], [0.1, 0.18], [0.14, 0.4], [0.06, 0.56], [0.0, 0.56]], 0.4, 0.03), m.st, 0.14, 0, 0));
  up.add(mesh(new THREE.BoxGeometry(0.42, 0.06, 0.5), m.dk, 0, 0.09, 0));
  // 가슴판 틈의 연둣빛 (V 자)
  for (const s of [-1, 1]) { const b = lit(new THREE.BoxGeometry(0.02, 0.22, 0.025), m.gl, 0.285, 0.37, s * 0.07); b.rotation.x = s * 0.45; up.add(b); }
  // 등 껍질 두 겹 (위에서 보인다) + 가운데 틈
  up.add(mesh(hull([[oval(7, 0.16, 0.28), 0], [oval(7, 0.1, 0.2), 0.42]]), m.st2, -0.17, 0.2, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.3, 0.025), m.gl, -0.32, 0.4, 0));
  for (const s of [-1, 1]) pauldron(up, m, 0.56, 0.32, s, 0.19, 0.17, 2);
  up.add(mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 7), m.dk, 0, 0.7, 0));
  helm(up, m, 0.02, 0.84, 1.05, 0);
  up.updateMatrixWorld(true);
  // 오른손: 크게 두른 돌주먹 (걸으면 앞뒤로)
  const fist = k.v(V(0.34 + wave(ph, 0.1), 0.98 + bob, 0.36), V(-0.28, 1.12, 0.42), V(0.82, 1.12, 0.1));
  arm(g, w2(up, 0, 0.54, 0.32), fist, 0.3, 0.32, V(-0.3, -1, 0.6), 0.085, m.cl, m.st2, m.st3, 0.09);
  g.add(mesh(new THREE.DodecahedronGeometry(0.17, 0).scale(1.15, 0.95, 1), m.st, fist.x + 0.05, fist.y, fist.z));
  for (let i = -1; i <= 1; i++) g.add(mesh(new THREE.ConeGeometry(0.035, 0.1, 4).rotateZ(-Math.PI / 2), m.st3, fist.x + 0.25, fist.y + 0.02, fist.z + i * 0.075));
  // 왼팔: 앞을 가리는 둥근 껍질 방패 (겹판 + 가운데 혹)
  const hold = k.v(V(0.32, 1.08 + bob, -0.24), V(0.42, 1.1, -0.06), V(0.14, 1.06, -0.4));
  arm(g, w2(up, 0, 0.54, -0.32), hold, 0.3, 0.32, V(-0.3, -1, -0.6), 0.085, m.cl, m.st2, m.st3, 0.09);
  const sh = new THREE.Group(); sh.position.set(hold.x + 0.14, hold.y - 0.06, hold.z + 0.04); sh.rotation.set(0, 0.2, -0.18 + wave(ph, 0.03)); g.add(sh);
  const disc = (r0: number, r1: number, d: number, n: number) => new THREE.CylinderGeometry(r1, r0, d, n).rotateZ(-Math.PI / 2);
  sh.add(mesh(disc(0.42, 0.38, 0.06, 9), m.st3));
  sh.add(mesh(disc(0.35, 0.28, 0.06, 9), m.st, 0.05, 0, 0));
  sh.add(mesh(disc(0.2, 0.12, 0.08, 7), m.st2, 0.11, 0, 0));
  sh.add(lit(new THREE.TorusGeometry(0.355, 0.014, 3, 18).rotateY(Math.PI / 2), m.gl, 0.04, 0, 0));
  return g;
}

/* ─────────────── 허물 투척수 ─────────────── */
function thrower(ph: number): THREE.Group {
  const g = new THREE.Group(), m = mats(); const k = strikeOf(ph); ph = k.ph;
  const bob = bobOf(ph, 0.035), hipY = 0.94 + bob;
  legs(g, ph, { hipY, hipZ: 0.09, footZ: 0.11, L1: 0.48, L2: 0.47, w: 0.058, stride: 0.68, duty: 0.6, lift: 0.15, thigh: m.cl2, shin: m.cl, boot: m.st3, knee: m.st2, boot3: [0.26, 0.1, 0.12], split: -k.on * 0.16 });
  const up = upperBody(g, ph, hipY, k.n(-0.1, 0.12, -0.36), 0.09); up.rotation.y += k.n(0, -0.45, 0.5);
  // 가는 몸통 + 허리 아래로 늘어진 천 + 가슴의 작은 껍질판 하나
  up.add(mesh(hull([[oval(7, 0.11, 0.13), 0.08], [oval(7, 0.17, 0.19), -0.3]]), m.cl));
  up.add(mesh(hull([[oval(8, 0.11, 0.13), 0.06], [oval(8, 0.14, 0.17, 1.1), 0.36], [oval(8, 0.12, 0.16), 0.56], [oval(8, 0.07, 0.09), 0.64]]), m.cl2));
  up.add(mesh(prism([[0.0, 0.22], [0.06, 0.28], [0.07, 0.46], [0.0, 0.52]], 0.2, 0.02), m.st, 0.11, 0, 0));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.14, 0.02), m.gl, 0.2, 0.37, 0));
  up.add(mesh(new THREE.BoxGeometry(0.24, 0.045, 0.28), m.dk, 0, 0.08, 0));
  up.add(mesh(new THREE.BoxGeometry(0.03, 0.56, 0.045).rotateX(0.5), m.dk, 0.13, 0.34, 0));
  // 두건 (뒤로 처진 끝) + 그늘 속 눈빛
  up.add(mesh(hull([[oval(7, 0.13, 0.14), -0.12], [oval(7, 0.15, 0.145), 0.04], [oval(7, 0.09, 0.09), 0.17]]), m.cl, 0, 0.82, 0));
  up.add(mesh(new THREE.ConeGeometry(0.085, 0.26, 6).rotateZ(1.15), m.cl, -0.16, 0.93, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.06, 0.1, 0.1), m.dk, 0.11, 0.8, 0));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.022, 0.12), m.gl, 0.17, 0.82, 0));
  // 등짐: 던질 껍질판 네 장을 비스듬히 포개 끈으로 묶었다
  const pack = new THREE.Group(); pack.position.set(-0.23, 0.38, 0); pack.rotation.z = 0.16 + wave(ph, 0.03); up.add(pack);
  for (let i = 0; i < 4; i++) {
    const p = mesh(prism([[-0.2, -0.26], [0.2, -0.26], [0.24, 0.1], [0.0, 0.32], [-0.24, 0.1]], 0.035, 0.01).rotateY(Math.PI / 2), [m.st, m.st3, m.st2, m.st][i], -i * 0.055, i * 0.035, (i - 1.5) * 0.03);
    p.rotation.x = (i - 1.5) * 0.12; pack.add(p);
  }
  pack.add(mesh(new THREE.BoxGeometry(0.3, 0.035, 0.42), m.dk, -0.08, -0.05, 0));
  pauldron(up, m, 0.55, 0.2, -1, 0.12, 0.1, 1);
  up.updateMatrixWorld(true);
  // 던지는 팔: 머리 위 뒤로 젖히고 돌 껍질 조각을 쥐었다
  const hand = k.v(V(-0.26 + wave(ph, 0.05), 1.98 + bob, 0.3), V(-0.46, 1.78, 0.42), V(0.74, 1.34, 0.04), V(0.1, 2.06, 0.24)), left = 1 - 0.97 * k.n(0, 0, 1, 0);   // 던지면 껍질 조각이 손을 떠난다
  arm(g, w2(up, 0, 0.55, 0.18), hand, 0.33, 0.35, V(-0.3, 0.3, 1), 0.05, m.cl2, m.st2, m.st3, 0.055);
  const sl = mesh(prism([[-0.2, -0.05], [0.0, -0.13], [0.24, 0.0], [0.04, 0.13], [-0.16, 0.09]], 0.07, 0.018), m.st, hand.x + 0.02, hand.y + 0.1, hand.z); sl.rotation.set(0.5, 0.2, 0.4); sl.scale.setScalar(left); g.add(sl);
  g.add(lit(new THREE.OctahedronGeometry(0.05 * left, 0), m.gl, hand.x + 0.03, hand.y + 0.11, hand.z + 0.05));
  // 앞으로 뻗어 겨누는 왼손
  arm(g, w2(up, 0, 0.55, -0.18), k.v(V(0.48, 1.42 + bob, -0.16), V(0.5, 1.62, -0.05), V(-0.04, 1.15, -0.4)), 0.32, 0.34, V(-0.2, -1, -0.6), 0.05, m.cl2, m.st2, m.st3, 0.055);
  return g;
}

/* ─────────────── 겹껍질 거구 ─────────────── */
/** layers: 남은 바깥 껍질 수 (2 = 처음, 1 = 한 겹 벗음, 0 = 두 겹 벗음). 벗은 겹은 몸 속에 아주 작게 접어 부품 수를 지킨다 */
function giantOf(layers: number) {
  return (ph: number): THREE.Group => {
    const g = new THREE.Group(), m = mats(); const k = strikeOf(ph); ph = k.ph;
    const bob = bobOf(ph, 0.05), hipY = 1.16 + bob - k.on * 0.08;
    legs(g, ph, { hipY, hipZ: 0.27, footZ: 0.33, L1: 0.58, L2: 0.56, w: 0.17, stride: 0.8, duty: 0.66, lift: 0.14, thigh: m.cl2, shin: m.st2, boot: m.st3, knee: m.st, boot3: [0.48, 0.3, 0.24], split: k.on * 0.1 });
    const up = upperBody(g, ph, hipY, k.n(-0.14, 0.14, -0.46), 0.05);
    // 속몸: 허리 껍질 · 연둣빛 새 살이 비치는 큰 몸통
    up.add(mesh(hull([[oval(9, 0.3, 0.38), 0.16], [oval(9, 0.38, 0.46), -0.26]]), m.st3));
    up.add(mesh(hull([[oval(9, 0.25, 0.31), 0.1], [oval(9, 0.31, 0.41, 1.1), 0.46], [oval(9, 0.36, 0.52, 1.05), 0.8], [oval(9, 0.27, 0.38), 0.98], [oval(9, 0.14, 0.18), 1.08]]), m.fl));
    // 등 근육 두 갈래 + 등줄기와 갈비로 갈라진 빛 금 (껍질을 벗으면 드러난다)
    for (const s of [-1, 1]) {
      const b = mesh(prism([[-0.09, 0.22], [0.0, 0.16], [0.07, 0.5], [0.03, 0.92], [-0.12, 0.95], [-0.16, 0.6]], 0.3, 0.05), m.fl, -0.27, 0, s * 0.21); b.rotation.x = s * 0.1; up.add(b);
      for (let i = 0; i < 3; i++) { const c = lit(new THREE.BoxGeometry(0.03, 0.03, 0.26 - i * 0.04), m.gl, -0.455 + i * 0.025, 0.82 - i * 0.2, s * 0.19); c.rotation.x = s * 0.5; up.add(c); }
    }
    up.add(lit(new THREE.BoxGeometry(0.03, 0.66, 0.04), m.gl, -0.42, 0.58, 0));
    up.add(mesh(new THREE.BoxGeometry(0.66, 0.09, 0.8), m.dk, 0, 0.14, 0));
    // 가슴판 (늘 남는다)과 세로 틈 셋
    up.add(mesh(prism([[0.0, 0.2], [0.14, 0.28], [0.2, 0.62], [0.08, 0.9], [0.0, 0.9]], 0.66, 0.05), m.st, 0.26, 0, 0));
    for (let i = -1; i <= 1; i++) up.add(lit(new THREE.BoxGeometry(0.03, 0.3 - Math.abs(i) * 0.08, 0.035), m.gl, 0.485, 0.58, i * 0.17));
    // 겹 1 (안쪽): 등을 덮는 큰 판 + 어깨 겹판. 겹 2 (바깥): 솟은 목깃 바위 셋 + 등 바깥판 + 큰 어깨 바위
    const shellLayer = (on: boolean, build: (k: THREE.Group) => void) => {
      const k = new THREE.Group(); build(k);
      if (!on) { k.scale.setScalar(0.02); k.position.set(0, 0.5, 0); }
      up.add(k);
    };
    shellLayer(layers >= 1, (k) => {
      k.add(mesh(hull([[oval(9, 0.27, 0.5), 0.1], [oval(9, 0.36, 0.6), 0.6], [oval(9, 0.28, 0.48), 1.02]]), m.st2, -0.27, 0, 0));
      for (const s of [-1, 1]) pauldron(k, m, 0.88, 0.52, s, 0.27, 0.24, 2);
    });
    shellLayer(layers >= 2, (k) => {
      for (let i = 0; i < 3; i++) {
        const p = mesh(hull([[oval(7, 0.24 - i * 0.02, 0.5 - i * 0.06), 0], [oval(7, 0.15, 0.32 - i * 0.03), 0.3]]), [m.st, m.st3, m.st][i], -0.4 - i * 0.04, 0.84 - i * 0.29, 0);
        p.rotation.z = 0.5; k.add(p);
        if (i) k.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.6 - i * 0.1), m.gl, -0.56 - i * 0.03, 0.96 - i * 0.29, 0));
      }
      for (const s of [-1, 1]) {
        const b = mesh(new THREE.DodecahedronGeometry(0.28, 0).scale(1.1, 0.72, 0.9), m.st, -0.03, 1.1, s * 0.52); b.rotation.set(s * 0.3, 0.3, 0); k.add(b);
        const c = mesh(new THREE.ConeGeometry(0.11, 0.3, 5), m.st3, -0.08, 1.32, s * 0.54); c.rotation.x = s * 0.35; k.add(c);
      }
    });
    helm(up, m, 0.18, 1.12, 1.35, 0.03);
    up.updateMatrixWorld(true);
    // 바위 주먹 둘: 무릎 높이까지 늘어뜨려 번갈아 흔든다
    for (const s of [-1, 1]) {
      const fist = k.v(V(0.42 + s * wave(ph, 0.16), 0.92 + bob, s * 0.74), V(-0.2, 2.75, s * 0.46), V(1.22, 0.98, s * 0.34), V(0.72, 2.6, s * 0.4));   // 두 바위 주먹을 들어 함께 내려친다
      arm(g, w2(up, 0, 0.86, s * 0.52), fist, 0.58, 0.56, V(-0.5, -0.4, s), 0.15, m.fl, m.st2, m.st3, 0.15);
      const r = mesh(new THREE.DodecahedronGeometry(0.29, 0).scale(1.1, 0.95, 0.95), m.st, fist.x + 0.06, fist.y - 0.04, fist.z); r.rotation.y = s * 0.4; g.add(r);
      g.add(lit(new THREE.TorusGeometry(0.17, 0.022, 3, 12).rotateX(Math.PI / 2), m.gl, fist.x, fist.y + 0.24, fist.z));
    }
    return g;
  };
}
const giant = giantOf(2);

/* ─────────────── 허물 (빈 껍질) ─────────────── */
/** 5.98 깊이를 적어 맨 앞 겹만 비친다: 겹마다 비치게 두면 스무 겹이 쌓여 빛나는 연기 기둥처럼 보였다.
 *  병력 모양 그대로 지은 뒤 재질만 살짝 비치는 바랜 껍질로 바꾸고, 등을 세로로 가른 검은 틈을 더한다 */
function huskOf(build: (ph: number) => THREE.Group, backX: number, slitY: number, slitLen: number): (ph: number) => THREE.Group {
  return () => {
    const g = build(-1);
    const skin = kitMat(new THREE.MeshStandardMaterial({ color: 0xa8a698, roughness: 0.95, metalness: 0, flatShading: true, transparent: true, opacity: 0.78 }));
    const rim = kitMat(new THREE.MeshStandardMaterial({ color: 0x7c7b72, roughness: 0.95, metalness: 0, flatShading: true, transparent: true, opacity: 0.78 }));
    let i = 0;
    g.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      me.material = i++ % 4 === 0 ? rim : skin;
      me.castShadow = false;
    });
    // 등의 갈라진 틈 (벗고 나온 자리)
    const crack = kitMat(new THREE.MeshStandardMaterial({ color: 0x14160c, roughness: 0.9 }));
    g.add(mesh(new THREE.OctahedronGeometry(0.5, 0).scale(0.05, slitLen, slitLen * 0.24), crack, backX, slitY, 0));
    return g;
  };
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  kt_crab: guard,
  kt_thrower: thrower,
  kt_giant: giant,
  // 껍질을 벗은 거구 (units3d.look 이 ktLayers 를 보고 고른다)
  kt_giant_l1: giantOf(1),
  kt_giant_l2: giantOf(0),
  // 허물 (units3d.look 이 husk 모양을 보고 고른다)
  kt_husk_crab: huskOf(guard, -0.29, 1.22, 0.62),
  kt_husk_small: huskOf(guard, -0.29, 1.22, 0.62),
  kt_husk_thrower: huskOf(thrower, -0.42, 1.34, 0.56),
  kt_husk_giant: huskOf(giant, -0.5, 1.75, 0.95),
  kt_husk_wall: huskOf(giant, -0.5, 1.75, 0.95),
};
