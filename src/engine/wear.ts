/**
 * 6.4 바칸트 (태양족, 교대를 기다리는 갑옷).
 * - 고유 장치 「입혀 주기」(wear): 아군 하나를 누르면 가까운 빈 갑옷이 달려가 그 병력을 감싼다. 감싼 동안 갑옷의 체력이 먼저 닳고 공격력이 는다.
 *   갑옷이 부서지는 공격도 안의 병력에게는 닿지 않는다. 입은 병력을 다시 누르면 갑옷이 남은 체력으로 내려 따로 싸운다. 동맹(AI 아군) 병력에게도 입힌다.
 *   안의 병력이 다른 까닭으로 사라지면 갑옷은 그 자리에 남는다.
 * - 교리 (패시브 대신): 맞춤 갑옷(fitted) · 겹쳐 입기(layer) · 빈 채로(hollow: 입히는 대신 셋이 달려가 곁을 지킨다).
 * - 스킬: 받들어 창(presentArms) · 근무 교대(relief) · 거울 닦기(blindLight). 궁극기 「돌아온 의장대」(guardReturn).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { damageArea, damageUnit, dist2, type BattleCtx } from './combat';
import { addTakenBuff, keyedBuff } from './fear';
import { vanish } from './gone';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { ULT_BOSS_MUL } from './ultPower';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2, WearFx, WornArmor } from './types';

export type WearMech = Extract<CommanderMechanic, { type: 'wear' }>;
type ReturnRun = Extract<UltRun, { kind: 'guardReturn' }>;

/** 입히고 벗기는 병력 · 갑옷이 달려가는 빠르기 · 이때까지 못 닿으면 그만둔다 */
export const ARMOR = 'vc_armor';
const RUN = 300, GIVE_UP = 5;
/** 입은 병력의 공격력 (기본값. 단계로 늘어난 만큼은 교리에도 더해진다) */
const WORN_ATTACK = 0.4;
/** 교리 */
export const FITTED = 0.8;
export const LAYER = { max: 2, attack: 0.25 };
export const ESCORT = { count: 3, sec: 5, cut: 0.3 };
const WORN = 'vcWorn', FOREVER = 1e9;

export type VcDoc = 'fitted' | 'layer' | 'hollow';
const DOC_OF: Record<string, VcDoc> = { vc_docFitted: 'fitted', vc_docLayer: 'layer', vc_docHollow: 'hollow' };
export const vcDocOf = (s: BattleState, who: MechanicOwner): VcDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'vacant' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function wearMech(s: BattleState, who: MechanicOwner): WearMech | null { const m = mechanicOf(s, who); return m?.type === 'wear' ? m : null; }
function push(s: BattleState, f: WearFx): void { const l = (s.wearFx ??= []); l.push(f); if (l.length > 90) l.shift(); }
const structure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');
/** 달려가는 중이 아닌 빈 갑옷 */
export const freeArmors = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.defId === ARMOR && u.controller === who && u.hp > 0 && !u.vcGoal);
/** 누가 입고 있는 갑옷 수 (병력 상한에 함께 센다) */
export const wornCount = (s: BattleState, who: MechanicOwner = 'player'): number => s.worn?.filter((w) => w.who === who).length ?? 0;
const maxWorn = (s: BattleState, who: MechanicOwner): number => vcDocOf(s, who) === 'layer' ? LAYER.max : 1;
export const wornAttack = (s: BattleState, m: WearMech, who: MechanicOwner, n = 1): number => { const d = vcDocOf(s, who); return d === 'fitted' ? FITTED + (m.attack - WORN_ATTACK) : d === 'layer' ? (LAYER.attack + (m.attack - WORN_ATTACK)) * n : m.attack; };

/* ───────────── 입혀 주기 ───────────── */

const wearable = (u: UnitState): boolean => u.side === 'player' && u.hp > 0 && u.defId !== ARMOR && !u.riftHeld && !structure(u);
/** 누른 곳에서 가장 가까운, 갑옷을 입을 수 있는 아군 */
export function wearTargetAt(s: BattleState, pos: Vec2, pick: number): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) { if (!wearable(u)) continue; const d = dist2(u.pos, pos); if (d <= (pick + u.radius) ** 2 && d < bd) { bd = d; best = u; } }
  return best;
}
const nearestArmors = (s: BattleState, who: MechanicOwner, at: Vec2, reach: number): UnitState[] =>
  freeArmors(s, who).filter((a) => dist2(a.pos, at) <= reach * reach).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at) || a.uid - b.uid);

/** 입은 수에 맞추어 공격력을 다시 매긴다 */
function refit(s: BattleState, u: UnitState, who: MechanicOwner): void {
  const m = wearMech(s, who), i = u.buffs.findIndex((b) => b.key === WORN); if (i >= 0) u.buffs.splice(i, 1);
  if (m && u.worn?.length) { const mods: StatModifier[] = [{ stat: 'attackDamage', op: 'mul', value: wornAttack(s, m, who, u.worn.length) }]; u.buffs.push({ key: WORN, until: FOREVER, modifiers: mods }); }
  const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}
function forget(s: BattleState, w: WornArmor): void { if (s.worn) { s.worn = s.worn.filter((x) => x !== w); if (!s.worn.length) s.worn = undefined; } }
/** 갑옷이 내려 남은 체력으로 따로 선다 */
function stepDown(s: BattleState, w: WornArmor, at: Vec2, k: number): void {
  const u = spawnUnit(s, ARMOR, 'player', w.who, { x: at.x + Math.cos(k * 2.4 + 0.6) * 22, y: at.y + Math.sin(k * 2.4 + 0.6) * 22 }); if (!u) return;
  u.hp = Math.min(u.stats.maxHp, Math.max(1, u.stats.maxHp * w.hp / w.maxHp)); u.shield = 0; push(s, { kind: 'off', x: at.x, y: at.y, at: s.time, r: u.radius, uid: u.uid });
}
export function takeOff(s: BattleState, u: UnitState, who: MechanicOwner): number {
  const mine = (u.worn ?? []).filter((w) => w.who === who); if (!mine.length) return 0;
  mine.forEach((w, i) => { forget(s, w); stepDown(s, w, u.pos, i); });
  u.worn = u.worn!.filter((w) => w.who !== who); if (!u.worn.length) u.worn = undefined;
  refit(s, u, who); sound(s, 'suitShift', u.pos); return mine.length;
}
/** 갑옷이 닿아 몸을 감싼다 */
function putOn(s: BattleState, a: UnitState, u: UnitState, who: MechanicOwner): void {
  const w: WornArmor = { who, uid: u.uid, hp: a.hp, maxHp: a.stats.maxHp, armor: a.stats.armor, x: u.pos.x, y: u.pos.y, at: s.time };
  vanish(s, a); // 쓰러진 것이 아니라 몸에 입혀진 것 (손실 규칙도 잔해도 없다)
  (s.worn ??= []).push(w); (u.worn ??= []).push(w); refit(s, u, who);
  push(s, { kind: 'on', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid }); sound(s, 'suitShift', u.pos);
}

/** combat.damageUnit 이 부른다: 입은 갑옷이 대신 맞는다. 부서지는 공격의 남은 피해도 안에는 닿지 않는다 */
export function wornAbsorb(s: BattleState, u: UnitState, dmg: number, pierce: number): void {
  const w = u.worn![u.worn!.length - 1]; w.hp -= Math.max(dmg - Math.max(0, w.armor - pierce), dmg * 0.2); w.hitAt = s.time; if (w.hp > 0) return;
  forget(s, w); u.worn!.pop(); if (!u.worn!.length) u.worn = undefined; refit(s, u, w.who);
  push(s, { kind: 'break', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius }); sound(s, 'shotShard', u.pos);
}

export type WearFail = 'none' | 'charge' | 'noTarget' | 'range';
/** 지금 누르면 무슨 일이 일어나는가 */
export function wearPlan(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: false; reason: WearFail } | { ok: true; act: 'on' | 'off' | 'escort'; target: UnitState; armors: UnitState[] } {
  const m = wearMech(s, who); if (!m) return { ok: false, reason: 'none' };
  const u = wearTargetAt(s, pos, m.pick), d = vcDocOf(s, who); if (!u) return { ok: false, reason: 'noTarget' };
  if (mstate(s, who).charge < 1) return { ok: false, reason: 'charge' };
  const near = nearestArmors(s, who, u.pos, m.reach), has = u.worn?.length ?? 0, coming = s.units.filter((a) => a.vcGoal?.uid === u.uid && !a.vcGoal.guard).length;
  if (d === 'hollow') return near.length ? { ok: true, act: 'escort', target: u, armors: near.slice(0, ESCORT.count) } : { ok: false, reason: 'range' };
  if (has && (has >= maxWorn(s, who) || !near.length)) return { ok: true, act: 'off', target: u, armors: [] };
  if (has + coming >= maxWorn(s, who)) return { ok: false, reason: 'charge' };
  // 맞춤 갑옷: 남는 갑옷이 없어도 다른 병력이 입은 것을 내려 옮겨 입힐 수 있다
  const moved = d === 'fitted' && s.units.some((o) => o !== u && o.hp > 0 && dist2(o.pos, u.pos) <= m.reach ** 2 && o.worn?.some((w) => w.who === who));
  return near.length || moved ? { ok: true, act: 'on', target: u, armors: near.slice(0, 1) } : { ok: false, reason: 'range' };
}
export const wearValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => wearPlan(s, pos, who).ok;
export function useWear(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: WearFail } {
  const p = wearPlan(s, pos, who), st = mstate(s, who); if (!p.ok) return p;
  if (p.act === 'off') takeOff(s, p.target, who);
  else {
    // 맞춤 갑옷: 한 병력만 입는다. 먼저 입은 병력에게서는 내린다
    if (vcDocOf(s, who) === 'fitted') { for (const o of s.units) if (o !== p.target && o.worn) takeOff(s, o, who); for (const a of s.units) if (a.vcGoal && a.controller === who) a.vcGoal = undefined; }
    const go = p.armors.length ? p.armors : nearestArmors(s, who, p.target.pos, (wearMech(s, who)?.reach ?? 0) + 60).slice(0, 1);
    for (const a of go) { a.vcGoal = { uid: p.target.uid, until: s.time + GIVE_UP, back: a.order, ...(p.act === 'escort' ? { guard: true as const } : {}) }; a.order = { type: 'idle' }; a.targetUid = null; }
    push(s, { kind: 'call', x: p.target.pos.x, y: p.target.pos.y, at: s.time, r: p.target.radius, uid: p.target.uid }); sound(s, 'ready', p.target.pos);
  }
  st.charge = 0; if (who === 'player') st.uses = (st.uses ?? 0) + 1; return { ok: true };
}

/* ───────────── 틱 ───────────── */

export function updateWear(s: BattleState, who: MechanicOwner, dt: number): void {
  for (const a of s.units.slice()) {
    const g = a.vcGoal; if (!g || a.controller !== who || a.hp <= 0) continue;
    const u = s.units.find((x) => x.uid === g.uid && x.hp > 0), stop = () => { a.vcGoal = undefined; if (a.order.type === 'idle') a.order = g.back; };
    if (!u || s.time > g.until || !g.guard && (u.worn?.length ?? 0) >= maxWorn(s, who)) { stop(); continue; }
    if (a.order.type !== 'idle') { a.vcGoal = undefined; continue; } // 달려가는 동안 다른 명령을 받으면 그쪽을 따른다
    const dx = u.pos.x - a.pos.x, dy = u.pos.y - a.pos.y, d = Math.hypot(dx, dy) || 1, reach = a.radius + u.radius + 12;
    if (d <= reach) {
      if (g.guard) { addTakenBuff(s, a, 'vcGuard', ESCORT.sec, -ESCORT.cut); a.vcGoal = undefined; push(s, { kind: 'guard', x: a.pos.x, y: a.pos.y, at: s.time, r: a.radius, uid: a.uid }); }
      else putOn(s, a, u, who);
      continue;
    }
    const k = Math.min(d - reach + 8, RUN * dt) / d; a.pos.x += dx * k; a.pos.y += dy * k; a.facing = Math.atan2(dy, dx); a.turretAngle = a.facing; a.vel.x = 0; a.vel.y = 0; a.targetUid = null; a.runAt = s.time;
  }
  if (!s.worn) return;
  for (const w of s.worn.filter((x) => x.who === who)) {
    const u = s.units.find((x) => x.uid === w.uid && x.hp > 0);
    if (u) { w.x = u.pos.x; w.y = u.pos.y; } else { forget(s, w); stepDown(s, w, w, 0); }
  }
}
export function pruneWear(s: BattleState): void {
  if (s.wearFx) { s.wearFx = s.wearFx.filter((f) => s.time - f.at < (f.sec ?? 0) + 2); if (!s.wearFx.length) s.wearFx = undefined; }
  if (s.glareUntil !== undefined && s.time > s.glareUntil) s.glareUntil = undefined;
}

/* ───────────── 스킬 ───────────── */

/** 받들어 창: 창날의 줄이 앞으로 지나가며 벤다 */
export function presentArms(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'presentArms' }>): void {
  const c = Math.cos(fx.dir), n = Math.sin(fx.dir);
  for (const u of s.units.slice()) {
    if (u.side === fx.side || u.hp <= 0) continue;
    const dx = u.pos.x - fx.pos.x, dy = u.pos.y - fx.pos.y, along = dx * c + dy * n, across = Math.abs(dy * c - dx * n);
    if (along < -u.radius || along > e.length + u.radius || across > e.width / 2 + u.radius) continue;
    damageUnit(s, ctx, u, e.damage * fx.scale, null, 3);
  }
  push(s, { kind: 'lances', x: fx.pos.x, y: fx.pos.y, at: s.time, r: e.width / 2, dir: fx.dir, len: e.length }); addShake(s, 0.12); sound(s, 'thrust', fx.pos); sound(s, 'slash', { x: fx.pos.x + c * e.length * 0.6, y: fx.pos.y + n * e.length * 0.6 });
}
/** 근무 교대: 아군과 적 사이에 빛의 갑옷이 끼어들어 대신 맞는다 */
export function relief(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'relief' }>): number {
  let n = 0;
  for (const u of s.units) { if (u.side !== 'player' || u.hp <= 0 || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue; addTakenBuff(s, u, 'vcRelief', e.sec, -e.cut); u.reliefUntil = s.time + e.sec; n++; }
  push(s, { kind: 'relief', x: at.x, y: at.y, at: s.time, r: e.radius, sec: e.sec }); sound(s, 'suitShift', at); return n;
}
/** 거울 닦기: 눈이 부신 적은 두 번에 한 번 빗맞힌다. 보스는 빗맞히지 않는 대신 느려진다 */
export function blindLight(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'blindLight' }>, scale = 1): void {
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    if (unitById.get(u.defId)?.tags.includes('boss')) { keyedBuff(s, u, 'vcGlare', e.sec * scale, [{ stat: 'moveSpeed', op: 'mul', value: -e.slow }, { stat: 'attackCooldown', op: 'mul', value: e.slow }]); continue; }
    u.glareUntil = Math.max(u.glareUntil ?? 0, s.time + e.sec * scale); s.glareUntil = Math.max(s.glareUntil ?? 0, u.glareUntil);
  }
  push(s, { kind: 'glare', x: at.x, y: at.y, at: s.time, r: e.radius, sec: e.sec }); sound(s, 'shotGlow', at);
}
/** combat.damageUnit 이 부른다: 눈이 부신 적의 공격이 빗나갔는가 */
export function glareMiss(s: BattleState, attackerUid: number): boolean {
  const a = s.units.find((u) => u.uid === attackerUid); if (!a || !((a.glareUntil ?? 0) > s.time)) return false;
  a.glareN = (a.glareN ?? 0) + 1; return a.glareN % 2 === 1;
}

/* ───────────── 궁극기 돌아온 의장대 ───────────── */

export function startReturn(s: BattleState, sp: Extract<UltSpecial, { kind: 'guardReturn' }>, who: MechanicOwner): void {
  const until = s.time + sp.sec; let x = 0, y = 0, n = 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || structure(u)) continue;
    u.dress = { left: u.stats.maxHp * sp.shield, max: u.stats.maxHp * sp.shield, until }; keyedBuff(s, u, 'vcParade', sp.sec, [{ stat: 'moveSpeed', op: 'mul', value: sp.speed }]); x += u.pos.x; y += u.pos.y; n++;
  }
  (s.ultRuns ??= []).push({ kind: 'guardReturn', who, x: n ? x / n : 0, y: n ? y / n : 0, start: s.time, until, radius: sp.radius, burst: sp.burst });
  addShake(s, 0.2); sound(s, 'ult', n ? { x: x / n, y: y / n } : { x: 0, y: 0 });
}
/** combat.damageUnit 이 부른다: 빛의 갑옷이 먼저 막고 남은 피해를 돌려준다 */
export function dressAbsorb(s: BattleState, u: UnitState, dmg: number): number { const d = u.dress!; if (s.time >= d.until) return dmg; const a = Math.min(d.left, dmg); d.left -= a; d.hitAt = s.time; return dmg - a; }
export function stepReturn(s: BattleState, ctx: BattleCtx, r: ReturnRun): boolean {
  if (s.time < r.until) return true;
  let any: Vec2 | null = null;
  for (const u of s.units.slice()) {
    const d = u.dress; if (!d || u.controller !== r.who) continue; u.dress = undefined; if (u.hp <= 0 || d.left <= 0) continue;
    damageArea(s, ctx, 'player', u.pos, r.radius, d.left * r.burst, 1, null, 0, ULT_BOSS_MUL); push(s, { kind: 'burst', x: u.pos.x, y: u.pos.y, at: s.time, r: r.radius * (0.4 + 0.6 * d.left / d.max) }); any = u.pos;
  }
  if (any) { addShake(s, 0.3); sound(s, 'boomBig', any); } return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸우는 병력 가운데 공격이 가장 센 이에게 입힌다. 벗기지는 않는다 */
export function planWear(s: BattleState, who: MechanicOwner): boolean {
  const m = wearMech(s, who); if (!m || mstate(s, who).charge < 1 || !freeArmors(s, who).length) return false;
  const d = vcDocOf(s, who), foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0), close = (u: UnitState, r: number) => foes.some((e) => dist2(e.pos, u.pos) < r * r);
  if (d === 'fitted' && s.worn?.length) return false;
  const power = (u: UnitState) => u.stats.attackDamage / u.stats.attackCooldown;
  const host = s.units.filter((u) => wearable(u) && (d === 'hollow' ? u.hp < u.stats.maxHp * 0.6 : (u.worn?.length ?? 0) < maxWorn(s, who) && !s.units.some((a) => a.vcGoal?.uid === u.uid)) && u.stats.attackDamage > 0 && close(u, 340))
    .sort((a, b) => power(b) - power(a) || a.uid - b.uid)[0];
  return host ? useWear(s, host.pos, who).ok : false;
}
