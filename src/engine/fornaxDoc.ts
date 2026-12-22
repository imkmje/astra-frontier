/**
 * 포르낙스 교리 (플레이어 주력만, AI 아군 포르낙스는 기본 패시브 「유산」).
 * 기본 패시브는 수정자(forgeLegacy 0.5)뿐이라 교리를 끼우면 저절로 꺼진다(벼린 병력이 쓰러져도 조각을 돌려받지 않는다).
 * 셋 다 「별의 용광로」로 무엇을 벼리는지를 바꾼다 (forge.ts 의 forgeUnit · updateForge · forgeOnLoss · shareFire 에서 부른다).
 * - fx_docSpark: 대물림 — 벼린 병력이 쓰러지면 그 단계에서 INHERIT_LOSS 를 뺀 만큼을 곁(INHERIT_R)의 내 병력 가운데
 *   가장 값진 것(단계가 그보다 낮은 것)이 이어받는다.
 * - fx_docAnvil: 마지막 불꽃 — 벼리기가 2초 걸리지 않고 곧바로 끝난다(멈추지도 무적도 아님). 벼린 병력이 쓰러지면 터져
 *   둘레(LAST_R)의 적에게 단계 × LAST_PER 피해(보스 절반)를 준다.
 * - fx_docFurnace: 두루 벼리기 — 병력 하나가 아니라 군 전체를 벼린다. 벼릴 때마다 「군 단계」가 하나 올라, 내 병력 모두(나중에 나올 병력도)
 *   단계마다 최대 체력 +ARMY_HP · 공격력 +ARMY_DMG. 값은 보통 값의 ARMY_COST 배. 대신 병력 하나를 키울 수 없어 3·6·9단계 특전이 없다.
 *   불씨 나누기는 군 단계의 절반을 나눠 준다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { PERMANENT } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, MechanicOwner, MechanicState, StatModifier, UnitState } from './types';

export const DOC_INHERIT = 'fx_docSpark';
export const DOC_LAST = 'fx_docAnvil';
export const DOC_ARMY = 'fx_docFurnace';
const GOLD = '#ffc85a';
const MOLTEN = '#ff7a2a';

export type FxDoc = 'inherit' | 'last' | 'army';
const DOC_OF: Record<string, FxDoc> = { 'fx_docSpark': 'inherit', 'fx_docAnvil': 'last', 'fx_docFurnace': 'army' };
/** 지금 끼운 포르낙스 교리 (주력이 포르낙스가 아니거나 기본 패시브면 null) */
export function fxDoctrine(s: BattleState): FxDoc | null {
  return s.loadout.mainCommanderId === 'fornax' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const fxDocOf = (s: BattleState, who: MechanicOwner | UnitState['controller']): FxDoc | null => (who === 'player' ? fxDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* 수치 */
export const INHERIT_LOSS = 1;
export const INHERIT_R = 350;
export const LAST_R = 150;
export const LAST_PER = 60;
export const ARMY_COST = 3;
export const ARMY_HP = 0.06;
export const ARMY_DMG = 0.04;
const ARMY_KEY = 'fxArmy';

const isStructure = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('structure');
const value = (u: UnitState) => { const c = unitById.get(u.defId)?.cost; return c ? c.alloy + c.ether * 2 : 0; };

/* ── 대물림 ── */
/** 쓰러진 병력의 단계를 이어받을 병력 */
export function heirOf(s: BattleState, dead: UnitState): UnitState | null {
  const tier = (dead.forgeTier ?? 0) - INHERIT_LOSS;
  if (tier < 1) return null;
  let best: UnitState | null = null;
  for (const u of s.units) {
    if (u === dead || u.controller !== dead.controller || u.hp <= 0 || isStructure(u) || u.echo) continue;
    if ((u.forgeTier ?? 0) >= tier || dist2(u.pos, dead.pos) > INHERIT_R * INHERIT_R) continue;
    if (!best || value(u) > value(best) || (value(u) === value(best) && u.uid < best.uid)) best = u;
  }
  return best;
}

function inherit(s: BattleState, dead: UnitState): void {
  const heir = heirOf(s, dead);
  if (!heir) return;
  const tier = (dead.forgeTier ?? 0) - INHERIT_LOSS;
  heir.forgeTier = tier;
  heir.forgeSpent = Math.max(heir.forgeSpent ?? 0, dead.forgeSpent ?? 0);
  const st = s.mechanic;
  st.forgeMaxTier = Math.max(st.forgeMaxTier ?? 0, tier);
  pushFx(s, { x: heir.pos.x, y: heir.pos.y, at: s.time, kind: 'core', r: heir.radius * 4, n: tier, uid: heir.uid });
  emit(s, 'spark', dead.pos, GOLD, { count: 12, speed: 120, life: 0.6, size: 2.6, dir: Math.atan2(heir.pos.y - dead.pos.y, heir.pos.x - dead.pos.x), spread: 0.3 });
  emit(s, 'ring', heir.pos, GOLD, { life: 0.7, size: heir.radius * 6 });
  sound(s, 'skill', heir.pos);
  tally(s, 'inherit');
}

/* ── 마지막 불꽃 ── */
function lastFlame(s: BattleState, ctx: BattleCtx, dead: UnitState): void {
  const tier = dead.forgeTier ?? 0;
  if (tier < 1) return;
  const dmg = tier * LAST_PER;
  for (const e of [...s.units]) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || dist2(e.pos, dead.pos) > (LAST_R + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, dmg * (unitById.get(e.defId)?.tags.includes('boss') ? 0.5 : 1), null, 99);
  }
  pushFx(s, { x: dead.pos.x, y: dead.pos.y, at: s.time, kind: 'hammer', r: LAST_R });
  emit(s, 'flash', dead.pos, '#fff2d0', { life: 0.3, size: LAST_R * 1.2 });
  emit(s, 'spark', dead.pos, MOLTEN, { count: 24, speed: 220, life: 0.7, size: 3 });
  s.shake = Math.min(1, s.shake + 0.15);
  sound(s, 'boomSmall', dead.pos);
  tally(s, 'lastFlame');
}

/** 벼린 병력이 쓰러졌을 때 (forge.forgeOnLoss) */
export function fxDocLoss(s: BattleState, ctx: BattleCtx | null, dead: UnitState): void {
  const d = fxDocOf(s, dead.controller);
  if (d === 'inherit') inherit(s, dead);
  else if (d === 'last' && ctx) lastFlame(s, ctx, dead);
}

/* ── 두루 벼리기 ── */
export const armyTier = (st: MechanicState): number => st.forgeArmy ?? 0;

export function armyMods(n: number): StatModifier[] {
  return n > 0 ? [{ stat: 'maxHp', op: 'mul', value: ARMY_HP * n }, { stat: 'attackDamage', op: 'mul', value: ARMY_DMG * n }] : [];
}

/** 군 단계를 하나 올린다 (값은 forge.forgeUnit 에서 치른다) */
export function raiseArmy(s: BattleState, st: MechanicState, who: MechanicOwner, at: UnitState): void {
  st.forgeArmy = armyTier(st) + 1;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    emit(s, 'ember', u.pos, GOLD, { count: 3, speed: 50, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 0.6 });
  }
  pushFx(s, { x: at.pos.x, y: at.pos.y, at: s.time, kind: 'share', r: 260, n: st.forgeArmy, uid: at.uid });
  emit(s, 'ring', at.pos, GOLD, { life: 0.8, size: 520 });
  sound(s, 'skill', at.pos);
  tally(s, 'army');
}

/** 매 틱 (forge.updateForge): 군 단계가 걸리지 않은 병력에 건다 */
export function applyArmy(s: BattleState, st: MechanicState, u: UnitState): void {
  const n = armyTier(st);
  if ((u.forgeArmyEff ?? 0) === n || isStructure(u)) return;
  u.forgeArmyEff = n;
  u.buffs = u.buffs.filter((b) => b.key !== ARMY_KEY);
  if (n > 0) u.buffs.push({ key: ARMY_KEY, until: PERMANENT, modifiers: armyMods(n) });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

type ForgeFxItem = NonNullable<BattleState['forgeFx']>[number];
function pushFx(s: BattleState, f: ForgeFxItem): void {
  const list = (s.forgeFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}
