/**
 * 야누 부대 (위상: 두 층에 한 발씩 걸친 쌍둥이 병사). 앞이 +x, 위가 +y.
 * 위상 집안(오르·이온·미로)처럼 빛을 먹는 무광 검은 면이 조각조각 썰려 어긋나 있고, 틈으로 별빛 허공이 보인다.
 * 야누 병사만의 표시: 몸 전체의 윤곽이 반투명하게 한 겹 더, 옆으로 비껴 겹쳐 있다(두 몸이 반쯤 겹친 모습).
 *  - 빛의 층 (청록 솔기): 곧고 단단한 실루엣. 쌍둥이 창병(긴 창) · 결정 방패병(큰 결정 방패) · 위상 거신(결정 주먹 둘).
 *  - 그늘의 층 (자홍 솔기): 가늘고 긴 포신. 위상 사수(가는 장총) · 결정 포격수(긴 결정 포) · 그림자 거신(가는 탑과 도는 고리).
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { TAU, V, kitMat, lit, mesh, rod } from '../formKit';

const CYAN = 0x7fe9ff;
const MAGENTA = 0xff6ad5;

/** 무광 검은 면 */
const foldMat = (hex = 0x161b2a) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.2, flatShading: true }));
/** 빛나는 솔기 (사령관 강조색으로 바뀌지 않게 kit) */
const edgeMat = (hex: number, k = 1.4) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.2, metalness: 0.1, flatShading: true }));
/** 틈 속 별빛 허공 */
const voidMat = () => kitMat(new THREE.MeshStandardMaterial({ color: 0x03050c, emissive: 0x15265a, emissiveIntensity: 1.1, roughness: 1, metalness: 0 }));
/** 어긋나 겹친 윤곽: 반투명 한 겹 */
const ghostMat = (hex: number, op = 0.16) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.3, transparent: true, opacity: op, depthWrite: false, roughness: 0.6 }));
/** 결정 (방패·주먹·포신): 반쯤 비치는 빛나는 결정 */
const crystalMat = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true }));

type Look = { body: THREE.Material; seam: THREE.Material; hole: THREE.Material; star: THREE.Material; crystal: THREE.Material; hex: number };
const look = (hex: number, body = 0x161b2a): Look => ({ body: foldMat(body), seam: edgeMat(hex), hole: voidMat(), star: edgeMat(0xeafcff, 2.2), crystal: crystalMat(hex), hex });

const hoverY = (ph: number, base: number) => base + (ph >= 0 ? Math.sin(ph * TAU) * 0.05 : 0);
const hexP = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 6);

/** 별 점 n 개를 (x,y,z) 둘레 반지름 r 에 */
function stars(g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, r: number, n: number, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const a = seed + i * 2.4;
    g.add(lit(new THREE.OctahedronGeometry(0.025 + (i % 2) * 0.012, 0), m, x + Math.cos(a) * r, y + (((i * 7) % 3) - 1) * 0.015, z + Math.sin(a) * r));
  }
}

/**
 * 썰린 몸통: 아래에서 위로 조각들(윗반지름·아랫반지름)을 쌓는다. 조각마다 옆으로 조금 어긋나고, 틈에는 허공·솔기 고리·별.
 * 몸통 그룹을 돌려준다 (윤곽을 겹칠 때 이 그룹을 베낀다)
 */
function slicedBody(L: Look, pieces: Array<[number, number]>, y0: number, H: number, shift: number): THREE.Group {
  const g = new THREE.Group();
  const n = pieces.length, gap = H * 0.07, h = (H - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const [rt, rb] = pieces[i];
    const cy = y0 + h / 2 + i * (h + gap);
    const dz = (i % 2 ? 1 : -1) * shift;
    g.add(mesh(hexP(rt, rb, h), L.body, 0, cy, dz));
    if (i < n - 1) {
      const r = Math.min(rt, pieces[i + 1][1]);
      const gy = cy + h / 2 + gap / 2;
      g.add(mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, gap * 1.3, 6), L.hole, 0, gy, 0));
      g.add(lit(new THREE.TorusGeometry(r * 0.8, Math.max(0.012, r * 0.05), 3, 6).rotateX(Math.PI / 2), L.seam, 0, gy - gap * 0.3, dz));
      stars(g, L.star, 0, gy, 0, r * 0.7, 3, i * 1.3);
    }
  }
  return g;
}

/** 머리: 얼굴 없는 썰린 결정 (눈·입 없음). 앞면에 세로 솔기 한 줄 */
function head(g: THREE.Object3D, L: Look, y: number, r: number): void {
  g.add(mesh(new THREE.OctahedronGeometry(r, 0).scale(0.85, 1.2, 0.85), L.body, 0, y, 0));
  g.add(lit(new THREE.BoxGeometry(0.02, r * 1.6, 0.02), L.seam, r * 0.72, y, 0));
  stars(g, L.star, 0, y, 0, r * 0.45, 2, y);
}

/** 어긋나 겹친 윤곽: 몸(src)을 반투명하게 한 겹 더, 옆(+z)과 뒤(-x)로 비껴 놓는다 */
function ghost(g: THREE.Group, src: THREE.Object3D, hex: number, dz: number, dx = -0.06): void {
  const m = ghostMat(hex);
  const copy = src.clone(true);
  copy.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; });
  copy.position.x += dx; copy.position.z += dz;
  copy.scale.multiplyScalar(1.03);
  g.add(copy);
}

/** 발치 빛 고리 (육각) */
function footRing(g: THREE.Group, L: Look, r: number): void {
  g.add(lit(new THREE.RingGeometry(r * 0.85, r, 6).rotateX(-Math.PI / 2), L.seam, 0, 0.05, 0));
}

/* ───────────── 빛의 층 (청록) ───────────── */

/** 쌍둥이 창병: 곧게 선 썰린 몸 + 앞으로 내민 긴 창(결정 창끝) */
function spear(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const L = look(CYAN);
  const g = new THREE.Group(); const y = hoverY(ph, 0.35);
  const b = new THREE.Group(); b.position.x = k.n(0, -0.08, 0.2); b.rotation.set(0, k.n(0, -0.4, 0.3), k.n(0, 0.08, -0.16)); g.add(b);
  const sx = k.n(0, -0.38, 0.55);   // 창을 당겼다 찌른다
  b.add(slicedBody(L, [[0.16, 0.08], [0.2, 0.16], [0.22, 0.2]], y, 1.0, 0.025));
  head(b, L, y + 1.15, 0.12);
  // 어깨 판 (곧은 수평)
  b.add(mesh(new THREE.BoxGeometry(0.12, 0.05, 0.58), L.body, 0, y + 0.93, 0));
  b.add(lit(new THREE.BoxGeometry(0.13, 0.012, 0.6), L.seam, 0, y + 0.96, 0));
  // 긴 창: 몸 앞을 가로질러 앞으로 (+x)
  rod(b, V(-0.35 + sx, y + 0.7, 0.22), V(1.0 + sx, y + 0.78, 0.22), 0.022, 0.02, L.body, 6);
  b.add(lit(new THREE.OctahedronGeometry(0.09, 0).scale(2.2, 0.7, 0.7), L.crystal, 1.12 + sx, y + 0.79, 0.22));
  b.add(lit(new THREE.BoxGeometry(0.5, 0.012, 0.012), L.seam, 0.65 + sx, y + 0.77, 0.22));
  ghost(g, b, CYAN, -0.14);
  footRing(g, L, 0.32);
  return g;
}

/** 결정 방패병: 넓은 몸 + 앞에 세운 큰 육각 결정 방패 + 짧은 결정 칼 */
function shield(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const L = look(CYAN);
  const g = new THREE.Group(); const y = hoverY(ph, 0.3);
  const b = new THREE.Group(); b.position.x = k.n(0, -0.12, 0.2); b.rotation.z = k.n(0, 0.12, -0.2); g.add(b);
  b.add(slicedBody(L, [[0.26, 0.14], [0.32, 0.26], [0.3, 0.32]], y, 1.05, 0.03));
  head(b, L, y + 1.2, 0.13);
  // 큰 결정 방패: 세로로 긴 육각 판을 앞(+x)에 세웠다
  const sh = new THREE.Group(); sh.position.set(k.n(0.42, 0.32, 0.72), y + 0.62, 0); b.add(sh);
  sh.add(lit(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 6).scale(1, 1, 1.25).rotateZ(Math.PI / 2), L.crystal));
  sh.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 6).scale(1, 1, 1.25).rotateZ(Math.PI / 2), L.body, -0.05, 0, 0));
  sh.add(lit(new THREE.TorusGeometry(0.5, 0.02, 3, 6).scale(1, 1.25, 1).rotateY(Math.PI / 2), L.seam, 0.05, 0, 0));
  stars(sh, L.star, 0.06, 0, 0, 0.22, 4, 0.5);
  // 짧은 결정 칼 (방패 옆)
  rod(b, k.v(V(0.15, y + 0.5, -0.4), V(0.0, y + 0.8, -0.5), V(0.45, y + 0.55, -0.45)), k.v(V(0.55, y + 0.35, -0.48), V(-0.2, y + 1.18, -0.55), V(0.95, y + 0.5, -0.3)), 0.02, 0.012, L.seam, 5, true);
  ghost(g, b, CYAN, 0.16);
  footRing(g, L, 0.48);
  return g;
}

/** 위상 거신: 크게 썰린 네 조각 몸 + 양쪽 무거운 결정 주먹 + 머리 위 뜬 판 */
function titan(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const L = look(CYAN, 0x141826);
  const g = new THREE.Group(); const y = hoverY(ph, 0.45);
  const b = new THREE.Group(); b.rotation.set(0, k.n(0, -0.45, 0.5), k.n(0, 0.08, -0.2)); g.add(b);
  b.add(slicedBody(L, [[0.5, 0.32], [0.62, 0.5], [0.7, 0.62], [0.5, 0.7]], y, 2.2, 0.05));
  head(b, L, y + 2.45, 0.22);
  for (const s of [-1, 1]) {
    const sh = V(0.05, y + 1.9, s * 0.75), el = s > 0 ? k.v(V(0.35, y + 1.25, 0.9), V(-0.3, y + 1.6, 1.3), V(0.7, y + 1.45, 0.75)) : V(0.35, y + 1.25, -0.9), fi = s > 0 ? k.v(V(0.7, y + 0.75, 0.8), V(-0.45, y + 1.7, 1.85), V(1.3, y + 1.15, 0.15), V(0.7, y + 1.45, 1.5)) : k.v(V(0.7, y + 0.75, -0.8), V(0.8, y + 0.95, -0.7), V(0.45, y + 0.8, -0.95));
    b.add(mesh(new THREE.OctahedronGeometry(0.22, 0), L.body, sh.x, sh.y, sh.z));
    rod(b, sh, el, 0.11, 0.09, L.body, 6);
    rod(b, el, fi, 0.09, 0.08, L.body, 6);
    b.add(lit(new THREE.TorusGeometry(0.1, 0.015, 3, 6).rotateX(Math.PI / 2), L.seam, el.x, el.y, el.z));
    b.add(lit(new THREE.OctahedronGeometry(0.26, 0).scale(1.3, 1, 1), L.crystal, fi.x + 0.1, fi.y - 0.05, fi.z));
  }
  const t = ph >= 0 ? ph * TAU : 0;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + t * 0.2;
    const o = new THREE.Group(); o.position.set(Math.cos(a) * 0.55, y + 2.85 + 0.05 * Math.sin(t + i), Math.sin(a) * 0.55); b.add(o);
    o.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 6), L.body));
    o.add(lit(new THREE.TorusGeometry(0.14, 0.01, 3, 6).rotateX(Math.PI / 2), L.seam));
  }
  ghost(g, b, CYAN, 0.24, -0.1);
  footRing(g, L, 0.95);
  return g;
}

/* ───────────── 그늘의 층 (자홍) ───────────── */

/** 위상 사수: 가늘고 긴 몸 + 어깨에 걸친 아주 긴 가는 포신 */
function archer(ph: number): THREE.Group {
  const L = look(MAGENTA, 0x1a1424);
  const g = new THREE.Group(); const y = hoverY(ph, 0.4);
  const b = new THREE.Group(); g.add(b);
  b.add(slicedBody(L, [[0.1, 0.05], [0.13, 0.1], [0.12, 0.13]], y, 1.1, 0.02));
  head(b, L, y + 1.24, 0.1);
  // 긴 가는 포신: 어깨 높이에서 앞으로 길게
  rod(b, V(-0.3, y + 0.92, 0.12), V(1.15, y + 0.92, 0.12), 0.026, 0.016, L.body, 6);
  b.add(lit(new THREE.BoxGeometry(1.2, 0.01, 0.01), L.seam, 0.45, y + 0.945, 0.12));
  b.add(lit(new THREE.OctahedronGeometry(0.045, 0), L.crystal, 1.18, y + 0.92, 0.12));
  for (const x of [0.2, 0.55, 0.85]) b.add(lit(new THREE.TorusGeometry(0.035, 0.006, 3, 6).rotateY(Math.PI / 2), L.seam, x, y + 0.92, 0.12));
  ghost(g, b, MAGENTA, -0.12);
  footRing(g, L, 0.26);
  return g;
}

/** 결정 포격수: 낮게 웅크린 몸 + 등에서 앞으로 뻗은 긴 결정 포 (포구에 자홍 결정) */
function gunner(ph: number): THREE.Group {
  const L = look(MAGENTA, 0x1a1424);
  const g = new THREE.Group(); const y = hoverY(ph, 0.3);
  const b = new THREE.Group(); g.add(b);
  b.add(slicedBody(L, [[0.24, 0.14], [0.28, 0.24]], y, 0.7, 0.03));
  head(b, L, y + 0.85, 0.11);
  // 긴 포: 살짝 위로 든 육각 포신
  const gun = new THREE.Group(); gun.position.set(-0.1, y + 0.62, 0); gun.rotation.z = 0.12; b.add(gun);
  gun.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 6).rotateZ(-Math.PI / 2), L.body, 0.65, 0, 0));
  gun.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6).rotateZ(-Math.PI / 2), L.crystal, 0.65, 0.07, 0));
  for (const x of [0.1, 0.6, 1.1]) gun.add(lit(new THREE.TorusGeometry(0.095, 0.012, 3, 6).rotateY(Math.PI / 2), L.seam, x, 0, 0));
  gun.add(lit(new THREE.OctahedronGeometry(0.12, 0).scale(1.4, 1, 1), L.crystal, 1.45, 0, 0));
  // 받침 다리 둘
  for (const s of [-1, 1]) rod(b, V(0, y + 0.2, s * 0.2), V(0.3, 0.04, s * 0.35), 0.03, 0.02, L.body, 5);
  ghost(g, b, MAGENTA, 0.15);
  footRing(g, L, 0.42);
  return g;
}

/** 그림자 거신: 가늘고 높은 썰린 탑 + 앞으로 내민 가는 빛 지팡이 + 허리를 도는 자홍 고리 (곁의 아군을 고친다) */
function umbra(ph: number): THREE.Group {
  const L = look(MAGENTA, 0x171222);
  const g = new THREE.Group(); const y = hoverY(ph, 0.55);
  const b = new THREE.Group(); g.add(b);
  b.add(slicedBody(L, [[0.3, 0.14], [0.36, 0.3], [0.34, 0.36], [0.2, 0.34], [0.05, 0.2]], y, 2.6, 0.04));
  head(b, L, y + 2.8, 0.16);
  // 가는 빛 지팡이: 몸 앞에 길게
  rod(b, V(0.35, y + 0.1, -0.3), V(0.55, y + 2.4, -0.34), 0.025, 0.02, L.body, 6);
  b.add(lit(new THREE.OctahedronGeometry(0.11, 0).scale(1, 1.6, 1), L.crystal, 0.56, y + 2.55, -0.34));
  // 도는 고리 둘 (엇갈려)
  const t = ph >= 0 ? ph * TAU : 0;
  for (const [hy, R, tilt] of [[1.1, 0.7, 0.25], [1.8, 0.55, -0.3]] as const) {
    const o = new THREE.Group(); o.position.set(0, y + hy, 0); o.rotation.set(Math.PI / 2 - tilt, 0, t * 0.3); b.add(o);
    o.add(lit(new THREE.TorusGeometry(R, 0.018, 3, 36), L.seam));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; o.add(lit(new THREE.OctahedronGeometry(0.035, 0), L.star, Math.cos(a) * R, Math.sin(a) * R, 0)); }
  }
  ghost(g, b, MAGENTA, -0.22, -0.08);
  footRing(g, L, 0.8);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  jn_spear: spear, jn_shield: shield, jn_titan: titan,
  jn_archer: archer, jn_gunner: gunner, jn_umbra: umbra,
};
