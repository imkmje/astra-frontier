/**
 * 5.107 하겐 (강철 · 이름을 외우는 교관).
 * - 고유 장치 「훈장 수여」(medals): recharge 초마다 훈장 하나, maxCharges 개까지.
 *    · 내 병사를 누르면 한 계급 오른다 (상병 → 하사 → 상사). 오르는 순간 체력을 되찾고 이름과 계급장이 붙는다
 *    · 계급마다 공격력·최대 체력이 오르고 덜 다친다. 상사는 둘레의 전우를 빠르게 한다
 * - 패시브 「끝까지 부르는 이름」: 계급 있는 병사가 쓰러지면 둘레의 전우가 분발하고 훈장이 조금 찬다.
 * - 교리 (패시브 대신): 전우조 · 야전 진급 · 마지막 점호.
 * - 스킬: 구령 · 집중 사격 · 응급 처치. 궁극기 「전원 차렷」.
 * 계급은 병사에게 붙는 상태(UnitState.rank)다. 무작위를 쓰지 않는다 (이름은 차례대로).
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff, addTakenBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type MedalMech = Extract<CommanderMechanic, { type: 'medals' }>;
export const RANKS = ['', '상병', '하사', '상사'] as const;
/** 진급할 때 차례로 붙는 이름 */
export const NAMES = ['도윤', '서진', '하람', '이든', '유나', '태오', '소율', '재하', '라온', '은호', '다온', '시우', '아린', '건우', '해솔', '지안', '무진', '새벽', '한결', '예준', '초아', '강산', '보람', '윤슬'];
/** 끝까지 부르는 이름 */
export const NAME = { radius: 220, sec: 6, attack: 0.2, charge: 0.35 };
/** 전우조 */
export const PAIR = { radius: 170, max: 2 };
/** 야전 진급 */
export const FIELD = { kills: 6, max: 2 };
/** 마지막 점호 · 궁극기: 한 번 버틴다 */
export const STAND = { hp: 0.3, sec: 1.5 };
/** 집중 사격: 세는 계급의 합 */
export const VOLLEY_MAX = 12;
const FX_LIFE = 3, FOREVER = 1e9;

export type HgDoc = 'pair' | 'field' | 'roll';
const DOC_OF: Record<string, HgDoc> = { hg_docPair: 'pair', hg_docField: 'field', hg_docRoll: 'roll' };
export const hgDocOf = (s: BattleState, who: MechanicOwner): HgDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'hagen' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function medalMech(s: BattleState, who: MechanicOwner): MedalMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'medals' ? m : null;
}
export const medalCount = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).medals ?? 0;
export const rankOf = (u: UnitState): number => u.rank?.lv ?? 0;

const isStructure = (u: UnitState): boolean => unitById.get(u.defId)?.tags.includes('structure') ?? false;
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.side === 'player' && u.hp > 0 && !isStructure(u) && !unitById.get(u.defId)?.tags.includes('hero'));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const ownerOf = (s: BattleState, u: UnitState): MechanicOwner | null =>
  (u.controller === 'player' || u.controller === 'allyAI') && medalMech(s, u.controller) ? u.controller : null;
const heal = (u: UnitState, n: number): void => { u.hp = Math.min(u.stats.maxHp, u.hp + n); };
function pushFx(s: BattleState, f: NonNullable<BattleState['rankFx']>[number]): void {
  const list = (s.rankFx ??= []);
  list.push(f);
  if (list.length > 48) list.shift();
}

/* ───────────── 진급 ───────────── */

/** 계급에 따른 능력치 (버프 한 벌을 갈아 끼운다) */
export const rankMods = (m: MedalMech, lv: number): StatModifier[] => [
  { stat: 'attackDamage', op: 'mul', value: m.attack * lv }, { stat: 'maxHp', op: 'mul', value: m.hp * lv }, { stat: 'damageTaken', op: 'mul', value: -m.guard * lv },
];
export function promote(s: BattleState, m: MedalMech, u: UnitState, who: MechanicOwner, max = m.maxRank): boolean {
  const lv = rankOf(u);
  if (lv >= max || u.hp <= 0) return false;
  const st = mstate(s, who);
  if (!u.rank) { st.medalNames = (st.medalNames ?? 0) + 1; u.rank = { lv: 1, name: NAMES[(st.medalNames - 1) % NAMES.length], at: s.time }; }
  else u.rank = { ...u.rank, lv: lv + 1, at: s.time };
  u.buffs = u.buffs.filter((b) => b.key !== 'hgRank');
  u.buffs.push({ key: 'hgRank', until: FOREVER, modifiers: rankMods(m, lv + 1) });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  heal(u, u.stats.maxHp * m.heal);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'promote', r: 40, k: lv + 1, uid: u.uid });
  return true;
}

/** 누른 자리에서 가장 가까운, 아직 더 오를 수 있는 내 병사 */
export function medalTarget(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  const m = medalMech(s, who);
  if (!m) return null;
  let best: UnitState | null = null, bd = m.radius * m.radius;
  for (const u of troops(s, who)) { const d = dist2(u.pos, pos); if (rankOf(u) < m.maxRank && d <= bd) { bd = d; best = u; } }
  return best;
}
export const medalValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => medalCount(s, who) >= 1 && medalTarget(s, pos, who) !== null;

export function useMedal(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = medalMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (medalCount(s, who) < 1) return { ok: false, reason: 'charge' };
  const u = medalTarget(s, pos, who);
  if (!u) return { ok: false, reason: 'noTarget' };
  const st = mstate(s, who);
  st.medals = medalCount(s, who) - 1;
  st.medalsGiven = (st.medalsGiven ?? 0) + 1;
  promote(s, m, u, who);
  if (hgDocOf(s, who) === 'pair') {
    const mate = troops(s, who).filter((q) => q !== u && rankOf(q) < PAIR.max && dist2(q.pos, u.pos) <= PAIR.radius ** 2).sort((a, b) => dist2(a.pos, u.pos) - dist2(b.pos, u.pos) || a.uid - b.uid)[0];
    if (mate) promote(s, m, mate, who, PAIR.max);
  }
  sound(s, 'upgrade', u.pos);
  return { ok: true };
}
/** 고유 장치 한 틱 (mechanics) */
export function updateMedals(s: BattleState, m: MedalMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (st.charge >= 1 && (st.medals ?? 0) < m.maxCharges) { st.medals = (st.medals ?? 0) + 1; st.charge = 0; }
}
/** 한 틱 (mechanics): 상사와 교관 장갑차가 둘레의 전우를 빠르게 한다 */
export function updateRanks(s: BattleState, dt: number): void {
  const beat = (t: number) => Math.floor(t * 2 + 1e-6); // 소수 오차로 한 박자를 놓치지 않게
  if (beat(s.time) !== beat(s.time - dt)) for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0) continue;
    const d = unitById.get(u.defId)?.drillAura, who = rankOf(u) >= 3 ? ownerOf(s, u) : null, m = who ? medalMech(s, who) : null;
    if (d) for (const a of alliesOf(s)) if (a !== u && dist2(a.pos, u.pos) <= d.radius ** 2) keyedBuff(s, a, 'hgDrill', 0.8, [{ stat: 'attackCooldown', op: 'mul', value: -d.haste }]);
    if (m) for (const a of alliesOf(s)) if (a !== u && dist2(a.pos, u.pos) <= m.aura ** 2) keyedBuff(s, a, 'hgSergeant', 0.8, [{ stat: 'attackCooldown', op: 'mul', value: -m.haste }]);
  }
  if (s.rankFx?.length && s.time - s.rankFx[0].at > FX_LIFE) s.rankFx = s.rankFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 쓰러질 때 · 쓰러뜨릴 때 ───────────── */

/** 체력이 다했을 때 (combat.damageUnit): 한 번 버티면 true */
export function standFast(s: BattleState, u: UnitState): boolean {
  if (u.side !== 'player' || isStructure(u)) return false;
  const called = u.rollCall !== undefined && s.time < u.rollCall;
  const roll = !!u.rank && !u.rank.stood && hgDocOf(s, u.controller as MechanicOwner) === 'roll';
  if (!called && !roll) return false;
  if (called) u.rollCall = undefined; else u.rank!.stood = true;
  u.hp = Math.max(1, u.stats.maxHp * STAND.hp);
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + STAND.sec);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'stand', r: 40, k: 1, uid: u.uid });
  return true;
}
/** 계급 있는 병사가 쓰러졌다: 전우가 이름을 부른다 */
export function nameCalled(s: BattleState, u: UnitState): void {
  const who = u.rank ? ownerOf(s, u) : null;
  if (!who || !u.rank || hgDocOf(s, who)) return;
  const st = mstate(s, who), m = medalMech(s, who)!;
  if ((st.medals ?? 0) < m.maxCharges) st.charge = Math.min(1, st.charge + NAME.charge * u.rank.lv);
  for (const a of alliesOf(s)) if (a !== u && dist2(a.pos, u.pos) <= NAME.radius ** 2) keyedBuff(s, a, 'hgName', NAME.sec, [{ stat: 'attackDamage', op: 'mul', value: NAME.attack }]);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'name', r: NAME.radius, k: u.rank.lv });
}
/** 야전 진급: 적을 여럿 쓰러뜨린 병사는 훈장 없이 오른다 */
export function fieldKill(s: BattleState, dead: UnitState): void {
  if (hgDocOf(s, 'player') !== 'field' || dead.lastAttacker === null) return;
  const u = s.units.find((q) => q.uid === dead.lastAttacker), m = medalMech(s, 'player');
  if (!u || !m || u.controller !== 'player' || u.hp <= 0 || isStructure(u)) return;
  u.fieldKills = (u.fieldKills ?? 0) + 1;
  if (u.fieldKills >= FIELD.kills && rankOf(u) < FIELD.max) { u.fieldKills = 0; promote(s, m, u, 'player', FIELD.max); }
}

/* ───────────── 스킬 ───────────── */

/** 구령: 아군이 빨라진다 */
export function drillOrder(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'drillOrder' }>): void {
  for (const u of alliesOf(s)) if (dist2(u.pos, at) <= (e.radius + u.radius) ** 2) keyedBuff(s, u, 'hgOrder', e.duration, [{ stat: 'moveSpeed', op: 'mul', value: e.move }, { stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'order', r: e.radius, k: 1 });
  sound(s, 'drum', at);
}
/** 싸우는 내 병사들의 계급을 모두 더한 값 (VOLLEY_MAX 까지) */
export const rankSum = (s: BattleState): number => Math.min(VOLLEY_MAX, s.units.reduce((a, u) => a + (u.side === 'player' && u.hp > 0 ? rankOf(u) : 0), 0));
/** 집중 사격: 계급의 합만큼 아프다 */
export function volleyFire(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'volleyFire' }>, scale = 1): void {
  const dmg = (e.damage + e.perRank * rankSum(s)) * scale;
  for (const f of s.units) if (f.side === 'enemy' && f.hp > 0 && !f.riftHeld && dist2(f.pos, at) <= (e.radius + f.radius) ** 2) damageUnit(s, ctx, f, dmg, null, 4);
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'volley', r: e.radius, k: rankSum(s) / VOLLEY_MAX });
  addShake(s, 0.1);
  sound(s, 'boomSmall', at);
}
/** 응급 처치: 계급 있는 병사는 두 배로 낫는다 */
export function fieldKit(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'fieldKit' }>): void {
  for (const u of alliesOf(s)) if (dist2(u.pos, at) <= (e.radius + u.radius) ** 2) heal(u, u.stats.maxHp * e.heal * (rankOf(u) ? 2 : 1));
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'kit', r: e.radius, k: 1 });
}

/* ───────────── 궁극기 전원 차렷 ───────────── */

export function startRollCall(s: BattleState, sp: Extract<UltSpecial, { kind: 'rollCall' }>, pos: Vec2, who: MechanicOwner): void {
  const m = medalMech(s, who);
  for (const u of alliesOf(s)) {
    if (m && u.controller === who && !unitById.get(u.defId)?.tags.includes('hero')) promote(s, m, u, who);
    heal(u, u.stats.maxHp * sp.heal);
    keyedBuff(s, u, 'hgRoll', sp.duration, [{ stat: 'attackDamage', op: 'mul', value: sp.attack }, { stat: 'attackCooldown', op: 'mul', value: -sp.haste }]);
    addTakenBuff(s, u, 'hgRollGuard', sp.duration, -sp.guard);
    u.rollCall = s.time + sp.duration;
  }
  (s.ultRuns ??= []).push({ kind: 'rollCall', who, x: pos.x, y: pos.y, start: s.time, until: s.time + sp.duration });
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'roll', r: 400, k: 1 });
  addShake(s, 0.12);
  sound(s, 'boomBig', pos);
}
export const stepRollCall = (s: BattleState, r: Extract<UltRun, { kind: 'rollCall' }>): boolean => s.time < r.until;

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 다친 병사가 있거나 훈장이 가득하면, 값나가고 계급 높은 병사부터 올린다 */
export function planMedal(s: BattleState, who: MechanicOwner): boolean {
  const m = medalMech(s, who);
  if (!m || medalCount(s, who) < 1) return false;
  const can = troops(s, who).filter((u) => rankOf(u) < m.maxRank);
  if (can.length < 2) return false;
  const hurt = (u: UnitState) => 1 - u.hp / u.stats.maxHp;
  if (medalCount(s, who) < m.maxCharges && !can.some((u) => hurt(u) > 0.35)) return false;
  const score = (u: UnitState) => (unitById.get(u.defId)?.cost.alloy ?? 80) * (1 + 0.35 * rankOf(u) + 1.2 * hurt(u));
  const u = [...can].sort((a, b) => score(b) - score(a) || a.uid - b.uid)[0];
  return useMedal(s, u.pos, who).ok;
}
