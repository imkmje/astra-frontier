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
