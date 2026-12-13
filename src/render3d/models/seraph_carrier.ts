/**
 * 세라프 — 공중 모함 「하늘정원」 (4.76 고도화).
 * 상아빛 비행 모함: 넓은 비행 갑판(금빛 활주로 등), 우현 함교 탑, 뒤 갑판의 유리 온실 정원(이름의 유래),
 * 뱃머리 격납고 입구, 날개 끝과 꼬리의 덕트 부양 팬 넷, 뒤쪽 쌍발 주 엔진, 점 방어 기관포 셋.
 * 움직임(ph): 팬이 돌고, 활주로 등이 앞으로 흐르고, 엔진 불꽃이 깜빡이며, 말벌 드론 넷이 모함 둘레를 돌고,
 * 몸체가 천천히 좌우로 기울며 떠 있다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const IDLE_POSE = 5;
/** 고리 위상 0~1: 걷기(0~1)·숨쉬기(IDLE_POSE~) 모두 한 바퀴로, 서 있으면 보기 좋은 한 순간 */
const loopOf = (ph: number) => (ph >= IDLE_POSE ? ph - IDLE_POSE : ph >= 0 && ph < 1 ? ph : 0.18);

const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const steel = (hex: number, rough = 0.55, metal = 0.3) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }));
const glow = (hex: number, k: number) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const plume = (hex: number, op: number) => kit(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));

/**
 * 부품 묶음: part() 로 나눈 부품마다 같은 재질 조각을 한 덩어리로 합친다.
 * (부품을 따로 두어야 틈새 그늘 계산이 부품 상자를 제대로 본다. 전부 한 덩어리면 온통 가려진 것으로 친다)
 * push/pop 으로 부품 좌표계(포탑 등)를 겹쳐 쓴다.
 */
class Kit {
  private bins = new Map<string, { mat: THREE.Material; list: THREE.BufferGeometry[] }>();
  private ids = new Map<THREE.Material, number>();
  private cur = 0;
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private e = new THREE.Euler(); private q = new THREE.Quaternion(); private m = new THREE.Matrix4();
  private local(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number): THREE.Matrix4 {
    return this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  }
  /** 새 부품 시작 */
  part(): void { this.cur++; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1): void {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(this.local(x, y, z, rx, ry, rz, s, s, s)));
  }
  pop(): void { if (this.stack.length > 1) this.stack.pop(); }
  add(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(this.local(x, y, z, rx, ry, rz, sx, sy, sz)));
    let id = this.ids.get(mat); if (id === undefined) { id = this.ids.size; this.ids.set(mat, id); }
    const key = `${this.cur}|${id}`;
    const b = this.bins.get(key) ?? { mat, list: [] }; b.list.push(g); this.bins.set(key, b);
  }
  /** a → b 를 잇는 원기둥 */
  rod(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, mat: THREE.Material, seg = 10): void {
    const d = b.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(r2, r1, len, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const c = a.clone().lerp(b, 0.5); this.add(g, mat, c.x, c.y, c.z);
  }
  /** 합쳐 root 아래에 붙인다. decor: 몸집(화면 크기) 계산에서 뺄 부품 */
  into(root: THREE.Object3D, decor = false): number {
    const holder = decor ? new THREE.Group() : root;
    if (decor) { holder.userData.decor = true; root.add(holder); }
    let n = 0;
    for (const { mat, list } of this.bins.values()) {
      const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list, false)!, mat);
      const m = mat as THREE.MeshStandardMaterial;
      o.castShadow = !(m.transparent || (m.emissiveIntensity ?? 0) > 1); o.receiveShadow = true;
      holder.add(o); n++;
    }
    this.bins.clear();
    return n;
  }
}

/** 선체 단면: 갑판(top, 폭 dw) · 허리(m, 폭 w) · 바닥(bot, 폭 kw) 의 육각 */
interface Sec { x: number; top: number; bot: number; dw: number; w: number; kw: number; m: number }
function loft(secs: Sec[]): THREE.BufferGeometry {
  const ring = (s: Sec) => [V(s.x, s.top, -s.dw), V(s.x, s.top, s.dw), V(s.x, s.m, s.w), V(s.x, s.bot, s.kw), V(s.x, s.bot, -s.kw), V(s.x, s.m, -s.w)];
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const rings = secs.map(ring);
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, a = rings[k], b = rings[k + 1]; tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]); }
  const cap = (r: THREE.Vector3[], back: boolean) => { const c = r.reduce((p, v) => p.add(v), V(0, 0, 0)).multiplyScalar(1 / 6); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; if (back) tri(c, r[j], r[i]); else tri(c, r[i], r[j]); } };
  cap(rings[0], true); cap(rings[rings.length - 1], false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rbox = (x: number, y: number, z: number, r = Math.min(x, y, z) * 0.2) => new RoundedBoxGeometry(x, y, z, 2, r);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylX = (r1: number, r2: number, len: number, seg = 14) => new THREE.CylinderGeometry(r2, r1, len, seg).rotateZ(-Math.PI / 2);
const cyl = (r: number, h: number, seg = 18) => new THREE.CylinderGeometry(r, r, h, seg);

/* 세라프 도색: 상아·금빛 */
const IVORY = 0xddd5c0, IVORY2 = 0xbdb39c, DARK = 0x6a5f4a, DECK = 0x5c564c, GOLD = 0xc9a24a, GLOW = 0xffc94a;

/** 작은 말벌 드론: 앞이 +x */
function drone(K: Kit, body: THREE.Material, dark: THREE.Material, lamp: THREE.Material): void {
  K.add(new THREE.ConeGeometry(0.09, 0.42, 8).rotateZ(-Math.PI / 2), body, 0.05, 0, 0);
  K.add(box(0.16, 0.025, 0.5), body, -0.06, 0, 0, 0, 0.35, 0);
  K.add(box(0.12, 0.02, 0.5), dark, -0.07, 0.01, 0, 0, -0.35, 0);
  K.add(cylX(0.05, 0.06, 0.12, 8), dark, -0.18, 0, 0);
  K.add(new THREE.SphereGeometry(0.05, 8, 6), lamp, -0.25, 0, 0);
}

/** 덕트 팬: 고리 + 세 날개(돌아간다) + 아래 빛 원판 */
function fan(K: Kit, r: number, rot: number, m: { ivory: THREE.Material; gold: THREE.Material; dark: THREE.Material; lamp: THREE.Material }): void {
  K.add(new THREE.TorusGeometry(r, r * 0.16, 8, 28).rotateX(Math.PI / 2).scale(1, 1.6, 1), m.ivory, 0, 0, 0);
  K.add(new THREE.TorusGeometry(r * 1.02, r * 0.05, 6, 28).rotateX(Math.PI / 2), m.gold, 0, r * 0.22, 0);
  K.add(cyl(r * 0.2, r * 0.3, 12), m.dark, 0, 0, 0);
  for (let k = 0; k < 3; k++) K.add(box(r * 0.85, r * 0.04, r * 0.22), m.dark, Math.cos(rot + (k * TAU) / 3) * r * 0.5, 0.02, -Math.sin(rot + (k * TAU) / 3) * r * 0.5, 0.35, rot + (k * TAU) / 3, 0);
  for (let k = 0; k < 4; k++) K.add(box(r * 0.95, r * 0.05, r * 0.05), m.ivory, 0, -r * 0.12, 0, 0, (k * TAU) / 4 + 0.4, 0);   // 받침 살
  K.add(new THREE.CircleGeometry(r * 0.8, 20).rotateX(Math.PI / 2), m.lamp, 0, -r * 0.2, 0);
}

function build(ph: number): THREE.Group {
  const t = loopOf(ph), a = t * TAU;
  const g = new THREE.Group();
  const ivory = steel(IVORY, 0.42, 0.25), ivory2 = steel(IVORY2, 0.5, 0.3), dark = steel(DARK, 0.6, 0.4), deck = steel(DECK, 0.75, 0.2), gold = steel(GOLD, 0.32, 0.75);
  const flick = 1 + 0.16 * Math.sin(a * 3) + 0.08 * Math.sin(a * 7 + 1);
  const lamp = glow(GLOW, 2.4 * flick), win = glow(0xffe2a8, 2.0), core = glow(0xfff0c8, 3.2 * flick), runway = glow(GLOW, 3);
  const flame = plume(0xffb347, 0.32), flameIn = plume(0xffe6a8, 0.45), lift = plume(0xffd27a, 0.14);
  const glass = kit(new THREE.MeshStandardMaterial({ color: 0xbfe8e0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38, emissive: 0x7fd8c8, emissiveIntensity: 0.25, depthWrite: false }));
  const leaf = kit(new THREE.MeshStandardMaterial({ color: 0x6fae52, roughness: 0.85, metalness: 0, flatShading: true }));
  const leaf2 = kit(new THREE.MeshStandardMaterial({ color: 0x4f8d3e, roughness: 0.85, metalness: 0, flatShading: true }));
  const FM = { ivory, gold, dark, lamp };
  const K = new Kit(), P = new Kit();
  const Y = 2.5;
  // 천천히 좌우로 기울며 떠 있다
  K.push(0, Y + Math.sin(a) * 0.06, 0, Math.sin(a) * 0.05, 0, Math.sin(a * 2) * 0.015);
  P.push(0, Y + Math.sin(a) * 0.06, 0, Math.sin(a) * 0.05, 0, Math.sin(a * 2) * 0.015);

  // ── 1. 선체 ──
  K.part(); K.add(loft([
    { x: -3.0, top: 0.32, bot: -0.3, dw: 0.85, w: 0.95, kw: 0.45, m: 0.02 },
    { x: -1.6, top: 0.42, bot: -0.5, dw: 1.05, w: 1.15, kw: 0.55, m: 0.02 },
    { x: 1.1, top: 0.42, bot: -0.48, dw: 1.0, w: 1.1, kw: 0.52, m: 0.02 },
    { x: 2.55, top: 0.34, bot: -0.28, dw: 0.62, w: 0.7, kw: 0.3, m: 0.04 },
    { x: 3.35, top: 0.18, bot: -0.08, dw: 0.14, w: 0.18, kw: 0.06, m: 0.06 },
  ]), ivory);
  K.part(); K.add(loft([
    { x: -2.6, top: -0.3, bot: -0.68, dw: 0.5, w: 0.5, kw: 0.28, m: -0.5 },
    { x: 1.4, top: -0.3, bot: -0.66, dw: 0.48, w: 0.48, kw: 0.26, m: -0.5 },
    { x: 2.4, top: -0.2, bot: -0.4, dw: 0.2, w: 0.22, kw: 0.1, m: -0.3 },
  ]), ivory2);
  for (const s of [-1, 1]) {
    K.part();
    K.add(box(5.2, 0.06, 0.04), gold, -0.1, 0.05, s * 1.1);                                              // 금빛 허리띠
    for (let i = 0; i < 9; i++) K.add(box(0.14, 0.05, 0.02), win, -2.4 + i * 0.55, -0.12, s * 1.06);   // 창
    for (let i = 0; i < 4; i++) K.add(rbox(0.6, 0.22, 0.06, 0.03), ivory2, -2.2 + i * 1.05, -0.3, s * 0.9);
  }
  // ── 2. 비행 갑판 + 활주로 등 (앞으로 흐른다) ──
  K.part(); K.add(rbox(5.0, 0.06, 1.75, 0.02), deck, -0.15, 0.45, 0);
  K.add(box(4.6, 0.012, 0.03), gold, -0.1, 0.485, 0.62);
  K.add(box(4.6, 0.012, 0.03), gold, -0.1, 0.485, -0.62);
  for (let i = 0; i < 9; i++) {
    const x = -2.4 + ((i + t) % 9) * 0.55;
    K.add(box(0.22, 0.015, 0.05), runway, x, 0.49, 0);
    K.add(box(0.05, 0.015, 0.05), lamp, x, 0.49, 0.78); K.add(box(0.05, 0.015, 0.05), lamp, x, 0.49, -0.78);
  }
  // 뱃머리 격납고 입구: 어두운 아가리 속 금빛
  K.part(); K.add(rbox(0.3, 0.3, 1.1, 0.04), dark, 2.55, 0.22, 0);
  K.add(box(0.02, 0.18, 0.95), lamp, 2.71, 0.22, 0);
  for (let i = 0; i < 5; i++) K.add(box(0.03, 0.26, 0.03), dark, 2.72, 0.22, -0.4 + i * 0.2);

  // ── 3. 함교 탑 (우현) ──
  K.part();
  K.add(rbox(1.1, 0.45, 0.42, 0.08), ivory, -0.4, 0.7, 0.72);
  K.add(rbox(0.8, 0.35, 0.36, 0.07), ivory2, -0.45, 1.08, 0.72);
  K.add(rbox(0.5, 0.22, 0.42, 0.05), ivory, -0.4, 1.36, 0.72);
  K.add(box(0.04, 0.07, 0.36), win, -0.15, 1.38, 0.72);
  K.add(box(0.04, 0.07, 0.3), win, -0.04, 1.1, 0.72);
  for (const s of [-1, 1]) K.add(box(0.6, 0.05, 0.02), win, -0.45, 1.1, 0.72 + s * 0.19);
  K.add(box(0.9, 0.04, 0.02), gold, -0.4, 0.85, 0.94);
  K.part(); K.rod(V(-0.5, 1.45, 0.72), V(-0.5, 2.25, 0.72), 0.04, 0.02, dark);
  K.add(new THREE.SphereGeometry(0.05, 8, 6), lamp, -0.5, 2.28, 0.72);
  K.push(-0.5, 1.8, 0.72, 0, a, 0);
  K.add(box(0.05, 0.12, 0.5), gold, 0.06, 0, 0, 0, 0, -0.3);
  K.pop();

  // ── 4. 하늘정원: 뒤 갑판의 유리 온실, 속에 나무들 ──
  K.part();
  K.add(cyl(0.62, 0.08, 28), gold, -1.85, 0.52, -0.3);
  K.add(cyl(0.58, 0.04, 28), leaf2, -1.85, 0.57, -0.3);
  K.part(); K.add(new THREE.ConeGeometry(0.12, 0.38, 6), leaf2, -1.75, 0.78, -0.45);
  K.part(); K.add(new THREE.IcosahedronGeometry(0.17, 0), leaf, -2.05, 0.74, -0.2);
  K.part(); K.add(new THREE.IcosahedronGeometry(0.13, 0), leaf, -1.62, 0.7, -0.12);
  K.part(); K.add(new THREE.IcosahedronGeometry(0.11, 0), leaf2, -2.0, 0.68, -0.55);
  K.add(new THREE.SphereGeometry(0.6, 24, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.72, 1), glass, -1.85, 0.58, -0.3);
  for (let k = 0; k < 4; k++) K.add(new THREE.TorusGeometry(0.6, 0.012, 4, 24, Math.PI).rotateY((k * Math.PI) / 4).scale(1, 0.72, 1), gold, -1.85, 0.58, -0.3);

  // ── 5. 날개 + 덕트 팬 넷 ──
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape([[0.9, 0], [-1.3, 0], [-1.0, 1.0], [0.1, 1.0]].map(([x, z]) => new THREE.Vector2(x, z)));
    K.part(); K.add(new THREE.ExtrudeGeometry(wing, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).rotateX(Math.PI / 2).scale(1, 1, s), ivory, 0, 0.05, s * 0.95);
    K.add(box(1.2, 0.03, 0.04), gold, -0.45, 0.09, s * 1.92);
    for (let i = 0; i < 3; i++) K.add(box(0.12, 0.03, 0.02), lamp, -0.9 + i * 0.4, 0.09, s * 1.95);
    K.part(); K.push(-0.45, 0.02, s * 2.35); fan(K, 0.5, s * t * (TAU / 3) * 2, FM); K.pop();
    K.part(); K.add(rbox(0.5, 0.08, 0.5, 0.03), ivory2, -2.3, -0.05, s * 1.15);
    K.part(); K.push(-2.35, -0.02, s * 1.58); fan(K, 0.36, -s * t * (TAU / 3) * 2 + 0.5, FM); K.pop();
    P.add(new THREE.ConeGeometry(0.42, 0.7, 16, 1, true).rotateX(Math.PI), lift, -0.45, -0.45, s * 2.35);
    P.add(new THREE.ConeGeometry(0.3, 0.55, 16, 1, true).rotateX(Math.PI), lift, -2.35, -0.38, s * 1.58);
  }

  // ── 6. 쌍발 주 엔진 + 불꽃 ──
  for (const s of [-1, 1]) {
    K.part();
    K.add(cylX(0.3, 0.24, 0.6, 18), ivory2, -3.05, 0.05, s * 0.45);
    K.add(new THREE.TorusGeometry(0.25, 0.035, 6, 18).rotateY(Math.PI / 2), gold, -3.36, 0.05, s * 0.45);
    K.add(new THREE.CircleGeometry(0.22, 18).rotateY(-Math.PI / 2), core, -3.37, 0.05, s * 0.45);
    const L = 0.8 + 0.25 * Math.sin(a * 3 + s) + 0.1 * Math.sin(a * 8 + s);
    P.add(new THREE.ConeGeometry(0.2, L, 14, 1, true).rotateZ(Math.PI / 2), flame, -3.38 - L / 2, 0.05, s * 0.45);
    P.add(new THREE.ConeGeometry(0.1, L * 0.6, 10, 1, true).rotateZ(Math.PI / 2), flameIn, -3.38 - L * 0.3, 0.05, s * 0.45);
  }
  // 꼬리 지느러미 둘 (밖으로 벌어짐)
  for (const s of [-1, 1]) { K.part(); K.add(rbox(0.75, 0.55, 0.05, 0.02), ivory, -2.6, 0.7, s * 0.55, s * 0.4, 0, 0.3); K.add(box(0.5, 0.03, 0.06), lamp, -2.75, 0.95, s * 0.66, s * 0.4, 0, 0.3); }

  // ── 7. 점 방어 기관포 셋 (천천히 돈다) ──
  for (const [x, y, z, k] of [[1.9, 0.48, 0.55, 0], [1.9, 0.48, -0.55, 2], [0.4, -0.68, 0, 4]] as const) {
    K.part();
    const down = y < 0;
    K.push(x, y, z, down ? Math.PI : 0, Math.sin(a + k) * 0.6, 0);
    K.add(cyl(0.13, 0.06, 12), dark, 0, 0.03, 0);
    K.add(new THREE.SphereGeometry(0.12, 12, 8, 0, TAU, 0, Math.PI / 2), ivory2, 0, 0.06, 0);
    for (const dz of [-0.04, 0.04]) K.add(cylX(0.025, 0.02, 0.36, 8), dark, 0.22, 0.1, dz);
    K.pop();
  }
  K.pop(); P.pop();
  K.into(g); P.into(g, true);

  // ── 8. 둘레를 도는 말벌 드론 넷 (몸집 계산에서 뺀다) ──
  const D = new Kit();
  for (let i = 0; i < 4; i++) {
    const ang = a + (i * TAU) / 4, rx = 3.3, rz = 2.6;
    const x = Math.cos(ang) * rx, z = -Math.sin(ang) * rz, y = Y + 0.9 + Math.sin(ang * 2 + i) * 0.35 + (i % 2) * 0.3;
    const yaw = Math.atan2(rz * Math.cos(ang), -rx * Math.sin(ang));    // 진행 방향(접선)
    D.part(); D.push(x, y, z, 0, yaw, 0, 1.25); D.push(0, 0, 0, -0.45, 0, 0); drone(D, ivory, dark, lamp); D.pop(); D.pop();
  }
  D.into(g, true);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { srp_carrier: build };
