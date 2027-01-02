/**
 * 유닛 3D 표현 (2.3.0).
 * 병종 정의(태그·이동 방식·크기)를 보고 모델 종류를 고른 뒤, 종류마다 InstancedMesh 하나로 그린다.
 *  - 아군 기계 : 시안의 전차·부양 장갑차·보행기갑·자주포·포탑·수송선·보병
 *  - 적 기계   : 같은 모델에 붉은 표식등 (진영은 바닥 고리 색으로도 구별)
 *  - 군체 생물 : 진드기·분쇄종·망령 (셀린의 아군 생체 병력은 보랏빛)
 * 2.5.0 에서 병종마다 고유 모델로 늘린다.
 */
import * as THREE from 'three';
import { gunTip } from './gunTip';
import { COMMANDER_MODELS as BASE_MODELS } from './commanderModels';
/**
 * 4.76 고도화한 병력 모델: src/render3d/models/*.ts 가 `export const MODELS: Record<병종 id, (ph) => Group>` 를 내면
 * 그 병종은 원래 모양(함선·서명 모양 포함)보다 이것을 먼저 쓴다. 파일을 더하기만 하면 등록된다.
 */
const UPGRADED: Record<string, (ph: number) => THREE.Group> = Object.assign({},
  ...Object.values(import.meta.glob<{ MODELS?: Record<string, (ph: number) => THREE.Group> }>('./models/*.ts', { eager: true })).map((m) => m.MODELS ?? {}));
export const COMMANDER_MODELS = { ...BASE_MODELS, ...UPGRADED };
/** 벼림 단계(1~3)별 전용 모양: models/*.ts 가 `export const FORGED: Record<병종 id, (ph, stage) => Group>` 를 내면 쓴다 */
const FORGED: Record<string, (ph: number, stage: number) => THREE.Group> = Object.assign({},
  ...Object.values(import.meta.glob<{ FORGED?: Record<string, (ph: number, stage: number) => THREE.Group> }>('./models/*.ts', { eager: true })).map((m) => m.FORGED ?? {}));
import { DEFENSE_MODELS } from './defenseModels';
import { DIVE_FALL_START, DIVE_RISE_END } from '../engine/ultRun';
import { forgeScale, forgeStage } from '../engine/forge';

/** 떠 있는 높이 (새로 지은 비행 기체) */
const FLY_BASE: Record<string, number> = { en_wraith: 10, en_mender: 5, en_swarmDrone: 4.4, un_siphon: 5, un_gunship: 6.5 };
/** 4.66 영웅 몸집 기준 (작을수록 화면에서 크다) */
// mar_serpent: 몸이 길어 위에서 본 폭(=길이)으로 맞추면 작아 보인다 → 몸통 기준으로 잡아 사령관 대표 기갑답게 크게
const HERO_FOOT: Record<string, number> = { pl_gate: 2.5, pl_cupBig: 2.3, pl_jarBig: 2.3, pl_sea: 5.2, vc_bearer: 3.1, ms_hero: 2.3, an_valley: 2.4, yr_hangar: 2.4, yr_keeper: 1.95, yr_nurse: 1.5, ed_walker: 2.5, cx_tower: 3.4, dr_gate: 3.7, rh_hero: 1.3, rh_hero_dash: 1.3, sg_hero: 1.5, sg_hero_bare: 1.5, mu_hero: 1.3, ky_hero: 1.5, en_juggernaut: 6.4, ug_bulwark: 5.2, un_governor: 4.9, en_crusher: 4.3, en_bulwark: 4.3, en_lancer: 3.5, en_artillery: 4.2, un_walker: 4, ot_walker: 4, en_colossus: 4.1, en_obelisk: 4.4, en_archon: 9, un_flagship: 11.5, un_thirst: 10.5, un_gateEngine: 9.5, un_drill: 4.6, brn_mortar: 2.7, ug_hammer: 6.2, ion_hero: 0.95, hlv_hero: 0.95, tr_hero: 0.95, mta_hero: 1.25, zrk_hero: 0.95, cha_hero: 1.4, lnx_suit: 0.88, mar_serpent: 4.6, v07_heavyDropper: 2.1,
  // 4.78.1 자르칸 병력: 한 기가 사람 하나라 폭 기준으로 키우면 일반 보병의 두 배 키가 된다 → 키 2.8m 안팎으로
  zrk_novice: 1.13, zrk_spiker: 1.12, zrk_wrestler: 1.6,
  // 케흐트 병력: 두 다리로 선 사람 형태. 한 기가 한 사람이라 폭이 아니라 키로 맞춘다 (허물도 같은 크기)
  kt_crab: 1.05, kt_thrower: 1.05, kt_giant: 1.7, kt_giant_l1: 1.7, kt_giant_l2: 1.7,
  kt_husk_crab: 1.05, kt_husk_small: 1.05, kt_husk_thrower: 1.05, kt_husk_giant: 1.7, kt_husk_wall: 1.7,
  // 테레스의 굴 사람들 (5.51 사람 모양으로 다시 지음): 역시 키로 맞춘다
  tr_slinger: 1.0, tr_shield: 1.35, tr_beast: 1.5, ksh_jaw: 2.05, cd_jaw: 2.05, sl_weaver: 4.5, en_siphon: 3.0, en_abyss: 6.3, en_festKing: 4.4, en_hiveMother: 6.3, en_brood: 4.3, sel_behemoth: 3.6, arc_mother: 3.7, en_carapace: 2.9, ves_queen: 3.4,
  // 미친 심층 우두머리: 「모태」와 같은 비율로 (발밑 원의 두 배를 넘지 않게)
  cd_swallower: 3.3, cd_blackMother: 4.9, cd15_digger: 4.6, cd15_colossus: 4.9, cd15_maw: 5.3, cd15_bog: 5.4,
  // 5.69 우르샤: 키가 큰 몸이라 폭만으로 맞추면 다른 병력보다 훨씬 커진다
  urs_bog: 3.7, cd_bog: 3.7, urs_eye: 2.1, cd_eye: 2.1,
  // 엑스마키나: 자르칸 영웅과 같은 몸집 기준 (날개판이 옆으로 넓어도 키로 맞춘다)
  exm_hero: 1.0,
  // 그리다 설산 거인: 혼자 크게, 키가 보병(사람 크기 ×1.25)의 약 1.7배 (크기 15 → 배율 약 1.5)
  gd_giant: 3.4,
  // 포르낙스 불씨 사수: 큰 활 때문에 위에서 본 폭이 넓어 몸이 작아지던 것 → 몸 기준으로
  fx_ember: 0.8 };
import { ATTACK_DUR, ATTACK_POSE, ATTACK_STEPS, ATTACK_UNITS, BEAST_UNITS, CLOSE_UNITS, IDLE_POSE, IDLE_SEC, IDLE_STEPS, IDLE_UNITS, KNIGHT_STRIDE, SOLO_UNITS, SWING_UNITS } from './knightModel';
import * as M from '../mockup/models';
import * as F from './frontierModels';
import { SIGNATURES, SOLDIER_SIGS } from './signatures';
import { buildOriginModel } from './originModels';
import type { KitId } from './originKits';
import { kitFor } from './originKits';
import { bake, type BakedModel, type BakedPart, skipTrailShadow } from './bake';
import { buildMechPose, hasMech, SHOOT_POSE, type MechId } from './mechKit';
import { LAND_AT } from '../data/attackMotion';
import { HITCH_HOLD, hitchClock, JOLT_DUR, joltPush } from './heavyHit';
import { bendModel, GEN_ATK_DUR, GEN_ATK_FRAME, GEN_ATK_STEPS, GEN_IDLE_FRAME, genAttackPick, hoverBob, idleWeight, isGenFrame, KICK_TILT, rideUrlOff, kickTilt, newRide, RIDE_AIR, RIDE_GROUND, rideStep, treadJitter, type RideState, LIFE_CRYSTAL, LIFE_GAIT, LIFE_GHOST, LIFE_HIVE, lifePose, lifeStep, lifeUrlOff, newLife, type LifeMode, type LifePose, type LifeState } from './motion';
import { commanders } from '../data/roster';
import { buildShip, SHIP_UNITS } from './shipKit';
import { occlude } from './occlusion';
import { buildKitTurret, TURRET_UNITS } from './turretKit';
import type { UnitDef, UnitState, Vec2 } from '../engine/types';
import { morphOf, regenCocoonOf } from '../engine/types';
import { addEmblem } from './emblems';
import { CRACK_AT, morphPose, regenPose, type MorphPose } from '../engine/morph';
import { fallOf } from '../data/fall';
import { bodyMotion, POSE_FRAME, poseModel, type Gauge } from './bodyMotion';
import { EXM_CLIPS, EXM_FRAME, EXM_UNITS, attackVariant, castPick, exmFrames, exmPh, hoverPick } from './exmAnim';

export type ModelKind = 'soldier' | 'tank' | 'apc' | 'walker' | 'artillery' | 'turret' | 'air' | 'drone' | 'mite' | 'crusher' | 'wraith';
/** friend: AI 아군 사령관의 기계 병력 (3.1.1, 테두리·발광 띠가 초록) */
export type Variant = 'ally' | 'friend' | 'enemy' | 'bio';

/**
 * 사령관별 도색 (2.5.0): 같은 모양이라도 누구 부대인지 한눈에 보이게
 *  hull: 차체 주색 · dark: 차체 어두운 판 · accent: 발광 띠·추진기
 */
export interface Livery { id: string; hull: number; dark: number; accent: number }
export const LIVERIES: Record<string, Livery> = {
  ironclad: { id: 'ironclad', hull: 0x7d7f62, dark: 0x45463a, accent: 0xf0a03c },   // 올리브 중장갑
  valkyrie07: { id: 'valkyrie07', hull: 0xb9bec2, dark: 0x55606a, accent: 0x4fd1e8 }, // 궤도 강하대: 밝은 회백
  logan: { id: 'logan', hull: 0x6f7c8c, dark: 0x3b4450, accent: 0x8ea8ff },          // 청회색 요새 강철
  morgan: { id: 'morgan', hull: 0xb39a45, dark: 0x3e3a30, accent: 0x58c8ff },         // 공병 황토, 초상의 하늘색 표시등 (4.39: 초록은 AI 아군 색과 헷갈려 바꿈)
  seraph: { id: 'seraph', hull: 0xc9c2b0, dark: 0x6a5f4a, accent: 0xffd166 },         // 상아·금빛 공중 강습
  selin: { id: 'selin', hull: 0x4a3858, dark: 0x2e2438, accent: 0xc58cff },
  echo: { id: 'echo', hull: 0x4e6e6a, dark: 0x22302e, accent: 0x9fe0d0 },           // 망령: 흐릿한 청록
  magna: { id: 'magna', hull: 0x7a6248, dark: 0x3a2e24, accent: 0xffcf5a },         // 고물상: 녹슨 갈색, 노란 자석
  nox: { id: 'nox', hull: 0x2a2430, dark: 0x141018, accent: 0xffb04a },              // 일식: 흑요석, 금빛 테두리
  orr: { id: 'orr', hull: 0x5a6c98, dark: 0x2e3850, accent: 0xa8c8ff },              // 시간 직조자: 접힌 시간, 검은 면에 청보랏빛 솔기
  arche: { id: 'arche', hull: 0x4a5426, dark: 0x2a3016, accent: 0xb8e05a },          // 군체 모체: 이끼빛 갑각, 연두 점액
  rien: { id: 'rien', hull: 0x55586a, dark: 0x2a2b36, accent: 0xb9a6ff },           // 잔향: 어스름 보라
  helia: { id: 'helia', hull: 0xcfc6ae, dark: 0x5e5340, accent: 0xffd75e },          // 항성: 밝은 상아, 금빛
  lennox: { id: 'lennox', hull: 0x8a96a3, dark: 0x2b333b, accent: 0x62e0d0 },       // 날으는 발명가: 은회색 합금, 청록 반응로
  bran: { id: 'bran', hull: 0x6a5240, dark: 0x2f2620, accent: 0xe8b04a },            // 거신 조종사: 녹슨 갈색, 황동빛
  grit: { id: 'grit', hull: 0x6e5a44, dark: 0x3a2f26, accent: 0xffb347 },            // 고철: 녹슨 갈색, 주황 용접빛
  veil: { id: 'veil', hull: 0x3e5a66, dark: 0x22323a, accent: 0x7ff0ff },            // 위상: 짙은 청록, 물빛 발광
  linnea: { id: 'linnea', hull: 0x8fb4b0, dark: 0x2f4a4c, accent: 0x8ff0dc },     // 얼음 성소: 청록 빙하빛
  vespa: { id: 'vespa', hull: 0x5a3046, dark: 0x2e1a26, accent: 0xff6fb5 },        // 기생 군락: 검붉은 껍질, 분홍 독빛
  velo: { id: 'velo', hull: 0x9a8f80, dark: 0x3a332c, accent: 0xffb347 },            // 결투 기사: 무딘 강철, 달군 쇳빛 주황
  charon: { id: 'charon', hull: 0xb8ae9e, dark: 0x3e3a44, accent: 0xc4b8e8 },     // 넋의 거인: 바랜 뼛빛, 잿빛, 흐린 넋빛
  ion: { id: 'ion', hull: 0x9fd6e0, dark: 0x1e3640, accent: 0x7fe9ff },              // 공간을 벤 칼날: 검은 단면, 물빛 날
  skadi: { id: 'skadi', hull: 0x7e8e9c, dark: 0x343e4a, accent: 0xe6f6ff },          // 서리 사냥꾼: 잿빛 눈, 흰 얼음빛
  igna: { id: 'igna', hull: 0x6e5a4a, dark: 0x2e241e, accent: 0xff7a2e },             // 대장장이: 그을린 쇠, 불빛
  maren: { id: 'maren', hull: 0x9eb2c2, dark: 0x264058, accent: 0x38c8ff },          // 물길잡이: 흰 잠수 장갑, 물빛
  odra: { id: 'odra', hull: 0x6a5a3e, dark: 0x2a2218, accent: 0xd8c25a },            // 굴의 어미: 흙빛 갑각, 산성 노랑
  kshir: { id: 'kshir', hull: 0x5e3a30, dark: 0x24140f, accent: 0xff7a4a },          // 겹턱: 검붉은 갑각, 핏빛 주홍
  exmachina: { id: 'exmachina', hull: 0xf2efe8, dark: 0x3a3a44, accent: 0xffd77a },  // 집행자: 흰 도자기, 금빛 테
  aurea: { id: 'aurea', hull: 0xf4f1ea, dark: 0x3a3e4a, accent: 0xdff1ff },      // 저울지기: 흰 도자기, 가는 금테, 푸른 흰빛
  ursha: { id: 'ursha', hull: 0x4a5a66, dark: 0x1c242c, accent: 0x9fd8e8 },          // 심연의 손: 깊은 바다 회청, 차가운 백청
  marta: { id: 'marta', hull: 0x3d4a5c, dark: 0x20262c, accent: 0xffa040 },          // 격벽지기: 남회색 작업복, 긁힌 쇠판, 호박 비상등
  teres: { id: 'teres', hull: 0x7c7466, dark: 0x22201c, accent: 0x8fe0cf },          // 작살잡이: 바랜 뼈·굴 흙빛, 울림 청록
  oyeon: { id: 'oyeon', hull: 0x8a8478, dark: 0x2a2620, accent: 0xc8b27a },          // 종지기: 바랜 삼베 잿빛, 녹슨 청동 금빛
  miro: { id: 'miro', hull: 0x1b2236, dark: 0x0b0e18, accent: 0x7fe9ff },           // 틈 장난꾼: 별빛 검은 몸, 청록 솔기
  volkova: { id: 'volkova', hull: 0x3c4046, dark: 0x16181b, accent: 0x5fe3ff },     // 군집 의식 연구자: 무광 짙은 회색 강철, 청록 신호등
  grida: { id: 'grida', hull: 0xe8eef4, dark: 0x2a3644, accent: 0x5fb8ff },         // 눈사태 장군: 하얀 판금, 푸른 표시등
  kecht: { id: 'kecht', hull: 0x3c4424, dark: 0x1c1f12, accent: 0x9cc456 },         // 허물 벗는 자: 이끼빛 갑각, 바랜 껍질, 연둣빛 새 살
  cecilia: { id: 'cecilia', hull: 0xf2efe8, dark: 0x2a3040, accent: 0xcfe6ff },     // 거울 기사: 흰 도자기 · 은빛 거울, 푸른 흰빛
  ruen: { id: 'ruen', hull: 0x2e3a22, dark: 0x1c2316, accent: 0xffc24a },          // 정원사: 이끼빛 갑각·나무껍질, 호박빛 꽃가루
  janu: { id: 'janu', hull: 0x161b2a, dark: 0x080a12, accent: 0x7fe9ff },          // 평행 분대장: 별빛 허공 검은 면, 청록 솔기 (그늘 쪽은 자홍)
  fornax: { id: 'fornax', hull: 0x2a2420, dark: 0x0e0b09, accent: 0xffc85a },      // 별의 대장장이: 검게 그을린 별쇠, 쇳물 금빛
  tonica: { id: 'tonica', hull: 0x6f7f84, dark: 0x1c2428, accent: 0x7fe0d0 },     // 합창 지휘자: 바랜 잿빛 연미복, 잿빛 청록 메아리
  canon: { id: 'canon', hull: 0xf4f1ea, dark: 0x3a3e4a, accent: 0xf2d27a },      // 율법 서기관: 흰 도자기, 금 인장빛
  sigur: { id: 'sigur', hull: 0x6d5a48, dark: 0x2c3a3c, accent: 0x9fe0ea },   // 얼음숲 나무꾼: 언 나무껍질, 짙은 침엽수, 얼음 날
  muyoung: { id: 'muyoung', hull: 0xe6dcc6, dark: 0x3b2f52, accent: 0xe8503f },   // 탈춤꾼: 흰 소매, 보랏빛 어둠, 붉은 띠
  kaya: { id: 'kaya', hull: 0x9a5a34, dark: 0x3a2c26, accent: 0xffc45c },      // 현상금 사냥꾼: 붉은 흙빛 줄무늬 망토, 금빛 조준경
  mos: { id: 'mos', hull: 0xc9c5b8, dark: 0x5c5a50, accent: 0xffd27a },    // 바깥문지기: 흰 회색 돌 · 이끼, 금빛 문틈
  pluvia: { id: 'pluvia', hull: 0xece6d8, dark: 0x2f5fa8, accent: 0xa9d9d2 }, // 흰 도자기, 남빛 테, 진주빛 물
  vacant: { id: 'vacant', hull: 0xc49a4c, dark: 0x1d1c26, accent: 0xf2cf7a }, // 닳은 금빛 갑옷, 흑철
  yoram: { id: 'yoram', hull: 0xd6d2c4, dark: 0x2f4560, accent: 0xffc978 }, // 빛바랜 선체, 호박빛 등불
  anaphora: { id: 'anaphora', hull: 0x7c8a84, dark: 0x2c3835, accent: 0x6fe3c1 }, // 골짜기의 돌, 옥빛 소리
  edict: { id: 'edict', hull: 0x7f865e, dark: 0x3a3c36, accent: 0xffb44a },    // 버려진 포대: 바랜 올리브 · 드러난 쇠, 호박빛 외눈
  calix: { id: 'calix', hull: 0xcfc7b0, dark: 0x5f5a4c, accent: 0xffd27a },    // 기록지기: 누런 흰 돌 · 짙은 새김, 금빛 글줄
  dor: { id: 'dor', hull: 0xc4c0b2, dark: 0x6d6a60, accent: 0xffc864 },        // 대열장: 흰 돌 · 짙은 이음매, 금빛 문양
  rahun: { id: 'rahun', hull: 0xcf9352, dark: 0x3a3f46, accent: 0x8fd8ff },    // 전령: 밝은 구리 · 회청색 옷, 전기
  irma: { id: 'irma', hull: 0xb8703c, dark: 0x35302e, accent: 0x9ad8ff },      // 벼락 관측사: 짙은 구리 · 검은 가죽, 창백한 전기
  tamar: { id: 'tamar', hull: 0xc27a42, dark: 0x4a3426, accent: 0x7fd4ff },    // 폭풍 항해사: 구릿빛 장비 · 가죽, 푸른 전기
  nubi: { id: 'nubi', hull: 0x47786a, dark: 0x1f3a38, accent: 0xffb59a },      // 홀씨 배달부: 검푸른 갑각, 살굿빛 홀씨
  ivar: { id: 'ivar', hull: 0xe9f0f5, dark: 0x24405a, accent: 0x7ff0c4 },      // 극야의 등대수: 눈빛 판금 · 남색 외투, 초록 등불
  viator: { id: 'viator', hull: 0xf2efe8, dark: 0x74392a, accent: 0xffd08a },      // 순례 인도자: 흰 도자기 · 황토빛 망토, 등불
  hagen: { id: 'hagen', hull: 0x5d6349, dark: 0x22262a, accent: 0xffc25a },      // 이름을 외우는 교관: 빛바랜 국방색 · 황동
  nadir: { id: 'nadir', hull: 0x3b4560, dark: 0x0d1018, accent: 0x7fe9ff },      // 거꾸로 걷는 이: 검은 추 · 푸른 잿빛 돌, 청록 솔기
  meridia: { id: 'meridia', hull: 0xd9cdb4, dark: 0x3a3026, accent: 0xffd27a },      // 해시계지기: 흰 석회석 · 놋쇠 눈금, 정오 볕
  lethe: { id: 'lethe', hull: 0x9aa0b4, dark: 0x2a2e3e, accent: 0xb8c4ff },          // 꿈지기: 바랜 홑이불빛 · 밤하늘 남색, 달빛
  velken: { id: 'velken', hull: 0x4a4440, dark: 0x241f1d, accent: 0xff8a3c },       // 화구지기: 검은 현무암 · 그을린 가죽, 용암빛
  rael: { id: 'rael', hull: 0xf2efe8, dark: 0x24305c, accent: 0xc9d4ff },           // 별지기: 흰 도자기 · 남빛 밤하늘, 별빛
  riko: { id: 'riko', hull: 0x5a2f2a, dark: 0x1e1614, accent: 0xffcf5a },           // 노름꾼: 바랜 붉은 천과 놋쇠, 금빛 등
  loco: { id: 'loco', hull: 0x4a4038, dark: 0x1e1c1a, accent: 0xff8a3a },           // 궤도 기관사: 그을린 철판, 화실 주황빛
  silla: { id: 'silla', hull: 0x1a191e, dark: 0x0a0a0c, accent: 0xf2ecdc },         // 신경 직조자: 검은 윤기 갑각, 진주빛 신경
  evan: { id: 'evan', hull: 0x3a3630, dark: 0x121110, accent: 0xe0a040 },           // 잠식된 소대장: 바랜 군복 위 검은 갑각, 호박 결정
  zarkan: { id: 'zarkan', hull: 0x7a5a52, dark: 0x2e2220, accent: 0xff4d5e },        // 맨주먹의 투사: 갑각빛 살, 검붉은 그늘, 진홍 맥동
  halvar: { id: 'halvar', hull: 0x7d8ea4, dark: 0x2e3a4a, accent: 0x7fb0ff },        // 창잡이: 잿빛 강철, 빙하 푸른빛
  aster: { id: 'aster', hull: 0x8c7866, dark: 0x3a2c26, accent: 0xff7b54 },          // 궤도 함장: 그을린 청동 선체, 산호빛 추진기
  borea: { id: 'borea', hull: 0x8ea4b6, dark: 0x3e4c5a, accent: 0x9fd8ff },          // 서리: 눈빛 흰 장갑, 얼음 하늘빛
};
const DEFAULT_LIVERY: Livery = { id: 'base', hull: M.PAL.hull, dark: M.PAL.hullDark, accent: M.PAL.holo };

const MECH_TAGS = ['mech', 'vehicle', 'drone', 'infantry', 'structure'] as const;

export function isCreature(def: UnitDef): boolean {
  if (def.tags.includes('bio')) return true;
  return def.side === 'enemy' && !def.tags.some((t) => (MECH_TAGS as readonly string[]).includes(t));
}

export function classify(def: UnitDef): { kind: ModelKind; variant: Variant } {
  const size = def.visual.size;
  if (isCreature(def)) {
    const variant: Variant = def.side === 'enemy' ? 'enemy' : 'bio';
    if (def.tags.includes('air')) return { kind: 'wraith', variant };
    return { kind: size <= 10 ? 'mite' : 'crusher', variant };
  }
  const variant: Variant = def.side === 'enemy' ? 'enemy' : 'ally';
  const loco = def.visual.locomotion;
  if (def.tags.includes('structure') || def.stats.moveSpeed === 0) return { kind: 'turret', variant };
  if (def.tags.includes('drone')) return { kind: 'drone', variant };
  if (def.tags.includes('air')) return { kind: 'air', variant };
  if (def.tags.includes('infantry') || loco === 'foot') return { kind: 'soldier', variant };
  if (def.tags.includes('siege') && loco !== 'legs') return { kind: 'artillery', variant };
  if (loco === 'legs') return { kind: 'walker', variant };
  if (loco === 'hover' || loco === 'wheels') return { kind: 'apc', variant };
  return { kind: 'tank', variant };
}

/**
 * 4.73 유성락 화면 연출 (빠른 이동처럼 보이던 것을 "높이 뛰어올랐다가 내리꽂기"로):
 * 0~6% 웅크림 → 6~30% 제자리에서 곧게 솟구침 → 30~50% 하늘 높이 떠서 떨어질 자리 위로 → 50~100% 점점 빨라지며 수직으로 내리꽂힘
 * (4.76: 떨어지는 장면이 0.6초라 눈에 안 보인다는 말에, 전체 2.8초·낙하 1.4초로 늘리고 가속을 누그러뜨림)
 */
export const DIVE_HEIGHT = 13;   // 3D 높이 단위 (게임 좌표 ×0.1). 꼭대기에선 화면 위쪽으로 거의 벗어난다 (하늘 높이 뛴 느낌)
export { DIVE_RISE_END, DIVE_FALL_START };
export function diveOffset(u: UnitState, now: number): { x: number; y: number; lift: number; pitch: number; squash: number } | null {
  if (u.diveHold !== undefined) {
    // 4.76.2 예비 도약: 버튼을 누르자 곧 솟구쳐 하늘에 떠서 내리꽂을 자리를 기다린다 (살짝 출렁이며 아래를 내려다봄)
    const T = u.diveHoldT ?? 2.8, k = (now - u.diveHold) / T, H = DIVE_HEIGHT, p = u.pos;
    if (k < 0.06) { const c = Math.sin((k / 0.06) * Math.PI); return { x: p.x, y: p.y, lift: -0.25 * c, pitch: 0.25 * c, squash: 0.18 * c }; }
    if (k < DIVE_RISE_END) { const r = (k - 0.06) / (DIVE_RISE_END - 0.06); return { x: p.x, y: p.y, lift: H * (1 - (1 - r) ** 2), pitch: -0.25 * (1 - r), squash: -0.12 * (1 - r) }; }
    const w = now - u.diveHold;
    return { x: p.x, y: p.y, lift: H + Math.sin(w * 2.4) * 0.35, pitch: 0.06 + Math.sin(w * 1.7) * 0.04, squash: 0 };
  }
  if (!u.diveFrom || !u.diveTo || u.diveAt === undefined || u.diveLand === undefined || now < u.diveAt || now >= u.diveLand) return null;
  const k = (now - u.diveAt) / Math.max(0.01, u.diveLand - u.diveAt);
  if (u.diveH !== undefined) return exmDiveOffset(u.diveFrom, u.diveTo, u.diveH, k, now);
  const f = u.diveFrom, to = u.diveTo, H = DIVE_HEIGHT;
  if (k < 0.06) {
    const c = Math.sin((k / 0.06) * Math.PI);
    return { x: f.x, y: f.y, lift: -0.25 * c, pitch: 0.25 * c, squash: 0.18 * c };
  }
  if (k < DIVE_RISE_END) {
    const r = (k - 0.06) / (DIVE_RISE_END - 0.06);
    return { x: f.x, y: f.y, lift: H * (1 - (1 - r) ** 2), pitch: -0.25 * (1 - r), squash: -0.12 * (1 - r) };
  }
  if (k < DIVE_FALL_START) {
    const m = (k - DIVE_RISE_END) / (DIVE_FALL_START - DIVE_RISE_END);
    const e = m * m * (3 - 2 * m);
    return { x: f.x + (to.x - f.x) * e, y: f.y + (to.y - f.y) * e, lift: H, pitch: 0.12 * Math.sin(e * Math.PI), squash: 0 };
  }
  const r = (k - DIVE_FALL_START) / (1 - DIVE_FALL_START);
  return { x: to.x, y: to.y, lift: H * (1 - r * r), pitch: 0.06 * (1 - r), squash: -0.15 * r };
}

/**
 * 5.8.1 엑스마키나 강림 전용 궤적 (높이를 따로 받는 diveH 가 있는 영웅만).
 * 유성락 틀을 높이만 키워 쓰니 순식간에 튀어 오른 뒤 꼭대기에서 줄에 끌리듯 미끄러져 어색했다.
 * 0~10% 날개를 펴며 웅크림 → 10~50% 내릴 곳 쪽으로 비스듬히 날아오르며 점점 느려짐
 * → 50~62% 꼭대기에서 잠깐 떠서 몸을 아래로 틂 → 62~100% 점점 빨라지며 수직으로 내리꽂힘
 */
export const EXM_DIVE = { crouch: 0.1, apex: 0.5, fall: 0.62, turn: 0.56 } as const;
function exmDiveOffset(f: Vec2, to: Vec2, H: number, k: number, now: number): { x: number; y: number; lift: number; pitch: number; squash: number } {
  const { crouch, apex, fall } = EXM_DIVE;
  const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const h = c01((k - crouch) / (fall - crouch));
  const e = h * h * h * (h * (h * 6 - 15) + 10);                     // 가로 이동: 천천히 떠나 꼭대기에서 멈춘다
  const x = f.x + (to.x - f.x) * e, y = f.y + (to.y - f.y) * e;
  if (k < crouch) {
    const c = Math.sin((k / crouch) * Math.PI);
    return { x, y, lift: -0.35 * c, pitch: 0.3 * c, squash: 0.22 * c };
  }
  if (k < apex) {
    const r = (k - crouch) / (apex - crouch);
    return { x, y, lift: H * (1 - (1 - r) ** 2.4), pitch: -0.3 * (1 - r) + 0.05 * r, squash: -0.14 * (1 - r) };
  }
  if (k < fall) {
    const m = (k - apex) / (fall - apex);
    return { x, y, lift: H * (1 + 0.025 * Math.sin(m * Math.PI)) + Math.sin(now * 6) * 0.12, pitch: 0.05 + 0.2 * m * m, squash: 0 };
  }
  const r = (k - fall) / (1 - fall);
  return { x: to.x, y: to.y, lift: H * (1 - r ** 2.6), pitch: 0.25 * (1 - r), squash: -0.18 * r };
}

/** 4.78.1 유성락 자세 단계: 0 솟구침 · 1 내리꽂기 · 2 착지 웅크림(웅크렸다 뛰는 순간도) · 3 일어서기. 아니면 -1 */
export function diveStage(u: UnitState, now: number): number {
  if (u.diveHold !== undefined) {
    const k = (now - u.diveHold) / (u.diveHoldT ?? 2.8);
    return k < 0.06 ? 2 : k < DIVE_RISE_END ? 0 : 1;
  }
  if (u.diveAt === undefined || u.diveLand === undefined || now < u.diveAt) return -1;
  if (now < u.diveLand) {
    const k = (now - u.diveAt) / Math.max(0.01, u.diveLand - u.diveAt);
    if (u.diveH !== undefined) return k < EXM_DIVE.crouch ? 2 : k < EXM_DIVE.turn ? 0 : 1;
    return k < 0.06 ? 2 : k < DIVE_RISE_END ? 0 : 1;
  }
  const after = now - u.diveLand;
  return after < 0.4 ? 2 : after < 0.75 ? 3 : -1;
}

/* ───────────── 재질 바꾸기 ───────────── */

const ENEMY_GLOW = new THREE.Color(0xff5236);
const BIO_GLOW = new THREE.Color(0xc58cff);
const ALLY_STEEL = new THREE.Color(0x7d9cc0);
const FRIEND_GREEN = 0x8ee05a;
/** 잔향 분신 (3.8): 인스턴스 그리기라 반투명 대신 빛깔로 구분.
 * 5.4.1 리엔(청록)·에코(보라) 본대와 헷갈리지 않게 금색으로 바꾸고 (5.4.2 은백→금), 사라지기 3초 전부터 깜박인다 */
const ECHO_TINT = [2.9, 2.2, 0.9] as const;
const ECHO_FADE: [number, number, number] = [0, 0, 0];
function echoTint(u: UnitState, now: number): readonly [number, number, number] {
  const left = u.expireAt === undefined ? Infinity : u.expireAt - now;
  if (left > 3) return ECHO_TINT;
  const k = 0.45 + 0.55 * Math.abs(Math.cos(now * (5 + (3 - Math.max(0, left)) * 2)));
  ECHO_FADE[0] = ECHO_TINT[0] * k; ECHO_FADE[1] = ECHO_TINT[1] * k; ECHO_FADE[2] = ECHO_TINT[2] * k;
  return ECHO_FADE;
}
/** 4.22 숙주 장악 꼭두각시: 분홍 기생 빛 */
const INFEST_TINT = [2.6, 1.2, 2.0] as const;
/** (4.8) 냉기·눈보라에 걸린 적: 서리 낀 듯 희푸르게 */
const CHILL_TINT = [1.5, 1.85, 2.3] as const;
/** 4.50 시간 정지: 잿빛 푸른 빛으로 굳은 모습 */
const STASIS_TINT = [1.1, 1.35, 2.6] as const;
/** 4.77 표적 지휘관의 정예: 달군 금빛 */
const ELITE_TINT = [2.7, 1.75, 0.6] as const;
/** 5.6 혈흔 추적 표식: 붉게 물든 사냥감 */
const BLOOD_TINT = [2.6, 0.7, 0.7] as const;
/** 5.13 공포 (오연 종소리): 핏기 가신 잿빛 보라 */
const FEAR_TINT = [1.7, 1.55, 2.2] as const;
/** 5.16 어지러움·헤매기 (미로): 청록으로 일렁인다 */
const DAZE_TINT = [1.2, 2.3, 2.6] as const;
/** 5.21 잠식 10겹 (에반): 안에서부터 호박 결정으로 굳어 간다 */
const CORRODE_TINT = [2.3, 1.35, 0.45] as const;

/**
 * 테두리 빛: 비스듬히 보이는 가장자리만 팀 색으로 빛나게 한다 (멀리서도 피아 구분).
 * 셰이더 끝에 한 줄을 더하므로 재질마다 프로그램 열쇠를 나눈다.
 */
function addRim(c: THREE.MeshStandardMaterial, color: THREE.Color, k: number): void {
  if (k <= 0) return;
  const rimColor = { value: color.clone() }, rimK = { value: k };
  c.userData.rim = `${color.getHexString()}:${k}`; // 같은 테두리 빛끼리만 합친다
  c.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = rimColor; sh.uniforms.rimK = rimK;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor; uniform float rimK;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);\n  totalEmissiveRadiance += rimColor * rimF * rimK;');
  };
  c.customProgramCacheKey = () => 'rim';
}

function recolorFor(variant: Variant, lv: Livery): ((m: THREE.Material) => THREE.Material) | undefined {
  if (variant === 'ally' || variant === 'friend') {
    const friend = variant === 'friend';
    const cool = unitLook.allyCool;
    if (!friend && lv === DEFAULT_LIVERY && cool <= 0 && unitLook.rim <= 0) return undefined;
    return (m) => {
      const c = m.clone() as THREE.MeshStandardMaterial;
      if (!('emissive' in c)) return c;
      const hex = c.color.getHex();
      const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
      if (glowing && (hex === M.PAL.holo || hex === 0x9fe8ff)) { const a = friend ? FRIEND_GREEN : lv.accent; c.color.setHex(a); c.emissive.setHex(a); }
      else if (hex === M.PAL.hull) c.color.setHex(lv.hull);
      else if (hex === M.PAL.hullDark) c.color.setHex(lv.dark);
      // 3.41 보행 기계의 띠 장갑: 사령관 강조색(빛나지 않게 조금 어둡게), 푸른 강철 보정은 받지 않는다
      if (c.userData.stripe) { c.color.setHex(friend ? FRIEND_GREEN : lv === DEFAULT_LIVERY ? M.PAL.warn : lv.accent).multiplyScalar(0.8); addRim(c, new THREE.Color(friend ? FRIEND_GREEN : unitLook.player), unitLook.rim); return c; }
      // 개척 전선: 아군 차체를 푸른 강철 쪽으로 당겨 황토 땅·적과 갈리게 (사령관 도색 기운은 남긴다)
      if (cool > 0 && !glowing) c.color.lerp(ALLY_STEEL, cool);
      if (!glowing) addRim(c, new THREE.Color(friend ? FRIEND_GREEN : unitLook.player), friend ? Math.max(0.5, unitLook.rim * 1.2) : unitLook.rim);
      return c;
    };
  }
  return (m) => {
    const c = m.clone() as THREE.MeshStandardMaterial;
    if (!('emissive' in c)) return c;
    const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
    if (variant === 'enemy') {
      if (glowing) { c.emissive.copy(ENEMY_GLOW); c.color.copy(ENEMY_GLOW); }
      else if (c.userData.stripe) c.color.setHex(0xa8402a); // 3.41 보행 기계 띠: 녹슨 붉은빛 (적 표시)
      else c.color.multiplyScalar(0.62).lerp(new THREE.Color(0x5a3a30), 0.25); // 적 기계: 어둡고 녹슨 빛
    } else {
      // 길들인 생체: 사령관 도색(없으면 셀린의 보랏빛 갑각)
      const own = lv !== DEFAULT_LIVERY;
      const glow = own ? new THREE.Color(lv.accent) : BIO_GLOW;
      if (glowing) { c.emissive.copy(glow); c.color.copy(glow); }
      else c.color.lerp(new THREE.Color(own ? lv.hull : 0x4a3858), 0.55);
    }
    if (!glowing) addRim(c, variant === 'enemy' ? new THREE.Color(unitLook.enemy) : lv !== DEFAULT_LIVERY ? new THREE.Color(lv.accent) : BIO_GLOW, unitLook.rim * (variant === 'enemy' ? 1 : 0.8));
    return c;
  };
}

/* ───────────── 모델 틀 ───────────── */

/** 4.36 공용 기체에도 높이 명암(아래 어둡고 위 밝게)을 */
function shaded<T extends M.Vehicle>(v: T): T { F.shadeModel(v.root); return v; }
function shadedG<T extends THREE.Object3D>(g: T): T { F.shadeModel(g); return g; }

function soldierRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(M.soldierGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }));
  body.castShadow = true;
  g.add(body, new THREE.Mesh(M.visorGeometry(), M.visorMaterial()));
  return g;
}

function miteRoot(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(M.miteGeometry(), M.miteMaterial()); m.castShadow = true;
  g.add(m);
  return g;
}

function droneRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x8a9094, roughness: 0.5, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x7fd6e8, emissive: 0x7fd6e8, emissiveIntensity: 3 });
  const rotorM = new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.75 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1.3, 0.5, 1), body); core.castShadow = true; g.add(core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.1), body); arm.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6); arm.rotation.y = -a; g.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), rotorM); rotor.position.set(Math.cos(a) * 1.1, 0.08, Math.sin(a) * 1.1); g.add(rotor);
  }
  // 앞쪽 눈 하나만 빛난다 (회전 날개까지 빛나면 번짐에 덮여 모양이 안 보인다)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glow); eye.position.set(0.62, 0.02, 0); g.add(eye);
  return g;
}

interface Template { model: BakedModel; base: number /* 바닥에서 띄우는 높이 */ }

/** 치수만 있고 형상은 빈 틀 (아레나의 새 모형이 대신 서는 병종) */
const EMPTY = new THREE.BufferGeometry();
function gaugeTemplate(g: Gauge): Template {
  const part = (at: Gauge['pivot'] = [0, 0, 0]): BakedPart => ({ geo: EMPTY, mats: [HIDDEN], pivot: new THREE.Vector3(...at) });
  return { model: { hull: part(), turret: g.pivot && part(g.pivot), muzzle: g.muzzle && new THREE.Vector3(...g.muzzle), footprint: g.wide, height: g.tall }, base: 0 };
}

/** 보행 기갑을 어느 보행 기계 모델로 그릴지 (사령관 도색별로 체격이 다르다) */

/**
 * 3.41: 인간 쪽 보병·보행 기갑은 Quaternius 보행 기계 모델(뼈대 동작)로 그린다.
 * 기원 전용 모델·사령관 전용/대표 기체·생체는 그대로.
 */
/** 벼림 겉모습 앞머리(fgN|)를 뗀 모델 열쇠 */
const plainSig = (sig: string): string => (sig.startsWith('fg') && sig[3] === '|' ? sig.slice(4) : sig);
export function mechFor(kind: ModelKind, variant: Variant, lv: Livery, sig0: string): MechId | null {
  const sig = plainSig(sig0);
  if (!unitLook.frontier || variant === 'bio') return null;
  if (kind !== 'soldier' && kind !== 'walker') return null;
  if (sig.startsWith('um:') || sig in SIGNATURES || sig.startsWith('\u0000')) return null;
  if ((variant === 'ally' || variant === 'friend') && kitFor(lv.id)) return null;
  // 3.42: 아군 보행 기갑은 모두 조지(육중한 역관절 다리). 미이크는 머리가 크고 다리가 가늘어 적 전용으로 둔다
  const id: MechId = kind === 'soldier' ? 'leela' : variant === 'enemy' ? 'mike' : 'george';
  return hasMech(id) ? id : null;
}
const MECH_HEIGHT: Record<'soldier' | 'walker', number> = { soldier: 1.7, walker: 8 };

/** 4.39: 지금 짓는 모델에 붙일 사령관 문장 (없으면 null) */
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
let emblemNext: { lv: Livery; backing: boolean } | null = null;
const emblemsOn = !(typeof location !== 'undefined' && location.search.includes('noemblem'));
/** 문장을 붙일 모델인가: 내 편·AI 아군의 사령관 병력, 보병·작은 벌레는 너무 작아 뺀다 */
export function wantsEmblem(kind: ModelKind, variant: Variant, lv: Livery): boolean {
  return emblemsOn && variant !== 'enemy' && lv !== DEFAULT_LIVERY && kind !== 'soldier' && kind !== 'mite';
}
/** 5.36 문장을 붙이지 않는 사령관 병력 모델 (루엔의 식물: 꼭대기에 문장 판이 얹히면 잎·봉오리를 가린다) */
const NO_EMBLEM = new Set(['ksh_maw', 'odr_spitter', 'odr_digger', 'odr_eggsac', 'arc_carrier', 'arc_mother', 'sel_broodmother', 'sel_behemoth', 'ves_queen', 'sl_webber', 'sl_cocoon', 'sl_weaver', 'ru_sprout', 'ru_bush', 'ru_tree',
  // 케흐트 거구: 문장이 머리 위에 떠서 얼굴을 가린다
  'kt_giant', 'kt_giant_l1', 'kt_giant_l2', 'kt_husk_giant', 'kt_husk_wall',
  // 5.101~5.110 새 사령관의 큰 병력: 문장 판이 지붕·고리·송이 위에 떠 보인다
  'rk_slot', 'rl_orrery', 'vn_colossus', 'lt_cradle', 'md_needle', 'nd_spire', 'wa_shrine', 'iv_beacon', 'nb_wagon', 'tm_sailcar', 'ir_cannon', 'dr_gate', 'cx_tower', 'ed_wheel', 'ed_dozer', 'ed_walker', 'an_answer', 'an_belfry', 'an_valley', 'yr_keeper', 'yr_nurse', 'yr_hangar', 'vc_armor', 'vc_bearer', 'pl_cup', 'pl_jar', 'pl_gate', 'pl_cupBig', 'pl_jarBig', 'pl_sea']);
/** 변이체 모델을 짓는 중인가 (buildTemplate 이 스스로를 다시 부를 때 넘겨 받는다) */
let mutantNext = false;
/** 벼림 겉모습 단계 (0 = 없음) · 전용 모양(FORGED)이 이미 부품을 붙였는가 */
let forgeNext = 0;
let forgeOwn = false;
/** 굽기 전에 변이체면 가시·혹을 덧붙인다 */
/** (4.13) 적 세력 색을 기본 모델 위에 덧칠한다 (기원 틀이 없는 모양일 때) */
let toneNext: ((m: THREE.Material) => THREE.Material) | null = null;
function bakeM(root: THREE.Object3D, opts: Parameters<typeof bake>[1] = {}): BakedModel {
  // 이어 그리기: 공격 자세에만 붙는 궤적 빛을 떼어 모든 자세의 구조를 같게 한다 (아레나는 궤적을 따로 그린다)
  if (bodyMotion.set) { const cut: THREE.Object3D[] = []; root.traverse((o) => { if (o.userData.trail) cut.push(o); }); for (const o of cut) o.removeFromParent(); }
  // 4.39 사령관 문장 (초상화의 상징을 윗면에)
  if (emblemNext && unitLook.frontier) addEmblem(root, opts.turret, emblemNext.lv.id, emblemNext.lv.accent, emblemNext.backing);
  // 4.36 틈새 그늘: 부품 맞닿은 곳·밑동을 어둡게 (모델 지을 때 한 번)
  if (unitLook.frontier) occlude(root);
  if (toneNext) {
    const tone = toneNext, base0 = opts.recolor;
    opts = { ...opts, recolor: (m) => tone(base0 ? base0(m) : m) };
  }
  if (forgeNext) {
    if (!forgeOwn) addForgeParts(root, forgeNext);
    if (forgeNext >= 3) { const b0 = opts.recolor; opts = { ...opts, recolor: (m) => heatTone(b0 ? b0(m) : m.clone()) }; }
  }
  if (!mutantNext) return bake(root, opts);
  addMutantParts(root);
  const base = opts.recolor;
  // 몸빛·테두리 빛을 진분홍으로 (보랏빛 몸과 한눈에 갈리게)
  return bake(root, { ...opts, recolor: (m) => {
    if (m.userData.mutant) return m.clone();
    const c = (base ? base(m) : m.clone()) as THREE.MeshStandardMaterial;
    if ('emissive' in c && !(c.emissiveIntensity > 1 && c.emissive.getHex() !== 0)) {
      c.color.lerp(MUTANT_BODY, 0.55);
      addRim(c, MUTANT_BODY, Math.max(0.6, unitLook.rim));
    }
    return c;
  } });
}
/** 벼림 겉모습 모델 열쇠 앞머리 (단계 1~3) */
const FORGE_SIG = ['', 'fg1|', 'fg2|', 'fg3|'] as const;
/** 벼림 3단계: 빛나지 않는 몸 재질을 붉게 달군다 (스스로 빛 → 색 덧칠에 덮이지 않는다) */
const HEAT_BODY = new THREE.Color(0x7a2a12);
function heatTone(m: THREE.Material): THREE.Material {
  const c = m as THREE.MeshStandardMaterial;
  if (!('emissive' in c) || (c.emissiveIntensity > 1 && c.emissive.getHex() !== 0)) return c;
  c.color.lerp(HEAT_BODY, 0.3);
  c.emissive.setHex(0xff260a); c.emissiveIntensity = Math.max(c.emissiveIntensity * 0.5, 0.13);
  return c;
}
/** 벼림 부품 재질 (색 바꾸기를 받지 않게 kit) */
let forgeMats: { band: THREE.MeshStandardMaterial; molten: THREE.MeshStandardMaterial; spark: THREE.MeshStandardMaterial; core: THREE.MeshStandardMaterial } | null = null;
/**
 * 벼림 겉모습 (전용 모양이 없는 병력): 모양 상자를 기준으로 붙인다. 몸집 계산에서 빠지게 decor 로 묶는다.
 * 1 몸 위쪽을 감는 금빛 띠 · 2 몸 아래쪽 쇳물 띠 + 머리 위 불티 · 3 머리 위 불꽃 셋
 */
function addForgeParts(root: THREE.Object3D, stage: number): void {
  const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
  forgeMats ??= {
    band: kit(new THREE.MeshStandardMaterial({ color: 0xffd068, emissive: 0xffb43a, emissiveIntensity: 0.55, roughness: 0.2, metalness: 1 })),
    molten: kit(new THREE.MeshStandardMaterial({ color: 0xff7a26, emissive: 0xff7a26, emissiveIntensity: 2.6, roughness: 0.4 })),
    spark: kit(new THREE.MeshStandardMaterial({ color: 0xffc040, emissive: 0xffc040, emissiveIntensity: 3.6, roughness: 0.4 })),
    core: kit(new THREE.MeshStandardMaterial({ color: 0xffd070, emissive: 0xffd070, emissiveIntensity: 3.2, roughness: 0.4 })),
  };
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const r = Math.max(sz.x, sz.z) * 0.42, h = sz.y;
  const deco = new THREE.Group(); deco.userData.decor = true;
  const band = (y: number, rr: number, t: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(rr, t, 4, 20).rotateX(Math.PI / 2), m); o.position.set(c.x, y, c.z); deco.add(o);
  };
  band(box.min.y + h * 0.72, r, r * 0.06, forgeMats.band);
  if (stage >= 2) {
    band(box.min.y + h * 0.4, r * 0.95, r * 0.035, forgeMats.molten);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, rr = r * (0.15 + (i % 3) * 0.12);
      const o = new THREE.Mesh(new THREE.OctahedronGeometry(r * (0.04 + (i % 3) * 0.02), 0), i % 2 ? forgeMats.spark : forgeMats.core);
      o.position.set(c.x + Math.cos(a) * rr, box.max.y + h * (0.06 + ((i * 5) % 7) * 0.035), c.z + Math.sin(a) * rr); deco.add(o);
    }
  }
  if (stage >= 3) {
    for (let i = 0; i < 3; i++) {
      const a = i * TAU_ / 3, o = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, h * 0.22, 6), forgeMats.molten);
      o.position.set(c.x + Math.cos(a) * r * 0.25, box.max.y + h * 0.06, c.z + Math.sin(a) * r * 0.25); deco.add(o);
    }
  }
  root.add(deco);
}
const TAU_ = Math.PI * 2;
// 적의 붉은빛·주황빛과 헷갈리지 않게 진분홍(마젠타)
const MUTANT_BODY = new THREE.Color(0xd8329e);
/** 변이체 부품 재질: 뼈 가시(상아빛) · 빛나는 혹(금빛). 색 바꾸기를 받지 않게 mutant 표시 */
let mutMats: { bone: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial } | null = null;
/**
 * 3.43: 변이체 표식 — 등줄기를 따라 솟은 뼈 가시, 몸 옆의 빛나는 혹.
 * 몸집 계산(위에서 본 폭)에서 빠지도록 decor 로 묶는다 → 가시 때문에 몸이 작아지지 않는다.
 */
function addMutantParts(root: THREE.Object3D): void {
  mutMats ??= {
    bone: Object.assign(new THREE.MeshStandardMaterial({ color: 0xeadfc8, roughness: 0.45, metalness: 0.05, flatShading: true }), { userData: { mutant: true } }),
    glow: Object.assign(new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffc23a, emissiveIntensity: 2.2, roughness: 0.4 }), { userData: { mutant: true } }),
  };
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const len = size.x, h = size.y, w = size.z;
  const deco = new THREE.Group(); deco.userData.decor = true;
  // 등줄기 가시: 앞(+x)에서 뒤로 갈수록 커졌다 작아지며 뒤로 살짝 눕는다
  const n = 5;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const x = box.max.x - len * (0.25 + 0.5 * f);
    const k = 0.6 + 0.6 * Math.sin(Math.PI * f);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(len * 0.045 * k, h * 0.55 * k, 5), mutMats.bone);
    sp.position.set(x, box.max.y - h * 0.08 + h * 0.22 * k, (box.min.z + box.max.z) / 2);
    sp.rotation.z = 0.35; // 뒤로 젖힘
    deco.add(sp);
  }
  // 옆구리 혹: 양쪽에 둘씩
  for (const sz of [-1, 1]) for (const f of [0.35, 0.6]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(Math.max(w, len * 0.4) * 0.09, 8, 6), mutMats.glow);
    b.position.set(box.max.x - len * f, box.min.y + h * 0.62, (box.min.z + box.max.z) / 2 + sz * w * 0.42);
    deco.add(b);
  }
  root.add(deco);
}

/** 3.43: 변이체 모양으로 그리는가 — 고치가 갈라진 뒤부터 */
export function mutantLook(u: Pick<UnitState, 'buffs'>, now: number): boolean {
  return u.buffs.length > 0 && morphOf(u, now) >= CRACK_AT;
}

/** 변이체 모델 열쇠 앞머리 */
const MUTANT_SIG = 'mut|';

/** (4.0) 적 세력 '파수대': 기원 모델 틀을 흑요석 몸체 + 불씨 빛으로 */
const ENEMY_KIT = 'ekit:';
const OBSIDIAN = new THREE.Color(0x2a2228);
const EMBER = 0xff6a2e;
/** (4.13) 허기 무리: 검푸른 몸 + 보랏빛 */
const VOID_BODY = new THREE.Color(0x1c1830);
const VOID_GLOW = 0xb46cff;
const obsidian = (m: THREE.Material) => enemyTone(m, OBSIDIAN, EMBER);
const voidTone = (m: THREE.Material) => enemyTone(m, VOID_BODY, VOID_GLOW);
function enemyTone(m: THREE.Material, body: THREE.Color, glow: number): THREE.Material {
  const c = m.clone() as THREE.MeshStandardMaterial;
  if (!('emissive' in c)) return c;
  const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
  if (glowing) { c.color.setHex(glow); c.emissive.setHex(glow); }
  else {
    c.color.lerp(body, 0.78);
    if (c.emissive.getHex() !== 0) { c.emissive.setHex(glow); c.emissiveIntensity = Math.min(c.emissiveIntensity, 0.45); }
    c.metalness = Math.max(c.metalness, 0.55); c.roughness = Math.min(c.roughness, 0.3);
    addRim(c, new THREE.Color(unitLook.enemy), unitLook.rim);
  }
  return c;
}

function buildTemplate(kind: ModelKind, variant: Variant, lv: Livery, ph = -1, sig = ''): Template {
  if (sig.startsWith(ENEMY_KIT)) {
    const [kit, tone] = sig.slice(ENEMY_KIT.length).split(':');
    const recolor = tone === 'void' ? voidTone : obsidian;
    const om = buildOriginModel(kit as KitId, kind, ph, tone === 'void' ? VOID_GLOW : EMBER);
    if (om) {
      if ('group' in om) { F.shadeModel(om.group); return { model: bakeM(om.group, { recolor }), base: 0 }; }
      const v = om.vehicle; F.shadeModel(v.root);
      return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 };
    }
    if (tone !== 'void') return buildTemplate(kind, variant, lv, ph, '');
    toneNext = voidTone;
    try { return buildTemplate(kind, variant, lv, ph, ''); } finally { toneNext = null; }
  }
  // 벼림 겉모습: 단계를 넘겨 받아 원래 모델을 짓고 부품을 덧붙여 굽는다
  if (sig.startsWith('fg') && sig[3] === '|') {
    const prev = forgeNext; forgeNext = Number(sig[2]) || 0;
    try { return buildTemplate(kind, variant, lv, ph, sig.slice(4)); } finally { forgeNext = prev; forgeOwn = false; }
  }
  // 3.43: 변이체 — 원래 모델을 지은 뒤 가시·혹을 덧붙여 굽는다
  if (sig.startsWith(MUTANT_SIG)) {
    mutantNext = true;
    try { return buildTemplate(kind, variant, lv, ph, sig.slice(MUTANT_SIG.length)); } finally { mutantNext = false; }
  }
  // 4.33: 세라프 공군은 공개 우주선 모델(Quaternius, CC0) — 질감 도장은 그대로, 불꽃만 아군 색
  if (sig.startsWith('ship:') && unitLook.frontier) {
    const g = buildShip(SHIP_UNITS[sig.slice(5)], kind === 'drone' ? 3.2 : 9);
    if (g) {
      const base = recolorFor(variant, lv);
      const recolor = (m: THREE.Material): THREE.Material => {
        if (!m.userData.kit) return base ? base(m) : m.clone();
        // 도장은 지키되, AI 아군은 초록 테두리 빛으로 구분
        const c = m.clone() as THREE.MeshStandardMaterial;
        if (variant === 'friend') addRim(c, new THREE.Color(FRIEND_GREEN), Math.max(0.5, unitLook.rim * 1.2));
        else addRim(c, new THREE.Color(unitLook.player), unitLook.rim);
        return c;
      };
      return { model: bakeM(g, { recolor }), base: kind === 'drone' ? 5 : 9 };
    }
    return buildTemplate(kind, variant, lv, ph, '');
  }
  // 4.34: 기본 방어 시설은 공개 포탑 모델(Quaternius, CC0)
  if (sig.startsWith('tur:') && unitLook.frontier) {
    const v = buildKitTurret(TURRET_UNITS[sig.slice(4)], 4.2, sig.endsWith('mortar') ? 'arty' : 'plasma');
    if (v) {
      F.shadeModel(v.root);
      const model = bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor: recolorFor(variant, lv) });
      // 위로 솟은 포탑은 위에서 본 폭이 좁다 → 키를 기준으로 몸집을 잡아 너무 커지지 않게
      model.footprint = Math.max(model.footprint, model.height * 0.75);
      return { model, base: 0 };
    }
    return buildTemplate(kind, variant, lv, ph, '');
  }
  // 3.32: 사령관 전용 병력 모델 (병종 id 로 고른다)
  if (sig.startsWith('um:') && unitLook.frontier) {
    const own = forgeNext ? FORGED[sig.slice(3)] : undefined;
    const fsg = forgeNext;
    const build = own ? (ph: number) => own(ph, fsg) : COMMANDER_MODELS[sig.slice(3)] ?? DEFENSE_MODELS[sig.slice(3)];
    forgeOwn = !!own;
    if (build) {
      const base = recolorFor(variant, lv);
      // 제 색을 지켜야 하는 재질(userData.kit: 흑요석·결정)은 아군 공통 보정을 건너뛴다
      const recolor = (m: THREE.Material): THREE.Material => (m.userData.kit || !base ? m.clone() : base(m));
      const g = build(ph); F.shadeChitin(g); F.shadeModel(g);
      // 5.52 도는 포탑이 있는 차량은 모델이 userData 에 포탑·포구를 적어 둔다
      const model = bakeM(g, { recolor, turret: g.userData.turret as THREE.Object3D | undefined, muzzle: g.userData.muzzle as THREE.Object3D | undefined });
      // 4.47 혼자 크게 그리는 사람 모양(기사): 위에서 본 폭이 좁으니 키로 몸집을 잡는다
      if (SOLO_UNITS.has(sig.slice(3))) model.footprint = 0.8;
      // 4.66 영웅: 일반 병력보다 확실히 크게 (위에서 본 폭 기준을 줄이면 화면에서 커진다)
      const heroFoot = HERO_FOOT[sig.slice(3)]; if (heroFoot) model.footprint = heroFoot;
      // 기원 방어 시설: 기본 포탑처럼 키를 기준으로 몸집을 잡는다
      if (sig.slice(3) in DEFENSE_MODELS) model.footprint = Math.max(model.footprint, model.height * 0.75);
      return { model, base: FLY_BASE[sig.slice(3)] ?? 0 };
    }
  }
  const mech = mechFor(kind, variant, lv, sig);
  if (mech) {
    const g = buildMechPose(mech, ph, MECH_HEIGHT[kind as 'soldier' | 'walker'])!;
    const model = bakeM(g, { recolor: recolorFor(variant, lv) });
    // 사람 모양은 위에서 본 폭이 좁다 → 키를 기준으로 몸집을 잡아 너무 커지지 않게
    model.footprint = Math.max(model.footprint, model.height * 0.55);
    return { model, base: 0 };
  }
  // 3.26: 기원별 외형 (위상·항성·잔향·고철 사령관의 기계 병력)
  const kit = unitLook.frontier && (variant === 'ally' || variant === 'friend') ? kitFor(lv.id) : undefined;
  const baseRecolor = recolorFor(variant, lv);
  const recolor = kit
    ? (m: THREE.Material): THREE.Material => {
      // 기원 부품은 아군 공통 보정(푸른 강철 쪽으로 당기기)을 받지 않고 제 색을 지킨다
      if (m.userData.kit) return m.clone();
      const c = (baseRecolor ? baseRecolor(m) : m.clone()) as THREE.MeshStandardMaterial;
      if ('emissive' in c && !c.userData.kit) kit.finish(c, c.emissiveIntensity > 1 && c.emissive.getHex() !== 0, lv.accent);
      return c;
    }
    : baseRecolor;
  // 3.29: 위상·항성·잔향·고철은 사람 모양 틀을 벗어난 기원 전용 모델 (보병·차량·보행기갑 자리)
  if (kit) {
    const om = buildOriginModel(kit.id, kind, ph, lv.accent);
    if (om) {
      if ('group' in om) { F.shadeModel(om.group); return { model: bakeM(om.group, { recolor }), base: 0 }; }
      const v = om.vehicle; F.shadeModel(v.root);
      return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 };
    }
  }
  // 3.11: 대표 기체는 공용 모델에 사령관 부품을 덧붙여 굽는다
  if (sig in SIGNATURES && unitLook.frontier) {
    // 3.15: 부품을 달아도 몸집 기준(위에서 본 폭)은 원래 모델 것을 쓴다 → 부품 때문에 몸이 작아지지 않는다
    const plain = buildTemplate(kind, variant, lv, ph, '');
    const t = buildTemplate(kind, variant, lv, ph, '\u0000' + sig);
    t.model.footprint = plain.model.footprint;
    return t;
  }
  const deco2 = sig.startsWith('\u0000') && sig.slice(1) in SIGNATURES ? SIGNATURES[sig.slice(1)] : undefined;
  // 대표 기체(사령관 부품이 이미 붙는 것)는 기원 부품을 생략하고 재질만 바꾼다
  const K = (root: THREE.Object3D, top?: THREE.Object3D | null) => {
    if (!kit) return;
    // 3.28: 윤곽 바꾸기는 대표 기체에도 (궤도·날개 등). 작은 장식은 대표 기체 부품과 겹치니 생략
    kit.reshape?.(root, top ?? root, kind, lv.accent);
    if (!deco2) kit.deco(root, top ?? root, lv.accent);
  };
  const V = <T extends M.Vehicle>(v: T): T => { if (deco2) deco2(v); K(v.root, v.turret); return v; };
  const soldierDeco = sig.startsWith('cmd:') && unitLook.frontier && sig.slice(4) in SOLDIER_SIGS ? SOLDIER_SIGS[sig.slice(4)] : undefined;
  switch (kind) {
    case 'tank': { const v = V(unitLook.frontier ? shaded(F.buildTank()) : M.buildTank()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'apc': { const v = V(unitLook.frontier ? shaded(F.buildAPC()) : M.buildAPC()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: v.hover ?? 0 }; }
    case 'walker': { const v = V(unitLook.frontier ? shaded(F.buildWalker(ph)) : M.buildWalker()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'artillery': { const v = V(unitLook.frontier ? shaded(F.buildArtillery()) : M.buildArtillery()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'turret': { const v = V(unitLook.frontier ? shaded(F.buildTurret()) : M.buildTurret()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'air': { const g = unitLook.frontier ? shadedG(F.buildDropship()) : M.buildDropship(); K(g); return { model: bakeM(g, { recolor }), base: 9 }; }
    case 'drone': { const g = unitLook.frontier ? shadedG(F.buildDrone()) : droneRoot(); K(g); return { model: bakeM(g, { recolor }), base: 5 }; }
    case 'soldier': { const g = unitLook.frontier ? F.buildSoldier(ph) : soldierRoot(); soldierDeco?.(g); if (kit && !soldierDeco) kit.soldier?.(g, lv.accent); return { model: bakeM(g, { recolor }), base: 0 }; }
    case 'mite': return { model: bakeM(unitLook.frontier ? F.buildMite(ph) : miteRoot(), { recolor }), base: 0 };
    case 'crusher': { if (unitLook.frontier) return { model: bakeM(F.buildCrusher(ph), { recolor }), base: 0 }; const c = M.buildCrusher(); return { model: bakeM(c.root, { recolor }), base: 0 }; }
    case 'wraith': { if (unitLook.frontier) return { model: bakeM(F.buildWraith(), { recolor }), base: 10 }; const c = M.buildWraith(); return { model: bakeM(c.root, { recolor }), base: 10 }; }
  }
}

/* ───────────── 묶음 그리기 ───────────── */

/**
 * 4.79 부드러운 움직임: 한 병종의 여러 자세(서기·걸음 8장·공격·숨쉬기…)를 모양 하나에 '모프 타깃'으로 묶는다.
 * 자세마다 따로 그리던 것(넘기는 그림책)과 달리, 이웃한 두 자세를 비율로 섞어 그 사이 모습까지 그린다.
 * 모든 자세의 점 개수·순서가 같아야 섞을 수 있다 → 다르면 null (예전 방식으로 그린다).
 */
export function morphGeo(parts: BakedPart[]): THREE.BufferGeometry | null {
  const base = parts[0].geo;
  const n = base.attributes.position.count;
  const g0 = base.groups;
  for (const p of parts) {
    const g = p.geo;
    if (g.attributes.position.count !== n || g.groups.length !== g0.length) return null;
    for (let i = 0; i < g0.length; i++) if (g.groups[i].start !== g0[i].start || g.groups[i].count !== g0[i].count) return null;
  }
  const geo = base.clone();
  geo.morphAttributes.position = parts.map((p) => p.geo.attributes.position as THREE.BufferAttribute);
  geo.morphAttributes.normal = parts.map((p) => p.geo.attributes.normal as THREE.BufferAttribute);
  geo.morphTargetsRelative = false;
  // 자세가 바뀌어도 잘리지 않게 모든 자세를 덮는 구
  const box = new THREE.Box3();
  for (const p of parts) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!); }
  geo.boundingBox = box; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return geo;
}

/** 모프 묶음 정보: 자세 번호(frame) → 모프 타깃 순번 */
interface Anim { frames: number[]; idx: Map<number, number>; hull: THREE.BufferGeometry; turret: THREE.BufferGeometry | null }

/**
 * 4.79 섞기 셰이더: three 기본 방식은 점 하나마다 '모든 자세'의 비율을 읽어(자세 20개면 20번) 무겁다.
 * 인스턴스마다 쓰는 자세 4개(번호·비율)만 넘겨서 그 넷만 읽게 바꾼다. 그림자 깊이 그리기에도 같은 것을 쓴다.
 */
const MORPH_PARS = '#include <morphtarget_pars_vertex>\n#ifdef USE_MORPHTARGETS\nattribute vec4 aMorphI;\nattribute vec4 aMorphW;\n#endif';
const MORPH_POS = `#ifdef USE_MORPHTARGETS
  transformed = getMorph(gl_VertexID, int(aMorphI.x), 0).xyz * aMorphW.x;
  if (aMorphW.y > 0.0) transformed += getMorph(gl_VertexID, int(aMorphI.y), 0).xyz * aMorphW.y;
  if (aMorphW.z > 0.0) transformed += getMorph(gl_VertexID, int(aMorphI.z), 0).xyz * aMorphW.z;
  if (aMorphW.w > 0.0) transformed += getMorph(gl_VertexID, int(aMorphI.w), 0).xyz * aMorphW.w;
#endif`;
const MORPH_NRM = `#ifdef USE_MORPHNORMALS
  objectNormal = getMorph(gl_VertexID, int(aMorphI.x), 1).xyz * aMorphW.x;
  if (aMorphW.y > 0.0) objectNormal += getMorph(gl_VertexID, int(aMorphI.y), 1).xyz * aMorphW.y;
  if (aMorphW.z > 0.0) objectNormal += getMorph(gl_VertexID, int(aMorphI.z), 1).xyz * aMorphW.z;
  if (aMorphW.w > 0.0) objectNormal += getMorph(gl_VertexID, int(aMorphI.w), 1).xyz * aMorphW.w;
#endif`;
const morphDone = new WeakSet<THREE.Material>();
export function patchMorph(m: THREE.Material): void {
  if (morphDone.has(m)) return;
  morphDone.add(m);
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <morphtarget_pars_vertex>', MORPH_PARS)
      .replace('#include <morphinstance_vertex>', '')
      .replace('#include <morphtarget_vertex>', MORPH_POS)
      .replace('#include <morphnormal_vertex>', MORPH_NRM);
  };
  m.customProgramCacheKey = () => prevKey() + '|m4';
  m.needsUpdate = true;
}
let morphDepth: THREE.MeshDepthMaterial | null = null;
function morphDepthMat(): THREE.MeshDepthMaterial {
  if (!morphDepth) { morphDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patchMorph(morphDepth); }
  return morphDepth;
}

class Pool {
  hull: THREE.InstancedMesh;
  turret: THREE.InstancedMesh | null;
  count = 0;
  /** 인스턴스마다 섞는 자세 4개: 번호(aMorphI)·비율(aMorphW) */
  private mi: THREE.InstancedBufferAttribute | null = null;
  private mw: THREE.InstancedBufferAttribute | null = null;
  /** shown: 장면에 넣나. 크기만 재는 묶음(새 모형이 대신 서는 병종)은 넣지 않아, 그리지도 않을 재질의 셰이더를 만들지 않는다 */
  constructor(readonly tpl: Template, private scene: THREE.Object3D, private cap = 32, readonly anim: Anim | null = null, private shown = true) {
    if (anim) this.morphAttrs(cap);
    this.hull = this.make(tpl.model.hull, cap, anim?.hull);
    this.turret = tpl.model.turret ? this.make(tpl.model.turret, cap, anim?.turret ?? undefined) : null;
  }
  private morphAttrs(cap: number): void {
    this.mi = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.mi.setUsage(THREE.DynamicDrawUsage);
    this.mw = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.mw.setUsage(THREE.DynamicDrawUsage);
    for (const g of [this.anim!.hull, this.anim!.turret]) if (g) { g.setAttribute('aMorphI', this.mi); g.setAttribute('aMorphW', this.mw); }
  }
  private make(p: BakedPart, cap: number, morph?: THREE.BufferGeometry): THREE.InstancedMesh {
    if (morph) for (const m of p.mats) patchMorph(m);
    const m = new THREE.InstancedMesh(morph ?? p.geo, p.mats, cap);
    // 피격 번쩍임: 인스턴스마다 밝기 배율(평소 1)
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    skipTrailShadow(m, p.mats);
    // InstancedMesh 는 영향값 칸을 스스로 만들지 않는다 (three 가 읽다가 멈춘다). 실제 섞기는 aMorphI·aMorphW 로 한다
    if (morph) { m.customDepthMaterial = morphDepthMat(); m.morphTargetInfluences = new Array(morph.morphAttributes.position?.length ?? 0).fill(0); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.shown) this.scene.add(m);
    return m;
  }
  show(): void { if (this.shown) return; this.shown = true; for (const m of [this.hull, this.turret]) if (m) this.scene.add(m); }
  /** i 번째 인스턴스의 자세 섞기: 영향값 배열 w 에서 큰 것 넷까지 */
  blend(i: number, w: Float32Array): void {
    if (!this.mi || !this.mw) return;
    const I = this.mi.array as Float32Array, W = this.mw.array as Float32Array, o = i * 4;
    I[o] = I[o + 1] = I[o + 2] = I[o + 3] = 0; W[o] = W[o + 1] = W[o + 2] = W[o + 3] = 0;
    let n = 0, sum = 0;
    for (let k = 0; k < w.length; k++) {
      const v = w[k];
      if (v <= 0.002) continue;
      if (n < 4) { I[o + n] = k; W[o + n] = v; n++; sum += v; continue; }
      // 넷이 찼으면 가장 작은 것과 바꾼다
      let lo = 0; for (let j = 1; j < 4; j++) if (W[o + j] < W[o + lo]) lo = j;
      if (v > W[o + lo]) { sum += v - W[o + lo]; I[o + lo] = k; W[o + lo] = v; }
    }
    if (n === 0) { W[o] = 1; return; }
    if (Math.abs(sum - 1) > 1e-3) for (let j = 0; j < 4; j++) W[o + j] /= sum; // 합이 1이어야 모양이 줄지 않는다
  }
  ensure(n: number): void {
    if (n <= this.cap) return;
    while (this.cap < n) this.cap *= 2;
    if (this.anim) this.morphAttrs(this.cap);
    for (const k of ['hull', 'turret'] as const) {
      const old = this[k];
      if (!old) continue;
      this.scene.remove(old); old.dispose();
      this[k] = this.make(k === 'hull' ? this.tpl.model.hull : this.tpl.model.turret!, this.cap, k === 'hull' ? this.anim?.hull : this.anim?.turret ?? undefined);
    }
  }
  begin(): void { this.count = 0; }
  end(): void {
    const n = this.count;
    for (const m of [this.hull, this.turret]) if (m) { m.count = n; m.visible = n > 0; upload(m.instanceMatrix, n); upload(m.instanceColor!, n); }
    if (this.mi && this.mw) { upload(this.mi, n); upload(this.mw, n); }
  }
  /** i 번째 인스턴스의 밝기 (1 = 평소, 맞으면 잠깐 밝게) */
  glow(i: number, k: number, tint?: readonly [number, number, number]): void {
    const r = tint ? tint[0] * k : k, g = tint ? tint[1] * k : k, b = tint ? tint[2] * k : k * 0.95;
    this.hull.instanceColor!.setXYZ(i, r, g, b);
    this.turret?.instanceColor!.setXYZ(i, r, g, b);
  }
}

/* ───────────── 변이 고치 (3.1.0) ───────────── */

/**
 * 반쪽 고치 껍질 (z ≥ 0 쪽 절반). 아래 가장자리(y≈0, z=0)가 경첩이라 x 축으로 돌리면 바깥으로 벌어진다.
 * 울퉁불퉁한 생체 껍질에 세로 핏줄(정점 색으로 밝게)이 돈다.
 */
function cocoonGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 28, 22, 0, Math.PI);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ang = Math.atan2(v.z, v.x);
    // 마디: 가로로 도는 고랑 (번데기 껍질의 마디)
    const ring = Math.abs(Math.sin((v.y + 1) * 4.2));
    const bump = (0.93 + 0.07 * ring) * (1 + 0.04 * Math.sin(ang * 9 + v.y * 6));
    const taper = 1 - Math.max(0, v.y) * 0.3; // 위가 좁은 알 모양
    pos.setXYZ(i, v.x * bump * taper, v.y + 0.95, v.z * bump * taper);
    // 고랑은 어둡게, 마디 등성이와 세로 핏줄은 밝게
    const vein = Math.pow(Math.max(0, Math.cos(ang * 5 + v.y * 2)), 10) * (1 - Math.abs(v.y) * 0.5);
    const c = Math.min(1, 0.22 + 0.33 * ring + 0.6 * vein);
    col.set([c, c * 0.92, c], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

class CocoonLayer {
  mesh: THREE.InstancedMesh;
  count = 0;
  private cap = 16;
  private geo = cocoonGeo();
  private mat = new THREE.MeshStandardMaterial({
    color: 0xc9a0ee, vertexColors: true, roughness: 0.38, metalness: 0.05,
    emissive: 0x2a0f3c, emissiveIntensity: 0.6, side: THREE.DoubleSide,
  });
  constructor(private scene: THREE.Object3D) { this.mesh = this.make(); }
  private make(): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    this.scene.add(m);
    return m;
  }
  begin(): void { this.count = 0; }
  /**
   * 고치 한 쌍(반쪽 둘)을 놓는다. 몸을 앞뒤로 길게 감싸고, 갈라질 땐 좌우로 벌어진다.
   * rx: 앞뒤 반지름 · rz: 좌우 반지름 · h: 높이 배율(m)
   */
  add(x: number, y: number, z: number, yaw: number, rx: number, rz: number, h: number, c: NonNullable<MorphPose['cocoon']>, t: number): void {
    if (c.grow <= 0.01) return;
    if (this.count + 2 > this.cap) {
      while (this.count + 2 > this.cap) this.cap *= 2;
      const old = this.mesh; this.scene.remove(old); old.dispose(); this.mesh = this.make();
    }
    const swell = 1 + 0.08 * c.pulse;
    const shiver = c.open === 0 ? Math.sin(t * 40) * 0.025 * c.pulse : 0; // 맥박 칠 때 파르르 떤다
    const k = 1 + 0.9 * c.pulse;
    const g = c.grow;
    const sx = rx * swell * (0.4 + 0.6 * g), sy = h * swell * g, sz = rz * swell * (0.4 + 0.6 * g);
    for (let side = 0; side < 2; side++) {
      // 껍질 바깥 아래 가장자리(z = sz)를 경첩 삼아 꽃잎처럼 바깥으로 젖혀진다:
      // 자리 · 방향(유닛 방향 + 좌우) · 경첩으로 옮김 · 젖힘 · 경첩에서 되돌림 · 크기
      _q.setFromAxisAngle(UP, yaw + shiver + side * Math.PI);
      _p.set(x, y - c.sink * h * 0.9, z);
      _m.compose(_p, _q, _one);
      _m.multiply(_m2.makeTranslation(0, 0, sz * 0.92));
      _m.multiply(_m2.makeRotationX(c.open));
      _m.multiply(_m2.makeTranslation(0, 0, -sz * 0.92));
      _m.multiply(_m2.makeScale(sx, sy, sz));
      this.mesh.setMatrixAt(this.count, _m);
      this.mesh.instanceColor!.setXYZ(this.count, k, k * 0.92, k * 1.08);
      this.count++;
    }
  }
  end(): void {
    this.mesh.count = this.count; this.mesh.visible = this.count > 0;
    upload(this.mesh.instanceMatrix, this.count); upload(this.mesh.instanceColor!, this.count);
  }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

import { upload } from './lean';
import { fuseModel } from './fuse';
const FUSE = !(typeof location !== 'undefined' && location.search.includes('nofuse'));
import { SiegeLayer, siegeAmount, ease as siegeEase } from './siegeKit';
import { MOUND_REACH, MoundLayer, digState, placeMounds } from './digKit';
import { arriveState, type Arrival } from './arrive';
const UP = new THREE.Vector3(0, 1, 0), _one = new THREE.Vector3(1, 1, 1), _m2 = new THREE.Matrix4();
const _lp: LifePose = { pitch: 0, roll: 0, yaw: 0, lift: 0, fwd: 0, side: 0, sx: 1, sy: 1, sz: 1 };
const FWD_AX = new THREE.Vector3(0, 0, 1), SIDE_AX = new THREE.Vector3(1, 0, 0), _qt = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _off = new THREE.Vector3();

/** 화면에 보이는 크기 = 판정 반경 × 이 배율 (판정 원보다 조금 크게 그려야 손가락 아래에서도 보인다) */
const LOOK = 1.7;
/** 발자국이 좁고 키가 큰 몸은 너비에 맞추면 너무 커진다: 그림만 줄인다 (판정 크기는 그대로) */
const SLENDER: Record<string, number> = { en_lastKnight: 0.52, cv_ember: 0.52, fp_orden: 0.52, fp_echo: 0.5, en_coldMote: 0.8, wa_shrine: 0.68, nb_porter: 0.72 };
/**
 * 걷는 병종의 보폭: 걸음 한 주기(왼발·오른발 한 번씩)에 몸이 나아가는 거리(모델 단위).
 * 화면 배율로 나눠 걸음 빠르기를 정하므로, 디딘 발이 땅에서 미끄러지지 않는다.
 * (디딘 발이 반 주기 동안 앞→뒤로 쓸고 가는 거리 × 2 로 셈. 보병은 직접 보고 맞춘 값)
 */
/** 사격 자세 묶음 번호 (걸음 자세 번호와 겹치지 않게) */
const SHOOT_FRAME = 99;
/** 4.66 공격 자세 3단계(내려치는 순간 → 이어 휘두름 → 거두기): 프레임 100~102, 모델에는 ph = ATTACK_POSE + 단계/3 */
const ATTACK_FRAME = 100;
/** 4.67 영웅 숨쉬기 자세 번호 (IDLE_FRAME + 0..IDLE_STEPS-1) */
const IDLE_FRAME = 120;
/** 4.78.1 유성락 자세 (DIVE_FRAME + 0~3) */
const DIVE_FRAME = 140;
const DIVE_UNITS = new Set(['hlv_hero', 'exm_hero']);
const WALK_STRIDE: Partial<Record<ModelKind, number>> = { soldier: 1.27, walker: 5.8, mite: 0.88, crusher: 2.8 };
/** 5.108.1 떠서 가는 보병: 땅을 딛지 않으니 1초에 한 번쯤 느리게 일렁인다 (사람 걸음 값을 쓰면 1초에 네 번 떨린다) */
const FLOAT_STRIDE = 5;
/** 자세 한 바퀴에 나아가는 거리 (없으면 걷는 자세가 없는 병력) */
export const strideOf = (kind: ModelKind, def: UnitDef): number | undefined => KNIGHT_STRIDE[def.id] ?? (kind === 'soldier' && def.visual.locomotion === 'hover' ? FLOAT_STRIDE : WALK_STRIDE[kind]);
/** 4.67 공격 단계 경계 (준비·치기는 짧고 거두기는 길게) */
const ATK_EDGES = [0.1, 0.2, 0.32, 0.5, 0.72];
/** 4.79 자세 섞기: 끄려면 주소 뒤에 ?noblend. 동작이 바뀔 때 넘어가는 시간(초) */
const blendOn = !(typeof location !== 'undefined' && location.search.includes('noblend'));
const BLEND_SEC = 0.12;
/** 자세 번호 → 동작 묶음 (같은 묶음 안에서는 바로 섞고, 묶음이 바뀌면 천천히 넘어간다) */
function clipOf(f: number): number { return f < 0 ? -1 : f < F.WALK_FRAMES ? 0 : f >= EXM_FRAME ? Math.floor(f / 10) * 10 : f >= DIVE_FRAME ? f : f >= IDLE_FRAME ? IDLE_FRAME : f >= ATTACK_FRAME ? ATTACK_FRAME : f; }
/** 4.79 방향을 부드럽게 따라가는 빠르기 (1/초) */
const YAW_RATE = 14;
/** 4.79 쓰러지는 연출 시간(초) */
export const DEATH_SEC = 0.75;
/** 쓰러지는 모양: 0 없음 · 1 옆으로 넘어짐(사람·보행기) · 2 주저앉음(생물) · 3 가라앉음(차량) · 4 흩어짐(유령·위상) · 5 추락(비행) · 6 깨짐(결정·얼음) · 7 허물어짐(돌) */
type DeathStyle = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export function deathStyle(kind: ModelKind, def: UnitDef): DeathStyle {
  if (def.tags.includes('structure') || def.stats.moveSpeed <= 0) return 0;
  if (kind === 'air' || kind === 'drone') return 5;
  if (unitLook.frontier) { const f = fallOf(def); if (f === 'crystal' || f === 'ice') return 6; if (f === 'stone') return 7; if (f === 'ghost') return 4; if (f === 'wood') return 1; } // 5.154 몸의 재질대로 (아레나는 그대로)
  if (kind === 'wraith') return 4;
  if (kind === 'mite' || kind === 'crusher') return 2;
  if (kind === 'soldier' || kind === 'walker') return def.tags.includes('bio') && kind === 'walker' ? 2 : 1;
  return 3;
}
interface DeathRec { id: string; pool: Pool; n: number; m: THREE.Matrix4[]; tm: THREE.Matrix4 | null; w: Float32Array[]; style: DeathStyle; seen: number; at: number; side: number; /** 발 디딘 높이 · 쓰러지기 시작한 높이와 방향 */ floor: number; y?: number; yaw?: number }
const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dq2 = new THREE.Quaternion();
const DEATH_AX = new THREE.Vector3(1, 0, 0), DEATH_AX2 = new THREE.Vector3(0, 0, 1);
/** 쓰러지는 연출을 끄려면 주소 뒤에 ?nodeath */
const deathOn = !(typeof location !== 'undefined' && location.search.includes('nodeath'));
/** 각도 a 를 b 쪽으로 k(0~1) 만큼 (짧은 쪽으로) */
function lerpAngle(a: number, b: number, k: number): number { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; }

/** 화면 방향 시안: 유닛 크기 배율 */
export const unitLook = { scale: 1, allyCool: 0, rim: 0, player: '#3fb4ff', enemy: '#ff6a2a', /** 개척 전선 모델을 쓴다 */ frontier: false,
  /** 5.14 움직임 1차(보통 병력의 공격 동작·숨쉬기·움찔): ?nomotion 이나 화질 '낮음'이면 끈다 */ motion: true };

/**
 * 5.14 움직임 1차를 받는 병력: 0 없음 · 1 숨쉬기만(휘두르는 기사처럼 제 공격 자세가 있는 것) · 2 공격 동작 + 숨쉬기.
 * 보병·보행 기갑(사람 모양·다리 기계)만. 영웅처럼 손으로 지은 동작이 있는 병종은 그것을 쓴다.
 */
export function genMotionOf(kind: ModelKind, defId: string): 0 | 1 | 2 {
  if (!unitLook.motion || !unitLook.frontier || (kind !== 'soldier' && kind !== 'walker')) return 0;
  if (defId in CLOSE_UNITS) return 1;
  if (ATTACK_UNITS.has(defId) || IDLE_UNITS.has(defId) || EXM_UNITS.has(defId) || DIVE_UNITS.has(defId)) return 0;
  return SWING_UNITS.has(defId) ? 1 : 2;
}

/**
 * 움직임 2차(차량·비행체 몸 기울기)를 받는 병력: 0 없음 · 1 지상 차량(전차·장갑차·자주포) · 2 비행체(공중기·드론·날벌레).
 * 포탑 없는 부양 장갑차는 4.44.1 의 떠다니는 기울기를 그대로 쓴다. 붙박이 시설은 없다.
 */
export function rideModeOf(kind: ModelKind, def: UnitDef, hasTurret: boolean): 0 | 1 | 2 {
  if (!unitLook.motion || rideUrlOff || !unitLook.frontier || def.stats.moveSpeed <= 0 || def.tags.includes('structure')) return 0;
  if (kind === 'air' || kind === 'drone' || kind === 'wraith') return 2;
  if (kind === 'tank' || kind === 'apc' || kind === 'artillery') return def.visual.locomotion === 'hover' && !hasTurret ? 0 : 1;
  return 0;
}
/** 병종 → 그 병종을 거느린 사령관의 기원 (소환물은 id 앞머리로 찾는다: orr_shardling → 시간 직조자의 위상) */
let ORIGIN_OF: Map<string, string> | null = null;
function unitOrigin(id: string): string | undefined {
  if (!ORIGIN_OF) {
    ORIGIN_OF = new Map();
    const pre = new Map<string, string>();
    for (const c of commanders) for (const u of [...c.units, ...(c.hero ? [c.hero.unit] : [])]) { ORIGIN_OF.set(u.id, c.origin ?? '강철'); pre.set(u.id.split('_')[0], c.origin ?? '강철'); }
    for (const [p, o] of pre) ORIGIN_OF.set(`${p}_`, o);
  }
  return ORIGIN_OF.get(id) ?? ORIGIN_OF.get(`${id.split('_')[0]}_`);
}

/**
 * 움직임 3차(생동감)를 받는 병력: 0 없음 · 1 군체 · 2 망령 · 3 결정체 · 4 맨몸 투사 (motion.ts 의 LIFE_*).
 *  - 생물(작은 벌레·큰 짐승 모델): 기어 다니면 군체(꿈틀거림), 떠다니면 망령(일렁임), 사람 모양 투사(자르칸 병력)는 걸음 들썩임
 *  - 포탑 없이 떠다니는 기체: 잔향(망령) 기원·echo 꾸밈이면 망령, 위상 기원·phase 꾸밈이면 결정체
 * 보병·보행 기갑(1차)·차량·비행체(2차)·붙박이 시설·손으로 지은 동작이 있는 영웅은 빼서 겹치지 않게 한다.
 */
export function lifeModeOf(kind: ModelKind, def: UnitDef, hasTurret: boolean): LifeMode {
  if (!unitLook.motion || lifeUrlOff || !unitLook.frontier || def.stats.moveSpeed <= 0 || def.tags.includes('structure')) return 0;
  if (kind === 'soldier' || kind === 'walker' || kind === 'turret' || rideModeOf(kind, def, hasTurret) !== 0) return 0;
  if (!(def.id in CLOSE_UNITS) && !BEAST_UNITS.has(def.id) && (ATTACK_UNITS.has(def.id) || IDLE_UNITS.has(def.id) || EXM_UNITS.has(def.id) || DIVE_UNITS.has(def.id))) return 0;
  const loco = def.visual.locomotion;
  if (kind === 'mite' || kind === 'crusher') {
    if (loco === 'hover') return LIFE_GHOST;
    return BEAST_UNITS.has(def.id) || (loco === 'foot' && def.id in KNIGHT_STRIDE) ? LIFE_GAIT : LIFE_HIVE;
  }
  if (kind === 'apc' && loco === 'hover' && !hasTurret) {
    const o = def.side === 'enemy' ? undefined : unitOrigin(def.id), kit = def.visual.kit;
    if (o === '잔향' || kit === 'echo') return LIFE_GHOST;
    if (o === '위상' || o === '결정' || kit === 'phase') return LIFE_CRYSTAL;
  }
  return 0;
}

/** 지상 차량의 잔떨림 세기: 궤도가 가장 크고, 부양은 떨지 않는다 */
const JITTER_AMP: Record<string, number> = { tracks: 1, wheels: 0.7, rail: 0.35, legs: 0.5, foot: 0.5, hover: 0 };

export class UnitLayer {
  private pools = new Map<string, Pool>();
  private kindCache = new Map<string, { kind: ModelKind; variant: Variant; livery: Livery; sig: string }>();
  /** 유닛별 걸음 위상(0~1)과 마지막으로 잰 시각 */
  private phase = new Map<number, number>();
  private lastT = new Map<number, number>();
  /** 4.67 영웅 공격: 직전 반동 값 · 공격을 시작한 시각 */
  private lastRecoil = new Map<number, number>();
  private atkAt = new Map<number, number>();
  /** 5.8 영웅마다 지금까지 한 공격 수 (평타 동작을 돌아가며 고른다) */
  private atkN = new Map<number, number>();
  /** 4.44.1 떠다니는 기체의 기울기: 앞으로 숙임(pitch)·돌 때 옆으로 눕기(roll)를 부드럽게 따라간다 */
  private tilt = new Map<number, { x: number; y: number; f: number; t: number; pitch: number; roll: number }>();
  /** 움직임 2차: 차량·비행체의 몸 기울기(가속·회전·반동)를 부드럽게 따라간다 */
  private rides = new Map<number, RideState>();
  /** 움직임 3차: 군체·망령·결정체의 생동감(꿈틀거림·일렁임·흔들림·덮치기)을 부드럽게 따라간다 */
  private lifes = new Map<number, LifeState>();

  private cocoons: CocoonLayer;
  private siege: SiegeLayer;
  /** 5.6 땅속 이동 흙더미 · 잠복 흙 */
  private mounds: MoundLayer;
  /** 5.198.9 땅속에 숨어 있는 병력과 그 위 흙더미의 반지름 (엔진 거리) */
  readonly dug = new Map<number, number>();
  /** 5.6 잠복 묻힘 정도 (부드럽게 따라간다) */
  /** 5.144 공세마다 적이 나오는 모습 (전장이 채운다. 없으면 전처럼 그 자리에 나타난다) */
  arrivals: Map<string, Arrival> | null = null;
  private sinks = new Map<number, { v: number; t: number }>();

  /** owner: 병종 id → 그 병종을 가진 사령관 id (도색 고르기) */
  constructor(private scene: THREE.Object3D, private owner: (defId: string) => string | undefined = () => undefined) {
    this.cocoons = new CocoonLayer(scene);
    this.siege = new SiegeLayer(scene);
    this.mounds = new MoundLayer(scene);
  }

  /** 5.170 땅에서 솟은 흙의 색 (전장의 땅 색) */
  setSoil(rgb: readonly [number, number, number]): void { this.mounds.setSoil(rgb); }

  kindOf(def: UnitDef): { kind: ModelKind; variant: Variant; livery: Livery; sig: string } {
    let k = this.kindCache.get(def.id);
    if (!k) {
      let c = classify(def);
      // 4.47 영웅 기사: 보병이지만 세 명 한 조가 아니라 한 명을 크게
      if ((SOLO_UNITS.has(def.id) || bodyMotion.set?.owns?.(def.id)) && c.kind === 'soldier') c = { ...c, kind: 'walker' };
      const own = this.owner(def.id);
      k = { ...c, livery: c.variant === 'enemy' ? DEFAULT_LIVERY : (own && LIVERIES[own]) || DEFAULT_LIVERY, sig: def.id in UPGRADED ? `um:${def.id}` : def.id in SHIP_UNITS && c.variant !== 'enemy' ? `ship:${def.id}` : def.id in TURRET_UNITS ? `tur:${def.id}` : def.visual.kit && c.variant === 'enemy' ? `${ENEMY_KIT}${def.visual.kit}${def.visual.tone ? `:${def.visual.tone}` : ''}` : def.id in COMMANDER_MODELS || def.id in DEFENSE_MODELS ? `um:${def.id}` : def.id in SIGNATURES ? def.id : c.kind === 'soldier' && own && own in SOLDIER_SIGS && c.variant !== 'enemy' ? `cmd:${own}` : '' };
      this.kindCache.set(def.id, k);
    }
    return k;
  }

  /** 유닛 하나의 모양 열쇠: AI 아군의 기계 병력은 friend (초록 테두리) */
  look(u: UnitState, def: UnitDef): { kind: ModelKind; variant: Variant; livery: Livery; sig: string } {
    const k = this.kindOf(def);
    const r = u.controller === 'allyAI' && k.variant === 'ally' ? { ...k, variant: 'friend' as Variant } : k;
    // 5.38 케흐트: 허물은 벗은 병력 모양 그대로의 빈 껍질, 껍질을 벗은 겹껍질 거구는 겹이 줄어든 모양
    if (u.husk) return { ...r, sig: `um:kt_husk_${u.husk}` };
    if (u.ktLayers && u.defId === 'kt_giant') return { ...r, sig: `um:kt_giant_l${Math.min(2, u.ktLayers)}` };
    // 5.114 시구르: 도끼를 던져 둔 동안은 맨손
    if (u.bareHands) return { ...r, sig: `um:${u.defId}_bare` };
    if (u.dashing) return { ...r, sig: 'um:rh_hero_dash' };
    // 3.43: 고치를 깨고 나온 변이체는 가시·혹이 돋은 다른 모델
    const m = mutantLook(u, this.now) ? { ...r, sig: MUTANT_SIG + r.sig } : r;
    // 벼림 겉모습: 단계(1~3)마다 부품을 덧붙여 미리 구운 다른 모양 (색 덧칠이 아니라서 냉기·공포 색에 덮이지 않는다)
    const fs = u.forgeEff ? forgeStage(u.forgeEff) : 0;
    return fs ? { ...m, sig: FORGE_SIG[fs] + m.sig } : m;
  }
  private now = 0;

  /** f: 걸음 자세 번호(-1 = 서 있음). 걸음 자세의 크기 기준은 서 있는 자세에 맞춘다(다리 흔들림에 몸집이 출렁이지 않게) */
  /** own: 새 모형이 대신 그리는 병종(id)이 크기만 재려고 부른다. 치수가 적혀 있으면 모형을 짓지 않는다 */
  private pool(kind: ModelKind, variant: Variant, lv: Livery, f = -1, sig = '', own = false, id = ''): Pool {
    const g = own && unitLook.frontier ? bodyMotion.set?.gaugeOf?.(id) : undefined;
    if (g) { let q = this.pools.get(`gauge:${id}`); if (!q) { q = new Pool(gaugeTemplate(g), this.scene, 1, null, false); this.pools.set(`gauge:${id}`, q); } return q; }
    const key = `${kind}:${variant}:${lv.id}:${f}:${sig}`;
    let p = this.pools.get(key);
    if (!p) { p = new Pool(this.tplOf(kind, variant, lv, f, sig), this.scene, f < 0 ? 32 : 8, null, !own); this.pools.set(key, p); }
    if (!own) p.show();
    return p;
  }
  private tpls = new Map<string, Template>();
  /** 자세 하나의 구운 모양 (그리기 묶음은 만들지 않는다) */
  private tplOf(kind: ModelKind, variant: Variant, lv: Livery, f = -1, sig = ''): Template {
    const key = `${kind}:${variant}:${lv.id}:${f}:${sig}`;
    let tpl = this.tpls.get(key);
    if (!tpl) {
      // 5.14 움직임 1차 자세: 이미 구운 모양을 휘어 만든다 (모델을 새로 짓지 않아 싸다).
      // 보행 기계의 공격 세 장은 원래 쏘기 자세(팔을 든 모습)에서, 나머지는 서 있는 모양에서
      if (isGenFrame(f)) {
        const st = this.tplOf(kind, variant, lv, f < GEN_IDLE_FRAME && mechFor(kind, variant, lv, sig) ? SHOOT_FRAME : -1, sig);
        tpl = { model: bendModel(st.model, f), base: st.base };
        this.tpls.set(key, tpl);
        return tpl;
      }
      const ps = plainSig(sig);
      if (f >= POSE_FRAME) {
        const id = ps.slice(3), P = bodyMotion.set!.poses(id)![f - POSE_FRAME], src = this.tplOf(kind, variant, lv, P.src, sig);
        tpl = { model: poseModel(src.model, this.tplOf(kind, variant, lv, -1, sig).model, P, bodyMotion.set!.build(id), P.to === undefined ? undefined : this.tplOf(kind, variant, lv, P.to, sig).model), base: src.base };
        tpl.model.footprint = this.tplOf(kind, variant, lv, -1, sig).model.footprint;
        this.tpls.set(key, tpl);
        return tpl;
      }
      emblemNext = wantsEmblem(kind, variant, lv) && !(ps.startsWith('um:') && (SOLO_UNITS.has(ps.slice(3)) || NO_EMBLEM.has(ps.slice(3)))) ? { lv, backing: variant !== 'bio' } : null;
      try { tpl = buildTemplate(kind, variant, lv, f === SHOOT_FRAME ? SHOOT_POSE : f >= EXM_FRAME ? exmPh(f) : f >= DIVE_FRAME ? F.DIVE_POSE + (f - DIVE_FRAME) / F.DIVE_STEPS : f >= IDLE_FRAME ? IDLE_POSE + (f - IDLE_FRAME) / IDLE_STEPS : f >= ATTACK_FRAME ? ATTACK_POSE + (f - ATTACK_FRAME) / ATTACK_STEPS : f < 0 ? -1 : f / F.WALK_FRAMES, sig); } finally { emblemNext = null; }
      if (f >= 0) tpl.model.footprint = this.tplOf(kind, variant, lv, -1, sig).model.footprint;
      if (FUSE) tpl.model = fuseModel(tpl.model); // 5.86 색·거칠기만 다른 재질을 한 번에 그린다
      this.tpls.set(key, tpl);
    }
    return tpl;
  }

  /** 4.79 이 병종이 가질 수 있는 자세 번호 전부 (서기 하나뿐이면 섞을 것이 없다) */
  private framesFor(kind: ModelKind, def: UnitDef, l: { variant: Variant; livery: Livery; sig: string }): number[] {
    const fr = [-1];
    if (!unitLook.frontier) return fr;
    if (strideOf(kind, def)) for (let i = 0; i < F.WALK_FRAMES; i++) fr.push(i);
    const gen = genMotionOf(kind, def.id);
    // 5.14: 공격 동작을 받는 보행 기계는 쏘기 한 장 대신 세 장 (아래)
    if (SWING_UNITS.has(def.id) || (gen !== 2 && mechFor(kind, l.variant, l.livery, l.sig))) fr.push(SHOOT_FRAME);
    if (gen === 2) for (let i = 0; i < GEN_ATK_STEPS; i++) fr.push(GEN_ATK_FRAME + i);
    if (gen) fr.push(GEN_IDLE_FRAME);
    if (ATTACK_UNITS.has(def.id)) for (let i = 0; i < ATTACK_STEPS; i++) fr.push(ATTACK_FRAME + i);
    if (IDLE_UNITS.has(def.id)) for (let i = 0; i < IDLE_STEPS; i++) fr.push(IDLE_FRAME + i);
    if (DIVE_UNITS.has(def.id)) for (let i = 0; i < F.DIVE_STEPS; i++) fr.push(DIVE_FRAME + i);
    // 5.8 엑스마키나: 평타 두 가지 더 · 스킬 셋 · 제네시스
    if (EXM_UNITS.has(def.id)) fr.push(...exmFrames());
    bodyMotion.set?.poses(def.id)?.forEach((_, i) => fr.push(POSE_FRAME + i));
    return fr;
  }
  /**
   * 섞어 그리기 묶음: 모양 구조가 같은 자세끼리 한 묶음 (영웅은 공격 자세에 칼빛 같은 부품이 더 붙어 묶음이 둘 이상일 수 있다).
   * 자세 f 가 든 묶음을 돌려준다. 아직 굽는 중이거나 섞을 것이 없으면 null (예전처럼 자세마다 따로 그린다).
   * 굽기는 한 화면에 몇 ms 씩만 나눠서 한다 (영웅은 자세가 20개 넘어 한 번에 구우면 화면이 멈칫한다).
   */
  private animPool(kind: ModelKind, def: UnitDef, l: { variant: Variant; livery: Livery; sig: string }, f: number): Pool | null {
    if (!blendOn || bodyMotion.set?.owns?.(def.id)) return null;
    const key = `${kind}:${l.variant}:${l.livery.id}:${l.sig}`;
    const g = this.anims.get(key);
    if (g === undefined) {
      const frames = this.framesFor(kind, def, l);
      if (frames.length < 2) { this.anims.set(key, null); return null; }
      this.anims.set(key, { kind, l, frames, next: 0, by: new Map() });
      this.queue.push(key);
      return null;
    }
    if (!g || g.next < g.frames.length) return null;
    return g.by.get(f) ?? null;
  }
  /** 굽기 줄: 한 화면에 budget ms 만큼만 자세를 굽고, 다 구운 병종은 묶음을 만든다 */
  private pump(budget: number): void {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budget) {
      const g = this.anims.get(this.queue[0]);
      if (!g) { this.queue.shift(); continue; }
      if (g.next < g.frames.length) {
        try { this.tplOf(g.kind, g.l.variant, g.l.livery, g.frames[g.next], g.l.sig); g.next++; }
        catch { this.anims.set(this.queue.shift()!, null); } // 굽지 못하면 예전 방식으로
        continue;
      }
      this.queue.shift();
      // 구조가 같은 자세끼리 묶는다 (점 개수·묶음 경계가 같으면 같은 구조)
      const sigOf = (b?: BakedPart) => b ? `${b.geo.attributes.position.count}|${b.geo.groups.map((x) => x.count).join(',')}` : '-';
      const groups = new Map<string, number[]>();
      for (const f of g.frames) {
        const m = this.tplOf(g.kind, g.l.variant, g.l.livery, f, g.l.sig).model;
        const k = sigOf(m.hull) + '/' + sigOf(m.turret);
        (groups.get(k) ?? groups.set(k, []).get(k)!).push(f);
      }
      for (const frames of groups.values()) {
        if (frames.length < 2) continue;
        const tps = frames.map((f) => this.tplOf(g.kind, g.l.variant, g.l.livery, f, g.l.sig));
        const hull = morphGeo(tps.map((t) => t.model.hull));
        const tur = tps[0].model.turret ? morphGeo(tps.map((t) => t.model.turret!)) : null;
        if (!hull || (tps[0].model.turret && !tur)) continue;
        // 묶음의 기준 모양은 서 있는 자세(있으면)로: 크기·포탑 중심이 예전과 같게
        const base = frames.includes(-1) ? this.tplOf(g.kind, g.l.variant, g.l.livery, -1, g.l.sig) : tps[0];
        const p = new Pool(base, this.scene, 16, { frames, idx: new Map(frames.map((f, i) => [f, i])), hull, turret: tur });
        this.animList.push(p);
        for (const f of frames) g.by.set(f, p);
      }
    }
  }
  /** 서 있는 모양과, 묶이지 못해 자세마다 따로 그리는 모양들을 미리 세운다. 그 자세를 처음 취할 때 굽고 셰이더를 만드느라 멈칫하지 않는다 (아레나가 쓴다) */
  loosen(): void { for (const g of this.anims.values()) if (g && g.next >= g.frames.length) for (const f of g.frames) if (f < 0 || !g.by.has(f)) this.pool(g.kind, g.l.variant, g.l.livery, f, g.l.sig); }
  private queue: string[] = [];
  private animList: Pool[] = [];
  private anims = new Map<string, { kind: ModelKind; l: { variant: Variant; livery: Livery; sig: string }; frames: number[]; next: number; by: Map<number, Pool> } | null>();
  /** 4.79 유닛(보병은 한 사람)마다 지금 섞고 있는 자세 영향값 — 동작이 바뀔 때 0.15초에 걸쳐 넘어간다 */
  private blendState = new Map<number, { w: Float32Array; from: Float32Array; at: number; clip: number; pool: Pool; soft?: Float32Array; last?: number }>();
  private _tw = new Float32Array(128);
  /** 원하는 자세(a,b,f)를 영향값으로 바꾸고, 동작이 바뀌었으면 이전 모습에서 부드럽게 넘긴다 */
  private weights(key: number, p: Pool, a: number, b: number, f: number, t: number): Float32Array {
    const an = p.anim!, n = an.frames.length;
    const tw = this._tw; tw.fill(0, 0, n);
    // 다음 자세가 다른 묶음에 있으면(구조가 달라) 섞지 않는다
    const ia = an.idx.get(a) ?? 0, ib = an.idx.get(b) ?? ia;
    tw[ia] += 1 - f; tw[ib] += f;
    const clip = this.nc ?? clipOf(a), sec = bodyMotion.set ? (this.nc === undefined && a >= ATTACK_FRAME && a < POSE_FRAME ? 0.1 : bodyMotion.set.blendSec) : BLEND_SEC;
    let s = this.blendState.get(key);
    if (!s || s.pool !== p) { s = { w: new Float32Array(n), from: new Float32Array(n), at: -1, clip, pool: p }; s.w.set(tw.subarray(0, n)); this.blendState.set(key, s); return s.w; }
    if (clip !== s.clip) { s.from.set(s.w); s.at = t; s.clip = clip; }
    const k = s.at < 0 ? 1 : Math.min(1, (t - s.at) / sec);
    if (k >= 1) { s.at = -1; s.w.set(tw.subarray(0, n)); }
    else { const e = k * k * (3 - 2 * k); for (let i = 0; i < n; i++) s.w[i] = s.from[i] + (tw[i] - s.from[i]) * e; }
    // 이어 그리기: 자세가 바뀌는 꺾인 자리를 한 번 더 둥글린다 (아레나)
    if (bodyMotion.set) {
      const o = (s.soft ??= s.w.slice()), q = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - (s.last ?? t))) / 0.03); s.last = t;
      for (let i = 0; i < n; i++) o[i] += (s.w[i] - o[i]) * q;
      return o;
    }
    return s.w;
  }

  /** 5.14 이 유닛의 자세 묶음이 다 구워져 섞어 그릴 수 있는가 */
  private readyMemo = new Map<number, { s: number; v: boolean }>();
  private animReady(kind: ModelKind, def: UnitDef, u: UnitState): boolean {
    if (!blendOn) return false;
    // 한 화면에 유닛마다 여러 번 묻는다 (보병은 사람마다) → 한 번만 셈
    const m = this.readyMemo.get(u.uid);
    if (m && m.s === this.stamp) return m.v;
    const v = this.animReady0(kind, def, u);
    if (m) { m.s = this.stamp; m.v = v; } else this.readyMemo.set(u.uid, { s: this.stamp, v });
    return v;
  }
  private animReady0(kind: ModelKind, def: UnitDef, u: UnitState): boolean {
    const l = this.look(u, def);
    const g = this.anims.get(`${kind}:${l.variant}:${l.livery.id}:${l.sig}`);
    // 서 있는 모양과 새 자세가 한 묶음에 들어 있어야 섞을 수 있다
    const p = g?.by.get(-1);
    return !!p && g!.by.get(GEN_IDLE_FRAME) === p;
  }
  /** 5.14 맞았을 때 움찔하는 정도 (0~1): 맞은 순간 빠르게 젖혔다가 천천히 돌아온다 */
  private flinch = new Map<number, { v: number; t: number }>();
  /** 5.59 이번 공격이 묵직하게 들어갔으면 닿은 자세에서 멈칫할 시간(초) */
  private hitchOf(u: UnitState): number { return unitLook.motion && u.hitchAt !== undefined && Math.abs(this.now - u.hitchAt) < 0.6 ? HITCH_HOLD : 0; }
  /** 5.59 이번 화면에서 새로 터진 묵직한 한 방의 세기 (battle3d 가 읽고 비운다) */
  thump = { k: 0, x: 0, z: 0 };
  private flinchOf(u: UnitState, t: number): number {
    const want = Math.min(1, u.hitFlash / 0.12);
    let f = this.flinch.get(u.uid);
    if (!f) { if (want <= 0) return 0; f = { v: 0, t }; this.flinch.set(u.uid, f); }
    const dt = Math.min(0.1, Math.max(0, t - f.t)); f.t = t;
    f.v += (want - f.v) * (1 - Math.exp(-dt * (want > f.v ? 40 : 9)));
    if (want <= 0 && f.v < 0.01) { this.flinch.delete(u.uid); return 0; }
    return f.v;
  }
  /** frameOf 가 함께 알려 주는 '다음 자세'와 섞는 비율 (4.79) */
  private nb = -1;
  private nf = 0;
  /** 스킬 동작이면 그 동작 번호 (동작이 바뀔 때 섞어 넘기려고) */
  private nc: number | undefined;
  /** 걷는 중이면 자세 번호, 아니면 -1. rate: 1m 갈 때 걸음 주기 수. this.nb·this.nf 에 다음 자세와 섞는 비율도 남긴다 */
  private frameOf(kind: ModelKind, u: UnitState, def: UnitDef, t: number, k = 0): number {
    const r = this.frameOf0(kind, u, def, t, k);
    if (this.nb === -2) { this.nb = r; this.nf = 0; }
    return r;
  }
  private frameOf0(kind: ModelKind, u: UnitState, def: UnitDef, t: number, k = 0): number {
    this.nb = -2; this.nc = undefined;
    if (bodyMotion.set?.owns?.(def.id)) return -1;
    const mv = bodyMotion.set?.pick(u, this.now);
    if (mv) { this.nb = mv.b; this.nf = mv.f; this.nc = mv.clip; return mv.a; }
    // 4.47 칼을 휘두르는 순간(근접 베기)은 걷든 서든 휘두르는 자세
    if (u.recoil > 0.3 && SWING_UNITS.has(def.id) && unitLook.frontier) return SHOOT_FRAME;
    // 4.78.1 유성락: 솟구침 · 내리꽂기 · 착지 웅크림 · 일어서기
    if (DIVE_UNITS.has(def.id) && unitLook.frontier) { const st = diveStage(u, this.now); if (st >= 0) return DIVE_FRAME + st; }
    // 5.8 엑스마키나: 제네시스로 떠 있는 동안 · 스킬을 쓴 직후에는 그 동작
    if (EXM_UNITS.has(def.id) && unitLook.frontier) {
      const x = hoverPick(u, this.now, t) ?? castPick(u.cast, this.now);
      if (x) { this.nb = x.b; this.nf = x.f; return x.a; }
    }
    // 4.66 영웅 공격 동작: 쏘거나 벤 직후 짧은 동안 세 자세를 차례로
    // 4.67: 공격 시작(반동이 새로 튄 순간)부터 시간으로 여섯 단계를 차례로 (준비 → 치기 → 이어 휘두르기 → 거두기)
    if (ATTACK_UNITS.has(def.id) && unitLook.frontier) {
      const prev = this.lastRecoil.get(u.uid) ?? 0;
      if (u.recoil > prev + 0.2) { this.atkAt.set(u.uid, t); this.atkN.set(u.uid, (this.atkN.get(u.uid) ?? -1) + 1); }
      if (k === 0) this.lastRecoil.set(u.uid, u.recoil);
      const at = this.atkAt.get(u.uid);
      // 보병 한 조는 셋이 조금씩 어긋나게 친다
      const dur = ATTACK_DUR[def.id] ?? 0.4;
      const p = at === undefined ? 1 : hitchClock(t - at - k * 0.07, dur * LAND_AT, this.hitchOf(u)) / dur;
      if (p >= 0 && p < 1) {
        // 준비·치기는 짧고 거두기는 길게 (시간을 고르게 나누지 않는다)
        let i = 0; while (i < ATK_EDGES.length && p >= ATK_EDGES[i]) i++;
        // 4.79: 이 단계 안에서 얼마나 왔는지만큼 다음 단계와 섞는다
        const lo = i === 0 ? 0 : ATK_EDGES[i - 1], hi = i < ATK_EDGES.length ? ATK_EDGES[i] : 1;
        // 5.8 엑스마키나는 공격마다 찌르기 → 가로 베기 → 내려찍기를 돌아가며
        const v = EXM_UNITS.has(def.id) ? attackVariant(this.atkN.get(u.uid) ?? 0) : 0;
        const base = v === 1 ? EXM_CLIPS.sweep.base : v === 2 ? EXM_CLIPS.slam.base : ATTACK_FRAME;
        this.nb = base + Math.min(ATTACK_STEPS - 1, i + 1); this.nf = Math.max(0, Math.min(1, (p - lo) / (hi - lo)));
        return base + i;
      }
    }
    const stride = strideOf(kind, def);
    if (!unitLook.frontier || !stride) return -1;
    // 5.14 움직임 1차: 쏜 순간(반동이 새로 튄 때)을 걸을 때도 적어 두고, 서 있으면 공격 동작을 보인다
    const gen = genMotionOf(kind, def.id);
    let atkP = -1;
    if (gen === 2) {
      const prev = this.lastRecoil.get(u.uid) ?? 0;
      if (u.recoil > prev + 0.2) this.atkAt.set(u.uid, t);
      if (k === 0) this.lastRecoil.set(u.uid, u.recoil);
      const at = this.atkAt.get(u.uid);
      // 보병 한 조는 사람마다 조금씩 늦게 (셋이 한 몸처럼 움직이지 않게)
      if (at !== undefined) atkP = (t - at - k * 0.06) / GEN_ATK_DUR[kind as 'soldier' | 'walker'];
    }
    const v = Math.hypot(u.vel.x, u.vel.y) * 0.1; // m/s
    if (v < 0.15) {
      // 묶음이 아직 다 구워지지 않았으면 새 자세는 건너뛴다 (전투 중에 자세를 한꺼번에 굽느라 멈칫하지 않게)
      const ready = gen !== 0 && this.animReady(kind, def, u);
      if (gen === 2 && ready && atkP >= 0 && atkP < 1) { const r = genAttackPick(atkP); this.nb = r.b; this.nf = r.f; return r.a; }
      // 3.41: 보행 기계는 멈춰서 쏘는 순간 사격 자세
      if (gen !== 2 && u.recoil > 0.05) { const l = this.look(u, def); if (mechFor(kind, l.variant, l.livery, l.sig)) return SHOOT_FRAME; }
      if (ready) { this.nb = GEN_IDLE_FRAME; this.nf = idleWeight(t, u.uid, k); return -1; }
      // 4.67: 영웅은 서 있어도 숨쉬듯 움직인다
      if (IDLE_UNITS.has(def.id)) {
        const q = (((t / IDLE_SEC) + u.uid * 0.37) % 1) * IDLE_STEPS, i = Math.floor(q) % IDLE_STEPS;
        this.nb = IDLE_FRAME + (i + 1) % IDLE_STEPS; this.nf = q - Math.floor(q);
        return IDLE_FRAME + i;
      }
      return -1;
    }
    // 걸음 위상은 유닛마다 이어서 쌓는다 (속도가 바뀌어도 자세가 튀지 않게)
    const l = this.look(u, def);
    const sc = this.scaleOf(u, def, this.tplOf(kind, l.variant, l.livery, -1, l.sig), kind);
    const dt = Math.min(0.1, Math.max(0, t - (this.lastT.get(u.uid) ?? t)));
    let ph = (this.phase.get(u.uid) ?? u.uid * 0.37) + (dt * v) / (stride * sc);
    ph %= 1;
    if (k === 0) { this.phase.set(u.uid, ph); this.lastT.set(u.uid, t); } else ph = (ph + k * 0.31) % 1;
    const q = ph * F.WALK_FRAMES, i = Math.floor(q) % F.WALK_FRAMES;
    this.nb = (i + 1) % F.WALK_FRAMES; this.nf = q - Math.floor(q);
    return i;
  }

  /** 한 유닛의 화면 배율(모델 좌표 → m) */
  scaleOf(u: UnitState, def: UnitDef, tpl: Template, kind: ModelKind): number {
    const want = u.radius * 0.1 * 2 * LOOK * unitLook.scale; // m
    // 5.33 포르낙스 벼림: 단계마다 몸집 +8% (그림 전용)
    const fk = u.forgeEff ? forgeScale(u) : 1;
    if (kind === 'soldier') return 1.25 * unitLook.scale * fk;   // 보병은 실제 사람 크기 (대신 셋이 한 조)
    return want / Math.max(0.5, tpl.model.footprint) * (def.tags.includes('boss') ? 1.15 : 1) * (SLENDER[def.id] ?? 1) * fk;
  }

  /** t: 화면 시각(걸음·흔들림) · now: 전투 시각(변이 변태 진행) */
  update(units: UnitState[], defs: (id: string) => UnitDef | undefined, ground: (x: number, z: number) => number, t: number, now = 0): void {
    this.now = now;
    for (const p of this.pools.values()) p.begin();
    this.pump(6);
    for (const p of this.animList) p.begin();
    this.cocoons.begin();
    this.siege.begin();
    this.mounds.begin(); this.dug.clear();
    if (this.phase.size > units.length * 2 + 64) { // 사라진 유닛의 걸음 기록 정리
      const alive = new Set(units.map((u) => u.uid));
      for (const id of this.phase.keys()) if (!alive.has(id)) { this.phase.delete(id); this.lastT.delete(id); }
      for (const id of this.tilt.keys()) if (!alive.has(id)) this.tilt.delete(id);
      for (const id of this.yaws.keys()) if (!alive.has(id) && !this.deaths.has(id)) this.yaws.delete(id);
      for (const id of this.blendState.keys()) if (!alive.has(id >> 2) && !this.deaths.has(id >> 2)) this.blendState.delete(id);
      for (const m of [this.lastRecoil, this.atkAt, this.atkN, this.flinch, this.readyMemo, this.rides, this.lifes]) for (const id of m.keys()) if (!alive.has(id)) m.delete(id);
    }
    // 1차: 종류별 개수 세기(용량 확보)
    const counts = new Map<Pool, number>();
    const plan: Array<{ u: UnitState; def: UnitDef; pool: Pool; kind: ModelKind }> = [];
    const stamp = ++this.stamp;
    for (const u of units) {
      if (u.hp <= 0) continue;
      // 5.16 틈 덫에 삼켜진 적은 보이지 않는다 (쓰러지는 연출도 없이)
      if (u.riftHeld) { this.deaths.delete(u.uid); continue; }
      const def = defs(u.defId);
      if (!def) continue;
      const l = this.look(u, def);
      const { kind, variant, livery, sig } = l;
      const f0 = this.frameOf(kind, u, def, t);
      const pool = this.animPool(kind, def, l, f0) ?? this.pool(kind, variant, livery, f0, sig, bodyMotion.set?.owns?.(def.id), def.id);
      if (kind === 'soldier') {
        for (let i = 0; i < 3; i++) { const fi = this.frameOf(kind, u, def, t, i); const p = this.animPool(kind, def, l, fi) ?? this.pool(kind, variant, livery, fi, sig); counts.set(p, (counts.get(p) ?? 0) + 1); }
      } else counts.set(pool, (counts.get(pool) ?? 0) + 1);
      plan.push({ u, def, pool, kind });
      const dr = this.deaths.get(u.uid);
      if (dr) dr.seen = stamp;
    }
    // 4.79 이번에 사라진 유닛 → 쓰러지는 연출 시작. 다 끝난 것은 지운다
    for (const [uid, dr] of this.deaths) {
      if (dr.seen === stamp) continue;
      if (this.hidden?.has(uid)) { this.deaths.delete(uid); this.blendState.delete(uid * 4); continue; } // 숨은 것이지 쓰러진 것이 아니다
      if (dr.at < 0) { if (dr.style === 0 || !deathOn) { this.deaths.delete(uid); continue; } dr.at = t; }
      if (t - dr.at > (bodyMotion.set?.deathSec ?? DEATH_SEC)) { this.deaths.delete(uid); this.blendState.delete(uid * 4); this.blendState.delete(uid * 4 + 1); this.blendState.delete(uid * 4 + 2); this.yaws.delete(uid); continue; }
      counts.set(dr.pool, (counts.get(dr.pool) ?? 0) + dr.n);
    }
    for (const [pool, n] of counts) pool.ensure(n);

    for (const { u, def, pool, kind } of plan) {
      const tpl = pool.tpl;
      // 5.144 공세로 막 나온 적: 구멍에서 솟거나, 수송선·문 안쪽에서 걸어 나온다
      const ar = this.arrivals && u.waveId && u.side === 'enemy' ? arriveState(u.spawnedAt, now, this.arrivals.get(u.waveId), !!def.tags?.includes('air')) : null;
      const sc = this.scaleOf(u, def, tpl, kind) * (ar?.size ?? 1);
      // 5.6 땅속: 파고들기·땅 밑 이동(몸은 감추고 흙더미만)·솟구치기·잠복(등만 보이게)
      let sinkY = 0;
      if (u.tunnelTo || u.burrowed || u.emergedAt !== undefined || this.sinks.has(u.uid)) {
        const dg = digState(u, now);
        let v = dg.sink;
        if (!dg.fixed) {
          const prev = this.sinks.get(u.uid) ?? { v: 0, t: now };
          v = prev.v + (dg.sink - prev.v) * (1 - Math.exp(-Math.max(0, now - prev.t) * 7));
          if (v < 0.01 && dg.sink === 0) { this.sinks.delete(u.uid); v = 0; } else this.sinks.set(u.uid, { v, t: now });
        } else this.sinks.set(u.uid, { v, t: now });
        const body = Math.max(0.6, tpl.model.footprint * sc * 0.42);
        placeMounds(this.mounds, u, now, body, ground);
        if (u.burrowed && !u.tunnelTo) this.dug.set(u.uid, body * MOUND_REACH);
        if (dg.hide) continue;
        sinkY = v * tpl.model.height * sc * 0.95;
      }
      const tint = (u.stasisUntil ?? 0) > now ? STASIS_TINT : u.infested ? INFEST_TINT : u.echo ? echoTint(u, now) : u.blood && u.blood.until > now ? BLOOD_TINT : (u.fearUntil ?? 0) > now ? FEAR_TINT : (u.dazedUntil ?? 0) > now ? DAZE_TINT : u.corrode && u.corrode.n >= 10 && now - u.corrode.at < 8 ? CORRODE_TINT : (u.chilledUntil ?? 0) > now ? CHILL_TINT : u.elite ? ELITE_TINT : undefined;
      let X = u.pos.x * 0.1, Z = u.pos.y * 0.1, lift = 0;
      if (ar) { X += ar.x; Z += ar.z; if (ar.sink) sinkY = Math.max(sinkY, ar.sink * tpl.model.height * sc); }
      // (4.43) 추진 강하: 엔진에서는 곧장 옮겨졌지만 화면에서는 0.45초 동안 포물선을 그리며 날아간다
      if (u.leapFrom && u.leapAt !== undefined && now - u.leapAt < 0.45) {
        const k = Math.max(0, (now - u.leapAt) / 0.45), e = k * k * (3 - 2 * k);
        X = (u.leapFrom.x + (u.pos.x - u.leapFrom.x) * e) * 0.1;
        Z = (u.leapFrom.y + (u.pos.y - u.leapFrom.y) * e) * 0.1;
        lift = Math.sin(k * Math.PI) * 5;
      }
      // 4.77 어퍼컷: 맞은 적이 0.45초 동안 살짝 떠올랐다 떨어진다 (자리는 그대로)
      if (u.popAt !== undefined && now - u.popAt < 0.45 && now >= u.popAt) lift += Math.sin(((now - u.popAt) / 0.45) * Math.PI) * 1.6;
      // 5.106 나디르가 띄운 적: 천천히 떠올라 흔들리다가 끝에 뚝 떨어진다
      if (u.lofted) {
        const up = Math.min(1, Math.max(0, (now - u.lofted.from) / 0.5)), dn = Math.min(1, Math.max(0, (u.lofted.until - now) / 0.2));
        lift += (up * up * (3 - 2 * up)) * (1 - (1 - dn) ** 2) * (3.4 + Math.sin(now * 2.3 + u.uid) * 0.3);
      }
      // 4.51 비행 포격: 0.6초 동안 높이 떠올랐다가 끝날 때 내려온다
      if (u.skyFrom !== undefined && u.skyUntil !== undefined && now < u.skyUntil + 0.6) {
        const up = Math.min(1, (now - u.skyFrom) / 0.6), down = Math.min(1, Math.max(0, (u.skyUntil + 0.6 - now) / 0.6));
        const e = Math.min(up, down);
        lift += e * e * (3 - 2 * e) * 4;   // 4.67: 7 → 4 (너무 높아 화면 위로 사라지던 것)
      }
      // 4.70 유성락: 제자리에서 하늘 높이 솟구쳤다가(화면 밖) 떨어질 자리 위로 옮겨 가 내려꽂힌다
      const dv = diveOffset(u, now);
      if (dv) { X = dv.x * 0.1; Z = dv.y * 0.1; lift += dv.lift; }
      // 5.59 묵직하게 맞으면 맞은 방향으로 짧게 밀렸다 돌아온다 (건물은 버틴다)
      let jp = 0;
      if (u.jolt && now >= u.jolt.at && now < u.jolt.at + JOLT_DUR && unitLook.motion) {
        const e = now - u.jolt.at;
        if (e < 0.05 && u.jolt.k > this.thump.k) { this.thump.k = u.jolt.k; this.thump.x = X; this.thump.z = Z; }
        if (def.stats.moveSpeed > 0 && !def.tags.includes('structure')) {
          jp = joltPush(e) * u.jolt.k;
          const far = Math.min(1.1, tpl.model.footprint * sc * 0.22) * jp;
          X += Math.cos(u.jolt.dir) * far; Z += Math.sin(u.jolt.dir) * far;
        }
      }
      // 4.79 방향은 곧장 꺾지 않고 짧은 시간에 걸쳐 돌아간다
      let ys = this.yaws.get(u.uid);
      if (!ys) { ys = { b: -u.facing, tr: -u.turretAngle, t }; this.yaws.set(u.uid, ys); }
      { const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - ys.t)) * YAW_RATE); ys.b = lerpAngle(ys.b, -u.facing, k); ys.tr = lerpAngle(ys.tr, -u.turretAngle, k); ys.t = t; }
      const yaw = ys.b;
      const tyaw = ys.tr;
      // 4.51.2 포탑이 없는 기체(강화복·괴물·비행체 등)는 노리는 적이 있으면 몸을 그쪽으로 돌린다.
      // (전에는 이동 방향만 보고 있어서, 뒤로 물러나며 쏘면 등 뒤로 탄이 나갔다)
      const byaw = !pool.turret && def.stats.moveSpeed > 0 && (u.targetUid !== null || u.targetPointId) ? tyaw : yaw; // 붙박이 시설은 그대로
      // 움직임 2차: 차량·비행체의 몸 기울기 기록을 한 화면만큼 나아가게 한다 (화면에서만, 엔진 상태는 그대로)
      const rm = kind === 'soldier' ? 0 : rideModeOf(kind, def, !!pool.turret);
      let rd: RideState | undefined;
      if (rm) {
        const spd = Math.min(1.5, Math.hypot(u.vel.x, u.vel.y) / Math.max(1, def.stats.moveSpeed));
        rd = this.rides.get(u.uid);
        if (!rd) { rd = newRide(t, spd, byaw); this.rides.set(u.uid, rd); }
        rideStep(rd, t, spd, byaw, u.recoil, rm === 2 ? RIDE_AIR : RIDE_GROUND);
      }
      // 움직임 3차: 군체는 꿈틀거리고, 망령은 일렁이며 떠다니고, 결정체는 팽이처럼 흔들린다 (화면에서만)
      const lm = rm || kind === 'soldier' ? 0 : lifeModeOf(kind, def, !!pool.turret);
      let lp: LifePose | null = null;
      if (lm) {
        const spd = Math.min(1.5, Math.hypot(u.vel.x, u.vel.y) / Math.max(1, def.stats.moveSpeed));
        let lf = this.lifes.get(u.uid);
        if (!lf) { lf = newLife(t, spd, byaw, u.uid, def.visual.size); this.lifes.set(u.uid, lf); }
        lifeStep(lf, t, spd, byaw, def.id in CLOSE_UNITS ? 0 : u.recoil); // 제 공격 동작이 있으면 반동으로 밀리지 않는다
        lp = lifePose(lm, lf, t, u.uid, this.phase.get(u.uid) ?? 0, _lp);
      }
      const bob = rd && rm === 2 ? hoverBob(t, u.uid, rd.spd) : kind === 'air' || kind === 'drone' || kind === 'wraith' ? Math.sin(t * 1.7 + u.uid) * 0.5
        : !unitLook.frontier && (kind === 'crusher' || kind === 'mite') ? Math.abs(Math.sin(t * 6 + u.uid)) * 0.06 * sc : 0;
      // 군체·투사는 공격할 때 뒤로 밀리지 않고 앞으로 덮친다 (아래 lp.fwd)
      const recoil = lm === LIFE_HIVE || lm === LIFE_GAIT || def.id in CLOSE_UNITS ? 0 : u.recoil * 0.25;
      const flash = 1 + Math.min(1, u.hitFlash / 0.12) * 2.2;
      const mp = u.buffs.length ? morphOf(u, now) : -1;
      // 셀린 고치 재생 교리: 같은 고치 그림으로 감쌌다가 원래 몸으로 나온다
      const rp = u.buffs.length ? regenCocoonOf(u, now) : -1;
      const pose = rp >= 0 ? regenPose(rp, mp >= 1) : mp >= 0 ? morphPose(mp) : null;
      // 5.14 맞으면 움찔 뒤로 젖혀진다 (보병·보행 기갑)
      const fl = (kind === 'soldier' || kind === 'walker') && unitLook.motion && unitLook.frontier ? this.flinchOf(u, t) : 0;
      if (kind === 'soldier') {
        // 보병 한 기 = 세 명 한 조 (삼각 대형). 사람마다 걸음 박자가 조금씩 다르다
        const { variant, livery, sig } = this.look(u, def);
        const dr = this.deathRec(u, def, kind, pool, 3);
        const gt = bodyMotion.set?.gait(u, t, tyaw, def.stats.moveSpeed);
        for (let i = 0; i < 3; i++) {
          const fa = this.frameOf(kind, u, def, t, i);
          const pool = this.animPool(kind, def, this.look(u, def), fa) ?? this.pool(kind, variant, livery, fa, sig);
          if (pool.anim) { const w = this.weights(u.uid * 4 + i, pool, fa, this.nb, this.nf, t); pool.blend(pool.count, w); dr.w[i].set(w); }
          const a = yaw + (i === 0 ? 0 : i === 1 ? 2.3 : -2.3);
          const r = i === 0 ? 0.9 : 1.1;
          const x = X + Math.cos(a) * r * (i === 0 ? 1 : 0.9), z = Z - Math.sin(a) * r;
          _p.set(x, ground(x, z) - sinkY, z);
          _q.setFromAxisAngle(UP, tyaw);
          if (fl || gt) _q.multiply(_qt.setFromAxisAngle(FWD_AX, fl * (0.1 - i * 0.02) - (gt?.pitch ?? 0)));
          if (gt) _q.multiply(_qt.setFromAxisAngle(SIDE_AX, gt.roll));
          _s.setScalar(sc);
          _m.compose(_p, _q, _s);
          pool.glow(pool.count, flash, tint);
          pool.hull.setMatrixAt(pool.count++, _m);
          dr.m[i].copy(_m); dr.pool = pool;
        }
        continue;
      }
      // 4.44.1 떠다니는 기체(강화복 등, 포탑 없는 것): 숨 쉬듯 오르내리고, 빨리 날수록 앞으로 숙이며, 돌 때 옆으로 눕는다
      let pitch = 0, roll = 0, hov = 0;
      if (def.visual.locomotion === 'hover' && !pool.turret && rm !== 2 && !lm) {
        const tl = this.tilt.get(u.uid) ?? { x: u.pos.x, y: u.pos.y, f: u.facing, t, pitch: 0, roll: 0 };
        const dt = t - tl.t;
        if (dt > 0.001) {
          const v = Math.hypot(u.pos.x - tl.x, u.pos.y - tl.y) / dt;
          let df = u.facing - tl.f; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          const wantP = Math.min(0.3, v * 0.0028), wantR = Math.max(-0.3, Math.min(0.3, (df / dt) * 0.12));
          const k = 1 - Math.exp(-dt * 6);
          tl.pitch += (wantP - tl.pitch) * k; tl.roll += (wantR - tl.roll) * k;
          tl.x = u.pos.x; tl.y = u.pos.y; tl.f = u.facing; tl.t = t;
        }
        this.tilt.set(u.uid, tl);
        pitch = tl.pitch; roll = tl.roll;
        hov = Math.sin(t * 2.1 + u.uid) * 0.15;
        if (lift > 0) pitch = Math.max(pitch, 0.45 * Math.sin(Math.min(1, (now - (u.leapAt ?? now)) / 0.45) * Math.PI)); // 강하 중엔 크게 숙여 돌진
      }
      // 4.7.2: 공성 전개 — 몸을 낮추고 버팀다리를 땅에 박는다
      const sk = def.siege ? siegeEase(siegeAmount(u, def)) : 0;
      // 움직임 2차: 출발하면 젖히고 서면 숙이며, 돌 때 기울고(차량은 바깥, 비행체는 안쪽), 쏘면 쏜 쪽 반대로 젖혀진다.
      // 지상 차량은 움직이는 동안 궤도·바퀴가 잘게 떤다. 공성 전개 중에는 버팀다리로 버텨 덜 움직인다
      let jy = 0;
      if (rd) {
        const free = 1 - sk;
        const kt = kickTilt(rd.kick, pool.turret ? tyaw - byaw : 0, (rm === 2 ? KICK_TILT.air : KICK_TILT.ground) * (1 - sk * 0.6));
        pitch += rd.pitch * free + kt.pitch; roll += rd.roll * free + kt.roll;
        const amp = rm === 1 ? (JITTER_AMP[def.visual.locomotion ?? 'tracks'] ?? 0.5) * free : 0;
        if (amp > 0) { const j = treadJitter(t, u.uid, rd.spd, amp); pitch += j.pitch; roll += j.roll; jy = j.y * tpl.model.height * sc; }
      }
      let ly = 0, lyaw = 0;
      if (lp) {
        pitch += lp.pitch; roll += lp.roll; lyaw = lp.yaw;
        ly = lp.lift * tpl.model.height * sc;
        // 앞뒤·옆 밀림은 몸길이에 비례 (앞 = (cos, -sin), 옆 = (sin, cos))
        const L = tpl.model.footprint * sc, f = lp.fwd * L, sd = lp.side * L;
        X += Math.cos(byaw) * f + Math.sin(byaw) * sd; Z += -Math.sin(byaw) * f + Math.cos(byaw) * sd;
      }
      // 4.73 유성락: 솟구칠 땐 젖히고, 내리꽂을 땐 창끝을 아래로 크게 숙인다
      if (dv) pitch = dv.pitch;
      else if (fl) pitch -= fl * 0.045;
      // 5.59 앞에서 맞으면 뒤로, 뒤에서 맞으면 앞으로 젖혀진다
      if (jp && !dv) pitch -= jp * 0.13 * -Math.cos(u.jolt!.dir + byaw);
      const sway = bodyMotion.set?.pick(u, now)?.sway;
      if (sway) { X += Math.cos(byaw) * sway.fwd; Z -= Math.sin(byaw) * sway.fwd; lift += sway.up; pitch += sway.pitch; }
      if (bodyMotion.set && !dv && rm === 0 && def.stats.moveSpeed > 0) { const g = bodyMotion.set.gait(u, t, byaw, def.stats.moveSpeed); pitch += g.pitch; roll += g.roll; }
      const y = ground(X, Z) + tpl.base + bob + lift + hov + jy + ly - sinkY;
      if (pose?.cocoon) {
        // 고치: 몸 길이·폭·키를 넉넉히 덮는다
        const len = tpl.model.footprint * sc * 0.5;
        const h = Math.max(len * 0.75, tpl.model.height * sc * 0.62);
        this.cocoons.add(X, y - 0.05, Z, yaw, len * 1.02, len * 0.66, h, pose.cocoon, t);
      }
      if (sk > 0) {
        const half = tpl.model.footprint * sc * 0.5;
        this.siege.add(X, Z, ground(X, Z), yaw, half, Math.max(0.25, tpl.model.height * sc * 0.22), sk);
      }
      if (bodyMotion.set?.owns?.(def.id)) { // 아레나의 새 영웅 모형이 대신 선다
        bodyMotion.set.place!(u, { x: X, y: ground(X, Z) + lift - sinkY, z: Z, yaw: byaw + lyaw, pitch, roll }, now, t);
        const dr = this.deathRec(u, def, kind, pool, 1); dr.floor = ground(X, Z); dr.m[0].makeTranslation(X, y, Z); continue;
      }
      _p.set(X - Math.cos(byaw) * recoil, y - sk * tpl.model.height * sc * 0.08, Z + Math.sin(byaw) * recoil);
      _q.setFromAxisAngle(UP, byaw + lyaw + (sway?.yaw ?? 0));
      if (pitch || roll) { _qt.setFromAxisAngle(FWD_AX, -pitch); _q.multiply(_qt); _qt.setFromAxisAngle(SIDE_AX, roll); _q.multiply(_qt); }
      if (pose) _s.set(sc * pose.body, sc * pose.bodyY, sc * pose.body); else _s.set(sc * (1 + sk * 0.06), sc * (1 - sk * 0.1), sc * (1 + sk * 0.06));
      if (lp && !pose) _s.set(_s.x * lp.sx, _s.y * lp.sy, _s.z * lp.sz);
      if (dv && dv.squash) _s.set(_s.x * (1 + dv.squash * 0.5), _s.y * (1 - dv.squash), _s.z * (1 + dv.squash * 0.5));
      _m.compose(_p, _q, _s);
      pool.hull.setMatrixAt(pool.count, _m);
      const dr = this.deathRec(u, def, kind, pool, 1);
      dr.m[0].copy(_m); dr.floor = ground(X, Z) + tpl.base;
      if (pool.anim) { const fa = this.frameOf(kind, u, def, t); const w = this.weights(u.uid * 4, pool, fa, this.nb, this.nf, t); pool.blend(pool.count, w); dr.w[0].set(w); }
      pool.glow(pool.count, flash, pose?.tint ?? tint);
      if (pool.turret) {
        // 포탑: 차체 위 pivot 자리에서 절대 방향으로 돈다
        _off.copy(tpl.model.turret!.pivot).multiplyScalar(sc).applyQuaternion(_q);
        _q2.setFromAxisAngle(UP, tyaw);
        // 움직임 2차: 차체가 기울면 포탑도 함께 기운다 (차체 기울기 × 차체 기준 포탑 방향)
        if (pitch || roll) _q2.setFromAxisAngle(UP, tyaw - byaw).premultiply(_q);
        if (sk > 0) _s.set(sc * (1 + sk * 0.4), sc, sc); // 포신이 앞으로 길어진다
        _p.add(_off);
        // 쏘면 포탑·포신이 쏜 반대쪽으로 짧게 밀렸다 돌아온다
        if (rd && rd.kick > 0.005) { const pb = rd.kick * tpl.model.footprint * sc * 0.045; _p.x -= Math.cos(tyaw) * pb; _p.z += Math.sin(tyaw) * pb; }
        _m.compose(_p, _q2, _s);
        pool.turret.setMatrixAt(pool.count, _m);
        (dr.tm ??= new THREE.Matrix4()).copy(_m);
      }
      pool.count++;
    }
    // 4.79 쓰러지는 유닛
    for (const [uid, dr] of this.deaths) if (dr.at >= 0 && dr.seen !== stamp) { if (bodyMotion.set?.owns?.(dr.id)) bodyMotion.set.fallen!(uid, t - dr.at, dr.floor, now, t); else this.drawDeath(dr, t); }
    for (const p of this.pools.values()) p.end();
    for (const p of this.animList) p.end();
    this.cocoons.end();
    this.siege.end();
    this.mounds.end();
  }

  private stamp = 0;
  /** 살아 있지만 보이지 않는 병력 (풀숲에 숨음). 쓰러지는 연출을 하지 않는다 */
  hidden: ReadonlySet<number> | null = null;
  private deaths = new Map<number, DeathRec>();
  private yaws = new Map<number, { b: number; tr: number; t: number }>();
  /** 유닛마다 마지막으로 그린 모습을 적어 둔다 (사라지면 이 모습에서 쓰러진다) */
  private deathRec(u: UnitState, def: UnitDef, kind: ModelKind, pool: Pool, n: number): DeathRec {
    let dr = this.deaths.get(u.uid);
    if (!dr || dr.n !== n) {
      const len = pool.anim?.frames.length ?? 0;
      dr = { id: def.id, pool, n, m: Array.from({ length: n }, () => new THREE.Matrix4()), tm: null, w: Array.from({ length: n }, () => new Float32Array(len)), style: deathStyle(kind, def), seen: this.stamp, at: -1, floor: 0, side: (u.uid % 2) * 2 - 1 };
      this.deaths.set(u.uid, dr);
    }
    if (dr.pool !== pool) { dr.pool = pool; const len = pool.anim?.frames.length ?? 0; if (dr.w[0].length !== len) dr.w = dr.w.map(() => new Float32Array(len)); }
    dr.seen = this.stamp;
    return dr;
  }
  /** 쓰러지는 한 장면: 마지막 모습을 기울이고·낮추고·어둡게 */
  private drawDeath(dr: DeathRec, t: number): void {
    const set = bodyMotion.set, k = Math.min(1, (t - dr.at) / (set?.deathSec ?? DEATH_SEC));
    const p = dr.pool, pose = p.anim && set?.death(dr.id, k), ia = pose ? p.anim!.idx.get(pose.a) : undefined;
    // 앞 55% 동안 넘어진다 (처음엔 빠르게). 아레나는 천천히 기울다 털썩 쓰러져 잠시 누웠다가 가라앉는다
    const q = Math.min(1, k / 0.3), fall = !set ? 1 - (1 - Math.min(1, k / 0.55)) ** 2 : q * q * (1 + 0.12 * Math.sin(Math.min(1, Math.max(0, (k - 0.3) / 0.12)) * Math.PI) * -1);
    const sink = Math.max(0, set ? (k - 0.78) / 0.22 : (k - 0.55) / 0.45);             // 남은 시간 동안 땅으로 가라앉는다
    if (pose && ia !== undefined) {
      // 쓰러지는 자세가 있는 영웅: 마지막 모습에서 무릎이 꺾이고 쓰러지는 자세로 넘어간다
      const n = p.anim!.frames.length, ib = p.anim!.idx.get(pose.b) ?? ia, tw = this._tw; tw.fill(0, 0, n); tw[ia] += 1 - pose.f; tw[ib] += pose.f;
      const e = Math.min(1, k / 0.06); for (let i = 0; i < n; i++) tw[i] = dr.w[0][i] * (1 - e) + tw[i] * e;
      dr.m[0].decompose(_dp, _dq, _ds);
      if (dr.y === undefined) { _dq2.copy(_dq); const yaw = 2 * Math.atan2(_dq2.y, _dq2.w); dr.yaw = yaw; dr.y = _dp.y; }
      const g = dr.floor + 0.02, drop = Math.min(1, k / 0.12); _dp.y = dr.y! + (g - dr.y!) * drop * drop - sink * sink * 0.5 * _ds.y;
      _dq.setFromAxisAngle(UP, dr.yaw!); _dm.compose(_dp, _dq, _ds);
      const idx = p.count; p.hull.setMatrixAt(idx, _dm); p.blend(idx, tw); p.glow(idx, 1 - 0.5 * Math.min(1, k * 1.6), undefined); p.count++;
      return;
    }
    const dark = 1 - 0.55 * Math.min(1, k * 2);
    for (let i = 0; i < dr.n; i++) {
      dr.m[i].decompose(_dp, _dq, _ds);
      const h = Math.max(0.3, p.tpl.model.height * _ds.y);
      switch (dr.style) {
        case 1: // 옆으로 픽 넘어짐 (사람·보행기)
          _dq2.setFromAxisAngle(DEATH_AX, dr.side * fall * 1.45); _dq.multiply(_dq2);
          _dq2.setFromAxisAngle(DEATH_AX2, -fall * 0.25); _dq.multiply(_dq2);
          _dp.y -= sink * h * 0.45; break;
        case 2: // 주저앉아 퍼짐 (생물)
          _ds.set(_ds.x * (1 + fall * 0.25), _ds.y * (1 - fall * 0.7), _ds.z * (1 + fall * 0.25));
          _dp.y -= sink * h * 0.35; break;
        case 3: // 기울며 가라앉음 (차량)
          _dq2.setFromAxisAngle(DEATH_AX, dr.side * fall * 0.18); _dq.multiply(_dq2);
          _dp.y -= (fall * 0.12 + sink * 0.9) * h; break;
        case 4: // 흩어짐 (유령·위상)
          _ds.multiplyScalar(Math.max(0.01, 1 - k)); _dp.y += k * h * 0.4; break;
        case 6: // 깨짐: 잠깐 버티다 사라지고, 그 자리에는 조각이 튄다
          _ds.multiplyScalar(k < 0.1 ? 1 : 0.0001); break;
        case 7: // 허물어짐: 부르르 떨며 제자리에서 무너져 내린다
          _dp.x += Math.sin(k * 90) * 0.12 * (1 - fall); _ds.set(_ds.x * (1 + fall * 0.12), Math.max(0.0001, _ds.y * (1 - fall)), _ds.z * (1 + fall * 0.12)); break;
        case 5: // 추락 (비행)
          _dq2.setFromAxisAngle(DEATH_AX, dr.side * k * 1.2); _dq.multiply(_dq2);
          _dp.y -= k * k * 8; break;
      }
      _dm.compose(_dp, _dq, _ds);
      const idx = p.count;
      p.hull.setMatrixAt(idx, _dm);
      if (p.turret && dr.tm) {
        // 포탑은 차체와 같은 만큼 옮긴다
        const tr = dr.tm.clone(); dr.m[i].decompose(_p, _q, _s);
        _m.compose(_p, _q, _s).invert(); tr.premultiply(_m).premultiply(_dm);
        p.turret.setMatrixAt(idx, tr);
      }
      if (p.anim) p.blend(idx, dr.w[i]);
      p.glow(idx, dark, dr.style === 4 ? ECHO_TINT : undefined);
      p.count++;
    }
  }

  /** 4.41 생산 버튼 그림용: 서 있는 모양 한 벌 (차체 + 포탑). 굽힌 모양을 그대로 빌려 쓴다 */
  thumbModel(def: UnitDef): THREE.Object3D {
    const { kind, variant, livery, sig } = this.kindOf(def);
    const tpl = this.pool(kind, variant, livery, -1, sig).tpl;
    const g = new THREE.Group();
    // 5.79 카드에서는 부대 문장 원판을 뺀다: 전장에서는 누구 부대인지 알려 주지만 카드에서는 병력을 가리기만 한다
    const bare = (list: THREE.Material[]): THREE.Material[] => list.map((m) => (m.userData.emblem ? HIDDEN : m));
    g.add(new THREE.Mesh(tpl.model.hull.geo, bare(tpl.model.hull.mats)));
    if (tpl.model.turret) {
      const t = new THREE.Mesh(tpl.model.turret.geo, bare(tpl.model.turret.mats));
      t.position.copy(tpl.model.turret.pivot);
      g.add(t);
    }
    return g;
  }

  /** 포구 위치(m). 모델에 포구가 없으면 유닛 위쪽 */
  muzzleOf(u: UnitState, def: UnitDef, ground: (x: number, z: number) => number, out: THREE.Vector3): THREE.Vector3 {
    const { kind, variant, livery, sig } = this.kindOf(def);
    const pool = this.pool(kind, variant, livery, -1, sig, bodyMotion.set?.owns?.(def.id), def.id);
    const tpl = pool.tpl;
    const sc = this.scaleOf(u, def, tpl, kind);
    const X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
    const y = ground(X, Z) + tpl.base;
    const yaw = -u.facing, tyaw = -u.turretAngle;
    // 5.150 포구를 적어 두지 않은 모델은 앞 끝을 재어 쓴다 (탑은 꼭대기, 영웅은 저마다 연출이 있어 그대로)
    const fixed = def.tags.includes('structure') || def.tags.includes('hero'), tip = tpl.model.muzzle ?? (fixed ? null : gunTip(tpl.model));
    if (tip && !tpl.model.turret && !fixed) return out.copy(tip).multiplyScalar(sc).applyQuaternion(_q.setFromAxisAngle(UP, yaw)).add(_p.set(X, y, Z));
    if (tip && tpl.model.turret) {
      _q.setFromAxisAngle(UP, yaw);
      _off.copy(tpl.model.turret.pivot).multiplyScalar(sc).applyQuaternion(_q);
      _q2.setFromAxisAngle(UP, tyaw);
      return out.copy(tip).multiplyScalar(sc).applyQuaternion(_q2).add(_off).add(_p.set(X, y, Z));
    }
    const h = kind === 'soldier' ? 1.6 : Math.max(0.8, tpl.model.height * sc * (def.tags.includes('structure') ? 0.86 : 0.6));
    return out.set(X + Math.cos(tyaw) * u.radius * 0.1, y + h, Z - Math.sin(tyaw) * u.radius * 0.1);
  }

  /** 유닛 머리 위 높이(m) — 체력 막대 자리 */
  topOf(u: UnitState, def: UnitDef): number {
    if (bodyMotion.set?.owns?.(def.id)) return bodyMotion.set.tallOf!(def.id) * 1.12;
    const { kind, variant, livery, sig } = this.kindOf(def);
    const tpl = this.pool(kind, variant, livery, -1, sig).tpl;
    return tpl.base + (kind === 'soldier' ? 2.4 * unitLook.scale : tpl.model.height * this.scaleOf(u, def, tpl, kind) + 0.6);
  }

  /** 5.3.1 ms 만큼만 굽고, 더 구울 것이 남았는지 돌려준다 (불러오기 화면이 멈춰 보이지 않게 나눠 굽기) */
  bakeStep(ms: number): boolean { this.pump(ms); return this.queue.length > 0; }
  /** 5.3.1 예열에 쓴 가짜 유닛의 흔적(쓰러지는 연출·걸음 기록)을 지운다 */
  forget(uids: Iterable<number>): void {
    for (const id of uids) {
      this.deaths.delete(id); this.phase.delete(id); this.lastT.delete(id); this.tilt.delete(id); this.yaws.delete(id); this.rides.delete(id); this.lifes.delete(id);
      this.lastRecoil.delete(id); this.atkAt.delete(id); this.atkN.delete(id); this.flinch.delete(id); this.readyMemo.delete(id);
      for (let k = 0; k < 4; k++) this.blendState.delete(id * 4 + k);
    }
  }
  dispose(): void {
    for (const p of this.pools.values()) {
      for (const m of [p.hull, p.turret]) if (m) { this.scene.remove(m); m.dispose(); }
    }
    this.pools.clear();
    for (const p of this.animList) for (const m of [p.hull, p.turret]) if (m) { this.scene.remove(m); m.dispose(); }
    this.animList = []; this.anims.clear(); this.queue = [];
    this.cocoons.dispose();
    this.siege.dispose();
    this.mounds.dispose();
    morphDepth?.dispose(); // 여러 판이 나눠 쓴다. 놓지 않으면 이 재질이 지난 판의 그리기 장치를, 장치가 판 전체를 붙든다 (다음 판에서는 그대로 다시 쓴다)
  }
}
