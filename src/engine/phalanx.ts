/**
 * 5.193 파수대: 기원 특성 「대열」 + 도르(대열장).
 * - 대열(rank): 곁(RANK.reach)에 선 우리 병력 하나마다 공격력이 오르고 덜 맞는다. 다섯까지 센다.
 * - 고유 장치 「어깨 맞대기」(phalanx): 가까운 병력이 누른 쪽을 보고 줄지어 서서, 함께 앞으로 밀고 나간다. 줄 앞의 적은 밀려난다.
 * - 패시브 「줄 맞춰 서기」: 곁에 셋 이상 서 있으면 조금씩 회복한다.
 * - 교리 (패시브 대신): 넓은 이랑(wide) · 돌담(wall) · 되돌아오는 쟁기(plough).
 * - 스킬: 발 구르기(stomp) · 이랑 갈기(furrow) · 새참(snack). 궁극기 「성문이 걷는다」(gateWalk).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, knockBack } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, Phalanx, StoneFx, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type PhalanxMech = Extract<CommanderMechanic, { type: 'phalanx' }>;
type GateRun = Extract<UltRun, { kind: 'gateWalk' }>;

/** 대열: 세는 거리 · 최대 · 다시 세는 간격 */
export const RANK = { reach: 110, max: 5, every: 0.25 };
/** 줄 맞춰 서기: 곁에 이만큼 서 있으면 초당 최대 체력의 이만큼 회복 */
export const TIDY = { need: 3, mend: 0.007 };
/** 줄: 옆 사람과의 틈 · 앞줄과 뒷줄 사이 · 한 줄에 서는 수 · 자리를 잡는 시간 · 자리를 찾아가는 빠르기 · 미는 두께 */
export const LINE = { gap: 8, rowGap: 34, perRow: 7, form: 0.9, pace: 150, thick: 30, hitEvery: 0.5 };
/** 교리 */
export const WIDE = { extra: 4, sec: 6, slow: 0.35, half: 26 };
export const WALL = { extra: 3, guard: 0.45, back: 0.35 };
export const PLOUGH = { sec: 4, speed: 58, grab: 70 };
/** 발 구르기: 한 적에게 겹칠 수 있는 횟수 */
export const STOMP_MAX = 4;

export type DrDoc = 'wide' | 'wall' | 'plough';
const DOC_OF: Record<string, DrDoc> = { dr_docWide: 'wide', dr_docWall: 'wall', dr_docPlough: 'plough' };
export const drDocOf = (s: BattleState, who: MechanicOwner): DrDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'dor' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !tagsOf(u).includes('structure'));
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => alliesOf(s).filter((u) => u.controller === who && u.stats.moveSpeed > 0);
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
const heal = (u: UnitState, n: number): void => { u.hp = Math.min(u.stats.maxHp, u.hp + n); };
export function pushStone(s: BattleState, f: StoneFx): void {
  const list = (s.stoneFx ??= []);
  list.push(f);
  if (list.length > 80) list.shift();
}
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
const free = (ctx: BattleCtx, p: Vec2): boolean => {
  const { width, height } = ctx.mission.map, nav = navOf(ctx.mission);
  return p.x > 12 && p.y > 12 && p.x < width - 12 && p.y < height - 12 && (!nav || !blockedAt(nav, p));
};
/** 줄에 떠밀리는 적: 막힌 곳이면 옆으로 미끄러지고, 그래도 안 되면 제자리 */
function shovePos(ctx: BattleCtx, e: UnitState, dx: number, dy: number): void {
  if (e.stats.moveSpeed <= 0 || tagsOf(e).some((t) => t === 'boss' || t === 'structure' || t === 'train')) return;
  for (const p of [{ x: e.pos.x + dx, y: e.pos.y + dy }, { x: e.pos.x + dx, y: e.pos.y }, { x: e.pos.x, y: e.pos.y + dy }]) if (free(ctx, p)) { e.pos.x = p.x; e.pos.y = p.y; return; }
}

/* ───────────── 대열 ───────────── */

const RANK_KEY = 'pasuRank';
/** 0.25초마다 곁에 선 아군을 세어 공격력과 받는 피해를 고친다 */
export function updateRanks(s: BattleState, dt: number): void {
  if (!tickNow(s.time, RANK.every, dt)) return;
  let mates: UnitState[] | null = null;
  for (const u of s.units) {
    const k = u.stats.rank;
    if (!k || u.hp <= 0) continue;
    mates ??= alliesOf(s);
    let n = 0;
    for (const v of mates) { if (v !== u && dist2(v.pos, u.pos) <= (RANK.reach + v.radius) ** 2 && ++n >= RANK.max) break; }
    const was = u.rankN ?? 0, on = u.buffs.some((b) => b.key === RANK_KEY);
    if (n === was && on === n > 0) continue;
    u.rankN = n;
    u.buffs = u.buffs.filter((b) => b.key !== RANK_KEY);
    if (n) u.buffs.push({ key: RANK_KEY, until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: k * n }, { stat: 'damageTaken', op: 'mul', value: -k * n }] });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 어깨 맞대기 ───────────── */

export function phalanxMech(s: BattleState, who: MechanicOwner): PhalanxMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'phalanx' ? m : null;
}
export const phalanxOf = (s: BattleState, who: MechanicOwner = 'player'): Phalanx | undefined => s.phalanxes?.find((p) => p.who === who);
/** 누른 곳에서 가장 가까운 병력을 가운데로 모일 이들과, 나아갈 쪽 */
export function phalanxPlan(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { x: number; y: number; ang: number; uids: number[] } | null {
  const m = phalanxMech(s, who);
  if (!m) return null;
  const mine = troops(s, who); let near: UnitState | null = null, nd = Infinity;
  for (const u of mine) { const d = dist2(u.pos, pos); if (d < nd) { nd = d; near = u; } }
  if (!near || nd > m.maxDistance ** 2) return null;
  const max = m.max + (drDocOf(s, who) === 'wide' ? WIDE.extra : 0);
  const group = mine.filter((u) => dist2(u.pos, near!.pos) <= m.gather ** 2).sort((a, b) => dist2(a.pos, near!.pos) - dist2(b.pos, near!.pos) || a.uid - b.uid).slice(0, max);
  const cx = group.reduce((a, u) => a + u.pos.x, 0) / group.length, cy = group.reduce((a, u) => a + u.pos.y, 0) / group.length;
  const dx = pos.x - cx, dy = pos.y - cy;
  let ang = Math.atan2(dy, dx);
  if (Math.hypot(dx, dy) < 24) { // 무리 한가운데를 눌렀으면 가장 가까운 적 쪽
    let b: UnitState | null = null, bd = Infinity;
    for (const e of foesOf(s)) { const d = dist2(e.pos, { x: cx, y: cy }); if (d < bd) { bd = d; b = e; } }
    ang = b ? Math.atan2(b.pos.y - cy, b.pos.x - cx) : near.facing;
  }
  return { x: cx, y: cy, ang, uids: group.map((u) => u.uid) };
}
export const phalanxValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => mstate(s, who).charge >= 1 && !phalanxOf(s, who) && !!phalanxPlan(s, pos, who);

/** 자리 나누기: 앞줄 병력이 앞에, 나머지는 뒷줄에. 한 줄이 차면 다음 줄로. 옆자리는 지금 서 있는 차례를 지킨다 */
export function slotsOf(units: UnitState[], ang: number): Array<{ uid: number; f: number; l: number }> {
  const nx = -Math.sin(ang), ny = Math.cos(ang), side = (u: UnitState) => u.pos.x * nx + u.pos.y * ny;
  const front = (u: UnitState) => unitById.get(u.defId)?.role === 'front';
  const order = [...units].sort((a, b) => Number(front(b)) - Number(front(a)) || b.stats.maxHp - a.stats.maxHp || a.uid - b.uid);
  const rows: UnitState[][] = [];
  for (const u of order) { const last = rows[rows.length - 1]; if (last && last.length < LINE.perRow && front(last[0]) === front(u)) last.push(u); else rows.push([u]); }
  const out: Array<{ uid: number; f: number; l: number }> = [];
  let f = 0;
  rows.forEach((row, i) => {
    row.sort((a, b) => side(a) - side(b) || a.uid - b.uid);
    const big = Math.max(...row.map((u) => u.radius));
    if (i) f -= LINE.rowGap + big * 0.4;
    const wide = row.reduce((a, u) => a + u.radius * 2, 0) + LINE.gap * (row.length - 1);
    let l = -wide / 2;
    for (const u of row) { l += u.radius; out.push({ uid: u.uid, f, l }); l += u.radius + LINE.gap; }
  });
  return out;
}
export function callPhalanx(s: BattleState, pos: Vec2, who: MechanicOwner = 'player', shown?: ReturnType<typeof phalanxPlan>): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = phalanxMech(s, who), st = mstate(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (st.charge < 1 || phalanxOf(s, who)) return { ok: false, reason: 'charge' };
  const plan = shown ?? phalanxPlan(s, pos, who);
  if (!plan) return { ok: false, reason: 'noTarget' };
  const units = plan.uids.map((id) => s.units.find((u) => u.uid === id)!), slots = slotsOf(units, plan.ang), doc = drDocOf(s, who);
  const c = Math.cos(plan.ang), n = Math.sin(plan.ang);
  // 가장 앞에 선 병력의 자리에 줄을 맞춘다: 모이느라 뒤로 물러나지 않게
  const lead = Math.max(...units.map((u) => (u.pos.x - plan.x) * c + (u.pos.y - plan.y) * n)) * 0.6;
  const march = doc === 'wall' ? 0 : m.duration, sec = LINE.form + (doc === 'wall' ? m.duration + WALL.extra : m.duration + (doc === 'plough' ? PLOUGH.sec : 0));
  st.charge = 0; st.phalanxes = (st.phalanxes ?? 0) + 1;
  (s.phalanxes ??= []).push({ id: s.nextId++, who, x: plan.x + c * lead, y: plan.y + n * lead, ang: plan.ang, at: s.time, goAt: s.time + LINE.form, backAt: s.time + LINE.form + march, until: s.time + sec, gone: 0, slots, half: Math.max(...slots.map((q) => Math.abs(q.l))) + 14, doc: doc ?? undefined, hit: {}, pushed: 0 });
  for (const u of units) { u.path = undefined; pushStone(s, { kind: 'mark', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius }); }
  addShake(s, 0.05); sound(s, 'slam', plan);
  return { ok: true };
}
function endPhalanx(s: BattleState, p: Phalanx): void {
  s.phalanxes = s.phalanxes?.filter((x) => x !== p);
  if (!s.phalanxes?.length) s.phalanxes = undefined;
  for (const q of p.slots) { const u = s.units.find((x) => x.uid === q.uid); if (u) { u.inLine = undefined; u.path = undefined; } }
}
function stepPhalanx(s: BattleState, ctx: BattleCtx, m: PhalanxMech, p: Phalanx, dt: number): void {
  const live = p.slots.map((q) => ({ q, u: s.units.find((x) => x.uid === q.uid && x.hp > 0) })).filter((v): v is { q: typeof v.q; u: UnitState } => !!v.u);
  if (!live.length || s.time >= p.until) { endPhalanx(s, p); return; }
  const c = Math.cos(p.ang), n = Math.sin(p.ang), going = s.time >= p.goAt && s.time < p.backAt, back = p.doc === 'plough' && s.time >= p.backAt;
  // 줄이 막히면 (바위·전장 끝) 거기서 멈춘다: 앞줄 가운데를 본다
  const v = going ? m.speed : back ? -PLOUGH.speed : 0;
  if (v) {
    const to = { x: p.x + c * v * dt, y: p.y + n * v * dt }, probe = { x: to.x + c * (v > 0 ? 16 : -16), y: to.y + n * (v > 0 ? 16 : -16) };
    if (free(ctx, probe)) { p.x = to.x; p.y = to.y; p.gone += Math.abs(v) * dt; }
  }
  for (const { q, u } of live) {
    const tx = p.x + c * q.f - n * q.l, ty = p.y + n * q.f + c * q.l, dx = tx - u.pos.x, dy = ty - u.pos.y, d = Math.hypot(dx, dy), go = Math.min(d, LINE.pace * dt);
    u.inLine = true; u.path = undefined;
    if (d > 0.05) {
      const to = { x: u.pos.x + dx / d * go, y: u.pos.y + dy / d * go };
      if (free(ctx, to)) { u.vel.x = dx / d * go / dt; u.vel.y = dy / d * go / dt; u.pos.x = to.x; u.pos.y = to.y; } else { u.vel.x = 0; u.vel.y = 0; }
    } else { u.vel.x = 0; u.vel.y = 0; }
    if (u.targetUid === null || back) u.facing = p.ang;
    keyedBuff(s, u, 'drLine', 0.3, [{ stat: 'damageTaken', op: 'mul', value: -(p.doc === 'wall' ? WALL.guard : m.guard) }]);
  }
  // 앞줄의 두께 안에 든 적: 줄과 함께 밀려나고, 0.5초마다 짓눌린다
  if (going || back || p.doc === 'wall') for (const e of foesOf(s)) {
    const rx = e.pos.x - p.x, ry = e.pos.y - p.y, f = rx * c + ry * n, l = -rx * n + ry * c, reach = back ? PLOUGH.grab : LINE.thick;
    if (Math.abs(l) > p.half + e.radius * 0.6 || f > reach + e.radius || f < -18) continue;
    if (going) { const want = LINE.thick + e.radius * 0.6; if (f < want) { const g = Math.min(want - f, (m.speed + 60) * dt); shovePos(ctx, e, c * g, n * g); p.pushed++; } }
    else if (back) shovePos(ctx, e, -c * PLOUGH.speed * dt, -n * PLOUGH.speed * dt);
    if (p.doc !== 'wall') slow(s, e, 0.3, 0.3);
    if (s.time - (p.hit[e.uid] ?? -9) >= LINE.hitEvery) { p.hit[e.uid] = s.time; damageUnit(s, ctx, e, m.dps * LINE.hitEvery, live[0].u.uid, 6); }
  }
  // 넓은 이랑 교리: 지나온 땅이 이랑이 되어 적을 붙든다
  if (p.doc === 'wide' && going && tickNow(s.time, 0.35, dt)) addFurrow(s, { x: p.x - n * p.half, y: p.y + c * p.half }, { x: p.x + n * p.half, y: p.y - c * p.half }, WIDE.half, WIDE.sec, WIDE.slow);
}
/** 돌담 교리: 줄에 선 병력이 맞은 피해의 일부를 가까운 적에게 되돌린다 (combat 이 부른다) */
export function wallBack(s: BattleState, ctx: BattleCtx, u: UnitState, raw: number, by: number | null): void {
  if (!u.inLine || by === null || by < 0) return;
  const p = s.phalanxes?.find((x) => x.doc === 'wall' && x.slots.some((q) => q.uid === u.uid));
  const e = p && s.units.find((x) => x.uid === by && x.side === 'enemy' && x.hp > 0);
  if (e && dist2(e.pos, u.pos) <= (90 + e.radius) ** 2) damageUnit(s, ctx, e, raw * WALL.back, null, 99);
}

/* ───────────── 스킬 ───────────── */

/** 솟은 이랑: a–b 를 잇는 띠. 그 안의 적은 느려진다 */
function addFurrow(s: BattleState, a: Vec2, b: Vec2, half: number, sec: number, amount: number): void {
  (s.furrows ??= []).push({ x: a.x, y: a.y, x2: b.x, y2: b.y, half, at: s.time, until: s.time + sec, slow: amount });
  if (s.furrows.length > 24) s.furrows.shift();
}
const seg2 = (p: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2;
};
/** 발 구르기: 자리 안의 병력이 저마다 곁의 적을 친다. 여럿이 겹치면 더 아프다 */
export function stomp(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'stomp' }>, scale = 1): number {
  const feet = alliesOf(s).filter((u) => dist2(u.pos, at) <= (e.radius + u.radius) ** 2); let n = 0;
  for (const u of feet) pushStone(s, { kind: 'stomp', x: u.pos.x, y: u.pos.y, at: s.time, r: e.reach + u.radius });
  for (const f of foesOf(s)) {
    let k = 0;
    for (const u of feet) if (dist2(u.pos, f.pos) <= (e.reach + u.radius + f.radius) ** 2 && ++k >= STOMP_MAX) break;
    if (!k) continue;
    n++; damageUnit(s, ctx, f, (e.damage + e.per * (k - 1)) * scale, null, 12); if (f.hp > 0) slow(s, f, e.slow, e.sec);
  }
  if (feet.length) { addShake(s, Math.min(0.12, 0.03 + feet.length * 0.012)); sound(s, 'slam', at); }
  return n;
}
/** 이랑 갈기: 가까운 내 병력에게서 누른 쪽으로 땅이 길게 솟는다 */
export function furrowLine(s: BattleState, at: Vec2, length: number): { a: Vec2; b: Vec2; ang: number } {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of alliesOf(s)) { const d = dist2(u.pos, at); if (d < bd) { bd = d; best = u; } }
  const ang = best && bd > 1 ? Math.atan2(at.y - best.pos.y, at.x - best.pos.x) : 0, h = length / 2;
  return { a: { x: at.x - Math.cos(ang) * h, y: at.y - Math.sin(ang) * h }, b: { x: at.x + Math.cos(ang) * h, y: at.y + Math.sin(ang) * h }, ang };
}
export function furrow(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'furrow' }>, scale = 1): void {
  const { a, b } = furrowLine(s, at, e.length);
  addFurrow(s, a, b, e.half, e.sec, e.slow);
  for (const f of foesOf(s)) if (seg2(f.pos, a, b) <= (e.half + f.radius) ** 2) { damageUnit(s, ctx, f, e.damage * scale, null, 10); if (f.hp > 0) stun(s, f, e.lift); }
  addShake(s, 0.08); sound(s, 'slam', at);
}
/** 새참: 자리 안의 아군이 쉬며 체력을 되찾는다. 곁에 셋 이상 서 있으면 보호막도 두른다 */
export function snack(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'snack' }>, scale = 1): number {
  const mates = alliesOf(s); let n = 0;
  for (const u of mates) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    n++; u.snack = { until: s.time + e.sec, perSec: e.heal * scale / e.sec };
    let k = 0; for (const v of mates) if (v !== u && dist2(v.pos, u.pos) <= (RANK.reach + v.radius) ** 2) k++;
    if (k >= TIDY.need) {
      const plus = u.stats.maxHp * e.shield * scale;
      keyedBuff(s, u, 'drSnack', 10, [{ stat: 'maxShield', op: 'add', value: plus }]);
      u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + plus);
    }
    pushStone(s, { kind: 'snack', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid });
  }
  sound(s, 'upgrade', at);
  return n;
}

/* ───────────── 궁극기 성문이 걷는다 ───────────── */

export function startGateWalk(s: BattleState, sp: Extract<UltSpecial, { kind: 'gateWalk' }>, pos: Vec2, who: MechanicOwner): void {
  const { ang } = furrowLine(s, pos, 10), h = sp.reach / 2;
  (s.ultRuns ??= []).push({ kind: 'gateWalk', who, x: pos.x - Math.cos(ang) * h, y: pos.y - Math.sin(ang) * h, ang, gone: 0, reach: sp.reach, half: sp.width / 2, start: s.time, until: s.time + sp.rise + sp.reach / sp.speed + sp.shut, rise: sp.rise, speed: sp.speed, dps: sp.dps, slam: sp.slam, stun: sp.stun, blast: sp.blast, steps: 0 });
  addShake(s, 0.14); sound(s, 'ult', pos);
}
export function stepGateWalk(s: BattleState, ctx: BattleCtx, r: GateRun, dt = 1 / 30): boolean {
  const c = Math.cos(r.ang), n = Math.sin(r.ang), t = s.time - r.start - r.rise;
  if (t < 0) return true;
  if (r.shutAt !== undefined) return s.time < r.until;
  r.gone = Math.min(r.reach, r.speed * t);
  const gx = r.x + c * r.gone, gy = r.y + n * r.gone;
  const beat = Math.floor(t / 0.8); if (beat > r.steps) { r.steps = beat; addShake(s, 0.07); sound(s, 'slam', { x: gx, y: gy }); }
  const hurt = tickNow(s.time, 0.5, dt);
  for (const e of foesOf(s)) {
    const rx = e.pos.x - gx, ry = e.pos.y - gy, f = rx * c + ry * n, l = -rx * n + ry * c;
    if (Math.abs(l) > r.half + e.radius * 0.5 || f > 46 + e.radius || f < -40) continue;
    if (f < 40 + e.radius * 0.6) { const g = Math.min(40 + e.radius * 0.6 - f, (r.speed + 140) * dt); shovePos(ctx, e, c * g, n * g); }
    slow(s, e, 0.5, 0.4);
    if (hurt) damageUnit(s, ctx, e, r.dps * 0.5, null, 12);
  }
  if (r.gone >= r.reach) {
    r.shutAt = s.time; r.until = s.time + 1.4;
    for (const e of foesOf(s)) {
      const rx = e.pos.x - gx, ry = e.pos.y - gy, f = rx * c + ry * n, l = Math.abs(-rx * n + ry * c);
      if (l > r.half + 30 + e.radius || f > r.blast + e.radius || f < -50) continue;
      damageUnit(s, ctx, e, r.slam, null, 16);
      if (e.hp > 0) { knockBack(s, ctx, e, { x: e.pos.x - c * 40, y: e.pos.y - n * 40 }, 60); stun(s, e, r.stun); }
    }
    pushStone(s, { kind: 'shut', x: gx, y: gy, at: s.time, r: r.half, ang: r.ang });
    addShake(s, 0.24); sound(s, 'boomBig', { x: gx, y: gy });
  }
  return true;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

/** 병력이 움직인 뒤 부른다 (simulation): 줄 선 병력의 자리는 여기서 정한다 */
export function updateStone(s: BattleState, ctx: BattleCtx, dt: number): void {
  updateRanks(s, dt);
  for (const p of [...(s.phalanxes ?? [])]) { const m = phalanxMech(s, p.who); if (m) stepPhalanx(s, ctx, m, p, dt); else endPhalanx(s, p); }
  if (s.furrows) {
    s.furrows = s.furrows.filter((f) => f.until > s.time);
    if (!s.furrows.length) s.furrows = undefined;
    else if (tickNow(s.time, 0.25, dt)) for (const e of foesOf(s)) { const f = s.furrows.find((q) => seg2(e.pos, q, { x: q.x2, y: q.y2 }) <= (q.half + e.radius) ** 2); if (f) slow(s, e, f.slow, 0.4); }
  }
  for (const u of s.units) if (u.snack) { if (u.hp <= 0 || s.time >= u.snack.until) u.snack = undefined; else heal(u, u.stats.maxHp * u.snack.perSec * dt); }
  for (const who of ['player', 'allyAI'] as const) if (phalanxMech(s, who) && !drDocOf(s, who)) for (const u of s.units) if (u.controller === who && u.hp > 0 && (u.rankN ?? 0) >= TIDY.need) heal(u, u.stats.maxHp * TIDY.mend * dt);
  if (s.stoneFx) { s.stoneFx = s.stoneFx.filter((f) => s.time - f.at < 3); if (!s.stoneFx.length) s.stoneFx = undefined; }
}
/** 병력 넷이 모였고 앞에 적이 셋 이상 붙었으면 그쪽으로 민다 */
export function planPhalanx(s: BattleState, who: MechanicOwner): boolean {
  if (!phalanxMech(s, who) || mstate(s, who).charge < 1 || phalanxOf(s, who)) return false;
  const mine = troops(s, who);
  if (mine.length < 4) return false;
  const foes = foesOf(s); let best: { u: UnitState; e: UnitState } | null = null, bd = 190 * 190;
  for (const u of mine) for (const e of foes) { const d = dist2(u.pos, e.pos); if (d < bd) { bd = d; best = { u, e }; } }
  if (!best || foes.filter((e) => dist2(e.pos, best!.e.pos) <= 170 ** 2).length < 3 || mine.filter((u) => dist2(u.pos, best!.u.pos) <= 200 ** 2).length < 4) return false;
  return callPhalanx(s, best.e.pos, who).ok;
}
