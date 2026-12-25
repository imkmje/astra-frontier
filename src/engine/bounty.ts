/**
 * 5.112 카야 (유랑단 · 현상금 사냥꾼, 영웅형).
 * - 고유 장치 「정조준」(deadeye): 충전이 차면 카야 곁(maxDistance)의 적 하나를 누른다. aim 초 겨눈 뒤 장갑을 무시하는 한 발.
 *    · 피해는 카야의 공격력만큼 커지고, 상대가 잃은 체력의 missing 만큼 더 아프다.
 *    · 그 한 발로 쓰러뜨리면 충전 없이 window 초 안에 다음 적을 겨눌 수 있다 (shots 발까지). 못 쓰러뜨리면 처음부터 충전.
 *    · 겨누는 사이에 다른 손에 쓰러지면 총알은 남는다.
 * - 패시브 「현상금」: 카야가 직접 쓰러뜨린 적마다 자재. 정예와 보스는 훨씬 크다.
 * - 교리 (패시브 대신): 짧은 총열(twin) · 꿰뚫는 탄(line) · 큰 건만(big).
 * - 스킬: 올가미(lasso) · 연막 구르기(smokeRoll) · 같이 잡자. 궁극기 「정오의 여섯 발」(highNoon). 부관 「멀리서 한 발」(longShot).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff, addTakenBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type DeadeyeMech = Extract<CommanderMechanic, { type: 'deadeye' }>;
type NoonRun = Extract<UltRun, { kind: 'highNoon' }>;
type Who = 'player' | 'allyAI';

export const KY_HERO = 'ky_hero';
export const KY_GOLD = '#ffc45c';
/** 현상금: 보통 · 정예 · 보스 (자재) */
export const BOUNTY = { normal: 4, elite: 20, boss: 120 };
/** 이어 쏘는 발은 빨리 겨눈다 */
export const QUICK_AIM = 0.6;
/** 장갑을 무시한다 */
const PIERCE = 999;
/** 보스가 잃은 체력으로 더 아픈 몫의 상한 (기본 피해의 배수) */
const BOSS_MISSING_CAP = 1;
/** 짧은 총열: 정조준이 닿는 거리 */
export const TWIN_REACH = 420;
/** 꿰뚫는 탄: 폭 · 피해 · 이어 쏘기 */
export const LINE = { width: 60, mul: 0.75, shots: 3 };
/** 큰 건만: 한 발 · 피해 · 충전 배율 · 맞은 적이 더 아픈 정도와 시간 */
export const BIG = { mul: 1.6, recharge: 0.7, taken: 0.2, sec: 8 };
const FX_LIFE = 3;

export type KyDoc = 'twin' | 'line' | 'big';
const DOC_OF: Record<string, KyDoc> = { ky_docTwin: 'twin', ky_docLine: 'line', ky_docBig: 'big' };
export const kyDocOf = (s: BattleState, who: MechanicOwner): KyDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'kaya' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function deadeyeMech(s: BattleState, who: MechanicOwner): DeadeyeMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'deadeye' ? m : null;
}
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const isFixed = (u: UnitState) => tagsOf(u).includes('structure') || (unitById.get(u.defId)?.stats.moveSpeed ?? 0) <= 0;
/** 겨눌 수 있는 적 (틈 속에 삼켜진 적·땅속 길을 지나는 적은 빼고) */
const canAim = (u: UnitState): boolean => u.side === 'enemy' && u.hp > 0 && !u.riftHeld && !(u.passage && u.tunnelTo);
const foesOf = (s: BattleState): UnitState[] => s.units.filter(canAim);
function pushFx(s: BattleState, f: NonNullable<BattleState['bountyFx']>[number]): void {
  const list = (s.bountyFx ??= []);
  list.push(f);
  if (list.length > 40) list.shift();
}

/* ───────────── 수치 ───────────── */

export const deadeyeReach = (s: BattleState, m: DeadeyeMech, who: MechanicOwner): number => (kyDocOf(s, who) === 'twin' ? Math.min(TWIN_REACH, m.maxDistance) : m.maxDistance);
export const deadeyeShots = (s: BattleState, m: DeadeyeMech, who: MechanicOwner): number => { const d = kyDocOf(s, who); return d === 'big' ? 1 : d === 'line' ? LINE.shots : m.shots; };
export const deadeyeRecharge = (s: BattleState, m: DeadeyeMech, who: MechanicOwner): number => m.recharge * (kyDocOf(s, who) === 'big' ? BIG.recharge : 1);

/** 카야가 자란 만큼 한 발도 세진다 */
const growth = (h: UnitState | undefined): number => { const base = unitById.get(KY_HERO)?.stats.attackDamage; return h && base ? Math.max(1, h.stats.attackDamage / base) : 1; };
/** 잃은 체력 몫까지 더한 한 발의 피해 (받는 피해 배율은 빼고) */
function raw(u: UnitState, base: number, missing: number, bossMul: number): number {
  const lost = Math.max(0, u.stats.maxHp - u.hp) * missing;
  return isBoss(u) ? (base + Math.min(lost, base * BOSS_MISSING_CAP)) * bossMul : base + lost;
}
export function shotDamage(s: BattleState, m: DeadeyeMech, u: UnitState, who: MechanicOwner): number {
  const d = kyDocOf(s, who), mul = d === 'line' ? LINE.mul : d === 'big' ? BIG.mul : 1;
  return raw(u, m.damage * mul * growth(heroUnit(s, who)), m.missing, d === 'big' ? 1 : m.bossMul);
}
/** 지금 한 발이면 쓰러질 적인가 (화면 표시와 컴퓨터가 함께 쓴다) */
export const killShot = (s: BattleState, m: DeadeyeMech, u: UnitState, who: MechanicOwner = 'player'): boolean =>
  u.hp + Math.max(0, u.shield) <= shotDamage(s, m, u, who) * (u.stats.damageTaken ?? 1);

/* ───────────── 정조준 ───────────── */

/** 지금 겨눌 수 있는가: 충전이 찼거나, 방금 쓰러뜨려 이어 쏠 수 있거나 */
export function deadeyeReady(s: BattleState, who: MechanicOwner = 'player'): boolean {
  const st = mstate(s, who);
  return !st.deadeye?.aim && (st.charge >= 1 || deadeyeOpen(s, who));
}
/** 이어 쏘기가 열려 있는가 */
export const deadeyeOpen = (s: BattleState, who: MechanicOwner = 'player'): boolean => { const d = mstate(s, who).deadeye; return !!d && !d.aim && d.left > 0 && s.time < d.openUntil; };

/** 누른 자리에서 가장 가까운, 겨눌 수 있는 적 */
export function deadeyeTarget(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  const m = deadeyeMech(s, who), h = heroUnit(s, who);
  if (!m || !h) return null;
  const reach = deadeyeReach(s, m, who);
  let best: UnitState | null = null, bd = Infinity;
  for (const u of foesOf(s)) {
    const d = dist2(u.pos, pos);
    if (d <= (m.pickRadius + u.radius) ** 2 && d < bd && dist2(u.pos, h.pos) <= (reach + u.radius) ** 2) { bd = d; best = u; }
  }
  return best;
}
export const deadeyeValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => deadeyeReady(s, who) && deadeyeTarget(s, pos, who) !== null;

export function useDeadeye(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'range' | 'noTarget' } {
  const m = deadeyeMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (!deadeyeReady(s, who)) return { ok: false, reason: 'charge' };
  const h = heroUnit(s, who);
  if (!h) return { ok: false, reason: 'range' };
  const u = deadeyeTarget(s, pos, who);
  if (!u) return { ok: false, reason: 'noTarget' };
  const st = mstate(s, who), open = deadeyeOpen(s, who);
  const left = open ? st.deadeye!.left - 1 : deadeyeShots(s, m, who) - 1, streak = open ? st.deadeye!.streak : 0;
  if (!open) st.charge = 0;
  const sec = m.aim * (open ? QUICK_AIM : 1);
  st.deadeye = { left, streak, openUntil: 0, aim: { uid: u.uid, start: s.time, at: s.time + sec } };
  st.deadeyeShots = (st.deadeyeShots ?? 0) + 1;
  h.facing = h.turretAngle = Math.atan2(u.pos.y - h.pos.y, u.pos.x - h.pos.x);
  keyedBuff(s, h, 'kyAim', sec, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
  return { ok: true };
}

/** 한 발. 쓰러뜨린 적이 있으면 true */
function shoot(s: BattleState, ctx: BattleCtx, h: UnitState, u: UnitState, dmg: (e: UnitState) => number, line: number): boolean {
  const dx = u.pos.x - h.pos.x, dy = u.pos.y - h.pos.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const hits = line > 0 ? foesOf(s).filter((e) => {
    const f = (e.pos.x - h.pos.x) * ux + (e.pos.y - h.pos.y) * uy, l = Math.abs(-(e.pos.x - h.pos.x) * uy + (e.pos.y - h.pos.y) * ux);
    return e === u || (f > 0 && f <= line && l <= LINE.width / 2 + e.radius);
  }) : [u];
  const end = line > 0 ? line : d;
  h.facing = h.turretAngle = Math.atan2(dy, dx); h.recoil = 1;
  let down = false;
  // 한 발의 세기는 쏘는 순간에 정해진다 (앞의 적이 쓰러져도 뒤의 적 피해는 그대로)
  const shots = hits.map((e) => [e, dmg(e)] as const);
  for (const [e, n] of shots) { damageUnit(s, ctx, e, n, h.uid, PIERCE); if (e.hp <= 0) down = true; }
  pushFx(s, { kind: 'shot', at: s.time, x: h.pos.x, y: h.pos.y, x2: h.pos.x + ux * end, y2: h.pos.y + uy * end, uid: h.uid, k: down ? 1 : 0 });
  emit(s, 'spark', u.pos, KY_GOLD, { count: down ? 14 : 7, speed: 150, life: 0.4, size: 2.6, dir: Math.atan2(dy, dx), spread: 0.9 });
  sound(s, 'shotSniper', h.pos);
  return down;
}

/** 한 틱 (mechanics): 겨누기 · 쏘기 · 이어 쏘기 창 */
export function updateDeadeye(s: BattleState, ctx: BattleCtx, m: DeadeyeMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who), d = st.deadeye, h = heroUnit(s, who);
  if (!d) { if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / deadeyeRecharge(s, m, who)); return; }
  if (!h) { st.deadeye = undefined; return; }
  if (!d.aim) { if (s.time >= d.openUntil || d.left <= 0) st.deadeye = undefined; return; }
  const u = s.units.find((e) => e.uid === d.aim!.uid && canAim(e));
  if (!u) { // 겨누는 사이에 쓰러졌다: 총알은 그대로
    d.aim = undefined; d.left += 1; d.openUntil = s.time + m.window; release(s, h);
    return;
  }
  h.facing = h.turretAngle = Math.atan2(u.pos.y - h.pos.y, u.pos.x - h.pos.x);
  h.cooldown = Math.max(h.cooldown, 0.1); h.vel.x = 0; h.vel.y = 0;
  if (s.time + 1e-6 < d.aim.at) return;
  const doc = kyDocOf(s, who), down = shoot(s, ctx, h, u, (e) => shotDamage(s, m, e, who), doc === 'line' ? deadeyeReach(s, m, who) : 0);
  if (doc === 'big' && u.hp > 0) addTakenBuff(s, u, 'kyBig', BIG.sec, BIG.taken);
  d.aim = undefined; release(s, h);
  addShake(s, 0.06);
  if (down) { d.streak += 1; d.openUntil = s.time + m.window; st.deadeyeKills = (st.deadeyeKills ?? 0) + 1; st.deadeyeBest = Math.max(st.deadeyeBest ?? 0, d.streak); }
  if (!down || d.left <= 0) st.deadeye = undefined;
}
/** 겨누느라 멈췄던 발을 푼다 */
function release(s: BattleState, h: UnitState, key = 'kyAim'): void {
  h.buffs = h.buffs.filter((b) => b.key !== key);
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
}

/* ───────────── 현상금 ───────────── */

/** 적이 쓰러졌을 때 (combat.onUnitKilled): 카야가 직접 쓰러뜨렸으면 현상금 */
export function bountyOnKill(s: BattleState, u: UnitState): void {
  for (const who of ['player', 'allyAI'] as const) {
    const uid = s.heroes?.[who]?.uid;
    if (uid === null || uid === undefined || uid !== u.lastAttacker || !deadeyeMech(s, who) || kyDocOf(s, who)) continue;
    const run = s.ultRuns?.some((r) => r.kind === 'highNoon' && r.who === who);
    const pay = (isBoss(u) ? BOUNTY.boss : u.elite ? BOUNTY.elite : BOUNTY.normal) * (run ? 2 : 1);
    if (who === 'player') s.resources.alloy += pay;
    const st = mstate(s, who); st.bounty = (st.bounty ?? 0) + pay;
    pushFx(s, { kind: 'pay', at: s.time, x: u.pos.x, y: u.pos.y, k: pay });
  }
}
export function trimBountyFx(s: BattleState): void {
  if (s.bountyFx?.length && s.time - s.bountyFx[0].at > FX_LIFE) s.bountyFx = s.bountyFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 올가미: 안의 적을 묶고 가운데로 당긴다 (보스·시설은 피해만) */
export function lassoThrow(s: BattleState, ctx: BattleCtx, pos: Vec2, e: Extract<Effect, { kind: 'lasso' }>, scale: number, from: Vec2 | null): void {
  const nav = navOf(ctx.mission);
  for (const u of foesOf(s)) {
    if (dist2(u.pos, pos) > (e.radius + u.radius) ** 2) continue;
    damageUnit(s, ctx, u, e.damage * scale, s.heroes?.player?.uid ?? null, 4);
    if (u.hp <= 0 || isBoss(u) || isFixed(u) || tagsOf(u).includes('train')) continue;
    const d = Math.hypot(pos.x - u.pos.x, pos.y - u.pos.y), go = Math.max(0, Math.min(e.pull, d - u.radius * 1.4));
    if (d > 1) { const to = { x: u.pos.x + (pos.x - u.pos.x) / d * go, y: u.pos.y + (pos.y - u.pos.y) / d * go }; if (!nav || !blockedAt(nav, to)) { u.pos.x = to.x; u.pos.y = to.y; } }
    u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + e.stun); u.cooldown = Math.max(u.cooldown, e.stun); u.vel.x = 0; u.vel.y = 0;
  }
  const f = from ?? pos;
  pushFx(s, { kind: 'lasso', at: s.time, x: f.x, y: f.y, x2: pos.x, y2: pos.y, r: e.radius, k: e.stun });
  sound(s, 'toss', pos);
}

/** 연막 구르기: 가까운 적의 반대쪽으로 구르며 자리에 연막을 남긴다. 다음 정조준이 빨라진다 */
export function smokeRoll(s: BattleState, ctx: BattleCtx, h: UnitState, e: Extract<Effect, { kind: 'smokeRoll' }>, who: MechanicOwner): void {
  let near: UnitState | null = null, bd = Infinity;
  for (const u of foesOf(s)) { const d = dist2(u.pos, h.pos); if (d < bd) { bd = d; near = u; } }
  const a = near ? Math.atan2(h.pos.y - near.pos.y, h.pos.x - near.pos.x) : h.facing + Math.PI, from = { ...h.pos }, nav = navOf(ctx.mission), map = ctx.mission.map;
  let to = from;
  for (let k = 1; k <= 12; k++) {
    const p = { x: from.x + Math.cos(a) * e.distance * k / 12, y: from.y + Math.sin(a) * e.distance * k / 12 };
    if (p.x < 20 || p.y < 20 || p.x > map.width - 20 || p.y > map.height - 20 || (nav && blockedAt(nav, p))) break;
    to = p;
  }
  h.leapFrom = { ...from }; h.leapAt = s.time; h.pos = { ...to }; h.path = undefined; h.vel.x = 0; h.vel.y = 0;
  if (h.order.type !== 'move') { h.order = { type: 'idle' }; h.post = { ...h.pos }; }
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, s.time + 0.6);
  (s.smokes ??= []).push({ x: from.x, y: from.y, r: e.radius, at: s.time, until: s.time + e.duration, range: e.range });
  const st = mstate(s, who); if (deadeyeMech(s, who) && !st.deadeye) st.charge = Math.min(1, st.charge + e.charge);
  pushFx(s, { kind: 'roll', at: s.time, x: from.x, y: from.y, x2: to.x, y2: to.y, r: e.radius });
  sound(s, 'leap', from);
}
/** 한 틱: 연막 안의 적은 사거리가 짧아진다 */
export function updateSmokes(s: BattleState): void {
  if (!s.smokes) return;
  s.smokes = s.smokes.filter((k) => s.time < k.until);
  for (const k of s.smokes) for (const u of foesOf(s)) if (!isFixed(u) && dist2(u.pos, k) <= (k.r + u.radius) ** 2) keyedBuff(s, u, 'kySmoke', 0.4, [{ stat: 'attackRange', op: 'mul', value: -k.range * (isBoss(u) ? 0.5 : 1) }]);
  if (!s.smokes.length) s.smokes = undefined;
}

/** 멀리서 한 발 (부관): 구역에서 가장 튼튼한 적 하나 */
export function longShot(s: BattleState, ctx: BattleCtx, pos: Vec2, e: Extract<Effect, { kind: 'longShot' }>, scale: number): void {
  const u = foesOf(s).filter((q) => dist2(q.pos, pos) <= (e.radius + q.radius) ** 2).sort((a, b) => b.hp - a.hp || a.uid - b.uid)[0];
  const at = u?.pos ?? pos;
  if (u) {
    damageUnit(s, ctx, u, e.damage * scale * (isBoss(u) ? e.bossMul : 1), null, PIERCE);
    if (u.hp <= 0) { s.resources.alloy += e.alloy; pushFx(s, { kind: 'pay', at: s.time, x: at.x, y: at.y, k: e.alloy }); }
  }
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? pos, d = Math.hypot(base.x - at.x, base.y - at.y) || 1;
  pushFx(s, { kind: 'far', at: s.time, x: at.x + (base.x - at.x) / d * 620, y: at.y + (base.y - at.y) / d * 620, x2: at.x, y2: at.y, k: u && u.hp <= 0 ? 1 : 0 });
  emit(s, 'spark', at, KY_GOLD, { count: 10, speed: 160, life: 0.4, size: 2.6 });
  sound(s, 'shotSniper', at); addShake(s, 0.06);
}

/* ───────────── 궁극기 「정오의 여섯 발」 ───────────── */

/** 가장 튼튼한 적부터 여섯 (모자라면 되풀이한다) */
function noonPicks(s: BattleState, h: Vec2, reach: number, n: number): number[] {
  const list = foesOf(s).filter((u) => dist2(u.pos, h) <= (reach + u.radius) ** 2).sort((a, b) => b.hp + b.shield - a.hp - a.shield || a.uid - b.uid).slice(0, n).map((u) => u.uid);
  return list;
}
export function startHighNoon(s: BattleState, sp: Extract<UltSpecial, { kind: 'highNoon' }>, who: Who | MechanicOwner): void {
  const h = heroUnit(s, who);
  if (!h) return;
  const fire = s.time + sp.rise;
  (s.ultRuns ??= []).push({ kind: 'highNoon', who, uid: h.uid, x: h.pos.x, y: h.pos.y, start: s.time, fire, until: fire + sp.gap * (sp.shots - 1) + 0.6, next: fire, n: 0, shots: sp.shots, gap: sp.gap, reach: sp.reach, damage: sp.damage, missing: sp.missing, bossMul: sp.bossMul, slow: sp.slow, picks: noonPicks(s, h.pos, sp.reach, sp.shots) });
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, fire + sp.gap * sp.shots);
  keyedBuff(s, h, 'kyNoon', sp.rise + sp.gap * sp.shots + 1, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
  h.vel.x = 0; h.vel.y = 0;
  sound(s, 'ult', h.pos);
}
export function stepHighNoon(s: BattleState, ctx: BattleCtx, r: NoonRun): boolean {
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (!h) return false;
  h.cooldown = Math.max(h.cooldown, 0.1);
  // 한낮의 정적: 둘레의 적이 느려진다
  if (s.time < r.until - 0.6) for (const u of foesOf(s)) if (!isFixed(u) && dist2(u.pos, r) <= (r.reach + u.radius) ** 2) {
    const f = isBoss(u) ? 1 - r.slow * 0.5 : 1 - r.slow;
    if (!(s.time < u.slowUntil && u.slowFactor <= f)) { u.slowFactor = f; u.slowUntil = s.time + 0.3; }
  }
  while (r.n < r.shots && s.time + 1e-6 >= r.next) {
    const live = (uid: number) => s.units.find((u) => u.uid === uid && canAim(u));
    const u = live(r.picks[r.n]) ?? live(noonPicks(s, h.pos, r.reach, 1)[0]);
    r.n += 1; r.next += r.gap;
    if (!u) continue;
    r.picks[r.n - 1] = u.uid;
    shoot(s, ctx, h, u, (e) => raw(e, r.damage * growth(h), r.missing, r.bossMul), 0);
    addShake(s, r.n === r.shots ? 0.16 : 0.08);
  }
  if (s.time < r.until) return true;
  release(s, h, 'kyNoon');
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 쓰러뜨릴 수 있는 적 가운데 가장 튼튼한 적, 없으면 처음 한 발만 정예·보스에게 */
export function planDeadeye(s: BattleState, who: MechanicOwner): boolean {
  const m = deadeyeMech(s, who), h = heroUnit(s, who);
  if (!m || !h || !deadeyeReady(s, who)) return false;
  const reach = deadeyeReach(s, m, who), foes = foesOf(s).filter((u) => dist2(u.pos, h.pos) <= (reach + u.radius) ** 2);
  if (!foes.length) return false;
  const best = (list: UnitState[]) => list.sort((a, b) => b.hp + b.shield - a.hp - a.shield || a.uid - b.uid)[0];
  const big = kyDocOf(s, who) === 'big', u = (big ? undefined : best(foes.filter((e) => killShot(s, m, e, who)))) ?? best(foes.filter((e) => big || isBoss(e) || e.elite || e.stats.maxHp >= m.damage * 1.5));
  return u ? useDeadeye(s, u.pos, who).ok : false;
}
