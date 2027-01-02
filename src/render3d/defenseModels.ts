/**
 * 기원별 방어 시설 전용 모양: 예전에는 기원 방어 시설이 모두 공용 포탑에 작은 기원 장식만 달아
 * 어느 기원이든 똑같아 보였다. 기원마다 앞(튼튼한 막이)·뒤(멀리 쏘는 포대) 두 가지를 따로 짓는다.
 * 모두 땅에 박힌 건물: 바닥 받침 위에 서고, 높은 시점에서 위로 봐도 윤곽이 갈리게 한다.
 * 앞이 +x, 위가 +y. ph 는 동작 위상(-1 = 멈춤). 재질은 userData.kit 를 달아 기원 고유 색을 지킨다.
 */
import * as THREE from 'three';
import { limb, lit, mesh } from './frontierModels';
import { gateRing, phaseColumn, phaseMats, phasePlate } from './originModels';
import { velPrism } from './batteryModels';
import { oldAltar, standStone } from './stoneWorks';
import { springBowl, tideJar } from './waterWorks';
import { boltPillar, mastTower } from './stormWorks';

type Build = (ph: number) => THREE.Group;
const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (color: number, rough: number, metal: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  kit(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
const glow = (hex: number, k = 2.6) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const floor = (hex: number, op = 0.5) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.35, roughness: 0.6, transparent: true, opacity: op, depthWrite: false }));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);
const cone = (rb: number, rt: number, l: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, l, seg);
const P = (ph: number) => (ph >= 0 ? ph : 0);
const pulse = (ph: number, k = 0.08) => 1 + (ph >= 0 ? Math.sin(ph * TAU) * k : 0);
/** 바닥에 깔린 빛 원 */
const disc = (g: THREE.Object3D, r: number, hex: number, seg = 18, op = 0.5) => g.add(lit(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), floor(hex, op), 0, 0.03, 0));

/* ═════════════════════ 항성: 빛의 막과 집광 ═════════════════════ */
const solar = () => ({
  gold: std(0xe2b65a, 0.2, 1, { emissive: 0x6a4410, emissiveIntensity: 0.45 }),
  mirror: std(0xfff1c8, 0.08, 1, { emissive: 0xc98a24, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
  ivory: std(0xf3ead2, 0.32, 0.3),
  sun: glow(0xffd36a, 2.2),
  white: glow(0xfff6dc, 1.8),
  veil: std(0xffe7a0, 0.3, 0, { emissive: 0xffc860, emissiveIntensity: 0.5, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
});

/** 집광탑(앞): 낮고 넓은 상아 받침 위, 여섯 장 금빛 거울이 꽃잎처럼 둘러 한가운데 빛 구슬로 햇빛을 모은다. 빛 구슬 앞에 굵은 광선 렌즈 */
const solarFocus: Build = (ph) => {
  const m = solar(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.6, 6), m.ivory, 0, 0.3, 0));
  g.add(mesh(new THREE.TorusGeometry(2.0, 0.07, 6, 6).rotateX(Math.PI / 2), m.gold, 0, 0.62, 0));
  g.add(mesh(cone(1.2, 0.7, 1.4, 6), m.ivory, 0, 1.3, 0));
  // 거울 꽃잎 여섯 장: 바깥으로 비스듬히 누워 가운데를 비춘다
  const spin = P(ph) * TAU * 0.08;
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU, arm = new THREE.Group(); arm.position.set(0, 2.0, 0); arm.rotation.y = -a; g.add(arm);
    limb(arm, V(0.4, 0, 0), V(1.5, 0.35, 0), 0.06, 0.05, m.gold, 4);
    const petal = mesh(box(0.08, 1.3, 0.9), m.mirror, 1.6, 0.8, 0); petal.rotation.z = 0.55; arm.add(petal);
    arm.add(mesh(box(0.05, 1.36, 0.05), m.gold, 1.62, 0.8, 0.45).rotateZ(0.55));
    arm.add(mesh(box(0.05, 1.36, 0.05), m.gold, 1.62, 0.8, -0.45).rotateZ(0.55));
  }
  // 빛 구슬 + 빛의 막(보호막)
  const k = pulse(ph, 0.1);
  g.add(lit(new THREE.SphereGeometry(0.55 * k, 16, 12), m.sun, 0, 2.6, 0));
  g.add(lit(new THREE.TorusGeometry(0.85, 0.04, 4, 28).rotateX(Math.PI / 2 - 0.3), m.white, 0, 2.6, 0));
  // 빛의 막: 받침 둘레를 감싸는 얇은 빛 띠 (돔은 거울을 가려 뺀다)
  g.add(lit(new THREE.CylinderGeometry(2.25, 2.25, 1.2, 6, 1, true), m.veil, 0, 1.0, 0));
  // 광선 렌즈: 빛 구슬에서 앞으로 짧은 금빛 통 + 흰 렌즈
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.1, 10).rotateZ(-Math.PI / 2), m.gold, 0.95, 2.6, 0));
  g.add(lit(new THREE.CircleGeometry(0.22, 12).rotateY(Math.PI / 2), m.white, 1.51, 2.6, 0));
  disc(g, 2.4, 0xffd75e);
  return g;
};

/** 광휘 등대(뒤·오라): 네모 받침 위에 가늘게 솟는 상아 탑, 꼭대기 등롱 안의 태양과 겹겹이 도는 금빛 후광 */
const beacon: Build = (ph) => {
  const m = solar(); const g = new THREE.Group();
  g.add(mesh(box(3.0, 0.5, 3.0), m.ivory, 0, 0.25, 0));
  g.add(mesh(box(2.2, 0.4, 2.2), m.gold, 0, 0.7, 0));
  for (const [x, z] of [[1.3, 1.3], [1.3, -1.3], [-1.3, 1.3], [-1.3, -1.3]]) g.add(mesh(cone(0.22, 0.1, 0.9, 4), m.ivory, x, 0.9, z)); // 모서리 작은 첨탑
  g.add(mesh(cone(0.75, 0.45, 3.0, 8), m.ivory, 0, 2.4, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.72 - i * 0.1, 0.05, 4, 16).rotateX(Math.PI / 2), m.gold, 0, 1.3 + i * 0.9, 0)); // 탑 띠
  g.add(mesh(cyl(0.7, 0.15, 12), m.gold, 0, 3.95, 0));
  // 등롱: 금빛 기둥 여섯 사이로 태양
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.add(mesh(cyl(0.04, 0.9, 4), m.gold, Math.cos(a) * 0.5, 4.45, Math.sin(a) * 0.5)); }
  g.add(lit(new THREE.SphereGeometry(0.4 * pulse(ph, 0.12), 14, 10), m.sun, 0, 4.45, 0));
  g.add(mesh(new THREE.ConeGeometry(0.62, 0.55, 12), m.gold, 0, 5.15, 0));
  g.add(lit(new THREE.OctahedronGeometry(0.14, 0), m.white, 0, 5.55, 0));
  // 후광: 기울어 엇갈려 도는 고리 둘
  const spin = P(ph) * TAU * 0.5;
  for (const [k, tilt] of [[0, 0.35], [1, -0.5]] as const) {
    const r = lit(new THREE.TorusGeometry(1.15 + k * 0.35, 0.035, 4, 36), k ? m.white : m.sun, 0, 4.45, 0);
    r.rotation.set(Math.PI / 2 + tilt, spin * (k ? -1 : 1), 0); g.add(r);
  }
  // 오라: 넓게 번지는 빛 바닥
  disc(g, 2.6, 0xfff1b8, 24, 0.45);
  g.add(lit(new THREE.TorusGeometry(2.5, 0.05, 3, 40).rotateX(Math.PI / 2), m.white, 0, 0.06, 0));
  return g;
};

/* ═════════════════════ 잔향: 울림이 남는 시설 ═════════════════════ */
const echo = () => ({
  ghost: std(0x9a90c8, 0.3, 0.2, { emissive: 0xb9a6ff, emissiveIntensity: 0.3, flatShading: true }),
  mist: std(0xc9bfff, 0.3, 0, { emissive: 0xb9a6ff, emissiveIntensity: 0.4, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
  dusk: std(0x4a4466, 0.38, 0.6),
  stone: std(0x6e6880, 0.8, 0.15, { flatShading: true }),
  bright: glow(0xc9a8ff, 3),
  pale: glow(0xe8dcff, 1.6),
});
/** 종: 아래가 벌어진 lathe. 입이 -y */
const bellGeo = (s: number) => new THREE.LatheGeometry([[0, 1.0], [0.35, 0.98], [0.5, 0.8], [0.55, 0.4], [0.8, 0.05], [0.85, 0]].map(([x, y]) => new THREE.Vector2(x * s, y * s)), 16);

/** 공명 기둥(앞): 무거운 팔각 돌 받침에서 솟은 굵은 기둥, 허리에 매단 종 셋과 기둥을 감아 오르는 소리 고리, 꼭대기 큰 종 */
const resonator: Build = (ph) => {
  const m = echo(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.8, 2.1, 0.7, 8), m.stone, 0, 0.35, 0));
  g.add(lit(new THREE.TorusGeometry(1.85, 0.05, 3, 8).rotateX(Math.PI / 2), m.bright, 0, 0.72, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.8, 3.6, 8), m.dusk, 0, 2.5, 0));
  // 기둥 둘레 반투명 넋 껍질
  g.add(lit(new THREE.CylinderGeometry(0.75, 1.0, 3.2, 8, 1, true), m.mist, 0, 2.4, 0));
  // 가로대 셋에 매단 종
  const sway = ph >= 0 ? Math.sin(ph * TAU) * 0.15 : 0;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    limb(g, V(0, 2.9, 0), V(Math.cos(a) * 1.45, 3.1, Math.sin(a) * 1.45), 0.06, 0.05, m.dusk, 4);
    const b = mesh(bellGeo(0.85), m.ghost, Math.cos(a) * 1.45, 2.05, Math.sin(a) * 1.45); b.rotation.z = sway * (i % 2 ? 1 : -1); g.add(b);
    g.add(lit(new THREE.SphereGeometry(0.12, 8, 6), m.pale, Math.cos(a) * 1.45, 2.0, Math.sin(a) * 1.45));
  }
  // 꼭대기 큰 종 + 울림 고리
  g.add(mesh(bellGeo(0.9), m.ghost, 0, 4.2, 0));
  g.add(lit(new THREE.TorusGeometry(0.76, 0.05, 4, 24).rotateX(Math.PI / 2), m.bright, 0, 4.22, 0));
  const t = P(ph);
  for (let k = 0; k < 2; k++) { const s = (t + k * 0.5) % 1; g.add(lit(new THREE.TorusGeometry(1.0 + s * 1.2, 0.035, 3, 28).rotateX(Math.PI / 2), m.pale, 0, 1.4 + k * 1.6, 0)); }
  return g;
};

/** 잔향 포대(뒤): 낮은 돌 단 위에 하늘을 향해 앞으로 기운 큰 나팔 셋(가운데 큼), 나팔 위로 메아리 고리 셋이 갈라져 퍼진다 */
const echoBattery: Build = (ph) => {
  const m = echo(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.5, 9), m.stone, 0, 0.25, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.5, 9), m.dusk, -0.2, 0.75, 0));
  const horns: Array<[number, number, number]> = [[-0.3, 0, 1.0], [0.1, 1.05, 0.7], [0.1, -1.05, 0.7]];
  const t = P(ph);
  horns.forEach(([x, z, s], i) => {
    const h = new THREE.Group(); h.position.set(x, 1.0, z); h.rotation.z = -0.55; h.rotation.x = z * -0.2; g.add(h);
    h.add(mesh(cyl(0.22 * s, 1.4 * s, 10), m.dusk, 0, 0.7 * s, 0));
    h.add(mesh(new THREE.CylinderGeometry(0.95 * s, 0.25 * s, 1.7 * s, 16, 1, true), m.ghost, 0, 2.2 * s, 0));
    h.add(lit(new THREE.TorusGeometry(0.95 * s, 0.05, 4, 24).rotateX(Math.PI / 2), m.bright, 0, 3.05 * s, 0));
    h.add(lit(new THREE.CircleGeometry(0.85 * s, 16).rotateX(-Math.PI / 2), m.pale, 0, 2.7 * s, 0));
    const e = (t + i / 3) % 1; // 나팔 입에서 메아리 고리가 위로 번진다
    h.add(lit(new THREE.TorusGeometry((1.0 + e * 0.6) * s, 0.03, 3, 24).rotateX(Math.PI / 2), m.mist, 0, (3.3 + e * 0.9) * s, 0));
  });
  // 뒤쪽 받침 종 (작게)
  g.add(mesh(bellGeo(0.5), m.ghost, -1.4, 1.0, 0));
  disc(g, 2.3, 0xc9a8ff);
  return g;
};

/* ═════════════════════ 고철: 주워 모은 방벽과 로켓 ═════════════════════ */
const scrap = () => ({
  rust: std(0x8e4f26, 0.95, 0.3),
  iron: std(0x4a3a30, 0.8, 0.55),
  tin: std(0x9a958a, 0.5, 0.8),
  paint: std(0xc9a230, 0.7, 0.3),
  orange: std(0xd2702a, 0.75, 0.3),
  rub: std(0x1c1916, 0.95, 0),
  lamp: glow(0xffb36a, 2.6),
});

/** 고철 방벽포(앞): 앞쪽으로 둥글게 휜 두꺼운 고철판 벽(짝짝이 판·리벳·타이어), 벽 뒤 받침 위에 두 줄 기관총 */
const scrapBulwark: Build = (ph) => {
  const m = scrap(); const g = new THREE.Group();
  g.add(mesh(box(3.6, 0.4, 3.8), m.iron, -0.2, 0.2, 0));
  // 방벽: 앞(+x)으로 반원을 그리는 판 다섯 장, 높이·색이 제각각
  const plates: Array<[number, number, THREE.Material]> = [[-1.1, 1.7, m.rust], [-0.55, 2.1, m.orange], [0, 1.9, m.tin], [0.55, 2.2, m.rust], [1.1, 1.6, m.paint]];
  plates.forEach(([a, h, mat], i) => {
    const p = mesh(box(0.35, h, 1.0), mat, Math.cos(a) * 1.5, 0.4 + h / 2, Math.sin(a) * 1.5);
    p.rotation.set(((i * 7) % 3 - 1) * 0.06, -a, -0.12 + ((i * 5) % 3 - 1) * 0.05); g.add(p);
    g.add(mesh(box(0.06, h * 0.9, 0.06), m.iron, Math.cos(a) * 1.72, 0.4 + h / 2, Math.sin(a) * 1.72 + 0.4)); // 용접 띠
    for (let r = 0; r < 2; r++) g.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), m.tin, Math.cos(a) * 1.7, 0.8 + r * h * 0.55, Math.sin(a) * 1.7 - 0.25));
  });
  // 벽 아래 타이어 둘·모래 자루 같은 고물
  for (const z of [-1.4, 1.4]) g.add(mesh(new THREE.TorusGeometry(0.42, 0.2, 6, 12).rotateX(Math.PI / 2), m.rub, 1.2, 0.6, z));
  g.add(mesh(cyl(0.4, 1.0, 10), m.rust, -1.4, 0.9, 1.2));
  g.add(mesh(cyl(0.4, 1.0, 10), m.orange, -1.5, 0.9, -1.1).rotateZ(0.2));
  // 기관총 받침 + 두 줄 총신 (벽 위로 솟는다)
  g.add(mesh(cyl(0.45, 1.5, 8), m.iron, -0.3, 1.15, 0));
  const head = new THREE.Group(); head.position.set(-0.3, 2.1, 0); head.rotation.y = ph >= 0 ? Math.sin(ph * TAU) * 0.15 : 0; g.add(head);
  head.add(mesh(box(1.1, 0.6, 0.9), m.paint, 0, 0, 0));
  head.add(mesh(box(0.6, 0.3, 1.1), m.rust, -0.3, 0.4, 0)); // 덧댄 방패판
  for (const s of [-1, 1]) head.add(mesh(cyl(0.09, 2.0, 8).rotateZ(Math.PI / 2), m.iron, 1.4, 0.05, s * 0.2));
  head.add(mesh(cyl(0.13, 0.4, 8).rotateZ(Math.PI / 2), m.tin, 2.3, 0.05, 0));
  head.add(lit(new THREE.SphereGeometry(0.08, 6, 4), m.lamp, 0.4, 0.3, 0.46));
  return g;
};

/** 고물 다연장(뒤): 바퀴 빠진 수레 받침 위에 하늘로 기운 굵기가 제각각인 로켓 관 다섯 묶음, 주황 띠와 용접 불빛 */
const junkRack: Build = (ph) => {
  const m = scrap(); const g = new THREE.Group();
  g.add(mesh(box(3.4, 0.35, 2.8), m.iron, 0, 0.18, 0));
  for (const [x, z] of [[1.3, 1.2], [1.3, -1.2], [-1.3, 1.2], [-1.3, -1.2]]) g.add(mesh(box(0.5, 0.6, 0.5), m.rub, x, 0.3, z)); // 받침 고임목
  g.add(mesh(box(1.6, 0.9, 1.6), m.rust, -0.6, 0.8, 0));
  g.add(mesh(cyl(0.35, 1.4, 8), m.iron, -0.4, 1.4, 0));
  // 로켓 관 묶음: 앞(+x)·위로 기운다
  const rack = new THREE.Group(); rack.position.set(-0.2, 2.1, 0); rack.rotation.z = 0.6; g.add(rack);
  rack.add(mesh(box(0.3, 1.5, 2.2), m.paint, -0.9, 0, 0)); // 뒤 묶음 틀
  rack.add(mesh(box(0.3, 1.5, 2.2), m.orange, 0.9, 0, 0));
  const tubes: Array<[number, number, number, THREE.Material]> = [[0.35, -0.7, 0.26, m.tin], [0.35, 0, 0.3, m.rust], [0.35, 0.7, 0.24, m.orange], [-0.35, -0.38, 0.28, m.rust], [-0.35, 0.38, 0.27, m.tin]];
  const fired = ph >= 0 ? Math.floor(ph * 5) : -1;
  tubes.forEach(([y, z, r, mat], i) => {
    const len = 2.6 + ((i * 3) % 4) * 0.15;
    rack.add(mesh(cyl(r, len, 10).rotateZ(-Math.PI / 2), mat, 0.2, y, z));
    rack.add(mesh(new THREE.TorusGeometry(r, 0.04, 4, 12).rotateY(Math.PI / 2), m.iron, 0.2 + len / 2, y, z));
    if (i !== fired) rack.add(mesh(new THREE.ConeGeometry(r * 0.8, 0.45, 8).rotateZ(-Math.PI / 2), m.orange, 0.3 + len / 2, y, z)); // 장전된 탄두
  });
  rack.add(lit(box(0.05, 0.2, 2.0), m.lamp, 0.75, 0.78, 0));
  // 옆에 덧댄 탄약 상자와 안테나
  g.add(mesh(box(0.8, 0.6, 0.7), m.paint, 0.9, 0.65, 1.0).rotateY(0.3));
  g.add(mesh(cyl(0.03, 1.6, 4), m.iron, -1.4, 1.6, -1.0));
  g.add(lit(new THREE.SphereGeometry(0.07, 6, 4), m.lamp, -1.4, 2.42, -1.0));
  return g;
};

/* ═════════════════════ 서리: 얼음과 강철 ═════════════════════ */
const frost = () => ({
  steel: std(0x7e8e9c, 0.45, 0.7),
  dark: std(0x2e3842, 0.6, 0.6),
  snow: std(0xe4eef6, 0.85, 0.05),
  ice: std(0xbfe8ff, 0.12, 0.05, { emissive: 0x9fd8ff, emissiveIntensity: 0.12, transparent: true, opacity: 0.85, flatShading: true }),
  deep: std(0x7fb8e8, 0.15, 0.1, { emissive: 0x5a9fe0, emissiveIntensity: 0.2, flatShading: true }),
  glow: glow(0xdff4ff, 2.6),
});
/** 얼음 가시: 아래로 늘어지는 고드름(-y) */
const icicle = (g: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, l: number) => g.add(mesh(new THREE.ConeGeometry(0.08, l, 5).rotateX(Math.PI), mat, x, y - l / 2, z));

/** 서리 첨탑(앞): 강철 육각 받침과 눈 덮인 고리, 가운데 높이 솟은 얼음 결정 다발(큰 것 하나에 작은 것 넷), 고리 테에 고드름 */
const frostSpire: Build = (ph) => {
  const m = frost(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.6, 6), m.steel, 0, 0.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.12, 6), m.snow, 0, 0.66, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.3, 1.0, 6), m.dark, 0, 1.1, 0));
  // 결정 다발
  g.add(mesh(new THREE.OctahedronGeometry(0.7, 0).scale(1, 3.4, 1), m.ice, 0, 3.4, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.35, 0).scale(1, 3.4, 1), m.deep, 0, 3.4, 0));
  const lean: Array<[number, number, number]> = [[0.9, 0.3, 1.6], [-0.9, -0.3, 1.4], [0.2, 0.95, 1.2], [-0.3, -0.95, 1.5]];
  for (const [x, z, h] of lean) { const c = mesh(new THREE.OctahedronGeometry(0.35, 0).scale(1, h * 2.2, 1), m.ice, x * 0.8, 1.6 + h * 0.6, z * 0.8); c.rotation.set(z * 0.35, 0, -x * 0.35); g.add(c); }
  // 강철 고리 테 + 고드름
  g.add(mesh(new THREE.TorusGeometry(1.15, 0.12, 6, 6).rotateX(Math.PI / 2), m.steel, 0, 2.2, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52; icicle(g, m.ice, Math.cos(a) * 1.15, 2.15, Math.sin(a) * 1.15, 0.5 + (i % 2) * 0.3); }
  // 앞쪽 발사 촉: 가로로 누운 얼음 창
  g.add(mesh(new THREE.OctahedronGeometry(0.22, 0).scale(3.2, 1, 1), m.deep, 1.45, 2.85, 0));
  g.add(lit(new THREE.OctahedronGeometry(0.18 * pulse(ph, 0.2), 0), m.glow, 0, 4.4, 0));
  // 받침 둘레 서리 덩이
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.add(mesh(new THREE.DodecahedronGeometry(0.28, 0), m.snow, Math.cos(a) * 1.9, 0.55, Math.sin(a) * 1.9)); }
  disc(g, 2.3, 0xbfe8ff);
  return g;
};

/** 우박 포대(뒤): 낮고 둥근 강철 통 위에 앞·위로 기운 넓은 사발 포구, 사발 테에 고드름과 장전된 얼음덩이, 옆에 쌓인 얼음 탄 */
const hailMortar: Build = (ph) => {
  const m = frost(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.5, 12), m.steel, 0, 0.25, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.9, 12), m.dark, 0, 0.95, 0));
  g.add(mesh(new THREE.TorusGeometry(1.5, 0.1, 6, 24).rotateX(Math.PI / 2), m.snow, 0, 1.4, 0));
  // 사발 포구: 짧고 굵은 통 + 벌어진 입
  const bowl = new THREE.Group(); bowl.position.set(0.1, 1.5, 0); bowl.rotation.z = -0.5; g.add(bowl);
  bowl.add(mesh(cyl(0.6, 1.4, 12), m.steel, 0, 0.7, 0));
  bowl.add(mesh(new THREE.CylinderGeometry(1.05, 0.65, 0.7, 14, 1, true), m.steel, 0, 1.6, 0));
  bowl.add(mesh(new THREE.TorusGeometry(1.05, 0.12, 6, 14).rotateX(Math.PI / 2), m.ice, 0, 1.95, 0));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; icicle(bowl, m.ice, Math.cos(a) * 1.05, 1.9, Math.sin(a) * 1.05, 0.35 + (i % 3) * 0.12); }
  const load = ph >= 0 && ph > 0.5 ? 0.9 : 1;
  bowl.add(mesh(new THREE.DodecahedronGeometry(0.55 * load, 0), m.deep, 0, 1.85, 0));
  bowl.add(lit(new THREE.OctahedronGeometry(0.2, 0), m.glow, 0, 2.3, 0));
  for (const s of [-1, 1]) bowl.add(mesh(box(0.5, 1.0, 0.18), m.dark, 0, 0.6, s * 0.7)); // 양옆 받침판
  // 뒤에 쌓인 얼음 탄
  for (const [x, z] of [[-1.2, 0.8], [-1.5, 0.2], [-1.2, -0.5], [-1.4, 0.5]]) g.add(mesh(new THREE.DodecahedronGeometry(0.3, 0), m.ice, x, 0.75 + (z > 0.4 && x < -1.3 ? 0.35 : 0), z));
  disc(g, 2.2, 0xbfe8ff);
  return g;
};

/* ═════════════════════ 공생: 땅에 뿌리내린 생체 시설 ═════════════════════
 * 보랏빛·분홍빛이 아니다. 이끼 초록·황토·뼈빛. 뿌리 둔덕에서 솟아 움직이지 않는다. */
const bio = () => ({
  moss: std(0x5f7d3a, 0.7, 0.05, { flatShading: true }),
  leaf: std(0x8fae4a, 0.6, 0.05),
  ochre: std(0x9a7a3c, 0.85, 0.05, { flatShading: true }),
  bark: std(0x4a3a26, 0.9, 0.05, { flatShading: true }),
  bone: std(0xe6dcc0, 0.55, 0.05),
  acid: glow(0xb6f07a, 2.2),
});
/** 뿌리 둔덕: 낮은 흙 덩이 + 사방으로 뻗어 땅에 박힌 뿌리 */
function rootMound(g: THREE.Object3D, m: ReturnType<typeof bio>, r: number, n: number): void {
  g.add(mesh(new THREE.SphereGeometry(r, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1), m.ochre, 0, 0, 0));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3, l = r * (1.05 + (i % 3) * 0.12);
    limb(g, V(Math.cos(a) * r * 0.5, r * 0.25, Math.sin(a) * r * 0.5), V(Math.cos(a + 0.25) * l, 0.05, Math.sin(a + 0.25) * l), 0.2, 0.06, m.bark, 4);
  }
}

/** 가시 촉수(앞): 뿌리 둔덕에서 굵은 촉수가 솟아 앞(+x)으로 굽어 들고, 등을 따라 뼈 가시가 줄지어 돋는다. 곁에 작은 촉수 둘 */
const thornSpine: Build = (ph) => {
  const m = bio(); const g = new THREE.Group();
  rootMound(g, m, 2.0, 7);
  const sway = ph >= 0 ? Math.sin(ph * TAU) * 0.12 : 0;
  // 큰 촉수: 마디를 이어 S 자로 들어 올린다
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(V(-0.6 + Math.sin(t * 2.6) * 1.5 + t * t * 0.8, 0.6 + t * 4.5 - t * t * 1.2, sway * t * 2)); }
  for (let i = 0; i < 6; i++) {
    const r0 = 0.75 - i * 0.1, r1 = 0.75 - (i + 1) * 0.1;
    limb(g, pts[i], pts[i + 1], Math.max(0.08, r0), Math.max(0.06, r1), i % 2 ? m.leaf : m.moss, 6);
    // 등(위·뒤쪽) 뼈 가시
    const p = pts[i].clone().lerp(pts[i + 1], 0.5), d = pts[i + 1].clone().sub(pts[i]).normalize();
    const out = V(-d.y, d.x, 0).normalize(); // 촉수 바깥쪽
    for (const s of [-1, 1]) {
      const sp = mesh(new THREE.ConeGeometry(0.13, 0.8 - i * 0.07, 5), m.bone, p.x + out.x * r0 * 0.9, p.y + out.y * r0 * 0.9, p.z + s * r0 * 0.6);
      sp.quaternion.setFromUnitVectors(V(0, 1, 0), out.clone().add(V(0, 0, s * 0.6)).normalize()); g.add(sp);
    }
  }
  // 끝: 앞으로 겨눈 큰 뼈 창
  const tip = pts[6], dir = pts[6].clone().sub(pts[5]).normalize();
  const spear = mesh(new THREE.ConeGeometry(0.25, 1.4, 6), m.bone, tip.x + dir.x * 0.65, tip.y + dir.y * 0.65, tip.z); spear.quaternion.setFromUnitVectors(V(0, 1, 0), dir); g.add(spear);
  g.add(lit(new THREE.SphereGeometry(0.13, 8, 6), m.acid, tip.x, tip.y, tip.z + 0.2));
  // 곁 촉수 둘: 짧고 가시 끝
  for (const [x, z, h] of [[-1.1, 1.0, 1.6], [-0.9, -1.1, 1.3]]) {
    limb(g, V(x, 0.3, z), V(x - 0.2, h, z * 1.15), 0.25, 0.1, m.moss, 4);
    g.add(mesh(new THREE.ConeGeometry(0.1, 0.5, 5), m.bone, x - 0.22, h + 0.25, z * 1.15));
  }
  // 둔덕의 산성 고름 방울
  for (let i = 0; i < 4; i++) { const a = i * 1.7; g.add(lit(new THREE.SphereGeometry(0.1, 6, 4), m.acid, Math.cos(a) * 1.2, 0.45, Math.sin(a) * 1.2)); }
  return g;
};

/** 포자 포대(뒤): 뿌리 둔덕 위에 부풀었다 오그라드는 큰 포자 주머니, 꼭대기 뼈 고리 숨구멍에서 초록 포자가 새고, 곁에 작은 주머니 셋 */
const sporePod: Build = (ph) => {
  const m = bio(); const g = new THREE.Group();
  rootMound(g, m, 2.0, 6);
  const k = pulse(ph, 0.07);
  // 큰 주머니: 아래 좁고 위 불룩, 세로 힘줄
  g.add(mesh(new THREE.SphereGeometry(1.35, 16, 12).scale(k, 1.15 / k, k), m.moss, -0.1, 2.0, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    limb(g, V(Math.cos(a) * 0.5 - 0.1, 0.5, Math.sin(a) * 0.5), V(Math.cos(a) * 1.3 * k - 0.1, 2.0, Math.sin(a) * 1.3 * k), 0.1, 0.08, m.ochre, 4);
  }
  // 앞으로 기운 숨구멍(포구): 뼈 고리 + 산성 빛
  const vent = new THREE.Group(); vent.position.set(0.25, 3.35, 0); vent.rotation.z = -0.45; g.add(vent);
  vent.add(mesh(cone(0.65, 0.45, 0.6, 10), m.leaf, 0, 0, 0));
  vent.add(mesh(new THREE.TorusGeometry(0.5, 0.12, 6, 10).rotateX(Math.PI / 2), m.bone, 0, 0.3, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; vent.add(mesh(new THREE.ConeGeometry(0.07, 0.35, 4), m.bone, Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55)); }
  vent.add(lit(new THREE.CircleGeometry(0.38, 12).rotateX(-Math.PI / 2), m.acid, 0, 0.32, 0));
  // 새어 나오는 포자 알갱이
  const t = P(ph);
  for (let i = 0; i < 4; i++) { const s = (t + i / 4) % 1; g.add(lit(new THREE.SphereGeometry(0.1 * (1 - s * 0.5), 6, 4), m.acid, 0.5 + s * 0.8, 3.8 + s * 0.9, Math.sin(i * 2.1) * 0.3)); }
  // 몸통 반점
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, y = 1.6 + (i % 3) * 0.4; g.add(lit(new THREE.SphereGeometry(0.11, 6, 4), m.acid, Math.cos(a) * 1.28 - 0.1, y, Math.sin(a) * 1.28)); }
  // 곁 주머니 셋
  for (const [x, z, s] of [[-1.3, 1.1, 0.5], [-1.4, -0.9, 0.42], [0.9, -1.3, 0.36]]) {
    g.add(mesh(new THREE.SphereGeometry(s, 10, 8).scale(1, 1.2, 1), m.ochre, x, s * 1.1, z));
    g.add(mesh(new THREE.TorusGeometry(s * 0.35, 0.05, 4, 8).rotateX(Math.PI / 2), m.bone, x, s * 2.2, z));
  }
  return g;
};

/* ═════════════════════ 위상: 접힌 공간 ═════════════════════ */

/** 위상 굴절탑(앞): 검은 육각 받침 위에 썰려 어긋난 굵은 기둥, 꼭대기에서 앞(+x)을 보는 관문 고리가 빛을 굴절시키고, 떠 있는 판 넷이 둘레를 돈다 */
const phasePrism: Build = (ph) => {
  const m = phaseMats(0x7fe9ff); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.5, 6), m.body, 0, 0.25, 0));
  g.add(lit(new THREE.TorusGeometry(1.95, 0.04, 3, 6).rotateX(Math.PI / 2), m.seam, 0, 0.51, 0));
  // 받침 위의 어긋난 둘째 단 + 틈 허공
  g.add(mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.35, 6), m.body, 0.08, 0.82, -0.06));
  g.add(lit(new THREE.CylinderGeometry(1.4, 1.4, 0.06, 6), m.hole, 0, 0.6, 0));
  phaseColumn(g, m, [[1.0, 0.85], [0.85, 0.7], [0.7, 0.45]], 1.0, 2.8, 0.1);
  const spin = P(ph) * TAU * 0.25;
  const gate = gateRing(m, 0.85, 6, spin); gate.position.set(0.2, 4.35, 0); g.add(gate);
  limb(g, V(0, 3.75, 0), V(0.2, 3.55, 0), 0.12, 0.12, m.body, 3);
  for (let i = 0; i < 4; i++) { const a = spin + (i / 4) * TAU + 0.4; phasePlate(g, m, 0.32, Math.cos(a) * 1.7, 2.2 + (i % 2) * 0.8, Math.sin(a) * 1.7, Math.sin(a) * 0.5, -Math.cos(a) * 0.5); }
  disc(g, 2.2, 0x7fe9ff, 6);
  return g;
};

/** 위상 투사기(뒤): 넓은 검은 받침판(어긋난 판 두 장) 위에 베일 굴절 포대의 세 다리 썰린 포신을 그대로 얹는다 */
const phaseLance: Build = (ph) => {
  const m = phaseMats(0x7fe9ff); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.35, 3).rotateY(Math.PI), m.body, 0.2, 0.18, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 3).rotateY(Math.PI), m.body, 0.35, 0.5, 0.12));
  g.add(lit(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 3).rotateY(Math.PI), m.hole, 0.25, 0.37, 0));
  g.add(lit(new THREE.TorusGeometry(1.6, 0.04, 3, 3).rotateX(Math.PI / 2).rotateY(Math.PI), m.seam, 0.35, 0.66, 0.12));
  const lance = velPrism(ph); lance.scale.setScalar(0.8); lance.position.set(0.1, 0.6, 0);
  // 포대 바닥 빛 원은 받침이 대신하니 뺀다
  lance.children.filter((c) => (c as THREE.Mesh).geometry?.type === 'CircleGeometry').forEach((c) => lance.remove(c));
  g.add(lance);
  return g;
};

/** 병종 id → 방어 시설 모양 */
/* ═════════════════════ 심층: 땅속에서 솟은 아가리 ═════════════════════
 * 흙빛·검은 갑각·노란 산성. 땅을 찢고 입만 내민 모양. */
const deep = () => ({
  dirt: std(0x5a4630, 0.95, 0.02, { flatShading: true }),
  shell: std(0x2a2620, 0.45, 0.15, { flatShading: true }),
  flesh: std(0x7a3a2e, 0.6, 0.05),
  fang: std(0xe8dcb0, 0.5, 0.05),
  acid: glow(0xd8e04a, 2.4),
});
/** 찢긴 흙 둔덕: 가장자리에 흙덩이가 들려 있다 */
function torn(g: THREE.Object3D, m: ReturnType<typeof deep>, r: number): void {
  g.add(mesh(new THREE.TorusGeometry(r, r * 0.28, 6, 14).rotateX(Math.PI / 2).scale(1, 0.6, 1), m.dirt, 0, 0.1, 0));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    const c = mesh(new THREE.DodecahedronGeometry(0.35 + (i % 3) * 0.1, 0), m.dirt, Math.cos(a) * r * 1.25, 0.4, Math.sin(a) * r * 1.25);
    g.add(c);
  }
}

/** 땅굴 아가리(앞): 땅에서 솟은 거대한 턱. 갑각 판 넷이 꽃잎처럼 벌어지고 안쪽에 엄니가 줄지어 있다 */
const burrowMaw: Build = (ph) => {
  const m = deep(); const g = new THREE.Group();
  torn(g, m, 1.6);
  const open = ph >= 0 ? 0.25 + Math.abs(Math.sin(ph * TAU)) * 0.25 : 0.35;
  g.add(lit(new THREE.CircleGeometry(1.2, 14).rotateX(-Math.PI / 2), m.acid, 0, 0.15, 0));
  g.add(mesh(cyl(1.0, 1.4, 12), m.flesh, 0, 0.7, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const petal = new THREE.Group(); petal.position.set(Math.cos(a) * 0.9, 1.2, Math.sin(a) * 0.9);
    petal.rotation.y = -a; petal.rotation.z = -open;
    petal.add(mesh(new THREE.SphereGeometry(1, 8, 6, 0, Math.PI, 0, Math.PI / 2).scale(0.5, 2.2, 0.9).rotateZ(-Math.PI / 2).rotateZ(Math.PI / 2), m.shell, 0, 1.0, 0));
    for (let k = 0; k < 3; k++) {
      const f = mesh(new THREE.ConeGeometry(0.12, 0.7, 5), m.fang, -0.25, 0.6 + k * 0.6, (k - 1) * 0.35);
      f.rotation.z = Math.PI / 2; petal.add(f);
    }
    g.add(petal);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3; g.add(lit(new THREE.SphereGeometry(0.09, 6, 4), m.acid, Math.cos(a) * 0.5, 1.5, Math.sin(a) * 0.5)); }
  return g;
};

/** 산성 분출구(뒤): 갑각 굴뚝 셋이 엉겨 솟고, 가장 큰 굴뚝이 앞으로 기울어 노란 산을 뿜는다 */
const acidGeyser: Build = (ph) => {
  const m = deep(); const g = new THREE.Group();
  torn(g, m, 1.5);
  const k = pulse(ph, 0.08);
  for (const [x, z, h, r, tilt] of [[0, 0, 3.2, 0.75, -0.35], [-0.9, 0.8, 2.0, 0.45, 0.2], [-0.7, -0.9, 1.6, 0.4, 0.15]]) {
    const c = new THREE.Group(); c.position.set(x, 0.25, z); c.rotation.z = tilt; g.add(c);
    c.add(mesh(cone(r * 1.3 * k, r * 0.8, h, 9), m.shell, 0, h / 2, 0));
    for (let i = 0; i < 3; i++) c.add(mesh(new THREE.TorusGeometry(r * (1.1 - i * 0.12), 0.08, 4, 10).rotateX(Math.PI / 2), m.flesh, 0, h * (0.3 + i * 0.25), 0));
    c.add(lit(new THREE.CircleGeometry(r * 0.7, 10).rotateX(-Math.PI / 2), m.acid, 0, h + 0.01, 0));
  }
  const t = P(ph);
  for (let i = 0; i < 4; i++) { const s = (t + i / 4) % 1; g.add(lit(new THREE.SphereGeometry(0.16 * (1 - s * 0.5), 6, 4), m.acid, 1.1 + s * 1.2, 3.1 + s * 0.6 - s * s * 0.8, Math.sin(i * 2.3) * 0.25)); }
  return g;
};

/* ═════════════════════ 천인: 흰 도자기와 금테, 떠 있는 후광 ═════════════════════
 * 엑스마키나와 같은 재질: 반사를 줄이고 스스로 은은히 빛나는 흰 도자기라 어두운 전장에서도 희다. */
const celestial = () => ({
  cer: std(0xf4f2ee, 0.34, 0.05, { emissive: 0xfff6e6, emissiveIntensity: 0.16 }),
  cer2: std(0xdadde4, 0.36, 0.08, { emissive: 0xe8eef8, emissiveIntensity: 0.1 }),
  gold: std(0xe8c271, 0.3, 0.6, { emissive: 0x6a4a12, emissiveIntensity: 0.35 }),
  light: glow(0xcfe4ff, 3),
  soft: glow(0x9fc8ff, 1.8),
  crystal: glow(0x6fb0ff, 1.3),   // 푸른 흰빛 결정
  veil: std(0xcfe4ff, 0.3, 0, { emissive: 0x9fc8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
});

/** 심판의 첨탑(앞): 육각 흰 받침에서 가늘게 솟는 도자기 기둥, 금띠 셋, 꼭대기 위에 떠서 도는 가는 금빛 후광과 푸른 흰빛 결정 창끝 */
const judgmentSpire: Build = (ph) => {
  const m = celestial(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.6, 1.85, 0.45, 6), m.cer, 0, 0.22, 0));
  g.add(mesh(new THREE.TorusGeometry(1.62, 0.05, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), m.gold, 0, 0.46, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.35, 6), m.cer2, 0, 0.62, 0));
  // 기둥 밑동을 받치는 날개 판 여섯
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6, fin = mesh(box(0.7, 1.3, 0.08), m.cer, Math.cos(a) * 0.55, 1.35, Math.sin(a) * 0.55);
    fin.rotation.y = -a; g.add(fin);
    g.add(mesh(box(0.04, 1.3, 0.1), m.gold, Math.cos(a) * 0.9, 1.35, Math.sin(a) * 0.9).rotateY(-a));
  }
  // 가는 기둥 + 금띠
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.4, 3.4, 8), m.cer, 0, 2.5, 0));
  for (const [y, r] of [[1.6, 0.39], [2.6, 0.34], [3.6, 0.3]]) g.add(mesh(new THREE.TorusGeometry(r, 0.045, 4, 16).rotateX(Math.PI / 2), m.gold, 0, y, 0));
  // 기둥에 새긴 푸른 빛 줄
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; g.add(lit(box(0.03, 2.2, 0.03), m.soft, Math.cos(a) * 0.33, 2.6, Math.sin(a) * 0.33)); }
  // 꼭대기: 금빛 받침 깃 + 결정 창끝
  g.add(mesh(cone(0.42, 0.24, 0.3, 8), m.gold, 0, 4.3, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4, p = mesh(new THREE.ConeGeometry(0.08, 0.6, 4), m.gold, Math.cos(a) * 0.3, 4.6, Math.sin(a) * 0.3); p.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(p); }
  const k = pulse(ph, 0.1);
  g.add(lit(new THREE.OctahedronGeometry(0.32 * k, 0).scale(1, 2.4, 1), m.crystal, 0, 5.05, 0));
  g.add(lit(new THREE.SphereGeometry(0.12, 8, 6), m.light, 0, 4.5, 0));
  // 떠 있는 후광: 가는 금고리 + 안쪽 빛고리, 천천히 돈다
  const spin = P(ph) * TAU * 0.25;
  const halo = new THREE.Group(); halo.position.set(-0.15, 5.1, 0); halo.rotation.set(0, spin, 0.35); g.add(halo);
  halo.add(mesh(new THREE.TorusGeometry(0.85, 0.035, 4, 40).rotateX(Math.PI / 2), m.gold, 0, 0, 0));
  halo.add(lit(new THREE.TorusGeometry(0.78, 0.018, 3, 40).rotateX(Math.PI / 2), m.soft, 0, 0, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; halo.add(mesh(new THREE.OctahedronGeometry(0.07, 0), m.gold, Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85)); }
  disc(g, 2.1, 0x9fc8ff, 6);
  return g;
};

/** 후광 성소(뒤·오라): 낮고 둥근 흰 단에 금빛 상감, 가운데 빛 구슬, 그 위에 크게 떠서 도는 후광 둘과 단을 감싸는 옅은 푸른 흰빛 */
const haloSanctum: Build = (ph) => {
  const m = celestial(); const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.4, 24), m.cer, 0, 0.2, 0));
  g.add(mesh(new THREE.TorusGeometry(2.22, 0.05, 4, 40).rotateX(Math.PI / 2), m.gold, 0, 0.41, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.6, 1.75, 0.3, 24), m.cer2, 0, 0.55, 0));
  g.add(mesh(new THREE.TorusGeometry(1.62, 0.04, 4, 36).rotateX(Math.PI / 2), m.gold, 0, 0.71, 0));
  // 단 윗면의 금빛 상감: 바퀴살 여덟과 안쪽 고리
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.add(mesh(box(1.0, 0.02, 0.06), m.gold, Math.cos(a) * 1.05, 0.71, Math.sin(a) * 1.05).rotateY(-a)); }
  g.add(mesh(new THREE.TorusGeometry(0.62, 0.04, 4, 24).rotateX(Math.PI / 2), m.gold, 0, 0.72, 0));
  // 둘레의 작은 기둥 넷 (금 머리 + 빛 점)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4, x = Math.cos(a) * 1.85, z = Math.sin(a) * 1.85;
    g.add(mesh(cyl(0.12, 1.2, 8), m.cer, x, 1.0, z));
    g.add(mesh(cone(0.18, 0.1, 0.16, 8), m.gold, x, 1.66, z));
    g.add(lit(new THREE.SphereGeometry(0.08, 8, 6), m.light, x, 1.82, z));
  }
  // 가운데 받침과 빛 구슬
  g.add(mesh(cone(0.55, 0.35, 0.9, 12), m.cer, 0, 1.15, 0));
  g.add(mesh(new THREE.TorusGeometry(0.4, 0.04, 4, 16).rotateX(Math.PI / 2), m.gold, 0, 1.6, 0));
  g.add(lit(new THREE.SphereGeometry(0.34 * pulse(ph, 0.12), 16, 12), m.crystal, 0, 1.95, 0));
  // 크게 떠 있는 후광: 금고리 + 빛고리, 그 안에 엇갈려 도는 작은 고리
  const spin = P(ph) * TAU * 0.2;
  const big = new THREE.Group(); big.position.set(0, 2.75, 0); big.rotation.set(0.12, spin, 0); g.add(big);
  big.add(mesh(new THREE.TorusGeometry(1.55, 0.06, 4, 48).rotateX(Math.PI / 2), m.gold, 0, 0, 0));
  big.add(lit(new THREE.TorusGeometry(1.42, 0.025, 3, 48).rotateX(Math.PI / 2), m.soft, 0, 0, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; big.add(mesh(new THREE.OctahedronGeometry(0.09, 0), m.gold, Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55)); }
  const small = lit(new THREE.TorusGeometry(0.75, 0.03, 3, 32), m.light, 0, 2.2, 0);
  small.rotation.set(Math.PI / 2 - 0.45, -spin * 2, 0); g.add(small);
  // 단을 감싸는 옅은 빛과 넓게 번지는 빛 바닥 (오라)
  g.add(lit(new THREE.CylinderGeometry(2.0, 2.3, 1.1, 24, 1, true), m.veil, 0, 1.0, 0));
  disc(g, 2.7, 0xcfe4ff, 32, 0.4);
  g.add(lit(new THREE.TorusGeometry(2.6, 0.04, 3, 48).rotateX(Math.PI / 2), m.soft, 0, 0.06, 0));
  return g;
};

/** 기원마다의 재질. 기지(field/bases.ts)도 같은 색을 쓴다 */
export const ORIGIN_MATS = { solar, echo, scrap, frost, bio, deep, celestial, phase: () => phaseMats(0x5fe0d0), bellGeo };

export const DEFENSE_MODELS: Record<string, Build> = {
  df_solarFocus: solarFocus,
  df_beacon: beacon,
  df_resonator: resonator,
  df_echoBattery: echoBattery,
  df_scrapBulwark: scrapBulwark,
  df_junkRack: junkRack,
  df_frostSpire: frostSpire,
  df_hailMortar: hailMortar,
  df_thornSpine: thornSpine,
  df_sporePod: sporePod,
  df_phasePrism: phasePrism,
  df_phaseLance: phaseLance,
  df_burrowMaw: burrowMaw,
  df_acidGeyser: acidGeyser,
  df_judgmentSpire: judgmentSpire,
  df_haloSanctum: haloSanctum,
  df_boltPillar: boltPillar,
  df_mastTower: mastTower,
  df_tideJar: tideJar, df_springBowl: springBowl,
  df_standStone: standStone,
  df_oldAltar: oldAltar,
};
