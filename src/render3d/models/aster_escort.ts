/**
 * 아스테르 — 강하 호위정 (4.76 고도화).
 * 트와일라잇에서 내려온 작은 호위 함정: 겹겹의 청동 장갑판, 쐐기꼴 충각 뱃머리, 앞 갑판의 큰 쌍열 포탑,
 * 뒤 갑판의 작은 부포탑, 산호빛 창의 함교, 양옆의 강하 추진 포드(기울며 자세를 잡는다), 꼬리의 세 노즐과 방열판.
 * 움직임(ph): 강하 포드가 앞뒤로 기울고, 엔진 불꽃이 깜빡이고, 포탑이 좌우를 살피며, 돛대 표시등이 깜빡인다.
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

/* 아스테르 도색 (트와일라잇과 같은 색): 그을린 청동 선체, 산호빛 추진기 */
const HULL = 0x9a8470, DARK = 0x4a3a32, PLATE = 0xc4b29a, BRONZE = 0xa8845c, STEEL = 0x6a5a4e, CORAL = 0xff7b54;

/** 쌍열 주포탑 (원점이 회전축, 포신 +x) */
function twinTurret(K: Kit, m: { hull: THREE.Material; plate: THREE.Material; dark: THREE.Material; bronze: THREE.Material; lamp: THREE.Material }, elev: number, recoil: number): void {
  K.add(cyl(0.36, 0.12, 20), m.dark, 0, 0.06, 0);
  K.add(loft([
    { x: -0.42, top: 0.42, bot: 0.1, dw: 0.26, w: 0.36, kw: 0.36, m: 0.26 },
    { x: 0.2, top: 0.44, bot: 0.1, dw: 0.28, w: 0.38, kw: 0.38, m: 0.27 },
    { x: 0.42, top: 0.32, bot: 0.1, dw: 0.2, w: 0.3, kw: 0.32, m: 0.22 },
  ]), m.plate);
  K.add(box(0.5, 0.03, 0.3), m.bronze, -0.08, 0.445, 0);
  K.add(cyl(0.06, 0.1, 10), m.dark, -0.22, 0.5, 0.15);
  K.add(box(0.03, 0.03, 0.08), m.lamp, -0.16, 0.5, 0.15);
  for (const dz of [-0.13, 0.13]) {
    K.push(0.36, 0.26, dz, 0, 0, elev);
    K.add(cylX(0.08, 0.08, 0.2, 12), m.hull, 0.06, 0, 0);
    K.add(cylX(0.055, 0.045, 0.95, 12), m.dark, 0.5 - recoil, 0, 0);
    K.add(cylX(0.07, 0.07, 0.12, 12), m.bronze, 0.95 - recoil, 0, 0);
    K.pop();
  }
}

function build(ph: number): THREE.Group {
  const t = loopOf(ph), a = t * TAU;
  const g = new THREE.Group();
  const hull = steel(HULL, 0.5, 0.45), dark = steel(DARK, 0.6, 0.4), plate = steel(PLATE, 0.45, 0.4), bronze = steel(BRONZE, 0.35, 0.7), gun = steel(STEEL, 0.5, 0.5);
  const flick = 1 + 0.2 * Math.sin(a * 3) + 0.1 * Math.sin(a * 7 + 2);
  const lamp = glow(CORAL, 2.4 * flick), win = glow(0xffe0c0, 2.0), core = glow(0xffd2b0, 3.2 * flick);
  const blink = glow(CORAL, Math.sin(a * 2) > 0.3 ? 4 : 0.6);
  const flame = plume(0xff7b54, 0.34), flameIn = plume(0xffc49a, 0.45), lift = plume(0xff8a5c, 0.15);
  const TM = { hull, plate, dark: gun, bronze, lamp: win };
  const K = new Kit(), P = new Kit();
  const Y = 1.35;
  const pitch = Math.sin(a) * 0.035;
  K.push(0, Y, 0, 0, 0, pitch); P.push(0, Y, 0, 0, 0, pitch);

  // ── 1. 선체: 아래 용골 · 주 선체 · 윗 장갑 ──
  K.part(); K.add(loft([
    { x: -1.9, top: 0.0, bot: -0.42, dw: 0.62, w: 0.72, kw: 0.42, m: -0.2 },
    { x: -0.6, top: 0.0, bot: -0.5, dw: 0.74, w: 0.84, kw: 0.48, m: -0.22 },
    { x: 0.9, top: 0.0, bot: -0.45, dw: 0.64, w: 0.72, kw: 0.38, m: -0.2 },
    { x: 2.55, top: -0.08, bot: -0.26, dw: 0.05, w: 0.08, kw: 0.03, m: -0.16 },
  ]), dark);
  K.part(); K.add(loft([
    { x: -2.0, top: 0.32, bot: -0.02, dw: 0.6, w: 0.76, kw: 0.66, m: 0.12 },
    { x: -0.5, top: 0.38, bot: -0.02, dw: 0.68, w: 0.86, kw: 0.76, m: 0.14 },
    { x: 1.1, top: 0.34, bot: -0.02, dw: 0.5, w: 0.66, kw: 0.6, m: 0.12 },
    { x: 2.35, top: 0.16, bot: -0.04, dw: 0.06, w: 0.1, kw: 0.08, m: 0.05 },
  ]), hull);
  // 뱃머리 겹장갑 (쐐기 판 셋)
  for (const s of [-1, 1]) {
    K.part();
    for (let i = 0; i < 3; i++) K.add(rbox(0.7, 0.26, 0.05, 0.02), plate, 1.15 + i * 0.25, 0.1, s * (0.55 - i * 0.17), 0, s * 0.55, 0);
    for (let i = 0; i < 4; i++) K.add(rbox(0.6, 0.3, 0.06, 0.02), plate, -1.5 + i * 0.6, 0.08, s * (0.8 - (i === 3 ? 0.06 : 0)));   // 옆 장갑판
    K.add(box(2.6, 0.04, 0.03), bronze, -0.4, 0.26, s * 0.84);
    for (let i = 0; i < 4; i++) K.add(box(0.1, 0.04, 0.02), lamp, -1.3 + i * 0.55, -0.12, s * 0.8);
  }
  // 뱃머리 산호빛 띠 (아스테르 표식)
  for (const s of [-1, 1]) { K.part(); K.add(box(0.9, 0.05, 0.03), lamp, 1.55, 0.2, s * 0.36, 0, s * 0.42, 0); }
  // 윗 갑판 판 + 방열 홈
  K.part(); K.add(rbox(2.2, 0.08, 1.0, 0.03), plate, -0.4, 0.4, 0);
  for (let i = 0; i < 6; i++) K.add(box(0.03, 0.02, 0.9), dark, -1.35 + i * 0.36, 0.445, 0);

  // ── 2. 함교: 갑판 뒤쪽, 산호빛 창 ──
  K.part();
  K.add(rbox(0.75, 0.32, 0.62, 0.06), hull, -0.75, 0.6, 0);
  K.add(rbox(0.5, 0.22, 0.5, 0.05), plate, -0.8, 0.85, 0);
  K.add(box(0.04, 0.06, 0.48), win, -0.37, 0.66, 0);
  K.add(box(0.04, 0.05, 0.38), win, -0.54, 0.88, 0);
  for (const s of [-1, 1]) K.add(box(0.45, 0.04, 0.02), win, -0.78, 0.66, s * 0.31);
  K.part(); K.rod(V(-0.95, 0.95, 0), V(-0.95, 1.55, 0), 0.03, 0.015, gun);
  K.add(box(0.03, 0.03, 0.34), gun, -0.95, 1.3, 0);
  K.add(new THREE.SphereGeometry(0.05, 8, 6), blink, -0.95, 1.57, 0);
  for (const s of [-1, 1]) K.add(new THREE.SphereGeometry(0.025, 6, 4), blink, -0.95, 1.3, s * 0.17);

  // ── 3. 앞 쌍열 주포 + 뒤 부포 (좌우로 살핀다) ──
  K.part(); K.push(0.55, 0.38, 0, 0, Math.sin(a) * 0.25, 0); twinTurret(K, TM, 0.06, 0); K.pop();
  K.part(); K.push(-1.55, 0.42, 0, 0, Math.PI + Math.sin(a + 2) * 0.3, 0, 0.62); twinTurret(K, TM, 0.04, 0); K.pop();

  // ── 4. 강하 추진 포드 (양옆, 앞뒤로 기울며 자세를 잡는다) ──
  for (const s of [-1, 1]) {
    K.part(); K.add(rbox(0.5, 0.1, 0.36, 0.03), gun, -0.25, 0.05, s * 0.95);
    const tilt = Math.sin(a + (s > 0 ? 0 : 0.8)) * 0.22;
    K.part(); K.push(-0.25, 0.05, s * 1.22, 0, 0, tilt);
    K.add(cylX(0.2, 0.24, 0.85, 16), hull, 0, 0, 0);
    K.add(new THREE.SphereGeometry(0.2, 14, 10).scale(1.4, 1, 1), plate, 0.42, 0, 0);
    K.add(new THREE.TorusGeometry(0.22, 0.03, 6, 16).rotateY(Math.PI / 2), bronze, 0.15, 0, 0);
    K.add(new THREE.TorusGeometry(0.235, 0.03, 6, 16).rotateY(Math.PI / 2), bronze, -0.2, 0, 0);
    K.add(cyl(0.16, 0.06, 14), gun, 0, -0.22, 0);
    K.add(new THREE.CircleGeometry(0.14, 14).rotateX(Math.PI / 2), core, 0, -0.255, 0);
    K.add(new THREE.CircleGeometry(0.17, 14).rotateY(-Math.PI / 2), core, -0.43, 0, 0);
    K.pop();
    const L = 0.45 + 0.12 * Math.sin(a * 3 + s);
    P.push(-0.25, 0.05, s * 1.22, 0, 0, tilt);
    P.add(new THREE.ConeGeometry(0.15, L, 12, 1, true).rotateX(Math.PI), lift, 0, -0.26 - L / 2, 0);
    P.add(new THREE.ConeGeometry(0.15, L * 1.2, 12, 1, true).rotateZ(Math.PI / 2), flame, -0.45 - L * 0.6, 0, 0);
    P.pop();
  }

  // ── 5. 꼬리: 세 노즐 + 방열판 ──
  for (const [z, y, r] of [[0, 0.16, 0.22], [-0.38, 0.02, 0.15], [0.38, 0.02, 0.15]] as const) {
    K.part();
    K.add(cylX(r * 1.15, r * 0.95, 0.35, 16), gun, -2.1, y, z);
    K.add(new THREE.TorusGeometry(r, 0.025, 6, 16).rotateY(Math.PI / 2), bronze, -2.28, y, z);
    K.add(new THREE.CircleGeometry(r * 0.85, 16).rotateY(-Math.PI / 2), core, -2.29, y, z);
    const L = (0.9 + 0.3 * Math.sin(a * 3 + z * 6) + 0.12 * Math.sin(a * 8 + z)) * r * 3.2;
    P.add(new THREE.ConeGeometry(r * 0.8, L, 12, 1, true).rotateZ(Math.PI / 2), flame, -2.3 - L / 2, y, z);
    P.add(new THREE.ConeGeometry(r * 0.4, L * 0.6, 10, 1, true).rotateZ(Math.PI / 2), flameIn, -2.3 - L * 0.3, y, z);
  }
  for (const s of [-1, 1]) {
    K.part();
    K.add(rbox(0.45, 0.3, 0.04, 0.015), bronze, -1.75, 0.55, s * 0.5, s * 0.55, 0, 0.25);
    for (let i = 0; i < 3; i++) K.add(box(0.34, 0.02, 0.05), dark, -1.75, 0.47 + i * 0.08, s * (0.5 + 0.02 + i * 0.045), s * 0.55, 0, 0.25);
  }
  // 배 밑 부양 판 + 접힌 착륙 발톱
  K.part(); K.add(cyl(0.3, 0.05, 18), gun, -0.2, -0.52, 0);
  K.add(new THREE.CircleGeometry(0.24, 18).rotateX(Math.PI / 2), lamp, -0.2, -0.55, 0);
  for (const [x, s] of [[0.7, 1], [0.7, -1], [-1.3, 1], [-1.3, -1]] as const) { K.part(); K.add(rbox(0.3, 0.08, 0.08, 0.02), gun, x, -0.44, s * 0.3, s * 0.3, 0, 0.3); }
  P.add(new THREE.ConeGeometry(0.26, 0.5, 14, 1, true).rotateX(Math.PI), lift, -0.2, -0.8, 0);
  K.pop(); P.pop();
  K.into(g); P.into(g, true);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ast_escort: build };
