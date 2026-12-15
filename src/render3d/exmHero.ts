/**
 * 5.8 엑스마키나(영웅) 모델 다시 짓기: 시안 A(docs/concepts/exmachina_A.webp)를 따른다.
 * - 키 약 2.85(머리끝), 8등신: 긴 다리 · 가는 허리 · 넓지만 두껍지 않은 어깨 · 작은 머리
 * - 흰 도자기 장갑판에 가는 금테, 마디진 팔다리, 가슴 한가운데 푸른 흰빛 핵
 * - 얼굴 없는 투구: 매끈한 검은 면갑에 세로 빛 틈 하나, 위로 솟은 볏, 머리 뒤의 가는 빛 고리(금테)
 * - 칼날 깃털 여러 장으로 된 큰 날개: 위로 높이, 옆으로 넓게. 푸른 흰빛으로 빛나고 깃 사이에 번개가 튄다
 * - 몸보다 긴 두 갈래 창을 오른손에
 *
 * 몸은 사람형 마네킹을 쓰지 않고 관절 각도 + 손발 목표 위치(IK)로 직접 세운다:
 * 자세(Pose)는 숫자 묶음이라 두 자세를 섞기 쉽고, 어느 자세든 부품 수·점 개수가 같아 화면의 자세 섞기(모프)가 된다.
 * 좌표: 몸 공간은 위 +y, 앞 +z, 왼쪽 +x (마지막에 앞이 +x 가 되게 돌린다). 땅은 y = 0.
 */
import * as THREE from 'three';
import { ATTACK_POSE, ATTACK_STEPS, DIVE_POSE, DIVE_STEPS, IDLE_POSE } from './frontierModels';
import { exmDecode } from './exmAnim';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tiny = (k: number) => Math.max(0.001, k);

/* ───────────── 재질 ───────────── */
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));
const glow = (hex: number, k: number, side: THREE.Side = THREE.FrontSide) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4, side }));
function heroMats() {
  return {
    cer: std({ color: 0xf4f2ee, roughness: 0.34, metalness: 0.05, emissive: 0xfff6e6, emissiveIntensity: 0.16 }),   // 흰 도자기 (5.8.1 반사를 줄이고 스스로 은은히 빛나 어두운 전장에서도 희게)
    cer2: std({ color: 0xdadde4, roughness: 0.36, metalness: 0.08, emissive: 0xe8eef8, emissiveIntensity: 0.1 }),  // 그늘진 판 (살짝 차가운 흰색)
    gold: std({ color: 0xe8c271, roughness: 0.3, metalness: 0.6, emissive: 0x6a4a12, emissiveIntensity: 0.35 }),         // 가는 금테
    suit: std({ color: 0x454b5a, roughness: 0.55, metalness: 0.2 }),          // 판 사이 검은 속옷
    visor: std({ color: 0x141821, roughness: 0.08, metalness: 0.92 }),        // 매끈한 검은 면갑
    steel: std({ color: 0xf0f3f8, roughness: 0.28, metalness: 0.2, emissive: 0xdfe8f6, emissiveIntensity: 0.12 }),         // 창자루·창날
    feather: std({ color: 0xeef2f8, roughness: 0.28, metalness: 0.25, emissive: 0x6f94cc, emissiveIntensity: 0.45, side: THREE.DoubleSide }),   // 은빛 칼날 깃
    light: glow(0xcfe4ff, 3),                                                  // 핵·면갑 틈·창끝
    soft: glow(0x9fc8ff, 1.8),                                                 // 은은한 푸른 빛
    wglow: glow(0x6fa6ff, 0.75, THREE.DoubleSide),                              // 깃털 둘레 푸른 빛
    wcore: glow(0xcfe4ff, 2.6, THREE.DoubleSide),                              // 깃털 심
    bolt: glow(0xb8d8ff, 3.4, THREE.DoubleSide),                               // 번개
  };
}

/* ───────────── 자세 ───────────── */
type V3 = [number, number, number];
export interface Pose {
  /** 골반 위치(서 있는 높이에서 더할 값) · 골반·허리·가슴·머리 회전 (x 숙임 · y 왼쪽으로 돌기 · z 오른쪽으로 기울기) */
  hip: V3; hipR: V3; waist: V3; chest: V3; head: V3;
  /** 발목 목표(몸 공간) · 발끝 숙임(+ 발끝이 아래로) */
  footL: V3; footR: V3; toeL: number; toeR: number;
  /** 손 목표(가슴 공간: 가슴 회전을 따라간다) · 팔꿈치가 향할 쪽 */
  handL: V3; handR: V3; poleL: V3; poleR: V3;
  /** 창 방향(몸 공간) · 오른손이 쥔 자리(창 끝에서 거리) · 왼손이 창을 쥘 자리 · 왼손이 창에 얼마나 붙었나(0~1) */
  spear: V3; grip: number; lGrip: number; lOn: number;
  /** 날개: 펼침(0 접힘~1) · 들어올림 · 뒤로 젖힘(음수면 앞으로 감쌈) · 날개 면을 뒤로 눕힘 */
  wing: [number, number, number, number];
  /** 빛: 창끝 · 찌르기 빛줄기 · 휘두른 궤적 · 발밑 빛 고리 · 왼손 계시의 눈 · 머리 뒤 고리 크기 · 가슴 핵 */
  fx: { tip: number; lance: number; trail: number; ring: number; eye: number; halo: number; core: number };
  /** 궤적이 시작한 창끝 방향(몸 공간) */
  trailFrom: V3;
  /** 고리 빛이 도는 위상 (0~2π 한 바퀴) */
  spin: number;
  /** 1 이면 가장 낮은 발(또는 무릎)을 땅에 붙인다 · 0 이면 떠 있는 자세 그대로 */
  ground: number;
}

function mix<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number') return (a + ((b as unknown as number) - a) * k) as unknown as T;
  if (Array.isArray(a)) return a.map((x, i) => mix(x, (b as unknown as unknown[])[i], k)) as unknown as T;
  const o: Record<string, unknown> = {};
  for (const key of Object.keys(a as object)) o[key] = mix((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], k);
  return o as T;
}

const STAND: Pose = {
  hip: [0, 0, 0], hipR: [0, 0.08, 0], waist: [0.02, -0.04, 0], chest: [-0.05, 0, 0], head: [0.04, 0.04, 0],
  footL: [0.17, 0.09, 0.07], footR: [-0.15, 0.09, -0.05], toeL: 0, toeR: 0,
  handL: [0.33, -0.56, 0.05], handR: [-0.36, -0.5, 0.15], poleL: [0.4, 0, -1], poleR: [-0.4, 0, -1],
  spear: [0.03, -1, -0.03], grip: 1.92, lGrip: 2.3, lOn: 0,
  wing: [1, 0, 0.45, 0.12],
  fx: { tip: 0.2, lance: 0, trail: 0, ring: 0, eye: 0, halo: 1, core: 1 },
  trailFrom: [0, 1, 0], spin: 0, ground: 1,
};
/** STAND 에서 몇 가지만 바꾼 자세 (fx 는 항목별로 합친다) */
function P(o: Partial<Omit<Pose, 'fx'>> & { fx?: Partial<Pose['fx']> }, base: Pose = STAND): Pose {
  return { ...base, ...o, fx: { ...base.fx, ...(o.fx ?? {}) } } as Pose;
}

/* 평타 1: 창 찌르기 (두 손으로 뒤로 당겼다가 앞으로 곧게) */
const THRUST: Pose[] = (() => {
  const a = P({
    hip: [0, -0.08, -0.06], hipR: [0.05, -0.35, 0], waist: [0.05, -0.15, 0], chest: [0, -0.25, 0], head: [0, 0.6, 0],
    footL: [0.2, 0.09, 0.42], footR: [-0.2, 0.09, -0.4], toeR: 0.25,
    handR: [-0.28, -0.12, -0.22], poleR: [-1, -0.3, -0.3], handL: [0.1, -0.1, 0.3], poleL: [1, -0.5, -0.2],
    spear: [0.15, 0.12, 1], grip: 1.36, lGrip: 1.86, lOn: 1, wing: [0.9, -0.05, 0.55, 0.2], fx: { tip: 0.4 },
  });
  const b = P({
    ...a, hip: [0, -0.1, 0.05], hipR: [0.08, -0.1, 0], waist: [0.08, -0.05, 0], chest: [0.05, 0.05, 0], head: [0, 0.1, 0], toeR: 0.4,
    handR: [-0.18, -0.02, 0.22], spear: [0.03, 0.05, 1], lGrip: 1.9, wing: [0.9, 0, 0.7, 0.2], fx: { tip: 0.8, lance: 0.4 },
  });
  const c = P({
    ...b, hip: [0, -0.15, 0.16], hipR: [0.15, 0.2, 0], waist: [0.1, 0.1, 0], chest: [0.1, 0.22, 0], head: [-0.05, -0.32, 0],
    footL: [0.2, 0.09, 0.52], footR: [-0.2, 0.09, -0.38], toeR: 0.5,
    handR: [-0.12, 0.06, 0.68], handL: [0.3, -0.05, 0.2], spear: [0, -0.06, 1], lOn: 0.55,
    wing: [1, 0.1, 0.85, 0.25], fx: { tip: 1.3, lance: 1 },
  });
  const d = P({ ...c, fx: { tip: 0.9, lance: 0.45 } });
  return [a, b, c, d, mix(d, STAND, 0.5), mix(d, STAND, 0.85)];
})();

/* 평타 2: 가로 베기 (오른쪽 뒤에서 왼쪽 앞으로 크게 휘두른다) */
const SWEEP: Pose[] = (() => {
  const a = P({
    hip: [0, -0.12, 0], hipR: [0, -0.45, 0], waist: [0.05, -0.2, 0.05], chest: [0, -0.35, 0.05], head: [0, 0.7, 0],
    footL: [0.26, 0.09, 0.25], footR: [-0.26, 0.09, -0.2],
    handR: [-0.42, 0.0, 0.12], poleR: [-0.6, -1, -0.2], handL: [0.0, -0.05, 0.3], poleL: [1, -0.5, 0],
    spear: [-0.95, 0.2, -0.1], grip: 1.36, lGrip: 0.9, lOn: 1, wing: [1, 0.05, 0.45, 0.1], fx: { tip: 0.5 },
  });
  const b = P({
    ...a, hipR: [0, -0.15, 0], chest: [0.05, -0.1, 0], head: [0, 0.25, 0], handR: [-0.3, 0, 0.38],
    spear: [-0.55, 0.05, 0.85], trailFrom: [-0.95, 0.2, -0.1], fx: { tip: 0.9, trail: 0.7 },
  });
  const c = P({
    ...b, hipR: [0.05, 0.25, 0], waist: [0.08, 0.1, 0], chest: [0.08, 0.25, -0.05], head: [0, -0.45, 0],
    handR: [-0.05, 0, 0.52], spear: [0.45, -0.05, 0.9], lOn: 0.6, wing: [1, 0.1, 0.6, 0.15], fx: { tip: 1.2, trail: 1 },
  });
  const d = P({
    ...c, hipR: [0.05, 0.45, 0], chest: [0.05, 0.4, -0.08], head: [0, -0.7, 0], handR: [0.12, 0, 0.42], handL: [0.5, -0.1, -0.2],
    spear: [0.95, -0.1, 0.25], lOn: 0, trailFrom: [-0.6, 0.1, 0.8], wing: [1, 0.1, 0.75, 0.15], fx: { tip: 0.8, trail: 0.7 },
  });
  return [a, b, c, d, mix(P({ ...d, fx: { trail: 0 } }), STAND, 0.5), mix(P({ ...d, fx: { trail: 0 } }), STAND, 0.85)];
})();

/* 평타 3: 머리 위로 들어 내려찍기 */
const SLAM: Pose[] = (() => {
  const a = P({
    hip: [0, -0.04, -0.05], hipR: [-0.05, 0, 0], waist: [-0.08, 0, 0], chest: [-0.22, 0, 0], head: [-0.2, 0, 0],
    footL: [0.18, 0.09, 0.32], footR: [-0.18, 0.09, -0.3], toeR: 0.3,
    handR: [-0.12, 0.78, 0.0], poleR: [-1, 0.2, 0], handL: [0.15, 0.7, -0.1], poleL: [1, 0.2, 0],
    spear: [0, 0.75, -0.65], grip: 1.36, lGrip: 1.76, lOn: 1, wing: [1, 0.3, 0.2, 0], fx: { tip: 0.6 },
  });
  const b = P({ ...a, chest: [-0.15, 0, 0], head: [-0.1, 0, 0], handR: [-0.08, 0.85, 0.15], spear: [0, 1, 0.25], trailFrom: [0, 0.75, -0.65], fx: { tip: 0.9, trail: 0.5 } });
  const c = P({
    ...b, hip: [0, -0.25, 0.12], hipR: [0.25, 0, 0], waist: [0.2, 0, 0], chest: [0.25, 0, 0], head: [0.1, 0, 0],
    footL: [0.18, 0.09, 0.45], footR: [-0.18, 0.09, -0.38], toeR: 0.6, handR: [-0.06, -0.05, 0.55], poleR: [-1, -0.3, -0.2], poleL: [1, -0.3, -0.2],
    spear: [0, -0.55, 1], lGrip: 1.71, trailFrom: [0, 1, 0.25], wing: [1, 0.45, 0.35, 0.2], fx: { tip: 1.3, trail: 1, ring: 0.8 },
  });
  const d = P({ ...c, fx: { tip: 0.9, trail: 0.4, ring: 1.15 } });
  return [a, b, c, d, mix(P({ ...d, fx: { trail: 0, ring: 1.3 } }), STAND, 0.5), mix(P({ ...d, fx: { trail: 0, ring: 0 } }), STAND, 0.85)];
})();

/* 판결: 창을 하늘 높이 들었다가 앞 땅에 내리꽂는다 */
const VERDICT: Pose[] = (() => {
  const a = P({
    hip: [0, 0.02, 0], hipR: [0, -0.1, 0], waist: [-0.04, 0, 0], chest: [-0.12, -0.1, 0.05], head: [-0.3, 0.1, 0],
    footL: [0.18, 0.09, 0.12], footR: [-0.16, 0.09, -0.1],
    handR: [-0.2, 0.9, 0.12], poleR: [-1, 0, 0], handL: [0.6, 0.05, 0.3], poleL: [1, -0.5, -0.5],
    spear: [0, 1, 0.04], grip: 1.0, wing: [1, 0.4, 0.15, 0], fx: { tip: 1, halo: 1.2 },
  });
  const b = P({
    ...a, hip: [0, 0.04, -0.03], chest: [-0.22, -0.05, 0.05], head: [-0.4, 0, 0], toeL: 0.2, toeR: 0.25,
    handR: [-0.18, 0.95, 0.04], spear: [0, 1, -0.12], wing: [1, 0.5, 0.1, -0.05], fx: { tip: 1.7, halo: 1.35 },
  });
  const c = P({
    ...b, hip: [0, -0.3, 0.15], hipR: [0.3, 0.1, 0], waist: [0.2, 0, 0], chest: [0.3, 0.05, 0], head: [0.15, 0, 0],
    footL: [0.2, 0.09, 0.5], footR: [-0.2, 0.09, -0.45], toeL: 0, toeR: 0.9,
    handR: [-0.08, -0.05, 0.5], poleR: [-1, -0.3, 0], handL: [0.15, 0, 0.4], poleL: [1, -0.3, 0],
    spear: [0, -0.8, 0.6], grip: 1.5, lGrip: 1.85, lOn: 1, trailFrom: [0, 1, -0.12],
    wing: [1, 0.35, 0.6, 0.2], fx: { tip: 1.4, trail: 0.8, ring: 1, halo: 1.2 },
  });
  return [a, b, c, mix(P({ ...c, fx: { trail: 0, ring: 1.4 } }), STAND, 0.35)];
})();

/* 성역: 무릎 꿇고 창을 앞 땅에 세워 박는다. 날개는 앞으로 감싼다 */
const SANCTUM: Pose[] = (() => {
  const a = P({
    hip: [0, -0.05, 0], chest: [-0.05, 0, 0], head: [-0.1, 0, 0], handR: [-0.15, 0.05, 0.35], handL: [0.15, 0.1, 0.35],
    spear: [0, 1, 0.05], grip: 1.36, lGrip: 1.72, lOn: 0.5, wing: [0.9, 0.15, 0, 0], fx: { tip: 0.6, core: 1.2 },
  });
  const b = P({
    hip: [0, -0.62, 0.05], hipR: [0.08, 0, 0], waist: [0.1, 0, 0], chest: [0.05, 0, 0], head: [0.4, 0, 0],
    footL: [0.16, 0.09, 0.42], footR: [-0.14, 0.1, -0.62], toeL: 0, toeR: 1.3,
    handR: [-0.02, 0.02, 0.36], poleR: [-1, -0.5, 0], handL: [0.02, 0.2, 0.36], poleL: [1, -0.5, 0],
    spear: [0, 1, 0.03], grip: 1.36, lGrip: 1.62, lOn: 1, wing: [0.85, 0.1, -0.75, 0], fx: { tip: 0.8, ring: 1, core: 1.4 },
  });
  const c = P({ ...b, head: [0.45, 0, 0], wing: [0.9, 0.12, -0.9, 0], fx: { tip: 1, ring: 1.25, core: 1.5, halo: 1.15 } });
  return [a, b, c, mix(P({ ...c, fx: { ring: 1.3 } }), STAND, 0.6)];
})();

/* 계시의 눈: 왼손을 들어 앞을 가리킨다 (손끝에 빛나는 눈) */
const EYE: Pose[] = (() => {
  const a = P({ handL: [0.35, 0.1, 0.3], poleL: [1, -0.3, -0.3], chest: [-0.03, 0.1, 0], head: [-0.05, -0.05, 0], fx: { eye: 0.3 } });
  const b = P({
    hipR: [0, 0.1, 0], chest: [-0.04, 0.25, 0], head: [-0.08, -0.3, 0], footL: [0.18, 0.09, 0.25],
    handL: [0.15, 0.32, 0.93], poleL: [1, -0.6, 0], wing: [1, 0.15, 0.2, 0.1], fx: { eye: 1, core: 1.2 },
  });
  const c = P({ ...b, handL: [0.15, 0.37, 0.93], wing: [1, 0.2, 0.18, 0.1], fx: { eye: 1.35, core: 1.3 } });
  return [a, b, c, mix(c, STAND, 0.5)];
})();

/* 제네시스: 떠올라 두 팔과 날개를 크게 펼친다 (천천히 출렁이는 고리) */
function hover(i: number): Pose {
  const th = (i / 4) * TAU, sn = Math.sin(th);
  return P({
    hip: [0, 0.18 + 0.03 * sn, 0], hipR: [-0.05, 0, 0.02 * Math.cos(th)], waist: [-0.04, 0, 0], chest: [-0.14 - 0.02 * sn, 0, 0], head: [-0.28 + 0.03 * sn, 0, 0],
    footL: [0.07, 0.24, -0.06], footR: [-0.07, 0.2, -0.02], toeL: 0.9, toeR: 0.95,
    handL: [1.18, 0.33 + 0.04 * sn, 0.1], handR: [-1.18, 0.33 + 0.04 * sn, 0.1], poleL: [0, -1, -0.3], poleR: [0, -1, -0.3],
    spear: [-0.2, 1, 0.08], grip: 1.36, wing: [1, 0.42 + 0.06 * sn, 0.05, -0.05], spin: th,
    fx: { halo: 1.55, core: 1.6, tip: 0.8 }, ground: 0,
  });
}

/* 강림: 솟구침 · 내리꽂기 · 무릎 꿇고 착지 · 일어서기 */
const DIVE: Pose[] = (() => {
  const rise = P({
    hip: [0, 0.1, 0], chest: [-0.15, 0, 0], head: [-0.3, 0, 0],
    footL: [0.07, 0.14, -0.08], footR: [-0.07, 0.14, -0.08], toeL: 0.8, toeR: 0.8,
    handR: [-0.38, -0.42, 0.08], handL: [0.42, -0.4, 0], spear: [0, 1, 0.02], grip: 1.36,
    wing: [1, 0.35, 0.15, 0], fx: { halo: 1.2, core: 1.3 }, ground: 0,
  });
  const fall = P({
    hip: [0, 0.05, 0], hipR: [0.2, 0, 0], chest: [0.15, 0, 0], head: [0.3, 0, 0],
    footL: [0.1, 0.45, -0.2], footR: [-0.08, 0.15, -0.15], toeL: 0.6, toeR: 0.7,
    handR: [-0.05, -0.35, 0.3], poleR: [-1, 0, -0.3], handL: [0.1, -0.2, 0.28], poleL: [1, 0, -0.3],
    spear: [0, -1, 0.12], grip: 2.4, lGrip: 2.05, lOn: 1, wing: [0.7, 0.75, 0.95, 0.3], fx: { tip: 1.1, core: 1.3 }, ground: 0,
  });
  const land = P({
    hip: [0, -0.6, 0.08], hipR: [0.25, 0, 0], waist: [0.15, 0, 0], chest: [0.2, 0, 0], head: [0.2, 0, 0],
    footL: [0.18, 0.09, 0.42], footR: [-0.15, 0.1, -0.6], toeL: 0, toeR: 1.3,
    handR: [-0.1, -0.55, 0.4], poleR: [-1, 0, -0.2], handL: [0.4, -0.3, 0.1], poleL: [1, -0.3, -0.3],
    spear: [0, -1, 0.15], grip: 2.8, lGrip: 2.4, lOn: 0, wing: [1, 0.55, 0.35, 0.2], fx: { tip: 1.3, ring: 1.3, core: 1.4 },
  });
  return [rise, fall, land, mix(P({ ...land, fx: { ring: 0.6 } }), STAND, 0.55)];
})();

/** 숨쉬기 (θ 0~2π 한 바퀴): 가슴이 오르내리고 날개가 천천히 들렸다 내려앉는다 */
function idle(th: number): Pose {
  const s = Math.sin(th), c = Math.cos(th);
  return P({
    hip: [0, 0.006 * s, 0], chest: [-0.05 - 0.025 * s, 0.015 * Math.sin(th + 1), 0], head: [0.04 + 0.02 * Math.sin(th + 0.8), 0.04 + 0.05 * Math.sin(th * 1 - 0.5), 0],
    handL: [0.33 + 0.01 * s, -0.56 + 0.012 * s, 0.05], handR: [-0.36, -0.5 + 0.01 * s, 0.15],
    wing: [1 - 0.04 * c, 0.07 * s, 0.45 + 0.05 * s, 0.12], spin: th, fx: { core: 1 + 0.15 * s, tip: 0.2 + 0.08 * s },
  });
}

/** 걸음 한 주기 동안 몸이 나아가는 거리 (모델 단위). knightModel 의 KNIGHT_STRIDE 와 같아야 발이 미끄러지지 않는다 */
export const EXM_WALK_STRIDE = 1.7;
/** 발바닥 가장 낮은 점(발목 기준)의 높이 — 발끝 숙임 toe 일 때 */
function soleLow(toe: number): number {
  const c = Math.cos(toe), s = Math.sin(toe);
  return Math.min(-0.09 * c - -0.075 * s, -0.085 * c - 0.25 * s);
}
/** 걷기 (p 0~1 한 주기): 디딘 발은 땅을 곧게 뒤로 밀고(56%), 든 발은 둥글게 앞으로 */
function walk(p: number): Pose {
  const S = EXM_WALK_STRIDE, st = 0.56;
  const leg = (q: number): { z: number; y: number; toe: number } => {
    q = ((q % 1) + 1) % 1;
    let z: number, toe: number, lift = 0;
    if (q < st) {
      z = S * (st / 2 - q);
      toe = q < 0.1 ? -0.22 * (1 - q / 0.1) : q > st - 0.14 ? 0.55 * ((q - (st - 0.14)) / 0.14) : 0;
    } else {
      const k = (q - st) / (1 - st), e = k * k * (3 - 2 * k);
      z = S * (-st / 2 + st * e);
      lift = 0.17 * Math.sin(Math.PI * Math.min(1, k * 1.1));
      toe = k < 0.5 ? 0.55 * (1 - k * 2) ** 2 + 0.1 * Math.sin(k * Math.PI * 2) : -0.22 * ((k - 0.5) / 0.5) ** 2;
    }
    return { z, y: -soleLow(toe) + lift, toe };
  };
  const L = leg(p), R = leg(p + 0.5);
  const a = L.z / (S * st / 2);            // 왼발이 앞이면 +1
  const th = p * TAU;
  return P({
    hip: [0.012 * Math.sin(th), -0.045 + 0.028 * Math.cos(2 * TAU * (p - 0.28)), 0.02],
    hipR: [0.05, -0.16 * a, 0.035 * Math.sin(th)],
    waist: [0.04, 0.06 * a, -0.02 * Math.sin(th)], chest: [-0.02, 0.14 * a, 0], head: [0.03 + 0.015 * Math.cos(2 * th), -0.05 * a, 0],
    footL: [0.14, L.y, L.z], footR: [-0.14, R.y, R.z], toeL: L.toe, toeR: R.toe,
    handL: [0.31, -0.56 + 0.04 * Math.abs(a), 0.06 - 0.3 * a], handR: [-0.35, -0.47, 0.17 + 0.08 * a],
    spear: [-0.04, -1, -0.32 - 0.08 * a], grip: 2.05,
    wing: [0.78, -0.04 + 0.05 * Math.cos(2 * th), 0.5, 0.2], spin: th, fx: { tip: 0.2 },
  });
}

/** 자세 번호 ph → 자세 */
export function heroPose(ph: number): Pose {
  const x = exmDecode(ph);
  if (x) {
    const list = { sweep: SWEEP, slam: SLAM, verdict: VERDICT, sanctum: SANCTUM, eye: EYE } as const;
    return x.clip === 'hover' ? hover(x.step) : list[x.clip][Math.min(list[x.clip].length - 1, x.step)];
  }
  if (ph >= DIVE_POSE) return DIVE[Math.min(3, Math.max(0, Math.round((ph - DIVE_POSE) * DIVE_STEPS)))];
  if (ph >= IDLE_POSE) return idle((ph - IDLE_POSE) * TAU);
  if (ph >= ATTACK_POSE) return THRUST[Math.min(5, Math.max(0, Math.round((ph - ATTACK_POSE) * ATTACK_STEPS)))];
  if (ph >= 0) return walk(ph);
  return STAND;
}

/* ───────────── 몸 치수 (모델 단위) ───────────── */
const PELVIS_Y = 1.48;               // 서 있을 때 골반 높이
const HIP: V3 = [0.115, -0.05, 0];   // 골반에서 엉덩이 관절
const THIGH = 0.69, SHIN = 0.67;     // 허벅지 · 정강이 (발목 높이 0.09)
const WAIST_UP = 0.12, CHEST_UP = 0.3, NECK_UP = 0.52;
const SHOULDER: V3 = [0.27, 0.4, -0.01];
const UPPER = 0.5, FORE = 0.53;      // 위팔 · 팔뚝(쥔 손 가운데까지)
const SPEAR_LEN = 3.3;

/* ───────────── 계산 도구 ───────────── */
const qE = (e: V3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[1], e[2], 'YXZ'));
const mT = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const mR = (e: V3) => new THREE.Matrix4().makeRotationFromQuaternion(qE(e));
/** 두 마디 IK: 뿌리 S 에서 목표 T 로, 가운데 관절은 pole 쪽으로 굽는다 */
function ik(S: THREE.Vector3, T: THREE.Vector3, a: number, b: number, pole: THREE.Vector3): { J: THREE.Vector3; E: THREE.Vector3 } {
  const d = T.clone().sub(S);
  let L = d.length();
  const dir = L > 1e-6 ? d.clone().divideScalar(L) : V(0, -1, 0);
  L = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, L));
  const E = S.clone().addScaledVector(dir, L);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  const pp = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1).addScaledVector(dir, -dir.z);
  pp.normalize();
  return { J: S.clone().addScaledVector(dir, x).addScaledVector(pp, h), E };
}
/** A 에서 B 로 가는 마디의 좌표계: 원점 A, +y 가 B 쪽, +z 가 front 쪽 */
function segM(A: THREE.Vector3, B: THREE.Vector3, front: THREE.Vector3): THREE.Matrix4 {
  const Y = B.clone().sub(A).normalize();
  const Z = front.clone().addScaledVector(Y, -front.dot(Y));
  if (Z.lengthSq() < 1e-8) Z.set(0, 0, 1).addScaledVector(Y, -Y.z);
  Z.normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(A);
}
/** 방향 Y 를 축으로, 옆(X)은 ref 에 가깝게 */
function axisM(O: THREE.Vector3, Y: THREE.Vector3, ref: THREE.Vector3): THREE.Matrix4 {
  Y = Y.clone().normalize();
  const X = ref.clone().addScaledVector(Y, -ref.dot(Y));
  if (X.lengthSq() < 1e-6) X.set(0, 1, 0).addScaledVector(Y, -Y.y);
  X.normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O);
}
const pt = (M: THREE.Matrix4, x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M);

/** 납작한 판 모양 (xy 평면 다각형을 두께 d 로, 가운데가 z=0) */
function slab(pts: Array<[number, number]>, d: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}
/** 얇은 면 (양면 재질용) */
function sheet(pts: Array<[number, number]>): THREE.BufferGeometry {
  return new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
}
/** 칼날 깃 모양: +y 로 길이 L, 폭 w */
const featherPts = (w: number, L: number): Array<[number, number]> =>
  [[0, 0], [w * 0.5, L * 0.16], [w * 0.42, L * 0.72], [0, L], [-w * 0.3, L * 0.76], [-w * 0.45, L * 0.2]];

/* ───────────── 짓기 ───────────── */

export function heroBody(ph: number): THREE.Group {
  const m = heroMats();
  const Q = heroPose(ph);
  const root = new THREE.Group(), b = new THREE.Group();
  root.add(b);
  b.rotation.y = Math.PI / 2;     // 몸 공간 앞(+z) → 모델 앞(+x)
  /** 좌표계 M 안의 자리(geo 는 이미 자리를 잡은 모양)에 붙인다 */
  const add = (M: THREE.Matrix4, geo: THREE.BufferGeometry, mat: THREE.Material) => { const o = new THREE.Mesh(geo, mat); o.applyMatrix4(M); b.add(o); return o; };
  /** 흰 판 + 뒤에 조금 큰 금테 판 (테두리만 금빛으로 보인다) */
  const plate = (M: THREE.Matrix4, pts: Array<[number, number]>, d: number, local: THREE.Matrix4, rim = 1.13, mat: THREE.Material = m.cer) => {
    let cx = 0, cy = 0; for (const [x, y] of pts) { cx += x; cy += y; } cx /= pts.length; cy /= pts.length;
    add(M, slab(pts, d).applyMatrix4(local), mat);
    add(M, slab(pts.map(([x, y]) => [cx + (x - cx) * rim, cy + (y - cy) * rim] as [number, number]), d * 0.6).translate(0, 0, -d * 0.45).applyMatrix4(local), m.gold);
  };
  const L = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), qE([rx, ry, rz]), V(1, 1, 1));

  // ── 뼈대: 골반 → 허리 → 가슴 → 머리 ──
  const Mp = mT(Q.hip[0], PELVIS_Y + Q.hip[1], Q.hip[2]).multiply(mR(Q.hipR));
  const Mw = Mp.clone().multiply(mT(0, WAIST_UP, 0)).multiply(mR(Q.waist));
  const Mc = Mw.clone().multiply(mT(0, CHEST_UP, 0)).multiply(mR(Q.chest));
  const Mh = Mc.clone().multiply(mT(0, NECK_UP, 0)).multiply(mR(Q.head));
  const fwdP = V(0, 0, 1).transformDirection(Mp);

  // ── 다리 (IK): 발목 목표로, 무릎은 골반 앞쪽으로 굽힌다 ──
  const legs: Record<'l' | 'r', { H: THREE.Vector3; K: THREE.Vector3; A: THREE.Vector3; F: THREE.Matrix4 }> = {} as never;
  for (const [sd, s] of [['l', 1], ['r', -1]] as const) {
    const H = pt(Mp, s * HIP[0], HIP[1], HIP[2]);
    const tgt = V(...(sd === 'l' ? Q.footL : Q.footR));
    const pole = fwdP.clone().add(V(s * 0.12, 0, 0));
    const { J: K, E: A } = ik(H, tgt, THIGH, SHIN, pole);
    // 발: 골반이 향한 쪽(수평)으로, 발끝은 살짝 바깥 · toe 만큼 숙인다
    const yaw = Math.atan2(fwdP.x, fwdP.z) + s * 0.08;
    const F = new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromEuler(new THREE.Euler(sd === 'l' ? Q.toeL : Q.toeR, yaw, 0, 'YXZ')), V(1, 1, 1));
    legs[sd] = { H, K, A, F };
  }
  // ── 팔 (IK): 손 목표는 가슴 공간 ──
  const arm = (s: 1 | -1, target: THREE.Vector3, pole: THREE.Vector3) => {
    const S = pt(Mc, s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    const { J, E } = ik(S, target, UPPER, FORE, pole);
    return { S, E: J, G: E };
  };
  const toBody = (v: V3) => pt(Mc, v[0], v[1], v[2]);
  const poleB = (v: V3) => V(...v).transformDirection(Mc);
  const R = arm(-1, toBody(Q.handR), poleB(Q.poleR));
  // 창: 오른손이 쥔 자리에서 창 방향으로. 창 끝(물미)은 grip 만큼 뒤
  const sdir = V(...Q.spear).normalize();
  const Ms = axisM(R.G, sdir, V(1, 0, 0));
  const spearAt = (t: number) => pt(Ms, 0, t - Q.grip, 0);
  const lt = toBody(Q.handL).lerp(spearAt(Q.lGrip), Math.min(1, Math.max(0, Q.lOn)));
  const Lr = arm(1, lt, poleB(Q.poleL));
  const arms = { l: Lr, r: R };

  // ── 땅에 붙이기: 가장 낮은 발바닥(또는 무릎)이 y = 0 ──
  let low = Infinity;
  for (const sd of ['l', 'r'] as const) {
    for (const [x, y, z] of [[0, -0.09, -0.075], [0, -0.085, 0.25], [0.04, -0.09, 0.08], [-0.04, -0.09, 0.08]]) low = Math.min(low, pt(legs[sd].F, x, y, z).y);
    low = Math.min(low, legs[sd].K.y - 0.075);
  }
  b.position.y = -low * Q.ground;

  /* ═════ 골반 · 허리 ═════ */
  add(Mp, new THREE.SphereGeometry(1, 10, 6).scale(0.165, 0.12, 0.12).translate(0, -0.03, 0), m.suit);
  add(Mp, new THREE.CylinderGeometry(0.16, 0.15, 0.08, 14).scale(1, 1, 0.78).translate(0, 0.03, 0), m.cer2);
  add(Mp, new THREE.TorusGeometry(0.158, 0.013, 4, 18).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, 0.075, 0), m.gold);
  // 앞·뒤 허리판 (V 모양), 옆 엉덩이판
  plate(Mp, [[-0.1, 0.05], [0.1, 0.05], [0.07, -0.1], [0, -0.17], [-0.07, -0.1]], 0.02, L(0, 0.01, 0.12, 0.18, 0, 0));
  plate(Mp, [[-0.11, 0.05], [0.11, 0.05], [0.08, -0.1], [0, -0.14], [-0.08, -0.1]], 0.02, L(0, 0.01, -0.12, -0.18, Math.PI, 0));
  add(Mp, new THREE.BoxGeometry(0.012, 0.13, 0.01).rotateX(0.18).translate(0, -0.04, 0.135), m.soft);
  // 허리: 가는 검은 허리에 흰 마디 셋
  add(Mw, new THREE.CylinderGeometry(0.115, 0.1, 0.32, 10).scale(1, 1, 0.8).translate(0, 0.14, 0), m.suit);
  for (let i = 0; i < 3; i++) {
    const y = 0.03 + i * 0.085, r = 0.118 + i * 0.012;
    add(Mw, new THREE.CylinderGeometry(r + 0.008, r, 0.06, 12).scale(1, 1, 0.78).translate(0, y, 0.006), i % 2 ? m.cer2 : m.cer);
  }

  /* ═════ 가슴 ═════ */
  {
    // 몸통 흉갑: 위가 넓고 아래로 좁아지는 돌림 모양 (앞뒤로 납작)
    const prof = [[0.12, -0.02], [0.155, 0.06], [0.21, 0.16], [0.25, 0.27], [0.26, 0.35], [0.235, 0.42], [0.16, 0.47], [0.07, 0.5]].map(([r, y]) => new THREE.Vector2(r, y));
    add(Mc, new THREE.LatheGeometry(prof, 14).scale(1, 1, 0.64).translate(0, 0, 0.005), m.cer);
    // 가슴판 둘 (금테), 가운데 금빛 용골, 핵
    for (const s of [-1, 1]) plate(Mc, ([[0, 0.07], [0.15, 0.05], [0.16, -0.04], [0.06, -0.1], [0, -0.08]] as Array<[number, number]>).map(([x, yy]) => [s * x, yy] as [number, number]), 0.03, L(s * 0.015, 0.33, 0.135, -0.18, s * 0.38, 0), 1.1);
    // 갈비 마디판 (배)
    for (let i = 0; i < 2; i++) for (const s of [-1, 1]) add(Mc, new THREE.BoxGeometry(0.11, 0.045, 0.025).rotateZ(s * (0.25 + i * 0.1)).rotateY(s * 0.32).translate(s * 0.075, 0.14 - i * 0.065, 0.128 - i * 0.012), i ? m.cer2 : m.cer);
    add(Mc, new THREE.BoxGeometry(0.018, 0.2, 0.02).translate(0, 0.13, 0.142), m.gold);
    const core = Q.fx.core;
    add(Mc, new THREE.OctahedronGeometry(0.045, 0).scale(0.85 * core, 1.25 * core, 0.6).translate(0, 0.27, 0.16), m.light);
    add(Mc, new THREE.SphereGeometry(0.06 * core, 8, 6).scale(1, 1, 0.5).translate(0, 0.27, 0.152), m.soft);
    add(Mc, new THREE.TorusGeometry(0.068, 0.009, 4, 14).translate(0, 0.27, 0.158), m.gold);
    // 등: 날개가 붙는 받침
    plate(Mc, [[-0.13, 0.2], [0.13, 0.2], [0.09, -0.12], [0, -0.18], [-0.09, -0.12]], 0.03, L(0, 0.28, -0.14, 0.1, Math.PI, 0));
    for (const s of [-1, 1]) add(Mc, new THREE.CylinderGeometry(0.04, 0.05, 0.1, 8).rotateX(Math.PI / 2).translate(s * 0.08, 0.33, -0.17), m.gold);
    // 목 깃: 금빛 고리 + 검은 목
    add(Mc, new THREE.TorusGeometry(0.08, 0.014, 4, 14).rotateX(Math.PI / 2).translate(0, 0.48, 0), m.gold);
  }

  /* ═════ 머리 ═════ */
  {
    add(Mh, new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8).translate(0, 0.04, 0), m.suit);
    add(Mh, new THREE.SphereGeometry(1, 14, 10).scale(0.112, 0.152, 0.132).translate(0, 0.245, -0.012), m.cer);
    // 면갑: 앞쪽 반을 덮는 매끈한 검은 판
    add(Mh, new THREE.SphereGeometry(1, 12, 8, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.3, Math.PI * 0.55).scale(0.104, 0.15, 0.13).translate(0, 0.235, 0.012), m.visor);
    // 세로 빛 틈
    add(Mh, new THREE.BoxGeometry(0.011, 0.15, 0.012).translate(0, 0.225, 0.142), m.light);
    add(Mh, new THREE.BoxGeometry(0.028, 0.16, 0.006).translate(0, 0.225, 0.139), m.soft);
    // 볏: 이마에서 뒤로 솟는 날 (흰 판 + 금테)
    plate(Mh, [[0.1, 0.3], [0.04, 0.4], [-0.06, 0.5], [-0.15, 0.53], [-0.09, 0.42], [-0.12, 0.3]], 0.022, new THREE.Matrix4().makeRotationY(-Math.PI / 2), 1.08);
    // 관자놀이에서 뒤로 뻗은 금빛 깃 둘 + 귀 덮개
    for (const s of [-1, 1]) {
      add(Mh, slab([[0, 0], [0.025, 0.02], [-0.16, 0.12], [-0.02, 0.035]], 0.012).rotateY(-Math.PI / 2).translate(s * 0.108, 0.25, 0.0), m.gold);
      add(Mh, new THREE.CylinderGeometry(0.04, 0.045, 0.02, 10).rotateZ(Math.PI / 2).translate(s * 0.108, 0.22, -0.01), m.cer2);
    }
    // 머리 뒤 빛 고리: 가는 빛 띠 + 금테 + 안쪽 희미한 띠, 빛 알갱이 열둘이 돌며 반짝인다
    const Hm = Mh.clone().multiply(L(0, 0.27, -0.2, -0.15, 0, 0)).multiply(new THREE.Matrix4().makeScale(Q.fx.halo, Q.fx.halo, Q.fx.halo));
    add(Hm, new THREE.TorusGeometry(0.3, 0.011, 4, 32), m.wcore);
    add(Hm, new THREE.TorusGeometry(0.326, 0.006, 3, 32), m.gold);
    add(Hm, new THREE.TorusGeometry(0.268, 0.004, 3, 32), m.wglow);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU, sz = 0.35 + 0.65 * Math.max(0, Math.cos(2 * a - Q.spin)) ** 4;
      add(Hm, new THREE.OctahedronGeometry(0.022 * sz, 0).scale(1, 1.6, 0.6).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.01), m.light);
    }
  }

  /* ═════ 팔 ═════ */
  for (const [sd, s] of [['l', 1], ['r', -1]] as const) {
    const A = arms[sd], pole = poleB(sd === 'l' ? Q.poleL : Q.poleR);
    const front = pole.clone().negate();
    const Mu = segM(A.S, A.E, front), Mf = segM(A.E, A.G, front);
    const lu = A.S.distanceTo(A.E), lf = A.E.distanceTo(A.G);
    // 위팔: 검은 속 + 흰 통 + 금띠
    add(Mu, new THREE.CylinderGeometry(0.042, 0.048, lu, 8).translate(0, lu / 2, 0), m.suit);
    add(Mu, new THREE.CylinderGeometry(0.066, 0.075, lu * 0.55, 10).translate(0, lu * 0.58, 0), m.cer);
    add(Mu, new THREE.TorusGeometry(0.06, 0.008, 3, 12).rotateX(Math.PI / 2).translate(0, lu * 0.34, 0), m.gold);
    // 어깨: 겹친 견갑 셋 (위로 솟고 바깥으로 흐른다)
    for (let i = 0; i < 3; i++) {
      const g = Math.PI - 0.6, sc = 1 - i * 0.12;
      const dome = new THREE.SphereGeometry(1, 10, 5, 0, TAU, 0, Math.PI * 0.45).scale(0.19 * sc, 0.14 * sc, 0.17 * sc).rotateZ(s * g).translate(-s * (0.035 + i * 0.015), -0.02 + i * 0.085, 0);
      add(Mu, dome, i % 2 ? m.cer2 : m.cer);
      add(Mu, new THREE.TorusGeometry(0.988, 0.07, 3, 14).rotateX(Math.PI / 2).translate(0, 0.156, 0).scale(0.19 * sc, 0.14 * sc, 0.17 * sc).rotateZ(s * g).translate(-s * (0.035 + i * 0.015), -0.02 + i * 0.085, 0), m.gold);
    }
    // 팔꿈치: 검은 관절 + 뒤로 뾰족한 금빛 덮개
    add(Mf, new THREE.SphereGeometry(0.05, 8, 5), m.suit);
    add(Mf, new THREE.ConeGeometry(0.035, 0.1, 4).rotateX(-Math.PI / 2).translate(0, 0.01, -0.06), m.gold);
    // 팔뚝: 손목 쪽이 넓어지는 토시 + 바깥 날 + 금빛 손목 띠
    add(Mf, new THREE.CylinderGeometry(0.04, 0.045, lf, 8).translate(0, lf / 2, 0), m.suit);
    add(Mf, new THREE.CylinderGeometry(0.078, 0.058, lf * 0.58, 10).translate(0, lf * 0.42, 0), m.cer);
    add(Mf, new THREE.TorusGeometry(0.078, 0.009, 3, 12).rotateX(Math.PI / 2).translate(0, lf * 0.71, 0), m.gold);
    add(Mf, slab([[0, 0], [0.02, 0.2], [0, 0.26], [-0.025, 0.12]], 0.012).rotateY(Math.PI / 2).translate(-s * 0.068, lf * 0.18, 0), m.cer2);
    // 손: 쥔 주먹 (검은 장갑 + 흰 손등판)
    add(Mf, new THREE.BoxGeometry(0.075, 0.12, 0.07).translate(0, lf - 0.005, 0), m.suit);
    add(Mf, new THREE.BoxGeometry(0.06, 0.09, 0.02).translate(-s * 0.035, lf - 0.01, 0).rotateY(0), m.cer2);
  }

  /* ═════ 다리 ═════ */
  for (const [sd, s] of [['l', 1], ['r', -1]] as const) {
    const G = legs[sd];
    const kneeFront = G.K.clone().sub(G.H.clone().lerp(G.A, 0.5)).normalize();
    const front = kneeFront.lengthSq() > 0.01 ? kneeFront : fwdP;
    const Mt = segM(G.H, G.K, front), Ms2 = segM(G.K, G.A, front);
    const lt2 = G.H.distanceTo(G.K), ls = G.K.distanceTo(G.A);
    // 허벅지: 검은 속 + 흰 통(위가 굵다) + 바깥 판 + 앞 허리판(늘어진 판)
    add(Mt, new THREE.CylinderGeometry(0.07, 0.08, lt2, 8).translate(0, lt2 / 2, 0), m.suit);
    add(Mt, new THREE.CylinderGeometry(0.095, 0.125, lt2 * 0.72, 10).scale(1, 1, 0.92).translate(0, lt2 * 0.42, 0), m.cer);
    add(Mt, new THREE.TorusGeometry(0.097, 0.009, 3, 12).rotateX(Math.PI / 2).translate(0, lt2 * 0.78, 0), m.gold);
    plate(Mt, [[-0.055, 0], [0.055, 0], [0.045, 0.26], [0, 0.32], [-0.045, 0.26]], 0.018, L(-s * 0.07, 0.02, 0.085, 0.15, -s * 0.5, 0));
    plate(Mt, [[-0.05, 0], [0.05, 0], [0.04, 0.22], [0, 0.27], [-0.04, 0.22]], 0.016, L(-s * 0.115, 0.08, 0.0, 0, -s * Math.PI / 2, 0));
    // 무릎: 뾰족한 무릎 덮개 (흰 판 + 금테)
    add(Ms2, new THREE.SphereGeometry(0.06, 8, 5), m.suit);
    plate(Ms2, [[-0.05, -0.02], [0.05, -0.02], [0.04, 0.06], [0, 0.11], [-0.04, 0.06]], 0.03, L(0, 0.04, 0.07, 0.3, 0, Math.PI));
    // 정강이: 흰 정강이받이(무릎 쪽이 굵다) + 앞 능선 + 푸른 빛 줄
    add(Ms2, new THREE.CylinderGeometry(0.045, 0.055, ls, 8).translate(0, ls / 2, 0), m.suit);
    add(Ms2, new THREE.CylinderGeometry(0.066, 0.09, ls * 0.8, 10).scale(1, 1, 0.95).translate(0, ls * 0.48, 0), m.cer);
    plate(Ms2, [[-0.04, 0], [0.04, 0], [0.03, 0.42], [0, 0.48], [-0.03, 0.42]], 0.02, L(0, 0.06, 0.082, -0.03, 0, 0), 1.12, m.cer2);
    add(Ms2, new THREE.BoxGeometry(0.012, 0.3, 0.01).translate(0, 0.28, 0.1), m.soft);
    add(Ms2, new THREE.TorusGeometry(0.06, 0.008, 3, 12).rotateX(Math.PI / 2).translate(0, ls * 0.88, 0), m.gold);
    // 발: 뒤꿈치 + 뾰족한 발끝 (금빛 끝)
    add(G.F, new THREE.BoxGeometry(0.09, 0.08, 0.13).translate(0, -0.05, -0.01), m.cer2);
    add(G.F, new THREE.ConeGeometry(0.055, 0.25, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55).rotateX(Math.PI / 2).translate(0, -0.06, 0.13), m.cer);
    add(G.F, new THREE.ConeGeometry(0.03, 0.07, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55).rotateX(Math.PI / 2).translate(0, -0.062, 0.24), m.gold);
    add(G.F, new THREE.BoxGeometry(0.1, 0.02, 0.32).translate(0, -0.08, 0.07), m.suit);
  }

  /* ═════ 날개: 은빛 칼날 깃 (긴 깃 일곱 · 짧은 깃 여섯) · 깃 사이를 튀는 푸른 번개 ═════ */
  {
    const [open, lift, sweep, tilt] = Q.wing;
    const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    for (const s of [-1, 1] as const) {
      const Wm = Mc.clone().multiply(mT(s * 0.09, 0.33, -0.19))
        .multiply(new THREE.Matrix4().makeRotationY(s * sweep)).multiply(new THREE.Matrix4().makeRotationX(-tilt)).multiply(new THREE.Matrix4().makeRotationZ(s * lift));
      const beta = 0.55 + (1 - open) * 0.7, BL = 0.52;
      const bone = V(s * Math.cos(beta), Math.sin(beta), 0);
      const tip = bone.clone().multiplyScalar(BL);
      // 날개 뼈: 흰 판 + 금테, 끝에 빛 마디
      plate(Wm, [[-0.045, 0], [0.045, 0], [0.03, BL], [0, BL + 0.07], [-0.03, BL]], 0.05, new THREE.Matrix4().makeRotationZ(-s * (Math.PI / 2 - beta)).setPosition(0, 0, 0.01), 1.15);
      add(Wm, new THREE.SphereGeometry(0.04, 8, 5).translate(tip.x, tip.y, 0.025), m.wcore);
      const feather = (base: THREE.Vector3, phi: number, Lf: number, w: number, z: number, twist: number) => {
        const F = new THREE.Matrix4().compose(V(base.x, base.y, z), qE([0, twist, 0]).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * (Math.PI / 2 - phi))), V(1, 1, 1));
        const Mf = Wm.clone().multiply(F);
        add(Mf, sheet(featherPts(w * 1.16, Lf * 1.03)).translate(0, -Lf * 0.01, 0), m.wglow);
        add(Mf, sheet(featherPts(w, Lf)).translate(0, 0, 0.004), m.feather);
        add(Mf, sheet(featherPts(w, Lf)).translate(0, 0, -0.004), m.feather);
        add(Mf, sheet(featherPts(w * 0.13, Lf * 0.8)).translate(0, Lf * 0.1, 0.007), m.wcore);
        add(Mf, sheet(featherPts(w * 0.13, Lf * 0.8)).translate(0, Lf * 0.1, -0.007), m.wcore);
        add(Mf, new THREE.BoxGeometry(w * 0.9, 0.05, 0.03).translate(0, 0.02, 0), m.gold);   // 밑동 금빛 코등이
      };
      // 긴 깃: 뼈 끝에서 위·바깥으로 → 뿌리 쪽은 옆·아래로 (접으면 모두 아래로 늘어진다)
      const LENS = [1.25, 1.55, 1.68, 1.62, 1.45, 1.22, 0.98];
      const tips: THREE.Vector3[] = [];
      for (let j = 0; j < 7; j++) {
        const k = j / 6, t = 1 - 0.72 * k;
        const fold = -1.5 - 0.15 * k, phi = fold + (1.08 - 1.8 * k - fold) * open;
        const base = bone.clone().multiplyScalar(t * BL);
        feather(base, phi, LENS[j], 0.17, -0.014 * j, s * (0.3 + 0.04 * j));
        tips.push(base.clone().add(V(s * Math.cos(phi), Math.sin(phi), 0).multiplyScalar(LENS[j])));
      }
      // 짧은 깃: 몸 쪽 앞줄
      for (let j = 0; j < 6; j++) {
        const k = j / 5, t = 0.92 - 0.75 * k;
        const fold = -1.35, phi = fold + (0.9 - 1.55 * k - fold) * open;
        feather(bone.clone().multiplyScalar(t * BL), phi, 0.78 - 0.26 * k, 0.13, 0.04, s * 0.15);
      }
      // 번개: 이웃한 긴 깃 사이를 지그재그로 잇는다 (자세마다 모양이 바뀌어 지직거린다)
      const seed = Math.round((Q.spin + ph * 7.3 + Q.wing[1] * 13) * 10) + (s > 0 ? 50 : 0);
      for (let i = 0; i < 5; i++) {
        const from = tip.clone().lerp(tips[i], 0.35 + 0.25 * hash(seed + i)), to = tip.clone().lerp(tips[i + 1], 0.55 + 0.35 * hash(seed + i + 9));
        let prev = from;
        for (let k = 1; k <= 4; k++) {
          const q = to.clone().sub(from).multiplyScalar(k / 4).add(from);
          if (k < 4) { const n = V(-(to.y - from.y), to.x - from.x, 0).normalize(); q.addScaledVector(n, (hash(seed + i * 7 + k) - 0.5) * 0.2); }
          const d = q.clone().sub(prev), len = Math.max(0.01, d.length());
          const ang = Math.atan2(d.y, d.x) - Math.PI / 2;
          add(Wm, new THREE.PlaneGeometry(0.02, len).translate(0, len / 2, 0).rotateZ(ang).translate(prev.x, prev.y, 0.02 - 0.004 * i), m.bolt);
          prev = q;
        }
      }
    }
  }

  /* ═════ 창: 몸보다 긴 두 갈래 창 (시안처럼 서 있을 땐 두 갈래 날을 아래로 세워 든다) ═════ */
  {
    const y = (t: number) => t - Q.grip;
    const S = (geo: THREE.BufferGeometry, mat: THREE.Material) => add(Ms, geo, mat);
    S(new THREE.CylinderGeometry(0.021, 0.023, 2.66, 8).translate(0, y(1.36), 0), m.steel);
    for (const t of [0.42, 1.1, 1.75, 2.35]) S(new THREE.CylinderGeometry(0.029, 0.029, 0.05, 8).translate(0, y(t), 0), m.gold);
    // 자루 끝 장식: 금빛 구슬 + 작은 십자 + 뾰족한 끝
    S(new THREE.SphereGeometry(0.045, 8, 6).translate(0, y(0.1), 0), m.gold);
    S(new THREE.BoxGeometry(0.14, 0.025, 0.025).translate(0, y(0.16), 0), m.gold);
    S(new THREE.ConeGeometry(0.03, 0.12, 6).rotateX(Math.PI).translate(0, y(0.0), 0), m.gold);
    // 창머리: 금빛 목 → 가로대 → 두 갈래 큰 날 (바깥으로 부풀었다가 끝이 모인다), 가운데 빛 창끝
    S(new THREE.CylinderGeometry(0.034, 0.026, 0.18, 8).translate(0, y(2.74), 0), m.gold);
    S(new THREE.TorusGeometry(0.04, 0.01, 4, 10).rotateX(Math.PI / 2).translate(0, y(2.83), 0), m.gold);
    S(slab([[-0.14, -0.025], [0.14, -0.025], [0.17, 0.025], [0.1, 0.045], [-0.1, 0.045], [-0.17, 0.025]], 0.034).translate(0, y(2.86), 0), m.gold);
    for (const s of [-1, 1]) {
      const pr: Array<[number, number]> = [[0.03, 0], [0.12, 0.06], [0.13, 0.22], [0.08, 0.42], [0.01, 0.52], [0.035, 0.3], [0.03, 0.08]];
      S(slab(pr.map(([x, yy]) => [s * x, yy] as [number, number]), 0.018).translate(0, y(2.88), 0), m.steel);
      S(new THREE.BoxGeometry(0.012, 0.3, 0.024).rotateZ(s * 0.12).translate(s * 0.085, y(3.05), 0), m.gold);
    }
    S(new THREE.OctahedronGeometry(1, 0).scale(0.024, 0.22, 0.024).translate(0, y(3.12), 0), m.light);
    S(new THREE.SphereGeometry(0.08, 8, 6).scale(tiny(Q.fx.tip), tiny(Q.fx.tip), tiny(Q.fx.tip)).translate(0, y(3.1), 0), m.soft);
    S(new THREE.ConeGeometry(0.07, 0.9, 8).scale(tiny(Q.fx.lance), tiny(Q.fx.lance), tiny(Q.fx.lance)).translate(0, y(SPEAR_LEN) + 0.45 * Q.fx.lance, 0), m.light);
    S(new THREE.TorusGeometry(0.12, 0.014, 3, 16).rotateX(Math.PI / 2).scale(tiny(Q.fx.lance), 1, tiny(Q.fx.lance)).translate(0, y(SPEAR_LEN) + 0.1, 0), m.light);
  }

  /* ═════ 빛: 휘두른 궤적 · 발밑 고리 · 계시의 눈 ═════ */
  {
    // 궤적: 오른 어깨를 가운데로, trailFrom 방향에서 지금 창끝까지 그은 빛 띠
    const C = R.S, tipP = spearAt(SPEAR_LEN);
    const d1 = tipP.clone().sub(C), r = Math.max(0.3, d1.length());
    d1.normalize();
    // 궤적은 창끝 바로 뒤 1.1 라디안(약 60도)만 남긴다 (너무 긴 반원은 화면을 가린다)
    const dF = V(...Q.trailFrom).normalize();
    const perp = dF.clone().addScaledVector(d1, -dF.dot(d1));
    if (perp.lengthSq() < 1e-6) perp.set(1, 0, 0).addScaledVector(d1, -d1.x);
    perp.normalize();
    const arc = Math.max(0.05, Math.min(1.1, dF.angleTo(d1)));
    const d0 = d1.clone().multiplyScalar(Math.cos(arc)).addScaledVector(perp, Math.sin(arc));
    const Z = new THREE.Vector3().crossVectors(d0, d1).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, d0);
    const Mtr = new THREE.Matrix4().makeBasis(d0, Y, Z).setPosition(C);
    const k = tiny(Q.fx.trail);
    const kk = k > 0.01 ? 1 : k, th = Math.min(1, Q.fx.trail);
    add(Mtr, new THREE.TorusGeometry(r * 0.93, 0.07 * th + 0.005, 3, 14, arc).scale(1, 1, 0.12).scale(kk, kk, 1), m.wglow);
    add(Mtr, new THREE.TorusGeometry(r * 0.985, 0.012 * th + 0.002, 3, 14, arc).scale(kk, kk, 1), m.wcore);
    // 발밑 빛 고리 (내려찍기·판결·성역·착지)
    const rg = tiny(Q.fx.ring), Mg = new THREE.Matrix4().makeTranslation(0, 0.03 - b.position.y, 0.2);
    add(Mg, new THREE.TorusGeometry(1.0 * rg, 0.03 * Math.min(1, rg * 2), 3, 36).rotateX(Math.PI / 2), m.wcore);
    add(Mg, new THREE.TorusGeometry(0.7 * rg, 0.02 * Math.min(1, rg * 2), 3, 30).rotateX(Math.PI / 2), m.soft);
    // 계시의 눈: 왼손 앞에 빛 고리 둘과 눈동자
    const hand = Lr.G, fwd = Lr.G.clone().sub(Lr.E).normalize();
    const e = tiny(Q.fx.eye), Me = axisM(hand.clone().addScaledVector(fwd, 0.12), fwd, V(1, 0, 0)).multiply(new THREE.Matrix4().makeScale(e, e, e));
    add(Me, new THREE.TorusGeometry(0.1, 0.01, 3, 20).rotateX(Math.PI / 2), m.light);
    add(Me, new THREE.TorusGeometry(0.17, 0.006, 3, 24).rotateX(Math.PI / 2), m.wglow);
    add(Me, new THREE.SphereGeometry(0.04, 8, 6), m.wcore);
    add(Me, new THREE.SphereGeometry(1, 10, 6).scale(0.16, 0.025, 0.06).rotateY(Math.PI / 2), m.soft);
  }

  // 땅: 영웅 표시 고리 (금빛)
  add(new THREE.Matrix4().makeTranslation(0, 0.04 - b.position.y, 0), new THREE.RingGeometry(0.66, 0.78, 16).rotateX(-Math.PI / 2), m.gold);
  return root;
}
