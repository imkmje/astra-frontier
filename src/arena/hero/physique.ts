/**
 * 체형: 옷까지 다 지은 몸을 통째로 다시 늘이고, 영웅마다 버릇이 된 자세를 얹는다.
 * 모든 점을 제가 붙은 뼈를 따라 옮기므로 갑옷·털깃·망토 자리·무기가 살과 함께 늘어난다. 뼈의 회전은 그대로라 동작 자료도 그대로 맞는다.
 */
import * as THREE from 'three';
import type { Moves } from './actor';
import { figureOf, nextBone, restAt, type Figure, type Frame, type Rig } from './rig';

type P3 = [number, number, number];
/** 뼈마다 [길이, 너비, 두께] 배율 (지은 몸에 곱한다). _l·_r 를 빼고 적으면 양쪽 */
export type Shape = NonNullable<Frame['bones']>;
/** 버릇: 등 굽힘 · 다리 벌림 · 팔 벌림 · 고개 들기 (라디안). run: 움직일 때만 [허리를 펴는 만큼, 고개를 드는 만큼]. 숙이고 달리는 동작 자료를 그대로 쓰면 등이 굽어 보이는 영웅에게 준다 */
export interface Habit { hunch?: number; spread?: number; arms?: number; chin?: number; run?: [number, number] }
/** 뼈 이름 → [앞으로 숙임, 왼쪽으로 돎, 오른쪽으로 기욺] (몸 기준 라디안, 적은 차례대로) */
export type Bends = Record<string, P3>;
/**
 * 서 있는 자세: 동작 자료를 바꾸고(idle 전투 대기 · calm 평소) 그 위에 팔·몸 굽힘을 덧씌운다.
 * pose: 평소 · ready: 전투 대기 · move: 움직일 때도 pose 를 지킨다 · breath: 숨 크기(1 이 보통, 기계는 작게) · shift: 체중 옮기기 크기
 */
export interface Stand { idle?: string; calm?: string; /** 움직일 때의 동작 자료 */ run?: string; pose?: Bends; ready?: Bends; move?: boolean; breath?: number; shift?: number }
export interface Body { fig: Figure; geo: THREE.BufferGeometry; moves: Moves; /** 정수리까지의 높이(m) */ top: number; /** 뼈의 굵기 배율 */ wide: (bone: string) => number }

const bare = (n: string) => n.replace(/_[lr]$/, ''), FINGER = /index|middle|ring|pinky|thumb/;
const pick = (s: Shape | undefined, n: string): P3 => { const k = s?.[n] ?? s?.[bare(n)]; return k ? [k[0], k[1], k[2] ?? k[1]] : [1, 1, 1]; };
const topOf = (f: Figure, k: number): number => f.at('Head').y + 0.22 * k;

export function reshape(R: Rig, frame: Frame, shape: Shape, a: Figure, geo: THREE.BufferGeometry, M: Moves): Body {
  const bones: Shape = {}; for (const n of a.names) { const p = pick(frame.bones, n), q = pick(shape, n); bones[n] = [p[0] * q[0], p[1] * q[1], p[2] * q[2]]; }
  const b = figureOf(R, { ...frame, bones }), one = new THREE.Matrix4();
  const step = a.names.map((n) => {
    const nx = nextBone(n), [len, wx, wz] = FINGER.test(n) ? [1, 1, 1].map(() => pick(shape, `hand${n.slice(-2)}`)[1]) : pick(shape, n), at = a.at(n), to = b.at(n), dir = nx ? a.at(nx).sub(at).normalize() : new THREE.Vector3(0, 1, 0);
    const z = new THREE.Vector3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), x = new THREE.Vector3().crossVectors(dir, z), B = one.clone().makeBasis(x, dir, z);
    return one.clone().makeTranslation(to).multiply(B).multiply(one.clone().makeScale(wx, nx ? len : (wx + wz) / 2, wz)).multiply(B.clone().invert()).multiply(one.clone().makeTranslation(at.negate()));
  });
  const turn = step.map((m) => new THREE.Matrix3().getNormalMatrix(m));
  const g = geo.clone(), P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, I = g.attributes.skinIndex, W = g.attributes.skinWeight, p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), sp = new THREE.Vector3(), sn = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); sp.set(0, 0, 0); sn.set(0, 0, 0); let sum = 0;
    for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c); if (!w) continue; const k = I.getComponent(i, c); sum += w; sp.addScaledVector(t.copy(p).applyMatrix4(step[k]), w); sn.addScaledVector(t.copy(n).applyMatrix3(turn[k]).normalize(), w); }
    if (sum) { sp.multiplyScalar(1 / sum); sn.normalize(); P.setXYZ(i, sp.x, sp.y, sp.z); N.setXYZ(i, sn.x, sn.y, sn.z); }
  }
  g.computeBoundingSphere();
  // 동작에 적힌 자리(왼손 잡을 곳·칼날·망토 끈)도 같은 뼈를 따라 옮긴다
  // 손에 든 것의 자리는 손대지 않은 뼈대 기준으로 적혀 있다: 팔 길이·몸집이 달라 손이 옮겨 간 만큼 먼저 옮긴다 (안 그러면 왼손이 자루를 놓친다)
  const go = (v: P3, bone: string): P3 => { const p = new THREE.Vector3(...v); if (/^hand_/.test(bone)) p.add(a.at(bone)).sub(restAt(R, bone)); return p.applyMatrix4(step[a.id(bone)]).toArray(); }, leg = b.at('pelvis').y / a.at('pelvis').y;
  const moves: Moves = { ...M, stride: M.stride * leg, grip: M.grip && { ...M.grip, at: go(M.grip.at, 'hand_r') }, tip: M.tip && go(M.tip, 'hand_r'), blade: M.blade?.map((d) => ({ ...d, a: go(d.a, d.bone), b: go(d.b, d.bone) })), cloth: M.cloth?.map((c) => ({ ...c, top: c.top.map((v) => go(v, c.bone)), len: c.len * leg })) };
  return { fig: b, geo: g, moves, top: topOf(b, pick(bones, 'Head')[1]), wide: (bone) => pick(shape, bone)[1] };
}

/** 버릇이 된 자세를 뼈마다의 회전으로 바꾼다. go: 달리는 정도 (다리는 달릴 때 벌리지 않는다) */
export function habitOf(f: Figure, h: Habit): (bones: THREE.Bone[], go: number, k: number) => void {
  const q = new THREE.Quaternion(), list: Array<[number, THREE.Vector3, number, boolean | 'run']> = [];
  const put = (bone: string, axis: P3, a: number, leg: boolean | 'run' = false) => { const i = f.id(bone), par = f.parent[i]; list.push([i, new THREE.Vector3(...axis).transformDirection(f.inv[par]), a, leg]); };
  if (h.hunch) { put('spine_01', [1, 0, 0], h.hunch * 0.25); put('spine_02', [1, 0, 0], h.hunch * 0.35); put('spine_03', [1, 0, 0], h.hunch * 0.4); put('neck_01', [1, 0, 0], h.hunch * -0.35); put('Head', [1, 0, 0], h.hunch * -0.45); }
  const lift = (a: number, when: boolean | 'run' = false) => { put('neck_01', [1, 0, 0], a * -0.4, when); put('Head', [1, 0, 0], a * -0.6, when); };
  if (h.chin) lift(h.chin); if (h.run) { put('spine_01', [1, 0, 0], h.run[0] * -0.3, 'run'); put('spine_02', [1, 0, 0], h.run[0] * -0.35, 'run'); put('spine_03', [1, 0, 0], h.run[0] * -0.35, 'run'); lift(h.run[1], 'run'); }
  for (const [s, k] of [['l', 1], ['r', -1]] as const) {
    if (h.spread) { put(`thigh_${s}`, [0, 0, 1], h.spread * k, true); put(`foot_${s}`, [0, 0, 1], -h.spread * k, true); }
    if (h.arms) put(`upperarm_${s}`, [0, 0, 1], h.arms * k);
  }
  return (bones, go, w) => { for (const [i, axis, a, leg] of list) bones[i].quaternion.premultiply(q.setFromAxisAngle(axis, a * w * (leg === 'run' ? go : leg ? 1 - go : 1))); };
}

/** 숨쉬기와 체중 옮기기에 따른 윗몸의 잔움직임. b: 들숨 -1~1 · s: 실린 쪽 -1~1 (+ 왼발) */
export function aliveOf(f: Figure): (bones: THREE.Bone[], b: number, s: number) => void {
  const q = new THREE.Quaternion(), list: Array<[number, THREE.Vector3, number, number]> = [];
  const put = (bone: string, axis: P3, breath: number, sway: number) => { const i = f.id(bone), par = f.parent[i]; list.push([i, new THREE.Vector3(...axis).transformDirection(f.inv[par]), breath, sway]); };
  // 들숨: 가슴이 들리고 어깨가 오른다. 고개는 제자리에. 체중: 실린 쪽 골반이 오르고 어깨는 반대로 기운다
  put('spine_02', [1, 0, 0], -0.009, 0); put('spine_03', [1, 0, 0], -0.013, 0); put('neck_01', [1, 0, 0], 0.013, 0); put('Head', [1, 0, 0], 0.009, 0);
  put('spine_01', [0, 0, 1], 0, -0.022); put('spine_03', [0, 0, 1], 0, -0.014); put('neck_01', [0, 0, 1], 0, 0.022); put('Head', [0, 0, 1], 0, 0.014); put('spine_02', [0, 1, 0], 0, 0.016);
  for (const [c, k] of [['l', 1], ['r', -1]] as const) { put(`clavicle_${c}`, [0, 0, 1], 0.03 * k, 0); put(`upperarm_${c}`, [0, 0, 1], -0.026 * k, 0.012); }
  return (bones, b, s) => { for (const [i, axis, kb, ks] of list) bones[i].quaternion.premultiply(q.setFromAxisAngle(axis, kb * b + ks * s)); };
}
