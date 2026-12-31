/**
 * 아레나 영웅의 뼈대. scripts/models/bakeArenaRig.mjs 가 구운 rig.bin (Quaternius Universal Animation Library 1·2, CC0) 을 읽는다.
 * 공간: 위 +y, 앞 +z, 영웅의 왼쪽 +x, 키 약 1.83. 화면에 세울 때 앞을 +x 로 돌린다.
 */
import * as THREE from 'three';

type Ref = [string, number, number];
interface MeshHead { lo: number[]; size: number[]; rest?: number[][]; parts: Array<{ pos: Ref; si: Ref; sw: Ref; ix: Ref }> }
interface Head { bones: string[]; parent: number[]; restP: number[]; restQ: number[]; body: string[]; fingers: Record<'open' | 'fist', number[][]>; meshes: Record<'m' | 'f', MeshHead>; clips: Array<{ name: string; n: number; loop: number; sec: number; q: Ref; p: Ref }> }
export interface Clip { name: string; n: number; loop: boolean; sec: number; q: Int16Array; p: Float32Array }
export interface Rig { head: Head; clips: Map<string, Clip>; get(r: Ref): Uint8Array | Uint16Array | Int16Array | Float32Array; /** 움직이는 뼈 → 뼈 번호 */ body: number[]; fingers: number[] }

export function readRig(buf: ArrayBuffer): Rig {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, base = 4 + n + (4 - (4 + n) % 4) % 4;
  const T = { Uint8Array, Uint16Array, Int16Array, Float32Array } as unknown as Record<string, new (b: ArrayBuffer, o: number, l: number) => Uint8Array>;
  const get = (r: Ref) => new T[r[0]](buf, base + r[1], r[2]);
  const body = head.body.map((x) => head.bones.indexOf(x));
  return { head, get, body, fingers: head.bones.map((_, i) => i).filter((i) => i > 0 && !body.includes(i)), clips: new Map(head.clips.map((c) => [c.name, { name: c.name, n: c.n, loop: !!c.loop, sec: c.sec, q: get(c.q) as unknown as Int16Array, p: still(get(c.p) as unknown as Float32Array, !!c.loop, c.name === 'death' ? 9 : 0.34) }])) };
}
/** 앞으로 나아가는 동작은 제자리로 당긴다 (움직이는 것은 규칙이 정한다). 처음과 끝의 어긋난 만큼만 빼서 몸의 쏠림은 남긴다 */
function still(p: Float32Array, loop: boolean, far: number): Float32Array {
  const o = p.slice(), n = p.length / 3, e = (n - 1) * 3;
  for (let i = 0; i < n; i++) for (const c of [0, 2]) o[i * 3 + c] = p[i * 3 + c] - (loop ? 0 : p[c] + (p[e + c] - p[c]) * i / (n - 1) - (c ? -0.05 : 0));
  // 크게 내딛는 동작도 규칙이 정한 자리에서 많이 벗어나지 않게 부드럽게 줄인다
  for (let i = 0; i < n; i++) { const l = Math.hypot(o[i * 3], o[i * 3 + 2]), k = l > 1e-4 ? far * Math.tanh(l / far) / l : 1; o[i * 3] *= k; o[i * 3 + 2] *= k; }
  return o;
}
let rig: Rig | null = null, loading: Promise<Rig> | null = null;
export const rigNow = (): Rig | null => rig;
export function loadRig(url = `${import.meta.env.BASE_URL}assets3d/arena/rig.bin`): Promise<Rig> {
  loading ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`rig ${r.status}`); return r.arrayBuffer(); }).then((b) => (rig = readRig(b))).catch((e) => { loading = null; throw e; });
  return loading;
}

/** 몸매: 뼈마다 [길이, 굵기 옆, 굵기 앞뒤]. 길이는 그 뼈에서 다음 뼈까지 */
export interface Frame { sex?: 'm' | 'f'; bones?: Record<string, [number, number, number?]>; hand?: 'open' | 'fist' }

/** 몸매대로 다시 세운 뼈대와 살갗 (처음 자세) */
export interface Figure {
  rig: Rig; names: string[]; parent: number[];
  /** 부모 기준 처음 자리와 회전, 전체 기준 처음 행렬 */
  restP: THREE.Vector3[]; restQ: THREE.Quaternion[]; world: THREE.Matrix4[]; inv: THREE.Matrix4[];
  at(bone: string): THREE.Vector3;
  id(bone: string): number;
  /** 살갗: 자리·뼈 번호·무게·면 */
  skin: Array<{ pos: Float32Array; si: Uint8Array; sw: Uint8Array; ix: Uint16Array }>;
  hand: 'open' | 'fist';
}
const V = () => new THREE.Vector3();
const AXIS: Record<string, string> = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', clavicle: 'upperarm', upperarm: 'lowerarm', lowerarm: 'hand', hand: 'middle_01', thigh: 'calf', calf: 'foot', foot: 'ball' };
const side = (n: string) => n.match(/_[lr]$/)?.[0] ?? '';
export const nextBone = (n: string): string | null => { const s = side(n), k = AXIS[s ? n.slice(0, -2) : n]; return k ? k + s : null; };

export function figureOf(R: Rig, F: Frame): Figure {
  const H = R.head, names = H.bones, N = names.length, id = (b: string) => { const i = names.indexOf(b); if (i < 0) throw new Error(`뼈 없음 ${b}`); return i; };
  const M = H.meshes[F.sex ?? 'm'], Q0 = names.map((_, i) => new THREE.Quaternion().fromArray(H.restQ, i * 4)), P0 = names.map((_, i) => V().fromArray(H.restP, i * 3));
  const one = new THREE.Vector3(1, 1, 1), tree = (P: THREE.Vector3[]) => { const W: THREE.Matrix4[] = []; for (let i = 0; i < N; i++) { const m = new THREE.Matrix4().compose(P[i], Q0[i], one); W.push(H.parent[i] < 0 ? m : m.premultiply(W[H.parent[i]])); } return W; };
  const W0 = tree(P0);
  // 여자 몸은 뼈 자리가 다르다: 뼈 방향은 그대로 두고 자리만 맞춘다
  if (M.rest) for (let i = 0; i < N; i++) { const p = H.parent[i], w = V().fromArray(M.rest[i]); P0[i].copy(p < 0 ? w : w.applyMatrix4(W0[p].clone().invert())); W0[i].copy(new THREE.Matrix4().compose(P0[i], Q0[i], one)); if (p >= 0) W0[i].premultiply(W0[p]); }
  const kOf = (i: number): [number, number, number] => { const n = names[i], s = side(n), k = F.bones?.[n] ?? (s ? F.bones?.[n.slice(0, -2)] : undefined); return k ? [k[0], k[1], k[2] ?? k[1]] : [1, 1, 1]; };
  // 뼈 길이: 자식의 자리를 늘린다. 손가락은 손 굵기를 따른다
  const restP = P0.map((p, i) => { const q = p.clone(), par = H.parent[i]; if (par < 0) return q; const nx = nextBone(names[par]), [len, w] = kOf(par); if (nx === names[i]) q.multiplyScalar(len); else if (/index|middle|ring|pinky|thumb/.test(names[i])) q.multiplyScalar(kOf(id(`hand${side(names[i])}`))[1]); else if (/clavicle|thigh/.test(names[i])) q.multiplyScalar(w); return q; });
  let world = tree(restP);
  // 다리가 길어지면 골반이 그만큼 높아진다 (발바닥은 늘 땅에)
  const drop = V().setFromMatrixPosition(world[id('foot_l')]).y - V().setFromMatrixPosition(W0[id('foot_l')]).y * (kOf(id('foot_l'))[1]);
  restP[id('pelvis')].add(V().set(0, -drop, 0).applyQuaternion(Q0[0].clone().invert())); world = tree(restP);
  const inv0 = W0.map((m) => m.clone().invert()), inv = world.map((m) => m.clone().invert());
  const at0 = (i: number) => V().setFromMatrixPosition(W0[i]);
  // 뼈마다 '원래 자리 → 새 자리' 옮기기: 뼈 축 방향은 길이, 둘레는 굵기만큼
  const move = names.map((n, i) => {
    const nx = nextBone(n), [len, wx, wz] = kOf(i), a = at0(i), dir = nx ? at0(id(nx)).sub(a).normalize() : V().set(0, 1, 0);
    const z = V().set(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), x = V().crossVectors(dir, z), B = new THREE.Matrix4().makeBasis(x, dir, z);
    const S = B.clone().multiply(new THREE.Matrix4().makeScale(wx, nx ? len : (wx + wz) / 2, wz)).multiply(B.clone().invert());
    if (/index|middle|ring|pinky|thumb/.test(n)) S.makeScale(...new THREE.Vector3().setScalar(kOf(id(`hand${side(n)}`))[1]).toArray());
    const local = new THREE.Matrix4().makeTranslation(a.x, a.y, a.z).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
    return world[i].clone().multiply(inv0[i]).multiply(local);
  });
  const skin = M.parts.map((g) => {
    const q = R.get(g.pos), si = R.get(g.si) as Uint8Array, sw = R.get(g.sw) as Uint8Array, n = q.length / 3, pos = new Float32Array(n * 3), v = V(), a = V(), t = V();
    for (let i = 0; i < n; i++) { v.set(...[0, 1, 2].map((c) => M.lo[c] + q[i * 3 + c] / 65535 * M.size[c]) as [number, number, number]); a.set(0, 0, 0); for (let c = 0; c < 4; c++) { const w = sw[i * 4 + c]; if (w) a.addScaledVector(t.copy(v).applyMatrix4(move[si[i * 4 + c]]), w / 255); } a.toArray(pos, i * 3); }
    return { pos, si, sw, ix: R.get(g.ix) as Uint16Array };
  });
  return { rig: R, names, parent: H.parent, restP, restQ: Q0, world, inv, at: (b) => V().setFromMatrixPosition(world[id(b)]), id, skin, hand: F.hand ?? 'fist' };
}

/** 손대지 않은 뼈대(남자 몸)에서 그 뼈의 처음 자리. 동작에 적어 둔 손 자리(자루·칼날)가 이 기준이다 */
export function restAt(R: Rig, bone: string): THREE.Vector3 {
  const H = R.head, p = V(), q = new THREE.Quaternion(); let i = H.bones.indexOf(bone); if (i < 0) throw new Error(`뼈 없음 ${bone}`);
  for (; i >= 0; i = H.parent[i]) p.applyQuaternion(q.fromArray(H.restQ, i * 4)).add(V().fromArray(H.restP, i * 3));
  return p;
}

/** 자세 한 장: 움직이는 뼈의 회전과 골반 자리(처음 자세에서 얼마나 옮겼나) */
export interface Stance { q: Float32Array; p: THREE.Vector3 }
export const newStance = (R: Rig): Stance => ({ q: new Float32Array(R.body.length * 4), p: V() });
/** 동작의 sec 초 자리를 읽는다 */
export function sample(R: Rig, c: Clip, sec: number, out: Stance): Stance {
  const span = c.loop ? c.n : c.n - 1, u = c.loop ? ((sec / c.sec) % 1 + 1) % 1 * span : Math.min(1, Math.max(0, sec / c.sec)) * span, a = Math.min(c.n - 1, Math.floor(u)), b = c.loop ? (a + 1) % c.n : Math.min(c.n - 1, a + 1), f = u - a, n = R.body.length;
  for (let k = 0; k < n; k++) mixQ(c.q, (a * n + k) * 4, c.q, (b * n + k) * 4, f, out.q, k * 4, 1 / 32767);
  const P = c.p; out.p.set(P[a * 3] + (P[b * 3] - P[a * 3]) * f, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * f, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f);
  return out;
}
/** 자세를 넘기는 동안 쓰는 섞기: from(멈춘 자세)에서 to(움직이는 자세)로. 가까운 쪽으로만 돌면 to 가 반 바퀴를 지나는 순간 도는 쪽이 뒤집혀 팔이 한 장면에 넘어간다.
 *  way 에 지난 장면의 to 를 적어 두고 그 흐름을 따라가며 처음 잡은 쪽으로 끝까지 돈다. fresh: 넘기기 시작한 첫 장면 */
export function glide(from: Stance, to: Stance, f: number, way: Float32Array, fresh: boolean): void {
  const A = from.q, B = to.q; for (let k = 0; k < B.length; k += 4) {
    const ref = fresh ? A : way, s = ref[k] * B[k] + ref[k + 1] * B[k + 1] + ref[k + 2] * B[k + 2] + ref[k + 3] * B[k + 3] < 0 ? -1 : 1; for (let c = 0; c < 4; c++) way[k + c] = B[k + c] * s;
    const d = Math.max(-1, Math.min(1, A[k] * way[k] + A[k + 1] * way[k + 1] + A[k + 2] * way[k + 2] + A[k + 3] * way[k + 3])), h = Math.acos(d), n = Math.sin(h), far = d < 0 && n > 1e-3, e = far ? Math.sin((1 - f) * h) / n : 1 - f, g = far ? Math.sin(f * h) / n : f; let l = 0;
    for (let c = 0; c < 4; c++) { B[k + c] = A[k + c] * e + way[k + c] * g; l += B[k + c] ** 2; } l = 1 / (Math.sqrt(l) || 1); for (let c = 0; c < 4; c++) B[k + c] *= l;
  }
  to.p.lerpVectors(from.p, to.p, f);
}
function mixQ(A: ArrayLike<number>, i: number, B: ArrayLike<number>, j: number, f: number, o: Float32Array, k: number, s: number): void {
  const d = A[i] * B[j] + A[i + 1] * B[j + 1] + A[i + 2] * B[j + 2] + A[i + 3] * B[j + 3] < 0 ? -f : f, e = 1 - f;
  const x = A[i] * e + B[j] * d, y = A[i + 1] * e + B[j + 1] * d, z = A[i + 2] * e + B[j + 2] * d, w = A[i + 3] * e + B[j + 3] * d, l = 1 / (Math.hypot(x, y, z, w) || 1); void s;
  o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l;
}
/** a 를 b 쪽으로 f 만큼. mask: 뼈마다 곱하는 값 */
export function blend(a: Stance, b: Stance, f: number, mask?: Float32Array): void {
  if (f <= 0) return;
  for (let k = 0; k < a.q.length / 4; k++) { const w = mask ? f * mask[k] : f; if (w > 0) mixQ(a.q, k * 4, b.q, k * 4, w, a.q, k * 4, 1); }
  a.p.lerp(b.p, mask ? f * mask[0] : f);
}
