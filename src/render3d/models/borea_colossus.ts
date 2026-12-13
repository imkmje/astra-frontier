/**
 * 빙하 거상 (보레아, 4.76 다시 지음): 눈빛 흰 장갑을 두른 거대한 두 발 보행기.
 * 두 어깨에 반투명 빙하 덩이를 얹고 고드름이 매달렸다. 양팔은 서리 고리를 감은 쌍포, 가슴엔 하늘빛 냉각로,
 * 낮게 박힌 머리의 숨구멍에서 서리 입김이 뿜어 나오고, 등에는 얼음 결정 다발과 냉각 탱크.
 * ph(0~1): 다리가 번갈아 들려 내딛고(무릎은 앞으로 굽는다), 몸이 오르내리며 좌우로 실리고, 팔이 반대로 흔들리고, 입김이 숨 쉬듯 길어졌다 줄어든다.
 * 앞이 +x, 위가 +y.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bumpy, glowMat } from '../frontierModels';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const snow = (hex: number, r = 0.55) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.2 }));
const iceM = (hex: number, op = 0.82, e = 0.12) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.12, metalness: 0.05, emissive: hex, emissiveIntensity: e, transparent: true, opacity: op, flatShading: true }));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rbox = (x: number, y: number, z: number, r = Math.min(x, y, z) * 0.2) => new RoundedBoxGeometry(x, y, z, 2, r);
const cyl = (r1: number, r2: number, l: number, seg = 14) => new THREE.CylinderGeometry(r2, r1, l, seg);
/** x 축으로 누운 원기둥 (r1: 뒤, r2: 앞) */
const cylX = (r1: number, r2: number, l: number, seg = 14) => cyl(r1, r2, l, seg).rotateZ(-Math.PI / 2);
const ball = (r: number, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);

function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
}
/** y 축으로 세운 부품을 a → b 방향으로 눕혀 가운데에 놓는다 */
function along(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, at = 0.5): THREE.Mesh {
  const d = b.clone().sub(a); const o = new THREE.Mesh(geo, m);
  o.position.copy(a).addScaledVector(d, at); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o); return o;
}
const rod = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 12) => along(g, cyl(r1, r2, a.distanceTo(b), seg), m, a, b);
/** 두 마디 다리의 무릎: 엉덩이 h, 발 f, 허벅지 a, 정강이 b. 무릎은 앞(+x)으로 굽는다 */
function kneeOf(h: THREE.Vector3, f: THREE.Vector3, a: number, b: number): THREE.Vector3 {
  const d = f.clone().sub(h); const L = Math.min(d.length(), a + b - 0.02); const dn = d.normalize();
  const x = (a * a - b * b + L * L) / (2 * L), y = Math.sqrt(Math.max(0, a * a - x * x));
  const fw = V(1, 0, 0); const perp = fw.sub(dn.clone().multiplyScalar(fw.dot(dn))).normalize();
  return h.clone().addScaledVector(dn, x).addScaledVector(perp, y);
}

function compact(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups(); geo.applyMatrix4(m.matrixWorld);
    const list = byMat.get(m.material) ?? []; list.push(geo); byMat.set(m.material, list);
  });
  const out = new THREE.Group();
  for (const [mat, list] of byMat) {
    const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list, false)!, mat);
    o.castShadow = true; o.receiveShadow = true; out.add(o);
  }
  return out;
}

/** 고드름 n 개: (x, y, z) 둘레에 아래로 매달린 얼음 송곳 */
function icicles(g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, n: number, span: number, len: number, alongZ = true, seed = 1): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5, l = len * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3 + seed)));
    put(g, new THREE.ConeGeometry(0.05 + l * 0.12, l, 5).rotateX(Math.PI), m, x + (alongZ ? 0 : t * span), y - l / 2, z + (alongZ ? t * span : 0));
  }
}
/** 얼음 결정 하나: 길쭉한 육각 기둥 + 뾰족한 끝 */
function crystal(g: THREE.Object3D, m: THREE.Material, base: THREE.Vector3, dir: THREE.Vector3, len: number, r: number): void {
  const tip = base.clone().addScaledVector(dir.clone().normalize(), len);
  const mid = base.clone().lerp(tip, 0.72);
  along(g, cyl(r, r, base.distanceTo(mid), 6), m, base, mid);
  along(g, new THREE.ConeGeometry(r, tip.distanceTo(mid), 6), m, mid, tip);
}

function build(ph: number): THREE.Group {
  const live = ph >= 0, p = live ? ph : 0;
  const a0 = p * TAU;

  const hull = snow(0xc6d3dd), hull2 = snow(0xe4ecf1, 0.45), dark = snow(0x34404c, 0.6), trim = snow(0x7d93a6, 0.5), steel = snow(0x5d6b78, 0.35);
  const glacier = iceM(0xa8dcf5, 0.8, 0.04), iceD = iceM(0x7cc4ea, 0.86, 0.06), frost = iceM(0xd6eefa, 0.9, 0.02);
  const glow = glowMat(0x9fd8ff, 3), glowHot = glowMat(0xe6f6ff, 3.6);
  const breath = kit(new THREE.MeshStandardMaterial({ color: 0xdff4ff, emissive: 0x9fd8ff, emissiveIntensity: 0.3, transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.6, side: THREE.DoubleSide }));

  const g = new THREE.Group();

  // ── 걸음: 다리 둘이 반 주기씩 엇갈린다. 디딘 발은 뒤로 쓸리고, 든 발은 앞으로 건너간다
  const STRIDE = 0.8, LIFT = 0.42;
  const legPh = (s: number) => a0 + (s > 0 ? 0 : Math.PI);
  const footOf = (s: number) => {
    const q = legPh(s);
    return live ? { dx: Math.sin(q) * STRIDE, up: Math.max(0, Math.cos(q)) * LIFT, roll: Math.max(0, Math.cos(q)) } : { dx: s * 0.15, up: 0, roll: 0 };
  };
  const bob = live ? -Math.abs(Math.sin(a0)) * 0.12 + 0.06 : 0;    // 두 발이 벌어질 때 낮아지고 지나칠 때 높아진다
  const sway = live ? Math.sin(a0) * 0.05 : 0;                     // 디딘 다리 쪽으로 몸이 실린다
  const Y = 2.75 + bob;

  // ── 다리
  const hipY = Y - 0.75;
  put(g, rbox(0.9, 0.55, 1.5, 0.14), dark, -0.1, hipY + 0.05, 0);                                   // 골반
  for (const s of [-1, 1]) {
    const f = footOf(s);
    const hip = V(-0.1, hipY, s * 0.78), foot = V(-0.05 + f.dx, 0.36 + f.up, s * 0.95);
    const knee = kneeOf(hip, foot, 1.3, 1.25);
    put(g, ball(0.38), steel, hip.x, hip.y, hip.z);
    rod(g, hip, knee, 0.34, 0.27, dark);                                                             // 허벅지
    const th = along(g, rbox(0.62, 1.0, 0.66, 0.14), hull, hip, knee, 0.45); th.position.x += 0.12;   // 허벅지 장갑
    along(g, box(0.06, 0.8, 0.5), trim, hip, knee, 0.45).position.x += 0.44;
    // 유압 기둥: 골반 앞 → 무릎 위
    const pa = V(0.3, hipY - 0.1, s * 0.6), pb = knee.clone().add(V(0.12, 0.25, -s * 0.12));
    rod(g, pa, pa.clone().lerp(pb, 0.55), 0.07, 0.07, steel, 8); rod(g, pa.clone().lerp(pb, 0.5), pb, 0.04, 0.04, hull2, 8);
    // 무릎: 얼음이 엉겨 붙은 무릎 덮개
    put(g, ball(0.3), steel, knee.x, knee.y, knee.z);
    put(g, bumpy(new THREE.DodecahedronGeometry(0.3, 0).scale(1.1, 1.2, 0.9), 0.08, 5, s + 3), glacier, knee.x + 0.22, knee.y + 0.05, knee.z);
    rod(g, knee, foot.clone().add(V(0, 0.15, 0)), 0.27, 0.22, dark);                                // 정강이
    const sh = along(g, rbox(0.5, 1.0, 0.6, 0.12), hull, knee, foot, 0.42); sh.position.x += 0.14;   // 정강이 장갑
    along(g, box(0.05, 0.35, 0.4), glow, knee, foot, 0.62).position.x += 0.4;                         // 정강이 냉각 창
    icicles(g, frost, knee.x + 0.3, knee.y - 0.25, knee.z, 3, 0.4, 0.28, true, s);
    // 발: 넓적한 설피 발, 앞 발톱 셋, 뒤꿈치 박차. 들린 발은 발끝이 살짝 들린다
    const fg = new THREE.Group(); fg.position.copy(foot); fg.rotation.z = live ? f.roll * 0.18 - (f.up > 0 ? 0 : 0) : 0; g.add(fg);
    put(fg, ball(0.26), steel, 0, 0.05, 0);
    put(fg, rbox(1.25, 0.3, 0.9, 0.1), dark, 0.12, -0.2, 0);
    put(fg, rbox(0.95, 0.12, 0.8, 0.05), hull, 0.05, 0.0, 0);
    for (const dz of [-0.3, 0, 0.3]) put(fg, new THREE.ConeGeometry(0.11, 0.42, 5).rotateZ(-Math.PI / 2 - 0.35), steel, 0.86, -0.25, dz);
    put(fg, new THREE.ConeGeometry(0.1, 0.38, 5).rotateZ(Math.PI / 2 + 0.4), steel, -0.6, -0.22, 0);
    // 디딘 발 둘레에 서리 가루
    if (f.up < 0.02) for (let k = 0; k < 4; k++) { const a = k * 1.7 + s; put(g, new THREE.IcosahedronGeometry(0.1 + (k % 2) * 0.05, 0), frost, foot.x + Math.cos(a) * 0.7, 0.05, foot.z + Math.sin(a) * 0.5); }
  }

  // ── 몸통: 앞으로 살짝 숙이고, 디딘 다리 쪽으로 기운다
  const T = new THREE.Group(); T.position.set(0, Y, 0); T.rotation.set(sway, 0, -0.07); g.add(T);
  put(T, rbox(1.9, 1.35, 2.15, 0.22), hull, 0, 0.1, 0);                                             // 몸통 덩이
  put(T, rbox(1.5, 0.6, 1.8, 0.18), dark, -0.05, -0.65, 0);                                         // 아랫배
  put(T, rbox(1.2, 0.45, 2.3, 0.14), hull2, -0.15, 0.82, 0);                                        // 어깨 덮개
  for (const s of [-1, 1]) put(T, box(1.6, 0.05, 0.05), trim, 0, 0.55, s * 1.09);                     // 옆 이음선
  for (const s of [-1, 1]) put(T, box(0.05, 1.0, 0.05), trim, 0.5, 0.1, s * 1.09);
  // 가슴 장갑: 겹친 판 두 장 (앞으로 비스듬히)
  put(T, rbox(0.3, 0.9, 1.7, 0.1), hull2, 0.98, 0.2, 0, 0, 0, 0.18);
  put(T, rbox(0.25, 0.5, 1.95, 0.08), trim, 0.9, -0.42, 0, 0, 0, -0.2);
  // 냉각로: 둥근 테두리 안에 빛 원판 + 가운데 더 밝은 심 + 테두리 서리 고리
  put(T, new THREE.TorusGeometry(0.36, 0.09, 8, 20).rotateY(Math.PI / 2), steel, 1.15, 0.12, 0);
  put(T, new THREE.CircleGeometry(0.33, 20).rotateY(Math.PI / 2), glow, 1.13, 0.12, 0);
  const coreR = live ? 0.15 + Math.sin(a0 * 2) * 0.03 : 0.16;
  put(T, ball(coreR, 0.5, 1, 1), glowHot, 1.16, 0.12, 0);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; put(T, box(0.06, 0.16, 0.05), dark, 1.19, 0.12 + Math.sin(a) * 0.36, Math.cos(a) * 0.36, a, 0, 0); }
  // 가슴 양옆 세로 통풍구 (빛 띠)
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) put(T, box(0.05, 0.5, 0.06), glow, 1.08, 0.18, s * (0.6 + k * 0.13));

  // 머리: 가슴 위에 낮게 박힌 투구. 가로 눈 띠, 아래 숨구멍에서 서리 입김
  put(T, rbox(0.75, 0.5, 0.85, 0.12), dark, 0.72, 0.95, 0);
  put(T, rbox(0.55, 0.12, 0.95, 0.05), hull2, 0.78, 1.22, 0);                                       // 투구 챙
  put(T, box(0.05, 0.08, 0.6), glowHot, 1.1, 1.0, 0);                                                // 눈 띠
  for (const s of [-1, 1]) crystal(T, glacier, V(0.6, 1.15, s * 0.32), V(-0.5, 1, s * 0.35), 0.55, 0.06);   // 머리 위 얼음 뿔
  for (let k = 0; k < 4; k++) put(T, box(0.05, 0.03, 0.4), steel, 1.1, 0.83 - k * 0.05, 0);          // 숨구멍 격자
  const br = live ? 0.75 + 0.35 * (0.5 + 0.5 * Math.sin(a0 * 2)) : 0.8;                              // 숨 쉬듯 길어졌다 줄어든다
  put(T, new THREE.ConeGeometry(0.32 * br, 0.9 * br, 12, 1, true).rotateZ(Math.PI / 2), breath, 1.15 + 0.45 * br, 0.74, 0, 0, 0, -0.35);
  for (let k = 0; k < 4; k++) {                                                                      // 입김에 실려 흩어지는 얼음 알갱이
    const t = ((live ? p * 2 : 0.3) + k / 4) % 1;
    put(T, new THREE.OctahedronGeometry(0.05 + t * 0.03, 0), frost, 1.2 + t * 1.0 * br, 0.72 - t * 0.35, Math.sin(k * 2.1) * t * 0.35);
  }

  // 어깨: 장갑 받침 위에 반투명 빙하 덩이, 가장자리 고드름
  for (const s of [-1, 1]) {
    put(T, rbox(1.1, 0.4, 0.75, 0.12), hull, -0.05, 0.7, s * 1.25, s * 0.15, 0, 0);
    put(T, box(1.12, 0.06, 0.06), trim, -0.05, 0.52, s * 1.6);
    put(T, bumpy(new THREE.IcosahedronGeometry(0.62, 0).scale(1.15, 0.85, 0.9), 0.1, 3.5, s * 5), glacier, -0.15, 1.2, s * 1.2);
    put(T, bumpy(new THREE.DodecahedronGeometry(0.4, 0).scale(1, 0.8, 1.1), 0.1, 4, s * 9), iceD, -0.55, 1.0, s * 1.3);
    put(T, bumpy(new THREE.IcosahedronGeometry(0.3, 0).scale(1, 1.3, 1), 0.08, 4, s * 7), iceD, 0.25, 1.35, s * 1.0);
    crystal(T, glacier, V(-0.35, 1.3, s * 1.35), V(-0.3, 1, s * 0.4), 0.8, 0.09);
    crystal(T, iceD, V(-0.05, 1.4, s * 1.1), V(0.1, 1, s * 0.15), 0.55, 0.07);
    put(T, new THREE.OctahedronGeometry(0.12, 0).scale(1, 1.6, 1), glowHot, -0.1, 1.15, s * 1.2);    // 빙하 속 빛
    icicles(T, frost, 0.2, 0.5, s * 1.6, 4, 0.0, 0.35, false, s * 2);
    icicles(T, frost, -0.05, 0.5, s * 1.6, 4, 0.9, 0.3, false, s * 3);
  }

  // 등: 얼음 결정 다발 + 냉각 탱크 둘 + 관
  const back: Array<[number, number, number, number, number, number]> = [[-0.75, 0.75, 0, -0.5, 1, 1.5], [-0.85, 0.65, 0.4, -0.6, 1, 1.1], [-0.85, 0.65, -0.4, -0.6, 1, 1.15], [-0.6, 0.85, 0.25, -0.15, 1, 0.9], [-0.6, 0.85, -0.25, -0.2, 1, 0.95]];
  back.forEach(([x, y, z, dx, dy, l], i) => crystal(T, i % 2 ? iceD : glacier, V(x, y, z), V(dx, dy, z * 0.6), l, 0.12 - i * 0.01));
  put(T, new THREE.OctahedronGeometry(0.14, 0).scale(1, 2.5, 1), glowHot, -0.85, 1.25, 0, 0, 0, 0.45);
  for (const s of [-1, 1]) {
    put(T, cyl(0.24, 0.24, 1.0, 14).rotateX(Math.PI / 2), steel, -1.05, -0.1, s * 0.5, 0, 0, 0);
    put(T, cyl(0.25, 0.25, 0.1, 14).rotateX(Math.PI / 2), trim, -1.05, -0.1, s * 0.5 + 0.3);
    put(T, box(0.04, 0.1, 0.5), glow, -1.3, -0.1, s * 0.5);                                            // 탱크 눈금 창
    rod(T, V(-1.05, 0.15, s * 0.8), V(-0.4, 0.6, s * 1.15), 0.05, 0.05, dark, 8);
  }
  icicles(T, frost, 0.6, -0.95, 0, 5, 1.3, 0.3, true, 4);                                             // 배 아래 고드름

  // ── 팔: 어깨 공 → 위팔 → 쌍포 팔뚝. 걸음과 반대로 흔들린다
  for (const s of [-1, 1]) {
    const swing = live ? -s * Math.sin(a0) * 0.18 : 0;
    const sh = V(0.0, Y + 0.45, s * 1.3), el = V(0.15 + swing, Y - 0.35, s * 1.42);
    put(g, ball(0.36), steel, sh.x, sh.y, sh.z);
    rod(g, sh, el, 0.26, 0.22, dark);
    along(g, rbox(0.5, 0.65, 0.5, 0.1), hull, sh, el, 0.45).position.z += s * 0.12;
    put(g, ball(0.26), steel, el.x, el.y, el.z);
    // 팔뚝 = 포 몸통: 앞으로 겨눈다
    const arm = new THREE.Group(); arm.position.copy(el); arm.rotation.z = 0.04 + swing * 0.4; g.add(arm);
    put(arm, rbox(1.15, 0.55, 0.6, 0.12), hull, 0.45, -0.05, 0);
    put(arm, rbox(0.9, 0.2, 0.64, 0.05), trim, 0.4, 0.26, 0);
    put(arm, box(0.4, 0.05, 0.05), glow, 0.55, 0.0, s * 0.31);                                       // 옆 냉각 띠
    for (const dz of [-0.15, 0.15]) {
      put(arm, cylX(0.12, 0.1, 1.15, 12), dark, 1.4, -0.05, dz);                                      // 포신
      put(arm, cylX(0.14, 0.14, 0.16, 12), steel, 1.95, -0.05, dz);                                   // 포구
      put(arm, new THREE.CircleGeometry(0.08, 10).rotateY(Math.PI / 2), glowHot, 2.04, -0.05, dz);
      for (let k = 0; k < 3; k++) put(arm, new THREE.TorusGeometry(0.13, 0.025, 6, 14).rotateY(Math.PI / 2), glow, 1.05 + k * 0.22, -0.05, dz); // 서리 고리
    }
    icicles(arm, frost, 0.4, -0.32, 0, 3, 0.7, 0.22, false, s * 5);
  }

  return compact(g);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { bor_colossus: build };
