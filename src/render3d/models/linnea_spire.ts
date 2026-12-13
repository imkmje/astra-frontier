/**
 * 성소 수호상 (린네아, 4.76 다시 지음): 얼음 성소를 지키며 천천히 걷는 거대한 돌·얼음 조각상.
 * 두건 쓴 매끈한 돌 가면, 결정 왕관, 머리 뒤에서 도는 빛 고리(성륜). 주름 잡힌 돌 법의 아래로 돌 발이 내딛고,
 * 등에서 늘어진 얼음 휘장이 물결치며, 두 손에 쥔 지팡이 끝에 매달린 등불이 흔들린다. 허리 둘레로 얼음 조각들이 떠서 돈다.
 * ph(0~1): 발이 번갈아 내딛고 법의 자락이 다리를 따라 출렁이며, 휘장이 물결치고, 성륜·조각이 돌고, 등불이 흔들리고, 가슴 결정이 맥박친다.
 * 앞이 +x, 위가 +y.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowMat } from '../frontierModels';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const stone = (hex: number, r = 0.7) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.15, flatShading: true }));
const iceM = (hex: number, op = 0.82, e = 0.1) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.15, metalness: 0.05, emissive: hex, emissiveIntensity: e, transparent: true, opacity: op, flatShading: true }));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rbox = (x: number, y: number, z: number, r = Math.min(x, y, z) * 0.2) => new RoundedBoxGeometry(x, y, z, 2, r);
const cyl = (r1: number, r2: number, l: number, seg = 12) => new THREE.CylinderGeometry(r2, r1, l, seg);
const ball = (r: number, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);

function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
}
function along(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, at = 0.5): THREE.Mesh {
  const d = b.clone().sub(a); const o = new THREE.Mesh(geo, m);
  o.position.copy(a).addScaledVector(d, at); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o); return o;
}
const rod = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 10) => along(g, cyl(r1, r2, a.distanceTo(b), seg), m, a, b);
/** 사다리꼴 판: 위(top)·아래(bot) 두 점 사이, 너비 방향 tan, 위 너비 wt · 아래 너비 wb, 두께 t */
function slab(g: THREE.Object3D, m: THREE.Material, top: THREE.Vector3, bot: THREE.Vector3, tan: THREE.Vector3, wt: number, wb: number, t: number): void {
  const axis = top.clone().sub(bot); const len = axis.length(); axis.normalize();
  const tx = tan.clone().sub(axis.clone().multiplyScalar(tan.dot(axis))).normalize(); const nz = tx.clone().cross(axis);
  const geo = box(1, len, t); const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getY(i) > 0 ? wt : wb));
  geo.computeVertexNormals();
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(tx, axis, nz).setPosition(top.clone().lerp(bot, 0.5)));
  g.add(new THREE.Mesh(geo, m));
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

/** 얼음 결정: 육각 기둥 + 뾰족한 끝 */
function crystal(g: THREE.Object3D, m: THREE.Material, base: THREE.Vector3, dir: THREE.Vector3, len: number, r: number): void {
  const tip = base.clone().addScaledVector(dir.clone().normalize(), len), mid = base.clone().lerp(tip, 0.7);
  along(g, cyl(r, r, base.distanceTo(mid), 6), m, base, mid);
  along(g, new THREE.ConeGeometry(r, tip.distanceTo(mid), 6), m, mid, tip);
}

function build(ph: number): THREE.Group {
  const live = ph >= 0, p = live ? ph : 0;
  const a0 = p * TAU;

  const body = stone(0xc4d4d6), fold = kit(new THREE.MeshStandardMaterial({ color: 0xb6c9cb, roughness: 0.6, metalness: 0.1 })), robe = kit(new THREE.MeshStandardMaterial({ color: 0xd2e0e1, roughness: 0.6, metalness: 0.1 })), dark = stone(0x52666a), pale = stone(0xe2ecea, 0.5), gold = stone(0xb8c8c4, 0.35);
  const ice = iceM(0x9fe8dc, 0.78, 0.06), iceB = iceM(0xc8fff4, 0.85, 0.08), veil = iceM(0x7fd2c4, 0.6, 0.05);
  const glow = glowMat(0x8ff0dc, 3), glowHot = glowMat(0xe2fff9, 3.6);

  const g = new THREE.Group();

  // ── 걸음: 무겁게 반 박자씩 엇갈려 내딛는다
  const STRIDE = 0.42, LIFT = 0.22;
  const step = (s: number) => {
    const q = a0 + (s > 0 ? 0 : Math.PI);
    return live ? { dx: Math.sin(q) * STRIDE, up: Math.max(0, Math.cos(q)) * LIFT } : { dx: s * 0.12, up: 0 };
  };
  const bob = live ? Math.cos(a0 * 2) * 0.05 : 0;
  const lean = live ? Math.sin(a0) * 0.035 : 0;                     // 디딘 발 쪽으로 몸이 실린다

  // 다리 끝과 돌 발 (법의 아래로 내딛는다)
  for (const s of [-1, 1]) {
    const f = step(s);
    const foot = V(0.42 + f.dx, 0.14 + f.up, s * 0.36);
    rod(g, V(0.15 + f.dx * 0.45, 1.05 + bob, s * 0.34), foot.clone().add(V(0, 0.1, 0)), 0.2, 0.17, dark);
    put(g, rbox(0.78, 0.26, 0.46, 0.08), dark, foot.x + 0.12, foot.y, foot.z, 0, 0, live && f.up > 0 ? 0.12 : 0);
    put(g, rbox(0.3, 0.2, 0.48, 0.06), body, foot.x + 0.42, foot.y + 0.02, foot.z);                 // 발등 덮개
    put(g, box(0.05, 0.06, 0.5), glow, foot.x + 0.25, foot.y + 0.1, foot.z);                         // 발목 띠 빛
  }

  // ── 몸 (법의·가슴·머리): 걸음 따라 오르내리고 살짝 기운다
  const B = new THREE.Group(); B.position.y = bob; B.rotation.x = lean; g.add(B);
  // 법의 자락: 허리에서 퍼지는 주름 판 열네 장. 다리 쪽 자락이 걸음을 따라 앞뒤로 출렁인다
  const WY = 2.0, HY = 0.42, NP = 16;
  const legDx = [step(-1).dx, step(1).dx];
  for (let i = 0; i < NP; i++) {
    const a = (i / NP) * TAU + TAU / NP / 2, ca = Math.cos(a), sa = Math.sin(a);
    if (ca > 0.93) continue;                                                     // 앞자락은 갈라져 다리가 내딛는 틈
    const front = Math.max(0, ca) ** 2;                                          // 앞쪽 자락일수록 단이 높이 걷혀 있다
    const push = legDx[sa > 0 ? 1 : 0] * 0.55 * Math.min(1, Math.abs(sa) * 1.4 + 0.2);
    const flare = 1.12 + (live ? Math.max(0, Math.sin(a0 * 2 + i)) * 0.04 : 0);
    const top = V(ca * 0.66, WY, sa * 0.66), bot = V(ca * flare + push, HY + front * 0.45 - (live ? Math.abs(push) * 0.15 : 0), sa * flare);
    const tan = V(-sa, 0, ca);
    slab(B, i % 2 ? fold : robe, top, bot, tan, 0.32, 0.56, i % 2 ? 0.1 : 0.14);
    put(B, box(0.42, 0.07, 0.08), glow, bot.x * 1.005, bot.y + 0.05, bot.z * 1.005, 0, -a + Math.PI / 2, 0);   // 자락 끝 성소 빛 단
  }
  put(B, new THREE.CylinderGeometry(0.66, 1.0, WY - HY - 0.1, 14, 1, true, Math.PI / 2 + 0.7, TAU - 1.4), ice, 0, (WY + HY) / 2 + 0.05, 0);   // 속 얼음 자락
  put(B, new THREE.TorusGeometry(0.72, 0.1, 6, 20).rotateX(Math.PI / 2), dark, 0, WY, 0);                  // 허리띠
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; put(B, new THREE.OctahedronGeometry(0.09, 0), glow, Math.cos(a) * 0.8, WY, Math.sin(a) * 0.8); }
  put(B, rbox(0.12, 0.9, 0.38, 0.04), pale, 0.72, WY - 0.5, 0, 0, 0, 0.12);                               // 앞 늘어진 띠

  // 가슴: 위가 넓은 돌 몸통, 앞판에 마름모 성소 문양과 맥박치는 결정 심장
  put(B, cyl(0.68, 0.86, 1.05, 10), body, 0, WY + 0.55, 0);
  put(B, rbox(0.28, 0.95, 1.05, 0.1), pale, 0.66, WY + 0.55, 0, 0, 0, -0.1);
  put(B, new THREE.TorusGeometry(0.27, 0.05, 4, 4).rotateY(Math.PI / 2), gold, 0.82, WY + 0.58, 0, 0, 0, 0);
  const beat = live ? 1 + Math.sin(a0 * 2) * 0.18 : 1.05;
  put(B, new THREE.OctahedronGeometry(0.15 * beat, 0).scale(0.6, 1.4, 1), glowHot, 0.84, WY + 0.58, 0);
  for (const s of [-1, 1]) put(B, box(0.05, 0.05, 0.3), glow, 0.82, WY + 0.58, s * 0.42);
  // 어깨 망토: 넓은 돌 깃 + 둥근 어깨받이, 위로 솟은 결정
  put(B, new THREE.CylinderGeometry(0.5, 1.05, 0.38, 12), dark, -0.05, WY + 1.12, 0);
  for (const s of [-1, 1]) {
    put(B, ball(0.4, 1.1, 0.75, 1), body, 0.0, WY + 1.12, s * 0.88);
    crystal(B, iceB, V(-0.05, WY + 1.3, s * 0.95), V(-0.1, 1, s * 0.35), 0.45, 0.07);
    crystal(B, ice, V(0.15, WY + 1.28, s * 0.85), V(0.15, 1, s * 0.2), 0.3, 0.05);
  }

  // 머리: 두건(뒤가 덮인 반구) + 매끈한 흰 가면 + 가는 눈빛, 위에 결정 왕관
  const HY2 = WY + 1.55;
  put(B, ball(0.33, 0.95, 1.12, 0.9), pale, 0.12, HY2, 0);
  put(B, box(0.05, 0.05, 0.34), glowHot, 0.43, HY2 + 0.06, 0);
  put(B, new THREE.SphereGeometry(0.46, 16, 12, Math.PI + 1.0, TAU - 2.0, 0, Math.PI * 0.62).scale(1, 1.15, 1), dark, 0.02, HY2 + 0.02, 0);
  put(B, new THREE.ConeGeometry(0.3, 0.5, 10), dark, -0.12, HY2 + 0.55, 0, 0, 0, 0.5);                   // 두건 끝
  for (let k = 0; k < 5; k++) {
    const t = k - 2;
    crystal(B, k === 2 ? glowHot : iceB, V(0.18, HY2 + 0.32, t * 0.13), V(0.15, 1, t * 0.35), k === 2 ? 0.5 : 0.36 - Math.abs(t) * 0.05, 0.05);
  }

  // 성륜: 머리 뒤에 선 빛 고리. 큰·작은 결정이 번갈아 박혀 천천히 돈다
  const halo = new THREE.Group(); halo.position.set(-0.42, HY2 + 0.12, 0); halo.rotation.x = live ? a0 / 6 : 0.2; B.add(halo);
  put(halo, new THREE.TorusGeometry(0.98, 0.035, 6, 40).rotateY(Math.PI / 2), glow, 0, 0, 0);
  put(halo, new THREE.TorusGeometry(1.08, 0.05, 4, 40).rotateY(Math.PI / 2), gold, 0, 0, 0);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, big = k % 2 === 0;
    const o = put(halo, new THREE.OctahedronGeometry(big ? 0.1 : 0.06, 0).scale(1, big ? 2.4 : 1.6, 1), big ? iceB : glow, 0, Math.sin(a) * 1.08, Math.cos(a) * 1.08);
    o.rotation.x = -a;
  }
  const motes = new THREE.Group(); motes.position.copy(halo.position); motes.rotation.x = live ? -a0 / 3 : 0; B.add(motes);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; put(motes, new THREE.OctahedronGeometry(0.07, 0), glowHot, 0.05, Math.sin(a) * 0.82, Math.cos(a) * 0.82); }

  // 등: 바깥으로 벌어진 얼음 기둥 날개
  for (const s of [-1, 1]) {
    crystal(B, ice, V(-0.5, WY + 0.75, s * 0.42), V(-0.55, 1, s * 0.55), 1.35, 0.13);
    crystal(B, iceB, V(-0.55, WY + 0.55, s * 0.62), V(-0.5, 0.8, s * 0.9), 0.85, 0.09);
  }
  // 얼음 휘장: 어깨 뒤에서 늘어진 반투명 띠 다섯. 아래로 갈수록 크게 물결친다
  for (let k = 0; k < 5; k++) {
    const z = (k - 2) * 0.28;
    let pt = V(-0.55, WY + 1.0, z);
    for (let j = 0; j < 4; j++) {
      const sw = 0.18 + j * 0.1 + (live ? Math.sin(a0 - j * 0.9 + k * 0.7) * (0.08 + j * 0.06) : 0.02 * j);
      const len = 0.48 - j * 0.04;
      const nx = pt.clone().add(V(-Math.sin(sw) * len, -Math.cos(sw) * len, 0));
      slab(B, j % 2 ? veil : ice, pt, nx, V(0, 0, 1), 0.24 - j * 0.02, 0.2 - j * 0.03, 0.04);
      pt = nx;
    }
    put(B, new THREE.OctahedronGeometry(0.05, 0).scale(1, 2, 1), glow, pt.x, pt.y - 0.05, pt.z);
  }

  // 팔: 넓은 소매로 두 손을 모아 오른편 지팡이를 짚는다
  const staffLift = live ? Math.max(0, Math.cos(a0)) * 0.12 : 0;
  const S0 = V(0.95, 0.12 + staffLift, -0.92), S1 = V(1.02, 3.95 + staffLift, -0.92);
  const sAt = (t: number) => S0.clone().lerp(S1, t);
  {
    // 오른팔(지팡이 쪽): 지팡이를 쥔다
    const sh = V(0.05, WY + 1.0, -0.9), el = V(0.35, WY + 0.3, -1.0), hand = sAt(0.55).add(V(-0.1, 0, 0.1));
    rod(B, sh, el, 0.2, 0.24, body);
    rod(B, el, hand, 0.26, 0.31, fold, 10);                                                              // 넓은 소매
    put(B, ball(0.17, 1.1, 1, 1.1), pale, hand.x, hand.y, hand.z);                                      // 돌 손
    // 왼팔: 앞으로 내민 손바닥 위에 성소 빛 구슬이 떠 있다
    const sh2 = V(0.05, WY + 1.0, 0.9), el2 = V(0.3, WY + 0.25, 1.02), hand2 = V(0.95, WY + 0.25, 0.78);
    rod(B, sh2, el2, 0.2, 0.24, body);
    rod(B, el2, hand2, 0.26, 0.31, fold, 10);
    put(B, ball(0.18, 1.2, 0.6, 1.1), pale, hand2.x + 0.1, hand2.y + 0.05, hand2.z);
    const orbY = hand2.y + 0.42 + (live ? Math.sin(a0 * 2) * 0.06 : 0);
    put(B, new THREE.IcosahedronGeometry(0.17, 0), glowHot, hand2.x + 0.12, orbY, hand2.z);
    const rings = new THREE.Group(); rings.position.set(hand2.x + 0.12, orbY, hand2.z); rings.rotation.set(live ? a0 : 0.4, live ? a0 : 0.3, 0.5); B.add(rings);
    put(rings, new THREE.TorusGeometry(0.28, 0.018, 4, 24), glow, 0, 0, 0);
    put(rings, new THREE.TorusGeometry(0.28, 0.018, 4, 24).rotateX(Math.PI / 2), iceB, 0, 0, 0);
  }
  // 지팡이: 위로 갈수록 가늘고, 꼭대기에서 앞으로 굽은 갈고리 끝에 등불이 흔들린다
  rod(B, S0, S1, 0.06, 0.05, dark, 8);
  for (const t of [0.3, 0.75]) put(B, new THREE.TorusGeometry(0.075, 0.025, 6, 10).rotateX(Math.PI / 2), gold, ...sAt(t).toArray());
  const hookA = S1.clone(), hookB = S1.clone().add(V(0.25, 0.2, 0)), hookC = S1.clone().add(V(0.48, 0.12, 0));
  rod(B, hookA, hookB, 0.05, 0.04, dark, 8); rod(B, hookB, hookC, 0.04, 0.035, dark, 8);
  crystal(B, iceB, S1.clone(), V(-0.15, 1, 0), 0.4, 0.06);
  const lamp = new THREE.Group(); lamp.position.copy(hookC); lamp.rotation.set(live ? Math.cos(a0) * 0.1 : 0, 0, live ? Math.sin(a0 + 0.5) * 0.28 : 0.05); B.add(lamp);
  rod(lamp, V(0, 0, 0), V(0, -0.25, 0), 0.015, 0.015, gold, 4);
  put(lamp, new THREE.ConeGeometry(0.2, 0.18, 6), dark, 0, -0.33, 0);
  put(lamp, cyl(0.17, 0.2, 0.06, 6), dark, 0, -0.78, 0);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; rod(lamp, V(Math.cos(a) * 0.17, -0.4, Math.sin(a) * 0.17), V(Math.cos(a) * 0.17, -0.76, Math.sin(a) * 0.17), 0.018, 0.018, gold, 4); }
  put(lamp, new THREE.OctahedronGeometry(0.13, 0).scale(1, 1.5, 1), glowHot, 0, -0.58, 0);
  put(lamp, ball(0.16, 1, 1.25, 1, 10, 8), glow, 0, -0.58, 0).scale.setScalar(live ? 0.85 + Math.sin(a0 * 2) * 0.12 : 0.9);

  // 허리 둘레를 떠서 도는 얼음 조각 여섯
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + (live ? a0 / 3 : 0), y = 1.35 + Math.sin(a * 3 + a0) * 0.12;
    const o = put(B, new THREE.OctahedronGeometry(0.11, 0).scale(1, 2.2, 1), k % 2 ? iceB : ice, Math.cos(a) * 1.28, y, Math.sin(a) * 1.28);
    o.rotation.set(0.3 * Math.sin(a), -a, 0.3);
  }

  g.scale.set(1.05, 0.88, 1.05);                                                  // 키보다 몸집: 땅딸막한 거상
  return compact(g);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lin_spire: build };
