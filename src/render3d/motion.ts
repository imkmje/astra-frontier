/**
 * 5.14 움직임 1차: 보통 병력(보병·보행 기갑)의 공격 동작 · 서 있을 때 숨쉬기.
 * 병종마다 손으로 자세를 짓지 않고, 이미 구운 '서 있는 모양'의 정점을 몸 높이에 따라 살짝 휘어서 새 자세를 만든다.
 *  - 다리(아래 ¼)는 그대로 두고, 허리 위만 앞뒤로 숙이고·낮추고·부풀린다 → 어떤 몸이든 같은 틀로 된다.
 *  - 점 개수·순서가 서 있는 모양과 같으니 모프 묶음에 그대로 들어가 부드럽게 섞인다.
 *  - 모델을 새로 짓지 않고 정점만 한 번 훑으므로 굽기가 아주 싸다.
 * 끄려면 주소 뒤에 ?nomotion (화질 '낮음'에서도 꺼진다).
 */
import * as THREE from 'three';
import type { BakedModel, BakedPart } from './bake';

/** 공격 자세 번호 (겨누기 → 쏘며 젖혀짐 → 거두기). 영웅·엑스마키나 자세 번호(100~213)와 겹치지 않게 300 부터 */
export const GEN_ATK_FRAME = 300;
export const GEN_ATK_STEPS = 3;
/** 숨쉬기 자세 번호: 서 있는 모양과 이 '들이쉰 모양' 사이를 오간다 */
export const GEN_IDLE_FRAME = 310;
export const isGenFrame = (f: number) => f >= GEN_ATK_FRAME && f <= GEN_IDLE_FRAME;

/** 주소 뒤에 ?nomotion 이면 끈다 */
export const motionUrlOff = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nomotion');
/** 움직임 2차(차량·비행체 기울기)만 끄려면 ?noride (비교·점검용) */
export const rideUrlOff = typeof location !== 'undefined' && new URLSearchParams(location.search).has('noride');
/** 움직임 3차(군체·망령·결정체 생동감)만 끄려면 ?nolife (비교·점검용) */
export const lifeUrlOff = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nolife');

/** 공격 한 번에 걸리는 시간(초): 보병은 짧게, 큰 보행 기갑은 묵직하게 */
export const GEN_ATK_DUR = { soldier: 0.42, walker: 0.6 } as const;
/** 공격 흐름의 경계 (겨누기 짧게 → 젖혀짐 → 길게 거두며 제자리로) */
export const GEN_ATK_EDGES = [0.12, 0.42] as const;

/**
 * 공격을 시작한 뒤 흐른 비율 p(0~1) → 섞을 두 자세와 비율.
 * 마지막 단계는 '거두기'에서 서 있는 모양(-1)으로 넘어간다 (다음 동작으로 끊김 없이).
 */
export function genAttackPick(p: number): { a: number; b: number; f: number } {
  const [e0, e1] = GEN_ATK_EDGES;
  const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  if (p < e0) return { a: GEN_ATK_FRAME, b: GEN_ATK_FRAME + 1, f: c01(p / e0) };
  if (p < e1) return { a: GEN_ATK_FRAME + 1, b: GEN_ATK_FRAME + 2, f: c01((p - e0) / (e1 - e0)) };
  const k = c01((p - e1) / (1 - e1));
  return { a: GEN_ATK_FRAME + 2, b: -1, f: k * k * (3 - 2 * k) };
}

/**
 * 숨쉬기 비율 (0 = 서 있는 모양, 1 = 들이쉰 모양). 유닛마다 빠르기·박자가 조금씩 달라
 * 한 무리가 한꺼번에 들썩이지 않는다. k: 보병 한 조의 몇 번째 사람인지.
 */
export function idleWeight(t: number, uid: number, k = 0): number {
  const seed = (Math.imul(uid, 2654435761) >>> 0) / 4294967296;           // 유닛마다 0~1 고르게 흩어진 값
  const period = 2.6 + seed * 0.9 + k * 0.17;                         // 2.6~3.8초 한 숨
  const ph = (t / period + seed + k * 0.29) * Math.PI * 2;
  return 0.5 - 0.5 * Math.cos(ph);
}

/** 몸 휘기 값: lean 앞으로 숙임(라디안, 음수면 젖힘) · rise 키 대비 오르내림 · dx 키 대비 앞뒤 밀림 · swell 가슴 부풂 */
export interface Bend { lean: number; rise: number; dx: number; swell: number }
export const GEN_POSES: Record<number, Bend> = {
  [GEN_ATK_FRAME]: { lean: 0.08, rise: -0.022, dx: 0.014, swell: 0 },       // 겨누기: 몸을 낮추고 앞으로
  [GEN_ATK_FRAME + 1]: { lean: -0.12, rise: -0.03, dx: -0.035, swell: 0 },  // 쏘는 순간: 반동에 젖혀짐
  [GEN_ATK_FRAME + 2]: { lean: 0.03, rise: -0.012, dx: 0, swell: 0 },       // 거두기
  [GEN_IDLE_FRAME]: { lean: -0.022, rise: 0.012, dx: 0, swell: 0.018 },     // 들이쉼: 가슴이 오르고 살짝 젖혀짐
};

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 휘는 기준: 몸통 바닥·키·숙이는 중심(엉덩이 높이)·앞뒤 가운데 */
interface Frame { minY: number; H: number; hipY: number; cx: number; cz: number }
function frameOf(geo: THREE.BufferGeometry): Frame {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const H = Math.max(1e-3, b.max.y - b.min.y);
  return { minY: b.min.y, H, hipY: b.min.y + H * 0.42, cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2 };
}

/** 높이 y 에서 이 몸이 얼마나 숙여지는지(0~1) — 다리 쪽은 0 */
const upper = (fr: Frame, y: number) => smooth(0.22, 0.72, (y - fr.minY) / fr.H);

/** 점 하나 휘기 (out 에 결과). 숙임은 엉덩이 높이를 중심으로 돈다 */
function bendPoint(fr: Frame, P: Bend, x: number, y: number, z: number, out: THREE.Vector3): number {
  const h = (y - fr.minY) / fr.H;
  const w = upper(fr, y);
  const a = P.lean * w, c = Math.cos(a), s = Math.sin(a);
  const sw = 1 + P.swell * smooth(0.4, 0.6, h) * (1 - smooth(0.8, 0.97, h));
  const rx = (x - fr.cx) * sw, ry = y - fr.hipY;
  out.set(
    fr.cx + rx * c + ry * s + P.dx * fr.H * w,
    fr.hipY - rx * s + ry * c + P.rise * fr.H * smooth(0.1, 0.9, h),
    fr.cz + (z - fr.cz) * sw,
  );
  return a;
}

function bendHull(part: BakedPart, fr: Frame, P: Bend): BakedPart {
  const geo = part.geo.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute, nrm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const a = bendPoint(fr, P, pos.getX(i), pos.getY(i), pos.getZ(i), v);
    pos.setXYZ(i, v.x, v.y, v.z);
    if (nrm && a !== 0) {
      const c = Math.cos(a), s = Math.sin(a), nx = nrm.getX(i), ny = nrm.getY(i);
      nrm.setXY(i, nx * c + ny * s, -nx * s + ny * c);
    }
  }
  geo.boundingBox = null; geo.computeBoundingSphere();
  return { geo, mats: part.mats, pivot: part.pivot };
}

/** 포탑은 모양을 휘지 않고 통째로: 차체에서 받침점이 옮겨 간 만큼 옮기고, 그 높이의 숙임만큼 포신을 든다 */
function moveTurret(part: BakedPart, fr: Frame, P: Bend): BakedPart {
  const pv = part.pivot, to = new THREE.Vector3();
  const a = bendPoint(fr, P, pv.x, pv.y, pv.z, to);
  const d = to.sub(pv);
  const geo = part.geo.clone();
  const m = new THREE.Matrix4().makeRotationZ(-a).setPosition(d.x, d.y, d.z);
  geo.applyMatrix4(m);
  return { geo, mats: part.mats, pivot: part.pivot };
}

/** 서 있는 모양 m 에서 자세 번호 f 의 모양을 만든다 (점 개수·묶음 경계는 그대로) */
export function bendModel(m: BakedModel, f: number): BakedModel {
  const P = GEN_POSES[f];
  if (!P) return m;
  const fr = frameOf(m.hull.geo);
  return { ...m, hull: bendHull(m.hull, fr, P), turret: m.turret ? moveTurret(m.turret, fr, P) : undefined };
}

/* ───────────── 움직임 2차: 차량·비행체 (그리기 행렬만 기울인다) ───────────── */

/**
 * 차량·비행체 한 대의 몸 기울기 기록. 엔진 상태는 건드리지 않고 화면에서만 쓴다.
 *  spd: 걸러 낸 빠르기(최고 속도 대비 0~1) · yaw: 지난번 그린 방향 · pitch(+ 앞으로 숙임) · roll(+ 오른쪽으로 기욺) · kick: 쏜 반동(0~1)
 */
export interface RideState { t: number; spd: number; yaw: number; pitch: number; roll: number; kick: number }

/**
 * 몸 기울기 설정.
 *  spdRate: 빠르기를 거르는 빠르기(1/초) — 엔진은 곧장 최고 속도가 되므로 이것이 '가속'의 모양을 만든다
 *  accPitch: 출발할 때 젖히고 설 때 숙이는 최대 각(라디안) · spdPitch: 빠를수록 앞으로 숙이는 각(비행체)
 *  turnRoll: 도는 빠르기(라디안/초) 하나에 기우는 각 · maxRoll: 최대 옆 기울기
 *  rollSign: +1 = 바깥으로 쏠림(지상 차량의 현가), -1 = 도는 안쪽으로 눕기(비행체)
 *  tiltRate: 기울기가 따라가는 빠르기(1/초) · kickUp/kickDown: 반동이 튀는/가라앉는 빠르기
 */
export interface RideParams { spdRate: number; accPitch: number; spdPitch: number; turnRoll: number; maxRoll: number; rollSign: 1 | -1; tiltRate: number; kickUp: number; kickDown: number }
export const RIDE_GROUND: RideParams = { spdRate: 2.6, accPitch: 0.12, spdPitch: 0, turnRoll: 0.055, maxRoll: 0.11, rollSign: 1, tiltRate: 7, kickUp: 45, kickDown: 9 };
export const RIDE_AIR: RideParams = { spdRate: 2, accPitch: 0.06, spdPitch: 0.16, turnRoll: 0.2, maxRoll: 0.5, rollSign: -1, tiltRate: 4.5, kickUp: 45, kickDown: 10 };

/** 쏠 때 몸이 젖혀지는 최대 각(라디안): 지상 차량 · 비행체 */
export const KICK_TILT = { ground: 0.13, air: 0.06 } as const;

const clampN = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
function angDiff(a: number, b: number): number { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

export function newRide(t: number, spd: number, yaw: number): RideState { return { t, spd, yaw, pitch: 0, roll: 0, kick: 0 }; }

/**
 * 한 화면만큼 기울기를 나아가게 한다 (s 를 고친다).
 * spd: 지금 빠르기(최고 속도 대비, 0~1 남짓) · yaw: 지금 그리는 방향(라디안, 3D 의 y 축 회전) · recoil: 엔진의 반동 값(쏘면 1 → 0)
 * 모든 값이 지수 꼴로 따라가므로 화면이 몇 장 빠져도 튀지 않는다 (dt 는 0.1초까지만).
 */
export function rideStep(s: RideState, t: number, spd: number, yaw: number, recoil: number, P: RideParams): void {
  const dt = Math.min(0.1, Math.max(0, t - s.t));
  if (dt < 1e-4) return;
  s.t = t;
  const ns = s.spd + (spd - s.spd) * (1 - Math.exp(-dt * P.spdRate));
  // 걸러 낸 빠르기의 변화 = 가속. 최고 속도로 곧장 올라갈 때 처음 값이 spdRate 이므로 그것으로 나눠 -1~1
  const acc = clampN((ns - s.spd) / dt / P.spdRate, 1);
  s.spd = ns;
  const turn = angDiff(yaw, s.yaw) / dt;   // 3D 방향이 늘면 왼쪽으로 도는 것
  s.yaw = yaw;
  const wantP = -acc * P.accPitch + Math.min(1, s.spd) * P.spdPitch;   // 출발: 젖힘(-) · 섬: 숙임(+) · 빠름: 숙임
  const wantR = clampN(turn * P.turnRoll * (P.rollSign > 0 ? Math.min(1, s.spd * 1.5) : 1), P.maxRoll) * P.rollSign;
  const k = 1 - Math.exp(-dt * P.tiltRate);
  s.pitch += (wantP - s.pitch) * k;
  s.roll += (wantR - s.roll) * k;
  const r = recoil > 0 ? recoil : 0;
  s.kick += (r - s.kick) * (1 - Math.exp(-dt * (r > s.kick ? P.kickUp : P.kickDown)));
}

/**
 * 반동이 몸을 어느 쪽으로 젖히는지: rel = 포탑(쏘는 쪽) 방향 - 차체 방향.
 * 앞으로 쏘면 앞이 들리고(pitch -), 옆으로 쏘면 반대쪽으로 기운다.
 */
export function kickTilt(kick: number, rel: number, amt: number): { pitch: number; roll: number } {
  return { pitch: -kick * amt * Math.cos(rel), roll: kick * amt * Math.sin(rel) };
}

/** 궤도·바퀴의 잔떨림(라디안·높이 비율): 움직일 때만, 유닛마다 박자가 다르다. amp: 궤도 1, 바퀴 0.7 */
export function treadJitter(t: number, uid: number, spd: number, amp: number): { pitch: number; roll: number; y: number } {
  const m = Math.min(1, Math.max(0, spd)) * amp;
  if (m <= 0) return { pitch: 0, roll: 0, y: 0 };
  const s = uid * 1.37;
  return {
    pitch: m * 0.007 * (Math.sin(t * 31 + s) + 0.6 * Math.sin(t * 53.7 + s * 2.1)),
    roll: m * 0.006 * (Math.sin(t * 27.3 + s * 1.7) + 0.5 * Math.sin(t * 47.1 + s * 0.6)),
    y: m * 0.004 * Math.sin(t * 39 + s * 3.1),
  };
}

/** 떠 있는 비행체의 오르내림(m): 유닛마다 빠르기·박자가 다르고, 빨리 날수록 줄어든다 */
export function hoverBob(t: number, uid: number, spd: number): number {
  const seed = (Math.imul(uid, 2654435761) >>> 0) / 4294967296;
  const period = 2.8 + seed * 1.4;
  const amp = 0.45 * (1 - 0.65 * Math.min(1, Math.max(0, spd)));
  return Math.sin((t / period + seed) * Math.PI * 2) * amp + Math.sin((t / (period * 0.43) + seed * 3) * Math.PI * 2) * amp * 0.18;
}

/* ───────────── 움직임 3차: 군체·망령·결정체 (그리기 행렬만) ───────────── */

/**
 * 생동감의 갈래: 0 없음 · 1 군체(꿈틀거림) · 2 망령(물결치듯 떠다님) · 3 결정체(팽이처럼 흔들리며 뜸) · 4 맨몸 투사(걸음 따라 들썩임)
 * 어느 병종이 어느 갈래인지는 units3d 의 lifeModeOf 가 데이터(모델 종류·기원·외형 꾸밈)로 정한다.
 */
export type LifeMode = 0 | 1 | 2 | 3 | 4;
export const LIFE_HIVE = 1, LIFE_GHOST = 2, LIFE_CRYSTAL = 3, LIFE_GAIT = 4;

/**
 * 한 유닛의 생동감 기록. 엔진 상태는 건드리지 않고 화면에서만 쓴다.
 *  spd: 걸러 낸 빠르기(최고 속도 대비 0~1) · yaw: 지난번 그린 방향 · turn: 걸러 낸 도는 빠르기(라디안/초, + 왼쪽)
 *  ph: 꿈틀거림 위상(라디안, 계속 쌓인다 → 빠르기가 바뀌어도 튀지 않는다) · slow: 큰 몸일수록 느리게(1 = 보통)
 *  lunge: 공격으로 튀어 나간 정도(0~1) · settle: lunge 를 늦게 따라가는 값 (둘의 차이가 늘어남·찌부러짐)
 */
export interface LifeState { t: number; spd: number; yaw: number; turn: number; ph: number; slow: number; lunge: number; settle: number }

/** 이번 화면의 몸 모양: 기울기(라디안) · lift 키 대비 오르내림 · fwd/side 몸길이 대비 앞/옆 밀림 · sx 몸길이 · sy 키 · sz 폭 배율 */
export interface LifePose { pitch: number; roll: number; yaw: number; lift: number; fwd: number; side: number; sx: number; sy: number; sz: number }

/** 기울기 한도(라디안): 어떤 조합에서도 이보다 더 기울지 않는다 */
export const LIFE_MAX_TILT = 0.32;
/** 몸 배율 한도: 늘어나도 22%, 찌부러져도 18% 까지 */
const clampS = (v: number) => (v < 0.82 ? 0.82 : v > 1.22 ? 1.22 : v);
/** 꿈틀거림 빠르기(초당 물결 수): 서 있을 때 · 최고 속도로 움직일 때 더해지는 만큼 */
export const LIFE_HZ = { idle: 0.55, move: 1.9 } as const;

const seedOf = (uid: number) => (Math.imul(uid, 2654435761) >>> 0) / 4294967296;

/** size: 유닛 크기(데이터 visual.size). 큰 몸일수록 느리게 꿈틀거린다 */
export function newLife(t: number, spd: number, yaw: number, uid: number, size = 10): LifeState {
  const slow = Math.min(1.2, Math.max(0.45, Math.sqrt(10 / Math.max(1, size))));
  return { t, spd, yaw, turn: 0, ph: seedOf(uid) * Math.PI * 2, slow, lunge: 0, settle: 0 };
}

/**
 * 한 화면만큼 나아가게 한다 (s 를 고친다). 모든 값이 지수 꼴로 따라가므로 화면이 몇 장 빠져도 튀지 않는다 (dt 는 0.1초까지만).
 * spd: 지금 빠르기(최고 속도 대비) · yaw: 지금 그리는 방향 · recoil: 엔진의 반동 값(공격하면 1 → 0.25초에 0)
 */
export function lifeStep(s: LifeState, t: number, spd: number, yaw: number, recoil: number): void {
  const dt = Math.min(0.1, Math.max(0, t - s.t));
  if (dt < 1e-4) return;
  s.t = t;
  s.spd += (spd - s.spd) * (1 - Math.exp(-dt * 4));
  const rate = clampN(angDiff(yaw, s.yaw) / dt, 3);
  s.yaw = yaw;
  s.turn += (rate - s.turn) * (1 - Math.exp(-dt * 5));
  s.ph = (s.ph + dt * Math.PI * 2 * (LIFE_HZ.idle + LIFE_HZ.move * Math.min(1, s.spd)) * s.slow) % (Math.PI * 64);
  const r = recoil > 0 ? recoil : 0;
  s.lunge += (r - s.lunge) * (1 - Math.exp(-dt * (r > s.lunge ? 16 : 7)));
  s.settle += (s.lunge - s.settle) * (1 - Math.exp(-dt * 9));
}

/**
 * 갈래별 몸 모양 (out 에 담아 돌려준다).
 * t: 화면 시각 · uid: 유닛 번호(박자 흩기) · gait: 걸음 위상(0~1, 맨몸 투사의 들썩임)
 */
export function lifePose(mode: LifeMode, s: LifeState, t: number, uid: number, gait: number, out: LifePose): LifePose {
  out.pitch = 0; out.roll = 0; out.yaw = 0; out.lift = 0; out.fwd = 0; out.side = 0; out.sx = 1; out.sy = 1; out.sz = 1;
  if (!mode) return out;
  const m = Math.min(1, Math.max(0, s.spd));
  const seed = seedOf(uid), sp = seed * Math.PI * 2;
  const st = s.lunge - s.settle;      // + 앞으로 늘어남(튀어 나가는 중) · - 찌부러짐(거두는 중)
  const turnIn = -clampN(s.turn, 2.5); // 도는 안쪽으로 눕는다 (왼쪽으로 돌면 왼쪽으로)
  if (mode === LIFE_HIVE) {
    // 몸을 따라 물결이 지나가듯 길어졌다 짧아지고(부피는 그대로), 머리를 좌우로 흔든다. 빨리 기어갈수록 크고 잦다
    const a = 0.04 + 0.065 * m, w = Math.sin(s.ph);
    const half = Math.sin(s.ph * 0.5 + sp);
    out.sx = 1 + a * w; out.sz = 1 - a * 0.6 * w; out.sy = 1 - a * 0.35 * w;
    out.yaw = (0.035 + 0.085 * m) * half;
    out.side = 0.025 * m * half;
    out.roll = turnIn * 0.06 + 0.03 * m * Math.sin(s.ph * 0.5 + sp + 1.3);
    out.lift = 0.02 * m * Math.abs(w);
    // 덮치기: 앞으로 튀어 나가며 늘어났다가 거두며 찌부러진다. 머리를 숙여 문다
    out.fwd = 0.22 * s.lunge;
    out.sx *= 1 + 0.32 * st; out.sy *= 1 - 0.24 * st; out.sz *= 1 - 0.1 * st;
    out.pitch = 0.16 * s.lunge;
  } else if (mode === LIFE_GHOST) {
    // 느리게 물결치듯 오르내리고 좌우로 일렁인다. 움직이는 쪽으로 몸을 숙이고, 도는 안쪽으로 눕는다
    const P = 3.2 + seed * 1.6;
    out.lift = 0.13 * (Math.sin((t / P) * Math.PI * 2 + sp) + 0.3 * Math.sin((t / (P * 0.41)) * Math.PI * 2 + sp * 3));
    out.roll = 0.085 * Math.sin((t / (P * 1.3)) * Math.PI * 2 + sp * 2) + turnIn * 0.08;
    out.yaw = 0.07 * Math.sin((t / (P * 1.7)) * Math.PI * 2 + sp * 5);
    out.side = 0.05 * Math.sin((t / (P * 1.3)) * Math.PI * 2 + sp * 2 + 0.6);
    out.pitch = 0.15 * m + 0.035 * Math.sin((t / (P * 0.9)) * Math.PI * 2 + sp * 4) + 0.1 * s.lunge;
    out.fwd = 0.06 * s.lunge;
  } else if (mode === LIFE_CRYSTAL) {
    // 팽이가 기울어 돌듯 기운 축이 천천히 돈다(세차). 움직이면 줄어든다. 쏘는 순간 과녁 쪽으로 툭 숙인다
    const W = 0.1 * (1 - 0.6 * m), om = (t / (2.4 + seed)) * Math.PI * 2 + sp;
    out.pitch = W * Math.cos(om) + 0.1 * m + 0.3 * s.lunge;
    out.roll = W * Math.sin(om) + turnIn * 0.06;
    out.yaw = 0.2 * (1 - 0.6 * m) * Math.sin((t / (6.5 + seed * 2)) * Math.PI * 2 + sp);
    out.lift = 0.11 * Math.sin((t / (2.9 + seed * 1.2)) * Math.PI * 2 + sp * 3) - 0.04 * s.lunge;
    out.sx = 1 + 0.12 * st; out.sz = 1 - 0.05 * st;
  } else {
    // 맨몸 투사: 걸음마다 몸이 들썩이고, 도는 안쪽으로 눕고, 주먹을 뻗을 때 몸이 앞으로 실린다
    out.lift = 0.045 * m * (0.5 - 0.5 * Math.cos(gait * Math.PI * 4));
    out.roll = turnIn * 0.07 + 0.025 * m * Math.sin(gait * Math.PI * 2);
    out.pitch = 0.06 * m + 0.12 * s.lunge;
    out.fwd = 0.15 * s.lunge;
    out.sx = 1 + 0.12 * st; out.sy = 1 - 0.08 * st;
  }
  out.pitch = clampN(out.pitch, LIFE_MAX_TILT); out.roll = clampN(out.roll, LIFE_MAX_TILT); out.yaw = clampN(out.yaw, LIFE_MAX_TILT);
  out.sx = clampS(out.sx); out.sy = clampS(out.sy); out.sz = clampS(out.sz);
  return out;
}
