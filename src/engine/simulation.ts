/**
 * 전투 시뮬레이션 본체.
 * - 고정 시간 간격(STEP)으로만 진행한다. 배속은 호출 횟수로 처리(GameLoop).
 * - React 와 무관한 순수 TS. UI 는 command* 함수로만 상태를 바꾼다.
 */
import { hearSkill } from './mimic';
import { meltedOf, pourExtra } from './pour';
import { ARMOR, wornCount } from './wear';
import { asleepOf } from './coldRoom';
import { writTarget } from './writ';
import { waveFrom } from './waveFrom';
import { musterSpot } from './muster';
import { updateBaseGuard } from './baseGuard';
import { castIdle, castMiss } from './castReady';
import { waveStartTime } from './waveTime';
import { fleeStep, updateFear } from './fear';
import { updateDrones } from './drones';
import { updateBranDoc } from './branDoc';
import { QUEEN_CAP, arcDoctrine } from './archeDoc';
import { updateNerve } from './nerve';
import { josa } from './josa';
import { enemyCapped, updateSideOps } from './sideOps';
import { updateStarfall, updateThieves } from './starfall';
import { updateRace } from './race';
import { updatePush } from './push';
import { updateTorch } from './torch';
import { updateRelics } from './relics';
import { syncField, updateFieldWorks } from './fieldWorks';
import { updateOrbital } from './orbital';
import { updateDodge } from './dodge';
import { updateHungerSeep, updateReinforcements } from './phase2Rules';
import { arriveByTunnel, navNow, updatePhase3 } from './phase3Rules';
import { pairOf } from '../data/pairs';
import { ARMY_CAP, HERO_ARMY_PENALTY } from './types';
import { cleanSupplies, sortieSupplyById } from '../data/sortieSupplies';
import { initSortieFx, priciestBuildable, sortieOnSkill, sortieOnWave, updateSortieFx } from './sortieFx';
export { priciestBuildable } from './sortieFx';
import { ELITE_DAMAGE, ELITE_HP, ELITE_TWO_AT } from '../data/marked';
import { grantWaveClear, updateAlloyIncome, updateFloatTexts, updateSalvage } from './economy';
import { commanderById, deputyById, skillById, unitById } from '../data/roster';
import { perkModifiers, researchModifiers, skillTweakOf } from './perks';
import { masteryModifiers, type MasteryAlloc } from '../data/mastery';
import { ascensionModifiers } from '../data/ascension';
import { areaMul, scaleEffect } from './areaScale';
import { createAlly, updateAlly } from './allyAI';
import {
  type BattleCtx, dist2, findEnemyStructure, findNearestEnemy, findStakedEnemy, reachTo, rotateToward, updatePointTurrets, updateProjectiles, updateWeapons,
} from './combat';
import { makeBarrierAbsorber, startEffect, updateEffects } from './effects';
import { roundOnCast } from './tempo';
import { gardenSkillOk, gardenWhy } from './garden';
import { shareSource, shareTier } from './forge';
import { lightIdOf } from './janu';
import { emit, sound, updateParticles } from './fx';
import { randRange } from './rng';
import { huntHaste } from './deep';
import { spawnUnit } from './spawn';
import { planWave, tacticRadio } from './tactics';
import { updateAutoplay } from './autoplay';
import { rescueTargets } from './bulkhead';
import { heroAim, heroCastCheck, heroDefOf, heroLeap, heroUnit, updateHeroes } from './hero';
import { updateBuilds } from './defenses';
import { doctrineOf } from './doctrine';
import { updateUpgradeHint } from './upgradeHint';
import { radio, radioOnce, radioWatch, radioWave } from './radio';
import { enemyDifficultyMods, missionBoostMods, roleOf } from './difficulty';
import { updateBonus } from './objectives';
import { updateFormation } from './auras';
import { deferIfSieged, tryDropProduced, updateMechanics, updateMerges } from './mechanics';
import { initUlt, updateUlt } from './ultimate';
import { inCocoon } from './types';
import { SEL_DOC_OF } from './selinDoc';
import { originModifiers, originOf, originSynergy, synergyModifiers } from '../data/origins';
import { defenseIdsFor } from '../data/defenses';
import { gateDetour } from './mechanics';
import { blockedAt, clearLine, findPath } from './nav';
import { nodeEtherPerSecond, updateCapture, updateObjectives, updateUpgrades } from './objectives';
import { chaseReachedExit, updateGoals } from './goals';
import { refreshUnitStats, resolveForUnit, resolveGlobal } from './stats';
import { vkPending } from './valkyrieDoc';
import { rearTarget, srInit, updateSrDoc } from './seraphDoc';
import { updateOdraDoc } from './odraDoc';
import { updateUrshaDoc } from './urshaDoc';
import { updateKshirDoc } from './kshirDoc';
import { hlvInit, updateHlvDoc } from './halvarDoc';
import { ION_ETHER_SWAP, ionEtherFree, ionInit, updateIonDoc } from './ionDoc';
import type { TimelineSample, Difficulty, UnitOrder,  BattleState, Controller, Id, Loadout, MapPointDef, MissionDef, PointState, Side, StatModifier,
  UnitState, Vec2, WaveDef, WaveForecast,
} from './types';
import { findSpottedEnemy } from './ironcladDoc';
import { PREY_CALL } from './teresDoc';
import { MOBILE_ID } from './morganDoc';

export const STEP = 1 / 30;
const STAT_REFRESH = 0.5;

/* ───────────── 생성 ───────────── */

export interface BattleSetup {
  mission: MissionDef;
  loadout: Loadout;
  theme: { player: string; enemy: string };
  seed?: number;
  /** 주력 사령관 레벨 (병종·스킬 해금 판정). 기본 1 */
  commanderLevel?: number;
  /** 테스트용: 레벨과 무관하게 모든 병종·스킬 해금 (레벨 보상도 전부) */
  unlockAll?: boolean;
  /** 계정 연구 (nodeId → 랭크). 랭크마다 수정자를 한 벌씩 얹는다 */
  research?: Record<Id, number>;
  /** AI 아군 사령관의 레벨 (loadout.allyId 가 있을 때). 테스트 해금이면 최대 */
  allyLevel?: number;
  difficulty?: Difficulty;
  /** 오늘의 작전 같은 특수 조건: 조종 주체별 추가 수정자 */
  extraModifiers?: Partial<Record<Controller, StatModifier[]>>;
  /** (3.20) 지휘 숙련 배분: 주력·AI 아군 */
  mastery?: { main?: MasteryAlloc; ally?: MasteryAlloc };
  /** (3.48) 작전 변수: 공세 규모(count)·간격(time) 배율 */
  waveMods?: { count?: number; time?: number };
  /** (4.77) 표적 지휘관: 공세마다 정예 병력이 따라온다 (공세 배율·적 체력은 waveMods·extraModifiers 로 따로 넘긴다) */
  marked?: boolean;
  /** (4.15) 원정: 앞 작전에서 이어 온 병력·기지 내구·자원 */
  carry?: CarryIn;
  /** (4.19) 출격 보급품 id (이 판에만) */
  supplies?: Id[];
  /** 5.8 승천 레벨 (엑스마키나처럼 승천하는 사령관만): 주력·AI 아군 */
  ascension?: { main?: number; ally?: number };
}

/** (4.15) 원정에서 다음 작전으로 넘기는 것. hp 는 0~1 비율 */
export interface CarryIn {
  baseHp?: number;
  units?: Array<{ defId: Id; hp: number }>;
  alloy?: number;
  ether?: number;
}
/** 원정에서 다음 작전으로 데려갈 수 있는 병력 수 */
export const CARRY_UNIT_CAP = 20;

/** (4.15) 작전이 끝났을 때 살아 있는 내 병력(생산 가능한 병종만)과 기지 내구 비율 */
export function carryOut(s: BattleState, ctx: BattleCtx): { baseHp: number; units: Array<{ defId: Id; hp: number }> } {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const max = base?.hp ?? 0;
  const cur = base ? s.points[base.id]?.hp ?? max : 0;
  const units = s.units
    // 5.34 야누: 그늘의 층에 서 있던 병력은 짝(생산 병종)으로 데려간다. 궁극기로 나와 있던 쌍둥이·그림자는 빼고
    .filter((u) => u.side === 'player' && u.controller === 'player' && u.hp > 0 && !u.echo && u.jnOutOf === undefined && u.trDen === undefined && s.buildable.includes(lightIdOf(u.defId)))
    .sort((a, b) => b.stats.maxHp - a.stats.maxHp)
    .slice(0, CARRY_UNIT_CAP)
    .map((u) => ({ defId: lightIdOf(u.defId), hp: Math.round((u.hp / u.stats.maxHp) * 100) / 100 }));
  return { baseHp: max > 0 ? Math.max(0, Math.min(1, cur / max)) : 1, units };
}

export function createBattle(setup: BattleSetup): { state: BattleState; ctx: BattleCtx } {
  const { mission, loadout } = setup;
  const main = commanderById.get(loadout.mainCommanderId);
  const deputy = deputyById.get(loadout.deputyId);
  if (!main) throw new Error(`주력 사령관 '${loadout.mainCommanderId}' 를 찾을 수 없습니다`);

  const level = setup.unlockAll ? 99 : setup.commanderLevel ?? 1;
  // 레벨 보상(수치·스킬 조정)과 계정 연구
  const tweak = (id: Id) => skillTweakOf(main, level, id);
  const research = researchModifiers(setup.research);
  // 교리: 레벨이 되면 기본 패시브 대신. 안 되면 기본으로 되돌리고 상태에도 지워 둔다 (오라 판정이 같은 값을 보도록)
  const doctrine = doctrineOf(main, loadout.doctrineId, level);
  const passive = doctrine ?? main.passive;
  const ally = !loadout.allyId || loadout.allyId === main.id ? null : commanderById.get(loadout.allyId) ?? null;
  // (4.29) 기원 시너지: 주력과 같은 기원의 AI 아군·부관 수
  const synergy = originSynergy(main, ally, deputy?.origin);
  const synMods = synergyModifiers(synergy, main, ally);
  const playerMods: StatModifier[] = [
    ...synMods.player,
    ...passive.modifiers, ...(deputy?.passive.modifiers ?? []),
    ...perkModifiers(main, level), ...research, ...(setup.extraModifiers?.player ?? []),
    ...originModifiers(main), // 3.5.0 기원 특성
    ...masteryModifiers(main, setup.mastery?.main), // 3.20 지휘 숙련
    ...cleanSupplies(setup.supplies).flatMap((id) => sortieSupplyById(id)?.mods ?? []), // 4.19 출격 보급품
    ...(pairOf(main.id, loadout.deputyId)?.trait.modifiers ?? []), // 4.81 전우·숙적 합동 특성
    ...ascensionModifiers(main.id, setup.ascension?.main), // 5.8 승천
  ];

  const allyLevel = setup.unlockAll ? 99 : setup.allyLevel ?? 1;
  const allyMods: StatModifier[] = ally ? [...synMods.ally, ...ally.passive.modifiers, ...perkModifiers(ally, allyLevel), ...research, ...originModifiers(ally), ...masteryModifiers(ally, setup.mastery?.ally), ...ascensionModifiers(ally.id, setup.ascension?.ally),
    // (4.21.1) 작전 적 강화의 절반만큼 AI 아군도 강해진다 (강화된 작전에서 아군이 초반에 다 쓰러지지 않게)
    ...missionBoostMods(setup.mission, 0.5)] : [];
  const points: Record<Id, PointState> = {};
  for (const p of mission.map.points) {
    points[p.id] = {
      id: p.id,
      // 중계탑은 적이 점거한 상태로 시작 (탈환 미션), 에테르 노드는 중립
      owner: p.kind === 'playerBase' || p.ally ? 'player' : p.kind === 'core' || p.kind === 'relay' ? 'enemy' : null,
      captureProgress: p.kind === 'relay' ? -1 : 0,
      hp: p.hp ?? null,
      hitFlash: 0,
      cooldown: 0,
    };
  }

  const state: BattleState = {
    missionId: mission.id,
    area: { w: mission.map.width, h: mission.map.height },
    loadout: { ...loadout, doctrineId: doctrine?.id },
    ...(main.id === 'bran' && doctrine?.id === 'brn_docBond' ? { brnShieldOn: true } : {}), // 5.29 어미의 방패 교리
    ...(main.id === 'selin' && doctrine && SEL_DOC_OF[doctrine.id] ? { selDoc: SEL_DOC_OF[doctrine.id] } : {}), // 셀린 교리 (selinDoc.ts)
    time: 0,
    outcome: 'running',
    endReason: null,
    resources: {
      alloy: mission.startResources.alloy + resolveGlobal('startAlloy', 0, playerMods),
      ether: mission.startResources.ether + resolveGlobal('startEther', 0, playerMods),
    },
    units: [], projectiles: [], particles: [], sounds: [], effects: [],
    points,
    objectiveIndex: 0,
    objectiveCompletedAt: {},
    objectiveStartedAt: 0,
    upgradeResearch: null,
    upgradeQueue: [],
    salvage: [],
    earned: { base: 0, nodes: 0, salvage: 0, waves: 0 },
    floatTexts: [],
    waveStartedAt: {},
    waveSpawned: {},
    leaks: {},
    // 주력 스킬(해금된 것) + 부관 보조 스킬 1개
    skills: [
      ...main.skills.filter((sk) => setup.unlockAll || sk.unlockLevel <= level).map((sk) => ({
        skillId: sk.id, source: 'main' as const, cooldownLeft: sk.initialCooldown ?? 0, ...tweak(sk.id),
      })),
      ...(deputy ? [{ skillId: deputy.skill.id, source: 'deputy' as const, cooldownLeft: deputy.skill.initialCooldown ?? 0 }] : []),
    ],
    dynamicWaves: [],
    endlessNext: 1,
    waveClearedAt: {},
    kills: 0,
    buildable: main.units.filter((u) => setup.unlockAll || u.unlockLevel <= level).map((u) => u.id),
    productionQueue: [],
    defenseIds: defenseIdsFor(originOf(main)),
    auto: { produceSet: [], produceNext: 0, skillSet: [], skillTimer: 0 },
    rally: null,
    difficulty: setup.difficulty ?? 'normal',
    bonus: Object.fromEntries((mission.bonusObjectives ?? []).map((b) => [b.id, 'active' as const])),
    mechanic: { beacon: null, charge: 0 },
    ...(setup.mastery?.main || (ally && setup.mastery?.ally)
      ? { mastery: { player: setup.mastery?.main, allyAI: ally ? setup.mastery?.ally : undefined } } : {}),
    areaMul: { player: areaMul(level, setup.mastery?.main), ...(ally ? { allyAI: areaMul(allyLevel, setup.mastery?.ally) } : {}) },
    ...(setup.waveMods ? { waveMods: setup.waveMods } : {}),
    ...(setup.marked ? { marked: true, ...(mission.markedWaveGap ? { markedWaveGap: mission.markedWaveGap } : {}) } : {}),
    drops: [],
    builds: [],
    radio: [],
    radioFlags: {},
    timeline: [],
    battleUpgrades: {},
    ally: ally ? createAlly(ally, allyLevel, mission) : null,
    modifiers: { player: playerMods, allyAI: allyMods, enemyAI: [...enemyDifficultyMods(setup.difficulty ?? 'normal'), ...missionBoostMods(setup.mission), ...(setup.extraModifiers?.enemyAI ?? [])], defense: playerMods },
    rngState: setup.seed ?? 20261208,
    shake: 0,
    flash: 0,
    nextId: 1,
  };

  const ctx: BattleCtx = {
    mission,
    pointDefs: new Map(mission.map.points.map((p) => [p.id, p])),
    theme: setup.theme,
  };
  syncField(state, ctx); // 5.44 골짜기와 닫힌 문도 처음부터 막힌 자리로 본다

  // 적 수비대: 지점 둘레에 고르게 배치, 제자리 방어
  for (const p of mission.map.points) {
    const list = (p.garrison ?? []).flatMap((g) => Array.from({ length: g.count }, () => g.unitId));
    list.forEach((unitId, i) => {
      const a = (i / list.length) * Math.PI * 2;
      const r = p.radius * (p.kind === 'core' && !p.bare ? 1.1 : 0.7); // 5.187 부술 표적의 수비대는 표적 속이 아니라 둘레에 선다
      spawnUnit(state, unitId, 'enemy', 'enemyAI', { x: p.pos.x + Math.cos(a) * r, y: p.pos.y + Math.sin(a) * r });
    });
  }

  // 시작 병력: 기지 앞 격자 대형
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const fullSquad = main.startingSquad.flatMap((g) => Array.from({ length: g.count }, () => g.unitId));
  // (4.17.4) 원정 2·3번째 작전: 이어 온 병력이 시작 병력을 대신한다(공짜 병력이 쌓이지 않게).
  // 살아 온 병력이 시작 병력보다 적으면 그 수만큼만 채워 준다.
  const carried = setup.carry?.units ? Math.min(CARRY_UNIT_CAP, setup.carry.units.filter((u) => unitById.has(u.defId)).length) : 0;
  const squad = setup.carry?.units ? fullSquad.slice(0, Math.max(0, fullSquad.length - carried)) : fullSquad;
  squad.forEach((unitId, i) => {
    const col = Math.floor(i / 3);
    const row = (i % 3) - 1;
    spawnUnit(state, unitId, 'player', 'player', { x: base.pos.x + base.radius + 40 + col * 34, y: base.pos.y + row * 34 });
  });
  // (4.19) 보급품 '증원 분대': 주력의 첫 병종을 시작 병력 뒤에 더 세운다
  const extra = cleanSupplies(setup.supplies).reduce((t, id) => t + (sortieSupplyById(id)?.extraUnits ?? 0), 0);
  const extraId = main.units[0]?.id;
  if (extraId) for (let i = 0; i < extra; i++) {
    const k = squad.length + i;
    spawnUnit(state, extraId, 'player', 'player', { x: base.pos.x + base.radius + 40 + Math.floor(k / 3) * 34, y: base.pos.y + ((k % 3) - 1) * 34 });
  }
  // 고급 보급품 '시제 기체 투입': 지금 뽑을 수 있는 병종 가운데 가장 비싼 것을 더 세운다
  const elite = cleanSupplies(setup.supplies).reduce((t, id) => t + (sortieSupplyById(id)?.eliteUnits ?? 0), 0);
  const eliteId = elite > 0 ? priciestBuildable(state.buildable) : null;
  if (eliteId) for (let i = 0; i < elite; i++) {
    const k = squad.length + extra + i;
    spawnUnit(state, eliteId, 'player', 'player', { x: base.pos.x + base.radius + 40 + Math.floor(k / 3) * 34, y: base.pos.y + ((k % 3) - 1) * 34 });
  }
  if (setup.carry) applyCarry(state, base, setup.carry);
  // 출격 보급품 고급·최상급 규칙
  initSortieFx(state, cleanSupplies(setup.supplies).flatMap((id) => sortieSupplyById(id)?.rules ?? []));
  // (4.28) 영웅형 사령관: 첫 틱에 기지 앞에 나온다
  if (main.hero || ally?.hero) {
    state.heroes = {};
    const fresh = (lv: number) => ({ uid: null, respawnAt: 0, xp: 0, rank: 0, deaths: 0, level: lv });
    if (main.hero) state.heroes.player = fresh(level);
    if (ally?.hero) state.heroes.allyAI = fresh(allyLevel);
  }
  // 4.48 궁극기 게이지
  const ult = initUlt(main, level, ally, allyLevel);
  if (ult) {
    state.ult = ult;
    // 5.3 장 보정용: 이 작전의 장 번호
    for (const st of [ult.player, ult.allyAI]) if (st) { st.chapter = mission.chapter ?? 1; if (mission.ultChargeMul) st.chargeMul = mission.ultChargeMul; }
    // 4.85 예비 충전 연구: 시작 게이지를 더 채운다
    for (const who of ['player', 'allyAI'] as const) {
      const st = ult[who];
      if (st) st.charge = Math.min(1, st.charge + resolveGlobal('ultStart', 0, state.modifiers[who]));
    }
  }
  // 4.81 전우·숙적 조합: 전투를 열며 두 사람이 한마디씩
  const pair = pairOf(main.id, loadout.deputyId);
  if (pair) {
    pair.lines.forEach((text, k) => {
      const c = commanderById.get(k === 0 ? pair.a : pair.b);
      if (!c) return;
      radio(state, c.name, text, 'good');
      state.radio[state.radio.length - 1].cmd = c.id;
    });
    radio(state, '작전 본부', `${pair.kind} 합동 특성 「${pair.trait.name}」: ${pair.trait.description}.`, 'info');
  }
  // 5.8 승천 레벨 (외형·화면 표시용; 수치는 위 수정자로 이미 붙었다)
  const asc = { player: setup.ascension?.main ?? 0, allyAI: ally ? setup.ascension?.ally ?? 0 : 0 };
  if (asc.player > 0 || asc.allyAI > 0) state.ascension = asc;
  srInit(state); // 세라프 「드론 사출」 교리: 말벌 드론을 생산 목록에서 뺀다
  hlvInit(state); // 케일 「마을의 부름」 교리: 창잡이를 생산 목록에서 뺀다
  ionInit(state); // 이온 「베어 낸 조각」 교리: 칼날 조각을 생산 목록에서 뺀다
  return { state, ctx };
}

/** (4.15) 원정: 이어 온 기지 내구·병력·자원을 새 전투에 얹는다. 병력은 기지 뒤쪽에 줄지어 선다 */
function applyCarry(state: BattleState, base: MissionDef['map']['points'][number], c: CarryIn): void {
  const ps = state.points[base.id];
  if (ps && ps.hp !== null && base.hp && c.baseHp !== undefined) ps.hp = Math.max(1, Math.round(base.hp * Math.max(0, Math.min(1, c.baseHp))));
  state.resources.alloy += Math.max(0, c.alloy ?? 0);
  state.resources.ether += Math.max(0, c.ether ?? 0);
  (c.units ?? []).slice(0, CARRY_UNIT_CAP).forEach((cu, i) => {
    if (!unitById.has(cu.defId)) return;
    const col = Math.floor(i / 4);
    const row = (i % 4) - 1.5;
    const u = spawnUnit(state, cu.defId, 'player', 'player', { x: base.pos.x + base.radius + 40 + (col + 3) * 34, y: base.pos.y + row * 34 });
    if (u) u.hp = Math.max(1, Math.round(u.stats.maxHp * Math.max(0.05, Math.min(1, cu.hp))));
  });
}

/* ───────────── 명령 (UI → 엔진) ───────────── */

/**
 * 몸집 반지름: 유닛끼리 밀어내는 거리와 진형 간격에 쓴다(사거리·피해 판정에는 쓰지 않는다).
 * 큰 기체는 화면에서 판정 원보다 훨씬 크게 그려져(손가락 아래에서도 보이게) 판정 원 그대로 붙이면 겹쳐 보인다.
 * 아군 지상 기체만 넓힌다: 작은 유닛(보병, 반지름 9 이하)은 그대로, 반지름 14 이상은 1.7배.
 * 공중 유닛과 적은 그대로 둔다 — 적 군체까지 퍼뜨리면 전선이 길어져 마지막 미션 승률이 떨어졌다(밸런스 측정, 2.16.1).
 */
export const BODY_SPACING_MAX = 1.7;
export function bodyRadius(r: number): number {
  return r * (1 + (BODY_SPACING_MAX - 1) * Math.min(1, Math.max(0, (r - 9) / 5)));
}

/** 여러 유닛을 한 지점으로 보낼 때 겹치지 않도록 격자 대형으로 흩어 배치 */
export function formationSlots(center: Vec2, units: UnitState[]): Vec2[] {
  const n = units.length;
  const cols = Math.ceil(Math.sqrt(n));
  const spacing = Math.max(...units.map((u) => (isAir(u) ? u.radius : bodyRadius(u.radius))), 8) * 2 + 8;
  return units.map((_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const rows = Math.ceil(n / cols);
    return { x: center.x + (c - (cols - 1) / 2) * spacing, y: center.y + (r - (rows - 1) / 2) * spacing };
  });
}

/**
 * 5.157.1 진형 자리가 지도 밖으로 삐져나가면 진형째 안으로 민다 (모양은 그대로 둔다).
 * 전에는 지도 끝 가까이로 보내면 자리가 밖에 잡혀, 공중 병력은 화면 밖으로 나가고 지상 병력은 영영 닿지 못했다.
 */
export function keepInArea(slots: Vec2[], area: BattleState['area'], pad: number): void {
  if (!area || !slots.length) return;
  for (const [k, size] of [['x', area.w], ['y', area.h]] as const) {
    const lo = Math.min(...slots.map((p) => p[k])), hi = Math.max(...slots.map((p) => p[k]));
    const shift = lo < pad ? pad - lo : hi > size - pad ? size - pad - hi : 0;
    if (shift) for (const p of slots) p[k] = Math.max(pad, Math.min(size - pad, p[k] + shift));
  }
}

/**
 * 이동 명령. (4.7.2) 공성 전개 중·전개한 유닛은 이동 명령에 풀리지 않고 자리를 지킨다
 * (해제는 [공성 해제] 버튼이나 후퇴로만). 되돌림 값: 자리를 지킨 공성 유닛 수
 */
export function commandMove(s: BattleState, uids: Iterable<number>, pos: Vec2, attackMove: boolean): number {
  const set = new Set(uids);
  const all = s.units.filter((u) => set.has(u.uid) && u.controller === 'player');
  const held = all.filter((u) => u.siegeState === 'sieged' || u.siegeState === 'deploying');
  const units = all.filter((u) => !held.includes(u));
  for (const [u, slot] of units.length ? roleFormation(units, pos, s.area) : []) {
    const order: UnitOrder = attackMove ? { type: 'attackMove', pos: slot } : { type: 'move', pos: slot };
    u.targetUid = null;
    u.targetPointId = null;
    if (deferIfSieged(s, u, order)) continue; // 해제하는 중이면 다 풀린 뒤 이동
    u.order = order;
  }
  return held.length;
}

/**
 * 역할별 진형: 이동 방향 기준으로 전열은 앞, 후열은 뒤에 선다.
 * 한쪽 역할만 있으면 목표 지점에 그대로 격자 배치.
 */
export function roleFormation(units: UnitState[], pos: Vec2, area?: BattleState['area']): Array<[UnitState, Vec2]> {
  const cx = units.reduce((a, u) => a + u.pos.x, 0) / units.length;
  const cy = units.reduce((a, u) => a + u.pos.y, 0) / units.length;
  let dx = pos.x - cx, dy = pos.y - cy;
  const len = Math.hypot(dx, dy);
  if (len < 1) { dx = 1; dy = 0; } else { dx /= len; dy /= len; }
  const front = units.filter((u) => roleOf(unitById.get(u.defId)) === 'front');
  const back = units.filter((u) => roleOf(unitById.get(u.defId)) === 'back');
  const out: Array<[UnitState, Vec2]> = [];
  const place = (group: UnitState[], center: Vec2) => {
    if (!group.length) return;
    // 목표에서 먼 유닛부터 먼 슬롯을 받도록 정렬 → 대형이 덜 꼬인다
    const slots = formationSlots(center, group);
    const g = [...group].sort((a, b) => a.pos.y - b.pos.y);
    slots.sort((a, b) => a.y - b.y);
    g.forEach((u, i) => out.push([u, slots[i]]));
  };
  const both = front.length > 0 && back.length > 0;
  const depth = both ? Math.max(40, Math.sqrt(front.length) * 14) : 0;
  place(front, { x: pos.x + dx * depth * 0.6, y: pos.y + dy * depth * 0.6 });
  place(back, { x: pos.x - dx * depth, y: pos.y - dy * depth });
  keepInArea(out.map((o) => o[1]), area, Math.max(...units.map((u) => u.radius)));
  return out;
}

/** 집결지 지정 (null = 해제, 기지 앞) */
export function setRally(s: BattleState, pos: Vec2 | null): void {
  s.rally = pos ? { x: pos.x, y: pos.y } : null;
}

/** 집결지(없으면 기지 앞) 좌표 */
export function rallyPoint(s: BattleState, ctx: BattleCtx): Vec2 {
  if (s.rally) return s.rally;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (!base) return { x: 0, y: 0 };
  const { width, height } = ctx.mission.map;
  const dx = width / 2 - base.pos.x, dy = height / 2 - base.pos.y;
  const len = Math.hypot(dx, dy) || 1;
  const d = base.radius + 70;
  return { x: base.pos.x + (dx / len) * d, y: base.pos.y + (dy / len) * d };
}

/** 후퇴: 싸우지 않고 집결지(없으면 기지 앞)로 이동. uids 가 비면 전군 */
export function commandRetreat(s: BattleState, ctx: BattleCtx, uids: Iterable<number>): number {
  const set = new Set(uids);
  const units = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && (set.size === 0 || set.has(u.uid)));
  if (!units.length) return 0;
  for (const [u, slot] of roleFormation(units, rallyPoint(s, ctx), s.area)) {
    const order: UnitOrder = { type: 'move', pos: slot };
    u.targetUid = null;
    u.targetPointId = null;
    if (deferIfSieged(s, u, order)) continue;
    u.order = order;
  }
  return units.length;
}

/** 싸우는 힘의 어림값: 체력 합 × 초당 피해 합 */
const might = (list: UnitState[]) =>
  list.reduce((a, u) => a + u.hp, 0) * list.reduce((a, u) => a + u.stats.attackDamage / Math.max(0.2, u.stats.attackCooldown), 0);

/** 5.129 일부만 방어: 기지에 가까운 병력부터, 기지 곁의 적보다 두 배 강해질 때까지 고른다 (적어도 3기) */
function enoughForBase(s: BattleState, ctx: BattleCtx, all: UnitState[]): UnitState[] {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (!base) return all;
  const far = (u: UnitState) => Math.hypot(u.pos.x - base.pos.x, u.pos.y - base.pos.y);
  const need = 2 * might(s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && far(e) < base.radius + 420));
  const picked: UnitState[] = [];
  for (const u of [...all].sort((a, b) => far(a) - far(b))) {
    if (picked.length >= 3 && might(picked) >= need) break;
    picked.push(u);
  }
  return picked;
}

/** 5.124 전군 방어 (5.129 some 이면 필요한 만큼만): 병력을 모두 본기지 앞으로 불러, 오는 길과 기지 곁의 적과 싸우게 한다 */
export function commandDefendBase(s: BattleState, ctx: BattleCtx, some = false): number {
  const all = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0);
  const units = some ? enoughForBase(s, ctx, all) : all;
  for (const [u, slot] of roleFormation(units, rallyPoint({ ...s, rally: null }, ctx), s.area)) {
    const order: UnitOrder = { type: 'attackMove', pos: slot };
    u.targetUid = null;
    u.targetPointId = null;
    if (deferIfSieged(s, u, order)) continue;
    u.order = order;
  }
  return units.length;
}

export function commandAttack(s: BattleState, uids: Iterable<number>, targetUid: number): void {
  const set = new Set(uids);
  for (const u of s.units) {
    if (!set.has(u.uid) || u.controller !== 'player') continue;
    // 공성 중이면 자리를 지킨 채 그 적을 우선 노린다 (사거리 밖이면 못 쏨)
    if (u.siegeState !== 'mobile') { u.targetUid = targetUid; continue; }
    u.order = { type: 'attack', targetUid };
    u.targetUid = targetUid;
    u.targetPointId = null;
  }
}

/** hero: 사령관 유닛이 쓰러져 주력 스킬을 못 쓴다 · far: 사령관 유닛에서 너무 멀다 (4.28 영웅형) */
export type CastResult = { ok: true } | { ok: false; reason: 'cooldown' | 'ether' | 'range' | 'unknown' | 'hero' | 'far' | 'idle'; /** 화면에 보여 줄 까닭 (idle) */ why?: string };

/** 이 칸이 사령관 유닛 곁에서만 쓰는 스킬인가 (영웅형 주력의 조준 스킬) */
export function heroBoundSlot(s: BattleState, slotIndex: number): boolean {
  const slot = s.skills[slotIndex];
  if (!slot || slot.source !== 'main' || !heroDefOf(s)) return false;
  const sk = skillById.get(slot.skillId);
  return sk?.targeting.type !== 'global' && !sk?.anywhere;
}

export function canCast(s: BattleState, slotIndex: number): CastResult {
  const slot = s.skills[slotIndex];
  const skill = slot && skillById.get(slot.skillId);
  if (!skill) return { ok: false, reason: 'unknown' };
  if (slot.cooldownLeft > 0) return { ok: false, reason: 'cooldown' };
  if (s.resources.ether < skillEtherCost(s, slotIndex)) return { ok: false, reason: 'ether' };
  // 사령관 곁에서만 쓰는 스킬, 또는 사령관 몸에서 나가는 스킬(4.47 회전 베기 등): 사령관이 쓰러져 있으면 못 쓴다
  if ((heroBoundSlot(s, slotIndex) || ((skill.fromHero || skill.anywhere) && slot.source === 'main' && heroDefOf(s))) && heroCastCheck(s, { x: -1e9, y: -1e9 }) === 'hero') return { ok: false, reason: 'hero' };
  return { ok: true };
}

export function skillEtherCost(s: BattleState, slotIndex: number): number {
  const skill = skillById.get(s.skills[slotIndex]?.skillId ?? '');
  return skill ? Math.round(resolveGlobal('skillEtherCost', skill.etherCost, s.modifiers.player)) : 0;
}

export function castSkill(s: BattleState, ctx: BattleCtx, slotIndex: number, pos: Vec2, dir: number): CastResult {
  const check = canCast(s, slotIndex);
  if (!check.ok) return check;
  const slot = s.skills[slotIndex];
  const skill = skillById.get(slot.skillId)!;
  const { width, height } = ctx.mission.map;
  if (skill.targeting.type !== 'global' && (pos.x < 0 || pos.y < 0 || pos.x > width || pos.y > height)) {
    return { ok: false, reason: 'range' };
  }
  if (heroBoundSlot(s, slotIndex)) {
    const h = heroCastCheck(s, pos);
    if (h !== 'ok') return { ok: false, reason: h === 'hero' ? 'hero' : 'far' };
  }
  const at = skill.targeting.type === 'global' ? basePos(ctx) : pos;
  // 5.33 불씨 나누기 (포르낙스): 누른 곳 곁에 2단계 이상 벼린 내 병력이 있어야 쓴다 (헛쓰지 않게)
  const share = skill.effects.find((e) => e.kind === 'forgeShare');
  if (share?.kind === 'forgeShare' && shareTier(s, 'player', shareSource(s, 'player', at, share.pick)) < 2) return { ok: false, reason: 'range', why: castIdle(s, skill) ?? '2단계 이상 벼린 내 병력을 바로 눌러야 합니다' };
  // 5.84 업어 나르기 (마르타): 다친 아군이 없으면 쓰지 않는다 (헛쓰지 않게)
  const carry = skill.effects.find((e) => e.kind === 'rescue');
  if (carry?.kind === 'rescue') { const h = heroUnit(s); if (h && !rescueTargets(s, h, carry.radius, carry.count).length) return { ok: false, reason: 'range', why: '데려올 다친 아군이 없습니다 (체력 70% 아래만)' }; }
  // 5.36 거름 주기·옮겨 심기·씨앗 한 줌 (루엔): 줄 식물·옮길 식물·심을 땅이 있어야 쓴다 (헛쓰지 않게)
  if (skill.effects.some((e) => (e.kind === 'ruFertilize' || e.kind === 'ruTransplant' || e.kind === 'ruSeed') && !gardenSkillOk(s, ctx, e.kind, at, 'player', e.kind === 'ruFertilize' ? e.pick * (s.areaMul?.player ?? 1) : undefined))) return { ok: false, reason: 'range', why: castIdle(s, skill) ?? gardenWhy(skill.effects) };
  // 5.100 거울판·눈덩이처럼 있어야 할 것이 없어 아무 일도 없을 스킬은 쓰지 않는다
  const idle = castIdle(s, skill) ?? castMiss(s, skill, at);
  if (idle) return { ok: false, reason: 'idle', why: idle };
  s.resources.ether -= skillEtherCost(s, slotIndex);
  s.skillUses = (s.skillUses ?? 0) + 1;
  slot.cooldownLeft = skill.cooldown * (slot.cooldownMul ?? 1) * resolveGlobal('skillCooldown', 1, s.modifiers.player);
  if (s.sortieFx) sortieOnSkill(s, slotIndex); // 출격 보급품 「연쇄 회로」
  slot.cooldownTotal = slot.cooldownLeft;
  const k = s.areaMul?.player ?? 1;
  if (skill.heroLeap) heroLeap(s, ctx, at, 'player');
  const src = skill.fromHero ? heroAim(s, 'player', at, dir) : null;
  const effs = skill.effects.map((e) => scaleEffect(e, k));
  for (const e of effs) startEffect(s, e, 'player', src?.pos ?? at, src?.dir ?? dir, slot.effectScale ?? 1, skill.id, src?.uid);
  // 5.32 돌림노래 (토니카): 준비되어 있으면 두 마디 뒤 같은 곳에서 한 번 더
  roundOnCast(s, 'player', skill, effs, src?.pos ?? at, src?.dir ?? dir, slot.effectScale ?? 1);
  hearSkill(s, 'player', skill, effs, src?.pos ?? at, slot.effectScale ?? 1); // 6.2 아나포라가 듣는다
  const caster = heroUnit(s, 'player');
  if (caster) caster.cast = { id: skill.id, at: s.time };
  sound(s, 'skill');
  if (skill.fx?.shake) s.shake = Math.min(1, s.shake + skill.fx.shake);
  if (skill.fx?.flash) s.flash = Math.max(s.flash, 0.4);
  return { ok: true };
}

const basePos = (ctx: BattleCtx): Vec2 =>
  ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: 0 };

/* ───────────── 웨이브 ───────────── */

export { waveStartTime };

/** 웨이브 내 n 번째 유닛의 등장 시각(웨이브 시작 기준)과 유닛 id. elite 면 (4.77 표적 지휘관) 맨 뒤에 정예가 붙는다 */
export function waveSchedule(w: WaveDef, countMul = 1, elite = false): Array<{ unitId: Id; at: number; elite?: boolean }> {
  const out: Array<{ unitId: Id; at: number; elite?: boolean }> = [];
  let t = 0;
  for (const g of w.groups) {
    const iv = g.spawnInterval ?? 0.6;
    const n = countMul === 1 ? g.count : Math.max(1, Math.round(g.count * countMul));
    for (let i = 0; i < n; i++) { out.push({ unitId: g.unitId, at: t }); t += iv; }
  }
  if (elite) {
    // 그 공세에서 가장 단단한 병종(보스·건물 제외)을 정예로
    let best: Id | null = null, hp = -1;
    for (const g of w.groups) {
      const d = unitById.get(g.unitId);
      if (!d || d.tags.includes('boss') || d.tags.includes('structure')) continue;
      if (d.stats.maxHp > hp) { hp = d.stats.maxHp; best = g.unitId; }
    }
    if (best) for (let i = 0; i < (out.length > ELITE_TWO_AT ? 2 : 1); i++) { out.push({ unitId: best, at: t, elite: true }); t += 0.6; }
  }
  return out;
}

const allWaves = (s: BattleState, ctx: BattleCtx): WaveDef[] =>
  s.dynamicWaves.length ? [...ctx.mission.waves, ...s.dynamicWaves] : ctx.mission.waves;

/** 웨이브 등장표. 5.10 편을 바꾼 병력(allied)은 작전 변수·정예와 상관없이 적힌 그대로 */
const scheduleOf = (s: BattleState, w: WaveDef) => (w.allied ? waveSchedule(w) : waveSchedule(w, s.waveMods?.count ?? 1, !!s.marked));

function updateWaves(s: BattleState, ctx: BattleCtx): void {
  if (s.fw?.calm) return; // 5.48 싸움이 멎었다
  if (ctx.mission.endless) planEndless(s, ctx);
  for (const w of allWaves(s, ctx)) {
    if (w.allied) { updateAlliedWave(s, ctx, w); continue; }
    if (s.waveStartedAt[w.id] === undefined) {
      const at = waveStartTime(s, w);
      // 예고 시각을 막 지난 순간 경보 (HUD 경고가 뜨는 때)
      if (!w.quiet && at !== null && s.time >= at - w.warningLead && s.time - STEP < at - w.warningLead) sound(s, 'warn');
      if (at === null || s.time < at) continue;
      s.waveStartedAt[w.id] = s.time;
      if (!w.quiet) { sound(s, 'wave'); radioWave(s, ctx, w); }
      if (s.sortieFx) sortieOnWave(s, ctx);
      s.waveSpawned[w.id] = 0;
      // (4.16) 적 지휘: 수법을 정하고 무전으로 알린다
      const sch = waveSchedule(w, s.waveMods?.count ?? 1, !!s.marked);
      const plan = planWave(s, ctx, w, sch.length ? sch[sch.length - 1].at : 0);
      if (plan) {
        (s.wavePlans ??= {})[w.id] = plan;
        radio(s, '관제', tacticRadio(plan.tactic, ctx.pointDefs.get(plan.pointId)?.label ?? '기지'), 'warn');
      }
    }
    const sched = scheduleOf(s, w);
    const elapsed = s.time - s.waveStartedAt[w.id];
    const spawnPt = ctx.pointDefs.get(w.spawnPointId);
    if (!spawnPt) continue;
    while (s.waveSpawned[w.id] < sched.length && sched[s.waveSpawned[w.id]].at <= elapsed) {
      // 5.4 적 수 상한: 꽉 차면 남은 적은 자리가 날 때까지 미룬다
      if (enemyCapped(s, ctx)) break;
      const { unitId, elite } = sched[s.waveSpawned[w.id]++];
      // 궤도 유닛은 선로 위 정확한 위치에서 출발 (흩어지면 열차처럼 보이지 않는다)
      const pos = w.pathId ? { ...spawnPt.pos } : { x: spawnPt.pos.x + randRange(s, -20, 20), y: spawnPt.pos.y + randRange(s, -20, 20) };
      const order = w.pathId
        ? { type: 'followPath' as const, pathId: w.pathId, index: 1 }
        : advanceOrder(s, w);
      const u = spawnUnit(s, unitId, 'enemy', 'enemyAI', pos, order, w.id);
      if (u && elite) makeElite(s, u);
      // 5.11 땅속 길로 솟아 나오는 웨이브
      if (u && w.tunnelId) arriveByTunnel(s, ctx, u, w.tunnelId);
      // 5.184 한 줄로 나오지 않게 옆으로 벌려 세운다
      else if (u && order.type === 'advance') spreadOut(s, ctx, u, order.via ?? ctx.pointDefs.get(order.pointId)?.pos);
    }
  }
}

/** 5.10 편을 바꾼 병력: 때가 되면 내 병력으로 나와 목표 지점으로 공격 이동한다 (경보·적 지휘·적 수 상한 없음) */
function updateAlliedWave(s: BattleState, ctx: BattleCtx, w: WaveDef): void {
  if (s.waveStartedAt[w.id] === undefined) {
    const at = waveStartTime(s, w);
    if (at === null || s.time < at) return;
    s.waveStartedAt[w.id] = s.time;
    s.waveSpawned[w.id] = 0;
    const p = ctx.pointDefs.get(w.spawnPointId);
    if (p) emit(s, 'ring', p.pos, '#8fe8ff', { life: 0.9, size: 140 });
    sound(s, 'ready', p?.pos);
  }
  const sched = scheduleOf(s, w);
  const spawnPt = ctx.pointDefs.get(w.spawnPointId);
  if (!spawnPt) return;
  const target = w.targetPointId ? ctx.pointDefs.get(w.targetPointId) : undefined;
  const elapsed = s.time - s.waveStartedAt[w.id];
  while (s.waveSpawned[w.id] < sched.length && sched[s.waveSpawned[w.id]].at <= elapsed) {
    const { unitId } = sched[s.waveSpawned[w.id]++];
    const pos = { x: spawnPt.pos.x + randRange(s, -30, 30), y: spawnPt.pos.y + randRange(s, -30, 30) };
    spawnUnit(s, unitId, 'player', 'player', pos, target ? { type: 'attackMove', pos: { ...target.pos } } : { type: 'idle' }, w.id);
  }
}

/** (4.77) 표적 지휘관의 정예: 체력·공격력을 올리고 화면에서 금빛으로 구분 */
export function makeElite(s: BattleState, u: UnitState): void {
  const def = unitById.get(u.defId);
  if (!def) return;
  u.elite = true;
  u.buffs.push({ key: 'elite', until: 1e9, modifiers: [{ stat: 'maxHp', op: 'mul', value: ELITE_HP }, { stat: 'attackDamage', op: 'mul', value: ELITE_DAMAGE }] });
  refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  u.hp = u.stats.maxHp;
}

/** 웨이브 유닛의 진격 명령 (4.16: 계획이 있으면 거쳐 갈 곳·기다릴 때를 함께) */
function advanceOrder(s: BattleState, w: WaveDef): UnitOrder {
  const plan = s.wavePlans?.[w.id];
  if (!plan) return { type: 'advance', pointId: w.targetPointId ?? 'playerBase' };
  return {
    type: 'advance', pointId: plan.pointId,
    ...(plan.via ? { via: { ...plan.via }, viaUntil: plan.viaUntil } : {}),
    ...(plan.holdUntil !== undefined ? { holdUntil: plan.holdUntil } : {}),
  };
}

/** (1.3) 미션 대본 무전: 웨이브와 같은 방식(시각 또는 목표 달성 후 N초)으로 한 번씩 */
function updateRadioScript(s: BattleState, ctx: BattleCtx): void {
  for (const r of ctx.mission.radioScript ?? []) {
    const at = r.trigger.type === 'time' ? r.trigger.at
      : s.objectiveCompletedAt[r.trigger.objectiveId] === undefined ? null : s.objectiveCompletedAt[r.trigger.objectiveId] + r.trigger.delay;
    if (at !== null && s.time >= at) radioOnce(s, `script:${r.id}`, r.who, r.text, r.tone ?? 'info');
  }
}

/**
 * (4.14) 호송 수송대: 처음 한 번 경로 시작점에 세우고, 지금 목표가 'escort' 이면 경로를 따라 나아간다.
 * 가까이 적이 있으면 멈춘다. 부서지면 패배.
 */
export const CONVOY_HALT = 240;
/** 이 거리 안에 내 병력이 하나라도 있어야 수송대가 움직인다 */
export const CONVOY_ESCORT = 320;
function updateConvoy(s: BattleState, ctx: BattleCtx, dt: number): void {
  const cv = ctx.mission.convoy;
  if (!cv || s.outcome !== 'running') return;
  const path = ctx.mission.map.paths.find((p) => p.id === cv.pathId);
  if (!path || path.points.length < 2) return;
  if (!s.convoy) {
    const start = ctx.pointDefs.get(path.points[0]);
    if (!start) return;
    const u = spawnUnit(s, cv.unitId, 'player', 'defense', { ...start.pos }, { type: 'idle' });
    if (!u) return;
    s.convoy = { uid: u.uid, index: 1, arrived: false, halted: false };
    return;
  }
  if (s.convoy.gone) return;
  const u = s.units.find((x) => x.uid === s.convoy!.uid);
  if (!u || u.hp <= 0) {
    s.outcome = 'defeat';
    s.endReason = ctx.mission.convoy?.words?.lost ?? '수송대가 파괴되었습니다';
    return;
  }
  if (s.convoy.arrived) { u.vel.x = 0; u.vel.y = 0; return; }
  const ob = ctx.mission.objectives[s.objectiveIndex];
  if (ob?.type !== 'escort') { u.vel.x = 0; u.vel.y = 0; return; }
  const halt2 = (cv.halt ?? CONVOY_HALT) ** 2;
  s.convoy.halted = s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) <= halt2);
  // 호위가 곁에 있어야 움직인다 (혼자 매복 속으로 들어가지 않게)
  const esc2 = CONVOY_ESCORT ** 2;
  s.convoy.alone = !s.units.some((p) => p.controller === 'player' && p.hp > 0 && dist2(p.pos, u.pos) <= esc2);
  if (s.convoy.halted || s.convoy.alone) { u.vel.x = 0; u.vel.y = 0; return; }
  const next = ctx.pointDefs.get(path.points[s.convoy.index]);
  if (!next) return;
  if (moveToward(u, next.pos, cv.speed * (s.time < u.slowUntil ? u.slowFactor : 1), dt)) {
    if (s.convoy.index + 1 < path.points.length) s.convoy.index++;
    else {
      s.convoy.arrived = true;
      radio(s, '관제', ctx.mission.convoy?.words?.arrived ?? '수송대가 목적지에 닿았습니다!', 'info');
      if (cv.leaveOnArrive) {
        // 12장 피난: 목적지 안으로 들어가 전장을 떠난다
        s.convoy.gone = true;
        s.units = s.units.filter((x) => x.uid !== u.uid);
        (s.evacFx ??= []).push({ pos: { x: u.pos.x, y: u.pos.y }, at: s.time });
        emit(s, 'ring', u.pos, '#8fe8ff', { life: 0.8, size: u.radius * 4 });
      }
    }
  }
  if (u.vel.x !== 0 || u.vel.y !== 0) u.facing = rotateToward(u.facing, Math.atan2(u.vel.y, u.vel.x), 6 * dt);
}

/** (4.13) 중간 보급: 때가 되면 한 번 자원을 받고 무전으로 알린다 */
function updateSupplies(s: BattleState, ctx: BattleCtx): void {
  for (const r of ctx.mission.supplies ?? []) {
    const key = `supply:${r.id}`;
    if (s.radioFlags[key]) continue;
    const at = r.trigger.type === 'time' ? r.trigger.at
      : s.objectiveCompletedAt[r.trigger.objectiveId] === undefined ? null : s.objectiveCompletedAt[r.trigger.objectiveId] + r.trigger.delay;
    if (at === null || s.time < at) continue;
    s.radioFlags[key] = true;
    s.resources.alloy += r.alloy ?? 0;
    s.resources.ether += r.ether ?? 0;
    const parts = [r.alloy ? `자재 +${r.alloy}` : '', r.ether ? `에테르 +${r.ether}` : ''].filter(Boolean).join(', ');
    radio(s, '관제', `${r.label} 도착. ${parts}.`, 'info');
  }
}

/** (1.3) 보스 장치: 졸개 낳기 + 체력 단계별 강화 */
function updateBosses(s: BattleState, ctx: BattleCtx, dt: number): void {
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const def = unitById.get(u.defId);
    if (!def || (!def.spawner && !def.phases)) continue;
    const phase = u.phase ?? 0;
    if (def.phases && phase < def.phases.length && u.hp / u.stats.maxHp < def.phases[phase].belowHp) {
      const ph = def.phases[phase];
      u.phase = phase + 1;
      u.buffs.push({ modifiers: ph.modifiers, until: 1e9, key: `phase${phase}` });
      refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
      if (ph.radio) radio(s, '관제', ph.radio, 'warn');
      emit(s, 'flash', u.pos, '#ff6a4a', { life: 0.5, size: u.radius * 5 });
      s.shake = Math.max(s.shake, 0.6);
    }
    if (def.wither && s.time - u.spawnedAt >= def.wither.after) {
      if (!u.withered) { u.withered = true; radio(s, '관제', def.wither.radio, 'good'); }
      u.hp = Math.min(u.hp, Math.max(1, u.hp - u.stats.maxHp * def.wither.perSec * dt));
    }
    // 5.174 넘긴 고비는 남는다: 보스는 마지막으로 넘긴 단계가 시작된 체력보다 높게 회복하지 못한다
    if (def.phases && u.phase && u.side === 'enemy') u.hp = Math.min(u.hp, u.stats.maxHp * def.phases[u.phase - 1].belowHp);
    if (def.spawner) {
      const sp = def.spawner;
      if (u.nextSpawnAt === undefined) u.nextSpawnAt = s.time + sp.interval * 0.5;
      if (s.time < u.nextSpawnAt) continue;
      u.nextSpawnAt = s.time + sp.interval;
      const alive = s.units.filter((x) => x.hp > 0 && x.parentUid === u.uid).length;
      const mul = def.phases?.slice(0, u.phase ?? 0).reduce((m, p) => m * (p.spawnerMul ?? 1), 1) ?? 1;
      let n = Math.min(Math.round(sp.count * mul), (sp.maxAlive ?? 99) - alive);
      // 5.4 외전 적 수 상한: 보스가 낳는 새끼도 상한을 넘기지 않는다 (진드기 대축제에 보스가 둘)
      const cap = ctx.mission.enemyCap;
      if (cap && u.side === 'enemy' && n > 0) n = Math.min(n, cap - s.units.filter((x) => x.side === 'enemy' && x.hp > 0).length);
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * Math.PI * 2 + randRange(s, 0, 1);
        const c = spawnUnit(s, sp.unitId, u.side, u.controller,
          { x: u.pos.x + Math.cos(a) * (u.radius + 14), y: u.pos.y + Math.sin(a) * (u.radius + 14) }, structuredClone(u.order), u.waveId);
        if (c) c.parentUid = u.uid;
        if (c && sp.guard && c.order.type === 'advance') c.order.stay = true;
      }
    }
  }
}

/** HUD 예고: 아직 시작하지 않았고 시작 시각을 알 수 있는 웨이브를 빠른 순으로 */
export function forecastWaves(s: BattleState, ctx: BattleCtx, limit = 2): WaveForecast[] {
  const out: WaveForecast[] = [];
  for (const w of allWaves(s, ctx)) {
    if (s.waveStartedAt[w.id] !== undefined || w.allied) continue;
    if (w.quiet && !w.warningLead) continue; // 5.167 처음부터 서 있는 목표는 쳐들어오는 공세가 아니다
    const at = waveStartTime(s, w);
    if (at === null) continue;
    out.push({
      waveId: w.id, label: s.marked ? `${w.label} ◆` : w.label,
      secondsUntil: Math.max(0, at - s.time),
      ...waveFrom(ctx, w),
    });
  }
  return out.sort((a, b) => a.secondsUntil - b.secondsUntil).slice(0, limit);
}


/* ───────────── 무한 모드 ───────────── */

/** 아직 시작 안 한 무한 웨이브가 없으면 다음 회차를 미리 만들어 둔다 (HUD 예고용) */
function planEndless(s: BattleState, ctx: BattleCtx): void {
  const E = ctx.mission.endless!;
  if (s.dynamicWaves.some((w) => s.waveStartedAt[w.id] === undefined)) return;
  const n = s.endlessNext++;
  const last = s.dynamicWaves[s.dynamicWaves.length - 1];
  const lastAt = last && last.trigger.type === 'time' ? last.trigger.at : null;
  const gap = Math.max(E.intervalMin, E.interval - E.intervalDecay * (n - 2));
  const at = lastAt === null ? E.firstWaveAt : lastAt + gap;
  const elite = E.eliteEvery > 0 && n % E.eliteEvery === 0;
  const budget = E.budgetStart * E.budgetGrowth ** (n - 1) * (elite ? E.eliteBudgetMul : 1);

  // 방향: 직전 웨이브와 다른 곳에서 (정예는 서로 다른 두 곳)
  const prevSpawn = last?.spawnPointId;
  const choices = E.spawnPointIds.filter((id) => id !== prevSpawn);
  const pick = () => choices.splice(Math.floor(randRange(s, 0, choices.length)), 1)[0] ?? E.spawnPointIds[0];
  const spawns = elite ? [pick(), pick()] : [pick()];

  for (let k = 0; k < spawns.length; k++) {
    const groups = composeWave(s, E, n, budget / spawns.length);
    s.dynamicWaves.push({
      id: `endless-${n}${spawns.length > 1 ? String.fromCharCode(97 + k) : ''}`,
      label: elite ? `${n}차 정예 공세` : `${n}차 공세`,
      trigger: { type: 'time', at },
      spawnPointId: spawns[k],
      targetPointId: E.targetPointId,
      groups,
      warningLead: E.warningLead,
    });
  }
}

/** 위협 예산 안에서 병종을 무작위로 골라 웨이브 구성 */
function composeWave(s: BattleState, E: NonNullable<MissionDef['endless']>, n: number, budget: number) {
  const pool = E.pool.filter((p) => p.fromWave <= n);
  const counts = new Map<Id, number>();
  let left = budget;
  let guard = 200;
  while (guard-- > 0) {
    const affordable = pool.filter((p) => p.threat <= left);
    if (!affordable.length) break;
    const p = affordable[Math.floor(randRange(s, 0, affordable.length))];
    counts.set(p.unitId, (counts.get(p.unitId) ?? 0) + 1);
    left -= p.threat;
  }
  if (!counts.size && pool.length) counts.set(pool[0].unitId, 1);
  return [...counts].map(([unitId, count]) => ({ unitId, count, spawnInterval: 0.5 }));
}

/** 모든 유닛이 등장했고 살아남은 유닛이 없는 웨이브 = 막은 웨이브 */
function updateWaveClears(s: BattleState, ctx: BattleCtx): void {
  for (const w of allWaves(s, ctx)) {
    if (w.allied || s.waveStartedAt[w.id] === undefined || s.waveClearedAt[w.id] !== undefined) continue;
    const total = scheduleOf(s, w).length;
    if ((s.waveSpawned[w.id] ?? 0) < total) continue;
    if (s.units.some((u) => u.waveId === w.id && u.hp > 0)) continue;
    s.waveClearedAt[w.id] = s.time;
    grantWaveClear(s, ctx, w);
  }
}

/** 무한 모드 보상 계산: 막은 웨이브 수 × 회당 보상 + 이정표 보너스 */
export function endlessReward(mission: MissionDef, wavesCleared: number): { commanderExp: number; frontierData: number } {
  const E = mission.endless;
  if (!E) return { commanderExp: 0, frontierData: 0 };
  const milestones = E.milestoneEvery > 0 ? Math.floor(wavesCleared / E.milestoneEvery) : 0;
  return {
    commanderExp: wavesCleared * E.rewardPerWave.commanderExp + milestones * E.milestoneBonus.commanderExp,
    frontierData: wavesCleared * E.rewardPerWave.frontierData + milestones * E.milestoneBonus.frontierData,
  };
}

/** 막은 웨이브 수 (정예 공세의 두 갈래는 회차 하나로 센다) */
export function countClearedWaves(s: BattleState): number {
  const rounds = new Map<string, { total: number; cleared: number }>();
  for (const w of s.dynamicWaves) {
    const key = w.id.replace(/[a-z]$/, '');
    const r = rounds.get(key) ?? { total: 0, cleared: 0 };
    r.total++;
    if (s.waveClearedAt[w.id] !== undefined) r.cleared++;
    rounds.set(key, r);
  }
  let n = 0;
  for (const r of rounds.values()) if (r.cleared === r.total) n++;
  return n;
}

/* ───────────── 생산 ───────────── */

export const MAX_QUEUE = 5;

export function unitCostOf(s: BattleState, unitId: Id): { alloy: number; ether: number } {
  const def = unitById.get(unitId);
  if (!def) return { alloy: 0, ether: 0 };
  const mul = resolveForUnit('unitCost', 1, s.modifiers.player, def);
  if (ionEtherFree(s, unitId)) return { alloy: Math.round((def.cost.alloy + def.cost.ether * ION_ETHER_SWAP) * mul), ether: Math.round(def.cost.ether * (1 - ION_ETHER_SWAP) * mul) }; // 이온 「베어 낸 조각」 교리
  return { alloy: Math.round(def.cost.alloy * mul), ether: Math.round(def.cost.ether * mul) };
}

export type ProduceResult = { ok: true } | { ok: false; reason: 'locked' | 'queue' | 'alloy' | 'ether' | 'limit' | 'cap' };

/**
 * 병력 상한 (밸런스 단계): 생산으로 늘릴 수 있는 내 병력 수 (대기열 포함).
 * 스킬로 불러낸 병력·방어 시설은 세지 않고, 상한에 막히지도 않는다.
 * 이유: 상한이 없으면 오래 버틸수록 100기 넘게 쌓여 "많이 뽑기"만 남고 기기도 버거워진다.
 */
export { ARMY_CAP, HERO_ARMY_PENALTY };
export function armyCap(s: BattleState): number {
  const cap = ARMY_CAP - (heroDefOf(s) ? HERO_ARMY_PENALTY : 0);
  return arcDoctrine(s) === 'queen' ? Math.round(cap * QUEEN_CAP) : cap; // 아르케 「여왕 개체」 교리
}
/** 상한에 드는 내 병력: 영웅(사령관 유닛)·분신·시간 정해진 소환물, 교리로 나온 짐승 굴의 사냥짐승·자주 포대는 빼고 센다 */
export function armyCount(s: BattleState): number {
  const hero = s.heroes?.player?.uid ?? null;
  const queen = arcDoctrine(s) === 'queen'; // 아르케 「여왕 개체」: 생산한 산란충 떼(수명 있음)도 상한에 든다
  let n = 0;
  for (const u of s.units) {
    if (u.controller !== 'player' || u.hp <= 0 || u.echo || u.expireAt !== undefined || u.uid === hero || u.trDen !== undefined || u.defId === MOBILE_ID) continue;
    if (unitById.get(u.defId)?.lifetime && !(queen && u.parentUid === undefined && s.buildable.includes(u.defId))) continue;
    n++;
  }
  return n + wornCount(s) + pourExtra(s) + vkPending(s); // 발키리 교리: 궤도에 올라가 있거나 모여 있는 병력도 센다
}

/** 전장 + 생산 대기열에 있는 이 병종의 수 (maxActive 판정용) */
export function activeCount(s: BattleState, unitId: Id): number {
  // 5.34 야누: 그늘의 층에 선 병력도 짝(생산 병종)으로 센다. 궁극기로 나온 쌍둥이는 세지 않는다
  return s.units.filter((u) => lightIdOf(u.defId) === unitId && u.jnOutOf === undefined && !(u.echo && u.defId !== unitId) && u.controller === 'player' && u.hp > 0).length
    + s.productionQueue.filter((q) => q.unitId === unitId).length
    + s.drops.filter((d) => d.unitId === unitId).length + asleepOf(s, unitId) + (unitId === ARMOR ? wornCount(s) : 0) + meltedOf(s, unitId);
}

export function commandProduce(s: BattleState, unitId: Id): ProduceResult {
  const def = unitById.get(unitId);
  if (!def || !s.buildable.includes(unitId)) return { ok: false, reason: 'locked' };
  if (s.productionQueue.length >= MAX_QUEUE) return { ok: false, reason: 'queue' };
  if (def.maxActive !== undefined && activeCount(s, unitId) >= def.maxActive) return { ok: false, reason: 'limit' };
  if (armyCount(s) + s.productionQueue.length >= armyCap(s)) return { ok: false, reason: 'cap' };
  const cost = unitCostOf(s, unitId);
  if (s.resources.alloy < cost.alloy) return { ok: false, reason: 'alloy' };
  if (s.resources.ether < cost.ether) return { ok: false, reason: 'ether' };
  s.resources.alloy -= cost.alloy;
  s.resources.ether -= cost.ether;
  s.productionQueue.push({ unitId, timeLeft: def.buildTime * resolveForUnit('buildTime', 1, s.modifiers.player, def) });
  return { ok: true };
}

/** 대기열에서 취소하면 비용 전액 환불 */
export function cancelProduction(s: BattleState, index: number): void {
  const item = s.productionQueue[index];
  if (!item) return;
  const cost = unitCostOf(s, item.unitId);
  s.resources.alloy += cost.alloy;
  s.resources.ether += cost.ether;
  s.productionQueue.splice(index, 1);
}

/** 생산은 한 번에 하나씩 (기지 공장 1개). 완성되면 기지 앞에 배치 */
function updateProduction(s: BattleState, ctx: BattleCtx): void {
  const head = s.productionQueue[0];
  if (!head) return;
  head.timeLeft -= STEP;
  if (head.timeLeft > 0) return;
  s.productionQueue.shift();
  // 발키리 강하 신호기가 있으면 기지 대신 신호기 위로 낙하
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (tryDropProduced(s, head.unitId, 'player', base?.pos)) { sound(s, 'ready'); return; }
  if (!base) return;
  const { width, height } = ctx.mission.map;
  // 맵 중앙 방향으로 기지 반경 바깥에 배치 (기지가 중앙에 있으면 사방 무작위)
  const dx = width / 2 - base.pos.x;
  const dy = height / 2 - base.pos.y;
  const ang = Math.hypot(dx, dy) < 50 ? randRange(s, 0, Math.PI * 2) : Math.atan2(dy, dx) + randRange(s, -0.9, 0.9);
  const dist = base.radius + 30;
  const u = spawnUnit(s, head.unitId, 'player', 'player',
    { x: base.pos.x + Math.cos(ang) * dist, y: base.pos.y + Math.sin(ang) * dist });
  if (u) {
    emit(s, 'ring', u.pos, ctx.theme.player, { life: 0.5, size: 30 });
    sound(s, 'ready');
    // 집결지(없으면 기지 앞)의 빈자리로 나가 선다. 가는 길에 만난 적과는 싸운다 (5.169 전에는 한곳에 포개져 기지 위까지 밀려 올라갔다)
    const at = rallyPoint(s, ctx), center = Math.hypot(at.x - base.pos.x, at.y - base.pos.y) < base.radius && !s.rally ? u.pos : at;
    const spot = u.stats.moveSpeed > 0 ? musterSpot(s, ctx, u, center) : null;
    if (spot) u.order = { type: 'attackMove', pos: spot };
    else if (s.rally) u.order = { type: 'attackMove', pos: { ...s.rally } };
  }
}

/* ───────────── 이동 · AI ───────────── */

const ARRIVE = 6;

function moveToward(u: UnitState, goal: Vec2, speed: number, dt: number): boolean {
  const dx = goal.x - u.pos.x;
  const dy = goal.y - u.pos.y;
  const d = Math.hypot(dx, dy);
  if (d <= ARRIVE) { u.vel.x = 0; u.vel.y = 0; return true; }
  const step = Math.min(d, speed * dt);
  u.vel.x = (dx / d) * speed;
  u.vel.y = (dy / d) * speed;
  u.pos.x += (dx / d) * step;
  u.pos.y += (dy / d) * step;
  return false;
}

/** 5.184 공세로 온 적은 길 한가운데로만 걷지 않고 저마다 옆으로 이만큼까지 비켜 걷는다 (한 줄로 늘어서지 않게) */
const LANE = 64, LANE_AIR = 100;
/** 갈 곳이 이만큼 남으면 모이기 시작해 LANE_IN 안에서는 곧장 간다 */
const LANE_IN = 150, LANE_FADE = 260;
/** 옆으로 비켜 걷는 거리. 태어난 차례로 정해져 무작위를 쓰지 않는다 (이웃한 차례끼리는 멀리 갈린다) */
export function laneOf(u: UnitState): number {
  if (u.side !== 'enemy' || !u.waveId) return 0;
  const f = (u.uid * 0.6180339887) % 1;
  return (f * 2 - 1) * (isAir(u) ? LANE_AIR : LANE);
}
/** w 로 가는 길에서 lane 만큼 옆. 그쪽이 바위에 가리면 w 그대로 */
function besideWay(s: BattleState, ctx: BattleCtx, u: UnitState, w: Vec2, lane: number): Vec2 {
  const dx = w.x - u.pos.x, dy = w.y - u.pos.y, d = Math.hypot(dx, dy);
  if (d <= LANE_IN) return w;
  const k = lane * Math.min(1, (d - LANE_IN) / LANE_FADE);
  const p = { x: w.x - (dy / d) * k, y: w.y + (dx / d) * k };
  if (isAir(u) || digs(u)) return p;
  const nav = navNow(s, ctx);
  return nav && (blockedAt(nav, p) || !clearLine(nav, u.pos, p)) ? w : p;
}
/** 공세가 나오는 자리도 갈 길의 옆으로 벌린다. 지도 밖이나 바위 속이면 원래 자리 */
function spreadOut(s: BattleState, ctx: BattleCtx, u: UnitState, goal: Vec2 | undefined): void {
  const lane = laneOf(u);
  if (!goal || !lane) return;
  const dx = goal.x - u.pos.x, dy = goal.y - u.pos.y, d = Math.hypot(dx, dy);
  if (d <= LANE_IN + LANE_FADE) return;
  const p = { x: u.pos.x - (dy / d) * lane, y: u.pos.y + (dx / d) * lane };
  const { width, height } = ctx.mission.map;
  if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) return;
  const nav = isAir(u) || digs(u) ? null : navNow(s, ctx);
  if (nav && (blockedAt(nav, p) || !clearLine(nav, u.pos, p, 0))) return;
  u.pos.x = p.x; u.pos.y = p.y;
}

/** 길찾기를 거쳐 목표로 간다 (3.3.0): 목표가 바위에 가려 있으면 돌아가는 길의 다음 꺾이는 점으로 */
export function travel(s: BattleState, ctx: BattleCtx, u: UnitState, goal: Vec2, speed: number, dt: number, lane = 0): boolean {
  // 위상 관문 (3.5): 관문을 거치는 편이 훨씬 가까우면 먼저 들어갈 관문으로 간다 (들어가면 updateGates 가 건네준다)
  const via = gateDetour(s, u, goal);
  if (via) { goal = via; }
  const w = waypoint(s, ctx, u, goal);
  if (lane) {
    const p = besideWay(s, ctx, u, w, lane);
    if (p !== w) { moveToward(u, p, speed, dt); return false; }
  }
  if (w === goal) return moveToward(u, goal, speed, dt);
  moveToward(u, w, speed, dt);
  return false;
}

/** 5.157.1 이만큼(초) 거의 못 움직였으면 더 갈 수 없는 것으로 본다 · 그동안 이만큼은 움직여야 한다 · 목표에서 이 안이면 다 온 셈 친다 */
const WEDGE_TIME = 2, WEDGE_STEP = 6, WEDGE_NEAR = 120;
/** 5.157.1 이만큼 막혀 있으면 잠깐 아군 포탑·시설 사이로 빠져나간다 (정면으로 들이받으면 돌아가지 못하고 서 있었다) */
const SQUEEZE_AFTER = 1, SQUEEZE_TIME = 2.5;
/**
 * 5.157.1 바위 위나 이미 찬 자리로 보내면 끝내 닿지 못해 「이동 중」으로 남았다 (이동 중에는 쏘지 않아 그 병력은 싸우지 않았다).
 * 목표 곁에서 막혀 있으면 다 온 것으로 치고 그 자리를 지킨다. 목표가 바위 속이면 멀리서 막혀도 마찬가지다.
 */
function wedged(s: BattleState, ctx: BattleCtx, u: UnitState, goal: Vec2, speed: number): boolean {
  const w = u.stall;
  if (speed < 1 || u.march || !w || w.gx !== goal.x || w.gy !== goal.y || dist2(u.pos, w) > WEDGE_STEP * WEDGE_STEP) {
    u.stall = { x: u.pos.x, y: u.pos.y, at: s.time, gx: goal.x, gy: goal.y };
    return false;
  }
  if (s.time - w.at >= SQUEEZE_AFTER) u.squeezeUntil = s.time + SQUEEZE_TIME;
  if (s.time - w.at < WEDGE_TIME) return false;
  if (dist2(u.pos, goal) > WEDGE_NEAR * WEDGE_NEAR) {
    const nav = isAir(u) || digs(u) ? null : navNow(s, ctx);
    if (!nav || !blockedAt(nav, goal)) return false;
  }
  u.stall = undefined;
  return true;
}

/** 다음에 향할 곳. 곧장 보이면 goal 그대로 */
function waypoint(s: BattleState, ctx: BattleCtx, u: UnitState, goal: Vec2): Vec2 {
  if (isAir(u) || digs(u)) return goal;
  // (5.12) 바위에 더해 무너져 열린 구멍도 돌아간다
  const nav = navNow(s, ctx);
  if (!nav) { u.path = undefined; return goal; }
  let p = u.path;
  // 목표가 많이 움직였거나, 구멍이 열리고 닫혀 길판이 바뀌었으면 길을 버린다
  if (p && (Math.abs(p.gx - goal.x) > 48 || Math.abs(p.gy - goal.y) > 48 || p.k !== nav.key)) { p = undefined; u.path = undefined; }
  if (!p) {
    if (clearLine(nav, u.pos, goal)) return goal;
    if (s.time < (u.pathRetryAt ?? 0)) return goal;
    const pts = findPath(nav, u.pos, goal);
    if (!pts) { u.pathRetryAt = s.time + 1; return goal; }
    p = u.path = { gx: goal.x, gy: goal.y, pts, ...(nav.key ? { k: nav.key } : {}) };
  }
  while (p.pts.length && dist2(u.pos, p.pts[0]) < 24 * 24) p.pts.shift();
  // 밀려나서 다음 다음 점이 이미 보이면 건너뛴다 (반 초에 한 번만 본다)
  if (p.pts.length > 1 && (u.uid + Math.round(s.time * 30)) % 15 === 0 && clearLine(nav, u.pos, p.pts[1])) p.pts.shift();
  if (!p.pts.length) { u.path = undefined; return goal; }
  return p.pts[0];
}

/** (3.30) 제자리 대기 중 알아서 쫓아가는 한도: 초소에서 사거리 + 이만큼 */
export const POST_LEASH = 180;
/** (5.197.6) 나를 때린 보스는 그 사거리 끝까지 반격하러 나간다. 이보다 멀리서 쏘는 보스는 쫓지 않는다 */
const BOSS_LEASH_MAX = 460;
/** 초소에서 이 적까지 쫓아 나가도 되는 거리의 제곱 */
function leashTo(t: UnitState, base2: number): number {
  if (!unitById.get(t.defId)?.tags.includes('boss')) return base2;
  const r = t.stats.attackRange + t.radius + 60;
  return r > BOSS_LEASH_MAX ? base2 : Math.max(base2, r * r);
}
/** 초소에서 이 정도 밀려난 것은 복귀하지 않는다 (서로 밀치며 떨지 않게) */
const POST_SLACK = 36;

/** (5.198.6) 사거리가 이보다 짧은 병력은 대기 중에도 곁의 아군·기지를 때리는 적에게 달려가 돕는다 (멀리 쏘는 병력은 그 자리에서 닿는다) */
export const HELP_RANGE = 130;
/** 초소의 목줄 안에서 우리 편을 때리고 있는 가장 가까운 적 */
function foeAtMates(s: BattleState, u: UnitState, post: Vec2, leash2: number, units: Map<number, UnitState>): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const e of s.units) {
    if (e.side === u.side || e.hp <= 0 || e.riftHeld || s.time < (e.veiledUntil ?? 0)) continue;
    const d = dist2(e.pos, u.pos);
    if (d >= bd || dist2(e.pos, post) > leash2) continue;
    const m = e.targetUid !== null ? units.get(e.targetUid) : undefined;
    const hits = m ? m.hp > 0 && m.side === u.side && inRange(e, m.pos, m.radius + 12) : !!e.targetPointId && s.points[e.targetPointId]?.owner === u.side;
    if (hits) { best = e; bd = d; }
  }
  return best;
}

function sightOf(u: UnitState): number {
  return Math.max(u.stats.sightRange ?? 0, u.stats.attackRange + 60);
}

/** 대상 갱신(0.25초마다) — 매 틱 전수 탐색하지 않아 비용을 1/8 로 */
function acquire(s: BattleState, ctx: BattleCtx, u: UnitState, range: number, structures: boolean): void {
  if (s.time < u.retargetAt) return;
  u.retargetAt = s.time + 0.25;
  // 4.77 도발: 도발한 유닛이 살아 있고 너무 멀지 않으면 그것만 노린다
  if (u.tauntUid !== undefined && (u.tauntUntil ?? 0) > s.time) {
    const t = s.units.find((o) => o.uid === u.tauntUid && o.hp > 0);
    if (t && dist2(t.pos, u.pos) <= (range + 200) ** 2) { u.targetUid = t.uid; u.targetPointId = null; return; }
    u.tauntUid = undefined;
  }
  if (structures) {
    const def = unitById.get(u.defId);
    if (def?.siegeFocus) {
      // 기지 돌격 (4.24): 구조물이 닿으면 그것만, 아니면 바로 옆에 붙은 적만 상대
      const p = findEnemyStructure(s, ctx, u, u.stats.attackRange);
      if (p) { u.targetUid = null; u.targetPointId = p.id; return; }
      range = Math.min(range, u.stats.attackRange + 20);
    }
  }
  // 5.14 울림 말뚝: 사거리 안에 적이 없으면 말뚝 곁의 조금 더 먼 적을 노린다 (테레스)
  // 세라프 「후방 타격」 교리: 비행 병력은 사거리 긴 적을 먼저 노린다
  const rear = u.controller === 'player' && s.loadout.doctrineId === 'sr_docCombined' ? rearTarget(s, u, range) : null;
  const e = rear ?? (s.writ || s.underline ? writTarget(s, u, range) : null) /* 6.1 명령문 · 밑줄 (에딕트) */ ?? findNearestEnemy(s, u, range) ?? (u.stats.stakeReach ? findStakedEnemy(s, u, range) : null)
    ?? (u.siegeState === 'sieged' ? findSpottedEnemy(s, u, range) : null); // 아이언클레드 「관측 사격」 교리
  u.targetUid = e?.uid ?? null;
  u.targetPointId = null;
  if (!e && structures) {
    const canHit = unitById.get(u.defId)?.stats.targets?.includes('structure') ?? true;
    if (canHit) u.targetPointId = findEnemyStructure(s, ctx, u, u.stats.attackRange)?.id ?? null;
  }
}

function inRange(u: UnitState, p: Vec2, extra: number): boolean {
  return dist2(u.pos, p) <= (u.stats.attackRange + extra) ** 2;
}

function updateUnitAI(s: BattleState, ctx: BattleCtx, u: UnitState, units: Map<number, UnitState>, dt: number): void {
  // 변이 변태 중(고치 속)에는 움직이지 않는다. 명령은 그대로 두었다가 깨어나서 잇는다
  if (u.buffs.length && inCocoon(u, s.time)) { u.vel.x = 0; u.vel.y = 0; return; }
  // 4.84 귀환 집중: 제자리에 서서 싸우지 않는다 (움직이라는 명령은 updateHeroes 가 받아 취소한다)
  if (u.channelUntil !== undefined && s.time < u.channelUntil && u.order.type === 'idle') { u.vel.x = 0; u.vel.y = 0; u.targetUid = null; return; }
  // 5.33 벼려지는 중 (포르낙스): 그 자리에 선다. 명령은 그대로 두었다가 다 벼려지면 잇는다
  if (u.forgeUntil !== undefined && s.time < u.forgeUntil) { u.vel.x = 0; u.vel.y = 0; return; }
  let speed = u.stats.moveSpeed * (s.time < u.slowUntil ? u.slowFactor : 1);
  if (u.inLine) speed = 0; // 5.193 어깨 맞대기: 자리는 줄이 정한다 (phalanx.ts). 싸우기는 그대로
  // 5.6 혈흔 추적: 크쉬르 병력은 표식 붙은 적에게 빨리 달려든다
  if (u.targetUid !== null && u.side === 'player') speed *= huntHaste(s, u, units.get(u.targetUid));
  // 5.13 공포 (오연): 공격을 멈추고 근원에서 달아난다. 명령은 그대로 두었다가 풀리면 잇는다 (경로 유닛은 느려지기만 해서 여기 오지 않는다)
  // 5.16 틈 속에 삼켜진(5.21 다른 차원으로 보내진) 적은 아무것도 하지 않는다 (나올 때까지)
  if (u.riftHeld) { u.vel.x = 0; u.vel.y = 0; return; }
  if (u.fearUntil !== undefined && s.time < u.fearUntil && u.order.type !== 'followPath') {
    fleeStep(s, ctx, u, speed, dt, isAir(u));
    if (u.vel.x !== 0 || u.vel.y !== 0) u.facing = rotateToward(u.facing, Math.atan2(u.vel.y, u.vel.x), 6 * dt);
    return;
  }
  const o = u.order;
  const engage = (): boolean => {
    // 현재 대상이 사거리 밖이면 접근, 안이면 정지 후 사격. 대상이 있으면 true
    const t = u.targetUid !== null ? units.get(u.targetUid) : undefined;
    if (t && t.hp > 0) {
      if (!inRange(u, t.pos, t.radius + reachTo(s, u, t))) travel(s, ctx, u, t.pos, speed, dt);
      else { u.vel.x = 0; u.vel.y = 0; }
      return true;
    }
    if (u.targetPointId) { u.vel.x = 0; u.vel.y = 0; return true; }
    return false;
  };

  if (o.type !== 'idle' && u.post) { u.post = undefined; u.chaseUid = null; } // 새 명령을 받으면 초소를 잊는다
  switch (o.type) {
    case 'move':
      u.targetUid = null; u.targetPointId = null;
      if (travel(s, ctx, u, o.pos, speed, dt) || wedged(s, ctx, u, o.pos, speed)) u.order = { type: 'idle' };
      break;
    case 'attackMove':
      acquire(s, ctx, u, sightOf(u), true);
      if (engage()) u.stall = undefined;
      else if (travel(s, ctx, u, o.pos, speed, dt) || wedged(s, ctx, u, o.pos, speed)) u.order = { type: 'idle' };
      break;
    case 'attack': {
      const t = units.get(o.targetUid);
      if (!t || t.hp <= 0) { u.order = { type: 'idle' }; u.targetUid = null; break; }
      u.targetUid = t.uid;
      engage();
      break;
    }
    case 'idle': {
      // 제자리 방어 (3.30): 대기를 시작한 자리(초소)를 기억한다.
      // 다가온 적·멀리서 쏜 적과 알아서 교전하러 나가더라도 초소에서 LEASH 넘게는 쫓지 않고,
      // 교전이 끝나면 초소로 돌아온다.
      const mobile = u.siegeState === 'mobile' && u.controller !== 'defense' && u.stats.moveSpeed > 0;
      if (!u.post || dist2(u.pos, u.post) > (u.stats.attackRange + POST_LEASH + 300) ** 2) u.post = { x: u.pos.x, y: u.pos.y }; // 순간이동 등으로 멀어지면 새 자리
      const post = u.post;
      // 테레스 「사냥감 몰이」 교리: 사냥감에게는 초소에서 더 멀리까지 달려든다
      const hunting = u.targetUid !== null && u.targetUid === s.mechanic.trPrey && u.controller === 'player';
      const leash2 = (u.stats.attackRange + (hunting ? PREY_CALL + 40 : POST_LEASH)) ** 2;
      const look = s.time >= u.retargetAt;
      acquire(s, ctx, u, u.stats.attackRange + 30, true);
      if (mobile) {
        if (look && u.side === 'player' && u.chaseUid == null && u.targetUid === null && !u.targetPointId && u.stats.attackRange < HELP_RANGE && u.stats.attackDamage > 0 && !u.inLine) {
          const foe = foeAtMates(s, u, post, leash2, units);
          if (foe) u.chaseUid = foe.uid;
        }
        // 사거리 밖에서 맞고 있으면 (포격 등) 가만히 당하지 않고 쏜 적에게 간다
        const atk = u.lastAttacker !== null ? units.get(u.lastAttacker) : undefined;
        if (atk && atk.hp > 0 && u.targetUid === null) u.chaseUid = atk.uid;
        const c = u.chaseUid != null ? units.get(u.chaseUid) : undefined;
        if (!c || c.hp <= 0 || dist2(c.pos, post) > leashTo(c, leash2)) u.chaseUid = null;
        else if (u.targetUid === null && !u.targetPointId) u.targetUid = c.uid;
        // 목줄: 초소에서 너무 먼 적은 놓아준다
        const t = u.targetUid !== null ? units.get(u.targetUid) : undefined;
        if (t && dist2(t.pos, post) > leashTo(t, leash2)) { u.targetUid = null; u.chaseUid = null; }
      }
      if (!engage()) {
        if (mobile && dist2(u.pos, post) > POST_SLACK * POST_SLACK) travel(s, ctx, u, post, speed, dt); // 초소로 복귀
        else { u.vel.x = 0; u.vel.y = 0; }
      }
      u.lastAttacker = null;
      break;
    }
    case 'advance': {
      // (4.16) 모이는 중: 가까이 온 적만 상대하고 제자리
      if (o.holdUntil !== undefined) {
        if (s.time < o.holdUntil) {
          acquire(s, ctx, u, u.stats.attackRange + 40, false);
          if (!engage()) { u.vel.x = 0; u.vel.y = 0; }
          break;
        }
        u.order = { type: 'advance', pointId: o.pointId, ...(o.via ? { via: o.via, viaUntil: o.viaUntil } : {}) };
        break;
      }
      acquire(s, ctx, u, sightOf(u), true);
      if (engage()) break;
      // (4.16) 우회: 거쳐 갈 곳에 닿으면 원래 목표로
      if (o.via) {
        if (dist2(u.pos, o.via) < 90 * 90 || (o.viaUntil !== undefined && s.time > o.viaUntil)) u.order = { type: 'advance', pointId: o.pointId };
        else travel(s, ctx, u, o.via, speed, dt, laneOf(u));
        break;
      }
      const pt = ctx.pointDefs.get(o.pointId);
      if (!pt) break;
      // 목표 지점을 이미 자기 편이 갖고 있고 그 위에 도착했으면, 다음은 상대 기지로 진격
      const owner = s.points[pt.id]?.owner;
      if (pt.kind !== 'playerBase' && owner === u.side && dist2(u.pos, pt.pos) <= pt.radius * pt.radius) {
        if (o.stay || unitById.get(u.defId)?.stays) { u.vel.x = 0; u.vel.y = 0; break; }
        const next = ctx.mission.map.points.find((q) => q.kind === (u.side === 'enemy' ? 'playerBase' : 'core'));
        if (next) { u.order = { type: 'advance', pointId: next.id }; break; }
      }
      // (5.197.8) 쥐거나 부술 것이 없는 자리에 다 왔으면 선다 (한 점에 서려고 끝없이 서로 밀치지 않게)
      if (pt.kind === 'waypoint' && dist2(u.pos, pt.pos) <= Math.min(pt.radius, 60) ** 2) { u.vel.x = 0; u.vel.y = 0; break; }
      travel(s, ctx, u, pt.pos, speed, dt, laneOf(u));
      break;
    }
    case 'followPath': {
      // 경로 유닛(열차·수송대)은 멈추지 않고 달리며 사격
      acquire(s, ctx, u, u.stats.attackRange, false);
      const path = ctx.mission.map.paths.find((p) => p.id === o.pathId);
      const next = path && ctx.pointDefs.get(path.points[o.index]);
      if (!path || !next) break;
      // (5.12) 굴벌레 보스가 솟은 뒤 숨을 고르는 동안은 달아나지 않는다 (싸우기만 한다)
      if ((u.restUntil ?? 0) > s.time) { u.vel.x = 0; u.vel.y = 0; break; }
      const wave = u.waveId ? ctx.mission.waves.find((w) => w.id === u.waveId) : undefined;
      const baseSpeed = unitById.get(u.defId)?.stats.moveSpeed || speed;
      const v = o.speed !== undefined ? o.speed * (speed / baseSpeed)
        : wave?.pathSpeed !== undefined ? wave.pathSpeed * (speed / baseSpeed) : speed * (wave?.pathSpeedMul ?? 1);
      // (5.126) 여럿이 서로 밀쳐 꺾이는 점을 밟지 못하고 맴돌던 것: 걷는 무리는 둘레에 들어서면, 선로를 달리는 것은 점을 넘어섰으면 지난 것으로 친다
      const turned = o.index + 1 < path.points.length && turnedCorner(u.pos, next.pos, ctx.pointDefs.get(path.points[o.index - 1])?.pos,
        o.speed !== undefined || wave?.pathSpeed !== undefined || !!unitById.get(u.defId)?.tags.includes('train'));
      if (moveToward(u, next.pos, v, dt) || turned) {
        if (o.index + 1 < path.points.length) u.order = { ...o, index: o.index + 1 };
        else onPathEnd(s, ctx, u, path.points[0]);
      }
      break;
    }
  }
  // 차체는 이동 방향을 향해 회전
  if (u.vel.x !== 0 || u.vel.y !== 0) {
    u.facing = rotateToward(u.facing, Math.atan2(u.vel.y, u.vel.x), 6 * dt);
  }
}

/** 길의 꺾이는 점을 지난 것으로 치는 거리 */
const PATH_TURN = 70;
function turnedCorner(at: Vec2, corner: Vec2, from: Vec2 | undefined, onRail: boolean): boolean {
  const dx = at.x - corner.x, dy = at.y - corner.y;
  if (dx * dx + dy * dy > PATH_TURN ** 2) return false;
  return !onRail || (!!from && dx * (corner.x - from.x) + dy * (corner.y - from.y) > 0);
}

/** 경로 끝 도달: 해당 웨이브를 감시하는 요격 목표의 통과 횟수 +1, 재진입 또는 소멸 */
function onPathEnd(s: BattleState, ctx: BattleCtx, u: UnitState, firstPointId: Id): void {
  // 추격 표적이 출구에 닿았다: 조용히 사라지고 목표는 실패 (goals.updateChase 가 패배로 끝낸다)
  if (chaseReachedExit(s, u)) { u.hp = 0; return; }
  const wave = ctx.mission.waves.find((w) => w.id === u.waveId);
  for (const ob of ctx.mission.objectives) {
    if (ob.type === 'intercept' && u.waveId && ob.waveIds.includes(u.waveId)) {
      s.leaks[ob.id] = (s.leaks[ob.id] ?? 0) + 1;
    }
  }
  if (wave?.onPathEnd === 'restart') {
    const start = ctx.pointDefs.get(firstPointId);
    // 5.4 둥근 선로(처음 = 끝)면 그대로 한 바퀴 더 돈다. 순간이동 표시는 떨어진 곳으로 옮길 때만
    const jump = start ? (start.pos.x - u.pos.x) ** 2 + (start.pos.y - u.pos.y) ** 2 > 60 * 60 : false;
    if (start) { u.pos.x = start.pos.x; u.pos.y = start.pos.y; }
    if (u.order.type === 'followPath') u.order = { ...u.order, index: 1 };
    if (jump) emit(s, 'ring', u.pos, '#ff6b6b', { life: 0.8, size: 120 });
  } else {
    u.hp = 0; // 조용히 제거 (처치 보상 없음)
  }
}

/* ───────────── 충돌 · 지형 ───────────── */

/**
 * 겹친 유닛 밀어내기.
 * 3.10: 예전엔 모든 유닛 쌍을 비교했다(300기면 4만 5천 쌍). 이제 칸(격자)에 나눠 담고
 * 이웃 칸끼리만 비교한다. 쌍을 처리하는 순서는 예전과 같게(앞 번호부터) 맞춰 결과가 거의 그대로다.
 */
/** 5.16 몸이 없는 바닥 표시 (미로의 덫·출구) */
const NO_BODY = new Set(['mr_trap', 'mr_exit']);

function separate(s: BattleState): void {
  const us = s.units;
  const n = us.length;
  if (n < 2) return;
  const air = new Uint8Array(n), br = new Float64Array(n), fixed = new Uint8Array(n);
  let maxR = 0;
  for (let i = 0; i < n; i++) {
    const u = us[i];
    const a = isAir(u);
    air[i] = a ? 1 : 0;
    // 방어 시설은 밀리지 않는다. 5.174 본래 움직이지 않는 것(굴착탑·뿌리·촉수·둥지)도 병력에 떠밀리지 않는다
    fixed[i] = u.controller === 'defense' || unitById.get(u.defId)?.stats.moveSpeed === 0 ? 1 : 0;
    br[i] = a || u.side === 'enemy' ? u.radius : bodyRadius(u.radius);
    if (u.hp > 0 && br[i] > maxR) maxR = br[i];
  }
  // 칸 크기 = 가장 큰 두 몸이 닿는 거리 + 여유 → 이웃 9칸만 보면 놓치는 쌍이 없다
  const cell = Math.max(8, maxR * 2 * 0.85 + 6);
  const grid = new Map<number, number[]>();
  const keyOf = (x: number, y: number) => (Math.floor(x / cell) + 4096) * 8192 + (Math.floor(y / cell) + 4096);
  for (let i = 0; i < n; i++) {
    // 5.16 바닥에 깔린 틈(덫·출구)과 틈 속에 삼켜진 적은 몸이 없다
    if (us[i].hp <= 0 || us[i].riftHeld || us[i].dashing || us[i].vcGoal || NO_BODY.has(us[i].defId)) continue;
    const k = keyOf(us[i].pos.x, us[i].pos.y);
    const b = grid.get(k);
    if (b) b.push(i); else grid.set(k, [i]);
  }
  const near: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = us[i];
    if (a.hp <= 0 || a.riftHeld || a.dashing || a.vcGoal || NO_BODY.has(a.defId)) continue;
    const cx = Math.floor(a.pos.x / cell) + 4096, cy = Math.floor(a.pos.y / cell) + 4096;
    near.length = 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const b = grid.get((cx + ox) * 8192 + cy + oy);
      if (b) for (const j of b) if (j > i && air[j] === air[i]) near.push(j);
    }
    if (!near.length) continue;
    if (near.length > 1) near.sort((x, y) => x - y);
    for (const j of near) {
      const b = us[j];
      if (b.hp <= 0) continue;
      if (!a.dodge !== !b.dodge && a.side === b.side) continue; // 5.132 포격을 피하는 병력은 서 있는 아군 사이로 빠져나간다
      if (a.side === b.side && ((b.stats.moveSpeed <= 0 && (a.squeezeUntil ?? 0) > s.time) || (a.stats.moveSpeed <= 0 && (b.squeezeUntil ?? 0) > s.time))) continue; // 5.157.1
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      const min = (br[i] + br[j]) * 0.85;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      // 정지한 쪽은 덜 밀린다 → 이동 중인 유닛이 비집고 지나감
      const wa = fixed[i] ? 0 : a.vel.x === 0 && a.vel.y === 0 ? 0.3 : 1;
      const wb = fixed[j] ? 0 : b.vel.x === 0 && b.vel.y === 0 ? 0.3 : 1;
      if (wa + wb === 0) continue;
      const k = push / (wa + wb) * 2;
      a.pos.x -= (dx / d) * k * wa; a.pos.y -= (dy / d) * k * wa;
      b.pos.x += (dx / d) * k * wb; b.pos.y += (dy / d) * k * wb;
    }
  }
}

function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function closestOnPolygonEdge(p: Vec2, poly: Vec2[]): Vec2 {
  let best = poly[0];
  let bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const q = { x: a.x + dx * t, y: a.y + dy * t };
    const d = dist2(p, q);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

function centroid(poly: Vec2[]): Vec2 {
  let x = 0;
  let y = 0;
  for (const p of poly) { x += p.x; y += p.y; }
  return { x: x / poly.length, y: y / poly.length };
}

/**
 * 5.187 서 있는 구조물의 몸통 (지점 반지름에 대한 비율, 0 = 몸통 없음). 땅의 병력은 그 속에 서지 않고 가장자리로 부드럽게 밀려난다.
 *   부술 표적(알집·둥지·발전기 등)은 무너질 때까지, 5.188 점령 시설(중계탑·도관·레이더 등)과 자원지의 바위는 늘 서 있다.
 *   점령 시설의 몸통은 점령 원의 절반쯤이라 둘레에 서서 차지할 수 있다. 지나다니는 문과 깃대는 몸통이 없다.
 */
export function bodyOf(s: BattleState, p: MapPointDef): number {
  if (p.bare) return 0;
  switch (p.kind) {
    case 'core': return (s.points[p.id]?.hp ?? 0) > 0 ? 0.82 : 0;
    case 'playerBase': return (s.points[p.id]?.hp ?? 0) > 0 ? 0.85 : 0;
    case 'relay': return p.post === 'gate' ? 0 : 0.52;
    case 'relic': return p.relic === 'flag' ? 0 : 0.52;
    case 'alloyNode': case 'etherNode': return 0.4;
    default: return 0;
  }
}
const CORE_PUSH = 150;
export function keepOffBodies(s: BattleState, ctx: BattleCtx, dt: number): void {
  for (const p of ctx.mission.map.points) {
    const body = bodyOf(s, p) * p.radius;
    if (!body) continue;
    for (const u of s.units) {
      if (u.hp <= 0 || u.order.type === 'followPath' || u.stats.moveSpeed <= 0 || u.controller === 'defense' || u.dashing || isAir(u) || digs(u)) continue;
      const min = body + u.radius * 0.5, dx = u.pos.x - p.pos.x, dy = u.pos.y - p.pos.y, d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2), nx = d > 0.01 ? dx / d : Math.cos(u.uid), ny = d > 0.01 ? dy / d : Math.sin(u.uid);
      const sp = Math.hypot(u.vel.x, u.vel.y), out = Math.min(min - d, (CORE_PUSH + sp) * dt);
      u.pos.x += nx * out; u.pos.y += ny * out;
      // 초소가 몸통 속이면 초소도 가장자리로 옮긴다 (제자리걸음을 하지 않게)
      if (u.post && dist2(u.post, p.pos) < min * min) u.post = { x: p.pos.x + nx * (min + 2), y: p.pos.y + ny * (min + 2) };
      if (sp <= 0) continue;
      const o = u.order;
      if ((o.type === 'move' || o.type === 'attackMove') && u.targetUid === null && dist2(o.pos, p.pos) < min * min) {
        // 가려던 곳이 몸통 속: 가장자리에 닿으면 다 온 것이다
        if (d + out >= min - 1) { u.order = { type: 'idle' }; u.vel.x = 0; u.vel.y = 0; }
      } else if (o.type === 'advance' && o.pointId === p.id && !o.via) { u.vel.x = 0; u.vel.y = 0; } else {
        // 구조물 너머로 가던 병력은 둘레를 따라 돌아간다
        let tx = -ny, ty = nx;
        const along = tx * u.vel.x + ty * u.vel.y;
        if (along < 0 || (along === 0 && u.uid % 2)) { tx = -tx; ty = -ty; }
        u.pos.x += tx * sp * dt * 0.7; u.pos.y += ty * sp * dt * 0.7;
      }
    }
  }
}

/** 통행 불가 지형 밖으로 밀어내기 + 맵 경계 (경로 유닛은 선로를 따르므로 제외) */
function resolveTerrain(s: BattleState, ctx: BattleCtx): void {
  const { width, height, terrain } = ctx.mission.map;
  for (const u of s.units) {
    if (u.hp <= 0 || u.order.type === 'followPath') continue;
    // 5.157.1 공중·땅속 병력도 지도 밖으로는 나가지 않는다 (바위만 그냥 지난다). 5.192 질주하는 라훈은 바위를 뛰어넘는다
    if (!isAir(u) && !digs(u) && !u.dashing) for (const poly of terrain.blockers) {
      const near = closestOnPolygonEdge(u.pos, poly);
      const inside = pointInPolygon(u.pos, poly);
      const d = Math.sqrt(dist2(u.pos, near));
      if (!inside && d >= u.radius) continue;
      // 바깥 방향 단위벡터
      let nx = (u.pos.x - near.x) / (d || 1);
      let ny = (u.pos.y - near.y) / (d || 1);
      if (inside) { nx = -nx; ny = -ny; }
      u.pos.x = near.x + nx * u.radius;
      u.pos.y = near.y + ny * u.radius;
      // 정면으로 막히면 밀려나기만 하고 멈춘다 → 진행 방향 쪽 모서리를 따라 미끄러지기
      const sp = Math.hypot(u.vel.x, u.vel.y);
      if (sp > 0) {
        let tx = -ny;
        let ty = nx;
        const along = (tx * u.vel.x + ty * u.vel.y) / sp;
        if (Math.abs(along) < 0.5) {
          // 거의 수직 충돌: 바위 중심에서 멀어지는 쪽 모서리로 돌아간다
          // (1.3.0 수정: 전에는 부호가 반대라 중심 쪽으로 미끄러지며 제자리에서 떨었다)
          const c = centroid(poly);
          let side = tx * (u.pos.x - c.x) + ty * (u.pos.y - c.y);
          if (Math.abs(side) < 1) side = u.uid % 2 ? 1 : -1; // 딱 한가운데면 유닛마다 갈라서
          if (side < 0) { tx = -tx; ty = -ty; }
          u.pos.x += tx * sp * STEP;
          u.pos.y += ty * sp * STEP;
        }
      }
    }
    u.pos.x = Math.min(width - u.radius, Math.max(u.radius, u.pos.x));
    u.pos.y = Math.min(height - u.radius, Math.max(u.radius, u.pos.y));
  }
}

/* ───────────── 한 틱 ───────────── */

const controllerOfSide = (side: Side): Controller => (side === 'player' ? 'player' : 'enemyAI');

export function step(s: BattleState, ctx: BattleCtx): void {
  if (s.outcome !== 'running') { updateParticles(s, STEP); return; }
  const dt = STEP;
  const prevTime = s.time;
  const prevObjective = s.objectiveIndex;
  s.time += dt;

  // 주기적 스탯 재계산: 버프 만료·강하 직후 보너스 종료 반영
  if (Math.floor(s.time / STAT_REFRESH) !== Math.floor(prevTime / STAT_REFRESH)) {
    scrubInvalid(s);
    expireSummons(s);
    for (const u of s.units) {
      const before = u.buffs.length;
      u.buffs = u.buffs.filter((b) => b.until > s.time);
      const def = unitById.get(u.defId);
      if (def && (before !== u.buffs.length || s.time - u.spawnedAt < 30)) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
  }

  updateFieldWorks(s, ctx); // 5.44 다리·벽·빛바람·빛길 (작전에 없으면 아무것도 안 한다)
  updateAlloyIncome(s, ctx, dt);
  updateSalvage(s);
  updateFloatTexts(s, dt);
  updateSrDoc(s, ctx, dt); // 세라프 교리: 교대 비행·드론 사출
  updateOdraDoc(s); // 오드라 「굴 둥지」 교리: 입구에서 굴벌레가 깬다
  updateUrshaDoc(s, ctx, dt); // 우르샤 교리: 진창 깔기·떠도는 촉수
  updateKshirDoc(s, dt); // 크쉬르 교리: 숨 고르기 아묾·사냥터 정리
  updateIonDoc(s, dt); // 이온 「베어 낸 조각」: 시간마다 칼날 조각
  updateHlvDoc(s, ctx, dt); // 케일 교리: 창 울타리·마을의 부름
  s.resources.ether += ((ctx.mission.baseEtherPerSecond ?? 0) * resolveGlobal('etherIncome', 1, s.modifiers.player)
    + nodeEtherPerSecond(s, ctx)) * dt;
  updateProduction(s, ctx);
  updateBuilds(s, ctx);
  updateUpgrades(s, ctx, dt);
  updateUpgradeHint(s);
  updateAutoplay(s, ctx, dt);
  updateAlly(s, ctx, dt);
  updateHeroes(s, ctx);
  updateBranDoc(s, ctx); // 5.29 브란 교리: 짓밟기·긴급 탈출
  for (const sk of s.skills) sk.cooldownLeft = Math.max(0, sk.cooldownLeft - dt);
  for (const p of Object.values(s.points)) p.hitFlash = Math.max(0, p.hitFlash - dt);

  updateWaves(s, ctx);
  updateRadioScript(s, ctx);
  updateSupplies(s, ctx);
  updateSortieFx(s, ctx, dt);
  updateReinforcements(s, ctx);
  updateBosses(s, ctx, dt);

  const units = new Map<number, UnitState>();
  for (const u of s.units) units.set(u.uid, u);

  for (const u of s.units) if (u.hp > 0) updateUnitAI(s, ctx, u, units, dt);
  separate(s);
  keepOffBodies(s, ctx, dt);
  resolveTerrain(s, ctx);
  updatePhase3(s, ctx, dt); // 5.11 땅속 길·무너지는 굴·뿌리 번짐 (작전에 없으면 아무것도 안 한다)
  updateFormation(s, ctx, dt);
  updateMechanics(s, ctx, dt);
  updateBaseGuard(s, ctx);
  updateFear(s);
  updateUlt(s, ctx, dt);
  updateMerges(s, dt);
  updateWeapons(s, ctx, units, dt);
  updateDrones(s, ctx, units); // 5.22 흩어진 몸 (볼코바): 병력에 붙은 드론이 함께 쏜다
  updateNerve(s, ctx); // 5.23 신경 실 (실라): 곁의 병력을 잇고, 번개 그물이 켜져 있으면 실 위의 적을 친다
  updatePointTurrets(s, ctx, dt);
  updateProjectiles(s, ctx, units, dt, makeBarrierAbsorber(s));
  updateEffects(s, ctx, dt, controllerOfSide);
  updateParticles(s, dt);

  if (s.units.some((u) => u.hp <= 0)) s.units = s.units.filter((u) => u.hp > 0);
  updateConvoy(s, ctx, dt);
  updateGoals(s, ctx, dt);
  updateWaveClears(s, ctx);
  updateCapture(s, ctx, dt);
  updateRelics(s, ctx);
  updateRace(s, ctx, dt);
  updatePush(s, ctx, dt);
  updateTorch(s, ctx);
  updateOrbital(s, ctx);
  updateHungerSeep(s, ctx);
  updateStarfall(s, ctx);
  updateDodge(s, ctx);
  updateThieves(s, ctx);
  updateSideOps(s, ctx, STEP);
  updateObjectives(s, ctx);
  radioWatch(s, ctx, prevObjective);
  if (Math.floor(s.time / TIMELINE_EVERY) !== Math.floor(prevTime / TIMELINE_EVERY)) sampleTimeline(s, ctx);

  // 패배: 보호 대상(기지) 파괴
  for (const fc of ctx.mission.failConditions) {
    if (fc.type === 'protect' && (s.points[fc.pointId]?.hp ?? 1) <= 0) {
      s.outcome = 'defeat';
      s.endReason = `${josa(ctx.pointDefs.get(fc.pointId)?.label ?? '기지', '이/가')} 파괴되었습니다`;
      const p = ctx.pointDefs.get(fc.pointId);
      if (p) { explosionFxBig(s, p.pos, p.radius); }
    }
  }
  // 승패가 정해진 틱에도 한 번 더 돌아 남은 보너스 목표를 마무리한다
  updateBonus(s, ctx);
}

/**
 * 안전망 (1.0.0): 숫자가 깨진(NaN·무한대) 유닛·투사체를 치우고 자원을 바로잡는다.
 * 원래 일어나면 안 되는 일이지만, 하나가 깨지면 주변 계산이 전부 NaN 으로 번져 전투가 굳는다.
 */
const airCache = new Map<string, boolean>();
/** 공중 유닛인가 (병종별로 한 번만 계산) */
export function isAir(u: UnitState): boolean {
  let v = airCache.get(u.defId);
  if (v === undefined) { v = !!unitById.get(u.defId)?.tags.includes('air'); airCache.set(u.defId, v); }
  return v;
}

/** 5.5 땅을 파고 다니는 병종 (바위를 그냥 지나간다) */
function digs(u: UnitState): boolean { return !!unitById.get(u.defId)?.tunneler; }

/** 수명이 다한 소환물 제거 (보상 없음) */
function expireSummons(s: BattleState): void {
  for (const u of s.units) {
    const life = unitById.get(u.defId)?.lifetime;
    if (u.hp > 0 && ((life !== undefined && !u.noExpire && s.time - u.spawnedAt >= life) || (u.expireAt !== undefined && s.time >= u.expireAt))) { // noExpire: 마그나 「고철 요새」 교리
      u.hp = 0;
      emit(s, 'ring', u.pos, '#9ad8ff', { life: 0.5, size: 30 });
    }
  }
}

export function scrubInvalid(s: BattleState): void {
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const goodPos = (o: { pos?: Vec2 } | null | undefined) => !!o && !!o.pos && ok(o.pos.x) && ok(o.pos.y);
  if (!Array.isArray(s.units)) s.units = [];
  if (s.units.some((u) => !goodPos(u) || !ok(u.hp))) s.units = s.units.filter((u) => goodPos(u) && ok(u.hp));
  if (!Array.isArray(s.projectiles)) s.projectiles = [];
  if (s.projectiles.some((p) => !goodPos(p) || !p.def)) s.projectiles = s.projectiles.filter((p) => goodPos(p) && !!p.def);
  if (!Array.isArray(s.particles) || s.particles.some((q) => !goodPos(q))) s.particles = [];
  if (!ok(s.resources.alloy)) s.resources.alloy = 0;
  if (!ok(s.resources.ether)) s.resources.ether = 0;
}

/** 전투 통계 기록 간격(초) */
const TIMELINE_EVERY = 10;

export function sampleTimeline(s: BattleState, ctx: BattleCtx): void {
  s.timeline.push(timelineSample(s, ctx));
  // 아주 긴 전투(무한 모드)는 오래된 기록을 반씩 솎아 낸다
  if (s.timeline.length > 240) s.timeline = s.timeline.filter((_, i) => i % 2 === 0);
}

/** 지금 순간의 통계 한 점 (상태를 바꾸지 않음) */
export function timelineSample(s: BattleState, ctx: BattleCtx): TimelineSample {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const bhp = base ? s.points[base.id]?.hp : null;
  return {
    t: Math.round(s.time),
    army: s.units.filter((u) => u.side === 'player' && u.hp > 0).length,
    foes: s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length,
    alloy: Math.round(s.earned.base + s.earned.nodes + s.earned.salvage + s.earned.waves),
    kills: s.kills,
    baseHp: bhp !== null && bhp !== undefined && base?.hp ? Math.max(0, bhp / base.hp) : 1,
    ...(ctx.mission.push ? { tug: s.push?.t ?? 0.5 } : {}),
    ...(ctx.mission.race ? { score: { mine: Math.round(s.race?.mine ?? 0), theirs: Math.round(s.race?.theirs ?? 0) } } : {}),
  };
}

function explosionFxBig(s: BattleState, pos: Vec2, r: number): void {
  emit(s, 'flash', pos, '#ffffff', { life: 0.5, size: r * 4 });
  emit(s, 'debris', pos, '#8aa0b4', { count: 24, speed: 260, life: 1.4, size: 4 });
  emit(s, 'smoke', pos, '#4a545e', { count: 12, speed: 60, life: 2.5, size: r * 0.6, drag: 1 });
  s.shake = 1;
  s.flash = 0.8;
}

/** 디버그·테스트용: 지점 정의 찾기 */
export const pointDef = (ctx: BattleCtx, id: Id): MapPointDef | undefined => ctx.pointDefs.get(id);
