/**
 * 스탯 계산. 최종값 = (기본값 + Σadd) × Π(1 + mul)
 * 수정자 출처(패시브·연구·레벨·업그레이드·버프)와 상관없이 같은 규칙으로 합친다.
 */
import type { StatKey, StatModifier, UnitDef, UnitFilter, UnitStats, UnitState } from './types';

/** 유닛 스탯이 아닌 전역 스탯 — 유닛 계산에서 제외 */
const GLOBAL_STATS: ReadonlySet<StatKey> = new Set<StatKey>([
  'startAlloy', 'startEther', 'alloyIncome', 'etherIncome', 'skillCooldown', 'skillEtherCost', 'buildTime', 'unitCost',
  'heroRespawn', 'ultCharge', 'ultStart', 'ultBossCap', 'mechCharge', 'mechArea', 'dataReward', 'expReward',
  'baseDamageTaken', 'defenseCost', 'killHeal', 'killBounty',
]);

export function matchesFilter(def: UnitDef, f: UnitFilter | undefined): boolean {
  if (!f) return true;
  if (f.side && f.side !== def.side) return false;
  if (f.unitIds && !f.unitIds.includes(def.id)) return false;
  if (f.tagsAny && !f.tagsAny.some((t) => def.tags.includes(t))) return false;
  if (f.tagsAll && !f.tagsAll.every((t) => def.tags.includes(t))) return false;
  return true;
}

interface Acc { add: number; mul: number }

/** 유닛 하나의 최종 스탯. age = 등장 후 경과 시간(초) */
export function resolveUnitStats(
  def: UnitDef, mods: readonly StatModifier[], age: number, holding = false,
): { stats: UnitStats; siegeMul: number } {
  const acc = new Map<StatKey, Acc>();
  for (const m of mods) {
    if (GLOBAL_STATS.has(m.stat)) continue;
    if (m.durationAfterSpawn !== undefined && age >= m.durationAfterSpawn) continue;
    if (m.whenHolding && !holding) continue;
    if (!matchesFilter(def, m.filter)) continue;
    const a = acc.get(m.stat) ?? { add: 0, mul: 1 };
    if (m.op === 'add') a.add += m.value; else a.mul *= 1 + m.value;
    acc.set(m.stat, a);
  }
  const apply = (key: StatKey, base: number | undefined): number | undefined => {
    const a = acc.get(key);
    if (base === undefined && !a) return undefined;
    if (!a) return base;
    return Math.max(0, ((base ?? 0) + a.add) * a.mul);
  };
  /** 4.75 재생은 음수(체력이 닳는 열기 과급)도 그대로 둔다 */
  const applySigned = (key: StatKey, base: number | undefined): number | undefined => {
    const a = acc.get(key);
    if (base === undefined && !a) return undefined;
    if (!a) return base;
    return ((base ?? 0) + a.add) * a.mul;
  };
  const b = def.stats;
  const stats: UnitStats = {
    ...b,
    maxHp: apply('maxHp', b.maxHp)!,
    armor: apply('armor', b.armor)!,
    maxShield: apply('maxShield', b.maxShield),
    shieldRegen: apply('shieldRegen', b.shieldRegen),
    moveSpeed: apply('moveSpeed', b.moveSpeed)!,
    attackDamage: apply('attackDamage', b.attackDamage)!,
    // 공격 간격은 너무 짧아지지 않게 하한
    attackCooldown: Math.max(0.15, apply('attackCooldown', b.attackCooldown)!),
    attackRange: apply('attackRange', b.attackRange)!,
    healPerSecond: apply('healPerSecond', b.healPerSecond),
    regen: applySigned('regen', b.regen),
    phaseEvade: apply('phaseEvade', b.phaseEvade),
    scrapRefund: apply('scrapRefund', b.scrapRefund),
    chill: apply('chill', b.chill),
    shatter: apply('shatter', b.shatter),
    burn: apply('burn', b.burn),
    lifesteal: apply('lifesteal', b.lifesteal),
    chain: apply('chain', b.chain),
    burrow: apply('burrow', b.burrow),
    echoPulse: apply('echoPulse', b.echoPulse),
    revive: apply('revive', b.revive),
    grace: apply('grace', b.grace),
    halo: apply('halo', b.halo),
    rank: apply('rank', b.rank),
    inflow: apply('inflow', b.inflow),
    static: apply('static', b.static),
    dread: apply('dread', b.dread),
    stakeReach: apply('stakeReach', b.stakeReach),
    corrode: apply('corrode', b.corrode),
    drone: apply('drone', b.drone),
    nerveLink: apply('nerveLink', b.nerveLink),
    nerveReach: apply('nerveReach', b.nerveReach),
    steamRepair: apply('steamRepair', b.steamRepair),
    steamReach: apply('steamReach', b.steamReach),
    // 피해 감소가 겹쳐도 무적이 되지 않게 하한 0.25배
    damageTaken: Math.max(0.25, apply('damageTaken', 1)!),
  };
  // 5.8 성광 보호막 (천인): 최대 체력의 grace 만큼 보호막을 더 두른다
  if (stats.grace) stats.maxShield = (stats.maxShield ?? 0) + stats.maxHp * stats.grace;
  return { stats, siegeMul: apply('siegeDamage', 1)! };
}

/** 전역 스탯 값 (예: 스킬 쿨타임 배율) */
export function resolveGlobal(stat: StatKey, base: number, mods: readonly StatModifier[]): number {
  let add = 0;
  let mul = 1;
  for (const m of mods) {
    if (m.stat !== stat) continue;
    if (m.op === 'add') add += m.value; else mul *= 1 + m.value;
  }
  return Math.max(0, (base + add) * mul);
}

/** 특정 병종에 대한 전역 성격 스탯(생산 시간·비용 등): 수정자의 병종 필터를 지킨다 */
export function resolveForUnit(stat: StatKey, base: number, mods: readonly StatModifier[], def: UnitDef): number {
  return resolveGlobal(stat, base, mods.filter((m) => m.stat !== stat || matchesFilter(def, m.filter)));
}

/** 상시 수정자 + 버프로 유닛 스탯 재계산. 최대 체력이 바뀌면 체력 비율 유지 */
export function refreshUnitStats(u: UnitState, def: UnitDef, base: readonly StatModifier[], now: number): void {
  const mods = u.buffs.length ? [...base, ...u.buffs.flatMap((b) => b.modifiers)] : base;
  const { stats, siegeMul } = resolveUnitStats(def, mods, now - u.spawnedAt, u.holding);
  if (stats.maxHp !== u.stats.maxHp && u.stats.maxHp > 0) u.hp = (u.hp / u.stats.maxHp) * stats.maxHp;
  u.shield = Math.min(u.shield, stats.maxShield ?? 0);
  u.stats = stats;
  u.siegeMul = siegeMul;
}
