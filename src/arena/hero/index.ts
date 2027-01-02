/** 아레나 영웅 모형 목록 */
import * as THREE from 'three';
import { Forge } from './forge';
import { paint, type Live, type Look } from './paint';
import { figureOf, type Figure, type Frame, type Rig } from './rig';
import type { Hands, Suit } from './stage';
import type { Moves } from './actor';
import { lennox, lennoxMoves } from './lennox';
import { charon, charonMoves } from './charon';
import { halvar, halvarMoves } from './halvar';
import { ion, ionMoves } from './ion';
import { teres, teresMoves } from './teres';
import { zarkan, zarkanMoves, ZRK_READY } from './zarkan';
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
import { loco, locoMoves, locoShape } from './loco';
import { ruen, ruenMoves } from './ruen';
import { nox, noxMoves } from './nox';
import { vespa, vespaMoves } from './vespa';
import { kecht, kechtMoves } from './kecht';
import { janu, januMoves } from './janu';
import { ironclad, ironcladMoves } from './ironclad';
import { miro, miroMoves } from './miro';
import { silla, sillaMoves } from './silla';
import { seraph, seraphMoves } from './seraph';
import { odra, odraMoves } from './odra';
import { oyeon, oyeonDroop, oyeonMoves } from './oyeon';
import { helia, heliaMoves, heliaShape } from './helia';
import { selin, selinMoves } from './selin';
import { aurea, aureaMoves, aureaShape } from './aurea';
import { borea, boreaMoves } from './borea';
import { igna, ignaMoves } from './igna';
import { logan, loganMoves, loganShape } from './logan';
import { morgan, morganMoves, morganShape } from './morgan';
import { arche, archeMoves, archeShape } from './arche';
import { aster, asterMoves, asterShape } from './aster';
import { echo, echoMoves, echoShape } from './echo';
import { evan, evanMoves, evanShape } from './evan';
import { grit, gritMoves, gritShape } from './grit';
import { linnea, linneaMoves, linneaShape } from './linnea';
import { magna, magnaMoves, magnaShape } from './magna';
import { maren, marenMoves, marenShape } from './maren';
import { rien, rienMoves, rienShape } from './rien';
import { kaya, kayaMoves, kayaShape } from './kaya';
import { tamar, tamarMoves, tamarShape } from './tamar';
import { rahun, rahunMoves, rahunShape } from './rahun';
import { muyoung, muyoungMoves, muyoungShape } from './muyoung';
import { sigur, sigurMoves, sigurShape } from './sigur';
import { marta, martaMoves, martaShape } from './marta';
import { volkova, volkovaMoves, volkovaShape } from './volkova';
import { veil, veilMoves, veilShape } from './veil';
import { viator, viatorMoves, viatorShape } from './viator';
import { nadir, nadirMoves, nadirShape } from './nadir';
import { velken, velkenMoves, velkenShape } from './velken';
import { hagen, hagenMoves, hagenShape } from './hagen';
import { ivar, ivarMoves, ivarShape } from './ivar';
import { meridia, meridiaMoves, meridiaShape } from './meridia';
import { nubi, nubiMoves, nubiShape } from './nubi';
import { rael, raelMoves, raelShape } from './rael';
import { riko, rikoMoves, rikoShape } from './riko';
import { arae, araeMoves, araeShape, araeStance } from './arae';
import { calix, calixMoves, calixShape } from './calix';
import { doha, dohaMoves, dohaShape } from './doha';
import { tarae, taraeHabit, TARAE_ID, taraeMoves, taraeShape } from './tarae';
import { vesper, vesperMoves, vesperShape } from './vesper';
import { lethe, letheMoves, letheShape } from './lethe';
import { mos, mosMoves, mosShape } from './mos';
import { dor, dorMoves, dorShape } from './dor';
import { irma, irmaMoves, irmaShape } from './irma';
import { reshape, type Habit, type Shape, type Stand } from './physique';
import { SOLDIERS } from './soldiers';
import { velo, veloMoves, type Mats } from './velo';

export interface Design { frame: Frame; build: (f: Forge, m: Mats) => void; moves: Moves; /** 화면 속 키 */ tall: number; /** 체형과 버릇 (physique.ts) */ shape?: Shape; habit?: Habit; /** 손 모양 (stage.ts) */ hands?: Hands; /** 서 있는 자세 (physique.ts) */ stand?: Stand; /** 적일 때 테두리 빛의 세기 (보통 0.16). 옅은 색 갑옷은 붉은 빛이 묻혀 더 세게 준다 */ foe?: number; /** 쏘는 병사의 총구: 달린 뼈와 처음 자세의 자리 (troops.ts 의 tipOf) */ muzzle?: { bone: string; at: [number, number, number] } }
export const DESIGNS: Record<string, Design> = {
  vlo_knight: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.06, 1.02], calf: [1.06, 1.02] } }, build: velo, moves: veloMoves, tall: 10.8,
    shape: { clavicle: [1.14, 1.06], neck_01: [1.12, 1], spine_01: [1, 0.92], spine_02: [1.02, 1], spine_03: [1.04, 1.14, 1.12], upperarm: [1.02, 1.04], thigh: [1.1, 1], calf: [1.13, 0.98], Head: [1, 0.88] }, habit: { hunch: -0.1, arms: 0.08, spread: 0.05 } },
  lnx_suit: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.04, 1.12], thigh: [1.02, 1.08], calf: [1.06, 1.12] }, hand: 'open' }, build: lennox, moves: lennoxMoves, tall: 10.0,
    shape: { clavicle: [1.06, 1.06], neck_01: [1.1, 1], pelvis: [1, 1.02], spine_01: [1, 1.02], spine_02: [1, 1.08], spine_03: [1, 1.14], upperarm: [1, 1.08], lowerarm: [1.02, 1.08], thigh: [1.08, 0.96], calf: [1.12, 1], Head: [1, 0.9] }, habit: { arms: 0.08, spread: 0.06 } , hands: { r: 'open', l: 'open' } },
  cha_hero: { frame: { bones: { upperarm: [1.12, 1.12], lowerarm: [1.16, 1.08], hand: [1.1, 1.1], thigh: [1.06, 1], calf: [1.08, 0.96], spine_02: [1.05, 1.06], spine_03: [1.04, 1.1] }, hand: 'open' }, build: charon, moves: charonMoves, tall: 12.8,
    shape: { clavicle: [1.18, 1.1], neck_01: [1.25, 1], spine_01: [1.04, 0.94], spine_02: [1.06, 1], spine_03: [1.1, 1.18], upperarm: [1.24, 1.04], lowerarm: [1.36, 1.06], hand: [1.24, 1.24], thigh: [1.04, 0.98], calf: [1.08, 0.98], Head: [1, 0.88] }, habit: { hunch: -0.14, arms: 0.1, spread: 0.06 } , hands: { r: 'claw', l: 'claw' } ,
    // 평소에는 허리를 세우고 무겁게 선다. 싸울 때만 몸을 낮춘다
    stand: { calm: 'idle', ready: { spine_01: [-0.2, 0, 0], spine_02: [-0.22, 0, 0], spine_03: [-0.14, 0, 0], Head: [0.2, 0, 0] } } },
  hlv_hero: { frame: { bones: { upperarm: [1, 1.05], thigh: [1.05, 1.02], calf: [1.05, 1.02] } }, build: halvar, moves: halvarMoves, tall: 10.4,
    shape: { clavicle: [1.1, 1.08], neck_01: [0.92, 1.22], pelvis: [1, 1.08], spine_01: [1, 1.1], spine_02: [1, 1.12], spine_03: [1.02, 1.16, 1.14], upperarm: [1, 1.1], lowerarm: [1, 1.12], thigh: [1.04, 1.08], calf: [1.05, 1.12], foot: [1.05, 1.1], Head: [1, 0.92] }, habit: { spread: 0.08, arms: 0.07 }, stand: { ready: { spine_01: [-0.18, 0, 0], spine_02: [-0.2, 0, 0], spine_03: [-0.12, 0, 0], Head: [0.14, 0, 0] } } },
  ion_hero: { frame: { bones: { upperarm: [1.04, 0.94], lowerarm: [1.08, 0.9], thigh: [1.08, 0.94], calf: [1.12, 0.9] } }, build: ion, moves: ionMoves, tall: 10.2,
    shape: { clavicle: [0.88, 0.86], pelvis: [1, 0.86], spine_01: [1.04, 0.76], spine_02: [1.04, 0.78], spine_03: [1, 0.82], neck_01: [1.25, 0.88], upperarm: [1.12, 0.82], lowerarm: [1.22, 0.8], hand: [1.1, 0.95], thigh: [1.12, 0.84], calf: [1.2, 0.8], Head: [1, 0.92] }, habit: { hunch: 0.05, run: [0.4, -0.1] } , hands: { l: 0.014 } },
  tr_hero: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.02, 1.1], thigh: [0.98, 1.06], calf: [0.98, 1.05] } }, build: teres, moves: teresMoves, tall: 9.8,
    shape: { clavicle: [0.98, 0.95], neck_01: [1.35, 0.95], spine_01: [1, 0.86], spine_02: [1, 0.88], spine_03: [1, 0.96, 1.04], upperarm: [1.12, 0.9], lowerarm: [1.2, 0.92], hand: [1.14, 1.16], thigh: [1.04, 0.92], calf: [1.08, 0.9], Head: [1, 0.96] }, habit: { hunch: 0.1, run: [0.12, 0.05], arms: 0.06 } },
  zrk_hero: { frame: { bones: { upperarm: [1, 1.32], lowerarm: [1, 1.35], spine_03: [1.03, 1.12], thigh: [1, 1.16], calf: [1, 1.14] }, hand: 'fist' }, build: zarkan, moves: zarkanMoves, tall: 13.4,
    shape: { clavicle: [1.3, 1.14], pelvis: [1, 0.86], spine_01: [1.02, 0.86], spine_02: [1.02, 1.02], spine_03: [1.08, 1.34, 1.2], upperarm: [1.1, 1.2], lowerarm: [1.2, 1.2], hand: [1.2, 1.24], thigh: [1.18, 1], calf: [1.22, 0.96], Head: [1, 0.8] }, habit: { hunch: -0.2, arms: 0.18, spread: 0.12 }, hands: { r: 'fist', l: 'fist' },
    stand: { calm: 'idle', shift: 0.4, ready: ZRK_READY } }, // 싸움 자세의 두 주먹이 얼굴을 가리지 않게 턱 아래로
  exm_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.96], calf: [1.12, 0.96], upperarm: [1.06, 1], lowerarm: [1.04, 0.95] } }, build: exma, moves: exmaMoves, tall: 12.7,
    shape: { clavicle: [1.04, 0.92], neck_01: [1.36, 0.86], pelvis: [1, 0.94], spine_01: [1.1, 0.76], spine_02: [1.08, 0.8], spine_03: [1.04, 0.92], upperarm: [1.1, 0.88], lowerarm: [1.16, 0.86], thigh: [1.26, 0.88], calf: [1.32, 0.86], Head: [1, 0.8] }, habit: { hunch: -0.08 } },
  brn_colossus: { frame: { bones: { clavicle: [1.35, 1.1], upperarm: [0.95, 1], lowerarm: [1.02, 1], thigh: [0.82, 1], calf: [0.86, 1], neck_01: [0.55, 1], Head: [1, 0.7] } }, build: bran, moves: branMoves, tall: 14.8,
    shape: { clavicle: [1.12, 1.08], pelvis: [1, 1.12], spine_01: [1, 1.14], spine_02: [1, 1.14], spine_03: [1.04, 1.2, 1.12], upperarm: [1.04, 1.16], lowerarm: [1.06, 1.18], thigh: [0.94, 1.18], calf: [0.92, 1.2], foot: [1.1, 1.15], Head: [1, 0.85] }, habit: { spread: 0.12, arms: 0.1 } ,
    stand: { breath: 0.4 } },
  ska_hero: { frame: { sex: 'f', bones: { upperarm: [1.04, 1], lowerarm: [1.04, 1], thigh: [1.08, 1], calf: [1.1, 1] } }, build: skadi, moves: skadiMoves, tall: 9.2,
    shape: { clavicle: [0.94, 0.94], spine_01: [1, 0.86], spine_02: [1, 0.88], spine_03: [1, 0.92], upperarm: [1.02, 0.94], lowerarm: [1.04, 0.95], thigh: [1.1, 0.96], calf: [1.12, 0.96], Head: [1, 0.96] }, habit: { hunch: 0.06, run: [0.1, 0], spread: 0.05 },
    // 석궁을 허벅지에서 떼어 명치 앞에 비껴 든다 (왼손이 앞 손잡이에 닿게)
    stand: { pose: { upperarm_r: [-0.35, 0, -0.1], lowerarm_r: [-0.85, 0, 0] }, ready: { upperarm_r: [-0.35, 0, -0.1], lowerarm_r: [-0.6, 0, 0] } } },
  cc_hero: { frame: { sex: 'f', bones: { thigh: [1.1, 0.98], calf: [1.12, 0.98], upperarm: [1.05, 1.02], lowerarm: [1.04, 1] } }, build: cecilia, moves: ceciliaMoves, tall: 11.7,
    shape: { clavicle: [1.06, 1], neck_01: [1.28, 0.9], pelvis: [1, 0.95], spine_01: [1.08, 0.82], spine_02: [1.06, 0.88], spine_03: [1.04, 1], upperarm: [1.08, 0.92], lowerarm: [1.12, 0.92], thigh: [1.22, 0.92], calf: [1.28, 0.9], Head: [1, 0.82] }, habit: { hunch: -0.08 } , hands: { l: 'fist' } },
  tn_hero: { frame: { bones: { upperarm: [1.08, 0.86], lowerarm: [1.12, 0.84], hand: [1.05, 0.92], thigh: [1.1, 0.84], calf: [1.14, 0.84], neck_01: [1.25, 0.8] } }, build: tonica, moves: tonicaMoves, tall: 12.0,
    shape: { clavicle: [0.96, 0.9], pelvis: [1, 0.84], spine_01: [1.08, 0.74], spine_02: [1.08, 0.76], spine_03: [1.04, 0.82], neck_01: [1.35, 0.86], upperarm: [1.24, 0.84], lowerarm: [1.42, 0.82], hand: [1.2, 1.08], thigh: [1.14, 0.88], calf: [1.2, 0.86], Head: [1, 0.88] }, habit: { hunch: 0.06 } ,
    // 지휘자: 지휘봉 든 오른손은 내리고 왼손은 뒷짐. 전투 대기에는 왼팔을 반쯤 접어 든다
    stand: { calm: 'idle', run: 'idle', move: true, pose: { upperarm_l: [0.3, 0, 0], lowerarm_l: [0.2, 0, -1.2] }, ready: { upperarm_l: [0.5, 0, 0], lowerarm_l: [-0.7, 0, 0] } } },
  urs_hero: { frame: { bones: { upperarm: [1.1, 0.98], lowerarm: [1.16, 0.96], thigh: [1.06, 1], calf: [1.08, 0.98], neck_01: [1.2, 0.9] }, hand: 'open' }, build: ursha, moves: urshaMoves, tall: 11.8,
    shape: { clavicle: [1.04, 0.95], spine_01: [1.06, 0.82], spine_02: [1.06, 0.88], spine_03: [1.02, 1, 1.08], neck_01: [1.32, 0.98], upperarm: [1.18, 0.94], lowerarm: [1.28, 0.95], hand: [1.24, 1.24], thigh: [1.08, 0.94], calf: [1.1, 0.92], Head: [1, 0.94] }, habit: { hunch: 0.12, run: [0.5, 0.35], arms: 0.1, spread: 0.06 } , hands: { r: 'claw', l: 'claw' } ,
    stand: { calm: 'idle' } },
  v07_hero: { frame: { sex: 'f', bones: { upperarm: [1.06, 1.12], lowerarm: [1.05, 1.12], thigh: [1.07, 1.1], calf: [1.1, 1.12] } }, build: valkyrie, moves: valkyrieMoves, tall: 9.7,
    shape: { clavicle: [1.02, 1.02], neck_01: [1.12, 1], pelvis: [1, 1], spine_01: [1, 0.96], spine_02: [1, 1], spine_03: [1, 1.06], upperarm: [1, 1.02], lowerarm: [1, 1.02], thigh: [1.08, 1], calf: [1.12, 1.02], Head: [1, 0.9] }, habit: { arms: 0.04, spread: 0.06 },
    // 소총을 골반에서 떼어 배 앞에 비껴 든다 (왼손이 총열덮개를 밑에서 받치게)
    stand: { pose: { upperarm_r: [-0.35, 0, -0.1], lowerarm_r: [-0.8, 0, 0] }, ready: { upperarm_r: [-0.35, 0, -0.1], lowerarm_r: [-0.55, 0, 0] } } },
  fnx_hero: { frame: { bones: { upperarm: [0.98, 1.2], lowerarm: [1, 1.22], hand: [1.1, 1.1], thigh: [0.86, 1.2], calf: [0.88, 1.2], neck_01: [0.7, 1.1], spine_02: [1, 1.12], spine_03: [1, 1.16] } }, build: fornax, moves: fornaxMoves, tall: 11.2,
    shape: { clavicle: [1.2, 1.1], neck_01: [1.15, 1.05], pelvis: [1, 1.18], spine_01: [1, 1.2], spine_02: [1.02, 1.24], spine_03: [1.04, 1.3], upperarm: [1.02, 1.16], lowerarm: [1.04, 1.2], hand: [1.1, 1.14], thigh: [1.04, 1.1], calf: [1.05, 1.12], foot: [1.05, 1.1], Head: [1, 0.96] }, habit: { hunch: -0.12, spread: 0.12, arms: 0.14 } },
  grd_hero: { frame: { sex: 'f', bones: { upperarm: [1, 1.12], lowerarm: [1.02, 1.12], thigh: [1, 1.1], calf: [1, 1.12], spine_03: [1, 1.05] } }, build: grida, moves: gridaMoves, tall: 10.4, foe: 0.42,
    shape: { clavicle: [1.12, 1.08], pelvis: [1, 1.14], spine_01: [1, 1.16], spine_02: [1, 1.16], spine_03: [1, 1.16, 1.12], neck_01: [0.96, 1.12], upperarm: [1, 1.12], lowerarm: [1.02, 1.12], thigh: [1.02, 1.1], calf: [1.03, 1.14], foot: [1.04, 1.08], Head: [1, 0.97] }, habit: { spread: 0.09, arms: 0.08 }, stand: { ready: { spine_01: [-0.18, 0, 0], spine_02: [-0.2, 0, 0], spine_03: [-0.12, 0, 0], Head: [0.14, 0, 0] } } },
  ksh_hero: { frame: { bones: { upperarm: [1.14, 0.96], lowerarm: [1.2, 0.96], hand: [1.1, 1.05], thigh: [1.04, 0.96], calf: [1.06, 0.94], neck_01: [1.15, 0.9], spine_01: [1, 0.86] } }, build: kshir, moves: kshirMoves, tall: 10.8,
    shape: { clavicle: [1.12, 0.98], pelvis: [1, 0.92], spine_01: [1.02, 0.82], spine_02: [1.02, 0.9], spine_03: [1.04, 1.1, 1.18], neck_01: [1.4, 0.98], upperarm: [1.2, 0.98], lowerarm: [1.32, 1], hand: [1.24, 1.24], thigh: [1.06, 0.98], calf: [1.08, 0.94], Head: [1, 0.98] }, habit: { hunch: -0.32, chin: 0.5, run: [0, -0.25], arms: 0.16, spread: 0.12 } , hands: { r: 'claw', l: 'claw' } },
  cn_hero: { frame: { bones: { upperarm: [1.04, 0.94], lowerarm: [1.06, 0.92], thigh: [1.08, 0.94], calf: [1.1, 0.94], neck_01: [1.3, 0.8] } }, build: canon, moves: canonMoves, tall: 12.4,
    shape: { clavicle: [1.06, 0.95], neck_01: [1.36, 0.86], pelvis: [1, 0.94], spine_01: [1.1, 0.8], spine_02: [1.08, 0.84], spine_03: [1.04, 0.95], upperarm: [1.1, 0.9], lowerarm: [1.14, 0.88], thigh: [1.26, 0.88], calf: [1.3, 0.86], Head: [1, 0.82] }, habit: { hunch: -0.08 } ,
    hands: { r: 0.009 },
    // 기록관: 깃펜 든 오른손은 내리고 왼팔은 장부를 끼듯 허리 앞에 접는다. 전투 대기에는 왼팔을 반쯤 접어 든다
    stand: { calm: 'idle', pose: { upperarm_l: [-0.1, 0, 0], lowerarm_l: [-0.85, 0, -0.95] }, ready: { upperarm_l: [0.8, 0, 0], lowerarm_l: [-0.75, 0, 0] } } },
  orr_hero: { frame: { bones: { upperarm: [1.06, 0.92], lowerarm: [1.08, 0.9], thigh: [1.06, 0.92], calf: [1.08, 0.9] } }, build: orr, moves: orrMoves, tall: 11.0,
    shape: { clavicle: [0.98, 0.92], pelvis: [1, 0.9], spine_01: [1.05, 0.8], spine_02: [1.05, 0.82], spine_03: [1.02, 0.9], neck_01: [1.25, 0.9], upperarm: [1.16, 0.86], lowerarm: [1.26, 0.84], hand: [1.1, 1], thigh: [1.14, 0.88], calf: [1.2, 0.84], Head: [1, 0.92] }, habit: { hunch: 0.05 } },
  // 루엔(공생): 갑피가 덮인 어깨와 팔뚝이 굵은 다부진 사내. 지팡이를 세워 짚고 선다
  ru_hero: { frame: { bones: { upperarm: [1, 1.08], lowerarm: [1.02, 1.1], thigh: [1.02, 1.04], calf: [1.02, 1.04] } }, build: ruen, moves: ruenMoves, tall: 11.3,
    shape: { clavicle: [1.05, 1.02], neck_01: [1.04, 1.06], pelvis: [1, 1.0], spine_01: [1, 0.98], spine_02: [1.01, 1.03], spine_03: [1.02, 1.09, 1.05], upperarm: [1.02, 1.05], lowerarm: [1.06, 1.12], hand: [1.08, 1.1], thigh: [1.05, 1.02], calf: [1.07, 1.02], Head: [1, 0.93] }, habit: { hunch: 0.07, arms: 0.05, spread: 0.05 },
    hands: { r: 0.02, l: 'rest' }, stand: { calm: 'idle', breath: 1.1 } },
  lc_hero: { frame: { bones: { upperarm: [1, 1.14], lowerarm: [1.02, 1.16], hand: [1.06, 1.06], thigh: [0.94, 1.12], calf: [0.94, 1.12], neck_01: [0.85, 1.08], spine_02: [1, 1.08], spine_03: [1, 1.1] } }, build: loco, moves: locoMoves, tall: 10.6,
    shape: locoShape, habit: { hunch: 0.08, spread: 0.1, arms: 0.1 }, hands: { r: 0.02 } },
  // 베스파: 기생 군락의 여왕. 마르고 곧은 몸. 싸울 때는 기생체가 감긴 오른 팔뚝을 앞으로 든다
  ves_hero: { frame: { sex: 'f', bones: { thigh: [1.08, 0.97], calf: [1.1, 0.95], upperarm: [1.03, 0.97], lowerarm: [1.04, 0.95], neck_01: [1.08, 0.95] } }, build: vespa, moves: vespaMoves, tall: 9.8,
    shape: { clavicle: [1, 0.97], neck_01: [1.06, 0.95], pelvis: [1, 0.96], spine_01: [1.03, 0.88], spine_02: [1.03, 0.92], spine_03: [1.02, 0.98], thigh: [1.08, 0.95], calf: [1.12, 0.94], Head: [1, 0.88] }, habit: { hunch: -0.05, arms: 0.05, spread: -0.07 },
    hands: { r: 'claw', l: 'rest' }, stand: { calm: 'idle', ready: { upperarm_r: [-0.35, 0, -0.08], lowerarm_r: [-0.95, 0, 0.1], lowerarm_l: [-0.25, 0, 0] } } },
  // 녹스: 태양족의 그늘지기. 키가 크고 마른 몸에 곧은 등. 싸울 때는 왼 손바닥을 내밀어 검은 해를 얹는다
  nox_hero: { frame: { bones: { upperarm: [1.04, 0.96], lowerarm: [1.06, 0.94], thigh: [1.08, 0.96], calf: [1.1, 0.96], neck_01: [1.2, 0.86] } }, build: nox, moves: noxMoves, tall: 11.6,
    shape: { clavicle: [1.08, 1], neck_01: [1.22, 0.92], pelvis: [1, 0.94], spine_01: [1.06, 0.84], spine_02: [1.06, 0.9], spine_03: [1.04, 1.04], upperarm: [1.06, 0.94], lowerarm: [1.1, 0.92], thigh: [1.2, 0.92], calf: [1.24, 0.9], Head: [1, 0.86] }, habit: { hunch: -0.06, arms: 0.04 },
    hands: { r: 'open', l: 'rest' },
    stand: { calm: 'idle' } },
  // 케흐트: 허물 벗는 자. 어깨가 넓고 구부정하며, 껍질이 덧자란 팔뚝이 굵고 길다. 싸울 때는 두 팔을 몸 앞에 반쯤 든다
  kt_hero: { frame: { bones: { clavicle: [1.08, 1.05], upperarm: [1.04, 1.08], lowerarm: [1.06, 1.16], hand: [1.1, 1.1], thigh: [1.02, 1.02], calf: [1.04, 1], spine_03: [1, 1.06] }, hand: 'open' }, build: kecht, moves: kechtMoves, tall: 12.4,
    shape: { clavicle: [1.16, 1.08], neck_01: [1.2, 1.02], pelvis: [1, 0.98], spine_01: [1.02, 0.92], spine_02: [1.03, 1], spine_03: [1.04, 1.14, 1.1], upperarm: [1.1, 1.06], lowerarm: [1.18, 1.16], hand: [1.18, 1.2], thigh: [1.1, 0.98], calf: [1.13, 0.97], Head: [1, 1.02] }, habit: { hunch: 0.24, arms: 0.13, spread: 0.08 },
    hands: { r: 'rest', l: 'rest' }, stand: { calm: 'idle', breath: 1.2, ready: { spine_02: [0.06, 0, 0], upperarm_r: [-0.35, 0, -0.08], lowerarm_r: [-0.75, 0.2, 0] } } },
  // 야누: 마르고 큰 몸에 결정 머리. 두 몸이 반쯤 겹쳐 서 있다
  jn_hero: { frame: { hand: 'open', bones: { thigh: [1.06, 0.98], calf: [1.08, 0.96] } }, build: janu, moves: januMoves, tall: 11.9,
    shape: { clavicle: [1.06, 1], neck_01: [1.2, 0.92], spine_02: [1.04, 0.92], thigh: [1.12, 0.96], calf: [1.14, 0.95] }, habit: { hunch: -0.04, arms: 0.05 },
    hands: { r: 'open', l: 'open' },
    // 싸울 때는 두 손바닥을 허리 앞에 들어 두 세계를 저울질하듯 선다
    stand: { calm: 'idle', ready: { upperarm_l: [0.42, 0, -0.06], lowerarm_l: [0.05, 0, 0], upperarm_r: [-0.3, 0, -0.06], lowerarm_r: [-0.75, 0.15, 0] } } },
  // 아이언클레드: 떡 벌어진 노병. 두꺼운 공성 갑옷
  icl_hero: { frame: { bones: { upperarm: [1, 1.12], lowerarm: [1.02, 1.12], thigh: [0.98, 1.1], calf: [0.98, 1.1] } }, build: ironclad, moves: ironcladMoves, tall: 11.2,
    shape: { clavicle: [1.12, 1.08], spine_02: [1, 1.08], spine_03: [1.02, 1.16, 1.1], upperarm: [1, 1.12], thigh: [1, 1.1], calf: [1.02, 1.08] }, hands: { r: 'fist', l: 'rest' }, stand: { calm: 'idle', breath: 0.8 } },
  // 미로: 호리호리한 유리 몸과 접힌 별밤 옷. 가볍게 짝다리를 짚고 고개를 갸웃한다. 평소에는 오른 손바닥 위에 유리 조각을 띄우고 왼손은 허리 뒤에 둔다
  mr_hero: { frame: { sex: 'f', bones: { thigh: [1.08, 0.94], calf: [1.1, 0.92], upperarm: [1.04, 0.94], lowerarm: [1.05, 0.92] } }, build: miro, moves: miroMoves, tall: 9.6,
    shape: { clavicle: [0.96, 0.94], neck_01: [1.1, 0.94], pelvis: [1, 0.92], spine_01: [1.03, 0.84], spine_02: [1.03, 0.88], spine_03: [1.01, 0.94], upperarm: [1.04, 0.92], lowerarm: [1.08, 0.94], thigh: [1.1, 0.93], calf: [1.13, 0.92], Head: [1, 0.94] }, habit: { hunch: -0.05, arms: 0.05, spread: -0.06 },
    hands: { r: 'rest', l: 'rest' },
    stand: { calm: 'shieldIdle', breath: 1.1, shift: 1.3, pose: { spine_02: [0, 0, 0.04], spine_03: [0, 0.06, 0.03], Head: [0.03, 0, -0.15], upperarm_r: [-0.25, 0.1, -0.12], lowerarm_r: [-1.12, -0.1, 0], hand_r: [-0.35, 0, 0], upperarm_l: [0.72, 0.1, 0.05], lowerarm_l: [0, 0.3, 0] }, ready: { Head: [0, 0, -0.12], upperarm_l: [-0.12, 0, 0.04], lowerarm_l: [-0.6, 0, 0], upperarm_r: [-0.05, 0, -0.08], lowerarm_r: [-0.6, 0, 0] } } },
  // 실라: 실을 뒤집어쓴 여인의 윗몸에 거미의 배와 여덟 다리
  sl_hero: { frame: { sex: 'f', hand: 'open', bones: { upperarm: [1.06, 0.94], lowerarm: [1.1, 0.9], hand: [1.1, 0.96], neck_01: [1.15, 0.86] } }, build: silla, moves: sillaMoves, tall: 11.6,
    shape: { clavicle: [0.96, 0.94], neck_01: [1.16, 0.9], pelvis: [1, 0.88], spine_01: [1.08, 0.78], spine_02: [1.07, 0.82], spine_03: [1.03, 0.9], upperarm: [1.08, 0.88], lowerarm: [1.16, 0.88], hand: [1.12, 0.92], Head: [1, 0.96] }, habit: { hunch: -0.05 },
    hands: { r: 'open', l: 'open' },
    // 두 손은 늘 허리 앞에 들고 보이지 않는 실을 고른다
    stand: { calm: 'idle', move: true, breath: 1.1, shift: 0, pose: { spine_03: [0.02, 0, 0], upperarm_l: [0, 0, 0.16], lowerarm_l: [-1.45, -0.85, 0], hand_l: [0.8, 0, 0], upperarm_r: [0.1, 0, -0.14], lowerarm_r: [-0.3, 0.1, 0], hand_r: [0.3, 0, 0] }, ready: { upperarm_l: [-0.2, 0, -0.1], lowerarm_l: [-0.9, -0.35, 0], hand_l: [0.7, 0, 0], upperarm_r: [-0.3, 0, 0.1], lowerarm_r: [-0.95, 0.35, 0], hand_r: [0.7, 0, 0] } } },
  // 세라프: 조종사. 등에 비행 날개를 멘다
  srp_hero: { frame: { sex: 'f', bones: { upperarm: [1.02, 1.04], lowerarm: [1.03, 1.02], thigh: [1.07, 1.03], calf: [1.1, 1.02] } }, build: seraph, moves: seraphMoves, tall: 9.8,
    shape: { clavicle: [1.02, 1], neck_01: [1.12, 0.98], pelvis: [1, 0.96], spine_01: [1.02, 0.88], spine_02: [1.02, 0.94], spine_03: [1.01, 1.0], upperarm: [1.03, 0.98], lowerarm: [1.04, 0.98], thigh: [1.08, 0.97], calf: [1.11, 0.98], Head: [1, 0.97] }, habit: { hunch: -0.04, arms: 0.05, spread: -0.06 },
    hands: { l: 'rest' }, stand: { calm: 'idle', shift: 1.3, pose: { spine_03: [0, 0.05, 0.02], Head: [0, -0.06, -0.05], upperarm_l: [0.28, 0, 0.3], lowerarm_l: [-0.5, 0, -1.05] }, ready: { upperarm_r: [-0.2, 0, -0.06], lowerarm_r: [-0.5, 0, 0], upperarm_l: [-0.1, 0, 0.1], lowerarm_l: [-0.45, 0, 0] } } },
  // 오드라: 돌 껍질을 두른 늙은 굴의 어미
  odr_hero: { frame: { sex: 'f', bones: { neck_01: [0.9, 1.2], upperarm: [1, 1.06], lowerarm: [1.12, 1.26], hand: [1.22, 1.22], thigh: [0.98, 1.0], calf: [0.98, 1.0], foot: [1.06, 1.04] } }, build: odra, moves: odraMoves, tall: 11.8,
    shape: { clavicle: [1.06, 1], neck_01: [1.08, 1.0], spine_01: [1.04, 0.9], spine_02: [1.04, 0.92], spine_03: [1.03, 0.97, 0.98], upperarm: [1.02, 1.0], lowerarm: [1.12, 1.3], hand: [1.26, 1.3], thigh: [1.05, 0.98], calf: [1.05, 1.0], foot: [1.08, 1.06], Head: [1.0, 1.0] }, habit: { hunch: 0.05, arms: 0.0, spread: -0.04 },
    hands: { l: 'claw', r: 'claw' }, stand: { calm: 'idle', shift: 0.8, breath: 1.2, pose: { Head: [-0.03, 0, 0], lowerarm_l: [-0.25, 0, 0], lowerarm_r: [-0.25, 0, 0] }, ready: { spine_02: [0.05, 0, 0], upperarm_l: [-0.12, 0, 0.03], upperarm_r: [-0.12, 0, -0.03], lowerarm_l: [-0.5, 0, 0], lowerarm_r: [-0.5, 0, 0] } } },
  // 오연: 죽어서도 종을 놓지 못한 늙은 종지기의 넋. 헤진 베와 종 밧줄
  oy_hero: { frame: { sex: 'f', hand: 'open', bones: { hand: [1.06, 0.92], lowerarm: [1.04, 0.92] } }, build: oyeon, moves: oyeonMoves, tall: 10.6,
    shape: { clavicle: [0.98, 0.96], neck_01: [1.02, 0.94], pelvis: [1, 0.92], spine_01: [1.05, 0.9], spine_02: [1.04, 0.92], spine_03: [1.02, 0.95], upperarm: [1.05, 0.95], lowerarm: [1.1, 0.95], hand: [1.14, 0.94], thigh: [1, 0.55], calf: [1, 0.5], Head: [1, 0.98] }, habit: { hunch: 0.13, chin: 0.12, arms: 0.03 },
    hands: { r: 'rest', l: 'rest' }, stand: { calm: 'idle', move: true, breath: 1.3, shift: 0, pose: oyeonDroop, ready: oyeonDroop } },
  // 헬리아: 금빛 갑옷에 하얀 가면, 머리 뒤에 해살 고리를 두른 태양족
  hel_hero: { frame: { sex: 'f', hand: 'open', bones: { thigh: [1.1, 0.95], calf: [1.13, 0.93], upperarm: [1.05, 0.94], lowerarm: [1.08, 0.92], neck_01: [1.2, 0.9] } }, build: helia, moves: heliaMoves, tall: 11.8,
    shape: heliaShape, habit: { hunch: -0.05, arms: 0.05, spread: -0.075 }, hands: { r: 'open', l: 'open' },
    // 등을 곧게 펴고 왼손을 허리 앞에 받쳐 든다. 싸울 때는 두 손을 들어 거울을 거느린다
    stand: { calm: 'idle', move: true, breath: 0.9, shift: 0.8, pose: { upperarm_l: [-0.08, 0, 0], lowerarm_l: [-0.9, -0.5, 0], hand_l: [0.1, 0, -1.2], upperarm_r: [0.06, 0, -0.06], lowerarm_r: [-0.12, 0, 0] }, ready: { upperarm_l: [0.05, 0.5, 0.12], lowerarm_l: [0.1, 0.55, 0], hand_l: [0, 0, -0.9], upperarm_r: [-0.3, -0.1, -0.1], lowerarm_r: [-1.0, -0.05, 0], hand_r: [0, 0, 1.05] } } },
  // 셀린: 보랏빛 핏줄이 도는 검은 갑피를 두른 생물학자
  sel_hero: { frame: { sex: 'f', bones: { thigh: [1.04, 0.98], calf: [1.05, 0.97], lowerarm: [1.02, 0.98] } }, build: selin, moves: selinMoves, tall: 9.9,
    shape: { clavicle: [1.03, 1], neck_01: [1.02, 0.98], pelvis: [1, 0.96], spine_01: [1.02, 0.92], spine_02: [1.02, 0.95], spine_03: [1.02, 1.02], upperarm: [1.02, 0.99], lowerarm: [1.04, 1], thigh: [1.06, 0.98], calf: [1.08, 0.95], Head: [1, 0.9] }, habit: { hunch: 0.06, run: [0.5, -0.2], arms: 0.09, spread: 0.03 },
    hands: { r: 'claw', l: 'claw' }, stand: { calm: 'idle', breath: 1.1, ready: { spine_03: [0.08, 0, 0], Head: [-0.08, 0, 0], upperarm_r: [0.12, 0, -0.16], lowerarm_r: [-0.6, 0, 0], upperarm_l: [-0.15, 0, 0.16], lowerarm_l: [-0.6, 0, 0] } } },
  // 아우레아: 금빛 실금이 간 하얀 도자기 두건과 갑옷, 얼굴 자리에 푸른 빛만 비치는 천인
  aur_hero: { frame: { sex: 'f', hand: 'open', bones: { thigh: [1.1, 0.95], calf: [1.13, 0.93], upperarm: [1.05, 0.94], lowerarm: [1.08, 0.92], neck_01: [1.2, 0.9] } }, build: aurea, moves: aureaMoves, tall: 12.6,
    shape: aureaShape, habit: { hunch: 0.09, spread: -0.08 }, hands: { r: 'open', l: 'open' }, stand: { calm: 'idle', breath: 0.8, shift: 0 } },
  // 보레아: 서리 낀 은빛 갑옷에 모피 깃과 짙은 망토를 두른 지휘관
  bor_hero: { frame: { sex: 'f' }, build: borea, moves: boreaMoves, tall: 10.7,
    shape: { clavicle: [1.05, 1.02], neck_01: [1.08, 1], pelvis: [1, 1.0], spine_01: [1.01, 0.98], spine_02: [1.01, 1.0], spine_03: [1.02, 1.05, 1.02], upperarm: [1.02, 1.0], lowerarm: [1.03, 1.0], thigh: [1.08, 1.0], calf: [1.1, 1.0], Head: [1, 0.95] }, habit: { hunch: -0.05, arms: 0.05, spread: -0.04 },
    hands: { l: 'rest' }, stand: { calm: 'idle', breath: 0.9, shift: 0.7 } },
  // 이그나: 가죽 앞치마와 대갈못 박은 어깨 갑옷, 큰 망치를 든 대장장이
  ign_hero: { frame: { sex: 'f' }, build: igna, moves: ignaMoves, tall: 10.3,
    shape: { clavicle: [1.1, 1.06], neck_01: [0.96, 1.04], pelvis: [1, 1.04], spine_01: [1, 1.04], spine_02: [1.01, 1.05], spine_03: [1.02, 1.1, 1.06], upperarm: [1.02, 1.06], lowerarm: [1.03, 1.08], hand: [1.04, 1.05], thigh: [1.03, 1.04], calf: [1.04, 1.04], foot: [1.03, 1.05], Head: [1, 0.97] }, habit: { hunch: 0.05, spread: 0.09, arms: 0.05 },
    hands: { r: 0.019, l: 'rest' }, stand: { calm: 'idle', shift: 1.1, breath: 1.1, pose: { spine_03: [0.02, 0.05, 0.02], Head: [0, -0.06, -0.04], upperarm_r: [-0.3, 0, 0.12], lowerarm_r: [-0.55, 0, 0.3] }, ready: { spine_02: [0.06, 0, 0], upperarm_r: [-0.3, 0, 0.08], lowerarm_r: [-0.65, 0, 0.3] } } },
  // 로건: 흰머리 노장. 두꺼운 회색 우주 갑옷에 대갈못 박은 큰 방패와 어깨 대포
  lgn_hero: { frame: {}, build: logan, moves: loganMoves, tall: 11.5,
    shape: loganShape, habit: { spread: 0.1, arms: 0.1 }, hands: { r: 'fist', l: 0.017, k: 1.12 }, stand: { calm: 'idle', breath: 0.8, shift: 0.5 } },
  // 모르간: 붉은 곱슬머리에 놋쇠 고글을 올린 공병. 대갈못 총과 연장 짐
  mrg_hero: { frame: { sex: 'f' }, build: morgan, moves: morganMoves, tall: 10.1,
    shape: morganShape, habit: { spread: 0.05, arms: 0.05 }, hands: { r: 0.018, l: 'rest' }, stand: { calm: 'idle', breath: 1.05, shift: 1.2, pose: { spine_03: [0, 0.05, 0.03], Head: [0, -0.05, -0.05] } } },
  // 베일: 얼굴 자리에 은하가 도는 거울, 접힌 별밤 망토를 두르고 떠다니는 측량사
  vel_hero: { frame: { hand: 'open' }, build: veil, moves: veilMoves, tall: 11,
    shape: veilShape, habit: { arms: 0.04 }, hands: { r: 'rest', l: 'open' }, stand: { calm: 'idle', breath: 0.7, shift: 0 } },
  // 마르타: 짧은 잿빛 머리의 정비장. 짙은 작업복에 뜯겨 나온 문짝을 왼팔에 걸고 다닌다
  amta_hero: { frame: { sex: 'f' }, build: marta, moves: martaMoves, tall: 10.6,
    shape: martaShape, habit: { spread: 0.09, arms: 0.07 }, hands: { r: 0.0165, l: 0.018, k: 1.08 }, stand: { calm: 'idle', breath: 0.95, shift: 0.6 } },
  // 볼코바: 머리 오른쪽이 검은 금속인 연구원. 곧고 마른 몸 둘레를 작은 드론이 돈다
  vlk_hero: { frame: { sex: 'f' }, build: volkova, moves: volkovaMoves, tall: 10.2,
    shape: volkovaShape, habit: { spread: 0.03, arms: -0.02 }, hands: { r: 'rest', l: 'rest' }, stand: { calm: 'idle', breath: 0.75, shift: 0.45 } },
  // 아르케: 겹눈과 뿔볏을 지닌 군체의 어미. 긴 팔다리에 구부정한 몸
  arc_hero: { frame: { sex: 'f', hand: 'open' }, build: arche, moves: archeMoves, tall: 12,
    shape: archeShape, habit: { hunch: 0.14, run: [0.3, 0], spread: 0.06, arms: 0.05 }, hands: { r: 'claw', l: 'claw' }, stand: { calm: 'idle', breath: 1.3, shift: 0.8 } },
  // 에코: 해진 두건을 쓴 망령. 얼굴은 텅 비었고 가슴 아래는 연기가 되어 떠다닌다
  aech_hero: { frame: { hand: 'open' }, build: echo, moves: echoMoves, tall: 10.9,
    shape: echoShape, hands: { r: 'claw', l: 'claw' }, stand: { calm: 'idle' } },
  // 에반: 얼굴 오른쪽 반이 검은 갑각에 덮인 소대장. 날렵한 군인의 몸
  aev_hero: { frame: {}, build: evan, moves: evanMoves, tall: 10.1,
    shape: evanShape, habit: { run: [0.3, 0.1] }, hands: { r: 0.02, l: 0.024 }, stand: { calm: 'idle' } },
  // 그리트: 어깨가 아주 넓고 목이 짧은 정비공. 주황색 고철 갑옷을 껴입고 큰 렌치를 두 손으로 쓴다
  agrt_hero: { frame: {}, build: grit, moves: gritMoves, tall: 10.2,
    shape: gritShape, hands: { r: 0.024, l: 0.024 }, stand: { calm: 'idle' } },
  // 린네아: 성소를 지키는 흰 머리의 여인. 곧게 선 몸에 눈 앉은 두꺼운 갑옷
  alin_hero: { frame: { sex: 'f' }, build: linnea, moves: linneaMoves, tall: 10,
    shape: linneaShape, hands: { r: 0.018, l: 'rest' }, stand: { calm: 'idle' } },
  // 마렌: 물속에서 자란 가벼운 몸. 팔다리가 길고 허리가 가늘다
  amar_hero: { frame: { sex: 'f' }, build: maren, moves: marenMoves, tall: 9.3,
    shape: marenShape, hands: { r: 0.018, l: 'rest' }, stand: { calm: 'idle' } },
  // 마그나: 작고 다부진 고물상. 어깨와 팔뚝이 굵다
  amag_hero: { frame: { sex: 'f' }, build: magna, moves: magnaMoves, tall: 9.5,
    shape: magnaShape, hands: { r: 0.02, l: 'rest' }, stand: { calm: 'idle' } },
  // 아스테르: 얼굴 없는 뾰족 투구의 함장. 아주 크고 가늘다
  aast_hero: { frame: {}, build: aster, moves: asterMoves, tall: 11,
    shape: asterShape, hands: { r: 0.016, l: 'rest' }, stand: { calm: 'idle' } },
  // 리엔: 몸의 절반이 메아리가 된 반투명한 몸. 가볍고 가늘다
  arie_hero: { frame: {}, build: rien, moves: rienMoves, tall: 9.4,
    shape: rienShape, hands: { r: 'rest', l: 'rest' }, stand: { calm: 'idle' } },
  // 카야: 마르고 긴 명사수
  ky_hero: { frame: { sex: 'f' }, build: kaya, moves: kayaMoves, tall: 9.9,
    shape: kayaShape, hands: { r: 0.019, l: 'rest', grip: 0.026 }, stand: { calm: 'idle' } },
  // 무영: 가늘고 긴 춤꾼. 머리털과 탈까지 재어 조금 더 크다
  mu_hero: { frame: {}, build: muyoung, moves: muyoungMoves, tall: 10.6,
    shape: muyoungShape, hands: { r: 0.016, l: 0.016 }, stand: { calm: 'idle' } },
  // 시구르: 무리에서 머리 하나가 더 큰 거구
  sg_hero: { frame: {}, build: sigur, moves: sigurMoves, tall: 13,
    shape: sigurShape, hands: { r: 0.024, l: 0.024 }, stand: { calm: 'idle' } },
  // 비아토르: 걷기로 한 천인. 키가 크고 팔다리가 길며, 지팡이를 세워 짚고 조금 굽은 어깨로 걷는다
  avia_hero: { frame: { bones: { thigh: [1.1, 0.95], calf: [1.12, 0.93], upperarm: [1.05, 0.94], lowerarm: [1.07, 0.92], neck_01: [1.15, 0.9] } }, build: viator, moves: viatorMoves, tall: 12.3,
    shape: viatorShape, habit: { hunch: 0.05, spread: -0.04 }, stand: { calm: 'idle', breath: 0.8, shift: 0.3 } },
  // 나디르: 위상 종족. 가늘고 긴 몸이 망토에 싸여 땅에서 떠 있다
  anad_hero: { frame: { hand: 'open', bones: { upperarm: [1.05, 0.92], lowerarm: [1.1, 0.9], neck_01: [1.2, 0.85] } }, build: nadir, moves: nadirMoves, tall: 11.2,
    shape: nadirShape, habit: { arms: 0.05 }, hands: { r: 'open', l: 'open' }, stand: { calm: 'idle', breath: 0.6, shift: 0 } },
  // 벨켄: 돌로 굳은 심층의 늙은 파수꾼. 어깨와 주먹이 크고 걸음이 무겁다
  ahag_hero: { frame: { bones: { upperarm: [1.01, 1.06], lowerarm: [1.02, 1.08], neck_01: [0.96, 1.08], thigh: [1, 1.05] } }, build: hagen, moves: hagenMoves, tall: 10.9,
    shape: hagenShape, habit: { spread: 0.05, arms: 0.05 }, stand: { calm: 'idle', breath: 0.55, shift: 0.15, ready: { spine_01: [-0.26, 0, 0], spine_02: [-0.28, 0, 0], spine_03: [-0.18, 0, 0], neck_01: [-0.1, 0, 0], Head: [-0.24, 0, 0] } } },
  aiva_hero: { frame: { bones: { upperarm: [1.01, 1.08], lowerarm: [1.02, 1.1], neck_01: [0.95, 1.1], thigh: [1, 1.07] } }, build: ivar, moves: ivarMoves, tall: 11.1,
    shape: ivarShape, habit: { hunch: 0.09, spread: 0.05, arms: 0.05 }, stand: { calm: 'idle', breath: 0.7, shift: 0.35 } },
  amer_hero: { frame: { bones: { upperarm: [1.06, 1.0], lowerarm: [1.08, 1.0], neck_01: [1.08, 1.0], thigh: [1.1, 0.98], calf: [1.12, 0.98] } }, build: meridia, moves: meridiaMoves, tall: 11.7,
    shape: meridiaShape, habit: { hunch: 0, spread: -0.04, arms: 0.02 }, stand: { calm: 'idle', breath: 0.35, shift: 0.12, pose: { spine_01: [-0.05, 0, 0], spine_02: [-0.07, 0, 0], spine_03: [-0.07, 0, 0], Head: [0.08, 0, 0], upperarm_l: [0.12, 0, 0], lowerarm_l: [0.5, 0, 0] } } },
  // 아레: 길고 곧은 위상의 상. 관까지 합쳐 가장 크다. 구부정하지 않게 서고 걸음만 옮긴다
  aare_hero: { frame: { hand: 'open', bones: { upperarm: [1.05, 0.94], lowerarm: [1.07, 0.92], thigh: [1.1, 0.95], calf: [1.12, 0.93], neck_01: [1.2, 0.88] } }, build: arae, moves: araeMoves, tall: 12.6,
    shape: araeShape, habit: { hunch: 0, arms: -0.04 }, hands: { r: 'open', l: 'open' }, stand: { calm: 'idle', breath: 0.25, shift: 0, pose: araeStance, ready: araeStance } },
  // 타마르: 곧게 선 하늘 배의 선장
  atam_hero: { frame: { sex: 'f', bones: { upperarm: [1.03, 1.06], lowerarm: [1.03, 1.06], thigh: [1.06, 1.03], calf: [1.08, 1.02], neck_01: [1.1, 0.98] } }, build: tamar, moves: tamarMoves, tall: 10.3,
    shape: tamarShape, hands: { r: 0.02, l: 'rest' }, habit: { hunch: 0, spread: -0.03, arms: 0.05 }, stand: { calm: 'idle', breath: 0.5, shift: 0.2, pose: { spine_01: [-0.03, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], Head: [0.08, 0, 0] } } },
  // 라훈: 마르고 다리가 긴 전령. 흐트러진 머리에 구리 머리띠, 적갈색 목도리 두 가닥, 구리 견갑, 제 키보다 긴 창
  arah_hero: { frame: {}, build: rahun, moves: rahunMoves, tall: 10.5,
    shape: rahunShape, hands: { r: 0.018, l: 0.018 }, habit: { hunch: 0, spread: 0, arms: 0.04, run: [0.3, 0.1] }, stand: { calm: 'idle', breath: 0.8, shift: 0.5 } },
  adoh_hero: { frame: { sex: 'f', bones: { upperarm: [1.05, 1.04], lowerarm: [1.05, 1.04], thigh: [1.08, 1.0], calf: [1.1, 1.0], neck_01: [1.08, 0.96] } }, build: doha, moves: dohaMoves, tall: 10.3,
    shape: dohaShape, habit: { hunch: 0, spread: -0.03, arms: 0.05 }, stand: { calm: 'idle', breath: 0.5, shift: 0.2, pose: { spine_01: [-0.03, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], Head: [0.08, 0, 0] } } },
  // 타래: 등에 감개를 진 구난꾼. 키는 조금 작고 어깨가 아주 넓다. 짐을 지고도 허리는 곧다
  [TARAE_ID]: { frame: { sex: 'f' }, build: tarae, moves: taraeMoves, tall: 9.3,
    shape: taraeShape, habit: taraeHabit, hands: { r: 0.02, l: 'rest' }, stand: { calm: 'idle', breath: 0.8, shift: 0.5, pose: { spine_01: [-0.02, 0, 0], spine_02: [-0.03, 0, 0], spine_03: [-0.03, 0, 0], neck_01: [0.03, 0, 0], Head: [-0.09, 0, 0] } } },
  avsp_hero: { frame: { bones: { upperarm: [1.1, 1.0], lowerarm: [1.1, 1.0], thigh: [1.12, 1.0], calf: [1.12, 1.0], neck_01: [1.1, 1.04] } }, build: vesper, moves: vesperMoves, tall: 11.3,
    shape: vesperShape, habit: { hunch: 0, spread: 0.03, arms: 0.05 }, stand: { calm: 'idle', breath: 0.5, shift: 0.16, pose: { spine_01: [-0.04, 0, 0], spine_02: [-0.06, 0, 0], spine_03: [-0.06, 0, 0], Head: [0.07, 0, 0] } } },
  // 칼릭스: 등에 비석을 진 돌 파수꾼. 곧게 서서 무겁게 걷는다
  acxl_hero: { frame: { bones: { upperarm: [1.04, 1.12], lowerarm: [1.06, 1.12], hand: [1.08, 1.08], thigh: [1.08, 1.08], calf: [1.1, 1.06], neck_01: [1.12, 1.02] } }, build: calix, moves: calixMoves, tall: 13.2,
    shape: calixShape, habit: { hunch: 0, spread: 0.06, arms: 0.1 }, hands: { r: 'rest', l: 'rest' }, stand: { calm: 'idle', breath: 0.25, shift: 0.1, pose: { spine_01: [-0.04, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], Head: [0.06, 0, 0] } } },
  anub_hero: { frame: { bones: { upperarm: [1, 1.03], lowerarm: [1, 1.03], thigh: [1, 1.04], calf: [1, 1.04] } }, build: nubi, moves: nubiMoves, tall: 10.3,
    shape: nubiShape, habit: { hunch: 0, spread: -0.05, arms: 0.04 }, stand: { calm: 'idle', breath: 0.9, shift: 0.5 } },
  arae_hero: { frame: { bones: { thigh: [1.1, 0.95], calf: [1.12, 0.93], upperarm: [1.05, 0.94], lowerarm: [1.07, 0.92], neck_01: [1.15, 0.9] } }, build: rael, moves: raelMoves, tall: 12.4,
    shape: raelShape, habit: { hunch: 0.05, spread: 0.02, arms: 0.07 }, hands: { r: 'open', l: 'open' }, stand: { calm: 'idle', breath: 0.6, shift: 0.2 } },
  arik_hero: { frame: { bones: { upperarm: [1.01, 1.03], lowerarm: [1.02, 1.04], neck_01: [1, 1.03], thigh: [1.02, 1.01] } }, build: riko, moves: rikoMoves, tall: 10.8,
    shape: rikoShape, habit: { hunch: 0.07, spread: 0.05, arms: 0.08 }, hands: { r: 0.012, l: 0.013 }, stand: { calm: 'idle', breath: 0.9, shift: 0.5 } },
  avk_hero: { frame: { bones: { upperarm: [1.02, 1.14], lowerarm: [1.03, 1.18], hand: [1.08, 1.12], thigh: [0.98, 1.1], calf: [0.96, 1.12], neck_01: [0.95, 1.1] } }, build: velken, moves: velkenMoves, tall: 11.8,
    shape: velkenShape, habit: { hunch: 0.07, spread: 0.06, arms: 0.08 }, stand: { calm: 'idle', breath: 0.7, shift: 0.4 } },
  // 레테: 밤 간호사의 넋. 가늘고 긴 몸이 흰 옷과 면사포에 싸여 떠 있다
  alt_hero: { frame: { sex: 'f', hand: 'open', bones: { upperarm: [1.03, 0.94], lowerarm: [1.05, 0.92], neck_01: [1.12, 0.9] } }, build: lethe, moves: letheMoves, tall: 11,
    shape: letheShape, hands: { r: 'open', l: 'open' }, stand: { calm: 'idle', breath: 0.6, shift: 0 } },
  // 모스: 문짝을 든 둥글고 큰 돌 파수꾼. 곧게 서고 묵직하게 걷는다
  amos_hero: { frame: { bones: { upperarm: [1.02, 1.12], lowerarm: [1.04, 1.14], hand: [1.08, 1.1], thigh: [1.0, 1.1], calf: [1.0, 1.1], neck_01: [0.96, 1.1] } }, build: mos, moves: mosMoves, tall: 14,
    shape: mosShape, habit: { hunch: 0, spread: 0.1, arms: 0.14 }, hands: { r: 'fist', l: 0.02 }, stand: { calm: 'idle', breath: 0.3, shift: 0.15, pose: { spine_01: [-0.03, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.04, 0, 0], Head: [0.04, 0, 0] } } },
  // 도르: 키보다 너비가 먼저 보이는 네모난 돌 농부. 빈손으로 곧게 서서 한 걸음씩 무겁게 걷는다
  // 이르마: 곧게 선 마른 노학자
  airm_hero: { frame: { bones: { upperarm: [1.03, 1.02], lowerarm: [1.03, 1.02], neck_01: [1.02, 1.0], thigh: [1.03, 1.0], calf: [1.05, 1.0] } }, build: irma, moves: irmaMoves, tall: 11,
    shape: irmaShape, hands: { r: 0.02, l: 'rest' }, habit: { hunch: 0, spread: -0.02, arms: 0.05 }, stand: { calm: 'idle', breath: 0.55, shift: 0.15, pose: { spine_01: [-0.03, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], Head: [0.08, 0, 0] } } },
  ador_hero: { frame: { bones: { upperarm: [1, 1.1], lowerarm: [1.02, 1.1], hand: [1.06, 1.08], thigh: [1, 1.08], calf: [1, 1.08], neck_01: [1, 1.1] } }, build: dor, moves: dorMoves, tall: 12.3,
    shape: dorShape, habit: { hunch: 0, spread: 0.1, arms: 0.12 }, hands: { r: 'fist', l: 'fist' }, stand: { calm: 'idle', breath: 0.25, shift: 0.1, pose: { spine_01: [-0.04, 0, 0], spine_02: [-0.05, 0, 0], spine_03: [-0.05, 0, 0], Head: [0.05, 0, 0] } } },
};
/** 병사도 미리 보기와 굽기에서 같은 틀을 쓴다 */
for (const D of Object.values(DESIGNS)) D.moves.gaze = true;
export const designOf = (id: string): Design => DESIGNS[id] ?? SOLDIERS[id];
/** 몸무게에서 셈한 밀림: 키와 몸통·허벅지 굵기, 걸음의 묵직함(heft)이 클수록 덜 밀린다 (0.28~1.55) */
export function giveOf(D: Design): number {
  const thick = (s: Shape | undefined, n: string) => { const k = s?.[n]; return k ? k[1] * (k[2] ?? k[1]) : 1; }, girth = Math.sqrt(['spine_03', 'spine_01', 'thigh'].reduce((a, n) => a + thick(D.frame.bones, n) * thick(D.shape, n), 0) / 3);
  return Math.min(1.55, Math.max(0.28, 3 - 2 * (D.tall / 10.6 * girth * (D.frame.sex === 'f' ? 0.93 : 1) + 0.15 * (D.moves.heft ?? 0))));
}
const made = new Map<string, Suit>(), KEEP = 2;
/** 가장 최근에 쓴 것 몇 벌만 남기고 버린다. 다 쌓아 두면 영웅 쉰의 몸이 수백 MB 가 되어 아이패드가 화면을 닫는다 */
export function hold(shelf: Map<string, Suit>, key: string, s: Suit, max: number): Suit {
  shelf.delete(key); shelf.set(key, s); for (const [k, o] of shelf) { if (shelf.size <= max) break; shelf.delete(k); o.geo.dispose(); o.shade?.dispose(); } return s;
}
/** 한 벌을 가져온다 (방금 본 몇 벌은 다시 짓지 않는다) */
export function suitOf(R: Rig, id: string, fine = 1): Suit { const key = `${id}|${fine}`; return hold(made, key, made.get(key) ?? tailor(R, id, fine), KEEP); }
/** 한 벌을 짓는다 */
export function tailor(R: Rig, id: string, fine = 1): Suit {
  const D = designOf(id), fig = figureOf(R, D.frame), looks: Array<[THREE.Material, Look]> = [], f = new Forge(fig, fine);
  D.build(f, (l) => { const m = new THREE.MeshBasicMaterial(); looks.push([m, l]); return m; });
  const { geo, mats, tris } = f.done(); return fit(R, D, id, fig, geo, mats.map((m) => looks.find(([q]) => q === m)![1]), tris);
}
/** 일꾼(smith.worker.ts)이 다 지어 보낸 몸에 뼈대와 동작을 붙인다. 모형을 짓지 않으므로 금방 끝난다 */
export function dress(R: Rig, id: string, made: { geo: THREE.BufferGeometry; shade?: THREE.BufferGeometry; looks: Look[]; tris: number }): Suit {
  const D = designOf(id), none = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) none.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), 3));
  return { ...fit(R, D, id, figureOf(R, D.frame), none, made.looks, made.tris), geo: made.geo, shade: made.shade };
}
function fit(R: Rig, D: Design, id: string, fig: Figure, geo: THREE.BufferGeometry, order: Look[], tris: number): Suit {
  const B = D.shape ? reshape(R, D.frame, D.shape, fig, geo, D.moves) : null, T = D.stand ?? {}, M0 = B?.moves ?? D.moves;
  // 병사는 구운 동작을 쓰므로 서 있는 잔움직임을 얹지 않는다
  const hero = !!DESIGNS[id], hands: Hands | undefined = D.hands || hero ? { ...D.hands, k: D.frame.bones?.hand?.[1] ?? 1 } : undefined;
  return { ...(B ?? { fig, geo }), moves: { ...M0, idle: T.idle ?? M0.idle, calm: T.calm ?? M0.calm, run: T.run ?? M0.run }, stand: hero ? T : undefined, give: hero ? giveOf(D) : undefined, hands, habit: D.habit, tris, looks: order, mats: (live: Live) => order.map((l) => paint(l, live)) };
}
