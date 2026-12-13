/**
 * 본그림자 거신 (녹스, 4.76 고도화): 낮고 넓은 흑요석 선체 위로 '검은 해'를 받쳐 든 거대 기체.
 * 등 뒤 두 팔걸이가 받친 칠흑의 구 둘레로 주황 코로나 불길이 일렁이며 돌고, 흑요석 조각 여덟으로 된 테가 천천히 돈다.
 * 구 둘레를 기운 궤도 고리 둘이 엇갈려 돌며, 선체 앞 프리즘 렌즈에 빛이 모인다.
 * 선체 옆엔 흑요석 파편이 떠서 오르내리고, 배 아래 부양 고리가 주황으로 빛난다. 걸음 위상(ph)에 따라 모두 움직인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));
/** 강조색(사령관 색)으로 바뀌는 빛 */
const accentGlow = (hex: number, k = 2.6) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });

/** 부품 하나 놓기 */
function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 묶음(그룹) 하나 놓기 */
function grp(p: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, decor = false): THREE.Group {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (decor) o.userData.decor = true; p.add(o); return o;
}
/** 재질별로 한 덩어리로 합친다 (장식 표시는 따로 지킨다) → 굽기 전 부품 수를 줄인다 */
function flatten(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; decor: boolean; geos: THREE.BufferGeometry[] }>();
  const ids = new Map<THREE.Material, number>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let decor = false;
    for (let q: THREE.Object3D | null = m; q; q = q.parent) if (q.userData.decor) { decor = true; break; }
    const mat = m.material as THREE.Material;
    if (!ids.has(mat)) ids.set(mat, ids.size);
    const key = `${ids.get(mat)}${decor ? 'd' : ''}`;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups();
    g.applyMatrix4(m.matrixWorld);
    const b = buckets.get(key) ?? { mat, decor, geos: [] };
    b.geos.push(g); buckets.set(key, b);
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const me = new THREE.Mesh(b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false)!, b.mat);
    me.castShadow = true; me.receiveShadow = true;
    if (b.decor) me.userData.decor = true;
    out.add(me);
  }
  return out;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 두 점을 잇는 기둥 + 관절 공 */
function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 10): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  p.add(o);
  const j = new THREE.Mesh(new THREE.SphereGeometry(Math.max(r1, r2) * 1.05, seg, 8), m); j.position.copy(a); p.add(j);
}

/** 깎은 돌덩이 (각진 구) */
const gem = (sx: number, sy: number, sz: number, d = 0) => new THREE.IcosahedronGeometry(1, d).scale(sx, sy, sz);

function build(ph: number): THREE.Group {
  const moving = ph >= 0 && ph < 3;
  const u = moving ? ph % 1 : 0.2;
  const t = u * TAU;
  // 흑요석(조금 밝힌 각진 면) · 더 짙은 판 · 금빛 테 · 코로나 불 · 속불 · 검은 해 · 빛 번짐
  const stone = std({ color: 0x4e4852, roughness: 0.2, metalness: 0.25, emissive: 0x2a1a1c, emissiveIntensity: 0.45, envMapIntensity: 1.5, flatShading: true });
  const plate = std({ color: 0x2e2a30, roughness: 0.3, metalness: 0.5, emissive: 0x1a0e0a, emissiveIntensity: 0.4, flatShading: true });
  const brass = std({ color: 0xc8913a, metalness: 0.9, roughness: 0.3, emissive: 0x4a2a06, emissiveIntensity: 0.5 });
  const rim = accentGlow(0xffb04a, 2.8);
  const flame = std({ color: 0xff8a2a, emissive: 0xff7a1a, emissiveIntensity: 3, roughness: 0.5 });
  const hot = std({ color: 0xffe3a0, emissive: 0xffd27a, emissiveIntensity: 3.6, roughness: 0.4 });
  const sun = std({ color: 0x050304, emissive: 0x200604, emissiveIntensity: 1, roughness: 0.15, metalness: 0.6 });
  const haze = std({ color: 0xff9a3a, emissive: 0xff8a2a, emissiveIntensity: 1.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });

  const root = new THREE.Group();
  const Y = 0.85 + (moving ? Math.sin(t) * 0.08 : 0);

  // ── 선체: 넓고 낮은 흑요석 덩이 + 겹친 장갑판
  put(root, gem(1.55, 0.55, 1.05, 1), stone, 0, Y + 0.55, 0);
  put(root, gem(1.2, 0.32, 0.85, 0), plate, -0.1, Y + 1.0, 0);                      // 등판
  put(root, gem(0.75, 0.42, 0.7, 0), stone, 1.25, Y + 0.65, 0);                     // 앞 이물
  put(root, gem(0.9, 0.3, 0.75, 0), plate, 0.1, Y + 0.18, 0);                        // 배
  for (const s of [-1, 1]) {
    // 옆 장갑: 비스듬히 겹친 판 둘 + 금 테
    for (const [x, w, yy, rz] of [[0.45, 1.3, 0.62, 0.08], [-0.7, 1.1, 0.55, -0.06]] as const) {
      const p = grp(root, x, Y + yy, s * 0.98, s * -0.35, 0, rz);
      put(p, new THREE.BoxGeometry(w, 0.62, 0.14), plate);
      put(p, new THREE.BoxGeometry(w * 0.96, 0.05, 0.06), brass, 0, 0.3, s * 0.06);
      put(p, new THREE.BoxGeometry(w * 0.5, 0.035, 0.04), rim, -w * 0.1, -0.08, s * 0.08);
    }
    // 금빛 갈라진 틈
    for (let k = 0; k < 3; k++) put(root, new THREE.BoxGeometry(0.5 - k * 0.1, 0.03, 0.03), rim, -0.6 + k * 0.55, Y + 0.95 - k * 0.07, s * (0.62 + k * 0.05), 0, s * 0.4, 0.3 - k * 0.25);
    // 배 아래 부양 고리
    for (const x of [0.7, -0.75]) {
      put(root, new THREE.TorusGeometry(0.28, 0.05, 6, 20).rotateX(Math.PI / 2), brass, x, Y + 0.05, s * 0.55);
      put(root, new THREE.CircleGeometry(0.24, 16).rotateX(Math.PI / 2), flame, x, Y + 0.02, s * 0.55);
    }
  }
  // 등줄기 가시 다섯
  for (let k = 0; k < 5; k++) put(root, new THREE.ConeGeometry(0.1, 0.45 - Math.abs(k - 2) * 0.06, 4), stone, 0.9 - k * 0.42, Y + 1.25, 0, 0, 0, 0.5);

  // ── 앞 렌즈 (무기): 프리즘 머리 + 금 테 + 맥박치는 빛
  const pulse = moving ? 1 + Math.sin(t * 2) * 0.18 : 1;
  const lens = grp(root, 1.95, Y + 0.68, 0);
  put(lens, gem(0.35, 0.3, 0.42, 0), plate, -0.05, 0, 0);
  put(lens, new THREE.TorusGeometry(0.26, 0.045, 6, 6).rotateY(Math.PI / 2), brass, 0.22, 0, 0);
  put(lens, gem(0.15 * pulse, 0.15 * pulse, 0.15 * pulse, 0), hot, 0.3, 0, 0);
  put(lens, new THREE.BoxGeometry(0.03, 0.05, 0.55), rim, 0.12, 0.2, 0);
  for (const s of [-1, 1]) put(lens, new THREE.ConeGeometry(0.06, 0.5, 4).rotateZ(-Math.PI / 2), stone, 0.15, -0.12, s * 0.3, 0, s * -0.35, 0);

  // ── 검은 해를 받치는 두 팔걸이 (선체 옆 → 해 둘레)
  const SX = -0.55, SY = Y + 3.0, R = 1.05;
  const tiltZ = 0.55;                                                                    // 해의 얼굴을 위·앞으로
  for (const s of [-1, 1]) {
    const a = V(-0.35, Y + 1.0, s * 0.7), b = V(-0.75, Y + 2.0, s * 1.35), c = V(SX - 0.25, SY - 0.4, s * 1.35);
    rod(root, a, b, 0.14, 0.12, stone); rod(root, b, c, 0.12, 0.09, stone);
    put(root, gem(0.2, 0.2, 0.2, 0), brass, b.x, b.y, b.z);
    put(root, new THREE.BoxGeometry(0.04, 0.6, 0.04), rim, (a.x + b.x) / 2 + 0.12, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  // 해: 얼굴이 +x 쪽(앞·위)을 보는 원반 틀
  const sunG = grp(root, SX, SY, 0, 0, 0, tiltZ);
  put(sunG, new THREE.SphereGeometry(R, 28, 18), sun);
  put(sunG, new THREE.TorusGeometry(R * 1.02, 0.06, 6, 48).rotateY(Math.PI / 2), hot);           // 가장자리 빛띠(다이아몬드 고리)
  put(sunG, new THREE.CircleGeometry(R * 1.75, 40).rotateY(Math.PI / 2), haze, -0.05, 0, 0);     // 빛 번짐
  put(sunG, new THREE.RingGeometry(R * 1.05, R * 1.3, 40).rotateY(Math.PI / 2), haze, 0.02, 0, 0);
  // 코로나 불길: 24 갈래, 위상 따라 길이가 출렁이고 끝이 흔들린다
  const corona = grp(sunG);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const len = (k % 2 ? 0.45 : 0.75) * (1 + 0.3 * Math.sin(t * 2 + k * 1.7)) * (k % 6 === 0 ? 1.35 : 1);
    const f = grp(corona, 0, Math.cos(a) * (R * 1.05), Math.sin(a) * (R * 1.05), a, 0, 0);
    put(f, new THREE.ConeGeometry(0.11, len, 4).translate(0, len / 2, 0), flame, 0, 0, 0, 0, 0, Math.sin(t + k) * 0.25);
    if (k % 2 === 0) put(f, new THREE.ConeGeometry(0.05, len * 0.6, 4).translate(0, len * 0.3, 0), hot, 0.02, 0, 0);
  }
  // 흑요석 테: 조각 여덟이 천천히 돈다 (8방향 대칭 → 1/8 바퀴)
  const halo = grp(sunG, -0.08, 0, 0, -u * TAU / 8, 0, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const seg = grp(halo, 0, Math.cos(a) * R * 1.95, Math.sin(a) * R * 1.95, a, 0, 0);
    put(seg, gem(0.14, 0.32, 0.12, 0), stone);
    put(seg, new THREE.BoxGeometry(0.03, 0.4, 0.03), rim, 0.1, 0, 0);
  }
  // 궤도 고리 둘 (구슬 셋씩 → 1/3 바퀴)
  for (const [tx, ty, rr, dir] of [[0.5, 0.35, 1.45, 1], [-0.45, 1.1, 1.3, -1]] as const) {
    const o = grp(sunG, 0, 0, 0, tx, ty, 0, true);
    const spin = grp(o, 0, 0, 0, 0, dir * u * TAU / 3, 0);
    put(spin, new THREE.TorusGeometry(rr, 0.022, 4, 48).rotateX(Math.PI / 2), brass);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; put(spin, new THREE.SphereGeometry(0.08, 10, 8), hot, Math.cos(a) * rr, 0, Math.sin(a) * rr); }
  }

  // ── 떠 있는 흑요석 파편: 선체 옆에서 번갈아 오르내리며 천천히 돈다
  for (let k = 0; k < 4; k++) {
    const s = k % 2 ? 1 : -1, x = k < 2 ? 0.6 : -0.8;
    const bob = moving ? Math.sin(t + k * 1.6) * 0.15 : 0;
    const sh = grp(root, x, Y + 1.25 + bob, s * 1.65, 0.3 * s, t * (k % 2 ? 1 : -1) / 2 + k, 0.2, true);
    put(sh, gem(0.16, 0.42, 0.16, 0), stone);
    put(sh, new THREE.BoxGeometry(0.025, 0.5, 0.025), rim, 0.08, 0, 0);
  }
  // 바닥 빛 고리
  put(root, new THREE.RingGeometry(1.25, 1.4, 24).rotateX(-Math.PI / 2), rim, 0, 0.05, 0);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { nox_umbra: build };
