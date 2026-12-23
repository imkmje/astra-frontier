/** 영웅 모형 하나를 살아 움직이는 물체로: 재질·뼈·그물을 묶는다 */
import * as THREE from 'three';
import type { Figure } from './rig';
import type { Live, Look } from './paint';
import type { Moves } from './actor';
import type { Habit, Stand } from './physique';

/** 손 모양: 쉬는 손 · 주먹 · 편 손 · 갈퀴 손, 숫자는 쥔 자루의 반지름(m) */
export type HandSpec = 'rest' | 'fist' | 'open' | 'claw' | number;
/** 두 손의 모양. k: 무기에 견준 손 크기, grip: 왼손이 자루를 잡을 때의 반지름 */
export interface Hands { r?: HandSpec; l?: HandSpec; k?: number; grip?: number }
export interface Suit { fig: Figure; geo: THREE.BufferGeometry; /** 그림자만 드리우는 성근 몸 (lean.ts). 없으면 몸이 스스로 드리운다 */ shade?: THREE.BufferGeometry; mats: (live: Live) => THREE.Material[]; tris: number; looks?: Look[]; /** 체형을 바꾼 몸: 옮겨 적은 동작 · 정수리 높이 · 굵기 · 버릇 */ moves?: Moves; top?: number; wide?: (bone: string) => number; habit?: Habit; hands?: Hands; /** 서 있는 자세 (physique.ts) */ stand?: Stand; /** 맞았을 때 밀리는 정도: 보통 1, 가벼우면 크고 무거우면 작다 (index.ts 가 몸집에서 셈한다) */ give?: number }
export interface Doll { root: THREE.Group; mesh: THREE.SkinnedMesh; bones: THREE.Bone[]; live: Live; /** 규칙의 상태 0~1: 자리를 박음 · 그늘의 층 · 두 몸이 함께 · 대변이한 몸 · 왼쪽과 오른쪽 접시에 쌓인 무게 (부품이 읽는다) */ mood: { post: number; shade: number; both: number; mutate: number; panL: number; panR: number }; /** 왼손이 자루를 쥔 정도 0~1. 음수면 그만큼 손을 편다 */ grasp?: (w: number) => void }

const D2R = Math.PI / 180, FING = ['index', 'middle', 'ring', 'pinky'] as const;
type Curl = [number, number, number];
/** 손가락 넷의 마디 굽힘(도) · 엄지 [굽힘 셋, 손바닥 쪽으로 모음] · 벌림 */
interface Shape5 { f: Curl[]; t: [number, number, number, number]; spread: number }
const SHAPES: Record<string, Shape5> = {
  rest: { f: [[16, 26, 14], [22, 32, 18], [28, 38, 22], [34, 42, 26]], t: [14, 12, 14, -6], spread: 0 },
  open: { f: [[4, 8, 5], [3, 7, 5], [6, 10, 6], [10, 13, 8]], t: [-4, 4, 6, -14], spread: 5 },
  fist: { f: [[84, 98, 62], [86, 98, 62], [88, 98, 62], [90, 98, 62]], t: [44, 30, 44, -6], spread: 0 },
  claw: { f: [[10, 56, 46], [8, 60, 48], [10, 58, 48], [14, 54, 44]], t: [2, 30, 40, -12], spread: 8 },
};
/** 자루를 감싼 손: 손바닥 안쪽 [손끝 쪽 0.087, 손바닥 아래 0.023] 을 지나는 자루에 닿을 때까지 마디를 차례로 굽힌다 */
function wrap(fig: Figure, r: number, k: number): Shape5 {
  const H = fig.rig.head, P = (n: string) => { const i = H.bones.indexOf(n); return [H.restP[i * 3], H.restP[i * 3 + 1], H.restP[i * 3 + 2]]; }, pad = 0.0095 * k, keep = r + pad, C = [0.087, 0.023], MAX = [90, 100, 78];
  const far = (ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, u = Math.min(1, Math.max(0, ((C[0] - ax) * dx + (C[1] - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(ax + dx * u - C[0], ay + dy * u - C[1]); };
  const f = FING.map((n) => {
    const L2 = P(`${n}_03_r`)[1], L = [P(`${n}_02_r`)[1] * k, L2 * k, L2 * 0.8 * k], out: number[] = []; let x = P(`${n}_01_r`)[1] * k, y = 0, A = 0;
    for (let j = 0; j < 3; j++) {
      let a = 0; for (let t = 2; t <= MAX[j]; t += 2) { const c = (A + t) * D2R, bx = x + Math.cos(c) * L[j], by = y + Math.sin(c) * L[j]; if (far(x, y, bx, by) < keep || (j && bx < x && by < 0.016 * k)) break; a = t; }
      out.push(a); A += a; x += Math.cos(A * D2R) * L[j]; y += Math.sin(A * D2R) * L[j];
    }
    return out as Curl;
  });
  const wide = Math.min(1, Math.max(0, (r - 0.012) / 0.02));
  return { f, t: [42 - 12 * wide, 26 - 6 * wide, 32 - 10 * wide, -8], spread: 0 };
}
/** 한 손의 손가락 뼈 번호와 그 모양의 회전 */
function handOf(fig: Figure, side: 'l' | 'r', spec: HandSpec, k: number): { ids: number[]; q: THREE.Quaternion[] } {
  const S = typeof spec === 'number' ? wrap(fig, spec, k) : SHAPES[spec], sg = side === 'l' ? -1 : 1, ids: number[] = [], q: THREE.Quaternion[] = [], e = new THREE.Euler();
  const put = (n: string, x: number, y = 0, z = 0) => { const i = fig.names.indexOf(`${n}_${side}`); if (i < 0) return; ids.push(i); q.push(fig.restQ[i].clone().multiply(new THREE.Quaternion().setFromEuler(e.set(x * D2R, y * D2R * sg, z * D2R * sg, 'ZYX')))); };
  FING.forEach((n, f) => { put(`${n}_01`, S.f[f][0], 0, S.spread * (f - 1.2)); put(`${n}_02`, S.f[f][1]); put(`${n}_03`, S.f[f][2]); });
  put('thumb_01', S.t[0], S.t[3] * 1.4, S.t[3]); put('thumb_02', S.t[1]); put('thumb_03', S.t[2]);
  return { ids, q };
}

export function dollOf(s: Suit, live: Live): Doll {
  const { fig } = s, bones = fig.names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(fig.restP[i]); b.quaternion.copy(fig.restQ[i]); return b; });
  fig.parent.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); });
  // 손: 정해 주지 않으면 오른손은 자루를 쥐고 왼손은 쉰다. 두 손 무기를 잡으면 왼손도 감아쥔다
  const hs: Hands = s.hands ?? (fig.hand === 'open' ? { r: 'rest', l: 'rest' } : {}), k = hs.k ?? 1; let grasp: Doll['grasp'];
  if (fig.rig.fingers.length) {
    const R = handOf(fig, 'r', hs.r ?? 0.017, k), L = handOf(fig, 'l', hs.l ?? 'rest', k), G = handOf(fig, 'l', hs.grip ?? (typeof hs.r === 'number' ? hs.r : 0.017), k);
    R.ids.forEach((i, n) => bones[i].quaternion.copy(R.q[n])); L.ids.forEach((i, n) => bones[i].quaternion.copy(L.q[n]));
    const O = handOf(fig, 'l', 'open', k); let was = 0; grasp = (w) => { const f = Math.abs(w) < 0.02 ? 0 : w > 0.98 ? 1 : w; if (f === was) return; was = f; L.ids.forEach((i, n) => bones[i].quaternion.copy(L.q[n]).slerp((f < 0 ? O : G).q[n], Math.abs(f))); };
  }
  const mesh = new THREE.SkinnedMesh(s.geo, s.mats(live)), root = new THREE.Group(); root.add(bones[0], mesh); root.updateMatrixWorld(true);
  // 묶는 틀을 함께 넘긴다: 넘기지 않으면 지금 자세(굽힌 손가락)가 처음 자세로 굳어 손가락이 펴진 채 남는다
  mesh.bind(new THREE.Skeleton(bones, fig.inv), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.bindMode = THREE.AttachedBindMode;
  return { root, mesh, bones, live, grasp, mood: { post: 0, shade: 0, both: 0, mutate: 0, panL: 0, panR: 0 } };
}
