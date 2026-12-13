/**
 * 압착 기중기 (마그나, 4.76 다시 지음): 고철 무한궤도 기중기.
 * 무한궤도 위 회전대에 노란 조종칸·기관실·고철 평형추를 얹고, 격자 붐 끝에 매달린 원판 전자석이 진자처럼 흔들린다.
 * 자석 밑에는 끌려 붙은 쇳덩이 뭉치, 그 아래로 자기장 고리와 떠오른 쇳조각. 앞에는 쇳덩이를 씹어 누르는 압착 턱.
 * ph(0~1)에 따라 궤도 마디가 돌고, 구동 톱니가 구르며, 상부가 좌우로 살짝 돌고, 자석이 흔들리고, 턱이 여닫히고, 굴뚝 연기가 오른다.
 * 앞이 +x, 위가 +y.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bumpy, glowMat } from '../frontierModels';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const rust = (hex: number) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0.45, flatShading: true }));
const paint = (hex: number, r = 0.6) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.3 }));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rbox = (x: number, y: number, z: number, r = Math.min(x, y, z) * 0.18) => new RoundedBoxGeometry(x, y, z, 2, r);
const cyl = (r: number, l: number, seg = 14) => new THREE.CylinderGeometry(r, r, l, seg);
/** z 축으로 누운 원기둥 (바퀴·톱니) */
const cylZ = (r: number, l: number, seg = 14) => cyl(r, l, seg).rotateX(Math.PI / 2);

/** 부품 하나를 g 에 놓는다 (위치·회전) */
function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
}
/** a → b 를 잇는 막대 */
function rod(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, seg = 6): void {
  const d = b.clone().sub(a); const o = new THREE.Mesh(cyl(r, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o);
}

/** 재질별로 한 덩어리로 합친다 (그리기 횟수 줄이기) */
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

/* 궤도 모양: 앞뒤 톱니 중심(±TX, TY), 반지름 TR 의 경기장 모양 고리 */
const TX = 1.5, TY = 0.5, TR = 0.46, TN = 30;
const TP = 2 * (2 * TX) + TAU * TR;           // 한 바퀴 길이
const PITCH = TP / TN;
/** 한 걸음 주기(ph 0→1)에 궤도가 나아가는 마디 수. 8 장면으로 나눠 그릴 때 앞으로 기어가 보이게 9 */
const LINKS_PER_CYCLE = 9;
/** 이 주기에 차가 나아가는 거리 (모델 단위): 궤도 마디가 땅에서 미끄러지지 않는 보폭 */
export const MAG_CRUSHER_STRIDE = LINKS_PER_CYCLE * PITCH;

/** 궤도 고리 위 거리 d 의 점과 접선 각 (d=0: 앞 아래, 아래 줄을 따라 뒤로 → 뒤 고리 → 위 줄 앞으로 → 앞 고리) */
function trackAt(d: number): [number, number, number] {
  d = ((d % TP) + TP) % TP;
  const run = 2 * TX, arc = Math.PI * TR;
  if (d < run) return [TX - d, TY - TR, Math.PI];
  d -= run;
  if (d < arc) { const a = -Math.PI / 2 - d / TR; return [-TX + Math.cos(a) * TR, TY + Math.sin(a) * TR, a - Math.PI / 2]; }
  d -= arc;
  if (d < run) return [-TX + d, TY + TR, 0];
  d -= run;
  const a = Math.PI / 2 - d / TR; return [TX + Math.cos(a) * TR, TY + Math.sin(a) * TR, a - Math.PI / 2];
}

function build(ph: number): THREE.Group {
  const live = ph >= 0, p = live ? ph : 0;
  const wave = live ? Math.sin(p * TAU) : 0;

  const body = rust(0x7d5c3c), dark = rust(0x2e2620), tread = rust(0x2a2622), wheel = rust(0x4a3e34);
  const steel = paint(0x8a8478, 0.45), yel = paint(0xc9a030), red = paint(0xb03a2a), silver = paint(0xd8d8d0, 0.35);
  const scrapA = rust(0x5a4636), scrapB = rust(0x7a3a2a), scrapC = rust(0x4e5650);
  const glow = glowMat(0xffcf5a, 2.8), windowM = glowMat(0xffcf5a, 1.3), beacon = glowMat(0xff9a3a, 3.2);
  const field = kit(new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffcf5a, emissiveIntensity: 1.6, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.4 }));
  const smoke = kit(new THREE.MeshStandardMaterial({ color: 0x5e5650, roughness: 1, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false }));

  const g = new THREE.Group();

  // ── 무한궤도 둘: 마디가 고리를 따라 돌고, 앞뒤 톱니가 구른다
  const spin = -p * TAU;                       // 톱니 아홉 개가 한 주기에 한 바퀴
  for (const s of [-1, 1]) {
    const z = s * 1.28;
    for (let i = 0; i < TN; i++) {
      const [x, y, a] = trackAt(i * PITCH + p * LINKS_PER_CYCLE * PITCH);
      put(g, box(PITCH * 0.82, 0.09, 0.78), tread, x, y, z, 0, 0, a);
      if (i % 2 === 0) put(g, box(0.06, 0.05, 0.8), steel, x - Math.sin(a) * 0.06, y + Math.cos(a) * 0.06, z, 0, 0, a); // 마디 돌기 (바깥쪽)
    }
    put(g, rbox(2 * TX, 0.5, 0.62, 0.08), dark, 0, TY, z);                                   // 궤도 틀
    for (const sx of [-1, 1]) {                                                             // 앞뒤 구동 톱니
      put(g, cylZ(TR - 0.05, 0.68, 18), wheel, sx * TX, TY, z);
      put(g, cylZ(0.17, 0.78, 8), yel, sx * TX, TY, z);
      for (let k = 0; k < 9; k++) { const a = spin + (k / 9) * TAU; put(g, box(0.12, 0.13, 0.62), wheel, sx * TX + Math.cos(a) * (TR - 0.04), TY + Math.sin(a) * (TR - 0.04), z, 0, 0, a); }
      for (let k = 0; k < 3; k++) { const a = spin + (k / 3) * TAU; put(g, box(0.07, TR * 1.4, 0.04), dark, sx * TX, TY, z + s * 0.36, 0, 0, a); } // 바퀴살
    }
    for (let k = 0; k < 4; k++) put(g, cylZ(0.2, 0.72, 12), wheel, -0.9 + k * 0.6, TY - TR + 0.24, z);  // 아래 굴림 바퀴
    // 옆 덮개판: 위 절반만 덮어 바퀴가 보인다. 노랑·검정 경고 띠
    put(g, box(2.6, 0.26, 0.05), body, 0, TY + 0.22, z + s * 0.4);
    for (let k = 0; k < 7; k++) put(g, box(0.18, 0.2, 0.03), k % 2 ? dark : yel, -1.05 + k * 0.35, TY + 0.22, z + s * 0.435, 0, 0, 0.5);
    for (const x of [-1.2, 0, 1.2]) put(g, cyl(0.035, 0.05, 6).rotateX(Math.PI / 2), silver, x, TY + 0.32, z + s * 0.43);
  }

  // ── 아래 차체: 궤도 사이 상자 + 앞 압착 턱
  put(g, rbox(3.0, 0.55, 1.9, 0.08), body, 0, 0.78, 0);
  put(g, box(2.6, 0.08, 2.0), dark, -0.1, 1.08, 0);
  for (const s of [-1, 1]) put(g, box(0.1, 0.18, 0.28), glow, 1.52, 0.9, s * 0.62);                 // 앞 등
  // 압착 턱: 아래 턱(고정) + 위 턱(경첩에서 여닫힘), 둘 다 이빨
  const chomp = live ? 0.5 + 0.5 * Math.sin(p * TAU * 2) : 0.4;
  const jx = 1.55;
  put(g, rbox(0.85, 0.22, 1.5, 0.05), dark, jx + 0.35, 0.42, 0);
  for (let k = 0; k < 6; k++) put(g, new THREE.ConeGeometry(0.09, 0.26, 4), steel, jx + 0.68, 0.6, -0.6 + k * 0.24);
  const jaw = new THREE.Group(); jaw.position.set(jx, 1.12, 0); jaw.rotation.z = -0.05 + chomp * 0.42; g.add(jaw);
  put(jaw, rbox(0.95, 0.2, 1.45, 0.05), dark, 0.45, 0, 0);
  for (let k = 0; k < 7; k++) put(jaw, box(0.12, 0.03, 0.62), k % 2 ? dark : yel, 0.1 + k * 0.11, 0.11, 0.38, 0, 0.7, 0);   // 경고 빗금
  for (let k = 0; k < 7; k++) put(jaw, box(0.12, 0.03, 0.62), k % 2 ? dark : yel, 0.1 + k * 0.11, 0.11, -0.38, 0, 0.7, 0);
  for (const s of [-1, 1]) put(jaw, box(0.9, 0.26, 0.06), yel, 0.45, 0.0, s * 0.74);                // 옆 볼판
  for (let k = 0; k < 6; k++) put(jaw, new THREE.ConeGeometry(0.1, 0.34, 4).rotateZ(Math.PI), steel, 0.82, -0.24, -0.6 + k * 0.24);
  put(jaw, cylZ(0.12, 1.6, 10), steel, 0, 0, 0);                                                     // 경첩
  for (const s of [-1, 1]) {                                                                         // 유압 기둥: 차체 → 위 턱
    const a = V(1.0, 1.2, s * 0.6), tip = new THREE.Vector3(0.55, 0.12, s * 0.6).applyEuler(jaw.rotation).add(jaw.position);
    const mid = a.clone().lerp(tip, 0.55);
    rod(g, a, mid, 0.08, yel, 8); rod(g, mid, tip, 0.045, silver, 6);
  }
  // 턱 사이에 물린 쇳덩이
  put(g, bumpy(new THREE.DodecahedronGeometry(0.3, 0).scale(1.2, 0.8 - chomp * 0.25, 1.6), 0.1, 5, 3), scrapB, jx + 0.55, 0.72, 0.1);

  // ── 위 회전부: 걸음 따라 좌우로 살짝 돈다
  const up = new THREE.Group(); up.position.set(-0.2, 1.12, 0); up.rotation.y = live ? wave * 0.1 : 0.05; g.add(up);
  put(up, cyl(0.95, 0.16, 20), dark, 0, 0.08, 0);                                                    // 회전 고리
  for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; put(up, box(0.1, 0.12, 0.08), steel, Math.cos(a) * 0.97, 0.08, Math.sin(a) * 0.97, 0, -a, 0); }
  put(up, rbox(2.7, 0.42, 2.3, 0.08), body, -0.2, 0.37, 0);                                        // 상부 갑판
  for (let k = 0; k < 5; k++) put(up, box(0.03, 0.06, 2.32), dark, -1.4 + k * 0.5, 0.5, 0);           // 갑판 이음선
  // 조종칸 (앞 왼쪽): 노랑 상자, 빛나는 창, 지붕 경광등
  const cz = 0.62;
  put(up, rbox(1.0, 1.0, 0.85, 0.08), yel, 0.6, 1.07, cz);
  put(up, box(0.05, 0.5, 0.6), windowM, 1.08, 1.18, cz);
  put(up, box(0.7, 0.4, 0.04), windowM, 0.6, 1.18, cz + 0.43);
  put(up, box(1.1, 0.08, 0.95), yel, 0.62, 1.6, cz);
  for (let k = 0; k < 4; k++) put(up, box(0.9, 0.02, 0.06), dark, 0.6, 1.65, cz - 0.3 + k * 0.2);  // 지붕 미끄럼막이
  put(up, box(0.06, 0.08, 0.7), dark, 1.1, 1.42, cz);                                                // 창 차양
  for (const s of [-1, 1]) rod(up, V(1.1, 0.6, cz + s * 0.3), V(1.1, 1.45, cz + s * 0.3), 0.03, dark); // 보호 창살
  put(up, cyl(0.09, 0.16, 8), beacon, 0.35, 1.74, cz);
  put(up, cyl(0.11, 0.04, 8), dark, 0.35, 1.66, cz);
  // 갑판 난간 (노랑) + 옆구리 말굽 자석 표식
  for (const s of [-1, 1]) {
    rod(up, V(-1.45, 0.95, s * 1.12), V(0.0, 0.95, s * 1.12), 0.03, yel, 6);
    for (const x of [-1.45, -0.95, -0.45, 0.0]) rod(up, V(x, 0.58, s * 1.12), V(x, 0.95, s * 1.12), 0.025, yel, 6);
  }
  put(up, new THREE.TorusGeometry(0.16, 0.05, 6, 12, Math.PI), red, -0.9, 1.08, 0.71);
  for (const sx of [-1, 1]) { put(up, cyl(0.05, 0.14, 8), red, -0.9 + sx * 0.16, 1.01, 0.71); put(up, cyl(0.052, 0.06, 8), silver, -0.9 + sx * 0.16, 0.92, 0.71); }
  // 기관실 (뒤): 녹슨 상자 + 통풍 격자 + 굴뚝 둘과 연기
  put(up, rbox(1.3, 0.75, 1.7, 0.08), body, -0.9, 0.95, -0.15);
  for (let k = 0; k < 6; k++) put(up, box(0.16, 0.03, 1.2), k % 2 ? dark : yel, -1.35 + k * 0.18, 1.34, -0.1, 0, 0, 0);   // 기관실 지붕 경고 띠
  for (let k = 0; k < 6; k++) put(up, box(0.9, 0.05, 0.03), dark, -0.9, 0.75 + k * 0.08, 0.71);
  for (let k = 0; k < 6; k++) put(up, box(0.9, 0.05, 0.03), dark, -0.9, 0.75 + k * 0.08, -1.01);
  for (const [sx, sz] of [[-0.7, -0.75], [-1.05, -0.75]] as const) {
    put(up, cyl(0.1, 1.2, 10), dark, sx, 1.75, sz);
    put(up, cyl(0.13, 0.1, 10), steel, sx, 2.3, sz);
    put(up, cyl(0.06, 0.02, 8), glow, sx, 2.36, sz);
    for (let k = 0; k < 3; k++) {                                                                    // 연기 방울: 올라가며 커지고 뒤로 흐른다
      const t = ((live ? p : 0.15) * 2 + k / 3 + (sx < -0.8 ? 0.17 : 0)) % 1;
      put(up, new THREE.IcosahedronGeometry(0.12 + t * 0.2, 1), smoke, sx - t * 0.45, 2.45 + t * 0.85, sz - t * 0.1);
    }
  }
  // 고철 평형추: 눌러 뭉친 차체 덩이를 쌓고, 등에 빨간 말굽 자석 표식
  const cw: Array<[number, number, number, THREE.Material, number]> = [[-1.72, 0.55, -0.45, scrapA, 1], [-1.72, 0.55, 0.42, scrapC, 2], [-1.75, 0.98, 0, scrapB, 3], [-1.67, 0.98, -0.62, dark, 4], [-1.67, 0.98, 0.62, scrapA, 5], [-1.69, 1.38, -0.25, scrapC, 6], [-1.69, 1.38, 0.35, yel, 7]];
  for (const [x, y, z, m, sd] of cw) { const o = put(up, bumpy(box(0.55, 0.42, 0.55), 0.06, 4, sd * 7), m, x, y, z); o.rotation.set(sd * 0.05, sd * 0.3, (sd % 3 - 1) * 0.06); }
  put(up, new THREE.TorusGeometry(0.26, 0.08, 6, 14, Math.PI).rotateY(Math.PI / 2), red, -2.03, 0.9, 0);
  for (const s of [-1, 1]) { put(up, cyl(0.08, 0.22, 8), red, -2.03, 0.8, s * 0.26); put(up, cyl(0.085, 0.09, 8), silver, -2.03, 0.65, s * 0.26); }
  // 버팀 틀 (A자): 뒤에서 붐 끝을 붙잡는 줄의 받침
  const ax = -0.75, aTop = V(ax, 2.6, 0);
  for (const s of [-1, 1]) rod(up, V(ax - 0.35, 1.3, s * 0.55), aTop, 0.06, yel, 6);
  for (const s of [-1, 1]) rod(up, V(ax + 0.4, 1.3, s * 0.55), aTop, 0.05, yel, 6);
  put(up, cylZ(0.1, 0.4, 10), steel, ax, 2.6, 0);

  // ── 격자 붐: 회전대 앞에서 앞·위로. 걸음에 맞춰 살짝 들썩인다
  const luff = 0.9 + (live ? Math.sin(p * TAU + 1.2) * 0.04 : 0);
  const pivot = V(0.25, 0.85, -0.25), BL = 2.6;
  const dir = V(Math.cos(luff), Math.sin(luff), 0), nrm = V(-Math.sin(luff), Math.cos(luff), 0);
  const tip = pivot.clone().addScaledVector(dir, BL);
  const chord = (t: number, a: number, b: number) => {
    const w = 0.3 * (1 - t * 0.55), h = 0.26 * (1 - t * 0.55);
    return pivot.clone().addScaledVector(dir, t * BL).addScaledVector(nrm, a * h).add(V(0, 0, b * w));
  };
  const C: Array<[number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [a, b] of C) rod(up, chord(0, a, b), chord(1, a, b), 0.045, yel, 6);
  const NB = 7;
  for (let k = 0; k < NB; k++) {
    const t0 = k / NB, t1 = (k + 1) / NB;
    for (const b of [-1, 1]) rod(up, chord(t0, -1, b), chord(t1, 1, b), 0.022, dark, 4);              // 옆 지그재그
    for (const a of [-1, 1]) rod(up, chord(t0, a, -1), chord(t1, a, 1), 0.022, dark, 4);              // 위·아래 지그재그
  }
  put(up, cylZ(0.12, 0.75, 10), steel, pivot.x, pivot.y, pivot.z);                                   // 붐 뿌리 축
  put(up, cylZ(0.17, 0.5, 12), dark, tip.x, tip.y, tip.z);                                           // 붐 끝 도르래
  put(up, cylZ(0.19, 0.06, 12), yel, tip.x, tip.y, tip.z + 0.22);
  put(up, cylZ(0.19, 0.06, 12), yel, tip.x, tip.y, tip.z - 0.22);
  for (const s of [-1, 1]) rod(up, aTop.clone().add(V(0, 0, s * 0.08)), tip.clone().add(V(-0.05, 0.1, s * 0.12)), 0.014, dark, 4); // 붙잡는 줄
  // 붐 위 경고 띠
  for (let k = 0; k < 4; k++) { const q = chord(0.08 + k * 0.05, 1, 0); put(up, box(0.11, 0.04, 0.62), k % 2 ? dark : yel, q.x, q.y + 0.02, q.z, 0, 0, luff); }

  // ── 매달린 원판 전자석: 진자처럼 흔들리고 천천히 돈다
  const swing = live ? Math.sin(p * TAU - 0.6) * 0.16 : 0.04;
  const LC = 1.05;
  const hang = new THREE.Group(); hang.position.copy(tip); hang.rotation.set(live ? Math.cos(p * TAU) * 0.06 : 0, 0, swing); up.add(hang);
  for (const s of [-1, 1]) rod(hang, V(0, -0.05, s * 0.06), V(0, -LC + 0.25, s * 0.06), 0.016, dark, 4); // 줄 두 가닥
  put(hang, rbox(0.24, 0.26, 0.24, 0.05), yel, 0, -LC + 0.22, 0);                                   // 갈고리 덩이
  put(hang, new THREE.TorusGeometry(0.08, 0.025, 6, 10), steel, 0, -LC + 0.04, 0);
  const mag = new THREE.Group(); mag.position.set(0, -LC - 0.35, 0); mag.rotation.y = live ? Math.sin(p * TAU) * 0.3 : 0.2; hang.add(mag);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; rod(mag, V(0, 0.38, 0), V(Math.cos(a) * 0.45, 0.13, Math.sin(a) * 0.45), 0.014, steel, 4); } // 매다는 사슬
  put(mag, cyl(0.62, 0.26, 24), dark, 0, 0, 0);                                                     // 원판
  put(mag, new THREE.SphereGeometry(0.52, 20, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.32, 1), body, 0, 0.12, 0);   // 둥근 덮개
  put(mag, cyl(0.64, 0.08, 24), yel, 0, 0.06, 0);                                                    // 테두리 띠
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; put(mag, box(0.42, 0.11, 0.05), k % 2 ? dark : steel, Math.cos(a) * 0.32, 0.2, Math.sin(a) * 0.32, 0, -a, 0); } // 방열 날개
  put(mag, cyl(0.12, 0.14, 10), steel, 0, 0.3, 0);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; put(mag, box(0.14, 0.1, 0.06), k % 2 ? dark : yel, Math.cos(a) * 0.64, -0.06, Math.sin(a) * 0.64, 0, -a, 0); } // 테두리 경고 칸
  // 아랫면: 빛나는 코일 고리 (깜박이듯 굵기가 바뀐다)
  const pulse = live ? 0.5 + 0.5 * Math.sin(p * TAU * 2) : 0.6;
  put(mag, new THREE.CircleGeometry(0.5, 20).rotateX(Math.PI / 2), glow, 0, -0.135, 0);
  put(mag, new THREE.TorusGeometry(0.56, 0.03 + pulse * 0.025, 6, 24).rotateX(Math.PI / 2), glow, 0, -0.14, 0);
  // 들러붙은 쇳덩이 뭉치
  const clump: Array<[THREE.BufferGeometry, THREE.Material, number, number, number, number]> = [
    [bumpy(box(0.42, 0.3, 0.5), 0.12, 5, 11), scrapA, 0.08, -0.32, 0.05, 0.3],
    [bumpy(box(0.36, 0.26, 0.34), 0.14, 6, 12), scrapB, -0.25, -0.28, -0.18, 1.1],
    [cyl(0.13, 0.5, 10).rotateZ(Math.PI / 2), red, -0.05, -0.27, 0.3, 0.4],                        // 찌그러진 드럼통
    [box(0.6, 0.05, 0.32), yel, 0.2, -0.22, -0.32, 0.9],                                            // 차 문짝
    [bumpy(new THREE.DodecahedronGeometry(0.2, 0), 0.1, 5, 13), scrapC, -0.3, -0.42, 0.2, 0],
  ];
  for (const [geo, m, x, y, z, r] of clump) put(mag, geo, m, x, y, z, r * 0.4, r, r * 0.3);
  rod(mag, V(0.3, -0.3, -0.1), V(0.55, -0.55, 0.15), 0.04, steel, 6);                             // 휜 쇠파이프
  // 자기장: 아래로 퍼지는 빛 고리 둘 + 끌려 올라가는 쇳조각 (흔들림을 거슬러 세로로 선다)
  const fieldG = new THREE.Group(); fieldG.position.set(0, -LC - 0.9, 0); fieldG.rotation.z = -swing; hang.add(fieldG);
  for (let k = 0; k < 2; k++) {
    const t = ((live ? p * 2 : 0.3) + k * 0.5) % 1;
    put(fieldG, new THREE.TorusGeometry(0.3 + t * 0.4, 0.018, 4, 24).rotateX(Math.PI / 2), field, 0, -t * 0.55, 0);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + (live ? Math.sin(p * TAU) * 0.3 : 0), t = ((live ? p : 0) + k * 0.2) % 1;
    const geo = k % 2 ? box(0.1, 0.06, 0.14) : new THREE.TetrahedronGeometry(0.08, 0);
    put(fieldG, geo, k % 3 ? scrapA : steel, Math.cos(a) * (0.35 - t * 0.15), -0.75 + t * 0.6, Math.sin(a) * (0.35 - t * 0.15), t * 3 + k, k, t * 2);
  }

  return compact(g);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { mag_crusher: build };
