/** 일꾼(smith.worker.ts)이 지은 모형을 담아 보내고 푸는 꾸러미. 숫자 묶음은 베끼지 않고 통째로 넘긴다 */
import * as THREE from 'three';
import type { Look } from './paint';
import type { Reel } from './troops';

/** kind: 영웅의 몸 · 괴수의 몸 · 병사의 움직임 표. rig: 뼈대 자료의 주소 */
export interface Job { n: number; kind: 'hero' | 'beast' | 'reel'; id: string; fine: number; error: number; rig: string }
type Nums = Float32Array | Uint8Array | Uint16Array | Uint32Array;
export interface Crate { ix: Nums; attrs: Array<[name: string, array: Nums, size: number, normalized: boolean]>; groups: Array<[number, number, number]>; ball: [number, number, number, number] }
export interface Body { geo: Crate; shade?: Crate; looks: Look[]; tris: number }
export type Film = Omit<Reel, 'tex'> & { rows: Float32Array };
export type Reply = { n: number; body?: Body; film?: Film; fail?: string };

export function crate(g: THREE.BufferGeometry): Crate {
  const s = g.boundingSphere!;
  return { ix: g.index!.array as Nums, attrs: Object.entries(g.attributes).map(([k, a]) => [k, a.array as Nums, a.itemSize, a.normalized]), groups: g.groups.map((q) => [q.start, q.count, q.materialIndex ?? 0]), ball: [s.center.x, s.center.y, s.center.z, s.radius] };
}
export function uncrate(c: Crate): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(c.ix, 1)); for (const [k, a, z, n] of c.attrs) g.setAttribute(k, new THREE.BufferAttribute(a, z, n));
  for (const q of c.groups) g.addGroup(...q); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.ball[0], c.ball[1], c.ball[2]), c.ball[3]); return g;
}
/** 넘겨줄 묶음들 (같은 것을 두 번 넘기면 오류가 난다) */
export const freight = (r: Reply): ArrayBuffer[] => [...new Set([r.body?.geo, r.body?.shade].flatMap((c) => (c ? [c.ix, ...c.attrs.map((a) => a[1])] : [])).concat(r.film ? [r.film.rows] : []).map((a) => a.buffer as ArrayBuffer))];
