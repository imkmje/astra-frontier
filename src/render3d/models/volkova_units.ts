/**
 * 볼코바 병력 다시 지음: 「프로토 0」과 같은 가족(떠 있는 마디형).
 * 매끈한 장갑 마디가 서로 붙지 않고 틈을 두고 떠 있으며, 틈마다 청록 신경 빛(구슬·고리·이음줄)이 잇는다.
 * 재질도 프로토 0 과 같다: 검은 윤기 뼈대 · 밝은 회색 장갑판 · 짙은 쇠 테 · 청록 빛.
 *  - vk_warden 신경 연결 수호기: 앞을 반원으로 두른 떠 있는 방패판 셋, 위에 떠 있는 신경 핵, 새 다리(역관절) 둘
 *  - vk_frame 의체 보병: 매끈한 의체 장갑 사람, 등뼈·팔을 따라 신경 빛줄, 머리 뒤 반고리 연결 장치, 광선 소총
 *  - vk_beam 실험 광선 포대: 떠 있는 렌즈 고리가 겹친 포신, 꽃잎 판에 둘러싸인 에너지 핵, 가는 거미 다리 넷
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { glowMat } from '../frontierModels';

type P2 = [number, number];
const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Z = V(0, 0, 1);
const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };

/** 프로토 0 과 같은 재질 */
function mats() {
  return {
    /** 검은 윤기 뼈대 */
    P: kitMat(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.35, metalness: 0.85 })),
    /** 짙은 쇠 테 */
    E: kitMat(new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.3, metalness: 0.9 })),
    /** 밝은 회색 장갑판 */
    plate: kitMat(new THREE.MeshStandardMaterial({ color: 0x6c737b, roughness: 0.82, metalness: 0.5, flatShading: true })),
    glow: glowMat(0x5fe3ff, 2.6),
    hot: glowMat(0x5fe3ff, 3.2),
  };
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
function lit(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o;
}
/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑은 모서리 깎인 판 (두께 가운데 정렬) */
function prism(pts: P2[], w: number, bevel = 0.03): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const d = Math.max(0.01, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -d / 2); geo.computeVertexNormals(); return geo;
}
/** 앞에서 본 윤곽(z 옆, y 위)을 앞뒤 두께 d 로 뽑은 판: 판 면이 +x 를 본다 */
const facePlate = (pts: P2[], d: number, bevel = 0.025) => prism(pts, d, bevel).rotateY(Math.PI / 2);
/** 층마다 윤곽(x 앞, z 옆)·높이·배율을 준 깎인 덩어리 */
function hull(rings: Array<[P2[], number, number?]>): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const [ring, y, k = 1] of rings) for (const [x, z] of ring) pts.push(V(x * k, y, z * k));
  const geo = new ConvexGeometry(pts); geo.computeVertexNormals(); return geo;
}
/** a→b 사이에 눕힌 판: 윤곽 u(0~1 길이 비율)·v(up 쪽 두께), 폭 w 는 길이·up 에 수직인 방향 */
function strut(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material, up: THREE.Vector3, bevel = 0.025): THREE.Mesh {
  const d = b.clone().sub(a), len = d.length(), ax = d.normalize();
  const Y = up.clone().addScaledVector(ax, -up.dot(ax)).normalize(), Zb = ax.clone().cross(Y);
  const o = mesh(prism(pts.map(([u, v]) => [u * len, v] as P2), w, bevel), m);
  o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, Y, Zb)); g.add(o); return o;
}
/** 빛나는 이음줄: a→b 를 잇는 가는 막대 */
function seam(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): void {
  const d = b.clone().sub(a), o = lit(new THREE.BoxGeometry(r, d.length(), r), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o);
}
/** 축 n 둘레의 고리 */
function ring(g: THREE.Object3D, p: THREE.Vector3, n: THREE.Vector3, r: number, m: THREE.Material, t = 0.022, seg = 12): THREE.Mesh {
  const o = lit(new THREE.TorusGeometry(r, t, 3, seg), m); o.position.copy(p); o.quaternion.setFromUnitVectors(Z, n.clone().normalize()); g.add(o); return o;
}
const orb = (g: THREE.Object3D, p: THREE.Vector3, r: number, m: THREE.Material) => g.add(lit(new THREE.SphereGeometry(r, 8, 6), m, p.x, p.y, p.z));
/** 두 마디 관절 풀이: 뿌리·끝 사이 관절 자리 (pole 쪽으로 굽는다) */
function joint(a: THREE.Vector3, c: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3): THREE.Vector3 {
  const d = c.clone().sub(a), dist = THREE.MathUtils.clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3), n = d.normalize();
  const x = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  return a.clone().addScaledVector(n, x).addScaledVector(p, h);
}
/** 딛는 걸음: duty 동안 발이 땅에 붙어 뒤로 밀리고, 나머지 동안 들려 앞으로 간다. [앞뒤, 들림] (서 있으면 0)
 *  한 주기에 몸이 나아가는 거리 = stride / duty (knightModel 의 KNIGHT_STRIDE 와 같아야 한다) */
function step(ph: number, off: number, stride: number, lift: number, duty: number): [number, number] {
  if (ph < 0 || ph >= 1) return [0, 0];
  const p = (((ph + off) % 1) + 1) % 1;
  if (p < duty) return [stride * (0.5 - p / duty), 0];
  const q = (p - duty) / (1 - duty);
  return [stride * (-0.5 + (1 - Math.cos(Math.PI * q)) / 2), lift * Math.sin(Math.PI * q)];
}
/** 끝을 조금씩 떼어 놓은 마디 (마디 사이 틈) → 실제 양 끝 */
function cut(a: THREE.Vector3, b: THREE.Vector3, gap: number): [THREE.Vector3, THREE.Vector3] {
  const t = Math.min(0.3, gap / a.distanceTo(b));
  return [a.clone().lerp(b, t), a.clone().lerp(b, 1 - t)];
}
/** 끝이 좁아지는 다리 마디 윤곽 (u 0~1, v 위아래 반폭) */
const SEG: P2[] = [[0, 0.55], [0.15, 1], [0.8, 0.8], [1, 0.4], [1, -0.4], [0.8, -0.8], [0.15, -0.9], [0, -0.5]];
const seg = (w: number, k = 1): P2[] => SEG.map(([u, v]) => [u, v * w * (v > 0 ? 1 : k)] as P2);

/* ─────────────── 신경 연결 수호기 ─────────────── */
/** 앞에서 본 방패판 윤곽: 아래가 뾰족한 길쭉한 육각 (반폭 W, 높이 H) */
const shieldOutline = (W: number, H: number): P2[] => [
  [0, -H / 2], [W, -H / 2 + W * 0.9], [W, H / 2 - W * 0.45], [W * 0.55, H / 2], [-W * 0.55, H / 2], [-W, H / 2 - W * 0.45], [-W, -H / 2 + W * 0.9],
];
/** 방패판 하나: 검은 테판 + 앞에 덧댄 밝은 장갑 + 가운데 세로 신경 틈. 판 면이 +x 를 본다 */
function shieldPlate(M: ReturnType<typeof mats>, W: number, H: number): THREE.Group {
  const p = new THREE.Group();
  p.add(mesh(facePlate(shieldOutline(W, H), 0.12), M.E));
  const Wi = W * 0.8, Hi = H * 0.86;
  for (const s of [-1, 1]) {
    // 가운데 틈을 두고 좌우 두 쪽으로 나눈 밝은 장갑
    const half: P2[] = [[0.035, -Hi / 2 + 0.06], [Wi, -Hi / 2 + Wi * 0.9], [Wi, Hi / 2 - Wi * 0.45], [Wi * 0.55, Hi / 2], [0.035, Hi / 2]];
    p.add(mesh(facePlate(half.map(([z, v]) => [z * s, v] as P2), 0.06, 0.015), M.plate, 0.08, 0, 0));
  }
  p.add(lit(new THREE.BoxGeometry(0.03, H * 0.74, 0.035), M.glow, 0.1, 0.02, 0));                                  // 세로 신경 틈
  p.add(mesh(new THREE.OctahedronGeometry(0.09, 0).scale(0.6, 1, 1), M.E, -0.12, 0.05, 0));                        // 뒤의 받침 마디
  return p;
}
function warden(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph; const M = mats(); const { P, E, plate, glow, hot } = M;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.84, DUTY = 0.6;
  const y = 1.74 + (walk ? 0.05 * Math.cos(ph * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(k.n(0, -0.14, 0.24), y - k.on * 0.06, 0); body.rotation.z = k.n(0, 0.12, -0.16); g.add(body);
  // 몸통: 검은 용골 위에 밝은 육각 장갑, 짙은 덮개판, 마디 사이 빛 이음줄
  const HEX: P2[] = [[0.36, 0], [0.18, 0.4], [-0.3, 0.42], [-0.46, 0], [-0.3, -0.42], [0.18, -0.4]];
  body.add(mesh(hull([[HEX, -0.5, 0.5], [HEX, -0.2, 0.86]]), P));
  body.add(mesh(hull([[HEX, -0.14, 0.92], [HEX, 0.06, 1], [HEX, 0.26, 0.82]]), plate));
  body.add(mesh(hull([[HEX, 0.3, 0.84], [HEX, 0.42, 0.6]]), E));
  body.add(lit(new THREE.TorusGeometry(1, 0.02, 3, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6).scale(0.4, 1, 0.42), glow, -0.05, 0.28, 0));
  // 신경 핵: 받침 위에 떠 있는 빛 구슬, 둘레를 도는 두 고리 (한 주기에 반 바퀴)
  body.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.1, 6), E, -0.05, 0.47, 0));
  body.add(lit(new THREE.SphereGeometry(0.17, 12, 8), hot, -0.05, 0.72, 0));
  const spin = walk ? ph * Math.PI : 0;
  for (const k of [0, 1]) {
    const r = lit(new THREE.TorusGeometry(0.28, 0.022, 3, 16), glow, -0.05, 0.72, 0);
    r.rotation.set(k ? -0.9 : 0.9, spin + k * Math.PI / 2, 0); body.add(r);
  }
  // 앞의 방패판 셋: 반원으로 둘러 떠 있다 (가운데 큰 판, 양옆이 충격 팔을 겸한 판). 걸을 때 따로따로 살짝 출렁인다
  const plates: Array<[number, number, number, number, number]> = [[0, 0.84, 0.3, 1.36, -0.18], [-0.95, 0.74, 0.25, 1.06, -0.12], [0.95, 0.74, 0.25, 1.06, -0.12]];
  // 공격: 세 판을 몸쪽으로 당겼다가 앞으로 모아 밀쳐 낸다
  plates.forEach(([a0, R0, W, H, yc], i) => {
    const a = k.n(a0, a0 * 1.15, a0 * 0.62), R = k.n(R0, R0 * 0.74, R0 + (i ? 0.5 : 0.42));
    const sp = shieldPlate(M, W, H);
    sp.position.set(R * Math.cos(a), yc + (walk ? 0.035 * Math.sin(ph * TAU * 2 + i * 2.1) : 0), R * Math.sin(a));
    sp.rotation.set(0, -a, 0.12); body.add(sp);
  });
  // 판 사이 틈의 빛 마디, 옆판을 붙든 어깨 마디
  for (const s of [-1, 1]) {
    const a = s * 0.5;
    body.add(lit(new THREE.OctahedronGeometry(0.07, 0), glow, 0.86 * Math.cos(a), 0.05, 0.86 * Math.sin(a)));
    body.add(mesh(new THREE.OctahedronGeometry(0.16, 0), E, -0.05, -0.02, s * 0.52));
    ring(body, V(-0.05, -0.02, s * 0.52), Z, 0.15, glow);
    seam(body, V(0.08, -0.02, s * 0.56), V(0.3, -0.06, s * 0.58), 0.03, glow);
  }
  // 두 다리: 새 다리(무릎이 뒤로 꺾인다). 넓적다리·정강이·발목 마디가 틈을 두고 떠 있다
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.32, DUTY);
    const hip = V(-0.14, y - 0.46, s * 0.4), foot = V(0.04 + dx, up, s * 0.5);
    const ankle = foot.clone().add(V(0.2, 0.42, 0));
    const knee = joint(hip, ankle, 0.72, 0.66, V(-1, 0.1, 0));
    g.add(mesh(new THREE.OctahedronGeometry(0.17, 0), E, hip.x, hip.y, hip.z));
    const [t0, t1] = cut(hip, knee, 0.14);
    strut(g, t0, t1, seg(0.17), 0.24, plate, X);
    seam(g, t0.clone().add(V(0, 0, s * 0.13)), t1.clone().add(V(0, 0, s * 0.13)), 0.03, glow);                       // 넓적다리 신경 빛줄
    orb(g, knee, 0.085, hot); ring(g, knee, Z, 0.15, glow);
    const [s0, s1] = cut(knee, ankle, 0.12);
    strut(g, s0, s1, seg(0.12), 0.17, P, V(1, 0, 0));
    strut(g, s0, s1, [[0.1, 0.06], [0.25, 0.15], [0.85, 0.12], [0.95, 0.06]], 0.13, plate, V(-1, 0, 0));             // 정강이 덧판(뒤쪽)
    orb(g, ankle, 0.06, hot);
    const [f0, f1] = cut(ankle, foot.clone().add(V(-0.02, 0.12, 0)), 0.07);
    strut(g, f0, f1, seg(0.06), 0.1, E, X);
    const ft = mesh(prism([[0.42, 0], [0.12, 0.14], [-0.22, 0.09], [-0.26, 0]], 0.3, 0.03), plate, foot.x, foot.y + 0.03, foot.z);
    ft.rotation.z = -up * 0.5; g.add(ft);
    g.add(lit(new THREE.BoxGeometry(0.18, 0.025, 0.03), glow, foot.x + 0.16, foot.y + 0.1, foot.z + s * 0.15));
  }
  return g;
}

/* ─────────────── 의체 보병 ─────────────── */
function frame(ph: number): THREE.Group {
  const g = new THREE.Group(); const { P, E, plate, glow, hot } = mats();
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.76, DUTY = 0.6;
  const bob = walk ? 0.035 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.98 + bob;
  // 다리: 매끈한 의체 장갑 마디, 무릎·발목에 신경 구슬
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.16, DUTY);
    const hip = V(-0.02, hipY - 0.04, s * 0.13), foot = V(0.03 + dx, up, s * 0.15);
    const ankle = foot.clone().add(V(-0.04, 0.12, 0));
    const knee = joint(hip, ankle, 0.46, 0.44, V(1, 0, 0));
    const [t0, t1] = cut(hip, knee, 0.03);
    strut(g, t0, t1, seg(0.07), 0.13, plate, X);
    orb(g, knee, 0.05, hot);
    const [s0, s1] = cut(knee, ankle, 0.05);
    strut(g, s0, s1, seg(0.058, 0.8), 0.1, plate, X);
    seam(g, s0.clone().add(V(0, 0, s * 0.07)), s1.clone().add(V(0, 0, s * 0.07)), 0.022, glow);                     // 정강이 빛줄
    const ft = mesh(prism([[0.2, 0], [0.04, 0.1], [-0.1, 0.08], [-0.1, 0]], 0.12, 0.02), P, foot.x, foot.y + 0.02, foot.z);
    ft.rotation.z = -up * 0.8; g.add(ft);
  }
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.04, sway * 0.08, -0.06); g.add(up);
  // 골반 · 떠 있는 배 마디 둘 (틈마다 빛 고리)
  const PEL: P2[] = [[0.12, 0], [0.06, 0.17], [-0.12, 0.16], [-0.14, 0], [-0.12, -0.16], [0.06, -0.17]];
  up.add(mesh(hull([[PEL, -0.1, 0.8], [PEL, 0.06, 1]]), P));
  for (let i = 0; i < 2; i++) {
    up.add(mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.08, 8).scale(1, 1, 1.2), P, -0.02, 0.15 + i * 0.12, 0));
    up.add(lit(new THREE.TorusGeometry(0.12, 0.012, 3, 10).rotateX(Math.PI / 2).scale(1, 1, 1.2), glow, -0.02, 0.1 + i * 0.12, 0));
  }
  // 가슴 장갑: 앞으로 비스듬한 매끈한 덩어리
  const CH: P2[] = [[0.17, 0], [0.12, 0.17], [-0.08, 0.2], [-0.16, 0.1], [-0.16, -0.1], [-0.08, -0.2], [0.12, -0.17]];
  up.add(mesh(hull([[CH, 0.3, 0.75], [CH, 0.5, 1.05], [CH, 0.66, 0.9], [CH, 0.74, 0.55]]), plate));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.025, 0.2), glow, 0.17, 0.5, 0));                                           // 가슴 신경 줄
  // 등뼈: 떠 있는 검은 마디 넷과 그 뒤를 잇는 빛줄
  seam(up, V(-0.2, 0.12, 0), V(-0.2, 0.78, 0), 0.03, glow);
  for (let i = 0; i < 4; i++) up.add(mesh(new THREE.OctahedronGeometry(0.06, 0).scale(1, 0.7, 1.3), P, -0.23, 0.2 + i * 0.16, 0));
  // 떠 있는 어깨판
  for (const s of [-1, 1]) {
    const pd = mesh(hull([[[[0.12, 0], [0.02, 0.1], [-0.12, 0.08], [-0.12, -0.06], [0.04, -0.08]], 0, 1], [[[0.08, 0], [0, 0.06], [-0.08, 0.04], [-0.08, -0.03]], 0.09, 1]]), plate, 0, 0.71, s * 0.27);
    pd.rotation.x = -s * 0.35; up.add(pd);
  }
  // 목 · 머리: 매끈한 달걀꼴 투구, 가로 눈 틈
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), P, 0.01, 0.8, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.15, 0.12), plate, 0.01, 0.94, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 6, -1.0, 2.0, 1.1, 0.9).scale(0.16, 0.16, 0.13), P, 0.015, 0.93, 0));   // 얼굴 가리개
  up.add(lit(new THREE.BoxGeometry(0.03, 0.028, 0.16), hot, 0.155, 0.95, 0));                                          // 눈 틈
  // 머리 뒤 신경 연결 장치: 세 마디로 끊긴 반고리 + 안쪽 빛 고리, 등뼈 빛줄과 이어진다
  const halo = new THREE.Group(); halo.position.set(-0.19, 0.97, 0); halo.rotation.z = 0.3; up.add(halo);
  for (let k = 0; k < 4; k++) {
    const s1 = mesh(new THREE.TorusGeometry(0.2, 0.026, 3, 4, TAU / 4 * 0.74).scale(1, 1, 1.6), E); s1.rotation.set(0, Math.PI / 2, k * TAU / 4 + 0.35); halo.add(s1);
  }
  const hl = lit(new THREE.TorusGeometry(0.16, 0.011, 3, 16), glow); hl.rotation.set(0, Math.PI / 2, 0); halo.add(hl);
  seam(up, V(-0.2, 0.78, 0), V(-0.2, 0.9, 0), 0.025, glow);
  // 광선 소총
  const gy = 1.3 + bob * 0.6, gz = 0.08;
  const gun = new THREE.Group(); gun.position.set(0.1, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.12, -0.02], [0.2, -0.06], [0.72, -0.04], [0.76, 0.03], [0.4, 0.07], [0.05, 0.07], [-0.12, 0.04]], 0.08, 0.015), P));
  gun.add(mesh(prism([[0.05, 0.06], [0.5, 0.06], [0.42, 0.1], [0.1, 0.1]], 0.06, 0.01), plate));                       // 윗덮개
  gun.add(mesh(prism([[-0.1, 0.04], [-0.1, -0.02], [-0.4, -0.08], [-0.44, 0.0], [-0.3, 0.05]], 0.06, 0.012), plate));        // 개머리
  gun.add(mesh(prism([[0.16, -0.04], [0.26, -0.04], [0.22, -0.16], [0.15, -0.16]], 0.05, 0.01), P));                 // 손잡이
  gun.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8).rotateZ(-Math.PI / 2), E, 0.96, 0, 0));                 // 총열
  for (const x of [0.66, 0.9, 1.12]) ring(gun, V(x, 0, 0), X, x > 1 ? 0.045 : 0.055, glow, 0.012, 10);               // 떠 있는 렌즈 고리
  gun.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8).rotateZ(-Math.PI / 2), hot, 1.18, 0, 0));
  // 팔: 어깨 → 손잡이 · 앞손 (팔뚝에 신경 빛줄)
  const sh = (s: number) => up.localToWorld(V(-0.01, 0.66, s * 0.25));
  up.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const S = sh(s), hand = s > 0 ? V(0.31, gy - 0.07, gz) : V(0.56, gy - 0.03, gz - 0.02);
    const el = joint(S, hand, 0.34, 0.36, V(-0.4, -1, s * 0.6));
    const [a0, a1] = cut(S, el, 0.04);
    strut(g, a0, a1, seg(0.05), 0.09, plate, V(0, 0, 1));
    orb(g, el, 0.04, hot);
    const [b0, b1] = cut(el, hand, 0.03);
    strut(g, b0, b1, seg(0.045, 0.8), 0.085, plate, V(0, 0, 1));
    seam(g, b0.clone().add(V(0, -0.05, 0)), b1.clone().add(V(0, -0.04, 0)), 0.018, glow);
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.07, 0.07), P, hand.x, hand.y, hand.z));                                    // 손
  }
  return g;
}

/* ─────────────── 실험 광선 포대 ─────────────── */
function beam(ph: number): THREE.Group {
  const g = new THREE.Group(); const { P, E, plate, glow, hot } = mats();
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.5, DUTY = 0.72;
  const y = 1.12 + (walk ? 0.03 * Math.cos(ph * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); g.add(body);
  // 몸통: 납작한 렌즈꼴 검은 덩어리, 위에 밝은 덮개, 허리 빛 이음줄
  const HX: P2[] = [[0.72, 0], [0.36, 0.5], [-0.42, 0.52], [-0.72, 0], [-0.42, -0.52], [0.36, -0.5]];
  body.add(mesh(hull([[HX, -0.26, 0.55], [HX, 0, 1], [HX, 0.18, 0.8]]), P));
  body.add(mesh(hull([[HX, 0.18, 0.82], [HX, 0.3, 0.55]]), plate));
  for (let i = 0; i < HX.length; i++) {
    const [x0, z0] = HX[i], [x1, z1] = HX[(i + 1) % HX.length];
    seam(body, V(x0 * 1.01, 0.0, z0 * 1.01), V(x1 * 1.01, 0.0, z1 * 1.01), 0.025, glow);
  }
  // 에너지 핵: 뒤쪽 받침 위의 큰 빛 구슬, 둘레를 꽃잎 판 셋이 떠서 천천히 돈다 (한 주기에 ⅓ 바퀴 → 처음과 이어진다)
  const cx = -0.34, cy = 0.68;
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.14, 6), E, cx, 0.36, 0));
  body.add(lit(new THREE.SphereGeometry(0.22, 14, 10), hot, cx, cy, 0));
  const petals = new THREE.Group(); petals.position.set(cx, cy, 0); petals.rotation.y = walk ? ph * TAU / 3 : 0; body.add(petals);
  const PET: P2[] = [[0, -0.28], [0.12, -0.14], [0.12, 0.16], [0, 0.32], [-0.12, 0.16], [-0.12, -0.14]];
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 3 + k * TAU / 3, pg = new THREE.Group();
    pg.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); pg.rotation.set(0, -a, -0.22);
    pg.add(mesh(facePlate(PET, 0.07), plate));
    pg.add(lit(new THREE.BoxGeometry(0.02, 0.36, 0.025), glow, 0.05, 0.02, 0));
    petals.add(pg);
  }
  // 포신: 앞으로 뻗은 검은 등뼈 축, 둘레에 떠 있는 렌즈 고리 넷 (마디로 끊긴 쇠 고리 + 안쪽 빛 고리, 번갈아 반대로 돈다)
  const by = 0.4;
  body.add(mesh(prism([[0.35, -0.14], [0.75, -0.08], [0.75, 0.1], [0.35, 0.16], [0.2, 0]], 0.3, 0.03), E, 0, by, 0));     // 발사 받침
  body.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 8).rotateZ(-Math.PI / 2), P, 1.48, by, 0));
  body.add(lit(new THREE.BoxGeometry(1.4, 0.03, 0.03), glow, 1.5, by, 0));                                              // 축을 따라 흐르는 빛
  const RR = [0.4, 0.34, 0.28, 0.22];
  RR.forEach((r, i) => {
    const x = 0.98 + i * 0.38, rg = new THREE.Group(); rg.position.set(x, by, 0);
    rg.rotation.x = walk ? (i % 2 ? -1 : 1) * ph * TAU / 3 : 0; body.add(rg);
    for (let k = 0; k < 3; k++) {
      const s1 = mesh(new THREE.TorusGeometry(r, 0.05, 4, 5, TAU / 3 * 0.8).scale(1, 1, 1.8), plate); s1.rotation.set(0, Math.PI / 2, k * TAU / 3); rg.add(s1);
    }
    const inner = lit(new THREE.TorusGeometry(r - 0.075, 0.022, 3, 14), glow); inner.rotation.y = Math.PI / 2; rg.add(inner);
  });
  // 끝 렌즈
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.12, 8).rotateZ(-Math.PI / 2), plate, 2.3, by, 0));
  body.add(lit(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12).rotateZ(-Math.PI / 2), hot, 2.37, by, 0));
  // 거미 다리 넷: 무릎을 높이 든 가는 다리, 엇갈린 두 쌍씩 걷는다
  for (const [hx, ix] of [[0.36, 0], [-0.42, 1]] as const) for (const s of [-1, 1]) {
    const off = (ix + (s > 0 ? 0 : 1)) % 2 ? 0.5 : 0;
    const [dx, up] = step(ph, off, STRIDE, 0.22, DUTY);
    const hip = V(hx, y - 0.06, s * 0.46), foot = V(hx * 1.9 + dx, up, s * 1.3);
    const knee = V(hx * 1.45 + dx * 0.45, y + 0.48 + up * 0.7, s * 0.98);                                          // 무릎을 몸보다 높이 든다
    g.add(mesh(new THREE.OctahedronGeometry(0.12, 0), E, hip.x, hip.y, hip.z));
    const [t0, t1] = cut(hip, knee, 0.1);
    strut(g, t0, t1, seg(0.09), 0.13, plate, V(0, 1, 0));
    seam(g, t0.clone().add(V(0, 0.08, 0)), t1.clone().add(V(0, 0.06, 0)), 0.022, glow);
    orb(g, knee, 0.07, hot); ring(g, knee, Z, 0.12, glow);
    const [s0] = cut(knee, foot, 0.08);
    strut(g, s0, foot, [[0, 0.05], [0.12, 0.08], [0.7, 0.04], [1, 0], [0.7, -0.03], [0.1, -0.05]], 0.08, E, V(0, 1, 0), 0.015);
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { vk_warden: warden, vk_frame: frame, vk_beam: beam };
