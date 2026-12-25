/**
 * 5.109 이바르 (서리 · 극야의 등대수).
 * - 고유 장치 「오로라 드리우기」(aurora): recharge 초마다 오로라 하나, maxCharges 개까지.
 *    · 지도를 한 번 누르면 그곳에 빛의 장막이 선다. 장막은 내 병력과 적 사이를 가로지르도록 저절로 돌아선다
 *    · 내 편의 공격이 장막을 지나면 더 아프고 적을 느려지게 한다. 적의 공격이 지나면 약해진다
 *    · 장막을 건너는 적은 그 자리에 얼어붙는다 (한 장막에 AGAIN 초마다 한 번)
 * - 패시브 「극야의 눈」: 장막 곁의 내 병력은 더 멀리 쏜다.
 * - 교리 (패시브 대신): 겹친 하늘 · 밀려가는 빛 · 깨지는 하늘.
 * - 스킬: 고드름 · 하얀 밤 · 뜨거운 찻주전자. 궁극기 「하늘이 내려앉는 밤」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, applyChill, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import type { AuroraCurtain, BattleState, CommanderMechanic, Effect, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type AuroraMech = Extract<CommanderMechanic, { type: 'aurora' }>;
type NightRun = Extract<UltRun, { kind: 'lowSky' }>;

/** 같은 장막이 같은 적을 다시 얼리기까지 */
export const AGAIN = 6;
/** 한 사람이 동시에 세워 둘 수 있는 장막 (궁극기의 장막은 세지 않는다) */
export const MAX_CURTAINS = 3;
/** 극야의 눈 */
export const NIGHT_EYE = { near: 130, range: 0.12 };
/** 겹친 하늘: 지나는 장막마다 따로 세되 이만큼까지 */
export const LAYERS = 3;
/** 밀려가는 빛: 1초에 나아가는 거리 · 다시 얼리기까지 */
export const DRIFT = { speed: 20, again: 4 };
/** 깨지는 하늘 */
export const SHATTER = { reach: 90, damage: 150, freeze: 1.4 };
/** 보스는 얼지 않고 느려진다 */
export const BOSS_SLOW = { factor: 0.6, sec: 1.6 };
/** 내 편 공격이 지날 때 묻는 냉기 */
const PASS_CHILL = 0.1;
const FX_LIFE = 3, ULT_SIDES = 6;

export type IvDoc = 'layer' | 'drift' | 'shatter';
const DOC_OF: Record<string, IvDoc> = { iv_docLayer: 'layer', iv_docDrift: 'drift', iv_docShatter: 'shatter' };
export const ivDocOf = (s: BattleState, who: MechanicOwner): IvDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'ivar' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function auroraMech(s: BattleState, who: MechanicOwner): AuroraMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'aurora' ? m : null;
}
export const auroraCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).auroraCharges ?? 0;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.side === 'player' && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const heal = (u: UnitState, n: number): void => { u.hp = Math.min(u.stats.maxHp, u.hp + n); };
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
const nearest = (list: UnitState[], at: Vec2, max: number): UnitState | null => {
  let best: UnitState | null = null, bd = max * max;
  for (const u of list) { const d = dist2(u.pos, at); if (d <= bd) { bd = d; best = u; } }
  return best;
};
function pushFx(s: BattleState, f: NonNullable<BattleState['skyFx']>[number]): void {
  const list = (s.skyFx ??= []);
  list.push(f);
  if (list.length > 60) list.shift();
}
/** 얼린다. 보스는 느려지기만 하고, 움직이지 않는 것은 그대로다 */
function freeze(s: BattleState, e: UnitState, sec: number): void {
  if (e.hp <= 0 || sec <= 0 || e.stats.moveSpeed <= 0) return;
  if (isBoss(e)) {
    e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, BOSS_SLOW.factor); e.slowUntil = Math.max(e.slowUntil, s.time + BOSS_SLOW.sec);
    return;
  }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
  e.cooldown = Math.max(e.cooldown, sec);
  e.chilledUntil = Math.max(e.chilledUntil ?? 0, s.time + sec);
  e.vel.x = 0; e.vel.y = 0;
  pushFx(s, { x: e.pos.x, y: e.pos.y, at: s.time, kind: 'ice', r: e.radius, k: sec, uid: e.uid });
}

/* ───────────── 장막 ───────────── */

/** 장막 기준 자리: f 는 앞뒤(적 쪽이 +), l 은 옆 */
const local = (c: AuroraCurtain, p: Vec2): { f: number; l: number } => {
  const dx = p.x - c.x, dy = p.y - c.y, cx = Math.cos(c.ang), sy = Math.sin(c.ang);
  return { f: dx * cx + dy * sy, l: -dx * sy + dy * cx };
};
/** a → b 가 장막을 지나는 곳. 지나지 않으면 null */
export function crossAt(c: AuroraCurtain, a: Vec2, b: Vec2): Vec2 | null {
  const p = local(c, a), q = local(c, b);
  if (p.f * q.f > 0 || p.f === q.f) return null;
  const t = p.f / (p.f - q.f);
  return Math.abs(p.l + (q.l - p.l) * t) <= c.half ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : null;
}
/** 장막까지의 거리 */
export function curtainDist(c: AuroraCurtain, p: Vec2): number {
  const q = local(c, p);
  return Math.hypot(q.f, Math.max(0, Math.abs(q.l) - c.half));
}

/** damageUnit 이 부른다: 공격이 장막을 지나면 바뀌는 배율 */
export function auroraMul(s: BattleState, u: UnitState, attackerUid: number): number {
  const by = s.units.find((x) => x.uid === attackerUid);
  if (!by || by.side === u.side) return 1;
  const mine = by.side === 'player';
  let n = 0, best = 0, first: AuroraCurtain | null = null, at: Vec2 | null = null, layer = false;
  for (const c of s.curtains!) {
    const p = crossAt(c, by.pos, u.pos);
    if (!p) continue;
    n++; best = Math.max(best, mine ? c.boost : c.guard); layer ||= !!c.layer;
    if (!first) { first = c; at = p; }
  }
  if (!first || !at) return 1;
  if (s.time - (first.litAt ?? -9) > 0.1) { first.litAt = s.time; pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'pass', r: 20, k: mine ? 1 : 0 }); }
  if (!mine) return 1 - best;
  applyChill(s, u, PASS_CHILL);
  return 1 + best * (layer ? Math.min(LAYERS, n) : 1);
}

/** 이 자리에 세우면 장막이 어느 쪽을 보나: 가까운 내 병력에서 가까운 적 쪽 */
export function curtainFacing(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): number {
  const a = nearest(troops(s, who), pos, 700), e = nearest(foesOf(s), pos, 650);
  if (a && e && dist2(a.pos, e.pos) > 400) return Math.atan2(e.pos.y - a.pos.y, e.pos.x - a.pos.x);
  if (a && dist2(a.pos, pos) > 400) return Math.atan2(pos.y - a.pos.y, pos.x - a.pos.x);
  return e && dist2(e.pos, pos) > 100 ? Math.atan2(e.pos.y - pos.y, e.pos.x - pos.x) : 0;
}
export const auroraValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => {
  const m = auroraMech(s, who);
  return !!m && auroraCharges(s, who) >= 1 && pos.x >= 0 && pos.y >= 0 && pos.x <= ctx.mission.map.width && pos.y <= ctx.mission.map.height && nearFriendly(s, ctx, pos, m.maxDistance, who);
};

export function hangAurora(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = auroraMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), have = st.auroraCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!auroraValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const doc = ivDocOf(s, who), list = (s.curtains ??= []);
  const old = list.filter((c) => c.who === who && !c.ult);
  if (old.length >= MAX_CURTAINS) old[0].until = Math.min(old[0].until, s.time);
  list.push({
    id: s.nextId++, who, x: pos.x, y: pos.y, ang: curtainFacing(s, pos, who), half: m.length / 2, at: s.time, until: s.time + m.duration,
    boost: m.boost, guard: m.guard, damage: m.damage, freeze: m.freeze, hit: {},
    ...(doc === 'layer' ? { layer: true } : doc === 'drift' ? { drift: DRIFT.speed } : doc === 'shatter' ? { shatter: true } : {}),
  });
  if (have >= m.maxCharges) st.charge = 0;
  st.auroraCharges = have - 1;
  st.aurorasHung = (st.aurorasHung ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'wave', pos);
  return { ok: true };
}

/** 고유 장치 한 틱 (mechanics, 충전을 올린 뒤) */
export function updateAuroraCharge(s: BattleState, m: AuroraMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (st.charge >= 1 && (st.auroraCharges ?? 0) < m.maxCharges) { st.auroraCharges = (st.auroraCharges ?? 0) + 1; st.charge = 0; }
  if (!ivDocOf(s, who) && s.curtains?.length && tickNow(s.time, 0.5, dt)) for (const u of troops(s, who))
    if (s.curtains.some((c) => curtainDist(c, u.pos) <= NIGHT_EYE.near)) keyedBuff(s, u, 'ivEye', 1, [{ stat: 'attackRange', op: 'mul', value: NIGHT_EYE.range }]);
}

function breakCurtain(s: BattleState, ctx: BattleCtx, c: AuroraCurtain, damage: number, sec: number, reach: number): void {
  for (const e of foesOf(s)) if (curtainDist(c, e.pos) <= reach + e.radius) { damageUnit(s, ctx, e, damage, null, 6); freeze(s, e, sec); }
  pushFx(s, { x: c.x, y: c.y, at: s.time, kind: 'break', r: c.half, k: 1, ang: c.ang });
}

/** 한 틱 (mechanics, 장치가 없어도): 장막 · 떨어지는 고드름 · 하얀 밤 · 썰매 등대 · 그림 정리 */
export function updateSky(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.curtains?.length) {
    const foes = foesOf(s), keep: AuroraCurtain[] = [];
    for (const c of s.curtains) {
      if (c.until <= s.time) {
        if (c.shatter) { breakCurtain(s, ctx, c, SHATTER.damage, SHATTER.freeze, SHATTER.reach); addShake(s, 0.08); sound(s, 'slam', c); }
        continue;
      }
      if (c.drift) { c.x += Math.cos(c.ang) * c.drift * dt; c.y += Math.sin(c.ang) * c.drift * dt; }
      if (s.time - c.at > 0.35) for (const e of foes) {
        if (curtainDist(c, e.pos) > e.radius + 7 || s.time < (c.hit[e.uid] ?? -1)) continue;
        c.hit[e.uid] = s.time + (c.drift ? DRIFT.again : AGAIN);
        damageUnit(s, ctx, e, c.damage, null, 6); freeze(s, e, c.freeze);
        sound(s, 'shotShard', e.pos);
      }
      keep.push(c);
    }
    s.curtains = keep.length ? keep : undefined;
  }
  if (s.icicles?.length) {
    const rest: typeof s.icicles = [];
    for (const i of s.icicles) {
      if (i.at > s.time + 1e-6) { rest.push(i); continue; }
      for (const e of foesOf(s)) if (dist2(e.pos, i) <= (i.r + e.radius) ** 2) { damageUnit(s, ctx, e, i.damage, null, 6); freeze(s, e, i.freeze); }
      addShake(s, 0.035); sound(s, 'slam', i);
    }
    s.icicles = rest.length ? rest : undefined;
  }
  if (s.whiteNights?.length) {
    s.whiteNights = s.whiteNights.filter((z) => z.until > s.time);
    if (tickNow(s.time, 0.25, dt)) for (const z of s.whiteNights) for (const e of foesOf(s)) if (dist2(e.pos, z) <= (z.r + e.radius) ** 2) {
      const k = isBoss(e) ? 0.5 : 1;
      keyedBuff(s, e, 'ivWhite', 0.6, [{ stat: 'attackCooldown', op: 'mul', value: z.slow * k }, ...(e.stats.attackRange > 90 ? [{ stat: 'attackRange' as const, op: 'mul' as const, value: -z.range * k }] : [])]);
    }
  }
  if (tickNow(s.time, 0.5, dt)) for (const u of s.units) {
    const g = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId)?.lampAura : undefined;
    if (g) for (const a of alliesOf(s)) if (dist2(a.pos, u.pos) <= g.radius ** 2) keyedBuff(s, a, 'ivLamp', 1, [{ stat: 'attackRange', op: 'mul', value: g.range }]);
  }
  if (s.skyFx?.length && s.time - s.skyFx[0].at > FX_LIFE) s.skyFx = s.skyFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 고드름이 떨어지는 자리: 가운데 하나, 둘레에 나머지 */
export function icicleSpots(at: Vec2, radius: number, count: number): Vec2[] {
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return { x: at.x, y: at.y };
    const a = (i / (count - 1)) * Math.PI * 2 * 2 + 0.4; // 건너뛰며 떨어진다
    return { x: at.x + Math.cos(a) * radius * 0.62, y: at.y + Math.sin(a) * radius * 0.62 };
  });
}
export function icicleFall(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'icicleFall' }>, scale = 1): void {
  const r = e.radius * 0.5;
  icicleSpots(at, e.radius, e.count).forEach((p, i) => {
    const land = s.time + 0.3 + i * 0.14;
    (s.icicles ??= []).push({ x: p.x, y: p.y, r, at: land, damage: e.damage * scale, freeze: e.freeze });
    pushFx(s, { x: p.x, y: p.y, at: land, kind: 'icicle', r, k: i });
  });
}
export function whiteNight(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'whiteNight' }>): void {
  (s.whiteNights ??= []).push({ x: at.x, y: at.y, r: e.radius, at: s.time, until: s.time + e.duration, range: e.range, slow: e.slow });
  sound(s, 'wave', at);
}
/** 뜨거운 찻주전자: 낫고, 언 몸이 풀리고, 손이 빨라진다 */
export function hotKettle(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'hotKettle' }>): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    heal(u, u.stats.maxHp * e.heal);
    if (u.slowUntil > s.time) { u.slowUntil = s.time; u.slowFactor = 1; }
    if (u.dazedUntil !== undefined && u.dazedUntil > s.time) { u.dazedUntil = s.time; u.cooldown = Math.min(u.cooldown, 0.2); }
    keyedBuff(s, u, 'ivTea', e.duration, [{ stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'warm', r: u.radius, k: 1, uid: u.uid });
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'kettle', r: e.radius, k: 1 });
  sound(s, 'upgrade', at);
}

/* ───────────── 궁극기 하늘이 내려앉는 밤 ───────────── */

/** 누른 곳을 여섯 장막이 둘러싼다 */
export function startLowSky(s: BattleState, sp: Extract<UltSpecial, { kind: 'lowSky' }>, pos: Vec2, who: MechanicOwner): void {
  const until = s.time + sp.duration, side = sp.radius * Math.tan(Math.PI / ULT_SIDES);
  for (let i = 0; i < ULT_SIDES; i++) {
    const a = (i / ULT_SIDES) * Math.PI * 2 + Math.PI / 6;
    (s.curtains ??= []).push({ id: s.nextId++, who, x: pos.x + Math.cos(a) * sp.radius, y: pos.y + Math.sin(a) * sp.radius, ang: a, half: side, at: s.time + i * 0.12, until: until + 0.1, boost: sp.boost, guard: sp.guard, damage: 40, freeze: sp.freeze, hit: {}, ult: true });
  }
  (s.ultRuns ??= []).push({ kind: 'lowSky', who, x: pos.x, y: pos.y, r: sp.radius, start: s.time, until, next: s.time + 0.5, dps: sp.dps, burst: sp.burst, freeze: sp.freeze });
  addShake(s, 0.08); sound(s, 'ult', pos);
}
export function stepLowSky(s: BattleState, ctx: BattleCtx, r: NightRun): boolean {
  const inside = () => foesOf(s).filter((e) => dist2(e.pos, r) <= (r.r + e.radius) ** 2);
  if (s.time + 1e-6 >= r.next) {
    r.next += 0.5;
    for (const e of inside()) {
      damageUnit(s, ctx, e, r.dps * 0.5, null, 8);
      if (e.slowFactor > 0 || e.slowUntil <= s.time) { e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, isBoss(e) ? 0.75 : 0.5); e.slowUntil = Math.max(e.slowUntil, s.time + 0.8); }
      e.chilledUntil = Math.max(e.chilledUntil ?? 0, s.time + 0.8);
    }
  }
  if (s.time < r.until) return true;
  // 하늘이 내려앉는다
  for (const e of inside()) { damageUnit(s, ctx, e, r.burst, null, 10); freeze(s, e, r.freeze); }
  pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'fall', r: r.r, k: 1 });
  emit(s, 'spark', r, '#bff8e4', { count: 26, speed: 220, life: 0.7, size: 3 });
  addShake(s, 0.2); sound(s, 'slam', r);
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸우는 무리와 가장 가까운 적 사이에 드리운다 */
export function planAurora(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = auroraMech(s, who);
  if (!m || auroraCharges(s, who) < 1) return false;
  const mine = troops(s, who);
  if (mine.length < 3) return false;
  const foes = foesOf(s);
  let best: { u: UnitState; e: UnitState } | null = null, bd = 300 * 300;
  for (const u of mine) for (const e of foes) { const d = dist2(u.pos, e.pos); if (d < bd && d > 60 * 60) { bd = d; best = { u, e }; } }
  if (!best) return false;
  const near = foes.filter((e) => dist2(e.pos, best!.e.pos) <= 220 ** 2);
  if (near.length < 3 && !near.some(isBoss)) return false;
  const at = { x: (best.u.pos.x * 0.4 + best.e.pos.x * 0.6), y: (best.u.pos.y * 0.4 + best.e.pos.y * 0.6) };
  if (s.curtains?.some((c) => curtainDist(c, at) < 90)) return false;
  return hangAurora(s, ctx, at, who).ok;
}
