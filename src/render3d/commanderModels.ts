/**
 * 사령관 전용 병력 모델 (3.32~). 병종 id 마다 모양을 따로 짓는다.
 * 앞이 +x, 위가 +y. 크기는 굽기(bake)에서 병종 크기에 맞춰 다시 맞추므로 비율만 중요하다.
 * 빛나는 부분(glowMat)은 굽는 단계에서 사령관 강조색으로 바뀐다.
 */
import * as THREE from 'three';
import { strikeOf } from './strike';
import { IDLE_POSE, bumpy, chitin, diveStep, gait, glowMat, idlePhase, limb, lit, mesh, swingAt } from './frontierModels';
import { BATTERY_MODELS } from './batteryModels';
import { AGWI_MODELS } from './agwiModels';
import { wardenModel } from './wardenModel';
import { coldHusk, coldMote, firstEcho, sunHand } from './coldsunModels';
import { hollowArcher, hollowGuard, hollowRider, emberKnight, lanternCart, lastKnight } from './hollowModels';
import { DEEP_MODELS } from './deepModels';
import { FIELD_MODELS } from './fieldModels';
import { lnxDrone, lnxExo, lnxLancer, lnxSuit } from './suitModel';
import { ATTACK_POSE, veloArcher, veloKnight, veloRider, veloSquire } from './knightModel';
import { hasHumans, heroFrame, humanPose, type HumanPose } from './humanKit';
import { eyePodGeos } from './droneFlock';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { frontPlate, frontPoint, frontRib, onFront, shieldBody, shieldRim, type ShieldForm } from './shieldKit';

type Build = (ph: number) => THREE.Group;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sphere = (sx: number, sy: number, sz: number, w = 24, h = 16) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);

/** 다리 한 쌍씩 n 쌍: 엉덩이 x 위치들, 몸 높이, 다리 뻗는 폭 */
function legs(g: THREE.Object3D, ph: number, xs: number[], hipY: number, hipZ: number, reach: number, kneeUp: number, r: number, mat: THREE.Material, stride = 0.2): void {
  xs.forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, stride, stride * 0.8);
      const hip = V(hx, hipY, s * hipZ), foot = V(hx * 1.3 + dx, up, s * reach);
      const knee = hip.clone().lerp(foot, 0.45).add(V(0, kneeUp, 0));
      limb(g, hip, knee, r, r * 0.85, mat, 5); limb(g, knee, foot, r * 0.85, r * 0.25, mat, 5);
    }
  });
}

/* ───────────── 아르케 (군체): 연두 점액빛, 알주머니 ───────────── */

/** 산란충 떼: 납작하고 둥근 진드기. 다리가 많고 등에 빛 반점 */
function arcSwarmling(ph: number): THREE.Group {
  const shell = chitin(0x4a5226), belly = chitin(0x6b6a34), glow = glowMat(0xb8e05a, 2.4);
  const g = new THREE.Group();
  const bob = ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 4)) * 0.05 : 0;
  g.add(mesh(bumpy(sphere(0.62, 0.3, 0.55), 0.12, 6, 3), shell, 0, 0.42 + bob, 0));
  g.add(mesh(sphere(0.22, 0.18, 0.24), belly, 0.6, 0.4 + bob, 0));
  for (const [x, z] of [[-0.2, 0.2], [0.05, -0.22], [-0.35, -0.1], [0.2, 0.12]]) g.add(lit(sphere(0.07, 0.05, 0.07, 8, 6), glow, x, 0.68 + bob, z));
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.035, 0.3, 4).rotateZ(-Math.PI / 2 - 0.2), belly, 0.82, 0.38 + bob, s * 0.08));
  legs(g, ph, [0.3, 0.05, -0.2, -0.45], 0.4 + bob, 0.3, 0.8, 0.3, 0.035, shell, 0.16);
  return g;
}

/** 산성 뿔벌레: 긴 몸통 + 앞으로 휘어 솟은 큰 뿔, 뿔 끝에 산 주머니 */
function arcHornbug(ph: number): THREE.Group {
  const shell = chitin(0x3e4a22), plate = chitin(0x5c6630), glow = glowMat(0xb8e05a, 2.6);
  const g = new THREE.Group();
  const y = 0.7 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.05 : 0);
  g.add(mesh(bumpy(sphere(0.95, 0.42, 0.55), 0.06, 4, 5), shell, -0.45, y, 0));          // 배
  g.add(mesh(sphere(0.55, 0.42, 0.5), plate, 0.45, y + 0.05, 0));                           // 가슴 방패
  g.add(mesh(sphere(0.28, 0.24, 0.3), shell, 0.95, y - 0.05, 0));                           // 머리
  // 뿔: 세 마디로 앞·위로 휜다
  const pts = [V(1.05, y + 0.05, 0), V(1.4, y + 0.35, 0), V(1.6, y + 0.8, 0), V(1.55, y + 1.15, 0)];
  for (let i = 0; i < 3; i++) limb(g, pts[i], pts[i + 1], 0.16 - i * 0.04, 0.12 - i * 0.04, plate, 6);
  g.add(lit(sphere(0.13, 0.15, 0.13, 10, 8), glow, 1.55, y + 1.2, 0));                     // 산 주머니
  g.add(lit(sphere(0.32, 0.12, 0.22, 10, 6), glow, -0.75, y + 0.3, 0));                    // 등 산샘
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.ConeGeometry(0.06, 0.25, 4).rotateZ(0.4), plate, -1.1 + i * 0.3, y + 0.38, 0));
  legs(g, ph, [0.55, 0.1, -0.4], y, 0.35, 1.0, 0.45, 0.05, shell, 0.2);
  return g;
}

/** 운반수: 넓고 납작한 등 위에 알주머니(새끼)가 잔뜩 업혀 있다 */
function arcCarrier(ph: number): THREE.Group {
  const shell = chitin(0x46502a), hide = chitin(0x6e6c3a), glow = glowMat(0xb8e05a, 2.2);
  const g = new THREE.Group();
  const y = 1.0 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.06 : 0);
  g.add(mesh(bumpy(sphere(1.6, 0.42, 1.15, 20, 12), 0.05, 3, 7), shell, 0, y, 0));         // 넓은 등판
  g.add(mesh(sphere(0.4, 0.3, 0.45), hide, 1.55, y - 0.15, 0));                              // 낮은 머리
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.05, 0.45, 4).rotateZ(-Math.PI / 2 - 0.3), hide, 1.95, y - 0.25, s * 0.15));
  // 등에 업힌 알주머니 무리
  const eggs = [[-0.7, 0.3], [-0.3, -0.45], [0.1, 0.35], [0.45, -0.15], [-0.9, -0.35], [0.2, -0.6], [-0.2, 0.6], [0.7, 0.4]];
  eggs.forEach(([x, z], i) => {
    const r = 0.22 + (i % 3) * 0.04;
    g.add(mesh(sphere(r * 1.15, r, r * 1.15, 10, 8), hide, x, y + 0.36 + r * 0.6, z));
    g.add(lit(sphere(r * 0.6, r * 0.5, r * 0.6, 8, 6), glow, x, y + 0.42 + r * 1.1, z));
  });
  // 가장자리 갈비 띠
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry(1, 0.05, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(0.12, 0.35, 1.1), hide, -1.1 + i * 0.42, y + 0.05, 0));
  legs(g, ph, [1.0, 0.35, -0.3, -0.95], y - 0.1, 0.8, 1.9, 0.55, 0.075, shell, 0.24);
  return g;
}

/** 거대 모체: 부풀어 오른 거대한 배(알집)에 빛나는 숨구멍, 작은 가슴과 머리, 꼬리 산란관 */
function arcMother(ph: number): THREE.Group {
  const shell = chitin(0x3a4420), sac = chitin(0x7a7444), glow = glowMat(0xb8e05a, 2.4);
  const g = new THREE.Group();
  const y = 1.6 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.08 : 0);
  g.add(mesh(bumpy(sphere(2.4, 1.6, 1.9, 24, 16), 0.06, 2.5, 9), sac, -1.4, y + 0.5, 0));  // 알집
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.TorusGeometry(1, 0.08, 5, 22).rotateY(Math.PI / 2).scale(1, 1.55 - Math.abs(i - 2) * 0.22, 1.85 - Math.abs(i - 2) * 0.25), shell, -2.6 + i * 0.6, y + 0.5, 0));
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, x = -2.6 + (i % 5) * 0.55, z = Math.cos(a) * 1.3, yy = y + 0.6 + Math.sin(a) * 0.9;
    g.add(lit(sphere(0.13, 0.13, 0.13, 8, 6), glow, x, Math.max(y + 0.3, yy), z));
  }
  g.add(mesh(sphere(0.85, 0.7, 0.8), shell, 0.75, y, 0));                                   // 가슴
  g.add(mesh(sphere(0.45, 0.4, 0.45), shell, 1.6, y - 0.1, 0));                             // 머리
  for (const s of [-1, 1]) {
    limb(g, V(1.85, y - 0.2, s * 0.2), V(2.3, y - 0.45, s * 0.35), 0.09, 0.03, sac, 5);      // 턱
    g.add(lit(sphere(0.07, 0.07, 0.07, 6, 4), glow, 1.9, y + 0.05, s * 0.22));
  }
  limb(g, V(-3.6, y + 0.2, 0), V(-4.3, y - 0.6, 0), 0.25, 0.08, shell, 6);                  // 산란관
  legs(g, ph, [1.1, 0.6, 0.05], y - 0.1, 0.6, 2.2, 0.9, 0.12, shell, 0.3);
  return g;
}

/** 젖은 점액 재질: 거의 거울처럼 반들거리고(겉칠), 살짝 비치며, 속에서 은은히 빛이 샌다. 사령관 색으로 바뀌지 않게 kit 표시 */
const slime = (hex: number, op = 0.86, glow = 0.3) => {
  const m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.25, sheenColor: new THREE.Color(0xd8ff9a),
    emissive: hex, emissiveIntensity: glow, transparent: op < 1, opacity: op, depthWrite: op >= 1 });
  m.userData.kit = true; return m;
};
/** 점액 물방울 줄기: 위(a)에서 아래로 가늘어지며 늘어지고, 끝에 방울이 맺힌다 */
function drip(g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, len: number, r: number): void {
  g.add(mesh(new THREE.CylinderGeometry(r * 0.35, r, len, 8, 1).translate(0, -len / 2, 0), m, x, y, z));
  g.add(mesh(sphere(r * 0.9, r * 1.25, r * 0.9, 10, 8), m, x, y - len - r * 0.5, z));
}

/**
 * 산란 둥지 (4.43 → 4.77 다시 지음): 납작한 점액 혹이 아니라 '알을 품은 뼈 화관'.
 * 흙빛 살덩이 밑동에서 상아빛 갈비뼈 일곱 대가 솟아 가운데 반투명 알주머니를 감싸 쥐고,
 * 주머니 속에서 연두빛 노른자가 비친다. 갈비뼈 끝은 바깥으로 휘어 꽃잎처럼 벌어지고,
 * 밑동 둘레엔 알 무더기가 붙어 있으며 굵은 뿌리가 땅을 움켜쥔다.
 */
function arcNest(): THREE.Group {
  const flesh = chitin(0x4a3d22), hide = chitin(0x3a3320), bone = chitin(0xd2c59a), root = chitin(0x6a5632);
  const sacSkin = slime(0xb6c46a, 0.42, 0.18), wet = slime(0x5a5a22, 0.82, 0.1), egg = slime(0xe2d9a0, 0.62, 0.15);
  const core = glowMat(0xb8e05a, 2.6), yolk = glowMat(0xd6ff6a, 2.0);
  const g = new THREE.Group();
  // 1. 밑동: 낮고 울퉁불퉁한 살덩이 + 그 위를 덮은 젖은 막
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, Math.PI / 2).scale(1.7, 0.62, 1.7), 0.1, 3, 17), hide, 0, 0, 0));
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 30, 12, 0, TAU, 0, Math.PI * 0.32).scale(1.74, 0.66, 1.74), 0.06, 6, 5), wet, 0, 0, 0));
  // 2. 가운데 알주머니: 반투명 막 속에 빛나는 노른자, 아래는 살 목덜미
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.85, 0.5, 18), flesh, 0, 0.6, 0));
  g.add(lit(sphere(0.48, 0.72, 0.48, 18, 14), core, 0, 1.45, 0));
  g.add(mesh(bumpy(sphere(0.86, 1.08, 0.86, 30, 22), 0.035, 5, 3), sacSkin, 0, 1.45, 0));
  // 주머니 겉을 타고 오르는 어두운 힘줄 (막이 팽팽해 보이게)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + TAU / 14;
    const at = (t: number) => { const th = -0.9 + t * 1.9; return V(Math.cos(a) * 0.88 * Math.cos(th), 1.45 + 1.1 * Math.sin(th), Math.sin(a) * 0.88 * Math.cos(th)); };
    for (let k = 0; k < 4; k++) limb(g, at(k / 4), at((k + 1) / 4), 0.035, 0.03, flesh, 4);
  }
  // 3. 갈비뼈 화관: 밑동에서 솟아 주머니를 감싸고, 끝은 바깥으로 젖혀진다. 마디마다 빛 맺힘
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const P = [[1.42, 0.3], [1.28, 0.85], [1.06, 1.42], [0.86, 1.95], [0.84, 2.35], [1.04, 2.66], [1.34, 2.8]].map(([rr, y], k) => V(Math.cos(a + k * 0.05) * rr, y, Math.sin(a + k * 0.05) * rr));
    const W = [0.18, 0.155, 0.13, 0.105, 0.08, 0.055, 0.02];
    for (let k = 0; k < P.length - 1; k++) limb(g, P[k], P[k + 1], W[k], W[k + 1], bone, 5);
    for (let k = 1; k < 4; k++) g.add(lit(sphere(0.06, 0.06, 0.06, 8, 6), core, P[k].x * 1.08, P[k].y, P[k].z * 1.08));
  }
  // 4. 꼭대기 숨구멍: 주머니 정수리의 오므린 살 입술과 그 안의 빛
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.08, 8, 16).rotateX(Math.PI / 2), flesh, 0, 2.5, 0));
  g.add(lit(sphere(0.14, 0.08, 0.14, 10, 6), yolk, 0, 2.52, 0));
  // 5. 밑동 둘레의 알 무더기 (갈비뼈 사이 자리)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.45;
    for (let k = 0; k < 4; k++) {
      const x = Math.cos(a) * 1.55 + Math.cos(a + 1.6) * (k - 1.5) * 0.2, z = Math.sin(a) * 1.55 + Math.sin(a + 1.6) * (k - 1.5) * 0.2;
      const h = 0.22 + (k % 2) * 0.12, s = 0.17 + (k % 3) * 0.03;
      g.add(lit(sphere(s * 0.45, s * 0.55, s * 0.45, 8, 6), yolk, x, h, z));
      g.add(mesh(sphere(s, s * 1.2, s, 14, 10), egg, x, h, z));
    }
    drip(g, wet, Math.cos(a) * 1.45, 0.45, Math.sin(a) * 1.45, 0.16, 0.05);
  }
  // 6. 땅을 움켜쥔 뿌리: 밑동에서 휘어 내려가 땅에 박힌다
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2, bend = (i % 2 ? 0.18 : -0.15);
    const p0 = V(Math.cos(a) * 1.5, 0.28, Math.sin(a) * 1.5), p1 = V(Math.cos(a + bend) * 2.05, 0.08, Math.sin(a + bend) * 2.05), p2 = V(Math.cos(a + bend * 2.4) * 2.6, -0.08, Math.sin(a + bend * 2.4) * 2.55);
    limb(g, p0, p1, 0.2, 0.12, root, 5); limb(g, p1, p2, 0.12, 0.05, root, 5);
  }
  return g;
}

/* ───────────── 위상 (4.72 「접힌 공간」): 오르·이온 병력 공통 ─────────────
 * 결정·보석이 아니다. 빛을 먹는 무광 검은 면이 조각조각 썰려 서로 어긋나 있고, 조각 사이 틈으로
 * 별빛 허공과 청록 솔기가 보인다. 윤곽은 반투명한 한 겹이 옆으로 비껴 겹친다(접힌 공간).
 * 오르 = 시간(시계 고리·뒤로 끌리는 잔상), 이온 = 칼날(얇게 썰린 단면). */

const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const TAU = Math.PI * 2;
const SEAM = 0x7fe9ff;
/** 빛나는 날·솔기: 스스로 빛나는 청록 (사령관 강조색으로 바뀌지 않게 kit) */
const edgeMat = (hex: number, k = 1.1) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.2, metalness: 0.1, flatShading: true }));
/** 무광 검은 면: 빛을 거의 되돌리지 않는다 */
const foldMat = (hex = 0x181d2b) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.2, flatShading: true }));
/** 틈 속 허공: 짙은 남빛이 스스로 은은히 비친다 */
const voidMat = (side: THREE.Side = THREE.FrontSide) => kitMat(new THREE.MeshStandardMaterial({ color: 0x03050c, emissive: 0x15265a, emissiveIntensity: 1.1, roughness: 1, metalness: 0, side }));
/** 어긋난 윤곽·잔상: 반투명 청록 한 겹 */
const echoMat = (op = 0.18) => kitMat(new THREE.MeshStandardMaterial({ color: 0x2a8fa6, emissive: SEAM, emissiveIntensity: 0.25, transparent: true, opacity: op * 0.8, depthWrite: false, roughness: 0.6 }));
const hoverY = (ph: number, base: number) => base + (ph >= 0 ? Math.sin(ph * TAU) * 0.06 : 0);
const hexP = (rt: number, rb: number) => (h: number) => new THREE.CylinderGeometry(rt, rb, h, 6);

/** 별 점: (x,y,z) 둘레 반지름 r 위에 작은 빛 n 개 */
function stars(g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, r: number, n: number, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const a = seed + i * 2.4;
    g.add(lit(new THREE.OctahedronGeometry(0.03 + (i % 2) * 0.015, 0), m, x + Math.cos(a) * r, y + (((i * 7) % 3) - 1) * 0.015, z + Math.sin(a) * r));
  }
}

type Phase = { body: THREE.Material; seam: THREE.Material; hole: THREE.Material; star: THREE.Material };
const phaseSet = (hex?: number): Phase => ({ body: foldMat(hex), seam: edgeMat(SEAM, 1.4), hole: voidMat(), star: edgeMat(0xeafcff, 2.2) });

/**
 * 썰린 몸: 아래에서 위로 조각 pieces.length 개를 쌓는다. 조각마다 옆으로 조금씩 어긋나고,
 * 조각 사이 틈에는 별빛 허공과 청록 솔기 고리가 보인다. pieces[i] = [높이 h 를 받아 조각 도형을 주는 함수, 틈 반지름]
 */
function sliced(g: THREE.Group, P: Phase, pieces: Array<[(h: number) => THREE.BufferGeometry, number]>, x: number, y0: number, z: number, H: number, shift: number, echo?: THREE.Material): void {
  const n = pieces.length, gap = H * 0.07, h = (H - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const [make, r] = pieces[i];
    const cy = y0 + h / 2 + i * (h + gap);
    const dz = (i % 2 ? 1 : -1) * shift, dx = ((i * 5) % 3 - 1) * shift * 0.6;
    g.add(mesh(make(h), P.body, x + dx, cy, z + dz));
    if (echo) g.add(lit(make(h * 1.04).scale(1.06, 1, 1.06), echo, x + dx, cy, z + dz + shift * 3 + 0.04 + r * 0.12));
    if (i < n - 1) {
      const gy = cy + h / 2 + gap / 2;
      g.add(mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, gap * 1.3, 6), P.hole, x, gy, z));
      g.add(lit(new THREE.TorusGeometry(r * 0.8, Math.max(0.014, r * 0.045), 3, 6).rotateX(Math.PI / 2), P.seam, x + dx, gy - gap * 0.35, z + dz));
      stars(g, P.star, x, gy, z, r * 0.74, 3, i * 1.3);
    }
  }
}

/** 떠 있는 얇은 판: 검은 육각 판 + 청록 테두리 */
function foldPlate(g: THREE.Group, P: Phase, r: number, x: number, y: number, z: number, rx = 0, rz = 0): void {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o);
  o.add(mesh(new THREE.CylinderGeometry(r, r, r * 0.18, 6), P.body));
  o.add(lit(new THREE.TorusGeometry(r * 1.0, Math.max(0.012, r * 0.06), 3, 6).rotateX(Math.PI / 2), P.seam));
}

/** 시계 고리: 가는 청록 고리 + 눈금 n 개. 위상 ph 에 따라 눈금이 돈다 */
function clockRing(g: THREE.Group, m: THREE.Material, R: number, x: number, y: number, z: number, tilt: number, ticks: number, ph: number, dir = 1): void {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(Math.PI / 2 - tilt, 0, 0); g.add(o);
  const inner = new THREE.Group(); inner.rotation.z = (ph >= 0 ? ph : 0) * TAU * 0.25 * dir; o.add(inner);
  inner.add(lit(new THREE.TorusGeometry(R, Math.max(0.018, R * 0.03), 3, 40), m));
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * TAU, big = i % 3 === 0;
    const t = lit(new THREE.BoxGeometry(big ? R * 0.16 : R * 0.08, R * 0.035, R * 0.035), m, Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, 0);
    t.rotation.z = a; inner.add(t);
  }
}

/** 오르 병력의 기본 몸: 위아래가 뾰족한 썰린 방추 (조각 셋) */
const orrSpindle = (r: number): Array<[(h: number) => THREE.BufferGeometry, number]> => [[hexP(r, r * 0.22), r], [hexP(r, r), r], [hexP(r * 0.22, r), r]];
/** 뒤로 끌리는 잔상: 몸을 반투명하게 뒤(-x)로 k 겹 */
function afterimage(g: THREE.Group, pieces: Array<[(h: number) => THREE.BufferGeometry, number]>, y0: number, H: number, step: number, k: number): void {
  for (let j = 1; j <= k; j++) {
    const m = echoMat(0.2 / j);
    const h = H / pieces.length;
    pieces.forEach(([make], i) => g.add(lit(make(h * 0.96), m, -step * j, y0 + h / 2 + i * h, 0)));
  }
}

/** 분열체: 썰린 방추 몸 + 기운 시계 고리 + 양옆에 뜬 작은 판 둘(깨지면 이 둘로 갈라진다) + 뒤로 끌리는 잔상 */
function orrShard(ph: number): THREE.Group {
  const P = phaseSet(0x1b2236), core = glowMat(0xb8d4ff, 2.4);
  const g = new THREE.Group(); const y = hoverY(ph, 1.1);
  const body = orrSpindle(0.34);
  sliced(g, P, body, 0, y - 0.65, 0, 1.3, 0.05);
  afterimage(g, body, y - 0.65, 1.3, 0.32, 1);
  clockRing(g, P.seam, 0.62, 0, y, 0, 0.45, 12, ph);
  const t = ph >= 0 ? ph * TAU : 0;
  for (const s of [-1, 1]) foldPlate(g, P, 0.17, 0.05, y + 0.1 + s * 0.08 * Math.sin(t), s * 0.62, s * 0.5, 0.3);
  g.add(lit(new THREE.RingGeometry(0.3, 0.42, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}
/** 갈라진 조각: 작은 방추 둘 조각 + 작은 시계 고리 */
function orrShardling(ph: number): THREE.Group {
  const P = phaseSet(0x1e263b);
  const g = new THREE.Group(); const y = hoverY(ph, 0.7);
  const body: Array<[(h: number) => THREE.BufferGeometry, number]> = [[hexP(0.24, 0.06), 0.24], [hexP(0.06, 0.24), 0.24]];
  sliced(g, P, body, 0, y - 0.4, 0, 0.8, 0.04);
  afterimage(g, body, y - 0.4, 0.8, 0.26, 1);
  clockRing(g, P.seam, 0.4, 0, y, 0, 0.5, 6, ph);
  return g;
}

/** 포획기: 세운 시계 문 — 검은 고리 조각 여덟 사이로 솔기가 비치고, 안쪽 허공에 멈춘 별빛이 갇혀 있다 */
function orrSnare(ph: number): THREE.Group {
  const P = phaseSet(0x1a2134), hole = voidMat(THREE.DoubleSide), core = glowMat(0x9ff6ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 1.25);
  const gate = new THREE.Group(); gate.position.y = y; gate.rotation.y = Math.PI / 2; g.add(gate);
  const spin = (ph >= 0 ? ph : 0) * TAU * 0.125;
  for (let i = 0; i < 8; i++) {
    const seg = mesh(new THREE.TorusGeometry(0.72, 0.13, 4, 4, (TAU / 8) * 0.78), P.body);
    seg.rotation.z = spin + (i / 8) * TAU; seg.position.z = (i % 2 ? 1 : -1) * 0.04; gate.add(seg);
  }
  gate.add(lit(new THREE.TorusGeometry(0.72, 0.035, 3, 40), P.seam));
  gate.add(mesh(new THREE.CircleGeometry(0.58, 24), hole, 0, 0, 0));
  for (let i = 0; i < 7; i++) { const a = i * 2.3, r = 0.12 + (i % 3) * 0.15; gate.add(lit(new THREE.OctahedronGeometry(0.03, 0), P.star, Math.cos(a) * r, Math.sin(a) * r, (i % 2 ? 1 : -1) * 0.02)); }
  gate.add(lit(new THREE.IcosahedronGeometry(0.1, 0), core, 0, 0, 0));
  // 비껴 겹친 윤곽: 문 하나가 옆으로 한 겹 더
  const ghost = lit(new THREE.TorusGeometry(0.74, 0.14, 4, 24), echoMat(0.16), 0, 0, 0); ghost.position.set(0.12, 0.08, -0.22); gate.add(ghost);
  sliced(g, P, [[hexP(0.2, 0.04), 0.2], [hexP(0.06, 0.2), 0.2]], 0, 0.12, 0, 0.55, 0.03);
  return g;
}

/** 차원 닻: 거꾸로 선 무거운 썰린 덩이 + 아래로 늘어진 검은 닻 날 + 머리 위를 도는 시계 고리와 뜬 판 */
function orrAnchor(ph: number): THREE.Group {
  const P = phaseSet(0x161b2a), core = glowMat(0xa8c8ff, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 1.3);
  const body: Array<[(h: number) => THREE.BufferGeometry, number]> = [[hexP(0.6, 0.32), 0.6], [hexP(0.85, 0.6), 0.8], [hexP(1.0, 0.85), 0.95]];
  sliced(g, P, body, 0, y - 0.55, 0, 1.6, 0.06, echoMat(0.12));
  g.add(mesh(new THREE.ConeGeometry(0.32, 0.8, 6).rotateX(Math.PI), P.body, 0, y - 0.95, 0));
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(0, y - 0.85, s * 0.3); f.rotation.x = s * 0.6; g.add(f);
    f.add(mesh(new THREE.BoxGeometry(0.1, 0.6, 0.55), P.body));
    f.add(lit(new THREE.BoxGeometry(0.12, 0.035, 0.58), P.seam, 0, -0.3, 0));
  }
  g.add(lit(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 6), P.hole, 0, y + 1.07, 0));
  stars(g, P.star, 0, y + 1.1, 0, 0.35, 5, 0.4);
  clockRing(g, P.seam, 1.2, 0, y + 1.25, 0, 0.12, 12, ph);
  const t = ph >= 0 ? ph * TAU : 0;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + t * 0.25; foldPlate(g, P, 0.16, Math.cos(a) * 0.6, y + 1.55 + 0.06 * Math.sin(t + i), Math.sin(a) * 0.6, 0.4, 0.3); }
  g.add(lit(new THREE.RingGeometry(0.5, 0.62, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}

/** 시간 거상: 다섯 조각으로 썰린 검은 탑 + 엇갈려 도는 시계 고리 둘 + 발치에 뜬 판 다섯 + 뒤로 끌리는 잔상 */
function orrColossus(ph: number): THREE.Group {
  const P = phaseSet(0x171c2c), core = glowMat(0xd0e2ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 0.6);
  const body: Array<[(h: number) => THREE.BufferGeometry, number]> = [
    [hexP(0.95, 0.7), 0.9], [hexP(0.85, 0.95), 0.85], [hexP(0.72, 0.85), 0.72], [hexP(0.55, 0.72), 0.55], [hexP(0.08, 0.55), 0.5],
  ];
  sliced(g, P, body, 0, y + 0.35, 0, 4.8, 0.09, echoMat(0.1));
  afterimage(g, body, y + 0.35, 4.8, 0.7, 1);
  clockRing(g, P.seam, 1.6, 0, y + 2.5, 0, 0.25, 12, ph);
  clockRing(g, P.seam, 1.15, 0, y + 3.9, 0, -0.35, 8, ph, -1);
  const t = ph >= 0 ? ph * TAU : 0;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; foldPlate(g, P, 0.32, Math.cos(a) * 1.35, y + 0.9 + 0.1 * Math.sin(t + i * 1.3), Math.sin(a) * 1.35, Math.sin(a) * 0.5, -Math.cos(a) * 0.5); }
  g.add(mesh(new THREE.CylinderGeometry(0.9, 1.25, 0.25, 7), P.body, 0, y + 0.08, 0));
  g.add(lit(new THREE.RingGeometry(1.0, 1.15, 7).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}

/* ───────────── 미로 (5.16 「틈 장난꾼」): 위상 공통 몸(무광 검은 면 · 별빛 허공 · 청록 솔기) ─────────────
 * 미로의 병력은 장난감처럼 접힌 공간 조각이다. 정찰기 = 접힌 종이비행기, 사수 = 떠 있는 거울 프리즘, 문지기 = 걸어 다니는 문짝.
 * 덫 = 바닥에 열린 작은 네모 틈, 출구 = 접힌 문틀. */

/** 바닥에 누운 네모 테: 솔기 막대 넷 (한 변 길이 w) */
function seamSquare(g: THREE.Group, m: THREE.Material, w: number, y: number, t = 0.06): void {
  const o = new THREE.Group(); o.position.y = y; o.rotation.y = Math.PI / 4; g.add(o);
  for (const [x, z, rot] of [[w / 2, 0, 0], [-w / 2, 0, 0], [0, w / 2, 1], [0, -w / 2, 1]] as const) {
    const b = lit(new THREE.BoxGeometry(t, t, w + t), m, x, 0, z);
    if (rot) b.rotation.y = Math.PI / 2;
    o.add(b);
  }
}

/** 틈 정찰기: 두 장으로 접힌 검은 종이비행기. 접힌 등줄기에 솔기, 꼬리에 별빛 허공 */
function mrScout(ph: number): THREE.Group {
  const P = phaseSet(0x1b2236);
  const g = new THREE.Group(); const y = hoverY(ph, 0.9);
  for (const sgn of [-1, 1]) {
    const w = cutPlane(1.5, 0.9, P); w.position.set(-0.7, y, 0); w.rotation.set(Math.PI / 2 + sgn * 0.35, 0, 0); g.add(w);
  }
  g.add(lit(new THREE.BoxGeometry(1.45, 0.03, 0.03), P.seam, 0.02, y + 0.02, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.16, 0), P.hole, -0.55, y + 0.06, 0));
  stars(g, P.star, -0.55, y + 0.06, 0, 0.22, 4, 0.7);
  const ghost = cutPlane(1.5, 0.9, { ...P, body: echoMat(0.16), seam: echoMat(0.1) }); ghost.position.set(-0.95, y + 0.05, 0.08); ghost.rotation.x = Math.PI / 2; g.add(ghost);
  return g;
}

/** 굴절 사수: 썰린 방추 몸 + 앞에 떠 있는 거울 프리즘(빛을 한 번 꺾는다) + 양옆 거울판 */
function mrRefractor(ph: number): THREE.Group {
  const P = phaseSet(0x19203a), core = glowMat(0x7fe9ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 1.05);
  const body: Array<[(h: number) => THREE.BufferGeometry, number]> = [[hexP(0.3, 0.12), 0.3], [hexP(0.32, 0.3), 0.32], [hexP(0.1, 0.32), 0.3]];
  sliced(g, P, body, 0, y - 0.6, 0, 1.25, 0.05, echoMat(0.12));
  const t = ph >= 0 ? ph * TAU : 0;
  const prism = new THREE.Group(); prism.position.set(0.62, y + 0.25, 0); prism.rotation.set(0.4, t * 0.25, 0.5); g.add(prism);
  prism.add(mesh(new THREE.OctahedronGeometry(0.24, 0), P.hole));
  prism.add(lit(new THREE.OctahedronGeometry(0.27, 0), echoMat(0.22)));
  prism.add(lit(new THREE.IcosahedronGeometry(0.07, 0), core));
  for (const sgn of [-1, 1]) foldPlate(g, P, 0.2, 0.15, y + 0.3, sgn * 0.48, sgn * 0.9, 0.2);
  g.add(lit(new THREE.RingGeometry(0.3, 0.4, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}

/** 위상 문지기: 썰린 검은 덩이 위에 세운 두꺼운 문짝. 문 가운데 별빛 허공, 테두리에 솔기 */
function mrWarden(ph0: number): THREE.Group {
  const k = strikeOf(ph0), ph = k.ph;
  const P = phaseSet(0x161b2a), core = glowMat(0x7fe9ff, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 0.75);
  const body: Array<[(h: number) => THREE.BufferGeometry, number]> = [[hexP(0.75, 0.55), 0.7], [hexP(0.7, 0.75), 0.7]];
  sliced(g, P, body, 0, y - 0.45, 0, 0.9, 0.05, echoMat(0.1));
  const door = new THREE.Group(); door.position.set(0.55 + k.n(0, -0.28, 0.75), y + 1.15 + k.n(0, 0.16, -0.12), 0); door.rotation.z = k.n(0, 0.34, -0.38); g.add(door);   // 문짝을 뒤로 젖혔다가 앞으로 밀어 친다
  door.add(mesh(new THREE.BoxGeometry(0.22, 1.9, 1.3), P.body));
  door.add(mesh(new THREE.PlaneGeometry(0.85, 1.35).rotateY(Math.PI / 2), voidMat(THREE.DoubleSide), 0.12, 0, 0));
  for (const [z, h] of [[0.66, 1.92], [-0.66, 1.92]] as const) door.add(lit(new THREE.BoxGeometry(0.24, h, 0.04), P.seam, 0, 0, z));
  for (const yy of [0.96, -0.96]) door.add(lit(new THREE.BoxGeometry(0.24, 0.04, 1.34), P.seam, 0, yy, 0));
  for (let i = 0; i < 6; i++) { const a = i * 2.1; door.add(lit(new THREE.OctahedronGeometry(0.03, 0), P.star, 0.13, Math.sin(a) * 0.5, Math.cos(a) * 0.3)); }
  const t = ph >= 0 ? ph * TAU : 0;
  for (let i = 0; i < 2; i++) foldPlate(g, P, 0.18, -0.3, y + 1.3 + 0.08 * Math.sin(t + i * 2), (i ? 1 : -1) * 0.55, 0.3, 0.5);
  g.add(lit(new THREE.RingGeometry(0.62, 0.74, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}

/** 틈 덫: 바닥에 열린 작은 네모 틈. 안은 별빛 허공, 테는 청록 솔기 */
function mrTrap(): THREE.Group {
  const P = phaseSet(0x141a28);
  const g = new THREE.Group();
  g.add(mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), voidMat(), 0, 0.04, 0));
  seamSquare(g, P.seam, 1.35, 0.06);
  seamSquare(g, echoMat(0.25), 1.75, 0.05, 0.04);
  stars(g, P.star, 0, 0.08, 0, 0.35, 6, 0.3);
  return g;
}

/** 틈 출구: 접힌 문틀. 기둥 둘(썰린 조각)과 상인방 사이로 별빛 허공이 보이고, 옆으로 한 겹 비껴 겹친다 */
function mrExit(ph: number): THREE.Group {
  const P = phaseSet(0x161c2c), core = glowMat(0x7fe9ff, 2.4);
  const g = new THREE.Group();
  for (const z of [-0.9, 0.9]) sliced(g, P, [[hexP(0.16, 0.2), 0.18], [hexP(0.16, 0.16), 0.17], [hexP(0.12, 0.16), 0.15]], 0, 0, z, 2.6, 0.03);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.28, 2.2), P.body, 0, 2.72, 0));
  g.add(lit(new THREE.BoxGeometry(0.36, 0.04, 2.24), P.seam, 0, 2.58, 0));
  g.add(mesh(new THREE.PlaneGeometry(1.55, 2.45).rotateY(Math.PI / 2), voidMat(THREE.DoubleSide), 0, 1.28, 0));
  for (let i = 0; i < 9; i++) { const a = i * 2.4; g.add(lit(new THREE.OctahedronGeometry(0.035, 0), P.star, (i % 2 ? 1 : -1) * 0.03, 1.3 + Math.sin(a) * 0.9, Math.cos(a) * 0.6)); }
  const ghost = lit(new THREE.BoxGeometry(0.1, 2.7, 2.1), echoMat(0.12), -0.25, 1.35, 0.15); g.add(ghost);
  const t = ph >= 0 ? ph * TAU : 0;
  g.add(lit(new THREE.TorusGeometry(0.42, 0.03, 3, 24).rotateY(Math.PI / 2), core, 0.05, 1.3 + 0.05 * Math.sin(t), 0));
  seamSquare(g, P.seam, 1.6, 0.04);
  return g;
}

/* ───────────── 이온 (4.55 → 4.72): 공간을 벤 칼날. 병력은 이온이 벤 틈에서 떨어져 나온 공간 조각 ───────────── */

/** 얇게 썰린 단면 한 장: 검은 삼각 판, 가장자리만 청록으로 빛난다. 길이 방향 = +x */
function cutPlane(len: number, w: number, P: Phase): THREE.Group {
  const sh = new THREE.Shape([new THREE.Vector2(0, -w / 2), new THREE.Vector2(len, 0), new THREE.Vector2(0, w / 2)]);
  const o = new THREE.Group();
  o.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015), P.body));
  o.add(lit(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).scale(1.08, 1.22, 1).translate(-len * 0.04, 0, 0), P.seam));
  return o;
}
/** (4.69) 휘어진 칼날 한 자루: 바깥 날은 밝게, 등은 어둡게. 길이 방향 = +x */
function phaseBlade(len: number, w: number, edge: THREE.Material, back: THREE.Material): THREE.Group {
  const sh = new THREE.Shape();
  sh.moveTo(0, -w * 0.35);
  sh.quadraticCurveTo(len * 0.55, -w * 0.9, len, w * 0.55);       // 바깥 날: 끝으로 갈수록 위로 휜다
  sh.quadraticCurveTo(len * 0.5, w * 0.05, 0, w * 0.35);          // 안쪽 등
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false }).translate(0, 0, -0.009);
  const b = new THREE.Group();
  b.add(lit(geo, edge));
  // 등줄기: 어두운 심 (밝은 날과 대비)
  const spine = new THREE.Shape();
  spine.moveTo(0, w * 0.05); spine.quadraticCurveTo(len * 0.5, w * 0.12, len * 0.92, w * 0.42); spine.lineTo(len * 0.9, w * 0.5);
  spine.quadraticCurveTo(len * 0.5, w * 0.3, 0, w * 0.33); spine.closePath();
  b.add(mesh(new THREE.ExtrudeGeometry(spine, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015), back));
  return b;
}

/**
 * 이온 (4.69 「틈의 검객」): 사람처럼 서 있지만 사람이 아니다. 몸이 얇은 단면 조각으로 썰려 공간에 어긋나 있고,
 * 그 틈으로만 청록 빛이 샌다. 얼굴은 흑요석 가면에 가는 빛 한 줄. 두 팔 끝이 휘어진 칼날이다.
 * 자세: 걷기(0~1) · 공격 여섯 단계(ATTACK_POSE~) · 서서 숨쉬기(IDLE_POSE~). 앞 = +x, 오른쪽 = -z
 */
function ionHero(ph: number): THREE.Group {
  const nb = hasHumans() ? ionHeroBody(ph) : null;
  if (nb) return nb;
  const shell = kitMat(new THREE.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.42, metalness: 0.45, envMapIntensity: 1.2 }));
  const shell2 = kitMat(new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.38, metalness: 0.5, envMapIntensity: 1.3 }));
  const mask = obsidian(0x0b0e15);
  const seam = edgeMat(0x7fe9ff, 2.6), eye = edgeMat(0xd8fdff, 3.0), bladeEdge = edgeMat(0xbff6ff, 1.4), core = glowMat(0x7fe9ff, 2.2);
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, a = S ? 1 - S.rest : 0;
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * Math.PI * 2 : it >= 0 ? it : 0.4;
  const g = new THREE.Group(); const fig = new THREE.Group(); g.add(fig);
  // 낮게 숙인 검객 자세: 걸으면 앞으로 기울고, 벨 때는 감았다가 깊이 파고든다
  const lean = walking ? -0.22 : -0.08 - 0.02 * Math.sin(t);
  fig.rotation.z = lean + ((S ? (S.sw < 0 ? 0.05 : -0.38) : 0) - lean) * a;
  fig.rotation.y = S ? a * (0.35 - S.sw * 0.7) : walking ? Math.sin(t) * 0.05 : 0;
  fig.position.x = S ? a * S.lunge * 0.45 : 0;
  const bob = walking ? 0.04 * Math.abs(Math.sin(t)) : 0.015 * Math.sin(t);
  const hipY = 1.02 + bob - (S ? a * 0.12 : 0);
  // 다리: 길고 가는 정강이, 발끝으로 딛는다. 벨 때는 앞발을 크게 내딛는다
  for (const s of [-1, 1]) {
    const st = walking ? Math.sin(t + (s > 0 ? 0 : Math.PI)) : 0;
    const step = S ? a * (s === 1 ? 0.42 : -0.28) * Math.max(0, S.lunge + 0.3) : 0;
    const hip = V(0, hipY, s * 0.12);
    const foot = V(st * 0.32 + step, Math.max(0, (walking ? Math.cos(t + (s > 0 ? 0 : Math.PI)) : 0) * 0.12), s * 0.17);
    const knee = hip.clone().lerp(foot, 0.5).add(V(0.13, 0.02, 0));
    limb(fig, hip, knee, 0.09, 0.065, shell, 6); limb(fig, knee, foot.clone().add(V(0, 0.06, 0)), 0.065, 0.035, shell2, 6);
    fig.add(mesh(new THREE.ConeGeometry(0.05, 0.22, 4).rotateZ(-Math.PI / 2), shell2, foot.x + 0.08, foot.y + 0.04, foot.z));
    fig.add(lit(new THREE.SphereGeometry(0.03, 6, 4), seam, knee.x + 0.04, knee.y, knee.z));   // 무릎 틈빛
  }
  // 몸통: 얇은 단면 다섯 장이 서로 어긋난다 (공간에 잘린 몸). 사이사이 빛나는 틈
  const slip = (i: number) => (0.07 + 0.05 * a) * Math.sin(t * 1.3 + i * 1.9) + (i % 2 ? 0.03 : -0.03);
  const slabs: Array<[number, number, number, number]> = [   // [아래 높이, 두께, 앞뒤 폭(x), 옆 폭(z)]
    [hipY - 0.04, 0.16, 0.25, 0.34], [hipY + 0.15, 0.16, 0.21, 0.28], [hipY + 0.34, 0.18, 0.28, 0.42],
    [hipY + 0.55, 0.2, 0.31, 0.56], [hipY + 0.78, 0.13, 0.22, 0.34],
  ];
  let topY = 0;
  slabs.forEach(([y0, h, dx, dz], i) => {
    const o = slip(i);
    const m = mesh(new RoundedBoxGeometry(dx, h, dz, 2, 0.04), i === 3 ? shell2 : shell, o * 0.4, y0 + h / 2, o);
    fig.add(m);
    if (i < slabs.length - 1) fig.add(lit(new THREE.CylinderGeometry(0.11, 0.11, 0.022, 10).scale(dx / 0.22, 1, dz / 0.22), seam, (o + slip(i + 1)) * 0.2, y0 + h + 0.012, (o + slip(i + 1)) * 0.5));
    topY = y0 + h;
  });
  // 가슴 한가운데 세로 틈: 공간이 갈라진 자리 (핵 대신)
  fig.add(lit(new THREE.BoxGeometry(0.02, 0.3, 0.035), eye, 0.14 + slip(3) * 0.4, hipY + 0.62, slip(3)));
  // 목 → 머리: 앞으로 길게 뺀 흑요석 가면, 눈 자리에 빛 한 줄. 뒤로 칼날 같은 볏 셋
  const ho = slip(5);
  const neck = V(0.02, topY + 0.02, ho * 0.6), head = V(0.06, topY + 0.24, ho);
  limb(fig, neck, head, 0.05, 0.045, shell, 6);
  const hm = mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.17, 0.12), mask, head.x + 0.02, head.y + 0.04, head.z); hm.rotation.z = -0.25; fig.add(hm);
  fig.add(lit(new THREE.BoxGeometry(0.02, 0.018, 0.16), eye, head.x + 0.15, head.y + 0.05, head.z));
  for (let k = 0; k < 3; k++) {
    const c = mesh(new THREE.ConeGeometry(0.03, 0.42 - k * 0.08, 4).rotateZ(Math.PI / 2 + 0.25), k ? shell2 : mask, head.x - 0.2 - k * 0.03, head.y + 0.12 - k * 0.07, head.z + (k - 1) * 0.07);
    fig.add(c);
  }
  // 팔: 가는 위팔 → 칼날이 된 팔뚝. 오른 칼(-z)은 앞으로 길게, 왼 칼은 거꾸로 쥔 듯 뒤로
  const shY = topY - 0.16;
  const k = S ? (S.sw + 1) / 2 : 0;
  const swingHand = (): THREE.Vector3 => {   // 오른손 길: 뒤 위(감기) → 앞 → 왼쪽 아래(마무리), 2차 곡선
    const p0 = V(-0.35, shY + 0.5, -0.62), p1 = V(1.15, shY + 0.05, -0.15), p2 = V(0.35, shY - 0.4, 0.62);
    const u = 1 - k; return p0.multiplyScalar(u * u).add(p1.multiplyScalar(2 * u * k)).add(p2.multiplyScalar(k * k));
  };
  for (const s of [-1, 1]) {
    const sh = V(-0.02, shY, s * 0.31 + slip(3));
    const sw = walking ? -s * Math.sin(t) * 0.18 : 0.02 * Math.sin(t);
    let hand = s === -1 ? V(0.36 + sw, shY - 0.55, -0.36) : V(0.12 + sw, shY - 0.5, 0.34);
    if (S && s === -1) hand = hand.clone().lerp(swingHand(), a);
    if (S && s === 1) hand = hand.clone().lerp(V(-0.25, shY - 0.3, 0.45), a);   // 왼팔은 뒤로 젖혀 균형
    const el = sh.clone().lerp(hand, 0.5).add(V(-0.1, -0.05, s * 0.06));
    fig.add(mesh(new RoundedBoxGeometry(0.2, 0.14, 0.19, 2, 0.05), shell2, sh.x, sh.y, sh.z));   // 어깨판
    limb(fig, sh, el, 0.062, 0.052, shell, 6); limb(fig, el, hand, 0.052, 0.042, shell2, 6);
    fig.add(lit(new THREE.SphereGeometry(0.028, 6, 4), seam, el.x, el.y, el.z));
    // 칼날: 팔뚝 방향을 그대로 이어 간다 (왼쪽은 거꾸로 쥐어 뒤로)
    const dir = hand.clone().sub(el).normalize();
    const bl = phaseBlade(s === -1 ? 1.2 : 0.85, 0.18, bladeEdge, mask);
    bl.position.copy(hand);
    const along = s === -1 ? dir : dir.clone().multiplyScalar(-1).add(V(0, -0.4, 0)).normalize();
    bl.quaternion.setFromUnitVectors(V(1, 0, 0), along);
    bl.rotateX(s === -1 ? (S ? -Math.PI / 2 * a : 0) : Math.PI);   // 벨 때는 날을 눕혀 가로로 긋는다
    fig.add(bl);
  }
  // 벤 자리: 공간이 갈라진 자국 (밝은 줄 + 바로 곁의 검은 틈). 맞는 순간 가장 길다
  if (S && S.arc > 0) {
    const arcLen = 0.9 + S.arc * 1.6;
    const tear = lit(new THREE.TorusGeometry(1.0, 0.012 + 0.03 * S.arc, 3, 28, arcLen).rotateX(Math.PI / 2), eye, 0.05, shY - 0.1, 0);
    tear.rotation.y = -arcLen / 2 + 0.3 - S.sw * 0.8; tear.rotation.z = 0.15; fig.add(tear);
    const voidM = kitMat(new THREE.MeshBasicMaterial({ color: 0x02040a }));
    const gap = mesh(new THREE.TorusGeometry(1.0, 0.008 + 0.02 * S.arc, 3, 28, arcLen * 0.9).rotateX(Math.PI / 2), voidM, 0.05, shY - 0.14, 0);
    gap.rotation.copy(tear.rotation); fig.add(gap);
  }
  // 허리 뒤로 흘러내리는 얇은 판 두 장 (걸을 때 뒤로 날린다)
  for (const s of [-1, 1]) {
    const tail = new THREE.Group(); tail.position.set(-0.1, hipY + 0.05, s * 0.1);
    tail.add(mesh(new THREE.BoxGeometry(0.025, 0.7, 0.09).translate(0, -0.35, 0), shell2));
    tail.add(lit(new THREE.BoxGeometry(0.03, 0.7, 0.012).translate(0.002, -0.35, s * 0.045), seam));
    tail.rotation.z = -0.15 - (walking ? 0.5 : 0.05 * Math.sin(t)) - (S ? a * 0.4 : 0); tail.rotation.x = s * 0.12; fig.add(tail);
  }
  // 땅: 위상 고리 (영웅 표시)
  g.add(lit(new THREE.RingGeometry(0.55, 0.68, 6).rotateX(-Math.PI / 2), core, 0, 0.04, 0));
  return g;
}

/* ───────────── 케일 (서리, 4.70 · 4.71.2 젊은 미래식 서리 갑옷): 긴 얼음 창을 든 창잡이 ───────────── */

/** 얼음 창 한 자루: 길이 방향 = +x, 쥐는 자리(0)에서 뒤로 back, 앞으로 front. 창날은 빛나는 얼음 결정 */
function iceSpear(front: number, back: number, wood: THREE.Material, steel: THREE.Material, ice: THREE.Material): THREE.Group {
  const sp = new THREE.Group();
  const len = front + back;
  sp.add(mesh(new THREE.CylinderGeometry(0.028, 0.032, len, 7).rotateZ(Math.PI / 2), wood, (front - back) / 2, 0, 0));
  for (const x of [-back + 0.05, front - 0.12]) sp.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.08, 7).rotateZ(Math.PI / 2), steel, x, 0, 0));   // 쇠고리
  // 창날: 길고 납작한 얼음 결정 + 양옆 작은 갈고리
  sp.add(lit(new THREE.OctahedronGeometry(1, 0).scale(0.36, 0.085, 0.03), ice, front + 0.3, 0, 0));
  for (const s of [-1, 1]) { const h = lit(new THREE.OctahedronGeometry(1, 0).scale(0.12, 0.03, 0.02), ice, front + 0.02, s * 0.08, 0); h.rotation.z = s * 0.6; sp.add(h); }
  // 창날 아래 털 술 (흰 털)
  sp.add(mesh(new THREE.ConeGeometry(0.06, 0.18, 6).rotateZ(Math.PI / 2), steel, front - 0.04, 0, 0));
  return sp;
}

/** 두 마디 팔다리의 가운데 관절: a→b 사이가 L1·L2 로 굽을 때 bend 쪽으로 튀어나온 자리 */
function joint(a: THREE.Vector3, b: THREE.Vector3, L1: number, L2: number, bend: THREE.Vector3): THREE.Vector3 {
  const ab = b.clone().sub(a); const d = Math.min(ab.length(), L1 + L2 - 0.001);
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const dir = ab.normalize();
  const perp = bend.clone().sub(dir.clone().multiplyScalar(bend.dot(dir))).normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(perp.multiplyScalar(h));
}
/** a 에서 b 까지 둥근 마디(캡슐) */
function capsule(fig: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh {
  const len = Math.max(0.001, a.distanceTo(b));
  const c = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m, 0, 0, 0);
  c.position.copy(a).add(b).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  fig.add(c); return c;
}

/**
 * 케일 (4.78.1 다시 지음): 20~30대 젊은 창잡이. 보레아·스카디·린네아와 같은 하얀 서리 판금 갑옷에 푸른 표시등.
 * 사람 비례(머리 하나가 키의 7분의 1)로, 둥근 갑옷 마디·열린 투구·어깨 위에 낮게 얹은 털 깃·짧은 망토. 손에는 사람 키보다 긴 얼음 창.
 * 자세: 걷기 · 공격 여섯 단계 · 서서 숨쉬기 · 유성락 네 단계(솟구침 → 창끝을 아래로 내리꽂기 → 착지 웅크림 → 일어서기).
 * 앞 = +x, 오른쪽 = -z
 */
function halvarHero(ph: number): THREE.Group {
  const steel = kitMat(new THREE.MeshStandardMaterial({ color: 0xe3e9f0, roughness: 0.3, metalness: 0.4, envMapIntensity: 1.15 }));
  const steel2 = kitMat(new THREE.MeshStandardMaterial({ color: 0xb9c6d4, roughness: 0.38, metalness: 0.5 }));
  const dark = kitMat(new THREE.MeshStandardMaterial({ color: 0x2a3344, roughness: 0.6, metalness: 0.3 }));
  const fur = kitMat(new THREE.MeshStandardMaterial({ color: 0xe4e7ea, roughness: 0.95, metalness: 0, flatShading: true }));
  const leather = kitMat(new THREE.MeshStandardMaterial({ color: 0x3a4352, roughness: 0.75, metalness: 0.15 }));
  const skin = kitMat(new THREE.MeshStandardMaterial({ color: 0xc99d82, roughness: 0.65 }));
  const wood = kitMat(new THREE.MeshStandardMaterial({ color: 0x55627a, roughness: 0.4, metalness: 0.6 }));
  const cloth = kitMat(new THREE.MeshStandardMaterial({ color: 0x8ea9c4, roughness: 0.8, side: THREE.DoubleSide }));
  const ice = edgeMat(0xbfe0ff, 1.6), rune = edgeMat(0x7fb0ff, 2.4), core = glowMat(0x7fb0ff, 2.2);
  const dv = diveStep(ph);
  const atk = dv < 0 && ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, a = S ? 1 - S.rest : 0;
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * Math.PI * 2 : it >= 0 ? it : 0.4;
  const g = new THREE.Group(); const fig = new THREE.Group(); g.add(fig);
  const thrust = S ? (S.sw < 0 ? -0.6 : Math.min(1, S.sw * 1.25)) * a : 0;

  // ── 자세 값: 엉덩이 높이 · 몸 기울기 · 두 발 · 창(쥔 자리·방향) ──
  let hipY = 0.98, lean = 0, twist = 0, shift = 0;
  const feet: THREE.Vector3[] = [];
  let grip: THREE.Vector3, dir: THREE.Vector3, lead: THREE.Vector3 | null = null, slide = 0;
  const shOf = (h: number) => h + 0.66;   // 어깨 높이
  if (dv >= 0) {
    if (dv === 0) {        // 솟구침: 몸을 곧게, 무릎을 당겨 붙이고 창은 세워 가슴에
      hipY = 0.98;
      feet.push(V(0.12, hipY - 0.62, -0.13), V(0.05, hipY - 0.7, 0.13));
      grip = V(0.24, shOf(hipY) - 0.25, -0.12); dir = V(0.05, 1, 0).normalize();
    } else if (dv === 1) { // 내리꽂기: 몸은 서 있고, 두 손으로 창을 거꾸로 쥐어 창끝이 발아래 땅을 향한다
      hipY = 0.98; lean = -0.06;
      feet.push(V(0.18, hipY - 0.6, 0.14), V(-0.12, hipY - 0.92, -0.12));
      grip = V(0.3, shOf(hipY) + 0.12, -0.04); dir = V(0.04, -1, 0).normalize();
    } else if (dv === 2) { // 착지: 창을 앞 땅에 박고 한 무릎을 꿇어 웅크린다
      hipY = 0.5; lean = -0.32;
      feet.push(V(0.32, 0, 0.2), V(-0.46, 0, -0.16));
      grip = V(0.2, shOf(hipY) - 0.02, -0.08); dir = V(0.84, -0.78, 0.04).normalize(); slide = 0.6;
    } else {               // 일어서기
      hipY = 0.8; lean = -0.15;
      feet.push(V(0.2, 0, 0.18), V(-0.24, 0, -0.17));
      grip = V(0.16, shOf(hipY) - 0.05, -0.12); dir = V(0.45, -0.95, 0.04).normalize(); slide = 0.45;
    }
    lead = grip.clone().add(dir.clone().multiplyScalar(0.42));
  } else {
    const bob = walking ? 0.05 * Math.abs(Math.sin(t)) : 0.012 * Math.sin(t);
    hipY = 0.98 + bob - (S ? a * 0.14 * S.lunge : 0);
    lean = (walking ? -0.08 : -0.02) - (S ? (thrust > 0 ? 0.22 * thrust : -0.08 * a) : 0);
    twist = S ? a * (0.25 - thrust * 0.35) : walking ? Math.sin(t) * 0.06 : 0;
    shift = S ? a * S.lunge * 0.35 : 0;
    for (const s of [-1, 1]) {
      const st = walking ? Math.sin(t + (s > 0 ? 0 : Math.PI)) : 0;
      const step = S ? a * (s === 1 ? 0.5 : -0.3) * Math.max(0, S.lunge + 0.2) : 0;
      feet.push(V(st * 0.3 + step, Math.max(0, (walking ? Math.cos(t + (s > 0 ? 0 : Math.PI)) : 0) * 0.12), s * 0.17));
    }
    const shY0 = shOf(hipY);
    if (S) {
      const R = V(0.05 + thrust * 0.55, shY0 - 0.2, -0.2), D = V(1, -0.06, 0.12).normalize();
      grip = V(0.05, shY0 - 0.5, -0.32).lerp(R, a); dir = V(0.15, 1, 0).normalize().lerp(D, a).normalize();
      lead = grip.clone().add(dir.clone().multiplyScalar(0.42)).add(V(0, 0, 0.05));
    } else if (walking) {
      grip = V(0.12 + Math.sin(t) * 0.05, shY0 - 0.42, -0.28); dir = V(0.75, 0.62, 0.05).normalize();
      lead = V(0.2 - Math.sin(t) * 0.12, shY0 - 0.47, 0.28);
    } else {
      grip = V(0.18, shY0 - 0.2 + 0.01 * Math.sin(t), -0.33); dir = V(0.06, 1, 0).normalize();   // 창을 세워 짚는다
      lead = V(0.08, shY0 - 0.52, 0.3);
    }
  }
  fig.rotation.z = lean; fig.rotation.y = twist; fig.position.x = shift;
  const shY = shOf(hipY), chestY = hipY + 0.42;

  // ── 다리: 허벅지(검은 속옷 + 앞쪽 판) · 둥근 무릎 판 · 정강이 갑주 · 털 덧댄 장화 ──
  for (const s of [-1, 1]) {
    const hip = V(0, hipY - 0.04, s * 0.13);
    const foot = feet.find((f) => Math.sign(f.z) === s) ?? V(0, 0, s * 0.17);
    const ankle = foot.clone().add(V(0, 0.1, 0));
    const knee = joint(hip, ankle, 0.47, 0.45, V(1, 0, 0));
    capsule(fig, hip, knee, 0.085, dark);
    capsule(fig, hip.clone().lerp(knee, 0.25).add(V(0.03, 0, 0)), hip.clone().lerp(knee, 0.85).add(V(0.035, 0, 0)), 0.07, steel2);
    fig.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), steel, knee.x + 0.03, knee.y, knee.z));
    capsule(fig, knee, ankle, 0.07, steel);
    fig.add(lit(new THREE.BoxGeometry(0.012, 0.16, 0.03), rune, (knee.x + ankle.x) / 2 + 0.07, (knee.y + ankle.y) / 2, (knee.z + ankle.z) / 2));
    fig.add(mesh(new RoundedBoxGeometry(0.27, 0.11, 0.14, 2, 0.04), leather, foot.x + 0.05, foot.y + 0.055, foot.z));
    fig.add(mesh(new THREE.TorusGeometry(0.075, 0.03, 5, 10).rotateX(Math.PI / 2), fur, ankle.x, ankle.y + 0.04, ankle.z));
  }

  // ── 허리: 앞뒤로 갈라진 판 치마 · 쇠 띠 · 룬 버클 ──
  fig.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 12), dark, 0, hipY + 0.02, 0));
  for (const [x, z, ry] of [[0.17, 0.09, 0.4], [0.17, -0.09, -0.4], [-0.15, 0.1, -0.5], [-0.15, -0.1, 0.5], [0, 0.2, Math.PI / 2], [0, -0.2, Math.PI / 2]] as const) {
    const pl = mesh(new RoundedBoxGeometry(0.05, 0.28, 0.16, 2, 0.02).translate(0, -0.12, 0), x > 0 ? steel2 : leather, x, hipY + 0.04, z);
    pl.rotation.set(0, ry, x > 0 ? -0.12 : x < 0 ? 0.12 : 0); fig.add(pl);
  }
  fig.add(mesh(new THREE.TorusGeometry(0.215, 0.028, 6, 16).rotateX(Math.PI / 2), steel, 0, hipY + 0.11, 0));
  fig.add(lit(new THREE.OctahedronGeometry(0.045, 0).scale(0.6, 1, 1), rune, 0.22, hipY + 0.11, 0));

  // ── 몸통: 허리 마디 → 둥근 흉갑(가슴이 넓고 허리가 좁게) · 가슴 룬 ──
  fig.add(mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.22, 12), dark, 0, hipY + 0.22, 0));
  for (let i = 0; i < 2; i++) fig.add(mesh(new THREE.CylinderGeometry(0.205 + i * 0.012, 0.2 + i * 0.012, 0.06, 12), steel2, 0.005, hipY + 0.17 + i * 0.08, 0));
  fig.add(mesh(new THREE.SphereGeometry(1, 16, 12).scale(0.21, 0.26, 0.28), steel, 0.02, chestY + 0.02, 0));
  fig.add(mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.2, 0.08, 0.27), steel2, -0.01, chestY + 0.17, 0));
  fig.add(lit(new THREE.OctahedronGeometry(1, 0).scale(0.02, 0.1, 0.045), rune, 0.225, chestY + 0.04, 0));
  for (const z of [-0.1, 0.1]) fig.add(lit(new THREE.BoxGeometry(0.02, 0.022, 0.06), rune, 0.205, chestY + 0.16, z));

  // ── 망토: 등 뒤 짧은 연청색 천 (걸으면 뒤로 날리고, 내리꽂을 땐 위로 펄럭인다) ──
  const cape = new THREE.Group(); cape.position.set(-0.2, shY - 0.04, 0);
  cape.add(mesh(new THREE.BoxGeometry(0.03, 0.66, 0.44).translate(0, -0.33, 0), cloth));
  cape.add(lit(new THREE.BoxGeometry(0.035, 0.022, 0.45).translate(0, -0.65, 0), rune));
  cape.rotation.z = dv === 1 ? -2.4 : dv === 0 ? -0.15 : dv >= 2 ? -0.5 : -0.08 - (walking ? 0.3 + 0.08 * Math.sin(t * 2) : 0.03 * Math.sin(t)) - (S ? a * 0.25 * Math.max(0, thrust) : 0);
  fig.add(cape);

  // ── 어깨: 두 겹 둥근 견갑 · 그 위로 낮게 얹은 털 깃 ──
  for (const s of [-1, 1]) {
    fig.add(mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.12, 0.095, 0.11), steel, -0.01, shY - 0.02, s * 0.26));
    fig.add(mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.13, 0.05, 0.12), steel2, -0.01, shY - 0.08, s * 0.28));
    fig.add(lit(new THREE.BoxGeometry(0.03, 0.015, 0.08), rune, 0.12, shY - 0.04, s * 0.29));
  }
  fig.add(mesh(new THREE.TorusGeometry(0.17, 0.055, 6, 14).rotateX(Math.PI / 2).scale(0.9, 1, 1.25), fur, -0.03, shY + 0.01, 0));

  // ── 머리: 목 → 얼굴(턱·코) → 열린 투구(정수리·뒤통수·볼 가리개·볏) · 이마에 얼음빛 바이저 ──
  const head = V(0.035, shY + 0.25, 0);
  fig.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10), skin, 0.02, shY + 0.1, 0));
  fig.add(mesh(new THREE.SphereGeometry(1, 16, 12).scale(0.11, 0.13, 0.1), skin, head.x, head.y, head.z));
  fig.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.06, 0.05, 0.075), skin, head.x + 0.03, head.y - 0.085, 0));   // 턱
  fig.add(mesh(new THREE.ConeGeometry(0.018, 0.05, 6).rotateZ(-Math.PI / 2), skin, head.x + 0.115, head.y - 0.01, 0));   // 코
  for (const z of [-0.04, 0.04]) fig.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), dark, head.x + 0.098, head.y + 0.02, z));   // 눈
  const helm = mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.128, 0.13, 0.118), steel, head.x - 0.012, head.y + 0.02, head.z);
  fig.add(helm);
  fig.add(mesh(new THREE.SphereGeometry(1, 12, 8, Math.PI * 0.5, Math.PI, Math.PI * 0.45, Math.PI * 0.35).scale(0.13, 0.13, 0.12), steel2, head.x - 0.015, head.y + 0.01, 0));   // 뒤통수 가리개
  for (const z of [-1, 1]) {
    const ch = mesh(new RoundedBoxGeometry(0.08, 0.12, 0.022, 2, 0.008), steel2, head.x + 0.03, head.y - 0.04, z * 0.105);
    ch.rotation.y = z * 0.25; fig.add(ch);   // 볼 가리개
  }
  fig.add(lit(new THREE.BoxGeometry(0.2, 0.05, 0.014).translate(0, 0.02, 0), ice, head.x - 0.02, head.y + 0.13, 0));   // 볏 (얼음 지느러미)
  fig.add(lit(new THREE.TorusGeometry(0.122, 0.013, 4, 18, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2), ice, head.x + 0.005, head.y + 0.06, head.z));   // 바이저

  // ── 팔: 어깨 → 팔꿈치 → 손. 오른손(-z)이 창 뒤쪽, 왼손(+z)이 앞쪽 ──
  const hands: Array<[number, THREE.Vector3]> = [[-1, grip], [1, lead ?? grip.clone().add(dir.clone().multiplyScalar(0.42))]];
  for (const [s, hand] of hands) {
    const sh = V(-0.02, shY - 0.05, s * 0.27);
    const el = joint(sh, hand, 0.31, 0.3, V(-0.6, -0.4, s * 0.6));
    capsule(fig, sh, el, 0.06, dark);
    capsule(fig, sh.clone().lerp(el, 0.15), sh.clone().lerp(el, 0.6), 0.065, steel2);   // 위팔 판
    fig.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), steel, el.x, el.y, el.z));
    capsule(fig, el, hand, 0.052, leather);
    capsule(fig, el.clone().lerp(hand, 0.3), el.clone().lerp(hand, 0.85), 0.06, steel);   // 팔 보호대
    fig.add(mesh(new THREE.SphereGeometry(0.058, 8, 6), leather, hand.x, hand.y, hand.z));
  }
  const spear = iceSpear(1.75, 0.75, wood, steel, ice);
  spear.position.copy(grip).sub(dir.clone().multiplyScalar(slide));   // 착지 땐 창날 가까이 쥔다
  spear.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
  fig.add(spear);
  // 찌르는 순간: 창끝 앞으로 서리 꼬리
  if (S && S.arc > 0 && thrust > 0) {
    const tip = grip.clone().add(dir.clone().multiplyScalar(2.05));
    const trail = lit(new THREE.ConeGeometry(0.05 + 0.08 * S.arc, 0.9 * S.arc + 0.2, 6).rotateZ(Math.PI / 2), ice, 0, 0, 0);
    trail.position.copy(tip.clone().sub(dir.clone().multiplyScalar(0.45 * S.arc + 0.1)));
    trail.quaternion.setFromUnitVectors(V(-1, 0, 0), dir); fig.add(trail);
    fig.add(lit(new THREE.TorusGeometry(0.16 + 0.12 * S.arc, 0.015, 3, 16).rotateY(Math.PI / 2), rune, tip.x, tip.y, tip.z));
  }
  // 내리꽂을 때: 창끝 아래로 서리 꼬리 · 착지 순간 창이 박힌 자리에 얼음 고리
  if (dv === 1) {
    const tip = grip.clone().add(dir.clone().multiplyScalar(2.05));
    const trail = lit(new THREE.ConeGeometry(0.11, 1.1, 6), ice, tip.x, tip.y + 0.7, tip.z); fig.add(trail);
  }
  if (dv === 2) {
    // 창이 땅에 닿는 자리(몸 기울기까지 셈한 바깥 좌표)에 얼음 고리
    const gp = grip.clone().applyEuler(fig.rotation).add(fig.position), gd = dir.clone().applyEuler(fig.rotation);
    const hit = gp.add(gd.multiplyScalar(gp.y / Math.max(0.2, -gd.y)));
    g.add(lit(new THREE.TorusGeometry(0.28, 0.02, 3, 18).rotateX(Math.PI / 2), rune, hit.x, 0.06, hit.z));
  }
  // 땅: 얼음 고리 (영웅 표시)
  if (dv < 0 || dv >= 2) g.add(lit(new THREE.RingGeometry(0.55, 0.68, 8).rotateX(-Math.PI / 2), core, 0, 0.04, 0));
  return g;
}

/* ───────────── 테레스 (심층, 5.14): 눈먼 굴 사냥꾼. 잿빛 맨머리, 한쪽 눈을 가린 천, 뼈 목걸이, 갑각 어깨 덮개, 긴 뼈 작살 ───────────── */

/** 뼈 작살 한 자루: 길이 방향 = +x, 쥐는 자리(0)에서 뒤로 back, 앞으로 front. 미늘 달린 촉, 뒤끝에 감은 밧줄 */
function boneHarpoon(front: number, back: number, bone: THREE.Material, cord: THREE.Material, glow: THREE.Material): THREE.Group {
  const hp = new THREE.Group();
  const len = front + back;
  hp.add(mesh(new THREE.CylinderGeometry(0.024, 0.03, len, 7).rotateZ(Math.PI / 2), bone, (front - back) / 2, 0, 0));
  // 뼈 마디 (자루를 이은 자리)
  for (const x of [-back + 0.25, 0.35, front - 0.45]) hp.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.05, 0.04, 0.04), bone, x, 0, 0));
  // 촉: 길쭉한 뼈 날 + 뒤로 젖힌 미늘 둘
  hp.add(mesh(new THREE.ConeGeometry(0.05, 0.36, 5).rotateZ(-Math.PI / 2), bone, front + 0.18, 0, 0));
  for (const s of [-1, 1]) {
    const b = mesh(new THREE.ConeGeometry(0.018, 0.16, 4).rotateZ(-Math.PI / 2), bone, front + 0.04, s * 0.05, 0);
    b.rotation.z = Math.PI + s * 0.55; hp.add(b);
  }
  hp.add(lit(new THREE.SphereGeometry(0.03, 6, 4), glow, front + 0.02, 0, 0));
  // 촉 밑 가죽 끈 · 뒤끝에 감은 밧줄 타래
  hp.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 7).rotateZ(Math.PI / 2), cord, front - 0.05, 0, 0));
  hp.add(mesh(new THREE.TorusGeometry(0.07, 0.022, 5, 12).rotateY(Math.PI / 2), cord, -back + 0.08, 0, 0));
  hp.add(mesh(new THREE.TorusGeometry(0.06, 0.02, 5, 12).rotateY(Math.PI / 2), cord, -back + 0.14, 0, 0));
  return hp;
}

/**
 * 테레스 (5.14): 쉰 살 남짓한 눈먼 심층족 사냥꾼. 사람 몸에 털 없는 잿빛 머리(이마 위로 뼈 혹이 줄지어 솟음),
 * 한쪽 눈을 가로지른 검은 천, 가린 천 아래로 보이는 다른 눈은 흰빛. 목에 뼈·이빨 목걸이, 어깨엔 겹친 갑각 덮개.
 * 평소에는 긴 뼈 작살을 오른 어깨 위로 비스듬히 메고 걷는다. 공격: 작살을 머리 뒤로 들어 올렸다가 앞으로 내던지듯 내지른다.
 * 서 있을 때는 고개를 이리저리 기울이며 땅 소리를 듣는다.
 * 앞 = +x, 오른쪽 = -z
 */
function teresHero(ph: number): THREE.Group {
  const skin = kitMat(new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: 0.8, metalness: 0.02, flatShading: true }));
  const skin2 = kitMat(new THREE.MeshStandardMaterial({ color: 0x7d7a72, roughness: 0.85, metalness: 0, flatShading: true }));
  const leather = kitMat(new THREE.MeshStandardMaterial({ color: 0x6a5846, roughness: 0.85, metalness: 0.02 }));
  const wrap = kitMat(new THREE.MeshStandardMaterial({ color: 0x86765f, roughness: 0.9, metalness: 0 }));
  const cloth = kitMat(new THREE.MeshStandardMaterial({ color: 0x24211d, roughness: 1, metalness: 0 }));
  const shell = kitMat(chitin(0x4c463f));
  const bone = boneMat(0xd8ccae);
  const eye = edgeMat(0xe8f4f2, 2.6), echo = edgeMat(0x8fe0cf, 1.8), core = glowMat(0x8fe0cf, 1.8);
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, a = S ? 1 - S.rest : 0;
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * Math.PI * 2 : it >= 0 ? it : 0.4;
  const g = new THREE.Group(); const fig = new THREE.Group(); g.add(fig);
  // 던지기: 감을 때 -1(머리 뒤로), 내지르며 +1
  const fling = S ? (S.sw < 0 ? -1 : Math.min(1, S.sw * 1.25)) * a : 0;

  // ── 자세 값: 조금 굽은 등 · 두 발 · 작살(쥔 자리·방향) ──
  const bob = walking ? 0.045 * Math.abs(Math.sin(t)) : 0.01 * Math.sin(t);
  const hipY = 0.95 + bob - (S ? a * 0.1 * S.lunge : 0);
  const lean = (walking ? -0.12 : -0.08) - (S ? (fling > 0 ? 0.25 * fling : -0.1 * a) : 0);
  const twist = S ? a * (fling < 0 ? 0.35 : 0.35 - fling * 0.6) : walking ? Math.sin(t) * 0.05 : 0;
  fig.rotation.z = lean; fig.rotation.y = twist; fig.position.x = S ? a * S.lunge * 0.25 : 0;
  const shY = hipY + 0.64, chestY = hipY + 0.4;
  const feet: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const st = walking ? Math.sin(t + (s > 0 ? 0 : Math.PI)) : 0;
    const step = S ? a * (s === 1 ? 0.45 : -0.28) * Math.max(0, S.lunge + 0.2) : 0;
    feet.push(V(st * 0.3 + step, Math.max(0, (walking ? Math.cos(t + (s > 0 ? 0 : Math.PI)) : 0) * 0.12), s * 0.16));
  }
  let grip: THREE.Vector3, dir: THREE.Vector3, lead: THREE.Vector3;
  if (S) {
    // 감기: 오른손을 머리 뒤 위로 · 작살촉은 앞 위를 향한다 → 내지르기: 손이 앞으로 뻗고 촉은 앞 조금 아래
    const back = V(-0.32, shY + 0.32, -0.24), fwd = V(0.5, shY + 0.02, -0.12);
    grip = fling < 0 ? V(0.05, shY - 0.15, -0.3).lerp(back, -fling) : back.clone().lerp(fwd, fling);
    dir = (fling < 0 ? V(0.7, 0.55, 0.05) : V(1, 0.3 - 0.45 * fling, 0.05)).normalize();
    lead = fling < 0 ? V(0.35, shY - 0.05, 0.3) : V(0.3 + 0.2 * fling, shY - 0.25, 0.25);   // 왼손은 앞으로 뻗어 겨눈다
  } else {
    // 메고 걷기: 오른손이 어깨 앞에서 자루를 쥐고, 작살은 어깨 위로 뒤를 향해 비스듬히 (촉이 뒤 위)
    grip = V(0.1 + (walking ? Math.sin(t) * 0.03 : 0), shY + 0.02, -0.24);
    dir = V(-0.75, 0.62, 0.02).normalize();
    lead = walking ? V(0.15 - Math.sin(t) * 0.18, shY - 0.55, 0.27) : V(0.05, shY - 0.55, 0.27);
  }

  // ── 다리: 가죽 바지 · 무릎 감개 · 천으로 감은 정강이 · 맨발 같은 가죽 신 ──
  for (const s of [-1, 1]) {
    const hip = V(0, hipY - 0.04, s * 0.12);
    const foot = feet.find((f) => Math.sign(f.z) === s) ?? V(0, 0, s * 0.16);
    const ankle = foot.clone().add(V(0, 0.09, 0));
    const knee = joint(hip, ankle, 0.46, 0.44, V(1, 0, 0));
    capsule(fig, hip, knee, 0.08, leather);
    fig.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), wrap, knee.x + 0.02, knee.y, knee.z));
    capsule(fig, knee, ankle, 0.062, wrap);
    for (let i = 1; i < 4; i++) fig.add(mesh(new THREE.TorusGeometry(0.066, 0.012, 4, 10).rotateX(Math.PI / 2), leather, knee.x + (ankle.x - knee.x) * i / 4, knee.y + (ankle.y - knee.y) * i / 4, knee.z + (ankle.z - knee.z) * i / 4));
    fig.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.14, 0.055, 0.07), leather, foot.x + 0.05, foot.y + 0.05, foot.z));
  }

  // ── 허리·몸통: 가죽 허리띠와 늘어진 가죽 자락, 마른 몸에 걸친 거친 윗옷 ──
  fig.add(mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 10), leather, 0, hipY + 0.02, 0));
  for (const [x, z, ry] of [[0.15, 0.06, 0.3], [0.15, -0.06, -0.3], [-0.14, 0, 0], [0, 0.17, Math.PI / 2], [0, -0.17, Math.PI / 2]] as const) {
    const pl = mesh(new THREE.BoxGeometry(0.03, 0.34, 0.15).translate(0, -0.15, 0), x < 0 ? wrap : leather, x, hipY + 0.03, z);
    pl.rotation.set(0, ry, x > 0 ? -0.1 - (walking ? 0.1 * Math.max(0, Math.sin(t)) : 0) : x < 0 ? 0.12 : 0); fig.add(pl);
  }
  fig.add(mesh(new THREE.TorusGeometry(0.195, 0.025, 5, 14).rotateX(Math.PI / 2), wrap, 0, hipY + 0.1, 0));
  fig.add(mesh(new THREE.TorusGeometry(0.08, 0.025, 5, 10).rotateY(Math.PI / 2).rotateX(0.3), wrap, 0.02, hipY + 0.06, 0.2));   // 허리에 감아 둔 밧줄
  fig.add(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.24, 10), leather, 0, hipY + 0.22, 0));
  fig.add(mesh(new THREE.SphereGeometry(1, 12, 10).scale(0.19, 0.25, 0.25), wrap, 0.01, chestY, 0));
  // 드러난 가슴팍 살갗과 목
  fig.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.06, 0.09, 0.12), skin, 0.15, chestY + 0.12, 0));
  fig.add(mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.15, 9), skin, 0.03, shY + 0.08, 0));

  // ── 목걸이: 목 둘레에 뼈 구슬, 가슴 위로 늘어진 이빨·발톱 ──
  for (let i = 0; i < 11; i++) {
    const q = (i / 10 - 0.5) * 2.2;
    const x = 0.04 + Math.cos(q) * 0.13, z = Math.sin(q) * 0.15, y = shY - 0.03 - Math.cos(q) * 0.07;
    fig.add(mesh(new THREE.SphereGeometry(0.018, 5, 4), bone, x, y, z));
    if (i % 2 === 0) { const c = mesh(new THREE.ConeGeometry(0.016, 0.075 + (i === 4 || i === 6 ? 0.03 : 0), 4), bone, x + 0.01, y - 0.05, z); c.rotation.z = Math.PI + 0.15; fig.add(c); }
  }

  // ── 어깨: 겹친 갑각 덮개 (어깨에서 위팔까지 세 겹, 가슴 위로 한 장) ──
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const pl = mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.14 - i * 0.015, 0.06, 0.13 - i * 0.012), shell, -0.01 - i * 0.01, shY + 0.02 - i * 0.07, s * (0.2 + i * 0.05));
    pl.rotation.x = s * (0.35 + i * 0.15); fig.add(pl);
  }
  fig.add(mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.2, 0.06, 0.26), shell, -0.04, shY + 0.03, 0));
  for (const s of [-1, 1]) fig.add(lit(new THREE.BoxGeometry(0.06, 0.008, 0.008), echo, 0.05, shY + 0.06, s * 0.16));

  // ── 머리: 고개 갸웃(서 있을 때 땅 소리를 듣는다). 털 없는 잿빛 머리, 이마 위로 줄지은 뼈 혹, 한 눈을 가린 천 ──
  const tilt = it >= 0 ? Math.sin(it) * 0.4 : S ? -0.1 * a : 0;
  const nod = it >= 0 ? 0.12 + Math.sin(it * 2) * 0.05 : walking ? 0.05 : 0;
  const head = new THREE.Group(); head.position.set(0.05, shY + 0.25, 0); head.rotation.set(tilt, 0, -nod); head.scale.setScalar(1.12); fig.add(head);
  head.add(mesh(new THREE.SphereGeometry(1, 14, 12).scale(0.115, 0.14, 0.1), skin, 0, 0, 0));
  head.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.07, 0.06, 0.075), skin, 0.035, -0.09, 0));   // 턱
  head.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.03, 0.035, 0.035), skin2, 0.11, -0.02, 0));   // 납작한 코
  head.add(mesh(new THREE.BoxGeometry(0.02, 0.012, 0.06), skin2, 0.1, -0.075, 0));   // 다문 입
  // 머리 위 골: 가운데와 양옆 세 줄의 낮은 등성이 + 그 위의 뼈 혹
  for (const z of [-0.045, 0, 0.045]) {
    head.add(mesh(new THREE.TorusGeometry(0.118, 0.012, 4, 14, Math.PI * 0.95).rotateY(0).rotateZ(-0.05), skin2, -0.01, 0.0, z));
    for (let k = 0; k < 6; k++) {
      const q = 0.35 + k * 0.42;
      head.add(mesh(new THREE.SphereGeometry(0.014 + (z === 0 ? 0.004 : 0), 5, 4), bone, Math.cos(q) * 0.125 - 0.01, Math.sin(q) * 0.135, z));
    }
  }
  // 눈가림 천: 이마 아래를 비스듬히 두른 검은 천 (오른눈을 덮는다), 뒤로 늘어진 끈
  const band = mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.05, 16, 1, true), cloth, 0.0, 0.025, 0);
  band.rotation.x = -0.22; head.add(band);
  head.add(mesh(new THREE.BoxGeometry(0.015, 0.12, 0.03).translate(0, -0.06, 0), cloth, -0.115, 0.0, -0.02));
  head.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.025, 0.03, 0.03), cloth, 0.105, 0.04, -0.045));   // 천 아래 불룩한 눈자리
  // 드러난 왼눈: 흰빛 (보지 못하는 눈)
  head.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.016, 0.018, 0.022), eye, 0.1, 0.01, 0.045));
  head.add(lit(new THREE.BoxGeometry(0.008, 0.06, 0.008), echo, 0.07, 0.07, 0.07));   // 관자놀이의 울림빛 줄

  // ── 팔: 오른팔(-z)이 작살을 쥔다, 왼팔(+z)은 앞으로 겨누거나 늘어뜨린다. 마른 잿빛 팔에 가죽 팔목 감개 ──
  const hands: Array<[number, THREE.Vector3]> = [[-1, grip], [1, lead]];
  for (const [s, hand] of hands) {
    const sh = V(-0.02, shY - 0.04, s * 0.25);
    const el = joint(sh, hand, 0.3, 0.29, V(-0.5, -0.5, s * 0.6));
    capsule(fig, sh, el, 0.05, skin);
    capsule(fig, el, hand, 0.044, skin);
    capsule(fig, el.clone().lerp(hand, 0.45), el.clone().lerp(hand, 0.85), 0.05, wrap);
    fig.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), skin2, hand.x, hand.y, hand.z));
  }
  const hp = boneHarpoon(1.35, 0.85, bone, wrap, echo);
  hp.position.copy(grip); hp.quaternion.setFromUnitVectors(V(1, 0, 0), dir); fig.add(hp);
  // 내지르는 순간: 작살촉 앞으로 울림빛 꼬리
  if (S && S.arc > 0 && fling > 0) {
    const tip = grip.clone().add(dir.clone().multiplyScalar(1.55));
    const trail = lit(new THREE.ConeGeometry(0.04 + 0.06 * S.arc, 0.8 * S.arc + 0.2, 6).rotateZ(Math.PI / 2), echo, 0, 0, 0);
    trail.position.copy(tip.clone().sub(dir.clone().multiplyScalar(0.4 * S.arc + 0.1)));
    trail.quaternion.setFromUnitVectors(V(-1, 0, 0), dir); fig.add(trail);
    fig.add(lit(new THREE.TorusGeometry(0.12 + 0.1 * S.arc, 0.012, 3, 14).rotateY(Math.PI / 2), echo, tip.x, tip.y, tip.z));
  }
  // 땅: 울림 고리 (영웅 표시)
  g.add(lit(new THREE.RingGeometry(0.55, 0.68, 10).rotateX(-Math.PI / 2), core, 0, 0.04, 0));
  return g;
}

/** 칼날 조각: 이온이 벤 공간의 틈에서 떨어져 나온 얇은 단면. 가운데 허공 틈 + 휘어진 칼날 셋 */
function ionShard(ph: number): THREE.Group {
  const P = phaseSet(0x161b28);
  const g = new THREE.Group(); const y = hoverY(ph, 0.9);
  const t = ph >= 0 ? ph * TAU : 0;
  // 가운데: 세로로 갈라진 허공 틈 (얇은 판) + 솔기
  g.add(mesh(new THREE.OctahedronGeometry(0.2, 0).scale(0.6, 1.5, 0.12), P.hole, 0, y, 0));
  g.add(lit(new THREE.OctahedronGeometry(0.2, 0).scale(0.7, 1.65, 0.06), P.seam, -0.01, y, 0));
  stars(g, P.star, 0, y, 0, 0.06, 2, 0.3);
  const main = phaseBlade(0.8, 0.24, P.seam, P.body); main.position.set(0.08, y - 0.04, 0); main.rotation.z = -0.08; g.add(main);
  const ghost = phaseBlade(0.8, 0.24, echoMat(0.2), echoMat(0.12)); ghost.position.set(0.02, y + 0.02, 0.1); ghost.rotation.z = -0.08; ghost.traverse((o) => { o.castShadow = false; }); g.add(ghost);
  for (const s of [-1, 1]) {
    const b = phaseBlade(0.48, 0.16, P.seam, P.body); b.position.set(-0.08, y + 0.1, s * 0.12); b.rotation.set(0, Math.PI + s * 0.7, -0.85 - 0.1 * Math.sin(t)); g.add(b);
  }
  return g;
}

/** 잔상 분신 (4.69): 이온과 같은 모습의 반투명 그림자 */
function ionShade(ph: number): THREE.Group {
  const g = ionHero(ph); g.scale.setScalar(0.85);
  const ghost = new Map<THREE.Material, THREE.Material>();
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m || Array.isArray(m)) return;
    let c = ghost.get(m);
    if (!c) { c = m.clone(); c.transparent = true; c.opacity = 0.45; c.depthWrite = false; ghost.set(m, c); }
    (o as THREE.Mesh).material = c;
  });
  return g;
}

/** 굴절 바늘: 얇은 단면 셋이 삼각으로 모여 앞으로 기울고, 끝에서 벤 틈(작은 고리)에 빛을 모은다 */
function ionNeedle(ph: number): THREE.Group {
  const P = phaseSet(0x171d2b), core = glowMat(0xbff6ff, 2.8);
  const g = new THREE.Group(); const y = hoverY(ph, 1.0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const c = cutPlane(1.25, 0.22, P); c.position.set(Math.cos(a) * 0.16 - 0.2, y - 0.25, Math.sin(a) * 0.16);
    c.rotation.order = 'ZYX'; c.rotation.set(a, 0, 0.95); g.add(c);
  }
  const tip = new THREE.Group(); tip.position.set(0.42, y + 0.62, 0); g.add(tip);
  tip.add(lit(new THREE.TorusGeometry(0.15, 0.022, 3, 18).rotateY(Math.PI / 2), P.seam));
  tip.add(mesh(new THREE.CircleGeometry(0.13, 14).rotateY(Math.PI / 2), voidMat(THREE.DoubleSide), 0, 0, 0));
  tip.add(lit(new THREE.OctahedronGeometry(0.07, 0), core));
  const lance = phaseBlade(0.95, 0.07, P.seam, P.body); lance.position.set(0.5, y + 0.6, 0); lance.rotation.z = -0.4; g.add(lance);
  const ghost = cutPlane(1.25, 0.22, { ...P, body: echoMat(0.14), seam: echoMat(0.2) }); ghost.position.set(-0.2, y - 0.2, 0.26); ghost.rotation.z = 0.95; ghost.traverse((o) => { o.castShadow = false; }); g.add(ghost);
  return g;
}

/** 결 수호체: 두꺼운 검은 판 여섯이 방패처럼 둘러서고(판마다 위아래로 썰려 어긋남), 가운데 별빛 허공, 앞에 넓은 칼날 */
function ionWarden(ph: number): THREE.Group {
  const P = phaseSet(0x161b28), core = glowMat(0xbff6ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 1.2);
  g.add(mesh(new THREE.IcosahedronGeometry(0.32, 1), P.hole, 0, y, 0));
  stars(g, P.star, 0, y, 0, 0.33, 6, 0.2);
  g.add(lit(new THREE.TorusGeometry(0.4, 0.025, 3, 24), P.seam, 0, y, 0));
  g.add(lit(new THREE.OctahedronGeometry(0.08, 0), core, 0, y, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const o = new THREE.Group(); o.position.set(Math.cos(a) * 0.6, y, Math.sin(a) * 0.6); o.rotation.set(0, -a, 0.2); g.add(o);
    o.add(mesh(new THREE.BoxGeometry(0.18, 0.46, 0.6), P.body, 0, 0.27, 0.03 * (i % 2 ? 1 : -1)));
    o.add(mesh(new THREE.BoxGeometry(0.18, 0.46, 0.6), P.body, 0.02, -0.27, -0.03 * (i % 2 ? 1 : -1)));
    o.add(lit(new THREE.BoxGeometry(0.2, 0.03, 0.62), P.seam, 0.01, 0, 0));
  }
  g.add(lit(new THREE.CylinderGeometry(0.88, 0.88, 1.1, 6), echoMat(0.1), 0.05, y, 0.22));
  const front = phaseBlade(1.2, 0.36, P.seam, P.body); front.position.set(0.7, y - 0.15, 0); front.rotation.z = -0.15; g.add(front);
  for (const s of [-1, 1]) foldPlate(g, P, 0.14, -0.1, y + 0.85, s * 0.3, s * 0.4, 0.2);
  return g;
}

/* ───────────── 녹스 (태양족): 흑요석 몸체, 가려진 해의 금빛 테두리 ───────────── */

// 3.42: 새까만 덩어리로만 보이던 것 → 조금 밝힌 각진 흑요석(면마다 반사가 다르다)
const noxStone = (hex = 0x5a4e6e) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.2, metalness: 0.2, emissive: 0x2a1630, emissiveIntensity: 0.45, envMapIntensity: 1.5, flatShading: true }));
/** 잔향 쪽 검은 쇠붙이(자루·멍에 등) — 예전 흑요석 그대로 */
const obsidian = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.6 }));
/** 깎은 돌덩이 모양 (각진 구) */
const gem = (sx: number, sy: number, sz: number, d = 1) => new THREE.IcosahedronGeometry(1, d).scale(sx, sy, sz);
/** 흑요석 몸에 금빛 갈라진 틈 n 줄 */
function cracks(g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.2 + 0.4;
    const o = lit(new THREE.BoxGeometry(0.03, r * 0.9, 0.03), m, x + Math.cos(a) * r * 0.98, y, z + Math.sin(a) * r * 0.98);
    o.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5); g.add(o);
  }
}

/** 그림자 구슬: 검은 구슬 + 둘레를 도는 얇은 금빛 고리(코로나) */
function noxOrb(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.0);
  const rim = glowMat(0xffb04a, 2.8);
  g.add(mesh(gem(0.5, 0.5, 0.5), noxStone(), 0, y, 0));
  cracks(g, rim, 0, y, 0, 0.5, 3);
  g.add(lit(new THREE.TorusGeometry(0.58, 0.03, 4, 32).rotateX(Math.PI / 2 - 0.3), rim, 0, y, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(lit(new THREE.ConeGeometry(0.03, 0.2, 3).rotateZ(-Math.PI / 2).rotateY(-a), rim, Math.cos(a) * 0.68, y, Math.sin(a) * 0.68)); }
  return g;
}

/**
 * 차단벽: 떠 있는 넓고 높은 검은 돌 방벽. 가로로 휜 두꺼운 판(깎은 모서리), 돌 테, 판을 세 단으로 가르는 금빛 틈,
 * 가운데 가려진 해(검은 원반 + 금빛 코로나 고리), 판 뒤의 작은 몸통.
 */
function noxWall(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const body = noxStone(), plate = noxStone(0x4a3e58), rimS = noxStone(0x352b40), rim = glowMat(0xffb04a, 2.4);
  const S = new THREE.Group(); S.position.set(0.08, y, 0); g.add(S);
  const W = 1.2;
  const f: ShieldForm = {
    v0: 0, v1: 2.0, thick: 0.16, rows: 10, cols: 8,
    hw: (v) => v > 1.6 ? W - (v - 1.6) * 0.9 : v < 0.25 ? W - (0.25 - v) * 0.8 : W,
    bulge: (u, v) => 0.36 * (1 - (u / W) ** 2) + 0.04 * (1 - ((v - 1) / 1) ** 2),
  };
  S.add(mesh(shieldBody(f, 0.05), plate));
  S.add(mesh(shieldRim(f, 0.09, 0.05, 0.02), rimS));
  // 세 단으로 가르는 금빛 틈 (가로로 휜 면을 따라)
  for (const v of [0.66, 1.34]) { const line: Array<[number, number]> = []; for (let k = 0; k <= 10; k++) line.push([-W + 0.1 + (2 * W - 0.2) * k / 10, v]); S.add(lit(frontRib(f, line, 0.035, 0.012), rim)); }
  // 돌 쌓기처럼 어긋난 세로 틈 (위 단 둘, 아래 단 하나)
  for (const [u, a, b] of [[-0.5, 1.36, 1.9], [0.5, 1.36, 1.9], [0, 0.1, 0.64]] as const) S.add(lit(frontRib(f, [[u, a], [u, b]], 0.03, 0.01), rim));
  // 위 가장자리의 돌 뿔 셋
  for (const u of [-0.55, 0, 0.55]) { const o = mesh(new THREE.ConeGeometry(0.09, u === 0 ? 0.42 : 0.28, 5), rimS); o.position.copy(frontPoint(f, u, f.hw(2) > Math.abs(u) ? 1.98 : 1.9, -0.08)).add(V(0, u === 0 ? 0.2 : 0.13, 0)); S.add(o); }
  // 가려진 해: 검은 원반 + 금빛 코로나 고리 + 짧은 빛살
  S.add(onFront(f, mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.06, 20).rotateZ(Math.PI / 2), body), 0, 1.0, 0.02));
  S.add(onFront(f, lit(new THREE.TorusGeometry(0.34, 0.025, 6, 32).rotateY(Math.PI / 2), rim), 0, 1.0, 0.04));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    S.add(onFront(f, lit(new THREE.ConeGeometry(0.025, 0.14, 4).translate(0, 0.43, 0).rotateX(-a), rim), 0, 1.0, 0.03));
  }
  g.add(mesh(gem(0.45, 0.42, 0.5, 0), body, -0.55, y + 0.6, 0));
  g.add(lit(new THREE.SphereGeometry(0.15, 10, 8), rim, -0.6, y + 1.0, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.2, 8), body, -0.6, 0.1, 0));
  return g;
}

/** 코로나 포: 세 다리 위 검은 원반, 원반 테두리에 빛이 모인다 */
function noxCorona(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.4);
  const body = noxStone(), rim = glowMat(0xffb04a, 2.6);
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.5, 0.25, 20).rotateZ(-0.6), body, 0.1, y + 0.5, 0));
  g.add(lit(new THREE.TorusGeometry(0.9, 0.05, 4, 28).rotateY(Math.PI / 2).rotateZ(-0.6), rim, 0.17, y + 0.6, 0));
  g.add(lit(new THREE.SphereGeometry(0.16, 10, 8), rim, 0.45, y + 0.9, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; limb(g, V(0, y + 0.2, 0), V(Math.cos(a) * 0.9, 0.05, Math.sin(a) * 0.9), 0.07, 0.04, body, 5); }
  g.add(mesh(gem(0.35, 0.3, 0.35), body, 0, y + 0.15, 0));
  return g;
}

/** 본그림자 거신: 묵직한 몸체, 등에 거대한 원형 차광판(가려진 해), 테두리에 코로나 */
function noxUmbra(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.8);
  const body = noxStone(), plate = noxStone(0x3a3046), rim = glowMat(0xffb04a, 2.8);
  g.add(mesh(gem(1.25, 0.6, 0.85), body, 0, y + 0.55, 0));
  g.add(mesh(gem(0.5, 0.38, 0.5, 0), body, 1.2, y + 0.7, 0));
  cracks(g, rim, 0, y + 0.55, 0, 0.85, 5);
  g.add(lit(new THREE.BoxGeometry(0.1, 0.12, 0.6), rim, 1.62, y + 0.75, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.12, 32).rotateZ(Math.PI / 2 - 0.35), plate, -0.6, y + 2.2, 0));
  g.add(lit(new THREE.TorusGeometry(1.72, 0.07, 4, 40).rotateY(Math.PI / 2).rotateZ(-0.35), rim, -0.6, y + 2.2, 0));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = V(0, Math.sin(a) * 1.95, Math.cos(a) * 1.95).applyAxisAngle(V(0, 0, 1), -0.35);
    g.add(lit(new THREE.ConeGeometry(0.05, 0.3, 3), rim, -0.6 + p.x, y + 2.2 + p.y, p.z));
  }
  limb(g, V(-0.3, y + 0.9, 0), V(-0.6, y + 2.0, 0), 0.15, 0.12, body, 6);
  for (const s2 of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(2.4, 0.35, 0.4), body, 0, 0.25, s2 * 0.85));
  return g;
}

/* ───────────── 에코 (망령): 흐릿한 청록 천, 두건 속 빛나는 눈 ───────────── */

const ghost = (hex = 0x5e8a84) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.5, roughness: 0.9, metalness: 0, flatShading: true, side: THREE.DoubleSide }));

/** 두건 쓴 넋: 아래로 갈수록 가늘어져 꼬리로 흩어지는 옷자락 */
function hooded(g: THREE.Group, y: number, h: number, w: number, cloth: THREE.Material, eye: THREE.Material): void {
  // 옷자락: 어깨에서 넓게 퍼졌다가 아래에서 가늘게 흩어지는 꼬리 (가장자리는 해져서 들쭉날쭉)
  const prof = [[0.06, -0.3], [0.3, -0.05], [0.7, 0.18], [0.85, 0.4], [0.8, 0.56], [0.5, 0.66], [0.2, 0.7]]
    .map(([r, yy]) => new THREE.Vector2(r * w, yy * h));
  const robe = new THREE.LatheGeometry(prof, 9);
  const pos = robe.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    if (py < h * 0.3) { const a2 = Math.atan2(pos.getZ(i), pos.getX(i)); pos.setY(i, py - Math.abs(Math.sin(a2 * 3.5)) * h * 0.12); }
  }
  robe.computeVertexNormals();
  g.add(mesh(robe, cloth, 0, y + h * 0.05, 0));
  // 두건: 뒤로 뾰족하게 늘어진 고깔, 앞은 트여 어둠 속에 두 눈
  g.add(mesh(new THREE.ConeGeometry(w * 0.5, w * 1.4, 8).rotateZ(Math.PI / 2 + 0.9), cloth, -w * 0.2, y + h * 0.86, 0));
  g.add(mesh(new THREE.SphereGeometry(w * 0.48, 10, 8), cloth, 0, y + h * 0.8, 0));
  g.add(mesh(new THREE.SphereGeometry(w * 0.34, 8, 6), obsidian(0x05080a), w * 0.22, y + h * 0.79, 0));
  for (const z of [-1, 1]) g.add(lit(new THREE.SphereGeometry(w * 0.08, 6, 4), eye, w * 0.5, y + h * 0.8, z * w * 0.14));
}

function echMourner(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = ghost(), eye = glowMat(0x9fe0d0, 3);
  hooded(g, y, 1.6, 0.42, cloth, eye);
  for (const z of [-1, 1]) limb(g, V(0.05, y + 0.9, z * 0.3), V(0.45, y + 0.6, z * 0.4), 0.06, 0.03, cloth, 4); // 늘어진 팔
  return g;
}
function echShade(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.4);
  hooded(g, y, 1.1, 0.32, ghost(0x6a948e), glowMat(0x9fe0d0, 2.6));
  return g;
}

/** 수확자: 넋 + 긴 자루 끝의 휜 낫 */
function echReaper(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = ghost(0x4a706a), eye = glowMat(0xc8fff2, 3), blade = glowMat(0x9fe0d0, 2.2);
  hooded(g, y, 1.7, 0.45, cloth, eye);
  limb(g, V(0.3, y + 0.2, 0.45), V(0.1, y + 2.3, 0.45), 0.04, 0.04, obsidian(0x2a2a2a), 5);        // 자루
  const arcG = new THREE.TorusGeometry(0.55, 0.05, 4, 12, Math.PI * 0.7).rotateZ(Math.PI * 0.35);
  g.add(lit(arcG, blade, 0.45, y + 2.0, 0.45));
  limb(g, V(0.05, y + 1.0, 0.3), V(0.25, y + 1.2, 0.45), 0.06, 0.04, cloth, 4);
  return g;
}

/** 혼불 등롱: 장대에 매단 등불을 든 넋 */
function echLantern(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = ghost(0x567e78), eye = glowMat(0x9fe0d0, 3), fire = glowMat(0xc8fff2, 3.2);
  hooded(g, y, 1.6, 0.44, cloth, eye);
  limb(g, V(0.2, y, -0.45), V(0.3, y + 2.6, -0.45), 0.04, 0.04, obsidian(0x2a2a2a), 5);
  limb(g, V(0.3, y + 2.6, -0.45), V(0.8, y + 2.55, -0.45), 0.03, 0.03, obsidian(0x2a2a2a), 4);
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 6, 1, true), obsidian(0x2a2a2a), 0.8, y + 2.2, -0.45));
  g.add(lit(new THREE.SphereGeometry(0.15, 10, 8), fire, 0.8, y + 2.2, -0.45));
  return g;
}

/** 장송 거신: 큰 넋의 등에 멍에, 멍에에 매달린 거대한 종 */
function echDirge(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.4);
  const cloth = ghost(0x48706a), eye = glowMat(0x9fe0d0, 3), bell = kitMat(new THREE.MeshStandardMaterial({ color: 0x5a5040, metalness: 0.8, roughness: 0.35 }));
  hooded(g, y, 3.0, 0.95, cloth, eye);
  limb(g, V(-0.4, y + 2.3, -1.1), V(-0.4, y + 2.3, 1.1), 0.08, 0.08, obsidian(0x2a2a2a), 5);            // 멍에
  for (const z of [-1, 1]) limb(g, V(-0.4, y + 2.3, z * 1.1), V(-0.6, y + 0.9, z * 1.1), 0.06, 0.06, obsidian(0x2a2a2a), 4);
  const b = new THREE.LatheGeometry([new THREE.Vector2(0.05, 0.75), new THREE.Vector2(0.4, 0.68), new THREE.Vector2(0.5, 0.3), new THREE.Vector2(0.62, -0.1), new THREE.Vector2(0.78, -0.35), new THREE.Vector2(0.7, -0.4)], 16);
  g.add(mesh(b, bell, -0.95, y + 1.5, 0));
  g.add(lit(new THREE.SphereGeometry(0.14, 8, 6), eye, -0.95, y + 1.05, 0));
  for (const z of [-1, 1]) limb(g, V(0.2, y + 2.0, z * 0.7), V(0.9, y + 1.2, z * 0.9), 0.12, 0.06, cloth, 4);
  return g;
}

/* ───────────── 오연 (망령 · 종지기): 바랜 삼베 상복, 녹슨 청동, 흐린 금빛 넋 (5.13) ───────────── */

const bronze = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x6a5634, metalness: 0.75, roughness: 0.5, flatShading: true }));
const hemp = (hex = 0x8a8478) => ghost(hex);

/** 곡하는 그림자: 삼베 두건을 쓴 곡꾼 넋. 얼굴을 감싸 쥔 두 팔 */
function oyKeener(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = hemp(), eye = glowMat(0xc8b27a, 3);
  hooded(g, y, 1.6, 0.42, cloth, eye);
  for (const z of [-1, 1]) limb(g, V(0.05, y + 0.95, z * 0.3), V(0.32, y + 1.25, z * 0.12), 0.06, 0.04, cloth, 4);
  return g;
}

/** 사슬 망령: 어두운 상복 넋, 양손에서 땅으로 늘어진 쇠사슬 */
function oyChain(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = hemp(0x5e584c), eye = glowMat(0xefe2b8, 3), iron = obsidian(0x3a3630);
  hooded(g, y, 1.75, 0.47, cloth, eye);
  for (const z of [-1, 1]) {
    limb(g, V(0.05, y + 1.0, z * 0.32), V(0.4, y + 0.7, z * 0.5), 0.07, 0.05, cloth, 4);
    for (let i = 0; i < 5; i++) {
      const link = new THREE.TorusGeometry(0.07, 0.022, 4, 8);
      if (i % 2) link.rotateY(Math.PI / 2);
      g.add(mesh(link, iron, 0.44 + i * 0.05, y + 0.6 - i * 0.14, z * 0.52));
    }
  }
  return g;
}

/** 장송 기수: 장대 끝에 길게 늘어진 흰 만장 */
function oyBearer(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const cloth = hemp(0x7a7468), eye = glowMat(0xc8b27a, 3), wood = obsidian(0x3a2e22);
  const banner = kitMat(new THREE.MeshStandardMaterial({ color: 0xe8e0cc, emissive: 0xc8b27a, emissiveIntensity: 0.25, roughness: 0.95, side: THREE.DoubleSide }));
  hooded(g, y, 1.65, 0.44, cloth, eye);
  limb(g, V(0.2, y, -0.45), V(0.2, y + 2.9, -0.45), 0.04, 0.04, wood, 5);
  limb(g, V(0.2, y + 2.85, -0.45), V(0.75, y + 2.85, -0.45), 0.03, 0.03, wood, 4);
  const sway = ph >= 0 ? Math.sin(ph * Math.PI * 2) * 0.12 : 0;
  const flag = new THREE.PlaneGeometry(0.5, 1.5, 1, 4).translate(0, -0.75, 0);
  const fp = flag.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getZ(i) + Math.sin(-fp.getY(i) * 2.2) * 0.08 + sway * -fp.getY(i));
  flag.computeVertexNormals();
  g.add(mesh(flag, banner, 0.5, y + 2.82, -0.45));
  limb(g, V(0.05, y + 1.0, -0.3), V(0.2, y + 1.3, -0.45), 0.06, 0.04, cloth, 4);
  return g;
}

/** 흐느끼는 종: 나무 틀에 매달린 금 간 청동 장례 종, 안에서 흐린 넋빛 */
function oyBell(): THREE.Group {
  const g = new THREE.Group();
  const wood = kitMat(new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.95, flatShading: true }));
  const metal = bronze(), glow = glowMat(0xc8b27a, 2.2), crack = glowMat(0xefe2b8, 2.6);
  for (const z of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), wood, 0, 1.45, z * 0.95));
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.18, 0.3), wood, 0, 0.09, z * 0.95));
  }
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.26, 2.3), wood, 0, 2.95, 0));
  g.add(mesh(new THREE.ConeGeometry(0.5, 0.35, 4).rotateY(Math.PI / 4).scale(1, 1, 2.7), wood, 0, 3.25, 0));
  const b = new THREE.LatheGeometry([new THREE.Vector2(0.02, 0.62), new THREE.Vector2(0.32, 0.58), new THREE.Vector2(0.42, 0.25), new THREE.Vector2(0.5, -0.15), new THREE.Vector2(0.64, -0.42), new THREE.Vector2(0.58, -0.46)], 16);
  g.add(mesh(b, metal, 0, 2.2, 0));
  g.add(mesh(new THREE.TorusGeometry(0.6, 0.04, 4, 16).rotateX(Math.PI / 2), metal, 0, 1.78, 0));
  g.add(lit(new THREE.SphereGeometry(0.2, 8, 6), glow, 0, 1.75, 0));
  g.add(lit(new THREE.BoxGeometry(0.03, 0.55, 0.03).rotateZ(0.25), crack, 0.47, 2.0, 0.12));
  g.add(lit(new THREE.BoxGeometry(0.03, 0.3, 0.03).rotateZ(-0.4), crack, 0.5, 1.82, 0.1));
  return g;
}

/* ───────────── 마그나 (고철 유랑단): 녹슨 쇳덩이, 빨간 말굽 자석, 노란 경고 띠 ───────────── */

const rust = (hex = 0x6e4e34) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0.45, flatShading: true }));
const paint = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0.3 }));
const boxG = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylG = (r: number, l: number, seg = 18) => new THREE.CylinderGeometry(r, r, l, seg);
/** 말굽 자석: 빨간 반원 + 은빛 양 끝. 열린 쪽이 아래(-y) */
function horseshoe(g: THREE.Object3D, x: number, y: number, z: number, r: number, along: 'x' | 'z' = 'z'): void {
  const red = paint(0xb03a2a), tip = paint(0xd8d8d0);
  const arc = new THREE.TorusGeometry(r, r * 0.32, 6, 14, Math.PI);
  if (along === 'x') arc.rotateY(Math.PI / 2);
  g.add(mesh(arc, red, x, y, z));
  for (const s of [-1, 1]) {
    const dx = along === 'x' ? 0 : s * r, dz = along === 'x' ? s * r : 0;
    g.add(mesh(cylG(r * 0.32, r * 0.7, 8), red, x + dx, y - r * 0.35, z + dz));
    g.add(mesh(cylG(r * 0.33, r * 0.3, 8), tip, x + dx, y - r * 0.85, z + dz));
  }
}
function wheels(g: THREE.Object3D, xs: number[], z: number, r: number, y = r): void {
  const tire = rust(0x2a2622), hub = paint(0xc9a030);
  for (const x of xs) for (const s of [-1, 1]) {
    g.add(mesh(cylG(r, r * 0.55, 12).rotateX(Math.PI / 2), tire, x, y, s * z));
    g.add(mesh(cylG(r * 0.45, r * 0.6, 6).rotateX(Math.PI / 2), hub, x, y, s * z));
  }
}

/** 고물 게: 옆으로 누운 깡통 몸통, 짝짝이 집게 둘, 다리 여섯, 노란 눈 */
function magCrab(ph: number): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x7a5a3a), leg = rust(0x4a3a2a), eye = glowMat(0xffcf5a, 3);
  const y = 0.55 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 4)) * 0.05 : 0);
  g.add(mesh(cylG(0.42, 1.0, 12).rotateX(Math.PI / 2).scale(1, 0.75, 1), body, 0, y, 0));
  g.add(mesh(cylG(0.44, 0.06, 12).rotateX(Math.PI / 2).scale(1, 0.75, 1), paint(0xc9a030), 0, y, 0.25));
  g.add(mesh(boxG(0.3, 0.12, 0.5), leg, -0.1, y + 0.36, 0));                       // 등 덮개
  for (const s of [-1, 1]) g.add(lit(sphere(0.07, 0.07, 0.07, 8, 6), eye, 0.38, y + 0.28, s * 0.14));
  // 집게: 오른쪽이 더 크다
  for (const s of [-1, 1]) {
    const big = s > 0 ? 1.35 : 1;
    const sh = V(0.3, y, s * 0.35), el = V(0.6, y + 0.1, s * 0.55), hand = V(0.95, y + 0.05, s * 0.5);
    limb(g, sh, el, 0.06, 0.05, leg, 5); limb(g, el, hand, 0.05, 0.05, leg, 5);
    g.add(mesh(new THREE.ConeGeometry(0.09 * big, 0.38 * big, 5).rotateZ(-Math.PI / 2 + 0.25), body, hand.x + 0.15, hand.y + 0.05, hand.z));
    g.add(mesh(new THREE.ConeGeometry(0.07 * big, 0.3 * big, 5).rotateZ(-Math.PI / 2 - 0.35), body, hand.x + 0.12, hand.y - 0.08, hand.z));
  }
  legs(g, ph, [0.15, -0.15, -0.42], y - 0.1, 0.3, 0.85, 0.3, 0.035, leg, 0.16);
  return g;
}

/** 고철 거인: 게 껍데기들이 엉겨 붙은 덩치. 두 다리로 걷고 거대한 집게팔 둘, 가슴에 노란 자석 심장 */
function magGolem(ph: number): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x3e3026), core = glowMat(0xffcf5a, 3);
  const sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0;
  const y = 1.9 + (ph >= 0 ? Math.abs(sw) * 0.06 : 0);
  g.add(mesh(bumpy(sphere(1.0, 1.05, 1.05, 16, 12), 0.08, 3, 13), body, 0, y + 0.3, 0)); // 몸통 덩어리
  // 몸에 박힌 깡통(합쳐진 게들)
  const cans: Array<[number, number, number, number]> = [[0.55, 0.7, 0.55, 0.4], [-0.4, 0.95, 0.5, -0.6], [0.2, 1.15, -0.55, 0.9], [-0.6, 0.35, -0.6, 0.2], [0.75, 0.1, -0.2, 1.3]];
  for (const [x, yy, z, r] of cans) g.add(mesh(cylG(0.28, 0.55, 10).rotateX(Math.PI / 2).rotateY(r), body, x, y + yy, z));
  g.add(mesh(boxG(0.5, 0.4, 0.9), dark, 0.25, y + 1.3, 0));                         // 어깨 덮개
  g.add(lit(sphere(0.28, 0.28, 0.2, 10, 8), core, 0.95, y + 0.45, 0));             // 자석 심장
  g.add(mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 14).rotateY(Math.PI / 2), paint(0xc9a030), 0.98, y + 0.45, 0));
  for (const s of [-1, 1]) g.add(lit(sphere(0.07, 0.07, 0.07, 8, 6), core, 0.85, y + 1.05, s * 0.2));
  // 팔: 큰 집게
  for (const s of [-1, 1]) {
    const swing = s * sw * 0.25;
    const sh = V(0.1, y + 0.9, s * 1.0), el = V(0.5 + swing, y - 0.1, s * 1.35), hand = V(1.0 + swing, y - 0.7, s * 1.25);
    limb(g, sh, el, 0.26, 0.2, body, 6); limb(g, el, hand, 0.2, 0.18, dark, 6);
    g.add(mesh(new THREE.ConeGeometry(0.22, 0.8, 5).rotateZ(-Math.PI / 2 + 0.5), body, hand.x + 0.3, hand.y + 0.15, hand.z));
    g.add(mesh(new THREE.ConeGeometry(0.18, 0.65, 5).rotateZ(-Math.PI / 2 - 0.6), body, hand.x + 0.25, hand.y - 0.2, hand.z));
  }
  // 다리: 굵은 두 다리
  for (const s of [-1, 1]) {
    const k = ph >= 0 ? sw * s * 0.35 : 0;
    const hip = V(-0.1, y - 0.4, s * 0.55), knee = V(0.15 + k * 0.5, y - 1.1, s * 0.65), foot = V(k, 0.12, s * 0.7);
    limb(g, hip, knee, 0.3, 0.24, dark, 6); limb(g, knee, foot, 0.24, 0.3, body, 6);
    g.add(mesh(boxG(0.8, 0.22, 0.55), dark, foot.x + 0.1, 0.1, foot.z));
  }
  return g;
}

/** 자석 견인차: 짧은 트럭 + 짐칸 위 기중 팔, 팔 끝에 매달린 빨간 말굽 자석 */
function magTow(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x7a5a3a), dark = rust(0x3e3026), glass = glowMat(0xffcf5a, 1.4);
  g.add(mesh(boxG(2.4, 0.45, 1.2), dark, 0, 0.65, 0));                               // 차대
  g.add(mesh(boxG(0.8, 0.75, 1.1), body, 0.75, 1.25, 0));                            // 운전칸
  g.add(lit(boxG(0.06, 0.3, 0.9), glass, 1.16, 1.38, 0));                            // 앞 유리
  g.add(mesh(boxG(1.3, 0.3, 1.15), body, -0.45, 1.0, 0));                            // 짐칸
  for (let i = 0; i < 4; i++) g.add(mesh(boxG(0.16, 0.04, 1.16), paint(i % 2 ? 0x2a2622 : 0xc9a030), -1.05 + i * 0.16, 1.17, 0)); // 경고 띠
  limb(g, V(-0.5, 1.15, 0), V(-0.9, 2.25, 0), 0.08, 0.07, paint(0xc9a030), 6);       // 기중 팔
  limb(g, V(-0.9, 2.25, 0), V(-1.45, 2.15, 0), 0.07, 0.06, paint(0xc9a030), 6);
  limb(g, V(-1.45, 2.15, 0), V(-1.45, 1.75, 0), 0.015, 0.015, dark, 4);              // 줄
  horseshoe(g, -1.45, 1.6, 0, 0.22);
  wheels(g, [0.75, -0.7], 0.62, 0.32);
  return g;
}

/** 코일포 수레: 바퀴 수레 위 긴 포신, 포신을 감은 구리 코일들, 끝이 빛난다 */
function magCoil(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x3a2e24), copper = paint(0xb8733a), glow = glowMat(0xfff2c0, 3);
  g.add(mesh(boxG(1.8, 0.4, 1.1), dark, 0, 0.6, 0));
  g.add(mesh(boxG(1.0, 0.5, 0.8), body, -0.3, 1.05, 0));                             // 발전기
  for (let i = 0; i < 3; i++) g.add(mesh(cylG(0.12, 0.6, 8), copper, -0.6 + i * 0.25, 1.4, 0));
  g.add(mesh(cylG(0.09, 2.6, 8).rotateZ(Math.PI / 2), dark, 0.9, 1.3, 0));            // 포신
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 12).rotateY(Math.PI / 2), copper, 0.1 + i * 0.32, 1.3, 0));
  g.add(lit(sphere(0.12, 0.12, 0.12, 8, 6), glow, 2.2, 1.3, 0));
  wheels(g, [0.5, -0.55], 0.6, 0.3);
  return g;
}

/** 압착 기중기: 무한궤도 위 돌아가는 조종칸, 격자 팔 둘에 원판 자석, 그 사이에 집어 든 쇳덩이 */
function magCrusher(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x2e2620), yel = paint(0xc9a030), glow = glowMat(0xffcf5a, 2.6);
  for (const s of [-1, 1]) {
    g.add(mesh(boxG(3.4, 0.8, 0.7), dark, 0, 0.45, s * 1.05));                        // 궤도
    for (let i = 0; i < 5; i++) g.add(mesh(cylG(0.28, 0.72, 10).rotateX(Math.PI / 2), rust(0x4a3e34), -1.3 + i * 0.65, 0.4, s * 1.05));
  }
  g.add(mesh(boxG(2.6, 0.5, 1.6), body, 0, 1.05, 0));                                // 차체
  g.add(mesh(cylG(0.9, 0.3, 14), dark, 0, 1.45, 0));                                 // 회전판
  g.add(mesh(boxG(1.1, 1.0, 1.1), yel, -0.5, 2.05, 0));                              // 조종칸
  g.add(lit(boxG(0.05, 0.4, 0.8), glowMat(0xffcf5a, 1.4), 0.06, 2.2, 0));
  g.add(mesh(boxG(0.6, 0.6, 1.2), dark, -1.3, 1.85, 0));                             // 평형추
  for (const s of [-1, 1]) {
    const a = V(0.1, 2.2, s * 0.45), b = V(1.3, 3.0, s * 0.6), c = V(2.0, 2.1, s * 0.55);
    limb(g, a, b, 0.11, 0.09, yel, 5); limb(g, b, c, 0.09, 0.08, yel, 5);
    for (let k = 1; k < 4; k++) limb(g, a.clone().lerp(b, k / 4), a.clone().lerp(b, k / 4).add(V(0.2, -0.3, 0)), 0.03, 0.03, dark, 4);
    g.add(mesh(cylG(0.38, 0.16, 14).rotateX(Math.PI / 2), body, c.x, c.y - 0.1, s * 0.4)); // 원판 자석
    g.add(lit(cylG(0.2, 0.17, 10).rotateX(Math.PI / 2), glow, c.x, c.y - 0.1, s * 0.4));
  }
  g.add(mesh(bumpy(boxG(0.7, 0.6, 0.5), 0.12, 4, 21), rust(0x5a4636), 2.05, 1.85, 0)); // 집어 든 쇳덩이
  return g;
}

/** 고철 포탑: 잔해 무더기 위에 주워 맞춘 포탑, 짝짝이 총열 둘 */
function magJunkTurret(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x3a2e24), yel = paint(0xc9a030);
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.8, 1.3), 0.12, 3, 31), dark, 0, 0, 0));
  for (const [x, z, r] of [[0.7, 0.6, 0.4], [-0.8, 0.3, 1.1], [0.2, -0.85, 2.0]] as const) g.add(mesh(boxG(0.5, 0.25, 0.35).rotateY(r), body, x, 0.35, z));
  g.add(mesh(cylG(0.55, 0.35, 8), yel, 0, 0.95, 0));
  g.add(mesh(boxG(0.9, 0.5, 0.8), body, 0.05, 1.35, 0));
  g.add(mesh(cylG(0.08, 1.2, 8).rotateZ(Math.PI / 2), dark, 0.9, 1.45, 0.18));
  g.add(mesh(cylG(0.11, 0.9, 8).rotateZ(Math.PI / 2), dark, 0.75, 1.3, -0.18));
  g.add(lit(sphere(0.08, 0.08, 0.08, 8, 6), glowMat(0xffcf5a, 3), 0.3, 1.65, 0));
  return g;
}

/** 고철 벽: 찌그러진 차체 판들을 비스듬히 쌓고 철근이 삐죽삐죽 */
function magScrapWall(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x3a2e24), yel = paint(0xc9a030);
  const slabs: Array<[number, number, number, number, number]> = [[0, 0.4, -1.65, 0.15, 0], [0, 0.4, -0.55, -0.1, 1], [0, 0.4, 0.55, 0.2, 0], [0, 0.4, 1.65, -0.15, 2],
    [0.05, 1.05, -1.1, -0.2, 2], [0, 1.05, 0.0, 0.15, 0], [0.05, 1.05, 1.1, 0.1, 1]];
  for (const [x, y, z, r, c] of slabs) g.add(mesh(bumpy(boxG(0.7, 0.7, 1.0), 0.06, 3, 41 + z).rotateZ(r * 0.6).rotateY(r), c === 1 ? yel : c === 2 ? dark : body, x, y, z));
  for (let i = 0; i < 8; i++) {
    const z = -1.8 + i * 0.5, h = 0.35 + ((i * 7) % 3) * 0.2;
    limb(g, V(0.1, 0.8 + (i % 2) * 0.5, z), V(0.55 + (i % 3) * 0.1, 1.1 + (i % 2) * 0.4 + h, z + 0.1), 0.035, 0.02, dark, 4);
  }
  return g;
}


/* ───────────── 베스파 (기생 군락): 검붉은 갑각, 분홍 독샘, 반투명 날개 ───────────── */

const wing = (hex = 0xffd0e8) => kitMat(new THREE.MeshStandardMaterial({ color: hex, transparent: true, opacity: 0.35, roughness: 0.2, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
/** 마디진 몸: 뒤로 갈수록 가늘어지는 공 n 개 */
function segments(g: THREE.Group, m: THREE.Material, x0: number, y: number, r0: number, n: number, step: number, shrink: number, rise = 0): void {
  for (let i = 0; i < n; i++) { const r = r0 * Math.pow(shrink, i); g.add(mesh(sphere(r * 1.1, r * 0.85, r), m, x0 - i * step, y + i * rise, 0)); }
}
/** 납작한 잠자리 날개 한 쌍 (위에서 비스듬히) */
function wings(g: THREE.Group, x: number, y: number, len: number, w: number, ph: number, mat: THREE.Material): void {
  const flap = ph >= 0 ? Math.sin(ph * Math.PI * 8) * 0.35 : 0.15;
  for (const s of [-1, 1]) {
    const geo = new THREE.CircleGeometry(1, 12).scale(len * 0.5, w * 0.5, 1).rotateX(Math.PI / 2);
    const o = mesh(geo, mat, x - len * 0.35, y, s * len * 0.5);
    o.rotation.set(s * (0.25 + flap), s * 0.35, 0); g.add(o);
  }
}

/** 기생 유충: 기어가는 통통한 애벌레. 마디마다 분홍 독샘, 앞에 집게턱 */
function vesLarva(ph: number): THREE.Group {
  const shell = chitin(0x4a2232), soft = chitin(0x7a3a54), glow = glowMat(0xff6fb5, 2.6);
  const g = new THREE.Group();
  const w = ph >= 0 ? Math.sin(ph * Math.PI * 4) * 0.06 : 0;
  for (let i = 0; i < 4; i++) {
    const r = 0.34 * Math.pow(0.86, i), y = r * 0.85 + (i % 2 ? w : -w) * 0.5;
    g.add(mesh(bumpy(sphere(r * 1.05, r * 0.85, r), 0.05, 3, 7 + i), i ? soft : shell, 0.45 - i * 0.42, y, (i % 2 ? w : -w) * 0.6));
    g.add(lit(sphere(r * 0.25, r * 0.18, r * 0.25, 8, 6), glow, 0.45 - i * 0.42, y + r * 0.72, 0));
  }
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.05, 0.32, 4).rotateZ(-Math.PI / 2).rotateY(s * 0.5), shell, 0.86, 0.26, s * 0.12));
  legs(g, ph, [0.4, 0.05, -0.3], 0.22, 0.22, 0.42, 0.12, 0.03, shell, 0.12);
  return g;
}

/** 독침 사수: 네 다리로 선 말벌. 배 끝이 앞으로 휘어 머리 위로 독침을 겨눈다 */
function vesStinger(ph: number): THREE.Group {
  const shell = chitin(0x3e1c2a), band = chitin(0x8a3a5e), glow = glowMat(0xff6fb5, 2.8);
  const g = new THREE.Group(); const y = 0.95 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.04 : 0);
  g.add(mesh(sphere(0.32, 0.3, 0.3), shell, 0.75, y + 0.05, 0));                               // 머리
  for (const z of [-1, 1]) g.add(lit(sphere(0.09, 0.1, 0.08, 8, 6), glow, 0.95, y + 0.12, z * 0.16));
  g.add(mesh(sphere(0.42, 0.36, 0.36), shell, 0.25, y, 0));                                     // 가슴
  // 배: 뒤로 나갔다가 위·앞으로 휘어 오른다 (줄무늬)
  const pts = [V(-0.1, y, 0), V(-0.65, y + 0.2, 0), V(-0.85, y + 0.75, 0), V(-0.55, y + 1.25, 0), V(-0.05, y + 1.45, 0)];
  for (let i = 0; i < 4; i++) limb(g, pts[i], pts[i + 1], 0.3 - i * 0.05, 0.26 - i * 0.05, i % 2 ? band : shell, 8);
  g.add(lit(new THREE.ConeGeometry(0.07, 0.4, 6).rotateZ(-Math.PI / 2), glow, 0.2, y + 1.43, 0)); // 독침
  g.add(lit(sphere(0.16, 0.14, 0.14, 10, 8), glow, -0.75, y + 0.9, 0));                       // 독주머니
  wings(g, 0.15, y + 0.35, 1.1, 0.42, ph, wing());
  legs(g, ph, [0.4, 0.05], y - 0.05, 0.22, 0.6, 0.3, 0.06, shell, 0.18);
  return g;
}

/** 숙주 거수: 기생당한 육중한 짐승. 등이 터질 듯한 분홍 알집으로 뒤덮였다 (쓰러지면 유충이 쏟아진다) */
function vesHost(ph: number): THREE.Group {
  const hide = chitin(0x4e2a34), plate = chitin(0x2e1a24), glow = glowMat(0xff6fb5, 2.2), sac = glowMat(0xff8ac4, 1.3);
  const g = new THREE.Group(); const y = 1.05 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.05 : 0);
  g.add(mesh(bumpy(sphere(1.25, 0.85, 0.95), 0.1, 4, 11), hide, -0.1, y, 0));                 // 몸통
  g.add(mesh(bumpy(sphere(0.55, 0.45, 0.6), 0.08, 3, 12), plate, 1.15, y - 0.1, 0));         // 머리 방패
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.12, 0.6, 5).rotateZ(-Math.PI / 2 - 0.3), plate, 1.6, y - 0.15, s * 0.3)); // 엄니
  // 등 알집: 크기 제각각인 반투명 주머니
  const sacs: Array<[number, number, number, number]> = [[-0.6, 0.75, 0.25, 0.32], [-0.1, 0.85, -0.3, 0.36], [0.35, 0.7, 0.3, 0.28], [-0.95, 0.55, -0.35, 0.26], [0.1, 0.95, 0.1, 0.22], [-0.45, 0.8, -0.05, 0.2]];
  for (const [x, dy, z, r] of sacs) { g.add(lit(sphere(r, r * 0.9, r, 10, 8), sac, x, y + dy, z)); g.add(lit(sphere(r * 0.35, r * 0.35, r * 0.35, 6, 4), glow, x + r * 0.3, y + dy + r * 0.4, z)); }
  legs(g, ph, [0.7, -0.75], y - 0.2, 0.55, 1.15, 0.2, 0.16, plate, 0.18);
  return g;
}

/** 기생 여왕: 높이 쳐든 가슴, 왕관 같은 뿔, 뒤로 길게 끌리는 산란관 배, 큰 날개 넷 */
function vesQueen(ph: number): THREE.Group {
  const shell = chitin(0x3a1626), band = chitin(0x7a2e50), glow = glowMat(0xff6fb5, 3);
  const g = new THREE.Group(); const y = 1.4 + (ph >= 0 ? Math.sin(ph * Math.PI * 2) * 0.05 : 0);
  segments(g, band, -0.9, y - 0.35, 0.62, 5, 0.55, 0.84, -0.06);                                // 산란관 배
  for (let i = 0; i < 5; i++) g.add(lit(sphere(0.12, 0.08, 0.3, 8, 6), glow, -0.9 - i * 0.55, y - 0.35 + 0.5 * Math.pow(0.84, i), 0));
  g.add(mesh(sphere(0.6, 0.75, 0.55), shell, 0.25, y + 0.35, 0));                              // 쳐든 가슴
  g.add(mesh(sphere(0.4, 0.38, 0.38), shell, 0.75, y + 1.1, 0));                               // 머리
  for (const z of [-1, 1]) g.add(lit(sphere(0.12, 0.14, 0.1, 8, 6), glow, 1.08, y + 1.15, z * 0.2));
  for (let i = 0; i < 5; i++) {                                                                // 뿔 왕관
    const a = (i - 2) * 0.35;
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.6 - Math.abs(i - 2) * 0.12, 5), band, 0.6, y + 1.6 - Math.abs(i - 2) * 0.06, Math.sin(a) * 0.4).rotateX(a * 0.8));
  }
  for (const s of [-1, 1]) limb(g, V(0.6, y + 0.7, s * 0.3), V(1.35, y + 0.45, s * 0.5), 0.09, 0.05, shell, 5); // 앞발 낫
  wings(g, 0.1, y + 0.9, 2.2, 0.7, ph, wing());
  wings(g, -0.1, y + 0.8, 1.7, 0.55, ph >= 0 ? ph + 0.1 : ph, wing(0xffb6d8));
  legs(g, ph, [0.3, -0.25, -0.8], y - 0.4, 0.4, 1.3, 0.45, 0.07, shell, 0.16);
  return g;
}

/* ───────────── 린네아 (얼음 성소): 청록 빙하 얼음, 은빛 돌, 안에서 새는 성소 빛 ───────────── */

const ice = (hex = 0x9fe8dc) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.15, metalness: 0.05, emissive: hex, emissiveIntensity: 0.08, transparent: true, opacity: 0.82, flatShading: true }));
const stone = (hex = 0x8c9ea2) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.15, flatShading: true }));
/** 성소 망토 사람: 몸통(위가 넓은 원뿔대) + 두건 머리. 다리는 걸음에 맞춰 앞뒤로 */
function cloaked(g: THREE.Group, ph: number, h: number, cloth: THREE.Material, skin: THREE.Material): number {
  const [dx] = gait(ph, 0, 1, 0.18, 0.1);
  for (const s of [-1, 1]) limb(g, V(0, h * 0.42, s * 0.12), V(s * dx, 0.05, s * 0.14), 0.08, 0.06, stone(0x4a5a5e), 5);
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.38, h * 0.5, 8), cloth, 0, h * 0.62, 0));
  g.add(mesh(new THREE.ConeGeometry(0.42, h * 0.35, 8, 1, true), cloth, -0.05, h * 0.5, 0));     // 망토 자락
  g.add(mesh(sphere(0.18, 0.2, 0.18), skin, 0.02, h * 0.95, 0));
  g.add(mesh(new THREE.ConeGeometry(0.22, 0.42, 8).rotateZ(0.35), cloth, -0.05, h * 1.02, 0));   // 두건
  return h;
}

/**
 * 수호 창병: 망토 두른 서리족 병사. 앞에 세운 큰 얼음 연(鳶)꼴 방패(깎은 결정면, 속에서 비치는 청록빛 심,
 * 눈꽃 무늬, 서리 낀 흰 테와 둘레의 서리 가시), 오른손에 곧게 세운 서리 창.
 */
function linWarden(ph: number): THREE.Group {
  const g = new THREE.Group(); const cloth = stone(0x5f8a86), skin = stone(0xc9b8ae), glow = glowMat(0x8ff0dc, 2.4);
  const h = cloaked(g, ph, 1.6, cloth, skin);
  const frost = stone(0xc4efe9), shaft = stone(0x3a4a4e);
  // 오른팔: 어깨 얼음 판 + 창을 쥔 팔
  g.add(mesh(new THREE.OctahedronGeometry(0.16, 0).scale(1, 0.55, 1.1), ice(0xbff8ee), 0, h * 0.88, -0.26));
  limb(g, V(0, h * 0.86, -0.26), V(0.12, h * 0.66, -0.36), 0.065, 0.055, cloth, 6);
  limb(g, V(0.12, h * 0.66, -0.36), V(0.24, h * 0.72, -0.33), 0.055, 0.05, cloth, 6);
  g.add(mesh(sphere(0.06, 0.06, 0.06, 8, 6), skin, 0.24, h * 0.72, -0.33));
  limb(g, V(0.15, 0.1, -0.32), V(0.25, h * 1.35, -0.32), 0.035, 0.035, shaft, 5);    // 창 자루
  g.add(mesh(new THREE.OctahedronGeometry(0.12, 0).scale(1, 2.6, 1), ice(0xc8fff4), 0.25, h * 1.45, -0.32));
  // 왼팔: 방패 뒤 손잡이로
  limb(g, V(0, h * 0.86, 0.26), V(0.3, h * 0.62, 0.14), 0.065, 0.055, cloth, 6);
  // 방패
  const S = new THREE.Group(); S.position.set(0.34, h * 0.6, 0.1); g.add(S);
  const lin = (pts: Array<[number, number]>) => (v: number) => {
    for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  };
  const f: ShieldForm = {
    v0: -0.6, v1: 0.52, thick: 0.09, rows: 8, cols: 2,
    hw: lin([[-0.6, 0], [0.12, 0.41], [0.4, 0.36], [0.52, 0.19]]),
    bulge: (u, v) => 0.08 * (1 - Math.abs(u) / 0.41) + 0.04 * (1 - Math.abs(v - 0.12) / 0.72),
  };
  S.add(mesh(shieldBody(f, 0.035), ice(0x7fd8cc)));
  // 속에서 비치는 심: 방패 판 안에 든 작은 결정 (반투명한 얼음 너머로 빛난다)
  S.add(lit(shieldBody({ ...f, thick: 0.03, hw: (v) => f.hw(v) * 0.62, v0: -0.38, v1: 0.4, bulge: (u, v) => f.bulge!(u, v) * 0.8 }, 0.01), glowMat(0x4fe8d0, 1.8)));
  S.add(mesh(shieldRim(f, 0.04, 0.03, 0.012), frost));
  // 가운데 결정 돌기 + 눈꽃 무늬(여섯 갈래 빛줄)
  S.add(onFront(f, lit(new THREE.OctahedronGeometry(0.075, 0).scale(1.1, 1.4, 1), glow), 0, 0.12, 0.02));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.PI / 2, r = i === 3 ? 0.42 : i === 0 ? 0.3 : 0.27;
    const tip: [number, number] = [Math.cos(a) * r * 0.9, 0.12 + Math.sin(a) * r];
    S.add(lit(frontRib(f, [[Math.cos(a) * 0.08, 0.12 + Math.sin(a) * 0.08], tip], 0.022, 0.012), glowMat(0xbffcf0, 1.6)));
    const mid: [number, number] = [Math.cos(a) * r * 0.55, 0.12 + Math.sin(a) * r * 0.6];
    for (const s2 of [-1, 1]) {
      const b = a + s2 * 0.7;
      S.add(lit(frontRib(f, [mid, [mid[0] + Math.cos(b) * 0.08, mid[1] + Math.sin(b) * 0.08]], 0.016, 0.01), glowMat(0xbffcf0, 1.6)));
    }
  }
  // 둘레 서리 가시: 모서리마다 바깥으로
  const spikes: Array<[number, number, number, number, number]> = [
    [0.41, 0.12, 1, 0.35, 0.065], [0.36, 0.4, 1, 0.9, 0.06], [0.19, 0.52, 0.4, 1, 0.07], [0.22, -0.22, 1, -0.6, 0.05],
  ];
  const sp = (u: number, v: number, du: number, dv: number, len: number) => {
    const o = mesh(new THREE.OctahedronGeometry(1, 0).scale(0.028, len, 0.028).translate(0, len, 0), frost);
    o.position.copy(frontPoint(f, u, v, -f.thick / 2)); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.15, dv, du).normalize()); S.add(o);
  };
  for (const [u, v, du, dv, len] of spikes) for (const s2 of [-1, 1]) sp(u * s2, v, du * s2, dv, len);
  sp(0, -0.6, 0, -1, 0.06);
  return g;
}

/** 치유 드론: 떠 있는 얼음 꽃. 가운데 빛나는 결정 심, 둘레를 도는 꽃잎 여섯, 아래로 서리 안개 */
function linMender(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.1); const glow = glowMat(0x8ff0dc, 3), petal = ice(0xbff8ee);
  g.add(lit(new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.5, 1), glow, 0, y, 0));
  const spin = ph >= 0 ? ph * Math.PI * 2 : 0;
  for (let i = 0; i < 6; i++) {
    const a = spin + i * Math.PI / 3;
    const o = mesh(new THREE.OctahedronGeometry(0.16, 0).scale(2.2, 0.35, 1), petal, Math.cos(a) * 0.45, y, Math.sin(a) * 0.45);
    o.rotation.y = -a; g.add(o);
  }
  g.add(mesh(new THREE.TorusGeometry(0.62, 0.025, 4, 24).rotateX(Math.PI / 2), stone(0xb8c8cc), 0, y, 0));
  g.add(lit(new THREE.ConeGeometry(0.35, 0.6, 10, 1, true).rotateX(Math.PI), wing(0xbff8ee), 0, y - 0.5, 0));
  return g;
}

/** 쇄빙 전차: 앞이 쐐기처럼 뾰족한 얼음 깨는 뱃머리, 무한궤도, 위에 얼음 덩이를 얹은 짧은 투석 포 */
function linBreaker(): THREE.Group {
  const g = new THREE.Group(); const hull = stone(0x7e9498), dark = stone(0x2f3e42), glow = glowMat(0x8ff0dc, 2.4);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(3.0, 0.7, 0.6), dark, -0.1, 0.4, s * 1.0));
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.64, 10).rotateX(Math.PI / 2), stone(0x46565a), -1.3 + i * 0.6, 0.38, s * 1.0));
  }
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.6, 1.7), hull, -0.2, 1.0, 0));
  // 쐐기 뱃머리: 앞으로 뾰족한 얼음 날
  const wedge = new THREE.ConeGeometry(0.95, 1.2, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.6, 1);
  g.add(mesh(wedge, ice(), 1.55, 0.8, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.35, 8), dark, -0.2, 1.45, 0));             // 포탑 받침
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.5, 0.8), hull, -0.2, 1.8, 0));
  limb(g, V(0.1, 1.85, 0), V(0.9, 2.25, 0), 0.16, 0.14, dark, 8);                             // 짧은 포신
  g.add(mesh(new THREE.DodecahedronGeometry(0.28, 0), ice(0xc8fff4), -0.55, 2.2, 0));          // 장전된 얼음 덩이
  g.add(lit(new THREE.BoxGeometry(0.05, 0.25, 1.2), glow, 0.95, 1.05, 0));
  for (const z of [-0.5, 0, 0.5]) g.add(mesh(new THREE.OctahedronGeometry(0.14, 0).scale(1, 2, 1), ice(), -1.1, 1.45, z));
  return g;
}

/** 성소 수호상: 천천히 걷는 거대한 돌·얼음 조각상. 두건 쓴 머리에 결정 왕관, 두 손으로 짚은 등불 지팡이, 등에 솟은 얼음 기둥 */
function linSpire(ph: number): THREE.Group {
  const g = new THREE.Group(); const body = stone(0x9aacb0), dark = stone(0x4e5e62), glow = glowMat(0x8ff0dc, 3);
  const [dx] = gait(ph, 0, 1, 0.22, 0.12);
  for (const s of [-1, 1]) limb(g, V(0, 1.4, s * 0.5), V(s * dx * 1.5, 0.1, s * 0.85), 0.24, 0.3, dark, 6);
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.7, 0.2, 0.45), dark, s * dx * 1.5 + 0.1, 0.1, s * 0.85));     // 발
  g.add(mesh(new THREE.CylinderGeometry(0.75, 1.05, 2.0, 8), body, 0, 2.3, 0));                // 몸통(로브)
  g.add(mesh(new THREE.CylinderGeometry(1.05, 0.6, 0.5, 8), dark, 0, 1.3, 0));                  // 로브 자락
  g.add(mesh(sphere(0.48, 0.55, 0.48), body, 0.1, 3.65, 0));                                    // 머리
  g.add(mesh(new THREE.ConeGeometry(0.62, 1.0, 8).rotateZ(0.3), dark, -0.05, 3.8, 0));          // 두건
  g.add(lit(new THREE.BoxGeometry(0.06, 0.12, 0.5), glow, 0.55, 3.6, 0));                       // 눈빛 띠
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.4; g.add(mesh(new THREE.OctahedronGeometry(0.12, 0).scale(1, 2.4, 1), ice(0xc8fff4), 0.2, 4.4 - Math.abs(i - 2) * 0.1, Math.sin(a) * 0.4)); }
  for (const [x, z, h] of [[-0.6, -0.4, 1.6], [-0.7, 0.35, 1.3], [-0.5, 0, 2.0]] as const) g.add(mesh(new THREE.OctahedronGeometry(0.28, 0).scale(1, h * 1.6, 1), ice(), x, 3.1 + h * 0.3, z));
  // 등불 지팡이
  limb(g, V(0.9, 0.2, -0.75), V(1.0, 4.2, -0.75), 0.07, 0.07, dark, 6);
  for (const s of [-1, 1]) limb(g, V(0.3, 3.0, s * 0.7), V(0.95, 2.7, -0.75), 0.16, 0.12, body, 5);
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 6, 1, true), dark, 1.0, 4.4, -0.75));
  g.add(lit(new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.4, 1), glow, 1.0, 4.4, -0.75));
  // 키보다 몸집: 위아래로 눌러 땅딸막한 거상으로
  const out = new THREE.Group(); g.scale.set(1.2, 0.8, 1.25); out.add(g);
  return out;
}

/* ───────────── 요람 수호기 (4.24, 6장 적): 낡은 개척선 정비 기계. 칠 벗겨진 황동·회색 판금 ───────────── */
// kitMat 을 쓰지 않는다: 적 공통 보정(녹슨 어둠 + 적 불빛)을 그대로 받아 적으로 읽히게
const plate = (hex: number) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.45, flatShading: true });

/** 굴착 돌격기: 낮은 궤도 차체 앞에 커다란 원뿔 드릴. 드릴은 걸음 위상에 맞춰 돈다 */
function enRammer(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = plate(0x9a8460), dark = plate(0x3e3a34), glow = glowMat(0xffb24d, 2.4);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(2.2, 0.55, 0.5), dark, -0.3, 0.32, s * 0.75));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.52, 8).rotateX(Math.PI / 2), plate(0x56504a), -1.2 + i * 0.6, 0.3, s * 0.75));
  }
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.55, 1.1), hull, -0.35, 0.8, 0));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), dark, -0.8, 1.25, 0));                     // 기관실
  for (const z of [-0.2, 0.2]) limb(g, V(-1.0, 1.45, z), V(-1.2, 1.95, z), 0.07, 0.05, dark, 6); // 배기관
  // 드릴: 원뿔 + 나선 날 (위상에 맞춰 돈다)
  const spin = ph >= 0 ? ph * Math.PI * 4 : 0;
  const drill = new THREE.Group(); drill.position.set(0.9, 0.75, 0);
  drill.add(mesh(new THREE.ConeGeometry(0.55, 1.5, 10).rotateZ(-Math.PI / 2), plate(0xb8a070), 0.75, 0, 0));
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    drill.add(mesh(new THREE.BoxGeometry(1.2, 0.06, 0.12), dark, 0.6, Math.sin(a) * 0.3, Math.cos(a) * 0.3));
  }
  drill.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 12).rotateZ(Math.PI / 2), dark, 0, 0, 0));
  g.add(drill);
  g.add(lit(new THREE.BoxGeometry(0.05, 0.14, 0.8), glow, 0.56, 1.05, 0));                    // 눈빛 띠
  return g;
}

/** 선체 경비기: 다리 둘 달린 상자형 경비 로봇. 앞에 휜 육각 방패(어두운 테 · 가로 보강대 · 가운데 빛나는 육각 돌기), 어깨에 짧은 총열 */
function enHullguard(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = plate(0x8a8272), dark = plate(0x3a3832), glow = glowMat(0xffc46b, 2.6);
  const [dx] = gait(ph, 0, 1, 0.2, 0.12);
  for (const s of [-1, 1]) {
    limb(g, V(0, 1.1, s * 0.35), V(s * dx + 0.15, 0.55, s * 0.42), 0.13, 0.11, dark, 6);
    limb(g, V(s * dx + 0.15, 0.55, s * 0.42), V(s * dx, 0.05, s * 0.45), 0.11, 0.14, dark, 6);
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.1, 0.3), dark, s * dx + 0.08, 0.05, s * 0.45));
  }
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.95), hull, -0.05, 1.5, 0));                    // 몸통 상자
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.6), dark, -0.1, 2.08, 0));                     // 머리
  g.add(lit(new THREE.BoxGeometry(0.06, 0.08, 0.42), glow, 0.16, 2.1, 0));
  // 방패
  const S = new THREE.Group(); S.position.set(0.45, 1.45, 0); g.add(S);
  const f: ShieldForm = {
    v0: -0.55, v1: 0.55, thick: 0.08, rows: 8, cols: 4,
    hw: (v) => 0.6 - Math.abs(v) / 0.55 * 0.29,
    bulge: (u, v) => 0.09 * (1 - (u / 0.6) ** 2) + 0.03 * (1 - (v / 0.55) ** 2),
  };
  S.add(mesh(shieldBody(f, 0.025), plate(0xa89a78)));
  S.add(mesh(shieldRim(f, 0.06, 0.03), dark));
  for (const v of [-0.27, 0.27]) S.add(mesh(frontRib(f, [[-0.42, v], [0.42, v]], 0.07, 0.025), dark));      // 가로 보강대
  for (const [u, v] of [[-0.36, 0.27], [0.36, 0.27], [-0.36, -0.27], [0.36, -0.27]] as const) S.add(onFront(f, mesh(new THREE.SphereGeometry(0.025, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), hull), u, v, 0.025));
  S.add(onFront(f, mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 6).rotateZ(Math.PI / 2), dark), 0, 0, 0.02));
  S.add(onFront(f, lit(new THREE.CylinderGeometry(0.13, 0.15, 0.05, 6).rotateZ(Math.PI / 2), glow), 0, 0, 0.05));
  limb(g, V(0.1, 1.95, -0.55), V(0.85, 2.0, -0.55), 0.07, 0.06, dark, 6);                      // 어깨 총열
  return g;
}

/**
 * 관리 지능 「요람」 (4.24.1 다시 만듦): 개척선 앞부분을 통째로 뜯어 굵은 보행 다리 넷을 단 거대한 기계.
 * 뾰족한 뱃머리 · 등의 함교 탑 · 뒤쪽 불 꺼진 엔진 노즐 · 옆구리 냉동 캡슐 창(푸른빛) · 앞머리 외눈.
 */
function enCradle(ph: number): THREE.Group {
  const g = new THREE.Group();
  const hull = plate(0x9a8c70), dark = plate(0x3a3631), trim = plate(0x6c624f), glow = glowMat(0xffb24d, 3);
  const pod = kitMat(glowMat(0x9fe8ff, 2.2)); // 냉동실 빛은 적 공통 색 보정을 받지 않고 푸르게
  const y = 2.0;
  // 선체: 가운데 상자 + 위아래로 깎은 판 + 앞쪽 쐐기 뱃머리
  g.add(mesh(new THREE.BoxGeometry(3.6, 1.3, 1.9), hull, -0.2, y, 0));
  g.add(mesh(new THREE.BoxGeometry(3.4, 0.35, 1.5), trim, -0.2, y + 0.82, 0));                 // 등판
  g.add(mesh(new THREE.BoxGeometry(3.2, 0.4, 1.4), dark, -0.2, y - 0.82, 0));                  // 배판
  const bow = new THREE.ConeGeometry(1.05, 1.9, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.72, 1.0);
  g.add(mesh(bow, hull, 2.5, y, 0));
  // 옆구리 장갑 띠 + 냉동 캡슐 창 (양쪽 넷씩)
  for (const s2 of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(3.4, 0.18, 0.12), dark, -0.2, y + 0.45, s2 * 0.98));
    for (let i = 0; i < 4; i++) {
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), dark, -1.5 + i * 0.75, y - 0.05, s2 * 0.97));
      g.add(lit(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 10).rotateZ(Math.PI / 2), pod, -1.5 + i * 0.75, y - 0.05, s2 * 1.0));
    }
  }
  // 함교 탑: 등 뒤쪽에 층층이, 앞으로 기운 창 띠
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.7, 1.0), trim, -0.9, y + 1.35, 0));
  g.add(mesh(new THREE.BoxGeometry(0.75, 0.45, 0.8), hull, -0.85, y + 1.9, 0));
  g.add(lit(new THREE.BoxGeometry(0.06, 0.14, 0.7), glow, -0.46, y + 1.95, 0));
  limb(g, V(-1.1, y + 2.1, 0.25), V(-1.25, y + 3.0, 0.25), 0.05, 0.03, dark, 5);              // 안테나
  g.add(lit(sphere(0.08, 0.08, 0.08, 8, 6), glow, -1.25, y + 3.05, 0.25));
  // 뒤쪽 엔진 노즐 셋 (꺼진 채 안쪽만 희미하게)
  for (const [zz, yy] of [[-0.5, 0.2], [0.5, 0.2], [0, -0.35]] as const) {
    g.add(mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.6, 12, 1, true).rotateZ(Math.PI / 2), dark, -2.25, y + yy, zz));
    g.add(lit(new THREE.CircleGeometry(0.26, 12).rotateY(-Math.PI / 2), glowMat(0xff7a45, 1.4), -2.5, y + yy, zz));
  }
  // 앞머리 외눈 + 쌍포
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14).rotateZ(Math.PI / 2), dark, 1.75, y + 0.55, 0));
  g.add(lit(sphere(0.3, 0.3, 0.3, 14, 10), glow, 1.85, y + 0.55, 0));
  for (const s2 of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.6, 0.35, 0.35), dark, 1.2, y - 0.55, s2 * 0.75));
    limb(g, V(1.4, y - 0.55, s2 * 0.75), V(2.8, y - 0.5, s2 * 0.75), 0.11, 0.09, dark, 8);
  }
  // 굵은 보행 다리 넷: 어깨 덮개 → 위로 솟은 무릎 → 넓은 발
  // 앞다리는 앞으로, 뒷다리는 뒤로 벌리고 무릎은 선체보다 높이 꺾는다 (게처럼)
  ([[1.1, 0, 1], [-1.3, 1, -1]] as const).forEach(([hx, i, fwd]) => {
    for (const s2 of [-1, 1]) {
      const [dx, up] = gait(ph, i, s2, 0.35, 0.25);
      const hip = V(hx, y - 0.1, s2 * 1.0);
      const knee = V(hx + fwd * 0.7 + dx * 0.5, y + 1.1 + up * 0.3, s2 * 2.0);
      const foot = V(hx + fwd * 1.3 + dx, up, s2 * 2.6);
      g.add(mesh(sphere(0.42, 0.42, 0.42, 10, 8), trim, hip.x, hip.y, hip.z));
      limb(g, hip, knee, 0.26, 0.22, dark, 6);
      g.add(mesh(sphere(0.26, 0.26, 0.26, 8, 6), trim, knee.x, knee.y, knee.z));
      limb(g, knee, foot, 0.22, 0.16, dark, 6);
      g.add(mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.18, 8), dark, foot.x, foot.y + 0.09, foot.z));
    }
  });
  return g;
}

/* ───────────── 브란 (4.28 영웅형): 거신 '무쇠 어미' ───────────── */

/**
 * 4.41 다시 만든 거신 '무쇠 어미': 초상화 뒤에 서 있는 구부정한 녹슨 굴착 보행기.
 * 역관절 두 다리(유압 기둥) · 앞으로 숙인 몸통 · 앞에 튀어나온 조종실(불 켜진 창 여러 장, 탐조등)
 * · 오른팔 굴착 버킷(이빨) · 왼팔 쌍열 기관포와 탄창 · 등에 불 땐 보일러와 뒤로 꺾인 굴뚝 둘 · 어깨 경고 줄무늬
 */
function brnColossus(ph: number): THREE.Group {
  const g = new THREE.Group();
  const body = rust(0x6a5240), plate = paint(0x7d5c3e), dark = rust(0x2f2620), steel = paint(0x48423c), brass = paint(0xc9963a), yel = paint(0xd9a33a);
  const glow = glowMat(0xffc861, 3), fire = glowMat(0xff7a2e, 3.2);
  const rb = (x: number, y: number, z: number, r = 0.12) => new RoundedBoxGeometry(x, y, z, 2, r);
  const sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0;
  const bob = ph >= 0 ? Math.abs(sw) * 0.09 : 0;
  const Y = 3.9 + bob;                                                                     // 몸통 높이

  // ── 다리: 엉덩이 → 앞으로 꺾인 무릎 → 뒤로 꺾인 발목 → 세 발가락 발
  g.add(mesh(cylG(0.55, 2.1, 16).rotateX(Math.PI / 2), steel, -0.25, Y - 1.15, 0));         // 골반 축
  for (const s2 of [-1, 1]) {
    const k = ph >= 0 ? sw * s2 : 0;
    const lift = ph >= 0 ? Math.max(0, k) * 0.35 : 0;
    const hip = V(-0.25, Y - 1.15, s2 * 1.05);
    const knee = V(0.55 + k * 0.35, Y - 2.15 + lift * 0.5, s2 * 1.2);
    const ankle = V(-0.35 + k * 0.5, 0.75 + lift, s2 * 1.2);
    const foot = V(0.05 + k * 0.6, 0.14 + lift, s2 * 1.22);
    g.add(mesh(sphere(0.42, 0.42, 0.42, 14, 10), brass, hip.x, hip.y, hip.z));
    limb(g, hip, knee, 0.36, 0.28, plate, 8);
    limb(g, hip.clone().add(V(0.1, 0.25, s2 * 0.32)), knee.clone().add(V(0, 0.2, s2 * 0.3)), 0.08, 0.06, brass, 6); // 유압 기둥
    g.add(mesh(sphere(0.3, 0.3, 0.3, 12, 8), dark, knee.x, knee.y, knee.z));
    limb(g, knee, ankle, 0.27, 0.22, body, 8);
    limb(g, knee.clone().add(V(-0.05, 0.05, -s2 * 0.3)), ankle.clone().add(V(0.12, 0, -s2 * 0.28)), 0.06, 0.05, steel, 6);
    g.add(mesh(sphere(0.22, 0.22, 0.22, 10, 8), brass, ankle.x, ankle.y, ankle.z));
    limb(g, ankle, foot, 0.2, 0.16, dark, 6);
    g.add(mesh(rb(0.9, 0.26, 0.75, 0.08), dark, foot.x + 0.1, foot.y, foot.z));             // 발바닥
    for (const dz of [-0.28, 0, 0.28]) {                                                     // 발가락
      g.add(mesh(new THREE.ConeGeometry(0.11, 0.5, 5).rotateZ(-Math.PI / 2), steel, foot.x + 0.75, foot.y - 0.02, foot.z + dz));
    }
    g.add(mesh(new THREE.ConeGeometry(0.09, 0.4, 5).rotateZ(Math.PI / 2), steel, foot.x - 0.5, foot.y, foot.z)); // 뒤꿈치 가시
  }

  // ── 몸통: 앞으로 숙인 장갑 덩어리
  const torso = new THREE.Group(); torso.position.set(-0.15, Y, 0); torso.rotation.z = -0.14; g.add(torso);
  const T = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = mesh(geo, m, x, y, z); torso.add(o); return o; };
  T(bumpy(rb(2.3, 1.55, 2.0, 0.18), 0.03, 3, 11), body, 0, 0, 0);                         // 몸통
  T(rb(1.9, 0.42, 2.35, 0.12), plate, 0.1, 0.92, 0);                                         // 가슴 위판
  T(rb(1.2, 0.5, 1.6, 0.1), steel, -0.2, -0.95, 0);                                          // 배 아래 기관
  for (const z of [-0.98, 0.98]) for (let i = 0; i < 5; i++) T(sphere(0.045, 0.045, 0.045, 6, 4), brass, -0.85 + i * 0.42, 0.45, z * 1.02); // 리벳
  for (let i = 0; i < 7; i++) T(boxG(0.1, 0.16, 0.32), i % 2 ? dark : yel, 1.02, 0.92, -0.96 + i * 0.32);               // 경고 줄무늬

  // ── 조종실: 앞으로 튀어나온 상자, 불 켜진 창, 철망 막대, 탐조등
  T(rb(1.05, 0.95, 1.15, 0.12), plate, 1.45, 0.25, 0);
  T(boxG(0.06, 0.34, 0.42), glow, 1.98, 0.38, -0.25); T(boxG(0.06, 0.34, 0.42), glow, 1.98, 0.38, 0.25);   // 앞 창 둘
  for (const z of [-0.58, 0.58]) T(boxG(0.5, 0.26, 0.05), glowMat(0xffc861, 2.2), 1.5, 0.4, z);              // 옆 창
  for (const z of [-0.45, 0, 0.45]) T(cylG(0.03, 0.55, 6).rotateZ(Math.PI / 2), dark, 1.75, 0.78, z);         // 지붕 철망
  for (const z of [-0.4, 0.4]) {
    T(cylG(0.13, 0.22, 12).rotateZ(Math.PI / 2), steel, 1.72, 0.92, z);                      // 탐조등
    T(cylG(0.1, 0.03, 12).rotateZ(Math.PI / 2), glowMat(0xfff0c0, 3.4), 1.84, 0.92, z);
  }
  T(cylG(0.02, 0.9, 4), dark, 1.1, 1.35, 0.5); T(sphere(0.04, 0.04, 0.04, 6, 4), glowMat(0xff5a3a, 3), 1.1, 1.82, 0.5); // 안테나

  // ── 등: 보일러와 굴뚝
  T(cylG(0.62, 1.5, 16), steel, -1.35, 0.25, 0);
  T(new THREE.TorusGeometry(0.63, 0.05, 6, 20).rotateX(Math.PI / 2), brass, -1.35, 0.7, 0);
  T(new THREE.TorusGeometry(0.63, 0.05, 6, 20).rotateX(Math.PI / 2), brass, -1.35, -0.2, 0);
  T(boxG(0.06, 0.45, 0.6), fire, -1.98, 0.0, 0);                                            // 불구멍
  for (const z of [-0.42, 0.42]) {
    const st = T(cylG(0.17, 1.5, 12), dark, -1.25, 1.55, z); st.rotation.z = 0.32;           // 굴뚝
    const tip = T(cylG(0.13, 0.05, 12), fire, -1.5, 2.28, z); tip.rotation.z = 0.32;
  }

  // ── 어깨 덮개
  for (const s2 of [-1, 1]) {
    T(bumpy(sphere(0.72, 0.5, 0.62, 16, 10), 0.03, 3, 5 + s2), plate, 0.15, 0.75, s2 * 1.35);
    for (let i = 0; i < 4; i++) T(boxG(0.16, 0.1, 0.5), i % 2 ? dark : yel, -0.35 + i * 0.22, 1.05, s2 * 1.35);
  }

  // ── 오른팔(+z): 굴착 버킷
  { const swing = sw * 0.25;
    const sh = V(0.0, Y + 0.55, 1.6), el = V(0.85 + swing, Y - 0.55, 1.85), wr = V(1.95 + swing, Y - 1.35, 1.8);
    limb(g, sh, el, 0.3, 0.26, plate, 8); limb(g, el, wr, 0.26, 0.22, body, 8);
    limb(g, sh.clone().add(V(0.15, 0.3, 0.25)), el.clone().add(V(0.1, 0.25, 0.22)), 0.07, 0.06, brass, 6);  // 유압 기둥
    g.add(mesh(sphere(0.28, 0.28, 0.28, 12, 8), dark, el.x, el.y, el.z));
    const bk = new THREE.Group(); bk.position.copy(wr); bk.rotation.z = -0.55; g.add(bk);
    const B = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = mesh(geo, m, x, y, z); bk.add(o); return o; };
    B(boxG(0.12, 0.9, 1.0), steel, 0, 0, 0);                                                // 버킷 뒤판
    B(boxG(0.8, 0.1, 1.0), steel, 0.4, -0.45, 0);                                           // 바닥
    for (const z of [-0.5, 0.5]) B(boxG(0.8, 0.9, 0.06), dark, 0.4, 0, z);                  // 옆판
    for (const z of [-0.36, -0.12, 0.12, 0.36]) B(new THREE.ConeGeometry(0.08, 0.32, 4).rotateZ(-Math.PI / 2), brass, 0.92, -0.45, z); // 이빨
  }

  // ── 왼팔(-z): 쌍열 기관포
  { const sh = V(0.05, Y + 0.45, -1.6);
    g.add(mesh(sphere(0.36, 0.36, 0.36, 12, 8), dark, sh.x, sh.y, sh.z));
    limb(g, sh, V(0.55, Y - 0.35, -1.8), 0.28, 0.24, plate, 8);
    g.add(mesh(rb(1.3, 0.55, 0.6, 0.08), steel, 1.05, Y - 0.45, -1.8));                      // 포 몸통
    g.add(mesh(cylG(0.32, 0.35, 16).rotateX(Math.PI / 2), brass, 0.75, Y - 0.45, -2.2));    // 탄창 드럼
    for (const dy of [-0.13, 0.13]) {
      g.add(mesh(cylG(0.09, 1.5, 10).rotateZ(-Math.PI / 2), dark, 2.35, Y - 0.45 + dy, -1.8));
      g.add(mesh(boxG(0.22, 0.16, 0.2), steel, 3.1, Y - 0.45 + dy, -1.8));                 // 포구 제퇴기
      g.add(lit(cylG(0.06, 0.03, 8).rotateZ(-Math.PI / 2), glow, 3.22, Y - 0.45 + dy, -1.8));
    }
  }
  return g;
}

/** 굴착 인부: 작업복 보병. 노란 안전모, 등에 압축 공기통, 손에 굵은 못총 */
function brnRigger(ph: number): THREE.Group {
  const g = new THREE.Group(); const suit = rust(0x6a5a44), dark = rust(0x2f2620), yel = paint(0xd9a33a), skin = paint(0xc99a7a);
  const [dx] = gait(ph, 0, 1, 0.2, 0.1);
  for (const s of [-1, 1]) limb(g, V(0, 0.75, s * 0.14), V(s * dx, 0.06, s * 0.16), 0.1, 0.08, dark, 5);   // 다리
  g.add(mesh(boxG(0.42, 0.6, 0.48), suit, 0, 1.05, 0));                                   // 몸통
  g.add(mesh(cylG(0.13, 0.55, 8), paint(0x8a3a2a), -0.3, 1.1, 0));                         // 공기통
  g.add(mesh(sphere(0.16, 0.18, 0.16), skin, 0.02, 1.52, 0));                               // 머리
  g.add(mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), yel, 0.02, 1.58, 0)); // 안전모
  g.add(mesh(boxG(0.26, 0.03, 0.42), yel, 0.08, 1.58, 0));                                 // 챙
  limb(g, V(0.05, 1.25, 0.24), V(0.35, 1.0, 0.2), 0.06, 0.05, suit, 5);                     // 팔
  g.add(mesh(boxG(0.5, 0.14, 0.12), dark, 0.55, 1.0, 0.2));                                // 못총
  g.add(lit(boxG(0.04, 0.06, 0.06), glowMat(0xffc861, 2), 0.81, 1.0, 0.2));
  return g;
}

/** 땜장이 드론: 떠 있는 둥근 깡통. 아래로 용접 팔 하나, 팔 끝에 불꽃, 위에 작은 회전 날개 */
function brnTinker(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.2); const body = rust(0x7a5a3a), dark = rust(0x2f2620), spark = glowMat(0xffd08a, 3.2);
  g.add(mesh(sphere(0.38, 0.32, 0.38), body, 0, y, 0));
  g.add(mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 16).rotateX(Math.PI / 2), paint(0xc9963a), 0, y, 0));
  g.add(lit(sphere(0.08, 0.08, 0.08, 8, 6), glowMat(0xffc861, 2.6), 0.34, y + 0.06, 0));      // 눈
  const spin = ph >= 0 ? ph * Math.PI * 8 : 0;
  g.add(mesh(cylG(0.03, 0.2, 6), dark, 0, y + 0.38, 0));
  const blade = mesh(boxG(0.9, 0.02, 0.1), dark, 0, y + 0.48, 0); blade.rotation.y = spin; g.add(blade);
  limb(g, V(0.1, y - 0.25, 0), V(0.35, y - 0.6, 0), 0.04, 0.03, dark, 5);
  limb(g, V(0.35, y - 0.6, 0), V(0.55, y - 0.75, 0), 0.03, 0.025, dark, 5);
  g.add(lit(sphere(0.07, 0.07, 0.07, 8, 6), spark, 0.58, y - 0.78, 0));
  return g;
}

/** 정찰 바이크: 바퀴 둘 달린 낮은 바이크, 엎드린 운전수, 뒤로 꺾인 긴 안테나 */
function brnScout(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6e5038), dark = rust(0x2f2620), yel = paint(0xc9963a);
  g.add(mesh(boxG(1.7, 0.3, 0.42), body, 0, 0.6, 0));
  g.add(mesh(new THREE.ConeGeometry(0.28, 0.6, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), yel, 0.95, 0.66, 0)); // 앞 덮개
  g.add(lit(boxG(0.05, 0.1, 0.2), glowMat(0xffc861, 2.4), 1.25, 0.66, 0));                 // 전조등
  for (const x of [0.7, -0.7]) {
    g.add(mesh(cylG(0.34, 0.2, 14).rotateX(Math.PI / 2), rust(0x2a2622), x, 0.34, 0));
    g.add(mesh(cylG(0.15, 0.22, 6).rotateX(Math.PI / 2), yel, x, 0.34, 0));
  }
  g.add(mesh(sphere(0.28, 0.22, 0.24), rust(0x4a3e34), -0.05, 0.95, 0));                  // 엎드린 운전수
  g.add(mesh(sphere(0.15, 0.15, 0.15), dark, 0.25, 1.1, 0));                               // 헬멧
  limb(g, V(-0.7, 0.75, 0.12), V(-1.2, 1.7, 0.12), 0.02, 0.012, dark, 4);                  // 안테나
  g.add(lit(sphere(0.04, 0.04, 0.04, 6, 4), glowMat(0xffc861, 3), -1.2, 1.72, 0.12));
  limb(g, V(0.0, 0.75, 0.25), V(0.4, 0.7, 0.32), 0.03, 0.03, dark, 4);                     // 옆 기관총
  return g;
}

/** 견인 박격포: 두 바퀴 수레 위 굵고 짧은 포통(하늘로 비스듬히), 뒤에 포탄 상자, 앞에 견인 막대 */
function brnMortar(): THREE.Group {
  const g = new THREE.Group(); const body = rust(0x6a5240), dark = rust(0x2f2620), yel = paint(0xc9963a);
  g.add(mesh(boxG(1.4, 0.2, 0.9), dark, 0, 0.6, 0));                                       // 수레 바닥
  wheels(g, [0], 0.55, 0.42, 0.42);
  g.add(mesh(cylG(0.32, 0.3, 10), body, 0.05, 0.85, 0));                                    // 받침
  g.add(mesh(cylG(0.24, 1.4, 12).rotateZ(-0.75), body, 0.4, 1.4, 0));                     // 포통
  g.add(mesh(cylG(0.28, 0.12, 12).rotateZ(-0.75), yel, 0.82, 1.82, 0));                    // 포구 띠
  g.add(lit(cylG(0.16, 0.04, 10).rotateZ(-0.75), glowMat(0xff8a3d, 2), 0.88, 1.88, 0));
  g.add(mesh(boxG(0.45, 0.35, 0.6), paint(0x5a4a2a), -0.55, 0.88, 0));                     // 포탄 상자
  for (const dz of [-0.15, 0.15]) g.add(mesh(sphere(0.08, 0.14, 0.08, 8, 6), yel, -0.55, 1.12, dz));
  limb(g, V(0.6, 0.6, 0), V(1.4, 0.25, 0), 0.05, 0.05, dark, 5);                           // 견인 막대
  return g;
}


/* ───────────── 셀린 (공생 군체, 4.30): 보랏빛 갑각, 연보라 생체 발광 ───────────── */

/** 추적충: 날렵한 사마귀형. 낮게 웅크린 몸, 앞으로 접힌 두 낫팔, 뒤로 뻗은 꼬리 가시 */
function selStalker(ph: number): THREE.Group {
  const shell = chitin(0x3e2a4c), plate = chitin(0x6a4a7e), glow = glowMat(0xc58cff, 2.6);
  const g = new THREE.Group(); const y = 0.62 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 4)) * 0.04 : 0);
  g.add(mesh(bumpy(sphere(0.55, 0.28, 0.3), 0.05, 3, 21), shell, -0.35, y, 0));              // 배
  g.add(mesh(sphere(0.32, 0.26, 0.28), plate, 0.2, y + 0.08, 0));                            // 가슴
  g.add(mesh(new THREE.ConeGeometry(0.17, 0.42, 5).rotateZ(-Math.PI / 2), shell, 0.62, y + 0.12, 0)); // 뾰족 머리
  for (const z of [-1, 1]) g.add(lit(sphere(0.05, 0.05, 0.05, 6, 4), glow, 0.62, y + 0.2, z * 0.08));
  const slash = ph >= 0 ? Math.sin(ph * Math.PI * 4) * 0.15 : 0;
  for (const s of [-1, 1]) {                                                                 // 낫팔: 어깨 → 팔꿈치(위) → 낫 끝(앞 아래)
    const sh = V(0.35, y + 0.1, s * 0.18), el = V(0.6, y + 0.55, s * 0.26), tip = V(1.05 + slash, y + 0.05, s * 0.22);
    limb(g, sh, el, 0.06, 0.05, plate, 5); limb(g, el, tip, 0.05, 0.012, plate, 5);
  }
  limb(g, V(-0.85, y + 0.05, 0), V(-1.3, y + 0.35, 0), 0.08, 0.015, plate, 5);              // 꼬리 가시
  for (let i = 0; i < 3; i++) g.add(lit(sphere(0.06, 0.03, 0.12, 6, 4), glow, -0.15 - i * 0.25, y + 0.26 - i * 0.02, 0));
  legs(g, ph, [0.1, -0.25, -0.55], y, 0.18, 0.55, 0.3, 0.035, shell, 0.22);
  return g;
}

/** 산성 분사충: 뒤에 부푼 산 주머니(빛나는 반투명), 높이 쳐든 긴 목, 끝에 벌어진 분사구 */
function selSpitter(ph: number): THREE.Group {
  const shell = chitin(0x3a2846), soft = chitin(0x5e3e70), glow = glowMat(0xc58cff, 2.4), acid = glowMat(0xd8a8ff, 1.2);
  const g = new THREE.Group(); const y = 0.7 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.04 : 0);
  g.add(lit(sphere(0.55, 0.5, 0.5, 14, 10), acid, -0.5, y + 0.2, 0));                         // 산 주머니
  g.add(mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 16).rotateY(Math.PI / 2), shell, -0.5, y + 0.2, 0));
  g.add(mesh(new THREE.TorusGeometry(0.38, 0.05, 6, 16).rotateY(Math.PI / 2), shell, -0.85, y + 0.2, 0));
  g.add(mesh(sphere(0.36, 0.3, 0.32), soft, 0.1, y, 0));                                     // 가슴
  const sway = ph >= 0 ? Math.sin(ph * Math.PI * 2) * 0.06 : 0;
  const pts = [V(0.3, y + 0.1, 0), V(0.5, y + 0.55, sway), V(0.6, y + 0.95, sway), V(0.85, y + 1.15, 0)];
  for (let i = 0; i < 3; i++) limb(g, pts[i], pts[i + 1], 0.15 - i * 0.025, 0.13 - i * 0.025, i % 2 ? soft : shell, 6);
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.3, 8, 1, true).rotateZ(-Math.PI / 2 + 0.4), shell, 0.98, y + 1.2, 0)); // 분사구
  g.add(lit(sphere(0.08, 0.08, 0.08, 8, 6), glow, 1.08, y + 1.26, 0));
  legs(g, ph, [0.2, -0.2, -0.6], y - 0.05, 0.2, 0.55, 0.25, 0.035, shell, 0.16);
  return g;
}

/** 포자낭: 짧은 다리 위 둥근 고기 주머니. 등에 꽃처럼 벌어진 포자 굴뚝 셋, 옆구리에 새끼 알 */
function selBroodmother(ph: number): THREE.Group {
  const hide = chitin(0x4a3058), plate = chitin(0x2e2038), glow = glowMat(0xc58cff, 2.4), egg = glowMat(0xe0b8ff, 1.1);
  const g = new THREE.Group();
  const breathe = ph >= 0 ? 1 + Math.sin(ph * Math.PI * 2) * 0.04 : 1;
  const y = 0.85;
  g.add(mesh(bumpy(sphere(0.95 * breathe, 0.7 * breathe, 0.85 * breathe), 0.1, 4, 31), hide, 0, y, 0));
  g.add(mesh(sphere(0.35, 0.3, 0.4), plate, 0.85, y - 0.1, 0));                              // 머리 덮개
  for (const z of [-1, 1]) g.add(lit(sphere(0.05, 0.05, 0.05, 6, 4), glow, 1.12, y - 0.05, z * 0.15));
  for (const [x, z, h] of [[-0.2, 0, 0.7], [0.25, -0.35, 0.5], [-0.35, 0.4, 0.55]] as const) { // 포자 굴뚝
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.09, h, 8, 1, true), plate, x, y + 0.55 + h / 2, z));
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.12, 8, 1, true), hide, x, y + 0.55 + h, z));
    g.add(lit(sphere(0.12, 0.06, 0.12, 8, 4), glow, x, y + 0.55 + h, z));
  }
  for (const [x, dy, z] of [[0.2, -0.1, 0.8], [-0.4, 0.05, 0.75], [0, 0.1, -0.82], [-0.5, -0.1, -0.7]] as const) g.add(lit(sphere(0.16, 0.13, 0.13, 8, 6), egg, x, y + dy, z));
  legs(g, ph, [0.45, -0.45], y - 0.3, 0.55, 0.95, 0.15, 0.07, plate, 0.12);
  return g;
}

/** 거각충: 거대한 장갑 딱정벌레. 겹겹 등판, 앞으로 튀어나온 집게턱 둘, 굵은 여섯 다리 */
function selBehemoth(ph: number): THREE.Group {
  const shell = chitin(0x2e2038), plate = chitin(0x5a3e6e), glow = glowMat(0xc58cff, 2.6);
  const g = new THREE.Group(); const y = 1.05 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.04 : 0);
  g.add(mesh(bumpy(sphere(1.3, 0.7, 0.95), 0.06, 3, 41), shell, -0.2, y, 0));                 // 몸
  for (let i = 0; i < 4; i++) {                                                               // 겹 등판
    const x = 0.6 - i * 0.55;
    g.add(mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.42, 0.45 - i * 0.04, 0.95 - i * 0.05), plate, x, y + 0.35, 0));
    g.add(lit(boxG(0.06, 0.04, 0.9 - i * 0.12), glow, x - 0.35, y + 0.72 - i * 0.04, 0));
  }
  g.add(mesh(sphere(0.55, 0.45, 0.6), plate, 1.15, y - 0.1, 0));                              // 머리
  for (const z of [-1, 1]) g.add(lit(sphere(0.08, 0.08, 0.08, 6, 4), glow, 1.6, y + 0.05, z * 0.3));
  const bite = ph >= 0 ? Math.sin(ph * Math.PI * 4) * 0.12 : 0;
  for (const s of [-1, 1]) {                                                                  // 집게턱
    const a = V(1.5, y - 0.2, s * 0.35), b = V(2.0, y - 0.15, s * (0.5 - bite)), c = V(2.35, y - 0.2, s * (0.12 + bite * 0.5));
    limb(g, a, b, 0.12, 0.1, shell, 6); limb(g, b, c, 0.1, 0.02, shell, 6);
  }
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(0.08, 0.35, 4), plate, 0.5 - i * 0.45, y + 0.85 - Math.abs(i - 2) * 0.05, 0));
  legs(g, ph, [0.7, 0, -0.75], y - 0.15, 0.6, 1.35, 0.35, 0.12, shell, 0.16);
  return g;
}

/** 새끼 군체충: 통통한 애벌레. 등에 빛 점 하나 */
function selBroodling(ph: number): THREE.Group {
  const shell = chitin(0x4a3058), glow = glowMat(0xc58cff, 2.4);
  const g = new THREE.Group(); const w = ph >= 0 ? Math.sin(ph * Math.PI * 6) * 0.05 : 0;
  for (let i = 0; i < 3; i++) g.add(mesh(sphere(0.3 - i * 0.05, 0.24 - i * 0.04, 0.26 - i * 0.04), shell, 0.3 - i * 0.35, 0.25, (i % 2 ? w : -w)));
  g.add(lit(sphere(0.08, 0.05, 0.08, 6, 4), glow, 0.2, 0.48, 0));
  legs(g, ph, [0.25, -0.05], 0.22, 0.18, 0.4, 0.12, 0.025, shell, 0.2);
  return g;
}

/* ───────────── 서리족 공용: 눈 갑옷·털 망토 ───────────── */

const snow = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.2 }));
const fur = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
/** 얼음 가시 다발: 한 점에서 위로 퍼지는 결정 n 개 */
function iceSpikes(g: THREE.Group, x: number, y: number, z: number, n: number, h: number, m: THREE.Material, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed, r = 0.12 + ((i * 37 + seed * 10) % 5) * 0.03;
    const o = mesh(new THREE.OctahedronGeometry(0.08, 0).scale(1, h * (0.7 + (i % 3) * 0.2) * 6, 1), m, x + Math.cos(a) * r, y + h * 0.4, z + Math.sin(a) * r);
    o.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(o);
  }
}
/** 두꺼운 방한복 병사: 털 두건, 눈 고글 빛, 등에 냉각 통 */
function parka(g: THREE.Group, ph: number, coat: THREE.Material, trim: THREE.Material, dark: THREE.Material, glow: THREE.Material): void {
  const [dx] = gait(ph, 0, 1, 0.2, 0.1);
  for (const s of [-1, 1]) limb(g, V(0, 0.72, s * 0.14), V(s * dx, 0.06, s * 0.16), 0.11, 0.09, dark, 5);
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.65, 8), coat, 0, 1.05, 0));              // 외투
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.08, 6, 12).rotateX(Math.PI / 2), trim, 0, 1.38, 0)); // 털 깃
  g.add(mesh(sphere(0.19, 0.2, 0.19), coat, 0, 1.55, 0));                                    // 두건 머리
  g.add(lit(boxG(0.05, 0.06, 0.22), glow, 0.18, 1.56, 0));                                   // 고글
}

/* ───────────── 보레아 (서리 방어선): 눈빛 흰 장갑, 하늘색 얼음 ───────────── */

/** 서리 소총병: 방한복 + 긴 소총, 등에 하늘빛 냉각 통 */
function borRifle(ph: number): THREE.Group {
  const g = new THREE.Group(); const coat = snow(0xc8d4de), trim = fur(0xe8ecef), dark = snow(0x3e4c5a), glow = glowMat(0x9fd8ff, 2.6);
  parka(g, ph, coat, trim, dark, glow);
  g.add(mesh(cylG(0.12, 0.5, 8), dark, -0.3, 1.1, 0));
  g.add(lit(cylG(0.07, 0.42, 8), glow, -0.36, 1.1, 0));
  limb(g, V(0.05, 1.25, 0.24), V(0.35, 1.05, 0.18), 0.06, 0.05, coat, 5);
  g.add(mesh(boxG(0.85, 0.1, 0.1), dark, 0.45, 1.08, 0.14));                                  // 소총
  g.add(lit(boxG(0.18, 0.05, 0.05), glow, 0.92, 1.08, 0.14));
  return g;
}

/* ───────────── 5.x 사람 쪽 보행기 공용 「사냥매」 틀: 앞으로 숙인 쐐기 몸통 + 역관절(새 다리) ───────────── */

type P2 = [number, number];
/** 옆 윤곽(x 앞, y 위)을 두께 w 로 민, 모서리 깎인 판 (z 가운데 정렬) */
function chamfer(pts: P2[], w: number, bv = 0.04): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, w - bv * 2), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 1 });
  geo.translate(0, 0, -(w - bv * 2) / 2); geo.computeVertexNormals(); return geo;
}
/** 두 점을 잇는 매끈한 대롱 (관절 공 없이) */
function strut(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material, seg = 10): THREE.Mesh {
  const d = b.clone().sub(a), o = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o); return o;
}
/** a→b 사이에 눕혀 붙인 장갑판 (윤곽의 x 는 a→b 길이 비율, y 는 그대로). a·b 의 z 는 같다고 본다 */
function plateOn(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a), len = Math.hypot(d.x, d.y);
  const o = mesh(chamfer(pts.map(([u, v]) => [u * len, v] as P2), w, 0.03), m, a.x, a.y, a.z); o.rotation.z = Math.atan2(d.y, d.x); g.add(o); return o;
}
/** 엉덩이 h 에서 발목 a 까지 넓적다리 l1·정강이 l2 로 이을 때의 무릎 (무릎은 앞(+x)으로 꺾인다) */
function kneeOf(h: THREE.Vector3, a: THREE.Vector3, l1: number, l2: number): THREE.Vector3 {
  const dx = a.x - h.x, dy = a.y - h.y;
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dx, dy)));
  const k = Math.atan2(dy, dx) + Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return V(h.x + Math.cos(k) * l1, h.y + Math.sin(k) * l1, h.z);
}
interface RaptorLegOpt {
  hip: THREE.Vector3; footX: number; thigh: number; shin: number; meta: number; stride: number; lift: number;
  /** 넓적다리 장갑 윤곽·두께, 다리 굵기, 발가락 길이·폭 */
  plate: P2[]; plateW: number; r: number; toe: number; toeW: number;
  armor: THREE.Material; mid: THREE.Material; frame: THREE.Material; joint: THREE.Material; glow: THREE.Material;
}
/**
 * 새 다리 한 짝: 엉덩이 → 앞으로 꺾인 무릎 → 뒤로 꺾인 발목 → 발허리 → 세 발가락 + 뒤 발톱.
 * 걸을 때 디딘 발은 땅에 붙어 뒤로 쓸리고, 든 발은 발가락을 늘어뜨린 채 앞으로 나간다.
 */
function raptorLeg(g: THREE.Group, ph: number, s: number, o: RaptorLegOpt): void {
  const [dx, up] = gait(ph, 0, s, o.stride, o.lift);
  const z = o.hip.z, foot = V(o.footX + dx, up, z);
  // 발허리 기울기: 디딘 발이 뒤로 갈수록 눕고, 든 발은 조금 접힌다
  const tilt = 0.55 - dx * 0.45 + up * 0.9;
  const ankle = V(foot.x - Math.sin(tilt) * o.meta, foot.y + 0.1 + Math.cos(tilt) * o.meta, z);
  const knee = kneeOf(o.hip, ankle, o.thigh, o.shin);
  g.add(mesh(new THREE.CylinderGeometry(o.r * 1.9, o.r * 1.9, o.r * 2.6, 16).rotateX(Math.PI / 2), o.joint, o.hip.x, o.hip.y, z));   // 엉덩이 관절
  strut(g, o.hip, knee, o.r * 1.2, o.r, o.frame);
  plateOn(g, o.hip.clone().setZ(z + s * o.r * 0.4), knee.clone().setZ(z + s * o.r * 0.4), o.plate, o.plateW, o.armor);              // 넓적다리 장갑
  g.add(mesh(new THREE.CylinderGeometry(o.r * 1.35, o.r * 1.35, o.r * 2.4, 14).rotateX(Math.PI / 2), o.joint, knee.x, knee.y, z));  // 무릎
  g.add(lit(new THREE.TorusGeometry(o.r * 0.95, o.r * 0.22, 6, 18), o.glow, knee.x, knee.y, z + s * o.r * 1.25));                    // 무릎 빛 고리
  strut(g, knee, ankle, o.r * 0.95, o.r * 0.7, o.frame);
  strut(g, knee.clone().add(V(-0.05, 0.1, -s * o.r * 1.1)), ankle.clone().add(V(0.06, 0.16, -s * o.r * 1.1)), o.r * 0.32, o.r * 0.32, o.mid, 8); // 피스톤
  plateOn(g, knee.clone().setZ(z + s * o.r * 0.5), ankle.clone().setZ(z + s * o.r * 0.5), [[0.05, 0.08], [0.55, o.r * 1.1], [0.9, 0.02], [0.55, -o.r * 0.7], [0.1, -0.06]], o.r * 0.9, o.mid); // 정강이 덮개
  g.add(mesh(new THREE.CylinderGeometry(o.r * 0.9, o.r * 0.9, o.r * 2, 12).rotateX(Math.PI / 2), o.joint, ankle.x, ankle.y, z));    // 발목
  strut(g, ankle, foot.clone().setY(foot.y + 0.1), o.r * 0.7, o.r * 0.55, o.frame, 8);
  const ft = new THREE.Group(); ft.position.set(foot.x, foot.y + 0.04, z); ft.rotation.z = -up * 1.6; g.add(ft);
  const L = o.toe, W = o.toeW;
  for (const a of [-0.5, 0, 0.5]) { const t = mesh(chamfer([[L, 0], [L * 0.2, W * 0.9], [-L * 0.1, W * 0.5], [-L * 0.05, -0.03], [L * 0.6, -0.04]], W, 0.02), o.mid); t.rotation.y = a; ft.add(t); }
  ft.add(mesh(chamfer([[0.05, 0], [-L * 0.65, 0.02], [-L * 0.1, W * 0.8]], W * 0.8, 0.02), o.mid));                                      // 뒤 발톱
}

/**
 * 빙창 보행기 (5.x 다시 지음, 「사냥매」 틀): 앞으로 숙인 날렵한 쐐기 몸통이 긴 새 다리 위에 얹혀 있다.
 * 눈빛 흰 장갑판 아래로 어두운 뼈대가 비치고, 옆구리를 따라 하늘빛 줄이 흐른다.
 * 앞에는 뾰족한 감지 머리(눈 틈 하나), 등에는 뒤로 누운 얼음 지느러미, 오른쪽 옆구리 아래로 빛 고리를 두른 긴 얼음 창.
 */
function borLancer(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph;
  const armor = snow(0xc8d6e2), mid = snow(0x8699ab), frame = snow(0x36414d), jnt = snow(0x1e252d), glow = glowMat(0x9fd8ff, 2.8), iceM = ice(0xbfe8ff);
  const p = ph >= 0 ? ph * TAU : 0, walk = ph >= 0;
  const y = 1.98 + (walk ? Math.cos(2 * p) * 0.05 : 0);
  const body = new THREE.Group(); body.position.set(k.n(0, -0.16, 0.26), y - k.on * 0.08, 0); body.rotation.set(walk ? Math.sin(p) * 0.03 : 0, 0, k.n(-0.1, 0.06, -0.2) + (walk ? Math.sin(2 * p) * 0.015 : 0)); g.add(body);
  // 뼈대 쐐기 + 등 장갑 + 옆 장갑 (밝은 판이 어두운 뼈대를 덮는다)
  body.add(mesh(chamfer([[0.95, 0.02], [0.4, 0.32], [-0.5, 0.36], [-0.95, 0.12], [-0.78, -0.22], [0.3, -0.28]], 0.74, 0.06), frame));
  body.add(mesh(chamfer([[0.88, 0.13], [0.28, 0.42], [-0.55, 0.45], [-0.9, 0.27], [-0.38, 0.23], [0.32, 0.19]], 0.5, 0.05), armor));
  for (const s of [-1, 1]) {
    const sp = mesh(chamfer([[0.7, 0.14], [0.18, 0.33], [-0.68, 0.3], [-0.84, 0.03], [-0.32, -0.23], [0.46, -0.18]], 0.07, 0.02), armor, 0, 0, s * 0.4); sp.rotation.x = s * 0.12; body.add(sp);
    body.add(lit(boxG(0.95, 0.028, 0.028), glow, -0.08, 0.05, s * 0.445));                                                  // 옆 빛 줄
  }
  body.add(lit(boxG(0.7, 0.025, 0.03), glow, -0.15, 0.47, 0));                                                              // 등줄기 빛
  // 머리: 뾰족한 감지 머리 + 덮개 + 눈 틈 하나
  const head = new THREE.Group(); head.position.set(0.92, 0.04, 0); body.add(head);
  head.add(mesh(chamfer([[0.52, -0.02], [0.12, 0.16], [-0.16, 0.11], [-0.14, -0.14], [0.26, -0.14]], 0.32, 0.04), mid));
  head.add(mesh(chamfer([[0.42, 0.05], [0.1, 0.19], [-0.14, 0.15], [0.02, 0.08]], 0.24, 0.03), armor));
  head.add(lit(boxG(0.1, 0.035, 0.3), glow, 0.33, 0.03, 0));
  for (const s of [-1, 1]) { const f = mesh(chamfer([[0.1, 0], [-0.25, 0.1], [-0.3, 0.02]], 0.03, 0.01), armor, -0.05, 0.08, s * 0.2); f.rotation.x = s * 0.5; head.add(f); } // 귀 날개
  // 등의 얼음 지느러미 (뒤로 눕는다)
  for (let i = 0; i < 3; i++) { const c = mesh(new THREE.OctahedronGeometry(0.09, 0).scale(1.3, 2.7 - i * 0.6, 0.55), iceM, 0.05 - i * 0.3, 0.6 - i * 0.05, 0); c.rotation.z = 0.7; body.add(c); }
  // 꼬리 날 (균형추)
  body.add(mesh(chamfer([[-0.82, 0.24], [-1.16, 0.42], [-1.2, 0.35], [-0.88, 0.02]], 0.14, 0.03), mid));
  // 오른쪽 옆구리 아래 얼음 창: 받침 → 대 → 빛 고리 셋 → 얼음 창날
  const lz = 0.5, lance = new THREE.Group(); lance.position.x = k.n(0, -0.42, 0.6); body.add(lance);   // 창을 뒤로 당겼다가 길게 찌른다
  body.add(mesh(chamfer([[0.5, 0], [0.22, 0.1], [-0.42, 0.08], [-0.46, -0.11], [0.36, -0.13]], 0.17, 0.03), mid, 0, -0.24, lz));
  strut(lance, V(0.3, -0.26, lz), V(1.42, -0.3, lz), 0.05, 0.04, frame);
  for (let i = 0; i < 3; i++) lance.add(lit(new THREE.TorusGeometry(0.085 - i * 0.008, 0.016, 6, 16).rotateY(Math.PI / 2), glow, 0.7 + i * 0.27, -0.28 - i * 0.01, lz));
  lance.add(mesh(new THREE.OctahedronGeometry(0.12, 0).scale(3.1, 1, 0.8), iceM, 1.64, -0.31, lz));
  // 새 다리 둘
  const plate: P2[] = [[-0.12, 0.2], [0.65, 0.16], [1.02, 0.03], [0.88, -0.12], [0.08, -0.18]];
  for (const s of [-1, 1]) raptorLeg(g, ph, s, { hip: V(-0.1, y - 0.2, s * 0.52), footX: 0.12, thigh: 0.84, shin: 0.88, meta: 0.62, stride: 0.38, lift: 0.22, plate, plateW: 0.24, r: 0.095, toe: 0.42, toeW: 0.09, armor, mid, frame, joint: jnt, glow });
  return g;
}

/** 한파 박격포: 무한궤도 위 넓은 차체, 하늘로 선 굵은 포통 둘, 뒤에 하늘빛 냉각 탱크 */
function borMortar(): THREE.Group {
  const g = new THREE.Group(); const body = snow(0xb0c0ce), dark = snow(0x3e4c5a), glow = glowMat(0x9fd8ff, 2.6);
  for (const s of [-1, 1]) {
    g.add(mesh(boxG(2.4, 0.55, 0.5), dark, 0, 0.32, s * 0.85));
    for (let i = 0; i < 4; i++) g.add(mesh(cylG(0.22, 0.54, 10).rotateX(Math.PI / 2), snow(0x56646f), -0.9 + i * 0.6, 0.3, s * 0.85));
  }
  g.add(mesh(boxG(2.1, 0.5, 1.4), body, 0, 0.8, 0));
  g.add(mesh(new THREE.ConeGeometry(0.75, 0.5, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.6, 1.3), body, 1.2, 0.75, 0));
  for (const z of [-0.3, 0.3]) {
    g.add(mesh(cylG(0.2, 1.1, 12).rotateZ(-0.5), dark, 0.25, 1.45, z));
    g.add(lit(cylG(0.14, 0.04, 10).rotateZ(-0.5), glow, 0.52, 1.93, z));
  }
  for (const z of [-0.4, 0.4]) { g.add(mesh(sphere(0.3, 0.3, 0.3, 10, 8), body, -0.7, 1.25, z)); g.add(lit(sphere(0.16, 0.16, 0.16, 8, 6), glow, -0.7, 1.45, z)); }
  return g;
}

/** 빙하 거상: 어깨에 빙하 덩이를 얹은 넓은 거대 보행기. 양팔이 굵은 쌍포, 등에서 얼음 결정이 솟는다 */
function borColossus(ph: number): THREE.Group {
  const g = new THREE.Group(); const body = snow(0xc0ced8), dark = snow(0x34404c), glow = glowMat(0x9fd8ff, 3), iceM = ice(0xbfe8ff);
  const sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0; const y = 2.3 + Math.abs(sw) * 0.06;
  g.add(mesh(bumpy(boxG(1.6, 1.3, 1.9), 0.04, 3, 51), body, 0, y, 0));
  g.add(mesh(boxG(0.8, 0.5, 1.0), dark, 0.75, y + 0.25, 0));                                 // 머리 블록
  g.add(lit(boxG(0.06, 0.12, 0.8), glow, 1.17, y + 0.3, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.DodecahedronGeometry(0.55, 0).scale(1.2, 0.8, 1), iceM, -0.1, y + 0.85, s * 0.95));  // 어깨 빙하
    g.add(mesh(sphere(0.4, 0.4, 0.4, 10, 8), dark, 0.1, y + 0.2, s * 1.2));
    for (const dz of [-0.14, 0.14]) {
      g.add(mesh(cylG(0.13, 1.6, 10).rotateZ(-Math.PI / 2), dark, 1.0, y, s * 1.25 + dz));
      g.add(lit(cylG(0.09, 0.04, 8).rotateZ(-Math.PI / 2), glow, 1.82, y, s * 1.25 + dz));
    }
  }
  iceSpikes(g, -0.6, y + 0.65, 0, 6, 0.5, iceM, 2);
  for (const s of [-1, 1]) {
    const k = sw * s * 0.3;
    const hip = V(-0.1, y - 0.6, s * 0.65), knee = V(0.2 + k * 0.3, y - 1.3, s * 0.75), foot = V(-0.05 + k, 0.2, s * 0.8);
    limb(g, hip, knee, 0.32, 0.27, dark, 6); limb(g, knee, foot, 0.27, 0.24, body, 6);
    g.add(mesh(boxG(1.0, 0.3, 0.75), dark, foot.x + 0.1, 0.15, foot.z));
  }
  return g;
}

/* ───────────── 스카디 (서리 사냥꾼): 잿빛 털, 흰 얼음 ───────────── */

/** 설원 추적자: 늑대 가죽 두건을 쓴 몸 숙인 사냥꾼. 등에 짧은 망토, 손에 쇠뇌 */
function skaHunter(ph: number): THREE.Group {
  const g = new THREE.Group(); const coat = snow(0x7e8e9c), pelt = fur(0xb8c0c6), dark = snow(0x343e4a), glow = glowMat(0xe6f6ff, 2.6);
  parka(g, ph, coat, pelt, dark, glow);
  g.add(mesh(new THREE.ConeGeometry(0.12, 0.25, 4).rotateZ(0.2), pelt, 0.0, 1.78, 0.1));     // 늑대 귀
  g.add(mesh(new THREE.ConeGeometry(0.12, 0.25, 4).rotateZ(0.2), pelt, 0.0, 1.78, -0.1));
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 4).rotateZ(-Math.PI / 2), pelt, 0.28, 1.6, 0));  // 주둥이 챙
  g.add(mesh(new THREE.ConeGeometry(0.42, 0.6, 8, 1, true), pelt, -0.12, 1.05, 0));           // 망토
  limb(g, V(0.05, 1.25, 0.2), V(0.4, 1.15, 0.12), 0.06, 0.05, coat, 5);
  g.add(mesh(boxG(0.6, 0.08, 0.08), dark, 0.55, 1.15, 0.1));                                   // 쇠뇌 몸
  g.add(mesh(boxG(0.06, 0.04, 0.6), dark, 0.75, 1.15, 0.1));                                   // 활대
  g.add(lit(new THREE.OctahedronGeometry(0.05, 0).scale(3, 1, 1), glow, 0.9, 1.17, 0.1));      // 얼음 화살
  return g;
}

/** 빙판 질주차: 스키 둘 위에 뜬 낮은 쐐기 차체. 뒤에 추진 날개, 위에 쌍 연사포 */
function skaSled(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.55); const body = snow(0x8a98a6), dark = snow(0x343e4a), glow = glowMat(0xe6f6ff, 2.8);
  for (const s of [-1, 1]) {
    g.add(mesh(boxG(2.3, 0.08, 0.2), dark, 0, 0.1, s * 0.6));                                  // 스키
    g.add(mesh(boxG(0.3, 0.08, 0.2).rotateZ(0.5), dark, 1.2, 0.18, s * 0.6));
    for (const x of [-0.6, 0.5]) limb(g, V(x, 0.12, s * 0.6), V(x, y, s * 0.45), 0.04, 0.04, dark, 4);
  }
  g.add(mesh(new THREE.ConeGeometry(0.6, 1.8, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.45, 1.2), body, 0.3, y + 0.15, 0)); // 쐐기 차체
  g.add(mesh(boxG(0.7, 0.3, 0.9), body, -0.7, y + 0.15, 0));
  g.add(lit(boxG(0.5, 0.06, 0.06), glow, -1.0, y + 0.2, 0));
  for (const s of [-1, 1]) g.add(mesh(boxG(0.4, 0.4, 0.04).rotateZ(0.3), dark, -1.05, y + 0.45, s * 0.4)); // 꼬리 날개
  g.add(mesh(cylG(0.2, 0.18, 8), dark, -0.2, y + 0.45, 0));
  for (const dz of [-0.1, 0.1]) { g.add(mesh(cylG(0.05, 0.8, 6).rotateZ(-Math.PI / 2), dark, 0.25, y + 0.55, dz)); g.add(lit(cylG(0.04, 0.03, 6).rotateZ(-Math.PI / 2), glow, 0.66, y + 0.55, dz)); }
  return g;
}

/** 빙창 저격포: 낮은 궤도 차체에 몸의 두 배 길이 레일 포신, 포신을 따라 얼음 결정 가속 고리 */
function skaLance(): THREE.Group {
  const g = new THREE.Group(); const body = snow(0x7e8e9c), dark = snow(0x2e3842), glow = glowMat(0xe6f6ff, 3), iceM = ice(0xdff4ff);
  for (const s of [-1, 1]) {
    g.add(mesh(boxG(2.0, 0.45, 0.4), dark, -0.2, 0.26, s * 0.65));
    for (let i = 0; i < 4; i++) g.add(mesh(cylG(0.18, 0.44, 10).rotateX(Math.PI / 2), snow(0x4a5662), -0.95 + i * 0.5, 0.24, s * 0.65));
  }
  g.add(mesh(boxG(1.7, 0.4, 1.0), body, -0.2, 0.65, 0));
  g.add(mesh(boxG(0.8, 0.35, 0.7), dark, -0.4, 1.0, 0));                                       // 포가
  for (const dz of [-0.09, 0.09]) g.add(mesh(boxG(3.0, 0.08, 0.06), dark, 1.0, 1.1, dz));     // 레일 둘
  for (let i = 0; i < 4; i++) {
    g.add(mesh(new THREE.TorusGeometry(0.18, 0.04, 4, 6).rotateY(Math.PI / 2), iceM, 0.3 + i * 0.6, 1.1, 0));
    g.add(lit(boxG(0.04, 0.03, 0.1), glow, 0.3 + i * 0.6, 1.1, 0));
  }
  g.add(lit(new THREE.OctahedronGeometry(0.08, 0).scale(3, 1, 1), glow, 2.5, 1.1, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.2, 0).scale(1, 2, 1), iceM, -0.75, 1.35, 0.25));
  return g;
}

/** 서리늑대 기갑: 네 발 늑대 기계. 길쭉한 주둥이 머리, 등에 쌍포, 등줄기 얼음 갈기, 내달리는 걸음 */
function skaWolf(ph: number): THREE.Group {
  const g = new THREE.Group(); const body = snow(0x8a98a6), dark = snow(0x2e3842), glow = glowMat(0xe6f6ff, 3), iceM = ice(0xdff4ff);
  const run = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0; const y = 1.35 + Math.abs(run) * 0.08;
  g.add(mesh(bumpy(sphere(1.15, 0.5, 0.55), 0.04, 3, 61), body, 0, y, 0));                     // 몸통
  g.add(mesh(sphere(0.55, 0.55, 0.6), body, 0.85, y + 0.1, 0));                               // 가슴
  // 머리: 앞으로 뻗은 주둥이
  g.add(mesh(boxG(0.5, 0.4, 0.42), dark, 1.45, y + 0.4, 0));
  g.add(mesh(new THREE.ConeGeometry(0.2, 0.6, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), dark, 1.95, y + 0.32, 0));
  for (const z of [-1, 1]) {
    g.add(lit(boxG(0.06, 0.06, 0.1), glow, 1.72, y + 0.5, z * 0.16));
    g.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 4), body, 1.35, y + 0.72, z * 0.14));        // 귀
  }
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.OctahedronGeometry(0.1, 0).scale(1, 3.2 - Math.abs(i - 1) * 0.4, 1).rotateZ(0.5), iceM, 0.7 - i * 0.4, y + 0.6, 0)); // 갈기
  for (const s of [-1, 1]) {                                                                  // 등 쌍포
    g.add(mesh(boxG(0.6, 0.25, 0.25), dark, -0.1, y + 0.55, s * 0.32));
    g.add(mesh(cylG(0.08, 1.0, 8).rotateZ(-Math.PI / 2), dark, 0.6, y + 0.58, s * 0.32));
    g.add(lit(cylG(0.06, 0.03, 8).rotateZ(-Math.PI / 2), glow, 1.11, y + 0.58, s * 0.32));
  }
  limb(g, V(-1.1, y + 0.05, 0), V(-1.7, y + 0.3, 0), 0.14, 0.04, body, 5);                     // 꼬리
  // 네 다리: 앞뒤 엇갈려 내닫기
  for (const [hx, i] of [[0.8, 0], [-0.8, 1]] as const) for (const s of [-1, 1]) {
    const k = (ph >= 0 ? Math.sin(ph * Math.PI * 2 + i * Math.PI + (s > 0 ? 0.4 : 0)) : 0) * 0.35;
    const hip = V(hx, y - 0.2, s * 0.4), knee = V(hx + (i ? -0.25 : 0.2) + k * 0.4, y - 0.75, s * 0.45), foot = V(hx + k, 0.1, s * 0.45);
    limb(g, hip, knee, 0.16, 0.12, dark, 6); limb(g, knee, foot, 0.12, 0.08, body, 6);
    g.add(mesh(boxG(0.3, 0.1, 0.2), dark, foot.x + 0.08, 0.05, foot.z));
  }
  return g;
}

/* ───────────── 강철 기원 공용 (4.32): 모서리 둥근 장갑판·궤도·병사 ───────────── */

/** 모서리를 둥글린 상자 (r: 모서리 반지름) */
const rbox = (x: number, y: number, z: number, r = Math.min(x, y, z) * 0.18) => new RoundedBoxGeometry(x, y, z, 3, r);
/** 도장 강철: 광택 조금, 매끈한 면 */
const steel = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48, metalness: 0.55 }));
const rubber = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.9, metalness: 0.1 }));
interface Livery { hull: number; dark: number; trim: number; glow: number }

/** 장갑판 이음새: 몸통 위에 얇은 홈 n 줄 */
function panelLines(g: THREE.Group, m: THREE.Material, x0: number, x1: number, y: number, w: number, n: number): void {
  for (let i = 0; i < n; i++) g.add(mesh(boxG(0.025, 0.02, w), m, x0 + ((x1 - x0) * (i + 0.5)) / n, y, 0));
}
/** 궤도 한 쪽: 둥근 띠 + 보기륜 + 앞뒤 구동륜 + 위 덮개 */
function trackSide(g: THREE.Group, len: number, z: number, h: number, wd: number, L: Livery): void {
  const belt = rubber(), hub = steel(L.dark);
  g.add(mesh(rbox(len, h, wd, h * 0.45), belt, 0, h / 2, z));
  const n = Math.max(3, Math.round(len / (h * 0.75)));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + h * 0.5 + (i * (len - h)) / (n - 1);
    g.add(mesh(cylG(h * 0.34, wd * 1.04, 16).rotateX(Math.PI / 2), hub, x, h * 0.42, z));
  }
  g.add(mesh(rbox(len * 1.02, 0.06, wd * 1.15, 0.02), steel(L.hull), 0, h + 0.03, z));   // 흙받이
}
/** 바퀴 한 쌍씩: 타이어 + 휠 + 허브 */
function wheelSet(g: THREE.Group, xs: number[], z: number, r: number, L: Livery): void {
  for (const x of xs) for (const s of [-1, 1]) {
    g.add(mesh(new THREE.TorusGeometry(r * 0.72, r * 0.3, 10, 20), rubber(), x, r, s * z));
    g.add(mesh(cylG(r * 0.5, r * 0.5, 16).rotateX(Math.PI / 2), steel(L.dark), x, r, s * z));
    g.add(mesh(cylG(r * 0.18, r * 0.56, 8).rotateX(Math.PI / 2), steel(L.trim), x, r, s * z));
  }
}
/** 포신: 굵기 둘(근본·끝) + 포구 제퇴기 */
function barrel(g: THREE.Group, x0: number, y: number, z: number, len: number, r: number, m: THREE.Material, brake = true): void {
  g.add(mesh(new THREE.CylinderGeometry(r * 0.85, r, len, 18).rotateZ(-Math.PI / 2), m, x0 + len / 2, y, z));
  g.add(mesh(cylG(r * 1.25, len * 0.18, 18).rotateZ(-Math.PI / 2), m, x0 + len * 0.12, y, z));         // 포신 덮개
  if (brake) g.add(mesh(rbox(len * 0.12, r * 2.4, r * 2.6, r * 0.4), m, x0 + len, y, z));
}
/** 장갑 보병: 다리·몸통·어깨 보호대·헬멧(빛나는 바이저)·등짐. 돌려주는 값 = 어깨 높이 */
function trooper(g: THREE.Group, ph: number, L: Livery, opt: { bulk?: number; pack?: 'drop' | 'jet' | 'plain' } = {}): number {
  const b = opt.bulk ?? 1; const armor = steel(L.hull), dark = steel(L.dark), glow = glowMat(L.glow, 2.6);
  const [dx, up] = gait(ph, 0, 1, 0.2, 0.08);
  for (const s of [-1, 1]) {
    const hip = V(0, 0.82, s * 0.15 * b), knee = V(0.08 + s * dx * 0.5, 0.45 + (s > 0 ? up : 0), s * 0.16 * b), foot = V(s * dx, 0.06, s * 0.17 * b);
    limb(g, hip, knee, 0.1 * b, 0.09 * b, dark, 8); limb(g, knee, foot, 0.09 * b, 0.07 * b, dark, 8);
    g.add(mesh(rbox(0.12 * b, 0.2, 0.12 * b, 0.04), armor, knee.x + 0.06, knee.y, knee.z));             // 무릎 보호대
    g.add(mesh(rbox(0.3 * b, 0.1, 0.14 * b, 0.04), dark, foot.x + 0.06, 0.05, foot.z));                // 군화
  }
  g.add(mesh(rbox(0.36 * b, 0.36, 0.42 * b, 0.06), dark, 0, 0.98, 0));                                   // 허리
  g.add(mesh(rbox(0.42 * b, 0.5, 0.52 * b, 0.09), armor, 0.02, 1.32, 0));                                // 가슴판
  g.add(lit(boxG(0.02, 0.05, 0.2 * b), glow, 0.24 * b, 1.4, 0));                                          // 가슴 표시등
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.17 * b, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.8, 1), armor, 0, 1.55, s * 0.3 * b)); // 어깨
  g.add(mesh(sphere(0.17, 0.18, 0.16), armor, 0.03, 1.78, 0));                                           // 헬멧
  g.add(lit(new THREE.SphereGeometry(0.165, 18, 8, -0.9, 1.8, 1.2, 0.5).rotateY(0), glow, 0.04, 1.78, 0)); // 바이저
  if (opt.pack === 'jet') {
    g.add(mesh(rbox(0.26, 0.5, 0.5 * b, 0.06), dark, -0.3 * b, 1.35, 0));
    for (const s of [-1, 1]) {
      g.add(mesh(cylG(0.1, 0.42, 16), armor, -0.42 * b, 1.25, s * 0.18 * b));
      g.add(lit(new THREE.ConeGeometry(0.08, 0.35, 12).rotateX(Math.PI), glowMat(0x9fe8ff, 3.2), -0.42 * b, 0.86, s * 0.18 * b));
    }
  } else {
    g.add(mesh(rbox(0.22, 0.44, 0.4 * b, 0.05), dark, -0.3 * b, 1.32, 0));                                 // 등짐
    if (opt.pack === 'drop') g.add(lit(cylG(0.05, 0.3, 12).rotateX(Math.PI / 2), glow, -0.42 * b, 1.22, 0));
  }
  return 1.5;
}
/** 들고 있는 팔: 어깨 → 손(무기 손잡이) */
function gunArms(g: THREE.Group, L: Livery, grip: THREE.Vector3, b = 1): void {
  const armor = steel(L.hull), dark = steel(L.dark);
  for (const s of [-1, 1]) {
    const sh = V(0.02, 1.5, s * 0.3 * b), hand = grip.clone().add(V(s > 0 ? 0 : 0.22, 0, -s * 0.04));
    const el = sh.clone().lerp(hand, 0.5).add(V(-0.08, -0.14, s * 0.05));
    limb(g, sh, el, 0.08 * b, 0.07 * b, armor, 8); limb(g, el, hand, 0.07 * b, 0.06 * b, dark, 8);
  }
}

/* ───────────── 보행기 공용 (5.26): 모서리 깎인 판 · 관절 계산 · 땅을 딛는 걸음 ───────────── */
/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑은 모서리 깎인 판 (두께 방향 가운데 정렬) */
function wkPrism(pts: P2[], w: number, bevel = 0.04): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const d = Math.max(0.01, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -d / 2); geo.computeVertexNormals(); return geo;
}
/** 위에서 본 윤곽(x 앞, z 옆)을 높이 h 로 세운 판 (높이 방향 가운데 정렬) */
function wkSlab(pts: P2[], h: number, bevel = 0.04): THREE.BufferGeometry {
  return wkPrism(pts.map(([x, z]) => [x, -z] as P2), h, bevel).rotateX(-Math.PI / 2);
}
/** a→b 사이에 눕힌 판: 윤곽 u(0~1 길이 비율)·v(up 쪽 두께), 폭 w 는 길이·up 에 수직인 방향 */
function wkStrut(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material, up: THREE.Vector3, bevel = 0.03): THREE.Mesh {
  const d = b.clone().sub(a), len = d.length(), X = d.normalize();
  const Y = up.clone().addScaledVector(X, -up.dot(X)).normalize(), Z = X.clone().cross(Y);
  const o = mesh(wkPrism(pts.map(([u, v]) => [u * len, v] as P2), w, bevel), m);
  o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); g.add(o); return o;
}
/** 두 점을 잇는 가는 원기둥 (피스톤·포신) */
function wkRod(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material, seg = 8): THREE.Mesh {
  const d = b.clone().sub(a), o = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o); return o;
}
/** 관절 축 n 둘레의 빛 고리 */
function wkRing(g: THREE.Object3D, p: THREE.Vector3, n: THREE.Vector3, r: number, m: THREE.Material, t = 0.025): THREE.Mesh {
  const o = lit(new THREE.TorusGeometry(r, t, 3, 14), m); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 0, 1), n.clone().normalize()); g.add(o); return o;
}
/** 두 마디 관절 풀이: 엉덩이·발 사이 무릎 자리 (pole 쪽으로 굽는다) */
function wkKnee(hip: THREE.Vector3, foot: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3): THREE.Vector3 {
  const d = foot.clone().sub(hip), dist = THREE.MathUtils.clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3), n = d.normalize();
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  return hip.clone().addScaledVector(n, a).addScaledVector(p, h);
}
/** 딛는 걸음: 위상의 duty 동안 발이 땅에 붙어 뒤로 밀리고, 나머지 동안 들려 앞으로 간다. [앞뒤, 들림] (서 있으면 0) */
function wkStep(ph: number, off: number, stride: number, lift: number, duty = 0.62): [number, number] {
  if (ph < 0 || ph >= 1) return [0, 0];
  const p = (((ph + off) % 1) + 1) % 1;
  if (p < duty) return [stride * (0.5 - p / duty), 0];
  const q = (p - duty) / (1 - duty);
  return [stride * (-0.5 + (1 - Math.cos(Math.PI * q)) / 2), lift * Math.sin(Math.PI * q)];
}
/** 층마다 윤곽(x 앞, z 옆)과 높이를 준 깎인 덩어리: 윤곽 사이를 잇는 볼록 껍질 (위로 좁아지면 비탈진 장갑판이 된다) */
function wkHull(rings: Array<[P2[], number, number?]>): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const [ring, y, k = 1] of rings) for (const [x, z] of ring) pts.push(V(x * k, y, z * k));
  const geo = new ConvexGeometry(pts); geo.computeVertexNormals(); return geo;
}
/** 닫힌 윤곽을 따라 빛나는 이음줄 (idx: 그릴 변 번호들, 없으면 전부) */
function wkOutline(g: THREE.Object3D, ring: P2[], y: number, k: number, r: number, m: THREE.Material, idx?: number[]): void {
  for (const i of idx ?? ring.map((_, j) => j)) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    wkSeam(g, V(x0 * k, y, z0 * k), V(x1 * k, y, z1 * k), r, m);
  }
}
/** 빛나는 이음줄: a→b 를 잇는 가는 막대 */
function wkSeam(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): void {
  const d = b.clone().sub(a), o = lit(new THREE.BoxGeometry(r, d.length(), r), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o);
}

/* ───────────── 발키리-07 (궤도 강하대): 밝은 회백 장갑, 하늘빛 ───────────── */
const VK: Livery = { hull: 0xc2c7cc, dark: 0x4e5964, trim: 0x8a96a2, glow: 0x4fd1e8 };

/** 충격 소총병: 강하 등짐을 멘 보병. 총열 아래 하늘빛 충격 코일 */
function vkRifleman(ph: number): THREE.Group {
  const g = new THREE.Group(); trooper(g, ph, VK, { pack: 'drop' });
  const grip = V(0.42, 1.28, 0.12); gunArms(g, VK, grip);
  g.add(mesh(rbox(0.9, 0.14, 0.12, 0.04), steel(VK.dark), 0.62, 1.3, 0.12));
  g.add(mesh(rbox(0.22, 0.2, 0.08, 0.03), steel(VK.hull), 0.45, 1.2, 0.12));                             // 탄창
  for (let i = 0; i < 3; i++) g.add(lit(new THREE.TorusGeometry(0.06, 0.018, 6, 14).rotateY(Math.PI / 2), glowMat(VK.glow, 2.8), 0.78 + i * 0.1, 1.24, 0.12));
  return g;
}
/** 궤도 저격수: 두건 망토, 몸보다 긴 레일 저격총, 빛나는 조준경 */
function vkSniper(ph: number): THREE.Group {
  const g = new THREE.Group(); trooper(g, ph, VK, { pack: 'plain' });
  const cloak = kitMat(new THREE.MeshStandardMaterial({ color: 0x6a747c, roughness: 0.95, side: THREE.DoubleSide }));
  g.add(mesh(new THREE.ConeGeometry(0.46, 0.95, 16, 1, true), cloak, -0.1, 1.3, 0));
  g.add(mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), cloak, 0, 1.82, 0));
  const grip = V(0.4, 1.42, 0.1); gunArms(g, VK, grip);
  g.add(mesh(rbox(1.5, 0.1, 0.09, 0.03), steel(VK.dark), 0.8, 1.46, 0.1));
  for (const dy of [-0.05, 0.05]) g.add(mesh(boxG(0.9, 0.025, 0.03), steel(VK.trim), 1.1, 1.46 + dy, 0.1));
  g.add(mesh(cylG(0.05, 0.3, 14).rotateZ(-Math.PI / 2), steel(VK.dark), 0.55, 1.6, 0.1));               // 조준경
  g.add(lit(cylG(0.04, 0.02, 12).rotateZ(-Math.PI / 2), glowMat(VK.glow, 3), 0.71, 1.6, 0.1));
  return g;
}
/** 점프 강습병: 쌍 분사 등짐으로 떠 있다. 한 손 산탄총, 한 손 칼날 */
function vkJumper(ph: number): THREE.Group {
  const out = new THREE.Group(); const g = new THREE.Group(); out.add(g);
  trooper(g, ph >= 0 ? 0.25 : -1, VK, { pack: 'jet' });
  g.position.y = hoverY(ph, 0.45); g.rotation.z = -0.15;
  limb(g, V(0.02, 1.5, 0.3), V(0.4, 1.25, 0.35), 0.08, 0.07, steel(VK.hull), 8);
  g.add(mesh(rbox(0.6, 0.14, 0.14, 0.04), steel(VK.dark), 0.65, 1.25, 0.35));
  limb(g, V(0.02, 1.5, -0.3), V(0.35, 1.2, -0.38), 0.08, 0.07, steel(VK.hull), 8);
  g.add(lit(new THREE.ConeGeometry(0.05, 0.6, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3), glowMat(VK.glow, 2.6), 0.68, 1.2, -0.38));
  return out;
}
/** 중장 강하병 (5.26 다시 지음): 강하 포드를 그대로 몸통 삼은 네 다리 장갑 운반기.
 *  - 어두운 방열 밑판 위에 밝게 깎인 포드 덮개(팔각 돔), 이음새를 두른 하늘빛 줄, 등엔 해치 고리
 *  - 턱 밑에 짧은 쌍열포, 등 양옆에 미사일 상자, 꽁무니에 역추진 분사구 둘
 *  - 짧고 단단한 네 다리: 무릎이 몸보다 솟고 정강이가 바깥으로 뻗는다. 대각선 두 짝씩 번갈아 딛는다 */
const VK_POD: P2[] = [[0.78, 0], [0.55, 0.42], [-0.45, 0.5], [-0.72, 0.28], [-0.72, -0.28], [-0.45, -0.5], [0.55, -0.42]];
function vkHeavy(ph: number): THREE.Group {
  const out = new THREE.Group(), g = new THREE.Group(); out.add(g);
  const armor = steel(VK.hull), dark = steel(VK.dark), trim = steel(VK.trim), soot = steel(0x2c3137), glow = glowMat(VK.glow, 2.8);
  const walk = ph >= 0 && ph < 1;
  const y = 1.02 + (walk ? 0.035 * Math.cos(ph * TAU * 2) : 0);
  // 포드 몸통: 그을린 방열 밑판 → 어두운 허리띠 → 밝은 팔각 돔
  g.add(mesh(wkHull([[VK_POD, -0.4, 0.45], [VK_POD, -0.16, 0.98]]), soot, 0, y, 0));
  g.add(mesh(wkHull([[VK_POD, -0.16, 1.02], [VK_POD, -0.02, 1.02]]), dark, 0, y, 0));
  g.add(mesh(wkHull([[VK_POD, -0.02, 0.98], [VK_POD, 0.16, 0.92], [VK_POD.map(([x, z]) => [x - 0.08, z] as P2), 0.4, 0.58]]), armor, 0, y, 0));
  wkOutline(g, VK_POD, y - 0.02, 1.0, 0.03, glow);
  // 해치 고리
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 8), trim, -0.12, y + 0.42, 0));
  g.add(lit(new THREE.TorusGeometry(0.25, 0.02, 3, 16).rotateX(Math.PI / 2), glow, -0.12, y + 0.41, 0));
  // 턱 밑 쌍열포
  g.add(mesh(wkPrism([[0.22, -0.12], [0.24, 0.08], [-0.1, 0.14], [-0.2, -0.1]], 0.4, 0.04), dark, 0.72, y - 0.12, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.5, 8).rotateZ(-Math.PI / 2), dark, 1.1, y - 0.1, s * 0.1));
    g.add(lit(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8).rotateZ(-Math.PI / 2), glow, 1.36, y - 0.1, s * 0.1));
  }
  g.add(lit(new THREE.BoxGeometry(0.03, 0.04, 0.32), glow, 0.62, y + 0.3, 0));                                                              // 눈줄
  // 미사일 상자 (앞면에 발사관 넷)
  for (const s of [-1, 1]) {
    g.add(mesh(wkHull([[[[0.22, 0.12], [-0.34, 0.14], [-0.34, -0.14], [0.22, -0.12]], 0], [[[0.12, 0.1], [-0.32, 0.11], [-0.32, -0.11], [0.12, -0.1]], 0.2]]), trim, -0.32, y + 0.2, s * 0.42));
    for (const dz of [-0.05, 0.05]) g.add(lit(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 6).rotateZ(Math.PI / 2), glow, -0.12, y + 0.3, s * 0.42 + dz));
  }
  // 역추진 분사구
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.16, 8).rotateZ(Math.PI / 2), dark, -0.78, y - 0.05, s * 0.18));
    g.add(lit(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 8).rotateZ(Math.PI / 2), glow, -0.86, y - 0.05, s * 0.18));
  }
  // 네 다리: 왼앞·오른뒤 / 오른앞·왼뒤 두 짝씩
  for (const fx of [1, -1]) for (const s of [-1, 1]) {
    const [dx, up] = wkStep(ph, fx * s > 0 ? 0 : 0.5, 0.5, 0.22);
    const hip = V(fx * 0.4, y - 0.04, s * 0.38), foot = V(fx * 0.9 + dx, up, s * 0.84);
    const knee = wkKnee(hip, foot, 0.72, 1.45, V(0, 1, 0));
    const n = knee.clone().sub(hip).cross(foot.clone().sub(knee)).normalize(), o = V(0, 0.4, s).normalize();
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 8), dark, hip.x, hip.y, hip.z));
    wkStrut(g, hip, knee, [[0, 0.08], [0.12, 0.13], [0.8, 0.11], [1, 0.05], [1, -0.05], [0.8, -0.09], [0.1, -0.1], [0, -0.06]], 0.18, armor, V(0, 1, 0));
    const kj = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 8), dark); kj.position.copy(knee); kj.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(kj);
    wkRing(g, knee.clone().addScaledVector(n, 0.115 * s * fx), n, 0.085, glow, 0.018);
    // 정강이: 무릎에서 뾰족한 발톱 끝까지 가늘어지고, 아래쪽 반은 밝은 장화 판
    const ank = foot.clone().add(V(0, 0.3, 0));
    wkStrut(g, knee, ank, [[0, 0.08], [0.1, 0.09], [1, 0.045], [1, -0.04], [0.1, -0.065], [0, -0.055]], 0.12, dark, o);
    wkStrut(g, knee.clone().lerp(ank, 0.45), foot.clone().add(V(0, 0.1, 0)), [[0, 0.06], [0.15, 0.11], [0.75, 0.08], [1, 0], [0.8, -0.05], [0, -0.05]], 0.15, armor, o);
    wkSeam(g, knee.clone().lerp(ank, 0.1).addScaledVector(o, 0.06), knee.clone().lerp(ank, 0.4).addScaledVector(o, 0.055), 0.022, glow);
    wkRod(g, hip.clone().lerp(knee, 0.4), knee.clone().lerp(ank, 0.3), 0.025, 0.025, trim, 6);                                            // 피스톤
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.004, 0.3, 6), dark, foot.x, foot.y + 0.15, foot.z));                                    // 발톱
  }
  return out;
}

/* ───────────── 에반 (5.21 「잠식된 소대장」, 모델 다시 지음): 감염된 정찰 소대.
 * 사람 몸이 군체에 먹혀 "변한" 모습: 한쪽 어깨·팔이 검붉은 살덩이와 검은 윤기 갑각으로 부풀고, 헬멧은 쪼개져 안에서 살이 밀고 나온다.
 * 결정은 보석이 아니라 굳은 수액: 살에서 돋은 둥글고 반투명한 호박빛 물집이 안에서부터 은은히 빛난다.
 * 바랜 올리브 군복·멜빵·헬멧 테 한 조각씩은 남겨 "옛 군인"임을 알아보게 한다 ───────────── */
const EVL: Livery = { hull: 0x4e4a3c, dark: 0x1c1a16, trim: 0x6a6450, glow: 0xe0a040 };
/** 에반 병력 재질 한 벌 (모두 제 색을 지킨다) */
function evKit() {
  const std = (o: THREE.MeshStandardMaterialParameters) => kitMat(new THREE.MeshStandardMaterial(o));
  return {
    cloth: std({ color: 0x5a5a3e, roughness: 0.95, metalness: 0.02 }),                 // 바랜 올리브 군복
    strap: std({ color: 0x3b2f22, roughness: 0.8, metalness: 0.05 }),                  // 가죽 멜빵·허리띠
    boot: std({ color: 0x24201b, roughness: 0.75, metalness: 0.1 }),
    helm: steel(EVL.hull),                                                             // 헬멧 테
    gun: steel(EVL.dark),
    husk: std({ color: 0x17111a, roughness: 0.16, metalness: 0.35 }),                  // 검은 윤기 갑각
    flesh: std({ color: 0x5a2a24, roughness: 0.55, metalness: 0.04 }),                 // 검붉은 살덩이
    flesh2: std({ color: 0x3c1f30, roughness: 0.5, metalness: 0.04 }),                 // 보랏빛 검은 살
    membrane: std({ color: 0x5a2838, emissive: 0x2a0810, emissiveIntensity: 0.3, roughness: 0.3, metalness: 0.02 }), // 부푼 포자낭 껍질
    sap: std({ color: 0xa65a22, emissive: 0x7a3410, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.74 }), // 굳은 수액
    core: glowMat(0xe0903a, 2.0),                                                      // 수액 안쪽 빛
  };
}
type EvKit = ReturnType<typeof evKit>;
/** 모서리 둥근 상자 (작은 부품은 마디를 줄여 가볍게) */
const evBox = (x: number, y: number, z: number, r: number, seg = 1) => new RoundedBoxGeometry(x, y, z, seg, r);
/** 걷기 위상: 0~1 만 걸음으로 보고, 나머지(멈춤·다른 자세)는 가만히 */
const evWalk = (ph: number) => (ph >= 0 && ph < 1 ? ph : -1);
/** 숨쉬듯 부풀었다 줄었다 */
const evBreath = (w: number, a = 0.06, k = 1) => (w >= 0 ? 1 + Math.sin(w * TAU * k) * a : 1);

/** 굳은 수액 물집 하나: 둥글고 반투명한 껍질 + 안쪽에서 빛나는 심 */
function sapBead(g: THREE.Group, K: EvKit, x: number, y: number, z: number, r: number, sq = 0.88): void {
  const big = r > 0.12;
  g.add(mesh(sphere(r, r * sq, r, big ? 14 : 12, big ? 10 : 8), K.sap, x, y, z));
  g.add(lit(sphere(r * 0.5, r * 0.45, r * 0.5, 8, 5), K.core, x, y - r * 0.08, z));
}
/** 물집 무더기: 큰 것 하나에 작은 것들이 붙어 자란다 */
function sapCluster(g: THREE.Group, K: EvKit, x: number, y: number, z: number, n: number, r: number, seed = 0): void {
  sapBead(g, K, x, y, z, r);
  for (let i = 1; i < n; i++) {
    const a = seed + i * 2.4, k = 0.62 - i * 0.08;
    sapBead(g, K, x + Math.cos(a) * r * 0.95, y - r * 0.25 + (i % 2) * r * 0.2, z + Math.sin(a) * r * 0.95, r * k);
  }
}
/** 울퉁불퉁한 살덩이 */
function fleshLump(g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, seed = 0, s = 1, amp = 0.2, f?: number): THREE.Mesh {
  const big = sx > 0.5, rAvg = (sx + sy + sz) / 3;
  const o = mesh(bumpy(sphere(sx * s, sy * s, sz * s, big ? 22 : 14, big ? 16 : 10), amp, f ?? 3.2 / rAvg, seed), m, x, y, z); g.add(o); return o;
}
/** 점들을 부드럽게 잇는 살 관·핏줄 */
function fleshTube(g: THREE.Group, m: THREE.Material, pts: THREE.Vector3[], r: number, seg = 12, radial = 6): void {
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, radial), m));
}
/** 갑각 판: 살 위로 솟은 반쪽 껍데기. n 방향(바깥)으로 엎어 놓는다 */
function huskShell(g: THREE.Group, m: THREE.Material, p: THREE.Vector3, n: THREE.Vector3, sx: number, sy: number, sz: number, spin = 0): void {
  const o = mesh(new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2).scale(sx, sy, sz), m);
  o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().normalize());
  o.rotateY(spin); g.add(o);
}
/** a→b 팔다리를 따라 덮인 갑각 판 (바깥쪽 out 으로 조금 비켜) */
function shellAlong(g: THREE.Group, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, out: THREE.Vector3): void {
  const d = b.clone().sub(a), len = d.length();
  const o = mesh(bumpy(sphere(r, len * 0.42, r * 0.8, 12, 8), 0.06, 5, len * 10), m);
  o.position.copy(a).addScaledVector(d, 0.5).addScaledVector(out.clone().normalize(), r * 0.35);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o);
}
/** 두 다리 (군복 바지 + 군화). 왼다리(-z) 정강이는 갑각에 먹혔다. stride·lift 는 걸음 폭·발 드는 높이 */
function evLegs(g: THREE.Group, K: EvKit, w: number, hx: number, hy: number, hz: number, L: number, stride: number, lift: number, bend = V(1, 0, 0)): void {
  for (const s of [-1, 1]) {
    const [dx, up] = gait(w, 0, s, stride, lift);
    const hip = V(hx, hy, s * hz), ankle = V(hx + dx, 0.1 + up, s * (hz + 0.02));
    const knee = joint(hip, ankle, L, L, bend);
    limb(g, hip, knee, 0.1, 0.088, K.cloth, 6);
    limb(g, knee, ankle, 0.085, 0.066, s < 0 ? K.husk : K.cloth, 6);
    g.add(mesh(evBox(0.28, 0.12, 0.14, 0.04), K.boot, ankle.x + 0.05, up + 0.06, ankle.z));
    if (s < 0) fleshLump(g, K.flesh, knee.x, knee.y, knee.z, 0.12, 0.13, 0.11, 5);   // 무릎을 덮은 살덩이
  }
}
/** 쪼개진 헬멧 머리: 오른쪽(+z)은 헬멧 반쪽과 테가 남고, 왼쪽(-z)은 살이 밀고 나와 수액 물집이 맺혔다 */
function evHead(g: THREE.Group, K: EvKit, x: number, y: number, z: number, tilt = 0): void {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.z = tilt; g.add(h);
  h.add(mesh(sphere(0.13, 0.15, 0.13, 16, 12), K.flesh2, 0.02, 0, 0));                                   // 머리 (살)
  const helm = mesh(new THREE.SphereGeometry(0.178, 16, 8, 0, Math.PI * 1.05, 0, Math.PI * 0.55), K.helm, 0, 0.02, 0.01);
  helm.rotation.x = 0.22; h.add(helm);                                                                     // 남은 헬멧 반쪽 (비뚤어짐)
  const rim = mesh(new THREE.TorusGeometry(0.18, 0.022, 6, 14, Math.PI * 1.05).rotateX(Math.PI / 2), K.helm, 0, 0.0, 0.01);
  rim.rotation.x = 0.22; h.add(rim);                                                                       // 헬멧 테
  fleshLump(h, K.flesh, -0.03, 0.08, -0.08, 0.09, 0.13, 0.085, 13);                                        // 헬멧을 쪼개고 나온 살
  huskShell(h, K.husk, V(-0.07, 0.15, -0.05), V(-0.4, 1, -0.6), 0.1, 0.06, 0.08);
  sapBead(h, K, -0.03, 0.19, -0.11, 0.06);                                                                 // 정수리 수액 물집
  sapBead(h, K, 0.1, 0.03, -0.09, 0.04);                                                                   // 눈자리를 덮은 물집
  h.add(lit(sphere(0.028, 0.022, 0.028, 6, 4), K.core, 0.135, 0.01, 0.06));                                // 남은 눈의 호박빛
}

/** 감염된 병사 윗몸 (서 있는 자세): 군복 상의·멜빵, 부푼 왼어깨(-z), 등에 번진 살과 물집. 돌려주는 값 = 왼·오른 어깨 자리 */
function evTorso(g: THREE.Group, K: EvKit, w: number, b = 1, seed = 0): { L: THREE.Vector3; R: THREE.Vector3 } {
  const br = evBreath(w, 0.05, 2);
  g.add(mesh(evBox(0.34 * b, 0.3, 0.4 * b, 0.07), K.cloth, 0, 0.98, 0));                                  // 허리
  g.add(mesh(evBox(0.37 * b, 0.07, 0.43 * b, 0.02), K.strap, 0, 1.08, 0));                                // 허리띠
  g.add(mesh(evBox(0.12, 0.14, 0.1, 0.03), K.strap, 0.17 * b, 1.02, 0.13 * b));                           // 탄입대
  g.add(mesh(evBox(0.4 * b, 0.52, 0.48 * b, 0.1, 2), K.cloth, 0.02, 1.34, 0));                               // 군복 상의
  const st = mesh(boxG(0.03, 0.72, 0.075), K.strap, 0.225 * b, 1.33, 0); st.rotation.x = 0.62; g.add(st); // 가슴을 가로지른 멜빵
  g.add(mesh(new THREE.SphereGeometry(0.15 * b, 14, 8, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.75, 1), K.cloth, 0, 1.55, 0.27 * b)); // 오른 어깨 (군복 그대로)
  // 왼어깨: 살덩이로 부풀고 검은 갑각 판이 겹쳐 돋았다
  fleshLump(g, K.flesh, -0.02, 1.56, -0.3 * b, 0.25 * b, 0.23, 0.23 * b, 21 + seed, br);
  huskShell(g, K.husk, V(0.02, 1.68, -0.3 * b), V(0.15, 1, -0.35), 0.2 * b, 0.13, 0.17 * b, 0.4);
  huskShell(g, K.husk, V(-0.12, 1.6, -0.42 * b), V(-0.3, 0.6, -1), 0.14, 0.09, 0.12, 1.2);
  fleshLump(g, K.flesh2, -0.08, 1.36, -0.2 * b, 0.17, 0.3, 0.15, 27 + seed);                              // 가슴·옆구리로 번진 살
  sapCluster(g, K, -0.12, 1.76, -0.36 * b, 3, 0.085, seed);                                               // 어깨 물집
  // 등: 찢긴 배낭을 살이 집어삼켰다
  g.add(mesh(evBox(0.17, 0.34, 0.32 * b, 0.05), K.cloth, -0.3 * b, 1.3, 0.08));
  fleshLump(g, K.flesh, -0.3 * b, 1.46, -0.1, 0.16, 0.2, 0.2 * b, 33 + seed, br);
  sapCluster(g, K, -0.38 * b, 1.55, -0.06, 3, 0.07, seed + 2);
  limb(g, V(0.02, 1.6, 0), V(0.04, 1.72, 0), 0.07, 0.065, K.flesh2, 6);                                  // 목
  return { L: V(0, 1.53, -0.33 * b), R: V(0.02, 1.52, 0.27 * b) };
}
/** 군복 그대로인 오른팔: 어깨 → 손 */
function evArm(g: THREE.Group, K: EvKit, sh: THREE.Vector3, hand: THREE.Vector3, L: number, bend: THREE.Vector3): void {
  const el = joint(sh, hand, L, L, bend);
  limb(g, sh, el, 0.075, 0.068, K.cloth, 6); limb(g, el, hand, 0.066, 0.055, K.cloth, 6);
  g.add(mesh(sphere(0.06, 0.055, 0.055, 10, 8), K.boot, hand.x, hand.y, hand.z));                       // 장갑
}
/** 부푼 왼팔: 살덩이 위팔, 갑각 판이 덮인 아래팔, 팔꿈치 물집. 돌려주는 값 = 팔꿈치 */
function evSwollenArm(g: THREE.Group, K: EvKit, sh: THREE.Vector3, hand: THREE.Vector3, L1: number, L2: number, bend: THREE.Vector3, k = 1): THREE.Vector3 {
  const el = joint(sh, hand, L1, L2, bend);
  limb(g, sh, el, 0.14 * k, 0.11 * k, K.flesh, 7); limb(g, el, hand, 0.11 * k, 0.075 * k, K.flesh2, 7);
  shellAlong(g, K.husk, sh, el, 0.11 * k, V(0, 0.4, -1));
  shellAlong(g, K.husk, el, hand, 0.09 * k, V(0, 0.6, -1));
  sapBead(g, K, el.x - 0.04, el.y + 0.02, el.z - 0.08 * k, 0.06 * k);
  return el;
}

/** 잠식 소총병: 아직 소총을 든다. 총열을 받친 왼팔은 살덩이로 부풀어 총과 반쯤 엉겨 붙었다 */
function evRifle(ph: number): THREE.Group {
  const g = new THREE.Group(), K = evKit(), w = evWalk(ph);
  evLegs(g, K, w, 0, 0.84, 0.15, 0.41, 0.2, 0.1);
  const S = evTorso(g, K, w);
  evHead(g, K, 0.05, 1.8, 0, -0.08);
  // 소총
  g.add(mesh(evBox(0.85, 0.13, 0.1, 0.03), K.gun, 0.6, 1.3, 0.12));                                       // 총몸
  g.add(mesh(evBox(0.2, 0.2, 0.08, 0.03), K.helm, 0.44, 1.2, 0.12));                                       // 탄창
  g.add(mesh(cylG(0.025, 0.3, 10).rotateZ(-Math.PI / 2), K.gun, 1.15, 1.32, 0.12));                       // 총열
  evArm(g, K, S.R, V(0.36, 1.27, 0.14), 0.3, V(-0.4, -1, 0.6));                                            // 방아쇠 손
  evSwollenArm(g, K, S.L, V(0.68, 1.3, 0.08), 0.4, 0.42, V(-0.2, -1, -0.8));                               // 총열을 받친 부푼 팔
  // 손과 총이 살로 엉겨 붙었다: 총몸을 감싼 살덩이, 총열을 타고 뻗은 살 가닥
  fleshLump(g, K.flesh, 0.7, 1.3, 0.1, 0.15, 0.11, 0.11, 41);
  fleshTube(g, K.flesh2, [V(0.78, 1.33, 0.12), V(0.9, 1.35, 0.13), V(1.04, 1.335, 0.12)], 0.022, 6, 5);
  sapBead(g, K, 0.72, 1.41, 0.08, 0.05);
  return g;
}

/** 잠식 돌격병: 등이 굽고 몸을 낮춘 반짐승. 길게 늘어난 갑각 발톱 팔로 땅을 짚으며 네발로 달린다 */
function evCharger(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), K = evKit(), w = evWalk(ph), br = evBreath(w, 0.05, 2);
  const bob = w >= 0 ? Math.abs(Math.sin(w * TAU)) * 0.04 : 0;
  evLegs(g, K, w, -0.34, 0.8, 0.16, 0.42, 0.2, 0.12, V(1, 0.3, 0));
  // 굽은 등: 골반 P → 가슴 C 로 앞으로 기운 몸통
  const P = V(-0.32, 0.9 + bob, 0), C = V(0.22, 1.24 + bob, 0), M = P.clone().lerp(C, 0.5);
  const a = Math.atan2(C.y - P.y, C.x - P.x), n = V(-Math.sin(a), Math.cos(a), 0);
  const torso = mesh(evBox(0.66, 0.36, 0.44, 0.1, 2), K.cloth, M.x, M.y, 0); torso.rotation.z = a; g.add(torso);   // 찢긴 군복 상의
  const st = mesh(boxG(0.66, 0.06, 0.46), K.strap, M.x - 0.12, M.y - 0.08, 0); st.rotation.z = a; g.add(st);     // 허리띠
  fleshLump(g, K.flesh2, M.x + 0.05, M.y - 0.12, 0, 0.32, 0.16, 0.2, 51);                                      // 늘어진 배
  // 등뼈를 따라 솟은 갑각 혹과 수액 물집
  huskShell(g, K.husk, M.clone().addScaledVector(n, 0.12), n, 0.3, 0.26 * br, 0.4, Math.PI / 2);
  huskShell(g, K.husk, C.clone().addScaledVector(n, 0.1).add(V(-0.02, 0, 0)), n.clone().add(V(0.3, 0, 0)), 0.22, 0.18, 0.32, Math.PI / 2);
  huskShell(g, K.husk, P.clone().addScaledVector(n, 0.12).add(V(0.02, 0, 0)), n.clone().add(V(-0.4, 0, 0)), 0.2, 0.15, 0.3, Math.PI / 2);
  const ridge = M.clone().addScaledVector(n, 0.36);
  sapBead(g, K, ridge.x - 0.18, ridge.y - 0.08, 0.03, 0.08);
  sapBead(g, K, ridge.x + 0.02, ridge.y + 0.02, -0.04, 0.1);
  sapBead(g, K, ridge.x + 0.2, ridge.y + 0.06, 0.05, 0.065);
  fleshLump(g, K.flesh, C.x - 0.02, C.y + 0.08, -0.25, 0.24, 0.22, 0.22, 57, br);                             // 부푼 왼어깨
  // 낮게 내민 머리
  limb(g, C, V(0.46, 1.22 + bob, 0), 0.08, 0.07, K.flesh2, 6);
  evHead(g, K, 0.52, 1.2 + bob, 0, -0.5);
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.025, 0.16, 5).rotateZ(-Math.PI / 2 - 0.7), K.husk, 0.66, 1.08 + bob, s * 0.05)); // 벌어진 턱 갑각
  // 긴 갑각 팔: 어깨 → 팔꿈치(바깥 뒤로) → 손목, 손끝 발톱 셋이 땅을 짚는다 (반대쪽 다리와 함께 움직인다)
  for (const s of [-1, 1]) {
    const [dx, up] = gait(w, 1, s, 0.2, 0.12);
    const sh = V(0.2, 1.28 + bob, s * 0.28), wr = k.v(V(0.6 + dx, 0.2 + up, s * 0.36), V(0.12, 1.9, s * 0.5), V(1.02, 0.6, s * 0.14), V(0.95, 1.6, s * 0.34)), tipd = k.v(V(0.22, -0.2, 0), V(0.16, 0.24, 0), V(0.2, -0.16, 0));
    const el = joint(sh, wr, 0.55, 0.62, V(-0.4, 0.3, s));
    if (s < 0) { limb(g, sh, el, 0.13, 0.1, K.flesh, 7); shellAlong(g, K.husk, sh, el, 0.1, V(0, 0.5, -1)); sapBead(g, K, el.x - 0.03, el.y + 0.04, el.z - 0.08, 0.06); }
    else { limb(g, sh, el, 0.08, 0.075, K.cloth, 6); shellAlong(g, K.husk, sh, el, 0.07, V(0, 0.5, 1)); }
    limb(g, el, wr, 0.095, 0.06, K.husk, 6);                                                                 // 길게 늘어난 갑각 아래팔
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.22, 6).rotateZ(Math.PI / 2 + 0.6), K.husk, el.x - 0.08, el.y + 0.05, el.z)); // 팔꿈치 가시
    for (const dz of [-0.07, 0, 0.07]) limb(g, wr, V(wr.x + tipd.x, wr.y + tipd.y, wr.z + dz * 1.4), 0.04, 0.006, K.husk, 5); // 발톱
  }
  return g;
}

/** 포자 화염병: 등의 연료통이 있던 자리에 숨 쉬는 커다란 포자낭이 자랐다. 살 관이 포자낭에서 화염 방사기 노즐까지 이어진다 */
function evFlamer(ph: number): THREE.Group {
  const g = new THREE.Group(), K = evKit(), w = evWalk(ph), b = 1.1;
  const br = evBreath(w, 0.08, 1);
  evLegs(g, K, w, 0, 0.84, 0.16, 0.41, 0.18, 0.1);
  const S = evTorso(g, K, w, b, 9);
  evHead(g, K, 0.05, 1.8, 0, -0.05);
  // 포자낭: 숨 쉬듯 부푼다. 껍질에 수액 반점, 위에 포자를 뿜는 구멍
  const sx = -0.5, sy = 1.48;
  fleshLump(g, K.membrane, sx, sy, 0, 0.32, 0.4, 0.36, 61, br, 0.1);
  for (const a of [-2.2, -1.1, 0, 1.1, 2.2]) {                                                            // 껍질 위로 불거진 핏줄
    const pt = (t: number) => V(sx - Math.sin(t) * Math.cos(a) * 0.33 * br, sy + Math.cos(t) * 0.41 * br, Math.sin(t) * Math.sin(a) * 0.37 * br);
    fleshTube(g, K.flesh2, [0.3, 0.9, 1.5, 2.1, 2.7].map(pt), 0.018, 10, 4);
  }
  fleshLump(g, K.flesh2, sx + 0.05, sy - 0.32, 0, 0.24, 0.16, 0.3, 63);                                    // 등에 붙은 뿌리
  for (const [dy, a] of [[0.12, 0.6], [-0.08, 2.1], [0.2, -1.2], [-0.15, -2.6]] as const) {
    sapBead(g, K, sx - Math.cos(a) * 0.3 * br, sy + dy * br, Math.sin(a) * 0.33 * br, 0.07);
  }
  g.add(mesh(new THREE.TorusGeometry(0.08, 0.035, 6, 12).rotateX(Math.PI / 2), K.flesh, sx, sy + 0.4 * br, 0)); // 포자 구멍 테
  g.add(lit(sphere(0.07, 0.04, 0.07, 10, 6), K.core, sx, sy + 0.4 * br, 0));
  // 옛 연료통 하나가 반쯤 먹힌 채 남았다, 어깨에 걸린 멜빵
  const tank = mesh(cylG(0.11, 0.5, 14), K.helm, sx + 0.08, 1.2, 0.28); tank.rotation.x = 0.35; g.add(tank);
  for (const s of [-1, 1]) limb(g, V(0.08, 1.58, s * 0.2), V(-0.32, 1.7, s * 0.18), 0.025, 0.025, K.strap, 4);
  // 화염 방사기 + 포자낭에서 노즐까지 이어진 살 관
  g.add(mesh(cylG(0.06, 0.85, 12).rotateZ(-Math.PI / 2), K.gun, 0.75, 1.22, 0.1));                       // 방사관
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.16, 12).rotateZ(-Math.PI / 2), K.helm, 1.2, 1.22, 0.1)); // 노즐
  g.add(lit(sphere(0.06, 0.06, 0.06, 8, 6), K.core, 1.31, 1.22, 0.1));                                      // 점화 불씨
  const tube = [V(sx + 0.1, 1.15, 0.2), V(-0.25, 0.98, 0.32), V(0.12, 1.02, 0.3), V(0.38, 1.15, 0.14), V(0.95, 1.29, 0.1)];
  fleshTube(g, K.flesh2, tube, 0.045, 20, 8);
  for (let i = 1; i < 4; i++) g.add(mesh(sphere(0.062 * br, 0.062 * br, 0.062 * br, 10, 6), K.flesh, tube[i].x, tube[i].y, tube[i].z)); // 관 마디 (숨 쉬며 부푼다)
  evArm(g, K, S.R, V(0.4, 1.2, 0.14), 0.32, V(-0.4, -1, 0.6));
  evSwollenArm(g, K, S.L, V(0.72, 1.22, 0.06), 0.42, 0.42, V(-0.2, -1, -0.8), 1.08);
  fleshLump(g, K.flesh, 0.74, 1.22, 0.08, 0.14, 0.12, 0.12, 67);                                             // 방사관을 감싼 살
  return g;
}

/** 결정 거수 「옛 수송차」: 수송차 뒤쪽 절반을 거대한 살덩이와 갑각이 집어삼켰다. 바퀴는 몇 개만 땅에서 들린 채 남고,
 *  마디진 갑각 다리 여섯으로 기어간다. 앞다리 끝은 굳은 수액 덩이(내리찍는 앞발), 등에는 커다란 수액 물집 */
function evHulk(ph: number): THREE.Group {
  const g = new THREE.Group(), K = evKit(), w = evWalk(ph);
  const hull = steel(EVL.hull), dark = steel(EVL.dark), br = evBreath(w, 0.05, 1);
  const bob = w >= 0 ? Math.abs(Math.sin(w * TAU)) * 0.05 : 0;
  const b = new THREE.Group(); b.position.y = bob; g.add(b);
  // 남은 앞머리: 운전칸·경사 앞판·깨진 전조등
  b.add(mesh(evBox(1.5, 0.75, 1.45, 0.14, 2), hull, 0.75, 1.12, 0));
  const nose = mesh(evBox(0.62, 0.5, 1.36, 0.12, 2), hull, 1.52, 1.04, 0); nose.rotation.z = -0.45; b.add(nose);
  b.add(mesh(evBox(0.5, 0.36, 1.3, 0.08), dark, 0.75, 1.6, 0));                                           // 운전칸 지붕
  b.add(mesh(boxG(0.04, 0.1, 1.0), dark, 1.01, 1.6, 0));                                                  // 창 틈
  panelLines(b, steel(EVL.trim), 0.1, 1.3, 1.5, 1.46, 3);
  b.add(lit(boxG(0.04, 0.1, 0.22), K.core, 1.72, 1.08, 0.45));                                           // 깨진 전조등에서 새는 호박빛
  b.add(mesh(boxG(0.04, 0.12, 0.24), dark, 1.72, 1.08, -0.45));
  // 들린 채 남은 앞바퀴 둘(하나는 축이 꺾였다), 살에 박힌 옆바퀴 하나
  for (const [x, y, z, tilt] of [[1.05, 0.55, 0.78, 0], [1.05, 0.5, -0.8, 0.35], [-0.95, 0.85, 0.95, -0.5]] as const) {
    const wh = new THREE.Group(); wh.position.set(x, y, z); wh.rotation.x = tilt; b.add(wh);
    wh.add(mesh(new THREE.TorusGeometry(0.26, 0.11, 8, 14), rubber(), 0, 0, 0));
    wh.add(mesh(cylG(0.18, 0.18, 14).rotateX(Math.PI / 2), dark, 0, 0, 0));
  }
  // 차체 뒤쪽을 삼킨 살덩이: 큰 덩이 하나에 작은 혹들이 엉겨 붙고, 운전칸 지붕과 옆구리까지 흘러내렸다
  fleshLump(b, K.flesh, -0.72, 1.28, 0, 1.32, 0.82, 0.95, 71, br, 0.2, 2.6);
  fleshLump(b, K.flesh2, -0.15, 1.5, 0.5, 0.55, 0.45, 0.42, 73, br, 0.22, 3);
  fleshLump(b, K.flesh2, -1.0, 1.4, -0.55, 0.6, 0.5, 0.45, 74, br, 0.22, 3);
  fleshLump(b, K.flesh, 0.42, 1.68, -0.2, 0.5, 0.3, 0.55, 75);                                          // 지붕으로 기어오른 살
  fleshLump(b, K.flesh2, 0.62, 1.3, 0.66, 0.32, 0.36, 0.18, 76);                                        // 옆구리로 흘러내린 살
  fleshLump(b, K.flesh2, -1.62, 1.0, 0, 0.5, 0.55, 0.7, 77, 1, 0.22, 3);
  // 등의 겹 갑각판 (앞에서 뒤로 겹쳐 덮였다)
  for (let i = 0; i < 4; i++) {
    const x = 0.28 - i * 0.55;
    huskShell(b, K.husk, V(x, 1.9 + Math.sin((i / 3) * Math.PI) * 0.12, 0), V(0.3, 1, 0), 0.4, 0.3, 0.78 - Math.abs(i - 1.5) * 0.08, Math.PI / 2);
  }
  huskShell(b, K.husk, V(-0.55, 1.45, 0.86), V(0, 0.25, 1), 0.55, 0.16, 0.36);
  huskShell(b, K.husk, V(-0.75, 1.5, -0.86), V(0, 0.25, -1), 0.6, 0.16, 0.36);
  // 갑각판 틈으로 비어져 나온 커다란 수액 물집 (숨 쉬듯 조금 부푼다)
  sapCluster(b, K, -0.45, 2.12, 0.6, 3, 0.26 * br, 1);
  sapCluster(b, K, -1.1, 2.05, -0.58, 3, 0.22 * br, 4);
  sapBead(b, K, 0.25, 2.02, -0.58, 0.15);
  sapBead(b, K, -1.85, 1.55, 0.35, 0.16);
  sapBead(b, K, 0.5, 1.55, 0.86, 0.1);
  // 마디진 갑각 다리 여섯 (세 쌍, 세발 걸음): 무릎을 높이 세운 게 다리
  [0.7, -0.35, -1.35].forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(w, i, s, 0.28, 0.24);
      const hip = V(hx, 1.15 + bob, s * 0.72), foot = V(hx * 1.3 + 0.15 + dx, up, s * 1.55);
      const knee = V(hx * 1.1 + 0.05 + dx * 0.5, 1.72 + bob + up * 0.4, s * 1.08);                           // 무릎은 몸보다 높이
      const th = i === 0 ? 0.15 : 0.12;
      limb(g, hip, knee, th, th * 0.85, K.husk, 5);
      limb(g, knee, foot, th * 0.85, i === 0 ? th * 0.55 : 0.035, K.husk, 5);
      const r = mesh(new THREE.TorusGeometry(th * 0.78, 0.03, 5, 12), K.flesh, 0, 0, 0);                    // 무릎 아래 마디 테
      r.position.copy(knee.clone().lerp(foot, 0.3)); r.quaternion.setFromUnitVectors(V(0, 0, 1), foot.clone().sub(knee).normalize()); g.add(r);
      g.add(mesh(new THREE.ConeGeometry(0.05, 0.26, 6).rotateZ(0.4), K.husk, knee.x - 0.04, knee.y + 0.12, knee.z)); // 무릎 가시
      if (i === 0) sapBead(g, K, foot.x + 0.02, foot.y + 0.12, foot.z, 0.13);                                 // 수액 덩이 앞발
    }
  });
  return g;
}

/* ───────────── 볼코바 (5.22 「군집 의식 연구자」): 무광 짙은 회색 강철, 청록 신호등. 드론은 작은 각진 날개꼴 ───────────── */
const VKL: Livery = { hull: 0x3c4046, dark: 0x16181b, trim: 0x5a6068, glow: 0x5fe3ff };
/** 무광 강철 (빛을 덜 받는 짙은 회색) */
const matte = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.82, metalness: 0.5, flatShading: true }));
const vkGlow = (k = 2.6) => glowMat(0x5fe3ff, k);

/** 작은 각진 날개 드론 하나: 앞이 뾰족한 납작한 갈매기꼴 + 가운데 청록 눈 */
function wingDrone(g: THREE.Object3D, x: number, y: number, z: number, sc: number, yaw = 0): void {
  const q = podGeo(sc * 1.4);
  const h = mesh(q.hull, matte(VKL.dark), x, y, z); h.rotation.set(0, yaw, -0.3); g.add(h);
  const e = lit(q.glow, vkGlow(3), x, y, z); e.rotation.set(0, yaw, -0.3); g.add(e);
  const r = mesh(q.spin, matte(VKL.trim), x, y, z); r.rotation.set(0, yaw, 0.4); g.add(r);
}
const podCache = new Map<number, ReturnType<typeof eyePodGeos>>();
const podGeo = (sc: number) => { let q = podCache.get(sc); if (!q) podCache.set(sc, (q = eyePodGeos(sc))); return q; };

/** 의체 보병: 장갑을 벗긴 의체 골격 병사. 등뼈를 따라 청록 신호등, 머리 위 짧은 안테나 */
function vkFrame(ph: number): THREE.Group {
  const g = new THREE.Group(); trooper(g, ph, VKL, { pack: 'plain' });
  const dark = matte(VKL.dark), glow = vkGlow();
  const grip = V(0.42, 1.28, 0.12); gunArms(g, VKL, grip);
  g.add(mesh(rbox(0.8, 0.12, 0.1, 0.02), dark, 0.6, 1.3, 0.12));                                       // 총몸
  g.add(mesh(boxG(0.36, 0.04, 0.04), matte(VKL.trim), 1.08, 1.32, 0.12));                               // 총열
  g.add(lit(boxG(0.06, 0.04, 0.05), glow, 1.27, 1.32, 0.12));                                           // 총구 렌즈
  for (let i = 0; i < 4; i++) g.add(lit(boxG(0.04, 0.05, 0.08), glow, -0.42, 1.12 + i * 0.12, 0));     // 등뼈 신호등
  limb(g, V(-0.02, 1.9, -0.08), V(-0.12, 2.2, -0.1), 0.012, 0.01, dark, 5);                              // 안테나
  g.add(lit(boxG(0.04, 0.04, 0.04), glow, -0.12, 2.22, -0.1));
  return g;
}
/** 신경 연결 수호기: 조종석 없는 두 다리 보행기. 머리 대신 신호 수신 돔, 짧은 충격 팔 둘, 가슴의 청록 줄 */
function vkWarden(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = matte(VKL.hull), dark = matte(VKL.dark), glow = vkGlow();
  const sw = ph >= 0 ? Math.sin(ph * TAU) : 0; const y = 1.8 + Math.abs(sw) * 0.05;
  for (const s of [-1, 1]) {
    const k = sw * s * 0.3;
    const hip = V(-0.1, y - 0.4, s * 0.4), knee = V(0.28 + k * 0.3, y - 1.0, s * 0.46), foot = V(-0.05 + k, 0.1, s * 0.48);
    limb(g, hip, knee, 0.17, 0.14, dark, 6); limb(g, knee, foot, 0.14, 0.11, hull, 6);
    g.add(mesh(boxG(0.6, 0.16, 0.36), dark, foot.x + 0.1, 0.08, foot.z));
  }
  const body = mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.8, 6).rotateY(Math.PI / 6), hull, 0, y, 0); g.add(body); // 육각 몸통
  g.add(mesh(boxG(0.5, 0.2, 0.9), dark, -0.05, y + 0.45, 0));
  g.add(lit(boxG(0.04, 0.5, 0.06), glow, 0.6, y + 0.05, 0));                                                     // 가슴 신호줄
  g.add(mesh(new THREE.OctahedronGeometry(0.22, 0).scale(1, 0.6, 1), dark, 0, y + 0.7, 0));                      // 수신 돔
  g.add(lit(new THREE.OctahedronGeometry(0.1, 0).scale(1, 0.6, 1), glow, 0.08, y + 0.74, 0));
  for (const s of [-1, 1]) {
    const punch = ph >= 0 && s > 0 ? Math.max(0, Math.sin(ph * TAU)) * 0.15 : 0;
    limb(g, V(0, y + 0.2, s * 0.62), V(0.45 + punch, y - 0.15, s * 0.7), 0.12, 0.1, dark, 6);
    g.add(mesh(boxG(0.32, 0.26, 0.26), hull, 0.62 + punch, y - 0.18, s * 0.7));                                  // 충격 팔 끝
    g.add(lit(boxG(0.04, 0.16, 0.16), glow, 0.79 + punch, y - 0.18, s * 0.7));
  }
  return g;
}
/** 실험 광선 포대: 네 다리 위 낮은 포대. 고리 셋을 두른 긴 광선관, 끝에 청록 렌즈 */
function vkBeamTurret(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = matte(VKL.hull), dark = matte(VKL.dark), glow = vkGlow(2.8);
  const y = 1.1;
  for (const [hx, i] of [[0.5, 0], [-0.5, 1]] as const) for (const s of [-1, 1]) {
    const [dx, up] = gait(ph, i * 2 + (s > 0 ? 1 : 0), 1, 0.16, 0.1);
    const hip = V(hx, y - 0.1, s * 0.45), knee = V(hx * 1.4 + dx * 0.3, y + 0.25 + up, s * 0.95), foot = V(hx * 1.5 + dx, 0.06, s * 1.15);
    limb(g, hip, knee, 0.09, 0.08, hull, 6); limb(g, knee, foot, 0.08, 0.04, dark, 6);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.45, 6).rotateY(Math.PI / 6), hull, 0, y, 0));
  g.add(mesh(boxG(0.9, 0.35, 0.6), dark, -0.1, y + 0.4, 0));
  g.add(mesh(cylG(0.11, 1.9, 6).rotateZ(-Math.PI / 2), dark, 1.1, y + 0.45, 0));                                // 광선관
  for (let i = 0; i < 3; i++) g.add(lit(new THREE.TorusGeometry(0.17, 0.03, 4, 6).rotateY(Math.PI / 2), glow, 0.55 + i * 0.4, y + 0.45, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.2, 6).rotateZ(-Math.PI / 2), hull, 2.1, y + 0.45, 0));
  g.add(lit(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 6).rotateZ(-Math.PI / 2), vkGlow(3.4), 2.21, y + 0.45, 0)); // 렌즈
  g.add(mesh(boxG(0.5, 0.25, 0.5), dark, -0.7, y + 0.35, 0));                                                    // 축전지
  g.add(lit(boxG(0.04, 0.12, 0.4), glow, -0.96, y + 0.35, 0));
  return g;
}
/** 시제 보행기 「프로토 0」 (5.26 다시 지음): 마디마디가 이어지지 않고 청록 고리로 떠 있는 두 다리 보행기.
 *  - 팔면체 몸통(검은 뼈대 위 밝은 장갑판), 허리를 두른 빛 이음줄, 코끝의 집속 렌즈
 *  - 몸통 뒤에 비스듬히 선 마디 고리(헤일로 문과 같은 말씨, 걸을 때 천천히 돈다), 등에 날개 드론 둥지, 옆구리에 뜬 드론 포드
 *  - 다리: 넓적다리·정강이·발목 마디가 틈을 두고 떠 있고, 관절마다 빛 구슬과 고리 */
function vkProto(ph: number): THREE.Group {
  const g = new THREE.Group(); const P = vkPlate(), E = vkEdge(), plate = matte(0x6c737b), hull = matte(VKL.hull), dark = matte(VKL.dark), glow = vkGlow(2.8);
  const walk = ph >= 0 && ph < 1;
  const y = 2.72 + (walk ? 0.06 * Math.cos(ph * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); g.add(body);
  // 몸통: 검은 팔면체 위에 밝은 장갑 팔면체, 아래 용골
  body.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.95, 0.5, 0.7), P));
  body.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.78, 0.34, 0.54), plate, 0.04, 0.24, 0));
  body.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.55, 0.3, 0.4), dark, -0.1, -0.3, 0));
  body.add(lit(new THREE.TorusGeometry(1, 0.022, 3, 4).rotateX(Math.PI / 2).scale(0.96, 1, 0.71), glow));                                    // 허리 이음줄
  for (const s of [-1, 1]) {
    const ch = mesh(wkPrism([[0.62, 0.02], [0.2, 0.17], [-0.55, 0.1], [-0.68, -0.04], [-0.2, -0.16], [0.45, -0.1]], 0.05, 0.015), hull, -0.05, -0.04, s * 0.56);
    ch.rotation.x = s * 0.45; body.add(ch);                                                                                                 // 옆 볼 장갑
  }
  // 코끝 집속 렌즈
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.3, 8).rotateZ(-Math.PI / 2), E, 0.92, -0.02, 0));
  body.add(lit(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16).rotateZ(-Math.PI / 2), vkGlow(3.6), 1.08, -0.02, 0));
  body.add(lit(new THREE.TorusGeometry(0.23, 0.018, 3, 16).rotateY(Math.PI / 2), glow, 1.05, -0.02, 0));
  body.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.5), glow, 0.55, 0.36, 0));                                                              // 눈줄
  // 뒤의 마디 고리: 여섯 마디가 틈을 두고 이어지고, 틈마다 작은 팔면체 (한 주기에 한 마디 돈다)
  const halo = new THREE.Group(); halo.position.set(-0.72, 0.5, 0); halo.rotation.z = 0.5; body.add(halo);
  const R = 0.85, spin = walk ? ph * TAU / 6 : 0, len = TAU / 6 * 0.76;
  for (let k = 0; k < 6; k++) {
    const a0 = k * TAU / 6 + spin, b = a0 + TAU / 12 + len / 2;
    const s1 = mesh(new THREE.TorusGeometry(R, 0.055, 4, 6, len).scale(1, 1, 1.8), E); s1.rotation.set(0, Math.PI / 2, a0); halo.add(s1);
    const s2 = lit(new THREE.TorusGeometry(R - 0.08, 0.02, 3, 6, len), glow); s2.rotation.set(0, Math.PI / 2, a0); halo.add(s2);
    halo.add(mesh(new THREE.OctahedronGeometry(0.075, 0), P, 0, R * Math.sin(b), -R * Math.cos(b)));
  }
  // 등의 드론 둥지: 받침 위에 날개 드론 둘
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.08, 6), E, -0.32, 0.46, 0));
  for (const s of [-1, 1]) wingDrone(body, -0.3, 0.6, s * 0.15, 0.3, s * 0.3);
  // 옆구리에 뜬 드론 포드: 몸과 떨어져 빛 고리로 이어진다
  for (const s of [-1, 1]) {
    body.add(mesh(wkPrism([[0.42, 0], [0.24, 0.12], [-0.32, 0.1], [-0.42, 0], [-0.3, -0.09], [0.24, -0.09]], 0.2, 0.03), plate, -0.12, 0.14, s * 1.0));
    body.add(lit(new THREE.BoxGeometry(0.04, 0.05, 0.12), glow, 0.31, 0.15, s * 1.0));
    body.add(lit(new THREE.TorusGeometry(0.09, 0.018, 3, 12), glow, -0.1, 0.14, s * 0.76));
  }
  // 두 다리: 왼발·오른발 반 주기씩 어긋나게
  for (const s of [-1, 1]) {
    const [dx, up] = wkStep(ph, s > 0 ? 0 : 0.5, 1.0, 0.34, 0.6);
    const hip = V(-0.05, y - 0.42, s * 0.84), foot = V(0.12 + dx, up, s * 1.1);
    const ankle = foot.clone().add(V(-0.32, 0.7, 0));
    const knee = wkKnee(hip, ankle, 1.1, 1.15, V(1, 0, 0));
    const seg = (a: THREE.Vector3, b: THREE.Vector3, w: number, m: THREE.Material) => {
      const t = 0.15 / a.distanceTo(b), p0 = a.clone().lerp(b, t), p1 = a.clone().lerp(b, 1 - t);
      wkStrut(g, p0, p1, [[0, w], [0.15, w * 1.2], [0.85, w * 0.8], [1, 0], [0.85, -w * 0.8], [0.15, -w * 1.1], [0, -w * 0.6]], w * 1.7, m, V(1, 0, 0));
      return [p0, p1];
    };
    const Z = V(0, 0, 1);
    g.add(mesh(new THREE.OctahedronGeometry(0.2, 0), E, hip.x, hip.y, hip.z)); wkRing(g, hip, Z, 0.25, glow);
    const [t0, t1] = seg(hip, knee, 0.2, plate);
    wkSeam(g, t0.clone().add(V(0, 0, s * 0.18)), t1.clone().add(V(0, 0, s * 0.18)), 0.03, glow);                                            // 넓적다리 빛줄
    g.add(lit(new THREE.SphereGeometry(0.09, 10, 8), glow, knee.x, knee.y, knee.z)); wkRing(g, knee, Z, 0.17, glow);
    const [s0, s1] = seg(knee, ankle, 0.12, P);
    wkStrut(g, s0, s1, [[0.05, 0.08], [0.2, 0.19], [0.85, 0.15], [0.95, 0.08]], 0.18, plate, V(1, 0, 0));                                  // 정강이 덧판
    g.add(lit(new THREE.SphereGeometry(0.07, 10, 8), glow, ankle.x, ankle.y, ankle.z)); wkRing(g, ankle, Z, 0.13, glow);
    seg(ankle, foot.clone().add(V(0.03, 0.14, 0)), 0.07, dark);
    const ft = mesh(wkPrism([[0.55, 0], [0.05, 0.15], [-0.3, 0.07], [-0.25, 0]], 0.34, 0.03), plate, foot.x, foot.y + 0.03, foot.z); ft.rotation.z = -up * 0.5; g.add(ft);
    g.add(lit(new THREE.BoxGeometry(0.22, 0.025, 0.03), glow, foot.x + 0.25, foot.y + 0.1, foot.z + s * 0.17));
  }
  return g;
}
/** 드론 떼 구조체 「헤일로 문」: 마디로 끊긴 거대한 고리가 천천히 돌고, 가운데에 눈 핵이 떠 있다.
 *  - 고리는 뒤로 크게 누워 있어, 옆을 볼 때도 위에서 내려다보면 납작한 기둥이 아니라 타원으로 보인다
 *  - 칼날 받침 셋이 땅에 박혀 고리를 떠받친다
 *  - 눈알 포드 드론이 고리 둘레를 소용돌이친다 (한 주기에 한 칸: 처음과 이어진다) */
function vkSwarm(ph: number): THREE.Group {
  const g = new THREE.Group(); const P = vkPlate(), E = vkEdge();
  const y = 3.7 + (ph >= 0 ? 0.12 * Math.sin(ph * TAU) : 0), R = 2.6, LEAN = 0.75;
  const gate = new THREE.Group(); gate.position.set(0, y, 0); gate.rotation.z = LEAN; g.add(gate);
  // 고리 마디 열 개 (한 주기에 한 칸 돈다)
  const spin = ph >= 0 ? ph * TAU / 10 : 0;
  for (let k = 0; k < 10; k++) {
    const a0 = k * TAU / 10 + spin, len = TAU / 10 * 0.8;
    const put = (m: THREE.Mesh) => { m.rotation.set(0, Math.PI / 2, a0); gate.add(m); };
    put(mesh(new THREE.TorusGeometry(R, 0.32, 4, 6, len).scale(1, 1, 1.6), P));
    put(mesh(new THREE.TorusGeometry(R + 0.36, 0.05, 4, 6, len), E));
    put(lit(new THREE.TorusGeometry(R - 0.34, 0.035, 4, 8, len), vkGlow(2.6)));
  }
  // 안쪽 가는 고리: 반대로 돈다
  const inner = mesh(new THREE.TorusGeometry(R - 0.7, 0.04, 4, 48), E); inner.rotation.set(0, Math.PI / 2, -spin * 2); gate.add(inner);
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 - spin * 2; gate.add(lit(new THREE.OctahedronGeometry(0.09, 0), vkGlow(3), 0, Math.sin(a) * (R - 0.7), Math.cos(a) * (R - 0.7))); }
  // 눈 핵
  gate.add(mesh(new THREE.OctahedronGeometry(0.9, 0).scale(0.45, 1.2, 1.2), P));
  gate.add(mesh(new THREE.TorusGeometry(0.75, 0.08, 6, 6).rotateY(Math.PI / 2), E, 0.5, 0, 0));
  gate.add(lit(new THREE.SphereGeometry(0.5, 20, 14).scale(0.3, 1, 1), vkGlow(3.6), 0.58, 0, 0));
  gate.add(lit(new THREE.SphereGeometry(0.14, 10, 8).scale(0.5, 1, 1), vkGlow(6), 0.74, 0, 0));
  // 소용돌이 드론
  const rot = ph >= 0 ? ph * TAU / 14 : 0;
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14 - rot, r = R + 0.9 + (i % 2) * 0.35; podAt(gate, Math.sin(i * 1.3) * 0.8, Math.sin(a) * r, Math.cos(a) * r, Math.PI / 2 * (i % 2 ? 1 : -1), 0.9, 0); }
  // 칼날 받침 셋: 땅에서 고리 아래쪽으로 모인다
  const low = V(Math.sin(LEAN) * R * 0.85, y - Math.cos(LEAN) * R * 0.85, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3 + Math.PI / 3, foot = V(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9), top = V(low.x + Math.cos(a) * 0.5, low.y, Math.sin(a) * 0.5);
    limb(g, foot, top, 0.16, 0.24, P, 4);
    limb(g, foot.clone().setY(0.25), top.clone().setY(top.y - 0.1), 0.03, 0.03, vkGlow(2.4), 4);
    g.add(mesh(new THREE.ConeGeometry(0.3, 0.5, 4).rotateX(Math.PI), E, foot.x, 0.25, foot.z));
  }
  g.add(lit(new THREE.TorusGeometry(2.0, 0.04, 4, 48).rotateX(Math.PI / 2), vkGlow(1.6), 0, 0.06, 0));
  return g;
}

/* ── 볼코바 집결 구조체 재료 ── */
const vkPlate = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.35, metalness: 0.85 }));
const vkEdge = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.3, metalness: 0.9 }));
function podAt(g: THREE.Object3D, x: number, y: number, z: number, yaw: number, sc = 1, pitch = -0.2): void {
  const q = podGeo(sc);
  const d = mesh(q.hull, vkPlate(), x, y, z); d.rotation.set(0, yaw, pitch); g.add(d);
  const l = lit(q.glow, vkGlow(4), x, y, z); l.rotation.set(0, yaw, pitch); g.add(l);
}
/* ───────────── 실라 (5.23 「신경 직조자」): 검은 윤기 갑각 거미 떼. 마디마다 진주빛 신경이 비치고, 실샘에서 빛나는 실이 늘어진다 ───────────── */
const slShell = () => chitin(0x121116);
const slPlate = () => chitin(0x24222a);
const pearlGlow = (k = 2.2) => glowMat(0xf2ecdc, k);
/** 거미 몸: 앞몸(머리가슴) + 뒷몸(배), 배 위에 진주빛 신경 무늬, 앞몸에 눈 여럿, 다리 네 쌍 */
function spiderBody(g: THREE.Group, ph: number, o: { size: number; y: number; abdomen?: number; stride?: number; seed?: number }): void {
  const k = o.size, y = o.y, ab = o.abdomen ?? 1, sh = slShell(), pl = slPlate(), gl = pearlGlow();
  g.add(mesh(bumpy(sphere(0.55 * k, 0.32 * k, 0.45 * k), 0.06 * k, 4, 3 + (o.seed ?? 0)), sh, 0.35 * k, y, 0));             // 머리가슴
  g.add(mesh(bumpy(sphere(0.75 * k * ab, 0.55 * k * ab, 0.6 * k * ab, 18, 12), 0.05 * k, 3, 5 + (o.seed ?? 0)), sh, -0.6 * k * ab, y + 0.15 * k, 0)); // 배
  g.add(mesh(sphere(0.5 * k * ab, 0.12 * k, 0.4 * k * ab, 14, 8), pl, -0.6 * k * ab, y + 0.58 * k * ab, 0));               // 등판
  // 배 위 신경 무늬: 가운데 줄 하나와 갈래 셋
  g.add(lit(new THREE.CylinderGeometry(0.025 * k, 0.025 * k, 0.9 * k * ab, 6).rotateZ(Math.PI / 2), gl, -0.6 * k * ab, y + 0.68 * k * ab, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const b = new THREE.CylinderGeometry(0.018 * k, 0.018 * k, 0.32 * k * ab, 5).rotateX(Math.PI / 2).rotateY(s * 0.6);
    g.add(lit(b, gl, (-0.25 - i * 0.3) * k * ab, y + 0.62 * k * ab, s * 0.16 * k * ab));
  }
  // 눈: 앞쪽에 작은 진주빛 점 여섯
  for (const [dx, dy, dz] of [[0.82, 0.12, 0.08], [0.82, 0.12, -0.08], [0.76, 0.2, 0.16], [0.76, 0.2, -0.16], [0.7, 0.26, 0.05], [0.7, 0.26, -0.05]]) {
    g.add(lit(sphere(0.035 * k, 0.035 * k, 0.035 * k, 6, 4), gl, dx * k, y + dy * k, dz * k));
  }
  // 턱
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.05 * k, 0.22 * k, 5).rotateZ(-Math.PI / 2 - 0.5), pl, 0.92 * k, y - 0.1 * k, s * 0.07 * k));
  // 실샘에서 땅으로 늘어진 빛나는 실 한 올
  g.add(lit(new THREE.CylinderGeometry(0.012 * k, 0.012 * k, y + 0.1 * k, 4), pearlGlow(1.6), -1.3 * k * ab, (y + 0.1 * k) / 2, 0));
  legs(g, ph, [0.55 * k, 0.4 * k, 0.2 * k, 0.02 * k], y, 0.3 * k, 1.15 * k, 0.75 * k, 0.045 * k, sh, o.stride ?? 0.2);
}

/** 실뜨기 거미: 작고 다리가 긴 날랜 거미 */
function slSpinner(ph: number): THREE.Group {
  const g = new THREE.Group();
  const bob = ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 4)) * 0.06 : 0;
  spiderBody(g, ph, { size: 0.8, y: 0.55 + bob, abdomen: 0.85, stride: 0.22 });
  return g;
}
/** 거미줄 사수: 배가 크게 부풀고 실샘이 뒤로 길게 뻗어 실 뭉치를 쏜다 */
function slWebber(ph: number): THREE.Group {
  const g = new THREE.Group();
  const y = 0.7 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.04 : 0);
  spiderBody(g, ph, { size: 0.9, y, abdomen: 1.2, seed: 2 });
  // 위로 치켜든 실샘 포신과 끝에 맺힌 실 뭉치
  limb(g, V(-1.1, y + 0.55, 0), V(-0.9, y + 1.05, 0), 0.1, 0.06, slPlate(), 6);
  limb(g, V(-0.9, y + 1.05, 0), V(-0.4, y + 1.25, 0), 0.06, 0.05, slPlate(), 6);
  g.add(lit(bumpy(sphere(0.13, 0.13, 0.13, 10, 8), 0.03, 4, 4), pearlGlow(2.4), -0.32, y + 1.27, 0));
  return g;
}
/** 고치 수호충: 둥글고 낮은 거미가 등에 두꺼운 실 고치를 짊어졌다 */
function slCocoon(ph: number): THREE.Group {
  const g = new THREE.Group();
  const y = 0.75 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.03 : 0);
  spiderBody(g, ph, { size: 1.05, y, abdomen: 1, seed: 4, stride: 0.16 });
  const silk = kitMat(new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.9, metalness: 0, emissive: 0x5a5444, emissiveIntensity: 0.4 }));
  const c = mesh(bumpy(sphere(0.62, 0.5, 0.55, 18, 12), 0.05, 6, 11), silk, -0.45, y + 0.9, 0);
  g.add(c);
  // 고치를 감은 실 띠
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(1, 0.03, 4, 18).rotateY(Math.PI / 2).scale(1, 0.48 - Math.abs(i - 1.5) * 0.08, 0.53 - Math.abs(i - 1.5) * 0.08), silk, -0.8 + i * 0.24, y + 0.9, 0));
  g.add(lit(sphere(0.16, 0.12, 0.14, 10, 6), pearlGlow(1.4), -0.45, y + 1.3, 0));     // 고치 속에서 비치는 빛
  // 앞을 막는 갑각 앞다리 한 쌍
  for (const s of [-1, 1]) { limb(g, V(0.7, y, s * 0.3), V(1.15, y + 0.35, s * 0.45), 0.08, 0.06, slShell(), 6); limb(g, V(1.15, y + 0.35, s * 0.45), V(1.45, 0.1, s * 0.4), 0.06, 0.02, slShell(), 6); }
  return g;
}
/** 거대 직조충: 집채만 한 거미. 등에 실을 감는 진주빛 실패 기둥 둘, 다리 끝마다 실이 늘어진다 */
function slWeaver(ph: number): THREE.Group {
  const g = new THREE.Group();
  const y = 1.7 + (ph >= 0 ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.06 : 0);
  spiderBody(g, ph, { size: 2.1, y, abdomen: 1.1, seed: 7, stride: 0.3 });
  const gl = pearlGlow(2.6), pl = slPlate();
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 8), pl, -1.0, y + 1.6, s * 0.45));
    g.add(lit(new THREE.TorusGeometry(0.2, 0.05, 6, 16).rotateX(Math.PI / 2), gl, -1.0, y + 1.75, s * 0.45));
    g.add(lit(new THREE.TorusGeometry(0.2, 0.05, 6, 16).rotateX(Math.PI / 2), gl, -1.0, y + 1.5, s * 0.45));
  }
  // 두 실패 사이에 걸린 신경 실
  g.add(lit(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4).rotateX(Math.PI / 2), gl, -1.0, y + 1.95, 0));
  // 다리 끝에서 늘어진 실 몇 올
  for (const [x, z] of [[1.9, 2.0], [1.2, -2.2], [-0.5, 2.3], [0.3, -2.3]]) g.add(lit(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4), pearlGlow(1.5), x, 0.45, z));
  return g;
}

/* ───────────── 로코 (5.24 「궤도 기관사」): 그을린 철판·리벳, 놋쇠 띠, 화실의 주황 불빛, 하얀 증기 ───────────── */
const LC_FIRE = 0xff8a3a;
const lcIron = (hex = 0x3a3632) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.6, flatShading: true }));
const lcBrass = () => kitMat(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.85 }));
const lcCloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0 }));
/** 철도원: 작업복 바지·조끼·모자. 돌려주는 값 = 손 높이 */
function lcWorker(g: THREE.Group, ph: number, coat: number, cap: number): number {
  const cloth = lcCloth(coat), dark = lcCloth(0x24201c), skin = paint(0xb48a68), hat = lcCloth(cap);
  const [dx] = gait(ph, 0, 1, 0.2, 0.1);
  const y = ph >= 0 ? Math.abs(Math.sin(ph * TAU)) * 0.03 : 0;
  for (const s of [-1, 1]) {
    const foot = V(s * dx, 0.07, s * 0.15);
    limb(g, V(0, 0.76 + y, s * 0.13), foot.clone().add(V(0, 0.08, 0)), 0.1, 0.08, cloth, 5);
    g.add(mesh(boxG(0.3, 0.12, 0.15), dark, foot.x + 0.05, 0.06, foot.z));
  }
  g.add(mesh(boxG(0.38, 0.56, 0.46), cloth, 0, 1.08 + y, 0));                                  // 몸통
  g.add(mesh(boxG(0.4, 0.3, 0.48), dark, 0, 1.2 + y, 0));                                     // 조끼
  rivets(g, lcBrass(), V(0.21, 1.3 + y, -0.08), V(0.21, 1.1 + y, -0.08), 3, 0.022);           // 놋쇠 단추
  g.add(mesh(sphere(0.15, 0.16, 0.14, 12, 8), skin, 0.02, 1.52 + y, 0));                      // 머리
  g.add(mesh(cylG(0.17, 0.1, 12), hat, 0, 1.64 + y, 0));                                      // 모자
  g.add(mesh(boxG(0.16, 0.025, 0.26), hat, 0.12, 1.6 + y, 0));                                // 모자 챙
  return 1.15 + y;
}
/** 화부: 그을린 작업복, 달군 석탄이 담긴 삽 */
function lcStoker(ph: number): THREE.Group {
  const g = new THREE.Group();
  const hy = lcWorker(g, ph, 0x4a3a2c, 0x2a2622);
  const sw = ph >= 0 ? Math.sin(ph * TAU * 2) : 0;
  const tip = V(0.75, hy - 0.2 + sw * 0.08, 0.12);
  for (const s of [-1, 1]) limb(g, V(0, hy + 0.15, s * 0.26), V(0.38, hy - 0.05, s * 0.12), 0.07, 0.06, lcCloth(0x4a3a2c), 5);
  limb(g, V(0.1, hy + 0.05, 0.12), tip, 0.03, 0.03, lcCloth(0x6a4a2a), 5);                  // 삽 자루
  g.add(mesh(boxG(0.26, 0.04, 0.22), lcIron(0x5a5450), tip.x + 0.1, tip.y, tip.z));             // 삽날
  g.add(lit(bumpy(sphere(0.08, 0.05, 0.08, 8, 6), 0.02, 3, 2), glowMat(LC_FIRE, 3.2), tip.x + 0.1, tip.y + 0.05, tip.z)); // 달군 석탄
  return g;
}
/** 신호수: 붉은 깃발과 신호 등, 허리에 신호탄 총 */
function lcSignal(ph: number): THREE.Group {
  const g = new THREE.Group();
  const hy = lcWorker(g, ph, 0x2e3a4a, 0x8a2a22);
  limb(g, V(0, hy + 0.15, -0.26), V(0.2, hy + 0.55, -0.32), 0.07, 0.06, lcCloth(0x2e3a4a), 5); // 치켜든 팔
  g.add(mesh(cylG(0.018, 0.8, 6), lcIron(), 0.22, hy + 0.9, -0.33));                          // 깃대
  g.add(mesh(boxG(0.02, 0.24, 0.34), lcCloth(0xb8302a), 0.22, hy + 1.18, -0.16));               // 깃발
  limb(g, V(0, hy + 0.15, 0.26), V(0.42, hy + 0.1, 0.22), 0.07, 0.06, lcCloth(0x2e3a4a), 5);
  g.add(mesh(boxG(0.22, 0.08, 0.06), lcIron(0x2a2622), 0.55, hy + 0.12, 0.22));                 // 신호탄 총
  g.add(lit(sphere(0.06, 0.07, 0.06, 8, 6), glowMat(0xffd36b, 3), 0.1, hy - 0.2, 0.3));        // 허리 신호 등
  return g;
}
/** 장갑 객차: 철판을 겹겹이 덧댄 객차, 창문 틈 기관총, 바퀴 여덟 */
function lcRailcar(): THREE.Group {
  const g = new THREE.Group();
  const iron = lcIron(0x4a4038), dark = lcIron(0x2a2622), brass = lcBrass();
  wheels(g, [-0.9, -0.3, 0.3, 0.9], 0.55, 0.26);
  g.add(mesh(boxG(2.5, 0.16, 1.1), dark, 0, 0.5, 0));                                        // 바닥 틀
  g.add(mesh(boxG(2.4, 0.9, 1.0), iron, 0, 1.02, 0));                                        // 객차
  g.add(mesh(boxG(2.5, 0.12, 1.12), dark, 0, 1.52, 0));                                      // 지붕
  for (const s of [-1, 1]) {
    patch(g, lcIron(0x5a4c40), -0.5, 1.0, s * 0.52, 0.9, 0.6, 0.05, 0.04);                   // 덧댄 판
    patch(g, lcIron(0x3e3630), 0.55, 1.05, s * 0.52, 0.8, 0.5, 0.05, -0.05);
    for (const x of [-0.8, 0, 0.8]) g.add(lit(boxG(0.22, 0.05, 0.02), glowMat(LC_FIRE, 2.2), x, 1.24, s * 0.53)); // 창문 틈
    rivets(g, brass, V(-1.15, 0.7, s * 0.52), V(1.15, 0.7, s * 0.52), 8, 0.03);
  }
  g.add(mesh(boxG(0.4, 0.3, 0.4), dark, 0.6, 1.72, 0));                                       // 지붕 기관총 둥지
  barrel(g, 0.75, 1.75, 0, 0.5, 0.04, dark, false);
  return g;
}
/** 증기 기중기: 무한궤도 받침, 보일러를 단 조종실, 길게 뻗은 팔 끝의 갈고리 */
function lcCrane(ph: number): THREE.Group {
  const g = new THREE.Group();
  const iron = lcIron(0x4a4038), dark = lcIron(0x2a2622), brass = lcBrass(), fire = glowMat(LC_FIRE, 2.8);
  for (const s of [-1, 1]) g.add(mesh(rbox(2.4, 0.5, 0.45, 0.12), dark, 0, 0.3, s * 0.65));       // 무한궤도
  g.add(mesh(boxG(1.8, 0.3, 1.0), iron, 0, 0.65, 0));
  g.add(mesh(cylG(0.62, 0.2, 20), dark, 0, 0.88, 0));                                          // 회전판
  g.add(mesh(boxG(1.2, 0.9, 1.0), iron, -0.3, 1.4, 0));                                       // 조종실
  g.add(mesh(cylG(0.32, 0.9, 16).rotateZ(Math.PI / 2), lcIron(0x2e2a26), -0.6, 2.05, 0));     // 보일러
  g.add(mesh(cylG(0.1, 0.6, 10), dark, -0.85, 2.5, 0));                                        // 굴뚝
  g.add(lit(boxG(0.04, 0.22, 0.4), fire, 0.31, 1.3, 0));                                       // 화실 문 불빛
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 16).rotateY(Math.PI / 2), brass, -0.9 + i * 0.3, 2.05, 0)); // 놋쇠 띠
  // 팔: 비스듬히 위로 길게, 끝에서 줄과 갈고리가 늘어진다 (흔들림)
  const base = V(0.2, 1.7, 0), tip = V(2.4, 3.1, 0);
  for (const s of [-1, 1]) limb(g, base.clone().add(V(0, 0, s * 0.18)), tip.clone().add(V(0, 0, s * 0.06)), 0.07, 0.05, iron, 4);
  for (let i = 1; i < 6; i++) { const p = base.clone().lerp(tip, i / 6); g.add(mesh(boxG(0.04, 0.04, 0.36 - i * 0.04), dark, p.x, p.y, 0)); }
  const sway = ph >= 0 ? Math.sin(ph * TAU) * 0.12 : 0;
  const hook = V(2.4 + sway, 1.6, 0);
  limb(g, tip, hook, 0.015, 0.015, dark, 4);                                                    // 줄
  g.add(mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 12, Math.PI * 1.4).rotateZ(Math.PI * 0.8), lcIron(0x6a6460), hook.x, hook.y - 0.18, 0)); // 갈고리
  return g;
}
/** 증기 기관차 몸 (무장 열차·폭주 기관차 공용): 보일러·굴뚝·조종실·배장기·동륜. hot 이면 보일러가 시뻘겋게 달아오른다 */
function lcLoco(g: THREE.Group, ph: number, o: { hot?: boolean; armor?: boolean }): void {
  const iron = lcIron(0x3a3430), dark = lcIron(0x1e1c1a), brass = lcBrass(), fire = glowMat(LC_FIRE, o.hot ? 4.2 : 2.6);
  const boiler = o.hot ? kitMat(new THREE.MeshStandardMaterial({ color: 0x5a2a18, roughness: 0.5, metalness: 0.5, emissive: 0xff4a1a, emissiveIntensity: 0.9 })) : lcIron(0x2e2a26);
  // 바퀴: 큰 동륜 셋 + 앞 작은 바퀴 (굴러가는 연결봉)
  const turn = ph >= 0 ? ph * TAU * 2 : 0;
  for (const s of [-1, 1]) {
    for (const x of [-0.9, -0.2, 0.5]) {
      g.add(mesh(cylG(0.36, 0.12, 16).rotateX(Math.PI / 2), dark, x, 0.36, s * 0.62));
      g.add(mesh(cylG(0.12, 0.14, 8).rotateX(Math.PI / 2), brass, x, 0.36, s * 0.64));
    }
    g.add(mesh(cylG(0.2, 0.12, 12).rotateX(Math.PI / 2), dark, 1.3, 0.22, s * 0.58));
    g.add(mesh(boxG(1.45, 0.06, 0.04), lcIron(0x8a8480), -0.2 + Math.cos(turn) * 0.12, 0.36 + Math.sin(turn) * 0.12, s * 0.7)); // 연결봉
  }
  g.add(mesh(boxG(3.4, 0.18, 1.1), dark, 0, 0.72, 0));                                         // 바닥 틀
  g.add(mesh(cylG(0.5, 2.3, 20).rotateZ(Math.PI / 2), boiler, 0.35, 1.25, 0));                  // 보일러
  g.add(mesh(cylG(0.52, 0.1, 20).rotateZ(Math.PI / 2), dark, 1.52, 1.25, 0));                   // 연기실 문
  g.add(lit(cylG(0.12, 0.06, 12).rotateZ(Math.PI / 2), glowMat(0xffe7b0, 3), 1.57, 1.45, 0));    // 전조등
  for (const x of [-0.5, 0.2, 0.9]) g.add(mesh(new THREE.TorusGeometry(0.51, 0.035, 6, 20).rotateY(Math.PI / 2), brass, x, 1.25, 0)); // 놋쇠 띠
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.7, 12), dark, 1.15, 1.95, 0));             // 굴뚝
  g.add(mesh(sphere(0.16, 0.12, 0.16, 12, 8), brass, 0.4, 1.8, 0));                             // 증기 돔
  g.add(mesh(boxG(1.0, 1.25, 1.15), iron, -1.2, 1.4, 0));                                      // 조종실
  g.add(mesh(boxG(1.15, 0.1, 1.3), dark, -1.2, 2.07, 0));                                      // 조종실 지붕
  for (const s of [-1, 1]) g.add(lit(boxG(0.4, 0.3, 0.02), fire, -1.2, 1.55, s * 0.58));       // 조종실 창 (화실 불빛)
  // 배장기: 앞으로 뾰족한 쐐기
  g.add(mesh(new THREE.ConeGeometry(0.62, 0.55, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.55, 1), lcIron(0x5a5450), 1.85, 0.5, 0));
  if (o.armor) {
    // 덧댄 장갑판과 리벳, 지붕 위 기관포 두 문
    for (const s of [-1, 1]) {
      patch(g, lcIron(0x4e443a), 0.35, 1.2, s * 0.56, 2.1, 0.5, 0.05, 0.02);
      rivets(g, brass, V(-0.65, 1.42, s * 0.59), V(1.35, 1.42, s * 0.59), 7, 0.03);
      patch(g, lcIron(0x4e443a), -1.2, 1.2, s * 0.6, 1.0, 0.7, 0.05, -0.03);
    }
    for (const x of [-1.2, 0.0]) {
      g.add(mesh(cylG(0.22, 0.2, 12), dark, x, x < -1 ? 2.22 : 1.85, 0));
      barrel(g, x + 0.1, x < -1 ? 2.27 : 1.9, 0, 0.6, 0.05, dark, false);
    }
  }
  if (o.hot) {
    // 터질 듯 달아오른 화실·틈새 불빛, 굴뚝 끝 불꽃
    g.add(lit(cylG(0.15, 0.15, 10), glowMat(0xffb347, 4.5), 1.15, 2.35, 0));
    for (const x of [-0.4, 0.3, 1.0]) g.add(lit(new THREE.TorusGeometry(0.515, 0.012, 4, 20).rotateY(Math.PI / 2), glowMat(0xffcf7a, 4), x + 0.12, 1.25, 0));
  }
}
function lcTrain(ph: number): THREE.Group { const g = new THREE.Group(); lcLoco(g, ph, { armor: true }); return g; }
function lcRunaway(ph: number): THREE.Group { const g = new THREE.Group(); lcLoco(g, ph, { hot: true }); return g; }

/* ───────────── 아이언클레드 (포격 기갑): 올리브 장갑, 주황 표시등 ───────────── */
const IC: Livery = { hull: 0x7d7f5c, dark: 0x3e4034, trim: 0xa39a72, glow: 0xf0a03c };

/** 경장갑 정찰차: 바퀴 여섯, 경사진 앞판, 작은 기관포 포탑, 안테나 둘 */
function icScout(): THREE.Group {
  const g = new THREE.Group(); const hull = steel(IC.hull), dark = steel(IC.dark), glow = glowMat(IC.glow, 2.6);
  wheelSet(g, [-0.75, 0, 0.75], 0.62, 0.28, IC);
  g.add(mesh(rbox(2.2, 0.5, 1.1, 0.12), hull, 0, 0.72, 0));
  g.add(mesh(rbox(0.8, 0.12, 1.05, 0.05).rotateZ(0.45), hull, 1.15, 0.75, 0));                           // 경사 앞판
  g.add(mesh(rbox(1.0, 0.3, 0.95, 0.1), hull, -0.3, 1.1, 0));
  panelLines(g, dark, -0.9, 0.8, 0.98, 1.0, 4);
  g.add(lit(boxG(0.05, 0.08, 0.7), glow, 1.38, 0.78, 0));
  g.add(mesh(cylG(0.3, 0.16, 20), dark, 0.05, 1.32, 0));
  g.add(mesh(rbox(0.55, 0.24, 0.45, 0.08), hull, 0.05, 1.5, 0));
  barrel(g, 0.3, 1.5, 0, 0.8, 0.05, dark, false);
  for (const z of [-0.4, 0.4]) { limb(g, V(-0.8, 1.2, z), V(-1.0, 2.1, z), 0.015, 0.01, dark, 4); }
  for (const z of [-0.5, 0.5]) g.add(mesh(rbox(0.3, 0.2, 0.08, 0.03), dark, -0.9, 0.85, z * 1.15));     // 예비 연료통
  return g;
}
/** 공성 보행기갑 (5.26 다시 지음): 낮고 넓적한 다이아몬드 몸통에 네 다리를 벌려 버틴 거미 포대.
 *  - 아래는 어두운 쐐기 뼈대, 위는 비탈지게 깎인 올리브 장갑. 둘 사이 이음새를 따라 주황 빛줄
 *  - 깎인 포탑과 몸 길이만 한 긴 공성포(주퇴 덮개·빛 고리·포구 제퇴기), 뒤에 포탄 상자
 *  - 무릎이 몸보다 높이 솟고 정강이가 바깥으로 뻗는 다리, 유압 피스톤, 버팀 발판. 대각선 두 짝씩 번갈아 딛는다 */
const IC_OUT: P2[] = [[1.2, 0], [0.42, 0.7], [-0.88, 0.6], [-1.15, 0], [-0.88, -0.6], [0.42, -0.7]];
const IC_TUR: P2[] = [[0.62, 0], [0.34, 0.42], [-0.55, 0.42], [-0.78, 0.2], [-0.78, -0.2], [-0.55, -0.42], [0.34, -0.42]];
function icWalker(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = steel(IC.hull), dark = steel(IC.dark), trim = steel(IC.trim), glow = glowMat(IC.glow, 2.6);
  const walk = ph >= 0 && ph < 1;
  const y = 1.45 + (walk ? 0.04 * Math.cos(ph * TAU * 2) : 0);
  // 몸통: 어두운 쐐기 배 + 비탈진 장갑 등
  g.add(mesh(wkHull([[IC_OUT, -0.42, 0.55], [IC_OUT, -0.12, 1.02], [IC_OUT, -0.04, 1.02]]), dark, 0, y, 0));
  g.add(mesh(wkHull([[IC_OUT, -0.04, 0.97], [IC_OUT, 0.06, 0.97], [IC_OUT.map(([x, z]) => [x - 0.08, z] as P2), 0.26, 0.72]]), hull, 0, y, 0));
  wkOutline(g, IC_OUT, y - 0.04, 1.0, 0.035, glow, [5, 0, 1]);                                                                            // 앞 모서리 빛줄
  for (const s of [-1, 1]) g.add(lit(new THREE.BoxGeometry(0.9, 0.03, 0.03), glow, -0.25, y + 0.2, s * 0.43));                             // 등 빛줄
  // 포탑
  g.add(mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.12, 8), dark, -0.15, y + 0.3, 0));
  g.add(mesh(wkHull([[IC_TUR, 0, 1], [IC_TUR, 0.18, 1], [IC_TUR.map(([x, z]) => [x - 0.12, z] as P2), 0.42, 0.72]]), hull, -0.15, y + 0.34, 0));
  for (const s of [-1, 1]) g.add(lit(new THREE.BoxGeometry(0.55, 0.03, 0.03), glow, -0.3, y + 0.55, s * 0.4));
  g.add(mesh(wkPrism([[0.18, -0.16], [0.22, 0.14], [0, 0.2], [-0.1, 0], [0, -0.2]], 0.42, 0.04), dark, 0.42, y + 0.6, 0));                // 포 방패
  // 긴 공성포
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.62, 8).rotateZ(-Math.PI / 2), trim, 0.9, y + 0.62, 0));                             // 주퇴 덮개
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 10).rotateZ(-Math.PI / 2), dark, 1.75, y + 0.62, 0));
  g.add(lit(new THREE.TorusGeometry(0.095, 0.018, 3, 12).rotateY(Math.PI / 2), glow, 1.3, y + 0.62, 0));
  g.add(mesh(wkPrism([[0.12, -0.1], [0.14, 0.1], [-0.12, 0.12], [-0.14, -0.12]], 0.26, 0.03), dark, 2.46, y + 0.62, 0));                     // 포구 제퇴기
  g.add(mesh(wkPrism([[0.18, 0], [0.1, 0.12], [-0.18, 0.1], [-0.18, 0]], 0.16, 0.02), dark, -0.05, y + 0.72, 0.26));                         // 조준경
  g.add(lit(new THREE.BoxGeometry(0.03, 0.06, 0.1), glow, 0.14, y + 0.77, 0.26));
  g.add(mesh(wkHull([[[[0.2, 0.32], [-0.3, 0.3], [-0.3, -0.3], [0.2, -0.32]], 0], [[[0.12, 0.26], [-0.26, 0.24], [-0.26, -0.24], [0.12, -0.26]], 0.3]]), trim, -0.95, y + 0.2, 0)); // 포탄 상자
  g.add(lit(new THREE.BoxGeometry(0.03, 0.04, 0.4), glow, -1.25, y + 0.38, 0));
  // 네 다리
  for (const fx of [1, -1]) for (const s of [-1, 1]) {
    const [dx, up] = wkStep(ph, fx * s > 0 ? 0 : 0.5, 0.9, 0.34);
    const hip = V(fx * 0.62, y - 0.02, s * 0.55), foot = V(fx * 1.22 + dx, up, s * 1.6);
    const knee = wkKnee(hip, foot, 1.15, 2.4, V(0, 1, 0));
    const n = knee.clone().sub(hip).cross(foot.clone().sub(knee)).normalize(), out = V(0, 0.4, s).normalize();
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 8), dark, hip.x, hip.y + 0.02, hip.z));
    wkStrut(g, hip, knee, [[0, 0.1], [0.12, 0.17], [0.78, 0.15], [1, 0.07], [1, -0.07], [0.8, -0.12], [0.1, -0.13], [0, -0.08]], 0.24, hull, V(0, 1, 0));
    const kj = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 8), dark); kj.position.copy(knee); kj.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(kj);
    wkRing(g, knee.clone().addScaledVector(n, 0.17 * s * fx), n, 0.12, glow);
    const ank = foot.clone().add(V(0, 0.22, 0));
    wkStrut(g, knee, ank, [[0, 0.12], [0.1, 0.14], [0.85, 0.055], [1, 0.035], [1, -0.03], [0.1, -0.09], [0, -0.08]], 0.17, dark, out);
    wkStrut(g, knee.clone().lerp(ank, 0.04), knee.clone().lerp(ank, 0.5), [[0, 0.13], [0.2, 0.19], [0.9, 0.12], [1, 0.08], [0.4, 0.08]], 0.2, hull, out);   // 정강이 덧판
    wkSeam(g, knee.clone().lerp(ank, 0.55).addScaledVector(out, 0.075), knee.clone().lerp(ank, 0.85).addScaledVector(out, 0.05), 0.028, glow);
    wkRod(g, hip.clone().lerp(knee, 0.45), knee.clone().lerp(ank, 0.35), 0.035, 0.035, trim, 6);                                          // 유압 피스톤
    g.add(mesh(wkSlab([[0.24, 0], [0.12, 0.2], [-0.12, 0.2], [-0.24, 0], [-0.12, -0.2], [0.12, -0.2]], 0.1, 0.03), dark, foot.x, foot.y + 0.05, foot.z));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.18, 6), trim, foot.x, foot.y + 0.18, foot.z));
  }
  return g;
}
/** 수리 드론: 네 회전 날개 + 아래로 내린 집게 팔 둘, 가운데 초록 수리 빛 */
function icDrone(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = steel(IC.hull), dark = steel(IC.dark), heal = glowMat(0x8dffb0, 3);
  const y = hoverY(ph, 1.4); const spin = ph >= 0 ? ph * Math.PI * 12 : 0.4;
  g.add(mesh(rbox(0.6, 0.25, 0.6, 0.1), hull, 0, y, 0));
  g.add(lit(sphere(0.12, 0.12, 0.12), heal, 0, y - 0.18, 0));
  for (const [x, z] of [[0.45, 0.45], [0.45, -0.45], [-0.45, 0.45], [-0.45, -0.45]]) {
    limb(g, V(0, y, 0), V(x, y + 0.05, z), 0.03, 0.03, dark, 6);
    g.add(mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 20).rotateX(Math.PI / 2), dark, x, y + 0.06, z));
    const bl = mesh(boxG(0.4, 0.01, 0.05), dark, x, y + 0.08, z); bl.rotation.y = spin + x * z * 4; g.add(bl);
  }
  for (const s of [-1, 1]) { limb(g, V(0.1, y - 0.1, s * 0.15), V(0.3, y - 0.45, s * 0.12), 0.025, 0.02, dark, 6); g.add(lit(sphere(0.035, 0.035, 0.035), heal, 0.32, y - 0.48, s * 0.12)); }
  return g;
}
/** 장거리 레일건 전차: 넓은 궤도 차체와 측면 장갑 치마, 몸 두 배 길이의 쌍레일 포신, 가속 코일 */
function icRail(): THREE.Group {
  const g = new THREE.Group(); const hull = steel(IC.hull), dark = steel(IC.dark), glow = glowMat(IC.glow, 2.8);
  for (const s of [-1, 1]) { trackSide(g, 3.2, s * 1.05, 0.62, 0.55, IC); g.add(mesh(rbox(2.9, 0.4, 0.08, 0.03), hull, 0.05, 0.72, s * 1.36)); }
  g.add(mesh(rbox(3.0, 0.55, 1.6, 0.15), hull, 0, 0.95, 0));
  g.add(mesh(rbox(0.7, 0.14, 1.55, 0.05).rotateZ(0.5), hull, 1.55, 0.95, 0));
  panelLines(g, dark, -1.2, 1.1, 1.23, 1.5, 5);
  g.add(lit(boxG(0.05, 0.08, 1.1), glow, 1.83, 0.95, 0));
  g.add(mesh(cylG(0.75, 0.25, 26), dark, -0.2, 1.35, 0));
  g.add(mesh(rbox(1.5, 0.55, 1.2, 0.2), hull, -0.3, 1.7, 0));
  for (const dz of [-0.12, 0.12]) g.add(mesh(rbox(3.4, 0.1, 0.08, 0.03), dark, 1.9, 1.75, dz));        // 레일 둘
  for (let i = 0; i < 5; i++) { g.add(mesh(rbox(0.12, 0.38, 0.46, 0.05), steel(IC.trim), 0.8 + i * 0.6, 1.75, 0)); g.add(lit(boxG(0.13, 0.06, 0.2), glow, 0.8 + i * 0.6, 1.94, 0)); }
  g.add(mesh(cylG(0.18, 0.7, 16).rotateX(Math.PI / 2), dark, -0.9, 1.95, 0));                            // 축전지
  return g;
}

/* ───────────── 로건 (요새 수호): 청회색 강철, 남빛 표시등 ───────────── */
const LG: Livery = { hull: 0x6f7c8c, dark: 0x343c48, trim: 0x9aa6b6, glow: 0x8ea8ff };

/**
 * 방벽 수호병: 몸을 다 가리는 높은 강철 탑 방패. 가로로 휜 판(두께·깎은 모서리) 위에 위·아래 덧댄 장갑판 두 장,
 * 밝은 강철 테, 위쪽 관측 틈(안쪽 남빛), 판 사이 사격 구멍으로 내민 총열, 옆 손잡이, 아래 받침 발, 남빛 상태 표시줄.
 */
function lgGuard(ph: number): THREE.Group {
  const g = new THREE.Group(); trooper(g, ph, LG, { bulk: 1.15, pack: 'plain' });
  const hull = steel(LG.hull), dark = steel(LG.dark), trim = steel(LG.trim), glow = glowMat(LG.glow, 1.5);
  const slit = kitMat(new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.9, metalness: 0.2 }));
  // 왼팔은 방패 뒤 손잡이를, 오른팔은 사격 구멍 뒤 총을 잡는다
  limb(g, V(0.02, 1.55, 0.36), V(0.36, 1.22, 0.3), 0.09, 0.08, dark, 8);
  limb(g, V(0.02, 1.5, -0.36), V(0.34, 1.16, -0.18), 0.09, 0.08, dark, 8);
  const S = new THREE.Group(); S.position.set(0.44, 0, 0.04); g.add(S);
  const W = 0.42;
  const f: ShieldForm = {
    v0: 0.3, v1: 1.9, thick: 0.08, rows: 14, cols: 6,
    hw: (v) => v < 0.42 ? W - 0.08 + (v - 0.3) / 0.12 * 0.08 : v > 1.66 ? W - (v - 1.66) / 0.24 * 0.13 : W,
    bulge: (u, v) => 0.11 * (1 - (u / W) ** 2) + 0.025 * (1 - ((v - 1.1) / 0.8) ** 2),
  };
  S.add(mesh(shieldBody(f, 0.025), dark));
  S.add(mesh(shieldRim(f, 0.05, 0.03), trim));
  // 덧댄 장갑판: 위(관측 틈 아래) · 아래(넓은 판, 아래 모서리 깎음)
  const up = { v0: 1.2, v1: 1.6, thick: 0.035, rows: 4, cols: 5, hw: () => W - 0.08 };
  const lo = { v0: 0.44, v1: 1.1, thick: 0.035, rows: 6, cols: 5, hw: (v: number) => W - 0.08 - Math.max(0, 0.52 - v) * 0.6 };
  S.add(mesh(frontPlate(f, up), hull));
  S.add(mesh(frontPlate(f, lo), hull));
  // 판 귀퉁이 볼트
  for (const [u, v] of [[-0.29, 1.26], [0.29, 1.26], [-0.29, 1.54], [0.29, 1.54], [-0.29, 1.03], [0.29, 1.03], [-0.25, 0.52], [0.25, 0.52]] as const)
    S.add(onFront(f, mesh(new THREE.SphereGeometry(0.018, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), trim), u, v, 0.035));
  // 관측 틈: 어두운 홈 + 안쪽 남빛 줄, 위에 차양 능선
  S.add(onFront(f, mesh(new THREE.BoxGeometry(0.03, 0.05, 0.36), slit), 0, 1.72, 0));
  S.add(onFront(f, lit(new THREE.BoxGeometry(0.03, 0.014, 0.28), glowMat(LG.glow, 2.2)), 0, 1.72, 0.004));
  S.add(mesh(frontRib(f, [[-0.24, 1.775], [0, 1.79], [0.24, 1.775]], 0.04, 0.03), hull));
  // 사격 구멍: 판 사이 홈의 두꺼운 고리 + 내민 총열(제퇴기)
  const port = V(-0.2, 1.15, 0);
  S.add(onFront(f, mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 18).rotateY(Math.PI / 2), trim), port.x, port.y, 0.045));
  S.add(onFront(f, mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 16).rotateZ(Math.PI / 2), slit), port.x, port.y, 0.02));
  barrel(g, 0.36, 1.15, 0.04 + port.x, 0.6, 0.038, dark, true);
  // 남빛 상태 표시줄 (아래 판 위쪽 오른편) · 갈매기 무늬 (아래 판)
  for (let i = 0; i < 3; i++) S.add(onFront(f, lit(new THREE.BoxGeometry(0.02, 0.028, 0.05), glow), 0.1 + i * 0.065, 0.98, 0.036));
  S.add(mesh(frontRib(f, [[-0.2, 0.62], [0, 0.82], [0.2, 0.62]], 0.05, 0.006, 0.035), trim));
  S.add(mesh(frontRib(f, [[-0.2, 0.5], [0, 0.7], [0.2, 0.5]], 0.05, 0.006, 0.035), trim));
  // 긁힌 자국
  for (const [a, b] of [[[0.06, 1.42], [0.2, 1.33]], [[-0.15, 1.5], [-0.05, 1.47]], [[0.24, 0.86], [0.3, 0.74]]] as const)
    S.add(mesh(frontRib(f, [a as [number, number], b as [number, number]], 0.012, 0.003, 0.035), trim));
  // 옆 손잡이 (양쪽 가장자리 바깥으로 짧은 막대) · 아래 받침 발
  for (const s of [-1, 1]) {
    S.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8), dark, 0.02, 1.0, s * (W + 0.045)));
    for (const v of [0.86, 1.14]) S.add(mesh(rbox(0.05, 0.035, 0.06, 0.01), dark, 0.02, v, s * (W + 0.02)));
    S.add(mesh(new THREE.ConeGeometry(0.045, 0.14, 4).rotateX(Math.PI).scale(1.2, 1, 0.6), dark, 0.0, 0.24, s * 0.22));
  }
  return g;
}
/** 바위성채: 떠 있는 거대 전함. 겹층 선체, 함교 탑, 3연장 포탑 셋, 아래 남빛 부양 엔진 */
function lgCitadel(ph: number): THREE.Group {
  const g = new THREE.Group(); const hull = steel(LG.hull), dark = steel(LG.dark), trim = steel(LG.trim), glow = glowMat(LG.glow, 3);
  const y = hoverY(ph, 1.6);
  const keel = new THREE.Shape(); keel.moveTo(-2.2, -0.9); keel.lineTo(1.6, -0.9); keel.lineTo(2.6, 0); keel.lineTo(1.6, 0.9); keel.lineTo(-2.2, 0.9); keel.lineTo(-2.5, 0); keel.closePath();
  const deck = (sc: number, h: number, yy: number, m: THREE.Material) => {
    const geo = new THREE.ExtrudeGeometry(keel, { depth: h, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).rotateX(-Math.PI / 2).scale(sc, 1, sc);
    g.add(mesh(geo, m, 0, yy, 0));
  };
  deck(1, 0.6, y - 0.3, dark); deck(0.92, 0.5, y + 0.3, hull); deck(0.6, 0.35, y + 0.8, trim);
  for (let i = 0; i < 6; i++) g.add(mesh(boxG(0.03, 0.02, 1.5), dark, -1.6 + i * 0.6, y + 0.82, 0));
  // 함교 탑
  g.add(mesh(rbox(0.7, 0.9, 0.8, 0.12), hull, -1.1, y + 1.55, 0));
  g.add(lit(boxG(0.05, 0.1, 0.65), glow, -0.74, y + 1.75, 0));
  limb(g, V(-1.2, y + 2.0, 0), V(-1.2, y + 2.8, 0), 0.04, 0.02, dark, 6);
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 20).rotateX(Math.PI / 2), dark, -1.2, y + 2.5, 0));
  // 포탑 셋
  for (const [tx, ty] of [[1.25, y + 0.85], [0.35, y + 1.25], [-0.3, y + 0.85]] as const) {
    g.add(mesh(cylG(0.38, 0.14, 24), dark, tx, ty + 0.05, 0));
    g.add(mesh(rbox(0.75, 0.32, 0.62, 0.12), hull, tx, ty + 0.27, 0));
    for (const dz of [-0.18, 0, 0.18]) barrel(g, tx + 0.3, ty + 0.3, dz, 0.9, 0.05, dark, false);
  }
  // 부양 엔진
  for (const x of [-1.6, -0.4, 0.8]) for (const s of [-1, 1]) {
    g.add(mesh(cylG(0.28, 0.2, 22), dark, x, y - 0.42, s * 0.55));
    g.add(lit(cylG(0.22, 0.04, 22), glow, x, y - 0.53, s * 0.55));
  }
  return g;
}
/** 철갑 포격차: 궤도 차체 위 높은 상자 포탑(포곽), 굵은 포신 + 포구 제퇴기, 뒤에 박는 발톱 */
function lgHowitzer(): THREE.Group {
  const g = new THREE.Group(); const hull = steel(LG.hull), dark = steel(LG.dark), glow = glowMat(LG.glow, 2.6);
  for (const s of [-1, 1]) trackSide(g, 2.8, s * 0.95, 0.58, 0.5, LG);
  g.add(mesh(rbox(2.7, 0.5, 1.45, 0.14), hull, 0, 0.85, 0));
  g.add(mesh(rbox(1.7, 0.85, 1.35, 0.18), hull, -0.4, 1.5, 0));
  g.add(mesh(rbox(0.5, 0.65, 1.2, 0.1).rotateZ(-0.35), hull, 0.5, 1.45, 0));
  panelLines(g, dark, -1.1, 0.2, 1.93, 1.3, 4);
  barrel(g, 0.6, 1.55, 0, 2.0, 0.15, dark);
  g.add(lit(boxG(0.05, 0.08, 0.9), glow, 1.36, 0.88, 0));
  for (const s of [-1, 1]) limb(g, V(-1.3, 0.8, s * 0.45), V(-1.8, 0.1, s * 0.55), 0.07, 0.05, dark, 6);     // 박는 발톱
  g.add(mesh(rbox(0.45, 0.4, 0.9, 0.08), dark, -1.35, 1.2, 0));
  return g;
}
/**
 * 엄폐 기갑병 (5.x 다시 지음, 「사냥매」 틀): 빙창 보행기보다 곧게 서고 어깨가 넓은 새 다리 기갑.
 * 양 어깨에서 내려온 큰 엄폐판 둘이 앞쪽으로 감싸 몸을 가리고, 그 사이로 넓적한 머리의 가로 눈띠가 내다본다.
 * 등 위엔 앞을 향한 짧은 쌍열 기관포, 등 뒤엔 엄폐막을 펼치는 빛 고리 돛대.
 */
function lgCoverMech(ph: number): THREE.Group {
  const g = new THREE.Group();
  const armor = steel(LG.trim), hull = steel(LG.hull), frame = steel(LG.dark), jnt = steel(0x1d222a), glow = glowMat(LG.glow, 2.8);
  const p = ph >= 0 ? ph * TAU : 0, walk = ph >= 0;
  const y = 1.78 + (walk ? Math.cos(2 * p) * 0.045 : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); body.rotation.set(walk ? Math.sin(p) * 0.035 : 0, 0, -0.08 + (walk ? Math.sin(2 * p) * 0.012 : 0)); g.add(body);
  // 뼈대 몸통(두툼한 육각 쐐기) + 등 장갑 + 앞 가슴판
  body.add(mesh(chamfer([[0.66, 0.0], [0.42, 0.42], [-0.18, 0.55], [-0.62, 0.38], [-0.62, -0.16], [0.2, -0.38]], 0.84, 0.07), frame));
  body.add(mesh(chamfer([[0.52, 0.16], [0.38, 0.46], [-0.14, 0.62], [-0.66, 0.46], [-0.3, 0.38], [0.28, 0.32]], 0.92, 0.06), armor));
  body.add(mesh(chamfer([[-0.6, 0.42], [-0.74, 0.32], [-0.8, -0.1], [-0.66, -0.18], [-0.62, 0.1]], 0.74, 0.04), hull));                // 뒤 장갑
  body.add(mesh(chamfer([[0.68, 0.06], [0.56, 0.34], [0.36, 0.28], [0.36, -0.3], [0.5, -0.32]], 0.7, 0.05), hull));
  for (const s of [-1, 1]) body.add(lit(boxG(0.03, 0.026, 0.5), glow, 0.7, -0.05 - 0.12 * (s + 1), 0));                 // 가슴 빛 줄 둘
  for (const s of [-1, 1]) {                                                                                                // 옆 장갑 + 빛 줄
    const sp = mesh(chamfer([[0.46, 0.3], [-0.1, 0.48], [-0.68, 0.36], [-0.74, -0.12], [-0.25, -0.36], [0.34, -0.3]], 0.08, 0.02), armor, 0, 0, s * 0.45); sp.rotation.x = s * 0.1; body.add(sp);
    body.add(lit(boxG(0.7, 0.026, 0.03), glow, -0.18, 0.08, s * 0.505));
  }
  // 머리: 넓고 낮은 망치 머리 + 가로 눈띠 + 이마 덮개
  const head = new THREE.Group(); head.position.set(0.42, 0.5, 0); body.add(head);
  head.add(mesh(chamfer([[0.34, -0.02], [0.24, 0.14], [-0.2, 0.17], [-0.26, -0.05], [0.18, -0.1]], 0.62, 0.04), hull));
  head.add(mesh(chamfer([[0.3, 0.1], [0.2, 0.2], [-0.22, 0.22], [-0.12, 0.12]], 0.7, 0.03), armor));
  head.add(lit(boxG(0.06, 0.04, 0.56), glow, 0.3, 0.04, 0));
  for (const s of [-1, 1]) head.add(lit(new THREE.SphereGeometry(0.035, 8, 6), glow, 0.32, -0.04, s * 0.17));
  // 양 어깨의 엄폐판: 어깨 관절 → 팔 → 앞으로 감싸는 큰 판 (밝은 판 + 어두운 안쪽 틀 + 세로 빛 줄 + 엿보기 틈)
  for (const s of [-1, 1]) {
    const sh = V(0.05, 0.3, s * 0.56);
    body.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 14).rotateX(Math.PI / 2), jnt, sh.x, sh.y, sh.z));
    const pl = new THREE.Group(); pl.position.set(0.5, -0.08, s * 0.9); pl.rotation.set(s * 0.08, s * 0.5 + (walk ? Math.sin(p) * 0.03 : 0), 0); body.add(pl);
    strut(body, sh, V(0.45, 0.02, s * 0.84), 0.07, 0.06, frame);
    pl.add(mesh(chamfer([[0.34, -0.62], [0.44, 0.3], [0.2, 0.62], [-0.28, 0.5], [-0.34, -0.36], [0.06, -0.86]], 0.1, 0.03), armor));
    pl.add(mesh(chamfer([[0.24, -0.5], [0.32, 0.24], [0.14, 0.46], [-0.2, 0.38], [-0.26, -0.28], [0.05, -0.66]], 0.08, 0.02), frame, 0, 0, -s * 0.06));
    pl.add(lit(boxG(0.03, 0.7, 0.03), glow, 0.36, -0.1, s * 0.055));
    pl.add(lit(boxG(0.3, 0.03, 0.03), glow, 0.0, 0.32, s * 0.055));
  }
  // 등 위 쌍열 기관포 (앞을 본다)
  body.add(mesh(chamfer([[0.34, 0], [0.2, 0.19], [-0.38, 0.17], [-0.44, 0]], 0.4, 0.04), frame, -0.15, 0.6, 0));
  for (const dz of [-0.1, 0.1]) {
    strut(body, V(0.15, 0.7, dz), V(0.95, 0.7, dz), 0.05, 0.045, frame);
    body.add(mesh(cylG(0.065, 0.14, 12).rotateZ(Math.PI / 2), hull, 0.92, 0.7, dz));
  }
  body.add(lit(boxG(0.03, 0.025, 0.3), glow, 0.2, 0.79, 0));
  // 등 뒤 엄폐막 돛대: 빛 고리 + 빛 알
  strut(body, V(-0.5, 0.45, 0), V(-0.68, 0.82, 0), 0.05, 0.035, frame);
  body.add(lit(new THREE.TorusGeometry(0.14, 0.025, 6, 20).rotateX(Math.PI / 2), glow, -0.69, 0.84, 0));
  body.add(lit(new THREE.SphereGeometry(0.05, 10, 8), glow, -0.69, 0.84, 0));
  // 새 다리 둘 (빙창보다 짧고 굵다)
  const plate: P2[] = [[-0.15, 0.27], [0.6, 0.22], [1.0, 0.04], [0.85, -0.17], [0.06, -0.25]];
  for (const s of [-1, 1]) raptorLeg(g, ph, s, { hip: V(-0.12, y - 0.25, s * 0.5), footX: 0.1, thigh: 0.72, shin: 0.74, meta: 0.5, stride: 0.33, lift: 0.18, plate, plateW: 0.32, r: 0.12, toe: 0.42, toeW: 0.11, armor, mid: hull, frame, joint: jnt, glow });
  return g;
}


/* ───────────── 4.56 카론 (망령 영웅) ───────────── */

const boneMat = (hex = 0xd6ccbb) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0, flatShading: true }));
const ash = (hex = 0x4b4a4c) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.25, roughness: 0.95, metalness: 0, flatShading: true, side: THREE.DoubleSide }));

/** 재 기둥: 몸 아래가 연기처럼 가늘어지며 흩어진다 (top 높이·폭) */
function ashColumn(g: THREE.Group, top: number, w: number, m: THREE.Material): void {
  const prof = [[0.05, 0.05], [0.22, 0.2], [0.45, 0.45], [0.75, 0.72], [0.95, 0.9], [1, 1]].map(([r, yy]) => new THREE.Vector2(r * w, yy * top));
  const col = new THREE.LatheGeometry(prof, 10);
  const pos = col.attributes.position;
  for (let i = 0; i < pos.count; i++) { // 해진 가장자리
    const yy = pos.getY(i); if (yy > top * 0.5) continue;
    const a = Math.atan2(pos.getZ(i), pos.getX(i)); const k = 1 + 0.25 * Math.sin(a * 5 + yy * 9);
    pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
  }
  col.computeVertexNormals();
  g.add(mesh(col, m, 0, 0, 0));
}

/** 뼈 손: 손목에서 갈퀴 셋 */
function boneClaw(g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, len: number): void {
  for (let i = -1; i <= 1; i++) {
    const o = mesh(new THREE.ConeGeometry(len * 0.12, len, 5).rotateZ(-Math.PI / 2 - 0.5), m, x + len * 0.35, y - len * 0.3, z + i * len * 0.18);
    o.rotation.y = i * 0.25; g.add(o);
  }
}

/**
 * 카론 (4.66 다시 지음, 초상화 기준): 금 간 잿빛 돌판으로 된 키 크고 마른 거인.
 * 매끈한 달걀 머리에 세로 금, 목 뒤 한쪽으로 부챗살처럼 솟은 뼈 가시, 가슴의 갈라진 틈에서 보라 넋빛이 샌다.
 * 긴 다리로 성큼 걷고, 공격하면 오른팔을 크게 휘둘러 앞을 쓸어 친다.
 */
function charonHero(ph: number): THREE.Group {
  const nb = hasHumans() ? charonHeroBody(ph) : null;
  if (nb) return nb;
  const stone = kitMat(new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95, metalness: 0, flatShading: true }));
  const crack = kitMat(new THREE.MeshStandardMaterial({ color: 0x2e2a28, roughness: 1, metalness: 0, flatShading: true }));
  const head = kitMat(new THREE.MeshStandardMaterial({ color: 0xb8b0a2, roughness: 0.7, metalness: 0, flatShading: true }));
  const bone = boneMat(0xb9a98c), seam = edgeMat(0xd2b6ff, 3.0), soul = glowMat(0xb48cff, 2.4);
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, a = S ? 1 - S.rest : 0;   // a: 공격 자세 세기
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * Math.PI * 2 : it >= 0 ? it : 0;
  const breathe = it >= 0 ? Math.sin(t) : 0;
  const g = new THREE.Group();
  const rock = (sx: number, sy: number, sz: number, seed: number) => bumpy(new THREE.SphereGeometry(1, 12, 9).scale(sx, sy, sz), 0.1, 4, seed);
  const bob = walking ? Math.abs(Math.sin(t)) * 0.06 : 0;
  // 다리: 길고 마른 돌 다리, 성큼 걷는다
  for (const s of [-1, 1]) {
    // 칠 때: 왼발(+z)을 앞으로 크게 내딛고 오른발은 뒤로 버틴다
    const [dx, up] = walking ? gait(ph, 0, s, 0.42, 0.16) : S ? [a * (s === 1 ? 0.12 + S.lunge * 0.3 : -0.12), 0] : [s * 0.05, 0];
    const hip = V(0, 1.42 + bob, s * 0.2), foot = V(dx, 0.08 + up, s * 0.24);
    const knee = hip.clone().lerp(foot, 0.5).add(V(0.12, 0.02, 0));
    limb(g, hip, knee, 0.15, 0.11, stone, 7); limb(g, knee, foot, 0.11, 0.07, stone, 7);
    g.add(mesh(rock(0.12, 0.1, 0.11, 3 + s), crack, knee.x + 0.04, knee.y, knee.z));
    g.add(mesh(new THREE.BoxGeometry(0.34, 0.09, 0.15), stone, foot.x + 0.08, foot.y - 0.02, foot.z));
  }
  const up = new THREE.Group(); up.position.y = bob + breathe * 0.025; g.add(up);
  // 몸을 비튼다 (공격: 오른쪽으로 크게 감았다가 왼쪽으로 풀며 친다) · 걸을 땐 어깨를 굴린다
  up.rotation.y = S ? a * (0.2 - S.sw * 0.6) : walking ? Math.sin(t) * 0.1 : breathe * 0.03;
  up.rotation.x = walking ? Math.sin(t) * 0.045 : 0;
  up.rotation.z = -(S ? 0.03 + a * S.lunge * 0.07 : walking ? 0.05 : 0.015);
  // 골반 · 잘록한 허리 · 넓은 가슴 (모두 금 간 돌덩이)
  up.add(mesh(rock(0.2, 0.15, 0.27, 1), stone, 0, 1.45, 0));
  up.add(mesh(rock(0.17, 0.22, 0.22, 2), stone, 0.02, 1.72, 0));
  up.add(mesh(rock(0.27, 0.36, 0.42, 5), stone, 0.02, 2.18, 0));
  // 돌판 사이 어두운 금 (가슴·배에 가는 줄 몇 가닥)
  for (const [y1, z1, y2, z2] of [[2.42, 0.18, 2.18, 0.3], [2.3, -0.2, 2.05, -0.32], [2.0, 0.12, 1.8, 0.2], [1.9, -0.1, 1.68, -0.16]]) limb(up, V(0.27, y1, z1), V(0.25, y2, z2), 0.014, 0.012, crack, 4);
  // 가슴의 갈라진 틈: 위에서 아래로 지그재그 넋빛
  const zig = [[2.5, 0.02], [2.34, -0.04], [2.2, 0.03], [2.04, -0.03], [1.88, 0.02], [1.72, -0.02]];
  for (let i = 0; i < zig.length - 1; i++) {
    const [y1, z1] = zig[i], [y2, z2] = zig[i + 1];
    limb(up, V(0.28, y1, z1), V(0.27, y2, z2), 0.022, 0.022, seam, 4);
  }
  for (let k = 0; k < 3; k++) up.add(lit(new THREE.SphereGeometry(0.03, 6, 5), soul, 0.36 + k * 0.04, 2.3 - k * 0.22, 0.05 * (k - 1)));
  // 어깨: 둥근 돌 덩이
  for (const s of [-1, 1]) up.add(mesh(rock(0.17, 0.15, 0.17, 9 + s), stone, -0.02, 2.46, s * 0.42));
  // 목 · 달걀 머리 (앞으로 숙인) + 세로 금
  limb(up, V(0, 2.5, 0), V(0.06, 2.68, 0), 0.08, 0.07, crack, 6);
  const hd = mesh(new THREE.SphereGeometry(1, 16, 12).scale(0.17, 0.25, 0.16), head, 0.1, 2.88, 0); hd.rotation.z = -0.25 + breathe * 0.04 - (walking ? Math.abs(Math.sin(t)) * 0.05 : 0); up.add(hd);
  up.add(mesh(new THREE.BoxGeometry(0.012, 0.36, 0.014), crack, 0.26, 2.88, 0.0).rotateZ(-0.25));
  // 목 뒤 뼈 가시: 왼쪽 어깨 뒤로 부챗살 여섯
  for (let i = 0; i < 6; i++) {
    const a = i / 5;
    const base = V(-0.14, 2.5 + a * 0.12, 0.1 + a * 0.22), tip = V(-0.42 - a * 0.1, 2.95 + (1 - Math.abs(a - 0.4)) * 0.35, 0.25 + a * 0.55);
    const mid = base.clone().lerp(tip, 0.5).add(V(-0.12, 0, 0));
    limb(up, base, mid, 0.04, 0.03, bone, 5); limb(up, mid, tip, 0.03, 0.006, bone, 5);
  }
  // 팔: 길고 마른 돌 팔. 걸을 때 다리와 엇갈려 흔들리고, 공격하면 오른팔이 앞을 쓸어 친다
  for (const s of [-1, 1]) {
    const sh = V(-0.02, 2.42, s * 0.46);
    let el: THREE.Vector3, wr: THREE.Vector3;
    const sw = walking ? -s * Math.sin(t) * 0.22 : breathe * 0.03;
    el = V(0.05 + sw, 1.9, s * 0.56); wr = V(0.12 + sw * 1.6, 1.38 + breathe * 0.02, s * 0.58);
    if (S && s === -1) {   // 4.68 오른팔(-z): 넋 덩이를 머리 뒤로 높이 들었다가 → 앞으로 내던진다
      const k = (S.sw + 1) / 2;
      const aw = V(-0.4, 3.05, -0.42).lerp(V(1.0, 2.25, -0.2), k);
      const ae = sh.clone().lerp(aw, 0.5).add(V(-0.08, 0.16, -0.1));
      wr = wr.clone().lerp(aw, a); el = el.clone().lerp(ae, a);
    } else if (S && s === 1) {   // 왼팔: 뒤로 빼서 몸을 받친다
      wr = wr.clone().lerp(V(-0.22, 1.62, 0.7), a); el = el.clone().lerp(V(-0.1, 1.98, 0.64), a);
    }
    limb(up, sh, el, 0.11, 0.085, stone, 6); limb(up, el, wr, 0.085, 0.06, stone, 6);
    up.add(mesh(rock(0.09, 0.08, 0.09, 11 + s), crack, el.x, el.y, el.z));
    boneClaw(up, bone, wr.x, wr.y, wr.z, 0.36);
  }
  // 4.68 손에 모이는 넋 덩이: 들어 올릴 때 커지고, 던지는 순간 손을 떠난다 (날아가는 건 전장의 탄환이 그린다)
  if (S && S.sw < 0.6) {
    const k = (S.sw + 1) / 2, r = 0.12 + (1 - Math.abs(S.sw)) * 0.06 + (S.sw < 0 ? 0.08 : 0);
    const hp = V(-0.4, 3.05, -0.42).lerp(V(1.0, 2.25, -0.2), k).add(V(0.12, 0.1, 0));
    up.add(lit(new THREE.SphereGeometry(r, 10, 8), soul, hp.x, hp.y, hp.z));
    up.add(lit(new THREE.SphereGeometry(r * 1.7, 10, 8), seam, hp.x, hp.y, hp.z));
  }
  // 몸에서 피어오르는 넋 연기 몇 가닥
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + t * 0.5; up.add(lit(new THREE.SphereGeometry(0.04, 6, 5), soul, -0.1 + Math.cos(a) * 0.35, 2.0 + k * 0.25, Math.sin(a) * 0.45)); }
  // 땅: 넋 고리 (영웅 표시)
  g.add(lit(new THREE.RingGeometry(0.62, 0.72, 12).rotateX(-Math.PI / 2), soul, 0, 0.04, 0));
  return g;
}

/** 묶인 망자: 구부정한 재 몸에 작은 뼈 가면, 갈퀴 손 둘 */
function chaThrall(ph: number): THREE.Group {
  const bone = boneMat(), smoke = ash(0x575658), soul = glowMat(0xc4b8e8, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 0.3); const sw = Math.sin(ph >= 0 ? ph * Math.PI * 2 : 0);
  ashColumn(g, y + 0.9, 0.32, smoke);
  g.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.24, 0.2, 0.28), bone, 0.05, y + 1.0, 0));
  g.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.15, 0.14, 0.17), bone, 0.2, y + 1.22, 0));
  g.add(lit(new THREE.BoxGeometry(0.015, 0.16, 0.02), soul, 0.36, y + 1.22, 0));
  for (const s of [-1, 1]) {
    const sh = V(0.05, y + 1.05, s * 0.24), wr = V(0.35 + s * sw * 0.1, y + 0.7, s * 0.3);
    limb(g, sh, wr, 0.045, 0.03, bone, 5); boneClaw(g, bone, wr.x, wr.y, wr.z, 0.2);
  }
  return g;
}

/** 뼈 투척자: 가는 재 몸, 한 팔에 갈비뼈 창을 쳐들었다 */
function chaBonecaster(ph: number): THREE.Group {
  const bone = boneMat(), smoke = ash(0x525153), soul = glowMat(0xc4b8e8, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 0.35);
  ashColumn(g, y + 1.1, 0.26, smoke);
  g.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.2, 0.26, 0.22), bone, 0, y + 1.2, 0));
  g.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.14, 0.13, 0.16), bone, 0.04, y + 1.55, 0));
  g.add(lit(new THREE.BoxGeometry(0.015, 0.15, 0.02), soul, 0.18, y + 1.55, 0));
  const sh = V(0, y + 1.35, 0.22), el = V(-0.15, y + 1.7, 0.3), wr = V(-0.05, y + 2.0, 0.28);
  limb(g, sh, el, 0.04, 0.032, bone, 5); limb(g, el, wr, 0.032, 0.025, bone, 5);
  const spear = mesh(new THREE.ConeGeometry(0.04, 0.9, 5).rotateZ(-Math.PI / 2 - 0.35), bone, wr.x + 0.15, wr.y + 0.1, wr.z); g.add(spear);
  limb(g, V(0, y + 1.35, -0.22), V(0.25, y + 1.0, -0.3), 0.04, 0.03, bone, 5);
  return g;
}

/** 납골 거수: 뼈 무더기가 뭉쳐 굴러가는 큰 망령, 틈 사이로 넋 불빛 */
function chaOssuary(ph: number): THREE.Group {
  const bone = boneMat(), dark = boneMat(0x9c917f), smoke = ash(0x474648), soul = glowMat(0xc4b8e8, 2.4);
  const g = new THREE.Group(); const y = hoverY(ph, 0.2);
  ashColumn(g, y + 0.6, 0.7, smoke);
  g.add(lit(new THREE.IcosahedronGeometry(0.35, 0), soul, 0, y + 1.0, 0));
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399, el = (i % 5) * 0.32 - 0.6;
    const r = 0.62, x = Math.cos(a) * Math.cos(el) * r, z = Math.sin(a) * Math.cos(el) * r, yy = y + 1.0 + Math.sin(el) * r * 0.9;
    const piece = i % 3 === 0
      ? mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.17, 0.15, 0.19), bone, x, yy, z)            // 작은 가면
      : mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 5), i % 2 ? bone : dark, x, yy, z);      // 뼈 토막
    piece.rotation.set(a, el, a * 0.5); g.add(piece);
  }
  for (const s of [-1, 1]) { limb(g, V(0.1, y + 1.0, s * 0.55), V(0.6, y + 0.35, s * 0.6), 0.09, 0.06, bone, 6); boneClaw(g, bone, 0.6, y + 0.35, s * 0.6, 0.34); }
  return g;
}

/** 수행 망령: 카론 가슴에서 빠져나온 희미한 넋 (엔진이 echo 로 비치게 그린다) */
function chaWraith(ph: number): THREE.Group {
  const g = chaThrall(ph); g.scale.setScalar(1.1); return g;
}

/* ───────────── 마렌 (서리 잠수 정찰대): 흰 잠수 판금, 물빛(아쿠아) 표시등 ───────────── */

/** 흰 잠수 판금: 매끈하고 살짝 광택 */
const divePlate = (hex = 0xe2eaf1) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.1 }));
/** 물: 반투명 물빛, 속에서 은은히 빛난다 */
const waterMat = (op = 0.6) => kitMat(new THREE.MeshStandardMaterial({ color: 0x5fd4ff, emissive: 0x38c8ff, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0, transparent: true, opacity: op, depthWrite: false }));
const MAR_GLOW = 0x38c8ff;
/** 길이 방향(+x)으로 눕힌 원기둥 */
const cylX = (r1: number, r2: number, len: number, seg = 14) => new THREE.CylinderGeometry(r2, r1, len, seg).rotateZ(-Math.PI / 2);

/** 물결 잠수병: 흰 잠수복 판금, 둥근 투구에 물빛 둥근 창, 밀봉 깃과 호흡관, 등에 작은 공기통, 물총 소총 */
function marDiver(ph: number): THREE.Group {
  const g = new THREE.Group();
  const shell = divePlate(), suit = snow(0x2c3e52), trim = snow(0x8ea4b6), glow = glowMat(MAR_GLOW, 2.8), visor = edgeMat(0x7fdcff, 1.3);
  const [dx] = gait(ph, 0, 1, 0.2, 0.1);
  const bob = ph >= 0 ? Math.abs(Math.sin(ph * TAU)) * 0.03 : 0;
  // 다리: 검푸른 잠수복 + 흰 정강이 판 + 넓적한 장화
  for (const s of [-1, 1]) {
    const foot = V(s * dx, 0.08, s * 0.15);
    limb(g, V(0, 0.74 + bob, s * 0.13), foot.clone().add(V(0, 0.1, 0)), 0.1, 0.08, suit, 5);
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.26, 10), shell, foot.x * 0.85, 0.3, foot.z));
    g.add(mesh(rbox(0.3, 0.1, 0.15, 0.04), shell, foot.x + 0.05, 0.05, foot.z));
  }
  const y = bob;
  // 허리·몸통: 둥근 흰 흉갑, 가슴에 물빛 표시등
  g.add(mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.2, 12), suit, 0, 0.8 + y, 0));
  g.add(mesh(rbox(0.4, 0.44, 0.46, 0.12), shell, 0.02, 1.1 + y, 0));
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16).rotateX(Math.PI / 2), trim, 0, 0.9 + y, 0));
  g.add(lit(boxG(0.03, 0.05, 0.16), glow, 0.23, 1.16 + y, 0));
  // 밀봉 깃: 두꺼운 고리 + 둥근 잠수 투구, 앞에 물빛 둥근 창
  g.add(mesh(new THREE.TorusGeometry(0.17, 0.06, 8, 18).rotateX(Math.PI / 2), trim, 0, 1.35 + y, 0));
  g.add(mesh(sphere(0.2, 0.2, 0.2, 18, 14), shell, 0.01, 1.53 + y, 0));
  g.add(lit(new THREE.CircleGeometry(0.11, 16).rotateY(Math.PI / 2), visor, 0.205, 1.54 + y, 0));
  g.add(mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 16).rotateY(Math.PI / 2), trim, 0.195, 1.54 + y, 0));
  g.add(mesh(cylG(0.035, 0.1, 8), trim, -0.02, 1.75 + y, 0));                                      // 투구 위 밸브
  // 등: 세운 공기통(물빛 띠) + 호흡관이 투구 옆으로
  g.add(mesh(new THREE.CapsuleGeometry(0.1, 0.36, 4, 12), shell, -0.27, 1.12 + y, 0.06));
  g.add(lit(cylG(0.104, 0.05, 12), glow, -0.27, 1.2 + y, 0.06));
  g.add(mesh(cylG(0.045, 0.08, 8), trim, -0.27, 1.43 + y, 0.06));
  limb(g, V(-0.27, 1.46 + y, 0.06), V(-0.1, 1.5 + y, 0.17), 0.025, 0.025, suit, 4);
  limb(g, V(-0.1, 1.5 + y, 0.17), V(0.08, 1.44 + y, 0.17), 0.025, 0.025, suit, 4);
  // 팔 + 물총 소총: 몸통 위 물탱크, 앞으로 가는 총열, 끝에 물빛 분사구
  limb(g, V(0.02, 1.27 + y, -0.24), V(0.3, 1.02 + y, -0.12), 0.06, 0.05, suit, 5);
  limb(g, V(0.02, 1.27 + y, 0.24), V(0.48, 1.08 + y, 0.02), 0.06, 0.05, suit, 5);
  for (const s of [-1, 1]) g.add(mesh(sphere(0.1, 0.09, 0.1, 10, 8), shell, 0.02, 1.29 + y, s * 0.25));   // 어깨 판
  const gy = 1.06 + y, gz = -0.06;
  g.add(mesh(rbox(0.5, 0.11, 0.09, 0.03), shell, 0.42, gy, gz));
  g.add(mesh(cylX(0.06, 0.06, 0.28, 12), trim, 0.36, gy + 0.11, gz));                               // 위 물통
  g.add(lit(cylX(0.062, 0.062, 0.06, 12), glow, 0.36, gy + 0.11, gz));
  g.add(mesh(cylX(0.035, 0.03, 0.32, 10), suit, 0.8, gy, gz));                                       // 총열
  g.add(mesh(cylX(0.05, 0.05, 0.06, 10), trim, 0.7, gy, gz));
  g.add(lit(cylX(0.045, 0.02, 0.08, 10), glow, 0.98, gy, gz));                                       // 분사구
  g.add(mesh(boxG(0.06, 0.14, 0.06).rotateZ(0.25), suit, 0.28, gy - 0.1, gz));                       // 손잡이
  return g;
}

/** 물살 호버정: 뾰족한 흰 판금 선체, 아래로 물빛 부양 띠, 뒤에 쌍 물 분사기, 위에 작은 물대포 포탑 */
function marSkiff(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.55);
  const shell = divePlate(), dark = snow(0x26364a), trim = snow(0x8ea4b6), glow = glowMat(MAR_GLOW, 3), glass = edgeMat(0x7fdcff, 1.2), water = waterMat(0.45);
  // 선체: 위에서 본 모양이 화살촉 (앞이 뾰족, 뒤가 넓다)
  const hull = (w: number, len: number, h: number, bevel: number) => {
    const sh = new THREE.Shape([[len * 0.55, 0], [len * 0.05, w * 0.5], [-len * 0.45, w * 0.52], [-len * 0.45, -w * 0.52], [len * 0.05, -w * 0.5]].map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    return geo.rotateX(-Math.PI / 2);
  };
  g.add(mesh(hull(1.3, 2.8, 0.12, 0.05), dark, -0.05, y - 0.12, 0));                                 // 아래 치마
  g.add(mesh(hull(1.4, 3.0, 0.12, 0.1), shell, 0.05, y + 0.02, 0));                                  // 흰 갑판
  g.add(mesh(hull(0.7, 1.7, 0.16, 0.08), shell, 0.45, y + 0.2, 0));                                  // 앞 등줄기
  g.add(lit(hull(0.34, 0.8, 0.04, 0.03), glass, 0.75, y + 0.42, 0));                                 // 조종석 창
  // 옆 줄무늬 + 아래 부양 빛
  for (const s of [-1, 1]) {
    const st = lit(boxG(1.5, 0.05, 0.05), glow, -0.2, y + 0.1, s * 0.79); g.add(st);
    const fin = mesh(boxG(0.5, 0.32, 0.05), trim, -1.05, y + 0.42, s * 0.45); fin.rotation.set(s * 0.35, 0, 0.5); g.add(fin);  // 꼬리 지느러미
  }
  g.add(lit(new THREE.CircleGeometry(0.5, 18).rotateX(Math.PI / 2).scale(2.1, 1, 1), glow, -0.1, y - 0.2, 0));
  // 뒤 쌍 분사기: 흰 통 + 물빛 분사구 + 뒤로 뿜는 물보라
  for (const s of [-1, 1]) {
    g.add(mesh(cylX(0.2, 0.17, 0.7, 14), shell, -1.25, y + 0.12, s * 0.42));
    g.add(mesh(cylX(0.22, 0.22, 0.08, 14), trim, -1.02, y + 0.12, s * 0.42));
    g.add(lit(new THREE.CircleGeometry(0.14, 14).rotateY(-Math.PI / 2), glow, -1.61, y + 0.12, s * 0.42));
    g.add(lit(new THREE.ConeGeometry(0.16, 0.7, 12, 1, true).rotateZ(Math.PI / 2), water, -1.98, y + 0.1, s * 0.42));
  }
  // 포탑: 둥근 받침 + 짧은 물대포, 물빛 포구
  const tx = -0.4, ty = y + 0.26;
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 16), dark, tx, ty, 0));
  g.add(mesh(sphere(0.36, 0.24, 0.34, 16, 10), shell, tx, ty + 0.12, 0));
  g.add(mesh(cylX(0.11, 0.09, 1.0, 12), dark, tx + 0.75, ty + 0.2, 0));
  g.add(mesh(cylX(0.14, 0.13, 0.16, 12), shell, tx + 1.2, ty + 0.2, 0));
  g.add(lit(cylX(0.1, 0.05, 0.08, 12), glow, tx + 1.31, ty + 0.2, 0));
  g.add(mesh(cylX(0.08, 0.08, 0.36, 10), trim, tx - 0.05, ty + 0.36, 0));                         // 포탑 위 물통
  g.add(lit(boxG(0.03, 0.05, 0.26), glow, tx + 0.3, ty + 0.2, 0));
  return g;
}

/** 물기둥 포격기: 네 다리로 걷는 흰 보행 포대. 등에 가로 누운 큰 수압 탱크(물빛 창), 그 앞에 하늘로 선 굵은 박격 포통 */
function marSpout(ph: number): THREE.Group {
  const g = new THREE.Group();
  const shell = divePlate(), dark = snow(0x26364a), trim = snow(0x8ea4b6), glow = glowMat(MAR_GLOW, 3), water = waterMat(0.7);
  const sw = ph >= 0 ? Math.sin(ph * TAU * 2) : 0; const y = 1.0 + Math.abs(sw) * 0.04;
  // 네 다리: 옆으로 벌린 게 다리. 흰 넓적다리 판 + 검푸른 정강이 + 넓은 발
  [0.6, -0.6].forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, 0.22, 0.14);
      const hip = V(hx, y - 0.05, s * 0.55), knee = V(hx * 1.25 + dx * 0.5, y + 0.45, s * 1.05), foot = V(hx * 1.5 + dx, up, s * 1.45);
      g.add(mesh(sphere(0.2, 0.2, 0.2, 12, 8), dark, hip.x, hip.y, hip.z));
      limb(g, hip, knee, 0.16, 0.14, dark, 6); limb(g, knee, foot.clone().add(V(0, 0.15, 0)), 0.14, 0.1, dark, 6);
      limb(g, hip.clone().lerp(knee, 0.2), hip.clone().lerp(knee, 0.85), 0.2, 0.18, shell, 6);           // 넓적다리 판
      const s0 = knee.clone().lerp(foot, 0.15), s1 = knee.clone().lerp(foot, 0.7);
      limb(g, s0, s1, 0.17, 0.15, shell, 6);                                                              // 정강이 판
      g.add(lit(boxG(0.04, 0.14, 0.05), glow, (s0.x + s1.x) / 2 + 0.17, (s0.y + s1.y) / 2, (s0.z + s1.z) / 2));
      g.add(mesh(rbox(0.46, 0.14, 0.36, 0.05), shell, foot.x + 0.05, foot.y + 0.07, foot.z));
    }
  });
  // 몸통: 둥근 흰 판금 상자 + 앞에 낮은 조종석(물빛 눈 띠)
  g.add(mesh(rbox(1.8, 0.62, 1.2, 0.22), shell, 0, y + 0.12, 0));
  g.add(mesh(rbox(1.7, 0.16, 1.1, 0.06), dark, 0, y - 0.22, 0));
  g.add(mesh(rbox(0.6, 0.44, 0.85, 0.16), shell, 0.95, y + 0.06, 0));
  g.add(lit(boxG(0.04, 0.09, 0.66), glow, 1.255, y + 0.14, 0));
  for (const s of [-1, 1]) g.add(lit(boxG(1.2, 0.04, 0.03), glow, -0.1, y + 0.02, s * 0.61));
  // 등: 가로로 누운 큰 수압 탱크. 쇠띠 사이로 물이 비치고, 앞쪽에 압력계
  const tY = y + 0.85;
  g.add(mesh(new THREE.CapsuleGeometry(0.42, 1.0, 6, 16).rotateZ(Math.PI / 2), shell, -0.25, tY, 0));
  for (const x of [-0.75, -0.25, 0.25]) g.add(mesh(cylX(0.445, 0.445, 0.1, 18), trim, x, tY, 0));
  for (const x of [-0.5, 0.0]) g.add(mesh(cylX(0.432, 0.432, 0.32, 18), water, x, tY, 0));
  for (const x of [-0.5, 0.0]) g.add(lit(cylX(0.3, 0.3, 0.3, 14), glow, x, tY, 0));
  g.add(mesh(cylG(0.1, 0.12, 10), dark, -0.25, tY + 0.47, 0));                                    // 위 밸브
  // 탱크 앞: 하늘로 선 굵은 박격 포통 (조금 앞으로 기울어짐) + 관이 탱크로 이어진다
  const base = V(0.55, y + 0.6, 0);
  g.add(mesh(sphere(0.32, 0.26, 0.32, 14, 10), dark, base.x, base.y, base.z));
  const tube = new THREE.Group(); tube.position.copy(base); tube.rotation.z = -0.35; g.add(tube);
  tube.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.3, 16).translate(0, 0.65, 0), shell));
  tube.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 16).translate(0, 0.25, 0), trim));
  tube.add(mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.18, 16, 1, true).translate(0, 1.3, 0), trim));
  tube.add(lit(new THREE.CircleGeometry(0.2, 16).rotateX(-Math.PI / 2).translate(0, 1.3, 0), glow));
  tube.add(lit(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 16).translate(0, 0.85, 0), glow));
  for (const s of [-1, 1]) limb(g, V(0.15, tY - 0.1, s * 0.3), V(0.5, y + 0.6, s * 0.25), 0.05, 0.05, dark, 4);
  return g;
}

/**
 * 수룡 기갑: 낮게 떠서 몸을 S 자로 꿈틀대며 나아가는 긴 바다뱀 기계.
 * 흰 판금 마디가 이어지고, 등줄기엔 물빛 지느러미, 배 아래 부양 빛. 지느러미 달린 머리의 벌린 입에서 물빛 창이 뻗는다.
 * 걸음 위상(ph)에 따라 물결이 머리에서 꼬리로 흘러간다.
 */
function marSerpent(ph: number): THREE.Group {
  const g = new THREE.Group();
  const shell = divePlate(), dark = snow(0x22324a), trim = snow(0x8ea4b6), glow = glowMat(MAR_GLOW, 3), fin = kitMat(new THREE.MeshStandardMaterial({ color: 0x8fe2ff, emissive: 0x8fe2ff, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide })), eye = glowMat(MAR_GLOW, 3.4), water = waterMat(0.5);
  const phase = ph >= 0 ? ph * TAU : 0.6;
  const N = 12, L = 5.8, ds = (L - 0.55) / (N - 1);
  // 척추: 머리(s=0)에서 꼬리(s=L)로. 앞 목은 높이 쳐들고(뒤로 갈수록 기울기가 눕는다), 몸통은 낮게 떠서 옆으로 물결친다
  const STEP = 0.05, prof: Array<[number, number]> = [];
  { let x = 0, y = 0; for (let s = 0; s <= L + 0.6; s += STEP) { prof.push([x, y]); const th = 1.35 * Math.exp(-s / 1.25); x -= Math.cos(th) * STEP; y -= Math.sin(th) * STEP; } }
  const [, yEnd] = prof[prof.length - 1];
  const spine = (s: number) => {
    const i = Math.min(prof.length - 1, Math.max(0, Math.round(s / STEP)));
    const t = s / L, amp = 0.05 + 0.75 * t * t;
    return V(prof[i][0] + 1.6, prof[i][1] - yEnd + 0.95 + Math.sin(s * 1.4 - phase) * 0.05 * t, Math.sin(s * 1.2 - phase) * amp);
  };
  // 앞(+x)이 q → p 방향(머리 쪽)을 보게 돌린다
  const aim = (o: THREE.Object3D, p: THREE.Vector3, q: THREE.Vector3) => {
    const f = p.clone().sub(q);
    o.rotation.set(0, Math.atan2(-f.z, f.x), Math.atan2(f.y, Math.hypot(f.x, f.z)));
  };
  const rad = (s: number) => 0.8 * (1 - 0.72 * Math.pow(s / L, 1.3)) + 0.08;
  for (let i = 0; i < N; i++) {
    const s = 0.55 + (i / (N - 1)) * (L - 0.55);
    const p = spine(s), q = spine(s + 0.1), r = rad(s);
    const seg = new THREE.Group(); seg.position.copy(p); aim(seg, p, q);
    // 마디: 흰 등판(위가 둥근 껍질) + 검푸른 배 + 이음 고리
    // 앞이 굵고 뒤가 가는 통: 다음 마디 속으로 겹쳐 들어가 비늘 판처럼 보인다
    seg.add(mesh(cylX(r * 0.82, r, ds * 1.3, 20).scale(1, 0.85, 1), shell, -ds * 0.2, 0.02, 0));
    seg.add(mesh(cylX(r * 0.7, r * 0.86, ds * 1.3, 14).scale(1, 0.7, 1), dark, -ds * 0.3, -r * 0.28, 0));
    seg.add(mesh(cylX(r * 1.02, r * 1.02, 0.06, 20).scale(1, 0.87, 1), trim, ds * 0.4, 0.02, 0));
    seg.add(mesh(rbox(ds * 0.8, r * 0.22, r * 0.9, r * 0.08), shell, -ds * 0.05, r * 0.78, 0));        // 등 판
    // 옆 물빛 점등 + 배 아래 부양 빛
    for (const sz of [-1, 1]) seg.add(lit(sphere(0.07, 0.035, 0.02, 8, 6), glow, 0.05, r * 0.05, sz * r * 0.98));
    if (i % 2 === 0) seg.add(lit(new THREE.CircleGeometry(r * 0.55, 14).rotateX(Math.PI / 2), glow, 0, -r * 0.82, 0));
    // 등줄기 지느러미: 뒤로 젖힌 반투명 물빛 판
    const f = mesh(new THREE.ConeGeometry(0.3, r * 1.4, 3).scale(1, 1, 0.12), fin, -0.08, r * 0.9 + r * 0.55, 0);
    f.rotation.z = 0.6; seg.add(f);
    g.add(seg);
  }
  // 꼬리 끝: 뒤로 젖힌 넓은 꼬리지느러미 둘 + 세로 지느러미
  const tp = spine(L + 0.2), tq = spine(L - 0.2);
  const tail = new THREE.Group(); tail.position.copy(tp); aim(tail, tq, tp); g.add(tail);
  tail.add(mesh(cylX(0.08, 0.16, 0.5, 12).scale(1, 0.8, 1), shell, 0.05, 0, 0));
  const fluke = new THREE.Shape([[0.2, 0], [-0.75, 0.62], [-0.5, 0.12], [-0.6, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const sz of [-1, 1]) { const fl = mesh(new THREE.ShapeGeometry(fluke).scale(1, sz, 1).rotateX(Math.PI / 2), fin, -0.1, 0, 0); tail.add(fl); }
  { const fv = mesh(new THREE.ShapeGeometry(fluke).scale(0.8, 0.7, 1), fin, -0.05, 0.05, 0); tail.add(fv); }
  // 목 → 머리: 길쭉한 흰 용 머리. 검푸른 아래턱을 벌리고, 입 안에서 물빛 창이 앞으로 뻗는다
  const n0 = spine(0.55), h = spine(0);
  limb(g, spine(0.05), spine(0.8), 0.36, 0.48, shell, 8);                                               // 목
  const head = new THREE.Group(); head.position.set(h.x + 0.1, h.y + 0.02, h.z); aim(head, h, n0); head.rotation.z = -0.1; head.scale.setScalar(1.4); g.add(head);
  head.add(mesh(sphere(0.5, 0.34, 0.4, 20, 14), shell, -0.05, 0.08, 0));                             // 두개
  head.add(mesh(new THREE.ConeGeometry(0.3, 0.95, 16).rotateZ(-Math.PI / 2).scale(1, 0.5, 0.95), shell, 0.62, 0.1, 0));   // 윗주둥이
  const jaw = mesh(new THREE.ConeGeometry(0.24, 0.85, 14).rotateZ(-Math.PI / 2).scale(1, 0.42, 0.95), dark, 0.5, -0.12, 0); jaw.rotation.z = -0.28; head.add(jaw);
  head.add(lit(sphere(0.38, 0.05, 0.17, 12, 8), glow, 0.5, -0.02, 0));                              // 입 속 빛
  head.add(lit(cylX(0.065, 0.015, 0.8, 10), glow, 1.2, -0.02, 0));                                // 물빛 창
  for (const [x, r] of [[0.95, 0.09], [1.22, 0.07]] as const) head.add(lit(new THREE.TorusGeometry(r, 0.018, 6, 16).rotateY(Math.PI / 2), glow, x, -0.02, 0));
  head.add(lit(new THREE.ConeGeometry(0.17, 0.6, 12, 1, true).rotateZ(-Math.PI / 2), water, 1.15, -0.02, 0));
  for (const s of [-1, 1]) {
    const e = lit(boxG(0.22, 0.05, 0.04), eye, 0.3, 0.22, s * 0.26); e.rotation.y = s * 0.35; head.add(e);   // 눈 띠
    // 옆 지느러미(귀): 뒤로 길게 젖힌 물빛 판
    const ear = new THREE.Shape([[0, 0], [-0.95, 0.42], [-0.65, 0.05], [-0.9, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
    const ef = mesh(new THREE.ShapeGeometry(ear), fin, -0.1, 0.12, s * 0.36); ef.rotation.x = -s * 0.7; head.add(ef);
    const horn = mesh(new THREE.ConeGeometry(0.06, 0.55, 6), trim, -0.2, 0.42, s * 0.16); horn.rotation.set(s * -0.25, 0, 1.15); head.add(horn);   // 판금 뿔
  }
  // 머리 볏: 위로 솟아 뒤로 젖힌 큰 지느러미
  const crest = new THREE.Shape([[0.25, 0], [-0.9, 0.7], [-0.6, 0.2], [-0.8, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  head.add(mesh(new THREE.ShapeGeometry(crest), fin, 0, 0.36, 0));
  return g;
}

/* ───────────── 이그나 (고철 대장장이, 4.75): 그을린 고철판, 리벳, 화덕 불빛 ───────────── */

/** 화덕 불빛: 강조색(주황)으로 바뀌는 빛 */
const IGN_FIRE = 0xff7a2e;
/** 쇳물 속불: 제 색(누런 주황)을 지키는 빛 */
const ignMolten = (k = 3) => kitMat(glowMat(0xffb347, k));
/** 그을린 고철판: 거칠고 어둡다 */
const scorch = (hex = 0x3a2e26) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0.35, flatShading: true }));
/** 리벳 한 줄: a → b 사이에 n 개 */
function rivets(g: THREE.Object3D, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, n: number, r = 0.04): void {
  for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, n === 1 ? 0.5 : i / (n - 1)); g.add(mesh(sphere(r, r, r, 6, 4), m, p.x, p.y, p.z)); }
}
/** 덧댄 판: 살짝 비뚤게 붙인 짝짝이 판 */
function patch(g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0): void {
  const o = mesh(boxG(w, h, d), m, x, y, z); o.rotation.set(0, ry, rz); g.add(o);
}

/** 불씨 투척병: 가죽 앞치마에 덧댄 쇠판, 그을린 보안경 두건, 옆구리 병 가방, 치켜든 손에 심지가 타는 기름병 */
function ignTosser(ph: number): THREE.Group {
  const g = new THREE.Group();
  const leather = rust(0x5a3e2a), apron = rust(0x4a3222), metal = rust(0x6e5a4a), dark = scorch(0x2e241e), skin = paint(0xb98a6a);
  const glass = kitMat(new THREE.MeshStandardMaterial({ color: 0x6a8a3a, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }));
  const wick = glowMat(IGN_FIRE, 3.4), hot = ignMolten(3.2);
  const [dx] = gait(ph, 0, 1, 0.2, 0.1);
  const y = ph >= 0 ? Math.abs(Math.sin(ph * TAU)) * 0.03 : 0;
  // 다리: 가죽 바지 + 무거운 장화
  for (const s of [-1, 1]) {
    const foot = V(s * dx, 0.07, s * 0.15);
    limb(g, V(0, 0.76 + y, s * 0.13), foot.clone().add(V(0, 0.08, 0)), 0.1, 0.08, dark, 5);
    g.add(mesh(boxG(0.3, 0.12, 0.15), dark, foot.x + 0.05, 0.06, foot.z));
  }
  // 몸통: 가죽 웃옷 + 가슴에 덧댄 녹슨 쇠판 + 리벳
  g.add(mesh(boxG(0.38, 0.56, 0.46), leather, 0, 1.08 + y, 0));
  patch(g, metal, 0.2, 1.18 + y, 0.04, 0.04, 0.3, 0.32, 0.08);
  rivets(g, paint(0x9a8a6a), V(0.225, 1.3 + y, -0.08), V(0.225, 1.3 + y, 0.16), 3, 0.025);
  // 대장장이 앞치마: 가슴부터 무릎까지 늘어진 가죽, 불에 그을린 자국
  g.add(mesh(boxG(0.04, 0.72, 0.36), apron, 0.22, 0.82 + y, 0));
  g.add(mesh(boxG(0.045, 0.16, 0.2), dark, 0.225, 0.6 + y, 0.05));
  g.add(mesh(boxG(0.4, 0.05, 0.48), dark, 0, 0.84 + y, 0));                                  // 허리띠
  // 어깨: 왼쪽엔 짝짝이 쇠 어깨받이
  g.add(mesh(sphere(0.14, 0.1, 0.14, 8, 6), metal, 0, 1.38 + y, -0.27));
  // 머리: 두건 + 그을린 보안경(빛 반사)
  g.add(mesh(sphere(0.16, 0.18, 0.16, 10, 8), skin, 0.02, 1.55 + y, 0));
  g.add(mesh(new THREE.SphereGeometry(0.185, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), dark, 0.0, 1.57 + y, 0));
  for (const s of [-1, 1]) g.add(lit(cylX(0.05, 0.05, 0.05, 8), hot, 0.17, 1.58 + y, s * 0.07));
  g.add(mesh(boxG(0.04, 0.03, 0.3), dark, 0.15, 1.58 + y, 0));
  g.add(mesh(boxG(0.06, 0.12, 0.24), apron, 0.14, 1.46 + y, 0));                             // 입가리개
  // 병 가방: 오른쪽 허리에 매단 가죽 가방, 병목 셋이 삐죽
  g.add(mesh(boxG(0.26, 0.24, 0.14), leather, -0.05, 0.88 + y, 0.3));
  limb(g, V(0.12, 1.34 + y, -0.2), V(-0.12, 1.0 + y, 0.27), 0.022, 0.022, dark, 4);         // 가방끈
  for (const dx2 of [-0.12, -0.03, 0.06]) {
    g.add(mesh(cylG(0.035, 0.14, 6), glass, dx2, 1.06 + y, 0.3));
    g.add(mesh(cylG(0.02, 0.04, 6), apron, dx2, 1.14 + y, 0.3));
  }
  // 왼팔: 앞으로 뻗어 겨냥
  limb(g, V(0.02, 1.32 + y, -0.26), V(0.24, 1.12 + y, -0.32), 0.06, 0.05, leather, 5);
  limb(g, V(0.24, 1.12 + y, -0.32), V(0.44, 1.2 + y, -0.24), 0.05, 0.045, skin, 5);
  // 오른팔: 뒤로 젖혀 치켜든 손에 기름병, 심지에 불
  const hand = V(-0.12, 1.86 + y, 0.3);
  limb(g, V(0.02, 1.32 + y, 0.26), V(-0.08, 1.55 + y, 0.34), 0.06, 0.05, leather, 5);
  limb(g, V(-0.08, 1.55 + y, 0.34), hand, 0.05, 0.045, skin, 5);
  g.add(mesh(cylG(0.06, 0.2, 8), glass, hand.x, hand.y + 0.08, hand.z));
  g.add(mesh(cylG(0.025, 0.08, 6), glass, hand.x, hand.y + 0.22, hand.z));
  g.add(mesh(cylG(0.015, 0.05, 4), apron, hand.x, hand.y + 0.28, hand.z));                  // 헝겊 심지
  g.add(lit(new THREE.ConeGeometry(0.045, 0.14, 6), wick, hand.x, hand.y + 0.36, hand.z));   // 불꽃
  g.add(lit(sphere(0.035, 0.035, 0.035, 6, 4), hot, hand.x, hand.y + 0.31, hand.z));
  return g;
}

/** 화염 방사차: 땅딸막한 장갑 바퀴차. 앞에 철망 덮은 조종칸, 뒤에 띠 두른 큰 연료통, 위 포탑에 화염 방사 노즐과 파란 점화 불씨 */
function ignFlamer(ph: number): THREE.Group {
  const g = new THREE.Group();
  const body = rust(0x6e5a4a), plate = rust(0x7a5a3a), dark = scorch(0x2e241e), steelM = paint(0x4a423a), brass = paint(0xb8843a), red = paint(0x8a3a24);
  const fire = glowMat(IGN_FIRE, 3), hot = ignMolten(3.2);
  const pilot = kitMat(glowMat(0x7ab8ff, 3.4));
  const y = ph >= 0 ? Math.abs(Math.sin(ph * TAU * 2)) * 0.02 : 0;
  // 차대 + 바퀴 셋 쌍 (큼직한 고철 바퀴)
  g.add(mesh(boxG(2.5, 0.4, 1.25), dark, 0, 0.62 + y, 0));
  wheels(g, [0.85, 0, -0.85], 0.72, 0.36, 0.36);
  for (const s of [-1, 1]) {                                                                  // 흙받이
    g.add(mesh(boxG(2.6, 0.08, 0.32), body, 0, 0.92 + y, s * 0.74));
    rivets(g, brass, V(-1.15, 0.97 + y, s * 0.74), V(1.15, 0.97 + y, s * 0.74), 6, 0.035);
  }
  // 몸통: 비스듬한 앞 장갑 + 짝짝이 덧댄 판
  g.add(mesh(boxG(1.9, 0.55, 1.2), body, -0.15, 1.1 + y, 0));
  const nose = mesh(boxG(0.5, 0.55, 1.18), plate, 0.95, 1.0 + y, 0); nose.rotation.z = 0.5; g.add(nose);
  patch(g, plate, 0.2, 1.12 + y, 0.61, 0.6, 0.35, 0.04, 0.12);
  patch(g, dark, -0.55, 1.05 + y, -0.61, 0.5, 0.3, 0.04, -0.1);
  // 조종칸: 앞 좁은 빛 틈 + 철망 막대
  g.add(mesh(boxG(0.6, 0.4, 0.9), plate, 0.55, 1.55 + y, 0));
  g.add(lit(boxG(0.04, 0.07, 0.6), hot, 0.86, 1.6 + y, 0));
  for (const z of [-0.3, 0, 0.3]) g.add(mesh(cylG(0.02, 0.3, 4), dark, 0.88, 1.6 + y, z));
  // 뒤: 띠 두른 빨간 연료통 둘 (가로) + 압력계
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CapsuleGeometry(0.24, 0.7, 4, 12).rotateZ(Math.PI / 2), red, -0.85, 1.62 + y, s * 0.3));
    for (const x of [-1.15, -0.55]) g.add(mesh(cylX(0.255, 0.255, 0.06, 12), steelM, x, 1.62 + y, s * 0.3));
  }
  g.add(mesh(cylG(0.08, 0.04, 10).rotateX(Math.PI / 2), brass, -0.85, 1.75 + y, 0.56));
  // 포탑: 낮은 둥근 받침 + 화염 방사 노즐, 끝에 불씨
  const tx = 0.05, ty = 1.48 + y;
  g.add(mesh(cylG(0.42, 0.2, 12), steelM, tx, ty, 0));
  g.add(mesh(sphere(0.38, 0.26, 0.36, 12, 8), plate, tx, ty + 0.16, 0));
  rivets(g, brass, V(tx - 0.3, ty + 0.18, -0.25), V(tx - 0.3, ty + 0.18, 0.25), 3, 0.03);
  g.add(mesh(cylX(0.13, 0.11, 1.0, 10), dark, tx + 0.75, ty + 0.2, 0));                     // 노즐 대롱
  for (const x of [0.45, 0.75, 1.05]) g.add(mesh(cylX(0.15, 0.15, 0.06, 10), brass, tx + x, ty + 0.2, 0)); // 방열 고리
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.22, 10, 1, true).rotateZ(-Math.PI / 2), dark, tx + 1.35, ty + 0.2, 0)); // 나팔 주둥이
  g.add(lit(new THREE.CircleGeometry(0.13, 10).rotateY(Math.PI / 2), fire, tx + 1.44, ty + 0.2, 0));
  g.add(mesh(cylX(0.025, 0.025, 0.3, 6), steelM, tx + 1.25, ty + 0.06, 0));                  // 점화 대롱
  g.add(lit(sphere(0.05, 0.05, 0.05, 8, 6), pilot, tx + 1.42, ty + 0.06, 0));               // 파란 점화 불씨
  g.add(lit(sphere(0.03, 0.05, 0.03, 6, 4), hot, tx + 1.43, ty + 0.11, 0));
  // 연료관: 통 → 포탑
  for (const s of [-1, 1]) {
    limb(g, V(-0.55, 1.78 + y, s * 0.3), V(-0.25, 1.85 + y, s * 0.2), 0.035, 0.035, dark, 4);
    limb(g, V(-0.25, 1.85 + y, s * 0.2), V(0.0, ty + 0.25, s * 0.18), 0.035, 0.035, dark, 4);
  }
  // 배기통: 옆으로 솟은 그을린 관, 끝이 달아오름
  g.add(mesh(cylG(0.07, 0.55, 8), dark, -0.35, 1.6 + y, -0.66));
  g.add(lit(cylG(0.06, 0.03, 8), fire, -0.35, 1.89 + y, -0.66));
  return g;
}

/** 쇳물 박격포: 궤도 수레 위에 기운 도가니 포통. 포구에 끓는 쇳물이 넘실대고, 뒤에 풀무와 작은 화덕 */
function ignMortar(ph: number): THREE.Group {
  const g = new THREE.Group();
  const body = rust(0x6e5a4a), plate = rust(0x7a5a3a), dark = scorch(0x2e241e), steelM = paint(0x4a423a), brass = paint(0xb8843a), wood = rust(0x5a4230);
  const fire = glowMat(IGN_FIRE, 3), hot = ignMolten(3.4);
  const y = ph >= 0 ? Math.abs(Math.sin(ph * TAU * 2)) * 0.015 : 0;
  // 궤도: 둥근 바퀴 줄 + 위아래 띠
  for (const s of [-1, 1]) {
    g.add(mesh(boxG(2.6, 0.62, 0.5), dark, 0, 0.36, s * 0.82));
    for (let i = 0; i < 4; i++) g.add(mesh(cylG(0.24, 0.54, 10).rotateX(Math.PI / 2), steelM, -0.9 + i * 0.6, 0.34, s * 0.82));
    for (const x of [-1.3, 1.3]) g.add(mesh(cylG(0.31, 0.52, 10).rotateX(Math.PI / 2), dark, x, 0.36, s * 0.82));
    g.add(mesh(boxG(2.7, 0.06, 0.62), body, 0, 0.72, s * 0.82));                            // 흙받이
    rivets(g, brass, V(-1.2, 0.76, s * 1.1), V(1.2, 0.76, s * 1.1), 5, 0.035);
  }
  // 수레 몸통: 짝짝이 판을 덧대 맞춘 상자
  g.add(mesh(boxG(2.2, 0.5, 1.2), body, 0, 0.95 + y, 0));
  patch(g, plate, 0.5, 0.98 + y, 0.61, 0.7, 0.38, 0.04, -0.08);
  patch(g, dark, -0.5, 0.95 + y, -0.61, 0.6, 0.32, 0.04, 0.1);
  // 뒤: 작은 화덕 (불구멍) + 굴뚝 + 풀무
  g.add(mesh(boxG(0.7, 0.6, 0.8), dark, -0.8, 1.5 + y, 0));
  g.add(lit(boxG(0.04, 0.24, 0.36), fire, -1.16, 1.45 + y, 0));
  for (const z of [-0.12, 0, 0.12]) g.add(mesh(boxG(0.03, 0.28, 0.025), steelM, -1.18, 1.45 + y, z));
  g.add(mesh(cylG(0.09, 0.7, 8), dark, -0.95, 2.1 + y, 0.25));
  g.add(lit(cylG(0.075, 0.04, 8), fire, -0.95, 2.46 + y, 0.25));
  const bellows = mesh(new THREE.ConeGeometry(0.28, 0.5, 4).rotateZ(Math.PI / 2).scale(1, 0.5, 1), wood, -0.75, 1.9 + y, -0.22); g.add(bellows);
  // 받침: 두 기둥이 도가니를 붙든다
  const base = V(0.4, 1.35 + y, 0);
  for (const s of [-1, 1]) {
    limb(g, V(0.4, 1.15 + y, s * 0.42), V(0.4, 1.6 + y, s * 0.42), 0.07, 0.06, steelM, 5);
    g.add(mesh(cylG(0.1, 0.12, 8).rotateX(Math.PI / 2), brass, 0.4, 1.6 + y, s * 0.42));
  }
  // 도가니 포통: 아래가 불룩하고 위가 벌어진 통, 앞으로 기울어 하늘을 본다
  const tube = new THREE.Group(); tube.position.set(base.x, base.y + 0.25, 0); tube.rotation.z = -0.55; g.add(tube);
  tube.add(mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 12).translate(0, 0.05, 0), dark));
  tube.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.9, 12).translate(0, 0.75, 0), body));
  tube.add(mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.12, 12).translate(0, 1.22, 0), steelM));   // 입술
  for (const yy of [0.45, 0.95]) tube.add(mesh(new THREE.TorusGeometry(0.325, 0.04, 5, 14).rotateX(Math.PI / 2).translate(0, yy, 0), brass));
  tube.add(lit(new THREE.CircleGeometry(0.29, 14).rotateX(-Math.PI / 2).translate(0, 1.25, 0), hot)); // 끓는 쇳물
  tube.add(lit(sphere(0.12, 0.06, 0.12, 8, 6).translate(0.05, 1.28, -0.05), fire));
  tube.add(lit(boxG(0.05, 0.5, 0.06).translate(0.3, 0.75, 0), fire));                          // 달아오른 금
  // 넘친 쇳물 방울: 입술에서 흘러내린 자국
  tube.add(lit(new THREE.CylinderGeometry(0.035, 0.02, 0.3, 6).translate(0.33, 1.05, 0.12), hot));
  // 국자 손잡이: 도가니 옆에서 뒤로 길게
  limb(g, V(0.3, 1.75 + y, 0.36), V(-0.4, 2.15 + y, 0.5), 0.04, 0.035, steelM, 4);
  g.add(mesh(cylG(0.055, 0.25, 6).rotateZ(Math.PI / 2 - 0.5), wood, -0.5, 2.2 + y, 0.52));
  // 앞: 쇳물 탄 바가지 둘 (붉게 식은 덩이)
  for (const z of [-0.3, 0.3]) {
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.16, 10), steelM, 0.95, 1.28 + y, z));
    g.add(lit(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2), hot, 0.95, 1.37 + y, z));
  }
  return g;
}

/**
 * 용광로 거인: 배 속에 용광로를 품은 육중한 두 발 보행기.
 * 배 한가운데 쇠창살 너머로 불이 이글거리고, 두 어깨에 그을린 굴뚝, 두 팔은 화염 방사 노즐.
 * 작은 투구 머리에 불빛 눈 틈. 짝짝이 판·리벳·관이 덕지덕지 붙었다.
 */
function ignGiant(ph: number): THREE.Group {
  const g = new THREE.Group();
  const body = rust(0x6e5a4a), plate = rust(0x7a5a3a), dark = scorch(0x2e241e), char = scorch(0x463830), steelM = paint(0x4a423a), brass = paint(0xb8843a);
  const fire = glowMat(IGN_FIRE, 3.4), hot = ignMolten(3.6), core = kitMat(glowMat(0xffe0a0, 4));
  const rb = (x: number, y: number, z: number, r = 0.12) => new RoundedBoxGeometry(x, y, z, 2, r);
  const sw = ph >= 0 ? Math.sin(ph * TAU) : 0;
  const bob = ph >= 0 ? Math.abs(sw) * 0.1 : 0;
  const Y = 3.4 + bob;                                                                       // 몸통 중심 높이

  // ── 다리: 굵은 두 다리, 무릎 덮개, 넓적한 발
  g.add(mesh(cylG(0.5, 2.0, 12).rotateX(Math.PI / 2), steelM, -0.1, Y - 1.25, 0));          // 골반 축
  for (const s of [-1, 1]) {
    const k = ph >= 0 ? sw * s : 0;
    const lift = ph >= 0 ? Math.max(0, k) * 0.3 : 0;
    const hip = V(-0.1, Y - 1.25, s * 0.95);
    const knee = V(0.4 + k * 0.35, Y - 2.25 + lift * 0.5, s * 1.05);
    const foot = V(k * 0.6, 0.2 + lift, s * 1.08);
    g.add(mesh(sphere(0.42, 0.42, 0.42, 12, 8), dark, hip.x, hip.y, hip.z));
    limb(g, hip, knee, 0.4, 0.32, body, 8);
    g.add(mesh(rb(0.55, 0.7, 0.6, 0.1), plate, (hip.x + knee.x) / 2 + 0.18, (hip.y + knee.y) / 2, hip.z)); // 넓적다리 판
    g.add(mesh(sphere(0.34, 0.34, 0.34, 10, 8), brass, knee.x, knee.y, knee.z));
    limb(g, knee, foot.clone().add(V(0, 0.2, 0)), 0.32, 0.26, dark, 8);
    g.add(mesh(rb(0.35, 0.8, 0.5, 0.08), char, knee.x + 0.2, knee.y - 0.55, knee.z));        // 정강이 판
    rivets(g, brass, V(knee.x + 0.38, knee.y - 0.25, knee.z), V(knee.x + 0.38, knee.y - 0.85, knee.z), 3, 0.045);
    g.add(mesh(rb(1.2, 0.32, 0.85, 0.08), dark, foot.x + 0.12, foot.y, foot.z));              // 발
    for (const dz of [-0.28, 0.28]) g.add(mesh(boxG(0.3, 0.2, 0.25), steelM, foot.x + 0.78, foot.y - 0.04, foot.z + dz)); // 발가락
  }

  // ── 몸통: 아래가 불룩한 용광로 통 + 위 가슴 장갑
  const torso = new THREE.Group(); torso.position.set(0, Y, 0); torso.rotation.z = -0.08; g.add(torso);
  const T = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = mesh(geo, m, x, y, z); torso.add(o); return o; };
  const TL = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = lit(geo, m, x, y, z); torso.add(o); return o; };
  T(bumpy(new THREE.CylinderGeometry(1.25, 1.05, 1.7, 14), 0.03, 3, 17), body, 0, -0.2, 0);   // 용광로 통
  for (const yy of [-0.95, 0.55]) T(new THREE.TorusGeometry(1.2 - (yy > 0 ? -0.02 : 0.15), 0.07, 5, 18).rotateX(Math.PI / 2), steelM, 0, yy, 0); // 쇠띠
  T(rb(2.0, 0.9, 2.4, 0.16), plate, -0.05, 0.9, 0);                                          // 가슴 장갑
  T(rb(1.6, 0.3, 2.0, 0.1), char, -0.1, 1.42, 0);                                            // 어깨 덮개판
  // 짝짝이 덧댄 판 + 리벳
  { const p = T(boxG(0.7, 0.5, 0.05), char, -0.2, 0.0, 1.17); p.rotation.set(0, 0.0, 0.15); }
  { const p = T(boxG(0.55, 0.6, 0.05), plate, 0.1, -0.35, -1.12); p.rotation.set(0, 0.0, -0.2); }
  for (const z of [-1.2, 1.2]) rivets(torso, brass, V(-0.8, 0.9, z * 1.01), V(0.8, 0.9, z * 1.01), 5, 0.05);
  // 배: 열린 용광로 입. 둥근 쇠 테두리, 안쪽 불, 세로 쇠창살
  const mx = 1.08;
  T(new THREE.TorusGeometry(0.66, 0.12, 6, 16).rotateY(Math.PI / 2).scale(1, 0.85, 1), dark, mx, -0.2, 0);
  TL(new THREE.CircleGeometry(0.6, 16).rotateY(Math.PI / 2).scale(1, 0.85, 1), fire, mx - 0.04, -0.2, 0);
  TL(new THREE.CircleGeometry(0.36, 12).rotateY(Math.PI / 2).scale(1, 0.85, 1), core, mx - 0.02, -0.28, 0);
  TL(sphere(0.25, 0.18, 0.3, 10, 6), hot, mx - 0.15, -0.5, 0);                               // 쌓인 쇳물 불덩이
  for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) T(boxG(0.06, 1.0 - Math.abs(z) * 0.8, 0.06), steelM, mx + 0.06, -0.2, z); // 창살
  T(boxG(0.08, 0.06, 1.1), steelM, mx + 0.06, -0.2, 0);
  // 배 위 쇳물 흘린 자국 + 달아오른 틈
  TL(boxG(0.03, 0.04, 0.9), fire, mx + 0.08, 0.35, 0);
  TL(boxG(0.03, 0.3, 0.05), hot, mx - 0.05, -0.85, 0.5);

  // ── 머리: 가슴 위 낮은 투구, 가로 불빛 눈 틈
  T(rb(0.75, 0.55, 0.8, 0.12), dark, 0.55, 1.75, 0);
  TL(boxG(0.04, 0.08, 0.55), hot, 0.94, 1.78, 0);
  T(boxG(0.5, 0.06, 0.9), char, 0.65, 2.05, 0);                                              // 챙

  // ── 어깨 굴뚝: 굵은 관 둘, 끝이 달아오르고 불티
  for (const s of [-1, 1]) {
    const cz = s * 0.95;
    T(cylG(0.24, 1.7, 10), char, -0.55, 2.35, cz);
    T(cylG(0.29, 0.1, 10), steelM, -0.55, 1.95, cz);
    T(cylG(0.29, 0.1, 10), steelM, -0.55, 2.7, cz);
    T(new THREE.CylinderGeometry(0.32, 0.24, 0.2, 10), dark, -0.55, 3.25, cz);               // 굴뚝 갓
    TL(new THREE.CircleGeometry(0.2, 10).rotateX(-Math.PI / 2), fire, -0.55, 3.36, cz);
    TL(sphere(0.06, 0.06, 0.06, 6, 4), hot, -0.5, 3.55, cz + 0.05 * s);                    // 불티
    TL(sphere(0.04, 0.04, 0.04, 6, 4), fire, -0.62, 3.75, cz - 0.05 * s);
  }
  // 등: 풀무 상자 + 관 다발
  T(rb(0.6, 1.2, 1.4, 0.1), char, -1.3, 0.3, 0);
  for (const z of [-0.4, 0, 0.4]) T(cylG(0.07, 1.2, 6), steelM, -1.65, 0.3, z);

  // ── 팔: 어깨 공 → 팔뚝 → 화염 방사 노즐 (앞으로 겨냥)
  for (const s of [-1, 1]) {
    const swing = -s * sw * 0.2;
    const sh = V(0.0, Y + 1.0, s * 1.5), el = V(0.55 + swing, Y + 0.05, s * 1.75), wr = V(1.45 + swing, Y - 0.1, s * 1.65);
    g.add(mesh(bumpy(sphere(0.55, 0.45, 0.5, 12, 8), 0.03, 3, 7 + s), plate, sh.x, sh.y + 0.1, sh.z)); // 어깨 덮개
    for (let i = 0; i < 3; i++) g.add(mesh(sphere(0.045, 0.045, 0.045, 6, 4), brass, sh.x - 0.3 + i * 0.3, sh.y + 0.5, sh.z));
    limb(g, sh, el, 0.3, 0.26, dark, 8);
    g.add(mesh(sphere(0.28, 0.28, 0.28, 10, 8), steelM, el.x, el.y, el.z));
    limb(g, el, wr, 0.3, 0.26, body, 8);
    // 노즐 뭉치: 굵은 통 + 방열 고리 + 나팔 주둥이, 안이 불빛
    const nz = new THREE.Group(); nz.position.copy(wr); g.add(nz);
    nz.add(mesh(cylX(0.32, 0.28, 0.8, 10), char, 0.2, 0, 0));
    for (const x of [0.05, 0.3, 0.55]) nz.add(mesh(cylX(0.34, 0.34, 0.07, 10), brass, x, 0, 0));
    nz.add(mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.35, 10, 1, true).rotateZ(-Math.PI / 2), dark, 0.78, 0, 0));
    nz.add(lit(new THREE.CircleGeometry(0.3, 10).rotateY(Math.PI / 2), fire, 0.92, 0, 0));
    nz.add(lit(new THREE.CircleGeometry(0.14, 8).rotateY(Math.PI / 2), core, 0.93, 0, 0));
    nz.add(lit(sphere(0.06, 0.06, 0.06, 6, 4), hot, 0.95, -0.25, 0));                       // 점화 불씨
    // 연료관: 등 → 노즐
    limb(g, V(-1.3, Y + 0.6, s * 0.75), V(-0.3, Y + 0.3, s * 1.75), 0.06, 0.06, dark, 5);
    limb(g, V(-0.3, Y + 0.3, s * 1.75), V(wr.x - 0.1, wr.y - 0.25, s * 1.7), 0.06, 0.06, dark, 5);
  }
  return g;
}

/* ───────────── 5.0 사람형 몸 영웅: 공개 마네킹 몸·동작(humanKit) 위에 장식을 뼈에 붙인다 ───────────── */

/** 몸 한 장 + 장식 붙이기 도구. 마네킹 공간(위 +y, 앞 +z)을 게임 공간(앞 +x)으로 돌려 키 k 배로 키운다 */
function humanRig(P: HumanPose, k: number, skin: THREE.Material, joint: THREE.Material): { g: THREE.Group; b: THREE.Group; put: (o: THREE.Object3D, bone: string, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => THREE.Object3D } {
  const g = new THREE.Group(), b = new THREE.Group();
  b.rotation.y = Math.PI / 2; b.scale.setScalar(k); g.add(b);
  for (const [i, m] of [skin, joint].entries()) { const body = new THREE.Mesh(P.geos[i], m); body.castShadow = true; b.add(body); }
  // 웅크린 자세에서 발끝이 땅 밑으로 들어가면 그만큼 들어 올린다
  let lo = Infinity;
  for (const geo of P.geos) { geo.computeBoundingBox(); lo = Math.min(lo, geo.boundingBox!.min.y); }
  if (lo < 0) b.position.y = -lo * k;
  const put = (o: THREE.Object3D, bone: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); o.applyMatrix4(P.bone(bone)); b.add(o); return o;
  };
  return { g, b, put };
}

/**
 * 이온 (5.0 새 몸): 흑요석 껍질의 가는 검객. 마디마다 청록 빛이 새고(공간에 잘린 몸), 얼굴은 빛 한 줄 그은 가면.
 * 오른손 칼날은 앞으로 길게, 왼손 칼날은 거꾸로 쥐어 팔뚝을 따라 뒤로. 가볍게 뛰듯 걷고 한 번에 가로로 벤다.
 */
function ionHeroBody(ph: number): THREE.Group | null {
  const F = heroFrame(ph, 'jog', 'slashLight', 'swordIdle', ATTACK_POSE, IDLE_POSE);
  const P = humanPose(F.set, F.f, F.loop);
  if (!P) return null;
  const shell = kitMat(new THREE.MeshStandardMaterial({ color: 0x1d2638, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.3 }));
  const shell2 = kitMat(new THREE.MeshStandardMaterial({ color: 0x2c3854, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.4 }));
  const mask = obsidian(0x0b0e15);
  const seam = edgeMat(0x7fe9ff, 2.2), eye = edgeMat(0xd8fdff, 3.0), bladeEdge = edgeMat(0xbff6ff, 1.4), core = glowMat(0x7fe9ff, 2.2);
  const { g, put } = humanRig(P, 1.25, shell, seam);
  // 머리: 앞으로 길게 뺀 흑요석 가면, 눈 자리에 빛 한 줄, 뒤로 칼날 볏 셋
  put(mesh(sphere(0.118, 0.142, 0.15, 16, 12), mask), 'Head', 0, 0.105, 0.035);
  put(lit(new THREE.BoxGeometry(0.16, 0.014, 0.03), eye), 'Head', 0, 0.115, 0.165);
  for (let c = 0; c < 3; c++) put(mesh(new THREE.ConeGeometry(0.022, 0.34 - c * 0.06, 4).translate(0, 0.17 - c * 0.03, 0), c ? shell2 : mask), 'Head', (c - 1) * 0.045, 0.16 - Math.abs(c - 1) * 0.03, -0.06, -1.95 + Math.abs(c - 1) * 0.15, 0, 0);
  // 가슴: 세로 틈빛 + 몸을 가로지르는 잘린 자리 고리 둘
  put(lit(new THREE.BoxGeometry(0.018, 0.2, 0.02), eye), 'spine_03', 0, 0.0, 0.135);
  put(lit(new THREE.TorusGeometry(0.15, 0.007, 3, 24).rotateX(Math.PI / 2).scale(1.05, 1, 0.82), seam), 'spine_01', 0, 0.04, 0.0);
  put(lit(new THREE.TorusGeometry(0.17, 0.007, 3, 24).rotateX(Math.PI / 2).scale(1.05, 1, 0.78), seam), 'spine_03', 0, -0.05, 0.0);
  // 어깨판: 둥근 판 두 겹
  for (const s of ['l', 'r']) {
    put(mesh(new RoundedBoxGeometry(0.17, 0.07, 0.17, 2, 0.03), shell2), `upperarm_${s}`, s === 'r' ? -0.04 : 0.04, 0.05, 0);
    put(mesh(new RoundedBoxGeometry(0.13, 0.05, 0.14, 2, 0.02), shell2), `upperarm_${s}`, s === 'r' ? -0.1 : 0.1, 0.07, 0);
  }
  // 칼날: 오른손은 주먹에서 엄지 쪽(뼈 z)으로 길게, 왼손은 거꾸로 쥐어 아래로
  const br = phaseBlade(0.95, 0.13, bladeEdge, mask);
  put(br, 'hand_r', -0.07, -0.01, 0.03, 0, -Math.PI / 2, 0);
  const bl = phaseBlade(0.62, 0.11, bladeEdge, mask);
  put(bl, 'hand_l', 0.07, -0.01, -0.03, 0, Math.PI / 2, 0);
  // 허리 뒤로 흘러내리는 얇은 판 두 장 (걸을 때 뒤로 날린다)
  const walking = ph >= 0 && ph < ATTACK_POSE;
  for (const s of [-1, 1]) {
    const tail = new THREE.Group();
    tail.add(mesh(new THREE.BoxGeometry(0.06, 0.34, 0.014).translate(0, -0.17, 0), shell2));
    tail.add(lit(new THREE.BoxGeometry(0.008, 0.34, 0.018).translate(s * 0.03, -0.17, 0), seam));
    put(tail, 'pelvis', s * 0.07, 0.02, -0.12, walking ? 0.6 : 0.2, 0, s * 0.1);
  }
  // 벤 자리: 공간이 갈라진 자국 (밝은 줄 + 바로 곁의 검은 틈). 맞는 순간 가장 길다
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null;
  if (S && S.arc > 0) {
    const arcLen = 0.9 + S.arc * 1.6, y = 1.45;
    const tear = lit(new THREE.TorusGeometry(1.15, 0.012 + 0.03 * S.arc, 3, 28, arcLen).rotateX(Math.PI / 2), eye, 0.1, y, 0);
    tear.rotation.y = -arcLen / 2 + 0.3 - S.sw * 0.8; tear.rotation.z = 0.12; g.add(tear);
    const gap = mesh(new THREE.TorusGeometry(1.15, 0.008 + 0.02 * S.arc, 3, 28, arcLen * 0.9).rotateX(Math.PI / 2), kitMat(new THREE.MeshBasicMaterial({ color: 0x02040a })), 0.1, y - 0.04, 0);
    gap.rotation.copy(tear.rotation); g.add(gap);
  }
  g.add(lit(new THREE.RingGeometry(0.55, 0.68, 6).rotateX(-Math.PI / 2), core, 0, 0.04, 0));
  return g;
}

/**
 * 카론 (5.0 새 몸): 금 간 잿빛 돌로 된 키 큰 거인. 매끈한 달걀 머리에 세로 금,
 * 목 뒤 왼쪽으로 부챗살처럼 솟은 뼈 가시, 가슴의 갈라진 틈에서 보라 넋빛이 샌다. 두 손끝은 뼈 갈퀴.
 * 무겁게 걷고, 공격하면 오른팔을 크게 휘둘러 앞을 쓸어 친다.
 */
function charonHeroBody(ph: number): THREE.Group | null {
  const F = heroFrame(ph, 'walk', 'slashHeavy', 'idle', ATTACK_POSE, IDLE_POSE);
  const P = humanPose(F.set, F.f, F.loop);
  if (!P) return null;
  const stone = kitMat(new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.92, metalness: 0, flatShading: true }));
  const crack = kitMat(new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: 1, metalness: 0, emissive: 0x4a2a78, emissiveIntensity: 0.6, flatShading: true }));
  const head = kitMat(new THREE.MeshStandardMaterial({ color: 0xbcb4a6, roughness: 0.65, metalness: 0 }));
  const bone = boneMat(0xb9a98c), seam = edgeMat(0xd2b6ff, 3.0), soul = glowMat(0xb48cff, 2.4);
  const { g, b, put } = humanRig(P, 1.72, stone, crack);
  b.scale.set(1.72 * 0.88, 1.72, 1.72 * 0.9);   // 키 크고 마른 몸
  // 달걀 머리 덮개(매끈) + 앞면 세로 금 + 금 안의 넋빛
  put(mesh(sphere(0.112, 0.15, 0.125, 16, 12), head), 'Head', 0, 0.1, 0.02);
  put(mesh(new THREE.BoxGeometry(0.012, 0.17, 0.03), crack), 'Head', 0.004, 0.11, 0.137);
  put(lit(new THREE.BoxGeometry(0.006, 0.12, 0.034), seam), 'Head', 0.004, 0.1, 0.138);
  // 가슴 갈라진 틈: 꺾인 금 두 줄 + 넋빛
  put(lit(new THREE.BoxGeometry(0.016, 0.15, 0.03), soul), 'spine_03', 0.02, 0.02, 0.13, 0, 0, 0.35);
  put(lit(new THREE.BoxGeometry(0.014, 0.12, 0.03), soul), 'spine_03', -0.01, -0.1, 0.13, 0, 0, -0.3);
  put(lit(new THREE.SphereGeometry(0.035, 8, 6), soul), 'spine_03', 0.005, -0.04, 0.12);
  // 목 뒤 왼쪽 뼈 가시: 부챗살 다섯
  for (let c = 0; c < 5; c++) put(mesh(new THREE.ConeGeometry(0.018, 0.34 - Math.abs(c - 2) * 0.05, 5).translate(0, 0.17, 0), bone), 'spine_03', 0.09 + c * 0.012, 0.16, -0.09, -0.35, 0, -0.55 + c * 0.28);
  // 오른 어깨: 뼈 덩이 + 짧은 가시
  put(mesh(sphere(0.085, 0.07, 0.09, 10, 8), bone), 'upperarm_r', -0.03, 0.06, 0);
  for (let c = 0; c < 3; c++) put(mesh(new THREE.ConeGeometry(0.014, 0.12, 5).translate(0, 0.06, 0), bone), 'upperarm_r', -0.02 - c * 0.04, 0.11, (c - 1) * 0.03, 0, 0, 0.3);
  // 손끝 뼈 갈퀴: 손가락 방향(뼈 x)으로 셋
  for (const s of ['l', 'r'] as const) for (let c = -1; c <= 1; c++) {
    const dir = s === 'r' ? -1 : 1;
    put(mesh(new THREE.ConeGeometry(0.014, 0.2, 5).translate(0, 0.1, 0), bone), `hand_${s}`, dir * 0.12, -0.01, c * 0.025, 0, 0, -dir * Math.PI / 2 + c * 0.1);
  }
  // 넋빛 셋이 가슴 둘레를 돈다 (게임 공간)
  const t = ph >= IDLE_POSE ? (ph - IDLE_POSE) * Math.PI * 2 : ph >= 0 && ph < 1 ? ph * Math.PI * 2 : 0;
  for (let c = 0; c < 3; c++) { const a = c * 2.1 + t * 0.5; g.add(lit(new THREE.SphereGeometry(0.045, 6, 5), soul, -0.1 + Math.cos(a) * 0.5, 1.9 + c * 0.3, Math.sin(a) * 0.6)); }
  g.add(lit(new THREE.RingGeometry(0.62, 0.72, 12).rotateX(-Math.PI / 2), soul, 0, 0.04, 0));
  return g;
}

export const COMMANDER_MODELS: Record<string, Build> = {
  cha_hero: charonHero,
  cha_thrall: chaThrall,
  cha_bonecaster: chaBonecaster,
  cha_ossuary: chaOssuary,
  cha_wraith: chaWraith,
  v07_shockRifleman: vkRifleman,
  v07_orbitalSniper: vkSniper,
  v07_jumpAssaulter: vkJumper,
  v07_heavyDropper: vkHeavy,
  icl_scoutCar: () => icScout(),
  icl_siegeWalker: icWalker,
  icl_repairDrone: icDrone,
  icl_railTank: () => icRail(),
  lgn_bulwarkGuard: lgGuard,
  lgn_rockCitadel: lgCitadel,
  lgn_ironHowitzer: () => lgHowitzer(),
  lgn_coverMech: lgCoverMech,
  sel_stalker: selStalker,
  sel_spitter: selSpitter,
  sel_broodmother: selBroodmother,
  sel_behemoth: selBehemoth,
  sel_broodling: selBroodling,
  bor_rifle: borRifle,
  bor_lancer: borLancer,
  bor_mortar: () => borMortar(),
  bor_colossus: borColossus,
  ska_hunter: skaHunter,
  ska_sled: skaSled,
  ska_lance: () => skaLance(),
  ska_wolf: skaWolf,
  en_rammer: enRammer,
  brn_colossus: brnColossus,
  lnx_suit: lnxSuit,
  ion_hero: ionHero,
  hlv_hero: halvarHero,
  tr_hero: teresHero,
  ion_shard: ionShard,
  ion_needle: ionNeedle,
  ion_warden: ionWarden,
  ion_shade: ionShade,
  mr_scout: mrScout,
  mr_refractor: mrRefractor,
  mr_warden: mrWarden,
  mr_trap: mrTrap,
  mr_exit: mrExit,
  vk_frame: vkFrame,
  vk_warden: vkWarden,
  vk_beam: vkBeamTurret,
  vk_proto: vkProto,
  vk_swarm: vkSwarm,
  ev_rifle: evRifle,
  ev_charger: evCharger,
  ev_flamer: evFlamer,
  ev_hulk: evHulk,
  sl_spinner: slSpinner,
  sl_webber: slWebber,
  sl_cocoon: slCocoon,
  sl_weaver: slWeaver,
  lc_stoker: lcStoker,
  lc_signal: lcSignal,
  lc_railcar: () => lcRailcar(),
  lc_crane: lcCrane,
  lc_train: lcTrain,
  lc_runaway: lcRunaway,
  vlo_knight: veloKnight,
  vlo_squire: veloSquire,
  vlo_archer: veloArcher,
  vlo_rider: veloRider,
  lnx_exo: lnxExo,
  lnx_drone: lnxDrone,
  lnx_lancer: () => lnxLancer(),
  brn_rigger: brnRigger,
  brn_pod: brnRigger, // 5.29 긴급 탈출: 조종석에서 튀어나온 브란 (작업복 차림)
  brn_tinker: brnTinker,
  brn_scout: () => brnScout(),
  brn_mortar: () => brnMortar(),
  en_hullguard: enHullguard,
  en_cradle: enCradle,
  ves_larva: vesLarva,
  ves_stinger: vesStinger,
  ves_host: vesHost,
  ves_queen: vesQueen,
  lin_warden: linWarden,
  lin_mender: linMender,
  lin_breaker: () => linBreaker(),
  lin_spire: linSpire,
  mar_diver: marDiver,
  mar_skiff: marSkiff,
  mar_spout: marSpout,
  mar_serpent: marSerpent,
  ign_tosser: ignTosser,
  ign_flamer: ignFlamer,
  ign_mortar: ignMortar,
  ign_giant: ignGiant,
  mag_crab: magCrab,
  mag_golem: magGolem,
  mag_tow: () => magTow(),
  mag_coil: () => magCoil(),
  mag_crusher: () => magCrusher(),
  mag_junkTurret: () => magJunkTurret(),
  mag_scrapWall: () => magScrapWall(),
  ech_mourner: echMourner,
  ech_shade: echShade,
  ech_reaper: echReaper,
  ech_lantern: echLantern,
  ech_dirge: echDirge,
  oy_keener: oyKeener,
  oy_chain: oyChain,
  oy_bearer: oyBearer,
  oy_bell: oyBell,
  nox_orb: noxOrb,
  nox_wall: noxWall,
  nox_corona: noxCorona,
  nox_umbra: noxUmbra,
  orr_shard: orrShard,
  orr_shardling: orrShardling,
  orr_snare: orrSnare,
  orr_anchor: orrAnchor,
  orr_colossus: orrColossus,
  arc_swarmling: arcSwarmling,
  arc_spawnling: arcSwarmling,
  arc_hornbug: arcHornbug,
  arc_carrier: arcCarrier,
  arc_mother: arcMother,
  arc_nest: () => arcNest(),
  // 4.38 기원 사령관의 후열 포대 (대형 보행기와 모양이 같던 것)
  ...BATTERY_MODELS,
  ...AGWI_MODELS,
  en_warden: wardenModel,
  en_hollowGuard: hollowGuard, en_hollowArcher: hollowArcher, en_hollowRider: hollowRider, en_lastKnight: lastKnight,
  cv_lantern: () => lanternCart(), cv_ember: emberKnight, fp_orden: lastKnight,
  en_coldMote: coldMote, en_coldHusk: coldHusk, en_sunHand: sunHand, fp_echo: firstEcho,
  ...DEEP_MODELS,
  ...FIELD_MODELS,
};
