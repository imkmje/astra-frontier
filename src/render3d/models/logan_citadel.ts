/**
 * 로건 — 거대 전함 「바위성채」 (4.76 고도화).
 * 깎아 낸 바위 용골 위에 세운 떠다니는 강철 요새: 성가퀴를 두른 3단 선체, 층층이 솟은 지휘 망루,
 * 3연장 포탑 셋(앞 둘은 계단식), 옆구리 부포, 네 개의 부양 엔진 포드, 뒤쪽 세 줄 주 추진기.
 * 움직임(ph): 포탑이 천천히 좌우로 살피고, 레이더가 돌고, 깃발이 나부끼며, 엔진 불꽃이 깜빡이고,
 * 용골 아래 떨어져 나온 바위 조각들이 남빛 부양 고리를 따라 맴돈다.
 * 같은 재질 부품은 한 덩어리로 합쳐 그리기 횟수를 줄인다.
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
const stoneMat = (hex: number) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0.05, flatShading: true }));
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
/** 깎은 바위 덩어리: 각진 이십면체를 고정 무늬로 울퉁불퉁하게 */
function rock(sx: number, sy: number, sz: number, seed: number, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.16 * Math.sin(v.x * 5.1 + seed) * Math.cos(v.y * 4.3 - seed * 1.7) + 0.08 * Math.sin(v.z * 7.7 + seed * 3);
    p.setXYZ(i, v.x * sx * n, v.y * sy * n, v.z * sz * n);
  }
  g.computeVertexNormals(); return g;
}

/* 로건 도색: 청회색 요새 강철, 남빛 표시등 */
const HULL = 0x95a3b6, DARK = 0x4e5868, TRIM = 0xc4cfdd, STONE = 0x9c968c, STONE_D = 0x7a756e, GLOW = 0x4f7bff, BANNER = 0x2c4590;

/** 3연장 포탑 하나 (포탑 좌표: 원점이 회전축, 포신이 +x) */
function turret(K: Kit, m: { hull: THREE.Material; dark: THREE.Material; trim: THREE.Material; win: THREE.Material }, s: number, elev: number): void {
  K.add(cyl(0.42 * s, 0.14 * s, 24), m.dark, 0, 0.07 * s, 0);                                 // 회전 고리
  K.add(rbox(0.95 * s, 0.36 * s, 0.78 * s, 0.1 * s), m.hull, -0.05 * s, 0.3 * s, 0);          // 포탑 몸
  K.add(rbox(0.5 * s, 0.12 * s, 0.7 * s, 0.04 * s), m.trim, -0.18 * s, 0.52 * s, 0);          // 지붕 판
  K.add(box(0.06 * s, 0.1 * s, 0.6 * s), m.dark, 0.43 * s, 0.32 * s, 0);                       // 포 방패 이음
  K.add(cyl(0.07 * s, 0.14 * s, 10), m.dark, -0.32 * s, 0.64 * s, 0.22 * s);                  // 조준경
  K.add(box(0.03 * s, 0.03 * s, 0.1 * s), m.win, -0.25 * s, 0.66 * s, 0.22 * s);
  for (const dz of [-0.22, 0, 0.22]) {
    K.push(0.4 * s, 0.32 * s, dz * s, 0, 0, elev);
    K.add(cylX(0.07 * s, 0.055 * s, 1.15 * s, 12), m.dark, 0.58 * s, 0, 0);
    K.add(cylX(0.09 * s, 0.09 * s, 0.26 * s, 12), m.hull, 0.12 * s, 0, 0);                    // 포신 덮개
    K.add(cylX(0.075 * s, 0.075 * s, 0.1 * s, 12), m.trim, 1.13 * s, 0, 0);                  // 포구
    K.pop();
  }
}

function build(ph: number): THREE.Group {
  const t = loopOf(ph), a = t * TAU;
  const g = new THREE.Group();
  const hull = steel(HULL), dark = steel(DARK, 0.6, 0.35), trim = steel(TRIM, 0.45, 0.35);
  const stone = stoneMat(STONE), stoneD = stoneMat(STONE_D);
  const flick = 1 + 0.18 * Math.sin(a * 3) + 0.1 * Math.sin(a * 7 + 1);
  const eng = glow(GLOW, 2.6 * flick), win = glow(0x9ab8ff, 2.2), core = glow(0xb8ccff, 3.4 * flick);
  const flame = plume(0x4f74ff, 0.34), flameIn = plume(0x9fb8ff, 0.45), haze = plume(0x4f74ff, 0.16);
  const banner = kit(new THREE.MeshStandardMaterial({ color: BANNER, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
  const M = { hull, dark, trim, win };
  const K = new Kit(), P = new Kit();     // P: 불꽃·빛기둥 (몸집 계산에서 뺀다)
  const Y = 2.3;                                   // 갑판 아래 선체 허리 높이
  K.push(0, Y, 0); P.push(0, Y, 0);

  // ── 1. 바위 용골: 선체 밑에 깎아 붙인 거대한 바위, 아래로 뾰족 ──
  K.add(rock(2.8, 0.75, 1.3, 1.3), stone, -0.2, -0.75, 0);
  K.part(); K.add(rock(1.6, 0.6, 0.75, 4.1), stoneD, 0.2, -1.25, 0.05);
  K.add(rock(0.8, 0.5, 0.5, 7.7, 0), stoneD, -0.6, -1.65, -0.1);
  for (const [x, z, h, r] of [[-1.7, 0.35, 0.7, 0.22], [1.3, -0.3, 0.6, 0.2], [0.6, 0.45, 0.5, 0.16], [-1.1, -0.45, 0.55, 0.18]] as const)
    K.add(new THREE.ConeGeometry(r, h, 5).rotateX(Math.PI), stoneD, x, -1.05 - h * 0.4, z);
  // 바위에 박힌 남빛 부양 결정 줄기
  for (const [x, z, ry] of [[-0.9, 0.98, 0.2], [0.5, 1.02, -0.3], [-0.2, -1.0, 0.1], [1.4, -0.82, 0.5], [-1.9, -0.7, -0.4]] as const)
    K.add(box(0.5, 0.04, 0.05), eng, x, -0.8, z, 0, ry, 0.35);
  K.add(new THREE.TorusGeometry(1.05, 0.05, 6, 40).rotateX(Math.PI / 2).scale(1.9, 1, 1), eng, -0.2, -0.9, 0);   // 부양 고리

  // ── 2. 3단 선체 ──
  K.part(); K.add(loft([
    { x: -3.1, top: 0.25, bot: -0.45, dw: 0.95, w: 1.05, kw: 0.85, m: -0.1 },
    { x: -1.5, top: 0.3, bot: -0.55, dw: 1.08, w: 1.2, kw: 0.95, m: -0.1 },
    { x: 1.3, top: 0.3, bot: -0.55, dw: 1.05, w: 1.15, kw: 0.9, m: -0.1 },
    { x: 2.7, top: 0.22, bot: -0.42, dw: 0.6, w: 0.72, kw: 0.45, m: -0.12 },
    { x: 3.55, top: 0.12, bot: -0.3, dw: 0.08, w: 0.14, kw: 0.06, m: -0.14 },
  ]), dark);
  K.part(); K.add(loft([
    { x: -2.9, top: 0.62, bot: 0.25, dw: 0.82, w: 0.95, kw: 0.98, m: 0.42 },
    { x: 1.1, top: 0.62, bot: 0.25, dw: 0.8, w: 0.92, kw: 0.98, m: 0.42 },
    { x: 2.55, top: 0.5, bot: 0.2, dw: 0.36, w: 0.48, kw: 0.56, m: 0.36 },
  ]), hull);
  K.part(); K.add(loft([
    { x: -2.4, top: 0.92, bot: 0.6, dw: 0.55, w: 0.62, kw: 0.66, m: 0.76 },
    { x: 0.3, top: 0.92, bot: 0.6, dw: 0.52, w: 0.6, kw: 0.64, m: 0.76 },
    { x: 1.0, top: 0.7, bot: 0.6, dw: 0.3, w: 0.36, kw: 0.4, m: 0.64 },
  ]), trim);
  // 충각: 뱃머리 아래로 뻗은 쐐기
  K.part(); K.add(loft([
    { x: 2.0, top: -0.2, bot: -0.6, dw: 0.35, w: 0.45, kw: 0.2, m: -0.4 },
    { x: 3.9, top: -0.12, bot: -0.28, dw: 0.03, w: 0.05, kw: 0.02, m: -0.2 },
  ]), trim);
  // 옆구리 장갑 띠 + 창 줄
  for (const s of [-1, 1]) {
    K.part();
    K.add(box(4.6, 0.12, 0.05), trim, -0.2, 0.0, s * 1.17);
    K.add(box(4.3, 0.05, 0.02), win, -0.3, 0.12, s * 1.14);
    for (let i = 0; i < 7; i++) K.add(rbox(0.42, 0.3, 0.08, 0.03), hull, -2.6 + i * 0.68, -0.25, s * 1.13);   // 겹장갑 판
    for (let i = 0; i < 5; i++) K.add(box(0.12, 0.04, 0.02), win, -2.2 + i * 0.85, 0.46, s * 0.97);
  }
  // 성가퀴: 갑판 가장자리를 두른 요철 벽
  for (const s of [-1, 1]) { K.part(); for (let i = 0; i < 12; i++) K.add(box(0.16, 0.14, 0.1), trim, -2.75 + i * 0.42, 0.68, s * 0.86); }
  K.part(); for (let i = 0; i < 4; i++) K.add(box(0.1, 0.14, 0.16), trim, -2.92, 0.68, -0.6 + i * 0.4);
  // 네 귀퉁이 보루: 둥근 탑 + 톱니 머리 + 총안 빛
  for (const [x, z] of [[-2.55, 0.72], [-2.55, -0.72], [1.45, 0.78], [1.45, -0.78]] as const) {
    K.part(); K.add(cyl(0.24, 0.62, 16), hull, x, 0.75, z);
    K.add(cyl(0.29, 0.08, 16), trim, x, 1.08, z);
    for (let k = 0; k < 6; k++) K.add(box(0.1, 0.12, 0.1), trim, x + Math.cos((k * TAU) / 6) * 0.24, 1.17, z + Math.sin((k * TAU) / 6) * 0.24, 0, -(k * TAU) / 6, 0);
    K.add(box(0.03, 0.06, 0.1), win, x + 0.24, 0.9, z);
  }
  // 갑판 판 이음 (어두운 홈)
  K.part(); for (let i = 0; i < 9; i++) K.add(box(0.03, 0.01, 1.5), dark, -2.5 + i * 0.5, 0.925, 0);
  // 갑판 위 자잘한 장비
  for (const [x, z, w, d, h] of [[-0.3, 0.35, 0.3, 0.2, 0.1], [-0.2, -0.38, 0.22, 0.26, 0.12], [-2.3, 0.3, 0.3, 0.2, 0.08], [2.0, 0.25, 0.2, 0.16, 0.06], [2.0, -0.25, 0.2, 0.16, 0.06]] as const)
    { K.part(); K.add(rbox(w, h, d, 0.02), dark, x, 0.62 + h / 2 + (x < 1 && x > -2.4 ? 0.3 : 0), z); }

  // ── 3. 지휘 망루: 세 층 + 창 띠 + 레이더 돛대 ──
  K.part(); K.add(rbox(1.0, 0.42, 0.9, 0.08), hull, -1.25, 1.12, 0);
  K.add(rbox(0.78, 0.36, 0.74, 0.07), trim, -1.3, 1.5, 0);
  K.add(rbox(0.5, 0.3, 0.6, 0.06), hull, -1.25, 1.83, 0);
  K.add(box(0.04, 0.08, 0.7), win, -0.74, 1.18, 0);
  K.add(box(0.04, 0.08, 0.56), win, -0.9, 1.56, 0);
  K.add(box(0.04, 0.07, 0.42), win, -0.99, 1.88, 0);
  for (const s of [-1, 1]) K.add(box(0.62, 0.05, 0.03), win, -1.3, 1.56, s * 0.38);
  for (const s of [-1, 1]) K.add(rbox(0.36, 0.12, 0.24, 0.03), dark, -1.1, 1.95, s * 0.42);            // 망루 날개(견시대)
  K.part(); K.rod(V(-1.35, 1.95, 0), V(-1.35, 2.95, 0), 0.05, 0.025, dark);                                       // 돛대
  K.add(new THREE.TorusGeometry(0.16, 0.018, 6, 18).rotateX(Math.PI / 2), dark, -1.35, 2.45, 0);
  K.add(new THREE.SphereGeometry(0.06, 8, 6), win, -1.35, 2.98, 0);                                    // 꼭대기 표시등
  // 레이더: 돛대에서 돈다
  K.push(-1.35, 2.25, 0, 0, a, 0);
  K.add(box(0.05, 0.05, 0.62), trim, 0.08, 0, 0);
  K.add(box(0.03, 0.16, 0.62), dark, 0.12, 0.02, 0, 0, 0, -0.25);
  K.pop();
  // 깃발: 돛대 꼭대기 뒤로 나부낀다
  {
    const fg = new THREE.PlaneGeometry(0.75, 0.32, 8, 2); const p = fg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.375; p.setXYZ(i, -x, p.getY(i) - x * 0.12, Math.sin(x * 7 - a * 2) * 0.08 * x * 1.6); }
    fg.computeVertexNormals(); K.add(fg, banner, -1.38, 2.72, 0);
  }

  // ── 4. 포탑 셋: 앞 둘은 계단식, 뒤 하나는 뒤를 본다. 천천히 좌우로 살핀다 ──
  const sweep = (k: number) => Math.sin(a + k) * 0.22;
  K.part(); K.push(1.75, 0.62, 0, 0, sweep(0), 0); turret(K, M, 1, 0.04); K.pop();
  K.part(); K.add(cyl(0.38, 0.36, 18), dark, 0.75, 0.98, 0);                                                     // 계단 받침
  K.part(); K.push(0.75, 1.16, 0, 0, sweep(1.2), 0); turret(K, M, 1.05, 0.08 + 0.04 * Math.sin(a * 2)); K.pop();
  K.part(); K.push(-2.35, 0.92, 0, 0, Math.PI + sweep(2.5), 0); turret(K, M, 0.9, 0.05); K.pop();
  // 옆구리 부포 (쌍열)
  for (const s of [-1, 1]) for (const x of [-0.3, 1.0]) {
    K.part();
    K.add(new THREE.SphereGeometry(0.16, 12, 8, 0, TAU, 0, Math.PI / 2).rotateX(-s * Math.PI / 2), hull, x, 0.3, s * 1.0);
    for (const dy of [-0.05, 0.05]) K.add(cylX(0.03, 0.025, 0.5, 8), dark, x + 0.25, 0.3 + dy, s * 1.08);
  }

  // ── 5. 부양 엔진 포드 넷: 받침 날개 끝의 두꺼운 통, 아래로 남빛 ──
  for (const x of [-1.9, 1.1]) for (const s of [-1, 1]) {
    K.part(); K.add(rbox(0.5, 0.12, 0.6, 0.04), dark, x, -0.05, s * 1.35);                                     // 받침 날개
    K.add(cyl(0.34, 0.5, 20), hull, x, -0.15, s * 1.68);
    K.add(cyl(0.38, 0.08, 20), trim, x, 0.1, s * 1.68);
    K.add(cyl(0.28, 0.06, 20), dark, x, -0.42, s * 1.68);
    K.add(new THREE.TorusGeometry(0.27, 0.04, 6, 20).rotateX(Math.PI / 2), eng, x, -0.45, s * 1.68);
    K.add(cyl(0.18, 0.03, 16), core, x, -0.45, s * 1.68);
    for (let k = 0; k < 4; k++) K.add(box(0.03, 0.3, 0.02), dark, x + Math.cos(k * TAU / 4 + 0.4) * 0.35, -0.12, s * 1.68 + Math.sin(k * TAU / 4 + 0.4) * 0.35);
    // 아래로 쏘는 빛기둥 (깜빡임)
    const L = 0.6 + 0.15 * Math.sin(a * 3 + x + s);
    P.add(new THREE.ConeGeometry(0.26, L, 16, 1, true).rotateX(Math.PI), haze, x, -0.48 - L / 2, s * 1.68);
  }

  // ── 6. 뒤쪽 주 추진기 셋 + 불꽃 ──
  for (const [z, y, r] of [[0, 0.1, 0.36], [-0.62, -0.12, 0.27], [0.62, -0.12, 0.27]] as const) {
    K.part();
    K.add(cylX(r * 1.1, r * 0.9, 0.45, 18), dark, -3.25, y, z);
    K.add(new THREE.TorusGeometry(r * 0.95, 0.04, 6, 18).rotateY(Math.PI / 2), trim, -3.47, y, z);
    K.add(new THREE.CircleGeometry(r * 0.82, 18).rotateY(-Math.PI / 2), core, -3.48, y, z);
    const L = (0.9 + 0.3 * Math.sin(a * 3 + z * 4) + 0.12 * Math.sin(a * 8 + z)) * r * 3;
    P.add(new THREE.ConeGeometry(r * 0.78, L, 14, 1, true).rotateZ(Math.PI / 2), flame, -3.5 - L / 2, y, z);
    P.add(new THREE.ConeGeometry(r * 0.4, L * 0.6, 10, 1, true).rotateZ(Math.PI / 2), flameIn, -3.5 - L * 0.3, y, z);
  }
  // 꼬리 안정판
  for (const s of [-1, 1]) { K.part(); K.add(rbox(0.7, 0.5, 0.06, 0.02), hull, -2.8, 0.55, s * 0.7, s * 0.35, 0, 0.25); }
  K.pop();
  K.into(g); P.into(g, true);

  // ── 7. 용골 둘레를 맴도는 바위 조각 (몸집 계산에서 뺀다) ──
  const D = new Kit();
  for (let i = 0; i < 6; i++) {
    const ang = a + (i * TAU) / 6, R = 2.0 + (i % 2) * 0.35;
    const x = Math.cos(ang) * R * 1.3 - 0.2, z = Math.sin(ang) * R * 0.6, y = Y - 1.25 + Math.sin(ang * 2 + i) * 0.12;
    D.part(); D.add(rock(0.2 + (i % 3) * 0.06, 0.16, 0.18, i * 2.3, 0), i % 2 ? stone : stoneD, x, y, z, ang, i, 0);
    D.add(box(0.12, 0.02, 0.02), eng, x, y - 0.17, z, 0, -ang, 0);
  }
  D.into(g, true);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lgn_rockCitadel: build };
