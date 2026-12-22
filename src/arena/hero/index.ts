/** 아레나 영웅 모형 목록 */
import * as THREE from 'three';
import { Forge } from './forge';
import { paint, type Live, type Look } from './paint';
import { figureOf, type Frame, type Rig } from './rig';
import type { Suit } from './stage';
import type { Moves } from './actor';
import { lennox, lennoxMoves } from './lennox';
import { charon, charonMoves } from './charon';
import { halvar, halvarMoves } from './halvar';
import { ion, ionMoves } from './ion';
import { teres, teresMoves } from './teres';
import { zarkan, zarkanMoves } from './zarkan';
import { exma, exmaMoves } from './exma';
import { bran, branMoves } from './bran';
import { skadi, skadiMoves } from './skadi';
import { cecilia, ceciliaMoves } from './cecilia';
import { tonica, tonicaMoves } from './tonica';
import { ursha, urshaMoves } from './ursha';
import { valkyrie, valkyrieMoves } from './valkyrie';
import { SOLDIERS } from './soldiers';
import { velo, veloMoves, type Mats } from './velo';

export interface Design { frame: Frame; build: (f: Forge, m: Mats) => void; moves: Moves; /** 화면 속 키(m) */ tall: number }
export const DESIGNS: Record<string, Design> = {
  vlo_knight: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.06, 1.02], calf: [1.06, 1.02] } }, build: velo, moves: veloMoves, tall: 9.6 },
  lnx_suit: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.04, 1.12], thigh: [1.02, 1.08], calf: [1.06, 1.12] }, hand: 'open' }, build: lennox, moves: lennoxMoves, tall: 9.4 },
  cha_hero: { frame: { bones: { upperarm: [1.12, 1.12], lowerarm: [1.16, 1.08], hand: [1.1, 1.1], thigh: [1.06, 1], calf: [1.08, 0.96], spine_02: [1.05, 1.06], spine_03: [1.04, 1.1] }, hand: 'open' }, build: charon, moves: charonMoves, tall: 10.8 },
  hlv_hero: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.05, 1.02], calf: [1.05, 1.02] } }, build: halvar, moves: halvarMoves, tall: 9.6 },
  ion_hero: { frame: { bones: { upperarm: [1.04, 0.94], lowerarm: [1.08, 0.9], thigh: [1.08, 0.94], calf: [1.12, 0.9] } }, build: ion, moves: ionMoves, tall: 9.6 },
  tr_hero: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.02, 1.1], thigh: [0.98, 1.06], calf: [0.98, 1.05] } }, build: teres, moves: teresMoves, tall: 9.4 },
  zrk_hero: { frame: { bones: { upperarm: [1, 1.32], lowerarm: [1, 1.35], spine_03: [1.03, 1.12], thigh: [1, 1.16], calf: [1, 1.14] }, hand: 'fist' }, build: zarkan, moves: zarkanMoves, tall: 9.8 },
  exm_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.96], calf: [1.12, 0.96], upperarm: [1.06, 1], lowerarm: [1.04, 0.95] } }, build: exma, moves: exmaMoves, tall: 9.9 },
  brn_colossus: { frame: { bones: { clavicle: [1.35, 1.1], upperarm: [0.95, 1], lowerarm: [1.02, 1], thigh: [0.82, 1], calf: [0.86, 1], neck_01: [0.55, 1], Head: [1, 0.7] } }, build: bran, moves: branMoves, tall: 11.6 },
  ska_hero: { frame: { sex: 'f', bones: { upperarm: [1.04, 1], lowerarm: [1.04, 1], thigh: [1.08, 1], calf: [1.1, 1] } }, build: skadi, moves: skadiMoves, tall: 9.3 },
  cc_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.98], calf: [1.12, 0.98], upperarm: [1.05, 1.02], lowerarm: [1.04, 1] } }, build: cecilia, moves: ceciliaMoves, tall: 9.9 },
  tn_hero: { frame: { bones: { upperarm: [1.08, 0.86], lowerarm: [1.12, 0.84], hand: [1.05, 0.92], thigh: [1.1, 0.84], calf: [1.14, 0.84], neck_01: [1.25, 0.8] } }, build: tonica, moves: tonicaMoves, tall: 9.9 },
  urs_hero: { frame: { bones: { upperarm: [1.1, 0.98], lowerarm: [1.16, 0.96], thigh: [1.06, 1], calf: [1.08, 0.98], neck_01: [1.2, 0.9] }, hand: 'open' }, build: ursha, moves: urshaMoves, tall: 10.2 },
  v07_hero: { frame: { sex: 'f', bones: { upperarm: [1.06, 1.12], lowerarm: [1.05, 1.12], thigh: [1.07, 1.1], calf: [1.1, 1.12] } }, build: valkyrie, moves: valkyrieMoves, tall: 9.4 },
};
/** 병사도 미리 보기와 굽기에서 같은 틀을 쓴다 */
export const designOf = (id: string): Design => DESIGNS[id] ?? SOLDIERS[id];
const made = new Map<string, Suit>();
/** 한 벌을 짓는다 (한 번 지으면 나눠 쓴다) */
export function suitOf(R: Rig, id: string, fine = 1): Suit {
  const key = `${id}|${fine}`, old = made.get(key); if (old) return old;
  const D = designOf(id), fig = figureOf(R, D.frame), looks: Array<[THREE.Material, Look]> = [], f = new Forge(fig, fine);
  D.build(f, (l) => { const m = new THREE.MeshBasicMaterial(); looks.push([m, l]); return m; });
  const { geo, mats, tris } = f.done(), order = mats.map((m) => looks.find(([q]) => q === m)![1]);
  const s: Suit = { fig, geo, tris, looks: order, mats: (live: Live) => order.map((l) => paint(l, live)) }; made.set(key, s); return s;
}
