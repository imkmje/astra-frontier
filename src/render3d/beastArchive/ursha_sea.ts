/** 보관: 우르샤의 옛 바다 생물 모양 (문어·오징어·아귀·눈알, 5.10~5.68). 게임은 읽지 않는다. */
import * as THREE from 'three';
import { gait, glowMat, lit, mesh } from '../frontierModels';

type Build = (ph: number) => THREE.Group;
type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const FWD = V(1, 0, 0);
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const skin = (hex: number, rough = 0.35) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 }));
const glow = (hex: number, k = 2.4) => keep(glowMat(hex, k));
const ell = (sx: number, sy: number, sz: number, w = 12, h = 8) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 반구 껍질(위쪽 반) */
const dome = (sx: number, sy: number, sz: number, w = 10, h = 4) => new THREE.SphereGeometry(1, w, h, 0, TAU, 0, Math.PI / 2).scale(sx, sy, sz);
const sw = (ph: number, k = 1, f = 1, o = 0) => (ph >= 0 ? Math.sin(ph * TAU * f + o) * k : 0);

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

const URS = { skin: 0x24456e, dark: 0x0e2038, belly: 0x8aa6c0, fin: 0x3a6a96, glow: 0xa8ecff, white: 0xe8f6ff };
const ursMats = () => ({
  sk: skin(URS.skin, 0.28), dk: skin(URS.dark, 0.3), bl: skin(URS.belly, 0.4), fn: skin(URS.fin, 0.3), gl: glow(URS.glow, 2.6),
  wh: skin(URS.white, 0.2), iris: glow(0x7fd8ff, 1.6),
});
type UrsMats = ReturnType<typeof ursMats>;
/** 큰 눈: 흰자 + 빛나는 홍채 + 검은 동공 + 반짝이는 점. dir 쪽을 본다 */
function eyeball(g: THREE.Object3D, at: V3, r: number, dir: V3, white: THREE.Material, iris: THREE.Material, pupil: THREE.Material, shine: THREE.Material): void {
  const e = new THREE.Group(); e.position.copy(at); e.quaternion.setFromUnitVectors(FWD, dir.clone().normalize()); g.add(e);
  const hi = r >= 0.3;
  e.add(mesh(ell(r, r, r, hi ? 20 : 12, hi ? 14 : 8), white));
  e.add(lit(ell(r * 0.3, r * 0.66, r * 0.66, hi ? 18 : 12, hi ? 10 : 6), iris, r * 0.78, 0, 0));
  e.add(mesh(ell(r * 0.2, r * 0.34, r * 0.34, 10, 6), pupil, r * 0.93, 0, 0));
  e.add(lit(ell(r * 0.1, r * 0.13, r * 0.13, 6, 4), shine, r * 0.98, r * 0.28, r * 0.22));
}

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

export const URSHA_SEA = { tendril: ursTendril, inker: ursInker, bog: ursBog, eye: ursEye };
