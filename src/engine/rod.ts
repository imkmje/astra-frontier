/**
 * 5.191 이르마 (폭풍족 · 벼락 관측사).
 * - 고유 장치 「피뢰침」(boltRod): 땅에 세우면 둘레에서 튄 아군의 번개를 모은다. 가득 차면 가까운 적 무리에 큰 벼락이 떨어진다. 둘까지 두고, 셋째를 세우면 가장 오래된 것이 걷힌다.
 * - 패시브 「벼락 기록」: 벼락에 맞은 적은 잠시 받는 피해가 늘어난다.
 * - 교리 (패시브 대신): 이어진 기둥(두 피뢰침 사이에 번개 줄) · 갈라진 벼락(셋으로 나뉜다) · 등에 멘 피뢰침(병력을 따라다닌다).
 * - 스킬: 벼락 예고 · 전기 방벽 · 방전. 궁극기 「하늘이 고른 자리」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { pushStorm } from './storm';
import type { BattleState, BoltRod, CommanderMechanic, Effect, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type RodMech = Extract<CommanderMechanic, { type: 'boltRod' }>;
type PickRun = Extract<UltRun, { kind: 'skyPick' }>;

/** 벼락 기록: 받는 피해가 늘어나는 비율과 시간 */
export const LOGGED = { taken: 0.12, sec: 6 };
/** 이어진 기둥 교리: 두 피뢰침 사이가 이보다 가까우면 번개 줄이 흐른다 */
export const FENCE = { reach: 620, half: 34, dps: 40, slow: 0.25 };
/** 갈라진 벼락 교리 */
export const FORK = { bolts: 3, share: 0.5 };
/** 등에 멘 피뢰침 교리: 누른 곳에서 이 거리 안의 병력이 멘다 */
export const CARRY = { grab: 200, guard: 0.15 };
/** 스킬·궁극기 벼락 하나가 피뢰침에 채우는 번개 수 */
const BOLT_FEED = 2;

export type IrDoc = 'fence' | 'fork' | 'carry';
const DOC_OF: Record<string, IrDoc> = { ir_docFence: 'fence', ir_docFork: 'fork', ir_docCarry: 'carry' };
export const irDocOf = (s: BattleState, who: MechanicOwner): IrDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'irma' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !tagsOf(u).includes('structure'));
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => alliesOf(s).filter((u) => u.controller === who);
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
function slow(s: BattleState, e: UnitState, amount: number, sec: number): void {
  if (e.stats.moveSpeed <= 0 || (e.slowFactor === 0 && e.slowUntil > s.time)) return; // 기절한 적의 기절을 늘리지 않는다
  e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, 1 - amount * (isBoss(e) ? 0.5 : 1));
  e.slowUntil = Math.max(e.slowUntil, s.time + sec);
}
function stun(s: BattleState, e: UnitState, sec: number): void {
  if (sec <= 0) return;
  if (isBoss(e) || e.stats.moveSpeed <= 0) { slow(s, e, 0.4, sec); return; }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
  e.cooldown = Math.max(e.cooldown, sec); e.vel.x = 0; e.vel.y = 0;
}

export function rodMech(s: BattleState, who: MechanicOwner): RodMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'boltRod' ? m : null;
}
export const rodsOf = (s: BattleState, who: MechanicOwner = 'player'): BoltRod[] => (s.rods ?? []).filter((r) => r.who === who);

/** 벼락 하나: 둘레를 치고, 기록이 있으면 받는 피해를 늘린다 */
function strike(s: BattleState, ctx: BattleCtx, at: Vec2, radius: number, damage: number, dizzy: number, who: MechanicOwner, big = 1): void {
  pushStorm(s, { kind: 'bolt', x: at.x, y: at.y, at: s.time, r: radius, k: Math.abs(Math.floor(at.x + at.y)) % 17 });
  const log = rodMech(s, who) && !irDocOf(s, who);
  for (const e of foesOf(s)) {
    if (dist2(e.pos, at) > (radius + e.radius) ** 2) continue;
    if (log) keyedBuff(s, e, 'irLog', LOGGED.sec, [{ stat: 'damageTaken', op: 'mul', value: LOGGED.taken }]);
    damageUnit(s, ctx, e, damage, null, 14);
    if (e.hp > 0) stun(s, e, dizzy);
  }
  sound(s, big > 1 ? 'boomBig' : 'zap', at); addShake(s, big > 1 ? 0.09 : 0.04);
}

/* ───────────── 피뢰침 ───────────── */

/** 번개가 튀었다 (storm.ts voltArc): 가까운 피뢰침이 모은다 */
export function feedRods(s: BattleState, at: Vec2, n: number): void {
  for (const r of s.rods ?? []) if (dist2(r, at) <= r.gather ** 2 && r.charge < r.full) {
    r.charge = Math.min(r.full, r.charge + n); r.fedAt = s.time;
    pushStorm(s, { kind: 'feed', x: at.x, y: at.y, x2: r.x, y2: r.y, at: s.time, r: 10, uid: r.id });
  }
}
/** 벼락이 떨어질 자리: 닿는 적 가운데 둘레에 적이 가장 많은 곳 (같으면 가까운 쪽) */
export function thickest(s: BattleState, from: Vec2, reach: number, radius: number, skip: ReadonlySet<number> = new Set()): UnitState | null {
  const foes = foesOf(s); let best: UnitState | null = null, bv = -Infinity;
  for (const e of foes) {
    const d = dist2(e.pos, from);
    if (d > (reach + e.radius) ** 2 || skip.has(e.uid)) continue;
    let v = isBoss(e) ? 3 : 0;
    for (const f of foes) if (dist2(f.pos, e.pos) <= radius * radius) v += 1;
    v -= Math.sqrt(d) / 1e4;
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}
export const rodValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => {
  const m = rodMech(s, who);
  if (!m || mstate(s, who).charge < 1) return false;
  return irDocOf(s, who) === 'carry' ? !!bearerNear(s, pos, who) : nearFriendly(s, ctx, pos, m.maxDistance, who);
};
/** 등에 멜 병력: 누른 곳 곁의 앞줄 병력 가운데 체력이 가장 많은 병력. 앞줄이 없으면 아무나 (이미 멘 병력은 빼고) */
export function bearerNear(s: BattleState, pos: Vec2, who: MechanicOwner): UnitState | null {
  let best: UnitState | null = null;
  const front = (u: UnitState) => (unitById.get(u.defId)?.role === 'front' ? 1 : 0), rank = (u: UnitState) => front(u) * 1e6 + u.stats.maxHp;
  for (const u of troops(s, who)) {
    if (dist2(u.pos, pos) > (CARRY.grab + u.radius) ** 2 || s.rods?.some((r) => r.on === u.uid)) continue;
    if (!best || rank(u) > rank(best) || (rank(u) === rank(best) && dist2(u.pos, pos) < dist2(best.pos, pos))) best = u;
  }
  return best;
}
export function plantRod(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = rodMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!rodValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const u = irDocOf(s, who) === 'carry' ? bearerNear(s, pos, who) : null, at = u ? u.pos : pos;
  const mine = rodsOf(s, who);
  if (mine.length >= m.max) s.rods = s.rods!.filter((r) => r !== mine[0]); // 셋째를 세우면 가장 오래된 것이 걷힌다
  (s.rods ??= []).push({ id: s.nextId++, who, x: at.x, y: at.y, at: s.time, charge: 0, full: m.full, gather: m.gather, reach: m.reach, damage: m.damage, blast: m.blast, stun: m.stun, struckAt: -9, fedAt: -9, ...(u ? { on: u.uid } : {}) });
  st.charge = 0; st.rodsSet = (st.rodsSet ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'slam', at); addShake(s, 0.04);
  return { ok: true };
}
/** 한 틱: 가득 찬 피뢰침이 벼락을 부르고, 예고한 벼락이 떨어지고, 번개 줄과 방벽이 적을 지진다 */
export function updateRods(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.rods?.length) {
    for (const r of s.rods) {
      if (r.on !== undefined) { // 등에 멘 피뢰침: 병력이 쓰러지면 그 자리에 선다
        const u = s.units.find((q) => q.uid === r.on);
        if (u && u.hp > 0) { r.x = u.pos.x; r.y = u.pos.y; if (tickNow(s.time, 0.5, dt)) keyedBuff(s, u, 'irCarry', 0.8, [{ stat: 'damageTaken', op: 'mul', value: -CARRY.guard }]); } else r.on = undefined;
      }
      if (r.charge < r.full || s.time < r.struckAt + 0.8) continue;
      const fork = irDocOf(s, r.who) === 'fork', skip = new Set<number>();
      const first = thickest(s, r, r.reach, r.blast);
      if (!first) continue; // 닿는 적이 없으면 가득 찬 채 기다린다
      const spots: Vec2[] = [];
      for (let i = 0, e: UnitState | null = first; e && i < (fork ? FORK.bolts : 1); i++) { spots.push({ ...e.pos }); for (const f of foesOf(s)) if (dist2(f.pos, e.pos) <= r.blast ** 2) skip.add(f.uid); e = thickest(s, r, r.reach, r.blast, skip); }
      r.charge = 0; r.struckAt = s.time;
      mstate(s, r.who).rodBolts = (mstate(s, r.who).rodBolts ?? 0) + 1;
      for (const p of spots) { pushStorm(s, { kind: 'arc', x: r.x, y: r.y, x2: p.x, y2: p.y, at: s.time, r: 12, k: 2 }); strike(s, ctx, p, r.blast, r.damage * (fork ? FORK.share : 1), r.stun, r.who, 2); }
    }
    if (tickNow(s.time, 0.25, dt)) for (const [a, b] of fences(s)) {
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
      for (const e of foesOf(s)) {
        const k = Math.max(0, Math.min(1, ((e.pos.x - a.x) * dx + (e.pos.y - a.y) * dy) / l2)), q = { x: a.x + dx * k, y: a.y + dy * k };
        if (dist2(e.pos, q) > (FENCE.half + e.radius) ** 2) continue;
        damageUnit(s, ctx, e, FENCE.dps * 0.25, null, 6); slow(s, e, FENCE.slow, 0.5);
      }
    }
  }
  if (s.boltCalls?.length) {
    const due = s.boltCalls.filter((b) => b.at <= s.time + 1e-6);
    if (due.length) {
      s.boltCalls = s.boltCalls.filter((b) => b.at > s.time + 1e-6); if (!s.boltCalls.length) s.boltCalls = undefined;
      for (const b of due) { strike(s, ctx, b, b.r, b.damage, b.stun, b.who, 2); feedRods(s, b, BOLT_FEED); }
    }
  }
  if (tickNow(s.time, 0.5, dt)) for (const u of s.units) {
    if (!u.wardUntil || u.wardUntil <= s.time || u.hp <= 0) continue;
    for (const e of foesOf(s)) if (dist2(e.pos, u.pos) <= ((u.wardReach ?? 60) + e.radius + u.radius) ** 2 && e.wardHitAt !== s.time) { // 여러 방벽이 겹쳐도 한 번만
      e.wardHitAt = s.time; damageUnit(s, ctx, e, (u.wardDps ?? 0) * 0.5, u.uid, 6); slow(s, e, 0.2, 0.7);
      pushStorm(s, { kind: 'arc', x: u.pos.x, y: u.pos.y, x2: e.pos.x, y2: e.pos.y, at: s.time, r: e.radius });
    }
  }
}
/** 이어진 기둥 교리: 번개 줄로 이어진 피뢰침 짝 */
export function fences(s: BattleState): Array<[BoltRod, BoltRod]> {
  if (irDocOf(s, 'player') !== 'fence') return [];
  const [a, b] = rodsOf(s, 'player');
  return a && b && dist2(a, b) <= FENCE.reach ** 2 ? [[a, b]] : [];
}

/* ───────────── 스킬 ───────────── */

/** 벼락 예고: 표시를 남기고 잠시 뒤 떨어진다 */
export function boltCall(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'boltCall' }>, who: MechanicOwner, scale = 1): void {
  (s.boltCalls ??= []).push({ x: at.x, y: at.y, r: e.radius, at: s.time + e.delay, from: s.time, damage: e.damage * scale, stun: e.stun, who });
  sound(s, 'ready', at);
}
/** 전기 방벽: 받는 피해가 줄고, 붙은 적이 감전된다 */
export function boltWard(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'boltWard' }>, scale = 1): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    keyedBuff(s, u, 'irWard', e.duration, [{ stat: 'damageTaken', op: 'mul', value: -e.guard }]);
    u.wardUntil = s.time + e.duration; u.wardReach = e.reach; u.wardDps = e.dps * scale;
    pushStorm(s, { kind: 'charge', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid });
  }
  sound(s, 'upgrade', at);
}
/** 방전: 세운 피뢰침이 모은 번개를 한꺼번에 터뜨린다. 하나도 못 모았어도 바탕 피해는 준다 */
export function rodBurst(s: BattleState, ctx: BattleCtx, e: Extract<Effect, { kind: 'rodBurst' }>, who: MechanicOwner, scale = 1): void {
  for (const r of rodsOf(s, who)) {
    pushStorm(s, { kind: 'burst', x: r.x, y: r.y, at: s.time, r: e.radius, k: r.charge / r.full });
    const hurt = (e.base + e.per * r.charge) * scale;
    for (const f of foesOf(s)) if (dist2(f.pos, r) <= (e.radius + f.radius) ** 2) { damageUnit(s, ctx, f, hurt, null, 10); if (f.hp > 0) stun(s, f, e.stun); }
    r.charge = 0; r.struckAt = s.time;
    sound(s, 'boomBig', r); addShake(s, 0.07);
  }
}

/* ───────────── 궁극기 하늘이 고른 자리 ───────────── */

/** 전장에서 가장 튼튼한 적들에게 벼락이 잇달아 떨어진다. 방금 맞은 적은 두 번 건너뛴다 */
export function startSkyPick(s: BattleState, sp: Extract<UltSpecial, { kind: 'skyPick' }>, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'skyPick', who, start: s.time, until: s.time + sp.count * sp.every + 1, next: s.time + 0.5, every: sp.every, left: sp.count, damage: sp.damage, blast: sp.blast, stun: sp.stun, last: [], n: 0 });
  sound(s, 'ult', { x: 0, y: 0 }); addShake(s, 0.1);
}
export function stepSkyPick(s: BattleState, ctx: BattleCtx, r: PickRun): boolean {
  while (r.left > 0 && s.time + 1e-6 >= r.next) {
    r.next += r.every; r.left--; r.n++;
    const foes = foesOf(s); let best: UnitState | null = null;
    for (const skip of [r.last, []]) { for (const e of foes) if (!skip.includes(e.uid) && (!best || e.hp > best.hp)) best = e; if (best) break; }
    if (!best) continue;
    r.last = [...r.last.slice(-1), best.uid];
    const at = { ...best.pos };
    strike(s, ctx, at, r.blast, r.damage, r.stun, r.who, 3); feedRods(s, at, BOLT_FEED);
  }
  return r.left > 0 || s.time < r.next + 0.3;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸움터 가까이에 세운다. 이미 둘이면 싸움에서 멀어진 것이 있을 때만 옮긴다 */
export function planRod(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = rodMech(s, who);
  if (!m || mstate(s, who).charge < 1) return false;
  const mine = troops(s, who);
  if (mine.length < 3) return false;
  let best: { u: UnitState; e: UnitState } | null = null, bd = 380 * 380;
  for (const u of mine) for (const e of foesOf(s)) { const d = dist2(u.pos, e.pos); if (d < bd) { bd = d; best = { u, e }; } }
  if (!best) return false;
  const rods = rodsOf(s, who), here = rods.filter((r) => dist2(r, best!.u.pos) <= (m.gather * 0.8) ** 2);
  if (here.length >= (rods.length < m.max ? m.max : 1)) return false;
  const side = here.length ? 110 : 0, a = Math.atan2(best.e.pos.y - best.u.pos.y, best.e.pos.x - best.u.pos.x);
  return plantRod(s, ctx, irDocOf(s, who) === 'carry' ? best.u.pos : { x: best.u.pos.x - Math.sin(a) * side - Math.cos(a) * 30, y: best.u.pos.y + Math.cos(a) * side - Math.sin(a) * 30 }, who).ok;
}
