/**
 * 4.38 후열 포대 전용 모양: 기원 사령관(베일·헬리아·그리트·리엔)의 '후열 포대'가
 * 같은 기원의 대형 보행기와 똑같은 모양이라 둘을 눈으로 가를 수 없던 것을 고친다.
 * 대형 보행기는 예전 기원 모양 그대로, 포대만 새로 짓는다. 앞이 +x, 위가 +y.
 * 재질은 userData.kit 를 달아 기원 고유 색을 지킨다 (아군 공통 푸른 강철 보정을 받지 않음).
 */
import * as THREE from 'three';
import { limb, lit, mesh } from './frontierModels';

type Build = (ph: number) => THREE.Group;
const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (color: number, rough: number, metal: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  kit(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
const glow = (hex: number, k = 2.6) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const floor = (hex: number) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.35, roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false }));
const bob = (ph: number) => (ph >= 0 ? Math.sin(ph * TAU) : 0);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);

/* ─── 베일 · 굴절 포대 (4.72 접힌 공간): 가는 세 다리 위에 비스듬히 누운 긴 삼각 포신. 포신은 세 토막으로 썰려
   어긋나 있고 토막 사이로 별빛 허공·솔기가 보인다. 포신을 따라 관문 고리 셋이 빛을 접는다 ─── */
export const velPrism: Build = (ph) => {
  const body = std(0x171c29, 0.86, 0.2, { flatShading: true });
  const hole = std(0x03050c, 1, 0, { emissive: 0x15265a, emissiveIntensity: 1.1 });
  const echo = std(0x7ff0ff, 0.6, 0, { emissive: 0x7ff0ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.15, depthWrite: false });
  const core = glow(0x7ff0ff, 2.4);
  const g = new THREE.Group();
  const y = 2.3 + bob(ph) * 0.08;
  // 세 다리: 땅에서 모여 오르는 가는 검은 기둥 + 발끝 솔기
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 6;
    limb(g, V(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5), V(Math.cos(a) * 0.35, y - 0.3, Math.sin(a) * 0.35), 0.12, 0.08, body, 4);
    g.add(mesh(cyl(0.22, 0.08, 6), body, Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5));
    g.add(lit(new THREE.TorusGeometry(0.22, 0.02, 3, 6).rotateX(Math.PI / 2), core, Math.cos(a) * 1.5, 0.1, Math.sin(a) * 1.5));
  }
  g.add(mesh(cyl(0.5, 0.35, 6), body, 0, y - 0.2, 0)); // 받침 마디
  // 긴 삼각 포신: 앞(+x)으로 비스듬히 들린 세 토막
  const tilt = 0.28, ax = Math.cos(tilt), ay = Math.sin(tilt);
  for (let k = 0; k < 3; k++) {
    const t = (k - 1) * 1.5, cx = 0.6 + t * ax, cy = y + 0.45 + t * ay, dz = (k % 2 ? 1 : -1) * 0.07;
    g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 3).rotateZ(-Math.PI / 2 + tilt), body, cx, cy, dz));
    g.add(lit(new THREE.CylinderGeometry(0.46, 0.46, 1.36, 3).rotateZ(-Math.PI / 2 + tilt), echo, cx - 0.05, cy + 0.04, dz + 0.22));
    if (k < 2) {
      const gx = cx + 0.75 * ax, gy = cy + 0.75 * ay;
      g.add(lit(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 3).rotateZ(-Math.PI / 2 + tilt), hole, gx, gy, 0));
    }
  }
  // 관문 고리 셋: 포신을 따라 커졌다 작아진다 (빛을 접는 모양)
  for (let i = 0; i < 3; i++) {
    const t = -1 + i, r = 0.75 - Math.abs(t) * 0.18;
    const ring = lit(new THREE.TorusGeometry(r, 0.045, 4, 6).rotateY(Math.PI / 2).rotateZ(tilt), core, 0.6 + t * 1.3 * ax, y + 0.45 + t * 1.3 * ay, 0);
    ring.rotation.x = (ph >= 0 ? ph : 0) * TAU * (i % 2 ? 1 : -1) * 0.5;
    g.add(ring);
  }
  // 뒤쪽 균형추: 검은 판 두 장이 어긋나 겹친다
  g.add(mesh(box(0.9, 0.7, 0.7), body, -1.7, y + 0.1, -0.08));
  g.add(mesh(box(0.7, 0.55, 0.55), body, -2.25, y + 0.22, 0.1));
  g.add(lit(box(0.04, 0.6, 0.6), core, -2.0, y + 0.16, 0));
  g.add(lit(new THREE.OctahedronGeometry(0.22, 0), core, 2.75, y + 1.05, 0)); // 포구 빛
  g.add(mesh(new THREE.CircleGeometry(1.6, 6).rotateX(-Math.PI / 2), floor(0x7ff0ff), 0, 0.04, 0));
  return g;
};

/* ─── 헬리아 · 코로나 포대: 금빛 오목 거울이 한가운데 빛 바늘로 햇빛을 모은다 ─── */
const helCorona: Build = (ph) => {
  const gold = std(0xe2b65a, 0.18, 1, { emissive: 0x6a4410, emissiveIntensity: 0.45, side: THREE.DoubleSide });
  const ivory = std(0xf3ead2, 0.3, 0.35);
  const sun = glow(0xffd36a, 2.2);
  const g = new THREE.Group();
  // 받침: 상아색 낮은 원반 + 기둥
  g.add(mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.5, 16), ivory, 0, 0.25, 0));
  g.add(mesh(new THREE.TorusGeometry(1.45, 0.06, 6, 32).rotateX(Math.PI / 2), gold, 0, 0.5, 0));
  g.add(mesh(cyl(0.28, 1.6, 10), ivory, 0, 1.3, 0));
  // 오목 거울: 앞(+x)·위로 기울어 하늘의 빛을 받는다
  const dish = new THREE.Group(); dish.position.set(0.2, 2.3, 0); dish.rotation.z = -0.75; g.add(dish);
  const prof = [[0.15, 0], [0.8, 0.12], [1.5, 0.45], [2.1, 0.95], [2.2, 1.05]].map(([x, yy]) => new THREE.Vector2(x, yy));
  dish.add(mesh(new THREE.LatheGeometry(prof, 24), gold, 0, 0, 0));
  // 거울 꽃잎 이음선
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    dish.add(mesh(box(0.05, 0.05, 2.0), ivory, Math.cos(a) * 1.2, 0.5, Math.sin(a) * 1.2).rotateY(-a));
  }
  dish.add(mesh(new THREE.TorusGeometry(2.17, 0.07, 6, 36).rotateX(Math.PI / 2), ivory, 0, 1.02, 0));
  // 초점 바늘: 세 갈래 받침대 끝에 이글거리는 빛 구슬
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    limb(dish, V(Math.cos(a) * 1.9, 0.95, Math.sin(a) * 1.9), V(0, 2.3, 0), 0.04, 0.03, gold, 4);
  }
  const pulse = 1 + (ph >= 0 ? Math.sin(ph * TAU * 2) * 0.08 : 0);
  dish.add(lit(new THREE.SphereGeometry(0.34 * pulse, 14, 10), sun, 0, 2.35, 0));
  dish.add(lit(new THREE.TorusGeometry(0.55, 0.03, 4, 24).rotateX(Math.PI / 2), sun, 0, 2.35, 0));
  g.add(mesh(new THREE.CircleGeometry(1.8, 18).rotateX(-Math.PI / 2), floor(0xffd75e), 0, 0.03, 0));
  return g;
};

/* ─── 그리트 · 견인 크레인: 궤도 고물 받침 위에 높은 격자 기중기 팔, 갈고리 자석과 용접 팔 ─── */
const grtCrane: Build = (ph) => {
  const rust = std(0x8e4f26, 0.95, 0.3), iron = std(0x4a3a30, 0.8, 0.55), tin = std(0x9a958a, 0.5, 0.8);
  const paint = std(0xc9a230, 0.7, 0.3), rub = std(0x1c1916, 0.95, 0), spark = glow(0xffb347, 3);
  const g = new THREE.Group();
  // 궤도 두 줄
  for (const s of [-1, 1]) {
    g.add(mesh(box(4.2, 0.9, 0.9), rub, 0, 0.5, s * 1.25));
    for (let i = 0; i < 4; i++) g.add(mesh(cyl(0.34, 0.95, 8).rotateX(Math.PI / 2), tin, -1.5 + i, 0.5, s * 1.25));
  }
  g.add(mesh(box(3.8, 0.5, 2.2), iron, 0, 1.15, 0));
  // 운전칸(덧댄 판) + 평형추 드럼통
  g.add(mesh(box(1.3, 1.1, 1.2), rust, 1.1, 1.95, -0.4).rotateY(0.08));
  g.add(lit(box(0.05, 0.35, 0.8), spark, 1.77, 2.1, -0.4));
  for (const z of [-0.5, 0.5]) g.add(mesh(cyl(0.38, 1.0, 10), rust, -1.5, 1.9, z));
  // 격자 기중기 팔: 비스듬히 앞으로 솟는다 (두 줄 기둥 + 가로대)
  const boom = new THREE.Group(); boom.position.set(-0.4, 1.5, 0.45); boom.rotation.z = 0.95; g.add(boom);
  const L = 5.2;
  for (const s of [-1, 1]) boom.add(mesh(box(L, 0.12, 0.12), paint, L / 2, 0, s * 0.3));
  for (let i = 0; i < 8; i++) {
    const x = 0.3 + i * (L - 0.6) / 7;
    boom.add(mesh(box(0.08, 0.08, 0.62), paint, x, 0, 0));
    boom.add(mesh(box(0.7, 0.06, 0.06), iron, x + 0.3, 0, 0).rotateY(0.7));
  }
  // 팔 끝 도르래 + 늘어진 줄 + 자석
  const tipX = -0.4 + Math.cos(0.95) * L, tipY = 1.5 + Math.sin(0.95) * L;
  g.add(mesh(cyl(0.25, 0.3, 10).rotateX(Math.PI / 2), tin, tipX, tipY, 0.45));
  const sway = ph >= 0 ? Math.sin(ph * TAU) * 0.25 : 0;
  limb(g, V(tipX, tipY, 0.45), V(tipX + sway, tipY - 2.6, 0.45), 0.03, 0.03, iron, 4);
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 12), iron, tipX + sway, tipY - 2.75, 0.45));
  g.add(lit(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12), spark, tipX + sway, tipY - 2.92, 0.45));
  // 용접 팔: 옆으로 뻗은 마디 팔 끝에 불꽃
  limb(g, V(0.6, 1.5, -0.9), V(1.6, 2.2, -1.4), 0.1, 0.08, tin, 5);
  limb(g, V(1.6, 2.2, -1.4), V(2.4, 1.3, -1.5), 0.08, 0.05, tin, 5);
  g.add(lit(new THREE.OctahedronGeometry(0.16, 0), spark, 2.45, 1.2, -1.5));
  g.add(mesh(cyl(0.12, 1.4, 6), iron, -1.0, 2.3, -0.8)); // 굴뚝
  return g;
};

/* ─── 리엔 · 합창 포대: 키가 다른 파이프 묶음(오르간), 입구마다 보랏빛, 위로 퍼지는 소리 고리 ─── */
const rieChorus: Build = (ph) => {
  const ghost = std(0x8b7fd0, 0.3, 0.2, { emissive: 0xb9a6ff, emissiveIntensity: 0.3, flatShading: true });
  const dusk = std(0x5a5288, 0.35, 0.55);
  const bright = glow(0xb9a6ff, 3), pale = glow(0xe8dcff, 1.6);
  const g = new THREE.Group();
  const y = 0.9 + bob(ph) * 0.1;
  // 떠 있는 받침: 반달 꼴 어스름 쇠판 + 아래로 늘어진 넋 꼬리
  g.add(mesh(new THREE.CylinderGeometry(1.7, 1.2, 0.5, 9), dusk, 0, y, 0));
  g.add(lit(new THREE.TorusGeometry(1.65, 0.05, 4, 30).rotateX(Math.PI / 2), bright, 0, y + 0.26, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const t = mesh(new THREE.ConeGeometry(0.2, 1.1, 5).rotateX(Math.PI), ghost, Math.cos(a) * 1.1, y - 0.7, Math.sin(a) * 1.1);
    t.rotation.z = (ph >= 0 ? Math.sin(ph * TAU + i) : 0) * 0.15; g.add(t);
  }
  // 파이프: 뒤쪽이 길고 앞쪽이 짧은 부채꼴, 살짝 앞으로 기운다
  const pipes: Array<[number, number, number, number]> = [
    [-0.7, -0.6, 4.2, 0.26], [-0.7, 0, 4.8, 0.3], [-0.7, 0.6, 4.2, 0.26],
    [0.0, -0.9, 3.2, 0.22], [0.0, -0.3, 3.7, 0.25], [0.0, 0.3, 3.7, 0.25], [0.0, 0.9, 3.2, 0.22],
    [0.7, -0.5, 2.4, 0.2], [0.7, 0.5, 2.4, 0.2],
  ];
  const lean = new THREE.Group(); lean.position.set(0, y + 0.25, 0); lean.rotation.z = -0.18; g.add(lean);
  for (const [x, z, h, r] of pipes) {
    lean.add(mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 8), dusk, x, h / 2, z));
    lean.add(mesh(new THREE.TorusGeometry(r * 1.05, 0.04, 4, 12).rotateX(Math.PI / 2), ghost, x, h * 0.35, z));
    lean.add(lit(new THREE.CircleGeometry(r * 0.8, 10).rotateX(-Math.PI / 2), bright, x, h + 0.01, z)); // 입구 빛
    lean.add(mesh(box(r * 1.2, 0.12, 0.05), pale, x + r * 0.9, h * 0.22, z)); // 소리 구멍(빛나는 틈)
  }
  // 위로 퍼지는 소리 고리 둘 (동작 위상에 따라 커진다)
  const p = ph >= 0 ? ph : 0.3;
  for (let k = 0; k < 2; k++) {
    const t = (p + k * 0.5) % 1;
    g.add(lit(new THREE.TorusGeometry(0.6 + t * 1.2, 0.035, 4, 28).rotateX(Math.PI / 2), pale, -0.5, y + 4.6 + t * 1.2, 0));
  }
  return g;
};

/** 병종 id → 모양 (COMMANDER_MODELS 에 합친다) */
export const BATTERY_MODELS: Record<string, Build> = {
  vel_prism: velPrism,
  hel_corona: helCorona,
  grt_crane: grtCrane,
  rie_chorus: rieChorus,
};
