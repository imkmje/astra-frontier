/**
 * 사령관 전용 병력 모델 (3.32~). 병종 id 마다 모양을 따로 짓는다.
 * 앞이 +x, 위가 +y. 크기는 굽기(bake)에서 병종 크기에 맞춰 다시 맞추므로 비율만 중요하다.
 * 빛나는 부분(glowMat)은 굽는 단계에서 사령관 강조색으로 바뀐다.
 */
import * as THREE from 'three';
import { bumpy, chitin, gait, glowMat, limb, lit, mesh } from './frontierModels';

type Build = (ph: number) => THREE.Group;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sphere = (sx: number, sy: number, sz: number, w = 14, h = 10) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);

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

/** 산란 둥지: 울퉁불퉁한 흙더미 + 꼭대기 숨구멍의 빛, 땅으로 뻗은 뿌리, 둘레의 알 무더기 */
function arcNest(): THREE.Group {
  const mound = chitin(0x4a4026), flesh = chitin(0x6a6a34), glow = glowMat(0xb8e05a, 2.6);
  const g = new THREE.Group();
  g.add(mesh(bumpy(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 1.3, 1.6), 0.1, 3, 11), mound, 0, 0, 0));
  g.add(mesh(new THREE.TorusGeometry(0.42, 0.14, 8, 16).rotateX(Math.PI / 2), flesh, 0, 1.25, 0));
  g.add(lit(sphere(0.34, 0.16, 0.34), glow, 0, 1.24, 0));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    limb(g, V(Math.cos(a) * 1.3, 0.25, Math.sin(a) * 1.3), V(Math.cos(a + 0.2) * 2.4, 0.02, Math.sin(a + 0.2) * 2.4), 0.12, 0.03, flesh, 5);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.8;
    for (let k = 0; k < 3; k++) {
      const x = Math.cos(a) * 1.7 + (k - 1) * 0.18, z = Math.sin(a) * 1.7 + ((k * 7) % 3 - 1) * 0.15;
      g.add(mesh(sphere(0.17, 0.2, 0.17, 8, 6), flesh, x, 0.18, z));
      g.add(lit(sphere(0.08, 0.1, 0.08, 6, 4), glow, x, 0.3, z));
    }
  }
  return g;
}

/* ───────────── 오르 (결정체): 떠 있는 결정, 안쪽에서 새는 빛 ───────────── */

const kitMat = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const crystal = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.12, metalness: 0.55, emissive: hex, emissiveIntensity: 0.06, flatShading: true }));
const octa = (r: number, sy = 1) => new THREE.OctahedronGeometry(r, 0).scale(1, sy, 1);
const hoverY = (ph: number, base: number) => base + (ph >= 0 ? Math.sin(ph * Math.PI * 2) * 0.06 : 0);

/** 분열 결정: 길쭉한 팔면체 하나에 작은 결정 둘이 붙어 돈다 — 깨지면 그 둘로 갈라질 모양 */
function orrShard(ph: number): THREE.Group {
  const c = crystal(0x4f68a0), core = glowMat(0xb8d4ff, 2.4);
  const g = new THREE.Group(); const y = hoverY(ph, 1.1);
  g.add(mesh(octa(0.45, 1.7), c, 0, y, 0));
  g.add(lit(octa(0.16, 1.6), core, 0, y, 0));
  g.add(mesh(octa(0.2, 1.5).rotateZ(0.5), c, 0.15, y + 0.1, 0.55));
  g.add(mesh(octa(0.2, 1.5).rotateZ(-0.5), c, -0.15, y - 0.1, -0.55));
  g.add(lit(new THREE.RingGeometry(0.3, 0.42, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0));
  return g;
}
function orrShardling(ph: number): THREE.Group {
  const c = crystal(0x5c78b0), core = glowMat(0xb8d4ff, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 0.7);
  g.add(mesh(octa(0.35, 1.5), c, 0, y, 0)); g.add(lit(octa(0.12, 1.5), core, 0, y, 0));
  return g;
}

/** 포획기: 세운 고리 결정 + 고리 안에 갇힌 빛, 둘레의 가시 */
function orrSnare(ph: number): THREE.Group {
  const c = crystal(0x46609a), core = glowMat(0x9ff6ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 1.2);
  g.add(mesh(new THREE.TorusGeometry(0.7, 0.12, 6, 8), c, 0, y, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.35, 4).rotateZ(a - Math.PI / 2), c, Math.cos(a) * 0.9, y + Math.sin(a) * 0.9, 0));
  }
  g.add(lit(new THREE.IcosahedronGeometry(0.22, 0), core, 0, y, 0));
  g.add(mesh(octa(0.18, 2), c, 0, 0.35, 0));
  return g;
}

/** 차원 닻: 거꾸로 선 무거운 육각 결정, 아래로 늘어진 닻 날 */
function orrAnchor(ph: number): THREE.Group {
  const c = crystal(0x3a4c7a), core = glowMat(0xa8c8ff, 2.2);
  const g = new THREE.Group(); const y = hoverY(ph, 1.3);
  g.add(mesh(new THREE.CylinderGeometry(1.0, 0.35, 1.2, 6), c, 0, y + 0.3, 0));
  g.add(mesh(new THREE.ConeGeometry(0.35, 0.8, 6).rotateX(Math.PI), c, 0, y - 0.7, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.15, 0.7, 0.9).rotateX(s * 0.5), c, 0, y - 0.8, s * 0.45));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(lit(octa(0.09, 1.8), core, Math.cos(a) * 0.75, y + 0.95, Math.sin(a) * 0.75)); }
  g.add(lit(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 6), core, 0, y + 0.92, 0));
  return g;
}

/** 시간 결정 거상: 겹겹이 솟은 결정 탑과 둘레를 도는 시계 고리 */
function orrColossus(ph: number): THREE.Group {
  const c = crystal(0x3e5288), pale = crystal(0x6a84bc), core = glowMat(0xd0e2ff, 2.6);
  const g = new THREE.Group(); const y = hoverY(ph, 0.6);
  g.add(mesh(octa(0.9, 3.2), c, 0, y + 2.6, 0));
  g.add(lit(octa(0.3, 3), core, 0, y + 2.6, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(octa(0.4, 2.6).rotateZ(Math.cos(a) * 0.35).rotateX(Math.sin(a) * 0.35), pale, Math.cos(a) * 0.9, y + 1.4, Math.sin(a) * 0.9));
  }
  g.add(lit(new THREE.TorusGeometry(1.5, 0.05, 4, 32).rotateX(Math.PI / 2 - 0.25), core, 0, y + 2.4, 0));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), pale, Math.cos(a) * 1.5, y + 2.4 + Math.sin(a) * 0.37, Math.sin(a) * 1.5)); }
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.3, 6), c, 0, y + 0.1, 0));
  return g;
}

/* ───────────── 녹스 (태양족): 흑요석 몸체, 가려진 해의 금빛 테두리 ───────────── */

const obsidian = (hex = 0x1c1822) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.6 }));

/** 그림자 구슬: 검은 구슬 + 둘레를 도는 얇은 금빛 고리(코로나) */
function noxOrb(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.0);
  const rim = glowMat(0xffb04a, 2.8);
  g.add(mesh(new THREE.SphereGeometry(0.5, 20, 14), obsidian(), 0, y, 0));
  g.add(lit(new THREE.TorusGeometry(0.58, 0.03, 4, 32).rotateX(Math.PI / 2 - 0.3), rim, 0, y, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(lit(new THREE.ConeGeometry(0.03, 0.2, 3).rotateZ(-Math.PI / 2).rotateY(-a), rim, Math.cos(a) * 0.68, y, Math.sin(a) * 0.68)); }
  return g;
}

/** 차단벽: 앞으로 휜 높은 방패 판 + 가장자리 금빛, 판 뒤의 작은 몸통 */
function noxWall(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.5);
  const body = obsidian(), plate = obsidian(0x2a2430), rim = glowMat(0xffb04a, 2.4);
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.0, 16, 1, true, -0.75, 1.5).rotateY(Math.PI / 2), plate, -0.9, y + 1.0, 0));
  g.add(lit(new THREE.TorusGeometry(1.4, 0.04, 4, 16, 1.5).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - 0.75 + Math.PI / 2), rim, -0.9, y + 2.0, 0));
  g.add(lit(new THREE.TorusGeometry(1.4, 0.04, 4, 16, 1.5).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - 0.75 + Math.PI / 2), rim, -0.9, y, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.6, 0.9), body, -0.6, y + 0.6, 0));
  g.add(lit(new THREE.SphereGeometry(0.15, 10, 8), rim, -0.6, y + 1.0, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.2, 8), body, -0.6, 0.1, 0));
  return g;
}

/** 코로나 포: 세 다리 위 검은 원반, 원반 테두리에 빛이 모인다 */
function noxCorona(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 1.4);
  const body = obsidian(), rim = glowMat(0xffb04a, 2.6);
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.5, 0.25, 20).rotateZ(-0.6), body, 0.1, y + 0.5, 0));
  g.add(lit(new THREE.TorusGeometry(0.9, 0.05, 4, 28).rotateY(Math.PI / 2).rotateZ(-0.6), rim, 0.17, y + 0.6, 0));
  g.add(lit(new THREE.SphereGeometry(0.16, 10, 8), rim, 0.45, y + 0.9, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; limb(g, V(0, y + 0.2, 0), V(Math.cos(a) * 0.9, 0.05, Math.sin(a) * 0.9), 0.07, 0.04, body, 5); }
  g.add(mesh(new THREE.SphereGeometry(0.35, 12, 8), body, 0, y + 0.15, 0));
  return g;
}

/** 본그림자 거신: 묵직한 몸체, 등에 거대한 원형 차광판(가려진 해), 테두리에 코로나 */
function noxUmbra(ph: number): THREE.Group {
  const g = new THREE.Group(); const y = hoverY(ph, 0.8);
  const body = obsidian(), plate = obsidian(0x120e18), rim = glowMat(0xffb04a, 2.8);
  g.add(mesh(new THREE.BoxGeometry(2.2, 1.0, 1.5), body, 0, y + 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.6, 0.9), body, 1.2, y + 0.7, 0));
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

export const COMMANDER_MODELS: Record<string, Build> = {
  ech_mourner: echMourner,
  ech_shade: echShade,
  ech_reaper: echReaper,
  ech_lantern: echLantern,
  ech_dirge: echDirge,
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
};
