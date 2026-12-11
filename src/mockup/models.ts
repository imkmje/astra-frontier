// 3.0 시안 — 코드로 만드는 모델: SF 개척군(레일건 전차·부양 장갑차·보행기갑·동력 갑옷 보병·플라스마 포탑·기지)과 군체 생물
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fbm } from './terrain';

// ---------- 재질 ----------
/** 낡은 도장: 얼룩·때·긁힘을 그린 공용 무늬 */
function grimeTexture() {
  const s = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const n = fbm(x * 0.035, y * 0.035, 5);
    const streak = fbm(x * 0.5, y * 0.02, 2);
    let v = 0.78 + (n - 0.5) * 0.42 - Math.max(0, streak - 0.62) * 0.6;
    if (fbm(x * 0.2 + 50, y * 0.2, 3) > 0.71) v += 0.18; // 벗겨진 자국
    const i = (y * s + x) * 4;
    const c = Math.max(0, Math.min(255, v * 255));
    img.data[i] = c; img.data[i + 1] = c * 0.98; img.data[i + 2] = c * 0.93; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

let grime: THREE.Texture | null = null;
export function paint(hex: number, opts: { rough?: number; metal?: number; repeat?: number } = {}) {
  grime ??= grimeTexture();
  const t = grime.clone(); t.needsUpdate = true; t.userData.grime = true; t.repeat.setScalar(opts.repeat ?? 0.35);
  return new THREE.MeshStandardMaterial({ color: hex, map: t, roughness: opts.rough ?? 0.72, metalness: opts.metal ?? 0.25 });
}

export const PAL = {
  hull: 0x9aa0a4, hullDark: 0x50565b, steel: 0x4a4e52, rubber: 0x1d1e1f,
  concrete: 0x86847e, glass: 0x10181d, holo: 0x7fd6e8, warn: 0xe4a83c,
};
const glow = (hex: number, k = 2.5) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });

/** 공용 재질. 아군 표식(발광 띠·추진기)은 얼음빛 청록 하나로 통일한다 */
const mats = () => ({
  body: paint(PAL.hull, { rough: 0.5, metal: 0.3 }),
  dark: paint(PAL.hullDark, { rough: 0.6, metal: 0.3 }),
  steel: paint(PAL.steel, { rough: 0.38, metal: 0.8 }),
  rubber: new THREE.MeshStandardMaterial({ color: PAL.rubber, roughness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({ color: PAL.glass, roughness: 0.08, metalness: 0.7, emissive: 0x0d3a48, emissiveIntensity: 0.6 }),
  light: glow(PAL.holo, 2.4),
  thrust: glow(0x9fe8ff, 4),
  warn: glow(PAL.warn, 1.6),
});

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
/** 빛나는 부품: 그림자를 만들지 않는다 */
function lit(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o;
}
/** 옆모습(x=앞뒤, y=높이)을 폭만큼 밀어 낸 몸체. 앞쪽은 +x */
function profile(pts: [number, number][], width: number, bevel = 0.06) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return g;
}
/** 위에서 본 모양(x, z)을 높이만큼 세운 몸체 */
function plan(pts: [number, number][], height: number, bevel = 0.05) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: height, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
const cyl = (r: number, l: number, seg = 12) => new THREE.CylinderGeometry(r, r, l, seg);
const rbox = (x: number, y: number, z: number, r = 0.06) => new RoundedBoxGeometry(x, y, z, 2, r);

export interface Vehicle {
  root: THREE.Group; turret?: THREE.Group; gun?: THREE.Group; barrelTip?: THREE.Object3D; wheels: THREE.Object3D[];
  /** 떠다니는 높이(m). 0 이면 땅에 붙는다 */
  hover?: number;
  /** 보행 병기의 다리 [엉덩이, 무릎] */
  legs?: [THREE.Object3D, THREE.Object3D][];
  weapon: 'rail' | 'gauss' | 'plasma' | 'cannon' | 'arty';
}

/** 레일건 포신: 두 가닥 레일 사이에 빛나는 코일 */
function railgun(m: ReturnType<typeof mats>, len: number) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(len, 0.16, 0.1), m.dark, len / 2, 0, s * 0.15));
  g.add(mesh(new THREE.BoxGeometry(len * 0.55, 0.3, 0.44), m.body, len * 0.28, 0, 0)); // 축전 덮개
  const coil = new THREE.TorusGeometry(0.2, 0.045, 6, 14).rotateY(Math.PI / 2);
  for (let i = 0; i < 6; i++) g.add(lit(coil, m.light, len * 0.6 + i * len * 0.065, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.26, 0.48), m.steel, len, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(len + 0.2, 0, 0); g.add(tip);
  return { g, tip };
}

// ---------- 레일건 전차 ----------
export function buildTank(hueShift = 0): Vehicle {
  const m = mats();
  if (hueShift) (m.body.color as THREE.Color).offsetHSL(0, 0, hueShift);
  const root = new THREE.Group();
  // 쐐기 모양 차체
  root.add(mesh(profile([[-4.6, 0.6], [3.6, 0.6], [5.0, 1.2], [3.9, 1.7], [-4.3, 1.8], [-4.8, 1.25]], 2.6), m.body));
  const wheels: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    root.add(mesh(rbox(9.0, 1.0, 0.7, 0.32), m.rubber, -0.2, 0.55, s * 1.6));
    for (let i = 0; i < 5; i++) { const w = mesh(cyl(0.42, 0.55, 14).rotateX(Math.PI / 2), m.steel, -3.4 + i * 1.6, 0.48, s * 1.62); root.add(w); wheels.push(w); }
    // 각진 궤도 덮개 + 발광 띠
    root.add(mesh(profile([[-4.6, 0.75], [4.3, 0.75], [4.7, 1.25], [4.1, 1.55], [-4.4, 1.55]], 0.32), m.dark).translateZ(s * 2.0));
    root.add(lit(new THREE.BoxGeometry(6.2, 0.07, 0.04), m.light, -0.4, 1.32, s * 2.18));
    root.add(lit(new THREE.BoxGeometry(0.5, 0.25, 0.04), m.warn, 4.25, 1.1, s * 2.18)); // 전조등
  }
  // 낮고 각진 포탑
  const turret = new THREE.Group(); turret.position.set(-0.6, 1.8, 0);
  turret.add(mesh(plan([[-2.6, -1.35], [0.6, -1.55], [2.4, -0.7], [2.5, 0.7], [0.6, 1.55], [-2.6, 1.35], [-3.1, 0]], 0.75), m.body));
  turret.add(mesh(plan([[-2.2, -0.9], [0.4, -1.0], [1.4, -0.4], [1.4, 0.4], [0.4, 1.0], [-2.2, 0.9]], 0.3), m.dark).translateY(0.8));
  turret.add(mesh(new THREE.SphereGeometry(0.32, 12, 8), m.glass, -0.6, 1.25, -0.6)); // 감지 구
  turret.add(lit(new THREE.BoxGeometry(2.4, 0.05, 0.05), m.light, -0.9, 0.6, 1.46).rotateY(0.05));
  turret.add(lit(new THREE.BoxGeometry(2.4, 0.05, 0.05), m.light, -0.9, 0.6, -1.46).rotateY(-0.05));
  turret.add(mesh(cyl(0.025, 2.2, 4), m.steel, -2.6, 1.8, 1.0)); // 안테나
  turret.add(lit(new THREE.SphereGeometry(0.06, 6, 4), m.warn, -2.6, 2.9, 1.0));
  const gun = new THREE.Group(); gun.position.set(2.1, 0.42, 0); turret.add(gun);
  gun.add(mesh(rbox(0.8, 0.6, 1.1, 0.08), m.dark, 0.1, 0, 0));
  const barrel = new THREE.Group(); gun.add(barrel);
  const r = railgun(m, 5.6); barrel.add(r.g);
  root.add(turret);
  return { root, turret, gun: barrel, barrelTip: r.tip, wheels, weapon: 'rail' };
}

// ---------- 부양 장갑차 ----------
export function buildAPC(): Vehicle {
  const m = mats();
  (m.body.color as THREE.Color).setHex(0x8d9a8e);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  body.add(mesh(profile([[-3.8, 0.2], [3.2, 0.2], [4.3, 0.9], [3.2, 1.75], [-3.6, 1.8], [-4.0, 1.2]], 2.8), m.body));
  body.add(mesh(rbox(5.4, 0.3, 2.2), m.dark, -0.8, 1.9, 0));
  for (const s of [-1, 1]) {
    body.add(mesh(rbox(1.5, 0.35, 0.25), m.glass, 3.2, 1.35, s * 0.8).rotateZ(-0.55));
    body.add(lit(new THREE.BoxGeometry(5.6, 0.06, 0.04), m.light, -0.4, 1.05, s * 1.42));
    // 추진 날개 + 아래로 빛나는 추진기
    for (const x of [-2.8, 2.2]) {
      const pod = new THREE.Group(); pod.position.set(x, 0.35, s * 1.75); body.add(pod);
      pod.add(mesh(cyl(0.55, 0.7, 14), m.dark));
      pod.add(mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 16).rotateX(Math.PI / 2), m.steel, 0, 0.3, 0));
      pod.add(lit(new THREE.CircleGeometry(0.42, 16).rotateX(Math.PI / 2), m.thrust, 0, -0.36, 0));
    }
  }
  const turret = new THREE.Group(); turret.position.set(0.4, 2.05, 0); body.add(turret);
  turret.add(mesh(plan([[-0.7, -0.55], [0.5, -0.6], [0.9, 0], [0.5, 0.6], [-0.7, 0.55]], 0.5), m.body));
  const gun = new THREE.Group(); gun.position.set(0.8, 0.3, 0); turret.add(gun);
  for (const s of [-1, 1]) gun.add(mesh(cyl(0.06, 1.9, 8).rotateZ(Math.PI / 2), m.steel, 0.95, 0, s * 0.12));
  const tip = new THREE.Object3D(); tip.position.set(1.9, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], hover: 0.9, weapon: 'gauss' };
}

// ---------- 공성 보행기갑(두 다리) ----------
export function buildWalker(): Vehicle {
  const m = mats();
  const root = new THREE.Group();
  const hip = new THREE.Group(); hip.position.y = 4.0; root.add(hip);
  hip.add(mesh(rbox(1.4, 0.7, 2.0, 0.12), m.dark));
  const legs: [THREE.Object3D, THREE.Object3D][] = [];
  for (const s of [-1, 1]) {
    // 새 다리처럼 뒤로 꺾이는 무릎
    const thigh = new THREE.Group(); thigh.position.set(0, 0, s * 1.15); hip.add(thigh);
    thigh.add(mesh(rbox(0.6, 2.3, 0.55, 0.1), m.body, 0.45, -1.0, 0).rotateZ(-0.45));
    thigh.add(mesh(cyl(0.38, 0.7, 12).rotateX(Math.PI / 2), m.steel));
    const knee = new THREE.Group(); knee.position.set(0.95, -2.05, 0); thigh.add(knee);
    knee.add(mesh(cyl(0.3, 0.6, 10).rotateX(Math.PI / 2), m.steel));
    knee.add(mesh(rbox(0.45, 2.1, 0.45, 0.08), m.dark, -0.4, -0.95, 0).rotateZ(0.42));
    knee.add(mesh(plan([[-0.5, -0.4], [0.9, -0.5], [1.1, 0], [0.9, 0.5], [-0.5, 0.4]], 0.25), m.dark, -0.8, -1.95, 0));
    knee.add(lit(new THREE.BoxGeometry(0.05, 1.2, 0.05), m.light, -0.2, -0.8, s * 0.24).rotateZ(0.42));
    legs.push([thigh, knee]);
  }
  // 윗몸: 조종석 + 어깨 포
  const turret = new THREE.Group(); turret.position.y = 0.4; hip.add(turret);
  turret.add(mesh(profile([[-1.6, 0], [1.2, 0], [2.0, 0.55], [1.3, 1.5], [-1.4, 1.6], [-1.8, 0.9]], 2.4), m.body));
  turret.add(mesh(profile([[0.9, 0.7], [1.7, 0.6], [1.25, 1.3], [0.7, 1.35]], 1.4), m.glass));
  turret.add(lit(new THREE.BoxGeometry(0.05, 0.05, 2.2), m.light, 1.5, 0.45, 0));
  turret.add(mesh(rbox(1.2, 0.8, 1.0), m.dark, -1.9, 0.9, 0)); // 동력 장치
  for (let i = 0; i < 3; i++) turret.add(lit(new THREE.BoxGeometry(0.06, 0.5, 0.8), m.thrust, -2.52, 0.75 + i * 0.0, -0.3 + i * 0.3));
  const gun = new THREE.Group(); gun.position.set(0.2, 1.1, 0); turret.add(gun);
  const tip = new THREE.Object3D();
  for (const s of [-1, 1]) {
    gun.add(mesh(rbox(1.6, 0.7, 0.6), m.dark, 0.2, 0.1, s * 1.55));
    gun.add(mesh(cyl(0.14, 2.6, 10).rotateZ(Math.PI / 2), m.steel, 2.0, 0.1, s * 1.55));
    gun.add(lit(new THREE.TorusGeometry(0.17, 0.04, 6, 12).rotateY(Math.PI / 2), m.warn, 2.9, 0.1, s * 1.55));
  }
  tip.position.set(3.3, 0.1, 1.55); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], legs, weapon: 'cannon' };
}

// ---------- 자주포(궤도 차체 + 긴 코일 포) ----------
export function buildArtillery(): Vehicle {
  const v = buildTank(-0.02);
  const m = mats();
  v.turret!.clear();
  v.turret!.add(mesh(plan([[-2.6, -1.5], [1.4, -1.5], [2.0, -0.9], [2.0, 0.9], [1.4, 1.5], [-2.6, 1.5]], 1.5), m.body));
  v.turret!.add(mesh(rbox(1.3, 0.5, 1.1), m.dark, -1.4, 1.75, -0.6));
  v.turret!.add(lit(new THREE.BoxGeometry(3.6, 0.06, 0.05), m.light, -0.4, 1.1, 1.53));
  const g = new THREE.Group(); g.position.set(1.4, 1.0, 0); v.turret!.add(g);
  g.add(mesh(cyl(0.2, 8.4, 12).rotateZ(Math.PI / 2), m.dark, 4.2, 0, 0));
  const coil = new THREE.TorusGeometry(0.3, 0.06, 6, 16).rotateY(Math.PI / 2);
  for (let i = 0; i < 8; i++) g.add(lit(coil, m.light, 1.4 + i * 0.75, 0, 0));
  g.add(mesh(cyl(0.32, 0.7, 12).rotateZ(Math.PI / 2), m.steel, 8.4, 0, 0));
  const tip = new THREE.Object3D(); tip.position.set(8.8, 0, 0); g.add(tip);
  g.rotation.z = 0.55;
  return { ...v, gun: g, barrelTip: tip, weapon: 'arty' };
}

// ---------- 보병(동력 갑옷). 여러 명을 한 번에 그린다 ----------
function colored(g: THREE.BufferGeometry, hex: number) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k);
  const c = new THREE.Color(hex); const cnt = n.attributes.position.count; const a = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n;
}
export function soldierGeometry() {
  const A = 0x9aa1a6, B = 0x4c5257;
  const parts = [
    colored(new RoundedBoxGeometry(0.5, 0.7, 0.55, 2, 0.1).translate(0, 1.22, 0), A), // 가슴판
    colored(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.8, 1).translate(0, 1.6, 0.36), A), // 어깨
    colored(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.8, 1).translate(0, 1.6, -0.36), A),
    colored(new THREE.CapsuleGeometry(0.12, 0.6, 2, 6).translate(0, 0.5, 0.15), B), // 다리
    colored(new THREE.CapsuleGeometry(0.12, 0.6, 2, 6).translate(0.06, 0.5, -0.15), B),
    colored(new THREE.SphereGeometry(0.19, 10, 8).scale(1.05, 1, 0.95).translate(0, 1.78, 0), A), // 투구
    colored(new THREE.BoxGeometry(0.34, 0.6, 0.4).translate(-0.33, 1.3, 0), B), // 동력 배낭
    colored(new THREE.BoxGeometry(1.0, 0.11, 0.09).translate(0.38, 1.2, 0.22), 0x24272a), // 가우스 소총
    colored(new THREE.CapsuleGeometry(0.09, 0.45, 2, 6).rotateZ(1.2).translate(0.2, 1.3, 0.28), A), // 팔
  ];
  return mergeGeometries(parts)!;
}
/** 투구 바이저(빛남) — 같은 자리 행렬로 따로 그린다 */
export const visorGeometry = () => new THREE.BoxGeometry(0.1, 0.07, 0.28).translate(0.17, 1.8, 0);
export const visorMaterial = () => glow(PAL.holo, 3);

// ---------- 플라스마 포탑 ----------
export function buildTurret(): Vehicle {
  const m = mats();
  const root = new THREE.Group();
  root.add(mesh(cyl(1.7, 0.8, 6), m.dark, 0, 0.4, 0));
  root.add(lit(new THREE.TorusGeometry(1.45, 0.05, 6, 6).rotateX(Math.PI / 2), m.light, 0, 0.82, 0));
  root.add(mesh(cyl(1.0, 0.6, 6), m.steel, 0, 1.05, 0));
  const turret = new THREE.Group(); turret.position.y = 1.3; root.add(turret);
  turret.add(mesh(plan([[-1.0, -0.95], [0.7, -0.85], [1.3, -0.3], [1.3, 0.3], [0.7, 0.85], [-1.0, 0.95]], 0.9), m.body));
  turret.add(lit(new THREE.SphereGeometry(0.36, 14, 10), m.thrust, -0.2, 1.05, 0)); // 에너지 핵
  const gun = new THREE.Group(); gun.position.set(1.2, 0.5, 0); turret.add(gun);
  for (const s of [-1, 1]) {
    gun.add(mesh(new THREE.BoxGeometry(2.4, 0.16, 0.12), m.dark, 1.2, 0, s * 0.3));
    gun.add(lit(new THREE.BoxGeometry(1.6, 0.04, 0.04), m.light, 1.4, 0.1, s * 0.3));
  }
  const tip = new THREE.Object3D(); tip.position.set(2.5, 0, 0); gun.add(tip);
  return { root, turret, gun, barrelTip: tip, wheels: [], weapon: 'plasma' };
}

// ---------- 수송선(수직 이착륙) ----------
export function buildDropship() {
  const m = mats();
  const root = new THREE.Group();
  root.add(mesh(profile([[-5.5, 0.4], [3.5, 0.4], [6.2, 1.3], [4.0, 2.6], [-4.8, 2.7], [-6.0, 1.6]], 3.4, 0.12), m.body));
  root.add(mesh(profile([[3.4, 1.8], [5.4, 1.5], [4.0, 2.5], [3.0, 2.55]], 2.0), m.glass));
  for (const s of [-1, 1]) {
    root.add(mesh(plan([[-2.5, 0], [1.5, 0], [0.5, 3.4], [-2.8, 3.6]], 0.3).scale(1, 1, s), m.body, -0.5, 1.6, s * 1.6));
    const eng = new THREE.Group(); eng.position.set(-1.2, 1.4, s * 4.6); root.add(eng);
    eng.add(mesh(cyl(0.9, 2.4, 14).rotateZ(Math.PI / 2), m.dark));
    eng.add(lit(new THREE.CircleGeometry(0.75, 16).rotateX(Math.PI / 2), m.thrust, 0, -0.5, 0));
    root.add(lit(new THREE.SphereGeometry(0.1, 6, 4), glow(s > 0 ? 0x5dff9a : 0xff4a3a, 4), -0.6, 1.95, s * 5.3)); // 항행등
  }
  root.add(mesh(rbox(1.2, 1.6, 0.7), m.dark, -6.3, 2.6, 0)); // 꼬리
  root.add(lit(new THREE.BoxGeometry(7.5, 0.06, 0.05), m.light, -0.8, 1.3, 1.72));
  root.add(lit(new THREE.BoxGeometry(7.5, 0.06, 0.05), m.light, -0.8, 1.3, -1.72));
  return root;
}

// ---------- 전진 기지 ----------
export function buildBase() {
  const root = new THREE.Group();
  const m = mats();
  const con = paint(PAL.concrete, { rough: 0.92, metal: 0, repeat: 0.6 });
  const hullM = paint(0xa3a7a8, { rough: 0.5, metal: 0.3 });
  root.add(mesh(new THREE.BoxGeometry(40, 0.3, 32), con, 0, 0.15, 0));
  // 지휘 본부: 팔각 몸체 + 경사 지붕 + 중앙 탑
  const hq = new THREE.Group(); hq.position.set(-6, 0.3, -6); root.add(hq);
  hq.add(mesh(new THREE.CylinderGeometry(7, 7.8, 3.6, 8), hullM, 0, 1.8, 0));
  hq.add(mesh(new THREE.CylinderGeometry(4.6, 7, 1.8, 8), m.dark, 0, 4.5, 0));
  hq.add(mesh(new THREE.CylinderGeometry(2.2, 2.6, 5, 8), hullM, 0, 7.5, 0));
  hq.add(mesh(new THREE.CylinderGeometry(2.6, 2.2, 0.9, 8), m.glass, 0, 10.4, 0));
  hq.add(lit(new THREE.TorusGeometry(7.4, 0.07, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), m.light, 0, 3.4, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; hq.add(mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), m.glass, Math.cos(a) * 7.1, 2.4, Math.sin(a) * 7.1).rotateY(-a + Math.PI / 2)); }
  // 정비 돔 두 개
  for (const [x, z, r] of [[10, -9, 4.2], [12, 1, 3.2]] as const) {
    root.add(mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hullM, x, 0.3, z));
    root.add(lit(new THREE.TorusGeometry(r * 0.92, 0.05, 6, 32).rotateX(Math.PI / 2), m.light, x, 0.3 + r * 0.38, z));
    root.add(mesh(rbox(1.6, 2.0, 1.2), m.dark, x - r + 0.2, 1.3, z));
  }
  // 저장 탱크
  for (let i = 0; i < 3; i++) root.add(mesh(new THREE.CapsuleGeometry(1.1, 2.2, 4, 12), hullM, -16 + i * 2.6, 2.0, 10));
  // 통신탑: 가는 탑 + 깜빡이는 빛
  const mast = new THREE.Group(); mast.position.set(-16, 0.3, -12); root.add(mast);
  mast.add(mesh(new THREE.CylinderGeometry(0.25, 0.7, 18, 6), m.steel, 0, 9, 0));
  for (let y = 4; y < 18; y += 4) mast.add(mesh(new THREE.BoxGeometry(2.4 - y * 0.08, 0.12, 0.12), m.steel, 0, y, 0));
  const beacon = lit(new THREE.SphereGeometry(0.28, 8, 6), glow(0xff4a3a, 6), 0, 18.3, 0); mast.add(beacon);
  // 착륙장: 빛나는 고리와 표시선
  const padCv = document.createElement('canvas'); padCv.width = padCv.height = 256;
  const pc = padCv.getContext('2d')!;
  pc.fillStyle = '#4e5154'; pc.fillRect(0, 0, 256, 256);
  pc.strokeStyle = '#e4a83c'; pc.lineWidth = 6; pc.setLineDash([18, 10]); pc.beginPath(); pc.arc(128, 128, 112, 0, Math.PI * 2); pc.stroke();
  pc.setLineDash([]); pc.lineWidth = 8; pc.beginPath(); pc.moveTo(128, 50); pc.lineTo(128, 206); pc.moveTo(50, 128); pc.lineTo(206, 128); pc.stroke();
  const padTex = new THREE.CanvasTexture(padCv); padTex.colorSpace = THREE.SRGBColorSpace;
  const pad = new THREE.Group(); pad.position.set(4, 0.3, 9); root.add(pad);
  pad.add(mesh(new THREE.CylinderGeometry(7, 7.3, 0.35, 8), m.dark, 0, 0.17, 0));
  pad.add(lit(new THREE.CircleGeometry(6.6, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.8, metalness: 0.3 }), 0, 0.36, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pad.add(lit(new THREE.SphereGeometry(0.16, 6, 4), m.thrust, Math.cos(a) * 6.9, 0.45, Math.sin(a) * 6.9)); }
  // 각진 방벽 + 발광 띠
  const wallG = plan([[-1.6, -0.5], [1.6, -0.5], [1.6, 0.5], [-1.6, 0.5]], 2.2);
  const wall = (x0: number, z0: number, x1: number, z1: number, gap?: [number, number]) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 3.3); const a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) {
      const t = i / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (gap && Math.hypot(x - gap[0], z - gap[1]) < 5) continue;
      const w = mesh(wallG, m.dark, x, 0.3, z); w.rotation.y = a; root.add(w);
      const l = lit(new THREE.BoxGeometry(2.8, 0.06, 0.04), m.light, x, 1.9, z); l.rotation.y = a; root.add(l);
    }
  };
  wall(-22, -18, 22, -18); wall(-22, 18, 22, 18); wall(-22, -18, -22, 18); wall(22, -18, 22, 18, [22, 4]);
  // 에너지 방어막(가장자리만 빛나는 반투명 돔)
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, color: { value: new THREE.Color(PAL.holo) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }',
    fragmentShader: /* glsl */ `uniform float t; uniform vec3 color; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0);
        float hex = step(0.92, fract(vP.y * 0.9 - t * 0.25)) * 0.35;
        gl_FragColor = vec4(color * (f * 1.6 + hex * f * 2.0), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(12, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), shieldMat);
  shield.position.set(-6, 0.3, -6); root.add(shield);
  // 수송선: 착륙장 위
  const dropship = buildDropship(); dropship.position.set(4, 9, 9); dropship.rotation.y = 0.6; root.add(dropship);
  return { root, shield: shieldMat, dropship, beacon };
}

/** 외계 식물: 발광 꽃대와 관 모양 덩굴 */
export function buildFlora(seed = 1, hue = 0xb46cff) {
  const root = new THREE.Group();
  const stalk = new THREE.MeshStandardMaterial({ color: 0x2e2a36, roughness: 0.7 });
  const bulb = glow(hue, 2.2);
  const n = 6 + (seed % 5);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, r = 0.4 + (i % 3) * 0.7; const h = 1.2 + ((i * 7 + seed) % 5) * 0.45;
    const s = mesh(new THREE.CylinderGeometry(0.05, 0.12, h, 5), stalk, Math.cos(a) * r, h / 2, Math.sin(a) * r);
    s.rotation.set(Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25); root.add(s);
    const b = lit(new THREE.SphereGeometry(0.16 + (i % 2) * 0.08, 8, 6).scale(1, 1.4, 1), bulb, 0, h / 2 + 0.1, 0); s.add(b);
  }
  return root;
}

// ---------- 군체 생물 ----------
function chitin(hex: number) {
  return new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.38, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color(0x5a2a20) });
}
function lumpy(g: THREE.BufferGeometry, amp: number, freq: number, seed = 0) {
  const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * freq + seed, v.y * freq + v.z * freq * 0.7 - seed, 3) - 0.5;
    v.multiplyScalar(1 + n * amp); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

export interface Creature { root: THREE.Group; legs: THREE.Object3D[]; body: THREE.Object3D }

/** 대형 갑각 돌격종(분쇄종) */
export function buildCrusher(): Creature {
  const shell = chitin(0x2a1915), under = chitin(0x4a2e24);
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body); body.position.y = 1.6;
  body.add(mesh(lumpy(new THREE.SphereGeometry(1, 28, 18).scale(3.0, 1.15, 1.9), 0.18, 1.3, 2), shell, -0.6, 0.35, 0));
  body.add(mesh(lumpy(new THREE.SphereGeometry(1, 20, 14).scale(1.6, 1.0, 1.5), 0.15, 1.8, 7), shell, 2.1, 0.25, 0));
  for (let i = 0; i < 5; i++) body.add(mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.42, 1.95 - i * 0.1), shell, -3.0 + i * 0.95, 0.95 + Math.sin(i / 4 * Math.PI) * 0.25, 0)); // 등판 마디
  body.add(mesh(new THREE.SphereGeometry(1, 16, 10).scale(2.6, 0.7, 1.5), under, -0.4, -0.25, 0));
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.ConeGeometry(0.22, 1.6, 8).rotateZ(-Math.PI / 2 + 0.2), shell, 3.6, -0.1, s * 0.55).rotateY(s * 0.35)); // 턱
    body.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xff7a2c, 4), 3.1, 0.55, s * 0.5));
  }
  for (let i = 0; i < 5; i++) body.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), glow(0xff6a20, 2.2), -2.4 + i * 0.9, 0.9, (i % 2 ? 1 : -1) * 1.45));
  const legs: THREE.Object3D[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(); hip.position.set(-1.8 + i * 1.6, 0, s * 1.3); body.add(hip);
    const up = mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.0, 7), shell, 0, 0.5, s * 0.8); up.rotation.x = s * -1.0; hip.add(up);
    const lo = mesh(new THREE.CylinderGeometry(0.06, 0.16, 2.2, 7), shell, 0, -0.6, s * 1.9); lo.rotation.x = s * 0.35; hip.add(lo);
    legs.push(hip);
  }
  return { root, legs, body };
}

/** 소형 돌격종(진드기) 한 마리 모양 — 여러 마리를 한 번에 그린다 */
export function miteGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(lumpy(new THREE.SphereGeometry(1, 12, 8).scale(0.8, 0.28, 0.5), 0.35, 2.5).translate(-0.1, 0.55, 0));
  parts.push(new THREE.SphereGeometry(1, 10, 6).scale(0.3, 0.22, 0.28).translate(0.68, 0.5, 0));
  for (let i = 0; i < 3; i++) parts.push(new THREE.ConeGeometry(0.09, 0.45, 5).translate(-0.5 + i * 0.35, 0.92, 0)); // 등 가시
  for (const s of [-1, 1]) {
    parts.push(new THREE.ConeGeometry(0.05, 0.5, 4).rotateZ(-Math.PI / 2).translate(1.05, 0.45, s * 0.12)); // 턱
    for (let i = 0; i < 3; i++) {
      const g = new THREE.CylinderGeometry(0.045, 0.07, 1.0, 4); g.rotateX(s * 1.05); g.translate(-0.4 + i * 0.38, 0.42, s * 0.62); parts.push(g);
    }
  }
  const clean = parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k); return n; });
  return mergeGeometries(clean)!;
}
export const miteMaterial = () => chitin(0x2e1c18);

/** 비행종(망령) */
export function buildWraith(): Creature {
  const m = chitin(0x2c2130); const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  body.add(mesh(lumpy(new THREE.SphereGeometry(1, 18, 12).scale(1.8, 0.45, 0.7), 0.2, 2), m));
  const legs: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group(); wing.position.set(0.2, 0.1, s * 0.5); body.add(wing);
    const sh = new THREE.Shape(); sh.moveTo(0.6, 0); sh.quadraticCurveTo(1.4, 2.4, 0.2, 5.2); // 앞 날개뼈
      sh.quadraticCurveTo(-0.4, 4.2, -1.1, 4.4); sh.quadraticCurveTo(-1.2, 3.1, -1.9, 3.0); sh.quadraticCurveTo(-1.8, 1.7, -2.4, 1.3); sh.quadraticCurveTo(-1.6, 0.6, -1.8, 0); sh.lineTo(0.6, 0);
    const wg = new THREE.ShapeGeometry(sh); wg.rotateX(Math.PI / 2); if (s < 0) wg.scale(1, 1, -1);
    const wmat = new THREE.MeshStandardMaterial({ color: 0x241a20, roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    wing.add(mesh(wg, wmat)); legs.push(wing);
  }
  body.add(mesh(new THREE.ConeGeometry(0.2, 2.6, 6).rotateZ(Math.PI / 2), m, -2.6, 0, 0));
  body.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), glow(0xb46cff, 4), 1.55, 0.15, 0));
  return { root, legs, body };
}

/** 군체 둥지 */
export function buildHive() {
  const root = new THREE.Group();
  const flesh = new THREE.MeshPhysicalMaterial({ color: 0x3a2522, roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.25 });
  const crust = new THREE.MeshStandardMaterial({ color: 0x4b3a30, roughness: 0.9 });
  root.add(mesh(lumpy(new THREE.SphereGeometry(10, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1.2, 0.95, 1.05), 0.3, 0.16, 4), crust, 0, -2, 0));
  root.add(mesh(lumpy(new THREE.SphereGeometry(6, 36, 24).scale(1, 1.25, 1), 0.25, 0.3, 9), flesh, 1, 6, -1));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3; const r = 9 + (i % 3) * 2.5;
    const spire = mesh(lumpy(new THREE.ConeGeometry(1.4 + (i % 2), 7 + (i % 3) * 3, 9, 6), 0.25, 0.8, i), crust, Math.cos(a) * r, 3, Math.sin(a) * r);
    spire.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); root.add(spire);
  }
  const podMat = glow(0xff6a1f, 3.2);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39; const r = 5 + (i % 4) * 1.6;
    root.add(mesh(new THREE.SphereGeometry(0.5 + (i % 3) * 0.25, 12, 8).scale(1, 1.3, 1), podMat, Math.cos(a) * r, 2 + (i % 5) * 1.3, Math.sin(a) * r));
  }
  return root;
}

/** 에테르 결정 무리 */
export function buildCrystals(seed = 1) {
  const root = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xa9d6dc, roughness: 0.12, metalness: 0, clearcoat: 1, emissive: 0x2a6c78, emissiveIntensity: 0.55, transparent: true, opacity: 0.94 });
  const base = new THREE.MeshStandardMaterial({ color: 0x55534c, roughness: 0.95 });
  root.add(mesh(lumpy(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), 0.3, 1, seed), base));
  for (let i = 0; i < 9; i++) {
    const h = 1.2 + ((i * 7 + seed * 3) % 5) * 0.55; const r = 0.22 + (i % 3) * 0.08;
    const g = mergeGeometries([new THREE.CylinderGeometry(r, r * 1.1, h, 6).toNonIndexed(), new THREE.ConeGeometry(r, r * 2.2, 6).translate(0, h / 2 + r * 1.1, 0).toNonIndexed()])!;
    const c = mesh(g, mat, Math.cos(i * 2.1 + seed) * (0.3 + (i % 4) * 0.45), h / 2 + 0.2, Math.sin(i * 2.1 + seed) * (0.3 + (i % 4) * 0.45));
    c.rotation.set(Math.sin(i * 1.7) * 0.45, i, Math.cos(i * 1.3) * 0.45); c.castShadow = false;
    root.add(c);
  }
  return root;
}

/** 부서진 장갑차 잔해 */
export function buildWreck() {
  const v = buildAPC();
  v.root.traverse((o) => {
    const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (mm && 'color' in mm) { const c = mm.clone(); c.color.multiplyScalar(0.28); c.roughness = 0.95; (o as THREE.Mesh).material = c; }
  });
  v.turret!.rotation.set(0.3, 1.2, 0.25); v.turret!.position.y += 0.3;
  v.root.rotation.set(0.08, 0, -0.12);
  return v.root;
}
