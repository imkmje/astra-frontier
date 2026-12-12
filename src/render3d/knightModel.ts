/**
 * (4.47) 벨로 기사단 모델: 결투 기사 · 방패 시종 · 화로 궁수 · 화염 기병.
 * 겹친 판갑(청동 테두리) + 사슬 속옷 + 주름진 천 망토. 칼날 가장자리만 달군 쇳빛으로 빛난다(광선검처럼 칼 전체가 빛나지 않게).
 * 팔다리는 원통 대신 가운데가 불룩한 판(돌림 단면)을 겹쳐 '깡통'처럼 보이지 않게 한다.
 * 앞이 +X, 위가 +Y. ph: -1 서 있기, 0~1 걷기 위상, SWING_POSE 휘두르기.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gait, glowMat, limb, lit, mesh } from './frontierModels';

/** units3d 의 SHOOT_POSE 와 같은 값 (휘두르는 순간) */
export const SWING_POSE = 2;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const steel = (hex = 0x8d8a84, rough = 0.38) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.85 }));
const cloth = (hex: number) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
const rb = (x: number, y: number, z: number, r = 0.03) => new RoundedBoxGeometry(x, y, z, 2, r);
const sph = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz);
/** 위쪽 반구 껍데기(어깨판·무릎판 한 겹) */
const cap = (sx: number, sy: number, sz: number, open = 0.5) => new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * open).scale(sx, sy, sz);
/** 돌림 단면: [반지름, 높이] 를 Y 축으로 돌린다. dx 앞뒤, dz 좌우 배율 */
const lathe = (pts: Array<[number, number]>, dx = 1, dz = 1, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg).scale(dx, 1, dz);
const ring = (r: number, tube = 0.008) => new THREE.TorusGeometry(r, tube, 5, 24).rotateX(Math.PI / 2);
const UP = V(0, 1, 0);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

interface Mats { plate: THREE.Material; dark: THREE.Material; mail: THREE.Material; trim: THREE.Material; cape: THREE.Material; leather: THREE.Material; ember: THREE.Material }
const knightMats = (): Mats => ({
  plate: steel(0xa8a49c, 0.3), dark: steel(0x48433e, 0.5), mail: steel(0x3a3836, 0.65), trim: steel(0xb08a4a, 0.35),
  cape: cloth(0x6a1f16), leather: cloth(0x3a2c22), ember: glowMat(0xffb347, 2.4),
});

/** a 에서 dir 쪽으로 세운 무리(group): 그 안에서는 +Y 가 dir */
function along(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3): THREE.Group {
  const o = new THREE.Group(); o.position.copy(at); o.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); g.add(o); return o;
}

/**
 * 판갑 마디 하나: 사슬 속심 + 가운데가 불룩하고 끝이 좁아지는 판 + 청동 테두리.
 * a → b 방향, r1(a쪽) r2(b쪽). 판이 덮는 비율 cover.
 */
function plated(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, k: Mats, cover = 0.8): THREE.Group {
  const L = a.distanceTo(b);
  const o = along(g, a, b.clone().sub(a));
  o.add(mesh(new THREE.CylinderGeometry(r2 * 0.78, r1 * 0.78, L, 12), k.mail, 0, L / 2, 0));
  const s0 = L * (1 - cover) * 0.5, s1 = L - s0;
  const mid = (r1 + r2) / 2;
  o.add(mesh(lathe([[r1 * 0.9, s0], [r1 * 1.02, s0 + (s1 - s0) * 0.15], [mid * 1.1, s0 + (s1 - s0) * 0.5], [r2 * 1.02, s0 + (s1 - s0) * 0.88], [r2 * 0.86, s1]], 1, 0.92), k.plate));
  o.add(lit(ring(r1 * 0.95, 0.007), k.trim, 0, s0 + 0.004, 0));
  o.add(lit(ring(r2 * 0.92, 0.007), k.trim, 0, s1 - 0.004, 0));
  return o;
}

/** 관절판: 둥근 덮개 + 바깥쪽 부채꼴 날개 */
function cop(g: THREE.Object3D, at: THREE.Vector3, r: number, k: Mats, side: number, fwd = 1): void {
  g.add(mesh(sph(r, r * 0.9, r), k.plate, at.x + fwd * r * 0.25, at.y, at.z));
  const w = mesh(new THREE.CylinderGeometry(r * 1.2, r * 0.2, 0.012, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2), k.plate, at.x, at.y, at.z + side * r * 0.75);
  w.rotation.y = side > 0 ? 0 : Math.PI; g.add(w);
  g.add(lit(sph(r * 0.18, r * 0.18, r * 0.18), k.trim, at.x + fwd * r * 1.1, at.y, at.z));
}

/**
 * 천 한 장: 위 폭 wTop, 아래 폭 wBot, 길이 L. dir=-1 이면 등 뒤로, +1 이면 앞으로 늘어진다.
 * 세로 주름이 아래로 갈수록 깊어지고, 아래 끝은 해져 들쭉날쭉하다. wind: 걸을 때 뒤로 날림.
 */
function clothSheet(wTop: number, wBot: number, L: number, dir: number, folds: number, amp: number, wind: number, hug = 0): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 10, 16);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = 0.5 - p.getY(i);           // u: -0.5~0.5 (좌우), v: 0 위 ~ 1 아래
    const z = u * (wTop + (wBot - wTop) * v);
    const fold = Math.sin(u * folds * Math.PI * 2 + v * 1.7) * amp * (0.15 + v);
    // 위쪽은 어깨를 감싸 양 끝이 앞으로 돈다
    const wrap = hug * (1 - clamp01(v * 5)) * (u * 2) ** 2;
    const x = dir * (0.02 + v * v * 0.12 + fold + wind * v * v) - dir * wrap;
    const jag = v > 0.94 ? (Math.sin(u * 37) * 0.5 + 0.5) * 0.07 : 0;
    p.setXYZ(i, x, -v * L + jag, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 대검: 손잡이 끝이 원점, +Y 로 칼날. len 칼날 길이 */
function greatsword(o: THREE.Object3D, k: Mats, len: number, w: number): void {
  o.add(mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.32, 8), k.leather, 0, 0.18, 0));            // 손잡이(가죽 감개)
  for (let i = 0; i < 4; i++) o.add(lit(ring(0.029, 0.004).rotateX(Math.PI / 2).rotateX(-Math.PI / 2), k.trim, 0, 0.06 + i * 0.08, 0));
  o.add(mesh(new THREE.OctahedronGeometry(0.045).scale(1, 1.3, 1), k.trim, 0, 0, 0));             // 손잡이 끝 마름모
  // 십자 가드: 끝이 살짝 아래로 휜 막대
  for (const s of [-1, 1]) o.add(mesh(new THREE.CylinderGeometry(0.014, 0.022, w * 2.2, 6).rotateX(Math.PI / 2 + s * 0.18), k.dark, 0, 0.35, s * w * 1.05));
  o.add(mesh(rb(0.06, 0.06, 0.06, 0.015), k.trim, 0, 0.36, 0));
  // 칼날: 리카소(밑동) 다음 넓게, 끝으로 좁아지는 쇳덩이 + 양쪽 가장자리만 달군 빛
  const blade = new THREE.Shape([V2(-w * 0.7, 0), V2(w * 0.7, 0), V2(w * 0.7, len * 0.08), V2(w, len * 0.12), V2(w * 0.85, len * 0.85), V2(0, len), V2(-w * 0.85, len * 0.85), V2(-w, len * 0.12), V2(-w * 0.7, len * 0.08)]);
  const bg = new THREE.ExtrudeGeometry(blade, { depth: 0.016, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 }).translate(0, 0.39, -0.008);
  o.add(mesh(bg, k.plate));
  o.add(mesh(new THREE.BoxGeometry(w * 0.22, len * 0.72, 0.04), k.dark, 0, 0.39 + len * 0.45, 0));  // 가운데 홈
  for (const s of [-1, 1]) {
    const e = lit(new THREE.BoxGeometry(0.012, len * 0.74, 0.034), k.ember, s * w * 0.93, 0.39 + len * 0.48, 0);
    e.rotation.z = s * 0.012; o.add(e);
  }
  o.add(lit(new THREE.ConeGeometry(w * 0.45, len * 0.15, 4), k.ember, 0, 0.39 + len * 0.925, 0));
}

/** 판갑 사람 몸: 다리·몸통·투구·망토. 팔은 따로 붙인다. 어깨 위치를 돌려준다 */
function armoredBody(g: THREE.Group, ph: number, k: Mats, opt: { bulk: number; cape: boolean; helm: 'great' | 'kettle' | 'hood'; lean?: number }): { sh: [THREE.Vector3, THREE.Vector3]; chestY: number } {
  const b = opt.bulk;
  const walking = ph >= 0 && ph !== SWING_POSE;
  const bob = walking ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.03 : 0;
  const hipY = 1.02 + bob;
  // ── 다리: 넓적다리판 · 무릎판(날개) · 정강이판 · 뾰족 쇠신
  for (const s of [1, -1]) {
    const [dx, up] = ph === SWING_POSE ? [s * 0.2, 0] : walking ? gait(ph, 0, s, 0.24, 0.13) : [s * 0.03, 0];
    const hip = V(0, hipY, s * 0.11 * b), foot = V(dx - 0.02, 0.07 + up, s * 0.15 * b);
    const knee = V((hip.x + foot.x) / 2 + 0.06, (hip.y + foot.y) / 2 + 0.01, s * 0.13 * b);
    plated(g, hip, knee, 0.085 * b, 0.06 * b, k, 0.85);
    plated(g, knee, foot, 0.058 * b, 0.045 * b, k, 0.78);
    cop(g, knee, 0.062 * b, k, s);
    const sab = new THREE.Group(); sab.position.copy(foot); g.add(sab);
    sab.add(mesh(lathe([[0.05, 0], [0.058, 0.03], [0.05, 0.07]], 1.3, 0.9), k.plate, 0, -0.06, 0));
    sab.add(mesh(new THREE.ConeGeometry(0.045, 0.2, 10).rotateZ(-Math.PI / 2).scale(1, 0.55, 0.9), k.plate, 0.12, -0.045, 0));
  }
  const torso = new THREE.Group(); torso.position.set(0, hipY, 0); torso.rotation.z = -(opt.lean ?? 0); g.add(torso);
  // ── 허리 아래: 겹친 치마판 3단 + 허벅지 앞 덮개(태싯) + 띠
  for (let i = 0; i < 3; i++) {
    const y = 0.02 - i * 0.065, r = (0.16 + i * 0.025) * b;
    torso.add(mesh(lathe([[r * 0.97, y - 0.07], [r, y]], 0.8, 1.05), k.plate));
    torso.add(lit(ring(r * 0.97, 0.006).scale(0.8, 1, 1.05), k.trim, 0, y - 0.07, 0));
  }
  for (const s of [1, -1]) {
    const t = mesh(new THREE.CylinderGeometry(0.11 * b, 0.1 * b, 0.22, 12, 1, true, Math.PI * 0.05, Math.PI * 0.55), k.plate, 0.03, -0.24, s * 0.1 * b);
    t.rotation.z = 0.12; (t.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; torso.add(t);
  }
  torso.add(mesh(new THREE.TorusGeometry(0.17 * b, 0.018, 6, 24).rotateX(Math.PI / 2).scale(0.8, 1, 1.02), k.leather, 0, 0.05, 0));
  torso.add(mesh(rb(0.03, 0.06, 0.07, 0.01), k.trim, 0.14 * b, 0.05, 0));                           // 띠 고리
  // ── 흉갑: 잘록한 허리에서 넓은 가슴으로, 앞 능선 + 아랫배 덧판
  torso.add(mesh(lathe([[0.15, 0.04], [0.17, 0.14], [0.21, 0.3], [0.24, 0.44], [0.235, 0.53], [0.18, 0.6], [0.09, 0.63]].map(([r, y]) => [r * b, y] as [number, number]), 0.74, 1.08, 24), k.plate));
  torso.add(mesh(new THREE.BoxGeometry(0.014, 0.42, 0.016), k.plate, 0.176 * b, 0.36, 0).rotateZ(0.12));
  torso.add(mesh(cap(0.13 * b, 0.16, 0.2 * b, 0.5).rotateZ(-Math.PI / 2), k.plate, 0.07 * b, 0.17, 0));  // 아랫배 덧판
  torso.add(lit(new THREE.TorusGeometry(0.16, 0.006, 4, 20, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).scale(1, 0.8, 1.2 * b), k.trim, 0.07 * b + 0.13 * b, 0.17, 0));
  torso.add(lit(new THREE.TorusGeometry(0.035, 0.008, 6, 12).rotateY(Math.PI / 2), k.ember, 0.18 * b, 0.4, 0));  // 가슴 불씨 문장
  // ── 목가리개
  torso.add(mesh(lathe([[0.15 * b, 0.6], [0.12, 0.66], [0.075, 0.7]], 0.85, 1), k.plate));
  torso.add(lit(ring(0.14 * b, 0.007).scale(0.85, 1, 1), k.trim, 0, 0.61, 0));
  // ── 어깨: 세 겹 판(위가 크고 아래로 좁아짐) + 청동 테두리
  const shY = 0.56;
  const sh: [THREE.Vector3, THREE.Vector3] = [V(0, shY, 0.27 * b), V(0, shY, -0.27 * b)];
  for (const p of sh) {
    const s = Math.sign(p.z);
    for (let i = 0; i < 3; i++) {
      const sc = 1 - i * 0.12;
      const m = mesh(cap(0.14 * b * sc, 0.1 * b * sc, 0.13 * b * sc, 0.48), k.plate, p.x, p.y + 0.05 - i * 0.055, p.z + s * (0.03 + i * 0.03));
      m.rotation.x = s * (0.35 + i * 0.15); torso.add(m);
      const t = lit(ring(0.135 * b * sc, 0.006).scale(1, 1, 0.93), k.trim, p.x, p.y + 0.05 - i * 0.055, p.z + s * (0.03 + i * 0.03));
      t.rotation.x = s * (0.35 + i * 0.15); torso.add(t);
    }
  }
  // ── 망토: 어깨 뒤에서 종아리까지, 주름 · 해진 끝 · 걸을 때 뒤로 날림
  if (opt.cape) {
    const wind = walking ? 0.12 + Math.sin(ph * Math.PI * 4) * 0.03 : ph === SWING_POSE ? 0.2 : 0.02;
    const c = new THREE.Mesh(clothSheet(0.52 * b, 0.82 * b, 1.38, -1, 3, 0.035, wind, 0.1), k.cape);
    c.position.set(-0.13 * b, shY + 0.03, 0); c.castShadow = true; torso.add(c);
    for (const p of sh) torso.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 12).rotateZ(Math.PI / 2), k.trim, 0.09, shY + 0.02, p.z * 0.55)); // 망토 고정쇠
    // 겉옷 앞자락: 띠 아래로 늘어진 좁은 천
    const tab = new THREE.Mesh(clothSheet(0.16 * b, 0.2 * b, 0.5, 1, 1, 0.01, 0), k.cape);
    tab.position.set(0.15 * b, 0.02, 0); torso.add(tab);
  }
  // ── 투구
  if (opt.helm === 'great') {
    const h = new THREE.Group(); h.position.set(0.01, 0.68, 0); torso.add(h);
    h.add(mesh(lathe([[0.001, 0.3], [0.07, 0.29], [0.115, 0.25], [0.13, 0.18], [0.132, 0.08], [0.125, 0.0], [0.11, -0.03]], 1.12, 0.95), k.plate));
    h.add(mesh(new THREE.BoxGeometry(0.03, 0.27, 0.012), k.plate, 0.142, 0.13, 0).rotateZ(0.05));       // 앞 능선
    h.add(lit(new THREE.BoxGeometry(0.03, 0.016, 0.19), k.ember, 0.135, 0.17, 0));                       // 눈틈
    h.add(mesh(new THREE.BoxGeometry(0.035, 0.03, 0.2), k.dark, 0.14, 0.19, 0));                        // 눈썹판
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) h.add(mesh(sph(0.007, 0.007, 0.007), k.dark, 0.135, 0.08 - i * 0.025, s * 0.045));
    h.add(lit(ring(0.123, 0.006).scale(1.12, 1, 0.95), k.trim, 0, 0.0, 0));
    // 볏: 앞에서 뒤로 넘어가는 짙은 붉은 술
    const crest = mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 18, Math.PI * 0.85).scale(1, 1, 0.45), k.cape, -0.02, 0.15, 0);
    crest.rotation.z = Math.PI * 0.12; h.add(crest);
  } else if (opt.helm === 'kettle') {
    torso.add(mesh(sph(0.105, 0.115, 0.1), k.leather, 0.03, 0.78, 0));
    torso.add(mesh(lathe([[0.001, 0.2], [0.08, 0.18], [0.12, 0.1], [0.125, 0.04], [0.2, 0.0], [0.19, -0.02]], 1, 1), k.plate, 0.01, 0.78, 0));
    torso.add(lit(ring(0.195, 0.006), k.trim, 0.01, 0.775, 0));
  } else {
    torso.add(mesh(sph(0.1, 0.115, 0.1), k.leather, 0.03, 0.8, 0));
    torso.add(mesh(lathe([[0.001, 0.28], [0.09, 0.25], [0.135, 0.15], [0.14, 0.02], [0.17, -0.1], [0.2, -0.12]], 0.95, 1.05), k.cape, -0.03, 0.72, 0));
    torso.add(lit(sph(0.013, 0.01, 0.013), k.ember, 0.12, 0.81, 0.035));
    torso.add(lit(sph(0.013, 0.01, 0.013), k.ember, 0.12, 0.81, -0.035));
  }
  return { sh: sh.map((p) => p.clone().applyEuler(torso.rotation).add(torso.position)) as [THREE.Vector3, THREE.Vector3], chestY: hipY + 0.4 };
}

/** 어깨 → 팔꿈치 → 손: 윗팔판 · 팔꿈치판(날개) · 손목 덮개 · 넓은 소매 장갑 */
function arm(g: THREE.Object3D, sh: THREE.Vector3, hand: THREE.Vector3, k: Mats, b: number, bend: THREE.Vector3 = V(-0.08, -0.05, 0)): void {
  const elbow = sh.clone().lerp(hand, 0.5).add(bend);
  const s = Math.sign(sh.z) || 1;
  plated(g, sh, elbow, 0.062 * b, 0.05 * b, k, 0.7);
  plated(g, elbow, hand, 0.05 * b, 0.042 * b, k, 0.75);
  cop(g, elbow, 0.05 * b, k, s, -1);
  // 장갑: 손목에서 벌어지는 깔때기 + 주먹
  const d = hand.clone().sub(elbow).normalize();
  const cuff = along(g, hand.clone().addScaledVector(d, -0.08), d);
  cuff.add(mesh(new THREE.CylinderGeometry(0.06 * b, 0.045 * b, 0.07, 12), k.plate, 0, 0.035, 0));
  g.add(mesh(rb(0.075 * b, 0.07 * b, 0.07 * b, 0.02), k.dark, hand.x, hand.y, hand.z));
}

/**
 * 결투 기사 벨로: 늘씬한 판갑, 볏 달린 통투구, 해진 붉은 망토, 두 손 대검.
 * 서 있을 땐 칼끝을 땅에 꽂고 두 손을 칼자루에 얹는다. 걸을 땐 칼을 어깨에 메고, 휘두를 땐 앞을 가로로 쓴다.
 */
export function veloKnight(ph: number): THREE.Group {
  const k = knightMats(), g = new THREE.Group();
  const swing = ph === SWING_POSE, walking = ph >= 0 && !swing;
  const b = 1.05;
  const { sh } = armoredBody(g, ph, k, { bulk: b, cape: true, helm: 'great', lean: swing ? 0.2 : walking ? 0.06 : 0 });
  if (swing) {
    const hand = V(0.52, 1.36, -0.1), dir = V(0.55, 0.06, -0.83);
    arm(g, sh[0], hand, k, b, V(0.05, -0.12, 0.1));
    arm(g, sh[1], hand.clone().add(V(-0.03, -0.05, 0.06)), k, b, V(0.06, -0.14, -0.04));
    greatsword(along(g, hand.clone().addScaledVector(dir, -0.14), dir), k, 1.3, 0.07);
    const trail = lit(new THREE.RingGeometry(1.32, 1.42, 28, 1, -0.3 * Math.PI, 0.75 * Math.PI).rotateX(-Math.PI / 2), glowMat(0xffb347, 0.9), 0.2, 1.4, 0);
    (trail.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    g.add(trail);
  } else if (walking) {
    // 칼을 오른 어깨에 멘다
    const hand = V(0.2, 1.32, 0.24), dir = V(-0.42, 0.86, 0.12);
    arm(g, sh[0], hand, k, b, V(0.04, -0.16, 0.06));
    arm(g, sh[1], V(0.12, 1.0, -0.24), k, b, V(-0.06, -0.02, -0.04));
    greatsword(along(g, hand.clone().addScaledVector(dir, -0.16), dir), k, 1.3, 0.07);
  } else {
    // 칼끝을 땅에 꽂고 두 손을 칼자루 끝에 겹쳐 얹는다
    const top = V(0.36, 1.3, 0);
    arm(g, sh[0], V(0.34, 1.2, 0.03), k, b, V(0.02, -0.18, 0.1));
    arm(g, sh[1], V(0.34, 1.14, -0.03), k, b, V(0.02, -0.18, -0.1));
    greatsword(along(g, top, V(0.02, -1, 0)), k, 1.3, 0.07);
  }
  return g;
}

/** 방패 시종: 작은 체격, 무쇠 모자, 왼팔에 큰 사각 방패, 오른손에 짧은 칼 */
export function veloSquire(ph: number): THREE.Group {
  const k = knightMats(), g = new THREE.Group();
  const swing = ph === SWING_POSE;
  const { sh } = armoredBody(g, ph, k, { bulk: 1, cape: false, helm: 'kettle', lean: swing ? 0.12 : 0 });
  // 방패: 왼팔(−z) 앞, 가운데 불씨 문양
  const shieldAt = V(0.36, 1.05, -0.2);
  arm(g, sh[1], shieldAt.clone().add(V(-0.06, 0, 0.04)), k, 1);
  g.add(mesh(rb(0.06, 0.72, 0.46, 0.03), k.plate, shieldAt.x, shieldAt.y, shieldAt.z));
  g.add(mesh(rb(0.03, 0.64, 0.38, 0.02), k.cape, shieldAt.x + 0.03, shieldAt.y, shieldAt.z));
  g.add(lit(new THREE.BoxGeometry(0.02, 0.26, 0.04), k.ember, shieldAt.x + 0.05, shieldAt.y + 0.04, shieldAt.z));
  g.add(lit(new THREE.BoxGeometry(0.02, 0.04, 0.16), k.ember, shieldAt.x + 0.05, shieldAt.y + 0.1, shieldAt.z));
  const hand = swing ? V(0.45, 1.15, 0.05) : V(0.2, 0.95, 0.3);
  const dir = swing ? V(0.7, 0.1, -0.7) : V(0.55, 0.75, 0.1);
  arm(g, sh[0], hand, k, 1);
  greatsword(along(g, hand.clone().add(dir.clone().multiplyScalar(-0.06)), dir), k, 0.55, 0.045);
  return g;
}

/** 화로 궁수: 두건, 가죽, 왼손에 큰 활, 등에 화살통(화살촉이 달궈져 빛난다) */
export function veloArcher(ph: number): THREE.Group {
  const k = knightMats(), g = new THREE.Group();
  const shoot = ph === SWING_POSE;
  const { sh } = armoredBody(g, ph, k, { bulk: 0.92, cape: false, helm: 'hood' });
  // 활: 왼손을 앞으로 뻗어 세로로 든다
  const bowHand = shoot ? V(0.62, 1.42, -0.08) : V(0.34, 1.05, -0.26);
  arm(g, sh[1], bowHand, k, 0.92, V(0, -0.04, 0));
  const bow = lit(new THREE.TorusGeometry(0.55, 0.022, 6, 20, Math.PI * 0.8).rotateZ(-Math.PI * 0.4), k.leather);
  bow.position.copy(bowHand).add(V(-0.36, 0, 0)); bow.castShadow = true; g.add(bow);
  g.add(lit(new THREE.CylinderGeometry(0.004, 0.004, 0.97, 4), cloth(0xe8dcc0), bowHand.x - 0.43, bowHand.y, bowHand.z)); // 시위
  const drawHand = shoot ? V(0.18, 1.42, -0.02) : V(0.16, 1.0, 0.24);
  arm(g, sh[0], drawHand, k, 0.92);
  if (shoot) {
    const a = along(g, drawHand, V(1, 0, -0.1));
    a.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 4), k.leather, 0, 0.28, 0));
    a.add(lit(new THREE.ConeGeometry(0.02, 0.07, 4), k.ember, 0, 0.58, 0));
  }
  // 화살통
  const q = along(g, V(-0.2, 1.1, 0.1), V(-0.3, 1, 0.15));
  q.add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.5, 10), k.leather, 0, 0.25, 0));
  for (let i = 0; i < 4; i++) q.add(lit(new THREE.ConeGeometry(0.018, 0.06, 4), k.ember, (i % 2 - 0.5) * 0.05, 0.56, (i < 2 ? 1 : -1) * 0.025));
  return g;
}

/** 화염 기병: 쇠 갑주를 두른 네발 탈것 위에 기사, 달군 창끝 */
export function veloRider(ph: number): THREE.Group {
  const k = knightMats(), g = new THREE.Group();
  const charge = ph === SWING_POSE;
  const t = ph >= 0 && !charge ? ph : 0;
  const bob = ph >= 0 && !charge ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.06 : 0;
  const y = 1.25 + bob;
  // 몸통·가슴·목·머리 (말 모양 기계 탈것)
  g.add(mesh(sph(0.75, 0.32, 0.3), k.dark, 0, y, 0));
  g.add(mesh(sph(0.55, 0.34, 0.33), k.plate, 0.05, y + 0.06, 0));                                   // 마갑
  g.add(mesh(rb(0.9, 0.05, 0.7, 0.02), k.cape, -0.05, y + 0.22, 0));                                   // 안장 천
  limb(g, V(0.55, y + 0.1, 0), V(0.85, y + 0.55, 0), 0.15, 0.11, k.plate, 6);
  g.add(mesh(rb(0.42, 0.16, 0.16, 0.04).rotateZ(-0.5), k.plate, 0.98, y + 0.55, 0));
  g.add(lit(new THREE.BoxGeometry(0.06, 0.03, 0.17), k.ember, 1.08, y + 0.6, 0));                  // 눈빛
  g.add(mesh(new THREE.ConeGeometry(0.035, 0.18, 4), k.dark, 0.9, y + 0.72, 0.05));
  g.add(mesh(new THREE.ConeGeometry(0.035, 0.18, 4), k.dark, 0.9, y + 0.72, -0.05));
  // 네 다리: 무릎이 앞으로 꺾인다
  ([[0.45, 0], [-0.45, 1]] as const).forEach(([hx, i]) => {
    for (const s of [1, -1]) {
      const [dx, up] = gait(t >= 0 && ph >= 0 && !charge ? t : -1, i, s, 0.28, 0.18);
      const hip = V(hx, y - 0.1, s * 0.18), foot = V(hx + dx, up, s * 0.2);
      const knee = V((hip.x + foot.x) / 2 + (i === 0 ? 0.1 : -0.1), (hip.y + foot.y) / 2, s * 0.2);
      limb(g, hip, knee, 0.08, 0.06, k.plate, 6); limb(g, knee, foot, 0.06, 0.045, k.dark, 6);
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 8), k.dark, foot.x, foot.y + 0.03, foot.z));
    }
  });
  g.add(lit(new THREE.ConeGeometry(0.05, 0.4, 6).rotateZ(Math.PI / 2 + 0.3), k.ember, -0.85, y + 0.05, 0)); // 꼬리 배기 불꽃
  // 탄 기사 (상체만)
  const rider = new THREE.Group(); rider.position.set(-0.05, y + 0.25, 0); rider.scale.setScalar(0.85); g.add(rider);
  rider.add(mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.5, 12).scale(0.72, 1, 1), k.plate, 0, 0.3, 0));
  rider.add(mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.2, 12), k.plate, 0.02, 0.68, 0));
  rider.add(mesh(sph(0.12, 0.07, 0.125), k.plate, 0.02, 0.78, 0));
  rider.add(lit(new THREE.BoxGeometry(0.02, 0.02, 0.15), k.ember, 0.14, 0.69, 0));
  for (const s of [1, -1]) rider.add(mesh(sph(0.13, 0.09, 0.13), k.plate, 0, 0.5, s * 0.25));
  // 창: 오른 옆구리에 끼고 앞으로 (돌격 때는 수평으로 낮춘다)
  const lance = along(rider, V(-0.4, 0.4, 0.28), charge ? V(1, -0.05, 0) : V(1, 0.35, 0));
  lance.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.0, 8), k.leather, 0, 1.0, 0));
  lance.add(mesh(new THREE.ConeGeometry(0.09, 0.2, 8).rotateX(Math.PI), k.dark, 0, 0.55, 0));
  lance.add(lit(new THREE.ConeGeometry(0.05, 0.32, 4), k.ember, 0, 2.15, 0));
  return g;
}

/** 휘두르는 자세가 있는 모델 */
export const SWING_UNITS = new Set(['vlo_knight', 'vlo_squire', 'vlo_archer', 'vlo_rider']);
/** 보병이지만 한 명만 크게 그리는 모델 (영웅) */
export const SOLO_UNITS = new Set(['vlo_knight']);
/** 걸음 한 주기에 나아가는 거리 (모델 단위) */
export const KNIGHT_STRIDE: Record<string, number> = { vlo_knight: 1.3, vlo_rider: 1.8 };
