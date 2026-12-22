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
import { fornax, fornaxMoves } from './fornax';
import { grida, gridaMoves } from './grida';
import { kshir, kshirMoves } from './kshir';
import { canon, canonMoves } from './canon';
import { orr, orrMoves } from './orr';
import { reshape, type Habit, type Shape } from './physique';
import { SOLDIERS } from './soldiers';
import { velo, veloMoves, type Mats } from './velo';

export interface Design { frame: Frame; build: (f: Forge, m: Mats) => void; moves: Moves; /** 화면 속 키 */ tall: number; /** 체형과 버릇 (physique.ts) */ shape?: Shape; habit?: Habit }
export const DESIGNS: Record<string, Design> = {
  vlo_knight: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.06, 1.02], calf: [1.06, 1.02] } }, build: velo, moves: veloMoves, tall: 10.5,
    shape: { clavicle: [1.1, 1.06], spine_03: [1.02, 1.12, 1.06], spine_01: [1, 0.95], thigh: [1.06, 1.02], calf: [1.08, 1], Head: [1, 0.9] }, habit: { arms: 0.06, spread: 0.05 } },
  lnx_suit: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.04, 1.12], thigh: [1.02, 1.08], calf: [1.06, 1.12] }, hand: 'open' }, build: lennox, moves: lennoxMoves, tall: 9.4,
    shape: { clavicle: [1.1, 1.1], pelvis: [1, 1.1], spine_01: [0.96, 1.18], spine_02: [0.96, 1.18], spine_03: [0.98, 1.18], upperarm: [0.94, 1.16], lowerarm: [0.95, 1.14], thigh: [0.9, 1.14], calf: [0.9, 1.14], Head: [1, 1.04] }, habit: { arms: 0.1, spread: 0.08 } },
  cha_hero: { frame: { bones: { upperarm: [1.12, 1.12], lowerarm: [1.16, 1.08], hand: [1.1, 1.1], thigh: [1.06, 1], calf: [1.08, 0.96], spine_02: [1.05, 1.06], spine_03: [1.04, 1.1] }, hand: 'open' }, build: charon, moves: charonMoves, tall: 12.3,
    shape: { clavicle: [1.2, 1.1], spine_02: [1.04, 1.1], spine_03: [1.1, 1.22], upperarm: [1.12, 1.14], lowerarm: [1.16, 1.14], hand: [1.2, 1.2], thigh: [0.92, 1.12], calf: [0.9, 1.1], Head: [1, 0.88] }, habit: { hunch: 0.34, arms: 0.14, spread: 0.12 } },
  hlv_hero: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.05, 1.02], calf: [1.05, 1.02] } }, build: halvar, moves: halvarMoves, tall: 10.2,
    shape: { clavicle: [1.08, 1.05], spine_03: [1.02, 1.1, 1.08], thigh: [1.04, 1.02], calf: [1.05, 1.02], Head: [1, 0.93] }, habit: { spread: 0.06, arms: 0.05 } },
  ion_hero: { frame: { bones: { upperarm: [1.04, 0.94], lowerarm: [1.08, 0.9], thigh: [1.08, 0.94], calf: [1.12, 0.9] } }, build: ion, moves: ionMoves, tall: 8.7,
    shape: { clavicle: [0.88, 0.9], pelvis: [1, 0.9], spine_01: [1, 0.84], spine_02: [1, 0.84], spine_03: [0.98, 0.86], upperarm: [1.04, 0.88], lowerarm: [1.08, 0.88], thigh: [1.02, 0.88], calf: [1.06, 0.86], Head: [1, 1.02] }, habit: { hunch: 0.05 } },
  tr_hero: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.02, 1.1], thigh: [0.98, 1.06], calf: [0.98, 1.05] } }, build: teres, moves: teresMoves, tall: 8.8,
    shape: { clavicle: [0.93, 0.94], spine_01: [0.98, 0.9], spine_02: [0.98, 0.9], spine_03: [0.98, 0.92], upperarm: [0.97, 0.9], lowerarm: [0.98, 0.9], thigh: [0.98, 0.92], calf: [0.98, 0.92], Head: [1, 1.05] }, habit: { hunch: 0.1 } },
  zrk_hero: { frame: { bones: { upperarm: [1, 1.32], lowerarm: [1, 1.35], spine_03: [1.03, 1.12], thigh: [1, 1.16], calf: [1, 1.14] }, hand: 'fist' }, build: zarkan, moves: zarkanMoves, tall: 11.0,
    shape: { clavicle: [1.22, 1.12], pelvis: [1, 0.94], spine_01: [1, 0.96], spine_02: [1.02, 1.08], spine_03: [1.06, 1.26, 1.14], upperarm: [1.04, 1.12], lowerarm: [1.06, 1.1], hand: [1.1, 1.12], thigh: [0.96, 1.04], calf: [0.95, 1], Head: [1, 0.86] }, habit: { hunch: -0.12, arms: 0.16, spread: 0.12 } },
  exm_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.96], calf: [1.12, 0.96], upperarm: [1.06, 1], lowerarm: [1.04, 0.95] } }, build: exma, moves: exmaMoves, tall: 11.0,
    shape: { clavicle: [0.98, 0.95], spine_01: [1.04, 0.84], spine_02: [1.04, 0.86], spine_03: [1.02, 0.94], neck_01: [1.18, 0.9], upperarm: [1.04, 0.92], lowerarm: [1.08, 0.9], thigh: [1.12, 0.9], calf: [1.16, 0.9], Head: [1, 0.86] }, habit: { hunch: -0.06 } },
  brn_colossus: { frame: { bones: { clavicle: [1.35, 1.1], upperarm: [0.95, 1], lowerarm: [1.02, 1], thigh: [0.82, 1], calf: [0.86, 1], neck_01: [0.55, 1], Head: [1, 0.7] } }, build: bran, moves: branMoves, tall: 14.0,
    shape: { clavicle: [1.12, 1.08], pelvis: [1, 1.12], spine_01: [1, 1.14], spine_02: [1, 1.14], spine_03: [1.04, 1.2, 1.12], upperarm: [1.04, 1.16], lowerarm: [1.06, 1.18], thigh: [0.94, 1.18], calf: [0.92, 1.2], foot: [1.1, 1.15], Head: [1, 0.85] }, habit: { spread: 0.12, arms: 0.1 } },
  ska_hero: { frame: { sex: 'f', bones: { upperarm: [1.04, 1], lowerarm: [1.04, 1], thigh: [1.08, 1], calf: [1.1, 1] } }, build: skadi, moves: skadiMoves, tall: 8.4,
    shape: { clavicle: [0.92, 0.94], spine_01: [0.98, 0.9], spine_02: [0.98, 0.9], spine_03: [0.98, 0.92], upperarm: [0.98, 0.92], lowerarm: [0.98, 0.92], thigh: [0.98, 0.94], calf: [0.98, 0.94], Head: [1, 1.06] }, habit: { hunch: 0.14, spread: 0.05 } },
  cc_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.98], calf: [1.12, 0.98], upperarm: [1.05, 1.02], lowerarm: [1.04, 1] } }, build: cecilia, moves: ceciliaMoves, tall: 10.0,
    shape: { clavicle: [1.08, 1.04], spine_01: [1, 0.94], spine_03: [1.02, 1.06], thigh: [1.06, 0.98], calf: [1.08, 0.98], Head: [1, 0.92] }, habit: { hunch: -0.05 } },
  tn_hero: { frame: { bones: { upperarm: [1.08, 0.86], lowerarm: [1.12, 0.84], hand: [1.05, 0.92], thigh: [1.1, 0.84], calf: [1.14, 0.84], neck_01: [1.25, 0.8] } }, build: tonica, moves: tonicaMoves, tall: 11.4,
    shape: { clavicle: [0.94, 0.92], pelvis: [1, 0.88], spine_01: [1.06, 0.8], spine_02: [1.06, 0.82], spine_03: [1.04, 0.86], neck_01: [1.2, 0.9], upperarm: [1.08, 0.9], lowerarm: [1.12, 0.9], thigh: [1.12, 0.92], calf: [1.16, 0.92], Head: [1, 0.92] }, habit: { hunch: 0.08 } },
  urs_hero: { frame: { bones: { upperarm: [1.1, 0.98], lowerarm: [1.16, 0.96], thigh: [1.06, 1], calf: [1.08, 0.98], neck_01: [1.2, 0.9] }, hand: 'open' }, build: ursha, moves: urshaMoves, tall: 11.6,
    shape: { clavicle: [1.04, 0.95], spine_01: [1.06, 0.82], spine_02: [1.06, 0.86], spine_03: [1.02, 0.96], neck_01: [1.15, 0.95], upperarm: [1.14, 0.94], lowerarm: [1.2, 0.94], hand: [1.15, 1.15], thigh: [1.08, 0.94], calf: [1.1, 0.92], Head: [1, 0.96] }, habit: { hunch: 0.2, arms: 0.08, spread: 0.06 } },
  v07_hero: { frame: { sex: 'f', bones: { upperarm: [1.06, 1.12], lowerarm: [1.05, 1.12], thigh: [1.07, 1.1], calf: [1.1, 1.12] } }, build: valkyrie, moves: valkyrieMoves, tall: 9.2,
    shape: { clavicle: [1.08, 1.05], pelvis: [1, 1.06], spine_01: [0.98, 1.08], spine_02: [0.98, 1.1], spine_03: [1, 1.12], upperarm: [0.95, 1.08], lowerarm: [0.96, 1.08], thigh: [0.94, 1.1], calf: [0.93, 1.1], Head: [1, 1.02] }, habit: { arms: 0.05, spread: 0.07 } },
  fnx_hero: { frame: { bones: { upperarm: [0.98, 1.2], lowerarm: [1, 1.22], hand: [1.1, 1.1], thigh: [0.86, 1.2], calf: [0.88, 1.2], neck_01: [0.7, 1.1], spine_02: [1, 1.12], spine_03: [1, 1.16] } }, build: fornax, moves: fornaxMoves, tall: 11.5,
    shape: { clavicle: [1.16, 1.08], pelvis: [1, 1.24], spine_01: [1, 1.32], spine_02: [1, 1.28], spine_03: [1.02, 1.24], upperarm: [1, 1.16], lowerarm: [1.02, 1.18], hand: [1.1, 1.12], thigh: [0.96, 1.16], calf: [0.95, 1.18], foot: [1.05, 1.1], Head: [1, 1.06] }, habit: { spread: 0.14, arms: 0.14 } },
  grd_hero: { frame: { sex: 'f', bones: { upperarm: [1, 1.12], lowerarm: [1.02, 1.12], thigh: [1, 1.1], calf: [1, 1.12], spine_03: [1, 1.05] } }, build: grida, moves: gridaMoves, tall: 10.3,
    shape: { clavicle: [1.12, 1.06], pelvis: [1, 1.12], spine_01: [0.98, 1.14], spine_02: [0.98, 1.14], spine_03: [1, 1.14, 1.08], upperarm: [0.98, 1.1], lowerarm: [1, 1.1], thigh: [0.97, 1.08], calf: [0.97, 1.1], Head: [1, 1] }, habit: { spread: 0.08, arms: 0.08 } },
  ksh_hero: { frame: { bones: { upperarm: [1.14, 0.96], lowerarm: [1.2, 0.96], hand: [1.1, 1.05], thigh: [1.04, 0.96], calf: [1.06, 0.94], neck_01: [1.15, 0.9], spine_01: [1, 0.86] } }, build: kshir, moves: kshirMoves, tall: 9.6,
    shape: { clavicle: [1.12, 0.98], pelvis: [1, 0.92], spine_01: [1.02, 0.82], spine_02: [1.02, 0.9], spine_03: [1.02, 1.06, 1.12], neck_01: [1.2, 0.94], upperarm: [1.16, 0.96], lowerarm: [1.24, 0.98], hand: [1.15, 1.12], thigh: [1, 0.98], calf: [1.02, 0.94], Head: [1, 1.04] }, habit: { hunch: 0.42, arms: 0.16, spread: 0.12 } },
  cn_hero: { frame: { bones: { upperarm: [1.04, 0.94], lowerarm: [1.06, 0.92], thigh: [1.08, 0.94], calf: [1.1, 0.94], neck_01: [1.3, 0.8] } }, build: canon, moves: canonMoves, tall: 11,
    shape: { clavicle: [1.02, 0.96], spine_01: [1.04, 0.88], spine_02: [1.04, 0.9], spine_03: [1.02, 0.98], neck_01: [1.2, 0.9], upperarm: [1.04, 0.94], lowerarm: [1.06, 0.92], thigh: [1.1, 0.92], calf: [1.12, 0.92], Head: [1, 0.94] }, habit: { hunch: -0.04 } },
  orr_hero: { frame: { bones: { upperarm: [1.06, 0.92], lowerarm: [1.08, 0.9], thigh: [1.06, 0.92], calf: [1.08, 0.9] } }, build: orr, moves: orrMoves, tall: 10.6,
    shape: { clavicle: [0.98, 0.95], spine_01: [1.02, 0.9], spine_02: [1.02, 0.9], spine_03: [1.02, 0.96], upperarm: [1.06, 0.92], lowerarm: [1.08, 0.92], thigh: [1.06, 0.94], calf: [1.08, 0.92], Head: [1, 1] }, habit: { hunch: 0.06 } },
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
  const B = D.shape ? reshape(R, D.frame, D.shape, fig, geo, D.moves) : null;
  const s: Suit = { ...(B ?? { fig, geo }), habit: D.habit, tris, looks: order, mats: (live: Live) => order.map((l) => paint(l, live)) }; made.set(key, s); return s;
}
