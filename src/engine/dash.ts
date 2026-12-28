/**
 * 5.192 라훈 (폭풍족 · 멈추지 않는 창, 영웅형).
 * - 고유 장치 「질주」(boltDash): duration 초 동안 라훈이 적 사이를 저절로 내달린다. 스친 적마다 번개 피해. 달리는 동안 덜 맞고 느려지지 않는다.
 *    · 달리는 중에 다시 누르면 그 자리에 멈추며 벼락을 터뜨린다. 시간이 다 되어도 터진다. 스친 횟수가 많을수록 세다.
 * - 패시브 「달리는 기세」: 움직인 거리만큼 쌓이고, 멈춰 서 있으면 조금씩 사라진다. 쌓인 만큼 공격력이 오르고 덜 맞는다.
 * - 교리 (패시브 대신): 긴 질주(long) · 벼락 착지(land) · 함께 달리기(pack).
 * - 스킬: 투창(javelin) · 번개 걸음(boltStep) · 소식이요!(goodNews). 궁극기 「벼락이 되어」(twelveCross). 부관 「투창」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { refreshUnitStats } from './stats';
import { pushStorm, takeVolt, voltArc } from './storm';
import type { BattleState, BoltDash, CommanderMechanic, Effect, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type DashMech = Extract<CommanderMechanic, { type: 'boltDash' }>;
type CrossRun = Extract<UltRun, { kind: 'twelveCross' }>;

export const RH_HERO = 'rh_hero';
/** 스치는 폭(몸 밖으로) · 같은 적을 다시 스치기까지 · 출발한 곳에서 벗어나지 않는 거리 · 다음 적을 찾는 거리 · 적을 지나쳐 더 가는 거리 */
export const RUN = { width: 24, again: 0.5, leash: 460, seek: 440, past: 64, guard: 0.5, boss: 0.6 };
/** 달리는 기세: 한 겹에 드는 거리 · 최대 · 겹마다 공격력 · 겹마다 받는 피해 · 이만큼 멈춰 있으면 · 한 겹씩 사라지는 간격 */
export const PACE = { travel: 90, max: 10, attack: 0.03, guard: 0.015, still: 4, step: 1 };
/** 교리 */
export const LONG = { extra: 5, graze: 0.85 };
export const LAND = { cut: 3, damage: 1.9, radius: 1.35, stun: 1.4 };
export const PACK = { reach: 200, sec: 4, speed: 0.3, haste: 0.2 };
const PACE_KEY = 'rhPace', RUN_KEY = 'rhRun';

export type RhDoc = 'long' | 'land' | 'pack';
const DOC_OF: Record<string, RhDoc> = { rh_docLong: 'long', rh_docLand: 'land', rh_docPack: 'pack' };
export const rhDocOf = (s: BattleState, who: MechanicOwner): RhDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'rahun' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function dashMech(s: BattleState, who: MechanicOwner): DashMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'boltDash' ? m : null;
}
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld);
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !tagsOf(u).includes('structure'));
const seg2 = (p: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2;
};
/** 라훈이 자란 만큼 번개도 세진다 */
const growth = (h: UnitState | undefined): number => { const base = unitById.get(RH_HERO)?.stats.attackDamage; return h && base ? Math.max(1, Math.min(2.2, h.stats.attackDamage / base)) : 1; };
function halt(s: BattleState, e: UnitState, sec: number): void {
  if (e.hp <= 0 || e.stats.moveSpeed <= 0) return;
  if (isBoss(e)) { e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, 0.7); e.slowUntil = Math.max(e.slowUntil, s.time + sec); return; }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec); e.cooldown = Math.max(e.cooldown, sec); e.vel.x = 0; e.vel.y = 0;
}
function slow(s: BattleState, e: UnitState, amount: number, sec: number): void {
  if (e.stats.moveSpeed <= 0 || (e.slowFactor === 0 && e.slowUntil > s.time)) return; // 기절한 적의 기절을 늘리지 않는다
  e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, 1 - amount * (isBoss(e) ? 0.5 : 1)); e.slowUntil = Math.max(e.slowUntil, s.time + sec);
}
const bounded = (ctx: BattleCtx, p: Vec2): Vec2 => { const { width, height } = ctx.mission.map; return { x: Math.max(20, Math.min(width - 20, p.x)), y: Math.max(20, Math.min(height - 20, p.y)) }; };
const free = (ctx: BattleCtx, p: Vec2): boolean => { const nav = navOf(ctx.mission); return !nav || !blockedAt(nav, p); };
/** 멈춘 자리를 지킬 자리로 삼는다 (안 바꾸면 떠난 자리로 걸어 돌아간다) */
const settle = (h: UnitState): void => { h.post = { ...h.pos }; h.chaseUid = null; };
/** a 에서 b 로 가는 길에서 설 수 있는 가장 먼 자리 */
export function farthest(ctx: BattleCtx, a: Vec2, b: Vec2): Vec2 {
  for (let k = 20; k > 0; k--) { const p = { x: a.x + (b.x - a.x) * k / 20, y: a.y + (b.y - a.y) * k / 20 }; if (free(ctx, p)) return p; }
  return { ...a };
}

/* ───────────── 질주 ───────────── */

export const dashOf = (s: BattleState, who: MechanicOwner = 'player'): BoltDash | undefined => s.dashes?.find((d) => d.who === who);
export const dashSec = (s: BattleState, m: DashMech, who: MechanicOwner): number => { const d = rhDocOf(s, who); return m.duration + (d === 'long' ? LONG.extra : d === 'land' ? -LAND.cut : 0); };
/** 지금 멈추면 터질 벼락의 피해 */
export const stopDamage = (s: BattleState, m: DashMech, d: BoltDash): number => Math.round((m.stopBase + m.stopPer * Math.min(m.stopMax, d.n)) * (rhDocOf(s, d.who) === 'land' ? LAND.damage : 1) * growth(heroUnit(s, d.who)));

export function useDash(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; did: 'run' | 'stop' } | { ok: false; reason: 'none' | 'charge' | 'noTitan' } {
  const m = dashMech(s, who), st = mstate(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const h = heroUnit(s, who);
  if (!h) return { ok: false, reason: 'noTitan' };
  const on = dashOf(s, who);
  if (on) { stopDash(s, ctx, m, on); return { ok: true, did: 'stop' }; }
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  st.charge = 0; st.dashes = (st.dashes ?? 0) + 1;
  (s.dashes ??= []).push({ who, uid: h.uid, at: s.time, until: s.time + dashSec(s, m, who), home: { ...h.pos }, goal: null, n: 0, last: -1, hit: {}, safe: { ...h.pos }, trail: [{ x: h.pos.x, y: h.pos.y, at: s.time }] });
  pushStorm(s, { kind: 'charge', x: h.pos.x, y: h.pos.y, at: s.time, r: h.radius, uid: h.uid });
  addShake(s, 0.06); sound(s, 'leap', h.pos);
  return { ok: true, did: 'run' };
}
/** 멈추며 벼락을 터뜨린다 */
export function stopDash(s: BattleState, ctx: BattleCtx, m: DashMech, d: BoltDash): void {
  s.dashes = s.dashes?.filter((x) => x !== d);
  if (!s.dashes?.length) s.dashes = undefined;
  const h = s.units.find((u) => u.uid === d.uid && u.hp > 0);
  if (!h) return;
  if (!free(ctx, h.pos)) h.pos = { ...d.safe };
  h.path = undefined; h.vel.x = 0; h.vel.y = 0; h.cooldown = 0; h.dashing = undefined;
  h.order = { type: 'idle' }; settle(h);
  h.buffs = h.buffs.filter((b) => b.key !== RUN_KEY);
  const land = rhDocOf(s, d.who) === 'land', r = m.stopRadius * (land ? LAND.radius : 1), dmg = stopDamage(s, m, d);
  for (const e of foesOf(s)) if (dist2(e.pos, h.pos) <= (r + e.radius) ** 2) { damageUnit(s, ctx, e, dmg, h.uid, 10); halt(s, e, land ? LAND.stun : m.stopStun); }
  pushStorm(s, { kind: 'bolt', x: h.pos.x, y: h.pos.y, at: s.time, r: r * 0.55, k: d.n });
  pushStorm(s, { kind: 'burst', x: h.pos.x, y: h.pos.y, at: s.time, r, k: Math.min(1, d.n / m.stopMax) });
  const st = mstate(s, d.who); st.dashBest = Math.max(st.dashBest ?? 0, d.n);
  addShake(s, 0.12); sound(s, 'zap', h.pos); sound(s, 'slam', h.pos);
}
/** 다음에 스칠 적: 방금 스치지 않은 가장 가까운 적. 하나뿐이면 그 적을 되돌아 지난다 */
function nextGoal(s: BattleState, ctx: BattleCtx, h: UnitState, d: BoltDash): Vec2 | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const e of foesOf(s)) {
    if (dist2(e.pos, d.home) > (RUN.leash + e.radius) ** 2) continue;
    const q = Math.sqrt(dist2(e.pos, h.pos)); if (q > RUN.seek + e.radius) continue;
    const w = q + (s.time - (d.hit[e.uid] ?? -9) < 1.6 ? 400 : 0) + (e.uid === d.last ? 200 : 0);
    if (w < bd) { bd = w; best = e; }
  }
  if (!best) return null;
  const dx = best.pos.x - h.pos.x, dy = best.pos.y - h.pos.y, l = Math.hypot(dx, dy), ux = l > 1 ? dx / l : Math.cos(h.facing), uy = l > 1 ? dy / l : Math.sin(h.facing), far = best.radius + RUN.past;
  return bounded(ctx, { x: best.pos.x + ux * far, y: best.pos.y + uy * far });
}
function graze(s: BattleState, ctx: BattleCtx, h: UnitState, e: UnitState, damage: number): void {
  damageUnit(s, ctx, e, damage * growth(h) * (isBoss(e) ? RUN.boss : 1), h.uid, 5);
  pushStorm(s, { kind: 'arc', x: h.pos.x, y: h.pos.y, x2: e.pos.x, y2: e.pos.y, at: s.time, r: e.radius });
  // 달리며 쌓인 정전기는 스친 적에게서 곁으로 튄다
  const v = takeVolt(h);
  if (v) voltArc(s, ctx, h, 'player', e.pos, new Set([e.uid]), damage * growth(h) * v);
}
function stepDash(s: BattleState, ctx: BattleCtx, m: DashMech, d: BoltDash, dt: number): void {
  const h = s.units.find((u) => u.uid === d.uid && u.hp > 0);
  if (!h) { s.dashes = s.dashes?.filter((x) => x !== d); if (!s.dashes?.length) s.dashes = undefined; return; }
  if (s.time >= d.until) { stopDash(s, ctx, m, d); return; }
  h.dashing = true; h.cooldown = Math.max(h.cooldown, 0.2); h.path = undefined; h.slowUntil = Math.min(h.slowUntil, s.time);
  keyedBuff(s, h, RUN_KEY, 0.3, [{ stat: 'damageTaken', op: 'mul', value: -RUN.guard }]);
  if (!d.goal || dist2(d.goal, h.pos) < 14 * 14) d.goal = nextGoal(s, ctx, h, d);
  const doc = rhDocOf(s, d.who);
  if (doc === 'pack' && Math.floor(s.time / 0.25 + 1e-6) !== Math.floor((s.time - dt) / 0.25 + 1e-6))
    for (const u of alliesOf(s)) if (u.uid !== h.uid && dist2(u.pos, h.pos) <= (PACK.reach + u.radius) ** 2) keyedBuff(s, u, 'rhPack', PACK.sec, [{ stat: 'moveSpeed', op: 'mul', value: PACK.speed }, { stat: 'attackCooldown', op: 'mul', value: -PACK.haste }]);
  if (!d.goal) { h.dashing = undefined; return; } // 둘레에 적이 없으면 하던 대로 움직인다
  const from = { ...h.pos }, dx = d.goal.x - from.x, dy = d.goal.y - from.y, l = Math.hypot(dx, dy) || 1, go = Math.min(l, m.speed * dt);
  h.pos = { x: from.x + dx / l * go, y: from.y + dy / l * go };
  h.vel.x = 0; h.vel.y = 0; h.facing = Math.atan2(dy, dx); h.turretAngle = h.facing;
  if (free(ctx, h.pos)) d.safe = { ...h.pos };
  const tail = d.trail[d.trail.length - 1];
  if (!tail || dist2(tail, h.pos) > 22 * 22) { d.trail.push({ x: h.pos.x, y: h.pos.y, at: s.time }); if (d.trail.length > 26) d.trail.shift(); }
  for (const e of foesOf(s)) {
    if (s.time - (d.hit[e.uid] ?? -9) < RUN.again || seg2(e.pos, from, h.pos) > (RUN.width + e.radius) ** 2) continue;
    d.hit[e.uid] = s.time; d.last = e.uid; d.n++;
    graze(s, ctx, h, e, m.graze * (doc === 'long' ? LONG.graze : 1));
    sound(s, 'zap', e.pos);
  }
}
function paceBuff(s: BattleState, h: UnitState, n: number): void {
  h.buffs = h.buffs.filter((b) => b.key !== PACE_KEY);
  if (n > 0) h.buffs.push({ key: PACE_KEY, until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: PACE.attack * n }, { stat: 'damageTaken', op: 'mul', value: -PACE.guard * n }] });
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
}
/** 한 틱 (mechanics): 질주 · 충전 · 달리는 기세 */
export function updateDash(s: BattleState, ctx: BattleCtx, m: DashMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who), on = dashOf(s, who), h = heroUnit(s, who);
  if (on) stepDash(s, ctx, m, on, dt);
  else if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / m.recharge);
  if (!h) { st.paceAt = undefined; return; }
  if (rhDocOf(s, who)) return;
  const was = st.paceAt, had = st.pace ?? 0;
  if (was) {
    const moved = Math.min(60, Math.hypot(h.pos.x - was.x, h.pos.y - was.y));
    if (moved > 0.4) { st.paceStill = s.time; st.paceRun = (st.paceRun ?? 0) + moved; }
    if ((st.paceRun ?? 0) >= PACE.travel) { st.paceRun! -= PACE.travel; st.pace = Math.min(PACE.max, had + 1); }
    if (had > 0 && s.time - (st.paceStill ?? s.time) > PACE.still) { st.pace = had - 1; st.paceStill = s.time - PACE.still + PACE.step; }
  }
  st.paceAt = { ...h.pos };
  if ((st.pace ?? 0) !== had || ((st.pace ?? 0) > 0 && !h.buffs.some((b) => b.key === PACE_KEY))) paceBuff(s, h, st.pace ?? 0);
}

/* ───────────── 스킬 ───────────── */

/** 투창: 라훈(부관이면 가장 가까운 병력)에게서 곧게 날아가 줄지어 꿰뚫는다 */
export function javelin(s: BattleState, ctx: BattleCtx, h: UnitState | undefined, at: Vec2, dir: number, e: Extract<Effect, { kind: 'javelin' }>, scale: number): void {
  let from = h?.pos ?? at, ang = dir;
  if (e.drop) {
    let best: UnitState | null = null, bd = Infinity;
    for (const u of alliesOf(s)) { const q = dist2(u.pos, at); if (q < bd) { bd = q; best = u; } }
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? at, src = best && bd > 40 * 40 ? best.pos : base;
    ang = Math.atan2(at.y - src.y, at.x - src.x); from = { x: at.x - Math.cos(ang) * e.length / 2, y: at.y - Math.sin(ang) * e.length / 2 };
  }
  const to = { x: from.x + Math.cos(ang) * e.length, y: from.y + Math.sin(ang) * e.length };
  let n = 0;
  for (const u of foesOf(s)) if (seg2(u.pos, from, to) <= (e.width / 2 + u.radius) ** 2) { damageUnit(s, ctx, u, e.damage * scale * (h ? growth(h) : 1), h?.uid ?? null, 14); slow(s, u, e.slow, e.sec); n++; }
  if (h) { h.facing = ang; h.turretAngle = ang; if (h.stats.static && n) h.volt = 1; }
  pushStorm(s, { kind: 'spear', x: from.x, y: from.y, x2: to.x, y2: to.y, at: s.time, r: e.width / 2 });
  addShake(s, 0.05); sound(s, 'swing', from);
}
/** 번개 걸음: 누른 곳까지 순식간에 달려가고, 지난 길에 번개가 남는다 */
export function boltStep(s: BattleState, ctx: BattleCtx, h: UnitState, at: Vec2, e: Extract<Effect, { kind: 'boltStep' }>, who: MechanicOwner, scale: number): void {
  const from = { ...h.pos }, l = Math.hypot(at.x - from.x, at.y - from.y), k = l > e.reach ? e.reach / l : 1;
  const to = farthest(ctx, from, bounded(ctx, { x: from.x + (at.x - from.x) * k, y: from.y + (at.y - from.y) * k }));
  h.pos = to; settle(h); h.path = undefined; h.vel.x = 0; h.vel.y = 0; h.slowUntil = Math.min(h.slowUntil, s.time); h.leapFrom = undefined;
  if (l > 1) { h.facing = Math.atan2(at.y - from.y, at.x - from.x); h.turretAngle = h.facing; }
  const g = growth(h), dash = dashOf(s, who);
  if (dash) { dash.home = { ...to }; dash.goal = null; }
  for (const u of foesOf(s)) if (seg2(u.pos, from, to) <= (e.width / 2 + u.radius) ** 2) damageUnit(s, ctx, u, e.damage * scale * g, h.uid, 6);
  (s.boltTrails ??= []).push({ x: from.x, y: from.y, x2: to.x, y2: to.y, r: e.width / 2, at: s.time, until: s.time + e.duration, next: s.time + 0.5, dps: e.dps * scale * g, slow: e.slow, uid: h.uid });
  pushStorm(s, { kind: 'streak', x: from.x, y: from.y, x2: to.x, y2: to.y, at: s.time, r: e.width / 2, uid: h.uid });
  sound(s, 'leap', to); sound(s, 'zap', to);
}
/** 소식이요!: 곁의 아군이 빨라지고, 질주가 조금 찬다 */
export function goodNews(s: BattleState, h: UnitState, e: Extract<Effect, { kind: 'goodNews' }>, who: MechanicOwner): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, h.pos) > (e.radius + u.radius) ** 2) continue;
    keyedBuff(s, u, 'rhNews', e.duration, [{ stat: 'moveSpeed', op: 'mul', value: e.speed }, { stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
    if (u.stats.static) u.volt = 1;
    pushStorm(s, { kind: 'charge', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid });
  }
  const st = mstate(s, who); if (dashMech(s, who) && !dashOf(s, who)) st.charge = Math.min(1, st.charge + e.charge);
  pushStorm(s, { kind: 'news', x: h.pos.x, y: h.pos.y, at: s.time, r: e.radius });
  sound(s, 'upgrade', h.pos);
}
/** 남은 번개 길 (장치가 없어도 돈다. storm.ts 가 부른다) */
export function updateTrails(s: BattleState, ctx: BattleCtx): void {
  if (!s.boltTrails?.length) return;
  s.boltTrails = s.boltTrails.filter((t) => t.until > s.time);
  for (const t of s.boltTrails) if (s.time + 1e-6 >= t.next) {
    t.next += 0.5;
    for (const e of foesOf(s)) if (seg2(e.pos, t, { x: t.x2, y: t.y2 }) <= (t.r + e.radius) ** 2) { damageUnit(s, ctx, e, t.dps * 0.5, t.uid, 99); slow(s, e, t.slow, 0.8); }
  }
  if (!s.boltTrails.length) s.boltTrails = undefined;
}

/* ───────────── 궁극기 벼락이 되어 ───────────── */

export function startCross(s: BattleState, sp: Extract<UltSpecial, { kind: 'twelveCross' }>, pos: Vec2, who: MechanicOwner): void {
  const h = heroUnit(s, who);
  if (!h) return;
  s.dashes = s.dashes?.filter((d) => d.who !== who); if (!s.dashes?.length) s.dashes = undefined;
  const until = s.time + 0.35 + sp.count * sp.every + 0.3;
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, until + 0.2); h.cooldown = Math.max(h.cooldown, until - s.time); h.dashing = undefined;
  (s.ultRuns ??= []).push({ kind: 'twelveCross', who, uid: h.uid, x: pos.x, y: pos.y, start: s.time, until, next: s.time + 0.35, every: sp.every, left: sp.count, radius: sp.radius * Math.max(1, s.areaMul?.[who] ?? 1), width: sp.width, damage: sp.damage, stun: sp.stun, end: sp.end, endRadius: sp.endRadius, hits: {}, n: 0 });
  pushStorm(s, { kind: 'charge', x: h.pos.x, y: h.pos.y, at: s.time, r: h.radius * 1.6, uid: h.uid });
  addShake(s, 0.1); sound(s, 'ult', pos);
}
export function stepCross(s: BattleState, ctx: BattleCtx, r: CrossRun): boolean {
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (!h) return false;
  h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.dashing = true;
  if (s.time + 1e-6 < r.next) return true;
  if (r.left > 0) {
    r.left--; r.n++; r.next += r.every;
    // 덜 맞은 적 먼저, 그다음 튼튼한 적. 적이 없으면 둘레를 가로지른다
    let best: UnitState | null = null;
    for (const e of foesOf(s)) {
      if (dist2(e.pos, r) > (r.radius + e.radius) ** 2) continue;
      if (!best || (r.hits[e.uid] ?? 0) < (r.hits[best.uid] ?? 0) || ((r.hits[e.uid] ?? 0) === (r.hits[best.uid] ?? 0) && e.hp > best.hp)) best = e;
    }
    const from = { ...h.pos }, a = best ? Math.atan2(best.pos.y - from.y, best.pos.x - from.x) : r.n * 2.4;
    const goal = best ? { x: best.pos.x + Math.cos(a) * (best.radius + 46), y: best.pos.y + Math.sin(a) * (best.radius + 46) } : { x: r.x + Math.cos(a) * r.radius * 0.6, y: r.y + Math.sin(a) * r.radius * 0.6 };
    const to = bounded(ctx, goal);
    h.pos = to; h.leapFrom = undefined; h.facing = a; h.turretAngle = a;
    for (const e of foesOf(s)) if (seg2(e.pos, from, to) <= (r.width / 2 + e.radius) ** 2) {
      r.hits[e.uid] = (r.hits[e.uid] ?? 0) + 1;
      damageUnit(s, ctx, e, r.damage, h.uid, 12); halt(s, e, r.stun);
    }
    if (best) pushStorm(s, { kind: 'bolt', x: best.pos.x, y: best.pos.y, at: s.time, r: 40, k: r.n });
    pushStorm(s, { kind: 'streak', x: from.x, y: from.y, x2: to.x, y2: to.y, at: s.time, r: r.width / 2, k: r.n });
    addShake(s, 0.04); sound(s, 'zap', to);
    if (!r.left) r.next = s.time + 0.3;
    return true;
  }
  // 마지막: 누른 곳에 내려서며 크게 터진다
  const spot = free(ctx, r) ? { x: r.x, y: r.y } : farthest(ctx, h.pos, r), from = { ...h.pos };
  h.pos = free(ctx, spot) ? spot : { x: r.x, y: r.y }; h.dashing = undefined; h.cooldown = 0; h.order = { type: 'idle' }; settle(h);
  for (const e of foesOf(s)) if (dist2(e.pos, h.pos) <= (r.endRadius + e.radius) ** 2) { damageUnit(s, ctx, e, r.end, h.uid, 12); halt(s, e, r.stun * 2); }
  pushStorm(s, { kind: 'streak', x: from.x, y: from.y, x2: h.pos.x, y2: h.pos.y, at: s.time, r: r.width / 2 });
  pushStorm(s, { kind: 'bolt', x: h.pos.x, y: h.pos.y, at: s.time, r: r.endRadius * 0.6, k: 13 });
  pushStorm(s, { kind: 'burst', x: h.pos.x, y: h.pos.y, at: s.time, r: r.endRadius, k: 1 });
  addShake(s, 0.2); sound(s, 'boomBig', h.pos);
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 둘레에 적이 셋 넘게(보스면 하나) 있으면 달린다. 많이 스쳤고 적이 뭉친 곳을 지날 때 멈춘다 */
export function planDash(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = dashMech(s, who), h = heroUnit(s, who), d = dashOf(s, who);
  if (!m || !h) return false;
  const near = (r: number) => foesOf(s).filter((e) => dist2(e.pos, h.pos) <= (r + e.radius) ** 2).reduce((n, e) => n + (isBoss(e) ? 3 : 1), 0);
  if (d) return d.n >= m.stopMax && near(m.stopRadius) >= 3 ? useDash(s, ctx, who).ok : false;
  return mstate(s, who).charge >= 1 && near(260) >= 3 ? useDash(s, ctx, who).ok : false;
}
