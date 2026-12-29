/**
 * 5.195 모스 (파수대 · 자리를 바꾸는 방패, 영웅형).
 * - 고유 장치 「자리 바꾸기」(placeSwap): 누른 곳 곁의 아군 하나와 모스가 자리를 맞바꾼다. 도착한 자리 둘레의 적은 다치고 기절한다. 빠져나온 아군은 체력을 되찾는다.
 * - 패시브 「앞에 선 이」: 둘레 아군이 받는 피해 일부를 모스가 대신, 그것도 줄여서 받는다 (standIn, combat.damageUnit 이 부른다).
 * - 교리 (패시브 대신): 돌아오는 걸음(back) · 두 번 바꾸기(two) · 무거운 발(heavy).
 * - 스킬: 이리 와(comeHere) · 돌 던지기(boulder) · 불러들이기(gatherUp). 궁극기 「모두의 앞에」(beforeAll). 부관 「돌 던지기」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, taunt } from './combat';
import { farthest } from './dash';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { ULT_BOSS_MUL } from './ultPower';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, SwapFx, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type SwapMech = Extract<CommanderMechanic, { type: 'placeSwap' }>;
type FrontRun = Extract<UltRun, { kind: 'beforeAll' }>;

export const MS_HERO = 'ms_hero';
/** 앞에 선 이: 닿는 거리 · 대신 받는 몫 · 모스가 실제로 입는 비율 · 이보다 체력이 적으면 쉰다 */
export const STAND = { radius: 170, share: 0.3, take: 0.6, rest: 0.15 };
/** 자리를 바꾼 뒤 모스가 단단해지는 시간 · 받는 피해 */
export const BRACE = { sec: 3, guard: 0.3 };
/** 교리 */
export const BACK = { after: 4 };
export const HEAVY = { radius: 1.35, damage: 3, taunt: 3 };
/** 떨어진 바위가 가려 주는 거리 (피해 원 밖으로) · 궁극기 피해 한 번의 상한 */
export const COVER = 30;
export const GIVE_CAP = { foe: 700, boss: 1600 };

export type MsDoc = 'back' | 'two' | 'heavy';
const DOC_OF: Record<string, MsDoc> = { ms_docBack: 'back', ms_docTwo: 'two', ms_docHeavy: 'heavy' };
export const msDocOf = (s: BattleState, who: MechanicOwner): MsDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'mos' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
export function swapMech(s: BattleState, who: MechanicOwner): SwapMech | null { const m = mechanicOf(s, who); return m?.type === 'placeSwap' ? m : null; }

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld);
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !tagsOf(u).includes('structure'));
const growth = (h: UnitState | undefined): number => { const base = unitById.get(MS_HERO)?.stats.attackDamage; return h && base ? Math.max(1, Math.min(2.2, h.stats.attackDamage / base)) : 1; };
const free = (ctx: BattleCtx, p: Vec2): boolean => { const nav = navOf(ctx.mission); return !nav || !blockedAt(nav, p); };
export function pushSwap(s: BattleState, f: SwapFx): void { (s.swapFx ??= []).push(f); }
function halt(s: BattleState, e: UnitState, sec: number): void {
  if (e.hp <= 0 || e.stats.moveSpeed <= 0) return;
  if (isBoss(e)) { e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, 0.7); e.slowUntil = Math.max(e.slowUntil, s.time + sec); return; }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec); e.cooldown = Math.max(e.cooldown, sec); e.vel.x = 0; e.vel.y = 0;
}
/** 옮겨 세운다. 지킬 자리(post)도 새 자리로 바꾼다 (안 바꾸면 옛 자리로 걸어 돌아간다) */
function put(u: UnitState, p: Vec2): void { u.pos = { ...p }; u.post = { ...p }; u.chaseUid = null; u.path = undefined; u.vel.x = 0; u.vel.y = 0; u.leapFrom = undefined; }
const mend = (u: UnitState, part: number): void => { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * part); };

/* ───────────── 자리 바꾸기 ───────────── */

/** 자리를 바꿀 수 있는 아군: 다른 규칙이 붙잡고 있는 병력은 뺀다 */
const movable = (u: UnitState): boolean => u.stats.moveSpeed > 0 && !u.riftHeld && !u.dashing && !(u.passage && u.tunnelTo) && u.order.type !== 'followPath';
/** 누른 곳 곁(pickRadius)의 아군 가운데 가장 가까운 하나 */
export function swapTarget(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  const m = swapMech(s, who), h = heroUnit(s, who); if (!m || !h) return null;
  let best: UnitState | null = null, bd = Infinity;
  for (const u of alliesOf(s)) { if (u.uid === h.uid || !movable(u)) continue; const d = Math.sqrt(dist2(u.pos, pos)) - u.radius; if (d <= m.pickRadius && d < bd) { bd = d; best = u; } }
  return best;
}
/** 지금 쓸 수 있는 횟수 (두 번 바꾸기 교리면 하나를 더 모아 둔다) */
export const swapsLeft = (s: BattleState, who: MechanicOwner = 'player'): number => { const st = mstate(s, who); return (st.charge >= 1 ? 1 : 0) + (st.swapSpare ?? 0); };
export const swapValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => swapsLeft(s, who) > 0 && !!swapTarget(s, pos, who);
export const landRadius = (s: BattleState, m: SwapMech, who: MechanicOwner): number => m.radius * (msDocOf(s, who) === 'heavy' ? HEAVY.radius : 1);

const brace = (s: BattleState, h: UnitState): void => keyedBuff(s, h, 'msBrace', BRACE.sec, [{ stat: 'damageTaken', op: 'mul', value: -BRACE.guard }]);
/** 모스가 내려선 자리: 둘레의 적이 다치고 기절한다 */
function land(s: BattleState, ctx: BattleCtx, m: SwapMech, h: UnitState, who: MechanicOwner): void {
  const heavy = msDocOf(s, who) === 'heavy', r = landRadius(s, m, who);
  for (const e of foesOf(s)) {
    if (dist2(e.pos, h.pos) > (r + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, m.damage * growth(h) * (heavy ? HEAVY.damage : 1), h.uid, 8);
    if (e.hp <= 0) continue; halt(s, e, m.stun); if (heavy) taunt(s, e, h, HEAVY.taunt);
  }
  brace(s, h);
  pushSwap(s, { kind: 'land', x: h.pos.x, y: h.pos.y, at: s.time, r, uid: h.uid });
  addShake(s, 0.1); sound(s, 'slam', h.pos);
}
export function useSwap(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; uid: number } | { ok: false; reason: 'none' | 'charge' | 'noTarget' | 'noTitan' } {
  const m = swapMech(s, who); if (!m) return { ok: false, reason: 'none' };
  const h = heroUnit(s, who); if (!h) return { ok: false, reason: 'noTitan' };
  const st = mstate(s, who); if (!swapsLeft(s, who)) return { ok: false, reason: 'charge' };
  const u = swapTarget(s, pos, who); if (!u) return { ok: false, reason: 'noTarget' };
  // 모아 둔 것부터 쓰면 막대가 차던 만큼이 남는다
  if (st.swapSpare) st.swapSpare = 0; else st.charge = 0;
  st.swaps = (st.swaps ?? 0) + 1;
  const a = { ...h.pos }, b = { ...u.pos }; // a: 모스가 있던 곳, b: 아군이 있던 곳
  put(h, free(ctx, b) ? b : farthest(ctx, a, b)); put(u, a);
  h.order = { type: 'idle' }; h.targetUid = null; u.targetUid = null; u.slowUntil = Math.min(u.slowUntil, s.time);
  if (Math.hypot(b.x - a.x, b.y - a.y) > 1) { h.facing = Math.atan2(b.y - a.y, b.x - a.x); h.turretAngle = h.facing; }
  mend(u, m.heal);
  // 이 아군을 노리던 적은 이제 모스를 본다
  for (const e of foesOf(s)) if (e.targetUid === u.uid) e.targetUid = h.uid;
  pushSwap(s, { kind: 'swap', x: a.x, y: a.y, x2: h.pos.x, y2: h.pos.y, at: s.time, r: u.radius, uid: u.uid });
  sound(s, 'leap', a);
  land(s, ctx, m, h, who);
  st.swapBack = msDocOf(s, who) === 'back' ? { at: s.time + BACK.after, x: a.x, y: a.y } : undefined;
  return { ok: true, uid: u.uid };
}
/** 한 틱 (mechanics): 충전 · 돌아오는 걸음 */
export function updateSwap(s: BattleState, ctx: BattleCtx, m: SwapMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who), h = heroUnit(s, who);
  if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / m.recharge);
  if (st.charge >= 1 && !st.swapSpare && msDocOf(s, who) === 'two') { st.swapSpare = 1; st.charge = 0; }
  const b = st.swapBack; if (!b) return;
  if (!h) { st.swapBack = undefined; return; }
  if (s.time < b.at) return;
  st.swapBack = undefined; const from = { ...h.pos };
  put(h, free(ctx, b) ? b : farthest(ctx, from, b)); h.order = { type: 'idle' }; h.targetUid = null;
  pushSwap(s, { kind: 'swap', x: from.x, y: from.y, x2: h.pos.x, y2: h.pos.y, at: s.time, r: h.radius });
  land(s, ctx, m, h, who);
}

/* ───────────── 대신 받기 ───────────── */

export const frontRun = (s: BattleState): FrontRun | undefined => s.ultRuns?.find((r): r is FrontRun => r.kind === 'beforeAll');
/** 받는 피해 (combat.damageUnit): 모스가 대신 받고 남은 피해를 돌려준다 */
export function standIn(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): number {
  if (dmg <= 0 || u.side !== 'player') return dmg;
  const run = frontRun(s), front = run ? s.units.find((x) => x.uid === run.uid && x.hp > 0) : undefined;
  if (front) {
    // 모두의 앞에: 그동안 모스는 쓰러지지 않는다
    if (u.uid === front.uid) return Math.min(dmg, Math.max(0, front.hp + front.shield - 1));
    if (tagsOf(u).includes('structure')) return dmg;
    run!.bank += dmg; link(s, u, front, 0.35);
    damageUnit(s, ctx, front, dmg * run!.take, null, 0);
    return 0;
  }
  if (u.defId === MS_HERO || tagsOf(u).includes('structure')) return dmg;
  for (const who of ['player', 'allyAI'] as const) {
    if (!swapMech(s, who) || msDocOf(s, who)) continue;
    const h = heroUnit(s, who); if (!h || h.uid === u.uid || h.hp < h.stats.maxHp * STAND.rest || dist2(h.pos, u.pos) > (STAND.radius + u.radius) ** 2) continue;
    const part = dmg * STAND.share; link(s, u, h, 0.5);
    damageUnit(s, ctx, h, part * STAND.take, null, 0);
    return dmg - part;
  }
  return dmg;
}
/** 대신 받는 줄 (그림만, 병력마다 뜸하게) */
function link(s: BattleState, u: UnitState, h: UnitState, gap: number): void {
  if (s.time - (u.stoodAt ?? -9) < gap) return; u.stoodAt = s.time;
  pushSwap(s, { kind: 'take', x: u.pos.x, y: u.pos.y, x2: h.pos.x, y2: h.pos.y, at: s.time, r: u.radius, uid: u.uid });
}

/* ───────────── 스킬 ───────────── */

/** 이리 와: 둘레의 적이 모스만 노리고, 모스는 덜 맞는다 */
export function comeHere(s: BattleState, h: UnitState, e: Extract<Effect, { kind: 'comeHere' }>): number {
  let n = 0;
  for (const f of foesOf(s)) if (dist2(f.pos, h.pos) <= (e.radius + f.radius) ** 2) { taunt(s, f, h, e.sec); n++; }
  keyedBuff(s, h, 'msCome', e.sec, [{ stat: 'damageTaken', op: 'mul', value: -e.guard }]);
  pushSwap(s, { kind: 'come', x: h.pos.x, y: h.pos.y, at: s.time, r: e.radius, uid: h.uid });
  addShake(s, 0.05); sound(s, 'drum', h.pos);
  return n;
}
/** 돌 던지기: 바위가 떨어져 다치게 하고, 남은 바위가 곁의 아군을 가려 준다 */
export function boulder(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'boulder' }>, h: UnitState | undefined, scale = 1): void {
  for (const f of foesOf(s)) if (dist2(f.pos, at) <= (e.radius + f.radius) ** 2) { damageUnit(s, ctx, f, e.damage * scale * growth(h), h?.uid ?? null, 10); halt(s, f, e.stun); }
  (s.boulders ??= []).push({ x: at.x, y: at.y, r: e.radius + COVER, at: s.time, until: s.time + e.sec, guard: e.guard });
  pushSwap(s, { kind: 'rock', x: at.x, y: at.y, x2: h?.pos.x, y2: h?.pos.y, at: s.time, r: e.radius });
  if (h) { h.facing = Math.atan2(at.y - h.pos.y, at.x - h.pos.x); h.turretAngle = h.facing; }
  addShake(s, 0.1); sound(s, 'slam', at);
}
/** 불러들이기: 누른 곳의 아군을 모스 곁으로 데려온다 */
export function gatherUp(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'gatherUp' }>, h: UnitState, scale = 1): number {
  const list = alliesOf(s).filter((u) => u.uid !== h.uid && movable(u) && dist2(u.pos, at) <= (e.radius + u.radius) ** 2);
  const back = h.facing + Math.PI; // 모스의 등 뒤에서부터 둥글게
  list.forEach((u, i) => {
    const from = { ...u.pos }, ring = Math.floor(i / 8), k = i % 8, a = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.72, r = h.radius + 26 + ring * 34 + u.radius;
    const want = { x: h.pos.x + Math.cos(a) * r, y: h.pos.y + Math.sin(a) * r };
    put(u, free(ctx, want) ? want : farthest(ctx, h.pos, want)); u.targetUid = null; u.slowUntil = Math.min(u.slowUntil, s.time);
    if (u.order.type !== 'idle') u.order = { type: 'idle' };
    mend(u, e.heal * scale);
    pushSwap(s, { kind: 'swap', x: from.x, y: from.y, x2: u.pos.x, y2: u.pos.y, at: s.time, r: u.radius, uid: u.uid });
  });
  pushSwap(s, { kind: 'gather', x: at.x, y: at.y, x2: h.pos.x, y2: h.pos.y, at: s.time, r: e.radius });
  sound(s, 'upgrade', h.pos);
  return list.length;
}

/* ───────────── 궁극기 모두의 앞에 ───────────── */

export function startFront(s: BattleState, sp: Extract<UltSpecial, { kind: 'beforeAll' }>, who: MechanicOwner): void {
  const h = heroUnit(s, who); if (!h) return;
  mend(h, sp.heal);
  (s.ultRuns ??= []).push({ kind: 'beforeAll', who, uid: h.uid, x: h.pos.x, y: h.pos.y, start: s.time, until: s.time + sp.duration, take: sp.take, give: sp.give, min: sp.min, radius: sp.radius * Math.max(1, s.areaMul?.[who] ?? 1), bank: 0 });
  pushSwap(s, { kind: 'come', x: h.pos.x, y: h.pos.y, at: s.time, r: sp.radius, uid: h.uid });
  addShake(s, 0.12); sound(s, 'ult', h.pos);
}
export function stepFront(s: BattleState, ctx: BattleCtx, r: FrontRun): boolean {
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (!h) return false;
  r.x = h.pos.x; r.y = h.pos.y;
  if (s.time < r.until) return true;
  // 받아 둔 피해를 둘레의 적에게 돌려준다
  const d = Math.max(r.min, r.bank * r.give);
  for (const e of foesOf(s)) if (dist2(e.pos, h.pos) <= (r.radius + e.radius) ** 2) { damageUnit(s, ctx, e, isBoss(e) ? Math.min(GIVE_CAP.boss, d) * ULT_BOSS_MUL : Math.min(GIVE_CAP.foe, d), h.uid, 99); halt(s, e, 1); }
  brace(s, h);
  pushSwap(s, { kind: 'give', x: h.pos.x, y: h.pos.y, at: s.time, r: r.radius, uid: h.uid });
  addShake(s, 0.25); sound(s, 'boomBig', h.pos);
  return false;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

/** 남은 바위와 연출 기록 (장치가 없어도 돈다: 부관 돌 던지기) */
export function updateBoulders(s: BattleState): void {
  if (s.swapFx) { s.swapFx = s.swapFx.filter((f) => s.time - f.at < 3); if (!s.swapFx.length) s.swapFx = undefined; }
  if (!s.boulders) return;
  s.boulders = s.boulders.filter((b) => b.until > s.time); if (!s.boulders.length) { s.boulders = undefined; return; }
  for (const b of s.boulders) for (const u of alliesOf(s)) if (dist2(u.pos, b) <= (b.r + u.radius) ** 2 && !u.buffs.some((x) => x.key === 'msCover' && x.until > s.time + 0.2)) keyedBuff(s, u, 'msCover', 0.5, [{ stat: 'damageTaken', op: 'mul', value: -b.guard }]);
}
/** 다쳐서 위험한 아군을 구한다. 다친 아군이 없으면 적이 몰린 앞줄의 아군과 바꿔 기절시킨다 */
export function planSwap(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = swapMech(s, who), h = heroUnit(s, who); if (!m || !h || !swapsLeft(s, who) || h.hp < h.stats.maxHp * 0.35) return false;
  const foes = foesOf(s), near = (p: Vec2, r: number) => foes.reduce((n, e) => n + (dist2(e.pos, p) <= (r + e.radius) ** 2 ? 1 : 0), 0);
  let best: UnitState | null = null, bv = 0; const r = landRadius(s, m, who), here = near(h.pos, r);
  for (const u of alliesOf(s)) {
    if (u.uid === h.uid || !movable(u) || tagsOf(u).includes('air')) continue;
    const n = near(u.pos, r); if (!n) continue;
    const hurt = u.hp / u.stats.maxHp, v = (hurt < 0.4 && s.time - (u.hurtAt ?? -9) < 1.5 ? 3 + Math.min(4, u.stats.maxHp / 300) : 0) + (n - here >= 3 ? n - here : 0);
    if (v > bv) { bv = v; best = u; }
  }
  return best ? useSwap(s, ctx, best.pos, who).ok : false;
}
/** 불러들이기를 어디에 쓸까 (autoplay): 모스에게서 떨어져 크게 다친 아군이 셋 넘게 모인 곳 */
export function gatherSpot(s: BattleState, h: UnitState, radius: number): Vec2 | null {
  const hurt = alliesOf(s).filter((u) => u.uid !== h.uid && u.controller === h.controller && movable(u) && u.hp < u.stats.maxHp * 0.5 && dist2(u.pos, h.pos) > 160 * 160);
  let best: UnitState | null = null, bn = 2;
  for (const c of hurt) { const n = hurt.filter((u) => dist2(u.pos, c.pos) <= radius * radius).length; if (n > bn) { bn = n; best = c; } }
  return best ? { ...best.pos } : null;
}
