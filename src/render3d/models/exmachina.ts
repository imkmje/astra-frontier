/**
 * 엑스마키나 부대 (천인: 하늘 너머 성소가 빚은 기계 천사). 앞이 +x, 위가 +y.
 * 공통 생김새: 유약 바른 흰 도자기 장갑판 · 윤나는 금/황동 테두리 · 따뜻한 금빛 발광.
 * - 엑스마키나(영웅): 5.8 에서 시안 A 대로 다시 지음 → ../exmHero.ts (키 약 2.85, 푸른 흰빛 칼날 깃 날개·가는 빛 고리·두 갈래 긴 창).
 * - 계시 드론: 흰 고리 가운데 금빛 홍채 눈, 뒤로 뻗은 작은 칼날 지느러미 셋. 떠서 천천히 오르내린다.
 * - 성문 수호기: 두 다리로 걷는 방패병. 몸을 가리는 성문 모양 방패(금빛 아치, 빛나는 세로 틈), 짧은 팔의 철퇴.
 * - 천상 포격기: 땅 위에 살짝 떠 있는 포대. 파이프 오르간처럼 세운 금빛 포신, 포신 밑동을 도는 톱니 고리.
 * - 제단 운반선: 하늘을 나는 제단. 넓은 흰 제단 갑판 가운데 금빛 화로의 빛, 양옆 칼날판 날개, 아래로 늘어진 사슬과 향로.
 * 걸음·흔들림은 ph(0~1)의 sin/cos 만 써서 8칸으로 나눠도 끊김 없이 돈다. 멈춤은 ph -1.
 * 톱니 고리는 톱니 하나(또는 대칭 한 칸)만큼씩 돌려서, 한 바퀴 끝과 처음이 똑같아 보이게 한다.
 * 자세가 바뀌어도 부품 수가 같도록(자세 섞기가 되도록) 나타났다 사라지는 빛은 크기만 줄여 둔다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ATTACK_POSE, IDLE_POSE, idlePhase, swingAt } from '../frontierModels';
import { heroBody } from '../exmHero';

const TAU = Math.PI * 2;
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));
const glow = (hex: number, k = 2.4) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 아주 작게 (자세에 따라 없어지는 빛: 부품 수는 그대로 두고 크기만 줄인다) */
const tiny = (k: number) => Math.max(0.001, k);

function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 자식 좌표계 하나 */
function sub(p: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); p.add(g); return g;
}
/** 두 점을 잇는 팔다리 + 관절 공 */
function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, joint: THREE.Material = m, seg = 10): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  p.add(o);
  put(p, new THREE.SphereGeometry(Math.max(r1, r2) * 1.1, seg, 8), joint, a.x, a.y, a.z);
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
    const s = mat as THREE.MeshStandardMaterial;
    me.castShadow = !((s.emissiveIntensity ?? 0) > 1); me.receiveShadow = true; out.add(me);
  }
  return out;
}

/** 재질 묶음: 흰 도자기 · 그늘진 도자기 · 금/황동 · 검은 관절 · 거울 가면 · 칼날판 금속 · 금빛 발광 둘 */
function mats() {
  return {
    cer: std({ color: 0xf2efe8, roughness: 0.2, metalness: 0.05 }),
    cer2: std({ color: 0xd8d2c4, roughness: 0.32, metalness: 0.1 }),
    gold: std({ color: 0xd8b25a, roughness: 0.28, metalness: 0.78 }),
    joint: std({ color: 0x3a3a44, roughness: 0.45, metalness: 0.55 }),
    mirror: std({ color: 0x3a3e48, roughness: 0.08, metalness: 0.9 }),
    blade: std({ color: 0xe6e2d8, roughness: 0.16, metalness: 0.55 }),
    light: glow(0xffe7a0, 2.6),
    soft: glow(0xffd27a, 1.6),
  };
}
type Mats = ReturnType<typeof mats>;

/**
 * 톱니 고리: xy 평면에 놓인 고리(앞 +z). n 톱니가 바깥(또는 안쪽)으로 솟는다. rot 만큼 z 축으로 돈다.
 * 한 바퀴 고리 동작에서는 rot 를 톱니 간격(TAU/n)의 정수배만큼만 돌려 끝과 처음이 같아 보이게 한다.
 */
function gear(p: THREE.Object3D, r: number, tube: number, n: number, rot: number, ring: THREE.Material, tooth: THREE.Material, inward = false): void {
  put(p, new THREE.TorusGeometry(r, tube, 4, Math.max(16, n)), ring);
  const rr = inward ? r - tube * 1.5 : r + tube * 1.5;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    put(p, new THREE.BoxGeometry(tube * 1.9, tube * 1.5, tube * 1.3), tooth, Math.cos(a) * rr, Math.sin(a) * rr, 0, 0, 0, a);
  }
}

/** 칼날판 하나: +y 로 뻗은 납작한 칼 모양 판(넓은 면이 ±z). 밑동에 금빛 코등이, 가운데 금빛 홈이 빛난다 */
function swordPlate(p: THREE.Object3D, L: number, w: number, m: Mats): void {
  const th = Math.max(0.008, w * 0.16);
  const sh = new THREE.Shape([
    new THREE.Vector2(-w * 0.36, 0), new THREE.Vector2(w * 0.36, 0), new THREE.Vector2(w * 0.5, L * 0.2),
    new THREE.Vector2(w * 0.44, L * 0.74), new THREE.Vector2(0, L), new THREE.Vector2(-w * 0.44, L * 0.74), new THREE.Vector2(-w * 0.5, L * 0.2),
  ]);
  put(p, new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }).translate(0, 0, -th / 2), m.blade);
  put(p, new THREE.BoxGeometry(w * 0.14, L * 0.62, th * 1.4), m.light, 0, L * 0.42, 0);
  put(p, new THREE.BoxGeometry(w * 1.5, w * 0.28, th * 2.6), m.gold, 0, 0, 0);
  put(p, new THREE.OctahedronGeometry(w * 0.3, 0), m.gold, 0, -w * 0.32, 0);
}

/* ═════════════ 영웅: 엑스마키나 ═════════════ */
/* 5.8 다시 지음: 시안 A 를 따른 8등신 기계 천사 (몸·자세는 ../exmHero.ts) */
const hero = (ph: number) => flatten(heroBody(ph));

/* ═════════════ 계시 드론 ═════════════ */

/** 고리 위상 0~1: 걷기(0~1)·숨쉬기(IDLE_POSE~) 모두 한 바퀴로, 서 있으면 보기 좋은 한 순간 */
const loopOf = (ph: number) => (ph >= IDLE_POSE ? ph - IDLE_POSE : ph >= 0 && ph < 1 ? ph : 0.18);

function drone(ph: number): THREE.Group {
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const D = sub(root, 0, 1.45 + Math.sin(a) * 0.05, 0, Math.sin(a) * 0.05, 0, -0.08);
  // 흰 도자기 고리(앞을 본다) + 금빛 안테 + 뒷판
  put(D, new THREE.TorusGeometry(0.34, 0.075, 8, 24).rotateY(Math.PI / 2), m.cer);
  put(D, new THREE.TorusGeometry(0.27, 0.022, 4, 24).rotateY(Math.PI / 2), m.gold, 0.04, 0, 0);
  put(D, new THREE.TorusGeometry(0.41, 0.012, 3, 24).rotateY(Math.PI / 2), m.gold, -0.02, 0, 0);
  put(D, new THREE.CylinderGeometry(0.3, 0.22, 0.12, 16).rotateZ(Math.PI / 2), m.cer2, -0.06, 0, 0);
  // 금빛 홍채 눈: 금 공 + 빛나는 동공 + 도는 홍채 날 여섯 (60도씩 대칭이라 한 바퀴에 한 칸만 돈다)
  put(D, new THREE.SphereGeometry(0.17, 14, 10), m.gold, 0.0, 0, 0);
  put(D, new THREE.SphereGeometry(0.085, 10, 8), m.light, 0.12, 0, 0);
  put(D, new THREE.CircleGeometry(0.06, 12).rotateY(Math.PI / 2), m.light, 0.185, 0, 0);
  for (let i = 0; i < 6; i++) {
    const r = u * (TAU / 6) + (i / 6) * TAU;
    put(D, new THREE.BoxGeometry(0.02, 0.09, 0.04), m.gold, 0.13, Math.cos(r) * 0.14, Math.sin(r) * 0.14, r, 0, 0);
  }
  // 칼날 지느러미 셋: 고리 둘레에서 뒤·바깥으로 (120도씩 대칭, 천천히 돈다)
  for (let i = 0; i < 3; i++) {
    const r = u * (TAU / 3) + (i / 3) * TAU + Math.PI / 2;
    const g = sub(D, -0.08, Math.sin(r) * 0.4, Math.cos(r) * 0.4);
    g.quaternion.setFromAxisAngle(V(1, 0, 0), -r + Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.9));
    swordPlate(g, 0.36, 0.07, m);
  }
  // 뒤쪽 추진 빛 + 아래로 비추는 작은 빛
  put(D, new THREE.SphereGeometry(0.07, 8, 6), m.light, -0.16, 0, 0);
  put(D, new THREE.ConeGeometry(0.06, 0.16, 8).rotateZ(Math.PI / 2), m.soft, -0.24, 0, 0);
  return flatten(root);
}

/* ═════════════ 성문 수호기 ═════════════ */

function warden(ph: number): THREE.Group {
  const m = mats();
  const walking = ph >= 0 && ph < ATTACK_POSE;
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, sa = S ? 1 - S.rest : 0;
  const it = idlePhase(ph);
  const t = walking ? ph * TAU : it >= 0 ? it : 0.4;
  const root = new THREE.Group();
  const bob = walking ? 0.05 * Math.abs(Math.sin(t)) : 0.01 * Math.sin(t);
  const hipY = 0.82 + bob;
  // 다리 둘: 굵은 허벅지(도자기 판) · 금빛 무릎 · 정강이 · 넓은 발
  for (const s of [-1, 1]) {
    const off = s > 0 ? 0 : Math.PI;
    const sw = walking ? Math.sin(t + off) : 0;
    const hip = V(-0.12, hipY, s * 0.26);
    const foot = V(-0.12 + sw * 0.3, walking ? Math.max(0, Math.cos(t + off)) * 0.12 : 0, s * 0.3);
    const ankle = foot.clone().add(V(0, 0.12, 0));
    const knee = hip.clone().lerp(ankle, 0.5).add(V(0.13, 0.02, s * 0.02));
    rod(root, hip, knee, 0.12, 0.1, m.joint, m.joint, 10);
    rod(root, knee, ankle, 0.1, 0.08, m.joint, m.joint, 10);
    const th = put(root, new THREE.CylinderGeometry(0.14, 0.12, 0.3, 10), m.cer, 0, 0, 0);
    th.position.copy(hip.clone().lerp(knee, 0.5)); th.quaternion.setFromUnitVectors(V(0, 1, 0), knee.clone().sub(hip).normalize());
    const sh = put(root, new THREE.CylinderGeometry(0.1, 0.12, 0.3, 10), m.cer, 0, 0, 0);
    sh.position.copy(knee.clone().lerp(ankle, 0.5)).add(V(0.02, 0, 0)); sh.quaternion.setFromUnitVectors(V(0, 1, 0), ankle.clone().sub(knee).normalize());
    put(root, new THREE.OctahedronGeometry(0.08, 0).scale(1, 1.2, 0.9), m.gold, knee.x + 0.06, knee.y, knee.z);
    put(root, new THREE.BoxGeometry(0.36, 0.1, 0.22), m.cer2, foot.x + 0.04, foot.y + 0.05, foot.z);
    put(root, new THREE.BoxGeometry(0.06, 0.06, 0.22), m.gold, foot.x + 0.24, foot.y + 0.04, foot.z);
  }
  // 몸통: 방패 뒤의 다부진 도자기 몸 + 금빛 허리띠
  const body = sub(root, 0, hipY + 0.42 + bob * 0.5, 0, 0, 0, walking ? Math.sin(t * 2) * 0.03 : 0);
  put(body, new THREE.SphereGeometry(1, 14, 10).scale(0.34, 0.42, 0.4), m.cer, -0.12, 0, 0);
  put(body, new THREE.TorusGeometry(0.33, 0.03, 4, 18).rotateX(Math.PI / 2).scale(1, 1, 1.15), m.gold, -0.12, -0.28, 0);
  put(body, new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI * 0.5).scale(0.36, 0.18, 0.44), m.cer2, -0.14, 0.24, 0);
  // 머리: 방패 위로 조금 보이는 거울 투구 + 세로 금빛 틈, 머리 위 작은 톱니 관
  put(body, new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.17, 0.15), m.mirror, -0.04, 0.5, 0);
  put(body, new THREE.SphereGeometry(1, 12, 8, Math.PI * 1.32, Math.PI * 1.36, 0, Math.PI * 0.75).scale(0.165, 0.185, 0.165), m.cer, -0.05, 0.51, 0);
  put(body, new THREE.BoxGeometry(0.02, 0.17, 0.03), m.light, 0.11, 0.5, 0);
  const crown = sub(body, -0.06, 0.74, 0, -Math.PI / 2, 0, 0);
  gear(crown, 0.13, 0.014, 12, (walking ? ph : it >= 0 ? it / TAU : 0) * (TAU / 12), m.gold, m.gold);
  // 어깨: 큰 도자기 견갑 둘
  for (const s of [-1, 1]) {
    put(body, new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI * 0.5).scale(0.2, 0.13, 0.2), m.cer, -0.1, 0.24, s * 0.4, s * 0.35, 0, 0);
    put(body, new THREE.TorusGeometry(0.19, 0.012, 4, 16).rotateX(Math.PI / 2), m.gold, -0.1, 0.25, s * 0.42, s * 0.35, 0, 0);
  }
  // 성문 방패: 아치 꼭대기의 문 모양 판. 금빛 아치 테·양옆 기둥·밑단, 가운데 세로 빛 틈
  {
    const W = 1.0, Hs = 1.12, sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, Hs); sh.absarc(0, Hs, W / 2, 0, Math.PI, false); sh.lineTo(-W / 2, 0);
    const brace = S ? sa * (S.sw < 0 ? -0.05 : 0.12) : 0;   // 휘두를 때 방패를 앞으로 밀친다
    const G = sub(root, 0.36 + brace, 0.3 + bob, 0.04, 0, 0, walking ? -0.03 + Math.sin(t) * 0.02 : -0.03);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 });
    put(G, geo.rotateY(Math.PI / 2), m.cer, -0.045, 0, 0);
    put(G, new THREE.TorusGeometry(W / 2 - 0.05, 0.03, 4, 14, Math.PI).rotateY(Math.PI / 2), m.gold, 0.07, Hs, 0);
    for (const s of [-1, 1]) put(G, new THREE.BoxGeometry(0.04, Hs, 0.06), m.gold, 0.07, Hs / 2, s * (W / 2 - 0.05));
    put(G, new THREE.BoxGeometry(0.04, 0.06, W - 0.04), m.gold, 0.07, 0.04, 0);
    put(G, new THREE.TorusGeometry(W / 2 - 0.16, 0.016, 3, 12, Math.PI).rotateY(Math.PI / 2), m.gold, 0.07, Hs, 0);   // 안쪽 아치
    put(G, new THREE.BoxGeometry(0.03, 1.0, 0.045), m.light, 0.08, 0.86, 0);
    put(G, new THREE.BoxGeometry(0.02, 1.06, 0.11), m.soft, 0.07, 0.86, 0);
    put(G, new THREE.OctahedronGeometry(0.06, 0).scale(0.5, 1, 1), m.gold, 0.09, Hs + W / 2 - 0.1, 0);   // 아치 꼭대기 쐐기돌
    for (const y of [0.3, 0.65]) for (const s of [-1, 1]) put(G, new THREE.SphereGeometry(0.022, 6, 4), m.gold, 0.07, y, s * 0.28);   // 징
  }
  // 오른팔(방패 바깥 -z 쪽): 짧은 팔 + 금빛 날 달린 철퇴. 공격 땐 들었다가 앞으로 내려친다
  {
    const swing = S ? (S.sw < 0 ? -1 : S.sw) * sa : 0;
    const sh = V(-0.08, hipY + 0.62, -0.5);
    const hand = S
      ? V(0.1 + 0.3 * Math.max(0, swing), hipY + 0.55 + 0.35 * Math.max(0, -swing) - 0.15 * Math.max(0, swing), -0.6)
      : V(0.08 + (walking ? Math.sin(t) * 0.06 : 0), hipY + 0.28, -0.58);
    const el = sh.clone().lerp(hand, 0.5).add(V(-0.1, -0.06, -0.04));
    rod(root, sh, el, 0.08, 0.07, m.joint, m.joint, 8);
    rod(root, el, hand, 0.07, 0.065, m.cer2, m.joint, 8);
    put(root, new THREE.SphereGeometry(0.15, 10, 8), m.cer, sh.x, sh.y + 0.04, sh.z);
    const dir = S ? V(0.6 + Math.max(0, swing), 0.9 - 1.3 * Math.max(0, swing), 0).normalize() : V(0.5, 0.86, 0).normalize();
    const mace = new THREE.Group(); mace.position.copy(hand); mace.quaternion.setFromUnitVectors(V(0, 1, 0), dir); root.add(mace);
    put(mace, new THREE.CylinderGeometry(0.025, 0.03, 0.5, 8), m.joint, 0, 0.18, 0);
    put(mace, new THREE.SphereGeometry(0.09, 10, 8), m.gold, 0, 0.44, 0);
    for (let i = 0; i < 6; i++) put(mace, new THREE.BoxGeometry(0.03, 0.16, 0.08), m.gold, Math.cos((i / 6) * TAU) * 0.09, 0.44, Math.sin((i / 6) * TAU) * 0.09, 0, -(i / 6) * TAU, 0);
    put(mace, new THREE.SphereGeometry(0.04, 8, 6), m.light, 0, 0.55, 0);
  }
  return flatten(root);
}

/* ═════════════ 천상 포격기 ═════════════ */

function cannon(ph: number): THREE.Group {
  const m = mats();
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const S = atk >= 0 ? swingAt(atk) : null, sa = S ? 1 - S.rest : 0;
  const u = atk >= 0 ? 0.18 : loopOf(ph), a = u * TAU;
  // 쏘는 순간(sw 0.75~1) 포신을 더 세우고 뒤로 물러난다, 감는 단계(sw -1)에선 살짝 숙여 겨눈다
  const fire = S ? (S.sw < 0 ? -0.3 : Math.min(1, S.sw)) * sa : 0;
  const flash = S ? S.arc : 0;
  const root = new THREE.Group();
  const H = sub(root, -0.12 * Math.max(0, fire), 0.42 + Math.sin(a) * 0.04, 0, Math.sin(a) * 0.03, 0, 0);
  // 몸체: 매끈한 도자기 받침 몸 + 위 덮개 + 금테
  put(H, new THREE.SphereGeometry(1, 16, 10).scale(0.72, 0.3, 0.52), m.cer, 0, 0.2, 0);
  put(H, new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.5).scale(0.56, 0.2, 0.42), m.cer2, -0.06, 0.32, 0);
  put(H, new THREE.TorusGeometry(1, 0.025, 4, 24).rotateX(Math.PI / 2).scale(0.7, 1, 0.5), m.gold, 0, 0.2, 0);
  put(H, new THREE.BoxGeometry(0.03, 0.05, 0.28), m.light, 0.7, 0.2, 0);   // 앞 표시 빛
  // 아래: 뜨는 빛 원판 + 천천히 도는 톱니 고리(눕힘)
  put(H, new THREE.CircleGeometry(0.3, 16).rotateX(Math.PI / 2), m.light, 0, -0.08, 0);
  const under = sub(H, 0, -0.06, 0, Math.PI / 2, 0, 0);
  gear(under, 0.38, 0.018, 16, u * (TAU / 16) * 2, m.gold, m.gold);
  // 뒤쪽 작은 칼날판 안정 지느러미 둘
  for (const s of [-1, 1]) {
    const g = sub(H, -0.55, 0.26, s * 0.3);
    g.quaternion.setFromAxisAngle(V(0, 1, 0), s * 0.5).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.9)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * 0.4));
    swordPlate(g, 0.42, 0.09, m);
  }
  // 포신: 파이프 오르간처럼 세운 금빛 관 셋(가운데가 가장 길다). 밑동에 도자기 받침과 도는 톱니 고리
  const elev = 0.95 + 0.16 * Math.max(0, fire) - 0.06 * Math.max(0, -fire);   // 수평에서 든 각
  const B = sub(H, 0.05, 0.42, 0, 0, 0, -(Math.PI / 2 - elev));   // +y 가 포신 방향
  put(B, new THREE.CylinderGeometry(0.2, 0.24, 0.18, 14), m.cer, 0, 0.02, 0);
  put(B, new THREE.TorusGeometry(0.21, 0.016, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.1, 0);
  const halo = sub(B, 0, 0.24, 0, Math.PI / 2, 0, 0);
  gear(halo, 0.21, 0.014, 18, u * (TAU / 18) * 3, m.gold, m.gold);
  put(halo, new THREE.TorusGeometry(0.17, 0.006, 3, 24), m.light);
  const recoil = -0.1 * Math.max(0, fire);
  for (const [z, len, r] of [[0, 1.45, 0.075], [-0.12, 1.05, 0.05], [0.12, 1.05, 0.05], [-0.21, 0.72, 0.035], [0.21, 0.72, 0.035]] as const) {
    put(B, new THREE.CylinderGeometry(r, r * 1.1, len, 10), m.gold, 0, len / 2 + recoil, z);
    put(B, new THREE.CylinderGeometry(r * 1.3, r * 1.3, 0.04, 10), m.cer, 0, len * 0.3 + recoil, z);
    put(B, new THREE.CylinderGeometry(r * 1.25, r * 1.1, 0.07, 10), m.gold, 0, len + recoil, z);   // 관 끝 테
    put(B, new THREE.CircleGeometry(r * 0.8, 10).rotateX(-Math.PI / 2), m.light, 0, len + 0.04 + recoil, z);
  }
  // 오르간 관의 입(옆 틈) 빛
  put(B, new THREE.BoxGeometry(0.03, 0.08, 0.07), m.light, 0.07, 0.36 + recoil, 0);
  // 쏘는 순간: 포구 빛 (다른 자세에선 아주 작게 접어 둔다)
  put(B, new THREE.SphereGeometry(0.09, 10, 8).scale(tiny(flash), tiny(flash) * 1.8, tiny(flash)), m.light, 0, 1.58, 0);
  put(B, new THREE.TorusGeometry(0.18, 0.02, 4, 16).rotateX(Math.PI / 2).scale(tiny(flash), tiny(flash), tiny(flash)), m.soft, 0, 1.7, 0);
  return flatten(root);
}

/* ═════════════ 제단 운반선 ═════════════ */

function altar(ph: number): THREE.Group {
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const flick = 1 + 0.12 * Math.sin(a * 3) + 0.06 * Math.sin(a * 5 + 1);
  const root = new THREE.Group();
  const A = sub(root, 0, 2.0 + Math.sin(a) * 0.06, 0, Math.sin(a) * 0.03, 0, Math.sin(a * 2) * 0.015);
  // 선체: 넓은 팔각 제단 갑판 + 층진 아랫단 + 금테
  put(A, new THREE.CylinderGeometry(1, 0.9, 0.2, 8).scale(1.3, 1, 0.9), m.cer, 0, 0, 0, 0, Math.PI / 8, 0);
  put(A, new THREE.CylinderGeometry(0.86, 0.6, 0.26, 8).scale(1.3, 1, 0.9), m.cer2, 0, -0.22, 0, 0, Math.PI / 8, 0);
  put(A, new THREE.CylinderGeometry(0.5, 0.2, 0.22, 8).scale(1.2, 1, 0.9), m.cer, 0, -0.44, 0, 0, Math.PI / 8, 0);
  put(A, new THREE.TorusGeometry(1, 0.03, 4, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8).scale(1.3, 1, 0.9), m.gold, 0, 0.1, 0);
  put(A, new THREE.TorusGeometry(0.86, 0.022, 4, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8).scale(1.3, 1, 0.9), m.gold, 0, -0.12, 0);
  // 뱃머리: 앞을 가리키는 도자기 쐐기 + 세로 빛 틈
  put(A, new THREE.ConeGeometry(0.22, 0.5, 4).rotateZ(-Math.PI / 2).scale(1, 0.6, 1), m.cer, 1.38, -0.04, 0);
  put(A, new THREE.BoxGeometry(0.02, 0.14, 0.03), m.light, 1.42, 0.0, 0);
  // 갑판 위: 제단 계단 두 단 + 네 모서리 기둥(금빛 머리)
  put(A, new THREE.BoxGeometry(1.1, 0.1, 0.8), m.cer2, -0.05, 0.15, 0);
  put(A, new THREE.BoxGeometry(0.7, 0.1, 0.55), m.cer, -0.05, 0.25, 0);
  for (const [x, z] of [[0.5, 0.48], [0.5, -0.48], [-0.6, 0.48], [-0.6, -0.48]] as const) {
    put(A, new THREE.CylinderGeometry(0.06, 0.07, 0.42, 8), m.cer, x, 0.31, z);
    put(A, new THREE.CylinderGeometry(0.085, 0.07, 0.05, 8), m.gold, x, 0.54, z);
    put(A, new THREE.SphereGeometry(0.04, 8, 6), m.light, x, 0.6, z);
  }
  // 가운데 금빛 화로 + 빛 불꽃(겹친 세 줄기, 깜빡인다) + 둘레를 도는 톱니 고리(눕힘)
  put(A, new THREE.CylinderGeometry(0.05, 0.1, 0.18, 10), m.gold, -0.05, 0.38, 0);
  put(A, new THREE.SphereGeometry(0.26, 14, 6, 0, TAU, Math.PI / 2, Math.PI / 2), m.gold, -0.05, 0.62, 0);
  put(A, new THREE.TorusGeometry(0.26, 0.02, 4, 18).rotateX(Math.PI / 2), m.gold, -0.05, 0.62, 0);
  put(A, new THREE.ConeGeometry(0.16, 0.6 * flick, 10), m.light, -0.05, 0.62 + 0.3 * flick, 0);
  for (let i = 0; i < 3; i++) {
    const r = (i / 3) * TAU + a;
    put(A, new THREE.ConeGeometry(0.07, 0.36 * (1 + 0.15 * Math.sin(a * 2 + i * 2)), 6), m.soft, -0.05 + Math.cos(r) * 0.1, 0.78, Math.sin(r) * 0.1);
  }
  const ring = sub(A, -0.05, 0.75, 0, Math.PI / 2, 0, 0);
  gear(ring, 0.4, 0.016, 20, u * (TAU / 20) * 2, m.gold, m.gold);
  // 양옆 날개: 칼날판 네 장씩, 뒤로 부채꼴 (넓은 면이 위를 본다)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const g = sub(A, 0.2 - i * 0.3, 0.02 + Math.sin(a + i) * 0.015, s * 1.0);
    const sweep = 0.25 + i * 0.32;   // 옆에서 뒤로 젖힌 각
    // 칼날(+y)을 옆(±z)으로 눕혀 넓은 면이 위를 보게 → 뒤로 젖힌다 (끝이 살짝 들린다)
    g.quaternion.setFromAxisAngle(V(0, 1, 0), -s * sweep).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * (Math.PI / 2 - 0.26)));
    swordPlate(g, 0.95 - i * 0.12, 0.13, m);
  }
  // 아래: 늘어진 금빛 사슬 넷 + 끝의 향로(빛나는 공을 감싼 금 고리). 천천히 흔들린다
  for (const [x, z, k] of [[0.6, 0.35, 0], [0.6, -0.35, 1], [-0.65, 0.35, 2], [-0.65, -0.35, 3]] as const) {
    const C = sub(A, x, -0.32, z, Math.sin(a + k) * 0.1, 0, Math.cos(a + k * 1.3) * 0.1);
    for (let i = 0; i < 6; i++) put(C, new THREE.TorusGeometry(0.035, 0.01, 4, 8), m.gold, 0, -0.06 - i * 0.065, 0, 0, i % 2 ? Math.PI / 2 : 0, 0);
    put(C, new THREE.SphereGeometry(0.08, 10, 8), m.light, 0, -0.5, 0);
    put(C, new THREE.TorusGeometry(0.1, 0.014, 4, 12), m.gold, 0, -0.5, 0, 0, 0.6, 0);
    put(C, new THREE.TorusGeometry(0.1, 0.014, 4, 12), m.gold, 0, -0.5, 0, 0, -0.6, 0);
    put(C, new THREE.ConeGeometry(0.06, 0.09, 6), m.gold, 0, -0.41, 0);
  }
  // 바닥의 뜨는 빛 원판
  put(A, new THREE.CircleGeometry(0.22, 12).rotateX(Math.PI / 2), m.light, 0, -0.56, 0);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  exm_hero: hero,
  exm_drone: drone,
  exm_warden: warden,
  exm_cannon: cannon,
  exm_altar: altar,
};

/** 5.15 같은 천인 병력(아우레아)이 같은 도자기·금테 재질과 부품 손질을 쓰도록 내준다 */
export const CELESTIAL_KIT = { mats, put, sub, rod, flatten, gear, swordPlate, glow, std, loopOf, V, TAU };
