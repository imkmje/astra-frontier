/**
 * 사령관 고유 조작 장치.
 * 3.9: 주력 사령관(player)과 AI 아군 사령관(allyAI)이 각자 자기 장치를 가진다.
 *   함수마다 who(누구의 장치인가)를 받고, 상태는 s.mechanic / s.ally.mechanic 에 따로 둔다.
 *   AI 아군이 언제 어디에 쓸지는 mechanicAI.ts 가 정한다.
 *
 * 발키리 · 강하 신호기 (dropBeacon)
 *   지도에 신호기를 찍어 두면 dropPod 병종이 기지 대신 그 자리로 낙하한다. 착지할 때 주변 적에게 충격 피해.
 *   신호기는 아군 유닛·아군 지점 근처(maxDistance)에만 놓을 수 있다. 낙하 순간 근처에 아군이 없으면 기지로 대신 내린다.
 *
 * 아이언클레드 · 공성 모드 (siegeMode)
 *   siege 정의가 있는 병종을 전개하면 움직이지 못하는 대신 사거리·화력이 오른다. 전개·해제에 시간이 걸린다.
 *   공성 중에는 이동 명령에 풀리지 않는다(4.7.2). 해제 버튼·후퇴·AI 아군 판단으로만 해제한 뒤 움직인다.
 *
 * 로건 · 성채 주포 (titanCannon)
 *   거대 병기가 살아 있는 동안 주포가 충전된다. 다 차면 그 병기 사거리 안 어디든 초대형 포탄을 날린다.
 *
 * 베일 · 위상 관문 (phaseGate)
 *   기지 앞에 고정 관문 하나, 전선에 내가 세우는 관문 하나. 내 지상 병력이 한쪽 관문에 들어서면 반대쪽으로 건너간다.
 *   이동 목표가 관문을 거치는 편이 훨씬 가까우면 병력이 스스로 관문으로 돌아간다(gateDetour).
 *   전선 관문은 충전이 다 차야 옮길 수 있고, 아군 곁(maxDistance)에만 세울 수 있다.
 *
 * 에코 · 잔향 분신 (echoClone)
 *   충전이 차면 구역을 골라 그 안의 내 병력마다 반투명 분신 하나를 곁에 불러낸다.
 *   분신은 약하고(체력·공격력 감소) 잠시 뒤 사라진다. 병력 수 상한에 들지 않는다.
 *
 * 헬리아 · 집광 렌즈 (solarLens)
 *   궤도 거울이 비추는 빛의 원을 아군 곁에 세운다. 원 안의 내 병력은 공격력·사거리·보호막 회복이 오른다.
 *   충전이 다 차면 다른 곳으로 옮길 수 있다. 처음에는 기지 앞을 비춘다.
 *
 * 그리트 · 재조립 (reassemble)
 *   쓰러진 내 생산 병력은 잔해로 남는다(combat.leaveWreck, 일정 시간 뒤 녹슬어 사라짐).
 *   충전이 차면 구역을 골라 그 안의 잔해를 체력 일부만 채운 채 다시 세운다.
 *
 * 아르케 · 산란 둥지 (spawnNest, 3.32)
 *   충전이 차면 아군 곁에 살아 있는 둥지를 심는다(최대 maxNests, 넘으면 가장 오래된 둥지가 시든다).
 *   둥지는 적이 부술 수 있는 시설(controller 'defense')이고, spawnEvery 초마다 새끼(broodId)를 낳는다.
 *   둥지 둘레 점막 위의 내 병력은 modifiers 를 받는다. 새로 뽑은 생체 병력은 가장 새 둥지에서 태어난다.
 *
 * 오르 · 되감기 지대 (rewind, 3.33)
 *   0.5초마다 내 병력의 체력·위치를 적어 둔다(hist). 충전이 차면 구역을 골라, 그 안 병력을 seconds 초 전
 *   기록으로 되돌린다: 그때 자리로 돌아가고 체력·보호막은 그때와 지금 중 높은 쪽. 그사이 쓰러진 병력은
 *   maxRevive 기까지 그때 체력으로 되살아난다. 쓰고 나면 기록을 비운다(같은 과거로 두 번 돌아가지 못함).
 *
 * 보레아 · 눈보라 (blizzard, 4.8)
 *   아군 곁에 눈보라를 몰아친다. 안의 적은 느려지고 공격이 굼떠진다. 끝날 때 안에 남은 적은 잠깐 얼어붙는다.
 *
 * 녹스 · 일식 (eclipse, 3.34)
 *   충전이 차면 아군 곁에 어둠의 원을 duration 초 드리운다. 원 안의 적은 enemyModifiers(사거리 감소 등),
 *   원 안의 내 병력은 숨는다(적은 reveal 안에 들어와야 노린다) + allyModifiers(보호막 회복 등).
 *
 * 에코 · 망령 일으키기 (raiseDead, 3.35 → 3.36.2 패시브)
 *   내 병력 곁(radius)에서 쓰러진 적(보스·시설 제외)은 그 자리에 넋으로 남는다(combat.leaveRemnant).
 *   넋은 riseDelay 초 뒤 저절로 일어나 그 적의 모습 그대로 내 편이 되어 duration 초 동안 싸우고 사라진다
 *   (echo 표시: 반투명 보랏빛, 병력 상한에 들지 않음). 동시에 서 있는 망령은 maxUnits 기까지 —
 *   자리가 없으면 넋은 remnantLife 초까지 기다렸다가 자리가 나면 일어난다. 버튼으로 쓰는 장치가 아니다.
 *
 * 마그나 · 거대 자석 (magnet, 3.36)
 *   쓰러진 적은 그 자리에 쇳덩이로 남는다(combat.leaveRemnant, scrapLife 초 뒤 녹슮). 병력이 줍는 자재 잔해와는 따로다.
 *   충전이 차면 아군 곁 구역을 골라 자석을 내린다. 구역 안 쇳덩이를 빨아들여 고철 포탑·벽(소환 시설, 잠시 뒤 무너짐)을
 *   baseBuilds + 쇳덩이 무게 piecesPerBuild 마다 하나씩(최대 maxBuilds) 세운다. 구역 안 자재 잔해도 함께 끌려와 자재로 들어온다.
 *   둘레(pullRadius)의 적 중장갑(heavy·armored, 보스·시설 제외)은 가운데로 끌려오며 stun 초 묶인다.
 *   (같은 판에서 고물 게 5기가 모이면 고철 거인 하나로 합쳐지는 규칙은 updateMerges — 병종 데이터의 merge)
 *
 * 레녹스 · 과부하 폭주 (overdrive, 4.45)
 *   사령관이 입고 나오는 강화복이 살아 있으면 출력 막대가 찬다(적 곁에서는 훨씬 빨리). 가득 차면 버튼을 눌러 잠시 폭주:
 *   강해지고 평타가 광선 연사로 바뀌며 가슴 광선을 저절로 쏜다. 폭주가 끝나면 잠깐 과열돼 느려진다. 조준 없이 useOverdrive 로 쓴다.
 *
 * 셀린 · 생체량 변이 (biomass)
 *   아군 생체 유닛 곁에서 적이 죽으면 생체량이 쌓인다(combat.gainBiomass). 가득 차면 지정 구역의
 *   생체 유닛이 변이한다: 체력을 모두 채우고, 이 전투가 끝날 때까지 강해진다. 한 유닛은 한 번만 변이한다.
 */
import { holdHere } from './holdHere';
import { aimHits, aimSide, seen, type AimSide } from './aimHits';
import { masteredMechanic } from '../data/mastery';
import { plainMech, ratio } from './docMastery';
import { scaleMechanic } from './areaScale';
import { commanderById, unitById } from '../data/roster';
import { type BattleCtx, applyBurn, damageArea, damageUnit, dist2, killUnit } from './combat';
import { gain } from './economy';
import { emit, explosionFx, sound } from './fx';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import { refreshUnitStats, resolveGlobal } from './stats';
import { burnArea, startEffect } from './effects';
import { blockedAt, navOf } from './nav';
import { heroGuard, isHeroUnit, heroUnit } from './hero';
import { updateVkDoc, vkDoctrine, vkDropProduced, vkLanded } from './valkyrieDoc';
import { FLEET_COMBAT, astDocOf, updateAstDoc } from './asterDoc';
import { HEAT_COLOR, HEAT_SEC, STALL_SEC, VENT_HEAL, VENT_MIN, WING, WING_OD, heatK, landSuitDrops, lxDocOf, scaleMods, setWing, stallSuit } from './lennoxDoc';
import { updateBrawl, useGrab } from './brawl';
import { ambushTargets, bloodTrail, digMouth, emergeProduced, grabTarget, greatBurrow, markAmbush, raiseTentacle, raiseTentacles, tunnelDetour, updateBurrow, updateBurrowNet } from './deep';
import { liveBells, placeBell, ringBell } from './bell';
import { placeStake, updateStakes } from './stake';
import { releaseScales, updateScales } from './aurea';
import { freeOrphans, placeExit, placeTrap, updateBanished, updateRift } from './rift';
import { releaseChain, updateChain } from './corrode';
import { updateRegenCocoons } from './selinDoc';
import { assembleSwarm, swarmUnit } from './drones';
import { netOn, releaseNet } from './nerve';
import { grtDocOf, grtRechargeMul, mineWrecks, riseWrecks } from './gritDoc';
import { pickRail, railStartValid, trackOf, updateRailway } from './railway';
import { ferryProduced } from './locoDoc';
import { gateSkipUnit, leapArmy, pickWarden, veilGateTick, vlDocOf, vlExitBuff, vlRechargeMul } from './veilDoc';
import { POUR_RADIUS, POUR_RECHARGE, chaDocOf, guardAura, pourReady, pourSouls } from './charonDoc';
import { WALL_GUARD, ccDocOf, ccRechargeMul } from './ceciliaDoc';
import { oyBellMech, updateOyDoc } from './oyeonDoc';
import { echOnRaise, echRaiseMech, updateBombs, updateGather } from './echoDoc';
import { rieAfterClone, rieCloneLife, rieCloneMods, rieDocOf, rieRechargeMul } from './rienDoc';
import { PULL_DIST, PULL_MORE, PULL_STUN, buildGolems, fortify, magDocOf, magRechargeMul, scrapMountain, mergeBlocked, pullAllTargets, pullHurt } from './magnaDoc';
import { markVerdict, updateVerdictMech, updateVerdicts, verdictTarget } from './verdict';
import { layHand, pruneCardFx, updateHand } from './cards';
import { pruneVentFx, updateVents, useVent, ventValid } from './vents';
import { auroraValid, hangAurora, updateAuroraCharge, updateSky } from './aurora';
import { mimicDir, mimicFrom, mimicRecharge, mimicShape, lastHeard, pruneMimic, updateMimic, useMimic } from './mimic';
import { pourValid, prunePour, usePour } from './pour';
import { pruneWear, updateWear, useWear, wearValid } from './wear';
import { coldOf, coldRecharge, coldValid, pruneCold, updateCold, useColdRoom } from './coldRoom';
import { pruneWrit, updateWrit } from './writ';
import { callStudy, studyValid, updateStudy } from './study';
import { swapValid, updateBoulders, updateSwap, useSwap } from './swap';
import { callPhalanx, phalanxValid, updateStone } from './phalanx';
import { updateDash, useDash } from './dash';
import { plantRod, rodValid } from './rod';
import { callWind, EYE, tmDocOf, updateStorm, windValid } from './storm';
import { axeValid, trimAxeFx, updateAxes, updateLooseTrees, useAxe } from './axes';
import { changeMask, maskRecharge, trimMaskFx, updateMasks } from './masks';
import { deadeyeReach, deadeyeRecharge, deadeyeValid, trimBountyFx, updateDeadeye, updateSmokes, useDeadeye } from './bounty';
import { flockValid, sendFlock, updateFlock, updateSpores } from './flock';
import { startPilgrimage, updatePilgrimage, updateWays, wayValid } from './pilgrim';
import { medalValid, updateMedals, updateRanks, useMedal } from './medal';
import { gravValid, updateGravity, updateLofted, useGravity } from './weight';
import { dialValid, touchDial, updateDial, updateSunlight } from './sundial';
import { sing, songValid, updateDreams, updateSongs } from './dreams';
import { pruneStarFx, starValid, updateStars, useStar } from './stars';
import { updateRound, updateTempo } from './tempo';
import { FORGE_PICK, forgeAt, forgeCostOf, forgeTargetAt, updateForge } from './forge';
import { updateJanu, updateRefuge, useShift } from './janu';
import { jnRechargeMul } from './januDoc';
import { GUARD_RADIUS, chargeAfterDash, guardPick, guardStrike, ionDashDamageMul, ionDashGuard, ionDocOf, ionRechargeMul } from './ionDoc';
import { hasteTargets, hasteZone, openLoop, orrDocOf, orrDocTick, orrRechargeMul } from './orrDoc';
import { avalancheValid, updateAvalancheMech, updateSnowballs, useAvalanche } from './avalanche';
import { shedValid, updateHusks, updateShedMech, useShed } from './shed';
import { bulkRecharge, bulkValid, bulkWidth, updateBare, updateWalls, useBulkhead, wallOf } from './bulkhead';
import { mirrorValid, updateMirrorMech, updateMirrors, useMirror } from './mirror';
import { gardenValid, updateGarden, updateGardenMech, useSeed } from './garden';
import { canPlaceFrame, fieldSite, placeFrame, updateFieldBuild } from './field';
import { updateScrapGrab, updateTanker, useScrapGrab, useTanker } from './airSalvage';

/** 끝나지 않는 버프의 만료 시각. Infinity 는 저장(JSON)하면 null 이 되어 이어 하기에서 버프가 풀려 버리므로 큰 유한수를 쓴다 */
export const PERMANENT = 1e9;
import type { BattleState, CommanderMechanic, Id, ShipAction, ProjectileDef, StatModifier, MechanicOwner, MechanicState, UltSpecial, UnitOrder, UnitState, Vec2, Controller } from './types';
import { MORPH_TIME, MUTATION_KEY } from './types';

/** 조준 모드에서 "스킬 칸 번호" 대신 쓰는 값: 고유 장치 조준 중 */
export const MECHANIC_SLOT = -1;
const SIEGE_KEY = 'siege';
export { MUTATION_KEY };
import { CRACK_AT as MORPH_CRACK } from './morph';
import { descentLanding, startDescent, updateDescent } from './exmachina';
import { arcDocOf, creepMods, creepRadiusOf, hatchEggs, nestBroodCap } from './archeDoc';
import { hostRechargeMul, onHostTaken } from './vespaDoc';
import { borStormDuration, borStormFreeze, borStormMove, borTick } from './boreaDoc';
import { WHIRL_PULL, marAllyBuff, marPulseAlly, marPulseFx, marPulseMode, marPulseMul, marTick } from './marenDoc';
import { forwardDeploy, titanChargeTime, updateLoganDoc } from './loganDoc';
import { updateMorganDoc } from './morganDoc';
import { siegeMods, siegeSwitched, siegeTimeMul, updateIroncladDoc } from './ironcladDoc';
import { TRAIL_R, dropTrail, skaDoctrine, trapStep } from './skadiDoc';
import { docMechanic } from './docMechanic';
import { dashChain } from './halvarDoc';
import { fortMove, fortOn, marchSanctum, sanctumAlwaysCharges } from './linneaDoc';
import { CHAIN_DUR, CHAIN_HEAL, CHAIN_REST, HUNT_PICK as VLO_HUNT_PICK, guardShout, huntTick, restMul, startHunt, vloDocOf } from './veloDoc';
import { burnLens, lensAimRadius, lensBuffs, lensMovable, lensMoved, lensRechargeMul, lensTick } from './heliaDoc';
import { castEclipse, dawnBurst, followEclipse, huntMark, noxAlwaysCharge, noxDocOf, noxRadius, noxRechargeMul } from './noxDoc';

/** who 의 사령관 고유 장치 정의 (AI 아군이 없으면 undefined) */
export function mechanicOf(s: BattleState, who: MechanicOwner = 'player'): CommanderMechanic | undefined {
  const c = who === 'player' ? commanderById.get(s.loadout.mainCommanderId) : s.ally ? commanderById.get(s.ally.commanderId) : undefined;
  if (!c) return undefined;
  // 3.20 지휘 숙련 고유 특성: 장치 수치를 바꾼 사본 (점수별로 한 번만 만든다)
  const m = masteredMechanic(c, s.mastery?.[who]);
  // 3.45 범위 성장: 레벨·숙련만큼 장치 반경이 넓어진다
  // 4.85 장치 증폭 연구: 장치 반경만 더 넓힌다
  const g = m && scaleMechanic(m, (s.areaMul?.[who] ?? 1) * resolveGlobal('mechArea', 1, s.modifiers[who]));
  // 서리족 교리(스카디·케일·린네아)가 장치 수치를 바꾼 사본 (src/engine/docMechanic.ts)
  return g && docMechanic(s, who, g);
}

/** who 의 장치 상태. AI 아군 것은 예전 저장에 없을 수 있어 처음 볼 때 만든다 */
export function mstate(s: BattleState, who: MechanicOwner = 'player'): MechanicState {
  if (who === 'player' || !s.ally) return s.mechanic;
  return (s.ally.mechanic ??= { beacon: null, charge: 0 });
}

/** 장치를 가진 쪽 목록 (AI 아군이 있으면 둘) */
export function mechanicOwners(s: BattleState): MechanicOwner[] {
  return s.ally ? ['player', 'allyAI'] : ['player'];
}

/** 유닛이 어느 쪽 장치를 따르는가 (플레이어·AI 아군 병력이 아니면 null) */
export const ownerOf = (u: UnitState): MechanicOwner | null =>
  u.controller === 'player' || u.controller === 'allyAI' ? u.controller : null;

export type MechanicResult = { ok: true; /** 5.24 선로 깔기: 시작점만 정했다 (조준을 이어 간다) */ pending?: boolean } | { ok: false; reason: 'none' | 'range' | 'charge' | 'noTitan' | 'noTarget' };

/** 조준 미리보기 반경 (조준이 필요 없는 장치면 null) */
export function mechanicAimRadius(s: BattleState, who: MechanicOwner = 'player'): number | null {
  const m = mechanicOf(s, who);
  if (m?.type === 'dropBeacon') return m.impactRadius;
  if (m?.type === 'titanCannon') return m.radius;
  if (m?.type === 'biomass') return m.radius;
  if (m?.type === 'phaseGate') return m.radius;
  if (m?.type === 'reassemble') return m.radius;
  if (m?.type === 'solarLens') return lensAimRadius(s, who, m.radius); // 헬리아 교리는 반지름이 다르다 (옮긴 직후 반지름)
  if (m?.type === 'echoClone') return m.radius;
  if (m?.type === 'spawnNest') return m.creepStart;
  if (m?.type === 'rewind') return m.radius;
  if (m?.type === 'eclipse') return noxRadius(s, who, m.radius); // 녹스 교리는 반지름이 다르다
  if (m?.type === 'blizzard') return m.radius;
  if (m?.type === 'iceHunt') return m.radius;
  if (m?.type === 'magnet') return magDocOf(s, who) === 'pull' ? Math.max(m.radius, m.pullRadius + PULL_MORE) : m.radius; // 「끌어모으기」 교리: 끌어오는 둘레를 그린다
  if (m?.type === 'hostTakeover') return m.radius;
  if (m?.type === 'frostSanctum') return m.radius;
  if (m?.type === 'tideSpring') return m.radius;
  if (m?.type === 'furnace') return m.radius;
  if (m?.type === 'phaseDash') return m.width;
  if (m?.type === 'descent') return m.radius;
  if (m?.type === 'soulHarvest') return chaDocOf(s, who) === 'pour' ? POUR_RADIUS : m.radius; // 카론 「넋 쏟기」 교리: 더 넓다
  if (m?.type === 'burrowNet') return m.radius;
  if (m?.type === 'wailingBell') return oyBellMech(s, who, m).radius; // 오연 「상여 행렬」 교리: 더 넓다
  if (m?.type === 'echoStake') return m.radius;
  if (m?.type === 'bulkhead') return bulkWidth(s, m, who) / 2;
  if (m?.type === 'riftTrap') return mstate(s, who).riftExitMode ? 70 : m.radius;
  if (m?.type === 'ambushMark') return m.radius;
  if (m?.type === 'tentacle') return m.grabRadius;
  if (m?.type === 'droneSwarm') return 110;
  if (m?.type === 'railway') return 40;
  if (m?.type === 'verdict' || m?.type === 'study' || m?.type === 'placeSwap' || m?.type === 'deadeye') return m.pickRadius;
  if (m?.type === 'forge') return FORGE_PICK;
  if (m?.type === 'avalanche') return m.startRadius;
  if (m?.type === 'shed') return m.radius;
  if (m?.type === 'mirror') return ccDocOf(s, who) === 'wall' ? WALL_GUARD : m.guard; // 세실리아 「거울 성벽」 교리: 더 넓게 지킨다
  if (m?.type === 'garden') return m.healRadius;
  if (m?.type === 'stars') return 60;
  if (m?.type === 'vents' || m?.type === 'lullaby' || m?.type === 'gravity' || m?.type === 'medals') return m.radius;
  if (m?.type === 'mimic') { const t = mimicShape(s, who); return t.type === 'point' ? t.previewRadius : t.type === 'line' ? t.width / 2 : 120; }
  if (m?.type === 'pour') return m.pick;
  if (m?.type === 'wear') return m.pick;
  if (m?.type === 'coldRoom') return 30 + 30 * Math.sqrt(Math.max(1, coldOf(s, who).beds.length));
  if (m?.type === 'phalanx') return m.gather;
  if (m?.type === 'boltRod') return m.gather;
  if (m?.type === 'windCall') return tmDocOf(s, who) === 'eye' ? EYE.radius : m.width / 2;
  if (m?.type === 'sundial') return m.reach;
  if (m?.type === 'fieldBuild') return 60;
  if (m?.type === 'orbitalShip') { const k = shipPickOf(s, who); return k === 'barrage' ? m.barrage.spread : m[k].radius; }
  return null;
}

const MECH_FOE = new Set<CommanderMechanic['type']>(['titanCannon', 'blizzard', 'eclipse', 'gravity', 'lullaby', 'descent', 'tideSpring', 'tentacle', 'hostTakeover']);
const MECH_ALLY = new Set<CommanderMechanic['type']>(['biomass', 'echoClone', 'rewind', 'solarLens', 'frostSanctum', 'furnace', 'ambushMark', 'iceHunt']);
/** 교리가 받는 쪽을 바꾸는 장치 (광륜은 적을 태우고, 합창은 아군을 살린다…) */
const DOC_SIDE: Record<string, AimSide> = { hel_docHalo: 'foe', ska_docPack: 'foe', exm_docChoir: 'ally', mar_docCurrent: 'ally', mag_docForge: 'foe' };
/** 5.161 겨누는 동안 누구를 세어 보여 줄까 (원 하나로 닿는 상대를 알 수 있는 장치만) */
export function mechanicAimSide(s: BattleState): AimSide | undefined {
  const m = mechanicOf(s);
  if (!m) return undefined;
  if (m.type === 'orbitalShip') return shipPickOf(s, 'player') === 'barrage' ? 'foe' : 'ally';
  if (m.type === 'mimic') { const h = lastHeard(s); return h ? aimSide({ targeting: h.shape, effects: h.effects }) : undefined; } // 6.2 들은 스킬이 겨누는 쪽
  const byDoc = DOC_SIDE[s.loadout.doctrineId ?? ''];
  if (byDoc) return byDoc;
  if (m.type === 'gravity' && mstate(s, 'player').gravHeld) return undefined; // 던질 곳을 고르는 중
  if (m.type === 'rewind' && orrDocOf(s, 'player') === 'loop') return undefined; // 시간 고리는 나중에 들어온 병력에게 듣는다
  return MECH_FOE.has(m.type) ? 'foe' : MECH_ALLY.has(m.type) ? 'ally' : undefined;
}
/** 여기에 쓰면 실제로 받을 상대. 한 번에 받는 수가 정해진 장치는 그 수까지만 */
export function mechanicAimTargets(s: BattleState, pos: Vec2): UnitState[] {
  const m = mechanicOf(s), side = mechanicAimSide(s);
  if (!m || !side) return [];
  if (m.type === 'biomass') return mutableIn(s, pos, m.radius);
  if (m.type === 'mimic') { const t = mimicShape(s), dir = t.type === 'line' ? mimicDir(s, pos) : 0; return aimHits(s, { pos: mimicFrom(t, pos, dir), dir, targeting: t }, side); }
  if (m.type === 'echoClone') return echoSources(s, pos, m.radius).slice(0, m.maxClones);
  if (m.type === 'hostTakeover') return takeoverTargets(s, pos, m).slice(0, m.maxUnits).filter((u) => seen(s, u));
  if (m.type === 'ambushMark') return ambushTargets(s, pos, m.radius, 'player');
  if (m.type === 'magnet') return pullAllTargets(s, pos, m.pullRadius + PULL_MORE).filter((u) => seen(s, u));
  if (m.type === 'tentacle') { const e = grabTarget(s, pos, m.grabRadius); return e && seen(s, e) ? [e] : []; }
  if (m.type === 'rewind') {
    if (orrDocOf(s, 'player') === 'haste') return hasteTargets(s, pos, m.radius, 'player');
    const back = new Set(rewindTargets(s, pos, m).map((q) => q[0]));
    return s.units.filter((u) => u.hp > 0 && back.has(u.uid));
  }
  return aimHits(s, { pos, dir: 0, targeting: { type: 'point', previewRadius: mechanicAimRadius(s) ?? 0 } }, side);
}

/** 받을 상대의 수. 되감기는 쓰러졌다가 되살아날 병력까지 센다 */
export function mechanicAimTally(s: BattleState, pos: Vec2): number {
  const m = mechanicOf(s), n = mechanicAimTargets(s, pos).length;
  if (m?.type !== 'rewind' || orrDocOf(s, 'player') === 'haste') return n;
  return n + Math.min(m.maxRevive, rewindTargets(s, pos, m).length - n);
}

/** 이 지점에 장치를 쓸 수 있는가 (조준 중 초록/빨강 표시) */
export function mechanicTargetValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = mechanicOf(s, who);
  const st = mstate(s, who);
  const { width, height } = ctx.mission.map;
  if (pos.x < 0 || pos.y < 0 || pos.x > width || pos.y > height) return false;
  if (m?.type === 'dropBeacon') return nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'titanCannon') return st.charge >= 1 && titanInRange(s, m.unitId, m.range, pos, who) !== null;
  if (m?.type === 'biomass') return st.charge >= 1 && mutableIn(s, pos, m.radius, who).length > 0;
  if (m?.type === 'phaseGate') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'reassemble') return st.charge >= 1 && wrecksIn(s, pos, m.radius, who).length > 0;
  if (m?.type === 'solarLens') return st.charge >= 1 && lensMovable(s, who) && nearFriendly(s, ctx, pos, m.maxDistance, who); // 헬리아 「행군하는 빛」 교리는 옮길 수 없다
  if (m?.type === 'echoClone') return st.charge >= 1 && echoSources(s, pos, m.radius, who).length > 0;
  if (m?.type === 'spawnNest') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'rewind') {
    const od = orrDocOf(s, who); // 오르 교리: 시간 고리는 아군 곁 어디든, 앞당긴 시간은 병력이 있는 곳
    if (od === 'loop') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.radius, who) && !blockedAtPos(ctx, pos);
    if (od === 'haste') return st.charge >= 1 && hasteTargets(s, pos, m.radius, who).length > 0;
    return st.charge >= 1 && rewindTargets(s, pos, m, who).length > 0;
  }
  if (m?.type === 'eclipse') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'blizzard') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'iceHunt') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'magnet') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'frostSanctum') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'tideSpring') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'furnace') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who);
  if (m?.type === 'hostTakeover') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && takeoverTargets(s, pos, m, who).length > 0;
  if (m?.type === 'phaseDash') return st.charge >= 1 && dashLanding(s, ctx, m, pos, who) !== null;
  if (m?.type === 'descent') return st.charge >= 1 && !st.descent && descentLanding(s, ctx, m, pos, who) !== null;
  if (m?.type === 'burrowNet') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'wailingBell') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'echoStake') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'bulkhead') return bulkValid(s, ctx, m, pos, who);
  if (m?.type === 'riftTrap') return (st.riftExitMode || st.charge >= 1) && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'ambushMark') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && ambushTargets(s, pos, m.radius, who).length > 0;
  if (m?.type === 'tentacle') return st.charge >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'railway') return st.railFrom ? st.charge >= 1 : railStartValid(s, ctx, pos, who);
  if (m?.type === 'verdict') return (st.verdictCharges ?? 0) >= 1 && verdictTarget(s, ctx, m, pos, who) !== null;
  if (m?.type === 'avalanche') return avalancheValid(s, ctx, pos, who);
  if (m?.type === 'shed') return shedValid(s, pos, who);
  if (m?.type === 'mirror') return mirrorValid(s, ctx, pos, who);
  if (m?.type === 'garden') return gardenValid(s, ctx, pos, who);
  if (m?.type === 'vents') return ventValid(s, ctx, pos, who);
  if (m?.type === 'lullaby') return songValid(s, ctx, pos, who);
  if (m?.type === 'deadeye') return deadeyeValid(s, pos, who);
  if (m?.type === 'axeThrow') return axeValid(s, pos, who);
  if (m?.type === 'sporeFlock') return flockValid(s, ctx, pos, who);
  if (m?.type === 'boltRod') return rodValid(s, ctx, pos, who);
  if (m?.type === 'mimic') return st.charge >= 1;
  if (m?.type === 'pour') return pourValid(s, pos, who);
  if (m?.type === 'wear') return wearValid(s, pos, who);
  if (m?.type === 'coldRoom') return coldValid(s, m, pos, who);
  if (m?.type === 'phalanx') return phalanxValid(s, pos, who);
  if (m?.type === 'study') return studyValid(s, pos, who);
  if (m?.type === 'placeSwap') return swapValid(s, pos, who);
  if (m?.type === 'windCall') return windValid(s, ctx, pos, who);
  if (m?.type === 'aurora') return auroraValid(s, ctx, pos, who);
  if (m?.type === 'pilgrimage') return wayValid(s, ctx, pos, who);
  if (m?.type === 'medals') return medalValid(s, pos, who);
  if (m?.type === 'gravity') return gravValid(s, ctx, pos, who);
  if (m?.type === 'sundial') return dialValid(s, ctx, pos, who);
  if (m?.type === 'stars') return starValid(s, ctx, pos, who);
  if (m?.type === 'forge') { const u = forgeTargetAt(s, pos, who); return !!u && (st.forgeShards ?? 0) + 1e-9 >= forgeCostOf(s, who, m, u); }
  if (m?.type === 'droneSwarm') return st.charge >= 1 && !swarmUnit(s, who) && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'fieldBuild') return st.charge >= 1 && canPlaceFrame(s, who) && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
  if (m?.type === 'soulHarvest') return st.charge >= 1 && harvestInRange(s, m, pos, who) && (chaDocOf(s, who) === 'pour' ? pourReady(s, 'player') : harvestVictims(s, m, pos, who).length > 0); // 카론 「넋 쏟기」 교리: 넋만 있으면
  if (m?.type === 'orbitalShip') {
    const k = shipPickOf(s, who);
    if ((st.shipPower ?? 0) < m[k].cost) return false;
    return k === 'barrage' || nearFriendly(s, ctx, pos, m[k].maxDistance, who);
  }
  return false;
}

/** 3.37: 조준 중 '놓을 수 있는 곳'을 보여 줄 원들 (아군 병력·내 거점 둘레 maxDistance, 로건은 성채 사거리).
 *  거리 제한이 없는 장치(구역 안 대상을 고르는 것)는 null */
export function mechanicPlaceZones(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): Array<{ pos: Vec2; r: number }> | null {
  const m = mechanicOf(s, who);
  if (!m) return null;
  if (m.type === 'titanCannon') return livingTitans(s, m.unitId, who).map((t) => ({ pos: t.pos, r: m.range }));
  if (m.type === 'railway' && mstate(s, who).railFrom) return null; // 5.24 시작점을 고른 뒤엔 끝점은 어디든
  if (m.type === 'phaseDash') { const h = suitHero(s, m, who); return h ? [{ pos: h.pos, r: m.maxDistance }] : []; }
  if (m.type === 'deadeye') { const h = heroUnit(s, who); return h ? [{ pos: h.pos, r: deadeyeReach(s, m, who) }] : []; }
  if (m.type === 'bulkhead' || m.type === 'axeThrow') { const h = heroUnit(s, who); return h ? [{ pos: h.pos, r: m.maxDistance }] : []; }
  if (m.type === 'descent') { const h = suitHero(s, m, who); return h ? [{ pos: h.pos, r: m.maxDistance }] : []; }
  if (m.type === 'soulHarvest') { const h = suitHero(s, m, who); return h ? [{ pos: h.pos, r: m.castRange }] : []; }
  if (m.type === 'orbitalShip') {
    const k = shipPickOf(s, who);
    if (k === 'barrage') return null;
    const r = m[k].maxDistance;
    const zones = s.units.filter((u) => u.controller === who && u.hp > 0).map((u) => ({ pos: u.pos, r }));
    for (const p of ctx.mission.map.points) if (s.points[p.id]?.owner === 'player') zones.push({ pos: p.pos, r });
    return zones;
  }
  const d = m.type === 'dropBeacon' || m.type === 'phaseGate' || m.type === 'solarLens' || m.type === 'spawnNest' || m.type === 'eclipse' || m.type === 'blizzard' || m.type === 'iceHunt' || m.type === 'magnet' || m.type === 'hostTakeover' || m.type === 'frostSanctum' || m.type === 'tideSpring' || m.type === 'furnace'
    || m.type === 'burrowNet' || m.type === 'ambushMark' || m.type === 'tentacle' || m.type === 'fieldBuild' || m.type === 'wailingBell' || m.type === 'echoStake' || m.type === 'riftTrap' || m.type === 'droneSwarm' || m.type === 'railway' || m.type === 'verdict' || m.type === 'mirror' || m.type === 'garden' || m.type === 'stars' || m.type === 'vents' || m.type === 'lullaby' || m.type === 'sundial' || m.type === 'gravity' ? m.maxDistance : 0;
  if (!d) return null;
  const zones = s.units.filter((u) => u.controller === who && u.hp > 0).map((u) => ({ pos: u.pos, r: d }));
  for (const p of ctx.mission.map.points) if (s.points[p.id]?.owner === 'player') zones.push({ pos: p.pos, r: d });
  return zones;
}

/** 조준을 끝냈을 때: 신호기 설치 / 주포 발사 */
export function useMechanicAt(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): MechanicResult {
  const m = mechanicOf(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const mine = who === 'player';
  const used = () => { if (mine) st.uses = (st.uses ?? 0) + 1; };
  const cue = () => { if (mine) sound(s, 'ready'); };
  // 4.77 잡아 던지기: 화면 버튼은 조준 없이 쓰지만, 곳을 주면 그쪽으로 던진다
  if (m.type === 'brawl') { const r = useGrab(s, who, pos); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.114 도끼 던지기: 누른 곳에 꽂고, 꽂혀 있으면 조준 없이 되부른다
  if (m.type === 'axeThrow') { const r = useAxe(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; if (r.did === 'throw') { cue(); used(); } return { ok: true }; }
  // 5.113 탈 바꾸기: 조준 없이 바로 다음 탈로
  if (m.type === 'maskDance') { const r = changeMask(s, ctx, who); if (!r.ok) return { ok: false, reason: r.reason }; used(); return { ok: true }; }
  // 5.7 고철 집게 · 공중 급유선: 조준 없이 바로 쓴다
  if (m.type === 'scrapGrab') return useScrapGrab(s, who);
  if (m.type === 'tanker') return useTanker(s, who);
  // 5.15 천칭: 조준 없이 가득 찬 접시를 비운다
  if (m.type === 'scales') { const r = releaseScales(s, ctx, who); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.21 결정화 연쇄 (에반): 조준 없이 잠식된 적을 모두 터뜨린다
  if (m.type === 'crystalChain') { const r = releaseChain(s, ctx, who); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.101 패 펴기 (리코): 조준 없이 쥔 패를 모두 편다
  if (m.type === 'hand') { const r = layHand(s, ctx, who); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.34 층 바꾸기 (야누): 조준 없이 내 쌍둥이 병력 모두 층을 바꾼다
  if (m.type === 'phaseShift') { const r = useShift(s, ctx, who); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.23 번개 그물 (실라): 조준 없이 모든 실을 번개로 바꾼다
  if (m.type === 'lightningNet') { const r = releaseNet(s, who); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; }
  // 5.24 선로 깔기 (로코): 첫 번째로 누르면 시작점, 두 번째로 누르면 그 점까지 선로
  if (m.type === 'railway') { const r = pickRail(s, ctx, pos, who); return r.ok ? ('pending' in r ? { ok: true, pending: true } : { ok: true }) : { ok: false, reason: r.reason }; }
  // 5.31 판결 기입 (카논): 누른 곳 곁의 적 하나에 판결을 쓴다 (모아 둔 판결 하나)
  if (m.type === 'verdict') { const r = markVerdict(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); used(); return { ok: true }; }
  // 5.33 별의 용광로 (포르낙스): 누른 곳 곁의 내 병력 하나를 벼린다 (조각이 모자라면 charge)
  if (m.type === 'forge') { const r = forgeAt(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason === 'shards' ? 'charge' : r.reason === 'none' ? 'none' : 'noTarget' }; cue(); return { ok: true }; }
  // 5.35 눈사태 (그리다): 누른 쪽으로 눈덩이 (모아 둔 것 하나)
  if (m.type === 'avalanche') { const r = useAvalanche(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  // 5.38 탈피 (케흐트): 누른 곳 둘레의 다친 내 병력이 허물을 벗는다 (모아 둔 것 하나)
  if (m.type === 'shed') { const r = useShed(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  // 5.37 거울판 (세실리아): 누른 곳에 거울판 (모아 둔 것 하나)
  if (m.type === 'mirror') { const r = useMirror(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  // 5.84 격벽 내리기 (마르타): 벽을 세운다. 서 있으면 밀고 나간다
  if (m.type === 'bulkhead') { const r = useBulkhead(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  // 5.36 씨앗 심기 (루엔): 누른 곳에 씨앗 (모아 둔 것 하나)
  if (m.type === 'deadeye') {
    // 겨누는 동안의 누름은 흘려보내고, 쏘고 나면 조준을 이어 간다
    if (mstate(s, who).deadeye?.aim) return { ok: true, pending: true };
    const r = useDeadeye(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true, pending: true };
  }
  if (m.type === 'sporeFlock') { const r = sendFlock(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'boltDash') { const r = useDash(s, ctx, who); if (!r.ok) return { ok: false, reason: r.reason }; if (r.did === 'run') { cue(); used(); } return { ok: true }; }
  if (m.type === 'boltRod') { const r = plantRod(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'placeSwap') { const r = useSwap(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'study') { const r = callStudy(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'mimic') { const r = useMimic(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'pour') { const r = usePour(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason === 'few' ? 'noTarget' : r.reason }; cue(); return { ok: true }; }
  if (m.type === 'wear') { const r = useWear(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'coldRoom') { const r = useColdRoom(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'phalanx') { const r = callPhalanx(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'windCall') { const r = callWind(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'aurora') { const r = hangAurora(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'pilgrimage') { const r = startPilgrimage(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'medals') { const r = useMedal(s, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'gravity') { const r = useGravity(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'sundial') { const r = touchDial(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'lullaby') { const r = sing(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'vents') { const r = useVent(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'stars') { const r = useStar(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  if (m.type === 'garden') { const r = useSeed(s, ctx, pos, who); if (!r.ok) return { ok: false, reason: r.reason }; cue(); return { ok: true }; }
  // 5.32 박자 (토니카): 지도를 눌러 쓰지 않는다 (악장은 위쪽 띠에서 고른다)
  if (m.type === 'tempo' || m.type === 'writ') return { ok: false, reason: 'noTarget' };
  // 5.16 미로 출구: 충전 없이 언제든 옮길 수 있다 (옮기면 잠깐 잠긴다)
  if (m.type === 'riftTrap' && st.riftExitMode) {
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    if (!placeExit(s, m, pos, who)) return { ok: false, reason: 'none' };
    st.riftExitMode = false;
    used();
    return { ok: true };
  }
  if (m.type === 'burrowNet' || m.type === 'ambushMark' || m.type === 'tentacle' || m.type === 'fieldBuild' || m.type === 'wailingBell' || m.type === 'echoStake' || m.type === 'riftTrap' || m.type === 'droneSwarm') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    if (m.type === 'burrowNet' && !digMouth(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'ambushMark' && !markAmbush(s, m, pos, who)) return { ok: false, reason: 'noTarget' };
    if (m.type === 'tentacle' && !raiseTentacle(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'fieldBuild' && !placeFrame(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'wailingBell' && !placeBell(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'echoStake' && !placeStake(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'riftTrap' && !placeTrap(s, m, pos, who)) return { ok: false, reason: 'none' };
    if (m.type === 'droneSwarm' && !assembleSwarm(s, m, pos, who)) return { ok: false, reason: 'none' };
    st.charge = 0;
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'dropBeacon') {
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.beacon = { x: pos.x, y: pos.y };
    emit(s, 'ring', pos, mine ? ctx.theme.player : '#8ee05a', { life: 0.7, size: 70 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'titanCannon') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const titan = titanInRange(s, m.unitId, m.range, pos, who);
    if (!titan) return { ok: false, reason: livingTitans(s, m.unitId, who).length ? 'range' : 'noTitan' };
    const dist = Math.sqrt(dist2(titan.pos, pos)) || 1;
    s.projectiles.push({
      id: s.nextId++, ownerUid: titan.uid, side: 'player',
      from: { ...titan.pos }, pos: { ...titan.pos }, target: { ...pos }, targetUid: null, targetPointId: null,
      damage: m.damage, siegeMultiplier: 1.5,
      def: { style: 'shell', speed: dist / m.flightTime, color: '#fff2c0', trailLength: 40, splashRadius: m.radius, arc: true },
      progress: 0, trail: [], impacted: false, fade: 0,
    });
    st.charge = 0;
    titan.recoil = 1;
    titan.muzzleFlash = 0.12;
    emit(s, 'flash', titan.pos, '#ffffff', { life: 0.2, size: 80 });
    emit(s, 'smoke', titan.pos, '#6a7580', { count: 6, speed: 70, life: 1.2, size: 14, drag: 1 });
    if (mine) s.shake = Math.min(1, s.shake + 0.35);
    sound(s, 'shotHeavy', titan.pos);
    used();
    return { ok: true };
  }
  if (m.type === 'biomass') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const targets = mutableIn(s, pos, m.radius, who);
    if (!targets.length) return { ok: false, reason: 'range' };
    mutateUnits(s, targets, m.modifiers);
    st.charge = 0;
    emit(s, 'ring', pos, '#c58cff', { life: 0.9, size: m.radius * 2 });
    emit(s, 'smoke', pos, '#6b4a7a', { count: 10, speed: 60, life: 1.4, size: 18, drag: 1 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'phaseGate') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    // 베일 「수호기 관문」 교리: 땅에 세우지 않고 곁의 수호기를 관문으로 고른다 (veilDoc.ts)
    if (vlDocOf(s, who) === 'warden') {
      if (!pickWarden(s, st, pos, who)) return { ok: false, reason: 'noTarget' };
      st.charge = 0; cue(); used();
      return { ok: true };
    }
    const gates = st.gates ?? [];
    const old = gates[1];
    if (old) emit(s, 'ring', old, GATE_COLOR, { life: 0.5, size: m.radius * 2 });
    st.gates = [gates[0] ?? baseGate(ctx), { x: pos.x, y: pos.y }];
    st.charge = 0;
    if (vlDocOf(s, who) === 'leap') leapArmy(s, ctx, pos, who); // 베일 「집결 도약」 교리
    emit(s, 'ring', pos, GATE_COLOR, { life: 0.9, size: m.radius * 2.6 });
    emit(s, 'spark', pos, GATE_COLOR, { count: 14, speed: 120, life: 0.6, size: 3, drag: 2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'descent') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!suitHero(s, m, who)) return { ok: false, reason: 'noTarget' };
    if (st.descent || !startDescent(s, ctx, m, pos, who, st)) return { ok: false, reason: 'range' };
    st.charge = 0;
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'phaseDash') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const h = suitHero(s, m, who);
    if (!h) return { ok: false, reason: 'noTarget' };
    // 4.72 돌진 거리 밖: 그쪽으로 걸어가다 거리 안에 들면 돌진한다 (중간까지만 건너뛰지 않게)
    if (Math.hypot(pos.x - h.pos.x, pos.y - h.pos.y) > m.maxDistance + 1) {
      const foe = dashFoeAt(s, h, pos);
      const at = foe ? foe.pos : pos;
      st.dashPending = { x: at.x, y: at.y, uid: foe?.uid ?? null, until: s.time + DASH_WALK_LIMIT };
      h.order = { type: 'move', pos: { x: at.x, y: at.y } }; h.path = undefined; h.chaseUid = null;
      emit(s, 'ring', at, m.color ?? DASH_COLOR, { life: 0.6, size: 50 });
      cue();
      return { ok: true };
    }
    st.dashPending = null;
    const land = dashLanding(s, ctx, m, pos, who);
    if (!land) return { ok: false, reason: 'range' };
    const kills = phaseDash(s, ctx, m, h, land, who);
    st.charge = chargeAfterDash(s, st, who, kills, h); // 이온 「잇단 베기」 교리: 쓰러뜨렸으면 곧바로 다시 찬다
    dashChain(s, who, h, kills); // 케일 「연속 돌격」 교리: 쓰러뜨리면 다시 찬다
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'soulHarvest') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const h = suitHero(s, m, who);
    if (!h) return { ok: false, reason: 'noTitan' };
    if (!harvestInRange(s, m, pos, who)) return { ok: false, reason: 'range' };
    if (chaDocOf(s, who) === 'pour') { // 카론 「넋 쏟기」 교리: 병력을 바치지 않고 넋을 쏟는다
      if (!pourSouls(s, ctx, 'player', h, pos)) return { ok: false, reason: 'noTarget' };
      st.charge = 0; cue(); used();
      return { ok: true };
    }
    const victims = harvestVictims(s, m, pos, who);
    if (!victims.length) return { ok: false, reason: 'noTarget' };
    soulHarvest(s, ctx, m, h, pos, victims);
    st.charge = 0;
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'orbitalShip') {
    const k = shipPickOf(s, who);
    if ((st.shipPower ?? 0) < m[k].cost) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    callShip(s, m, k, pos, who);
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'echoClone') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const src = echoSources(s, pos, m.radius, who).slice(0, m.maxClones);
    if (!src.length) return { ok: false, reason: 'range' };
    // 리엔 교리: 남는 메아리는 사라지지 않고, 겹울림은 병력마다 둘씩 (rienDoc.ts)
    const rMods = rieCloneMods(s, who, m.modifiers), rLife = rieCloneLife(s, who, m.duration);
    const made = cloneUnits(s, src, rMods, rLife, who);
    if (rieDocOf(s, who) === 'chorus') made.push(...cloneUnits(s, src, rMods, rLife, who, Math.PI));
    rieAfterClone(s, made, who);
    st.charge = 0;
    emit(s, 'ring', pos, ECHO_COLOR, { life: 0.9, size: m.radius * 2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'solarLens') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.lens = { x: pos.x, y: pos.y };
    lensMoved(s, st, who); // 헬리아 교리 (heliaDoc.ts)
    st.charge = 0;
    emit(s, 'flash', pos, SUN_COLOR, { life: 0.3, size: m.radius * 1.4 });
    emit(s, 'ring', pos, SUN_COLOR, { life: 0.8, size: m.radius * 2.2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'magnet') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    const r = fireMagnet(s, ctx, m, pos, who);
    st.magnetUses = (st.magnetUses ?? 0) + 1;
    st.magnetLast = { builds: r.builds, pulled: r.pulled, scrap: r.scrap };
    st.charge = 0;
    if (mine) s.shake = Math.min(1, s.shake + 0.25);
    sound(s, 'baseHit', pos);
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'eclipse') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.eclipse = castEclipse(s, who, pos, m.radius, m.duration); // 녹스 교리 (noxDoc.ts)
    st.charge = 0;
    emit(s, 'ring', pos, ECLIPSE_COLOR, { life: 0.9, size: (st.eclipse.r ?? m.radius) * 2.2 });
    emit(s, 'smoke', pos, '#1a1622', { count: 14, speed: 90, life: 1.6, size: 26, drag: 1 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'frostSanctum') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    if (fortOn(s, who)) fortMove(s, m, st.sanctum); // 린네아 「얼음 요새」 교리: 옮겨 세우면 옛 자리의 적이 얼어붙는다
    st.sanctum = { x: pos.x, y: pos.y, until: s.time + m.duration };
    st.charge = 0;
    emit(s, 'ring', pos, SANCTUM_COLOR, { life: 0.8, size: m.radius * 2.2 });
    emit(s, 'spark', pos, '#ffffff', { count: 16, speed: 120, life: 0.7, size: 2.5 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'furnace') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.furnace = { x: pos.x, y: pos.y, until: s.time + m.duration, next: s.time + 0.5 };
    st.charge = 0;
    emit(s, 'ring', pos, FURNACE_COLOR, { life: 0.8, size: m.radius * 2.2 });
    emit(s, 'ember', pos, '#ffb347', { count: 22, speed: 150, life: 0.9, size: 3 });
    emit(s, 'smoke', pos, '#4a3a30', { count: 6, speed: 60, life: 1.2, size: 14, drag: 2 });
    sound(s, 'boomSmall', pos);
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'tideSpring') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.spring = { x: pos.x, y: pos.y, until: s.time + m.duration, next: s.time + 0.6 };
    st.charge = 0;
    emit(s, 'ring', pos, SPRING_COLOR, { life: 0.8, size: m.radius * 2.2 });
    emit(s, 'spark', pos, '#e6fbff', { count: 20, speed: 150, life: 0.8, size: 2.5 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'hostTakeover') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    takeOver(s, ctx, takeoverTargets(s, pos, m, who).slice(0, m.maxUnits), m.modifiers, m.duration, who);
    st.charge = 0;
    emit(s, 'ring', pos, HOST_COLOR, { life: 0.9, size: m.radius * 2.2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'iceHunt') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.hunt = { x: pos.x, y: pos.y, until: s.time + m.duration };
    st.charge = 0;
    emit(s, 'ring', pos, HUNT_COLOR, { life: 0.7, size: m.radius * 2.2 });
    emit(s, 'spark', pos, '#ffffff', { count: 18, speed: 160, life: 0.6, size: 2.5 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'blizzard') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.blizzard = { x: pos.x, y: pos.y, from: s.time, until: s.time + borStormDuration(s, who, m.duration) }; // 보레아 「눈보라 행군」 교리: 오래 간다
    st.charge = 0;
    emit(s, 'ring', pos, BLIZZARD_COLOR, { life: 0.9, size: m.radius * 2.2 });
    emit(s, 'smoke', pos, '#dff4ff', { count: 16, speed: 110, life: 1.4, size: 22, drag: 1 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'rewind') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    // 오르 교리 (orrDoc): 시간 고리를 펴거나, 시간을 앞당긴다
    const od = orrDocOf(s, who);
    if (od === 'loop' || od === 'haste') {
      if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
      if (od === 'loop') openLoop(s, pos, m.radius); else hasteZone(s, pos, m.radius, who);
      st.charge = 0;
      cue();
      used();
      return { ok: true };
    }
    const maxRevive = od === 'shatter' ? 0 : m.maxRevive; // 「깨진 시간」: 쓰러진 병력은 되살리지 못한다
    const list = rewindTargets(s, pos, m, who);
    if (!list.length) return { ok: false, reason: 'range' };
    let revived = 0;
    for (const [uid, defId, x, y, hp, sh] of list) {
      const u = s.units.find((o) => o.uid === uid && o.hp > 0);
      const at = blockedAtPos(ctx, { x, y }) ? null : { x, y };
      if (u) {
        if (at && u.siegeState === 'mobile') { emit(s, 'ring', u.pos, REWIND_COLOR, { life: 0.35, size: u.radius * 2 }); u.pos = at; u.path = undefined; holdHere(u); }
        u.hp = Math.min(u.stats.maxHp, Math.max(u.hp, hp));
        u.shield = Math.min(u.stats.maxShield ?? 0, Math.max(u.shield, sh));
        u.slowUntil = 0;
      } else {
        if (revived >= maxRevive || !at) continue;
        const c = spawnUnit(s, defId, 'player', who, at);
        if (!c) continue;
        c.hp = Math.min(c.stats.maxHp, hp); c.shield = Math.min(c.stats.maxShield ?? 0, sh);
        revived++;
        emit(s, 'spark', at, REWIND_COLOR, { count: 10, speed: 100, life: 0.5, size: 3, drag: 2 });
      }
      emit(s, 'ring', at ?? pos, REWIND_COLOR, { life: 0.5, size: 26 });
    }
    st.hist = [];
    st.charge = 0;
    emit(s, 'ring', pos, REWIND_COLOR, { life: 1.0, size: m.radius * 2 });
    emit(s, 'flash', pos, REWIND_COLOR, { life: 0.25, size: m.radius * 1.2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'spawnNest') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    if (!mechanicTargetValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    const nest = spawnUnit(s, m.nestId, 'player', 'defense', pos);
    if (!nest) return { ok: false, reason: 'none' };
    nest.nextSpawnAt = s.time + m.spawnEvery * 0.4;
    const list = liveNests(s, who);
    list.push(nest.uid);
    // 너무 많으면 가장 오래된 둥지가 시든다 (궁극기로 솟은 둥지는 세지 않는다)
    const ultN = new Set(st.ultNests ?? []);
    const own = list.filter((id) => !ultN.has(id));
    while (own.length > m.maxNests) {
      const id = own.shift()!;
      const old = s.units.find((u) => u.uid === id);
      if (old) { old.expireAt = s.time; emit(s, 'smoke', old.pos, NEST_DARK, { count: 6, speed: 40, life: 1.2, size: 16, drag: 1 }); }
      list.splice(list.indexOf(id), 1);
    }
    st.nests = list;
    st.charge = 0;
    emit(s, 'ring', pos, NEST_COLOR, { life: 0.9, size: m.creepStart * 2 });
    emit(s, 'smoke', pos, NEST_DARK, { count: 10, speed: 70, life: 1.3, size: 18, drag: 1 });
    emit(s, 'spark', pos, NEST_COLOR, { count: 12, speed: 120, life: 0.5, size: 3, drag: 2 });
    cue();
    used();
    return { ok: true };
  }
  if (m.type === 'reassemble') {
    if (st.charge < 1) return { ok: false, reason: 'charge' };
    const picked = wrecksIn(s, pos, m.radius, who).slice(0, m.maxUnits);
    if (!picked.length) return { ok: false, reason: 'range' };
    for (const w of picked) {
      const u = spawnUnit(s, w.defId, 'player', who, w.pos);
      if (!u) continue;
      u.hp = u.stats.maxHp * m.hpFraction;
      emit(s, 'spark', w.pos, SCRAP_COLOR, { count: 10, speed: 110, life: 0.5, size: 3, drag: 2 });
      emit(s, 'ring', w.pos, SCRAP_COLOR, { life: 0.5, size: u.radius * 3 });
    }
    const gone = new Set(picked);
    st.wrecks = (st.wrecks ?? []).filter((w) => !gone.has(w));
    st.charge = 0;
    emit(s, 'ring', pos, SCRAP_COLOR, { life: 0.9, size: m.radius * 2 });
    cue();
    used();
    return { ok: true };
  }
  return { ok: false, reason: 'none' };
}

/* ───────────── 4.49 궁극기가 빌려 쓰는 고유 장치 규칙 ───────────── */

/** 5.4 대변이: 이미 변이한 병력이 받는 강화의 key */
export const ULT_SURGE_KEY = 'ultSurge';

/** instant: 고치 없이 곧바로 다 자란 몸으로 (변태가 이미 끝난 것으로 적는다) */
function mutateUnits(s: BattleState, targets: UnitState[], modifiers: StatModifier[], instant = false): void {
  for (const u of targets) {
    const def = unitById.get(u.defId)!;
    u.buffs.push({ key: MUTATION_KEY, until: PERMANENT, since: instant ? s.time - MORPH_TIME : s.time, modifiers });
    u.vel.x = 0; u.vel.y = 0;
    refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    u.hp = u.stats.maxHp;
    emit(s, 'ring', u.pos, '#c58cff', { life: 0.6, size: u.radius * 3 });
  }
}

export function takeOver(s: BattleState, ctx: BattleCtx, targets: UnitState[], modifiers: StatModifier[], duration: number, who: MechanicOwner, hop = false): number {
  let n = 0;
  for (const e of targets) {
    const ratio = Math.max(0.05, e.hp / Math.max(1, e.stats.maxHp));
    const at = { x: e.pos.x, y: e.pos.y };
    // 위상 회피·방어막에 막히지 않게 걷어 내고 쓰러뜨린다 (처치로 센다)
    e.shield = 0; e.phaseReadyAt = s.time + 999;
    damageUnit(s, ctx, e, 1e9, null, 999);
    if (e.hp > 0) continue;
    const c = spawnUnit(s, e.defId, 'player', who, at);
    if (!c) continue;
    c.echo = true; c.infested = true; c.expireAt = s.time + duration;
    c.buffs.push({ key: HOST_KEY, until: PERMANENT, modifiers });
    const def = unitById.get(c.defId);
    if (def) refreshUnitStats(c, def, s.modifiers[who], s.time);
    c.hp = c.stats.maxHp * ratio; c.shield = 0;
    if (who === 'player') onHostTaken(s, c, hop); // 베스파 교리: 숙주 갈아타기·길들인 숙주
    emit(s, 'ring', at, HOST_COLOR, { life: 0.6, size: c.radius * 3.4 });
    emit(s, 'smoke', at, '#7a2a55', { count: 6, speed: 60, life: 1, size: c.radius, drag: 1 });
    n++;
  }
  return n;
}

function cloneUnits(s: BattleState, src: UnitState[], modifiers: StatModifier[], duration: number, who: MechanicOwner, angOff = 0): UnitState[] {
  const made: UnitState[] = [];
  for (const o of src) {
    const a = (o.uid * 2.399) % (Math.PI * 2) + angOff;
    const at = { x: o.pos.x + Math.cos(a) * (o.radius * 2 + 8), y: o.pos.y + Math.sin(a) * (o.radius * 2 + 8) };
    const c = spawnUnit(s, o.defId, 'player', who, at, o.order.type === 'idle' ? { type: 'idle' } : { ...o.order });
    if (!c) continue;
    c.echo = true; c.expireAt = s.time + duration;
    c.buffs.push({ key: ECHO_KEY, until: PERMANENT, modifiers });
    const def = unitById.get(c.defId);
    if (def) refreshUnitStats(c, def, s.modifiers[who], s.time);
    c.hp = c.stats.maxHp; c.shield = c.stats.maxShield ?? 0;
    emit(s, 'ring', at, ECHO_COLOR, { life: 0.45, size: c.radius * 3 });
    made.push(c);
  }
  return made;
}

export const STASIS_COLOR = '#a8c8ff';
/** 4.78 시간 정지 상향: 풀릴 때 피해 배율, 넘친 피해가 튀는 반경, 원 안 내 병력 공격 속도 */
export const STASIS_RELEASE_MUL = 1.4;
export const STASIS_SPLASH_R = 100;
export const STASIS_HASTE = 0.3;

/** 4.50 시간 정지가 풀린 적: 모아 둔 피해를 한꺼번에 받는다 (매 틱 updateUlt 에서) */
export function releaseStasis(s: BattleState, ctx: BattleCtx): void {
  for (const u of s.units) {
    if (u.stasisUntil === undefined || s.time < u.stasisUntil) continue;
    const bank = u.stasisBank ?? 0;
    u.stasisUntil = undefined; u.stasisBank = undefined;
    if (u.hp <= 0 || bank <= 0) continue;
    emit(s, 'flash', u.pos, STASIS_COLOR, { life: 0.2, size: u.radius * 3 });
    emit(s, 'ring', u.pos, '#ffffff', { life: 0.4, size: u.radius * 3 });
    const total = bank * STASIS_RELEASE_MUL;
    const over = total - (u.hp + (u.shield ?? 0));
    damageUnit(s, ctx, u, total, null, 0);
    // 넘친 피해: 곁의 적들에게 나눠 튕긴다 (아직 멈춰 있는 적이면 그 적의 몫에 쌓여 이어서 터진다)
    if (over > 0) {
      const near = s.units.filter((o) => o !== u && o.hp > 0 && o.side === u.side && dist2(o.pos, u.pos) <= (STASIS_SPLASH_R + o.radius) ** 2);
      if (!near.length) continue;
      emit(s, 'ring', u.pos, STASIS_COLOR, { life: 0.5, size: STASIS_SPLASH_R * 2 });
      for (const o of near) damageUnit(s, ctx, o, over / near.length, null, 0);
    }
  }
}

/** 지도 전체를 덮는 원 (가운데와 반지름) */
function wholeMap(ctx: BattleCtx): { x: number; y: number; r: number } {
  const { width, height } = ctx.mission.map;
  return { x: width / 2, y: height / 2, r: Math.hypot(width, height) / 2 + 60 };
}

/**
 * 궁극기 전용 동작. 그 사령관의 고유 장치 규칙(수치)을 빌려 크게 쓴다.
 * 고유 장치가 맞지 않으면(데이터 실수) 아무것도 하지 않고 0 을 돌려준다. 돌려주는 값은 영향을 받은 수(시험용).
 */
export function ultSpecial(s: BattleState, ctx: BattleCtx, sp: UltSpecial, pos: Vec2, who: MechanicOwner): number {
  const m = mechanicOf(s, who);
  const st = mstate(s, who);
  if (sp.kind === 'mutate' && m?.type === 'biomass') {
    const t = mutableIn(s, pos, sp.global ? 1e6 : sp.radius, who);
    mutateUnits(s, t, m.modifiers, sp.instant);
    // 5.4 이미 변이한 병력: 체력을 모두 채우고 잠시 더 강해진다 (예전엔 아무 일도 없어 헛방이 되었다)
    let n = t.length;
    if (sp.surge) {
      const r2 = sp.global ? Infinity : sp.radius * sp.radius;
      const fresh = new Set(t);
      for (const u of s.units) {
        if (fresh.has(u) || u.controller !== who || u.hp <= 0 || dist2(u.pos, pos) > r2) continue;
        if (!u.buffs.some((b) => b.key === MUTATION_KEY)) continue;
        const def = unitById.get(u.defId);
        if (!def?.tags.includes('bio')) continue;
        u.buffs = u.buffs.filter((b) => b.key !== ULT_SURGE_KEY);
        u.buffs.push({ key: ULT_SURGE_KEY, until: s.time + sp.surge.duration, modifiers: sp.surge.modifiers });
        refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
        u.hp = u.stats.maxHp;
        emit(s, 'ring', u.pos, '#d8b84a', { life: 0.6, size: u.radius * 3.4 });
        n++;
      }
    }
    return n;
  }
  if (sp.kind === 'takeover' && m?.type === 'hostTakeover') {
    return takeOver(s, ctx, takeoverTargets(s, pos, { radius: sp.radius, hpCap: sp.hpCap }, who).slice(0, sp.maxUnits), m.modifiers, sp.duration, who);
  }
  if (sp.kind === 'echoAll' && m?.type === 'echoClone') {
    const src = echoSources(s, pos, 1e6, who).slice(0, sp.maxClones);
    const mods = sp.attackBonus ? [...m.modifiers, { stat: 'attackDamage' as const, op: 'mul' as const, value: sp.attackBonus }] : m.modifiers;
    cloneUnits(s, src, mods, sp.duration, who);
    return src.length;
  }
  if (sp.kind === 'eclipse' && m?.type === 'eclipse') {
    st.ultEclipse = { ...wholeMap(ctx), until: s.time + sp.duration, dur: sp.duration };
    return 1;
  }
  if (sp.kind === 'hunt' && m?.type === 'iceHunt') {
    st.ultHunt = { ...wholeMap(ctx), until: s.time + sp.duration, dur: sp.duration };
    return 1;
  }
  if (sp.kind === 'siegeAll') {
    const ctl: Controller = who;
    const ids = s.units.filter((u) => u.controller === ctl && u.hp > 0 && unitById.get(u.defId)?.siege
      && (u.siegeState === 'mobile' || u.siegeState === 'packing')).map((u) => u.uid);
    return ids.length ? toggleSiege(s, ids, ctl) : 0;
  }
  if (sp.kind === 'procession') {
    // 망령 규칙(에코 고유 장치)의 수치를 빌린다. 에코가 아니면 기본값. 망령 수 상한에는 넣지 않는다(다른 표식)
    const mods = m?.type === 'raiseDead' ? m.modifiers : [];
    const hpf = m?.type === 'raiseDead' ? m.hpFraction : 0.6;
    const list = (s.ultFallen ?? []).slice(0, sp.count);
    list.forEach((f, i) => {
      const a = i * 2.399, r = 30 + 22 * Math.sqrt(i);
      const at = { x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r };
      if (blockedAtPos(ctx, at)) return;
      const c = spawnUnit(s, f.defId, 'player', who, at);
      if (!c) return;
      c.echo = true; c.expireAt = s.time + sp.duration;
      c.buffs.push({ key: 'ult_procession', until: PERMANENT, modifiers: mods });
      const def = unitById.get(c.defId);
      if (def) refreshUnitStats(c, def, s.modifiers[who], s.time);
      c.hp = c.stats.maxHp * hpf; c.shield = c.stats.maxShield ?? 0;
      emit(s, 'ring', at, ECHO_COLOR, { life: 0.7, size: c.radius * 3.4 });
      emit(s, 'smoke', at, '#4a3e66', { count: 6, speed: 50, life: 1.2, size: c.radius, drag: 1 });
    });
    return list.length;
  }
  if (sp.kind === 'scrapGiant') {
    // 지도 위 잔해(재조립 장치가 남긴 것)를 모두 끌어모은다. 잔해가 없어도 기본 크기 거인은 선다
    const all = st.wrecks ?? [];
    const n = Math.min(sp.maxWrecks, all.length);
    for (const w of all) {
      const a = Math.atan2(pos.y - w.pos.y, pos.x - w.pos.x);
      emit(s, 'debris', w.pos, '#8a7a62', { count: 4, speed: 220, life: 0.7, size: 3, dir: a, spread: 0.4 });
    }
    st.wrecks = [];
    const g = spawnUnit(s, sp.unitId, 'player', who, pos);
    if (!g) return 0;
    g.expireAt = s.time + sp.life;
    g.buffs.push({ key: 'ult_scrapGiant', until: PERMANENT, modifiers: [
      { stat: 'maxHp', op: 'mul', value: 0.5 + sp.hpPer * n },
      { stat: 'attackDamage', op: 'mul', value: 0.3 + sp.dmgPer * n },
    ] });
    const def = unitById.get(g.defId);
    if (def) refreshUnitStats(g, def, s.modifiers[who], s.time);
    g.hp = g.stats.maxHp;
    g.radius *= 1.4 + sp.sizePer * n;
    emit(s, 'ring', pos, SCRAP_COLOR, { life: 1, size: g.radius * 5 });
    emit(s, 'debris', pos, '#8a7a62', { count: 18, speed: 160, life: 1, size: 4 });
    return n;
  }
  if (sp.kind === 'stasis') {
    const mySide = 'player';
    let n = 0;
    for (const u of s.units) {
      if (u.hp <= 0 || u.side === mySide || dist2(u.pos, pos) > (sp.radius + u.radius) ** 2) continue;
      const tags = unitById.get(u.defId)?.tags ?? [];
      const sec = tags.includes('boss') ? sp.bossSeconds ?? sp.seconds * 0.4 : sp.seconds;
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
      u.cooldown = Math.max(u.cooldown, sec);
      u.vel.x = 0; u.vel.y = 0;
      u.stasisUntil = s.time + sec; u.stasisBank = u.stasisBank ?? 0;
      emit(s, 'ring', u.pos, STASIS_COLOR, { life: Math.min(1, sec), size: u.radius * 2.6 });
      n++;
    }
    // 우리 시간은 빨라진다: 원 안의 내 병력 공격 속도 +30%
    const haste: StatModifier[] = [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + STASIS_HASTE) - 1 }];
    for (const u of s.units) {
      if (u.hp <= 0 || u.side !== mySide || dist2(u.pos, pos) > (sp.radius + u.radius) ** 2) continue;
      const def = unitById.get(u.defId);
      if (!def || def.tags.includes('structure')) continue;
      u.buffs = u.buffs.filter((b) => b.key !== 'stasisHaste');
      u.buffs.push({ key: 'stasisHaste', until: s.time + sp.seconds, modifiers: haste });
      refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
    emit(s, 'ring', pos, STASIS_COLOR, { life: 1, size: sp.radius * 2 });
    return n;
  }
  if (sp.kind === 'greatBurrow') return greatBurrow(s, ctx, pos, who, sp);
  if (sp.kind === 'bloodTrail') return bloodTrail(s, pos, sp);
  if (sp.kind === 'tentacles') return raiseTentacles(s, ctx, pos, who, sp.count, sp.radius, sp.life);
  if (sp.kind === 'nest' && m?.type === 'spawnNest') {
    const nest = spawnUnit(s, m.nestId, 'player', 'defense', pos);
    if (!nest) return 0;
    // 점막이 처음부터 다 퍼진 채로 솟는다. 둥지 수 상한을 넘겨도 다른 둥지를 시들게 하지 않는다
    nest.spawnedAt = s.time - m.creepGrow;
    nest.nextSpawnAt = s.time + 0.5;
    nest.expireAt = s.time + sp.life;
    st.nests = [...(st.nests ?? []), nest.uid];
    st.ultNests = [...(st.ultNests ?? []).filter((id) => s.units.some((u) => u.uid === id && u.hp > 0)), nest.uid];
    emit(s, 'ring', pos, NEST_COLOR, { life: 1.1, size: m.creepRadius * 2 });
    return 1;
  }
  return 0;
}

export function clearBeacon(s: BattleState, who: MechanicOwner = 'player'): void { mstate(s, who).beacon = null; }

/* ───────────── 강하 ───────────── */

/** 생산 완료 시 호출. 강하로 처리했으면 true (기지 앞 배치 생략) */
export function tryDropProduced(s: BattleState, unitId: Id, who: MechanicOwner = 'player', home?: Vec2): boolean {
  const m = mechanicOf(s, who);
  const def = unitById.get(unitId);
  if (m?.type === 'spawnNest' && def?.tags.includes('bio')) return hatchAtNest(s, unitId, who, home);
  if (m?.type === 'burrowNet') return emergeProduced(s, unitId, who, home);
  if (m?.type === 'railway') return ferryProduced(s, unitId, who, home, trackOf(s, who)); // 로코 「수송 열차」 교리
  if (m?.type === 'titanCannon' && who === 'player' && forwardDeploy(s, unitId, home)) return true; // 로건 「전진 거점」 교리
  const b = mstate(s, who).beacon;
  // 발키리 교리 (일제 강하·직격 강하): 플레이어 주력만
  if (who === 'player' && m?.type === 'dropBeacon' && def?.deployMode === 'dropPod' && vkDoctrine(s) && vkDropProduced(s, m, unitId)) return true;
  if (m?.type !== 'dropBeacon' || def?.deployMode !== 'dropPod' || !b) return false;
  const pos = { x: b.x + randRange(s, -40, 40), y: b.y + randRange(s, -40, 40) };
  s.drops.push({ unitId, pos, at: s.time + m.dropDelay, total: m.dropDelay, ...(who === 'player' ? {} : { who }) });
  return true;
}

function landDrops(s: BattleState, ctx: BattleCtx): void {
  // 발키리 교리: 궤도에 올라간 병사·모인 일제 강하를 내린다
  const vm = mechanicOf(s, 'player');
  if (vm?.type === 'dropBeacon' && vkDoctrine(s)) updateVkDoc(s, ctx, vm);
  if (!s.drops.length) return;
  const keep: typeof s.drops = [];
  for (const d of s.drops) {
    if (d.at > s.time) { keep.push(d); continue; }
    const who = d.who ?? 'player';
    const m = mechanicOf(s, who);
    if (m?.type !== 'dropBeacon') continue;
    // 착지 순간 근처에 아군이 없으면(전선이 무너짐) 기지 앞으로
    let pos = d.pos;
    if (!nearFriendly(s, ctx, pos, m.maxDistance, who)) {
      const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
      if (base) pos = { x: base.pos.x + randRange(s, -40, 40), y: base.pos.y + base.radius + 30 };
    }
    const u = spawnUnit(s, d.unitId, 'player', who, pos);
    if (!u) continue;
    damageArea(s, ctx, 'player', pos, m.impactRadius, m.impactDamage, 1, u.uid);
    explosionFx(s, pos, m.impactRadius, ctx.theme.player);
    if (d.vk) vkLanded(s, ctx, d, u);
  }
  s.drops = keep;
}

/* ───────────── 공성 모드 ───────────── */

/** 선택한 유닛 중 공성 가능한 수 / 이미 공성 중인 수 (버튼 표시용) */
export function siegeSummary(s: BattleState, uids: Iterable<number>): { capable: number; sieged: number } {
  const set = new Set(uids);
  let capable = 0, sieged = 0;
  for (const u of s.units) {
    if (!set.has(u.uid) || u.controller !== 'player' || !unitById.get(u.defId)?.siege) continue;
    capable++;
    if (u.siegeState === 'sieged' || u.siegeState === 'deploying') sieged++;
  }
  return { capable, sieged };
}

/** 선택한 공성 가능 유닛을 전개 또는 해제. 하나라도 이동 상태면 모두 전개, 전부 공성 중이면 모두 해제 */
export function toggleSiege(s: BattleState, uids: Iterable<number>, controller: Controller = 'player'): number {
  const set = new Set(uids);
  const units = s.units.filter((u) => set.has(u.uid) && u.controller === controller && unitById.get(u.defId)?.siege);
  if (!units.length) return 0;
  const deploy = units.some((u) => u.siegeState === 'mobile' || u.siegeState === 'packing');
  if (deploy && controller === 'player') s.mechanic.uses = (s.mechanic.uses ?? 0) + 1; // 안내용: 플레이어만 센다
  for (const u of units) {
    const t = unitById.get(u.defId)!.siege!.deployTime;
    if (deploy && (u.siegeState === 'mobile' || u.siegeState === 'packing')) {
      u.siegeState = 'deploying'; u.siegeTimer = t; u.order = { type: 'idle' }; u.pendingOrder = null;
    } else if (!deploy && (u.siegeState === 'sieged' || u.siegeState === 'deploying')) {
      startPacking(s, u, t, null);
    }
  }
  return units.length;
}

/** 공성 중인 유닛이 이동·공격 명령을 받으면: 해제 후 실행. 처리했으면 true */
export function deferIfSieged(s: BattleState, u: UnitState, order: UnitOrder): boolean {
  if (u.siegeState === 'mobile') return false;
  const t = unitById.get(u.defId)?.siege?.deployTime ?? 1;
  if (u.siegeState === 'packing') u.pendingOrder = order;
  else startPacking(s, u, t, order);
  return true;
}

function startPacking(s: BattleState, u: UnitState, t: number, after: UnitOrder | null): void {
  const wasSieged = u.siegeState === 'sieged';
  u.siegeState = 'packing';
  u.siegeTimer = wasSieged ? t : Math.min(t, t - u.siegeTimer); // 전개 도중 취소면 진행한 만큼만 되돌림
  u.pendingOrder = after;
  // 해제를 시작하는 순간 공성 보너스는 사라진다
  u.buffs = u.buffs.filter((b) => b.key !== SIEGE_KEY);
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

function updateSiege(s: BattleState, ctx: BattleCtx, dt: number): void {
  for (const u of s.units) {
    if (u.siegeState === 'mobile' || u.siegeState === 'sieged') continue;
    u.vel.x = 0; u.vel.y = 0;
    u.cooldown = Math.max(u.cooldown, 0.1); // 전환 중에는 쏘지 못함
    u.siegeTimer -= dt / siegeTimeMul(s, u); // 아이언클레드 「급속 전개」 교리: 빨리 펴고 접는다
    if (u.siegeTimer > 0) continue;
    const def = unitById.get(u.defId);
    if (!def?.siege) { u.siegeState = 'mobile'; continue; }
    if (u.siegeState === 'deploying') {
      u.siegeState = 'sieged';
      u.buffs.push({ key: SIEGE_KEY, until: PERMANENT, modifiers: [...siegeMods(s, u, def), { stat: 'moveSpeed', op: 'mul', value: -1 }] });
      siegeSwitched(s, u, true);
      emit(s, 'ring', u.pos, ctx.theme.player, { life: 0.5, size: u.radius * 2.6 });
      sound(s, 'baseHit', u.pos);
    } else {
      u.siegeState = 'mobile';
      if (u.pendingOrder) { u.order = u.pendingOrder; u.pendingOrder = null; }
      siegeSwitched(s, u, false);
    }
    refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 매 틱 ───────────── */

/** 4.85 장치 예열 연구: 한 틱 동안 오른 충전량을 배율만큼 키운다 (장치마다 충전 방식이 달라 바깥에서 한 번에) */
export function mechChargeMul(s: BattleState, who: MechanicOwner): number {
  return resolveGlobal('mechCharge', 1, s.modifiers[who]);
}

/** 5.159 설명 카드용: 연구·교리까지 붙은 실제 충전 시간(초). 충전 시간이 없는 장치는 null */
export function rechargeSeconds(s: BattleState, who: MechanicOwner = 'player'): number | null {
  const m = mechanicOf(s, who), base = (m as { recharge?: unknown } | undefined)?.recharge;
  if (!m || typeof base !== 'number') return null;
  const doc = m.type === 'echoClone' ? rieRechargeMul(s, who) : m.type === 'rewind' ? orrRechargeMul(s, who) : m.type === 'magnet' ? magRechargeMul(s, who)
    : m.type === 'eclipse' ? noxRechargeMul(s, who) : m.type === 'hostTakeover' ? hostRechargeMul(s, who) : m.type === 'bulkhead' ? bulkRecharge(s, who)
    : m.type === 'phaseShift' ? jnRechargeMul(s, who) : m.type === 'mirror' ? 1 / ccRechargeMul(s, who) : m.type === 'phaseDash' ? ionRechargeMul(s, who)
    : m.type === 'phaseGate' ? vlRechargeMul(s, who) : m.type === 'solarLens' ? lensRechargeMul(s, who) : m.type === 'reassemble' ? grtRechargeMul(s, who)
    : m.type === 'mimic' ? mimicRecharge(s, m, who) / base : m.type === 'coldRoom' ? coldRecharge(s, m, who) / base
    : m.type === 'maskDance' ? maskRecharge(s, m, who) / base : m.type === 'deadeye' ? deadeyeRecharge(s, m, who) / base
    : m.type === 'soulHarvest' && chaDocOf(s, who) === 'pour' ? POUR_RECHARGE : 1;
  return base * doc / mechChargeMul(s, who);
}

export function updateMechanics(s: BattleState, ctx: BattleCtx, dt: number): void {
  const before = mechanicOwners(s).map((who) => [who, mstate(s, who), mstate(s, who).charge] as const);
  updateMechanicsTick(s, ctx, dt);
  for (const [who, st, c0] of before) {
    if (st.charge > c0 && c0 < 1) st.charge = Math.min(1, c0 + (st.charge - c0) * mechChargeMul(s, who));
  }
}

function updateMechanicsTick(s: BattleState, ctx: BattleCtx, dt: number): void {
  updateSiege(s, ctx, dt); // 공성 상태는 장치가 없어도(부관 등) 안전하게 진행
  updateIroncladDoc(s); // 아이언클레드 교리: 정찰차 관측
  updateBurrow(s, ctx); // 5.5 잠복·굴 이동은 장치와 상관없이 (기원 특성)
  landDrops(s, ctx);
  let cocoons = false;
  for (const who of mechanicOwners(s)) {
    const m = mechanicOf(s, who);
    if (!m) continue;
    const st = mstate(s, who);
    const recharge = (t: number) => { if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / t); };
    if (m.type === 'biomass') cocoons = true;
    if (m.type === 'phaseGate') updateGates(s, ctx, m, dt, who);
    if (m.type === 'solarLens') updateLens(s, ctx, m, dt, who);
    if (m.type === 'echoClone') recharge(m.recharge * rieRechargeMul(s, who)); // 리엔 「마지막 메아리」 교리: 더 오래
    if (m.type === 'spawnNest') { recharge(m.recharge); updateNests(s, m, who, dt); }
    if (m.type === 'rewind') { recharge(m.recharge * orrRechargeMul(s, who)); recordHistory(s, m, who, dt); if (who === 'player') orrDocTick(s, dt); } // 오르 교리 (orrDoc)
    if (m.type === 'raiseDead') { if (!updateGather(s, who, m)) updateRaise(s, echRaiseMech(s, who, m), who); updateBombs(s, ctx, who); } // 에코 교리 (echoDoc.ts)
    if (m.type === 'magnet') {
      recharge(m.recharge * magRechargeMul(s, who)); // 마그나 「끌어모으기」 교리: 충전이 빠르다
      if (st.scrap?.length && st.scrap[0].at + m.scrapLife < s.time) st.scrap = st.scrap.filter((p) => p.at + m.scrapLife >= s.time);
    }
    if (m.type === 'eclipse') { if (!activeEclipse(s, who) || noxAlwaysCharge(s, who)) recharge(m.recharge * noxRechargeMul(s, who)); updateEclipse(s, ctx, m, who, dt); } // 녹스 교리: 기나긴 밤은 늘 충전, 새벽 섬광은 빠르게
    if (m.type === 'blizzard') { if (!activeBlizzard(s, who)) recharge(m.recharge); updateBlizzard(s, m, who, dt); if (who === 'player') borTick(s, dt); } // 보레아 「얼음 참호」 교리
    if (m.type === 'iceHunt') { if (!activeHunt(s, who) || (who === 'player' && skaDoctrine(s) === 'trap')) recharge(m.recharge); updateHunt(s, m, who, dt); } // 덫 사냥 교리: 깔린 동안에도 충전
    if (m.type === 'hostTakeover') recharge(m.recharge * hostRechargeMul(s, who)); // 베스파 「길들인 숙주」 교리: 더 오래
    if (m.type === 'burrowNet') { recharge(m.recharge); updateBurrowNet(s, ctx, m, who, dt); }
    if (m.type === 'ambushMark') recharge(m.recharge);
    if (m.type === 'tentacle') recharge(m.recharge);
    if (m.type === 'wailingBell') { recharge(m.recharge); updateOyDoc(s, ctx, who, dt, liveBells(s, who), (uid) => ringBell(s, uid, who), oyBellMech(s, who, m).radius); } // 오연 교리 (oyeonDoc.ts)
    if (m.type === 'echoStake') { recharge(m.recharge); updateStakes(s, m, who); }
    if (m.type === 'bulkhead') { if (!wallOf(s, who)) recharge(m.recharge * bulkRecharge(s, who)); updateBare(s, who); }
    if (m.type === 'scales') updateScales(s, m, who);
    if (m.type === 'crystalChain') { recharge(m.recharge); updateChain(s, who); }
    // 5.23 번개 그물 (실라): 켜져 있는 동안은 충전하지 않는다
    if (m.type === 'lightningNet' && !netOn(s, who)) recharge(m.recharge);
    // 5.22 집결 (볼코바): 구조체가 모여 있는 동안은 충전하지 않는다
    if (m.type === 'droneSwarm' && !swarmUnit(s, who)) recharge(m.recharge);
    // 5.24 선로 깔기 (로코): 열차를 선로 위로 옮기고 선로 곁 강화·증기 정비
    if (m.type === 'railway') { recharge(m.recharge); updateRailway(s, ctx, m, who, dt); }
    // 5.31 판결 기입 (카논): 다 찬 충전은 판결 하나로 (최대 maxCharges 개까지 모아 둔다)
    if (m.type === 'verdict') { if ((st.verdictCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateVerdictMech(s, m, who); }
    // 5.32 박자 (토니카): 악장 바꾸기 충전 · 포르티시모 막대 · 지나간 박마다 강박과 악장
    if (m.type === 'axeThrow') updateAxes(s, ctx, m, dt, who);
    if (m.type === 'maskDance') updateMasks(s, ctx, m, dt, who);
    if (m.type === 'deadeye') updateDeadeye(s, ctx, m, dt, who);
    if (m.type === 'sporeFlock') updateFlock(s, ctx, m, dt, who);
    if (m.type === 'boltRod') recharge(m.recharge);
    if (m.type === 'boltDash') updateDash(s, ctx, m, dt, who);
    if (m.type === 'placeSwap') updateSwap(s, ctx, m, dt, who);
    if (m.type === 'writ') updateWrit(s, m, who);
    if (m.type === 'mimic') { recharge(mimicRecharge(s, m, who)); updateMimic(s, who); }
    if (m.type === 'pour') recharge(m.recharge);
    if (m.type === 'wear') { recharge(m.recharge); updateWear(s, who, dt); }
    if (m.type === 'coldRoom') { recharge(coldRecharge(s, m, who)); updateCold(s, who, dt); }
    if (m.type === 'study') recharge(m.recharge);
    if (m.type === 'phalanx' && !s.phalanxes?.some((p) => p.who === who)) recharge(m.recharge);
    if (m.type === 'windCall') recharge(m.recharge);
    if (m.type === 'aurora') { if ((st.auroraCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateAuroraCharge(s, m, dt, who); }
    if (m.type === 'pilgrimage') { if ((st.wayCharges ?? 0) < m.maxCharges) recharge(m.recharge); updatePilgrimage(s, ctx, m, dt, who); }
    if (m.type === 'medals') { if ((st.medals ?? 0) < m.maxCharges) recharge(m.recharge); updateMedals(s, m, who); }
    if (m.type === 'gravity') { if ((st.gravCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateGravity(s, ctx, m, who); }
    if (m.type === 'sundial') { if ((st.dialCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateDial(s, ctx, m, who, dt); }
    if (m.type === 'lullaby') { if ((st.songCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateSongs(s, m, who, dt); }
    if (m.type === 'vents') { if ((st.ventCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateVents(s, ctx, m, who, dt); }
    if (m.type === 'stars') { if ((st.starCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateStars(s, ctx, m, who, dt); }
    if (m.type === 'hand') { recharge(m.deal); updateHand(s, ctx, m, who); }
    if (m.type === 'tempo') { recharge(m.recharge); updateTempo(s, ctx, m, who, dt); }
    // 5.33 별의 용광로 (포르낙스): 충전은 없다 (별 조각). 다 벼려진 병력의 단계 · 걸린 단계 강화
    if (m.type === 'forge') updateForge(s, ctx, m, who);
    // 5.34 층 바꾸기 (야누): 충전 · 쌍둥이 붙이기 · 숨은 몸 회복
    if (m.type === 'phaseShift') { recharge(m.recharge * jnRechargeMul(s, who)); updateJanu(s, ctx, m, who, dt); } // 야누 교리: 충전 빠르기 (januDoc)
    // 5.35 눈사태 (그리다): 다 찬 충전은 눈덩이 하나로 (maxCharges 개까지 모아 둔다)
    if (m.type === 'avalanche') { if ((st.snowCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateAvalancheMech(s, m, who); }
    // 5.38 탈피 (케흐트): 다 찬 충전은 탈피 하나로 (maxCharges 개까지 모아 둔다)
    if (m.type === 'shed') { if ((st.shedCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateShedMech(s, m, who); }
    // 5.37 거울판 (세실리아): 다 찬 충전은 거울판 하나로 (maxCharges 개까지 모아 둔다)
    if (m.type === 'mirror') { if ((st.mirrorCharges ?? 0) < m.maxCharges) recharge(m.recharge / ccRechargeMul(s, who)); updateMirrorMech(s, m, who); } // 세실리아 「거울 파편」 교리: 충전이 빠르다
    // 5.36 씨앗 심기 (루엔): 다 찬 충전은 씨앗 하나로 (maxCharges 개까지 모아 둔다)
    if (m.type === 'garden') { if ((st.seedCharges ?? 0) < m.maxCharges) recharge(m.recharge); updateGardenMech(s, m, who); }
    if (m.type === 'riftTrap') { recharge(m.recharge); updateRift(s, ctx, m, who); }
    if (m.type === 'fieldBuild') {
      if (!fieldSite(s, who)) recharge(m.recharge);
      updateFieldBuild(s, m, who, dt);
      if (who === 'player') updateMorganDoc(s, ctx, dt); // 모르간 교리: 지뢰 · 수리소
    }
    if (m.type === 'phaseDash') { recharge(m.recharge * ionRechargeMul(s, who)); updateDashWalk(s, ctx, m, who); if (ionDocOf(s, who) === 'guard') guardAuto(s, ctx, m, who); } // 이온 교리 (ionDoc)
    if (m.type === 'descent') { if (!st.descent) recharge(m.recharge); updateDescent(s, ctx, m, who, st); }
    if (m.type === 'soulHarvest') { recharge(m.recharge * (chaDocOf(s, who) === 'pour' ? POUR_RECHARGE : 1)); if (chaDocOf(s, who) === 'undying') guardAura(s, 'player'); } // 카론 교리: 넋 쏟기는 충전이 빠르고, 꺼지지 않는 넋은 곁의 병력을 지킨다
    if (m.type === 'orbitalShip') updateShip(s, m, who, dt);
    if (m.type === 'overdrive') updateOverdrive(s, ctx, m, who, dt);
    if (m.type === 'duel') updateDuel(s, m, who);
    if (m.type === 'brawl') updateBrawl(s, ctx, m, who, dt);
    if (m.type === 'scrapGrab') updateScrapGrab(s, m, who, dt);
    if (m.type === 'tanker') updateTanker(s, m, who, dt);
    if (m.type === 'frostSanctum') { if (!activeSanctum(s, who) || sanctumAlwaysCharges(s, who)) recharge(m.recharge); updateSanctum(s, m, who, dt); } // 얼음 요새·행진 성소 교리: 서 있어도 충전
    if (m.type === 'tideSpring') { if (!activeSpring(s, who)) recharge(m.recharge); updateSpring(s, ctx, m, who, dt); if (who === 'player') marTick(s, dt); } // 마렌 「물길」 교리
    if (m.type === 'furnace') { if (!activeFurnace(s, who)) recharge(m.recharge); updateFurnace(s, ctx, m, who, dt); }
    if (m.type === 'reassemble') {
      recharge(m.recharge * grtRechargeMul(s, who)); // 그리트 「재기동」 교리: 충전이 느리다
      if (st.wrecks?.length && grtDocOf(s, who) === 'rise') st.wrecks = riseWrecks(s, who, st.wrecks);
      if (st.wrecks?.length && grtDocOf(s, who) === 'mine') st.wrecks = mineWrecks(s, ctx, st.wrecks, dt); // 「고철 지뢰」 교리
      // 오래된 잔해는 녹슬어 사라진다
      if (st.wrecks?.length && st.wrecks[0].at + m.wreckLife < s.time) {
        st.wrecks = st.wrecks.filter((w) => w.at + m.wreckLife >= s.time);
      }
    }
    if (m.type === 'titanCannon') {
      // 로건 교리 (주력만): 성채 진격은 진격 중에만 충전, 성채 방벽·진격의 매 틱 규칙
      if (livingTitans(s, m.unitId, who).length) recharge(who === 'player' ? titanChargeTime(s, m.chargeTime) : m.chargeTime);
      if (who === 'player') updateLoganDoc(s);
    }
  }
  if (cocoons) crackCocoons(s, dt);
  if (s.selDoc === 'cocoon') updateRegenCocoons(s, dt);
  updateBanished(s, ctx); // 5.21 접힌 저편: 장치가 없어도 때가 되면 돌아온다
  if (s.husks?.length || s.poisonClouds?.length || s.ktDoc || s.units.some((u) => u.defId === 'kt_thrower' || u.defId === 'kt_giant')) updateHusks(s, ctx, dt); // 5.38 케흐트 허물 · 독 가루 · 투척수 · 거구 (장치가 없어도)
  if (s.walls) updateWalls(s, ctx); // 5.84 마르타 격벽
  if (s.mirrorOn || s.kaleido || s.mirrorFx?.length) updateMirrors(s, ctx); // 5.37 세실리아 거울판 · 만화경 (장치가 없어도: 부관 스킬 거울판)
  updateSnowballs(s, ctx, dt); // 5.35 그리다 눈덩이 · 산악 보병 · 눈더미 (장치가 없어도: AI 아군·부관 스킬)
  updateGarden(s, ctx, dt); // 5.36 루엔 식물 · 고목 뿌리 (장치가 없어도: 부관 스킬·고목의 싹)
  updateRefuge(s, dt); // 5.34 피신 (야누 · 부관 스킬): 숨어 있는 동안 회복, 돌아오면 표시
  if (s.verdicts || s.verdictHits || s.verdictReading) updateVerdicts(s, ctx); // 5.31 판결 (궁극기 판결은 장치가 없어도 내려진다)
  if (s.cardFx) pruneCardFx(s);
  if (s.starFx) pruneStarFx(s);
  if (s.ventFx) pruneVentFx(s);
  if (s.dreamOn) updateDreams(s, ctx);
  updateSunlight(s, ctx, dt);
  updateLofted(s, ctx, dt);
  updateRanks(s, dt);
  updateWays(s, dt);
  updateSky(s, ctx, dt);
  updateStorm(s, ctx, dt);
  updateStone(s, ctx, dt);
  updateStudy(s);
  pruneWrit(s);
  pruneCold(s); pruneWear(s); prunePour(s, dt);
  pruneMimic(s, ctx);
  updateBoulders(s);
  updateSpores(s, ctx, dt);
  updateSmokes(s);
  trimBountyFx(s);
  updateLooseTrees(s, ctx);
  trimAxeFx(s);
  trimMaskFx(s);
  if (s.roundQueue || s.tempoFx) updateRound(s); // 5.32 돌림노래 (장치가 없어도: 부관·다른 사령관 스킬도 다시 울린다)
  freeOrphans(s);
}

/** 변태 중 고치가 갈라지는 순간: 체액이 튀고 소리가 난다 */
function crackCocoons(s: BattleState, dt: number): void {
  const at = MORPH_TIME * MORPH_CRACK;
  for (const u of s.units) {
    const b = u.buffs.find((x) => x.key === MUTATION_KEY);
    if (!b || b.since === undefined) continue;
    const age = s.time - b.since;
    if (age < at || age - dt >= at) continue;
    emit(s, 'spark', u.pos, '#d9a8ff', { count: 10, speed: 140, life: 0.5, size: 3, drag: 2 });
    emit(s, 'smoke', u.pos, '#5a3a6e', { count: 5, speed: 50, life: 1.1, size: u.radius * 0.9, drag: 1 });
    emit(s, 'ring', u.pos, '#c58cff', { life: 0.5, size: u.radius * 4 });
    sound(s, 'ready');
  }
}

/* ───────────── 위상 관문 ───────────── */

export const GATE_COLOR = '#7ff0ff';
const GATE_BUFF = 'gateRush';
type GateMech = Extract<CommanderMechanic, { type: 'phaseGate' }>;

/** 기지 관문 자리: 기지 바로 앞(적 쪽으로 조금) */
export function baseGate(ctx: BattleCtx, who: MechanicOwner = 'player'): Vec2 {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (!base) return { x: 120, y: ctx.mission.map.height / 2 };
  const toward = ctx.mission.map.width / 2 > base.pos.x ? 1 : -1;
  // AI 아군 것은 플레이어 것과 겹치지 않게 기지 위쪽으로 비킨다
  return { x: base.pos.x + toward * (base.radius + 70), y: base.pos.y + (who === 'player' ? 0 : -(base.radius + 60)) };
}

/** 관문이 두 개 다 서 있으면 [들어갈 곳, 나올 곳] 쌍 목록 */
function gatePair(s: BattleState, who: MechanicOwner): [Vec2, Vec2] | null {
  if (mechanicOf(s, who)?.type !== 'phaseGate') return null;
  const g = mstate(s, who).gates;
  return g && g.length === 2 ? [g[0], g[1]] : null;
}

const gateUser = (u: UnitState, who: MechanicOwner) => u.controller === who && u.hp > 0 && !isAirUnit(u);
const isAirUnit = (u: UnitState) => unitById.get(u.defId)?.tags.includes('air') ?? false;

/** 이 목표로 가는 데 관문이 훨씬 빠르면 들어갈 관문 자리 (아니면 null) */
export function gateDetour(s: BattleState, u: UnitState, goal: Vec2): Vec2 | null {
  const who = ownerOf(u);
  if (!who) return null;
  if (mechanicOf(s, who)?.type === 'burrowNet') return tunnelDetour(s, u, goal, who);
  const pair = gatePair(s, who);
  if (!pair || !gateUser(u, who) || s.time < (u.gateAt ?? -99) + GATE_REUSE) return null;
  if (vlDocOf(s, who) === 'leap' || gateSkipUnit(s, mstate(s, who), u, who)) return null; // 베일 교리: 걸어서 건너지 않는다
  const direct = Math.sqrt(dist2(u.pos, goal));
  if (direct < 400) return null;
  for (const [a, b] of [pair, [pair[1], pair[0]] as [Vec2, Vec2]]) {
    const via = Math.sqrt(dist2(u.pos, a)) + Math.sqrt(dist2(b, goal));
    if (via + 250 < direct) return a;
  }
  return null;
}

/** 관문을 다시 탈 수 있을 때까지 (초) — 건너자마자 되돌아가는 왕복을 막는다 */
const GATE_REUSE = 4;

function updateGates(s: BattleState, ctx: BattleCtx, m: GateMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (!st.gates?.length) st.gates = [baseGate(ctx, who)];
  if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / (m.recharge * vlRechargeMul(s, who)));
  if (veilGateTick(s, ctx, st, who, dt) === 'skip') return; // 베일 교리 (veilDoc.ts)
  const pair = gatePair(s, who);
  if (!pair) return;
  const r2 = m.radius * m.radius;
  for (const u of s.units) {
    if (!gateUser(u, who) || s.time < (u.gateAt ?? -99) + Math.max(GATE_REUSE, m.cooldown) || gateSkipUnit(s, st, u, who)) continue;
    const goal = orderGoal(s, u);
    if (!goal) continue;
    for (const [a, b] of [pair, [pair[1], pair[0]] as [Vec2, Vec2]]) {
      if (dist2(u.pos, a) > r2) continue;
      // 반대편으로 나가는 편이 목표에 더 가까울 때만 건넌다 (그냥 지나가는 병력은 그대로)
      if (Math.sqrt(dist2(b, goal)) + 200 >= Math.sqrt(dist2(u.pos, goal))) continue;
      emit(s, 'ring', u.pos, GATE_COLOR, { life: 0.35, size: u.radius * 2.4 });
      const ang = (u.uid * 2.399) % (Math.PI * 2);
      u.pos = { x: b.x + Math.cos(ang) * m.radius * 0.6, y: b.y + Math.sin(ang) * m.radius * 0.6 };
      u.path = undefined; u.gateAt = s.time;
      if (m.exitBuff && vlExitBuff(s, who)) {
        u.buffs = u.buffs.filter((b) => b.key !== GATE_BUFF);
        u.buffs.push({ key: GATE_BUFF, until: s.time + m.exitBuff.duration, modifiers: m.exitBuff.modifiers });
        const def = unitById.get(u.defId);
        if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
      }
      emit(s, 'spark', u.pos, GATE_COLOR, { count: 6, speed: 80, life: 0.4, size: 2.5 });
      break;
    }
  }
}

/** 유닛이 지금 가려는 곳 (움직일 명령이 없으면 null) */
function orderGoal(s: BattleState, u: UnitState): Vec2 | null {
  const o = u.order;
  if (o.type === 'move' || o.type === 'attackMove') return o.pos;
  if (o.type === 'attack') return s.units.find((t) => t.uid === o.targetUid)?.pos ?? null;
  return null;
}

/* ───────────── 잔향 분신 ───────────── */

export const ECHO_COLOR = '#b9a6ff';
const ECHO_KEY = 'echo';

/** 분신을 낼 수 있는 내 병력 (분신·소환물·방어 시설 제외, 가운데에 가까운 것부터) */
export function echoSources(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player'): UnitState[] {
  const r2 = radius * radius;
  return s.units
    .filter((u) => u.controller === who && u.hp > 0 && !u.echo && u.parentUid === undefined
      && dist2(u.pos, pos) <= r2 && !unitById.get(u.defId)?.lifetime)
    .sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos));
}

/* ───────────── 집광 렌즈 ───────────── */

export const SUN_COLOR = '#ffd75e';
const LENS_KEY = 'lens';
type LensMech = Extract<CommanderMechanic, { type: 'solarLens' }>;

function updateLens(s: BattleState, ctx: BattleCtx, m: LensMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (st.lens === undefined) st.lens = baseGate(ctx, who);
  if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / (m.recharge * lensRechargeMul(s, who)));
  const R = lensTick(s, st, who, m.radius, dt); // 헬리아 교리: 머물수록 넓어지거나 · 좁게 태우거나 · 무리를 따라간다
  // 0.25초마다 원 안팎을 다시 본다 (들어가고 나갈 때만 스탯을 다시 계산)
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const L = st.lens;
  const r2 = R * R;
  const buffs = lensBuffs(s, who);
  if (!buffs && L) burnLens(s, ctx, L, R, ratio(m.modifiers[0]?.value ?? 1, plainMech('helia', 'solarLens')?.modifiers[0]?.value)); // 「타오르는 초점」: 원 안의 적을 태운다
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    const inside = buffs && !!L && dist2(u.pos, L) <= r2;
    const has = u.buffs.some((b) => b.key === LENS_KEY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: LENS_KEY, until: PERMANENT, modifiers: m.modifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== LENS_KEY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 거대 자석 ───────────── */

export const MAGNET_COLOR = '#ffcf5a';
type MagnetMech = Extract<CommanderMechanic, { type: 'magnet' }>;

/** 구역 안 잔해 (s.salvage) */
export function salvageIn(s: BattleState, pos: Vec2, radius: number) {
  const r2 = radius * radius;
  return s.salvage.filter((g) => dist2(g.pos, pos) <= r2);
}

/** 자석이 끌어올 수 있는 적: 중장갑(heavy·armored), 보스·시설 제외 */
export function magnetPullable(s: BattleState, pos: Vec2, radius: number): UnitState[] {
  const r2 = radius * radius;
  return s.units.filter((u) => {
    if (u.side !== 'enemy' || u.hp <= 0 || dist2(u.pos, pos) > r2) return false;
    const def = unitById.get(u.defId);
    if (!def || def.tags.includes('boss') || def.tags.includes('structure') || def.tags.includes('train')) return false;
    return def.tags.includes('heavy') || def.tags.includes('armored');
  });
}

/** 구역 안 쇳덩이 */
export function scrapIn(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player') {
  const r2 = radius * radius;
  return (mstate(s, who).scrap ?? []).filter((p) => dist2(p.pos, pos) <= r2);
}

/** 자석이 몇 개를 세울까: 기본 + 쇳덩이 무게 piecesPerBuild 마다 하나 */
export function magnetBuilds(m: MagnetMech, pieces: number): number {
  return Math.min(m.maxBuilds, m.baseBuilds + Math.floor(pieces / m.piecesPerBuild));
}

function fireMagnet(s: BattleState, ctx: BattleCtx, m: MagnetMech, pos: Vec2, who: MechanicOwner) {
  // 1) 쇳덩이를 빨아들인다: 무게만큼 세울 거리가 는다
  const st = mstate(s, who);
  const pieces = new Set(scrapIn(s, pos, m.radius, who));
  let scrap = 0;
  for (const p of pieces) {
    scrap += p.n;
    emit(s, 'spark', p.pos, MAGNET_COLOR, { count: 3 + p.n, speed: 90, life: 0.45, size: 2.5, drag: 2 });
  }
  if (pieces.size) st.scrap = (st.scrap ?? []).filter((p) => !pieces.has(p));
  //    덤: 구역 안 자재 잔해도 끌려와 자재로 들어온다
  const loot = new Set(salvageIn(s, pos, m.radius));
  if (loot.size) {
    let amount = 0;
    for (const g of loot) amount += g.amount;
    s.salvage = s.salvage.filter((g) => !loot.has(g));
    if (who === 'player') gain(s, 'salvage', amount, pos); else if (s.ally) s.ally.alloy += amount;
  }
  // 2) 고철 포탑·벽: 가운데와 뒤쪽에 포탑, 적 쪽 앞줄에 벽
  //    마그나 교리: 끌어모으기는 아무것도, 거인 조립은 포탑·벽 대신 고철 거인을 세운다 (magnaDoc.ts)
  const doc = magDocOf(s, who), more = scrapMountain(m.maxBuilds);
  const n = doc === 'pull' || doc === 'golem' ? 0 : magnetBuilds(m, scrap);
  const foe = nearestFoe(s, pos);
  const face = foe ? Math.atan2(foe.pos.y - pos.y, foe.pos.x - pos.x) : 0;
  let builds = doc === 'golem' ? buildGolems(s, pos, scrap, face, who, (p) => blockedAtPos(ctx, p), more) : 0;
  for (let i = 0; i < n; i++) {
    const wall = i % 2 === 1;
    const k = Math.floor(i / 2);
    // 포탑: 가운데와 그 뒤 양옆, 벽: 적 쪽 앞줄에 좌우로 늘어선다
    const spread = (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.55;
    const a = face + (wall ? spread : Math.PI + spread);
    const d = wall ? m.radius * 0.55 : (i === 0 ? 0 : m.radius * 0.3);
    const at = { x: pos.x + Math.cos(a) * d, y: pos.y + Math.sin(a) * d };
    if (blockedAtPos(ctx, at)) continue;
    const u = spawnUnit(s, wall ? m.wallId : m.turretId, 'player', 'defense', at);
    if (!u) continue;
    u.facing = u.turretAngle = face;
    if (doc === 'fort') fortify(s, u, more); // 「고철 요새」: 무너지지 않는다
    builds++;
    emit(s, 'smoke', at, '#5a4a3a', { count: 5, speed: 60, life: 1, size: u.radius, drag: 1 });
    emit(s, 'spark', at, MAGNET_COLOR, { count: 8, speed: 120, life: 0.5, size: 3, drag: 2 });
  }
  // 3) 적 중장갑을 끌어와 묶는다 (「고철 요새」는 끌지 않고, 「끌어모으기」는 둘레의 적을 모두 끌어와 다치게 한다)
  let pulled = 0;
  const pullR = doc === 'pull' ? m.pullRadius + PULL_MORE : m.pullRadius;
  const targets = doc === 'fort' ? [] : doc === 'pull' ? pullAllTargets(s, pos, pullR) : magnetPullable(s, pos, m.pullRadius);
  const pullDist = doc === 'pull' ? PULL_DIST : m.pullDistance, stun = doc === 'pull' ? PULL_STUN : m.stun;
  for (const u of targets) {
    const dx = pos.x - u.pos.x, dy = pos.y - u.pos.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const step = Math.min(pullDist, Math.max(0, d - m.radius * 0.35));
    const to = { x: u.pos.x + (dx / d) * step, y: u.pos.y + (dy / d) * step };
    if (step > 0 && !blockedAtPos(ctx, to)) { emit(s, 'ring', u.pos, MAGNET_COLOR, { life: 0.35, size: u.radius * 2 }); u.pos = to; u.path = undefined; }
    u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + stun);
    u.cooldown = Math.max(u.cooldown, stun);
    u.vel.x = 0; u.vel.y = 0;
    emit(s, 'ring', u.pos, MAGNET_COLOR, { life: Math.min(1, stun), size: u.radius * 2.6 });
    pulled++;
  }
  if (doc === 'pull') pullHurt(s, ctx, targets, scrap, more);
  emit(s, 'ring', pos, MAGNET_COLOR, { life: 0.9, size: pullR * 2 });
  emit(s, 'ring', pos, MAGNET_COLOR, { life: 0.6, size: m.radius * 2 });
  emit(s, 'flash', pos, '#fff2c0', { life: 0.2, size: m.radius });
  return { builds, pulled, scrap };
}

function nearestFoe(s: BattleState, pos: Vec2): UnitState | null {
  let best: UnitState | null = null;
  let bd = Infinity;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const d = dist2(u.pos, pos);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}

/* ───────────── 합체 (병종 merge) ───────────── */

/** 0.5초마다: merge 가 있는 병종이 같은 주인끼리 radius 안에 count 기 모이면 into 한 기로 합친다.
 *  새 기체의 체력은 재료들의 평균 체력 비율을 따른다. */
export function updateMerges(s: BattleState, dt: number): void {
  if (Math.floor(s.time * 2) === Math.floor((s.time - dt) * 2)) return;
  const used = new Set<number>();
  for (const u of s.units) {
    if (u.hp <= 0 || used.has(u.uid) || u.echo) continue;
    const def = unitById.get(u.defId);
    const mg = def?.merge;
    if (!mg || (u.controller !== 'player' && u.controller !== 'allyAI') || mergeBlocked(s, u)) continue; // 마그나 「거인 조립」 교리: 게가 합쳐지지 않는다
    const r2 = mg.radius * mg.radius;
    const group = s.units
      .filter((o) => o.defId === u.defId && o.controller === u.controller && o.hp > 0 && !o.echo && !used.has(o.uid) && dist2(o.pos, u.pos) <= r2)
      .sort((a, b) => dist2(a.pos, u.pos) - dist2(b.pos, u.pos))
      .slice(0, mg.count);
    if (group.length < mg.count) continue;
    let cx = 0, cy = 0, frac = 0;
    for (const o of group) { cx += o.pos.x; cy += o.pos.y; frac += o.hp / Math.max(1, o.stats.maxHp); used.add(o.uid); }
    const at = { x: cx / group.length, y: cy / group.length };
    const order = u.order.type === 'idle' ? { type: 'idle' as const } : { ...u.order };
    for (const o of group) { o.hp = 0; emit(s, 'spark', o.pos, MAGNET_COLOR, { count: 4, speed: 90, life: 0.4, size: 2.5, drag: 2 }); }
    const g = spawnUnit(s, mg.into, u.side, u.controller, at, order);
    if (!g) continue;
    g.hp = Math.max(1, g.stats.maxHp * Math.min(1, frac / group.length));
    emit(s, 'ring', at, MAGNET_COLOR, { life: 0.7, size: g.radius * 4 });
    emit(s, 'smoke', at, '#5a4a3a', { count: 8, speed: 70, life: 1.2, size: g.radius, drag: 1 });
    if (u.controller === 'player') sound(s, 'ready');
  }
}

/* ───────────── 망령 일으키기 ───────────── */

const RAISED_KEY = 'raised';
type RaiseMech = Extract<CommanderMechanic, { type: 'raiseDead' }>;

/** who 가 지금 일으켜 세워 둔 망령 */
export function raisedUnits(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && u.buffs.some((b) => b.key === RAISED_KEY));
}

/** 매 틱: 오래된 넋은 흩어지고, riseDelay 가 지난 넋은 자리가 나는 대로(오래된 것부터) 일어난다 */
function updateRaise(s: BattleState, m: RaiseMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (!st.remnants?.length) return;
  if (st.remnants[0].at + m.remnantLife < s.time) st.remnants = st.remnants.filter((r) => r.at + m.remnantLife >= s.time);
  let room = m.maxUnits - raisedUnits(s, who).length;
  if (room <= 0) return;
  const ready = st.remnants.filter((r) => s.time - r.at >= m.riseDelay);
  if (!ready.length) return;
  const gone = new Set<object>();
  for (const r of ready) {
    if (room <= 0) break;
    gone.add(r);
    const c = spawnUnit(s, r.defId, 'player', who, r.pos);
    if (!c) continue;
    c.echo = true; c.expireAt = s.time + m.duration;
    c.buffs.push({ key: RAISED_KEY, until: PERMANENT, modifiers: m.modifiers });
    const def = unitById.get(c.defId);
    if (def) refreshUnitStats(c, def, s.modifiers[who], s.time);
    c.hp = c.stats.maxHp * m.hpFraction; c.shield = c.stats.maxShield ?? 0;
    c.facing = c.turretAngle = 0;
    echOnRaise(s, c, who); // 에코 「망자의 돌격」 교리: 터질 망령
    room--;
    emit(s, 'ring', r.pos, ECHO_COLOR, { life: 0.6, size: c.radius * 3.2 });
    emit(s, 'smoke', r.pos, '#4a3e66', { count: 5, speed: 50, life: 1.1, size: c.radius, drag: 1 });
  }
  st.remnants = st.remnants.filter((r) => !gone.has(r));
}

/** 구역 안 넋 (가운데에 가까운 것부터) */
export function remnantsIn(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player') {
  const r2 = radius * radius;
  return (mstate(s, who).remnants ?? []).filter((r) => dist2(r.pos, pos) <= r2).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos));
}

/* ───────────── 일식 ───────────── */

export const ECLIPSE_COLOR = '#ffb04a';
const ECL_ALLY = 'eclipseA';
const ECL_FOE = 'eclipseE';
type EclipseMech = Extract<CommanderMechanic, { type: 'eclipse' }>;

/** 지금 드리운 일식 (없거나 끝났으면 null) */
export function activeEclipse(s: BattleState, who: MechanicOwner = 'player'): NonNullable<MechanicState['eclipse']> | null {
  const e = mstate(s, who).eclipse;
  return e && e.until > s.time ? e : null;
}

function updateEclipse(s: BattleState, ctx: BattleCtx, m: EclipseMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  if (st.eclipse) followEclipse(s, st.eclipse); // 녹스 「그늘 사냥」 교리: 어둠이 적을 따라간다
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const e = activeEclipse(s, who);
  const doc = noxDocOf(s, who);
  if (!e && st.eclipse) {
    if (doc === 'dawn') dawnBurst(s, ctx, st.eclipse, st.eclipse.r ?? m.radius); // 「새벽 섬광」: 끝나는 순간 햇빛이 터진다
    st.eclipse = null;
  }
  if (st.ultEclipse && st.ultEclipse.until <= s.time) st.ultEclipse = null;
  const R = e?.r ?? m.radius;
  const zones = zoneList(e, R, st.ultEclipse);
  // 「그늘 사냥」: 사냥 원에는 내 병력이 숨지 못한다 (궁극기 일식은 그대로). 원 안의 적은 더 아프게 맞는다
  const allyZones = doc === 'hunt' ? zoneList(null, 0, st.ultEclipse) : zones;
  if (doc === 'hunt') huntMark(s, e, R);
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const mine = u.controller === who;
    const foe = u.side === 'enemy';
    if (!mine && !foe) continue;
    const key = mine ? ECL_ALLY : ECL_FOE;
    const inside = inZones(u.pos, mine ? allyZones : zones);
    if (inside && mine) { u.veiledUntil = Math.max(u.veiledUntil ?? 0, s.time + 0.4); u.revealAt = Math.min(u.revealAt ?? m.reveal, m.reveal); u.exposedUntil = 0; }
    const has = u.buffs.some((b) => b.key === key);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key, until: PERMANENT, modifiers: mine ? m.allyModifiers : m.enemyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== key);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 눈보라 (4.8) ───────────── */

export const BLIZZARD_COLOR = '#bfe8ff';
const BLZ_FOE = 'blizzardE';
type BlizzardMech = Extract<CommanderMechanic, { type: 'blizzard' }>;

/** 지금 몰아치는 눈보라 (없거나 끝났으면 null) */
export function activeBlizzard(s: BattleState, who: MechanicOwner = 'player'): { x: number; y: number; until: number; from?: number } | null {
  const e = mstate(s, who).blizzard;
  return e && e.until > s.time ? e : null;
}

function updateBlizzard(s: BattleState, m: BlizzardMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const e = st.blizzard;
  if (!e) return;
  if (e.until > s.time) borStormMove(s, who, e, dt); // 보레아 「눈보라 행군」 교리: 무리를 따라 움직인다
  const r2 = m.radius * m.radius;
  const ended = e.until <= s.time;
  const freeze = borStormFreeze(s, who, m.freeze); // 얼려 부수기·눈보라 행군 교리: 끝날 때 얼지 않는다
  const tick = ended || Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4);
  if (!tick) return;
  for (const u of s.units) {
    if (u.hp <= 0 || u.side !== 'enemy') continue;
    const inside = !ended && dist2(u.pos, e) <= r2;
    if (inside && u.stats.moveSpeed > 0) {
      const cur = s.time < u.slowUntil ? u.slowFactor : 1;
      if (cur > m.slow) u.slowFactor = m.slow;
      if (cur > 0) u.slowUntil = Math.max(u.slowUntil, s.time + 0.35);
      u.chilledUntil = s.time + 0.35;
    }
    // 끝나는 순간 아직 안에 있던 적은 얼어붙는다
    if (ended && dist2(u.pos, e) <= r2 && freeze > 0) {
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + freeze);
      u.cooldown = Math.max(u.cooldown, freeze);
      u.chilledUntil = s.time + freeze;
      emit(s, 'ring', u.pos, BLIZZARD_COLOR, { life: Math.min(1, freeze), size: u.radius * 2.6 });
    }
    const has = u.buffs.some((b) => b.key === BLZ_FOE);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: BLZ_FOE, until: PERMANENT, modifiers: m.enemyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== BLZ_FOE);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (ended) { st.blizzard = null; emit(s, 'ring', e, BLIZZARD_COLOR, { life: 0.6, size: m.radius * 2 }); }
}

/* ───────────── 빙판 사냥터 (4.9) ───────────── */

export const HUNT_COLOR = '#e6f6ff';
const HUNT_ALLY = 'huntA';
type HuntMech = Extract<CommanderMechanic, { type: 'iceHunt' }>;

export function activeHunt(s: BattleState, who: MechanicOwner = 'player'): { x: number; y: number; until: number } | null {
  const e = mstate(s, who).hunt;
  return e && e.until > s.time ? e : null;
}

function updateHunt(s: BattleState, m: HuntMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  // 스카디 교리: 덫 사냥(처음 밟은 적이 얼어붙는다) · 썰매 길(질주차가 남긴 얼음 길도 얼음판)
  const doc = who === 'player' ? skaDoctrine(s) : null;
  if (doc === 'sled') dropTrail(s);
  if (!st.hunt && !st.ultHunt && doc !== 'sled') return;
  const ending = (st.hunt && st.hunt.until <= s.time) || (st.ultHunt && st.ultHunt.until <= s.time);
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4) && !ending) return;
  const e = activeHunt(s, who);
  if (st.ultHunt && st.ultHunt.until <= s.time) st.ultHunt = null;
  const zones = zoneList(e, m.radius, st.ultHunt);
  if (doc === 'sled') for (const p of s.skaTrail ?? []) zones.push({ x: p.x, y: p.y, r2: TRAIL_R * TRAIL_R });
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const inside = inZones(u.pos, zones);
    if (u.side === 'enemy') {
      if (doc === 'trap' && inside && e) trapStep(s, u, e, m.radius, m.slow);
      if (inside && u.stats.moveSpeed > 0) {
        const cur = s.time < u.slowUntil ? u.slowFactor : 1;
        if (cur > m.slow) u.slowFactor = m.slow;
        if (cur > 0) u.slowUntil = Math.max(u.slowUntil, s.time + 0.35);
        u.chilledUntil = s.time + 0.35;
      }
      continue;
    }
    if (u.controller !== who) continue;
    const has = u.buffs.some((b) => b.key === HUNT_ALLY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: HUNT_ALLY, until: PERMANENT, modifiers: m.allyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== HUNT_ALLY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (!e) st.hunt = null;
}

type Zone = { x: number; y: number; r2: number };
function zoneList(e: { x: number; y: number } | null, r: number, ult: { x: number; y: number; r: number } | null | undefined): Zone[] {
  const out: Zone[] = [];
  if (e) out.push({ x: e.x, y: e.y, r2: r * r });
  if (ult) out.push({ x: ult.x, y: ult.y, r2: ult.r * ult.r });
  return out;
}
const inZones = (p: Vec2, zs: Zone[]): boolean => zs.some((z) => dist2(p, z) <= z.r2);

/* ───────────── 되감기 지대 ───────────── */

export const REWIND_COLOR = '#9ff6ff';
type RewindMech = Extract<CommanderMechanic, { type: 'rewind' }>;
type Snap = [number, Id, number, number, number, number];

function recordHistory(s: BattleState, m: RewindMech, who: MechanicOwner, dt: number): void {
  if (Math.floor(s.time * 2) === Math.floor((s.time - dt) * 2)) return;
  const st = mstate(s, who);
  const h = (st.hist ??= []);
  const u: Snap[] = [];
  for (const o of s.units) {
    if (o.controller !== who || o.hp <= 0 || o.echo || o.parentUid !== undefined || unitById.get(o.defId)?.lifetime) continue;
    u.push([o.uid, o.defId, Math.round(o.pos.x), Math.round(o.pos.y), Math.round(o.hp), Math.round(o.shield)]);
  }
  h.push({ t: s.time, u });
  while (h.length && h[0].t < s.time - m.seconds - 0.6) h.shift();
}

/** 되감을 기록: seconds 초 전(없으면 가장 오래된) 것 중 그때 자리나 지금 자리가 구역 안인 병력 */
export function rewindTargets(s: BattleState, pos: Vec2, m: RewindMech, who: MechanicOwner = 'player'): Snap[] {
  const h = mstate(s, who).hist;
  if (!h?.length) return [];
  const want = s.time - m.seconds;
  let snap = h[0];
  for (const e of h) if (e.t <= want + 0.01) snap = e;
  const r2 = m.radius * m.radius;
  const now = new Map(s.units.filter((u) => u.hp > 0).map((u) => [u.uid, u] as const));
  return snap.u.filter(([uid, , x, y, hp, sh]) => {
    const u = now.get(uid);
    const inside = dist2({ x, y }, pos) <= r2 || (!!u && dist2(u.pos, pos) <= r2);
    if (!inside) return false;
    // 살아 있으면 되돌릴 게 있어야(그때보다 다쳤거나 자리를 옮겼다) 대상
    if (!u) return orrDocOf(s, who) !== 'shatter'; // 「깨진 시간」 교리는 쓰러진 병력을 되살리지 못하니 대상이 아니다
    return u.hp < hp - 1 || u.shield < sh - 1 || dist2(u.pos, { x, y }) > 400;
  });
}

/* ───────────── 산란 둥지 ───────────── */

export const NEST_COLOR = '#b8e05a';
const NEST_DARK = '#4a3a2a';
const CREEP_KEY = 'creep';
type NestMech = Extract<CommanderMechanic, { type: 'spawnNest' }>;

/** 둥지 점막 반지름 (3.36.3): 심은 뒤 creepGrow 초 동안 creepStart → creepRadius 로 넓어진다 */
export function nestCreepRadius(m: NestMech, nest: { spawnedAt: number }, time: number, advance = false): number {
  return creepRadiusOf(m, nest, time, advance); // 아르케 「점막 전진」 교리면 더 번진다 (archeDoc)
}

/** who 의 살아 있는 둥지 uid (오래된 것부터). 죽은 둥지는 목록에서 뺀다 */
export function liveNests(s: BattleState, who: MechanicOwner = 'player'): number[] {
  const st = mstate(s, who);
  const alive = (st.nests ?? []).filter((id) => s.units.some((u) => u.uid === id && u.hp > 0));
  st.nests = alive;
  return alive;
}

/** 5.197.2 기지가 습격받는 중인가: 기지 곁 420 안에 적이 3기 이상 */
const HOME_RAID = { radius: 420, count: 3 };
export function homeRaided(s: BattleState, home: Vec2): boolean {
  let n = 0;
  for (const u of s.units) if (u.side === 'enemy' && u.hp > 0 && dist2(u.pos, home) <= HOME_RAID.radius ** 2 && ++n >= HOME_RAID.count) return true;
  return false;
}

/**
 * 새로 뽑은 생체 병력을 가장 새 둥지에서 태어나게 한다. 둥지가 없으면 false (기지에서 나온다).
 * 5.197.2: 기지가 습격받는 동안에는 기지 곁 둥지에서, 그런 둥지가 없으면 기지에서 태어난다.
 */
function hatchAtNest(s: BattleState, unitId: Id, who: MechanicOwner, home?: Vec2): boolean {
  const ids = liveNests(s, who), of = (id: number) => s.units.find((u) => u.uid === id);
  const near = home && homeRaided(s, home) ? home : undefined;
  const nest = near ? ids.map(of).reverse().find((u) => u && dist2(u.pos, near) <= HOME_RAID.radius ** 2) : ids.length ? of(ids[ids.length - 1]) : undefined;
  if (!nest) return false;
  const a = randRange(s, 0, Math.PI * 2);
  const u = spawnUnit(s, unitId, 'player', who, { x: nest.pos.x + Math.cos(a) * (nest.radius + 16), y: nest.pos.y + Math.sin(a) * (nest.radius + 16) });
  if (!u) return false;
  emit(s, 'ring', u.pos, NEST_COLOR, { life: 0.45, size: u.radius * 3 });
  emit(s, 'spark', u.pos, NEST_COLOR, { count: 5, speed: 60, life: 0.4, size: 2.5 });
  if (who === 'player') sound(s, 'ready');
  if (who === 'player' && s.rally) u.order = { type: 'attackMove', pos: { x: s.rally.x + randRange(s, -30, 30), y: s.rally.y + randRange(s, -30, 30) } };
  return true;
}

function updateNests(s: BattleState, m: NestMech, who: MechanicOwner, dt: number): void {
  const ids = liveNests(s, who);
  const nests = ids.map((id) => s.units.find((u) => u.uid === id)!).filter(Boolean);
  // 새끼 낳기
  for (const n of nests) {
    if (n.nextSpawnAt === undefined) n.nextSpawnAt = s.time + m.spawnEvery * 0.4;
    if (s.time < n.nextSpawnAt) continue;
    n.nextSpawnAt = s.time + m.spawnEvery;
    const alive = s.units.filter((x) => x.hp > 0 && x.parentUid === n.uid).length;
    if (alive >= nestBroodCap(s, m, who)) continue;
    const a = randRange(s, 0, Math.PI * 2);
    const c = spawnUnit(s, m.broodId, 'player', who, { x: n.pos.x + Math.cos(a) * (n.radius + 12), y: n.pos.y + Math.sin(a) * (n.radius + 12) });
    if (c) { c.parentUid = n.uid; emit(s, 'spark', c.pos, NEST_COLOR, { count: 4, speed: 50, life: 0.35, size: 2 }); }
  }
  // 점막: 0.25초마다 안팎을 다시 본다 (들어가고 나갈 때만 스탯을 다시 계산)
  if (who === 'player') hatchEggs(s); // 아르케 「알 낳기」 교리
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const adv = arcDocOf(s, who) === 'creep';
  const mods = creepMods(s, m, who);
  const r2s = nests.map((n) => nestCreepRadius(m, n, s.time, adv) ** 2);
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    const inside = nests.some((n, i) => dist2(u.pos, n.pos) <= r2s[i]);
    const has = u.buffs.some((b) => b.key === CREEP_KEY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: CREEP_KEY, until: PERMANENT, modifiers: mods });
    else u.buffs = u.buffs.filter((b) => b.key !== CREEP_KEY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 재조립 ───────────── */

export const SCRAP_COLOR = '#ffb347';

/** 구역 안의 잔해 (가운데에 가까운 것부터) */
export function wrecksIn(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player') {
  const r2 = radius * radius;
  return (mstate(s, who).wrecks ?? []).filter((w) => dist2(w.pos, pos) <= r2).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos));
}

/* ───────────── 도우미 ───────────── */

function blockedAtPos(ctx: BattleCtx, pos: Vec2): boolean {
  const n = navOf(ctx.mission);
  return !!n && blockedAt(n, pos);
}

export function nearFriendly(s: BattleState, ctx: BattleCtx, pos: Vec2, maxDist: number, who: MechanicOwner = 'player'): boolean {
  const r2 = maxDist * maxDist;
  if (s.units.some((u) => u.controller === who && u.hp > 0 && dist2(u.pos, pos) <= r2)) return true;
  return ctx.mission.map.points.some((p) => s.points[p.id]?.owner === 'player' && dist2(p.pos, pos) <= r2);
}

/** 변이할 수 있는 아군 생체 유닛 (아직 변이하지 않은 것만) */
export function mutableIn(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player'): UnitState[] {
  const r2 = radius * radius;
  return s.units.filter((u) => u.controller === who && u.hp > 0 && dist2(u.pos, pos) <= r2
    && (unitById.get(u.defId)?.tags.includes('bio') ?? false)
    && !u.buffs.some((b) => b.key === MUTATION_KEY));
}

export const livingTitans = (s: BattleState, unitId: Id, who: MechanicOwner = 'player') =>
  s.units.filter((u) => u.defId === unitId && u.controller === who && u.hp > 0);

function titanInRange(s: BattleState, unitId: Id, range: number, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  let best: UnitState | null = null;
  let bestD = range * range;
  for (const t of livingTitans(s, unitId, who)) {
    const d = dist2(t.pos, pos);
    if (d <= bestD) { bestD = d; best = t; }
  }
  return best;
}

/* ───────────── 숙주 장악 (4.22 베스파) ───────────── */

export const HOST_COLOR = '#ff6fb5';
const HOST_KEY = 'host';
type HostMech = Extract<CommanderMechanic, { type: 'hostTakeover' }>;

/** 구역 안에서 빼앗을 수 있는 적 (체력이 큰 것부터). 보스·시설·열차·기본 체력 hpCap 초과는 뺀다 */
export function takeoverTargets(s: BattleState, pos: Vec2, m: Pick<HostMech, 'radius' | 'hpCap'>, who: MechanicOwner = 'player'): UnitState[] {
  const r2 = m.radius * m.radius;
  const mySide = who === 'player' || who === 'allyAI' ? 'player' : 'enemy';
  return s.units
    .filter((u) => {
      if (u.hp <= 0 || u.side === mySide || dist2(u.pos, pos) > r2) return false;
      const def = unitById.get(u.defId);
      if (!def || def.tags.includes('boss') || def.tags.includes('structure') || def.tags.includes('train')) return false;
      return def.stats.maxHp <= m.hpCap;
    })
    .sort((a, b) => b.stats.maxHp - a.stats.maxHp);
}

/* ───────────── 얼음 성소 (4.23 린네아) ───────────── */

export const SANCTUM_COLOR = '#8ff0dc';
const SANCTUM_ALLY = 'sanctumA';
type SanctumMech = Extract<CommanderMechanic, { type: 'frostSanctum' }>;

export function activeSanctum(s: BattleState, who: MechanicOwner = 'player'): { x: number; y: number; until: number } | null {
  const e = mstate(s, who).sanctum;
  return e && e.until > s.time ? e : null;
}

/** 0.25초마다: 안의 내 병력에 보호·회복 버프, 안의 적은 느리게. 닫히는 순간 안의 적은 얼어붙는다 */
function updateSanctum(s: BattleState, m: SanctumMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const e = st.sanctum;
  if (!e) return;
  const ended = e.until <= s.time;
  if (!ended) marchSanctum(s, e, m.radius, who, dt); // 린네아 「행진 성소」 교리: 병력 무리를 따라 걷는다
  if (!ended && Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const r2 = m.radius * m.radius;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const near = dist2(u.pos, e) <= r2;
    const inside = !ended && near;
    if (u.side === 'enemy') {
      if (inside && u.stats.moveSpeed > 0) {
        const cur = s.time < u.slowUntil ? u.slowFactor : 1;
        if (cur > m.slow) u.slowFactor = m.slow;
        if (cur > 0) u.slowUntil = Math.max(u.slowUntil, s.time + 0.35);
        u.chilledUntil = s.time + 0.35;
      }
      if (ended && near && m.freeze > 0) {
        u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + m.freeze);
        u.cooldown = Math.max(u.cooldown, m.freeze);
        u.chilledUntil = s.time + m.freeze;
        emit(s, 'ring', u.pos, SANCTUM_COLOR, { life: Math.min(1, m.freeze), size: u.radius * 2.6 });
      }
      continue;
    }
    if (u.controller !== who) continue;
    const has = u.buffs.some((b) => b.key === SANCTUM_ALLY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: SANCTUM_ALLY, until: PERMANENT, modifiers: m.allyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== SANCTUM_ALLY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (ended) { st.sanctum = null; emit(s, 'ring', e, SANCTUM_COLOR, { life: 0.6, size: m.radius * 2 }); }
}

/* ───────────── 물보라 샘 (4.74 마렌) ───────────── */

export const SPRING_COLOR = '#38c8ff';
const SPRING_ALLY = 'springA';
type SpringMech = Extract<CommanderMechanic, { type: 'tideSpring' }>;

export function activeSpring(s: BattleState, who: MechanicOwner = 'player'): { x: number; y: number; until: number; next: number } | null {
  const e = mstate(s, who).spring;
  return e && e.until > s.time ? e : null;
}

/** 0.25초마다: 안의 내 병력은 빨라지고, 안의 적은 느려진다. pulseEvery 초마다 물보라가 터져 안의 적을 치고 바깥으로 민다 */
function updateSpring(s: BattleState, ctx: BattleCtx, m: SpringMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const e = st.spring;
  if (!e) return;
  const ended = e.until <= s.time;
  const pulse = !ended && s.time >= e.next;
  if (pulse) e.next = s.time + m.pulseEvery;
  if (!ended && !pulse && Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const r2 = m.radius * m.radius;
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  // 마렌 교리: 맑은 샘(물보라가 내 병력을 고친다) · 소용돌이(가운데로 끌어당기고 더 아프다, 내 병력은 빨라지지 않는다)
  const mode = marPulseMode(s, who), pmul = marPulseMul(s, who), allyBuff = marAllyBuff(s, who);
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const inside = !ended && dist2(u.pos, e) <= r2;
    if (u.side === 'enemy') {
      if (!inside) continue;
      if (u.stats.moveSpeed > 0) {
        const cur = s.time < u.slowUntil ? u.slowFactor : 1;
        if (cur > m.slow) u.slowFactor = m.slow;
        if (cur > 0) u.slowUntil = Math.max(u.slowUntil, s.time + 0.35);
      }
      if (!pulse || mode === 'none') continue;
      const boss = unitById.get(u.defId)?.tags.includes('boss');
      damageUnit(s, ctx, u, m.pulseDamage * (boss ? 0.5 : 1) * pmul, null, 0);
      const def = unitById.get(u.defId);
      if (boss || def?.tags.includes('structure') || u.stats.moveSpeed <= 0) continue;
      const dx = u.pos.x - e.x, dy = u.pos.y - e.y;
      const d = Math.hypot(dx, dy);
      const ux = d > 0.5 ? dx / d : Math.cos(u.uid * 2.399), uy = d > 0.5 ? dy / d : Math.sin(u.uid * 2.399);
      const shove = mode === 'pull' ? -Math.min(WHIRL_PULL, Math.max(0, d - 20)) : m.push;
      const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * shove)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * shove)) };
      if (nav && blockedAt(nav, to)) continue;
      u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
      continue;
    }
    if (u.controller !== who) continue;
    if (pulse && inside) marPulseAlly(s, who, u, ratio(m.pulseDamage, plainMech('maren', 'tideSpring')?.pulseDamage));
    const has = u.buffs.some((b) => b.key === SPRING_ALLY);
    if ((inside && allyBuff) === has) continue;
    if (inside && allyBuff) u.buffs.push({ key: SPRING_ALLY, until: PERMANENT, modifiers: m.allyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== SPRING_ALLY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (pulse) {
    marPulseFx(s, who, e, m.radius);
    emit(s, 'ring', e, SPRING_COLOR, { life: 0.7, size: m.radius * 2 });
    emit(s, 'spark', e, '#e6fbff', { count: 14, speed: 170, life: 0.6, size: 2.5 });
    sound(s, 'boomSmall', e);
  }
  if (ended) { st.spring = null; emit(s, 'ring', e, SPRING_COLOR, { life: 0.6, size: m.radius * 2 }); }
}

/* ───────────── 이동 용광로 (4.75 이그나) ───────────── */

export const FURNACE_COLOR = '#ff7a2e';
const FURNACE_ALLY = 'furnaceA';
type FurnaceMech = Extract<CommanderMechanic, { type: 'furnace' }>;

export function activeFurnace(s: BattleState, who: MechanicOwner = 'player'): { x: number; y: number; until: number; next: number } | null {
  const e = mstate(s, who).furnace;
  return e && e.until > s.time ? e : null;
}

/** 0.25초마다: 안의 내 병력은 공격마다 화상을 더 쌓는다(allyModifiers). heatEvery 초마다 안의 적에게 열기 화상 1겹.
 *  끝나면 터져 burstRadius 에 burstDamage + 화상 2겹, 둘레에 쇳물 웅덩이 pools 개 */
function updateFurnace(s: BattleState, ctx: BattleCtx, m: FurnaceMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const e = st.furnace;
  if (!e) return;
  const ended = e.until <= s.time;
  const heat = !ended && s.time >= e.next;
  if (heat) e.next = s.time + m.heatEvery;
  if (!ended && !heat && Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const r2 = m.radius * m.radius;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const inside = !ended && dist2(u.pos, e) <= r2;
    if (u.side === 'enemy') {
      if (inside && heat) applyBurn(s, u, 1);
      continue;
    }
    if (u.controller !== who) continue;
    const has = u.buffs.some((b) => b.key === FURNACE_ALLY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: FURNACE_ALLY, until: PERMANENT, modifiers: m.allyModifiers });
    else u.buffs = u.buffs.filter((b) => b.key !== FURNACE_ALLY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (heat) emit(s, 'ember', e, '#ffb347', { count: 4, speed: 70, life: 0.8, size: 3, dir: -Math.PI / 2, spread: 1.4 });
  if (!ended) return;
  // 터진다: 쇳물이 사방으로 튄다
  st.furnace = null;
  damageArea(s, ctx, 'player', e, m.burstRadius, m.burstDamage, 0.5, null, 0, 0.5);
  burnArea(s, 'player', e, m.burstRadius, 2);
  explosionFx(s, e, m.burstRadius, FURNACE_COLOR);
  emit(s, 'ember', e, '#ffd24a', { count: 30, speed: m.burstRadius * 2, life: 0.9, size: 3.5 });
  sound(s, 'boomBig', e);
  for (let i = 0; i < m.pools; i++) {
    const a = (i / m.pools) * Math.PI * 2 + randRange(s, -0.4, 0.4);
    const d = m.burstRadius * randRange(s, 0.35, 0.85);
    let p = { x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d };
    const nav = navOf(ctx.mission);
    if (nav && blockedAt(nav, p)) p = { x: e.x, y: e.y };
    startEffect(s, { kind: 'zone', radius: m.poolRadius, duration: m.poolLife, tickInterval: 0.5, damagePerTick: m.poolDps * 0.5, burn: 1 }, 'player', p, 0, 1);
  }
}

/* ───────────── 과부하 폭주 (4.45, 레녹스) ───────────── */

export const SUIT_COLOR = '#62e0d0';
const OD_KEY = 'overdrive';
const HEAT_KEY = 'overheat';
type OdMech = Extract<CommanderMechanic, { type: 'overdrive' }>;

export function suitHero(s: BattleState, m: Pick<OdMech, 'heroId'>, who: MechanicOwner = 'player'): UnitState | undefined {
  return s.units.find((u) => u.defId === m.heroId && u.controller === who && u.hp > 0);
}

/** 지금 상태: 폭주 남은 초, 과열 남은 초, 출력(0~1) */
export function overdriveOf(s: BattleState, who: MechanicOwner = 'player'): { active: number; heat: number; charge: number; level?: number; stall?: number } {
  const st = mstate(s, who);
  const od = st.overdrive;
  const out = { active: Math.max(0, (od?.until ?? 0) - s.time), heat: Math.max(0, (od?.heatUntil ?? 0) - s.time), charge: st.charge };
  // 과열 운전 교리: 켜 둔 동안의 열(0~1)과 멈춰 선 남은 초
  if (lxDocOf(s, who) !== 'heat') return out;
  return { ...out, level: od?.start !== undefined && out.active > 0 ? Math.min(1, (s.time - od.start) / HEAT_SEC) : 0, stall: Math.max(0, (od?.stallUntil ?? 0) - s.time) };
}

/** 과열 운전 교리: 켜 둔 폭주를 식힌다 (그때 열만큼만 과열) */
function ventOverdrive(s: BattleState, m: OdMech, who: MechanicOwner, full: boolean): void {
  const st = mstate(s, who);
  const od = st.overdrive!;
  const lv = Math.min(1, (s.time - (od.start ?? s.time)) / HEAT_SEC);
  od.until = s.time;
  od.heatUntil = s.time + (full ? STALL_SEC + m.overheat : Math.max(VENT_MIN, m.overheat * lv));
  od.start = undefined; od.k = undefined;
  const hero = suitHero(s, m, who);
  if (!hero) return;
  hero.buffs = hero.buffs.filter((b) => b.key !== OD_KEY);
  if (full) { od.stallUntil = s.time + STALL_SEC; stallSuit(s, hero); }
  else {
    hero.hp = Math.min(hero.stats.maxHp, hero.hp + hero.stats.maxHp * VENT_HEAL * lv);
    emit(s, 'smoke', hero.pos, '#dfe6ea', { count: 10, speed: 90, life: 0.9, size: hero.radius * 1.1, drag: 1.5 });
    emit(s, 'ring', hero.pos, '#9ff5e6', { life: 0.5, size: hero.radius * 5 });
    sound(s, 'thrust', hero.pos);
  }
}

/** 폭주 켜기. 출력이 덜 찼거나 강화복이 없으면 실패 */
export function useOverdrive(s: BattleState, who: MechanicOwner = 'player'): MechanicResult {
  const m = mechanicOf(s, who);
  if (m?.type !== 'overdrive') return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const hero = suitHero(s, m, who);
  if (!hero) return { ok: false, reason: 'noTitan' };
  const od = overdriveOf(s, who);
  const doc = lxDocOf(s, who);
  // 과열 운전: 켜 둔 동안 다시 누르면 식힌다
  if (doc === 'heat' && od.active > 0) { ventOverdrive(s, m, who, false); return { ok: true }; }
  if (od.active > 0 || od.heat > 0 || st.charge < 1) return { ok: false, reason: 'charge' };
  st.charge = 0;
  if (doc === 'heat') {
    // 저절로 끝나지 않는다 (열이 가득 차면 updateOverdrive 가 멈춰 세운다)
    st.overdrive = { until: s.time + 1e6, heatUntil: s.time + 1e6, beamAt: s.time + 0.4, start: s.time, k: heatK(0) };
    setOdBuff(s, hero, OD_KEY, st.overdrive.until, scaleMods(m.burst, heatK(0)), m.burstProjectile);
  } else {
    st.overdrive = { until: s.time + m.duration, heatUntil: s.time + m.duration + m.overheat, beamAt: s.time + 0.4 };
    setOdBuff(s, hero, OD_KEY, st.overdrive.until, m.burst, m.burstProjectile);
  }
  st.uses = (st.uses ?? 0) + 1;
  emit(s, 'ring', hero.pos, SUIT_COLOR, { life: 0.5, size: hero.radius * 7 });
  emit(s, 'spark', hero.pos, SUIT_COLOR, { count: 18, speed: 200, life: 0.5, size: 3, drag: 2 });
  sound(s, 'suitShift', hero.pos);
  return { ok: true };
}

function setOdBuff(s: BattleState, u: UnitState, key: string, until: number, mods: StatModifier[], projectile?: ProjectileDef): void {
  u.buffs = u.buffs.filter((x) => x.key !== key);
  u.buffs.push({ key, until, modifiers: mods, ...(projectile ? { projectile } : {}) });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

function updateOverdrive(s: BattleState, ctx: BattleCtx, m: OdMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const hero = suitHero(s, m, who);
  const od = st.overdrive;
  const active = !!od && s.time < od.until;
  const heat = !!od && !active && s.time < od.heatUntil;
  const doc = lxDocOf(s, who);
  if (doc === 'drop') landSuitDrops(s, ctx);
  if (!hero) {
    // 과열 운전: 강화복이 쓰러지면 켜 둔 폭주도 꺼진다 (과열 없이)
    if (active && od!.start !== undefined) { od!.until = s.time; od!.heatUntil = s.time; od!.start = undefined; od!.k = undefined; }
    return;
  }
  // 무인 편대: 강화복 곁 무인기 (폭주 동안 더 붙는다)
  if (doc === 'wing') setWing(s, hero, WING + (active ? WING_OD : 0));
  if (active && od!.start !== undefined) {
    // 과열 운전: 열만큼 세진다. 가득 차면 멈춰 선다
    const lv = (s.time - od!.start) / HEAT_SEC;
    if (lv >= 1) { ventOverdrive(s, m, who, true); return; }
    const k = Math.round(heatK(lv) * 20) / 20;
    if (k !== od!.k || !hero.buffs.some((b) => b.key === OD_KEY)) { od!.k = k; setOdBuff(s, hero, OD_KEY, od!.until, scaleMods(m.burst, k), m.burstProjectile); }
    if (lv > 0.75 && Math.floor(s.time * 6) !== Math.floor((s.time - dt) * 6)) emit(s, 'ember', hero.pos, HEAT_COLOR, { count: 2, speed: 90, life: 0.5, size: 2.6, dir: -Math.PI / 2, spread: 1.2 });
  }
  if (active) {
    // 다시 나온 강화복에도 폭주를 입힌다
    if (!hero.buffs.some((b) => b.key === OD_KEY)) setOdBuff(s, hero, OD_KEY, od!.until, m.burst, m.burstProjectile);
    if (Math.floor(s.time * 5) !== Math.floor((s.time - dt) * 5)) emit(s, 'ember', hero.pos, SUIT_COLOR, { count: 2, speed: 70, life: 0.4, size: 2.2 });
    if (s.time >= od!.beamAt) {
      od!.beamAt = s.time + m.chestEvery;
      const r2 = m.chestRange ** 2;
      let best: UnitState | undefined, bd = Infinity;
      for (const e of s.units) {
        if (e.side === hero.side || e.hp <= 0) continue;
        const d = dist2(e.pos, hero.pos);
        if (d < r2 && d < bd) { bd = d; best = e; }
      }
      if (best) {
        const dir = Math.atan2(best.pos.y - hero.pos.y, best.pos.x - hero.pos.x);
        hero.facing = dir; hero.turretAngle = dir;
        startEffect(s, { kind: 'beam', width: m.chestWidth, length: m.chestRange, damagePerSecond: m.chestDamage / 0.5, duration: 0.5 },
          hero.side, hero.pos, dir, 1, 'lnx_unibeam', hero.uid);
        sound(s, 'shotBeam', hero.pos);
      }
    }
    return;
  }
  if (heat) {
    if (!hero.buffs.some((b) => b.key === HEAT_KEY)) {
      hero.buffs = hero.buffs.filter((b) => b.key !== OD_KEY);
      setOdBuff(s, hero, HEAT_KEY, od!.heatUntil, m.heat);
      emit(s, 'smoke', hero.pos, '#c9d3da', { count: 8, speed: 50, life: 1.2, size: hero.radius * 1.2, drag: 1.2 });
    }
    if (Math.floor(s.time * 2) !== Math.floor((s.time - dt) * 2)) emit(s, 'smoke', hero.pos, '#aab4bb', { count: 2, speed: 30, life: 1, size: hero.radius, drag: 1.2 });
    return;
  }
  if (st.charge < 1) {
    const fight = enemyWithin(s, hero.pos, m.combatRadius, hero.side);
    st.charge = Math.min(1, st.charge + dt / (fight ? m.combatTime : m.idleTime));
  }
  void ctx;
}

function enemyWithin(s: BattleState, p: Vec2, r: number, side: UnitState['side']): boolean {
  const r2 = r * r;
  for (const e of s.units) if (e.side !== side && e.hp > 0 && dist2(e.pos, p) < r2) return true;
  return false;
}

/* ───────────── 결투 선포 (4.47, 항성 대검 기사) ───────────── */

export const DUEL_COLOR = '#ffb347';
const DUEL_RALLY = 'duelRally';
type DuelMech = Extract<CommanderMechanic, { type: 'duel' }>;

/** 결투 상대 고르기: 사령관 곁(pickRadius)의 적 가운데 보스 > 중장갑 > 장갑 순, 같으면 최대 체력이 큰 것 */
export function duelPick(s: BattleState, hero: UnitState, m: Pick<DuelMech, 'pickRadius'>): UnitState | undefined {
  const r2 = m.pickRadius ** 2;
  let best: UnitState | undefined, bs = -1;
  for (const e of s.units) {
    if (e.side === hero.side || e.hp <= 0 || dist2(e.pos, hero.pos) > r2) continue;
    const def = unitById.get(e.defId);
    if (!def || def.stats.moveSpeed <= 0 && !def.tags.includes('boss')) continue;
    const tier = def.tags.includes('boss') ? 3 : def.tags.includes('heavy') ? 2 : def.tags.includes('armored') ? 1 : 0;
    const score = tier * 1e6 + e.stats.maxHp;
    if (score > bs) { bs = score; best = e; }
  }
  return best;
}

/** 지금 상태: 결투 남은 초, 다시 쓸 때까지 남은 초, 상대, 이긴 횟수 */
export function duelOf(s: BattleState, who: MechanicOwner = 'player'): { active: number; wait: number; target: UnitState | undefined; wins: number } {
  const st = mstate(s, who);
  const d = st.duel;
  const target = d ? s.units.find((u) => u.uid === d.targetUid && u.hp > 0) : undefined;
  return { active: d ? Math.max(0, d.until - s.time) : 0, wait: Math.max(0, (st.duelReadyAt ?? 0) - s.time), target, wins: st.duelWins ?? 0 };
}

/** 결투 선포: 상대를 저절로 골라 결투장을 연다 */
export function useDuel(s: BattleState, who: MechanicOwner = 'player'): MechanicResult {
  const m = mechanicOf(s, who);
  if (m?.type !== 'duel') return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const hero = suitHero(s, m, who);
  if (!hero) return { ok: false, reason: 'noTitan' };
  if (st.duel || s.time < (st.duelReadyAt ?? 0)) return { ok: false, reason: 'charge' };
  // 벨로 교리 (veloDoc.ts): 방패 서약은 도발, 사냥 선포는 낙인, 연속 결투는 짧은 결투
  const doc = vloDocOf(s, who);
  if (doc === 'guard') return guardShout(s, hero, st, m) ? { ok: true } : { ok: false, reason: 'noTarget' };
  const foe = duelPick(s, hero, doc === 'hunt' ? { pickRadius: VLO_HUNT_PICK } : m);
  if (!foe) return { ok: false, reason: 'noTarget' };
  if (doc === 'hunt') { startHunt(s, st, hero, foe, m); return { ok: true }; }
  openDuel(s, st, m, hero, foe, doc === 'chain' ? CHAIN_DUR : m.duration);
  if (doc === 'chain') st.duelReadyAt = s.time + CHAIN_DUR + CHAIN_REST * restMul(m);
  return { ok: true };
}

function openDuel(s: BattleState, st: MechanicState, m: DuelMech, hero: UnitState, foe: UnitState, dur: number): void {
  const until = s.time + dur;
  st.duel = { heroUid: hero.uid, targetUid: foe.uid, center: { x: (hero.pos.x + foe.pos.x) / 2, y: (hero.pos.y + foe.pos.y) / 2 }, until };
  st.duelReadyAt = s.time + m.cooldown;
  st.uses = (st.uses ?? 0) + 1;
  hero.duel = { partner: foe.uid, until, partnerMul: 1, otherMul: m.otherMul };
  foe.duel = { partner: hero.uid, until, partnerMul: m.partnerMul, otherMul: 1 };
  hero.order = { type: 'attack', targetUid: foe.uid };
  hero.targetUid = foe.uid;
  emit(s, 'ring', st.duel.center, DUEL_COLOR, { life: 0.7, size: m.arenaRadius * 2 });
  emit(s, 'spark', foe.pos, DUEL_COLOR, { count: 14, speed: 160, life: 0.5, size: 3, drag: 2 });
  sound(s, 'duel', hero.pos);
}

/** 결투 승리: 곁의 아군 사기 상승 (공격 속도) */
function duelRally(s: BattleState, m: DuelMech, at: Vec2, side: UnitState['side']): void {
  const r2 = m.rallyRadius ** 2;
  for (const u of s.units) {
    if (u.side !== side || u.hp <= 0 || dist2(u.pos, at) > r2) continue;
    u.buffs = u.buffs.filter((b) => b.key !== DUEL_RALLY);
    u.buffs.push({ key: DUEL_RALLY, until: s.time + m.rallyDuration, modifiers: m.rally });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  emit(s, 'ring', at, DUEL_COLOR, { life: 0.8, size: m.rallyRadius * 2 });
  emit(s, 'spark', at, '#fff1c2', { count: 24, speed: 220, life: 0.6, size: 3, drag: 2 });
  sound(s, 'duel', at);
}

function endDuel(st: MechanicState, hero: UnitState | undefined, foe: UnitState | undefined): void {
  if (hero) { hero.duel = undefined; if (hero.order.type === 'attack') hero.order = { type: 'idle' }; }
  if (foe) foe.duel = undefined;
  st.duel = null;
}

function updateDuel(s: BattleState, m: DuelMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  const d = st.duel;
  if (!d) return;
  const doc = vloDocOf(s, who);
  if (d.hunt) { huntTick(s, m, who, st, (at) => duelRally(s, m, at, 'player')); return; } // 벨로 「사냥 선포」 교리
  const hero = s.units.find((u) => u.uid === d.heroUid && u.hp > 0);
  const foe = s.units.find((u) => u.uid === d.targetUid && u.hp > 0);
  if (!hero) { endDuel(st, undefined, foe); return; }
  if (!foe && doc === 'chain') {
    // 벨로 「연속 결투」 교리: 조금 회복하고 곧바로 다음 상대와 (없으면 사슬이 끊긴다)
    endDuel(st, hero, undefined);
    st.duelWins = (st.duelWins ?? 0) + 1;
    hero.hp = Math.min(hero.stats.maxHp, hero.hp + hero.stats.maxHp * CHAIN_HEAL);
    const next = duelPick(s, hero, m);
    if (next) { openDuel(s, st, m, hero, next, CHAIN_DUR); st.duelReadyAt = s.time + CHAIN_DUR + CHAIN_REST * restMul(m); (s.docTally ??= {}).chain = (s.docTally.chain ?? 0) + 1; }
    return;
  }
  if (!foe) {
    // 이겼다: 체력 회복 · 대기시간 돌려받기 · 곁의 아군 사기 상승
    endDuel(st, hero, undefined);
    st.duelWins = (st.duelWins ?? 0) + 1;
    hero.hp = Math.min(hero.stats.maxHp, hero.hp + hero.stats.maxHp * m.winHeal);
    const left = Math.max(0, (st.duelReadyAt ?? 0) - s.time);
    st.duelReadyAt = s.time + left * (1 - m.winRefund);
    duelRally(s, m, hero.pos, hero.side);
    return;
  }
  // 시간이 다 됐거나 상대가 결투장 밖으로 달아나면 끝
  if (s.time >= d.until || dist2(foe.pos, d.center) > (m.arenaRadius + foe.radius + 30) ** 2) { endDuel(st, hero, foe); return; }
  // 결투 중: 사령관은 상대만 노린다 (도약 등으로 명령이 바뀌어도 다시 겨눈다)
  if (hero.order.type !== 'attack' || hero.order.targetUid !== foe.uid) hero.order = { type: 'attack', targetUid: foe.uid };
  hero.targetUid = foe.uid;
  if (Math.floor(s.time * 2) !== Math.floor((s.time - 0.05) * 2)) emit(s, 'ember', foe.pos, DUEL_COLOR, { count: 2, speed: 40, life: 0.6, size: 2.5 });
}

/* ───────────── 4.55 위상 돌진 (이온) ───────────── */

type DashMech = Extract<CommanderMechanic, { type: 'phaseDash' }>;
const DASH_COLOR = '#7fe9ff';
/** 보스는 덜 묶인다 */
const DASH_BOSS_STUN = 0.35;

/**
 * 내려설 자리: 누른 곳까지(최대 maxDistance) 공간을 건너뛴다 — 지형은 넘지만 막힌 곳 '위'에는 서지 않으므로
 * 끝점에서 사령관 쪽으로 물러나며 처음 비어 있는 곳. 거의 안 움직이면 null
 */
export function dashLanding(s: BattleState, ctx: BattleCtx, m: Pick<DashMech, 'heroId' | 'maxDistance'>, pos: Vec2, who: MechanicOwner = 'player'): Vec2 | null {
  const h = suitHero(s, m, who);
  if (!h) return null;
  const dx = pos.x - h.pos.x, dy = pos.y - h.pos.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) return null;
  const k = Math.min(1, m.maxDistance / d);
  const end = { x: h.pos.x + dx * k, y: h.pos.y + dy * k };
  const { width, height } = ctx.mission.map;
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const t = 1 - i / steps;
    const p = { x: Math.max(4, Math.min(width - 4, h.pos.x + (end.x - h.pos.x) * t)), y: Math.max(4, Math.min(height - 4, h.pos.y + (end.y - h.pos.y) * t)) };
    if (!blockedAtPos(ctx, p)) return (p.x - h.pos.x) ** 2 + (p.y - h.pos.y) ** 2 < 900 ? null : p;
  }
  return null;
}

/** 거리 밖 돌진을 기다리는 최대 시간(초) — 그 안에 못 다가가면 취소 */
const DASH_WALK_LIMIT = 10;

/** 누른 곳 가까이(60)에 있는 적 하나 (가장 가까운 것) — 걸어가는 동안 그 적을 따라간다 */
function dashFoeAt(s: BattleState, h: UnitState, pos: Vec2): UnitState | null {
  let best: UnitState | null = null, bd = 60 * 60;
  for (const e of s.units) {
    if (e.side === h.side || e.hp <= 0) continue;
    const d = (e.pos.x - pos.x) ** 2 + (e.pos.y - pos.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/** 4.72 거리 밖 돌진: 걸어가다 거리 안에 들면 돌진. 영웅이 쓰러지거나 다른 명령을 받거나 너무 오래 걸리면 취소 */
function updateDashWalk(s: BattleState, ctx: BattleCtx, m: DashMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  const p = st.dashPending;
  if (!p) return;
  const h = suitHero(s, m, who);
  const stop = () => { st.dashPending = null; };
  if (!h || st.charge < 1 || s.time > p.until) { if (h && h.order.type === 'move') h.order = { type: 'idle' }; stop(); return; }
  // 다른 명령을 내렸으면 돌진도 그만둔다
  if (h.order.type !== 'move' || Math.hypot(h.order.pos.x - p.x, h.order.pos.y - p.y) > 1) { stop(); return; }
  if (p.uid !== null) {
    const foe = s.units.find((e) => e.uid === p.uid && e.hp > 0);
    // 길찾기를 매 틱 다시 하지 않게, 적이 조금 이상 움직였을 때만 목적지를 고친다
    if (foe && (foe.pos.x - p.x) ** 2 + (foe.pos.y - p.y) ** 2 > 16 * 16) { p.x = foe.pos.x; p.y = foe.pos.y; h.order = { type: 'move', pos: { x: p.x, y: p.y } }; }
  }
  if (Math.hypot(p.x - h.pos.x, p.y - h.pos.y) > m.maxDistance) return;
  const land = dashLanding(s, ctx, m, p, who);
  stop();
  if (!land) { h.order = { type: 'idle' }; return; }
  const kills = phaseDash(s, ctx, m, h, land, who);
  st.charge = chargeAfterDash(s, st, who, kills, h);
  dashChain(s, who, h, kills); // 케일 「연속 돌격」 교리
  if (who === 'player') { st.uses = (st.uses ?? 0) + 1; sound(s, 'ready'); }
}

/** 이온 「호위 검」 교리: 충전이 차 있으면 크게 다친 내 병력 곁으로 저절로 건너가 둘레의 적을 벤다 */
function guardAuto(s: BattleState, ctx: BattleCtx, m: DashMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (st.charge < 1 || st.dashPending || Math.floor(s.time * 4) === Math.floor((s.time - 1 / 30) * 4)) return;
  const h = suitHero(s, m, who);
  if (!h) return;
  const ally = guardPick(s, h, m.maxDistance);
  if (!ally) return;
  const far = (ally.pos.x - h.pos.x) ** 2 + (ally.pos.y - h.pos.y) ** 2 > (GUARD_RADIUS * 0.5) ** 2;
  const land = far ? dashLanding(s, ctx, m, ally.pos, who) : null;
  if (land) phaseDash(s, ctx, m, h, land, who);
  guardStrike(s, h, m.damage, m.stun, (e, dmg) => damageUnit(s, ctx, e, dmg, h.uid, 0));
  st.charge = 0;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
}

/** 지나온 길(폭 width)의 적을 베고 묶는다. 쓰러뜨린 수 */
function phaseDash(s: BattleState, ctx: BattleCtx, m: DashMech, h: UnitState, land: Vec2, who: MechanicOwner = 'player'): number {
  const from = { ...h.pos };
  const dmgMul = ionDashDamageMul(s, who); // 이온 「잇단 베기」 교리: 돌진 피해가 약하다
  let kills = 0;
  const vx = land.x - from.x, vy = land.y - from.y;
  const len2 = vx * vx + vy * vy || 1;
  const half = m.width / 2;
  const col = m.color ?? DASH_COLOR;
  for (const e of s.units) {
    if (e.side === h.side || e.hp <= 0) continue;
    const t = Math.max(0, Math.min(1, ((e.pos.x - from.x) * vx + (e.pos.y - from.y) * vy) / len2));
    const cx = from.x + vx * t, cy = from.y + vy * t;
    if ((e.pos.x - cx) ** 2 + (e.pos.y - cy) ** 2 > (half + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, m.damage * dmgMul, h.uid, 0);
    if (e.hp <= 0) { kills++; continue; }
    const boss = unitById.get(e.defId)?.tags.includes('boss');
    const stun = m.stun * (boss ? DASH_BOSS_STUN : 1);
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + stun); e.cooldown = Math.max(e.cooldown, stun);
    if (m.chill) e.chilledUntil = Math.max(e.chilledUntil ?? 0, s.time + stun);
    emit(s, 'spark', e.pos, col, { count: 5, speed: 130, life: 0.3, size: 2.4 });
  }
  const steps = Math.max(3, Math.round(Math.sqrt(len2) / 40));
  for (let i = 1; i < steps; i++) emit(s, 'ember', { x: from.x + vx * i / steps, y: from.y + vy * i / steps }, col, { life: 0.4, size: 3 });
  emit(s, 'flash', from, '#e8fdff', { life: 0.2, size: h.radius * 4 });
  emit(s, 'ring', land, col, { life: 0.5, size: m.width * 2 });
  h.pos = { ...land }; h.path = undefined; h.vel.x = 0; h.vel.y = 0;
  h.order = { type: 'idle' }; h.post = { ...land }; h.chaseUid = null;   // 4.70 내달린 자리를 새 초소로 (예전 자리로 걸어 돌아가지 않게)
  h.leapFrom = from; h.leapAt = s.time;
  const a = Math.atan2(vy, vx); h.facing = a; h.turretAngle = a;
  if (ionDashGuard(s, who)) heroGuard(s, h, m.guard); // 「잇단 베기」 교리는 돌진 뒤 덜 맞지 않는다
  sound(s, 'slash', land);
  return kills;
}

/* ───────────── 4.56 영혼 수확 (카론) ───────────── */

type HarvestMech = Extract<CommanderMechanic, { type: 'soulHarvest' }>;
const HARVEST_COLOR = '#b9a6ff';

/** 카론 곁(castRange)인가 */
function harvestInRange(s: BattleState, m: HarvestMech, pos: Vec2, who: MechanicOwner): boolean {
  const h = suitHero(s, m, who);
  if (!h) return false;
  const r = m.castRange + h.radius;
  return dist2(h.pos, pos) <= r * r;
}

/** 바칠 수 있는 내 병력: 반지름 안, 사령관·분신·망령·건물·무적 제외. 체력이 적은 것부터 maxUnits 기 */
export function harvestVictims(s: BattleState, m: Pick<HarvestMech, 'radius' | 'maxUnits'>, pos: Vec2, who: MechanicOwner = 'player'): UnitState[] {
  const r2 = m.radius * m.radius;
  return s.units
    .filter((u) => u.controller === who && u.hp > 0 && !u.echo && !isHeroUnit(u) && !(u.invulnUntil !== undefined && s.time < u.invulnUntil)
      && !unitById.get(u.defId)?.tags.includes('structure') && dist2(u.pos, pos) <= r2)
    .sort((a, b) => a.hp - b.hp || a.uid - b.uid)
    .slice(0, m.maxUnits);
}

/** 바친다: 쓰러지며 잔향 파동(→ 카론이 넋을 거둠), 카론 회복, 하나마다 넋 탄환 */
function soulHarvest(s: BattleState, ctx: BattleCtx, m: HarvestMech, h: UnitState, pos: Vec2, victims: UnitState[]): void {
  let heal = 0;
  for (const v of victims) {
    const at = { ...v.pos };
    heal += v.stats.maxHp * m.heal;
    killUnit(s, ctx, v);
    // 넋 탄환: 쓰러진 자리에서 가장 가까운 적(boltRange 안)에게
    let best: UnitState | null = null, bd = m.boltRange * m.boltRange;
    for (const e of s.units) {
      if (e.side === h.side || e.hp <= 0) continue;
      const d = dist2(e.pos, at);
      if (d <= bd) { bd = d; best = e; }
    }
    if (best) {
      damageUnit(s, ctx, best, m.boltDamage, h.uid, 0);
      for (let k = 1; k <= 4; k++) emit(s, 'ember', { x: at.x + (best.pos.x - at.x) * k / 5, y: at.y + (best.pos.y - at.y) * k / 5 }, HARVEST_COLOR, { life: 0.4, size: 3.2 });
      emit(s, 'spark', best.pos, '#e4dcff', { count: 5, speed: 120, life: 0.3, size: 2.4 });
    }
  }
  h.hp = Math.min(h.stats.maxHp, h.hp + heal);
  emit(s, 'ring', pos, HARVEST_COLOR, { life: 0.8, size: m.radius * 2 });
  emit(s, 'smoke', pos, '#4b4458', { count: 8, speed: 50, life: 1.3, size: 16, drag: 1 });
  emit(s, 'flash', h.pos, '#d8ccff', { life: 0.25, size: h.radius * 3 });
  sound(s, 'slash', pos);
}

/* ───────────── 궤도 함선 (4.71, 항성 지휘형 아스테르) ───────────── */

export const SHIP_COLOR = '#ff7b54';
const SHIP_HEAL = '#7dffb0';
const SHIP_DOME = '#ffc48a';
type ShipMech = Extract<CommanderMechanic, { type: 'orbitalShip' }>;
export const SHIP_ACTIONS: readonly ShipAction[] = ['barrage', 'supply', 'shield'];
export const SHIP_LABEL: Record<ShipAction, string> = { barrage: '궤도 포격', supply: '보급 투하', shield: '방어막' };

/** 지금 고른 지원 (처음엔 궤도 포격) */
export function shipPickOf(s: BattleState, who: MechanicOwner = 'player'): ShipAction {
  return mstate(s, who).shipPick ?? 'barrage';
}
export function setShipPick(s: BattleState, k: ShipAction, who: MechanicOwner = 'player'): void {
  mstate(s, who).shipPick = k;
}
/** 함선 동력과 최대치 (함선 장치가 아니면 null) */
export function shipOf(s: BattleState, who: MechanicOwner = 'player'): { power: number; max: number; m: ShipMech } | null {
  const m = mechanicOf(s, who);
  if (m?.type !== 'orbitalShip') return null;
  return { power: mstate(s, who).shipPower ?? 0, max: m.maxPower, m };
}

/** 지원을 부른다: 동력을 쓰고, delay 초 뒤 내려앉는다 (그동안 땅에 표시) */
function callShip(s: BattleState, m: ShipMech, k: ShipAction, pos: Vec2, who: MechanicOwner): void {
  const st = mstate(s, who);
  const a = m[k];
  st.shipPower = Math.max(0, (st.shipPower ?? 0) - a.cost);
  st.charge = st.shipPower / m.maxPower;
  const r = k === 'barrage' ? m.barrage.spread : m[k].radius;
  (st.shipCalls ??= []).push({ kind: k, x: pos.x, y: pos.y, r, from: s.time, at: s.time + a.delay });
  const col = k === 'barrage' ? SHIP_COLOR : k === 'supply' ? SHIP_HEAL : SHIP_DOME;
  emit(s, 'ring', pos, col, { life: 0.8, size: r * 2 });
  sound(s, k === 'barrage' ? 'shotHeavy' : 'ready', pos);
}

function updateShip(s: BattleState, m: ShipMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  // 내 병력이 적과 맞붙어 있으면 동력이 더 빨리 찬다
  const r2 = m.combatRadius * m.combatRadius;
  let fighting = false;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    if (s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) < r2)) { fighting = true; break; }
  }
  const before = st.shipPower ?? 0;
  // 아스테르 「함선 증원」 교리: 싸울 때 절반만 더 빨리 찬다
  const combat = fighting ? m.combatRate * (astDocOf(s, who) === 'fleet' ? FLEET_COMBAT : 1) : 0;
  st.shipPower = Math.min(m.maxPower, before + dt * (m.rate + combat));
  st.charge = st.shipPower / m.maxPower;
  if (who === 'player' && before < m.maxPower && st.shipPower >= m.maxPower) sound(s, 'ready');
  updateAstDoc(s, m, who); // 아스테르 교리: 동력을 저절로 쓰는 곳
  const calls = st.shipCalls;
  if (!calls?.length) return;
  const due = calls.filter((c) => c.at <= s.time);
  if (!due.length) return;
  st.shipCalls = calls.filter((c) => c.at > s.time);
  for (const c of due) landShip(s, m, c, who);
}

function landShip(s: BattleState, m: ShipMech, c: { kind: ShipAction; x: number; y: number }, who: MechanicOwner): void {
  const pos = { x: c.x, y: c.y };
  if (c.kind === 'barrage') {
    const b = m.barrage;
    startEffect(s, { kind: 'bombardment', shells: b.shells, interval: b.interval, spread: b.spread, shellRadius: b.shellRadius, damagePerShell: b.damage }, 'player', pos, 0, 1);
    if (who === 'player') s.shake = Math.min(1, s.shake + 0.25);
    return;
  }
  if (c.kind === 'supply') {
    const p = m.supply;
    startEffect(s, { kind: 'heal', amount: p.heal, radius: p.radius }, 'player', pos, 0, 1);
    if (who === 'player') { s.resources.alloy += p.alloy; s.resources.ether += p.ether; }
    else if (s.ally) { s.ally.alloy += p.alloy; s.ally.ether += p.ether; }
    emit(s, 'flash', pos, SHIP_HEAL, { life: 0.25, size: p.radius });
    emit(s, 'ring', pos, SHIP_HEAL, { life: 0.9, size: p.radius * 2 });
    emit(s, 'smoke', pos, '#8a8f88', { count: 8, speed: 60, life: 1, size: 14, drag: 1 });
    sound(s, 'baseHit', pos);
    return;
  }
  const d = m.shield;
  startEffect(s, { kind: 'barrier', radius: d.radius, hp: d.hp, duration: d.duration }, 'player', pos, 0, 1);
  emit(s, 'ring', pos, SHIP_DOME, { life: 0.9, size: d.radius * 2.2 });
  sound(s, 'ready', pos);
}
