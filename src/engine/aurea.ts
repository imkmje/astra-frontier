/**
 * 5.15 천칭 (아우레아 — 천인 저울지기).
 * - 내 병력이 받은 피해는 왼쪽 접시, 내 편이 준 피해는 오른쪽 접시에 쌓인다 (저마다 capacity 까지).
 * - 왼쪽을 비우면: 내 병력 모두 최대 체력의 heal 만큼 회복, shield 만큼 보호막(shieldSec 초).
 * - 오른쪽을 비우면: 최대 체력이 가장 큰 적 targets 기에 strike 피해 (보스는 bossMul 배).
 * - 비운 접시는 rest 초 동안 쌓이지 않는다 (흔들림이 가라앉을 때까지).
 * - 스킬 「정산」은 더 찬 접시를 미리 비운다 (찬 비율 × ratio 만큼의 효과).
 * - 궁극기 「최후의 저울」: duration 초 동안 내 병력이 받은 피해를 모았다가, 끝날 때 mul 배를 내 병력 곁 적에게 나눠 준다.
 * - 저울추 수호기: 곁의 다친 아군이 많을수록 받는 피해가 준다 (0.5초마다 다시 센다).
 * - 빛의 서기: 쏠 때마다 곁의 가장 다친 아군 하나를 조금 고친다.
 */
import { unitById } from '../data/roster';
import { damageUnit, dist2, type BattleCtx } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mechanicOwners, mstate } from './mechanics';
import { refreshUnitStats, resolveGlobal } from './stats';
import { DEBT_EACH, DEBT_MUL, DEBT_RAYS, LOAD_ATK, LOAD_DRAIN, LOAD_GUARD, LOAD_KEY, LOAD_STEPS, SHARE_MIN, SHARE_PART, SHARE_R, auDocOf, auTally } from './aureaDoc';
import type { BattleState, CommanderMechanic, MechanicOwner, MechanicState, ProjectileDef, UltRun, UltSpecial, UnitState } from './types';

export type ScalesMech = Extract<CommanderMechanic, { type: 'scales' }>;
type Pans = NonNullable<MechanicState['scales']>;
type LastScalesRun = Extract<UltRun, { kind: 'lastScales' }>;
export type Pan = 'left' | 'right';

/** 천칭의 빛: 옅은 금 · 푸른 흰빛 */
export const SCALES_GOLD = '#ffe7a0';
export const SCALES_LIGHT = '#dff1ff';
export const SCALE_SHIELD_KEY = 'scaleShield';
export const LEVELLED_KEY = 'levelled';
/** 궁극기 「최후의 저울」 빛줄기 (그림만: 피해는 damageUnit 으로 따로 준다) */
const LIGHT_RAY: ProjectileDef = { style: 'rail', speed: 0, color: SCALES_LIGHT, trailLength: 0, splashRadius: 0, fromY: 30, linger: 0.5, beamWidth: 3 };

/** 접시를 비울 때 나는 피해가 다시 접시에 쌓이지 않게 */
let quiet = 0;

function scalesMech(s: BattleState, who: MechanicOwner): ScalesMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'scales' ? m : null;
}

const isStructure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');
const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');

/** who 의 접시 (천칭이 없으면 null) */
export function pansOf(s: BattleState, who: MechanicOwner = 'player'): Pans | null {
  if (who === 'allyAI' && !s.ally) return null;
  return mstate(s, who).scales ?? null;
}

/** 접시가 찬 비율 0~1 */
export function panFill(s: BattleState, who: MechanicOwner, pan: Pan): number {
  const p = pansOf(s, who);
  return p ? Math.min(1, p[pan] / p.cap) : 0;
}
/** 이 접시가 가득 찼는가 */
export const panFull = (s: BattleState, who: MechanicOwner, pan: Pan): boolean => panFill(s, who, pan) >= 1 - 1e-9;

function addPan(s: BattleState, who: MechanicOwner, pan: Pan, amount: number): void {
  const p = pansOf(s, who);
  if (!p) return;
  if (s.time < (pan === 'left' ? p.leftAt : p.rightAt)) return;
  p[pan] = Math.min(p.cap, p[pan] + amount * p.mul);
  const st = mstate(s, who);
  st.charge = Math.min(1, Math.max(p.left, p.right) / p.cap);
}

/** combat.damageUnit 이 실제로 깎인 양(보호막 포함)을 알린다 */
export function scalesFeed(s: BattleState, u: UnitState, amount: number, attackerUid: number | null): void {
  if (amount <= 0 || quiet) return;
  if (u.side === 'enemy') {
    let who: MechanicOwner = 'player';
    if (attackerUid !== null && attackerUid >= 0) {
      const a = s.units.find((x) => x.uid === attackerUid);
      if (a && a.side !== 'player') return;
      if (a?.controller === 'allyAI') who = 'allyAI';
    }
    addPan(s, who, 'right', amount);
    return;
  }
  if (u.side !== 'player') return;
  const who: MechanicOwner | null = u.controller === 'player' ? 'player' : u.controller === 'allyAI' ? 'allyAI' : null;
  if (!who) return;
  addPan(s, who, 'left', amount);
  // 아우레아 「빚 받아 내기」 교리: 누가 쳤는지 장부에 적는다
  if (who === 'player' && attackerUid !== null && attackerUid >= 0 && auDocOf(s, who) === 'debt') {
    const d = (s.auDebt ??= {});
    d[attackerUid] = (d[attackerUid] ?? 0) + amount;
  }
  if (s.ultRuns) for (const r of s.ultRuns) if (r.kind === 'lastScales' && r.who === who && s.time < r.until) r.stored = Math.min(r.cap, r.stored + amount);
}

/** 매 틱 (mechanics.updateMechanicsTick) */
export function updateScales(s: BattleState, m: ScalesMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  const p = (st.scales ??= { left: 0, right: 0, leftAt: 0, rightAt: 0, cap: m.capacity, mul: 1 });
  p.cap = m.capacity;
  // 4.85 장치 예열 연구: 쌓이는 속도로 받는다
  p.mul = resolveGlobal('mechCharge', 1, s.modifiers[who]);
  st.charge = Math.min(1, Math.max(p.left, p.right) / p.cap);
  s.scalesOn = true;
  if (auDocOf(s, who) === 'load') loadWeight(s, who, p);
  // 저울추 수호기: 0.5초마다 곁의 다친 아군을 센다
  if (s.time < (p.guardAt ?? 0)) return;
  p.guardAt = s.time + 0.5;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    const g = unitById.get(u.defId)?.weightGuard;
    if (!g) continue;
    let n = 0;
    for (const a of s.units) {
      if (a === u || a.side !== u.side || a.hp <= 0 || a.hp >= a.stats.maxHp * g.hurt) continue;
      if (dist2(a.pos, u.pos) > g.radius * g.radius || isStructure(a)) continue;
      n++;
    }
    u.weightGuard = Math.min(g.max, n * g.per) || undefined;
  }
}

/** 왼쪽 접시 효과: who 의 병력 모두 회복 + 보호막 (k = 세기 배율) */
function releaseLeft(s: BattleState, ctx: BattleCtx, m: ScalesMech, who: MechanicOwner, k: number): number {
  if (auDocOf(s, who) === 'debt') return collectDebts(s, ctx, m, who, k);
  let n = 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.heal * k);
    const sh = u.stats.maxHp * m.shield * k;
    if (sh > 0) {
      const had = u.buffs.find((b) => b.key === SCALE_SHIELD_KEY);
      if (had) { had.until = s.time + m.shieldSec; }
      else keyedBuff(s, u, SCALE_SHIELD_KEY, m.shieldSec, [{ stat: 'maxShield', op: 'add', value: sh }]);
      u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + sh);
    }
    emit(s, 'ember', u.pos, SCALES_GOLD, { count: 2, speed: 30, life: 0.7, size: 2.4 });
    n++;
  }
  return n;
}

/** 오른쪽 접시가 노리는 적: 최대 체력이 가장 큰 적 n 기 (시설 제외, 같으면 uid 순) */
export function heaviestFoes(s: BattleState, n: number): UnitState[] {
  return s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !isStructure(u))
    .sort((a, b) => b.stats.maxHp - a.stats.maxHp || a.uid - b.uid).slice(0, n);
}

/** 오른쪽 접시 효과: 가장 무거운 적 targets 기에 빛을 내린다 */
function releaseRight(s: BattleState, ctx: BattleCtx, m: ScalesMech, k: number): number {
  const foes = heaviestFoes(s, m.targets);
  quiet++;
  try {
    for (const e of foes) {
      damageUnit(s, ctx, e, m.strike * k * (isBoss(e) ? m.bossMul : 1), null);
      ray(s, e);
    }
  } finally { quiet--; }
  if (foes.length) sound(s, 'shotRail', foes[0].pos);
  return foes.length;
}

function ray(s: BattleState, e: UnitState): void {
  s.projectiles.push({
    id: s.nextId++, ownerUid: -1, side: 'player', from: { ...e.pos }, pos: { ...e.pos }, target: { ...e.pos },
    targetUid: null, targetPointId: null, damage: 0, siegeMultiplier: 1, def: LIGHT_RAY,
    progress: 1, trail: [], impacted: false, fade: 0,
  });
  emit(s, 'flash', e.pos, SCALES_LIGHT, { life: 0.2, size: e.radius * 3 });
  emit(s, 'spark', e.pos, SCALES_GOLD, { count: 6, speed: 140, life: 0.35, size: 2.4 });
}

export type ScalesResult = { ok: true; left: boolean; right: boolean } | { ok: false; reason: 'none' | 'charge' | 'noTarget' };

/**
 * 가득 찬 접시를 비운다. pan 을 주지 않으면 찬 접시를 모두 (둘 다 찼으면 둘 다).
 * 오른쪽은 노릴 적이 없으면 비우지 않는다.
 */
export function releaseScales(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player', pan?: Pan): ScalesResult {
  const m = scalesMech(s, who);
  const p = pansOf(s, who);
  if (!m || !p) return { ok: false, reason: 'none' };
  if (auDocOf(s, who) === 'load') return { ok: false, reason: 'charge' }; // 「무게 싣기」: 접시를 비우지 않는다 (정산만)
  let wantL = (pan ?? 'left') === 'left' && panFull(s, who, 'left');
  let wantR = (pan ?? 'right') === 'right' && panFull(s, who, 'right');
  if (!wantL && !wantR) return { ok: false, reason: 'charge' };
  if (wantR && !heaviestFoes(s, 1).length) { wantR = false; if (!wantL) return { ok: false, reason: 'noTarget' }; }
  // 「빚 받아 내기」 교리: 되갚을 적이 하나도 없으면 왼쪽 접시를 헛되이 비우지 않는다
  if (wantL && auDocOf(s, who) === 'debt' && !s.units.some((e) => e.side === 'enemy' && e.hp > 0 && s.auDebt?.[e.uid])) { wantL = false; if (!wantR) return { ok: false, reason: 'noTarget' }; }
  if (wantL) { releaseLeft(s, ctx, m, who, 1); p.left = 0; p.leftAt = s.time + m.rest; }
  if (wantR) { releaseRight(s, ctx, m, 1); p.right = 0; p.rightAt = s.time + m.rest; }
  afterRelease(s, who, p);
  return { ok: true, left: wantL, right: wantR };
}

function afterRelease(s: BattleState, who: MechanicOwner, p: Pans): void {
  const st = mstate(s, who);
  st.charge = Math.min(1, Math.max(p.left, p.right) / p.cap);
  if (who === 'player') { st.uses = (st.uses ?? 0) + 1; sound(s, 'ready'); }
  const at = ctxCenter(s, who);
  if (at) { emit(s, 'ring', at, SCALES_GOLD, { life: 0.9, size: 260 }); emit(s, 'ring', at, SCALES_LIGHT, { life: 1.2, size: 340 }); }
}

function ctxCenter(s: BattleState, who: MechanicOwner): { x: number; y: number } | null {
  const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
  if (!mine.length) return null;
  return { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
}

/** 5.15 정산: 더 찬 접시를 min 비율 이상이면 비운다. 효과 = 찬 비율 × ratio. 비운 접시 (없으면 null) */
export function settleReady(s: BattleState, who: MechanicOwner, min: number): boolean {
  const p = pansOf(s, who);
  if (!scalesMech(s, who) || !p) return false;
  const fl = p.left / p.cap, fr = p.right / p.cap;
  return (fl >= fr || !heaviestFoes(s, 1).length ? fl : fr) >= min - 1e-9;
}

export function settleScales(s: BattleState, ctx: BattleCtx, who: MechanicOwner, ratio: number, min: number): Pan | null {
  const m = scalesMech(s, who);
  const p = pansOf(s, who);
  if (!m || !p) return null;
  const fl = p.left / p.cap, fr = p.right / p.cap;
  let pan: Pan = fl >= fr ? 'left' : 'right';
  if (pan === 'right' && !heaviestFoes(s, 1).length) pan = 'left';
  const f = pan === 'left' ? fl : fr;
  if (f < min - 1e-9) return null;
  const k = Math.min(1, f) * ratio;
  if (pan === 'left') { releaseLeft(s, ctx, m, who, k); p.left = 0; }
  else { releaseRight(s, ctx, m, k); p.right = 0; }
  // 정산은 흔들림이 짧다 (rest 의 절반)
  if (pan === 'left') p.leftAt = s.time + m.rest / 2; else p.rightAt = s.time + m.rest / 2;
  mstate(s, who).charge = Math.min(1, Math.max(p.left, p.right) / p.cap);
  return pan;
}

/* ───────────── 병력 ───────────── */

/** 빛의 서기: 쏠 때 곁의 가장 다친 아군(체력 비율이 가장 낮은) 하나를 고친다 */
export function mendNearby(s: BattleState, u: UnitState, mend: { amount: number; radius: number }): void {
  let best: UnitState | null = null, bf = 0.999;
  const r2 = mend.radius * mend.radius;
  for (const a of s.units) {
    if (a.side !== u.side || a.hp <= 0 || a.hp >= a.stats.maxHp) continue;
    if (dist2(a.pos, u.pos) > r2 || isStructure(a)) continue;
    const f = a.hp / a.stats.maxHp;
    if (f < bf) { bf = f; best = a; }
  }
  if (!best) return;
  best.hp = Math.min(best.stats.maxHp, best.hp + mend.amount);
  emit(s, 'ember', best.pos, SCALES_LIGHT, { count: 1, speed: 30, life: 0.5, size: 2.2 });
}

/* ───────────── 스킬 ───────────── */

/** 무게 옮기기: 반지름 안 내 병력의 체력 비율을 고르게 나누고, 저마다 최대 체력의 bonus 만큼 더 */
export function equalizeArea(s: BattleState, side: UnitState['side'], pos: { x: number; y: number }, radius: number, bonus: number): number {
  const group = s.units.filter((u) => u.side === side && u.hp > 0 && !isStructure(u) && dist2(u.pos, pos) <= (radius + u.radius) ** 2);
  if (!group.length) return 0;
  const hp = group.reduce((a, u) => a + u.hp, 0), max = group.reduce((a, u) => a + u.stats.maxHp, 0);
  const f = max > 0 ? hp / max : 1;
  for (const u of group) {
    u.hp = Math.max(1, Math.min(u.stats.maxHp, u.stats.maxHp * (f + bonus)));
    emit(s, 'ember', u.pos, SCALES_GOLD, { count: 2, speed: 30, life: 0.6, size: 2.2 });
  }
  emit(s, 'ring', pos, SCALES_GOLD, { life: 0.8, size: radius * 2 });
  return group.length;
}

/** 적에게 이로운 버프인가 (모든 수정자가 그 적을 세게 하는 쪽) */
function isBoon(b: UnitState['buffs'][number]): boolean {
  if (b.projectile) return true;
  return b.modifiers.length > 0 && b.modifiers.every((m) => {
    if (m.stat === 'damageTaken' || m.stat === 'attackCooldown') return m.value < 0;
    return m.value > 0;
  });
}

/** 공평한 판: 반지름 안 적의 보호막과 이로운 버프를 걷어 내고, duration 초 동안 보호막이 차지 않고 받는 피해 + */
export function stripArea(s: BattleState, side: UnitState['side'], pos: { x: number; y: number }, radius: number, duration: number, taken: number, slow = 0): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side === side || u.hp <= 0 || dist2(u.pos, pos) > (radius + u.radius) ** 2) continue;
    const before = u.buffs.length;
    u.buffs = u.buffs.filter((b) => !isBoon(b));
    keyedBuff(s, u, LEVELLED_KEY, duration, [{ stat: 'maxShield', op: 'mul', value: -1 }, { stat: 'damageTaken', op: 'mul', value: taken }, ...(slow ? [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -slow }] : [])]);
    if (u.buffs.length !== before) {
      const def = unitById.get(u.defId);
      if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
    u.shield = 0;
    emit(s, 'ring', u.pos, SCALES_LIGHT, { life: 0.5, size: u.radius * 2.6 });
    n++;
  }
  emit(s, 'ring', pos, SCALES_LIGHT, { life: 0.8, size: radius * 2 });
  return n;
}

/* ───────────── 궁극기 ───────────── */

export function startLastScales(s: BattleState, sp: Extract<UltSpecial, { kind: 'lastScales' }>, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'lastScales', who, start: s.time, until: s.time + sp.duration, stored: 0, next: s.time,
    mul: sp.mul, reach: sp.reach, cap: sp.cap, bossMul: sp.bossMul });
  const at = ctxCenter(s, who);
  if (at) { emit(s, 'ring', at, SCALES_GOLD, { life: 1.2, size: 420 }); emit(s, 'flash', at, SCALES_LIGHT, { life: 0.4, size: 180 }); }
  sound(s, 'skill', at ?? undefined);
  s.flash = Math.max(s.flash, 0.2);
}

/** 최후의 저울이 지금 나눠 줄 적: 내 병력 곁(reach)의 적. 없으면 가장 가까운 적 여섯 */
export function lastScalesTargets(s: BattleState, who: MechanicOwner, reach: number): UnitState[] {
  const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !isStructure(u));
  const near = foes.filter((e) => mine.some((u) => dist2(u.pos, e.pos) <= reach * reach));
  if (near.length || !mine.length) return near;
  const c = ctxCenter(s, who)!;
  return foes.sort((a, b) => dist2(a.pos, c) - dist2(b.pos, c) || a.uid - b.uid).slice(0, 6);
}

/** 한 틱. 계속 돌면 true */
export function stepLastScales(s: BattleState, ctx: BattleCtx, r: LastScalesRun): boolean {
  if (s.time < r.until) {
    // 모으는 동안: 내 병력 둘레로 빛의 고리가 좁혀 든다
    if (s.time >= r.next) {
      r.next = s.time + 0.5;
      const at = ctxCenter(s, r.who);
      if (at) emit(s, 'ring', at, SCALES_GOLD, { life: 0.5, size: 160 + Math.min(1, r.stored / r.cap) * 260 });
    }
    return true;
  }
  const total = Math.min(r.cap, r.stored) * r.mul;
  const foes = lastScalesTargets(s, r.who, r.reach);
  if (total > 0 && foes.length) {
    const each = total / foes.length;
    quiet++;
    try {
      for (const e of foes) { damageUnit(s, ctx, e, each * (isBoss(e) ? r.bossMul : 1), null); ray(s, e); }
    } finally { quiet--; }
    sound(s, 'boomBig', foes[0].pos);
  }
  const at = ctxCenter(s, r.who);
  if (at) { emit(s, 'ring', at, SCALES_LIGHT, { life: 1.2, size: 480 }); emit(s, 'flash', at, SCALES_GOLD, { life: 0.5, size: 220 }); }
  s.shake = Math.min(1, s.shake + 0.35);
  s.flash = Math.max(s.flash, 0.5);
  return false;
}

/** 시험용: 지금 장치를 가진 쪽 가운데 천칭을 가진 쪽 */
export const scalesOwners = (s: BattleState): MechanicOwner[] => mechanicOwners(s).filter((w) => !!scalesMech(s, w));

/* ───────────── 교리 (aureaDoc.ts) ───────────── */

/** 짐 나눠 지기: 수호기가 아닌 내 병력의 피해 일부를 곁의 가장 가까운 저울추 수호기가 대신 받는다. 남은 피해를 돌려준다 */
export function shareWeight(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): number {
  if (dmg <= 0 || u.controller !== 'player' || u.defId === 'au_weight' || isStructure(u)) return dmg;
  let g: UnitState | null = null, gd = Infinity;
  for (const a of s.units) {
    if (a.defId !== 'au_weight' || a.controller !== 'player' || a.hp <= a.stats.maxHp * SHARE_MIN) continue;
    const d = dist2(a.pos, u.pos);
    if (d < gd && d <= (SHARE_R + u.radius) ** 2) { gd = d; g = a; }
  }
  if (!g) return dmg;
  const take = dmg * SHARE_PART;
  damageUnit(s, ctx, g, take, null); // 수호기의 장갑·덜 맞기가 그대로 든다
  addPan(s, 'player', 'left', take); // 대신 진 짐은 왼쪽 접시에 한 번 더
  auTally(s, 'shared', take);
  if (s.time - (s.auShareFx ?? -9) > 0.2) {
    s.auShareFx = s.time;
    for (let k = 1; k <= 2; k++) emit(s, 'ember', { x: u.pos.x + (g.pos.x - u.pos.x) * k / 3, y: u.pos.y + (g.pos.y - u.pos.y) * k / 3 }, SCALES_GOLD, { life: 0.35, size: 2.4 });
    emit(s, 'ring', g.pos, SCALES_GOLD, { life: 0.3, size: g.radius * 2.8 });
  }
  return dmg - take;
}

/** 빚 받아 내기: 왼쪽 접시 무게를 빚진 적에게 빚진 만큼 나눠 돌려준다. 장부는 비운다 */
function collectDebts(s: BattleState, ctx: BattleCtx, m: ScalesMech, who: MechanicOwner, k: number): number {
  const p = pansOf(s, who);
  const book = s.auDebt ?? {};
  s.auDebt = {};
  const debtors: Array<{ e: UnitState; d: number }> = [];
  for (const e of s.units) {
    const d = book[e.uid];
    if (d && e.side === 'enemy' && e.hp > 0) debtors.push({ e, d });
  }
  if (!p || !debtors.length) return 0;
  const total = Math.min(p.cap, p.left) * DEBT_MUL * k;
  const sum = debtors.reduce((a, x) => a + x.d, 0);
  debtors.sort((a, b) => b.d - a.d || a.e.uid - b.e.uid);
  quiet++;
  try {
    debtors.forEach(({ e, d }, i) => {
      const dmg = Math.min(d * DEBT_EACH, (total * d) / sum) * (isBoss(e) ? m.bossMul : 1);
      damageUnit(s, ctx, e, dmg, null);
      if (i < DEBT_RAYS) ray(s, e);
      else emit(s, 'spark', e.pos, SCALES_GOLD, { count: 4, speed: 90, life: 0.3, size: 2.2 });
    });
  } finally { quiet--; }
  sound(s, 'shotRail', debtors[0].e.pos);
  auTally(s, 'debtors', debtors.length);
  return debtors.length;
}

/** 무게 싣기: 접시가 조금씩 빠지고, 찬 만큼 내 병력에 공격력 · 덜 맞기를 싣는다 (0.5초마다) */
function loadWeight(s: BattleState, who: MechanicOwner, p: Pans): void {
  const dt = s.time - (p.loadT ?? s.time);
  p.loadT = s.time;
  if (dt > 0) { p.left = Math.max(0, p.left - p.cap * LOAD_DRAIN * dt); p.right = Math.max(0, p.right - p.cap * LOAD_DRAIN * dt); }
  if (s.time < (p.loadAt ?? 0)) return;
  p.loadAt = s.time + 0.5;
  const fl = Math.round(Math.min(1, p.left / p.cap) * LOAD_STEPS) / LOAD_STEPS;
  const fr = Math.round(Math.min(1, p.right / p.cap) * LOAD_STEPS) / LOAD_STEPS;
  const mods = [
    ...(fr > 0 ? [{ stat: 'attackDamage' as const, op: 'mul' as const, value: fr * LOAD_ATK }] : []),
    ...(fl > 0 ? [{ stat: 'damageTaken' as const, op: 'mul' as const, value: -fl * LOAD_GUARD }] : []),
  ];
  const glow = Math.floor(s.time * 2) % 3 === 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    const had = u.buffs.find((b) => b.key === LOAD_KEY);
    const same = had && had.modifiers.length === mods.length && had.modifiers.every((x, i) => x.stat === mods[i].stat && x.value === mods[i].value);
    if (same) { had.until = s.time + 0.8; }
    else {
      u.buffs = u.buffs.filter((b) => b.key !== LOAD_KEY);
      if (mods.length) u.buffs.push({ key: LOAD_KEY, until: s.time + 0.8, modifiers: mods });
      const def = unitById.get(u.defId);
      if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
    // 실린 무게: 오른쪽은 금빛, 왼쪽은 흰빛 불씨가 몸 위로 떠오른다
    if (glow && (fr >= 0.5 || fl >= 0.5) && (u.uid + Math.floor(s.time * 2)) % 2 === 0) {
      emit(s, 'ember', u.pos, fr >= fl ? SCALES_GOLD : SCALES_LIGHT, { count: 1 + Math.round(Math.max(fr, fl)), speed: 26, life: 0.7, size: 2.2, dir: -Math.PI / 2, spread: 0.6 });
    }
  }
  if (fr + fl > 0) auTally(s, 'loadSec', 0.5 * (fr + fl) / 2);
}
