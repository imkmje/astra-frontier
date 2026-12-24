/**
 * 온몸 자세 휘기: 이미 구운 자세(서기·공격 여섯 장)를 바탕으로 무릎 굽힘·한쪽 무릎 꿇기·허리 숙임·비틀기를 더해 새 자세를 만든다.
 * 외전 아레나의 스킬·죽음 동작이 쓴다. bodyMotion.set 이 비어 있으면(본편) 아무것도 바뀌지 않는다.
 *  - 이어진 살갗은 점마다, 갑옷 조각처럼 따로 떨어진 작은 부품은 통째로 옮겨 고무처럼 늘어나지 않게 한다.
 *  - 다리에서 먼 것(손에 든 무기·날개)은 윗몸을 따라간다.
 * 모델 좌표: 앞 +x, 위 +y, 옆 z
 */
import * as THREE from 'three';
import type { BakedModel } from './bake';
import type { UnitState } from '../engine/types';

export interface Pose {
  /** 바탕 자세 번호 (-1 서기 · 100~105 공격) */
  src: number;
  /** 이음 자세: src 와 to 의 한가운데를 바탕으로 쓴다 */
  to?: number;
  /** 윗몸 앞으로 숙임 · 왼쪽으로 비틀기 · 옆으로 기울기 (라디안) */
  lean?: number; twist?: number; side?: number;
  /** 두 무릎 굽히기 0~1 · 한쪽 무릎 꿇기 0~1 · 두 무릎 꿇기 0~1 */
  crouch?: number; kneel?: number; knees?: number;
  /** 온몸이 발을 축으로 앞으로 넘어짐 (라디안) · 떠 있던 몸이 땅으로 내려옴 0~1 · 발밑 고리와 불꽃을 거둔다 */
  tip?: number; land?: number; bare?: boolean;
}
/** 다리 치수 (모두 모형 전체 높이에 대한 비율): 발바닥·무릎·엉덩이 높이, 다리 바깥 끝(옆), 몸통으로 볼 앞뒤 폭 */
export interface Build { foot?: number; knee: number; hip: number; side: number; rad?: number; /** 떠다니는 몸 */ hover?: boolean }
/** 몸 전체를 움직이는 값: 앞으로 숙임 · 제자리 돌기 · 앞으로 나감(m) · 떠오름(m) */
export interface Sway { pitch: number; yaw: number; fwd: number; up: number }
export interface Pick { a: number; b: number; f: number; clip: number; sway: Sway | null }
/** 원작 모형의 치수 (모델 단위): 너비 · 키 · 포탑이 도는 자리와 거기서 잰 포구 */
export interface Gauge { wide: number; tall: number; pivot?: readonly [number, number, number]; muzzle?: readonly [number, number, number] }
export interface MotionSet {
  /** 이 병종이 더 갖는 자세 */
  poses(defId: string): Pose[] | undefined;
  /** 지금 스킬 동작 중이면 그 자세 */
  pick(u: UnitState, now: number): Pick | null;
  /** 걷고 멈추고 도는 무게감: 몸 기울기 (앞으로 +, 옆) */
  gait(u: UnitState, t: number, yaw: number, top: number): { pitch: number; roll: number };
  /** 쓰러지는 흐름: 0~1 → 자세. 없으면 원래 연출 */
  death(defId: string, p: number): { a: number; b: number; f: number } | null;
  deathSec: number; blendSec: number;
  build(defId: string): Build;
  /** 스스로 움직이는 새 모형이 대신 그리는 병종인가 */
  owns?(defId: string): boolean;
  /** 그 모형의 화면 속 키(m) */
  tallOf?(defId: string): number;
  /** 그 병종의 원작 모형 치수. 적어 두면 치수만 재려고 원작 모형을 짓지 않는다 */
  gaugeOf?(defId: string): Gauge | undefined;
  /** 그 모형을 이 자리에 세운다. y: 발밑 높이 */
  place?(u: UnitState, at: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }, now: number, t: number): void;
  /** 쓰러진 뒤 sec 초 (발밑 높이 floor) */
  fallen?(uid: number, sec: number, floor: number, now: number, t: number): void;
}
export const POSE_FRAME = 400;
export const bodyMotion: { set: MotionSet | null } = { set: null };

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
interface W { /** 정강이→허벅지 · 다리→윗몸 · 윗몸 휨 · 왼다리 쪽 · 발 · 발밑 고리(1)와 발 불꽃(2) */ k: number; h: number; u: number; l: number; f: number; g: number }

/** 떨어진 부품끼리 나눈다 (자리가 같은 점은 이어진 것으로) */
function islands(geo: THREE.BufferGeometry): Int32Array {
  const p = geo.attributes.position, n = p.count, up = Int32Array.from({ length: n }, (_, i) => i);
  const root = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const join = (a: number, b: number) => { a = root(a); b = root(b); if (a !== b) up[b] = a; };
  const seen = new Map<string, number>();
  for (let i = 0; i < n; i++) { const key = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`, o = seen.get(key); if (o === undefined) seen.set(key, i); else join(o, i); }
  const ix = geo.index, m = ix ? ix.count : n, at = (i: number) => (ix ? ix.getX(i) : i);
  for (let i = 0; i + 2 < m; i += 3) { join(at(i), at(i + 1)); join(at(i), at(i + 2)); }
  for (let i = 0; i < n; i++) up[i] = root(i);
  return up;
}
interface Rig { minY: number; H: number; b: Build; cx: number; cz: number; w: W[]; id: Int32Array; /** 마디 자리를 재는 점들 [무릎 오른·왼, 발목 오른·왼, 엉덩이] 과 서 있을 때 그 평균 */ spots: number[][]; mean: Array<[number, number]> }
const mean = (p: THREE.BufferAttribute, ix: number[]): [number, number] => { let x = 0, y = 0; for (const i of ix) { x += p.getX(i); y += p.getY(i); } const n = ix.length || 1; return [x / n, y / n]; };
const RIGS = new WeakMap<THREE.BufferGeometry, Rig>();
/** 점마다 어느 마디를 따라가는지. 서 있는 모양에서 한 번만 센다 */
export function rigOf(geo: THREE.BufferGeometry, b: Build): Rig {
  const old = RIGS.get(geo); if (old) return old;
  const p = geo.attributes.position as THREE.BufferAttribute, n = p.count; let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { const y = p.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const H = maxY - minY, foot = (b.foot ?? 0) * H, knee = b.knee * H, hip = b.hip * H, rad = (b.rad ?? 0.2) * H, side = b.side * H;
  // 발 자리의 가운데를 몸의 가운데로 (무기가 한쪽으로 길어도 치우치지 않게)
  let sx = 0, sz = 0, c = 0; for (let i = 0; i < n; i++) { const y = p.getY(i) - minY; if (y > foot && y < knee && Math.abs(p.getZ(i)) < side * 1.5 && Math.abs(p.getX(i)) < rad) { sx += p.getX(i); sz += p.getZ(i); c++; } }
  const cx = c ? sx / c : 0, cz = c ? sz / c : 0;
  const weigh = (x: number, y: number, z: number): W => {
    const d = y - minY;
    // 옆으로 벗어난 것(늘어뜨린 손)과 멀리 뻗은 것은 윗몸을 따라간다
    const out = Math.max(S(side, side * 1.12, Math.abs(z - cz)), S(rad, rad * 1.3, Math.hypot(x - cx, z - cz)));
    return {
      k: S(knee - H * 0.025, knee + H * 0.025, d), h: Math.max(S(hip - H * 0.05, hip + H * 0.03, d), out), u: Math.max(S(hip, hip + H * 0.16, d), out),
      l: S(-0.012 * H, 0.012 * H, z - cz), f: 1 - S(foot + H * 0.03, foot + H * 0.075, d), g: 0,
    };
  };
  const BODY: W = { k: 1, h: 1, u: 1, l: 0, f: 0, g: 0 }, FLAME: W = { ...BODY, h: 0, k: 0, g: 2 }, RING: W = { ...BODY, h: 0, k: 0, g: 1 };
  const id = islands(geo), box = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const x = p.getX(i) - cx, y = p.getY(i) - minY, z = p.getZ(i) - cz; let q = box.get(id[i]);
    if (!q) box.set(id[i], q = [x, y, z, x, y, z]);
    q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], x); q[4] = Math.max(q[4], y); q[5] = Math.max(q[5], z);
  }
  const whole = new Map<number, W>();
  for (const [k, q] of box) {
    const dx = q[3] - q[0], dy = q[4] - q[1], dz = q[5] - q[2], mx = (q[0] + q[3]) / 2, my = (q[1] + q[4]) / 2, mz = (q[2] + q[5]) / 2;
    if (dy < H * 0.03 && q[4] < H * 0.08 && dx > H * 0.12 && dz > H * 0.12) whole.set(k, RING);
    else if (b.hover && my < foot + H * 0.02 && Math.abs(mz) < side * 1.5) whole.set(k, { ...FLAME, l: mz > 0 ? 1 : 0 });
    else if (dz < H * 0.2 && ((q[4] > hip + H * 0.2 && q[1] < hip) || (Math.abs(mz) < H * 0.03 && q[3] > H * 0.06 && dz < H * 0.08) || Math.max(Math.abs(q[0]), Math.abs(q[3]), Math.abs(q[2]), Math.abs(q[5])) > rad * 1.6)) whole.set(k, BODY);   // 손에 든 무기
    else if (Math.max(dx, dy, dz) < (hip - foot) * 0.36) whole.set(k, weigh(mx + cx, my + minY, mz + cz));
  }
  const w: W[] = []; for (let i = 0; i < n; i++) w.push(whole.get(id[i]) ?? weigh(p.getX(i), p.getY(i), p.getZ(i)));
  const spots: number[][] = [[], [], [], [], []];
  for (let i = 0; i < n; i++) { const q = w[i], d = p.getY(i) - minY; if (q.g || q.u > 0.5) continue; const s = q.l > 0.5 ? 1 : 0; if (Math.abs(d - hip) < H * 0.05) spots[4].push(i); else if (q.h < 0.3) { if (Math.abs(d - knee) < H * 0.04) spots[s].push(i); else if (d < foot + H * 0.08) spots[2 + s].push(i); } }
  const r: Rig = { minY, H, b, cx, cz, w, id, spots, mean: spots.map((q) => mean(p, q)) };
  RIGS.set(geo, r); return r;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
type P2 = [number, number];
interface Leg { H: P2; K: P2; A: P2; H1: P2; K1: P2; A1: P2; th: P2; sh: P2; ft: P2 }
/** 이 바탕 모양에서 두 다리를 새 자세로 접는 방법: 발은 땅에 두고 엉덩이를 낮춘 뒤 무릎 자리를 푼다 */
function legsOf(r: Rig, pos: THREE.BufferAttribute, P: Pose): { legs: [Leg, Leg]; H: P2; H1: P2 } {
  const { H: T, b, minY } = r, F = minY + (b.foot ?? 0) * T, at = (i: number, y: number): P2 => { const q = r.spots[i]; if (!q.length) return [r.cx, minY + y * T]; const m = mean(pos, q); return [m[0], minY + y * T + m[1] - r.mean[i][1]]; };
  const H = at(4, b.hip), up = H[1] - F, one = P.kneel ?? 0, two = P.knees ?? 0, c = P.crouch ?? 0, kn = Math.min(1, one + two), L1 = (b.hip - b.knee) * T;
  let hy = up * (1 - 0.36 * c); hy = lerp(hy, Math.min(hy, L1 + T * 0.03), kn);
  const H1: P2 = [H[0] - c * up * 0.14 * (1 - kn), F + hy];
  const turn = (a: P2, a2: P2, c1: P2, c2: P2): P2 => { const t = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]) - Math.atan2(a2[1] - a[1], a2[0] - a[0]); return [Math.cos(t), Math.sin(t)]; };
  const legs = [0, 1].map((s): Leg => {
    const K = at(s, b.knee), A = at(2 + s, (b.foot ?? 0) + 0.045), l1 = Math.hypot(K[0] - H[0], K[1] - H[1]), l2 = Math.hypot(A[0] - K[0], A[1] - K[1]);
    const back = s === 0 ? kn : two, front = s === 1 ? one * (1 - two) : 0;
    const A1: P2 = [lerp(lerp(A[0], H1[0] + l1 * 0.95, front), H1[0] - l2 * 0.93, back), lerp(A[1], F + T * 0.03, back)];
    const dx = A1[0] - H1[0], dy = A1[1] - H1[1], d0 = Math.hypot(dx, dy) || 1e-6, d = Math.min(d0, (l1 + l2) * 0.9995), a = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    A1[0] = H1[0] + dx * d / d0; A1[1] = H1[1] + dy * d / d0;
    // 거의 편 다리는 원래 굽은 쪽을 지키고, 많이 굽힐수록 무릎이 앞으로 나온다
    let was = Math.atan2(K[1] - H[1], K[0] - H[0]) - Math.atan2(A[1] - H[1], A[0] - H[0]); was = Math.atan2(Math.sin(was), Math.cos(was));
    const q = Math.atan2(dy, dx) + lerp(was, Math.acos(a), Math.min(1, kn * 2 + c * 4)), K1: P2 = [H1[0] + Math.cos(q) * l1, H1[1] + Math.sin(q) * l1];
    const sh = turn(K, A, K1, A1), t = Math.atan2(sh[1], sh[0]) * back;
    return { H, K, A, H1, K1, A1, th: turn(H, K, H1, K1), sh, ft: [Math.cos(t), Math.sin(t)] };
  }) as [Leg, Leg];
  return { legs, H, H1 };
}
const o1 = [0, 0], o2 = [0, 0];
const spin = (x: number, y: number, c: P2, r: P2, to: P2): P2 => { const a = x - c[0], b = y - c[1]; return [to[0] + a * r[0] - b * r[1], to[1] + a * r[1] + b * r[0]]; };
function leg(g: Leg, w: W, x: number, y: number, o: number[]): void {
  const a = spin(x, y, g.H, g.th, g.H1), b = spin(x, y, g.K, g.sh, g.K1), c = spin(x, y, g.A, g.ft, g.A1);
  o[0] = lerp(lerp(b[0], c[0], w.f), a[0], w.k); o[1] = lerp(lerp(b[1], c[1], w.f), a[1], w.k);
}
/** 한 점 옮기기 */
function put(r: Rig, L: ReturnType<typeof legsOf>, P: Pose, w: W, x: number, y: number, z: number, out: THREE.Vector3): void {
  if (w.g === 1) { const k = P.bare ? 0.001 : 1; out.set(r.cx + (x - r.cx) * k, y, r.cz + (z - r.cz) * k); return; }
  const F = r.minY + (r.b.foot ?? 0) * r.H; let fx = 0, fy = 0, fz = z;
  if (w.h < 1) {
    if (w.g === 2 && P.bare) { const A = L.legs[w.l > 0.5 ? 1 : 0].A; x = A[0]; y = A[1]; }
    leg(L.legs[0], w, x, y, o1); leg(L.legs[1], w, x, y, o2); fx = lerp(o1[0], o2[0], w.l); fy = lerp(o1[1], o2[1], w.l);
  }
  if (w.h > 0) {
    // 윗몸: 엉덩이를 중심으로 비틀고 숙인다
    const ox = x - L.H[0], uy = y - L.H[1], oz = z - r.cz, tw = (P.twist ?? 0) * w.u, le = (P.lean ?? 0) * w.u, si = (P.side ?? 0) * w.u;
    const x1 = ox * Math.cos(tw) - oz * Math.sin(tw), z1 = ox * Math.sin(tw) + oz * Math.cos(tw);
    const y2 = uy * Math.cos(si) - z1 * Math.sin(si), z2 = uy * Math.sin(si) + z1 * Math.cos(si);
    fx = lerp(fx, L.H1[0] + x1 * Math.cos(le) + y2 * Math.sin(le), w.h); fy = lerp(fy, L.H1[1] - x1 * Math.sin(le) + y2 * Math.cos(le), w.h); fz = lerp(z, r.cz + z2, w.h);
  }
  const tp = P.tip ?? 0, qx = fx - r.cx, qy = fy - F, ct = Math.cos(tp), st = Math.sin(tp);
  // 넘어질 때 몸통 두께만큼 띄워 땅에 묻히지 않게
  out.set(r.cx + qx * ct + qy * st, F + qy * ct - qx * st + Math.abs(st) * r.H * 0.05 - (r.b.hover ? (P.land ?? 0) * (F - r.minY) : 0), fz);
}

/** 두 자세의 한가운데: 갑옷 조각은 통째로 돌려 옮기고(짧아지지 않게), 이어진 살갗은 점마다 반씩 */
function middle(a: THREE.BufferAttribute, b: THREE.BufferAttribute, na: THREE.BufferAttribute, nb: THREE.BufferAttribute, id: Int32Array): [THREE.BufferAttribute, THREE.BufferAttribute] {
  const pos = a.clone(), nrm = na.clone(), g = new Map<number, number[]>(); for (let i = 0; i < id.length; i++) { const q = g.get(id[i]); if (q) q.push(i); else g.set(id[i], [i]); }
  const A = (i: number) => new THREE.Vector3().fromBufferAttribute(a, i), B = (i: number) => new THREE.Vector3().fromBufferAttribute(b, i);
  const v = new THREE.Vector3(), u = new THREE.Vector3();
  for (const q of g.values()) {
    let turn: THREE.Quaternion | null = null; const ca = new THREE.Vector3(), cb = new THREE.Vector3(); for (const i of q) { ca.add(v.fromBufferAttribute(a, i)); cb.add(v.fromBufferAttribute(b, i)); } ca.divideScalar(q.length); cb.divideScalar(q.length);
    const a0 = A(q[0]); let i1 = q[0], i2 = q[0], d1 = 0, d2 = 0; for (const i of q) { const d = v.fromBufferAttribute(a, i).distanceTo(a0); if (d > d1) { d1 = d; i1 = i; } }
    if (d1 > 1e-4) {
      const e = A(i1).sub(a0).normalize(); for (const i of q) { v.fromBufferAttribute(a, i).sub(a0); const d = v.addScaledVector(e, -v.dot(e)).length(); if (d > d2) { d2 = d; i2 = i; } }
      if (d2 > d1 * 0.02) {
        const f = (o: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3) => { const x = p1.sub(o).normalize(), y = p2.sub(o); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
        const full = f(B(q[0]), B(i1), B(i2)).multiply(f(a0.clone(), A(i1), A(i2)).invert()); let bad = 0;
        for (let k = 0; k < q.length; k += Math.max(1, q.length >> 4)) bad = Math.max(bad, A(q[k]).sub(ca).applyQuaternion(full).add(cb).distanceTo(B(q[k])));
        if (bad < d1 * 0.06) turn = new THREE.Quaternion().slerp(full, 0.5);
      }
    }
    for (const i of q) {
      if (turn) { v.fromBufferAttribute(a, i).sub(ca).applyQuaternion(turn).add(ca.clone().lerp(cb, 0.5)); u.fromBufferAttribute(na, i).applyQuaternion(turn); }
      else { v.fromBufferAttribute(a, i).lerp(B(i), 0.5); u.fromBufferAttribute(na, i).add(new THREE.Vector3().fromBufferAttribute(nb, i)).normalize(); }
      pos.setXYZ(i, v.x, v.y, v.z); nrm.setXYZ(i, u.x, u.y, u.z);
    }
  }
  return [pos, nrm];
}

/** 바탕 자세 m(과 to)을 P 대로 휜다. stand: 서 있는 모양 (마디를 여기서 센다) */
export function poseModel(m: BakedModel, stand: BakedModel, P: Pose, o: Build, to?: BakedModel): BakedModel {
  const src = m.hull.geo, st = stand.hull.geo, n = src.attributes.position.count, same = n === st.attributes.position.count, r = rigOf(same ? st : src, o);
  let p0 = src.attributes.position as THREE.BufferAttribute, n0 = src.attributes.normal as THREE.BufferAttribute;
  if (to && to.hull.geo.attributes.position.count === n) [p0, n0] = middle(p0, to.hull.geo.attributes.position as THREE.BufferAttribute, n0, to.hull.geo.attributes.normal as THREE.BufferAttribute, r.id);
  const L = legsOf(r, p0, P), pos = p0.clone(), nrm = n0.clone(), v = new THREE.Vector3(), t = new THREE.Vector3(), E = r.H * 0.002;
  for (let i = 0; i < n; i++) {
    const x = p0.getX(i), y = p0.getY(i), z = p0.getZ(i), w = r.w[i];
    put(r, L, P, w, x, y, z, v); pos.setXYZ(i, v.x, v.y, v.z);
    put(r, L, P, w, x + n0.getX(i) * E, y + n0.getY(i) * E, z + n0.getZ(i) * E, t); t.sub(v).normalize(); nrm.setXYZ(i, t.x, t.y, t.z);
  }
  const geo = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(src.attributes)) geo.setAttribute(k, k === 'position' ? pos : k === 'normal' ? nrm : a);
  geo.setIndex(src.index); for (const g of src.groups) geo.addGroup(g.start, g.count, g.materialIndex);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { ...m, hull: { geo, mats: m.hull.mats, pivot: m.hull.pivot } } as BakedModel;
}
