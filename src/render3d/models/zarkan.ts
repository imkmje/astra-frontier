/**
 * 자르칸 부대 (4.77): 군체 동굴 지하 투기장의 격투가들. 앞이 +x, 위가 +y, 키 약 2.
 * - 자르칸: 어깨와 팔이 큰 흉상형 몸집, 공생체 「혹」이 덮은 두 갑각 주먹(진홍 맥동), 붕대 감은 팔뚝. 공격은 빠른 잽.
 * - 혹주먹 수련생: 작은 혹 주먹의 젊은 격투가. 뼈가시 투척꾼: 혹에서 뽑은 뼈 가시를 든 마른 투척꾼.
 * - 갑각 씨름꾼: 등과 어깨를 갑각이 덮은 덩치. 무쇠턱: 네 발로 걷는 투기장 짐승, 쇠빛 턱.
 * 걸음은 ph(0~1)의 sin/cos 만 써서 8칸으로 나눠도 끊김 없이 돈다. 멈춤은 ph -1.
 */
import * as THREE from 'three';
import { bodyMotion } from '../bodyMotion';
import { strikeOf, type Strike } from '../strike';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ATTACK_POSE, IDLE_POSE, idlePhase, swingAt } from '../frontierModels';
import { hasHumans, heroFrame, humanPose, type BodyShape } from '../humanKit';

const TAU = Math.PI * 2;
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));
const glow = (hex: number, k = 2.4) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 두 점을 잇는 팔다리 + 관절 공 */
function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 10): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  p.add(o);
  put(p, new THREE.SphereGeometry(Math.max(r1, r2) * 1.05, seg, 8), m, a.x, a.y, a.z);
}
/** 재질별로 한 덩어리로 합친다 → 굽기 전 부품 수를 줄인다 */
function flatten(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups();
    g.applyMatrix4(m.matrixWorld);
    const list = buckets.get(m.material as THREE.Material) ?? [];
    list.push(g); buckets.set(m.material as THREE.Material, list);
  });
  const out = new THREE.Group();
  for (const [mat, geos] of buckets) {
    const me = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos, false)!, mat);
    me.castShadow = true; me.receiveShadow = true; out.add(me);
  }
  return out;
}

/** 재질 묶음: 살(갑각빛 도는 피부) · 갑각 · 붕대 · 가죽 · 진홍 맥동 */
function mats() {
  return {
    skin: std({ color: 0xb07a62, roughness: 0.62 }),
    shell: std({ color: 0x5a3434, roughness: 0.28, metalness: 0.2, emissive: 0x2a0608, emissiveIntensity: 0.5, flatShading: true }),
    dark: std({ color: 0x2a1c1c, roughness: 0.7, metalness: 0.1 }),
    wrap: std({ color: 0xd8cbb4, roughness: 0.95 }),
    leather: std({ color: 0x4a3226, roughness: 0.78 }),
    hair: std({ color: 0x1e1614, roughness: 0.85 }),
    pulse: glow(0xff4d5e, 2.6),
    soft: glow(0xff8a94, 1.6),
  };
}
type Mats = ReturnType<typeof mats>;

/** 갑각 주먹: 둥근 주먹 + 손등 갑각 + 손마디 돌기 넷 + 맥동 줄 */
function fist(p: THREE.Object3D, at: THREE.Vector3, r: number, m: Mats, beat: number): void {
  const g = new THREE.Group(); g.position.copy(at); p.add(g);
  put(g, new THREE.SphereGeometry(1, 12, 10).scale(r * 1.1, r, r * 0.95), m.shell);
  put(g, new THREE.IcosahedronGeometry(1, 0).scale(r * 0.9, r * 0.55, r * 0.9), m.shell, -r * 0.2, r * 0.55, 0);
  for (let i = 0; i < 4; i++) put(g, new THREE.ConeGeometry(r * 0.2, r * 0.45, 6).rotateZ(-Math.PI / 2), m.shell, r * 1.08, r * 0.3, (i - 1.5) * r * 0.42);
  put(g, new THREE.TorusGeometry(r * 0.98, r * 0.07 * (1 + 0.5 * beat), 4, 16).rotateY(Math.PI / 2), m.pulse, -r * 0.1, 0, 0);
  put(g, new THREE.SphereGeometry(r * 0.22 * (1 + 0.3 * beat), 8, 6), m.pulse, -r * 0.3, r * 0.7, 0);
}

interface Body {
  scale: number;      // 전체 크기
  bulk: number;       // 어깨·가슴 폭
  fistR: number;      // 주먹 크기
  shellBack: boolean; // 등 갑각
  bandage: boolean;
  /** 잽 대신 팔매질 (뼈가시 투척꾼) */ toss?: boolean;
}

/** 사람형 격투가. ph: 걸음 0~1 · ATTACK_POSE+ 공격 · IDLE_POSE+ 숨쉬기 · -1 멈춤 */
function fighter(ph: number, b: Body, extra?: (fig: THREE.Group, m: Mats, shY: number, t: number, right: THREE.Vector3, k: Strike) => void): THREE.Group {
  const m = mats();
  const k = strikeOf(ph); let right = V(0.42, 0, 0);
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, a = S ? 1 - S.rest : 0;
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * TAU : it >= 0 ? it : 0.4;
  const beat = Math.max(0, Math.sin(t * 2));
  const root = new THREE.Group();
  const fig = new THREE.Group(); fig.scale.setScalar(b.scale); root.add(fig);
  // 잽: 뒤로 당겼다가(sw -1) 앞으로 곧게 (sw 0.75~1)
  const jab = S ? (S.sw < 0 ? -0.4 : Math.min(1, S.sw * 1.3)) * a : 0;
  fig.rotation.y = S ? a * (0.35 - jab * 0.6) : walking ? Math.sin(t) * 0.08 : 0;
  fig.rotation.z = -0.1 - (S ? 0.1 * Math.max(0, jab) : 0);
  fig.position.x = S ? a * S.lunge * 0.18 : 0;
  const bob = walking ? 0.06 * Math.abs(Math.sin(t)) : 0.015 * Math.sin(t);
  const hipY = 0.86 + bob - (S ? 0.08 * a : 0.04);
  // 다리: 짧고 굵게, 무릎을 굽힌 싸움 자세
  for (const s of [-1, 1]) {
    const st = walking ? Math.sin(t + (s > 0 ? 0 : Math.PI)) : 0;
    const guard = walking ? 0 : s * 0.12;
    const hip = V(0, hipY, s * 0.16 * b.bulk);
    const foot = V(st * 0.32 + guard, Math.max(0, (walking ? Math.cos(t + (s > 0 ? 0 : Math.PI)) : 0) * 0.13), s * 0.24 * b.bulk);
    const knee = hip.clone().lerp(foot, 0.5).add(V(0.14, 0.02, s * 0.03));
    rod(fig, hip, knee, 0.12 * b.bulk, 0.1 * b.bulk, m.dark, 8);
    rod(fig, knee, foot.clone().add(V(0, 0.1, 0)), 0.1 * b.bulk, 0.085, m.skin, 8);
    put(fig, new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), m.wrap, foot.x, foot.y + 0.14, foot.z);   // 발목 붕대
    put(fig, new THREE.SphereGeometry(1, 8, 6).scale(0.16, 0.07, 0.1), m.skin, foot.x + 0.06, foot.y + 0.05, foot.z);
  }
  // 허리: 가죽 샅바 + 붉은 허리띠
  put(fig, new THREE.CylinderGeometry(0.24 * b.bulk, 0.3 * b.bulk, 0.28, 10), m.leather, 0, hipY - 0.02, 0);
  put(fig, new THREE.TorusGeometry(0.26 * b.bulk, 0.035, 5, 14).rotateX(Math.PI / 2), m.pulse, 0, hipY + 0.12, 0);
  // 몸통: 위로 갈수록 넓어지는 역삼각 (흉상형)
  const chestY = hipY + 0.4;
  put(fig, new THREE.CylinderGeometry(0.36 * b.bulk, 0.24 * b.bulk, 0.56, 10).scale(0.85, 1, 1.15), m.skin, 0.02, chestY, 0);
  put(fig, new THREE.SphereGeometry(1, 10, 8).scale(0.16, 0.12, 0.17 * b.bulk), m.skin, 0.16, chestY + 0.12, 0.13 * b.bulk);
  put(fig, new THREE.SphereGeometry(1, 10, 8).scale(0.16, 0.12, 0.17 * b.bulk), m.skin, 0.16, chestY + 0.12, -0.13 * b.bulk);
  // 가슴 맥동 무늬 (혹이 뻗은 핏줄)
  for (const s of [-1, 1]) put(fig, new THREE.BoxGeometry(0.02, 0.26, 0.025).rotateX(s * 0.5), m.pulse, 0.27, chestY + 0.02, s * 0.12);
  const shY = chestY + 0.26;
  if (b.shellBack) {
    for (let i = 0; i < 3; i++) put(fig, new THREE.IcosahedronGeometry(1, 0).scale(0.16, 0.12, 0.34 * b.bulk), m.shell, -0.2, shY - 0.05 - i * 0.16, 0, 0, 0, 0.3);
  }
  // 머리: 작게 (흉상형), 짧게 민 머리 + 이마 붕대
  const head = V(0.08, shY + 0.2, 0);
  put(fig, new THREE.CylinderGeometry(0.09, 0.12, 0.12, 8), m.skin, 0.04, shY + 0.06, 0);
  put(fig, new THREE.SphereGeometry(1, 14, 10).scale(0.12, 0.135, 0.11), m.skin, head.x, head.y, head.z);
  put(fig, new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.45).scale(0.125, 0.12, 0.115), m.hair, head.x - 0.02, head.y + 0.02, 0);
  put(fig, new THREE.TorusGeometry(0.122, 0.022, 4, 16).rotateX(Math.PI / 2), m.wrap, head.x, head.y + 0.04, 0);
  for (const s of [-1, 1]) put(fig, new THREE.BoxGeometry(0.02, 0.012, 0.03), m.pulse, head.x + 0.11, head.y + 0.01, s * 0.045);   // 눈빛
  // 팔: 어깨 → 팔꿈치 → 주먹. 잽은 오른손(-z)이 곧게 앞으로, 왼손은 턱 앞에서 막는다
  const guardY = shY - 0.06 + 0.01 * Math.sin(t);
  for (const s of [-1, 1]) {
    const sh = V(0, shY, s * 0.36 * b.bulk);
    let hand: THREE.Vector3;
    if (S) {
      hand = s < 0
        ? b.toss ? k.v(V(0.42, guardY, -0.2 * b.bulk), V(-0.32, shY + 0.34, -0.42), V(0.92, shY - 0.08, -0.1), V(0.3, shY + 0.5, -0.32)) : V(0.34 + Math.max(0, jab) * 0.62 - Math.max(0, -jab) * 0.3, shY - 0.04, -0.12)
        : V(0.36, guardY + 0.02, 0.18);
    } else if (walking) {
      hand = V(0.32 + Math.sin(t + (s > 0 ? Math.PI : 0)) * 0.08, guardY - 0.05, s * 0.24 * b.bulk);
    } else {
      hand = V(0.34 + (s < 0 ? 0.08 : 0), guardY, s * 0.2 * b.bulk);
    }
    if (s < 0) right = hand;
    const el = sh.clone().lerp(hand, 0.5).add(V(-0.12, -0.2, s * 0.12));
    put(fig, new THREE.SphereGeometry(1, 10, 8).scale(0.17 * b.bulk, 0.15, 0.17 * b.bulk), b.shellBack ? m.shell : m.skin, sh.x, sh.y, sh.z);
    rod(fig, sh, el, 0.11 * b.bulk, 0.1 * b.bulk, m.skin, 10);
    rod(fig, el, hand, 0.1 * b.bulk, 0.085 * b.bulk, b.bandage ? m.wrap : m.skin, 10);
    if (b.bandage) for (let k = 1; k < 4; k++) {
      const q = el.clone().lerp(hand, k / 4);
      put(fig, new THREE.TorusGeometry(0.098 * b.bulk, 0.012, 4, 10).rotateY(Math.PI / 2).rotateZ(0.3), m.leather, q.x, q.y, q.z);
    }
    fist(fig, hand.clone().add(V(0.06, 0, 0)), b.fistR, m, beat);
  }
  // 잽이 닿는 순간: 주먹 앞으로 진홍 충격 고리
  { // 부품 수가 늘 같도록, 닿지 않을 때는 주먹 속에 아주 작게 접어 둔다
    const arc = S && !b.toss && jab > 0 ? S.arc : 0, tip = right.clone().add(V(b.fistR * 1.4 * Math.sign(arc), 0, 0));
    put(fig, new THREE.TorusGeometry(0.02 + 0.22 * arc, 0.002 + 0.018 * arc, 4, 16).rotateY(Math.PI / 2), m.pulse, tip.x, tip.y, tip.z);
    put(fig, new THREE.ConeGeometry(0.08 * arc + 0.002, 0.4 * arc + 0.004, 6).rotateZ(Math.PI / 2), m.soft, tip.x - 0.1, tip.y, tip.z);
  }
  extra?.(fig, m, shY, t, right, k);
  return root;
}

/** 4.80.1 근육질 격투가 몸매: 어깨·가슴·팔을 키우고 허리는 줄여 역삼각을 만든다 */
const MUSCLE: BodyShape = { id: 'zrk', k: {
  spine_03: [1.5, 1.18], spine_02: [1.22, 1.06], spine_01: [0.9, 0.92], pelvis: [0.98, 0.98], neck_01: 1.5,
  clavicle_l: 1.55, clavicle_r: 1.55, upperarm_l: 1.65, upperarm_r: 1.65, lowerarm_l: 1.45, lowerarm_r: 1.45,
  thigh_l: 1.32, thigh_r: 1.32, calf_l: 1.22, calf_r: 1.22,
} };

/**
 * 자르칸 (4.80.1 새 몸): 사람형 몸(humanKit)을 근육질로 부풀리고 잽·싸움 자세 동작을 입힌다.
 * 갑각 주먹·붕대 팔뚝·짧게 민 머리와 이마 붕대·붉은 허리띠·가슴 핏줄·어깨 혹은 예전 그대로.
 */
function heroBody(ph: number): THREE.Group | null {
  // 4.84 원투: 공격 한 번에 왼손 잽(앞 두 장) → 오른손 크로스(뒤 네 장). 한쪽 주먹만 쓰면 어색했다
  const atkStep = ph >= ATTACK_POSE && ph < IDLE_POSE ? Math.min(5, Math.max(0, Math.round((ph - ATTACK_POSE) * 6))) : -1;
  const COMBO: Array<[string, number]> = [['jab', 1], ['jab', 4], ['cross', 2], ['cross', 3], ['cross', 4], ['cross', 5]];
  const F = atkStep >= 0 ? { set: COMBO[atkStep][0], f: COMBO[atkStep][1], loop: false } : heroFrame(ph, 'walk', 'jab', 'guard', ATTACK_POSE, IDLE_POSE);
  const P = humanPose(F.set, F.f, F.loop, MUSCLE);
  if (!P) return null;
  const m = mats();
  const it = idlePhase(ph), walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * TAU : it >= 0 ? it : 0.4;
  const beat = Math.max(0, Math.sin(t * 2));
  const K = 1.29;   // 키 약 2.3 (예전보다 15% 크게)
  const root = new THREE.Group(), b = new THREE.Group();
  b.rotation.y = Math.PI / 2; b.scale.setScalar(K); root.add(b);
  for (const [i, mat] of [m.skin, m.dark].entries()) b.add(new THREE.Mesh(P.geos[i], mat));
  let lo = Infinity; for (const geo of P.geos) { geo.computeBoundingBox(); lo = Math.min(lo, geo.boundingBox!.min.y); }
  if (lo < 0) b.position.y = -lo * K;
  const on = (bone: string, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); o.applyMatrix4(P.bone(bone)); b.add(o); return o;
  };
  // ── 갑각 갑옷 (4.80.1): 검붉은 갑각판을 겹겹이, 판 사이 틈에서 진홍이 맥동한다 ──
  const shell2 = std({ color: 0x3a2022, roughness: 0.32, metalness: 0.25, emissive: 0x1a0406, emissiveIntensity: 0.5, flatShading: true });
  /** 두 뼈를 잇는 선분을 따라 놓는다 (팔다리 갑옷: 뼈 축 방향에 기대지 않는다) */
  const along = (from: string, to: string, geo: THREE.BufferGeometry, mat: THREE.Material, t0 = 0.5, out = 0) => {
    const a0 = P.at(from), a1 = P.at(to), d = a1.clone().sub(a0), o = new THREE.Mesh(geo, mat);
    o.position.copy(a0).addScaledVector(d, t0);
    if (out) o.position.add(new THREE.Vector3(a0.x, 0, 0).normalize().multiplyScalar(out));
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); b.add(o); return o;
  };
  // 머리: 짧게 민 머리 + 이마 붕대 + 눈빛, 정수리에서 뒤로 갑각 볏
  on('Head', new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.42).scale(0.108, 0.12, 0.118), m.hair, 0, 0.115, -0.012);
  on('Head', new THREE.TorusGeometry(0.106, 0.016, 4, 16).rotateX(Math.PI / 2).scale(1, 1, 1.08), m.wrap, 0, 0.13, 0.012);
  for (const s of [-1, 1]) on('Head', new THREE.BoxGeometry(0.03, 0.01, 0.012), m.pulse, s * 0.04, 0.1, 0.112);
  on('Head', new THREE.ConeGeometry(0.03, 0.2, 4).rotateX(-1.9), m.shell, 0, 0.2, -0.08);
  // 목 뒤 갑각 깃: 뒤통수를 감싸는 반원 판
  on('spine_03', new THREE.CylinderGeometry(0.15, 0.2, 0.16, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9).scale(1.3, 1, 1), m.shell, 0, 0.2, -0.02);
  // 몸통: 딱정벌레 등껍질처럼 겹친 띠 셋 (가슴이 가장 넓고 허리로 좁아진다) + 띠 사이 맥동 틈
  const bands: Array<[string, number, number, number, number]> = [   // 뼈, 높이, 옆 반폭, 앞뒤 반폭, 띠 높이
    ['spine_03', 0.1, 0.3, 0.2, 0.3], ['spine_02', -0.04, 0.235, 0.17, 0.12], ['spine_01', -0.01, 0.195, 0.15, 0.1],
  ];
  bands.forEach(([bone, y, rx, rz, h], i) => {
    on(bone, new THREE.CylinderGeometry(i ? 1.02 : 0.9, i ? 0.94 : 0.86, h, 16).scale(rx, 1, rz), i ? shell2 : m.shell, 0, y, 0.01);
    on(bone, new THREE.TorusGeometry(1, 0.011 / rx, 3, 20).rotateX(Math.PI / 2).scale(rx * 0.95, rx, rz * 0.95), m.pulse, 0, y - h / 2, 0.01);
  });
  // 가슴판: 좌우 두 장의 볼록한 갑각 + 가운데 세로 맥동 줄
  for (const s of [-1, 1]) on('spine_03', new THREE.SphereGeometry(1, 10, 8, 0, Math.PI, 0, Math.PI).rotateY(-Math.PI / 2).scale(0.14, 0.12, 0.08), m.shell, s * 0.11, 0.14, 0.15, 0, s * 0.25, 0);
  on('spine_03', new THREE.BoxGeometry(0.012, 0.26, 0.02), m.pulse, 0, 0.08, 0.19);
  // 등: 등뼈를 따라 갑각 가시 넷
  for (let i = 0; i < 4; i++) on(i < 2 ? 'spine_03' : 'spine_02', new THREE.ConeGeometry(0.035, 0.16 - i * 0.02, 5).rotateX(-1.2), m.shell, 0, 0.1 - (i % 2) * 0.12, -0.2);
  // 어깨: 겹겹이 내려앉은 큰 갑각 견갑 셋 + 뿔 둘 (몸집을 옆으로 넓힌다)
  for (const sd of ['l', 'r'] as const) {
    const sx = sd === 'l' ? 1 : -1, sp = P.at(`upperarm_${sd}`);
    for (let i = 0; i < 3; i++) {
      const dome = on('spine_03', new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI * 0.5).scale(0.16 - i * 0.02, 0.1, 0.15 - i * 0.015), i % 2 ? shell2 : m.shell, 0, 0, 0, 0, 0, -sx * (0.45 + i * 0.25));
      dome.position.copy(sp).add(new THREE.Vector3(sx * (0.03 + i * 0.05), 0.07 - i * 0.07, 0));
    }
    for (let i = 0; i < 2; i++) { const horn = on('spine_03', new THREE.ConeGeometry(0.03, 0.2 - i * 0.06, 5), m.shell, 0, 0, 0, -0.3 + i * 0.5, 0, -sx * 0.5); horn.position.copy(sp).add(new THREE.Vector3(sx * 0.05, 0.16, -0.04 + i * 0.08)); }
    // 위팔 띠판 · 팔뚝 갑각 토시(바깥 지느러미 가시 둘) · 무릎 덮개 · 정강이받이 · 허벅지 판
    along(`upperarm_${sd}`, `lowerarm_${sd}`, new THREE.CylinderGeometry(0.085, 0.08, 0.1, 10, 1, true), shell2, 0.55);
    along(`lowerarm_${sd}`, `hand_${sd}`, new THREE.CylinderGeometry(0.072, 0.085, 0.2, 10), m.shell, 0.55);
    for (let i = 0; i < 2; i++) along(`lowerarm_${sd}`, `hand_${sd}`, new THREE.ConeGeometry(0.02, 0.12, 4).translate(0, 0.06, 0).rotateZ(sx * 1.1), m.shell, 0.35 + i * 0.3, 0.06);
    along(`lowerarm_${sd}`, `hand_${sd}`, new THREE.TorusGeometry(0.084, 0.009, 3, 14).rotateX(Math.PI / 2), m.pulse, 0.3);
    along(`thigh_${sd}`, `calf_${sd}`, new THREE.CylinderGeometry(0.14, 0.11, 0.32, 10), shell2, 0.42);
    along(`thigh_${sd}`, `calf_${sd}`, new THREE.TorusGeometry(0.135, 0.008, 3, 14).rotateX(Math.PI / 2), m.pulse, 0.2);
    along(`calf_${sd}`, `foot_${sd}`, new THREE.CylinderGeometry(0.085, 0.105, 0.34, 10), m.shell, 0.5);
    const knee = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0).scale(0.07, 0.08, 0.06), m.shell); knee.position.copy(P.at(`calf_${sd}`)).add(new THREE.Vector3(0, 0.02, 0.06)); b.add(knee);
  }
  // 허리: 진홍 허리띠 + 갑각 비늘 치마 (앞뒤옆 여섯 장이 아래로 벌어진다)
  on('spine_01', new THREE.TorusGeometry(0.15, 0.016, 5, 18).rotateX(Math.PI / 2).scale(1.12, 1, 0.9), m.pulse, 0, -0.07, 0.0);
  on('pelvis', new THREE.CylinderGeometry(0.155, 0.17, 0.16, 12).scale(1.05, 1, 0.85), m.leather, 0, 0.0, 0.0);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU, x = Math.sin(ang), z = Math.cos(ang);
    on('pelvis', new THREE.BoxGeometry(0.11, 0.2, 0.02).translate(0, -0.1, 0), i % 2 ? shell2 : m.shell, x * 0.17, -0.04, z * 0.14, z * 0.28, ang, -x * 0.28);
  }
  // 갑각 주먹 (팔뚝 방향을 앞으로 삼는다)
  for (const s of ['l', 'r']) {
    const el = P.at(`lowerarm_${s}`), hd = P.at(`hand_${s}`), dir = hd.clone().sub(el).normalize();
    const fg = new THREE.Group(); fg.position.copy(hd).addScaledVector(dir, 0.07); fg.quaternion.setFromUnitVectors(V(1, 0, 0), dir); b.add(fg);
    fist(fg, V(0, 0, 0), 0.13, m, beat);
  }
  // 주먹이 닿는 순간: 왼손 잽(0장)·오른손 크로스(2장) 앞으로 진홍 충격 고리
  const hitArc = atkStep === 0 ? 0.6 : atkStep === 2 ? 1 : atkStep === 3 ? 0.55 : 0;
  if (hitArc > 0 && !bodyMotion.set) {   // 이어 그리기(아레나)에선 자세마다 구조가 같아야 한다
    const sd = atkStep === 0 ? 'l' : 'r';
    const hd = P.at(`hand_${sd}`), dir = hd.clone().sub(P.at(`lowerarm_${sd}`)).normalize();
    const tip = hd.clone().addScaledVector(dir, 0.3), S = { arc: hitArc };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08 + 0.1 * S.arc, 0.016, 4, 16), m.pulse);
    ring.position.copy(tip); ring.quaternion.setFromUnitVectors(V(0, 0, 1), dir); b.add(ring);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05 * S.arc + 0.02, 0.24 * S.arc + 0.08, 6), m.soft);
    cone.position.copy(tip).addScaledVector(dir, -0.08); cone.quaternion.setFromUnitVectors(V(0, 1, 0), dir); b.add(cone);
  }
  put(root, new THREE.RingGeometry(0.58, 0.7, 10).rotateX(-Math.PI / 2), glow(0xff4d5e, 2.2), 0, 0.04, 0);
  return flatten(root);
}

function hero(ph: number): THREE.Group {
  const nb = hasHumans() ? heroBody(ph) : null;
  if (nb) return nb;
  const root = fighter(ph, { scale: 1.08, bulk: 1.3, fistR: 0.17, shellBack: true, bandage: true }, (fig, m, shY, t) => {
    // 어깨에서 팔로 흘러내린 혹: 맥동하는 갑각 혹 셋
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const r = 0.07 + 0.02 * Math.sin(t * 2 + i);
      put(fig, new THREE.IcosahedronGeometry(1, 1).scale(r, r * 0.8, r), m.shell, -0.04 + i * 0.07, shY + 0.06 - i * 0.12, s * (0.5 + i * 0.02));
      put(fig, new THREE.SphereGeometry(r * 0.35, 6, 4), m.pulse, 0.02 + i * 0.07, shY + 0.08 - i * 0.12, s * (0.52 + i * 0.02));
    }
    // 허리에서 늘어진 붕대 끈 (걸으면 뒤로 날린다)
    put(fig, new THREE.BoxGeometry(0.03, 0.34, 0.08).translate(0, -0.17, 0), m.wrap, -0.3, shY - 0.6, 0.1, 0, 0, -0.3 - 0.15 * Math.sin(t));
  });
  // 땅: 진홍 고리 (영웅 표시)
  const m = glow(0xff4d5e, 2.2);
  put(root, new THREE.RingGeometry(0.58, 0.7, 10).rotateX(-Math.PI / 2), m, 0, 0.04, 0);
  return flatten(root);
}

const novice = (ph: number) => flatten(fighter(ph, { scale: 0.72, bulk: 1.0, fistR: 0.12, shellBack: false, bandage: true }));

function spiker(ph: number): THREE.Group {
  return flatten(fighter(ph, { scale: 0.7, bulk: 0.9, fistR: 0.09, shellBack: false, bandage: false, toss: true }, (fig, m, shY, t, right, k) => {
    // 등에 멘 뼈 가시 다발 + 오른손에 든 가시 하나
    for (let i = 0; i < 4; i++) put(fig, new THREE.ConeGeometry(0.03, 0.5, 5), m.wrap, -0.24, shY + 0.05 + i * 0.02, -0.12 + i * 0.08, 0, 0, -0.35 + i * 0.05);
    const left = 1 - 0.97 * k.n(0, 0, 1, 0);   // 던지면 가시가 손을 떠난다
    put(fig, new THREE.ConeGeometry(0.028 * left, 0.42 * left, 5).rotateZ(-Math.PI / 2), m.soft, right.x + 0.2 * left, right.y + 0.07 + 0.01 * Math.sin(t), right.z - 0.02, 0, 0, k.n(0, 0.4, -0.3));
    put(fig, new THREE.TorusGeometry(0.2, 0.025, 4, 12).rotateX(Math.PI / 2), m.leather, -0.02, shY - 0.2, 0);   // 가시 띠
  }));
}

function wrestler(ph: number): THREE.Group {
  return flatten(fighter(ph, { scale: 0.86, bulk: 1.55, fistR: 0.15, shellBack: true, bandage: false }, (fig, m, shY) => {
    // 머리 위까지 덮는 등 갑각 투구 + 앞으로 내민 갑각 팔뚝 판
    put(fig, new THREE.SphereGeometry(1, 10, 8, 0, TAU, 0, Math.PI * 0.5).scale(0.36, 0.26, 0.5), m.shell, -0.12, shY + 0.02, 0);
    for (const s of [-1, 1]) put(fig, new THREE.IcosahedronGeometry(1, 0).scale(0.2, 0.08, 0.14), m.shell, 0.2, shY - 0.18, s * 0.42);
    put(fig, new THREE.TorusGeometry(0.42, 0.03, 4, 16).rotateX(Math.PI / 2), m.pulse, 0, shY - 0.62, 0);
  }));
}

/** 무쇠턱: 네 발 투기장 짐승. 낮고 넓은 몸, 앞으로 튀어나온 쇠빛 턱, 등에 갑각 혹 줄 */
function ironjaw(ph: number): THREE.Group {
  const m = mats();
  const iron = std({ color: 0x8a8484, roughness: 0.25, metalness: 0.85 });
  const walking = ph >= 0 && ph < ATTACK_POSE;
  const t = walking ? ph * TAU : 0;
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 1.0 + (walking ? 0.05 * Math.abs(Math.sin(t)) : 0); root.add(body);
  put(body, new THREE.SphereGeometry(1, 14, 10).scale(1.05, 0.55, 0.62), m.skin);
  put(body, new THREE.SphereGeometry(1, 12, 10).scale(0.55, 0.62, 0.7), m.skin, 0.55, 0.12, 0);   // 앞어깨 혹
  for (let i = 0; i < 5; i++) {
    put(body, new THREE.IcosahedronGeometry(1, 0).scale(0.22, 0.16, 0.34), m.shell, 0.5 - i * 0.32, 0.5 - Math.abs(i - 1.5) * 0.04, 0, 0, 0, 0.3);
    put(body, new THREE.SphereGeometry(0.05 + 0.02 * Math.sin(t + i), 6, 4), m.pulse, 0.5 - i * 0.32, 0.64, 0);
  }
  // 머리와 쇠 턱: 걸으면 끄덕인다
  const head = new THREE.Group(); head.position.set(1.05, 0.0, 0); head.rotation.z = walking ? 0.08 * Math.sin(t * 2) : -0.05; body.add(head);
  put(head, new THREE.SphereGeometry(1, 12, 10).scale(0.38, 0.32, 0.36), m.skin, 0.1, 0.05, 0);
  put(head, new THREE.BoxGeometry(0.52, 0.2, 0.5), iron, 0.32, -0.18, 0, 0, 0, -0.1);   // 아래턱
  for (let i = 0; i < 4; i++) put(head, new THREE.ConeGeometry(0.04, 0.14, 4), iron, 0.56, -0.04, -0.18 + i * 0.12);
  for (const s of [-1, 1]) {
    put(head, new THREE.SphereGeometry(0.045, 8, 6), m.pulse, 0.36, 0.14, s * 0.18);
    put(head, new THREE.ConeGeometry(0.06, 0.3, 6), m.shell, -0.05, 0.3, s * 0.22, s * 0.5, 0, 0.4);   // 뿔
  }
  // 다리 넷: 대각선끼리 같이 움직인다
  for (const [x, s, off] of [[0.55, 1, 0], [0.55, -1, Math.PI], [-0.55, 1, Math.PI], [-0.55, -1, 0]] as Array<[number, number, number]>) {
    const sw = walking ? Math.sin(t + off) : 0;
    const hip = V(x, 0.85, s * 0.46);
    const foot = V(x + sw * 0.3, Math.max(0, walking ? Math.cos(t + off) * 0.14 : 0), s * 0.55);
    const knee = hip.clone().lerp(foot, 0.5).add(V(x > 0 ? -0.1 : 0.1, 0, s * 0.06));
    rod(root, hip, knee, 0.2, 0.15, m.skin, 10);
    rod(root, knee, foot.clone().add(V(0, 0.1, 0)), 0.15, 0.12, m.dark, 10);
    put(root, new THREE.IcosahedronGeometry(1, 0).scale(0.18, 0.1, 0.16), m.shell, foot.x + 0.06, foot.y + 0.06, foot.z);
  }
  // 꼬리
  put(body, new THREE.ConeGeometry(0.12, 0.7, 6).rotateZ(Math.PI / 2 + 0.3), m.shell, -1.25, 0.1 + (walking ? 0.05 * Math.sin(t) : 0), 0);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  zrk_hero: hero,
  zrk_novice: novice,
  zrk_spiker: spiker,
  zrk_wrestler: wrestler,
  zrk_ironjaw: ironjaw,
};
