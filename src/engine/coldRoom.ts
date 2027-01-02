/**
 * 6.3 요람 (개척 연합, 등불을 켜는 관리 지능).
 * - 고유 장치 「냉동실」(coldRoom): 쓰러질 만큼 맞은 내 병력이 쓰러지는 대신 얼음 침대에 담겨 실려 간다. 버튼을 누르고 아군 곁을 누르면 모두 한꺼번에 깨어난다.
 *   깨어난 병력은 함께 깨어난 수만큼 잠깐 공격력이 는다. 한 번 깨어난 병력은 again 초 동안 다시 담기지 않는다.
 *   담기지 않는 것: 영웅 · 건물 · 분신 · 시간이 정해진 소환물. 침대가 다 차면 여느 병력처럼 쓰러진다.
 * - 패시브 「등불」: 적이 곁에 없는 병력이 조금씩 회복한다.
 * - 교리 (패시브 대신): 깊은 잠(deep) · 이른 기상(early) · 야간 순찰(patrol).
 * - 스킬: 냉각수(coolant) · 비상 격벽(hatch, 마르타의 벽 규칙을 벽을 붙든 사람 없이 쓴다) · 이름 부르기(callName). 궁극기 「전원 기상」(allRise).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { wallFacing } from './bulkhead';
import { damageArea, dist2, type BattleCtx } from './combat';
import { addTakenBuff, keyedBuff } from './fear';
import { vanish } from './gone';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { ULT_BOSS_MUL } from './ultPower';
import type { ActiveEffectState, BattleState, ColdFx, ColdState, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type ColdMech = Extract<CommanderMechanic, { type: 'coldRoom' }>;
type RiseRun = Extract<UltRun, { kind: 'allRise' }>;

/** 등불: 초당 회복 (최대 체력 비율) · 이 안에 적이 없어야 한다 · 맞은 뒤 쉬는 시간 */
export const LAMP = { heal: 0.015, clear: 300, calm: 3 };
/** 교리 */
export const DEEP = { beds: 5, hp: 1 };
export const EARLY = { recharge: 20, hp: 0.4 };
export const PATROL = { per: 0.02 };
/** 전원 기상이 빈 침대를 채우는 병력 · 침대가 열리기까지 */
const FILL = 'yr_guard';
export const OPEN_AT = 0.9;
const BASE_RECHARGE = 40, NIGHT = 'yrNight', WOKEN = 'yrWoken';

export type YrDoc = 'deep' | 'early' | 'patrol';
const DOC_OF: Record<string, YrDoc> = { yr_docDeep: 'deep', yr_docEarly: 'early', yr_docPatrol: 'patrol' };
export const yrDocOf = (s: BattleState, who: MechanicOwner): YrDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'yoram' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function coldMech(s: BattleState, who: MechanicOwner): ColdMech | null { const m = mechanicOf(s, who); return m?.type === 'coldRoom' ? m : null; }
export function coldOf(s: BattleState, who: MechanicOwner = 'player'): ColdState { return ((s.coldRoom ??= {})[who] ??= { beds: [] }); }
function push(s: BattleState, f: ColdFx): void { const l = (s.coldFx ??= []); l.push(f); if (l.length > 90) l.shift(); }
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure'));

/* ───────────── 냉동실 ───────────── */

export const bedCount = (s: BattleState, m: ColdMech, who: MechanicOwner): number => yrDocOf(s, who) === 'deep' ? DEEP.beds + (m.beds - 8) : m.beds;
export const coldRecharge = (s: BattleState, m: ColdMech, who: MechanicOwner): number => yrDocOf(s, who) === 'early' ? EARLY.recharge * (m.recharge / BASE_RECHARGE) : m.recharge;
export const wakeHp = (s: BattleState, m: ColdMech, who: MechanicOwner): number => { const d = yrDocOf(s, who); return Math.min(1, d === 'deep' ? DEEP.hp : d === 'early' ? EARLY.hp + (m.hp - 0.6) : m.hp); };
/** 함께 깨어난 n 기의 공격력 */
export const wakeBoost = (s: BattleState, m: ColdMech, who: MechanicOwner, n: number): number => yrDocOf(s, who) === 'early' ? 0 : Math.min(m.boostMax, m.boost * n);
/** 전장 밖에서 자는 병력 가운데 이 병종의 수 (동시에 둘 수 있는 수를 셀 때) */
export const asleepOf = (s: BattleState, unitId: string): number => s.coldRoom?.player?.beds.filter((b) => b.unitId === unitId).length ?? 0;

/** combat.damageUnit 이 부른다: 쓰러질 피해를 입은 병력을 침대에 담는다 */
export function coldCatch(s: BattleState, u: UnitState): boolean {
  if (u.controller !== 'player' && u.controller !== 'allyAI') return false;
  const who = u.controller, m = coldMech(s, who); if (!m) return false;
  const def = unitById.get(u.defId); if (!def || def.tags.includes('structure') || def.tags.includes('hero') || def.lifetime !== undefined || u.expireAt !== undefined || u.echo || (u.coldUntil ?? 0) > s.time) return false;
  const st = coldOf(s, who); if (st.beds.length >= bedCount(s, m, who)) return false;
  st.beds.push({ unitId: u.defId, at: s.time });
  push(s, { kind: 'sleep', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius }); sound(s, 'shotShard', u.pos);
  vanish(s, u); // 쓰러진 것이 아니라 실려 간 것 (손실 규칙도 잔해도 없다)
  return true;
}

/** 아군 곁인가 */
export const coldValid = (s: BattleState, m: ColdMech, pos: Vec2, who: MechanicOwner = 'player'): boolean =>
  mstate(s, who).charge >= 1 && coldOf(s, who).beds.length > 0 && s.units.some((u) => u.side === 'player' && u.hp > 0 && dist2(u.pos, pos) <= (m.reach + u.radius) ** 2);

/** 깨어날 자리: 누른 곳에서 바깥으로 도는 고른 자리 가운데 막히지 않은 곳 */
function spots(ctx: BattleCtx, at: Vec2, n: number): Vec2[] {
  const nav = navOf(ctx.mission), { width, height } = ctx.mission.map, out: Vec2[] = [];
  for (let i = 0; out.length < n && i < n * 6; i++) {
    const a = i * 2.39996, r = 30 * Math.sqrt(i), p = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r };
    if (p.x < 12 || p.y < 12 || p.x > width - 12 || p.y > height - 12 || nav && blockedAt(nav, p)) continue;
    out.push(p);
  }
  while (out.length < n) out.push({ ...at });
  return out;
}
/** 침대를 모두 비우고 그 병력을 at 에서 깨운다 */
function wakeAll(s: BattleState, ctx: BattleCtx, m: ColdMech, who: MechanicOwner, at: Vec2, hp: number, guests = 0, guestSec = 0): UnitState[] {
  const st = coldOf(s, who), list = [...st.beds.map((b) => ({ unitId: b.unitId, guest: false })), ...Array.from({ length: guests }, () => ({ unitId: FILL, guest: true }))]; st.beds = [];
  const place = spots(ctx, at, list.length), out: UnitState[] = [];
  list.forEach((b, i) => {
    const u = spawnUnit(s, b.unitId, 'player', who, place[i]); if (!u) return;
    u.hp = u.stats.maxHp * hp; u.coldUntil = s.time + m.again; if (b.guest) u.expireAt = s.time + guestSec;
    push(s, { kind: 'wake', x: place[i].x, y: place[i].y, at: s.time, r: u.radius, uid: u.uid }); out.push(u);
  });
  const k = wakeBoost(s, m, who, out.length), mods: StatModifier[] = [{ stat: 'attackDamage', op: 'mul', value: k }];
  if (k > 0) for (const u of out) keyedBuff(s, u, WOKEN, m.boostSec, mods);
  return out;
}
export function useColdRoom(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'range' } {
  const m = coldMech(s, who), st = mstate(s, who); if (!m || !coldOf(s, who).beds.length) return { ok: false, reason: 'none' };
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!coldValid(s, m, pos, who)) return { ok: false, reason: 'range' };
  wakeAll(s, ctx, m, who, pos, wakeHp(s, m, who)); st.charge = 0; if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  push(s, { kind: 'bell', x: pos.x, y: pos.y, at: s.time, r: 90 }); addShake(s, 0.08); sound(s, 'upgrade', pos);
  return { ok: true };
}

/* ───────────── 등불 · 야간 순찰 ───────────── */

export function updateCold(s: BattleState, who: MechanicOwner, dt: number): void {
  const st = coldOf(s, who), d = yrDocOf(s, who);
  if (!d) {
    const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
    for (const u of troops(s, who)) {
      if (u.hp >= u.stats.maxHp || s.time - (u.hurtAt ?? -99) < LAMP.calm || foes.some((e) => dist2(e.pos, u.pos) < LAMP.clear ** 2)) continue;
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * LAMP.heal * dt); u.lampAt = s.time;
    }
  }
  if (d !== 'patrol') return;
  const n = st.beds.length; if (st.nightN !== n || !st.night) { st.nightN = n; st.night = n ? [{ stat: 'attackDamage', op: 'mul', value: PATROL.per * n }] : []; }
  const mods = st.night;
  for (const u of troops(s, who)) {
    const have = u.buffs.find((b) => b.key === NIGHT);
    if (have && have.modifiers === mods) { have.until = s.time + 2; continue; }
    if (have) u.buffs.splice(u.buffs.indexOf(have), 1); else if (!n) continue;
    if (n) u.buffs.push({ key: NIGHT, until: s.time + 2, modifiers: mods });
    const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 스킬 ───────────── */

/** 냉각수: 피해를 주고 느리게 한다 */
export function coolant(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'coolant' }>): void {
  damageArea(s, ctx, fx.side, fx.pos, e.radius, e.damage * fx.scale, 1, null, 0, fx.ult ? ULT_BOSS_MUL : 1);
  for (const u of s.units) {
    if (u.side === fx.side || u.hp <= 0 || dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
    u.slowFactor = Math.min(u.slowUntil > s.time ? u.slowFactor : 1, 1 - e.slow); u.slowUntil = Math.max(u.slowUntil, s.time + e.sec);
  }
  push(s, { kind: 'coolant', x: fx.pos.x, y: fx.pos.y, at: s.time, r: e.radius, sec: e.sec }); addShake(s, 0.08); sound(s, 'shotShard', fx.pos);
}
/** 비상 격벽: 가장 가까운 적 쪽을 막아서는 벽. 체력이 다하거나 시간이 지나면 내려간다 */
export function hatch(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'hatch' }>, who: MechanicOwner, scale = 1): void {
  (s.walls ??= []).push({ who, uid: -1, free: true, hp: e.hp * scale, maxHp: e.hp * scale, pos: { ...at }, dir: wallFacing(s, ctx, at), half: e.half, start: s.time, until: s.time + e.sec, blocked: 0 });
  addShake(s, 0.1); sound(s, 'boomSmall', at);
}
/** 이름 부르기: 어디에 있든 가장 크게 다친 아군 */
export const calledUnits = (s: BattleState, count: number): UnitState[] =>
  s.units.filter((u) => u.side === 'player' && u.hp > 0 && u.hp < u.stats.maxHp * 0.995 && !unitById.get(u.defId)?.tags.includes('structure'))
    .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp || a.uid - b.uid).slice(0, count);
export function callName(s: BattleState, e: Extract<Effect, { kind: 'callName' }>, scale = 1): number {
  const list = calledUnits(s, e.count);
  for (const u of list) { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale); push(s, { kind: 'name', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid }); }
  if (list.length) sound(s, 'upgrade', list[0].pos);
  return list.length;
}

/* ───────────── 궁극기 전원 기상 ───────────── */

export function startRise(s: BattleState, sp: Extract<UltSpecial, { kind: 'allRise' }>, at: Vec2, who: MechanicOwner): void {
  const asleep = s.coldRoom?.[who]?.beds.length ?? 0, n = Math.max(sp.count, asleep);
  (s.ultRuns ??= []).push({ kind: 'allRise', who, x: at.x, y: at.y, start: s.time, until: s.time + OPEN_AT + sp.guard, n, guests: n - asleep, guard: sp.guard, cut: sp.cut, stay: sp.stay, open: false });
  addShake(s, 0.15); sound(s, 'ult', at);
}
export function stepRise(s: BattleState, ctx: BattleCtx, r: RiseRun): boolean {
  if (!r.open && s.time >= r.start + OPEN_AT) {
    r.open = true; const m = coldMech(s, r.who); if (!m) return false;
    const list = wakeAll(s, ctx, m, r.who, r, 1, Math.max(0, r.n - (s.coldRoom?.[r.who]?.beds.length ?? 0)), r.stay);
    for (const u of list) addTakenBuff(s, u, 'yrRise', r.guard, -r.cut);
    addShake(s, 0.25); sound(s, 'boomBig', r);
  }
  return s.time < r.until;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

export function pruneCold(s: BattleState): void {
  if (s.coldFx) { s.coldFx = s.coldFx.filter((f) => s.time - f.at < (f.sec ?? 0) + 2.5); if (!s.coldFx.length) s.coldFx = undefined; }
}
/** 침대가 절반 넘게 찼거나 싸우는 병력이 크게 줄었을 때, 싸우는 병력 한가운데에서 깨운다 */
export function planCold(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = coldMech(s, who); if (!m || mstate(s, who).charge < 1) return false;
  const n = coldOf(s, who).beds.length, mine = troops(s, who), foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
  const fight = mine.filter((u) => foes.some((e) => dist2(e.pos, u.pos) < 320 ** 2));
  const need = yrDocOf(s, who) === 'early' ? 3 : Math.ceil(bedCount(s, m, who) * 0.6);
  if (!n || (n < need && !(fight.length && fight.length < n * 2) && fight.length)) return false;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos, pool = fight.length ? fight : mine;
  const c = pool.length ? pool.reduce((a, u) => ({ x: a.x + u.pos.x / pool.length, y: a.y + u.pos.y / pool.length }), { x: 0, y: 0 }) : base; if (!c) return false;
  const near = pool.length ? pool.reduce((b, u) => dist2(u.pos, c) < dist2(b.pos, c) ? u : b).pos : c;
  return useColdRoom(s, ctx, near, who).ok;
}
