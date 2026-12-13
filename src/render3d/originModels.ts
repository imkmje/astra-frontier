/**
 * 기원별 전용 모델 (3.29.0).
 * 위상·항성·잔향·고철 사령관의 병력은 '사람 모양 보병 / 차량 / 두 다리 기갑' 틀을 벗어나
 * 기원 고유의 생김새를 갖는다. 능력치·역할은 그대로, 모양만 바꾼다.
 *  - 위상: 접힌 공간 — 썰려 어긋난 검은 면, 틈으로 비치는 별빛 허공, 관문 고리 (4.72, 예전엔 결정 구조체)
 *  - 항성: 빛으로 된 존재 — 작은 태양 구슬, 빛 돛배, 고리를 두른 거대한 구체
 *  - 잔향: 메아리의 유령 — 불꽃 같은 넋, 거대한 소리굽쇠, 거꾸로 매달린 종
 *  - 고철: 주워 모은 잡동사니 — 게처럼 기는 고물 로봇, 고물 더미 수레, 고철 거인
 * 앞쪽은 +x. 같은 모델을 여러 동작 위상(ph)으로 구워 걷기·떠다니기를 흉내 낸다.
 * 재질은 userData.kit 표시를 달아 아군 공통 보정(푸른 강철)을 받지 않는다.
 */
import * as THREE from 'three';
import type * as M from '../mockup/models';
import type { KitId } from './originKits';

const tag = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (color: number, rough: number, metal: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  tag(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
/** 바닥에 비치는 빛: 번지지 않게 약하게 */
const floorMat = (hex: number) => tag(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.35, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }));
const glow = (hex: number, k = 2.8) => tag(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = shadow; return o;
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);
const TAU = Math.PI * 2;
/** 떠다니는 높낮이 (동작 위상 → -1..1) */
const bob = (ph: number) => (ph >= 0 ? Math.sin(ph * TAU) : 0);

export type OriginModelKind = 'soldier' | 'apc' | 'tank' | 'walker';
type Built = { group: THREE.Group } | { vehicle: M.Vehicle };

/* ═════════════════════ 위상: 접힌 공간 (4.72) ═════════════════════
 * 결정·보석이 아니다. 무광 검은 면이 썰려 어긋나 있고, 틈으로 별빛 허공과 솔기 빛이 샌다.
 * 반투명한 윤곽 한 겹이 옆으로 비껴 겹친다. 베일 병력은 '관문 고리'를 지닌다. */
export const phaseMats = (accent: number) => ({
  // 4.73.1 눈 지도에서 청록빛으로 들뜨던 것: 몸은 더 검게, 주변 빛 반사를 줄인다
  body: std(0x10131b, 0.9, 0.15, { flatShading: true, envMapIntensity: 0.35 }),
  seam: glow(accent, 1.4),
  hole: std(0x03050c, 1, 0, { emissive: 0x15265a, emissiveIntensity: 1.1, side: THREE.DoubleSide }),
  star: glow(0xeafcff, 2.2),
  echo: std(0x16404c, 0.6, 0, { emissive: accent, emissiveIntensity: 0.1, transparent: true, opacity: 0.12, depthWrite: false }),
});
type PM = ReturnType<typeof phaseMats>;
/** 썰린 육각 기둥: 아래→위 반지름 rs[i] 조각들, 사이 틈에 허공·솔기·별 */
export function phaseColumn(g: THREE.Object3D, m: PM, rs: Array<[number, number]>, y0: number, H: number, shift: number, echo = true): void {
  const n = rs.length, gap = H * 0.07, h = (H - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const [rb, rt] = rs[i], cy = y0 + h / 2 + i * (h + gap), dz = (i % 2 ? 1 : -1) * shift, dx = ((i * 5) % 3 - 1) * shift * 0.6;
    g.add(mesh(new THREE.CylinderGeometry(rt, rb, h, 6), m.body, dx, cy, dz));
    if (echo) g.add(mesh(new THREE.CylinderGeometry(rt * 1.06, rb * 1.06, h * 1.04, 6), m.echo, dx, cy, dz + shift * 3 + 0.05 + rb * 0.12, false));
    if (i < n - 1) {
      const r = Math.max(rt, rs[i + 1][0]), gy = cy + h / 2 + gap / 2;
      g.add(mesh(cyl(r * 0.72, gap * 1.3, 6), m.hole, 0, gy, 0, false));
      g.add(mesh(new THREE.TorusGeometry(r * 0.8, Math.max(0.015, r * 0.045), 3, 6).rotateX(Math.PI / 2), m.seam, dx, gy - gap * 0.35, dz, false));
      for (let k = 0; k < 3; k++) { const a = i * 1.3 + k * 2.4; g.add(mesh(new THREE.OctahedronGeometry(0.03 + r * 0.02, 0), m.star, Math.cos(a) * r * 0.74, gy, Math.sin(a) * r * 0.74, false)); }
    }
  }
}
/** 관문 고리: 검은 고리 조각 + 안쪽 솔기 + 허공 막과 별. 기본은 +x 를 바라본다 */
export function gateRing(m: PM, R: number, segs = 6, spin = 0): THREE.Group {
  const o = new THREE.Group(); const f = new THREE.Group(); f.rotation.y = Math.PI / 2; o.add(f);
  for (let i = 0; i < segs; i++) {
    const s = mesh(new THREE.TorusGeometry(R, R * 0.16, 4, 4, (TAU / segs) * 0.8), m.body); s.rotation.z = spin + (i / segs) * TAU; s.position.z = (i % 2 ? 1 : -1) * R * 0.04; f.add(s);
  }
  f.add(mesh(new THREE.TorusGeometry(R, R * 0.045, 3, 36), m.seam, 0, 0, 0, false));
  f.add(mesh(new THREE.CircleGeometry(R * 0.82, 24), m.hole, 0, 0, 0, false));
  for (let i = 0; i < 6; i++) { const a = i * 2.3, r = R * (0.15 + (i % 3) * 0.22); f.add(mesh(new THREE.OctahedronGeometry(R * 0.05, 0), m.star, Math.cos(a) * r, Math.sin(a) * r, (i % 2 ? 1 : -1) * 0.02, false)); }
  return o;
}
/** 떠 있는 얇은 판 */
export function phasePlate(g: THREE.Object3D, m: PM, r: number, x: number, y: number, z: number, rx = 0, rz = 0): void {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o);
  o.add(mesh(cyl(r, r * 0.18, 6), m.body));
  o.add(mesh(new THREE.TorusGeometry(r, Math.max(0.012, r * 0.06), 3, 6).rotateX(Math.PI / 2), m.seam, 0, 0, 0, false));
}

/** 보병 → 관문 파수꾼: 썰린 방추 몸 + 등 뒤에 선 작은 관문 고리 + 앞으로 내민 얇은 단면 창 + 둘레를 도는 판 둘 */
function phaseSoldier(ph: number, accent: number): THREE.Group {
  const m = phaseMats(accent);
  const g = new THREE.Group();
  const y = 1.25 + bob(ph) * 0.12;
  phaseColumn(g, m, [[0.08, 0.36], [0.36, 0.36], [0.36, 0.08]], y - 0.8, 1.6, 0.05);
  const gate = gateRing(m, 0.42, 6, (ph >= 0 ? ph : 0) * TAU * 0.25); gate.position.set(-0.42, y + 0.25, 0); g.add(gate);
  // 창: 검은 얇은 삼각 단면 + 빛나는 날
  const sh = new THREE.Shape([new THREE.Vector2(0, -0.09), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 0.09)]);
  const spear = new THREE.Group(); spear.position.set(0.25, y - 0.05, 0.22); spear.rotation.z = -0.1; g.add(spear);
  spear.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015), m.body));
  spear.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).scale(1.08, 1.3, 1).translate(-0.05, 0, 0), m.seam, 0, 0, 0, false));
  const spin = (ph >= 0 ? ph : 0) * TAU;
  for (let i = 0; i < 2; i++) { const a = spin + i * Math.PI; phasePlate(g, m, 0.13, Math.cos(a) * 0.6, y + 0.15 * Math.sin(a * 2), Math.sin(a) * 0.6, 0.5, 0.3); }
  g.add(mesh(new THREE.CircleGeometry(0.4, 12).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.04, 0, false));
  return g;
}

/** 차량 → 접힌 판 활주기: 가오리 모양 검은 판 세 겹이 어긋나 쌓이고, 겹 사이로 솔기가 샌다. 등에 관문 고리 포탑 */
function phaseSkimmer(accent: number): M.Vehicle {
  const m = phaseMats(accent);
  const root = new THREE.Group();
  const sh = new THREE.Shape([[4.4, 0], [0.6, 2.6], [-3.4, 1.4], [-2.6, 0], [-3.4, -1.4], [0.6, -2.6]].map(([x, z]) => new THREE.Vector2(x, z)));
  const layer = (d: number, k: number) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(k, 1, k);
  const L: Array<[number, number, number]> = [[0.45, 1, 0], [0.4, 0.8, 0.28], [0.35, 0.58, -0.22]]; // 두께·크기·옆 어긋남
  let yy = 0.45;
  L.forEach(([d, k, dz], i) => {
    root.add(mesh(layer(d, k), m.body, -0.3 * i, yy, dz));
    if (i < L.length - 1) { const [, k2, dz2] = L[i + 1]; root.add(mesh(layer(0.06, k2 * 1.05), m.seam, -0.3 * (i + 1) - 0.05, yy + d + 0.02, dz2, false)); }
    yy += d + 0.1;
  });
  root.add(mesh(layer(0.5, 1.04), m.echo, 0.1, 0.42, 0.55, false)); // 비껴 겹친 윤곽
  root.add(mesh(new THREE.CircleGeometry(1.6, 6).rotateX(Math.PI / 2), m.seam, 0, 0.4, 0, false));
  const turret = new THREE.Group(); turret.position.set(0.4, 2.3, 0); root.add(turret);
  turret.add(gateRing(m, 0.75, 6));
  const gun = new THREE.Group(); gun.position.set(0.3, 0, 0); turret.add(gun);
  for (const s of [-1, 1]) gun.add(mesh(box(2.6, 0.5, 0.08), m.body, 1.3, 0, s * 0.18));
  gun.add(mesh(box(2.5, 0.05, 0.2), m.seam, 1.3, 0, 0, false));
  const tip = new THREE.Object3D(); tip.position.set(2.6, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], hover: 0.9, weapon: 'rail' };
}

/** 보행기갑 → 관문 첨탑: 떠 있는 썰린 검은 탑 + 허리를 도는 큰 관문 고리 + 둘레에 뜬 판 여섯 + 꼭대기 관문 포 */
function phaseSpire(ph: number, accent: number): M.Vehicle {
  const m = phaseMats(accent);
  const root = new THREE.Group();
  const y = 1.6 + bob(ph) * 0.25;
  phaseColumn(root, m, [[0.3, 1.2], [1.35, 1.35], [1.25, 1.0], [0.95, 0.6]], y + 0.2, 4.6, 0.12);
  const spin = (ph >= 0 ? ph : 0) * TAU * 0.5;
  const belt = new THREE.Group(); belt.position.y = y + 2.4; belt.rotation.y = spin * 0.5; root.add(belt);
  for (let i = 0; i < 6; i++) {
    const s = mesh(new THREE.TorusGeometry(2.9, 0.2, 4, 4, (TAU / 6) * 0.8).rotateX(Math.PI / 2), m.body); s.rotation.y = (i / 6) * TAU; s.position.y = (i % 2 ? 1 : -1) * 0.08; belt.add(s);
  }
  belt.add(mesh(new THREE.TorusGeometry(2.9, 0.07, 3, 48).rotateX(Math.PI / 2), m.seam, 0, 0, 0, false));
  for (let i = 0; i < 6; i++) { const a = spin + (i / 6) * TAU + 0.5; phasePlate(root, m, 0.4, Math.cos(a) * 3.6, y + 1.8 + (i % 2) * 0.7, Math.sin(a) * 3.6, Math.sin(a) * 0.5, -Math.cos(a) * 0.5); }
  root.add(mesh(new THREE.ConeGeometry(0.5, 1.2, 6).rotateX(Math.PI), m.seam, 0, y - 0.2, 0, false)); // 아래 빛 꼬리
  root.add(mesh(new THREE.CircleGeometry(2.2, 6).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.05, 0, false));
  const turret = new THREE.Group(); turret.position.y = y + 5.4; root.add(turret);
  turret.add(gateRing(m, 0.9, 6, spin));
  const gun = new THREE.Group(); gun.position.set(0.4, 0, 0); turret.add(gun);
  for (const s of [-1, 1]) { gun.add(mesh(box(2.6, 0.55, 0.1), m.body, 1.4, 0, s * 0.45)); gun.add(mesh(box(2.5, 0.06, 0.04), m.seam, 1.4, 0.3, s * 0.45, false)); }
  const tip = new THREE.Object3D(); tip.position.set(2.8, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'rail' };
}

/* ═════════════════════ 항성: 빛의 존재 ═════════════════════ */
const solarMats = (accent: number) => ({
  gold: std(0xe2b65a, 0.22, 1, { emissive: 0x6a4410, emissiveIntensity: 0.5 }),
  ivory: std(0xf3ead2, 0.3, 0.35),
  sun: glow(0xffd36a, 1.6),   // 3.42: 1.9 → 1.6 (여럿 모이면 빛 덩어리로 뭉개지던 것)
  accent: glow(accent, 2.6),
  sail: std(0xfff2c8, 0.4, 0.1, { emissive: 0xffc860, emissiveIntensity: 0.7, side: THREE.DoubleSide }),
});

/** 보병 → 태양 구슬: 이글거리는 빛 구슬 + 사방 빛살 + 금빛 고리 */
function solarSoldier(ph: number, accent: number): THREE.Group {
  const m = solarMats(accent);
  const g = new THREE.Group();
  const y = 1.3 + bob(ph) * 0.15;
  // 3.42: 빛 구슬을 작게(0.42 → 0.27) 하고 금빛 혼천의 고리 안에 둔다 → 여럿 모여도 한 기씩 구분된다
  g.add(mesh(new THREE.SphereGeometry(0.27, 16, 12), m.sun, 0, y, 0, false));
  const ring2 = mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 24), m.gold, 0, y, 0); ring2.rotation.set(0.4, 0, Math.PI / 2 - 0.3); g.add(ring2);
  const spin = (ph >= 0 ? ph : 0) * TAU * 0.25;
  for (let i = 0; i < 8; i++) {
    const a = spin + (i / 8) * TAU;
    const r = mesh(new THREE.ConeGeometry(0.07, 0.42, 4), m.gold, Math.cos(a) * 0.6, y, Math.sin(a) * 0.6);
    r.rotation.set(0, -a, -Math.PI / 2); g.add(r);
  }
  const ring = mesh(new THREE.TorusGeometry(0.6, 0.035, 6, 28), m.gold, 0, y, 0); ring.rotation.set(Math.PI / 2 - 0.5, 0, 0.3); g.add(ring);
  g.add(mesh(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.04, 0, false));
  return g;
}

/** 차량 → 빛 돛배: 상아색 얇은 배 + 커다란 세모 빛 돛 두 장 */
function solarSkiff(accent: number): M.Vehicle {
  const m = solarMats(accent);
  const root = new THREE.Group();
  const hull = new THREE.Shape([[4.2, 0], [1.5, 1.3], [-3.2, 1.0], [-3.6, 0], [-3.2, -1.0], [1.5, -1.3]].map(([x, z]) => new THREE.Vector2(x, z)));
  const hg = new THREE.ExtrudeGeometry(hull, { depth: 0.6, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 2 });
  hg.rotateX(-Math.PI / 2);
  root.add(mesh(hg, m.ivory, 0, 0.7, 0));
  root.add(mesh(box(6.2, 0.1, 0.12), m.gold, 0.2, 1.45, 1.05)); root.add(mesh(box(6.2, 0.1, 0.12), m.gold, 0.2, 1.45, -1.05));
  for (const s of [-1, 1]) {
    // 돛: 비스듬히 옆으로 펼친 세모꼴
    const sail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(1.6, 0, 0), new THREE.Vector3(-2.4, 0, 0), new THREE.Vector3(-1.6, 3.6, 0)]);
    sail.computeVertexNormals();
    const o = mesh(sail, m.sail, 0, 1.5, s * 0.5); o.rotation.x = s * -0.55; root.add(o);
    const mast = mesh(cyl(0.06, 3.7, 6), m.gold, -1.6, 3.3, s * 1.3); mast.rotation.x = s * -0.55; root.add(mast);
  }
  root.add(mesh(new THREE.CircleGeometry(1.5, 16).rotateX(Math.PI / 2), m.sun, 0, 0.35, 0, false));
  const turret = new THREE.Group(); turret.position.set(1.4, 1.6, 0); root.add(turret);
  turret.add(mesh(new THREE.SphereGeometry(0.45, 14, 10), m.sun, 0, 0.2, 0, false));
  const gun = new THREE.Group(); gun.position.set(0.3, 0.2, 0); turret.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.8, 8).rotateZ(-Math.PI / 2), m.gold, 0.9, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(1.9, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], hover: 1.0, weapon: 'plasma' };
}

/** 보행기갑 → 항성 구체: 떠 있는 금빛 구체 + 엇갈려 도는 고리 둘 + 앞을 노려보는 빛 렌즈 */
function solarOrb(ph: number, accent: number): M.Vehicle {
  const m = solarMats(accent);
  const root = new THREE.Group();
  const y = 3.6 + bob(ph) * 0.3;
  root.add(mesh(new THREE.SphereGeometry(2.2, 24, 16), m.ivory, 0, y, 0));
  root.add(mesh(new THREE.SphereGeometry(2.24, 24, 16, 0, TAU, Math.PI * 0.42, Math.PI * 0.16), m.gold, 0, y, 0)); // 허리띠
  const spin = (ph >= 0 ? ph : 0) * TAU * 0.5;
  for (const [k, tilt] of [[0, 0.5], [1, -0.7]] as const) {
    const r = mesh(new THREE.TorusGeometry(3.1 + k * 0.4, 0.09, 6, 40), k ? m.accent : m.gold, 0, y, 0, false);
    r.rotation.set(Math.PI / 2 + tilt, spin * (k ? -1 : 1), 0); root.add(r);
  }
  root.add(mesh(new THREE.ConeGeometry(0.9, 1.8, 12).rotateX(Math.PI), m.sun, 0, y - 2.6, 0, false));
  root.add(mesh(new THREE.CircleGeometry(2.4, 18).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.05, 0, false));
  const turret = new THREE.Group(); turret.position.y = y; root.add(turret);
  const gun = new THREE.Group(); gun.position.set(1.9, 0.2, 0); turret.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 18).rotateZ(-Math.PI / 2), m.gold, 0.1, 0, 0));
  gun.add(mesh(new THREE.CircleGeometry(0.75, 18).rotateY(Math.PI / 2), m.sun, 0.37, 0, 0, false));
  const tip = new THREE.Object3D(); tip.position.set(0.6, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'plasma' };
}

/* ═════════════════════ 잔향: 메아리의 유령 ═════════════════════ */
const echoMats = (accent: number) => ({
  ghost: std(0x8b7fd0, 0.3, 0.2, { emissive: accent, emissiveIntensity: 0.35, flatShading: true }),
  dusk: std(0x3a3456, 0.35, 0.8),
  bright: glow(accent, 3.2),
  pale: glow(0xe8dcff, 1.6),
});

/** 보병 → 넋불: 위로 타오르는 물방울 꼴 넋 + 뒤로 흩어지는 꼬리 + 두 눈 */
function echoWisp(ph: number, accent: number): THREE.Group {
  const m = echoMats(accent);
  const g = new THREE.Group();
  const y = 1.2 + bob(ph) * 0.14;
  const lean = ph >= 0 ? Math.sin(ph * TAU * 2) * 0.08 : 0;
  const body = new THREE.Group(); body.position.y = y; body.rotation.z = 0.25 + lean; g.add(body);
  body.add(mesh(new THREE.SphereGeometry(0.38, 12, 10).scale(1, 1.1, 1), m.ghost, 0, 0, 0));
  body.add(mesh(new THREE.ConeGeometry(0.34, 1.0, 10), m.ghost, 0, 0.62, 0));
  for (let i = 0; i < 3; i++) body.add(mesh(new THREE.SphereGeometry(0.16 - i * 0.04, 8, 6), m.pale, -0.45 - i * 0.32, -0.15 - i * 0.12, (i - 1) * 0.12, false));
  for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), m.bright, 0.33, 0.08, s * 0.12, false));
  g.add(mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 24).rotateX(Math.PI / 2), m.bright, 0, 0.06, 0, false));
  return g;
}

/** 궤도 차량(공명체 등) → 거대한 소리굽쇠: 낮은 썰매 위에 선 두 갈래 굽쇠 + 울림 고리 */
function echoFork(accent: number): M.Vehicle {
  const m = echoMats(accent);
  const root = new THREE.Group();
  const sled = new THREE.Shape([[4.2, 0.4], [3.6, 1.8], [-3.8, 1.8], [-4.2, 0], [-3.8, -1.8], [3.6, -1.8], [4.2, -0.4]].map(([x, z]) => new THREE.Vector2(x, z)));
  const sg = new THREE.ExtrudeGeometry(sled, { depth: 0.6, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 1 });
  sg.rotateX(-Math.PI / 2);
  root.add(mesh(sg, m.dusk, 0, 0.35, 0));
  root.add(mesh(box(7.4, 0.06, 0.1), m.bright, 0, 0.75, 1.95, false)); root.add(mesh(box(7.4, 0.06, 0.1), m.bright, 0, 0.75, -1.95, false));
  // 굽쇠: 자루 + U자 두 갈래
  root.add(mesh(cyl(0.3, 1.6, 10), m.dusk, -0.8, 1.9, 0));
  root.add(mesh(new THREE.TorusGeometry(0.9, 0.22, 8, 16, Math.PI).rotateZ(Math.PI), m.ghost, -0.8, 3.0, 0));
  for (const s of [-1, 1]) root.add(mesh(box(0.44, 3.0, 0.44), m.ghost, -0.8 + s * 0.9, 4.5, 0));
  for (let i = 0; i < 3; i++) {
    const r = mesh(new THREE.TorusGeometry(1.4 + i * 0.5, 0.05, 6, 32), m.bright, -0.8, 4.4, 0, false);
    r.rotation.y = Math.PI / 2; r.scale.set(1, 1, 1); root.add(r);
  }
  const turret = new THREE.Group(); turret.position.set(1.8, 1.0, 0); root.add(turret);
  turret.add(mesh(new THREE.SphereGeometry(0.7, 12, 8), m.dusk, 0, 0.3, 0));
  const gun = new THREE.Group(); gun.position.set(0.4, 0.4, 0); turret.add(gun);
  gun.add(mesh(new THREE.ConeGeometry(0.6, 1.6, 12, 1, true).rotateZ(-Math.PI / 2), m.ghost, 1.0, 0, 0)); // 나팔
  const tip = new THREE.Object3D(); tip.position.set(1.8, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'gauss' };
}

/** 바퀴·부양 차량 → 메아리 그림자: 바닥을 스치는 낮은 보랏빛 망토 + 앞의 나팔 */
function echoShade(accent: number): M.Vehicle {
  const m = echoMats(accent);
  const root = new THREE.Group();
  root.add(mesh(new THREE.ConeGeometry(2.4, 2.4, 10, 1, true).rotateZ(Math.PI / 2).scale(1.6, 1, 1), m.ghost, -0.6, 1.2, 0));
  root.add(mesh(new THREE.SphereGeometry(1.1, 12, 10), m.dusk, 1.4, 1.4, 0));
  for (let i = 0; i < 4; i++) root.add(mesh(new THREE.SphereGeometry(0.3 - i * 0.05, 8, 6), m.pale, -3.6 - i * 0.6, 1.2 + (i % 2) * 0.3, (i - 1.5) * 0.4, false));
  root.add(mesh(new THREE.CircleGeometry(2, 14).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.05, 0, false));
  const turret = new THREE.Group(); turret.position.set(1.4, 1.6, 0); root.add(turret);
  const gun = new THREE.Group(); gun.position.set(0.6, 0, 0); turret.add(gun);
  gun.add(mesh(new THREE.ConeGeometry(0.5, 1.4, 12, 1, true).rotateZ(-Math.PI / 2), m.ghost, 0.8, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(1.5, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], hover: 0.6, weapon: 'gauss' };
}

/** 보행기갑 → 거꾸로 뜬 종: 커다란 종 몸통 + 아래로 늘어진 넋 줄기 + 머리 위 울림 고리 */
function echoBell(ph: number, accent: number): M.Vehicle {
  const m = echoMats(accent);
  const root = new THREE.Group();
  const y = 2.8 + bob(ph) * 0.25;
  const pts = [[0, 3.4], [0.9, 3.3], [1.4, 2.8], [1.6, 1.6], [2.2, 0.5], [2.8, 0]].map(([x, yy]) => new THREE.Vector2(x, yy));
  root.add(mesh(new THREE.LatheGeometry(pts, 20), m.dusk, 0, y, 0));
  root.add(mesh(new THREE.TorusGeometry(2.75, 0.12, 6, 32).rotateX(Math.PI / 2), m.bright, 0, y + 0.05, 0, false));
  const sway = ph >= 0 ? ph * TAU : 0;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const tl = mesh(new THREE.ConeGeometry(0.28, 2.4, 6).rotateX(Math.PI), m.ghost, Math.cos(a) * 1.9, y - 1.0, Math.sin(a) * 1.9);
    tl.rotation.z = Math.sin(sway + i) * 0.15; root.add(tl);
  }
  root.add(mesh(new THREE.SphereGeometry(0.6, 12, 8), m.pale, 0, y - 0.2, 0, false)); // 종 추
  for (let k = 0; k < 2; k++) {
    const r = mesh(new THREE.TorusGeometry(1.1 - k * 0.3, 0.05, 6, 28).rotateX(Math.PI / 2), m.bright, 0, y + 4.0 + k * 0.5, 0, false); root.add(r);
  }
  root.add(mesh(new THREE.CircleGeometry(2.6, 18).rotateX(-Math.PI / 2), floorMat(accent), 0, 0.05, 0, false));
  const turret = new THREE.Group(); turret.position.y = y + 3.4; root.add(turret);
  turret.add(mesh(new THREE.SphereGeometry(0.55, 12, 8), m.ghost, 0, 0.1, 0));
  const gun = new THREE.Group(); gun.position.set(0.4, 0.1, 0); turret.add(gun);
  gun.add(mesh(new THREE.ConeGeometry(0.55, 1.8, 12, 1, true).rotateZ(-Math.PI / 2), m.ghost, 1.0, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(1.9, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'gauss' };
}

/* ═════════════════════ 고철: 잡동사니 ═════════════════════ */
const scrapMats = (accent: number) => ({
  rust: std(0x8e4f26, 0.95, 0.3),
  iron: std(0x4a3a30, 0.8, 0.55),
  tin: std(0x9a958a, 0.5, 0.8),
  paint: std(0xc9a230, 0.7, 0.3),   // 벗겨진 노란 도색
  rub: std(0x1c1916, 0.95, 0),
  lamp: glow(accent, 2.6),
});

/** 보병 → 고물 게: 깡통 몸통 + 가는 다리 넷 + 큰 집게 하나 + 외눈 */
function scrapCrab(ph: number, accent: number): THREE.Group {
  const m = scrapMats(accent);
  const g = new THREE.Group();
  const w = ph >= 0 ? ph * TAU : 0;
  const y = 0.75 + (ph >= 0 ? Math.abs(Math.sin(w)) * 0.05 : 0);
  g.add(mesh(box(0.8, 0.45, 0.7), m.rust, 0, y, 0));
  g.add(mesh(box(0.5, 0.3, 0.5), m.paint, -0.1, y + 0.35, 0.05));
  g.add(mesh(cyl(0.12, 0.2, 8).rotateZ(Math.PI / 2), m.tin, 0.45, y + 0.15, -0.1));
  g.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), m.lamp, 0.56, y + 0.15, -0.1, false));
  for (const s of [-1, 1]) for (const fx of [-0.25, 0.2]) {
    const sw = ph >= 0 ? Math.sin(w + fx * 6 + (s > 0 ? 0 : Math.PI)) * 0.35 : 0;
    const leg = new THREE.Group(); leg.position.set(fx, y - 0.1, s * 0.35); leg.rotation.set(s * -0.9, sw, 0); g.add(leg);
    leg.add(mesh(box(0.06, 0.06, 0.55), m.iron, 0, 0, s * 0.27));
    const shin = mesh(box(0.05, 0.6, 0.05), m.iron, 0, -0.25, s * 0.55); shin.rotation.x = s * 0.9; leg.add(shin);
  }
  // 집게 팔 (오른쪽만 큼직하게)
  const arm = new THREE.Group(); arm.position.set(0.35, y + 0.05, 0.4); g.add(arm);
  arm.add(mesh(box(0.55, 0.1, 0.1), m.iron, 0.27, 0, 0));
  arm.add(mesh(box(0.35, 0.22, 0.08), m.tin, 0.65, 0.08, 0.03));
  arm.add(mesh(box(0.32, 0.08, 0.08), m.tin, 0.62, -0.08, 0.03));
  g.add(mesh(cyl(0.03, 0.5, 4), m.iron, -0.3, y + 0.65, -0.2));
  g.add(mesh(new THREE.SphereGeometry(0.05, 6, 4), m.lamp, -0.3, y + 0.92, -0.2, false));
  return g;
}

/** 차량 → 고물 수레: 짝짝이 바퀴 위에 쌓아 올린 고물 더미 + 기중기 팔 + 굴뚝 */
function scrapCart(accent: number): M.Vehicle {
  const m = scrapMats(accent);
  const root = new THREE.Group();
  const wheels: Array<[number, number, number]> = [[2.6, 1.6, 1.0], [-1.0, 1.7, 1.25], [2.4, -1.6, 0.8], [-1.4, -1.5, 1.1], [-3.2, 0, 0.7]];
  for (const [x, z, r] of wheels) {
    root.add(mesh(cyl(r, 0.6, 12).rotateX(Math.PI / 2), m.rub, x, r, z));
    root.add(mesh(cyl(r * 0.45, 0.65, 6).rotateX(Math.PI / 2), m.tin, x, r, z));
  }
  root.add(mesh(box(6.4, 0.5, 3.0), m.iron, -0.2, 1.4, 0));
  // 고물 더미: 엇갈려 쌓인 상자·통·판
  const pile: Array<[number, number, number, number, number, number, number, THREE.Material]> = [
    [-1.6, 2.2, 0.6, 2.0, 1.2, 1.6, 0.2, m.rust], [0.4, 2.1, -0.5, 1.6, 1.0, 1.4, -0.3, m.paint],
    [-0.6, 3.0, 0.1, 1.4, 0.9, 1.2, 0.5, m.rust], [1.8, 2.0, 0.7, 1.2, 0.8, 1.0, 0.1, m.tin],
  ];
  for (const [x, y, z, a, b, c, ry, mat] of pile) { const o = mesh(box(a, b, c), mat, x, y, z); o.rotation.set(ry * 0.3, ry, ry * 0.2); root.add(o); }
  root.add(mesh(cyl(0.45, 1.3, 10), m.rust, -2.4, 2.6, -0.9)); // 드럼통
  root.add(mesh(cyl(0.18, 1.8, 8), m.iron, -2.9, 3.4, 0.8));     // 굴뚝
  root.add(mesh(new THREE.CircleGeometry(0.16, 8).rotateX(-Math.PI / 2), m.lamp, -2.9, 4.31, 0.8, false));
  // 기중기 팔 (비스듬히 위로)
  const crane = mesh(box(3.6, 0.22, 0.22), m.paint, 0.6, 3.6, 1.0); crane.rotation.z = 0.5; root.add(crane);
  root.add(mesh(cyl(0.03, 1.2, 4), m.iron, 2.2, 3.9, 1.0));
  const turret = new THREE.Group(); turret.position.set(2.2, 2.3, -0.6); root.add(turret);
  turret.add(mesh(box(0.9, 0.6, 0.8), m.tin, 0, 0.1, 0));
  const gun = new THREE.Group(); gun.position.set(0.4, 0.15, 0); turret.add(gun);
  for (const s of [-1, 1]) gun.add(mesh(cyl(0.12, 1.8, 8).rotateZ(Math.PI / 2), m.iron, 0.9, 0, s * 0.18));
  const tip = new THREE.Object3D(); tip.position.set(1.8, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'cannon' };
}

/** 보행기갑 → 고철 거인: 구부정한 고물 몸통 + 길이가 다른 두 팔(하나는 포) + 짧은 다리 셋 */
function scrapGolem(ph: number, accent: number): M.Vehicle {
  const m = scrapMats(accent);
  const root = new THREE.Group();
  const w = ph >= 0 ? ph * TAU : 0;
  const y = 2.6 + (ph >= 0 ? Math.abs(Math.sin(w)) * 0.12 : 0);
  // 다리 셋 (앞 둘·뒤 하나): 짧고 굵은 기둥, 번갈아 들썩인다
  const legs: Array<[number, number]> = [[1.0, 1.3], [1.0, -1.3], [-1.4, 0]];
  legs.forEach(([x, z], i) => {
    const lift = ph >= 0 ? Math.max(0, Math.sin(w + i * 2.1)) * 0.35 : 0;
    root.add(mesh(box(0.8, y - 0.3, 0.8), m.iron, x, (y - 0.3) / 2 + lift, z));
    root.add(mesh(box(1.2, 0.35, 1.1), m.rub, x + 0.15, 0.17 + lift, z));
  });
  // 몸통: 앞으로 숙인 고물 덩어리
  const torso = new THREE.Group(); torso.position.y = y; torso.rotation.z = -0.25; torso.scale.setScalar(0.72); root.add(torso); // 몸통은 작게, 포는 길게 → 덩치가 다른 보행기갑과 비슷
  torso.add(mesh(box(3.6, 2.2, 3.0), m.rust, 0, 1.0, 0));
  torso.add(mesh(box(2.0, 1.2, 2.4), m.paint, -0.6, 2.4, 0.2));
  torso.add(mesh(box(1.4, 0.15, 3.3), m.tin, 0.9, 1.4, 0));
  torso.add(mesh(cyl(0.6, 1.8, 10), m.rust, -1.6, 2.0, -1.2));
  torso.add(mesh(cyl(0.22, 2.2, 8), m.iron, -1.8, 3.6, 1.0));
  torso.add(mesh(new THREE.CircleGeometry(0.2, 8).rotateX(-Math.PI / 2), m.lamp, -1.8, 4.71, 1.0, false));
  for (const s of [-1, 1]) torso.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), m.lamp, 1.85, 1.6, s * 0.5, false)); // 두 눈
  // 왼팔: 길게 늘어진 집게
  const arm = new THREE.Group(); arm.position.set(0.6, 1.4, -1.8); torso.add(arm);
  arm.add(mesh(box(0.5, 2.6, 0.5), m.iron, 0.3, -1.2, 0));
  arm.add(mesh(box(1.0, 0.6, 0.9), m.tin, 0.5, -2.6, 0));
  const turret = new THREE.Group(); turret.position.set(0.3, y + 1.2, 1.4); root.add(turret);
  turret.add(mesh(box(1.2, 1.0, 1.0), m.paint, 0, 0, 0));
  const gun = new THREE.Group(); gun.position.set(0.5, 0.1, 0); turret.add(gun);
  gun.add(mesh(cyl(0.32, 3.0, 10).rotateZ(Math.PI / 2), m.iron, 1.5, 0, 0));
  gun.add(mesh(cyl(0.42, 0.5, 10).rotateZ(Math.PI / 2), m.rust, 2.9, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(3.2, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'cannon' };
}

/* ═════════════════════ 고르기 ═════════════════════ */

/**
 * 기원·모델 종류에 맞는 전용 모델. 없으면 null (공용 모델을 쓴다).
 * kind: soldier(보병) / apc(부양·바퀴 차량) / tank(궤도 차량) / walker(보행기갑)
 */
export function buildOriginModel(kit: KitId, kind: string, ph: number, accent: number): Built | null {
  switch (kit) {
    case 'phase':
      if (kind === 'soldier') return { group: phaseSoldier(ph, accent) };
      if (kind === 'apc' || kind === 'tank') return { vehicle: phaseSkimmer(accent) };
      if (kind === 'walker') return { vehicle: phaseSpire(ph, accent) };
      return null;
    case 'stellar':
      if (kind === 'soldier') return { group: solarSoldier(ph, accent) };
      if (kind === 'apc' || kind === 'tank') return { vehicle: solarSkiff(accent) };
      if (kind === 'walker') return { vehicle: solarOrb(ph, accent) };
      return null;
    case 'echo':
      if (kind === 'soldier') return { group: echoWisp(ph, accent) };
      if (kind === 'tank') return { vehicle: echoFork(accent) };
      if (kind === 'apc') return { vehicle: echoShade(accent) };
      if (kind === 'walker') return { vehicle: echoBell(ph, accent) };
      return null;
    case 'scrap':
      if (kind === 'soldier') return { group: scrapCrab(ph, accent) };
      if (kind === 'apc' || kind === 'tank') return { vehicle: scrapCart(accent) };
      if (kind === 'walker') return { vehicle: scrapGolem(ph, accent) };
      return null;
    case 'frost':
      return null; // 서리족은 사람 모양 틀 그대로, 얼음 결정 장식(originKits)만 붙인다
  }
}

