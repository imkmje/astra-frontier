/**
 * 데이터 레지스트리 — "파일 추가만으로 콘텐츠 확장"의 핵심.
 *
 * - commanders/*.ts, missions/*.ts, enemies/*.ts 를 Vite 의 import.meta.glob 으로 자동 수집한다.
 *   새 사령관 = commanders/ 에 `export default` 하는 파일 하나 추가. 이 파일은 수정하지 않는다.
 * - 로드 직후 validateRegistry() 가 ID 중복·끊긴 참조·레벨 표 불일치를 검사한다.
 *   엔진은 검증을 통과한 레지스트리만 읽는다.
 */
import type {
  BattleUpgradeDef, CommanderDef, DeputyDef, Id, MissionDef, SkillDef, UnitDef, PassiveDef, Effect, StatModifier, Origin,
} from '../engine/types';
import { commonBattleUpgrades, researchNodes, progression } from './upgrades';
import { defenses } from './defenses';
import { summons } from './summons';

type Module<T> = { default: T };

import { extendedLevels } from './levelsBeyond';

const commanderModules = import.meta.glob<Module<CommanderDef>>('./commanders/*.ts', { eager: true });
const missionModules = import.meta.glob<Module<MissionDef>>('./missions/*.ts', { eager: true });
const enemyModules = import.meta.glob<Module<UnitDef[]>>('./enemies/*.ts', { eager: true });
/** 부관 전용 인물(선택). deputies/ 폴더가 비어 있어도 된다 */
const deputyModules = import.meta.glob<Module<DeputyDef>>('./deputies/*.ts', { eager: true });

const defaults = <T>(mods: Record<string, Module<T>>): T[] =>
  Object.keys(mods).sort().map((k) => mods[k].default);

export const commanders: CommanderDef[] = defaults(commanderModules).sort((a, b) => a.order - b.order)
  .map((c) => ({ ...c, levels: extendedLevels(c) }));
export const missions: MissionDef[] = defaults(missionModules).sort((a, b) => a.order - b.order);
export const enemyUnits: UnitDef[] = defaults(enemyModules).flat();
export const deputyOnly: DeputyDef[] = defaults(deputyModules);
/** 전투 업그레이드 = 공용 + 각 사령관 파일에 적힌 전용 (commanderId 자동 기입) */
export const battleUpgrades: BattleUpgradeDef[] = [
  ...commonBattleUpgrades,
  ...commanders.flatMap((c) => (c.battleUpgrades ?? []).map((u) => ({ ...u, commanderId: c.id }))),
];
export { researchNodes, progression, defenses };

/* ───────────── 색인 (id → 정의) ───────────── */

const index = <T extends { id: Id }>(list: T[]) => new Map(list.map((x) => [x.id, x] as const));

// 4.85 영웅 유닛에 'hero' 꼬리표 (지휘 궤도 연구가 영웅만 골라 키운다)
for (const c of commanders) if (c.hero && !c.hero.unit.tags.includes('hero')) c.hero.unit.tags.push('hero');
export const unitById = index([...commanders.flatMap((c) => [...c.units, ...(c.hero ? [c.hero.unit] : []), ...(c.twinUnits ?? [])]), ...enemyUnits, ...defenses, ...summons]);
export const skillById = index([
  ...commanders.flatMap((c) => [...c.skills, c.deputy.skill]),
  ...deputyOnly.map((d) => d.skill),
]);
export const commanderById = index(commanders);
export const missionById = index(missions);

/** 부관 후보 = 모든 사령관의 deputy 프로필 + 부관 전용 인물 */
/** origin: 사령관 겸 부관이면 그 사령관의 기원, 전속 부관(하나·룩·벡스)은 비어 있다 */
export interface DeputyOption { id: Id; name: string; title: string; themeColor: string; passive: PassiveDef; skill: SkillDef; origin?: Origin }
export const deputyOptions: DeputyOption[] = [
  ...commanders.map((c) => ({ id: c.id, name: c.name, title: c.title, themeColor: c.themeColor, ...c.deputy, origin: c.origin ?? ('강철' as Origin) })),
  ...deputyOnly,
];
export const deputyById = index(deputyOptions);

/* ───────────── 검증 ───────────── */

export interface ValidationIssue { level: 'error' | 'warn'; where: string; message: string }

export function validateRegistry(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: 'error', where, message });
  const warn = (where: string, message: string) => issues.push({ level: 'warn', where, message });

  // 1) 전역 ID 중복
  const seen = new Map<Id, string>();
  const claim = (id: Id, where: string) => {
    const prev = seen.get(id);
    if (prev) err(where, `ID '${id}' 가 ${prev} 와 중복`);
    else seen.set(id, where);
  };
  for (const c of commanders) {
    claim(c.id, `commander:${c.id}`);
    c.units.forEach((u) => claim(u.id, `${c.id}.units`));
    (c.twinUnits ?? []).forEach((u) => claim(u.id, `${c.id}.twinUnits`));
    c.skills.forEach((s) => claim(s.id, `${c.id}.skills`));
    claim(c.deputy.skill.id, `${c.id}.deputy.skill`);
    claim(c.passive.id, `${c.id}.passive`);
    claim(c.deputy.passive.id, `${c.id}.deputy.passive`);
    (c.doctrines ?? []).forEach((d) => claim(d.id, `${c.id}.doctrines`));
  }
  enemyUnits.forEach((u) => claim(u.id, 'enemies'));
  defenses.forEach((u) => claim(u.id, 'defenses'));
  summons.forEach((u) => claim(u.id, 'summons'));
  for (const d of deputyOnly) { claim(d.id, `deputy:${d.id}`); claim(d.skill.id, `deputy:${d.id}.skill`); claim(d.passive.id, `deputy:${d.id}.passive`); }
  battleUpgrades.forEach((u) => claim(u.id, `upgrade:${u.id}`));
  missions.forEach((m) => claim(m.id, `mission:${m.id}`));

  // 2) 효과·수정자 안의 참조
  const checkModifiers = (mods: StatModifier[], where: string) => {
    for (const m of mods) m.filter?.unitIds?.forEach((id) => { if (!unitById.has(id)) err(where, `필터의 unitId '${id}' 없음`); });
  };
  const checkEffects = (effects: Effect[], where: string) => {
    for (const e of effects) {
      if (e.kind === 'spawnUnits' && !unitById.has(e.unitId)) err(where, `spawnUnits 의 unitId '${e.unitId}' 없음`);
      if (e.kind === 'buff') checkModifiers(e.modifiers, where);
    }
  };

  // 3) 사령관: 레벨 표 1~10, 해금 레벨 일치
  for (const c of commanders) {
    const w = `commander:${c.id}`;
    checkModifiers(c.passive.modifiers, `${w}.passive`);
    checkModifiers(c.deputy.passive.modifiers, `${w}.deputy.passive`);
    for (const d of c.doctrines ?? []) {
      checkModifiers(d.modifiers, `${w}.doctrine:${d.id}`);
      if (d.unlockLevel < 1 || d.unlockLevel > progression.maxCommanderLevel) err(`${w}.doctrine:${d.id}`, `해금 레벨 ${d.unlockLevel} 이 1~${progression.maxCommanderLevel} 밖`);
    }
    [...c.skills, c.deputy.skill].forEach((s) => checkEffects(s.effects, `${w}.skill:${s.id}`));
    if (c.skills.length === 0) err(w, '메인 스킬이 없음');
    c.passive.auras?.forEach((a) => checkModifiers(a.modifiers, `${w}.passive.aura:${a.id}`));
    c.units.forEach((u) => { if (u.aura) checkModifiers(u.aura.modifiers, `${w}.unit:${u.id}.aura`); });
    // 고유 장치가 쓸 병종이 실제로 있는지
    const mech = c.mechanic;
    if (mech?.type === 'titanCannon' && !c.units.some((u) => u.id === mech.unitId)) err(w, `고유 장치의 병기 '${mech.unitId}' 가 자기 병종에 없음`);
    if (mech?.type === 'siegeMode' && !c.units.some((u) => u.siege)) err(w, '공성 모드 장치인데 siege 를 가진 병종이 없음');
    if (mech?.type === 'dropBeacon' && !c.units.some((u) => u.deployMode === 'dropPod')) warn(w, '강하 신호기 장치인데 dropPod 병종이 없음');
    if (c.units.length === 0) err(w, '병종이 없음');
    c.startingSquad.forEach((g) => { if (!c.units.some((u) => u.id === g.unitId)) err(w, `시작 병력 '${g.unitId}' 는 자기 병종이 아님`); });

    const levelsSeen = new Set(c.levels.map((l) => l.level));
    for (let lv = 1; lv <= progression.maxCommanderLevel; lv++) {
      if (!levelsSeen.has(lv)) warn(w, `레벨 ${lv} 정의가 없음`);
    }
    const unlockedAt = new Map<Id, number>();
    for (const l of c.levels) {
      for (const p of l.perks) {
        if (p.type === 'unlockUnit') {
          if (!c.units.some((u) => u.id === p.unitId)) err(w, `레벨 ${l.level}: 자기 병종이 아닌 '${p.unitId}' 해금`);
          unlockedAt.set(p.unitId, l.level);
        }
        if (p.type === 'unlockSkill') {
          if (!c.skills.some((s) => s.id === p.skillId)) err(w, `레벨 ${l.level}: 자기 스킬이 아닌 '${p.skillId}' 해금`);
          unlockedAt.set(p.skillId, l.level);
        }
        if (p.type === 'skillTweak' && !skillById.has(p.skillId)) err(w, `레벨 ${l.level}: skillTweak 대상 '${p.skillId}' 없음`);
        if (p.type === 'modifier') checkModifiers([p.modifier], `${w}.level${l.level}`);
      }
    }
    for (const x of [...c.units, ...c.skills]) {
      const at = unlockedAt.get(x.id);
      if (at === undefined) err(w, `'${x.id}' 를 해금하는 레벨 보상이 없음`);
      else if (at !== x.unlockLevel) err(w, `'${x.id}' unlockLevel(${x.unlockLevel}) ≠ 레벨 표(${at})`);
    }
  }

  // 4) 미션: 지점·경로·웨이브·목표 참조
  for (const m of missions) {
    const w = `mission:${m.id}`;
    for (const b of m.bonusObjectives ?? []) {
      if (b.type === 'holdPoints') b.pointIds.forEach((id) => { if (!m.map.points.some((p) => p.id === id)) err(w, `보너스 '${b.id}': 지점 '${id}' 없음`); });
      if (b.type === 'noLeaks' && !m.objectives.some((o) => o.id === b.objectiveId && o.type === 'intercept')) err(w, `보너스 '${b.id}': 요격 목표 '${b.objectiveId}' 없음`);
    }
    // 레벨 1 사령관이 시작하자마자 첫 스킬을 쓸 수 있어야 한다 (스킬이 죽은 버튼이 되는 것 방지)
    for (const c of commanders) {
      const cheapest = Math.min(...c.skills.filter((sk) => sk.unlockLevel <= 1).map((sk) => sk.etherCost));
      if (Number.isFinite(cheapest) && cheapest > m.startResources.ether) {
        warn(w, `시작 에테르(${m.startResources.ether}) < ${c.name} 레벨1 스킬 비용(${cheapest})`);
      }
    }
    const pts = new Set(m.map.points.map((p) => p.id));
    const paths = new Set(m.map.paths.map((p) => p.id));
    const waves = new Set(m.waves.map((x) => x.id));
    const objs = new Set([...m.objectives, ...m.failConditions].map((o) => o.id));
    if (!m.map.points.some((p) => p.kind === 'playerBase')) err(w, 'playerBase 지점이 없음');
    if (m.mode === 'endless') {
      const E = m.endless;
      if (!E) err(w, "mode 'endless' 인데 endless 설정이 없음");
      else {
        E.spawnPointIds.forEach((id) => { if (!pts.has(id)) err(w, `무한 모드 spawn '${id}' 없음`); });
        if (!pts.has(E.targetPointId)) err(w, `무한 모드 목표 '${E.targetPointId}' 없음`);
        E.pool.forEach((p) => { if (!unitById.has(p.unitId)) err(w, `무한 모드 병종 '${p.unitId}' 없음`); });
        if (!E.pool.some((p) => p.fromWave <= 1 && p.threat <= E.budgetStart)) err(w, '1회차에 나올 수 있는 병종이 없음');
        if (E.eliteEvery > 0 && E.spawnPointIds.length < 3) warn(w, '정예 공세(두 방향)에는 출현 지점이 3곳 이상 필요');
      }
    } else if (m.objectives.length === 0) {
      err(w, '일반 미션인데 목표가 없음');
    }
    for (const p of m.map.paths) p.points.forEach((id) => { if (!pts.has(id)) err(w, `경로 ${p.id}: 지점 '${id}' 없음`); });
    for (const o of [...m.objectives, ...m.failConditions]) {
      if ('pointId' in o && o.pointId !== undefined && !pts.has(o.pointId)) err(w, `목표 ${o.id}: 지점 '${o.pointId}' 없음`);
      if (o.type === 'intercept') o.waveIds.forEach((id) => {
        if (!waves.has(id)) err(w, `목표 ${o.id}: 웨이브 '${id}' 없음`);
        else if (m.waves.find((x) => x.id === id)?.allied) err(w, `목표 ${o.id}: 편을 바꾼 웨이브 '${id}' 는 요격 대상이 될 수 없음`);
      });
      if (o.type === 'escape' && (o.need < 1 || o.timeLimit <= 0 || o.zone.radius <= 0)) err(w, `목표 ${o.id}: 철수 수·시간·반경은 0보다 커야 함`);
      if (o.type === 'chase') {
        if (!paths.has(o.pathId)) err(w, `목표 ${o.id}: 경로 '${o.pathId}' 없음`);
        if (!unitById.has(o.unitId)) err(w, `목표 ${o.id}: 표적 유닛 '${o.unitId}' 없음`);
        (o.escorts ?? []).forEach((g) => { if (!unitById.has(g.unitId)) err(w, `목표 ${o.id}: 호위 유닛 '${g.unitId}' 없음`); });
      }
      if (o.type === 'bossRush') {
        if (!o.stages.length) err(w, `목표 ${o.id}: 보스 단계가 없음`);
        if (o.targetPointId && !pts.has(o.targetPointId)) err(w, `목표 ${o.id}: 진격 지점 '${o.targetPointId}' 없음`);
        o.stages.forEach((st, i) => {
          if (!unitById.has(st.unitId)) err(w, `목표 ${o.id}: ${i + 1}단계 보스 '${st.unitId}' 없음`);
          if (typeof st.spawnAt === 'string' && !pts.has(st.spawnAt)) err(w, `목표 ${o.id}: ${i + 1}단계 출현 지점 '${st.spawnAt}' 없음`);
          (st.escorts ?? []).forEach((g) => { if (!unitById.has(g.unitId)) err(w, `목표 ${o.id}: 호위 유닛 '${g.unitId}' 없음`); });
        });
      }
    }
    // 11~12장 규칙: 새어 나오는 굶주림 · 지원군
    if (m.hungerSeep && !pts.has(m.hungerSeep.center)) err(w, `새어 나오는 굶주림: 지점 '${m.hungerSeep.center}' 없음`);
    for (const r of m.reinforcements ?? []) {
      if (!pts.has(r.spawnPointId) || !pts.has(r.targetPointId)) err(w, `지원군 ${r.id}: 지점 없음`);
      if (r.trigger.type === 'afterObjective' && !objs.has(r.trigger.objectiveId)) err(w, `지원군 ${r.id}: 트리거 목표 '${r.trigger.objectiveId}' 없음`);
      r.groups.forEach((g) => { if (!unitById.has(g.unitId)) err(w, `지원군 ${r.id}: 유닛 '${g.unitId}' 없음`); });
    }
    // 5.11 땅 밑 규칙: 땅속 길 · 무너지는 굴
    const tunnelIds = new Set((m.tunnels ?? []).map((t) => t.id));
    if (tunnelIds.size !== (m.tunnels ?? []).length) err(w, '땅속 길 id 중복');
    for (const t of m.tunnels ?? []) if (t.openAfter && !objs.has(t.openAfter)) err(w, `땅속 길 ${t.id}: 여는 목표 '${t.openAfter}' 없음`);
    (m.collapses ?? []).forEach((c, i) => {
      const cw = `무너지는 굴 ${c.id ?? i}`;
      if (typeof c.pos === 'string' && !pts.has(c.pos)) err(w, `${cw}: 지점 '${c.pos}' 없음`);
      if (c.after && !objs.has(c.after)) err(w, `${cw}: 목표 '${c.after}' 없음`);
      if (c.until && !objs.has(c.until)) err(w, `${cw}: 목표 '${c.until}' 없음`);
      if (c.at === undefined && !c.every) err(w, `${cw}: at 이나 every 가 있어야 함`);
      if (c.spawnWave && !m.waves.some((x) => x.id === c.spawnWave && x.fromCollapse)) err(w, `${cw}: 웨이브 '${c.spawnWave}' 없음 (fromCollapse 웨이브여야 함)`);
    });
    for (const wave of m.waves) {
      const ww = `${w}.wave:${wave.id}`;
      if (wave.tunnelId && !tunnelIds.has(wave.tunnelId)) err(ww, `땅속 길 '${wave.tunnelId}' 없음`);
      if (!pts.has(wave.spawnPointId)) err(ww, `spawn '${wave.spawnPointId}' 없음`);
      if (wave.pathId && !paths.has(wave.pathId)) err(ww, `path '${wave.pathId}' 없음`);
      if (wave.targetPointId && !pts.has(wave.targetPointId)) err(ww, `target '${wave.targetPointId}' 없음`);
      if (!wave.pathId && !wave.targetPointId) warn(ww, 'pathId/targetPointId 둘 다 없음 → 기지로 진격');
      if (wave.trigger.type === 'afterObjective' && !objs.has(wave.trigger.objectiveId)) err(ww, `트리거 목표 '${wave.trigger.objectiveId}' 없음`);
      wave.groups.forEach((g) => { if (!unitById.has(g.unitId)) err(ww, `유닛 '${g.unitId}' 없음`); });
    }
  }

  // 5) 업그레이드·연구
  for (const u of battleUpgrades) {
    if (u.costPerRank.length !== u.maxRank) err(`upgrade:${u.id}`, 'costPerRank 길이 ≠ maxRank');
    if (u.commanderId && !commanderById.has(u.commanderId)) err(`upgrade:${u.id}`, `사령관 '${u.commanderId}' 없음`);
    checkModifiers(u.modifiersPerRank, `upgrade:${u.id}`);
  }
  const researchIds = new Set(researchNodes.map((r) => r.id));
  for (const r of researchNodes) {
    if (r.costPerRank.length !== r.maxRank) err(`research:${r.id}`, 'costPerRank 길이 ≠ maxRank');
    r.requires?.forEach((q) => { if (!researchIds.has(q.nodeId)) err(`research:${r.id}`, `선행 연구 '${q.nodeId}' 없음`); });
    if (r.requiresMission && !missionById.has(r.requiresMission)) err(`research:${r.id}`, `열리는 작전 '${r.requiresMission}' 없음`);
  }
  if (progression.expToReachLevel.length !== progression.maxCommanderLevel + 1) {
    err('progression', `expToReachLevel 길이는 ${progression.maxCommanderLevel + 1} 이어야 함`);
  }
  for (let i = 2; i < progression.expToReachLevel.length; i++) {
    if (progression.expToReachLevel[i] <= progression.expToReachLevel[i - 1]) err('progression', `레벨 ${i} 경험치가 증가하지 않음`);
  }

  return issues;
}
