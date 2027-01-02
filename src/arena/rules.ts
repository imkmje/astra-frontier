/**
 * 아레나 규칙: 피해·처치 보상·레벨·스킬·효과.
 * 원작의 step() 은 부르지 않는다. 다만 그림 층이 그대로 그릴 수 있게 원작과 같은 모양의
 * BattleState(병력·탄·효과·불티)에 결과를 적는다.
 */
import { RULES, type RuleKey } from './modes';
import { unitById } from '../data/roster';
import type { Drill } from './practice';
import type { BattleCtx } from '../engine/combat';
import { attackSound, deathFx, emit, explosionFx, heavyMark, hitFx, hitSound, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import { spawnUnit } from '../engine/spawn';
import type { ActiveEffectState, BattleState, Controller, Effect, ProjectileState, Side, SoundKind, UnitState, Vec2 } from '../engine/types';
import { STEP } from '../engine/simulation';
import { CLASS_RULE } from './classes';
import { GATE_LEVEL, HEROES, MAX_LEVEL, OWN, UNLOCK, type ArenaHero, type ArenaSkill, type HeroKey, upsOf, powLv } from './heroes';
import { cue, type Cue } from './audio';
import { GIFT, HONE, allMade, gearOf, itemById, nextBuy, nextHone, planFor, priceOf, sellPrice, SLOTS, type Gear, type Item } from './items';
import './born';
import { drag, forgeFx, mend, mirrorFx, push, sentence, updateRuns, useMove, verdictAt, type Run } from './moves';
import { isLone, loneAim } from './lone';
import { leadOf } from './lead';
import { huskBroke, tickBrood, type Cloud } from './brood';
import { DARK, SEASON, STILL, inDarkOf, pollenOn, shaded, tickGround, plantsOf, type Field } from './ground';
import { MARCH, SIEGE, SLIP, away, marching, phaseArmor, phaseAtk, rangeOf, shooting, tickPhase, type Trap } from './phase';
import { AIR, airReady, clearLinks, root, rooted, soak, tickLinks, tunnelAim, useLink, wovenOf, type Drones, type Flight, type Mouth, type Trip, type Web, type Wire } from './links';
import { FRENZY, GRIEF, MUTATE, brood, clearDread, cowed, doomed, feared, feed, fear, helpless, mutated, newDread, PEAL, raying, shelled, skillNow, tickDread, useDread, vowed, FLESH, type Bell, type Dread, type Fear, type Glade } from './dread';
import { LEVELER, bared, basicHit, clearElements, newElem, refusal, rimeBite, tickElements, useElements, weigh, type Burn, type Chill, type Elem, type HeroElem } from './elements';
import { SENTRY, clearOutpost, coverMul, evades, missed, newPost, shotStopped, tickOutpost, useOutpost, type HeroPost, type Post } from './outpost';
import { HIVE, SCAN as ANALYSIS, ACID, BEHIND, behind, clearHatch, hummed, newHatch, pairUp, scanned, slam, taunted, tickHatch, upheld, useHatch, wallStops, type Hatch, type HeroHatch, type Nest, type Shot } from './hatch';
import { BLIGHT, chipped, clearRelic, newRelic, plateArmor, relicFell, ripe, soulPower, stomp, tainted, tickRelic, useRelic, type HeroRelic, type Relic, type Scrap } from './relic';
import { clearTide, newTide, rampStops, splashed, surge, tickTide, tideFell, tideMul, TIDES, useTide, type HeroTide, type Tide } from './tide';
import { ORBITS, clearOrbit, newOrbit, orbitMul, rung, swapNo, tickOrbit, useOrbit, type EchoMark, type HeroOrbit, type Orbit } from './orbit';
import { VIGILS, clearVigil, craterAim, newVigil, stirred, tickVigil, useVigil, type Drowse, type HeroVigil, type Sleep, type Vigil } from './vigil';
import { MUSTERS, clearMuster, dyed, merited, musterNo, newMuster, pierced, rankCut, rankHit, rollCall, stands, tickMuster, useMuster, type Dye, type HeroMuster, type Muster, type Rank, type Salute } from './muster';
import { ERRANDS, clearErrand, dialAim, flockAim, newErrand, noted, NOTE, sunlit, tickErrand, useErrand, type Errand, type HeroErrand } from './errand';
import { FATES, clearFate, fateNo, fateReady, newFate, staked, stakeMul, starred, tickFate, useFate, wonStake, type Fate, type HeroFate, type Stake } from './fate';
import { BOUNDS, LINE, clearBound, crossMul, tickBound, useBound, wallHit, wallMul, type Bound, type Crossed } from './bound';
import { DUSKS, clearDusk, kindled, newDusk, tickDusk, useDusk, type Dusk, type HeroDusk } from './dusk';
import { WRIT, newWrit, writFell, writHit, writMul, sentenced, type HeroWrit } from './writ';
import { aimed, borne, cared, charged, newTrait, reaped, snared, snareTick, traitNow, type HeroTrait, type Snare } from './trait';
import { TOWS, clearTow, hookAim, newTow, pegHit, slipTow, tickTow, towCut, towNo, useTow, type HeroTow, type Tow } from './tow';
import { FRONTS, clearFront, endures, frontNo, newFront, rockCut, stood, tickFront, tradeAim, useFront, type Front, type HeroFront } from './front';
import { ANNALS, bookSees, clearAnnal, knownMul, newAnnal, tickAnnal, traded, useAnnal, witness, type Annal, type HeroAnnal } from './annal';
import { GUSTS, clearGust, newGust, sparked, tickGust, useGust, type Gust, type HeroGust } from './gust';
import { HUNTS, campFell, clearHunt, cracked, heroFell, huntMul, newHunt, poised, siegeFell, tickHunt, tracked, useHunt, type HeroHunt, type Hunt } from './hunt';
import { SURGES, clearSurge, newSurge, surged, tickSurge, useSurge, type HeroSurge, type Surge } from './surge';
import { BOLTS, boltMul, boltNo, rodCharge, clearBolt, tickBolt, useBolt, type Bolt, type Logged } from './bolt';
import { ROWS, clearRow, lineCut, menCut, newRow, rowNo, tickRow, useRow, type HeroRow, type Row } from './row';
import { TREKS, WEIGHT, clearTrek, newTrek, tickTrek, useTrek, weighed, type HeroTrek, type Trek } from './trek';
import { ROVES, clearRove, locked, newRove, payBounty, roveNo, tickRove, useRove, type HeroRove, type Rove } from './rove';
import { boonCast, boonEnds, boonHit, boonKill, boonMul, boonSave, boonStrike, boonTend, boonThorns } from './boons';
import { GIANT, gateGiant, type GateSt } from './gate';
import { crawling } from './gatecrawl';
import { RISE, bury, isRisen, stirring, type Rising } from './risen';
import type { Feat } from './mastery';
import type { Order } from './signals';
import type { Tape } from './tape';
import { cdMul, flat, levelMul, power, stepsOf, vigor } from './grade';
import { WAY, act, again, art, doing, enter, hand, noteFall, noteGold, noteHit, noteHome, noteItem, noteSwing, unnoteItem, openArt, plain, type Diary } from './diary';
import { chain, chained, chaseOn, farShot, giftMul, secondWind, steam } from './gear';
import type { March, SkywaySt } from './skyway';
import { litSees, shoneMul, type MirrorsSt } from './mirrors';
import { josa } from '../engine/josa';
import { BASE_NAME, MAP, towerName, CAMPS, baseStage, bushAt, type CampKind, ARENA_MISSION, FOUNTAIN_R, HAVEN_BLOCKS, HAVEN_POS, MAP_H, MAP_W } from './map';

/** larva 는 베스파의 유충, husk 는 케흐트의 허물(미끼: brood.ts) */
/** plant 는 루엔의 식물과 모르간의 자동 포탑(적이 부술 수 있는 설치물), decor 는 그림만 있는 것(폭주 기관차: 아무도 치지 못한다) */
export type Kind = 'hero' | 'melee' | 'ranged' | 'siege' | 'tower' | 'core' | 'wraith' | 'beast' | 'plant' | 'decor' | 'larva' | 'husk';

/** 멈춘 시간에 쌓인 피해 한 몫: 누가(영웅·몸) 무엇으로(스킬의 표, 평타) 얼마나 */
export interface Held { hero: number | null; uid: number | null; art: number; swing: boolean; dmg: number }
/** 병력 하나에 딸린 아레나 정보 (uid 로 찾는다) */
export interface UnitInfo {
  /** 불러낸 것: 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  /** 싸움터에서 사라진 것을 처음 본 때 (sim.ts 의 forget 이 얼마 뒤 지운다) */ goneAt?: number;
  /** 나디르의 남은 무게가 끝나는 때 (trek.ts) */ weighUntil?: number;
  /** 레테: 쌓인 졸음 · 잠 · 깬 뒤 졸리지 않는 끝 때 (vigil.ts) */ drowse?: Drowse; sleep?: Sleep; restUntil?: number;
  /** 하겐: 단 계급 · 구령을 들은 끝 때 · 한 번 버티기 / 이바르: 오로라에 물듦 (muster.ts) */ rank?: Rank; calledUntil?: number; salute?: Salute; dye?: Dye;
  /** 메리디아의 볕에 듦 · 누비의 받는 이 표시가 끝나는 때 (errand.ts) */ lit?: { until: number; side: Side }; noteUntil?: number;
  /** 리코: 걸린 판돈 (fate.ts) */ stake?: Stake;
  /** 도하의 껍질 창날에 금이 간 갑옷이 낫는 때 (hunt.ts) */ crackUntil?: number;
  /** 아레의 선을 넘은 자 (bound.ts) */ crossed?: Crossed; /** 이 몸이 기둥으로 선 둥근 벽 (bound.ts) */ wall?: number;
  /** 이 몸이 타래의 말뚝이면 그 번호 · 타래의 줄에 끌려온 거리와 마지막으로 끌린 때 (tow.ts) */ peg?: number; towed?: { n: number; at: number };
  /** 이르마의 벼락 기록에 남은 적 (bolt.ts) */ logged?: Logged;
  /** 리엔이 쌓은 메아리 (orbit.ts) */
  echo?: EchoMark;
  /** 제압 영웅이 남긴 표식 · 다시 남길 수 있는 때 (trait.ts) */ snare?: Snare; snareRest?: number;
  /** 병사: 나온 때에 따라 단단해진 배수 (영웅의 피해가 이만큼 따라간다) */
  grown?: number;
  /** 핏빛 맹세: 이때까지 덜 회복한다 · 생명 수정이 다음에 고칠 때 */ woundUntil?: number; crossAt?: number;
  kind: Kind;
  /** 영웅 번호 (영웅·망령) */
  hero: number | null;
  armor: number;
  xp: number;
  gold: number;
  splash: number;
  /** 포탑: 0 바깥 1 안쪽. 같은 적을 이어 때린 횟수와 상대 */
  tier?: number; ramp?: number; rampUid?: number;
  /** 병사가 나아갈 줄 (길 가운데에서 비켜선 만큼) */
  lane?: number;
  /** 걷거나 지키는 길 번호 (본진 앞 포탑은 없음) */
  road?: number;
  /** 별다리를 건너가는 병사 (skyway.ts) */ march?: March;
  /** 괴수: 자리 번호와 화난 상대 */
  camp?: number; rage?: number | null;
  /** 공격해서 드러나 있는 때까지 */
  shownUntil?: number;
  /** 카논이 적은 증거 장 수와 마지막으로 적은 때 (판결을 기다리는 동안에는 늘지 않는다) */
  proof?: { n: number; at: number; due?: boolean };
  /** 마지막으로 스킬에 맞은 때 · 세기(0~1) · 스킬 임자의 빛깔 (그림만) */
  struck?: { at: number; k: number; color: string };
  /** 오르가 멈춘 시간: 그동안 받은 피해를 때린 이마다 따로 모아 두었다가 풀릴 때 한꺼번에 */
  still?: { until: number; bank: Held[] };
  /** 제 사거리와, 적의 어둠에 들어 줄어든 채인가 (ground.ts) */
  range0?: number; dim?: true;
  /** 루엔의 식물: 임자 · 단계(0 싹 1 덤불 2 나무) · 다음 단계로 가는 때 · 다음 효과 때 · 다음 열매 때 · 열매 피해 · 심을 때의 레벨 */
  plant?: { owner: number; stage: number; next: number; tick: number; fruit: number; dmg: number; k: number };
  /** 케흐트의 허물: 임자 · 바스러지는 때 · 깨질 때 독 가루 한 번의 피해 · 대탈피의 허물(상한 밖) · 끝난 모습(깨짐, 바스러짐) */
  husk?: { owner: number; until: number; dmg: number; extra?: true; end?: 'smash' | 'fade' };
  /** 다른 차원에 가 있는 끝 때 · 미로가 보냈다면 돌아올 때 받을 피해 (phase.ts) */
  awayUntil?: number; sent?: { hero: number; dmg: number; art?: number };
  /** 실라: 두른 고치가 더 받아 낼 피해 · 거미줄에 묶인 끝 때 (links.ts) */
  cocoon?: { hp: number; max: number; at: number; until: number; /** 헬리아의 빛 보호막 */ halo?: true; /** 선봉의 「기세」 */ brunt?: true; /** 아우레아가 나눠 준 보호막 */ gilt?: true; /** 마르타가 씌운 보호막 */ rally?: true; /** 타마르의 돛이 두른 보호막 */ sail?: true; /** 그리트가 덧댄 고철 판 */ plate?: true; /** 베스페르가 나눠 준 저녁빛 */ dusk?: true; /** 타래가 끌어낸 이에게 두른 보호막 */ tow?: true; /** 두 번째 심장 */ brace?: true }; rootUntil?: number;
  /** 공포에 질려 달아나는 중 · 겁먹은 끝 때 · 더 아프게 다치는 끝 때 · 쓰러지지 않는 때 (dread.ts) */
  fear?: Fear; cowUntil?: number; doomUntil?: number; vow?: { at: number; until: number; art?: number; /** 건 영웅 */ by?: number };
  /** 사슬 추에 걸려 피해를 더 입는 끝 때 (gear.ts) */ chainUntil?: number;
  /** 냉기 · 얼어붙은 동안 · 화상 · 받는 피해가 늘어난 끝 때 · 서리 갑주 · 불길을 밟은 때 (elements.ts) */
  chill?: Chill; ice?: { at: number; until: number }; burn?: Burn; bareUntil?: number; rime?: { at: number; until: number }; trodAt?: number;
  /** 모르간의 자동 포탑 · 베일의 몸을 빗나간 평타 (outpost.ts) */
  sentry?: { owner: number; at: number; until: number; fort: boolean }; missed?: { at: number; by: number };
  /** 마르타의 도발 · 볼코바의 분석(본 편) · 산성에 방어력이 깎인 끝 때 · 아르케의 둥지 · 새끼와 모체 (hatch.ts) */
  taunt?: { by: number; until: number }; scan?: { at: number; until: number; side: Side }; acidUntil?: number; nest?: Nest; pup?: { kind: 'brood' | 'matron'; nest: number };
  /** 에반의 잠식(쌓인 겹 · 마지막으로 맞은 때 · 쌓은 영웅 · 늘어난 때) · 에코의 망령과 그리트의 거인 (relic.ts) */
  blight?: { n: number; at: number; by: number; grew: number; spent?: true }; raised?: { kind: 'ghost' | 'giant'; at: number };
  /** 쓰러뜨린 편으로 일어선 거수: 일어선 때 · 길에 올랐나 (risen.ts) */ risen?: { at: number; on?: true };
  /** 별문에서 기어 나오는 거수: 나오기 시작한 때 (gatecrawl.ts) */ crawl?: number; /** 위험하다고 알린 우리 포탑 */ told?: boolean;
  /** 베스파가 빼앗은 병사: 사라지는 때와 빼앗은 영웅 */
  thrall?: { until: number; hero: number };
  /** 괴수: 허물에 이미 한 번 속았다 */
  fooled?: true;
}

export interface HeroSt {
  id: number;
  def: ArenaHero;
  side: Side;
  me: boolean;
  /** 컴퓨터가 움직이나 */
  ai: boolean;
  uid: number | null;
  level: number; xp: number;
  gold: number;
  /** 강화한 스킬의 번호, 고른 차례대로 (grade.ts) · 강화를 알아서 고르나 (컴퓨터는 늘 그렇다) */
  picks: number[]; auto: boolean;
  /** 쉼터에 있거나 쓰러져 있을 때 추천 아이템을 저절로 사나 (사람이 설정에서 켠다) */
  shopAuto: boolean;
  /** 되돌린 뒤로 이번 쉼터에서는 자동 구매를 쉰다 (그대로 두면 곧바로 다시 산다). 쉼터를 떠나면 지운다 */
  shopHold?: boolean;
  /** 이번에 쉼터에 들러 사고판 것 (되돌리기). 쉼터를 떠나면 지운다 */ undo: Array<{ id: string; sold: boolean; items: string[]; gold: number; /** 벼린 것 (HONE) */ hone?: true; /** 그때 벼려 있던 것들 */ honed?: string[] }>;
  /** 산 아이템과 그 능력 합 */
  items: string[]; gear: Gear; /** 산 것 가운데 벼린 것의 이름 (items.ts HONE). 벼리기 전에는 없다 */ honed?: string[];
  /** 괴수를 잡아 얻은 힘이 끝나는 때 */
  buffs: Record<CampKind, number>;
  /** 귀환이 끝나는 때 (0 = 하지 않는 중) */
  recallAt: number;
  /** 수호 방벽이 켜진 끝 · 다시 켜질 수 있는 때, 연사 구동기가 센 평타 */
  wardUntil: number; wardAt: number; volley: number;
  /** 방전 축전기: 이때까지 다음 평타가 세다 · 이때부터 다시 찬다 */ sparkUntil: number; sparkAt: number; /** 지휘 휘장: 다음에 나눠 줄 때 */ leadAt: number; /** 새 물건 (gear.ts): 마지막으로 싸운 때(평타, 스킬, 맞음) · 끓는 보일러가 다음에 김을 뿜는 때 · 두 번째 심장이 다시 뛸 수 있는 때 */ foughtAt?: number; steamAt?: number; heartAt?: number; /** 상대에 맞춘 추천 순서 (planOf) */ plan?: { list: string[]; why: string | null };
  kills: number; deaths: number; assists: number; cs: number;
  dealt: number; taken: number;
  respawnAt: number; respawnFor: number;
  cds: [number, number, number, number];
  /** 이번 틱의 뜻: 걷는 방향(길이 0~1), 공격, 먼저 노릴 상대 */
  move: Vec2; attack: boolean; focus: number | null;
  spinUntil: number; brandUntil: number; beamUntil: number; skyUntil: number;
  /** 스킬로 한동안 달라진 능력. 비율이며 taken 은 덜 받는 피해 */
  boosts: Boost[];
  /** 제자리에 묶여 겨누는 끝 · 같은 상대를 이어 맞힌 횟수(테레스) */
  holdUntil: number; combo: number; comboUid: number;
  /** 포르낙스: 벼림 단계, 다음 단계까지 모은 별 조각, 초신성 단조 중인가 */
  forge: number; shards: number; nova: boolean;
  /** 크쉬르: 이때까지 땅속에 숨어 있다 */
  hideUntil: number;
  /** 지난 4초의 자리와 체력 (되감기) */
  past: Array<{ at: number; x: number; y: number; hp: number }>;
  /** 마지막으로 걸은 때 (루엔: 서두르지 않는 걸음) */
  movedAt: number;
  /** 케흐트: 이때까지 독 가루가 2배 */
  moltUntil: number;
  /** 야누: 그늘의 층인가 · 두 세계의 행군이 끝나는 때 · 피신해 낫는 끝 때 */
  shade: boolean; marchUntil: number; mendUntil: number;
  /** 아이언클레드: 공성 모드가 끝나는 때 (0 = 아님) · 층이나 모드를 마지막으로 바꾼 때 */
  siegeUntil: number; layerAt: number;
  /** 미로: 접힌 길을 떠난 자리 · 틈새 걸음이 다시 차는 때 */
  fold: { x: number; y: number; at: number; until: number; cd: number } | null; slipAt: number;
  /** 실라: 실에 흐르는 번개 · 세라프: 곁을 도는 드론, 제공권 평타를 쓴 때 · 공중이나 땅속으로 옮겨 가는 중 (links.ts) */
  wire: Wire | null; drones: Drones | null; airAt: number; trip: Trip | null;
  /** 오연의 울림 · 헬리아의 광선 · 셀린의 변이 (dread.ts) */
  dread: Dread;
  /** 아우레아의 천칭과 저울 · 이그나의 불길 (elements.ts) */
  elem: HeroElem;
  /** 베일의 빗나감과 관문 · 모르간의 과부하 (outpost.ts) */
  post: HeroPost;
  /** 볼코바·아르케의 상태 (hatch.ts) */
  hatch: HeroHatch;
  /** 에코의 넋 · 그리트의 덧댄 고철 (relic.ts) */
  relic: HeroRelic;
  /** 마렌의 물살 · 마그나의 쇳조각 (tide.ts) */
  tide: HeroTide;
  /** 아스테르가 맞힌 평타 · 리엔의 되울림과 분신 (orbit.ts) */
  orbit: HeroOrbit;
  /** 카야의 수배 · 무영의 탈과 신명 · 시구르의 도끼와 나이테 (rove.ts) */
  rove: HeroRove;
  /** 비아토르의 걸음 · 나디르가 띄워 둔 것 (trek.ts) */
  trek: HeroTrek;
  /** 벨켄: 새 화구를 열 때까지 남은 대기 (vigil.ts) */
  vigil: HeroVigil;
  /** 하겐의 공과 훈장 · 이바르가 장막 곁인가 (muster.ts) */
  muster: HeroMuster;
  /** 메리디아: 새 해시계까지 남은 대기와 태엽 · 누비의 홀씨 떼 (errand.ts) */
  errand: HeroErrand;
  /** 리코의 손에 든 패 · 라엘의 별자리가 태우는 때 (fate.ts) */
  fate: HeroFate;
  /** 도하의 전리품과 쇳조각 (hunt.ts) */
  hunt: HeroHunt;
  /** 베스페르의 노을 (dusk.ts) */
  dusk: HeroDusk;
  /** 타래의 감개와 몸짓 (tow.ts) */
  tow: HeroTow;
  /** 타마르 편이 걸어서 쌓는 정전기 (gust.ts) */
  gust: HeroGust;
  /** 칼릭스가 적마다 적은 기록 (annal.ts) */
  annal: HeroAnnal;
  /** 모스가 대신 받은 것 (front.ts) */
  front: HeroFront;
  /** 도르 곁의 줄 (row.ts) */
  row: HeroRow;
  /** 라훈의 기세와 질주 (surge.ts) */ surge: HeroSurge;
  /** 엑스마키나의 집행 명부 (writ.ts) */
  writ: HeroWrit;
  /** 병과의 힘 (trait.ts) */
  trait: HeroTrait;
  /** 레녹스: 이때까지 첫 평타가 더 아프다 */
  spareUntil: number;
  /** 관문 돌파의 적: 더 단단하고 센 정도 (gate.ts) */
  edge?: { hp: number; dmg: number };
  /** 마지막으로 레벨이 오른 때, 이어서 쓰러뜨린 수와 그때 */
  levelAt: number; streak: number; streakAt: number;
  /** 요즘 받은 피해 (쓰러졌을 때 까닭을 보여 준다. 내 영웅만 적는다) */
  woes: Array<{ at: number; dmg: number; who: number | null; what: string; /** 스킬이면 몇 번째 스킬인가 (1부터. 모르면 0) */ art?: number }>;
  /** 나를 때린 적 영웅 → 때린 시각 (도움 판정) */
  hurtBy: Map<number, number>;
  lastHurt: number; lastHit: number;
  /** 이때까지 본진 바람을 타고 빨리 달린다 */
  rushUntil: number;
  brain: { mode: 'lane' | 'retreat'; think: number; strafe: number; dodge: number; castAt: number; shop: boolean; hunt: number | null; /** 맡은 길과 다시 고를 때 */ road: number; roadAt: number; /** 마지막으로 가려던 쪽과 그쪽으로 마음먹은 때 (ai.ts 의 steady) */ want?: Vec2 & { at: number; seen: number }; /** 바닥 예고를 비켜난 쪽 */ duck?: Vec2 & { at: number }; /** 바위를 돌아 나가는 쪽 */ skirt?: { s: number; at: number }; /** 도우러 가던 자리 · 넘지 않기로 한 선 · 마지막으로 맞붙은 때 · 여럿에게 쫓겨 뛴 때 */ aid?: Vec2 & { at: number }; held?: { x: number; road: number; at: number }; bold?: number; ran?: number; /** 마지막으로 본진을 지키러 나선 때 */ post?: number };
}

export interface Boost { id: string; until: number; taken?: number; atk?: number; aspd?: number; speed?: number; steal?: number; /** 적 영웅에게 맞은 만큼 되돌리는 몫 */ thorns?: number }
/** 효과(원작 모양)에 딸린 아레나 정보 */
interface FxInfo { art?: number; hero: number; uid: number; dmg: number; slow?: number; slowFor?: number; stun?: number; /** 맞은 적이 드러나는 시간 */ show?: number; /** 맞은 적이 밀려나는 거리 */ push?: number; /** 맞은 적을 가운데로 끈다 */ pull?: boolean; /** 맞힌 적 하나마다 쓴 이가 되찾는 체력 (영웅이 아니면 1/4) */ mend?: number; /** 맞은 적에게 적는 증거 */ proof?: number; /** 맞은 영웅이 더 잃는 최대 체력 몫 */ share?: number; /** 그 자리에 묶는 시간 */ root?: number; /** 공포에 질리게 하는 시간 */ fear?: number; /** 한가운데(반지름의 k)에서 맞으면 mul 배 */ core?: { k: number; mul: number }; /** 때린 뒤에 할 일의 이름. 판을 적어 둘 수 있게 함수를 담지 않는다 (snapshot.ts) */ land?: 'brood'; hit: Set<number>; next: number }
/** 솟는 촉수 · 떨어지는 강하 포드 · 궤도 광선. at 에 시작해 until 에 사라진다 */
export interface Prop { kind: 'tentacle' | 'pod' | 'laser' | 'mound' | 'clock'; /** 이 몸을 따라다닌다 */ uid?: number; pos: Vec2; at: number; until: number; size: number; seed: number; color: string }
interface Swing { at: number; uid: number; target: number; dmg: number; /** 야누의 다른 몸이 한 번 더 때린다 (닿는 거리를 따지지 않는다) */ twin?: true }

export interface Popup { pos: Vec2; text: string; tone: 'deal' | 'take' | 'gold' | 'heal' | /** 스킬이 안 나간 까닭 */ 'note'; at: number; big: boolean; /** 스킬 피해: 임자의 빛깔 */ skill?: string; /** 누가 맞았나: 화면이 잇단 숫자를 모을 때 쓴다 */ to?: number }
/** 화면 위에 크게 띄우는 알림: 궁극기와 처치 */
export interface Call { kind: 'ult' | 'kill'; hero: number; at: number; key: number; other?: number; text: string }
export interface Feed { at: number; text: string; side: Side | null; key: number; /** 판의 큰일: 크게 띄운다 */ big?: boolean }

export interface ArenaState {
  b: BattleState;
  ctx: BattleCtx;
  heroes: HeroSt[];
  info: Map<number, UnitInfo>;
  /** 기지 핵 (그림은 지점이 그리므로 병력 목록에는 넣지 않는다) */
  cores: Record<Side, UnitState>;
  fx: Map<number, FxInfo>;
  swings: Swing[];
  /** 영웅을 때린 적 영웅(uid) → 때린 시각: 포탑이 먼저 노린다 */
  aggro: Map<number, number>;
  fallen: Array<{ pos: Vec2; at: number }>;
  popups: Popup[];
  feed: Feed[];
  calls: Call[];
  nextWave: number; wave: number;
  firstBlood: boolean;
  winner: Side | null; /** 이 판의 규칙 (modes.ts) */ rule: RuleKey;
  /** 그 편 눈에 보이는 상대편·괴수 uid (0.1초마다 다시 살핀다) */
  vis: Record<Side, Set<number>>; visAt: number;
  camps: Array<{ left: number; at: number }>;
  /** 쓰러져 누운 거수: 곧 쓰러뜨린 편으로 일어선다 (risen.ts) */ rises?: Rising[];
  /** 이번에 낼 아레나 소리 (화면이 꺼내 간다) */
  cues: Cue[];
  /** 이어지는 궁극기 */
  runs: Run[];
  /** 스킬이 잠깐 세우는 물건 (그림만: props.ts) */
  props: Prop[];
  /** 땅에 남는 자리: 선로·어둠·꽃가루 (ground.ts). dim: 어둠에 사거리가 줄어든 몸이 있나 */
  fields: Field[]; dim: boolean;
  /** 포자 구름과 독 가루 (brood.ts). husks·thralls: 서 있는 허물과 빼앗긴 병사의 수 */
  clouds: Cloud[]; husks: number; thralls: number;
  /** 미로의 덫 (phase.ts) */
  traps: Trap[];
  /** 오드라의 굴 입구 · 하늘을 지나는 비행기 · 땅의 거미줄 (links.ts) */
  mouths: Mouth[]; flights: Flight[]; webs: Web[];
  /** 오연의 종 · 렌즈와 태양과 포자 구름이 놓인 자리 (dread.ts) */
  bells: Bell[]; glades: Glade[];
  /** 눈보라·기름·용광로·불기둥처럼 땅에 남거나 곧 떨어질 것 (elements.ts) */
  elems: Elem[];
  /** 방벽·성벽·지뢰·균열·접힌 자리와 떨어질 포탄 (outpost.ts) */
  posts: Post[];
  /** 마르타·볼코바·아르케가 세우거나 뿌린 것과 서 있는 둥지 (hatch.ts) */
  hatch: Hatch[]; nests: UnitState[];
  /** 에코·에반·그리트의 스킬이 남긴 것과 땅에 떨어진 고철 (relic.ts) */
  relics: Relic[]; scraps: Scrap[];
  /** 린네아·마렌·마그나의 스킬이 남긴 것 (tide.ts) */
  tides: Tide[];
  /** 아스테르·리엔의 스킬이 남긴 것 (orbit.ts) */
  orbits: Orbit[];
  /** 카야·무영·시구르의 스킬이 남긴 것 (rove.ts) */
  roves: Rove[];
  /** 비아토르·나디르의 스킬이 남긴 것 (trek.ts) */
  treks: Trek[];
  /** 벨켄·레테의 스킬이 남긴 것 (vigil.ts) */
  vigils: Vigil[];
  /** 하겐·이바르의 스킬이 남긴 것 (muster.ts) */
  musters: Muster[];
  /** 메리디아·누비의 스킬이 남긴 것 (errand.ts) */
  errands: Errand[];
  /** 라엘·리코의 스킬이 남긴 것 (fate.ts) */
  fates: Fate[];
  /** 도하의 스킬이 남긴 것 (hunt.ts) */
  hunts: Hunt[];
  /** 아레의 선·돌·벽 (bound.ts) */
  bounds: Bound[];
  /** 베스페르의 스킬이 남긴 것 (dusk.ts) */
  dusks: Dusk[];
  /** 타래의 갈고리·줄·말뚝 (tow.ts) */
  tows: Tow[];
  /** 타마르의 바람과 번개 (gust.ts) */
  gusts: Gust[];
  /** 칼릭스의 스킬이 남긴 것 (annal.ts) */
  annals: Annal[];
  /** 모스의 스킬이 남긴 것 (front.ts) */
  fronts: Front[];
  /** 도르의 스킬이 남긴 것: 구르는 발, 나아가는 줄, 솟은 땅, 걷는 성문 (row.ts) */
  rows: Row[];
  /** 라훈의 것 (surge.ts) */ surges: Surge[];
  /** 이르마의 피뢰침과 떨어질 벼락, 방전, 궁극기의 하늘 (bolt.ts) */
  bolts: Bolt[];
  level: Level;
  /** 관문 돌파의 관문 (gate.ts). 다른 판에는 없다 */
  gate?: GateSt;
  /** 별다리: 스텔라 브리지에만 있다 (skyway.ts) */
  skyway?: SkywaySt;
  /** 거울탑: 솔리스 스퀘어에만 있다 (mirrors.ts) */
  mirrors?: MirrorsSt;
  /** 연습 판의 설정 (보통 판에는 없다) */
  drill?: Drill;
  /** 도전 과제로 적을 일: 이어 쓰러뜨리기와 본진이 가장 낮았던 체력 */
  deeds: { got: Set<Feat>; lastKill: number; chain: number; low: number };
  /** 내가 우리 편에게 보낸 신호 (signals.ts) */
  order?: Order;
  /** 돌아보기에 쓰는 기록 (tape.ts). 판의 흐름에는 쓰지 않는다 */
  tape?: Tape;
  /** 내 영웅의 판 기록 (diary.ts). 판의 흐름에는 쓰지 않는다 */
  diary?: Diary;
}

/** 난이도: 적 컴퓨터에게만 듣는다. think 생각 간격 · wait 스킬 뒤 쉬는 시간 배수 · dodge 바닥 예고를 피할 확률(0~10) · miss 조준 어긋남(px) · dmg 내 영웅이 받는 피해 */
export type Level = 'easy' | 'normal' | 'firm' | 'hard';
export const LEVELS: Record<Level, { name: string; note: string; think: number; wait: number; dodge: number; miss: number; brave: number; income: number; dmg: number; /** 손발 맞추기 0~1: 같은 적을 함께 노리고, 궁극기를 아끼고, 홀로 떨어진 적을 덮친다 */ team: number }> = {
  easy: { name: '쉬움', note: '적이 늦게 움직이고 자주 빗맞힙니다', think: 0.6, wait: 2.8, dodge: 1, miss: 120, brave: 1.25, income: 0.6, dmg: 0.5, team: 0 },
  normal: { name: '보통', note: '적이 우리 편 동료보다 서툽니다', think: 0.34, wait: 1.66, dodge: 5, miss: 62, brave: 1, income: 0.79, dmg: 0.7, team: 0.2 },
  firm: { name: '조금 어려움', note: '적이 우리 편 동료만큼 잘 싸웁니다', think: 0.2, wait: 0.85, dodge: 7, miss: 36, brave: 1, income: 0.82, dmg: 0.74, team: 0.45 }, // 솜씨는 동료(PAL)만큼, 골드와 피해는 그보다 적게
  hard: { name: '어려움', note: '적이 우리 편 동료보다 잘 싸우고 한 명을 함께 노립니다', think: 0.12, wait: 0.6, dodge: 9, miss: 10, brave: 0.95, income: 1, dmg: 0.92, team: 1 },
};

/** 관문 돌파의 「조금 어려움」: 다섯 판을 이어서 이겨야 해 같은 솜씨라도 훨씬 어렵다. 한 판짜리 솜씨를 그대로 쓰면 「어려움」과 거의 같아져, 보통과의 사이에 둔다 */
export const GATE_FIRM: typeof LEVELS.firm = { ...LEVELS.firm, note: '적이 우리 편 동료보다 조금 서툽니다', think: 0.28, wait: 1.25, dodge: 6, miss: 50, team: 0.4 };
/** 관문 돌파의 「보통」: 다섯 판을 이어서 이겨야 하므로 한 판짜리 「보통」보다 서툴게 둔다 */
export const GATE_NORMAL: typeof LEVELS.normal = { ...LEVELS.normal, think: 0.45, wait: 2.1, dodge: 3, miss: 90, income: 0.72, dmg: 0.65, team: 0.1 };
/** 이 판의 난이도 값: 관문은 따로 둔 것이 있으면 그것을 쓴다 */
export const levelOf = (a: ArenaState): typeof LEVELS.normal => (a.gate && a.level === 'firm' ? GATE_FIRM : a.gate && a.level === 'normal' ? GATE_NORMAL : LEVELS[a.level]);
/** 고르는 화면의 한 줄 */
export const levelNote = (l: Level, gate: boolean): string => (gate && l === 'firm' ? GATE_FIRM : LEVELS[l]).note;

/** 쓰러진 뒤 다시 나오기까지 (초): 레벨 1에 7초쯤, 레벨 10에 27초쯤, 그 뒤로는 레벨마다 0.5초씩 */
export const respawnSec = (level: number, t: number): number => 5 + Math.min(10, level) * 1.5 + Math.max(0, level - 10) * 0.5 + Math.min(8, t / 90);
/** 우리 편 동료의 솜씨. 난이도와 상관없이 늘 같다 */
export const PAL = { think: 0.2, wait: 1, dodge: 6, miss: 36, brave: 1, income: 1, team: 0.5 };
/** 저장된 글자가 난이도인가 */
export const isLevel = (v: unknown): v is Level => typeof v === 'string' && Object.hasOwn(LEVELS, v);
/** 적 컴퓨터의 솜씨. 「보통」은 사람에 맞춰 낮춘 것이라, 컴퓨터끼리 겨루는 모의전에서는 양쪽을 같게 둔다 */
export const foeSkill = (a: ArenaState) => (a.level === 'normal' && a.heroes[0]?.ai ? PAL : levelOf(a));
export const FALLEN_KEEP = 20;
/** 경험치를 나눠 갖는 거리 */
export const XP_RANGE = 640;
/** 처음 가진 골드 · 가만히 있어도 1초에 들어오는 골드. 처음 골드로는 어느 재료 아이템이든 하나 살 수 있어야 한다 */
export const PURSE = { start: 400, sec: 2.6 };
/** 다음 레벨까지의 경험치. 10레벨부터는 더 가파르다: 끝 레벨은 긴 판에서만 닿는다 */
export const xpNeed = (level: number): number => 80 + 44 * level + (level < 10 ? 0 : 320 + 110 * (level - 9));
/** 가장 앞선 영웅보다 낮으면 벌어진 레벨마다 경험치를 더 얻는다 (한 레벨 차이는 여느 일이라 셈하지 않는다). 레벨이 계속 오르는 긴 판에서 뒤진 편이 따라붙게 */
export const CATCH = { free: 1, per: 0.2, most: 0.8 };
export const catchUp = (a: ArenaState, h: HeroSt): number => (a.gate || a.drill ? 1 : 1 + Math.min(CATCH.most, CATCH.per * Math.max(0, Math.max(...a.heroes.map((o) => o.level)) - h.level - CATCH.free)));
/** 이 판에서 오를 수 있는 끝 레벨 */
export const topLevel = (a: ArenaState): number => (a.gate || a.rule === 'gate' ? GATE_LEVEL : MAX_LEVEL);
/** 귀환에 걸리는 시간 */
export const RECALL = 5;
/** 보는 거리 · 풀숲에 숨은 적을 알아채는 거리 */
export const SIGHT: Partial<Record<Kind, number>> = { hero: 640, melee: 400, ranged: 400, siege: 400, wraith: 300, tower: 520, core: 620, plant: 260, larva: 300, husk: 200 };
export const BUSH_NEAR = 95;
/** 땅속에 숨은 적을 알아채는 거리 */
export const BURROW_NEAR = 110;
/** 괴수: 모습은 원작, 수치와 보상은 아레나 것 */
export const BEASTS: Record<CampKind, { def: string; name: string; n: number; hp: number; hpMin: number; atk: number; cd: number; range: number; body: number; armor: number; xp: number; gold: number; first: number; again: number; lasts: number; buff: string }> = {
  shell: { def: 'en_carapace', name: '갑각 수호충', n: 1, hp: 980, hpMin: 70, atk: 44, cd: 1.2, range: 48, body: 20, armor: 20, xp: 85, gold: 85, first: 40, again: 75, lasts: 70, buff: '방어력 +22' },
  acid: { def: 'en_spitter', name: '산성 포자충', n: 2, hp: 500, hpMin: 36, atk: 26, cd: 1.3, range: 120, body: 15, armor: 8, xp: 42, gold: 42, first: 40, again: 75, lasts: 70, buff: '공격력과 스킬 피해 +10%' },
  giant: { def: 'cd_maw', name: '대턱 거수', n: 1, hp: 4300, hpMin: 330, atk: 118, cd: 1.5, range: 70, body: 34, armor: 34, xp: 130, gold: 130, first: 240, again: 180, lasts: 90, buff: '우리 편 모두 공격력과 스킬 피해 +12%, 새 병사 강화' },
};

export const other = (s: Side): Side => (s === 'player' ? 'enemy' : 'player');
export const d2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const dist = (a: Vec2, b: Vec2): number => Math.sqrt(d2(a, b));

export const unitOf = (a: ArenaState, uid: number | null): UnitState | null => {
  if (uid === null) return null;
  for (const u of a.b.units) if (u.uid === uid) return u.hp > 0 ? u : null;
  for (const c of [a.cores.player, a.cores.enemy]) if (c.uid === uid) return c.hp > 0 ? c : null;
  return null;
};
export const bodyOf = (a: ArenaState, h: HeroSt): UnitState | null => unitOf(a, h.uid);
export const kindOf = (a: ArenaState, u: UnitState): Kind => a.info.get(u.uid)?.kind ?? 'melee';
export const heroOf = (a: ArenaState, u: UnitState): HeroSt | null => {
  const i = a.info.get(u.uid);
  return i?.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null;
};
/** 그 편의 살아 있는 것 모두 (핵 포함). 괴수는 어느 편도 아니다 */
export function* living(a: ArenaState, side: Side): Generator<UnitState> {
  for (const u of a.b.units) { const k = a.info.get(u.uid)?.kind; if (u.side === side && u.hp > 0 && k !== 'beast' && k !== 'decor') yield u; }
  if (a.cores[side].hp > 0) yield a.cores[side];
}
/** 그 편이 때릴 수 있는 것: 상대편과 괴수 */
export function* preyOf(a: ArenaState, side: Side): Generator<UnitState> {
  yield* living(a, other(side));
  for (const u of a.b.units) if (u.hp > 0 && a.info.get(u.uid)?.kind === 'beast') yield u;
}
const solidKind = (k?: Kind) => k === 'tower' || k === 'core';
/** 그 편 눈에 보이나. 건물은 늘 보인다 */
export const seen = (a: ArenaState, side: Side, u: UnitState): boolean => {
  const k = a.info.get(u.uid)?.kind;
  return (u.side === side && k !== 'beast') || solidKind(k) || k === 'decor' || a.vis[side].has(u.uid);
};
export function look(a: ArenaState): void {
  a.visAt = a.b.time + 0.1;
  for (const side of ['player', 'enemy'] as const) {
    const out = new Set<number>(), eyes = [...living(a, side)];
    for (const t of preyOf(a, side)) {
      const i = a.info.get(t.uid)!; if (solidKind(i.kind)) continue;
      if (i.scan && a.b.time < i.scan.until && i.scan.side === side) { out.add(t.uid); continue; } // 분석한 적은 어디 있든 보인다
      if (i.dye && dyed(a, t, side)) { out.add(t.uid); continue; } // 오로라에 물든 적도
      if (bookSees(a, side, i)) { out.add(t.uid); continue; } // 하늘에 펼친 기록에 적힌 적도
      const bush = i.kind === 'beast' || (i.shownUntil ?? 0) > a.b.time ? -1 : bushAt(t.pos);
      // 땅속에 숨은 크쉬르는 바짝 붙은 적과 포탑만 알아챈다
      const under = i.kind === 'hero' && i.hero !== null && a.heroes[i.hero].hideUntil > a.b.time && (i.shownUntil ?? 0) <= a.b.time;
      // 우리 어둠에 든 영웅은 바짝 다가온 적과, 사거리 안에 둔 건물만 알아챈다
      const dark = !under && i.kind === 'hero' && (i.shownUntil ?? 0) <= a.b.time && shaded(a, t);
      if (a.mirrors && !under && !dark && litSees(a, side, t.pos)) { out.add(t.uid); continue; } // 거울탑의 빛에 드러난다
      for (const e of eyes) {
        const ek = a.info.get(e.uid)!.kind, r = under ? (solidKind(ek) ? e.stats.attackRange + e.radius : BURROW_NEAR) : dark ? (solidKind(ek) ? e.stats.attackRange + e.radius : DARK.near) : SIGHT[ek] ?? 300, d = d2(e.pos, t.pos);
        if (d < r * r && (bush < 0 || d < BUSH_NEAR ** 2 || bushAt(e.pos) === bush)) { out.add(t.uid); break; }
      }
    }
    a.vis[side] = out;
  }
}
export const towersOf = (a: ArenaState, side: Side): UnitState[] =>
  a.b.units.filter((u) => u.side === side && u.hp > 0 && a.info.get(u.uid)?.kind === 'tower');

export const stunned = (a: ArenaState, u: UnitState): boolean => a.b.time < u.slowUntil && u.slowFactor <= 0;
export const inSky = (a: ArenaState, u: UnitState): boolean => (u.skyUntil !== undefined && a.b.time < u.skyUntil) || (u.invulnUntil !== undefined && a.b.time < u.invulnUntil);
/** 지금은 칠 수 없나: 하늘에 뜬 레녹스, 앞 포탑이 남은 안쪽 포탑과 핵 */
export function guarded(a: ArenaState, u: UnitState): boolean {
  if (inSky(a, u) || away(a, u)) return true;
  const i = a.info.get(u.uid);
  if (!i) return false;
  if (crawling(a, i) || stirring(a, i)) return true; // 별문에서 다 나올 때까지, 다 일어설 때까지
  if (i.kind === 'core') return towersOf(a, u.side).some((t) => a.info.get(t.uid)!.road === undefined); // 본진 포탑이 무너지면 열린다. 다른 길에 남은 포탑은 상관없다
  if (i.kind === 'tower') {
    const ts = towersOf(a, u.side).map((t) => a.info.get(t.uid)!);
    // 길 위의 포탑은 같은 길의 앞 포탑이, 본진 앞 포탑은 어느 한 길이라도 뚫릴 때까지 지켜 준다
    return i.road !== undefined ? ts.some((t) => t.road === i.road && t.tier! < i.tier!) : MAP.roads.every((_, r) => ts.some((t) => t.road === r));
  }
  return false;
}

/* ───────────── 병과의 힘 ───────────── */

/** 곁의 우리 영웅과 자신 */
function nearby(a: ArenaState, h: HeroSt, u: UnitState, r: number): Array<[HeroSt, UnitState]> {
  const out: Array<[HeroSt, UnitState]> = [];
  for (const q of a.heroes) { if (q.side !== h.side) continue; const v = bodyOf(a, q); if (v && v.hp > 0 && d2(v.pos, u.pos) < r * r) out.push([q, v]); }
  return out;
}
/** 다른 방벽 영웅이 곁에서 막아 주나 */
export const guardOf = (a: ArenaState, h: HeroSt, u: UnitState): boolean => nearby(a, h, u, CLASS_RULE.bulwark.r).some(([q]) => q !== h && q.def.cls === 'bulwark');
/** 묶이거나 느려지거나 공포에 질렸나 */
export const held = (a: ArenaState, u: UnitState): boolean => a.b.time < u.slowUntil && u.slowFactor < 1 || feared(a, u);
/** 지금 병과의 힘이 켜져 있나 (화면에 알린다) */
export const classOn = (a: ArenaState, h: HeroSt): boolean => traitNow(a, h).on;

/* ───────────── 능력치 ───────────── */

/** 괴수에게서 얻은 공격 힘 */
const rush = (h: HeroSt): number => 1 + (h.buffs.acid ? 0.1 : 0) + (h.buffs.giant ? 0.12 : 0);
const plus = (h: HeroSt, k: 'taken' | 'atk' | 'aspd' | 'speed' | 'steal' | 'thorns'): number => { let n = 0; for (const x of h.boosts) n += x[k] ?? 0; return n; };
/** 체력을 채운다. 스킬에서 나온 회복은 그 스킬의 단계만큼 는다 (grade.ts) */
export function heal(a: ArenaState, u: UnitState, by: number): void { fill(a, u, by * power()); }
/** 정한 만큼만 채운다. 상처를 입은 동안에는 덜 찬다 */
export function fill(a: ArenaState, u: UnitState, by: number): void {
  cared(a, u); const i = a.info.get(u.uid); u.hp = Math.min(u.stats.maxHp, u.hp + by * giftMul(a, u) * (i && a.b.time < (i.woundUntil ?? 0) ? 1 - GIFT.wound.cut : 1));
}
/** 이 영웅에게 추천하는 순서: 판이 시작할 때의 상대를 보고 정한다 */
export const planOf = (a: ArenaState, h: HeroSt): { list: string[]; why: string | null } => (h.plan ??= planFor(h.def.key, a.heroes.filter((f) => f.side !== h.side).map((f) => ({ key: f.def.key, lifesteal: f.def.lifesteal, cls: f.def.cls }))));
export const buyNext = (a: ArenaState, h: HeroSt): Item | null => nextBuy(h.def.key, h.items, h.gold, planOf(a, h).list);
/** 벼리기가 있는 판인가. 관문 돌파에는 없다: 골드가 관문마다 쌓여 우리 셋이 4관문 앞에서 여섯 칸을 모두 벼리게 되고, 맞춰 둔 통과율이 20%p 넘게 올랐다 */
export const canHone = (a: ArenaState): boolean => HONE.by > 0 && !a.gate;
/** 여섯 칸이 완성품으로 차서 벼릴 수 있게 되었나 */
export const honeReady = (a: ArenaState, h: HeroSt): boolean => canHone(a) && allMade(h.items);
/** 다음에 골드를 쓸 것: 여섯 칸이 완성품으로 차기 전에는 살 것, 찬 뒤에는 벼릴 것 */
export const nextUp = (a: ArenaState, h: HeroSt): Item | null => (honeReady(a, h) ? nextHone(h.items, h.honed ?? [], planOf(a, h).list) : buyNext(a, h));
/** 같은 이름의 힘은 겹치지 않고 다시 잡힌다. 스킬에서 나온 힘은 그 스킬의 단계만큼 오래간다 */
export function boost(a: ArenaState, h: HeroSt, id: string, sec: number, v: Omit<Boost, 'id' | 'until'>): void {
  if (id !== 'care' && h.uid !== null) { const u = unitOf(a, h.uid); if (u) cared(a, u); }
  h.boosts = h.boosts.filter((x) => x.id !== id); h.boosts.push({ id, until: a.b.time + sec * vigor(), ...v }); refreshHero(a, h);
}
/** 포르낙스의 벼림: 병사 1, 괴수 2, 영웅 6 조각. FORGE.need 조각마다 한 단계 */
export const FORGE = { need: 6, max: 6, nova: 8, atk: 0.045, hp: 0.03 };
export const forgeOf = (h: HeroSt): number => (h.nova ? FORGE.nova : h.forge);
/** 능력치를 다시 적을 때의 시각 (층과 공성 모드가 켜져 있나) */
let clock = 0;
export const heroHp = (h: HeroSt): number => Math.round(((h.def.hp + h.def.hpUp * upsOf(h.level)) + h.gear.hp) * (1 + FORGE.hp * forgeOf(h)) * (h.dread.form?.woke ? 1 + MUTATE.hp : 1) * (h.edge?.hp ?? 1));
export const heroAtk = (h: HeroSt): number => (h.def.atk + h.def.atkUp * upsOf(h.level) + h.gear.atk) * rush(h) * (1 + plus(h, 'atk') + FORGE.atk * forgeOf(h) + phaseAtk(h, clock));
/** 영웅이 병사에게 주는 피해의 배수. 병사는 시간이 갈수록 단단해지므로 영웅의 손맛도 따라 세진다. 병사끼리, 병사와 건물 사이의 셈은 그대로다 */
export const TROOP_CUT = { base: 1.25, grow: 0.9, art: 1.15 };
export const troopCut = (i: UnitInfo, basic: boolean): number => isRisen(i) ? 1 : TROOP_CUT.base * Math.max(1, i.grown ?? 1) ** TROOP_CUT.grow * (basic ? 1 : TROOP_CUT.art);
/** 영웅이 영웅에게 주는 피해의 배수. 레벨이 오르면 체력과 방어력이 함께 자라 평타 수가 갈수록 늘던 것을 되돌린다.
 * 0.05 로는 맨몸끼리 겨우 제자리였고, 실제 판에서는 상대의 방어 아이템과 회복 때문에 한 방의 몫이 3.3%에서 2.6%로 줄었다 */
export const DUEL = { base: 1.08, level: 0.12 };
export const duelMul = (h: HeroSt): number => DUEL.base + DUEL.level * upsOf(h.level);
export const heroArmor = (h: HeroSt): number => h.def.armor + h.def.armorUp * upsOf(h.level) + h.gear.armor + (h.buffs.shell ? 22 : 0) + phaseArmor(h, clock) + plateArmor(h);
/** 스킬 피해의 배수 가운데 아이템과 괴수의 힘, 넋의 몫 */
export const gearMul = (h: HeroSt): number => (1 + h.gear.power) * rush(h) * soulPower(h);
/** 모든 스킬에 함께 듣는 배수. 스킬마다 다른 강화 몫은 dmgOf(grade.ts)를 곱한다 */
export const skillMul = (h: HeroSt): number => levelMul(h) * gearMul(h);
export const skillOpen = (h: HeroSt, i: number): boolean => h.level >= UNLOCK[i];

/** 레벨·강화가 바뀌면 몸의 수치를 다시 적는다. 늘어난 최대 체력만큼은 바로 찬다 */
export function refreshHero(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h); clock = a.b.time;
  if (u) {
    const max = heroHp(h);
    u.hp = Math.min(max, u.hp + Math.max(0, max - u.stats.maxHp));
    u.stats = { ...u.stats, maxHp: max, attackDamage: heroAtk(h), moveSpeed: (h.def.speed + h.gear.speed) * (1 + plus(h, 'speed')), attackCooldown: h.def.atkCd / (1 + h.gear.aspd + plus(h, 'aspd')) };
    const i = a.info.get(u.uid);
    if (i) { i.armor = heroArmor(h); const r = rangeOf(h, clock); if (i.range0 !== undefined && i.range0 !== r) { i.range0 = r; u.stats.attackRange = r * (i.dim ? 1 - DARK.range : 1); } }
  }
  if (h.me && a.b.heroes?.player) a.b.heroes.player.rank = h.level >= 9 ? 5 : h.level >= 6 ? 3 : h.level >= 3 ? 1 : 0;
}

export function give(a: ArenaState, h: HeroSt, xp: number, gold: number, way: number = WAY.time): void {
  const R = RULES[a.rule]; h.gold += gold * R.gold; if (gold) noteGold(a, h, gold * R.gold, way);
  const top = topLevel(a); if (h.level >= top) return;
  h.xp += xp * R.xp * catchUp(a, h);
  while (h.level < top && h.xp >= xpNeed(h.level)) {
    h.xp -= xpNeed(h.level);
    h.level++; h.levelAt = a.b.time;
    refreshHero(a, h);
    const u = bodyOf(a, h);
    if (u) { emit(a.b, 'ring', u.pos, h.def.color, { life: 0.7, size: 60 }); emit(a.b, 'ember', u.pos, h.def.color, { count: 10, speed: 90, life: 0.8, size: 2.6 }); }
    if (h.me) cue(a, 'levelUp', undefined, true);
  }
  if (h.level >= top) h.xp = 0;
}

/** 살 수 있는 곳인가: 본진 샘이거나, 쓰러져 기다리는 동안 */
export const canShop = (a: ArenaState, h: HeroSt): boolean => !a.winner && (h.uid === null || !!a.drill || atFountain(a, h));
/** 되돌릴 때 쓸, 지금 벼려 있는 것들 */
const was = (h: HeroSt): { honed?: string[] } => (h.honed ? { honed: [...h.honed] } : {});
/** 아이템을 산다. 가진 재료는 값에서 빼고 그 자리에 들어간다 */
export function buy(a: ArenaState, h: HeroSt, item: Item): boolean {
  if (!canShop(a, h)) return false;
  const { cost, uses } = priceOf(h.items, item);
  if (h.gold < cost || h.items.length - uses.length >= SLOTS || (item.from && h.items.includes(item.id))) return false;
  if (h.me) h.undo.push({ id: item.id, sold: false, items: [...h.items], gold: cost, ...was(h) });
  h.gold -= cost;
  for (const id of uses) h.items.splice(h.items.indexOf(id), 1);
  h.items.push(item.id); noteItem(a, h, item.id, cost, false);
  regear(a, h);
  return true;
}
export function sell(a: ArenaState, h: HeroSt, slot: number): boolean {
  const it = itemById.get(h.items[slot] ?? '');
  if (!it || !canShop(a, h)) return false;
  const back = sellPrice(it.id, h.honed);
  if (h.me) h.undo.push({ id: it.id, sold: true, items: [...h.items], gold: -back, ...was(h) });
  if (h.honed?.includes(it.id)) h.honed = h.honed.filter((id) => id !== it.id);
  h.items.splice(slot, 1); h.gold += back; noteItem(a, h, it.id, back, true);
  regear(a, h);
  return true;
}
/** 가진 완성품 하나를 벼린다. 여섯 칸이 완성품으로 찼을 때, 한 물건에 한 번 */
export function hone(a: ArenaState, h: HeroSt, id: string): boolean {
  if (!canShop(a, h) || !honeReady(a, h) || !h.items.includes(id) || h.honed?.includes(id) || h.gold < HONE.cost) return false;
  if (h.me) h.undo.push({ id, sold: false, items: [...h.items], gold: HONE.cost, hone: true, ...was(h) });
  h.gold -= HONE.cost; h.honed = [...(h.honed ?? []), id]; noteItem(a, h, id, HONE.cost, false, true);
  regear(a, h);
  return true;
}
/** 마지막으로 사거나 팔거나 벼린 것을 온 값에 되돌린다. 판 값을 이미 써 버렸으면 되돌리지 못한다 */
export function unbuy(a: ArenaState, h: HeroSt): boolean {
  const u = h.undo[h.undo.length - 1]; if (!u || !canShop(a, h) || h.gold + u.gold < 0) return false;
  h.undo.pop(); if (h.shopAuto && !a.drill) h.shopHold = true; h.items = u.items; if (u.honed) h.honed = u.honed; else delete h.honed; h.gold += u.gold; unnoteItem(a, h, Math.abs(u.gold)); regear(a, h); return true;
}
function regear(a: ArenaState, h: HeroSt): void { if (h.me && allMade(h.items)) a.deeds.got.add('full'); h.gear = gearOf(h.items, h.honed); refreshHero(a, h); }
/** 돈이 닿는 만큼 추천대로 사고, 여섯 칸이 차면 벼린다. 산 것과 벼린 것을 돌려준다 */
export function autoBuy(a: ArenaState, h: HeroSt): string[] {
  const got: string[] = []; for (let k = 0; k < 14; k++) { const it = nextUp(a, h), sharp = honeReady(a, h); if (!it || !(sharp ? hone(a, h, it.id) : buy(a, h, it))) break; got.push(sharp ? `${it.name} 벼리기` : it.name); }
  return got;
}

const FOE: Partial<Record<Kind, string>> = { tower: '포탑', core: '본진', beast: '괴수', wraith: '망령', larva: '유충' };
function call(a: ArenaState, c: Omit<Call, 'at' | 'key'>): void { a.calls.push({ ...c, at: a.b.time, key: a.b.nextId++ }); if (a.calls.length > 4) a.calls.shift(); }
/** 쓰러지기 앞 10초 동안 누가 무엇으로 얼마나 때렸나 (많은 순서).
 *  합은 따로 적은 몫을 더한 값과 꼭 맞는다 (따로 반올림하면 1씩 어긋난다) */
export function deathReport(h: HeroSt): Array<{ who: number | null; name: string; dmg: number; parts: string }> {
  const by = new Map<string, { who: number | null; dmg: number; what: Map<string, number> }>();
  for (const w of h.woes) { const k = w.who === null ? w.what : `h${w.who}`, e = by.get(k) ?? { who: w.who, dmg: 0, what: new Map() }; e.dmg += w.dmg; e.what.set(w.what, (e.what.get(w.what) ?? 0) + w.dmg); by.set(k, e); }
  return [...by].map(([k, e]) => ({ who: e.who, name: k, dmg: [...e.what.values()].reduce((n, d) => n + Math.round(d), 0), parts: e.who === null ? '' : [...e.what].sort((p, q) => q[1] - p[1]).map(([n, d]) => `${n} ${Math.round(d)}`).join(', ') })).sort((p, q) => q.dmg - p.dmg);
}
export function say(a: ArenaState, text: string, side: Side | null, big = false): void {
  a.feed.push({ at: a.b.time, text, side, key: a.b.nextId++, ...(big && { big }) });
  if (a.feed.length > 6) a.feed.shift();
}
export function pop(a: ArenaState, pos: Vec2, text: string, tone: Popup['tone'], big = false, skill?: string, to?: number): void {
  if (a.popups.length > 40) a.popups.shift();
  a.popups.push({ pos: { x: pos.x + (rand(a.b) - 0.5) * 26, y: pos.y }, text, tone, at: a.b.time, big, skill, to });
}

/**
 * 포탑: 곁에 우리 병사가 없으면 포탑이 받는 피해는 alone 배뿐이고 시간이 흘러도 늘지 않으며, 그때 포탑이 영웅에게 주는 피해는 bite 배다.
 * 포탑과 본진의 공격은 1분마다 grow 만큼(most 까지) 세진다. 영웅을 친 적 영웅은 hold 초 동안 먼저 노린다. 쉬움에서는 내 영웅에게 easy 배로 들어간다
 */
export const TURRET = { alone: 0.05, bite: 1.5, grow: 0.08, most: 1, hold: 2, easy: 0.8, near: 330 };
/** 그 건물 곁에 치는 쪽의 병사가 와 있나 */
export const escorted = (a: ArenaState, t: UnitState): boolean => [...living(a, other(t.side))].some((u) => { const k = a.info.get(u.uid)?.kind; return k !== 'hero' && k !== 'tower' && k !== 'core' && k !== 'plant' && k !== 'husk' && d2(u.pos, t.pos) < TURRET.near ** 2; });
/** 포탑이나 본진이 영웅을 칠 때 곱하는 몫 */
export const turretBite = (a: ArenaState, t: UnitState): number => (1 + Math.min(TURRET.most, TURRET.grow * a.b.time / 60)) * (kindOf(a, t) === 'tower' && !escorted(a, t) ? TURRET.bite : 1);

/** 건물은 처음 from 분 동안 단단하고, 그 뒤 1분마다 받는 피해가 up 만큼씩 늘어난다: 판이 끝없이 늘어지지 않게 */
export const SIEGE_TIME = { from: 5, up: 1.6 };
export const siegeTime = (t: number): number => 1 + SIEGE_TIME.up * Math.max(0, t / 60 - SIEGE_TIME.from);

/** 균열 범람: 이때부터 양쪽의 맨 앞 건물이 같은 빠르기로 타들어 간다. 건물을 더 남긴 쪽이 이긴다. 건물 하나가 sec 초에 다 타므로, 아무것도 무너지지 않은 외길도 넘친 뒤 200초면 끝난다 */
export const FLOOD = { at: RULES.std.flood, sec: 50 };
/** 이 판에서 균열이 넘치는 때. 전장에 더 이른 때가 적혀 있으면 그때. 관문은 관문의 때를 그대로 쓴다 */
export const floodAt = (a: ArenaState): number => Math.min(RULES[a.rule].flood, a.gate ? Infinity : MAP.flood ?? Infinity);
export function flood(a: ArenaState): void {
  const t = a.b.time, at = floodAt(a); if (a.winner || a.drill || t < at - 60) return; // 연습 판은 오래 켜 두어도 균열이 넘치지 않는다
  const s = Math.floor(t); if (s === Math.floor(t - STEP)) return;
  if (s === at - 60) { say(a, '1분 뒤 균열이 넘칩니다', null); cue(a, 'giant'); }
  if (s === at) { say(a, '균열이 넘칩니다. 양쪽의 맨 앞 건물이 타들어 갑니다', null); cue(a, 'giant'); }
  if (s < at) return;
  const front = (side: Side) => towersOf(a, side).sort((x, y) => (a.info.get(x.uid)?.tier ?? 0) - (a.info.get(y.uid)?.tier ?? 0))[0] ?? a.cores[side];
  // 두 본진이 같은 때에 다 타면 덜 남은 쪽이 먼저 무너진다
  for (const u of [front('player'), front('enemy')].sort((x, y) => x.hp / x.stats.maxHp - y.hp / y.stats.maxHp)) { hurt(a, u, u.stats.maxHp / FLOOD.sec, { hero: null, uid: null, burn: true }); emit(a.b, 'ember', u.pos, '#ff7a3a', { count: 8, speed: 90, life: 1, size: 3.4 }); emit(a.b, 'smoke', u.pos, '#2a2422', { count: 2, speed: 40, life: 1.4, size: 14 }); }
}

/* ───────────── 피해와 처치 ───────────── */

/** 귀환을 시작한다. 싸우는 중이거나 이미 본진이면 못 한다 */
export function recall(a: ArenaState, h: HeroSt): boolean {
  const u = bodyOf(a, h);
  if (!u || a.winner || h.recallAt || helpless(a, u) || inSky(a, u) || atFountain(a, h) || a.b.time - h.lastHurt < 1) return false;
  h.recallAt = a.b.time + RECALL; h.attack = false;
  if (h.me) cue(a, 'recall', u.pos, true);
  return true;
}
/** 한 영웅의 괴수의 힘과 귀환을 시간에 맞춰 챙긴다. 병과와 물건으로 나눠 주는 회복은 그 영웅의 손으로 친다 */
export function tend(a: ArenaState, h: HeroSt): void { doing(h.id, () => mindOf(a, h)); }
function mindOf(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; let off = false;
  for (const k of ['shell', 'acid', 'giant'] as const) if (h.buffs[k] && now >= h.buffs[k]) { h.buffs[k] = 0; off = true; }
  if (h.boosts.some((x) => now >= x.until)) { h.boosts = h.boosts.filter((x) => now < x.until); off = true; }
  if (off) refreshHero(a, h);
  const u = bodyOf(a, h);
  if (u && !(h.past.length && now - h.past[h.past.length - 1].at < 0.25)) { h.past.push({ at: now, x: u.pos.x, y: u.pos.y, hp: u.hp }); while (now - h.past[0].at > 4) h.past.shift(); }
  if (u) snareTick(a, h);
  if (u && h.def.cls === 'support') for (const [, v] of nearby(a, h, u, CLASS_RULE.support.r)) heal(a, v, v.stats.maxHp * CLASS_RULE.support.heal * STEP);
  if (u && h.items.includes('lifecross')) for (const [, v] of nearby(a, h, u, GIFT.mend.r)) { const i = a.info.get(v.uid)!; if (now >= (i.crossAt ?? 0)) { i.crossAt = now + 0.48; heal(a, v, v.stats.maxHp * GIFT.mend.heal * 0.5); } }
  if (u && h.items.includes('insignia') && now >= h.leadAt) { h.leadAt = now + 0.5; for (const [o] of nearby(a, h, u, GIFT.lead.r)) boost(a, o, 'insignia', 0.8, { atk: GIFT.lead.atk }); }
  if (u) steam(a, h, u);
  if (a.gate && u && h.id === 0) boonTend(a, h, u, a.info.get(u.uid)!);
  if (!h.recallAt) return;
  if (!u || helpless(a, u) || h.attack || Math.hypot(h.move.x, h.move.y) > 0.08) { h.recallAt = 0; return; }
  if (rand(a.b) < 0.25) emit(a.b, 'ember', u.pos, h.def.color, { count: 2, speed: 40, life: 0.7, size: 2.4 });
  if (now < h.recallAt) return;
  h.recallAt = 0; noteHome(a, h); if (h.me) cue(a, 'recallDone', undefined, true);
  emit(a.b, 'ring', u.pos, h.def.color, { life: 0.7, size: 70 });
  u.pos = berth(h.side, h.id % 3);
  emit(a.b, 'ring', u.pos, h.def.color, { life: 0.8, size: 70 });
}

export interface HitFrom { hero: number | null; uid: number | null; basic?: boolean; pos?: Vec2; /** 되돌린 피해 (다시 되돌아오지 않는다) */ echo?: true; /** 끓는 보일러의 김: 포탑이 이것으로 나를 노리지 않는다 */ steam?: true; /** 천칭이 쏟은 피해 (오른쪽 접시에 다시 쌓이지 않는다) */ poured?: true; /** 균열 범람에 타는 피해: 줄거나 늘지 않는다 */ burn?: true; /** 판결과 되돌아온 시간: 방어력을 무시한다 */ pure?: true; /** 화상에 타는 피해 */ sear?: true; /** 평타에 딸려 나간 타격 (diary.ts) */ extra?: true; /** 멈춘 시간에 쌓였다가 터지는 피해. 맞힌 횟수는 쌓일 때 이미 셌다 (diary.ts) */ held?: 'swing' | 'art'; /** 이어진 꿈으로 나눠 입은 피해: 잠을 깨우지 않는다 (vigil.ts) */ dream?: true }

/** 미로, 틈새 걸음: 때가 되었으면 피해 하나를 흘린다 */
function slips(a: ArenaState, who: HeroSt, t: UnitState): boolean {
  const b = a.b; if (who.def.key !== 'miro' || b.time < who.slipAt) return false;
  who.slipAt = b.time + SLIP; pop(a, t.pos, '피해 흘려냄', 'heal'); emit(b, 'ring', t.pos, who.def.color, { life: 0.35, size: 50 }); return true;
}
export function hurt(a: ArenaState, t: UnitState, raw: number, from: HitFrom): number {
  const b = a.b, i = a.info.get(t.uid);
  if (t.hp <= 0 || !i || a.winner || guarded(a, t)) return 0;
  if (i.wall !== undefined) return wallHit(a, t, i, from); // 결투장의 기둥은 대수로 센다
  if (i.peg !== undefined) return pegHit(a, t, i, from); // 타래의 말뚝도 대수로 센다
  const src = from.hero !== null ? a.heroes[from.hero] : null;
  const who = i.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null;
  if (who && src && !from.echo && !from.held && slips(a, who, t)) return 0;
  if (who && evades(a, who, t, from)) { pop(a, t.pos, '빗나감', 'heal'); return 0; } // 위상 회피
  const doom = !!a.gate && !!who && boonEnds(a, src, t, from); // 숨통 끊기: 처형
  if (doom) { raw = t.stats.maxHp * 9; from = { ...from, pure: true }; pop(a, t.pos, '끝', 'deal', true); }
  let dmg = from.burn || from.pure ? raw : raw * (100 / (100 + i.armor * (b.time < (i.acidUntil ?? 0) ? 1 - ACID.armor : 1) * cracked(a, i) * (1 - (src?.gear.pen ?? 0))));
  if (who) {
    if (b.time < who.wardUntil) dmg *= 0.6;
    if (who.me && !who.ai && (src || from.uid !== null)) dmg *= from.uid !== null && solidKind(a.info.get(from.uid)?.kind) ? (a.level === 'easy' ? TURRET.easy : 1) : levelOf(a).dmg; // 포탑과 본진은 난이도로 봐주지 않는다
    if (src && from.basic && src.items.includes('starblade') && t.hp < t.stats.maxHp * 0.4) dmg *= 1.25;
    if (src && !from.basic && !from.echo && who.items.includes('etherveil')) dmg *= 1 - GIFT.veil;
    if (shelled(who)) dmg *= 1 - MUTATE.taken; // 대변이의 고치
    if (b.time < who.spinUntil) dmg *= 0.75;
    if (b.time < who.brandUntil) dmg *= 0.8;
    if (who.def.key === 'ruen' && b.time - who.movedAt >= STILL.sec) dmg *= 1 - STILL.taken; // 서두르지 않는 걸음
    if (from.uid !== null && a.info.get(from.uid)?.sentry) dmg *= SENTRY.hero;
    if (!from.burn) dmg *= coverMul(a, who, t); // 철벽 진형과 방벽
    if (!from.burn) dmg *= tideMul(a, who, t); // 서리 숨결과 얼음 성소, 고물상 장부
    if (!from.burn) dmg *= orbitMul(a, who, t); // 함선 보급
    if (!from.burn && behind(a, who, t)) dmg *= 1 - BEHIND.taken; // 내 뒤로
    dmg *= 1 - Math.min(0.6, plus(who, 'taken') + wovenOf(a, who, t) + towCut(a, t) + rockCut(a, t) + lineCut(a, who) + (guardOf(a, who, t) ? CLASS_RULE.bulwark.taken : 0) + (who.def.cls === 'bulwark' ? CLASS_RULE.bulwark.self : 0));
  }
  if (a.gate && !from.burn) dmg *= boonMul(a, src, who) * (src?.edge?.dmg ?? 1);
  if (src && who && !from.burn && !from.pure && !from.echo) dmg *= duelMul(src);
  if (src && isTroop(i.kind) && !from.burn && !from.dream) dmg *= troopCut(i, !!from.basic);
  if (!who && a.rows.length) dmg *= 1 - menCut(a, t); // 도르의 줄에 선 병사
  if (i.stake) dmg *= stakeMul(a, i, t.side === 'player' ? 'enemy' : 'player'); // 판돈이 걸린 적
  if (!src && from.uid !== null) dmg *= rankHit(a, from.uid); if (!who && i.rank && !from.burn) dmg *= rankCut(a, i); // 하겐이 승진시킨 병사
  if (i.sentry && !from.burn) dmg *= 1 - SENTRY.taken; // 야전 축성
  if (!from.burn && hummed(a, i)) dmg *= 1 - HIVE.taken; // 군체 의식
  if (!from.burn && scanned(a, t)) dmg *= 1 + ANALYSIS.taken; // 표적 분석
  if (!from.burn && i.noteUntil && noted(a, t)) dmg *= 1 + NOTE.more; // 받는 이 표시
  if (src) dmg *= huntMul(src, i) * crossMul(a, src, i) * boltMul(a, src, i) * (from.burn ? 1 : knownMul(a, src, who, t)); // 사냥꾼의 눈, 넘은 자, 벼락 기록, 익힌 적
  if (!from.burn && a.bounds.length) dmg *= wallMul(a, t, from); // 결투장의 벽 너머
  if (!from.burn && weighed(a, t)) dmg *= 1 + WEIGHT.taken; // 남은 무게
  if (!from.burn && ripe(a, t)) dmg *= 1 + BLIGHT.taken; // 가득 찬 잠식
  if (src) dmg *= aimed(a, src, t, from); // 집중
  if (src && who && !from.burn && !from.echo) dmg *= writMul(a, src, t); // 선고
  if (src?.def.key === 'grida' && b.time < t.slowUntil && t.slowFactor < 1) dmg *= 1.08; // 얼음 깨기
  if (src?.def.key === 'kshir' && t.blood && b.time < t.blood.until) dmg *= 1.25;
  if (src?.def.key === 'oyeon' && (feared(a, t) || cowed(a, t))) dmg *= 1 + GRIEF; // 종지기의 곡
  if (!from.burn && !from.held && chained(a, i)) dmg *= 1 + GIFT.chain.more; // 사슬 추: 다른 「더 입는다」와는 곱한다
  if (!from.burn && doomed(a, t)) dmg *= 1 + PEAL.doom; // 백 번의 종소리
  if (!from.burn && bared(a, t)) dmg *= 1 + LEVELER.taken; // 공평한 판
  if (!from.burn && i.kind !== 'tower' && i.kind !== 'core' && i.kind !== 'plant' && pollenOn(a, t)) dmg *= 1 + SEASON.taken; // 꽃가루 폭풍
  if (!from.burn && (i.kind === 'tower' || i.kind === 'core')) {
    // 병사 없이 혼자 건물을 치면 거의 안 들어간다 (몰래 부수기 막기)
    const alone = !escorted(a, t), bare = alone && i.kind === 'tower'; if (alone) dmg *= bare ? TURRET.alone : 0.3;
    if (from.hero === null) dmg *= 1.7 * (from.uid !== null && isRisen(a.info.get(from.uid)) ? RISE.raze : 1); // 병사는 건물을 잘 부순다. 일어선 거수는 더
    if (src?.def.key === 'ironclad') dmg *= 1 + SIEGE.doctrine; // 공성 교리
    dmg *= (bare ? 1 : siegeTime(b.time)) * RULES[a.rule].raze;
    if (a.mirrors) dmg *= shoneMul(a, t); // 거울탑 둘의 빛이 비친 포탑
    if (!from.basic && src) dmg *= 0.35; // 스킬은 건물에 약하다
  }
  // 멈춘 시간 속의 적: 피해가 쌓이기만 한다
  if (i.still && b.time < i.still.until && !from.burn) { bank(a, i, i.still.bank, dmg, from); t.hitFlash = 0.12; return 0; }
  if (who) dmg = soak(a, t, dmg); // 고치가 먼저 받는다
  if (who && !from.burn && !doom) dmg = stood(a, who, t, dmg, src, from); // 앞에 선 이
  if (who && !from.burn && !doom) dmg = borne(a, who, t, dmg, src, from); // 방패 그늘
  if (who && a.fronts.length) dmg = endures(a, who, t, dmg); // 모두의 앞에
  dmg = Math.min(t.hp, dmg);
  if (vowed(a, t) || who && a.hatch.length && upheld(a, t)) dmg = Math.min(dmg, Math.max(0, t.hp - 1)); // 마지막 배웅, 열하루째
  if (a.drill && (i.kind === 'core' || (who?.me && a.drill.tough))) dmg = Math.min(dmg, Math.max(0, t.hp - 1)); // 연습 판은 본진이 무너져 끝나지 않는다
  if (dmg >= t.hp && i.salute && stands(a, t)) return 0; // 전원 차렷
  if (a.gate && who && dmg >= t.hp && boonSave(a, who, t)) return 0;
  if (who && dmg >= t.hp && !doom && secondWind(a, who, t, i, from)) dmg = Math.max(0, t.hp - 1); // 두 번째 심장: 다른 버티기가 모두 듣지 않은 뒤에
  const stage = i.kind === 'core' || i.kind === 'tower' ? baseStage(t.hp, t.stats.maxHp) : 0;
  t.hp -= dmg; if (from.hero === 0) noteHit(a, i, dmg, from);
  const judged = !!src && !!who && !from.burn && !from.echo && sentenced(a, src, t); // 선고를 내리는 그 한 번은 아직 회복하지 않는다
  const was = art(), hold = hand(); enter(src?.id === 0 ? plain(was) : 0); act(src?.id ?? null); // 맞은 뒤에 딸려 일어나는 일은 스킬의 단계를 타지 않는다
  t.hitFlash = 0.12;
  t.hurtAt = b.time;
  const byArt = !!src && !from.basic && !from.echo && dmg >= 1;
  if (byArt && b.time - (i.struck?.at ?? -9) > 0.14) {
    i.struck = { at: b.time, k: Math.min(1, 0.35 + dmg / t.stats.maxHp * 3), color: src.def.color };
    if (src.me) cue(a, who ? 'artHit' : 'artGraze', t.pos, true); else if (who?.me) cue(a, 'artHurt', undefined, true);
  }
  if (who?.me && dmg >= 1) { who.woes.push({ at: b.time, dmg, who: from.hero, art: was % 8, what: from.burn ? '균열' : from.steam ? '보일러' : from.sear ? '화상' : from.dream ? '이어진 꿈' : from.uid !== null && a.info.get(from.uid)?.sentry ? '자동 포탑' : src ? (from.basic ? '공격' : '스킬') : from.uid === null ? '균열' : unitOf(a, from.uid)?.defId === 'odr_worm' ? '굴벌레' : unitOf(a, from.uid)?.defId === 'sel_brood' ? '군체충' : a.info.get(from.uid)?.pup ? unitById.get(unitOf(a, from.uid)?.defId ?? '')?.name ?? '새끼' : FOE[a.info.get(from.uid)?.kind ?? 'melee'] ?? '병사' }); while (who.woes[0].at < b.time - 10) who.woes.shift(); }
  if (!from.burn) weigh(a, t, who, from.poured ? null : src, dmg);
  if (!from.burn && !from.echo) { kindled(a, src, who, i, from); traded(a, src, who, t); } // 베스페르의 노을, 칼릭스의 기록
  if (who) {
    doing(who.id, () => rimeBite(a, t, from));
    chipped(a, who, t, dmg); // 고철 줍기
    if (src && b.time < who.hideUntil) i.shownUntil = Math.max(i.shownUntil ?? 0, b.time + 1); // 맞으면 잠깐 들킨다
    who.lastHurt = b.time; if (src || i.kind === 'hero' && from.uid !== null) who.rushUntil = 0; who.taken += dmg; who.recallAt = 0;
    if (t.hp > 0 && t.hp < t.stats.maxHp * 0.35 && b.time >= who.wardAt && who.items.includes('bulwark')) { who.wardUntil = b.time + 4; who.wardAt = b.time + 60; emit(b, 'ring', t.pos, '#8fd0ff', { life: 0.8, size: 60 }); }
    if (src && !from.echo && dmg > 0) { const k = plus(who, 'thorns') + (who.def.key === 'cecilia' ? OWN.mirror : 0) + (a.gate ? boonThorns(a, who) : 0), s = k > 0 ? bodyOf(a, src) : null; if (s) { hurt(a, s, dmg * k, { hero: who.id, uid: t.uid, echo: true }); if (k > OWN.mirror) mirrorFx(b, t.pos, s.pos, 'reflect'); } }
    if (src && from.basic && who.items.includes('thornmail')) { const s = bodyOf(a, src); if (s) hurt(a, s, dmg * 0.2, { hero: who.id, uid: t.uid }); }
    if (src && t.hp > 0 && !from.echo) { if (src.items.includes('redoath')) i.woundUntil = b.time + GIFT.wound.sec; if (!from.basic && !from.burn && src.items.includes('frostcore')) slow(a, t, GIFT.chill.by, GIFT.chill.sec); }
    if (src) { who.hurtBy.set(src.id, b.time); if (src.uid !== null && !from.steam) a.aggro.set(src.uid, b.time); }
    if (!from.echo && (src || from.uid !== null)) who.foughtAt = b.time;
  }
  if (src) {
    src.dealt += who ? dmg : 0; if (dmg > 0) { merited(src, i, from); tracked(a, src, i); }
    if (who) {
      if (!from.sear && !from.echo) charged(a, src); // 기세: 타는 동안의 피해로는 켜지지 않는다
      if (dmg > 0) writHit(a, src, who, t, from, was);
      src.lastHit = b.time; if (a.gate) boonHit(a, src, t, from);
    }
    const sb = bodyOf(a, src);
    // 건물·식물·허물에서는 빨아들이지 못하고, 유충과 자동 포탑이 준 피해도 치지 않는다
    if (sb && i.kind !== 'tower' && i.kind !== 'core' && i.kind !== 'plant' && i.kind !== 'husk' && !(from.uid !== null && (a.info.get(from.uid)?.kind === 'larva' || a.info.get(from.uid)?.sentry))) {
      const back = (b.time < src.brandUntil ? 0.3 : 0) + src.def.lifesteal + (judged ? WRIT.heal : 0) + plus(src, 'steal') + (from.basic ? src.gear.steal : 0) + (mutated(a, src) && src.boosts.some((x) => x.id === 'frenzy') ? FRENZY.steal : 0);
      if (back > 0) doing(null, () => heal(a, sb, dmg * back * (who ? 1 : 0.6)));
    }
  }
  // 스킬로 병사를 쓸어 담을 때는 숫자를 띄우지 않는다 (한꺼번에 몰려 정작 영웅 피해가 안 보인다)
  if (src?.me && dmg >= 1 && (who || from.basic)) pop(a, t.pos, String(Math.round(dmg)), 'deal', dmg >= 90, byArt ? src.def.color : undefined, t.uid);
  else if (who?.me && dmg >= 1) pop(a, t.pos, String(Math.round(dmg)), 'take', dmg >= 90, byArt ? src!.def.color : undefined, t.uid);
  if (i.kind === 'beast' && from.uid !== null) i.rage ??= from.uid;
  if (i.kind === 'core' && t.side === 'player') a.deeds.low = Math.min(a.deeds.low, Math.max(0, t.hp) / t.stats.maxHp);
  if (i.kind === 'core') { const p = b.points[t.side === 'player' ? 'coreBlue' : 'coreRed']; p.hp = t.hp; p.hitFlash = 0.12; sound(b, 'baseHit', t.pos); }
  if (i.kind === 'core' || i.kind === 'tower') baseBreak(a, t, stage, i.kind === 'core');
  if (i.sleep) stirred(a, t, dmg, from); // 레테의 잠
  const burst = !!(src && who && i.snare && t.hp > 0) && snared(a, src, t, i, from); // 옥죄기: 터진 표식에 쓰러졌으면 그쪽에서 이미 셈했다
  if (t.hp <= 0 && !burst) fell(a, t, i, src, from);
  enter(was); act(hold);
  return dmg;
}

/** 본진·포탑이 한 단계 무너질 때 (모습은 citadel.ts 가 체력을 보고 바꾼다) */
function baseBreak(a: ArenaState, t: UnitState, from: number, core: boolean): void {
  const to = baseStage(t.hp, t.stats.maxHp);
  if (to <= from || to > 3) return;
  if (!core) { explosionFx(a.b, { x: t.pos.x, y: t.pos.y + 14 }, 60, '#ffb35a'); return; } // 포탑은 자주 무너지니 알림 글 없이
  say(a, `${BASE_NAME[t.side]} ${['외벽이 무너졌습니다', '탑이 꺾였습니다', '핵이 드러났습니다'][to - 1]}`, other(t.side));
  explosionFx(a.b, { x: t.pos.x + (to - 2) * 40, y: t.pos.y + 30 }, 120, '#ffb35a');
  a.b.shake = Math.max(a.b.shake, 0.5 + to * 0.15);
}

/** 한 편의 처치 합 */
export const killsOf = (a: ArenaState, side: Side): number => a.heroes.reduce((n, h) => n + (h.side === side ? h.kills : 0), 0);
function fell(a: ArenaState, t: UnitState, i: UnitInfo, src: HeroSt | null, from: HitFrom): void {
  relicFell(a, t, i);
  tideFell(a, t, i); if (i.rank) rollCall(a, t, i); if (i.stake && staked(a, t)) wonStake(a, t, i);
  const b = a.b, foes = a.heroes.filter((h) => h.side !== t.side);
  deathFx(b, t.pos, t.radius, i.kind === 'hero' && i.hero !== null ? a.heroes[i.hero].def.color : '#c9c2b2', unitById.get(t.defId));
  // 부른 벌레와 망령, 식물과 허물은 기계처럼 하얗게 터지지 않는다: 막 넣은 번쩍임 한 점만 거둔다 (난수는 그대로 쓴다)
  if (i.kind === 'larva' || i.kind === 'wraith' || i.kind === 'husk' || i.kind === 'plant' && !i.sentry) { const P = b.particles; for (let k = P.length - 1; k >= 0; k--) if (P[k].kind === 'flash') { P.splice(k, 1); break; } }
  if (i.kind === 'husk') { huskBroke(a, t, i); return; }
  if (i.kind === 'wraith' || i.kind === 'plant' || i.kind === 'decor' || i.kind === 'larva' || i.thrall) return; // 빼앗긴 병사는 빼앗길 때 이미 셈했다
  if (i.kind === 'beast') { temper(a, src, 2, t.pos); slain(a, t, i, src); return; }
  if (i.kind === 'melee' || i.kind === 'ranged' || i.kind === 'siege') {
    a.fallen.push({ pos: { ...t.pos }, at: b.time }); feed(a, t.side, t.pos, FLESH.troop); siegeFell(a, t, i, src);
    const near = foes.filter((h) => { const u = bodyOf(a, h); return u && d2(u.pos, t.pos) < XP_RANGE * XP_RANGE; });
    // 여럿이 나누면 한 사람 몫은 줄지만 합은 조금 는다
    const share = near.length ? i.xp * (1 + 0.25 * (near.length - 1)) / near.length : 0;
    for (const h of near) give(a, h, share, src === h ? i.gold : i.gold * 0.35, src === h ? WAY.troop : WAY.near);
    if (src && src.side !== t.side) { temper(a, src, 1, t.pos); src.cs++; if (src.me && i.gold > 0) { pop(a, t.pos, `+${Math.round(i.gold * RULES[a.rule].gold)}`, 'gold'); cue(a, 'gold', undefined, true); } }
    return;
  }
  if (i.kind === 'tower') {
    explosionFx(b, t.pos, 130, '#ffb35a');
    for (const h of foes) give(a, h, 60, 130, WAY.tower);
    say(a, `${t.side === 'enemy' ? '적' : '아군'} ${towerName(i.tier ?? 0, i.road)}이 무너졌습니다`, other(t.side));
    sound(b, t.side === 'enemy' ? 'captureWin' : 'captureLose');
    return;
  }
  if (i.kind === 'core') {
    a.winner = other(t.side); if (a.winner === 'player' && a.deeds.low < 0.3) a.deeds.got.add('brink');
    b.outcome = a.winner === 'player' ? 'victory' : 'defeat';
    explosionFx(b, t.pos, 240, '#ffb35a');
    return;
  }
  const v = i.hero !== null ? a.heroes[i.hero] : null;
  if (!v) return;
  v.deaths++; v.uid = null; feed(a, v.side, t.pos, FLESH.hero);
  v.respawnFor = respawnSec(v.level, b.time) * RULES[a.rule].back;
  v.respawnAt = b.time + v.respawnFor;
  v.recallAt = v.wardUntil = 0; v.buffs = { shell: 0, acid: 0, giant: 0 };
  v.spinUntil = v.brandUntil = v.beamUntil = v.skyUntil = v.holdUntil = v.hideUntil = 0; v.boosts = []; v.past = []; v.nova = false; v.shade = false; v.marchUntil = v.mendUntil = v.siegeUntil = 0; v.fold = null; clearLinks(v); clearDread(v); clearElements(v); clearOutpost(a, v); clearHatch(a, v); clearRelic(a, v);
  clearTide(a, v);
  clearOrbit(a, v);
  clearRove(a, v); clearTrek(a, v); clearVigil(a, v); clearMuster(a, v); clearErrand(a, v); clearFate(a, v); clearHunt(a, v); clearBound(a, v); clearDusk(a, v); clearTow(a, v); clearGust(a, v); clearAnnal(a, v); clearFront(a, v); clearRow(a, v); clearSurge(a, v); clearBolt(a, v);
  if (v.forge) v.forge--;
  // 막타가 병사·포탑이어도 방금 때린 적 영웅이 있으면 그 영웅의 처치로 친다
  const recent = [...v.hurtBy].filter(([, at]) => b.time - at < 8).sort((p, q) => q[1] - p[1]);
  const killer = src ?? (recent.length ? a.heroes[recent[0][0]] : null);
  v.hurtBy.clear(); noteFall(a, v, killer); writFell(a, v);
  heroFell(a, killer, recent.map(([id]) => id)); // 도하의 쇳조각
  for (const q of a.heroes) if (q.def.key === 'ion' && q.side !== v.side && (q === killer || recent.some(([id]) => id === q.id)) && q.cds[1] > 0) { q.cds[1] = 0; const s = bodyOf(a, q); if (s) emit(b, 'ring', s.pos, q.def.color, { life: 0.5, size: 60 }); } // 틈새 회수: 돌진이 돌아온다
  if (killer) chaseOn(a, v, [killer.id, ...recent.map(([id]) => id)]); // 쫓는 칼날
  if (killer) reaped(a, v.side, [killer.id, ...recent.map(([id]) => id)]); // 마무리
  if (killer) payBounty(a, v, killer.id, recent.map(([id]) => id), t.pos); // 현상금
  const worth = Math.max(100, 190 + 22 * (v.level - (killer?.level ?? v.level)));
  if (v.me) cue(a, 'myDeath', undefined, true);
  if (killer) {
    killer.kills++; temper(a, killer, 6, t.pos);
    if (t.blood && b.time < t.blood.until) for (const q of a.heroes) { const s = q.def.key === 'kshir' && q.side !== v.side ? bodyOf(a, q) : null; if (s) { doing(q.id, () => mend(a, s, s.stats.maxHp * 0.15, BLOOD)); burrow(a, q, s, 4); } }
    const first = !a.firstBlood; a.firstBlood = true;
    if (killer.me) { const D = a.deeds; D.chain = b.time - D.lastKill <= 10 ? D.chain + 1 : 1; D.lastKill = b.time; if (first) D.got.add('first'); if (D.chain >= 2) D.got.add('double'); if (D.chain >= 3) D.got.add('triple'); }
    if (!v.me) cue(a, killer.me ? (first ? 'first' : 'kill') : v.side === 'enemy' ? 'allyKill' : 'allyDown', undefined, killer.me);
    give(a, killer, 60 + 22 * v.level, worth + (first ? 80 : 0), WAY.hero);
    if (killer.me) pop(a, t.pos, `+${Math.round((worth + (first ? 80 : 0)) * RULES[a.rule].gold)}`, 'gold', true);
    for (const [id] of recent) if (id !== killer.id) { const s = a.heroes[id]; s.assists++; give(a, s, 40 + 14 * v.level, worth * 0.5 * (s.def.cls === 'support' ? 1 + CLASS_RULE.support.gold : 1), WAY.hero); }
    killer.streak = b.time - killer.streakAt < 10 ? killer.streak + 1 : 1; killer.streakAt = b.time;
    if (a.gate && (killer.id === 0 || recent.some(([id]) => id === 0)) && v.side === 'enemy') boonKill(a);
    const wiped = a.heroes.every((q) => q.side === killer.side || q.uid === null);
    call(a, { kind: 'kill', hero: killer.id, other: v.id, text: first ? '첫 처치' : wiped && killer.streak > 1 ? '전원 처치' : killer.streak > 1 ? `${killer.streak}연속 처치` : '처치' });
  } else if (!v.me) cue(a, v.side === 'enemy' ? 'allyKill' : 'allyDown');
  // 결투: 먼저 채운 편이 이기고 진 편의 본진은 스스로 무너진다
  const goal = RULES[a.rule].kills;
  if (goal && killer && !a.winner) {
    const n = killsOf(a, killer.side), c = a.cores[v.side];
    if (n >= goal) { c.hp = 0; fell(a, c, a.info.get(c.uid)!, killer, from); return; }
    if (n === goal - 3) say(a, `${killer.side === 'player' ? '우리 편' : '적'}의 승리까지 처치 셋`, killer.side);
  }
  if (!killer) say(a, `${tag(v)} 쓰러짐${from.uid !== null && a.info.get(from.uid)?.kind === 'tower' ? ' (포탑)' : ''}`, other(v.side));
}
const BLOOD = '#e0303c';
/** 땅속으로 숨는다. 때리거나 스킬을 쓰면 솟아오른다 */
export function burrow(a: ArenaState, h: HeroSt, u: UnitState, sec: number): void {
  const now = a.b.time, long = sec * vigor(); h.hideUntil = now + long; a.info.get(u.uid)!.shownUntil = 0;
  boost(a, h, 'burrow', sec, { speed: 0.25 });
  a.props = a.props.filter((p) => p.uid !== u.uid); a.props.push({ kind: 'mound', uid: u.uid, pos: { ...u.pos }, at: now, until: now + long, size: 1, seed: rand(a.b), color: h.def.color });
  emit(a.b, 'debris', u.pos, '#6e5546', { count: 14, speed: 150, life: 0.7, size: 3.5 }); emit(a.b, 'smoke', u.pos, '#5c4a3c', { count: 5, speed: 50, life: 0.9, size: 12 });
}
/** 숨어 있었으면 솟아오른다 */
export function surface(a: ArenaState, h: HeroSt, u: UnitState): boolean {
  if (h.hideUntil <= a.b.time) return false;
  h.hideUntil = 0; h.boosts = h.boosts.filter((x) => x.id !== 'burrow'); refreshHero(a, h);
  for (const p of a.props) if (p.uid === u.uid) p.until = Math.min(p.until, a.b.time + 0.5);
  emit(a.b, 'debris', u.pos, '#6e5546', { count: 20, speed: 260, life: 0.8, size: 4 }); emit(a.b, 'ring', u.pos, BLOOD, { life: 0.4, size: 80 }); sound(a.b, 'boomSmall', u.pos);
  return true;
}
/** 별 조각을 모아 벼림 단계를 올린다 (포르낙스) */
function temper(a: ArenaState, h: HeroSt | null, n: number, at: Vec2): void {
  if (h?.def.key !== 'fornax' || h.forge >= FORGE.max) return;
  h.shards += n; forgeFx(a.b, at, 'shard', 20, n);
  while (h.shards >= FORGE.need && h.forge < FORGE.max) { h.shards -= FORGE.need; h.forge++; refreshHero(a, h); const u = bodyOf(a, h); if (u) { forgeFx(a.b, u.pos, 'core', 40); emit(a.b, 'ember', u.pos, h.def.color, { count: 12, speed: 90, life: 0.8, size: 3 }); if (h.me) cue(a, 'levelUp', undefined, true); } }
  if (h.forge >= FORGE.max) h.shards = 0;
}
/** 카논: 증거를 적고, 네 장이 차면 판결을 기다리게 한다 */
export const PROOF = { full: 4, keep: 8, wait: 2.5, share: 0.1 };
export function accuse(a: ArenaState, h: HeroSt, t: UnitState, n: number): void {
  const i = a.info.get(t.uid), now = a.b.time; if (!i || (i.kind !== 'hero' && i.kind !== 'beast') || t.hp <= 0 || i.proof?.due) return;
  const p = i.proof && now - i.proof.at < PROOF.keep ? i.proof : { n: 0, at: now }; p.n = Math.min(PROOF.full, p.n + n); p.at = now; i.proof = p;
  if (p.n >= PROOF.full) { p.due = true; sentence(a, h, t); }
}
/** 멈춘 적에게 들어간 피해를 때린 이의 몫으로 쌓는다. 차례는 처음 때린 순서다 */
function bank(a: ArenaState, i: UnitInfo, l: Held[], dmg: number, from: HitFrom): void {
  if (from.hero === 0) noteHit(a, i, dmg, from, true);
  const tag = from.echo ? 0 : art(), swing = !!from.basic && !from.extra, p = l.find((p) => p.hero === from.hero && p.uid === from.uid && p.art === tag && p.swing === swing);
  if (p) p.dmg += dmg; else l.push({ hero: from.hero, uid: from.uid, art: tag, swing, dmg });
}
/** 오르: 멈췄던 시간이 풀린다. 쌓인 피해는 저마다 때린 이가 준 것으로, 때린 차례대로 들어간다. 병사와 포탑의 몫을 먼저 넣어 처치가 영웅에게 돌아가게 한다 */
function thaw(a: ArenaState): void {
  for (const u of [...a.b.units]) { const i = a.info.get(u.uid), s = i?.still; if (!i || !s || a.b.time < s.until) continue; i.still = undefined; u.stasisUntil = undefined;
    if (u.hp > 0 && s.bank.length) {
      const o = heroOf(a, u), up = a.gate?.b.up, whole = !!o && !guarded(a, u) && slips(a, o, u); // 미로는 쌓인 것을 통째로 흘린다
      if (o && !whole) for (const p of s.bank) if (p.hero !== null && a.heroes[p.hero].side !== o.side) o.hurtBy.set(p.hero, a.b.time); // 함께 쌓은 영웅은 모두 도움으로 친다
      for (const p of whole ? [] : [...s.bank.filter((q) => q.hero === null), ...s.bank.filter((q) => q.hero !== null)]) { if (a.gate?.b.up !== up) break; /* 축복으로 되살아났다 */ enter(p.art); hurt(a, u, p.dmg * 1.2, { hero: p.hero, uid: p.uid, pure: true, held: p.swing ? 'swing' : 'art' }); } enter(); emit(a.b, 'flash', u.pos, '#bffcf2', { life: 0.25, size: 70 }); emit(a.b, 'spark', u.pos, '#5fe0d0', { count: 12, speed: 220, life: 0.45, size: 2.8 }); } }
}
/** 괴수를 잡았다: 잡은 영웅이 보상을, 거수는 온 편이 */
function slain(a: ArenaState, t: UnitState, i: UnitInfo, src: HeroSt | null): void {
  const c = a.camps[i.camp ?? 0], kind = CAMPS[i.camp ?? 0].kind, B = BEASTS[kind];
  if (--c.left <= 0) { c.at = a.b.time + (a.gate && kind === 'giant' ? GIANT.again : B.again); campFell(a, i.camp ?? 0); }
  if (!src) return;
  const team = a.heroes.filter((h) => h.side === src.side);
  if (kind === 'giant' && src.side === 'player') { if (src.me) a.deeds.got.add('giant'); if (a.order?.kind === 'giant' && a.order.who.length && a.b.time < a.order.until + 5) a.deeds.got.add('called'); }
  if (kind === 'giant') bury(a, t, src.side);
  if (kind === 'giant' && a.gate) gateGiant(a, src.side);
  if (kind === 'giant') { for (const h of team) give(a, h, i.xp, i.gold, WAY.beast); say(a, `${src.side === 'player' ? '우리 편이' : '적이'} ${josa(B.name, '을/를')} 쓰러뜨렸습니다. ${B.lasts}초 동안 ${src.side === 'player' ? B.buff : B.buff.replace('우리 편', '적')}`, src.side); cue(a, src.side === 'player' ? 'giantWin' : 'giantLose'); explosionFx(a.b, t.pos, 140, '#c79bff'); }
  else {
    give(a, src, i.xp, i.gold, WAY.beast);
    // 곁에서 거든 우리 편도 경험치를 조금 얻는다
    for (const h of team) { const u = h !== src && bodyOf(a, h); if (u && d2(u.pos, t.pos) < 400 ** 2) give(a, h, i.xp * 0.4, 0); }
  }
  if (src.me) pop(a, t.pos, `+${i.gold}`, 'gold', kind === 'giant');
  if (c.left > 0) return;
  if (kind !== 'giant' && src.me) say(a, `${josa(B.name, '을/를')} 잡았습니다. ${B.lasts}초 동안 ${B.buff}`, src.side);
  for (const h of kind === 'giant' ? team : [src]) if (h.uid !== null) { h.buffs[kind] = a.b.time + B.lasts; refreshHero(a, h); }
}
export const tag = (h: HeroSt): string => (h.me ? `${h.def.name}(나)` : h.side === 'player' ? h.def.name : `적 ${h.def.name}`);

export function slow(a: ArenaState, u: UnitState, by: number, sec: number): void {
  const k = kindOf(a, u);
  if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk') return;
  if (by > 0) chain(a, u);
  const f = 1 - by * (heroOf(a, u)?.items.includes('marchgear') ? 1 - GIFT.steady : 1);
  if (a.b.time < u.slowUntil && u.slowFactor < f) return; // 더 센 묶임은 덮어쓰지 않는다
  u.slowFactor = f; u.slowUntil = a.b.time + sec * vigor();
}

export function stun(a: ArenaState, u: UnitState, base: number): void {
  const k = kindOf(a, u);
  if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || guarded(a, u)) return;
  chain(a, u);
  const sec = base * vigor() * (isRisen(a.info.get(u.uid)) ? RISE.stun : 1);
  if (stunned(a, u) && u.slowUntil > a.b.time + sec) return;
  u.slowFactor = 0; u.slowUntil = a.b.time + sec;
}

export function blast(a: ArenaState, side: Side, pos: Vec2, r: number, dmg: number, from: HitFrom, each?: (u: UnitState) => void, scale?: (u: UnitState) => number): number {
  let n = 0;
  for (const u of [...preyOf(a, side)]) {
    if (d2(u.pos, pos) > (r + u.radius) ** 2) continue;
    hurt(a, u, scale ? dmg * scale(u) : dmg, from); n++;
    if (u.hp > 0) each?.(u);
  }
  return n;
}

/* ───────────── 평타 ───────────── */

export const reach = (u: UnitState, t: UnitState): number => u.stats.attackRange + t.radius + u.radius;
/** 우리 본진·포탑과 쉼터의 놓인 것: 자리와, 영웅이 다가설 수 있는 거리 */
export const ourRounds = (a: ArenaState, u: UnitState): Array<{ x: number; y: number; r: number }> => [...[a.cores.player, ...a.b.units.filter((t) => t.side === 'player' && kindOf(a, t) === 'tower')].filter((t) => t.hp > 0).map((t) => ({ x: t.pos.x, y: t.pos.y, r: t.radius })), ...HAVEN_BLOCKS.map((t) => ({ x: t.pos.x, y: t.pos.y, r: t.radius }))].map((o) => ({ ...o, r: o.r + u.radius + 4 }));
export const inReach = (u: UnitState, t: UnitState): boolean => d2(u.pos, t.pos) <= reach(u, t) ** 2;

const SHOT: Record<string, SoundKind> = {
  bullet: 'shotLight', tracer: 'shotLight', shell: 'shotHeavy', grenade: 'shotHeavy', rail: 'shotRail', beam: 'shotBeam', missile: 'shotMissile',
};

/** 병사의 탄 빠르기: 모습은 편마다 달라도 탄은 똑같이 난다 (원작 수치대로면 적 병사의 탄이 거의 두 배 빨리 닿는다) */
export const TROOP_SHOT = 700;
export const isTroop = (k: Kind): boolean => k === 'melee' || k === 'ranged' || k === 'siege';
/** 휘두르거나 쏜다. 쏠 수 없으면 false */
export function strike(a: ArenaState, u: UnitState, t: UnitState): boolean {
  const def = unitById.get(u.defId), b = a.b, i = a.info.get(u.uid);
  if (!def || !i || u.cooldown > 0 || helpless(a, u) || inSky(a, u) || away(a, u) || guarded(a, t) || (i.kind !== 'beast' && !seen(a, u.side, t)) || !inReach(u, t)) return false;
  const dir = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x);
  u.facing = u.turretAngle = dir;
  u.cooldown = u.stats.attackCooldown;
  u.recoil = 1; u.targetUid = t.uid; if (i.kind === 'hero') noteSwing(a, a.heroes[i.hero!]);
  i.shownUntil = b.time + 1.5;
  let dmg = u.stats.attackDamage;
  const me = i.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null;
  if (me?.items.includes('repeater') && ++me.volley % 4 === 0) dmg += 70;
  if (me && b.time < me.sparkUntil) { dmg += GIFT.spark.dmg + GIFT.spark.up * me.level; me.sparkUntil = 0; emit(b, 'flash', t.pos, '#8fd0ff', { life: 0.2, size: 50 }); }
  if (me) { me.foughtAt = b.time; dmg *= farShot(a, me, u, t); }
  if (me?.items.includes('siegeshell') && solidKind(kindOf(a, t))) dmg *= 1 + GIFT.siege;
  // 테레스: 같은 상대를 이어 맞힐수록 깊이 박힌다 (한 번에 8%, 40% 까지)
  if (me?.def.key === 'teres') { me.combo = me.comboUid === t.uid ? Math.min(5, me.combo + 1) : 0; me.comboUid = t.uid; dmg *= 1 + 0.08 * me.combo; }
  if (me?.def.key === 'skadi' && (b.time < t.slowUntil && t.slowFactor < 1 || stunned(a, t))) dmg *= 1.15; // 파쇄
  if (me?.def.key === 'tonica' && ++me.combo % 4 === 0) dmg *= 1.45; // 강박
  if (me?.def.key === 'nox' && inDarkOf(a, me.side, t.pos)) dmg *= 1 + DARK.basic; // 그늘 사냥
  if (me?.def.key === 'lennox' && b.time < me.spareUntil) { dmg *= 1 + OWN.spare.dmg; me.spareUntil = 0; } // 잔여 출력
  if (me?.def.key === 'valkyrie07' && d2(u.pos, t.pos) > (u.stats.attackRange * OWN.manual.far) ** 2) dmg *= 1 + OWN.manual.dmg; // 교범 사격
  if (me) dmg *= surge(me, t); // 물장구 박자
  if (me && a.musters.length) dmg *= pierced(a, me, u, t); // 장막 너머로 쏜 평타
  if (me) dmg *= sunlit(a, me, t) * poised(a, me); // 볕에 든 적
  if (me) dmg *= starred(a, me, u, t); // 별자리 안의 적, 넘은 뒤의 첫 평타
  if (me && airReady(a, me)) { dmg *= 1 + AIR.hit; me.airAt = b.time; emit(b, 'flash', t.pos, me.def.color, { life: 0.15, size: 44 }); } // 제공권
  if (me && surface(a, me, u)) dmg *= 2; // 매복에서 솟구친 첫 평타
  if (me && a.gate) boonStrike(a, me, u, t, dmg);
  if (solidKind(i.kind)) {
    // 포탑·본진: 같은 상대를 이어 때릴수록 아프다
    i.ramp = i.rampUid === t.uid ? Math.min(4, (i.ramp ?? 0) + 1) : 0; i.rampUid = t.uid;
    const k = kindOf(a, t);
    if (k === 'hero') dmg *= (1 + (i.kind === 'core' ? 0.25 : 0.35) * i.ramp) * turretBite(a, u);
  }
  if (me && marching(a, me)) a.swings.push({ at: b.time + 0.2 + MARCH.late, uid: u.uid, target: t.uid, dmg: dmg * MARCH.twin, twin: true });
  if (me?.def.key === 'janu' && !shooting(a, me) || def.projectile.cleave || def.projectile.speed <= 0 && def.projectile.style !== 'beam') {
    u.swingAt = b.time;
    attackSound(b, def, 'slash', u.pos, true);
    a.swings.push({ at: b.time + (i.pup?.kind === 'matron' || i.raised ? 0.45 : 0.2), uid: u.uid, target: t.uid, dmg });
    return true;
  }
  u.muzzleFlash = 0.06;
  const barrel = u.radius + 4, from = { x: u.pos.x + Math.cos(dir) * barrel, y: u.pos.y + Math.sin(dir) * barrel };
  const p: ProjectileState = {
    id: b.nextId++, ownerUid: u.uid, side: u.side, from, pos: { ...from }, target: { ...t.pos }, targetUid: t.uid, targetPointId: null,
    damage: dmg, siegeMultiplier: 1, def: { ...def.projectile, speed: isTroop(i.kind) ? TROOP_SHOT : Math.max(560, def.projectile.speed) }, progress: def.projectile.style === 'beam' ? 1 : 0, trail: [], impacted: false, fade: 0,
  };
  if (solidKind(i.kind)) {
    // 건물은 꼭대기의 해에서 불덩이를 떨어뜨린다 (높이·크기는 citadel.ts 모형에 맞춘다)
    const core = i.kind === 'core', blue = u.side === 'player';
    p.from = { ...u.pos }; p.pos = { ...u.pos };
    p.def = { ...p.def, style: 'shell', arc: false, speed: core ? 620 : 760, color: blue ? '#ffd36b' : '#ff6a3a', orb: core ? 2.4 : 1.1, fromY: core ? (blue ? 14.6 : 8.6) : 8.8, splashRadius: core ? i.splash : 0 };
    b.projectiles.push(p); cue(a, core ? 'coreShot' : 'towerShot', u.pos);
    return true;
  }
  b.projectiles.push(p); if (me) pairUp(a, me, t, dmg); // 흩어진 몸
  attackSound(b, def, SHOT[def.projectile.style] ?? 'shotLight', from, false, def.projectile.style);
  return true;
}

export function updateSwings(a: ArenaState): void {
  const b = a.b;
  a.swings = a.swings.filter((w) => {
    if (b.time < w.at) return true;
    const u = unitOf(a, w.uid), t = unitOf(a, w.target);
    if (!u) return false; act(a.info.get(u.uid)?.hero ?? null);
    const def = unitById.get(u.defId), i = a.info.get(u.uid), pj = def?.projectile;
    if (!def || !i || !pj) return false;
    const src: HitFrom = { hero: i.hero, uid: u.uid, basic: true };
    if (w.twin) { if (t && !guarded(a, t)) { again(a, a.heroes[i.hero!], 3); hurt(a, t, w.dmg, { ...src, extra: true }); enter(); emit(b, 'spark', t.pos, '#ff6ad5', { count: 6, speed: 150, life: 0.3, size: 2.4 }); emit(b, 'flash', t.pos, '#ff6ad5', { life: 0.12, size: 34 }); } return false; }
    if (i.pup?.kind === 'matron') { slam(a, u, w.dmg); return false; } // 모체의 낫은 앞을 통째로 찍는다
    if (i.raised?.kind === 'giant') { stomp(a, u, w.dmg); return false; } // 고철 거인의 쇠망치
    const tip = { x: u.pos.x + Math.cos(u.facing) * u.stats.attackRange * 0.8, y: u.pos.y + Math.sin(u.facing) * u.stats.attackRange * 0.8 };
    // 벨로의 평타는 앞쪽 반원을 휩쓴다: 노린 적은 온전히, 곁의 적은 절반
    if (i.kind === 'hero') {
      for (const e of [...preyOf(a, u.side)]) {
        if (e === t) continue;
        const da = Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x) - u.facing;
        if (d2(e.pos, u.pos) < (u.stats.attackRange + 24 + e.radius) ** 2 && Math.cos(da) > 0.3) { hurt(a, e, w.dmg * 0.5, src); if (i.hero !== null && e.hp > 0 && !missed(a, e, u.uid)) basicHit(a, a.heroes[i.hero], e); }
      }
    }
    if (t && d2(t.pos, u.pos) < (reach(u, t) + 40) ** 2) {
      hurt(a, t, w.dmg, src); if (missed(a, t, u.uid)) return false;
      if (i.kind === 'hero' && i.hero !== null) { sparked(a, a.heroes[i.hero], t); surged(a, a.heroes[i.hero], t); } // 가득 찬 정전기와 기세
      if (i.kind === 'hero' && i.hero !== null && t.hp > 0) basicHit(a, a.heroes[i.hero], t);
      if (i.hero !== null && a.heroes[i.hero].def.key === 'halvar' && t.hp > 0) slow(a, t, 0.2, 1); // 케일의 창에 찔리면 느려진다
      if (i.hero !== null && a.heroes[i.hero].def.key === 'zarkan' && ++a.heroes[i.hero].combo % 4 === 0 && t.hp > 0) { stun(a, t, 0.45); cue(a, 'uppercut', t.pos, a.heroes[i.hero].me); emit(b, 'ring', t.pos, '#ff4d5e', { life: 0.35, size: 50 }); } // 자르칸의 네 번째 주먹은 올려친다
      hitSound(b, def, pj.style, unitById.get(t.defId) ?? 'metal', t.pos, w.dmg); heavyMark(b, u, t, u.pos, w.dmg);
      emit(b, 'spark', t.pos, pj.color ?? '#ffb347', { count: 5, speed: 130, life: 0.25, size: 2.2 });
    } else emit(b, 'spark', tip, pj.color ?? '#ffb347', { count: 3, speed: 90, life: 0.2, size: 2 });
    return false;
  });
  act();
}

/** 평타가 발을 늦추는 영웅: 우르샤는 늘, 스카디는 대사냥 동안 */
function chill(a: ArenaState, i: UnitInfo | undefined, t: UnitState): void {
  const h = i?.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null; if (!h || t.hp <= 0) return;
  if (h.def.key === 'canon') accuse(a, h, t, 1); basicHit(a, h, t); tainted(a, h, t);
  splashed(a, h, t);
  if (h.def.key === 'ursha') slow(a, t, 0.15, 1);
  else if (h.def.key === 'skadi' && h.boosts.some((x) => x.id === 'hunt')) slow(a, t, 0.25, 1);
}

export function updateShots(a: ArenaState, dt: number): void {
  const b = a.b, keep: ProjectileState[] = [];
  for (const p of b.projectiles) {
    if (p.impacted) { p.fade -= dt; if (p.fade > 0) keep.push(p); continue; }
    const t = unitOf(a, p.targetUid);
    if (t) p.target = { ...t.pos }; // 평타는 따라간다 (걸어서 피하는 것은 스킬만)
    const left = Math.max(1, dist(p.pos, p.target)), go = p.def.speed * dt;
    p.trail.push({ ...p.pos }); if (p.trail.length > (p.def.trailLength ?? 8)) p.trail.shift();
    const step = p.progress < 1 && go < left ? { x: p.pos.x + (p.target.x - p.pos.x) * go / left, y: p.pos.y + (p.target.y - p.pos.y) * go / left } : p.target;
    if (rampStops(a, p, step)) { if (p.def.style === 'beam' || p.def.style === 'rail') { p.fade = 0.14; keep.push(p); } continue; } // 얼음 성채에 막힌 탄
    if (shotStopped(a, p, step) || wallStops(a, p, step)) { if (p.def.style === 'beam' || p.def.style === 'rail') { p.fade = 0.14; keep.push(p); } continue; } // 방벽과 격벽에 막힌 탄
    if (p.progress < 1 && go < left) {
      p.pos.x += (p.target.x - p.pos.x) * go / left; p.pos.y += (p.target.y - p.pos.y) * go / left;
      const total = dist(p.from, p.pos) + (left - go);
      p.progress = Math.min(0.999, dist(p.from, p.pos) / Math.max(1, total));
      keep.push(p); continue;
    }
    p.pos = { ...p.target }; p.progress = 1; p.impacted = true; act(a.info.get(p.ownerUid)?.hero ?? null);
    const i = a.info.get(p.ownerUid), src: HitFrom = { hero: i?.hero ?? null, uid: p.ownerUid, basic: true, extra: (p as Shot).extra };
    const splash = i?.splash ?? 0;
    if (t) { hurt(a, t, p.damage, src); if (missed(a, t, p.ownerUid)) { if (p.def.style === 'beam' || p.def.style === 'rail') { p.fade = 0.14; keep.push(p); } continue; } chill(a, i, t); hitSound(b, undefined, p.def.style, unitById.get(t.defId) ?? 'metal', t.pos, p.damage); }
    if (t && i?.kind === 'hero' && i.hero !== null) { rung(a, a.heroes[i.hero], t, p.damage); sparked(a, a.heroes[i.hero], t); rodCharge(a, a.heroes[i.hero], t); } // 궤도 관측과 메아리, 가득 찬 정전기, 피뢰침에 모이는 번개
    if (splash > 0) for (const e of [...preyOf(a, p.side)]) if (e !== t && d2(e.pos, p.pos) < (splash + e.radius) ** 2) hurt(a, e, p.damage * 0.5, src);
    hitFx(b, p.pos, p.def.color ?? '#ffe0a0', splash > 0);
    if (p.def.style === 'beam' || p.def.style === 'rail') { p.fade = 0.14; keep.push(p); }
  }
  act();
  b.projectiles = keep;
}

/* ───────────── 스킬 ───────────── */

export function startFx(a: ArenaState, h: HeroSt, u: UnitState, effect: Effect, pos: Vec2, dir: number, skill: string, more: Partial<FxInfo> & { follow?: boolean; ult?: boolean }): ActiveEffectState {
  const e: ActiveEffectState = {
    id: a.b.nextId++, effect, side: h.side, pos: { ...pos }, dir, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false, sourceSkillId: skill,
    ...(more.follow ? { fromUid: u.uid } : {}), ...(more.ult ? { ult: true as const, owner: 'player' as const } : {}),
  };
  a.b.effects.push(e);
  a.fx.set(e.id, { art: art(), hero: h.id, uid: u.uid, dmg: more.dmg ?? 0, slow: more.slow, slowFor: more.slowFor, stun: more.stun, show: more.show, push: more.push, pull: more.pull, mend: more.mend, proof: more.proof, share: more.share, root: more.root, fear: more.fear, core: more.core, land: more.land, hit: new Set(), next: 0 });
  return e;
}

/** 바위에 막히지 않는 곳까지만 뛴다 */
export function leap(a: ArenaState, u: UnitState, to: Vec2): Vec2 {
  const nav = navOf(ARENA_MISSION), from = { ...u.pos };
  let at = { ...from }; slipTow(a, u.uid); // 뛰면 타래의 줄이 끊긴다
  for (let k = 20; k >= 1; k--) {
    const p = { x: from.x + (to.x - from.x) * k / 20, y: from.y + (to.y - from.y) * k / 20 };
    if (p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p))) { at = p; break; }
  }
  u.pos = at; u.leapFrom = from; u.leapAt = a.b.time;
  sound(a.b, 'thrust', from);
  emit(a.b, 'smoke', from, '#9fb4c0', { count: 6, speed: 60, life: 0.8, size: u.radius, drag: 1.5 });
  return at;
}

export function canCast(a: ArenaState, h: HeroSt, i: number): boolean {
  const u = bodyOf(a, h);
  return !!u && !a.winner && skillOpen(h, i) && h.cds[i] <= 0 && !helpless(a, u) && !taunted(a, u) && !raying(h) && !locked(a, h) && !shelled(h) && !inSky(a, u) && !away(a, u) && !(h.def.skills[i].use === 'dash' && rooted(a, u)) && !(h.def.skills[i].id === 'awardmedal' && !h.muster.medals) && fateReady(a, h, h.def.skills[i].id) && !frontNo(a, h, h.def.skills[i]) && !rowNo(a, u, h.def.skills[i]) && !boltNo(a, h, h.def.skills[i]);
}

/** 스킬을 쓴다. at 은 노린 땅 (self 는 무시) */
/** 자동 조준: 가장 많이 맞는 자리나 방향을 고른다. 닿는 영웅이 있으면 병사가 아무리 많아도 영웅이 맞는 자리부터. 닿는 적이 없으면 가까운 적 쪽으로, 아무도 없으면 보는 쪽 */
/** 스킬을 쓴 뒤 기다리는 시간 (아이템과 판의 규칙까지) */
export const cdOf = (a: ArenaState, h: HeroSt, i: number): number => h.def.skills[i].cd * cdMul(h, i) * (1 - h.gear.haste) * RULES[a.rule][i === 3 ? 'ult' : 'cd'];
/** 우리 편이 안에 서야 듣는 자리와, 적 쪽으로 이만큼 내밀어 놓는 거리: 집광 렌즈 · 얼음 성소 */
const MINE: ReadonlyMap<string, number> = new Map([['lens', 60], ['icesanctum', 70]]);
/** 막 맞은 우리 영웅 가운데 가장 약한 이의 자리. 없으면 내 자리. 가까운 적 영웅 쪽으로 조금 내민다 */
function bedAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, out: number): Vec2 {
  const hit = s.id === 'lens' ? null : a.heroes.map((o) => (o.side === h.side && a.b.time - o.lastHurt < 2 ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && d2(v.pos, u.pos) <= s.range ** 2).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0], c = (hit ?? u).pos;
  const foe = a.heroes.map((o) => (o.side !== h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && !guarded(a, v) && seen(a, h.side, v) && d2(v.pos, c) < 400 ** 2).sort((p, q) => d2(p.pos, c) - d2(q.pos, c))[0];
  if (!foe) return { ...c }; const l = dist(foe.pos, c) || 1, k = Math.min(out, l / 2) / l; return { x: c.x + (foe.pos.x - c.x) * k, y: c.y + (foe.pos.y - c.y) * k };
}
/** 자동 조준이 셈하는 한 적의 값. 영웅은 언제나 병사 떼보다 크다 */
/** 아무도 건드리지 않은 괴수 */
const dozing = (a: ArenaState, e: UnitState): boolean => kindOf(a, e) === 'beast' && a.info.get(e.uid)?.rage == null;
function worthOf(a: ArenaState, h: HeroSt, u: UnitState, e: UnitState, want: number | null): number {
  const k = kindOf(a, e); if (h.ai) return heroOf(a, e) ? 1000 : k === 'beast' ? 0.9 : 1;
  const on = e.uid === u.targetUid && dist(e.pos, u.pos) <= reach(u, e) + 80; // 방금까지 치던 상대
  if (heroOf(a, e)) return 1000 + (1 - e.hp / e.stats.maxHp) * 100 + (e.uid === want ? WORTH.want : on ? WORTH.mine : 0);
  if (e.uid === want) return WORTH.beast; if (k === 'tower' || k === 'core') return WORTH.wall; if (k === 'husk') return WORTH.husk;
  return on ? (k === 'beast' ? WORTH.beast : WORTH.foe) : k === 'beast' ? (dozing(a, e) ? WORTH.doze : 0.9) : 1;
}
/** 이동 스킬을 톡 눌렀을 때 적 쪽 대신 스틱이 미는 쪽으로 가는 때: 그 적이 영웅이면 스틱과 이만큼(cos) 넘게 벌어졌을 때, 영웅이 아니면 조금만 벌어져도 */
export const AWAY = { hero: -0.17, rest: 0.5 };
/** 자동 조준이 셈하는 값. mine 때리던 영웅에게 주는 덤(남은 체력 비율의 차이 %) · want 마우스로 고른 상대 · foe 때리던 괴수나 병사 · wall 건물 · husk 허물 · doze 가만있는 괴수(달리 칠 것이 없을 때만) */
export const WORTH = { mine: 30, want: 300, beast: 2.5, foe: 1.5, wall: 0.4, husk: 0.3, doze: 0.25 };
/** want: 사람이 마우스로 고른 상대 (있으면 그쪽부터) */
export function autoAim(a: ArenaState, h: HeroSt, i: number, want: number | null = null): Vec2 {
  const u = bodyOf(a, h)!, s0 = skillNow(a, h, i), s = s0.id === 'crater' || s0.id === 'sundial' ? h.def.skills[i] : s0.id === 'drawline' || s0.id === 'duelring' ? { ...s0, size: 36 } : s0 /* 아레의 선과 결투장은 한 사람을 겨눈다 */, ahead = { x: u.pos.x + Math.cos(u.facing) * s.range * 0.8, y: u.pos.y + Math.sin(u.facing) * s.range * 0.8 };
  if (s.aim === 'self') return ahead;
  const push = h.ai ? 0 : Math.hypot(h.move.x, h.move.y), stick = push > 0.08 ? { x: h.move.x / push, y: h.move.y / push } : null, along = stick && { x: u.pos.x + stick.x * s.range, y: u.pos.y + stick.y * s.range };
  if (along && (s.use === 'path' || s.id === 'waypost')) return along; // 선로와 이정표는 걸어가는 쪽에
  if (!h.ai && MINE.has(s.id)) return bedAim(a, h, u, s, MINE.get(s.id)!); // 우리 편이 안에 서야 듣는 자리
  if (s.id === 'tunnel') { const m = tunnelAim(a, h, u, s.range); if (m) return m; }
  if (s.id === 'crater') { const m = craterAim(a, h); if (m) return m; } // 벨켄: 적이 든 화구를 터뜨린다
  if (s.id === 'sundial' || s.id === 'sendflock') { const m = s.id === 'sundial' ? dialAim(a, h) : flockAim(a, h); if (m) return m; } // 메리디아의 바늘, 누비의 홀씨 떼
  if (s.id === 'hookline') { const m = hookAim(a, h, want); if (m) return m; } // 타래: 위험한 우리 편, 없으면 가장 가까운 적
  if (s.id === 'standin') return tradeAim(a, h) ?? { ...u.pos }; // 모스: 가장 위험한 우리 영웅
  if (s.use === 'aid') {
    // 고치는 자리: 닿는 우리 영웅 가운데 가장 다친 이, 다친 이가 없으면 가까운 내 식물, 그도 없으면 발밑
    const near = (p: Vec2) => d2(p, u.pos) <= (s.range + s.size * 0.6) ** 2;
    const hurtOne = a.heroes.map((o) => (o.side === h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && near(v.pos) && v.hp < v.stats.maxHp * 0.9).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0];
    const bed = plantsOf(a, h).filter((v) => near(v.pos)).sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos))[0];
    if (hurtOne || bed || !(s.dmg > 0 && s.id === 'thawbreath')) return { ...(hurtOne ?? bed ?? u).pos }; // 린네아의 숨결은 적도 다치게 하니, 고칠 이가 없으면 적을 노린다
  }
  // 지반 붕락은 내 몸이 그 한가운데로 솟는다: 건물을 세면 포탑 밑으로 끌려 들어가므로 세지 않는다. 이르마의 피뢰침도 넓어서 건물까지 담으려다 병사와 포탑 사이에 선다
  const foes = [...preyOf(a, h.side)].filter((e) => !guarded(a, e) && !inSky(a, e) && seen(a, h.side, e) && !(s.id === 'collapse' && (kindOf(a, e) === 'tower' || kindOf(a, e) === 'core')) && !(s.id === 'boltrod' && ['tower', 'core', 'husk'].includes(kindOf(a, e))) && !(!h.ai && s.use === 'dash' && (kindOf(a, e) === 'tower' || kindOf(a, e) === 'core')))
    .map((e) => ({ e, k: leadOf(s.id, dist(e.pos, u.pos) / Math.max(1, s.range)) })).map(({ e, k }) => ({ x: e.pos.x + e.vel.x * k, y: e.pos.y + e.vel.y * k, r: e.radius, w: worthOf(a, h, u, e, want), u: e }));
  // 스틱을 밀며 누른 이동 스킬: 달아나는 쪽이면 그리로 간다. 뒤의 적에게 되돌아 뛰어들지 않는다
  if (along && stick && s.use === 'dash') {
    const turn = (f: { x: number; y: number }) => ((f.x - u.pos.x) * stick.x + (f.y - u.pos.y) * stick.y) / (Math.hypot(f.x - u.pos.x, f.y - u.pos.y) || 1), front = foes.filter((f) => turn(f) > (f.w >= 1000 ? AWAY.hero : AWAY.rest));
    if (!front.some((f) => Math.hypot(f.x - u.pos.x, f.y - u.pos.y) <= s.range + s.size * 0.6)) return along; foes.splice(0, foes.length, ...front);
  }
  if (isLone(s.id)) { const m = loneAim(a, h, u, s, foes); if (m) return m; } // 한 적만 맞히는 스킬: 여럿이 드는 자리가 아니라 노린 적이 정말 맞는 자리
  const far = (p: Vec2) => Math.hypot(p.x - u.pos.x, p.y - u.pos.y);
  const spots: Vec2[] = foes.map((f) => ({ x: f.x, y: f.y }));
  // 두 적의 가운데도 후보로 본다 (둘 다 자리 안에 들어올 때만)
  if (s.aim === 'point') for (let p = 0; p < foes.length; p++) for (let q = p + 1; q < foes.length; q++) {
    const f = foes[p], g = foes[q]; if (Math.hypot(f.x - g.x, f.y - g.y) < s.size * 2) spots.push({ x: (f.x + g.x) / 2, y: (f.y + g.y) / 2 });
  }
  let best: Vec2 | null = null, top = 0;
  for (const [n, p] of spots.entries()) {
    // 가장자리에 걸치는 적: 영웅은 끝에 겨우 걸쳐도 노린다. 그러지 않으면 곁의 포탑이나 병사로 새어 나간다
    const l = far(p); if (l > s.range + (s.aim === 'point' ? s.size * (n < foes.length && foes[n].w >= 1000 ? 0.95 : 0.6) : 0)) continue;
    // 사거리 끝을 조금 넘는 자리는 실제로 떨어질 곳으로 당겨 셈한다
    const k = Math.min(1, s.range / Math.max(1, l)), c = { x: u.pos.x + (p.x - u.pos.x) * k, y: u.pos.y + (p.y - u.pos.y) * k }, dir = Math.atan2(p.y - u.pos.y, p.x - u.pos.x);
    let v = 0;
    for (const f of foes) {
      const dx = f.x - u.pos.x, dy = f.y - u.pos.y, d = Math.hypot(dx, dy);
      const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - dir), Math.cos(Math.atan2(dy, dx) - dir));
      // 가운데에서 얼마나 벗어났나 (0 이면 한가운데, 1 이면 끝)
      const edge = s.aim === 'point' ? Math.hypot(f.x - c.x, f.y - c.y) / s.size : d > s.range ? 9
        : s.cone ? Math.abs(off) / (s.size * Math.PI / 180) : Math.abs(off) < Math.PI / 2 ? Math.abs(Math.sin(off) * d) / (s.size / 2 + f.r * 0.5) : 9;
      if (edge > 1) continue;
      // 영웅은 되도록 한가운데에: 곁의 병사나 포탑까지 담으려다 영웅이 끝에 걸치면, 한 걸음만 걸어도 빗나간다. 영웅 둘을 함께 담는 것은 그대로 낫다
      v += f.w - (f.w >= 1000 ? 20 * Math.max(0, edge - 0.3) : 0);
    }
    v -= l * 0.0005; // 같은 값이면 가까운 쪽
    if (v > top) { top = v; best = c; }
  }
  if (best && s.id === 'drawline') { const l = far(best) || 1, k = Math.min(s.range, l + LINE.wide * 0.7) / l; return { x: u.pos.x + (best.x - u.pos.x) * k, y: u.pos.y + (best.y - u.pos.y) * k }; } // 선은 적의 바로 등 뒤에: 그을 때 맞고, 밀면 넘는다
  if (best) return best;
  // 뛰어드는 스킬은 달아날 때도 쓰므로 닿지 않는 적에게는 끌려가지 않는다
  if (s.use !== 'dash') { const n = foes.filter((f) => far(f) < s.range + 350 && (h.ai || !dozing(a, f.u))).sort((p, q) => far(p) - far(q))[0]; if (n) return { x: n.x, y: n.y }; }
  return ahead;
}
export function cast(a: ArenaState, h: HeroSt, i: number, at: Vec2): boolean { const was = art(), ok = doing(h.id, () => castNow(a, h, i, at)); enter(was); return ok; }
function castNow(a: ArenaState, h: HeroSt, i: number, at: Vec2): boolean {
  const u = bodyOf(a, h);
  if (!u || !canCast(a, h, i)) return false;
  const no = refusal(a, h, u, h.def.skills[i]); if (no) { if (h.me) pop(a, u.pos, no, 'take'); return false; }
  const stay = swapNo(a, h, u, h.def.skills[i]); if (stay) { if (h.me) pop(a, u.pos, stay, 'take'); return false; } // 분신과 자리 바꾸기
  const wait = roveNo(a, h, h.def.skills[i]) || musterNo(h, h.def.skills[i]) || fateNo(a, h, h.def.skills[i]) || towNo(a, h, h.def.skills[i]) || frontNo(a, h, h.def.skills[i], at) || rowNo(a, u, h.def.skills[i]) || boltNo(a, h, h.def.skills[i]); if (wait) { if (h.me) pop(a, u.pos, wait, 'take'); return false; } // 날아가는 도끼, 떨어진 훈장
  openArt(a, h, i, stepsOf(h, i)); // 여기서부터 이 스킬의 표를 든다 (cast 가 되돌려 놓는다)
  const sk = skillNow(a, h, i), b = a.b, m = skillMul(h) * power() * (sk.id !== 'burrow' && surface(a, h, u) ? 1.4 : 1), D = sk.dmg * m;
  let dx = at.x - u.pos.x, dy = at.y - u.pos.y;
  let len = Math.hypot(dx, dy);
  if (len < 1) { dx = Math.cos(u.facing); dy = Math.sin(u.facing); len = 1; }
  const dir = Math.atan2(dy, dx), far = Math.min(len, sk.range);
  const p = { x: u.pos.x + Math.cos(dir) * far, y: u.pos.y + Math.sin(dir) * far };
  if (sk.aim !== 'self') u.facing = u.turretAngle = dir;
  h.cds[i] = cdOf(a, h, i); h.foughtAt = b.time;
  if (h.def.key === 'lennox') h.spareUntil = b.time + OWN.spare.sec;
  if (h.def.key === 'orr') for (let k = 0; k < 4; k++) if (k !== i) h.cds[k] = Math.max(0, h.cds[k] - OWN.spareTime); // 남는 시간
  if (h.items.includes('capacitor') && b.time >= h.sparkAt) { h.sparkUntil = b.time + GIFT.spark.sec; h.sparkAt = b.time + GIFT.spark.wait; }
  if (a.gate) { const t = art(); enter(); boonCast(a, h, i); enter(t); } // 축복은 강화를 타지 않는다
  h.recallAt = 0; a.info.get(u.uid)!.shownUntil = b.time + 1.5; if (sk.use === 'dash') slipTow(a, u.uid);
  u.cast = { id: i === 3 ? 'ult' : sk.icon, at: b.time };
  cue(a, `s:${sk.id}`, u.pos, h.me, h.id); witness(a, h, i);
  if (i === 3) {
    // 눈앞에서 터진 궁극기만 크게 알리고, 멀리서 쓴 것은 한 줄로 적는다
    const mine = bodyOf(a, a.heroes[0]);
    if (h.me || (mine && d2(mine.pos, u.pos) < 1100 ** 2 && seen(a, 'player', u))) call(a, { kind: 'ult', hero: h.id, text: sk.name }); else say(a, `${tag(h)}: ${sk.name}`, h.side);
  }
  if (TIDES.has(sk.id)) { useTide(a, h, u, sk, p, dir, D, m); return true; }
  if (ORBITS.has(sk.id)) { useOrbit(a, h, u, sk, p, dir, D, m); return true; }
  if (ROVES.has(sk.id)) { useRove(a, h, u, sk, p, dir, D); return true; }
  if (TREKS.has(sk.id)) { useTrek(a, h, u, sk, p, dir, D); return true; }
  if (VIGILS.has(sk.id)) { useVigil(a, h, u, sk, p, D); return true; }
  if (MUSTERS.has(sk.id)) { useMuster(a, h, u, sk, p, dir, D); return true; }
  if (ERRANDS.has(sk.id)) { useErrand(a, h, u, sk, p, D); return true; }
  if (FATES.has(sk.id)) { useFate(a, h, u, sk, p, dir, D); return true; }
  if (GUSTS.has(sk.id)) { useGust(a, h, u, sk, p, dir, D); return true; }
  if (HUNTS.has(sk.id)) { useHunt(a, h, u, sk, p, dir, D); return true; }
  if (BOUNDS.has(sk.id)) { useBound(a, h, u, sk, p, dir, D); return true; }
  if (ANNALS.has(sk.id)) { useAnnal(a, h, u, sk, p, dir, D); return true; }
  if (FRONTS.has(sk.id)) { useFront(a, h, u, sk, p, D); return true; }
  if (ROWS.has(sk.id)) { useRow(a, h, u, sk, p, dir, D); return true; }
  if (SURGES.has(sk.id)) { useSurge(a, h, u, sk, p, dir, D); return true; }
  if (BOLTS.has(sk.id)) { useBolt(a, h, u, sk, p, D); return true; }
  if (TOWS.has(sk.id)) { useTow(a, h, u, sk, p, dir, D); return true; }
  if (DUSKS.has(sk.id)) { useDusk(a, h, u, sk, p, dir, D); return true; }
  switch (sk.id) {
    default: if (!useRelic(a, h, u, sk, p, dir, D, m) && !useHatch(a, h, u, sk, p, dir, D, m) && !useOutpost(a, h, u, sk, p, dir, D, m) && !useElements(a, h, u, sk, p, D) && !useDread(a, h, u, sk, p, dir, D) && !useLink(a, h, u, sk, p, at, dir, D, gearMul(h))) useMove(a, h, u, sk, p, dir, D); break;
    case 'leap': case 'dive': {
      const to = leap(a, u, p);
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.42 }, to, dir, sk.icon, { dmg: D, slow: 0.4, slowFor: 1 });
      break;
    }
    case 'spin':
      h.spinUntil = b.time + 3;
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 3, tickInterval: 0.3, damagePerTick: D, spin: true }, u.pos, dir, sk.icon, { dmg: D, follow: true });
      break;
    case 'wave':
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.4, wave: true }, u.pos, dir, sk.icon, { dmg: D });
      break;
    case 'brand':
      h.brandUntil = b.time + 8;
      // 전용 연출(검이 꽂히는 그림)은 원작이 '내 사령관' 몸을 찾아 그리므로 내 영웅일 때만 쓴다
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 8, tickInterval: 0.5, damagePerTick: D }, u.pos, dir, 'ult_velo', { dmg: D, ult: h.me });
      break;
    case 'unibeam':
      h.beamUntil = b.time + 1.6;
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 1.6 }, u.pos, dir, sk.icon, { dmg: D, follow: true });
      break;
    case 'swarm':
      startFx(a, h, u, { kind: 'bombardment', shells: 10, interval: 0.09, spread: sk.size, shellRadius: 52, damagePerShell: D }, p, dir, sk.icon, { dmg: D });
      break;
    case 'sky':
      h.skyUntil = b.time + 5;
      u.skyFrom = b.time; u.skyUntil = b.time + 5;
      startFx(a, h, u, { kind: 'bombardment', shells: 26, interval: 0.18, spread: sk.size, shellRadius: 60, damagePerShell: D }, u.pos, dir, 'lnx_swarm', { dmg: D });
      break;
    case 'toll':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.55 }, p, dir, sk.icon, { dmg: D });
      break;
    case 'chains':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.4 }, p, dir, sk.icon, { dmg: D, stun: 1.2 });
      break;
    case 'ashfall':
      startFx(a, h, u, { kind: 'bombardment', shells: 8, interval: 0.14, spread: sk.size, shellRadius: 60, damagePerShell: D }, p, dir, sk.icon, { dmg: D, slow: 0.3, slowFor: 1.2 });
      break;
    case 'march': {
      const near = a.fallen.filter((f) => b.time - f.at < FALLEN_KEEP && d2(f.pos, u.pos) < sk.range ** 2).slice(-8);
      while (near.length < 4) { const w = rand(b) * Math.PI * 2; near.push({ pos: { x: u.pos.x + Math.cos(w) * 60, y: u.pos.y + Math.sin(w) * 60 }, at: b.time }); }
      a.fallen = a.fallen.filter((f) => !near.includes(f));
      const uids: number[] = [];
      for (const f of near) {
        const w = addUnit(a, 'cha_wraith', h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', f.pos, { kind: 'wraith', hero: h.id, armor: 10, xp: 0, gold: 0, splash: 0 },
          { hp: flat(h, 260 + 45 * powLv(h)), atk: flat(h, 22 + 4 * powLv(h)), cd: 0.8, range: 40, speed: 150, body: 11 });
        w.expireAt = b.time + 10; w.echo = true; uids.push(w.uid);
        emit(b, 'ember', f.pos, h.def.color, { count: 8, speed: 60, life: 0.9, size: 2.6 });
      }
      if (h.me) (b.ultRuns ??= []).push({ kind: 'deadMarch', who: 'player', uids, until: b.time + 10, burst: 0 });
      break;
    }
  }
  return true;
}

export function updateFx(a: ArenaState, dt: number): void {
  if (a.props.length) a.props = a.props.filter((p) => a.b.time < p.until);
  for (const p of a.props) { const u = p.uid !== undefined ? unitOf(a, p.uid) : null; if (u) p.pos = { ...u.pos }; else if (p.uid !== undefined) p.until = 0; }
  if (a.b.verdictReading && a.b.time > a.b.verdictReading.until + 1.2) a.b.verdictReading = undefined;
  thaw(a); tickGround(a, dt); tickBrood(a, dt); tickPhase(a); tickLinks(a); tickDread(a); tickElements(a); tickOutpost(a); tickHatch(a); tickRelic(a);
  tickTide(a);
  tickOrbit(a);
  tickRove(a, dt); tickTrek(a, dt); tickVigil(a, dt); if (a.musters.length) tickMuster(a); tickErrand(a, dt); tickFate(a); if (a.hunts.length) tickHunt(a); if (a.bounds.length) tickBound(a); tickDusk(a, dt); tickTow(a, dt); tickGust(a); tickAnnal(a); tickFront(a); tickRow(a, dt); tickSurge(a); tickBolt(a);
  for (const k of ['mirrorFx', 'tempoFx', 'forgeFx', 'snowFx', 'verdictHits'] as const) if (a.b[k]?.length) (a.b[k] as Array<{ at: number }>) = a.b[k]!.filter((f) => a.b.time - f.at < 1.5);
  updateRuns(a);
  const b = a.b;
  for (const e of [...b.effects]) {
    const x = a.fx.get(e.id), k = e.effect;
    if (!x) { e.done = true; continue; }
    e.elapsed += dt; enter(x.art); act(x.hero);
    const h = a.heroes[x.hero], from: HitFrom = { hero: x.hero, uid: x.uid };
    const mark = (u: UnitState) => {
      if (x.pull) drag(a, u, e.pos);
      if (x.proof) accuse(a, h, u, x.proof);
      if (x.share && kindOf(a, u) === 'hero') { verdictAt(b, u); hurt(a, u, u.stats.maxHp * x.share, { ...from, pure: true }); if (u.hp <= 0) return; }
      if (x.mend) { const o = unitOf(a, x.uid); if (o) mend(a, o, kindOf(a, u) === 'hero' ? x.mend : x.mend / 4, h.def.color); }
      if (x.push) push(a, u, e.pos, x.push); if (x.show) a.info.get(u.uid)!.shownUntil = b.time + x.show; if (x.root) root(a, u, x.root); if (x.fear) fear(a, u, x.fear, e.pos, unitOf(a, x.uid)?.pos); if (x.stun) stun(a, u, x.stun); else if (x.slow) slow(a, u, x.slow, x.slowFor ?? 1); };
    if (e.fromUid !== undefined) { const o = unitOf(a, e.fromUid); if (o) { e.pos.x = o.pos.x; e.pos.y = o.pos.y; } else { e.done = true; continue; } }
    if (k.kind === 'starHammer' || k.kind === 'quench') {
      if (e.elapsed < (k.kind === 'quench' ? k.duration : k.delay)) continue;
      blast(a, e.side, e.pos, k.radius, x.dmg, from, mark); forgeFx(b, e.pos, k.kind === 'quench' ? 'quench' : 'hammer', k.radius); sound(b, 'boomSmall', e.pos);
      e.done = true;
    } else if (k.kind === 'snowDrift') {
      while (e.elapsed >= (e.ticks + 1) * 0.5) { e.ticks++; blast(a, e.side, e.pos, k.radius, x.dmg, from, mark); }
      if (e.elapsed >= k.duration) e.done = true;
    } else if (k.kind === 'damageArea') {
      if (e.elapsed < (k.delay ?? 0)) continue;
      const c = x.core; blast(a, e.side, e.pos, k.radius, x.dmg, from, mark, c && ((u) => (d2(u.pos, e.pos) <= (k.radius * c.k + u.radius) ** 2 ? c.mul : 1)));
      if (x.fear) emit(b, 'ring', e.pos, h.def.color, { life: 0.6, size: k.radius * 2 }); else explosionFx(b, e.pos, k.radius, h.def.color);
      if (x.land === 'brood') brood(a, h, e.pos);
      e.done = true;
    } else if (k.kind === 'bombardment') {
      while (e.ticks < k.shells && e.elapsed >= e.ticks * k.interval) {
        const w = rand(b) * Math.PI * 2, r = Math.sqrt(rand(b)) * (e.ticks ? k.spread : Math.min(k.spread, k.shellRadius * 0.5)) /* 첫 발은 겨눈 자리에: 한가운데 선 적을 모든 발이 비켜 가지 않게 */, body = unitOf(a, x.uid);
        if (body) startFx(a, h, body, { kind: 'damageArea', radius: k.shellRadius, damage: x.dmg, delay: 0.55 }, { x: e.pos.x + Math.cos(w) * r, y: e.pos.y + Math.sin(w) * r }, 0, e.sourceSkillId ?? '', { dmg: x.dmg, slow: x.slow, slowFor: x.slowFor });
        e.ticks++;
      }
      if (e.ticks >= k.shells) e.done = true;
    } else if (k.kind === 'zone') {
      while (e.elapsed >= (e.ticks + 1) * k.tickInterval && e.ticks * k.tickInterval < k.duration - 1e-6) { e.ticks++; blast(a, e.side, e.pos, k.radius, x.dmg, from, x.slow ? mark : undefined); }
      if (e.elapsed >= k.duration) e.done = true;
    } else if (k.kind === 'beam') {
      const cx = Math.cos(e.dir), cy = Math.sin(e.dir), wave = !!k.wave;
      const tick = !wave && e.elapsed >= x.next;
      if (tick) x.next += 0.2;
      if (wave || tick) for (const u of [...preyOf(a, e.side)]) {
        const rx = u.pos.x - e.pos.x, ry = u.pos.y - e.pos.y, along = rx * cx + ry * cy, side = Math.abs(ry * cx - rx * cy);
        const lim = wave ? k.length * Math.min(1, e.elapsed / k.duration) : k.length;
        if (along < -u.radius || along > lim + u.radius || side > k.width / 2 + u.radius || (wave && x.hit.has(u.uid))) continue;
        x.hit.add(u.uid); hurt(a, u, x.dmg, from); if (u.hp > 0) mark(u);
        emit(b, 'spark', u.pos, h.def.color, { count: 3, speed: 120, life: 0.25, size: 2.2 });
      }
      if (e.elapsed >= k.duration) e.done = true;
    } else e.done = true;
  }
  enter(); act();
  if (b.effects.some((e) => e.done)) { for (const e of b.effects) if (e.done) a.fx.delete(e.id); b.effects = b.effects.filter((e) => !e.done); }
}

/* ───────────── 병력 만들기 ───────────── */

export interface Body { hp: number; atk: number; cd: number; range: number; speed: number; body: number }
export function addUnit(a: ArenaState, defId: string, side: Side, ctl: Controller, pos: Vec2, info: UnitInfo, s: Body): UnitState {
  const u = spawnUnit(a.b, defId, side, ctl, pos);
  if (!u) throw new Error(`아레나 병력 없음: ${defId}`);
  u.stats = { ...u.stats, maxHp: s.hp, maxShield: undefined, shieldRegen: undefined, attackDamage: s.atk, attackCooldown: s.cd, attackRange: s.range, moveSpeed: s.speed };
  u.hp = s.hp; u.shield = 0; u.radius = s.body; u.veiledUntil = undefined;
  info.range0 = s.range; if (art()) info.art = art(); a.info.set(u.uid, info);
  return u;
}

/** 쉼터에서 셋이 나란히 서는 자리 */
const berth = (side: Side, k: number): Vec2 => { const c = HAVEN_POS[side]; return { x: c.x + (side === 'player' ? 1 : -1) * 35, y: c.y + (k - 1) * 70 }; };
export function spawnHero(a: ArenaState, h: HeroSt): void {
  const k = a.heroes.filter((x) => x.side === h.side).indexOf(h), pos = berth(h.side, k);
  const ctl: Controller = h.me ? 'player' : h.side === 'player' ? 'allyAI' : 'enemyAI';
  const u = addUnit(a, h.def.unitId, h.side, ctl, pos, { kind: 'hero', hero: h.id, armor: heroArmor(h), xp: 0, gold: 0, splash: h.def.splash },
    { hp: heroHp(h), atk: heroAtk(h), cd: h.def.atkCd, range: rangeOf(h, a.b.time), speed: h.def.speed, body: h.def.body });
  h.uid = u.uid; h.respawnAt = 0; h.hurtBy.clear(); h.woes = []; h.brain.mode = 'lane'; h.movedAt = a.b.time;
  if (h.me && a.b.time > 1) cue(a, 'respawn', undefined, true);
  if (h.me && a.b.heroes?.player) a.b.heroes.player.uid = u.uid;
  refreshHero(a, h);
  emit(a.b, 'ring', pos, h.def.color, { life: 0.8, size: 70 });
}

/** 쉼터에서 쉬기: 1초에 차는 몫. 맞거나 적을 친 뒤 calm 초 동안은 쉼터 밖과 똑같이 찬다 (맞는 족족 되차거나, 안에 서서 쏘기만 하지 못하게). burn: 남의 쉼터에 들어간 영웅이 0.5초마다 잃는 몫 */
export const REST_HOME = { rate: 0.13, calm: 4, burn: 0.1 };
export const resting = (a: ArenaState, h: HeroSt): boolean => atFountain(a, h) && a.b.time - Math.max(h.lastHurt, h.lastHit) >= REST_HOME.calm;
export const atFountain = (a: ArenaState, h: HeroSt): boolean => { const u = bodyOf(a, h); return !!u && d2(u.pos, HAVEN_POS[h.side]) < FOUNTAIN_R ** 2; };
/** 남의 쉼터 안인가 */
export const trespass = (side: Side, p: Vec2): boolean => d2(p, HAVEN_POS[other(side)]) < FOUNTAIN_R ** 2;
export const newHero = (id: number, key: HeroKey, side: Side, me: boolean, ai: boolean): HeroSt => ({
  id, def: HEROES[key], side, me, ai, uid: null, level: 1, xp: 0, picks: [], auto: false, shopAuto: false, undo: [], gold: PURSE.start, items: [], gear: gearOf([]), buffs: { shell: 0, acid: 0, giant: 0 }, recallAt: 0, wardUntil: 0, wardAt: 0, volley: 0, sparkUntil: 0, sparkAt: 0, leadAt: 0, kills: 0, deaths: 0, assists: 0, cs: 0, dealt: 0, taken: 0,
  respawnAt: 0, respawnFor: 0, cds: [0, 0, 0, 0], move: { x: 0, y: 0 }, attack: false, focus: null, spinUntil: 0, brandUntil: 0, beamUntil: 0, skyUntil: 0, boosts: [], holdUntil: 0, combo: 0, comboUid: 0, forge: 0, shards: 0, nova: false, levelAt: -9, streak: 0, streakAt: -99, woes: [], hideUntil: 0, past: [], movedAt: -99, moltUntil: 0, spareUntil: 0, shade: false, marchUntil: 0, mendUntil: 0, siegeUntil: 0, layerAt: -9, fold: null, slipAt: 0, wire: null, drones: null, airAt: -99, trip: null, dread: newDread(), elem: newElem(), post: newPost(), hatch: newHatch(), tide: newTide(), relic: newRelic(),
  orbit: newOrbit(),
  rove: newRove(), trek: newTrek(), vigil: newVigil(), muster: newMuster(), errand: newErrand(), fate: newFate(), hunt: newHunt(), dusk: newDusk(), tow: newTow(), gust: newGust(), annal: newAnnal(), front: newFront(), row: newRow(), surge: newSurge(), trait: newTrait(), writ: newWrit(),
  hurtBy: new Map(), lastHurt: -99, lastHit: -99, rushUntil: 0, brain: { mode: 'lane', think: 0, strafe: 1, dodge: 0, castAt: 0, shop: false, hunt: null, road: MAP.roads.length > 2 ? id % 3 : id % 3 % 2, roadAt: 0 },
});
