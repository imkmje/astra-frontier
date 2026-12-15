/**
 * 아스테르의 기함 '트와일라잇' 모형 (앞이 +x, 위가 +y). 5.5: 전함꼴에서 태양족 모선 「일식 초승달」로.
 * 검은 초승달 선체가 해를 가린 검은 달(일식)을 품고, 둘레로 빛살이 돈다. 흑금 장갑의 틈에서 금빛이 새고,
 * 안쪽 벽의 격납 칸에서 금빛 파편꼴 함재기가 떠나 한 바퀴 돌고 돌아온다.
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


/** 같은 씨앗이면 늘 같은 모양 */
export function rng(seed: number): () => number {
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
export interface Sec { x: number; top: number; bot: number; dw: number; w: number; kw: number; m: number }

export function loft(secs: Sec[]): THREE.BufferGeometry {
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
export function secAt(secs: Sec[], x: number): Sec {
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
export class Bin {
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
  /** 이미 색을 구운 조각을 그대로 옮겨 넣는다 */
  place(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void {
    this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s);
    g.applyMatrix4(this.m);
    this.parts.push(g);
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
export function slab(pts: [number, number][], h: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
}

export function gradTex(stops: [number, string][], w = 4, h = 64): THREE.Texture {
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

export function radialTex(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

const BLACK = 0x1f1813, IRON = 0x352a21, DGOLD = 0x7a5c2c, GOLD = 0xc39a45;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Kit {
  root: THREE.Group; body: THREE.Group; rand: () => number;
  A: Bin; G: Bin; S: Bin;
  armor: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial; sun: THREE.MeshStandardMaterial;
  hot: THREE.Color; acc: THREE.Color; plumeAlpha: THREE.Texture; halo: THREE.Texture;
  fx(color: THREE.Color, opacity: number, alphaMap?: THREE.Texture): THREE.MeshBasicMaterial;
  ticks: ((t: number, flash: number) => void)[];
  lights: THREE.Mesh[];
  extra: (() => void)[];
}

function kit(accent: number, seed: number): Kit {
  const root = new THREE.Group(), body = new THREE.Group();
  body.scale.setScalar(0.88); root.add(body);
  const rand = rng(seed);
  const acc = new THREE.Color(accent);
  const hot = new THREE.Color(0xffd27a).lerp(new THREE.Color(1, 0.97, 0.9), 0.35);
  return {
    root, body, rand, A: new Bin(rand, 0.05), G: new Bin(rand, 0), S: new Bin(rand, 0),
    armor: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38, metalness: 0.78, flatShading: true, fog: false }),
    glow: new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.4, roughness: 0.4, fog: false }),
    sun: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffc457, emissiveIntensity: 2.6, roughness: 0.4, fog: false }),
    hot, acc, plumeAlpha: gradTex([[0, '#000'], [0.55, '#333'], [0.88, '#bbb'], [1, '#fff']]), halo: radialTex(),
    fx: (color, opacity, alphaMap) => new THREE.MeshBasicMaterial({ color, alphaMap: alphaMap ?? null, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }),
    ticks: [], lights: [], extra: [],
  };
}

/** 흑금 파편꼴 함재기: 검은 다이아몬드 몸통, 금빛 칼날 날개 둘, 가운데 빛 */
function shardGeo(rand: () => number): { hull: THREE.BufferGeometry; core: THREE.BufferGeometry } {
  const b = new Bin(rand, 0.03);
  const o = new THREE.OctahedronGeometry(0.3, 0); o.scale(2.3, 0.42, 0.62);
  b.add(o, BLACK);
  b.add(slab([[0.15, 0.1], [-0.62, 0.62], [-0.38, 0.14]], 0.03), GOLD, 0, 0.04, 0);
  b.add(slab([[0.15, -0.1], [-0.62, -0.62], [-0.38, -0.14]], 0.03), GOLD, 0, 0.04, 0);
  b.add(slab([[-0.2, 0], [-0.7, 0.06], [-0.7, -0.06]], 0.02), DGOLD, 0, 0.16, 0, Math.PI / 2, 0, 0);
  const core = new THREE.OctahedronGeometry(0.12, 0); core.scale(2, 0.8, 0.8); core.translate(0.05, 0.06, 0);
  return { hull: b.merge(), core };
}

/**
 * 함재기 무리: 격납 입구(p, 나가는 방향 d)마다 경로를 만든다.
 * 입구 안 → 밖으로 → 배 둘레 큰 고리(반지름 R, 높이 h)를 거의 한 바퀴 → 같은 입구로 돌아와 들어간다.
 */
function crafts(k: Kit, bays: { p: THREE.Vector3; d: THREE.Vector3 }[], R: number, h: number, n: number, center = V(0, 0, 0)): void {
  const { hull, core } = shardGeo(k.rand);
  const trailGeo = new THREE.ConeGeometry(1, 1, 6, 1, true);
  trailGeo.translate(0, 0.5, 0); trailGeo.rotateZ(Math.PI / 2);
  const trailMat = k.fx(k.hot, 0.9, k.plumeAlpha);
  const paths = bays.map((b, i) => {
    const sgn = i % 2 ? 1 : -1;
    const a0 = Math.atan2(b.d.z, b.d.x);
    const pts = [b.p.clone().addScaledVector(b.d, -1.2), b.p.clone(), b.p.clone().addScaledVector(b.d, 2.6).setY(b.p.y + b.d.y * 2.6 + 0.4)];
    for (let j = 1; j <= 6; j++) {
      const a = a0 + sgn * j * (Math.PI * 2 * 0.78) / 6;
      pts.push(V(center.x + Math.cos(a) * R, h + Math.sin(j * 1.3 + i) * 1.2, center.z + Math.sin(a) * R));
    }
    const back = b.p.clone().addScaledVector(b.d, 6).setY(b.p.y + b.d.y * 6 + 1.2);
    back.applyAxisAngle(new THREE.Vector3(0, 1, 0), sgn * 0.12);
    pts.push(back, b.p.clone().addScaledVector(b.d, 2.2), b.p.clone(), b.p.clone().addScaledVector(b.d, -1.2));
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  });
  const list = Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(trailGeo, trailMat); tr.position.x = -0.6; tr.renderOrder = 6;
    g.add(new THREE.Mesh(hull, k.armor), new THREE.Mesh(core, k.sun), tr);
    g.scale.setScalar(1.2);
    k.body.add(g);
    return { g, tr, path: paths[i % paths.length], ph: (i * 0.618) % 1 };
  });
  const pos = V(0, 0, 0), tan = V(0, 0, 0), tan2 = V(0, 0, 0);
  const PERIOD = 20;
  k.ticks.push((t) => {
    for (const c of list) {
      const p = ((t / PERIOD + c.ph) % 1 + 1) % 1;
      if (p > 0.93) { c.g.visible = false; continue; }
      c.g.visible = true;
      const q = p / 0.93;
      // 처음엔 빠르게 튀어 나가고, 마지막엔 천천히 들어온다
      const u = q < 0.08 ? 0.12 * Math.sqrt(q / 0.08) : 0.12 + 0.88 * (1 - (1 - (q - 0.08) / 0.92) ** 1.35);
      c.path.getPointAt(Math.min(1, u), pos);
      c.path.getTangentAt(Math.min(1, u), tan);
      c.path.getTangentAt(Math.min(1, u + 0.01), tan2);
      c.g.position.copy(pos);
      const yaw = Math.atan2(-tan.z, tan.x), yaw2 = Math.atan2(-tan2.z, tan2.x);
      let dy = yaw2 - yaw; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
      c.g.rotation.set(0, yaw, 0, 'YXZ');
      c.g.rotateZ(Math.asin(Math.max(-1, Math.min(1, tan.y))));
      c.g.rotateX(Math.max(-0.9, Math.min(0.9, -dy * 9)));
      c.tr.scale.set((u < 0.12 ? 3.2 : 2.2) + 0.4 * Math.sin(t * 30 + c.ph * 20), 0.07, 0.07);
    }
  });
  k.extra.push(() => { hull.dispose(); core.dispose(); trailGeo.dispose(); });
}

/** 엔진: 노즐(뒤 -x 로 향함)과 산호빛 불꽃 */
function engines(k: Kit, x: number, noz: [number, number, number][]): void {
  const plumeGeo = new THREE.ConeGeometry(1, 1, 14, 1, true);
  plumeGeo.translate(0, 0.5, 0); plumeGeo.rotateZ(Math.PI / 2);
  const outer = k.fx(k.acc, 0.85, k.plumeAlpha), coreM = k.fx(k.acc.clone().lerp(new THREE.Color(1, 0.95, 0.85), 0.45), 0.75, k.plumeAlpha);
  const plumes: { m: THREE.Mesh; len: number; r: number; ph: number }[] = [];
  for (const [y, z, r] of noz) {
    k.A.tube(BLACK, r * 1.15, r * 0.95, 1.0, x + 0.5, y, z, 10);
    k.A.tube(GOLD, r * 1.2, r * 1.2, 0.12, x, y, z, 10);
    k.G.add(new THREE.CircleGeometry(r * 0.92, 12), 0, x - 0.02, y, z, 0, -Math.PI / 2, 0);
    for (const [mat, len, rr] of [[outer, 5 * r * 1.9, r * 0.95], [coreM, 2.4 * r * 1.9, r * 0.52]] as const) {
      const m = new THREE.Mesh(plumeGeo, mat); m.position.set(x - 0.05, y, z); m.renderOrder = 6;
      k.body.add(m); plumes.push({ m, len, r: rr, ph: k.rand() * 10 });
    }
  }
  k.ticks.push((t, flash) => {
    for (const p of plumes) {
      const f = 1 + 0.09 * Math.sin(t * 37 + p.ph) + 0.06 * Math.sin(t * 23.3 + p.ph * 2) + flash * 0.25;
      p.m.scale.set(p.len * f, p.r, p.r);
    }
    outer.opacity = 0.6 + 0.1 * Math.sin(t * 29) + flash * 0.25;
  });
}

/** 빛나는 태양 핵 + 빛무리 */
function sunCore(k: Kit, at: THREE.Vector3, r: number, haloScale: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), k.sun);
  m.position.copy(at); k.body.add(m);
  const hm = new THREE.SpriteMaterial({ map: k.halo, color: 0xffc457, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.8 });
  const s = new THREE.Sprite(hm); s.position.copy(at); s.scale.setScalar(haloScale); s.renderOrder = 5;
  k.body.add(s);
  k.ticks.push((t, flash) => {
    k.sun.emissiveIntensity = 2.3 + 0.35 * Math.sin(t * 1.7) + flash * 2.5;
    hm.opacity = 0.65 + 0.12 * Math.sin(t * 1.3) + flash * 0.3;
    s.scale.setScalar(haloScale * (1 + 0.04 * Math.sin(t * 2.1) + flash * 0.3));
  });
  return m;
}

function lamp(k: Kit, x: number, y: number, z: number): void {
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false, toneMapped: false }));
  l.position.set(x, y, z); k.body.add(l); k.lights.push(l);
}

function finish(k: Kit): Twilight {
  for (const [bin, mat] of [[k.A, k.armor], [k.G, k.glow], [k.S, k.sun]] as const) if (bin.parts.length) k.body.add(new THREE.Mesh(bin.merge(), mat));
  k.root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });
  return {
    root: k.root, glows: [k.glow], lights: k.lights,
    tick: (t, _dt, flash) => {
      k.glow.emissiveIntensity = 1.5 + 0.35 * Math.sin(t * 2.6) + flash * 2.5;
      k.lights.forEach((l, i) => { const ph = (t * 0.7 + i * 0.23) % 1; l.visible = ph < 0.06 || (ph > 0.13 && ph < 0.18); });
      for (const f of k.ticks) f(t, flash);
    },
    dispose: () => {
      const geos = new Set<THREE.BufferGeometry>(), ms = new Set<THREE.Material>();
      k.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) geos.add(m.geometry);
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => ms.add(x));
      });
      geos.forEach((g) => g.dispose()); ms.forEach((m) => m.dispose());
      k.extra.forEach((f) => f()); k.plumeAlpha.dispose(); k.halo.dispose();
    },
  };
}

/** 금빛 틈: 판 위에 빛 줄 */
const seam = (k: Kit, a: THREE.Vector3, b: THREE.Vector3, w = 0.06) => k.G.strip(0, a, b, w, 0.05);

/** 일식 초승달 모선 */
export function buildTwilight(accent: number): Twilight {
  const k = kit(accent, 4202);
  const { A, G } = k;
  // 초승달: 바깥 원(반지름 10, 중심 0) 에서 안쪽 원(반지름 8, 중심 x=4) 을 도려낸 모양. 뿔이 앞(+x)
  const OR = 10, IC = 4, IR = 8;
  const hx = (OR * OR - IR * IR + IC * IC) / (2 * IC), hz = Math.sqrt(OR * OR - hx * hx);
  const crescent = (or: number, ic: number, ir: number) => {
    const sh = new THREE.Shape();
    const ao = Math.atan2(hz, hx), ai = Math.atan2(hz, hx - ic);
    sh.absarc(0, 0, or, ao, Math.PI * 2 - ao, false);
    sh.absarc(ic, 0, ir, Math.PI * 2 - ai, ai, true);
    return sh;
  };
  const ext = (sh: THREE.Shape, depth: number, bevel: number) => {
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 48 });
    g.rotateX(Math.PI / 2);
    return g;
  };
  A.add(ext(crescent(OR, IC, IR), 1.4, 0.5), BLACK, 0, 0.7, 0);
  A.add(ext(crescent(OR - 1.3, IC - 0.6, IR + 0.6), 0.5, 0.25), IRON, 0, 1.35, 0);
  // 바깥 테의 금 줄, 등 쪽 해살 가시
  const arc = (r: number, cx: number, a0: number, a1: number, y: number, n: number, f: (a: THREE.Vector3, b: THREE.Vector3) => void) => {
    for (let i = 0; i < n; i++) {
      const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n;
      f(V(cx + Math.cos(p) * r, y, Math.sin(p) * r), V(cx + Math.cos(q) * r, y, Math.sin(q) * r));
    }
  };
  const ao = Math.atan2(hz, hx);
  arc(OR + 0.5, 0, ao + 0.05, Math.PI * 2 - ao - 0.05, 0.25, 40, (a, b) => A.strip(GOLD, a, b, 0.16, 0.14));
  arc(OR - 0.9, 0, ao + 0.15, Math.PI * 2 - ao - 0.15, 1.42, 40, (a, b) => seam(k, a, b, 0.05));
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.62 + 0.76 * i / 8), len = i % 2 ? 2.0 : 3.2;
    const sp = new THREE.ConeGeometry(0.35, len, 4); sp.rotateZ(-Math.PI / 2);
    A.add(sp, i % 2 ? DGOLD : GOLD, Math.cos(a) * (OR + 0.4 + len / 2), 0.3, Math.sin(a) * (OR + 0.4 + len / 2), 0, -a, 0);
  }
  // 안쪽 벽의 격납 칸 불빛 줄
  const ai = Math.atan2(hz, hx - IC);
  const bays: { p: THREE.Vector3; d: THREE.Vector3 }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = ai + 0.15 + (Math.PI * 2 - 2 * ai - 0.3) * (i + 0.5) / 14;
    const x = IC + Math.cos(a) * (IR - 0.52), z = Math.sin(a) * (IR - 0.52);
    G.add(new THREE.PlaneGeometry(0.75, 0.6), 0, x, 0.35, z, 0, -a + Math.PI / 2 + Math.PI, 0);
  }
  for (const z of [5.2, -5.2, 3.2, -3.2]) {
    const x = IC - Math.sqrt(IR * IR - z * z) + 0.4;
    bays.push({ p: V(x, 0.35, z), d: V(1, 0.05, z * 0.025).normalize() });
  }
  // 일식 핵: 검은 달이 해를 가리고, 둘레에 빛 고리(코로나)와 가시 같은 빛살
  const CXc = -0.6, CYc = 2.0;
  sunCore(k, V(CXc - 0.5, CYc - 0.3, 0), 2.7, 16);
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(2.85, 2), new THREE.MeshStandardMaterial({ color: 0x0c0908, roughness: 0.3, metalness: 0.6, fog: false }));
  moon.position.set(CXc + 0.15, CYc + 0.25, 0); k.body.add(moon);
  k.S.add(new THREE.TorusGeometry(3.05, 0.12, 6, 64), 0, CXc + 0.1, CYc + 0.2, 0, Math.PI / 2 - 0.35, 0, 0);
  const rays = new THREE.Group(); rays.position.set(CXc, CYc + 0.2, 0); rays.rotation.x = -0.35;
  const rayMat = k.fx(new THREE.Color(0xffc861), 0.55);
  for (let i = 0; i < 14; i++) {
    const len = 1.4 + (i % 3) * 0.9, a = i / 14 * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.22), rayMat);
    m.rotation.set(-Math.PI / 2, 0, a); m.position.set(Math.cos(a) * (3.2 + len / 2), 0, -Math.sin(a) * (3.2 + len / 2));
    rays.add(m);
  }
  k.body.add(rays);
  k.ticks.push((t, flash) => { rays.rotation.y = t * 0.05; rayMat.opacity = 0.45 + 0.12 * Math.sin(t * 1.9) + flash * 0.4; });
  // 핵을 붙든 버팀대 셋
  for (const a of [Math.PI, Math.PI * 0.6, Math.PI * 1.4]) {
    const ex = IC + Math.cos(a) * (IR + 0.1), ez = Math.sin(a) * (IR + 0.1);
    A.strip(IRON, V(ex, 1.0, ez), V(CXc + Math.cos(a) * 2.6, CYc - 0.5, Math.sin(a) * 2.6), 0.3, 0.3);
    seam(k, V(ex, 1.18, ez), V(CXc + Math.cos(a) * 2.7, CYc - 0.32, Math.sin(a) * 2.7), 0.06);
  }
  // 뿔 끝 빛
  for (const s of [-1, 1]) { lamp(k, hx + 0.3, 0.6, s * hz); }
  engines(k, -10.6, [[0.2, -2.6, 0.45], [0.2, -0.9, 0.55], [0.2, 0.9, 0.55], [0.2, 2.6, 0.45]]);
  crafts(k, bays, 16, 4.0, 8, V(0, 0, 0));
  return finish(k);
}


/** 보급 상자를 매달고 내려가는 함재기 (트와일라잇의 금빛 파편꼴). 쓰고 나면 dispose */
export function buildSupplyCraft(accent: number): { root: THREE.Group; trail: THREE.Mesh; dispose(): void } {
  const k = kit(accent, 99);
  const { hull, core } = shardGeo(k.rand);
  const root = new THREE.Group();
  const tg = new THREE.ConeGeometry(1, 1, 6, 1, true);
  tg.translate(0, 0.5, 0); tg.rotateZ(Math.PI / 2);
  const tm = k.fx(k.hot, 0.9, k.plumeAlpha);
  const trail = new THREE.Mesh(tg, tm);
  trail.position.x = -0.6; trail.scale.set(2.6, 0.08, 0.08);
  root.add(new THREE.Mesh(hull, k.armor), new THREE.Mesh(core, k.sun), trail);
  return { root, trail, dispose: () => { hull.dispose(); core.dispose(); tg.dispose(); tm.dispose(); k.armor.dispose(); k.sun.dispose(); k.glow.dispose(); k.plumeAlpha.dispose(); k.halo.dispose(); } };
}
