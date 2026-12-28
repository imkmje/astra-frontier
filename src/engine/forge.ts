/**
 * 5.33 포르낙스 (항성 · 별의 대장장이).
 * - 고유 장치 「별의 용광로」(forge): 내 병력 곁(shardRange)에서 쓰러진 적이 별 조각을 떨군다 (보통 1 · 정예 3 · 보스 10).
 *   버튼을 누르고 내 병력 하나를 누르면, 그 병력이 그 자리에서 forgeTime 초 동안 벼려진다(그동안 맞지 않고 움직이지 않는다).
 *   다 벼려지면 벼림 단계가 하나 오른다. n 단계로 올리는 값은 costPer × n 조각. 단계에는 상한이 없다.
 *   단계마다 최대 체력 +hp, 공격력 +damage (처음 값에 더하기). 겉모습은 forgeStage 세 단계(그림).
 *   3단계 「항성 갑주」 받는 피해 -armor · 6단계 「플레어」 공격마다 맞은 곳 둘레에 불꽃 · 9단계 「태양핵」 쓰러지면 한 번 다시 일어선다.
 *   버튼을 길게 누르면 알아서 고른다: 살아 있는 병력 가운데 단계가 가장 높은 것, 없으면 가장 비싼 것.
 * - 패시브 「유산」: 벼린 병력이 쓰러지면 그 병력에 쓴 조각의 절반을 돌려받는다.
 * - 병력: 견습 단조병 · 불씨 사수 · 모루 수호자(곁의 아군이 받는 피해 일부를 대신 받는다).
 * - 스킬: 담금질(구역 안 내 병력 받는 피해 -, 끝날 때 불길) · 별똥 망치(쓰러뜨린 적은 조각 곱절) · 불씨 나누기(벼린 병력의 절반 단계를 곁에 나눠 줌).
 * - 궁극기 「초신성 단조」: 20초 동안 내 병력 모두 +3단계. 끝날 때 가장 높은 단계의 병력이 터진다(단계 × 60, 터진 병력은 산다).
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { PERMANENT, mechanicOf, mstate } from './mechanics';
import { refreshUnitStats, resolveGlobal } from './stats';
import { ARMY_COST, applyArmy, armyTier, fxDocLoss, fxDocOf, raiseArmy } from './fornaxDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type ForgeMech = Extract<CommanderMechanic, { type: 'forge' }>;
type SupernovaRun = Extract<UltRun, { kind: 'supernova' }>;

/** 항성 금빛 · 쇳물 주황 · 흰 불꽃 */
export const FORGE_GOLD = '#ffc85a';
export const FORGE_MOLTEN = '#ff7a2a';
export const FORGE_WHITE = '#fff2d0';
/** 벼림 겉모습 단계 (그림 전용): 0 없음 · 1 (1~3단계) 어깨 금빛 띠 · 2 (4~6) 쇳물 빛·불티 · 3 (7~) 달궈진 몸·무기 불꽃·몸집 +10% */
export type ForgeStage = 0 | 1 | 2 | 3;
export const forgeStage = (n: number | undefined): ForgeStage => (!n || n < 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3);
/** 겉모습 단계별 몸집 배율 (그림 전용) */
export const FORGE_STAGE_SCALE: readonly number[] = [1, 1, 1, 1.1];
/** 버튼을 누른 곳에서 병력을 고르는 거리 */
export const FORGE_PICK = 70;
const BUFF_KEY = 'fxForge';
const FX_LIFE = 2.6;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');

export function forgeMech(s: BattleState, who: MechanicOwner): ForgeMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'forge' ? m : null;
}

function pushFx(s: BattleState, f: NonNullable<BattleState['forgeFx']>[number]): void {
  const list = (s.forgeFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/** 모은 별 조각 (소수는 버리고 보인다) */
export const shardsOf = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).forgeShards ?? 0;

/** n 단계로 올리는 값 (costPer × n, 항성로 교리만큼 싸게) */
export function tierCost(s: BattleState, who: MechanicOwner, m: ForgeMech, nextTier: number): number {
  return Math.max(1, Math.round(m.costPer * nextTier * resolveGlobal('forgeCost', 1, s.modifiers[who] ?? [])));
}

/** 이 병력을 한 단계 더 벼리는 값 (포르낙스 「두루 벼리기」 교리: 군 단계를 하나 더 올리는 값) */
export const forgeCostOf = (s: BattleState, who: MechanicOwner, m: ForgeMech, u: UnitState): number =>
  fxDocOf(s, who) === 'army' ? tierCost(s, who, m, armyTier(mstate(s, who)) + 1) * ARMY_COST : tierCost(s, who, m, (u.forgeTier ?? 0) + 1);

/** 벼리는 중인가 */
export const forging = (s: BattleState, u: UnitState): boolean => u.forgeUntil !== undefined && s.time < u.forgeUntil;

/** 벼릴 수 있는 병력 (내 병력, 시설·벼리는 중 제외) */
export function forgeable(s: BattleState, u: UnitState, who: MechanicOwner): boolean {
  return u.controller === who && u.hp > 0 && !isStructure(u) && !forging(s, u) && !u.riftHeld;
}

/** 병력 값어치 (자재 + 에테르 두 배): 자동 고르기에서 '가장 비싼' 병력 */
export function unitValue(u: UnitState): number {
  const c = unitById.get(u.defId)?.cost;
  return c ? c.alloy + c.ether * 2 : 0;
}

/**
 * 자동 고르기 (순수 함수): 단계가 가장 높은 병력(1단계 이상), 없으면 preferAnvil 이면 모루 수호자 가운데 값진 것, 그다음 가장 비싼 병력.
 * 같으면 최대 체력이 큰 것, 그다음 uid 가 작은 것.
 */
export function autoForgeChoice<T extends { uid: number; tier: number; value: number; maxHp: number; anvil?: boolean }>(cands: readonly T[], preferAnvil = false): T | null {
  if (!cands.length) return null;
  const better = (a: T, b: T, key: (x: T) => number) => (key(b) > key(a) || (key(b) === key(a) && (b.maxHp > a.maxHp || (b.maxHp === a.maxHp && b.uid < a.uid))) ? b : a);
  const forged = cands.filter((c) => c.tier > 0);
  if (forged.length) return forged.reduce((a, b) => better(a, b, (x) => x.tier));
  if (preferAnvil) {
    const an = cands.filter((c) => c.anvil);
    if (an.length) return an.reduce((a, b) => better(a, b, (x) => x.value));
  }
  return cands.reduce((a, b) => better(a, b, (x) => x.value));
}

/** 지금 자동으로 고를 병력 (길게 누르기 · 봇) */
export function autoForgeTarget(s: BattleState, who: MechanicOwner = 'player', preferAnvil = false): UnitState | null {
  const units = s.units.filter((u) => forgeable(s, u, who));
  const pick = autoForgeChoice(units.map((u) => ({ uid: u.uid, tier: u.forgeTier ?? 0, value: unitValue(u), maxHp: unitById.get(u.defId)?.stats.maxHp ?? 0, anvil: !!unitById.get(u.defId)?.anvilGuard })), preferAnvil);
  return pick ? units.find((u) => u.uid === pick.uid) ?? null : null;
}

/** 누른 곳 곁의 벼릴 수 있는 내 병력 (가장 가까운 것) */
export function forgeTargetAt(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    if (!forgeable(s, u, who)) continue;
    const d = dist2(u.pos, pos);
    if (d > (FORGE_PICK + u.radius) ** 2 || d >= bd) continue;
    bd = d; best = u;
  }
  return best;
}

export type ForgeFail = 'none' | 'target' | 'shards';

/** 이 병력을 벼린다 (조각을 치르고 forgeTime 초 동안 그 자리에서). */
export function forgeUnit(s: BattleState, u: UnitState, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: ForgeFail } {
  const m = forgeMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (!forgeable(s, u, who)) return { ok: false, reason: 'target' };
  const st = mstate(s, who);
  const cost = forgeCostOf(s, who, m, u);
  if ((st.forgeShards ?? 0) + 1e-9 < cost) return { ok: false, reason: 'shards' };
  st.forgeShards = Math.max(0, (st.forgeShards ?? 0) - cost);
  st.forgeCount = (st.forgeCount ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  const doc = fxDocOf(s, who);
  if (doc === 'army') { raiseArmy(s, st, who, u); return { ok: true }; } // 「두루 벼리기」: 군 전체가 한 단계
  u.forgeSpent = (u.forgeSpent ?? 0) + cost;
  u.forgeUntil = s.time + (doc === 'last' ? 0 : m.forgeTime); // 「마지막 불꽃」: 멈추지 않고 곧바로 (무적도 없음)
  if (doc !== 'last') u.invulnUntil = Math.max(u.invulnUntil ?? 0, u.forgeUntil);
  u.vel.x = 0; u.vel.y = 0;
  u.pendingCleave = undefined;
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'forge', r: u.radius * 3, n: (u.forgeTier ?? 0) + 1, uid: u.uid });
  emit(s, 'ring', u.pos, FORGE_GOLD, { life: 0.6, size: u.radius * 5 });
  emit(s, 'spark', u.pos, FORGE_MOLTEN, { count: 12, speed: 110, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 1.2 });
  sound(s, 'skill', u.pos);
  return { ok: true };
}

/** 누른 곳 곁의 병력을 벼린다 (mechanics.useMechanicAt) */
export function forgeAt(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; uid: number } | { ok: false; reason: ForgeFail } {
  if (!forgeMech(s, who)) return { ok: false, reason: 'none' };
  const u = forgeTargetAt(s, pos, who);
  if (!u) return { ok: false, reason: 'target' };
  const r = forgeUnit(s, u, who);
  return r.ok ? { ok: true, uid: u.uid } : r;
}

/** 길게 누르기: 알아서 고른 병력을 벼린다 */
export function autoForge(s: BattleState, who: MechanicOwner = 'player', preferAnvil = false): { ok: true; uid: number } | { ok: false; reason: ForgeFail } {
  if (!forgeMech(s, who)) return { ok: false, reason: 'none' };
  const u = autoForgeTarget(s, who, preferAnvil);
  if (!u) return { ok: false, reason: 'target' };
  const r = forgeUnit(s, u, who);
  return r.ok ? { ok: true, uid: u.uid } : r;
}

/* ───────────── 단계 → 강화 ───────────── */

/** 지금 걸리는 단계: 제 단계 + 불씨 나누기 + 초신성 단조 */
export function effectiveTier(s: BattleState, u: UnitState, ultTiers = ultBonus(s, u.controller)): number {
  let t = u.forgeTier ?? 0;
  if (u.forgeShare && s.time < u.forgeShare.until) t += u.forgeShare.tiers;
  return t + ultTiers;
}

function ultBonus(s: BattleState, who: UnitState['controller']): number {
  if (who !== 'player' && who !== 'allyAI') return 0;
  const r = supernovaOf(s, who);
  return r ? r.tiers : 0;
}

/** 단계 n 의 강화 수정자 (단계마다 처음 값에 더한다) */
export function tierMods(m: ForgeMech, n: number): StatModifier[] {
  if (n <= 0) return [];
  const out: StatModifier[] = [
    { stat: 'maxHp', op: 'mul', value: m.perTier.hp * n },
    { stat: 'attackDamage', op: 'mul', value: m.perTier.damage * n },
  ];
  if (n >= m.armorTier) out.push({ stat: 'damageTaken', op: 'mul', value: -m.armor });
  return out;
}

function applyTier(s: BattleState, m: ForgeMech, u: UnitState, n: number): void {
  u.forgeEff = n;
  u.buffs = u.buffs.filter((b) => b.key !== BUFF_KEY);
  if (n > 0) u.buffs.push({ key: BUFF_KEY, until: PERMANENT, modifiers: tierMods(m, n) });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

/** 그림용 몸집 배율 (7단계부터 +10%) */
export const forgeScale = (u: Pick<UnitState, 'forgeEff'>): number => FORGE_STAGE_SCALE[forgeStage(u.forgeEff)];

/* ───────────── 매 틱 ───────────── */

/** 매 틱 (mechanics.updateMechanicsTick): 다 벼려진 병력의 단계를 올리고, 걸리는 단계가 바뀐 병력의 강화를 다시 건다 */
export function updateForge(s: BattleState, _ctx: BattleCtx, m: ForgeMech, who: MechanicOwner): void {
  s.forgeOn = true;
  s.anvilOn = true;
  const st = mstate(s, who);
  const ub = ultBonus(s, who);
  const army = fxDocOf(s, who) === 'army';
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    if (army) applyArmy(s, st, u); // 포르낙스 「두루 벼리기」 교리
    if (u.forgeUntil !== undefined && s.time >= u.forgeUntil) {
      u.forgeUntil = undefined;
      u.forgeTier = (u.forgeTier ?? 0) + 1;
      st.forgeMaxTier = Math.max(st.forgeMaxTier ?? 0, u.forgeTier);
      pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'core', r: u.radius * 4, n: u.forgeTier, uid: u.uid });
      emit(s, 'flash', u.pos, FORGE_WHITE, { life: 0.3, size: u.radius * 5 });
      emit(s, 'spark', u.pos, FORGE_GOLD, { count: 16, speed: 150, life: 0.7, size: 2.6 });
      sound(s, 'boomSmall', u.pos);
    }
    if (u.forgeShare && s.time >= u.forgeShare.until) u.forgeShare = undefined;
    const n = effectiveTier(s, u, ub);
    if ((u.forgeEff ?? 0) !== n) applyTier(s, m, u, n);
  }
  if (s.forgeFx?.length && s.time - s.forgeFx[0].at > FX_LIFE) s.forgeFx = s.forgeFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 별 조각 (combat.onUnitKilled) ───────────── */

/** 쓰러진 적 하나가 떨구는 조각 (보통·정예·보스) */
export function shardWorth(m: ForgeMech, dead: UnitState): number {
  if (isBoss(dead)) return m.shards.boss;
  if (dead.elite) return m.shards.elite;
  return m.shards.normal;
}

/** 적이 쓰러졌다: 그 곁(shardRange)에 내 병력이 있는 쪽이 조각을 얻는다 (별똥 망치에 쓰러지면 곱절) */
export function forgeOnKill(s: BattleState, dead: UnitState): void {
  if (dead.side !== 'enemy' || isStructure(dead)) return;
  for (const who of ['player', 'allyAI'] as const) {
    const m = forgeMech(s, who);
    if (!m) continue;
    const R2 = m.shardRange * m.shardRange;
    if (!s.units.some((u) => u.controller === who && u.hp > 0 && dist2(u.pos, dead.pos) <= R2)) continue;
    const n = shardWorth(m, dead) * (s.forgeDouble ? 2 : 1) * resolveGlobal('forgeGain', 1, s.modifiers[who] ?? []);
    const st = mstate(s, who);
    st.forgeShards = (st.forgeShards ?? 0) + n;
    if (who === 'player' || n >= 3) pushFx(s, { x: dead.pos.x, y: dead.pos.y, at: s.time, kind: 'shard', r: 20, n });
  }
}

/** 벼린 병력이 쓰러졌다: 유산만큼 조각을 돌려받는다 */
export function forgeOnLoss(s: BattleState, u: UnitState, ctx: BattleCtx | null = null): void {
  const who = u.controller;
  if ((who !== 'player' && who !== 'allyAI') || !u.forgeSpent) return;
  if (!forgeMech(s, who)) return;
  fxDocLoss(s, ctx, u); // 포르낙스 교리: 대물림 · 마지막 불꽃
  const k = resolveGlobal('forgeLegacy', 0, s.modifiers[who] ?? []);
  if (k <= 0) return;
  const st = mstate(s, who);
  st.forgeShards = (st.forgeShards ?? 0) + u.forgeSpent * k;
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'shard', r: 30, n: u.forgeSpent * k });
}

/* ───────────── 피해 (combat.damageUnit) ───────────── */

/** 6단계 플레어: 이 틱에 불꽃을 내는 병력 uid (틱마다 한 번 셈) */
let flareCache: { s: BattleState | null; t: number; set: Map<number, ForgeMech> } = { s: null, t: -1, set: new Map() };
function flarers(s: BattleState): Map<number, ForgeMech> {
  if (flareCache.s === s && flareCache.t === s.time) return flareCache.set;
  const set = new Map<number, ForgeMech>();
  const mp = forgeMech(s, 'player'), ma = forgeMech(s, 'allyAI');
  for (const u of s.units) {
    if (u.hp <= 0 || !u.forgeEff) continue;
    const m = u.controller === 'player' ? mp : u.controller === 'allyAI' ? ma : null;
    if (m && u.forgeEff >= m.flareTier) set.set(u.uid, m);
  }
  flareCache = { s, t: s.time, set };
  return set;
}

/** 맞힌 쪽이 6단계 이상이면 맞은 곳 둘레의 다른 적에게 불꽃 (그 피해의 flareMul) */
export function forgeFlare(s: BattleState, ctx: BattleCtx, u: UnitState, raw: number, attackerUid: number): void {
  const fl = flarers(s);
  if (!fl.size) return;
  const m = fl.get(attackerUid);
  if (!m) return;
  const dmg = raw * m.flareMul;
  if (dmg <= 0) return;
  const R = m.flareRadius;
  for (const e of s.units) {
    if (e === u || e.side !== u.side || e.hp <= 0 || e.riftHeld) continue;
    if (dist2(e.pos, u.pos) > (R + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, dmg, null);
  }
  const last = s.forgeFx?.[s.forgeFx.length - 1];
  if (!last || last.kind !== 'flare' || s.time - last.at > 0.08) pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'flare', r: R });
}

/** 9단계 태양핵: 쓰러질 피해를 받으면 한 번 최대 체력의 coreRevive 로 다시 일어선다 (제 단계만, 초신성 단조로 오른 단계는 치지 않는다) */
export function forgeCore(s: BattleState, u: UnitState): boolean {
  if (u.forgeRevived || !u.forgeTier) return false;
  const who = u.controller;
  if (who !== 'player' && who !== 'allyAI') return false;
  const m = forgeMech(s, who);
  if (!m || u.forgeTier < m.coreTier) return false;
  u.forgeRevived = true;
  u.hp = Math.max(1, u.stats.maxHp * m.coreRevive);
  u.invulnUntil = s.time + 1;
  u.hitFlash = 0.12;
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'core', r: u.radius * 6, n: u.forgeTier, uid: u.uid });
  emit(s, 'flash', u.pos, FORGE_WHITE, { life: 0.35, size: u.radius * 6 });
  emit(s, 'ring', u.pos, FORGE_GOLD, { life: 0.9, size: u.radius * 8 });
  sound(s, 'duel', u.pos);
  return true;
}

let anvilFxAt = -9;
/** 모루 수호자: 살아 있는 것 (틱마다 한 번 셈) */
let anvilCache: { s: BattleState | null; t: number; list: UnitState[] } = { s: null, t: -1, list: [] };
function anvils(s: BattleState): UnitState[] {
  if (anvilCache.s === s && anvilCache.t === s.time) return anvilCache.list;
  const list = s.units.filter((u) => u.hp > 0 && !!unitById.get(u.defId)?.anvilGuard);
  anvilCache = { s, t: s.time, list };
  return list;
}

/** 모루 수호자: 자신은 덜 맞고, 곁의 같은 편 병력이 받는 피해 일부를 대신 받는다. 돌려주는 값 = 이 병력이 실제로 받을 피해 */
export function anvilGuard(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): number {
  if (dmg <= 0) return dmg;
  const own = unitById.get(u.defId)?.anvilGuard;
  if (own) return dmg * (1 - own.reduce);
  const list = anvils(s);
  if (!list.length || isStructure(u)) return dmg;
  let best: UnitState | null = null, bd = Infinity;
  for (const a of list) {
    if (a.hp <= 0 || a.controller !== u.controller || forging(s, a)) continue;
    const g = unitById.get(a.defId)!.anvilGuard!;
    const d = dist2(a.pos, u.pos);
    if (d > (g.radius + u.radius) ** 2 || d >= bd) continue;
    bd = d; best = a;
  }
  if (!best) return dmg;
  const g = unitById.get(best.defId)!.anvilGuard!;
  const who = u.controller === 'allyAI' ? 'allyAI' : 'player';
  const share = Math.min(0.8, g.share + resolveGlobal('anvilShare', 0, s.modifiers[who] ?? []));
  const take = dmg * share;
  damageUnit(s, ctx, best, take, null, 1e9);
  if (Math.abs(s.time - anvilFxAt) > 0.2) { anvilFxAt = s.time; emit(s, 'ember', { x: (u.pos.x + best.pos.x) / 2, y: (u.pos.y + best.pos.y) / 2 }, FORGE_GOLD, { life: 0.3, size: 2.4 }); }
  return dmg - take;
}

/* ───────────── 스킬 (effects.run) ───────────── */

/** 담금질 한 틱: 구역 안 내 병력은 받는 피해 -reduce. 끝나면 안의 적에게 불길 */
export function quenchTick(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'quench' }>): void {
  const R = e.radius;
  for (const u of s.units) {
    if (u.side !== fx.side || u.hp <= 0 || isStructure(u) || dist2(u.pos, fx.pos) > (R + u.radius) ** 2) continue;
    const have = u.buffs.find((b) => b.key === 'fxQuench');
    if (have) { have.until = Math.max(have.until, s.time + 0.35); continue; }
    u.buffs.push({ key: 'fxQuench', until: s.time + 0.35, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -e.reduce }] });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  if (fx.elapsed >= e.duration) {
    damageArea(s, ctx, fx.side, fx.pos, R, e.damage * fx.scale, 1, null, 0, fx.ult ? 0.5 : 1);
    pushFx(s, { x: fx.pos.x, y: fx.pos.y, at: s.time, kind: 'quench', r: R });
    emit(s, 'ring', fx.pos, FORGE_MOLTEN, { life: 0.6, size: R * 2 });
    sound(s, 'boomSmall', fx.pos);
    fx.done = true;
  }
}

/** 별똥 망치: delay 초 뒤 떨어진다. 이것으로 쓰러진 적은 조각 곱절 */
export function hammerTick(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'starHammer' }>): void {
  if (fx.elapsed < e.delay) return;
  s.forgeDouble = true;
  try { damageArea(s, ctx, fx.side, fx.pos, e.radius, e.damage * fx.scale, 1); } finally { s.forgeDouble = false; }
  pushFx(s, { x: fx.pos.x, y: fx.pos.y, at: s.time, kind: 'hammer', r: e.radius });
  emit(s, 'flash', fx.pos, FORGE_WHITE, { life: 0.25, size: e.radius * 1.4 });
  emit(s, 'spark', fx.pos, FORGE_MOLTEN, { count: 18, speed: 180, life: 0.6, size: 2.6 });
  s.shake = Math.min(1, s.shake + 0.08);
  sound(s, 'boomSmall', fx.pos);
  fx.done = true;
}

/** 불씨 나누기의 근원: 누른 곳 곁(pick)의 벼린 병력 가운데 단계가 가장 높은 것 */
export function shareSource(s: BattleState, who: MechanicOwner, pos: Vec2, pick: number): UnitState | null {
  let best: UnitState | null = null;
  const army = fxDocOf(s, who) === 'army' && armyTier(mstate(s, who)) >= 2; // 「두루 벼리기」: 군 단계를 나눠 준다 (아무 병력이나 근원)
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || ((u.forgeTier ?? 0) < 1 && !(army && !isStructure(u)))) continue;
    if (dist2(u.pos, pos) > (pick + u.radius) ** 2) continue;
    if (!best || (u.forgeTier ?? 0) > (best.forgeTier ?? 0) || ((u.forgeTier ?? 0) === (best.forgeTier ?? 0) && dist2(u.pos, pos) < dist2(best.pos, pos))) best = u;
  }
  return best;
}

/** 이 병력이 근원이면 나눠 줄 단계: 「두루 벼리기」면 군 단계, 아니면 그 병력의 단계 */
export const shareTier = (s: BattleState, who: MechanicOwner, u: UnitState | null): number =>
  !u ? 0 : fxDocOf(s, who) === 'army' ? armyTier(mstate(s, who)) : u.forgeTier ?? 0;

/** 불씨 나누기: 근원 곁(radius)의 내 병력 모두 duration 초 동안 근원 단계의 절반(내림)만큼 더 */
export function shareFire(s: BattleState, who: MechanicOwner, pos: Vec2, e: Extract<Effect, { kind: 'forgeShare' }>, scale = 1): number {
  const src = shareSource(s, who, pos, e.pick);
  if (!src) return 0;
  const tiers = Math.floor(shareTier(s, who, src) / 2);
  if (tiers < 1) return 0;
  const until = s.time + e.duration * scale;
  let n = 0;
  for (const u of s.units) {
    if (u === src || u.controller !== who || u.hp <= 0 || isStructure(u) || dist2(u.pos, src.pos) > (e.radius + u.radius) ** 2) continue;
    const cur = u.forgeShare && s.time < u.forgeShare.until ? u.forgeShare : null;
    u.forgeShare = { tiers: Math.max(cur?.tiers ?? 0, tiers), until: Math.max(cur?.until ?? 0, until) };
    n++;
  }
  pushFx(s, { x: src.pos.x, y: src.pos.y, at: s.time, kind: 'share', r: e.radius, n: tiers, uid: src.uid });
  emit(s, 'ring', src.pos, FORGE_GOLD, { life: 0.7, size: e.radius * 2 });
  sound(s, 'skill', src.pos);
  return n;
}

/* ───────────── 궁극기 초신성 단조 ───────────── */

export const supernovaOf = (s: BattleState, who: MechanicOwner): SupernovaRun | undefined =>
  s.ultRuns?.find((r): r is SupernovaRun => r.kind === 'supernova' && r.who === who && s.time < r.until);

export function startSupernova(s: BattleState, sp: Extract<UltSpecial, { kind: 'supernova' }>, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'supernova', who, start: s.time, until: s.time + sp.duration, tiers: sp.tiers, radius: sp.radius, perTier: sp.perTier, bossMul: sp.bossMul });
  // 장치가 없으면(다른 사령관의 장치) 강화는 여기서 직접 건다
  if (!forgeMech(s, who)) refreshTemp(s, who, sp.tiers);
  s.flash = Math.max(s.flash, 0.35);
  sound(s, 'skill');
}

/** 장치 없이 초신성 단조 단계만 걸기 (드문 경우: 장치가 없는 쪽이 이 궁극기를 쓸 때) */
function refreshTemp(s: BattleState, who: MechanicOwner, tiers: number): void {
  const m = FALLBACK;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    const n = (u.forgeTier ?? 0) + tiers;
    if ((u.forgeEff ?? 0) !== n) applyTier(s, m, u, n);
  }
}
const FALLBACK: ForgeMech = {
  type: 'forge', name: '', description: '', shardRange: 500, shards: { normal: 1, elite: 3, boss: 10 }, costPer: 10, forgeTime: 2,
  perTier: { hp: 0.4, damage: 0.25 }, armorTier: 3, armor: 0.15, flareTier: 6, flareRadius: 60, flareMul: 0.2, coreTier: 9, coreRevive: 0.5,
};

/** 한 틱 (ultRun.step, 궁극기 맥락 안). 끝나는 순간 가장 높은 단계의 병력이 터진다. 계속 돌면 true */
export function stepSupernova(s: BattleState, ctx: BattleCtx, r: SupernovaRun): boolean {
  if (s.time < r.until) return true;
  if (!r.burst) {
    // 가장 높은 단계(지금 걸린 단계 = 제 단계 + 3)의 병력. 같으면 최대 체력이 큰 것
    let best: UnitState | null = null, bt = -1;
    for (const u of s.units) {
      if (u.controller !== r.who || u.hp <= 0 || isStructure(u)) continue;
      const t = (u.forgeTier ?? 0) + r.tiers + (u.forgeShare && s.time < u.forgeShare.until ? u.forgeShare.tiers : 0);
      if (t > bt || (t === bt && best && u.stats.maxHp > best.stats.maxHp)) { bt = t; best = u; }
    }
    if (best) {
      const dmg = bt * r.perTier;
      for (const e of [...s.units]) {
        if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || dist2(e.pos, best.pos) > (r.radius + e.radius) ** 2) continue;
        damageUnit(s, ctx, e, dmg * (isBoss(e) ? r.bossMul : 1), null, 999);
      }
      r.burst = { x: best.pos.x, y: best.pos.y, tier: bt, at: s.time, uid: best.uid };
      emit(s, 'flash', best.pos, FORGE_WHITE, { life: 0.5, size: r.radius * 1.2 });
      emit(s, 'ring', best.pos, FORGE_GOLD, { life: 0.9, size: r.radius * 2 });
      emit(s, 'spark', best.pos, FORGE_MOLTEN, { count: 40, speed: 260, life: 0.9, size: 3 });
      s.shake = Math.min(1, s.shake + 0.4);
      s.flash = Math.max(s.flash, 0.5);
      sound(s, 'boomBig', best.pos);
    } else r.burst = { x: 0, y: 0, tier: 0, at: s.time, uid: -1 };
    if (!forgeMech(s, r.who)) refreshTemp(s, r.who, 0);
  }
  // 터진 그림이 끝날 때까지 남겨 둔다
  return s.time < r.until + 2;
}
