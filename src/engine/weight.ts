/**
 * 5.106 나디르 (위상 · 거꾸로 걷는 이).
 * - 고유 장치 「들어 올리기」(gravity): recharge 초마다 하나, maxCharges 개까지.
 *    · 내 병력 곁의 땅을 누르면 → 그 둘레(radius)의 적이 hang 초 동안 공중에 뜬다. 뜬 적은 움직이지도 쏘지도 못한다
 *    · 뜬 동안 다시 누르고 reach 안의 땅을 고르면 → 뜬 적을 모두 그 자리로 던진다. 함께 던진 무게가 무거울수록 아프다
 *    · 고르지 않으면 그 자리에 떨어진다 (피해 DROP 배)
 *    · 보스와 길을 따라가는 적은 뜨지 않고 느려진다. 시설은 그대로다
 * - 패시브 「남은 무게」: 떨어진 자리의 적은 HEAVY 초 동안 느려지고 더 아프게 맞는다.
 * - 교리 (패시브 대신): 깊은 우물 · 가벼운 발 · 물수제비.
 * - 스킬: 짓누르기 · 한데 모으기 · 가벼운 몸. 궁극기 「세 번 뒤집히는 하늘」.
 * 떠 있음은 적에게 붙는 상태(UnitState.lofted)이고, 옮김은 매 틱 자리를 고쳐 쓴다. 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { addTakenBuff, fearKind, keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { blockedAt, navOf } from './nav';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type GravMech = Extract<CommanderMechanic, { type: 'gravity' }>;
type Throw = NonNullable<BattleState['gravThrows']>[number];
type FallsRun = Extract<UltRun, { kind: 'threeFalls' }>;

export const VOID = '#7fe9ff';
/** 던져서 닿기까지 */
export const FLIGHT = 0.65;
/** 고르지 않고 떨어질 때의 피해 배율 */
export const DROP = 0.6;
/** 떨어진 자리에서 다치는 둘레 (들어 올린 둘레에 더한다) */
export const SPLASH = 20;
/** 보스 */
export const BOSS = { slow: 0.55, damage: 0.6 };
/** 남은 무게 */
export const HEAVY = { sec: 4, slow: 0.65, taken: 0.15 };
/** 깊은 우물: 떨어지는 순간 둘레의 적을 끌어당긴다 */
export const WELL = { radius: 260, sec: 0.8 };
/** 가벼운 발: 띄울 때 곁의 아군 */
export const LIGHT = { radius: 300, sec: 7, move: 0.25, cooldown: -0.18 };
/** 물수제비: 한 번 더 튀는 거리와 피해 */
export const SKIP = { dist: 140, mul: 0.7 };
/** 뜬 적을 짓누르면 */
export const PRESS_UP = 1.8;
const PULL_SPEED = 300;
const FX_LIFE = 3;

export type NdDoc = 'well' | 'light' | 'skip';
const DOC_OF: Record<string, NdDoc> = { nd_docWell: 'well', nd_docLight: 'light', nd_docSkip: 'skip' };
export const ndDocOf = (s: BattleState, who: MechanicOwner): NdDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'nadir' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function gravMech(s: BattleState, who: MechanicOwner): GravMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'gravity' ? m : null;
}
export const gravCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).gravCharges ?? 0;
export const heldOf = (s: BattleState, who: MechanicOwner = 'player'): NonNullable<MechanicState['gravHeld']> | null => mstate(s, who).gravHeld ?? null;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const byUid = (s: BattleState, uids: number[]): UnitState[] => s.units.filter((u) => u.hp > 0 && uids.includes(u.uid));
/** 무게: 보병 1 · 장갑 2 · 중장 3 */
export const massOf = (u: UnitState): number => { const t = tagsOf(u); return t.includes('heavy') ? 3 : t.includes('armored') ? 2 : 1; };
function pushFx(s: BattleState, f: NonNullable<BattleState['gravFx']>[number]): void {
  const list = (s.gravFx ??= []);
  list.push(f);
  if (list.length > 48) list.shift();
  s.gravOn = true;
}
const inMap = (ctx: BattleCtx, p: Vec2): boolean => p.x >= 0 && p.y >= 0 && p.x <= ctx.mission.map.width && p.y <= ctx.mission.map.height;

/* ───────────── 띄우기 · 떨어뜨리기 ───────────── */

/** 뜨는 적인가 (보스·길 따라가는 적·시설은 아니다) */
export const canLoft = (u: UnitState): boolean => u.side === 'enemy' && !u.riftHeld && !u.lofted && fearKind(u) === 'fear';
function loft(s: BattleState, u: UnitState, sec: number): void {
  u.lofted = { from: s.time, until: s.time + sec };
  u.vel.x = 0; u.vel.y = 0; u.targetUid = null; u.chaseUid = null; u.path = undefined;
  hold(s, u);
  s.gravOn = true;
}
function hold(s: BattleState, u: UnitState): void {
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + 0.12);
  u.cooldown = Math.max(u.cooldown, 0.12);
}
function slow(s: BattleState, u: UnitState, factor: number, sec: number): void {
  if (s.time < u.slowUntil && u.slowFactor < factor) return;
  u.slowFactor = factor; u.slowUntil = s.time + sec;
}
/** 둘레의 적을 띄운다. 돌려주는 값: 뜬 적 */
function loftArea(s: BattleState, at: Vec2, r: number, sec: number): UnitState[] {
  const up: UnitState[] = [];
  for (const e of foesOf(s)) {
    if (dist2(e.pos, at) > (r + e.radius) ** 2) continue;
    if (canLoft(e)) { loft(s, e, sec); up.push(e); }
    else if (!e.lofted && fearKind(e) === 'slow') slow(s, e, BOSS.slow, sec);
  }
  return up;
}
export const impactOf = (m: GravMech, mass: number): number => m.base + m.perMass * Math.min(m.maxMass, mass);

/** 떨어진 자리: 던져진 적과 그 둘레의 적이 함께 다친다 */
function land(s: BattleState, ctx: BattleCtx, t: Throw): void {
  const doc = ndDocOf(s, t.who), at = { x: t.x, y: t.y }, r = t.radius + SPLASH;
  for (const e of foesOf(s)) {
    if (!t.uids.includes(e.uid) && dist2(e.pos, at) > (r + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, t.damage * (isBoss(e) ? BOSS.damage : 1), null, 6);
    if (e.hp > 0 && doc === null && gravMech(s, t.who)) { slow(s, e, HEAVY.slow, HEAVY.sec); addTakenBuff(s, e, 'ndHeavy', HEAVY.sec, HEAVY.taken); }
  }
  pushFx(s, { x: t.x, y: t.y, at: s.time, kind: 'land', r, k: Math.min(1, t.mass / 12) });
  if (doc === 'well') { (s.gravPulls ??= []).push({ x: t.x, y: t.y, r: WELL.radius, until: s.time + WELL.sec }); pushFx(s, { x: t.x, y: t.y, at: s.time, kind: 'pull', r: WELL.radius, k: 1 }); }
  addShake(s, 0.08 + 0.12 * Math.min(1, t.mass / 12));
  sound(s, t.mass >= 8 ? 'boomBig' : 'boomSmall', at);
  if (doc === 'skip' && !t.skipped) {
    const dx = t.x - t.fx, dy = t.y - t.fy, d = Math.hypot(dx, dy);
    const units = byUid(s, t.uids).filter((u) => fearKind(u) === 'fear');
    if (d > 20 && units.length) hurl(s, units, at, { x: t.x + (dx / d) * SKIP.dist, y: t.y + (dy / d) * SKIP.dist }, t.radius, t.damage * SKIP.mul, t.mass, t.who, 0.42, true);
  }
}
/** 뜬 적들을 from 둘레에서 to 둘레로 옮긴다 (모양은 조금 오므린다) */
function hurl(s: BattleState, units: UnitState[], from: Vec2, to: Vec2, radius: number, damage: number, mass: number, who: MechanicOwner, sec: number, skipped = false): void {
  const go = units.map((u) => ({ uid: u.uid, x: u.pos.x, y: u.pos.y, tx: to.x + (u.pos.x - from.x) * 0.7, ty: to.y + (u.pos.y - from.y) * 0.7 }));
  for (const u of units) { u.lofted = { from: skipped ? s.time - 0.12 : u.lofted?.from ?? s.time, until: s.time + sec }; hold(s, u); }
  (s.gravThrows ??= []).push({ who, uids: units.map((u) => u.uid), go, fx: from.x, fy: from.y, x: to.x, y: to.y, at: s.time, land: s.time + sec, radius, damage, mass, skipped });
  pushFx(s, { x: from.x, y: from.y, tx: to.x, ty: to.y, at: s.time, kind: 'throw', r: radius, k: sec });
}

/* ───────────── 고유 장치 ───────────── */

/** 이 자리를 누르면: 띄우는가(lift), 던지는가(throw), 안 되는가(null) */
export function gravTap(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): 'lift' | 'throw' | null {
  const m = gravMech(s, who), h = heldOf(s, who);
  if (!m || !inMap(ctx, pos)) return null;
  if (h) return dist2(h, pos) <= m.reach * m.reach ? 'throw' : null;
  return gravCharges(s, who) >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && foesOf(s).some((e) => fearKind(e) !== null && dist2(e.pos, pos) <= (m.radius + e.radius) ** 2) ? 'lift' : null;
}
export const gravValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => gravTap(s, ctx, pos, who) !== null;

export function useGravity(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = gravMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), h = st.gravHeld;
  if (!h && gravCharges(s, who) < 1) return { ok: false, reason: 'charge' };
  const tap = gravTap(s, ctx, pos, who);
  if (!tap) return { ok: false, reason: 'noTarget' };
  if (tap === 'throw') {
    const up = byUid(s, h!.uids).filter((u) => u.lofted);
    st.gravHeld = undefined;
    if (!up.length) return { ok: true };
    const mass = up.reduce((a, u) => a + massOf(u), 0);
    hurl(s, up, h!, landing(ctx, h!, pos), m.radius, impactOf(m, mass), mass, who, FLIGHT);
    st.gravThrown = (st.gravThrown ?? 0) + 1;
    sound(s, 'suitShift', h!);
    return { ok: true };
  }
  st.gravCharges = gravCharges(s, who) - 1;
  const up = loftArea(s, pos, m.radius, m.hang);
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'lift', r: m.radius, k: m.hang });
  if (up.length) st.gravHeld = { x: pos.x, y: pos.y, from: s.time, until: s.time + m.hang, uids: up.map((u) => u.uid) };
  if (ndDocOf(s, who) === 'light') lighten(s, pos, LIGHT.radius, LIGHT.sec, LIGHT.move, 0, LIGHT.cooldown);
  sound(s, 'suitShift', pos);
  return { ok: true };
}
/** 바위에 떨어지지 않게: 막힌 자리면 온 쪽으로 조금씩 당긴다 */
function landing(ctx: BattleCtx, from: Vec2, to: Vec2): Vec2 {
  const nav = navOf(ctx.mission);
  for (let i = 0; i <= 10; i++) { const p = { x: to.x + (from.x - to.x) * i / 10, y: to.y + (from.y - to.y) * i / 10 }; if (inMap(ctx, p) && !(nav && blockedAt(nav, p))) return p; }
  return { ...from };
}

/** 고유 장치 한 틱 (mechanics) */
export function updateGravity(s: BattleState, ctx: BattleCtx, m: GravMech, who: MechanicOwner): void {
  const st = mstate(s, who), h = st.gravHeld;
  if (st.charge >= 1 && (st.gravCharges ?? 0) < m.maxCharges) { st.gravCharges = (st.gravCharges ?? 0) + 1; st.charge = 0; }
  if (!h || s.time < h.until) return;
  st.gravHeld = undefined;
  const up = byUid(s, h.uids).filter((u) => u.lofted), mass = up.reduce((a, u) => a + massOf(u), 0);
  if (up.length) land(s, ctx, { who, uids: up.map((u) => u.uid), go: [], fx: h.x, fy: h.y, x: h.x, y: h.y, at: s.time, land: s.time, radius: m.radius, damage: impactOf(m, mass) * DROP, mass, skipped: true });
}
/** 한 틱 (mechanics, 누가 띄웠든): 뜬 적 묶기 · 던진 적 옮기기 · 끌어당기기 */
export function updateLofted(s: BattleState, ctx: BattleCtx, dt: number): void {
  // 거꾸로 선 탑: 둘레의 적이 늘 조금 느리다
  if (Math.floor(s.time / 0.25) !== Math.floor((s.time - dt) / 0.25)) for (const u of s.units) {
    const g = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId)?.gravAura : undefined;
    if (g) for (const e of foesOf(s)) if (!isStructure(e) && dist2(e.pos, u.pos) <= (g.radius + e.radius) ** 2) slow(s, e, 1 - g.slow, 0.4);
  }
  if (!s.gravOn) return;
  const nav = navOf(ctx.mission);
  if (s.gravThrows?.length) {
    const done: Throw[] = [];
    for (const t of s.gravThrows) {
      const k = Math.min(1, (s.time - t.at) / Math.max(0.01, t.land - t.at)), e = k * k * (3 - 2 * k);
      for (const g of t.go) {
        const u = s.units.find((q) => q.uid === g.uid);
        if (!u || u.hp <= 0) continue;
        u.pos.x = g.x + (g.tx - g.x) * e; u.pos.y = g.y + (g.ty - g.y) * e; u.path = undefined;
        if (k >= 1 && (!inMap(ctx, u.pos) || (nav && blockedAt(nav, u.pos)))) { u.pos.x = t.x; u.pos.y = t.y; }
      }
      if (k >= 1) done.push(t);
    }
    if (done.length) { s.gravThrows = s.gravThrows.filter((t) => !done.includes(t)); for (const t of done) land(s, ctx, t); }
  }
  for (const u of s.units) {
    if (!u.lofted) continue;
    if (s.time >= u.lofted.until) { u.lofted = undefined; continue; }
    hold(s, u);
  }
  if (s.gravPulls?.length) {
    for (const p of s.gravPulls) for (const e of foesOf(s)) {
      const d = Math.sqrt(dist2(e.pos, p));
      if (d > p.r || d < 34 || e.lofted || fearKind(e) !== 'fear') continue;
      const q = Math.min(d - 30, PULL_SPEED * dt), to = { x: e.pos.x + ((p.x - e.pos.x) / d) * q, y: e.pos.y + ((p.y - e.pos.y) / d) * q };
      if (nav && blockedAt(nav, to)) continue;
      e.pos.x = to.x; e.pos.y = to.y; e.path = undefined;
    }
    s.gravPulls = s.gravPulls.filter((p) => s.time < p.until);
  }
  if (s.gravFx?.length && s.time - s.gravFx[0].at > FX_LIFE) s.gravFx = s.gravFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 짓누르기: 피해와 느려짐. 떠 있는 적은 PRESS_UP 배 */
export function gravPress(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'gravPress' }>, scale = 1): void {
  for (const f of foesOf(s)) {
    if (dist2(f.pos, at) > (e.radius + f.radius) ** 2) continue;
    damageUnit(s, ctx, f, e.damage * scale * (f.lofted ? PRESS_UP : 1), null, 6);
    if (f.hp > 0 && !f.lofted && !isStructure(f)) slow(s, f, 1 - e.slow, e.duration);
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'press', r: e.radius, k: 1 });
  addShake(s, 0.1);
  sound(s, 'boomSmall', at);
}
/** 한데 모으기: sec 초 동안 가운데로 끌어당긴다 */
export function gravPull(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'gravPull' }>, scale = 1): void {
  for (const f of foesOf(s)) if (dist2(f.pos, at) <= (e.radius + f.radius) ** 2) { damageUnit(s, ctx, f, e.damage * scale, null, 6); if (fearKind(f) === 'slow') slow(s, f, BOSS.slow, e.duration); }
  (s.gravPulls ??= []).push({ x: at.x, y: at.y, r: e.radius, until: s.time + e.duration });
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'pull', r: e.radius, k: e.duration });
  sound(s, 'suitShift', at);
}
/** 가벼운 몸: 아군의 이동·받는 피해 */
export function lighten(s: BattleState, at: Vec2, r: number, sec: number, move: number, guard: number, cooldown = 0): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (r + u.radius) ** 2) continue;
    keyedBuff(s, u, cooldown ? 'ndLightFoot' : 'ndLight', sec, [{ stat: 'moveSpeed', op: 'mul', value: move }, ...(cooldown ? [{ stat: 'attackCooldown' as const, op: 'mul' as const, value: cooldown }] : [])]);
    if (guard) addTakenBuff(s, u, 'ndLightGuard', sec, -guard);
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'light', r, k: 1 });
}

/* ───────────── 궁극기 세 번 뒤집히는 하늘 ───────────── */

const UP = 0.35;
export function startFalls(s: BattleState, sp: Extract<UltSpecial, { kind: 'threeFalls' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'threeFalls', who, x: pos.x, y: pos.y, start: s.time, until: s.time + 0.3 + sp.falls * sp.every + 0.1, next: s.time + 0.3 + sp.every, rise: s.time + 0.3, every: sp.every, n: 0, falls: sp.falls, reach: sp.reach, damage: sp.damage, last: sp.last, bossMul: sp.bossMul });
  s.gravOn = true;
  sound(s, 'boomBig', pos);
}
/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepFalls(s: BattleState, ctx: BattleCtx, r: FallsRun): boolean {
  if (r.n < r.falls && s.time >= r.rise) {
    r.rise = 1e9;
    loftArea(s, r, r.reach, r.next - s.time);
    pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'rise', r: r.reach, k: r.every });
  }
  if (r.n < r.falls && s.time >= r.next) {
    r.n++;
    const last = r.n >= r.falls;
    for (const e of foesOf(s)) if (dist2(e.pos, r) <= (r.reach + e.radius) ** 2) damageUnit(s, ctx, e, (last ? r.last : r.damage) * (isBoss(e) ? r.bossMul : 1), null, 6);
    pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'fall', r: r.reach, k: last ? 1 : 0.6 });
    addShake(s, last ? 0.32 : 0.18);
    sound(s, 'boomBig', { x: r.x, y: r.y });
    r.rise = s.time + UP; r.next += r.every;
  }
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 적이 가장 뭉친 자리 */
function densest(list: UnitState[], r: number): { at: Vec2; w: number } | null {
  let best: { at: Vec2; w: number } | null = null;
  for (const c of list) { const near = list.filter((f) => dist2(f.pos, c.pos) <= r * r), w = near.reduce((a, f) => a + massOf(f), 0); if (!best || w > best.w) best = { at: { x: near.reduce((a, f) => a + f.pos.x, 0) / near.length, y: near.reduce((a, f) => a + f.pos.y, 0) / near.length }, w }; }
  return best;
}
/** 무게 4 넘게 뭉친 적을 띄우고, 닿는 곳에 다른 무리가 있으면 그 위로, 없으면 내 병력 앞으로 던진다 */
export function planGravity(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = gravMech(s, who);
  if (!m) return false;
  const h = heldOf(s, who), mine = troops(s, who);
  if (h) {
    if (s.time - h.from < 0.5) return false;
    const spot = densest(foesOf(s).filter((f) => !f.lofted && fearKind(f) !== null && dist2(f.pos, h) <= (m.reach * 0.95) ** 2), m.radius);
    if (spot) return useGravity(s, ctx, spot.at, who).ok;
    const u = [...mine].sort((a, b) => dist2(a.pos, h) - dist2(b.pos, h))[0];
    if (!u) return false;
    const d = Math.sqrt(dist2(u.pos, h)), k = d < 1 ? 0 : Math.min(m.reach * 0.9, Math.max(0, d - 90)) / d;
    return useGravity(s, ctx, { x: h.x + (u.pos.x - h.x) * k, y: h.y + (u.pos.y - h.y) * k }, who).ok;
  }
  if (gravCharges(s, who) < 1 || mine.length < 2) return false;
  const spot = densest(foesOf(s).filter((f) => canLoft(f) && mine.some((u) => dist2(u.pos, f.pos) <= 380 * 380)), m.radius);
  return !!spot && spot.w >= 4 && useGravity(s, ctx, spot.at, who).ok;
}
