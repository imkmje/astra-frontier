/**
 * 체형: 옷까지 다 지은 몸을 통째로 다시 늘이고, 영웅마다 버릇이 된 자세를 얹는다.
 * 모든 점을 제가 붙은 뼈를 따라 옮기므로 갑옷·털깃·망토 자리·무기가 살과 함께 늘어난다. 뼈의 회전은 그대로라 동작 자료도 그대로 맞는다.
 */
import * as THREE from 'three';
import type { Moves } from './actor';
import { figureOf, nextBone, type Figure, type Frame, type Rig } from './rig';

type P3 = [number, number, number];
/** 뼈마다 [길이, 너비, 두께] 배율 (지은 몸에 곱한다). _l·_r 를 빼고 적으면 양쪽 */
export type Shape = NonNullable<Frame['bones']>;
/** 버릇: 등 굽힘 · 다리 벌림 · 팔 벌림 (라디안) */
export interface Habit { hunch?: number; spread?: number; arms?: number }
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
  const go = (v: P3, bone: string): P3 => new THREE.Vector3(...v).applyMatrix4(step[a.id(bone)]).toArray(), leg = b.at('pelvis').y / a.at('pelvis').y;
  const moves: Moves = { ...M, stride: M.stride * leg, grip: M.grip && { ...M.grip, at: go(M.grip.at, 'hand_r') }, blade: M.blade?.map((d) => ({ ...d, a: go(d.a, d.bone), b: go(d.b, d.bone) })), cloth: M.cloth?.map((c) => ({ ...c, top: c.top.map((v) => go(v, c.bone)), len: c.len * leg })) };
  return { fig: b, geo: g, moves, top: topOf(b, pick(bones, 'Head')[1]), wide: (bone) => pick(shape, bone)[1] };
}

/** 버릇이 된 자세를 뼈마다의 회전으로 바꾼다. go: 달리는 정도 (다리는 달릴 때 벌리지 않는다) */
export function habitOf(f: Figure, h: Habit): (bones: THREE.Bone[], go: number, k: number) => void {
  const q = new THREE.Quaternion(), list: Array<[number, THREE.Vector3, number, boolean]> = [];
  const put = (bone: string, axis: P3, a: number, leg = false) => { const i = f.id(bone), par = f.parent[i]; list.push([i, new THREE.Vector3(...axis).transformDirection(f.inv[par]), a, leg]); };
  if (h.hunch) { put('spine_01', [1, 0, 0], h.hunch * 0.25); put('spine_02', [1, 0, 0], h.hunch * 0.35); put('spine_03', [1, 0, 0], h.hunch * 0.4); put('neck_01', [1, 0, 0], h.hunch * -0.35); put('Head', [1, 0, 0], h.hunch * -0.45); }
  for (const [s, k] of [['l', 1], ['r', -1]] as const) {
    if (h.spread) { put(`thigh_${s}`, [0, 0, 1], h.spread * k, true); put(`foot_${s}`, [0, 0, 1], -h.spread * k, true); }
    if (h.arms) put(`upperarm_${s}`, [0, 0, 1], h.arms * k);
  }
  return (bones, go, w) => { for (const [i, axis, a, leg] of list) bones[i].quaternion.premultiply(q.setFromAxisAngle(axis, a * w * (leg ? 1 - go : 1))); };
}
