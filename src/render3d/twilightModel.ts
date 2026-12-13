/**
 * 아스테르의 기함 '트와일라잇' 모형 (길이 약 23, 앞이 +x, 위가 +y).
 * 겹겹의 선체·계단식 장갑판·자잘한 장비(그리블)·지휘탑·쌍열 포탑·날개·격납고·안테나·작은 창,
 * 뒤쪽 큰 엔진 뭉치(노즐 여섯)와 엔진 불꽃, 주위를 도는 호위기 넷.
 * 움직이지 않는 부품은 재질마다 한 덩어리로 합쳐 그리기 횟수를 줄인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Twilight {
  root: THREE.Group;
  glows: THREE.MeshStandardMaterial[];
  lights: THREE.Mesh[];
  tick(realTime: number, dt: number, flash: number): void;
  dispose(): void;
}

const HULL = 0x8c7866, DARK = 0x3a2c26, PLATE = 0xb4a28c, BRONZE = 0x9a7a58, STEEL = 0x5e4e44;

/** 같은 씨앗이면 늘 같은 모양 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 선체 단면: 윗판(dw) · 허리(w, 높이 m) · 밑판(kw) 의 육각 */
interface Sec { x: number; top: number; bot: number; dw: number; w: number; kw: number; m: number }

function loft(secs: Sec[]): THREE.BufferGeometry {
  const ring = (s: Sec): THREE.Vector3[] => [
    new THREE.Vector3(s.x, s.top, -s.dw), new THREE.Vector3(s.x, s.top, s.dw), new THREE.Vector3(s.x, s.m, s.w),
    new THREE.Vector3(s.x, s.bot, s.kw), new THREE.Vector3(s.x, s.bot, -s.kw), new THREE.Vector3(s.x, s.m, -s.w),
  ];
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const rings = secs.map(ring);
  for (let k = 0; k + 1 < rings.length; k++) {
    const a = rings[k], b = rings[k + 1];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]);
    }
  }
  const cap = (r: THREE.Vector3[], back: boolean) => {
    const c = r.reduce((p, v) => p.add(v), new THREE.Vector3()).multiplyScalar(1 / 6);
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; if (back) tri(c, r[j], r[i]); else tri(c, r[i], r[j]); }
  };
  cap(rings[0], true); cap(rings[rings.length - 1], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 단면 사이를 x 로 보간 */
function secAt(secs: Sec[], x: number): Sec {
  if (x <= secs[0].x) return secs[0];
  for (let i = 0; i + 1 < secs.length; i++) {
    const a = secs[i], b = secs[i + 1];
    if (x <= b.x) {
      const k = (x - a.x) / (b.x - a.x), l = (p: number, q: number) => p + (q - p) * k;
      return { x, top: l(a.top, b.top), bot: l(a.bot, b.bot), dw: l(a.dw, b.dw), w: l(a.w, b.w), kw: l(a.kw, b.kw), m: l(a.m, b.m) };
    }
  }
  return secs[secs.length - 1];
}

/** 합칠 조각 모음: 조각마다 색을 꼭짓점에 굽는다 */
class Bin {
  parts: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(1, 1, 1);
  constructor(private rand: () => number, private jitter = 0.06) {}
  add(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void {
    let geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s);
    geo.applyMatrix4(this.m);
    const c = new THREE.Color(color);
    const j = 1 + (this.rand() - 0.5) * 2 * this.jitter;
    c.multiplyScalar(j);
    const n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(geo);
  }
  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  /** a 에서 b 까지 이어진 가는 막대 */
  strip(color: number, a: THREE.Vector3, b: THREE.Vector3, t: number, h = t): void {
    const d = b.clone().sub(a), len = d.length();
    const g = new THREE.BoxGeometry(len, h, t);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    const mid = a.clone().add(b).multiplyScalar(0.5);
    g.applyQuaternion(q);
    this.add(g, color, mid.x, mid.y, mid.z);
  }
  /** x 축으로 누운 원통 (r0: -x 쪽, r1: +x 쪽) */
  tube(color: number, r0: number, r1: number, len: number, x: number, y: number, z: number, seg = 8): void {
    this.add(new THREE.CylinderGeometry(r1, r0, len, seg), color, x, y, z, 0, 0, -Math.PI / 2);
  }
  merge(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return g;
  }
}

/** (x,z) 평면의 다각형을 두께 h 만큼 아래로 민 판 */
function slab(pts: [number, number][], h: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
}

function gradTex(stops: [number, string][], w = 4, h = 64): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  const gr = ctx.createLinearGradient(0, 0, 0, h);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function radialTex(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export function buildTwilight(accent: number): Twilight {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(0.88);
  root.add(body);
  const rand = rng(7331);
  const acc = new THREE.Color(accent);
  const hot = acc.clone().lerp(new THREE.Color(1, 0.97, 0.9), 0.6);

  // ── 재질 ──
  const armor = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0.55, flatShading: true, fog: false });
  const glow = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.6, roughness: 0.4, fog: false });
  const win = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe6c0, emissiveIntensity: 2.4, roughness: 0.4, fog: false });
  const plumeAlpha = gradTex([[0, '#000'], [0.55, '#333'], [0.88, '#bbb'], [1, '#fff']]);
  const halo = radialTex();
  const fxMat = (color: THREE.Color, opacity: number, map?: THREE.Texture, alphaMap?: THREE.Texture) => new THREE.MeshBasicMaterial({
    color, map: map ?? null, alphaMap: alphaMap ?? null, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
  });

  const A = new Bin(rand), G = new Bin(rand, 0), W = new Bin(rand, 0);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ── 1. 주 선체 (세 겹) ──
  const H1: Sec[] = [
    { x: -10, top: 0.9, bot: -1.25, dw: 1.5, w: 2.3, kw: 1.0, m: -0.1 },
    { x: -6, top: 1.0, bot: -1.6, dw: 1.7, w: 2.6, kw: 1.1, m: -0.15 },
    { x: 0, top: 0.95, bot: -1.5, dw: 1.6, w: 2.4, kw: 1.0, m: -0.15 },
    { x: 5, top: 0.8, bot: -1.2, dw: 1.2, w: 1.9, kw: 0.8, m: -0.1 },
    { x: 9, top: 0.55, bot: -0.8, dw: 0.62, w: 1.1, kw: 0.45, m: -0.05 },
    { x: 11.6, top: 0.22, bot: -0.32, dw: 0.1, w: 0.28, kw: 0.08, m: -0.02 },
  ];
  A.add(loft(H1), HULL);
  const H2: Sec[] = [
    { x: -9.4, top: 1.6, bot: 0.85, dw: 1.0, w: 1.38, kw: 1.3, m: 1.15 },
    { x: 3, top: 1.52, bot: 0.85, dw: 0.92, w: 1.25, kw: 1.2, m: 1.12 },
    { x: 6.8, top: 1.0, bot: 0.7, dw: 0.3, w: 0.52, kw: 0.5, m: 0.88 },
  ];
  A.add(loft(H2), PLATE);
  const H3: Sec[] = [
    { x: -8.2, top: 2.25, bot: 1.5, dw: 0.72, w: 1.0, kw: 1.0, m: 1.85 },
    { x: -2.6, top: 2.12, bot: 1.5, dw: 0.6, w: 0.86, kw: 0.86, m: 1.82 },
    { x: -1.0, top: 1.62, bot: 1.5, dw: 0.28, w: 0.48, kw: 0.48, m: 1.56 },
  ];
  A.add(loft(H3), HULL);
  // 뱃머리 아래 충각 (용골이 앞으로 뻗음)
  A.add(loft([
    { x: 4, top: -0.6, bot: -1.45, dw: 0.5, w: 0.7, kw: 0.3, m: -1.0 },
    { x: 10.5, top: -0.25, bot: -0.7, dw: 0.25, w: 0.3, kw: 0.12, m: -0.45 },
    { x: 12.6, top: -0.18, bot: -0.3, dw: 0.04, w: 0.06, kw: 0.03, m: -0.24 },
  ]), STEEL);
  // 아래 용골과 배 밑 장갑
  A.add(loft([
    { x: -9.2, top: -1.1, bot: -1.75, dw: 0.95, w: 1.0, kw: 0.6, m: -1.4 },
    { x: 4.5, top: -1.0, bot: -1.6, dw: 0.75, w: 0.8, kw: 0.5, m: -1.3 },
  ]), DARK);

  // ── 2. 계단식 장갑판 (옆구리 위·아래 두 줄, 어긋나게) ──
  for (const s of [-1, 1]) {
    let row = 0;
    for (let x = -9.4; x < 9.4; x += 1.05, row++) {
      const sc = secAt(H1, x), hgt = sc.top - sc.m;
      if (hgt < 0.3) continue;
      const tilt = Math.atan2(sc.dw - sc.w, hgt);
      const y = sc.m + hgt * 0.5, z = (sc.w + sc.dw) / 2 + 0.06;
      const len = 0.92 + (row % 3 === 0 ? 0.08 : 0);
      A.box(row % 2 ? PLATE : BRONZE, len, hgt * 0.92, 0.1, x + 0.5, y, s * z, s * tilt);
      // 아래 장갑 (허리 아래 경사면)
      const lh = sc.m - sc.bot, lt = Math.atan2(sc.w - sc.kw, lh);
      if (lh > 0.4 && x > -9 && x < 7.5) A.box(row % 2 ? STEEL : DARK, len * 0.95, lh * 0.7, 0.08, x + 0.5, sc.m - lh * 0.42, s * ((sc.w + sc.kw) / 2 + 0.05 + 0.1), s * lt);
    }
    // 허리 띠 (가장 넓은 곳에 각진 테) + 불빛 선
    for (let i = 0; i + 1 < H1.length; i++) {
      const a = H1[i], b = H1[i + 1];
      A.strip(DARK, V(a.x, a.m, s * (a.w + 0.05)), V(b.x, b.m, s * (b.w + 0.05)), 0.14, 0.16);
      if (b.x < 11) G.strip(0, V(a.x, a.m + 0.13, s * (a.w + 0.1)), V(b.x, b.m + 0.13, s * (b.w + 0.1)), 0.05, 0.05);
    }
    // 2단 옆선 불빛
    G.strip(0, V(-9.2, 1.2, s * 1.36), V(3, 1.17, s * 1.27), 0.04, 0.05);
    // 3단 창 띠
    G.strip(0, V(-8, 1.9, s * 0.99), V(-2.7, 1.86, s * 0.87), 0.035, 0.05);
  }

  // ── 3. 작은 창 줄 (1·2단 옆) ──
  for (const s of [-1, 1]) {
    for (const [yk, x0, x1] of [[0.32, -9, 8.2], [0.62, -8.6, 6]] as const) {
      for (let x = x0; x < x1; x += 0.28) {
        if (rand() < 0.28) continue;
        const sc = secAt(H1, x), y = sc.m + (sc.top - sc.m) * yk;
        const z = sc.w + (sc.dw - sc.w) * yk + 0.13;
        W.box(0xffffff, 0.12, 0.06, 0.03, x, y, s * z, s * Math.atan2(sc.dw - sc.w, sc.top - sc.m));
      }
    }
    for (let x = -9; x < 2.8; x += 0.24) {
      if (rand() < 0.3) continue;
      const sc = secAt(H2, x);
      W.box(0xffffff, 0.1, 0.05, 0.03, x, sc.bot + 0.15, s * (sc.kw + 0.02));
    }
  }

  // ── 4. 그리블: 갑판·옆구리의 자잘한 상자 ──
  const greeble = (n: number, x0: number, x1: number, secs: Sec[], zIn: number, zOutK: number, scale: number) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + rand() * (x1 - x0), sc = secAt(secs, x);
      const zo = sc.dw * zOutK, s = rand() < 0.5 ? -1 : 1;
      const z = s * (zIn + rand() * Math.max(0, zo - zIn));
      const w = (0.15 + rand() * 0.5) * scale, d = (0.12 + rand() * 0.35) * scale, h = (0.05 + rand() * 0.2) * scale;
      const c = [HULL, DARK, PLATE, STEEL, BRONZE][Math.floor(rand() * 5)];
      A.box(c, w, h, d, x, sc.top + h / 2, z);
    }
  };
  greeble(110, -9.6, 8.6, H1, 1.42, 0.97, 1);   // 1단 갑판 가장자리
  greeble(70, -9.2, 5.8, H2, 0.05, 0.9, 0.8);   // 2단 윗면
  greeble(36, -8, -2.8, H3, 0.05, 0.85, 0.7);   // 3단 윗면
  // 옆구리 배관 (가로 관)
  for (const s of [-1, 1]) {
    for (const [y, x0, x1] of [[0.02, -8.8, 6.5], [-0.5, -8, 4]] as const) {
      const a = secAt(H1, x0), b = secAt(H1, x1);
      A.strip(STEEL, V(x0, y, s * (Math.max(a.w, 0.3) + 0.02)), V(x1, y, s * (Math.max(b.w, 0.3) + 0.02)), 0.07, 0.07);
    }
    // 늑골 같은 세로 보강재
    for (let x = -9; x < 6; x += 1.5) {
      const sc = secAt(H1, x);
      A.box(DARK, 0.12, 0.6, 0.1, x, sc.m - 0.35, s * (sc.w - 0.08), s * Math.atan2(sc.w - sc.kw, sc.m - sc.bot));
    }
  }

  // ── 5. 지휘탑 ──
  const TX = -5.6;
  A.add(loft([
    { x: TX - 1.3, top: 3.4, bot: 2.1, dw: 0.5, w: 0.62, kw: 0.6, m: 2.8 },
    { x: TX + 0.6, top: 3.4, bot: 2.1, dw: 0.42, w: 0.55, kw: 0.6, m: 2.8 },
    { x: TX + 1.4, top: 2.6, bot: 2.1, dw: 0.25, w: 0.4, kw: 0.45, m: 2.4 },
  ]), PLATE);
  // 함교 (양옆으로 날개처럼 튀어나온 판)
  A.add(loft([
    { x: TX - 0.9, top: 3.95, bot: 3.35, dw: 0.9, w: 1.25, kw: 0.8, m: 3.7 },
    { x: TX + 0.5, top: 3.95, bot: 3.35, dw: 0.85, w: 1.2, kw: 0.75, m: 3.7 },
    { x: TX + 0.95, top: 3.75, bot: 3.4, dw: 0.6, w: 0.9, kw: 0.6, m: 3.62 },
  ]), HULL);
  A.add(loft([
    { x: TX - 0.7, top: 4.45, bot: 3.95, dw: 0.45, w: 0.55, kw: 0.55, m: 4.2 },
    { x: TX + 0.3, top: 4.4, bot: 3.95, dw: 0.4, w: 0.5, kw: 0.55, m: 4.2 },
  ]), PLATE);
  A.box(DARK, 0.6, 0.25, 0.6, TX - 0.3, 4.55, 0);
  // 함교 창 띠 (앞·옆 여러 줄)
  for (const [y, z] of [[3.72, 1.24], [3.6, 1.18]] as const) {
    for (const s of [-1, 1]) W.box(0xffffff, 1.3, 0.05, 0.03, TX - 0.2, y, s * z);
  }
  W.add(new THREE.BoxGeometry(0.04, 0.07, 1.7), 0xffffff, TX + 0.88, 3.66, 0, 0, 0, -0.4);
  W.add(new THREE.BoxGeometry(0.04, 0.06, 0.8), 0xffffff, TX + 0.32, 4.28, 0, 0, 0, -0.2);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) W.box(0xffffff, 1.6, 0.04, 0.03, TX - 0.3, 2.5 + k * 0.22, s * 0.62);
  // 탑 앞의 감지기 돔과 거리 측정기
  A.add(new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), PLATE, TX + 0.2, 4.6, 0.25);
  A.box(STEEL, 0.3, 0.2, 2.0, TX + 0.1, 4.05, 0);
  // 안테나 돛대
  A.add(new THREE.CylinderGeometry(0.04, 0.07, 2.6, 5), DARK, TX - 0.5, 5.9, 0);
  A.add(new THREE.CylinderGeometry(0.03, 0.05, 1.6, 5), DARK, TX - 0.1, 5.3, 0.3);
  A.add(new THREE.CylinderGeometry(0.03, 0.05, 1.3, 5), DARK, TX - 0.9, 5.1, -0.3);
  for (const y of [5.2, 5.75, 6.3]) A.box(DARK, 0.05, 0.05, 0.9 - (y - 5.2) * 0.4, TX - 0.5, y, 0);
  A.add(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 12), STEEL, TX - 0.5, 5.4, 0, 0.5, 0, 0.3);
  // 뒤 등지느러미
  A.add(new THREE.ExtrudeGeometry(new THREE.Shape([V(-10.3, 1.5, 0), V(-7.8, 1.5, 0), V(-8.9, 3.4, 0), V(-9.9, 3.6, 0)].map((v) => new THREE.Vector2(v.x, v.y))), { depth: 0.16, bevelEnabled: false }), HULL, 0, 0, -0.08);
  G.strip(0, V(-9.9, 3.5, 0), V(-8.85, 3.32, 0), 0.2, 0.06);

  // ── 6. 날개 (뒤로 젖힌 큰 판) · 앞 카나드 · 날개 끝 포드 ──
  for (const s of [-1, 1]) {
    const wing: [number, number][] = [[-1.2, 2.2], [-7.8, 2.2], [-9.2, 5.6], [-7.2, 5.6]].map(([x, z]) => [x, s * z]) as [number, number][];
    A.add(slab(wing, 0.24), BRONZE, 0, -0.35, 0);
    A.add(slab([[-2.2, s * 2.3], [-7.2, s * 2.3], [-8.0, s * 4.6], [-6.6, s * 4.6]], 0.1), PLATE, 0, -0.25, 0);
    // 날개 위 홈 선과 그리블
    for (let k = 0; k < 12; k++) {
      const zz = 2.5 + rand() * 2.6, u = (zz - 2.2) / 3.4;
      const xl = -1.2 - 6.0 * u - 0.5, xt = -7.8 - 1.4 * u + 0.5, x = xt + rand() * Math.max(0, xl - xt);
      A.box([DARK, STEEL, HULL][k % 3], 0.2 + rand() * 0.45, 0.08, 0.12 + rand() * 0.25, x, -0.31, s * zz);
    }
    G.strip(0, V(-1.3, -0.25, s * 2.25), V(-7.25, -0.25, s * 5.62), 0.05, 0.06);
    // 끝 포드 (작은 미사일 통)
    A.tube(STEEL, 0.28, 0.22, 3.4, -7.9, -0.36, s * 5.8, 8);
    A.add(new THREE.ConeGeometry(0.22, 0.6, 8), PLATE, -5.9, -0.36, s * 5.8, 0, 0, -Math.PI / 2);
    A.tube(DARK, 0.32, 0.3, 0.5, -9.6, -0.36, s * 5.8, 8);
    G.add(new THREE.CircleGeometry(0.22, 10), 0, -9.86, -0.36, s * 5.8, 0, -Math.PI / 2, 0);
    // 카나드
    A.add(slab([[5.6, s * 1.6], [3.4, s * 1.95], [2.8, s * 3.1], [3.8, s * 3.1]], 0.14), BRONZE, 0, -0.2, 0);
    G.strip(0, V(5.5, -0.28, s * 1.75), V(3.8, -0.28, s * 3.12), 0.04, 0.05);
    // 옆 스폰슨 (포탑 받침)
    for (const x of [-3.4, 1.2]) {
      const sc = secAt(H1, x);
      A.box(PLATE, 1.5, 0.34, 0.9, x, sc.top - 0.12, s * (sc.dw + 0.3));
      A.box(DARK, 1.2, 0.3, 0.5, x, sc.top - 0.45, s * (sc.dw + 0.35), s * 0.5);
    }
  }

  // ── 7. 배 밑 격납고 ──
  A.box(DARK, 3.6, 0.3, 1.5, 1.0, -1.72, 0);
  A.box(STEEL, 3.9, 0.12, 0.2, 1.0, -1.85, 0.82);
  A.box(STEEL, 3.9, 0.12, 0.2, 1.0, -1.85, -0.82);
  G.add(new THREE.PlaneGeometry(3.2, 1.1), 0, 1.0, -1.88, 0, Math.PI / 2, 0, 0);
  // 옆으로 열린 격납고 문 (위에서도 불빛이 보이도록)
  for (const s of [-1, 1]) {
    const sc = secAt(H1, 1.0);
    A.box(DARK, 2.6, 0.5, 0.1, 1.0, sc.m - 0.45, s * (sc.w - 0.05), s * 0.45);
    G.box(0, 2.2, 0.3, 0.04, 1.0, sc.m - 0.45, s * (sc.w - 0.0), s * 0.45);
  }

  // ── 8. 긴 안테나 가시 ──
  A.tube(DARK, 0.06, 0.02, 2.6, 13.6, -0.24, 0, 5);
  A.tube(DARK, 0.05, 0.02, 1.8, 11.2, 0.45, 0.35, 5);
  A.tube(DARK, 0.05, 0.02, 1.8, 11.2, 0.45, -0.35, 5);
  for (const s of [-1, 1]) {
    A.strip(DARK, V(-8.6, 2.2, s * 0.5), V(-12.5, 3.3, s * 1.1), 0.05);
    A.strip(DARK, V(-6.2, 4.3, s * 0.6), V(-7.8, 5.0, s * 1.6), 0.04);
  }

  // ── 9. 엔진 뭉치 ──
  const E: Sec[] = [
    { x: -10.2, top: 1.5, bot: -1.4, dw: 1.7, w: 2.5, kw: 1.3, m: 0.05 },
    { x: -11.8, top: 1.4, bot: -1.3, dw: 1.6, w: 2.4, kw: 1.2, m: 0.05 },
  ];
  A.add(loft(E), STEEL);
  A.add(loft([
    { x: -11.8, top: 1.3, bot: -1.2, dw: 1.5, w: 2.3, kw: 1.1, m: 0.05 },
    { x: -12.2, top: 1.2, bot: -1.1, dw: 1.4, w: 2.2, kw: 1.0, m: 0.05 },
  ]), DARK);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) A.box(k % 2 ? DARK : BRONZE, 0.3, 0.9, 0.08, -10.5 - k * 0.38, 0.2, s * 2.5, 0, 0, 0);
    G.strip(0, V(-10.3, 1.0, s * 2.0), V(-11.8, 0.95, s * 1.95), 0.05, 0.06);
    A.box(PLATE, 1.6, 0.25, 1.0, -11, 1.6, s * 1.0);
  }
  const NOZ: [number, number][] = [];
  for (const y of [0.6, -0.55]) for (const z of [-1.35, 0, 1.35]) NOZ.push([y, z]);
  for (const [y, z] of NOZ) {
    const big = z === 0 ? 1.15 : 1;
    A.tube(DARK, 0.66 * big, 0.5 * big, 1.1, -12.7, y, z, 12);
    A.tube(BRONZE, 0.69 * big, 0.68 * big, 0.12, -13.2, y, z, 12);
    G.add(new THREE.CircleGeometry(0.5 * big, 14), 0, -13.22, y, z, 0, -Math.PI / 2, 0);
  }

  // ── 합치기 ──
  const hullMesh = new THREE.Mesh(A.merge(), armor);
  const glowMesh = new THREE.Mesh(G.merge(), glow);
  const winMesh = new THREE.Mesh(W.merge(), win);
  body.add(hullMesh, glowMesh, winMesh);

  // ── 10. 포탑 (쌍열 포, 따로 돈다) ──
  const tb = new Bin(rand, 0.03);
  tb.add(new THREE.CylinderGeometry(0.5, 0.58, 0.18, 10), STEEL, 0, 0.09, 0);
  tb.add(loft([
    { x: -0.55, top: 0.48, bot: 0.16, dw: 0.32, w: 0.42, kw: 0.42, m: 0.34 },
    { x: 0.25, top: 0.48, bot: 0.16, dw: 0.3, w: 0.4, kw: 0.42, m: 0.34 },
    { x: 0.55, top: 0.32, bot: 0.16, dw: 0.24, w: 0.34, kw: 0.36, m: 0.26 },
  ]), PLATE);
  tb.box(DARK, 0.3, 0.08, 0.5, -0.3, 0.52, 0);
  for (const z of [-0.14, 0.14]) { tb.tube(DARK, 0.065, 0.05, 1.5, 1.2, 0.3, z, 6); tb.tube(STEEL, 0.085, 0.085, 0.25, 0.55, 0.3, z, 6); }
  const turretGeo = tb.merge();
  const flashGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const flashMat = fxMat(hot, 1);
  interface Turret { g: THREE.Group; base: number; amp: number; ph: number; fl: THREE.Mesh[] }
  const turrets: Turret[] = [];
  const turret = (x: number, y: number, z: number, s: number, base: number, amp: number, barbette = 0) => {
    if (barbette > 0) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * s, 0.62 * s, barbette, 10), armor);
      // 받침도 꼭짓점 색으로 칠한다
      const n = m.geometry.getAttribute('position').count, col = new Float32Array(n * 3), c = new THREE.Color(STEEL);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
      m.position.set(x, y + barbette / 2, z);
      body.add(m);
      y += barbette;
    }
    const g = new THREE.Group();
    g.position.set(x, y, z); g.scale.setScalar(s);
    g.add(new THREE.Mesh(turretGeo, armor));
    const fl: THREE.Mesh[] = [];
    for (const bz of [-0.14, 0.14]) {
      const f = new THREE.Mesh(flashGeo, flashMat);
      f.position.set(2.0, 0.3, bz); f.visible = false;
      g.add(f); fl.push(f);
    }
    body.add(g);
    turrets.push({ g, base, amp, ph: rand() * 6.28, fl });
  };
  turret(7.3, secAt(H1, 7.3).top, 0, 1.0, 0, 0.5);
  turret(4.5, secAt(H2, 4.5).top - 0.05, 0, 1.15, 0, 0.45, 0.25);
  turret(1.2, H2[1].top, 0, 1.25, 0, 0.4);
  turret(-2.1, 2.1, 0, 1.15, 0, 0.35, 0.12);
  turret(-7.0, 2.24, 0, 1.0, Math.PI, 0.4);
  for (const s of [-1, 1]) {
    for (const x of [-3.4, 1.2]) {
      const sc = secAt(H1, x);
      turret(x, sc.top + 0.05, s * (sc.dw + 0.3), 0.8, s * -0.9, 0.5);
    }
  }

  // ── 11. 엔진 불꽃 ──
  const plumeGeo = new THREE.ConeGeometry(1, 1, 14, 1, true);
  plumeGeo.translate(0, 0.5, 0); plumeGeo.rotateZ(Math.PI / 2); // 밑동이 0, 끝이 -x
  const outerMat = fxMat(acc, 0.85, undefined, plumeAlpha);
  const coreMat = fxMat(acc.clone().lerp(new THREE.Color(1, 0.95, 0.85), 0.4), 0.75, undefined, plumeAlpha);
  const plumes: { m: THREE.Mesh; len: number; r: number; ph: number }[] = [];
  for (const [y, z] of NOZ) {
    const big = z === 0 ? 1.15 : 1;
    for (const [mat, len, r] of [[outerMat, 5.5 * big, 0.55 * big], [coreMat, 2.6 * big, 0.3 * big]] as const) {
      const m = new THREE.Mesh(plumeGeo, mat);
      m.position.set(-13.25, y, z);
      m.renderOrder = 6;
      body.add(m);
      plumes.push({ m, len, r, ph: rand() * 10 });
    }
  }
  // 엔진 뒤 큰 빛무리
  const haloMat = new THREE.SpriteMaterial({ map: halo, color: acc, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.75 });
  const haloS = new THREE.Sprite(haloMat);
  haloS.position.set(-13.8, 0, 0); haloS.scale.setScalar(6.5); haloS.renderOrder = 6;
  body.add(haloS);

  // ── 12. 항해등 ──
  const lights: THREE.Mesh[] = [];
  const red = new THREE.MeshBasicMaterial({ color: 0xff4a3a, fog: false, toneMapped: false });
  const grn = new THREE.MeshBasicMaterial({ color: 0x6dff9a, fog: false, toneMapped: false });
  const wht = new THREE.MeshBasicMaterial({ color: 0xfff6e8, fog: false, toneMapped: false });
  const lampGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const lamp = (m: THREE.Material, x: number, y: number, z: number, s = 1) => {
    const l = new THREE.Mesh(lampGeo, m); l.position.set(x, y, z); l.scale.setScalar(s); body.add(l); lights.push(l); return l;
  };
  lamp(red, -7.3, -0.36, -6.2, 1.3); lamp(grn, -7.3, -0.36, 6.2, 1.3);
  lamp(wht, TX - 0.5, 7.25, 0); lamp(wht, 14.9, -0.24, 0); lamp(red, -9.9, 3.65, 0);
  lamp(wht, 2.9, -0.2, -3.15); lamp(wht, 2.9, -0.2, 3.15);

  // ── 13. 호위기 넷 ──
  const fb = new Bin(rand, 0.03);
  fb.add(loft([
    { x: -0.5, top: 0.1, bot: -0.08, dw: 0.08, w: 0.14, kw: 0.06, m: 0 },
    { x: 0.1, top: 0.12, bot: -0.08, dw: 0.08, w: 0.12, kw: 0.06, m: 0 },
    { x: 0.6, top: 0.02, bot: -0.02, dw: 0.01, w: 0.02, kw: 0.01, m: 0 },
  ]), PLATE);
  fb.add(slab([[0.15, 0.08], [-0.45, 0.6], [-0.55, 0.6], [-0.45, 0.08]], 0.03), BRONZE);
  fb.add(slab([[0.15, -0.08], [-0.45, -0.6], [-0.55, -0.6], [-0.45, -0.08]], 0.03), BRONZE);
  fb.box(DARK, 0.3, 0.2, 0.02, -0.38, 0.15, 0, 0, 0, 0.3);
  fb.box(0xfff0d8, 0.18, 0.05, 0.08, 0.12, 0.12, 0);
  const fighterGeo = fb.merge();
  const trailGeo = new THREE.ConeGeometry(1, 1, 6, 1, true);
  trailGeo.translate(0, 0.5, 0); trailGeo.rotateZ(Math.PI / 2);
  const trailMat = fxMat(hot, 0.9, undefined, plumeAlpha);
  const fighters: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    const hullF = new THREE.Mesh(fighterGeo, armor);
    const tr = new THREE.Mesh(trailGeo, trailMat);
    tr.position.x = -0.52; tr.scale.set(2.6, 0.07, 0.07); tr.renderOrder = 6;
    f.add(hullF, tr);
    f.scale.setScalar(1.25);
    root.add(f);
    fighters.push(f);
  }
  const SLOT = [[0, 0, 0], [-1.3, 0.35, -1.1], [-1.3, -0.25, 1.1], [-2.6, 0.5, 0.1]];

  root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });

  const glows = [glow];
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

  const tick = (t: number, _dt: number, flash: number) => {
    // 불빛 숨쉬기
    glow.emissiveIntensity = 1.3 + 0.3 * Math.sin(t * 2.6) + flash * 2.5;
    win.emissiveIntensity = 2.2 + 0.15 * Math.sin(t * 0.9);
    // 엔진 불꽃 흔들림
    for (const p of plumes) {
      const f = 1 + 0.09 * Math.sin(t * 37 + p.ph) + 0.06 * Math.sin(t * 23.3 + p.ph * 2) + flash * 0.25;
      p.m.scale.set(p.len * f, p.r * (0.95 + 0.05 * Math.sin(t * 41 + p.ph)), p.r * (0.95 + 0.05 * Math.sin(t * 41 + p.ph)));
    }
    outerMat.opacity = 0.6 + 0.1 * Math.sin(t * 29) + flash * 0.25;
    haloMat.opacity = 0.6 + 0.1 * Math.sin(t * 17) + flash * 0.3;
    // 포탑: 천천히 고개를 돌린다. 지원을 부르면 번갈아 쏜다
    turrets.forEach((tu, i) => {
      tu.g.rotation.y = tu.base + Math.sin(t * 0.23 + tu.ph) * tu.amp;
      const on = flash > 0.08 && ((t * 9 + i * 0.37) % 1) < 0.35;
      tu.fl.forEach((f, k) => {
        f.visible = on && (k === 0) === (((t * 9 + i * 0.37) % 1) < 0.18);
        if (f.visible) f.scale.set(1.6 + flash * 1.6, 0.8 + flash * 0.6, 0.8 + flash * 0.6);
      });
    });
    // 항해등: 붉은·푸른 등은 느리게, 흰 등은 두 번씩 번쩍
    lights.forEach((l, i) => {
      const m = l.material;
      if (m === wht) { const ph = (t * 0.8 + i * 0.29) % 1; l.visible = ph < 0.05 || (ph > 0.12 && ph < 0.17); }
      else l.visible = Math.sin(t * 2.2 + i * 1.7) > -0.2;
    });
    // 호위기: 함선 둘레 큰 타원을 대형을 지어 돈다
    const a = t * 0.28;
    fighters.forEach((f, i) => {
      const s = SLOT[i];
      const cx = Math.cos(a) * 15.5, cz = Math.sin(a) * 7.5, cy = 2.2 + Math.sin(a * 2) * 1.3;
      tmpA.set(-Math.sin(a) * 15.5, Math.cos(a * 2) * 2.6 * 0.28, Math.cos(a) * 7.5).normalize(); // 나아가는 방향
      tmpB.set(-tmpA.z, 0, tmpA.x); // 옆 방향
      const wob = Math.sin(t * 1.3 + i * 2) * 0.25;
      f.position.set(cx + tmpA.x * s[0] + tmpB.x * (s[2] + wob), cy + s[1] + Math.sin(t * 1.7 + i) * 0.15, cz + tmpA.z * s[0] + tmpB.z * (s[2] + wob));
      f.rotation.set(0, Math.atan2(-tmpA.z, tmpA.x), 0, 'YXZ');
      f.rotateZ(Math.asin(Math.max(-1, Math.min(1, tmpA.y))));
      f.rotateX(-0.45);
      const tr = f.children[1];
      tr.scale.x = 2.4 + 0.4 * Math.sin(t * 30 + i * 3);
    });
  };

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>(), ms = new Set<THREE.Material>();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => ms.add(x));
    });
    for (const g of geos) g.dispose();
    for (const m of ms) m.dispose();
    plumeAlpha.dispose(); halo.dispose();
  };

  return { root, glows, lights, tick, dispose };
}
