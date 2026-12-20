/**
 * 5.5 심층족 전용 모양. 사람 몸이 아닌 땅속·심해 괴물.
 * 5.10 전면 개편: 태블릿에서 작게 보여도 사령관마다 한눈에 갈리도록 실루엣과 색을 나눴다.
 * - 오드라(굴의 어미): 황토빛 돌 갑판(각진 면) + 갑판 틈의 금빛. 낮고 둥글고 묵직한 굴 파는 짐승.
 * - 크쉬르(매복 사냥꾼): 검붉은 갑각 + 잉걸불 주황빛. 무릎이 몸보다 높은 긴 다리, 앞으로 벌어지는 겹턱, 등가시.
 * - 우르샤(심해 촉수): 짙은 남빛 매끈한 살 + 얼음빛 발광. 큰 눈, 굽이치는 촉수, 떠 있는 듯한 몸.
 * 앞이 +x, 위가 +y. 크기는 굽는 단계에서 병종 크기에 맞춘다(위에서 본 가장 긴 폭 기준).
 * 걸음·자세가 바뀌어도 부품 수와 분할 수는 늘 같아야 자세 사이를 섞을 수 있다 (ph 는 위치·각도에만 쓴다).
 * 재질은 모두 userData.kit 를 달아 사령관 고유 색을 지킨다. 정점 색은 굽는 단계의 명암 칠하기가 덮어쓰므로 색은 재질 색으로 준다.
 */
import * as THREE from 'three';
import { ATTACK_POSE, IDLE_POSE, chitin, gait, glowMat, idlePhase, lit, mesh } from './frontierModels';
import { frontPlate, frontPoint, frontRib, shieldBody, shieldRim, type ShieldForm } from './shieldKit';

type Build = (ph: number) => THREE.Group;
type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const UP = V(0, 1, 0), FWD = V(1, 0, 0);
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const skin = (hex: number, rough = 0.35) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 }));
/** 돌 갑판: 각진 면(flatShading) → 명암 칠하기가 면마다 밝기를 달리해 깎은 돌처럼 보인다 */
const stone = (hex: number) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88, metalness: 0.02, flatShading: true }));
const shell = (hex: number) => keep(chitin(hex));
const glow = (hex: number, k = 2.4) => keep(glowMat(hex, k));
const ell = (sx: number, sy: number, sz: number, w = 12, h = 8) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 반구 껍질(위쪽 반) */
const dome = (sx: number, sy: number, sz: number, w = 10, h = 4) => new THREE.SphereGeometry(1, w, h, 0, TAU, 0, Math.PI / 2).scale(sx, sy, sz);
const sw = (ph: number, k = 1, f = 1, o = 0) => (ph >= 0 ? Math.sin(ph * TAU * f + o) * k : 0);

/** 두 점을 잇는 가늘어지는 원기둥 (관절 공 없이 가볍게) */
function seg(g: THREE.Object3D, a: V3, b: V3, r1: number, r2: number, mat: THREE.Material, sides = 6): void {
  const d = b.clone().sub(a);
  const m = mesh(new THREE.CylinderGeometry(r2, r1, Math.max(0.001, d.length()), sides, 1), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  g.add(m);
}
/** 밑동이 base 에 있고 dir 쪽으로 뻗은 뿔·가시·이빨 */
function spike(g: THREE.Object3D, base: V3, dir: V3, len: number, r: number, mat: THREE.Material, sides = 5, glowing = false): void {
  const geo = new THREE.ConeGeometry(r, len, sides).translate(0, len / 2, 0);
  const m = glowing ? lit(geo, mat) : mesh(geo, mat);
  m.position.copy(base); m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  g.add(m);
}
/** 다리 하나: 엉덩이 → 무릎(lift 만큼 위, out 만큼 바깥) → 발끝 */
function leg(g: THREE.Object3D, hip: V3, foot: V3, lift: number, out: number, r: number, mat: THREE.Material, sides = 6): void {
  const knee = hip.clone().lerp(foot, 0.42).add(V(0, lift, Math.sign(foot.z || 1) * out));
  seg(g, hip, knee, r, r * 0.8, mat, sides); seg(g, knee, foot, r * 0.8, r * 0.22, mat, sides);
  g.add(mesh(ell(r * 0.95, r * 0.95, r * 0.95, 6, 4), mat, knee.x, knee.y, knee.z));
}
/** 다리 쌍들: [엉덩이 x, 발 x, 엉덩이 높이, 엉덩이 폭, 발 폭] 마다 좌우 한 쌍. 세발 걸음으로 번갈아 딛는다 */
function legPairs(g: THREE.Object3D, ph: number, rows: Array<[number, number, number, number, number]>, lift: number, out: number, r: number, mat: THREE.Material, stride: number, sides = 6): void {
  rows.forEach(([hx, fx, hy, hz, fz], i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, stride, stride * 0.8);
      leg(g, V(hx, hy, s * hz), V(fx + dx, up, s * fz), lift, out, r, mat, sides);
    }
  });
}
/**
 * 이음매 없는 굽은 관(몸통·촉수·턱): 점들을 지나는 매끈한 곡선, 굵기는 rad(0~1).
 * flat < 1 이면 위아래로 납작하다. 끝을 가늘게 하면 뚜껑 없이도 닫혀 보인다.
 */
function tube(g: THREE.Object3D, pts: V3[], rad: (t: number) => number, mat: THREE.Material, sides = 10, segs = 14, flat = 1, glowing = false): void {
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, segs, 1, sides, false);
  const p = geo.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const r = rad(i / segs);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r); v.y *= flat; v.add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  g.add(glowing ? lit(geo, mat) : mesh(geo, mat));
}
/** 큰 눈: 흰자 + 빛나는 홍채 + 검은 동공 + 반짝이는 점. dir 쪽을 본다 */
function eyeball(g: THREE.Object3D, at: V3, r: number, dir: V3, white: THREE.Material, iris: THREE.Material, pupil: THREE.Material, shine: THREE.Material): void {
  const e = new THREE.Group(); e.position.copy(at); e.quaternion.setFromUnitVectors(FWD, dir.clone().normalize()); g.add(e);
  const hi = r >= 0.3;
  e.add(mesh(ell(r, r, r, hi ? 20 : 12, hi ? 14 : 8), white));
  e.add(lit(ell(r * 0.3, r * 0.66, r * 0.66, hi ? 18 : 12, hi ? 10 : 6), iris, r * 0.78, 0, 0));
  e.add(mesh(ell(r * 0.2, r * 0.34, r * 0.34, 10, 6), pupil, r * 0.93, 0, 0));
  e.add(lit(ell(r * 0.1, r * 0.13, r * 0.13, 6, 4), shine, r * 0.98, r * 0.28, r * 0.22));
}

/* ═════════════ 오드라: 황토빛 돌 갑판, 틈새 금빛 ═════════════ */
const ODR = { stone: 0x9c7034, stoneDk: 0x6a4824, flesh: 0x4a3424, tooth: 0xeadcb4, glow: 0xffc23a, egg: 0xffd466 };
const odrMats = () => ({ st: stone(ODR.stone), dk: stone(ODR.stoneDk), fl: skin(ODR.flesh, 0.75), th: skin(ODR.tooth, 0.5), gl: glow(ODR.glow, 1.7) });
type OdrMats = ReturnType<typeof odrMats>;
/** 쥐며느리처럼 겹친 돌 띠 갑판 n 장 + 그 사이 금빛 틈. 앞에서 뒤로 작아진다 */
function bands(g: THREE.Object3D, m: OdrMats, spine: V3[], n: number, w: number, h: number, len: number, shrink = 0.1): void {
  for (let i = 0; i < n; i++) {
    const p = spine[i], k = 1 - i * shrink;
    const d = mesh(dome(len * k, h * k, w * k, 9, 3), m.st, p.x, p.y - h * 0.18, p.z); d.rotation.z = 0.22; g.add(d);
    if (i < n - 1) {
      const q = spine[i + 1], mid = p.clone().lerp(q, 0.5), kk = 1 - (i + 0.5) * shrink;
      g.add(lit(new THREE.TorusGeometry(w * kk * 0.9, 0.03, 3, 10, Math.PI).rotateY(Math.PI / 2).scale(1, (h / w) * 0.95, 1), m.gl, mid.x - len * 0.15, mid.y - h * 0.12, mid.z));
    }
  }
}

/** 굴벌레: 돌 띠 갑판을 두른 통통한 굴 애벌레. 앞은 둥근 이빨 입에 금빛 목구멍, 짧은 다리로 꿈틀꿈틀 */
const odrWorm: Build = (ph) => {
  const g = new THREE.Group(), m = odrMats(), w = ph >= 0 ? ph * TAU : 0, mv = ph >= 0 ? 1 : 0;
  const spine = Array.from({ length: 6 }, (_, i) => V(0.7 - i * 0.28, 0.42 + Math.sin(w * 2 - i * 1.1) * 0.035 * mv, Math.sin(w - i * 0.9) * 0.05 * mv));
  tube(g, spine, (t) => 0.06 + 0.26 * Math.pow(Math.sin(Math.PI * (0.08 + 0.86 * t)), 0.45), m.fl, 10, 14, 0.85);
  bands(g, m, spine, 5, 0.52, 0.52, 0.27, 0.08);
  // 머리: 돌 투구 + 둥근 입 (금빛 목구멍과 안으로 굽은 이빨 고리)
  const hy = spine[0].y;
  g.add(mesh(dome(0.32, 0.4, 0.46, 9, 3).rotateZ(-0.5), m.dk, 0.88, hy - 0.06, 0));
  g.add(mesh(new THREE.TorusGeometry(0.22, 0.07, 5, 12).rotateY(Math.PI / 2), m.fl, 1.06, hy - 0.04, 0));
  g.add(lit(new THREE.CircleGeometry(0.19, 12).rotateY(Math.PI / 2), m.gl, 1.05, hy - 0.04, 0));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU, c = Math.cos(a), s = Math.sin(a);
    spike(g, V(1.08, hy - 0.04 + s * 0.22, c * 0.22), V(0.6, -s * 0.8, -c * 0.8), 0.17, 0.04, m.th, 4);
  }
  legPairs(g, ph, [[0.55, 0.65, 0.3, 0.26, 0.52], [0.2, 0.2, 0.3, 0.28, 0.56], [-0.15, -0.2, 0.3, 0.28, 0.56], [-0.5, -0.6, 0.3, 0.24, 0.5]], 0.12, 0.05, 0.055, m.dk, 0.13, 5);
  return g;
};

/** 산낭 포격충: 땅딸막한 돌 딱정벌레가 등에 커다란 금빛 산주머니를 돌 갈비뼈로 묶어 지고, 주머니 꼭대기 대롱으로 쏘아 올린다 */
const odrSpitter: Build = (ph) => {
  const g = new THREE.Group(), m = odrMats();
  const sac = keep(new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffa21a, emissiveIntensity: 1.35, roughness: 0.3 }));
  const y = 0.55 + Math.abs(sw(ph, 0.03, 2)), k = 1 + sw(ph, 0.05, 2);
  g.add(mesh(ell(0.62, 0.34, 0.5), m.fl, 0, y, 0));
  g.add(mesh(dome(0.55, 0.4, 0.55, 10, 3), m.st, 0.1, y - 0.05, 0));
  g.add(mesh(dome(0.32, 0.32, 0.36, 9, 3).rotateZ(-0.45), m.dk, 0.62, y - 0.08, 0));
  for (const s of [-1, 1]) g.add(lit(ell(0.06, 0.035, 0.05, 6, 4), m.gl, 0.88, y + 0.05, s * 0.15));
  for (const s of [-1, 1]) spike(g, V(0.9, y - 0.12, s * 0.1), V(1, -0.3, s * 0.3), 0.2, 0.05, m.th, 4);
  // 산주머니 + 갈비뼈 세 줄
  const sy = y + 0.55;
  g.add(mesh(ell(0.5 * k, 0.5 * k, 0.48 * k, 14, 10), sac, -0.2, sy, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.55;
    g.add(mesh(new THREE.TorusGeometry(0.52 * k, 0.05, 4, 12, Math.PI).rotateY(a), m.dk, -0.2, sy - 0.05, 0));
  }
  g.add(mesh(new THREE.TorusGeometry(0.5, 0.06, 4, 14).rotateX(Math.PI / 2), m.st, -0.2, sy - 0.1, 0));
  // 쏘는 대롱: 주머니 꼭대기에서 앞·위로, 끝에 금빛
  tube(g, [V(-0.25, sy + 0.4, 0), V(-0.1, sy + 0.7, 0), V(0.15, sy + 0.86, 0)], (t) => 0.12 - t * 0.03, m.fl, 8, 6);
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.035, 4, 10).rotateY(Math.PI / 2).rotateZ(-0.5), m.st, 0.17, sy + 0.87, 0));
  g.add(lit(ell(0.08, 0.08, 0.08, 8, 6), m.gl, 0.18, sy + 0.88, 0));
  legPairs(g, ph, [[0.35, 0.55, y - 0.1, 0.3, 0.62], [0.0, 0.0, y - 0.1, 0.32, 0.68], [-0.35, -0.55, y - 0.1, 0.3, 0.62]], 0.16, 0.06, 0.055, m.dk, 0.15, 5);
  return g;
};

/** 굴착 거수: 둥근 돌 등딱지가 산처럼 솟은 두더지 괴수. 금빛 틈이 등을 가로지르고, 앞에 삽 같은 큰 앞발 둘 */
const odrDigger: Build = (ph) => {
  const g = new THREE.Group(), m = odrMats();
  const y = 0.8 + Math.abs(sw(ph, 0.04, 2));
  g.add(mesh(ell(1.25, 0.55, 0.85), m.fl, -0.1, y, 0));
  // 등딱지: 겹친 큰 돌 반구 넷 (가운데가 가장 높다)
  const plates: Array<[number, number, number, number]> = [[0.6, 0.55, 0.85, 0.95], [0.05, 0.62, 1.05, 1.1], [-0.5, 0.58, 0.95, 1.05], [-0.95, 0.48, 0.72, 0.85]];
  plates.forEach(([x, l, h, wd], i) => {
    const d = mesh(dome(l, h, wd, 11, 4), i % 2 ? m.dk : m.st, x, y - 0.12, 0); d.rotation.z = 0.15; g.add(d);
    if (i < plates.length - 1) g.add(lit(new THREE.TorusGeometry(wd * 0.93, 0.035, 3, 12, Math.PI).rotateY(Math.PI / 2).scale(1, h / wd * 0.97, 1), m.gl, x - l * 0.62, y - 0.1, 0));
  });
  for (let i = 0; i < 3; i++) spike(g, V(0.1 - i * 0.5, y + 0.85 - i * 0.08, 0), V(-0.4, 1, 0), 0.32, 0.1, m.st, 5); // 등마루 돌기
  // 머리: 낮고 넓은 돌 이마 + 금빛 눈 틈 + 코뿔
  const hx = 1.15, hy = y - 0.15;
  g.add(mesh(ell(0.45, 0.36, 0.52), m.fl, hx, hy, 0));
  g.add(mesh(dome(0.5, 0.42, 0.58, 10, 3).rotateZ(-0.35), m.st, hx + 0.05, hy, 0));
  for (const s of [-1, 1]) g.add(lit(ell(0.1, 0.035, 0.07, 6, 4), m.gl, hx + 0.42, hy + 0.12, s * 0.25));
  spike(g, V(hx + 0.4, hy + 0.15, 0), V(1, 0.9, 0), 0.4, 0.12, m.th, 5);
  // 삽 앞발: 굵은 팔 + 넓적한 돌 삽 + 발톱 셋. 걸을 때 번갈아 파헤친다
  for (const s of [-1, 1]) {
    const dig = sw(ph, 1, 1, s > 0 ? 0 : Math.PI);
    const sh = V(0.85, y - 0.05, s * 0.62), el = V(1.3 + dig * 0.08, y - 0.3, s * 0.9);
    const pad = V(1.6 + dig * 0.18, 0.64 + Math.max(0, dig) * 0.12, s * 0.95);
    seg(g, sh, el, 0.2, 0.17, m.dk, 7); seg(g, el, pad, 0.17, 0.14, m.dk, 7);
    g.add(mesh(ell(0.19, 0.19, 0.19, 7, 5), m.dk, el.x, el.y, el.z));
    const blade = new THREE.Group(); blade.position.copy(pad); blade.rotation.set(0, 0, -0.55 - dig * 0.15); g.add(blade);
    blade.add(mesh(ell(0.14, 0.48, 0.48, 8, 5), m.st, 0.05, 0, 0));
    for (let c = -1; c <= 1; c++) spike(blade, V(0.05, -0.38, c * 0.26), V(0.25, -1, 0), 0.28, 0.07, m.th, 4);
  }
  legPairs(g, ph, [[-0.35, -0.3, y - 0.2, 0.6, 1.0], [-0.95, -1.15, y - 0.2, 0.55, 0.9]], 0.15, 0.08, 0.16, m.dk, 0.35, 6);
  return g;
};

/** 알집 운반자: 길고 낮은 돌 갑판 몸, 등에 돌 아치 세 개로 묶은 금빛 알 무더기를 지고 다닌다 */
const odrEggsac: Build = (ph) => {
  const g = new THREE.Group(), m = odrMats();
  const egg = keep(new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffc23a, emissiveIntensity: 1.25, roughness: 0.25 }));
  const w = ph >= 0 ? ph * TAU : 0, mv = ph >= 0 ? 1 : 0;
  const spine = Array.from({ length: 6 }, (_, i) => V(0.95 - i * 0.42, 0.6 + Math.sin(w * 2 - i) * 0.03 * mv, 0));
  tube(g, spine, (t) => 0.08 + 0.36 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.4), m.fl, 10, 14, 0.8);
  bands(g, m, spine, 5, 0.52, 0.34, 0.3, 0.06);
  const hy = spine[0].y;
  g.add(mesh(dome(0.34, 0.34, 0.42, 9, 3).rotateZ(-0.55), m.dk, 1.2, hy - 0.08, 0));
  for (const s of [-1, 1]) g.add(lit(ell(0.06, 0.04, 0.05, 6, 4), m.gl, 1.42, hy + 0.06, s * 0.16));
  for (const s of [-1, 1]) spike(g, V(1.45, hy - 0.1, s * 0.1), V(1, -0.4, s * 0.35), 0.2, 0.045, m.th, 4);
  // 알 무더기 (숨 쉬듯 부푼다)
  const k = 1 + sw(ph, 0.05, 1);
  const eggs: Array<[number, number, number, number]> = [[0.45, 1.0, 0.18, 0.24], [0.1, 1.05, -0.2, 0.27], [-0.25, 1.02, 0.2, 0.28], [-0.6, 0.98, -0.12, 0.25], [-0.15, 1.38, 0, 0.24], [0.3, 1.3, -0.05, 0.2], [-0.5, 1.3, 0.12, 0.2], [-0.95, 0.92, 0.12, 0.2]];
  for (const [x, ey, z, r] of eggs) g.add(mesh(ell(r * 1.1 * k, r * k, r * k, 10, 7), egg, x, ey + (k - 1) * 0.5, z));
  for (const x of [0.35, -0.2, -0.75]) g.add(mesh(new THREE.TorusGeometry(0.55, 0.06, 4, 12, Math.PI), m.dk, x, 0.82, 0));
  legPairs(g, ph, [[0.75, 0.9, 0.48, 0.32, 0.72], [0.3, 0.35, 0.48, 0.34, 0.78], [-0.15, -0.2, 0.48, 0.34, 0.78], [-0.6, -0.8, 0.48, 0.3, 0.7]], 0.18, 0.06, 0.06, m.dk, 0.16, 5);
  return g;
};

/** 굴 아가리: 땅이 꽃잎처럼 갈라져 들린 구덩이. 안쪽으로 두 겹 이빨, 바닥 깊이 금빛 목구멍 */
const odrMouth: Build = (ph) => {
  const g = new THREE.Group(), m = odrMats();
  const t = ph >= 0 ? ph * TAU : 0;
  g.add(mesh(new THREE.CylinderGeometry(1.55, 1.95, 0.3, 14), m.dk, 0, 0.15, 0));
  g.add(mesh(new THREE.TorusGeometry(1.0, 0.22, 5, 16).rotateX(Math.PI / 2), m.fl, 0, 0.32, 0));
  g.add(lit(new THREE.CircleGeometry(0.95, 16).rotateX(-Math.PI / 2), m.gl, 0, 0.2, 0));
  g.add(mesh(ell(0.45, 0.2, 0.45, 10, 6), m.fl, 0, 0.2, 0));
  g.add(lit(ell(0.28, 0.16, 0.28, 8, 6), m.gl, 0, 0.3, 0));
  // 갈라져 들린 돌 꽃잎 9 장 (바깥으로 젖혀진다)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, open = 0.55 + Math.sin(t + i) * 0.05;
    const p = new THREE.Group(); p.position.set(Math.cos(a) * 1.25, 0.25, Math.sin(a) * 1.25); p.rotation.set(0, -a, 0); g.add(p);
    const slab = mesh(ell(0.2, 0.62, 0.42, 6, 4), i % 3 ? m.st : m.dk); p.add(slab);
    slab.position.set(Math.sin(open) * 0.45, Math.cos(open) * 0.45, 0); slab.rotation.z = -open;
    p.add(lit(ell(0.05, 0.3, 0.05, 4, 3), m.gl, -0.12, 0.2, 0)); // 꽃잎 밑동 틈의 금빛
  }
  // 이빨 두 겹: 안쪽으로 기울어 솟는다
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a);
    spike(g, V(c * 0.98, 0.35, s * 0.98), V(-c * 0.7, 1, -s * 0.7), 0.42, 0.08, m.th, 4);
    const b = a + TAU / 24;
    spike(g, V(Math.cos(b) * 0.66, 0.22, Math.sin(b) * 0.66), V(-Math.cos(b) * 0.9, 1, -Math.sin(b) * 0.9), 0.28, 0.06, m.th, 4);
  }
  return g;
};

/* ═════════════ 크쉬르: 검붉은 갑각, 잉걸불 주황빛 ═════════════ */
const KSH = { shell: 0x2a1210, red: 0x8c2a1a, bone: 0xd8bc94, glow: 0xff6a22 };
const kshMats = () => ({ sh: shell(KSH.shell), rd: shell(KSH.red), bn: skin(KSH.bone, 0.45), gl: glow(KSH.glow, 1.8) });
type KshMats = ReturnType<typeof kshMats>;
/** 등가시 줄: 밑동은 갑각, 끝에 잉걸불 */
function backSpines(g: THREE.Object3D, m: KshMats, pts: Array<[number, number, number]>, tilt: number): void {
  for (const [x, y, len] of pts) {
    spike(g, V(x, y, 0), V(-tilt, 1, 0), len, len * 0.16, m.sh, 5);
    g.add(lit(ell(len * 0.1, len * 0.16, len * 0.1, 5, 4), m.gl, x - tilt * len * 0.8 / Math.hypot(1, tilt), y + len * 0.8 / Math.hypot(1, tilt), 0));
  }
}
/** 낫 같은 턱 한 짝 (뿌리 → 바깥으로 휘었다가 끝이 안으로) */
function mandible(g: THREE.Object3D, root: V3, len: number, open: number, s: number, r: number, mat: THREE.Material): void {
  const z0 = Math.abs(root.z);
  tube(g, [root, V(root.x + len * 0.4, root.y + len * 0.03, s * (z0 + len * (0.12 + open * 0.45))), V(root.x + len * 0.8, root.y, s * (z0 + len * (0.08 + open * 0.4))), V(root.x + len, root.y - len * 0.04, s * (z0 * 0.5 + len * open * 0.25))], (t) => r * (1 - t * 0.85), mat, 6, 8, 0.7);
}

/** 송곳턱: 허리가 잘록한 날랜 사냥 벌레. 머리 앞에 겹으로 벌어지는 낫턱(큰 턱 + 안쪽 작은 턱), 등에 짧은 가시 */
const kshJaw: Build = (ph) => {
  const g = new THREE.Group(), m = kshMats();
  const y = 0.5 + Math.abs(sw(ph, 0.03, 2));
  g.add(mesh(ell(0.55, 0.24, 0.3), m.sh, -0.6, y + 0.08, 0).rotateZ(0.12));    // 배
  g.add(mesh(ell(0.3, 0.2, 0.22), m.rd, 0.05, y, 0));                          // 가슴
  g.add(mesh(ell(0.26, 0.18, 0.26), m.sh, 0.45, y - 0.02, 0));                 // 머리
  for (const s of [-1, 1]) g.add(lit(ell(0.06, 0.05, 0.05, 6, 4), m.gl, 0.6, y + 0.1, s * 0.13));
  const open = 0.25 + Math.abs(sw(ph, 0.25, 2));
  for (const s of [-1, 1]) {
    mandible(g, V(0.62, y - 0.03, s * 0.12), 1.0, open, s, 0.11, m.bn);
    mandible(g, V(0.62, y - 0.08, s * 0.06), 0.55, open * 0.6, s, 0.06, m.rd);
  }
  backSpines(g, m, [[0.05, y + 0.15, 0.32], [-0.35, y + 0.22, 0.38], [-0.7, y + 0.24, 0.34], [-1.0, y + 0.16, 0.26]], 0.7);
  legPairs(g, ph, [[0.2, 0.75, y - 0.02, 0.12, 0.7], [0.05, 0.05, y - 0.02, 0.14, 0.8], [-0.1, -0.7, y - 0.02, 0.12, 0.72]], 0.5, 0.12, 0.035, m.sh, 0.22, 5);
  return g;
};

/** 가시 투척꾼: 등에 부채처럼 펼친 긴 가시 다발(끝마다 잉걸불), 들어 올린 꼬리 끝에 던질 가시 하나 */
const kshThrower: Build = (ph) => {
  const g = new THREE.Group(), m = kshMats();
  const y = 0.6 + Math.abs(sw(ph, 0.03, 2));
  g.add(mesh(ell(0.5, 0.3, 0.36), m.sh, -0.1, y + 0.05, 0));
  g.add(mesh(ell(0.26, 0.2, 0.24), m.rd, 0.45, y, 0));
  for (const s of [-1, 1]) g.add(lit(ell(0.05, 0.045, 0.045, 6, 4), m.gl, 0.66, y + 0.08, s * 0.11));
  for (const s of [-1, 1]) mandible(g, V(0.62, y - 0.05, s * 0.08), 0.35, 0.15, s, 0.04, m.bn);
  // 가시 부채: 등 가운데서 위·뒤로, 좌우로 펼쳐진다
  const quiver = sw(ph, 0.06, 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.6, len = 1.0 - Math.abs(a) * 0.25;
    const base = V(-0.15, y + 0.25, Math.sin(a) * 0.12), dir = V(-0.55, Math.cos(a), Math.sin(a) * 0.9 + quiver);
    spike(g, base, dir, len, 0.05, m.sh, 5);
    const tip = base.clone().addScaledVector(dir.normalize(), len * 0.82);
    g.add(lit(ell(0.045, 0.1, 0.045, 5, 4), m.gl, tip.x, tip.y, tip.z));
  }
  // 꼬리: 뒤에서 위로 말려 올라와 앞을 겨누고, 끝에 빛나는 가시
  const lift = sw(ph, 0.05, 1);
  tube(g, [V(-0.55, y + 0.05, 0), V(-0.95, y + 0.35, 0), V(-0.95, y + 0.85 + lift, 0), V(-0.7, y + 1.1 + lift, 0)], (t) => 0.11 - t * 0.07, m.rd, 7, 10);
  spike(g, V(-0.7, y + 1.1 + lift, 0), V(1, 0.15, 0), 0.4, 0.06, m.gl, 5, true);
  legPairs(g, ph, [[0.3, 0.85, y - 0.05, 0.14, 0.72], [0.1, 0.1, y - 0.05, 0.16, 0.82], [-0.15, -0.7, y - 0.05, 0.14, 0.74]], 0.5, 0.12, 0.038, m.sh, 0.22, 5);
  return g;
};

/** 덫꾼: 납작한 숨은 거미. 둥근 배에 잉걸불 무늬, 이마에 눈 여섯, 무릎이 높이 솟은 긴 다리 여덟 */
const kshTrapper: Build = (ph) => {
  const g = new THREE.Group(), m = kshMats();
  const y = 0.55 + Math.abs(sw(ph, 0.02, 2));
  g.add(mesh(ell(0.4, 0.2, 0.36), m.sh, 0.3, y, 0));
  g.add(mesh(ell(0.6, 0.45, 0.55, 14, 10), m.rd, -0.55, y + 0.18, 0));
  // 배 무늬: 잉걸불 갈매기 셋 + 실젖
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const gx = -0.3 - i * 0.25, b = lit(ell(0.05, 0.03, 0.2, 5, 3), m.gl, gx, y + 0.62 - i * 0.05, s * 0.1); b.rotation.y = s * 0.7; g.add(b);
  }
  g.add(lit(ell(0.08, 0.08, 0.08, 6, 4), m.gl, -1.12, y + 0.15, 0));
  for (let i = 0; i < 6; i++) g.add(lit(ell(0.04, 0.04, 0.04, 5, 4), m.gl, 0.62 - (i % 2) * 0.06, y + 0.12 + (i % 2) * 0.05, (Math.floor(i / 2) - 1) * 0.08));
  for (const s of [-1, 1]) spike(g, V(0.68, y - 0.05, s * 0.07), V(0.3, -1, 0), 0.22, 0.04, m.bn, 4);
  legPairs(g, ph, [[0.5, 1.15, y, 0.2, 0.55], [0.38, 0.6, y, 0.24, 0.95], [0.22, -0.15, y, 0.24, 0.98], [0.08, -0.85, y, 0.2, 0.7]], 0.65, 0.15, 0.04, m.sh, 0.2, 5);
  return g;
};

/** 아귀: 머리 전체가 네 겹 꽃잎처럼 앞으로 벌어지는 턱인 큰 사냥 괴수. 목구멍엔 잉걸불, 등에 높은 가시 줄 */
const kshMaw: Build = (ph) => {
  const g = new THREE.Group(), m = kshMats();
  const y = 1.05 + Math.abs(sw(ph, 0.04, 2));
  g.add(mesh(ell(0.85, 0.5, 0.6), m.sh, -1.0, y + 0.12, 0).rotateZ(0.1));    // 배
  g.add(mesh(ell(0.62, 0.48, 0.58), m.rd, -0.1, y, 0));                       // 가슴
  g.add(mesh(ell(0.45, 0.45, 0.5), m.sh, 0.45, y, 0));                        // 목
  // 겹턱: 위턱이 크게 들리고 아래턱은 낮게 깔린다. 두 턱 가장자리에 이빨 고리, 안쪽엔 낫턱 한 쌍, 가운데 잉걸불 목구멍
  const open = 0.6 + Math.abs(sw(ph, 0.2, 1));
  const hinge = V(0.65, y + 0.05, 0);
  g.add(lit(ell(0.55, 0.3, 0.45, 12, 8), m.gl, 1.05, y + 0.02, 0));
  for (const top of [true, false]) {
    const jaw = new THREE.Group(); jaw.position.copy(hinge); jaw.rotation.x = top ? 0 : Math.PI; g.add(jaw);
    const leaf = new THREE.Group(); leaf.rotation.z = top ? open : 0.06 + open * 0.08; jaw.add(leaf);
    // 오목한 껍데기 판 (볼록한 쪽이 바깥)
    leaf.add(mesh(dome(1.05, top ? 0.42 : 0.3, 0.72, 12, 4), m.rd, 0.8, 0.04, 0));
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.4;
      spike(leaf, V(0.8 + Math.cos(a) * 0.92, 0.06, Math.sin(a) * 0.62), V(-0.15 * Math.cos(a), -1, -0.15 * Math.sin(a)), 0.34 - Math.abs(a) * 0.08, 0.07, m.bn, 4);
    }
  }
  for (const s of [-1, 1]) mandible(g, V(0.75, y - 0.05, s * 0.35), 1.05, 0.35 + open * 0.25, s, 0.1, m.bn);
  backSpines(g, m, [[0.2, y + 0.4, 0.7], [-0.25, y + 0.42, 0.85], [-0.7, y + 0.5, 0.8], [-1.15, y + 0.5, 0.65], [-1.6, y + 0.4, 0.45]], 0.8);
  legPairs(g, ph, [[0.2, 1.1, y - 0.1, 0.4, 1.35], [-0.15, -0.1, y - 0.1, 0.45, 1.55], [-0.5, -1.2, y - 0.1, 0.4, 1.35]], 0.9, 0.25, 0.08, m.sh, 0.45, 6);
  return g;
};

/* ═════════════ 우르샤: 짙은 남빛 매끈한 살, 얼음빛 발광 ═════════════ */
const URS = { skin: 0x24456e, dark: 0x0e2038, belly: 0x8aa6c0, fin: 0x3a6a96, glow: 0xa8ecff, white: 0xe8f6ff };
const ursMats = () => ({
  sk: skin(URS.skin, 0.28), dk: skin(URS.dark, 0.3), bl: skin(URS.belly, 0.4), fn: skin(URS.fin, 0.3), gl: glow(URS.glow, 2.6),
  wh: skin(URS.white, 0.2), iris: glow(0x7fd8ff, 1.6),
});
type UrsMats = ReturnType<typeof ursMats>;
/** 몸에 박힌 얼음빛 점 */
function spots(g: THREE.Object3D, m: UrsMats, pts: Array<[number, number, number, number]>): void {
  for (const [x, y, z, r] of pts) g.add(lit(ell(r, r, r, 6, 4), m.gl, x, y, z));
}
/** 걷는 촉수: 몸 밑에서 바깥으로 뻗어 땅을 짚고, 끝은 위로 말린다 */
function walkArm(g: THREE.Object3D, m: UrsMats, root: V3, a: number, reach: number, r: number, dx: number, up: number, mat: THREE.Material): void {
  const c = Math.cos(a), s = Math.sin(a);
  const mid = V(root.x + c * reach * 0.55 + dx * 0.4, root.y * 0.45 + up * 0.5, root.z + s * reach * 0.55);
  const foot = V(root.x + c * reach + dx, 0.02 + up, root.z + s * reach);
  const curl = V(root.x + c * reach * 1.2 + dx, 0.12 + up, root.z + s * reach * 1.2);
  tube(g, [root, mid, foot, curl], (t) => r * (1 - t * 0.8), mat, 7, 10);
  g.add(lit(ell(r * 0.3, r * 0.3, r * 0.3, 5, 4), m.gl, curl.x, curl.y + r * 0.15, curl.z));
}

/** 촉수 유생: 머리가 큰 아기 문어. 동그란 두 눈, 얼음빛 점, 짧은 촉수 여섯으로 통통 기어 다닌다 */
const ursTendril: Build = (ph) => {
  const g = new THREE.Group(), m = ursMats();
  const y = 0.62 + Math.abs(sw(ph, 0.04, 2));
  g.add(mesh(ell(0.44, 0.5, 0.42, 16, 12).rotateZ(0.35), m.sk, -0.15, y + 0.25, 0));
  g.add(mesh(ell(0.34, 0.26, 0.36, 14, 8), m.bl, 0.08, y - 0.08, 0));
  for (const s of [-1, 1]) eyeball(g, V(0.28, y + 0.06, s * 0.2), 0.15, V(1, 0.15, s * 0.45), m.wh, m.iris, m.dk, m.gl);
  spots(g, m, [[-0.3, y + 0.62, 0.12, 0.045], [-0.42, y + 0.5, -0.18, 0.04], [-0.05, y + 0.66, -0.08, 0.035], [-0.55, y + 0.25, 0.22, 0.04]]);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU, [dx, up] = gait(ph, i % 3, i < 3 ? 1 : -1, 0.12, 0.1);
    walkArm(g, m, V(Math.cos(a) * 0.15, y - 0.2, Math.sin(a) * 0.15), a, 0.62, 0.1, dx, up, m.sk);
  }
  return g;
};

/** 묵액 사출충: 오징어. 지느러미 달린 긴 겉몸을 뒤로 세우고, 큰 눈 아래 대롱 끝에 얼음빛 먹물 방울 */
const ursInker: Build = (ph) => {
  const g = new THREE.Group(), m = ursMats();
  const y = 0.6 + Math.abs(sw(ph, 0.04, 2)), sway = sw(ph, 0.05, 1);
  tube(g, [V(0.15, y + 0.05, 0), V(-0.2, y + 0.35, 0), V(-0.55, y + 0.7, 0), V(-0.85 + sway, y + 1.0, 0)], (t) => 0.06 + 0.28 * Math.pow(Math.sin(Math.PI * (0.25 + 0.75 * t)), 0.6), m.sk, 12, 14);
  for (const s of [-1, 1]) {
    const f = mesh(ell(0.34, 0.04, 0.3, 10, 4), m.fn, -0.7 + sway * 0.8, y + 0.85, s * 0.26); f.rotation.set(s * 0.45, 0, 0.75); g.add(f);
  }
  spots(g, m, [[-0.1, y + 0.5, 0.22, 0.045], [-0.4, y + 0.75, 0.2, 0.04], [-0.1, y + 0.5, -0.22, 0.045], [-0.4, y + 0.75, -0.2, 0.04], [-0.55 + sway, y + 0.95, 0, 0.045]]);
  g.add(mesh(ell(0.3, 0.27, 0.32, 14, 8), m.bl, 0.22, y, 0));
  for (const s of [-1, 1]) eyeball(g, V(0.34, y + 0.1, s * 0.2), 0.15, V(1, 0.1, s * 0.6), m.wh, m.iris, m.dk, m.gl);
  // 먹물 대롱
  tube(g, [V(0.35, y - 0.15, 0), V(0.6, y - 0.12, 0), V(0.78, y - 0.02, 0)], (t) => 0.08 - t * 0.02, m.dk, 8, 6);
  g.add(lit(ell(0.11, 0.11, 0.11, 8, 6), m.gl, 0.84, y + 0.01, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 2.6, s = i % 2 ? 1 : -1, [dx, up] = gait(ph, i % 3, s, 0.12, 0.1);
    walkArm(g, m, V(0.2, y - 0.15, Math.sin(a) * 0.12), a * 0.6, 0.72, 0.1, dx, up, m.sk);
  }
  return g;
};

/** 늪 거수: 넓적한 아귀물고기 같은 큰 몸. 이마에서 늘어진 얼음빛 미끼 등불, 위로 솟은 두 눈, 등지느러미, 굵은 촉수 다리 넷 */
const ursBog: Build = (ph) => {
  const g = new THREE.Group(), m = ursMats();
  const y = 0.88 + Math.abs(sw(ph, 0.05, 2)), bob = sw(ph, 0.08, 1);
  g.add(mesh(ell(1.2, 0.72, 1.0, 18, 12), m.sk, 0, y + 0.1, 0));
  g.add(mesh(ell(1.05, 0.42, 0.85, 16, 8), m.bl, 0.12, y - 0.22, 0));
  // 넓은 입: 어두운 틈과 옅은 입술
  g.add(mesh(new THREE.TorusGeometry(0.62, 0.06, 4, 14, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), m.bl, 0.62, y - 0.08, 0));
  g.add(mesh(ell(0.12, 0.05, 0.6, 8, 4), m.dk, 1.08, y - 0.06, 0));
  for (const s of [-1, 1]) eyeball(g, V(0.72, y + 0.62, s * 0.42), 0.22, V(1, 0.35, s * 0.35), m.wh, m.iris, m.dk, m.gl);
  // 미끼 등불: 이마에서 앞으로 휘어 내려온 줄기 끝의 큰 빛 방울
  const lure = V(1.62, y + 1.15 + bob, 0);
  tube(g, [V(0.55, y + 0.75, 0), V(0.85, y + 1.5, 0), V(1.4, y + 1.6 + bob * 0.5, 0), lure], (t) => 0.06 - t * 0.03, m.dk, 6, 10);
  g.add(lit(ell(0.2, 0.2, 0.2, 10, 8), m.gl, lure.x, lure.y - 0.12, lure.z));
  // 등지느러미 셋
  for (let i = 0; i < 3; i++) {
    const f = mesh(ell(0.32, 0.36 - i * 0.06, 0.04, 10, 6), m.fn, -0.15 - i * 0.42, y + 0.8 - i * 0.08, 0); f.rotation.z = 0.5; g.add(f);
  }
  spots(g, m, [[0.2, y + 0.3, 0.92, 0.06], [-0.3, y + 0.35, 0.9, 0.05], [-0.75, y + 0.25, 0.7, 0.05], [0.2, y + 0.3, -0.92, 0.06], [-0.3, y + 0.35, -0.9, 0.05], [-0.75, y + 0.25, -0.7, 0.05]]);
  // 굵은 촉수 다리 넷
  ([[0.5, 0.75], [-0.6, 0.7]] as const).forEach(([x, z], i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, 0.3, 0.22);
      walkArm(g, m, V(x, y - 0.25, s * z * 0.6), s * (x > 0 ? 1.0 : 2.1), 0.95, 0.3, dx, up, m.sk);
    }
  });
  return g;
};

/** 심해 감시안: 해파리 갓을 쓴 커다란 눈 하나가 둥실 떠 있다. 갓 가장자리 얼음빛 테, 아래로 빛나는 가는 촉수 */
const ursEye: Build = (ph) => {
  const g = new THREE.Group(), m = ursMats();
  const y = 1.45 + sw(ph, 0.08, 1), t = ph >= 0 ? ph * TAU : 0;
  eyeball(g, V(0.08, y, 0), 0.52, V(1, 0.3, 0), m.wh, m.iris, m.dk, m.gl);
  // 갓: 눈 뒤쪽을 감싸는 둥근 덮개 (위에서 내려다봐도 눈이 보이게 뒤로 젖혔다)
  const hood = new THREE.Group(); hood.position.set(-0.05, y + 0.02, 0); hood.rotation.z = 1.15; g.add(hood);
  hood.add(mesh(dome(0.66, 0.6, 0.66, 16, 6), m.sk, 0, 0, 0));
  hood.add(lit(new THREE.TorusGeometry(0.66, 0.035, 4, 20).rotateX(Math.PI / 2), m.gl, 0, 0.0, 0));
  hood.add(mesh(dome(0.3, 0.22, 0.3, 10, 3), m.dk, 0, 0.5, 0));
  spots(hood, m, [[0.2, 0.5, 0.25, 0.04], [-0.3, 0.45, 0.25, 0.04], [0.2, 0.5, -0.25, 0.04], [-0.3, 0.45, -0.25, 0.04]]);
  // 가는 촉수: 눈 아래에서 늘어져 뒤로 흐른다
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, c = Math.cos(a) * 0.28, s = Math.sin(a) * 0.28, wv = Math.sin(t + i) * 0.08;
    const pts = [V(-0.1 + c, y - 0.3, s), V(-0.25 + c, y - 0.7, s * 1.2 + wv), V(-0.45 + c * 0.8, y - 1.05, s * 1.1 - wv), V(-0.65 + c * 0.6, y - 1.3, s)];
    tube(g, pts, (tt) => 0.075 * (1 - tt * 0.7), m.sk, 6, 8);
    g.add(lit(ell(0.035, 0.035, 0.035, 5, 4), m.gl, pts[3].x, pts[3].y, pts[3].z));
  }
  return g;
};

/** 심연 촉수 (5.5.1 다시 만듦): 땅을 뚫고 솟은 거대한 촉수 하나.
 * 이음매 없는 한 줄기 몸(뿌리 굵고 끝은 가늘게 말림), 등은 짙은 청회색·배는 옅은 색,
 * 안쪽 면에 납작한 빨판 두 줄(테두리만 청록빛), 둘레는 갈라져 들린 땅덩이와 진흙 구멍.
 * 자세: 걷기 자리(0~1)·숨쉬기(IDLE_POSE~)는 뿌리에서 끝으로 타고 오르는 물결,
 * 공격(ATTACK_POSE~)은 뒤로 젖혔다가 끝을 채찍처럼 앞으로 내리친다.
 * 모든 자세가 같은 꼭짓점 수여야 자세 사이를 섞을 수 있다(고리 수·빨판 수 고정). */
const TEN_RINGS = 30, TEN_SIDES = 12, TEN_LEN = 5.4, TEN_SUCK = 16;
/** 공격 여섯 단계의 젖힘(음수 = 뒤로)과 끝 말림 */
const TEN_ATK = [
  { lean: -0.55, curl: 1.6 },  // 몸을 뒤로 젖히며 치켜든다
  { lean: -0.95, curl: 0.9 },  // 가장 높이, 가장 뒤로
  { lean: 1.1, curl: 0.1 },    // 앞으로 휘둘러 내려온다
  { lean: 1.75, curl: -0.1 },  // 바닥에 철썩 (끝이 땅에 길게 깔린다)
  { lean: 1.68, curl: 0 },     // 붙은 채 잠깐
  { lean: 1.0, curl: 1.3 },    // 다시 일어선다
];
const ursTentacle: Build = (ph) => {
  const g = new THREE.Group();
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const it = idlePhase(ph);
  const t = it >= 0 ? it : ph >= 0 && ph < 1 ? ph * TAU : 0.9;
  let lean = 0.1 + Math.sin(t) * 0.1, curl = 2.4 + Math.sin(t + 1) * 0.35, wave = ph >= 0 ? 0.24 : 0.1;
  const stage = atk >= 0 ? Math.min(5, Math.round(atk * 6)) : -1;
  if (stage >= 0) { const k = TEN_ATK[stage]; lean = k.lean; curl = k.curl; wave = 0.05; }
  // 내리치는 단계(2~4)는 뿌리 쪽에서 크게 꺾여 몸 대부분이 바닥에 길게 눕는다
  const slam = stage >= 2 && stage <= 4;

  const rad = (s: number) => 0.66 * Math.pow(1 - s, 0.85) + 0.035;
  // 줄기 중심선: 위로 솟다가 끝으로 갈수록 앞(+x)으로 휘어 말린다
  const ctr: THREE.Vector3[] = [], ang: number[] = [];
  let x = 0, y = -0.35, th = 0;
  const ds = TEN_LEN / TEN_RINGS;
  for (let i = 0; i <= TEN_RINGS; i++) {
    const s = i / TEN_RINGS;
    const tip = Math.max(0, (s - 0.62) / 0.38);
    th = (slam ? lean * Math.min(1, s / 0.32) : lean * s * 1.25 + 0.22 * s) + Math.sin(s * TAU * 1.15 - t) * wave * s + curl * tip * tip * 1.6;
    // 내리칠 때 땅 밑으로 파고들지 않게: 땅에 닿은 마디는 바닥을 따라 눕는다
    const floor = 0.1 + rad(s) * 0.7;
    ctr.push(V(x, i > 2 ? Math.max(floor, y) : y, Math.sin(t * 0.5 + s * 2.2) * 0.28 * s * (atk >= 0 ? 0.3 : 1)));
    ang.push(th);
    x += Math.sin(th) * ds; y += Math.cos(th) * ds;
  }

  // 몸통: 고리마다 TEN_SIDES 꼭짓점. 안쪽(휘는 쪽)은 옅은 배 색, 바깥은 짙은 등 색
  const back = new THREE.Color(0x182b35), belly = new THREE.Color(0x7a9aa2), mid = new THREE.Color(0x2c4652);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= TEN_RINGS; i++) {
    const s = i / TEN_RINGS, c = ctr[i], a0 = ang[i];
    const nx = Math.cos(a0), ny = -Math.sin(a0); // 안쪽 방향 (xy 평면)
    const r0 = rad(s);
    for (let j = 0; j < TEN_SIDES; j++) {
      const phi = (j / TEN_SIDES) * TAU, cp = Math.cos(phi), spn = Math.sin(phi);
      const r = r0 * (1 + 0.045 * Math.cos(phi * 6)) * (cp > 0 ? 0.86 : 1); // 세로 골, 배는 조금 납작
      pos.push(c.x + nx * cp * r, c.y + ny * cp * r, c.z + spn * r);
      const k = THREE.MathUtils.smoothstep(cp, -0.1, 0.75);
      const cc = back.clone().lerp(mid, Math.max(0, -cp) < 0.5 ? 0.35 : 0).lerp(belly, k);
      col.push(cc.r, cc.g, cc.b);
    }
  }
  for (let i = 0; i < TEN_RINGS; i++) for (let j = 0; j < TEN_SIDES; j++) {
    const a1 = i * TEN_SIDES + j, b1 = i * TEN_SIDES + ((j + 1) % TEN_SIDES), c1 = a1 + TEN_SIDES, d1 = b1 + TEN_SIDES;
    idx.push(a1, c1, b1, b1, c1, d1);
  }
  const tipI = pos.length / 3; const e = ctr[TEN_RINGS];
  pos.push(e.x, e.y, e.z); col.push(back.r, back.g, back.b);
  for (let j = 0; j < TEN_SIDES; j++) idx.push(TEN_RINGS * TEN_SIDES + j, tipI, TEN_RINGS * TEN_SIDES + ((j + 1) % TEN_SIDES));
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx); body.computeVertexNormals();
  // 정점 색은 굽는 단계의 명암 칠하기(shadeModel)가 높이 명암으로 다시 칠하므로, 살빛은 재질 색으로 준다
  body.deleteAttribute('color');
  g.add(mesh(body, skin(0x24456e)));

  // 빨판: 안쪽 면에 두 줄, 뿌리에서 끝으로 작아진다. 납작한 살 접시 + 청록 테두리
  const cup = skin(0x7f989c), rim = glowMat(URS.glow, 1.8), hole = keep(new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.6 }));
  const up = V(0, 1, 0), q = new THREE.Quaternion();
  for (let n = 0; n < TEN_SUCK; n++) {
    const s = 0.07 + (n / (TEN_SUCK - 1)) * 0.8, f = s * TEN_RINGS, i0 = Math.min(TEN_RINGS - 1, Math.floor(f)), w = f - i0;
    const c = ctr[i0].clone().lerp(ctr[i0 + 1], w), a0 = ang[i0] + (ang[i0 + 1] - ang[i0]) * w;
    const side = n % 2 ? 1 : -1, r = rad(s), sr = r * 0.42;
    const nrm = V(Math.cos(a0), -Math.sin(a0), side * 0.55).normalize();
    const at = c.clone().addScaledVector(nrm, r * 0.86);
    q.setFromUnitVectors(up, nrm);
    const disc = new THREE.CylinderGeometry(sr, sr * 1.1, sr * 0.45, 10).applyQuaternion(q).translate(at.x, at.y, at.z);
    g.add(mesh(disc, cup));
    const ring = new THREE.TorusGeometry(sr * 0.72, sr * 0.14, 4, 12).rotateX(Math.PI / 2).applyQuaternion(q);
    const ro = at.clone().addScaledVector(nrm, sr * 0.24);
    g.add(lit(ring.translate(ro.x, ro.y, ro.z), rim));
    const pit = new THREE.CircleGeometry(sr * 0.5, 8).rotateX(-Math.PI / 2).applyQuaternion(q);
    const po = at.clone().addScaledVector(nrm, sr * 0.25);
    g.add(mesh(pit.translate(po.x, po.y, po.z), hole));
  }

  // 5.10 등줄기 얼음빛 점: 바깥(등) 면에 한 줄, 뿌리에서 끝으로 작아진다 (개수 고정)
  const dot = rim;
  for (let n = 0; n < 10; n++) {
    const s = 0.12 + (n / 9) * 0.74, f = s * TEN_RINGS, i0 = Math.min(TEN_RINGS - 1, Math.floor(f)), w = f - i0;
    const c = ctr[i0].clone().lerp(ctr[i0 + 1], w), a0 = ang[i0] + (ang[i0 + 1] - ang[i0]) * w;
    const at = c.clone().addScaledVector(V(-Math.cos(a0), Math.sin(a0), 0), rad(s) * 0.97);
    const r = rad(s) * 0.17;
    g.add(lit(ell(r, r, r, 6, 4), dot, at.x, at.y, at.z));
  }

  // 땅: 진흙 구멍 + 갈라져 들린 땅덩이·돌 (자세와 무관하게 같은 자리)
  const mud = keep(new THREE.MeshStandardMaterial({ color: 0x1a201c, roughness: 0.35 }));
  const dirt = keep(new THREE.MeshStandardMaterial({ color: 0x3a3428, roughness: 0.95, flatShading: true }));
  const rock = keep(new THREE.MeshStandardMaterial({ color: 0x4a4a46, roughness: 0.85, flatShading: true }));
  g.add(mesh(new THREE.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2), mud, 0, 0.03, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3 * Math.sin(i * 2.7), d = 0.95 + 0.25 * Math.sin(i * 1.9);
    const sz = 0.28 + 0.14 * Math.abs(Math.sin(i * 3.1));
    const chunk = new THREE.DodecahedronGeometry(sz, 0).scale(1.4, 0.55, 1)
      .rotateZ(0.5 + 0.3 * Math.sin(i)).rotateY(-a);
    g.add(mesh(chunk, i % 3 === 0 ? rock : dirt, Math.cos(a) * d, sz * 0.35, Math.sin(a) * d));
  }
  return g;
};

/* ═════════════ 5.11 미친 심층 무리: 같은 몸 + 병든 발광 + 검은 뿌리 줄기 ═════════════ */
/**
 * 굶주림의 색. (5.12) 크쉬르의 검붉은 갑각·잉걸불 주황과 헷갈리지 않게, 핏빛 대신 멍든 보랏빛 살 + 자홍빛 발광으로 바꿨다.
 * vein: 뿌리 줄기 속을 흐르는 자홍빛 핏줄 (몸 위를 기는 줄기가 은은히 빛난다)
 */
const ROT = {
  glow: 0xff2a78, glowEm: 0xff1468, maroon: 0x34103e, bodyEm: 0x3a0a48, bone: 0xa89a78,
  root: 0x10060f, rootHi: 0x2a0f30, vein: 0xc0187a,
};

/** 재질 하나를 굶주림 색으로: 발광은 자홍빛, 몸은 멍든 보랏빛(안에서 희미하게 빛난다), 이빨·흰자는 누렇게 바랜 뼈색 */
function rotMat(m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial) return m;
  const c = s.clone();
  if (s.emissiveIntensity > 0.5 && s.emissive.getHex() !== 0) {
    c.color.setHex(ROT.glow); c.emissive.setHex(ROT.glowEm); c.emissiveIntensity = 1.4;
    return c;
  }
  const hsl = { h: 0, s: 0, l: 0 }; s.color.getHSL(hsl);
  if (hsl.l > 0.6) { c.color.lerp(new THREE.Color(ROT.bone), 0.7); return c; }
  c.color.multiplyScalar(0.3).lerp(new THREE.Color(ROT.maroon), 0.82);
  // 병든 속빛: 어두운 화면에서도 보랏빛 몸이 크쉬르의 검붉은 갑각과 갈린다
  c.emissive.setHex(ROT.bodyEm); c.emissiveIntensity = 0.55;
  return c;
}

/** 위치마다 늘 같은 난수 (자세가 바뀌어도 뿌리가 같은 자리에 돋게) */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

const _ray = new THREE.Raycaster(), _down = V(0, -1, 0);
/**
 * 검은 뿌리 줄기 n 가닥: 몸 위를 위에서 내려다본 자리에 붙여 앞뒤로 기어가게 한다. 가닥마다 핏빛 마디 둘.
 * 자세마다 부품 수·분할 수가 같도록 맞추지 못한 점은 몸 가운데 높이로 채운다.
 */
function rootStreaks(g: THREE.Group, n: number, seed: number): void {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(V(0, 0, 0));
  const targets: THREE.Object3D[] = [];
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) targets.push(o); });
  const rnd = seeded(seed);
  // (5.12) 뿌리 줄기는 자홍빛 핏줄처럼 은은히 빛난다
  const root = keep(new THREE.MeshStandardMaterial({ color: ROT.root, emissive: ROT.vein, emissiveIntensity: 0.85, roughness: 0.6, metalness: 0.05 }));
  const knot = keep(new THREE.MeshStandardMaterial({ color: ROT.glow, emissive: ROT.glowEm, emissiveIntensity: 1.4, roughness: 0.4 }));
  const R = 0.032 * Math.max(size.x, size.z), K = 6;
  for (let i = 0; i < n; i++) {
    const z0 = box.min.z + size.z * (0.22 + 0.56 * rnd());
    const x0 = box.min.x + size.x * (0.1 + 0.35 * rnd()), x1 = Math.min(box.max.x - size.x * 0.08, x0 + size.x * (0.35 + 0.3 * rnd()));
    const wig = size.z * (0.05 + 0.06 * rnd()), ph0 = rnd() * TAU;
    const pts: V3[] = [];
    for (let k = 0; k < K; k++) {
      const x = x0 + (x1 - x0) * (k / (K - 1)), z = z0 + Math.sin(ph0 + k * 1.4) * wig;
      _ray.set(V(x, box.max.y + 1, z), _down);
      const hit = _ray.intersectObjects(targets, false)[0];
      const p = hit ? hit.point.clone().add(V(0, R * 0.6, 0)) : V(x, box.min.y + size.y * 0.55, z);
      if (pts.length && p.distanceTo(pts[pts.length - 1]) < R) p.x += R * 1.5;
      pts.push(p);
    }
    tube(g, pts, (t) => R * (1.1 - 0.7 * t), root, 5, 10);
    g.add(lit(ell(R * 0.9, R * 0.8, R * 0.9, 6, 4), knot, pts[2].x, pts[2].y + R * 0.4, pts[2].z));
  }
}

/** 심층족 모양 하나를 미친 무리로: 재질을 굶주림 색으로 바꾸고 뿌리 줄기를 두른다 (모양은 그대로 다시 쓴다) */
export function corrupt(build: Build, seed: number, roots = 5, extra?: (g: THREE.Group) => void): Build {
  return (ph) => {
    const g = build(ph);
    const swap = new Map<THREE.Material, THREE.Material>();
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      let r = swap.get(m.material);
      if (!r) { r = rotMat(m.material); swap.set(m.material, r); }
      m.material = r;
    });
    extra?.(g);
    rootStreaks(g, roots, seed);
    return g;
  };
}

/** 등에서 솟은 검은 뿌리 가시 (보스 장식): 몸 위 높이에서 바깥·위로 휜다 */
const backRoots = (n: number, len: number, seed: number) => (g: THREE.Group): void => {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(V(0, 0, 0));
  const rnd = seeded(seed), mat = keep(new THREE.MeshStandardMaterial({ color: ROT.rootHi, roughness: 0.8 })), gl = glow(ROT.glow, 1.3);
  for (let i = 0; i < n; i++) {
    const x = box.min.x + size.x * (0.2 + 0.6 * (i + 0.5) / n), z = (rnd() - 0.5) * size.z * 0.3, y = box.min.y + size.y * 0.8;
    const s = i % 2 ? 1 : -1, l = len * (0.7 + 0.5 * rnd());
    const pts = [V(x, y - l * 0.2, z), V(x - l * 0.1, y + l * 0.35, z + s * l * 0.2), V(x - l * 0.3, y + l * 0.7, z + s * l * 0.45), V(x - l * 0.55, y + l * 0.85, z + s * l * 0.7)];
    tube(g, pts, (t) => l * 0.08 * (1 - 0.85 * t), mat, 6, 10);
    g.add(lit(ell(l * 0.06, l * 0.06, l * 0.06, 6, 4), gl, pts[1].x, pts[1].y, pts[1].z));
  }
};

/* ═════════════ 5.11 뿌리 구조물·보스 (사람 몸·짐승 몸이 아닌 뿌리 덩어리) ═════════════ */
const rootMats = () => ({
  rt: keep(new THREE.MeshStandardMaterial({ color: ROT.root, roughness: 0.82, metalness: 0.05 })),
  rh: keep(new THREE.MeshStandardMaterial({ color: ROT.rootHi, roughness: 0.75, metalness: 0.05 })),
  fl: skin(0x4a0e14, 0.45),
  gl: keep(new THREE.MeshStandardMaterial({ color: ROT.glow, emissive: ROT.glowEm, emissiveIntensity: 1.3, roughness: 0.35 })),
  mud: keep(new THREE.MeshStandardMaterial({ color: 0x1a0a0c, roughness: 0.95 })),
});
type RootMats = ReturnType<typeof rootMats>;

/** 땅에서 솟아 가운데로 모이는 굵은 뿌리 n 가닥 (꼬여 오른다) */
function rootArch(g: THREE.Object3D, m: RootMats, n: number, reach: number, top: V3, r: number, twist: number, seed: number): void {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.4, d = reach * (0.8 + 0.3 * rnd());
    const foot = V(Math.cos(a) * d, -0.05, Math.sin(a) * d);
    const mid = V(Math.cos(a + twist) * d * 0.6, top.y * (0.45 + 0.15 * rnd()), Math.sin(a + twist) * d * 0.6);
    const hi = V(top.x + Math.cos(a + twist * 2) * r * 2, top.y * 0.85, top.z + Math.sin(a + twist * 2) * r * 2);
    tube(g, [foot, foot.clone().lerp(mid, 0.5).add(V(0, top.y * 0.12, 0)), mid, hi, top], (t) => r * (1.25 - 0.75 * t), i % 3 ? m.rt : m.rh, 7, 14);
  }
}
/** 핏빛 마디 (숨 쉬듯 부푼다) + 그 위를 감은 검은 실뿌리 */
function bulb(g: THREE.Object3D, m: RootMats, at: V3, r: number, k: number): void {
  g.add(mesh(ell(r * k, r * 1.25 * k, r * k, 12, 9), m.fl, at.x, at.y, at.z));
  g.add(lit(ell(r * 0.75 * k, r * 1.0 * k, r * 0.75 * k, 10, 7), m.gl, at.x, at.y + r * 0.08, at.z));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.add(mesh(new THREE.TorusGeometry(r * 1.02 * k, r * 0.09, 4, 14).rotateX(Math.PI / 2 + 0.5).rotateY(a), m.rt, at.x, at.y + (i - 1) * r * 0.35, at.z));
  }
}
const breath = (ph: number, k = 0.06) => 1 + (ph >= 0 ? Math.sin(ph * TAU) * k : 0);
/** 검게 썩은 땅 원판 */
const mire = (g: THREE.Object3D, m: RootMats, r: number) => g.add(mesh(new THREE.TorusGeometry(r * 0.55, r * 0.12, 4, 18).rotateX(Math.PI / 2).scale(1, 0.4, 1), m.mud, 0, 0.02, 0));

/** 뿌리 마디: 땅에서 솟은 뿌리 여섯 가닥이 핏빛 마디 하나를 받쳐 든다 */
const rootNode: Build = (ph) => {
  const g = new THREE.Group(), m = rootMats();
  mire(g, m, 1.25);
  const top = V(0, 1.25, 0);
  rootArch(g, m, 6, 1.05, top, 0.09, 0.7, 11);
  bulb(g, m, V(0, 1.4, 0), 0.34, breath(ph));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; spike(g, V(Math.cos(a) * 0.3, 1.55, Math.sin(a) * 0.3), V(Math.cos(a), 0.8, Math.sin(a)), 0.32, 0.05, m.rt, 4); }
  return g;
};

/** 뿌리 군락: 마디 셋을 굵은 뿌리 열 가닥이 엉켜 받친다 */
const rootCluster: Build = (ph) => {
  const g = new THREE.Group(), m = rootMats();
  mire(g, m, 1.7);
  rootArch(g, m, 10, 1.45, V(0, 1.9, 0), 0.12, 0.9, 23);
  const k = breath(ph);
  bulb(g, m, V(0, 2.1, 0), 0.42, k);
  bulb(g, m, V(0.6, 1.25, 0.35), 0.28, breath(ph + 0.33));
  bulb(g, m, V(-0.5, 1.1, -0.45), 0.26, breath(ph + 0.66));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; spike(g, V(Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9), V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6), 0.55, 0.07, m.rh, 4); }
  return g;
};

/** 「얽힘」: 거대한 뿌리 덤불. 땅에서 솟은 뿌리들이 서로 엇갈려 둥근 지붕을 이루고, 안에 핏빛 마디 다섯, 꼭대기에 뿌리 기둥 */
const rootTangle: Build = (ph) => {
  const g = new THREE.Group(), m = rootMats();
  mire(g, m, 2.4);
  rootArch(g, m, 9, 2.1, V(0, 2.6, 0), 0.16, 1.2, 31);
  rootArch(g, m, 7, 1.9, V(0.2, 2.2, -0.1), 0.12, -1.0, 37);
  tube(g, [V(0, 0, 0), V(0.15, 1.2, 0.1), V(-0.1, 2.4, 0), V(0.1, 3.4, -0.1), V(-0.2, 4.1, 0.1)], (t) => 0.3 * (1 - 0.8 * t), m.rh, 9, 16);
  const k = breath(ph, 0.05);
  const nodes: Array<[number, number, number, number]> = [[0, 1.3, 0, 0.5], [0.9, 0.9, 0.6, 0.3], [-0.9, 0.95, 0.4, 0.32], [0.5, 1.0, -0.95, 0.3], [-0.2, 2.9, 0.1, 0.28]];
  nodes.forEach(([x, y, z, r], i) => bulb(g, m, V(x, y, z), r, i % 2 ? breath(ph + 0.5, 0.05) : k));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spike(g, V(Math.cos(a) * 1.7, 0.4, Math.sin(a) * 1.7), V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), 0.7, 0.09, m.rt, 4); }
  return g;
};

/** 굶주림의 뿌리 심장: 땅에 박힌 굵은 동맥 뿌리 여덟이 받친 거대한 심장. 갈라진 틈과 핏줄이 핏빛으로 빛나며 뛴다 */
const rootHeart: Build = (ph) => {
  const g = new THREE.Group(), m = rootMats();
  mire(g, m, 2.6);
  const k = 1 + (ph >= 0 ? Math.max(0, Math.sin(ph * TAU)) ** 3 * 0.08 : 0), cy = 2.2;
  // 동맥 뿌리: 땅에서 심장 아랫면으로
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, d = 2.2 + (i % 2) * 0.3;
    tube(g, [V(Math.cos(a) * d, -0.05, Math.sin(a) * d), V(Math.cos(a) * d * 0.75, 0.35, Math.sin(a) * d * 0.75), V(Math.cos(a + 0.3) * 0.9, cy - 1.1, Math.sin(a + 0.3) * 0.9), V(Math.cos(a + 0.5) * 0.4, cy - 0.4, Math.sin(a + 0.5) * 0.4)], (t) => 0.26 * (1 - 0.5 * t), i % 2 ? m.rt : m.rh, 8, 14);
  }
  // 심장: 살 + 안쪽 빛 + 핏줄 덩굴
  g.add(mesh(ell(1.15 * k, 1.35 * k, 1.0 * k, 18, 14), m.fl, 0, cy, 0));
  g.add(lit(ell(1.02 * k, 1.2 * k, 0.88 * k, 14, 10), m.gl, 0.12, cy + 0.05, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const pts = [0, 1, 2, 3, 4].map((j) => { const b = -1.1 + j * 0.55, rr = Math.cos(b * 0.9) * 1.17 * k; return V(Math.cos(a + j * 0.35) * rr, cy + Math.sin(b) * 1.36 * k, Math.sin(a + j * 0.35) * rr * 0.87); });
    tube(g, pts, () => 0.07, m.rt, 5, 12);
  }
  // 꼭대기 판막 둘: 위로 솟은 굵은 관
  for (const s of [-1, 1]) tube(g, [V(s * 0.35, cy + 1.0, 0), V(s * 0.5, cy + 1.7, s * 0.2), V(s * 0.9, cy + 2.1, s * 0.4)], (t) => 0.28 * (1 - 0.4 * t), m.rh, 9, 10);
  for (const s of [-1, 1]) g.add(lit(new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2), m.gl, s * 0.9, cy + 2.12, s * 0.4));
  return g;
};

/* ═════════════ 테레스: 바랜 뼈빛 살갗, 굴 흙빛 가죽, 울림 청록 (5.14) ═════════════ */
const TRS = { hide: 0xa29684, dk: 0x3c352c, bone: 0xe2d6b4, leather: 0x5a4636, glow: 0x8fe0cf };
const trsMats = () => ({ hd: skin(TRS.hide, 0.7), dk: stone(TRS.dk), bn: skin(TRS.bone, 0.45), lt: skin(TRS.leather, 0.85), gl: glow(TRS.glow, 2.0) });
type TrsMats = ReturnType<typeof trsMats>;
/** 눈 없는 머리: 길쭉한 머리통, 눈자리를 가로지르는 흉터 띠, 양옆으로 벌어진 떨림 더듬이(끝에 울림빛) */
function blindHead(g: THREE.Object3D, m: TrsMats, at: V3, k: number, quiver: number): void {
  g.add(mesh(ell(0.26 * k, 0.2 * k, 0.2 * k), m.hd, at.x, at.y, at.z));
  g.add(mesh(ell(0.05 * k, 0.04 * k, 0.21 * k, 8, 4), m.lt, at.x + 0.12 * k, at.y + 0.04 * k, at.z));
  for (const s of [-1, 1]) {
    const tip = V(at.x - 0.05 * k, at.y + 0.28 * k + quiver, at.z + s * 0.36 * k);
    tube(g, [V(at.x, at.y + 0.08 * k, at.z + s * 0.12 * k), V(at.x - 0.02 * k, at.y + 0.22 * k, at.z + s * 0.26 * k), tip], (t) => 0.035 * k * (1 - 0.6 * t), m.hd, 5, 6);
    g.add(lit(ell(0.04 * k, 0.04 * k, 0.04 * k, 5, 4), m.gl, tip.x, tip.y, tip.z));
  }
}

/** 굴 투석병: 몸을 세운 작은 굴 사냥꾼. 한 손에 가죽 투석끈을 빙빙 돌린다 */
const trsSlinger: Build = (ph) => {
  const g = new THREE.Group(), m = trsMats();
  const y = 0.48 + Math.abs(sw(ph, 0.025, 2));
  g.add(mesh(ell(0.36, 0.2, 0.24), m.hd, -0.15, y + 0.04, 0));
  const chest = V(0.15, y + 0.4, 0);
  tube(g, [V(0.0, y + 0.08, 0), V(0.1, y + 0.25, 0), chest], (t) => 0.15 - t * 0.04, m.hd, 8, 6);
  g.add(mesh(ell(0.16, 0.15, 0.22, 8, 6), m.lt, chest.x - 0.02, chest.y + 0.03, 0));
  blindHead(g, m, V(chest.x + 0.1, chest.y + 0.24, 0), 0.75, sw(ph, 0.03, 2));
  const spin = ph * TAU * 2;
  const hand = V(chest.x + 0.05, chest.y + 0.35, -0.2);
  seg(g, V(chest.x, chest.y + 0.1, -0.16), hand, 0.045, 0.035, m.hd, 5);
  const stone2 = V(hand.x + Math.cos(spin) * 0.3, hand.y + 0.05, hand.z + Math.sin(spin) * 0.3);
  seg(g, hand, stone2, 0.012, 0.012, m.lt, 4);
  g.add(mesh(ell(0.06, 0.05, 0.06, 6, 4), m.bn, stone2.x, stone2.y, stone2.z));
  legPairs(g, ph, [[0.1, 0.42, y - 0.04, 0.12, 0.38], [-0.38, -0.66, y - 0.04, 0.12, 0.4]], 0.34, 0.08, 0.04, m.hd, 0.18, 5);
  return g;
};

/**
 * 굴 방패꾼: 넓고 낮은 몸, 앞에 굴 짐승 등딱지로 만든 큰 방패. 둥글게 부푼 검은 등딱지가 마디 다섯으로 겹쳐 있고
 * 마디 끝마다 뼈 능선, 가장자리는 짐승 가죽 테와 바깥으로 휜 뼈 가시, 마디 가운데마다 울림빛 점.
 */
const trsShield: Build = (ph) => {
  const g = new THREE.Group(), m = trsMats();
  const y = 0.52 + Math.abs(sw(ph, 0.02, 2));
  g.add(mesh(ell(0.5, 0.3, 0.38), m.hd, -0.15, y + 0.06, 0));
  g.add(mesh(dome(0.5, 0.3, 0.4, 12, 4), m.dk, -0.15, y + 0.2, 0));
  blindHead(g, m, V(0.3, y + 0.35, 0), 0.85, sw(ph, 0.02, 2));
  // 방패 (+x 를 향함): 아래가 조금 좁은 달걀꼴, 가로·세로로 둥글게 부푼 등딱지
  const S = new THREE.Group(); S.position.set(0.44, y + 0.3, 0); S.rotation.z = -0.06; g.add(S);
  const H0 = -0.55, H1 = 0.62, W = 0.48;
  const hw = (v: number) => { const t = (v - (H0 + H1) / 2) / ((H1 - H0) / 2); return W * Math.pow(Math.max(0, 1 - t * t), 0.62) * (1 - 0.12 * Math.max(0, -t)); };
  const f: ShieldForm = { v0: H0, v1: H1, thick: 0.07, rows: 14, cols: 6, hw, bulge: (u, v) => 0.17 * (1 - (u / W) ** 2) * (1 - ((v - 0.04) / 0.7) ** 2) };
  S.add(mesh(shieldBody(f, 0.02), m.dk));
  S.add(mesh(shieldRim(f, 0.045, 0.028, 0.012), m.bn));
  const seam = glow(TRS.glow, 1.5);
  // 겹친 마디: 위에서 아래로 덮어 내려오는 판 다섯, 아래 끝마다 뼈 능선
  const cuts = [0.5, 0.26, 0.02, -0.22, -0.42];
  cuts.forEach((lo, i) => {
    const hi = i === 0 ? H1 - 0.05 : cuts[i - 1] + 0.03;
    const sub = { v0: lo, v1: hi, thick: 0.03, rows: 3, cols: 6, hw: (v: number) => Math.max(0, hw(v) - 0.06), lift: 0.006 * i };
    S.add(mesh(frontPlate(f, sub, 0.012), m.dk));
    const w0 = Math.max(0, hw(lo) - 0.08), line: Array<[number, number]> = [];
    for (let k = 0; k <= 8; k++) { const u = -w0 + (2 * w0 * k) / 8; line.push([u, lo + 0.02 + 0.03 * (1 - (u / (w0 || 1)) ** 2)]); }
    S.add(mesh(frontRib(f, line, 0.026, 0.018, 0.03 + 0.006 * i), m.hd));
    // 마디 사이 틈에서 새는 울림빛 (가운데 쪽만)
    S.add(lit(frontRib(f, line.slice(2, 7).map(([u, v]) => [u, v + 0.028] as [number, number]), 0.012, 0.004, 0.03 + 0.006 * i), seam));
  });
  // 가장자리 뼈 가시: 위·옆을 따라 바깥으로 (아래쪽엔 없음)
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 3.4, v = 0.04 + Math.cos(a) * 0.56, u = Math.sin(a) * 0.98 * hw(v);
    const len = i % 2 ? 0.14 : 0.22;
    spike(S, frontPoint(f, u, v, -0.02), V(0.35, Math.cos(a), Math.sin(a)), len, 0.04, m.bn, 5);
  }
  legPairs(g, ph, [[0.2, 0.5, y - 0.04, 0.2, 0.55], [-0.15, -0.15, y - 0.04, 0.22, 0.62], [-0.45, -0.75, y - 0.04, 0.2, 0.55]], 0.36, 0.1, 0.05, m.hd, 0.2, 5);
  return g;
};

/** 울림 사냥짐승: 낮고 긴 눈 없는 굴 짐승. 머리에서 앞으로 뻗은 넓은 떨림 더듬이, 등을 따라 울림빛 점 */
const trsBeast: Build = (ph) => {
  const g = new THREE.Group(), m = trsMats();
  const y = 0.42 + Math.abs(sw(ph, 0.04, 2));
  tube(g, [V(-0.85, y + 0.05, 0), V(-0.4, y + 0.12, 0), V(0.1, y + 0.1, 0), V(0.45, y + 0.04, 0)], (t) => 0.2 * (0.6 + Math.sin(t * Math.PI) * 0.5), m.hd, 10, 10, 0.8);
  g.add(mesh(ell(0.24, 0.14, 0.17), m.hd, 0.6, y + 0.02, 0));
  const open = 0.2 + Math.abs(sw(ph, 0.15, 2));
  for (const s of [-1, 1]) mandible(g, V(0.75, y - 0.03, s * 0.06), 0.35, open, s, 0.05, m.bn);
  for (const s of [-1, 1]) {
    const tip = V(1.05, y + 0.25 + sw(ph, 0.04, 2), s * 0.45);
    tube(g, [V(0.65, y + 0.1, s * 0.08), V(0.85, y + 0.22, s * 0.25), tip], (t) => 0.03 * (1 - 0.6 * t), m.hd, 5, 6);
    g.add(lit(ell(0.04, 0.04, 0.04, 5, 4), m.gl, tip.x, tip.y, tip.z));
  }
  for (let i = 0; i < 4; i++) g.add(lit(ell(0.04, 0.03, 0.04, 5, 3), m.gl, -0.6 + i * 0.3, y + 0.2, 0));
  tube(g, [V(-0.85, y + 0.05, 0), V(-1.2, y + 0.12, 0), V(-1.45, y + 0.25, 0)], (t) => 0.07 * (1 - t), m.hd, 6, 6);
  legPairs(g, ph, [[0.4, 0.75, y - 0.04, 0.12, 0.42], [-0.1, -0.1, y - 0.04, 0.13, 0.48], [-0.55, -0.9, y - 0.04, 0.12, 0.44]], 0.38, 0.1, 0.035, m.hd, 0.26, 5);
  return g;
};

/** 울림 말뚝: 땅에 비스듬히 박힌 굵은 뼈 말뚝. 감은 가죽 끈, 말뚝을 둘러 떨리는 울림빛 고리 둘 */
const trsStake: Build = (ph) => {
  const g = new THREE.Group(), m = trsMats();
  const pulse = ph >= 0 ? (Math.sin(ph * TAU) + 1) * 0.5 : 0.5;
  seg(g, V(0, 0, 0), V(0.12, 1.5, 0), 0.16, 0.08, m.bn, 7);
  spike(g, V(0.12, 1.5, 0), V(0.08, 1, 0), 0.3, 0.08, m.bn, 5);
  g.add(mesh(new THREE.TorusGeometry(0.15, 0.04, 4, 10).rotateX(Math.PI / 2), m.lt, 0.05, 0.75, 0));
  g.add(mesh(new THREE.TorusGeometry(0.13, 0.035, 4, 10).rotateX(Math.PI / 2), m.lt, 0.07, 1.0, 0));
  g.add(lit(new THREE.TorusGeometry(0.55 + pulse * 0.15, 0.025, 4, 20).rotateX(Math.PI / 2), m.gl, 0, 0.05, 0));
  g.add(lit(new THREE.TorusGeometry(0.9 + pulse * 0.2, 0.02, 4, 24).rotateX(Math.PI / 2), m.gl, 0, 0.03, 0));
  g.add(lit(ell(0.06, 0.06, 0.06, 5, 4), m.gl, 0.14, 1.6, 0));
  // 박힌 자리의 흙더미
  g.add(mesh(dome(0.4, 0.15, 0.4, 8, 3), m.dk, 0, 0, 0));
  return g;
};

export const DEEP_MODELS: Record<string, Build> = {
  odr_worm: odrWorm, odr_spitter: odrSpitter, odr_digger: odrDigger, odr_eggsac: odrEggsac, odr_mouth: odrMouth,
  ksh_jaw: kshJaw, ksh_thrower: kshThrower, ksh_trapper: kshTrapper, ksh_maw: kshMaw,
  urs_tendril: ursTendril, urs_inker: ursInker, urs_bog: ursBog, urs_eye: ursEye, urs_tentacle: ursTentacle,
  tr_slinger: trsSlinger, tr_shield: trsShield, tr_beast: trsBeast, tr_stake: trsStake,
  // 11장 닻 둘레에서 새어 나온 굶주림의 촉수: 우르샤 촉수 모양을 빌린다
  hg_tentacle: ursTentacle,
  // 5.11 미친 심층 무리: 같은 모양을 굶주림 색으로
  cd_worm: corrupt(odrWorm, 101, 4), cd_spitter: corrupt(odrSpitter, 102), cd_digger: corrupt(odrDigger, 103, 7),
  cd_eggsac: corrupt(odrEggsac, 104, 6), cd_mouth: corrupt(odrMouth, 105, 6),
  cd_jaw: corrupt(kshJaw, 106, 4), cd_thrower: corrupt(kshThrower, 107, 4), cd_trapper: corrupt(kshTrapper, 108, 5), cd_maw: corrupt(kshMaw, 109, 7),
  cd_tendril: corrupt(ursTendril, 110, 4), cd_inker: corrupt(ursInker, 111, 4), cd_bog: corrupt(ursBog, 112, 6), cd_eye: corrupt(ursEye, 113, 4),
  cd_tentacle: corrupt(ursTentacle, 114, 6),
  // 뿌리 구조물·보스
  cd_rootNode: rootNode, cd_rootCluster: rootCluster,
  cd_swallower: corrupt(odrWorm, 121, 9, backRoots(5, 0.7, 121)),
  cd_blackMother: corrupt(odrEggsac, 122, 9, backRoots(6, 0.8, 122)),
  cd_tangle: rootTangle, cd_rootHeart: rootHeart,
  // 15~16장 보스 연전의 뿌리 짐승 (data/enemies/corruptedDeepCh15.ts)
  cd15_maw: corrupt(kshMaw, 131, 9, backRoots(5, 0.7, 131)),
  cd15_bog: corrupt(ursBog, 132, 9, backRoots(5, 0.7, 132)),
  cd15_digger: corrupt(odrDigger, 133, 9, backRoots(6, 0.7, 133)),
  cd15_core: rootCluster,
  cd15_colossus: corrupt(odrDigger, 135, 11, backRoots(8, 0.9, 135)),
};
