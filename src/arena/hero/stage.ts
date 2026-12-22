/** 영웅 모형 하나를 살아 움직이는 물체로: 재질·뼈·그물을 묶는다 */
import * as THREE from 'three';
import type { Figure } from './rig';
import type { Live, Look } from './paint';
import type { Moves } from './actor';
import type { Habit } from './physique';

export interface Suit { fig: Figure; geo: THREE.BufferGeometry; mats: (live: Live) => THREE.Material[]; tris: number; looks?: Look[]; /** 체형을 바꾼 몸: 옮겨 적은 동작 · 정수리 높이 · 굵기 · 버릇 */ moves?: Moves; top?: number; wide?: (bone: string) => number; habit?: Habit }
export interface Doll { root: THREE.Group; mesh: THREE.SkinnedMesh; bones: THREE.Bone[]; live: Live }

export function dollOf(s: Suit, live: Live): Doll {
  const { fig } = s, bones = fig.names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(fig.restP[i]); b.quaternion.copy(fig.restQ[i]); return b; });
  fig.parent.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); });
  fig.rig.fingers.forEach((i, k) => bones[i].quaternion.fromArray(fig.rig.head.fingers[fig.hand][k]));
  const mesh = new THREE.SkinnedMesh(s.geo, s.mats(live)), root = new THREE.Group(); root.add(bones[0], mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones, fig.inv)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.bindMode = THREE.AttachedBindMode;
  return { root, mesh, bones, live };
}
