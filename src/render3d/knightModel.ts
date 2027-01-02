/**
 * (4.47) 벨로 기사단 모델: 결투 기사 · 방패 시종 · 화로 궁수 · 화염 기병.
 * 시안 B(흑철 + 청동) 확정: 레녹스 강화복과 같은 각진 마디로 짓되, 가늘고 긴 몸 · 얼굴 없는 투구 ·
 * 뒤로 넘어가는 가시 장식 · 길게 갈라진 판 코트 자락으로 어둡고 기품 있게. 어깨는 작은 판 하나.
 * 앞이 +X, 위가 +Y. ph: -1 서 있기, 0~1 걷기 위상, SWING_POSE 휘두르기.
 */
import { ATTACK_DUR, CLOSE_UNITS } from '../data/attackMotion';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ATTACK_POSE as ATK, IDLE_POSE as IDL, gait, glowMat, idlePhase, lit, mesh, swingAt } from './frontierModels';
import { kitOf, seg, type Kit } from './suitModel';
import { frontRib, onFront, shieldBody, shieldRim, type ShieldForm } from './shieldKit';

/** units3d 의 SHOOT_POSE 와 같은 값 (휘두르는 순간) */
export const SWING_POSE = 2;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const UP = V(0, 1, 0);
const rb = (x: number, y: number, z: number, r = 0.012) => new RoundedBoxGeometry(x, y, z, 2, r);
/** 옆모습(x 앞뒤, y 높이)을 두께 w 로 민 판 (z 가운데) */
const slab = (pts: Array<[number, number]>, w: number, bev = 0.005) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => V2(x, y))), { depth: w, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }).translate(0, 0, -w / 2);

/** 흑철 장갑 · 빛바랜 청동 판 · 짙은 속 · 달군 주황 빛줄 */
const FORGE = () => kitOf(0x464a52, 0xa8884f, 0x5a5f68, 0xff9a3a, 0xff9a3a);
let kitNow: () => Kit = FORGE, haloNow = 0xffa23a;
const KIT = () => kitNow();
/** 5.46 같은 틀을 다른 쇠와 빛으로 짓는다 (빈 갑옷·마지막 기사) */
export function forgeWith<T>(kit: () => Kit, halo: number, build: () => T): T {
  const was = kitNow, h = haloNow; kitNow = kit; haloNow = halo;
  try { return build(); } finally { kitNow = was; haloNow = h; }
}
/** 칼날은 밝은 강철 (판자처럼 보이지 않게) */
const BLADE = () => { const m = new THREE.MeshStandardMaterial({ color: 0xa9b0ba, roughness: 0.18, metalness: 0.95 }); m.userData.kit = true; return m; };
const EMBER = 0xff9a3a;

function along(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3): THREE.Group {
  const o = new THREE.Group(); o.position.copy(at); o.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); g.add(o); return o;
}

/** 길고 가는 대검: 짙은 강철 칼날 가운데로 달군 열선, 뒤로 휜 청동 가드. 손잡이 끝이 원점, +Y 가 칼끝 */
function blade(o: THREE.Object3D, k: Kit, len: number, w: number): void {
  o.add(mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.36, 6), k.under, 0, 0.18, 0));
  o.add(mesh(new THREE.OctahedronGeometry(0.04).scale(1, 1.4, 1), k.plate, 0, -0.01, 0));
  o.add(mesh(rb(0.07, 0.06, 0.07, 0.015), k.plate, 0, 0.39, 0));
  for (const s of [-1, 1]) o.add(mesh(slab([[0, 0], [0.025, 0.02], [0.13, -0.07], [0.12, -0.09]], 0.03).rotateY(-Math.PI / 2).scale(1, 1, s), k.plate, 0, 0.4, s * 0.02));
  const sh = new THREE.Shape([V2(-w * 0.75, 0), V2(w * 0.75, 0), V2(w, len * 0.1), V2(w * 0.9, len * 0.82), V2(0, len), V2(-w * 0.9, len * 0.82), V2(-w, len * 0.1)]);
  o.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 1 }).translate(0, 0.43, -0.008), BLADE()));
  o.add(lit(new THREE.BoxGeometry(w * 0.18, len * 0.78, 0.03), k.seam, 0, 0.43 + len * 0.43, 0));
  o.add(lit(new THREE.ConeGeometry(w * 0.35, len * 0.12, 4), k.seam, 0, 0.43 + len * 0.9, 0));
}

/** 얼굴 없는 쐐기 투구 + 뒤로 넘어가는 가는 가시 (at: 목 위) */
function helm(g: THREE.Object3D, at: THREE.Vector3, k: Kit, sc = 1, spikes = 3): void {
  const h = new THREE.Group(); h.position.copy(at); h.scale.setScalar(sc); g.add(h);
  h.add(mesh(slab([[-0.1, 0], [0.07, 0], [0.15, 0.08], [0.1, 0.17], [-0.02, 0.22], [-0.11, 0.18]], 0.16), k.armor));
  h.add(lit(new THREE.BoxGeometry(0.03, 0.008, 0.13), k.seam, 0.125, 0.115, 0));                         // 가는 눈빛
  h.add(mesh(slab([[0.05, 0.05], [0.16, 0.08], [0.15, 0.1], [0.04, 0.09]], 0.165, 0.002), k.under));       // 얼굴판 이음매
  for (let i = 0; i < Math.min(2, spikes); i++) for (const s of [1, -1]) {
    // 관자놀이 뒤에서 뒤로 눕는 가는 가시 (투구 윤곽을 따라 붙는다)
    const sp = mesh(slab([[0, 0], [0.03, 0.015], [-0.17 + i * 0.04, 0.035 - i * 0.03], [-0.18 + i * 0.04, 0.025 - i * 0.03]], 0.008), k.plate, -0.04 - i * 0.02, 0.16 - i * 0.05, s * (0.075 + i * 0.006));
    sp.rotation.x = s * -0.12; h.add(sp);
  }
  if (spikes >= 3) h.add(mesh(slab([[0.06, 0], [0.09, 0.01], [-0.12, 0.05], [-0.2, 0.02]], 0.012), k.plate, 0, 0.21, 0)); // 정수리 능선
}

/**
 * (4.52.5) 벨로 전용 투구: 초상화처럼 둥근 청동 투구 + 가로 불씨 눈틈, 머리 뒤에 끊긴 불꽃 후광(가시 달린 고리).
 * 후광은 몸 앞(+X)을 바라보는 세로 고리라 위에서 내려다봐도 머리 뒤에 둥글게 보인다.
 */
function sunHelm(g: THREE.Object3D, at: THREE.Vector3, k: Kit): void {
  const h = new THREE.Group(); h.position.copy(at); g.add(h);
  h.add(mesh(new THREE.SphereGeometry(1, 18, 14).scale(0.115, 0.14, 0.11), k.plate, 0.005, 0.1, 0));                 // 청동 돔
  h.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 10), k.armor, 0, 0.0, 0));                               // 목 가리개
  h.add(lit(new THREE.BoxGeometry(0.03, 0.018, 0.13), k.seam, 0.108, 0.1, 0));                           // 가로 눈틈 (불씨빛)
  const halo = glowMat(haloNow, 2.8);
  const R = 0.25, cx = -0.08, cy = 0.13;
  const ring = lit(new THREE.TorusGeometry(R, 0.012, 6, 40, Math.PI * 1.6).rotateZ(-Math.PI / 2 + Math.PI * 0.2).rotateY(Math.PI / 2), halo, cx, cy, 0);
  h.add(ring);
  for (let i = 0; i < 11; i++) {                                                                                     // 고리 바깥 불꽃 가시
    const a = -Math.PI / 2 + Math.PI * 0.26 + i * (Math.PI * 1.48 / 10);
    const len = i % 2 ? 0.05 : 0.085;
    const sp = lit(new THREE.ConeGeometry(0.014, len, 4), halo, cx, cy + Math.sin(a) * (R + len / 2), Math.cos(a) * (R + len / 2));
    sp.rotation.x = -(a - Math.PI / 2); h.add(sp);
  }
}

/** 갈라진 판 코트 자락 한 쪽: 마디 4개가 아래로 갈수록 뒤로 벌어진다 (wind 로 더 날린다) */
function coatTail(g: THREE.Object3D, at: THREE.Vector3, s: number, k: Kit, len: number, wind: number): void {
  let o: THREE.Object3D = new THREE.Group(); o.position.copy(at); g.add(o);
  const n = 4, L = len / n;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(); p.rotation.z = (i === 0 ? 0.08 : 0.06) + wind * (0.15 + i * 0.1); p.rotation.x = s * (0.05 + i * 0.05); o.add(p);
    const w = 0.2 - i * 0.03;
    p.add(mesh(rb(0.022, L * 1.06, w, 0.008), k.armor, 0, -L / 2, s * w * 0.35));
    p.add(mesh(rb(0.024, L * 0.08, w * 1.02, 0.004), k.plate, 0, -L + 0.01, s * w * 0.35));            // 아래 테 (청동)
    p.add(lit(new THREE.BoxGeometry(0.026, L * 0.8, 0.008), k.seam, 0, -L / 2, s * w * 0.77));          // 바깥 가장자리 빛
    const next = new THREE.Group(); next.position.set(0, -L, 0); p.add(next); o = next;
  }
}

interface BodyOpt { hip: number; thigh: number; shin: number; chest: number; lean?: number; stance?: number }
/** 가늘고 긴 동력 장갑 몸: 다리 · 허리 · 가슴 · 작은 어깨판 · 높은 뒷깃. 어깨 두 점(+z, −z)을 돌려준다 */
function body(g: THREE.Group, ph: number, k: Kit, o: BodyOpt): [THREE.Vector3, THREE.Vector3] {
  const walking = ph >= 0 && ph !== SWING_POSE;
  const bob = walking ? Math.abs(Math.sin(ph * Math.PI * 2)) * 0.03 : 0;
  const hy = o.hip + bob;
  for (const s of [1, -1]) {
    const [dx, up] = ph === SWING_POSE ? [s * 0.2, 0] : walking ? gait(ph, 0, s, 0.24, 0.12) : [s * (o.stance ?? 0.03), 0];
    const hip = V(0, hy, 0.11 * s), foot = V(dx - 0.01, 0.08 + up, 0.14 * s);
    const knee = V((hip.x + foot.x) / 2 + 0.07, (hip.y + foot.y) / 2 + 0.02, 0.13 * s);
    seg(g, hip, knee, o.thigh, o.thigh * 0.76, k);
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.15, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.8), k.plate, knee.x + 0.06, knee.y, knee.z));
    seg(g, knee, foot, o.shin, o.shin * 0.72, k);
    g.add(mesh(slab([[-0.08, 0], [0.12, 0], [0.18, 0.025], [0.04, 0.075], [-0.07, 0.07]], 0.09), k.armor, foot.x, foot.y - 0.08, foot.z)); // 뾰족 쇠신
  }
  const t = new THREE.Group(); t.position.set(0, hy, 0); t.rotation.z = -(o.lean ?? 0); g.add(t);
  const c = o.chest;
  t.add(mesh(new THREE.CylinderGeometry(0.14 * c, 0.12 * c, 0.14, 8).scale(0.8, 1, 1.1), k.under, 0, 0, 0));
  t.add(mesh(new THREE.CylinderGeometry(0.1 * c, 0.13 * c, 0.2, 8).scale(0.8, 1, 1), k.under, 0, 0.15, 0));       // 잘록한 허리
  for (let i = 0; i < 3; i++) t.add(mesh(rb(0.04, 0.035, (0.16 - i * 0.015) * c), k.armor, 0.1 * c, 0.08 + i * 0.05, 0));
  t.add(mesh(new THREE.CylinderGeometry(0.28 * c, 0.14 * c, 0.44, 6).scale(0.58, 1, 1.08), k.armor, 0, 0.44, 0));
  for (const s of [1, -1]) {
    const p = mesh(rb(0.05, 0.26, 0.13 * c), k.armor, 0.14 * c, 0.48, s * 0.1 * c); p.rotation.x = s * 0.16; p.rotation.z = -0.08; t.add(p);
    t.add(lit(new THREE.BoxGeometry(0.008, 0.2, 0.008), k.plate, 0.168 * c, 0.48, s * 0.165 * c));                   // 청동 테두리
  }
  t.add(lit(new THREE.BoxGeometry(0.012, 0.16, 0.022), k.seam, 0.17 * c, 0.46, 0));                               // 가슴 세로 열선
  // 작은 어깨판 하나씩 (장식 없이)
  const sy = 0.6;
  for (const s of [1, -1]) {
    const a = mesh(rb(0.17, 0.028, 0.12 * c, 0.01), k.armor, 0, sy + 0.06, 0.27 * c * s); a.rotation.x = -s * 0.42; t.add(a);
    t.add(lit(new THREE.BoxGeometry(0.15, 0.006, 0.006), k.plate, 0.0, sy + 0.035, 0.33 * c * s));
  }
  // 높이 선 뒷깃: 목 뒤를 감싸는 판 두 장
  for (const s of [1, -1]) { const col = mesh(rb(0.03, 0.15, 0.1, 0.008), k.armor, -0.06, sy + 0.1, s * 0.06); col.rotation.set(s * 0.35, 0, 0.25); t.add(col); }
  t.add(mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.09, 8), k.under, 0, sy + 0.09, 0));
  const toWorld = (p: THREE.Vector3) => p.applyEuler(t.rotation).add(t.position);
  return [toWorld(V(0, sy - 0.02, 0.26 * c)), toWorld(V(0, sy - 0.02, -0.26 * c))];
}

/** 위팔 · 아래팔 · 장갑 손 */
function arm(g: THREE.Object3D, sh: THREE.Vector3, hand: THREE.Vector3, k: Kit, r: number, bend: THREE.Vector3): void {
  const el = sh.clone().lerp(hand, 0.5).add(bend);
  seg(g, sh, el, r, r * 0.88, k);
  seg(g, el, hand, r * 0.88, r * 0.95, k);
  g.add(mesh(rb(r * 1.4, r * 1.3, r * 1.4, 0.015), k.under, hand.x, hand.y, hand.z));
}

/** 목 위 투구 자리 (몸 기울기를 반영) */
const neckOf = (hip: number, lean: number) => V(Math.sin(lean) * 0.7, hip + Math.cos(lean) * 0.7, 0);

/**
 * 결투 기사 벨로: 늘씬한 흑철 동력 장갑, 얼굴 없는 쐐기 투구, 길게 갈라진 판 코트 자락, 길고 가는 대검.
 * 서 있을 땐 칼끝을 땅에 꽂고 두 손을 칼자루에 얹는다. 걸을 땐 칼을 어깨에 메고, 휘두를 땐 앞을 가로로 쓴다.
 */
export function veloKnight(ph: number): THREE.Group {
  const k = KIT(), g = new THREE.Group();
  // 4.67: 공격 여섯 단계(오른 어깨 위로 감기 → 가로 베기 → 왼쪽 아래까지 → 거두기) · 서서 숨쉬기
  const atk = ph >= ATK && ph < IDL ? ph - ATK : -1;
  const S = atk >= 0 ? swingAt(atk) : null;
  const it = idlePhase(ph), breathe = it >= 0 ? Math.sin(it) : 0;
  const swing = S !== null && S.rest < 0.7, walking = ph >= 0 && ph < ATK;
  const lp = swing ? SWING_POSE : walking ? ph : -1;   // 다리 자세: 벨 땐 넓게 벌려 버틴다
  const lean = swing ? (S!.sw < 0 ? 0.06 : 0.24) : walking ? 0.1 : 0.01 + breathe * 0.01;
  const hip = 1.08 + breathe * 0.008;
  const [shR, shL] = body(g, lp, k, { hip, thigh: 0.085, shin: 0.066, chest: 1, lean, stance: 0.04 });
  sunHelm(g, neckOf(hip, lean).add(V(0, 0.02, 0)), k);
  // 가슴 태양 문양: 청동 원판 + 불씨 빛 가운데 (초상화의 가슴 문양)
  { const c = V(0.18 + Math.sin(lean) * 0.45, hip + Math.cos(lean) * 0.47, 0);
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12).rotateZ(Math.PI / 2), k.plate, c.x, c.y, 0));
    g.add(lit(new THREE.CylinderGeometry(0.026, 0.026, 0.024, 10).rotateZ(Math.PI / 2), k.seam, c.x + 0.004, c.y, 0)); }
  // 코트 자락: 허리 뒤에서 두 갈래로 종아리까지 (서 있어도 바람에 살짝 날린다)
  const wind = walking ? 0.6 + Math.sin(ph * Math.PI * 4) * 0.15 : swing ? (S!.sw < 0 ? 0.4 : 1.0) : 0.08 + breathe * 0.08;
  for (const s of [1, -1]) coatTail(g, V(-0.13 - Math.sin(lean) * 0.1, hip + 0.12, s * 0.07), s, k, 0.95, wind);
  g.add(mesh(rb(0.024, 0.34, 0.11, 0.008), k.armor, 0.14, hip - 0.12, 0));                                // 앞 드림판
  g.add(lit(new THREE.BoxGeometry(0.026, 0.26, 0.008), k.seam, 0.14, hip - 0.12, 0));
  const r = 0.056;
  if (S) {
    // 두 손 칼자루 위치·칼 방향을 휘두름 위치(k)에 따라 이어 붙인다
    const KEYS: Array<[number, THREE.Vector3, THREE.Vector3]> = [
      [0, V(0.08, 1.74, 0.3), V(-0.45, 0.75, 0.48)],     // 오른 어깨 위로 높이 감음
      [0.5, V(0.5, 1.52, 0.18), V(0.92, 0.25, 0.3)],      // 앞으로 내리치며 가로로
      [0.875, V(0.55, 1.42, -0.1), V(0.55, 0.06, -0.83)], // 맞는 순간
      [1, V(0.38, 1.2, -0.34), V(0.05, -0.35, -0.94)],    // 왼쪽 아래까지 이어 휘두름
    ];
    const q = (S.sw + 1) / 2;
    let j = 0; while (j < KEYS.length - 2 && q > KEYS[j + 1][0]) j++;
    const [q0, h0, d0] = KEYS[j], [q1, h1, d1] = KEYS[j + 1], u = Math.min(1, Math.max(0, (q - q0) / (q1 - q0)));
    const hand = h0.clone().lerp(h1, u).lerp(V(0.36, 1.25, 0.035), S.rest), dir = d0.clone().lerp(d1, u).normalize().lerp(V(0.02, -1, 0), S.rest).normalize();
    arm(g, shR, hand, k, r, V(0.05, -0.12, 0.1));
    arm(g, shL, hand.clone().add(V(-0.03, -0.05, 0.06)), k, r, V(0.06, -0.14, -0.04));
    blade(along(g, hand.clone().addScaledVector(dir, -0.14), dir), k, 1.4, 0.065);
    if (S.arc > 0) {   // 불씨 궤적: 맞는 순간 가장 길고 굵다
      const len = (0.35 + 0.45 * S.arc) * Math.PI, w = 0.03 + 0.07 * S.arc;
      const trail = lit(new THREE.RingGeometry(1.4, 1.4 + w, 28, 1, 0.45 * Math.PI - len - S.sw * 0.5, len).rotateX(-Math.PI / 2), glowMat(EMBER, 0.5 + 0.8 * S.arc), 0.2, 1.45, 0);
      trail.userData.trail = true;
      (trail.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      g.add(trail);
    }
  } else if (walking) {
    // 칼을 오른 어깨에 메고 걷는다, 왼팔은 걸음에 맞춰 흔든다
    const sw = Math.sin(ph * Math.PI * 2) * 0.12;
    const hand = V(0.24, 1.36, 0.26), dir = V(-0.5, 0.82, 0.12);
    arm(g, shR, hand, k, r, V(0.06, -0.2, 0.08));
    arm(g, shL, V(0.06 + sw, 0.98, -0.28), k, r, V(-0.04, 0, -0.04));
    blade(along(g, hand.clone().addScaledVector(dir, -0.14), dir), k, 1.4, 0.065);
  } else {
    // 칼끝을 땅에 꽂고 두 손을 칼자루에 얹는다 (숨쉬기에 맞춰 손이 조금 오르내린다)
    const top = V(0.38, 1.34, 0), b = breathe * 0.008;
    arm(g, shR, V(0.36, 1.25 + b, 0.035), k, r, V(0.02, -0.16, 0.1));
    arm(g, shL, V(0.36, 1.19 + b, -0.035), k, r, V(0.02, -0.16, -0.1));
    blade(along(g, top, V(0.02, -1, 0)), k, 1.4, 0.065);
  }
  return g;
}

/** 방패 시종: 단단한 체격, 쐐기 투구(가시 한 쌍), 왼팔에 각진 큰 방패, 오른손에 짧은 칼 */
export function veloSquire(ph: number): THREE.Group {
  const k = KIT(), g = new THREE.Group();
  const swing = ph === SWING_POSE;
  const hip = 0.92, lean = swing ? 0.12 : 0;
  const [shR, shL] = body(g, ph, k, { hip, thigh: 0.09, shin: 0.07, chest: 1.05, lean });
  helm(g, neckOf(hip, lean), k, 0.95, 1);
  // 방패: 위가 평평하고 아래가 뾰족한 문장형(히터) 방패. 흑철 판이 가로로 휘고, 도드라진 청동 테 · 위 띠 ·
  // 가운데 청동 불꽃 문양(속에 불씨빛) · 문양 아래로 내려가는 능선 · 테의 징
  const at = V(0.38, 1.05, -0.22);
  arm(g, shL, at.clone().add(V(-0.09, 0, 0.05)), k, 0.055, V(0, -0.06, -0.04));
  const S = new THREE.Group(); S.position.copy(at); S.rotation.y = 0.12; g.add(S);
  const W = 0.235, R = 0.5, tip = Math.sqrt(R * R - (R - W) ** 2);
  const f: ShieldForm = {
    v0: -tip, v1: 0.36, thick: 0.045, rows: 12, cols: 4,
    hw: (v) => v >= 0 ? W : Math.max(0, Math.sqrt(R * R - v * v) - (R - W)),
    bulge: (u, v) => 0.06 * (1 - (u / W) ** 2) + 0.015 * (1 - ((v + 0.03) / 0.42) ** 2),
  };
  S.add(mesh(shieldBody(f, 0.012), k.armor));
  S.add(mesh(shieldRim(f, 0.032, 0.02, 0.008), k.plate));
  S.add(mesh(frontRib(f, [[-W + 0.03, 0.235], [W - 0.03, 0.235]], 0.045, 0.014), k.plate));             // 위 띠
  for (const u of [-0.12, 0, 0.12]) S.add(onFront(f, mesh(new THREE.SphereGeometry(0.016, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), k.plate), u, 0.3, 0.004));
  S.add(mesh(frontRib(f, [[0, -0.16], [0, -0.36]], 0.03, 0.016), k.plate));                             // 아래 능선
  // 불꽃 문양: 청동 바깥 불꽃 + 속의 불씨빛 불꽃
  const flame = (sc: number) => new THREE.Shape([V2(0, -0.11), V2(0.07, -0.07), V2(0.085, 0.0), V2(0.05, 0.06), V2(0.055, 0.1), V2(0.02, 0.07), V2(0, 0.14), V2(-0.03, 0.06), V2(-0.06, 0.09), V2(-0.08, 0.01), V2(-0.065, -0.07)].map((p) => p.multiplyScalar(sc)));
  const relief = (sc: number, d: number) => new THREE.ExtrudeGeometry(flame(sc), { depth: d, bevelEnabled: true, bevelSize: 0.008 * sc, bevelThickness: 0.006, bevelSegments: 1 }).rotateY(Math.PI / 2);
  S.add(onFront(f, mesh(relief(1.15, 0.014), k.plate), 0, 0.03, -0.004));
  S.add(onFront(f, lit(relief(0.6, 0.016), k.seam), 0, 0.015, 0.004));
  // 테의 징 · 긁힌 자국
  for (const [u, v] of [[-0.2, 0.33], [0.2, 0.33], [-0.205, -0.02], [0.205, -0.02], [-0.12, -0.27], [0.12, -0.27]] as const)
    S.add(onFront(f, mesh(new THREE.SphereGeometry(0.013, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), k.plate), u, v, 0.014));
  for (const [a, b] of [[[0.08, 0.17], [0.16, 0.1]], [[-0.15, -0.08], [-0.09, -0.15]]] as const)
    S.add(mesh(frontRib(f, [a as [number, number], b as [number, number]], 0.008, 0.002), k.under));
  const hand = swing ? V(0.45, 1.15, 0.05) : V(0.2, 0.92, 0.28);
  const dir = swing ? V(0.7, 0.1, -0.7) : V(0.55, 0.75, 0.1);
  arm(g, shR, hand, k, 0.055, V(-0.04, -0.06, 0.04));
  blade(along(g, hand.clone().addScaledVector(dir, -0.06), dir), k, 0.6, 0.045);
  return g;
}

/** 화로 궁수: 가볍고 가는 장갑, 얼굴 가린 투구, 각진 기계식 활(시위가 빛난다), 등에 화살 통 */
export function veloArcher(ph: number): THREE.Group {
  const k = KIT(), g = new THREE.Group();
  const shoot = ph === SWING_POSE;
  const hip = 0.94;
  const [shR, shL] = body(g, ph, k, { hip, thigh: 0.075, shin: 0.058, chest: 0.9 });
  helm(g, neckOf(hip, 0), k, 0.9, 2);
  const bowHand = shoot ? V(0.62, 1.4, -0.08) : V(0.3, 1.0, -0.28);
  arm(g, shL, bowHand, k, 0.05, V(0, -0.04, 0));
  // 활: 손잡이에서 위아래로 꺾인 두 팔, 끝에서 끝으로 빛 시위
  const bow = new THREE.Group(); bow.position.copy(bowHand); g.add(bow);
  const tips: THREE.Vector3[] = [];
  for (const s of [1, -1]) {
    const mid = V(-0.04, s * 0.28, 0), tip = V(-0.16, s * 0.5, 0);
    seg(bow, V(0, 0, 0), mid, 0.022, 0.018, k); seg(bow, mid, tip, 0.018, 0.012, k);
    tips.push(tip);
  }
  const str = lit(new THREE.CylinderGeometry(0.005, 0.005, tips[0].distanceTo(tips[1]), 4), k.seam);
  str.position.copy(tips[0].clone().add(tips[1]).multiplyScalar(0.5)).add(shoot ? V(-0.3, 0, 0) : V(0, 0, 0)); bow.add(str);
  const drawHand = shoot ? V(0.2, 1.4, -0.03) : V(0.14, 0.96, 0.26);
  arm(g, shR, drawHand, k, 0.05, V(-0.03, -0.06, 0.04));
  if (shoot) { const a = along(g, drawHand, V(1, 0, -0.1)); a.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.56, 4), k.under, 0, 0.28, 0)); a.add(lit(new THREE.ConeGeometry(0.02, 0.07, 4), k.seam, 0, 0.58, 0)); }
  // 화살 통: 등에 비스듬히, 촉이 달궈져 빛난다
  const q = along(g, V(-0.18, 1.12, 0.1), V(-0.3, 1, 0.15));
  q.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.46, 6), k.armor, 0, 0.23, 0));
  for (let i = 0; i < 4; i++) q.add(lit(new THREE.ConeGeometry(0.016, 0.05, 4), k.seam, (i % 2 - 0.5) * 0.04, 0.5, (i < 2 ? 1 : -1) * 0.02));
  return g;
}

/** 화염 기병: 흑철 갑주의 네발 기계 탈것 위에 기사, 달군 창끝 */
export function veloRider(ph: number): THREE.Group {
  const k = KIT(), g = new THREE.Group();
  const charge = ph === SWING_POSE;
  const t = ph >= 0 && !charge ? ph : -1;
  const bob = t >= 0 ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.06 : 0;
  const y = 1.25 + bob;
  // 몸통: 길고 각진 육각 동체 + 청동 등판 + 옆 빛줄
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.3, 6).rotateZ(Math.PI / 2).scale(1, 0.85, 0.85), k.armor, 0, y, 0));
  g.add(mesh(rb(0.8, 0.04, 0.36, 0.01), k.plate, -0.05, y + 0.26, 0));
  for (const s of [1, -1]) g.add(lit(new THREE.BoxGeometry(1.0, 0.012, 0.012), k.seam, 0, y - 0.05, s * 0.27));
  // 목 · 쐐기 머리 · 눈빛 · 뒤로 넘어간 가시
  seg(g, V(0.55, y + 0.05, 0), V(0.85, y + 0.5, 0), 0.13, 0.1, k);
  g.add(mesh(slab([[-0.15, -0.06], [0.22, -0.04], [0.3, 0.02], [0.05, 0.1], [-0.14, 0.08]], 0.16), k.armor, 0.88, y + 0.52, 0));
  g.add(lit(new THREE.BoxGeometry(0.1, 0.012, 0.17), k.seam, 1.0, y + 0.55, 0));
  for (const s of [1, -1]) { const sp = mesh(slab([[0, 0], [0.02, 0.02], [-0.2, 0.1], [-0.21, 0.085]], 0.01), k.plate, 0.85, y + 0.6, s * 0.06); sp.rotation.x = s * -0.25; g.add(sp); }
  // 네 다리: 각진 마디, 앞다리 무릎은 앞으로
  ([[0.45, 0], [-0.45, 1]] as const).forEach(([hx, i]) => {
    for (const s of [1, -1]) {
      const [dx, up] = gait(t, i, s, 0.28, 0.18);
      const hip = V(hx, y - 0.12, s * 0.18), foot = V(hx + dx, 0.06 + up, s * 0.2);
      const knee = V((hip.x + foot.x) / 2 + (i === 0 ? 0.1 : -0.1), (hip.y + foot.y) / 2, s * 0.2);
      seg(g, hip, knee, 0.08, 0.06, k); seg(g, knee, foot, 0.06, 0.045, k);
    }
  });
  for (const s of [1, -1]) { const f = mesh(rb(0.4, 0.02, 0.06, 0.008), k.armor, -0.85, y + 0.1, s * 0.08); f.rotation.set(s * 0.3, 0, 0.35); g.add(f); }
  // 탄 기사 (상체) + 쐐기 투구
  const rider = new THREE.Group(); rider.position.set(-0.05, y + 0.24, 0); rider.scale.setScalar(0.85); g.add(rider);
  rider.add(mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.42, 6).scale(0.58, 1, 1.08), k.armor, 0, 0.3, 0));
  rider.add(lit(new THREE.BoxGeometry(0.012, 0.14, 0.02), k.seam, 0.16, 0.32, 0));
  for (const s of [1, -1]) { const a = mesh(rb(0.16, 0.026, 0.11, 0.01), k.armor, 0, 0.52, 0.24 * s); a.rotation.x = -s * 0.42; rider.add(a); }
  helm(rider, V(0, 0.56, 0), k, 1, 2);
  // 창: 오른 옆구리에 끼고 앞으로 (돌격 때는 수평으로 낮춘다)
  const lance = along(rider, V(-0.4, 0.36, 0.26), charge ? V(1, -0.05, 0) : V(1, 0.35, 0));
  lance.add(mesh(new THREE.CylinderGeometry(0.026, 0.034, 2.0, 6), k.under, 0, 1.0, 0));
  lance.add(mesh(new THREE.ConeGeometry(0.08, 0.18, 6).rotateX(Math.PI), k.plate, 0, 0.55, 0));
  lance.add(mesh(new THREE.ConeGeometry(0.05, 0.34, 4), k.armor, 0, 2.15, 0));
  lance.add(lit(new THREE.BoxGeometry(0.012, 0.3, 0.012), k.seam, 0, 2.12, 0.03));
  return g;
}

export { ATTACK_DUR, CLOSE_UNITS };
/** 5.65~5.66 외계 생물로 다시 지은 병력: 꿈틀거림(벌레·애벌레 움직임) 대신 걸음 들썩임을 받는다 */
export const BEAST_UNITS = new Set(['ksh_jaw', 'ksh_thrower', 'ksh_trapper', 'ksh_maw', 'cd_jaw', 'cd_thrower', 'cd_trapper', 'cd_maw', 'cd15_maw',
  'sl_spinner', 'sl_webber', 'sl_cocoon', 'sl_weaver',
  'en_mite', 'en_spitter', 'en_carapace', 'en_hiveMother', 'en_festKing', 'en_leech', 'en_maw', 'en_brood', 'en_abyss',
  'arc_swarmling', 'arc_spawnling', 'arc_hornbug', 'arc_carrier', 'arc_mother', 'sel_stalker', 'sel_spitter', 'sel_broodmother', 'sel_behemoth', 'sel_broodling',
  'ves_larva', 'ves_stinger', 'ves_host', 'ves_queen',
  'odr_worm', 'cd_worm', 'cd_swallower', 'odr_spitter', 'cd_spitter', 'odr_digger', 'cd_digger', 'cd15_digger', 'cd15_colossus', 'odr_eggsac', 'cd_eggsac', 'cd_blackMother',
  'urs_tendril', 'urs_inker', 'urs_bog', 'cd_tendril', 'cd_inker', 'cd_bog', 'cd15_bog']);
/** 휘두르는 자세가 있는 모델 */
export const SWING_UNITS = new Set(['vlo_squire', 'vlo_archer', 'vlo_rider', 'en_hollowGuard', 'en_hollowArcher', 'en_hollowRider']);
/** 보병이지만 한 명만 크게 그리는 모델 (영웅) */
export const SOLO_UNITS = new Set(['cv_ember', 'ms_hero', 'rh_hero', 'rh_hero_dash', 'sg_hero', 'sg_hero_bare', 'mu_hero', 'ky_hero', 'fp_orden', 'en_coldMote', 'fp_echo', 'vlo_knight', 'en_lastKnight', 'ion_hero', 'hlv_hero', 'tr_hero', 'zrk_hero', 'mta_hero', 'ion_shade', 'cha_hero', 'cha_thrall', 'cha_bonecaster', 'cha_wraith', 'exm_hero', 'v07_heavyDropper',
  // 그리다 설산 거인: 세 명 한 조가 아니라 한 명을 크게 (보병 키의 약 1.7배)
  'gd_giant']);
/** 4.66 공격할 때 세 단계 자세를 보이는 영웅. 모델은 ph >= ATTACK_POSE 이면 (ph - ATTACK_POSE) 0·⅓·⅔ 단계 자세를 짓는다 */
export const ATTACK_UNITS = new Set([...Object.keys(CLOSE_UNITS), 'cv_ember', 'ms_hero', 'rh_hero', 'sg_hero', 'mu_hero', 'ky_hero', 'fp_orden', 'en_coldMote', 'en_coldHusk', 'en_sunHand', 'fp_echo', 'en_lastKnight', 'ion_hero', 'hlv_hero', 'tr_hero', 'zrk_hero', 'cha_hero', 'lnx_suit', 'vlo_knight', 'urs_tentacle', 'hg_tentacle', 'cd_tentacle', 'exm_hero', 'exm_warden', 'exm_cannon', 'brn_colossus', 'ru_ancient']);
/** 4.67 서 있을 때 숨쉬기 동작이 있는 영웅 (한 바퀴 IDLE_SEC 초) */
export const IDLE_UNITS = new Set([...BEAST_UNITS, 'cv_ember', 'ms_hero', 'rh_hero', 'sg_hero', 'mu_hero', 'ky_hero', 'fp_orden', 'en_coldMote', 'en_coldHusk', 'en_sunHand', 'fp_echo', 'en_lastKnight', 'ion_hero', 'hlv_hero', 'tr_hero', 'zrk_hero', 'cha_hero', 'lnx_suit', 'vlo_knight', 'urs_tentacle', 'hg_tentacle', 'cd_tentacle', 'exm_hero', 'brn_colossus', 'ru_ancient']);
export const IDLE_SEC = 2.4;
export { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, IDLE_STEPS } from './frontierModels';
/** 걸음 한 주기에 나아가는 거리 (모델 단위) */
/** (mar_serpent: 떠다니는 수룡도 움직일 때 몸 물결 자세를 돌려 쓴다. 물결 한 주기에 나아가는 거리) */
/** 4.80.2: 손으로 짐작하던 값을 모델에서 실제로 잰 값으로 바꿨다 (tests/gaitStride.test.ts 가 발이 땅을 미는 거리를 재서 대조).
 *  여기 없으면 병종 공용 값(units3d WALK_STRIDE)을 쓴다. 공용 값이 모델과 크게 다르면 여기에 넣는다. */
export const KNIGHT_STRIDE: Record<string, number> = {
  ug_shield: 1.03, en_crusher: 2.5, en_bulwark: 2.26, en_lancer: 3.17, en_artillery: 1.77, un_walker: 2.83, ot_walker: 2.83, en_colossus: 2.18, en_juggernaut: 2.34, ug_bulwark: 2.5, un_governor: 2.9, // 5.50 적 병력
  // 영웅
  hlv_hero: 1.4, ion_hero: 5.4, zrk_hero: 1.6, cha_hero: 1.9, vlo_knight: 1.05, vlo_rider: 1.37,
  en_warden: 2.4, // 17장 보스 세른
  en_coldHusk: 2.18, fp_echo: 0.56, en_coldMote: 1.29, en_sunHand: 2.6, // 19장 식은 해 · 선주의 메아리
  en_hollowGuard: 1.05, en_hollowArcher: 1.05, en_hollowRider: 1.37, en_lastKnight: 1.05, cv_ember: 1.05, fp_orden: 1.05, // 18장 빈 갑옷 (벨로 기사단과 같은 걸음)
  // 사령관 병력
  vlo_squire: 1.05, vlo_archer: 1.05, lnx_exo: 0.76,
  zrk_novice: 1.1, zrk_spiker: 1.07, zrk_wrestler: 1.36, zrk_ironjaw: 1.31,
  sel_stalker: 1.2, sel_spitter: 0.7, sel_broodmother: 1.0, sel_behemoth: 0.9375, sel_broodling: 0.6,   // 5.65 외계 생물 (보폭 ÷ 딛는 비율)
  ev_rifle: 0.89, ev_charger: 0.95, ev_flamer: 0.8, ev_hulk: 1.31,   // 에반 다시 지음: 모델에서 잰 값
  ru_pruner: 0.9, ru_pollen: 1.4, ru_ancient: 1.38,   // 5.36 루엔 (딛는 걸음: 보폭 ÷ 딛는 비율)
  sl_spinner: 1.4, sl_webber: 0.7, sl_cocoon: 0.9375, sl_weaver: 1.0,   // 실라 외계 생물 (딛는 걸음: 보폭 ÷ 딛는 비율)
  ves_larva: 1.2, ves_stinger: 1.4, ves_host: 0.9375, ves_queen: 0.7,
  arc_swarmling: 0.88, arc_spawnling: 0.88, arc_hornbug: 0.7, arc_carrier: 0.9375, arc_mother: 0.9375,
  bor_colossus: 3.4, brn_colossus: 2.67, ign_giant: 2.4, en_cradle: 1.41, lin_spire: 2.17, mar_spout: 1.04, mag_crab: 0.72, mag_golem: 1.53,
  bor_lancer: 1.67, lgn_coverMech: 1.55,   // 새 다리 보행기 다시 지음 (모델에서 잰 값)
  mar_serpent: 3.5,   // 떠서 몸을 물결치는 수룡: 땅을 딛지 않으니 눈으로 맞춘 값
  exm_hero: 1.5, exm_warden: 1.36,   // 엑스마키나: 사람형 몸 걷기(키 ×1.24) · 성문 수호기 두 다리 (모델에서 잰 값)
  // 5.10 심층족 새 모양 (모델에서 잰 값)
  odr_worm: 1.0, odr_spitter: 1.0, odr_digger: 0.9375, odr_eggsac: 0.9375,
  ksh_jaw: 1.2, ksh_thrower: 0.7, ksh_trapper: 0.9375, ksh_maw: 0.9375,
  urs_tendril: 0.68, urs_inker: 0.6, urs_bog: 0.9,
  // 5.14 테레스 (모델에서 잰 값)
  // 5.52 차량: 바퀴 둘레의 1/3(2πr÷3), 무한궤도는 판 한 칸
  en_raider: 1.047, un_tanker: 1.089, un_howitzer: 0.42, ug_lancer: 0.42, en_escortCar: 0.67, en_cargoCar: 0.67, en_turretCar: 0.67, cv_hauler: 1.173, cv_evac: 0.88,
  ska_lance: 0.42, bor_mortar: 0.42, mrg_mobileBattery: 0.42, en_rammer: 0.42, mag_coil: 1.0, brn_mortar: 1.1, lc_signal: 0.97, ug_hammer: 0.42, ug_hawkeye: 0.42, un_bridgehead: 0.77, en_archon: 1.74, en_spear: 1.2, en_obelisk: 0.97, mrg_sapper: 1.1,
  vn_warden: 0.68, vn_harpooner: 0.78, vn_colossus: 0.72,   // 5.103 벨켄
  iv_warden: 0.839, iv_signal: 1.2, iv_beacon: 1.885,   // 5.109 이바르 (보폭 ÷ 딛는 비율 · 바퀴는 한 바퀴)
  rh_hero: 1.59, rh_hero_dash: 6.4, rh_runner: 1.345, rh_thrower: 1.333, rh_kite: 4,   // 5.192 라훈 (질주는 워낙 빨라 눈으로 맞춘 값)
  ms_hero: 0.9, ms_small: 0.6, ms_slinger: 0.8, ms_lamp: 0.5,   // 5.195 모스
  pl_cup: 0.793, pl_jar: 0.733, pl_gate: 0.42, pl_cupBig: 1, pl_jarBig: 0.875, pl_sea: 1.2,   // 7.0 플루비아
  vc_armor: 0.833, vc_lancer: 0.897, vc_bearer: 0.875,   // 6.4 바칸트 (보폭 ÷ 딛는 비율)
  yr_guard: 0.833, yr_keeper: 0.656, yr_hangar: 0.806,   // 6.3 요람 (보폭 ÷ 딛는 비율)
  an_belfry: 0.581, an_valley: 0.677,   // 6.2 아나포라 (보폭 ÷ 딛는 비율)
  ed_wheel: 1.571, ed_dozer: 0.373, ed_walker: 0.806,   // 6.1 에딕트 (바퀴 둘레 · 무한궤도 판 두 칸 · 보폭 ÷ 딛는 비율)
  cx_stele: 0.769, cx_ray: 0.935, cx_tower: 0.743,   // 5.194 칼릭스
  dr_shield: 0.697, dr_pike: 0.968, dr_gate: 0.969,   // 5.193 도르
  ir_warder: 0.933, ir_gunner: 1.241, ir_cannon: 2.89,   // 5.191 이르마
  tm_hooker: 1.103, tm_harpooner: 1.31, tm_sailcar: 2.262,   // 5.190 타마르 (보폭 ÷ 딛는 비율 · 바퀴는 한 바퀴)
  nb_porter: 0.806, nb_blower: 1.167,   // 5.110 누비 (보폭 ÷ 딛는 비율)
  wa_companion: 0.767, wa_bellman: 0.733, wa_shrine: 0.833,   // 5.108 비아토르 (보폭 ÷ 딛는 비율)
  rl_orrery: 4.5, md_needle: 5, nd_spire: 5,   // 떠다니는 큰 병력: 눈으로 맞춘 값 (고리·돌조각이 1~2초에 한 바퀴)
  hg_recruit: 1.1, hg_drill: 1.048, hg_carrier: 0.67,   // 5.107 하겐 (보폭 ÷ 딛는 비율)
  rk_bouncer: 0.839, rk_dealer: 1.0, rk_slot: 0.77,   // 5.101 리코 (보폭 ÷ 딛는 비율)
  ky_hero: 1.3, ky_roper: 1.033, ky_cover: 1.033, ky_wheel: 0.92, ky_wagon: 0.69,   // 5.112 카야 (보폭 ÷ 딛는 비율 · 바퀴는 둘레 몫)
  sg_hero: 1.19, sg_hewer: 0.96, sg_sling: 1.1, sg_sawyer: 1.17, sg_logcart: 0.94,   // 5.114 시구르
  mu_hero: 1.9, mu_sogo: 1.5, mu_piper: 1.7, mu_ribbon: 1.9, mu_drum: 0.94,   // 5.113 무영 (떠다니는 넋은 눈으로 · 수레는 바퀴 반의반 바퀴)
  mta_hero: 1.16, mta_deckhand: 1.2, mta_welder: 1.03, mta_rivet: 1.06, mta_loader: 1.3,   // 5.84 마르타 (보폭 ÷ 딛는 비율)
  tr_hero: 1.35, tr_slinger: 1.2, tr_shield: 1.06, tr_beast: 1.32,
  kt_crab: 1.0, kt_thrower: 1.133, kt_giant: 1.212, kt_giant_l1: 1.212, kt_giant_l2: 1.212,   // 케흐트 사람 형태로 다시 지음 (딛는 걸음: 보폭 ÷ 딛는 비율)
  gd_giant: 1.27,   // 그리다 설산 거인 (혼자 크게 그린다 → 병종 공용 값 대신 모델 값)
  en_mite: 1.2, en_spitter: 0.7, en_carapace: 0.9375, en_hiveMother: 1.0, en_festKing: 1.2, en_leech: 1.2, en_maw: 1.2, en_brood: 0.9375, en_abyss: 1.0,   // 5.64 결정 군체·허기 무리 (보폭 ÷ 딛는 비율)
  // 5.11 오염된 심층족: 같은 몸에 뿌리만 덮었으니 원래 값을 그대로 쓴다
  cd_worm: 1.0, cd_spitter: 1.0, cd_digger: 0.9375, cd_eggsac: 0.9375,
  cd_jaw: 1.2, cd_thrower: 0.7, cd_trapper: 0.9375, cd_maw: 0.9375,
  cd15_maw: 0.9375, cd15_bog: 0.9, cd15_digger: 0.9375, cd15_colossus: 0.9375,
  cd_tendril: 0.68, cd_inker: 0.6, cd_bog: 0.9,
  cd_swallower: 1.0, cd_blackMother: 0.9375,
  // 5.26 사람 쪽 보행기 다시 지음: 딛는 걸음으로 바꿔 발이 미끄러지지 않게 (모델에서 잰 값)
  vk_proto: 1.67, icl_siegeWalker: 1.44, v07_heavyDropper: 0.79,
  vk_warden: 1.4, vk_beam: 0.69,   // 볼코바 떠 있는 마디형 다시 지음 (딛는 걸음: 보폭 ÷ 딛는 비율)
  brn_rigger: 0.806, brn_pod: 0.806,   // 브란 굴착 인부 다시 지음 (딛는 걸음: 0.5 ÷ 0.62) · 긴급 탈출 조종사도 같은 몸
  mrg_sentry: 1.33, mrg_bastion: 0.76,   // 모르간 보행기 다시 지음 (딛는 걸음: 보폭 ÷ 딛는 비율)
  // 사람 보병 다시 지음 (체형마다 다른 걸음: 보폭 ÷ 딛는 비율)
  v07_shockRifleman: 1.167, v07_orbitalSniper: 0.909, bor_rifle: 0.968, ska_hunter: 1.727, mar_diver: 0.774, lc_stoker: 0.806,
  grt_hulk: 2.1,   // 그리트 고철 거인 다시 지음 (딛는 걸음: 1.3 ÷ 0.62)
};
