/** 아레나 영웅 모형 목록 */
import * as THREE from 'three';
import { Forge } from './forge';
import { paint, type Live, type Look } from './paint';
import { figureOf, type Frame, type Rig } from './rig';
import type { Suit } from './stage';
import type { Moves } from './actor';
import { velo, veloMoves, type Mats } from './velo';

export interface Design { frame: Frame; build: (f: Forge, m: Mats) => void; moves: Moves; /** 화면 속 키(m) */ tall: number }
export const DESIGNS: Record<string, Design> = {
  vlo_knight: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.06, 1.02], calf: [1.06, 1.02] } }, build: velo, moves: veloMoves, tall: 9.6 },
};
const made = new Map<string, Suit>();
/** 한 벌을 짓는다 (한 번 지으면 나눠 쓴다) */
export function suitOf(R: Rig, id: string, fine = 1): Suit {
  const key = `${id}|${fine}`, old = made.get(key); if (old) return old;
  const D = DESIGNS[id], fig = figureOf(R, D.frame), looks: Array<[THREE.Material, Look]> = [], f = new Forge(fig, fine);
  D.build(f, (l) => { const m = new THREE.MeshBasicMaterial(); looks.push([m, l]); return m; });
  const { geo, mats, tris } = f.done(), order = mats.map((m) => looks.find(([q]) => q === m)![1]);
  const s: Suit = { fig, geo, tris, mats: (live: Live) => order.map((l) => paint(l, live)) }; made.set(key, s); return s;
}
